# Trope colors (`src/modules/trope/`)

Colors each word of a cantillated verse by the trope phrase it belongs to, or ("Individual
trope") by its own mark, in the reader, the sidebar and on sheets. Ported from the trope color
coding in IvritSuite's Torah Trainer.

## Files

| File | Runs in | Does |
|---|---|---|
| `def.js` | everywhere | the declaration: `look`, `by`, `names`, `colors`, `markColors`, `marksOff` |
| `module.js` | Sefaria's pages | turns each word into a range in a named highlight |
| `options.js` | options page, the Read tab | by phrase: the key of the seven families, a color picker for each and reset. By mark: the twenty-six marks under their families, a box and a color picker each, "Color all", "Color none" and reset. On the options page also the sample verses and a note. In a tab the pickers are folded under "Change colors" (the key shows in their place), and the marks under "Choose trope marks" (a line says how many are colored); see *Settings* for the toolbar popup. Both places link to IvritSuite's Trope Tutor, "Learn the trope names" |
| `src/lib/trope.js` | everywhere | the mark chart, the verse rules, the palettes and the style rules; pure, unit-tested |

## Families

Seven keys, one per color picker, in the order a verse is taught: `sofpasuk`, `etnachta`,
`katon` (zakef katon), `segol`, `revia`, `geresh`, `rare`.

`SES.trope.FAMILY` is the Trainer's chart of the prose books' marks (the twenty-one books): a
fixed chart, as on a classroom poster, so a conjunctive mark sits in the family it most often
serves (munach, mercha and tipcha with the sof pasuk; mahpach and pashta with zakef katon; darga
and tevir with revia; kadma with geresh). Both zarka code points (U+0598 and U+05AE) are segol,
because texts and fonts disagree which one it is.

`SES.trope.words(text)` returns `[{ start, end, key, mark }]`, one entry per colored word (`mark`
is read in *Marks* below):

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

## Marks

Colored by mark (`by: 'mark'`, "Individual trope"), each word takes the color of its own mark.
`SES.trope.MARK_KEYS` are the Trainer's twenty-six, in its order, from `mercha` to
`yerach_ben_yomo`; `SES.trope.MARK` maps the same code points as `FAMILY` to them (both zarka
code points are `zarka`). The verse rules above hold, but for the etnachta's:

1. **A word's mark** is its last mark (`SES.trope.markOf`), except that a kadma written after a
   pashta in the same word is that pashta's second sign (the Trainer's rule).
2. **The word before a sof pasuq** is `sof_pasuk`, which has no code point of its own.
3. **A word joined by a maqaf** with no mark of its own takes the mark of the word after it.
4. **A verse with no mark of the chart** is not colored.
5. The etnachta halves nothing: a mark is the same mark on either side of it.

In the settings the marks are listed under the seven families' names (`SES.trope.MARK_GROUP`,
the Trainer's grouping). Munach is listed with the etnachta, the phrase it most often leads
into, though the family chart puts it with the sof pasuk (the etnachta's rule in *Families*
takes it back before an etnachta).

## How the color is drawn

Nothing is added to Sefaria's text. For each text block the adapter reports, the module
flattens the block's text nodes (`SES.textWalk`), finds the words, and adds one `StaticRange`
per word to one `Highlight`: by phrase, one of seven registered as `ses-trope-<key>`; by mark,
one of twenty-six registered as `ses-trope-mark-<mark>` (some marks share a name with a
family). All thirty-three are registered while the module is on; only one set holds ranges.
One `<style data-ses="trope">` holds the rules for the set in use.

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

Changing the look, a color or which marks are colored rewrites the style rules only; the
ranges stay. A mark left uncolored has no rule, so its words stay in their highlight, unpainted.
Switching between phrase and mark empties the old set (`Highlight.clear()`) and adds the same
ranges to the other; no text is read again.

## Following Sefaria

As vowel colors does (`docs/modules/nikud.md` → *Following Sefaria*): `added` queues the block
and the queue is worked in slices of about 6 ms; `changed` (the vowels or cantillation switch)
removes the block's ranges at once and queues it again; `removed` removes them. The module
keeps its own maps of block → ranges and block → ref, and never iterates `CSS.highlights`.

## Palettes

One light set and one dark set for the families and another pair for the marks
(`SES.trope.MARK_PALETTES`), all the Trainer's. `colors` holds the reader's overrides by family
and `markColors` by mark; an override applies in both themes.

- A dark page (SES's dark mode on, reported through the `theme` event) uses the dark set.
- Paper always gets the light set: the stylesheet is `@media screen { … } @media print { … }`.
- Every color that reaches a rule passes `SES.color.isHex6`; `css()` throws on anything else.

## Settings

"Color by" is the `by` choice and "Trope names" the `names` choice (Ashkenazi or Sephardi),
both drawn by the shared settings code like every choice. By phrase:
a picker per family, each named for a screen reader ("Color for Revia group"), with the family's
sign on an alef beside it. By mark: under each family's name, a row per mark with a box (named
by the mark), the mark on an alef, and a picker ("Color for Tipcha").

- `names` changes words in the settings only: each family and mark has an Ashkenazi name
  (`tropeName_<key>`, `tropeMark_<mark>`) and a Sephardi one (`tropeNameSeph_<key>`,
  `tropeMarkSeph_<mark>`), in English and Hebrew, the Trainer's. The two traditions name one
  pair across each other: the Ashkenazi pashta is the Sephardi kadma, and the Ashkenazi kadma
  the Sephardi azla; the marks' note on the options page says so. A unit test checks that every
  name exists in both languages and that no two marks share one.
- A color is saved when the picker closes (`change`), because `storage.sync` limits writes.
  Picking a color for an unchecked mark checks it.
- `marksOff` stores the marks left uncolored, not the ones colored, so a mark added to the
  chart later starts colored. `SES.trope.cleanMarksOff` keeps known marks, once each, in the
  chart's order. What a box saves is read from all the boxes, so two quick presses both count.
- "Color all" and "Color none" are marked unavailable (`aria-disabled`) when there is nothing
  for them to do. Reset asks first and resets only the colors of the mode in use.
- In the toolbar popup a color window would close the popup: by phrase "Change colors" opens
  the options page; by mark the marks still open in place (a box needs no window), with a
  swatch for each color, and "Change colors" under them opens the options page.
- The sample verses (Genesis 1:1 and 1:3) are drawn by the options page's own code with the
  same `words()`, so they show what the page will show.

## Known limits

- The chart is a classroom chart: a conjunctive mark is always colored with the family it is
  listed under, even where it serves another phrase in that verse.
- Only the prose system: the poetic books are left uncolored.
- With cantillation hidden in Sefaria there is nothing to read, so nothing is colored.
- Text SES is not told about is not colored: Sefaria's navigation, search results, and a sheet
  block that is being edited.
- A footnote's Hebrew, when Sefaria shows it inside a verse, is read as a word of that verse.
- By mark, a word shows one mark, its last: a word that carries two (a conjunctive and its
  disjunctive on one long word) is colored for the second.
