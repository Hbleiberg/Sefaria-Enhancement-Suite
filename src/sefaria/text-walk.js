/* Reading a text block's characters without changing it. flatten() joins the block's text nodes
   into one string and remembers where each node starts, so a position in the string can be
   turned back into a (text node, offset) pair for a StaticRange. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  function flatten(el) {
    var doc = el.ownerDocument;
    var walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */);
    var parts = [];
    var text = '';
    var node;
    while ((node = walker.nextNode())) {
      if (!node.data) continue;
      parts.push({ node: node, start: text.length });
      text += node.data;
    }
    return { text: text, parts: parts };
  }

  /* The part holding flat-string offset `pos`. With atEnd, a position on a node boundary
     resolves to the end of the earlier node, so a range never starts a node early or ends
     a node late. */
  function locate(flat, pos, atEnd) {
    var parts = flat.parts;
    var lo = 0, hi = parts.length - 1, idx = 0;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (parts[mid].start <= pos) { idx = mid; lo = mid + 1; } else { hi = mid - 1; }
    }
    if (atEnd && idx > 0 && parts[idx].start === pos) idx--;
    return { node: parts[idx].node, offset: pos - parts[idx].start };
  }

  /* A StaticRange over flat-string offsets [start, end). */
  function range(flat, start, end) {
    var a = locate(flat, start, false);
    var b = locate(flat, end, true);
    return new g.StaticRange({
      startContainer: a.node, startOffset: a.offset,
      endContainer: b.node, endOffset: b.offset
    });
  }

  SES.textWalk = { flatten: flatten, locate: locate, range: range };
})(globalThis);
