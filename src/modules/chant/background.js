/* Chant-along: the background side. Two jobs.
   1. A content script cannot read the package's own files (they are deliberately not
      web-accessible), so it asks here for the timing table of the parasha a verse is in.
      Only files named in the package's own index are ever read; no request leaves the browser.
   2. The keyboard shortcut is delivered here by the browser; it is passed on to the tab, where
      the module (if it is on) plays or pauses. Sefaria's own key handling is never involved. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;
  var DIR = 'data/pockettorah/';

  function readJson(rel) {
    return g.fetch(chrome.runtime.getURL(rel)).then(function (r) {
      if (!r.ok) throw new Error('timing file missing');
      return r.json();
    });
  }

  function isCount(n) { return typeof n === 'number' && n > 0 && n < 1000 && Math.floor(n) === n; }

  SES.bg.onMessage('ses:chant-data', function (message) {
    var book = message && message.book, c = message && message.c, v = message && message.v;
    if (SES.chant.BOOKS.indexOf(book) === -1 || !isCount(c) || !isCount(v)) throw new Error('not a Torah verse');
    return readJson(DIR + 'index.json').then(function (raw) {
      var index = SES.chant.cleanIndex(raw);
      if (!index) throw new Error('bad timing index');
      var at = SES.chant.findRow(index, book, c, v);
      if (at === -1) throw new Error('no recording for that verse');
      return readJson(DIR + index[at].file).then(function (data) {
        return { index: index, at: at, data: data };
      });
    });
  });

  if (chrome.commands && chrome.commands.onCommand) {
    chrome.commands.onCommand.addListener(function (command, tab) {
      if (command !== 'chant-toggle') return;
      function send(to) {
        if (!to || typeof to.id !== 'number') return;
        /* No listener in the tab (the module is off, or it is not a Sefaria page) is not an error. */
        chrome.tabs.sendMessage(to.id, { type: 'ses:chant-toggle' }, function () { void chrome.runtime.lastError; });
      }
      if (tab && typeof tab.id === 'number') { send(tab); return; }
      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        void chrome.runtime.lastError;
        send(tabs && tabs[0]);
      });
    });
  }
})(globalThis);
