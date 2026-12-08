/* One harness for both engines. Chromium is driven by Playwright (persistent context with the
   unpacked package), Firefox by puppeteer-core over WebDriver BiDi. Both give the tests the same
   small surface:

     const s = await open('chromium' | 'firefox');
     const page = await s.page('reader.html');        // a fixture, served as https://www.sefaria.org/…
     const live = await s.livePage('https://www.sefaria.org/Genesis.1');
     await s.ext(fn, arg);                            // run fn in the extension's options page
     await s.setModule('dark', { on: true });         // through chrome.storage.sync, as the UI does
     await s.close();

   Fixtures are answered from test/fixtures by request interception, so the extension sees a
   real Sefaria origin and the shipped manifest is the one under test. How to run: docs/testing.md. */
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const FIXTURES = path.join(ROOT, 'test', 'fixtures');
export const OUT = path.join(ROOT, 'test', 'e2e', 'out');
export const FIXTURE_ORIGINS = { reader: 'https://www.sefaria.org', sheets: 'https://voices.sefaria.org' };
const FIXTURE_PATH = '/ses-fixture/';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const GECKO_ID = 'ses@ivritsuite.com';
const GECKO_UUID = '5e5e5e5e-0000-4000-8000-00000000e2e0';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

function fixtureBody(url) {
  const u = new URL(url);
  if (!u.pathname.startsWith(FIXTURE_PATH)) return null;
  const file = path.join(FIXTURES, path.basename(u.pathname));
  if (!fs.existsSync(file)) return { status: 404, contentType: 'text/plain', body: 'no such fixture' };
  return { status: 200, contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) };
}

/* Stand-ins for hosts other than Sefaria's (the audio host): a test registers one, and both
   engines answer matching requests from it instead of the network. answer({ url, method,
   headers }) returns { status, headers, contentType, body }. */
const standIns = [];
export function standIn(match, answer) {
  const entry = { match, answer };
  standIns.push(entry);
  return () => { const i = standIns.indexOf(entry); if (i !== -1) standIns.splice(i, 1); };
}
function standInFor(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  return standIns.find(s => s.match(u)) || null;
}
function standInBody(url, method, headers) {
  const s = standInFor(url);
  if (!s) return null;
  const lower = {};
  for (const k of Object.keys(headers || {})) lower[k.toLowerCase()] = headers[k];
  return s.answer({ url, method, headers: lower });
}

export function fixtureUrl(name) {
  const origin = name.startsWith('sheets') ? FIXTURE_ORIGINS.sheets : FIXTURE_ORIGINS.reader;
  return origin + FIXTURE_PATH + name;
}

async function importFirst(candidates) {
  for (const c of candidates) {
    try { return await import(c); } catch { /* try the next */ }
  }
  throw new Error('could not load any of: ' + candidates.join(', '));
}

const proxy = process.env.HTTPS_PROXY || process.env.https_proxy || '';

async function openChromium(opts) {
  const mod = await importFirst(['playwright', pathToFileURL('/opt/node22/lib/node_modules/playwright/index.js').href]);
  const { chromium } = mod.default || mod;
  const dir = path.join(ROOT, 'dist', opts.dist || '', opts.package || 'chrome');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ses-chromium-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    viewport: opts.viewport || { width: 1280, height: 800 },
    deviceScaleFactor: opts.scale || 1,
    colorScheme: opts.colorScheme || 'light',
    proxy: opts.live && proxy ? { server: proxy } : undefined,
    args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`]
  });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 20000 });
  const extId = new URL(sw.url()).host;
  await ctx.route(u => u.pathname.startsWith(FIXTURE_PATH), route => {
    const r = fixtureBody(route.request().url());
    route.fulfill(r);
  });
  await ctx.route(u => !!standInFor(u.href), route => {
    const req = route.request();
    route.fulfill(standInBody(req.url(), req.method(), req.headers()));
  });
  let extPage = null;
  const session = {
    name: 'chromium',
    version: ctx.browser() ? ctx.browser().version() : '',
    extUrl: p => `chrome-extension://${extId}/${p}`,
    async rawPage() { return ctx.newPage(); },
    async goto(page, url) { await page.goto(url, { waitUntil: 'load', timeout: 60000 }); },
    async front(page) { await page.bringToFront(); },
    async emulateScheme(page, scheme) { await page.emulateMedia({ colorScheme: scheme }); },
    async emulatePrint(page, on) { await page.emulateMedia({ media: on ? 'print' : 'screen' }); },
    async setViewport(page, w, h) { await page.setViewportSize({ width: w, height: h }); },
    async shot(page, name) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: path.join(OUT, `chromium-${name}.png`) }); },
    /* The text of the file the browser saves while act() runs, or null when none is saved. */
    async savedFile(page, act, ms = 8000) {
      const wait = page.waitForEvent('download', { timeout: ms }).catch(() => null);
      await act();
      const d = await wait;
      return d ? fs.readFileSync(await d.path(), 'utf8') : null;
    },
    async close() { await ctx.close(); fs.rmSync(profile, { recursive: true, force: true }); }
  };
  session._extPage = async () => extPage || (extPage = await openExtPage(session));
  return session;
}

async function openFirefox(opts) {
  const bin = process.env.FIREFOX_BIN;
  if (!bin || !fs.existsSync(bin)) throw new Error('set FIREFOX_BIN to a Firefox binary (docs/testing.md)');
  const mod = await import('puppeteer-core');
  const puppeteer = mod.default || mod;
  const dir = path.join(ROOT, 'dist', opts.dist || '', 'firefox');
  /* Saved files go to a folder of this run's own, with no question asked. */
  const saved = fs.mkdtempSync(path.join(os.tmpdir(), 'ses-firefox-saved-'));
  const prefs = {
    'browser.download.folderList': 2, 'browser.download.dir': saved, 'browser.download.useDownloadDir': true,
    'browser.download.alwaysOpenPanel': false, 'browser.download.always_ask_before_handling_new_types': false,
    'extensions.webextensions.uuids': JSON.stringify({ [GECKO_ID]: GECKO_UUID }),
    'layout.css.prefers-color-scheme.content-override': opts.colorScheme === 'dark' ? 0 : 1
  };
  if (opts.live && proxy) {
    const u = new URL(proxy);
    Object.assign(prefs, {
      'network.proxy.type': 1, 'network.proxy.http': u.hostname, 'network.proxy.http_port': Number(u.port),
      'network.proxy.ssl': u.hostname, 'network.proxy.ssl_port': Number(u.port), 'network.proxy.no_proxies_on': 'localhost,127.0.0.1'
    });
  }
  const vp = opts.viewport || { width: 1280, height: 800 };
  const browser = await puppeteer.launch({
    browser: 'firefox', executablePath: bin, headless: true, extraPrefsFirefox: prefs,
    /* Without this Firefox refuses to let the test driver open moz-extension:// pages. */
    env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' },
    acceptInsecureCerts: !!(opts.live && proxy),
    defaultViewport: { width: vp.width, height: vp.height, deviceScaleFactor: opts.scale || 1 }
  });
  await browser.installExtension(dir);
  await sleep(800);
  let extPage = null;
  let chromePage = null;
  /* Run fn(arg) in a page that has the browser's own privileges (about:config). */
  async function privileged(fn, arg) {
    if (!chromePage) {
      chromePage = await browser.newPage();
      await chromePage.goto('about:config', { timeout: 2500 }).catch(() => {});
      const end = Date.now() + 10000;
      while (!(await chromePage.evaluate(() => typeof Services === 'object').catch(() => false))) {
        if (Date.now() > end) throw new Error('could not open a privileged page');
        await sleep(80);
      }
    }
    return chromePage.evaluate(fn, arg);
  }
  /* A page's address. For a page of the extension's own the driver never hears that the
     navigation finished and still says about:blank, so the page is asked. */
  async function where(page) {
    const u = page.url();
    if (u && u !== 'about:blank') return u;
    return page.evaluate(() => location.href).catch(() => u);
  }
  /* Put a tab in front again. The driver cannot do it for a page of the extension's own, so
     there the browser's own window selects the tab. */
  async function front(page) {
    try { await page.bringToFront(); return; } catch { /* an extension page: below */ }
    await privileged(u => {
      const win = Services.wm.getMostRecentWindow('navigator:browser');
      for (const tab of win.gBrowser.tabs) if (tab.linkedBrowser.currentURI.spec === u) { win.gBrowser.selectedTab = tab; return; }
    }, await where(page));
  }
  const session = {
    name: 'firefox',
    version: await browser.version(),
    extUrl: p => `moz-extension://${GECKO_UUID}/${p}`,
    async rawPage() {
      const page = await browser.newPage();
      await page.setRequestInterception(true);
      page.on('request', req => {
        let r = null;
        try { r = fixtureBody(req.url()) || standInBody(req.url(), req.method(), req.headers()); } catch { /* not a fixture */ }
        if (r) req.respond(r).catch(() => {});
        else req.continue().catch(() => {});
      });
      return page;
    },
    async goto(page, url) { await page.goto(url, { waitUntil: 'load', timeout: 60000 }); },
    /* A press in a tab that is not in front waits for a frame the tab never draws. */
    front,
    /* Firefox's driver has no media emulation. Both are done from a privileged page instead:
       the color scheme through the preference the browser's own settings use, print through
       the tab's medium override (what the developer tools' print simulation sets). */
    async emulateScheme(page, scheme) {
      await privileged(v => Services.prefs.setIntPref('layout.css.prefers-color-scheme.content-override', v), scheme === 'dark' ? 0 : 1);
      await front(page);
    },
    async emulatePrint(page, on) {
      const url = await where(page);
      await privileged(([u, medium]) => {
        const win = Services.wm.getMostRecentWindow('navigator:browser');
        for (const b of win.gBrowser.browsers) {
          if (b.currentURI.spec === u) b.browsingContext.mediumOverride = medium;
        }
      }, [url, on ? 'print' : '']);
      /* The privileged page opened in front; a tab behind it gets no frames. */
      await front(page);
    },
    async setViewport(page, w, h) { await page.setViewport({ width: w, height: h, deviceScaleFactor: opts.scale || 1 }); },
    async shot(page, name) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot({ path: path.join(OUT, `firefox-${name}.png`) }); },
    /* The driver reports no saved file, so the folder is watched instead. */
    async savedFile(page, act, ms = 8000) {
      const before = new Set(fs.readdirSync(saved));
      let seenLast = '';
      await act();
      const end = Date.now() + ms;
      for (;;) {
        /* The browser writes under a name of its own first and renames the file when it is
           whole: take a file only once it has been seen twice under the same name. */
        const fresh = fs.readdirSync(saved).filter(f => !before.has(f) && !f.endsWith('.part'));
        if (fresh.length && fresh[0] === seenLast) {
          try {
            const text = fs.readFileSync(path.join(saved, fresh[0]), 'utf8');
            if (text.length) return text;
          } catch { /* renamed meanwhile: look again */ }
        }
        seenLast = fresh[0] || '';
        if (Date.now() > end) return null;
        await sleep(100);
      }
    },
    async close() { await browser.close(); fs.rmSync(saved, { recursive: true, force: true }); }
  };
  session._extPage = async () => extPage || (extPage = await openExtPage(session, browser));
  return session;
}

/* Open one of the extension's own pages. Firefox's driver loads it but never reports that the
   navigation finished, so wait for the page's scripts instead of for the navigation. */
export async function gotoExt(session, page, rel) {
  const nav = page.goto(session.extUrl(rel), { waitUntil: 'load', timeout: session.name === 'firefox' ? 2500 : 30000 });
  if (session.name === 'firefox') await nav.catch(() => {}); else await nav;
  const end = Date.now() + 15000;
  for (;;) {
    const ready = await page.evaluate(() => document.readyState === 'complete' && typeof globalThis.SES === 'object' && !!globalThis.SES.ui).catch(() => false);
    if (ready) return page;
    if (Date.now() > end) throw new Error('extension page did not load: ' + rel);
    await sleep(80);
  }
}

async function openExtPage(session, browser) {
  const page = browser ? await browser.newPage() : await session.rawPage();
  return gotoExt(session, page, 'src/ui/options.html');
}

export async function open(name, opts = {}) {
  const s = name === 'firefox' ? await openFirefox(opts) : await openChromium(opts);
  s.errors = [];
  const watch = page => {
    page.on('pageerror', e => s.errors.push(String(e && e.message || e)));
    return page;
  };
  /* A fixture page, loaded and ready. */
  s.page = async file => {
    const page = watch(await s.rawPage());
    await s.goto(page, fixtureUrl(file));
    return page;
  };
  /* A real Sefaria page. Its own script errors are noted, not counted: they are Sefaria's. */
  s.liveErrors = [];
  s.livePage = async url => {
    const page = await s.rawPage();
    page.on('pageerror', e => s.liveErrors.push(String(e && e.message || e)));
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    return page;
  };
  /* Run fn(arg) in the options page, which has the extension APIs. */
  s.ext = async (fn, arg) => (await s._extPage()).evaluate(fn, arg);
  s.optionsPage = () => s._extPage();
  s.extPage = async rel => gotoExt(s, await s.rawPage(), rel);
  s.setModule = (id, patch) => s.ext(([i, p]) => globalThis.SES.settings.setModule(i, p), [id, patch]);
  /* Every module off. The settings button starts on in a real install; the suites switch it
     off here so that "nothing of SES is left" keeps its meaning, and its own suite and the core
     suite ask for a new install's settings with freshSettings(). */
  s.resetSettings = () => s.ext(() => globalThis.SES.settings.replaceAll({ menu: { on: false } }));
  s.freshSettings = () => s.ext(() => globalThis.SES.settings.replaceAll({}));
  /* Every open tab, as the extension sees it: [{ id, active, url }]. */
  s.tabs = () => s.ext(() => new Promise(done => globalThis.chrome.tabs.query({}, tabs => done(tabs.map(t => ({ id: t.id, active: t.active, url: t.url || '' }))))));
  return s;
}

/* Open one tab of the popup's panel (look, read, listen, share, more) on an extension page. */
export async function pickTab(page, name) {
  await until(page, n => !!document.querySelector('[data-key="tab.' + n + '"]'), name);
  /* The panel is drawn again whenever a setting changes, and a press can land on a tab that
     has just been replaced: try again. */
  for (let i = 0; ; i++) {
    try {
      await page.click('[data-key="tab.' + name + '"]');
      await until(page, n => { const p = document.getElementById('ses-panel-' + n); return !!p && !p.hidden; }, name, 1500);
      return;
    } catch (e) {
      if (i >= 4) throw e;
      await sleep(150);
    }
  }
}

/* Poll fn in the page until it returns something truthy. */
export async function until(page, fn, arg, ms = 8000) {
  const end = Date.now() + ms;
  let last;
  for (;;) {
    last = await page.evaluate(fn, arg);
    if (last) return last;
    if (Date.now() > end) {
      const where = await page.evaluate(() => location.href + ' | ' + document.title + ' | ' + (document.body ? document.body.innerText.slice(0, 120) : '')).catch(() => '');
      throw new Error('timed out waiting for: ' + String(fn).slice(0, 160) + '\n  page: ' + where);
    }
    await sleep(60);
  }
}

/* Decode a PNG screenshot (8-bit RGB or RGBA, not interlaced) to { width, height, data, channels }. */
export function decodePng(buf) {
  const b = Buffer.from(buf);
  let at = 8, width = 0, height = 0, type = 0;
  const chunks = [];
  while (at < b.length) {
    const len = b.readUInt32BE(at);
    const name = b.toString('latin1', at + 4, at + 8);
    const body = b.subarray(at + 8, at + 8 + len);
    if (name === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); type = body[9]; }
    if (name === 'IDAT') chunks.push(body);
    at += 12 + len;
  }
  const ch = type === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(chunks));
  const stride = width * ch;
  const data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? data[dst + x - ch] : 0;
      const up = y ? data[dst + x - stride] : 0;
      const c = x >= ch && y ? data[dst + x - stride - ch] : 0;
      let v = raw[src + x];
      if (f === 1) v += a;
      else if (f === 2) v += up;
      else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      data[dst + x] = v & 255;
    }
  }
  return { width, height, data, channels: ch };
}

/* How much of a region of the page is drawn in a color (not black, white or grey): the number
   of such pixels. Used to prove that a highlight is really painted. */
export async function coloredPixels(page, clip) {
  const img = decodePng(await page.screenshot({ clip }));
  let n = 0;
  for (let i = 0; i < img.data.length; i += img.channels) {
    const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
    if (Math.max(r, g, b) - Math.min(r, g, b) > 50) n++;
  }
  return n;
}

/* What SES has left in a page: used to prove that switching everything off leaves nothing. */
export function leftovers(page) {
  return page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('*')) {
      for (const a of el.attributes) if (a.name.startsWith('data-ses')) out.push(el.tagName.toLowerCase() + '[' + a.name + ']');
      if (/^ses-/i.test(el.tagName)) out.push('<' + el.tagName.toLowerCase() + '>');
    }
    const names = [];
    if (window.CSS && CSS.highlights) CSS.highlights.forEach((v, k) => { if (String(k).startsWith('ses-')) names.push(k); });
    for (const n of names) out.push('highlight ' + n);
    for (const f of document.fonts) if (String(f.family).replace(/["']/g, '').startsWith('SES ')) out.push('font ' + f.family);
    return out;
  });
}

/* A tiny test runner: check(name, condition, detail). */
export function reporter(label) {
  let failed = 0, passed = 0;
  return {
    check(name, ok, detail) {
      if (ok) { passed++; console.log(`  ok    ${label}: ${name}`); }
      else { failed++; console.log(`  FAIL  ${label}: ${name}${detail !== undefined ? '  -> ' + JSON.stringify(detail) : ''}`); }
    },
    done() { console.log(`${label}: ${passed} passed, ${failed} failed`); return failed; }
  };
}

/* Where each verse number sits against its verse (0 is beside it), where the verses are, and
   how many times the fixture was told that the window had changed size. Sefaria, and the
   fixture like it, places the numbers by script and measures again only on a resize
   (src/sefaria/layout.js). */
export const verseNumbers = page => page.evaluate(() => {
  const segs = [...document.querySelectorAll('.readerPanelBox:not(.sidebar) .basetext .segment')];
  return {
    off: segs.map(seg => Math.round(seg.querySelector('.segmentNumber').getBoundingClientRect().top - seg.getBoundingClientRect().top)),
    tops: segs.map(seg => Math.round(seg.getBoundingClientRect().top)),
    told: window.fixture ? window.fixture.resizes : -1
  };
});
export const beside = (n, slack = 1) => n.off.length > 0 && n.off.every(d => Math.abs(d) <= slack);
/* Longer than layout.js waits before it tells the page. */
export const TOLD_MS = 450;
