const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('./fixtures/demo-case-data.js');
const directory = require('./fixtures/demo-directory.js');
const { buildTrail } = require('../js/lib/trace.js');
const { allocate } = require('../js/lib/allocation.js');
const { crossTrailMatches } = require('../js/lib/correlate.js');
const { buildRequests, checkCompleteness, isCgnat, routeBank } = require('../js/lib/requests.js');

const trail = buildTrail(data);
const A = { data, trail, alloc: { FIFO: allocate(data, trail, 'FIFO'), LIFO: allocate(data, trail, 'LIFO') }, match: crossTrailMatches(data) };
const drafts = buildRequests(A, directory);
const fullOfficer = { name: 'SI Demo Officer', designation: 'Sub-Inspector', provisionConfirmed: true, deadline: '2026-11-25' };

test('drafts are generated for holds, the unresolved hop, the registrar and the host', () => {
  assert.deepEqual(drafts.map(d => d.id), ['REQ-HOLD-4408', 'REQ-HOLD-9011', 'REQ-STMT-2290', 'REQ-CCTV-5566', 'REQ-CCTV-6788', 'REQ-REG-1', 'REQ-HOST-1', 'REQ-CERTIN-1']);
});

test('bank routing uses IFSC first, then the UPI handle', () => {
  assert.deepEqual(routeBank({ ifsc: 'BNKE0000654', vpa: 'x@banke', bank: 'Bank E' }, directory), { bank: 'Bank E', by: 'IFSC', input: 'BNKE0000654' });
  assert.deepEqual(routeBank({ ifsc: '', vpa: 'growthpay@BankB', bank: '?' }, directory), { bank: 'Bank B', by: 'UPI', input: '@BankB' });
  assert.equal(drafts[0].recipient.name, 'Bank E — Nodal Officer (Cyber)');
});

test('hold drafts carry the estimate and the incoming RRN', () => {
  const d = drafts.find(x => x.id === 'REQ-HOLD-4408');
  assert.equal(d.estimate, 90000);
  assert.ok(d.identifiers.some(i => i.label === 'Incoming UTR/RRN' && i.value === '632510350511'));
});

test('completeness: officer fields are required before a draft is complete', () => {
  const d = drafts.find(x => x.id === 'REQ-HOLD-4408');
  const empty = checkCompleteness(d, {});
  assert.equal(empty.complete, false);
  const missing = empty.checks.filter(c => !c.ok).map(c => c.key);
  assert.deepEqual(missing, ['provision', 'deadline', 'officerName', 'officerDesignation']);
  assert.equal(checkCompleteness(d, fullOfficer).complete, true);
});

test('completeness flags a missing nodal contact (not invented)', () => {
  const d = drafts.find(x => x.id === 'REQ-STMT-2290'); // Bank A has a demo contact
  assert.equal(checkCompleteness(d, fullOfficer).complete, true);
  const noContact = Object.assign({}, d, { recipient: Object.assign({}, d.recipient, { contact: null }) });
  assert.equal(checkCompleteness(noContact, fullOfficer).checks.find(c => c.key === 'recipientContact').ok, false);
});

test('every time in a draft carries a time zone', () => {
  drafts.forEach(d => assert.ok(checkCompleteness(d, fullOfficer).checks.find(c => c.key === 'timeZone').ok, d.id));
});

test('CGNAT safeguard: shared IPs make the source port mandatory', () => {
  assert.equal(isCgnat('100.70.1.2', 'AS64500', directory).shared, true);
  assert.equal(isCgnat('203.0.113.45', 'AS64510', directory).shared, true);   // carrier ASN
  assert.equal(isCgnat('203.0.113.45', 'AS64500', directory).shared, false);  // cloud host
  const host = drafts.find(x => x.id === 'REQ-HOST-1');
  assert.equal(host.ip.shared, false);
  const sharedDraft = Object.assign({}, host, { ip: Object.assign({}, host.ip, { shared: true }) });
  assert.equal(checkCompleteness(sharedDraft, fullOfficer).complete, false);
  assert.equal(checkCompleteness(sharedDraft, Object.assign({ sourcePort: '51234' }, fullOfficer)).complete, true);
});

test('CERT-In report: real published address, passive identifiers only, no legal-notice checks', () => {
  const c = drafts.find(x => x.id === 'REQ-CERTIN-1');
  assert.equal(c.recipient.contact, 'incident@cert-in.org.in');
  assert.equal(c.notice, false);
  const labels = c.identifiers.map(i => i.label);
  ['Domain', 'IP address (DNS)', 'UPI ID shown on the site'].forEach(l => assert.ok(labels.includes(l), l));
  c.identifiers.filter(i => i.isTime).forEach(i => assert.match(i.value, /\+05:30$/));
  const keys = checkCompleteness(c, { name: 'IO', designation: 'SI' }).checks.map(k => k.key);
  assert.ok(!keys.includes('provision') && !keys.includes('deadline'));
  assert.equal(checkCompleteness(c, { name: 'IO', designation: 'SI' }).complete, true);
});

test('CCTV requests: one per cash-out account, every withdrawal with its place and IST time', () => {
  ['REQ-CCTV-5566', 'REQ-CCTV-6788'].forEach(id => {
    const d = drafts.find(x => x.id === id);
    const cashIds = trail.cashOuts.filter(c => c.account === d.account).map(c => c.txn.id);
    assert.deepEqual(d.places.map(p => p.txnId), cashIds);
    d.identifiers.filter(i => i.time).forEach(i => assert.match(i.time, /\+05:30$/));
    assert.ok(d.records.includes('cctvWindow') && d.records.includes('preserve'));
  });
});
