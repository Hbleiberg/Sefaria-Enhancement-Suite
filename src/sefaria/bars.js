/* Sefaria's "A" (its text settings) and the row it sits in: the bar at the top of each text
   panel (close, the text's name, bookmark, the "A"), and the header of a source sheet (its
   title, then the "A" and the sheet's own menu). Every selector for them lives in this file.
   They are read for where they are on screen and never changed. What each selector matches, and
   how it was checked on the live site: docs/sefaria-adapter.md. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  /* A main panel's bar; the side column has a bar of another kind, with no text settings. */
  var BAR = '.readerPanelBox:not(.sidebar) .readerPanel .readerControls';
  /* A source sheet's header (voices.sefaria.org): the title beside a row of controls. */
  var SHEET = '.readerPanelBox:not(.sidebar) .sheetMetaDataBox';
  var SHEET_ROW = '.sidebarLayout > .items';
  var SHEET_TITLE = '.sidebarLayout > .title';
  /* The "A" button. */
  var TEXT_SETTINGS = '.readerOptions';

  /* [{ bar, anchor, places }]: each main panel's bar and each sheet header that shows the
     text-settings button, that button, and where a control of SES's may go beside it, best
     first. A place is { beside, side, limit }: next to `beside`, 'after' or 'before' it in the
     row's reading order ('outer': on the side away from the middle of the bar), in the free
     space up to `limit`, or up to the bar's edge where `limit` is null. A panel showing
     something other than a text (a table of contents) has no "A" and is not listed. */
  function list() {
    var out = [];
    g.document.querySelectorAll(BAR + ', ' + SHEET).forEach(function (bar) {
      var anchor = bar.querySelector(TEXT_SETTINGS);
      if (!anchor) return;
      out.push({ bar: bar, anchor: anchor, places: bar.matches(SHEET) ? sheetPlaces(bar, anchor) : [{ beside: anchor, side: 'outer', limit: null }] });
    });
    return out;
  }

  /* On a sheet the "A" is followed by the sheet's menu (and, on its owner's unlisted sheet, a
     "Publish" button first): after the "A" when the gap before the next control is wide enough,
     else before the first control of the row, in the space the title leaves. */
  function sheetPlaces(bar, anchor) {
    var row = bar.querySelector(SHEET_ROW), own = anchor;
    while (own && own.parentElement !== row) own = own.parentElement;
    var places = [{ beside: anchor, side: 'after', limit: own ? own.nextElementSibling : null }];
    if (row && row.firstElementChild) places.push({ beside: row.firstElementChild, side: 'before', limit: bar.querySelector(SHEET_TITLE) });
    return places;
  }

  /* What scrolls the bar: each element around it that can scroll, and the window. A sheet's
     header scrolls with the sheet; a text panel's bar stays where it is. */
  function scrollers(bar) {
    var out = [];
    for (var n = bar.parentElement; n; n = n.parentElement) {
      var cs = g.getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowY + ' ' + cs.overflowX)) out.push(n);
    }
    out.push(g);
    return out;
  }

  /* Calls fn when a watched bar changes size (a second panel or the side column opened beside
     it) or moves because something around it scrolled. sync(bars) says which bars to watch
     now; stop() ends it. It only measures: every listener is passive and on the bubbling
     phase, and nothing is cancelled. */
  function watch(fn) {
    var seen = [], held = [], around = [];
    var ro = g.ResizeObserver ? new g.ResizeObserver(function () { fn(); }) : null;
    function moved() { fn(); }
    function hold(want) {
      held.forEach(function (el) { if (want.indexOf(el) === -1) el.removeEventListener('scroll', moved); });
      want.forEach(function (el) { if (held.indexOf(el) === -1) el.addEventListener('scroll', moved, { passive: true }); });
      held = want;
    }
    return {
      sync: function (bars) {
        var now = bars.map(function (b) { return b.bar; });
        if (ro) {
          seen.forEach(function (el) { if (now.indexOf(el) === -1) ro.unobserve(el); });
          now.forEach(function (el) { if (seen.indexOf(el) === -1) ro.observe(el); });
        }
        /* What scrolls a bar is looked up once, when the bar is first seen. */
        around = now.map(function (el) {
          var known = around.filter(function (a) { return a.bar === el; })[0];
          return known || { bar: el, by: scrollers(el) };
        });
        var want = [];
        around.forEach(function (a) { a.by.forEach(function (el) { if (want.indexOf(el) === -1) want.push(el); }); });
        hold(want);
        seen = now;
      },
      stop: function () {
        if (ro) ro.disconnect();
        hold([]);
        seen = [];
        around = [];
      }
    };
  }

  SES.sefariaBars = { list: list, watch: watch };
})(globalThis);
