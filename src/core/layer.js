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
    get: function (id) { return hosts[id] || null; }
  };
})(globalThis);
