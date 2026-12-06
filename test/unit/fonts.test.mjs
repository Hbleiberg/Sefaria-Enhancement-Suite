/* The font switcher's pure parts, and the promise that every bundled font has its license. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../../src/core/ns.js';
import '../../src/core/safe-json.js';
import '../../src/lib/color.js';
import '../../src/lib/bytes.js';
import '../../src/lib/font-lib.js';
import '../../src/core/defs.js';
import '../../src/core/settings.js';
import '../../src/modules/fonts/def.js';

const SES = globalThis.SES;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const def = SES.defs.byId.fonts;
const lib = SES.fontLib;

test('base64 round-trips every byte value, across the chunk boundary', () => {
  const u8 = new Uint8Array(0x8000 * 2 + 77);
  for (let i = 0; i < u8.length; i++) u8[i] = (i * 31 + 7) & 255;
  const back = SES.bytes.fromBase64(SES.bytes.toBase64(u8));
  assert.equal(back.length, u8.length);
  assert.deepEqual(Buffer.from(back), Buffer.from(u8));
  assert.equal(SES.bytes.toBase64(new Uint8Array(0)), '');
});

test('fromBase64 answers null for anything that is not base64 text', () => {
  for (const bad of ['', null, undefined, 7, '***', {}]) assert.equal(SES.bytes.fromBase64(bad), null);
});

test('kind reads the four signatures and refuses everything else', () => {
  const head = (...b) => Uint8Array.from([...b, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(lib.kind(head(0, 1, 0, 0)), 'ttf');
  assert.equal(lib.kind(head(0x74, 0x72, 0x75, 0x65)), 'ttf');
  assert.equal(lib.kind(head(0x4f, 0x54, 0x54, 0x4f)), 'otf');
  assert.equal(lib.kind(head(0x77, 0x4f, 0x46, 0x46)), 'woff');
  assert.equal(lib.kind(head(0x77, 0x4f, 0x46, 0x32)), 'woff2');
  assert.equal(lib.kind(head(0x74, 0x74, 0x63, 0x66)), null, 'a collection');
  assert.equal(lib.kind(head(0x3c, 0x73, 0x76, 0x67)), null, 'an SVG');
  assert.equal(lib.kind(Uint8Array.from([0, 1, 0, 0])), null, 'too short');
  assert.equal(lib.kind(null), null);
});

test('every bundled font file is what its extension says', () => {
  for (const f of def.fonts) {
    const u8 = new Uint8Array(fs.readFileSync(path.join(ROOT, 'fonts', f.file)));
    const want = f.file.endsWith('.woff2') ? 'woff2' : 'ttf';
    assert.equal(lib.kind(u8), want, f.file);
  }
});

test('cleanName makes a display name from a file name', () => {
  assert.equal(lib.cleanName('My Class Font.ttf'), 'My Class Font');
  assert.equal(lib.cleanName('C:\\fonts\\Rashi-Bold.WOFF2'), 'Rashi-Bold');
  assert.equal(lib.cleanName('/home/me/גופן שלי.otf'), 'גופן שלי');
  assert.equal(lib.cleanName('a\u0000b\u202ec.woff'), 'abc');
  assert.equal(lib.cleanName('.ttf'), 'Font');
  assert.equal(lib.cleanName(null), 'Font');
  assert.equal(lib.cleanName('x'.repeat(200) + '.ttf').length, 60);
});

test('cleanIndex keeps only well-formed entries, once each, up to the cap', () => {
  const good = { id: 'abc123xy', name: 'One.ttf', kind: 'ttf', size: 1000 };
  const out = lib.cleanIndex([good, good, { id: 'BAD ID', name: 'x', kind: 'ttf' }, { id: 'abcdef12', name: 'x', kind: 'exe' }, null, 'str',
    { id: 'zzzzzz99', name: '<b>Two', kind: 'woff2', size: -4 }]);
  assert.deepEqual(out, [{ id: 'abc123xy', name: 'One', kind: 'ttf', size: 1000 }, { id: 'zzzzzz99', name: '<b>Two', kind: 'woff2', size: 0 }]);
  assert.deepEqual(lib.cleanIndex('nope'), []);
  const many = Array.from({ length: 30 }, (_, i) => ({ id: 'font' + String(i).padStart(4, '0'), name: 'f', kind: 'otf', size: 1 }));
  assert.equal(lib.cleanIndex(many).length, lib.MAX_FONTS);
});

test('cleanStack rebuilds a font list from checked names', () => {
  assert.equal(
    lib.cleanStack('"Noto Color Emoji", "EnglishInHebrew Serif Font", "Cardo", "Taamey Frank", "adobe-garamond-pro", "Crimson Text", "Times New Roman", serif'),
    '"Noto Color Emoji", "EnglishInHebrew Serif Font", "Cardo", "Taamey Frank", "adobe-garamond-pro", "Crimson Text", "Times New Roman", serif');
  assert.equal(lib.cleanStack("  'Cardo',  'Taamey Frank',\n  Georgia, SERIF "), '"Cardo", "Taamey Frank", "Georgia", serif');
  assert.equal(lib.cleanStack('"serif", serif'), '"serif", serif', 'a quoted keyword is a family name');
  assert.equal(lib.cleanStack('"SES ezra-sil", "Taamey Frank", serif'), '"Taamey Frank", serif', "SES's own families are dropped");
});

test('cleanStack drops anything that could end the declaration', () => {
  assert.equal(lib.cleanStack('"a; } body { display: none", "Taamey Frank"'), '"Taamey Frank"');
  assert.equal(lib.cleanStack('url(https://example.com/x), expression(alert(1)), "Ok Font"'), '"Ok Font"');
  assert.equal(lib.cleanStack('"a\\"b", x/*y*/, </style>'), '');
  assert.equal(lib.cleanStack(''), '');
  assert.equal(lib.cleanStack(null), '');
  assert.equal(lib.cleanStack('a,'.repeat(5000)), '');
  assert.equal(lib.cleanStack(Array.from({ length: 40 }, (_, i) => 'F' + i).join(',')).split(',').length, 16);
});

test("the font setting takes Sefaria's own, a bundled id or an uploaded id, and nothing else", () => {
  const clean = v => SES.settings.sanitize({ fonts: { on: true, font: v } }).fonts.font;
  assert.equal(clean('sefaria'), 'sefaria');
  assert.equal(clean('keter-aram-tsova'), 'keter-aram-tsova');
  assert.equal(clean('user:abc123xy'), 'user:abc123xy');
  for (const bad of ['Arial', 'user:', 'user:../../x', 'user:ABC12345', 'constructor', '__proto__', 'toString', '', 7, null, 'ezra-sil"; }']) {
    assert.equal(clean(bad), def.options.font.default, String(bad));
  }
  assert.equal(SES.settings.defaults().fonts.on, false);
});

test('the list is seventeen fonts in three groups, with unique ids and files', () => {
  assert.equal(def.fonts.length, 17);
  assert.equal(new Set(def.fonts.map(f => f.id)).size, 17);
  assert.equal(new Set(def.fonts.map(f => f.file)).size, 17);
  const groups = def.groups.map(g => g.id);
  for (const f of def.fonts) {
    assert.match(f.id, /^[a-z0-9-]{1,40}$/);
    assert.ok(groups.includes(f.group), f.id);
    assert.ok(f.marks === 'all' || f.marks === 'vowels', f.id);
    if (f.weight) assert.match(f.weight, /^\d{3} \d{3}$/);
  }
});

test('every bundled font has its license file and its row in THIRD_PARTY_LICENSES.md', () => {
  const record = fs.readFileSync(path.join(ROOT, 'THIRD_PARTY_LICENSES.md'), 'utf8');
  const inDir = fs.readdirSync(path.join(ROOT, 'fonts'));
  const rows = record.split('\n').filter(l => l.startsWith('|'));
  const used = new Set(['GNU-GPL-2.0.txt']);
  for (const f of def.fonts) {
    const row = rows.find(l => l.includes('`' + f.file + '`'));
    assert.ok(row, 'no row for ' + f.file);
    assert.ok(row.includes(f.name), 'the row for ' + f.file + ' does not name ' + f.name);
    const license = (/`([^`]+-(?:OFL|LICENSE)\.txt)`/.exec(row) || [])[1];
    assert.ok(license && inDir.includes(license), 'no license file for ' + f.file);
    used.add(f.file);
    used.add(license);
  }
  assert.ok(record.includes('`GNU-GPL-2.0.txt`'));
  assert.deepEqual(inDir.filter(n => !used.has(n)), [], 'files in fonts/ that nothing accounts for');
});
