# Chrome Web Store listing (draft)

Written from what version 0.1.0 does. The maintainer uploads; nothing here is submitted by a
session. Package: `dist/artifacts/ses-chrome-<version>.zip` (`npm run package`).

## Before submitting

- **The name.** "Sefaria Enhancement Suite" uses Sefaria's name. Ask Sefaria in writing first.
  If they would rather it did not, the fallback is "Enhancement Suite for Sefaria": change
  `extName` in `_locales/en/messages.json` and `_locales/he/messages.json`, nothing else.
- **A privacy policy URL** is required. Publish `PRIVACY.md` at a public address (for example a
  page on ivritsuite.com) and paste that address.
- Screenshots (list below) and a 128×128 icon (`icons/icon-128.png` is in the package).

## Store listing

**Name** (from the package): Sefaria Enhancement Suite

**Summary** (from the package, 132 characters at most):
Optional reading tools for Sefaria: dark mode, Hebrew fonts, vowel and trope colors, transliteration and Torah chant-along.

**Category:** Education

**Language:** English (United States); add Hebrew with the text below.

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

## Screenshots

Take these at 1280×800 from `dist/chrome` loaded unpacked, on https://www.sefaria.org/Genesis.1?lang=bi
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

Optional small promotional tile, 440×280: the extension's own icon on the navy background with
the name. No Sefaria logo.

## Privacy practices tab

**Single purpose:**
Adds optional reading tools (dark mode, a choice of Hebrew fonts, vowel and trope colors,
transliteration, chant-along for the Torah, and a copy or a print of chosen verses) to the
pages of Sefaria, the online library of Jewish texts.

**Permission justifications:**

| Permission | Why |
|---|---|
| `storage` | Keeps which tools are on and their options (synced by the browser if the user has sync on), and a font the user uploads (on the device only). |
| `scripting` | (1) Registers the dark-mode style sheet so it applies before a page first paints, which is what prevents a white flash. (2) Puts the transliteration library, a file inside the package, into a Sefaria tab only when transliteration is switched on, so pages do not load 180 KB they do not use. No code is fetched from anywhere. |
| Host access: `www.sefaria.org`, `www.sefaria.org.il`, `voices.sefaria.org` | These are the pages the tools restyle. The extension runs nowhere else. |

**Remote code:** No. Everything that runs is in the package. The one third-party library
(`src/vendor/hebrew-transliteration.js`) is bundled, unminified.

**Data usage:** the extension collects none of the listed kinds of data (no personally
identifiable information, health, financial, authentication, personal communications, location,
web history, user activity or website content is collected or transmitted). Settings and
uploaded fonts are stored by the browser for the user and are never sent to the developer or
anyone else. Copy or print verses reads the verses a Sefaria tab shows only when the user
presses "Choose verses…", into the extension's own page in the same browser; they leave it only
for the clipboard or the printer, when the user presses Copy or Print.

**The one network request.** In Chant-along, after the user presses play, the browser's media
element fetches an MP3 from `raw.githubusercontent.com` (PocketTorah's public repository, at a
pinned commit). It carries what any media request carries (IP address, user agent, a referrer
naming Sefaria's site); no cookie, nothing about the user, and nothing reaches the developer.
A media element needs no host permission, so none is asked for. Nothing is requested before
play is pressed.

Certify all three statements: data is not sold to third parties, is not used or transferred for
purposes unrelated to the single purpose, and is not used to determine creditworthiness or for
lending.

**Privacy policy URL:** the public address of `PRIVACY.md`.

## Distribution

Free. All regions. Visibility: Public (or Unlisted for a first round with a few teachers).

**Support:** Harrison@IvritSuite.com · **Website:** https://ivritsuite.com

## Notes for the reviewer (the "test instructions" box)

```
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
```

## The line every listing carries

Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by, or produced by Sefaria.
