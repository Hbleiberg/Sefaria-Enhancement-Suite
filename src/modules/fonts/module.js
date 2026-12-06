/* Hebrew font switcher: the content side. The chosen font reaches the page as bytes through
   FontFace (no extension URL enters the page), limited to Hebrew characters, and is put in
   front of Sefaria's own font list. Anything the font cannot draw falls through to Sefaria's
   fonts, as it did before. docs/modules/fonts.md. */
(function (g) {
  'use strict';
  var SES = g.SES, chrome = g.chrome, doc = g.document;
  var STYLE_ID = 'fonts';
  /* Hebrew, the Hebrew presentation forms, the dotted circle, the joiners biblical text uses,
     and the space, so that words are spaced by the chosen font. */
  var RANGE = 'U+0020, U+00A0, U+034F, U+200C-200F, U+0590-05FF, U+25CC, U+FB1D-FB4F';

  var token = 0;          // which request is the current one
  var face = null;        // the FontFace now in document.fonts
  var family = '';
  var onLoaded = null;    // repaint once the page's stylesheets are in

  /* Another font wraps the lines elsewhere, so the verses change height: Sefaria is asked to
     measure again each time the font on the page changes (src/sefaria/layout.js). */
  function clear() {
    var had = !!family;
    SES.styles.remove(STYLE_ID);
    if (face) doc.fonts.delete(face);
    face = null;
    family = '';
    if (had) SES.sefariaLayout.changed();
  }

  function paint() {
    if (!family) return;
    SES.styles.set(STYLE_ID, SES.sefariaFont.rule(family));
    SES.sefariaLayout.changed();
  }

  function ask(id) {
    return new Promise(function (resolve, reject) {
      try {
        chrome.runtime.sendMessage({ type: 'ses:font', id: id }, function (reply) {
          if (chrome.runtime.lastError) { reject(new Error(chrome.runtime.lastError.message)); return; }
          if (!reply || !reply.ok) { reject(new Error(reply && reply.error || 'no answer')); return; }
          resolve(SES.bytes.fromBase64(reply.value));
        });
      } catch (e) { reject(e); }
    });
  }

  /* { family, weight, bytes: Promise<Uint8Array|null> } for a setting value, or null. */
  function source(choice) {
    var def = SES.defs.byId.fonts;
    if (choice.indexOf('user:') === 0) {
      var id = choice.slice(5);
      return { family: 'SES user-' + id, weight: null, bytes: SES.fontStore.bytes(id) };
    }
    var font = def.fontById[choice];
    if (!font) return null;
    return { family: 'SES ' + font.id, weight: font.weight || null, bytes: ask(font.id) };
  }

  function apply(ctx) {
    var my = ++token;
    var choice = ctx.opts.font;
    var src = choice === SES.defs.byId.fonts.SEFARIA ? null : source(choice);
    if (!src) { clear(); return; }
    if (src.family === family) return;
    src.bytes.then(function (u8) {
      if (my !== token) return undefined;
      /* An uploaded font that is not on this device: show Sefaria's own. */
      if (!u8) { clear(); return undefined; }
      var desc = { unicodeRange: RANGE };
      if (src.weight) desc.weight = src.weight;
      var next = new g.FontFace(src.family, u8.buffer, desc);
      return next.load().then(ctx.guard(function () {
        if (my !== token) return;
        var old = face;
        doc.fonts.add(next);
        face = next;
        family = src.family;
        paint();
        if (old) doc.fonts.delete(old);
      }));
    }).catch(function (e) {
      if (my !== token) return;
      SES.warn('the chosen font could not be loaded; Sefaria\'s own font is shown:', e);
      clear();
    });
  }

  SES.registry.implement('fonts', {
    init: function (ctx) {
      /* The rule is written as soon as the font is ready. If that is before Sefaria's
         stylesheets arrive, its own font list cannot be read yet: write the rule again then. */
      if (doc.readyState !== 'complete') {
        onLoaded = ctx.guard(function () { paint(); });
        doc.addEventListener('DOMContentLoaded', onLoaded);
        g.addEventListener('load', onLoaded);
      }
      apply(ctx);
    },
    update: function (opts, ctx) { apply(ctx); },
    teardown: function () {
      token++;
      if (onLoaded) {
        doc.removeEventListener('DOMContentLoaded', onLoaded);
        g.removeEventListener('load', onLoaded);
        onLoaded = null;
      }
      clear();
    }
  });
})(globalThis);
