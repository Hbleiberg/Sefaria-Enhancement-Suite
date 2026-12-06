/* Transliteration: declaration. docs/modules/translit.md. */
(function (g) {
  'use strict';
  g.SES.defs.register({
    id: 'translit',
    section: 'read',
    name: 'modTranslitName',
    description: 'modTranslitDesc',
    defaultOn: false,
    requires: [],
    /* The popup shows the switch and, under it, the list of styles. */
    pick: 'style',
    options: {
      style: { type: 'enum', values: g.SES.translit.STYLES, default: 'modernIsraeli' },
      size: { type: 'enum', values: ['small', 'medium', 'large'], default: 'medium' },
      name: { type: 'enum', values: g.SES.translit.NAMES, default: 'adonai' }
    }
  });
})(globalThis);
