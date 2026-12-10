/* Trope colors: the families and the marks of known verses, both looks, overrides, the marks
   left uncolored, dark and paper palettes, vowel colors on top, the settings in the popup and
   the options page, and that the ranges follow Sefaria's re-renders. */
import { pickTab, until, leftovers, sleep, coloredPixels } from './lib.mjs';

const KEYS = ['sofpasuk', 'etnachta', 'katon', 'segol', 'revia', 'geresh', 'rare'];
const MARK_KEYS = ['mercha', 'tipcha', 'munach', 'etnachta', 'sof_pasuk', 'mahpach', 'pashta', 'yetiv', 'zakef_katon',
  'zakef_gadol', 'zarka', 'segol', 'shalshelet', 'revia', 'darga', 'tevir', 'kadma', 'geresh', 'geresh_muqdam', 'gershayim',
  'telisha_ketana', 'telisha_gedola', 'pazer', 'mercha_kefula', 'karnei_parah', 'yerach_ben_yomo'];
/* The highlights of each set, as [registered name, what the check calls it]. */
const FAMS = KEYS.map(k => ['ses-trope-' + k, k]);
const MARKS = MARK_KEYS.map(k => ['ses-trope-mark-' + k, k]);
/* Genesis 1:1, word by word, as the Torah Trainer colors it: by phrase and by mark. */
const GEN_1_1 = 'בראשית=etnachta ברא=etnachta אלהים=etnachta את=sofpasuk השמים=sofpasuk ואת=sofpasuk הארץ=sofpasuk';
const GEN_1_1_MARKS = 'בראשית=tipcha ברא=munach אלהים=etnachta את=mercha השמים=tipcha ואת=mercha הארץ=sof_pasuk';

/* Everything SES has registered in one set (the families unless named), read from the page's
   side: the words of the first Hebrew block in order, and those of the block that holds a
   given verse. */
const state = (page, ref, set) => page.evaluate(([names, ref]) => {
  const out = { total: 0, stale: 0, names: [], priority: [], verse: [], at: [], rule: '' };
  const first = document.querySelector('p.segmentText > .contentSpan.he, .sheetItem .he .sourceContentText');
  const seg = ref ? document.querySelector('.basetext .segment[data-ref="' + ref + '"] p.segmentText > .contentSpan.he') : null;
  const inFirst = [], inRef = [];
  const word = live => live.toString().replace(/[֑-ׇ]/g, '');
  for (const [name, k] of names) {
    const h = CSS.highlights.get(name);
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
}, [set || FAMS, ref || null]);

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

  /* By mark: every word moves to its own mark's highlight, and the families empty out. */
  await s.setModule('trope', { by: 'mark' });
  await until(page, () => /ses-trope-mark-tipcha/.test(document.querySelector('style[data-ses="trope"]').textContent) && CSS.highlights.get('ses-trope-mark-tipcha').size > 0);
  let ms = await state(page, 'Genesis 1:2', MARKS);
  let fs = await state(page, null, FAMS);
  t.check('by mark: twenty-six more highlights, under vowel colors; every word moved across and none is left in a family',
    ms.names.length === 26 && ms.priority.every(p => p === -1) && ms.total === initial && fs.total === 0 && fs.names.length === 7, { marks: ms.total, fams: fs.total, initial });
  t.check('by mark: Genesis 1:1 word by word, the last word the sof pasuk', ms.verse.join(' ') === GEN_1_1_MARKS, ms.verse.join(' '));
  t.check('by mark: Genesis 1:2, the pashta written twice and the maqaf words',
    ms.at.join(' ') === 'והארץ=revia היתה=mercha תהו=pashta ובהו=zakef_katon וחשך=tipcha על=munach פני=munach תהום=etnachta ' +
      'ורוח=munach אלהים=zakef_katon מרחפת=tipcha על=mercha פני=mercha המים=sof_pasuk', ms.at.join(' '));
  t.check('by mark: one rule per mark in the Trainer\'s colors, and no family rule',
    (ms.rule.match(/::highlight\(ses-trope-mark-/g) || []).length === 52 && /mark-tipcha\) \{ background-color: #3a9e4e59; \}/.test(ms.rule) &&
    !/ses-trope-sofpasuk\)/.test(ms.rule), ms.rule.slice(0, 200));
  const bm = await coloredPixels(page, box);
  t.check('by mark: the colors are really painted', bm > 1000, { bm });
  await s.shot(page, 'trope-by-mark');
  await s.setModule('trope', { marksOff: MARK_KEYS.filter(k => k !== 'tipcha' && k !== 'etnachta') });
  await until(page, () => !/mark-mercha\)/.test(document.querySelector('style[data-ses="trope"]').textContent));
  ms = await state(page, null, MARKS);
  const two = await coloredPixels(page, box);
  t.check('by mark: only the marks left checked are painted; the rest keep their ranges, unpainted',
    (ms.rule.match(/::highlight\(ses-trope-mark-/g) || []).length === 4 && ms.total === initial && two > 200 && two < bm, { two, bm, total: ms.total });
  await s.shot(page, 'trope-by-mark-two');
  await s.setModule('trope', { marksOff: MARK_KEYS });
  await until(page, () => !/::highlight/.test(document.querySelector('style[data-ses="trope"]').textContent));
  t.check('by mark: with every mark unchecked nothing is painted', (await coloredPixels(page, box)) === 0);
  await s.setModule('trope', { marksOff: [] });
  await page.evaluate(() => window.fixture.setVowels('partial'));
  await until(page, m => m.every(([n]) => CSS.highlights.get(n).size === 0), MARKS);
  t.check('by mark: cantillation switched off in the reader, nothing is colored', (await coloredPixels(page, box)) === 0);
  await page.evaluate(() => window.fixture.setVowels('all'));
  await settled(page);
  ms = await state(page, null, MARKS);
  t.check('by mark: cantillation back on, the same marks again', ms.total === initial && ms.stale === 0 && ms.verse.join(' ') === GEN_1_1_MARKS, { total: ms.total, stale: ms.stale });
  await s.setModule('trope', { by: 'phrase' });
  await until(page, () => CSS.highlights.get('ses-trope-sofpasuk').size > 0 && /ses-trope-sofpasuk\)/.test(document.querySelector('style[data-ses="trope"]').textContent));
  fs = await state(page, null, FAMS);
  t.check('back to phrases: the words move back, and no mark keeps one', fs.total === initial && fs.verse.join(' ') === GEN_1_1 && (await state(page, null, MARKS)).total === 0, { total: fs.total });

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
  await until(page, k => k.every(([n]) => CSS.highlights.get(n).size === 0), FAMS);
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
  await s.setModule('trope', { by: 'mark' });
  await until(page, () => /mark-tipcha\) \{ background-color: #55c06a59/.test(document.querySelector('style[data-ses="trope"]').textContent));
  st = await state(page, null, MARKS);
  t.check('by mark on a dark page: the brighter set, and paper keeps the light one',
    /mark-tipcha\) \{ background-color: #3a9e4e59/.test(st.rule.slice(st.rule.indexOf('@media print'))) && st.total > 0 && (await coloredPixels(page, await verseBox(page))) > 1000);
  await s.shot(page, 'trope-dark-by-mark');
  await s.setModule('trope', { by: 'phrase' });
  await s.setModule('dark', { on: false });
  await until(page, () => /ses-trope-sofpasuk\) \{ background-color: #d64541/.test(document.querySelector('style[data-ses="trope"]').textContent));

  /* A sheet. */
  const sheet = await s.page('sheets.html');
  await until(sheet, () => !!CSS.highlights.get('ses-trope-sofpasuk'));
  await settled(sheet);
  const sh = await state(sheet);
  const editable = await sheet.evaluate(names => {
    const ed = document.querySelector('[contenteditable]');
    let n = 0;
    for (const [name] of names) for (const r of CSS.highlights.get(name)) if (ed && ed.contains(r.startContainer)) n++;
    return n;
  }, FAMS);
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
  const ruleBefore = await rule(page);
  await popup.click('[data-key="opt.trope.names:sephardi"]');
  await until(popup, () => [...document.querySelectorAll('.tkey li')].some(li => li.lastChild.textContent === 'Atnach phrase'));
  const sephKey = await popup.evaluate(() => [...document.querySelectorAll('.tkey li')].map(li => li.lastChild.textContent));
  t.check('Sephardi names: the key names the Atnach and Segolta phrases, and the page is not touched',
    sephKey[1] === 'Atnach phrase' && sephKey[3] === 'Segolta phrase' && sephKey[0] === 'Sof Pasuk phrase' && (await rule(page)) === ruleBefore, sephKey);
  await s.shot(popup, 'trope-popup-sephardi');
  await popup.click('[data-key="opt.trope.names:ashkenazi"]');
  await until(popup, () => [...document.querySelectorAll('.tkey li')].some(li => li.lastChild.textContent === 'Etnachta phrase'));
  await popup.click('[data-key="quick.trope:underline"]');
  await until(page, () => /text-decoration-line/.test(document.querySelector('style[data-ses="trope"]').textContent));
  t.check('choosing a look in the popup changes the open page', true);
  await s.shot(popup, 'trope-popup');
  /* By mark in the popup: the marks are chosen in place; their colors are one press away. */
  await popup.click('[data-key="opt.trope.by:mark"]');
  await until(popup, () => !!document.querySelector('[data-key="trope.marks"]'));
  const pm = () => popup.evaluate(() => {
    const fold = document.querySelector('[data-key="trope.marks"]');
    const boxes = [...document.querySelectorAll('[data-key^="opt.trope.mark:"]')];
    return {
      expanded: fold.getAttribute('aria-expanded'), count: (document.querySelector('[data-key="trope.count"]') || {}).textContent || '',
      boxes: boxes.length, checked: boxes.filter(b => b.checked).length, named: boxes.every(b => b.closest('label').textContent.trim().length > 3),
      colors: document.querySelectorAll('input[type=color]').length, swatches: document.querySelectorAll('.tmark .tswatch').length,
      opens: (document.querySelector('[data-key="trope.colors"]') || { getAttribute: () => null }).getAttribute('title')
    };
  });
  let pmv = await pm();
  t.check('by mark in the popup: how many marks are colored, and the marks folded away', pmv.expanded === 'false' && pmv.boxes === 0 && /26.*26/.test(pmv.count), pmv);
  await popup.click('[data-key="trope.marks"]');
  await until(popup, () => document.querySelectorAll('[data-key^="opt.trope.mark:"]').length === 26);
  pmv = await pm();
  t.check('"Choose trope marks" opens the twenty-six, each named and checked, with a swatch, and "Change colors" opens the options page',
    pmv.expanded === 'true' && pmv.boxes === 26 && pmv.checked === 26 && pmv.named && pmv.colors === 0 && pmv.swatches === 26 && !!pmv.opens, pmv);
  await s.shot(popup, 'trope-popup-marks');
  await popup.click('[data-key="opt.trope.mark:tipcha"]');
  await until(page, () => !/mark-tipcha\)/.test(document.querySelector('style[data-ses="trope"]').textContent));
  t.check('unchecking a mark in the popup uncolors it on the open page', JSON.stringify((await s.ext(() => globalThis.SES.settings.load().then(x => x.trope.marksOff)))) === '["tipcha"]');
  await popup.click('[data-key="trope.none"]');
  await until(page, () => !/::highlight/.test(document.querySelector('style[data-ses="trope"]').textContent));
  await until(popup, () => document.querySelectorAll('[data-key^="opt.trope.mark:"]:checked').length === 0);
  await popup.click('[data-key="trope.all"]');
  await until(page, () => (document.querySelector('style[data-ses="trope"]').textContent.match(/::highlight/g) || []).length === 52);
  await until(popup, () => document.querySelectorAll('[data-key^="opt.trope.mark:"]:checked').length === 26);
  t.check('"Color none" and "Color all" uncheck and check every mark', (await pm()).checked === 26);
  await popup.close();
  await s.setModule('trope', { look: 'highlight', by: 'phrase' });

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

  /* By mark on the options page: a box and a named color per mark, under the families. */
  await opt.click('[data-key="opt.trope.by:mark"]');
  await until(opt, () => document.querySelectorAll('[data-mod="trope"] input[type=color]').length === 26);
  const om = await opt.evaluate(() => {
    const card = document.querySelector('[data-mod="trope"]');
    const inputs = [...card.querySelectorAll('input[type=color]')];
    const boxes = [...card.querySelectorAll('[data-key^="opt.trope.mark:"]')];
    return {
      named: inputs.every(i => /\S{3}/.test(i.getAttribute('aria-label') || '')) && boxes.every(b => b.closest('label').textContent.trim().length > 3),
      boxes: boxes.length, checked: boxes.filter(b => b.checked).length,
      groups: [...card.querySelectorAll('.tgroup')].map(g => g.getAttribute('aria-label')).filter(Boolean).length,
      first: inputs[0].getAttribute('data-key') + '=' + inputs[0].value,
      sample: card.querySelectorAll('.nsample span').length,
      keys: [...card.querySelectorAll('[data-key]')].map(e => e.getAttribute('data-key'))
    };
  });
  t.check('by mark: twenty-six checked marks with a named color each, under the seven families',
    om.named && om.boxes === 26 && om.checked === 26 && om.groups === 7 && om.first === 'opt.trope.mcolor:mercha=#3b82c4' && new Set(om.keys).size === om.keys.length, om);
  t.check('by mark: the sample verses are colored mark by mark', om.sample === 13, om.sample);
  const named = () => opt.evaluate(() => {
    const card = document.querySelector('[data-mod="trope"]');
    const of = k => {
      const box = card.querySelector('[data-key="opt.trope.mark:' + k + '"]');
      return box.closest('label').textContent.trim() + '|' + card.querySelector('[data-key="opt.trope.mcolor:' + k + '"]').getAttribute('aria-label');
    };
    return { pashta: of('pashta'), kadma: of('kadma'), tipcha: of('tipcha'), group: card.querySelectorAll('.tgroup')[1].getAttribute('aria-label') };
  });
  const ashk = await named();
  t.check('by mark, Ashkenazi names: Pashta, Kadma, Tipcha, under the Etnachta phrase',
    /Pashta\|Color for Pashta$/.test(ashk.pashta) && /Kadma\|Color for Kadma$/.test(ashk.kadma) && /Tipcha\|/.test(ashk.tipcha) && ashk.group === 'Etnachta phrase', ashk);
  await opt.click('[data-key="opt.trope.names:sephardi"]');
  await until(opt, () => /Azla/.test(document.querySelector('[data-key="opt.trope.mark:kadma"]').closest('label').textContent));
  const seph = await named();
  t.check('by mark, Sephardi names: the same signs are Kadma and Azla, tipcha is Tarcha, under the Atnach phrase',
    /Kadma\|Color for Kadma$/.test(seph.pashta) && /Azla\|Color for Azla$/.test(seph.kadma) && /Tarcha\|Color for Tarcha$/.test(seph.tipcha) && seph.group === 'Atnach phrase', seph);
  await opt.evaluate(() => document.querySelector('[data-mod="trope"]').scrollIntoView());
  await sleep(150);
  await s.shot(opt, 'trope-options-sephardi');
  await opt.click('[data-key="opt.trope.names:ashkenazi"]');
  await until(opt, () => /Kadma/.test(document.querySelector('[data-key="opt.trope.mark:kadma"]').closest('label').textContent));
  await opt.evaluate(() => document.querySelector('[data-mod="trope"]').scrollIntoView());
  await sleep(150);
  await s.shot(opt, 'trope-options-by-mark');
  await opt.click('[data-key="opt.trope.mark:pazer"]');
  await until(page, () => !/mark-pazer\)/.test(document.querySelector('style[data-ses="trope"]').textContent));
  await until(opt, () => !document.querySelector('[data-key="opt.trope.mark:pazer"]').checked);
  await opt.evaluate(() => {
    const i = document.querySelector('[data-key="opt.trope.mcolor:pazer"]');
    i.value = '#00aa77';
    i.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await until(page, () => /mark-pazer\) \{ background-color: #00aa7759/.test(document.querySelector('style[data-ses="trope"]').textContent));
  const picked = await s.ext(() => globalThis.SES.settings.load().then(x => x.trope));
  t.check('a color picked for an unchecked mark checks it and reaches the open page', picked.markColors.pazer === '#00aa77' && picked.marksOff.length === 0, picked);
  await until(opt, () => document.querySelector('[data-key="opt.trope.mark:pazer"]').checked && document.querySelector('[data-key="trope.reset"]').getAttribute('aria-disabled') !== 'true');
  await opt.click('[data-key="trope.reset"]');
  await opt.click('[data-key="trope.reset.yes"]');
  await until(page, () => !/#00aa77/.test(document.querySelector('style[data-ses="trope"]').textContent));
  t.check('by mark: Reset puts the marks\' colors back and leaves the phrases\' alone',
    (await s.ext(() => globalThis.SES.settings.load().then(x => Object.keys(x.trope.markColors).length))) === 0);

  /* Off, without a reload: nothing left. */
  await s.setModule('trope', { on: false });
  await until(page, () => !CSS.highlights.get('ses-trope-sofpasuk') && !CSS.highlights.get('ses-trope-mark-tipcha') && !document.querySelector('style[data-ses="trope"]'));
  t.check('switching off (colored by mark) leaves nothing behind', (await leftovers(page)).length === 0, await leftovers(page));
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
    await s.setModule('trope', { on: true, look: 'highlight', by: 'phrase', colors: {}, markColors: {}, marksOff: [] });
    const lp = await s.livePage('https://www.sefaria.org/Genesis.1?lang=bi');
    await until(lp, () => !!document.querySelector('p.segmentText > .contentSpan.he') && !!CSS.highlights.get('ses-trope-sofpasuk'), null, 45000);
    await sleep(3000);
    await settled(lp);
    const ls = await state(lp, 'Genesis 1:2');
    t.check('live reader: words are colored and no range is stale', ls.total >= 300 && ls.stale === 0, { total: ls.total, stale: ls.stale });
    t.check('live reader: Genesis 1:1 is colored as in the Trainer', ls.verse.join(' ') === GEN_1_1, ls.verse.join(' '));
    t.check('live reader: Genesis 1:2 too', ls.at.length === 14 && ls.at[0] === 'והארץ=revia' && ls.at[13] === 'המים=sofpasuk', ls.at.join(' '));
    await s.shot(lp, 'trope-live-reader');
    await s.setModule('trope', { by: 'mark' });
    await until(lp, () => CSS.highlights.get('ses-trope-mark-tipcha').size > 0);
    const lm = await state(lp, null, MARKS);
    t.check('live reader by mark: Genesis 1:1 word by word', lm.verse.join(' ') === GEN_1_1_MARKS && lm.total === ls.total, lm.verse.join(' '));
    await s.shot(lp, 'trope-live-by-mark');
    await s.setModule('trope', { by: 'phrase' });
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
