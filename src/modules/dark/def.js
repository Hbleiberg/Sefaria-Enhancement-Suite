/* Dark mode: declaration. The popup shows this module as three choices (Off, On, Follow my
   device) because of `quick`. How it works: docs/modules/dark.md. */
(function (g) {
  'use strict';
  g.SES.defs.register({
    id: 'dark',
    section: 'look',
    name: 'modDarkName',
    description: 'modDarkDesc',
    defaultOn: false,
    quick: 'mode',
    options: {
      /* on: always dark.  os: dark while the device asks for a dark color scheme. */
      mode: { type: 'enum', values: ['on', 'os'], default: 'on' }
    }
  });
})(globalThis);
