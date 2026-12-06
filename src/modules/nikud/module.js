/* Vowel colors: the content side. Each vowel-bearing letter becomes a StaticRange in one of
   thirteen named highlights; the colors are style rules. Sefaria's elements and text nodes are
   read and never changed. docs/modules/nikud.md. */
(function (g) {
  'use strict';
  var SES = g.SES;
  var nikud = SES.nikud;
  var STYLE_ID = 'nikud';
  var BUDGET_MS = 6;       // work done in one go before yielding to the page

  var byKey = null;        // key -> Highlight (SES keeps its own map and never iterates the registry)
  var marked = null;       // block element -> [{ key, range }]
  var queue = [];
  var queued = null;       // Set of elements waiting
  var timer = 0;
  var unsubscribe = null;
  var offTheme = null;

  function paint(ctx) {
    ctx.styles.set(STYLE_ID, nikud.css(ctx.opts, ctx.isDark()));
  }

  function unmark(el) {
    var list = marked.get(el);
    if (!list) return;
    for (var i = 0; i < list.length; i++) byKey[list[i].key].delete(list[i].range);
    marked.delete(el);
  }

  function mark(el) {
    unmark(el);
    if (!el.isConnected || !nikud.hasVowels(el.textContent)) return;
    var flat = SES.textWalk.flatten(el);
    var found = nikud.clusters(flat.text);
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

  SES.registry.implement('nikud', {
    init: function (ctx) {
      byKey = {};
      marked = new Map();
      queue = [];
      queued = new Set();
      nikud.KEYS.forEach(function (k) {
        byKey[k] = new g.Highlight();
        g.CSS.highlights.set(nikud.HIGHLIGHT_PREFIX + k, byKey[k]);
      });
      paint(ctx);
      offTheme = SES.bus.on('theme', ctx.guard(function () { paint(ctx); }));
      unsubscribe = ctx.adapter.subscribe(ctx.guard(function (event) {
        var el = event.block.el;
        if (event.type === 'removed') { unmark(el); return; }
        /* 'changed': the old text nodes are gone, and the ranges with them. */
        if (event.type === 'changed') unmark(el);
        enqueue(ctx, el);
      }));
    },
    /* Scheme, look and colors only change the style rules; the ranges stay. */
    update: function (opts, ctx) { paint(ctx); },
    teardown: function () {
      if (unsubscribe) unsubscribe();
      if (offTheme) offTheme();
      unsubscribe = offTheme = null;
      if (timer) g.clearTimeout(timer);
      timer = 0;
      queue = [];
      queued = null;
      if (byKey) nikud.KEYS.forEach(function (k) { g.CSS.highlights.delete(nikud.HIGHLIGHT_PREFIX + k); });
      byKey = null;
      marked = null;
      SES.styles.remove(STYLE_ID);
    }
  });
})(globalThis);
