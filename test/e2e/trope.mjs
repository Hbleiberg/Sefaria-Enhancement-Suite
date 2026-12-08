/* Trope colors: the families of known verses, both looks, overrides, dark and paper palettes,
   vowel colors on top, the settings in the popup and the options page, and that the ranges
   follow Sefaria's re-renders. */
import { pickTab, until, leftovers, sleep, coloredPixels } from './lib.mjs';

const KEYS = ['sofpasuk', 'etnachta', 'katon', 'segol', 'revia', 'geresh', 'rare'];
/* Genesis 1:1, word by word, as the Torah Trainer colors it. */
const GEN_1_1 = 'בראשית=etnachta ברא=etnachta אלהים=etnachta את=sofpasuk השמים=sofpasuk ואת=sofpasuk הארץ=sofpasuk';

/* Everything SES has registered, read from the page's side: the words of the first Hebrew
   block in order, and the families of the block that holds a given verse. */
const state = (page, ref) => page.evaluate(([keys, ref]) => {
  const out = { total: 0, stale: 0, names: [], priority: [], verse: [], at: [], rule: '' };
  const first = document.querySelector('p.segmentText > .contentSpan.he, .sheetItem .he .sourceContentText');
  const seg = ref ? document.querySelector('.basetext .segment[data-ref="' + ref + '"] p.segmentText > .contentSpan.he') : null;
  const inFirst = [], inRef = [];
  const word = live => live.toString().replace(/[֑-ׇ]/g, '');
  for (const k of keys) {
    const h = CSS.highlights.get('ses-trope-' + k);
    if (!h) continue;
    out.names.push(k);
    out.priority.push(h.priority);
    for (const r of h) {
      out.total++;
      if (!r.startContainer.isConnected || !r.endContainer.isConnected) { out.stale++; continue; }
      const live = document.createRange();
      live.setStart(r.startContainer, r.startOffset);
      live.setEnd(r.endContainer, r.endOffset);
      if (first && first.contains(r.startContainer)) inFirst.push({ key: k, range: live });
      if (seg && seg.contains(r.startContainer)) inRef.push({ key: k, range: live });
    }
  }
  const order = list => list.sort((a, b) => a.range.compareBoundaryPoints(Range.START_TO_START, b.range)).map(x => word(x.range) + '=' + x.key);
  out.verse = order(inFirst);
  out.at = order(inRef);
  const style = document.querySelector('style[data-ses="trope"]');
  out.rule = style ? style.textContent : '';
  return out;
}, [KEYS, ref || null]);

const verseBox = (page, ref) => page.evaluate(ref => {
  const r = document.querySelector('.basetext .segment' + (ref ? '[data-ref="' + ref + '"]' : '')).getBoundingClientRect();
  return { x: Math.max(0, Math.floor(r.x)), y: Math.max(0, Math.floor(r.y)), width: Math.floor(r.width), height: Math.floor(r.height) };
}, ref || null);
const settled = async page => { await sleep(250); let a = -1, b = (await state(page)).total; while (a !== b) { await sleep(200); a = b; b = (await state(page)).total; } };
const rule = page => page.evaluate(() => { const s = document.querySelector('style[data-ses="trope"]'); return s ? s.textContent : ''; });

export default async function trope(s, t, { live }) {
  const page = await s.page('reader.html');
  await until(page, () => document.querySelectorAll('.segment').length >= 5);
  const before = await page.evaluate(() => document.documentElement.outerHTML);
  const box = await verseBox(page);
  const plain = await coloredPixels(page, box);
  t.check('starts with nothing registered and nothing colored', (await state(page)).names.length === 0 && plain === 0, { plain });

  /* On: the highlight look. */
  await s.setModule('trope', { on: true, look: 'highlight', colors: {} });
  await until(page, () => !!CSS.highlights.get('ses-trope-sofpasuk') && CSS.highlights.get('ses-trope-sofpasuk').size > 0);
  await settled(page);
  let st = await state(page, 'Genesis 1:2');
  t.check('seven highlights are registered, under vowel colors', st.names.length === 7 && st.priority.every(p => p === -1), st);
  t.check('Genesis 1:1 is colored as the Torah Trainer colors it', st.verse.join(' ') === GEN_1_1, st.verse.join(' '));
  t.check('Genesis 1:2: revia, zakef katon, and a maqaf word with its partner',
    st.at.join(' ') === 'והארץ=revia היתה=etnachta תהו=katon ובהו=katon וחשך=etnachta על=etnachta פני=etnachta תהום=etnachta ' +
      'ורוח=sofpasuk אלהים=katon מרחפת=sofpasuk על=sofpasuk פני=sofpasuk המים=sofpasuk', st.at.join(' '));
  t.check('the rules carry the light palette', /::highlight\(ses-trope-sofpasuk\) \{ background-color: #d6454159; \}/.test(st.rule) && /ses-trope-katon\) \{ background-color: #3b82c459; \}/.test(st.rule), st.rule.slice(0, 200));
  const hl = await coloredPixels(page, box);
  t.check('the colors are really painted', hl > 1000, { hl });
  const initial = st.total;
  await s.shot(page, 'trope-highlight');

  /* The other look changes only the rules. */
  await s.setModule('trope', { look: 'underline' });
  await until(page, () => /text-decoration-line/.test(document.querySelector('style[data-ses="trope"]').textContent));
  st = await state(page);
  const ul = await coloredPixels(page, box);
  t.check('underline: a thick colored line under each word', /ses-trope-sofpasuk\) \{ text-decoration-line: underline; text-decoration-color: #d64541; text-decoration-thickness: 4px;/.test(st.rule) && ul > 200 && ul < hl && st.total === initial, { ul, hl, total: st.total });
  await s.shot(page, 'trope-underline');

  /* An override, and a value that is not a color. */
  await s.setModule('trope', { look: 'highlight', colors: { revia: '#123456', katon: 'red; } body { display: none', nope: '#ffffff' } });
  await until(page, () => /#123456/.test(document.querySelector('style[data-ses="trope"]').textContent));
  st = await state(page);
  t.check('an override replaces one color; anything that is not a color is dropped', /ses-trope-revia\) \{ background-color: #12345659; \}/.test(st.rule) && /ses-trope-katon\) \{ background-color: #3b82c459; \}/.test(st.rule) && !/display|nope|ffffff/.test(st.rule), st.rule.slice(0, 300));
  await s.setModule('trope', { colors: {} });
  await until(page, () => !/#123456/.test(document.querySelector('style[data-ses="trope"]').textContent));

  /* With vowel colors: both are drawn, the vowels on top. */
  await s.setModule('nikud', { on: true, look: 'letter', scheme: 'default', colors: {} });
  await until(page, () => !!CSS.highlights.get('ses-nik-a') && CSS.highlights.get('ses-nik-a').size > 0);
  await sleep(300);
  st = await state(page);
  const both = await page.evaluate(() => ({ nik: CSS.highlights.get('ses-nik-a').priority, trope: CSS.highlights.get('ses-trope-sofpasuk').priority }));
  t.check('with vowel colors on, every word keeps its color and the vowels paint over it', st.total === initial && st.verse.join(' ') === GEN_1_1 && both.nik > both.trope, both);
  await s.shot(page, 'trope-with-vowels');
  await s.setModule('trope', { look: 'underline' });
  await s.setModule('nikud', { look: 'underline' });
  await sleep(400);
  await s.shot(page, 'trope-underline-with-vowel-underline');
  await s.setModule('nikud', { on: false });
  await s.setModule('trope', { look: 'highlight' });
  await until(page, () => !CSS.highlights.get('ses-nik-a') && /background-color/.test(document.querySelector('style[data-ses="trope"]').textContent));

  /* Sefaria re-renders: cantillation off, everything off, both back on, more text, a second
     panel, the sidebar, Hebrew only. The ranges follow, and none is left on text that is gone. */
  await page.evaluate(() => window.fixture.setVowels('partial'));
  await until(page, k => k.every(x => CSS.highlights.get('ses-trope-' + x).size === 0), KEYS);
  t.check('cantillation switched off in the reader: nothing is colored', (await coloredPixels(page, box)) === 0);
  await page.evaluate(() => window.fixture.setVowels('none'));
  await sleep(300);
  t.check('vowels switched off too: still nothing', (await state(page)).total === 0 && (await coloredPixels(page, box)) === 0);
  await page.evaluate(() => window.fixture.setVowels('all'));
  await settled(page);
  st = await state(page);
  t.check('cantillation back on: the same words are colored again', st.total === initial && st.stale === 0 && st.verse.join(' ') === GEN_1_1, { total: st.total, initial, stale: st.stale });
  await page.evaluate(() => window.fixture.loadMore());
  await settled(page);
  const more = (await state(page)).total;
  t.check('text that loads later is colored too', more > initial, { more, initial });
  await page.evaluate(() => { window.fixture.addPanel(); window.fixture.openSidebar(); });
  await settled(page);
  const panels = await state(page);
  t.check('a second panel and the sidebar are colored', panels.total > more && panels.stale === 0, { total: panels.total, more, stale: panels.stale });
  await page.evaluate(() => window.fixture.setLanguage('hebrew'));
  await settled(page);
  st = await state(page);
  t.check('Hebrew only: the replaced text is colored, and no range is left on text that is gone', st.total > 0 && st.stale === 0 && st.verse.join(' ') === GEN_1_1, { total: st.total, stale: st.stale });
  await page.evaluate(() => window.fixture.setLanguage('bilingual'));
  await settled(page);

  /* Sefaria's handlers still run, and a selection is still the page's. */
  await page.evaluate(() => { window.fixture.log.length = 0; });
  await page.click('.basetext .segment[data-ref="Genesis 1:2"]');
  await page.keyboard.press('Escape');
  const log = await page.evaluate(() => window.fixture.log.slice());
  t.check("a verse click and Escape still reach the page's handlers", log.includes('click:Genesis 1:2') && log.includes('escape'), log);
  const sel = await page.evaluate(() => {
    const el = document.querySelector('p.segmentText > .contentSpan.he');
    const r = document.createRange();
    r.selectNodeContents(el);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    const text = getSelection().toString();
    getSelection().removeAllRanges();
    return text === el.textContent && text.length > 20;
  });
  t.check('selecting a verse gives the verse, unchanged', sel);

  /* Dark mode: the brighter palette; paper: the light one. */
  await s.setModule('dark', { on: true, mode: 'on' });
  await until(page, () => /ses-trope-sofpasuk\) \{ background-color: #e0635e59/.test(document.querySelector('style[data-ses="trope"]').textContent));
  st = await state(page);
  const print = st.rule.slice(st.rule.indexOf('@media print'));
  t.check('on a dark page the dark palette is used, and paper keeps the light one', /@media screen \{\n::highlight\(ses-trope-sofpasuk\) \{ background-color: #e0635e59; \}/.test(st.rule) && /ses-trope-sofpasuk\) \{ background-color: #d6454159; \}/.test(print), st.rule.slice(0, 120));
  await until(page, () => getComputedStyle(document.documentElement).getPropertyValue('--ses-dark-css').trim() === '1');
  await sleep(200);
  t.check('on a dark page the colors are painted', (await coloredPixels(page, await verseBox(page))) > 1000);
  await s.shot(page, 'trope-dark');
  await s.setModule('dark', { on: false });
  await until(page, () => /ses-trope-sofpasuk\) \{ background-color: #d64541/.test(document.querySelector('style[data-ses="trope"]').textContent));

  /* A sheet. */
  const sheet = await s.page('sheets.html');
  await until(sheet, () => !!CSS.highlights.get('ses-trope-sofpasuk'));
  await settled(sheet);
  const sh = await state(sheet);
  const editable = await sheet.evaluate(keys => {
    const ed = document.querySelector('[contenteditable]');
    let n = 0;
    for (const k of keys) for (const r of CSS.highlights.get('ses-trope-' + k)) if (ed && ed.contains(r.startContainer)) n++;
    return n;
  }, KEYS);
  t.check('a sheet is colored, and a block being edited is left alone', sh.total > 10 && sh.stale === 0 && editable === 0 && sh.verse.join(' ') === GEN_1_1, { total: sh.total, editable, verse: sh.verse.join(' ') });
  await s.shot(sheet, 'trope-sheet');
  await sheet.close();

  /* The popup: Off and the two looks, the key, and the colors one press away. */
  const popup = await s.extPage('src/ui/popup.html');
  await pickTab(popup, 'read');
  const p = await popup.evaluate(() => {
    const labels = [...document.querySelectorAll('[data-key^="quick.trope"]')].map(i => i.closest('label').textContent.trim());
    const key = document.querySelector('.tkey');
    const fold = document.querySelector('[data-key="trope.colors"]');
    return {
      labels,
      key: key ? [...key.querySelectorAll('li')].map(li => li.textContent.trim()) : [],
      named: !!key && (key.getAttribute('aria-label') || '').length > 3,
      fold: fold ? fold.getAttribute('title') : null,
      learn: (document.querySelector('[data-key="trope.learn"]') || {}).href
    };
  });
  t.check('the popup offers Off, Highlight and Underline', p.labels.length === 3 && p.labels.every(Boolean), p.labels);
  t.check('the Read tab shows the key of the seven families', p.key.length === 7 && p.key.every(x => x.length > 3) && p.named, p.key);
  t.check('"Change colors" opens the options page from the popup, and the trope names are one link away', !!p.fold && p.learn === 'https://ivritsuite.com/trope_tutor.html', p);
  await popup.click('[data-key="quick.trope:underline"]');
  await until(page, () => /text-decoration-line/.test(document.querySelector('style[data-ses="trope"]').textContent));
  t.check('choosing a look in the popup changes the open page', true);
  await s.shot(popup, 'trope-popup');
  await popup.close();
  await s.setModule('trope', { look: 'highlight' });

  /* The options page: seven named color inputs, a change, the reset. */
  const opt = await s.optionsPage();
  await until(opt, () => document.querySelectorAll('[data-mod="trope"] input[type=color]').length === 7);
  const o = await opt.evaluate(() => {
    const card = document.querySelector('[data-mod="trope"]');
    const inputs = [...card.querySelectorAll('input[type=color]')];
    return {
      named: inputs.every(i => (i.getAttribute('aria-label') || '').length > 5),
      first: inputs[0].value,
      order: inputs.map(i => i.getAttribute('data-key').split(':')[1]).join(','),
      sample: card.querySelectorAll('.nsample span').length,
      resetOff: card.querySelector('[data-key="trope.reset"]').getAttribute('aria-disabled')
    };
  });
  t.check('the options page has a named color control for each of the seven families', o.named && o.first === '#d64541' && o.order === 'sofpasuk,etnachta,katon,segol,revia,geresh,rare', o);
  t.check('the sample verses are colored, and Reset waits until something was changed', o.sample === 13 && o.resetOff === 'true', o);
  await opt.evaluate(() => document.querySelector('[data-mod="trope"]').scrollIntoView());
  await sleep(150);
  await s.shot(opt, 'trope-options');
  await opt.evaluate(() => {
    const i = document.querySelector('[data-key="opt.trope.color:segol"]');
    i.value = '#ff00aa';
    i.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await until(page, () => /#ff00aa/.test(document.querySelector('style[data-ses="trope"]').textContent));
  t.check('a color chosen in the options page reaches the open page', true);
  await until(opt, () => document.querySelector('[data-key="trope.reset"]').getAttribute('aria-disabled') !== 'true');
  await opt.click('[data-key="trope.reset"]');
  await until(opt, () => !!document.querySelector('[data-key="trope.reset.yes"]'));
  const asked = await s.ext(() => globalThis.SES.settings.load().then(x => x.trope.colors.segol));
  t.check('Reset asks first and has changed nothing yet', asked === '#ff00aa' && await opt.evaluate(() => document.activeElement.getAttribute('data-key') === 'trope.reset.yes'), asked);
  await opt.click('[data-key="trope.reset.yes"]');
  await until(page, () => !/#ff00aa/.test(document.querySelector('style[data-ses="trope"]').textContent));
  t.check('confirming puts the colors back', (await s.ext(() => globalThis.SES.settings.load().then(x => Object.keys(x.trope.colors).length))) === 0);

  /* Off, without a reload: nothing left. */
  await s.setModule('trope', { on: false });
  await until(page, () => !CSS.highlights.get('ses-trope-sofpasuk') && !document.querySelector('style[data-ses="trope"]'));
  t.check('switching off leaves nothing behind', (await leftovers(page)).length === 0, await leftovers(page));
  /* (Back to the layout the page started in; the fixture marks the verse that was clicked.) */
  await page.evaluate(() => { window.fixture.state.panels = 1; window.fixture.state.sidebar = false; window.fixture.state.lang = 'bilingual'; window.fixture.state.loaded = 5; window.fixture.render(); });
  const offCount = await coloredPixels(page, await verseBox(page));
  t.check('switching off removes every color', offCount === 0, { offCount });
  const after = (await page.evaluate(() => document.documentElement.outerHTML)).replace(/ style=""/g, '');
  let at = 0;
  while (at < before.length && before[at] === after[at]) at++;
  t.check('the document is what it was before', after === before, { before: before.slice(at - 60, at + 60), after: after.slice(at - 60, at + 60) });
  await page.close();

  if (live) {
    await s.setModule('trope', { on: true, look: 'highlight', colors: {} });
    const lp = await s.livePage('https://www.sefaria.org/Genesis.1?lang=bi');
    await until(lp, () => !!document.querySelector('p.segmentText > .contentSpan.he') && !!CSS.highlights.get('ses-trope-sofpasuk'), null, 45000);
    await sleep(3000);
    await settled(lp);
    const ls = await state(lp, 'Genesis 1:2');
    t.check('live reader: words are colored and no range is stale', ls.total >= 300 && ls.stale === 0, { total: ls.total, stale: ls.stale });
    t.check('live reader: Genesis 1:1 is colored as in the Trainer', ls.verse.join(' ') === GEN_1_1, ls.verse.join(' '));
    t.check('live reader: Genesis 1:2 too', ls.at.length === 14 && ls.at[0] === 'והארץ=revia' && ls.at[13] === 'המים=sofpasuk', ls.at.join(' '));
    await s.shot(lp, 'trope-live-reader');
    await lp.close();
    const ps = await s.livePage('https://www.sefaria.org/Psalms.1?lang=bi');
    await until(ps, () => !!document.querySelector('p.segmentText > .contentSpan.he') && !!CSS.highlights.get('ses-trope-sofpasuk'), null, 45000);
    await sleep(3000);
    const pss = await ps.evaluate(() => ({
      marks: /[֑-֮]/.test(document.querySelector('p.segmentText > .contentSpan.he').textContent),
      ref: document.querySelector('.segment[data-ref]').getAttribute('data-ref')
    }));
    t.check('live: Psalms, which has its own system of marks, is not colored', (await state(ps)).total === 0 && pss.marks && /^Psalms 1:/.test(pss.ref), pss);
    await ps.close();
    const sp = await s.livePage('https://voices.sefaria.org/sheets/333332');
    await until(sp, () => !!document.querySelector('.sheetItem .he .sourceContentText') && !!CSS.highlights.get('ses-trope-sofpasuk'), null, 45000);
    await sleep(3000);
    await settled(sp);
    const ss = await state(sp);
    t.check('live sheet: no range is stale', ss.stale === 0, { total: ss.total, verse: ss.verse.slice(0, 10).join(' ') });
    await s.shot(sp, 'trope-live-sheet');
    await sp.close();
    await s.setModule('trope', { on: false });
  }
}
