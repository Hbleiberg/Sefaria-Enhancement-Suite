/* A small stand-in for Sefaria's reader, written by hand for the tests. It builds the same
   element tree and class names the live site uses and re-renders the way React does there:
   the vowels switch replaces a span's children, a language change replaces the spans, scrolling
   appends sections. It also keeps a log of the events Sefaria handles (verse click, copy,
   Enter, Escape) so a test can prove SES swallowed none of them. And like the live site it
   puts each verse number beside its verse by script, when it draws the text and when the window
   changes size, and at no other time. Each main panel has the live site's bar (close, the
   text's name, bookmark, the "A" of the text settings), mirrored in the Hebrew interface, and
   a pop-up can be put over the whole page the two ways a site can: added, or only shown. */
(function () {
  'use strict';
  var V = window.FIXTURE_VERSES;
  var MARKS = /[֑-ׇֽֿׁׂׅׄ]/g;
  var state = { vowels: 'all', lang: 'bilingual', layout: 'stacked', flow: 'segmented', color: 'light', loaded: 5, panels: 1, sidebar: false };
  var log = [];

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  /* 'all': vowels and cantillation; 'partial': vowels only (Sefaria also drops the meteg); 'none'. */
  var TEAMIM = /[\u0591-\u05AF\u05BD]/g;
  function heHtml(v) {
    if (state.vowels === 'all') return v.he;
    return v.he.replace(state.vowels === 'partial' ? TEAMIM : MARKS, '');
  }

  function segment(v, i) {
    var seg = el('div', 'segment showNamedEntityLinks');
    seg.tabIndex = 0;
    seg.setAttribute('data-ref', v.ref);
    var num = el('div', 'segmentNumber sans-serif');
    var inner = el('span', 'segmentNumberInner');
    var numSpan = el('span', 'contentSpan ' + (state.lang === 'hebrew' ? 'he' : 'en'), String(i + 1));
    numSpan.lang = state.lang === 'hebrew' ? 'he' : 'en';
    inner.appendChild(numSpan); num.appendChild(inner); seg.appendChild(num);
    var p = el('p', 'segmentText');
    if (state.lang !== 'english') {
      var he = el('span', 'contentSpan he primary', heHtml(v)); he.lang = 'he'; p.appendChild(he);
    }
    if (state.lang !== 'hebrew') {
      var en = el('span', 'contentSpan en translation', v.en); en.lang = 'en'; p.appendChild(en);
    }
    seg.appendChild(p);
    return seg;
  }

  /* The bar at the top of a text panel, with the class names the live site uses. */
  function bar() {
    var outer = el('div', 'readerControlsOuter');
    var header = el('header', 'readerControls fullPanel');
    var inner = el('div', 'readerControlsInner');
    var left = el('div', 'leftButtons', '<a class="readerNavMenuCloseButton" aria-label="Close" href="#close">×</a>');
    var name = el('div', 'readerTextToc', '<div class="readerControlsTitle"><h1>Genesis 1</h1></div>');
    var right = el('div', 'rightButtons',
      '<div class="saveButton" aria-label="Save"></div>' +
      '<div class="readerDropdownMenu"><div class="dropdownLinks-button">' +
      '<div class="readerOptionsTooltip tooltip-toggle" aria-label="Text display options">' +
      '<span class="readerOptions" tabindex="0" role="button"><span class="int-en">A</span></span></div></div></div>');
    right.querySelector('.readerOptions').addEventListener('click', function () { log.push('text-settings'); });
    inner.appendChild(left); inner.appendChild(name); inner.appendChild(right);
    header.appendChild(inner); outer.appendChild(header);
    return outer;
  }

  function panel(n) {
    var box = el('div', 'readerPanelBox');
    var rp = el('div', 'readerPanel serif ' + [state.lang, state.layout, state.flow, state.color].join(' '));
    rp.id = 'panel-' + n;
    rp.appendChild(bar());
    var content = el('div', 'readerContent');
    var col = el('div', 'textColumn');
    var range = el('div', 'textRange basetext');
    var text = el('div', 'text');
    var innerText = el('div', 'textInner');
    var span = el('span', 'rangeSpan');
    V.slice(0, state.loaded).forEach(function (v, i) { span.appendChild(segment(v, i)); });
    innerText.appendChild(span); text.appendChild(innerText); range.appendChild(text); col.appendChild(range);
    content.appendChild(col); rp.appendChild(content); box.appendChild(rp);
    col.addEventListener('scroll', function () {
      if (col.scrollTop + col.clientHeight >= col.scrollHeight - 40) api.loadMore();
    });
    return box;
  }

  function sidebar() {
    var box = el('div', 'readerPanelBox sidebar');
    var rp = el('div', 'readerPanel serif bilingual stacked light');
    var cp = el('div', 'connectionsPanel textList');
    /* A commentary quoted in the sidebar: the Hebrew can sit in the .en span. */
    [V[0], V[2]].forEach(function (v, i) {
      var seg = el('div', 'segment');
      seg.setAttribute('data-ref', 'Rashi on ' + v.ref);
      var p = el('p', 'segmentText');
      var a = el('span', 'contentSpan he primary', v.he); a.lang = 'he';
      var b = el('span', 'contentSpan en translation', i ? v.he : v.en); b.lang = 'en';
      p.appendChild(a); p.appendChild(b); seg.appendChild(p); cp.appendChild(seg);
    });
    rp.appendChild(cp); box.appendChild(rp);
    return box;
  }

  /* Where each verse is, written as its number's `top`. */
  function placeNumbers() {
    document.querySelectorAll('.basetext .segment').forEach(function (seg) {
      var num = seg.querySelector('.segmentNumber');
      if (!num) return;
      num.style.top = Math.round(seg.offsetTop) + 'px';
      num.style.display = 'block';
    });
  }

  function render() {
    var wrap = document.getElementById('panelWrapBox');
    wrap.textContent = '';
    for (var i = 0; i < state.panels; i++) wrap.appendChild(panel(i));
    if (state.sidebar) wrap.appendChild(sidebar());
    placeNumbers();
  }

  var api = window.fixture = {
    state: state,
    log: log,
    /* How many times the window was said to have changed size. */
    resizes: 0,
    render: render,
    /* Like Sefaria's vowels switch: same spans, new children. */
    setVowels: function (mode) {
      state.vowels = mode;
      document.querySelectorAll('.basetext .segment').forEach(function (seg) {
        var v = V.find(function (x) { return x.ref === seg.getAttribute('data-ref'); });
        var he = seg.querySelector('p.segmentText > .contentSpan.he');
        if (he && v) he.innerHTML = heHtml(v);
      });
      placeNumbers();
    },
    /* Like a language change: the spans themselves are replaced. */
    setLanguage: function (lang) {
      state.lang = lang;
      document.querySelectorAll('.readerPanelBox:not(.sidebar) .readerPanel').forEach(function (rp) {
        rp.classList.remove('hebrew', 'english', 'bilingual'); rp.classList.add(lang);
        rp.querySelectorAll('.basetext .segment').forEach(function (seg, i) {
          var v = V.find(function (x) { return x.ref === seg.getAttribute('data-ref'); });
          seg.replaceWith(segment(v, V.indexOf(v)));
        });
      });
      placeNumbers();
    },
    setLayout: function (layout) {
      document.querySelectorAll('.readerPanel').forEach(function (rp) {
        rp.classList.remove('stacked', 'heLeft', 'heRight'); rp.classList.add(layout);
      });
      state.layout = layout;
      placeNumbers();
    },
    setFlow: function (flow) {
      document.querySelectorAll('.readerPanel').forEach(function (rp) {
        rp.classList.remove('segmented', 'continuous'); rp.classList.add(flow);
      });
      state.flow = flow;
      placeNumbers();
    },
    setColor: function (color) {
      document.querySelectorAll('.readerPanel').forEach(function (rp) {
        rp.classList.remove('light', 'dark', 'sepia'); rp.classList.add(color);
      });
      state.color = color;
    },
    /* Like scrolling to the end: more verses are appended, none removed. */
    loadMore: function () {
      if (state.loaded >= V.length) return false;
      var from = state.loaded;
      state.loaded = V.length;
      document.querySelectorAll('.basetext .rangeSpan').forEach(function (span) {
        V.slice(from).forEach(function (v, i) { span.appendChild(segment(v, from + i)); });
      });
      placeNumbers();
      return true;
    },
    addPanel: function () { state.panels = 2; render(); },
    /* The Hebrew interface: the page runs right to left, and so does each bar. */
    setInterface: function (name) {
      [document.body, document.querySelector('.readerApp')].forEach(function (n) {
        n.classList.remove('interface-english', 'interface-hebrew'); n.classList.add('interface-' + name);
      });
    },
    /* A pop-up over the whole page. 'add' and 'remove' change the document, as Sefaria's own
       does; 'show' and 'hide' only change how an element that is already there is drawn. */
    popup: function (how) {
      var box = document.getElementById('fixturePopup');
      if (how === 'add' && !box) {
        box = el('div', '', '<button type="button" id="fixturePopupClose">×</button>');
        box.id = 'fixturePopup';
        box.querySelector('button').addEventListener('click', function () { log.push('popup-close'); api.popup('remove'); });
        document.getElementById('s2').appendChild(box);
      } else if (how === 'remove' && box) box.remove();
      else if (how === 'show') document.getElementById('fixtureVeil').style.display = 'block';
      else if (how === 'hide') document.getElementById('fixtureVeil').style.display = 'none';
    },
    openSidebar: function () { state.sidebar = true; render(); },
    closeSidebar: function () { state.sidebar = false; render(); }
  };

  /* What Sefaria handles itself. */
  document.addEventListener('click', function (e) {
    var seg = e.target.closest && e.target.closest('.segment');
    if (seg) {
      document.querySelectorAll('.segment.highlight').forEach(function (s) { s.classList.remove('highlight'); });
      seg.classList.add('highlight');
      log.push('click:' + seg.getAttribute('data-ref'));
    }
  });
  document.addEventListener('keydown', function (e) {
    var seg = e.target.closest && e.target.closest('.segment');
    if (seg && (e.key === 'Enter' || e.key === ' ')) log.push('key:' + e.key + ':' + seg.getAttribute('data-ref'));
    if (e.key === 'Escape') log.push('escape');
  });
  document.addEventListener('copy', function (e) {
    var text = String(window.getSelection());
    e.clipboardData.setData('text/plain', text + '\n\nFixture source line');
    e.preventDefault();
    log.push('copy:' + text.length);
  });
  document.addEventListener('mouseup', function () {
    var text = String(window.getSelection());
    if (text) log.push('select:' + text.length);
  });

  window.addEventListener('resize', function () { api.resizes++; placeNumbers(); });

  render();
})();
