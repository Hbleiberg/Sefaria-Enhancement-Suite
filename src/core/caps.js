/* Capabilities: what this browser can draw, found by asking the browser, never by its name.
   A module or an option names the capabilities it needs; where one is missing, the module or
   the option is hidden in settings and is not started. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  function has(test) { try { return !!test(); } catch (e) { return false; } }

  var highlights = has(function () {
    return typeof g.CSS !== 'undefined' && g.CSS.highlights &&
      typeof g.Highlight === 'function' && typeof g.StaticRange === 'function' &&
      g.CSS.supports('selector(::highlight(ses-probe))');
  });

  /* Does a property take effect inside ::highlight()? Asked through getComputedStyle on the
     pseudo-element; a browser that cannot answer is given the benefit of the doubt, because the
     manifest's minimum versions already guarantee all three looks. */
  function highlightDraws(declaration, read) {
    if (!highlights || typeof g.document === 'undefined' || !g.document.documentElement) return highlights;
    var doc = g.document;
    var style = doc.createElement('style');
    var probe = doc.createElement('span');
    try {
      style.textContent = '.ses-cap-probe::highlight(ses-cap-probe){' + declaration + '}';
      probe.className = 'ses-cap-probe';
      probe.style.cssText = 'position:absolute;inline-size:0;block-size:0;overflow:hidden';
      (doc.head || doc.documentElement).appendChild(style);
      doc.documentElement.appendChild(probe);
      var cs = g.getComputedStyle(probe, '::highlight(ses-cap-probe)');
      var value = cs ? read(cs) : '';
      if (!value) return true;
      return value !== 'none';
    } catch (e) {
      return true;
    } finally {
      style.remove();
      probe.remove();
    }
  }

  var cache = {};
  SES.caps = {
    highlights: highlights,
    audio: has(function () { return typeof g.Audio === 'function'; }),
    fontFace: has(function () { return typeof g.FontFace === 'function' && g.document && g.document.fonts; }),
    /* Evaluated on first use: they need a document element. */
    get highlightUnderline() {
      if (!('u' in cache)) {
        cache.u = highlightDraws('text-decoration:underline', function (cs) { return cs.textDecorationLine; });
      }
      return cache.u;
    },
    has: function (name) { return !!SES.caps[name]; },
    hasAll: function (names) {
      return (names || []).every(function (n) { return SES.caps.has(n); });
    }
  };
})(globalThis);
