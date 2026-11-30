// node tests/bars.mjs (from profit/v6). The chart decisions' app-wide rules in the kit: the ONE bar (track = 100%,
// one radius, the ember gradient), the color tokens (bars and headline numbers share one orange in both themes), the attribution
// picker names, the title names map, the whole-dollar column rule, the shared tile's change colors and the chart
// registry that hides charts with no source.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';

/* a tiny DOM, enough for the kit's h() / svgNode() / tooltip() */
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
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }), getElementById: () => null, body: null, addEventListener() {} };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = await import('../kit/bar.js');
const { hourlyMarkup, sourceColor } = await import('../kit/ember.js');
const S = await import('../sources.js');
const D = await import('../defs.js');
const N = await import('../kit/number.js');
const T = await import('../kit/tile.js');
const R = await import('../kit/registry.js');
const { contrast } = await import('../theme.js');

const kids = el => el.children.filter(c => c && c.nodeType === 1);
const pctOf = el => parseFloat(el.style.width);

await ok('the bar track is always 100%: the fill is value / max, clamped, and a stack fills the whole track', () => {
  const b = B.hbar({ value: 50, max: 200 });
  const fill = kids(b)[0];
  assert.equal(fill.style.width, '25.00%');
  assert.match(fill.attrs.class, /\bbk bk-data\b/);
  assert.equal(kids(B.hbar({ value: 900, max: 200 }))[0].style.width, '100.00%', 'never past the track');
  assert.equal(kids(B.hbar({ value: -40, max: 80 }))[0].attrs.class, 'bk bk-loss', 'a loss is the same orange, its own kind');
  const sc = B.barScale([{ value: 10 }, { value: 40 }, { value: 25 }]);
  assert.equal(sc.max, 40); assert.equal(sc.note, 'Bars to the largest row', 'the largest row is 100%, said once');
  assert.equal(B.barScale([{ value: 10 }, { value: 30 }], { scale: 'total' }).max, 40);
  const st = B.stackBar({ parts: [{ label: 'New', value: 30 }, { label: 'Returning', value: 70 }], legend: false });
  const segs = kids(kids(st)[0]);
  assert.equal(Math.round(segs.reduce((a, s) => a + pctOf(s), 0)), 100, 'the parts fill the track');
  assert.deepEqual(segs.map(s => s.attrs.class), ['bk bk-data', 'bk bk-part'], 'first part data, second light orange');
});

await ok('one bar shape: one radius, rounded tops, the ember gradient from the stylesheet, no glow or shadow', () => {
  const r = B.barRect(0, 0, 20, 40);
  assert.match(r, /rx="4"/); assert.equal(B.BAR.radius, 4); assert.equal(B.BAR.gap, 2);
  assert.match(B.barRect(0, 0, 4, 40), /rx="2"/, 'never past half the short side');
  /* the fill comes from kit.css by kind, never an inline fill or filter on the mark */
  for (const k of B.BAR_KINDS) assert.doesNotMatch(B.barRect(0, 0, 10, 10, { kind: k }), /filter|url\(|shadow|fill=/i, k);
  const col = B.columnMarkup({ x: 0, w: 10, y: 20, base: 50 });
  assert.match(col, /^<path class="bk bk-data" d="M0 50V24Q0 20 4 20H6Q10 20 10 24V50Z"\/>$/, 'a column has a rounded top and a square foot');
  assert.doesNotMatch(col, /bk-cmp/, 'no compare bar');
  const hr = hourlyMarkup({ hours: Array.from({ length: 24 }, (_, i) => i * 10), lastWeek: Array.from({ length: 24 }, (_, i) => i * 9), style: 'bars' }).svg;
  assert.doesNotMatch(hr, /feGaussianBlur|hc-glowg|bk-cmp/, 'hourly bars: no glow, no gray compare bars');
  const css = fs.readFileSync(path.join(ROOT, 'kit/kit.css'), 'utf8');
  assert.match(css, /svg \.bk-data, svg \.bk-loss \{ fill: url\(#lx-bar-grad\) var\(--data\); \}/, 'svg bars fill the one gradient, --data when it is missing');
  assert.match(css, /b\.bk-data[^{]*\{ background: linear-gradient\(180deg, var\(--data-hi\), var\(--data-lo\)\); \}/, 'html bars: the same stops, top to foot');
  assert.match(css, /\.bk-g-hi \{ stop-color: var\(--data-hi\); \} \.bk-g-lo \{ stop-color: var\(--data-lo\); \}/);
  const barRules = css.split('\n').filter(l => /^(svg )?\.?b?\.?bk-(data|part|cmp|miss|loss)|^svg \.bk-/.test(l.trim()));
  assert.ok(barRules.length >= 4);
  for (const l of barRules) assert.doesNotMatch(l, /shadow:\s*0 [1-9]|glow/, l);
});

/* the token blocks: light, the system dark block and the explicit dark block */
const tokens = fs.readFileSync(path.join(ROOT, 'tokens.css'), 'utf8');
const blockOf = sel => { const i = tokens.indexOf(sel); const a = tokens.indexOf('{', i), b = tokens.indexOf('}', a); return tokens.slice(a + 1, b); };
const varsOf = text => Object.fromEntries([...text.matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map(m => [m[1], m[2].toUpperCase()]));
const LIGHT = varsOf(blockOf(':root, .theme-light'));
const DARK_SYS = varsOf(blockOf(':root:not([data-theme="light"])'));
const DARK = { ...LIGHT, ...varsOf(blockOf(':root[data-theme="dark"], .theme-dark')) };

await ok('color tokens: bars use the same orange token as the headline numbers, in both themes', () => {
  const kit = fs.readFileSync(path.join(ROOT, 'kit/kit.css'), 'utf8');
  const bn = kit.slice(kit.indexOf('.bn {'), kit.indexOf('}', kit.indexOf('.bn {')));
  assert.match(bn, /color:\s*var\(--data\)/, 'the headline number prints in --data');
  assert.doesNotMatch(bn, /var\(--grad\)|background-clip:\s*text/, 'no gradient on the number');
  assert.match(kit, /svg \.bk-data, svg \.bk-loss \{ fill: url\(#lx-bar-grad\) var\(--data\); \}/, 'svg bars fill the gradient around --data');
  for (const [name, t] of [['light', LIGHT], ['dark', DARK]]) {
    for (const k of ['data', 'data-2', 'data-cmp']) assert.ok(t[k], name + ' --' + k);
    assert.ok(contrast(t.data, t.surface) >= 3, `${name} --data on surface ${contrast(t.data, t.surface).toFixed(2)} (a mark and a big number)`);
    assert.notEqual(t.data, t['data-2']); assert.notEqual(t['data-2'], t['data-cmp']);
  }
  assert.equal(DARK.data, LIGHT.data, 'one orange: --data is the same in light and dark');
  assert.ok(!('data' in DARK_SYS), 'the system dark block does not set its own --data');
  assert.equal(DARK_SYS['data-2'], DARK['data-2']); assert.equal(DARK_SYS['data-cmp'], DARK['data-cmp']);
  /* compare gray is a gray: its channels sit close together */
  for (const t of [LIGHT, DARK]) { const c = t['data-cmp'].slice(1).match(/../g).map(x => parseInt(x, 16)); assert.ok(Math.max(...c) - Math.min(...c) < 24, 'gray ' + t['data-cmp']); }
  for (const id of ['meta', 'google', 'tiktok', 'amazon', 'email']) assert.equal(sourceColor(id), 'var(--data)', 'no source bar colors: ' + id);
});

await ok('attribution picker: exactly the rule 4 names, in order, with unbacked ones disabled', () => {
  const rows = S.pickerModels(null, null);
  assert.deepEqual(rows.map(r => r.label), S.ATTRIBUTION_NAMES);
  assert.deepEqual(S.ATTRIBUTION_NAMES, ['First click', 'Last click', 'Triple Attribution', 'Triple Attribution + views', 'Meta', 'Google', 'TikTok', 'Snapchat', 'YouTube']);
  const by = l => rows.find(r => r.label === l);
  assert.equal(by('First click').disabled, false); assert.equal(by('Last click').disabled, false);
  for (const l of ['Triple Attribution', 'Triple Attribution + views', 'Snapchat', 'YouTube']) { assert.equal(by(l).disabled, true, l); assert.equal(by(l).note, 'Not connected', l); }
  const meta = S.pickerModels('meta', null);
  const m = meta.find(r => r.label === 'Meta');
  assert.equal(m.id, 'platform'); assert.equal(m.disabled, false, 'its own number on its own page');
  assert.equal(meta.find(r => r.label === 'Google').disabled, true);
  assert.equal(S.modelOf('tw_first').send, 'fullFirstClick');
  assert.equal(S.modelOf('tw_pixel').send, 'lastPlatformClick'); assert.equal(S.modelOf('tw_pixel').label, 'Last click');
  assert.equal(S.DEFAULT_MODEL, 'tw_pixel'); assert.equal(S.modelOf('nonsense').id, 'tw_pixel', 'an unknown id is the default, not the first row');
  assert.equal(S.modelOf('tw_triple').send, null);
  assert.equal(S.modelLabel('platform', 'google'), 'Google'); assert.equal(S.modelLabel('platform_tiktok'), 'TikTok');
  assert.equal(S.withModel('ROAS', 'tw_first'), 'ROAS, First click'); assert.equal(S.withModel('CPA', 'platform', 'meta'), 'CPA, Meta');
  assert.equal(S.vsPixel('meta'), 'Meta vs pixel'); assert.equal(S.pixelSees(0.62), 'pixel sees 62% of orders');
  assert.ok(!S.attributed('ad_spend') && !S.attributed('meta_spend') && !S.attributed('store_sales'), 'never Ad spend');
  assert.ok(S.attributed('meta_roas') && S.attributed('meta_cpa') && S.attributed('meta_sales'));
  const noTw = S.pickerModels('meta', { connections: ['shopify', 'meta'] });
  assert.equal(noTw.find(r => r.label === 'Last click').disabled, true); assert.equal(noTw.find(r => r.label === 'Google').note, 'Not connected');
});

await ok('one title map: rule 1 names, old names replaced', () => {
  assert.deepEqual(Object.values(D.TITLES).slice(0, 16), ['Store sales', 'Ad spend', 'Store MER', 'New customer MER', 'New customers', 'Cost per new customer', 'Orders', 'Sales', 'ROAS', 'CPA', 'AOV', 'LTV', 'Repeat rate', 'Profit after ads', 'Channel', 'Sales channel']);
  assert.equal(D.title('cpa'), 'CPA'); assert.equal(D.title('cac'), 'Cost per new customer'); assert.equal(D.CATALOG.cac.label, 'Cost per new customer');
  assert.equal(D.plainTitle('Cost per sale by day'), 'CPA by day');
  assert.equal(D.plainTitle('Cost per order'), 'CPA');
  assert.equal(D.plainTitle('Left after ads by day'), 'Profit after ads by day');
  assert.equal(D.plainTitle('Contribution after ads'), 'Profit after ads');
  assert.equal(D.plainTitle('CAC vs LTV'), 'Cost per new customer vs LTV');
  assert.equal(D.plainTitle('CACHE'), 'CACHE', 'whole words only');
});

await ok('numbers: a column holding $1,000 or more is whole dollars all the way down; rate changes in points', () => {
  assert.equal(N.wholeColumn([12.5, 1200], 'money'), true);
  assert.equal(N.wholeColumn([12.5, 999.99], 'money'), false);
  assert.equal(N.wholeColumn([5000], 'count'), false, 'money only');
  const f = N.columnFormatter([12.5, 1200, null], 'money_precise');
  assert.equal(f(12.5), '$13'); assert.equal(f(1200), '$1,200'); assert.equal(f(null), 'No data');
  assert.equal(N.columnFormatter([12.5, 40], 'money')(12.5), '$12.50', 'under $1,000 the cents stay');
  assert.equal(N.numText(2.5, 'ratio'), '2.50x');
  assert.equal(N.pointsText(0.0123), '+1.2 pts'); assert.equal(N.pointsText(-0.004), '−0.4 pts'); assert.equal(N.pointsText(0), '0 pts');
});

await ok('the shared tile: change colors follow the metric direction; trend rules stay', () => {
  assert.equal(T.changeTone('store_sales', 0.2), 'good'); assert.equal(T.changeTone('store_sales', -0.2), 'bad');
  assert.equal(T.changeTone('ad_spend', 0.2), 'flat', 'spend up is not good');
  assert.equal(T.changeTone('meta_spend', -0.3), 'flat');
  assert.equal(T.changeTone('cac', 0.2), 'bad', 'Cost per new customer up is bad'); assert.equal(T.changeTone('cac', -0.2), 'good');
  assert.equal(T.changeTone('meta_cpa', 0.1), 'bad'); assert.equal(T.changeTone('cpa', -0.1), 'good');
  assert.equal(T.changeTone('store_mer', 0.001), 'flat', 'under half a percent is flat');
  assert.equal(T.trendKind({ key: 'store_sales', oneDay: true }), 'hour'); assert.equal(T.trendKind({ key: 'orders', oneDay: true }), 'last7');
  assert.equal(T.trendKind({ key: 'orders', oneDay: false, grain: 'week' }), 'grain'); assert.equal(T.LAST7_CAPTION, 'Last 7 days, by day');
});

await ok('chart registry: no source charts and cut charts are hidden on live pages, shown on the owner pages', () => {
  assert.equal(R.CHART_REGISTRY.length, 86);
  for (const id of ['store-sales-order-value-distribution', 'store-sales-orders-by-day-and-hour', 'store-email-and-sms-list-growth', 'ads-budget-pace', 'plan-budget-pace', 'ads-amazon-ledger'])
    assert.ok(R.HIDDEN_CHARTS.includes(id), id);
  assert.equal(R.chartStatus('ads-budget-pace'), 'needs_source'); assert.equal(R.chartStatus('ads-amazon-ledger'), 'cut');
  assert.equal(R.showChart('store-sales-order-value-distribution', { route: '#/store', sample: false }), false);
  assert.equal(R.showChart('store-sales-order-value-distribution', { route: '#/gallery', sample: false }), true);
  assert.equal(R.showChart('store-sales-order-value-distribution', { route: '#/store', sample: true }), true, '?sample=1 dev mode');
  assert.equal(R.showChart('home-store-sales', { route: '#/', sample: false }), true);
  assert.equal(R.showChart('home-store-sales', { route: '#/', sample: false, data: 'sample' }), false, 'sample numbers never on a live page');
  assert.equal(R.gateChart('ads-budget-pace', () => 'drawn', { route: '#/ads', sample: false }), null);
  assert.equal(new Set(R.CHART_REGISTRY.map(r => r.id)).size, 86, 'ids are unique');
});

done('bars');
