/* The toolbar popup: the quick panel (src/ui/quick-panel.js), which opens on its first tab,
   and a prompt to grant site access when it is missing. In some browsers a toolbar popup
   closes the moment a file or color window opens, and what was chosen is lost, so here those
   controls are buttons that open the options page at the right card (dialogs: false). */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome, doc = g.document;
  var origins = chrome.runtime.getManifest().host_permissions || [];

  var env = {
    root: doc,
    state: { tab: null },
    full: false,
    dialogs: false,
    dark: function () { return !!(g.matchMedia && g.matchMedia('(prefers-color-scheme: dark)').matches); },
    redraw: function () { return SES.settings.load().then(render); },
    /* runtime.openOptionsPage takes no place on the page, so a card is opened as a tab. */
    openOptions: function (anchor) {
      if (anchor) chrome.tabs.create({ url: chrome.runtime.getURL('src/ui/options.html') + '#' + anchor });
      else chrome.runtime.openOptionsPage();
    }
  };

  function render(settings) { return SES.quickPanel.render(doc.getElementById('modules'), settings, env); }

  /* A user can take site access away at any time (and in some browsers must grant it after
     install), so ask the browser instead of assuming. */
  function checkAccess() {
    chrome.permissions.contains({ origins: origins }).then(function (ok) {
      doc.getElementById('access').hidden = ok;
    }).catch(function () { /* leave the prompt hidden */ });
  }

  doc.addEventListener('DOMContentLoaded', function () {
    SES.i18n.apply();
    /* permissions.request must be called directly in the click handler, with nothing awaited first. */
    doc.getElementById('grant').addEventListener('click', function () {
      chrome.permissions.request({ origins: origins }).then(checkAccess, checkAccess);
    });
    checkAccess();
    SES.settings.load().then(render);
    SES.settings.onChange(render);
  });
})(globalThis);
