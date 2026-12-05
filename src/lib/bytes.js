/* Bytes to base64 and back. Font files cross between the background script and a page as
   base64 text, because a message has to be JSON-safe. Pure: also loaded by the unit tests. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  var CHUNK = 0x8000;

  SES.bytes = {
    /* Uint8Array -> base64 */
    toBase64: function (u8) {
      var parts = [];
      for (var i = 0; i < u8.length; i += CHUNK) {
        parts.push(String.fromCharCode.apply(null, u8.subarray(i, i + CHUNK)));
      }
      return g.btoa(parts.join(''));
    },
    /* base64 -> Uint8Array, or null when the text is not base64 */
    fromBase64: function (text) {
      if (typeof text !== 'string' || !text) return null;
      var bin;
      try { bin = g.atob(text); } catch (e) { return null; }
      var u8 = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return u8;
    }
  };
})(globalThis);
