/* Chant-along: what it draws. A player bar at the bottom of the window and one small play
   button that is moved beside the verse under the pointer. Both live in SES's own layer
   (src/core/layer.js), outside Sefaria's markup, and are built with createElement and
   textContent. This file decides nothing: module.js hands it a model and is told of presses.
   docs/modules/chant.md. */
(function (g) {
  'use strict';
  var SES = g.SES;
  var chant = SES.chant;
  var LAYER = 'chant';
  var SVG = 'http://www.w3.org/2000/svg';

  /* Drawn for SES: plain bars and triangles on a 24 by 24 grid. */
  var ICONS = {
    play: 'M8 5v14l11-7z',
    pause: 'M6 5h4v14H6z M14 5h4v14h-4z',
    prev: 'M6 6h2v12H6z M18 6v12l-9-6z',
    next: 'M16 6h2v12h-2z M6 6l9 6-9 6z',
    loop: 'M5 6h12V3l4 4-4 4V8H7v4H5z M19 18H7v3l-4-4 4-4v3h10v-4h2z',
    close: 'M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z'
  };

  /* The verse button is placed from a verse's box on the screen, so its two offsets are
     physical; everything else here is logical. */
  var CSS = [
    '.bar, .vb { font: 13px/1.35 system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Hebrew", Arial, sans-serif; color: var(--fg); }',
    '.bar, .vb { --bg: #ffffff; --fg: #1c1c1c; --soft: #5c5c5c; --line: #c9c9c9; --hover: #ececec; --accent: #18345d; --on-accent: #ffffff; --ring: #1a5fd0; --warn: #a12a12; }',
    '.bar[data-theme="dark"], .vb[data-theme="dark"] { --bg: #1d232c; --fg: #ececec; --soft: #b3b8c0; --line: #4a5361; --hover: #2c3542; --accent: #cfe0ff; --on-accent: #10203a; --ring: #9cc2ff; --warn: #ffb4a3; }',
    '.bar { position: fixed; inset-block-end: 12px; inset-inline: 0; margin-inline: auto; inline-size: fit-content; max-inline-size: calc(100vw - 24px); box-sizing: border-box; z-index: 2147483000;',
    '  background: var(--bg); border: 1px solid var(--line); border-radius: 22px; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22); padding: 4px 6px; }',
    '.bar[hidden], .vb[hidden], .more[hidden], .status[hidden], .credit[hidden], .ref[hidden] { display: none; }',
    /* On a narrow screen the controls are wider than the bar may be: the second group goes to
       a row of its own, at the end, rather than off the edge. */
    '.row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }',
    '.transport { display: flex; align-items: center; gap: 2px; direction: ltr; }',
    '.more { display: flex; align-items: center; gap: 4px; margin-inline-start: auto; }',
    'button { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; inline-size: 34px; block-size: 34px; border-radius: 50%; cursor: pointer; color: var(--fg); flex: none; }',
    'button[hidden] { display: none; }',
    'button:hover { background: var(--hover); }',
    'button:focus-visible, input:focus-visible, a:focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; }',
    'button.main { background: var(--accent); color: var(--on-accent); }',
    'button.main:hover { background: var(--accent); filter: brightness(1.15); }',
    'button[aria-pressed="true"] { background: var(--accent); color: var(--on-accent); }',
    'button[aria-disabled="true"] { opacity: 0.45; cursor: default; }',
    'svg { inline-size: 20px; block-size: 20px; fill: currentColor; pointer-events: none; }',
    '.ref { padding-inline: 6px; white-space: nowrap; font-weight: 600; unicode-bidi: isolate; }',
    '.speed { display: flex; align-items: center; gap: 4px; padding-inline: 4px; }',
    '.speed span { min-inline-size: 3.2em; text-align: end; color: var(--soft); font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate; }',
    '.speed input { inline-size: 84px; margin: 0; accent-color: var(--accent); }',
    '.status, .credit { padding: 2px 10px 4px; max-inline-size: 420px; color: var(--soft); font-size: 12px; text-align: start; }',
    '.status[data-kind="error"] { color: var(--warn); }',
    '.credit a { color: inherit; text-decoration: underline; border-radius: 2px; }',
    '.vb { position: fixed; top: 0; left: 0; z-index: 2147482999; inline-size: 26px; block-size: 26px; background: var(--bg); border: 1px solid var(--line); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25); color: var(--accent); }',
    '.vb svg { inline-size: 16px; block-size: 16px; }',
    '@media (max-width: 520px) { .speed input { inline-size: 60px; } .status, .credit { max-inline-size: calc(100vw - 48px); } }',
    '@media (prefers-reduced-motion: reduce) { .bar, .bar *, .vb { transition: none !important; animation: none !important; } }',
    '@media (forced-colors: active) { .bar, .vb { border-color: CanvasText; } button.main, button[aria-pressed="true"] { background: Highlight; color: HighlightText; forced-color-adjust: none; } }',
    '@media print { .bar, .vb { display: none !important; } }'
  ].join('\n');

  function el(tag, attrs, children) {
    var node = g.document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'class') node.className = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { node.appendChild(c); });
    return node;
  }

  function icon(name) {
    var svg = g.document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var path = g.document.createElementNS(SVG, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.appendChild(path);
    svg.path = path;
    return svg;
  }

  function speedText(n) { return (Math.round(n * 100) / 100) + '×'; }

  /* deps: { guard, t, on: { play, prev, next, loop, speed(n, done), close, verse } }.
     Every handler runs only for a press the person made (event.isTrusted). */
  function create(deps) {
    var t = deps.t;
    var layer = SES.layer.mount(LAYER, CSS);
    var root = layer.root;
    var dir = t('@@bidi_dir') === 'rtl' ? 'rtl' : 'ltr';
    var lang = (t('@@ui_locale') || 'en').replace('_', '-');
    var shownCredit = null;

    function button(cls, iconName, label, handler) {
      var b = el('button', { type: 'button', class: cls, 'aria-label': label, title: label }, [icon(iconName)]);
      b.addEventListener('click', deps.guard(function (e) {
        if (!e.isTrusted || b.getAttribute('aria-disabled') === 'true') return;
        handler();
      }));
      return b;
    }

    var prev = button('', 'prev', t('chantPrev'), function () { deps.on.prev(); });
    var play = button('main', 'play', t('chantPlay'), function () { deps.on.play(); });
    var next = button('', 'next', t('chantNext'), function () { deps.on.next(); });
    var ref = el('span', { class: 'ref' });
    var loop = button('', 'loop', t('chantLoop'), function () { deps.on.loop(); });
    loop.setAttribute('aria-pressed', 'false');
    var speedValue = el('span', { 'aria-hidden': 'true' });
    var speed = el('input', {
      type: 'range', min: String(chant.SPEED_MIN), max: String(chant.SPEED_MAX), step: String(chant.SPEED_STEP),
      'aria-label': t('chantSpeed'), title: t('chantSpeed')
    });
    function speedShown(n) {
      speedValue.textContent = speedText(n);
      speed.setAttribute('aria-valuetext', speedText(n));
    }
    function onSpeed(done) {
      return deps.guard(function (e) {
        if (!e.isTrusted) return;
        var n = chant.clampSpeed(Number(speed.value));
        if (n === undefined) return;
        speedShown(n);
        deps.on.speed(n, done);
      });
    }
    speed.addEventListener('input', onSpeed(false));
    speed.addEventListener('change', onSpeed(true));
    var close = button('', 'close', t('chantClose'), function () { deps.on.close(); });

    var transport = el('div', { class: 'transport' }, [prev, play, next]);
    var more = el('div', { class: 'more' }, [loop, el('label', { class: 'speed' }, [speedValue, speed]), close]);
    var status = el('div', { class: 'status', role: 'status', 'aria-live': 'polite' });
    var credit = el('div', { class: 'credit' });
    var bar = el('div', { class: 'bar', role: 'toolbar', 'aria-label': t('chantBarLabel'), dir: dir, lang: lang }, [
      el('div', { class: 'row' }, [transport, ref, more]), status, credit
    ]);
    bar.hidden = true;

    var verse = button('vb', 'play', t('chantPlayVerse'), function () { deps.on.verse(); });
    verse.setAttribute('dir', dir);
    verse.setAttribute('lang', lang);
    verse.hidden = true;

    root.appendChild(bar);
    root.appendChild(verse);

    /* A credit is a sentence with named places for links: "… [[source]] ([[license]]) …".
       Only https links from the provider's own fixed list are drawn. */
    function drawCredit(c) {
      var key = c ? JSON.stringify(c) : '';
      if (key === shownCredit) return;
      shownCredit = key;
      credit.textContent = '';
      credit.hidden = !c;
      if (!c) return;
      var parts = String(c.text).split(/\[\[([a-z]+)\]\]/);
      for (var i = 0; i < parts.length; i++) {
        if (i % 2 === 0) { if (parts[i]) credit.appendChild(g.document.createTextNode(parts[i])); continue; }
        var link = c.links && c.links[parts[i]];
        if (!link || !/^https:\/\//.test(link.href)) continue;
        credit.appendChild(el('a', { href: link.href, target: '_blank', rel: 'noopener noreferrer', text: link.text }));
      }
    }

    return {
      /* model: { show, open, playing, label, canStep, loop, speed, status, statusKind, credit } */
      render: function (m) {
        bar.hidden = !m.show;
        if (!m.show) return;
        more.hidden = !m.open;
        prev.hidden = next.hidden = !m.open;
        var playLabel = m.playing ? t('chantPause') : t('chantPlay');
        if (play.getAttribute('aria-label') !== playLabel) {
          play.setAttribute('aria-label', playLabel);
          play.setAttribute('title', playLabel);
          play.firstChild.path.setAttribute('d', ICONS[m.playing ? 'pause' : 'play']);
        }
        [prev, next].forEach(function (b) {
          if (m.canStep) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
        });
        if (ref.textContent !== (m.label || '')) ref.textContent = m.label || '';
        ref.hidden = !m.label;
        loop.setAttribute('aria-pressed', m.loop ? 'true' : 'false');
        if (root.activeElement !== speed) speed.value = String(m.speed);
        speedShown(root.activeElement === speed ? Number(speed.value) : m.speed);
        if (status.textContent !== (m.status || '')) status.textContent = m.status || '';
        status.hidden = !m.status;
        if (m.statusKind) status.setAttribute('data-kind', m.statusKind); else status.removeAttribute('data-kind');
        drawCredit(m.open ? m.credit : null);
      },
      setDark: function (dark) {
        [bar, verse].forEach(function (n) {
          if (dark) n.setAttribute('data-theme', 'dark'); else n.removeAttribute('data-theme');
        });
      },
      /* Show the verse button with its corner at (x, y) of the window, or hide it (null). */
      verseButton: function (at, label) {
        if (!at) { verse.hidden = true; return; }
        verse.style.transform = 'translate(' + Math.round(at.x) + 'px, ' + Math.round(at.y) + 'px)';
        if (label && verse.getAttribute('aria-label') !== label) {
          verse.setAttribute('aria-label', label);
          verse.setAttribute('title', label);
        }
        verse.hidden = false;
      },
      verseButtonHasFocus: function () { return root.activeElement === verse; },
      VERSE_SIZE: 26,
      destroy: function () { SES.layer.unmount(LAYER); }
    };
  }

  SES.chantUI = { create: create };
})(globalThis);
