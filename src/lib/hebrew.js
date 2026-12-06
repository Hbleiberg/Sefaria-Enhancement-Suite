/* Hebrew text helpers shared by the modules that read words: cantillation stripping, the word
   split, and how the four-letter name is said. Ported from IvritSuite's Torah Trainer. Pure:
   also loaded by the unit tests. */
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

  SES.hebrew = {
    stripTeamim: stripTeamim,
    sayName: sayName,
    clean: clean,
    words: words,
    wordSpans: wordSpans,
    vowelCount: vowelCount
  };
})(globalThis);
