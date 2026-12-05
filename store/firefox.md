# Firefox Add-ons (AMO) listing (draft)

Written from what version 0.1.0 does. The maintainer uploads; nothing here is submitted by a
session. Package: `dist/artifacts/ses-firefox-<version>.zip` (`npm run package`).

## Before submitting

- **The name.** "Sefaria Enhancement Suite" uses Sefaria's name. Ask Sefaria in writing first.
  The fallback is "Enhancement Suite for Sefaria": change `extName` in both `_locales` files.
- **Source code is required** for this add-on, because one file in it is bundled (see below).
- `npm run check` must show `web-ext lint` with 0 errors and 0 warnings.

## Listing

**Name** (from the package): Sefaria Enhancement Suite

**Add-on URL (slug):** `sefaria-enhancement-suite`

**Summary** (250 characters at most):
Optional reading tools for Sefaria: dark mode, a choice of seventeen Hebrew fonts, color-coded vowels and transliteration. Each tool is switched on by itself, and nothing is collected.

**Description (English):**

```
Sefaria Enhancement Suite adds optional reading tools to Sefaria's texts and source sheets. Each tool is switched on by itself from the toolbar button, and with everything off Sefaria is exactly as Sefaria made it.

WHAT YOU GET

• Dark mode. A dark page for texts and sheets: on, off, or following your device. It is dark from the first moment a page opens, with no white flash.

• Hebrew font. Read the Hebrew in one of seventeen fonts: print fonts, Torah-scroll (STaM) fonts and cursive ones, including Ezra SIL, Keter Aram Tsova, Frank Ruhl Libre, Noto Rashi Hebrew and a font made for dyslexic readers. You can also add a font of your own, and Sefaria's own font stays one click away.

• Vowel colors. Each letter is colored by the vowel it carries, so a kamatz, a segol or a shva is easy to spot. Show the color on the letter, as a highlight behind it, or as an underline. Two color schemes are included, and every color can be changed.

• Transliteration. A line of Latin letters under each verse that has vowels shows how it is read. Five styles: Modern Israeli, Ashkenazi, two academic styles (SBL and Brill), and syllables with the stress marked. Choose the size, and whether the four-letter name is written Adonai or Hashem.

The tools work together, in the main text, in the sidebar and on source sheets, and they follow Sefaria's own settings: switch vowels off in Sefaria and the colors and transliteration go with them.

MADE FOR THE CLASSROOM

It was built by a teacher, for teaching Hebrew reading and Torah: put a verse on the board in a clear font, color the vowels, and show the transliteration for the students who need it.

SEFARIA KEEPS WORKING

Clicking a verse still opens Sefaria's sidebar, copying still copies what Sefaria copies, and every keyboard shortcut still works. The extension adds nothing to Sefaria's text itself.

PRIVATE

Nothing is collected. No analytics, no accounts, no tracking. The extension makes no network requests of its own; everything it needs, fonts included, is inside it. Your settings stay in your browser's own storage, and a font you add stays on your device.

It works only on www.sefaria.org, www.sefaria.org.il and voices.sefaria.org.

Available in English and Hebrew. Free, and open source under the GNU General Public License, version 3.

Powered by IvritSuite (https://ivritsuite.com).

Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by, or produced by Sefaria.
```

**Summary (Hebrew):**
כלי קריאה לבחירה לאתר ספריא: מצב כהה, שבעה־עשר גופנים עבריים, ניקוד צבעוני ותעתיק. כל כלי מופעל בנפרד, ושום מידע אינו נאסף.

**Description (Hebrew):**

```
Sefaria Enhancement Suite מוסיף כלי קריאה לבחירה לטקסטים ולדפי המקורות של ספריא. כל כלי מופעל בנפרד מכפתור סרגל הכלים, וכשהכול כבוי ספריא נשארת בדיוק כפי שהיא.

מה מקבלים

• מצב כהה. דף כהה לטקסטים ולדפי מקורות: פעיל, כבוי, או לפי המכשיר. הדף כהה מהרגע הראשון, בלי הבזק לבן.

• גופן עברי. קריאת העברית באחד משבעה־עשר גופנים: גופני דפוס, גופני סת״ם וגופני כתב יד, ובהם Ezra SIL, כתר ארם צובא, פרנק־ריהל, רש״י וגופן המותאם לדיסלקציה. אפשר גם להוסיף גופן משלכם, והגופן של ספריא נשאר במרחק לחיצה.

• צביעת ניקוד. כל אות נצבעת לפי התנועה שלה, כך שקל לזהות קמץ, סגול או שווא. הצבע יכול להופיע על האות, כהדגשה מאחוריה או כקו תחתון. יש שתי ערכות צבעים, ואפשר לשנות כל צבע.

• תעתיק. שורה באותיות לטיניות מתחת לכל פסוק מנוקד מראה איך קוראים אותו. חמישה סגנונות: ישראלי מודרני, אשכנזי, שני סגנונות אקדמיים (SBL ו־Brill), והברות עם סימון ההטעמה. אפשר לבחור גודל, ואם שם ההוויה ייכתב Adonai או Hashem.

הכלים פועלים יחד, בטקסט הראשי, בחלונית הצד ובדפי מקורות, ומתאימים את עצמם להגדרות של ספריא: כשמכבים את הניקוד בספריא, גם הצבעים והתעתיק נעלמים.

נבנה בשביל הכיתה

את התוסף בנה מורה, להוראת קריאה עברית ותורה: להציג פסוק על הלוח בגופן ברור, לצבוע את הניקוד ולהראות תעתיק לתלמידים שצריכים אותו.

ספריא ממשיכה לעבוד

לחיצה על פסוק עדיין פותחת את חלונית הצד של ספריא, העתקה עדיין מעתיקה את מה שספריא מעתיקה, וכל קיצורי המקלדת פועלים. התוסף אינו מוסיף דבר לטקסט של ספריא עצמו.

פרטיות

לא נאסף דבר. אין ניתוח שימוש, אין חשבונות ואין מעקב. התוסף אינו שולח בקשות רשת משלו; כל מה שהוא צריך, כולל הגופנים, נמצא בתוכו. ההגדרות נשמרות באחסון של הדפדפן, וגופן שהוספתם נשאר במכשיר שלכם.

התוסף פועל רק באתרים www.sefaria.org,‏ www.sefaria.org.il ו־voices.sefaria.org.

זמין בעברית ובאנגלית. חינמי, בקוד פתוח לפי הרישיון GNU GPL גרסה 3.

מופעל על ידי IvritSuite ‏(https://ivritsuite.com).

Sefaria Enhancement Suite הוא מיזם עצמאי. הוא אינו קשור לספריא, אינו נתמך על ידה ואינו מופק על ידה.
```

**Categories:** Appearance; Language Support (Firefox for desktop only: the add-on is not
offered for Android in this release).

**Tags:** hebrew, torah, dark mode, fonts, accessibility

**License:** GNU General Public License v3.0 only.

**Privacy policy:** paste the text of `PRIVACY.md`.

**Support email:** Harrison@IvritSuite.com · **Homepage:** https://ivritsuite.com

**This add-on is experimental:** No. **Requires payment:** No.

## Data collection

The manifest declares `"data_collection_permissions": { "required": ["none"] }`, and that is
what the code does: no request leaves the browser, and nothing about the user or their reading
is stored outside the browser's own extension storage. Re-read this whenever a request, a
permission or a stored value is added (`CLAUDE.md`, rule 7).

Minimum version: Firefox 149 (`strict_min_version`), the first where every vowel-color look is
drawn.

## Screenshots

Take these at 1280×800 from `dist/firefox` loaded unpacked, on https://www.sefaria.org/Genesis.1?lang=bi
with Sefaria's cookie notice and any fundraising banner closed. A screenshot shows Sefaria's own
page, so its header is in the picture; do not add Sefaria's logo to any promotional image.

1. Vowel colors (letter look) with Ezra SIL, light page.
2. Dark mode with vowel colors.
3. Transliteration under each verse (Modern Israeli).
4. A Torah-scroll font (Shlomo Stam) on a Hebrew-only page.
5. The popup open over the page, showing the four tools.
6. The options page: the font list or the color pickers.

## Source code upload

Upload the repository at the release commit (a zip without `node_modules`, `dist` and
`test/e2e/out`). One file in the package is machine-made: `src/vendor/hebrew-transliteration.js`,
the npm packages `hebrew-transliteration` 2.9.1 and `havarotjs` 0.25.2 (both MIT) bundled into
one unminified file by esbuild. Every other file is shipped exactly as written.

## Notes to the reviewer

```
Build (Node 22 or newer, npm 10 or newer; Linux, macOS or Windows):

    npm ci
    npm run build-for-amo

This runs scripts/build-vendor.mjs (esbuild, version pinned in package-lock.json; no
minification) to rebuild src/vendor/hebrew-transliteration.js from
scripts/vendor/hebrew-transliteration.entry.mjs and the two pinned npm packages, then
scripts/build.mjs, which merges manifest/base.json with manifest/firefox.json and copies the
source files unchanged into dist/firefox, whose files are byte for byte those in the
uploaded package.
"node scripts/build-vendor.mjs --check" confirms the committed vendor file equals a rebuild.

No remote code, no eval, no network requests. The scripting permission is used for two things:
scripting.registerContentScripts for the dark-mode style sheet (so it applies at document_start
only while dark mode is on), and scripting.executeScript with the bundled vendor file, into a
Sefaria tab, only when transliteration is switched on.

Fonts reach the page as bytes through the FontFace API; nothing is listed under
web_accessible_resources.

How to test:
1. No account, sign-in or payment is needed, on Sefaria or in the extension.
2. Open https://www.sefaria.org/Genesis.1?lang=bi . With the extension just installed the page is unchanged: every tool is off.
3. Click the extension's toolbar button. Four tools are listed.
4. Dark mode: choose "On". The open page turns dark at once. Reload: it is dark from the first paint. Choose "Off": the page is as before.
5. Hebrew font: switch it on and pick a font from the list (for example "Shlomo Stam"). The Hebrew text changes font; the English does not.
6. Vowel colors: choose "Letter". Each Hebrew letter takes the color of its vowel. "Highlight" and "Underline" show the same colors another way.
7. Transliteration: switch it on. A line of Latin letters appears under each Hebrew verse. Pick another style in the list and the lines change.
8. Open Sefaria's own text settings (the "A" button at the top of the text) and switch vowels off: the colors and the transliteration go, because there are no vowels to read. Switch them back on and both return.
9. Click a verse: Sefaria's sidebar opens as usual. Press Escape: it closes.
10. Open https://voices.sefaria.org/sheets/333332 : the same tools work on a source sheet.
11. "All options" in the popup opens the settings page: the font list with samples and "Upload your own font", a color for each vowel, the transliteration sample, and "Back up settings" (export and import a JSON file).
12. Switch every tool off: the page is exactly as it was.

Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by, or produced by Sefaria.
```

## The line every listing carries

Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by, or produced by Sefaria.
