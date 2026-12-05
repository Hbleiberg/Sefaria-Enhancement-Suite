/* Chant-along: the parts with no DOM and no browser in them. Reading the timing table that
   ships in data/pockettorah/, finding the verse and the word for a moment of a recording, and
   the small decisions the player makes. Also loaded by the unit tests.
   The table's format and how it is built: docs/modules/chant.md. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  var BOOKS = ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy'];
  /* PocketTorah's recordings, at the commit the timing table was built from: a later change to
     a recording there cannot put the words out of step. scripts/chant-sources/SOURCE.json names
     the same commit, and a unit test holds the two together. */
  var COMMIT = '8a23287221dd535966ee9914de9a03e71769a469';
  var AUDIO_BASE = 'https://raw.githubusercontent.com/rneiss/PocketTorah/' + COMMIT + '/data/audio/';
  var AUDIO_NAME = /^[A-Za-z-]+-[1-7]\.mp3$/;
  var REF = /^(Genesis|Exodus|Leviticus|Numbers|Deuteronomy) (\d{1,3}):(\d{1,3})$/;
  var LOOP_PAUSE = { none: 0, half: 500, one: 1000, two: 2000 };
  var SPEED_MIN = 0.5, SPEED_MAX = 1.5, SPEED_STEP = 0.05;

  function key(book, c, v) { return book + ' ' + c + ':' + v; }

  /* "Genesis 1:1" -> { book, c, v, key }; anything else (a range, another book) -> null. */
  function parseRef(ref) {
    var m = typeof ref === 'string' ? REF.exec(ref) : null;
    if (!m) return null;
    var c = Number(m[2]), v = Number(m[3]);
    if (!c || !v) return null;
    return { book: m[1], c: c, v: v, key: key(m[1], c, v) };
  }

  function isCv(x) { return Array.isArray(x) && x.length === 2 && isCount(x[0]) && isCount(x[1]); }
  function isCount(n) { return typeof n === 'number' && n > 0 && n < 1000 && Math.floor(n) === n; }
  function isTime(n) { return typeof n === 'number' && n >= 0 && n < 360000 && Math.floor(n) === n; }
  function before(a, b) { return a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]); }

  /* The index is [{ id, file, book, from: [c, v], to: [c, v] }], in reading order. */
  function cleanIndex(raw) {
    if (!Array.isArray(raw)) return null;
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var r = raw[i];
      if (!r || typeof r.id !== 'string' || !/^[A-Za-z]+\.json$/.test(r.file) || BOOKS.indexOf(r.book) === -1 || !isCv(r.from) || !isCv(r.to)) return null;
      out.push({ id: r.id, file: r.file, book: r.book, from: [r.from[0], r.from[1]], to: [r.to[0], r.to[1]] });
    }
    return out;
  }

  function findRow(index, book, c, v) {
    for (var i = 0; i < index.length; i++) {
      var r = index[i];
      if (r.book === book && before(r.from, [c, v]) && before([c, v], r.to)) return i;
    }
    return -1;
  }

  /* One parasha file, checked and unpacked: times in seconds, each verse with its key.
     { id, book, aliyot: [{ n, audio, keys: [...], verses: [{ key, start, end, onsets }] | null }] }
     verses is null for a recording whose taps could not be matched to the text: it can be
     played from its beginning, but no verse in it can be found. Returns null for bad data. */
  function decodeParasha(raw) {
    if (!raw || raw.v !== 1 || typeof raw.id !== 'string' || BOOKS.indexOf(raw.book) === -1 || !Array.isArray(raw.aliyot)) return null;
    var out = { id: raw.id, book: raw.book, aliyot: [] };
    for (var i = 0; i < raw.aliyot.length; i++) {
      var a = raw.aliyot[i];
      if (!a || !isCount(a.n) || typeof a.audio !== 'string' || !AUDIO_NAME.test(a.audio) || !Array.isArray(a.chapters)) return null;
      var keys = [];
      for (var j = 0; j < a.chapters.length; j++) {
        var run = a.chapters[j];
        if (!Array.isArray(run) || run.length !== 3 || !isCount(run[0]) || !isCount(run[1]) || !isCount(run[2]) || run[2] < run[1]) return null;
        for (var v = run[1]; v <= run[2]; v++) keys.push(key(raw.book, run[0], v));
      }
      var end = a.end === null || a.end === undefined ? null : (isTime(a.end) ? a.end / 100 : NaN);
      if (end !== null && !(end >= 0)) return null;
      var verses = null;
      if (a.verses !== null && a.verses !== undefined) {
        if (!Array.isArray(a.verses) || a.verses.length !== keys.length) return null;
        verses = [];
        for (var k = 0; k < a.verses.length; k++) {
          var enc = a.verses[k];
          var start, onsets = null;
          if (Array.isArray(enc)) {
            if (!enc.length || !enc.every(isTime)) return null;
            var t = enc[0];
            onsets = [t / 100];
            for (var w = 1; w < enc.length; w++) {
              if (enc[w] < 1) return null;
              t += enc[w];
              onsets.push(t / 100);
            }
            start = onsets[0];
          } else if (isTime(enc)) {
            start = enc / 100;
          } else {
            return null;
          }
          if (verses.length && !(start > verses[verses.length - 1].start)) return null;
          verses.push({ key: keys[k], start: start, end: null, onsets: onsets });
        }
        for (var q = 0; q < verses.length; q++) verses[q].end = q + 1 < verses.length ? verses[q + 1].start : end;
      }
      out.aliyot.push({ n: a.n, audio: a.audio, keys: keys, verses: verses });
    }
    return out;
  }

  /* The largest i with list[i] <= t under `read`; 0 when t is before the first. */
  function lastAtOrBefore(list, t, read) {
    var lo = 0, hi = list.length - 1, at = 0;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (read(list[mid]) <= t) { at = mid; lo = mid + 1; } else { hi = mid - 1; }
    }
    return at;
  }

  /* Which word of a verse is being sung at time t. */
  function wordAt(onsets, t) { return lastAtOrBefore(onsets, t, function (x) { return x; }); }
  /* Which verse of a recording is being sung at time t. */
  function verseAt(verses, t) { return lastAtOrBefore(verses, t, function (x) { return x.start; }); }

  /* A stored speed: a number from 0.5 to 1.5, in steps of 0.05. Anything else is refused. */
  function clampSpeed(raw) {
    if (typeof raw !== 'number' || !(raw >= SPEED_MIN && raw <= SPEED_MAX)) return undefined;
    return Math.round(raw / SPEED_STEP) / Math.round(1 / SPEED_STEP);
  }

  /* What happens when the verse being sung ends. */
  function atVerseEnd(s) {
    if (s.loop) return 'loop';
    if (s.cont && s.hasNext) return 'next';
    return 'stop';
  }

  /* The highlight's style rules. A sung word is painted opaque, text and background both, so
     that it looks the same over vowel colors in every browser; a verse lit as a whole keeps
     its own text color. Nothing is drawn on paper. */
  var HIGHLIGHT_WORD = 'ses-chant-word', HIGHLIGHT_VERSE = 'ses-chant-verse';
  var LOOKS = ['highlight', 'underline', 'color'];
  var PAINT = {
    light: { bg: '#ffe066', fg: '#141414', soft: '#fff4c2', line: '#c2410c', ink: '#b3261e' },
    dark: { bg: '#8a6a00', fg: '#ffffff', soft: '#453d1f', line: '#ffb454', ink: '#ffb454' }
  };
  function css(look, dark, canUnderline) {
    var c = PAINT[dark ? 'dark' : 'light'];
    if (LOOKS.indexOf(look) === -1 || (look === 'underline' && !canUnderline)) look = 'highlight';
    var word, verse;
    if (look === 'underline') {
      word = 'text-decoration-line: underline; text-decoration-color: ' + c.line + '; text-decoration-thickness: 3px; text-underline-offset: 0.4em;';
      verse = 'text-decoration-line: underline; text-decoration-color: ' + c.line + '; text-decoration-thickness: 1px; text-underline-offset: 0.4em;';
    } else if (look === 'color') {
      word = verse = 'color: ' + c.ink + ';';
    } else {
      word = 'background-color: ' + c.bg + '; color: ' + c.fg + ';';
      verse = 'background-color: ' + c.soft + ';';
    }
    return '@media screen {\n::highlight(' + HIGHLIGHT_WORD + ') { ' + word + ' }\n::highlight(' + HIGHLIGHT_VERSE + ') { ' + verse + ' }\n}';
  }

  SES.chant = {
    BOOKS: BOOKS,
    COMMIT: COMMIT,
    AUDIO_BASE: AUDIO_BASE,
    AUDIO_NAME: AUDIO_NAME,
    LOOP_PAUSE: LOOP_PAUSE,
    SPEED_MIN: SPEED_MIN,
    SPEED_MAX: SPEED_MAX,
    SPEED_STEP: SPEED_STEP,
    key: key,
    parseRef: parseRef,
    cleanIndex: cleanIndex,
    findRow: findRow,
    decodeParasha: decodeParasha,
    wordAt: wordAt,
    verseAt: verseAt,
    clampSpeed: clampSpeed,
    atVerseEnd: atVerseEnd,
    HIGHLIGHT_WORD: HIGHLIGHT_WORD,
    HIGHLIGHT_VERSE: HIGHLIGHT_VERSE,
    css: css
  };
})(globalThis);
