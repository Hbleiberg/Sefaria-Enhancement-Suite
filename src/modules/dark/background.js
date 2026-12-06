/* Dark mode: the background side. While dark mode is on it keeps one content-script pair
   registered (dark.css + an early script that sets the attribute) so a page is dark from its
   first paint without waiting for a storage read. While dark mode is off nothing is registered,
   so nothing at all is added to Sefaria's pages. docs/modules/dark.md. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;
  var ID = 'ses-dark';
  var CSS = 'src/modules/dark/dark.css';

  function sync(settings) {
    var dark = settings.dark;
    var mode = dark && dark.on ? dark.mode : null;
    return chrome.scripting.getRegisteredContentScripts({ ids: [ID] }).then(function (found) {
      if (!mode) return found.length ? chrome.scripting.unregisterContentScripts({ ids: [ID] }) : undefined;
      var script = {
        id: ID,
        matches: chrome.runtime.getManifest().host_permissions,
        css: [CSS],
        js: ['src/modules/dark/early-' + mode + '.js'],
        runAt: 'document_start',
        persistAcrossSessions: true
      };
      if (!found.length) return chrome.scripting.registerContentScripts([script]);
      if ((found[0].js || [])[0] !== script.js[0]) return chrome.scripting.updateContentScripts([script]);
      return undefined;
    });
  }

  /* One change at a time: two quick switches must not both try to register the same id. */
  var queue = Promise.resolve();
  SES.bg.onSettings(function (settings) {
    queue = queue.then(function () { return sync(settings); }, function () { return sync(settings); });
    return queue;
  });

  function tabTarget(sender) {
    if (!sender.tab || typeof sender.tab.id !== 'number') throw new Error('no tab');
    return { tabId: sender.tab.id };
  }
  SES.bg.onMessage('ses:dark-css', function (message, sender) {
    return chrome.scripting.insertCSS({ target: tabTarget(sender), files: [CSS] });
  });
  SES.bg.onMessage('ses:dark-css-remove', function (message, sender) {
    return chrome.scripting.removeCSS({ target: tabTarget(sender), files: [CSS] });
  });
})(globalThis);
