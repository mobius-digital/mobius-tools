// node tests/ember.mjs (from profit/v6). Cole's Ember Night design notes (11-29) with fix 1 of 11-30: the single day hero
// is the ONE gradient bar by hour on Home and the number panel, desktop and phone (dots only in the #/design promo); every other bar is the ember gradient; the compare period
// is ONE dashed step line over the bars (no gray compare bars anywhere); one orange (the same gradient stops in light
// and dark); every line a monotone cubic that never passes the min or max of the two points it joins.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';

/* a tiny DOM, enough for the kit's h() / svgNode() / tooltip() (the same one tests/bars.mjs uses) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this._html = ''; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { this.children.push(...k); }
  replaceChildren(...k) { this.children = k; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  get nodeType() { return 1; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html; }
  get content() { const html = this._html; return { firstChild: Object.assign(new El('svg'), { outerHTML: html, firstChild: Object.assign(new El('rect'), { outerHTML: html }) }) }; }
  querySelector() { return null; } querySelectorAll() { return []; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }), getElementById: () => null, body: null, documentElement: { dataset: { motion: 'reduced' } }, addEventListener() {} };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const E = await import('../kit/ember.js');
const SS = await import('../kit/storesales.js');
const { monotonePath } = await import('../kit/curve.js');
const { stepMarkup, columnMarkup } = await import('../kit/bar.js');

const day = Array.from({ length: 24 }, (_, i) => (i < 6 ? 0 : 120 + i * 35));
const cmp = day.map(v => v * 0.85);
const dots = s => (s.match(/<circle class="hc-d[ "]/g) || []).length;
const svgOf = c => c.svg.outerHTML || '';
const textOf = el => (el && el.children ? el.children.map(textOf).join(' ') : el && el.text != null ? el.text : '');

await ok('the single day hero is gradient bars, desktop and phone; the legend names the day; no dots', () => {
  for (const phone of [false, true]) {
    const c = E.grainChart({ grain: 'hour', phone, hours: day, lastWeek: cmp, mer: day.map((v, i) => (i < 8 ? null : 2 + i / 30)), goal: 2.5, format: 'money', dayLabel: 'Sat, Nov 28', lastLabel: 'Sat, Nov 21' });
    assert.equal(c.kind, 'hour', 'phone ' + phone); assert.equal(c.style, 'bars', 'phone ' + phone);
    assert.equal(dots(svgOf(c)), 0, 'no dots, phone ' + phone);
    assert.match(svgOf(c), /class="bk bk-data hc-b/, 'gradient bars, phone ' + phone);
    assert.equal(c.unit, null);
    const legend = textOf(c.el);
    assert.match(legend, /Sat, Nov 28/, 'the legend names the day'); assert.doesNotMatch(legend, /1 dot =/);
    assert.match(legend, /Dashed: Sat, Nov 21/, 'the compare is named as the dashed line');
  }
  const ph = E.hourlyMarkup({ hours: day, width: 420, plotH: 180, padL: 40, padR: 38 });
  assert.equal(dots(ph.svg), 0); assert.equal(ph.unit, null);
  /* a page cannot ask for dots: style 'dots' still draws bars; only promo draws them */
  assert.equal(dots(E.hourlyMarkup({ hours: day, style: 'dots' }).svg), 0);
  assert.ok(dots(E.hourlyMarkup({ hours: day, promo: true }).svg) > 0, 'the promo keeps its dots');
});

await ok('no dot drawing outside the #/design promo: no page passes promo, no page asks for dots', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
  const files = walk(path.join(ROOT, 'pages')).map(f => path.relative(ROOT, f).split(path.sep).join('/'));
  for (const f of files) {
    const t = read(f);
    assert.doesNotMatch(t, /style: 'dots'|dotValue\(|1 dot = /, f + ' asks for dots');
    if (f.startsWith('pages/design/')) continue;
    /* Home passes this.promo, which is only set by ?promo=1 (the design link); nothing else passes promo: true */
    assert.doesNotMatch(t, /promo: true/, f + ' draws the promo');
  }
  const home = read('pages/home/index.js');
  assert.match(home, /this\.promo = qGet\('promo'\) === '1'/, 'Home promo only from the ?promo=1 address');
});

await ok('Home and the number panel draw the hourly hero (bars); the phone draws the same chart', () => {
  const home = read('pages/home/index.js');
  const dc = home.slice(home.indexOf('const dayChart = '), home.indexOf('if (storeOff)', home.indexOf('const dayChart = ')));
  assert.ok(dc.length > 50 && !/barsChart\(/.test(dc), 'Home day chart: no separate phone bar chart');
  assert.match(dc, /if \(phone\) return grainChart\(\{ grain: 'hour', phone: false/, 'the phone draws the same hourly chart');
  const panel = read('pages/metric/index.js');
  const sales = panel.slice(panel.indexOf("if (g.grain === 'hour') {"), panel.indexOf('const series = m.series || [];'));
  assert.match(sales, /const chart = grainChart\(\{ grain: 'hour', hours,/, 'the panel hero row');
});

await ok('no gray compare bars anywhere: the compare period is one dashed step path', () => {
  const hero = E.hourlyMarkup({ hours: day, lastWeek: cmp }).svg;
  const bars = E.hourlyMarkup({ hours: day, lastWeek: cmp, style: 'bars' }).svg;
  const ss = SS.storeSalesMarkup({ series: [{ value: 5 }, { value: 8 }, { value: 6 }], compare: [4, 9, null] }).svg;
  for (const [name, s] of [['hero', hero], ['hourly bars', bars], ['store sales', ss]]) {
    assert.doesNotMatch(s, /bk-cmp|hc-cb|bc-cb/, name + ': no gray compare bar');
    const paths = s.match(/<path class="bk-step[^"]*" d="([^"]+)"/g) || [];
    assert.equal(paths.length, 1, name + ': one step path');
    assert.match(paths[0], /d="M[\d.]+,[\d.]+ H[\d.]+( L[\d.]+,[\d.]+ H[\d.]+)*"/, name + ': horizontal steps joined by verticals');
  }
  /* a null compare value breaks the line instead of dropping to zero */
  assert.equal((stepMarkup([{ x0: 0, x1: 10, y: 5 }, null, { x0: 20, x1: 30, y: 8 }]).match(/M/g) || []).length, 2);
  assert.equal(stepMarkup([null, { y: null }]), '');
  /* columnMarkup draws only the data column */
  assert.doesNotMatch(columnMarkup({ x: 0, w: 10, y: 10, base: 50 }), /bk-cmp/);
  /* no source asks for a compare bar or a cmp column */
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
  const files = [...walk(path.join(ROOT, 'kit')), ...walk(path.join(ROOT, 'pages'))];
  const bad = files.filter(f => /cmpY|cmpCls|legendItem\('cmpbar'|kind: 'cmp', (cls|height)/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(bad.map(f => path.relative(ROOT, f)), [], 'compare bars still drawn');
  assert.doesNotMatch(read('kit/kit.css'), /\.lg-sw\.cmpbar|\.hc-cb|\.bc-cb/, 'no compare bar styles left');
});

/* tokens.css blocks: light first, the system dark block, the explicit dark block */
const tokens = read('tokens.css');
const blockOf = sel => { const i = tokens.indexOf(sel); const a = tokens.indexOf('{', i), b = tokens.indexOf('}', a); return tokens.slice(a + 1, b); };
const varsOf = text => Object.fromEntries([...text.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim().toUpperCase()]));
await ok('one orange: the gradient stops and the hero number are identical in light and dark', () => {
  const light = varsOf(blockOf(':root, .theme-light'));
  const darkSys = varsOf(blockOf(':root:not([data-theme="light"])'));
  const dark = varsOf(blockOf(':root[data-theme="dark"], .theme-dark'));
  const STOPS = ['data', 'data-hi', 'data-lo'];
  for (const k of STOPS) {
    assert.match(light[k] || '', /^#[0-9A-F]{6}$/, '--' + k + ' is set once, in the light block');
    const dk = { ...light, ...darkSys }[k], dx = { ...light, ...dark }[k];
    assert.equal(dk, light[k], '--' + k + ' system dark'); assert.equal(dx, light[k], '--' + k + ' dark pick');
  }
  /* the hourly bars are the one gradient; the dot ramp exists only for the promo */
  const kit = read('kit/kit.css');
  assert.match(kit, /\.hcbox \{ --hc-lo: var\(--data-lo\); --hc-hi: var\(--data-hi\); \}/);
  for (const m of kit.matchAll(/([^\n{}]*)\.hcbox([^\n{]*)\{ --hc-lo/g)) assert.ok(m[0].startsWith('.hcbox {') || /\.hcbox\.promo/.test(m[0]), 'only the promo overrides the dot ramp: ' + m[0]);
  /* the hero number prints in --data (the same value in both themes) */
  const bn = kit.slice(kit.indexOf('.bn {'), kit.indexOf('}', kit.indexOf('.bn {')));
  assert.match(bn, /color:\s*var\(--data\)/);
  /* the hourly bars use the one bar gradient (kit/bar.js), the promo dots read the ramp */
  assert.match(E.hourlyMarkup({ hours: day }).svg, /class="bk bk-data hc-b/);
  assert.match(E.hourlyMarkup({ hours: day, promo: true }).svg, /stop-color:var\(--hc-lo\)[^]*stop-color:var\(--hc-hi\)/);
});

/* monotone cubic: parse the path and check every Bezier against the two points it joins */
const segs = d => {
  const out = []; let at = null;
  for (const m of d.matchAll(/([MLC])([^MLC]+)/g)) {
    const n = m[2].trim().split(/[\s,]+/).map(Number);
    if (m[1] === 'M') at = [n[0], n[1]];
    else if (m[1] === 'L') { out.push({ p0: at, p3: [n[0], n[1]], line: true }); at = [n[0], n[1]]; }
    else { out.push({ p0: at, c1: [n[0], n[1]], c2: [n[2], n[3]], p3: [n[4], n[5]] }); at = [n[4], n[5]]; }
  }
  return out;
};
const bez = (s, t) => { const u = 1 - t; return [0, 1].map(k => u * u * u * s.p0[k] + 3 * u * u * t * s.c1[k] + 3 * u * t * t * s.c2[k] + t * t * t * s.p3[k]); };
await ok('monotone lines never pass the min or max of the two points they join (no invented peaks)', () => {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cases = [
    [3, 9, 9, 2, 8, 8.5, 1, 1, 1, 7],               /* flat runs, sharp turns */
    Array.from({ length: 24 }, (_, i) => 2 + Math.sin(i / 2) * (i % 5)),
    Array.from({ length: 40 }, () => Math.round(rnd() * 1000)),
    [0, 0, 0, 500, 0, 0],
    [1, 2, 3, 4, 100, 101, 102],
  ];
  for (const ys of cases) {
    const pts = ys.map((y, i) => [i * 17.3, 200 - y * 0.17]);
    const d = monotonePath(pts);
    const ss = segs(d);
    assert.equal(ss.length, pts.length - 1);
    ss.forEach((s, i) => {
      const lo = Math.min(s.p0[1], s.p3[1]) - 1e-9, hi = Math.max(s.p0[1], s.p3[1]) + 1e-9;
      if (s.line) return;
      for (const c of [s.c1, s.c2]) assert.ok(c[1] >= lo && c[1] <= hi, `segment ${i}: control ${c[1]} outside ${lo}..${hi}`);
      for (let t = 0; t <= 1; t += 0.05) { const y = bez(s, t)[1]; assert.ok(y >= lo && y <= hi, `segment ${i} at t=${t.toFixed(2)}: ${y}`); }
      /* a turn is flat at the turning point (the tangent there is 0) */
      const prev = ss[i - 1];
      if (prev && !prev.line && Math.sign(s.p3[1] - s.p0[1]) !== Math.sign(s.p0[1] - prev.p0[1]) && s.p0[1] !== prev.p0[1] && s.p3[1] !== s.p0[1]) assert.equal(s.c1[1], s.p0[1], 'flat at a turn');
    });
  }
  /* a gap stays a gap; two points are a straight segment */
  assert.equal((monotonePath([[0, 1], [1, 2], null, [3, 4], [4, 5], [5, 3]]).match(/M/g) || []).length, 2);
  assert.equal(monotonePath([[0, 1], [10, 5]]), 'M0,1 L10,5');
  /* every app line runs through it: the hero MER, line charts, sparks, Store MER */
  const mer = E.hourlyMarkup({ hours: day, mer: day.map((v, i) => (i < 6 ? null : 1.5 + Math.sin(i) / 2)) }).svg;
  assert.match(mer, /class="hc-mer" d="M[^"]+C/);
  const sl = SS.straightLineMarkup({ series: [2, 3.1, 2.4, 2.9, 2.2].map(v => ({ value: v })) }).svg;
  const d = /class="sl-line" d="([^"]+)"/.exec(sl)[1];
  assert.match(d, /C/); segs(d).forEach(s => { if (!s.line) for (const c of [s.c1, s.c2]) assert.ok(c[1] >= Math.min(s.p0[1], s.p3[1]) - 1e-9 && c[1] <= Math.max(s.p0[1], s.p3[1]) + 1e-9); });
});

await ok('no area fill unless the line is a total', () => {
  const src = read('kit/ember.js');
  assert.match(src, /if \(o\.area === true && pts\.length > 1\)/, 'lineArea fills only with area: true');
  assert.match(read('pages/home/index.js'), /HD\.cumulative\(d\.sales\)\)[^\n]*area: true/, 'the running total keeps its soft fill');
});

done('ember');
