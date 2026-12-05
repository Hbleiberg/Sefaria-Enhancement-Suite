#!/usr/bin/env node
/* Developer tool: render the PNG icons from the two SVG sources.
     icons/ses-icon.svg        → icon-48.png, icon-128.png
     icons/ses-icon-small.svg  → icon-16.png, icon-32.png   (the same mark without the fine lines)
   The committed PNGs are the maintainer's own renders; run this only after an SVG changes.
   Needs Playwright (docs/testing.md). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let mod;
try { mod = await import('playwright'); }
catch { mod = await import(pathToFileURL('/opt/node22/lib/node_modules/playwright/index.js').href); }
const { chromium } = mod.default || mod;

const SIZES = { 16: 'ses-icon-small.svg', 32: 'ses-icon-small.svg', 48: 'ses-icon.svg', 128: 'ses-icon.svg' };
const browser = await chromium.launch();
for (const [size, file] of Object.entries(SIZES)) {
  const svg = fs.readFileSync(path.join(ROOT, 'icons', file), 'utf8');
  const page = await browser.newPage({ viewport: { width: Number(size), height: Number(size) } });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: path.join(ROOT, 'icons', `icon-${size}.png`), omitBackground: true });
  await page.close();
  console.log(`icons/icon-${size}.png`);
}
await browser.close();
