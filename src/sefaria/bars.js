/* Sefaria's reader: the bar at the top of each text panel (close, the text's name, bookmark and
   the "A" that opens Sefaria's text settings). Every selector for the bar lives in this file.
   The bar is read for where it is on screen and never changed. What each selector matches, and
   how it was checked on the live site: docs/sefaria-adapter.md. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  /* A main panel's bar; the side column has a bar of another kind, with no text settings. */
  var BAR = '.readerPanelBox:not(.sidebar) .readerPanel .readerControls';
  /* The "A" button. */
  var TEXT_SETTINGS = '.readerOptions';

  /* [{ bar, anchor }]: each main panel's bar that shows the text-settings button, and that
     button. A panel showing something other than a text (a table of contents) has none. */
  function list() {
    var out = [];
    g.document.querySelectorAll(BAR).forEach(function (bar) {
      var anchor = bar.querySelector(TEXT_SETTINGS);
      if (anchor) out.push({ bar: bar, anchor: anchor });
    });
    return out;
  }

  /* Calls fn when a watched bar changes size (a second panel or the side column opened beside
     it). sync(bars) says which bars to watch now; stop() ends it. It only measures. */
  function watch(fn) {
    var seen = [];
    var ro = g.ResizeObserver ? new g.ResizeObserver(function () { fn(); }) : null;
    return {
      sync: function (bars) {
        if (!ro) return;
        var now = bars.map(function (b) { return b.bar; });
        seen.forEach(function (el) { if (now.indexOf(el) === -1) ro.unobserve(el); });
        now.forEach(function (el) { if (seen.indexOf(el) === -1) ro.observe(el); });
        seen = now;
      },
      stop: function () {
        if (ro) ro.disconnect();
        seen = [];
      }
    };
  }

  SES.sefariaBars = { list: list, watch: watch };
})(globalThis);
