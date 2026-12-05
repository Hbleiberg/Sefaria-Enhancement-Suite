/* Hebrew font switcher: the background side. A content script cannot read the package's own
   files (they are deliberately not web-accessible), so it asks for a bundled font here and
   gets the bytes back as base64. Only files named in the module's own list are ever read. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;

  SES.bg.onMessage('ses:font', function (message) {
    var def = SES.defs.byId.fonts;
    var id = message && message.id;
    var font = typeof id === 'string' && Object.prototype.hasOwnProperty.call(def.fontById, id) ? def.fontById[id] : null;
    if (!font) throw new Error('unknown font');
    return g.fetch(chrome.runtime.getURL('fonts/' + font.file))
      .then(function (r) {
        if (!r.ok) throw new Error('font file missing');
        return r.arrayBuffer();
      })
      .then(function (buf) { return SES.bytes.toBase64(new Uint8Array(buf)); });
  });
})(globalThis);
