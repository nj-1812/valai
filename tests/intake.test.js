const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const INTAKE = require('../js/data/intake-csv.js');
const data = require('../js/data/case-data.js');
const { buildTrail } = require('../js/lib/trace.js');
const { evaluateAll } = require('../js/lib/rules.js');

test('embedded intake CSVs match data/*.csv (run npm run embed after editing)', () => {
  ['suspects', 'complaint', 'social'].forEach(k => {
    const file = fs.readFileSync(path.join(__dirname, '..', 'data', INTAKE[k].name), 'utf8').replace(/^﻿/, '');
    assert.equal(INTAKE[k].text, file);
  });
});

test('every UPI ID in suspected_accounts.csv is a suspected account via R7, with its evidence files', () => {
  const trail = buildTrail(data);
  const rules = evaluateAll(data, trail);
  const reported = data.accounts.filter(a => a.reported);
  assert.ok(reported.length > 0);
  reported.forEach(a => {
    const r = rules.find(x => x.account === a.id);
    assert.ok(r && r.suspected, a.vpa);
    const h = r.hits.find(x => x.rule === 'R7');
    assert.deepEqual(h.evidence.map(e => e.file), a.reported.sources);
  });
});

test('victim payment comes from the complaint CSV; payee without a statement stays unresolved', () => {
  const trail = buildTrail(data);
  assert.equal(trail.rootTxn.amount, 1350);
  assert.equal(trail.rootTxn.senderRow.rrn, '133829579561');
  assert.equal(trail.edges[0].link.cls, 'unresolved');
});
