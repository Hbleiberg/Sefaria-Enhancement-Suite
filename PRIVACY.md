# Privacy

Sefaria Enhancement Suite collects nothing.

- **No analytics, no accounts, no tracking, no remote logging.** The extension has no server.
- **One network request, and only when you press play.** Chant-along plays PocketTorah's
  recordings from PocketTorah's own repository on GitHub (`raw.githubusercontent.com`). When
  you press play, and not before, your browser asks GitHub for that aliyah's audio file. GitHub
  then sees what any site sees when a file is loaded from it: your IP address, your browser's
  identification, that the request came from Sefaria's site (not which page), and which file
  was asked for. No cookie is sent, and the extension's author receives nothing. What GitHub
  does with such a request is described in GitHub's own privacy statement. With Chant-along
  off, or play never pressed, no request is made.
- **Everything else is inside the package**: the fonts, the transliteration library and the
  word timings.
- **Copy or print verses reads the page only when you ask.** When you press "Choose verses…",
  the extension reads the verses shown in that Sefaria tab into a page of its own, inside your
  browser. Copy puts the sheet on your clipboard and Print sends it to your printer, each only
  when you press it. The verses are not sent anywhere else, and nothing is kept once the page
  is closed.
- **Your settings** (which modules are on, and their options) are kept in your browser's
  extension storage. If you have your browser's own sync switched on, the browser copies them
  between your devices; the extension's author never receives them.
- **Fonts you upload** stay in this browser on this device. They are not synced and not
  included when you export your settings.
- **Sefaria's own data is left alone.** The extension does not read or write Sefaria's cookies
  or saved preferences, and does not change what Sefaria records about your reading.
- **Permissions.** It can run only on www.sefaria.org, www.sefaria.org.il and
  voices.sefaria.org. It asks for `storage` (to keep your settings) and `scripting` (to apply
  dark mode before a page first paints, so there is no white flash, and to load the
  transliteration library, which is inside the package, into a Sefaria page only when
  transliteration is switched on).

Sefaria Enhancement Suite is an independent project. It is not affiliated with, endorsed by, or
produced by Sefaria.

Questions: Harrison@IvritSuite.com
