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

  /* The same reading, kept beside the text nodes it came from, for drawing a range over a
     word. The brackets of a read form become spaces (they are removed above), so every
     character still stands where its node has it; the words are the same either way. */
  function walkPieces(node, st, bare) {
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) {
        var data = bare ? c.data.replace(/[\[\]]/g, ' ') : c.data;
        if (data) {
          st.parts.push({ node: c, start: st.text.length, length: data.length });
          st.text += data;
        }
      } else if (c.nodeType === 1) {
        if (c.matches(SKIP)) continue;
        var brk = c.matches(BREAK);
        if (brk) st.text += ' ';
        walkPieces(c, st, bare || c.matches(READ_FORM));
        if (brk) st.text += ' ';
      }
    }
  }

  /* { text, parts: [{ node, start, length }] }: text is what the block says, parts are its
     text nodes in order with where each starts in text. */
  SES.spokenPieces = function (el) {
    var st = { text: '', parts: [] };
    walkPieces(el, st, false);
    return st;
  };

  function at(pieces, pos, atEnd) {
    var parts = pieces.parts;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var end = p.start + p.length;
      if (atEnd ? pos > p.start && pos <= end : pos >= p.start && pos < end) return { node: p.node, offset: pos - p.start };
    }
    return null;
  }

  /* A StaticRange over [start, end) of pieces.text, or null if it does not lie in text nodes. */
  SES.spokenRange = function (pieces, start, end) {
    var a = at(pieces, start, false);
    var b = at(pieces, end, true);
    if (!a || !b) return null;
    return new g.StaticRange({ startContainer: a.node, startOffset: a.offset, endContainer: b.node, endOffset: b.offset });
  };

  /* A StaticRange over everything the block says, or null for a block with no text. */
  SES.spokenAll = function (pieces) {
    var parts = pieces.parts;
    if (!parts.length) return null;
    var last = parts[parts.length - 1];
    return new g.StaticRange({ startContainer: parts[0].node, startOffset: 0, endContainer: last.node, endOffset: last.length });
  };
})(globalThis);
