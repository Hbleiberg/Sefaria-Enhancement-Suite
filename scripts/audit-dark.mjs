#!/usr/bin/env node
/* Developer tool for the dark module. It opens real Sefaria pages in Chromium with
   src/modules/dark/dark.css applied, and prints what still looks wrong:

     - surfaces whose background is still light
     - text whose contrast against its background is too low
     - images that are still dark-on-dark (listed by address, to judge by eye)

   grouped by element signature, most frequent first. It prints and takes screenshots
   (test/e2e/out/audit-*.png); it changes no file. Nothing here ships in the packages.

     node scripts/audit-dark.mjs                 the standard list of pages
     node scripts/audit-dark.mjs <url> [...]     only these
     node scripts/audit-dark.mjs --light         the same measurements without the stylesheet

   Needs Playwright (docs/testing.md) and network access. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { measure } from '../test/e2e/measure.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'test', 'e2e', 'out');
const PAGES = [
  'https://www.sefaria.org/Genesis.1?lang=bi',
  'https://www.sefaria.org/Genesis.1.1?lang=bi&with=all&lang2=en',
  'https://www.sefaria.org/Berakhot.2a?lang=he',
  'https://www.sefaria.org/Genesis',
  'https://www.sefaria.org/texts',
  'https://www.sefaria.org/texts/Tanakh',
  'https://www.sefaria.org/topics',
  'https://www.sefaria.org/topics/shabbat',
  'https://www.sefaria.org/search?q=shalom',
  'https://www.sefaria.org/calendars',
  'https://www.sefaria.org/about',
  'https://www.sefaria.org/login',
  'https://voices.sefaria.org/',
  'https://voices.sefaria.org/sheets/251990'
];

const args = process.argv.slice(2);
const light = args.includes('--light');
const urls = args.filter(a => !a.startsWith('--'));
const targets = urls.length ? urls : PAGES;

let mod;
try { mod = await import('playwright'); }
catch { mod = await import(pathToFileURL('/opt/node22/lib/node_modules/playwright/index.js').href); }
const { chromium } = mod.default || mod;
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const css = fs.readFileSync(path.join(ROOT, 'src', 'modules', 'dark', 'dark.css'), 'utf8');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ proxy: proxy ? { server: proxy } : undefined });
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, colorScheme: 'dark' });
for (const url of targets) {
  const page = await ctx.newPage();
  const slug = url.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-').slice(0, 60);
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    if (!light) {
      await page.evaluate(() => document.documentElement.setAttribute('data-ses-dark', ''));
      await page.addStyleTag({ content: css });
    }
    await page.waitForTimeout(6000);
    const r = await page.evaluate(measure);
    /* Measured with Sefaria's pop-ups in place; photographed without them. */
    await page.addStyleTag({ content: '#interruptingMessageBox, .cookiesNotification, #bannerMessage { display: none !important; }' });
    await page.screenshot({ path: path.join(OUT, `audit-${slug}${light ? '-light' : ''}.png`) });
    console.log(`\n=== ${url}`);
    console.log('light surfaces:\n' + (r.lightBg.join('\n') || '   none'));
    console.log('low-contrast text:\n' + (r.lowText.join('\n') || '   none'));
    console.log('svg images:\n' + (r.images.join('\n') || '   none'));
  } catch (e) {
    console.log(`\n=== ${url}\n  could not be measured: ${String(e).slice(0, 200)}`);
  }
  await page.close();
}
await browser.close();
