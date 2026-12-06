# Hebrew font switcher (`src/modules/fonts/`)

Shows Sefaria's Hebrew text, in the reader, the sidebar and on sheets, in a font the reader
chooses: one of seventeen bundled fonts, Sefaria's own, or a font they uploaded.

## Files

| File | Runs in | Does |
|---|---|---|
| `def.js` | everywhere | the declaration and the font list (`def.fonts`, `def.groups`) |
| `module.js` | Sefaria's pages | loads the chosen font and writes one style rule |
| `background.js` | background | answers `ses:font` with a bundled file as base64 |
| `store.js` | pages, popup, options | uploaded fonts in `storage.local`; `SES.pickers.fonts` |
| `options.js` | options page, the Look tab | on the options page the font list with samples, upload, removal; in the tab, under the popup's own font list, the upload alone (from the settings button's list a file window; in the toolbar popup a button to the options page). An upload from a tab also switches the font on, as choosing from the list there does |
| `src/sefaria/fonts.js` | Sefaria's pages | where Sefaria's Hebrew font comes from (the only selector) |
| `src/lib/font-lib.js`, `src/lib/bytes.js` | everywhere | pure helpers, unit-tested |

## The setting

`font` is `'sefaria'`, a bundled font's id, or `'user:<id>'`. It syncs; the uploaded file does
not. On a device that lacks the uploaded font, the page shows Sefaria's own, the options page
says so, and the popup lists the choice as "A font from another device".

`'sefaria'` with the module on puts nothing in the page. It is there so a reader can go back
to Sefaria's font from the same list they chose from.

## How a font reaches the page

1. A bundled font: the content script sends `{ type: 'ses:font', id }`; the background script
   reads `fonts/<file>` from the package and answers with base64. The package's files are not
   web-accessible, so the page itself cannot ask for them, and no extension URL enters the page.
   An uploaded font: the content script reads `fonts.file.<id>` from `storage.local`.
2. The bytes become a `FontFace` named `SES <id>` (`SES user-<id>` for an upload), added to
   `document.fonts`. Its `unicodeRange` is Hebrew, the Hebrew presentation forms, the dotted
   circle, the joiners biblical text uses, and the space. A variable font gets its weight range,
   so bold text uses the font's own bold.
3. One rule in `<style data-ses="fonts">`:
   `[data-active-module] > * { --hebrew-serif-font-family: "SES <id>", <Sefaria's list>; }`.

Sefaria defines that property on the element carrying `data-active-module` (the body). A
custom property cannot refer to its own earlier value, so SES redefines it one level down and
reads Sefaria's list from the body itself, where SES's rule never applies. The list read from
the page is rebuilt from checked names (`SES.fontLib.cleanStack`) before it goes into the rule.
If the font is ready before Sefaria's stylesheets are, a built-in copy of the list is used and
the rule is written again at `DOMContentLoaded` and `load`.

Everything the font cannot draw falls through to Sefaria's list, exactly as before: Latin
letters, digits, punctuation, and any Hebrew character the font lacks.

Another font wraps the lines elsewhere, so verses change height, and Sefaria does not measure
again by itself: each time the font on the page changes (it is applied, the rule is written
again, or it is removed) the module calls `SES.sefariaLayout.changed()`
(`docs/sefaria-adapter.md` → *Verse numbers*).

## Cantillation marks

Six of the bundled fonts have vowels but no cantillation marks (`marks: 'vowels'` in the list;
the options page tags them). A browser falls back one whole letter at a time: a letter that
carries a mark the font lacks is drawn, with all its marks, in the next font of the list, which
is Sefaria's own. On Tanakh with cantillation showing, such a font gives a mixed page. The
options page says this and points to Sefaria's own cantillation switch. SES does not strip the
marks itself: that would mean rewriting Sefaria's text.

The same fallback happens for a rarer mark a font lacks (meteg U+05BD in Alef, David Libre,
Gveret Levin, Playpen Sans Hebrew and Solitreo; Solitreo also lacks qamats).

## Uploads

`storage.local`: `fonts.index` is `[{ id, name, kind, size }]`, `fonts.file.<id>` the file as
base64. A file is accepted when it is at most 3 MB, starts with a TrueType, OpenType, WOFF or
WOFF2 signature (collections are refused), and the browser loads it in a trial `FontFace`. At
most ten fonts. The display name is the file name without its extension, cleaned, and only ever
shown through `textContent`. Uploaded fonts are not synced, not exported with the settings, and
never sent anywhere. Removing the font that is in use first sets the choice back to `'sefaria'`.

## Adding or replacing a bundled font

1. Put the file in `fonts/` exactly as its publisher released it, with its license file
   (`<Name>-OFL.txt` or `<Name>-LICENSE.txt`).
2. Add its row to `def.fonts` (`marks` from the font's character map: `'all'` only if it has
   U+0591 to U+05AE; `weight` only for a variable font, from its `wght` axis).
3. Add its row to `THIRD_PARTY_LICENSES.md` in the same commit. `test/unit/fonts.test.mjs` fails
   on a font without a license file or a row, and on any file in `fonts/` nothing accounts for.

## Known limits

- The font arrives after the page's first paint (it is asked for when the content script
  starts), so a page first shows Sefaria's font for a moment.
- A few places outside the reader's text name "Taamey Frank" directly and keep it: search
  result snippets and some navigation titles.
- Fonts differ in size at the same font-size. SES does not rescale them; Sefaria's own text
  size control still applies.
