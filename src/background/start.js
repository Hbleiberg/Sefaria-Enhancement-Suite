/* Last background file: every module's handlers are registered, so bring the browser's state in
   step with the settings (this runs each time the background script wakes). */
(function (g) {
  'use strict';
  g.SES.bg.start();
})(globalThis);
