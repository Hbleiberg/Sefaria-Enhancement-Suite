/* The copy-or-print page. Opened by the background beside a Sefaria tab (?tab=<id>), it asks
   that tab for the verses it shows (src/modules/verses/module.js), lets the person tick the
   ones they want and choose what goes with them, and draws the result as a sheet of paper. The
   same sheet is what Copy puts on the clipboard (as formatted text, with a plain-text twin) and
   what Print prints. Nothing leaves the browser. docs/modules/verses.md. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome, doc = g.document;
  var ui = SES.ui, t = SES.i18n.t, V = SES.verses;

  var SIZES = { medium: 16, large: 22, xlarge: 30 };   // points, for the Hebrew
  var LATIN_PT = 12;
  var DEFAULT_FONT = 'ezra-sil';
  var PAGE_FONT = 'SES verses font';                  // the family this page loads
  var FALLBACK = '"Times New Roman", serif';

  var tabId = +(new g.URLSearchParams(g.location.search).get('tab'));
  var data = null;         // { origin, texts: [{ verses: [{ ref, he, en }] }] }
  var textIndex = 0;
  var chosen = new Set();  // refs of the open text
  var settings = null;
  var fontKey = '';        // which font this page loaded
  var copyFamily = FALLBACK;
  var engine = null;
  var translitMemo = new Map();
  var nameMemo = new Map();

  function $(id) { return doc.getElementById(id); }

  /* ---- the verses ---- */

  function say(text, kind) {
    var m = $('message');
    m.className = 'note' + (kind ? ' ' + kind : '');
    m.textContent = text || '';
  }

  function ask() {
    say(t('versesLoading'));
    $('picker').hidden = true;
    if (!(tabId > 0)) { say(t('versesGone'), 'error'); draw(); return; }
    chrome.tabs.sendMessage(tabId, { type: 'ses:verses-text' }, function (reply) {
      var failed = chrome.runtime.lastError;
      if (failed || !reply || !reply.ok || !reply.value || !Array.isArray(reply.value.texts)) {
        data = null;
        say(t('versesGone'), 'error');
        draw();
        return;
      }
      take(reply.value);
    });
  }

  /* What a tab answered, checked: plain strings only, and no more than the tab may send. */
  function clean(value) {
    var texts = [];
    value.texts.slice(0, 8).forEach(function (text) {
      if (!text || !Array.isArray(text.verses)) return;
      var verses = [];
      text.verses.slice(0, 3000).forEach(function (v) {
        if (!v || typeof v.ref !== 'string' || !v.ref) return;
        verses.push({
          ref: v.ref.slice(0, 200),
          he: typeof v.he === 'string' ? v.he.slice(0, 20000) : '',
          en: typeof v.en === 'string' ? v.en.slice(0, 20000) : ''
        });
      });
      if (verses.length) texts.push({ verses: verses });
    });
    return { origin: typeof value.origin === 'string' ? value.origin : '', texts: texts };
  }

  function take(value) {
    var before = data && data.texts[textIndex] ? chosen : null;
    data = clean(value);
    if (!data.texts.length) {
      say(t('versesEmpty'), 'error');
      draw();
      return;
    }
    say('');
    textIndex = Math.min(textIndex, data.texts.length - 1);
    var refs = verses().map(function (v) { return v.ref; });
    var kept = before ? refs.filter(function (r) { return before.has(r); }) : [];
    chosen = new Set(kept.length ? kept : refs);
    $('picker').hidden = false;
    drawPicker();
    draw();
  }

  function verses() { return data && data.texts[textIndex] ? data.texts[textIndex].verses : []; }
  function picked() { return verses().filter(function (v) { return chosen.has(v.ref); }); }

  /* '1:3' for 'Genesis 1:3': what the list and the range show. */
  function shortRef(ref) {
    var p = V.parseRef(ref);
    return p ? p.loc.join(':') : ref;
  }

  function opening(he) {
    var words = V.strip(he, true, false).split(' ');
    return words.slice(0, 6).join(' ') + (words.length > 6 ? ' …' : '');
  }

  function drawPicker() {
    var list = $('list'), from = $('from'), to = $('to'), sel = $('textSel');
    sel.textContent = '';
    data.texts.forEach(function (text, i) {
      var name = V.heading([text.verses.map(function (v) { return v.ref; })]);
      sel.appendChild(ui.el('option', { value: String(i), text: t('versesPanelN', [String(i + 1), name]) }));
    });
    sel.value = String(textIndex);
    $('textRow').hidden = data.texts.length < 2;
    list.textContent = '';
    from.textContent = '';
    to.textContent = '';
    verses().forEach(function (v, i) {
      var box = ui.el('input', { type: 'checkbox', 'data-ref': v.ref });
      box.checked = chosen.has(v.ref);
      ui.on(box, 'change', function () {
        if (box.checked) chosen.add(v.ref); else chosen.delete(v.ref);
        draw();
      });
      list.appendChild(ui.el('li', {}, [ui.el('label', {}, [
        box,
        ui.el('span', { class: 'vref', text: shortRef(v.ref) }),
        ui.el('span', { class: 'vstart', lang: 'he', dir: 'rtl', text: opening(v.he) })
      ])]));
      from.appendChild(ui.el('option', { value: String(i), text: shortRef(v.ref) }));
      to.appendChild(ui.el('option', { value: String(i), text: shortRef(v.ref) }));
    });
    from.value = '0';
    to.value = String(Math.max(0, verses().length - 1));
  }

  function setAll(on) {
    chosen = new Set(on ? verses().map(function (v) { return v.ref; }) : []);
    syncBoxes();
    draw();
  }

  function syncBoxes() {
    $('list').querySelectorAll('input[type="checkbox"]').forEach(function (box) {
      box.checked = chosen.has(box.getAttribute('data-ref'));
    });
  }

  /* ---- the font ---- */

  /* The Hebrew font of the sheet: the one chosen in the font switcher, or Ezra SIL. A bundled
     font is loaded under its own name, so a copy can name it and a program that has it shows
     it. An uploaded font has no name another program could know: the sheet shows it here and
     on paper, and a copy names only the fallback. */
  var face = null;
  function loadFont(fonts) {
    var def = SES.defs.byId.fonts;
    var id = fonts && fonts.on && fonts.font !== def.SEFARIA ? fonts.font : DEFAULT_FONT;
    if (id === fontKey) return;
    fontKey = id;
    var user = id.indexOf('user:') === 0;
    var bundled = user ? null : def.fontById[id] || def.fontById[DEFAULT_FONT];
    var family = user ? PAGE_FONT : bundled.name;
    var source;
    if (user) {
      copyFamily = FALLBACK;
      source = SES.fontStore.bytes(id.slice(5)).then(function (u8) {
        if (!u8) throw new Error('not on this device');
        return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
      });
    } else {
      copyFamily = SES.fontLib.cleanStack('"' + family + '", ' + FALLBACK);
      source = Promise.resolve('url("../../fonts/' + bundled.file + '")');
    }
    $('paper').classList.toggle('userfont', user);
    doc.body.style.setProperty('--vfont', user ? '"' + PAGE_FONT + '", ' + FALLBACK : copyFamily);
    source.then(function (src) {
      var next = new g.FontFace(family, src, bundled && bundled.weight ? { weight: bundled.weight } : {});
      return next.load().then(function () {
        if (fontKey !== id) return;
        if (face) doc.fonts.delete(face);
        face = next;
        doc.fonts.add(next);
      });
    }).catch(function () { /* the sheet stays in the fallback font */ });
    draw();
  }

  /* ---- the sheet ---- */

  function translitOf(v, opts) {
    if (!engine) return '';
    var tr = settings.translit;
    /* By the text, not the ref: read again after Sefaria's vowels switch, a verse is new text. */
    var key = tr.style + '|' + tr.name + '|' + v.he;
    if (translitMemo.has(key)) return translitMemo.get(key);
    var out = '';
    if (SES.translit.eligible(v.he)) {
      out = SES.translit.pieces(SES.translit.prepare(v.he, tr.name)).map(function (p) {
        return engine.piece(p, tr.style);
      }).filter(Boolean).join(' ');
    }
    translitMemo.set(key, out);
    return out;
  }

  /* Whether God's name is on the sheet, in the Hebrew or in a translation that is shown: the
     sheet then opens with the genizah note (src/lib/hebrew.js says which names count). */
  function named(text) {
    if (!text) return false;
    if (!nameMemo.has(text)) nameMemo.set(text, SES.hebrew.hasDivineName(text));
    return nameMemo.get(text);
  }
  function holdsName(list, opts) {
    return list.some(function (v) { return named(v.he) || (opts.translation && named(v.en)); });
  }

  /* Runs of the selection that stand next to each other in the text: for the heading. */
  function runsOfRefs() {
    var out = [], cur = null;
    verses().forEach(function (v) {
      if (chosen.has(v.ref)) { if (!cur) { cur = []; out.push(cur); } cur.push(v.ref); }
      else cur = null;
    });
    return out;
  }

  function sourceLink(list) {
    return list.length ? V.link(list[0].ref, list[list.length - 1].ref, data.origin) : null;
  }

  function sheetStyle(pt) {
    return 'font-family:' + copyFamily + ';font-size:' + pt + 'pt;line-height:1.75;';
  }

  /* One verse's Hebrew as a paragraph: its number, then its pieces, each colored as asked. */
  function hebrewPara(v, opts, pt, look) {
    var p = ui.el('p', { dir: 'rtl', lang: 'he', style: sheetStyle(pt) + 'text-align:right;margin:0 0 3pt 0;' });
    var num = V.shownNumber(v.ref, opts.numbers);
    if (num) {
      p.appendChild(ui.el('span', { style: 'font-size:' + Math.round(pt * 0.55) + 'pt;color:#666666;', text: num }));
      p.appendChild(doc.createTextNode(' '));
    }
    V.runs(v.he, {
      vowels: opts.vowels,
      trope: opts.trope,
      vowelColors: look.vowelColors,
      tropeColor: look.tropeColors ? V.tropeColors(settings.trope, v.ref) : null
    }).forEach(function (r) {
      if (!r.vowel && !r.trope) { p.appendChild(doc.createTextNode(r.text)); return; }
      var css = [];
      if (r.trope) css.push(V.style('trope', settings.trope.look, r.trope));
      if (r.vowel) css.push(V.style('vowel', settings.nikud.look, r.vowel));
      p.appendChild(ui.el('span', { style: css.join(';'), text: r.text }));
    });
    return p;
  }

  function latinPara(text, extra) {
    return ui.el('p', { dir: 'ltr', lang: 'en', style: 'font-family:Georgia,"Times New Roman",serif;font-size:' + LATIN_PT + 'pt;line-height:1.45;text-align:left;margin:0 0 3pt 0;' + (extra || ''), text: text });
  }

  function translationPara(v, opts) {
    var text = V.tidy(v.en);
    if (!text) return null;
    var num = opts.numbers === 'off' ? '' : V.number(v.ref);
    return latinPara(num ? num + ' ' + text : text);
  }

  function translitPara(v, opts) {
    var text = opts.translit ? translitOf(v, opts) : '';
    return text ? latinPara(text, 'font-style:italic;color:#444444;') : null;
  }

  /* Lines to write on: empty paragraphs with a rule under each, as tall as a line of Hebrew. */
  function writingLines(n, pt) {
    var out = [];
    for (var i = 0; i < n; i++) {
      out.push(ui.el('p', { style: 'font-size:' + pt + 'pt;line-height:1.75;margin:0;border-bottom:1px solid #999999;', text: ' ' }));
    }
    return out;
  }

  function gap() { return ui.el('p', { style: 'margin:0;font-size:6pt;line-height:1;', text: ' ' }); }

  function build(opts) {
    var list = picked();
    var pt = SIZES[opts.size] || SIZES.large;
    var blank = parseInt(opts.blank, 10) || 0;
    var look = {
      vowelColors: opts.vowelColors ? SES.nikud.colors(settings.nikud.scheme, false, settings.nikud.colors) : null,
      tropeColors: !!opts.tropeColors
    };
    var hasEn = opts.translation && list.some(function (v) { return !!V.tidy(v.en); });
    var root = ui.el('div', { class: 'vsheet', style: 'color:#111111;background:#ffffff;' });
    function add(node) { if (node) root.appendChild(node); }
    function addAll(nodes) { nodes.forEach(add); }

    /* At the top, at the end of a Hebrew line: on the first page however long the sheet, and
       never left alone on a page of its own. */
    if (opts.geniza && holdsName(list, opts)) {
      add(ui.el('div', { class: 'vgeniza', dir: 'rtl', lang: 'he', style: 'font-family:' + copyFamily + ';font-size:11pt;font-weight:bold;color:#333333;text-align:left;margin:0 0 8pt 0;', text: t('versesGenizaMark') }));
    }
    if (opts.heading && list.length) {
      add(ui.el('h1', { dir: 'ltr', style: 'font-family:Georgia,"Times New Roman",serif;font-size:16pt;font-weight:bold;margin:0 0 10pt 0;', text: V.heading(runsOfRefs()) }));
    }
    var layout = hasEn ? opts.layout : 'verse';
    if (layout === 'side') {
      var tbody = ui.el('tbody');
      list.forEach(function (v) {
        var he = ui.el('td', { dir: 'rtl', style: 'vertical-align:top;width:55%;padding:4pt 0 4pt 10pt;' }, [hebrewPara(v, opts, pt, look), translitPara(v, opts)]);
        var en = ui.el('td', { dir: 'ltr', style: 'vertical-align:top;width:45%;padding:4pt 10pt 4pt 0;' }, [translationPara(v, opts)]);
        tbody.appendChild(ui.el('tr', {}, [he, en]));
        if (blank) tbody.appendChild(ui.el('tr', {}, [ui.el('td', { colspan: '2', style: 'padding:0 0 6pt 0;' }, writingLines(blank, pt))]));
      });
      add(ui.el('table', { dir: 'rtl', style: 'border-collapse:collapse;width:100%;' }, [tbody]));
    } else if (layout === 'grouped') {
      list.forEach(function (v) {
        add(hebrewPara(v, opts, pt, look));
        add(translitPara(v, opts));
        addAll(writingLines(blank, pt));
      });
      add(gap());
      list.forEach(function (v) { add(translationPara(v, opts)); });
    } else {
      list.forEach(function (v, i) {
        if (i) add(gap());
        add(hebrewPara(v, opts, pt, look));
        add(translitPara(v, opts));
        if (hasEn) add(translationPara(v, opts));
        addAll(writingLines(blank, pt));
      });
    }
    var href = opts.source ? sourceLink(list) : null;
    if (href) {
      var rtl = doc.documentElement.dir === 'rtl';
      add(ui.el('p', { dir: rtl ? 'rtl' : 'ltr', style: 'font-family:Georgia,"Times New Roman",serif;font-size:9pt;color:#555555;margin:14pt 0 0 0;' }, [
        doc.createTextNode(t('versesSourceLabel') + ' '),
        ui.el('a', { href: href, dir: 'ltr', style: 'color:#1a4fa0;', text: href.replace(/^https:\/\/(www\.)?/, '') })
      ]));
    }
    return root;
  }

  function plainText(opts) {
    var list = picked();
    var href = opts.source ? sourceLink(list) : null;
    var withTr = list.map(function (v) { return { ref: v.ref, he: v.he, en: v.en, tr: opts.translit ? translitOf(v, opts) : '' }; });
    return V.plain(withTr, Object.assign({}, opts, {
      heading: opts.heading && list.length ? V.heading(runsOfRefs()) : '',
      source: href ? t('versesSourceLabel') + ' ' + href : '',
      geniza: opts.geniza && holdsName(list, opts) ? t('versesGenizaMark') : ''
    }));
  }

  function draw() {
    var paper = $('paper');
    paper.textContent = '';
    var list = picked(), n = list.length;
    /* Beside the choices: God's name is in these verses, and whether the note is on. */
    var note = settings && n && holdsName(list, settings.verses) ? t(settings.verses.geniza ? 'versesGenizaOn' : 'versesGenizaOff') : '';
    if ($('geniza').textContent !== note) $('geniza').textContent = note;
    $('copy').setAttribute('aria-disabled', n ? 'false' : 'true');
    $('print').setAttribute('aria-disabled', n ? 'false' : 'true');
    if (data && data.texts.length) $('count').textContent = t('versesCount', [String(n), String(verses().length)]);
    if (!settings || !n) {
      /* Nothing read from the tab (yet): the note beside the list says why, the paper stays blank. */
      if (data && data.texts.length) paper.appendChild(ui.el('p', { class: 'vempty', text: t('versesNoneChosen') }));
      return;
    }
    paper.appendChild(build(settings.verses));
    var refs = runsOfRefs();
    doc.title = t('modVersesName') + ' · ' + V.heading(refs);
  }

  /* ---- copy and print ---- */

  function status(text, kind) {
    var s = $('status');
    s.className = 'note' + (kind ? ' ' + kind : '');
    s.textContent = text;
  }

  function copy() {
    if (!picked().length) { status(t('versesNoneChosen'), 'error'); return; }
    var opts = settings.verses;
    var html = build(opts).outerHTML;
    var text = plainText(opts);
    var clip = g.navigator.clipboard;
    var done;
    if (clip && typeof clip.write === 'function' && typeof g.ClipboardItem === 'function') {
      done = clip.write([new g.ClipboardItem({
        'text/html': new g.Blob([html], { type: 'text/html' }),
        'text/plain': new g.Blob([text], { type: 'text/plain' })
      })]).then(function () { return t('versesCopied'); });
    } else if (clip && typeof clip.writeText === 'function') {
      done = clip.writeText(text).then(function () { return t('versesCopiedPlain'); });
    } else {
      done = Promise.reject(new Error('no clipboard'));
    }
    done.then(function (msg) { status(msg, 'ok'); }, function () { status(t('versesCopyFailed'), 'error'); });
  }

  function print() {
    if (!picked().length) { status(t('versesNoneChosen'), 'error'); return; }
    status('');
    g.print();
  }

  /* ---- settings ---- */

  function save(patch) { return SES.settings.setModule('verses', patch); }

  function render(next) {
    settings = next;
    loadFont(settings.fonts);
    ui.keepFocus(function () {
      var box = $('choices');
      box.textContent = '';
      SES.versesChoices(box, settings.verses, save);
    });
    draw();
  }

  doc.addEventListener('DOMContentLoaded', function () {
    SES.i18n.apply();
    doc.title = t('modVersesName');
    $('brand').appendChild(ui.brandLine());
    try { engine = SES.translit.engine(SES.vendor && SES.vendor.hebrewTransliteration); }
    catch (e) { engine = null; SES.warn('transliteration is not available here:', e); }

    ui.on($('all'), 'click', function () { setAll(true); });
    ui.on($('none'), 'click', function () { setAll(false); });
    ui.on($('range'), 'click', function () {
      var a = +$('from').value, b = +$('to').value;
      if (a > b) { var c = a; a = b; b = c; }
      chosen = new Set(verses().slice(a, b + 1).map(function (v) { return v.ref; }));
      syncBoxes();
      draw();
    });
    ui.on($('textSel'), 'change', function () {
      textIndex = +$('textSel').value || 0;
      chosen = new Set(verses().map(function (v) { return v.ref; }));
      drawPicker();
      draw();
    });
    ui.on($('reload'), 'click', ask);
    ui.on($('copy'), 'click', copy);
    ui.on($('print'), 'click', print);

    SES.settings.load().then(function (s) { render(s); ask(); });
    SES.settings.onChange(render);
  });
})(globalThis);
