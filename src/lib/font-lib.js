/* Pure helpers for the font switcher: recognizing a font file, cleaning a file name into a
   display name, cleaning the list of uploaded fonts, and rebuilding a font-family list from
   checked names. Also loaded by the unit tests. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  var MAX_BYTES = 3 * 1024 * 1024;
  var MAX_FONTS = 10;
  var KINDS = ['ttf', 'otf', 'woff', 'woff2'];
  var ID_RE = /^[a-z0-9]{6,16}$/;

  /* The first four bytes say what a font file is. Collections (ttcf) are not accepted: a
     FontFace takes one font. */
  function kind(u8) {
    if (!u8 || u8.length < 12) return null;
    var tag = String.fromCharCode(u8[0], u8[1], u8[2], u8[3]);
    if (tag === '\u0000\u0001\u0000\u0000' || tag === 'true') return 'ttf';
    if (tag === 'OTTO') return 'otf';
    if (tag === 'wOFF') return 'woff';
    if (tag === 'wOF2') return 'woff2';
    return null;
  }

  /* 'My Font-Regular.ttf' -> 'My Font-Regular'. Control characters go; length is capped. The
     result is only ever shown through textContent. */
  function cleanName(fileName) {
    var s = String(fileName == null ? '' : fileName);
    s = s.replace(/^.*[\\/]/, '').replace(/\.(ttf|otf|woff2?|TTF|OTF|WOFF2?)$/, '');
    s = s.replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim();
    if (s.length > 60) s = s.slice(0, 60).trim();
    return s || 'Font';
  }

  /* The stored list of uploaded fonts: [{ id, name, kind, size }]. */
  function cleanIndex(raw) {
    if (!Array.isArray(raw)) return [];
    var seen = {};
    var out = [];
    raw.forEach(function (e) {
      if (out.length >= MAX_FONTS || !e || typeof e !== 'object') return;
      if (typeof e.id !== 'string' || !ID_RE.test(e.id) || seen[e.id]) return;
      if (KINDS.indexOf(e.kind) === -1) return;
      seen[e.id] = true;
      out.push({
        id: e.id,
        name: cleanName(e.name),
        kind: e.kind,
        size: typeof e.size === 'number' && e.size > 0 ? Math.floor(e.size) : 0
      });
    });
    return out;
  }

  var GENERIC = ['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif',
    'ui-sans-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong'];
  var FAMILY_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,60}$/;

  /* A font-family list read from the page, rebuilt from checked names: each family is letters,
     digits, spaces, dots, hyphens and underscores, re-quoted; generic keywords stay bare; SES's
     own families and anything else are dropped. Returns '' when nothing usable is left. */
  function cleanStack(value) {
    if (typeof value !== 'string' || value.length > 2000) return '';
    var out = [];
    value.split(',').forEach(function (part) {
      var name = part.trim();
      var m = /^"([^"]*)"$/.exec(name) || /^'([^']*)'$/.exec(name);
      var quoted = !!m;
      if (m) name = m[1].trim();
      name = name.replace(/\s+/g, ' ');
      if (!FAMILY_RE.test(name) || /^SES /.test(name) || out.length >= 16) return;
      var bare = !quoted && GENERIC.indexOf(name.toLowerCase()) !== -1;
      var item = bare ? name.toLowerCase() : '"' + name + '"';
      if (out.indexOf(item) === -1) out.push(item);
    });
    return out.join(', ');
  }

  SES.fontLib = {
    MAX_BYTES: MAX_BYTES,
    MAX_FONTS: MAX_FONTS,
    ID_RE: ID_RE,
    kind: kind,
    cleanName: cleanName,
    cleanIndex: cleanIndex,
    cleanStack: cleanStack
  };
})(globalThis);
