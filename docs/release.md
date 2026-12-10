# Releasing

A release is the maintainer's action. A session prepares it and stops before any upload.

## Steps

1. Bump `version` in `package.json` (the build writes it into each manifest).
2. `npm ci && npm run check` (the check also proves each vendor file equals a rebuild from the pinned packages, and the chant timing table a rebuild from its committed sources).
3. `npm run e2e:chromium` and `FIREFOX_BIN=… npm run e2e:firefox`, then both again with `--live`.
4. `npm run package` → `dist/artifacts/ses-chrome-<v>.zip`, `ses-edge-<v>.zip`, `ses-firefox-<v>.zip`.
5. Walk the Edge checklist below with `dist/edge` loaded unpacked.
6. Upload each zip with the matching text from `store/chrome.md`, `store/edge.md`, `store/firefox.md`.

Only a default build is ever uploaded. A package from `dist/with-<flag>/` is for testing a part
that is not released; what has to be true before one may ship is that flag's own checklist
(`flags/totaltorah/README.md`).

## Minimum versions

| Browser | Floor | Why |
|---|---|---|
| Chrome, Edge | 105 | first version with the CSS Custom Highlight API and `:has()` |
| Firefox | 149 | first version where `::highlight()` draws every look SES uses |

They are set in `manifest/chrome.json`, `manifest/edge.json` (`minimum_chrome_version`) and
`manifest/firefox.json` (`strict_min_version`).

## Mozilla's source-code requirement

Mozilla asks for source when a package contains code that was bundled, concatenated or minified.
SES's own files are shipped as written. Any vendor file (a third-party library built into one
file) is the exception: upload the repository as the source, and say in the reviewer notes that
`npm ci && npm run build-for-amo` rebuilds the vendor file and then `dist/firefox` exactly
(Node 22, npm 10; esbuild is the only tool that transforms anything). Each vendor file's section in
`THIRD_PARTY_LICENSES.md` names its package, version and build script.

## Edge hand checklist

No test opens a real file window or a real color window: the suites hand the control a file
the way the browser would, and check the color grid without the window. The two checks below
marked **From the button on the page** are therefore the only proof of those windows, and are
worth doing once in each of the three browsers before a release, not in Edge alone.

Load: `edge://extensions` → Developer mode → Load unpacked → `dist/edge`.

- [ ] The extension loads with no error or warning on its card.
- [ ] The toolbar popup opens on Look, with five tabs: Look, Read, Listen, Share, More. Every module is listed under one of them, and all are off but "Settings button" (under More); More also shows "Powered by IvritSuite" and "Send feedback".
- [ ] Tab reaches the row of tabs and every control of the open one, each shows a focus ring, Left and Right change the tab, Space or the arrow keys change a control. A tab that holds a tool that is on carries a dot.
- [ ] "All options", under More, opens the options page in a tab; the unofficial line is there.
- [ ] Each tab shows its tools' short settings: "Upload your own font" under Look; the color scheme, "Change colors", the transliteration's size and the name under Read; how the word is shown, the pause, the speed, "Keep going" and "Follow along" under Listen; "Back up settings" under More.
- [ ] In the toolbar popup, "Upload your own font", "Change colors" and "Import settings" each open the options page at their card; "Export settings" saves a file from the popup itself.
- [ ] On https://www.sefaria.org/Genesis.1 the logo sits after Sefaria's "A" at the top of the text, with a note that says what it is; pressing it drops the popup's list down, Escape closes it, and the note does not come back after "Got it".
- [ ] On a sheet on https://voices.sefaria.org the logo sits between Sefaria's "A" and the sheet's "⋯"; it opens the same list, and it moves with the header when the sheet scrolls and is gone once the header is under Sefaria's own.
- [ ] **From the button on the page, the file window.** Under Look, "Upload your own font" opens the file window; pick a font: the list is still open, it names the font, and the page's Hebrew is in it. Under More, "Import settings" opens the file window and loads a file saved with "Export settings".
- [ ] **From the button on the page, the color window.** Under Read, with Vowel colors on, "Change colors" opens thirteen colors; press one, pick a color and close the color window: the list is still open and the page shows the new color. "Reset colors" asks, then puts the scheme's colors back. With Trope colors on, its own "Change colors" does the same with seven colors.
- [ ] With every module off, "Settings button" too, the page looks as it does without the extension.
- [ ] Each module: switch on in the popup with the page open → it applies without a reload; switch off → the page is as before.
- [ ] Dark mode on, then reload: the page is dark from the first paint, with no white flash.
- [ ] Dark mode on "Follow my device": change Windows' color mode and the page follows.
- [ ] Transliteration on: a line of Latin letters appears under each Hebrew verse; change the style in the popup and the lines change; switch vowels off in Sefaria's text settings and the lines go.
- [ ] Chant-along on, on https://www.sefaria.org/Genesis.1?lang=bi : a player bar appears at the bottom; no sound and no request until Play. Point at a verse: a small play button appears under its number; press it and the verse is chanted, each Hebrew word lit as it is sung; the credit names PocketTorah with two links.
- [ ] Alt+Shift+P pauses and plays (if another extension holds that key, `edge://extensions/shortcuts` shows it unassigned: assign one and try again). The options page names the key.
- [ ] While it plays: Repeat repeats the verse; the speed slider changes the speed; switch vowels off and on in Sefaria's text settings and the sound carries on with the highlight back; click a verse and Sefaria's sidebar still opens.
- [ ] A sheet on https://voices.sefaria.org shows the same modules working (chant-along shows nothing there).
- [ ] Click a verse (sidebar opens), select and copy text (Sefaria's source line is still appended), press Escape (panel closes).
- [ ] Options → Export settings, change something, Import the file: the earlier settings return.
- [ ] Switch the browser to Hebrew: popup and options page are in Hebrew, laid out right to left.
- [ ] Remove site access in the extension's details: the popup offers "Allow access".
