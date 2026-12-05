/* Content script entry: read the settings, start the modules that are on, follow changes.
   With every module off this does one storage read and nothing else. */
(function (g) {
  'use strict';
  var SES = g.SES;
  if (!SES || SES.booted) return;
  SES.booted = true;

  SES.settings.load().then(function (settings) {
    SES.runtime.apply(settings);
    SES.settings.onChange(function (next) {
      if (!SES.alive()) { SES.runtime.shutdown(); return; }
      SES.runtime.apply(next);
    });
  }).catch(function (e) {
    SES.warn('could not read settings; nothing was changed on this page:', e);
  });
})(globalThis);
