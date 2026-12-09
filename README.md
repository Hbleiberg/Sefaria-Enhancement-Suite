# Sefaria Enhancement Suite

Optional reading tools for [Sefaria](https://www.sefaria.org), as a browser extension for
Chrome, Edge and Firefox. Each tool is a module you switch on by itself; with everything off,
Sefaria is exactly as Sefaria made it.

**Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by,
or produced by Sefaria.**

Powered by [IvritSuite](https://ivritsuite.com). Free software under the GNU General Public
License, version 3.

## What it does

| Module | What you get |
|---|---|
| **Dark mode** | A dark page for texts and sheets: on, off, or following your device. |
| **Hebrew font** | Read Hebrew text in one of seventeen fonts (print, Torah and cursive), or in a font you upload. Sefaria's own font stays one click away. |
| **Vowel colors** | Color each letter by its vowel: the letter itself, a highlight behind it, or an underline. Two color schemes, and every color can be changed. |
| **Trope colors** | Color each word of a chanted verse by its trope phrase (sof pasuk, etnachta, zakef katon, segol, revia, geresh, and the rare marks), with a key of the seven phrases, or by its own trope mark, choosing which of the twenty-six to color. Either shows as a highlight or an underline, and the marks are named in the Ashkenazi or the Sephardi tradition. Every color can be changed, and vowel colors can be shown at the same time. |
| **Transliteration** | See how the Hebrew is read, in Latin letters, under each verse that has vowels. Five styles (Modern Israeli, Ashkenazi, two academic ones, and syllables with the stress marked), three sizes, and Adonai or Hashem for the four-letter name. |
| **Chant-along** | On a page of the Torah, press play on a verse and hear it chanted while each Hebrew word lights as it is sung. Repeat a verse, change the speed, read on. The recordings are [PocketTorah](https://github.com/rneiss/PocketTorah)'s (© Russel Neiss & Rabbi Charlie Schwartz, CC BY-SA 4.0, Reform melody). |
| **Copy or print verses** | Choose verses from the text you have open and get a clean sheet for class: with or without vowels and trope, with the vowel and trope colors, the translation, the transliteration, lines to write on, a heading, a link back to Sefaria, and a “לגניזה” note when God's name is on the page. Copy it into a document, colors included, or print it. |

Every reading tool is off when you install. Use the toolbar button to switch one on: its list
has five tabs, **Look**, **Read**, **Listen**, **Share** and **More**, with each tool's short settings, and
**All options** under More opens the rest. The tools can also be switched from a small button beside
Sefaria's text settings (the extension's logo, after the "A"), and that button can itself be
switched off: it is the **Settings button** switch in the same list. Settings sync with your browser account if you use one;
nothing is sent to anyone else. The one thing the extension fetches is a recording, after you
press play. See [PRIVACY.md](PRIVACY.md).

## Install from source

You need Node 22 or newer.

```
npm ci
npm run build
```

This writes three folders: `dist/chrome`, `dist/edge` and `dist/firefox`.

**Chrome.** Open `chrome://extensions`, switch on *Developer mode*, choose *Load unpacked* and
pick `dist/chrome`.

**Edge.** Open `edge://extensions`, switch on *Developer mode*, choose *Load unpacked* and pick
`dist/edge`.

**Firefox.** Open `about:debugging#/runtime/this-firefox`, choose *Load Temporary Add-on…* and
pick `dist/firefox/manifest.json`. A temporary add-on is removed when Firefox closes. (Or run
`npx web-ext run --source-dir dist/firefox`.)

Then open any text on sefaria.org and click the extension's toolbar button.

## Check it yourself

After loading, these should all be true:

1. With every module off (the **Settings button** switch too), a Sefaria page looks and behaves
   as it does without the extension.
2. Switching a module on in the popup changes the open page at once, with no reload.
3. Switching it off puts the page back.
4. Clicking a verse still opens Sefaria's sidebar; copying text still adds Sefaria's source line;
   Escape still closes a panel.
5. Tab reaches every control in the popup and options page, and each shows a focus ring; in
   the popup, Left and Right move between its five tabs.
6. With your browser set to Hebrew, the popup and options page are in Hebrew.
7. Hebrew font: pick a font in the popup and the Hebrew changes while the English does not.
8. Vowel colors: each letter takes its vowel's color; switch vowels off in Sefaria's own text
   settings and the colors go, switch them on and they return.
9. Trope colors: on Genesis 1, the words up to the etnachta share one color and the rest of
   the verse another; switch cantillation off in Sefaria's text settings and the colors go,
   switch it on and they return. Psalms is not colored. Color by "Individual trope", uncheck all
   but tipcha under "Choose trope marks": only the tipcha words keep a color.
10. Transliteration: a line of Latin letters sits under each Hebrew verse; selecting and copying
   a verse gives the verse without that line.
11. Copy or print verses: under Share, switch it on and press **Choose verses…**. A page opens
   beside the Sefaria tab with its verses; untick one and the heading changes; press **Copy**
   and paste into a document: the verses come with their colors and their font. Genesis 1 holds
   God's name, so its sheet opens with “לגניזה”.

## Develop

```
npm run check                                   # build, unit tests, web-ext lint
npm run e2e:chromium                            # needs Playwright
FIREFOX_BIN=/path/to/firefox npm run e2e:firefox
npm run package                                 # zips in dist/artifacts
```

- How it is built: [docs/architecture.md](docs/architecture.md)
- What SES knows about Sefaria's pages: [docs/sefaria-adapter.md](docs/sefaria-adapter.md)
- Tests: [docs/testing.md](docs/testing.md)
- Releasing, and the Edge checklist: [docs/release.md](docs/release.md)
- Fonts, data and their licenses: [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)
- Store listing drafts: [store/](store/)

The build copies source files as they are; nothing is minified. The one bundled library
(`src/vendor/`) is rebuilt with `npm run vendor`.

## Feedback

Use **Send feedback** under More in the popup, or write to Harrison@IvritSuite.com.
