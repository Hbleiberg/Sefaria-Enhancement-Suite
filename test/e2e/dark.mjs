/* Dark mode: on, off without a reload, follow the device, first paint, sheets, print, and that
   Sefaria's own handlers still run. */
import { until, leftovers, sleep } from './lib.mjs';
import { measure } from './measure.mjs';

const look = page => page.evaluate(() => {
  const rgb = s => (/rgba?\(([^)]+)\)/.exec(s) || [0, ''])[1].split(/[ ,/]+/).slice(0, 3).map(Number);
  const lum = c => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  const panel = document.querySelector('.readerPanel, .sheetContent');
  const text = document.querySelector('p.segmentText > .contentSpan.he, .sheetItem .he .sourceContentText');
  return {
    attr: document.documentElement.hasAttribute('data-ses-dark'),
    page: lum(rgb(getComputedStyle(document.body).backgroundColor)),
    panel: lum(rgb(getComputedStyle(panel).backgroundColor)),
    text: lum(rgb(getComputedStyle(text).color))
  };
});
const isDark = l => l.attr && l.panel < 0.2 && l.text > 0.6;
const isLight = l => !l.attr && l.panel > 0.9 && l.text < 0.2;

export default async function dark(s, t, { live }) {
  const page = await s.page('reader.html');
  await until(page, () => document.querySelectorAll('.segment').length >= 5);
  const before = await page.evaluate(() => document.documentElement.outerHTML);
  t.check('starts light', isLight(await look(page)), await look(page));

  /* On, in a tab that was already open. */
  await s.setModule('dark', { on: true, mode: 'on' });
  await until(page, () => document.documentElement.hasAttribute('data-ses-dark'));
  await until(page, () => getComputedStyle(document.documentElement).getPropertyValue('--ses-dark-css').trim() === '1');
  t.check('switching on darkens an open page without a reload', isDark(await look(page)), await look(page));
  await s.shot(page, 'dark-reader');

  let m = await page.evaluate(measure);
  t.check('no surface of the reader is left light', m.lightBg.length === 0, m.lightBg);
  t.check('no text of the reader is left unreadable', m.lowText.length === 0, m.lowText);

  /* Two panels, the sidebar, Hebrew only, vowels off and on, more text loaded. */
  await page.evaluate(() => { window.fixture.addPanel(); window.fixture.openSidebar(); window.fixture.setLanguage('hebrew'); window.fixture.setVowels('none'); window.fixture.loadMore(); window.fixture.setVowels('all'); });
  await sleep(200);
  m = await page.evaluate(measure);
  t.check('two panels, sidebar, Hebrew only, more text: nothing light', m.lightBg.length === 0 && m.lowText.length === 0, m);
  await s.shot(page, 'dark-reader-panels');

  /* Sefaria's handlers still run. */
  await page.evaluate(() => { window.fixture.log.length = 0; });
  await page.click('.basetext .segment[data-ref="Genesis 1:2"]');
  await page.keyboard.press('Escape');
  const log = await page.evaluate(() => window.fixture.log.slice());
  t.check("a verse click and Escape still reach the page's handlers", log.includes('click:Genesis 1:2') && log.includes('escape'), log);

  /* Print is never dark. */
  await s.emulatePrint(page, true);
  const printed = await look(page);
  t.check('paper stays light', printed.panel > 0.9 && printed.text < 0.2, printed);
  await s.emulatePrint(page, false);

  /* Reload: dark before the page's first script runs. */
  await sleep(500);
  const again = await s.page('reader.html');
  const first = await again.evaluate(() => window.fixtureFirst);
  const firstLum = (/rgba?\(([^)]+)\)/.exec(first.bg) || [0, '255,255,255'])[1].split(/[ ,/]+/).slice(0, 3).reduce((a, b) => a + Number(b), 0) / 765;
  t.check('after a reload the page is dark before its first script runs', /data-ses-dark/.test(first.attrs) && firstLum < 0.2, first);
  await again.close();

  /* A sheet. */
  const sheet = await s.page('sheets.html');
  await until(sheet, () => document.documentElement.hasAttribute('data-ses-dark'));
  const sl = await look(sheet);
  t.check('a sheet is dark too', isDark(sl), sl);
  m = await sheet.evaluate(measure);
  t.check('no surface or text of the sheet is left behind', m.lightBg.length === 0 && m.lowText.length === 0, m);
  await s.shot(sheet, 'dark-sheet');
  await sheet.close();

  /* The popup's own control, by mouse and by keyboard. */
  await s.setModule('dark', { on: false });
  await until(page, () => !document.documentElement.hasAttribute('data-ses-dark'));
  const popup = await s.extPage('src/ui/popup.html');
  await until(popup, () => !!document.querySelector('[data-key="quick.dark:on"]'));
  const labels = await popup.evaluate(() => [...document.querySelectorAll('[data-key^="quick.dark"]')].map(i => i.closest('label').textContent.trim()));
  t.check('the popup offers Off, On and Follow my device', labels.length === 3 && labels.every(Boolean), labels);
  await popup.click('[data-key="quick.dark:on"]');
  await until(page, () => document.documentElement.hasAttribute('data-ses-dark'));
  await until(page, () => getComputedStyle(document.documentElement).getPropertyValue('--ses-dark-css').trim() === '1');
  t.check('choosing On in the popup darkens the open page', isDark(await look(page)), await look(page));
  await until(popup, () => document.activeElement && document.activeElement.getAttribute('data-key') === 'quick.dark:on');
  await popup.keyboard.press('ArrowLeft');
  await until(page, () => !document.documentElement.hasAttribute('data-ses-dark'));
  const focus = await popup.evaluate(() => ({ key: document.activeElement.getAttribute('data-key'), ring: getComputedStyle(document.activeElement.closest('label')).outlineStyle + '/' + getComputedStyle(document.activeElement).outlineStyle }));
  t.check('an arrow key moves the choice, and focus stays on it after the popup redraws', focus.key === 'quick.dark:', focus);
  await popup.close();

  /* Follow the device. */
  await s.emulateScheme(page, 'light');
  await s.setModule('dark', { on: true, mode: 'os' });
  await until(page, () => !document.documentElement.hasAttribute('data-ses-dark'));
  t.check('follow my device: light device, light page', isLight(await look(page)), await look(page));
  await s.emulateScheme(page, 'dark');
  await until(page, () => document.documentElement.hasAttribute('data-ses-dark'));
  t.check('follow my device: the page follows a change at once', isDark(await look(page)), await look(page));
  await s.emulateScheme(page, 'light');
  await until(page, () => !document.documentElement.hasAttribute('data-ses-dark'));

  /* Off, without a reload: nothing left. */
  await s.setModule('dark', { on: true, mode: 'on' });
  await until(page, () => document.documentElement.hasAttribute('data-ses-dark'));
  await s.setModule('dark', { on: false });
  await until(page, () => !document.documentElement.hasAttribute('data-ses-dark'));
  t.check('switching off restores the page without a reload', isLight(await look(page)), await look(page));
  t.check('switching off leaves nothing behind', (await leftovers(page)).length === 0, await leftovers(page));
  await page.evaluate(() => { window.fixture.state.panels = 1; window.fixture.state.sidebar = false; window.fixture.state.lang = 'bilingual'; window.fixture.state.loaded = 5; window.fixture.render(); });
  /* (The screenshot tool leaves an empty style attribute on text inputs; that is not SES.) */
  const after = (await page.evaluate(() => document.documentElement.outerHTML)).replace(/ style=""/g, '');
  let at = 0;
  while (at < before.length && before[at] === after[at]) at++;
  t.check('the document is what it was before dark mode was ever on', after === before, { before: before.slice(at - 60, at + 60), after: after.slice(at - 60, at + 60) });

  /* Off, then a fresh load: nothing registered, nothing set. */
  await sleep(500);
  const fresh = await s.page('reader.html');
  const f = await fresh.evaluate(() => ({ first: window.fixtureFirst, css: getComputedStyle(document.documentElement).getPropertyValue('--ses-dark-css').trim() }));
  t.check('with dark mode off a new page gets no stylesheet and no attribute', f.first.attrs === 'lang' && f.css === '', f);
  await fresh.close();
  await page.close();

  if (live) {
    await s.setModule('dark', { on: true, mode: 'on' });
    await sleep(500);
    for (const [name, url] of [['reader', 'https://www.sefaria.org/Genesis.1?lang=bi'], ['sheet', 'https://voices.sefaria.org/sheets/251990']]) {
      const lp = await s.livePage(url);
      await until(lp, () => !!document.querySelector('p.segmentText > .contentSpan, .sheetItem .sourceContentText'), null, 45000);
      await sleep(2500);
      const lm = await lp.evaluate(measure);
      t.check(`live ${name}: dark, nothing light, nothing unreadable`, (await lp.evaluate(() => document.documentElement.hasAttribute('data-ses-dark'))) && lm.lightBg.length === 0 && lm.lowText.length === 0, lm);
      await s.shot(lp, 'dark-live-' + name);
      await lp.close();
    }
    await s.setModule('dark', { on: false });
  }
}
