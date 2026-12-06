/* Chant-along: how the timing table is built from PocketTorah's marks, and the audit that
   repairs them. Nothing tested here ships; what ships is tested in chant.test.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  parseTaps, normName, parseCv, verseList, chapterRuns, applyEdits, editsOf, withoutMissing,
  alignAliyah, encodeVerse, verseWords, consonants, cs
} from '../../scripts/lib/chant-align.mjs';
import { loadSources, buildAll } from '../../scripts/build-chant-data.mjs';
import { match, reconcile, doubtful, events, tapOfWord, toEdits, median } from '../../scripts/audit/reconcile.mjs';
import { pauses, pauseAt, quietLevel } from '../../scripts/audit/envelope.mjs';
import { recordings, examine, screen, unpackPauses } from '../../scripts/audit/audit-chant.mjs';

const read = rel => fs.readFileSync(new URL('../../' + rel, import.meta.url), 'utf8');
const json = rel => JSON.parse(read(rel));

/* A verse list of n verses with the given word counts, in chapter 1. */
const verses = n => Array.from({ length: n }, (_, i) => [1, i + 1]);
const steady = (n, step = 1, from = 1) => Array.from({ length: n }, (_, i) => from + i * step);

test('marks are read as seconds, in order of the file', () => {
  assert.deepEqual(parseTaps('0.5, 1.25,2\n'), [0.5, 1.25, 2]);
  assert.deepEqual(parseTaps('1,2,'), [1, 2]);
  assert.throws(() => parseTaps('1,x'));
  assert.throws(() => parseTaps('1,-2'));
  assert.equal(normName('Lech-Lecha'), normName('lechlecha'));
  assert.deepEqual(parseCv('12:3'), [12, 3]);
  assert.throws(() => parseCv('12'));
});

test('a verse range runs across chapters', () => {
  assert.deepEqual(verseList([1, 30], [2, 2], [31, 25]), [[1, 30], [1, 31], [2, 1], [2, 2]]);
  assert.deepEqual(chapterRuns([[1, 30], [1, 31], [2, 1], [2, 2]]), [[1, 30, 31], [2, 1, 2]]);
  assert.throws(() => verseList([1, 1], [4, 1], [31, 25]), 'a chapter the book does not have');
});

test('edits name positions in the original list', () => {
  const taps = [1, 2, 3, 4, 5];
  assert.deepEqual(applyEdits(taps, []).taps, taps);
  assert.deepEqual(applyEdits(taps, [{ op: 'delete', at: 0 }, { op: 'insert', before: 3, t: 3.5 }]).taps, [2, 3, 3.5, 4, 5]);
  assert.deepEqual(applyEdits(taps, [{ op: 'insert', before: 3, t: 3.5 }, { op: 'delete', at: 0 }]).taps, [2, 3, 3.5, 4, 5], 'in any order');
  assert.deepEqual(applyEdits(taps, [{ op: 'set', at: 1, t: 2.5 }]).taps, [1, 2.5, 3, 4, 5]);
  assert.deepEqual(applyEdits(taps, [{ op: 'insert', before: 5, t: 6 }]).taps, [1, 2, 3, 4, 5, 6]);
  const ended = applyEdits(taps, [{ op: 'end', at: 4 }]);
  assert.deepEqual(ended.taps, [1, 2, 3, 4]);
  assert.equal(ended.end, 5);
  assert.throws(() => applyEdits(taps, [{ op: 'end', at: 2 }]), 'only the last mark can be the end');
  assert.throws(() => applyEdits(taps, [{ op: 'delete', at: 9 }]));
  assert.throws(() => applyEdits(taps, [{ op: 'delete', at: 1 }, { op: 'delete', at: 1 }]));
  assert.throws(() => applyEdits(taps, [{ op: 'move', at: 1 }]));
  assert.deepEqual(editsOf({ repairs: [{ edits: [{ op: 'delete', at: 0 }] }, { edits: [] }, { maybe: [{ op: 'delete', at: 3 }] }] }), [{ op: 'delete', at: 0 }], 'a suggestion is not an edit');
  assert.deepEqual(editsOf(undefined), []);
});

test('an aliyah whose marks match its words is timed word by word', () => {
  const r = alignAliyah({ verses: verses(2), counts: [3, 2], taps: [1, 2, 3, 4, 5] });
  assert.deepEqual(r.verses.map(v => v.onsets), [[1, 2, 3], [4, 5]]);
  assert.deepEqual(r.verses.map(v => v.why), [null, null]);
  assert.deepEqual(encodeVerse(r.verses[0]), [100, 100, 100]);
  assert.equal(cs(1.234), 123);
});

test('a count that does not match leaves the aliyah without verses', () => {
  const r = alignAliyah({ verses: verses(2), counts: [3, 2], taps: [1, 2, 3, 4, 5, 6] });
  assert.equal(r.verses, null);
  assert.deepEqual(r.problems, [{ kind: 'count', words: 5, taps: 6 }]);
});

test('a doubtful verse keeps its start and loses its words', () => {
  const out = taps => alignAliyah({ verses: verses(3), counts: [3, 3, 3], taps }).verses.map(v => v.why);
  assert.deepEqual(out([1, 2, 3, 4, 4.05, 6, 7, 8, 9]), [null, 'short', null]);
  assert.deepEqual(out([1, 2, 3, 4, 14, 15, 16, 17, 18]), [null, 'long', null]);
  assert.deepEqual(out([1, 2, 3, 4, 3.5, 6, 7, 8, 9]), [null, 'order', null]);
  assert.deepEqual(out([1, 2, 5, 4, 5.5, 6, 7, 8, 9]), ['order', 'order', null], 'a verse start out of order casts doubt on the verse before it too');
  const whole = alignAliyah({ verses: verses(3), counts: [3, 3, 3], taps: [1, 2, 3, 4, 4.05, 6, 7, 8, 9] }).verses[1];
  assert.equal(encodeVerse(whole), 400);
  assert.equal(alignAliyah({ verses: verses(2), counts: [2, 2], taps: [5, 6, 1, 2] }).verses, null, 'verse starts must rise');
});

test('a repair lights its verses as a whole until it has been heard', () => {
  const taps = [1, 2, 3, 4, 5, 6, 7];           // one mark too many: the mark at index 3
  const fix = heard => ({ repairs: [{ verses: ['1:1', '1:2'], heard, edits: [{ op: 'delete', at: 3 }] }] });
  const unheard = alignAliyah({ verses: verses(3), counts: [2, 2, 2], taps, fix: fix(false) });
  assert.deepEqual(unheard.verses.map(v => v.why), ['unheard', 'unheard', null]);
  assert.deepEqual(unheard.verses.map(v => v.start), [1, 3, 6], 'the starts already come from the repaired marks');
  const heard = alignAliyah({ verses: verses(3), counts: [2, 2, 2], taps, fix: fix(true) });
  assert.deepEqual(heard.verses.map(v => v.why), [null, null, null]);
  const listed = alignAliyah({ verses: verses(3), counts: [2, 2, 2], taps: steady(6), fix: { demote: [{ verses: ['1:2', '1:2'] }] } });
  assert.deepEqual(listed.verses.map(v => v.why), [null, 'listed', null]);
  const none = alignAliyah({ verses: verses(3), counts: [2, 2, 2], taps, fix: { repairs: [{ verses: null, edits: [{ op: 'delete', at: 0 }] }] } });
  assert.deepEqual(none.verses.map(v => v.why), [null, null, null], 'a repair that names no verse casts no doubt');
});

test('a listener settles a very short or very long step, never marks out of order', () => {
  const entry = heard => ({ repairs: [{ verses: ['1:2', '1:2'], heard, edits: [] }] });
  const out = (taps, heard) => alignAliyah({ verses: verses(3), counts: [3, 3, 3], taps, fix: entry(heard) }).verses.map(v => v.why);
  assert.deepEqual(out([1, 2, 3, 4, 4.05, 6, 7, 8, 9], false), [null, 'short', null]);
  assert.deepEqual(out([1, 2, 3, 4, 4.05, 6, 7, 8, 9], true), [null, null, null], 'two words sung as one');
  assert.deepEqual(out([1, 2, 3, 4, 14, 15, 16, 17, 18], true), [null, null, null], 'a long note');
  assert.deepEqual(out([1, 2, 3, 4, 3.5, 6, 7, 8, 9], true), [null, 'order', null]);
});

test('verses a recording stops short of are dropped from its end', () => {
  const kept = withoutMissing(verses(3), [2, 2, 2], steady(6), ['1:3']);
  assert.deepEqual(kept.verses, [[1, 1], [1, 2]]);
  assert.deepEqual(kept.taps, [1, 2, 3, 4]);
  assert.equal(kept.end, 5, 'the last verse left ends where the dropped one began');
  assert.deepEqual(kept.dropped, [[1, 3]]);
  assert.deepEqual(withoutMissing(verses(3), [2, 2, 2], steady(6), undefined).verses.length, 3);
  assert.throws(() => withoutMissing(verses(3), [2, 2, 2], steady(6), ['1:2']), 'only from the end');
  assert.throws(() => withoutMissing(verses(3), [2, 2, 2], steady(7), ['1:3']), 'only where the marks match the words');
  assert.throws(() => withoutMissing(verses(1), [2], steady(2), ['1:1']), 'never the whole aliyah');
});

test('words are counted as the page counts them, and written as the alignment model reads them', () => {
  assert.equal(verseWords('בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים').length, 3);
  assert.equal(verseWords('אֶת־הָאָֽרֶץ׃').length, 2, 'each side of a maqaf is a word');
  assert.equal(consonants('בְּרֵאשִׁ֖ית'), 'בראשית');
  assert.equal(consonants('אֶ֥רֶץ'), 'ארץ');
});

test('the committed sources build the committed table, and every aliyah is accounted for', () => {
  const { files, report } = buildAll(loadSources());
  for (const [name, body] of Object.entries(files)) assert.equal(read('data/pockettorah/' + name), body, name + ' differs from a rebuild: run node scripts/build-chant-data.mjs');
  assert.equal(report.aliyot, 378);
  assert.equal(report.unaligned.length, 0, 'an aliyah is not aligned: ' + JSON.stringify(report.unaligned.map(u => u.id)));
  assert.equal(report.verses, json('scripts/chant-sources/SOURCE.json').sefaria.verses);
  assert.equal(report.timed + report.whole.length + report.missing.length, report.verses);
  /* Every verse that is not word-timed has a reason on record. */
  const fixes = json('scripts/chant-sources/corrections.json').files;
  assert.deepEqual(report.missing.map(m => m.ref), ['Genesis 28:4']);
  assert.deepEqual(fixes['Toldot-6.mp3'].missing, ['28:4']);
  for (const w of report.whole) assert.ok(['unheard', 'listed', 'short', 'long', 'order'].includes(w.why), w.ref + ': ' + w.why);
});

/* ---------- the audit ---------- */

test('median', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(median([]), 0);
});

test('marks that agree with the alignment pair off one to one, whatever the usual delay', () => {
  const machine = steady(20);
  const taps = machine.map(t => t - 0.2);
  const { pairs, offset } = reconcile(taps, machine);
  assert.ok(Math.abs(offset + 0.2) < 1e-9);
  assert.deepEqual(events(pairs), []);
  assert.deepEqual(tapOfWord(pairs, 20), steady(20, 1, 0));
});

test('one word a second out is the alignment being wrong, not an edit', () => {
  const machine = steady(20);
  const taps = machine.slice();
  machine[9] += 1;                               // the model hears word 9 a second late
  assert.deepEqual(events(reconcile(taps, machine).pairs), []);
});

test('a mark too many is found where it is', () => {
  const machine = steady(20);
  const taps = machine.slice(0, 8).concat([8.5], machine.slice(8));   // an extra mark at index 8
  const { pairs, offset } = reconcile(taps, machine);
  const list = events(pairs);
  assert.equal(list.length, 1);
  assert.equal(list[0].net, 1);
  assert.ok(list[0].marks[0] === 8 || list[0].marks[0] === 7, 'one of the two marks half a second apart');
  const edits = toEdits(list[0], pairs, taps, machine, offset);
  assert.equal(applyEdits(taps, edits.map(({ word, ...e }) => e)).taps.length, 20);
});

test('a word with no mark gets the alignment\'s onset, between its neighbors', () => {
  const machine = steady(20);
  const taps = machine.filter((_, i) => i !== 12);
  const { pairs, offset } = reconcile(taps, machine);
  const list = events(pairs);
  assert.deepEqual(list.map(e => [e.net, e.words]), [[-1, [12]]]);
  const edits = toEdits(list[0], pairs, taps, machine, offset);
  assert.deepEqual(edits.map(e => [e.op, e.before]), [['insert', 12]]);
  const fixed = applyEdits(taps, edits.map(({ word, ...e }) => e)).taps;
  assert.equal(fixed.length, 20);
  assert.ok(fixed[12] > fixed[11] && fixed[12] < fixed[13]);
});

test('marks standing one word out for a stretch are one event: the missed word and the extra mark', () => {
  const machine = steady(40);
  /* The word at 10 was missed, so each mark until the catch-up at 25 names the word before it. */
  const taps = machine.filter((_, i) => i !== 10);
  taps.splice(24, 0, 25.3);
  assert.equal(taps.length, 40);
  const { pairs, offset } = reconcile(taps, machine);
  const list = events(pairs);
  assert.equal(list.length, 1);
  assert.equal(list[0].net, 0);
  assert.deepEqual(list[0].words, [10]);
  assert.equal(list[0].marks.length, 1);
  assert.ok(list[0].from <= 10 && list[0].to >= 24);
  const fixed = applyEdits(taps, toEdits(list[0], pairs, taps, machine, offset).map(({ word, ...e }) => e)).taps;
  for (let i = 0; i < 40; i++) assert.ok(Math.abs(fixed[i] - machine[i]) < 0.5, 'word ' + i);
});

test('a surplus of marks is split into its marks, and what pairs off around them stays together', () => {
  const machine = steady(40);
  const taps = machine.slice();
  taps.splice(30, 0, 30.5);                      // surplus mark
  taps.splice(12, 0, 12.5);                      // surplus mark
  const list = events(reconcile(taps, machine).pairs);
  assert.deepEqual(list.map(e => e.net), [1, 1]);
  assert.ok(list[0].to <= 14 && list[1].from >= 28, 'each stands where it is');
});

test('a double mark is doubtful on its face, and cheap to drop', () => {
  assert.deepEqual([...doubtful([1, 2, 2.05, 3])], [2]);
  assert.deepEqual([...doubtful([1, 2, 1.5, 3])].sort(), [1, 2], 'both of two marks out of order');
  assert.deepEqual([...doubtful([0, 1, 2])], [], 'a first mark at 0:00 is not doubtful by itself');
  /* The word at 5 was missed and the tapper caught up with a double mark at once. */
  const machine = steady(12);
  const taps = [1, 2, 3, 4, 5, 7, 7.05, 8, 9, 10, 11, 12];
  const plain = events(match(taps, machine, 0));
  assert.deepEqual(plain, [], 'one late mark alone is not worth an edit');
  const list = events(match(taps, machine, 0, { cheap: doubtful(taps) }));
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].words, [5]);
  assert.equal(list[0].marks.length, 1);
});

test('pauses are runs of quiet, and a mark is tied to the pause it sits in or beside', () => {
  const env = new Float32Array(1000).fill(-20);
  for (let i = 300; i < 350; i++) env[i] = -60;   // half a second of quiet at 3.0 s
  for (let i = 600; i < 605; i++) env[i] = -60;   // 50 ms: not a pause
  const level = quietLevel(env);
  assert.ok(level > -60 && level < -20);
  const list = pauses(env, level);
  assert.equal(list.length, 1);
  assert.ok(Math.abs(list[0].from - 3) < 0.011 && Math.abs(list[0].to - 3.5) < 0.011);
  assert.equal(pauseAt(list, 3.2).gap, 0);
  assert.ok(pauseAt(list, 3.6).gap > 0.09);
  assert.equal(pauseAt(list, 5), null);
  assert.deepEqual(unpackPauses([300, 350]), [{ from: 3, to: 3.5 }]);
});

test('a verse start whose breath is at the next mark is flagged', () => {
  const rec = { verses: verses(3), counts: [3, 3, 3], first: [0, 3, 6], words: 9, taps: [1, 2, 3, 5, 6, 7, 9, 10, 11] };
  const good = [{ from: 4.2, to: 5.05 }, { from: 8.2, to: 9.05 }];
  assert.deepEqual(screen(rec, good), { starts: 2, breath: 2, displaced: [] });
  const slipped = [{ from: 4.2, to: 5.05 }, { from: 9.3, to: 10.05 }];
  assert.deepEqual(screen(rec, slipped).displaced, [{ verse: '1:3', by: 1, pause: 0.75 }]);
});

test('the audit stands on the committed evidence, and every repair fits its recording', () => {
  const alignment = json('scripts/chant-sources/audit/alignment.json');
  const fixes = json('scripts/chant-sources/corrections.json').files;
  const recs = recordings();
  assert.equal(recs.length, 378);
  for (const rec of recs) {
    const a = alignment.files[rec.name];
    if (a) assert.equal(a.onsets.length, rec.words, rec.name + ': one onset per word');
    const fix = fixes[rec.name];
    if (!fix) continue;
    const fixed = applyEdits(rec.taps, editsOf(fix)).taps;
    assert.equal(fixed.length, rec.words, rec.name + ': the repairs leave one mark per word');
    for (const r of fix.repairs || []) {
      assert.ok(r.why && Array.isArray(r.edits), rec.name);
      if (r.verses) {
        assert.equal(typeof r.heard, 'boolean', rec.name);
        for (const v of r.verses) assert.ok(rec.verses.some(x => x.join(':') === v), rec.name + ' has no verse ' + v);
      } else assert.ok(r.heard === undefined && r.edits.length === 1, rec.name + ': only a lone first or last mark may name no verse, and it has nothing to be heard');
    }
  }
  /* The decision is a pure function of the evidence: Nasso 5's long slip is found again. */
  const rec = recs.find(r => r.name === 'Nasso-5.mp3');
  const a = alignment.files['Nasso-5.mp3'];
  const found = examine(rec, a.onsets.map(n => n / 100), a.scores.map(n => n / 100), unpackPauses(json('scripts/chant-sources/audit/pauses.json').files['Nasso-5.mp3'].pauses));
  const long = found.list.filter(e => e.accept === 'alignment');
  assert.equal(long.length, 1);
  assert.ok(long[0].moved > 50 && long[0].breath.gained >= 4 && long[0].breath.lost === 0);
});
