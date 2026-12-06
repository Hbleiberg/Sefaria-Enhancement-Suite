/* Chrome and Edge service worker entry. Firefox loads the same files, in the same order, from
   background.scripts in manifest/firefox.json; scripts/build.mjs fails if the two lists differ. */
importScripts(
  '../core/ns.js',
  '../core/flags.js',
  '../core/safe-json.js',
  '../lib/color.js',
  '../lib/bytes.js',
  '../lib/nikud.js',
  '../lib/hebrew.js',
  '../lib/translit.js',
  '../lib/chant.js',
  '../core/defs.js',
  '../core/settings.js',
  'background.js',
  '../modules/dark/def.js',
  '../modules/dark/background.js',
  '../modules/fonts/def.js',
  '../modules/fonts/background.js',
  '../modules/nikud/def.js',
  '../modules/translit/def.js',
  '../modules/translit/background.js',
  '../modules/chant/def.js',
  '../modules/chant/background.js',
  '../modules/menu/def.js',
  '../modules/menu/background.js',
  'start.js'
);
