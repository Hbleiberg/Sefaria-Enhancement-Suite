/* The extension's logo as shapes, for drawing it inside Sefaria's page: nothing in the package
   is web-accessible, so the page cannot be handed the icon file. The shapes are those of
   icons/ses-icon-small.svg, and a unit test fails when the two differ. Pure. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  var NS = 'http://www.w3.org/2000/svg';

  var VIEW = '0 0 128 128';
  var SHAPES = [
    ['rect', { width: '128', height: '128', rx: '28', fill: '#1a2744' }],
    ['path', { d: 'M16 38 Q36 31 58 38 V98 Q36 91 16 98 Z', fill: '#fdf8ef' }],
    ['path', { d: 'M62 38 Q84 31 102 38 V98 Q84 91 62 98 Z', fill: '#c9922a' }],
    ['circle', { cx: '102', cy: '68', r: '10', fill: '#c9922a' }]
  ];

  SES.logo = {
    VIEW: VIEW,
    SHAPES: SHAPES,
    /* A new <svg> of the logo. It is decoration: the control it sits in carries the name. */
    svg: function (doc) {
      var svg = doc.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', VIEW);
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      SHAPES.forEach(function (shape) {
        var node = doc.createElementNS(NS, shape[0]);
        Object.keys(shape[1]).forEach(function (k) { node.setAttribute(k, shape[1][k]); });
        svg.appendChild(node);
      });
      return svg;
    }
  };
})(globalThis);
