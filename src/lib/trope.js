/* Trope (cantillation) colors: the clause family each word of a cantillated verse belongs to,
   the palettes, and the style rules. Ported from IvritSuite's Torah Trainer. Pure: also loaded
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

  /* Each family's sign on an alef, for the pickers and the key. */
  var EXAMPLE = {
    sofpasuk: 'אֽ׃', etnachta: 'א֑', katon: 'א֔', segol: 'א֒',
    revia: 'א֗', geresh: 'א֜', rare: 'א֦'
  };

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

  /* The families of one verse's words, in place. `ended`: a sof pasuq closes it. */
  function resolve(list, ended) {
    var any = false, i;
    for (i = 0; i < list.length; i++) if (list[i].key) { any = true; break; }
    /* A verse with no mark of this system is not cantillated (or its marks are hidden): no
       word of it is colored, not even the one before a sof pasuq. */
    if (!any) {
      for (i = 0; i < list.length; i++) list[i].key = null;
      return;
    }
    if (ended) list[list.length - 1].key = 'sofpasuk';
    /* The etnachta halves the verse: mercha, tipcha and munach lead into it before it and
       into the sof pasuk after it. */
    var et = -1;
    for (i = list.length - 1; i >= 0; i--) if (list[i].key === 'etnachta') { et = i; break; }
    for (i = 0; i < et; i++) if (list[i].key === 'sofpasuk') list[i].key = 'etnachta';
    /* A word joined by a maqaf with no mark of its own belongs to its partner's clause.
       Walking back resolves a chain in one pass. */
    for (i = list.length - 2; i >= 0; i--) {
      if (list[i].joined && !list[i].key && list[i + 1].key) list[i].key = list[i + 1].key;
    }
  }

  /* Every colored word in a string: [{ start, end, key }], where [start, end) runs from the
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
        if (verse[k].key) out.push({ start: verse[k].start, end: verse[k].end, key: verse[k].key });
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
        verse.push({ start: first, end: last, key: familyOf(text.slice(i, j)), joined: j < n && text.charCodeAt(j) === MAQAF });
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

  /* key -> '#rrggbb' for a theme and the user's overrides. */
  function colors(dark, overrides) {
    var base = PALETTES[dark ? 'dark' : 'light'];
    var out = {};
    KEYS.forEach(function (k) {
      var o = overrides && Object.prototype.hasOwnProperty.call(overrides, k) ? overrides[k] : null;
      out[k] = SES.color.isHex6(o) ? o.toLowerCase() : base[k];
    });
    return out;
  }

  var NAME = 'ses-trope-';
  var LOOKS = ['highlight', 'underline'];

  /* A tint at about 35% (the Trainer's), or a thick line below the vowels' own underline. */
  function declaration(look, hex) {
    if (look === 'underline') {
      return 'text-decoration-line: underline; text-decoration-color: ' + hex +
        '; text-decoration-thickness: 4px; text-underline-offset: 0.68em; text-decoration-skip-ink: none;';
    }
    return 'background-color: ' + hex + '59;';
  }

  function rules(map, look) {
    return KEYS.map(function (k) {
      if (!SES.color.isHex6(map[k])) throw new Error('bad color');
      return '::highlight(' + NAME + k + ') { ' + declaration(look, map[k]) + ' }';
    }).join('\n');
  }

  /* The module's whole stylesheet. On paper the light palette is always used. */
  function css(opts, dark) {
    var look = LOOKS.indexOf(opts.look) !== -1 ? opts.look : 'highlight';
    return '@media screen {\n' + rules(colors(dark, opts.colors), look) + '\n}\n' +
      '@media print {\n' + rules(colors(false, opts.colors), look) + '\n}';
  }

  SES.trope = {
    KEYS: KEYS,
    FAMILY: FAMILY,
    PALETTES: PALETTES,
    EXAMPLE: EXAMPLE,
    HIGHLIGHT_PREFIX: NAME,
    familyOf: familyOf,
    words: words,
    poetic: poetic,
    colors: colors,
    declaration: declaration,
    css: css
  };
})(globalThis);
