/* Sefaria places each verse number and connection dot by script: it measures where the verse
   is and writes that as the number's `top`. It measures when it renders and again when the
   window changes size, and at no other time. So when SES makes the text taller or shorter (a
   transliteration line under a verse, a font whose lines wrap elsewhere), the verses move and
   the numbers stay where they were.

   A module that has changed the height of the text says so here, and Sefaria is told the one
   way it listens: a `resize` event on the window. It is the only thing SES ever sends the
   page. Nothing is sent unless a module called changed(), so with every module off there is
   nothing. docs/sefaria-adapter.md → Verse numbers. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  /* At most one signal in this long, and always one after the last change: a chapter that is
     transliterated in pieces has its numbers put right as it goes and once more at the end. */
  var WAIT_MS = 150;
  var timer = 0;

  function send() {
    timer = 0;
    g.dispatchEvent(new g.Event('resize'));
  }

  SES.sefariaLayout = {
    WAIT_MS: WAIT_MS,
    /* Call after the height of Sefaria's text has really changed, never on a redraw that left
       it as it was: Sefaria may redraw verses when it measures, and a signal for each redraw
       would never end. */
    changed: function () {
      if (!timer) timer = g.setTimeout(send, WAIT_MS);
    }
  };
})(globalThis);
