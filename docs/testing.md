# Testing

Three layers. All of them run from a clean checkout after `npm install`.

## Unit tests

```
npm test
```

`node --test` over `test/unit/*.test.mjs`. The source files under `src/core`, `src/lib` and
`src/sefaria/text-walk.js` are plain scripts, so a test imports them for their side effect and
reads `globalThis.SES`. Every pure function has cases here; the vowel keying and tokenizer cases
come from IvritSuite's Torah Trainer. The transliteration tests run the vendor file itself, so
they hold the readings a library update must keep.

## End-to-end, in Chromium and in Firefox

```
npm run build
npm run e2e:chromium
FIREFOX_BIN=/path/to/firefox npm run e2e:firefox
node test/e2e/run.mjs chromium dark nikud      # only some suites
node test/e2e/run.mjs firefox --live           # also the real site (needs network)
```

- **Chromium** is driven by Playwright with a persistent profile and the unpacked `dist/chrome`.
  Playwright is expected to be installed globally or at `/opt/node22/lib/node_modules/playwright`
  (it is not a devDependency, because it would download a second browser).
- **Firefox** is driven by `puppeteer-core` over WebDriver BiDi, which can install an unpacked
  add-on. `FIREFOX_BIN` points at any current Firefox. The harness sets
  `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1` (without it Firefox refuses to let a test driver open
  `moz-extension://` pages) and pins the add-on's internal UUID with the
  `extensions.webextensions.uuids` preference so the options page has a known address.
- **Emulation in Firefox.** There is no media emulation over BiDi, so the harness opens
  `about:config` (a privileged page) and runs code there: the color scheme is the preference
  `layout.css.prefers-color-scheme.content-override`, print is the tab's
  `browsingContext.mediumOverride`. `s.emulateScheme()` and `s.emulatePrint()` hide the
  difference from a suite.
- **Fixtures.** `test/fixtures/reader.html` and `sheets.html` are answered by request
  interception at `https://www.sefaria.org/ses-fixture/…` and
  `https://voices.sefaria.org/ses-fixture/…`, so the package under test is the shipped one with
  its real host list. `fixture.js` builds Sefaria's element tree and re-renders the way React
  does (`fixture.setVowels`, `setLanguage`, `setLayout`, `setFlow`, `loadMore`, `addPanel`,
  `openSidebar`) and logs the events Sefaria handles (`fixture.log`).
- **Settings** are changed the way the UI changes them: `s.setModule(id, patch)` runs
  `SES.settings.setModule` inside the real options page.
- **A suite** is `test/e2e/<name>.mjs` exporting `async function (s, t, { live })`. `run.mjs`
  opens a fresh browser per suite, resets settings, and fails the suite on any page error.
  Screenshots go to `test/e2e/out/` (git-ignored). With `--live`, an error thrown by Sefaria's
  own scripts is printed as a note and not counted (`s.liveErrors`).
- **`test/e2e/measure.mjs`** runs in a page and lists what is still light (a visible surface
  lighter than 0.55 luminance and larger than 600 px²) and what is hard to read (text under
  3.2:1 against what is behind it). The dark suite and the audit tool share it.
- **`coloredPixels(page, clip)`** in `lib.mjs` takes a screenshot of one box and counts its
  pixels by hue. A highlight has no computed style to read, so this is how a suite proves that
  a color was really painted.

What each module's suite must cover: on; off without a reload with nothing left behind
(`leftovers(page)` finds no `data-ses-*` attribute, no `ses-` highlight, no SES element or
font); light and dark; one panel and two; Hebrew only and bilingual; vowels off and back on;
after more text loads; the sidebar; a sheet; and that the fixture's click, copy, selection and
key log is the same as without the module.

## Lint

```
npm run lint        # web-ext lint on dist/firefox: 0 errors, 0 warnings
npm run check       # build + unit tests + lint
```

## Edge

Edge no longer accepts an unpacked extension from the command line, so Edge is checked by hand
at each release: the checklist is in `docs/release.md`.

## Developer tools

- `node scripts/make-icons.mjs` re-renders the PNG icons from `icons/ses-icon.svg` and `icons/ses-icon-small.svg` (the committed PNGs are the maintainer's own renders).
- `node scripts/audit-dark.mjs [url…] [--light]` opens live Sefaria pages in Chromium with dark
  mode on, prints what `measure.mjs` finds and saves a screenshot of each to `test/e2e/out/`.
  With no URL it walks a standard list of page types. It changes nothing; it is how
  `dark.css` is kept up with Sefaria's stylesheets (`docs/modules/dark.md`).
