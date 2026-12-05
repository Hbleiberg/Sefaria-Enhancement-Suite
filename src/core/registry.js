/* The module registry (content side). A module's module.js calls
       SES.registry.implement(id, { init(ctx), update(opts, ctx), teardown(), cleanup() })
   for a declaration made in its def.js. SES.runtime.apply(settings) starts, updates and stops
   modules to match the settings.

   Rules the runtime keeps:
   - A module that is off is never initialized: no observers, no CSS, no listeners.
   - A module that throws (in init, update, or any callback wrapped by ctx.guard) is torn down
     and stays off for this page; the reason is logged. Other modules carry on. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  var impls = {};
  var state = {};   // id -> { running, failed, optsKey }

  function st(id) {
    return state[id] || (state[id] = { running: false, failed: false, optsKey: '' });
  }

  function fail(id, error) {
    var s = st(id);
    if (s.failed) return;
    s.failed = true;
    stop(id);
    SES.warn('module "' + id + '" was switched off on this page:', error);
  }

  function stop(id) {
    var s = st(id);
    var impl = impls[id];
    if (!s.running && !s.failed) return;
    s.running = false;
    try { if (impl && impl.teardown) impl.teardown(); }
    catch (e) { SES.warn('module "' + id + '" threw while stopping:', e); }
  }

  function makeCtx(id, opts) {
    var ctx = {
      id: id,
      opts: opts,
      caps: SES.caps,
      styles: SES.styles,
      adapter: SES.adapter,
      /* Wrap a callback so that an error in it switches this module off, not the page. */
      guard: function (fn) {
        return function () {
          if (st(id).failed) return undefined;
          try { return fn.apply(this, arguments); }
          catch (e) { fail(id, e); return undefined; }
        };
      },
      isDark: function () {
        return g.document.documentElement.hasAttribute('data-ses-dark');
      }
    };
    return ctx;
  }

  function apply(settings) {
    SES.defs.list.forEach(function (def) {
      var impl = impls[def.id];
      if (!impl) return;
      var s = st(def.id);
      var opts = settings[def.id];
      var want = !!(opts && opts.on) && !s.failed && SES.caps.hasAll(def.requires);
      var key = JSON.stringify(opts);
      if (want && !s.running) {
        try {
          s.ctx = makeCtx(def.id, opts);
          s.running = true;
          s.optsKey = key;
          impl.init(s.ctx);
        } catch (e) { fail(def.id, e); }
      } else if (!want && s.running) {
        stop(def.id);
      } else if (!want && !s.cleaned) {
        /* Off at page load. A module whose early script may have run before the settings were
           read gets one chance to undo it. */
        s.cleaned = true;
        try { if (impl.cleanup) impl.cleanup(); }
        catch (e) { SES.warn('module "' + def.id + '" threw while cleaning up:', e); }
      } else if (want && s.running && key !== s.optsKey) {
        try {
          s.optsKey = key;
          s.ctx.opts = opts;
          if (impl.update) impl.update(opts, s.ctx);
          else { impl.teardown(); impl.init(s.ctx); }
        } catch (e) { fail(def.id, e); }
      }
    });
  }

  function shutdown() {
    SES.defs.list.forEach(function (def) { if (st(def.id).running) stop(def.id); });
  }

  SES.registry = {
    implement: function (id, impl) {
      if (!SES.defs.byId[id]) throw new Error('SES: no declaration for module ' + id);
      impls[id] = impl;
    }
  };

  SES.runtime = {
    apply: apply,
    shutdown: shutdown,
    fail: fail,
    isRunning: function (id) { return st(id).running; }
  };
})(globalThis);
