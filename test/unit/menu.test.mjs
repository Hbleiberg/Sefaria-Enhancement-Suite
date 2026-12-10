/* The settings button: its logo is the icon file's, it is the one module that starts on, its
   code keeps the promises it makes about Sefaria's page, and the texts say it is there. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../../src/core/ns.js';
import '../../src/lib/logo.js';
import '../../src/core/defs.js';

const SES = globalThis.SES;
const read = rel => fs.readFileSync(new URL('../../' + rel, import.meta.url), 'utf8');
const oneLine = s => s.replace(/\*\*/g, '').replace(/\s+/g, ' ');

test('the logo drawn in the page has the shapes of the icon file', () => {
  const file = read('icons/ses-icon-small.svg');
  assert.equal(/<svg[^>]*\sviewBox="([^"]+)"/.exec(file)[1], SES.logo.VIEW);
  const shapes = [...file.matchAll(/<(rect|path|circle|ellipse|line|polygon|polyline|g|text|use|image)\b([^>]*)>/g)].map(m => {
    const attrs = {};
    for (const a of m[2].matchAll(/([\w:-]+)="([^"]*)"/g)) attrs[a[1]] = a[2];
    return [m[1], attrs];
  });
  assert.deepEqual(shapes, SES.logo.SHAPES);
});

test('the logo is built from elements and attributes, and is hidden from a screen reader', () => {
  const made = [];
  const node = tag => ({ tag, attrs: {}, kids: [], setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.kids.push(c); } });
  const svg = SES.logo.svg({ createElementNS(ns, tag) { made.push(ns); return node(tag); } });
  assert.equal(svg.tag, 'svg');
  assert.equal(svg.attrs['aria-hidden'], 'true');
  assert.deepEqual(svg.kids.map(k => [k.tag, k.attrs]), SES.logo.SHAPES);
  assert.ok(made.every(ns => ns === 'http://www.w3.org/2000/svg'));
});

test('the settings button is the only module that starts on', async () => {
  /* Read from each declaration's source: some declarations need more than this test loads. */
  const ids = fs.readdirSync(new URL('../../src/modules/', import.meta.url));
  const on = ids.filter(id => {
    const m = /defaultOn:\s*(true|false)/.exec(read('src/modules/' + id + '/def.js'));
    assert.ok(m, id + ' does not say whether it starts on');
    return m[1] === 'true';
  });
  assert.deepEqual(on, ['menu']);
  await import('../../src/modules/menu/def.js');
  const menu = SES.defs.byId.menu;
  assert.equal(menu.defaultOn, true);
  assert.deepEqual(menu.options, { intro: { type: 'bool', default: true } });
  assert.deepEqual(menu.requires, []);
});

test('every module names the tab it is listed under, and the settings button is under More', async () => {
  globalThis.document = globalThis.document || {};
  const stub = { i18n: { t: k => k }, caps: { has: () => true, hasAll: () => true } };
  for (const k of Object.keys(stub)) SES[k] = SES[k] || stub[k];
  SES.ui = SES.ui || {};
  await import('../../src/ui/quick-panel.js');
  assert.deepEqual(SES.quickPanel.SECTIONS, ['look', 'read', 'listen', 'share', 'more']);
  const ids = fs.readdirSync(new URL('../../src/modules/', import.meta.url));
  const where = {};
  for (const id of ids) {
    const m = /\n\s*section:\s*'([a-z]+)'/.exec(read('src/modules/' + id + '/def.js'));
    assert.ok(m, id + ' names no section');
    assert.ok(SES.quickPanel.SECTIONS.includes(m[1]), id + ' names an unknown section: ' + m[1]);
    where[id] = m[1];
  }
  assert.deepEqual(where, { chant: 'listen', dark: 'look', fonts: 'look', menu: 'more', nikud: 'read', translit: 'read', trope: 'read', verses: 'share' });
  /* Each tab has a name in both languages, and words for its dot. */
  for (const lang of ['en', 'he']) {
    const msgs = JSON.parse(read('_locales/' + lang + '/messages.json'));
    for (const key of ['uiTabs', 'uiTabLook', 'uiTabRead', 'uiTabListen', 'uiTabShare', 'uiTabMore', 'uiTabOn']) assert.ok(msgs[key] && msgs[key].message, lang + ' ' + key);
    assert.match(msgs.uiTabOn.message, /\$NAME\$/);
  }
});

test('the settings button never stops, cancels or captures an event of the page', () => {
  const drawn = ['src/modules/menu/module.js', 'src/sefaria/bars.js', 'src/ui/quick-panel.js', 'src/lib/logo.js',
    'src/ui/ui-common.js', 'src/ui/backup.js', 'src/modules/fonts/options.js', 'src/modules/nikud/options.js', 'src/modules/trope/options.js', 'src/modules/chant/options.js'];
  for (const f of drawn) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/preventDefault|stopPropagation|stopImmediatePropagation|returnValue/.test(src), f);
    assert.ok(!/capture\s*:|addEventListener\([^)]*,\s*true\s*\)/.test(src), f);
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(src), f);
    assert.ok(!/localStorage|sessionStorage|document\.cookie/.test(src), f);
  }
  const mod = read('src/modules/menu/module.js');
  /* Every listener on the page is passive, and every press the buttons act on is a real one. */
  assert.match(mod, /target\.addEventListener\(type, wrapped, \{ passive: true \}\)/);
  assert.equal((mod.match(/addEventListener\('click'/g) || []).length, (mod.match(/isTrusted/g) || []).length);
  /* The bar is measured, never changed: bars.js writes to nothing. */
  const bars = read('src/sefaria/bars.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/setAttribute|classList|\.style\b|appendChild|\.remove\(|\.before\(|\.after\(|MutationObserver/.test(bars));
});

test('the settings code that loads on Sefaria\'s page listens only through the trusted gate and does nothing at load', () => {
  const content = JSON.parse(read('manifest/base.json')).content_scripts[0].js;
  const popup = read('src/ui/popup.html');
  for (const f of ['src/ui/backup.js', 'src/modules/fonts/options.js', 'src/modules/nikud/options.js', 'src/modules/trope/options.js', 'src/modules/chant/options.js']) {
    assert.ok(content.includes(f), f + ' is not in the content list');
    assert.ok(popup.includes(f.replace('src/ui/', '').replace('src/modules/', '../modules/')), f + ' is not in popup.html');
    assert.ok(content.indexOf(f) > content.indexOf('src/ui/ui-common.js') && content.indexOf(f) < content.indexOf('src/ui/quick-panel.js'), f + ' is out of order');
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    /* Every listener goes through SES.ui.on, which ignores an event a script made. */
    assert.ok(!/addEventListener\(/.test(src), f + ' adds a listener of its own');
    /* Nothing of the page or the package is touched when the file loads. */
    assert.ok(!/DOMContentLoaded/.test(src), f);
  }
  /* Transliteration's options code only draws a sample: it stays on the options page. */
  assert.ok(!content.includes('src/modules/translit/options.js'));
  assert.ok(!popup.includes('translit/options.js'));
  /* In the page a font sample would need a packaged URL or document.fonts: both stay behind `full`. */
  const fonts = read('src/modules/fonts/options.js');
  assert.ok(fonts.indexOf('if (!env.full) {') !== -1 && fonts.indexOf('if (!env.full) {') < fonts.indexOf('sampleFamily(f.id'));
  /* The shared helpers have the one listener, behind the gate, and never click an element of a page. */
  const common = read('src/ui/ui-common.js');
  assert.equal((common.match(/addEventListener\(/g) || []).length, 1);
  assert.match(common, /if \(strict && !e\.isTrusted\) return;/);
});

test('the texts name the five tabs', () => {
  for (const f of ['store/chrome.md', 'store/edge.md', 'store/firefox.md']) {
    const text = oneLine(read(f));
    assert.ok(/five tabs: Look \(dark mode, Hebrew font\), Read \(vowel colors, trope colors, transliteration\), Listen \(chant-along\), Share \(copy or print verses\) and More/.test(text), f);
    assert.ok(!/Five tools are listed|showing the five tools|"All options" in the popup opens/.test(text), f);
    assert.ok(/a toolbar popup can close when a file or color window opens/.test(text), f);
  }
  assert.ok(/five tabs, Look, Read, Listen, Share and More/.test(oneLine(read('README.md'))));
  assert.ok(/No test opens a real file window or a real color window/.test(oneLine(read('docs/release.md'))));
});

test('the package still exposes nothing to the page', () => {
  for (const f of ['manifest/base.json', 'manifest/chrome.json', 'manifest/edge.json', 'manifest/firefox.json']) {
    assert.equal(JSON.parse(read(f)).web_accessible_resources, undefined, f);
  }
});

test('the README and all three listings say the button is there and can be switched off', () => {
  const EN = 'The tools can also be switched from a small button beside Sefaria\'s text settings';
  for (const f of ['store/chrome.md', 'store/edge.md', 'store/firefox.md', 'README.md']) {
    const text = oneLine(read(f));
    assert.ok(text.includes(EN), f);
    assert.ok(/that button can itself be switched off/.test(text), f);
  }
  for (const f of ['store/chrome.md', 'store/firefox.md']) {
    assert.ok(read(f).includes('אפשר להפעיל את הכלים גם מכפתור קטן ליד הגדרות הטקסט של ספריא, וגם את הכפתור הזה אפשר לכבות.'), f);
  }
  /* The reviewer is not told the page is untouched on install: the button is on it. */
  for (const f of ['store/chrome.md', 'store/edge.md', 'store/firefox.md']) {
    assert.ok(!/just installed the page is unchanged/.test(read(f)), f);
    assert.ok(read(f).includes('"Settings button"'), f);
  }
  const en = JSON.parse(read('_locales/en/messages.json'));
  assert.equal(en.modMenuName.message, 'Settings button');
  /* The product name is typed in one place: the button's name and the note take it as a value. */
  for (const key of ['menuButton', 'menuIntro']) {
    assert.ok(!en[key].message.includes(en.extName.message), key);
    assert.match(en[key].message, /\$NAME\$/);
  }
});
