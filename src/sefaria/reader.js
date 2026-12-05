/* Sefaria's reader (www.sefaria.org, www.sefaria.org.il): main panels and the sidebar.
   Every selector for the reader lives in this file. What each one matches, and how it was
   checked on the live site: docs/sefaria-adapter.md. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  SES.sources = SES.sources || [];

  SES.sources.push({
    name: 'reader',
    /* A verse (or other segment) is div.segment[data-ref] > p.segmentText > span.contentSpan.
       The child combinator matters: in Hebrew-only mode the verse number is a contentSpan too,
       inside .segmentNumber. */
    selector: 'p.segmentText > .contentSpan',
    describe: function (el) {
      var segment = el.closest('.segment[data-ref]');
      return {
        kind: 'segment',
        lang: el.classList.contains('he') ? 'he' : 'en',
        ref: segment ? segment.getAttribute('data-ref') : null,
        sidebar: !!el.closest('.readerPanelBox.sidebar, .connectionsPanel')
      };
    }
  });
})(globalThis);
