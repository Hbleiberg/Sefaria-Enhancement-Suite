/* Vowel colors: its settings controls (src/ui/ui-common.js says what env is). The scheme, a
   color for each vowel and a reset that asks first; on the options page also a sample line
   drawn with the current settings. In a tab the colors are folded under "Change colors". */
(function (g) {
  'use strict';
  var SES = g.SES, doc = g.document;
  var ui = SES.ui, t = SES.i18n.t, nikud = SES.nikud;
  var SAMPLE = 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃ וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר וַיְהִי־אוֹר׃ קוּמָה חֳלִי כׇּל שֻׁלְחָן';
  var confirming = false;
  var unfolded = false;     // "Change colors" is open (a tab folds the colors away)

  /* This page is SES's own, so the sample is built from spans; in Sefaria's pages the same
     letters are painted with highlight ranges instead. */
  function preview(opts, colors) {
    var line = ui.el('p', { class: 'nsample', lang: 'he', dir: 'rtl' });
    var at = 0;
    nikud.clusters(SAMPLE).forEach(function (c) {
      if (c.start > at) line.appendChild(doc.createTextNode(SAMPLE.slice(at, c.start)));
      var span = ui.el('span', { text: SAMPLE.slice(c.start, c.end) });
      var hex = colors[c.key];
      if (opts.look === 'highlight') span.style.backgroundColor = hex + '50';
      else if (opts.look === 'underline') {
        span.style.textDecoration = 'underline 2px ' + hex;
        span.style.textUnderlineOffset = '0.4em';
      } else span.style.color = hex;
      line.appendChild(span);
      at = c.end;
    });
    if (at < SAMPLE.length) line.appendChild(doc.createTextNode(SAMPLE.slice(at)));
    return line;
  }

  SES.optionsUI.nikud = function (container, opts, save, def, env) {
    var colors = nikud.colors(opts.scheme, env.dark(), opts.colors);
    var find = function (key) { return env.root.querySelector('[data-key="' + key + '"]'); };

    /* Scheme. Changing it shows that scheme's own palette, so the overrides are cleared. */
    var schemeLabel = t('opt_nikud_scheme');
    var scheme = ui.makeSegmented(schemeLabel, ['default', 'classroom'].map(function (v) {
      return { value: v, label: t('opt_nikud_scheme_' + v) };
    }), opts.scheme, function (value) {
      confirming = false;
      save({ scheme: value, colors: {} });
    }, 'opt.nikud.scheme');
    container.appendChild(ui.el('div', { class: 'field' }, [ui.el('div', { class: 'label', text: schemeLabel }), scheme]));

    if (!env.full) {
      /* In a tab the colors are one press away. Where a color window would close the host,
         the press opens the options page instead. */
      var fold = ui.el('button', {
        type: 'button', class: 'btn fold', text: t('nikudChangeColors'), 'data-key': 'nikud.colors'
      });
      if (env.dialogs) fold.setAttribute('aria-expanded', unfolded ? 'true' : 'false');
      else fold.setAttribute('title', t('uiOpensOptions'));
      ui.on(fold, 'click', function () {
        if (!env.dialogs) { env.openOptions('mod-nikud'); return; }
        unfolded = !unfolded;
        confirming = false;
        env.redraw();
      });
      container.appendChild(ui.el('div', { class: 'row' }, [fold]));
      if (!env.dialogs || !unfolded) return;
    }

    /* One color per vowel, in the scheme's order. */
    var grid = ui.el('div', { class: 'ngrid', role: 'group', 'aria-label': t('nikudColorsLabel') });
    nikud.ORDER[opts.scheme].forEach(function (key) {
      var name = t('nikudName_' + key);
      var input = ui.el('input', {
        type: 'color', value: colors[key], 'aria-label': t('nikudColorFor', [name]), 'data-key': 'opt.nikud.color:' + key
      });
      ui.on(input, 'change', function () {
        var next = Object.assign({}, opts.colors);
        next[key] = input.value;
        save({ colors: next });
      });
      grid.appendChild(ui.el('label', { class: 'nitem' }, [
        input,
        ui.el('span', { class: 'nglyph', lang: 'he', dir: 'rtl', text: nikud.EXAMPLE[key] }),
        ui.el('span', { class: 'nname', text: name })
      ]));
    });
    container.appendChild(ui.el('div', { class: 'field' }, [ui.el('div', { class: 'label', text: t('nikudColorsLabel') }), grid]));

    /* Reset asks first, in the page. */
    var row = ui.el('div', { class: 'row' });
    var changed = Object.keys(opts.colors).length > 0;
    if (confirming && changed) {
      var yes = ui.el('button', { type: 'button', class: 'btn danger', text: t('nikudResetYes'), 'data-key': 'nikud.reset.yes' });
      var no = ui.el('button', { type: 'button', class: 'btn', text: t('nikudResetNo'), 'data-key': 'nikud.reset' });
      ui.on(yes, 'click', function () {
        confirming = false;
        Promise.resolve(save({ colors: {} })).then(function () { return env.redraw(); }).then(function () {
          var again = find('nikud.reset');
          if (again) again.focus();
        });
      });
      ui.on(no, 'click', function () { confirming = false; env.redraw(); });
      row.appendChild(ui.el('span', { class: 'small', text: t('nikudResetAsk') }));
      row.appendChild(yes);
      row.appendChild(no);
    } else {
      confirming = false;
      var reset = ui.el('button', { type: 'button', class: 'btn', text: t('nikudReset'), 'data-key': 'nikud.reset' });
      if (!changed) reset.setAttribute('aria-disabled', 'true');
      ui.on(reset, 'click', function () {
        if (!changed) return;
        confirming = true;
        env.redraw().then(function () {
          var y = find('nikud.reset.yes');
          if (y) y.focus();
        });
      });
      row.appendChild(reset);
    }
    container.appendChild(row);
    if (!env.full) return;

    container.appendChild(ui.el('div', { class: 'field' }, [
      ui.el('div', { class: 'label', text: t('nikudSampleLabel') }),
      preview(opts, colors)
    ]));
    container.appendChild(ui.el('p', { class: 'muted small', text: t('nikudNote') }));
  };
})(globalThis);
