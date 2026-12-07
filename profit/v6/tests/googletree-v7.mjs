// node tests/googletree-v7.mjs (from profit/v6). Ads > Google > Campaigns in the new look (pages/ads/google7.js) opens
// each campaign onto its ad groups and ads (a Performance Max campaign onto its asset groups), like the Meta tree: the
// campaigns paint first, the tree read (ah /api/google/ads-tree) lands behind; a campaign keeps its switch and budget for
// someone who may write, an ad group or ad gets a status dot only (the write route moves campaigns only); below a
// campaign the numbers are Google's own and no Triple Whale credit is made up. Sample fixtures; nothing is sent.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, NOW, calls } from './_fixtures.mjs';


/* a tiny DOM, enough for h(), svgNode(), the tables and the shared tooltip */
class El {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.attrs = {}; this.children = []; this.style = { setProperty: (k, v) => { this.style[k] = v; } }; this.dataset = {}; this.listeners = {}; this.parent = null; this.value = '';
    const cls = new Set(); this.classList = { add: c => cls.add(c), remove: c => cls.delete(c), toggle: (c, on) => ((on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c)), contains: c => cls.has(c) || (this.attrs.class || '').split(' ').includes(c) }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...k) { k.forEach(c => { if (c && c.nodeType === 1) c.parent = this; }); this.children.push(...k.filter(c => c != null)); }
  prepend(...k) { this.children.unshift(...k); }
  replaceChildren(...k) { this.children = []; this.append(...k); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  contains(n) { for (let x = n; x; x = x.parent) if (x === this) return true; return false; }
  insertBefore(n) { this.append(n); } appendChild(n) { this.append(n); return n; }
  after(...k) { const p = this.parent; if (!p) return; const i = p.children.indexOf(this); k.forEach(c => { if (c && c.nodeType === 1) c.parent = p; }); p.children.splice(i + 1, 0, ...k); }
  before(...k) { const p = this.parent; if (!p) return; const i = p.children.indexOf(this); p.children.splice(i, 0, ...k); }
  get isConnected() { return true; }
  get firstChild() { return this.children[0] || null; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  removeEventListener() {}
  focus() {} select() {} matches() { return false; } getBoundingClientRect() { return { left: 0, top: 0, right: 680, bottom: 240, width: 680, height: 240 }; }
  get clientWidth() { return 680; } get offsetWidth() { return 680; } get offsetHeight() { return 240; } get scrollWidth() { return 0; } get clientHeight() { return 0; } get scrollHeight() { return 0; }
  get nodeType() { return 1; }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html || ''; }
  get content() { const e = new El('svg'); e._html = this._html; return { firstChild: e }; }
  set textContent(v) { this.children = [{ nodeType: 3, text: String(v) }]; }
  get textContent() { return this.children.map(c => (c && c.nodeType === 1 ? c.textContent : c ? c.text || '' : '')).join(''); }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  all(fn) { const out = []; const walk = n => n.children.forEach(c => { if (c && c.nodeType === 1) { if (fn(c)) out.push(c); walk(c); } }); walk(this); return out; }
  byClass(c) { return this.all(x => x.className.split(' ').includes(c)); }
  querySelector(sel) { return sel.startsWith('.') ? this.byClass(sel.slice(1))[0] || null : this.all(c => c.tagName === sel.toUpperCase())[0] || null; }
  querySelectorAll(sel) { const m = /^\.([\w-]+)\[data-([\w-]+)="([^"]*)"\]$/.exec(sel); if (m) return this.byClass(m[1]).filter(n => String(n.dataset[m[2]]) === m[3]); return sel.startsWith('.') ? this.byClass(sel.slice(1)) : []; }
  closest() { return null; }
}
globalThis.document = { createElement: t => new El(t), createElementNS: (ns, t) => new El(t), createTextNode: t => ({ nodeType: 3, text: String(t) }), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: new El('body'), head: new El('head'), documentElement: new El('html'), addEventListener() {}, removeEventListener() {}, contains: () => true, activeElement: null };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
globalThis.innerWidth = 1440; globalThis.innerHeight = 900; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};

El.prototype.fire = async function (t, e = {}) { for (const f of (this.listeners[t] || []).slice()) await f({ stopPropagation() {}, preventDefault() {}, target: this, currentTarget: this, ...e }); };
globalThis.CSS = globalThis.CSS || { escape: s => String(s) };
globalThis.location = { search: '?v7=1', hash: '#/brand/' + NL + '/ads/google', href: 'http://x/', pathname: '/' };
globalThis.history = { state: null, replaceState() {} };
await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { session } = await import('../session.js');
const { windowFor } = await import('../window.js');
const { loadGoogle } = await import('../pages/ads/google-view.js');
const G = await import('../pages/ads/google7.js');
const { googleRows } = await import('../pages/ads/model.js');
const { fixture } = await import('../data.js');
const nl = () => session().brands.find(b => b.id === NL);
const WEEK = () => windowFor(nl(), { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
const tick = () => new Promise(r => setTimeout(r, 5));
const settle = async () => { for (let i = 0; i < 20; i++) await tick(); };
const text = n => (n ? n.textContent : '');

const TREE = await fixture('google-ads-tree');
const CAMPS = googleRows((await fixture('google-ads')).campaigns);

await ok('withTree: ad groups with their ads under the campaign, asset groups under Performance Max, ids unique per level', () => {
  const rows = G.withTree(CAMPS, { groups: TREE.groups, ads: TREE.ads, assetGroups: TREE.asset_groups });
  const brandC = rows.find(r => r.id === '20240001'), pmax = rows.find(r => r.id === '20240002'), wedges = rows.find(r => r.id === '20240004');
  assert.deepEqual(brandC.children.map(k => [k.id, k.level, k.name]), [['group:61001', 'group', 'Brand'], ['group:61002', 'group', 'Brand misspellings']]);
  assert.deepEqual(brandC.children[0].children.map(k => [k.id, k.level, k.name]), [['ad:71001', 'ad', 'Northlake Golf, Official Site · Milled Wedges, Free Fitting · Shop the Black Friday Deals'], ['ad:71002', 'ad', 'Wedges Built in Michigan · 30 Day Play Guarantee']]);
  assert.deepEqual(pmax.children.map(k => [k.level, k.name, k.kind]), [['asset', 'Holiday gifts', 'Asset group'], ['asset', 'Wedges', 'Asset group']]);
  assert.ok(!wedges.children, 'a campaign with nothing under it has no children');
  const shop = rows.find(r => r.id === '20240003').children[0].children[0];
  assert.equal(shop.name, 'Shopping ad', 'an ad with no headline reads as its type');
  /* Google's own count only below a campaign: no Triple Whale credit is made up */
  const ad = brandC.children[0].children[0];
  assert.deepEqual([ad.sales, ad.orders, ad.twRoas, ad.twCpa, ad.gSales, ad.gOrders, ad.spend], [null, null, null, null, 4400, 50, 800]);
  assert.equal(CAMPS.find(r => r.id === '20240001').children, null, 'the campaign rows handed in are not changed');
});
await ok('withTree: an ad whose ad group is not in the read sits under its campaign; no tree read keeps the campaigns', () => {
  const rows = G.withTree(CAMPS, { groups: [], ads: [{ id: '9', campaign_id: '20240001', group_id: '404', name: 'Lone ad', spend: 5 }], assetGroups: [] });
  assert.deepEqual(rows.find(r => r.id === '20240001').children.map(k => k.id), ['ad:9']);
  assert.equal(G.withTree(CAMPS, null).length, CAMPS.length);
});
await ok('filterGoogle: Live or Off on campaigns; words match a campaign, ad group or ad headline and open the way to it', () => {
  const rows = G.withTree(CAMPS, { groups: TREE.groups, ads: TREE.ads, assetGroups: TREE.asset_groups });
  assert.deepEqual(G.filterGoogle(rows, { status: 'Off' }).rows.map(r => r.id), ['20240004']);
  const f = G.filterGoogle(rows, { q: 'michigan' });
  assert.deepEqual(f.rows.map(r => r.id), ['20240001']);
  assert.deepEqual([...f.open].sort(), ['20240001', 'group:61001']);
  assert.deepEqual(G.filterGoogle(rows, { q: 'pmax' }).rows.map(r => r.id), ['20240002']);
  assert.equal(G.filterGoogle(rows, { q: 'zzz' }).rows.length, 0);
});

const draw = async (role = 'owner') => {
  const s = session(); s.me.role = role;
  const ctx = { brand: nl(), win: WEEK(), compare: 'previous', attribution: 'lastPlatformClick', session: session(), setHead() {} };
  const d = await loadGoogle(ctx);
  const el = new El('div');
  G.renderGoogle7(el, ctx, d);
  await settle();
  return el;
};
const rowsOf = el => el.all(n => n.tagName === 'TR' && n.attrs['data-rid']);
await ok('render: the campaigns, then the tree read lands and the top campaign opens onto its asset groups', async () => {
  const before = calls.length;
  const el = await draw();
  assert.ok(calls.slice(before).some(c => /^ah \/api\/google\/ads-tree\?act=brand_northlake_golf&from=2026-11-21&to=2026-11-27$/.test(c)), 'one tree read for the window');
  const ids = rowsOf(el).map(r => r.attrs['data-rid']);
  assert.ok(['20240001', '20240002', '20240003', '20240004'].every(id => ids.includes(id)), 'every campaign: ' + ids.join(','));
  assert.ok(ids.includes('asset:81001') && ids.includes('asset:81002'), 'the top spender (PMax) opens: ' + ids.join(','));
  assert.ok(!ids.some(id => id.startsWith('ad:')), 'the other campaigns stay closed');
  assert.match(text(el), /Open a campaign for its ad groups and ads/);
});
await ok('render: a campaign row has its switch and budget, an asset group row a status dot only', async () => {
  const el = await draw();
  const row = id => rowsOf(el).find(r => r.attrs['data-rid'] === id);
  const camp = row('20240002'), asset = row('asset:81001');
  assert.equal(camp.all(n => n.attrs.role === 'switch').length, 1, 'the campaign switch');
  assert.equal(camp.all(n => /\bv7-bud\b/.test(n.className)).length, 1, 'the campaign budget');
  assert.equal(asset.all(n => n.attrs.role === 'switch').length, 0, 'no switch below a campaign');
  assert.equal(asset.all(n => /\bl7-tdot\b/.test(n.className)).length, 1, 'a status dot');
  assert.match(text(asset), /Asset group · Live · Strength good/);
});
await ok('render: opening a search campaign shows its ad groups, then an ad group its ads', async () => {
  const el = await draw();
  const disc = id => el.all(n => n.attrs['data-tid'] === id)[0];
  await disc('20240001').fire('click');
  let ids = rowsOf(el).map(r => r.attrs['data-rid']);
  assert.ok(ids.includes('group:61001') && ids.includes('group:61002'));
  await disc('group:61001').fire('click');
  ids = rowsOf(el).map(r => r.attrs['data-rid']);
  assert.ok(ids.includes('ad:71001') && ids.includes('ad:71002'));
});
await ok('a client, view only or See as client: no switch and no budget box anywhere in the tree', async () => {
  const el = await draw('viewer');
  assert.equal(el.all(n => n.attrs.role === 'switch').length, 0);
  assert.equal(el.all(n => /\bv7-bud\b/.test(n.className)).length, 0);
  session().me.role = 'owner';
});
await ok('a tree read that fails leaves the campaigns and says so', async () => {
  await useFixtures({ 'google-ads-tree': new Error('Google said no') });
  const el = await draw();
  /* the 4 campaigns plus the sample's own "Clicks with no ad named" row (no-ad credit is never put on a campaign) */
  assert.deepEqual(rowsOf(el).map(r => r.attrs['data-rid']).filter(id => !id.startsWith('rest-')).length, 4);
  assert.ok(rowsOf(el).some(r => r.attrs['data-rid'] === 'rest-noad'));
  assert.match(text(el), /Ad groups and ads did not load/);
  await useFixtures();
});
/* the real DOM writes a null passed to append() as the text "null" (walk Dec 6: "Off 0 / Find a campaign, ad group or ad / null") */
await ok('render: no "null" text under the search box when the credit read is fine (append with real-DOM null handling)', async () => {
  const keep = El.prototype.append;
  El.prototype.append = function (...k) { keep.apply(this, k.map(c => (c === null || c === undefined ? { nodeType: 3, text: String(c) } : c))); };
  await useFixtures({ 'google-ads-credit': { act_id: NL, campaigns: [{ id: '20240001', revenue: 900, purchases: 9 }], rest: null, total: { revenue: 900, purchases: 9 } } });
  try { const el = await draw(); assert.ok(!el.byClass('g7-credit-err').length, 'the credit read is fine'); assert.ok(!/null|undefined/.test(text(el)), 'no null or undefined on the page'); }
  finally { El.prototype.append = keep; await useFixtures(); }
});
await ok('house rules: the tree route is read only and team only on the worker; no em or en dash in the page', () => {
  const s = src('pages/ads/google7.js');
  assert.ok(!/[\u2013\u2014]/.test(s));
  assert.match(s, /googleTree\(brand, win\)/);
  assert.match(src('data.js'), /path: '\/api\/google\/ads-tree', fixture: 'google-ads-tree'/);
});

done('googletree-v7.mjs');
