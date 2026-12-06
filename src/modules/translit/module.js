/* Transliteration: the content side. Each Hebrew block that shows vowels gets one attribute,
   data-ses-translit, holding its transliteration; a style rule draws it as a line under the
   block. No element or text node is added to Sefaria's text. docs/modules/translit.md. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;
  var STYLE_ID = 'translit';
  var ATTR = 'data-ses-translit';
  var BUDGET_MS = 8;       // work done in one go before yielding to the page
  var SIZES = { small: 0.55, medium: 0.66, large: 0.8 };   // of the Hebrew text's size
  var HEBREW_VOWEL = /[ְ-ׇֻ]/;

  var run = 0;             // which init is the current one
  var engine = null;
  var known = null;        // every block the adapter has told us about
  var marked = null;       // blocks that carry the attribute
  var jobs = null;         // el -> { parts, at, out }, in the order they will be worked
  var timer = 0;
  var unsubscribe = null;
  var last = '';           // style and name the attributes were made with
  var lastSize = '';       // the size the style rule was written with

  function css(opts) {
    var size = SIZES[opts.size] || SIZES.medium;
    return '[' + ATTR + ']::after {\n' +
      '  content: attr(' + ATTR + ');\n' +
      '  display: block;\n' +
      '  direction: ltr;\n' +
      '  unicode-bidi: isolate;\n' +
      '  text-align: start;\n' +
      '  font-family: ' + SES.sefariaFont.LATIN + ';\n' +
      '  font-size: ' + size + 'em;\n' +
      '  font-style: italic;\n' +
      '  font-weight: normal;\n' +
      '  line-height: 1.45;\n' +
      '  letter-spacing: normal;\n' +
      '  word-spacing: normal;\n' +
      '  text-decoration: none;\n' +
      '  text-transform: none;\n' +
      '  opacity: 0.8;\n' +
      '  margin-block: 0.1em 0.3em;\n' +
      '}';
  }

  function clear(el) {
    if (!marked.has(el)) return;
    marked.delete(el);
    el.removeAttribute(ATTR);
    SES.sefariaLayout.changed();
  }

  function put(el, value) {
    if (!value) { clear(el); return; }
    marked.add(el);
    /* A line that is new or reads differently changes how tall its verse is. Writing the
       same line again does not, and must not ask Sefaria to measure (layout.js). */
    if (el.getAttribute(ATTR) !== value) {
      el.setAttribute(ATTR, value);
      SES.sefariaLayout.changed();
    }
  }

  /* One step of one block: read it, or transliterate its next piece, or write the result. */
  function step(el, job, opts) {
    if (!el.isConnected) { jobs.delete(el); return; }
    if (!job.parts) {
      /* A cheap test first: most blocks on a page (translations, commentary) have no vowels. */
      var text = HEBREW_VOWEL.test(el.textContent) ? SES.spoken(el) : '';
      if (!text || !SES.translit.eligible(text)) { jobs.delete(el); clear(el); return; }
      job.parts = SES.translit.pieces(SES.translit.prepare(text, opts.name));
      return;
    }
    if (job.at < job.parts.length) {
      var piece = engine.piece(job.parts[job.at++], opts.style);
      if (piece) job.out.push(piece);
      return;
    }
    jobs.delete(el);
    put(el, job.out.join(' '));
  }

  function schedule(ctx) {
    if (timer || !engine || !jobs.size) return;
    timer = g.setTimeout(ctx.guard(function () {
      timer = 0;
      var until = g.performance.now() + BUDGET_MS;
      while (jobs.size && g.performance.now() < until) {
        var first = jobs.entries().next().value;
        step(first[0], first[1], ctx.opts);
      }
      schedule(ctx);
    }), 0);
  }

  function enqueue(ctx, el) {
    jobs.delete(el);                       // a block that changed starts again, at the end
    jobs.set(el, { parts: null, at: 0, out: [] });
    schedule(ctx);
  }

  function load(ctx) {
    var my = run;
    function ready() {
      if (my !== run) return;
      engine = SES.translit.engine(SES.vendor && SES.vendor.hebrewTransliteration);
      schedule(ctx);
    }
    if (SES.vendor && SES.vendor.hebrewTransliteration) { ready(); return; }
    chrome.runtime.sendMessage({ type: 'ses:translit-lib' }, ctx.guard(function (reply) {
      if (my !== run) return;
      if (chrome.runtime.lastError) throw new Error(chrome.runtime.lastError.message);
      if (!reply || !reply.ok) throw new Error(reply && reply.error || 'the transliteration library did not load');
      ready();
    }));
  }

  SES.registry.implement('translit', {
    init: function (ctx) {
      run++;
      known = new Set();
      marked = new Set();
      jobs = new Map();
      last = ctx.opts.style + '|' + ctx.opts.name;
      lastSize = ctx.opts.size;
      ctx.styles.set(STYLE_ID, css(ctx.opts));
      unsubscribe = ctx.adapter.subscribe(ctx.guard(function (event) {
        var el = event.block.el;
        if (event.type === 'removed') {
          known.delete(el);
          jobs.delete(el);
          clear(el);
          return;
        }
        known.add(el);
        enqueue(ctx, el);
      }));
      load(ctx);
    },
    /* The size only changes the style rule; the style or the name means every line again. */
    update: function (opts, ctx) {
      ctx.styles.set(STYLE_ID, css(opts));
      if (opts.size !== lastSize) {
        lastSize = opts.size;
        if (marked.size) SES.sefariaLayout.changed();
      }
      var now = opts.style + '|' + opts.name;
      if (now === last) return;
      last = now;
      known.forEach(function (el) { enqueue(ctx, el); });
    },
    teardown: function () {
      run++;
      if (unsubscribe) unsubscribe();
      unsubscribe = null;
      if (timer) g.clearTimeout(timer);
      timer = 0;
      if (marked && marked.size) {
        marked.forEach(function (el) { el.removeAttribute(ATTR); });
        SES.sefariaLayout.changed();
      }
      known = marked = jobs = null;
      engine = null;
      SES.styles.remove(STYLE_ID);
    }
  });
})(globalThis);
