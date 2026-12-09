/* Hebrew text helpers shared by the modules that read words: cantillation stripping, the word
   split, how the four-letter name is said, and whether a text holds God's name (for the
   genizah note). Ported from IvritSuite's Torah Trainer. Pure: also loaded by the unit tests. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  var TEAMIM = /[֑-֯]/g;
  var LETTER = /[א-ת]/;
  var VOWEL = /[ְ-ׇֻ]/;
  /* Marks that sit on a letter (not maqaf, paseq, sof pasuq or nun hafukha). */
  var M = '[\\u0591-\\u05BD\\u05BF\\u05C1\\u05C2\\u05C4\\u05C5\\u05C7]*';
  /* yod, he, vav, he, each with its marks, not followed by another letter. A prefix may stand
     before it (as in "to the Lord"), so nothing is asked of what comes first. */
  var NAME = new RegExp('י(' + M + ')ה' + M + 'ו(' + M + ')ה' + M + '(?![\\u05D0-\\u05EA])', 'g');

  var SAID = {
    adonai: ['אֲדֹנָי', 'אדֹנָי'],   // אֲדֹנָי, and after a prefix אדֹנָי
    hashem: ['הַשֵּׁם', 'הַשֵּׁם'], // הַשֵּׁם
    elohim: ['אֱלֹהִים', 'אלֹהִים'] // אֱלֹהִים, and after a prefix אלֹהִים
  };

  function stripTeamim(text) { return text ? text.replace(TEAMIM, '') : ''; }

  /* The four-letter name as it is said: Adonai (or Hashem, by choice), and Elohim where it is
     pointed with a hiriq under the vav. After a prefix that took the vowel (the yod has none),
     the spoken word starts with a silent alef. */
  function sayName(text, as) {
    if (!text) return '';
    var said = SAID[as === 'hashem' ? 'hashem' : 'adonai'];
    return text.replace(NAME, function (all, yodMarks, vavMarks) {
      var pair = vavMarks.indexOf('ִ') !== -1 ? SAID.elohim : said;
      return pair[VOWEL.test(yodMarks) ? 0 : 1];
    });
  }

  /* Sefaria's paragraph marks ({פ}, {ס}) go; white space becomes single spaces. */
  function clean(text) {
    if (!text) return '';
    return text.replace(/\{[פסףPSFps]\}/g, ' ').replace(/[\s  ]+/g, ' ').trim();
  }

  /* The words of a text, in order. A maqaf joins two words, so it splits them here; a token
     with no Hebrew letter (a paseq, a number, punctuation) is not a word. */
  function words(text) {
    return (text || '').split(/[\s ־]+/).filter(function (tok) { return LETTER.test(tok); });
  }

  /* Where each of those words sits in the text: [{ start, end }], the same words in the same
     order as words(text). */
  function wordSpans(text) {
    var out = [];
    var re = /[^\s\u00A0\u05BE]+/g;
    var m;
    while ((m = re.exec(text || ''))) {
      if (LETTER.test(m[0])) out.push({ start: m.index, end: m.index + m[0].length });
    }
    return out;
  }

  /* How many words a text has, and how many of them carry a vowel. */
  function vowelCount(text) {
    var list = words(text), n = 0;
    for (var i = 0; i < list.length; i++) if (VOWEL.test(list[i])) n++;
    return { words: list.length, vowelled: n };
  }

  /* ---- God's name, for the genizah note ----
     The names a printed page may not be thrown away with: the four-letter name (a prefix
     before it or not), Yah, the Elohim family, Eloah and Tzevaot by their letters; El, Shaddai
     and Adonai only where the vowels tell them from el "to", sedei "fields of" and adoni
     "my lord", so letters with no vowels never count them. A letter's marks are tested as a
     set, never in an order (Unicode may put them in another). Ehyeh is left out: as the verb
     "I will be" it is common. */
  var MARKS = '([\\u05B0-\\u05C7]*)';
  var PREFIX = /^[ובלכמשה][\u05B0-\u05C7]*(?=[א-ת])/;
  var ELOHIM = /^[ובלכמשה]{0,2}אלהי(ם|ך|ו|נו|כם|הם|הן)?$/;
  var ELOAH = /^[ובלכמשה]{0,2}אלוה$/;
  var EL = new RegExp('^א' + MARKS + 'ל$');
  var YAH = new RegExp('^י' + MARKS + 'ה' + MARKS + '$');
  var SHADDAI = new RegExp('^ש' + MARKS + 'ד' + MARKS + 'י$');
  var ADONAI = new RegExp('^א' + MARKS + 'ד' + MARKS + 'נ' + MARKS + 'י$');

  /* A word with its vowels and without its trope marks, then with one and with two prefix
     letters taken off. Every form is tried: the shin of Shaddai is itself a prefix letter. */
  function pointedForms(word) {
    var cur = stripTeamim(word).replace(/[^\u05B0-\u05C7א-ת]/g, '').replace(/[\u05BD\u05C0\u05C3\u05C6]/g, '');
    var out = [cur];
    for (var i = 0; i < 2; i++) {
      var m = PREFIX.exec(cur);
      if (!m) break;
      cur = cur.slice(m[0].length);
      out.push(cur);
    }
    return out;
  }

  function pointedName(form) {
    var m;
    /* El: a tsere under the alef (el "to" has a segol). */
    if ((m = EL.exec(form))) return m[1].indexOf('\u05B5') !== -1;
    /* Yah after a prefix: a kamatz under the yod and a mappiq in the he (hayah less its he
       has none). */
    if ((m = YAH.exec(form))) return m[1].indexOf('\u05B8') !== -1 && m[2].indexOf('\u05BC') !== -1;
    /* Shaddai: a patah or kamatz under the shin and a dagesh in the dalet (sedei has a sheva,
       the poetic sadai no dagesh). */
    if ((m = SHADDAI.exec(form))) return /[\u05B7\u05B8]/.test(m[1]) && m[2].indexOf('\u05BC') !== -1;
    /* Adonai: a kamatz under the nun (adoni "my lord" has a hiriq, adonai "my lords" a patah). */
    if ((m = ADONAI.exec(form))) return m[3].indexOf('\u05B8') !== -1;
    return false;
  }

  /* Whether one word is one of the names. */
  function isDivineName(word) {
    var letters = String(word == null ? '' : word).replace(/[^א-ת]/g, '');
    if (!letters) return false;
    if (letters.indexOf('יהוה') !== -1 || letters === 'יה' || letters === 'צבאות') return true;
    if (ELOHIM.test(letters) || ELOAH.test(letters)) return true;
    return pointedForms(word).some(pointedName);
  }

  /* Whether a text holds one of the names anywhere. */
  function hasDivineName(text) { return words(clean(text)).some(isDivineName); }

  SES.hebrew = {
    stripTeamim: stripTeamim,
    sayName: sayName,
    clean: clean,
    words: words,
    wordSpans: wordSpans,
    vowelCount: vowelCount,
    isDivineName: isDivineName,
    hasDivineName: hasDivineName
  };
})(globalThis);
