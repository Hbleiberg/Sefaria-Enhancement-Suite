# Third-party licenses

Sefaria Enhancement Suite (SES) is licensed under the GNU General Public License, version 3
(`LICENSE`). This file records everything in the repository and in the packages that came from
somewhere else, and under what terms. It is kept from the first commit: **a commit that adds a
font, a library, data or copied code adds its row here in the same commit.**

## Shipped in the packages

### Fonts

Each font file sits in `fonts/` beside its own license file. No font was altered for SES:
"renamed" means only the file name changed. The fonts are separate works that the extension
loads as data; each stays under its own license, whatever the license of SES's code.

**From the Google Fonts repository** (https://github.com/google/fonts, directory `ofl/`, at
commit `4662aa00aa3cbe69de11428b65ead922c2ab9683`), unmodified:

| Font | File | Authors | License | License file | Note |
|---|---|---|---|---|---|
| David Libre | `DavidLibre-Regular.ttf` | The David Libre Project Authors (Monotype; Meir Sadan) | SIL Open Font License 1.1 | `DavidLibre-OFL.txt` | Reserved font names "Hadash", "Gentium", "SIL" |
| Noto Serif Hebrew | `NotoSerifHebrew-Variable.ttf` | The Noto Project Authors | SIL Open Font License 1.1 | `NotoSerifHebrew-OFL.txt` | Renamed from `NotoSerifHebrew[wdth,wght].ttf` |
| Noto Sans Hebrew | `NotoSansHebrew-Variable.ttf` | The Noto Project Authors | SIL Open Font License 1.1 | `NotoSansHebrew-OFL.txt` | Renamed from `NotoSansHebrew[wdth,wght].ttf` |
| Alef | `Alef-Regular.ttf` | HaGilda & Mushon Zer-Aviv | SIL Open Font License 1.1 | `Alef-OFL.txt` | Reserved font name "Alef" |
| Noto Rashi Hebrew | `NotoRashiHebrew-Variable.ttf` | The Noto Project Authors | SIL Open Font License 1.1 | `NotoRashiHebrew-OFL.txt` | Renamed from `NotoRashiHebrew[wght].ttf` |
| Solitreo | `Solitreo-Regular.ttf` | The Solitreo Project Authors (Nathan Gross, Bryan Kirschen) | SIL Open Font License 1.1 | `Solitreo-OFL.txt` | |
| Gveret Levin | `GveretLevin-Regular.ttf` | The Gveret Levin Project Authors (AlefAlefAlef) | SIL Open Font License 1.1 | `GveretLevin-OFL.txt` | |
| Playpen Sans Hebrew | `PlaypenSansHebrew-Variable.ttf` | The Playpen Sans Project Authors (TypeTogether) | SIL Open Font License 1.1 | `PlaypenSansHebrew-OFL.txt` | Renamed from `PlaypenSansHebrew[wght].ttf` |

**The copies IvritSuite ships** (https://ivritsuite.com), byte for byte. Frank Ruhl Libre is the
Google Fonts file; the other eight are the WOFF2 web editions published by the Open Siddur
Project (https://github.com/aharonium/opensiddur.org/tree/master/fonts, collected in
https://github.com/aharonium/fonts), each with the license text that project ships beside it:

| Font | File | Authors | License | License file | Note |
|---|---|---|---|---|---|
| Frank Ruhl Libre | `FrankRuhlLibre-Regular.ttf` | The Frank Ruhl Libre Project Authors (https://github.com/fontef/frankruhllibre) | SIL Open Font License 1.1 | `FrankRuhlLibre-OFL.txt` | |
| Ezra SIL | `EzraSIL-SR.woff2` | SIL International; Hebrew layout by Ralph Hancock and John Hudson (MIT/X11) | SIL Open Font License 1.1 | `EzraSIL-SR-LICENSE.txt` | Ezra SIL SR 2.51. Reserved font names "SIL", "Ezra" |
| Shlomo | `Shlomo.woff2` | Shlomo Orbach, from Ezra SIL SR | SIL Open Font License 1.1 | `Shlomo-LICENSE.txt` | Reserved font names "SIL", "Ezra", "Shlomo" |
| Shlomo SemiStam | `ShlomoSemiStam.woff2` | Shlomo Orbach, from Ezra SIL SR | SIL Open Font License 1.1 | `ShlomoSemiStam-LICENSE.txt` | Reserved font names as above |
| Shlomo Stam | `ShlomoStam.woff2` | Shlomo Orbach, from Ezra SIL SR | SIL Open Font License 1.1 | `ShlomoStam-LICENSE.txt` | Reserved font names as above |
| Dyslexia Hebrew | `DyslexiaHebrew.woff2` | Gili Levin & Shavit Yaacov at AlefAlefAlef | SIL Open Font License 1.1 | `DyslexiaHebrew-LICENSE.txt` | The Open Siddur Project's extended edition |
| Keter Aram Tsova | `KeterAramTsova.woff2` | Yoram Gnat (Culmus Project, https://culmus.sourceforge.io/); Hebrew layout by Ralph Hancock and John Hudson (MIT) | GNU GPL version 2 with the font exception | `KeterAramTsova-LICENSE.txt` | |
| Shofar | `Shofar.woff2` | Yoram Gnat (Culmus Project); Latin glyphs © (URW)++; additions by Aharon Varady, 2022 | GNU GPL version 2 with the font exception | `Shofar-LICENSE.txt` | |
| Shmulik CLM | `ShmulikCLM.woff2` | Yoram Gnat (Culmus Project) | GNU GPL version 2 with the font exception | `ShmulikCLM-LICENSE.txt` | |

The three Culmus notices refer to "file GNU-GPL"; that text is shipped as `GNU-GPL-2.0.txt`.
Their sources are the Culmus Project's releases and the Open Siddur Project's repositories
linked above.

### Code

One vendor file: third-party libraries bundled into a single plain script, unminified, by
`scripts/build-vendor.mjs` (esbuild) from the exact versions in `package-lock.json`. The file
is never edited by hand, and `npm run check` fails if it differs from a rebuild.

| File | Built from | Author | License | License file | Used by |
|---|---|---|---|---|---|
| `src/vendor/hebrew-transliteration.js` | `hebrew-transliteration` 2.9.1 (https://github.com/charlesLoder/hebrew-transliteration) and its dependency `havarotjs` 0.25.2 (https://github.com/charlesLoder/havarotjs), through the entry file `scripts/vendor/hebrew-transliteration.entry.mjs` | Charles Loder | MIT (both) | `src/vendor/hebrew-transliteration.LICENSE.txt` | the transliteration module |

The MIT license allows the library to be shipped inside a GPL-3.0 work; its notices are kept in
the license file beside it and in the bundle's own header.

## In the repository only (not shipped)

| What | Where | License | Note |
|---|---|---|---|
| Nine verses of the Hebrew Bible in the *Miqra according to the Masorah* edition | `test/fixtures/verses.js` | CC BY-SA | Read from www.sefaria.org with the inline markup it is served in; source https://he.wikisource.org/wiki/משתמש:Dovi/מקרא_על_פי_המסורה. Test data only. |
| `puppeteer-core` | devDependency | Apache-2.0 | Drives Firefox in the end-to-end tests. |
| `web-ext` | devDependency | MPL-2.0 | Lint and zip. |
| `esbuild` | devDependency | MIT | Bundles the vendor file. Its own code is not in the output. |

## Ideas and behavior, no code

- **IvritSuite (Hebrew Blender).** The vowel keys, palettes, font list, transliteration styles and reading tools are
  ported from IvritSuite's Torah Trainer by its author, who is also SES's maintainer. IvritSuite
  is published under CC BY-NC-SA 4.0; what is re-implemented here is offered under GPL-3.0 by the
  same author.
- **Reddit Enhancement Suite** (GPL-3.0). SES follows its pattern of independent modules with a
  registry. No code was copied.
- **Sefaria** (Sefaria-Project, GPL-3.0). SES reads Sefaria's pages and was written by studying
  its markup and source. No code was copied. The test fixtures and their stylesheet were written
  by hand and reuse only Sefaria's class names. SES is an independent project and is not
  affiliated with, endorsed by, or produced by Sefaria.
