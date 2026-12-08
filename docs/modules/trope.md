# Trope colors (`src/modules/trope/`)

Colors each word of a cantillated verse by the trope phrase it belongs to, in the reader, the
sidebar and on sheets. Ported from the trope color coding in IvritSuite's Torah Trainer.

## Files

| File | Runs in | Does |
|---|---|---|
| `def.js` | everywhere | the declaration: `look`, `colors` |
| `module.js` | Sefaria's pages | turns each word into a range in a named highlight |
| `options.js` | options page, the Read tab | the key of the seven families, a color picker for each and reset; on the options page also the sample verses and a note. In the tab the pickers are folded under "Change colors" and the key shows in their place (in the toolbar popup that button opens the options page instead). Both places link to IvritSuite's Trope Tutor, "Learn the trope names" |
| `src/lib/trope.js` | everywhere | the mark chart, the verse rules, the palettes and the style rules; pure, unit-tested |

## Families

Seven keys, one per color picker, in the order a verse is taught: `sofpasuk`, `etnachta`,
`katon` (zakef katon), `segol`, `revia`, `geresh`, `rare`.

`SES.trope.FAMILY` is the Trainer's chart of the prose books' marks (the twenty-one books): a
fixed chart, as on a classroom poster, so a conjunctive mark sits in the family it most often
serves (munach, mercha and tipcha with the sof pasuk; mahpach and pashta with zakef katon; darga
and tevir with revia; kadma with geresh). Both zarka code points (U+0598 and U+05AE) are segol,
because texts and fonts disagree which one it is.

`SES.trope.words(text)` returns `[{ start, end, key }]`, one entry per colored word:

1. **A word** runs to the next space, maqaf, paseq or sof pasuq. Its range is from its first
   letter to the end of its last letter's marks, so brackets, punctuation and the sof pasuq
   are outside it. Its own family is that of its **last** mark (a pashta written twice starts
   with kadma's code point).
2. **A verse** ends at a sof pasuq (׃). The word before it is the sof pasuk word, whatever its
   marks: siluk shares meteg's code point, and a meteg also stands in mid-verse.
3. **The etnachta halves the verse.** A word of the sof pasuk family before the verse's last
   etnachta word belongs to the etnachta phrase.
4. **A word joined by a maqaf** with no mark of its own takes the family of the word after the
   maqaf (a chain resolves from its end). A word with a mark of its own keeps it.
5. **A verse with no mark of the chart** is not colored at all, not even the word before its
   sof pasuq. Vowel-only text, commentary and plain Hebrew stay as they are.

Where SES differs from the Trainer, on purpose:

| Case | Trainer | SES | Why |
|---|---|---|---|
| Which word is the sof pasuk word | the last word of each verse it loaded | the word before a sof pasuq sign | Sefaria's blocks are not always whole verses: a sheet may quote half of one, or several in one block |
| The end of a block with no sof pasuq | its last word is the sof pasuk word | its words keep their own families | the same |
| Psalms, Proverbs, Job 3:2–42:6 | not offered | not colored | those books use the poetic system, in which the shared marks mean other things |
| Cantillation hidden | still colored, from the text it loaded | not colored | SES reads what Sefaria shows; there is no mark to read |

The poetic books are recognized by the block's `ref` (`SES.trope.poetic`) and, where there is
none (a sheet), by a mark only that system uses (atnach hafukh, ole, iluy, dechi): a block
carrying one is not colored.

## How the color is drawn

Nothing is added to Sefaria's text. For each text block the adapter reports, the module
flattens the block's text nodes (`SES.textWalk`), finds the words, and adds one `StaticRange`
per word to one of seven `Highlight` objects registered as `ses-trope-<key>`. One
`<style data-ses="trope">` holds the `::highlight(ses-trope-<key>)` rules.

| Look | Rule |
|---|---|
| `highlight` | `background-color`, the color at about 35% opacity (`#rrggbb59`, the Trainer's) |
| `underline` | a 4px underline in the color, 0.68em below the baseline, with no gaps for descenders |

The highlights have `priority` −1, under vowel colors (0) and the chant-along word (1, 2): a
letter's vowel color and the sung word are painted over the phrase's color. Vowel colors'
underline sits at 0.4em and trope's at 0.68em, so the two lines do not touch. Colored letters
on a tint can be hard to read, which is why the options page suggests Underline when both are on;
SES does not switch the look by itself (one module never reads another's settings).

`underline` needs a browser that draws text decoration in a highlight (`SES.caps.highlightUnderline`);
where it cannot, the choice is hidden in the popup and the options page.

Changing the look or a color rewrites the style rules only; the ranges stay.

## Following Sefaria

As vowel colors does (`docs/modules/nikud.md` → *Following Sefaria*): `added` queues the block
and the queue is worked in slices of about 6 ms; `changed` (the vowels or cantillation switch)
removes the block's ranges at once and queues it again; `removed` removes them. The module
keeps its own maps of block → ranges and block → ref, and never iterates `CSS.highlights`.

## Palettes

One light set and one dark set, the Trainer's. `colors` holds the reader's overrides by key;
an override applies in both themes.

- A dark page (SES's dark mode on, reported through the `theme` event) uses the dark set.
- Paper always gets the light set: the stylesheet is `@media screen { … } @media print { … }`.
- Every color that reaches a rule passes `SES.color.isHex6`; `css()` throws on anything else.

## Settings

A picker per family, each named for a screen reader ("Color for Revia group"), with the family's
sign on an alef beside it. A color is saved when the picker closes (`change`), because
`storage.sync` limits writes. Reset asks first. The sample verses (Genesis 1:1 and 1:3) are
drawn by the options page's own code with the same `words()`, so they show what the page will
show.

## Known limits

- The chart is a classroom chart: a conjunctive mark is always colored with the family it is
  listed under, even where it serves another phrase in that verse.
- Only the prose system: the poetic books are left uncolored.
- With cantillation hidden in Sefaria there is nothing to read, so nothing is colored.
- Text SES is not told about is not colored: Sefaria's navigation, search results, and a sheet
  block that is being edited.
- A footnote's Hebrew, when Sefaria shows it inside a verse, is read as a word of that verse.
- The Trainer can also color each mark on its own ("Individual trope"); SES colors phrases only.
