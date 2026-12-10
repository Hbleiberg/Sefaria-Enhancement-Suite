/* The quick panel: a row of tabs (Look, Read, Listen, Share, More), and under each the modules whose
   def.js names that section: one switch per module (or, for a module that declares `quick`, a
   row of choices that includes Off; for one that declares `pick`, a list under its switch),
   then the module's short settings, drawn by the same code as the options page
   (SES.ui.moduleBody). More also holds "Back up settings", "All options" and the brand line.
   The toolbar popup draws it, and so does the settings button on Sefaria's page.

     SES.quickPanel.render(main, settings, env)
       env is what ui-common.js describes (root, redraw, full: false, dialogs, dark,
       openOptions), and also:
       env.state           { tab }: the host keeps it, so the open tab outlives a redraw
       env.changed()       optional: called when another tab was opened (its height differs) */
(function (g) {
  'use strict';
  var SES = g.SES;
  var ui = SES.ui, t = SES.i18n.t;

  function renderModule(def, opts, picks, env) {
    var parts = head(def, opts, picks);
    /* The option the row above already offers is not drawn a second time. */
    var body = ui.moduleBody(def, opts, function (patch) { return SES.settings.setModule(def.id, patch); }, env,
      [def.quick, def.pick].filter(Boolean));
    if (!body.hidden) parts.push(body);
    return parts.length === 1 ? parts[0] : ui.el('div', { class: 'mod stack' }, parts);
  }

  /* The module's own row: [row], [name, choices] or [row, list]. */
  function head(def, opts, picks) {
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
      return [text, seg];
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
      return [row, select];
    }
    return [row];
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

  var SECTIONS = ['look', 'read', 'listen', 'share', 'more'];
  var TAB_NAME = { look: 'uiTabLook', read: 'uiTabRead', listen: 'uiTabListen', share: 'uiTabShare', more: 'uiTabMore' };

  /* Draws the tabs into `main`. Returns a promise. */
  function render(main, settings, env) {
    return gather(settings).then(function (picks) { ui.keepFocus(function () { draw(main, settings, picks, env); }, env.root); });
  }

  function draw(main, settings, picks, env) {
    main.textContent = '';
    var shown = SES.defs.list.filter(function (def) { return SES.caps.hasAll(def.requires); });
    function inSection(s) { return shown.filter(function (def) { return def.section === s; }); }
    /* A section with nothing in it is left out; More always has something. */
    var sections = SECTIONS.filter(function (s) { return s === 'more' || inSection(s).length; });
    var state = env.state || {};
    if (sections.indexOf(state.tab) === -1) state.tab = sections[0];
    var tabs = {}, panels = {};

    function choose(name, focus) {
      var was = state.tab;
      state.tab = name;
      sections.forEach(function (s) {
        var selected = s === name;
        tabs[s].setAttribute('aria-selected', selected ? 'true' : 'false');
        tabs[s].tabIndex = selected ? 0 : -1;
        panels[s].hidden = !selected;
      });
      if (focus) tabs[name].focus();
      if (was !== name && env.changed) env.changed();
    }

    var list = ui.el('div', { class: 'tabs', role: 'tablist', 'aria-label': t('uiTabs') });
    sections.forEach(function (s) {
      var name = t(TAB_NAME[s]);
      /* The dot says a tool in this section is on. The settings button itself does not count:
         it is always on where its own list is seen. */
      var lit = s !== 'more' && inSection(s).some(function (def) { return settings[def.id].on; });
      var tab = ui.el('button', {
        type: 'button', class: 'tab', role: 'tab', id: 'ses-tab-' + s, 'aria-controls': 'ses-panel-' + s, 'data-key': 'tab.' + s
      }, [ui.el('span', { text: name }), lit ? ui.el('span', { class: 'dot', 'aria-hidden': 'true' }) : null]);
      if (lit) {
        tab.setAttribute('aria-label', t('uiTabOn', [name]));
        tab.setAttribute('title', t('uiTabOn', [name]));
      }
      ui.on(tab, 'click', function () { choose(s, false); });
      /* Left and Right only: neither scrolls a page, so nothing has to be kept from it. */
      ui.on(tab, 'keydown', function (e) {
        var step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        /* Right is the next tab where the row runs left to right, the one before where it
           runs right to left. */
        if (g.getComputedStyle(tab).direction === 'rtl') step = -step;
        choose(sections[(sections.indexOf(s) + step + sections.length) % sections.length], true);
      });
      tabs[s] = tab;
      list.appendChild(tab);

      var panel = ui.el('div', { class: 'tabpanel', role: 'tabpanel', id: 'ses-panel-' + s, 'aria-labelledby': 'ses-tab-' + s });
      inSection(s).forEach(function (def) { panel.appendChild(renderModule(def, settings[def.id], picks, env)); });
      if (s === 'more') more(panel, sections.length === 1, env);
      panels[s] = panel;
    });
    main.appendChild(list);
    sections.forEach(function (s) { main.appendChild(panels[s]); });
    choose(state.tab, false);
  }

  /* What More holds besides its modules. */
  function more(panel, alone, env) {
    if (alone) panel.insertBefore(ui.el('p', { class: 'muted small', text: t('uiNoModules') }), panel.firstChild);
    var backup = ui.el('div', { class: 'body' });
    SES.backup.draw(backup, env);
    panel.appendChild(ui.el('div', { class: 'mod stack' }, [
      ui.el('div', {}, [ui.el('div', { class: 'name', text: t('uiBackupTitle') }), ui.el('div', { class: 'desc', text: t('uiBackupDesc') })]),
      backup
    ]));
    var all = ui.el('button', { type: 'button', class: 'btn', text: t('uiMoreOptions'), 'data-key': 'more.options' });
    ui.on(all, 'click', function () { env.openOptions(); });
    panel.appendChild(ui.el('div', { class: 'actions' }, [all]));
    panel.appendChild(ui.el('div', { class: 'foot' }, [ui.brandLine()]));
  }

  SES.quickPanel = { render: render, SECTIONS: SECTIONS };
})(globalThis);
