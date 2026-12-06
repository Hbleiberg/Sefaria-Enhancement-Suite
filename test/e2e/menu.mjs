/* The settings button: the logo after Sefaria's "A" in each text panel's bar, the list it drops
   down, and the note shown once. docs/modules/menu.md. */
import { pickTab, until, sleep, leftovers } from './lib.mjs';

/* What the module has drawn, read through its open shadow root, and where Sefaria's bars are. */
export function view(page) {
  return page.evaluate(() => {
    const box = e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; };
    const bars = [...document.querySelectorAll('.readerPanelBox:not(.sidebar) .readerControls')]
      .filter(b => b.querySelector('.readerOptions'))
      .map(b => ({ bar: box(b), a: box(b.querySelector('.readerOptions')) }));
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

/* Is each button after its bar's "A", on the outer side, inside the bar and level with it? */
export function beside(v, slack = 2) {
  if (!v.logos.length || v.logos.length !== v.bars.length) return false;
  return v.logos.every((l, i) => {
    const { bar, a } = v.bars[i];
    const after = a.x + a.w / 2 >= bar.x + bar.w / 2;
    const side = after ? l.x >= a.r - 0.5 && l.r <= bar.r + 0.5 : l.r <= a.x + 0.5 && l.x >= bar.x - 0.5;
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
/* Open one tab of the list (look, read, listen, more) with a real press, unless it is open. */
async function openTab(page, name) {
  let v = await settle(page, x => !!x.drop);
  if (v.drop && v.drop.tab !== name) await pressKey(page, 'tab.' + name);
  return settle(page, x => !!x.drop && x.drop.tab === name);
}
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
  t.check('it has four named tabs, Look, Read, Listen and More, and opens on Look, showing only that section',
    !!v.drop && v.drop.tabs.map(x => x.key).join() === 'tab.look,tab.read,tab.listen,tab.more' && v.drop.tabs.every(x => x.name && x.panel) &&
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
    onPage && !!v.drop && v.drop.tab === 'read' && v.drop.tabs.map(x => x.dot).join() === 'false,true,false,false' && /Read/.test(v.drop.tabs[1].label || '') &&
    v.drop.tabs[1].label !== v.drop.tabs[1].name && v.focus === 'on.translit', { onPage, tabs: v.drop && v.drop.tabs, focus: v.focus });
  await pressKey(page, 'on.translit');
  v = await settle(page, x => !!x.drop && x.drop.tabs[1] && !x.drop.tabs[1].dot);
  t.check('switched off again, the dot goes', !!v.drop && v.drop.tabs.every(x => !x.dot), v.drop && v.drop.tabs);
  v = await openTab(page, 'listen');
  t.check('Listen holds chant-along', !!v.drop && v.drop.seen.join() === 'on.chant', v.drop && v.drop.seen);
  v = await openTab(page, 'more');
  t.check('More holds the button\'s own switch, "All options" and the brand line',
    !!v.drop && v.drop.seen.includes('on.menu') && v.drop.seen.includes('more.options') && !v.drop.seen.includes('on.chant'), v.drop && v.drop.seen);
  await clickBox(page, v.logos[0]);
  await settle(page, x => !x.drop);
  await clickBox(page, v.logos[0]);
  v = await settle(page, x => !!x.drop);
  t.check('closed and opened again on the same page, the list is on the tab that was open', !!v.drop && v.drop.tab === 'more', v.drop && v.drop.tab);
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

  /* ---- a page with no text panel ---- */
  const sheets = await s.page('sheets.html');
  await sleep(700);
  v = await view(sheets);
  t.check('on a page with no text-panel bar there is no button', v.logos.length === 0 && !v.drop && !v.intro, v);
  await sheets.close();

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
}
