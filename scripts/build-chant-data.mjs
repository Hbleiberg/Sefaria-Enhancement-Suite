/* Builds the chant-along timing table that ships in data/pockettorah/.

     node scripts/build-chant-data.mjs --fetch    developer only, needs the network: reads
                                                   PocketTorah's tap files and aliyah table at one
                                                   commit and Sefaria's Torah text, and rewrites
                                                   scripts/chant-sources/
     node scripts/build-chant-data.mjs            writes data/pockettorah/ from the committed sources
     node scripts/build-chant-data.mjs --check    fails if data/pockettorah/ differs from a rebuild
     node scripts/build-chant-data.mjs --report   also prints every verse that is not word-timed

   Only --fetch touches the network. What the table holds and why: docs/modules/chant.md. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  BOOKS, CHAPTERS, AUDIO_NAME, verseWords, oddCharacters, parseTaps, normName, parashot,
  alignAliyah, withoutMissing, chapterRuns, encodeVerse, writeParasha, cs
} from './lib/chant-align.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'scripts', 'chant-sources');
const CACHE = path.join(SRC, '.cache');
const OUT = path.join(ROOT, 'data', 'pockettorah');
const UPSTREAM = 'https://github.com/rneiss/PocketTorah';
const VERSION = 'Miqra according to the Masorah';

const args = new Set(process.argv.slice(2));
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- --fetch ---------- */

function git(cwd, ...a) { return execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }); }

function curl(url) {
  return execFileSync('curl', ['-sS', '--fail', '--max-time', '60', '-A', 'chant-data-build', url], { maxBuffer: 1 << 26 });
}

export function textCachePath(book) { return path.join(CACHE, 'text', book + '.json'); }

async function fetchText(book) {
  const file = textCachePath(book);
  if (fs.existsSync(file)) return readJson(file);
  const chapters = [];
  for (let c = 1; c <= CHAPTERS[book]; c++) {
    const url = 'https://www.sefaria.org/api/v3/texts/' + book + '.' + c + '?version=' + encodeURIComponent('hebrew|' + VERSION);
    let body = null;
    for (let tries = 0; ; tries++) {
      try { body = JSON.parse(curl(url).toString('utf8')); break; }
      catch (e) { if (tries === 3) throw e; await sleep(1500 * (tries + 1)); }
    }
    const v = body.versions && body.versions[0];
    if (!v || v.versionTitle !== VERSION || !Array.isArray(v.text) || !v.text.length || v.text.some(t => typeof t !== 'string' || !t)) {
      throw new Error('unexpected answer for ' + book + ' ' + c);
    }
    chapters.push(v.text);
    process.stdout.write('\r  ' + book + ' ' + c + '/' + CHAPTERS[book] + '   ');
    await sleep(120);
  }
  process.stdout.write('\n');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(chapters));
  return chapters;
}

async function fetchSources() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ses-pockettorah-'));
  try {
    console.log('PocketTorah: reading the file list (no audio is downloaded)');
    git(tmp, 'clone', '--quiet', '--filter=blob:none', '--no-checkout', '--depth', '1', UPSTREAM, 'pt');
    const repo = path.join(tmp, 'pt');
    const commit = git(repo, 'rev-parse', 'HEAD').trim();
    const tree = git(repo, '-c', 'core.quotepath=off', 'ls-tree', '-r', 'HEAD', '--name-only').split('\n');
    git(repo, 'sparse-checkout', 'init', '--no-cone');
    git(repo, 'sparse-checkout', 'set', '/data/aliyah.json', '/data/torah/labels/');
    git(repo, 'checkout', '--quiet', 'HEAD');

    const aliyahBytes = fs.readFileSync(path.join(repo, 'data', 'aliyah.json'));
    const aliyah = JSON.parse(aliyahBytes.toString('utf8').replace(/^﻿/, ''));
    const audio = new Map();
    for (const f of tree) {
      const m = /^data\/audio\/(.+)-([1-7])\.mp3$/.exec(f);
      if (m) audio.set(normName(m[1]) + '-' + m[2], path.basename(f));
    }
    const labelDir = path.join(repo, 'data', 'torah', 'labels');
    const labels = new Map();
    for (const f of fs.readdirSync(labelDir)) {
      const m = /^(.+)-([1-7])\.txt$/.exec(f);
      if (!m) continue;
      const key = normName(m[1]) + '-' + m[2];
      if (labels.has(key)) throw new Error('two label files for ' + key);
      labels.set(key, f);
    }
    const files = {};
    const hashes = { 'data/aliyah.json': sha256(aliyahBytes) };
    for (const p of aliyah.parshiot.parsha) {
      for (let n = 1; n <= 7; n++) {
        const key = normName(p._id) + '-' + n;
        const mp3 = audio.get(key);
        const label = labels.get(key);
        if (!mp3 || !label) throw new Error('no audio or label file for ' + p._id + ' ' + n);
        if (!AUDIO_NAME.test(mp3)) throw new Error('unexpected audio file name ' + mp3);
        const bytes = fs.readFileSync(path.join(labelDir, label));
        hashes['data/torah/labels/' + label] = sha256(bytes);
        files[mp3] = { label, taps: bytes.toString('utf8').trim() };
      }
    }
    if (Object.keys(files).length !== 378) throw new Error('expected 378 aliyot, found ' + Object.keys(files).length);

    console.log('Sefaria: reading the Torah text (' + VERSION + ')');
    const words = {};
    const odd = {};
    for (const book of BOOKS) {
      const chapters = await fetchText(book);
      words[book] = chapters.map((verses, ci) => verses.map((html, vi) => {
        for (const ch of oddCharacters(html)) (odd[ch] = odd[ch] || []).push(book + ' ' + (ci + 1) + ':' + (vi + 1));
        const n = verseWords(html).length;
        if (!n) throw new Error('no words in ' + book + ' ' + (ci + 1) + ':' + (vi + 1));
        return n;
      }));
    }

    fs.mkdirSync(SRC, { recursive: true });
    fs.writeFileSync(path.join(SRC, 'aliyah.json'), aliyahBytes);
    fs.writeFileSync(path.join(SRC, 'labels.json'), '{\n' + Object.keys(files).map(k => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(files[k])).join(',\n') + '\n}\n');
    fs.writeFileSync(path.join(SRC, 'words.json'), '{\n' + BOOKS.map(b => '  ' + JSON.stringify(b) + ': [\n' + words[b].map(c => '    ' + JSON.stringify(c)).join(',\n') + '\n  ]').join(',\n') + '\n}\n');
    fs.writeFileSync(path.join(SRC, 'SOURCE.json'), JSON.stringify({
      pockettorah: { repository: UPSTREAM, commit, license: 'CC BY-SA 4.0', audio: 'data/audio/', labels: 'data/torah/labels/' },
      sefaria: { api: 'https://www.sefaria.org/api/v3/texts/', version: VERSION, verses: BOOKS.reduce((n, b) => n + words[b].reduce((m, c) => m + c.length, 0), 0) },
      oddCharacters: Object.fromEntries(Object.entries(odd).map(([ch, refs]) => ['U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'), refs.length])),
      sha256: hashes
    }, null, 2) + '\n');
    console.log('wrote scripts/chant-sources/ from ' + UPSTREAM + ' at ' + commit);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/* ---------- the build ---------- */

export function loadSources() {
  const aliyah = readJson(path.join(SRC, 'aliyah.json'));
  const labels = readJson(path.join(SRC, 'labels.json'));
  const words = readJson(path.join(SRC, 'words.json'));
  const fixFile = path.join(SRC, 'corrections.json');
  const corrections = fs.existsSync(fixFile) ? readJson(fixFile) : { v: 1, files: {} };
  const lengths = Object.fromEntries(BOOKS.map(b => [b, words[b].map(c => c.length)]));
  const byKey = new Map(Object.keys(labels).map(name => {
    const m = /^(.+)-([1-7])\.mp3$/.exec(name);
    return [normName(m[1]) + '-' + m[2], name];
  }));
  return { aliyah, labels, words, corrections, lengths, byKey };
}

export function buildAll(src) {
  const list = parashot(src.aliyah, src.lengths);
  const report = { aliyot: 0, aligned: 0, unaligned: [], verses: 0, timed: 0, whole: [], missing: [], unplayable: 0, words: 0 };
  const files = {};
  const index = [];
  const seen = new Set();
  for (const p of list) {
    const out = { id: p.id, book: p.book, aliyot: [] };
    for (const a of p.aliyot) {
      const name = src.byKey.get(p.key + '-' + a.n);
      if (!name) throw new Error('no tap file for ' + p.id + ' ' + a.n);
      const fix = src.corrections.files[name];
      const counts = a.verses.map(([c, v]) => {
        const n = src.words[p.book][c - 1] && src.words[p.book][c - 1][v - 1];
        if (!n) throw new Error('no word count for ' + p.book + ' ' + c + ':' + v);
        const key = p.book + ' ' + c + ':' + v;
        if (seen.has(key)) throw new Error(key + ' is in two aliyot');
        seen.add(key);
        return n;
      });
      const kept = withoutMissing(a.verses, counts, parseTaps(src.labels[name].taps), fix && fix.missing);
      for (const [c, v] of kept.dropped) report.missing.push({ ref: p.book + ' ' + c + ':' + v, aliyah: p.id + ' ' + a.n });
      const r = alignAliyah({ verses: kept.verses, counts: kept.counts, taps: kept.taps, fix });
      const end = r.end !== null ? r.end : kept.end;
      report.aliyot++;
      report.verses += a.verses.length;
      report.words += r.words;
      const row = { n: a.n, audio: name, chapters: chapterRuns(kept.verses), end: end === null ? null : cs(end), verses: null };
      if (!r.verses) {
        report.unaligned.push({ id: p.id + ' ' + a.n, file: name, problems: r.problems });
        report.unplayable += kept.verses.length;
      } else {
        report.aligned++;
        row.verses = r.verses.map(v => {
          const enc = encodeVerse(v);
          if (Array.isArray(enc)) report.timed++;
          else report.whole.push({ ref: p.book + ' ' + v.c + ':' + v.v, aliyah: p.id + ' ' + a.n, why: v.why || 'rounding' });
          return enc;
        });
      }
      out.aliyot.push(row);
    }
    const file = p.id.replace(/[^A-Za-z]+/g, '') + '.json';
    if (files[file]) throw new Error('two parashot would be written to ' + file);
    files[file] = writeParasha(out);
    index.push({ id: p.id, file, book: p.book, from: p.from, to: p.to });
  }
  const total = BOOKS.reduce((n, b) => n + src.words[b].reduce((m, c) => m + c.length, 0), 0);
  if (seen.size !== total) throw new Error('the aliyot cover ' + seen.size + ' verses, the text has ' + total);
  files['index.json'] = '[\n' + index.map(r => '  ' + JSON.stringify(r)).join(',\n') + '\n]\n';
  return { files, report };
}

function printReport(report, full) {
  console.log('chant data: ' + report.aligned + ' of ' + report.aliyot + ' aliyot aligned, ' + report.timed + ' of ' + report.verses +
    ' verses word-timed, ' + report.whole.length + ' lit as a whole, ' + report.missing.length + ' not in their recording, ' + report.unplayable + ' in unaligned aliyot, ' + report.words + ' words');
  for (const m of report.missing) console.log('  not in the recording: ' + m.ref + ' (' + m.aliyah + ')');
  for (const u of report.unaligned) console.log('  not aligned: ' + u.id + ' (' + u.file + ') ' + JSON.stringify(u.problems[0]));
  const why = {};
  for (const w of report.whole) why[w.why] = (why[w.why] || 0) + 1;
  if (report.whole.length) console.log('  whole-verse reasons: ' + JSON.stringify(why));
  if (full) for (const w of report.whole) console.log('  ' + w.ref + ' (' + w.aliyah + '): ' + w.why);
}

async function main() {
  if (args.has('--fetch')) await fetchSources();
  const { files, report } = buildAll(loadSources());
  printReport(report, args.has('--report'));
  /* Every aliyah must be accounted for: one whose marks do not match its words needs its
     repair in corrections.json (scripts/audit/audit-chant.mjs) before anything is written. */
  if (report.unaligned.length) { console.error(report.unaligned.length + ' aliyot are not aligned; see docs/modules/chant.md -> The audit'); process.exit(1); }
  if (args.has('--check')) {
    const bad = [];
    for (const [name, body] of Object.entries(files)) {
      const f = path.join(OUT, name);
      if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== body) bad.push(name);
    }
    for (const f of fs.existsSync(OUT) ? fs.readdirSync(OUT) : []) {
      if (f.endsWith('.json') && !files[f]) bad.push(f + ' (not from the build)');
    }
    if (bad.length) { console.error('data/pockettorah/ differs from a rebuild: ' + bad.join(', ') + '\nrun: node scripts/build-chant-data.mjs'); process.exit(1); }
    console.log('data/pockettorah/ matches a rebuild');
    return;
  }
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.json') && !files[f]) fs.rmSync(path.join(OUT, f));
  let bytes = 0;
  for (const [name, body] of Object.entries(files)) { fs.writeFileSync(path.join(OUT, name), body); bytes += Buffer.byteLength(body); }
  console.log('wrote ' + Object.keys(files).length + ' files, ' + bytes + ' bytes, to data/pockettorah/');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error(e.stack || String(e)); process.exit(1); });
}
