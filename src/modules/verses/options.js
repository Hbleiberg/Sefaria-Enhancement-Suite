/* Copy or print verses: its settings, drawn in the Share tab (the toolbar popup and the settings
   button's list on Sefaria's page), on the options page and on the copy-or-print page itself.

   In the tab, with the tool on: "Choose verses…", which asks the background to open the
   copy-or-print page for the Sefaria tab in front (src/modules/verses/background.js), then
   what a copy or a print holds. On the options page: a line on where to start, then the same
   choices. Loaded on every Sefaria page, so it does nothing until it is asked to draw.
   docs/modules/verses.md. */
(function (g) {
  'use strict';
  var SES = g.SES;
  var ui = SES.ui, t = SES.i18n.t;

  /* Ask the background to open the page. From the popup the tab in front is named here; from
     the list on Sefaria's page the background knows the tab the message came from. */
  function open() {
    var chrome = g.chrome;
    var which = chrome.tabs && typeof chrome.tabs.query === 'function'
      ? chrome.tabs.query({ active: true, currentWindow: true }).then(function (tabs) { return tabs[0] ? tabs[0].id : null; })
      : Promise.resolve(null);
    return which.then(function (id) {
      return new Promise(function (resolve, reject) {
        chrome.runtime.sendMessage({ type: 'ses:verses-open', tab: typeof id === 'number' ? id : null }, function (reply) {
          var failed = chrome.runtime.lastError;
          if (failed || !reply || !reply.ok) reject(new Error(failed ? failed.message : reply && reply.error || 'no reply'));
          else resolve();
        });
      });
    });
  }

  function launcher() {
    var note = ui.el('p', { class: 'note', role: 'status' });
    var btn = ui.el('button', { type: 'button', class: 'btn primary', 'data-key': 'verses.open', text: t('versesChoose') });
    ui.on(btn, 'click', function () {
      note.className = 'note';
      note.textContent = '';
      open().catch(function () {
        note.className = 'note error';
        note.textContent = t('versesNoText');
      });
    });
    return ui.el('div', { class: 'field' }, [ui.el('div', { class: 'row' }, [btn]), note]);
  }

  /* A box for one of the module's yes-or-no settings. */
  function check(name, opts, save) {
    var input = ui.el('input', { type: 'checkbox', 'data-key': 'opt.verses.' + name });
    input.checked = !!opts[name];
    ui.on(input, 'change', function () {
      var patch = {};
      patch[name] = input.checked;
      save(patch);
    });
    return ui.el('label', { class: 'vcheck' }, [input, ui.el('span', { text: t('opt_verses_' + name) })]);
  }

  function group(legend, names, opts, save) {
    return ui.el('fieldset', { class: 'vgroup' }, [ui.el('legend', { text: t(legend) })].concat(
      names.map(function (name) { return check(name, opts, save); })));
  }

  /* What a copy or a print holds. Also called by the copy-or-print page. */
  function choices(container, opts, save, def) {
    def = def || SES.defs.byId.verses;
    container.appendChild(group('versesHebrew', ['vowels', 'trope', 'vowelColors', 'tropeColors'], opts, save));
    container.appendChild(group('versesAlso', ['translation', 'translit', 'heading', 'source', 'geniza'], opts, save));
    ['numbers', 'layout', 'blank', 'size'].forEach(function (name) {
      container.appendChild(ui.enumField(def, name, def.options[name], opts, save));
    });
    container.appendChild(ui.el('p', { class: 'note', text: t('versesColorsNote') }));
  }

  SES.optionsUI = SES.optionsUI || {};
  SES.optionsUI.verses = function (container, opts, save, def, env) {
    if (env.full) {
      container.appendChild(ui.el('p', { class: 'note', text: t('versesStartNote') }));
      choices(container, opts, save, def);
      return;
    }
    /* In the tab, the switch alone until the tool is on. */
    if (!opts.on) return;
    container.appendChild(launcher());
    choices(container, opts, save, def);
  };
  SES.versesChoices = choices;
})(globalThis);
