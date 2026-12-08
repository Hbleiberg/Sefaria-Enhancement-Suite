/* Trope colors: its settings controls (src/ui/ui-common.js says what env is). Colored by
   phrase: the key of the seven families, a color for each and a reset that asks first. Colored
   by mark: the twenty-six marks under their families' headings, each with a box that leaves it
   uncolored and a color, "Color all", "Color none" and the same reset. On the options page
   also a sample verse drawn with the current settings. In a tab the colors (or the marks) are
   folded away behind one button. Marks and phrases are named in the tradition chosen under
   "Trope names". */
(function (g) {
  'use strict';
  var SES = g.SES, doc = g.document;
  var ui = SES.ui, t = SES.i18n.t, trope = SES.trope;
  /* Genesis 1:1 and 1:3 ('Miqra according to the Masorah'). */
  var SAMPLE = 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃ וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי־אֽוֹר׃';
  var TUTOR = 'https://ivritsuite.com/trope_tutor.html';
  var confirming = false;
  var unfolded = false;     // the colors (by phrase) or the marks (by mark) are open in a tab

  /* This page is SES's own, so the sample is built from spans; in Sefaria's pages the same
     words are painted with highlight ranges instead. colorOf(word) is a color or null. */
  function preview(opts, colorOf) {
    var line = ui.el('p', { class: 'nsample', lang: 'he', dir: 'rtl' });
    var at = 0;
    trope.words(SAMPLE).forEach(function (w) {
      var hex = colorOf(w);
      if (!hex) return;
      if (w.start > at) line.appendChild(doc.createTextNode(SAMPLE.slice(at, w.start)));
      var span = ui.el('span', { text: SAMPLE.slice(w.start, w.end) });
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
  function key(colors, name) {
    var list = ui.el('ul', { class: 'tkey', 'aria-label': t('tropeKeyLabel') });
    trope.KEYS.forEach(function (k) {
      var swatch = ui.el('span', { class: 'tswatch', 'aria-hidden': 'true' });
      swatch.style.backgroundColor = colors[k];
      list.appendChild(ui.el('li', {}, [
        swatch,
        ui.el('span', { class: 'tglyph', lang: 'he', dir: 'rtl', 'aria-hidden': 'true', text: trope.EXAMPLE[k] }),
        ui.el('span', { text: name.family(k) })
      ]));
    });
    return list;
  }

  /* The name of a family or a mark in the chosen tradition. */
  function namer(opts) {
    var seph = opts.names === 'sephardi';
    return {
      family: function (k) { return t((seph ? 'tropeNameSeph_' : 'tropeName_') + k); },
      mark: function (k) { return t((seph ? 'tropeMarkSeph_' : 'tropeMark_') + k); }
    };
  }

  function learn() {
    return ui.el('a', { href: TUTOR, target: '_blank', rel: 'noopener', class: 'small', text: t('tropeLearn'), 'data-key': 'trope.learn' });
  }

  /* The fold of a tab. Where a color window would close the host, the colors' fold opens the
     options page instead; the marks' fold always opens in place (a box needs no window). */
  function foldButton(env, text, dataKey, inPlace) {
    var fold = ui.el('button', { type: 'button', class: 'btn fold', text: text, 'data-key': dataKey });
    if (inPlace) fold.setAttribute('aria-expanded', unfolded ? 'true' : 'false');
    else fold.setAttribute('title', t('uiOpensOptions'));
    ui.on(fold, 'click', function () {
      if (!inPlace) { env.openOptions('mod-trope'); return; }
      unfolded = !unfolded;
      confirming = false;
      env.redraw();
    });
    return fold;
  }

  /* One color per family, in the order a verse is taught. */
  function familyPickers(opts, colors, save) {
    var names = namer(opts);
    var grid = ui.el('div', { class: 'ngrid', role: 'group', 'aria-label': t('tropeColorsLabel') });
    trope.KEYS.forEach(function (k) {
      var name = names.family(k);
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
    return ui.el('div', { class: 'field' }, [ui.el('div', { class: 'label', text: t('tropeColorsLabel') }), grid]);
  }

  /* The twenty-six marks under their families' headings. A box leaves a mark uncolored; a
     color picked for an unchecked mark checks it. What is stored is read from the boxes, so two
     quick presses before a redraw both count. Where a color window would close the host, a
     swatch stands in for the picker. */
  function markList(opts, colors, save, env) {
    var names = namer(opts);
    var boxes = {};
    var off = function () { return trope.MARK_KEYS.filter(function (k) { return !boxes[k].checked; }); };
    var list = ui.el('div', { class: 'tmarks', role: 'group', 'aria-label': t('tropeMarksLabel') });
    trope.KEYS.forEach(function (fam) {
      var title = names.family(fam);
      var group = ui.el('div', { class: 'tgroup', role: 'group', 'aria-label': title }, [
        ui.el('div', { class: 'tghead', 'aria-hidden': 'true', text: title })
      ]);
      trope.MARK_KEYS.forEach(function (k) {
        if (trope.MARK_GROUP[k] !== fam) return;
        var name = names.mark(k);
        var box = ui.el('input', { type: 'checkbox', 'data-key': 'opt.trope.mark:' + k });
        box.checked = opts.marksOff.indexOf(k) === -1;
        boxes[k] = box;
        ui.on(box, 'change', function () { save({ marksOff: off() }); });
        var color;
        if (env.dialogs) {
          color = ui.el('input', {
            type: 'color', value: colors[k], 'aria-label': t('tropeColorFor', [name]), 'data-key': 'opt.trope.mcolor:' + k
          });
          ui.on(color, 'change', function () {
            var next = Object.assign({}, opts.markColors);
            next[k] = color.value;
            box.checked = true;
            save({ markColors: next, marksOff: off() });
          });
        } else {
          color = ui.el('span', { class: 'tswatch', 'aria-hidden': 'true' });
          color.style.backgroundColor = colors[k];
        }
        group.appendChild(ui.el('div', { class: 'tmark' }, [
          ui.el('label', {}, [
            box,
            ui.el('span', { class: 'tglyph', lang: 'he', dir: 'rtl', 'aria-hidden': 'true', text: trope.MARK_EXAMPLE[k] }),
            ui.el('span', { class: 'tmname', text: name })
          ]),
          color
        ]));
      });
      list.appendChild(group);
    });
    return list;
  }

  /* "Color all" and "Color none". */
  function allNone(opts, save) {
    var count = trope.MARK_KEYS.length;
    var all = ui.el('button', { type: 'button', class: 'btn', text: t('tropeColorAll'), 'data-key': 'trope.all' });
    var none = ui.el('button', { type: 'button', class: 'btn', text: t('tropeColorNone'), 'data-key': 'trope.none' });
    if (!opts.marksOff.length) all.setAttribute('aria-disabled', 'true');
    if (opts.marksOff.length === count) none.setAttribute('aria-disabled', 'true');
    ui.on(all, 'click', function () { if (opts.marksOff.length) save({ marksOff: [] }); });
    ui.on(none, 'click', function () { if (opts.marksOff.length !== count) save({ marksOff: trope.MARK_KEYS.slice() }); });
    return [all, none];
  }

  /* Reset asks first, in the page. `field`: 'colors' or 'markColors'. */
  function resetControls(opts, save, env, field) {
    var find = function (k) { return env.root.querySelector('[data-key="' + k + '"]'); };
    var out = [];
    var changed = Object.keys(opts[field]).length > 0;
    if (confirming && changed) {
      var yes = ui.el('button', { type: 'button', class: 'btn danger', text: t('tropeResetYes'), 'data-key': 'trope.reset.yes' });
      var no = ui.el('button', { type: 'button', class: 'btn', text: t('tropeResetNo'), 'data-key': 'trope.reset' });
      ui.on(yes, 'click', function () {
        confirming = false;
        var patch = {};
        patch[field] = {};
        Promise.resolve(save(patch)).then(function () { return env.redraw(); }).then(function () {
          var again = find('trope.reset');
          if (again) again.focus();
        });
      });
      ui.on(no, 'click', function () { confirming = false; env.redraw(); });
      out.push(ui.el('span', { class: 'small', text: t('tropeResetAsk') }), yes, no);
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
      out.push(reset);
    }
    return out;
  }

  function byPhrase(container, opts, save, env) {
    var colors = trope.colors(env.dark(), opts.colors);
    if (!env.full) {
      if (!unfolded || !env.dialogs) {
        container.appendChild(ui.el('div', { class: 'field' }, [ui.el('div', { class: 'label', text: t('tropeKeyLabel') }), key(colors, namer(opts))]));
      }
      container.appendChild(ui.el('div', { class: 'row' }, [foldButton(env, t('tropeChangeColors'), 'trope.colors', env.dialogs), learn()]));
      if (!env.dialogs || !unfolded) return;
    }
    container.appendChild(familyPickers(opts, colors, save));
    container.appendChild(ui.el('div', { class: 'row' }, resetControls(opts, save, env, 'colors')));
    if (!env.full) return;
    container.appendChild(ui.el('div', { class: 'field' }, [
      ui.el('div', { class: 'label', text: t('tropeSampleLabel') }),
      preview(opts, function (w) { return colors[w.key]; })
    ]));
    container.appendChild(ui.el('p', { class: 'muted small', text: t('tropeNote') }));
    container.appendChild(ui.el('p', {}, [learn()]));
  }

  function byMark(container, opts, save, env) {
    var colors = trope.markColors(env.dark(), opts.markColors);
    var on = trope.MARK_KEYS.length - opts.marksOff.length;
    if (!env.full) {
      if (!unfolded) {
        container.appendChild(ui.el('p', {
          class: 'muted small', 'data-key': 'trope.count',
          text: t('tropeMarksCount', [String(on), String(trope.MARK_KEYS.length)])
        }));
      }
      container.appendChild(ui.el('div', { class: 'row' }, [foldButton(env, t('tropeChooseMarks'), 'trope.marks', true), learn()]));
      if (!unfolded) return;
    }
    container.appendChild(ui.el('div', { class: 'field' }, [
      ui.el('div', { class: 'label', text: t('tropeMarksLabel') }),
      markList(opts, colors, save, env)
    ]));
    var row = ui.el('div', { class: 'row' }, allNone(opts, save));
    /* The colors themselves only where a color window can open; elsewhere one press away. */
    if (env.dialogs) resetControls(opts, save, env, 'markColors').forEach(function (n) { row.appendChild(n); });
    else row.appendChild(foldButton(env, t('tropeChangeColors'), 'trope.colors', false));
    container.appendChild(row);
    if (!env.full) return;
    container.appendChild(ui.el('div', { class: 'field' }, [
      ui.el('div', { class: 'label', text: t('tropeSampleLabel') }),
      preview(opts, function (w) { return opts.marksOff.indexOf(w.mark) === -1 ? colors[w.mark] : null; })
    ]));
    container.appendChild(ui.el('p', { class: 'muted small', text: t('tropeMarksNote') }));
    container.appendChild(ui.el('p', {}, [learn()]));
  }

  SES.optionsUI.trope = function (container, opts, save, def, env) {
    if (trope.by(opts) === 'mark') byMark(container, opts, save, env);
    else byPhrase(container, opts, save, env);
  };
})(globalThis);
