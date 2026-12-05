/* Chant-along: PocketTorah as a recording source. It asks the background for the timing table
   of a verse's parasha (a file in the package), and turns an aliyah into a track the player
   can play. It also knows the order of the Torah's verses, which every source shares.

   A source is { id, locate(key) -> Promise<{ track, at } | null> } where
     track = { id, source, url, keys, verses: [{ key, start, end, onsets }] | null, credit() }
   and at is the verse's place in track.verses (-1 when the track has no verses).
   PocketTorah's recordings: (c) Russel Neiss & Rabbi Charlie Schwartz, CC BY-SA 4.0. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;
  var chant = SES.chant;

  var index = null;      // the cleaned index, once any answer has come
  var parashot = {};     // file -> decoded parasha
  var pending = {};      // 'Book c:v' of a request in flight -> promise
  var tracks = null;     // WeakMap aliyah -> track

  function ask(ref) {
    return new Promise(function (resolve, reject) {
      chrome.runtime.sendMessage({ type: 'ses:chant-data', book: ref.book, c: ref.c, v: ref.v }, function (answer) {
        var err = chrome.runtime.lastError;
        if (err || !answer || !answer.ok) { reject(new Error((err && err.message) || (answer && answer.error) || 'no answer')); return; }
        resolve(answer.value);
      });
    });
  }

  /* The parasha a verse is in: { row, parasha }. */
  function parashaOf(ref) {
    if (index) {
      var at = chant.findRow(index, ref.book, ref.c, ref.v);
      if (at === -1) return Promise.resolve(null);
      if (parashot[index[at].file]) return Promise.resolve({ row: at, parasha: parashot[index[at].file] });
    }
    if (pending[ref.key]) return pending[ref.key];
    var p = ask(ref).then(function (value) {
      delete pending[ref.key];
      var idx = chant.cleanIndex(value && value.index);
      var row = idx && idx[value.at];
      var parasha = row ? chant.decodeParasha(value.data) : null;
      if (!parasha) throw new Error('unreadable timing table');
      index = idx;
      parashot[row.file] = parasha;
      return { row: value.at, parasha: parasha };
    }, function (e) { delete pending[ref.key]; throw e; });
    pending[ref.key] = p;
    return p;
  }

  /* CC BY-SA asks for this wherever a recording plays; the player shows it. */
  function credit() {
    return {
      text: SES.i18n.t('chantCreditPocketTorah'),
      links: {
        source: { text: 'PocketTorah', href: 'https://github.com/rneiss/PocketTorah' },
        license: { text: 'CC BY-SA 4.0', href: 'https://creativecommons.org/licenses/by-sa/4.0/' }
      }
    };
  }

  function trackOf(aliyah) {
    if (!tracks) tracks = new WeakMap();
    var t = tracks.get(aliyah);
    if (!t) {
      t = {
        id: 'pockettorah:' + aliyah.audio,
        source: 'pockettorah',
        url: chant.AUDIO_BASE + aliyah.audio,
        keys: aliyah.keys,
        verses: aliyah.verses,
        credit: credit
      };
      tracks.set(aliyah, t);
    }
    return t;
  }

  function locate(key) {
    var ref = chant.parseRef(key);
    if (!ref) return Promise.resolve(null);
    return parashaOf(ref).then(function (found) {
      if (!found) return null;
      var list = found.parasha.aliyot;
      for (var i = 0; i < list.length; i++) {
        var at = list[i].keys.indexOf(ref.key);
        if (at !== -1) return { track: trackOf(list[i]), at: list[i].verses ? at : -1 };
      }
      return null;
    });
  }

  /* The verse after (dir 1) or before (dir -1) a verse, or null at either end of a book. */
  function neighbor(key, dir) {
    var ref = chant.parseRef(key);
    if (!ref) return Promise.resolve(null);
    return parashaOf(ref).then(function (found) {
      if (!found) return null;
      var keys = [];
      found.parasha.aliyot.forEach(function (a) { keys = keys.concat(a.keys); });
      var at = keys.indexOf(ref.key);
      if (at === -1) return null;
      if (keys[at + dir]) return keys[at + dir];
      var row = index[found.row + dir];
      if (!row || row.book !== ref.book) return null;
      var edge = dir > 0 ? row.from : row.to;
      return chant.key(row.book, edge[0], edge[1]);
    });
  }

  SES.chantSources = SES.chantSources || {};
  SES.chantSources.pockettorah = { id: 'pockettorah', locate: locate };
  SES.chantOrder = { neighbor: neighbor };
  /* Forget what was read (on teardown: an off module keeps nothing). */
  SES.chantSources.pockettorah.reset = function () { index = null; parashot = {}; pending = {}; tracks = null; };
})(globalThis);
