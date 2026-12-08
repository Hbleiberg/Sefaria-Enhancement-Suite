/* Trope families, palettes and style rules. The verse cases are the Torah Trainer's, plus the
   places where SES reads a word differently (docs/modules/trope.md). */
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../src/core/ns.js';
import '../../src/core/safe-json.js';
import '../../src/lib/color.js';
import '../../src/lib/trope.js';
import '../../src/core/defs.js';
import '../../src/core/settings.js';
import '../../src/modules/trope/def.js';

const SES = globalThis.SES;
const T = SES.trope;
/* "word=family" for each colored word, the word cut from the text by its range. */
const fams = text => T.words(text).map(w => text.slice(w.start, w.end).replace(/[֑-ׇ]/g, '') + '=' + w.key).join(' ');

/* Genesis 1:1-5 as Sefaria serves them ('Miqra according to the Masorah'). */
const GEN = {
  1: 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃',
  2: 'וְהָאָ֗רֶץ הָיְתָ֥ה תֹ֙הוּ֙ וָבֹ֔הוּ וְחֹ֖שֶׁךְ עַל־פְּנֵ֣י תְה֑וֹם וְר֣וּחַ אֱלֹהִ֔ים מְרַחֶ֖פֶת עַל־פְּנֵ֥י הַמָּֽיִם׃',
  3: 'וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי־אֽוֹר׃',
  5: 'וַיִּקְרָ֨א אֱלֹהִ֤ים ׀ לָאוֹר֙ י֔וֹם וְלַחֹ֖שֶׁךְ קָ֣רָא לָ֑יְלָה וַֽיְהִי־עֶ֥רֶב וַֽיְהִי־בֹ֖קֶר י֥וֹם אֶחָֽד׃ {פ}'
};

test('Genesis 1:1: the words before the etnachta join its clause, the rest lead to the sof pasuk', () => {
  assert.equal(fams(GEN[1]), 'בראשית=etnachta ברא=etnachta אלהים=etnachta את=sofpasuk השמים=sofpasuk ואת=sofpasuk הארץ=sofpasuk');
});

test('Genesis 1:2: revia, pashta and zakef katon keep their own families; a maqaf word takes its partner\'s', () => {
  assert.equal(fams(GEN[2]), 'והארץ=revia היתה=etnachta תהו=katon ובהו=katon וחשך=etnachta על=etnachta פני=etnachta תהום=etnachta ' +
    'ורוח=sofpasuk אלהים=katon מרחפת=sofpasuk על=sofpasuk פני=sofpasuk המים=sofpasuk');
});

test('Genesis 1:3 and 1:5: a word with only a meteg before a maqaf, a paseq, a paragraph mark after the verse', () => {
  assert.equal(fams(GEN[3]), 'ויאמר=etnachta אלהים=etnachta יהי=etnachta אור=etnachta ויהי=sofpasuk אור=sofpasuk');
  assert.equal(fams(GEN[5]), 'ויקרא=geresh אלהים=katon לאור=katon יום=katon ולחשך=etnachta קרא=etnachta לילה=etnachta ' +
    'ויהי=sofpasuk ערב=sofpasuk ויהי=sofpasuk בקר=sofpasuk יום=sofpasuk אחד=sofpasuk');
});

test('a word\'s range is its letters and their marks: no sof pasuq, maqaf, paseq or bracket', () => {
  const text = 'English (וַֽיְהִי־ט֖וֹב׃) more';
  const w = T.words(text);
  assert.deepEqual(w.map(x => text.slice(x.start, x.end)), ['וַֽיְהִי', 'ט֖וֹב']);
  assert.equal(w[0].start, 9, 'positions are in the whole string');
  assert.deepEqual(T.words('א֑ ׀ ב֖ג׃').map(x => x.end - x.start), [2, 3]);
});

test('every mark of the prose system has its family, and the last mark of a word decides', () => {
  const want = { '֥': 'sofpasuk', '֖': 'sofpasuk', '֣': 'sofpasuk', '֑': 'etnachta', '֤': 'katon', '֙': 'katon',
    '֚': 'katon', '֔': 'katon', '֕': 'katon', '֘': 'segol', '֮': 'segol', '֒': 'segol', '֓': 'segol',
    '֗': 'revia', '֧': 'revia', '֛': 'revia', '֨': 'geresh', '֜': 'geresh', '֝': 'geresh', '֞': 'geresh',
    '֩': 'geresh', '֠': 'geresh', '֡': 'geresh', '֦': 'rare', '֟': 'rare', '֪': 'rare' };
  assert.deepEqual(T.FAMILY, want);
  for (const [mark, fam] of Object.entries(want)) assert.equal(T.familyOf('ב' + mark + 'ת'), fam, 'U+' + mark.codePointAt(0).toString(16));
  assert.equal(T.familyOf('ק֨ט֙'), 'katon', 'a pashta written twice starts with kadma\'s code point');
  assert.equal(T.familyOf('הָאָֽרֶץ'), null, 'a meteg (siluk) is not a family');
  assert.deepEqual(Object.keys(T.EXAMPLE), T.KEYS);
  /* The sof pasuk sign is a siluk and a sof pasuq: alone it is no cantillation, so it is shown
     in the pickers only. */
  for (const k of T.KEYS.slice(1)) assert.equal(fams(T.EXAMPLE[k]), 'א=' + k, 'the picker sign for ' + k);
  assert.equal(fams('ב֖ ' + T.EXAMPLE.sofpasuk), 'ב=sofpasuk א=sofpasuk');
});

test('a verse with no cantillation is not colored, even the word before its sof pasuq', () => {
  for (const text of ['', 'שלום', 'In the beginning', '׃ ־ ׀', 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃',
    'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָֽרֶץ׃']) {
    assert.deepEqual(T.words(text), [], JSON.stringify(text));
  }
  /* In a block of two verses, only the one that carries marks. */
  assert.equal(fams('אֵת הָאָֽרֶץ׃ ' + GEN[3]), fams(GEN[3]));
});

test('a verse quoted without its end: no word is taken for the sof pasuk word', () => {
  assert.equal(fams('וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי'), 'ויאמר=etnachta אלהים=etnachta יהי=etnachta אור=etnachta');
  assert.equal(fams('אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ'), 'את=sofpasuk השמים=sofpasuk ואת=sofpasuk');
});

test('several verses in one block (a sheet): each verse is halved by its own etnachta', () => {
  assert.equal(fams(GEN[3] + ' ' + GEN[1]), fams(GEN[3]) + ' ' + fams(GEN[1]));
  assert.equal(fams(GEN[1] + GEN[3]), fams(GEN[1]) + ' ' + fams(GEN[3]), 'with no space after the sof pasuq');
});

test('a maqaf chain takes the family of its last word', () => {
  assert.equal(fams('אֶל־כׇּל־דִּבְרֵ֥י הַבְּרִ֖ית'), 'אל=sofpasuk כל=sofpasuk דברי=sofpasuk הברית=sofpasuk');
  assert.equal(fams('כִּי־ט֑וֹב'), 'כי=etnachta טוב=etnachta');
  /* Inherit only: a word with a mark of its own keeps it. */
  assert.equal(fams('אֶת־הָא֖וֹר כִּי־ט֑וֹב'), 'את=etnachta האור=etnachta כי=etnachta טוב=etnachta');
  assert.equal(fams('ב֔ן־אָדָ֖ם'), 'בן=katon אדם=sofpasuk');
});

test('the poetic books are not colored: by their ref, or by a mark only they use', () => {
  for (const ref of ['Psalms 23:1', 'Psalms 119:176', 'Proverbs 1:1', 'Job 3:2', 'Job 20:1', 'Job 42:6']) assert.equal(T.poetic(ref), true, ref);
  for (const ref of ['Genesis 1:1', 'Job 1:1', 'Job 2:13', 'Job 3:1', 'Job 42:7', 'Job 42:17', 'Esther 1:1', '', null]) assert.equal(T.poetic(ref), false, String(ref));
  /* A line pointed in the poetic system: it carries an ole (U+05AB) and a dechi (U+05AD). */
  assert.deepEqual(T.words('אַ֥שְֽׁרֵי הָאִ֗ישׁ אֲשֶׁ֤ר ׀ לֹ֥א הָלַךְ֮ בַּעֲצַ֪ת רְשָׁ֫עִ֥ים וּבְדֶ֣רֶךְ חַ֭טָּאִים לֹ֤א עָמָ֑ד׃'), []);
  for (const mark of ['֢', '֫', '֬', '֭']) assert.deepEqual(T.words(GEN[1] + ' א' + mark), [], 'U+' + mark.codePointAt(0).toString(16));
});

test('the palettes are the Trainer\'s', () => {
  assert.equal(T.PALETTES.light.sofpasuk, '#d64541');
  assert.equal(T.PALETTES.light.etnachta, '#c8651b');
  assert.equal(T.PALETTES.dark.katon, '#5c9fe0');
  assert.equal(T.PALETTES.dark.rare, '#e07ab0');
  for (const theme of ['light', 'dark']) {
    assert.deepEqual(Object.keys(T.PALETTES[theme]), T.KEYS, theme);
    for (const k of T.KEYS) assert.ok(SES.color.isHex6(T.PALETTES[theme][k]));
  }
});

test('colors: the theme\'s palette, with valid overrides on top', () => {
  assert.equal(T.colors(false, {}).revia, '#3a9e4e');
  assert.equal(T.colors(true, {}).revia, '#55c06a');
  assert.equal(T.colors(true, { revia: '#ABCDEF' }).revia, '#abcdef', 'an override applies in both themes');
  assert.equal(T.colors(false, { revia: '#abc' }).revia, '#3a9e4e', 'three digits are not accepted');
  assert.equal(T.colors(false, null).segol, '#8e5bbf');
});

test('css: one rule per family for the look, and the light palette on paper', () => {
  const css = T.css({ look: 'highlight', colors: {} }, true);
  assert.equal((css.match(/::highlight\(ses-trope-/g) || []).length, 14);
  assert.match(css, /@media screen \{\n::highlight\(ses-trope-sofpasuk\) \{ background-color: #e0635e59; \}/);
  assert.match(css.slice(css.indexOf('@media print')), /::highlight\(ses-trope-sofpasuk\) \{ background-color: #d6454159; \}/);
  assert.match(T.css({ look: 'underline', colors: {} }, false),
    /ses-trope-katon\) \{ text-decoration-line: underline; text-decoration-color: #3b82c4; text-decoration-thickness: 4px; text-underline-offset: 0\.68em; text-decoration-skip-ink: none; \}/);
  assert.match(T.css({ look: 'letter', colors: {} }, false), /ses-trope-katon\) \{ background-color: #3b82c459; \}/, 'an unknown look is a highlight');
});

test('css never carries anything but checked colors', () => {
  const bad = { sofpasuk: 'red; } * { display: none', etnachta: '#12345', katon: 'url(x)', segol: '#00ff00' };
  const css = T.css({ look: 'highlight', colors: bad }, false);
  assert.doesNotMatch(css, /display|url|red/);
  assert.match(css, /ses-trope-segol\) \{ background-color: #00ff0059; \}/);
  assert.match(css, /ses-trope-sofpasuk\) \{ background-color: #d6454159; \}/);
});

test('the settings keep only valid looks and colors', () => {
  const s = SES.settings.sanitize({ trope: { on: true, look: 'letter', colors: { revia: '#111111', zz: '#222222', katon: 'blue' } } }).trope;
  assert.deepEqual(s, { on: true, look: 'highlight', colors: { revia: '#111111' } });
  assert.deepEqual(SES.settings.sanitize({}).trope, { on: false, look: 'highlight', colors: {} });
});
