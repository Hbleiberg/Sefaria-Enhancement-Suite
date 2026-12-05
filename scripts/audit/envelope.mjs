/* The loudness of a recording, and where its pauses are. A developer tool for the timing audit
   (scripts/audit/audit-chant.mjs); nothing here ships in the extension.

   A reader takes a breath between verses, so a good tap for a verse's first word has a pause
   just before it. That is a test of a verse start that needs no model: only the recording. */
import { execFileSync } from 'node:child_process';

export const FRAME = 0.01;          // seconds per loudness value
const RATE = 8000;

/* Root-mean-square level in decibels (0 = full scale), one value per 10 ms. Needs ffmpeg. */
export function envelope(file) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 's16le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 30 });
  const samples = new Int16Array(raw.buffer, raw.byteOffset, raw.length >> 1);
  const per = Math.round(RATE * FRAME);
  const out = new Float32Array(Math.floor(samples.length / per));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let k = i * per, end = k + per; k < end; k++) sum += samples[k] * samples[k];
    out[i] = 10 * Math.log10(sum / per / (32768 * 32768) + 1e-12);
  }
  return out;
}

function percentile(sorted, p) { return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * sorted.length)))]; }

/* The level under which a frame counts as quiet: a third of the way from the recording's
   quietest frames to its singing level. */
export function quietLevel(env) {
  const s = Float32Array.from(env).sort();
  const floor = percentile(s, 0.03), voice = percentile(s, 0.8);
  return floor + (voice - floor) / 3;
}

/* Every run of quiet frames at least `min` seconds long: [{ from, to }] in seconds. */
export function pauses(env, level, min = 0.12) {
  const out = [];
  let start = -1;
  for (let i = 0; i <= env.length; i++) {
    const quiet = i < env.length && env[i] < level;
    if (quiet && start < 0) start = i;
    if (!quiet && start >= 0) {
      if ((i - start) * FRAME >= min) out.push({ from: start * FRAME, to: i * FRAME });
      start = -1;
    }
  }
  return out;
}

/* The pause a tap belongs to. PocketTorah's marks were placed in the silence just before a word
   is sung, so a verse's first mark sits inside the breath before it, or within `slack` seconds
   of one. Returns { from, to, gap } (gap 0 when t is inside the pause) or null. */
export function pauseAt(list, t, slack = 0.2) {
  let lo = 0, hi = list.length - 1, at = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].from <= t) { at = mid; lo = mid + 1; } else hi = mid - 1;
  }
  let best = null;
  for (const i of [at, at + 1]) {
    if (i < 0 || i >= list.length) continue;
    const p = list[i];
    const gap = t < p.from ? p.from - t : t > p.to ? t - p.to : 0;
    if (gap <= slack && (best === null || gap < best.gap)) best = { from: p.from, to: p.to, gap };
  }
  return best;
}
