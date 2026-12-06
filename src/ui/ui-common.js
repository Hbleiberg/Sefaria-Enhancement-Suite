/* Pieces the popup and the options page share: control builders, the brand line, the feedback
   link. Everything is built with createElement and textContent. */
(function (g) {
  'use strict';
  var SES = g.SES = g.SES || {};
  var doc = g.document;
  var t = function (k, s) { return SES.i18n.t(k, s); };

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
    input.addEventListener('change', function () { onChange(input.checked); });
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
      input.addEventListener('change', function () { if (input.checked) onChange(c.value); });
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
    select.addEventListener('change', function () { onChange(select.value); });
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
    nextId: nextId,
    makeSwitch: makeSwitch,
    makeSegmented: makeSegmented,
    makeSelect: makeSelect,
    optionLabel: optionLabel,
    keepFocus: keepFocus,
    brandLine: brandLine,
    browserLabel: browserLabel
  };
})(globalThis);
