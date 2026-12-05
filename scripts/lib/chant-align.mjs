/* Pure parts of the chant-along data build: reading Sefaria's verse HTML the way the page is
   read, PocketTorah's tap files, the verse list of an aliyah, and the per-verse table that ships
   in data/pockettorah/. No network and no files here; scripts/build-chant-data.mjs does those,
   and test/unit/chant-data.test.mjs runs these functions on the committed sources.
   How the data is built and what each problem class gets: docs/modules/chant.md. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const BOOKS = ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy'];
export const CHAPTERS = { Genesis: 50, Exodus: 40, Leviticus: 27, Numbers: 36, Deuteronomy: 34 };
export const AUDIO_NAME = /^[A-Za-z-]+-[1-7]\.mp3$/;
/* A gap inside a verse longer than this, or two onsets closer than this, is not a hand tap
   anyone can trust: the verse is lit as a whole until the audit has dealt with it. */
export const GAP_LONG = 8;
export const GAP_SHORT = 0.08;

/* ---------- the shipped code, loaded as the page loads it ---------- */

let ses = null;
/* src/lib/hebrew.js and src/sefaria/spoken.js are plain scripts that add to globalThis.SES.
   Running the very files that ship is what keeps the build's word count and the page's the same. */
export function loadSES() {
  if (ses) return ses;
  const sandbox = { globalThis: null };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const rel of ['src/lib/hebrew.js', 'src/sefaria/spoken.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  }
  ses = sandbox.SES;
  return ses;
}

/* ---------- a small HTML tree with just what SES.spoken reads ---------- */

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', thinsp: ' ', ensp: ' ', emsp: ' ' };
const VOID = new Set(['br', 'hr', 'img', 'wbr']);

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (all, name) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : all;
    }
    if (Object.prototype.hasOwnProperty.call(ENTITIES, name)) return ENTITIES[name];
    throw new Error('unknown entity &' + name + ';');
  });
}

function matchesOne(node, sel) {
  const m = /^([a-z0-9]*)((?:\.[\w-]+)*)$/i.exec(sel.trim());
  if (!m) throw new Error('selector not supported by the build: ' + sel);
  if (m[1] && m[1].toLowerCase() !== node.tag) return false;
  const classes = m[2] ? m[2].slice(1).split('.') : [];
  return classes.every(c => node.classes.includes(c));
}

function element(tag, classes) {
  return {
    nodeType: 1, tag, classes, firstChild: null, lastChild: null, nextSibling: null,
    matches(list) { return list.split(',').some(sel => matchesOne(this, sel)); }
  };
}

function append(parent, node) {
  if (parent.lastChild) parent.lastChild.nextSibling = node; else parent.firstChild = node;
  parent.lastChild = node;
}

/* Sefaria's verse HTML is simple and well formed (spans, big, small, b, i, sup, br). Anything
   this cannot read is an error, never a guess. */
export function parseHtml(html) {
  const root = element('root', []);
  const stack = [root];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^<>]*?)?)\s*(\/?)>|([^<]+)/g;
  let m;
  let at = 0;
  while ((m = re.exec(html))) {
    if (m.index !== at) throw new Error('unreadable HTML at ' + at + ': ' + html.slice(at, at + 40));
    at = re.lastIndex;
    if (m[5] !== undefined) {
      append(stack[stack.length - 1], { nodeType: 3, data: decodeEntities(m[5]), nextSibling: null });
      continue;
    }
    const tag = m[2].toLowerCase();
    if (m[1]) {
      if (stack.length < 2 || stack[stack.length - 1].tag !== tag) throw new Error('unbalanced </' + tag + '>');
      stack.pop();
      continue;
    }
    const cls = /\bclass\s*=\s*"([^"]*)"|\bclass\s*=\s*'([^']*)'/.exec(m[3] || '');
    const node = element(tag, cls ? (cls[1] || cls[2] || '').split(/\s+/).filter(Boolean) : []);
    append(stack[stack.length - 1], node);
    if (!m[4] && !VOID.has(tag)) stack.push(node);
  }
  if (at !== html.length) throw new Error('unreadable HTML at ' + at);
  if (stack.length !== 1) throw new Error('unclosed <' + stack[stack.length - 1].tag + '>');
  return root;
}

/* The words of one verse as the page counts them: SES.hebrew.words(SES.spoken(el)). */
export function verseWords(html) {
  const S = loadSES();
  return S.hebrew.words(S.spoken(parseHtml(html)));
}

/* Characters in the text that are neither Hebrew, a space nor the punctuation the edition
   uses. Listed in the build report so a change in Sefaria's markup is seen. */
export function oddCharacters(html) {
  const S = loadSES();
  const text = S.spoken(parseHtml(html));
  const odd = text.replace(/[֑-״\s  ‍͏()\[\]{}.,:;!?\-–—]/g, '');
  return [...new Set(odd)];
}

/* A word as the alignment model writes it: its consonants, final forms kept. */
export function consonants(word) {
  return word.replace(/[^א-ת]/g, '');
}

/* ---------- PocketTorah's files ---------- */

export function parseTaps(text) {
  const parts = text.trim().split(',').map(s => s.trim());
  const out = [];
  for (const p of parts) {
    if (p === '') continue;
    const n = Number(p);
    if (!Number.isFinite(n) || n < 0) throw new Error('not a time: ' + p);
    out.push(n);
  }
  return out;
}

export function normName(s) { return s.toLowerCase().replace(/[^a-z]/g, ''); }

export function parseCv(s) {
  const m = /^(\d+):(\d+)$/.exec(String(s).trim());
  if (!m) throw new Error('not chapter:verse: ' + s);
  return [Number(m[1]), Number(m[2])];
}

/* Every verse from begin to end, both included. lengths[c - 1] is chapter c's verse count. */
export function verseList(begin, end, lengths) {
  const [bc, bv] = begin;
  const [ec, ev] = end;
  const out = [];
  for (let c = bc; c <= ec; c++) {
    const last = c === ec ? ev : lengths[c - 1];
    if (last === undefined) throw new Error('no chapter ' + c);
    for (let v = c === bc ? bv : 1; v <= last; v++) out.push([c, v]);
  }
  if (!out.length) throw new Error('empty range ' + begin + ' - ' + end);
  return out;
}

/* [[chapter, firstVerse, lastVerse], …] for a verse list in order. */
export function chapterRuns(verses) {
  const runs = [];
  for (const [c, v] of verses) {
    const last = runs[runs.length - 1];
    if (last && last[0] === c && last[2] === v - 1) last[2] = v; else runs.push([c, v, v]);
  }
  return runs;
}

/* The 54 parashot with their seven aliyot, from PocketTorah's aliyah.json. */
export function parashot(aliyahJson, lengthsByBook) {
  return aliyahJson.parshiot.parsha.map(p => {
    const m = /^(\w+) (\d+:\d+) - (\d+:\d+)$/.exec(p._verse);
    if (!m || !BOOKS.includes(m[1])) throw new Error('unreadable range for ' + p._id + ': ' + p._verse);
    const book = m[1];
    const aliyot = [];
    for (let n = 1; n <= 7; n++) {
      const a = p.fullkriyah.aliyah.find(x => x._num === String(n));
      if (!a) throw new Error(p._id + ' has no aliyah ' + n);
      aliyot.push({ n, verses: verseList(parseCv(a._begin), parseCv(a._end), lengthsByBook[book]) });
    }
    return { num: Number(p._num), id: p._id, key: normName(p._id), book, from: parseCv(m[2]), to: parseCv(m[3]), aliyot };
  });
}

/* ---------- corrections ---------- */

/* Edits name positions in the file's ORIGINAL tap list, so their order does not matter:
   { op: 'delete', at }            the tap at index `at` is not a word
   { op: 'insert', before, t }     a word with no tap; its onset t goes before index `before`
   { op: 'set', at, t }            the tap at `at` is mistimed
   { op: 'end', at }               the tap at `at` (the last) is the end of the last word        */
export function applyEdits(taps, edits) {
  const del = new Set();
  const set = new Map();
  const ins = new Map();
  let end = null;
  for (const e of edits || []) {
    if (e.op === 'delete' || e.op === 'end') {
      if (!(e.at >= 0 && e.at < taps.length) || del.has(e.at)) throw new Error('bad ' + e.op + ' at ' + e.at);
      if (e.op === 'end') { if (e.at !== taps.length - 1) throw new Error('end must be the last tap'); end = taps[e.at]; }
      del.add(e.at);
    } else if (e.op === 'set') {
      if (!(e.at >= 0 && e.at < taps.length) || set.has(e.at)) throw new Error('bad set at ' + e.at);
      set.set(e.at, e.t);
    } else if (e.op === 'insert') {
      if (!(e.before >= 0 && e.before <= taps.length)) throw new Error('bad insert before ' + e.before);
      if (!ins.has(e.before)) ins.set(e.before, []);
      ins.get(e.before).push(e.t);
    } else {
      throw new Error('unknown edit ' + JSON.stringify(e));
    }
  }
  const out = [];
  for (let i = 0; i <= taps.length; i++) {
    if (ins.has(i)) for (const t of ins.get(i).slice().sort((a, b) => a - b)) out.push(t);
    if (i < taps.length && !del.has(i)) out.push(set.has(i) ? set.get(i) : taps[i]);
  }
  return { taps: out, end };
}

/* A file's entry in corrections.json holds its edits inside the repair each belongs to. */
export function editsOf(fix) {
  if (!fix) return [];
  return (fix.edits || []).concat((fix.repairs || []).flatMap(r => r.edits || []));
}

function inRanges(ranges, c, v) {
  const k = c * 1000 + v;
  return (ranges || []).some(r => {
    if (!r.verses) return false;
    const [a, b] = r.verses.map(parseCv);
    return k >= a[0] * 1000 + a[1] && k <= b[0] * 1000 + b[1];
  });
}

/* Verses a recording stops short of: the last verses of an aliyah, named in corrections.json
   (`missing`). Their marks were made on a longer recording than the one published; the verses
   and their marks are dropped, and the last verse left ends where the first dropped one began. */
export function withoutMissing(verses, counts, taps, missing) {
  if (!missing || !missing.length) return { verses, counts, taps, end: null, dropped: [] };
  const names = new Set(missing);
  let keep = verses.length;
  while (keep > 0 && names.has(verses[keep - 1].join(':'))) keep--;
  if (verses.length - keep !== names.size || keep === 0) throw new Error('missing verses must be the last verses of the aliyah, and not all of it');
  const sum = list => list.reduce((a, b) => a + b, 0);
  if (taps.length !== sum(counts)) throw new Error('missing verses can only be dropped where the marks match the words');
  const words = sum(counts.slice(0, keep));
  return { verses: verses.slice(0, keep), counts: counts.slice(0, keep), taps: taps.slice(0, words), end: taps[words], dropped: verses.slice(keep) };
}

/* ---------- one aliyah ---------- */

/* taps: the file's onsets (seconds). counts: words per verse. fix: this file's entry in
   corrections.json, if any. Returns per verse { c, v, start, onsets | null, why }.
   A verse keeps its word onsets only when nothing casts doubt on them. */
export function alignAliyah({ verses, counts, taps, fix }) {
  const applied = applyEdits(taps, editsOf(fix));
  const t = applied.taps;
  const total = counts.reduce((a, b) => a + b, 0);
  const result = { words: total, taps: t.length, end: applied.end, verses: null, problems: [] };
  if (t.length !== total) {
    result.problems.push({ kind: 'count', words: total, taps: t.length });
    return result;
  }
  const out = [];
  let at = 0;
  for (let i = 0; i < verses.length; i++) {
    const [c, v] = verses[i];
    const onsets = t.slice(at, at + counts[i]);
    out.push({ c, v, first: at, start: onsets[0], onsets, why: null });
    at += counts[i];
  }
  const demote = (i, why) => { if (i >= 0 && i < out.length && !out[i].why) out[i].why = why; };
  /* An onset that does not come after the one before it. */
  let verseOf = 0;
  for (let k = 1; k < t.length; k++) {
    while (verseOf + 1 < out.length && out[verseOf + 1].first <= k) verseOf++;
    if (!(t[k] > t[k - 1])) {
      result.problems.push({ kind: 'order', index: k, verse: out[verseOf].c + ':' + out[verseOf].v });
      demote(verseOf, 'order');
      if (out[verseOf].first === k) demote(verseOf - 1, 'order');
    }
  }
  for (let i = 0; i < out.length; i++) {
    const o = out[i].onsets;
    /* A very short or very long step is a sign of a slip, not a proof: a joined pair sung
       quickly, or a shalshelet, gives one too. A person who has heard the verse settles it. */
    const heard = !!fix && inRanges((fix.repairs || []).filter(r => r.heard), out[i].c, out[i].v);
    for (let k = 1; k < o.length; k++) {
      const gap = o[k] - o[k - 1];
      if (gap > GAP_LONG) { result.problems.push({ kind: 'long', verse: out[i].c + ':' + out[i].v, gap, heard }); if (!heard) demote(i, 'long'); }
      else if (gap > 0 && gap < GAP_SHORT) { result.problems.push({ kind: 'short', verse: out[i].c + ':' + out[i].v, gap, heard }); if (!heard) demote(i, 'short'); }
    }
    if (fix && inRanges(fix.demote, out[i].c, out[i].v)) demote(i, 'listed');
    if (fix && inRanges((fix.repairs || []).filter(r => !r.heard), out[i].c, out[i].v)) demote(i, 'unheard');
  }
  /* A verse start must itself be in order, or the verse cannot be played from it. */
  for (let i = 1; i < out.length; i++) {
    if (!(out[i].start > out[i - 1].start)) { result.problems.push({ kind: 'start', verse: out[i].c + ':' + out[i].v }); return { ...result, verses: null }; }
  }
  result.verses = out;
  return result;
}

/* ---------- the shipped encoding ---------- */

export const cs = seconds => Math.round(seconds * 100);

/* A word-timed verse is [first onset, then the step to each later word], in centiseconds;
   a verse that is only lit as a whole is its start alone. */
export function encodeVerse(verse) {
  if (verse.why) return cs(verse.start);
  const out = [cs(verse.onsets[0])];
  for (let k = 1; k < verse.onsets.length; k++) {
    const step = cs(verse.onsets[k]) - cs(verse.onsets[k - 1]);
    if (step <= 0) return cs(verse.start);
    out.push(step);
  }
  return out;
}

/* Compact, stable JSON: one aliyah per line, no spaces. A rebuild must give the same bytes. */
export function writeParasha(p) {
  const lines = p.aliyot.map(a => '    ' + JSON.stringify(a));
  return '{\n  "v": 1,\n  "id": ' + JSON.stringify(p.id) + ',\n  "book": ' + JSON.stringify(p.book) +
    ',\n  "aliyot": [\n' + lines.join(',\n') + '\n  ]\n}\n';
}
