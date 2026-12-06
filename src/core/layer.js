/* SES's own layer in the page: where a module draws controls. One element per module,
   <div data-ses="<id>">, appended to <html> (outside the element Sefaria's app renders into),
   holding a shadow root so that Sefaria's styles and SES's never meet. Nothing is ever placed
   inside Sefaria's markup. A module mounts its layer when it has something to show and unmounts
   it on teardown; the adapter ignores these elements (SES.styles.isOurs). */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  var hosts = {};

  SES.layer = {
    /* Returns { host, root }. cssText is the layer's own stylesheet. */
    mount: function (id, cssText) {
      if (hosts[id]) return hosts[id];
      var doc = g.document;
      var host = doc.createElement('div');
      host.setAttribute(SES.styles.ATTR, id);
      var root = host.attachShadow({ mode: 'open' });
      var style = doc.createElement('style');
      style.textContent = ':host { all: initial; }\n' + (cssText || '');
      root.appendChild(style);
      doc.documentElement.appendChild(host);
      hosts[id] = { host: host, root: root };
      return hosts[id];
    },
    unmount: function (id) {
      var layer = hosts[id];
      if (!layer) return;
      delete hosts[id];
      layer.host.remove();
    },
    get: function (id) { return hosts[id] || null; },
    /* Is the page showing something other than `within` at a point? SES's own elements are
       looked through. A control SES places beside something of Sefaria's hides when this says
       yes (a pop-up or a menu of Sefaria's lies over the spot). */
    covered: function (x, y, within) {
      if (!within) return false;
      var list = g.document.elementsFromPoint(x, y);
      for (var i = 0; i < list.length; i++) {
        if (SES.styles.isOurs(list[i])) continue;
        return !within.contains(list[i]);
      }
      return false;
    }
  };
})(globalThis);
