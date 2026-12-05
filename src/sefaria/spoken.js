/* What a text block says aloud: its text without the parts a reader skips. Sefaria's inline
   markup is named here and nowhere else (docs/sefaria-adapter.md lists what each one is).
   Reads the DOM and never changes it. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  /* Notes, paragraph marks, the inverted nun, and the written form where a read form follows. */
  var SKIP = 'sup.footnote-marker, i.footnote, .mam-spi-pe, .mam-spi-samekh, .mam-spi-invnun, .mam-kq-k';
  /* The read form, printed in square brackets. */
  var READ_FORM = '.mam-kq-q';
  /* Elements that end a word even with no space in the text. */
  var BREAK = 'br, p, div, li, td, th, tr, h1, h2, h3, h4, h5, h6, blockquote, .mam-implicit-maqaf';

  function walk(node, out, bare) {
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) {
        out.push(bare ? c.data.replace(/[\[\]]/g, '') : c.data);
      } else if (c.nodeType === 1) {
        if (c.matches(SKIP)) continue;
        var brk = c.matches(BREAK);
        if (brk) out.push(' ');
        walk(c, out, bare || c.matches(READ_FORM));
        if (brk) out.push(' ');
      }
    }
  }

  SES.spoken = function (el) {
    var out = [];
    walk(el, out, false);
    return out.join('');
  };
})(globalThis);
