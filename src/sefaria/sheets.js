/* Sefaria's source sheets (voices.sefaria.org). Every selector for sheets lives in this file.
   A sheet item is section.Sheet* > div.sheetItem.segment[data-node] > div.he | div.en >
   div.sourceContentText; it has no data-ref. docs/sefaria-adapter.md has the details. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  SES.sources = SES.sources || [];

  SES.sources.push({
    name: 'sheets',
    selector: '.sheetItem .sourceContentText',
    describe: function (el) {
      return {
        kind: 'sheet',
        lang: el.closest('.sheetItem .he') ? 'he' : 'en',
        ref: null,
        sidebar: false
      };
    }
  });
})(globalThis);
