/* The toolbar popup: the quick panel (src/ui/quick-panel.js) and a prompt to grant site access
   when it is missing. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome, doc = g.document;
  var ui = SES.ui;
  var origins = chrome.runtime.getManifest().host_permissions || [];

  function render(settings) { return SES.quickPanel.render(doc.getElementById('modules'), settings, doc); }

  /* A user can take site access away at any time (and in some browsers must grant it after
     install), so ask the browser instead of assuming. */
  function checkAccess() {
    chrome.permissions.contains({ origins: origins }).then(function (ok) {
      doc.getElementById('access').hidden = ok;
    }).catch(function () { /* leave the prompt hidden */ });
  }

  doc.addEventListener('DOMContentLoaded', function () {
    SES.i18n.apply();
    doc.getElementById('brand').appendChild(ui.brandLine());
    doc.getElementById('openOptions').addEventListener('click', function () { chrome.runtime.openOptionsPage(); });
    /* permissions.request must be called directly in the click handler, with nothing awaited first. */
    doc.getElementById('grant').addEventListener('click', function () {
      chrome.permissions.request({ origins: origins }).then(checkAccess, checkAccess);
    });
    checkAccess();
    SES.settings.load().then(render);
    SES.settings.onChange(render);
  });
})(globalThis);
