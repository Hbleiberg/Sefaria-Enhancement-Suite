/* Chant-along: nothing is asked of the recordings' host before a press; a verse plays and its
   words light in order; the bar's controls; whole-verse fallback; Sefaria's re-renders; two
   panels; dark; the looks; follow-along; the next recording; an error; and that switching it
   off leaves nothing. The host of the recordings is a stand-in (stand-in.mjs) in every check
   but the --live one. */
import { until, leftovers, sleep, decodePng } from './lib.mjs';
import { pocketTorah } from './stand-in.mjs';

const COMMIT_URL = /^https:\/\/raw\.githubusercontent\.com\/rneiss\/PocketTorah\/[0-9a-f]{40}\/data\/audio\/([A-Za-z-]+-[1-7]\.mp3)$/;

/* What SES shows, read from the page's side: the layer's controls and the two highlights. */
const view = page => page.evaluate(() => {
  const host = document.querySelector('div[data-ses="chant"]');
  const texts = name => {
    const h = CSS.highlights.get(name);
    const out = [];
    if (h) for (const r of h) {
      if (!r.startContainer.isConnected || !r.endContainer.isConnected) { out.push('(stale)'); continue; }
      const live = document.createRange();
      live.setStart(r.startContainer, r.startOffset);
      live.setEnd(r.endContainer, r.endOffset);
      out.push(live.toString());
    }
    return out;
  };
  const out = { mounted: !!host, word: texts('ses-chant-word'), verse: texts('ses-chant-verse') };
  if (!host) return out;
  const root = host.shadowRoot;
  const q = sel => root.querySelector(sel);
  const box = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
  const bar = q('.bar'), vb = q('.vb'), status = q('.status');
  Object.assign(out, {
    barShown: !bar.hidden && getComputedStyle(bar).display !== 'none',
    theme: bar.getAttribute('data-theme') || 'light',
    open: !q('.more').hidden,
    label: q('.ref').textContent,
    status: status.hidden ? '' : status.textContent,
    statusKind: status.getAttribute('data-kind') || '',
    credit: q('.credit').hidden ? '' : q('.credit').textContent,
    links: [...root.querySelectorAll('.credit a')].map(a => a.getAttribute('href') + ' ' + a.getAttribute('rel')),
    play: q('button.main').getAttribute('aria-label'),
    loop: q('.more button[aria-pressed]').getAttribute('aria-pressed'),
    speed: q('input[type="range"]').value,
    vb: vb.hidden ? null : box(vb),
    vbLabel: vb.getAttribute('aria-label'),
    focus: root.activeElement ? (root.activeElement.getAttribute('aria-label') || root.activeElement.tagName) : ''
  });
  return out;
});

/* The middle of one of the bar's controls, for a real click. */
const spot = (page, sel) => page.evaluate(s => {
  const el = document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector(s);
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}, sel);
async function press(page, sel) {
  const at = await spot(page, sel);
  await page.mouse.click(at.x, at.y);
}
const BTN = { play: 'button.main', prev: '.transport button:first-child', next: '.transport button:last-child', loop: '.more button[aria-pressed]', close: '.more button:last-child', speed: 'input[type="range"]' };

/* Put the pointer on a verse (in the first panel unless told otherwise). */
async function hover(page, ref, panel = 0) {
  const at = await page.evaluate(([r, p]) => {
    const seg = document.querySelectorAll('.readerPanelBox:not(.sidebar) .readerPanel')[p].querySelector('.segment[data-ref="' + r + '"]');
    seg.scrollIntoView({ block: 'center' });
    const b = seg.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + Math.min(b.height / 2, 30) };
  }, [ref, panel]);
  await page.mouse.move(at.x + 40, at.y);
  await page.mouse.move(at.x, at.y);
  await until(page, () => { const h = document.querySelector('div[data-ses="chant"]'); return !!h && !h.shadowRoot.querySelector('.vb').hidden; });
  await sleep(80);
}

/* Hover a verse and press its play button; wait until it is the one playing. */
async function playVerse(page, ref, panel = 0) {
  await hover(page, ref, panel);
  const v = await view(page);
  await page.mouse.move(v.vb.x + v.vb.width / 2, v.vb.y + v.vb.height / 2);
  await page.mouse.click(v.vb.x + v.vb.width / 2, v.vb.y + v.vb.height / 2);
  await until(page, r => {
    const root = document.querySelector('div[data-ses="chant"]').shadowRoot;
    return root.querySelector('.ref').textContent === r && root.querySelector('button.main').getAttribute('aria-label') === 'Pause';
  }, ref, 12000);
}

/* The words of a verse as the page shows them, split without any of SES's code. */
const wordsOf = (page, ref) => page.evaluate(r => {
  const he = document.querySelector('.segment[data-ref="' + r + '"] p.segmentText > .contentSpan.he');
  return he.textContent.split(/[\s ־]+/).filter(w => /[א-ת]/.test(w));
}, ref);

/* Watch the lit word until `stop(view)` is true: the distinct values it took, in order. */
async function follow(page, stop, ms = 20000) {
  const seen = [];
  const end = Date.now() + ms;
  for (;;) {
    const v = await view(page);
    const w = v.word.join('+');
    if (w && seen[seen.length - 1] !== w) seen.push(w);
    if (stop(v, seen)) return { seen, last: v };
    if (Date.now() > end) return { seen, last: v, timedOut: true };
    await sleep(70);
  }
}

/* How many pixels of a region are close to a color. */
async function pixelsOf(page, clip, rgb) {
  const img = decodePng(await page.screenshot({ clip }));
  let n = 0;
  for (let i = 0; i < img.data.length; i += img.channels) {
    if (Math.abs(img.data[i] - rgb[0]) < 14 && Math.abs(img.data[i + 1] - rgb[1]) < 14 && Math.abs(img.data[i + 2] - rgb[2]) < 14) n++;
  }
  return n;
}
const boxOf = (page, ref) => page.evaluate(r => {
  const b = document.querySelector('.segment[data-ref="' + r + '"]').getBoundingClientRect();
  return { x: Math.max(0, Math.floor(b.x)), y: Math.max(0, Math.floor(b.y)), width: Math.floor(b.width), height: Math.floor(b.height) };
}, ref);

const ready = page => until(page, () => document.querySelectorAll('.segment').length >= 5);
const layerUp = page => until(page, () => !!document.querySelector('div[data-ses="chant"]'));

/* The flagged suite (chant-flagged.mjs) drives the same player. */
export { view, press, BTN, hover, playVerse, wordsOf, follow, ready, layerUp };

export default async function chant(s, t, { live }) {
  const host = pocketTorah();
  try {
    await fixtureChecks(s, t, host);
  } finally {
    host.remove();
  }
  if (live) await liveCheck(s, t);
}

async function fixtureChecks(s, t, host) {
  const page = await s.page('chant.html');
  await ready(page);
  t.check('off: no layer, no highlight, no request', !(await view(page)).mounted && (await leftovers(page)).length === 0 && host.seen.length === 0);

  /* ---- on ---- */
  await s.setModule('chant', { on: true, speed: 1.5 });
  await layerUp(page);
  let v = await view(page);
  t.check('on: the bar shows, closed, with Play', v.barShown && !v.open && v.play === 'Play' && v.label === '', v);
  t.check('on: nothing has been asked of the recordings\' host', host.seen.length === 0, host.seen);
  const names = await page.evaluate(() => {
    const root = document.querySelector('div[data-ses="chant"]').shadowRoot;
    return {
      role: root.querySelector('.bar').getAttribute('role'),
      barName: root.querySelector('.bar').getAttribute('aria-label'),
      unnamed: [...root.querySelectorAll('button, input, a')].filter(el => !(el.getAttribute('aria-label') || el.textContent.trim())).length,
      inSefaria: document.getElementById('s2').querySelectorAll('[data-ses]').length,
      parent: document.querySelector('div[data-ses="chant"]').parentElement.tagName
    };
  });
  t.check('the bar is a named toolbar and every control has a name', names.role === 'toolbar' && !!names.barName && names.unnamed === 0, names);
  t.check('the layer hangs under <html>, not inside Sefaria\'s app', names.parent === 'HTML' && names.inSefaria === 0, names);

  /* A click on a verse still reaches Sefaria, and arms that verse. */
  const log0 = await page.evaluate(() => window.fixture.log.length);
  const first = await page.evaluate(() => { const b = document.querySelector('.segment[data-ref="Genesis 1:2"]').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + 20 }; });
  await page.mouse.click(first.x, first.y);
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('.ref').textContent === 'Genesis 1:2');
  const clicked = await page.evaluate(n => window.fixture.log.slice(n), log0);
  t.check('a click on a verse reaches Sefaria and chooses where Play starts', clicked.join() === 'click:Genesis 1:2' && host.seen.length === 0, { clicked, seen: host.seen.length });

  /* ---- the verse button ---- */
  await hover(page, 'Genesis 1:1');
  v = await view(page);
  t.check('hovering a verse shows its play button, named for the verse', !!v.vb && v.vbLabel === 'Play Genesis 1:1', v);
  /* Something of the page's own lying over the number (Sefaria's assistant does, on a mid-sized
     screen): the button moves to the verse's other margin; with that taken too, there is none. */
  const cover = (id, box) => page.evaluate(([i, b]) => {
    const old = document.getElementById(i);
    if (old) old.remove();
    if (!b) return;
    const d = document.createElement('div');
    d.id = i;
    d.style.cssText = 'position:fixed;z-index:50;background:#ccd;left:' + (b.x - 20) + 'px;top:' + (b.y - 20) + 'px;width:' + (b.width + 40) + 'px;height:' + (b.height + 40) + 'px';
    document.body.appendChild(d);
  }, [id, box]);
  const spotA = v.vb;
  await cover('cover-a', spotA);
  await until(page, f => { const b = document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('.vb'); return !b.hidden && Math.abs(b.getBoundingClientRect().x - f.x) > 100; }, spotA);
  const spotB = (await view(page)).vb;
  const segBox = await page.evaluate(() => { const b = document.querySelector('.segment[data-ref="Genesis 1:1"]').getBoundingClientRect(); return { left: b.left, right: b.right }; });
  t.check('with its place covered, the button is in the verse\'s other margin, at the same height',
    Math.abs(spotB.y - spotA.y) < 1 && Math.abs((spotA.x + spotA.width / 2 - segBox.left) - (segBox.right - spotB.x - spotB.width / 2)) < 2, { spotA, spotB, segBox });
  await cover('cover-b', spotB);
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('.vb').hidden);
  t.check('with both covered there is no button', true);
  await cover('cover-a', null);
  await cover('cover-b', null);
  await until(page, f => { const b = document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('.vb'); return !b.hidden && Math.abs(b.getBoundingClientRect().x - f.x) < 1; }, spotA);
  t.check('uncovered, it is back under the number', true);
  const expect11 = await wordsOf(page, 'Genesis 1:1');
  await playVerse(page, 'Genesis 1:1');
  const run1 = await follow(page, (x, seen) => x.label !== 'Genesis 1:1' || seen.length >= expect11.length);
  t.check('the words of Genesis 1:1 light one at a time, in order', run1.seen.join(' ') === expect11.join(' '), run1.seen);
  t.check('one recording was asked for, at the pinned commit', host.seen.length >= 1 && host.seen.every(r => COMMIT_URL.test(r.url) && r.name === 'Bereshit-1.mp3'), host.seen.slice(0, 3));
  t.check('the host is told the site, not the page, and gets no cookie',
    host.seen.every(r => !r.cookie && (!r.referer || r.referer === 'https://www.sefaria.org/')), host.seen[0]);
  v = await view(page);
  t.check('the credit shows while it plays, with its two links',
    /Russel Neiss/.test(v.credit) && /Charlie Schwartz/.test(v.credit) && /CC BY-SA 4\.0/.test(v.credit) && /Reform/.test(v.credit) &&
    v.links.join() === 'https://github.com/rneiss/PocketTorah noopener noreferrer,https://creativecommons.org/licenses/by-sa/4.0/ noopener noreferrer', v);

  /* ---- pause, resume, next, previous ---- */
  await playVerse(page, 'Genesis 1:2');
  await follow(page, (x, seen) => seen.length >= 2);
  await press(page, BTN.play);
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('button.main').getAttribute('aria-label') === 'Play');
  const p1 = await view(page);
  await sleep(1300);
  const p2 = await view(page);
  t.check('Pause holds the word', p1.word.length === 1 && p1.word.join() === p2.word.join() && p2.label === 'Genesis 1:2', { p1: p1.word, p2: p2.word });
  await press(page, BTN.play);
  const resumed = await follow(page, (x, seen) => seen.length >= 2, 6000);
  t.check('Play goes on from there', !resumed.timedOut && resumed.last.play === 'Pause', resumed.seen);
  await press(page, BTN.next);
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('.ref').textContent === 'Genesis 1:3');
  await press(page, BTN.prev);
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('.ref').textContent === 'Genesis 1:2');
  t.check('Next and Previous move by a verse', true);

  /* ---- the highlight is painted, in each look, light and dark, and over vowel colors ---- */
  await follow(page, (x, seen) => x.label === 'Genesis 1:2' && seen.length >= 1 && x.word.length === 1, 6000);
  await press(page, BTN.play);
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('button.main').getAttribute('aria-label') === 'Play');
  const box = await boxOf(page, 'Genesis 1:2');
  const rule = () => page.evaluate(() => document.querySelector('style[data-ses="chant"]').textContent);
  t.check('look "highlight": an opaque background is painted on the word', /::highlight\(ses-chant-word\) \{ background-color: #ffe066; color: #141414; \}/.test(await rule()) && await pixelsOf(page, box, [255, 224, 102]) > 150, await rule());
  await s.setModule('nikud', { on: true, look: 'highlight' });
  await until(page, () => !!CSS.highlights.get('ses-nik-a') && CSS.highlights.get('ses-nik-a').size > 0);
  await sleep(400);
  t.check('with vowel colors on, the sung word is still painted the same', await pixelsOf(page, box, [255, 224, 102]) > 150, await pixelsOf(page, box, [255, 224, 102]));
  await s.setModule('nikud', { on: false });
  await s.setModule('chant', { look: 'color' });
  await until(page, () => /color: #b3261e/.test(document.querySelector('style[data-ses="chant"]').textContent));
  t.check('look "text color"', await pixelsOf(page, box, [179, 38, 30]) > 20, await rule());
  await s.setModule('chant', { look: 'underline' });
  await until(page, () => /text-decoration-line: underline/.test(document.querySelector('style[data-ses="chant"]').textContent));
  t.check('look "underline"', await pixelsOf(page, box, [194, 65, 12]) > 20, await rule());
  await s.setModule('chant', { look: 'highlight' });
  await s.setModule('dark', { on: true, mode: 'on' });
  await until(page, () => /#8a6a00/.test(document.querySelector('style[data-ses="chant"]').textContent));
  v = await view(page);
  t.check('dark: the highlight and the bar change with the page', v.theme === 'dark' && await pixelsOf(page, box, [138, 106, 0]) > 150, { theme: v.theme, rule: await rule() });
  await s.setModule('dark', { on: false });
  await until(page, () => /#ffe066/.test(document.querySelector('style[data-ses="chant"]').textContent));
  t.check('the rules are for the screen only', /^@media screen \{[\s\S]*\}$/.test((await rule()).trim()) && !/@media print/.test(await rule()), await rule());
  await s.emulatePrint(page, true);
  await sleep(200);
  const printed = await page.evaluate(() => {
    const root = document.querySelector('div[data-ses="chant"]').shadowRoot;
    return getComputedStyle(root.querySelector('.bar')).display;
  });
  await s.emulatePrint(page, false);
  t.check('on paper the bar is not drawn', printed === 'none', printed);

  /* ---- Sefaria re-renders under the highlight ---- */
  await press(page, BTN.play);
  await follow(page, (x, seen) => seen.length >= 2, 6000);
  await page.evaluate(() => window.fixture.setVowels('none'));
  await sleep(350);
  v = await view(page);
  t.check('vowels off mid-verse: the word is still lit, in the new text', v.word.length === 1 && v.word[0] !== '(stale)' && !/[֑-ׇ]/.test(v.word[0].replace(/[־׃]/g, '')), v.word);
  await page.evaluate(() => window.fixture.setVowels('all'));
  await sleep(350);
  v = await view(page);
  t.check('vowels back on: still lit, with vowels', v.word.length === 1 && /[ְ-ּ]/.test(v.word[0]), v.word);
  await page.evaluate(() => window.fixture.setLanguage('hebrew'));
  await sleep(350);
  v = await view(page);
  t.check('Hebrew only: the word is lit in the new spans', v.word.length === 1 && v.word[0] !== '(stale)' && v.verse.length === 0, v);
  await page.evaluate(() => window.fixture.setLanguage('english'));
  await sleep(350);
  v = await view(page);
  t.check('English only: the translation lights as a whole', v.word.length === 0 && v.verse.length === 1 && /^English placeholder for Genesis 1:[23]\.$/.test(v.verse[0]), v);
  await page.evaluate(() => window.fixture.setLanguage('bilingual'));
  await sleep(350);
  v = await view(page);
  t.check('bilingual again: back to the Hebrew word', v.word.length === 1 && /[א-ת]/.test(v.word[0]) && v.verse.length === 0, v);

  /* ---- loop, then no continuing ---- */
  const expect13 = await wordsOf(page, 'Genesis 1:3');
  await playVerse(page, 'Genesis 1:3');
  await press(page, BTN.loop);
  const looped = await follow(page, (x, seen) => seen.length >= expect13.length + 2, 15000);
  t.check('Repeat: the verse starts again after its last word',
    looped.last.loop === 'true' && looped.last.label === 'Genesis 1:3' && looped.seen.slice(0, expect13.length + 1).join(' ') === expect13.concat(expect13[0]).join(' '), looped);
  await press(page, BTN.loop);
  await s.setModule('chant', { cont: false });
  await sleep(300);
  const ended = await follow(page, x => x.play === 'Play', 12000);
  t.check('with "Keep going" off the sound stops at the end of the verse', !ended.timedOut && ended.last.label === 'Genesis 1:3' && ended.last.word.length === 0 && ended.last.verse.length === 0, ended.last);
  await s.setModule('chant', { cont: true });

  /* ---- a verse whose words do not match the timings lights as a whole ---- */
  await playVerse(page, 'Genesis 1:4');
  await sleep(500);
  v = await view(page);
  t.check('a verse with a different word count lights as a whole and says so', v.word.length === 0 && v.verse.length === 1 && /not timed/.test(v.status), v);

  /* ---- two panels ---- */
  await page.evaluate(() => window.fixture.addPanel());
  await until(page, () => document.querySelectorAll('.readerPanelBox:not(.sidebar) .readerPanel').length === 2);
  await playVerse(page, 'Genesis 1:2', 1);
  const two = await follow(page, x => x.word.length === 2, 6000);
  t.check('two panels showing the verse: the word is lit in both', !two.timedOut && two.last.word[0] === two.last.word[1], two.last.word);
  await page.evaluate(() => { window.fixture.state.panels = 1; window.fixture.render(); });
  await sleep(300);

  /* ---- more text loads; ketiv and qere; the next recording; follow-along ---- */
  await page.evaluate(() => window.fixture.loadMore());
  await until(page, () => !!document.querySelector('.segment[data-ref="Genesis 2:4"]'));
  await playVerse(page, 'Deuteronomy 28:27');
  const kq = await follow(page, (x, seen) => seen.length >= 5, 9000);
  const kqWords = await page.evaluate(() => {
    const he = document.querySelector('.segment[data-ref="Deuteronomy 28:27"] p.segmentText > .contentSpan.he');
    return { written: he.querySelector('.mam-kq-k').textContent, read: he.querySelector('.mam-kq-q').textContent.replace(/[\[\]]/g, '') };
  });
  t.check('a verse loaded later plays; the read form is lit and the written form is passed over',
    kq.seen.length >= 5 && kq.seen[4] === kqWords.read && kq.seen.indexOf(kqWords.written) === -1, { seen: kq.seen, kqWords });

  const before = host.seen.filter(r => r.name === 'Bereshit-2.mp3').length;
  /* A short window, so that the next verse is below what can be seen. */
  await s.setViewport(page, 1280, 420);
  await playVerse(page, 'Genesis 2:3');
  await page.evaluate(() => { document.querySelector('.textColumn').scrollTop = 0; });
  const crossed = await follow(page, x => x.label === 'Genesis 2:4' && x.word.length === 1, 25000);
  const expect24 = await wordsOf(page, 'Genesis 2:4');
  t.check('at the end of a recording the next one starts with the next verse',
    !crossed.timedOut && crossed.last.word[0] === expect24[0] && host.seen.filter(r => r.name === 'Bereshit-2.mp3').length > before, { last: crossed.last, names: [...new Set(host.seen.map(r => r.name))] });
  await sleep(1200);
  const inView = await page.evaluate(() => {
    const col = document.querySelector('.textColumn').getBoundingClientRect();
    const b = document.querySelector('.segment[data-ref="Genesis 2:4"] .contentSpan.he').getBoundingClientRect();
    return { top: b.top - col.top, bottom: Math.min(col.bottom, innerHeight) - b.bottom, scrollTop: document.querySelector('.textColumn').scrollTop };
  });
  t.check('follow-along brings the sung verse into view', inView.top >= 0 && inView.bottom >= 0 && inView.scrollTop > 0, inView);
  await s.setViewport(page, 1280, 800);

  /* ---- a narrow screen: the bar wraps to a second row rather than run off the edge ---- */
  const barFit = () => page.evaluate(() => {
    const root = document.querySelector('div[data-ses="chant"]').shadowRoot;
    const bar = root.querySelector('.bar').getBoundingClientRect();
    const parts = [...root.querySelectorAll('.bar button, .bar input, .bar .ref')].filter(el => el.getClientRects().length);
    const boxes = parts.map(el => el.getBoundingClientRect());
    return {
      width: innerWidth, bar: [Math.round(bar.left), Math.round(bar.right)], parts: parts.length,
      outside: boxes.filter(b => b.left < bar.left - 0.5 || b.right > bar.right + 0.5 || b.left < 0 || b.right > innerWidth).length,
      rows: new Set(boxes.map(b => Math.round((b.top + b.bottom) / 2 / 10))).size
    };
  });
  await sleep(300);
  let fit = await barFit();
  t.check('on a wide screen the bar is one row', fit.parts >= 7 && fit.rows === 1 && fit.outside === 0, fit);
  for (const width of [390, 320]) {
    await s.setViewport(page, width, 800);
    await sleep(400);
    fit = await barFit();
    t.check(`at ${width} px every control of the bar is inside it and on the screen, in two rows`, fit.width === width && fit.parts >= 7 && fit.outside === 0 && fit.rows === 2 && fit.bar[0] >= 0 && fit.bar[1] <= width, fit);
  }
  await s.setViewport(page, 1280, 800);
  await sleep(300);

  /* ---- the keyboard: the shortcut's message, and the bar's own keys ---- */
  const toggled = async () => s.ext(() => new Promise(resolve => {
    chrome.tabs.query({ url: 'https://www.sefaria.org/*' }, tabs => {
      let left = tabs.length;
      if (!left) resolve(0);
      tabs.forEach(tab => chrome.tabs.sendMessage(tab.id, { type: 'ses:chant-toggle' }, () => { void chrome.runtime.lastError; if (!--left) resolve(tabs.length); }));
    });
  }));
  await toggled();
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('button.main').getAttribute('aria-label') === 'Play');
  await toggled();
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('button.main').getAttribute('aria-label') === 'Pause');
  t.check('the shortcut\'s message pauses and plays', true);
  const command = await s.ext(() => new Promise(resolve => chrome.commands.getAll(list => resolve(list.filter(c => c.name === 'chant-toggle').map(c => c.description)))));
  t.check('the browser knows the shortcut by a translated name', command.length === 1 && /play or pause/i.test(command[0]), command);

  await press(page, BTN.speed);
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('input[type="range"]').value === '0.55');
  let stored = null;
  for (let i = 0; i < 30 && stored !== 0.55; i++) { await sleep(100); stored = await s.ext(() => globalThis.SES.settings.load().then(x => x.chant.speed)); }
  t.check('the speed slider works from the keyboard and is remembered', stored === 0.55, stored);
  await page.keyboard.down('Shift');
  await page.keyboard.press('Tab');
  await page.keyboard.up('Shift');
  const ring = await page.evaluate(() => {
    const el = document.querySelector('div[data-ses="chant"]').shadowRoot.activeElement;
    return { name: el && el.getAttribute('aria-label'), outline: el && getComputedStyle(el).outlineStyle, width: el && getComputedStyle(el).outlineWidth };
  });
  t.check('Tab moves between the controls and the focus ring is drawn', ring.name === 'Repeat this verse' && ring.outline === 'solid' && ring.width === '3px', ring);
  await page.keyboard.press('Enter');
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('.more button[aria-pressed]').getAttribute('aria-pressed') === 'true');
  await page.keyboard.press('Enter');
  t.check('a control is pressed with the keyboard', true);
  await s.setModule('chant', { speed: 1.5 });

  /* ---- Sefaria's own handling is untouched ---- */
  const log1 = await page.evaluate(() => window.fixture.log.length);
  await press(page, BTN.next);
  await sleep(200);
  await page.evaluate(() => { document.querySelector('.segment[data-ref="Genesis 1:1"]').focus(); });
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  const log2 = await page.evaluate(n => window.fixture.log.slice(n), log1);
  t.check('a press on the bar is not seen by Sefaria as a verse click, and its keys still reach it', log2.join() === 'key:Enter:Genesis 1:1,escape', log2);
  const copied = await page.evaluate(() => {
    const he = document.querySelector('.segment[data-ref="Genesis 1:1"] .contentSpan.he');
    const r = document.createRange();
    r.selectNodeContents(he);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    const n = window.fixture.log.length;
    document.execCommand('copy');
    const out = { text: String(sel).length, log: window.fixture.log.slice(n) };
    sel.removeAllRanges();
    return out;
  });
  t.check('selecting and copying work as before', copied.text > 10 && copied.log.join() === 'copy:' + copied.text, copied);

  /* ---- an error is shown and the module stays on ---- */
  host.fail(true);
  await playVerse(page, 'Numbers 10:10').catch(() => {});
  const failed = await follow(page, x => x.statusKind === 'error', 12000);
  t.check('a recording that cannot be had is reported in the bar', !failed.timedOut && /could not be played/.test(failed.last.status) && failed.last.play === 'Play', failed.last);
  host.fail(false);
  await press(page, BTN.play);
  const retried = await follow(page, x => x.word.length === 1 && x.label === 'Numbers 10:10', 12000);
  t.check('Play tries again, and it plays', !retried.timedOut && retried.last.statusKind === '', retried.last);

  /* ---- close ---- */
  await press(page, BTN.close);
  await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('.more').hidden);
  v = await view(page);
  const quiet = host.seen.length;
  await sleep(900);
  t.check('Close stops the sound, clears the highlight and folds the bar', v.word.length === 0 && v.verse.length === 0 && v.play === 'Play' && v.credit === '' && host.seen.length === quiet, v);
  await page.close();

  /* ---- off without a reload leaves nothing ---- */
  const page2 = await s.page('chant.html');
  await ready(page2);
  await layerUp(page2);
  await s.setModule('chant', { on: false });
  await until(page2, () => !document.querySelector('[data-ses]'));
  const pristine = await s.page('chant.html');
  await ready(pristine);
  const same = await page2.evaluate(() => document.documentElement.outerHTML) === await pristine.evaluate(() => document.documentElement.outerHTML);
  await s.setModule('chant', { on: true });
  await layerUp(page2);
  await playVerse(page2, 'Genesis 1:1');
  await follow(page2, (x, seen) => seen.length >= 1, 6000);
  const asked = host.seen.length;
  await s.setModule('chant', { on: false });
  await until(page2, () => !document.querySelector('[data-ses]'));
  await sleep(1200);
  const left = await leftovers(page2);
  t.check('switched off before anything played: the document is as Sefaria made it', same);
  t.check('switched off while playing: nothing is left, and nothing more is asked for', left.length === 0 && host.seen.length === asked, { left, asked, now: host.seen.length });
  await page2.close();
  await pristine.close();

  /* ---- a page with no Torah verse: on, and nothing is added ---- */
  const sheets = await s.page('sheets.html');
  await sleep(600);
  await s.setModule('chant', { on: true });
  await sleep(600);
  t.check('on a page with no Torah verse nothing is drawn', (await leftovers(sheets)).length === 0, await leftovers(sheets));
  await sheets.close();

  /* ---- the options page ---- */
  const opt = await s.optionsPage();
  await until(opt, () => !!document.querySelector('[data-mod="chant"] [data-key="opt.chant.speed"]'));
  const o = await opt.evaluate(() => {
    const card = document.querySelector('[data-mod="chant"]');
    return {
      /* The controls: the heading carries a key too, so a redraw can hand the focus back to it. */
      keys: [...card.querySelectorAll('[data-key]')].map(e => e.getAttribute('data-key')).filter(k => !/:/.test(k) && !/^head\./.test(k)),
      segs: [...card.querySelectorAll('legend')].map(l => l.textContent),
      shortcut: card.querySelector('[data-chant-shortcut]').textContent,
      text: card.textContent,
      accent: getComputedStyle(card.querySelector('[data-key="opt.chant.speed"]')).accentColor,
      dark: matchMedia('(prefers-color-scheme: dark)').matches
    };
  });
  t.check('options: look, pause, speed and the two switches; no choice of recording in a default build',
    o.keys.join() === 'on.chant,opt.chant.speed,opt.chant.cont,opt.chant.follow' && o.segs.length === 2 && !/Recording\b(?! ©)/.test(o.segs.join()), o);
  t.check('options: the shortcut line and the note on where recordings come from', /shortcut/i.test(o.shortcut) && /GitHub/.test(o.text) && /PocketTorah/.test(o.text), o.shortcut);
  t.check('options: the speed slider is drawn in the page\'s accent color, not the browser\'s own',
    o.accent === (o.dark ? 'rgb(224, 168, 50)' : 'rgb(26, 39, 68)'), o.accent);
}

/* One verse from the real host, on the real site. */
async function liveCheck(s, t) {
  await s.setModule('chant', { on: true, speed: 1 });
  const page = await s.livePage('https://www.sefaria.org/Genesis.1?lang=bi');
  await until(page, () => !!document.querySelector('div[data-ses="chant"]'), null, 60000);
  /* Sefaria's own pop-up, if it shows one (it comes a few seconds after the text), is closed as
     a reader would close it: under it, a verse has no play button. */
  for (let i = 0; i < 12; i++) {
    await sleep(500);
    if (await page.evaluate(() => { const c = document.querySelector('#interruptingMessageClose'); if (c) c.click(); return !!c; })) break;
  }
  await sleep(600);
  const expect = await wordsOf(page, 'Genesis 1:3');
  await playVerse(page, 'Genesis 1:3');
  const run = await follow(page, (x, seen) => x.label !== 'Genesis 1:3' || seen.length >= expect.length, 30000);
  t.check('live: Genesis 1:3 plays from the real host and its words light in order', run.seen.join(' ') === expect.join(' '), { seen: run.seen, expect });
  t.check('live: the credit shows', /Russel Neiss/.test(run.last.credit), run.last.credit);
  await press(page, BTN.close);
  await s.setModule('chant', { on: false });
  await until(page, () => !document.querySelector('[data-ses]'));
  t.check('live: off leaves nothing', (await leftovers(page)).length === 0, await leftovers(page));
  await page.close();
}
