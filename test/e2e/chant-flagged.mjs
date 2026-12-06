/* Chant-along's second recording source, which only a package built with --with-totaltorah
   holds (flags/totaltorah/README.md). Run by name, after that build:

     node scripts/build.mjs --with-totaltorah
     node test/e2e/run.mjs chromium chant-flagged

   Nothing of Cantor Brown's is used: the list of verses, the word timings and the sound are
   stand-ins (stand-in.mjs), and the video ids are made up. */
import { until, leftovers, sleep } from './lib.mjs';
import { pocketTorah, totalTorah } from './stand-in.mjs';
import { view, press, BTN, playVerse, wordsOf, follow, ready, layerUp } from './chant.mjs';

export const dist = 'with-totaltorah';

const VIDEO = 'abcDEF_-123';
const ENTRIES = {
  'Genesis 1:1': { file: 'gen-001-001.mp3', video: VIDEO, verified: true, timings: 'gen-001-001.txt', timingsVerified: true },
  /* Heard, its timings not yet: it plays and is lit as a whole. */
  'Genesis 1:2': { file: 'gen-001-002.mp3', video: VIDEO, verified: true, timings: 'gen-001-002.txt', timingsVerified: false },
  /* Not heard: this verse is PocketTorah's. */
  'Genesis 1:3': { file: 'gen-001-003.mp3', video: VIDEO, verified: false, timings: 'gen-001-003.txt', timingsVerified: false },
  /* Recorded directly: there is no video to link to. */
  'Genesis 1:5': { file: 'gen-001-005.mp3', video: null, direct: 'direct-gen-001-005', verified: true, timings: 'gen-001-005.txt', timingsVerified: true },
  /* A file name that is not one: never asked for. */
  'Genesis 1:4': { file: '../../evil.mp3', video: 'javascript:1', verified: true, timings: 'gen-001-004.txt', timingsVerified: true }
};

const labelIs = (page, ref) => until(page, r => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('.ref').textContent === r, ref, 15000);

export default async function chantFlagged(s, t) {
  const pocket = pocketTorah();
  let tt = null;
  try {
    const page = await s.page('chant.html');
    await ready(page);
    const count = async ref => (await wordsOf(page, ref)).length;
    tt = totalTorah(ENTRIES, {
      'gen-001-001.txt': await count('Genesis 1:1'), 'gen-001-002.txt': await count('Genesis 1:2'),
      'gen-001-003.txt': await count('Genesis 1:3'), 'gen-001-005.txt': await count('Genesis 1:5'), 'gen-001-004.txt': await count('Genesis 1:4')
    });

    /* ---- the choice is offered, and PocketTorah is still what plays until it is made ---- */
    const opt = await s.optionsPage();
    await until(opt, () => !!document.querySelector('[data-mod="chant"] [data-key="opt.chant.speed"]'));
    const o = await opt.evaluate(() => {
      const card = document.querySelector('[data-mod="chant"]');
      return { segs: [...card.querySelectorAll('legend')].map(l => l.textContent), text: card.textContent };
    });
    t.check('options: a choice of recording, each named with its melody', o.segs.includes('Recording') && /PocketTorah \(Reform melody\)/.test(o.text) && /Total Torah \(Conservative melody\)/.test(o.text), o.segs);
    t.check('options: the note names both hosts', /GitHub/.test(o.text) && /Cantor Arianne Brown/.test(o.text) && /Adas Israel Congregation/.test(o.text));

    await s.setModule('chant', { on: true, speed: 1.5, cont: false });
    await layerUp(page);
    await playVerse(page, 'Genesis 1:1');
    await follow(page, (x, seen) => seen.length >= 2);
    let v = await view(page);
    t.check('with PocketTorah chosen, nothing is asked of the other hosts', pocket.seen.length >= 1 && tt.data.length === 0 && tt.audio.length === 0 && /Russel Neiss/.test(v.credit), { data: tt.data.length, audio: tt.audio.length });
    await press(page, BTN.close);

    /* ---- chosen: nothing before a press, then the list, the verse's timings and its sound ---- */
    await s.setModule('chant', { source: 'totaltorah' });
    await sleep(700);
    pocket.seen.length = 0;
    t.check('chosen, and still nothing asked for before a press', tt.data.length === 0 && tt.audio.length === 0, { data: tt.data, audio: tt.audio });
    const expect11 = await wordsOf(page, 'Genesis 1:1');
    await playVerse(page, 'Genesis 1:1');
    const run1 = await follow(page, (x, seen) => x.label !== 'Genesis 1:1' || seen.length >= expect11.length);
    t.check('the words of Genesis 1:1 light in order from the other source', run1.seen.join(' ') === expect11.join(' '), { seen: run1.seen, timedOut: !!run1.timedOut, label: run1.last.label, play: run1.last.play, status: run1.last.status, data: tt.data.map(r => r.name), audio: tt.audio.map(r => r.name + ' ' + r.range) });
    t.check('asked for: the list, that verse\'s timings and that verse\'s sound, and nothing of PocketTorah',
      tt.data.map(r => r.name).join() === 'manifest.json,gen-001-001.txt' && tt.audio.length >= 1 && tt.audio.every(r => r.name === 'gen-001-001.mp3') && pocket.seen.length === 0,
      { data: tt.data.map(r => r.name), audio: tt.audio.map(r => r.name), pocket: pocket.seen.length });
    t.check('the list and the timings are asked for with no cookie and no referrer', tt.data.every(r => !r.cookie && !r.referer), tt.data);
    t.check('the sound is asked for with no cookie, and the host is told the site at most', tt.audio.every(r => !r.cookie && (!r.referer || r.referer === 'https://www.sefaria.org/')), tt.audio[0]);
    v = await view(page);
    t.check('the credit names the cantor and the congregation and links to the series and to the verse\'s video',
      /Cantor Arianne Brown/.test(v.credit) && /Adas Israel Congregation/.test(v.credit) && /Conservative/.test(v.credit) && !/Russel Neiss/.test(v.credit) &&
      v.links.join() === 'https://www.adasisrael.org/trope noopener noreferrer,https://youtu.be/' + VIDEO + ' noopener noreferrer', { credit: v.credit, links: v.links });

    /* ---- a verse whose timings nobody has heard: the whole verse ---- */
    await playVerse(page, 'Genesis 1:2');
    await until(page, () => document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('button.main').getAttribute('aria-label') === 'Pause');
    await sleep(500);
    v = await view(page);
    t.check('unheard timings are never asked for, and the verse is lit as a whole',
      v.word.length === 0 && v.verse.length >= 1 && !tt.data.some(r => r.name === 'gen-001-002.txt') && tt.audio.some(r => r.name === 'gen-001-002.mp3'), { word: v.word, verse: v.verse.length, data: tt.data.map(r => r.name) });

    /* ---- keep going: the next verse is the next file; a verse it lacks is PocketTorah's ---- */
    await s.setModule('chant', { cont: true });
    await sleep(400);
    await playVerse(page, 'Genesis 1:2');
    await labelIs(page, 'Genesis 1:3');
    await follow(page, (x, seen) => seen.length >= 2, 15000);
    v = await view(page);
    t.check('after its last word the next verse starts by itself', v.label === 'Genesis 1:3');
    t.check('a verse the other source has not approved plays from PocketTorah, and the credit says so',
      pocket.seen.length >= 1 && !tt.audio.some(r => r.name === 'gen-001-003.mp3') && /Russel Neiss/.test(v.credit) && !/Arianne/.test(v.credit), { pocket: pocket.seen.length, credit: v.credit });

    /* ---- a verse recorded directly: no video to link to ---- */
    await playVerse(page, 'Genesis 1:5');
    await until(page, () => /Arianne/.test(document.querySelector('div[data-ses="chant"]').shadowRoot.querySelector('.credit').textContent));
    v = await view(page);
    t.check('a verse with no video credits the cantor and links to the series only',
      v.label === 'Genesis 1:5' && /Cantor Arianne Brown/.test(v.credit) && /Adas Israel Congregation/.test(v.credit) && v.links.join() === 'https://www.adasisrael.org/trope noopener noreferrer', { credit: v.credit, links: v.links, label: v.label });

    /* ---- what the list says is data: a bad file name is never asked for ---- */
    await s.setModule('chant', { cont: false });
    await sleep(300);
    const before = tt.audio.length;
    await playVerse(page, 'Genesis 1:4');
    await sleep(800);
    v = await view(page);
    t.check('an entry whose file name is not one is ignored, and PocketTorah plays the verse',
      tt.audio.length === before && /Russel Neiss/.test(v.credit) && !v.links.some(l => /javascript/.test(l)), { audio: tt.audio.slice(before), credit: v.credit });
    await press(page, BTN.close);

    /* ---- the list cannot be had: PocketTorah plays, and the next press asks again ---- */
    const fresh = await s.page('chant.html');
    await ready(fresh);
    await layerUp(fresh);
    tt.fail(true);
    const asked = tt.data.length;
    await playVerse(fresh, 'Genesis 1:1');
    await follow(fresh, (x, seen) => seen.length >= 2);
    v = await view(fresh);
    t.check('when the list cannot be read the verse plays from PocketTorah', tt.data.length === asked + 1 && /Russel Neiss/.test(v.credit), { asked: tt.data.length - asked, credit: v.credit });
    tt.fail(false);
    await press(fresh, BTN.close);
    await playVerse(fresh, 'Genesis 1:1');
    await follow(fresh, (x, seen) => seen.length >= 2);
    v = await view(fresh);
    t.check('and the list is asked for again at the next press', /Cantor Arianne Brown/.test(v.credit), v.credit);

    /* ---- off: nothing is left, and nothing more is asked for ---- */
    await s.setModule('chant', { on: false });
    await until(fresh, () => !document.querySelector('[data-ses]'));
    const n = [tt.data.length, tt.audio.length, pocket.seen.length].join();
    await sleep(900);
    t.check('switched off while playing: nothing is left, and nothing more is asked for',
      (await leftovers(fresh)).length === 0 && (await leftovers(page)).length === 0 && [tt.data.length, tt.audio.length, pocket.seen.length].join() === n, await leftovers(fresh));
    await fresh.close();
    await page.close();
  } finally {
    pocket.remove();
    if (tt) tt.remove();
  }
}
