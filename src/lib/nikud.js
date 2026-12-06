/* Vowel (nikud) color coding: which vowel a Hebrew letter carries, the palettes, and the style
   rules. Ported from IvritSuite's Torah Trainer. Pure: also loaded by the unit tests.
   docs/modules/nikud.md lists where SES keys a letter differently. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  var KEYS = ['a', 'patah', 'hpatah', 'hkamatz', 'e', 'hsegol', 'tzere', 'i', 'o', 'vcholam', 'u', 'shuruk', 'sh'];

  var MARK_TO_KEY = {
    'ָ': 'a', 'ַ': 'patah', 'ֲ': 'hpatah', 'ֳ': 'hkamatz',
    'ֶ': 'e', 'ֱ': 'hsegol', 'ֵ': 'tzere', 'ִ': 'i',
    'ֹ': 'o', 'ֻ': 'u', 'ְ': 'sh',
    /* Not in the Trainer's table: qamats qatan is drawn as a kamatz, and holam haser for vav
       is a holam. Sefaria's Tanakh uses both. */
    'ׇ': 'a', 'ֺ': 'o'
  };
  var HOLAM = 'ֹ', DAGESH = 'ּ', VAV = 'ו';

  var PALETTES = {
    'default': {
      light: { a: '#0099bb', patah: '#0099bb', hpatah: '#0099bb', hkamatz: '#0099bb', e: '#cc3333', hsegol: '#cc3333',
        tzere: '#7777aa', i: '#228833', o: '#bb8800', vcholam: '#bb8800', u: '#3355cc', shuruk: '#3355cc', sh: '#8833bb' },
      dark: { a: '#33ccee', patah: '#33ccee', hpatah: '#33ccee', hkamatz: '#33ccee', e: '#ee5555', hsegol: '#ee5555',
        tzere: '#aaaadd', i: '#44cc66', o: '#ddaa00', vcholam: '#ddaa00', u: '#6688ff', shuruk: '#6688ff', sh: '#bb66ee' }
    },
    /* A second palette, in colors familiar from classroom vowel charts. */
    classroom: {
      light: { a: '#d12a1f', patah: '#d12a1f', hpatah: '#d12a1f', hkamatz: '#d12a1f', tzere: '#c08a00', e: '#c08a00',
        hsegol: '#c08a00', i: '#2e9c34', vcholam: '#1f3f8f', o: '#1f3f8f', shuruk: '#d9791b', u: '#d9791b', sh: '#6b6b6b' },
      dark: { a: '#f0625a', patah: '#f0625a', hpatah: '#f0625a', hkamatz: '#f0625a', tzere: '#e6c24c', e: '#e6c24c',
        hsegol: '#e6c24c', i: '#46cc52', vcholam: '#6f8ce6', o: '#6f8ce6', shuruk: '#f0a23e', u: '#f0a23e', sh: '#9aa0ac' }
    }
  };

  /* The order the color pickers are listed in. */
  var ORDER = {
    'default': ['a', 'patah', 'hpatah', 'hkamatz', 'e', 'hsegol', 'tzere', 'i', 'o', 'vcholam', 'u', 'shuruk', 'sh'],
    classroom: ['a', 'patah', 'hpatah', 'hkamatz', 'tzere', 'e', 'hsegol', 'i', 'vcholam', 'o', 'shuruk', 'u', 'sh']
  };

  var EXAMPLE = {
    a: 'אָ', patah: 'אַ', hpatah: 'אֲ', hkamatz: 'אֳ', e: 'אֶ', hsegol: 'אֱ', tzere: 'אֵ', i: 'אִ',
    o: 'אֹ', vcholam: 'וֹ', u: 'אֻ', shuruk: 'וּ', sh: 'אְ'
  };

  function isLetter(c) { return c >= 0x05D0 && c <= 0x05EA; }
  /* Marks that sit on a letter: cantillation, vowels, dagesh, meteg, rafe, the shin and sin
     dots, the upper and lower dots, qamats qatan. The punctuation inside the same block
     (maqaf, paseq, sof pasuq, nun hafukha) is not a mark. */
  function isMark(c) {
    return (c >= 0x0591 && c <= 0x05BD) || c === 0x05BF || c === 0x05C1 || c === 0x05C2 ||
      c === 0x05C4 || c === 0x05C5 || c === 0x05C7;
  }
  /* Invisible joiners that can stand between two marks. */
  function isJoiner(c) { return c === 0x034F || c === 0x200C || c === 0x200D; }

  /* The key for one letter and its marks, or null when it carries no vowel.
     The first vowel mark decides. On a vav, a holam makes it a vav-holam, and a dagesh makes
     it a shuruk only when the letter has no vowel of its own. */
  function keyOf(letter, marks) {
    var vowel = null, first = '', dagesh = false;
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i];
      if (m === DAGESH) { dagesh = true; continue; }
      if (!vowel && MARK_TO_KEY[m]) { vowel = MARK_TO_KEY[m]; first = m; }
    }
    if (letter === VAV) {
      if (first === HOLAM) return 'vcholam';
      if (!vowel && dagesh) return 'shuruk';
    }
    return vowel;
  }

  /* Every vowel-bearing letter in a string: [{ start, end, key }], where [start, end) covers
     the letter and all its marks. */
  function clusters(text) {
    var out = [];
    var n = text.length;
    var i = 0;
    while (i < n) {
      if (!isLetter(text.charCodeAt(i))) { i++; continue; }
      var j = i + 1, end = i + 1, marks = '';
      while (j < n) {
        var c = text.charCodeAt(j);
        if (isMark(c)) { marks += text[j]; j++; end = j; }
        else if (isJoiner(c)) j++;
        else break;
      }
      if (marks) {
        var key = keyOf(text[i], marks);
        if (key) out.push({ start: i, end: end, key: key });
      }
      i = end;
    }
    return out;
  }

  /* Could this text hold anything to color? A cheap test before the walk. */
  var ANY = /[ְ-ׇּ]/;
  function hasVowels(text) { return ANY.test(text); }

  /* key -> '#rrggbb' for a scheme, a theme and the user's overrides. */
  function colors(scheme, dark, overrides) {
    var base = (PALETTES[scheme] || PALETTES['default'])[dark ? 'dark' : 'light'];
    var out = {};
    KEYS.forEach(function (k) {
      var o = overrides && Object.prototype.hasOwnProperty.call(overrides, k) ? overrides[k] : null;
      out[k] = SES.color.isHex6(o) ? o.toLowerCase() : base[k];
    });
    return out;
  }

  var NAME = 'ses-nik-';
  var LOOKS = ['letter', 'highlight', 'underline'];

  function declaration(look, hex) {
    if (look === 'highlight') return 'background-color: ' + hex + '50;';
    if (look === 'underline') {
      return 'text-decoration-line: underline; text-decoration-color: ' + hex +
        '; text-decoration-thickness: 2px; text-underline-offset: 0.4em;';
    }
    return 'color: ' + hex + ';';
  }

  function rules(map, look) {
    return KEYS.map(function (k) {
      if (!SES.color.isHex6(map[k])) throw new Error('bad color');
      return '::highlight(' + NAME + k + ') { ' + declaration(look, map[k]) + ' }';
    }).join('\n');
  }

  /* The module's whole stylesheet. On paper the light palette is always used. */
  function css(opts, dark) {
    var look = LOOKS.indexOf(opts.look) !== -1 ? opts.look : 'letter';
    return '@media screen {\n' + rules(colors(opts.scheme, dark, opts.colors), look) + '\n}\n' +
      '@media print {\n' + rules(colors(opts.scheme, false, opts.colors), look) + '\n}';
  }

  SES.nikud = {
    KEYS: KEYS,
    PALETTES: PALETTES,
    ORDER: ORDER,
    EXAMPLE: EXAMPLE,
    HIGHLIGHT_PREFIX: NAME,
    keyOf: keyOf,
    clusters: clusters,
    hasVowels: hasVowels,
    colors: colors,
    declaration: declaration,
    css: css
  };
})(globalThis);
