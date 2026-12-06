/* Chant-along: Total Torah as a recording source. Only in a package built with
   --with-totaltorah (flags/totaltorah/README.md); a default package holds no trace of it.

   Cantor Arianne Brown's "Tricks of the Trope – Total Torah" (Adas Israel Congregation), one
   file per verse. Nothing of hers is in the package. After a press on play, and only then:
     the list of verses and one verse's word timings are read from ivritsuite.com,
     the verse's sound is played from audio.ivritsuite.com.
   A verse plays from here only while its entry is `verified`, and its words light only while
   `timingsVerified`; every other verse is PocketTorah's (module.js falls back to it).

   Everything read from the network is data and is checked before use: a file name or a video
   id that is not exactly the expected shape is never placed in an address. */
(function (g) {
  'use strict';
  var SES = g.SES;
  var chant = SES.chant;

  var DATA = 'https://ivritsuite.com/data/totaltorah/';
  var AUDIO = 'https://audio.ivritsuite.com/audio/';
  var SERIES = { text: 'Tricks of the Trope – Total Torah', href: 'https://www.adasisrael.org/trope' };
  var VIDEO_BASE = 'https://youtu.be/';
  var FILE = /^[a-z]{3}-\d{3}-\d{3}\.mp3$/;
  var TIMES = /^[a-z]{3}-\d{3}-\d{3}\.txt$/;
  var VIDEO = /^[\w-]{11}$/;
  var MAX_LIST = 8 * 1024 * 1024, MAX_TIMES = 16 * 1024;

  var list = null;       // promise of the list of verses, once play has been pressed
  var timings = {};      // timings file -> promise of onsets, or of null
  var tracks = {};       // verse key -> track

  /* No cookie and no referrer: the host learns the address asked for and nothing of the page.
     The text, or null when it cannot be had. It never rejects: one engine reports a rejection
     inside a content script's fetch as a page error even when it is handled. */
  function read(url, limit) {
    return g.fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) {
      return r.ok ? r.text() : null;
    }).then(function (text) {
      return typeof text === 'string' && text.length <= limit ? text : null;
    }, function () { return null; });
  }

  /* The list of verses, or null. A failed read is tried again at the next press. */
  function verses() {
    if (!list) {
      var mine = list = read(DATA + 'manifest.json', MAX_LIST).then(function (text) {
        var data = text === null ? null : SES.safeParse(text);
        if (SES.isPlainObject(data)) return data;
        if (list === mine) list = null;
        return null;
      });
    }
    return list;
  }

  /* "0.140,2.262,…,10.569": one onset per word, then the end of the last word. Null unless
     every value is a time and they rise. */
  function parseOnsets(text) {
    var parts = String(text).trim().split(',');
    if (parts.length < 2 || parts.length > 400) return null;
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var n = Number(parts[i]);
      if (!/^\d{1,4}(\.\d{1,4})?$/.test(parts[i].trim()) || !(n >= 0) || (i && !(n > out[i - 1]))) return null;
      out.push(n);
    }
    out.pop();
    return out;
  }

  function onsetsOf(entry) {
    if (entry.timingsVerified !== true || typeof entry.timings !== 'string' || !TIMES.test(entry.timings)) return Promise.resolve(null);
    if (!timings[entry.timings]) {
      /* Without its timings a verse still plays, lit as a whole. */
      timings[entry.timings] = read(DATA + 'timings/' + entry.timings, MAX_TIMES).then(function (text) { return text === null ? null : parseOnsets(text); });
    }
    return timings[entry.timings];
  }

  /* The cantor and the congregation are named and linked wherever a verse of hers plays, with
     that verse's complete video (CLAUDE.md, Recordings rule 10). A verse she recorded directly
     has no video. */
  function credit(video) {
    var links = { source: SERIES };
    if (video) links.video = { text: SES.i18n.t('chantCreditTotalTorahVideo'), href: VIDEO_BASE + video };
    return { text: SES.i18n.t(video ? 'chantCreditTotalTorah' : 'chantCreditTotalTorahDirect'), links: links };
  }

  function locate(key) {
    var ref = chant.parseRef(key);
    if (!ref) return Promise.resolve(null);
    if (tracks[ref.key]) return Promise.resolve({ track: tracks[ref.key], at: 0 });
    return verses().then(function (data) {
      var entry = data && Object.prototype.hasOwnProperty.call(data, ref.key) ? data[ref.key] : null;
      if (!SES.isPlainObject(entry) || entry.verified !== true || typeof entry.file !== 'string' || !FILE.test(entry.file)) return null;
      var video = typeof entry.video === 'string' && VIDEO.test(entry.video) ? entry.video : null;
      return onsetsOf(entry).then(function (onsets) {
        var track = tracks[ref.key] = {
          id: 'totaltorah:' + entry.file,
          source: 'totaltorah',
          url: AUDIO + entry.file,
          keys: [ref.key],
          /* The file is the verse: it starts at 0 and ends where the file ends. */
          verses: [{ key: ref.key, start: 0, end: null, onsets: onsets }],
          credit: function () { return credit(video); }
        };
        return { track: track, at: 0 };
      });
    });
  }

  SES.chantSources = SES.chantSources || {};
  SES.chantSources.totaltorah = {
    id: 'totaltorah',
    locate: locate,
    /* Forget what was read (on teardown: an off module keeps nothing). */
    reset: function () { list = null; timings = {}; tracks = {}; },
    parseOnsets: parseOnsets
  };
})(globalThis);
