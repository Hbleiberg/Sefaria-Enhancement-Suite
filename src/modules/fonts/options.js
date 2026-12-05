/* Hebrew font switcher: its part of the options page. A list of fonts, each with a sample in
   that font, and the place to upload, choose and remove your own. */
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

  function refresh() {
    return SES.fontStore.list().then(function (list) {
      mine = list;
      mineLoaded = true;
      return SES.optionsRender();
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
    input.addEventListener('change', function () { if (input.checked) onPick(value); });
    var body = ui.el('span', { class: 'ftext' }, [ui.el('span', { class: 'fname', text: label }), extra]);
    return ui.el('label', { class: 'fitem' }, [input, body, sample(family, text || SAMPLE)]);
  }

  function note(text, kind) {
    message = text ? { text: text, kind: kind || '' } : null;
    SES.optionsRender();
  }

  function upload(file, save) {
    if (!file) return;
    if (file.size > lib.MAX_BYTES) { note(t('fontsErrBig'), 'error'); return; }
    file.arrayBuffer().then(function (buf) {
      var u8 = new Uint8Array(buf);
      if (!lib.kind(u8)) throw Object.assign(new Error('bad'), { code: 'bad' });
      /* The signature is right; make sure the browser can really use it. */
      return new g.FontFace('SES trial', buf.slice(0)).load().then(function () {
        return SES.fontStore.add(file.name, u8);
      }, function () { throw Object.assign(new Error('bad'), { code: 'bad' }); });
    }).then(function (entry) {
      message = { text: t('fontsAdded', [entry.name]), kind: 'ok' };
      return save({ font: 'user:' + entry.id });
    }).then(refresh).catch(function (e) {
      var key = { big: 'fontsErrBig', full: 'fontsErrFull', space: 'fontsErrSpace' }[e && e.code] || 'fontsErrBad';
      note(t(key), 'error');
    });
  }

  SES.optionsUI.fonts = function (container, opts, save, def) {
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
        yes.addEventListener('click', function () {
          confirming = '';
          var after = opts.font === value ? save({ font: def.SEFARIA }) : Promise.resolve();
          Promise.resolve(after).then(function () { return SES.fontStore.remove(e.id); }).then(function () {
            message = { text: t('fontsRemoved', [e.name]), kind: 'ok' };
            return refresh();
          }).then(function () {
            var up = doc.querySelector('[data-key="font.upload"]');
            if (up) up.focus();
          });
        });
        no.addEventListener('click', function () { confirming = ''; SES.optionsRender(); });
        row.appendChild(ui.el('span', { class: 'fconfirm', role: 'group', 'aria-label': t('fontsRemoveAsk', [e.name]) }, [
          ui.el('span', { class: 'small', text: t('fontsRemoveAsk', [e.name]) }), yes, no
        ]));
      } else {
        var rm = ui.el('button', {
          type: 'button', class: 'btn', text: t('fontsRemove'),
          'aria-label': t('fontsRemoveLabel', [e.name]), 'data-key': 'font.remove:' + e.id
        });
        rm.addEventListener('click', function () {
          confirming = e.id;
          SES.optionsRender().then(function () {
            var y = doc.querySelector('[data-key="font.remove.yes"]');
            if (y) y.focus();
          });
        });
        row.appendChild(rm);
      }
      mineBox.appendChild(row);
    });

    var file = ui.el('input', { type: 'file', accept: '.ttf,.otf,.woff,.woff2', hidden: true, 'data-font-file': '' });
    var up = ui.el('button', { type: 'button', class: 'btn', text: t('fontsUpload'), 'data-key': 'font.upload' });
    up.addEventListener('click', function () { file.click(); });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      file.value = '';
      upload(f, save);
    });
    mineBox.appendChild(ui.el('div', { class: 'row' }, [up, file, ui.el('span', { class: 'muted small', text: t('fontsUploadHint') })]));
    var status = ui.el('p', { class: 'note' + (message && message.kind ? ' ' + message.kind : ''), role: 'status', 'aria-live': 'polite', 'data-font-note': '' });
    status.textContent = message ? message.text : '';
    mineBox.appendChild(status);
    list.appendChild(mineBox);

    container.appendChild(list);

    var missing = mineLoaded && opts.font.indexOf('user:') === 0 &&
      !mine.some(function (e) { return 'user:' + e.id === opts.font; });
    if (missing) container.appendChild(ui.el('p', { class: 'note error', text: t('fontsMissing') }));
    container.appendChild(ui.el('p', { class: 'muted small', text: t('fontsTaamimNote') }));
  };

  doc.addEventListener('DOMContentLoaded', function () {
    refresh();
    SES.fontStore.onChange(refresh);
  });
})(globalThis);
