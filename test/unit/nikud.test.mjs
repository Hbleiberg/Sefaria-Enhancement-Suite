/* Vowel keying, palettes and style rules. The cases are the Torah Trainer's, plus the two
   places where SES keys a letter differently (docs/modules/nikud.md). */
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../src/core/ns.js';
import '../../src/core/safe-json.js';
import '../../src/lib/color.js';
import '../../src/lib/nikud.js';
import '../../src/core/defs.js';
import '../../src/core/settings.js';
import '../../src/modules/nikud/def.js';

const SES = globalThis.SES;
const N = SES.nikud;
const keyed = text => N.clusters(text).map(c => text[c.start] + '=' + c.key).join(' ');
const pieces = text => N.clusters(text).map(c => text.slice(c.start, c.end));

test('Genesis 1:1 gives the eighteen keys the Trainer gives', () => {
  const plain = 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ';
  const want = 'ב=sh ר=tzere ש=i ב=a ר=a א=hsegol ל=o ה=i א=tzere ה=patah ש=a מ=patah י=i ו=sh א=tzere ה=a א=a ר=e';
  assert.equal(keyed(plain), want);
  /* The same verse as Sefaria serves it, with cantillation marks and a meteg. */
  const mam = 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃';
  assert.equal(keyed(mam), want);
});

test('a cluster is the letter with all its marks, and nothing after them', () => {
  assert.deepEqual(pieces('בְּרֵאשִׁ֖ית'), ['בְּ', 'רֵ', 'שִׁ֖']);
  assert.deepEqual(pieces('וַיְהִי־אוֹר׃'), ['וַ', 'יְ', 'הִ', 'וֹ']);
  assert.deepEqual(pieces('לְךָ־'), ['לְ', 'ךָ'], 'a maqaf is not part of the letter before it');
  assert.deepEqual(N.clusters('אֶרֶץ'), [{ start: 0, end: 2, key: 'e' }, { start: 2, end: 4, key: 'e' }]);
});

test('shalom: kamatz on the shin, vav-holam on the vav', () => {
  assert.equal(keyed('שָׁל֣וֹם'), 'ש=a ו=vcholam');
});

test('every vowel mark has its key', () => {
  const cases = { 'אָ': 'a', 'אַ': 'patah', 'אֲ': 'hpatah', 'אֳ': 'hkamatz', 'אֶ': 'e', 'אֱ': 'hsegol', 'אֵ': 'tzere',
    'אִ': 'i', 'אֹ': 'o', 'וֹ': 'vcholam', 'אֻ': 'u', 'וּ': 'shuruk', 'אְ': 'sh' };
  for (const [text, key] of Object.entries(cases)) assert.equal(keyed(text), text[0] + '=' + key, text);
  assert.deepEqual(Object.keys(N.EXAMPLE).sort(), [...N.KEYS].sort());
  for (const k of N.KEYS) assert.equal(keyed(N.EXAMPLE[k]), N.EXAMPLE[k][0] + '=' + k, 'the picker example for ' + k);
});

test('a dagesh is not a vowel, except on a vav with no vowel of its own', () => {
  assert.equal(keyed('בּ'), '', 'bet with a dagesh only');
  assert.equal(keyed('וּ'), 'ו=shuruk');
  assert.equal(keyed('וּ֣'), 'ו=shuruk', 'with a cantillation mark');
  assert.equal(keyed('וַּ'), 'ו=patah', 'vav with a dagesh and a patah is a doubled vav');
  /* The same letter with the dagesh typed first: the Trainer calls this a shuruk; SES does not. */
  assert.equal(keyed('וַּ'), 'ו=patah');
  assert.equal(keyed('וְ'), 'ו=sh');
  assert.equal(keyed('שׁ'), '', 'a shin dot is not a vowel');
});

test('qamats qatan and holam haser, which Sefaria\'s Tanakh uses', () => {
  assert.equal(keyed('כׇּל'), 'כ=a');
  assert.equal(keyed('עֲוֺן'), 'ע=hpatah ו=o', 'holam haser on a vav is a plain holam, not a vav-holam');
  assert.equal(keyed('מִצְוֹת'), 'מ=i צ=sh ו=vcholam');
});

test('text with nothing to color gives nothing', () => {
  for (const text of ['', 'שלום', 'Genesis 1:1', '׃ ־ ׀', 'ת֑', 'ָ', '123 אבג']) assert.deepEqual(N.clusters(text), [], JSON.stringify(text));
  assert.equal(N.hasVowels('שלום'), false);
  assert.equal(N.hasVowels('שָׁלוֹם'), true);
  assert.equal(N.hasVowels('In the beginning'), false);
});

test('marks split by an invisible joiner still belong to their letter', () => {
  assert.deepEqual(pieces('לִַ͏֙ם'), ['לִַ͏֙']);
  assert.equal(keyed('יְרוּשָׁלִַ͏ם'), 'י=sh ו=shuruk ש=a ל=i');
});

test('letters around inline markup: positions are in the flat string', () => {
  const text = 'English בְּ more וַ';
  assert.deepEqual(N.clusters(text), [{ start: 8, end: 11, key: 'sh' }, { start: 17, end: 19, key: 'patah' }]);
});

test('the four palettes are the Trainer\'s', () => {
  const p = N.PALETTES;
  assert.equal(p.default.light.a, '#0099bb');
  assert.equal(p.default.light.sh, '#8833bb');
  assert.equal(p.default.dark.e, '#ee5555');
  assert.equal(p.classroom.light.tzere, '#c08a00');
  assert.equal(p.classroom.dark.sh, '#9aa0ac');
  for (const scheme of ['default', 'classroom']) {
    for (const theme of ['light', 'dark']) {
      assert.deepEqual(Object.keys(p[scheme][theme]).sort(), [...N.KEYS].sort(), scheme + ' ' + theme);
      for (const k of N.KEYS) assert.ok(SES.color.isHex6(p[scheme][theme][k]));
    }
    assert.deepEqual([...N.ORDER[scheme]].sort(), [...N.KEYS].sort());
  }
  assert.equal(N.ORDER.classroom.join(','), 'a,patah,hpatah,hkamatz,tzere,e,hsegol,i,vcholam,o,shuruk,u,sh');
});

test('colors: the scheme for the theme, with valid overrides on top', () => {
  assert.equal(N.colors('default', false, {}).i, '#228833');
  assert.equal(N.colors('default', true, {}).i, '#44cc66');
  assert.equal(N.colors('classroom', false, { i: '#ABCDEF' }).i, '#abcdef');
  assert.equal(N.colors('classroom', true, { i: '#abc' }).i, '#46cc52', 'three digits are not accepted');
  assert.equal(N.colors('nope', false, null).a, '#0099bb');
});

test('css: one rule per key for the look, and the light palette on paper', () => {
  const css = N.css({ look: 'letter', scheme: 'default', colors: {} }, true);
  assert.equal((css.match(/::highlight\(ses-nik-/g) || []).length, 26);
  assert.match(css, /@media screen \{\n::highlight\(ses-nik-a\) \{ color: #33ccee; \}/);
  assert.match(css.slice(css.indexOf('@media print')), /::highlight\(ses-nik-a\) \{ color: #0099bb; \}/);
  assert.match(N.css({ look: 'highlight', scheme: 'default', colors: {} }, false), /ses-nik-e\) \{ background-color: #cc333350; \}/);
  assert.match(N.css({ look: 'underline', scheme: 'classroom', colors: {} }, false),
    /ses-nik-i\) \{ text-decoration-line: underline; text-decoration-color: #2e9c34; text-decoration-thickness: 2px; text-underline-offset: 0\.4em; \}/);
  assert.match(N.css({ look: 'nonsense', scheme: 'default', colors: {} }, false), /\{ color: #0099bb; \}/);
});

test('css never carries anything but checked colors', () => {
  const bad = { a: 'red; } * { display: none', e: '#12345', i: 'url(x)', o: '#00ff00' };
  const css = N.css({ look: 'letter', scheme: 'default', colors: bad }, false);
  assert.doesNotMatch(css, /display|url|red/);
  assert.match(css, /ses-nik-o\) \{ color: #00ff00; \}/);
  assert.match(css, /ses-nik-a\) \{ color: #0099bb; \}/);
});

test('the settings keep only valid looks, schemes and colors', () => {
  const s = SES.settings.sanitize({ nikud: { on: true, look: 'glow', scheme: 'rainbow', colors: { a: '#111111', zz: '#222222', e: 'blue' } } }).nikud;
  assert.deepEqual(s, { on: true, look: 'letter', scheme: 'default', colors: { a: '#111111' } });
});
