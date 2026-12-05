/* Transliteration: the Hebrew helpers, the styles, and the library as SES ships it. The
   expected readings are the ones IvritSuite's Torah Trainer gives for the same verses. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../../src/core/ns.js';
import '../../src/lib/hebrew.js';
import '../../src/lib/translit.js';
import '../../src/vendor/hebrew-transliteration.js';

const { hebrew, translit } = globalThis.SES;
const engine = translit.engine(globalThis.SES.vendor.hebrewTransliteration);
const read = (text, style = 'modernIsraeli', name = 'adonai') =>
  translit.pieces(translit.prepare(text, name)).map(p => engine.piece(p, style)).filter(Boolean).join(' ');

const GEN_1_1 = 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃';
const GEN_1_3 = 'וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי־אֽוֹר׃';
const GEN_12_7 = 'וַיֵּרָ֤א יְהֹוָה֙ אֶל־אַבְרָ֔ם וַיִּ֤בֶן שָׁם֙ מִזְבֵּ֔חַ לַיהֹוָ֖ה';

test('words: a maqaf splits, a paseq is not a word', () => {
  assert.equal(hebrew.words(GEN_1_1).length, 7);
  assert.equal(hebrew.words(GEN_1_3).length, 6);
  assert.equal(hebrew.words('אַבְרָהָ֣ם ׀ אַבְרָהָ֑ם').length, 2);
  assert.equal(hebrew.words('Genesis 1:1, 123').length, 0);
});

test('clean: paragraph marks go and white space collapses', () => {
  assert.equal(hebrew.clean('אֶחָֽד׃ {פ}\n  וַיֹּ֥אמֶר {ס}'), 'אֶחָֽד׃ וַיֹּ֥אמֶר');
  assert.equal(hebrew.clean(''), '');
});

test('stripTeamim removes cantillation and keeps vowels', () => {
  assert.equal(hebrew.stripTeamim('בָּרָ֣א אֱלֹהִ֑ים'), 'בָּרָא אֱלֹהִים');
});

test('the four-letter name is said as Adonai, Hashem, or Elohim where it is pointed so', () => {
  assert.equal(hebrew.sayName('יְהֹוָה', 'adonai'), 'אֲדֹנָי');
  assert.equal(hebrew.sayName('יְהֹוָה', 'hashem').normalize('NFC'), 'הַשֵּׁם'.normalize('NFC'));
  assert.equal(hebrew.sayName('יְהֹוָה', 'anything else'), 'אֲדֹנָי');
  assert.equal(hebrew.sayName('אֲדֹנָי יֱהֹוִה', 'adonai'), 'אֲדֹנָי אֱלֹהִים');
  assert.equal(hebrew.sayName('אֲדֹנָי יֱהֹוִה', 'hashem'), 'אֲדֹנָי אֱלֹהִים');
  /* After a prefix that took the vowel, the spoken word begins with a silent alef. */
  assert.equal(hebrew.sayName('לַיהֹוָה', 'adonai'), 'לַאדֹנָי');
  /* With cantillation still on it, and without touching other words. */
  assert.equal(hebrew.sayName('יְהֹוָ֥ה אֱלֹהֵ֖ינוּ יְהוּדָה הָיָה', 'adonai'), 'אֲדֹנָי אֱלֹהֵ֖ינוּ יְהוּדָה הָיָה');
  assert.equal(hebrew.sayName('', 'adonai'), '');
});

test('eligible: only text whose words mostly carry vowels', () => {
  assert.equal(translit.eligible(GEN_1_1), true);
  assert.equal(translit.eligible('בראשית ברא אלהים'), false);
  assert.equal(translit.eligible('English only'), false);
  assert.equal(translit.eligible(''), false);
  assert.equal(translit.eligible('רש"י אמר: בְּרֵאשִׁית'), false);
  assert.equal(translit.eligible('שָׁלוֹם (peace) עוֹלָם'), true);
});

test('pieces: cut after a sof pasuq, and at forty words', () => {
  assert.deepEqual(translit.pieces('א ב׃ ג ד׃ ה'), ['א ב׃', 'ג ד׃', 'ה']);
  const long = Array.from({ length: 95 }, () => 'אָב').join(' ');
  assert.deepEqual(translit.pieces(long).map(p => p.split(' ').length), [40, 40, 15]);
  assert.deepEqual(translit.pieces(''), []);
});

test('schemaOptions: a fresh copy per call, null for the library\'s own schemas', () => {
  const a = translit.schemaOptions('modernIsraeli');
  a.HET = 'x';
  assert.equal(translit.schemaOptions('modernIsraeli').HET, 'kh');
  assert.equal(translit.schemaOptions('ashkenazi').TAV, 's');
  assert.equal(translit.schemaOptions('simpleStressed').SYLLABLE_SEPARATOR, '-');
  assert.equal(translit.schemaOptions('modernIsraeli').SYLLABLE_SEPARATOR, undefined);
  assert.equal(translit.schemaOptions('sbl'), null);
  assert.equal(translit.schemaOptions('brill'), null);
});

test('finish: simple stressed puts the last syllable in capitals', () => {
  assert.equal(translit.finish('be-re-shit  ba-ra', 'simpleStressed'), 'be-re-SHIT ba-RA');
  assert.equal(translit.finish('or', 'simpleStressed'), 'or');
  assert.equal(translit.finish(' bereshit   bara ', 'modernIsraeli'), 'bereshit bara');
  assert.equal(translit.finish(undefined, 'modernIsraeli'), '');
});

test('Genesis 1:1 in each style', () => {
  assert.equal(read(GEN_1_1, 'modernIsraeli'), 'bereshit bara elohim et hashamayim veet haarets');
  assert.equal(read(GEN_1_1, 'ashkenazi'), 'bereyshis boro eloyhim eys hashomayim veeys hoorets');
  assert.equal(read(GEN_1_1, 'sbl'), 'bərēʾšît bārāʾ ʾĕlōhîm ʾēt haššāmayīm wəʾēt hāʾāreṣ');
  assert.equal(read(GEN_1_1, 'simpleStressed'), 'be-re-SHIT ba-RA e-lo-HIM et ha-sha-ma-YIM ve-ET ha-a-RETS');
  assert.match(read(GEN_1_1, 'brill'), /^bᵉrēʾšîṯ bārāʾ /);
  assert.equal(read(GEN_1_1, 'no such style'), read(GEN_1_1, 'modernIsraeli'));
});

test('a maqaf stays a hyphen, a paseq leaves no gap, a paragraph mark is not read', () => {
  assert.equal(read(GEN_1_3), 'vayomer elohim yehi or vayehi-or');
  assert.equal(read('וַיִּקְרָ֨א אֱלֹהִ֤ים ׀ לָאוֹר֙ י֔וֹם {פ}'), 'vayikra elohim laor yom');
});

test('the name is read as chosen', () => {
  assert.equal(read(GEN_12_7), 'vayera adonay el-avram vayiven sham mizbeakh ladonay');
  assert.equal(read(GEN_12_7, 'modernIsraeli', 'hashem'), 'vayera hashem el-avram vayiven sham mizbeakh lahashem');
});

test('a verse followed by another is the two readings joined', () => {
  assert.equal(read(GEN_1_1 + ' ' + GEN_1_3), read(GEN_1_1) + ' ' + read(GEN_1_3));
});

test('the engine never throws on odd text, and gives nothing for text with no Hebrew', () => {
  for (const odd of ['', '   ', 'hello', '123', '׃', '־', 'ָ', 'א', 'ﬡ']) {
    assert.doesNotThrow(() => engine.piece(odd, 'modernIsraeli'));
  }
  assert.equal(engine.piece('hello 123', 'sbl'), '');
  assert.equal(engine.piece('', 'sbl'), '');
});

test('the engine refuses a library that is missing or answers wrongly', () => {
  assert.throws(() => translit.engine(undefined), /missing/);
  assert.throws(() => translit.engine({ transliterate: () => '[object Object]', SBL: function () {} }), /self-test/);
});

test('the vendor file is the pinned library, unminified, with no eval', () => {
  const js = fs.readFileSync(new URL('../../src/vendor/hebrew-transliteration.js', import.meta.url), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.match(js, new RegExp('hebrew-transliteration ' + pkg.devDependencies['hebrew-transliteration'].replace(/\./g, '\\.') + ' \\(MIT\\)'));
  assert.ok(!/\beval\s*\(|new\s+Function\b/.test(js));
  assert.ok(js.split('\n').length > 3000);
  const lic = fs.readFileSync(new URL('../../src/vendor/hebrew-transliteration.LICENSE.txt', import.meta.url), 'utf8');
  assert.match(lic, /hebrew-transliteration/);
  assert.match(lic, /havarotjs/);
  assert.match(fs.readFileSync(new URL('../../THIRD_PARTY_LICENSES.md', import.meta.url), 'utf8'), /hebrew-transliteration/);
});
