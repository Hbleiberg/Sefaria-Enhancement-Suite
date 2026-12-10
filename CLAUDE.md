# Sefaria Enhancement Suite — Claude Instructions

Every rule here is binding. How each part *works* lives in `docs/` (index below) — read the file
for the area you are touching before you touch it.

SES is a browser extension (Chrome, Edge, Firefox; Manifest V3) that adds optional reading tools
to Sefaria. Each tool is a module that is off until someone switches it on, except the settings
button, which starts on.

## Git
- Work on a `claude/*` branch feeding a **draft PR**; the maintainer merges and publishes (a store upload is the maintainer's own action, never a session's).
- **One module per commit, verified in Chromium and in Firefox before the next one starts** — a module that only one engine has run is not done.

## Where things go (keeps this file small)
- **A binding rule** → one sentence here, with its "why" in one clause.
- **How a part works** (contracts, selectors, message types, file lists) → the matching `docs/` file.
- **History, dates, session ids, line numbers** → the commit message only, never here or in `docs/`.

## Reference index — read before touching
| Touching… | Read first |
|---|---|
| The namespace, load order, registry, settings, messages, the build | `docs/architecture.md` |
| Any selector, the MutationObserver, text blocks, what Sefaria re-renders, the reader bar and a sheet's header (`src/sefaria/bars.js`), anything that changes how tall Sefaria's text is (`src/sefaria/layout.js`) | `docs/sefaria-adapter.md` |
| A module (`src/modules/<id>/`) | `docs/modules/<id>.md` |
| The popup's tabs and rows, its stylesheet or the logo's shapes (`src/ui/quick-panel.js`, `src/ui/ui.css`, `src/lib/logo.js`): the settings button draws all three on Sefaria's page | `docs/modules/menu.md` |
| The chant timing table (`data/pockettorah/`, `scripts/build-chant-data.mjs`, `scripts/chant-sources/`), its repairs and the audit (`scripts/audit/`) | `docs/modules/chant.md` → *The timing table*, *The audit* |
| A build flag or the flagged recording source (`flags/`, `scripts/lib/flag-traces.mjs`, `test/e2e/chant-flagged.mjs`) | `flags/totaltorah/README.md`, `docs/architecture.md` → *The build* → *Flags* |
| A vendor file (`src/vendor/`, `scripts/build-vendor.mjs`) | `docs/architecture.md` → *The build*, `docs/modules/translit.md` → *The library* |
| Tests, fixtures, running Firefox, the live-site checks | `docs/testing.md` |
| Versions, packaging, store uploads, the Edge hand checklist | `docs/release.md` |
| Store listings and the privacy text | `store/*.md`, `PRIVACY.md` |

## Rules

### Sefaria keeps working
1. **With every module off, the page is exactly what Sefaria rendered** — no element, attribute, style, listener or observer of ours (the `core` end-to-end suite asserts it; an extension that costs something while off gets uninstalled).
2. **SES never swallows Sefaria's click, selection, copy or keyboard handling** — no `preventDefault`, `stopPropagation` or capture-phase listener on the page's events; an SES control lives in SES's own layer, never inside Sefaria's markup.
3. **SES never writes to Sefaria's cookies, `localStorage` or `sessionStorage`, and never reads them to decide anything** — settings live in the extension's own storage; what the page shows is read from the DOM.
4. **Sefaria's DOM is read, not rewritten** — decoration is CSS and Custom Highlight ranges; where a feature must mark an element it sets one `data-ses-*` attribute and removes it on teardown (React replaces what it does not recognize, and a wrapped text node breaks its next render). **The only thing SES ever sends the page is one `resize` event from `src/sefaria/layout.js`, after SES itself changed how tall the text is** (Sefaria places its verse numbers by script and measures again only then).

### Nothing is collected
5. **No analytics, no accounts, no remote logging, no AI provider** — `SES.warn` writes to the console only.
6. **The only network requests SES may ever make are for audio and timing files after a user presses play** — today there is one, the chant-along recording from PocketTorah's repository (`docs/modules/chant.md` → *The request*); a new request means a line in `PRIVACY.md` and the store data declarations in the same commit, and a host permission only where the browser requires one.
7. **Firefox's `data_collection_permissions` is written from what the code does** — re-read it whenever a request, a permission or a stored value is added.
8. **No remotely hosted code** — everything that runs ships in the package; no `eval`, no `new Function`, no script or style fetched at run time.

### Recordings (for the chant-along module)
9. **PocketTorah's attribution shows in the player whenever it plays** (CC BY-SA requires it).
10. **Total Torah's MP3s and timing files are never bundled or re-hosted, and its provider stays behind a build flag that is off until the maintainer says Cantor Brown has agreed** — it lives in `flags/totaltorah/`, a default build fails on any trace of it, and no test uses her recordings or timings (stand-ins only); when one of its verses plays, the player credits Cantor Arianne Brown and Adas Israel Congregation and links to https://www.adasisrael.org/trope and that verse's YouTube video. SES stays free.

### Licenses
11. **`THIRD_PARTY_LICENSES.md` gets its row in the same commit that adds a font, a library, data or copied code** (the record is only true if it is never back-filled).
12. **Ask the maintainer before copying anything from Sefaria-Project or Reddit Enhancement Suite** — both are GPL-3.0 like SES, but the decision is his; read Sefaria's source to learn, never paste from it.
13. **A font ships as its publisher released it, beside its own license file** (rename only, never subset, convert or edit: several are GPL with the font exception or carry a reserved name, and a unit test fails on a font file with no license file or no row).

### Branding
14. **The popup and the settings button's list (under their More tab) and the options page (in its footer) say "Powered by IvritSuite" linked to https://ivritsuite.com, with a "Send feedback" `mailto:Harrison@IvritSuite.com` whose subject carries the SES version and the browser** (`SES.ui.brandLine()` is the one copy).
15. **No Sefaria logo, and no icon that resembles it.**
16. **The options page, the README and all three store listings carry: "Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by, or produced by Sefaria."**
17. **The product name lives only in `_locales/*/messages.json` (`extName`)** — the store name may have to change, and a name typed anywhere else would survive the change.

### Accessibility
18. **Every control is keyboard-operable with a visible focus ring and an accessible name, and every animation or transition is neutralized under `prefers-reduced-motion: reduce`** (popup, options page and anything SES draws in the page).

## Architecture — REQUIRED patterns
1. **One codebase, three packages** — `node scripts/build.mjs` writes `dist/chrome`, `dist/edge`, `dist/firefox` from `manifest/base.json` plus one overlay each; source files are copied byte for byte, so a store reviewer reads what is in the repository.
2. **Detect features, never browsers** — `SES.caps` asks the browser what it can draw; a module names what it `requires` and an option value what it needs (`valueRequires`), and what is missing is hidden in settings. The user agent is read in one place, for the feedback subject.
3. **Every source file is a plain script that adds to `globalThis.SES`; order is kept by hand in `manifest/base.json`, `src/background/sw.js`, `manifest/firefox.json`, `popup.html`, `options.html` and `verses.html`** — the build fails when the two background lists differ or a module file is missing from a list it belongs in. Anything that must be bundled (a third-party library) is a named, pinned, unminified vendor file built by a script in `scripts/`, and Mozilla's store then needs the source upload (`docs/release.md`).
4. **A module is `src/modules/<id>/`: `def.js` (plain data: id, message keys, default state, options) and `module.js` (`SES.registry.implement(id, { init, update, teardown, cleanup })`), plus `options.js` / `background.js` / `store.js` only if needed** — the popup, options page and background load `def.js` without the module's code. **An `options.js` draws the module's settings wherever it is asked to (the options page, the popup's tab, the settings button's list on Sefaria's page), so it reaches the page only through the `env` it is handed and does nothing until it is called** (`docs/architecture.md` → the `env` table; loaded on the page, a line that ran at load would cost every reader something while the module is off).
5. **An off module costs nothing, and a module that throws is switched off for that page with the reason logged** — `init` may not run for an off module; every callback a module hands to the browser or the adapter goes through `ctx.guard`; `teardown` removes everything the module added (the end-to-end suites check for leftovers after each module is switched off without a reload).
6. **Narrowest permissions** — `storage`, `scripting`, and Sefaria's three hosts; nothing under `web_accessible_resources` (an extension URL in the page identifies the browser in Firefox), so fonts reach the page as bytes through `FontFace`.
7. **`src/sefaria/` owns every selector and the only `MutationObserver`** — a module subscribes to `SES.adapter` and receives text blocks; it never queries Sefaria's class names itself (when Sefaria changes its markup there is one place to fix). Dark mode's CSS is the one deliberate exception: a stylesheet has to name what it restyles.
8. **Settings live in `storage.sync`, one item per module plus `schemaVersion` (uploaded fonts alone live in `storage.local`: too large to sync, and they stay on the device), and everything read from storage or from an imported file passes `SES.settings.sanitize()`** — only declared modules, declared options and valid values survive; a color is six hex digits or it is dropped; an imported file is parsed with `SES.safeParse`. A change of shape bumps `SCHEMA_VERSION` and adds a `MIGRATIONS` step.
9. **Messages are JSON-safe `{ type: 'ses:<name>' }` objects answered through `sendResponse`** (Chrome serializes them as JSON, and a returned promise is not understood by every supported version); the background answers only this extension's own senders.
10. **The background holds no state between wake-ups** (it is a service worker in Chrome and Edge, an event page in Firefox).
11. **User-facing text is a message key in `_locales/en` and `_locales/he`, never a literal** — the build fails on a key missing from either, on a key used but undefined, and on any message that names a browser (Microsoft's store refuses a listing that names another one).
12. **Logical CSS only** (`margin-inline-*`, `inset-inline-*`, `text-align: start`); the popup and options page take `dir` from the browser's UI language. The one exception is the copy-or-print sheet's inline styles, which a word processor reads after a paste and which name physical sides (every element there carries its own `dir`).
13. **Any string from storage, a file or the page reaches the DOM through `textContent` or `setAttribute`, never `innerHTML`**, and any value placed in a style rule is a checked color, a number SES computed, a name from a fixed list, or a font list rebuilt from checked names (`SES.fontLib.cleanStack`).
14. **The chant timing table is built, never edited, and a repaired verse is lit word by word only after a person has heard it** — `data/pockettorah/` comes from `node scripts/build-chant-data.mjs`, and `heard: true` in `scripts/chant-sources/corrections.json` is set from someone's listening, never by a script (a wrong word lit is worse than none).

## Definition of done — check EVERY item before finishing a change
- [ ] `npm run check` (build, unit tests, `web-ext lint` with 0 errors and 0 warnings).
- [ ] `npm run e2e:chromium` **and** `FIREFOX_BIN=… npm run e2e:firefox` pass; a new module has its own suite in `test/e2e/` covering on, off without reload (no leftovers), light and dark, one panel and two, Hebrew only and bilingual, vowels off and back on, and after more text loads.
- [ ] Touched a selector or anything in `src/sefaria/`? → run the suites with `--live` and update `docs/sefaria-adapter.md`.
- [ ] Added a pure function? → cases in `test/unit/`.
- [ ] Added or changed a string? → both locales; no browser named.
- [ ] Added a file a list must carry? → every list in Architecture rule 3.
- [ ] Added a font, library or data? → `THIRD_PARTY_LICENSES.md`, its license file, same commit.
- [ ] Changed a vendored library or its version? → `npm run vendor`, its row and license file, and the unit tests that hold its expected output (`npm run check` fails on a vendor file that differs from a rebuild).
- [ ] Touched `flags/`, the chant player or a source's contract? → `node scripts/build.mjs --with-totaltorah`, then `node test/e2e/run.mjs <engine> chant-flagged` in both engines.
- [ ] Touched `scripts/chant-sources/` or the chant data build? → `node scripts/build-chant-data.mjs` and commit `data/pockettorah/` with it (`npm run check` fails when they differ).
- [ ] Added a permission, host, request or stored value? → `PRIVACY.md`, `store/*.md`, the Firefox data declaration.
- [ ] Changed how a part works or a binding rule? → the `docs/` file, or one sentence here.
- [ ] Release? → `docs/release.md` (version bump, three zips, the Edge hand checklist).
