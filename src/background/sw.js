/* Chrome and Edge service worker entry. Firefox loads the same files, in the same order, from
   background.scripts in manifest/firefox.json; scripts/build.mjs fails if the two lists differ. */
importScripts(
  '../core/ns.js',
  '../core/safe-json.js',
  '../lib/color.js',
  '../lib/bytes.js',
  '../core/defs.js',
  '../core/settings.js',
  'background.js',
  '../modules/dark/def.js',
  '../modules/dark/background.js',
  '../modules/fonts/def.js',
  '../modules/fonts/background.js',
  'start.js'
);
