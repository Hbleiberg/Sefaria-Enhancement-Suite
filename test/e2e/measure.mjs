/* Runs inside a page: finds surfaces that are still light and text that is hard to read against
   its background. Used by the dark suite and by scripts/audit-dark.mjs. It takes no arguments
   and closes over nothing, so it can be handed to page.evaluate as it is. */
export function measure() {
  const lum = ([r, g, b]) => {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const parse = s => {
    const m = /rgba?\(([^)]+)\)/.exec(s || '');
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).map(Number);
    return { rgb: [p[0], p[1], p[2]], a: p.length > 3 ? p[3] : 1 };
  };
  const sig = el => {
    const one = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') +
      [...e.classList].slice(0, 4).map(c => '.' + c).join('');
    const parent = el.parentElement;
    return (parent && parent !== document.body ? one(parent) + ' > ' : '') + one(el);
  };
  const backdrop = el => {
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0.5) return c.rgb;
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && /gradient/.test(cs.backgroundImage)) return null;
    }
    return [255, 255, 255];
  };
  const lightBg = {}, lowText = {}, images = {};
  const add = (map, key, extra) => { (map[key] = map[key] || { n: 0, ...extra }).n++; };
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    const bg = parse(cs.backgroundColor);
    if (bg && bg.a > 0.5 && lum(bg.rgb) > 0.55 && r.width * r.height >= 600) {
      add(lightBg, sig(el) + '  ' + cs.backgroundColor, {});
    }
    if (el.tagName === 'IMG' || el.tagName === 'svg') {
      const src = el.tagName === 'IMG' ? (el.getAttribute('src') || '').split('?')[0].slice(-60) : 'inline svg';
      if (/\.svg$|inline svg/.test(src)) add(images, src + '  filter:' + (cs.filter === 'none' ? 'none' : 'yes'), {});
      continue;
    }
    let hasText = false;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim().length > 1) { hasText = true; break; }
    if (!hasText) continue;
    const fg = parse(cs.color);
    const back = backdrop(el);
    if (!fg || !back) continue;
    const a = lum(fg.rgb), b = lum(back);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 3.2) {
      add(lowText, sig(el) + '  ' + cs.color + ' on rgb(' + back.join(', ') + ')  ' + ratio.toFixed(1),
        { sample: el.textContent.trim().slice(0, 30) });
    }
  }
  const top = (map, n) => Object.entries(map).sort((x, y) => y[1].n - x[1].n).slice(0, n)
    .map(([k, v]) => `${String(v.n).padStart(4)}  ${k}${v.sample ? '  "' + v.sample + '"' : ''}`);
  return { lightBg: top(lightBg, 40), lowText: top(lowText, 40), images: top(images, 60) };
}
