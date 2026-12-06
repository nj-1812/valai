const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('./fixtures/demo-case-data.js');
const directory = require('./fixtures/demo-directory.js');
const { buildTrail } = require('../js/lib/trace.js');
const C = require('../js/lib/correlate.js');
const trail = buildTrail(data);
const A = { data, trail };

test('every account has a home branch from its IFSC', () => {
  data.accounts.forEach(a => assert.ok(C.branchOf(directory, a.ifsc), a.id + ' ' + a.ifsc));
});

test('cash withdrawals carry the ATM/branch printed in the narration; online transfers have no physical place', () => {
  trail.cashOuts.forEach(c => {
    const p = C.txnPlace(data, directory, c.txn);
    assert.equal(p.online, false); assert.equal(p.source, 'statement narration');
    assert.ok(c.txn.narration.includes(p.code), c.txn.id + ' narration shows ' + p.code);
  });
  const t1 = C.txnPlace(data, directory, trail.edges[0].txn);
  assert.equal(t1.online, true); assert.equal(t1.kind, 'online');
  assert.equal(t1.fromBranch.city.en, 'Chennai'); assert.equal(t1.toBranch.city.en, 'Coimbatore');
});

test('places summary: cash totals per city add up to all cash withdrawn', () => {
  const rows = C.placesSummary(A, directory);
  const cash = rows.reduce((s, r) => s + r.cashTotal, 0);
  assert.equal(cash, trail.cashOuts.reduce((s, c) => s + c.txn.amount, 0));
  const erode = rows.find(r => r.city.en === 'Erode'); assert.equal(erode.cashTotal, 230000);
  const vellore = rows.find(r => r.city.en === 'Vellore'); assert.equal(vellore.cashTotal, 90000);
  assert.equal(rows[0].city.en, 'Chennai', 'victim city first');
  assert.ok(rows.some(r => r.state.en === 'Karnataka'), 'money crossed into another state');
});

test('city flows: every transfer counted once, between home-branch cities', () => {
  const flows = C.cityFlows(A, directory);
  assert.equal(flows.reduce((s, f) => s + f.txns.length, 0), trail.edges.length);
  assert.equal(flows.reduce((s, f) => s + f.amount, 0), trail.edges.reduce((s, e) => s + e.txn.amount, 0));
  assert.ok(flows.some(f => f.from.en === 'Chennai' && f.to.en === 'Coimbatore'));
});
