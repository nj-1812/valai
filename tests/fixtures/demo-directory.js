/*
 * FICTIONAL routing directory for the demo.
 * In a real deployment: IFSC -> bank from the public IFSC dataset; UPI handle -> bank from a maintained,
 * verified table; nodal-officer contacts from an editable directory with source notes.
 * Contacts that are not public stay as placeholders — never invented.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JM_DIRECTORY = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return {
    ifscPrefix: { BNKA: 'Bank A', BNKB: 'Bank B', BNKC: 'Bank C', BNKD: 'Bank D', BNKE: 'Bank E' },
    upiHandle: { banka: 'Bank A', bankb: 'Bank B', bankc: 'Bank C', bankd: 'Bank D', banke: 'Bank E' },
    nodal: {
      'Bank A': { contact: 'nodal.cyber@bank-a.example', source: 'Demo directory' },
      'Bank B': { contact: 'nodal.cyber@bank-b.example', source: 'Demo directory' },
      'Bank C': { contact: null, source: 'Not public — officer to fill' },
      'Bank D': { contact: 'nodal.cyber@bank-d.example', source: 'Demo directory' },
      'Bank E': { contact: 'nodal.cyber@bank-e.example', source: 'Demo directory' }
    },
    // Home branch of each account, looked up from its IFSC (FICTIONAL branches for the demo; Tamil Nadu cities for realism).
    // This is where the account is HELD — not where an online payment was made.
    branches: {
      BNKA0000123: { branch: { en: 'T. Nagar', ta: 'தி. நகர்' }, city: { en: 'Chennai', ta: 'சென்னை' }, district: { en: 'Chennai', ta: 'சென்னை' }, state: { en: 'Tamil Nadu', ta: 'தமிழ்நாடு' }, pin: '600017' },
      BNKB0000456: { branch: { en: 'R.S. Puram', ta: 'ஆர்.எஸ். புரம்' }, city: { en: 'Coimbatore', ta: 'கோயம்புத்தூர்' }, district: { en: 'Coimbatore', ta: 'கோயம்புத்தூர்' }, state: { en: 'Tamil Nadu', ta: 'தமிழ்நாடு' }, pin: '641002' },
      BNKC0000789: { branch: { en: 'Anna Nagar', ta: 'அண்ணா நகர்' }, city: { en: 'Madurai', ta: 'மதுரை' }, district: { en: 'Madurai', ta: 'மதுரை' }, state: { en: 'Tamil Nadu', ta: 'தமிழ்நாடு' }, pin: '625020' },
      BNKD0000321: { branch: { en: 'Thillai Nagar', ta: 'தில்லை நகர்' }, city: { en: 'Tiruchirappalli', ta: 'திருச்சிராப்பள்ளி' }, district: { en: 'Tiruchirappalli', ta: 'திருச்சிராப்பள்ளி' }, state: { en: 'Tamil Nadu', ta: 'தமிழ்நாடு' }, pin: '620018' },
      BNKB0000457: { branch: { en: 'Fairlands', ta: 'ஃபேர்லேண்ட்ஸ்' }, city: { en: 'Salem', ta: 'சேலம்' }, district: { en: 'Salem', ta: 'சேலம்' }, state: { en: 'Tamil Nadu', ta: 'தமிழ்நாடு' }, pin: '636016' },
      BNKE0000654: { branch: { en: 'Palayamkottai', ta: 'பாளையங்கோட்டை' }, city: { en: 'Tirunelveli', ta: 'திருநெல்வேலி' }, district: { en: 'Tirunelveli', ta: 'திருநெல்வேலி' }, state: { en: 'Tamil Nadu', ta: 'தமிழ்நாடு' }, pin: '627002' },
      BNKC0000790: { branch: { en: 'Station Road', ta: 'ஸ்டேஷன் ரோடு' }, city: { en: 'Erode', ta: 'ஈரோடு' }, district: { en: 'Erode', ta: 'ஈரோடு' }, state: { en: 'Tamil Nadu', ta: 'தமிழ்நாடு' }, pin: '638001' },
      BNKD0000322: { branch: { en: 'Katpadi', ta: 'காட்பாடி' }, city: { en: 'Vellore', ta: 'வேலூர்' }, district: { en: 'Vellore', ta: 'வேலூர்' }, state: { en: 'Tamil Nadu', ta: 'தமிழ்நாடு' }, pin: '632007' },
      BNKA0000124: { branch: { en: 'Koramangala', ta: 'கோரமங்களா' }, city: { en: 'Bengaluru', ta: 'பெங்களூரு' }, district: { en: 'Bengaluru', ta: 'பெங்களூரு' }, state: { en: 'Karnataka', ta: 'கர்நாடகா' }, pin: '560034' },
      BNKA0000125: { branch: { en: 'Mylapore', ta: 'மயிலாப்பூர்' }, city: { en: 'Chennai', ta: 'சென்னை' }, district: { en: 'Chennai', ta: 'சென்னை' }, state: { en: 'Tamil Nadu', ta: 'தமிழ்நாடு' }, pin: '600004' },
    },
    // Approximate city-centre coordinates (latitude, longitude) for the schematic Places view. Not addresses.
    cityCoords: { Chennai: [13.08, 80.27], Coimbatore: [11.02, 76.96], Madurai: [9.93, 78.12], Tiruchirappalli: [10.79, 78.70], Salem: [11.66, 78.15],
      Tirunelveli: [8.73, 77.70], Erode: [11.34, 77.72], Vellore: [12.92, 79.13], Bengaluru: [12.97, 77.59] },
    // Carrier ASNs whose IPs are typically shared by many subscribers (CGNAT). Fictional numbers.
    carrierAsns: ['AS64510', 'AS64511'],
    verifiedOn: '2026-11-21'
  };
});
