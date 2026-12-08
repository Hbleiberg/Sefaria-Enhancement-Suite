# Architecture

How SES is put together. The binding rules are in `CLAUDE.md`; this file explains the parts.

## The shape

```
manifest/        base.json + one overlay per browser (chrome.json, edge.json, firefox.json)
src/core/        ns, flags, safe-json, defs, settings, caps, styles, layer, registry, i18n
src/lib/         pure helpers (no DOM, no extension API), unit-tested in Node
src/sefaria/     the adapter: every selector (text blocks, and the reader bar in bars.js), the only MutationObserver, and the one signal SES sends the page (layout.js)
src/vendor/      third-party libraries, each built into one plain file by scripts/build-vendor.mjs
src/modules/<id> def.js, module.js, and options.js / background.js where needed
src/content/     main.js, the content script's entry
src/background/  background.js (shared), sw.js (Chrome and Edge entry), start.js
src/ui/          popup, options page and the copy-or-print page (verses.html); ui-common.js, quick-panel.js and ui.css also serve the settings button's list on the page
_locales/        en, he
fonts/           font files, each beside its license file
data/            data the extension reads from its own package (the chant timing table)
scripts/         build.mjs, build-vendor.mjs and developer tools
test/            unit/, fixtures/, e2e/
```

There is no bundler. Every file is a plain script wrapped in a function that adds to one object,
`globalThis.SES`. In a content script that global belongs to the extension's isolated world, so
the page cannot see it. The same files load unchanged in Node for the unit tests.

## Load order

Order is kept by hand in six lists, and the build checks them:

| List | Used by | Holds |
|---|---|---|
| `manifest/base.json` → `content_scripts[0].js` | every Sefaria page | core, lib, each module's `def.js`, the tabs' code (`ui-common.js`, `backup.js`, the `options.js` of the modules whose settings the tabs show, `quick-panel.js`), adapter, then each module's `store.js` and `module.js`, `content/main.js` last |
| `src/background/sw.js` → `importScripts(...)` | Chrome, Edge | core, each module's `def.js` and `background.js`, `start.js` last |
| `manifest/firefox.json` → `background.scripts` | Firefox | the same files as `sw.js`, as paths from the package root |
| `src/ui/popup.html` | popup | core, each `def.js`, `ui-common.js`, each `store.js`, `backup.js`, the same `options.js` files as the content list, `quick-panel.js` (the tabs, and under each a switch, a row of choices or a list per module, then its short settings), `popup.js` |
| `src/ui/options.html` | options page | core, each `def.js`, `ui-common.js`, `backup.js`, `options.js`, then each module's `store.js` and `options.js` |
| `src/ui/verses.html` | the copy-or-print page | core, the lib files, each `def.js` (it reads the fonts, colors and transliteration settings), `ui-common.js`, the fonts `store.js`, the verses `options.js`, the transliteration vendor file, `verses.js` (`docs/modules/verses.md`) |

A `def.js` comes after `core/defs.js` and before anything that reads settings. A `module.js`
comes after `core/registry.js`.

`core/flags.js` comes right after `core/ns.js` in every list: it holds the build flags
(`SES.flags`), all off in a default build. The content list also carries `core/layer.js` and
`core/i18n.js`, for a module that draws controls on the page (chant-along, the settings
button), `sefaria/layout.js`, before any `module.js`, for a module that changes how tall the
text is (`docs/sefaria-adapter.md` → *Verse numbers*), and four files for the settings button,
which draws the popup's rows on the page: `lib/logo.js`, `ui/ui-common.js` and
`ui/quick-panel.js` (after `core/i18n.js`) and `sefaria/bars.js` (`docs/modules/menu.md`).

A vendor file is in none of the first five lists: it is large, so the module that needs it asks the
background to put it into the page (`docs/modules/translit.md`), and the options page and the
copy-or-print page name it in their own script tags.

## Modules

`def.js` declares a module as plain data:

```js
SES.defs.register({
  id: 'dark',
  name: 'modDarkName',            // message keys
  description: 'modDarkDesc',
  defaultOn: false,
  section: 'look',                // the popup's tab: 'look', 'read', 'listen', 'share' or 'more'
  requires: [],                   // names in SES.caps
  quick: 'mode',                  // optional: the popup shows Off + this option's values
  options: { mode: { type: 'enum', values: ['on', 'os'], default: 'on' } }
});
```

Option types: `enum` (`values`, `default`, optional `valueRequires` and `hidden`), `bool`,
`colorMap` (`keys`; values are six-digit hex colors), `custom` (`default`, `clean(raw)`).

`module.js` supplies the behavior:

```js
SES.registry.implement('dark', {
  init(ctx) { … },           // start: subscribe, add styles
  update(opts, ctx) { … },   // optional: options changed while running (else teardown + init)
  teardown() { … },          // remove everything init and update added
  cleanup() { … }            // optional: runs once on a page where the module is off at load
});
```

`cleanup` exists for a module whose early script may have run before the settings were read
(dark mode's): it undoes what that script did. It must be safe to call when there is nothing to
undo, and it may not add anything.

`ctx` carries `id`, `opts`, `caps`, `styles`, `adapter`, `guard(fn)` and `isDark()`.
`SES.runtime.apply(settings)` starts a module when it is on, not failed, and its `requires` are
met; stops it when it is switched off; calls `update` when its options change. An error in
`init`, `update` or any callback wrapped in `ctx.guard` tears the module down for that page and
logs `module "<id>" was switched off on this page:` with the error. Other modules carry on.

The options page draws a card per module: its switch, a segmented control per visible `enum`
option (labelled by message keys `opt_<module>_<option>` and `opt_<module>_<option>_<value>`),
then whatever the module's `options.js` adds through
`SES.optionsUI[id] = function (container, opts, save, def, env)`. Both halves are drawn by
`SES.ui.moduleBody(def, opts, save, env)`. The card is rebuilt on every settings change, so a
module's options code keeps its own state outside the container; controls carry a `data-key` so
focus returns to the same control after a redraw (`SES.ui.keepFocus`).

`env` says where the settings are being drawn, so the code assumes no particular page:

| Field | Is |
|---|---|
| `root` | the document or shadow root the controls live in; look a control up through it, never through `document` |
| `redraw()` | draws the settings again |
| `full` | `true` where there is room for samples, long notes and lists (the options page) |
| `dialogs` | `false` where a file or color window would close the surface it was opened from; the control is then a button that calls `openOptions` |
| `dark()` | whether the surface is drawn dark right now |
| `openOptions(anchor)` | opens the options page at `mod-<id>` or `backup` (each card carries that `id`, and the page scrolls to the one in its address) |

Three places draw settings with this one code. The options page passes `full: true`. The
popup's tabs and the settings button's list pass `full: false` and get the short form: a
module's `options.js` then leaves out its samples, long notes and lists, and may fold a long
part away (vowel colors folds its thirteen colors under "Change colors", trope colors its seven, or its twenty-six marks under "Choose trope marks"). The popup also
passes `dialogs: false`.

An `options.js` is in the popup's list and the content list together, or in neither (the
build checks it): fonts, vowel colors, trope colors, chant-along and copy or print verses are in both; transliteration's only
draws a sample, so it stays on the options page. Because the file loads on every Sefaria
page, it must do nothing when it loads and reach the page only through `env`: no sample font
(`document.fonts`), no packaged URL, no store listener outside `full`. In Sefaria's page, in
one engine, a `File` and a `FontFace` belong to the page and so do the promises they return:
a callback given to one of those promises returns nothing of ours (the font upload waits for
them through promises of its own).

A control listens through `SES.ui.on(node, type, fn)`, which ignores an event a script made
whenever the code is running on a page that is not the extension's own. A file control is
`SES.ui.fileButton()`: a real `<label>` around the real file input, so the browser opens the
file window itself and no click is ever made by script. "Back up settings" is
`SES.backup.draw(container, env)` in `src/ui/backup.js`; its Export goes through
`SES.ui.download()`, a link that is never attached to any page.

The popup is a row of tabs, Look, Read, Listen, Share and More, and under each the modules whose
`section` names it (`src/ui/quick-panel.js`, which the settings button calls too, for its list
on the page; `docs/modules/menu.md` → *The tabs*). A module gets a switch. Two declarations
change that:

- `quick: '<option>'`: a segmented control of Off plus that enum option's values (dark mode,
  vowel colors, trope colors). A value whose `valueRequires` capability is missing is left out.
- `pick: '<option>'`: the switch, and under it a drop-down list. Choosing an item also switches
  the module on. The list is `SES.pickers[id](current)` where the module supplies one (it
  resolves to `[{ label, items: [{ value, label }] }]`: the font list), and otherwise the
  values of the named `enum` option under their own labels (the transliteration styles).

A module that keeps something outside the synced settings puts that code in `store.js`, loaded
by the content script, the popup and the options page (the font switcher's uploaded fonts).

## Settings

`storage.sync` holds `schemaVersion` and one item per module, `mod.<id>` = `{ on, ...options }`.
`SES.settings`:

- `load()` reads, migrates and sanitizes; `setModule(id, patch)` merges and stores one module
  (writes are run one after another, so two quick changes cannot land out of order);
  `replaceAll(settings)` stores everything (import).
- `sanitize(raw)` returns a complete, valid object whatever it is given. It is the only way
  values enter the program.
- `migrate(settings, fromVersion)` runs `MIGRATIONS[n]` for each version from the stored one up
  to `SCHEMA_VERSION`. A newer version's settings are read as they are and sanitized.
- `onChange(cb)` follows changes from any tab or synced device.
- `exportText` / `importText`: a JSON file `{ app, schemaVersion, settings }`. Import refuses a
  file over 200,000 characters, anything that is not JSON, and anything without SES's `app`
  value; what passes is migrated and sanitized.

Large or device-only values (uploaded fonts) live in `storage.local` and are not exported.

## Messages and the background

The background script holds no state. `SES.bg.onMessage(type, handler)` registers a handler for
`{ type: 'ses:<name>' }`; the reply is `{ ok: true, value }` or `{ ok: false, error }`, always
through `sendResponse`. `SES.bg.onSettings(handler)` runs at start-up, on install or update,
and after every settings change. Senders other than this extension are ignored.

| Message | Answered with | Used by |
|---|---|---|
| `ses:dark-css` / `ses:dark-css-remove` | nothing | dark mode, for a tab that was open before it was switched on |
| `ses:font` `{ id }` | the bundled font file as base64 | the font switcher |
| `ses:translit-lib` | `true`, after the library file has run in the asking tab | transliteration |
| `ses:chant-data` `{ book, c, v }` | the index and the parasha file that holds the verse, read from `data/pockettorah/` | chant-along |
| `ses:ui-css` | the text of the packaged `src/ui/ui.css` | the settings button, for its list |
| `ses:open-options` | nothing, after opening the options page | the settings button's "All options" |
| `ses:verses-open` `{ tab }` | nothing, after opening the copy-or-print page right after the Sefaria tab (the sender's own tab when it is a Sefaria page; `tab` when it is the popup) | copy or print verses, "Choose verses…" |

Two messages go to a Sefaria tab instead: when the browser reports the `chant-toggle` command,
the background sends `{ type: 'ses:chant-toggle' }` to the active tab, and the chant module there
checks that the sender is this extension; and the copy-or-print page asks the tab it was opened
for `{ type: 'ses:verses-text' }`, which the verses module answers only for that page
(`docs/modules/verses.md` → *The flow*).

## Styles and decoration

- `SES.styles.set(id, css)` keeps one `<style data-ses="<id>">` in `<head>`; `remove(id)` takes
  it out. The adapter ignores mutations on SES's own nodes.
- Text decoration uses the CSS Custom Highlight API: `StaticRange`s over Sefaria's own text
  nodes, registered under names that start with `ses-`, painted by `::highlight()` rules.
  `SES.textWalk` turns a text block into one string plus a map back to (text node, offset).
- `SES.caps` reports what the browser can do. A missing capability hides the module or option.
- `SES.bus` is a small in-page event bus (`theme` is emitted when dark mode flips).
- `SES.layer.mount(id, css)` is where a module puts controls of its own on Sefaria's page: one
  `<div data-ses="<id>">` appended to `<html>`, outside Sefaria's app, with an open shadow root
  and the module's own stylesheet; `unmount(id)` removes it. Nothing of Sefaria's is inside it
  and the adapter's observer ignores it. A control there acts only on trusted events.
  `SES.layer.covered(x, y, within)` says whether the topmost thing drawn at a point, SES's own
  nodes apart, is outside the element `within`: the layer is above all of Sefaria's page, so a
  control placed beside something of Sefaria's asks this before it shows (chant-along's verse
  button, the settings button).

## The build

`node scripts/build.mjs [chrome|edge|firefox] [--zip]` (Node 22+, no dependencies for the build
itself). The vendor files under `src/vendor/` are committed, so this build only copies them;
`node scripts/build-vendor.mjs` rebuilds them with esbuild from the pinned packages, and
`--check` (part of `npm run check`) fails when a committed file differs from a rebuild.

1. Merges `manifest/base.json` with the browser's overlay and sets `version` from `package.json`.
2. Copies `src/`, `_locales/`, `fonts/`, `data/`, the icon PNGs, `LICENSE` and `THIRD_PARTY_LICENSES.md`
   into `dist/<browser>/`. No file is transformed.
3. Fails if: a file the manifest names is missing; `sw.js` and Firefox's background list differ;
   Chrome's or Edge's manifest has `background.scripts` or `update_url`; a locale's keys differ
   from English; a message names a browser; a message key used in `src/` is not defined; a
   module file (`def.js`, `module.js`, `background.js`, `options.js`, `store.js`) is missing
   from a list it belongs in.
4. `--zip` writes `dist/artifacts/ses-<browser>-<version>.zip` with `web-ext build`.
5. Fails if any text file in a default package holds a trace of a part that is behind a flag
   (`scripts/lib/flag-traces.mjs`).

**Flags.** `--with-<flag>` writes `dist/with-<flag>/<browser>/` instead, and never what the
stores get. A flag is a row in the build's `FLAGS` table and a folder `flags/<flag>/`: files
that take the place of package files (`src/core/flags.js`), content scripts added after a named
one, and strings laid over the package's (`_locales/*/messages.json` is then written by the
build, the one exception to "no file is transformed"). The flag's strings must hold the same
keys in every language and name no browser, and every key its code asks for must exist. The one
flag today is `totaltorah` (`flags/totaltorah/README.md`).

Chrome and Edge get `background.service_worker` and `minimum_chrome_version`; Firefox gets
`background.scripts` and `browser_specific_settings.gecko` (id, `strict_min_version`,
`data_collection_permissions`). Neither sees the other's keys: Chrome warns about
`background.scripts`, and Firefox would ignore `service_worker`.
