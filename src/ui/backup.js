/* Back up settings: save them to a file, or load them from one. Drawn by the options page and
   by the More tab of the popup and of the settings button's list (ui-common.js says what env
   is). An imported file passes SES.settings.importText, which refuses what is not ours and
   sanitizes what is. */
(function (g) {
  'use strict';
  var SES = g.SES;
  var ui = SES.ui, t = SES.i18n.t;
  var message = null;     // { text, kind } shown under the buttons

  function say(text, kind, env) {
    message = text ? { text: text, kind: kind || '' } : null;
    return env.redraw();
  }

  function exportSettings(env) {
    SES.settings.load().then(function (settings) {
      ui.download('ses-settings.json', SES.settings.exportText(settings), 'application/json');
      say(t('uiExportDone'), 'ok', env);
    }).catch(function () { say(t('uiImportBad'), 'error', env); });
  }

  function importSettings(file, env) {
    if (file.size > 200000) { say(t('uiImportBad'), 'error', env); return; }
    var reader = new g.FileReader();
    reader.onerror = function () { say(t('uiImportBad'), 'error', env); };
    reader.onload = function () {
      var result = SES.settings.importText(String(reader.result || ''));
      if (!result.ok) { say(t('uiImportBad'), 'error', env); return; }
      message = { text: t('uiImportDone'), kind: 'ok' };
      SES.settings.replaceAll(result.settings).then(function () { return env.redraw(); }, function () {
        say(t('uiImportBad'), 'error', env);
      });
    };
    reader.readAsText(file);
  }

  function draw(container, env) {
    var exp = ui.el('button', { type: 'button', class: 'btn', text: t('uiExport'), 'data-key': 'backup.export' });
    ui.on(exp, 'click', function () { exportSettings(env); });
    var imp;
    if (env.dialogs) {
      imp = ui.fileButton(t('uiImport'), '.json,application/json', function (file) { importSettings(file, env); }, 'backup.import', 'data-backup-file');
    } else {
      /* The file window would close this host: load the file on the options page instead. */
      imp = ui.el('button', { type: 'button', class: 'btn', text: t('uiImport'), title: t('uiOpensOptions'), 'data-key': 'backup.import' });
      ui.on(imp, 'click', function () { env.openOptions('backup'); });
    }
    container.appendChild(ui.el('div', { class: 'row' }, [exp, imp]));
    var note = ui.el('p', {
      class: 'note' + (message && message.kind ? ' ' + message.kind : ''), role: 'status', 'aria-live': 'polite', 'data-backup-note': ''
    });
    note.textContent = message ? message.text : '';
    container.appendChild(note);
  }

  SES.backup = { draw: draw };
})(globalThis);
