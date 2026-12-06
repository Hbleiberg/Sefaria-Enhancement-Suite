/* The store listing drafts, the privacy text and the README carry what the rules require. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = rel => fs.readFileSync(new URL('../../' + rel, import.meta.url), 'utf8');
const UNOFFICIAL = 'Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by, or produced by Sefaria.';
const oneLine = s => s.replace(/\*\*/g, '').replace(/\s+/g, ' ');
/* The fenced block that follows a heading line. */
const block = (text, after) => {
  const at = text.indexOf(after);
  assert.ok(at !== -1, 'missing: ' + after);
  const open = text.indexOf('```\n', at) + 4;
  return text.slice(open, text.indexOf('\n```', open));
};

test('all three listings, the README, the privacy text and the options page carry the unofficial line', () => {
  for (const f of ['store/chrome.md', 'store/edge.md', 'store/firefox.md', 'README.md', 'PRIVACY.md']) {
    assert.ok(oneLine(read(f)).includes(UNOFFICIAL), f);
  }
  assert.equal(JSON.parse(read('_locales/en/messages.json')).uiUnofficial.message, UNOFFICIAL);
  assert.match(read('src/ui/options.html'), /data-i18n="uiUnofficial"/);
});

test('the listing for Microsoft\'s store names no other browser', () => {
  assert.deepEqual(read('store/edge.md').match(/chrom\w*|firefox|mozilla|safari|opera|brave|vivaldi/gi) || [], []);
});

test('each description fits its store, and says what the package does', () => {
  const limits = { 'store/chrome.md': [1, 16000], 'store/edge.md': [250, 10000], 'store/firefox.md': [1, 15000] };
  for (const [f, [min, max]] of Object.entries(limits)) {
    const text = read(f);
    for (const heading of f === 'store/edge.md' ? ['**Description:**'] : ['**Description (English):**', '**Description (Hebrew):**']) {
      const d = block(text, heading);
      assert.ok(d.length >= min && d.length <= max, f + ' ' + heading + ' is ' + d.length + ' characters');
    }
    const en = block(text, f === 'store/edge.md' ? '**Description:**' : '**Description (English):**');
    for (const word of ['Dark mode', 'Hebrew font', 'Vowel colors', 'Transliteration', 'Nothing is collected', 'IvritSuite', UNOFFICIAL]) {
      assert.ok(en.includes(word), f + ' lacks "' + word + '"');
    }
  }
});

test('the short descriptions are within the stores\' limits', () => {
  for (const loc of ['en', 'he']) {
    const m = JSON.parse(read('_locales/' + loc + '/messages.json'));
    assert.ok(m.extDescription.message.length <= 132, loc);
    assert.ok(m.extName.message.length <= 45, loc);
  }
  const summary = /\*\*Summary\*\* \(250 characters at most\):\n(.+)\n/.exec(read('store/firefox.md'));
  assert.ok(summary && summary[1].length <= 250);
});

test('the listings state the permissions the manifest asks for, and no others', () => {
  const base = JSON.parse(read('manifest/base.json'));
  assert.deepEqual(base.permissions.slice().sort(), ['scripting', 'storage']);
  assert.deepEqual(base.host_permissions, ['https://www.sefaria.org/*', 'https://www.sefaria.org.il/*', 'https://voices.sefaria.org/*']);
  assert.equal(base.web_accessible_resources, undefined);
  for (const f of ['store/chrome.md', 'store/edge.md', 'store/firefox.md', 'PRIVACY.md']) {
    const text = read(f);
    for (const word of ['storage', 'scripting', 'www.sefaria.org', 'www.sefaria.org.il', 'voices.sefaria.org']) assert.ok(text.includes(word), f + ' lacks ' + word);
  }
  const ff = JSON.parse(read('manifest/firefox.json'));
  assert.deepEqual(ff.browser_specific_settings.gecko.data_collection_permissions, { required: ['none'] });
});

test('nothing in the shipped code makes a network request of its own', () => {
  /* The only fetches are the background reading a file out of the package: a font, a timing
     table for chant-along, or the popup's stylesheet for the settings button's list. (Chant-along's recordings are played by an Audio object,
     after a press; test/unit/chant.test.mjs holds that to one place and one host.) */
  const hits = [];
  const walk = dir => {
    for (const e of fs.readdirSync(new URL('../../' + dir + '/', import.meta.url), { withFileTypes: true })) {
      const rel = dir + '/' + e.name;
      if (e.isDirectory()) { if (rel !== 'src/vendor') walk(rel); continue; }
      if (!/\.js$/.test(e.name)) continue;
      const src = read(rel).replace(/\/\*[\s\S]*?\*\//g, '');
      if (/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|\bimport\s*\(/.test(src)) hits.push(rel);
    }
  };
  walk('src');
  assert.deepEqual(hits.sort(), ['src/modules/chant/background.js', 'src/modules/fonts/background.js', 'src/modules/menu/background.js']);
  const chant = read('src/modules/chant/background.js');
  assert.equal((chant.match(/\bfetch\s*\(/g) || []).length, 1);
  assert.match(chant, /g\.fetch\(chrome\.runtime\.getURL\(rel\)\)/);
  assert.match(chant, /var DIR = 'data\/pockettorah\/';/);
  assert.match(read('src/modules/fonts/background.js'), /fetch\(chrome\.runtime\.getURL\('fonts\/' \+ font\.file\)\)/);
  const menu = read('src/modules/menu/background.js');
  assert.equal((menu.match(/\bfetch\s*\(/g) || []).length, 1);
  assert.match(menu, /g\.fetch\(chrome\.runtime\.getURL\('src\/ui\/ui\.css'\)\)/);
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/.test(read('src/vendor/hebrew-transliteration.js')));
});
