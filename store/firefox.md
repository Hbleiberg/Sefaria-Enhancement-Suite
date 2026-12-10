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
Optional reading tools for Sefaria: dark mode, a choice of seventeen Hebrew fonts, vowel and trope colors, transliteration and chant-along for the Torah. Each tool is switched on by itself, and nothing is collected.

**Description (English):**

```
Sefaria Enhancement Suite adds optional reading tools to Sefaria's texts and source sheets. Each tool is switched on by itself from the toolbar button, and with everything off Sefaria is exactly as Sefaria made it. The tools can also be switched from a small button beside Sefaria's text settings, and that button can itself be switched off.

WHAT YOU GET

• Dark mode. A dark page for texts and sheets: on, off, or following your device. It is dark from the first moment a page opens, with no white flash.

• Hebrew font. Read the Hebrew in one of seventeen fonts: print fonts, Torah-scroll (STaM) fonts and cursive ones, including Ezra SIL, Keter Aram Tsova, Frank Ruhl Libre, Noto Rashi Hebrew and a font made for dyslexic readers. You can also add a font of your own, and Sefaria's own font stays one click away.

• Vowel colors. Each letter is colored by the vowel it carries, so a kamatz, a segol or a shva is easy to spot. Show the color on the letter, as a highlight behind it, or as an underline. Two color schemes are included, and every color can be changed.

• Trope colors. Each word of a chanted verse is colored by its trope phrase (sof pasuk, etnachta, zakef katon, segol, revia, geresh, and the rare marks), with a key of the seven phrases, or by its own trope mark, choosing which of the twenty-six marks to color. Either shows as a highlight behind the word or a thick line under it, and the marks can be named in the Ashkenazi or the Sephardi tradition. Every color can be changed, and vowel colors can be shown at the same time.

• Transliteration. A line of Latin letters under each verse that has vowels shows how it is read. Five styles: Modern Israeli, Ashkenazi, two academic styles (SBL and Brill), and syllables with the stress marked. Choose the size, and whether the four-letter name is written Adonai or Hashem.

• Chant-along. On a page of the Torah, press play on a verse and hear it chanted, with each Hebrew word lit as it is sung. Repeat a verse, slow it down, or let it read on. The recordings are PocketTorah's (Reform melody), by Russel Neiss and Rabbi Charlie Schwartz.

• Copy or print verses. Choose verses from the text you have open and get a clean sheet: with or without vowels and trope, with the vowel and trope colors, the translation, the transliteration, lines to write on, a link back to Sefaria, and a “לגניזה” note when God's name is on the page. Copy it into a document, colors included, or print it.

The tools work together, in the main text, in the sidebar and on source sheets, and they follow Sefaria's own settings: switch vowels off in Sefaria and the colors and transliteration go with them.

MADE FOR THE CLASSROOM

It was built by a teacher, for teaching Hebrew reading and Torah: put a verse on the board in a clear font, color the vowels, show the transliteration for the students who need it, and print the verses as a worksheet.

SEFARIA KEEPS WORKING

Clicking a verse still opens Sefaria's sidebar, copying still copies what Sefaria copies, and every keyboard shortcut still works. The extension adds nothing to Sefaria's text itself.

PRIVATE

Nothing is collected. No analytics, no accounts, no tracking. The extension has no server and sends nothing about you anywhere. The one thing it fetches is a recording, and only after you press play in Chant-along: your browser then asks GitHub, where PocketTorah keeps its recordings, for that audio file. Everything else, fonts included, is inside the extension. Verses you copy or print go only to your clipboard or your printer. Your settings stay in your browser's own storage, and a font you add stays on your device.

It works only on www.sefaria.org, www.sefaria.org.il and voices.sefaria.org.

Available in English and Hebrew. Free, and open source under the GNU General Public License, version 3.

Powered by IvritSuite (https://ivritsuite.com).

Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by, or produced by Sefaria.
```

**Summary (Hebrew):**
כלי קריאה לבחירה לאתר ספריא: מצב כהה, שבעה־עשר גופנים עבריים, ניקוד צבעוני, תעתיק וקריאה בטעמים לתורה. כל כלי מופעל בנפרד, ושום מידע אינו נאסף.

**Description (Hebrew):**

```
Sefaria Enhancement Suite מוסיף כלי קריאה לבחירה לטקסטים ולדפי המקורות של ספריא. כל כלי מופעל בנפרד מכפתור סרגל הכלים, וכשהכול כבוי ספריא נשארת בדיוק כפי שהיא. אפשר להפעיל את הכלים גם מכפתור קטן ליד הגדרות הטקסט של ספריא, וגם את הכפתור הזה אפשר לכבות.

מה מקבלים

• מצב כהה. דף כהה לטקסטים ולדפי מקורות: פעיל, כבוי, או לפי המכשיר. הדף כהה מהרגע הראשון, בלי הבזק לבן.

• גופן עברי. קריאת העברית באחד משבעה־עשר גופנים: גופני דפוס, גופני סת״ם וגופני כתב יד, ובהם Ezra SIL, כתר ארם צובא, פרנק־ריהל, רש״י וגופן המותאם לדיסלקציה. אפשר גם להוסיף גופן משלכם, והגופן של ספריא נשאר במרחק לחיצה.

• צביעת ניקוד. כל אות נצבעת לפי התנועה שלה, כך שקל לזהות קמץ, סגול או שווא. הצבע יכול להופיע על האות, כהדגשה מאחוריה או כקו תחתון. יש שתי ערכות צבעים, ואפשר לשנות כל צבע.

• תעתיק. שורה באותיות לטיניות מתחת לכל פסוק מנוקד מראה איך קוראים אותו. חמישה סגנונות: ישראלי מודרני, אשכנזי, שני סגנונות אקדמיים (SBL ו־Brill), והברות עם סימון ההטעמה. אפשר לבחור גודל, ואם שם ההוויה ייכתב Adonai או Hashem.

• קריאה בטעמים. בדף של התורה, לוחצים על הפעלה ליד פסוק ושומעים אותו בטעמים, וכל מילה מוארת בזמן שהיא מושרת. אפשר לחזור על פסוק, להאט, או להמשיך לקרוא ברצף. ההקלטות הן של PocketTorah (נוסח רפורמי), מאת ראסל נייס והרב צ׳רלי שוורץ.

• העתקה או הדפסה של פסוקים. בוחרים פסוקים מהטקסט הפתוח ומקבלים דף נקי: עם ניקוד וטעמים או בלעדיהם, עם צביעת הניקוד והטעמים, התרגום, התעתיק, שורות לכתיבה, קישור חזרה לספריא והערת „לגניזה” כשיש בדף שם ה׳. מעתיקים למסמך, עם הצבעים, או מדפיסים.

הכלים פועלים יחד, בטקסט הראשי, בחלונית הצד ובדפי מקורות, ומתאימים את עצמם להגדרות של ספריא: כשמכבים את הניקוד בספריא, גם הצבעים והתעתיק נעלמים.

נבנה בשביל הכיתה

את התוסף בנה מורה, להוראת קריאה עברית ותורה: להציג פסוק על הלוח בגופן ברור, לצבוע את הניקוד, להראות תעתיק לתלמידים שצריכים אותו ולהדפיס את הפסוקים כדף עבודה.

ספריא ממשיכה לעבוד

לחיצה על פסוק עדיין פותחת את חלונית הצד של ספריא, העתקה עדיין מעתיקה את מה שספריא מעתיקה, וכל קיצורי המקלדת פועלים. התוסף אינו מוסיף דבר לטקסט של ספריא עצמו.

פרטיות

לא נאסף דבר. אין ניתוח שימוש, אין חשבונות ואין מעקב. לתוסף אין שרת והוא אינו שולח עליכם דבר. הדבר היחיד שהוא מוריד הוא הקלטה, ורק אחרי שלחצתם על הפעלה בקריאה בטעמים: אז הדפדפן מבקש מ־GitHub, שם PocketTorah שומר את ההקלטות, את קובץ השמע. כל השאר, כולל הגופנים, נמצא בתוך התוסף. פסוקים שאתם מעתיקים או מדפיסים מגיעים רק ללוח ההעתקה או למדפסת שלכם. ההגדרות נשמרות באחסון של הדפדפן, וגופן שהוספתם נשאר במכשיר שלכם.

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

The manifest declares `"data_collection_permissions": { "required": ["none"] }`: the extension
collects nothing and sends nothing about the user or their reading anywhere; settings stay in
the browser's own extension storage.

It does make one request (`docs/modules/chant.md` → *The request*): in Chant-along, after the
user presses play, an audio element fetches an MP3 from PocketTorah's public repository on
`raw.githubusercontent.com`. That request carries only what any media request carries (IP
address, user agent, a referrer naming Sefaria's site), no cookie, and nothing reaches the
developer. The maintainer's decision is to keep "none" and to state the request plainly in the
notes to the reviewer, asking them to rule. Copy or print verses reads the verses a Sefaria tab shows only
when the user presses "Choose verses…", into the extension's own page in the same browser; they
leave it only for the clipboard or the printer, at the user's press. That is not collection. Re-read this whenever a request, a permission or a
stored value is added (`CLAUDE.md`, rule 7).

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
5. The popup open over the page, showing its five tabs.
6. The options page: the font list or the color pickers.
7. Chant-along playing a verse of Genesis 1, a word lit and the player bar showing.
8. Copy or print verses: the chosen verses, the choices and the preview of the sheet, with vowel colors.

## Source code upload

Upload the repository at the release commit (a zip without `node_modules`, `dist` and
`test/e2e/out`). One file in the package is machine-made: `src/vendor/hebrew-transliteration.js`,
the npm packages `hebrew-transliteration` 2.9.1 and `havarotjs` 0.25.2 (both MIT) bundled into
one unminified file by esbuild. Every other script is shipped exactly as written. The files in
`data/pockettorah/` are data, not code: word timings written by `scripts/build-chant-data.mjs`
from the committed files in `scripts/chant-sources/` (`--check` proves they equal a rebuild).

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

No remote code and no eval. There is one network request: in Chant-along, after the user presses
play, an audio element owned by the content script fetches an MP3 from
raw.githubusercontent.com/rneiss/PocketTorah at a pinned commit (src/lib/chant.js, COMMIT).
It carries what any media request carries (IP address, user agent, a referrer naming
www.sefaria.org) and no cookie; nothing is sent to the developer, and nothing is requested
before play is pressed. The word timings are inside the package (data/pockettorah/, built by
scripts/build-chant-data.mjs from the committed files in scripts/chant-sources/). The manifest
declares data_collection_permissions "none" on that basis. If you judge that this request needs
a declared category, please say which and it will be added.

The scripting permission is used for two things:
scripting.registerContentScripts for the dark-mode style sheet (so it applies at document_start
only while dark mode is on), and scripting.executeScript with the bundled vendor file, into a
Sefaria tab, only when transliteration is switched on.

Fonts reach the page as bytes through the FontFace API; nothing is listed under
web_accessible_resources.

How to test:
1. No account, sign-in or payment is needed, on Sefaria or in the extension.
2. Open https://www.sefaria.org/Genesis.1?lang=bi . With the extension just installed every tool is off. The one thing added to the page is a small settings button (the extension's logo) after Sefaria's "A" button at the top of the text, with a note that says what it is; pressing it opens the same list as the toolbar button.
3. Click the extension's toolbar button. Its list has five tabs: Look (dark mode, Hebrew font), Read (vowel colors, trope colors, transliteration), Listen (chant-along), Share (copy or print verses) and More. A dot on a tab marks a tool that is on. Under More is a switch, "Settings button", which takes that button off the page.
4. Under Look, Dark mode: choose "On". The open page turns dark at once. Reload: it is dark from the first paint. Choose "Off": the page is as before.
5. Under Look, Hebrew font: switch it on and pick a font from the list (for example "Shlomo Stam"). The Hebrew text changes font; the English does not.
6. Under Read, Vowel colors: choose "Letter". Each Hebrew letter takes the color of its vowel. "Highlight" and "Underline" show the same colors another way. Then, under Trope colors, choose "Highlight": each word takes the color of its trope phrase (on Genesis 1:1 the words up to the etnachta share one color and the rest of the verse another), and the key under it names the seven phrases. Under "Color by", choose "Individual trope", then "Choose trope marks", and uncheck a mark: its words lose their color.
7. Under Read, Transliteration: switch it on. A line of Latin letters appears under each Hebrew verse. Pick another style in the list and the lines change.
8. Under Listen, Chant-along: switch it on. A small player bar appears at the bottom of the page. Point at a verse and press the small play button under its number (or press Play in the bar): the verse is chanted and each Hebrew word lights as it is sung. The sound is an MP3 from PocketTorah's public repository on GitHub; nothing is requested before Play is pressed. Alt+Shift+P plays and pauses.
9. Under Share, Copy or print verses: switch it on and press "Choose verses…". A page opens right after the Sefaria tab, listing the verses on screen beside a preview of the sheet. Untick a verse, choose what to include (vowels, trope marks, their colors, the translation, the transliteration, lines to write on), then press Copy and paste into a document (the colors come with it), or press Print. The verses go only to the clipboard or the printer. Genesis 1 holds God's name, so its sheet opens with “לגניזה”.
10. Open Sefaria's own text settings (the "A" button at the top of the text) and switch vowels off: the colors and the transliteration go, because there are no vowels to read. Switch them back on and both return.
11. Click a verse: Sefaria's sidebar opens as usual. Press Escape: it closes.
12. Open https://voices.sefaria.org/sheets/333332 : dark mode, fonts, vowel colors and transliteration work on a source sheet too.
13. Each tab also holds its tools' short settings: "Upload your own font" under Look; the color scheme, "Change colors" (a color for each vowel) and the transliteration's size under Read; the chant-along speed under Listen; what a copy or a print holds under Share; "Back up settings" (export and import a JSON file) under More. From the settings button on the page these work in place. In the toolbar popup, "Upload your own font", "Change colors" and "Import settings" open the settings page instead, because a toolbar popup can close when a file or color window opens. "All options", under More, opens the settings page, which has all of this and the font list with samples, removing an uploaded font and the sample lines.
14. Switch every tool and "Settings button" off: the page is exactly as it was.

Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by, or produced by Sefaria.
```

## The line every listing carries

Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by, or produced by Sefaria.
