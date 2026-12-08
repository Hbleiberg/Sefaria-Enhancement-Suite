/* Trope colors: the content side. Each word of a cantillated verse becomes a StaticRange in
   one of seven named highlights, one per clause family; the colors are style rules. Sefaria's
   elements and text nodes are read and never changed. docs/modules/trope.md. */
(function (g) {
  'use strict';
  var SES = g.SES;
  var trope = SES.trope;
  var STYLE_ID = 'trope';
  var BUDGET_MS = 6;       // work done in one go before yielding to the page
  /* Under vowel colors (0) and the chant-along word (1, 2): a letter's own color and the sung
     word are painted over the clause's tint. */
  var PRIORITY = -1;

  var byKey = null;        // family -> Highlight (SES keeps its own map and never iterates the registry)
  var marked = null;       // block element -> [{ key, range }]
  var refs = null;         // block element -> its ref, for the poetic books
  var queue = [];
  var queued = null;       // Set of elements waiting
  var timer = 0;
  var unsubscribe = null;
  var offTheme = null;

  function paint(ctx) {
    ctx.styles.set(STYLE_ID, trope.css(ctx.opts, ctx.isDark()));
  }

  function unmark(el) {
    var list = marked.get(el);
    if (!list) return;
    for (var i = 0; i < list.length; i++) byKey[list[i].key].delete(list[i].range);
    marked.delete(el);
  }

  function mark(el) {
    unmark(el);
    if (!el.isConnected || trope.poetic(refs.get(el))) return;
    var flat = SES.textWalk.flatten(el);
    var found = trope.words(flat.text);
    if (!found.length) return;
    var list = [];
    for (var i = 0; i < found.length; i++) {
      var range = SES.textWalk.range(flat, found[i].start, found[i].end);
      byKey[found[i].key].add(range);
      list.push({ key: found[i].key, range: range });
    }
    marked.set(el, list);
  }

  function schedule(ctx) {
    if (timer || !queue.length) return;
    timer = g.setTimeout(ctx.guard(function () {
      timer = 0;
      var until = g.performance.now() + BUDGET_MS;
      while (queue.length && g.performance.now() < until) {
        var el = queue.shift();
        queued.delete(el);
        mark(el);
      }
      schedule(ctx);
    }), 0);
  }

  function enqueue(ctx, el) {
    if (queued.has(el)) return;
    queued.add(el);
    queue.push(el);
    schedule(ctx);
  }

  SES.registry.implement('trope', {
    init: function (ctx) {
      byKey = {};
      marked = new Map();
      refs = new Map();
      queue = [];
      queued = new Set();
      trope.KEYS.forEach(function (k) {
        byKey[k] = new g.Highlight();
        byKey[k].priority = PRIORITY;
        g.CSS.highlights.set(trope.HIGHLIGHT_PREFIX + k, byKey[k]);
      });
      paint(ctx);
      offTheme = SES.bus.on('theme', ctx.guard(function () { paint(ctx); }));
      unsubscribe = ctx.adapter.subscribe(ctx.guard(function (event) {
        var el = event.block.el;
        if (event.type === 'removed') { unmark(el); refs.delete(el); return; }
        refs.set(el, event.block.ref);
        /* 'changed': the old text nodes are gone, and the ranges with them. */
        if (event.type === 'changed') unmark(el);
        enqueue(ctx, el);
      }));
    },
    /* The look and the colors only change the style rules; the ranges stay. */
    update: function (opts, ctx) { paint(ctx); },
    teardown: function () {
      if (unsubscribe) unsubscribe();
      if (offTheme) offTheme();
      unsubscribe = offTheme = null;
      if (timer) g.clearTimeout(timer);
      timer = 0;
      queue = [];
      queued = null;
      if (byKey) trope.KEYS.forEach(function (k) { g.CSS.highlights.delete(trope.HIGHLIGHT_PREFIX + k); });
      byKey = null;
      marked = null;
      refs = null;
      SES.styles.remove(STYLE_ID);
    }
  });
})(globalThis);
