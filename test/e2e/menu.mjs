/* The settings button: the logo after Sefaria's "A" in each text panel's bar and in a source
   sheet's header, the list it drops down, and the note shown once. docs/modules/menu.md. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pickTab, until, sleep, leftovers, ROOT } from './lib.mjs';

const HE = 'p.segmentText > .contentSpan.he';

/* What the module has drawn, read through its open shadow root, and where Sefaria's bars are. */
export function view(page) {
  return page.evaluate(() => {
    const box = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
    /* A sheet's header also gives the control after the "A" on the same line (the sheet's
       menu, or "Publish"), and the title. */
    const bars = [...document.querySelectorAll('.readerPanelBox:not(.sidebar) .readerControls, .readerPanelBox:not(.sidebar) .sheetMetaDataBox')]
      .filter(b => b.querySelector('.readerOptions'))
      .map(b => {
        const a = box(b.querySelector('.readerOptions'));
        const sheet = b.classList.contains('sheetMetaDataBox');
        const next = sheet ? b.querySelector('.items > .readerDropdownMenu').nextElementSibling : null;
        let n = next ? box(next) : null;
        if (n && (n.b <= a.y || n.y >= a.b)) n = null;
        return { bar: box(b), a, n, sheet, title: sheet ? box(b.querySelector('.title')) : null };
      });
    const host = document.querySelector('div[data-ses="menu"]');
    if (!host) return { host: false, bars, logos: [], drop: null, intro: null };
    const root = host.shadowRoot;
    const logos = [...root.querySelectorAll('.logo')].filter(l => !l.hidden)
      .map(l => ({ ...box(l), expanded: l.getAttribute('aria-expanded'), name: l.getAttribute('aria-label') }));
    const drop = root.querySelector('.drop'), intro = root.querySelector('.intro');
    const active = root.activeElement;
    return {
      host: true, bars, logos,
      drop: drop && !drop.hidden ? {
        ...box(drop),
        keys: [...drop.querySelectorAll('[data-key]')].map(e => e.getAttribute('data-key')),
        /* The controls that can be seen: those of the open tab. */
        seen: [...drop.querySelectorAll('[role="tabpanel"] [data-key]')].filter(e => e.getClientRects().length).map(e => e.getAttribute('data-key')),
        tabs: [...drop.querySelectorAll('[role="tablist"] > [role="tab"]')].map(b => ({
          key: b.getAttribute('data-key'), name: b.textContent.trim(), selected: b.getAttribute('aria-selected') === 'true',
          dot: !!b.querySelector('.dot'), label: b.getAttribute('aria-label'), panel: !!drop.querySelector('#' + b.getAttribute('aria-controls'))
        })),
        tab: [...drop.querySelectorAll('[role="tabpanel"]')].filter(e => !e.hidden).map(e => e.id.replace('ses-panel-', '')).join(),
        dark: drop.classList.contains('ui-dark'),
        spill: drop.scrollWidth - drop.clientWidth,
        bg: getComputedStyle(drop).backgroundColor,
        row: drop.querySelector('.mod') ? getComputedStyle(drop.querySelector('.mod')).display : '',
        brand: [...drop.querySelectorAll('.brandline a')].map(a => a.getAttribute('href')),
        title: drop.querySelector('.title').textContent,
        unlabelled: [...drop.querySelectorAll('input, button, select')].filter(el =>
          !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.textContent.trim() || el.closest('label'))).length
      } : null,
      intro: intro && !intro.hidden ? { ...box(intro), text: intro.textContent } : null,
      focus: active ? (active.getAttribute('data-key') || active.className || active.tagName) : null,
      /* One engine stops on the list itself first, because it scrolls. */
      focusInList: !!(active && drop && (active === drop || drop.contains(active))),
      theme: root.querySelector('.wrap').getAttribute('data-theme'),
      vw: innerWidth, vh: innerHeight
    };
  });
}

/* Is each button after its bar's "A", inside the bar and level with it: on the outer side of a
   text panel's bar, and on a sheet between the "A" and the control after it? */
export function beside(v, slack = 2) {
  if (!v.logos.length || v.logos.length !== v.bars.length) return false;
  return v.logos.every((l, i) => {
    const { bar, a, n } = v.bars[i];
    const after = n ? n.x + n.w / 2 >= a.x + a.w / 2 : a.x + a.w / 2 >= bar.x + bar.w / 2;
    const end = after ? (n ? n.x : bar.r) : (n ? n.r : bar.x);
    const side = after ? l.x >= a.r - 0.5 && l.r <= end + 0.5 : l.r <= a.x + 0.5 && l.x >= end - 0.5;
    const near = after ? l.x - a.r <= 12 : a.x - l.r <= 12;
    return side && near && Math.abs((l.y + l.h / 2) - (a.y + a.h / 2)) <= slack && l.x >= 0 && l.r <= v.vw;
  });
}

async function settle(page, test, ms = 6000) {
  const end = Date.now() + ms;
  let v;
  for (;;) {
    v = await view(page);
    if (test(v)) return v;
    if (Date.now() > end) return v;
    await sleep(80);
  }
}

const centre = b => [b.x + b.w / 2, b.y + b.h / 2];
const clickBox = (page, b) => page.mouse.click(...centre(b));
/* A real press on one control of the list, found by its data-key. */
async function pressKey(page, key) {
  const b = await page.evaluate(k => {
    const el = document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="' + k + '"]');
    if (!el || !el.getClientRects().length) return null;
    el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }, key);
  if (!b) throw new Error('no control to be seen: ' + key);
  await clickBox(page, b);
}
/* Open one tab of the list (look, read, listen, more) with a real press, unless it is open.
   The list is drawn again whenever a setting changes, and a press can land on a tab that has
   just been replaced: press again. */
async function openTab(page, name) {
  for (let i = 0; ; i++) {
    let v = await settle(page, x => !!x.drop);
    if (v.drop && v.drop.tab === name) return v;
    if (v.drop) await pressKey(page, 'tab.' + name);
    v = await settle(page, x => !!x.drop && x.drop.tab === name, 2000);
    if ((v.drop && v.drop.tab === name) || i >= 3) return v;
  }
}
/* Hand a file to a file control of the list, the way the browser does when a person picks
   one in its file window (which no machine can open): the control gets a real change. */
async function giveFile(page, mark, file) {
  if (page.setInputFiles) { await page.locator('div[data-ses="menu"] [' + mark + ']').setInputFiles(file); return; }
  const h = await page.evaluateHandle(m => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[' + m + ']'), mark);
  await h.asElement().uploadFile(file);
}
/* A script of the page's own pretending that a file was picked: SES must not act on it. */
const fakeFile = (page, mark, name, text) => page.evaluate(([m, n, body]) => {
  const input = document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[' + m + ']');
  const dt = new DataTransfer();
  dt.items.add(new File([body], n));
  input.files = dt.files;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}, [mark, name, text]);
const noteOf = (page, mark) => page.evaluate(m => {
  const n = document.querySelector('div[data-ses="menu"]');
  const el = n && n.shadowRoot.querySelector('[' + m + ']');
  return el ? { text: el.textContent, kind: el.className } : null;
}, mark);
const log = page => page.evaluate(() => window.fixture.log.slice());
const inside = (b, v) => b.x >= 0 && b.r <= v.vw + 0.5 && b.y >= 0 && b.b <= v.vh + 0.5;

export default async function menu(s, t, { live } = {}) {
  /* ---- a new install ---- */
  await s.freshSettings();
  const page = await s.page('reader.html');
  await until(page, () => document.querySelectorAll('.segment').length >= 5);
  let v = await settle(page, x => x.logos.length === 1 && !!x.intro);
  t.check('a new install shows one button, after the "A", inside the bar and level with it', beside(v), { logos: v.logos, bars: v.bars });
  t.check('the button is named for a screen reader', /settings/i.test(v.logos[0] ? v.logos[0].name : ''), v.logos);
  t.check('the only thing added to the page is the button\'s own element', (await leftovers(page)).join() === 'div[data-ses]', await leftovers(page));
  t.check('the note shows once, under the button, on the screen, and names the extension',
    !!v.intro && /Suite/.test(v.intro.text) && v.intro.y >= v.logos[0].b && inside(v.intro, v), v.intro);

  /* ---- Sefaria's own pop-up comes first ---- */
  await page.evaluate(() => window.fixture.popup('add'));
  v = await settle(page, x => x.logos.length === 0 && !x.intro);
  t.check('when the page puts a pop-up over the bar, the button and the note step aside', v.logos.length === 0 && !v.intro, v);
  const close = await page.evaluate(() => { const r = document.getElementById('fixturePopupClose').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await clickBox(page, close);
  v = await settle(page, x => x.logos.length === 1 && !!x.intro);
  t.check('the pop-up\'s own close button gets the press, and the button and the note come back',
    (await log(page)).includes('popup-close') && v.logos.length === 1 && !!v.intro, { log: await log(page), logos: v.logos.length });
  /* A pop-up that is only shown, with nothing added to the page, is noticed at the next movement. */
  await page.evaluate(() => window.fixture.popup('show'));
  await sleep(500);
  await page.mouse.move(200, 300); await sleep(120); await page.mouse.move(220, 320);
  v = await settle(page, x => x.logos.length === 0);
  t.check('a pop-up that is only shown is noticed when the pointer next moves', v.logos.length === 0 && !v.intro, v);
  await page.evaluate(() => window.fixture.popup('hide'));
  await sleep(500);
  await page.mouse.move(240, 340); await sleep(120); await page.mouse.move(260, 360);
  v = await settle(page, x => x.logos.length === 1);
  t.check('and the button is back when it goes', beside(v), v.logos);

  /* ---- the note is dismissed for good ---- */
  await pressKey(page, 'menu.intro.ok');
  v = await settle(page, x => !x.intro);
  await sleep(300);
  const stored = await s.ext(() => globalThis.SES.settings.load().then(x => x.menu));
  t.check('"Got it" removes the note and it is remembered', !v.intro && stored.intro === false && stored.on === true, stored);

  /* ---- the list ---- */
  await clickBox(page, v.logos[0]);
  v = await settle(page, x => !!x.drop);
  const want = ['on.fonts', 'on.translit', 'on.chant', 'on.menu', 'more.options'];
  t.check('a press drops the list down: every module, "All options", the brand line',
    !!v.drop && want.every(k => v.drop.keys.includes(k)) && v.drop.keys.some(k => k.startsWith('quick.dark:')) &&
    v.drop.brand[0] === 'https://ivritsuite.com' && /^mailto:Harrison@IvritSuite\.com/.test(v.drop.brand[1] || '') && v.drop.title.length > 0, v.drop);
  t.check('it has five named tabs, Look, Read, Listen, Share and More, and opens on Look, showing only that section',
    !!v.drop && v.drop.tabs.map(x => x.key).join() === 'tab.look,tab.read,tab.listen,tab.share,tab.more' && v.drop.tabs.every(x => x.name && x.panel) &&
    v.drop.tab === 'look' && v.drop.tabs[0].selected && v.drop.seen.some(k => k.startsWith('quick.dark:')) && v.drop.seen.includes('on.fonts') &&
    !v.drop.seen.includes('on.translit') && !v.drop.seen.includes('more.options'), v.drop);
  t.check('the list is drawn with the popup\'s stylesheet, under the button, on the screen',
    !!v.drop && v.drop.row === 'flex' && v.drop.y >= v.logos[0].b && inside(v.drop, v) && v.drop.w <= 340.5, v.drop);
  t.check('the button says it is open, and every control in the list has a name',
    v.logos[0].expanded === 'true' && !!v.drop && v.drop.unlabelled === 0, { expanded: v.logos[0].expanded, unlabelled: v.drop && v.drop.unlabelled });

  await pressKey(page, 'quick.dark:on');
  await until(page, () => document.documentElement.hasAttribute('data-ses-dark'));
  v = await settle(page, x => !!x.drop && x.drop.dark);
  t.check('a choice made in the list changes the page at once, and the list follows the page\'s look',
    !!v.drop && v.drop.dark && v.theme === 'dark' && v.drop.bg === 'rgb(20, 22, 28)', { theme: v.theme, drop: v.drop && v.drop.bg });
  t.check('the list stays open and the focus stays on what was pressed', !!v.drop && v.focus === 'quick.dark:on', v.focus);
  await pressKey(page, 'quick.dark:');
  await until(page, () => !document.documentElement.hasAttribute('data-ses-dark'));
  v = await settle(page, x => !!x.drop && !x.drop.dark);
  t.check('and back', !!v.drop && !v.drop.dark && v.theme === 'light' && v.drop.bg === 'rgb(253, 251, 246)', { theme: v.theme, drop: v.drop && v.drop.bg });

  /* ---- the tabs ---- */
  v = await openTab(page, 'read');
  t.check('a press on Read shows its section: vowel colors and transliteration, and nothing of Look',
    !!v.drop && v.drop.tab === 'read' && v.drop.tabs[1].selected && !v.drop.tabs[0].selected && v.drop.seen.includes('on.translit') &&
    v.drop.seen.some(k => k.startsWith('quick.nikud:')) && !v.drop.seen.includes('on.fonts'), v.drop);
  t.check('the list is still under the button and on the screen', !!v.drop && v.drop.y >= v.logos[0].b && inside(v.drop, v), v.drop);
  await pressKey(page, 'on.translit');
  v = await settle(page, x => !!x.drop && x.drop.tabs[1] && x.drop.tabs[1].dot);
  const onPage = await until(page, () => !!document.querySelector('[data-ses-translit]')).then(() => true, () => false);
  t.check('a tool switched on under a tab works on the page, and its tab gets a dot with words for it',
    onPage && !!v.drop && v.drop.tab === 'read' && v.drop.tabs.map(x => x.dot).join() === 'false,true,false,false,false' && /Read/.test(v.drop.tabs[1].label || '') &&
    v.drop.tabs[1].label !== v.drop.tabs[1].name && v.focus === 'on.translit', { onPage, tabs: v.drop && v.drop.tabs, focus: v.focus });
  await pressKey(page, 'on.translit');
  v = await settle(page, x => !!x.drop && x.drop.tabs[1] && !x.drop.tabs[1].dot);
  t.check('switched off again, the dot goes', !!v.drop && v.drop.tabs.every(x => !x.dot), v.drop && v.drop.tabs);
  v = await openTab(page, 'listen');
  t.check('Listen holds chant-along', !!v.drop && v.drop.seen[0] === 'on.chant' && v.drop.seen.every(k => /chant/.test(k)), v.drop && v.drop.seen);
  v = await openTab(page, 'more');
  t.check('More holds the button\'s own switch, the backup, "All options" and the brand line',
    !!v.drop && ['on.menu', 'backup.export', 'backup.import', 'more.options'].every(k => v.drop.seen.includes(k)) && !v.drop.seen.includes('on.chant'), v.drop && v.drop.seen);
  await clickBox(page, v.logos[0]);
  await settle(page, x => !x.drop);
  await clickBox(page, v.logos[0]);
  v = await settle(page, x => !!x.drop);
  t.check('closed and opened again on the same page, the list is on the tab that was open', !!v.drop && v.drop.tab === 'more', v.drop && v.drop.tab);
  v = await openTab(page, 'look');

  await settingsInTabs(s, t, page);
  v = await openTab(page, 'look');

  /* ---- keyboard ---- */
  const before = (await log(page)).filter(x => x === 'escape').length;
  await page.keyboard.press('Escape');
  v = await settle(page, x => !x.drop);
  t.check('Escape closes the list, the focus returns to the button, and the page still hears the key',
    !v.drop && v.logos[0].expanded === 'false' && v.focus === 'logo' && (await log(page)).filter(x => x === 'escape').length === before + 1, { focus: v.focus, log: await log(page) });
  await page.keyboard.press('Enter');
  v = await settle(page, x => !!x.drop);
  t.check('Enter on the button opens the list', !!v.drop && v.logos[0].expanded === 'true', v.drop && v.drop.keys.length);
  await page.keyboard.press('Tab');
  v = await view(page);
  t.check('Tab goes from the button into the list', v.focusInList, v.focus);
  /* One engine stops on the list itself first, because it scrolls. */
  if (v.focus !== 'tab.look') { await page.keyboard.press('Tab'); v = await view(page); }
  await page.keyboard.press('ArrowRight');
  v = await settle(page, x => !!x.drop && x.drop.tab === 'read');
  t.check('on the row of tabs the Right arrow opens the next one and the focus goes with it',
    v.focus === 'tab.read' && !!v.drop && v.drop.tab === 'read', { focus: v.focus, tab: v.drop && v.drop.tab });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  v = await settle(page, x => !!x.drop && x.drop.tab === 'more');
  t.check('and the Left arrow goes back, round to the last', v.focus === 'tab.more' && !!v.drop && v.drop.tab === 'more', { focus: v.focus, tab: v.drop && v.drop.tab });
  await page.keyboard.press('Tab');
  v = await view(page);
  t.check('Tab goes on from the tabs into the open section', v.focus === 'on.menu', v.focus);
  await page.keyboard.press('ArrowRight');
  v = await view(page);
  t.check('an arrow key pressed anywhere else in the list changes no tab', !!v.drop && v.drop.tab === 'more', v.drop && v.drop.tab);

  /* ---- a press elsewhere ---- */
  const verse = await page.evaluate(() => { const r = document.querySelector('.segment[data-ref="Genesis 1:2"] .contentSpan.en').getBoundingClientRect(); return { x: r.x, y: r.y, w: 60, h: r.height }; });
  await clickBox(page, verse);
  v = await settle(page, x => !x.drop);
  t.check('a press on the page closes the list, and the page gets the press', !v.drop && (await log(page)).includes('click:Genesis 1:2'), await log(page));
  await clickBox(page, v.bars[0].a);
  t.check('Sefaria\'s own "A" still gets its press', (await log(page)).includes('text-settings'), await log(page));

  /* ---- "All options" ---- */
  const tabsBefore = await s.tabs();
  await clickBox(page, v.logos[0]);
  await openTab(page, 'more');
  await pressKey(page, 'more.options');
  let tabsAfter = tabsBefore;
  for (let i = 0; i < 40; i++) {
    tabsAfter = await s.tabs();
    if (tabsAfter.length > tabsBefore.length || tabsAfter.some(x => x.active && /options\.html/.test(x.url))) break;
    await sleep(100);
  }
  t.check('"All options" opens the options page',
    tabsAfter.length > tabsBefore.length || tabsAfter.some(x => x.active && /options\.html/.test(x.url)), { before: tabsBefore, after: tabsAfter });
  await page.bringToFront();
  v = await settle(page, x => !x.drop);
  t.check('and the list closes', !v.drop, v.drop);

  /* ---- two panels, and the side column ---- */
  await page.evaluate(() => window.fixture.addPanel());
  v = await settle(page, x => x.logos.length === 2 && beside(x));
  t.check('with two panels each bar has its button', v.logos.length === 2 && beside(v), { logos: v.logos, bars: v.bars });
  await clickBox(page, v.logos[0]);
  await settle(page, x => !!x.drop);
  await clickBox(page, v.logos[1]);
  v = await settle(page, x => !!x.drop && x.logos[1].expanded === 'true');
  t.check('the list moves to the button that was pressed',
    !!v.drop && v.logos[0].expanded === 'false' && v.logos[1].expanded === 'true' && v.drop.r > v.logos[1].x && inside(v.drop, v), { logos: v.logos, drop: v.drop });
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.fixture.openSidebar());
  v = await settle(page, x => x.logos.length === 2 && beside(x));
  t.check('with the side column open the buttons follow their bars, and the side column gets none', v.logos.length === 2 && beside(v), { logos: v.logos, bars: v.bars });
  await page.evaluate(() => { window.fixture.state.panels = 1; window.fixture.closeSidebar(); });
  await settle(page, x => x.logos.length === 1 && beside(x));

  /* ---- narrower windows ---- */
  for (const width of [924, 390]) {
    await s.setViewport(page, width, 800);
    v = await settle(page, x => x.vw === width && beside(x));
    const closed = v;
    await clickBox(page, v.logos[0]);
    v = await settle(page, x => !!x.drop);
    t.check(`at ${width} px the button is after the "A" and the list fits the screen`,
      beside(closed) && !!v.drop && v.drop.x >= 0 && v.drop.r <= v.vw + 0.5 && v.drop.b <= v.vh + 0.5, { logos: closed.logos, bars: closed.bars, drop: v.drop });
    const fits = [];
    for (const tab of ['read', 'listen', 'share', 'more', 'look']) {
      v = await openTab(page, tab);
      fits.push({ tab, ok: !!v.drop && v.drop.tab === tab && v.drop.x >= 0 && v.drop.r <= v.vw + 0.5 && v.drop.b <= v.vh + 0.5 && v.drop.spill <= 1, box: v.drop && [v.drop.x, v.drop.r, v.drop.b, v.drop.spill] });
    }
    t.check(`at ${width} px every tab fits the screen, with nothing cut off at the side`, fits.every(f => f.ok), fits);
    await page.keyboard.press('Escape');
    await settle(page, x => !x.drop);
  }
  await s.setViewport(page, 1280, 800);
  await settle(page, x => x.vw === 1280 && beside(x));

  /* ---- the Hebrew interface: the bar is mirrored ---- */
  await page.evaluate(() => { window.fixture.setInterface('hebrew'); window.fixture.render(); });
  v = await settle(page, x => x.logos.length === 1 && beside(x));
  t.check('in the Hebrew interface the button is on the outer side of the "A" there too',
    beside(v) && v.logos[0].r <= v.bars[0].a.x + 0.5, { logos: v.logos, bars: v.bars });
  await page.evaluate(() => { window.fixture.setInterface('english'); window.fixture.render(); });
  await settle(page, x => x.logos.length === 1 && beside(x) && x.logos[0].x >= x.bars[0].a.r - 0.5);

  /* ---- more text ---- */
  await page.evaluate(() => window.fixture.loadMore());
  await sleep(300);
  v = await view(page);
  t.check('after more text loads there is still one button, in its place', v.logos.length === 1 && beside(v), v.logos);

  /* ---- off and on without a reload ---- */
  await s.setModule('menu', { on: false });
  await until(page, () => !document.querySelector('div[data-ses="menu"]'));
  t.check('switched off: nothing is left in the page', (await leftovers(page)).length === 0, await leftovers(page));
  await s.setModule('menu', { on: true });
  v = await settle(page, x => x.logos.length === 1);
  t.check('switched on again: the button is back, and the note is not', beside(v) && !v.intro, { logos: v.logos, intro: v.intro });
  await clickBox(page, v.logos[0]);
  await openTab(page, 'more');
  await pressKey(page, 'on.menu');
  await until(page, () => !document.querySelector('div[data-ses="menu"]'));
  t.check('switched off from its own list: the button leaves at once', (await leftovers(page)).length === 0, await leftovers(page));

  /* ---- a page opened with the note already read ---- */
  await s.setModule('menu', { on: true });
  const again = await s.page('reader.html');
  await until(again, () => document.querySelectorAll('.segment').length >= 5);
  v = await settle(again, x => x.logos.length === 1);
  await sleep(300);
  v = await view(again);
  t.check('on the next page the button is there and the note is not', beside(v) && !v.intro, { logos: v.logos, intro: v.intro });
  await clickBox(again, v.logos[0]);
  v = await settle(again, x => !!x.drop);
  t.check('and its list opens on Look: the open tab is remembered for one page only', !!v.drop && v.drop.tab === 'look', v.drop && v.drop.tab);
  await again.close();

  /* ---- a source sheet ---- */
  await sheetChecks(s, t);

  /* ---- its switch in the popup and on the options page ---- */
  const popup = await s.extPage('src/ui/popup.html');
  await pickTab(popup, 'more');
  const opt = await s.optionsPage();
  await until(opt, () => !!document.querySelector('[data-mod="menu"] [data-key="on.menu"]'));
  const sw = [await popup.evaluate(() => document.querySelector('[data-key="on.menu"]').checked), await opt.evaluate(() => document.querySelector('[data-key="on.menu"]').checked)];
  t.check('the popup and the options page carry its switch, on', sw[0] === true && sw[1] === true, sw);
  await popup.close();
  await page.close();

  if (live) await liveChecks(s, t);
}

/* Each tool's short settings, drawn in its tab by the options page's own code. The list is
   open on Look when this starts. Everything is pressed with the mouse or typed: a control on
   Sefaria's page acts only on what the browser did for a person. */
async function settingsInTabs(s, t, page) {
  const stored = id => s.ext(i => globalThis.SES.settings.load().then(x => x[i]), id);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ses-menu-'));
  let v = await view(page);

  /* -- Look: upload your own font -- */
  const lookTab = await page.evaluate(() => {
    const root = document.querySelector('div[data-ses="menu"]').shadowRoot;
    const up = root.querySelector('[data-font-file]');
    return {
      file: !!up && up.type === 'file' && up.tabIndex === 0 && !!up.closest('label') && up.closest('label').textContent.trim().length > 0,
      samples: root.querySelectorAll('.fitem, .fsample, .nsample').length,
      faces: [...document.fonts].filter(f => /SES (sample|trial)/.test(f.family)).length
    };
  });
  t.check('Look: under the font list is "Upload your own font", a named file control; no sample is drawn and no sample font is loaded in the page',
    lookTab.file && lookTab.samples === 0 && lookTab.faces === 0 && v.drop.seen.includes('pick.fonts') && v.drop.seen.includes('font.upload'), { lookTab, seen: v.drop.seen });
  const font = path.join(tmp, 'My Class Font.ttf');
  fs.copyFileSync(path.join(ROOT, 'fonts', 'Solitreo-Regular.ttf'), font);
  await giveFile(page, 'data-font-file', font);
  await until(page, () => /My Class Font/.test(document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-font-note]').textContent));
  await until(page, he => /^["']?SES /.test(getComputedStyle(document.querySelector(he)).fontFamily), HE);
  let f = await stored('fonts');
  const picked = await page.evaluate(() => {
    const sel = document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="pick.fonts"]');
    return { value: sel.value, text: sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : '' };
  });
  v = await view(page);
  t.check('a font uploaded from the list is stored, chosen, switched on, listed by its name, and becomes the page\'s Hebrew font',
    f.on === true && /^user:[a-z0-9]{8}$/.test(f.font) && picked.value === f.font && picked.text === 'My Class Font' && !!v.drop && v.drop.tab === 'look' && v.drop.tabs[0].dot, { f, picked });
  const noteBefore = await noteOf(page, 'data-font-note');
  await fakeFile(page, 'data-font-file', 'evil.ttf', 'not a font');
  await sleep(500);
  const count = await s.ext(() => globalThis.SES.fontStore.list().then(l => l.length));
  const noteAfter = await noteOf(page, 'data-font-note');
  t.check('a file a script of the page pretends was picked is not taken', count === 1 && noteAfter.text === noteBefore.text && !/error/.test(noteAfter.kind), { count, noteAfter });
  await s.ext(() => globalThis.SES.settings.setModule('fonts', { on: false, font: globalThis.SES.defs.byId.fonts.SEFARIA })
    .then(() => globalThis.SES.fontStore.list()).then(l => Promise.all(l.map(e => globalThis.SES.fontStore.remove(e.id)))));
  await until(page, he => !/^["']?SES /.test(getComputedStyle(document.querySelector(he)).fontFamily), HE);

  /* -- Read: the color scheme, a color for each vowel, the transliteration's size and name -- */
  v = await openTab(page, 'read');
  const want = ['opt.nikud.scheme:default', 'opt.nikud.scheme:classroom', 'nikud.colors', 'on.translit', 'pick.translit',
    'opt.translit.size:small', 'opt.translit.size:large', 'opt.translit.name:adonai', 'opt.translit.name:hashem'];
  t.check('Read: the color scheme, "Change colors", and the transliteration\'s list, size and name; nothing is offered twice',
    !!v.drop && want.every(k => v.drop.seen.includes(k)) && !v.drop.seen.some(k => /^opt\.nikud\.(look|color)|^opt\.trope\.(look|color)|^opt\.translit\.style/.test(k)) &&
    new Set(v.drop.keys).size === v.drop.keys.length, v.drop && v.drop.seen);
  await pressKey(page, 'quick.nikud:letter');
  await until(page, () => !!document.querySelector('style[data-ses="nikud"]'));
  await pressKey(page, 'opt.nikud.scheme:classroom');
  await until(page, () => /ses-nik-tzere\) \{ color: #c08a00; \}/.test(document.querySelector('style[data-ses="nikud"]').textContent));
  t.check('the color scheme chosen in the tab repaints the page', (await stored('nikud')).scheme === 'classroom', await stored('nikud'));
  const grid = () => page.evaluate(() => {
    const root = document.querySelector('div[data-ses="menu"]').shadowRoot;
    const fold = root.querySelector('[data-key="nikud.colors"]');
    const inputs = [...root.querySelectorAll('input[type="color"]')];
    const reset = root.querySelector('[data-key="nikud.reset"]');
    return {
      expanded: fold.getAttribute('aria-expanded'), n: inputs.length, named: inputs.every(i => (i.getAttribute('aria-label') || '').length > 3),
      keys: inputs.map(i => i.getAttribute('data-key').split(':')[1]), values: inputs.map(i => i.value),
      resetOff: reset ? reset.getAttribute('aria-disabled') : null, focus: root.activeElement ? root.activeElement.getAttribute('data-key') : null
    };
  });
  let gr = await grid();
  t.check('the colors start folded away', gr.expanded === 'false' && gr.n === 0, gr);
  await pressKey(page, 'nikud.colors');
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelectorAll('input[type="color"]').length === 13);
  gr = await grid();
  v = await view(page);
  t.check('"Change colors" opens thirteen named colors, the list stays inside the window, and the focus stays on the button',
    gr.expanded === 'true' && gr.n === 13 && gr.named && gr.resetOff === 'true' && gr.focus === 'nikud.colors' && !!v.drop && inside(v.drop, v) && v.drop.spill <= 1, { gr, drop: v.drop && [v.drop.y, v.drop.b] });
  await page.evaluate(() => {
    const input = document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('input[type="color"]');
    input.value = '#010203';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(400);
  t.check('a color a script of the page sets is not taken', Object.keys((await stored('nikud')).colors).length === 0, (await stored('nikud')).colors);
  const key = gr.keys[0];
  await s.setModule('nikud', { colors: { [key]: '#123456' } });
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('input[type="color"]').value === '#123456');
  gr = await grid();
  t.check('a color changed elsewhere shows in the open list, and Reset wakes up', gr.values[0] === '#123456' && gr.resetOff !== 'true' && gr.n === 13, gr);
  await pressKey(page, 'nikud.reset');
  await until(page, () => !!document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="nikud.reset.yes"]'));
  const asked = { colors: (await stored('nikud')).colors, focus: (await grid()).focus };
  await pressKey(page, 'nikud.reset.yes');
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('input[type="color"]').value !== '#123456');
  t.check('Reset asks first, in the list, and then puts the scheme\'s own colors back',
    asked.colors[key] === '#123456' && asked.focus === 'nikud.reset.yes' && Object.keys((await stored('nikud')).colors).length === 0, asked);
  await pressKey(page, 'nikud.colors');
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelectorAll('input[type="color"]').length === 0);
  t.check('and "Change colors" folds them away again', (await grid()).expanded === 'false', await grid());
  await s.setModule('nikud', { on: false, scheme: 'default', colors: {} });

  /* Trope colors: the key of the seven families, and their colors folded the same way. */
  await pressKey(page, 'quick.trope:highlight');
  await until(page, () => !!document.querySelector('style[data-ses="trope"]'));
  const tgrid = () => page.evaluate(() => {
    const root = document.querySelector('div[data-ses="menu"]').shadowRoot;
    const fold = root.querySelector('[data-key="trope.colors"]');
    const inputs = [...root.querySelectorAll('input[type="color"]')];
    const key = root.querySelector('.tkey');
    return {
      expanded: fold.getAttribute('aria-expanded'), n: inputs.length, named: inputs.every(i => (i.getAttribute('aria-label') || '').length > 3),
      key: key ? key.querySelectorAll('li').length : 0, focus: root.activeElement ? root.activeElement.getAttribute('data-key') : null
    };
  });
  let tg = await tgrid();
  t.check('trope colors: the key of the seven phrases shows, and the colors start folded away', tg.expanded === 'false' && tg.n === 0 && tg.key === 7, tg);
  await pressKey(page, 'trope.colors');
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelectorAll('input[type="color"]').length === 7);
  tg = await tgrid();
  v = await view(page);
  t.check('trope colors: "Change colors" opens seven named colors in place of the key, inside the window',
    tg.expanded === 'true' && tg.n === 7 && tg.named && tg.key === 0 && tg.focus === 'trope.colors' && !!v.drop && inside(v.drop, v) && v.drop.spill <= 1, { tg, drop: v.drop && [v.drop.y, v.drop.b] });
  await s.shot(page, 'menu-trope-colors');
  await pressKey(page, 'trope.colors');
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelectorAll('input[type="color"]').length === 0);
  t.check('trope colors: and folds them away again', (await tgrid()).expanded === 'false' && (await tgrid()).key === 7, await tgrid());
  /* Colored by mark: the twenty-six open in place, each with a box and its own color. */
  await pressKey(page, 'opt.trope.by:mark');
  await until(page, () => !!document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="trope.marks"]'));
  const tmarks = () => page.evaluate(() => {
    const root = document.querySelector('div[data-ses="menu"]').shadowRoot;
    const fold = root.querySelector('[data-key="trope.marks"]');
    const boxes = [...root.querySelectorAll('[data-key^="opt.trope.mark:"]')];
    const colors = [...root.querySelectorAll('[data-key^="opt.trope.mcolor:"]')];
    return {
      expanded: fold.getAttribute('aria-expanded'), boxes: boxes.length, checked: boxes.filter(b => b.checked).length, colors: colors.length,
      named: colors.every(i => (i.getAttribute('aria-label') || '').length > 3), count: !!root.querySelector('[data-key="trope.count"]'),
      focus: root.activeElement ? root.activeElement.getAttribute('data-key') : null
    };
  });
  let tm = await tmarks();
  t.check('trope colors by mark: how many marks are colored, and the marks folded away', tm.expanded === 'false' && tm.boxes === 0 && tm.count, tm);
  await pressKey(page, 'trope.marks');
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelectorAll('[data-key^="opt.trope.mark:"]').length === 26);
  tm = await tmarks();
  v = await view(page);
  t.check('trope colors by mark: "Choose trope marks" opens the twenty-six, checked, each with a named color, inside the window',
    tm.expanded === 'true' && tm.boxes === 26 && tm.checked === 26 && tm.colors === 26 && tm.named && tm.focus === 'trope.marks' && !!v.drop && inside(v.drop, v), { tm, drop: v.drop && [v.drop.y, v.drop.b] });
  await s.shot(page, 'menu-trope-marks');
  await pressKey(page, 'opt.trope.mark:munach');
  await until(page, () => !/mark-munach\)/.test(document.querySelector('style[data-ses="trope"]').textContent));
  t.check('trope colors by mark: a mark unchecked in the list is stored and left uncolored on the page', JSON.stringify((await stored('trope')).marksOff) === '["munach"]', await stored('trope'));
  await pressKey(page, 'trope.marks');
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelectorAll('[data-key^="opt.trope.mark:"]').length === 0);
  await s.setModule('trope', { on: false, by: 'phrase', colors: {}, marksOff: [] });
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="quick.trope:"]').checked);
  await sleep(150);

  await pressKey(page, 'on.translit');
  await until(page, () => !!document.querySelector('[data-ses-translit]'));
  const lineSize = () => page.evaluate(he => parseFloat(getComputedStyle(document.querySelector(he), '::after').fontSize), HE);
  await pressKey(page, 'opt.translit.size:large');
  await until(page, he => parseFloat(getComputedStyle(document.querySelector(he), '::after').fontSize) > parseFloat(getComputedStyle(document.querySelector(he)).fontSize) * 0.7, HE);
  const large = await lineSize();
  await pressKey(page, 'opt.translit.size:small');
  await until(page, ([he, was]) => parseFloat(getComputedStyle(document.querySelector(he), '::after').fontSize) < was, [HE, large]);
  const small = await lineSize();
  await pressKey(page, 'opt.translit.name:hashem');
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="opt.translit.name:hashem"]').checked);
  await sleep(300);
  const tr = await stored('translit');
  t.check('the transliteration\'s size and the name chosen in the tab change the page\'s lines', large > small && tr.size === 'small' && tr.name === 'hashem', { large, small, tr });
  await s.setModule('translit', { on: false, size: 'medium', name: 'adonai' });

  /* -- Listen: how the word is shown, the pause, the speed, the two switches -- */
  v = await openTab(page, 'listen');
  const listen = ['on.chant', 'opt.chant.look:highlight', 'opt.chant.loopPause:none', 'opt.chant.loopPause:one', 'opt.chant.speed', 'opt.chant.cont', 'opt.chant.follow'];
  const extra = await page.evaluate(() => !!document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-chant-shortcut]'));
  t.check('Listen: how the word is shown, the pause, the speed, "Keep going" and "Follow along"; the shortcut line stays on the options page',
    !!v.drop && listen.every(k => v.drop.seen.includes(k)) && !extra, { seen: v.drop && v.drop.seen, extra });
  /* A row of choices that wraps: its dividers are between the choices, never at the control's edge. */
  const segs = await page.evaluate(() => {
    const root = document.querySelector('div[data-ses="menu"]').shadowRoot;
    return [...root.querySelectorAll('.tabpanel:not([hidden]) .seg')].map(seg => {
      const cs = getComputedStyle(seg), box = seg.getBoundingClientRect();
      const inner = { l: box.left + parseFloat(cs.borderLeftWidth), r: box.right - parseFloat(cs.borderRightWidth), t: box.top + parseFloat(cs.borderTopWidth), b: box.bottom - parseFloat(cs.borderBottomWidth) };
      const rows = [];
      for (const label of seg.querySelectorAll('label')) {
        const r = label.getBoundingClientRect(), ls = getComputedStyle(label);
        const own = ['Left', 'Right', 'Top', 'Bottom'].reduce((n, side) => n + parseFloat(ls['border' + side + 'Width']), 0);
        let row = rows.find(x => Math.abs(x.t - r.top) < 1);
        if (!row) rows.push(row = { t: r.top, b: r.bottom, boxes: [] });
        row.boxes.push({ l: r.left, r: r.right, own });
      }
      rows.sort((a, b) => a.t - b.t);
      const near = (a, b) => Math.abs(a - b) <= 0.6;
      let ok = near(rows[0].t, inner.t) && near(rows[rows.length - 1].b, inner.b);
      rows.forEach((row, i) => {
        row.boxes.sort((a, b) => a.l - b.l);
        if (!near(row.boxes[0].l, inner.l) || !near(row.boxes[row.boxes.length - 1].r, inner.r)) ok = false;
        row.boxes.forEach((b, j) => { if (b.own !== 0 || (j && !near(b.l - row.boxes[j - 1].r, 1))) ok = false; });
        if (i && !near(row.t - rows[i - 1].b, 1)) ok = false;
      });
      const first = seg.querySelector('input');
      return { key: first && first.getAttribute('data-key'), rows: rows.map(x => x.boxes.length), ok };
    });
  });
  const pause = segs.find(x => /loopPause/.test(x.key || ''));
  t.check('a row of choices that wraps has a line between its choices and its rows, and none at the control\'s edge',
    segs.length >= 2 && segs.every(x => x.ok) && !!pause && pause.rows.length >= 2, segs);
  const slider = await page.evaluate(() => { const r = document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="opt.chant.speed"]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.click(slider.x + slider.w * 0.85, slider.y + slider.h / 2);
  await sleep(400);
  const fast = (await stored('chant')).speed;
  await page.keyboard.press('ArrowLeft');
  await sleep(400);
  const slower = (await stored('chant')).speed;
  /* A change redraws the whole list. The next press waits for that: begun on a control the
     redraw then replaces, it makes no click. */
  const mark = k => page.evaluate(key => { document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="' + key + '"]').sesBefore = true; }, k);
  const redrawn = k => until(page, key => { const el = document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="' + key + '"]'); return !!el && !el.sesBefore; }, k);
  await mark('opt.chant.cont');
  await pressKey(page, 'opt.chant.cont');
  await redrawn('opt.chant.cont');
  await sleep(150);
  await pressKey(page, 'opt.chant.loopPause:one');
  await until(page, () => document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="opt.chant.loopPause:one"]').checked);
  await sleep(300);
  const ch = await stored('chant');
  t.check('the speed by mouse and by arrow key, "Keep going" and the pause are stored as they are set',
    fast > 1 && slower < fast && Math.abs(fast - slower - 0.05) < 0.001 && ch.cont === false && ch.loopPause === 'one' && ch.on === false, { fast, slower, ch });
  await s.setModule('chant', { speed: 1, cont: true, loopPause: 'none' });

  /* -- More: back up settings -- */
  v = await openTab(page, 'more');
  await s.setModule('translit', { size: 'large' });
  const file = await s.savedFile(page, () => pressKey(page, 'backup.export'));
  let parsed = null;
  try { parsed = JSON.parse(file); } catch { /* reported below */ }
  await until(page, () => /ok/.test(document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-backup-note]').className)).catch(() => {});
  t.check('More: Export saves the settings to a file from the page, and says so',
    !!parsed && !!parsed.settings && parsed.settings.translit.size === 'large' && /ok/.test((await noteOf(page, 'data-backup-note')).kind), file && file.slice(0, 160));
  await s.setModule('translit', { size: 'small' });
  const other = path.join(tmp, 'other.json');
  fs.writeFileSync(other, '{"app":"something else","settings":{}}');
  await giveFile(page, 'data-backup-file', other);
  await until(page, () => /error/.test(document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-backup-note]').className));
  t.check('a file that is not a settings file is refused there too', (await stored('translit')).size === 'small', await stored('translit'));
  await fakeFile(page, 'data-backup-file', 'ses-settings.json', file || '');
  await sleep(500);
  t.check('a settings file a script of the page pretends was picked is not loaded',
    (await stored('translit')).size === 'small' && /error/.test((await noteOf(page, 'data-backup-note')).kind), await stored('translit'));
  const good = path.join(tmp, 'ses-settings.json');
  fs.writeFileSync(good, file || '');
  await giveFile(page, 'data-backup-file', good);
  await until(page, () => /ok/.test(document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-backup-note]').className));
  v = await view(page);
  t.check('Import loads the saved file back, and the list stays open on More',
    (await stored('translit')).size === 'large' && !!v.drop && v.drop.tab === 'more', { size: (await stored('translit')).size, tab: v.drop && v.drop.tab });
  /* A file that says the button is off takes the button, and its list, off the page. */
  if (parsed) { parsed.settings.menu.on = false; parsed.settings.translit.size = 'medium'; }
  const off = path.join(tmp, 'off.json');
  fs.writeFileSync(off, JSON.stringify(parsed || {}));
  await giveFile(page, 'data-backup-file', off);
  await until(page, () => !document.querySelector('div[data-ses="menu"]'));
  t.check('a loaded file that switches the button off removes it, and nothing is left', (await leftovers(page)).length === 0, await leftovers(page));
  await s.setModule('menu', { on: true });
  v = await settle(page, x => x.logos.length === 1);
  await clickBox(page, v.logos[0]);
  await settle(page, x => !!x.drop);
  fs.rmSync(tmp, { recursive: true, force: true });
}

/* A source sheet (voices.sefaria.org): the button in the sheet's header, between Sefaria's "A"
   and the sheet's menu; the header scrolls with the sheet, and the button with it. */
async function sheetChecks(s, t) {
  const page = await s.page('sheets.html');
  const scrollTo = y => page.evaluate(top => { document.querySelector('.sheetsInPanel').scrollTop = top; }, y);
  /* A change that adds nothing to the page (a class, a scroll the module was not told of) is
     looked at again when the pointer next moves. */
  const nudge = async () => { await sleep(450); await page.mouse.move(150, 500); await sleep(450); await page.mouse.move(170, 520); };
  let v = await settle(page, x => x.logos.length === 1 && beside(x));
  t.check('a sheet has the button, after the "A" and before the sheet\'s menu, level with the "A"',
    beside(v) && v.bars[0].sheet && !!v.bars[0].n, { logos: v.logos, bars: v.bars });

  await clickBox(page, v.logos[0]);
  v = await settle(page, x => !!x.drop);
  t.check('a press drops the same list down, under the button and on the screen',
    !!v.drop && v.drop.tabs.length === 5 && v.drop.y >= v.logos[0].b && inside(v.drop, v), v.drop);
  await page.keyboard.press('Escape');
  v = await settle(page, x => !x.drop);
  await clickBox(page, v.bars[0].a);
  await clickBox(page, v.bars[0].n);
  t.check('Sefaria\'s "A" and the sheet\'s menu still get their presses', (await log(page)).join() === 'text-settings,sheet-options', await log(page));

  /* Scrolling the sheet moves its header: the button goes with it, and hides once any part of
     it would lie over Sefaria's own header. */
  const y0 = v.logos[0].y;
  await scrollTo(15);
  v = await settle(page, x => x.logos.length === 1 && Math.abs(x.logos[0].y - (y0 - 15)) < 1);
  t.check('the sheet scrolls a little: the button moves with its header', beside(v) && Math.abs(v.logos[0].y - (y0 - 15)) < 1, { y0, logos: v.logos });
  await scrollTo(40);
  v = await settle(page, x => x.logos.length === 0);
  t.check('scrolled under Sefaria\'s header, the button steps aside', v.logos.length === 0 && v.bars[0].a.b > 60, { logos: v.logos, bars: v.bars });
  await scrollTo(0);
  v = await settle(page, x => x.logos.length === 1 && beside(x));
  t.check('scrolled back, it is back in its place', beside(v), v.logos);
  await clickBox(page, v.logos[0]);
  await settle(page, x => !!x.drop);
  await scrollTo(500);
  v = await settle(page, x => !x.drop && x.logos.length === 0);
  t.check('the list closes when the sheet scrolls its button away', !v.drop && v.logos.length === 0, { drop: !!v.drop, logos: v.logos });
  await scrollTo(0);
  await settle(page, x => x.logos.length === 1 && beside(x));

  /* The sheet's owner sees "Publish" right after the "A": no room there, so the button goes
     before the row, in the space the title leaves. */
  await page.evaluate(() => window.fixture.publish(true));
  v = await settle(page, x => x.logos.length === 1 && x.logos[0].r <= x.bars[0].a.x + 0.5);
  const l = v.logos[0], b = v.bars[0];
  t.check('with "Publish" after the "A", the button is before the "A", clear of the title, level with it',
    !!l && l.r <= b.a.x + 0.5 && b.a.x - l.r <= 12 && l.x >= b.title.r - 0.5 && Math.abs((l.y + l.h / 2) - (b.a.y + b.a.h / 2)) <= 2, { logos: v.logos, bars: v.bars });
  await page.evaluate(() => window.fixture.publish(false));
  v = await settle(page, x => x.logos.length === 1 && beside(x));
  t.check('and back between the "A" and the menu when it goes', beside(v), v.logos);

  /* A narrow window puts the controls under the title, the "A" first and the menu last. */
  await s.setViewport(page, 600, 800);
  v = await settle(page, x => x.vw === 600 && x.logos.length === 1 && beside(x));
  t.check('at 600 px the button is 10 px after the "A"', beside(v) && Math.abs(v.logos[0].x - v.bars[0].a.r - 10) <= 1, { logos: v.logos, bars: v.bars });
  await clickBox(page, v.logos[0]);
  v = await settle(page, x => !!x.drop);
  t.check('and its list fits the screen', !!v.drop && inside(v.drop, v), v.drop);
  await page.keyboard.press('Escape');
  await s.setViewport(page, 1280, 800);
  await settle(page, x => x.vw === 1280 && beside(x));

  /* Sefaria's Hebrew interface mirrors the header: the button is still between the two. */
  await page.evaluate(() => window.fixture.setInterface('hebrew'));
  await nudge();
  v = await settle(page, x => x.logos.length === 1 && beside(x) && x.logos[0].r <= x.bars[0].a.x + 0.5);
  t.check('in the Hebrew interface the button is between the "A" and the menu there too',
    beside(v) && v.logos[0].r <= v.bars[0].a.x + 0.5, { logos: v.logos, bars: v.bars });
  await page.evaluate(() => window.fixture.setInterface('english'));
  await nudge();
  await settle(page, x => x.logos.length === 1 && beside(x) && x.logos[0].x >= x.bars[0].a.r - 0.5);

  await s.setModule('menu', { on: false });
  await until(page, () => !document.querySelector('div[data-ses="menu"]'));
  await scrollTo(30);
  await sleep(200);
  t.check('switched off on a sheet: nothing is left in the page', (await leftovers(page)).length === 0, await leftovers(page));
  await s.setModule('menu', { on: true });
  await scrollTo(0);
  v = await settle(page, x => x.logos.length === 1 && beside(x));
  t.check('switched on again: the button is back in the header', beside(v), v.logos);
  await page.close();
}

/* On the real site: Sefaria's own pop-up first, then the button's place at three widths. */
async function liveChecks(s, t) {
  await s.freshSettings();
  const page = await s.livePage('https://www.sefaria.org/Genesis.1?lang=bi');
  await until(page, () => document.querySelectorAll('.segment').length >= 5, null, 60000);
  /* Sefaria often opens a pop-up a moment after the text. When it does, the button must not
     be over it, and its close mark must work. */
  const popup = await until(page, () => { const c = document.querySelector('#interruptingMessageClose'); return !!c && c.getBoundingClientRect().width > 0; }, null, 8000).then(() => true, () => false);
  if (popup) {
    await sleep(800);
    let v = await view(page);
    t.check('live: while Sefaria\'s pop-up is up, the button and the note are not over it', v.logos.length === 0 && !v.intro, v);
    const c = await page.evaluate(() => { const r = document.querySelector('#interruptingMessageClose').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    await clickBox(page, c);
    const gone = await until(page, () => { const b = document.querySelector('#interruptingMessageBox'); return !b || b.getBoundingClientRect().width === 0; }, null, 5000).then(() => true, () => false);
    t.check('live: Sefaria\'s pop-up closes from its own close mark', gone, gone);
  } else {
    console.log('  note  Sefaria showed no pop-up this time; that check was not run');
  }
  let v = await settle(page, x => x.logos.length === 1 && beside(x), 8000);
  t.check('live reader: the button is after Sefaria\'s "A", inside the bar and level with it', beside(v), { logos: v.logos, bars: v.bars });
  await s.setViewport(page, 924, 800);
  v = await settle(page, x => x.vw === 924 && beside(x), 8000);
  t.check('live reader: and at 924 px', beside(v), { logos: v.logos, bars: v.bars });
  /* On a phone Sefaria's assistant, where it has opened by itself, covers the whole window:
     the button must not be on top of it, and is back once the assistant is minimized (its
     tree is closed to scripts, so its minimize mark is pressed where it is drawn). */
  await s.setViewport(page, 390, 800);
  await sleep(1500);
  const over = () => page.evaluate(() => {
    const a = document.querySelector('.readerControls .readerOptions').getBoundingClientRect();
    const top = document.elementFromPoint(a.right + 15, a.top + a.height / 2);
    return !!top && top.tagName === 'LC-CHATBOT';
  });
  if (await over()) {
    v = await view(page);
    t.check('live reader: at 390 px the button is not drawn over Sefaria\'s open assistant', v.logos.length === 0 && !v.intro, { logos: v.logos, intro: v.intro });
    await page.mouse.click(355, 43);
    await until(page, () => { const a = document.querySelector('.readerControls .readerOptions').getBoundingClientRect(); const top = document.elementFromPoint(a.right + 15, a.top + a.height / 2); return !top || top.tagName !== 'LC-CHATBOT'; }, null, 5000).catch(() => {});
  } else {
    console.log('  note  Sefaria\'s assistant was not open at phone width; that check was not run');
  }
  v = await settle(page, x => x.vw === 390 && beside(x), 8000);
  t.check('live reader: and at 390 px', beside(v), { logos: v.logos, bars: v.bars });
  await s.setViewport(page, 1280, 800);
  await page.close();
  const two = await s.livePage('https://www.sefaria.org/Genesis.1?lang=bi&p2=Psalms.23&lang2=he');
  await until(two, () => document.querySelectorAll('.readerControls .readerOptions').length >= 2, null, 60000);
  const c = await until(two, () => { const x = document.querySelector('#interruptingMessageClose'); return !!x && x.getBoundingClientRect().width > 0; }, null, 8000).then(() => true, () => false);
  if (c) {
    await sleep(800);
    await clickBox(two, await two.evaluate(() => { const r = document.querySelector('#interruptingMessageClose').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
  }
  v = await settle(two, x => x.logos.length === 2 && beside(x), 8000);
  t.check('live reader: two panels, a button in each bar', v.logos.length === 2 && beside(v), { logos: v.logos, bars: v.bars });
  await two.close();

  /* A sheet on voices.sefaria.org. */
  const sheet = await s.livePage('https://voices.sefaria.org/sheets/1');
  await until(sheet, () => !!document.querySelector('.sheetMetaDataBox .readerOptions'), null, 60000);
  const shut = await until(sheet, () => { const x = document.querySelector('#interruptingMessageClose'); return !!x && x.getBoundingClientRect().width > 0; }, null, 8000).then(() => true, () => false);
  if (shut) {
    await sleep(800);
    await clickBox(sheet, await sheet.evaluate(() => { const r = document.querySelector('#interruptingMessageClose').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
  }
  v = await settle(sheet, x => x.logos.length === 1 && beside(x), 8000);
  t.check('live sheet: the button is between Sefaria\'s "A" and the sheet\'s menu, level with the "A"', beside(v) && !!v.bars[0].n, { logos: v.logos, bars: v.bars });
  const top = v.logos.length ? v.logos[0].y : 0;
  await sheet.evaluate(() => { document.querySelector('.sheetsInPanel').scrollTop = 10; });
  v = await settle(sheet, x => x.logos.length === 1 && Math.abs(x.logos[0].y - (top - 10)) < 1, 4000);
  t.check('live sheet: it moves with the header as the sheet scrolls', v.logos.length === 1 && Math.abs(v.logos[0].y - (top - 10)) < 1, { top, logos: v.logos });
  await sheet.evaluate(() => { document.querySelector('.sheetsInPanel').scrollTop = 400; });
  v = await settle(sheet, x => x.logos.length === 0, 4000);
  t.check('live sheet: and steps aside once the header is under Sefaria\'s', v.logos.length === 0, v.logos);
  await sheet.evaluate(() => { document.querySelector('.sheetsInPanel').scrollTop = 0; });
  await s.setViewport(sheet, 600, 800);
  v = await settle(sheet, x => x.vw === 600 && x.logos.length === 1 && beside(x), 8000);
  t.check('live sheet: at 600 px, under the title, it is right after the "A"', beside(v), { logos: v.logos, bars: v.bars });
  await s.setViewport(sheet, 1280, 800);
  await sheet.close();
}
