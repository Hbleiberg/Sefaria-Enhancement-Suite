/* Build flags for a package built with --with-totaltorah. In that package only, this file
   takes the place of src/core/flags.js (flags/totaltorah/README.md). */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  SES.flags = { chantProviders: [{ id: 'totaltorah', file: 'src/modules/chant/provider-totaltorah.js' }] };
})(globalThis);
