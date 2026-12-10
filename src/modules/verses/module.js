/* Copy or print verses: the content side. It draws nothing on Sefaria's page. While the tool is
   on it answers one question from the extension's own copy-or-print page: which verses this
   page shows. The answer is read from the DOM at that moment, through the adapter, and nothing
   is kept. docs/modules/verses.md. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;
  var MAX = 3000;          // verses in one answer: a whole book loaded by scrolling is far less
  var listener = null;

  function tidy(text) { return String(text || '').replace(/[\s ]+/g, ' ').trim(); }

  function before(a, b) {
    var pos = a.compareDocumentPosition(b);
    return pos & 4 ? -1 : pos & 2 ? 1 : 0;   // 4: b follows a
  }

  /* The verses of each main panel, in the order the page shows them:
     { origin, texts: [{ verses: [{ ref, he, en }] }] }. The side column is left out. */
  function collect() {
    var blocks = [];
    var stop = SES.adapter.subscribe(function (event) { if (event.type === 'added') blocks.push(event.block); });
    stop();
    var panels = [];
    var byPanel = new Map();
    blocks.forEach(function (b) {
      if (b.kind !== 'segment' || b.sidebar || !b.segment || !b.ref || !b.panel) return;
      var p = byPanel.get(b.panel);
      if (!p) {
        p = { el: b.panel, segs: new Map(), list: [] };
        byPanel.set(b.panel, p);
        panels.push(p);
      }
      var v = p.segs.get(b.segment);
      if (!v) {
        v = { el: b.segment, ref: b.ref, he: '', en: '' };
        p.segs.set(b.segment, v);
        p.list.push(v);
      }
      v[b.lang === 'he' ? 'he' : 'en'] = tidy(SES.spoken(b.el));
    });
    panels.sort(function (a, b) { return before(a.el, b.el); });
    var left = MAX;
    return {
      origin: g.location.origin,
      texts: panels.map(function (p) {
        p.list.sort(function (a, b) { return before(a.el, b.el); });
        var verses = p.list.slice(0, Math.max(0, left)).map(function (v) { return { ref: v.ref, he: v.he, en: v.en }; });
        left -= verses.length;
        return { verses: verses };
      }).filter(function (text) { return text.verses.length; })
    };
  }

  SES.registry.implement('verses', {
    init: function (ctx) {
      var page = chrome.runtime.getURL('src/ui/verses.html');
      listener = ctx.guard(function (message, sender, sendResponse) {
        if (!message || message.type !== 'ses:verses-text') return false;
        /* Only the extension's own copy-or-print page asks. */
        if (!sender || sender.id !== chrome.runtime.id || typeof sender.url !== 'string' || sender.url.indexOf(page) !== 0) return false;
        sendResponse({ ok: true, value: collect() });
        return false;
      });
      chrome.runtime.onMessage.addListener(listener);
    },
    teardown: function () {
      if (listener) chrome.runtime.onMessage.removeListener(listener);
      listener = null;
    }
  });
})(globalThis);
