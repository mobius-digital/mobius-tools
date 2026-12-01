/* Offline checks for the online store split on /api/client (2026-12-01, numbers audit NUM-1 and NUM-9).
 *   node test-clientweb.mjs      (from profit/worker)
 * Cole: store sales, orders, AOV, new customers and Store MER are the ONLINE STORE (Shopify sourceName 'web'). The
 * answer keeps the whole store in sales/orders and sends web_<key> beside each on rows and totals; the web costs are
 * the day's costs scaled by its web share; a window with a day missing its split sends no web totals; a brand whose
 * store numbers are Triple Whale's gets no web figures at all. The pure helpers are checked too. */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { withWeb, webView, webEstimate, webHours, webStart, WEB_TOTAL_KEYS } from './src/storesource.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const db = new DatabaseSync(':memory:');
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]));
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; }, async all() { return { results: st().all(vals(args)) }; }, async run() { const r = st().run(vals(args)); return { meta: { changes: r.changes } }; } }; };
const DB = { prepare: stmt, async batch(list) { const out = []; for (const s of list) out.push(await s.run()); return out; } };
const load = f => { for (const st of fs.readFileSync(f, 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (st.trim()) db.exec(st); } catch { /* re-applied */ } } };
load(path.join(root, 'profit', 'worker', 'schema.sql'));
load(path.join(root, 'profit', 'worker', 'migrations', 'brand-001.sql'));
load(path.join(root, 'account-health', 'worker', 'schema.sql'));
load(path.join(root, 'profit', 'worker', 'migrations', 'shopify-002-web-split.sql'));

const checks = [];
async function check(name, fn) { try { await fn(); checks.push(true); console.log('PASS ', name); } catch (e) { checks.push(false); console.log('FAIL ', name, '\n      ' + (e.stack || e.message).split('\n').slice(0, 4).join('\n      ')); } }
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, `${msg}: ${a} != ${b}`);

/* ---------- pure helpers ---------- */
await check('withWeb copies web_<key>, webView reads it back, an estimate is marked', () => {
  const r = withWeb({ sales: 100, orders: 4 }, { sales: 60, orders: 2 }, ['sales', 'orders'], true);
  assert.deepEqual(r, { sales: 100, orders: 4, web_sales: 60, web_orders: 2, web_est: true });
  assert.deepEqual(webView(r, ['sales', 'orders']), { ...r, sales: 60, orders: 2 });
  assert.ok(WEB_TOTAL_KEYS.includes('aov') && WEB_TOTAL_KEYS.includes('cac') && WEB_TOTAL_KEYS.includes('new_orders'));
});
await check('webEstimate scales a live row by Shopify\'s web share so far (sales, orders and new orders each by their own share)', () => {
  const shop = { total_sales: 1000, web_total_sales: 600, orders: 20, web_orders: 10, new_orders: 10, web_new_orders: 8 };
  const e = webEstimate({ sales: 2000, orders: 40, new_orders: 30, spend: 400, gross_profit: 1000, new_rev: 1000 }, shop);
  near(e.sales, 1200, 'sales x 0.6'); assert.equal(e.orders, 20); assert.equal(e.new_orders, 24);
  near(e.mer, 3, 'MER = web sales over all spend'); near(e.cm, 600 - 400, 'CM'); near(e.gross_profit, 600, 'costs scale with sales');
  assert.equal(webEstimate({ sales: 1 }, { total_sales: 1 }), null, 'no split, no estimate');
});
await check('webHours puts the day\'s web share on every hour; no web figure leaves the hours alone', () => {
  const h = webHours([{ hour: 0, sales: 10 }, { hour: 1, sales: 30 }], { sales: 40, web_sales: 20 });
  assert.deepEqual(h.map(x => x.web_sales), [5, 15]); assert.ok(h.every(x => !x.web_est), 'a closed day: its hours are not an estimate');
  const t = webHours([{ hour: 0, sales: 10 }], { sales: 40, web_sales: 20, web_est: true });
  assert.ok(t.every(x => x.web_est), 'today: its hours are, like the day');
  const same = [{ hour: 0, sales: 10 }];
  assert.equal(webHours(same, { sales: 10 }), same);
});
await check('webStart: the first start every closed day of which has its split, written after the day ended', () => {
  const r = d => ({ day: d, web_total_sales: 1, web_at: '2026-10-05 12:00:00' });
  const rows = [r('2026-10-02'), r('2026-10-03')];
  assert.equal(webStart(rows, ['2026-10-01', '2026-10-02'], '2026-10-03', 'America/Chicago'), '2026-10-02');
  assert.equal(webStart([...rows, { day: '2026-10-04', web_total_sales: 1, web_at: '2026-10-04 12:00:00' }], ['2026-10-02'], '2026-10-04', 'America/Chicago'), null, 'a split written mid-day is not the day');
});

/* ---------- the real worker ---------- */
db.exec(`INSERT INTO brands (id, slug, name, status, currency, tz, source) VALUES ('brand_alpha', 'alpha', 'Alpha Golf', 'active', 'USD', 'America/Chicago', 'locus')`);
db.exec(`INSERT INTO brands (id, slug, name, status, currency, tz, source) VALUES ('brand_beta', 'beta', 'Beta Golf', 'active', 'USD', 'America/Chicago', 'locus')`);
const put = (act, metric, date, v) => db.prepare(`INSERT INTO tw_daily (act_id, date, metric, value) VALUES (?, ?, ?, ?)`).run(act, date, metric, v);
const DAYS = ['2026-10-01', '2026-10-02', '2026-10-03'];
for (const act of ['brand_alpha', 'brand_beta']) for (const d of DAYS) {
  put(act, 'netSales', d, 9999); put(act, 'blendedAds', d, 500); put(act, 'totalOrders', d, 99); put(act, 'totalProductCosts', d, 300);
}
/* Shopify: whole store $1,140 total sales ($60 tax) and 10 paid orders a day; the online store $570 ($30 tax), 4 orders, 3 new. */
const ins = db.prepare(`INSERT INTO p_shop_daily (act_id, day, shop, gross_sales, net_sales, shipping, taxes, total_sales, sales, refunds,
  orders, new_orders, returning_orders, zero_orders, orders_source, money_source, synced_at, orders_at,
  web_total_sales, web_taxes, web_shipping, web_gross_sales, web_refunds, web_sales, web_orders, web_new_orders, web_at)
  VALUES (?, ?, 's.myshopify.com', 1200, 1000, 80, 60, 1140, 1080, 0, 10, 6, 4, 0, 'orders', 'orders', '2026-11-01 10:00:00', '2026-11-01 10:00:00',
  ?, ?, 40, 600, 0, ?, ?, ?, ?)`);
for (const d of DAYS) ins.run('brand_alpha', d, 570, 30, 540, 4, 3, d === '2026-10-03' ? null : '2026-11-01 10:00:00');
const PF = (await import('./src/worker.js')).default;
const env = { DB, ADMIN_TOKEN: 'adm' };
const get = async p => { const r = await PF.fetch(new Request('https://pf.test' + p, { headers: { Authorization: 'Bearer adm' } }), env, { waitUntil() {} }); return { status: r.status, j: await r.json() }; };

await check('every closed day with its split carries the online store figures beside the whole store; totals add them up', async () => {
  const { status, j } = await get('/api/client?act=brand_alpha&from=2026-10-01&to=2026-10-02');
  assert.equal(status, 200, JSON.stringify(j));
  assert.equal(j.store_source, 'shopify');
  for (const r of j.rows) {
    near(r.sales, 1080, 'whole store kept in sales'); assert.equal(r.orders, 10);
    near(r.web_sales, 540, 'online store sales minus tax'); assert.equal(r.web_orders, 4); assert.equal(r.web_new_orders, 3);
    near(r.web_cogs, 300 * 570 / 1140, 'costs scaled by the web share of total sales'); near(r.web_mer, 540 / 500, 'web MER on all spend');
  }
  const t = j.totals;
  near(t.sales, 2160, 'whole store total'); near(t.web_sales, 1080, 'web total'); assert.equal(t.web_orders, 8); assert.equal(t.web_new_orders, 6);
  near(t.web_aov, 135, 'web AOV = web sales / web orders'); near(t.web_cac, 1000 / 6, 'CAC on web new customers'); near(t.web_mer, 1.08, 'web MER');
  assert.equal(j.web_costs, 'scaled'); assert.ok(!t.web_est, 'closed days are Shopify\'s own split, not an estimate');
});
await check('a day without its split (written mid-day, or not at all) leaves the whole window without web totals', async () => {
  const { j } = await get('/api/client?act=brand_alpha&from=2026-10-01&to=2026-10-03');
  assert.equal(j.totals.web_sales, undefined, 'never a window half web and half every channel');
  assert.ok(j.rows.every(r => r.web_sales === undefined), 'webCovered refuses the whole range from either start');
});
await check('a brand without the Shopify split (Triple Whale store numbers) gets no web figures', async () => {
  const { j } = await get('/api/client?act=brand_beta&from=2026-10-01&to=2026-10-02');
  assert.equal(j.store_source, 'triple_whale');
  assert.equal(j.totals.web_sales, undefined); assert.equal(j.web_costs, undefined);
});

const pass = checks.filter(Boolean).length;
console.log(`\n${pass}/${checks.length} passed`);
process.exit(pass === checks.length ? 0 : 1);
