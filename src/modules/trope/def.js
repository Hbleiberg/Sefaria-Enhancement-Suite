/* Trope colors: declaration. docs/modules/trope.md. */
(function (g) {
  'use strict';
  g.SES.defs.register({
    id: 'trope',
    section: 'read',
    name: 'modTropeName',
    description: 'modTropeDesc',
    defaultOn: false,
    requires: ['highlights'],
    quick: 'look',
    options: {
      look: { type: 'enum', values: ['highlight', 'underline'], default: 'highlight', valueRequires: { underline: 'highlightUnderline' } },
      /* What a color stands for: the phrase a word belongs to, or the word's own mark. */
      by: { type: 'enum', values: ['phrase', 'mark'], default: 'phrase' },
      /* Which tradition's names the settings use for the marks and the phrases. */
      names: { type: 'enum', values: ['ashkenazi', 'sephardi'], default: 'ashkenazi' },
      colors: { type: 'colorMap', keys: g.SES.trope.KEYS },
      markColors: { type: 'colorMap', keys: g.SES.trope.MARK_KEYS },
      /* By mark: the marks left uncolored (a list, so a mark added later starts colored). */
      marksOff: { type: 'custom', default: [], clean: g.SES.trope.cleanMarksOff }
    }
  });
})(globalThis);
