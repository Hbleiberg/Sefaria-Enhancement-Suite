/* Build flags: a default package holds no trace of a flagged part (CLAUDE.md, Recordings rule
   10), and the flagged recording source treats everything it reads from the network as data. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { FLAG_TRACES, findTraces } from '../../scripts/lib/flag-traces.mjs';
import '../../src/core/ns.js';
import '../../src/core/safe-json.js';
import '../../src/lib/chant.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = rel => fs.readFileSync(root + rel, 'utf8');

test('what ships by default holds no trace of a flagged part', () => {
  for (const sample of ['Total Torah', 'totaltorah', 'Adas Israel', 'Cantor Arianne Brown', 'https://audio.ivritsuite.com/audio/', 'data/totaltorah/manifest.json', 'https://youtu.be/x']) {
    assert.ok(FLAG_TRACES.test(sample), sample);
  }
  assert.ok(!FLAG_TRACES.test('Powered by IvritSuite, https://ivritsuite.com'), 'the suite\'s own credit is not a trace');
  for (const dir of ['src', '_locales', 'manifest', 'data', 'fonts', 'THIRD_PARTY_LICENSES.md', 'LICENSE']) {
    assert.deepEqual(findTraces(root + dir).map(t => t.file.slice(root.length) + ':' + t.line), [], dir);
  }
});

test('no flag is on in the source tree, and no hand-kept list names a flagged file', () => {
  const ctx = { globalThis: null };
  ctx.globalThis = ctx;
  vm.runInNewContext(read('src/core/flags.js'), ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.SES.flags)), { chantProviders: [] });
  for (const rel of ['manifest/base.json', 'manifest/firefox.json', 'src/background/sw.js', 'src/ui/popup.html', 'src/ui/options.html']) {
    assert.ok(!/provider-(?!pockettorah)/.test(read(rel)), rel);
  }
});

test('the flag\'s strings hold the same keys in both languages', () => {
  const en = JSON.parse(read('flags/totaltorah/_locales/en.json')), he = JSON.parse(read('flags/totaltorah/_locales/he.json'));
  assert.deepEqual(Object.keys(he).sort(), Object.keys(en).sort());
  for (const k of ['chantCreditTotalTorah', 'chantCreditTotalTorahDirect']) {
    for (const m of [en[k].message, he[k].message]) {
      assert.match(m, /Arianne Brown/);
      assert.match(m, /Adas Israel/);
      assert.match(m, /\[\[source\]\]/);
      assert.equal(/\[\[video\]\]/.test(m), k === 'chantCreditTotalTorah');
    }
  }
});

/* The flagged source, loaded with a network that answers from a table. */
function source(answers) {
  const asked = [];
  const g = {
    SES: globalThis.SES,
    fetch(url, opts) {
      asked.push({ url, opts });
      const body = answers[url];
      if (body === undefined) return Promise.resolve({ ok: false, text: () => Promise.resolve('') });
      if (body instanceof Error) return Promise.reject(body);
      return Promise.resolve({ ok: true, text: () => Promise.resolve(body) });
    }
  };
  g.globalThis = g;
  const before = globalThis.SES.i18n;
  globalThis.SES.i18n = { t: k => k };
  vm.runInNewContext(read('flags/totaltorah/provider.js'), g);
  const s = globalThis.SES.chantSources.totaltorah;
  delete globalThis.SES.chantSources.totaltorah;
  return { s, asked, done() { globalThis.SES.i18n = before; } };
}
const LIST = 'https://ivritsuite.com/data/totaltorah/manifest.json';
const TIMES = 'https://ivritsuite.com/data/totaltorah/timings/';
/* Values made in the source's own realm, as plain data of this one. */
const plain = x => JSON.parse(JSON.stringify(x));
const entry = more => ({ file: 'gen-001-001.mp3', video: 'abcDEF_-123', verified: true, timings: 'gen-001-001.txt', timingsVerified: true, ...more });

test('word timings: one onset per word and the end, rising, or nothing', () => {
  const { s, done } = source({});
  assert.deepEqual(plain(s.parseOnsets('0.140,2.262,3.723,10.569\n')), [0.14, 2.262, 3.723]);
  for (const bad of ['', '1.0', '1,1', '2,1,3', '1,x,3', '1,2,3;alert(1)', '-1,2', '1e3,2e3', Array(500).fill(0).map((x, i) => i).join(',')]) {
    assert.equal(s.parseOnsets(bad), null, bad.slice(0, 20));
  }
  done();
});

test('a verse plays from the flagged source only while its entry is verified and well formed', async () => {
  const list = {
    credit: {},
    'Genesis 1:1': entry(),
    'Genesis 1:2': entry({ file: 'gen-001-002.mp3', timings: 'gen-001-002.txt', timingsVerified: false }),
    'Genesis 1:3': entry({ verified: false }),
    'Genesis 1:4': entry({ file: '../../x.mp3' }),
    'Genesis 1:5': entry({ file: 'gen-001-005.mp3', video: 'javascript:alert(1)', timings: '../x.txt' }),
    'Genesis 1:6': entry({ file: 'gen-001-006.mp3', video: null, timings: 'gen-001-006.txt' }),
    'Genesis 1:7': 'not an entry'
  };
  const { s, asked, done } = source({ [LIST]: JSON.stringify(list), [TIMES + 'gen-001-001.txt']: '0.1,0.5,0.9,1.4', [TIMES + 'gen-001-006.txt']: 'nonsense' });
  const a = await s.locate('Genesis 1:1');
  assert.equal(a.at, 0);
  assert.equal(a.track.url, 'https://audio.ivritsuite.com/audio/gen-001-001.mp3');
  assert.deepEqual(plain(a.track.keys), ['Genesis 1:1']);
  assert.deepEqual(plain(a.track.verses), [{ key: 'Genesis 1:1', start: 0, end: null, onsets: [0.1, 0.5, 0.9] }]);
  const credit = a.track.credit();
  assert.equal(credit.text, 'chantCreditTotalTorah');
  assert.equal(credit.links.source.href, 'https://www.adasisrael.org/trope');
  assert.equal(credit.links.video.href, 'https://youtu.be/abcDEF_-123');
  assert.ok(asked.every(r => r.opts.credentials === 'omit' && r.opts.referrerPolicy === 'no-referrer'), 'no cookie, no referrer');

  const b = await s.locate('Genesis 1:2');
  assert.equal(b.track.verses[0].onsets, null, 'timings nobody has heard are not used');
  assert.ok(!asked.some(r => /gen-001-002\.txt/.test(r.url)), 'and not asked for');
  assert.equal(await s.locate('Genesis 1:3'), null, 'not verified');
  assert.equal(await s.locate('Genesis 1:4'), null, 'a file name that is not one');
  const e = await s.locate('Genesis 1:5');
  assert.equal(e.track.verses[0].onsets, null, 'a timings name that is not one');
  assert.equal(e.track.credit().links.video, undefined, 'a video id that is not one is never linked');
  assert.equal(e.track.credit().text, 'chantCreditTotalTorahDirect');
  const f = await s.locate('Genesis 1:6');
  assert.equal(f.track.verses[0].onsets, null, 'unreadable timings: the verse still plays, lit as a whole');
  assert.equal(f.track.credit().links.video, undefined);
  assert.equal(await s.locate('Genesis 1:7'), null);
  assert.equal(await s.locate('Genesis 1:8'), null, 'not in the list');
  assert.equal(await s.locate('Joshua 1:1'), null, 'not a Torah verse');
  assert.equal(asked.filter(r => r.url === LIST).length, 1, 'the list is read once');
  assert.ok(asked.every(r => r.url === LIST || r.url.startsWith(TIMES + 'gen-')), JSON.stringify(asked.map(r => r.url)));
  done();
});

test('a list that cannot be had gives nothing, never throws, and is asked for again', async () => {
  for (const answers of [{}, { [LIST]: new Error('offline') }, { [LIST]: 'not json' }, { [LIST]: '[1,2]' }, { [LIST]: 'x'.repeat(9 * 1024 * 1024) }]) {
    const { s, asked, done } = source(answers);
    assert.equal(await s.locate('Genesis 1:1'), null);
    assert.equal(await s.locate('Genesis 1:1'), null);
    assert.equal(asked.length, 2, 'tried again at the next press');
    done();
  }
  const { s, done } = source({ [LIST]: '{"__proto__":{"Genesis 1:1":{"file":"gen-001-001.mp3","verified":true}}}' });
  assert.equal(await s.locate('Genesis 1:1'), null, 'an entry is the list\'s own, never inherited');
  done();
});
