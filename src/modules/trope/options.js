/* Trope colors: its settings controls (src/ui/ui-common.js says what env is). The key of the
   seven families, a color for each and a reset that asks first; on the options page also a
   sample verse drawn with the current settings. In a tab the colors are folded under "Change
   colors", and the key shows in their place. */
(function (g) {
  'use strict';
  var SES = g.SES, doc = g.document;
  var ui = SES.ui, t = SES.i18n.t, trope = SES.trope;
  /* Genesis 1:1 and 1:3 ('Miqra according to the Masorah'). */
  var SAMPLE = 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃ וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי־אֽוֹר׃';
  var TUTOR = 'https://ivritsuite.com/trope_tutor.html';
  var confirming = false;
  var unfolded = false;     // "Change colors" is open (a tab folds the colors away)

  /* This page is SES's own, so the sample is built from spans; in Sefaria's pages the same
     words are painted with highlight ranges instead. */
  function preview(opts, colors) {
    var line = ui.el('p', { class: 'nsample', lang: 'he', dir: 'rtl' });
    var at = 0;
    trope.words(SAMPLE).forEach(function (w) {
      if (w.start > at) line.appendChild(doc.createTextNode(SAMPLE.slice(at, w.start)));
      var span = ui.el('span', { text: SAMPLE.slice(w.start, w.end) });
      var hex = colors[w.key];
      if (opts.look === 'underline') {
        span.style.textDecoration = 'underline 4px ' + hex;
        span.style.textUnderlineOffset = '0.68em';
        span.style.textDecorationSkipInk = 'none';
      } else span.style.backgroundColor = hex + '59';
      line.appendChild(span);
      at = w.end;
    });
    if (at < SAMPLE.length) line.appendChild(doc.createTextNode(SAMPLE.slice(at)));
    return line;
  }

  /* The seven families with their colors, read-only: what each color on the page means. */
  function key(colors) {
    var list = ui.el('ul', { class: 'tkey', 'aria-label': t('tropeKeyLabel') });
    trope.KEYS.forEach(function (k) {
      var swatch = ui.el('span', { class: 'tswatch', 'aria-hidden': 'true' });
      swatch.style.backgroundColor = colors[k];
      list.appendChild(ui.el('li', {}, [
        swatch,
        ui.el('span', { class: 'tglyph', lang: 'he', dir: 'rtl', 'aria-hidden': 'true', text: trope.EXAMPLE[k] }),
        ui.el('span', { text: t('tropeName_' + k) })
      ]));
    });
    return list;
  }

  function learn() {
    return ui.el('a', { href: TUTOR, target: '_blank', rel: 'noopener', class: 'small', text: t('tropeLearn'), 'data-key': 'trope.learn' });
  }

  SES.optionsUI.trope = function (container, opts, save, def, env) {
    var colors = trope.colors(env.dark(), opts.colors);
    var find = function (k) { return env.root.querySelector('[data-key="' + k + '"]'); };

    if (!env.full) {
      if (!unfolded || !env.dialogs) {
        container.appendChild(ui.el('div', { class: 'field' }, [ui.el('div', { class: 'label', text: t('tropeKeyLabel') }), key(colors)]));
      }
      /* In a tab the colors are one press away. Where a color window would close the host,
         the press opens the options page instead. */
      var fold = ui.el('button', {
        type: 'button', class: 'btn fold', text: t('tropeChangeColors'), 'data-key': 'trope.colors'
      });
      if (env.dialogs) fold.setAttribute('aria-expanded', unfolded ? 'true' : 'false');
      else fold.setAttribute('title', t('uiOpensOptions'));
      ui.on(fold, 'click', function () {
        if (!env.dialogs) { env.openOptions('mod-trope'); return; }
        unfolded = !unfolded;
        confirming = false;
        env.redraw();
      });
      container.appendChild(ui.el('div', { class: 'row' }, [fold, learn()]));
      if (!env.dialogs || !unfolded) return;
    }

    /* One color per family, in the order a verse is taught. */
    var grid = ui.el('div', { class: 'ngrid', role: 'group', 'aria-label': t('tropeColorsLabel') });
    trope.KEYS.forEach(function (k) {
      var name = t('tropeName_' + k);
      var input = ui.el('input', {
        type: 'color', value: colors[k], 'aria-label': t('tropeColorFor', [name]), 'data-key': 'opt.trope.color:' + k
      });
      ui.on(input, 'change', function () {
        var next = Object.assign({}, opts.colors);
        next[k] = input.value;
        save({ colors: next });
      });
      grid.appendChild(ui.el('label', { class: 'nitem' }, [
        input,
        ui.el('span', { class: 'nglyph', lang: 'he', dir: 'rtl', text: trope.EXAMPLE[k] }),
        ui.el('span', { class: 'nname', text: name })
      ]));
    });
    container.appendChild(ui.el('div', { class: 'field' }, [ui.el('div', { class: 'label', text: t('tropeColorsLabel') }), grid]));

    /* Reset asks first, in the page. */
    var row = ui.el('div', { class: 'row' });
    var changed = Object.keys(opts.colors).length > 0;
    if (confirming && changed) {
      var yes = ui.el('button', { type: 'button', class: 'btn danger', text: t('tropeResetYes'), 'data-key': 'trope.reset.yes' });
      var no = ui.el('button', { type: 'button', class: 'btn', text: t('tropeResetNo'), 'data-key': 'trope.reset' });
      ui.on(yes, 'click', function () {
        confirming = false;
        Promise.resolve(save({ colors: {} })).then(function () { return env.redraw(); }).then(function () {
          var again = find('trope.reset');
          if (again) again.focus();
        });
      });
      ui.on(no, 'click', function () { confirming = false; env.redraw(); });
      row.appendChild(ui.el('span', { class: 'small', text: t('tropeResetAsk') }));
      row.appendChild(yes);
      row.appendChild(no);
    } else {
      confirming = false;
      var reset = ui.el('button', { type: 'button', class: 'btn', text: t('tropeReset'), 'data-key': 'trope.reset' });
      if (!changed) reset.setAttribute('aria-disabled', 'true');
      ui.on(reset, 'click', function () {
        if (!changed) return;
        confirming = true;
        env.redraw().then(function () {
          var y = find('trope.reset.yes');
          if (y) y.focus();
        });
      });
      row.appendChild(reset);
    }
    container.appendChild(row);
    if (!env.full) return;

    container.appendChild(ui.el('div', { class: 'field' }, [
      ui.el('div', { class: 'label', text: t('tropeSampleLabel') }),
      preview(opts, colors)
    ]));
    container.appendChild(ui.el('p', { class: 'muted small', text: t('tropeNote') }));
    container.appendChild(ui.el('p', {}, [learn()]));
  };
})(globalThis);
