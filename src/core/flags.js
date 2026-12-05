/* Build flags. A default build ships this file as it is: nothing is switched on. A flagged
   build (docs/release.md) replaces it with the file from flags/<name>/, and that is the only
   way a flagged part can be reached.
     chantProviders  extra recording sources for chant-along: [{ id, file }] */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  SES.flags = { chantProviders: [] };
})(globalThis);
