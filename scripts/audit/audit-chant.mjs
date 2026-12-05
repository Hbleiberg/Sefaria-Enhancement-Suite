/* The timing audit. A developer tool; nothing here ships in the extension.

   PocketTorah's marks (one per sung word) are wrong in places: a mark too many, a word with
   none, a stretch where each mark stands one word out. This script finds those places and
   writes the smallest repair for each into scripts/chant-sources/corrections.json, from two
   kinds of evidence kept in scripts/chant-sources/audit/:

     pauses.json     where each recording is silent (a verse begins after a breath)
     alignment.json  word onsets by forced alignment, for the recordings worth the cost

     node scripts/audit/audit-chant.mjs measure --audio <dir> [--env <dir>]
         needs ffmpeg and the MP3s: writes pauses.json and screen.json
     node scripts/audit/audit-chant.mjs jobs --audio <dir> --out jobs.json [name.mp3 ...]
         writes the job list scripts/audit/align.py takes (needs --fetch's text cache)
     node scripts/audit/audit-chant.mjs collect --align <dir>
         packs align.py's outputs into alignment.json
     node scripts/audit/audit-chant.mjs decide [--write] [--verbose]
         reads the two evidence files and the marks; prints what it would change; --write
         rewrites corrections.json and AUDIT.md (repairs already heard are kept)
     node scripts/audit/audit-chant.mjs page --out <file.html>
         the listening page: every repaired or doubted stretch, playable, words lighting

   A repair is never trusted by this script: it is written with heard: false, and the data
   build lights such a verse as a whole until a person has listened to it.
   docs/modules/chant.md -> The audit. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BOOKS, parashot, parseTaps, normName, applyEdits, alignAliyah, withoutMissing, verseWords, consonants, GAP_SHORT, GAP_LONG
} from '../lib/chant-align.mjs';
import { envelope, quietLevel, pauses, pauseAt, FRAME } from './envelope.mjs';
import { reconcile, doubtful, events, tapOfWord, toEdits, median, CAP } from './reconcile.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'scripts', 'chant-sources');
const AUDIT = path.join(SRC, 'audit');
const FIX = path.join(SRC, 'corrections.json');
const MIN_PAUSE = 0.12;       // seconds of quiet that count as a pause
const BREATH = 0.25;          // a pause this long beside a verse's first mark is a breath
const GAIN_SURE = 2.0;        // seconds of disagreement an edit must remove to stand on the machine alone
const GAIN_EACH = 0.4;        // and per word it moves
const MOVED_SURE = 8;         // over at least this many words: a shorter stretch may be the alignment's own slip
const SCORE_MIN = 0.08;       // under this (median over a stretch) the alignment cannot judge

const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
const cv = ([c, v]) => c + ':' + v;
const round = (n, p = 100) => Math.round(n * p) / p;

function flag(name) { const i = process.argv.indexOf(name); return i === -1 ? null : process.argv[i + 1]; }

/* Every recording: its name, verses, word counts and marks, less the verses corrections.json
   says the recording stops short of. */
export function recordings() {
  const fixes = fs.existsSync(FIX) ? readJson(FIX).files : {};
  const labels = readJson(path.join(SRC, 'labels.json'));
  const words = readJson(path.join(SRC, 'words.json'));
  const lengths = Object.fromEntries(BOOKS.map(b => [b, words[b].map(c => c.length)]));
  const byKey = new Map(Object.keys(labels).map(name => {
    const m = /^(.+)-([1-7])\.mp3$/.exec(name);
    return [normName(m[1]) + '-' + m[2], name];
  }));
  const out = [];
  for (const p of parashot(readJson(path.join(SRC, 'aliyah.json')), lengths)) {
    for (const a of p.aliyot) {
      const name = byKey.get(p.key + '-' + a.n);
      const all = a.verses.map(([c, v]) => words[p.book][c - 1][v - 1]);
      const { verses, counts, taps } = withoutMissing(a.verses, all, parseTaps(labels[name].taps), fixes[name] && fixes[name].missing);
      const first = [];
      let at = 0;
      for (const n of counts) { first.push(at); at += n; }
      out.push({ name, id: name.replace(/\.mp3$/, ''), parasha: p.id, n: a.n, book: p.book, verses, counts, first, words: at, taps });
    }
  }
  return out;
}

/* ---------- measure ---------- */

function packPauses(list) { return list.flatMap(p => [Math.round(p.from * 100), Math.round(p.to * 100)]); }
export function unpackPauses(flat) {
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push({ from: flat[i] / 100, to: flat[i + 1] / 100 });
  return out;
}

function pauseLen(list, t) { const p = pauseAt(list, t); return p ? p.to - p.from : 0; }

/* A verse start with no breath at its mark while a neighboring mark has a long one: the
   sign of marks standing a word or two out. */
export function screen(rec, list) {
  const out = { starts: 0, breath: 0, displaced: [] };
  if (rec.taps.length !== rec.words) return out;
  for (let i = 1; i < rec.verses.length; i++) {
    const k = rec.first[i];
    out.starts++;
    const here = pauseLen(list, rec.taps[k]);
    if (here >= MIN_PAUSE) { out.breath++; continue; }
    let best = 0, where = 0;
    for (const d of [-2, -1, 1, 2]) {
      if (k + d < 1 || k + d >= rec.taps.length) continue;
      const len = pauseLen(list, rec.taps[k + d]);
      if (len > best) { best = len; where = d; }
    }
    if (best >= 0.4) out.displaced.push({ verse: cv(rec.verses[i]), by: where, pause: round(best) });
  }
  return out;
}

function measure() {
  const audio = flag('--audio'), envDir = flag('--env');
  if (!audio && !envDir) throw new Error('measure needs --audio <dir of MP3s> (and may take --env <dir> to keep the envelopes)');
  const all = {}, table = {};
  for (const rec of recordings()) {
    let env = null;
    const cached = envDir && path.join(envDir, rec.id + '.f32');
    if (cached && fs.existsSync(cached)) {
      const buf = fs.readFileSync(cached);
      env = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
    } else {
      const file = path.join(audio || '', rec.name);
      if (!audio || !fs.existsSync(file)) { console.log('no recording for ' + rec.name); continue; }
      env = envelope(file);
      if (cached) { fs.mkdirSync(envDir, { recursive: true }); fs.writeFileSync(cached, Buffer.from(env.buffer)); }
    }
    const level = quietLevel(env);
    const list = pauses(env, level, MIN_PAUSE);
    all[rec.name] = { duration: round(env.length * FRAME), level: round(level, 10), pauses: packPauses(list) };
    table[rec.name] = { duration: round(env.length * FRAME), ...screen(rec, list) };
    if (rec.taps[rec.taps.length - 1] >= env.length * FRAME) console.log('the marks of ' + rec.name + ' run past the end of its recording');
  }
  fs.mkdirSync(AUDIT, { recursive: true });
  const aligned = fs.existsSync(path.join(AUDIT, 'alignment.json')) ? readJson(path.join(AUDIT, 'alignment.json')).files : {};
  const keep = {};
  for (const name of Object.keys(all)) if (aligned[name] || flag('--keep') === 'all') keep[name] = all[name];
  writeLines(path.join(AUDIT, 'pauses.json'), { v: 1, unit: 'centiseconds, from/to pairs', minPause: MIN_PAUSE }, keep);
  writeLines(path.join(AUDIT, 'screen.json'), { v: 1, note: 'verse starts, those with a breath at their mark, and those whose breath is at a neighboring mark instead' }, table);
  const flagged = Object.entries(table).filter(([, s]) => s.displaced.length);
  console.log('measured ' + Object.keys(all).length + ' recordings; ' + flagged.length + ' have a verse start whose breath is at a neighboring mark');
  for (const [name, s] of flagged) console.log('  ' + name.padEnd(22) + s.breath + '/' + s.starts + '  ' + s.displaced.map(d => d.verse + (d.by > 0 ? '+' : '') + d.by).join(' '));
}

/* One file per line, so a change to one recording is one line of a diff. */
function writeLines(file, head, files) {
  const names = Object.keys(files);
  const body = names.map(n => '    ' + JSON.stringify(n) + ': ' + JSON.stringify(files[n])).join(',\n');
  const top = Object.entries(head).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v) + ',\n').join('');
  fs.writeFileSync(file, '{\n' + top + '  "files": {\n' + body + '\n  }\n}\n');
}

/* ---------- jobs, collect ---------- */

function textOf(book) {
  const f = path.join(SRC, '.cache', 'text', book + '.json');
  if (!fs.existsSync(f)) throw new Error('no text cache: run node scripts/build-chant-data.mjs --fetch first');
  return readJson(f);
}

function jobs() {
  const audio = flag('--audio'), out = flag('--out');
  if (!audio || !out) throw new Error('jobs needs --audio <dir> and --out <jobs.json>');
  const names = process.argv.slice(3).filter(a => /\.mp3$/.test(a));
  const text = {};
  const list = [];
  for (const rec of recordings()) {
    if (!names.includes(rec.name)) continue;
    text[rec.book] = text[rec.book] || textOf(rec.book);
    const words = [];
    for (const [c, v] of rec.verses) for (const w of verseWords(text[rec.book][c - 1][v - 1])) words.push(consonants(w));
    list.push({ id: rec.id, audio: path.join(audio, rec.name), words });
  }
  fs.writeFileSync(out, JSON.stringify(list));
  console.log(list.length + ' jobs written to ' + out);
}

function collect() {
  const dir = flag('--align');
  if (!dir) throw new Error('collect needs --align <dir of align.py outputs>');
  const files = {};
  let model = null, revision = null;
  for (const rec of recordings()) {
    const f = path.join(dir, rec.id + '.json');
    if (!fs.existsSync(f)) continue;
    const a = readJson(f);
    if (a.onsets.length !== rec.words) throw new Error(rec.name + ': ' + a.onsets.length + ' onsets for ' + rec.words + ' words');
    model = model || a.model; revision = revision || a.revision;
    if (a.model !== model || a.revision !== revision) throw new Error(rec.name + ' was aligned by another model');
    files[rec.name] = { onsets: a.onsets.map(t => Math.round(t * 100)), scores: a.scores.map(s => Math.round(s * 100)) };
  }
  fs.mkdirSync(AUDIT, { recursive: true });
  writeLines(path.join(AUDIT, 'alignment.json'), { v: 1, model, revision, unit: 'onsets in centiseconds, one per word of the text; scores in hundredths' }, files);
  console.log('alignment.json holds ' + Object.keys(files).length + ' recordings');
}

/* ---------- decide ---------- */

function verseOfWord(rec, w) {
  let i = 0;
  while (i + 1 < rec.verses.length && rec.first[i + 1] <= w) i++;
  return i;
}

/* What the marks and the machine disagree about in one recording, as events with evidence. */
export function examine(rec, machine, scores, pauseList) {
  const taps = rec.taps;
  const cheap = doubtful(taps, GAP_SHORT);
  const { pairs, offset } = reconcile(taps, machine, { cheap });
  const tapOf = tapOfWord(pairs, rec.words);
  const list = events(pairs);
  const cost = (t, w) => Math.min(CAP, Math.abs(t - machine[w] - offset));
  for (const e of list) {
    let before = 0, after = 0, moved = 0;
    for (let w = e.from; w < e.to; w++) {
      const old = w + e.shift;
      before += old >= 0 && old < taps.length ? cost(taps[old], w) : CAP;
      if (tapOf[w] !== null) after += cost(taps[tapOf[w]], w);
      if (tapOf[w] !== old) moved++;
    }
    e.gain = round(before - after);
    e.moved = moved;
    e.cheap = e.marks.filter(t => cheap.has(t));
    e.score = round(median(scores.slice(Math.max(0, e.from - 2), Math.min(scores.length, e.to + 2))));
    /* Verse starts in the stretch: was there a breath at the old mark, is there one at the new? */
    e.breath = { gained: 0, lost: 0 };
    if (pauseList) {
      for (let i = 1; i < rec.verses.length; i++) {
        const w = rec.first[i];
        if (w < e.from || w >= e.to) continue;
        const old = w + e.shift;
        if (tapOf[w] === null || tapOf[w] === old || old < 0 || old >= taps.length) continue;
        const was = pauseLen(pauseList, taps[old]), now = pauseLen(pauseList, taps[tapOf[w]]);
        if (was < MIN_PAUSE && now >= BREATH) e.breath.gained++;
        if (now < MIN_PAUSE && was >= BREATH) e.breath.lost++;
      }
    }
    const sure = e.score >= SCORE_MIN;
    if (e.net !== 0) e.accept = 'count';
    else if (e.cheap.length && e.gain > 0.15) e.accept = 'doubtful mark';
    else if (sure && e.moved >= MOVED_SURE && e.gain >= GAIN_EACH * e.moved && e.breath.lost <= e.breath.gained) e.accept = 'alignment';
    else if (sure && e.gain > 0.3 && e.breath.gained > 0 && e.breath.lost === 0) e.accept = 'breath';
    else if (e.gain >= GAIN_SURE) e.accept = 'maybe';
    else e.accept = null;
  }
  return { pairs, offset, list, tapOf, cheap };
}

function whyOf(e) {
  if (e.marks.length + e.words.length > 4) return 'the marks do not follow the singing here';
  if (e.net > 0) return 'a mark that is no word';
  if (e.net < 0) return 'a word with no mark';
  if (e.cheap.length) return 'a double or misplaced mark, and a word nearby with none';
  return 'marks standing one word out';
}

function decideOne(rec, machine, scores, pauseList, verbose) {
  const x = examine(rec, machine, scores, pauseList);
  const repairs = [], ignored = [];
  for (const e of x.list) {
    const edits = toEdits(e, x.pairs, rec.taps, machine, x.offset).map(({ word, ...rest }) => rest);
    const lo = verseOfWord(rec, Math.max(0, Math.min(rec.words - 1, e.from) - 1));
    const hi = verseOfWord(rec, Math.min(rec.words - 1, e.to));
    const row = {
      verses: [cv(rec.verses[lo]), cv(rec.verses[hi])], why: whyOf(e), heard: false, edits,
      evidence: { by: e.accept, moved: e.moved, gain: e.gain, score: e.score, breath: e.breath }
    };
    if (e.accept === 'maybe') {
      /* The alignment alone, over a few words: as likely its slip as the marks'. The marks are
         kept, the verses wait for a listener, and the change is kept as a suggestion. */
      row.why = 'the alignment hears these marks one word out; the marks are kept';
      row.maybe = row.edits;
      row.edits = [];
    }
    if (e.accept) repairs.push(row); else ignored.push(row);
  }
  /* Marks at the very start or end that are no word: no verse is in doubt because of them, so
     the entry names none and carries no `heard` (that word is a listener's alone). */
  for (const r of repairs) {
    const only = r.edits.length === 1 ? r.edits[0] : null;
    if (only && (only.op === 'end' || (only.op === 'delete' && only.at === 0 && rec.taps[0] === 0))) {
      delete r.heard;
      r.why = only.op === 'end' ? 'the last mark is the end of the last word' : 'a first mark at 0:00 that is no word';
      r.verses = null;
    }
  }
  if (verbose) {
    for (const r of repairs) console.log('    ' + (r.maybe ? '~' : '+') + ' ' + (r.verses ? r.verses.join(' to ') : 'no verse') + '  ' + r.why + '  ' + (r.edits.length > 6 ? r.edits.length + ' edits' : JSON.stringify(r.maybe || r.edits)) + '  ' + JSON.stringify(r.evidence));
    for (const r of ignored) console.log('    - ' + r.verses.join(' to ') + '  ' + JSON.stringify(r.evidence) + ' ' + r.edits.length + ' edits');
  }
  return { repairs, ignored, offset: x.offset };
}

/* After the repairs: a verse whose marks still disagree with the alignment, word after word
   in one direction or through most of the verse, is in doubt, where the alignment can judge. */
function doubts(rec, machine, scores, offset, repairs) {
  const t = applyEdits(rec.taps, repairs.flatMap(r => r.edits || [])).taps;
  if (t.length !== rec.words) throw new Error(rec.name + ': ' + t.length + ' marks for ' + rec.words + ' words after the repairs');
  const out = [], blind = [];
  for (let i = 0; i < rec.verses.length; i++) {
    const n = rec.counts[i], at = rec.first[i];
    const d = [];
    for (let k = 0; k < n; k++) d.push(t[at + k] - machine[at + k] - offset);
    let run = 0, best = 0, sign = 0;
    for (const x of d) {
      const s = Math.abs(x) >= 0.4 ? Math.sign(x) : 0;
      if (s !== 0 && s === sign) run++; else { run = s !== 0 ? 1 : 0; sign = s; }
      best = Math.max(best, run);
    }
    const med = median(d.map(Math.abs));
    if (!(best >= 4 || (n >= 3 && med >= 0.4))) continue;
    const score = median(scores.slice(at, at + n));
    (score >= SCORE_MIN ? out : blind).push({ verse: i, run: best, median: round(med), score: round(score) });
  }
  return { out, blind };
}

function decide() {
  const verbose = process.argv.includes('--verbose'), write = process.argv.includes('--write');
  const alignment = readJson(path.join(AUDIT, 'alignment.json'));
  const pauseFile = readJson(path.join(AUDIT, 'pauses.json'));
  const old = fs.existsSync(FIX) ? readJson(FIX) : { files: {} };
  const files = {};
  const report = [];
  for (const rec of recordings()) {
    const a = alignment.files[rec.name];
    if (!a) continue;
    const machine = a.onsets.map(n => n / 100), scores = a.scores.map(n => n / 100);
    const pauseList = pauseFile.files[rec.name] ? unpackPauses(pauseFile.files[rec.name].pauses) : null;
    if (verbose) console.log(rec.name + '  marks ' + rec.taps.length + ' words ' + rec.words);
    const d = decideOne(rec, machine, scores, pauseList, verbose);
    const before = old.files[rec.name];
    const fix = { repairs: d.repairs };
    const still = doubts(rec, machine, scores, d.offset, d.repairs);
    for (const s of still.out) {
      if (fix.repairs.some(r => r.verses && covers(rec, r.verses, s.verse))) continue;
      const verse = cv(rec.verses[s.verse]);
      fix.repairs.push({ verses: [verse, verse], why: 'the marks and the alignment disagree here; the marks are kept', heard: false, edits: [], evidence: { by: 'doubt', run: s.run, median: s.median, score: s.score } });
      if (verbose) console.log('    ? ' + verse + '  ' + JSON.stringify(s));
    }
    /* Verses the build would hold back for a very short or very long step between two marks,
       where nothing above found a slip: a listener settles those too. */
    const fixed = applyEdits(rec.taps, fix.repairs.flatMap(r => r.edits)).taps;
    let first = 0;
    rec.verses.forEach((v, i) => {
      const o = fixed.slice(first, first + rec.counts[i]);
      first += rec.counts[i];
      if (fix.repairs.some(r => r.verses && covers(rec, r.verses, i))) return;
      let found = null;
      for (let k = 1; k < o.length; k++) {
        const gap = o[k] - o[k - 1];
        if (gap > GAP_LONG) found = found || { kind: 'long', gap: round(gap) };
        else if (gap > 0 && gap < GAP_SHORT) found = found || { kind: 'short', gap: round(gap) };
      }
      if (!found) return;
      fix.repairs.push({
        verses: [cv(v), cv(v)], heard: false, edits: [],
        why: found.kind === 'long' ? 'two marks ' + found.gap + ' s apart: a long note, or a mark missing; the marks are kept' : 'two marks ' + Math.round(found.gap * 1000) + ' ms apart: two words sung as one, or a double mark; the marks are kept',
        evidence: { by: 'check', kind: found.kind, gap: found.gap }
      });
      if (verbose) console.log('    ! ' + cv(v) + '  ' + JSON.stringify(found));
    });
    if (verbose) for (const s of still.blind) console.log('    (the alignment cannot judge ' + cv(rec.verses[s.verse]) + ' ' + JSON.stringify(s) + ')');
    /* In reading order, and keeping what a person has already decided. */
    const order = r => (r.verses ? rec.verses.findIndex(v => cv(v) === r.verses[0]) : -1);
    fix.repairs.sort((x, y) => order(x) - order(y));
    if (before) {
      for (const r of fix.repairs) {
        const same = (before.repairs || []).find(o => !o.by && JSON.stringify(o.edits) === JSON.stringify(r.edits) && JSON.stringify(o.maybe) === JSON.stringify(r.maybe) && JSON.stringify(o.verses) === JSON.stringify(r.verses));
        if (same && r.verses) { r.heard = same.heard; if (same.note) r.note = same.note; }
      }
      for (const o of before.repairs || []) if (o.by === 'hand') fix.repairs.push(o);
      for (const key of ['demote', 'missing', 'note']) if (before[key]) fix[key] = before[key];
    }
    if (!fix.repairs.length) delete fix.repairs;
    if (fix.repairs || fix.demote || fix.missing) files[rec.name] = fix;
    report.push({ rec, fix, ignored: d.ignored, blind: still.blind });
  }
  /* What a person wrote for a recording that was never aligned stays too. */
  for (const [name, o] of Object.entries(old.files)) if (!alignment.files[name]) files[name] = o;
  const all = Object.values(files).flatMap(f => f.repairs || []);
  console.log(Object.keys(alignment.files).length + ' recordings examined: ' + all.filter(r => r.edits.length).length + ' repairs, ' + all.filter(r => r.maybe).length + ' suggestions and ' +
    all.filter(r => !r.edits.length && !r.maybe).length + ' verses in doubt, in ' + Object.keys(files).length + ' recordings; ' + all.filter(r => r.verses && !r.heard).length + ' stretches to listen to');
  if (!write) return;
  const text = '{\n  "v": 1,\n  "note": "Written by scripts/audit/audit-chant.mjs decide --write. heard is set by a person who has listened; a repair with by: hand, and every demote entry, is kept as it is.",\n  "files": {\n' +
    Object.keys(files).map(n => '    ' + JSON.stringify(n) + ': ' + pretty(files[n])).join(',\n') + '\n  }\n}\n';
  fs.writeFileSync(FIX, text);
  fs.writeFileSync(path.join(AUDIT, 'AUDIT.md'), auditReport(report, alignment));
  console.log('wrote corrections.json and audit/AUDIT.md');
}

function covers(rec, range, verseIndex) {
  const at = s => rec.verses.findIndex(v => cv(v) === s);
  return verseIndex >= at(range[0]) && verseIndex <= at(range[1]);
}

function pretty(fix) {
  const rows = [];
  for (const key of ['note', 'missing']) if (fix[key]) rows.push('      ' + JSON.stringify(key) + ': ' + JSON.stringify(fix[key]));
  for (const key of ['repairs', 'demote']) {
    if (!fix[key]) continue;
    rows.push('      ' + JSON.stringify(key) + ': [\n' + fix[key].map(r => '        ' + JSON.stringify(r)).join(',\n') + '\n      ]');
  }
  return '{\n' + rows.join(',\n') + '\n    }';
}

function auditReport(report, alignment) {
  const screenFile = path.join(AUDIT, 'screen.json');
  const table = fs.existsSync(screenFile) ? readJson(screenFile).files : {};
  const out = [];
  out.push('# Chant-along timing audit');
  out.push('');
  out.push('Written by `node scripts/audit/audit-chant.mjs decide --write`; do not edit. How to read it: `docs/modules/chant.md` -> *The audit*.');
  out.push('');
  out.push('Alignment model: `' + alignment.model + '` at `' + alignment.revision + '`. ' + report.length + ' recordings were aligned.');
  out.push('');
  const range = r => (r.verses ? r.verses[0] + (r.verses[1] !== r.verses[0] ? ' to ' + r.verses[1] : '') : 'none');
  const editText = list => list.map(e => e.op + ' ' + (e.at !== undefined ? e.at : e.before + ' @' + e.t)).join(', ');
  const breaths = e => (e.breath ? ', breaths +' + e.breath.gained + ' -' + e.breath.lost : '');
  const evidence = e => (!e ? 'by hand' : e.by === 'check' ? 'two marks ' + e.gap + ' s apart (' + e.kind + ')' : e.by === 'doubt' ? e.run + ' words running, median ' + e.median + ' s apart, score ' + e.score :
    (e.by || 'none') + ', ' + e.moved + ' words moved, ' + e.gain + ' s closer' + breaths(e));
  const heard = r => (!r.verses ? 'no verse' : r.heard ? 'yes' : 'no');
  const rows = pick => report.flatMap(({ rec, fix }) => (fix.repairs || []).filter(pick).map(r => ({ rec, r })));
  out.push('## Repairs (applied; lit word by word once heard)');
  out.push('');
  out.push('| Recording | Verses | What | Edits | Evidence | Heard |');
  out.push('|---|---|---|---|---|---|');
  for (const { rec, r } of rows(r => r.edits.length)) out.push('| ' + rec.name + ' | ' + range(r) + ' | ' + r.why + ' | ' + editText(r.edits) + ' | ' + evidence(r.evidence) + ' | ' + heard(r) + ' |');
  out.push('');
  out.push('## Suggestions (not applied; the marks are kept)');
  out.push('');
  out.push('| Recording | Verses | Suggested edits | Evidence | Heard |');
  out.push('|---|---|---|---|---|');
  for (const { rec, r } of rows(r => !r.edits.length && r.maybe)) out.push('| ' + rec.name + ' | ' + range(r) + ' | ' + editText(r.maybe) + ' | ' + evidence(r.evidence) + ' | ' + heard(r) + ' |');
  out.push('');
  out.push('## Verses in doubt (no edit fits; lit as a whole until heard)');
  out.push('');
  out.push('| Recording | Verse | Evidence | Heard |');
  out.push('|---|---|---|---|');
  for (const { rec, r } of rows(r => !r.edits.length && !r.maybe)) out.push('| ' + rec.name + ' | ' + range(r) + ' | ' + evidence(r.evidence) + ' | ' + heard(r) + ' |');
  for (const { rec, fix } of report) for (const d of fix.demote || []) out.push('| ' + rec.name + ' | ' + d.verses[0] + ' | ' + d.why + ' | listed |');
  out.push('');
  out.push('## Not in the recording');
  out.push('');
  for (const { rec, fix } of report) if (fix.missing) out.push('- ' + rec.name + ': ' + fix.missing.join(', ') + (fix.note ? ' (' + fix.note + ')' : ''));
  out.push('');
  out.push('## Disagreements taken for alignment noise (no change)');
  out.push('');
  out.push('| Recording | Verses | Words | Closer by | Breaths |');
  out.push('|---|---|---|---|---|');
  for (const { rec, ignored } of report) for (const r of ignored) out.push('| ' + rec.name + ' | ' + range(r) + ' | ' + r.evidence.moved + ' | ' + r.evidence.gain + ' s | ' + (r.evidence.breath ? '+' + r.evidence.breath.gained + ' -' + r.evidence.breath.lost : '') + ' |');
  out.push('');
  out.push('## Where the alignment cannot judge');
  out.push('');
  out.push('Verses whose marks are far from the alignment while its own score is too low to count: ' + (report.flatMap(({ rec, blind }) => blind.map(b => rec.name.replace('.mp3', '') + ' ' + cv(rec.verses[b.verse]))).join('; ') || 'none') + '.');
  out.push('');
  out.push('## Every recording: breaths at verse starts');
  out.push('');
  const names = Object.keys(table);
  const total = names.reduce((n, k) => n + table[k].starts, 0), breath = names.reduce((n, k) => n + table[k].breath, 0);
  out.push(names.length + ' recordings, ' + total + ' verse starts, ' + breath + ' with a breath at their mark. Verse starts whose breath is at a neighboring mark instead:');
  out.push('');
  out.push('| Recording | Aligned | Verse starts (mark the breath is at) |');
  out.push('|---|---|---|');
  for (const n of names) if (table[n].displaced.length) out.push('| ' + n + ' | ' + (alignment.files[n] ? 'yes' : 'no') + ' | ' + table[n].displaced.map(d => d.verse + ' (' + (d.by > 0 ? '+' : '') + d.by + ')').join(', ') + ' |');
  out.push('');
  return out.join('\n');
}

/* ---------- the listening page ---------- */

function page() {
  const out = flag('--out');
  if (!out) throw new Error('page needs --out <file.html>');
  const fixes = readJson(FIX).files;
  const source = readJson(path.join(SRC, 'SOURCE.json'));
  const base = 'https://raw.githubusercontent.com/rneiss/PocketTorah/' + source.pockettorah.commit + '/data/audio/';
  const text = {};
  const items = [];
  for (const rec of recordings()) {
    const fix = fixes[rec.name];
    if (!fix || !fix.repairs) continue;
    text[rec.book] = text[rec.book] || textOf(rec.book);
    /* The marks with a given set of repairs trusted, or null where they do not fit the words. */
    const timed = repairs => {
      try {
        const r = alignAliyah({ verses: rec.verses, counts: rec.counts, taps: rec.taps, fix: { repairs: repairs.map(x => ({ ...x, heard: true })) } });
        return r.verses ? r : null;
      } catch (e) { return null; }
    };
    const slice = (r, a, b) => {
      const list = [];
      for (let i = a; i <= b; i++) list.push({ onsets: r.verses[i].onsets.map(t => round(t)), end: i + 1 < r.verses.length ? round(r.verses[i + 1].start) : (r.end === null ? null : round(r.end)) });
      return list;
    };
    const all = timed(fix.repairs);
    if (!all) throw new Error(rec.name + ' does not align after its repairs');
    fix.repairs.forEach((x, i) => {
      if (!x.verses || x.heard) return;
      const a = rec.verses.findIndex(v => cv(v) === x.verses[0]), b = rec.verses.findIndex(v => cv(v) === x.verses[1]);
      const versions = [];
      if (x.edits.length) {
        versions.push({ label: 'Repaired', say: 'repaired', times: slice(all, a, b) });
        const without = timed(fix.repairs.filter(y => y !== x));
        if (without) versions.push({ label: 'As PocketTorah marked it', say: 'as PocketTorah marked it', times: slice(without, a, b) });
      } else {
        versions.push({ label: 'As PocketTorah marked it', say: 'as PocketTorah marked it', times: slice(all, a, b) });
        const withIt = x.maybe ? timed(fix.repairs.concat([{ edits: x.maybe }])) : null;
        if (withIt) versions.push({ label: 'With the suggested change', say: 'with the suggested change', times: slice(withIt, a, b) });
      }
      const verses = [];
      for (let k = a; k <= b; k++) { const [c, v] = rec.verses[k]; verses.push({ ref: rec.book + ' ' + c + ':' + v, words: verseWords(text[rec.book][c - 1][v - 1]) }); }
      items.push({
        key: rec.name + ' ' + x.verses.join('-') + ' #' + i, file: rec.name,
        title: rec.parasha + ' ' + rec.n + ': ' + rec.book + ' ' + x.verses[0] + (x.verses[1] !== x.verses[0] ? ' to ' + x.verses[1] : ''),
        why: x.why, verses, versions
      });
    });
  }
  fs.writeFileSync(out, listeningPage(items, base));
  console.log(items.length + ' stretches on ' + out);
}

function listeningPage(items, base) {
  const data = JSON.stringify({ base, items }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Chant-along: verses to listen to</title>
<style>
  :root { color-scheme: light dark; --ink: #1c1c1c; --paper: #fafaf7; --line: #d6d3c8; --lit: #ffe066; --lit-ink: #141414; --accent: #1f4e79; }
  @media (prefers-color-scheme: dark) { :root { --ink: #ececec; --paper: #1a1a1a; --line: #444; --lit: #8a6a00; --lit-ink: #fff; --accent: #8ab8e6; } }
  body { font: 16px/1.5 system-ui, sans-serif; color: var(--ink); background: var(--paper); margin: 0 auto; max-width: 54rem; padding: 1rem; }
  h1 { font-size: 1.4rem; margin-block: 0.5rem; }
  .item { border: 1px solid var(--line); border-radius: 8px; padding: 0.75rem 1rem; margin-block: 1rem; }
  .item h2 { font-size: 1.05rem; margin: 0; }
  .why { opacity: 0.8; font-size: 0.9rem; margin-block: 0.25rem 0.5rem; }
  .verse { direction: rtl; font: 1.7rem/2.1 "SBL Hebrew", "Ezra SIL", "Frank Ruhl Libre", "Times New Roman", serif; margin-block: 0.25rem; }
  .verse .ref { direction: ltr; unicode-bidi: isolate; font: 0.8rem system-ui, sans-serif; opacity: 0.7; margin-inline-end: 0.5rem; }
  .w { padding: 0.1em 0.12em; border-radius: 4px; }
  .w.on { background: var(--lit); color: var(--lit-ink); }
  .row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-block-start: 0.5rem; }
  button, select, input[type=text] { font: inherit; padding: 0.35rem 0.7rem; border-radius: 6px; border: 1px solid var(--line); background: transparent; color: inherit; }
  button { cursor: pointer; }
  button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  button[aria-pressed=true] { background: var(--accent); color: var(--paper); border-color: var(--accent); }
  input[type=text] { flex: 1 1 14rem; }
  textarea { inline-size: 100%; min-block-size: 8rem; font: 0.85rem ui-monospace, monospace; box-sizing: border-box; }
  .done { opacity: 0.75; }
  #count { font-weight: 600; }
</style>
<h1>Chant-along: verses to listen to</h1>
<p>Each box is a stretch of PocketTorah's recording where the word timings were repaired or are in doubt. Press <b>Play</b> and watch the words light: it is right when each word lights as it is sung. Where a box has two versions, A and B, say which one is right, or neither. A note helps ("one word late from the 4th word"). When you are done, press <b>Copy results</b> and paste them back to Claude. Your answers are kept in this browser until then. The sound comes from PocketTorah on GitHub, so this page needs the internet.</p>
<p class="row"><span id="count"></span> <label>Speed <select id="speed"><option value="0.75">0.75</option><option value="1" selected>1</option><option value="1.25">1.25</option></select></label> <button id="copy" type="button">Copy results</button></p>
<textarea id="out" readonly aria-label="Results"></textarea>
<div id="list"></div>
<script>
(function () {
  'use strict';
  var DATA = ${data};
  var KEY = 'chantListening1';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  var audio = new Audio();
  audio.preload = 'none';
  var playing = null, raf = 0;
  var list = document.getElementById('list');

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* kept on the page only */ } results(); }

  function results() {
    var rows = DATA.items.map(function (it) {
      var s = saved[it.key];
      return it.key + ': ' + (s && s.mark ? s.mark : 'not heard') + (s && s.note ? ' | ' + s.note : '');
    });
    document.getElementById('out').value = rows.join('\\n');
    var heard = DATA.items.filter(function (it) { return saved[it.key] && saved[it.key].mark; }).length;
    document.getElementById('count').textContent = heard + ' of ' + DATA.items.length + ' heard';
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    audio.pause();
    if (playing) { playing.view.spans.forEach(function (s) { s.classList.remove('on'); }); playing.button.textContent = playing.label; }
    playing = null;
  }

  function tick() {
    raf = 0;
    if (!playing) return;
    var t = audio.currentTime, lit = -1;
    for (var i = 0; i < playing.times.length; i++) if (playing.times[i] <= t) lit = i;
    playing.view.spans.forEach(function (s, k) { s.classList.toggle('on', k === lit); });
    if (t >= playing.end || audio.ended) { stop(); return; }
    raf = requestAnimationFrame(tick);
  }

  function play(view, version, button) {
    var same = playing && playing.button === button;
    stop();
    if (same) return;
    var times = [], end = 0;
    version.times.forEach(function (v) {
      v.onsets.forEach(function (t) { times.push(t); });
      end = v.end === null || v.end === undefined ? v.onsets[v.onsets.length - 1] + 4 : v.end;
    });
    var url = DATA.base + view.item.file;
    if (audio.dataset.url !== url) { audio.src = url; audio.dataset.url = url; }
    playing = { view: view, times: times, end: end, button: button, label: button.textContent };
    button.textContent = 'Stop';
    var go = function () {
      audio.playbackRate = Number(document.getElementById('speed').value) || 1;
      audio.currentTime = Math.max(0, times[0] - 1);
      audio.play().then(function () { if (playing && playing.button === button) raf = requestAnimationFrame(tick); }, function () { stop(); });
    };
    if (audio.readyState >= 1) go(); else { audio.addEventListener('loadedmetadata', go, { once: true }); audio.load(); }
  }

  DATA.items.forEach(function (it) {
    var box = el('section', 'item');
    box.appendChild(el('h2', '', it.title));
    box.appendChild(el('p', 'why', it.why));
    var view = { item: it, spans: [] };
    it.verses.forEach(function (v) {
      var p = el('p', 'verse');
      p.lang = 'he';
      p.appendChild(el('span', 'ref', v.ref));
      v.words.forEach(function (w) {
        var s = el('span', 'w', w);
        p.appendChild(s);
        p.appendChild(document.createTextNode(' '));
        view.spans.push(s);
      });
      box.appendChild(p);
    });
    var two = it.versions.length > 1;
    var row = el('div', 'row');
    it.versions.forEach(function (version, k) {
      var b = el('button', '', 'Play ' + (two ? (k === 0 ? 'A' : 'B') + ': ' : '') + version.say);
      b.type = 'button';
      b.addEventListener('click', function () { play(view, version, b); });
      row.appendChild(b);
    });
    box.appendChild(row);
    row = el('div', 'row');
    var names = two ? ['A is right', 'B is right', 'Neither'] : ['Right', 'Wrong'];
    var marks = names.map(function (name) {
      var b = el('button', '', name);
      b.type = 'button';
      b.addEventListener('click', function () {
        var s = saved[it.key] = saved[it.key] || {};
        s.mark = s.mark === name ? '' : name;
        paint();
        save();
      });
      row.appendChild(b);
      return b;
    });
    var note = el('input');
    note.type = 'text';
    note.placeholder = 'Note (optional)';
    note.setAttribute('aria-label', 'Note for ' + it.title);
    note.value = (saved[it.key] && saved[it.key].note) || '';
    note.addEventListener('input', function () { (saved[it.key] = saved[it.key] || {}).note = note.value; save(); });
    row.appendChild(note);
    function paint() {
      var mark = saved[it.key] && saved[it.key].mark;
      marks.forEach(function (b) { b.setAttribute('aria-pressed', String(b.textContent === mark)); });
      box.classList.toggle('done', !!mark);
    }
    paint();
    box.appendChild(row);
    list.appendChild(box);
  });
  document.getElementById('speed').addEventListener('change', function () { audio.playbackRate = Number(this.value) || 1; });
  document.getElementById('copy').addEventListener('click', function () {
    var out = document.getElementById('out');
    out.select();
    if (navigator.clipboard) navigator.clipboard.writeText(out.value).catch(function () {});
  });
  results();
})();
</script>
</html>
`;
}

/* ---------- */

function main() {
  const cmd = process.argv[2];
  if (cmd === 'measure') measure();
  else if (cmd === 'jobs') jobs();
  else if (cmd === 'collect') collect();
  else if (cmd === 'decide') decide();
  else if (cmd === 'page') page();
  else { console.error('usage: node scripts/audit/audit-chant.mjs measure | jobs | collect | decide | page   (see the head of this file)'); process.exit(1); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
