/* Copy or print verses: declaration. Its settings are what a copy or a print holds; they are
   drawn by the module's own options code (in the Share tab, on the options page and on the
   copy-or-print page), so every choice is hidden from the generic rows. docs/modules/verses.md. */
(function (g) {
  'use strict';
  function bool(d) { return { type: 'bool', default: d }; }
  function choice(values, d) { return { type: 'enum', values: values, default: d, hidden: true }; }
  g.SES.defs.register({
    id: 'verses',
    section: 'share',
    name: 'modVersesName',
    description: 'modVersesDesc',
    defaultOn: false,
    requires: [],
    options: {
      vowels: bool(true),
      trope: bool(true),
      translation: bool(true),
      translit: bool(false),
      vowelColors: bool(false),
      tropeColors: bool(false),
      heading: bool(true),
      source: bool(true),
      geniza: bool(true),
      numbers: choice(['digits', 'hebrew', 'off'], 'digits'),
      layout: choice(['verse', 'side', 'grouped'], 'verse'),
      blank: choice(['0', '1', '2', '3'], '0'),
      size: choice(['medium', 'large', 'xlarge'], 'large')
    }
  });
})(globalThis);
