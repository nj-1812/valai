const test = require('node:test');
const assert = require('node:assert/strict');
global.self = global; // i18n.js attaches to self in the browser
const I = require('../js/i18n.js');
const data = require('./fixtures/demo-case-data.js');

test('every interface string exists in Tamil, English and Tanglish', () => {
  const missing = [];
  Object.keys(I._STR).forEach(k => ['ta', 'en', 'tng'].forEach(l => { if (!I._STR[k][l]) missing.push(k + ':' + l); }));
  Object.keys(I._JARGON).forEach(k => ['ta', 'en', 'tng'].forEach(l => { if (!I._JARGON[k][l]) missing.push('jargon ' + k + ':' + l); }));
  assert.deepEqual(missing, []);
});

test('placeholders are the same in every language', () => {
  const ph = s => (s.match(/\{\w+\}/g) || []).sort().join(',');
  Object.keys(I._STR).forEach(k => {
    const e = ph(I._STR[k].en);
    assert.equal(ph(I._STR[k].ta), e, k + ' ta');
    assert.equal(ph(I._STR[k].tng), e, k + ' tng');
  });
});

test('case text shown on screen has all three languages', () => {
  ['title', 'station', 'status', 'summary'].forEach(f => ['ta', 'en', 'tng'].forEach(l => assert.ok(data.case[f][l], f + ':' + l)));
});

test('switching language changes output and ignores unknown codes', () => {
  I.setLang('tng'); assert.equal(I.t('kpiLoss'), 'Victim nashtam');
  I.setLang('en'); assert.equal(I.t('kpiLoss'), 'Victim loss');
  I.setLang('xx'); assert.equal(I.getLang(), 'en');
  I.setLang('ta'); assert.equal(I.htmlLang(), 'ta'); assert.equal(I.t('appName'), 'வலை');
  I.setLang('tng'); assert.equal(I.htmlLang(), 'ta-Latn');
});

test('helplines are real actions: tel: digits or https official .gov.in sites', () => {
  const H = require('../js/data/helplines.js');
  const want = { '1930': ['tel:1930', 'https://cybercrime.gov.in/'], chakshu: ['https://sancharsaathi.gov.in/sfc/'], ceir: ['https://www.ceir.gov.in/'],
    rbi: ['tel:14448', 'https://cms.rbi.org.in/'], '112': ['tel:112'] };
  H.list.forEach(h => {
    const got = h.actions.map(a => a.kind === 'tel' ? 'tel:' + a.value : a.url);
    assert.deepEqual(got, want[h.id], h.id);
    h.actions.forEach(a => {
      if (a.kind === 'tel') assert.match(a.value, /^\d{3,5}$/);
      else assert.match(a.url, /^https:\/\/([a-z0-9-]+\.)*(gov\.in|org\.in)\//);
    });
    ['ta', 'en', 'tng'].forEach(l => assert.ok(I._STR[h.desc][l], h.desc + ':' + l));
  });
});

test('no Hindi (Devanagari) text anywhere in the interface strings', () => {
  const dev = /[\u0900-\u097F]/;
  const bad = [];
  Object.keys(I._STR).forEach(k => Object.values(I._STR[k]).forEach(v => { if (dev.test(v)) bad.push(k); }));
  Object.keys(I._JARGON).forEach(k => Object.values(I._JARGON[k]).forEach(v => { if (dev.test(v)) bad.push('jargon ' + k); }));
  assert.deepEqual(bad, []);
});
