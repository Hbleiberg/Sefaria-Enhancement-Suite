/* Color helpers. Every color that reaches a style rule passes isHex6 first. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  var HEX6 = /^#[0-9a-f]{6}$/i;

  SES.color = {
    /* Six hex digits only. Three-digit and eight-digit forms are refused so that an alpha
       suffix can always be appended. */
    isHex6: function (s) { return typeof s === 'string' && HEX6.test(s); },

    /* '#rrggbb' + two hex digits of alpha. */
    withAlpha: function (hex, alpha2) { return hex + alpha2; },

    /* Keep only the allowed keys whose value is a six-digit hex color, lower-cased. */
    cleanMap: function (raw, allowedKeys) {
      var out = {};
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
      allowedKeys.forEach(function (k) {
        var v = Object.prototype.hasOwnProperty.call(raw, k) ? raw[k] : undefined;
        if (SES.color.isHex6(v)) out[k] = v.toLowerCase();
      });
      return out;
    }
  };
})(globalThis);
