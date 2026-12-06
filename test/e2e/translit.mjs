/* Transliteration: the line under each vowelled Hebrew block, its styles, sizes and the name,
   that it follows Sefaria's re-renders, and that it leaves nothing behind. */
import { until, leftovers, sleep } from './lib.mjs';

const ATTR = 'data-ses-translit';
const HE = 'p.segmentText > .contentSpan.he, .sheetItem .he .sourceContentText';

const state = page => page.evaluate(([attr, he]) => {
  const all = [...document.querySelectorAll('[' + attr + ']')];
  const blocks = [...document.querySelectorAll(he)];
  const first = blocks[0];
  const after = first ? getComputedStyle(first, '::after') : null;
  const byRef = {};
  for (const el of all) {
    const seg = el.closest('.segment[data-ref]');
    if (seg && !el.closest('.sidebar, .connectionsPanel') && !(seg.getAttribute('data-ref') in byRef)) byRef[seg.getAttribute('data-ref')] = el.getAttribute(attr);
  }
  return {
    count: all.length,
    onEnglish: all.filter(el => el.matches('.en') || el.closest('.sheetItem .en')).length,
    inEditable: all.filter(el => el.closest('[contenteditable]')).length,
    first: first ? first.getAttribute(attr) : null,
    byRef,
    content: after ? after.content : '',
    display: after ? after.display : '',
    direction: after ? after.direction : '',
    fontSize: after ? parseFloat(after.fontSize) : 0,
    heSize: first ? parseFloat(getComputedStyle(first).fontSize) : 0,
    lib: false
  };
}, [ATTR, HE]);
const settled = async page => { await sleep(200); let a = '', b = JSON.stringify((await state(page)).byRef) + (await state(page)).count; while (a !== b) { await sleep(200); a = b; const st = await state(page); b = JSON.stringify(st.byRef) + st.count; } };

/* Where each verse number sits against its verse (0 is beside it), and how many times the page
   was told that the window had changed size. Sefaria, and the fixture like it, places the
   numbers by script and measures again only then (src/sefaria/layout.js). */
const numbersOf = page => page.evaluate(() => ({
  off: [...document.querySelectorAll('.readerPanelBox:not(.sidebar) .basetext .segment')].map(seg =>
    Math.round(seg.querySelector('.segmentNumber').getBoundingClientRect().top - seg.getBoundingClientRect().top)),
  told: window.fixture ? window.fixture.resizes : -1
}));
const beside = (n, slack = 1) => n.off.length > 0 && n.off.every(d => Math.abs(d) <= slack);
/* Longer than layout.js waits before it tells the page. */
const TOLD = 450;

export default async function translit(s, t, { live }) {
  const page = await s.page('reader.html');
  await until(page, () => document.querySelectorAll('.segment').length >= 5);
  const before = await page.evaluate(() => document.documentElement.outerHTML);
  const height0 = await page.evaluate(() => document.querySelector('.basetext .segment').getBoundingClientRect().height);
  let st = await state(page);
  t.check('starts with no line and no pseudo-element', st.count === 0 && (st.content === 'none' || st.content === 'normal'), st);
  await sleep(TOLD);
  let nb = await numbersOf(page);
  t.check('while it is off the page is told nothing', nb.told === 0 && beside(nb), nb);

  /* On. */
  await s.setModule('translit', { on: true, style: 'modernIsraeli', size: 'medium', name: 'adonai' });
  await until(page, a => document.querySelectorAll('[' + a + ']').length >= 5, ATTR);
  await settled(page);
  st = await state(page);
  t.check('each Hebrew verse gets its reading, and no English block does', st.count === 5 && st.onEnglish === 0, st);
  t.check('Genesis 1:1 reads as the Torah Trainer reads it', st.byRef['Genesis 1:1'] === 'bereshit bara elohim et hashamayim veet haarets', st.byRef['Genesis 1:1']);
  t.check('a maqaf stays a hyphen; a paseq and a paragraph mark are not read', st.byRef['Genesis 1:3'] === 'vayomer elohim yehi or vayehi-or' && st.byRef['Genesis 1:5'] === 'vayikra elohim laor yom velakhoshekh kara layla vayehi-erev vayehi-voker yom ekhad', st.byRef);
  t.check('it is drawn as its own left-to-right line, smaller than the Hebrew', st.display === 'block' && st.direction === 'ltr' && /bereshit/.test(st.content) && st.fontSize < st.heSize && st.fontSize > st.heSize * 0.5, st);
  const height1 = await page.evaluate(() => document.querySelector('.basetext .segment').getBoundingClientRect().height);
  t.check('the line takes room under the verse', height1 > height0 + 10, { height0, height1 });
  await sleep(TOLD);
  nb = await numbersOf(page);
  t.check('the verses moved down, and each verse number is beside its verse again', nb.told >= 1 && beside(nb), nb);
  await sleep(700);
  t.check('the page is told when the lines go in, and not again while nothing changes', (await numbersOf(page)).told === nb.told, { then: nb.told, now: (await numbersOf(page)).told });
  const kids = await page.evaluate(he => [...document.querySelectorAll(he)].every(el => !el.querySelector('[data-ses], [class^="ses-"]')) && document.querySelectorAll('.segment').length, HE);
  t.check('no element was added to the text', kids === 5, kids);
  await s.shot(page, 'translit-reader');

  /* Styles, name, size. */
  await s.setModule('translit', { style: 'ashkenazi' });
  await until(page, a => /bereyshis/.test(document.querySelector('[' + a + ']').getAttribute(a)), ATTR);
  await settled(page);
  t.check('Ashkenazi', (await state(page)).byRef['Genesis 1:1'] === 'bereyshis boro eloyhim eys hashomayim veeys hoorets', (await state(page)).byRef['Genesis 1:1']);
  await s.setModule('translit', { style: 'sbl' });
  await until(page, a => /bərēʾšît/.test(document.querySelector('[' + a + ']').getAttribute(a)), ATTR);
  t.check('SBL', true);
  await s.setModule('translit', { style: 'brill' });
  await until(page, a => /bᵉrēʾšîṯ/.test(document.querySelector('[' + a + ']').getAttribute(a)), ATTR);
  t.check('Brill', true);
  await s.shot(page, 'translit-brill');
  await s.setModule('translit', { style: 'simpleStressed' });
  await until(page, a => /be-re-SHIT ba-RA/.test(document.querySelector('[' + a + ']').getAttribute(a)), ATTR);
  t.check('syllables, with the stress in capitals', true);
  await s.setModule('translit', { style: 'modernIsraeli', size: 'large' });
  await until(page, he => parseFloat(getComputedStyle(document.querySelector(he), '::after').fontSize) > parseFloat(getComputedStyle(document.querySelector(he)).fontSize) * 0.75, HE);
  await settled(page);
  const large = await state(page);
  await s.setModule('translit', { size: 'small' });
  await until(page, he => parseFloat(getComputedStyle(document.querySelector(he), '::after').fontSize) < parseFloat(getComputedStyle(document.querySelector(he)).fontSize) * 0.6, HE);
  const small = await state(page);
  const toldSmall = (await numbersOf(page)).told;
  await sleep(TOLD);
  nb = await numbersOf(page);
  t.check('a change of size is a change of height: the numbers follow', nb.told >= toldSmall && nb.told > 1 && beside(nb), nb);
  t.check('the size changes the line and not the reading', large.fontSize > small.fontSize && large.first === small.first && small.first === 'bereshit bara elohim et hashamayim veet haarets', { large: large.fontSize, small: small.fontSize });
  await s.setModule('translit', { size: 'medium' });

  /* More text: the name, a written and read form, a note, an inverted nun. */
  await page.evaluate(() => window.fixture.loadMore());
  await until(page, a => document.querySelectorAll('[' + a + ']').length >= 9, ATTR);
  await settled(page);
  st = await state(page);
  t.check('text that loads later gets its line', st.count === 9, st.count);
  t.check('the four-letter name is read Adonai', st.byRef['Deuteronomy 6:4'] === 'shema yisrael adonay elohenu adonay ekhad', st.byRef['Deuteronomy 6:4']);
  t.check('the read form is read and the written form is not', /uvatekhorim/.test(st.byRef['Deuteronomy 28:27']) && !/[()\[\]]/.test(st.byRef['Deuteronomy 28:27']), st.byRef['Deuteronomy 28:27']);
  t.check('a note inside a verse is not read', !/sfarad|ashkenaz|[*()]/.test(st.byRef['Numbers 10:10']) && /khodshekhem utekatem/.test(st.byRef['Numbers 10:10']), st.byRef['Numbers 10:10']);
  t.check('an inverted nun is not read', /^vayehi binsoa/.test(st.byRef['Numbers 10:35']), st.byRef['Numbers 10:35']);
  await s.setModule('translit', { name: 'hashem' });
  await until(page, a => /hashem/.test((document.querySelector('.segment[data-ref="Deuteronomy 6:4"] [' + a + ']') || document.body).getAttribute(a) || ''), ATTR);
  t.check('or Hashem, by choice', (await state(page)).byRef['Deuteronomy 6:4'] === 'shema yisrael hashem elohenu hashem ekhad', (await state(page)).byRef['Deuteronomy 6:4']);
  await s.setModule('translit', { name: 'adonai' });
  await until(page, a => /adonay/.test(document.querySelector('.segment[data-ref="Deuteronomy 6:4"] [' + a + ']').getAttribute(a)), ATTR);

  /* Sefaria re-renders. */
  await page.evaluate(() => window.fixture.setVowels('none'));
  await until(page, a => document.querySelectorAll('[' + a + ']').length === 0, ATTR);
  t.check('vowels switched off in the reader: no line is shown', true);
  await page.evaluate(() => window.fixture.setVowels('all'));
  await until(page, a => document.querySelectorAll('[' + a + ']').length >= 9, ATTR);
  await settled(page);
  st = await state(page);
  t.check('vowels back on: the same readings return', st.count === 9 && st.first === 'bereshit bara elohim et hashamayim veet haarets', st.count);
  await page.evaluate(() => { window.fixture.addPanel(); window.fixture.openSidebar(); });
  await settled(page);
  const panels = await state(page);
  /* 9 + 9 in the two panels, 2 in the sidebar's Hebrew slots, and 1 where the sidebar put Hebrew
     in its English slot: what counts is the text, not the slot. */
  t.check('a second panel and the sidebar get lines too, wherever the Hebrew sits', panels.count === 21 && panels.onEnglish === 1, { count: panels.count, onEnglish: panels.onEnglish });
  await s.shot(page, 'translit-panels');
  await page.evaluate(() => window.fixture.setLanguage('hebrew'));
  await until(page, a => document.querySelectorAll('[' + a + ']').length >= 9, ATTR);
  await settled(page);
  st = await state(page);
  const numbers = await page.evaluate(a => document.querySelectorAll('.segmentNumber [' + a + ']').length, ATTR);
  t.check('Hebrew only: the replaced verses have their lines, the verse numbers none', st.count >= 9 && numbers === 0 && st.first === 'bereshit bara elohim et hashamayim veet haarets', { count: st.count, numbers });
  await page.evaluate(() => { window.fixture.setLayout('heLeft'); window.fixture.setLanguage('bilingual'); });
  await settled(page);
  await s.shot(page, 'translit-side-by-side');
  await page.evaluate(() => { window.fixture.setLayout('stacked'); window.fixture.setFlow('continuous'); });
  await settled(page);
  t.check('side by side and continuous layouts keep the lines', (await state(page)).count >= 9);
  await s.shot(page, 'translit-continuous');
  await page.evaluate(() => window.fixture.setFlow('segmented'));
  await settled(page);

  /* Sefaria's handlers still run; a selection and a copy are the page's own text. */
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
    return { same: text === el.textContent, latin: /[a-z]{3}/.test(text), inner: /[a-z]{3}/.test(el.innerText) };
  });
  t.check('selecting a verse gives the verse alone: the line is not part of the text', sel.same && !sel.latin, sel);

  /* With the other modules. */
  await s.setModule('dark', { on: true, mode: 'on' });
  await s.setModule('nikud', { on: true, look: 'letter' });
  await s.setModule('fonts', { on: true, font: 'keter-aram-tsova' });
  await until(page, () => document.documentElement.hasAttribute('data-ses-dark') && !!CSS.highlights.get('ses-nik-a') && !!document.querySelector('style[data-ses="fonts"]'));
  await until(page, () => getComputedStyle(document.documentElement).getPropertyValue('--ses-dark-css').trim() === '1');
  await sleep(500);
  const mixed = await page.evaluate(he => {
    const el = document.querySelector(he);
    const a = getComputedStyle(el, '::after');
    const rgb = (/rgba?\(([^)]+)\)/.exec(a.color) || [0, '0,0,0'])[1].split(/[ ,/]+/).slice(0, 3).map(Number);
    return { lum: (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255, font: a.fontFamily, heFont: getComputedStyle(el).fontFamily };
  }, HE);
  t.check('in dark mode the line is light, and a chosen Hebrew font does not change the Latin line', mixed.lum > 0.6 && !/SES /.test(mixed.font), mixed);
  await s.shot(page, 'translit-dark-colors-font');
  await s.setModule('dark', { on: false });
  await s.setModule('nikud', { on: false });
  await s.setModule('fonts', { on: false });
  await until(page, () => !document.documentElement.hasAttribute('data-ses-dark') && !CSS.highlights.get('ses-nik-a') && !document.querySelector('style[data-ses="fonts"]'));

  /* A sheet. */
  const sheet = await s.page('sheets.html');
  await until(sheet, a => document.querySelectorAll('[' + a + ']').length > 0, ATTR);
  await settled(sheet);
  const sh = await state(sheet);
  t.check('a sheet gets lines under its Hebrew, and a block being edited is left alone', sh.count >= 2 && sh.onEnglish === 0 && sh.inEditable === 0 && /^[a-z -]+$/.test(sh.first), sh);
  await s.shot(sheet, 'translit-sheet');
  await sheet.close();

  /* The popup: the switch and the list of styles. */
  await s.setModule('translit', { on: false });
  await until(page, a => document.querySelectorAll('[' + a + ']').length === 0, ATTR);
  const popup = await s.extPage('src/ui/popup.html');
  await until(popup, () => !!document.querySelector('[data-key="pick.translit"]'));
  const pop = await popup.evaluate(() => {
    const sel = document.querySelector('[data-key="pick.translit"]');
    return { options: [...sel.options].map(o => o.value), labels: [...sel.options].every(o => o.textContent.trim().length > 2), named: !!sel.getAttribute('aria-labelledby'), sw: !!document.querySelector('[data-key="on.translit"]') };
  });
  t.check('the popup has the switch and a named list of the five styles', pop.sw && pop.named && pop.labels && pop.options.join() === 'modernIsraeli,ashkenazi,sbl,brill,simpleStressed', pop);
  if (popup.selectOption) await popup.selectOption('[data-key="pick.translit"]', 'ashkenazi'); else await popup.select('[data-key="pick.translit"]', 'ashkenazi');
  await until(page, a => /bereyshis/.test((document.querySelector('[' + a + ']') || document.body).getAttribute(a) || ''), ATTR);
  t.check('choosing a style in the popup switches it on in the open page', true);
  await popup.close();

  /* The options page. */
  const opt = await s.optionsPage();
  await until(opt, () => !!document.querySelector('[data-mod="translit"] .tsample .tlatin') && document.querySelector('[data-mod="translit"] .tsample .tlatin').textContent.length > 5);
  const o = await opt.evaluate(() => {
    const card = document.querySelector('[data-mod="translit"]');
    return {
      style: [...card.querySelectorAll('[data-key^="opt.translit.style:"]')].length,
      size: [...card.querySelectorAll('[data-key^="opt.translit.size:"]')].length,
      name: [...card.querySelectorAll('[data-key^="opt.translit.name:"]')].length,
      sample: [...card.querySelectorAll('.tlatin')].map(p => p.textContent),
      unnamed: [...card.querySelectorAll('input, button, select')].filter(el => !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent.trim() || el.closest('label'))).length
    };
  });
  t.check('the options page offers five styles, three sizes and two names, all named', o.style === 5 && o.size === 3 && o.name === 2 && o.unnamed === 0, o);
  t.check('its sample is in the chosen style', o.sample[0] === 'bereyshis boro eloyhim eys hashomayim veeys hoorets' && /adoynoy/.test(o.sample[1]), o.sample);
  await opt.click('[data-key="opt.translit.name:hashem"]');
  await until(opt, () => /hasheym/.test(document.querySelectorAll('[data-mod="translit"] .tlatin')[1].textContent));
  t.check('the sample follows a change', true);
  await s.shot(opt, 'translit-options');
  await s.setModule('translit', { style: 'modernIsraeli', name: 'adonai' });
  await until(page, a => /bereshit/.test((document.querySelector('[' + a + ']') || document.body).getAttribute(a) || ''), ATTR);

  /* Off, without a reload: nothing left. */
  await s.setModule('translit', { on: false });
  await until(page, a => document.querySelectorAll('[' + a + ']').length === 0 && !document.querySelector('style[data-ses="translit"]'), ATTR);
  t.check('switching off leaves nothing behind', (await leftovers(page)).length === 0, await leftovers(page));
  const toldOn = (await numbersOf(page)).told;
  await sleep(TOLD);
  nb = await numbersOf(page);
  t.check('switched off, the verses move back up and the numbers with them', beside(nb) && nb.told >= toldOn, nb);
  await sleep(700);
  t.check('and after that the page is told nothing more', (await numbersOf(page)).told === nb.told, { then: nb.told, now: (await numbersOf(page)).told });
  await page.evaluate(() => { window.fixture.state.panels = 1; window.fixture.state.sidebar = false; window.fixture.state.lang = 'bilingual'; window.fixture.state.loaded = 5; window.fixture.render(); });
  const after = (await page.evaluate(() => document.documentElement.outerHTML)).replace(/ style=""/g, '');
  let at = 0;
  while (at < before.length && before[at] === after[at]) at++;
  t.check('the document is what it was before', after === before, { before: before.slice(at - 60, at + 60), after: after.slice(at - 60, at + 60) });

  /* A page opened with the module already on, and one opened with it off. */
  await s.setModule('translit', { on: true });
  await sleep(300);
  const again = await s.page('reader.html');
  await until(again, a => document.querySelectorAll('[' + a + ']').length >= 5, ATTR);
  t.check('a page opened later gets its lines', true);
  await settled(again);
  await sleep(TOLD);
  nb = await numbersOf(again);
  t.check('on a page opened with it on, the numbers are beside their verses', beside(nb) && nb.told >= 1, nb);
  await again.close();
  await s.setModule('translit', { on: false });
  await page.close();

  if (live) {
    await s.setModule('translit', { on: true, style: 'modernIsraeli', size: 'medium', name: 'adonai' });
    for (const [name, url, min] of [['reader', 'https://www.sefaria.org/Genesis.1?lang=bi', 20], ['sheet', 'https://voices.sefaria.org/sheets/333332', 3]]) {
      const lp = await s.livePage(url);
      await until(lp, ([a, he]) => !!document.querySelector(he) && document.querySelectorAll('[' + a + ']').length > 0, [ATTR, HE], 45000);
      await sleep(3000);
      await settled(lp);
      const ls = await state(lp);
      t.check(`live ${name}: the Hebrew has its lines and no English block does`, ls.count >= min && ls.onEnglish === 0 && ls.display === 'block', { count: ls.count, first: ls.first });
      if (name === 'reader') t.check('live reader: Genesis 1:1 reads as in the Trainer', ls.byRef['Genesis 1:1'] === 'bereshit bara elohim et hashamayim veet haarets', ls.byRef['Genesis 1:1']);
      if (name === 'reader') {
        await sleep(1200);
        const ln = await numbersOf(lp);
        t.check('live reader: Sefaria\'s verse numbers are beside their verses', ln.off.length >= 20 && beside(ln, 12), ln.off.slice(0, 8));
      }
      await s.shot(lp, 'translit-live-' + name);
      await lp.close();
    }
    await s.setModule('translit', { on: false });
  }
}
