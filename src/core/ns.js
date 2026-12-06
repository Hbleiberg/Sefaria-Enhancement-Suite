/* Sefaria Enhancement Suite: the one namespace every file adds to.
   Every source file is a plain script wrapped in a function; the manifest lists them in order
   and nothing is bundled. This file comes first everywhere (content, background, popup, options). */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  /* Logging goes to the page's console only. Nothing is sent anywhere. */
  SES.warn = function () {
    var args = Array.prototype.slice.call(arguments);
    args.unshift('[SES]');
    try { console.warn.apply(console, args); } catch (e) { /* no console */ }
  };

  /* A tiny event bus for the content side (the dark module announces theme changes on it). */
  var handlers = {};
  SES.bus = {
    on: function (name, fn) {
      (handlers[name] = handlers[name] || []).push(fn);
      return function off() {
        var list = handlers[name] || [];
        var i = list.indexOf(fn);
        if (i !== -1) list.splice(i, 1);
      };
    },
    emit: function (name, payload) {
      (handlers[name] || []).slice().forEach(function (fn) {
        try { fn(payload); } catch (e) { SES.warn('listener for "' + name + '" threw:', e); }
      });
    }
  };

  /* True while the extension that injected this script is still installed and enabled.
     After an update or a disable, old content scripts stay in open tabs with a dead API. */
  SES.alive = function () {
    try { return !!(g.chrome && g.chrome.runtime && g.chrome.runtime.id); } catch (e) { return false; }
  };
})(globalThis);
