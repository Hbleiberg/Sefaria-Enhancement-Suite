/* Copy or print verses: references, headings, links, Hebrew numbers, taking the marks out,
   the colored pieces, the plain text, and God's name for the genizah note
   (docs/modules/verses.md). */
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../src/core/ns.js';
import '../../src/core/safe-json.js';
import '../../src/lib/color.js';
import '../../src/lib/nikud.js';
import '../../src/lib/trope.js';
import '../../src/lib/hebrew.js';
import '../../src/lib/verses.js';
import '../../src/core/defs.js';
import '../../src/core/settings.js';
import '../../src/modules/verses/def.js';

const SES = globalThis.SES;
const V = SES.verses;

/* Genesis 1:1, 1:3 and 1:5 as Sefaria serves them ('Miqra according to the Masorah'). */
const GEN1 = 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃';
const GEN3 = 'וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי־אֽוֹר׃';
const GEN5 = 'וַיִּקְרָ֨א אֱלֹהִ֤ים ׀ לָאוֹר֙ י֔וֹם וְלַחֹ֖שֶׁךְ קָ֣רָא לָ֑יְלָה וַֽיְהִי־עֶ֥רֶב וַֽיְהִי־בֹ֖קֶר י֥וֹם אֶחָֽד׃ {פ}';

test('a reference is read into its book and its place', () => {
  assert.deepEqual(V.parseRef('Genesis 1:3'), { book: 'Genesis', loc: ['1', '3'] });
  assert.deepEqual(V.parseRef('Rashi on Genesis 1:1:2'), { book: 'Rashi on Genesis', loc: ['1', '1', '2'] });
  assert.deepEqual(V.parseRef('Berakhot 2a:3'), { book: 'Berakhot', loc: ['2a', '3'] });
  assert.deepEqual(V.parseRef('Song of Songs 2'), { book: 'Song of Songs', loc: ['2'] });
  assert.equal(V.parseRef('Genesis'), null);
  assert.equal(V.parseRef(null), null);
});

test('a heading says each part once: the book, then the chapter, then the verses', () => {
  assert.equal(V.heading([['Genesis 1:1', 'Genesis 1:2', 'Genesis 1:3']]), 'Genesis 1:1–3');
  assert.equal(V.heading([['Genesis 1:1', 'Genesis 1:3'], ['Genesis 1:7']]), 'Genesis 1:1–3, 7');
  assert.equal(V.heading([['Genesis 1:30', 'Genesis 2:3']]), 'Genesis 1:30–2:3');
  assert.equal(V.heading([['Genesis 1:5'], ['Genesis 2:1', 'Genesis 2:2']]), 'Genesis 1:5, 2:1–2');
  assert.equal(V.heading([['Genesis 50:26'], ['Exodus 1:1']]), 'Genesis 50:26, Exodus 1:1');
  assert.equal(V.heading([['Genesis 1:4']]), 'Genesis 1:4');
  assert.equal(V.heading([['Berakhot 2a:1', 'Berakhot 2a:4']]), 'Berakhot 2a:1–4');
  assert.equal(V.heading([]), '');
});

test('the link opens the same verses on the site they came from', () => {
  assert.equal(V.link('Genesis 1:1', 'Genesis 1:5', 'https://www.sefaria.org'), 'https://www.sefaria.org/Genesis.1.1-5');
  assert.equal(V.link('Genesis 1:30', 'Genesis 2:3', 'https://www.sefaria.org.il'), 'https://www.sefaria.org.il/Genesis.1.30-2.3');
  assert.equal(V.link('Song of Songs 2:1', 'Song of Songs 2:1', 'https://www.sefaria.org'), 'https://www.sefaria.org/Song_of_Songs.2.1');
  assert.equal(V.link('Genesis 1:1', 'Genesis 1:1', 'https://evil.example'), 'https://www.sefaria.org/Genesis.1.1', 'only Sefaria\'s two reader sites');
  assert.equal(V.link('Genesis 50:26', 'Exodus 1:1', 'https://www.sefaria.org'), 'https://www.sefaria.org/Genesis.50.26', 'two books: the first verse');
  assert.equal(V.link('nothing', 'nothing'), null);
});

test('verse numbers in Hebrew letters, as Sefaria writes them', () => {
  const cases = { 1: 'א', 9: 'ט', 10: 'י', 11: 'יא', 15: 'טו', 16: 'טז', 20: 'כ', 31: 'לא', 99: 'צט', 100: 'ק', 115: 'קטו', 116: 'קטז', 176: 'קעו', 400: 'ת', 500: 'תק' };
  for (const [n, want] of Object.entries(cases)) assert.equal(V.hebrewNumeral(n), want, n);
  assert.equal(V.hebrewNumeral('2a'), '2a');
  assert.equal(V.hebrewNumeral(0), '0');
  assert.equal(V.number('Genesis 1:16'), '16');
  assert.equal(V.shownNumber('Genesis 1:16', 'hebrew'), 'טז');
  assert.equal(V.shownNumber('Genesis 1:16', 'digits'), '16');
  assert.equal(V.shownNumber('Genesis 1:16', 'off'), '');
});

test('the trope marks, the meteg and the paseq go; vowels and the maqaf and sof pasuq stay', () => {
  assert.equal(V.strip(GEN1, true, false), 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃');
  assert.equal(V.strip(GEN3, true, false), 'וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר וַיְהִי־אוֹר׃');
  assert.equal(V.strip(GEN5, true, false), 'וַיִּקְרָא אֱלֹהִים לָאוֹר יוֹם וְלַחֹשֶׁךְ קָרָא לָיְלָה וַיְהִי־עֶרֶב וַיְהִי־בֹקֶר יוֹם אֶחָד׃',
    'no double space where the paseq was, and no paragraph mark');
});

test('without vowels the letters stand bare; with both kept the verse is as it came', () => {
  assert.equal(V.strip(GEN1, false, false), 'בראשית ברא אלהים את השמים ואת הארץ׃');
  assert.equal(V.strip(GEN3, false, false), 'ויאמר אלהים יהי אור ויהי־אור׃');
  assert.equal(V.strip(GEN1, true, true), GEN1);
  assert.equal(V.strip('  א   ב ג  ', true, true), 'א ב ג');
});

test('pieces: each letter in its vowel color, each word in its phrase color, spaces in none', () => {
  const vowelColors = SES.nikud.colors('default', false, {});
  const tropeColor = V.tropeColors({ by: 'phrase' }, 'Genesis 1:1');
  const out = V.runs('בָּרָ֣א אֱלֹהִ֑ים', { vowels: true, trope: true, vowelColors, tropeColor });
  assert.equal(out.map(r => r.text).join(''), 'בָּרָ֣א אֱלֹהִ֑ים');
  const etn = SES.trope.colors(false, {}).etnachta;
  const first = out[0];
  assert.equal(first.text, 'בָּרָ֣', 'two letters with one vowel and one word share a piece');
  assert.equal(first.vowel, vowelColors.a);
  assert.equal(first.trope, etn);
  const space = out.find(r => r.text === ' ');
  assert.ok(space && space.vowel === null && space.trope === null, 'the space between words is plain');
  const alef = out.find(r => r.text === 'א');
  assert.ok(alef && alef.vowel === null && alef.trope === etn, 'a letter with no vowel keeps only its word\'s color');
});

test('pieces keep the trope color when the marks are not shown, and drop vowel colors with the vowels', () => {
  const vowelColors = SES.nikud.colors('default', false, {});
  const tropeColor = V.tropeColors({ by: 'phrase' }, 'Genesis 1:3');
  const bare = V.runs(GEN3, { vowels: false, trope: false, vowelColors, tropeColor });
  assert.equal(bare.map(r => r.text).join(''), 'ויאמר אלהים יהי אור ויהי־אור׃');
  assert.ok(bare.every(r => r.vowel === null));
  assert.ok(bare.some(r => r.trope), 'the words are still colored by their phrase');
  const plainRuns = V.runs(GEN3, { vowels: true, trope: false, vowelColors: null, tropeColor: null });
  assert.equal(plainRuns.length, 1);
  assert.equal(plainRuns[0].text, V.strip(GEN3, true, false));
});

test('by individual trope, a mark switched off leaves its words uncolored', () => {
  const opts = { by: 'mark', marksOff: ['tipcha'] };
  const color = V.tropeColors(opts, 'Genesis 1:1');
  const out = V.runs(GEN1, { vowels: true, trope: true, vowelColors: null, tropeColor: color });
  const word = text => out.filter(r => r.trope).map(r => r.text).join('|');
  const marks = SES.trope.markColors(false, {});
  assert.ok(out.some(r => r.trope === marks.munach), 'the munach word is colored');
  assert.ok(!out.some(r => r.trope === marks.tipcha), 'the tipcha words are not');
  assert.ok(word());
});

test('a poetic book takes no trope colors', () => {
  const color = V.tropeColors({ by: 'phrase' }, 'Psalms 1:1');
  assert.equal(color({ key: 'etnachta', mark: 'etnachta' }), null);
});

test('tints are solid colors over white, and a bad color is refused', () => {
  assert.equal(V.tint('#000000', 0.5), '#808080');
  assert.equal(V.tint('#ff0000', 1), '#ff0000');
  assert.equal(V.tint('#ff0000', 0), '#ffffff');
  assert.throws(() => V.tint('red', 0.5));
  assert.equal(V.style('vowel', 'letter', '#0099bb'), 'color:#0099bb');
  assert.match(V.style('vowel', 'highlight', '#0099bb'), /^background-color:#[0-9a-f]{6}$/);
  assert.match(V.style('trope', 'highlight', '#0099bb'), /^background-color:#[0-9a-f]{6}$/);
  assert.match(V.style('trope', 'underline', '#0099bb'), /text-decoration-color:#0099bb/);
  assert.throws(() => V.style('vowel', 'letter', 'url(x)'));
});

const VERSES = [
  { ref: 'Genesis 1:1', he: GEN1, en: 'When God began to create heaven and earth—', tr: 'bereshit bara elohim' },
  { ref: 'Genesis 1:3', he: GEN3, en: 'God said, “Let there be light”; and there was light.', tr: '' }
];
const base = Object.assign({}, SES.settings.defaults().verses, { heading: 'Genesis 1:1, 3', source: 'Source: Sefaria' });

test('plain text, verse by verse: number, Hebrew, transliteration, translation, writing lines', () => {
  const c = Object.assign({}, base, { trope: false, translit: true, numbers: 'hebrew', blank: '1' });
  assert.equal(V.plain(VERSES, c), [
    'Genesis 1:1, 3', '',
    'א בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃', 'bereshit bara elohim', '1 When God began to create heaven and earth—', '',
    '',
    'ג וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר וַיְהִי־אוֹר׃', '3 God said, “Let there be light”; and there was light.', '',
    '', 'Source: Sefaria'
  ].join('\n'));
});

test('plain text, the Hebrew first and then the translation; nothing that was switched off', () => {
  const c = Object.assign({}, base, { layout: 'grouped', numbers: 'off', heading: '', source: '', vowels: false, trope: false });
  assert.equal(V.plain(VERSES, c), [
    'בראשית ברא אלהים את השמים ואת הארץ׃',
    'ויאמר אלהים יהי אור ויהי־אור׃',
    '',
    'When God began to create heaven and earth—',
    'God said, “Let there be light”; and there was light.'
  ].join('\n'));
  const noEn = Object.assign({}, c, { translation: false });
  assert.equal(V.plain(VERSES, noEn), 'בראשית ברא אלהים את השמים ואת הארץ׃\n\nויאמר אלהים יהי אור ויהי־אור׃');
});

test('the settings keep only what the module declares', () => {
  const clean = SES.settings.sanitize({ verses: { on: true, numbers: 'roman', blank: '9', layout: 'side', vowels: 'yes', size: 'xlarge', extra: 1 } }).verses;
  const d = SES.settings.defaults().verses;
  assert.equal(clean.on, true);
  assert.equal(clean.numbers, d.numbers);
  assert.equal(clean.blank, d.blank);
  assert.equal(clean.layout, 'side');
  assert.equal(clean.vowels, d.vowels);
  assert.equal(clean.size, 'xlarge');
  assert.ok(!('extra' in clean));
});

test('plain text: the genizah note first, when the page gives one', () => {
  const c = Object.assign({}, base, { geniza: 'לגניזה', translation: false, vowels: false, trope: false });
  assert.deepEqual(V.plain(VERSES.slice(0, 1), c).split('\n'), [
    'לגניזה', '', 'Genesis 1:1, 3', '', '1 בראשית ברא אלהים את השמים ואת הארץ׃', '', 'Source: Sefaria'
  ]);
  assert.ok(!V.plain(VERSES, Object.assign({}, c, { geniza: '' })).includes('לגניזה'));
});

/* ---- God's name, for the genizah note ---- */
const H = SES.hebrew;

test('the names by their letters: the four-letter name, Yah, the Elohim family, Eloah, Tzevaot', () => {
  for (const w of ['יְהֹוָ֖ה', 'לַיהֹוָ֖ה', 'יהוה', 'יָ֔הּ', 'אֱלֹהִ֑ים', 'הָאֱלֹהִ֔ים', 'אלהים', 'אֱלֹהֵ֥י', 'וֵאלֹהֵ֣י', 'אֱלֹהֶ֑יךָ',
    'אֱלֹהֵ֖ינוּ', 'אֱל֣וֹהַּ', 'צְבָאֽוֹת']) {
    assert.equal(H.isDivineName(w), true, w);
  }
});

test('El, Shaddai and Adonai only where the vowels say so', () => {
  for (const w of ['אֵ֣ל', 'שַׁדַּ֔י', 'וְשַׁדַּ֖י', 'אֲדֹנָ֗י', 'וַאדֹנָ֣י', 'אֲדֹנָֽי׃', 'בְּיָ֥הּ']) assert.equal(H.isDivineName(w), true, w);
  /* el "to", sedei "fields of", sadai "my field", adoni "my lord", adonai "my lords", hayah. */
  for (const w of ['אֶל', 'אֶ֨ל', 'שְׂדֵ֣י', 'שָׂדָ֑י', 'אֲדֹנִ֗י', 'אֲדֹנַ֗י', 'הָיָ֥ה', 'יְהִ֣י']) assert.equal(H.isDivineName(w), false, w);
  /* With no vowels they cannot be told apart, so they do not count. */
  for (const w of ['אל', 'שדי', 'אדני']) assert.equal(H.isDivineName(w), false, w);
});

test('look-alikes and the verb Ehyeh are not names', () => {
  for (const w of ['אֵ֣לֶּה', 'הָאֵ֖לֶּה', 'יִשְׂרָאֵ֑ל', 'צִבְאוֹתָ֖ם', 'אֶֽהְיֶ֖ה', 'ה׳', "ה'", '', null, 'God']) {
    assert.equal(H.isDivineName(w), false, String(w));
  }
});

test('a letter\'s marks count in any order', () => {
  /* alef, tipha, tsere, lamed and alef, tsere, tipha, lamed; nun, meteg, kamatz and nun, kamatz, meteg. */
  assert.equal(H.isDivineName('אֵ֖ל'), true);
  assert.equal(H.isDivineName('אֵ֖ל'), true);
  assert.equal(H.isDivineName('אֲדֹנָֽי'), true);
  assert.equal(H.isDivineName('אֲדֹנָֽי'), true);
});

test('a text holds a name anywhere in it, a maqaf or a paragraph mark around it or not', () => {
  assert.equal(H.hasDivineName(GEN1), true);
  assert.equal(H.hasDivineName('וַיֵּרָ֤א יְהֹוָה֙ אֶל־אַבְרָ֔ם'), true);
  assert.equal(H.hasDivineName('וַיֹּ֥אמֶר אֶל־אֱלֹהִֽים׃ {פ}'), true);
  assert.equal(H.hasDivineName('וַיֹּ֣אמֶר אֶל־אַבְרָ֔ם'), false);
  assert.equal(H.hasDivineName('וַֽיְהִי־עֶ֥רֶב וַֽיְהִי־בֹ֖קֶר י֥וֹם אֶחָֽד׃ {פ}'), false);
  assert.equal(H.hasDivineName('When God began to create'), false);
  assert.equal(H.hasDivineName(''), false);
});
