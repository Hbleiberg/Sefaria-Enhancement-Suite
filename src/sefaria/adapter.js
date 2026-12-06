/* The Sefaria adapter: the only code that watches Sefaria's DOM, and the only MutationObserver.
   Modules subscribe and are told about text blocks:

       { type: 'added' | 'changed' | 'removed', block }
       block = { el, kind: 'segment' | 'sheet', lang: 'he' | 'en', ref, sidebar }

   'changed' means the block's contents were replaced (React re-renders a verse when the reader
   switches vowels or cantillation), so anything a module built from its text nodes is stale.
   A module that places a control beside something of Sefaria's can instead ask to be told when
   Sefaria adds or removes any element (a panel, a pop-up, a menu), so it can look again at
   where things are: watchStructure(fn).

   The observer runs only while something is subscribed. It reads the DOM and never writes to it.
   The selectors themselves live in reader.js and sheets.js. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  var listeners = [];
  var structureListeners = [];
  var known = new Map();     // el -> block
  var observer = null;
  var selector = '';

  /* A sheet's owner edits it in place; those elements change under the cursor, so SES leaves
     editable regions alone. */
  var EDITABLE = '[contenteditable="true"], [contenteditable=""], [data-slate-editor]';

  function describe(el) {
    for (var i = 0; i < SES.sources.length; i++) {
      var src = SES.sources[i];
      if (el.matches(src.selector)) {
        var block = src.describe(el);
        block.el = el;
        return block;
      }
    }
    return null;
  }

  function emit(type, block) {
    listeners.slice().forEach(function (fn) { fn({ type: type, block: block }); });
  }

  function add(el) {
    if (known.has(el) || !el.isConnected || el.closest(EDITABLE)) return;
    var block = describe(el);
    if (!block) return;
    known.set(el, block);
    emit('added', block);
  }

  function scan(root) {
    if (root.nodeType !== 1) return;
    if (root.matches(selector)) add(root);
    var found = root.querySelectorAll(selector);
    for (var i = 0; i < found.length; i++) add(found[i]);
  }

  function sweepRemoved() {
    known.forEach(function (block, el) {
      if (!el.isConnected) {
        known.delete(el);
        emit('removed', block);
      }
    });
  }

  function onMutations(records) {
    if (!SES.alive()) { SES.runtime.shutdown(); return; }
    var changed = new Set();
    var removedSomething = false;
    var structure = false;
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      var target = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (!target || SES.styles.isOurs(target)) continue;
      var owner = target.closest(selector);
      if (owner) {
        if (known.has(owner)) changed.add(owner); else add(owner);
      }
      if (r.type === 'childList') {
        if (r.removedNodes.length) removedSomething = true;
        for (var k = 0; k < r.removedNodes.length && !structure; k++) {
          if (r.removedNodes[k].nodeType === 1 && !SES.styles.isOurs(r.removedNodes[k])) structure = true;
        }
        for (var j = 0; j < r.addedNodes.length; j++) {
          var n = r.addedNodes[j];
          if (n.nodeType === 1 && !SES.styles.isOurs(n)) { structure = true; scan(n); }
        }
      }
    }
    if (removedSomething) sweepRemoved();
    changed.forEach(function (el) {
      var block = known.get(el);
      if (block && el.isConnected) emit('changed', block);
    });
    if (structure) structureListeners.slice().forEach(function (fn) { fn(); });
  }

  function start() {
    selector = SES.sources.map(function (s) { return s.selector; }).join(', ');
    observer = new g.MutationObserver(onMutations);
    observer.observe(g.document.documentElement, { childList: true, subtree: true, characterData: true });
    scan(g.document.documentElement);
  }

  function stop() {
    if (observer) observer.disconnect();
    observer = null;
    known.clear();
  }

  SES.adapter = {
    /* fn({ type, block }). A new subscriber is first told 'added' for every block on the page.
       Returns the unsubscribe function. */
    subscribe: function (fn) {
      listeners.push(fn);
      if (!observer) start();
      else known.forEach(function (block) { fn({ type: 'added', block: block }); });
      return function unsubscribe() {
        var i = listeners.indexOf(fn);
        if (i !== -1) listeners.splice(i, 1);
        if (!listeners.length && !structureListeners.length) stop();
      };
    },
    /* fn() after Sefaria added or removed elements anywhere in the page (never for SES's own).
       It can be called many times in a row: the listener does its work once a frame. Returns
       the function that ends it. */
    watchStructure: function (fn) {
      structureListeners.push(fn);
      if (!observer) start();
      return function unwatch() {
        var i = structureListeners.indexOf(fn);
        if (i !== -1) structureListeners.splice(i, 1);
        if (!listeners.length && !structureListeners.length) stop();
      };
    },
    /* For tests and docs: is the observer running? */
    isWatching: function () { return !!observer; }
  };
})(globalThis);
