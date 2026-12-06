/* Builds the vendor files: third-party libraries that have to be bundled into one plain script
   because SES loads no modules. The output is committed, unminified, and named for its package.

     node scripts/build-vendor.mjs            write src/vendor/*.js
     node scripts/build-vendor.mjs --check    fail if a committed file differs from a rebuild

   The versions are the exact ones in package.json and package-lock.json (`npm ci` first).
   docs/release.md says what Mozilla's store needs because of these files. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

const VENDOR = [
  {
    out: 'src/vendor/hebrew-transliteration.js',
    entry: 'scripts/vendor/hebrew-transliteration.entry.mjs',
    packages: ['hebrew-transliteration', 'havarotjs'],
    licenseOut: 'src/vendor/hebrew-transliteration.LICENSE.txt'
  }
];

function pkgDir(name) {
  /* havarotjs is a dependency of hebrew-transliteration; resolve it from there. */
  const from = name === 'havarotjs' ? require.resolve('hebrew-transliteration') : path.join(ROOT, 'package.json');
  return path.dirname(createRequire(from).resolve(name + '/package.json'));
}

function licenseFile(dir) {
  const name = fs.readdirSync(dir).find(f => /^licen[sc]e(\.md|\.txt)?$/i.test(f));
  if (!name) throw new Error('no license file in ' + dir);
  return fs.readFileSync(path.join(dir, name), 'utf8').trim();
}

async function build(item) {
  const esbuild = await import('esbuild');
  const versions = item.packages.map(name => {
    const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir(name), 'package.json'), 'utf8'));
    return { name, version: pkg.version, license: pkg.license, text: licenseFile(pkgDir(name)) };
  });
  const banner = '/* Vendor file: do not edit. Built by scripts/build-vendor.mjs from\n' +
    versions.map(v => '     ' + v.name + ' ' + v.version + ' (' + v.license + ')').join('\n') + '\n' +
    '   Their licenses: ' + path.basename(item.licenseOut) + ', beside this file. */';
  const result = await esbuild.build({
    entryPoints: [path.join(ROOT, item.entry)],
    absWorkingDir: ROOT,
    bundle: true,
    format: 'iife',
    target: 'es2020',
    minify: false,
    charset: 'utf8',
    legalComments: 'inline',
    banner: { js: banner },
    write: false,
    logLevel: 'silent'
  });
  const js = result.outputFiles[0].text;
  if (/\beval\s*\(|new\s+Function\b/.test(js)) throw new Error(item.out + ' would contain eval or new Function');
  const license = versions.map(v =>
    v.name + ' ' + v.version + '\nhttps://www.npmjs.com/package/' + v.name + '\n\n' + v.text).join('\n\n' + '-'.repeat(72) + '\n\n') + '\n';
  return { js, license };
}

const check = process.argv.includes('--check');
let bad = false;
for (const item of VENDOR) {
  const { js, license } = await build(item);
  for (const [rel, text] of [[item.out, js], [item.licenseOut, license]]) {
    const file = path.join(ROOT, rel);
    if (check) {
      const have = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
      if (have !== text) { console.error('vendor: ' + rel + ' differs from a rebuild (run `npm run vendor`)'); bad = true; }
      else console.log('vendor: ' + rel + ' matches');
    } else {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
      console.log('vendor: wrote ' + rel + ' (' + Buffer.byteLength(text) + ' bytes)');
    }
  }
}
if (bad) process.exit(1);
