/* Checks that hold with every module off: the package loads, its pages work, and a Sefaria page
   is left exactly as it was served. */
import { pickTab, until, leftovers, sleep } from './lib.mjs';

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
    brand: document.querySelectorAll('#ses-panel-more .brandline a').length,
    unlabelled: [...document.querySelectorAll('input, button, select')].filter(el =>
      !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent.trim() || el.closest('label'))).length
  }));
  t.check('popup renders', p.h1.length > 0 && p.brand === 2, p);
  t.check('popup does not ask for access it already has', p.accessHidden === true, p);
  t.check('every popup control has an accessible name', p.unlabelled === 0, p);

  /* The popup's tabs. */
  const tabs = () => popup.evaluate(() => {
    const list = document.querySelector('[role="tablist"]');
    const active = document.activeElement;
    return {
      list: list ? list.getAttribute('aria-label') : null,
      tabs: [...document.querySelectorAll('[role="tablist"] > [role="tab"]')].map(b => ({
        key: b.getAttribute('data-key'), name: b.textContent.trim(), selected: b.getAttribute('aria-selected') === 'true', stop: b.tabIndex,
        panel: !!document.getElementById(b.getAttribute('aria-controls')), dot: !!b.querySelector('.dot'), label: b.getAttribute('aria-label')
      })),
      open: [...document.querySelectorAll('[role="tabpanel"]')].filter(x => !x.hidden).map(x => x.id + '<' + x.getAttribute('aria-labelledby')),
      seen: [...document.querySelectorAll('[role="tabpanel"] [data-key]')].filter(x => x.getClientRects().length).map(x => x.getAttribute('data-key')),
      focus: active ? active.getAttribute('data-key') : null,
      ring: active ? getComputedStyle(active).outlineStyle + '/' + getComputedStyle(active).outlineWidth : ''
    };
  });
  let k = await tabs();
  t.check('the popup has five named tabs, Look, Read, Listen, Share and More, each tied to its section',
    !!k.list && k.tabs.map(x => x.key).join() === 'tab.look,tab.read,tab.listen,tab.share,tab.more' && k.tabs.every(x => x.name && x.panel), k);
  t.check('it opens on Look: one tab is selected, one section shows, and only the selected tab is a Tab stop',
    k.tabs.map(x => x.selected).join() === 'true,false,false,false,false' && k.open.join() === 'ses-panel-look<ses-tab-look' &&
    k.tabs.map(x => x.stop).join() === '0,-1,-1,-1,-1' && k.seen.some(x => x.startsWith('quick.dark')) && k.seen.includes('on.fonts') && !k.seen.includes('on.translit'), k);
  await popup.focus('[data-key="tab.look"]');
  await popup.keyboard.press('ArrowRight');
  k = await tabs();
  t.check('the Right arrow opens the next tab and takes the focus there, with a focus ring',
    k.focus === 'tab.read' && k.open.join() === 'ses-panel-read<ses-tab-read' && k.tabs[1].selected && !k.tabs[0].selected &&
    k.seen.includes('on.translit') && k.seen.some(x => x.startsWith('quick.nikud')) && !k.seen.includes('on.fonts') && /solid\/3px/.test(k.ring), k);
  await popup.keyboard.press('ArrowLeft');
  await popup.keyboard.press('ArrowLeft');
  k = await tabs();
  t.check('the Left arrow goes back, and round from the first tab to the last', k.focus === 'tab.more' && k.open[0].startsWith('ses-panel-more') && k.seen.includes('on.menu') && k.seen.includes('more.options'), k);
  await popup.evaluate(() => { document.documentElement.dir = 'rtl'; });
  await popup.keyboard.press('ArrowRight');
  k = await tabs();
  const rtlBack = k.focus;
  await popup.keyboard.press('ArrowLeft');
  await popup.keyboard.press('ArrowLeft');
  k = await tabs();
  t.check('where the row runs right to left, the arrows swap', rtlBack === 'tab.share' && k.focus === 'tab.look', { rtlBack, focus: k.focus });
  await popup.evaluate(() => { document.documentElement.dir = 'ltr'; });
  await pickTab(popup, 'listen');
  k = await tabs();
  t.check('a press opens a tab too', k.open[0].startsWith('ses-panel-listen') && k.seen.includes('on.chant') && k.seen.includes('opt.chant.speed') && k.seen.every(x => /chant/.test(x)), k);
  await s.setModule('translit', { on: true });
  await until(popup, () => !!document.querySelector('[data-key="tab.read"] .dot'));
  k = await tabs();
  t.check('a dot, with words for it, marks the tab that holds a tool that is on, and the open tab stays open',
    k.tabs.map(x => x.dot).join() === 'false,true,false,false,false' && /Read/.test(k.tabs[1].label || '') && k.tabs[1].label !== k.tabs[1].name &&
    k.tabs[0].label === null && k.open[0].startsWith('ses-panel-listen'), k);
  await s.setModule('translit', { on: false });

  /* A toolbar popup can close when a file or color window opens, so here those three controls
     are buttons that open the options page at the right card. */
  const kinds = await popup.evaluate(() => ({
    pickers: document.querySelectorAll('input[type="file"], input[type="color"]').length,
    buttons: ['font.upload', 'nikud.colors', 'backup.import'].map(key => {
      const b = document.querySelector('[data-key="' + key + '"]');
      return !!b && b.tagName === 'BUTTON' && b.textContent.trim().length > 0 && (b.getAttribute('title') || '').length > 0;
    }),
    short: ['opt.nikud.scheme:classroom', 'opt.translit.size:large', 'opt.translit.name:hashem', 'opt.chant.speed', 'opt.chant.cont', 'backup.export']
      .filter(key => !document.querySelector('[data-key="' + key + '"]'))
  }));
  t.check('the popup holds each tool\'s short settings, and no file or color control of its own',
    kinds.pickers === 0 && kinds.buttons.every(Boolean) && kinds.short.length === 0, kinds);
  const went = [];
  for (const [key, tab, anchor] of [['font.upload', 'look', 'mod-fonts'], ['nikud.colors', 'read', 'mod-nikud'], ['backup.import', 'more', 'backup']]) {
    await pickTab(popup, tab);
    await popup.click('[data-key="' + key + '"]');
    let hit = null;
    for (let i = 0; i < 40 && !hit; i++) {
      hit = (await s.tabs()).find(x => x.url.endsWith('options.html#' + anchor));
      if (!hit) await sleep(100);
    }
    went.push(!!hit);
    if (hit) await s.ext(id => new Promise(done => globalThis.chrome.tabs.remove(id, () => done(true))), hit.id);
    await popup.bringToFront().catch(() => {});   // one driver cannot raise a page of the extension's own
  }
  t.check('"Upload your own font", "Change colors" and "Import settings" in the popup each open the options page at their card', went.every(Boolean), went);
  for (const anchor of ['mod-nikud', 'backup']) {
    const at = await s.extPage('src/ui/options.html#' + anchor);
    await until(at, a => { const h = document.querySelector('#' + a + ' h2'); return !!h && document.activeElement === h; }, anchor).catch(() => {});
    const seen = await at.evaluate(a => {
      const card = document.getElementById(a), r = card.getBoundingClientRect();
      const el = document.activeElement;
      return { focus: el === card.querySelector('h2'), on: el ? el.tagName + ' ' + (el.getAttribute('data-key') || el.id || '') : '', top: Math.round(r.top), inView: r.top >= -2 && r.top < innerHeight };
    }, anchor);
    t.check(`the options page opened at #${anchor} shows that card and puts the focus on its heading`, seen.focus && seen.inView, seen);
    await at.close();
  }
  await popup.bringToFront().catch(() => {});   // one driver cannot raise a page of the extension's own
  await pickTab(popup, 'read');
  await popup.click('[data-key="opt.translit.size:large"]');
  await until(popup, () => document.querySelector('[data-key="opt.translit.size:large"]').checked);
  await sleep(200);
  const sized = await s.ext(() => globalThis.SES.settings.load().then(x => x.translit));
  t.check('a short setting changed in the popup is stored, and does not switch the tool on', sized.size === 'large' && sized.on === false, sized);
  await pickTab(popup, 'more');
  const saved = await s.savedFile(popup, () => popup.click('[data-key="backup.export"]'));
  let savedOk = false;
  try { savedOk = JSON.parse(saved).settings.translit.size === 'large'; } catch { /* reported below */ }
  t.check('Export settings works in the popup itself', savedOk, saved && saved.slice(0, 120));
  await s.setModule('translit', { size: 'medium' });
  await pickTab(popup, 'more');
  await popup.click('[data-key="more.options"]');
  let shown = [];
  for (let i = 0; i < 40; i++) {
    shown = await s.tabs();
    if (shown.some(x => x.active && /options\.html/.test(x.url))) break;
    await sleep(100);
  }
  t.check('"All options", under More, opens the options page', shown.some(x => x.active && /options\.html/.test(x.url)), shown);
  await popup.close().catch(() => {});
  await page.close();
}
