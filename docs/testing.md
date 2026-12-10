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
they hold the readings a library update must keep. `chant.test.mjs` holds what ships of
chant-along (the table decodes, the pure player decisions, and a reading of the module's source
for the promises it makes about Sefaria's page); `chant-data.test.mjs` holds the data build and
the audit, and fails when `data/pockettorah/` differs from a rebuild. `flags.test.mjs` holds
the source tree to "no trace of a flagged part" and runs the flagged recording source against a
network that answers from a table (what it accepts from the list, and what it refuses).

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
  difference from a suite. Opening that page puts the tested tab behind it, where a browser
  stops frames, smooth scrolling and focus; both helpers bring the tested tab back to the front.
  `s.front(page)` does the same for a suite: in Firefox a press in a tab that is not in front
  waits for a frame that tab never draws, so a suite with several tabs open (the verses suite)
  brings the one it presses to the front first.
- **Fixtures.** `test/fixtures/reader.html` and `sheets.html` are answered by request
  interception at `https://www.sefaria.org/ses-fixture/…` and
  `https://voices.sefaria.org/ses-fixture/…`, so the package under test is the shipped one with
  its real host list. `fixture.js` builds Sefaria's element tree and re-renders the way React
  does (`fixture.setVowels('all' | 'partial' | 'none')`: vowels and cantillation, vowels only, neither; `setLanguage`, `setLayout`, `setFlow`, `loadMore`, `addPanel`,
  `openSidebar`) and logs the events Sefaria handles (`fixture.log`). Each panel has Sefaria's bar
  with its "A" (`setInterface('hebrew')` mirrors it), and `fixture.popup('add' | 'remove' |
  'show' | 'hide')` puts Sefaria's pop-up over the page the two ways Sefaria can: by adding the
  element, or by showing one that was there. `sheets.html` has a sheet's header (the title, the
  "A", the "⋯") in a panel that scrolls below a 60 px header, with the narrow layout under
  700 px, `fixture.setInterface('hebrew')` and `fixture.publish(true)` (the owner's "Publish"
  after the "A"), and logs presses on the "A" and the "⋯". Like the live site the reader fixture
  places each verse number by script, when it draws and on `resize` only, and counts the
  `resize` events it was sent (`fixture.resizes`), so a suite can measure that a number is
  beside its verse and that the page was not told more often than needed.
- **Sound.** `test/e2e/stand-in.mjs` answers `raw.githubusercontent.com` with a generated tone
  as long as the real recording (lengths come from the shipped table), supports range requests,
  and records what it was sent, so the chant suite can prove that nothing is requested before a
  press and what a request carries. `test/fixtures/chant.html` is the reader fixture with the
  verses of `verses-chant.js` (the end of one aliyah and the start of the next; one verse a
  word short, to stand for another edition). Headless Firefox reports a decode error while a
  recording plays on with no sound device; the player tolerates it.
- **A flagged build** has its own suite, run only by name after its build:
  `node scripts/build.mjs --with-totaltorah && node test/e2e/run.mjs <engine> chant-flagged`. A
  suite that exports `dist` is opened on `dist/<dist>/`. Its two hosts are stand-ins too: a
  made-up list of verses, made-up timings and a tone (five quiet seconds longer than the words:
  with no sound device, headless Firefox runs straight to the end of a file only a few seconds
  long). Nothing of the real recordings is used by any test.
- **Settings** are changed the way the UI changes them: `s.setModule(id, patch)` runs
  `SES.settings.setModule` inside the real options page. A suite starts with every module off,
  the settings button too (`s.resetSettings()`), so "nothing left behind" means nothing;
  `s.freshSettings()` gives what a new install has, where the button is on, for the `core` and
  `menu` suites.
- **The popup's tabs**: a control of the popup can be pressed only while its tab is open, so a
  suite calls `pickTab(page, 'look' | 'read' | 'listen' | 'share' | 'more')` first. The settings button's
  suite has its own, which presses the tab with the mouse: a control drawn on Sefaria's page
  acts only on a press the browser made for a person, so that suite drives its list with real
  mouse presses and keys throughout.
- **A saved file** is read with `s.savedFile(page, act)`: the text of the file the browser
  saves while `act()` runs. Chromium reports the download; Firefox's driver does not, so that
  browser saves into a folder of the run's own and the folder is watched. The `core` suite uses
  it for Export, then loads the same file back through Import; the `menu` suite does the same
  from the list on the page.
- **A file window and a color window** cannot be opened by a test. A file is handed to the
  list's control through the driver (`setInputFiles` in one, `uploadFile` in the other), which
  gives the control the same change the browser makes after a person picks a file; the color
  grid is checked without its window. The hand checks for both are in `docs/release.md`.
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

**What no suite can do:** press the chant-along shortcut. Headless Chromium registers the
command without a key, and neither driver can send a browser-level shortcut; the suites prove
the command is registered and that its message plays and pauses, and the keystroke itself is on
the hand checklist (`docs/release.md`).

## Lint

```
npm run lint        # web-ext lint on dist/firefox: 0 errors, 0 warnings
npm run check       # vendor check + chant-data check + build + unit tests + lint
```

## Edge

Edge no longer accepts an unpacked extension from the command line, so Edge is checked by hand
at each release: the checklist is in `docs/release.md`.

## Developer tools

- `node scripts/make-icons.mjs` re-renders the PNG icons from `icons/ses-icon.svg` and `icons/ses-icon-small.svg` (the committed PNGs are the maintainer's own renders).
- `node scripts/build-chant-data.mjs` and `node scripts/audit/audit-chant.mjs` build and audit
  the chant timing table (`docs/modules/chant.md`). Only `--fetch`, `measure` and `align.py`
  need the network or audio; everything `npm run check` runs reads committed files.
- `node scripts/audit/live-words.mjs [Book.chapter…]` opens live Sefaria pages and counts each
  verse's Hebrew words the way the chant module does, against the counts the timing table was
  built on. Where they differ the verse is lit as a whole, so this shows how often that
  happens; run it when Sefaria's markup or `src/sefaria/spoken.js` changes.
- `node scripts/audit-dark.mjs [url…] [--light]` opens live Sefaria pages in Chromium with dark
  mode on, prints what `measure.mjs` finds and saves a screenshot of each to `test/e2e/out/`.
  With no URL it walks a standard list of page types. It changes nothing; it is how
  `dark.css` is kept up with Sefaria's stylesheets (`docs/modules/dark.md`).
