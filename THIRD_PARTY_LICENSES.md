# Third-party licenses

Sefaria Enhancement Suite (SES) is licensed under the GNU General Public License, version 3
(`LICENSE`). This file records everything in the repository and in the packages that came from
somewhere else, and under what terms. It is kept from the first commit: **a commit that adds a
font, a library, data or copied code adds its row here in the same commit.**

## Shipped in the packages

### Fonts

Each font file sits in `fonts/` beside its own license file. Files are shipped as their authors
published them; "renamed" means only the file name changed.

| Font | File | License | License file | Source |
|---|---|---|---|---|
| Frank Ruhl Libre | `FrankRuhlLibre-Regular.ttf` | SIL Open Font License 1.1 | `FrankRuhlLibre-OFL.txt` | The Frank Ruhl Libre Project Authors, https://github.com/fontef/frankruhllibre (the copy IvritSuite ships) |

### Code

None. SES ships no third-party code.

## In the repository only (not shipped)

| What | Where | License | Note |
|---|---|---|---|
| Nine verses of the Hebrew Bible in the *Miqra according to the Masorah* edition | `test/fixtures/verses.js` | CC BY-SA | Read from www.sefaria.org with the inline markup it is served in; source https://he.wikisource.org/wiki/משתמש:Dovi/מקרא_על_פי_המסורה. Test data only. |
| `puppeteer-core` | devDependency | Apache-2.0 | Drives Firefox in the end-to-end tests. |
| `web-ext` | devDependency | MPL-2.0 | Lint and zip. |

## Ideas and behavior, no code

- **IvritSuite (Hebrew Blender).** The vowel keys, palettes, font list and reading tools are
  ported from IvritSuite's Torah Trainer by its author, who is also SES's maintainer. IvritSuite
  is published under CC BY-NC-SA 4.0; what is re-implemented here is offered under GPL-3.0 by the
  same author.
- **Reddit Enhancement Suite** (GPL-3.0). SES follows its pattern of independent modules with a
  registry. No code was copied.
- **Sefaria** (Sefaria-Project, GPL-3.0). SES reads Sefaria's pages and was written by studying
  its markup and source. No code was copied. The test fixtures and their stylesheet were written
  by hand and reuse only Sefaria's class names. SES is an independent project and is not
  affiliated with, endorsed by, or produced by Sefaria.
