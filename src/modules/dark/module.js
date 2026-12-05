/* Dark mode: the content side. The look is all in dark.css, gated on html[data-ses-dark];
   this file only decides whether the attribute is there. docs/modules/dark.md. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome, doc = g.document;
  var ATTR = 'data-ses-dark';
  var QUERY = '(prefers-color-scheme: dark)';

  var media = null;        // the MediaQueryList being followed in 'os' mode
  var onMedia = null;
  var askedForCss = false;

  function setDark(on) {
    var root = doc.documentElement;
    var had = root.hasAttribute(ATTR);
    if (on && !had) root.setAttribute(ATTR, '');
    if (!on && had) root.removeAttribute(ATTR);
    if (on !== had) SES.bus.emit('theme', { dark: on });
  }

  function send(type) {
    try {
      chrome.runtime.sendMessage({ type: type }, function () { void chrome.runtime.lastError; });
    } catch (e) { /* the extension was reloaded under this page */ }
  }

  /* dark.css is attached before first paint by the script pair the background registers. A tab
     that was already open when dark mode was switched on has not got it: ask for it once. */
  function ensureCss() {
    var mark = g.getComputedStyle(doc.documentElement).getPropertyValue('--ses-dark-css').trim();
    if (mark === '1' || askedForCss) return;
    askedForCss = true;
    send('ses:dark-css');
  }

  function unfollow() {
    if (media && onMedia) media.removeEventListener('change', onMedia);
    media = null;
    onMedia = null;
  }

  function apply(ctx) {
    unfollow();
    if (ctx.opts.mode === 'os') {
      media = g.matchMedia(QUERY);
      onMedia = ctx.guard(function () { setDark(media.matches); });
      media.addEventListener('change', onMedia);
      setDark(media.matches);
    } else {
      setDark(true);
    }
    ensureCss();
  }

  SES.registry.implement('dark', {
    init: apply,
    update: function (opts, ctx) { apply(ctx); },
    teardown: function () {
      unfollow();
      setDark(false);
      if (askedForCss) send('ses:dark-css-remove');
      askedForCss = false;
    },
    /* Dark mode is off but the early script ran (the page loaded in the moment between the
       switch and the background taking the script away): take the attribute off again. */
    cleanup: function () { setDark(false); }
  });
})(globalThis);
