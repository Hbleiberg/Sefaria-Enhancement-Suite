#!/usr/bin/env node
/* End-to-end runner.   node test/e2e/run.mjs chromium|firefox [suite ...] [--live]
   Suites live beside this file (core.mjs, dark.mjs, ...); with none named, all run.
   --live also runs each suite's checks against the real site (needs network).
   A suite that exports `dist` runs against that flagged build (dist/<dist>/...) and is run
   only when named: chant-flagged needs `node scripts/build.mjs --with-totaltorah` first. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { open, reporter, ROOT } from './lib.mjs';

const args = process.argv.slice(2);
const live = args.includes('--live');
const names = args.filter(a => !a.startsWith('--'));
const browser = names.shift();
if (browser !== 'chromium' && browser !== 'firefox') {
  console.error('usage: node test/e2e/run.mjs chromium|firefox [suite ...] [--live]');
  process.exit(2);
}
const ORDER = ['core', 'dark', 'fonts', 'nikud', 'trope', 'translit', 'chant', 'verses', 'menu'];
const here = path.join(ROOT, 'test', 'e2e');
const suites = (names.length ? names : ORDER).filter(n => fs.existsSync(path.join(here, n + '.mjs')));
const mods = {};
for (const name of suites) {
  mods[name] = await import(pathToFileURL(path.join(here, name + '.mjs')).href);
  const dist = mods[name].dist || '';
  if (!fs.existsSync(path.join(ROOT, 'dist', dist, browser === 'firefox' ? 'firefox' : 'chrome', 'manifest.json'))) {
    console.error(dist ? `build first: node scripts/build.mjs --${dist}` : 'build first: npm run build');
    process.exit(2);
  }
}

let failed = 0;
for (const name of suites) {
  const s = await open(browser, { live, dist: mods[name].dist });
  const t = reporter(`${browser} ${name}`);
  try {
    if (name === suites[0]) console.log(`${browser} ${s.version}`);
    const suite = mods[name].default;
    await s.resetSettings();
    await suite(s, t, { live });
    t.check('no page errors', s.errors.length === 0, s.errors);
    if (s.liveErrors.length) console.log(`  note  ${s.liveErrors.length} script error(s) on the live site's own pages: ${s.liveErrors.slice(0, 3).join(' | ').slice(0, 200)}`);
  } catch (e) {
    t.check('suite ran to the end', false, String(e && e.stack || e));
  } finally {
    failed += t.done();
    await s.close().catch(() => {});
  }
}
process.exit(failed ? 1 : 0);
