/* Module declarations. A module's def.js calls SES.defs.register() with its id, the message keys
   of its name and description, its default state and its options. Declarations are plain data:
   the popup, the options page and the background script load them without the module's code.

   `section` names the tab of the popup the module is listed under: 'look', 'read', 'listen', 'share'
   or 'more' (src/ui/quick-panel.js).

   Option types:
     { type: 'enum',     values: [...], default: v }
     { type: 'bool',     default: false }
     { type: 'colorMap', keys: [...] }                 key -> '#rrggbb', unknown keys dropped
     { type: 'custom',   default: v, clean: fn(raw) }  clean returns a valid value or undefined
*/
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  SES.defs = {
    list: [],
    byId: {},
    register: function (def) {
      if (!def || typeof def.id !== 'string' || SES.defs.byId[def.id]) {
        throw new Error('SES: bad or duplicate module declaration');
      }
      def.options = def.options || {};
      def.requires = def.requires || [];
      SES.defs.list.push(def);
      SES.defs.byId[def.id] = def;
    }
  };
})(globalThis);
