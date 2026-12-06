/*
 * Valai prototype — case built from the intake CSVs in data/ (embedded in js/data/intake-csv.js).
 *   data/suspected_accounts.csv          — UPI IDs decoded from QR images / supplied by the officer
 *   data/complaint_UTR_133829579561.csv  — the one payment receipt we have
 *
 * This file holds RAW evidence only. Flags, link classes and money figures are computed in js/lib/.
 * Nothing here is invented: fields the evidence does not show are left empty (null) for the officer.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./intake-csv.js'));
  else root.JM_CASE = factory(root.JM_INTAKE_CSV);
})(typeof self !== 'undefined' ? self : this, function (INTAKE) {
  // Small CSV reader (quoted fields, commas and new lines inside quotes).
  function parseCsv(text) {
    const rows = []; let row = [], cell = '', q = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim() !== ''));
  }
  function records(text) {
    const [head, ...body] = parseCsv(text);
    return body.map(r => { const o = {}; head.forEach((h, i) => { o[h.trim()] = (r[i] || '').trim(); }); return o; });
  }
  const split = s => (s || '').split(';').map(x => x.trim()).filter(Boolean);
  const SEEN = { ta: 'தெரியவில்லை', en: 'Not known', tng: 'Theriyala' };

  // ---- complaint (Field,Value) ----
  const cf = {}; records(INTAKE.complaint.text).forEach(r => { cf[r.Field] = r.Value || null; });
  const amount = Number(String(cf.Amount || '').replace(/[^\d.]/g, ''));
  const dm = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})(?::(\d{2}))?$/.exec(cf['Transaction Date'] || '');
  const txnTime = dm ? dm[3] + '-' + dm[2] + '-' + dm[1] + 'T' + dm[4] + ':' + dm[5] + ':' + (dm[6] || '00') + '+05:30' : null;
  const last4 = (cf['Account No'] || '').replace(/\D/g, '').slice(-4);
  const receiptFile = 'payment_receipt_screenshot (WhatsApp_Image_2026-12-06_at_15.28.25.jpeg)';

  // ---- suspected accounts ----
  const suspects = records(INTAKE.suspects.text).map(r => ({
    id: 'S' + String(r.sr_no).padStart(2, '0'),
    masked: r.upi_id,
    bank: 'UPI ' + r.handle + ' · bank to confirm',
    ifsc: null,
    vpa: r.upi_id,
    role: 'account',
    holder: r.name_on_qr ? { ta: r.name_on_qr, en: r.name_on_qr } : SEEN,
    openingBalance: null,
    statement: { available: false, file: null, period: null },
    // Why this account is on the list: the evidence it came from (shown with rule R7).
    reported: {
      sources: split(r.sources), mobile: r.mobile_from_upi_id || null, nameOnQr: r.name_on_qr || null,
      amounts: split(r.qr_amounts_inr).map(Number), refs: split(r.qr_note_or_ref),
      linkedTxn: r.linked_txn || null, linkedName: r.linked_name || null, notes: r.notes || '', status: r.status || ''
    }
  }));

  const victim = {
    id: 'V' + (last4 || '0000'), masked: '••' + (last4 || '????'), bank: cf.Bank || 'Not known', ifsc: cf.IFSC, vpa: null, role: 'victim',
    holder: cf['Complainant Name'] ? { ta: cf['Complainant Name'], en: cf['Complainant Name'] } : SEEN, openingBalance: null,
    statement: { available: false, file: null, period: null }
  };
  const payee = {
    id: 'P1', masked: cf['Paid To'] || 'Payee', bank: 'Not known', ifsc: null, vpa: null, role: 'account',
    holder: cf['Paid To'] ? { ta: cf['Paid To'], en: cf['Paid To'] } : SEEN, openingBalance: null,
    statement: { available: false, file: null, period: null }
  };

  const evidenceVpas = suspects.map(s => s.vpa);
  const evidenceFiles = Array.from(new Set(suspects.flatMap(s => s.reported.sources)));

  return {
    case: {
      id: 'JM/2026/INTAKE-0612',
      title: { ta: 'UPI பணப் புகார் — QR சான்று', en: 'UPI payment complaint — QR evidence', tng: 'UPI payment pugaar — QR saandru' },
      station: { ta: 'காவல் நிலையம்: அதிகாரி நிரப்பவும்', en: 'Station: officer to fill', tng: 'Station: officer fill pannanum' },
      status: { ta: 'விசாரணையில்', en: 'Under investigation', tng: 'Visaranai-la' },
      ncrpAck: cf['NCRP Acknowledgement No'] || 'Not recorded yet',
      firNo: 'Not recorded yet',
      complaintReceived: null,
      victimTxnId: 'T1',
      summary: {
        ta: 'புகார்தாரர் WhatsApp Pay மூலம் ₹' + amount.toLocaleString('en-IN') + ' செலுத்தினார். QR சான்றிலிருந்து ' + suspects.length + ' UPI ID-கள் சந்தேகப் பட்டியலில் உள்ளன.',
        en: 'The complainant paid ₹' + amount.toLocaleString('en-IN') + ' by WhatsApp Pay. ' + suspects.length + ' UPI IDs from QR evidence are on the suspected list.',
        tng: 'Pugaar kuduthavar WhatsApp Pay-la ₹' + amount.toLocaleString('en-IN') + ' pay pannaanga. QR saandru-la irundhu ' + suspects.length + ' UPI ID sandhega list-la irukku.'
      },
      source: { suspects: INTAKE.suspects.name, complaint: INTAKE.complaint.name }
    },

    accounts: [victim, payee].concat(suspects),

    transactions: [
      { id: 'T1', from: victim.id, to: payee.id, amount, rail: 'UPI', time: txnTime,
        senderRow: { file: receiptFile, page: 1, row: 1, rrn: cf['UTR No'], time: txnTime },
        receiverRow: null,
        narration: 'WhatsApp Pay / ' + cf['UTR No'] + ' / ' + (cf['Paid To'] || '') + ' / from ' + (cf.Bank || '') + ' ••' + last4 }
    ],

    // No website, domain or IP in the evidence so far.
    digital: {
      domain: null, certificate: null, dns: [], ip: null,
      // Social-media pages shared with the case (data/social_profiles.csv). Viewed passively; never contacted.
      social: INTAKE.social ? records(INTAKE.social.text) : [],
      websiteEvidence: {
        file: evidenceFiles.length + ' QR images / UPI IDs (' + INTAKE.suspects.name + ')',
        suppliedBy: { ta: 'விசாரணை அதிகாரி', en: 'Investigating officer', tng: 'Visaranai officer (IO)' },
        vpas: evidenceVpas, phones: []
      }
    }
  };
});
