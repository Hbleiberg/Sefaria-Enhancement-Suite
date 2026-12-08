/* Trope colors: the content side. Each word of a cantillated verse becomes a StaticRange in
   one named highlight: one per clause family, or, colored by mark, one per mark. The colors
   are style rules. Sefaria's elements and text nodes are read and never changed.
   docs/modules/trope.md. */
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
  var byMark = null;       // mark -> Highlight
  var mode = 'phrase';     // which of the two sets holds the ranges now
  var marked = null;       // block element -> [{ key, mark, range }]
  var refs = null;         // block element -> its ref, for the poetic books
  var queue = [];
  var queued = null;       // Set of elements waiting
  var timer = 0;
  var unsubscribe = null;
  var offTheme = null;

  function paint(ctx) {
    ctx.styles.set(STYLE_ID, trope.css(ctx.opts, ctx.isDark()));
  }

  /* The highlight a word's range belongs in. */
  function home(w) { return mode === 'mark' ? byMark[w.mark] : byKey[w.key]; }

  function unmark(el) {
    var list = marked.get(el);
    if (!list) return;
    for (var i = 0; i < list.length; i++) home(list[i]).delete(list[i].range);
    marked.delete(el);
  }

  /* Colored by the other set now: the same ranges move across; no text is read again. */
  function regroup(next) {
    if (next === mode) return;
    var from = mode === 'mark' ? byMark : byKey;
    Object.keys(from).forEach(function (k) { from[k].clear(); });
    mode = next;
    marked.forEach(function (list) {
      for (var i = 0; i < list.length; i++) home(list[i]).add(list[i].range);
    });
  }

  function mark(el) {
    unmark(el);
    if (!el.isConnected || trope.poetic(refs.get(el))) return;
    var flat = SES.textWalk.flatten(el);
    var found = trope.words(flat.text);
    if (!found.length) return;
    var list = [];
    for (var i = 0; i < found.length; i++) {
      var w = { key: found[i].key, mark: found[i].mark, range: SES.textWalk.range(flat, found[i].start, found[i].end) };
      home(w).add(w.range);
      list.push(w);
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
      byMark = {};
      mode = trope.by(ctx.opts);
      marked = new Map();
      refs = new Map();
      queue = [];
      queued = new Set();
      trope.KEYS.forEach(function (k) {
        byKey[k] = new g.Highlight();
        byKey[k].priority = PRIORITY;
        g.CSS.highlights.set(trope.HIGHLIGHT_PREFIX + k, byKey[k]);
      });
      trope.MARK_KEYS.forEach(function (k) {
        byMark[k] = new g.Highlight();
        byMark[k].priority = PRIORITY;
        g.CSS.highlights.set(trope.MARK_PREFIX + k, byMark[k]);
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
    /* The look, the colors and the marks left uncolored only change the style rules; the
       ranges stay (switching between phrase and mark moves them across). */
    update: function (opts, ctx) {
      regroup(trope.by(opts));
      paint(ctx);
    },
    teardown: function () {
      if (unsubscribe) unsubscribe();
      if (offTheme) offTheme();
      unsubscribe = offTheme = null;
      if (timer) g.clearTimeout(timer);
      timer = 0;
      queue = [];
      queued = null;
      if (byKey) trope.KEYS.forEach(function (k) { g.CSS.highlights.delete(trope.HIGHLIGHT_PREFIX + k); });
      if (byMark) trope.MARK_KEYS.forEach(function (k) { g.CSS.highlights.delete(trope.MARK_PREFIX + k); });
      byKey = byMark = null;
      mode = 'phrase';
      marked = null;
      refs = null;
      SES.styles.remove(STYLE_ID);
    }
  });
})(globalThis);
