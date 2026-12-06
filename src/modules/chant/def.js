/* Chant-along: declaration. docs/modules/chant.md. */
(function (g) {
  'use strict';
  var SES = g.SES;
  /* Recording sources a flagged build adds (src/core/flags.js); none in a default build. */
  var extra = ((SES.flags && SES.flags.chantProviders) || []).map(function (p) { return p.id; });
  SES.defs.register({
    id: 'chant',
    section: 'listen',
    name: 'modChantName',
    description: 'modChantDesc',
    defaultOn: false,
    requires: ['highlights', 'audio'],
    options: {
      look: { type: 'enum', values: ['highlight', 'underline', 'color'], default: 'highlight', valueRequires: { underline: 'highlightUnderline' } },
      loopPause: { type: 'enum', values: ['none', 'half', 'one', 'two'], default: 'none' },
      /* Shown only when there is more than one source to choose from. */
      source: { type: 'enum', values: ['pockettorah'].concat(extra), default: 'pockettorah', hidden: !extra.length },
      /* Drawn by the module's own options code. */
      speed: { type: 'custom', default: 1, clean: SES.chant.clampSpeed },
      follow: { type: 'bool', default: true },
      cont: { type: 'bool', default: true }
    }
  });
})(globalThis);
