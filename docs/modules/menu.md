# The settings button (`src/modules/menu/`)

The extension's logo after Sefaria's "A" (text settings) in the bar at the top of each text
panel. Pressing it drops down the toolbar popup's list: four tabs, Look, Read, Listen and More,
with a switch for each tool, the font list, the quick choices and "All options". It is the one
module that starts on, and its own switch, "Settings button" under More, takes it off the page.

## Files

| File | Runs in | Does |
|---|---|---|
| `def.js` | everywhere | declares the module: `defaultOn: true`, and one option, `intro` (a `bool`, on until the one-time note has been read) |
| `module.js` | content script | draws a button per bar, the drop-down and the one-time note in SES's own layer, places them, opens and closes |
| `background.js` | background | answers `ses:ui-css` and `ses:open-options` |
| `src/sefaria/bars.js` | content script | the bar's selectors (`docs/sefaria-adapter.md` → *The reader bar*) |
| `src/ui/quick-panel.js` | popup and content script | the tabs and their rows, one copy for the popup and the page |
| `src/lib/logo.js` | content script | the logo as four shapes |

## Where the button goes

Nothing is put inside Sefaria's bar. The button is a `<button>` in the module's layer
(`SES.layer.mount('menu', css)`: one `<div data-ses="menu">` on `<html>` with a shadow root),
fixed over the free space beside the "A" and moved there with a `transform`.

- `SES.sefariaBars.list()` gives each main panel's bar and its "A". One button per bar: two
  panels, two buttons. A panel that shows no text (a table of contents) has no "A" and gets no
  button; neither does the side column, a source sheet, the home page or a topic page. The
  toolbar button works on all of those as before.
- The button is 28 px and goes on the outer side of the "A": after it where the "A" is in the
  end half of the bar, before it where Sefaria's Hebrew interface mirrors the bar. It stays at
  most 10 px from the "A", and closer when there is less room (a phone leaves 30 px).
- It is placed again when the window changes size, when a bar changes size (`ResizeObserver`
  in `bars.js`), and when Sefaria adds or removes elements (`SES.adapter.watchStructure`). The
  bar does not move when the text scrolls, so nothing listens for scrolling.
- **It steps aside.** All of Sefaria's app is one stacking layer under SES's, so a control
  drawn beside Sefaria's would lie on top of anything Sefaria opens over the bar: its pop-up,
  its menus, its assistant (which covers a phone's whole window). Before the button is shown,
  `SES.layer.covered()` asks what is drawn at its spot; if the topmost thing there that is not
  ours is outside the bar, the button, its note and its list are hidden. Sefaria adding or
  removing an element triggers the look at once; something it only shows or hides does not, so
  the module also looks again when the person moves the pointer, presses a key or moves the
  focus, at most every 400 ms.

## The drop-down

A press (mouse, touch, Enter or Space) opens it; the logo again, Escape, a press anywhere else
or the focus moving to Sefaria's page closes it. Escape puts the focus back on the logo.

- The tabs and rows are drawn by `SES.quickPanel.render(rows, settings, env)`, the same call the
  popup makes, so the two cannot drift. A change is stored with `SES.settings.setModule` and reaches
  the page the way a change from the popup does; the open list is redrawn from
  `SES.settings.onChange`, keeping the focus on the same control (`SES.ui.keepFocus` with the
  shadow root).
- It is styled by the popup's own stylesheet, `src/ui/ui.css`. A content script cannot read a
  packaged file that is not web-accessible, and nothing in SES is, so the first time a list
  opens the module sends `ses:ui-css` and the background answers with the file's text, which
  goes into the shadow root as a `<style>`. `ui.css` sets its tokens on `:root, :host`, and its
  popup rules are under `.popup`, so one sheet serves both places.
- Light, and dark while SES's dark mode is on for the page (`.ui-dark`, from `ctx.isDark()`
  and the `theme` event). It does not follow the device by itself: the page it sits on does
  not either.
- "All options", under More, sends `ses:open-options`; the background calls
  `runtime.openOptionsPage`. Under it is `SES.ui.brandLine()`, the same line the popup carries.
- The list sits right after its button in the shadow root, so Tab goes from the button into
  it. It is a `role="dialog"` named like the button; the button carries `aria-haspopup`,
  `aria-expanded` and, while open, `aria-controls`. On a short window the list scrolls.

## The tabs

`src/ui/quick-panel.js` draws them for the popup and for the list on the page.

| Tab | Holds |
|---|---|
| Look | dark mode, the Hebrew font |
| Read | vowel colors, transliteration |
| Listen | chant-along |
| More | the "Settings button" switch, "All options", the brand line |

- A module is listed under the tab its `def.js` names (`section`). A tab with no module this
  browser can run is left out; More is always there.
- **The dot.** A tab that holds a tool that is switched on carries a dot, so nothing is hidden
  by being on another tab. The dot is for the eye; the tab's name then reads "Read (a tool is
  on)", and its tooltip says the same. More never carries one: its switch is the settings
  button itself, which is always on where its own list is seen.
- **Which tab opens.** The host hands the panel `env.state`, and the panel keeps the open tab
  there. The list on the page opens on the tab last used on that page, for as long as the page
  lives; nothing is stored. The toolbar popup opens on the first tab every time.
- **Markup.** A `role="tablist"` of `<button role="tab">` with `aria-selected` and
  `aria-controls`, and one `role="tabpanel"` per tab, `aria-labelledby` its tab. Every section
  is drawn; only the open one is shown, so opening a tab reads nothing and waits for nothing.
- **Keyboard.** Only the open tab is a Tab stop. Left and Right open the tab before and after
  (the other way round where the row runs right to left, read from the row's own direction)
  and go round at the ends; Tab goes on into the open section. There is no Home or End: on
  Sefaria's page they would also scroll the text, and SES cancels no key.
- A redraw (any setting changed anywhere) keeps the open tab and the focus.
- The list on the page is placed again when another tab is opened (`env.changed`), because
  the sections differ in height.

The logo is drawn from `SES.logo.SHAPES` with `createElementNS`, because the page cannot be
handed the icon file. A unit test fails when those shapes differ from
`icons/ses-icon-small.svg`.

## The one-time note

On a new install a small note points at the first button: what the logo is, and that the
button can be hidden from the list it opens. "Got it", opening the list, or Escape while the
focus is in the note ends it, and `intro: false` is stored, so it does not come back on that
browser or on any other the settings sync to. It is a `role="status"` box, never a wall: it
takes no focus, covers nothing of the bar, and hides whenever the button does.

## What it must never do

- Take a press, a key or a selection from Sefaria: every listener is passive and on the
  bubbling phase, none calls `preventDefault` or `stopPropagation`, and a press outside the
  list closes it *and* does whatever it does on Sefaria's page.
- Act on an event a script made: the buttons check `isTrusted`.
- Stay on top of something of Sefaria's (above).
- Leave anything behind: switched off, the layer element is removed, and with it every node,
  style and listener.

## Tests

`test/e2e/menu.mjs`, on the fixture: a new install shows the button beside the "A" and the
note; one panel and two; 1280, 924 and 390 px; the Hebrew interface; open and close by mouse
and by keyboard; the four tabs by mouse and by arrow keys, the dot, the tab remembered for one
page; a switch pressed in the list changes the page; "All options" opens the options page; light and dark; Sefaria's pop-up arriving and going; more text loading; the side
column; and switched off without a reload, nothing left. With `--live` the same placement
checks run on sefaria.org, after waiting for Sefaria's pop-up.
