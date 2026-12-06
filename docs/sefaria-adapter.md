# The Sefaria adapter

`src/sefaria/` is the only code that knows Sefaria's markup. Everything here was checked against
the live site in headless Chromium and against Sefaria-Project's source; when the site changes,
re-check with the `--live` suites (`docs/testing.md`) and fix it here.

## What modules get

```js
const stop = SES.adapter.subscribe(function (event) {
  // event.type: 'added' | 'changed' | 'removed'
  // event.block: { el, kind: 'segment' | 'sheet', lang: 'he' | 'en', ref, sidebar,
  //                segment, number, panel }
});
```

For a reader block, `segment` is its `.segment[data-ref]` element (what a click or focus lands
on), `number` is that segment's `.segmentNumber` box and `panel` is its `.readerPanel`; all
three are `null` on a sheet. They are there to be measured and compared, never to be changed:
chant-along places its play button from the number's position on screen and tells two panels
apart by `panel`.

A new subscriber is told `added` for every block already on the page. `changed` means the
block's contents were replaced, so anything built from its text nodes is stale. `removed` means
the element left the document. The observer starts with the first subscriber and stops with the
last, so with no module on nothing watches the page. It reads the DOM and never writes to it.

`lang` says which of Sefaria's two slots the block sits in, not what script its text is in: the
sidebar can put Hebrew in the English slot. A module that cares about Hebrew letters looks at
the text.

## Sources

| File | Hosts | Selector | Block |
|---|---|---|---|
| `reader.js` | www.sefaria.org, www.sefaria.org.il | `p.segmentText > .contentSpan` | one language of one segment; `ref` from the closest `.segment[data-ref]` |
| `sheets.js` | voices.sefaria.org | `.sheetItem .sourceContentText` | one language of one sheet item; `ref` is `null` |

`fonts.js` is not a source of blocks. It knows where Sefaria's Hebrew font comes from:
`SES.sefariaFont.read()` returns the page's own `--hebrew-serif-font-family` list (cleaned), and
`rule(family)` returns the style rule that puts one SES font in front of it.
`SES.sefariaFont.LATIN` is Sefaria's font for Latin text (`--english-serif-font-family`).

`spoken.js` is not a source either. `SES.spoken(el)` returns a block's text as it is said,
using the inline markup in the table below: notes, paragraph marks, the inverted nun and the
written form of a written/read pair are left out, the read form loses its square brackets, and
a line break or a block element ends a word. `SES.spokenPieces(el)` gives the same text as
pieces that remember their text node, and `SES.spokenRange(pieces, start, end)` and
`SES.spokenAll(pieces)` turn a stretch of it into ranges for a highlight (chant-along's sung
word); `SES.spoken` itself is unchanged, so transliteration cannot move.

Blocks inside an editable region (`[contenteditable]`, `[data-slate-editor]`) are skipped: a
sheet's owner edits it in place.

## Reader markup

```
body.interface-english[data-active-module="library"]
  div#s2 > … > div.readerPanelBox > div.readerPanel.serif.bilingual.stacked.light
    div.textColumn                      (the scroll container)
      div.textRange.basetext > … > span.rangeSpan
        div.segment[data-ref="Genesis 1:1"][tabindex=0]
          div.segmentNumber > span.segmentNumberInner > span.contentSpan.en
          div.linkCount
          p.segmentText
            span.contentSpan.he.primary[lang=he]
            span.contentSpan.en.translation[lang=en]
          div.clearFix
```

- `.segmentNumber` and `.linkCount` are boxes of about 30 by 31 pixels in the segment's two
  margins. The number is on the right in bilingual and Hebrew views and on the left in an
  English-only view; in a narrow column (a phone, or two panels: `narrowColumn`) the margins
  are tighter but the boxes are still there.
- Both are placed by script, not by the stylesheet: Sefaria measures where the segment is and
  writes it as an inline `top` (with `display: block`) on each of the two boxes. It does this
  when it renders and when the window changes size, and at no other time. See *Verse numbers*
  below.

- The child combinator in the selector matters: in Hebrew-only mode the verse number is a
  `span.contentSpan.he` too.
- Sections load as the reader scrolls and are never unloaded.
- The vowels and cantillation switches keep the span and replace its children (`changed`). A
  language change replaces the spans (`removed` then `added`).
- Reader settings are classes on `.readerPanel`: `hebrew | english | bilingual`,
  `stacked | heLeft | heRight`, `segmented | continuous`, `light | dark | sepia`. Whether vowels
  show is not in the DOM; a module simply finds no vowel marks in the text.
- The sidebar (`.readerPanelBox.sidebar`, `.connectionsPanel`) uses the same segment markup.
- Hebrew body text takes its font from `--hebrew-serif-font-family`, defined on
  `[data-active-module="library"]` (and with the same value on `"voices"`); that element is the
  `<body>`. Reader text reaches it through `.serif { --hebrew-font: var(--hebrew-serif-font-family) }`.
  `:root` defines an older list that the body's overrides. A few places outside the reader's
  text (search snippets, some navigation titles) name "Taamey Frank" directly and do not follow
  the variable.

Inline markup inside a Hebrew verse:

| Markup | Meaning | Note for modules |
|---|---|---|
| `big`, `small` | large and small letters | part of the word |
| `b`, `small` around `׀` | paseq | not a word |
| `br` | line break | a word boundary |
| `sup.footnote-marker` + `i.footnote` | a note (hidden by Sefaria) | not part of the verse |
| `span.mam-spi-pe`, `span.mam-spi-samekh` | `{פ}` / `{ס}` paragraph marks | not part of the verse |
| `span.mam-spi-invnun` | inverted nun | not part of the verse |
| `span.mam-kq` > `.mam-kq-k` + `.mam-kq-q` | written and read forms, printed `(written)` `[read]` | the read form (`-q`) is what is said, without its brackets |
| `span.mam-implicit-maqaf` | a joined pair without a printed maqaf | a word boundary |

## Sheet markup

```
body[data-active-module="voices"]
  div.sheetsInPanel > … > div.sheetContent > div.text > div.textInner
    section.SheetSource
      div.sheetItem.segment[data-node]
        div.he > div.ref > a   +   div.sourceContentText
        div.en > div.ref > a   +   div.sourceContentText
    section.SheetOutsideText   > div.sheetItem.segment.enOnly > div.en > div.sourceContentText
    section.SheetOutsideBiText > div.sheetItem > div.he|div.en > div.sourceContentText.outsideBiText
```

No `data-ref`, no `.contentSpan`.

The four-letter name is printed in full with its vowels (`יְהֹוָה`; after a prefix `לַיהֹוָה`).

## What Sefaria handles itself (never interfere)

- A click on a segment opens the sidebar; Enter or Space on a focused segment does the same.
- A document-level `copy` handler rewrites the clipboard (it appends the source).
- A `mouseup` handler acts on the selection.
- Escape closes a panel.
- A `color=dark` cookie switches on a handful of leftover `.dark` rules. No control sets it and
  SES never does; dark mode must still look right if a visitor has it.
- An assistant widget (`lc-chatbot`) renders in a closed shadow tree that page styles cannot reach.
  It sits in the bottom corner on the end side and may open by itself on a first visit, when it
  lies over the verse numbers of a 1280-pixel window; a cookie notice may sit in the bottom
  corner on the start side. Chant-along's bar is at the bottom center, clear of both, and its
  verse button moves to the verse's other margin, or hides, where something outside the panel
  covers its spot.
- Sefaria sometimes opens a pop-up of its own over the text (`#interruptingMessageBox`, closed
  with `#interruptingMessageClose`), a few seconds after the text is there. SES leaves it
  alone; the live tests wait for it and close it as a reader would.

The fixtures in `test/fixtures/` reproduce this tree and these handlers by hand and log each
event, so the suites can prove SES swallowed none.

## Verse numbers

Because Sefaria writes each verse number's place once (above), anything that makes the text
taller or shorter after that leaves the numbers and the connection dots where the verses used
to be. A transliteration line under every verse does it on every page, a page loaded with the
module already on included; a font switched on while the page is open does it wherever its
lines wrap differently.

`src/sefaria/layout.js` is the remedy. A module that has changed the height of the text calls
`SES.sefariaLayout.changed()`, and Sefaria is told the one way it listens: a `resize` event on
the window, at most one in 150 ms and always one after the last change. Sefaria's own code then
puts the numbers back. A `resize` event sent from an extension's script is handled like a real
one in both engines.

- It is the only thing SES sends the page (`CLAUDE.md`, *Sefaria keeps working*, rule 4).
- A module calls it only when a height really changed. Sefaria may redraw verses when it
  measures; the adapter then reports them `changed`, and a module that answered every redraw
  with another signal would never stop.
- Modules that only color or light the text (dark mode, vowel colors, chant-along) never call
  it.
- The chant-along verse button listens for `resize` to find its place again, so it follows
  too.
