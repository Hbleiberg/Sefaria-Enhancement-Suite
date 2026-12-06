/* Checks that hold with every module off: the package loads, its pages work, and a Sefaria page
   is left exactly as it was served. */
import { until, leftovers, sleep } from './lib.mjs';

export default async function core(s, t) {
  const page = await s.page('reader.html');
  await until(page, () => document.querySelectorAll('.segment').length >= 5);
  await sleep(300);

  const state = await page.evaluate(() => ({
    styles: document.querySelectorAll('style').length,
    htmlAttrs: [...document.documentElement.attributes].map(a => a.name).join(','),
    sesGlobal: typeof window.SES
  }));
  t.check('with every module off the page has no SES style element', state.styles === 0, state);
  t.check('with every module off <html> carries no extra attribute', state.htmlAttrs === 'lang', state);
  t.check("the page's own scripts cannot see SES", state.sesGlobal === 'undefined', state);
  t.check('nothing of SES is left in the page', (await leftovers(page)).length === 0, await leftovers(page));

  /* A new install has one module on, the settings button: its element is all that is added. */
  await s.freshSettings();
  await until(page, () => !!document.querySelector('div[data-ses="menu"]'));
  const fresh = await page.evaluate(() => ({
    styles: document.querySelectorAll('style').length,
    htmlAttrs: [...document.documentElement.attributes].map(a => a.name).join(',')
  }));
  t.check('a new install adds the settings button\'s element and nothing else',
    (await leftovers(page)).join() === 'div[data-ses]' && fresh.styles === 0 && fresh.htmlAttrs === 'lang', { left: await leftovers(page), fresh });
  await s.resetSettings();
  await until(page, () => !document.querySelector('div[data-ses="menu"]'));
  t.check('and switching it off takes that away', (await leftovers(page)).length === 0, await leftovers(page));

  /* Options page: renders, names itself, carries the required lines. */
  const opt = await s.optionsPage();
  const o = await opt.evaluate(() => ({
    h1: document.querySelector('h1').textContent,
    unofficial: document.querySelector('.unofficial').textContent,
    brand: [...document.querySelectorAll('#brand a')].map(a => a.getAttribute('href')),
    version: document.getElementById('versionLine').textContent,
    dir: document.documentElement.dir,
    cards: document.querySelectorAll('#modules .card').length
  }));
  t.check('options page shows the name', o.h1.length > 0 && !/__MSG|extName/.test(o.h1), o.h1);
  t.check('options page carries the unofficial line', /not affiliated with, endorsed by, or produced by Sefaria/.test(o.unofficial), o.unofficial);
  t.check('options page links to IvritSuite', o.brand[0] === 'https://ivritsuite.com', o.brand);
  t.check('feedback link is a mailto with version and browser in the subject',
    /^mailto:Harrison@IvritSuite\.com\?subject=.*0\.\d+\.\d+.*(Chrome|Firefox|Edge)/.test(decodeURIComponent(o.brand[1] || '')), o.brand[1]);
  t.check('options page shows the version', /\d+\.\d+\.\d+/.test(o.version), o.version);

  /* Back up settings: the file that is saved, and loading one back. */
  await s.setModule('translit', { size: 'large' });
  const file = await s.savedFile(opt, () => opt.click('[data-key="backup.export"]'));
  let parsed = null;
  try { parsed = JSON.parse(file); } catch { /* reported below */ }
  t.check('Export settings saves a file that holds the settings',
    !!parsed && typeof parsed.app === 'string' && parsed.settings && parsed.settings.translit && parsed.settings.translit.size === 'large',
    file && file.slice(0, 200));
  await until(opt, () => document.querySelector('[data-backup-note]').classList.contains('ok'));
  await s.setModule('translit', { size: 'small' });
  const give = (text, name) => opt.evaluate(([data, fileName]) => {
    const dt = new DataTransfer();
    dt.items.add(new File([data], fileName, { type: 'application/json' }));
    const input = document.querySelector('[data-backup-file]');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, [text, name]);
  await give('{"app":"something else","settings":{}}', 'other.json');
  await until(opt, () => document.querySelector('[data-backup-note]').classList.contains('error'));
  const refused = await s.ext(() => globalThis.SES.settings.load().then(x => x.translit.size));
  t.check('a file that is not a settings file is refused, and nothing changes', refused === 'small', refused);
  await give(file || '', 'ses-settings.json');
  await until(opt, () => document.querySelector('[data-backup-note]').classList.contains('ok'));
  const loaded = await s.ext(() => globalThis.SES.settings.load().then(x => x.translit.size));
  t.check('Import settings loads the saved file back', loaded === 'large', loaded);
  const named = await opt.evaluate(() => {
    const input = document.querySelector('[data-backup-file]');
    return { inLabel: !!input.closest('label') && input.closest('label').textContent.trim().length > 0, shown: !input.hidden, tab: input.tabIndex };
  });
  t.check('the import control is a real file input the keyboard can reach, named by its label', named.inLabel && named.shown && named.tab === 0, named);
  await s.resetSettings();

  /* Popup: renders at its real URL. */
  const popup = await s.extPage('src/ui/popup.html');
  await sleep(300);
  const p = await popup.evaluate(() => ({
    h1: document.querySelector('h1').textContent,
    accessHidden: document.getElementById('access').hidden && getComputedStyle(document.getElementById('access')).display === 'none',
    brand: document.querySelectorAll('#brand a').length,
    unlabelled: [...document.querySelectorAll('input, button')].filter(el =>
      !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent.trim() || el.closest('label'))).length
  }));
  t.check('popup renders', p.h1.length > 0 && p.brand === 2, p);
  t.check('popup does not ask for access it already has', p.accessHidden === true, p);
  t.check('every popup control has an accessible name', p.unlabelled === 0, p);
  await popup.close();
  await page.close();
}
