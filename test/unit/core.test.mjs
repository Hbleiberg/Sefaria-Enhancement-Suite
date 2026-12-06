/* Pure core functions: the safe parser, color checks, settings clean-up, migration and import.
   The source files are plain scripts that add to globalThis.SES, so importing them is enough. */
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../src/core/ns.js';
import '../../src/core/safe-json.js';
import '../../src/lib/color.js';
import '../../src/core/defs.js';
import '../../src/core/settings.js';
import '../../src/sefaria/text-walk.js';

const SES = globalThis.SES;

SES.defs.register({
  id: 'demo', name: 'modDemoName', description: 'modDemoDesc', defaultOn: false,
  options: {
    mode: { type: 'enum', values: ['on', 'os'], default: 'on' },
    flag: { type: 'bool', default: true },
    colors: { type: 'colorMap', keys: ['a', 'e'] },
    size: { type: 'custom', default: 100, clean: v => (Number.isInteger(v) && v >= 50 && v <= 200 ? v : undefined) }
  }
});

test('safeParse drops prototype keys at every depth', () => {
  const v = SES.safeParse('{"a":1,"__proto__":{"x":1},"b":{"constructor":{"y":2},"prototype":3,"c":[{"__proto__":{"z":1},"d":4}]}}');
  assert.deepEqual(JSON.parse(JSON.stringify(v)), { a: 1, b: { c: [{ d: 4 }] } });
  assert.equal({}.x, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(v, '__proto__'), false);
});

test('safeParse returns undefined for anything that is not JSON', () => {
  assert.equal(SES.safeParse('{nope'), undefined);
  assert.equal(SES.safeParse(''), undefined);
  assert.equal(SES.safeParse(42), undefined);
});

test('isHex6 takes six hex digits and nothing else', () => {
  for (const ok of ['#0099bb', '#FFFFFF', '#a1B2c3']) assert.equal(SES.color.isHex6(ok), true, ok);
  for (const bad of ['#fff', '#0099bb50', '0099bb', '#0099bg', 'red', '', null, 7, '#0099bb;color:red', 'url(x)']) {
    assert.equal(SES.color.isHex6(bad), false, String(bad));
  }
});

test('cleanMap keeps allowed keys with valid colors, lower-cased', () => {
  assert.deepEqual(SES.color.cleanMap({ a: '#AABBCC', e: '#abc', zz: '#000000', __proto__: { a: '#111111' } }, ['a', 'e']), { a: '#aabbcc' });
  assert.deepEqual(SES.color.cleanMap(null, ['a']), {});
  assert.deepEqual(SES.color.cleanMap(['#aabbcc'], ['0']), {});
});

test('defaults are complete and off', () => {
  assert.deepEqual(SES.settings.defaults(), { demo: { on: false, mode: 'on', flag: true, colors: {}, size: 100 } });
});

test('sanitize keeps only declared modules, options and valid values', () => {
  const out = SES.settings.sanitize({
    demo: { on: true, mode: 'bogus', flag: 'yes', colors: { a: '#123456', q: '#123456' }, size: 999, extra: 1 },
    other: { on: true }
  });
  assert.deepEqual(out, { demo: { on: true, mode: 'on', flag: true, colors: { a: '#123456' }, size: 100 } });
});

test('sanitize survives hostile shapes', () => {
  for (const bad of [null, 5, 'x', [], { demo: null }, { demo: [] }, { demo: 'on' }]) {
    assert.deepEqual(SES.settings.sanitize(bad), SES.settings.defaults());
  }
});

test('a stored false and a stored valid value survive', () => {
  const out = SES.settings.sanitize({ demo: { on: true, flag: false, mode: 'os', size: 50 } });
  assert.equal(out.demo.flag, false);
  assert.equal(out.demo.mode, 'os');
  assert.equal(out.demo.size, 50);
});

test('migrate runs each step from the stored version up', () => {
  const saved = { ...SES.settings.MIGRATIONS };
  try {
    SES.settings.MIGRATIONS[0] = s => ({ ...s, step0: true });
    assert.equal(SES.settings.SCHEMA_VERSION, 1);
    assert.deepEqual(SES.settings.migrate({ a: 1 }, 1), { a: 1 });
    assert.deepEqual(SES.settings.migrate({ a: 1 }, undefined), { a: 1 });
    assert.deepEqual(SES.settings.migrate({ a: 1 }, 99), { a: 1 });
  } finally {
    for (const k of Object.keys(SES.settings.MIGRATIONS)) delete SES.settings.MIGRATIONS[k];
    Object.assign(SES.settings.MIGRATIONS, saved);
  }
});

test('export then import round-trips', () => {
  const settings = SES.settings.sanitize({ demo: { on: true, mode: 'os', colors: { e: '#cc3333' }, size: 120 } });
  const back = SES.settings.importText(SES.settings.exportText(settings));
  assert.equal(back.ok, true);
  assert.deepEqual(back.settings, settings);
});

test('import refuses what is not an SES file', () => {
  assert.deepEqual(SES.settings.importText('not json'), { ok: false, error: 'not_json' });
  assert.deepEqual(SES.settings.importText('[1,2]'), { ok: false, error: 'not_json' });
  assert.deepEqual(SES.settings.importText('{"app":"something-else","settings":{}}'), { ok: false, error: 'not_ses' });
  assert.deepEqual(SES.settings.importText('{"app":"sefaria-enhancement-suite"}'), { ok: false, error: 'not_ses' });
  assert.deepEqual(SES.settings.importText('x'.repeat(200001)), { ok: false, error: 'too_big' });
  assert.deepEqual(SES.settings.importText(null), { ok: false, error: 'too_big' });
});

test('import cleans a hostile file instead of trusting it', () => {
  const text = JSON.stringify({ app: 'sefaria-enhancement-suite', schemaVersion: 1, settings: { demo: { on: 'true', mode: '</style>', colors: { a: 'red;}body{display:none' }, size: '100' } } })
    .replace('"demo"', '"__proto__":{"polluted":1},"demo"');
  const r = SES.settings.importText(text);
  assert.equal(r.ok, true);
  assert.deepEqual(r.settings, SES.settings.defaults());
  assert.equal({}.polluted, undefined);
});

test('locate maps a flat offset back to its text node', () => {
  const A = { data: 'abc' }, B = { data: 'de' }, C = { data: 'fgh' };
  const flat = { text: 'abcdefgh', parts: [{ node: A, start: 0 }, { node: B, start: 3 }, { node: C, start: 5 }] };
  assert.deepEqual(SES.textWalk.locate(flat, 0, false), { node: A, offset: 0 });
  assert.deepEqual(SES.textWalk.locate(flat, 4, false), { node: B, offset: 1 });
  /* On a boundary: a start belongs to the later node, an end to the earlier one. */
  assert.deepEqual(SES.textWalk.locate(flat, 3, false), { node: B, offset: 0 });
  assert.deepEqual(SES.textWalk.locate(flat, 3, true), { node: A, offset: 3 });
  assert.deepEqual(SES.textWalk.locate(flat, 8, true), { node: C, offset: 3 });
});
