/*
 * Routing directory for requests. The demo (fictional) directory now lives in tests/fixtures/demo-directory.js.
 * Left empty on purpose: banks behind the UPI handles in this case, branches and nodal-officer contacts
 * are for the officer to confirm and fill in — never invented.
 * To add one: ifscPrefix { CODE: 'Bank name' }, upiHandle { handle: 'Bank name' }, nodal { 'Bank name': { contact, source } }.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JM_DIRECTORY = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return {
    ifscPrefix: {},
    upiHandle: {},
    nodal: {},
    branches: {},
    cityCoords: {},
    carrierAsns: [],
    verifiedOn: null
  };
});
