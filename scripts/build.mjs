#!/usr/bin/env node
/* Build the three packages: dist/chrome, dist/edge, dist/firefox.

     node scripts/build.mjs                 all three
     node scripts/build.mjs firefox         one
     node scripts/build.mjs --zip           also write dist/artifacts/ses-<browser>-<version>.zip

   The build copies files and writes each manifest.json from manifest/base.json plus that
   browser's overlay. It does not transform, bundle or minify any source file. It then checks
   what a reviewer would otherwise find by hand. Needs Node 22+, no dependencies (the --zip step
   uses web-ext from devDependencies). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BROWSERS = ['chrome', 'edge', 'firefox'];
const COPY_DIRS = ['src', '_locales', 'fonts', 'data'];
const COPY_FILES = ['LICENSE', 'THIRD_PARTY_LICENSES.md'];

const args = process.argv.slice(2);
const zip = args.includes('--zip');
const wanted = args.filter(a => !a.startsWith('--'));
const targets = wanted.length ? wanted : BROWSERS;
for (const t of targets) if (!BROWSERS.includes(t)) fail(`unknown browser "${t}" (use ${BROWSERS.join(', ')})`);

function fail(msg) { console.error('build: ' + msg); process.exit(1); }
const readJSON = rel => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

/* Objects merge key by key; anything else (arrays included) is replaced by the overlay. */
function merge(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) {
    const both = v && typeof v === 'object' && !Array.isArray(v) &&
      out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]);
    out[k] = both ? merge(out[k], v) : v;
  }
  return out;
}

function manifestFiles(m) {
  const files = [];
  for (const cs of m.content_scripts || []) files.push(...(cs.js || []), ...(cs.css || []));
  if (m.background?.service_worker) files.push(m.background.service_worker);
  files.push(...(m.background?.scripts || []));
  files.push(...Object.values(m.icons || {}), ...Object.values(m.action?.default_icon || {}));
  if (m.action?.default_popup) files.push(m.action.default_popup);
  if (m.options_ui?.page) files.push(m.options_ui.page);
  for (const war of m.web_accessible_resources || []) files.push(...(war.resources || []).filter(r => !r.includes('*')));
  return [...new Set(files)];
}

/* The service worker's importScripts list, as paths from the package root. */
function serviceWorkerList() {
  const rel = 'src/background/sw.js';
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const call = /importScripts\(([\s\S]*?)\)/.exec(src);
  if (!call) fail(`${rel} has no importScripts(...) call`);
  return [...call[1].matchAll(/'([^']+)'/g)].map(m =>
    path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1])));
}

function checkLocales() {
  const dir = path.join(ROOT, '_locales');
  const locales = fs.readdirSync(dir).filter(d => fs.existsSync(path.join(dir, d, 'messages.json')));
  if (!locales.includes('en')) fail('_locales/en/messages.json is missing');
  const keys = {};
  for (const loc of locales) {
    const msgs = readJSON(`_locales/${loc}/messages.json`);
    keys[loc] = Object.keys(msgs).sort();
    for (const [k, v] of Object.entries(msgs)) {
      if (!v || typeof v.message !== 'string' || !v.message) fail(`_locales/${loc}: "${k}" has no message`);
      /* Microsoft's store refuses a listing that names another browser. The same strings ship
         in all three packages, so none of them may. */
      if (/\b(chrome|firefox|edge)\b/i.test(v.message)) fail(`_locales/${loc}: "${k}" names a browser`);
    }
  }
  for (const loc of locales) {
    const missing = keys.en.filter(k => !keys[loc].includes(k));
    const extra = keys[loc].filter(k => !keys.en.includes(k));
    if (missing.length || extra.length) {
      fail(`_locales/${loc} differs from en: missing [${missing.join(', ')}] extra [${extra.join(', ')}]`);
    }
  }
  return { locales, keys: keys.en };
}

/* Every message key used in markup or code exists. */
function checkMessageUse(keys) {
  const used = new Set();
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!/\.(js|html)$/.test(e.name)) continue;
      const s = fs.readFileSync(p, 'utf8');
      for (const m of s.matchAll(/data-i18n(?:-[a-z-]+)?="([A-Za-z0-9_]+)"/g)) used.add(m[1]);
      for (const m of s.matchAll(/\bt\('([A-Za-z0-9_]+)'\s*[,)]/g)) used.add(m[1]);
      for (const m of s.matchAll(/\b(?:name|description|label|labelKey)\s*:\s*'((?:mod|opt|font|nik|ui|chant)[A-Za-z0-9_]+)'/g)) used.add(m[1]);
    }
  };
  walk(path.join(ROOT, 'src'));
  const missing = [...used].filter(k => !keys.includes(k));
  if (missing.length) fail(`message keys used but not defined: ${missing.join(', ')}`);
}

/* Every module file is in each hand-kept list it belongs in (CLAUDE.md, Architecture rule 3). */
function checkModuleLists() {
  const dir = path.join(ROOT, 'src', 'modules');
  const content = base.content_scripts[0].js;
  const background = serviceWorkerList();
  const pageScripts = rel => [...fs.readFileSync(path.join(ROOT, rel), 'utf8').matchAll(/<script src="([^"]+)"/g)]
    .map(m => path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1])));
  const popup = pageScripts('src/ui/popup.html');
  const options = pageScripts('src/ui/options.html');
  const need = (list, file, where) => { if (!list.includes(file)) fail(`${file} is missing from ${where}`); };
  for (const id of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) {
    const has = f => fs.existsSync(path.join(dir, id, f));
    const rel = f => `src/modules/${id}/${f}`;
    if (!has('def.js')) continue;
    need(content, rel('def.js'), 'manifest/base.json content_scripts');
    need(background, rel('def.js'), 'src/background/sw.js');
    need(popup, rel('def.js'), 'src/ui/popup.html');
    need(options, rel('def.js'), 'src/ui/options.html');
    if (has('module.js')) need(content, rel('module.js'), 'manifest/base.json content_scripts');
    if (has('background.js')) need(background, rel('background.js'), 'src/background/sw.js');
    if (has('options.js')) need(options, rel('options.js'), 'src/ui/options.html');
    if (has('store.js')) {
      need(content, rel('store.js'), 'manifest/base.json content_scripts');
      need(popup, rel('store.js'), 'src/ui/popup.html');
      need(options, rel('store.js'), 'src/ui/options.html');
    }
  }
}

const pkg = readJSON('package.json');
const base = readJSON('manifest/base.json');
const { locales, keys } = checkLocales();
checkMessageUse(keys);
checkModuleLists();

for (const browser of targets) {
  const manifest = merge(base, readJSON(`manifest/${browser}.json`));
  manifest.version = pkg.version;

  const out = path.join(ROOT, 'dist', browser);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const d of COPY_DIRS) fs.cpSync(path.join(ROOT, d), path.join(out, d), { recursive: true });
  fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'icons'))) {
    if (f.endsWith('.png')) fs.copyFileSync(path.join(ROOT, 'icons', f), path.join(out, 'icons', f));
  }
  for (const f of COPY_FILES) fs.copyFileSync(path.join(ROOT, f), path.join(out, f));
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  for (const f of manifestFiles(manifest)) {
    if (!fs.existsSync(path.join(out, f))) fail(`${browser}: manifest names ${f}, which is not in the package`);
  }
  if (browser === 'firefox') {
    const sw = serviceWorkerList().join('\n');
    const ff = (manifest.background?.scripts || []).join('\n');
    if (sw !== ff) fail('src/background/sw.js and manifest/firefox.json list different background files:\n' + sw + '\n--- vs ---\n' + ff);
    if (manifest.background?.service_worker) fail('firefox: background.service_worker must not be set');
  } else {
    if (manifest.background?.scripts) fail(`${browser}: background.scripts must not be set`);
    if (manifest.update_url) fail(`${browser}: update_url must not be set`);
  }
  console.log(`built dist/${browser}  (v${manifest.version}, locales: ${locales.join(', ')})`);

  if (zip) {
    const bin = path.join(ROOT, 'node_modules', '.bin', 'web-ext');
    if (!fs.existsSync(bin)) fail('--zip needs web-ext: run npm install first');
    execFileSync(bin, ['build', '--source-dir', out, '--artifacts-dir', path.join(ROOT, 'dist', 'artifacts'),
      '--filename', `ses-${browser}-${manifest.version}.zip`, '--overwrite-dest'], { stdio: 'inherit' });
  }
}
