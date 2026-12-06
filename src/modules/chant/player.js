/* Chant-along: the player. One Audio object that belongs to the content script and is never
   placed in the page, and the state that follows it: which verse and which word is being sung.
   It draws nothing; module.js is told of every change and does the drawing.

   States: idle, loading, playing, paused, gap (the pause between repeats of a looped verse),
   blocked (the browser refused to start sound without a press), error.
   No request is made until start() is called, and start() is only ever called from a press on
   one of SES's own controls or from the keyboard shortcut. docs/modules/chant.md. */
(function (g) {
  'use strict';
  var SES = g.SES;
  var chant = SES.chant;
  var EPS = 0.03;          // seconds before a verse's end at which it counts as ended
  var NEAR_END = 0.3;      // within this of the end, a timer takes over from the ticks

  /* deps: { guard, resolve(key) -> Promise<{ track, at } | null>, neighbor(key, dir) ->
     Promise<key | null>, opts() -> the module's options, onChange(view) } */
  function create(deps) {
    var guard = deps.guard;
    var audio = null;
    var removers = [];
    var url = '';            // what the Audio object was last given
    var run = 0;             // which start() is the current one
    var pendingSeek = null;  // a position asked for and not yet reached
    var ownPause = false;    // the next 'pause' event is ours
    var endTimer = 0, gapTimer = 0, errTimer = 0, raf = 0;
    var view = { state: 'idle', key: null, track: null, at: -1, word: -1, loop: false, error: '', finished: false };

    function emit() { deps.onChange(view); }

    function clearTimers() {
      if (endTimer) g.clearTimeout(endTimer);
      if (gapTimer) g.clearTimeout(gapTimer);
      if (errTimer) g.clearTimeout(errTimer);
      endTimer = gapTimer = errTimer = 0;
      if (raf) g.cancelAnimationFrame(raf);
      raf = 0;
    }

    function listen(type, fn) {
      var wrapped = guard(fn);
      audio.addEventListener(type, wrapped);
      removers.push(function () { audio.removeEventListener(type, wrapped); });
    }

    function ensureAudio() {
      if (audio) return;
      audio = new g.Audio();
      audio.preload = 'none';
      listen('playing', function () {
        if (view.state === 'loading' || view.state === 'blocked' || view.state === 'gap' || view.state === 'paused') {
          view.state = 'playing';
          view.finished = false;
          emit();
        }
        wake();
      });
      listen('pause', function () {
        if (ownPause) { ownPause = false; return; }
        /* Paused from outside (a media key, the browser): follow it. */
        if (view.state === 'playing' && !audio.ended) { view.state = 'paused'; emit(); }
      });
      listen('seeked', function () { pendingSeek = null; });
      listen('loadedmetadata', applySpeed);
      listen('timeupdate', tick);
      listen('ended', onEnded);
      listen('error', onError);
    }

    function applySpeed() {
      if (!audio) return;
      var speed = chant.clampSpeed(deps.opts().speed) || 1;
      audio.defaultPlaybackRate = speed;
      audio.playbackRate = speed;
    }

    function pauseAudio() {
      if (!audio || audio.paused) return;
      ownPause = true;
      audio.pause();
    }

    function seek(t) {
      pendingSeek = t;
      try { audio.currentTime = t; } catch (e) { pendingSeek = null; }
    }

    function play(mine) {
      var p;
      try { p = audio.play(); } catch (e) { fail('audio'); return; }
      if (!p || !p.then) return;
      p.then(function () {}, guard(function (e) {
        if (mine !== run) return;
        var name = e && e.name;
        if (name === 'AbortError') return;            // a pause or a new source came first
        if (name === 'NotAllowedError') { view.state = 'blocked'; emit(); return; }
        fail('audio');
      }));
    }

    function fail(kind) {
      run++;
      clearTimers();
      pauseAudio();
      /* The recording is given to the Audio object afresh on the next try. */
      url = '';
      view.state = 'error';
      view.error = kind;
      view.word = -1;
      emit();
    }

    function verse() { return view.track && view.track.verses && view.at >= 0 ? view.track.verses[view.at] : null; }

    /* The frame loop runs only while sound is playing and the page is visible; timeupdate
       carries on in a background tab. */
    function wake() {
      if (raf || view.state !== 'playing' || g.document.hidden) return;
      raf = g.requestAnimationFrame(guard(function () {
        raf = 0;
        tick();
        wake();
      }));
    }

    function tick() {
      if (view.state !== 'playing' || !audio) return;
      var t = audio.currentTime;
      if (pendingSeek !== null) {
        if (Math.abs(t - pendingSeek) > 0.6) return;
        pendingSeek = null;
      }
      var v = verse();
      if (!v) return;
      if (v.end !== null && t >= v.end - EPS) { verseEnded(); return; }
      if (v.onsets) {
        var w = chant.wordAt(v.onsets, t);
        if (w !== view.word) { view.word = w; emit(); }
      }
      if (v.end !== null && !endTimer) {
        var left = (v.end - t) / (audio.playbackRate || 1);
        if (left < NEAR_END) {
          var mine = run;
          endTimer = g.setTimeout(guard(function () {
            endTimer = 0;
            if (mine === run && view.state === 'playing' && verse() === v) verseEnded();
          }), Math.max(0, left * 1000 - 8));
        }
      }
    }

    function repeat(from) {
      var pause = chant.LOOP_PAUSE[deps.opts().loopPause] || 0;
      var mine = run;
      view.word = -1;
      if (!pause) {
        seek(from);
        if (audio.paused) { view.state = 'loading'; play(mine); }
        emit();
        return;
      }
      view.state = 'gap';
      pauseAudio();
      emit();
      gapTimer = g.setTimeout(guard(function () {
        gapTimer = 0;
        if (mine !== run || view.state !== 'gap') return;
        seek(from);
        play(mine);
      }), pause);
    }

    function rest() {
      pauseAudio();
      view.state = 'paused';
      view.finished = true;
      view.word = -1;
      emit();
    }

    function verseEnded() {
      if (endTimer) { g.clearTimeout(endTimer); endTimer = 0; }
      var v = verse();
      var verses = view.track.verses;
      var decision = chant.atVerseEnd({ loop: view.loop, cont: !!deps.opts().cont, hasNext: true });
      if (decision === 'loop') { repeat(v.start); return; }
      if (decision === 'stop') { rest(); return; }
      if (view.at + 1 < verses.length) {
        /* The next verse is the next thing in the same recording: nothing to do to the sound. */
        view.at++;
        view.key = verses[view.at].key;
        view.word = verses[view.at].onsets ? 0 : -1;
        emit();
        return;
      }
      advance();
    }

    /* The recording is over: go on to the verse after its last one, in the next recording. */
    function advance() {
      var mine = run;
      var last = view.track.keys[view.track.keys.length - 1];
      pauseAudio();
      view.state = 'loading';
      view.word = -1;
      emit();
      deps.neighbor(last, 1).then(guard(function (key) {
        if (mine !== run) return;
        if (!key) { rest(); return; }
        start(key);
      }), guard(function () { if (mine === run) fail('data'); }));
    }

    function onEnded() {
      if (view.state !== 'playing') return;
      if (endTimer) { g.clearTimeout(endTimer); endTimer = 0; }
      var v = verse();
      if (view.loop) { repeat(v ? v.start : 0); return; }
      if (deps.opts().cont) { advance(); return; }
      rest();
    }

    function onError() {
      if (!url || view.state === 'idle' || view.state === 'error') return;
      var code = audio.error ? audio.error.code : 0;
      var mine = run;
      /* A decode error is reported by some browsers when no sound device answers while the
         recording goes on playing; it only counts if the recording has in fact stopped. */
      if (code === 3) {
        var t = audio.currentTime;
        if (errTimer) return;
        errTimer = g.setTimeout(guard(function () {
          errTimer = 0;
          if (mine !== run || !audio) return;
          if ((view.state === 'playing' || view.state === 'loading') && (audio.paused || audio.currentTime === t)) fail('audio');
        }), 1500);
        return;
      }
      fail('audio');
    }

    function load(track, at, mine) {
      ensureAudio();
      view.track = track;
      view.at = at;
      if (at >= 0) view.key = track.verses[at].key;
      view.word = -1;
      view.finished = false;
      if (url !== track.url) {
        url = track.url;
        /* A plain request: asking for cross-origin access makes one browser refuse a content
           script's sound outright, and the player never reads the samples anyway. */
        audio.src = url;
      }
      applySpeed();
      seek(at >= 0 ? track.verses[at].start : 0);
      emit();
      play(mine);
    }

    function start(key) {
      run++;
      var mine = run;
      clearTimers();
      pauseAudio();
      view.state = 'loading';
      view.key = key;
      view.word = -1;
      view.error = '';
      view.finished = false;
      emit();
      deps.resolve(key).then(guard(function (found) {
        if (mine !== run) return;
        if (!found) { fail('none'); return; }
        load(found.track, found.at, mine);
      }), guard(function () { if (mine === run) fail('data'); }));
    }

    function pause() {
      if (view.state === 'idle' || view.state === 'error' || view.state === 'paused') return;
      clearTimers();
      if (view.state === 'loading' && !view.track) { run++; }
      pauseAudio();
      view.state = 'paused';
      emit();
    }

    function resume() {
      if (!view.key) return;
      if (!view.track || view.finished || !audio) { start(view.key); return; }
      view.state = 'loading';
      emit();
      play(run);
    }

    function step(dir) {
      var from = view.key;
      if (!from) return;
      if (view.track && !view.track.verses) from = view.track.keys[dir > 0 ? view.track.keys.length - 1 : 0];
      var mine = ++run;
      clearTimers();
      deps.neighbor(from, dir).then(guard(function (key) {
        if (mine !== run || !key) return;
        start(key);
      }), guard(function () { if (mine === run) fail('data'); }));
    }

    function unload() {
      run++;
      clearTimers();
      pendingSeek = null;
      if (audio) {
        pauseAudio();
        url = '';
        audio.removeAttribute('src');
        try { audio.load(); } catch (e) { /* nothing to unload */ }
      }
      view.state = 'idle';
      view.key = null;
      view.track = null;
      view.at = -1;
      view.word = -1;
      view.error = '';
      view.finished = false;
    }

    return {
      view: view,
      start: start,
      pause: pause,
      resume: resume,
      toggle: function () {
        if (view.state === 'playing' || view.state === 'loading' || view.state === 'gap') pause();
        else resume();
      },
      next: function () { step(1); },
      prev: function () { step(-1); },
      setLoop: function (on) { view.loop = !!on; emit(); },
      /* The options changed: the speed applies at once; the rest is read when it is needed. */
      refresh: function () { applySpeed(); },
      wake: wake,
      sleep: function () { if (raf) { g.cancelAnimationFrame(raf); raf = 0; } },
      stop: function () { unload(); emit(); },
      destroy: function () {
        unload();
        removers.forEach(function (off) { off(); });
        removers = [];
        audio = null;
      }
    };
  }

  SES.chantPlayer = { create: create };
})(globalThis);
