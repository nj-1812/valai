// Run with: npm test   (Node.js 18+ built-in test runner)
const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('./fixtures/demo-case-data.js');
const { formatINR, istTime, utcString } = require('../js/lib/format.js');
const { buildTrail, trailRole } = require('../js/lib/trace.js');
const { allocate, priorityList } = require('../js/lib/allocation.js');
const { evaluateAll } = require('../js/lib/rules.js');
const { crossTrailMatches, buildTimeline, infraAgeAtPayment, statementView, intakeStatus } = require('../js/lib/correlate.js');

const trail = buildTrail(data);

test('Indian rupee grouping', () => {
  assert.equal(formatINR(450000), '₹4,50,000');
  assert.equal(formatINR(110000), '₹1,10,000');
  assert.equal(formatINR(999), '₹999');
  assert.equal(formatINR(12345678), '₹1,23,45,678');
});

test('IST and UTC display', () => {
  assert.equal(istTime('2026-11-21T10:24:31+05:30'), '10:24:31 IST');
  assert.equal(utcString('2026-11-21T10:24:31+05:30'), '2026-11-21 04:54:31 UTC');
});

test('trail hop levels from the victim transaction', () => {
  assert.deepEqual(trail.levels, { A1284: 0, A7841: 1, A3321: 2, A7654: 2, A9011: 3, A4408: 3, A5566: 4, A6788: 4, A2290: 4 });
  assert.equal(trail.maxLevel, 4);
  assert.equal(trail.edges.length, 8);
  assert.equal(trail.levels.A5120, undefined, 'innocent shop account is not on the trail');
});

test('link classes come from statement evidence', () => {
  const cls = Object.fromEntries(trail.edges.map(e => [e.txn.id, e.link.cls]));
  assert.deepEqual(cls, { T1: 'confirmed', T2: 'confirmed', T3: 'probable', T4: 'confirmed', T5: 'probable', T6: 'confirmed', T7: 'probable', T8: 'unresolved' });
});

test('roles derived from the trail', () => {
  assert.equal(trailRole(trail, 'A1284'), 'victim');
  assert.equal(trailRole(trail, 'A5566'), 'cashout');
  assert.equal(trailRole(trail, 'A2290'), 'unresolved');
  assert.equal(trailRole(trail, 'A4408'), 'onTrail');
  assert.equal(trailRole(trail, 'A5120'), 'offTrail');
});

test('FIFO allocation: three figures and totals', () => {
  const fifo = allocate(data, trail, 'FIFO');
  assert.equal(fifo.totals.victimLoss, 450000);
  assert.equal(fifo.totals.estTraceable, 110000);
  assert.equal(fifo.totals.unresolved, 20000);
  assert.equal(fifo.totals.withdrawn, 320000);
  assert.equal(fifo.totals.reachedCashOut, 320000);
  assert.equal(fifo.perAccount.A9011.estTraceable, 20000);
  assert.equal(fifo.perAccount.A4408.estTraceable, 90000);
  assert.equal(fifo.perAccount.A4408.observedBalance, 90000);
  assert.equal(fifo.perAccount.A4408.victimAttributed, 200000);
  assert.equal(fifo.perAccount.A5120.estTraceable, 0, 'no victim money in the shop account');
  assert.equal(fifo.warnings.length, 0);
});

test('money is conserved: traceable + unresolved + withdrawn = victim loss', () => {
  ['FIFO', 'LIFO'].forEach(m => {
    const a = allocate(data, trail, m);
    assert.equal(a.totals.estTraceable + a.totals.unresolved + a.totals.withdrawn, a.totals.victimLoss, m);
  });
});

test('estimated traceable never exceeds observed balance', () => {
  ['FIFO', 'LIFO'].forEach(m => {
    const a = allocate(data, trail, m);
    Object.values(a.perAccount).forEach(p => {
      if (p.observedBalance !== null) assert.ok(p.estTraceable <= p.observedBalance);
    });
  });
});

test('FIFO and LIFO differ when an account mixes victim and other money', () => {
  const mixed = JSON.parse(JSON.stringify(data));
  mixed.accounts.find(a => a.id === 'A9011').openingBalance = 5000; // ₹5,000 of other money already in ****9011
  const t = buildTrail(mixed);
  const fifo = allocate(mixed, t, 'FIFO');
  const lifo = allocate(mixed, t, 'LIFO');
  assert.equal(fifo.perAccount.A9011.estTraceable, 25000); // the older ₹5,000 left first
  assert.equal(lifo.perAccount.A9011.estTraceable, 20000); // the newest (victim) money left first
});

test('hold-request priority list', () => {
  const list = priorityList(allocate(data, trail, 'FIFO'), trail);
  assert.deepEqual(list.map(p => [p.account, p.estTraceable]), [['A4408', 90000], ['A9011', 20000]]);
});

test('mule rules flag the mule chain but not the innocent shop', () => {
  const res = Object.fromEntries(evaluateAll(data, trail).map(r => [r.account, r]));
  ['A7841', 'A3321', 'A7654', 'A9011', 'A5566', 'A6788'].forEach(id => assert.ok(res[id].suspected, id + ' should be suspected'));
  assert.equal(res.A4408.band, 'medium');
  assert.equal(res.A5120.score, 0);
  assert.equal(res.A5120.suspected, false);
  // every hit carries evidence rows
  Object.values(res).forEach(r => r.hits.forEach(h => assert.ok(h.evidence.length > 0, r.account + ' ' + h.rule)));
});

test('cross-trail match: website UPI ID equals the VPA that received the victim money', () => {
  const { matches } = crossTrailMatches(data);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].account, 'A7841');
  assert.equal(matches[0].strength, 'strong');
});

test('timeline keeps observations separate from events', () => {
  const tl = buildTimeline(data, trail);
  assert.equal(tl[0].type, 'domainCreated');
  const dns = tl.find(e => e.type === 'dnsObserved');
  assert.equal(dns.kind, 'observation');
  for (let i = 1; i < tl.length; i++) assert.ok(Date.parse(tl[i].time) >= Date.parse(tl[i - 1].time));
});

test('ordering tolerance: a debit printed slightly before its funding credit is still traced', () => {
  const d = JSON.parse(JSON.stringify(data));
  // ****3321's bank prints the credit 90 s late (minute precision / clock difference)
  d.transactions.find(t => t.id === 'T2').receiverRow.time = '2026-11-21T10:30:15+05:30';
  d.transactions.find(t => t.id === 'T4').time = '2026-11-21T10:29:30+05:30';
  d.transactions.find(t => t.id === 'T4').senderRow.time = '2026-11-21T10:29:30+05:30';
  const tr = buildTrail(d);
  assert.ok(tr.edges.some(e => e.txn.id === 'T4'), 'T4 should be traced within the tolerance');
  const strict = buildTrail(d, { orderToleranceSec: 0 });
  assert.ok(!strict.edges.some(e => e.txn.id === 'T4'), 'with zero tolerance the hop is lost');
});

test('fan-in: when two branches merge, transfers after the earliest arrival are followed', () => {
  const d = JSON.parse(JSON.stringify(data));
  // ****7654 also pays ****9011 at 10:31, earlier than ****3321's payment (10:33:52).
  d.transactions.push({ id: 'TX', from: 'A7654', to: 'A9011', amount: 10000, rail: 'IMPS', time: '2026-11-21T10:31:00+05:30',
    senderRow: { file: 'stmt_7654_bankD.pdf', page: 1, row: 9, rrn: '632510310099', time: '2026-11-21T10:31:00+05:30' },
    receiverRow: { file: 'stmt_9011_bankB.xlsx', page: 1, row: 9, rrn: '632510310099', time: '2026-11-21T10:31:01+05:30' }, narration: 'IMPS/demo' });
  // and ****9011 sends ₹9,000 at 10:32 — funded only by that earlier credit
  d.transactions.push({ id: 'TY', from: 'A9011', to: 'A5566', amount: 9000, rail: 'IMPS', time: '2026-11-21T10:32:00+05:30',
    senderRow: { file: 'stmt_9011_bankB.xlsx', page: 1, row: 10, rrn: '632510320098', time: '2026-11-21T10:32:00+05:30' },
    receiverRow: { file: 'stmt_5566_bankC.pdf', page: 1, row: 9, rrn: '632510320098', time: '2026-11-21T10:32:01+05:30' }, narration: 'IMPS/demo' });
  const tr = buildTrail(d);
  assert.ok(tr.edges.some(e => e.txn.id === 'TY'), 'transfer after the earlier branch should be traced');
  assert.equal(new Set(tr.edges.map(e => e.txn.id)).size, tr.edges.length, 'no transfer is counted twice');
});

test('infrastructure age at payment uses event times', () => {
  const age = infraAgeAtPayment(data, trail);
  // domain created 2026-11-20 09:58, victim paid 2026-11-21 10:24:31 -> 1 day 26 min
  assert.equal(age.domainMinutes, 24 * 60 + 27);
  assert.equal(age.certMinutes, 24 * 60 + 23);
});

test('statement view: rows in time order with calculated balance', () => {
  const v = statementView(data, 'A4408');
  assert.deepEqual(v.rows.map(r => [r.dir, r.amount]), [['CR', 200000], ['DR', 90000], ['DR', 20000]]);
  assert.equal(v.closing, 90000);
  assert.equal(v.credits - v.debits, 90000);
  const shop = statementView(data, 'A5120');
  assert.equal(shop.rows.length, 12);
  assert.equal(shop.closing, 40000 + shop.credits - shop.debits);
  const missing = statementView(data, 'A2290');
  assert.equal(missing.available, false);
  assert.equal(missing.rows.length, 0);
});

test('intake status: reporting delay and statements still needed', () => {
  const st = intakeStatus(data, trail);
  assert.equal(st.delayMinutes, 100); // paid 10:24:31, complaint 12:05 -> 1 h 40 min
  assert.equal(st.trailAccounts, 8);
  assert.equal(st.received.length, 7);
  assert.deepEqual(st.missing, ['A2290']);
  assert.ok(st.hasWebsiteEvidence && st.hasDomain);
});
