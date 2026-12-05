/* The toolbar popup: one switch per module (or, for a module that declares `quick`, a row of
   choices that includes Off), and a prompt to grant site access when it is missing. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome, doc = g.document;
  var ui = SES.ui, t = SES.i18n.t;
  var origins = chrome.runtime.getManifest().host_permissions || [];

  function renderModule(def, opts, picks) {
    var nameId = ui.nextId('mod-name');
    var text = ui.el('div', {}, [
      ui.el('div', { class: 'name', id: nameId, text: t(def.name) }),
      ui.el('div', { class: 'desc', text: t(def.description) })
    ]);
    if (def.quick) {
      /* Off, then each value of the named option. */
      var optName = def.quick;
      var spec = def.options[optName];
      var values = spec.values.filter(function (v) {
        var need = spec.valueRequires && spec.valueRequires[v];
        return !need || SES.caps.has(need);
      });
      var choices = [{ value: '', label: t('uiOff') }].concat(values.map(function (v) {
        return { value: v, label: ui.optionLabel(def, optName, v) };
      }));
      var current = opts.on ? opts[optName] : '';
      var seg = ui.makeSegmented(t(def.name), choices, current, function (value) {
        var patch = value === '' ? { on: false } : { on: true };
        if (value !== '') patch[optName] = value;
        SES.settings.setModule(def.id, patch);
      }, 'quick.' + def.id);
      return ui.el('div', { class: 'mod stack' }, [text, seg]);
    }
    var sw = ui.makeSwitch(nameId, opts.on, function (on) { SES.settings.setModule(def.id, { on: on }); }, 'on.' + def.id);
    var row = ui.el('div', { class: 'mod' }, [text, sw]);
    if (def.pick && picks[def.id]) {
      /* A list of choices under the switch; choosing one also switches the module on. */
      var select = ui.makeSelect(nameId, picks[def.id], opts[def.pick], function (value) {
        var patch = { on: true };
        patch[def.pick] = value;
        SES.settings.setModule(def.id, patch);
      }, 'pick.' + def.id);
      return ui.el('div', { class: 'mod stack' }, [row, select]);
    }
    return row;
  }

  /* The lists some modules offer (a font list includes fonts stored on this device; a plain
     choice lists its values), read before drawing: { <moduleId>: groups }. */
  function gather(settings) {
    var defs = SES.defs.list.filter(function (def) { return def.pick; });
    return Promise.all(defs.map(function (def) {
      if (SES.pickers && SES.pickers[def.id]) {
        return SES.pickers[def.id](settings[def.id][def.pick]).catch(function () { return null; });
      }
      /* No list of its own: the option's declared values, under their own names. */
      var spec = def.options[def.pick];
      if (!spec || spec.type !== 'enum') return null;
      return [{ label: '', items: spec.values.map(function (v) { return { value: v, label: ui.optionLabel(def, def.pick, v) }; }) }];
    })).then(function (lists) {
      var out = {};
      defs.forEach(function (def, i) { if (lists[i]) out[def.id] = lists[i]; });
      return out;
    });
  }

  function render(settings) {
    return gather(settings).then(function (picks) { ui.keepFocus(function () { draw(settings, picks); }); });
  }

  function draw(settings, picks) {
    var main = doc.getElementById('modules');
    main.textContent = '';
    var shown = SES.defs.list.filter(function (def) { return SES.caps.hasAll(def.requires); });
    if (!shown.length) {
      main.appendChild(ui.el('p', { class: 'muted small', text: t('uiNoModules') }));
      return;
    }
    shown.forEach(function (def) { main.appendChild(renderModule(def, settings[def.id], picks)); });
  }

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
