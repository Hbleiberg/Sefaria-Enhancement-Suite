/* The options page: a card per module (its switch, its enum options, then anything the module's
   own options.js adds through SES.optionsUI[id]), and settings export / import.

   SES.optionsUI[id] = function (container, opts, save, def) { ... }
     container  an empty element inside the module's card, rebuilt on every render
     opts       the module's current settings
     save       save(patch) stores a change (the page re-renders when storage reports it) */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome, doc = g.document;
  var ui = SES.ui, t = SES.i18n.t;
  SES.optionsUI = SES.optionsUI || {};

  function enumField(def, name, spec, opts, save) {
    var values = spec.values.filter(function (v) {
      var need = spec.valueRequires && spec.valueRequires[v];
      return !need || SES.caps.has(need);
    });
    var label = t('opt_' + def.id + '_' + name);
    var seg = ui.makeSegmented(label, values.map(function (v) {
      return { value: v, label: ui.optionLabel(def, name, v) };
    }), opts[name], function (value) {
      var patch = {};
      patch[name] = value;
      save(patch);
    }, 'opt.' + def.id + '.' + name);
    return ui.el('div', { class: 'field' }, [ui.el('div', { class: 'label', text: label }), seg]);
  }

  function moduleCard(def, opts) {
    var save = function (patch) { return SES.settings.setModule(def.id, patch); };
    var titleId = 'title-' + def.id;
    var head = ui.el('div', { class: 'head' }, [
      ui.el('div', {}, [
        ui.el('h2', { id: titleId, text: t(def.name) }),
        ui.el('p', { class: 'muted small', text: t(def.description) })
      ]),
      ui.makeSwitch(titleId, opts.on, function (on) { save({ on: on }); }, 'on.' + def.id)
    ]);
    var body = ui.el('div', { class: 'body' });
    Object.keys(def.options).forEach(function (name) {
      var spec = def.options[name];
      if (spec.type === 'enum' && !spec.hidden) body.appendChild(enumField(def, name, spec, opts, save));
    });
    if (typeof SES.optionsUI[def.id] === 'function') {
      var custom = ui.el('div', { class: 'body' });
      try { SES.optionsUI[def.id](custom, opts, save, def); }
      catch (e) { SES.warn('options for "' + def.id + '" could not be drawn:', e); }
      body.appendChild(custom);
    }
    body.hidden = !body.childNodes.length;
    return ui.el('section', { class: 'card', 'aria-labelledby': titleId, 'data-mod': def.id }, [head, body]);
  }

  function draw(settings) {
    var host = doc.getElementById('modules');
    host.textContent = '';
    var shown = SES.defs.list.filter(function (def) { return SES.caps.hasAll(def.requires); });
    if (!shown.length) host.appendChild(ui.el('p', { class: 'muted', text: t('uiNoModules') }));
    shown.forEach(function (def) { host.appendChild(moduleCard(def, settings[def.id])); });
  }

  function render(settings) { ui.keepFocus(function () { draw(settings); }); }
  SES.optionsRender = function () { return SES.settings.load().then(render); };

  function note(text, kind) {
    var n = doc.getElementById('backupNote');
    n.textContent = text;
    n.className = 'note' + (kind ? ' ' + kind : '');
  }

  function exportSettings() {
    SES.settings.load().then(function (settings) {
      var blob = new Blob([SES.settings.exportText(settings)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = ui.el('a', { href: url, download: 'ses-settings.json' });
      doc.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      note(t('uiExportDone'), 'ok');
    });
  }

  function importSettings(file) {
    if (!file) return;
    if (file.size > 200000) { note(t('uiImportBad'), 'error'); return; }
    var reader = new FileReader();
    reader.onerror = function () { note(t('uiImportBad'), 'error'); };
    reader.onload = function () {
      var result = SES.settings.importText(String(reader.result || ''));
      if (!result.ok) { note(t('uiImportBad'), 'error'); return; }
      SES.settings.replaceAll(result.settings).then(function () {
        note(t('uiImportDone'), 'ok');
        return SES.optionsRender();
      }, function () { note(t('uiImportBad'), 'error'); });
    };
    reader.readAsText(file);
  }

  doc.addEventListener('DOMContentLoaded', function () {
    SES.i18n.apply();
    doc.title = t('extName');
    doc.getElementById('brand').appendChild(ui.brandLine());
    doc.getElementById('versionLine').textContent = t('uiVersion', [chrome.runtime.getManifest().version]);
    doc.getElementById('exportBtn').addEventListener('click', exportSettings);
    var fileInput = doc.getElementById('importFile');
    doc.getElementById('importBtn').addEventListener('click', function () { fileInput.click(); });
    fileInput.addEventListener('change', function () {
      importSettings(fileInput.files && fileInput.files[0]);
      fileInput.value = '';
    });
    SES.optionsRender();
    SES.settings.onChange(render);
  });
})(globalThis);
