/* The settings button on Sefaria's page: declaration. The one module that starts switched on.
   docs/modules/menu.md. */
(function (g) {
  'use strict';
  g.SES.defs.register({
    id: 'menu',
    section: 'more',
    name: 'modMenuName',
    description: 'modMenuDesc',
    defaultOn: true,
    requires: [],
    options: {
      /* The note that points at the button the first time it is shown. It is switched off for
         good when the note is dismissed or the button is first pressed; no control shows it. */
      intro: { type: 'bool', default: true }
    }
  });
})(globalThis);
