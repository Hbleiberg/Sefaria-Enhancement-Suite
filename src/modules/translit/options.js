/* Transliteration: its part of the options page. The three choices are drawn by the page
   itself; this adds a sample in the chosen style, size and name, and a note. */
(function (g) {
  'use strict';
  var SES = g.SES;
  var ui = SES.ui, t = SES.i18n.t;
  var SAMPLES = [
    'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃',
    'וַיֹּאמֶר יְהֹוָה אֶל־מֹשֶׁה לֵּאמֹר׃'
  ];
  var SIZES = { small: 0.55, medium: 0.66, large: 0.8 };
  var engine = null, broken = false;

  function line(text, opts) {
    if (!engine && !broken) {
      try { engine = SES.translit.engine(SES.vendor && SES.vendor.hebrewTransliteration); }
      catch (e) { broken = true; SES.warn('the transliteration sample could not be drawn:', e); }
    }
    if (!engine) return '';
    return SES.translit.pieces(SES.translit.prepare(text, opts.name)).map(function (p) {
      return engine.piece(p, opts.style);
    }).filter(Boolean).join(' ');
  }

  SES.optionsUI.translit = function (container, opts) {
    var box = ui.el('div', { class: 'tsample' });
    SAMPLES.forEach(function (text) {
      var latin = ui.el('p', { class: 'tlatin', lang: 'he-Latn', dir: 'ltr', text: line(text, opts) });
      latin.style.fontSize = (SIZES[opts.size] || SIZES.medium) + 'em';
      box.appendChild(ui.el('div', {}, [ui.el('p', { class: 'thebrew', lang: 'he', dir: 'rtl', text: text }), latin]));
    });
    container.appendChild(ui.el('div', { class: 'field' }, [
      ui.el('div', { class: 'label', text: t('translitSampleLabel') }),
      box
    ]));
    container.appendChild(ui.el('p', { class: 'note', text: t('translitNote') }));
  };
})(globalThis);
