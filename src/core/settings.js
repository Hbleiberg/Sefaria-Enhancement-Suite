/* Settings: one storage.sync item per module ('mod.<id>') plus 'schemaVersion'.
   Everything read from storage or from an imported file goes through sanitize(), which keeps
   only declared modules, declared options and valid values. How it works: docs/architecture.md. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};

  var SCHEMA_VERSION = 1;
  var KEY_VERSION = 'schemaVersion';
  var KEY_PREFIX = 'mod.';
  var APP_ID = 'sefaria-enhancement-suite';
  var MAX_IMPORT_CHARS = 200000;

  /* MIGRATIONS[n] turns a version-n settings object into version n+1. None yet. */
  var MIGRATIONS = {};

  function cleanOption(spec, raw) {
    if (spec.type === 'enum') return spec.values.indexOf(raw) !== -1 ? raw : spec.default;
    if (spec.type === 'bool') return typeof raw === 'boolean' ? raw : !!spec.default;
    if (spec.type === 'colorMap') return SES.color.cleanMap(raw, spec.keys);
    if (spec.type === 'custom') {
      var v = spec.clean(raw);
      return v === undefined ? spec.default : v;
    }
    return spec.default;
  }

  function cleanModule(def, raw) {
    var src = SES.isPlainObject(raw) ? raw : {};
    var out = { on: typeof src.on === 'boolean' ? src.on : !!def.defaultOn };
    Object.keys(def.options).forEach(function (name) {
      var has = Object.prototype.hasOwnProperty.call(src, name);
      out[name] = cleanOption(def.options[name], has ? src[name] : undefined);
    });
    return out;
  }

  /* raw: { <moduleId>: {...} }. Returns a complete, valid settings object. */
  function sanitize(raw) {
    var src = SES.isPlainObject(raw) ? raw : {};
    var out = {};
    SES.defs.list.forEach(function (def) {
      var has = Object.prototype.hasOwnProperty.call(src, def.id);
      out[def.id] = cleanModule(def, has ? src[def.id] : undefined);
    });
    return out;
  }

  /* Bring a settings object written by an older SES up to this version. A newer version's
     settings are read as they are: sanitize() then keeps what this version understands. */
  function migrate(settings, fromVersion) {
    var v = typeof fromVersion === 'number' && fromVersion > 0 ? Math.floor(fromVersion) : SCHEMA_VERSION;
    var cur = settings;
    while (v < SCHEMA_VERSION) {
      if (typeof MIGRATIONS[v] === 'function') cur = MIGRATIONS[v](cur);
      v++;
    }
    return cur;
  }

  function fromStorage(items) {
    var raw = {};
    SES.defs.list.forEach(function (def) { raw[def.id] = items[KEY_PREFIX + def.id]; });
    return sanitize(migrate(raw, items[KEY_VERSION]));
  }

  function storageKeys() {
    return [KEY_VERSION].concat(SES.defs.list.map(function (d) { return KEY_PREFIX + d.id; }));
  }

  function load() {
    return g.chrome.storage.sync.get(storageKeys()).then(fromStorage);
  }

  /* Merge a patch into one module's settings and store the cleaned result. */
  /* Changes are written one after another: two made in quick succession (a slider moved by
     two key presses) would otherwise each read the old value, and the earlier could land last. */
  var writes = Promise.resolve();
  function setModule(id, patch) {
    var def = SES.defs.byId[id];
    if (!def) return Promise.reject(new Error('unknown module ' + id));
    var key = KEY_PREFIX + id;
    var write = function () {
      return g.chrome.storage.sync.get([key]).then(function (items) {
        var cur = cleanModule(def, items[key]);
        var next = cleanModule(def, Object.assign({}, cur, patch));
        var item = {};
        item[key] = next;
        item[KEY_VERSION] = SCHEMA_VERSION;
        return g.chrome.storage.sync.set(item).then(function () { return next; });
      });
    };
    var done = writes.then(write, write);
    writes = done.catch(function () {});
    return done;
  }

  function replaceAll(settings) {
    var clean = sanitize(settings);
    var write = {};
    write[KEY_VERSION] = SCHEMA_VERSION;
    SES.defs.list.forEach(function (def) { write[KEY_PREFIX + def.id] = clean[def.id]; });
    return g.chrome.storage.sync.set(write).then(function () { return clean; });
  }

  /* cb(settings) after any change to SES's synced settings, from this device or another. */
  function onChange(cb) {
    function listener(changes, area) {
      if (area !== 'sync') return;
      var mine = Object.keys(changes).some(function (k) { return k.indexOf(KEY_PREFIX) === 0; });
      if (!mine) return;
      load().then(cb).catch(function (e) { SES.warn('could not re-read settings:', e); });
    }
    g.chrome.storage.onChanged.addListener(listener);
    return function () { g.chrome.storage.onChanged.removeListener(listener); };
  }

  function exportText(settings) {
    return JSON.stringify({
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      settings: sanitize(settings)
    }, null, 2);
  }

  /* An imported file is untrusted. Returns { ok: true, settings } or { ok: false, error }
     where error is one of 'too_big', 'not_json', 'not_ses'. */
  function importText(text) {
    if (typeof text !== 'string' || text.length > MAX_IMPORT_CHARS) return { ok: false, error: 'too_big' };
    var data = SES.safeParse(text);
    if (!SES.isPlainObject(data)) return { ok: false, error: 'not_json' };
    if (data.app !== APP_ID || !SES.isPlainObject(data.settings)) return { ok: false, error: 'not_ses' };
    return { ok: true, settings: sanitize(migrate(data.settings, data.schemaVersion)) };
  }

  SES.settings = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    KEY_PREFIX: KEY_PREFIX,
    MIGRATIONS: MIGRATIONS,
    defaults: function () { return sanitize({}); },
    sanitize: sanitize,
    migrate: migrate,
    load: load,
    setModule: setModule,
    replaceAll: replaceAll,
    onChange: onChange,
    exportText: exportText,
    importText: importText
  };
})(globalThis);
