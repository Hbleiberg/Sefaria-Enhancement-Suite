/* dark.css is read as text: every rule that changes the page must be switched by the attribute
   and kept off paper. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../../src/modules/dark/dark.css', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

test('the only rule outside @media screen is the marker', () => {
  const at = css.indexOf('@media screen');
  assert.ok(at > 0);
  assert.equal(css.slice(0, at).replace(/\s+/g, ' ').trim(), 'html { --ses-dark-css: 1; }');
  let depth = 0, end = -1;
  for (let i = css.indexOf('{', at); i < css.length; i++) {
    if (css[i] === '{') depth++;
    if (css[i] === '}' && --depth === 0) { end = i; break; }
  }
  assert.equal(css.slice(end + 1).trim(), '', 'nothing follows the @media screen block');
});

test('every selector inside is gated on html[data-ses-dark]', () => {
  const body = css.slice(css.indexOf('{', css.indexOf('@media screen')) + 1, css.lastIndexOf('}'));
  const bad = [];
  for (const m of body.matchAll(/([^{}]+)\{[^{}]*\}/g)) {
    for (const sel of m[1].split(/,(?![^()]*\))/)) {
      if (!sel.trim().startsWith('html[data-ses-dark]')) bad.push(sel.trim());
    }
  }
  assert.deepEqual(bad, []);
});

test('no rule loads anything from the network', () => {
  assert.equal(/url\(|@import|@font-face/.test(css), false);
});
