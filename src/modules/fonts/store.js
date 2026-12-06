/* Fonts a user uploaded. They live in storage.local on this device (too large to sync, and
   never sent anywhere): 'fonts.index' is the list, 'fonts.file.<id>' one file as base64.
   Loaded by the content script (to read one file), the popup (names) and the options page. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  var lib = SES.fontLib;
  var INDEX_KEY = 'fonts.index';
  var FILE_PREFIX = 'fonts.file.';

  function local() { return g.chrome.storage.local; }

  function list() {
    return local().get([INDEX_KEY]).then(function (items) { return lib.cleanIndex(items[INDEX_KEY]); });
  }

  /* The file's bytes, or null when this device does not have that font. */
  function bytes(id) {
    if (!lib.ID_RE.test(String(id))) return Promise.resolve(null);
    var key = FILE_PREFIX + id;
    return local().get([key]).then(function (items) { return SES.bytes.fromBase64(items[key]); });
  }

  function newId() {
    var raw = new Uint8Array(8);
    g.crypto.getRandomValues(raw);
    var s = '';
    for (var i = 0; i < raw.length; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[raw[i] % 36];
    return s;
  }

  function err(code) { var e = new Error(code); e.code = code; return e; }

  /* Store one font. Rejects with an error whose code is 'big', 'bad', 'full' or 'space'. */
  function add(fileName, u8) {
    if (!u8 || u8.length > lib.MAX_BYTES) return Promise.reject(err('big'));
    var kind = lib.kind(u8);
    if (!kind) return Promise.reject(err('bad'));
    return list().then(function (index) {
      if (index.length >= lib.MAX_FONTS) throw err('full');
      var entry = { id: newId(), name: lib.cleanName(fileName), kind: kind, size: u8.length };
      var write = {};
      write[FILE_PREFIX + entry.id] = SES.bytes.toBase64(u8);
      write[INDEX_KEY] = index.concat([entry]);
      return local().set(write).then(function () { return entry; }, function () { throw err('space'); });
    });
  }

  function remove(id) {
    return list().then(function (index) {
      var write = {};
      write[INDEX_KEY] = index.filter(function (e) { return e.id !== id; });
      return local().set(write).then(function () { return local().remove([FILE_PREFIX + id]); });
    });
  }

  /* cb() after the list of uploaded fonts changes. */
  function onChange(cb) {
    g.chrome.storage.onChanged.addListener(function (changes, area) {
      if (area === 'local' && Object.prototype.hasOwnProperty.call(changes, INDEX_KEY)) cb();
    });
  }

  SES.fontStore = { list: list, bytes: bytes, add: add, remove: remove, onChange: onChange };

  /* The choices the popup and the options page offer: groups of { value, label }. */
  SES.pickers = SES.pickers || {};
  SES.pickers.fonts = function (current) {
    var def = SES.defs.byId.fonts;
    var t = SES.i18n.t;
    return list().catch(function () { return []; }).then(function (mine) {
      var groups = [{ label: '', items: [{ value: def.SEFARIA, label: t('fontsSefaria') }] }];
      def.groups.forEach(function (grp) {
        groups.push({
          label: t(grp.label),
          items: def.fonts.filter(function (f) { return f.group === grp.id; })
            .map(function (f) { return { value: f.id, label: f.name }; })
        });
      });
      var items = mine.map(function (e) { return { value: 'user:' + e.id, label: e.name }; });
      /* The synced choice can name a font that was uploaded on another device. */
      if (typeof current === 'string' && current.indexOf('user:') === 0 &&
          !items.some(function (it) { return it.value === current; })) {
        items.push({ value: current, label: t('fontsElsewhere') });
      }
      if (items.length) groups.push({ label: t('fontsGroupMine'), items: items });
      return groups;
    });
  };
})(globalThis);
