/* Copy or print verses: the pure part. Reading a Sefaria reference, the heading and the link
   for a run of verses, verse numbers in Hebrew letters, taking the vowels or the trope marks
   out of a verse, the colored pieces of a verse, and the plain text of a copy. Pure: also loaded
   by the unit tests. docs/modules/verses.md. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  /* 'Genesis 1:3' -> { book: 'Genesis', loc: ['1', '3'] }; 'Berakhot 2a:3' -> ['2a', '3'];
     'Rashi on Genesis 1:1:2' -> { book: 'Rashi on Genesis', loc: ['1', '1', '2'] }. */
  var REF = /^(.+?)\s+(\d+[ab]?(?::\d+[ab]?)*)$/;
  function parseRef(ref) {
    var m = REF.exec(String(ref == null ? '' : ref).trim());
    return m ? { book: m[1], loc: m[2].split(':') } : null;
  }

  function samePrefix(a, b) {
    if (!a || !b || a.book !== b.book || a.loc.length !== b.loc.length) return false;
    for (var i = 0; i < a.loc.length - 1; i++) if (a.loc[i] !== b.loc[i]) return false;
    return true;
  }
  function sameRef(a, b) { return samePrefix(a, b) && a.loc[a.loc.length - 1] === b.loc[b.loc.length - 1]; }
  function last(p) { return p.loc[p.loc.length - 1]; }

  /* The heading for runs of verses that follow each other on the page:
     [['Genesis 1:1', …, 'Genesis 1:3'], ['Genesis 1:7']] -> 'Genesis 1:1–3, 7'.
     A part already said is not said again; a reference SES cannot read is shown as it is. */
  function heading(runs) {
    var out = [], prev = null;
    (runs || []).forEach(function (run) {
      if (!run || !run.length) return;
      var a = parseRef(run[0]), b = parseRef(run[run.length - 1]);
      if (!a || !b) {
        out.push(run.length > 1 ? run[0] + ' – ' + run[run.length - 1] : String(run[0]));
        prev = null;
        return;
      }
      var s;
      if (prev && samePrefix(prev, a)) s = last(a);
      else if (prev && prev.book === a.book) s = a.loc.join(':');
      else s = a.book + ' ' + a.loc.join(':');
      if (!sameRef(a, b)) {
        if (samePrefix(a, b)) s += '–' + last(b);
        else if (a.book === b.book) s += '–' + b.loc.join(':');
        else s += ' – ' + b.book + ' ' + b.loc.join(':');
      }
      out.push(s);
      prev = b;
    });
    return out.join(', ');
  }

  var ORIGINS = ['https://www.sefaria.org', 'https://www.sefaria.org.il'];

  /* The page on Sefaria that holds a span of verses: first to last, on the site they came
     from. null when the first reference cannot be read. */
  function link(first, lastRef, origin) {
    var a = parseRef(first), b = parseRef(lastRef || first);
    if (!a) return null;
    var site = ORIGINS.indexOf(origin) !== -1 ? origin : ORIGINS[0];
    var path = encodeURIComponent(a.book.replace(/ /g, '_')) + '.' + a.loc.join('.');
    if (b && !sameRef(a, b) && a.book === b.book) {
      path += '-' + (samePrefix(a, b) ? last(b) : b.loc.join('.'));
    }
    return site + '/' + path;
  }

  /* A verse's number: the last part of its reference ('Genesis 1:3' -> '3'). */
  function number(ref) {
    var p = parseRef(ref);
    return p ? last(p) : '';
  }

  var HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש', 'תת', 'תתק'];
  var TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
  var ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];

  /* 1 -> 'א', 15 -> 'טו', 16 -> 'טז', 176 -> 'קעו', as Sefaria numbers Hebrew verses. A number
     outside 1–999, or one that is not a whole number, comes back as it was. */
  function hebrewNumeral(n) {
    var s = String(n);
    if (!/^\d+$/.test(s)) return s;
    var v = +s;
    if (v < 1 || v > 999) return s;
    var rest = v % 100;
    var out = HUNDREDS[Math.floor(v / 100)];
    if (rest === 15) out += 'טו';
    else if (rest === 16) out += 'טז';
    else out += TENS[Math.floor(rest / 10)] + ONES[rest % 10];
    return out;
  }

  /* What leaves a verse when the trope marks are taken out: the cantillation marks, the meteg
     (it marks stress, as they do) and the paseq. When the vowels are: the vowel points, the
     dagesh, the shin and sin dots, the rafe and the dots above and below. The maqaf and the
     sof pasuq stay: they are punctuation. */
  var TROPE_MARK = /[֑-ֽ֯׀]/;
  var VOWEL_MARK = /[ְ-ׇּֿׁׂׅׄ]/;

  function keeps(c, vowels, trope) {
    if (!trope && TROPE_MARK.test(c)) return false;
    if (!vowels && VOWEL_MARK.test(c)) return false;
    return true;
  }

  /* White space as single spaces, with Sefaria's paragraph marks gone. */
  function tidy(text) {
    return String(text == null ? '' : text).replace(/\{[פסףPSFps]\}/g, ' ').replace(/[\s  ]+/g, ' ').trim();
  }

  /* A verse with its vowels and its trope marks kept or taken out. */
  function strip(text, vowels, trope) {
    var s = tidy(text), out = '';
    for (var i = 0; i < s.length; i++) if (keeps(s[i], vowels, trope)) out += s[i];
    return out.replace(/ {2,}/g, ' ').trim();
  }

  /* What color, if any, each word of a verse takes from the trope colors settings: by phrase
     or by mark, the light set (paper is white), nothing in a poetic book. Returns a function
     of one word from SES.trope.words. */
  function tropeColors(opts, ref) {
    opts = opts || {};
    if (SES.trope.poetic(ref)) return function () { return null; };
    if (SES.trope.by(opts) === 'mark') {
      var map = SES.trope.markColors(false, opts.markColors);
      var off = SES.trope.cleanMarksOff(opts.marksOff);
      return function (w) { return w.mark && off.indexOf(w.mark) === -1 ? map[w.mark] || null : null; };
    }
    var fam = SES.trope.colors(false, opts.colors);
    return function (w) { return fam[w.key] || null; };
  }

  /* A verse in pieces that share one look: [{ text, vowel, trope }], vowel and trope being a
     '#rrggbb' or null.
       o.vowels, o.trope   keep the vowels, the trope marks
       o.vowelColors       key -> '#rrggbb' (SES.nikud.colors), or null for none
       o.tropeColor        a function of a word (tropeColors above), or null for none
     The colors are found on the verse as it came, so a word keeps its trope color when its
     marks are not shown, and a letter its vowel's color when the vowels are. */
  function runs(text, o) {
    var s = tidy(text);
    var n = s.length;
    var vc = new Array(n), tc = new Array(n), i, k;
    if (o.vowelColors && o.vowels) {
      SES.nikud.clusters(s).forEach(function (c) {
        var hex = o.vowelColors[c.key] || null;
        for (k = c.start; k < c.end; k++) vc[k] = hex;
      });
    }
    if (o.tropeColor) {
      SES.trope.words(s).forEach(function (w) {
        var hex = o.tropeColor(w);
        if (!hex) return;
        for (k = w.start; k < w.end; k++) tc[k] = hex;
      });
    }
    var out = [], cur = null, prevSpace = true;
    for (i = 0; i < n; i++) {
      var c = s[i];
      if (!keeps(c, o.vowels, o.trope)) continue;
      var space = c === ' ';
      if (space && prevSpace) continue;
      prevSpace = space;
      var v = space ? null : vc[i] || null, t = space ? null : tc[i] || null;
      if (cur && cur.vowel === v && cur.trope === t) cur.text += c;
      else { cur = { text: c, vowel: v, trope: t }; out.push(cur); }
    }
    /* A paseq taken out may leave a space at the end. */
    if (cur && / $/.test(cur.text)) {
      cur.text = cur.text.slice(0, -1);
      if (!cur.text) out.pop();
    }
    return out;
  }

  /* '#rrggbb' laid over white at `alpha` (0–1), as a solid '#rrggbb': a tint that a word
     processor keeps, where many drop a color with an alpha. */
  function tint(hex, alpha) {
    if (!SES.color.isHex6(hex)) throw new Error('bad color');
    var a = Math.max(0, Math.min(1, +alpha || 0));
    var out = '#';
    for (var i = 1; i < 7; i += 2) {
      var v = Math.round(parseInt(hex.slice(i, i + 2), 16) * a + 255 * (1 - a));
      out += (v < 16 ? '0' : '') + v.toString(16);
    }
    return out;
  }

  /* The inline style a piece takes on paper, for a look of vowel colors or trope colors: the
     same looks as on Sefaria's page (src/lib/nikud.js, src/lib/trope.js), with the tints
     solid. Throws on anything that is not a checked color. */
  function style(kind, look, hex) {
    if (!SES.color.isHex6(hex)) throw new Error('bad color');
    if (kind === 'vowel') {
      if (look === 'highlight') return 'background-color:' + tint(hex, 0x50 / 255);
      if (look === 'underline') return 'text-decoration:underline;text-decoration-color:' + hex + ';text-decoration-thickness:2px;text-underline-offset:0.4em';
      return 'color:' + hex;
    }
    if (look === 'underline') return 'text-decoration:underline;text-decoration-color:' + hex + ';text-decoration-thickness:4px;text-underline-offset:0.68em;text-decoration-skip-ink:none';
    return 'background-color:' + tint(hex, 0x59 / 255);
  }

  /* A verse's number as the Hebrew line shows it: 'digits', 'hebrew' (letters), or '' for off. */
  function shownNumber(ref, numbers) {
    if (numbers === 'off') return '';
    var n = number(ref);
    return numbers === 'hebrew' ? hebrewNumeral(n) : n;
  }

  /* The plain text of a copy, for a program that takes no colors. Each verse is
     { ref, he, en, tr } (tr: its transliteration, or ''); c is the module's settings plus
     { heading, source, geniza }, each a text or '' (geniza: the note that opens the sheet when
     God's name is on it). Side by side has no plain form: it is written verse by verse. */
  function plain(verses, c) {
    var lines = [];
    var blank = Math.max(0, Math.min(3, parseInt(c.blank, 10) || 0));
    var hasEn = c.translation && verses.some(function (v) { return !!tidy(v.en); });
    function he(v) {
      var text = strip(v.he, c.vowels, c.trope);
      if (!text) return null;
      var num = shownNumber(v.ref, c.numbers);
      return num ? num + ' ' + text : text;
    }
    function en(v) {
      var text = tidy(v.en);
      if (!text) return null;
      var num = c.numbers === 'off' ? '' : number(v.ref);
      return num ? num + ' ' + text : text;
    }
    function tr(v) { return c.translit && v.tr ? tidy(v.tr) : null; }
    function gaps() { for (var i = 0; i < blank; i++) lines.push(''); }
    /* The setting of the same name is a yes or no; only a text is written. */
    if (typeof c.geniza === 'string' && c.geniza) lines.push(c.geniza, '');
    if (c.heading) lines.push(c.heading, '');
    if (c.layout === 'grouped' && hasEn) {
      verses.forEach(function (v) {
        var a = he(v), b = tr(v);
        if (a) lines.push(a);
        if (b) lines.push(b);
        gaps();
      });
      lines.push('');
      verses.forEach(function (v) { var b = en(v); if (b) lines.push(b); });
    } else {
      verses.forEach(function (v, i) {
        if (i) lines.push('');
        var a = he(v), b = tr(v), e = hasEn ? en(v) : null;
        if (a) lines.push(a);
        if (b) lines.push(b);
        if (e) lines.push(e);
        gaps();
      });
    }
    if (c.source) lines.push('', c.source);
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return lines.join('\n');
  }

  SES.verses = {
    parseRef: parseRef,
    heading: heading,
    link: link,
    number: number,
    hebrewNumeral: hebrewNumeral,
    shownNumber: shownNumber,
    tidy: tidy,
    strip: strip,
    tropeColors: tropeColors,
    runs: runs,
    tint: tint,
    style: style,
    plain: plain
  };
})(globalThis);
