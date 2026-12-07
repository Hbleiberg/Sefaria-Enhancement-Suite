/* The settings button: the extension's logo after the "A" in each text panel's bar and in a
   source sheet's header. Pressing it drops down the same tabs as the toolbar popup. Everything
   it draws is in SES's own layer (src/core/layer.js), outside Sefaria's markup, placed from
   where Sefaria's own button is on screen. docs/modules/menu.md. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome, doc = g.document;
  var LAYER = 'menu';
  var SIZE = 28;          // the button's box, px: Sefaria leaves 30 after its own on a phone
  var GAP = 10;           // at most this far from Sefaria's button
  var EDGE = 8;           // what the drop-down and the note keep clear of the window's edge
  var LOOK_AGAIN = 400;   // ms between looks at whether something of Sefaria's covers the spot

  /* The buttons, the drop-down and the note are placed from boxes on the screen, so their
     offsets are physical (a transform from the top left corner), and so is the note's pointer,
     a square turned on its corner; everything else is logical. */
  var CSS = [
    '.wrap { display: contents; --ring: #1a5fd0; --hover: rgba(0, 0, 0, 0.08); }',
    '.wrap[data-theme="dark"] { --ring: #9cc2ff; --hover: rgba(255, 255, 255, 0.16); }',
    '.drop, .intro { position: fixed; top: 0; left: 0; box-sizing: border-box; }',
    '.drop[hidden], .intro[hidden] { display: none; }',
    '.logo { all: unset; position: fixed; top: 0; left: 0; box-sizing: border-box; z-index: 2147482990; inline-size: ' + SIZE + 'px; block-size: ' + SIZE + 'px;',
    '  display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; cursor: pointer; }',
    '.logo[hidden] { display: none; }',
    '.logo svg { inline-size: 22px; block-size: 22px; display: block; pointer-events: none; }',
    '.logo:hover, .logo[aria-expanded="true"] { background: var(--hover); }',
    '.logo:focus-visible { outline: 3px solid var(--ring); outline-offset: 1px; }',
    '.drop { z-index: 2147482995; max-inline-size: calc(100vw - ' + (2 * EDGE) + 'px); overflow: auto; overscroll-behavior: contain; color-scheme: light;',
    '  border: 1px solid var(--ui-border); border-radius: 12px; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.28); text-align: start; }',
    '.drop.ui-dark { color-scheme: dark; }',
    /* One engine stops on a list that scrolls before it goes into it: the ring is drawn inside. */
    '.drop:focus-visible { outline: 3px solid var(--ring); outline-offset: -3px; border-radius: 12px; }',
    '.intro { z-index: 2147482994; inline-size: 290px; max-inline-size: calc(100vw - ' + (2 * EDGE) + 'px); padding: 12px 14px; border-radius: 10px;',
    '  background: #1a2744; color: #ffffff; border: 1px solid rgba(255, 255, 255, 0.28); box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);',
    '  font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Hebrew", Arial, sans-serif; text-align: start; }',
    '.intro .tip { position: absolute; top: -6px; left: 0; inline-size: 12px; block-size: 12px; background: #1a2744;',
    '  border-top: 1px solid rgba(255, 255, 255, 0.28); border-left: 1px solid rgba(255, 255, 255, 0.28); }',
    '.intro p { margin: 0 0 8px; }',
    '.intro .hint { color: #d5d9e4; font-size: 12.5px; }',
    '.intro button { all: unset; box-sizing: border-box; padding: 5px 14px; border-radius: 8px; background: #fdf8ef; color: #1a2744; font-weight: 600; cursor: pointer; }',
    '.intro button:focus-visible { outline: 3px solid #9cc2ff; outline-offset: 2px; }',
    '@media (forced-colors: active) { .logo, .drop, .intro { border: 1px solid CanvasText; } .logo svg { forced-color-adjust: none; } }',
    '@media print { .logo, .drop, .intro { display: none !important; } }'
  ].join('\n');

  var ctx = null, t = null, layer = null, wrap = null;
  var entries = [];       // [{ bar, anchor, places, button, box }]: one per bar that shows text settings
  var drop = null, rows = null;
  var tabState = { tab: null };   // the tab last opened, for as long as this page lives
  var openAt = null;      // the entry whose drop-down is open
  var sheet = null;       // 'asked' while the stylesheet is on its way, then true
  var intro = null, introTip = null;
  var watcher = null, offs = [], frame = 0, looked = 0;

  function el(tag, attrs, children) { return SES.ui.el(tag, attrs, children); }

  function ask(type, done) {
    chrome.runtime.sendMessage({ type: type }, ctx.guard(function (reply) {
      void chrome.runtime.lastError;
      if (done) done(reply && reply.ok ? reply.value : null);
    }));
  }

  function watch(target, type, fn) {
    var wrapped = ctx.guard(fn);
    target.addEventListener(type, wrapped, { passive: true });
    offs.push(function () { target.removeEventListener(type, wrapped); });
  }

  function move(node, x, y) { node.style.transform = 'translate(' + Math.round(x) + 'px, ' + Math.round(y) + 'px)'; }

  /* ---- the buttons ---- */

  function addButton(found) {
    var label = t('menuButton', [t('extName')]);
    var entry = { bar: found.bar, anchor: found.anchor, places: found.places, box: null };
    entry.button = el('button', {
      type: 'button', class: 'logo', 'aria-label': label, title: label,
      'aria-haspopup': 'dialog', 'aria-expanded': 'false', hidden: true
    }, [SES.logo.svg(doc)]);
    entry.button.addEventListener('click', ctx.guard(function (e) {
      if (!e.isTrusted) return;
      if (openAt === entry) close(false); else open(entry);
    }));
    wrap.appendChild(entry.button);
    entries.push(entry);
    return entry;
  }

  /* Where a bar's button goes: beside Sefaria's "A", in the first of the bar's places with
     room (src/sefaria/bars.js), level with the "A"; nowhere when no place has room or
     something of Sefaria's lies over any part of the spot. */
  function spot(entry) {
    var a = entry.anchor.getBoundingClientRect(), r = entry.bar.getBoundingClientRect();
    if (!a.width || !r.width) return null;
    var y = Math.round(a.top + (a.height - SIZE) / 2);
    if (y < 0 || y + SIZE > g.innerHeight) return null;
    for (var i = 0; i < entry.places.length; i++) {
      var x = across(entry.places[i], r);
      if (x == null) continue;
      /* The whole button must be on what it stands beside: a sheet's header scrolls under
         Sefaria's own header at the top of the window. */
      var mid = x + SIZE / 2;
      if (SES.layer.covered(mid, y + 1, entry.bar) || SES.layer.covered(mid, y + SIZE / 2, entry.bar) ||
          SES.layer.covered(mid, y + SIZE - 1, entry.bar)) return null;
      return { x: x, y: y };
    }
    return null;
  }

  /* Where across the screen the button goes in one place, or null when there is no room. */
  function across(place, r) {
    var b = place.beside.getBoundingClientRect();
    if (!b.width) return null;
    var right = place.side === 'outer' ? b.left + b.width / 2 >= r.left + r.width / 2
      : (place.side === 'after') === (g.getComputedStyle(place.beside).direction !== 'rtl');
    /* A limit on another line of the row (a narrow window) bounds nothing. */
    var lim = place.limit && place.limit.isConnected ? place.limit.getBoundingClientRect() : null;
    if (lim && (!lim.width || lim.bottom <= b.top || lim.top >= b.bottom)) lim = null;
    var room = right ? (lim ? lim.left : r.right) - b.right : b.left - (lim ? lim.right : r.left);
    if (room < SIZE + 2) return null;
    var gap = Math.max(1, Math.min(GAP, (room - SIZE) / 2));
    return Math.round(right ? b.right + gap : b.left - gap - SIZE);
  }

  function place() {
    frame = 0;
    looked = g.performance.now();
    var found = SES.sefariaBars.list();
    entries = entries.filter(function (entry) {
      var now = found.filter(function (f) { return f.bar === entry.bar; })[0];
      if (now) { entry.anchor = now.anchor; entry.places = now.places; return true; }
      if (openAt === entry) close(false);
      entry.button.remove();
      return false;
    });
    found.forEach(function (f) {
      if (!entries.some(function (entry) { return entry.bar === f.bar; })) addButton(f);
    });
    entries.forEach(function (entry) {
      entry.box = spot(entry);
      entry.button.hidden = !entry.box;
      if (entry.box) move(entry.button, entry.box.x, entry.box.y);
    });
    if (openAt && !openAt.box) close(false);
    if (openAt && !drop.hidden) placeUnder(drop, openAt.box, null, true);
    placeIntro();
    watcher.sync(found);
  }

  function schedule() {
    if (!frame) frame = g.requestAnimationFrame(ctx.guard(place));
  }

  /* The adapter tells of elements Sefaria adds or removes. Something it only shows or hides
     over the bar is not told of, so look again when the person does something, at most every
     LOOK_AGAIN ms. */
  function lookAgain() {
    if (g.performance.now() - looked > LOOK_AGAIN) schedule();
  }

  /* Put a box under a button: its end edge near the button's, kept inside the window. */
  function placeUnder(node, box, tip, scrolls) {
    var width = node.getBoundingClientRect().width;
    var x = Math.min(Math.max(box.x + SIZE - width, EDGE), Math.max(EDGE, g.innerWidth - width - EDGE));
    var y = box.y + SIZE + 8;
    move(node, x, y);
    if (scrolls) node.style.maxBlockSize = Math.max(120, g.innerHeight - y - EDGE) + 'px';
    if (tip) tip.style.transform = 'translate(' + Math.round(box.x + SIZE / 2 - x - 6) + 'px, 0) rotate(45deg)';
  }

  /* ---- the drop-down ---- */

  function build() {
    var dir = t('@@bidi_dir') === 'rtl' ? 'rtl' : 'ltr';
    rows = el('div', { class: 'rows' });
    drop = el('div', {
      class: 'drop ui-root popup', id: 'ses-menu', role: 'dialog', 'aria-label': t('menuButton', [t('extName')]),
      dir: dir, lang: (t('@@ui_locale') || 'en').replace('_', '-'), hidden: true
    }, [
      el('div', { class: 'head' }, [SES.logo.svg(doc), el('div', { class: 'title', text: t('extName') })]),
      rows
    ]);
    drop.classList.toggle('ui-dark', ctx.isDark());
  }

  /* Another tab, or a folded part opened, is another height: keep the list inside the window. */
  function refit() {
    if (layer && openAt && openAt.box && drop && !drop.hidden) placeUnder(drop, openAt.box, null, true);
  }

  /* Where the settings controls are being drawn (src/ui/ui-common.js). On the page a file
     window and a color window can open in place. */
  function panelEnv() {
    return {
      root: layer.root,
      state: tabState,
      full: false,
      dialogs: true,
      dark: function () { return !!(ctx && ctx.isDark()); },
      redraw: function () {
        if (!layer || !openAt || sheet !== true) return Promise.resolve();
        return SES.settings.load().then(ctx.guard(draw));
      },
      openOptions: ctx.guard(function () { ask('ses:open-options'); close(false); }),
      changed: ctx.guard(refit)
    };
  }

  function draw(settings) {
    if (!layer) return Promise.resolve();
    return SES.quickPanel.render(rows, settings, panelEnv()).then(ctx.guard(refit));
  }

  /* The popup's stylesheet comes from the background the first time the drop-down opens. */
  function withSheet(then) {
    if (sheet === true) { then(); return; }
    if (sheet === 'asked') return;
    sheet = 'asked';
    ask('ses:ui-css', function (text) {
      if (!layer) return;
      if (typeof text !== 'string') { sheet = null; openAt = null; return; }
      var style = doc.createElement('style');
      style.textContent = text;
      layer.root.insertBefore(style, wrap);
      sheet = true;
      then();
    });
  }

  function open(entry) {
    if (openAt) close(false);
    endIntro();
    if (!drop) build();
    openAt = entry;
    withSheet(function () {
      SES.settings.load().then(ctx.guard(function (settings) {
        if (!layer || openAt !== entry || !entry.box) return;
        return draw(settings).then(ctx.guard(function () {
          if (!layer || openAt !== entry || !entry.box) return;
          /* Right after its button, so Tab goes from the button into the list. */
          entry.button.after(drop);
          entry.button.setAttribute('aria-expanded', 'true');
          entry.button.setAttribute('aria-controls', 'ses-menu');
          drop.hidden = false;
          placeUnder(drop, entry.box, null, true);
        }));
      }));
    });
  }

  function close(focusBack) {
    var entry = openAt;
    openAt = null;
    if (drop) drop.hidden = true;
    if (!entry) return;
    entry.button.setAttribute('aria-expanded', 'false');
    entry.button.removeAttribute('aria-controls');
    if (focusBack && entry.button.isConnected && !entry.button.hidden) entry.button.focus();
  }

  /* ---- the one-time note ---- */

  function buildIntro() {
    var ok = el('button', { type: 'button', text: t('menuIntroOk'), 'data-key': 'menu.intro.ok' });
    ok.addEventListener('click', ctx.guard(function (e) { if (e.isTrusted) endIntro(); }));
    introTip = el('span', { class: 'tip', 'aria-hidden': 'true' });
    intro = el('div', {
      class: 'intro', role: 'status', hidden: true,
      dir: t('@@bidi_dir') === 'rtl' ? 'rtl' : 'ltr', lang: (t('@@ui_locale') || 'en').replace('_', '-')
    }, [introTip, el('p', { text: t('menuIntro', [t('extName')]) }), el('p', { class: 'hint', text: t('menuIntroHint') }), ok]);
    wrap.appendChild(intro);
  }

  function placeIntro() {
    if (!intro) return;
    var first = entries.filter(function (entry) { return entry.box; })[0];
    intro.hidden = !first || !!openAt;
    if (!intro.hidden) placeUnder(intro, first.box, introTip, false);
  }

  /* Dismissed for good, on every device the settings reach. */
  function endIntro() {
    if (!intro) return;
    intro.remove();
    intro = introTip = null;
    SES.settings.setModule(LAYER, { intro: false }).catch(function (e) { SES.warn('could not save that the note was read:', e); });
  }

  /* ---- the module ---- */

  function theme(dark) {
    if (wrap) wrap.setAttribute('data-theme', dark ? 'dark' : 'light');
    if (drop) drop.classList.toggle('ui-dark', !!dark);
  }

  function init(c) {
    ctx = c;
    t = SES.i18n.t;
    layer = SES.layer.mount(LAYER, CSS);
    wrap = el('div', { class: 'wrap' });
    layer.root.appendChild(wrap);
    if (ctx.opts.intro) buildIntro();
    theme(ctx.isDark());
    watcher = SES.sefariaBars.watch(ctx.guard(schedule));

    offs.push(SES.bus.on('theme', ctx.guard(function (e) { theme(e && e.dark); })));
    /* A panel opened or closed, or Sefaria put something over the bar. */
    offs.push(ctx.adapter.watchStructure(ctx.guard(schedule)));
    offs.push(SES.settings.onChange(ctx.guard(function (settings) {
      if (openAt && sheet === true) draw(settings);
    })));
    watch(g, 'resize', schedule);
    /* A press anywhere else closes the list; so does Escape. Sefaria still gets both. */
    watch(doc, 'pointerdown', function (e) {
      if (openAt && e.target !== layer.host) close(false);
      lookAgain();
    });
    watch(doc, 'keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (openAt) close(e.target === layer.host);
      else if (intro && !intro.hidden && e.target === layer.host) endIntro();
    });
    watch(doc, 'pointermove', lookAgain);
    watch(doc, 'keyup', lookAgain);
    watch(doc, 'focusin', function (e) {
      /* The focus went back to Sefaria's page: the list is done with. */
      if (openAt && e.target !== layer.host) close(false);
      lookAgain();
    });
    schedule();
  }

  function update(opts) {
    if (!opts.intro && intro) { intro.remove(); intro = introTip = null; }
  }

  function teardown() {
    if (frame) g.cancelAnimationFrame(frame);
    frame = 0;
    offs.forEach(function (off) { try { off(); } catch (e) { /* already gone */ } });
    offs = [];
    if (watcher) watcher.stop();
    SES.layer.unmount(LAYER);
    ctx = layer = wrap = drop = rows = openAt = intro = introTip = watcher = null;
    tabState = { tab: null };
    entries = [];
    sheet = null;
  }

  SES.registry.implement('menu', { init: init, update: update, teardown: teardown });
})(globalThis);
