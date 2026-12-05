#!/usr/bin/env node
/* Dev tool: render icons/icon.svg to icons/icon-{16,32,48,128}.png with headless Chromium.
   Run it only when the SVG changes; the PNGs are committed. Needs Playwright and a Frank Ruhl
   Libre file (fonts/FrankRuhlLibre-Regular.ttf) for the letter.

     node scripts/make-icons.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium;
try { ({ chromium } = await import('playwright')); }
catch { ({ chromium } = (await import('/opt/node22/lib/node_modules/playwright/index.js')).default); }

const svg = fs.readFileSync(path.join(ROOT, 'icons/icon.svg'), 'utf8');
const font = pathToFileURL(path.join(ROOT, 'fonts/FrankRuhlLibre-Regular.ttf')).href;
const browser = await chromium.launch();
for (const size of [16, 32, 48, 128]) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<!DOCTYPE html><style>
    @font-face{font-family:'Frank Ruhl Libre';src:url('${font}');font-weight:100 900}
    html,body{margin:0;background:transparent} svg{display:block;width:${size}px;height:${size}px}
  </style>${svg}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(ROOT, `icons/icon-${size}.png`), omitBackground: true });
  await page.close();
}
await browser.close();
console.log('wrote icons/icon-16.png, icon-32.png, icon-48.png, icon-128.png');
