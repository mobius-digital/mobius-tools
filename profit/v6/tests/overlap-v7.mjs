// node tests/overlap-v7.mjs (from profit/v6). Customers > Channel overlap in the new look (Cole, Dec 1: "Wants Venn
// diagrams"; the heat grid, the order source column and "How to read this" were unclear), the old look unchanged:
//   1. (12-06, Cole asked again) the top three channels as a Venn first (kit venn, counts in every region), the same
//      regions as ranked bars beside it; the UpSet combinations (kit comboBars) only with four or more channels;
//   2. no heat grid and no order source column in the new look; the old look keeps both;
//   3. the most common paths: ranked by orders, shares of every order with an ad click (adding to 100% with the rest),
//      the chain in click order ending at the order, the sales on each path;
//   4. one sentence on top, built only from the numbers (the top path and the orders on more than one channel).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* a tiny DOM, enough for h(), the kit blocks and the Venn (as tests/globals-v7.mjs) */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null;
    const cls = new Set(); this.classList = { add: (...c) => c.forEach(x => cls.add(x)), remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  appendChild(c) { this.append(c); return c; }
  prepend(...k) { this.children.unshift(...k); }
  insertBefore(c) { this.append(c); return c; }
  before() {} after() {}
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() {}
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener() {}
  focus() {}
  contains() { return false; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  get nodeType() { return 1; }
  get firstChild() { return this.children[0] || null; }
  get isConnected() { return true; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get content() { return { firstChild: new El('svg') }; }
  get className() { return this.attrs.class || ''; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  has(cls) { return (this.attrs.class || '').split(' ').includes(cls); }
  querySelector(q) { return /^[a-z]+$/.test(q) ? this.all(n => n.tagName === q.toUpperCase())[0] || null : null; }
  querySelectorAll() { return []; }
}
const html = new El('html'); html.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: t }), getElementById: () => null,
  body: new El('body'), head: new El('head'), documentElement: html, addEventListener() {}, removeEventListener() {}, activeElement: null, contains: () => false };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900;
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
globalThis.history = { state: null, pushState() {}, replaceState() {}, back() {} };
const LOOK = { v7: { search: '?v7=1', hash: '#/', pathname: '/v6/', href: 'http://x/v6/?v7=1#/' }, v6: { search: '?v7=0', hash: '#/', pathname: '/v6/', href: 'http://x/v6/?v7=0#/' } };
const look = name => { globalThis.location = { ...LOOK[name] }; };
look('v6');

const { useFixtures, ok, done, NL } = await import('./_fixtures.mjs');
const M = await import('../metrics.js');
const { samplePaths } = await import('../pages/customers/sample.js');
const { pathRanking, comboRows } = await import('../pages/customers/overlap7.js');
const page = (await import('../pages/customers/overlap.js')).default;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');
await useFixtures();

const WIN = { from: '2026-11-21', to: '2026-11-27', dates: 'Nov 21 to 27', tz: 'America/Chicago', partial: false };
const brand = { id: NL, slug: 'northlake', currency: 'USD', connections: ['triple_whale'] };
const P = samplePaths(NL, WIN.from, WIN.to);
const mctx = { brand, win: WIN };
/* every attribute and every text in the tree, so a removed block cannot hide in an aria-label or a title */
const dump = n => (n && n.nodeType === 1 ? Object.values(n.attrs).join(' ') + ' ' + n.children.map(dump).join(' ') : n ? n.text || '' : '');
const draw = name => {
  look(name);
  const el = new El('div');
  const heads = [];
  page.render(el, { brand, win: WIN, setHead: x => heads.push(x) }, { paths: P, asOf: Date.parse('2026-11-28T10:00:00Z'), range: null });
  look('v6');
  return { el, heads, text: dump(el) };
};

await ok('new look: the claim, then the Venn of the top three channels, then the paths; no UpSet with three channels', () => {
  const { el } = draw('v7');
  const titles = el.all(n => n.tagName === 'H2').map(n => n.textContent);
  assert.deepEqual(titles, ['Claimed vs real orders', 'Shared buyers', 'Click paths', 'Orders by channel']);
  assert.equal(el.all(n => n.has('l7-venn')).length, 1, 'one Venn');
  assert.equal(el.all(n => n.has('l7-combow')).length, 0, 'three channels: the Venn holds them all');
  assert.match(read('pages/customers/overlap7.js'), /venn\(\{ sets/);
});

await ok('Venn regions: the top three channels by orders touched, each order once, adding up to every order drawn', async () => {
  const { vennRegions } = await import('../pages/customers/overlap7.js');
  const vr = vennRegions(P);
  assert.deepEqual(vr.channels, ['Meta', 'Google', 'TikTok']);
  assert.equal(vr.outside, 0);
  assert.equal(vr.regions.reduce((t, r) => t + r.orders, 0), P.orders);
  const get = (...m) => vr.regions.find(r => r.members.length === m.length && m.every(c => r.members.includes(c))).orders;
  assert.equal(get('Meta'), 2460); assert.equal(get('Meta', 'Google'), 600); assert.equal(get('Meta', 'Google', 'TikTok'), 40);
});

await ok('Venn: every region carries its count, inside or in a callout; no ranked list beside it (Venn and one table)', () => {
  const { el } = draw('v7');
  const v = el.all(n => n.has('l7-venn'))[0];
  const label = v.attrs['aria-label'];
  for (const s of ['Meta only 2,460', 'Google only 1,390', 'TikTok only 220', 'Meta + Google 600', 'All three 40']) assert.ok(label.includes(s), s);
  const card = el.all(n => n.has('cu7-venn'))[0];
  assert.equal(card.all(n => n.has('l7-rank-r')).length, 0, 'the same split is not drawn twice');
});

await ok('four or more channels: the Venn keeps the top three, the combination bars follow below it', async () => {
  const P4 = structuredClone(P);
  P4.channels = [...P4.channels, 'Pinterest'];
  P4.sets = [...P4.sets, { set: ['Pinterest'], orders: 90, revenue: 7000 }, { set: ['Meta', 'Pinterest'], orders: 30, revenue: 2600 }];
  P4.orders += 120;
  look('v7');
  const el = new El('div');
  page.render(el, { brand, win: WIN, setHead: () => {} }, { paths: P4, asOf: Date.parse('2026-11-28T10:00:00Z'), range: null });
  look('v6');
  const titles = el.all(n => n.tagName === 'H2').map(n => n.textContent);
  assert.deepEqual(titles.slice(0, 3), ['Claimed vs real orders', 'Shared buyers', 'Multi-channel buyers']);
  const { vennRegions } = await import('../pages/customers/overlap7.js');
  const vr = vennRegions(P4);
  assert.equal(vr.outside, 120, 'Pinterest alone and Meta with Pinterest are not drawn');
  assert.equal(vr.regions.find(r => r.members.length === 1 && r.members[0] === 'Meta').orders, 2460, 'Meta only is the table\'s Meta alone');
  const { multiChannel } = await import('../pages/customers/overlap7.js');
  const mc = multiChannel(P4);
  assert.equal(mc.total, P4.orders);
  const shared = el.all(n => n.has('l7-ans')).map(n => n.textContent);
  const sh = shared.find(x => /clicked ads on more than one channel/.test(x)), mu = shared.find(x => /two or more channels/.test(x));
  assert.ok(sh.startsWith(mc.multi.toLocaleString('en-US') + ' of ' + P4.orders.toLocaleString('en-US') + ' orders with an ad click'), sh);
  assert.ok(mu.startsWith(mc.multi.toLocaleString('en-US') + ' orders'), 'one multi-channel count in both cards: ' + mu);
  assert.match(dump(el), /120 more orders clicked an ad channel outside these three and are not drawn/);
});

await ok('one store order count: Store > Sales\' orders replace the paths count; one order reads "1 more order"', async () => {
  const { withStoreOrders, vennRegions } = await import('../pages/customers/overlap7.js');
  const ov = M.overlapFrom(P, mctx);
  assert.equal(withStoreOrders(ov, { value: 620, state: 'ok' }).store, 620);
  assert.equal(withStoreOrders(ov, { value: null, state: 'error' }).store, ov.store, 'a failed read keeps the count as read');
  assert.equal(withStoreOrders(ov, null), ov);
  look('v7');
  const el = new El('div');
  page.render(el, { brand, win: WIN, setHead: () => {} }, { paths: P, asOf: Date.parse('2026-11-28T10:00:00Z'), range: null, storeOrders: { value: 9999, state: 'ok' } });
  look('v6');
  assert.match(dump(el), /Store orders.*9,999/);
  const P1 = structuredClone(P);
  P1.channels = [...P1.channels, 'Pinterest'];
  P1.sets = [...P1.sets, { set: ['Pinterest'], orders: 1, revenue: 50 }];
  P1.orders += 1;
  assert.equal(vennRegions(P1).outside, 1);
  look('v7');
  const e1 = new El('div');
  page.render(e1, { brand, win: WIN, setHead: () => {} }, { paths: P1, asOf: Date.parse('2026-11-28T10:00:00Z'), range: null });
  look('v6');
  assert.match(dump(e1), /1 more order clicked an ad channel outside these three and is not drawn; it is/);
  assert.doesNotMatch(dump(e1), /1 more orders/);
  assert.match(read('pages/customers/overlap.js'), /p\.storeOrders = await M\.orders\(ctx\.brand, ctx\.win/);
});

await ok('combinations: each order once by the set of channels it clicked, biggest first, from paths.sets as read', () => {
  const cr = comboRows(P);
  assert.equal(cr.total, P.orders);
  for (let i = 1; i < cr.rows.length; i++) assert.ok(cr.rows[i - 1].orders >= cr.rows[i].orders);
  assert.deepEqual(cr.rows[0].members, ['Meta']);
  const both = cr.rows.find(r => r.members.length === 2 && r.members.includes('Meta') && r.members.includes('Google'));
  assert.equal(both.orders, 330 + 210 + 60, 'Meta and Google in either order, once each');
  assert.ok(cr.channels.includes('TikTok'));
});

await ok('new look: no heat grid, no order source column, no ribbon, no "How to read this"', () => {
  const { text } = draw('v7');
  assert.doesNotMatch(text, /Share of the row channel|Read across/, 'the heat grid');
  assert.doesNotMatch(text, /order source/i, 'the order source column');
  assert.doesNotMatch(text, /How to read this/);
  assert.doesNotMatch(text, /Top customer paths|Double counted orders/);
});

await ok('the old look is unchanged: tiles, the ribbon with its order source column, the heat grid, How to read this', () => {
  const { text } = draw('v6');
  for (const s of ['Double counted orders', 'Top customer paths', 'order source', 'Channel overlap', 'Share of the row channel', 'How to read this']) assert.ok(text.includes(s), 'old look keeps: ' + s);
  assert.doesNotMatch(text, /Click paths/);
});

await ok('the attribution line stays Triple Whale linear (all clicks), in both looks', () => {
  assert.equal(page.attrLine.model, 'Triple Whale, linear (all clicks)');
  for (const name of ['v7', 'v6']) { const { heads } = draw(name); assert.equal(heads[0].ownModel, true); assert.equal(heads[0].sources[0].name, 'Triple Whale, linear (all)'); }
});

await ok('paths: ranked by orders, shares of every order with an ad click, the rest folded so shares add to 100%', () => {
  const r = pathRanking(P, mctx);
  assert.equal(r.state, 'ok');
  assert.equal(r.total, P.orders);
  assert.equal(r.rows.length, 8);
  for (let i = 1; i < r.rows.length; i++) assert.ok(r.rows[i - 1].orders >= r.rows[i].orders, 'biggest first');
  assert.deepEqual(r.rows.slice(0, 3).map(x => x.label), ['Meta alone', 'Google alone', 'Meta then Google']);
  assert.equal(r.rows[0].orders, 2460);
  assert.equal(r.rows[0].share, 2460 / P.orders);
  assert.equal(r.rows[0].revenue, 2460 * 84, 'sales on the path, as read');
  const sum = r.rows.reduce((t, x) => t + x.share, 0) + (r.other ? r.other.share : 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, 'shares add to 100%');
  assert.equal(r.other.orders, P.orders - r.rows.reduce((t, x) => t + x.orders, 0));
  /* the same numbers as the old look's list (metrics.js pathRowsFrom), nothing new worked out */
  const old = M.pathRowsFrom(P, mctx).rows.filter(x => !x.other);
  r.rows.forEach(x => assert.ok(old.some(o => o.value === x.orders && o.revenue === x.revenue && o.chain.map(c => c.label).join('>') === x.chain.map(c => c.label).join('>'))));
});

await ok('paths drawn: only paths across more than one channel (single channels are rows in the combinations), the chain in click order', () => {
  const { el } = draw('v7');
  const list = el.all(n => n.has('l7-rank') && n.attrs['aria-label'] === 'Paths across more than one channel')[0];
  const rows = list.all(n => n.has('l7-rank-r'));
  const multi = pathRanking(P, mctx, 50).rows.filter(r => r.chain.length > 1);
  assert.equal(rows.length, Math.min(8, multi.length));
  assert.ok(rows.every(r => !/ alone$/.test(r.all(n => n.tagName === 'B')[0].textContent)), 'no single channel path');
  const first = rows[0];
  assert.equal(first.all(n => n.tagName === 'B')[0].textContent, 'Meta then Google');
  assert.equal(first.all(n => n.has('l7-rank-v'))[0].textContent, '330');
  assert.match(first.all(n => n.tagName === 'SMALL')[0].textContent, new RegExp('^' + Math.round(330 / P.orders * 100) + '% of orders, [$]31,680 in sales$'));
});

await ok('the claim answers in orders: claimed, real, and the extra claims (never called orders)', () => {
  const ov = M.overlapFrom(P, mctx);
  const twice = ov.claimed - ov.real;
  const s = `The channels claim ${ov.claimed.toLocaleString('en-US')} orders, but there were ${ov.real.toLocaleString('en-US')}. That is ${twice.toLocaleString('en-US')} extra claims (${Math.round(twice / ov.real * 100)}% over the real count): the same orders counted again by a second channel.`;
  const { el } = draw('v7');
  assert.equal(el.all(n => n.has('l7-ans')).map(n => n.textContent).find(x => x === s), s);
});

await ok('each channel on its own keeps the With another column on every width', () => {
  assert.match(read('pages/customers/overlap7.js'), /key: 'shared', label: 'With another'[^}]*keep: true/);
});

await ok('Customer value (new look) draws no Venn and reads no paths', () => {
  const v7 = read('pages/customers/value7.js'), val = read('pages/customers/value.js');
  assert.doesNotMatch(v7, /venn/i);
  assert.doesNotMatch(val, /pathsFor/);
});

/* ---------- Home at phone width (folded in, Dec 2): new look only ---------- */
await ok('Home: no "None" in the new look (ROAS, sales, spend, empty cells); plain words instead', () => {
  const b7 = read('pages/home/blocks7.js');
  assert.doesNotMatch(b7, /'None'/);
  assert.match(b7, /emptyWord\('roas', r, partial\)/);
  assert.match(read('kit/channels.js'), /export function emptyWord/);
});

await ok('Sales by channel: every channel its own source color, fixed by the channel (never by rank), the rest neutral', async () => {
  const { chColor } = await import('../pages/home/blocks7.js');
  const ids = ['meta', 'google', 'tiktok', 'email'];
  const cs = ids.map(id => chColor({ id }));
  assert.equal(new Set(cs).size, ids.length, 'no repeats');
  assert.equal(chColor({ id: 'meta' }), 'var(--src-meta)');
  assert.equal(chColor({ id: 'direct', remainder: true }), 'var(--src-other)');
  const { stackBar } = await import('../kit/bar.js');
  const el = stackBar({ parts: [{ label: 'Meta', value: 3, color: 'var(--src-meta)' }, { label: 'Google', value: 1, color: 'var(--src-google)' }], format: 'count' });
  const segs = el.all(n => n.tagName === 'B' && n.has('bk'));
  assert.deepEqual(segs.map(s => s.style.background), ['var(--src-meta)', 'var(--src-google)']);
});

await ok('Store MER: in the new look the goal name steps off the line; the old look keeps its place', async () => {
  const { straightLineMarkup } = await import('../kit/storesales.js');
  /* the last segment crosses the goal (3.9 then 3.5 around a 3.62 goal); the first two points sit above it */
  const series = [3.9, 3.95, 3.7, 3.6, 3.75, 3.5, 3.9].map((value, i) => ({ value, tick: String(i) }));
  const o = { series, marks: [{ value: 3.62, label: 'Goal 3.62x', kind: 'go' }], format: 'ratio', width: 1240, height: 240 };
  const at = svg => { const m = /<text x="([\d.]+)" y="([\d.]+)" text-anchor="(start|end)">Goal/.exec(svg); return { x: +m[1], y: +m[2], a: m[3] }; };
  look('v7'); const n7 = straightLineMarkup(o); const p7 = at(n7.svg); look('v6'); const p6 = at(straightLineMarkup(o).svg);
  const gy = n7.Y(3.62);
  assert.equal(p6.y < gy, true, 'old look: above the mark');
  /* new look: the name's band is clear of the end segment it sits beside */
  const pts = series.map((p, i) => n7.Y(p.value));
  const seg = p7.a === 'start' ? pts.slice(0, 2) : pts.slice(-2);
  const band = p7.y < gy ? [gy - 16, gy - 1] : [gy + 1, gy + 16];
  assert.ok(Math.max(...seg) < band[0] || Math.min(...seg) > band[1], 'the line stays out of the name');
});

await ok('Home 520: the hero share button keeps its row, a tile chip never wraps, a stretched tile draws its line at full width', () => {
  const css = read('v7.css');
  assert.match(css, /\.hm-hr \.eb-h:has\(> \.eb-r > \.shr-btn:only-child\) \{ flex-wrap: nowrap; \}/);
  assert.match(css, /:root\[data-look="v7"\] \.ht-h \{ flex-wrap: nowrap; \}/);
  assert.match(read('kit/ember.js'), /export function sparkFit/);
  assert.match(read('kit/tile.js'), /chart = sparkFit\(draw\)/);
  assert.match(read('pages/home/index.js'), /return sparkFit\(width => spark/);
});

await ok('the empty word follows the cause: no spend, no sales, no new customers; a real zero prints as a number', async () => {
  const { emptyWord, roasOf } = await import('../kit/channels.js');
  /* sales but no spend (Email and SMS): ROAS and cost per new customer say No spend, never No sales */
  const email = { spend: null, sales: 9800, nc: 18, cpn: null };
  assert.equal(emptyWord('roas', email), 'No spend');
  assert.equal(emptyWord('cpn', email), 'No spend');
  assert.equal(emptyWord('spend', email), 'No spend');
  assert.equal(emptyWord('sales', email), null);
  assert.equal(emptyWord('roas', { spend: 0, sales: 500 }), 'No spend');
  /* spend, sales missing: No sales */
  const gone = { spend: 400, sales: null, nc: null, cpn: null };
  assert.equal(emptyWord('sales', gone), 'No sales');
  assert.equal(emptyWord('roas', gone), 'No sales');
  assert.equal(emptyWord('nc', gone), 'No new customers');
  assert.equal(emptyWord('cpn', gone), 'No new customers');
  /* a real zero stays a number: $0 sales, 0.00x ROAS, 0 spend */
  const zero = { spend: 400, sales: 0, nc: 0, cpn: null };
  assert.equal(emptyWord('sales', zero), null);
  assert.equal(emptyWord('roas', zero), null);
  assert.equal(roasOf(zero), 0);
  assert.equal(emptyWord('spend', { spend: 0 }), null);
  assert.equal(emptyWord('nc', zero), null);
  /* today still being credited: Not yet */
  assert.equal(emptyWord('sales', gone, true), 'Not yet');
  assert.equal(emptyWord('roas', zero, true), 'Not yet');
});

await ok('Home rows read the cause: Email and SMS with sales and no spend reads ROAS No spend; Top ads with no sales data says No data once', async () => {
  look('v7');
  const B7 = await import('../pages/home/blocks7.js');
  const t = { rows: [{ id: 'meta', label: 'Meta', spend: 100, sales: 0, roas: 0 }, { id: 'email', label: 'Email and SMS', spend: null, sales: 9800, roas: null }], total: { spend: 100, sales: 9800 }, store: 20000 };
  const el = B7.salesSplit7({ t });
  const txt = dump(el);
  assert.match(txt, /ROAS\s+No spend/);
  const emailRow = el.all(n => n.has('h7-rank'))[0].children.map(dump).find(x => x.includes('Email'));
  assert.equal((emailRow.match(/No spend/g) || []).length, 1, 'said once in the row, not twice');
  assert.match(txt, /ROAS\s+0\.00x/, 'a real zero');
  assert.doesNotMatch(txt, /ROAS\s+No sales/);
  const ads = B7.adsRank7({ ads: [{ name: 'A', spend: 50, revenue: null, roas: null }] });
  const at = dump(ads);
  assert.equal((at.match(/No data/g) || []).length, 1);
  assert.doesNotMatch(at, /No sales|ROAS/);
  look('v6');
});

await ok('Channel overlap: no help footnote under the paths (shares rounded can sum past 100%)', () => {
  assert.doesNotMatch(read('pages/customers/overlap7.js'), /add to 100%\. Clicks/);
  assert.doesNotMatch(draw('v7').text, /Shares are of every order/);
});

done('overlap-v7.mjs');
