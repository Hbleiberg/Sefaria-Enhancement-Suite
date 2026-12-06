/* Hebrew font switcher: declaration. The font list is data, so the popup, the options page and
   the background script can read it without the module's code. docs/modules/fonts.md. */
(function (g) {
  'use strict';

  /* marks: 'all' = vowels and cantillation marks, 'vowels' = vowels only.
     weight: the range of a variable font, so bold text uses the font's own bold. */
  var FONTS = [
    { id: 'frank-ruhl-libre', name: 'Frank Ruhl Libre', file: 'FrankRuhlLibre-Regular.ttf', group: 'print', marks: 'vowels', weight: '300 900' },
    { id: 'david-libre', name: 'David Libre', file: 'DavidLibre-Regular.ttf', group: 'print', marks: 'vowels' },
    { id: 'noto-serif-hebrew', name: 'Noto Serif Hebrew', file: 'NotoSerifHebrew-Variable.ttf', group: 'print', marks: 'all', weight: '100 900' },
    { id: 'noto-sans-hebrew', name: 'Noto Sans Hebrew', file: 'NotoSansHebrew-Variable.ttf', group: 'print', marks: 'all', weight: '100 900' },
    { id: 'alef', name: 'Alef', file: 'Alef-Regular.ttf', group: 'print', marks: 'vowels' },
    { id: 'ezra-sil', name: 'Ezra SIL', file: 'EzraSIL-SR.woff2', group: 'print', marks: 'all' },
    { id: 'shlomo', name: 'Shlomo', file: 'Shlomo.woff2', group: 'print', marks: 'all' },
    { id: 'dyslexia-hebrew', name: 'Dyslexia Hebrew', file: 'DyslexiaHebrew.woff2', group: 'print', marks: 'all' },
    { id: 'shlomo-semistam', name: 'Shlomo SemiStam', file: 'ShlomoSemiStam.woff2', group: 'torah', marks: 'all' },
    { id: 'shlomo-stam', name: 'Shlomo Stam', file: 'ShlomoStam.woff2', group: 'torah', marks: 'all' },
    { id: 'keter-aram-tsova', name: 'Keter Aram Tsova', file: 'KeterAramTsova.woff2', group: 'torah', marks: 'all' },
    { id: 'shofar', name: 'Shofar', file: 'Shofar.woff2', group: 'torah', marks: 'all' },
    { id: 'noto-rashi-hebrew', name: 'Noto Rashi Hebrew', file: 'NotoRashiHebrew-Variable.ttf', group: 'cursive', marks: 'all', weight: '100 900' },
    { id: 'solitreo', name: 'Solitreo', file: 'Solitreo-Regular.ttf', group: 'cursive', marks: 'vowels' },
    { id: 'gveret-levin', name: 'Gveret Levin', file: 'GveretLevin-Regular.ttf', group: 'cursive', marks: 'vowels' },
    { id: 'playpen-sans-hebrew', name: 'Playpen Sans Hebrew', file: 'PlaypenSansHebrew-Variable.ttf', group: 'cursive', marks: 'vowels', weight: '100 800' },
    { id: 'shmulik-clm', name: 'Shmulik CLM', file: 'ShmulikCLM.woff2', group: 'cursive', marks: 'all' }
  ];
  var byId = {};
  FONTS.forEach(function (f) { byId[f.id] = f; });

  var USER_RE = /^user:[a-z0-9]{6,16}$/;

  g.SES.defs.register({
    id: 'fonts',
    section: 'look',
    name: 'modFontsName',
    description: 'modFontsDesc',
    defaultOn: false,
    requires: ['fontFace'],
    pick: 'font',                 // the popup offers this option as a list
    fonts: FONTS,
    fontById: byId,
    groups: [
      { id: 'print', label: 'fontsGroupPrint' },
      { id: 'torah', label: 'fontsGroupTorah' },
      { id: 'cursive', label: 'fontsGroupCursive' }
    ],
    SEFARIA: 'sefaria',           // the value that means "leave Sefaria's own font"
    options: {
      /* 'sefaria', a bundled font's id, or 'user:<id>' for an uploaded one. */
      font: {
        type: 'custom',
        default: 'ezra-sil',
        clean: function (raw) {
          if (typeof raw !== 'string') return undefined;
          if (raw === 'sefaria' || Object.prototype.hasOwnProperty.call(byId, raw) || USER_RE.test(raw)) return raw;
          return undefined;
        }
      }
    }
  });
})(globalThis);
