/* Pure parts of the timing audit: matching PocketTorah's hand marks to the onsets a forced
   alignment of the recording gives, and turning the difference into the smallest set of edits.
   Used by scripts/audit/audit-chant.mjs and its unit tests. Nothing here ships.

   The machine's onsets are noisy on chant (a single word is often a second out), so a lone
   disagreement is never an edit: `cap` is what one mismatched word may cost, and an edit pair
   (a mark too many and a word without one) costs 2 x `gap`, more than one mismatch. */

export const CAP = 1.0;
export const GAP = 0.8;

export function median(list) {
  if (!list.length) return 0;
  const s = list.slice().sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/* Match marks (seconds) to machine onsets (seconds, one per word of the text), both in order.
   A mark and a word may be paired, a mark may be left over (not a word), a word may be left
   without a mark. `offset` is how much later a mark comes than the machine's onset, typically
   (negative: the marks sit just before the word). opts.cheap is a set of mark indexes that
   are doubtful on their face (one of a double mark, a mark at 0:00, a mark out of order):
   leaving one of those over costs `cheapGap`, and a word within `reach` words of one may go
   without a mark for `nearGap`.
   Returns pairs [markIndex | null, wordIndex | null] in order. */
export function match(taps, machine, offset, opts = {}) {
  const cap = opts.cap ?? CAP;
  const gap = opts.gap ?? GAP;
  const cheap = opts.cheap || new Set();
  const cheapGap = opts.cheapGap ?? 0.05;
  const nearGap = opts.nearGap ?? 0.3;
  const reach = opts.reach ?? 8;
  const K = taps.length, W = machine.length;
  const width = W + 1;
  const cost = new Float64Array((K + 1) * width);
  const from = new Uint8Array((K + 1) * width);
  const drop = i => (cheap.has(i) ? cheapGap : gap);
  /* A word near a doubtful mark may go without one for less: that is where a mark was missed. */
  const near = new Uint8Array(W);
  for (const i of cheap) for (let j = Math.max(0, i - reach); j <= Math.min(W - 1, i + reach); j++) near[j] = 1;
  const skip = j => (near[j] ? nearGap : gap);
  for (let j = 1; j <= W; j++) { cost[j] = cost[j - 1] + skip(j - 1); from[j] = 2; }
  for (let i = 1; i <= K; i++) {
    cost[i * width] = cost[(i - 1) * width] + drop(i - 1); from[i * width] = 1;
    for (let j = 1; j <= W; j++) {
      const d = Math.min(cap, Math.abs(taps[i - 1] - machine[j - 1] - offset));
      let best = cost[(i - 1) * width + j - 1] + d, how = 0;
      const a = cost[(i - 1) * width + j] + drop(i - 1);
      if (a < best) { best = a; how = 1; }
      const b = cost[i * width + j - 1] + skip(j - 1);
      if (b < best) { best = b; how = 2; }
      cost[i * width + j] = best; from[i * width + j] = how;
    }
  }
  const pairs = [];
  let i = K, j = W;
  while (i > 0 || j > 0) {
    const how = from[i * width + j];
    if (i > 0 && j > 0 && how === 0) { pairs.push([i - 1, j - 1]); i--; j--; }
    else if (i > 0 && (how === 1 || j === 0)) { pairs.push([i - 1, null]); i--; }
    else { pairs.push([null, j - 1]); j--; }
  }
  return pairs.reverse();
}

/* Two passes: the first finds the usual delay of a mark, the second matches with it. */
export function reconcile(taps, machine, opts) {
  let pairs = match(taps, machine, 0, opts);
  const offset = median(pairs.filter(p => p[0] !== null && p[1] !== null).map(p => taps[p[0]] - machine[p[1]]));
  pairs = match(taps, machine, offset, opts);
  return { pairs, offset };
}

/* Marks that are doubtful on their face: the second of two marks under 80 ms apart, and both
   of two marks that are out of order. */
export function doubtful(taps, short = 0.08) {
  const out = new Set();
  for (let k = 1; k < taps.length; k++) {
    const step = taps[k] - taps[k - 1];
    if (step < short) { out.add(k); if (step <= 0) out.add(k - 1); }
  }
  return out;
}

function eventOf(items, shift) {
  const marks = items.filter(it => it.mark !== undefined).map(it => it.mark);
  const words = items.filter(it => it.word !== undefined).map(it => it.word);
  return {
    marks, words, shift, net: marks.length - words.length,
    from: Math.min(...items.map(it => it.at)),
    to: Math.max(...items.map(it => (it.word !== undefined ? it.at + 1 : it.at)))
  };
}

/* The pairs as events. An event opens where a mark is left over or a word has none and closes
   where the balance returns to what it was, so the marks between each stood a word out.
   { marks: [left-over mark indexes], words: [words without a mark], from, to, net, shift }
   from/to are word indexes (the words whose mark changes); net is marks minus words; shift is
   how many marks ahead of its word a mark stood before the event.
   When a recording has more marks than words (or fewer), the surplus never closes: each
   surplus mark or word is an event of its own, and what pairs off around it is another. */
export function events(pairs) {
  const out = [];
  let balance = 0, open = null, word = 0;
  for (const [t, w] of pairs) {
    if (t !== null && w !== null) { word = w + 1; continue; }
    if (!open) open = { items: [], shift: balance };
    if (w === null) { open.items.push({ mark: t, at: word, sign: 1 }); balance++; }
    else { open.items.push({ word: w, at: w, sign: -1 }); balance--; word = w + 1; }
    if (balance === open.shift) { out.push(eventOf(open.items, open.shift)); open = null; }
  }
  if (!open) return out;
  /* The stretch that never closed: pair off what can be paired, nearest first. */
  const items = open.items;
  const stack = [], spans = [];
  items.forEach((it, i) => {
    const top = stack[stack.length - 1];
    if (top !== undefined && items[top].sign === -it.sign) { stack.pop(); spans.push([top, i]); } else stack.push(i);
  });
  const single = new Set(stack);
  spans.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const sp of spans) {
    const last = merged[merged.length - 1];
    if (last && sp[0] <= last[1]) last[1] = Math.max(last[1], sp[1]); else merged.push(sp.slice());
  }
  const before = i => open.shift + items.slice(0, i).reduce((n, it) => n + it.sign, 0);
  const parts = [];
  for (const i of single) parts.push({ at: i, e: eventOf([items[i]], before(i)) });
  for (const [a, b] of merged) parts.push({ at: a, e: eventOf(items.slice(a, b + 1).filter((it, k) => !single.has(a + k)), before(a)) });
  parts.sort((x, y) => x.at - y.at);
  for (const p of parts) out.push(p.e);
  return out;
}

/* The words' marks after an event's edits, read from the pairs: tapOf[w] is the mark paired
   with word w, or null. */
export function tapOfWord(pairs, words) {
  const out = new Array(words).fill(null);
  for (const [t, w] of pairs) if (t !== null && w !== null) out[w] = t;
  return out;
}

/* Edits for corrections.json from an event. An inserted onset is the machine's, moved by the
   usual delay, kept strictly between the marks around it. */
export function toEdits(event, pairs, taps, machine, offset) {
  const edits = [];
  const last = taps.length - 1;
  for (const t of event.marks) {
    if (t === last && pairs[pairs.length - 1][0] === last && pairs[pairs.length - 1][1] === null) edits.push({ op: 'end', at: t });
    else edits.push({ op: 'delete', at: t });
  }
  for (const w of event.words) {
    const at = pairs.findIndex(p => p[1] === w);
    let before = taps.length, prev = -1;
    for (let k = at + 1; k < pairs.length; k++) if (pairs[k][0] !== null && pairs[k][1] !== null) { before = pairs[k][0]; break; }
    for (let k = at - 1; k >= 0; k--) if (pairs[k][0] !== null && pairs[k][1] !== null) { prev = pairs[k][0]; break; }
    const lo = prev >= 0 ? taps[prev] : 0, hi = before < taps.length ? taps[before] : Infinity;
    let t = machine[w] + offset;
    if (!(t > lo + 0.03 && t < hi - 0.03)) t = hi === Infinity ? lo + 0.3 : (lo + hi) / 2;
    edits.push({ op: 'insert', before, t: Math.round(t * 100) / 100, word: w });
  }
  return edits;
}

/* How far each word's mark is from the machine's onset, the usual delay taken out. */
export function disagreement(taps, machine, offset, cap = CAP) {
  return machine.map((m, w) => (w < taps.length ? Math.min(cap, Math.abs(taps[w] - m - offset)) : cap));
}
