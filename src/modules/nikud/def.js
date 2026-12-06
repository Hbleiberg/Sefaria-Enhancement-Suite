/* Vowel colors: declaration. docs/modules/nikud.md. */
(function (g) {
  'use strict';
  g.SES.defs.register({
    id: 'nikud',
    section: 'read',
    name: 'modNikudName',
    description: 'modNikudDesc',
    defaultOn: false,
    requires: ['highlights'],
    quick: 'look',
    options: {
      look: { type: 'enum', values: ['letter', 'highlight', 'underline'], default: 'letter', valueRequires: { underline: 'highlightUnderline' } },
      /* Drawn by the module's own options code: changing it also clears the color overrides. */
      scheme: { type: 'enum', values: ['default', 'classroom'], default: 'default', hidden: true },
      colors: { type: 'colorMap', keys: g.SES.nikud.KEYS }
    }
  });
})(globalThis);
