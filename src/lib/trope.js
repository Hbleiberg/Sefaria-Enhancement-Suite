/* Trope (cantillation) colors: the clause family and the mark of each word of a cantillated
   verse, the palettes, and the style rules. Ported from IvritSuite's Torah Trainer. Pure: also loaded
   by the unit tests. docs/modules/trope.md lists where SES reads a word differently. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  /* Seven families, one color picker each, in the order a verse is taught. */
  var KEYS = ['sofpasuk', 'etnachta', 'katon', 'segol', 'revia', 'geresh', 'rare'];

  /* Each mark of the prose books' system (the twenty-one books) and its family. A fixed chart,
     as on a classroom trope-family poster: a conjunctive mark (munach, mercha, kadma, darga)
     sits in the family it most often serves. Siluk is not here: it has meteg's code point,
     and a meteg stands in the middle of a verse too. The sof pasuk word is found by the sof
     pasuq sign after it instead. */
  var FAMILY = {
    '֥': 'sofpasuk', // mercha
    '֖': 'sofpasuk', // tipcha
    '֣': 'sofpasuk', // munach
    '֑': 'etnachta', // etnachta
    '֤': 'katon',    // mahpach
    '֙': 'katon',    // pashta
    '֚': 'katon',    // yetiv
    '֔': 'katon',    // zakef katon
    '֕': 'katon',    // zakef gadol
    '֘': 'segol',    // zarka (texts and fonts disagree which of the two code points it is)
    '֮': 'segol',    // zarka
    '֒': 'segol',    // segol
    '֓': 'segol',    // shalshelet
    '֗': 'revia',    // revia
    '֧': 'revia',    // darga
    '֛': 'revia',    // tevir
    '֨': 'geresh',   // kadma
    '֜': 'geresh',   // geresh
    '֝': 'geresh',   // geresh muqdam
    '֞': 'geresh',   // gershayim
    '֩': 'geresh',   // telisha ketana
    '֠': 'geresh',   // telisha gedola
    '֡': 'geresh',   // pazer
    '֦': 'rare',     // mercha kefula
    '֟': 'rare',     // karnei parah
    '֪': 'rare'      // yerach ben yomo
  };

  /* "Individual trope": each mark its own color. The Trainer's twenty-six, in its order; the
     sof pasuk has no code point of its own (see above) and is the word before a sof pasuq. */
  var MARK_KEYS = ['mercha', 'tipcha', 'munach', 'etnachta', 'sof_pasuk', 'mahpach', 'pashta',
    'yetiv', 'zakef_katon', 'zakef_gadol', 'zarka', 'segol', 'shalshelet', 'revia', 'darga',
    'tevir', 'kadma', 'geresh', 'geresh_muqdam', 'gershayim', 'telisha_ketana', 'telisha_gedola',
    'pazer', 'mercha_kefula', 'karnei_parah', 'yerach_ben_yomo'];
  var MARK = {
    '\u05A5': 'mercha', '\u0596': 'tipcha', '\u05A3': 'munach', '\u0591': 'etnachta',
    '\u05A4': 'mahpach', '\u0599': 'pashta', '\u059A': 'yetiv', '\u0594': 'zakef_katon',
    '\u0595': 'zakef_gadol', '\u0598': 'zarka', '\u05AE': 'zarka', '\u0592': 'segol',
    '\u0593': 'shalshelet', '\u0597': 'revia', '\u05A7': 'darga', '\u059B': 'tevir',
    '\u05A8': 'kadma', '\u059C': 'geresh', '\u059D': 'geresh_muqdam', '\u059E': 'gershayim',
    '\u05A9': 'telisha_ketana', '\u05A0': 'telisha_gedola', '\u05A1': 'pazer',
    '\u05A6': 'mercha_kefula', '\u059F': 'karnei_parah', '\u05AA': 'yerach_ben_yomo'
  };
  /* The heading each mark is listed under in the settings (the Trainer's grouping): munach,
     which serves both halves of a verse, is listed with the etnachta it most often leads to. */
  var MARK_GROUP = {
    mercha: 'sofpasuk', tipcha: 'sofpasuk', munach: 'etnachta', etnachta: 'etnachta', sof_pasuk: 'sofpasuk',
    mahpach: 'katon', pashta: 'katon', yetiv: 'katon', zakef_katon: 'katon', zakef_gadol: 'katon',
    zarka: 'segol', segol: 'segol', shalshelet: 'segol', revia: 'revia', darga: 'revia', tevir: 'revia',
    kadma: 'geresh', geresh: 'geresh', geresh_muqdam: 'geresh', gershayim: 'geresh',
    telisha_ketana: 'geresh', telisha_gedola: 'geresh', pazer: 'geresh',
    mercha_kefula: 'rare', karnei_parah: 'rare', yerach_ben_yomo: 'rare'
  };

  var SOF_PASUQ = 0x05C3, MAQAF = 0x05BE, PASEQ = 0x05C0;

  /* Marks only the poetic books (Psalms, Proverbs, most of Job) use: atnach hafukh, ole, iluy
     and dechi. Those books read the shared marks differently, so a text carrying one of these
     is not colored. */
  var POETIC_MARK = /[֢֭֫֬]/;
  var ANY_MARK = /[֑-֮]/;

  var PALETTES = {
    light: { sofpasuk: '#d64541', etnachta: '#c8651b', katon: '#3b82c4', segol: '#8e5bbf',
      revia: '#3a9e4e', geresh: '#2aa6a0', rare: '#c74f8e' },
    dark: { sofpasuk: '#e0635e', etnachta: '#ee8a3c', katon: '#5c9fe0', segol: '#a97fe0',
      revia: '#55c06a', geresh: '#3fbdb6', rare: '#e07ab0' }
  };

  /* The Trainer's palettes for single marks: neighbours in a verse get colors far apart. */
  var MARK_PALETTES = {
    light: { mercha: '#3b82c4', tipcha: '#3a9e4e', munach: '#8e5bbf', etnachta: '#c8651b',
      sof_pasuk: '#d64541', mahpach: '#2aa6a0', pashta: '#c74f8e', yetiv: '#8a7560',
      zakef_katon: '#4f5bd5', zakef_gadol: '#5f7d95', zarka: '#1490c0', segol: '#b8324f',
      shalshelet: '#7d3c98', revia: '#b03ab0', darga: '#a0522d', tevir: '#00897b',
      kadma: '#7c8f1c', geresh: '#d81b60', geresh_muqdam: '#c2185b', gershayim: '#0277bd',
      telisha_ketana: '#558b2f', telisha_gedola: '#6a1b9a', pazer: '#bf360c',
      mercha_kefula: '#1565c0', karnei_parah: '#6d4c41', yerach_ben_yomo: '#546e7a' },
    dark: { mercha: '#5c9fe0', tipcha: '#55c06a', munach: '#a97fe0', etnachta: '#ee8a3c',
      sof_pasuk: '#e0635e', mahpach: '#3fbdb6', pashta: '#e07ab0', yetiv: '#af9e8d',
      zakef_katon: '#8089e1', zakef_gadol: '#89a0b4', zarka: '#55bee7', segol: '#d6677f',
      shalshelet: '#af74c8', revia: '#cf6dcf', darga: '#d48b68', tevir: '#4fd1c3',
      kadma: '#a8c75a', geresh: '#e7558a', geresh_muqdam: '#e7558f', gershayim: '#55b0e7',
      telisha_ketana: '#96ce6e', telisha_gedola: '#af5ae2', pazer: '#e77855',
      mercha_kefula: '#5599e7', karnei_parah: '#b79286', yerach_ben_yomo: '#8ca5b0' }
  };

  /* Each family's sign on an alef, for the pickers and the key. */
  var EXAMPLE = {
    sofpasuk: 'אֽ׃', etnachta: 'א֑', katon: 'א֔', segol: 'א֒',
    revia: 'א֗', geresh: 'א֜', rare: 'א֦'
  };

  /* Each mark on an alef (zarka in the code point most fonts draw above the letter). */
  var MARK_EXAMPLE = {};
  MARK_KEYS.forEach(function (k) {
    var ch = k === 'zarka' ? '\u05AE' : null;
    if (!ch) for (var c in MARK) if (MARK[c] === k) { ch = c; break; }
    MARK_EXAMPLE[k] = ch ? '\u05D0' + ch : EXAMPLE.sofpasuk;
  });

  function isLetter(c) { return c >= 0x05D0 && c <= 0x05EA; }
  /* Marks that sit on a letter (the same set as vowel colors reads). */
  function isMark(c) {
    return (c >= 0x0591 && c <= 0x05BD) || c === 0x05BF || c === 0x05C1 || c === 0x05C2 ||
      c === 0x05C4 || c === 0x05C5 || c === 0x05C7;
  }
  /* Invisible joiners that can stand between two marks. */
  function isJoiner(c) { return c === 0x034F || c === 0x200C || c === 0x200D; }
  /* What ends a word: white space, a maqaf, a paseq, a sof pasuq. */
  function isBreak(c) {
    return c === 0x20 || c === 0x09 || c === 0x0A || c === 0x0D || c === 0xA0 || c === 0x2009 ||
      c === 0x200A || c === 0x202F || c === MAQAF || c === PASEQ || c === SOF_PASUQ;
  }

  /* The family of one word's marks, or null: the last mark decides, as the clause-defining
     accent comes last (a pashta written twice starts with kadma's code point). */
  function familyOf(word) {
    var fam = null;
    for (var i = 0; i < word.length; i++) {
      var f = FAMILY[word[i]];
      if (f) fam = f;
    }
    return fam;
  }

  /* The mark of one word, or null: its last mark, as for the family, except that a kadma
     written after the word's pashta is the pashta's second sign (the Trainer's rule). */
  function markOf(word) {
    var mark = null, pashta = false;
    for (var i = 0; i < word.length; i++) {
      var m = MARK[word[i]];
      if (!m) continue;
      if (m === 'pashta') pashta = true;
      mark = m;
    }
    return mark === 'kadma' && pashta ? 'pashta' : mark;
  }

  /* The families and marks of one verse's words, in place. `ended`: a sof pasuq closes it. */
  function resolve(list, ended) {
    var any = false, i;
    for (i = 0; i < list.length; i++) if (list[i].key) { any = true; break; }
    /* A verse with no mark of this system is not cantillated (or its marks are hidden): no
       word of it is colored, not even the one before a sof pasuq. */
    if (!any) {
      for (i = 0; i < list.length; i++) list[i].key = list[i].mark = null;
      return;
    }
    if (ended) {
      list[list.length - 1].key = 'sofpasuk';
      list[list.length - 1].mark = 'sof_pasuk';
    }
    /* The etnachta halves the verse: mercha, tipcha and munach lead into it before it and
       into the sof pasuk after it. */
    var et = -1;
    for (i = list.length - 1; i >= 0; i--) if (list[i].key === 'etnachta') { et = i; break; }
    for (i = 0; i < et; i++) if (list[i].key === 'sofpasuk') list[i].key = 'etnachta';
    /* A word joined by a maqaf with no mark of its own belongs to its partner's clause.
       Walking back resolves a chain in one pass. */
    for (i = list.length - 2; i >= 0; i--) {
      if (list[i].joined && !list[i].key && list[i + 1].key) {
        list[i].key = list[i + 1].key;
        list[i].mark = list[i + 1].mark;
      }
    }
  }

  /* Every colored word in a string: [{ start, end, key, mark }], where [start, end) runs from the
     word's first letter to the end of its last letter's marks. A sof pasuq ends a verse; so
     does the end of the string, but then no word is taken to be the sof pasuk word (a sheet
     may quote half a verse). */
  function words(text) {
    var out = [];
    if (!text || !ANY_MARK.test(text) || POETIC_MARK.test(text)) return out;
    var verse = [];
    var n = text.length, i = 0;
    function close(ended) {
      if (!verse.length) return;
      resolve(verse, ended);
      for (var k = 0; k < verse.length; k++) {
        if (verse[k].key) out.push({ start: verse[k].start, end: verse[k].end, key: verse[k].key, mark: verse[k].mark });
      }
      verse = [];
    }
    while (i < n) {
      var c = text.charCodeAt(i);
      if (c === SOF_PASUQ) { close(true); i++; continue; }
      if (isBreak(c)) { i++; continue; }
      /* One word: up to the next break. */
      var j = i, first = -1, last = -1;
      while (j < n && !isBreak(text.charCodeAt(j))) {
        var d = text.charCodeAt(j);
        if (isLetter(d)) { if (first < 0) first = j; last = j + 1; }
        else if ((isMark(d) || isJoiner(d)) && first >= 0 && last === j) last = j + 1;
        j++;
      }
      if (first >= 0) {
        var word = text.slice(i, j);
        verse.push({ start: first, end: last, key: familyOf(word), mark: markOf(word), joined: j < n && text.charCodeAt(j) === MAQAF });
      }
      i = j;
    }
    close(false);
    return out;
  }

  /* Whether a Sefaria ref names a verse of the poetic books: Psalms, Proverbs, and Job from
     3:2 to 42:6. Where there is no ref (a sheet) the poetic marks in the text decide. */
  function poetic(ref) {
    var m = /^(Psalms|Proverbs|Job) (\d+)(?::(\d+))?/.exec(ref || '');
    if (!m) return false;
    if (m[1] !== 'Job') return true;
    var c = +m[2], v = m[3] ? +m[3] : 0;
    return (c === 3 && v >= 2) || (c > 3 && c < 42) || (c === 42 && v >= 1 && v <= 6);
  }

  function pick(keys, base, overrides) {
    var out = {};
    keys.forEach(function (k) {
      var o = overrides && Object.prototype.hasOwnProperty.call(overrides, k) ? overrides[k] : null;
      out[k] = SES.color.isHex6(o) ? o.toLowerCase() : base[k];
    });
    return out;
  }

  /* family -> '#rrggbb' for a theme and the user's overrides. */
  function colors(dark, overrides) { return pick(KEYS, PALETTES[dark ? 'dark' : 'light'], overrides); }

  /* mark -> '#rrggbb' for a theme and the user's overrides. */
  function markColors(dark, overrides) { return pick(MARK_KEYS, MARK_PALETTES[dark ? 'dark' : 'light'], overrides); }

  /* The marks left uncolored, as stored: known marks only, once each, in the chart's order. */
  function cleanMarksOff(raw) {
    if (!Array.isArray(raw)) return [];
    return MARK_KEYS.filter(function (k) { return raw.indexOf(k) !== -1; });
  }

  var NAME = 'ses-trope-';
  /* A mark's highlight: some marks share a name with a family (segol, revia, geresh). */
  var MARK_NAME = 'ses-trope-mark-';
  var LOOKS = ['highlight', 'underline'];

  /* A tint at about 35% (the Trainer's), or a thick line below the vowels' own underline. */
  function declaration(look, hex) {
    if (look === 'underline') {
      return 'text-decoration-line: underline; text-decoration-color: ' + hex +
        '; text-decoration-thickness: 4px; text-underline-offset: 0.68em; text-decoration-skip-ink: none;';
    }
    return 'background-color: ' + hex + '59;';
  }

  function rules(name, keys, map, look) {
    return keys.map(function (k) {
      if (!SES.color.isHex6(map[k])) throw new Error('bad color');
      return '::highlight(' + name + k + ') { ' + declaration(look, map[k]) + ' }';
    }).join('\n');
  }

  /* 'phrase' or 'mark': what the colors stand for. */
  function by(opts) { return opts && opts.by === 'mark' ? 'mark' : 'phrase'; }

  /* The module's whole stylesheet. On paper the light palette is always used. By mark, a mark
     left uncolored has no rule: its words stay in their highlight, unpainted. */
  function css(opts, dark) {
    var look = LOOKS.indexOf(opts.look) !== -1 ? opts.look : 'highlight';
    var sheet = function (theme) {
      if (by(opts) === 'phrase') return rules(NAME, KEYS, colors(theme, opts.colors), look);
      var off = cleanMarksOff(opts.marksOff);
      var on = MARK_KEYS.filter(function (k) { return off.indexOf(k) === -1; });
      return rules(MARK_NAME, on, markColors(theme, opts.markColors), look);
    };
    return '@media screen {\n' + sheet(dark) + '\n}\n' + '@media print {\n' + sheet(false) + '\n}';
  }

  SES.trope = {
    KEYS: KEYS,
    FAMILY: FAMILY,
    PALETTES: PALETTES,
    EXAMPLE: EXAMPLE,
    MARK_KEYS: MARK_KEYS,
    MARK: MARK,
    MARK_GROUP: MARK_GROUP,
    MARK_PALETTES: MARK_PALETTES,
    MARK_EXAMPLE: MARK_EXAMPLE,
    HIGHLIGHT_PREFIX: NAME,
    MARK_PREFIX: MARK_NAME,
    familyOf: familyOf,
    markOf: markOf,
    words: words,
    poetic: poetic,
    colors: colors,
    markColors: markColors,
    cleanMarksOff: cleanMarksOff,
    by: by,
    declaration: declaration,
    css: css
  };
})(globalThis);
