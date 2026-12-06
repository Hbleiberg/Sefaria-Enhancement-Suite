/* Vowel colors: the keys of a known verse, the three looks, both schemes, overrides, dark and
   paper palettes, and that the ranges follow Sefaria's re-renders. */
import { until, leftovers, sleep, coloredPixels } from './lib.mjs';

const KEYS = ['a', 'patah', 'hpatah', 'hkamatz', 'e', 'hsegol', 'tzere', 'i', 'o', 'vcholam', 'u', 'shuruk', 'sh'];
/* Genesis 1:1, letter by letter, as the Torah Trainer keys it. */
const GEN_1_1 = 'ב=sh ר=tzere ש=i ב=a ר=a א=hsegol ל=o ה=i א=tzere ה=patah ש=a מ=patah י=i ו=sh א=tzere ה=a א=a ר=e';

/* Everything SES has registered, read from the page's side. */
const state = page => page.evaluate(keys => {
  const out = { total: 0, stale: 0, names: [], verse: [], rule: '' };
  const first = document.querySelector('p.segmentText > .contentSpan.he, .sheetItem .he .sourceContentText');
  const inFirst = [];
  for (const k of keys) {
    const h = CSS.highlights.get('ses-nik-' + k);
    if (!h) continue;
    out.names.push(k);
    for (const r of h) {
      out.total++;
      if (!r.startContainer.isConnected || !r.endContainer.isConnected) out.stale++;
      if (first && first.contains(r.startContainer)) {
        const live = document.createRange();
        live.setStart(r.startContainer, r.startOffset);
        live.setEnd(r.endContainer, r.endOffset);
        inFirst.push({ key: k, text: live.toString(), range: live });
      }
    }
  }
  inFirst.sort((a, b) => a.range.compareBoundaryPoints(Range.START_TO_START, b.range));
  out.verse = inFirst.map(x => x.text[0] + '=' + x.key);
  const style = document.querySelector('style[data-ses="nikud"]');
  out.rule = style ? style.textContent : '';
  return out;
}, KEYS);

const verseBox = page => page.evaluate(() => {
  const r = document.querySelector('.basetext .segment').getBoundingClientRect();
  return { x: Math.max(0, Math.floor(r.x)), y: Math.max(0, Math.floor(r.y)), width: Math.floor(r.width), height: Math.floor(r.height) };
});
const settled = async page => { await sleep(250); let a = -1, b = (await state(page)).total; while (a !== b) { await sleep(200); a = b; b = (await state(page)).total; } };

export default async function nikud(s, t, { live }) {
  const page = await s.page('reader.html');
  await until(page, () => document.querySelectorAll('.segment').length >= 5);
  const before = await page.evaluate(() => document.documentElement.outerHTML);
  const box = await verseBox(page);
  const plain = await coloredPixels(page, box);
  t.check('starts with nothing registered and nothing colored', (await state(page)).names.length === 0 && plain === 0, { plain });

  /* On: the letter look. */
  await s.setModule('nikud', { on: true, look: 'letter', scheme: 'default', colors: {} });
  await until(page, () => !!CSS.highlights.get('ses-nik-a') && CSS.highlights.get('ses-nik-a').size > 0);
  await settled(page);
  let st = await state(page);
  t.check('thirteen highlights are registered', st.names.length === 13, st.names);
  t.check('Genesis 1:1 is keyed as the Torah Trainer keys it', st.verse.join(' ') === GEN_1_1, st.verse.join(' '));
  t.check('the rules carry the default light palette', /::highlight\(ses-nik-a\) \{ color: #0099bb; \}/.test(st.rule) && /ses-nik-sh\) \{ color: #8833bb; \}/.test(st.rule), st.rule.slice(0, 200));
  const letter = await coloredPixels(page, box);
  t.check('the colors are really painted', letter > 300, { letter });
  const initial = st.total;
  await s.shot(page, 'nikud-letter');

  /* The other looks change only the rules. */
  await s.setModule('nikud', { look: 'highlight' });
  await until(page, () => /background-color/.test(document.querySelector('style[data-ses="nikud"]').textContent));
  st = await state(page);
  const hl = await coloredPixels(page, box);
  t.check('highlight: a tinted background behind each vowel', /ses-nik-a\) \{ background-color: #0099bb50; \}/.test(st.rule) && hl > letter && st.total === initial, { hl, letter, total: st.total });
  await s.shot(page, 'nikud-highlight');

  await s.setModule('nikud', { look: 'underline' });
  await until(page, () => /text-decoration-line/.test(document.querySelector('style[data-ses="nikud"]').textContent));
  st = await state(page);
  const ul = await coloredPixels(page, box);
  t.check('underline: a colored line under each vowel', /ses-nik-a\) \{ text-decoration-line: underline; text-decoration-color: #0099bb;/.test(st.rule) && ul > 100, { ul });
  await s.shot(page, 'nikud-underline');

  /* The second scheme, an override, and a value that is not a color. */
  await s.setModule('nikud', { look: 'letter', scheme: 'classroom' });
  await until(page, () => /#d12a1f/.test(document.querySelector('style[data-ses="nikud"]').textContent));
  t.check('the second scheme: its own palette', /ses-nik-tzere\) \{ color: #c08a00; \}/.test((await state(page)).rule));
  await s.setModule('nikud', { colors: { a: '#123456', e: 'red; } body { display: none', nope: '#ffffff' } });
  await until(page, () => /#123456/.test(document.querySelector('style[data-ses="nikud"]').textContent));
  st = await state(page);
  t.check('an override replaces one color; anything that is not a color is dropped', /ses-nik-a\) \{ color: #123456; \}/.test(st.rule) && /ses-nik-e\) \{ color: #c08a00; \}/.test(st.rule) && !/display|nope|ffffff/.test(st.rule), st.rule.slice(0, 300));
  await s.setModule('nikud', { scheme: 'default', colors: {} });
  await until(page, () => /ses-nik-a\) \{ color: #0099bb/.test(document.querySelector('style[data-ses="nikud"]').textContent));

  /* Sefaria re-renders: vowels off and back on, more text, a second panel, the sidebar,
     Hebrew only. The ranges follow, and none is left pointing at text that is gone. */
  await page.evaluate(() => window.fixture.setVowels('none'));
  await until(page, k => k.every(x => CSS.highlights.get('ses-nik-' + x).size === 0), KEYS);
  t.check('vowels switched off in the reader: nothing is colored', (await coloredPixels(page, box)) === 0);
  await page.evaluate(() => window.fixture.setVowels('all'));
  await settled(page);
  st = await state(page);
  t.check('vowels back on: the same letters are colored again', st.total === initial && st.stale === 0 && st.verse.join(' ') === GEN_1_1, { total: st.total, initial, stale: st.stale });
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
  await until(page, () => /ses-nik-a\) \{ color: #33ccee/.test(document.querySelector('style[data-ses="nikud"]').textContent));
  st = await state(page);
  const print = st.rule.slice(st.rule.indexOf('@media print'));
  t.check('on a dark page the dark palette is used, and paper keeps the light one', /@media screen \{\n::highlight\(ses-nik-a\) \{ color: #33ccee; \}/.test(st.rule) && /ses-nik-a\) \{ color: #0099bb; \}/.test(print), st.rule.slice(0, 120));
  await until(page, () => getComputedStyle(document.documentElement).getPropertyValue('--ses-dark-css').trim() === '1');
  await s.shot(page, 'nikud-dark');
  await s.setModule('dark', { on: false });
  await until(page, () => /ses-nik-a\) \{ color: #0099bb/.test(document.querySelector('style[data-ses="nikud"]').textContent));

  /* With another font. */
  await s.setModule('fonts', { on: true, font: 'keter-aram-tsova' });
  await until(page, () => [...document.fonts].some(f => /SES keter/.test(f.family) && f.status === 'loaded') && !!document.querySelector('style[data-ses="fonts"]'));
  await sleep(300);
  st = await state(page);
  t.check('colors and a chosen font work together', st.stale === 0 && st.verse.join(' ') === GEN_1_1 && (await coloredPixels(page, await verseBox(page))) > 300);
  await s.shot(page, 'nikud-with-font');
  await s.setModule('fonts', { on: false });
  await until(page, () => !document.querySelector('style[data-ses="fonts"]'));

  /* A sheet. */
  const sheet = await s.page('sheets.html');
  await until(sheet, () => !!CSS.highlights.get('ses-nik-a'));
  await settled(sheet);
  const sh = await state(sheet);
  const editable = await sheet.evaluate(keys => {
    const ed = document.querySelector('[contenteditable]');
    let n = 0;
    for (const k of keys) for (const r of CSS.highlights.get('ses-nik-' + k)) if (ed && ed.contains(r.startContainer)) n++;
    return n;
  }, KEYS);
  t.check('a sheet is colored, and a block being edited is left alone', sh.total > 10 && sh.stale === 0 && editable === 0, { total: sh.total, editable });
  await s.shot(sheet, 'nikud-sheet');
  await sheet.close();

  /* The popup: Off and the three looks. */
  const popup = await s.extPage('src/ui/popup.html');
  await until(popup, () => !!document.querySelector('[data-key="quick.nikud:letter"]'));
  const labels = await popup.evaluate(() => [...document.querySelectorAll('[data-key^="quick.nikud"]')].map(i => i.closest('label').textContent.trim()));
  t.check('the popup offers Off, Letter, Highlight and Underline', labels.length === 4 && labels.every(Boolean), labels);
  await popup.click('[data-key="quick.nikud:highlight"]');
  await until(page, () => /background-color/.test(document.querySelector('style[data-ses="nikud"]').textContent));
  t.check('choosing a look in the popup changes the open page', true);
  await popup.close();

  /* The options page: thirteen named color inputs, a change, the scheme switch, the reset. */
  const opt = await s.optionsPage();
  await until(opt, () => document.querySelectorAll('[data-mod="nikud"] input[type=color]').length === 13);
  const o = await opt.evaluate(() => {
    const card = document.querySelector('[data-mod="nikud"]');
    const inputs = [...card.querySelectorAll('input[type=color]')];
    return {
      named: inputs.every(i => (i.getAttribute('aria-label') || '').length > 5),
      first: inputs[0].value,
      order: inputs.map(i => i.getAttribute('data-key').split(':')[1]).join(','),
      sample: card.querySelectorAll('.nsample span').length,
      resetOff: card.querySelector('[data-key="nikud.reset"]').getAttribute('aria-disabled')
    };
  });
  t.check('the options page has a named color control for each of the thirteen vowels', o.named && o.first === '#0099bb' && o.order.startsWith('a,patah,hpatah,hkamatz,e,'), o);
  t.check('the sample line is colored, and Reset waits until something was changed', o.sample > 20 && o.resetOff === 'true', o);
  await s.shot(opt, 'nikud-options');
  await opt.evaluate(() => {
    const i = document.querySelector('[data-key="opt.nikud.color:i"]');
    i.value = '#ff00aa';
    i.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await until(page, () => /#ff00aa/.test(document.querySelector('style[data-ses="nikud"]').textContent));
  t.check('a color chosen in the options page reaches the open page', true);
  await until(opt, () => document.querySelector('[data-key="nikud.reset"]').getAttribute('aria-disabled') !== 'true');
  await opt.click('[data-key="nikud.reset"]');
  await until(opt, () => !!document.querySelector('[data-key="nikud.reset.yes"]'));
  const asked = await s.ext(() => globalThis.SES.settings.load().then(x => x.nikud.colors.i));
  t.check('Reset asks first and has changed nothing yet', asked === '#ff00aa' && await opt.evaluate(() => document.activeElement.getAttribute('data-key') === 'nikud.reset.yes'), asked);
  await opt.click('[data-key="nikud.reset.yes"]');
  await until(page, () => !/#ff00aa/.test(document.querySelector('style[data-ses="nikud"]').textContent));
  t.check('confirming puts the colors back', (await s.ext(() => globalThis.SES.settings.load().then(x => Object.keys(x.nikud.colors).length))) === 0);
  await s.setModule('nikud', { colors: { u: '#00ff00' } });
  await until(opt, () => document.querySelector('[data-key="opt.nikud.color:u"]').value === '#00ff00');
  await opt.click('[data-key="opt.nikud.scheme:classroom"]');
  await until(page, () => /#d12a1f/.test(document.querySelector('style[data-ses="nikud"]').textContent));
  const sw = await s.ext(() => globalThis.SES.settings.load().then(x => ({ scheme: x.nikud.scheme, n: Object.keys(x.nikud.colors).length })));
  const order = await opt.evaluate(() => [...document.querySelectorAll('[data-mod="nikud"] input[type=color]')].map(i => i.getAttribute('data-key').split(':')[1]).join(','));
  t.check('changing the scheme shows its own palette and order', sw.scheme === 'classroom' && sw.n === 0 && order.startsWith('a,patah,hpatah,hkamatz,tzere,e,'), { sw, order });

  /* Off, without a reload: nothing left. */
  await s.setModule('nikud', { on: false });
  await until(page, () => !CSS.highlights.get('ses-nik-a') && !document.querySelector('style[data-ses="nikud"]'));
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
    await s.setModule('nikud', { on: true, look: 'letter', scheme: 'default', colors: {} });
    for (const [name, url, min] of [['reader', 'https://www.sefaria.org/Genesis.1?lang=bi', 400], ['sheet', 'https://voices.sefaria.org/sheets/333332', 20]]) {
      const lp = await s.livePage(url);
      await until(lp, () => !!document.querySelector('p.segmentText > .contentSpan.he, .sheetItem .he .sourceContentText') && !!CSS.highlights.get('ses-nik-a'), null, 45000);
      await sleep(3000);
      await settled(lp);
      const ls = await state(lp);
      t.check(`live ${name}: vowels are colored and no range is stale`, ls.total >= min && ls.stale === 0, { total: ls.total, stale: ls.stale, verse: ls.verse.slice(0, 18).join(' ') });
      if (name === 'reader') t.check('live reader: Genesis 1:1 is keyed as in the Trainer', ls.verse.join(' ') === GEN_1_1, ls.verse.join(' '));
      await s.shot(lp, 'nikud-live-' + name);
      await lp.close();
    }
    await s.setModule('nikud', { on: false });
  }
}
