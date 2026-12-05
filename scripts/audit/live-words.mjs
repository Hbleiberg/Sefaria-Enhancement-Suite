/* Counts the Hebrew words of live Sefaria pages the way the chant module counts them, and
   compares with the counts the timing table was built on (scripts/chant-sources/words.json).
   Where they differ, that verse is lit as a whole on the page: this shows how often.
   A developer tool; needs the network and Playwright (as the end-to-end tests do).

     node scripts/audit/live-words.mjs                 the standard chapters
     node scripts/audit/live-words.mjs Genesis.30 Numbers.10                                  */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch (e) { playwright = require('/opt/node22/lib/node_modules/playwright'); }

/* Chapters that hold every kind of inline markup the text has: paragraph marks, written and
   read forms (one of them two words read for one written), dotted words, large and small
   letters, the songs' layout, the inverted nuns, a footnote, a paseq. */
const STANDARD = ['Genesis.1', 'Genesis.30', 'Genesis.33', 'Exodus.15', 'Exodus.32', 'Leviticus.11', 'Numbers.10', 'Numbers.25', 'Deuteronomy.28', 'Deuteronomy.32', 'Deuteronomy.34'];
const SCRIPTS = ['src/core/ns.js', 'src/lib/hebrew.js', 'src/sefaria/text-walk.js', 'src/sefaria/spoken.js'];

const words = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/chant-sources/words.json'), 'utf8'));
const chapters = process.argv.slice(2).length ? process.argv.slice(2) : STANDARD;
const browser = await playwright.chromium.launch();
let bad = 0, seen = 0;
for (const name of chapters) {
  const [book, c] = name.split('.');
  const page = await browser.newPage({ viewport: { width: 1280, height: 4000 } });
  await page.goto('https://www.sefaria.org/' + name + '?lang=he', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForSelector('.segment[data-ref="' + book + ' ' + c + ':1"] p.segmentText > .contentSpan.he', { timeout: 90000 });
  await page.waitForTimeout(1500);
  for (const f of SCRIPTS) await page.addScriptTag({ content: fs.readFileSync(path.join(ROOT, f), 'utf8') });
  const counts = await page.evaluate(prefix => {
    const out = {};
    for (const seg of document.querySelectorAll('.readerPanel .textColumn .segment[data-ref^="' + prefix + '"]')) {
      const el = seg.querySelector('p.segmentText > .contentSpan.he');
      if (el) out[seg.getAttribute('data-ref').slice(prefix.length)] = { n: SES.hebrew.wordSpans(SES.spokenPieces(el).text).length, text: SES.spoken(el) };
    }
    return out;
  }, book + ' ' + c + ':');
  const expect = words[book][Number(c) - 1];
  const diff = [];
  for (let v = 1; v <= expect.length; v++) {
    const got = counts[v];
    if (!got) continue;
    seen++;
    if (got.n !== expect[v - 1]) { bad++; diff.push(v + ' (page ' + got.n + ', table ' + expect[v - 1] + '): ' + got.text); }
  }
  console.log(name + ': ' + Object.keys(counts).length + ' of ' + expect.length + ' verses on the page, ' + diff.length + ' differ');
  for (const d of diff) console.log('  ' + d);
  await page.close();
}
await browser.close();
console.log(seen + ' verses compared, ' + bad + ' differ');
process.exit(bad ? 1 : 0);
