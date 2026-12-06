/* Transliteration: the background side. The library is 180 KB, so it is not in the list of
   content scripts: a page gets it only when the module is on, by asking here. The file is put
   into the asking tab's own content-script world, beside SES's other scripts. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome;

  SES.bg.onMessage('ses:translit-lib', function (message, sender) {
    if (!sender.tab || typeof sender.tab.id !== 'number') throw new Error('not a tab');
    return chrome.scripting.executeScript({
      target: { tabId: sender.tab.id, frameIds: [sender.frameId || 0] },
      files: ['src/vendor/hebrew-transliteration.js']
    }).then(function () { return true; });
  });
})(globalThis);
