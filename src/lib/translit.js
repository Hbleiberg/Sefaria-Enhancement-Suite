/* Transliteration: the styles, what a text needs before the library reads it, and what its
   answer needs afterwards. The library itself is src/vendor/hebrew-transliteration.js, handed
   in by the caller. Ported from IvritSuite's Torah Trainer. Pure: also loaded by the unit tests. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  var STYLES = ['modernIsraeli', 'ashkenazi', 'sbl', 'brill', 'simpleStressed'];
  var NAMES = ['adonai', 'hashem'];

  var MODERN = {
    ALEF: '', AYIN: '', BET: 'v', BET_DAGESH: 'b', VAV: 'v', HET: 'kh', TET: 't',
    KAF: 'kh', KAF_DAGESH: 'k', FINAL_KAF: 'kh', PE: 'f', PE_DAGESH: 'p', FINAL_PE: 'f',
    TSADI: 'ts', FINAL_TSADI: 'ts', QOF: 'k', SHIN: 'sh', SIN: 's', TAV: 't', TAV_DAGESH: 't',
    PATAH: 'a', QAMATS: 'a', QAMATS_QATAN: 'o', QAMATS_HE: 'a',
    HATAF_PATAH: 'a', HATAF_QAMATS: 'o', HATAF_SEGOL: 'e',
    SEGOL: 'e', TSERE: 'e', TSERE_YOD: 'e', HIRIQ: 'i', HIRIQ_YOD: 'i',
    HOLAM: 'o', HOLAM_HASER: 'o', HOLAM_VAV: 'o', QUBUTS: 'u', SHUREQ: 'u',
    VOCAL_SHEVA: 'e', DAGESH_CHAZAQ: false, FURTIVE_PATAH: 'a', SEGOL_YOD: 'e', MS_SUFX: 'av',
    ADDITIONAL_FEATURES: [], longVowels: false
  };
  var ASHKENAZI = {
    ALEF: '', AYIN: '', BET: 'v', BET_DAGESH: 'b', VAV: 'v', HET: 'ch',
    KAF: 'ch', FINAL_KAF: 'ch', KAF_DAGESH: 'k', PE: 'f', PE_DAGESH: 'p', FINAL_PE: 'f',
    TSADI: 'ts', FINAL_TSADI: 'ts', SHIN: 'sh', SIN: 's', TAV: 's', TAV_DAGESH: 't',
    PATAH: 'a', QAMATS: 'o', QAMATS_QATAN: 'o', QAMATS_HE: 'o',
    HATAF_PATAH: 'a', HATAF_QAMATS: 'o', HATAF_SEGOL: 'e',
    SEGOL: 'e', TSERE: 'ey', TSERE_YOD: 'ey', HIRIQ: 'i', HIRIQ_YOD: 'i',
    HOLAM: 'oy', HOLAM_HASER: 'oy', HOLAM_VAV: 'oy', QUBUTS: 'u', SHUREQ: 'u',
    VOCAL_SHEVA: 'e', DAGESH_CHAZAQ: false, TET: 't', QOF: 'k', SEGOL_YOD: 'e', MS_SUFX: 'ov',
    ADDITIONAL_FEATURES: [], longVowels: false
  };

  /* The options each style hands to the library's SBL schema; null where the library's own
     schema is used as it comes (SBL, Brill). A fresh copy every time. */
  function schemaOptions(style) {
    var src = style === 'modernIsraeli' ? MODERN : style === 'ashkenazi' ? ASHKENAZI : style === 'simpleStressed' ? MODERN : null;
    if (!src) return null;
    var out = {};
    Object.keys(src).forEach(function (k) { out[k] = Array.isArray(src[k]) ? src[k].slice() : src[k]; });
    if (style === 'simpleStressed') out.SYLLABLE_SEPARATOR = '-';
    return out;
  }

  /* Is this text worth transliterating? Only when it has Hebrew words and most of them carry
     vowels: without vowels the result is a row of consonants. */
  function eligible(text) {
    var c = SES.hebrew.vowelCount(text);
    return c.words > 0 && c.vowelled / c.words >= 0.6;
  }

  /* What the library is given: no paragraph marks, no cantillation, the four-letter name as it
     is said. */
  function prepare(text, name) {
    return SES.hebrew.sayName(SES.hebrew.stripTeamim(SES.hebrew.clean(text)), name);
  }

  /* A long text in pieces the library can do one at a time: cut after a sof pasuq, and at
     forty words where there is none. */
  var MAX_WORDS = 40;
  function pieces(text) {
    var toks = text.split(' ');
    var out = [], cur = [];
    for (var i = 0; i < toks.length; i++) {
      if (!toks[i]) continue;
      cur.push(toks[i]);
      if (toks[i].indexOf('׃') !== -1 || cur.length >= MAX_WORDS) { out.push(cur.join(' ')); cur = []; }
    }
    if (cur.length) out.push(cur.join(' '));
    return out;
  }

  /* The library's answer, tidied. Simple stressed: the last syllable of each word in capitals. */
  function finish(out, style) {
    if (typeof out !== 'string') return '';
    out = out.replace(/\s+/g, ' ').trim();
    if (style === 'simpleStressed' && out.indexOf('-') !== -1) {
      out = out.split(/(\s+)/).map(function (tok) {
        if (tok.indexOf('-') === -1) return tok;
        var parts = tok.split('-');
        parts[parts.length - 1] = parts[parts.length - 1].toUpperCase();
        return parts.join('-');
      }).join('');
    }
    return out;
  }

  /* An engine around the vendor library: { piece(text, style) }, memoized. `vendor` is
     SES.vendor.hebrewTransliteration. Throws if the library does not answer a known word
     with Latin letters (a broken copy must not fill the page with nonsense). */
  function engine(vendor) {
    if (!vendor || typeof vendor.transliterate !== 'function' || typeof vendor.SBL !== 'function') {
      throw new Error('the transliteration library is missing');
    }
    var schemas = {};
    function schema(style) {
      if (!schemas[style]) {
        if (style === 'brill') schemas[style] = vendor.brillAcademic;
        else schemas[style] = new vendor.SBL(schemaOptions(style) || {});
      }
      return schemas[style];
    }
    var probe = vendor.transliterate('שָׁלוֹם', schema('modernIsraeli'));
    if (probe !== 'shalom') throw new Error('the transliteration library failed its self-test');

    var memo = new Map();
    return {
      /* One prepared piece → its transliteration ('' when there is nothing to say). */
      piece: function (text, style) {
        if (STYLES.indexOf(style) === -1) style = STYLES[0];
        if (!text || !/[א-ת]/.test(text)) return '';
        var key = style + '|' + text;
        var hit = memo.get(key);
        if (hit !== undefined) return hit;
        var out = '';
        try { out = finish(vendor.transliterate(text, schema(style)), style); }
        catch (e) { out = ''; }
        if (memo.size > 5000) memo.clear();
        memo.set(key, out);
        return out;
      }
    };
  }

  SES.translit = {
    STYLES: STYLES,
    NAMES: NAMES,
    schemaOptions: schemaOptions,
    eligible: eligible,
    prepare: prepare,
    pieces: pieces,
    finish: finish,
    engine: engine
  };
})(globalThis);
