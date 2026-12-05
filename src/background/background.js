/* Background script: a service worker in Chrome and Edge, an event page in Firefox. It holds no
   state between wake-ups. Modules add their background parts in src/modules/<id>/background.js
   with SES.bg.onMessage(type, handler) and SES.bg.onSettings(handler).

   Messages are JSON-safe objects { type: 'ses:<name>', ... } and are always answered through
   sendResponse (a returned promise is not understood by every supported browser). */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  var chrome = g.chrome;

  var messageHandlers = {};
  var settingsHandlers = [];

  SES.bg = {
    /* handler(message, sender) returns a value or a promise of one; it is sent back as
       { ok: true, value } or { ok: false, error }. */
    onMessage: function (type, handler) { messageHandlers[type] = handler; },
    /* handler(settings) runs at start-up, on install or update, and after every settings change. */
    onSettings: function (handler) { settingsHandlers.push(handler); }
  };

  function runSettingsHandlers() {
    if (!settingsHandlers.length) return;
    SES.settings.load().then(function (settings) {
      settingsHandlers.forEach(function (fn) {
        try {
          var p = fn(settings);
          if (p && p.catch) p.catch(function (e) { SES.warn('background settings handler failed:', e); });
        } catch (e) { SES.warn('background settings handler threw:', e); }
      });
    }).catch(function (e) { SES.warn('background could not read settings:', e); });
  }

  chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    var type = message && message.type;
    var handler = typeof type === 'string' ? messageHandlers[type] : null;
    /* Only this extension's own pages and content scripts are answered. */
    if (!handler || !sender || sender.id !== chrome.runtime.id) return false;
    Promise.resolve().then(function () { return handler(message, sender); }).then(
      function (value) { sendResponse({ ok: true, value: value === undefined ? null : value }); },
      function (e) { sendResponse({ ok: false, error: String(e && e.message || e) }); }
    );
    return true;
  });

  chrome.runtime.onInstalled.addListener(runSettingsHandlers);
  chrome.runtime.onStartup.addListener(runSettingsHandlers);
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== 'sync') return;
    var mine = Object.keys(changes).some(function (k) { return k.indexOf(SES.settings.KEY_PREFIX) === 0; });
    if (mine) runSettingsHandlers();
  });

  /* Module background files load after this one, so their handlers are registered by the time
     this runs. */
  SES.bg.start = runSettingsHandlers;
})(globalThis);
