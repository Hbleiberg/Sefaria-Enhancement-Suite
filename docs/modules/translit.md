# Transliteration (`src/modules/translit/`)

Shows how the Hebrew is read, in Latin letters, on a line under each Hebrew block that has
vowels: in the reader, the sidebar and on sheets. Ported from the transliteration in
IvritSuite's Torah Trainer.

## Files

| File | Runs in | Does |
|---|---|---|
| `def.js` | everywhere | the declaration: `style`, `size`, `name` |
| `module.js` | Sefaria's pages | reads each block, sets its `data-ses-translit` attribute, writes the style rule |
| `background.js` | background | answers `ses:translit-lib` by putting the library into the asking tab |
| `options.js` | options page | the sample |
| `src/sefaria/spoken.js` | Sefaria's pages | the text of a block as it is said (the only selectors) |
| `src/lib/hebrew.js`, `src/lib/translit.js` | everywhere | pure helpers, unit-tested |
| `src/vendor/hebrew-transliteration.js` | on demand | the library (`hebrew-transliteration` 2.9.1 with `havarotjs`), built by `scripts/build-vendor.mjs` |

## Options

| Option | Values | Note |
|---|---|---|
| `style` | `modernIsraeli`, `ashkenazi`, `sbl`, `brill`, `simpleStressed` | the Trainer's five, with its option tables; the popup lists them (`pick: 'style'`) |
| `size` | `small`, `medium`, `large` | 0.55, 0.66 and 0.8 of the Hebrew text's size |
| `name` | `adonai`, `hashem` | how the four-letter name is written |

## From a block to a line

1. **Is there anything to read?** A block whose text has no vowel mark is skipped at once.
   Otherwise `SES.spoken(el)` gives its text as said: without notes
   (`sup.footnote-marker`, `i.footnote`), paragraph marks and the inverted nun (`mam-spi-*`),
   and the written form of a written/read pair (`.mam-kq-k`); the read form loses its square
   brackets; a line break ends a word.
2. **Is it vowelled enough?** `SES.translit.eligible`: at least one Hebrew word, and at least
   60% of the words carrying a vowel. A commentary that quotes one vowelled word stays as it is.
3. **Prepare** (`SES.translit.prepare`): `{פ}` / `{ס}` out, white space collapsed,
   cantillation stripped, the four-letter name replaced by the word that is said.
4. **Pieces** (`SES.translit.pieces`): cut after each sof pasuq, and at forty words where there
   is none, so one long sheet block never holds up the page and repeated verses come from the
   memo.
5. **The library** reads each piece (`engine.piece`, memoized by style and text); the answers
   are joined with spaces. In `simpleStressed` the last syllable of each word is put in
   capitals, as the Trainer does.
6. **The attribute.** The block element gets `data-ses-translit="<the line>"`. Nothing else in
   Sefaria's markup changes: no element, no text node.

The work is queued per block and done in slices of about 8 ms.

### The four-letter name

`SES.hebrew.sayName` finds yod-he-vav-he with any marks, not followed by another letter:

| Written | Said (`adonai`) | Said (`hashem`) |
|---|---|---|
| `יְהֹוָה` | `אֲדֹנָי` | `הַשֵּׁם` |
| after a prefix that took the vowel, `לַיהֹוָה` | `לַאדֹנָי` (a silent alef, so "ladonay") | `לַהַשֵּׁם` |
| pointed with a hiriq under the vav, `יֱהֹוִה` | `אֱלֹהִים` | `אֱלֹהִים` |

The Trainer always writes Adonai; the Elohim pointing, the prefix form and the Hashem choice
are SES's. The abbreviation `ה׳` is left as written: it is also the number five.

## How the line is drawn

One rule in `<style data-ses="translit">`:

```css
[data-ses-translit]::after {
  content: attr(data-ses-translit);
  display: block; direction: ltr; unicode-bidi: isolate; text-align: start;
  font-family: var(--english-serif-font-family, Georgia, "Times New Roman", serif);
  font-size: 0.66em; font-style: italic; opacity: 0.8; …
}
```

- The line is generated content, so it is not part of the text: a selection, a copy and
  Sefaria's own handlers see the verse alone.
- It inherits the text color, so it is right in dark mode, and it prints.
- The font is Sefaria's own Latin font (`SES.sefariaFont.LATIN`), whatever Hebrew font is
  chosen. The academic styles use letters that font may lack; the browser falls back for those.
- In a side-by-side layout the line sits in the Hebrew column; in a continuous layout each
  verse's line follows the verse, which breaks the paragraph at that point.
- The line makes its verse taller, and Sefaria does not measure again by itself, so the module
  calls `SES.sefariaLayout.changed()` whenever a line is written, reads differently or is
  removed, when the size changes, and when it is switched off (`docs/sefaria-adapter.md` →
  *Verse numbers*). Writing the same line again does not call it.

## The library

`src/vendor/hebrew-transliteration.js` is 180 KB, so it is not a content script. When the
module starts on a page it sends `{ type: 'ses:translit-lib' }`; the background answers by
running `scripting.executeScript({ files: [...] })` into that tab's content-script world, where
the file adds `SES.vendor.hebrewTransliteration` (`transliterate`, `SBL`, `brillAcademic`).
A page with the module off never loads it. The options page loads it with a script tag for the
sample.

`SES.translit.engine(vendor)` refuses a library that does not answer "shalom" for `שָׁלוֹם`;
the module is then switched off for the page with the reason logged, and the page shows no
transliteration instead of a wrong one.

Updating the library: change the exact version in `package.json`, `npm install`,
`npm run vendor`, update the row in `THIRD_PARTY_LICENSES.md`, run the unit tests (they hold
the expected readings) and both end-to-end suites. `npm run check` fails while the committed
file differs from a rebuild.

## Following Sefaria

- `added` and `changed` queue the block (a changed block starts again); `removed` drops it.
- With vowels switched off in Sefaria, a `changed` block has nothing to read and its attribute
  is removed. Cantillation on or off gives the same line.
- Changing the style or the name queues every known block again; changing the size rewrites
  the rule only.
- The adapter's observer does not watch attributes, so setting this one starts nothing.

## Known limits

- It is worked out by a program from the vowels. A sheva is the usual mistake, and text whose
  vowels are incomplete (common on sheets) gives an incomplete reading.
- One line per block, not a word under each word: that would need elements inside Sefaria's
  text.
- The lines appear a moment after the text, top to bottom, and push the text below them down.
- A screen reader may read the line after the verse.
