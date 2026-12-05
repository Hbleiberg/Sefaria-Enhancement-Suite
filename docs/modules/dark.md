# Dark mode (`src/modules/dark/`)

Three states: off, on, follow the device. The whole look is one stylesheet, `dark.css`; the
scripts only decide whether `<html>` carries the attribute `data-ses-dark`.

## Files

| File | Runs in | Does |
|---|---|---|
| `def.js` | everywhere | declares the module; `quick: 'mode'` makes the popup show Off / On / Follow my device |
| `dark.css` | the page | every rule, gated on `html[data-ses-dark]` inside `@media screen` |
| `early-on.js`, `early-os.js` | the page, before first paint | set the attribute (always, or when the device is dark) |
| `background.js` | background | keeps the early pair registered while the module is on |
| `module.js` | content script | sets and clears the attribute, follows the device, asks for the CSS in an already-open tab |

## No flash

A content script that reads settings and then darkens the page is too late: storage is
asynchronous, and the page paints white first. So while dark mode is on, the background script
registers a content-script pair with `scripting.registerContentScripts` (id `ses-dark`,
`document_start`, `persistAcrossSessions`): `dark.css` plus `early-on.js` or `early-os.js`. The
browser attaches both before the page's first script runs. When dark mode is switched off the
pair is unregistered, so with the module off nothing is added to any page.

The background's handler runs at start-up, on install or update and after every settings
change, compares what is registered with what should be, and registers, updates or unregisters.
Changes are queued so two quick switches cannot both register the same id.

## Switching without a reload

- **On, in a tab that is already open.** `module.js` sets the attribute, then looks for the
  custom property `--ses-dark-css` on `<html>` (the stylesheet's first rule sets it). If it is
  missing the tab has no stylesheet yet, and the module sends `ses:dark-css`; the background
  answers with `scripting.insertCSS` for that tab.
- **Off.** The attribute is removed; every rule stops matching. A stylesheet inserted by
  `insertCSS` is taken out again (`ses:dark-css-remove`). One attached by the registered pair
  cannot be removed until the next load, but with the attribute gone it does nothing.
- **Follow my device.** `module.js` listens to `matchMedia('(prefers-color-scheme: dark)')`.
- **A page that loads in the instant between the switch-off and the unregistering** gets the
  early script but not the module. The registry's `cleanup()` hook covers it: a module that is
  off at page load is asked once to undo what its early script did.

When the attribute flips, the module emits `theme` on `SES.bus` (`{ dark }`); modules with a
dark palette listen for it. Other code asks `ctx.isDark()`.

## The stylesheet

1. **Variables.** Sefaria colors most of the site through custom properties: its palette
   (`--sefaria-blue`, `--lighter-grey`, …), its design tokens (`--core-*`, which the semantic
   tokens read) and theme variables on `[data-active-module]`. Section 1 gives them dark
   values. Light tints become dark tints, dark shades become light, and the category colors
   are kept recognizable.
2. **Literal colors.** Rules where Sefaria writes a color directly are answered one by one,
   grouped by the dark value they take (`--ses-bg`, `--ses-bg-raised`, `--ses-bg-hover`,
   `--ses-text`, `--ses-text-soft`, `--ses-border`, …). Each selector is Sefaria's own with
   `html[data-ses-dark]` in front, which is enough to outrank it. Surfaces that Sefaria paints
   in its brand blue with white text get `--ses-brand` back, because `--sefaria-blue` itself
   is light in dark mode (most of its uses are text and borders).
3. **Images.** Interface icons (`/static/icons/…`, SVGs under `/static/img/`) and the header
   logo are inverted and hue-rotated, which turns dark strokes light and keeps a colored icon's
   colors. Photographs, manuscripts and pictures inside texts and sheets are untouched.

Print is never dark: everything is inside `@media screen`.

### Known limits

- The assistant widget (`lc-chatbot`) draws itself in a shadow tree with its own colors. It
  stays a light card.
- Sefaria's leftover `.dark` reading theme (a `color=dark` cookie, which no control sets) is
  not used and not fought: SES's rules outrank it where both apply.
- Pages for editors and administrators (text editing, moderator tools, the developer portal)
  are not covered.

## Keeping up with Sefaria

```
node scripts/audit-dark.mjs                    # the standard list of live pages
node scripts/audit-dark.mjs <url> [...]
node scripts/audit-dark.mjs --light            # the same measurements without the stylesheet
```

The tool opens each page with `dark.css` applied and lists surfaces whose background is still
light, text whose contrast against its background is under 3.2, and the SVG images on the page,
grouped by element and parent. It writes screenshots to `test/e2e/out/`. For each line it
prints: find the Sefaria rule that sets the color, and add its selector to the group in
section 2 that has the right value. The dark end-to-end suite runs the same measurement on the
fixtures, and with `--live` on a text and a sheet.
