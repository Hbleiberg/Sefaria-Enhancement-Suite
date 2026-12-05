# Total Torah as a second recording (build flag, off)

Cantor Arianne Brown's *Tricks of the Trope – Total Torah* (Adas Israel Congregation) as a
second recording for chant-along: the whole Torah, one file per verse, in the Conservative
melody. **It is in no package unless the build is asked for it by name**, and it stays that way
until the maintainer says Cantor Brown has agreed to this use (CLAUDE.md, Recordings rule 10).
Her written permission names IvritSuite, not this extension.

    node scripts/build.mjs --with-totaltorah      # writes dist/with-totaltorah/<browser>
    node test/e2e/run.mjs chromium chant-flagged  # and firefox; stand-in sound and timings only

A default build (`npm run build`, what the stores get) fails if any file in it names this
source, its people or its hosts (`scripts/lib/flag-traces.mjs`), and a unit test holds the
source tree to the same.

## What the flag adds

| File here | In a flagged package |
|---|---|
| `flags.js` | takes the place of `src/core/flags.js`: one extra source, `totaltorah` |
| `provider.js` | `src/modules/chant/provider-totaltorah.js`, in the content list after PocketTorah's |
| `_locales/en.json`, `he.json` | laid over the package's strings (the one file a build writes instead of copying) |

With the flag, the options page shows **Recording**: PocketTorah (the default) or Total Torah.

## What it does when chosen

Nothing before a press on play. Then:

1. `GET https://ivritsuite.com/data/totaltorah/manifest.json` (once per page): the list of
   verses. Sent with no cookie and no referrer.
2. `GET https://ivritsuite.com/data/totaltorah/timings/<verse>.txt` for the verse played, only
   when its entry says `timingsVerified`. Same.
3. The verse's sound from `https://audio.ivritsuite.com/audio/<verse>.mp3`, by the media
   element (the browser sends `Referer: https://www.sefaria.org/`, the site and not the page).

- A verse plays from here only while its entry is `verified: true`; its words light only while
  `timingsVerified: true` and the page shows the same number of words. Any other verse plays
  from PocketTorah, and the credit changes with it.
- The file is played whole, from its first moment to its last: nothing is cut or changed.
- The credit names Cantor Arianne Brown and Adas Israel Congregation, links to
  https://www.adasisrael.org/trope and to that verse's complete video on YouTube. A verse she
  recorded directly has no video and shows the first link only.
- Nothing of hers is in the package or in this repository: no sound, no timings, no list. The
  tests use a made-up list, made-up timings and a tone.
- What the list says is data. A file name, a timings name or a video id that is not exactly the
  expected shape is never put in an address; the list is parsed with `SES.safeParse`.

## Before the flag may be switched on

Switching on means making `--with-totaltorah` the build the stores get (or moving these files
into `src/` and the lists). In that same commit:

- [ ] **The maintainer's word that Cantor Brown has agreed** to her recordings playing in this
      extension, recorded in `THIRD_PARTY_LICENSES.md` (a row for the source: nothing bundled,
      all rights reserved, played from IvritSuite's hosts by permission).
- [ ] **`PRIVACY.md` and the three listings (English and Hebrew)**: the two hosts, what each
      receives (IP address, the browser's identification, the address asked for; no cookie),
      and what each keeps. For that, what GitHub Pages (ivritsuite.com) and the Cloudflare
      bucket (audio.ivritsuite.com) log has to be looked up and written down.
- [ ] **Firefox's data declaration** (`manifest/firefox.json`), read again: these hosts are the
      maintainer's own, which is not the same question as GitHub's.
- [ ] **The store reviewer notes**: a flagged package's `_locales/*/messages.json` is written by
      the build (this folder's strings over the package's), not copied byte for byte.
- [ ] The Edge hand checklist (`docs/release.md`) with the flagged package: choose Total Torah,
      play a verse, read the credit, follow both links.
- [ ] `scripts/lib/flag-traces.mjs` and its unit test: a trace is no longer an error.

Not needed: a host permission (a media element and a cross-origin read that the host allows
need none), and any change on IvritSuite's hosts (both already answer a Sefaria page).
