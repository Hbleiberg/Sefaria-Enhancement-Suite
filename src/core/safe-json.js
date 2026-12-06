/* Parsing for anything SES did not write itself: an imported settings file, a stored value.
   Drops __proto__ / constructor / prototype at every depth, and never throws. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  /* Compared one by one: a lookup table would not work, because '__proto__' written as a key
     of an object literal sets that object's prototype instead of adding a key. */
  function bad(key) { return key === '__proto__' || key === 'constructor' || key === 'prototype'; }

  SES.safeParse = function (text) {
    if (typeof text !== 'string') return undefined;
    try {
      return JSON.parse(text, function (key, value) {
        return bad(key) ? undefined : value;
      });
    } catch (e) {
      return undefined;
    }
  };

  /* True for a plain {} object (not null, not an array). */
  SES.isPlainObject = function (v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  };
})(globalThis);
