#!/usr/bin/env node
/* Build the three packages: dist/chrome, dist/edge, dist/firefox.

     node scripts/build.mjs                 all three
     node scripts/build.mjs firefox         one
     node scripts/build.mjs --zip           also write dist/artifacts/ses-<browser>-<version>.zip
     node scripts/build.mjs --with-<flag>   a flagged build, written to dist/with-<flag>/ instead
                                            (flags/<flag>/README.md); never what the stores get

   The build copies files and writes each manifest.json from manifest/base.json plus that
   browser's overlay. It does not transform, bundle or minify any source file. It then checks
   what a reviewer would otherwise find by hand. A default package may hold no trace of a part
   that is behind a flag, and the build fails if it does. Needs Node 22+, no dependencies (the --zip step
   uses web-ext from devDependencies). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { findTraces } from './lib/flag-traces.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BROWSERS = ['chrome', 'edge', 'firefox'];
const COPY_DIRS = ['src', '_locales', 'fonts', 'data'];
const COPY_FILES = ['LICENSE', 'THIRD_PARTY_LICENSES.md'];

/* Parts kept out of every package unless the build is asked for them by name. A flag replaces
   files, adds content scripts after a named one, and lays its own strings over the package's. */
const FLAGS = {
  totaltorah: {
    dir: 'flags/totaltorah',
    replace: { 'src/core/flags.js': 'flags.js' },
    content: [{ from: 'provider.js', to: 'src/modules/chant/provider-totaltorah.js', after: 'src/modules/chant/provider-pockettorah.js' }],
    locales: '_locales'
  }
};

const args = process.argv.slice(2);
const zip = args.includes('--zip');
const withFlags = args.filter(a => a.startsWith('--with-')).map(a => a.slice(7));
for (const f of withFlags) if (!FLAGS[f]) fail(`unknown flag "--with-${f}" (known: ${Object.keys(FLAGS).join(', ')})`);
if (withFlags.length > 1) fail('one flag at a time');
const flag = withFlags.length ? FLAGS[withFlags[0]] : null;
const distRoot = flag ? path.join('dist', 'with-' + withFlags[0]) : 'dist';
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
  /* The copy-or-print page reads every module's settings (the fonts, the colors, the
     transliteration style), so it declares every module too. */
  const verses = pageScripts('src/ui/verses.html');
  const need = (list, file, where) => { if (!list.includes(file)) fail(`${file} is missing from ${where}`); };
  for (const id of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) {
    const has = f => fs.existsSync(path.join(dir, id, f));
    const rel = f => `src/modules/${id}/${f}`;
    if (!has('def.js')) continue;
    need(content, rel('def.js'), 'manifest/base.json content_scripts');
    need(background, rel('def.js'), 'src/background/sw.js');
    need(popup, rel('def.js'), 'src/ui/popup.html');
    need(options, rel('def.js'), 'src/ui/options.html');
    need(verses, rel('def.js'), 'src/ui/verses.html');
    if (has('module.js')) need(content, rel('module.js'), 'manifest/base.json content_scripts');
    if (has('background.js')) need(background, rel('background.js'), 'src/background/sw.js');
    if (has('options.js')) {
      need(options, rel('options.js'), 'src/ui/options.html');
      /* The popup and the settings button's list on the page draw the same tabs: a module's
         settings code is loaded for both, or for neither (it then shows only on the options page). */
      if (popup.includes(rel('options.js')) !== content.includes(rel('options.js'))) {
        fail(`${rel('options.js')} must be in both src/ui/popup.html and manifest/base.json content_scripts, or in neither`);
      }
    }
    if (has('store.js')) {
      need(content, rel('store.js'), 'manifest/base.json content_scripts');
      need(popup, rel('store.js'), 'src/ui/popup.html');
      need(options, rel('store.js'), 'src/ui/options.html');
    }
  }
  /* What the tabs are drawn with, wherever they are drawn. */
  for (const f of ['src/ui/ui-common.js', 'src/ui/backup.js', 'src/ui/quick-panel.js']) {
    need(content, f, 'manifest/base.json content_scripts');
    need(popup, f, 'src/ui/popup.html');
  }
  for (const f of ['src/ui/ui-common.js', 'src/ui/backup.js']) need(options, f, 'src/ui/options.html');
}

/* A flag's strings: the same keys in every language, no browser named, and every key its
   code asks for is there once they are laid over the package's. */
function flagLocales(f, locales, keys) {
  const out = {};
  for (const loc of locales) {
    const rel = `${f.dir}/${f.locales}/${loc}.json`;
    if (!fs.existsSync(path.join(ROOT, rel))) fail(`${rel} is missing`);
    out[loc] = readJSON(rel);
    for (const [k, v] of Object.entries(out[loc])) {
      if (!v || typeof v.message !== 'string' || !v.message) fail(`${rel}: "${k}" has no message`);
      if (/\b(chrome|firefox|edge)\b/i.test(v.message)) fail(`${rel}: "${k}" names a browser`);
    }
    if (Object.keys(out[loc]).sort().join() !== Object.keys(out.en).sort().join()) fail(`${rel} does not hold the same keys as en.json`);
  }
  const all = new Set([...keys, ...Object.keys(out.en)]);
  for (const c of f.content || []) {
    const src = fs.readFileSync(path.join(ROOT, f.dir, c.from), 'utf8');
    for (const m of src.matchAll(/\bt\(([^)]*)\)/g)) for (const k of m[1].matchAll(/'([A-Za-z0-9_]+)'/g)) {
      if (!all.has(k[1])) fail(`${f.dir}/${c.from} uses the message key ${k[1]}, which is not defined`);
    }
  }
  return out;
}

const pkg = readJSON('package.json');
const base = readJSON('manifest/base.json');
const { locales, keys } = checkLocales();
checkMessageUse(keys);
checkModuleLists();
const flagStrings = flag ? flagLocales(flag, locales, keys) : null;

for (const browser of targets) {
  /* A copy of its own: a flag changes the content list, and `merge` shares what it does not replace. */
  const manifest = structuredClone(merge(base, readJSON(`manifest/${browser}.json`)));
  manifest.version = pkg.version;

  if (flag) {
    for (const c of flag.content || []) {
      const list = manifest.content_scripts[0].js;
      const at = list.indexOf(c.after);
      if (at === -1) fail(`${c.after} is not in the content script list`);
      manifest.content_scripts[0].js = [...list.slice(0, at + 1), c.to, ...list.slice(at + 1)];
    }
  }

  const out = path.join(ROOT, distRoot, browser);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const d of COPY_DIRS) fs.cpSync(path.join(ROOT, d), path.join(out, d), { recursive: true });
  fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'icons'))) {
    if (f.endsWith('.png')) fs.copyFileSync(path.join(ROOT, 'icons', f), path.join(out, 'icons', f));
  }
  for (const f of COPY_FILES) fs.copyFileSync(path.join(ROOT, f), path.join(out, f));
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  if (flag) {
    for (const [to, from] of Object.entries(flag.replace || {})) fs.copyFileSync(path.join(ROOT, flag.dir, from), path.join(out, to));
    for (const c of flag.content || []) fs.copyFileSync(path.join(ROOT, flag.dir, c.from), path.join(out, c.to));
    /* The one place a package's file is written, not copied: the flag's strings over ours. */
    for (const loc of locales) {
      const file = path.join(out, '_locales', loc, 'messages.json');
      const merged = { ...JSON.parse(fs.readFileSync(file, 'utf8')), ...flagStrings[loc] };
      fs.writeFileSync(file, '{\n' + Object.keys(merged).map(k => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(merged[k])).join(',\n') + '\n}\n');
    }
  } else {
    const traces = findTraces(out);
    if (traces.length) fail(`${browser}: a default package holds a trace of a flagged part:\n` + traces.slice(0, 10).map(t => `  ${path.relative(out, t.file)}:${t.line}  ${t.text}`).join('\n'));
  }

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
  console.log(`built ${distRoot}/${browser}  (v${manifest.version}, locales: ${locales.join(', ')})`);

  if (zip) {
    const bin = path.join(ROOT, 'node_modules', '.bin', 'web-ext');
    if (!fs.existsSync(bin)) fail('--zip needs web-ext: run npm install first');
    execFileSync(bin, ['build', '--source-dir', out, '--artifacts-dir', path.join(ROOT, 'dist', 'artifacts'),
      '--filename', `ses-${browser}-${manifest.version}${flag ? '-with-' + withFlags[0] : ''}.zip`, '--overwrite-dest'], { stdio: 'inherit' });
  }
}
