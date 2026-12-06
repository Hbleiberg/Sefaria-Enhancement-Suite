/* SES's own style rules in the page: one <style data-ses="<id>"> per module, kept in <head>
   (outside the element React renders into) and removed when the module is switched off.
   If Sefaria ever ships a Content-Security-Policy that refuses inline styles, this is the one
   file to change (to scripting.insertCSS through the background script). */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  var ATTR = 'data-ses';

  function find(id) {
    return g.document.querySelector('style[' + ATTR + '="' + id + '"]');
  }

  SES.styles = {
    ATTR: ATTR,
    set: function (id, cssText) {
      var el = find(id);
      if (!el) {
        el = g.document.createElement('style');
        el.setAttribute(ATTR, id);
        (g.document.head || g.document.documentElement).appendChild(el);
      }
      if (el.textContent !== cssText) el.textContent = cssText;
      return el;
    },
    remove: function (id) {
      var el = find(id);
      if (el) el.remove();
    },
    /* Is this node one SES put in the page? The adapter ignores mutations on them. */
    isOurs: function (node) {
      return !!node && node.nodeType === 1 && node.hasAttribute(ATTR);
    }
  };
})(globalThis);
