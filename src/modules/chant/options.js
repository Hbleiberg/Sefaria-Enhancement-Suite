/* Chant-along: its settings controls (src/ui/ui-common.js says what env is). The look and the
   pause between repeats are drawn by the host; this adds the speed and the two switches, and
   on the options page the keyboard shortcut as the browser has it now and a note on where the
   recordings come from. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;
  var ui = SES.ui, t = SES.i18n.t, chant = SES.chant;

  function switchRow(name, labelKey, hintKey, opts, save) {
    var id = ui.nextId('chant-' + name);
    var sw = ui.makeSwitch(id, opts[name], function (on) {
      var patch = {};
      patch[name] = on;
      save(patch);
    }, 'opt.chant.' + name);
    return ui.el('div', { class: 'field' }, [
      ui.el('div', { class: 'row' }, [ui.el('span', { class: 'label', id: id, text: t(labelKey) }), sw]),
      ui.el('p', { class: 'muted small', text: t(hintKey) })
    ]);
  }

  function speedText(n) { return (Math.round(n * 100) / 100) + '×'; }

  SES.optionsUI.chant = function (container, opts, save, def, env) {
    var speedId = ui.nextId('chant-speed');
    var value = ui.el('span', { class: 'small', dir: 'ltr', text: speedText(opts.speed) });
    var range = ui.el('input', {
      type: 'range', min: String(chant.SPEED_MIN), max: String(chant.SPEED_MAX), step: String(chant.SPEED_STEP),
      'aria-labelledby': speedId, 'aria-valuetext': speedText(opts.speed), 'data-key': 'opt.chant.speed'
    });
    range.value = String(opts.speed);
    ui.on(range, 'input', function () {
      var n = chant.clampSpeed(Number(range.value));
      if (n === undefined) return;
      value.textContent = speedText(n);
      range.setAttribute('aria-valuetext', speedText(n));
    });
    ui.on(range, 'change', function () {
      var n = chant.clampSpeed(Number(range.value));
      if (n !== undefined) save({ speed: n });
    });
    container.appendChild(ui.el('div', { class: 'field' }, [
      ui.el('div', { class: 'label', id: speedId, text: t('chantSpeed') }),
      ui.el('div', { class: 'row' }, [range, value])
    ]));

    container.appendChild(switchRow('cont', 'chantCont', 'chantContHint', opts, save));
    container.appendChild(switchRow('follow', 'chantFollow', 'chantFollowHint', opts, save));
    if (!env.full) return;

    /* The shortcut is the browser's to keep: show what it is set to now. */
    var keys = ui.el('p', { class: 'muted small', 'data-chant-shortcut': '' });
    container.appendChild(keys);
    if (chrome.commands && chrome.commands.getAll) {
      chrome.commands.getAll(function (list) {
        void chrome.runtime.lastError;
        var mine = (list || []).filter(function (c) { return c.name === 'chant-toggle'; })[0];
        keys.textContent = mine && mine.shortcut ? t('chantShortcut', [mine.shortcut]) : t('chantShortcutNone');
      });
    }

    container.appendChild(ui.el('p', { class: 'muted small', text: t('chantNote') }));
  };
})(globalThis);
