# Copy or print verses (`src/modules/verses/`)

Turns the verses open in Sefaria's reader into a sheet a teacher can paste into a document or
print: chosen verses, with or without vowels and trope, colored the way SES colors them, with
the translation, the transliteration, lines to write on, a heading, a link back, and the
"לגניזה" note when God's name is on the page. Ported from the copy and print tools in IvritSuite.

It lives in its own tab of the settings list, **Share**. It draws nothing on Sefaria's page.

## Files

| File | Runs in | Does |
|---|---|---|
| `def.js` | everywhere | the declaration: section `share`, and what a sheet holds (*Settings*) |
| `module.js` | Sefaria's pages | while on, answers `ses:verses-text` from the copy-or-print page with the verses the page shows; nothing else |
| `background.js` | background | answers `ses:verses-open`: opens the copy-or-print page right after the Sefaria tab |
| `options.js` | the Share tab (popup and the list on the page), the options page, the copy-or-print page | "Choose verses…", then the choices (*Settings*). On the options page a note says where to start instead of the button. Exports `SES.versesChoices` for the copy-or-print page |
| `src/ui/verses.html`, `src/ui/verses.js` | the copy-or-print page | the verse list, the choices, the preview, Copy and Print |
| `src/lib/verses.js` | everywhere | the heading, the link, the numbers, stripping marks, the colored runs and their inline style, the plain-text form; pure, unit-tested |
| `src/lib/hebrew.js` | everywhere | `SES.hebrew.hasDivineName`: whether a text holds God's name (*The genizah note*); pure, unit-tested |

## The flow

1. **Choose verses…** in the Share tab sends `ses:verses-open`. From the list on Sefaria's page
   the sender's own tab is the Sefaria tab; from the toolbar popup the message names the tab in
   front (`message.tab`). The background tells the two apart by the sender's address (a page of
   the extension's own, or not), because a popup opened as a tab has a `sender.tab` too.
2. The background looks the tab up and opens `src/ui/verses.html?tab=<id>` right after it,
   in the same window, only when the tab's address is on one of Sefaria's three hosts (the host
   permissions are what let it see the address at all). Anything else is refused, and the
   button says to open a text on Sefaria first.
3. The page asks that tab `ses:verses-text`. The content script answers only a sender that is
   this extension and whose address is the copy-or-print page; it reads the page then and
   keeps nothing. "Read the verses again from Sefaria" asks again: after the reader scrolled,
   the vowels switch changed, or another panel opened. The choice of verses is kept by ref.

The tool is a module like any other so that an off switch means an off switch: while it is off
no listener is added to Sefaria's page, and the copy-or-print page, asked to read a tab, says
that it cannot and why.

## What is read

`collect()` subscribes to the adapter once and unsubscribes at once: the adapter hands over
every existing text block synchronously. It keeps the main panels' `segment` blocks (never the
side column's), groups the Hebrew and the translation of each verse by its segment, reads each
with `SES.spoken()` (no notes, no paragraph marks, the qere where Sefaria shows both), and sorts
panels and verses by their place in the document. It answers
`{ origin, texts: [{ verses: [{ ref, he, en }] }] }`, at most 3,000 verses. The page checks the
answer again (at most eight texts, plain strings, lengths capped) before anything is drawn.

The verses are what the page shows: with Sefaria's vowels switch off there are no vowels to
keep, and transliteration (which needs them) is left out. Hebrew only on Sefaria means no
translation; "Side by side" then draws verse by verse. Two panels give a "Text" list to choose
from (`versesPanelN`: the panel's number and its heading). A sheet answers no verses, and the
page says to open a text in the reader.

## The sheet

One element tree, built with `createElement` and `textContent`, is the preview, what Print
prints and the `text/html` that Copy puts on the clipboard. So it carries its look in inline
`style` attributes made only of numbers SES computed, colors from SES's checked palettes and
names from fixed lists, and nothing the page's stylesheet adds is needed after a paste. Those
styles name physical sides (`text-align: right`, a padding on one side), because a word
processor knows no logical ones; each paragraph and cell carries its own `dir`, so nothing in
the sheet depends on the direction of the page around it (the one exception to `CLAUDE.md`'s
rule on logical CSS).

- **Heading**: the chosen verses as one reference (`SES.verses.heading`): `Genesis 1:1–5`,
  `Genesis 1:2, 4`, `Genesis 1:30–2:3`, `Genesis 50:26, Exodus 1:1`.
- **Hebrew**: one `<p dir="rtl" lang="he">` a verse, the verse number in front (digits, Hebrew
  letters, or none), in the size chosen (16, 22 or 30 pt).
- **Vowels off / trope off**: the marks are stripped (`SES.verses.strip`); the maqaf, the paseq
  and the sof pasuq stay with the letters, the paseq goes with the trope.
- **Vowel colors**: each letter cluster in its vowel's color from the vowel colors settings (its
  scheme, look and custom colors; light colors, since paper is white). **Trope colors**: each
  word by its phrase or its mark from the trope colors settings (look, by phrase or by mark,
  custom colors, marks left out); a highlight is drawn as a solid tint over white, because a
  pasted document has no translucency. Poetic books get no trope colors, as on the page.
- **Transliteration**: under the Hebrew, in the style and with the name chosen in the
  transliteration settings, by the same library (`src/vendor/hebrew-transliteration.js`); only
  for a verse with vowels.
- **Translation**: under each verse, numbered alike.
- **Layout**: verse by verse; side by side (a two-column table, Hebrew on the right); or all the
  Hebrew, then all the translation.
- **Lines to write on**: none to three ruled lines after each verse, for a worksheet.
- **Link**: "From Sefaria:" and the address of the chosen range on the host it came from
  (`www.sefaria.org` or `www.sefaria.org.il`), e.g. `https://www.sefaria.org/Genesis.1.1-5`.
- **Genizah note**: "לגניזה" in small bold type above everything else, at the end (left) of a
  Hebrew line, when God's name is on the sheet (below).

The Hebrew is in the font chosen in the font switcher, or Ezra SIL when the switcher is off or
set to Sefaria's own font. A bundled
font is loaded into the page under its own family name and named first in the copy, with Times
New Roman after it, so a document opened where the font is installed shows it. An uploaded font
is shown in the preview and the print but named only as the fallback in a copy: no other
computer has it.

**Copy** writes a `ClipboardItem` with `text/html` and `text/plain` (`SES.verses.plain`: the
genizah note, the heading, the verses with their numbers, a blank line between, the link). Where the browser can
write only text it writes the plain form and says so; where it can write nothing it says to
select the preview and copy it. **Print** calls the browser's print window; the print style
leaves only the sheet, on white, with colors kept (`print-color-adjust: exact`), a verse never
split across pages.

## The genizah note

A printed page that carries God's name traditionally goes to genizah, not the trash. When one
of the chosen verses holds the name, in the Hebrew or in a translation that is on the sheet,
the sheet opens with "לגניזה" (`versesGenizaMark`): in the preview, on paper and in both forms
of a copy. It sits at the top so that it is on the first page however long the sheet, and is
never left alone on a page of its own. Beside the choices a line says that the verses hold the
name, and either that the note is on the sheet or that it can be added (`versesGenizaOn`,
`versesGenizaOff`); with no name the line is empty. The setting `geniza` turns the note off.

`SES.hebrew.hasDivineName` (`src/lib/hebrew.js`, ported from IvritSuite's Torah Trainer) reads
the text word by word, a maqaf splitting words:

- **By the letters**: the four-letter name anywhere in a word (with a prefix or not), Yah
  alone, the Elohim family (`אלהים`, `אלהי`, `אלהיך`, `אלהינו` … with up to two prefix
  letters, never `אלה` "these"), Eloah and Tzevaot.
- **Only by the vowels**, which tell them from words with the same letters: El with a tsere
  (not el "to", with a segol), Shaddai with a patah or kamatz and a dagesh in the dalet (not
  sedei "fields of"), Adonai with a kamatz under the nun (not adoni "my lord"), and Yah after a
  prefix with a kamatz and a mappiq (not hayah). Every form is tried with none, one and two
  prefix letters taken off, and a letter's marks are compared as a set, never in an order.
- **Not counted**: Ehyeh (common as the verb "I will be"), abbreviations (`ה׳`, `יי`), and any
  name in a language other than Hebrew.

## Settings

| Option | Values | Default |
|---|---|---|
| `vowels`, `trope` | on, off | on |
| `vowelColors`, `tropeColors` | on, off | off |
| `translation` | on, off | on |
| `translit` | on, off | off |
| `heading`, `source` | on, off | on |
| `geniza` | on, off | on |
| `numbers` | `digits`, `hebrew`, `off` | `digits` |
| `layout` | `verse`, `side`, `grouped` | `verse` |
| `blank` | `0`–`3` | `0` |
| `size` | `medium`, `large`, `xlarge` | `large` |

The enums are `hidden`: `options.js` draws every choice itself, grouped under "The Hebrew" and
"Also include", in the Share tab, on the options page and on the copy-or-print page alike; a
change in one place shows in the others. A note says that the colors follow the vowel colors and
trope colors settings.

## What it must never do

- Draw on, or listen on, Sefaria's page beyond the one message listener while it is on.
- Answer a message from anyone but its own page.
- Send anything anywhere: the verses go from the tab to the extension's own page and from there
  to the clipboard or the printer, nowhere else.
- Put a string from the page into the sheet other than through `textContent`.

## Tests

`test/unit/verses.test.mjs` covers `src/lib/verses.js` and the names `SES.hebrew.hasDivineName`
counts and does not. `test/e2e/verses.mjs`: the Share tab
(off, on, the button refused where the tab is not Sefaria), the background opening the page
right after the tab and refusing other tabs, the verses read, every choice on the paper, the
choices on the page itself, None and a range and a single verse left out (the heading), Copy
(the formatted and the plain form), the genizah note (on the sheet and in both copies, off, and
absent for a verse without the name), Print (only the sheet on paper), light and dark, Hebrew
only and bilingual, vowels off and back on, more text loaded, two panels and the side column, a
sheet, "Choose verses…" pressed in the list on Sefaria's page, the fixture's event log
unchanged, and switched off without a reload (nothing left on the page; the page can no longer
read the tab).

## Known limits

- Only verses Sefaria has already drawn are read: to copy a whole chapter, scroll to its end
  first, then "Read the verses again".
- Talmud and other texts read like verses do, by Sefaria's segments; a heading for an amud
  (`Berakhot 2a:1–3`) follows the same rules.
- A pasted document keeps colors and the font name; whether it shows the font depends on the
  computer it is opened on.
- With Sefaria's vowels switch off, El, Shaddai and Adonai cannot be told from their
  look-alikes, so only the names known by their letters bring the genizah note.
- On a sheet longer than a page the genizah note is printed on the first page only.
