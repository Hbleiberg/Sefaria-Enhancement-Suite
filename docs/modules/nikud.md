# Vowel colors (`src/modules/nikud/`)

Colors each Hebrew letter by the vowel it carries, in the reader, the sidebar and on sheets.
Ported from the color coding in IvritSuite's Torah Trainer.

## Files

| File | Runs in | Does |
|---|---|---|
| `def.js` | everywhere | the declaration: `look`, `scheme`, `colors` |
| `module.js` | Sefaria's pages | turns each vowel-bearing letter into a range in a named highlight |
| `options.js` | options page, the Read tab | the scheme, the thirteen color pickers and reset; on the options page also the sample line. In the tab the colors are folded under "Change colors" (in the toolbar popup that button opens the options page instead) |
| `src/lib/nikud.js` | everywhere | keying, palettes and the style rules; pure, unit-tested |

## Keys

Thirteen keys, one per color picker: `a` (kamatz), `patah`, `hpatah`, `hkamatz`, `e` (segol),
`hsegol`, `tzere`, `i` (chirik), `o` (holam), `vcholam` (vav with holam), `u` (kubutz),
`shuruk`, `sh` (shva).

`SES.nikud.clusters(text)` walks a string and returns `[{ start, end, key }]`: a cluster is a
letter (U+05D0 to U+05EA) and every mark after it. `keyOf(letter, marks)` names its key:

- The first vowel mark decides.
- On a vav, a holam as that first vowel gives `vcholam`.
- On a vav with no vowel of its own, a dagesh gives `shuruk`.
- A letter with no vowel gets no key and no color.

Where SES differs from the Trainer, on purpose:

| Case | Trainer | SES | Why |
|---|---|---|---|
| A vav with a dagesh **and** a vowel (`וַּ`) | shuruk or the vowel, by the order of the marks in the string | always the vowel | the order of marks is an accident of how the text was typed |
| Qamats qatan (U+05C7) | no color | kamatz | Sefaria's Tanakh uses it, and it is drawn as a kamatz |
| Holam haser for vav (U+05BA) | no color | holam | the same |
| Maqaf, paseq, sof pasuq after a letter | inside the letter's colored span | outside the cluster | they are punctuation, not part of the letter |

On text typed in the usual order the result is the Trainer's (the unit tests carry its cases).

## How the color is drawn

Nothing is added to Sefaria's text. For each text block the adapter reports, the module
flattens the block's text nodes (`SES.textWalk`), finds the clusters, and adds one `StaticRange`
per cluster to one of thirteen `Highlight` objects registered as `ses-nik-<key>`. One
`<style data-ses="nikud">` holds the `::highlight(ses-nik-<key>)` rules.

| Look | Rule |
|---|---|
| `letter` | `color` |
| `highlight` | `background-color`, the color at about 31% opacity (`#rrggbb50`) |
| `underline` | a 2px underline in the color, 0.4em below the baseline so it clears the vowels |

`underline` needs a browser that draws text decoration in a highlight (`SES.caps.highlightUnderline`);
where it cannot, the choice is hidden in the popup and the options page.

Changing the look, the scheme or a color rewrites the style rules only; the ranges stay.

## Following Sefaria

- `added`: the block is queued. The queue is worked in slices of about 6 ms so a long chapter
  never holds up the page.
- `changed` (Sefaria's vowels or cantillation switch replaced the block's contents): the old
  ranges are removed at once, then the block is queued again.
- `removed`: the block's ranges are removed.
- With vowels switched off in Sefaria there is nothing to find, so nothing is colored. SES does
  not read Sefaria's vowel setting; it reads the text.
- The module keeps its own map of block → ranges and its own highlight objects. It never
  iterates `CSS.highlights` (iterating it from a content script is unreliable in one engine).

## Palettes

Two schemes, `default` (the Trainer's) and `classroom` (a second palette), each with a light
and a dark set. `colors` holds the reader's overrides by key; an override applies in both
themes and both schemes, so choosing another scheme clears the overrides (the options code
saves `{ scheme, colors: {} }`), and Reset asks first.

- A dark page (SES's dark mode on, reported through the `theme` event) uses the dark set.
- Paper always gets the light set: the stylesheet is `@media screen { … } @media print { … }`.
- Every color that reaches a rule passes `SES.color.isHex6`; `css()` throws on anything else.

## Options page

The scheme, then a picker per key in that scheme's order, each named for a screen reader
("Color for Kamatz"). A color is saved when the picker closes (`change`), not while dragging,
because `storage.sync` limits writes. The sample line is drawn by the options page's own code
with the same keying, so it shows what the page will show.

## Known limits

- A highlight cannot change a letter's weight, size or outline, and one letter has one color:
  the letter and all its marks take the vowel's color together.
- The underline is drawn under each colored letter, not under the whole word.
- Text SES is not told about is not colored: Sefaria's navigation, search results, and a sheet
  block that is being edited.
- A footnote's Hebrew, when Sefaria shows it, is colored like the verse it sits in.
