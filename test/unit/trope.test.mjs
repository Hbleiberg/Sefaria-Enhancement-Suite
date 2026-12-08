/* Trope families, palettes and style rules. The verse cases are the Torah Trainer's, plus the
   places where SES reads a word differently (docs/modules/trope.md). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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

test('the settings keep only valid looks, colors and marks', () => {
  const s = SES.settings.sanitize({ trope: { on: true, look: 'letter', by: 'word', names: 'yemenite', colors: { revia: '#111111', zz: '#222222', katon: 'blue' },
    markColors: { tipcha: '#333333', sofpasuk: '#444444', pazer: '#55' }, marksOff: ['pazer', 'zz', 'mercha', 'pazer', 7] } }).trope;
  assert.deepEqual(s, { on: true, look: 'highlight', by: 'phrase', names: 'ashkenazi', colors: { revia: '#111111' }, markColors: { tipcha: '#333333' }, marksOff: ['mercha', 'pazer'] });
  assert.equal(SES.settings.sanitize({ trope: { by: 'mark' } }).trope.by, 'mark');
  assert.equal(SES.settings.sanitize({ trope: { names: 'sephardi' } }).trope.names, 'sephardi');
  assert.deepEqual(SES.settings.sanitize({}).trope, { on: false, look: 'highlight', by: 'phrase', names: 'ashkenazi', colors: {}, markColors: {}, marksOff: [] });
  for (const raw of [null, 'tipcha', { tipcha: true }, 3]) assert.deepEqual(T.cleanMarksOff(raw), [], JSON.stringify(raw));
  const a = SES.settings.sanitize({}).trope.marksOff, b = SES.settings.sanitize({}).trope.marksOff;
  assert.notEqual(a, b, 'each read gets its own list');
});

/* "word=mark" for each colored word. */
const marks = text => T.words(text).map(w => text.slice(w.start, w.end).replace(/[\u0591-\u05C7]/g, '') + '=' + w.mark).join(' ');

test('by mark: the chart of the twenty-six marks, each with its code points, its heading and its sign', () => {
  assert.equal(T.MARK_KEYS.length, 26);
  assert.deepEqual(Object.keys(T.MARK).sort(), Object.keys(T.FAMILY).sort(), 'the same code points as the families');
  assert.deepEqual([...new Set(Object.values(T.MARK))].sort(), T.MARK_KEYS.filter(k => k !== 'sof_pasuk').sort());
  assert.deepEqual(Object.keys(T.MARK_GROUP), T.MARK_KEYS);
  assert.deepEqual(Object.keys(T.MARK_EXAMPLE), T.MARK_KEYS);
  for (const k of T.MARK_KEYS) assert.ok(T.KEYS.includes(T.MARK_GROUP[k]), k);
  /* A mark is listed under its family, but for munach: the chart puts it with the sof pasuk
     (the etnachta takes it back before itself); the list shows it with the etnachta. */
  for (const [ch, m] of Object.entries(T.MARK)) {
    if (m !== 'munach') assert.equal(T.MARK_GROUP[m], T.FAMILY[ch], m);
    assert.equal(T.markOf('ב' + ch + 'ת'), m, 'U+' + ch.codePointAt(0).toString(16));
  }
  assert.equal(T.MARK['\u0598'], 'zarka');
  assert.equal(T.MARK['\u05AE'], 'zarka');
  for (const k of T.MARK_KEYS.filter(k => k !== 'sof_pasuk')) assert.equal(marks('ב֖ ' + T.MARK_EXAMPLE[k]).split(' ')[1], 'א=' + k, k);
  assert.equal(marks('ב֖ ' + T.MARK_EXAMPLE.sof_pasuk), 'ב=tipcha א=sof_pasuk');
});

test('by mark: the last mark decides, and a kadma after the word\'s pashta is that pashta', () => {
  assert.equal(T.markOf('ק֨ט֙'), 'pashta', 'a pashta written twice, kadma\'s code point first');
  assert.equal(T.markOf('ק֙ט֙'), 'pashta');
  assert.equal(T.markOf('ק֙ט֨'), 'pashta');
  assert.equal(T.markOf('ק֨'), 'kadma');
  assert.equal(T.markOf('ק֣ט֔'), 'zakef_katon');
  assert.equal(T.markOf('הָאָֽרֶץ'), null, 'a meteg is no mark');
});

test('by mark: Genesis 1:1, 1:2 and 1:5, with the sof pasuk word and the maqaf words', () => {
  assert.equal(marks(GEN[1]), 'בראשית=tipcha ברא=munach אלהים=etnachta את=mercha השמים=tipcha ואת=mercha הארץ=sof_pasuk');
  assert.equal(marks(GEN[2]), 'והארץ=revia היתה=mercha תהו=pashta ובהו=zakef_katon וחשך=tipcha על=munach פני=munach תהום=etnachta ' +
    'ורוח=munach אלהים=zakef_katon מרחפת=tipcha על=mercha פני=mercha המים=sof_pasuk');
  assert.equal(marks(GEN[5]), 'ויקרא=kadma אלהים=mahpach לאור=pashta יום=zakef_katon ולחשך=tipcha קרא=munach לילה=etnachta ' +
    'ויהי=mercha ערב=mercha ויהי=tipcha בקר=tipcha יום=mercha אחד=sof_pasuk');
  assert.equal(marks('וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי'), 'ויאמר=mercha אלהים=tipcha יהי=munach אור=etnachta', 'no sof pasuq: no sof pasuk word');
  for (const w of T.words(GEN[1] + ' ' + GEN[5])) assert.ok(w.key && w.mark, 'every colored word has both');
});

test('by mark: the palettes are the Trainer\'s, and overrides apply in both themes', () => {
  assert.equal(T.MARK_PALETTES.light.tipcha, '#3a9e4e');
  assert.equal(T.MARK_PALETTES.light.sof_pasuk, '#d64541');
  assert.equal(T.MARK_PALETTES.dark.yerach_ben_yomo, '#8ca5b0');
  for (const theme of ['light', 'dark']) {
    assert.deepEqual(Object.keys(T.MARK_PALETTES[theme]), T.MARK_KEYS, theme);
    for (const k of T.MARK_KEYS) assert.ok(SES.color.isHex6(T.MARK_PALETTES[theme][k]), theme + ' ' + k);
  }
  assert.equal(T.markColors(true, {}).tipcha, '#55c06a');
  assert.equal(T.markColors(true, { tipcha: '#ABCDEF' }).tipcha, '#abcdef');
  assert.equal(T.markColors(false, { tipcha: 'green' }).tipcha, '#3a9e4e');
  assert.equal(T.markColors(false, null).pazer, '#bf360c');
});

test('by mark: one rule per mark still colored, in its own highlight, and nothing else', () => {
  const all = T.css({ look: 'highlight', by: 'mark', colors: { tipcha: '#000000' }, markColors: {}, marksOff: [] }, false);
  assert.equal((all.match(/::highlight\(ses-trope-mark-/g) || []).length, 52);
  assert.doesNotMatch(all, /ses-trope-(sofpasuk|etnachta|katon|segol|revia|geresh|rare)\)/, 'no family rule');
  assert.match(all, /::highlight\(ses-trope-mark-tipcha\) \{ background-color: #3a9e4e59; \}/);
  const some = T.css({ look: 'underline', by: 'mark', markColors: { pazer: '#123456', tipcha: 'x;}' }, marksOff: ['tipcha', 'mercha'] }, true);
  assert.equal((some.match(/::highlight\(ses-trope-mark-/g) || []).length, 48);
  assert.doesNotMatch(some, /mark-(tipcha|mercha)\)/);
  assert.match(some, /mark-pazer\) \{ text-decoration-line: underline; text-decoration-color: #123456;/);
  assert.match(some.slice(some.indexOf('@media print')), /mark-munach\) \{ text-decoration-line: underline; text-decoration-color: #8e5bbf;/);
  assert.equal(T.css({ look: 'highlight', by: 'mark', markColors: {}, marksOff: T.MARK_KEYS }, false), '@media screen {\n\n}\n@media print {\n\n}');
  const phrase = T.css({ look: 'highlight', by: 'phrase', colors: {}, markColors: { tipcha: '#000000' }, marksOff: T.MARK_KEYS }, false);
  assert.equal((phrase.match(/::highlight\(ses-trope-[a-z]+\)/g) || []).length, 14);
  assert.doesNotMatch(phrase, /ses-trope-mark-/);
});

test('every phrase and every mark has an Ashkenazi and a Sephardi name, in English and in Hebrew', () => {
  for (const lang of ['en', 'he']) {
    const msgs = JSON.parse(fs.readFileSync(new URL('../../_locales/' + lang + '/messages.json', import.meta.url), 'utf8'));
    const name = k => (msgs[k] || {}).message || '';
    for (const k of T.KEYS) for (const p of ['tropeName_', 'tropeNameSeph_']) assert.ok(name(p + k).length > 2, lang + ' ' + p + k);
    for (const k of T.MARK_KEYS) for (const p of ['tropeMark_', 'tropeMarkSeph_']) assert.ok(name(p + k).length > 2, lang + ' ' + p + k);
    /* Within one tradition no two marks share a name. */
    for (const p of ['tropeMark_', 'tropeMarkSeph_']) assert.equal(new Set(T.MARK_KEYS.map(k => name(p + k))).size, 26, lang + ' ' + p);
  }
  const en = JSON.parse(fs.readFileSync(new URL('../../_locales/en/messages.json', import.meta.url), 'utf8'));
  /* The pair the two traditions name across each other. */
  assert.equal(en.tropeMark_pashta.message, 'Pashta');
  assert.equal(en.tropeMarkSeph_pashta.message, 'Kadma');
  assert.equal(en.tropeMark_kadma.message, 'Kadma');
  assert.equal(en.tropeMarkSeph_kadma.message, 'Azla');
  assert.equal(en.tropeNameSeph_etnachta.message, 'Atnach phrase');
});
