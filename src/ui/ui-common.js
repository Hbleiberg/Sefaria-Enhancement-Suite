/* Pieces the popup, the options page and the settings button's list on Sefaria's page share:
   control builders, the body of a module's settings, the brand line, the feedback link.
   Everything is built with createElement and textContent.

   A module's own settings controls are drawn by its options.js:

     SES.optionsUI[id] = function (container, opts, save, def, env) { ... }
       container  an empty element, rebuilt on every draw
       opts       the module's current settings
       save       save(patch) stores a change (the host redraws when storage reports it)
       env        where it is being drawn:
                    root         the document, or the shadow root the controls live in
                    redraw()     draw again now (returns a promise)
                    full         true on the options page: samples and long notes are shown
                    dialogs      false where the browser's file or color window would close
                                 the host (the toolbar popup): such a control is then a
                                 button that opens the options page
                    dark()       is the surface the controls change dark right now
                    openOptions(anchor)  open the options page, at that card if named */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  var doc = g.document;
  var t = function (k, s) { return SES.i18n.t(k, s); };
  SES.optionsUI = SES.optionsUI || {};

  /* A page of the extension's own can be reached only by the extension. Controls drawn in
     Sefaria's page sit in an open shadow root that the page's own scripts can reach too, so
     there a control acts only on an event the browser made for a person. */
  var strict = (function () {
    try { return g.location.origin !== new g.URL(g.chrome.runtime.getURL('')).origin; }
    catch (e) { return true; }
  })();
  function on(node, type, fn) {
    node.addEventListener(type, function (e) {
      if (strict && !e.isTrusted) return;
      fn(e);
    });
  }

  function el(tag, attrs, children) {
    var node = doc.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'class') node.className = attrs[k];
      else if (attrs[k] !== false && attrs[k] != null) node.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  var uid = 0;
  function nextId(prefix) { return prefix + '-' + (++uid); }

  /* <span class="switch"><input type="checkbox" role="switch"><span class="track"></span></span> */
  function makeSwitch(labelledBy, checked, onChange, key) {
    var input = el('input', { type: 'checkbox', role: 'switch', 'aria-labelledby': labelledBy, 'data-key': key });
    input.checked = !!checked;
    on(input, 'change', function () { onChange(input.checked); });
    var wrap = el('span', { class: 'switch' }, [input, el('span', { class: 'track', 'aria-hidden': 'true' })]);
    wrap.input = input;
    return wrap;
  }

  /* A radio group drawn as a segmented control. choices: [{ value, label }]. */
  function makeSegmented(legend, choices, current, onChange, key) {
    var name = nextId('seg');
    var set = el('fieldset', { class: 'seg' }, [el('legend', { text: legend })]);
    choices.forEach(function (c) {
      var input = el('input', { type: 'radio', name: name, value: c.value, 'data-key': key + ':' + c.value });
      input.checked = c.value === current;
      on(input, 'change', function () { if (input.checked) onChange(c.value); });
      set.appendChild(el('label', {}, [input, el('span', { text: c.label })]));
    });
    return set;
  }

  /* A drop-down list. groups: [{ label, items: [{ value, label }] }]; a group with no label puts
     its items at the top level. */
  function makeSelect(labelledBy, groups, current, onChange, key) {
    var select = el('select', { class: 'select', 'aria-labelledby': labelledBy, 'data-key': key });
    groups.forEach(function (grp) {
      var host = grp.label ? el('optgroup', { label: grp.label }) : select;
      grp.items.forEach(function (it) { host.appendChild(el('option', { value: it.value, text: it.label })); });
      if (grp.label) select.appendChild(host);
    });
    select.value = current;
    on(select, 'change', function () { onChange(select.value); });
    return select;
  }

  /* Re-rendering replaces the controls; put the focus back on the one the user was on.
     Controls are matched by their data-key. root is where they live: the document (the
     default) or a shadow root. */
  function keepFocus(render, root) {
    var scope = root || doc;
    var active = scope.activeElement;
    var key = active && active.getAttribute ? active.getAttribute('data-key') : null;
    render();
    if (!key) return;
    var all = scope.querySelectorAll('[data-key]');
    for (var i = 0; i < all.length; i++) {
      if (all[i].getAttribute('data-key') === key) { all[i].focus(); return; }
    }
  }

  /* The label for one value of an enum option: message key 'opt_<module>_<option>_<value>'. */
  function optionLabel(def, optName, value) { return t('opt_' + def.id + '_' + optName + '_' + value); }

  /* A button that opens the browser's file window. It is a label around the real file input,
     so the browser opens the window itself (no click is made by script, which in Sefaria's
     page would travel on into the page), and the input keeps the keyboard and the focus.
     onFile gets the chosen File. */
  function fileButton(text, accept, onFile, key, mark) {
    var attrs = { type: 'file', accept: accept, class: 'vh', 'data-key': key };
    if (mark) attrs[mark] = '';
    var input = el('input', attrs);
    on(input, 'change', function () {
      var f = input.files && input.files[0];
      input.value = '';
      if (f) onFile(f);
    });
    return el('label', { class: 'btn filebtn' }, [input, el('span', { text: text })]);
  }

  /* Hand the person a text file to save. The link is never put in a document, so its click
     goes nowhere but to the browser. */
  function download(fileName, text, type) {
    var url = g.URL.createObjectURL(new g.Blob([text], { type: type || 'text/plain' }));
    var a = el('a', { href: url, download: fileName });
    a.click();
    g.setTimeout(function () { g.URL.revokeObjectURL(url); }, 1000);
  }

  /* One choice row for an enum option, labelled by 'opt_<module>_<option>'. */
  function enumField(def, name, spec, opts, save) {
    var values = spec.values.filter(function (v) {
      var need = spec.valueRequires && spec.valueRequires[v];
      return !need || SES.caps.has(need);
    });
    var label = t('opt_' + def.id + '_' + name);
    var seg = makeSegmented(label, values.map(function (v) {
      return { value: v, label: optionLabel(def, name, v) };
    }), opts[name], function (value) {
      var patch = {};
      patch[name] = value;
      save(patch);
    }, 'opt.' + def.id + '.' + name);
    return el('div', { class: 'field' }, [el('div', { class: 'label', text: label }), seg]);
  }

  /* The body of a module's settings: a choice row per visible enum option (but not one in
     `skip`, which the caller has drawn itself), then whatever the module's options.js adds.
     Returns the element; it is hidden when there is nothing in it. */
  function moduleBody(def, opts, save, env, skip) {
    var body = el('div', { class: 'body' });
    Object.keys(def.options).forEach(function (name) {
      var spec = def.options[name];
      if (spec.type !== 'enum' || spec.hidden || (skip && skip.indexOf(name) !== -1)) return;
      body.appendChild(enumField(def, name, spec, opts, save));
    });
    if (typeof SES.optionsUI[def.id] === 'function') {
      var custom = el('div', { class: 'body' });
      try { SES.optionsUI[def.id](custom, opts, save, def, env); }
      catch (e) { SES.warn('options for "' + def.id + '" could not be drawn:', e); }
      if (custom.childNodes.length) body.appendChild(custom);
    }
    body.hidden = !body.childNodes.length;
    return body;
  }

  /* Which browser, for the feedback subject only. It is never used to choose behavior. */
  function browserLabel() {
    var ua = g.navigator.userAgent || '';
    var m = /Firefox\/(\d+)/.exec(ua) || /Edg\/(\d+)/.exec(ua) || /Chrome\/(\d+)/.exec(ua);
    if (!m) return 'unknown browser';
    var name = m[0].indexOf('Firefox') === 0 ? 'Firefox' : m[0].indexOf('Edg') === 0 ? 'Edge' : 'Chrome';
    return name + ' ' + m[1];
  }

  function feedbackHref() {
    var version = g.chrome.runtime.getManifest().version;
    var subject = t('extName') + ' ' + version + ' (' + browserLabel() + ')';
    return 'mailto:Harrison@IvritSuite.com?subject=' + encodeURIComponent(subject);
  }

  /* "Powered by IvritSuite" and "Send feedback". */
  function brandLine() {
    var powered = el('span', {}, [
      doc.createTextNode(t('uiPoweredBy') + ' '),
      el('a', { href: 'https://ivritsuite.com', target: '_blank', rel: 'noopener', text: 'IvritSuite' })
    ]);
    var feedback = el('a', { href: feedbackHref(), text: t('uiSendFeedback') });
    return el('div', { class: 'brandline' }, [powered, feedback]);
  }

  SES.ui = {
    el: el,
    on: on,
    nextId: nextId,
    fileButton: fileButton,
    download: download,
    moduleBody: moduleBody,
    enumField: enumField,
    makeSwitch: makeSwitch,
    makeSegmented: makeSegmented,
    makeSelect: makeSelect,
    optionLabel: optionLabel,
    keepFocus: keepFocus,
    brandLine: brandLine,
    browserLabel: browserLabel
  };
})(globalThis);
