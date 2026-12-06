/* Verses for the chant-along tests: the list in verses.js, with three changes.
   - Genesis 2:3 and 2:4 are added: the last verse of one recording and the first of the next.
   - Genesis 1:4 has its last two words left off. It stands for an edition whose words do not
     match the ones that were timed, so the verse must light as a whole.
   The Hebrew is Sefaria's "Miqra according to the Masorah" (CC BY-SA), as in verses.js. */
(function () {
  'use strict';
  var V = window.FIXTURE_VERSES;
  var extra = [
    { ref: 'Genesis 2:3', he: "וַיְבָ֤רֶךְ אֱלֹהִים֙ אֶת־י֣וֹם הַשְּׁבִיעִ֔י וַיְקַדֵּ֖שׁ אֹת֑וֹ כִּ֣י ב֤וֹ שָׁבַת֙ מִכׇּל־מְלַאכְתּ֔וֹ אֲשֶׁר־בָּרָ֥א אֱלֹהִ֖ים לַעֲשֽׂוֹת׃&nbsp;<span class=\"mam-spi-pe\">{פ}</span><br>", en: 'English placeholder for Genesis 2:3.' },
    { ref: 'Genesis 2:4', he: "אֵ֣לֶּה תוֹלְד֧וֹת הַשָּׁמַ֛יִם וְהָאָ֖רֶץ בְּ<small>הִ</small>בָּֽרְאָ֑ם בְּי֗וֹם עֲשׂ֛וֹת יְהֹוָ֥ה אֱלֹהִ֖ים אֶ֥רֶץ וְשָׁמָֽיִם׃", en: 'English placeholder for Genesis 2:4.' }
  ];
  var out = V.slice(0, 5).concat(extra, V.slice(5));
  out[3] = { ref: V[3].ref, he: "וַיַּ֧רְא אֱלֹהִ֛ים אֶת־הָא֖וֹר כִּי־ט֑וֹב וַיַּבְדֵּ֣ל אֱלֹהִ֔ים בֵּ֥ין הָא֖וֹר", en: V[3].en };
  window.FIXTURE_VERSES = out;
})();
