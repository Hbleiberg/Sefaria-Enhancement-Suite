/* Where Sefaria's Hebrew text gets its font. Body text takes it from one custom property,
   defined on the element that carries data-active-module (the body). SES leaves that element
   alone and redefines the property on its children, so Sefaria's own value can always be read
   back from the element itself and used as the fallback list.
   Checked on the live site: docs/sefaria-adapter.md. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  var SCOPE = '[data-active-module]';
  var VAR = '--hebrew-serif-font-family';
  /* Used only until the page's own value can be read (before its stylesheets arrive). */
  var FALLBACK = '"Noto Color Emoji", "EnglishInHebrew Serif Font", "Cardo", "Taamey Frank", ' +
    '"adobe-garamond-pro", "Crimson Text", "Times New Roman", serif';
  var FAMILY_RE = /^SES [a-z0-9-]{1,40}$/;

  /* Sefaria's own list, cleaned, or '' when it cannot be read yet. */
  function read() {
    var el = g.document.querySelector(SCOPE);
    if (!el) return '';
    return SES.fontLib.cleanStack(g.getComputedStyle(el).getPropertyValue(VAR));
  }

  SES.sefariaFont = {
    FALLBACK: FALLBACK,
    read: read,
    /* Sefaria's own font for Latin text, for anything SES writes beside the Hebrew. */
    LATIN: 'var(--english-serif-font-family, Georgia, "Times New Roman", serif)',
    /* The style rule that puts one SES family in front of Sefaria's list. */
    rule: function (family) {
      if (!FAMILY_RE.test(family)) throw new Error('bad font family');
      return SCOPE + ' > * { ' + VAR + ': "' + family + '", ' + (read() || FALLBACK) + '; }';
    }
  };
})(globalThis);
