# Chant-along (`src/modules/chant/`)

On a reader page showing one of the five books of the Torah, plays PocketTorah's recording of
a verse and lights each Hebrew word as it is sung. Ported in behavior from the karaoke in
IvritSuite's Torah Trainer, with one stricter rule: **a wrong word lit is worse than none**, so
a verse lights word by word only where its timings are known to fit the words on the page.

Scope: the reader's main panels, Genesis to Deuteronomy. Not haftarot, sheets or the sidebar.

## Files

| File | Runs in | Does |
|---|---|---|
| `def.js` | everywhere | the declaration: `look`, `loopPause`, `source`, `speed`, `follow`, `cont` |
| `module.js` | Sefaria's pages | follows the adapter's blocks, paints the highlight, places the verse button, scrolls |
| `player.js` | Sefaria's pages | the one `Audio` object and the state that follows it; draws nothing |
| `ui.js` | Sefaria's pages | the player bar and the verse button, inside SES's layer |
| `provider-pockettorah.js` | Sefaria's pages | finds the recording and timings for a verse |
| `background.js` | background | reads a timing file out of the package; passes the shortcut on to the tab |
| `options.js` | options page, the Listen tab | speed and the two switches; on the options page also the shortcut line and the note |
| `src/lib/chant.js` | everywhere | pure: reference parsing, decoding the table, word-at-time search, the style rules |
| `src/core/layer.js` | Sefaria's pages | SES's own layer on the page (below) |
| `data/pockettorah/` | package | the timing table and its license |

## What costs nothing

With the module on, a page that shows no Torah verse gets nothing: no layer, no listener, no
style. At the first playable block the module creates its highlights, its layer and its
listeners. **No request leaves the browser until a trusted press** on one of SES's controls or
the shortcut: the `Audio` object is created with `preload = 'none'` and is given its address
only in `load()`. Timing files are read from the package (a message to the background), never
from the network.

## The request

One kind: `GET https://raw.githubusercontent.com/rneiss/PocketTorah/<commit>/data/audio/<file>.mp3`,
made by the browser's media element, with range requests as the listener seeks. `<commit>` is
pinned in `src/lib/chant.js` (`COMMIT`) and equals `scripts/chant-sources/SOURCE.json`; a unit
test holds them together, so a later change to a recording cannot put the words out of step.

GitHub receives what any media request carries: the IP address, the browser's identification,
`Referer: https://www.sefaria.org/` (the site, not the page: Sefaria sends no referrer policy
and the browser trims a cross-origin referrer to the origin) and the file asked for. No cookie.
The end-to-end suite reads all of this from a stand-in host.

No host permission is needed for a media element's request, and none is asked for. The
`Audio` object never sets `crossOrigin`: one engine refuses a content script's sound outright
when it does, and the player never reads the samples.

## The timing table

`data/pockettorah/index.json` lists the 54 parashot (`{ id, file, book, from, to }`); one file
per parasha holds its seven aliyot:

    { "v": 1, "id": "Bereshit", "book": "Genesis", "aliyot": [
      { "n": 1, "audio": "Bereshit-1.mp3", "chapters": [[1, 1, 31], [2, 1, 3]], "end": 44950,
        "verses": [[203, 132, 66, …], 902, …] } ] }

Times are centiseconds. A verse is either a list (its first word's onset, then the step to each
later word) or a bare number (its start only: the verse plays and is lit as a whole). `end` is
where the last verse ends when that is known. `chapters` are runs `[chapter, first, last]`; a
verse the recording stops short of is simply absent from them (Genesis 28:4 is the one case:
PocketTorah's Toldot 6 file ends as that verse begins), and the player answers "no recording
for this verse". `SES.chant.decodeParasha` refuses anything that is not exactly this shape.

**At run time a verse is lit word by word only when the number of Hebrew words on the page
equals the number of onsets** (`SES.hebrew.wordSpans(SES.spoken(block))`): another Hebrew
edition chosen in Sefaria, or a page that differs by a word, falls back to the whole verse.
Words are counted as transliteration counts them: the ketiv is skipped, each side of a maqaf is
a word.

### How it is built

`node scripts/build-chant-data.mjs` writes the table from committed files only
(`scripts/chant-sources/`): PocketTorah's marks (`labels.json`), its aliyah table, the word
count of every verse (`words.json`) and `corrections.json`. `--check` (part of `npm run check`)
fails when the shipped table differs from a rebuild; `--fetch` is the one step that touches the
network (PocketTorah's repository at one commit, and Sefaria's text for the counts) and is run
by a developer, rarely. The build fails unless every aliyah's marks, after corrections, match
its words one to one.

A verse keeps its word timings only when nothing casts doubt on it. It is written as a bare
start when: two of its marks are under 80 ms apart (`short`), two are over 8 s apart (`long`),
a mark does not come after the one before (`order`), it is in an unheard repair (`unheard`) or
in a `demote` entry (`listed`). `short` and `long` are signs, not proofs (a joined pair sung
quickly and the shalshelet of Genesis 39:8 give them too), so a verse inside a `heard: true`
entry passes them; `order` is never passed. `--report` prints every such verse.

## The audit

PocketTorah's marks were placed by hand, one per word, and are wrong in places: a mark too
many, a word with none, a stretch where each mark stands one word out. `scripts/audit/` finds
those places and writes the smallest repair for each. It is a developer tool; nothing in it
ships.

Two kinds of evidence, both committed under `scripts/chant-sources/audit/` so that the decision
can be re-run without audio or a model:

- **`pauses.json`, `screen.json`** (`audit-chant.mjs measure`, needs ffmpeg and the MP3s). The
  marks sit in the silence just before a word, so a verse's first mark sits in the breath
  before the verse. `screen.json` holds, for all 378 recordings, how many verse starts have a
  breath at their mark and which have it at a neighboring mark instead (the sign of marks
  standing a word out). Recordings flagged there are aligned.
- **`alignment.json`** (`scripts/audit/align.py`, then `audit-chant.mjs collect`). Word onsets
  by CTC forced alignment of the recording against the verse's consonants, with the model and
  revision named in the file. It needs Python with torch, torchaudio and transformers, and is
  only run for recordings with a known problem: a count that does not match, a `short`, `long`
  or `order` verse, or a flag from the screen.

`audit-chant.mjs decide` matches marks to machine onsets (`reconcile.mjs`: a dynamic-programming
match in which one disagreeing word is never worth an edit, because the model is often a second
out on a single chanted word) and reads the difference as events. An event becomes:

| Outcome | When | In `corrections.json` |
|---|---|---|
| a repair | the count requires it; or it removes a double or out-of-order mark; or the alignment is confident, the stretch is at least 8 words long and each word comes at least 0.4 s closer; or a verse start gains its breath | `edits` (applied), `heard: false` |
| a suggestion | the alignment alone, over a few words: as likely its slip as the marks' | `maybe` (not applied), `edits: []`, `heard: false` |
| a doubt | no edit fits, but a verse's marks disagree with the alignment for four words running or through most of the verse; or the build's `short` or `long` check holds the verse back and nothing above explains it | `edits: []`, `heard: false` |
| nothing | anything smaller | listed in `AUDIT.md` as alignment noise |

Edits name positions in the recording's original list of marks: `delete` (a mark that is no
word), `insert` (a word with no mark; its onset is the alignment's), `set`, `end` (the last mark
is the end of the last word). A lone mark at 0:00 or a last mark that is the end of the last
word belongs to no verse: its entry has `verses: null` and no `heard`, and holds nothing back.

**A person's ear is the last gate.** Every repair, suggestion and doubt starts with
`heard: false`, and the build lights its verses as a whole until that changes.
`audit-chant.mjs page --out <file>` writes the listening page: each stretch plays from
PocketTorah with its words lighting, in both versions where there are two. From the answers:

- right as repaired → `heard: true`;
- a suggestion that is right → move `maybe` to `edits`, `heard: true`;
- the original marks are right → `edits: []`, drop `maybe`, `heard: true`;
- neither → leave `heard: false` (the verse stays lit as a whole), or correct the edits by hand
  and add `"by": "hand"` so that `decide` keeps the entry as it is.

`decide --write` rewrites `corrections.json` and `audit/AUDIT.md` and keeps every `heard` whose
entry is unchanged, every `by: hand` entry, and every `demote`, `missing` and `note`. `missing`
names the last verses of an aliyah that its recording does not contain.

Nothing in the audit is copied from IvritSuite's repository (its license does not mix with this
one); its list of known problem aliyot was used as a pointer to which recordings to align.

## The player (`player.js`)

One `Audio` object, owned by the content script and never placed in the page. States: `idle`,
`loading`, `playing`, `paused`, `gap` (between repeats of a looped verse), `blocked` (the
browser refused to start sound; the bar says to press Play), `error` (`data`, `audio` or `none`;
shown in the bar, the module stays on, and Play tries again).

- It seeks inside the aliyah's file; a verse ends where the next begins. Inside one recording
  the next verse needs nothing done to the sound; at the end of a recording it asks the
  provider for the verse after and loads the next file, stopping at the end of a book.
- The highlight follows `timeupdate`, plus a frame loop only while playing and visible. Within
  0.3 s of a verse's end a timer takes over, so a loop or a stop lands on the boundary.
- Loop repeats the verse after a pause of 0, 0.5, 1 or 2 s. Speed is 0.5 to 1.5.
- A decode error while the recording keeps advancing is ignored (one engine reports it when no
  sound device answers).

## On the page

- **SES's layer** (`src/core/layer.js`): one `<div data-ses="chant">` appended to `<html>`,
  outside Sefaria's app, with an open shadow root holding the module's own stylesheet. It is
  the only element the module adds, and teardown removes it. The adapter's observer ignores it.
- **The bar** (`ui.js`): a toolbar at the bottom center: previous verse, play/pause, next
  verse, the verse's name, repeat, speed, close; a status line (`role="status"`); and the
  credit. Handlers act only on trusted events. The row of controls may wrap: where the bar
  would be wider than the screen (a phone, or a long verse name), repeat, speed and close move
  to a second row and sit at its end, so no control is ever off the edge. On a wide screen it
  stays one row.
- **The verse button**: one small play button, placed from the verse's position on screen under
  Sefaria's verse number (beside it for a one-line verse), on hover or focus. When something
  outside the panel lies over that spot (Sefaria's assistant does, on a mid-sized screen) it
  takes the same place in the verse's other margin, and with that covered too it hides. A
  resting pointer asks again every 400 ms, so a pop-up that opens under it is noticed.
- **The armed verse**: the verse last pressed, tapped or focused. The bar's Play and the
  shortcut start there (the touch and keyboard route); with none, at the first verse in view.
- **The highlight**: two Custom Highlights, `ses-chant-word` (priority 2) and `ses-chant-verse`
  (priority 1), in three looks (background, underline, text color), light and dark, opaque so
  that a sung word reads the same over vowel colors in both engines. Screen only: nothing is
  drawn in print. English is lit as a whole, and only when no Hebrew is shown.
- **Follow along**: when the sung verse leaves view its block is scrolled to the center
  (instantly under reduced motion), and following stops as soon as the reader scrolls by hand
  until the next press. A verse not yet on the page keeps playing; the panel is scrolled once
  so that Sefaria loads it.
- **Sefaria's page is only watched.** One `addEventListener` helper, always `{ passive: true }`,
  never capturing; no `preventDefault` or `stopPropagation`; no attribute, class or style set on
  Sefaria's elements. A unit test reads the module's source for each of these.

## The shortcut

`commands.chant-toggle` in the manifest (suggested key Alt+Shift+P; changeable in the browser's
own shortcut settings). The browser hands it to the background, which sends
`{ type: 'ses:chant-toggle' }` to the active tab. No listener on Sefaria's keys, no permission.
The options page shows the key the browser actually assigned, or says that none is.

## Settings

`look`, `loopPause`, `source` (hidden while there is one source), `speed` (saved as the slider
is released), `follow`, `cont` (continue into the next verse). Loop on or off is not saved.

## The credit

Whenever a PocketTorah recording is loaded the bar shows: "Recording © Russel Neiss & Rabbi
Charlie Schwartz, PocketTorah, CC BY-SA 4.0. Reform melody.", with the project and the license
linked (CLAUDE.md, Recordings rule 9). The message keeps the names in `[[source]]` and
`[[license]]` tokens that `ui.js` turns into links with fixed `https:` addresses.

## A second source

A source is an object in `SES.chantSources` with `locate(key)` resolving to `{ track, at }` or
null; `module.js` asks the chosen source and falls back to PocketTorah for a verse it does not
have, or when it fails. A track is `{ id, source, url, keys, verses, credit() }`; a source with
one file per verse gives a track of one verse that starts at 0 and has no known end (it ends
when the file does).

`src/core/flags.js` holds build flags, all off in a default build, and the `source` option is
hidden while PocketTorah is the only choice. The one flagged source lives in
`flags/totaltorah/`: what it adds, what it asks for, and the list of what must be done before
it may be switched on are in `flags/totaltorah/README.md`. A default build fails on any trace
of it.
