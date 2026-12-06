const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../js/lib/complaint.js');
const data = require('./fixtures/demo-case-data.js');
const NOW = Date.parse('2026-11-22T10:00:00+05:30');
const sample = f => fs.readFileSync(path.join(__dirname, 'fixtures', 'samples', f), 'utf8');

test('all three sample formats import to the same values', () => {
  const got = ['csv', 'json', 'txt'].map(e => C.parseComplaintFile('complaint_sample.' + e, sample('complaint_sample.' + e)).values);
  ['received', 'txnTime', 'amount', 'utr', 'mobile', 'fraudType', 'ifsc'].forEach(k => {
    got.forEach(v => assert.equal(v[k], got[0][k], k));
  });
  assert.equal(got[0].txnTime, '2026-11-21T10:24:31'); // JSON gave UTC "Z"; converted to IST
  assert.equal(got[0].received, '2026-11-21T12:05:00');
  assert.equal(got[0].amount, '450000');
  assert.equal(got[0].mobile, '9000000099');
  assert.equal(got[2].description.split('\n').length, 2); // continuation line kept
});

test('unknown labels are listed, not guessed', () => {
  const r = C.parseComplaintFile('c.csv', sample('complaint_sample.csv'));
  assert.deepEqual(r.unused, ['Police Station']);
  assert.equal(r.filled.length, 15);
});

test('sample passes the format check and reports the delay', () => {
  const r = C.validateComplaint(C.parseComplaintFile('c.txt', sample('complaint_sample.txt')).values, NOW);
  assert.deepEqual(r.errors, []);
  assert.equal(r.delayMinutes, 100);
});

test('format check catches bad values', () => {
  const r = C.validateComplaint({ received: '2026-11-21T09:00', txnTime: '2026-11-21T10:00', name: 'X', mobile: '12345', fraudType: 'investment',
    amount: '4.5 lakh', utr: '1234', ifsc: 'BANK123', payee: 'bad@', website: 'not a site', description: 'd', suspectPhone: '999, 9000000001' }, NOW);
  const codes = r.errors.map(e => e.field + ':' + e.code).sort();
  assert.deepEqual(codes, ['amount:amount', 'ifsc:ifsc', 'mobile:mobile', 'payee:vpa', 'txnTime:order', 'utr:utr', 'website:url'].sort());
  assert.deepEqual(r.warnings.map(w => w.code), ['phone']);
  const empty = C.validateComplaint({}, NOW);
  assert.equal(empty.errors.filter(e => e.code === 'required').length, 7);
  assert.ok(empty.warnings.some(w => w.code === 'noUtr'));
  assert.ok(C.validateComplaint({ received: '2027-01-01T10:00' }, NOW).errors.some(e => e.code === 'future'));
});

test('date and amount readers', () => {
  assert.equal(C.parseDateTimeIST('31-02-2026 10:00'), null);
  assert.equal(C.parseDateTimeIST('21/11/2026 12:05 AM'), '2026-11-21T00:05:00');
  assert.equal(C.parseAmountIN('Rs. 1,00,000.50'), 100000.5);
  assert.equal(C.parseAmountIN('0'), null);
  assert.equal(C.normMobile('+91-98765 43210'), '9876543210');
});

test('cross-check finds the same identifiers in the case evidence', () => {
  const v = C.parseComplaintFile('c.csv', sample('complaint_sample.csv')).values;
  const kinds = C.crossCheckComplaint(v, data).map(x => x.kind + (x.txnId || x.acctId || ''));
  assert.deepEqual(kinds, ['utrT1', 'vpaAcctA7841', 'vpaSite', 'phoneSite', 'domain']);
  assert.equal(C.crossCheckComplaint(v, data)[0].amountMatches, true);
  assert.deepEqual(C.crossCheckComplaint({ utr: '999999999999', payee: 'x@y' }, data), []);
});

test('masking for lists', () => {
  assert.equal(C.maskName('Demo Complainant'), 'D••• C•••');
  assert.equal(C.maskMobile('9000000099'), '******0099');
  assert.equal(C.maskAcct('000012341284'), '****1284');
});

test('embedded sample is identical to the sample file', () => {
  assert.equal(require('./fixtures/demo-complaint-sample.js').text, sample('complaint_sample.csv'));
});
