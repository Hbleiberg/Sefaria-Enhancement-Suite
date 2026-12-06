/* Hebrew font switcher: its settings controls (src/ui/ui-common.js says what env is). On the
   options page: a list of fonts, each with a sample in that font, and the place to upload,
   choose and remove your own. In a tab, where the host's own list already offers the fonts:
   the upload alone. Nothing here runs until it is asked to draw, and only the options page
   loads a sample font or follows the font store. */
(function (g) {
  'use strict';
  var SES = g.SES, doc = g.document;
  var ui = SES.ui, t = SES.i18n.t, lib = SES.fontLib;
  /* Genesis 1:1, with cantillation marks for the fonts that have them and without for the rest. */
  var SAMPLE = 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים';
  var SAMPLE_VOWELS = 'בְּרֵאשִׁית בָּרָא אֱלֹהִים';

  var mine = [];            // uploaded fonts on this device
  var mineLoaded = false;
  var confirming = '';      // id of the uploaded font whose removal is being confirmed
  var message = null;       // { text, kind } shown under the upload button
  var faces = {};           // family -> true once its sample font was requested
  var following = false;    // the options page asked for the uploaded fonts and follows them

  function refresh(env) {
    return SES.fontStore.list().then(function (list) {
      mine = list;
      mineLoaded = true;
      return env.redraw();
    }).catch(function (e) { SES.warn('could not read the uploaded fonts:', e); });
  }

  /* Samples are drawn in the real font. This page is the extension's own, so a bundled font
     loads from its file; an uploaded one loads from its stored bytes. */
  function sampleFamily(key, load) {
    var family = 'SES sample ' + key;
    if (!faces[family]) {
      faces[family] = true;
      Promise.resolve().then(load).then(function (srcOrBytes) {
        if (!srcOrBytes) return undefined;
        var face = new g.FontFace(family, srcOrBytes);
        return face.load().then(function () { doc.fonts.add(face); });
      }).catch(function () { /* the sample stays in the page's font */ });
    }
    return family;
  }

  /* No family: no sample (this page cannot show Sefaria's own font). */
  function sample(family, text) {
    if (!family) return null;
    var s = ui.el('span', { class: 'fsample', lang: 'he', dir: 'rtl', text: text });
    s.style.fontFamily = '"' + family + '", serif';
    return s;
  }

  function item(name, value, label, checked, family, extra, onPick, text) {
    var input = ui.el('input', { type: 'radio', name: name, value: value, 'data-key': 'opt.fonts.font:' + value });
    input.checked = checked;
    ui.on(input, 'change', function () { if (input.checked) onPick(value); });
    var body = ui.el('span', { class: 'ftext' }, [ui.el('span', { class: 'fname', text: label }), extra]);
    return ui.el('label', { class: 'fitem' }, [input, body, sample(family, text || SAMPLE)]);
  }

  function note(text, kind, env) {
    message = text ? { text: text, kind: kind || '' } : null;
    env.redraw();
  }

  /* In Sefaria's page, in one engine, a file and a FontFace belong to the page, and so do
     the promises they hand back: a callback given to one must return nothing of ours, or the
     page is refused the look it needs at it. So each is waited for through a promise of our
     own, and the bytes are copied into an array of our own. */
  function bytesOf(file) {
    return new Promise(function (resolve, reject) {
      file.arrayBuffer().then(function (buf) { resolve(new Uint8Array(new Uint8Array(buf))); }, function () { reject(new Error('unreadable')); });
    });
  }

  /* The signature can be right and the font still broken: ask the browser to load it. */
  function usable(u8) {
    return new Promise(function (resolve) {
      try {
        new g.FontFace('SES trial', u8.buffer.slice(0)).load().then(function () { resolve(true); }, function () { resolve(false); });
      } catch (e) { resolve(false); }
    });
  }

  function upload(file, save, env) {
    if (!file) return;
    if (file.size > lib.MAX_BYTES) { note(t('fontsErrBig'), 'error', env); return; }
    var name = String(file.name);
    bytesOf(file).then(function (u8) {
      if (!lib.kind(u8)) throw Object.assign(new Error('bad'), { code: 'bad' });
      return usable(u8).then(function (ok) {
        if (!ok) throw Object.assign(new Error('bad'), { code: 'bad' });
        return SES.fontStore.add(name, u8);
      });
    }).then(function (entry) {
      message = { text: t('fontsAdded', [entry.name]), kind: 'ok' };
      /* In a tab, as with the list above it there, choosing a font also switches it on. */
      return save(env.full ? { font: 'user:' + entry.id } : { on: true, font: 'user:' + entry.id });
    }).then(function () { return refresh(env); }).catch(function (e) {
      var key = { big: 'fontsErrBig', full: 'fontsErrFull', space: 'fontsErrSpace' }[e && e.code] || 'fontsErrBad';
      note(t(key), 'error', env);
    });
  }

  /* The upload button, its hint and what the last upload came to. */
  function uploadRow(save, env) {
    var up;
    if (env.dialogs) {
      up = ui.fileButton(t('fontsUpload'), '.ttf,.otf,.woff,.woff2', function (f) { upload(f, save, env); }, 'font.upload', 'data-font-file');
    } else {
      /* The file window would close this host: upload on the options page instead. */
      up = ui.el('button', { type: 'button', class: 'btn', text: t('fontsUpload'), title: t('uiOpensOptions'), 'data-key': 'font.upload' });
      ui.on(up, 'click', function () { env.openOptions('mod-fonts'); });
    }
    var status = ui.el('p', { class: 'note' + (message && message.kind ? ' ' + message.kind : ''), role: 'status', 'aria-live': 'polite', 'data-font-note': '' });
    status.textContent = message ? message.text : '';
    return [ui.el('div', { class: 'row' }, [up, ui.el('span', { class: 'muted small', text: t('fontsUploadHint') })]), status];
  }

  SES.optionsUI.fonts = function (container, opts, save, def, env) {
    if (!env.full) {
      uploadRow(save, env).forEach(function (node) { container.appendChild(node); });
      return;
    }
    if (!following) {
      following = true;
      refresh(env);
      SES.fontStore.onChange(function () { refresh(env); });
    }
    var find = function (key) { return env.root.querySelector('[data-key="' + key + '"]'); };
    var name = ui.nextId('font');
    var pick = function (value) { save({ font: value }); };
    var list = ui.el('fieldset', { class: 'fontlist' }, [ui.el('legend', { text: t('opt_fonts_font') })]);

    list.appendChild(ui.el('div', { class: 'fgroup' }, [
      item(name, def.SEFARIA, t('fontsSefaria'), opts.font === def.SEFARIA, '', null, pick)
    ]));

    def.groups.forEach(function (grp) {
      var box = ui.el('div', { class: 'fgroup' }, [ui.el('div', { class: 'glabel', text: t(grp.label) })]);
      def.fonts.filter(function (f) { return f.group === grp.id; }).forEach(function (f) {
        var family = sampleFamily(f.id, function () { return 'url("../../fonts/' + f.file + '")'; });
        var tag = f.marks === 'all' ? null : ui.el('span', { class: 'ftag', text: t('fontsNoTaamim') });
        box.appendChild(item(name, f.id, f.name, opts.font === f.id, family, tag, pick, f.marks === 'all' ? SAMPLE : SAMPLE_VOWELS));
      });
      list.appendChild(box);
    });

    var mineBox = ui.el('div', { class: 'fgroup' }, [ui.el('div', { class: 'glabel', text: t('fontsGroupMine') })]);
    mine.forEach(function (e) {
      var value = 'user:' + e.id;
      var family = sampleFamily('user-' + e.id, function () {
        return SES.fontStore.bytes(e.id).then(function (u8) { return u8 ? u8.buffer : null; });
      });
      var row = ui.el('div', { class: 'frow' }, [item(name, value, e.name, opts.font === value, family, null, pick)]);
      if (confirming === e.id) {
        var yes = ui.el('button', { type: 'button', class: 'btn danger', text: t('fontsRemoveYes'), 'data-key': 'font.remove.yes' });
        var no = ui.el('button', { type: 'button', class: 'btn', text: t('fontsRemoveNo'), 'data-key': 'font.remove:' + e.id });
        ui.on(yes, 'click', function () {
          confirming = '';
          var after = opts.font === value ? save({ font: def.SEFARIA }) : Promise.resolve();
          Promise.resolve(after).then(function () { return SES.fontStore.remove(e.id); }).then(function () {
            message = { text: t('fontsRemoved', [e.name]), kind: 'ok' };
            return refresh(env);
          }).then(function () {
            var up = find('font.upload');
            if (up) up.focus();
          });
        });
        ui.on(no, 'click', function () { confirming = ''; env.redraw(); });
        row.appendChild(ui.el('span', { class: 'fconfirm', role: 'group', 'aria-label': t('fontsRemoveAsk', [e.name]) }, [
          ui.el('span', { class: 'small', text: t('fontsRemoveAsk', [e.name]) }), yes, no
        ]));
      } else {
        var rm = ui.el('button', {
          type: 'button', class: 'btn', text: t('fontsRemove'),
          'aria-label': t('fontsRemoveLabel', [e.name]), 'data-key': 'font.remove:' + e.id
        });
        ui.on(rm, 'click', function () {
          confirming = e.id;
          env.redraw().then(function () {
            var y = find('font.remove.yes');
            if (y) y.focus();
          });
        });
        row.appendChild(rm);
      }
      mineBox.appendChild(row);
    });

    uploadRow(save, env).forEach(function (node) { mineBox.appendChild(node); });
    list.appendChild(mineBox);

    container.appendChild(list);

    var missing = mineLoaded && opts.font.indexOf('user:') === 0 &&
      !mine.some(function (e) { return 'user:' + e.id === opts.font; });
    if (missing) container.appendChild(ui.el('p', { class: 'note error', text: t('fontsMissing') }));
    container.appendChild(ui.el('p', { class: 'muted small', text: t('fontsTaamimNote') }));
  };
})(globalThis);
