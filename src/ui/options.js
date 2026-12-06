/* The options page: a card per module (its switch, then the body of its settings, drawn by
   SES.ui.moduleBody: a row per enum option and whatever the module's own options.js adds), and
   the settings backup (src/ui/backup.js). The address can name a card to open at:
   options.html#mod-<id> or #backup. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome, doc = g.document;
  var ui = SES.ui, t = SES.i18n.t;

  /* Where a module's controls are being drawn (ui-common.js): the whole page, with samples and
     notes, where a file or a color window can open, on a surface that follows the device. */
  var env = {
    root: doc,
    redraw: function () { return SES.optionsRender(); },
    full: true,
    dialogs: true,
    dark: function () { return !!(g.matchMedia && g.matchMedia('(prefers-color-scheme: dark)').matches); },
    openOptions: function () {}
  };

  function moduleCard(def, opts) {
    var save = function (patch) { return SES.settings.setModule(def.id, patch); };
    var titleId = 'title-' + def.id;
    var head = ui.el('div', { class: 'head' }, [
      ui.el('div', {}, [
        /* A card opened by its address takes the focus on its heading, and a redraw (which
           replaces the card) must hand it back: the key is what keepFocus looks for. */
        ui.el('h2', { id: titleId, text: t(def.name), tabindex: '-1', 'data-key': 'head.' + def.id }),
        ui.el('p', { class: 'muted small', text: t(def.description) })
      ]),
      ui.makeSwitch(titleId, opts.on, function (on) { save({ on: on }); }, 'on.' + def.id)
    ]);
    var body = ui.moduleBody(def, opts, save, env);
    return ui.el('section', { class: 'card', id: 'mod-' + def.id, 'aria-labelledby': titleId, 'data-mod': def.id }, [head, body]);
  }

  function draw(settings) {
    var host = doc.getElementById('modules');
    host.textContent = '';
    var shown = SES.defs.list.filter(function (def) { return SES.caps.hasAll(def.requires); });
    if (!shown.length) host.appendChild(ui.el('p', { class: 'muted', text: t('uiNoModules') }));
    shown.forEach(function (def) { host.appendChild(moduleCard(def, settings[def.id])); });
  }

  function render(settings) {
    ui.keepFocus(function () {
      draw(settings);
      var box = doc.getElementById('backupBody');
      box.textContent = '';
      SES.backup.draw(box, env);
    });
  }
  SES.optionsRender = function () { return SES.settings.load().then(render); };

  /* Opened at a card (the popup sends people here for what it cannot do itself). */
  function goToAnchor() {
    var id = (g.location.hash || '').slice(1);
    var target = /^(mod-[a-z]+|backup)$/.test(id) ? doc.getElementById(id) : null;
    if (!target) return;
    target.scrollIntoView({ block: 'start' });
    var title = target.querySelector('h2');
    if (title) { title.setAttribute('tabindex', '-1'); title.focus(); }
  }

  doc.addEventListener('DOMContentLoaded', function () {
    SES.i18n.apply();
    doc.title = t('extName');
    doc.getElementById('brand').appendChild(ui.brandLine());
    doc.getElementById('versionLine').textContent = t('uiVersion', [chrome.runtime.getManifest().version]);
    SES.optionsRender().then(goToAnchor);
    SES.settings.onChange(render);
  });
})(globalThis);
