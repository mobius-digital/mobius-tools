/* Offline checks for ONLINE STORE ONLY in the weekly and monthly reports (2026-12-01, B-web): reportData freezes the
 * Shopify Online Store's numbers (orders with sourceName 'web') as the report's store sales, MER, orders, AOV, new
 * customers and cost per new customer, with store_scope saying so; the three outcomes (covered, current window only so
 * no compare, not covered so every channel as before); the reportScope:<brand> = all escape hatch; MER is web sales over
 * ALL ad spend; and with previous null the client post, the headline and the read's facts print no compare.
 * A real SQLite (node:sqlite) stands in for D1, the clock is frozen, the brands are made up.
 *   node --import <a loader that stubs .wasm> test-reportweb.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const RealDate = Date, NOW = RealDate.parse('2026-12-01T18:00:00Z');
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const db = new DatabaseSync(':memory:');
const bindSql = sql => { let hi = 0; return sql.replace(/\?(\d*)/g, (_, n) => { if (n) { hi = Math.max(hi, +n); return ':p' + n; } hi++; return ':p' + hi; }); };
const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]).filter(([k]) => used.has(k))); };
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { const r = st().run(vals(args, sql)); return { meta: { changes: Number(r.changes) } }; } }; };
const DB = { prepare: stmt, async batch(list) { const out = []; for (const s of list) out.push(await s.run()); return out; } };
const load = f => { for (const st of fs.readFileSync(f, 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (st.trim()) db.exec(st); } catch { /* re-applied */ } } };
load(path.join(root, 'profit', 'worker', 'schema.sql'));
load(path.join(root, 'profit', 'worker', 'migrations', 'brand-001.sql'));
load(path.join(here, 'schema.sql'));

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const addDay = (d, k) => { const t = new RealDate(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
const TZ = 'America/Chicago', SYNCED = '2026-12-01 17:00:00';
const BRANDS = { brand_web: 'Web Golf', brand_gap: 'Gap Socks', brand_off: 'Off Hats', brand_old: 'Old Putters' };
db.exec(`INSERT INTO brands (id, slug, name, status, currency, tz, source) VALUES
  ('brand_web', 'web', 'Web Golf', 'active', 'USD', '${TZ}', 'locus'),
  ('brand_gap', 'gap', 'Gap Socks', 'active', 'USD', '${TZ}', 'locus'),
  ('brand_off', 'off', 'Off Hats', 'active', 'USD', '${TZ}', 'locus'),
  ('brand_old', 'old', 'Old Putters', 'active', 'USD', '${TZ}', 'locus')`);
const ACCT = id => ({ act_id: id, name: BRANDS[id], currency: 'USD', tz: TZ, goals_json: '{}', brief_enabled: 1 });

/* Every day Sep 1 to Nov 30: Triple Whale has the store at $3,000 total sales and $500 ad spend (so a report that still
   reads Triple Whale would show it); Shopify has the whole store at $2,000 total sales, $100 tax ($1,900 sales) and the
   Online Store at $1,500 total sales, $75 tax ($1,425 sales). The split exists only from Oct 3 (Shopify's 60 day
   orders read), except brand_gap, which also lacks it on Nov 20. */
{
  const tw = db.prepare(`INSERT INTO tw_daily (act_id, date, metric, value, synced_at) VALUES (?, ?, ?, ?, '2026-12-01 06:00:00')`);
  const sh = db.prepare(`INSERT INTO p_shop_daily (act_id, day, shop, gross_sales, discounts, returns, net_sales, shipping, taxes, total_sales, sales, refunds,
    orders_all, orders, zero_orders, new_orders, returning_orders, paid_sales, orders_source, money_source, currency, synced_at, orders_at,
    web_total_sales, web_taxes, web_shipping, web_gross_sales, web_refunds, web_sales, web_orders, web_new_orders, web_at)
    VALUES (?, ?, 'x.myshopify.com', 2100, -100, -40, 1800, 100, 100, 2000, 1900, 40, 21, 20, 1, 8, 12, 2000, 'orders', 'orders', 'USD', ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (let d = '2026-09-01'; d <= '2026-11-30'; d = addDay(d, 1)) {
    for (const act of Object.keys(BRANDS)) {
      for (const [k, v] of Object.entries({ netSales: 3000, totalNetTaxes: 150, totalOrders: 40, newCustomersOrders: 15, blendedAds: 500,
        newCustomerSales: 1200, rcRevenue: 1800, totalProductCosts: 600, totalShippingCosts: 100, totalHandlingFees: 20, totalPaymentGatewayCosts: 60 })) tw.run(act, d, k, v);
      const split = d >= '2026-10-03' && !(act === 'brand_gap' && d === '2026-11-20');
      sh.run(act, d, SYNCED, SYNCED, ...(split ? [1500, 75, 80, 1550, 30, 1425, 15, 6, SYNCED] : [null, null, null, null, null, null, null, null, null]));
    }
  }
  db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`).run('reportScope:brand_off', 'all');
  /* brand_old: Shopify read September as money only (ShopifyQL, no paid orders read order by order), as a real store
     past the 60 day orders read looks, so the monthly report's 29 day margin lead-in is not Shopify-covered */
  db.prepare(`UPDATE p_shop_daily SET orders_source = 'shopifyql' WHERE act_id = 'brand_old' AND day < '2026-10-01'`).run();
}

const AH = await import('./src/worker.js');
const { readFacts } = await import('./src/reportread.js');
const { weeklyPost } = await import('./src/clientpost.js');
const env = { DB };
const WEEK = ['2026-11-23', '2026-11-29'];
const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m}: ${a} vs ${b}`);

await ok('covered: the week is the online store, frozen with store_scope web; the compare week is the online store too', async () => {
  const r = await AH.reportData(env, ACCT('brand_web'), 'weekly', ...WEEK);
  assert.equal(r.store_scope, 'web'); assert.equal(r.store_scope_label, 'Online store only');
  assert.equal(r.store_source, 'shopify');
  assert.equal(r.totals.sales, 7 * 1425, 'store sales = web total sales minus web tax');
  assert.equal(r.totals.all_sales, 7 * 1900, 'every channel kept for the record');
  assert.equal(r.totals.orders, 7 * 15); assert.equal(r.totals.new_orders, 7 * 6);
  assert.equal(r.totals.spend, 7 * 500, 'ad spend is all ad spend, unchanged');
  close(r.totals.mer, 1425 / 500, 'MER = online store sales over ALL ad spend');
  close(r.totals.aov, 1425 / 15, 'AOV on web orders');
  close(r.totals.ncpa, 500 / 6, 'cost per new customer on new web customers');
  assert.ok(r.previous && r.previous.sales === 7 * 1425, 'the week before is on the same basis');
  assert.equal(r.previous_note, undefined);
  assert.ok(r.chart.every(x => x.sales === 1425));
});

await ok('reportScope all: every channel, exactly the numbers the report had before this change', async () => {
  const r = await AH.reportData(env, ACCT('brand_off'), 'weekly', ...WEEK);
  assert.equal(r.store_scope, undefined, 'no scope keys: the report is as it was');
  assert.equal(r.totals.sales, 7 * 1900); assert.equal(r.totals.orders, 7 * 20);
  assert.equal(r.totals.all_sales, undefined);
  close(r.totals.mer, 1900 / 500, 'MER on the whole store');
});

await ok('not covered (one day of the month has no split): store_scope all, every channel, numbers as before', async () => {
  const r = await AH.reportData(env, ACCT('brand_gap'), 'weekly', ...WEEK);
  assert.equal(r.store_scope, 'all'); assert.equal(r.store_scope_label, 'All channels');
  assert.equal(r.totals.sales, 7 * 1900); assert.ok(r.previous && r.previous.sales === 7 * 1900);
  const off = await AH.reportData(env, ACCT('brand_off'), 'weekly', ...WEEK);
  const strip = x => JSON.stringify({ ...x, store_scope: undefined, store_scope_label: undefined, generated_at: undefined, account: undefined });
  assert.equal(strip(r), strip({ ...off, account: undefined }), 'byte for byte the every-channel report');
});

await ok('the November monthly: web for November, no compare with October (October 1 and 2 have no split)', async () => {
  const r = await AH.reportData(env, ACCT('brand_web'), 'monthly', '2026-11-01', '2026-11-30');
  assert.equal(r.store_scope, 'web');
  assert.equal(r.totals.sales, 30 * 1425);
  assert.equal(r.previous, null);
  assert.equal(r.previous_note, 'No compare: the earlier period was counted on every channel.');
  assert.ok(r.weeks.every(w => w.sales % 1425 === 0));
});

await ok('weekly and monthly use the same Store MER rule (audit 12-06): the monthly is the online store even when its margin lead-in is older than Shopify covers', async () => {
  const w = await AH.reportData(env, ACCT('brand_old'), 'weekly', ...WEEK);
  const m = await AH.reportData(env, ACCT('brand_old'), 'monthly', '2026-11-01', '2026-11-30');
  assert.equal(w.store_scope, 'web');
  assert.equal(m.store_scope, 'web', 'the monthly no longer falls back to every channel');
  close(m.totals.mer, 1425 / 500, 'monthly Store MER = online store sales over all ad spend, like the weekly');
  close(w.totals.mer, m.totals.mer, 'one rule');
});

await ok('no compare: the client post, the headline and the read\'s facts print no compare when previous is null', async () => {
  const data = await AH.reportData(env, ACCT('brand_web'), 'monthly', '2026-11-01', '2026-11-30');
  const row = { act_id: 'brand_web', period: 'monthly', period_start: '2026-11-01', period_end: '2026-11-30' };
  const text = await AH.clientReportText(env, ACCT('brand_web'), row, data, null);
  assert.doesNotMatch(text, /compared with|\bwas\b|\bup\b|\bdown\b|more ad spend|less ad spend/i);
  assert.match(text, /Online store sales: \*\$42,750\*/);
  assert.match(text, /MER \(online store sales over all ad spend\)/);
  const head = AH.reportHeadline(data);
  assert.doesNotMatch(head, /vs prior/);
  const f = readFacts(data);
  assert.equal(f.period_before, null); assert.equal(f.totals_before, null);
  assert.equal(f.no_compare, 'No compare: the earlier period was counted on every channel.');
  assert.match(f.store_sales, /online store only/);
  /* A covered weekly keeps its compare. */
  const wk = await AH.reportData(env, ACCT('brand_web'), 'weekly', ...WEEK);
  const wf = readFacts(wk);
  assert.deepEqual(wf.period_before, { from: '2026-11-16', to: '2026-11-22' }); assert.equal(wf.no_compare, undefined);
});

await ok('weeklyPost: an every-channel post reads exactly as before; previous null drops the compare header', () => {
  const base = { brand: 'Web Golf', period: 'weekly', start: '2026-11-23', end: '2026-11-29', totals: { sales: 1000, spend: 400, mer: 2.5 }, previous: { sales: 800, spend: 400, mer: 2 } };
  const before = weeklyPost(base);
  assert.equal(weeklyPost({ ...base, scope: 'all' }), before);
  assert.match(before, /\(compared with the week before\)/); assert.match(before, /MER \(whole store\)/);
  const none = weeklyPost({ ...base, previous: null, scope: 'web' });
  assert.doesNotMatch(none, /compared with|was /); assert.match(none, /\*The numbers\*\n/);
  assert.match(none, /Online store sales/);
  /* Review N6: no "was" on the Amazon line either when the report has no compare. */
  const amz = { cur: { sales: 900, orders: 9 }, prev: { sales: 700, orders: 7 } };
  assert.match(weeklyPost({ ...base, amazon: amz }), /was \$700/);
  assert.doesNotMatch(weeklyPost({ ...base, previous: null, amazon: amz }), /was /);
});

await ok('regenerating a draft keeps the call\'s lines (review M1): this_week, need_from_you and this_week_from ride over a redraw', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('no network in tests'); };
  try {
    const call = { this_week: ['Gift guide ads go live Thursday.'], need_from_you: ['The shipping cutoff date.'], this_week_from: { meeting: 'm1', title: 'Monday call', at: '2026-11-30T16:00:00Z' } };
    const old = { totals: { sales: 1 }, store_scope: 'all', ...call };
    db.prepare(`INSERT INTO reports (act_id, period, period_start, period_end, status, generated_at, data_json) VALUES (?, 'weekly', ?, ?, 'draft', '2026-11-30T12:00:00Z', ?)`)
      .run('brand_web', WEEK[0], WEEK[1], JSON.stringify(old));
    await AH.makeReport(env, ACCT('brand_web'), 'weekly', WEEK[0]);
    const d = JSON.parse(db.prepare(`SELECT data_json FROM reports WHERE act_id = 'brand_web' AND period = 'weekly' AND period_start = ?`).get(WEEK[0]).data_json);
    assert.equal(d.store_scope, 'web', 'the numbers are redrawn');
    assert.equal(d.totals.sales, 7 * 1425);
    assert.deepEqual(d.this_week, call.this_week); assert.deepEqual(d.need_from_you, call.need_from_you); assert.deepEqual(d.this_week_from, call.this_week_from);
    /* A draft that never had call lines gets none. */
    db.prepare(`INSERT INTO reports (act_id, period, period_start, period_end, status, generated_at, data_json) VALUES (?, 'weekly', ?, ?, 'draft', '2026-11-30T12:00:00Z', ?)`)
      .run('brand_off', WEEK[0], WEEK[1], JSON.stringify({ totals: { sales: 1 } }));
    await AH.makeReport(env, ACCT('brand_off'), 'weekly', WEEK[0]);
    const d2 = JSON.parse(db.prepare(`SELECT data_json FROM reports WHERE act_id = 'brand_off' AND period_start = ?`).get(WEEK[0]).data_json);
    assert.equal(d2.this_week, undefined); assert.equal(d2.need_from_you, undefined);
  } finally { globalThis.fetch = realFetch; }
});

console.log(`\n${n} passed`);
