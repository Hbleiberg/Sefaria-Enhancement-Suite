/* Hebrew font switcher: a bundled font, a variable one, Sefaria's own, an uploaded one, on and
   off without a reload, and that only Hebrew text changes. */
import fs from 'node:fs';
import path from 'node:path';
import { until, leftovers, sleep, ROOT, verseNumbers, beside, TOLD_MS } from './lib.mjs';

const HE = 'p.segmentText > .contentSpan.he, .sheetItem .he .sourceContentText';

const look = page => page.evaluate(sel => {
  const he = document.querySelector(sel);
  const en = document.querySelector('p.segmentText > .contentSpan.en, .sheetItem .en .sourceContentText');
  const faces = [...document.fonts].filter(f => /^["']?SES /.test(f.family));
  const style = document.querySelector('style[data-ses="fonts"]');
  /* The width of the Hebrew text itself, measured without touching the page. */
  const range = document.createRange();
  range.selectNodeContents(he);
  return {
    heFamily: getComputedStyle(he).fontFamily,
    enFamily: en ? getComputedStyle(en).fontFamily : '',
    width: Math.round(range.getBoundingClientRect().width * 10) / 10,
    height: Math.round(range.getBoundingClientRect().height * 10) / 10,
    faces: faces.map(f => ({ family: f.family.replace(/["']/g, ''), status: f.status, range: f.unicodeRange, weight: f.weight })),
    rule: style ? style.textContent : ''
  };
}, HE);

const shows = (l, family) => l.heFamily.replace(/["']/g, '').startsWith(family) && l.faces.length === 1 && l.faces[0].family === family && l.faces[0].status === 'loaded';
const waitFor = (page, family) => until(page, ([sel, fam]) => {
  const he = document.querySelector(sel);
  return !!he && getComputedStyle(he).fontFamily.replace(/["']/g, '').startsWith(fam) &&
    [...document.fonts].some(f => f.family.replace(/["']/g, '') === fam && f.status === 'loaded');
}, [HE, family], 15000);
const waitNone = page => until(page, () => !document.querySelector('style[data-ses="fonts"]') && ![...document.fonts].some(f => /^["']?SES /.test(f.family)));

export default async function fonts(s, t, { live }) {
  const page = await s.page('reader.html');
  await until(page, () => document.querySelectorAll('.segment').length >= 5);
  const before = await page.evaluate(() => document.documentElement.outerHTML);
  const base = await look(page);
  t.check('starts in the page\'s own font', !/SES /.test(base.heFamily) && base.faces.length === 0 && base.rule === '', base);
  await sleep(TOLD_MS);
  let nb = await verseNumbers(page);
  t.check('while it is off the page is told nothing', nb.told === 0 && beside(nb), nb);

  /* On, in a tab that was already open (the default font). */
  await s.setModule('fonts', { on: true, font: 'ezra-sil' });
  await waitFor(page, 'SES ezra-sil');
  let l = await look(page);
  t.check('switching on shows the chosen font without a reload', shows(l, 'SES ezra-sil'), l);
  t.check('the Hebrew text is really drawn differently', l.width !== base.width || l.height !== base.height, { base: base.width, now: l.width });
  t.check('English text keeps its font', l.enFamily === base.enFamily, { base: base.enFamily, now: l.enFamily });
  t.check('the font is limited to Hebrew characters', /U\+590-5FF/i.test(l.faces[0].range), l.faces[0].range);
  t.check("Sefaria's own font list stays behind the chosen font", /"SES ezra-sil", "Taamey Frank", "Times New Roman", serif/.test(l.rule), l.rule);
  await s.shot(page, 'fonts-ezra');

  /* In a narrow window a wide font wraps the verses onto more lines, so they sit lower. Sefaria
     places its verse numbers once; it has to be told to measure again. */
  await s.setViewport(page, 620, 800);
  await sleep(TOLD_MS);
  const wide = await verseNumbers(page);
  await s.setModule('fonts', { on: false });
  await waitNone(page);
  await sleep(TOLD_MS);
  const plain = await verseNumbers(page);
  t.check('switched off, the verses move back up and each number is beside its verse', plain.tops.join() !== wide.tops.join() && plain.told > wide.told && beside(plain), { before: wide.tops, after: plain.tops, off: plain.off });
  await s.setModule('fonts', { on: true, font: 'shlomo-stam' });
  await waitFor(page, 'SES shlomo-stam');
  await sleep(TOLD_MS);
  nb = await verseNumbers(page);
  t.check('a font that wraps the lines elsewhere moves the verses, and each number is beside its verse', nb.tops.join() !== plain.tops.join() && nb.told > plain.told && beside(nb), { before: plain.tops, after: nb.tops, off: nb.off });
  await sleep(700);
  t.check('the page is told when the font goes in, and not again while nothing changes', (await verseNumbers(page)).told === nb.told, { then: nb.told, now: (await verseNumbers(page)).told });
  await s.setViewport(page, 1280, 800);
  await s.setModule('fonts', { font: 'ezra-sil' });
  await waitFor(page, 'SES ezra-sil');

  /* A variable font replaces it: one face only, with its weight range. */
  await s.setModule('fonts', { font: 'noto-sans-hebrew' });
  await waitFor(page, 'SES noto-sans-hebrew');
  l = await look(page);
  t.check('choosing another font replaces the first', shows(l, 'SES noto-sans-hebrew'), l);
  t.check('a variable font keeps its weight range', l.faces[0].weight === '100 900', l.faces[0].weight);

  /* Two panels, the sidebar, Hebrew only, vowels off and on, more text loaded: every Hebrew
     block the page draws afterwards is in the font. */
  await page.evaluate(() => { window.fixture.addPanel(); window.fixture.openSidebar(); window.fixture.setLanguage('hebrew'); window.fixture.setVowels('none'); window.fixture.loadMore(); window.fixture.setVowels('all'); });
  await sleep(200);
  const all = await page.evaluate(sel => {
    const list = [...document.querySelectorAll(sel)];
    return { n: list.length, off: list.filter(el => !getComputedStyle(el).fontFamily.replace(/["']/g, '').startsWith('SES noto-sans-hebrew')).length };
  }, HE);
  t.check('two panels, sidebar, Hebrew only, more text: all Hebrew is in the font', all.n > 8 && all.off === 0, all);

  /* Sefaria's handlers still run. */
  await page.evaluate(() => { window.fixture.log.length = 0; });
  await page.click('.basetext .segment[data-ref="Genesis 1:2"]');
  await page.keyboard.press('Escape');
  const log = await page.evaluate(() => window.fixture.log.slice());
  t.check("a verse click and Escape still reach the page's handlers", log.includes('click:Genesis 1:2') && log.includes('escape'), log);

  /* With dark mode as well. */
  await s.setModule('dark', { on: true, mode: 'on' });
  await until(page, () => document.documentElement.hasAttribute('data-ses-dark'));
  l = await look(page);
  t.check('the font stays when dark mode is switched on', shows(l, 'SES noto-sans-hebrew'), l);
  await s.shot(page, 'fonts-dark');
  await s.setModule('dark', { on: false });
  await until(page, () => !document.documentElement.hasAttribute('data-ses-dark'));

  /* Sefaria's own. */
  await s.setModule('fonts', { font: 'sefaria' });
  await waitNone(page);
  l = await look(page);
  t.check("choosing Sefaria's own font puts nothing in the page", l.heFamily === base.heFamily && l.rule === '' && l.faces.length === 0, l);

  /* A reload with a font on: it is applied by itself, with the page's own list behind it. */
  await s.setModule('fonts', { font: 'keter-aram-tsova' });
  const again = await s.page('reader.html');
  await waitFor(again, 'SES keter-aram-tsova');
  await until(again, () => document.readyState === 'complete');
  await sleep(150);
  l = await look(again);
  t.check('after a reload the font is applied', shows(l, 'SES keter-aram-tsova') && /"SES keter-aram-tsova", "Taamey Frank", "Times New Roman", serif/.test(l.rule), l);
  await again.close();

  /* A sheet. */
  const sheet = await s.page('sheets.html');
  await waitFor(sheet, 'SES keter-aram-tsova');
  l = await look(sheet);
  t.check('a sheet shows the font too', shows(l, 'SES keter-aram-tsova') && l.enFamily !== l.heFamily, l);
  await s.shot(sheet, 'fonts-sheet');
  await sheet.close();

  /* The options page: the list, an upload, a bad file, removal. */
  const opt = await s.optionsPage();
  await until(opt, () => document.querySelectorAll('[data-mod="fonts"] .fitem').length >= 18);
  const o = await opt.evaluate(() => {
    const card = document.querySelector('[data-mod="fonts"]');
    return {
      items: card.querySelectorAll('.fitem input[type=radio]').length,
      checked: card.querySelector('.fitem input:checked').value,
      groups: [...card.querySelectorAll('.glabel')].map(g => g.textContent),
      tags: card.querySelectorAll('.ftag').length,
      unlabelled: [...card.querySelectorAll('input:not([type=file]), button')].filter(el => !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent.trim() || el.closest('label'))).length
    };
  });
  t.check("the options page lists Sefaria's own and the seventeen fonts in their groups", o.items === 18 && o.groups.length === 4 && o.checked === 'keter-aram-tsova', o);
  t.check('fonts without cantillation marks say so', o.tags === 6, o.tags);
  t.check('every control in the font list has a name', o.unlabelled === 0, o);
  await until(opt, () => document.fonts.check('20px "SES sample ezra-sil"') && [...document.fonts].filter(f => f.status === 'loaded').length >= 17, null, 15000);
  await s.shot(opt, 'fonts-options');

  const give = (b64, name) => opt.evaluate(([data, fileName]) => {
    const bin = atob(data);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const dt = new DataTransfer();
    dt.items.add(new File([u8], fileName));
    const input = document.querySelector('[data-font-file]');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, [b64, name]);

  await give(Buffer.from('this is not a font at all, only some text').toString('base64'), 'notes.ttf');
  await until(opt, () => document.querySelector('[data-font-note]').classList.contains('error'));
  const bad = await opt.evaluate(() => ({ note: document.querySelector('[data-font-note]').textContent, rows: document.querySelectorAll('.frow').length }));
  t.check('a file that is not a font is refused with a message', bad.note.length > 10 && bad.rows === 0, bad);

  const ttf = fs.readFileSync(path.join(ROOT, 'fonts', 'Solitreo-Regular.ttf')).toString('base64');
  await give(ttf, 'My Class Font.ttf');
  await until(opt, () => document.querySelectorAll('.frow').length === 1);
  const up = await opt.evaluate(() => ({
    name: document.querySelector('.frow .fname').textContent,
    value: document.querySelector('.frow input').value,
    checked: document.querySelector('.frow input').checked,
    note: document.querySelector('[data-font-note]').textContent
  }));
  t.check('an uploaded font is listed under its name and chosen', up.name === 'My Class Font' && /^user:[a-z0-9]{8}$/.test(up.value) && up.checked && /My Class Font/.test(up.note), up);
  const userFamily = 'SES user-' + up.value.slice(5);
  await waitFor(page, userFamily);
  l = await look(page);
  t.check('the uploaded font shows on the open page', shows(l, userFamily), l);
  const synced = await s.ext(() => chrome.storage.sync.get(null).then(all => JSON.stringify(all).length));
  t.check('the font file is not in the synced settings', synced < 2000, synced);

  /* The popup lists it and can switch fonts. */
  const popup = await s.extPage('src/ui/popup.html');
  await until(popup, () => !!document.querySelector('[data-key="pick.fonts"]'));
  const p = await popup.evaluate(() => {
    const sel = document.querySelector('[data-key="pick.fonts"]');
    return {
      options: sel.options.length, value: sel.value,
      groups: [...sel.querySelectorAll('optgroup')].map(g => g.label),
      mine: [...sel.querySelectorAll('optgroup:last-of-type option')].map(x => x.textContent),
      named: !!document.getElementById(sel.getAttribute('aria-labelledby'))
    };
  });
  t.check('the popup lists every font, with the uploaded one', p.options === 19 && p.groups.length === 4 && p.mine.includes('My Class Font') && p.named, p);
  await (popup.selectOption ? popup.selectOption('[data-key="pick.fonts"]', 'shlomo-stam') : popup.select('[data-key="pick.fonts"]', 'shlomo-stam'));
  await waitFor(page, 'SES shlomo-stam');
  t.check('choosing a font in the popup changes the open page', shows(await look(page), 'SES shlomo-stam'), await look(page));
  await popup.close();

  /* Remove the uploaded font while it is the chosen one. */
  await s.setModule('fonts', { font: up.value });
  await waitFor(page, userFamily);
  await until(opt, () => !!document.querySelector('.frow input:checked'));
  await opt.click('.frow button');
  await until(opt, () => !!document.querySelector('[data-key="font.remove.yes"]'));
  t.check('removal asks first, with focus on the question', await opt.evaluate(() => document.activeElement.getAttribute('data-key') === 'font.remove.yes' && document.querySelectorAll('.frow').length === 1));
  await opt.click('[data-key="font.remove.yes"]');
  await until(opt, () => document.querySelectorAll('.frow').length === 0);
  await waitNone(page);
  const gone = await s.ext(() => Promise.all([chrome.storage.local.get(null), globalThis.SES.settings.load()]).then(([local, set]) => ({ keys: Object.keys(local).filter(k => k.startsWith('fonts.file.')), index: local['fonts.index'], font: set.fonts.font })));
  t.check("removing it deletes the file and goes back to Sefaria's own font", gone.keys.length === 0 && gone.index.length === 0 && gone.font === 'sefaria', gone);

  /* Off, without a reload: nothing left. */
  await s.setModule('fonts', { font: 'ezra-sil' });
  await waitFor(page, 'SES ezra-sil');
  await s.setModule('fonts', { on: false });
  await waitNone(page);
  l = await look(page);
  t.check('switching off restores the page without a reload', l.heFamily === base.heFamily, l);
  t.check('switching off leaves nothing behind', (await leftovers(page)).length === 0, await leftovers(page));
  await page.evaluate(() => { window.fixture.state.panels = 1; window.fixture.state.sidebar = false; window.fixture.state.lang = 'bilingual'; window.fixture.state.loaded = 5; window.fixture.render(); });
  const after = (await page.evaluate(() => document.documentElement.outerHTML)).replace(/ style=""/g, '');
  let at = 0;
  while (at < before.length && before[at] === after[at]) at++;
  t.check('the document is what it was before the font was ever changed', after === before, { before: before.slice(at - 60, at + 60), after: after.slice(at - 60, at + 60) });
  await page.close();

  if (live) {
    for (const [name, url] of [['reader', 'https://www.sefaria.org/Genesis.1?lang=bi'], ['sheet', 'https://voices.sefaria.org/sheets/251990']]) {
      await s.setModule('fonts', { on: false });
      await sleep(400);
      const lp = await s.livePage(url);
      await until(lp, sel => !!document.querySelector(sel), HE, 45000);
      await sleep(2500);
      const lb = await look(lp);
      await s.setModule('fonts', { on: true, font: 'shlomo-stam' });
      await waitFor(lp, 'SES shlomo-stam');
      await sleep(600);
      const ll = await look(lp);
      t.check(`live ${name}: the Hebrew text changes to the chosen font, English does not`,
        shows(ll, 'SES shlomo-stam') && (ll.width !== lb.width || ll.height !== lb.height) && ll.enFamily === lb.enFamily, { before: lb, after: ll });
      t.check(`live ${name}: Sefaria's own list was read from the page`, /Taamey Frank/.test(ll.rule) && !/SES .*SES /.test(ll.rule), ll.rule);
      if (name === 'reader') {
        await sleep(1200);
        const ln = await verseNumbers(lp);
        t.check('live reader: with the font switched on in an open page, Sefaria\'s verse numbers are beside their verses', ln.off.length >= 20 && beside(ln, 12), ln.off.slice(0, 8));
      }
      await s.shot(lp, 'fonts-live-' + name);
      await lp.close();
    }
    await s.setModule('fonts', { on: false });
  }
}
