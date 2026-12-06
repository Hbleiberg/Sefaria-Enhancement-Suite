/* Strings come from _locales through the extension i18n API, which follows the browser's
   language. Static markup carries data-i18n (text), data-i18n-title, data-i18n-aria-label and
   data-i18n-placeholder; apply() fills them and sets the page's lang and dir. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  function t(key, subs) {
    var msg = '';
    try { msg = g.chrome.i18n.getMessage(key, subs); } catch (e) { msg = ''; }
    return msg || key;
  }

  var ATTRS = [
    ['data-i18n-title', 'title'],
    ['data-i18n-aria-label', 'aria-label'],
    ['data-i18n-placeholder', 'placeholder']
  ];

  function apply(root) {
    var scope = root || g.document;
    scope.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    ATTRS.forEach(function (pair) {
      scope.querySelectorAll('[' + pair[0] + ']').forEach(function (el) {
        el.setAttribute(pair[1], t(el.getAttribute(pair[0])));
      });
    });
    if (!root) {
      var html = g.document.documentElement;
      html.setAttribute('dir', t('@@bidi_dir') === 'rtl' ? 'rtl' : 'ltr');
      html.setAttribute('lang', (t('@@ui_locale') || 'en').replace('_', '-'));
    }
  }

  SES.i18n = { t: t, apply: apply };
})(globalThis);
