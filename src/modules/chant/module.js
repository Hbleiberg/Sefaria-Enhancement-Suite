/* Chant-along: the content side. It keeps track of the Torah verses on the page (told by the
   adapter), lights the word being sung with two highlights of its own, and joins the player
   (player.js) to the bar and the verse button (ui.js).

   What it does to Sefaria's page: it reads where verses are, and it scrolls a panel to keep
   the sung verse in view. It adds no element, attribute or class to Sefaria's markup, and its
   listeners on the page only watch (they are passive, they bubble, and they never stop or
   cancel an event). Nothing here runs until the page shows a Torah verse.
   docs/modules/chant.md. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;
  var chant = SES.chant;
  var STYLE_ID = 'chant';
  var HIDE_AFTER = 350;    // ms the verse button stays after the pointer leaves a verse
  /* How often a resting pointer asks again what lies over the button's place (ms). */
  var LOOK_AGAIN = 400;
  var SCROLL_KEYS = { ArrowUp: 1, ArrowDown: 1, PageUp: 1, PageDown: 1, Home: 1, End: 1, ' ': 1 };

  var ctx = null, player = null, ui = null;
  var unsubscribe = null, offTheme = null;
  var offs = [];           // removers of the listeners on the page
  var blocks = null;       // block element -> { key, lang, segment, panel, pieces, spans }
  var byKey = null;        // 'Genesis 1:1' -> Set of block elements
  var segments = null;     // verse element -> { key, n, panel }
  var hlWord = null, hlVerse = null;
  var names = null;        // book -> its name in the browser's language
  var armed = null;        // the verse last pressed or focused: where Play starts
  var armedFresh = false;  // it was chosen after the sound last started
  var hover = null;        // { segment, key, side }: where the verse button is
  var hideTimer = 0, hoverFrame = 0;
  var byHand = false;      // the reader scrolled: follow-along waits until the verse is in view
  var followed = null;     // the verse follow-along last brought into view
  var sought = null;       // the verse it last asked Sefaria to load
  var lastEls = [];        // the blocks of the verse lit before this one
  var speedLive = null;    // a speed being dragged, not yet stored
  var speedSaving = 0;     // saves of the speed that have not come back
  var wholeLit = false;    // the verse on show is lit as a whole though it is Hebrew

  function t(key, subs) { return SES.i18n.t(key, subs); }

  function label(key) {
    var ref = chant.parseRef(key);
    return ref ? names[ref.book] + ' ' + ref.c + ':' + ref.v : '';
  }

  function opts() {
    if (speedLive === null) return ctx.opts;
    return Object.assign({}, ctx.opts, { speed: speedLive });
  }

  /* ---- the verses on the page ---- */

  function playable(block) {
    if (block.kind !== 'segment' || block.sidebar || !block.segment) return null;
    return chant.parseRef(block.ref);
  }

  function addBlock(block) {
    var ref = playable(block);
    if (!ref || blocks.has(block.el)) return;
    blocks.set(block.el, { key: ref.key, lang: block.lang, segment: block.segment, panel: block.panel, pieces: null, spans: null });
    if (!byKey.has(ref.key)) byKey.set(ref.key, new Set());
    byKey.get(ref.key).add(block.el);
    var seg = segments.get(block.segment);
    if (seg) seg.n++; else segments.set(block.segment, { key: ref.key, n: 1, panel: block.panel, number: block.number });
  }

  function removeBlock(el) {
    var b = blocks.get(el);
    if (!b) return;
    blocks.delete(el);
    var set = byKey.get(b.key);
    if (set) { set.delete(el); if (!set.size) byKey.delete(b.key); }
    var seg = segments.get(b.segment);
    if (seg && --seg.n <= 0) segments.delete(b.segment);
  }

  function isShown(el) { return el.isConnected && el.getClientRects().length > 0; }

  /* The blocks to light for a verse: its Hebrew where any is on show, otherwise its translation. */
  function shownBlocks(key) {
    var he = [], en = [];
    var set = byKey.get(key);
    if (set) set.forEach(function (el) {
      if (!isShown(el)) return;
      (blocks.get(el).lang === 'he' ? he : en).push(el);
    });
    return { els: he.length ? he : en, hebrew: he.length > 0 };
  }

  /* ---- the highlight ---- */

  function paint() {
    hlWord.clear();
    hlVerse.clear();
    wholeLit = false;
    var v = player.view;
    if (!v.key || !v.track || !v.track.verses || v.at < 0 || v.finished) return;
    if (v.state !== 'playing' && v.state !== 'paused' && v.state !== 'gap') return;
    var verse = v.track.verses[v.at];
    var shown = shownBlocks(v.key);
    shown.els.forEach(function (el) {
      var b = blocks.get(el);
      if (!b.pieces) {
        b.pieces = SES.spokenPieces(el);
        b.spans = SES.hebrew.wordSpans(b.pieces.text);
      }
      /* A word is lit only when this page's verse has exactly as many words as were timed. */
      if (shown.hebrew && verse.onsets && b.spans.length === verse.onsets.length) {
        var span = b.spans[v.word];
        var one = span ? SES.spokenRange(b.pieces, span.start, span.end) : null;
        if (one) hlWord.add(one);
        return;
      }
      if (shown.hebrew) wholeLit = true;
      var all = SES.spokenAll(b.pieces);
      if (all) hlVerse.add(all);
    });
    if (shown.els.length) lastEls = shown.els;
  }

  function restyle() {
    ctx.styles.set(STYLE_ID, chant.css(ctx.opts.look, ctx.isDark(), SES.caps.highlightUnderline));
    ui.setDark(ctx.isDark());
  }

  /* ---- following along ---- */

  function reducedMotion() {
    return !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function inView(el, panel) {
    var r = el.getBoundingClientRect();
    var p = panel && panel.isConnected ? panel.getBoundingClientRect() : null;
    var top = Math.max(0, p ? p.top : 0), bottom = Math.min(g.innerHeight, p ? p.bottom : g.innerHeight);
    var room = bottom - top;
    /* A band that leaves room for the bar at the bottom. */
    return r.top >= top + room * 0.05 && r.bottom <= bottom - Math.min(110, room * 0.25);
  }

  function follow() {
    var v = player.view;
    if (!ctx.opts.follow || !v.key || v.state !== 'playing') return;
    if (v.key === followed) return;
    var shown = shownBlocks(v.key).els;
    if (!shown.length) {
      /* The verse is not on the page yet. Once, bring the end of what is loaded into view;
         Sefaria then loads what follows, and the adapter tells us when the verse arrives. */
      if (sought === v.key || byHand) return;
      sought = v.key;
      lastEls.forEach(function (el) { if (el.isConnected) el.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'auto' }); });
      return;
    }
    followed = v.key;
    var seen = [];
    shown.forEach(function (el) {
      var panel = blocks.get(el).panel;
      if (seen.indexOf(panel) !== -1) return;
      seen.push(panel);
      var ok = inView(el, panel);
      if (byHand) { if (ok) byHand = false; return; }
      if (!ok) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    });
  }

  /* ---- the bar ---- */

  function statusOf(v) {
    if (v.state === 'loading') return { text: t('chantLoading') };
    if (v.state === 'blocked') return { text: t('chantBlocked') };
    if (v.state === 'error') {
      if (v.error === 'none') return { text: t('chantErrNone'), kind: 'error' };
      if (v.error === 'data') return { text: t('chantErrData'), kind: 'error' };
      return { text: t('chantErrAudio'), kind: 'error' };
    }
    if (v.track && !v.track.verses) return { text: t('chantWholeAliyah') };
    if (wholeLit) return { text: t('chantWholeVerse') };
    return { text: '' };
  }

  function render() {
    var v = player.view;
    var idle = v.state === 'idle';
    var key = idle ? (armed && byKey.has(armed) ? armed : null) : v.key;
    var status = statusOf(v);
    ui.render({
      show: blocks.size > 0 || !idle,
      open: !idle,
      playing: v.state === 'playing' || v.state === 'loading' || v.state === 'gap',
      label: key ? label(key) : '',
      canStep: !!v.key,
      loop: v.loop,
      speed: chant.clampSpeed(opts().speed) || 1,
      status: status.text,
      statusKind: status.kind || '',
      credit: !idle && v.track ? v.track.credit() : null
    });
  }

  function onPlayer() {
    if (player.view.state === 'playing') armedFresh = false;
    paint();
    follow();
    render();
  }

  /* The first verse on show, for a Play pressed before any verse was chosen. */
  function firstInView() {
    var best = null, bestTop = Infinity;
    var tops = new Map();
    blocks.forEach(function (b, el) {
      var r = el.getBoundingClientRect();
      if (!r.height) return;
      if (!tops.has(b.panel)) tops.set(b.panel, b.panel && b.panel.isConnected ? Math.max(0, b.panel.getBoundingClientRect().top) : 0);
      if (r.bottom < tops.get(b.panel) + 12 || r.top > g.innerHeight) return;
      if (r.top < bestTop) { bestTop = r.top; best = b.key; }
    });
    return best;
  }

  /* Play on the bar, and the keyboard shortcut. */
  function pressPlay() {
    var v = player.view;
    var chosen = armed && byKey.has(armed) ? armed : null;
    if (v.state === 'idle') { var first = chosen || firstInView(); if (first) player.start(first); return; }
    if (v.state === 'error') { var again = v.key || chosen || firstInView(); if (again) player.start(again); return; }
    if (v.state === 'paused' && armedFresh && chosen && chosen !== v.key) { player.start(chosen); return; }
    player.toggle();
  }

  function resolve(key) {
    var pocket = SES.chantSources.pockettorah;
    var chosen = SES.chantSources[ctx.opts.source];
    if (!chosen || chosen === pocket) return pocket.locate(key);
    /* Another source plays what it has; PocketTorah plays the rest. */
    return chosen.locate(key).then(function (found) { return found || pocket.locate(key); },
      function () { return pocket.locate(key); });
  }

  /* ---- the verse button ---- */

  function segmentOf(node) {
    var n = node && node.nodeType === 1 ? node : node && node.parentElement;
    for (var i = 0; n && i < 24; n = n.parentElement, i++) if (segments.has(n)) return n;
    return null;
  }

  /* Is the page showing something other than this panel's text at a point? */
  function covered(x, y, panel) {
    if (!panel) return false;
    var list = g.document.elementsFromPoint(x, y);
    for (var i = 0; i < list.length; i++) {
      if (SES.styles.isOurs(list[i])) continue;
      return !panel.contains(list[i]);
    }
    return false;
  }

  function place() {
    if (!hover) return;
    var seg = hover.segment;
    var info = segments.get(seg);
    if (!seg.isConnected || !info) { hideButton(); return; }
    var r = seg.getBoundingClientRect();
    var p = info.panel && info.panel.isConnected ? info.panel.getBoundingClientRect() : null;
    var top = Math.max(0, p ? p.top : 0), bottom = Math.min(g.innerHeight, p ? p.bottom : g.innerHeight);
    var left = Math.max(0, p ? p.left : 0), right = Math.min(g.innerWidth, p ? p.right : g.innerWidth);
    var size = ui.VERSE_SIZE;
    var n = info.number && info.number.isConnected ? info.number.getBoundingClientRect() : null;
    var x, y;
    if (n && n.width && n.bottom + 2 + size <= r.bottom) {
      /* Under the verse's number, in the margin; it stays in view while a long verse scrolls. */
      x = n.left + (n.width - size) / 2;
      y = Math.max(n.bottom + 2, top + 4);
    } else if (n && n.width) {
      /* A one-line verse has no room under its number: beside it, on the outer side. */
      x = n.left + n.width / 2 > r.left + r.width / 2 ? n.right + 2 : n.left - size - 2;
      y = n.top + (n.height - size) / 2;
    } else {
      x = hover.side === 'right' ? r.right + 4 : r.left - size - 4;
      y = Math.max(r.top + 2, top + 4);
    }
    var clamp = function (v) { return Math.round(Math.min(Math.max(v, left + 2), right - size - 2)); };
    /* The same place in the verse's other margin, for when the first is taken. */
    var other = clamp(r.left + r.right - x - size);
    x = clamp(x);
    y = Math.round(y);
    if (y < top || y + size > bottom || y > r.bottom) { ui.verseButton(null); return; }
    /* Never over something of Sefaria's that lies on top of the text (a notice, its assistant,
       a pop-up): then the other margin, and where that is taken too, no button. */
    var spot = x + ',' + other + ',' + y, now = g.performance.now();
    if (spot !== hover.spot || now - hover.looked > LOOK_AGAIN) {
      hover.spot = spot;
      hover.looked = now;
      hover.x = !covered(x + size / 2, y + size / 2, info.panel) ? x :
        other !== x && !covered(other + size / 2, y + size / 2, info.panel) ? other : null;
    }
    if (hover.x === null) { ui.verseButton(null); return; }
    ui.verseButton({ x: hover.x, y: y }, t('chantPlayVerseNamed', [label(hover.key)]));
  }

  function hoverLoop() {
    if (hoverFrame || !hover || g.document.hidden) return;
    hoverFrame = g.requestAnimationFrame(ctx.guard(function () {
      hoverFrame = 0;
      place();
      hoverLoop();
    }));
  }

  function cancelHide() { if (hideTimer) { g.clearTimeout(hideTimer); hideTimer = 0; } }

  function hideButton() {
    cancelHide();
    hover = null;
    if (hoverFrame) { g.cancelAnimationFrame(hoverFrame); hoverFrame = 0; }
    if (ui) ui.verseButton(null);
  }

  function hideSoon() {
    if (hideTimer || !hover) return;
    hideTimer = g.setTimeout(ctx.guard(function () {
      hideTimer = 0;
      if (ui.verseButtonHasFocus()) { hideSoon(); return; }
      hideButton();
    }), HIDE_AFTER);
  }

  function showButton(seg) {
    cancelHide();
    if (hover && hover.segment === seg) return;
    /* Where the page gives no box for the verse's number, the button goes at the line's end. */
    var rtl = g.getComputedStyle(seg).direction === 'rtl';
    hover = { segment: seg, key: segments.get(seg).key, side: rtl ? 'left' : 'right' };
    place();
    hoverLoop();
  }

  /* ---- listening to the page (watching only) ---- */

  function watch(target, type, fn) {
    var wrapped = ctx.guard(fn);
    target.addEventListener(type, wrapped, { passive: true });
    offs.push(function () { target.removeEventListener(type, wrapped); });
  }

  function arm(seg) {
    var key = segments.get(seg).key;
    if (armed === key) return;
    armed = key;
    armedFresh = true;
    render();
  }

  function listen() {
    var doc = g.document;
    watch(doc, 'pointerover', function (e) {
      if (e.pointerType !== 'mouse') return;
      if (SES.styles.isOurs(e.target)) { cancelHide(); return; }
      var seg = segmentOf(e.target);
      if (seg) showButton(seg); else hideSoon();
    });
    watch(doc, 'pointerdown', function (e) {
      if (SES.styles.isOurs(e.target)) return;
      var seg = segmentOf(e.target);
      if (seg) arm(seg);
    });
    watch(doc, 'focusin', function (e) {
      if (SES.styles.isOurs(e.target)) { cancelHide(); return; }
      var seg = segmentOf(e.target);
      if (seg) { arm(seg); showButton(seg); } else hideSoon();
    });
    watch(doc, 'wheel', function () { byHand = true; });
    watch(doc, 'touchmove', function () { byHand = true; });
    watch(doc, 'keydown', function (e) {
      if (SCROLL_KEYS[e.key] && !SES.styles.isOurs(e.target)) byHand = true;
    });
    watch(doc, 'visibilitychange', function () {
      if (doc.hidden) { player.sleep(); return; }
      player.wake();
      hoverLoop();
    });
    watch(g, 'resize', function () { place(); });
    watch(g, 'pagehide', function () { player.pause(); });

    /* The keyboard shortcut, passed on by the background script. */
    var onMessage = ctx.guard(function (message, sender) {
      if (!message || message.type !== 'ses:chant-toggle' || !sender || sender.id !== chrome.runtime.id) return;
      pressPlay();
    });
    chrome.runtime.onMessage.addListener(onMessage);
    offs.push(function () { chrome.runtime.onMessage.removeListener(onMessage); });
  }

  /* ---- starting and stopping ---- */

  /* Everything below the adapter subscription waits for the first Torah verse. */
  function activate() {
    names = {
      Genesis: t('chantBookGenesis'), Exodus: t('chantBookExodus'), Leviticus: t('chantBookLeviticus'),
      Numbers: t('chantBookNumbers'), Deuteronomy: t('chantBookDeuteronomy')
    };
    hlWord = new g.Highlight();
    hlVerse = new g.Highlight();
    /* Above the vowel colors, and the word above the verse. */
    hlVerse.priority = 1;
    hlWord.priority = 2;
    g.CSS.highlights.set(chant.HIGHLIGHT_WORD, hlWord);
    g.CSS.highlights.set(chant.HIGHLIGHT_VERSE, hlVerse);
    ui = SES.chantUI.create({
      guard: ctx.guard,
      t: t,
      on: {
        play: pressPlay,
        prev: function () { player.prev(); },
        next: function () { player.next(); },
        loop: function () { player.setLoop(!player.view.loop); },
        speed: function (n, done) {
          speedLive = n;
          player.refresh();
          if (!done) return;
          speedSaving++;
          SES.settings.setModule('chant', { speed: n }).catch(function (e) { SES.warn('the speed could not be saved:', e); })
            .then(function () { speedSaving--; });
        },
        close: function () { player.stop(); },
        verse: function () { if (hover) { armed = hover.key; player.start(hover.key); } }
      }
    });
    player = SES.chantPlayer.create({
      guard: ctx.guard,
      resolve: resolve,
      neighbor: function (key, dir) { return SES.chantOrder.neighbor(key, dir); },
      opts: opts,
      onChange: onPlayer
    });
    restyle();
    offTheme = SES.bus.on('theme', ctx.guard(restyle));
    listen();
  }

  function onBlock(event) {
    var el = event.block.el;
    if (event.type === 'removed') {
      if (!blocks.has(el)) return;
      var gone = blocks.get(el).key;
      removeBlock(el);
      if (hover && !segments.has(hover.segment)) hideButton();
      if (player.view.key === gone) paint();
      render();
      return;
    }
    if (event.type === 'added') {
      if (!playable(event.block)) return;
      if (!player) activate();
      addBlock(event.block);
    }
    var b = blocks.get(el);
    if (!b) return;
    /* 'changed': the old text nodes are gone, and the ranges with them. */
    b.pieces = b.spans = null;
    if (player.view.key === b.key) { paint(); follow(); }
    render();
  }

  SES.registry.implement('chant', {
    init: function (context) {
      ctx = context;
      blocks = new Map();
      byKey = new Map();
      segments = new Map();
      unsubscribe = ctx.adapter.subscribe(ctx.guard(onBlock));
    },
    update: function (next, context) {
      ctx = context;
      /* A speed still being dragged stays until its own save has come back. */
      if (speedLive === null || speedLive === next.speed || !speedSaving) speedLive = null;
      if (!player) return;
      restyle();
      player.refresh();
      render();
    },
    teardown: function () {
      if (unsubscribe) unsubscribe();
      if (offTheme) offTheme();
      unsubscribe = offTheme = null;
      offs.forEach(function (off) { off(); });
      offs = [];
      cancelHide();
      if (hoverFrame) g.cancelAnimationFrame(hoverFrame);
      hoverFrame = 0;
      hover = null;
      if (player) player.destroy();
      if (ui) ui.destroy();
      player = ui = null;
      if (hlWord) {
        g.CSS.highlights.delete(chant.HIGHLIGHT_WORD);
        g.CSS.highlights.delete(chant.HIGHLIGHT_VERSE);
      }
      hlWord = hlVerse = null;
      SES.styles.remove(STYLE_ID);
      Object.keys(SES.chantSources || {}).forEach(function (id) {
        if (SES.chantSources[id].reset) SES.chantSources[id].reset();
      });
      blocks = byKey = segments = names = null;
      armed = followed = sought = speedLive = null;
      speedSaving = 0;
      armedFresh = byHand = wholeLit = false;
      lastEls = [];
    }
  });
})(globalThis);
