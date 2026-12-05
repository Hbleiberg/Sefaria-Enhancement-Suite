/* Chant-along: the timing table that ships, the pure parts of the player, the word ranges, and
   the promises the module's source makes (it watches Sefaria's page and never interferes). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../../src/core/ns.js';
import '../../src/lib/hebrew.js';
import '../../src/lib/chant.js';
import '../../src/sefaria/spoken.js';
import { parseHtml, parseTaps } from '../../scripts/lib/chant-align.mjs';

const { chant, hebrew } = globalThis.SES;
const SES = globalThis.SES;
const read = rel => fs.readFileSync(new URL('../../' + rel, import.meta.url), 'utf8');
const json = rel => JSON.parse(read(rel));
const DATA = 'data/pockettorah/';

/* spokenRange builds a StaticRange; here it only has to carry its four values. */
globalThis.StaticRange = globalThis.StaticRange || class { constructor(o) { Object.assign(this, o); } };

test('parseRef takes one Torah verse and nothing else', () => {
  assert.deepEqual(chant.parseRef('Genesis 1:1'), { book: 'Genesis', c: 1, v: 1, key: 'Genesis 1:1' });
  assert.equal(chant.parseRef('Deuteronomy 34:12').key, 'Deuteronomy 34:12');
  for (const bad of ['Genesis 1', 'Genesis 1:1-3', 'Joshua 1:1', 'Rashi on Genesis 1:1', 'Genesis 0:1', 'Genesis 1:0', '', null, 5, 'Genesis 1:1 ']) {
    assert.equal(chant.parseRef(bad), null, String(bad));
  }
});

test('the shipped index is clean and every verse of the Torah is in exactly one parasha', () => {
  const index = chant.cleanIndex(json(DATA + 'index.json'));
  assert.equal(index.length, 54);
  assert.equal(chant.findRow(index, 'Genesis', 1, 1), 0);
  assert.equal(index[chant.findRow(index, 'Genesis', 6, 9)].id, 'Noach');
  assert.equal(chant.findRow(index, 'Deuteronomy', 34, 12), 53);
  assert.equal(chant.findRow(index, 'Genesis', 51, 1), -1);
  assert.equal(chant.cleanIndex([{ id: 'x', file: '../x.json', book: 'Genesis', from: [1, 1], to: [1, 2] }]), null);
  assert.equal(chant.cleanIndex({}), null);
});

test('every shipped parasha decodes, with its verses in order', () => {
  const index = chant.cleanIndex(json(DATA + 'index.json'));
  const source = json('scripts/chant-sources/SOURCE.json');
  const seen = new Set();
  let aliyot = 0, timed = 0, whole = 0, unaligned = 0;
  for (const row of index) {
    const p = chant.decodeParasha(json(DATA + row.file));
    assert.ok(p, row.file);
    assert.equal(p.aliyot.length, 7, row.file);
    const keys = p.aliyot.flatMap(a => a.keys);
    assert.equal(keys[0], chant.key(row.book, row.from[0], row.from[1]), row.file);
    assert.equal(keys[keys.length - 1], chant.key(row.book, row.to[0], row.to[1]), row.file);
    for (const a of p.aliyot) {
      aliyot++;
      assert.match(a.audio, chant.AUDIO_NAME);
      for (const k of a.keys) { assert.ok(!seen.has(k), 'twice: ' + k); seen.add(k); }
      if (!a.verses) { unaligned += a.keys.length; continue; }
      a.verses.forEach((v, i) => {
        if (i) assert.ok(v.start > a.verses[i - 1].start, a.audio + ' ' + v.key);
        if (v.onsets) {
          timed++;
          assert.equal(v.onsets[0], v.start);
          for (let k = 1; k < v.onsets.length; k++) assert.ok(v.onsets[k] > v.onsets[k - 1], v.key);
          if (v.end !== null) assert.ok(v.end > v.onsets[v.onsets.length - 1], v.key);
        } else whole++;
      });
    }
  }
  assert.equal(aliyot, 378);
  assert.equal(unaligned, 0, 'every recording has its verses');
  /* One verse of the Torah is in no recording: PocketTorah's Toldot 6 stops as it begins. */
  assert.ok(!seen.has('Genesis 28:4'));
  assert.equal(seen.size, source.sefaria.verses - 1);
  assert.equal(timed + whole, source.sefaria.verses - 1);
  /* Most of the Torah is word-timed; the build's report lists the rest with reasons. */
  assert.ok(timed / source.sefaria.verses > 0.95, String(timed));
});

test('a verse starts where PocketTorah tapped it', () => {
  const labels = json('scripts/chant-sources/labels.json');
  const taps = parseTaps(labels['Bereshit-1.mp3'].taps);
  const p = chant.decodeParasha(json(DATA + 'Bereshit.json'));
  const verses = p.aliyot[0].verses;
  assert.equal(verses[0].key, 'Genesis 1:1');
  assert.equal(verses[0].onsets.length, 7);
  assert.equal(verses[2].key, 'Genesis 1:3');
  /* Genesis 1:1 has 7 words and 1:2 has 14, so 1:3 begins at the 22nd tap. */
  assert.equal(verses[2].start, Math.round(taps[21] * 100) / 100);
  assert.equal(verses[1].end, verses[2].start);
});

test('decodeParasha refuses what is not a timing table', () => {
  const good = json(DATA + 'Bereshit.json');
  const broken = fn => { const copy = JSON.parse(JSON.stringify(good)); fn(copy); return chant.decodeParasha(copy); };
  assert.ok(chant.decodeParasha(good));
  assert.equal(chant.decodeParasha(null), null);
  assert.equal(broken(p => { p.v = 2; }), null);
  assert.equal(broken(p => { p.book = 'Joshua'; }), null);
  assert.equal(broken(p => { p.aliyot[0].audio = '../../evil.mp3'; }), null);
  assert.equal(broken(p => { p.aliyot[0].audio = 'https://example.com/a-1.mp3'; }), null);
  assert.equal(broken(p => { p.aliyot[0].verses.pop(); }), null);
  assert.equal(broken(p => { p.aliyot[0].verses[1] = [1, 2]; }), null);
  assert.equal(broken(p => { p.aliyot[0].verses[0] = ['203', 5]; }), null);
  assert.equal(broken(p => { p.aliyot[0].verses[0] = [203, 0]; }), null);
  assert.equal(broken(p => { p.aliyot[0].chapters = [[1, 5, 2]]; }), null);
});

test('wordAt and verseAt find what is being sung', () => {
  const onsets = [2, 3.3, 4, 5.2];
  assert.equal(chant.wordAt(onsets, 0), 0);
  assert.equal(chant.wordAt(onsets, 2), 0);
  assert.equal(chant.wordAt(onsets, 3.29), 0);
  assert.equal(chant.wordAt(onsets, 3.3), 1);
  assert.equal(chant.wordAt(onsets, 4.5), 2);
  assert.equal(chant.wordAt(onsets, 99), 3);
  const verses = [{ start: 2 }, { start: 9 }, { start: 23.6 }];
  assert.equal(chant.verseAt(verses, 8.99), 0);
  assert.equal(chant.verseAt(verses, 9), 1);
  assert.equal(chant.verseAt(verses, 500), 2);
});

test('clampSpeed keeps a speed in range, on the slider\'s steps', () => {
  assert.equal(chant.clampSpeed(1), 1);
  assert.equal(chant.clampSpeed(0.5), 0.5);
  assert.equal(chant.clampSpeed(1.5), 1.5);
  assert.equal(chant.clampSpeed(0.849), 0.85);
  assert.equal(chant.clampSpeed(1.0500000001), 1.05);
  for (const bad of [0.49, 1.51, 0, -1, NaN, Infinity, '1', null, undefined, {}]) assert.equal(chant.clampSpeed(bad), undefined, String(bad));
});

test('at the end of a verse: repeat wins, then keep going, then stop', () => {
  assert.equal(chant.atVerseEnd({ loop: true, cont: true, hasNext: true }), 'loop');
  assert.equal(chant.atVerseEnd({ loop: false, cont: true, hasNext: true }), 'next');
  assert.equal(chant.atVerseEnd({ loop: false, cont: true, hasNext: false }), 'stop');
  assert.equal(chant.atVerseEnd({ loop: false, cont: false, hasNext: true }), 'stop');
});

test('the highlight rules: three looks, two themes, screen only, fixed colors', () => {
  const light = chant.css('highlight', false, true);
  assert.match(light, /^@media screen \{/);
  assert.match(light, /::highlight\(ses-chant-word\) \{ background-color: #ffe066; color: #141414; \}/);
  assert.match(light, /::highlight\(ses-chant-verse\) \{ background-color: #fff4c2; \}/);
  assert.match(chant.css('highlight', true, true), /#8a6a00/);
  assert.match(chant.css('underline', false, true), /text-decoration-line: underline/);
  assert.match(chant.css('color', false, true), /ses-chant-word\) \{ color: #b3261e; \}/);
  /* Where the browser cannot underline a highlight, and for anything unknown: the background. */
  assert.equal(chant.css('underline', false, false), light);
  assert.equal(chant.css('x; } body { display: none', false, true), light);
  assert.ok(!/print/.test(light));
});

test('the recordings are asked for at the commit the timings were built from', () => {
  const source = json('scripts/chant-sources/SOURCE.json');
  assert.equal(chant.COMMIT, source.pockettorah.commit);
  assert.match(chant.COMMIT, /^[0-9a-f]{40}$/);
  assert.equal(chant.AUDIO_BASE, 'https://raw.githubusercontent.com/rneiss/PocketTorah/' + source.pockettorah.commit + '/data/audio/');
});

/* ---- words on the page ---- */

globalThis.window = globalThis.window || {};
await import('../../test/fixtures/verses.js');
const FIXTURE = globalThis.window.FIXTURE_VERSES;

const wordsByRange = el => {
  const pieces = SES.spokenPieces(el);
  return hebrew.wordSpans(pieces.text).map(span => {
    const r = SES.spokenRange(pieces, span.start, span.end);
    assert.ok(r, 'a word with no range');
    /* Read the range back out of the tree, as the browser would paint it. */
    let out = '', on = false;
    for (const part of pieces.parts) {
      if (part.node === r.startContainer && part.node === r.endContainer) return part.node.data.slice(r.startOffset, r.endOffset);
      if (part.node === r.startContainer) { out += part.node.data.slice(r.startOffset); on = true; }
      else if (part.node === r.endContainer) { out += part.node.data.slice(0, r.endOffset); return out; }
      else if (on) out += part.node.data;
    }
    return out;
  });
};

test('wordSpans marks the same words that words() returns', () => {
  for (const text of ['', '  ', 'בְּרֵאשִׁ֖ית בָּרָ֣א', 'וַֽיְהִי־אֽוֹר׃', 'אַבְרָהָ֣ם ׀ אַבְרָהָ֑ם', ' {פ} אֶחָֽד׃ \n וַיֹּ֥אמֶר 12 abc', 'עַל־פְּנֵ֣י־תְה֑וֹם']) {
    assert.deepEqual(hebrew.wordSpans(text).map(s => text.slice(s.start, s.end)), hebrew.words(text), JSON.stringify(text));
  }
});

test('on the fixture verses, each word\'s range holds that word, and the count is the timed one', () => {
  const counts = json('scripts/chant-sources/words.json');
  for (const v of FIXTURE) {
    const ref = chant.parseRef(v.ref);
    const el = parseHtml(v.he);
    const spoken = hebrew.words(SES.spoken(el));
    const ranged = wordsByRange(el);
    assert.deepEqual(ranged.map(w => w.replace(/[\[\]]/g, '')), spoken, v.ref);
    assert.equal(spoken.length, counts[ref.book][ref.c - 1][ref.v - 1], v.ref);
  }
});

test('a written form is passed over and its read form is the word', () => {
  const v = FIXTURE.find(x => x.ref === 'Deuteronomy 28:27');
  const words = wordsByRange(parseHtml(v.he));
  const read = /mam-kq-q">\[([^\]]+)\]/.exec(v.he)[1];
  assert.ok(words.includes(read), words.join(' '));
  assert.ok(!words.some(w => /ובעפלים/.test(w)), words.join(' '));
  const all = SES.spokenAll(SES.spokenPieces(parseHtml(v.he)));
  assert.equal(all.startOffset, 0);
  assert.equal(SES.spokenAll(SES.spokenPieces(parseHtml(''))), null);
});

/* ---- what the module's source promises ---- */

const FILES = ['module.js', 'player.js', 'ui.js', 'provider-pockettorah.js', 'background.js', 'def.js', 'options.js'].map(f => 'src/modules/chant/' + f)
  .concat('src/core/layer.js', 'src/lib/chant.js');
const code = rel => read(rel).replace(/\/\*[\s\S]*?\*\//g, '');

test('chant-along never stops, cancels or captures an event of the page', () => {
  for (const f of FILES) {
    const src = code(f);
    assert.ok(!/preventDefault|stopPropagation|stopImmediatePropagation|returnValue/.test(src), f);
    assert.ok(!/capture\s*:|addEventListener\([^)]*,\s*true\s*\)/.test(src), f);
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(src), f);
    assert.ok(!/localStorage|sessionStorage|document\.cookie/.test(src), f);
  }
  /* Every listener on the page goes through one helper, which makes it passive. */
  const module = code('src/modules/chant/module.js');
  assert.equal((module.match(/addEventListener\(/g) || []).length, 1);
  assert.match(module, /target\.addEventListener\(type, wrapped, \{ passive: true \}\)/);
});

test('sound is made in one place, from one host, and only when a verse is started', () => {
  const made = FILES.filter(f => /new g\.Audio\(/.test(code(f)));
  assert.deepEqual(made, ['src/modules/chant/player.js']);
  const player = code('src/modules/chant/player.js');
  assert.equal((player.match(/audio\.src\s*=/g) || []).length, 1);
  assert.match(player, /audio\.preload = 'none'/);
  assert.ok(!/crossOrigin|crossorigin/.test(player));
  const hosts = new Set();
  for (const f of FILES) for (const m of code(f).matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) hosts.add(m[1]);
  assert.deepEqual([...hosts].sort(), ['creativecommons.org', 'github.com', 'raw.githubusercontent.com', 'www.w3.org']);
});

test('the module touches Sefaria\'s page only by reading it and by scrolling', () => {
  const module = code('src/modules/chant/module.js');
  assert.ok(!/setAttribute|classList|\.style\b|appendChild|insertBefore|\.remove\(\)|querySelector/.test(module), 'module.js writes to or queries the page');
  /* Its controls are built in ui.js, inside the layer's shadow root. */
  assert.match(code('src/modules/chant/ui.js'), /SES\.layer\.mount\(LAYER, CSS\)/);
  assert.match(read('src/modules/chant/ui.js'), /prefers-reduced-motion: reduce/);
  assert.match(read('src/modules/chant/ui.js'), /focus-visible/);
});
