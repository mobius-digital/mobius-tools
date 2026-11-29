// node test-spend-rows.mjs (from profit/v5). No DOM, no network.
// Spend totals that match (backend one truth item 3) on the screens: Home's By platform rows and a report's platform
// rows draw every spend row of the one spend rule (Other tracked channels and Extra ad costs included), so the rows add
// up to the spend total over them, the same total Paid > All channels shows.
import assert from 'node:assert/strict';

const store = new Map();
const mem = () => ({ getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) });
globalThis.location = { search: '', hostname: 'localhost', hash: '', pathname: '/' };
globalThis.localStorage = mem();
globalThis.sessionStorage = mem();
globalThis.window = { addEventListener() {}, dispatchEvent() {}, scrollTo() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
const node = () => ({ className: '', textContent: '', style: { setProperty() {} }, dataset: {}, nodeType: 1, kids: [], append(...k) { this.kids.push(...k); }, replaceChildren(...k) { this.kids = k; }, setAttribute() {}, addEventListener() {} });
globalThis.document = { title: '', visibilityState: 'visible', addEventListener() {}, createElement: node, createTextNode: t => ({ nodeType: 3, textContent: t }), createElementNS: (_n, t) => node(t), documentElement: node(), body: node(), head: node(), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] };
globalThis.history = { replaceState() {} };
globalThis.fetch = async () => { throw new Error('no network in this test'); };

const { spendDays } = await import('../../engine/worker/src/numbers/spend.js');
const home = await import('./pages/home/index.js');
const report = await import('./pages/reports/_report.js');

let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log('ok  ' + name); };

/* One made up week from the rule itself: Meta sync, Google, TikTok, a channel only blended knows, an extra cost. */
const D = ['2026-02-02', '2026-02-03', '2026-02-04'];
const piv = { netSales: {}, blendedAds: {}, fb_ads_spend: {}, ga_adCost: {}, tiktok_spend: {} };
D.forEach(d => { piv.netSales[d] = 900; piv.blendedAds[d] = 300; piv.fb_ads_spend[d] = 200; piv.ga_adCost[d] = 50; piv.tiktok_spend[d] = 20; });
const win = spendDays({ piv, metaByDate: { [D[0]]: 210, [D[1]]: 220, [D[2]]: 230 },
  expenses: [{ id: 1, name: 'fee', kind: 'daily', amount: 5, start_date: '2026-01-01', is_ad_spend: 1 }], from: D[0], to: D[2] }).window;
const paidRows = [...win.rows.filter(r => r.spend > 0).map(r => ({ id: r.id, label: r.label, spend: r.spend, revenue: null })),
  { id: 'email', label: 'Email and SMS', spend: null, revenue: 400 }, { id: 'rest', label: 'Everything else', spend: null, revenue: 100 }];

await ok('the rule puts a row on Other tracked channels and Extra ad costs this week', () => {
  assert.ok(win.rows.find(r => r.id === 'other').spend > 0);
  assert.ok(win.rows.find(r => r.id === 'extra').spend > 0);
});

await ok('Home By platform: every spend row is drawn and they add up to the Whole store spend', () => {
  const cl = { account: { act_id: 'brand_north_kites', currency: 'USD' }, rows: D.map(date => ({ date, sales: 900, spend: win.total / 3 })),
    totals: { sales: 2700, spend: win.total } };
  const out = home.shape({ win: { from: D[0], to: D[2], preset: 'custom' }, cl, prevCl: null, paid: { brands: [{ rows: paidRows }] }, ov: null,
    buy: null, season: null, goals: null, isClient: false, feeds: {}, prefs: null });
  const ids = out.platforms.map(p => p.id);
  for (const id of ['meta', 'google', 'tiktok', 'other', 'extra']) assert.ok(ids.includes(id), id);
  const sum = out.platforms.reduce((s, p) => s + (p.spend || 0), 0);
  assert.ok(Math.abs(sum - out.totals.spend) < 0.01, `${sum} is not ${out.totals.spend}`);
  assert.equal(out.platforms.find(p => p.id === 'other').label, 'Other tracked channels');
});

await ok('a report lists Other and Extra as spend only rows after the platforms, so its rows add up', () => {
  const channels = win.rows.filter(r => r.spend > 0).map(r => ({ id: r.id, label: r.label, cur: { spend: r.spend, source: 'Triple Whale', revenue: 0 } }));
  const rows = report.platformRows({ channels });
  assert.deepEqual(rows.map(r => r.id), ['meta', 'google', 'tiktok', 'other', 'extra']);
  assert.ok(Math.abs(rows.reduce((s, r) => s + r.spend, 0) - win.total) < 0.01);
  assert.equal(rows.find(r => r.id === 'extra').note, 'spend only');
});

console.log(`
${n} checks passed`);
process.exit(0);
