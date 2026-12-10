/* Copy or print verses: the background side. A content script cannot open a page of the
   extension (nothing in SES is web-accessible), and the popup cannot place a tab beside the one
   it was opened over, so both ask here. The page opens next to the Sefaria tab and is told
   which tab that is; it then asks that tab for its verses (src/modules/verses/module.js). */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;
  var HOSTS = /^https:\/\/(www\.sefaria\.org|www\.sefaria\.org\.il|voices\.sefaria\.org)\//;

  SES.bg.onMessage('ses:verses-open', function (message, sender) {
    /* The list on Sefaria's page asks from its own tab; a page of the extension's own (the
       popup) names the tab in front. */
    var fromPage = typeof sender.url === 'string' && sender.url.indexOf(chrome.runtime.getURL('')) !== 0;
    var id = fromPage ? sender.tab && sender.tab.id : message.tab;
    if (typeof id !== 'number') throw new Error('notext');
    return chrome.tabs.get(id).then(function (tab) {
      /* A tab's address is known here only for Sefaria's hosts (the host permissions). */
      if (!tab || !HOSTS.test(tab.url || '')) throw new Error('notext');
      return chrome.tabs.create({
        url: chrome.runtime.getURL('src/ui/verses.html') + '?tab=' + id,
        windowId: tab.windowId,
        index: tab.index + 1,
        openerTabId: id
      });
    }).then(function () { return null; });
  });
})(globalThis);
