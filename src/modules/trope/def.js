/* Trope colors: declaration. docs/modules/trope.md. */
(function (g) {
  'use strict';
  g.SES.defs.register({
    id: 'trope',
    section: 'read',
    name: 'modTropeName',
    description: 'modTropeDesc',
    defaultOn: false,
    requires: ['highlights'],
    quick: 'look',
    options: {
      look: { type: 'enum', values: ['highlight', 'underline'], default: 'highlight', valueRequires: { underline: 'highlightUnderline' } },
      colors: { type: 'colorMap', keys: g.SES.trope.KEYS }
    }
  });
})(globalThis);
