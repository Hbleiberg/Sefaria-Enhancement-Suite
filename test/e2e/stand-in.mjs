/* A stand-in for the host of the recordings. No test ever asks the real host for sound (only
   the --live check does): every request to it is answered here with a quiet tone of the right
   length, and what the request carried is kept so a test can read it. */
import fs from 'node:fs';
import path from 'node:path';
import { standIn, ROOT } from './lib.mjs';

const RATE = 8000;

/* An 8-bit mono WAV of a quiet tone. */
export function tone(seconds) {
  const n = Math.ceil(RATE * seconds);
  const wav = Buffer.alloc(44 + n);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE, 28);
  wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) wav[44 + i] = 128 + Math.round(6 * Math.sin(i * 2 * Math.PI * 220 / RATE));
  return wav;
}

/* How long each recording must be for its timing table, read from the shipped data. */
function lengths() {
  const dir = path.join(ROOT, 'data', 'pockettorah');
  const out = {};
  for (const row of JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'))) {
    const p = JSON.parse(fs.readFileSync(path.join(dir, row.file), 'utf8'));
    for (const a of p.aliyot) {
      let last = 0;
      for (const v of a.verses || []) last = Math.max(last, Array.isArray(v) ? v.reduce((x, y) => x + y, 0) : v);
      out[a.audio] = Math.max(last, a.end || 0) / 100 + 1.5;
    }
  }
  return out;
}

/* Answer a media request, whole or by range. */
export function serve(body, req, type = 'audio/wav') {
  const base = { 'access-control-allow-origin': '*', 'accept-ranges': 'bytes', 'cache-control': 'max-age=300' };
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if (m) {
    const a = Number(m[1]), b = m[2] ? Math.min(Number(m[2]), body.length - 1) : body.length - 1;
    return { status: 206, contentType: type, headers: { ...base, 'content-range': `bytes ${a}-${b}/${body.length}`, 'content-length': String(b - a + 1) }, body: body.subarray(a, b + 1) };
  }
  return { status: 200, contentType: type, headers: { ...base, 'content-length': String(body.length) }, body };
}

/* Stand in for PocketTorah's host. Returns { seen, fail(on), remove() }: seen lists every
   request; fail(true) makes the host answer 404 until fail(false). */
export function pocketTorah() {
  const need = lengths();
  const made = {};
  const seen = [];
  let failing = false;
  const remove = standIn(u => u.hostname === 'raw.githubusercontent.com', req => {
    const u = new URL(req.url);
    const name = path.posix.basename(u.pathname);
    seen.push({ url: req.url, name, method: req.method, range: req.headers.range || null, origin: req.headers.origin || null, referer: req.headers.referer || null, cookie: req.headers.cookie || null });
    if (failing || !need[name]) return { status: 404, contentType: 'text/plain', headers: {}, body: 'not found' };
    made[name] = made[name] || tone(need[name]);
    return serve(made[name], req);
  });
  return { seen, fail(on) { failing = !!on; }, remove };
}

/* Stand in for the two hosts of the flagged recording source (chant-flagged.mjs). Nothing here
   is Cantor Brown's: the list, the timings and the sound are all made up for the test.
   entries: { 'Genesis 1:1': { file, timings, video, verified, timingsVerified, ... } }
   words:   { 'gen-001-001.txt': 7 }  how many onsets each timings file holds
   Returns { data, audio, fail(on), remove() }: data and audio list what each host was asked. */
export function totalTorah(entries, words) {
  const STEP = 0.45, LEAD = 0.3;
  const data = [], audio = [];
  let failing = false;
  const note = (list, req) => list.push({ url: req.url, name: path.posix.basename(new URL(req.url).pathname), origin: req.headers.origin || null, referer: req.headers.referer || null, cookie: req.headers.cookie || null, range: req.headers.range || null });
  const text = (body, type) => ({ status: 200, contentType: type, headers: { 'access-control-allow-origin': '*', 'cache-control': 'no-store' }, body });
  const none = { status: 404, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' }, body: 'not found' };
  const offData = standIn(u => u.hostname === 'ivritsuite.com', req => {
    note(data, req);
    const name = data[data.length - 1].name;
    if (failing) return none;
    if (name === 'manifest.json') return text(JSON.stringify({ credit: { reader: 'a stand-in' }, ...entries }), 'application/json');
    if (!words[name]) return none;
    const times = [];
    for (let i = 0; i <= words[name]; i++) times.push((LEAD + STEP * i).toFixed(3));
    return text(times.join(','), 'text/plain');
  });
  const made = {};
  const offAudio = standIn(u => u.hostname === 'audio.ivritsuite.com', req => {
    note(audio, req);
    const name = audio[audio.length - 1].name;
    const n = words[name.replace('.mp3', '.txt')];
    if (failing || !n) return none;
    /* Five quiet seconds after the last word: with no sound device, one headless engine runs
       straight to the end of a file that is only a few seconds long. */
    made[name] = made[name] || tone(LEAD + STEP * n + 5);
    return serve(made[name], req);
  });
  return { data, audio, fail(on) { failing = !!on; }, remove() { offData(); offAudio(); } };
}
