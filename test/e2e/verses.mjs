/* Copy or print verses: the Share tab, the background opening the page beside a Sefaria tab,
   the verses the tab answers with (one panel and two, Hebrew only and bilingual, vowels off and
   back, more text loaded, the side column and a sheet left out), what each choice puts on the
   paper, the selection and the heading, the genizah note (with God's name and without), Copy
   (formatted and plain), Print, light and dark, the list on Sefaria's page, and switched off
   without a reload. docs/modules/verses.md. */
import { pickTab, until, sleep, leftovers } from './lib.mjs';
import { view } from './menu.mjs';

const NIKUD = /[ְ-ׇּׁׂ]/;
const TROPE = /[֑-֯]/;
const GEN = ['Genesis 1:1', 'Genesis 1:2', 'Genesis 1:3', 'Genesis 1:4', 'Genesis 1:5'];

/* What the copy-or-print page shows. */
const state = vp => vp.evaluate(() => {
  const paper = document.getElementById('paper');
  const he = [...paper.querySelectorAll('p[lang="he"]')];
  const latin = [...paper.querySelectorAll('p[lang="en"]')];
  const style = e => e.getAttribute('style') || '';
  return {
    msg: document.getElementById('message').textContent,
    count: document.getElementById('count').textContent,
    picker: !document.getElementById('picker').hidden,
    list: [...document.querySelectorAll('#list input')].map(b => b.getAttribute('data-ref') + (b.checked ? '+' : '-')),
    texts: document.getElementById('textRow').hidden ? 0 : document.getElementById('textSel').options.length,
    heading: (paper.querySelector('h1') || {}).textContent || '',
    he: he.map(p => p.textContent),
    en: latin.filter(p => !/italic/.test(style(p))).map(p => p.textContent),
    tr: latin.filter(p => /italic/.test(style(p))).map(p => p.textContent),
    spans: he.flatMap(p => [...p.querySelectorAll('span')].map(style)),
    table: !!paper.querySelector('table'),
    rows: paper.querySelectorAll('tr').length,
    lines: [...paper.querySelectorAll('p')].filter(p => /border-bottom/.test(style(p))).length,
    pt: he[0] ? he[0].style.fontSize : '',
    font: he[0] ? he[0].style.fontFamily : '',
    link: (paper.querySelector('a') || {}).href || '',
    /* The paragraphs in order: h Hebrew, t transliteration, e translation. */
    seq: [...paper.querySelectorAll('p[lang]')].map(p => p.lang === 'he' ? 'h' : /italic/.test(style(p)) ? 't' : 'e').join(''),
    empty: !!paper.querySelector('.vempty'),
    /* The genizah note on the paper, what sits first on the sheet, and the line beside the choices. */
    geniza: (paper.querySelector('.vgeniza') || {}).textContent || '',
    top: (el => el ? el.className || el.tagName.toLowerCase() : '')((paper.querySelector('.vsheet') || {}).firstElementChild),
    gnote: document.getElementById('geniza').textContent,
    boxes: [...document.querySelectorAll('#choices [data-key]')].map(e => e.getAttribute('data-key')),
    unlabelled: [...document.querySelectorAll('input, button, select')].filter(el =>
      !(el.getAttribute('aria-label') || el.labels && el.labels.length || el.textContent.trim() || el.closest('label'))).length
  };
});

/* Wait until the page shows what `test` asks for. */
async function shows(vp, test, ms = 6000) {
  const end = Date.now() + ms;
  let st;
  for (;;) {
    st = await state(vp);
    if (test(st)) return st;
    if (Date.now() > end) return st;
    await sleep(80);
  }
}

const fixtureTab = async (s, file) => (await s.tabs()).find(x => x.url.indexOf('/ses-fixture/' + file) !== -1);

export default async function verses(s, t) {
  const page = await s.page('reader.html');
  await until(page, () => document.querySelectorAll('.segment').length >= 5);
  const before = await page.evaluate(() => document.documentElement.outerHTML);
  /* Verse 1 as the page shows it, with every mark. */
  const first = await page.evaluate(() => window.FIXTURE_VERSES[0].he.replace(/<[^>]+>/g, ''));
  const fx = await fixtureTab(s, 'reader.html');

  /* ---- off ---- */
  let vp = await s.extPage('src/ui/verses.html?tab=' + fx.id);
  let st = await shows(vp, x => x.msg && !/…$/.test(x.msg));
  t.check('with the tool off, the page asks a Sefaria tab in vain and says what to do, the paper blank', !st.picker && /Choose verses/.test(st.msg) && !st.empty && !st.he.length, st.msg);
  t.check('and the Sefaria page has nothing of SES in it', (await leftovers(page)).length === 0 &&
    (await page.evaluate(() => document.documentElement.outerHTML)) === before);

  /* ---- the Share tab ---- */
  const popup = await s.extPage('src/ui/popup.html');
  await pickTab(popup, 'share');
  const seen = () => popup.evaluate(() => [...document.querySelectorAll('#ses-panel-share [data-key]')].filter(e => e.getClientRects().length).map(e => e.getAttribute('data-key')));
  let keys = await seen();
  t.check('the Share tab holds the tool\'s switch, and nothing else while it is off', keys.join() === 'on.verses', keys);
  await popup.click('[data-key="on.verses"]');
  await until(popup, () => !!document.querySelector('#ses-panel-share [data-key="verses.open"]'));
  keys = await seen();
  t.check('switched on there: "Choose verses…", then what a copy or a print holds',
    keys[0] === 'on.verses' && keys[1] === 'verses.open' &&
    ['vowels', 'trope', 'vowelColors', 'tropeColors', 'translation', 'translit', 'heading', 'source', 'geniza'].every(k => keys.includes('opt.verses.' + k)) &&
    ['numbers', 'layout', 'blank', 'size'].every(k => keys.some(x => x.startsWith('opt.verses.' + k + ':'))), keys);
  t.check('the Share tab gets the dot of a tool that is on', await popup.evaluate(() => !!document.querySelector('[data-key="tab.share"] .dot')));
  await popup.click('[data-key="verses.open"]');
  const err = await until(popup, () => { const n = document.querySelector('#ses-panel-share .note.error'); return n && n.textContent; });
  t.check('pressed where the tab in front is not Sefaria, it says to open a text first', /Sefaria/.test(err), err);

  /* ---- the background opens the page beside the Sefaria tab ---- */
  const tabsBefore = await s.tabs();
  const reply = await s.ext(id => new Promise(done => globalThis.chrome.runtime.sendMessage({ type: 'ses:verses-open', tab: id }, r => done(r))), fx.id);
  let opened = null;
  for (let i = 0; i < 50 && !opened; i++) {
    opened = (await s.tabs()).find(x => !tabsBefore.some(y => y.id === x.id) && /src\/ui\/verses\.html\?tab=/.test(x.url));
    if (!opened) await sleep(100);
  }
  t.check('asked with a Sefaria tab, the background opens the page for that tab', !!reply && reply.ok && !!opened && opened.url.endsWith('?tab=' + fx.id), { reply, opened });
  const where = await s.ext(id => new Promise(done => globalThis.chrome.tabs.query({}, tabs => done(tabs.map(x => ({ id: x.id, index: x.index, windowId: x.windowId }))))), null);
  const a = where.find(x => x.id === fx.id), b = opened && where.find(x => x.id === opened.id);
  t.check('right after it', !!a && !!b && b.windowId === a.windowId && b.index === a.index + 1, { a, b });
  if (opened) await s.ext(id => new Promise(done => globalThis.chrome.tabs.remove(id, () => done(true))), opened.id);
  const optionsTab = (await s.tabs()).find(x => /options\.html/.test(x.url));
  const refused = await s.ext(id => new Promise(done => globalThis.chrome.runtime.sendMessage({ type: 'ses:verses-open', tab: id }, r => done(r))), optionsTab.id);
  t.check('asked with a tab that is not Sefaria, it opens nothing', !!refused && refused.ok === false, refused);

  /* ---- the verses ---- */
  await s.front(vp);
  await vp.click('#reload');
  st = await shows(vp, x => x.picker && x.list.length === 5);
  t.check('on, the page lists the Sefaria tab\'s verses in order, all chosen', st.list.join() === GEN.map(r => r + '+').join() && st.count === '5 of 5 verses chosen' && st.texts === 0, st);
  t.check('the paper: the heading, each verse in Hebrew with its translation, the link to Sefaria',
    st.heading === 'Genesis 1:1–5' && st.he.length === 5 && st.en.length === 5 && st.he[0] === '1 ' + first && st.en[0] === '1 English placeholder for Genesis 1:1.' &&
    st.link === 'https://www.sefaria.org/Genesis.1.1-5' && st.pt === '22pt' && /Ezra SIL/.test(st.font), st);
  t.check('God\'s name is in these verses: the sheet opens with the genizah note, and the page says why',
    st.geniza === 'לגניזה' && st.top === 'vgeniza' && /God's name \(שם ה׳\), so the sheet opens/.test(st.gnote), { geniza: st.geniza, top: st.top, gnote: st.gnote });
  t.check('every control on the page has a name', st.unlabelled === 0, st.unlabelled);
  await s.shot(vp, 'verses-page');

  /* ---- what each choice does ---- */
  const set = async (patch, test) => { await s.setModule('verses', patch); return shows(vp, test); };
  st = await set({ trope: false }, x => x.he.length && !TROPE.test(x.he.join('')));
  t.check('trope marks off: the vowels stay', !TROPE.test(st.he.join('')) && NIKUD.test(st.he.join('')) && st.he[4].includes('לָאוֹר') && !st.he[4].includes('׀'), st.he[4]);
  st = await set({ vowels: false }, x => x.he.length && !NIKUD.test(x.he.join('')));
  t.check('vowels off too: bare letters, with the maqaf and the sof pasuq', st.he[2] === '3 ויאמר אלהים יהי אור ויהי־אור׃', st.he[2]);
  st = await set({ vowels: true, trope: true, numbers: 'hebrew' }, x => x.he[0] && x.he[0].startsWith('א '));
  t.check('verse numbers in letters', st.he.map(h => h.split(' ')[0]).join() === 'א,ב,ג,ד,ה' && st.en[0].startsWith('1 '), st.he.map(h => h.split(' ')[0]));
  st = await set({ numbers: 'off' }, x => x.he[0] === first);
  t.check('no numbers', st.he[0] === first && st.en[0].startsWith('English'), [st.he[0].slice(0, 12), st.en[0]]);
  st = await set({ numbers: 'digits', translit: true }, x => x.tr.length === 5);
  t.check('transliteration under each verse, before its translation', st.tr[0] === 'bereshit bara elohim et hashamayim veet haarets' && st.seq === 'hte'.repeat(5), { tr: st.tr[0], seq: st.seq });
  st = await set({ translit: false, translation: false }, x => x.en.length === 0 && x.tr.length === 0);
  t.check('translation off: Hebrew alone', st.seq === 'hhhhh', st.seq);
  st = await set({ translation: true, vowelColors: true }, x => x.spans.some(c => /^color:#/.test(c)));
  const light = await vp.evaluate(() => globalThis.SES.nikud.colors('default', false, {}));
  t.check('vowel colors: each letter in its vowel\'s light color', st.spans.includes('color:' + light.sh) && st.spans.includes('color:' + light.a), st.spans.slice(0, 6));
  st = await set({ vowelColors: false, tropeColors: true }, x => x.spans.some(c => /background-color:#/.test(c)));
  const tint = await vp.evaluate(() => globalThis.SES.verses.style('trope', 'highlight', globalThis.SES.trope.colors(false, {}).etnachta));
  t.check('trope colors: each word tinted by its phrase, as a solid color', st.spans.includes(tint) && !st.spans.some(c => /^color:/.test(c)), { tint, spans: st.spans.slice(0, 4) });
  await s.setModule('trope', { look: 'underline', by: 'mark' });
  st = await shows(vp, x => x.spans.some(c => /text-decoration-color/.test(c)));
  t.check('they follow the trope colors settings: underlined, by mark', st.spans.some(c => /text-decoration:underline/.test(c)), st.spans.slice(0, 2));
  await s.setModule('trope', { look: 'highlight', by: 'phrase' });
  st = await set({ tropeColors: false, layout: 'side' }, x => x.table);
  t.check('side by side: a table, a row a verse', st.table && st.rows === 5 && st.he.length === 5 && st.en.length === 5, { rows: st.rows });
  st = await set({ layout: 'grouped' }, x => !x.table && x.seq === 'hhhhheeeee');
  t.check('Hebrew, then translation: all the Hebrew first', st.seq === 'hhhhheeeee', st.seq);
  st = await set({ layout: 'verse', blank: '2' }, x => x.lines === 10);
  t.check('two lines to write on after each verse', st.lines === 10, st.lines);
  st = await set({ blank: '0', size: 'xlarge', heading: false, source: false }, x => x.pt === '30pt' && !x.heading && !x.link);
  t.check('a larger size, and no heading or link', st.pt === '30pt' && !st.heading && !st.link, st);
  await s.setModule('verses', { size: 'large', heading: true, source: true });
  st = await set({ geniza: false }, x => !x.geniza && /can be added/.test(x.gnote));
  t.check('the genizah note off: gone from the paper, and the page still says what the verses hold', !st.geniza && st.top === 'h1' && /God's name/.test(st.gnote), { top: st.top, gnote: st.gnote });
  st = await set({ geniza: true }, x => !!x.geniza);

  /* ---- the choices on the page itself ---- */
  await vp.click('[data-key="opt.verses.translation"]');
  st = await shows(vp, x => x.en.length === 0);
  const stored = await s.ext(() => globalThis.SES.settings.load().then(x => x.verses.translation));
  t.check('a box on the page changes the paper and is remembered', st.en.length === 0 && stored === false, { en: st.en.length, stored });
  await vp.click('[data-key="opt.verses.translation"]');
  await shows(vp, x => x.en.length === 5);

  /* ---- choosing verses ---- */
  await vp.click('#none');
  st = await shows(vp, x => x.empty);
  const dim = await vp.evaluate(() => ['copy', 'print'].map(id => document.getElementById(id).getAttribute('aria-disabled')).join());
  t.check('None: nothing chosen, and the paper says to choose', st.count === '0 of 5 verses chosen' && st.empty && st.list.every(x => x.endsWith('-')), st);
  t.check('Copy and Print say they have nothing to do', dim === 'true,true', dim);
  /* aria-disabled, not disabled: still pressed, and it says why it did nothing. */
  await vp.click('#copy', { force: true });
  const none = await until(vp, () => document.getElementById('status').textContent);
  t.check('Copy with nothing chosen says so', /at least one/.test(none), none);
  await vp.evaluate(() => { document.getElementById('from').value = '1'; document.getElementById('to').value = '3'; });
  await vp.click('#range');
  st = await shows(vp, x => x.he.length === 3);
  t.check('From 1:2 to 1:4: those three', st.heading === 'Genesis 1:2–4' && st.list.join() === 'Genesis 1:1-,Genesis 1:2+,Genesis 1:3+,Genesis 1:4+,Genesis 1:5-' && st.link === 'https://www.sefaria.org/Genesis.1.2-4', st);
  await vp.click('#list input[data-ref="Genesis 1:3"]');
  st = await shows(vp, x => x.he.length === 2);
  t.check('a verse left out shows in the heading', st.heading === 'Genesis 1:2, 4', st.heading);
  await vp.click('#all');
  st = await shows(vp, x => x.he.length === 5);

  /* ---- copy ---- */
  await s.setModule('verses', { vowelColors: true });
  await shows(vp, x => x.spans.some(c => /^color:#/.test(c)));
  await vp.evaluate(() => {
    const clip = navigator.clipboard, real = clip.write.bind(clip);
    window.__copied = null;
    clip.write = items => { window.__copied = items; return real(items); };
  });
  await vp.click('#copy');
  const copied = await until(vp, async () => {
    const s = document.getElementById('status');
    if (!/Copied/.test(s.textContent) || !window.__copied) return null;
    const it = window.__copied[0];
    return { status: s.textContent, ok: s.classList.contains('ok'), types: it.types.slice().sort(), html: await (await it.getType('text/html')).text(), text: await (await it.getType('text/plain')).text() };
  });
  t.check('Copy puts the paper on the clipboard, formatted and plain', copied.ok && copied.types.join() === 'text/html,text/plain', copied.types);
  t.check('the formatted copy carries the colors, the font and the right-to-left verses',
    /color:#[0-9a-f]{6}/.test(copied.html) && /Ezra SIL/.test(copied.html) && /<p dir="rtl" lang="he"/.test(copied.html) && !/class="vempty"/.test(copied.html) && /Genesis 1:1–5/.test(copied.html), copied.html.slice(0, 300));
  t.check('and opens with the genizah note', /^<div class="vsheet"[^>]*><div class="vgeniza"[^>]*>לגניזה<\/div><h1/.test(copied.html), copied.html.slice(0, 300));
  const plainLines = copied.text.split('\n');
  t.check('the plain copy: the genizah note, heading, numbered verses, translations, the link',
    plainLines[0] === 'לגניזה' && plainLines[1] === '' &&
    plainLines[2] === 'Genesis 1:1–5' && plainLines[4] === '1 ' + first && plainLines[5] === '1 English placeholder for Genesis 1:1.' &&
    plainLines[plainLines.length - 1] === 'From Sefaria: https://www.sefaria.org/Genesis.1.1-5', plainLines);
  await s.setModule('verses', { vowelColors: false });

  /* ---- print ---- */
  await vp.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  await vp.click('#print');
  t.check('Print opens the browser\'s print window once', (await vp.evaluate(() => window.__printed)) === 1);
  await s.emulatePrint(vp, true);
  const paperOnly = await until(vp, () => {
    const hidden = e => getComputedStyle(e).display === 'none';
    const p = document.getElementById('paper');
    return hidden(document.querySelector('.vside')) && hidden(document.querySelector('.vbar')) && hidden(document.querySelector('.top')) &&
      !hidden(document.querySelector('.vgeniza')) &&
      getComputedStyle(p).borderTopStyle === 'none' && p.getBoundingClientRect().left < 2 ? true : null;
  }, null, 4000).catch(() => false);
  t.check('on paper only the sheet is printed, edge to edge, the genizah note with it', paperOnly === true);
  await s.shot(vp, 'verses-print');
  await s.emulatePrint(vp, false);

  /* ---- dark ---- */
  await s.emulateScheme(vp, 'dark');
  const dark = await until(vp, () => {
    const bg = getComputedStyle(document.body).backgroundColor, paper = getComputedStyle(document.getElementById('paper')).backgroundColor;
    return bg !== 'rgb(253, 251, 246)' ? { bg, paper } : null;
  }, null, 4000).catch(() => null);
  t.check('dark: the page is dark, the paper stays white', !!dark && dark.paper === 'rgb(255, 255, 255)', dark);
  await s.shot(vp, 'verses-dark');
  await s.emulateScheme(vp, 'light');

  /* ---- what the Sefaria tab answers ---- */
  const reread = async (test, ms) => { await vp.click('#reload'); return shows(vp, test, ms); };
  await page.evaluate(() => window.fixture.setLanguage('hebrew'));
  st = await reread(x => x.picker && x.list.length === 5 && x.en.length === 0);
  t.check('Hebrew only on Sefaria: no translation to add', st.seq === 'hhhhh', st.seq);
  await s.setModule('verses', { layout: 'side' });
  st = await shows(vp, x => !x.table);
  t.check('and side by side falls back to verse by verse', !st.table && st.he.length === 5, st.table);
  await s.setModule('verses', { layout: 'verse' });
  await page.evaluate(() => window.fixture.setLanguage('bilingual'));
  st = await reread(x => x.en.length === 5);
  t.check('bilingual again: the translations are back', st.en.length === 5);
  await page.evaluate(() => window.fixture.setVowels('none'));
  st = await reread(x => x.he.length === 5 && !NIKUD.test(x.he.join('')));
  t.check('vowels off on Sefaria: the letters as the page shows them', !NIKUD.test(st.he.join('')) && !TROPE.test(st.he.join('')), st.he[0]);
  await s.setModule('verses', { translit: true });
  st = await shows(vp, x => x.he.length === 5);
  t.check('and no transliteration of letters with no vowels', st.tr.length === 0, st.tr);
  await s.setModule('verses', { translit: false });
  await page.evaluate(() => window.fixture.setVowels('all'));
  st = await reread(x => x.he.length === 5 && TROPE.test(x.he.join('')));
  t.check('vowels and trope back on Sefaria, back on the paper', NIKUD.test(st.he.join('')) && TROPE.test(st.he.join('')));
  /* A verse without God's name: as if Sefaria showed other words for Genesis 1:3. */
  const plainVerse = 'וַֽיְהִי־אֽוֹר׃';
  await page.evaluate(text => { document.querySelector('.segment[data-ref="Genesis 1:3"] p.segmentText > .contentSpan.he').textContent = text; }, plainVerse);
  await reread(x => x.he.length === 5 && x.he[2] === '3 ' + plainVerse);
  await vp.evaluate(() => { document.getElementById('from').value = '2'; document.getElementById('to').value = '2'; });
  await vp.click('#range');
  st = await shows(vp, x => x.he.length === 1 && !x.gnote);
  t.check('a verse without God\'s name: no genizah note, and nothing said of it', st.he[0] === '3 ' + plainVerse && !st.geniza && st.top === 'h1' && !st.gnote, st);
  await vp.click('#all');
  st = await shows(vp, x => x.he.length === 5 && !!x.geniza);
  t.check('with verses that hold it chosen again, the note is back', st.geniza === 'לגניזה' && st.top === 'vgeniza' && !!st.gnote, st.geniza);
  await page.evaluate(() => window.fixture.setVowels('all'));
  await page.evaluate(() => window.fixture.loadMore());
  st = await reread(x => x.list.length === 9);
  t.check('after more text loads: the new verses too, in the page\'s order, the choice kept', st.list.length === 9 && st.list.slice(0, 5).every(x => x.endsWith('+')) &&
    st.list[5] === 'Deuteronomy 6:4-', st.list);
  await vp.click('#all');
  await page.evaluate(() => { window.fixture.addPanel(); window.fixture.openSidebar(); });
  await until(page, () => document.querySelectorAll('.readerPanelBox:not(.sidebar) .readerPanel').length === 2 && !!document.querySelector('.connectionsPanel .segment'));
  st = await reread(x => x.texts === 2);
  t.check('two panels: a choice of text; the side column is left out', st.texts === 2 && !st.list.some(r => /Rashi/.test(r)), { texts: st.texts, list: st.list });
  await vp.evaluate(() => { const sel = document.getElementById('textSel'); sel.value = '1'; sel.dispatchEvent(new Event('change')); });
  st = await shows(vp, x => x.he.length > 0);
  t.check('the second text can be chosen', (await vp.evaluate(() => document.getElementById('textSel').value)) === '1' && st.list.length > 0, st.list.length);

  /* ---- a sheet ---- */
  const sheet = await s.page('sheets.html');
  await until(sheet, () => document.querySelectorAll('.sheetItem').length > 0);
  const sh = await fixtureTab(s, 'sheets.html');
  const vs = await s.extPage('src/ui/verses.html?tab=' + sh.id);
  st = await shows(vs, x => !!x.msg && !/…$/.test(x.msg));
  t.check('a source sheet: no reader verses, and it says so', !st.picker && /no verses/.test(st.msg), st.msg);
  await sheet.close();
  await vs.close();

  /* ---- the list on Sefaria's page ---- */
  await s.front(page);
  await page.evaluate(() => { window.fixture.log.length = 0; });
  await s.setModule('menu', { on: true, intro: false });
  let v = await until(page, () => { const h = document.querySelector('div[data-ses="menu"]'); return h && h.shadowRoot.querySelector('.logo:not([hidden])') ? true : null; });
  v = await view(page);
  const press = async key => {
    const r = await page.evaluate(k => {
      const el = document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="' + k + '"]');
      if (!el || !el.getClientRects().length) return null;
      el.scrollIntoView({ block: 'nearest' });
      const b = el.getBoundingClientRect();
      return [b.x + b.width / 2, b.y + b.height / 2];
    }, key);
    if (!r) throw new Error('no control to press: ' + key);
    await page.mouse.click(r[0], r[1]);
  };
  await page.mouse.click(v.logos[0].x + v.logos[0].w / 2, v.logos[0].y + v.logos[0].h / 2);
  await until(page, () => !!document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="tab.share"]'));
  await press('tab.share');
  await until(page, () => { const el = document.querySelector('div[data-ses="menu"]').shadowRoot.querySelector('[data-key="verses.open"]'); return el && el.getClientRects().length > 0; });
  const beforeList = await s.tabs();
  await press('verses.open');
  let fromList = null;
  for (let i = 0; i < 60 && !fromList; i++) {
    fromList = (await s.tabs()).find(x => !beforeList.some(y => y.id === x.id) && /src\/ui\/verses\.html\?tab=/.test(x.url));
    if (!fromList) await sleep(100);
  }
  t.check('"Choose verses…" in the list on Sefaria\'s page opens the page for that tab', !!fromList && fromList.url.endsWith('?tab=' + fx.id), fromList);
  if (fromList) await s.ext(id => new Promise(done => globalThis.chrome.tabs.remove(id, () => done(true))), fromList.id);
  const log = await page.evaluate(() => window.fixture.log.slice());
  t.check('Sefaria\'s page saw no click, key or copy of its own from any of it', log.length === 0, log);
  await s.setModule('menu', { on: false });

  /* ---- off without a reload ---- */
  await s.front(vp);
  await s.setModule('verses', { on: false });
  st = await reread(x => !x.picker && !!x.msg && !/…$/.test(x.msg));
  t.check('switched off: the page can no longer read the tab', !st.picker && /could not read/.test(st.msg), st.msg);
  t.check('and nothing of SES is left on Sefaria\'s page', (await leftovers(page)).length === 0, await leftovers(page));
}
