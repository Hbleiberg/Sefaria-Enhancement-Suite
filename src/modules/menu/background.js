/* The settings button: the background side. A content script cannot read the package's own
   files (they are deliberately not web-accessible) and cannot open the options page, so it
   asks here for both. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;

  /* The popup's own stylesheet, as text, for the drop-down drawn in the page. */
  SES.bg.onMessage('ses:ui-css', function () {
    return g.fetch(chrome.runtime.getURL('src/ui/ui.css')).then(function (r) {
      if (!r.ok) throw new Error('stylesheet missing');
      return r.text();
    });
  });

  SES.bg.onMessage('ses:open-options', function () {
    chrome.runtime.openOptionsPage(function () { void chrome.runtime.lastError; });
    return null;
  });
})(globalThis);
