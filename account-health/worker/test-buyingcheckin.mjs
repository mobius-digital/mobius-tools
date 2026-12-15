/* Buying check-in (src/buyingcheckin.js): offline checks. The math (funnel weakest step, budget moves, the off line,
 * the three credit views) and the routes on an in-memory D1 (node:sqlite). Triple Whale's summary page is mocked.
 * Invented brands and numbers. Never writes to Meta: the page sends Meta changes through /api/meta/write itself.
 *   node test-buyingcheckin.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { funnelSteps, weakestStep, funnelRead, attrRead, cutTo, offLine, slotOf, handleBuyingCheckin, buildBrand, _resetCheckin, attrOf, blindOf, TW_ATTR } from './src/buyingcheckin.js';

let n = 0;
async function ok(name, fn) { try { await fn(); n++; console.log('PASS ', name); } catch (e) { process.exitCode = 1; console.error('FAIL', name, '\n ', e.stack || e.message); } }
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');

/* ---------- the funnel ---------- */
const week = (o = {}) => ({ spend: 1000, impressions: 100000, reach: 50000, clicks: 2000, visits: 10000, atc: 500, checkouts: null, purchases: 200, sales: 40, revenue: 2500, ...o });

await ok('funnel steps come in order with their rates, and checkouts stay null when not wired', () => {
  const s = funnelSteps(week());
  assert.deepEqual(s.map(x => x.key), ['cpm', 'freq', 'ctr', 'clicks', 'visits', 'atc', 'checkouts', 'purchases', 'cpp', 'roas']);
  const by = Object.fromEntries(s.map(x => [x.key, x]));
  assert.equal(by.cpm.value, 10);
  assert.equal(by.freq.value, 2);
  assert.equal(by.ctr.value, 0.02);
  assert.equal(by.atc.rate, 0.05);
  assert.equal(by.purchases.rate, 0.02);
  assert.equal(by.checkouts.value, null);
  assert.equal(by.checkouts.src, null);
  assert.equal(by.cpp.value, 25);
  assert.equal(by.roas.value, 2.5);
});

await ok('a missing number stays null, never 0', () => {
  const by = Object.fromEntries(funnelSteps({ spend: 100 }).map(x => [x.key, x]));
  assert.equal(by.cpm.value, null); assert.equal(by.visits.value, null); assert.equal(by.atc.rate, null); assert.equal(by.roas.value, null);
});

await ok('the weakest step is the one that got the most worse against last week', () => {
  /* Grunk shape: click-through holds, add to cart falls from 5% to 2% of visits */
  const cur = funnelSteps(week({ atc: 200, purchases: 60 })), prev = funnelSteps(week());
  const w = weakestStep(cur, prev);
  assert.equal(w.key, 'atc');
  assert.ok(Math.abs(w.worse - 1.5) < 1e-9);
  const line = funnelRead(cur, prev, w);
  assert.match(line, /2\.0% of visits add to cart, down from 5\.0%/);
  assert.match(line, /so it is the site or offer, not the ads/);
  assert.ok(!DASH.test(line));
});

await ok('CPM up or click-through down is called on the ad side, and frequency counts as worse when up', () => {
  assert.equal(weakestStep(funnelSteps(week({ spend: 1500 })), funnelSteps(week())).key, 'cpm');
  assert.equal(weakestStep(funnelSteps(week({ clicks: 1200 })), funnelSteps(week())).key, 'ctr');
  assert.equal(weakestStep(funnelSteps(week({ reach: 25000 })), funnelSteps(week())).key, 'freq');
  assert.match(funnelRead(funnelSteps(week({ clicks: 1200 })), funnelSteps(week()), { key: 'ctr', worse: 0.67 }), /new angle or offer/i);
});

await ok('orders per cart is its own step (cart to order)', () => {
  const w = weakestStep(funnelSteps(week({ purchases: 100 })), funnelSteps(week()));
  assert.equal(w.key, 'purchases');
  assert.match(funnelRead(funnelSteps(week({ purchases: 100 })), funnelSteps(week()), w), /test the checkout today/);
});

await ok('under 10% worse is noise: no weakest step, and the read says nothing got worse', () => {
  const cur = funnelSteps(week({ clicks: 1900 })), prev = funnelSteps(week());
  assert.equal(weakestStep(cur, prev), null);
  assert.match(funnelRead(cur, prev, null), /^Nothing got worse than last week/);
});

await ok('a step with no prior number is never the weakest', () => {
  assert.equal(weakestStep(funnelSteps(week({ atc: 10 })), funnelSteps(week({ atc: null, visits: null }))), null);
});

/* ---------- three views of the credit ---------- */
await ok('the credit read: Meta far above Triple Whale, an opener, agreement, Meta only', () => {
  assert.match(attrRead({ last: { orders: 55 }, first: { orders: 50 }, meta: { orders: 75 } }), /^Meta claims 36% more sales than Triple Whale\. Trust Triple Whale\.$/);
  assert.match(attrRead({ last: { orders: 10 }, first: { orders: 20 }, meta: { orders: 12 } }), /open sales other channels close\. Keep them running/);
  assert.match(attrRead({ last: { orders: 236 }, first: { orders: 240 }, meta: { orders: 260 } }), /agree within 10%/);
  assert.match(attrRead({ last: null, first: null, meta: { orders: 17 } }), /Only Meta's own count/);
  assert.equal(attrRead({}), 'No credit numbers yet.');
});

/* ---------- budget moves: the rules live in buyingcalls.js now (test-buyingcalls.mjs) ---------- */
await ok('a mid-day cut never goes under what it already spent today', () => {
  assert.equal(cutTo(100, 0.25, 0), 75);
  assert.equal(cutTo(100, 0.25, 80.2), 82);
  assert.equal(cutTo(100, 0.25, 120), 100);
});

/* ---------- the off line ---------- */
const G = { goalCpa: 40, goalRoas: 2.5 };
await ok('off at 2x goal spent and 3 days with no sale', () => {
  assert.equal(offLine({ level: 'ad', spend: 79, sales: 0, days: 5 }, G).ok, false);
  assert.equal(offLine({ level: 'ad', spend: 80, sales: 0, days: 2 }, G).ok, false);
  const r = offLine({ level: 'ad', spend: 80, sales: 0, days: 3 }, G);
  assert.equal(r.ok, true); assert.match(r.why, /no sale/);
});
await ok('off at 3x goal spent over 1.5x goal a sale', () => {
  assert.equal(offLine({ level: 'ad', spend: 120, sales: 2, roas: 1 }, G).ok, false);      // $60 a sale is at the line, not over
  assert.equal(offLine({ level: 'ad', spend: 121, sales: 2, roas: 1 }, G).ok, true);
  assert.equal(offLine({ level: 'ad', spend: 119, sales: 1, roas: 1 }, G).ok, false);      // under 3x
  assert.equal(offLine({ level: 'ad', spend: 200, sales: 4, roas: 1 }, G).ok, false);      // $50 a sale, under 1.5x
});
await ok('never off while ROAS beats goal, never a New people set for weak ROAS', () => {
  assert.equal(offLine({ level: 'ad', spend: 300, sales: 2, roas: 2.6 }, G).ok, false);
  assert.equal(offLine({ level: 'adset', name: 'Holiday | New people', spend: 300, sales: 0 }, G).ok, false);
  assert.equal(offLine({ level: 'ad', name: 'Holiday | New people', spend: 300, sales: 0 }, G).ok, true, 'an ad inside it can come off');
  assert.equal(offLine({ level: 'ad', spend: 300, sales: 0 }, { goalCpa: null }).ok, false);
});

await ok('the check-in slot: before noon Central is the morning', () => {
  assert.equal(slotOf('2026-12-09', 6), '2026-12-09:am');
  assert.equal(slotOf('2026-12-09', 15), '2026-12-09:pm');
});

/* ---------- routes on D1 ---------- */
let db;
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, k) => ':p' + k);
const vals = (sql, a) => { const o = {}; for (const m of sql.matchAll(/\?(\d+)/g)) { const v = a[+m[1] - 1]; o['p' + m[1]] = v === undefined ? null : v; } return o; };
const prep = sql => {
  let args = [];
  const st = () => db.prepare(bindSql(sql));
  const o = { bind(...a) { args = a; return o; }, async first() { return st().get(vals(sql, args)) || null; }, async all() { return { results: st().all(vals(sql, args)) }; },
    async run() { if (!/\?\d/.test(sql)) { db.exec(sql); return { meta: {} }; } const x = st().run(vals(sql, args)); return { meta: { changes: Number(x && x.changes) || 0 } }; } };
  return o;
};
const env = { DB: { prepare: prep } };
const addDays = (ymd, k) => { const x = new Date(`${ymd}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
const TODAY = '2026-12-09', Y = '2026-12-08';
const ACCTS = [
  { act_id: 'brand_northlake_golf', name: 'Northlake Golf', tz: 'America/Chicago', tw_shop: 'northlake.example', target_cpa: 30, target_roas: 2.5 },
  { act_id: 'brand_copper_kettle', name: 'Copper Kettle Pets', tz: 'America/Chicago', tw_shop: null, target_cpa: 50, target_roas: 2.5 },
  { act_id: 'brand_no_meta', name: 'No Meta Co', tz: 'America/Chicago' },
];
function fresh() {
  db = new DatabaseSync(':memory:'); _resetCheckin();
  db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  db.exec(`CREATE TABLE tw_daily (act_id TEXT, date TEXT, metric TEXT, value REAL, PRIMARY KEY (act_id, date, metric))`);
  db.exec(`CREATE TABLE connections (brand_id TEXT, kind TEXT, external_id TEXT)`);
  db.exec(`CREATE TABLE daily_insights (act_id TEXT, date TEXT, spend REAL, impressions INTEGER, reach INTEGER, clicks INTEGER, link_clicks INTEGER, purchases REAL, revenue REAL)`);
  db.exec(`CREATE TABLE tw_ad_attr (act_id TEXT, date TEXT, ad_id TEXT, model TEXT, revenue REAL, orders REAL, platform TEXT)`);
  db.exec(`CREATE TABLE ad_daily (act_id TEXT, ad_id TEXT, date TEXT, spend REAL, impressions INTEGER DEFAULT 0, reach INTEGER DEFAULT 0, link_clicks INTEGER DEFAULT 0, video_3s INTEGER DEFAULT 0, video_thruplay INTEGER DEFAULT 0, add_to_cart REAL DEFAULT 0, initiate_checkout REAL DEFAULT 0, purchases REAL DEFAULT 0, revenue REAL DEFAULT 0)`);
  db.exec(`CREATE TABLE ads (act_id TEXT, ad_id TEXT, name TEXT, adset_id TEXT, campaign_id TEXT, status TEXT, first_spend_date TEXT, media_type TEXT)`);
  db.exec(`CREATE TABLE meta_campaigns (act_id TEXT, campaign_id TEXT PRIMARY KEY, name TEXT, objective TEXT, status TEXT, daily_budget REAL)`);
  db.exec(`CREATE TABLE meta_adsets (act_id TEXT, adset_id TEXT PRIMARY KEY, campaign_id TEXT, name TEXT, status TEXT, daily_budget REAL)`);
  db.exec(`INSERT INTO connections VALUES ('brand_northlake_golf', 'meta', 'act_100'), ('brand_copper_kettle', 'meta', 'act_200')`);
  for (let i = 0; i <= 20; i++) {
    const dt = addDays(TODAY, -i);
    for (const [m, v] of [['netSales', 3000], ['totalNetTaxes', 0], ['totalOrders', 30], ['newCustomersOrders', 21], ['blendedAds', 1000]]) db.prepare(`INSERT INTO tw_daily VALUES ('brand_northlake_golf', ?, ?, ?)`).run(dt, m, v);
    db.prepare(`INSERT INTO daily_insights VALUES ('act_100', ?, 800, 80000, 40000, 1800, 1600, 40, 3200)`).run(dt);
    db.prepare(`INSERT INTO daily_insights VALUES ('act_200', ?, 170, 3000, 2000, 20, 0, 2, 120)`).run(dt);
    /* the CBO winner: $300 a day, 12 sales a day ($25); the ABO test: $60 a day, 1 sale every other day */
    /* A1: CTR 2% and frequency 1.5 until the last 3 days, then 1.2% at frequency 2.4 (tired) */
    const late = i >= 1 && i <= 3;
    db.prepare(`INSERT INTO ad_daily (act_id, ad_id, date, spend, impressions, reach, link_clicks, video_3s, video_thruplay, add_to_cart, initiate_checkout, purchases, revenue) VALUES ('act_100', 'A1', ?, ?, 30000, ?, ?, 9000, 3000, 40, 20, 14, 1400)`).run(dt, dt === TODAY ? 90 : 300, late ? 12500 : 20000, late ? 360 : 600);
    db.prepare(`INSERT INTO ad_daily (act_id, ad_id, date, spend, impressions, reach, link_clicks) VALUES ('act_100', 'T1', ?, ?, 4000, 3000, 40)`).run(dt, dt === TODAY ? 50 : 60);
    if (i === 1 || i === 2) db.prepare(`INSERT INTO ad_daily (act_id, ad_id, date, spend, impressions, reach, link_clicks) VALUES ('act_100', 'N1', ?, 20, 2000, 1800, 30)`).run(dt);
    if (dt !== TODAY) {
      db.prepare(`INSERT INTO tw_ad_attr VALUES ('brand_northlake_golf', ?, 'A1', 'lastPlatformClick', 1200, 12, 'facebook-ads')`).run(dt);
      db.prepare(`INSERT INTO tw_ad_attr VALUES ('brand_northlake_golf', ?, 'A1', 'fullFirstClick', 1300, 13, 'facebook-ads')`).run(dt);
      if (i % 2 === 0) db.prepare(`INSERT INTO tw_ad_attr VALUES ('brand_northlake_golf', ?, 'T1', 'lastPlatformClick', 50, 1, 'facebook-ads')`).run(dt);
    }
  }
  db.exec(`INSERT INTO ads (act_id, ad_id, name, adset_id, campaign_id, status, first_spend_date) VALUES ('act_100', 'A1', '412 B | Putter video', 'S1', 'C1', 'ACTIVE', NULL), ('act_100', 'T1', 'Test still', 'S2', 'C2', 'ACTIVE', NULL), ('act_100', 'N1', '415 A | New still', 'S1', 'C1', 'ACTIVE', NULL)`);
  db.exec(`INSERT INTO meta_campaigns VALUES ('act_100', 'C1', 'Holiday | CBO', 'OUTCOME_SALES', 'ACTIVE', 300),
    ('act_100', 'C2', 'Testing | ABO', 'OUTCOME_SALES', 'ACTIVE', NULL), ('act_100', 'C3', 'Giveaway', 'OUTCOME_LEADS', 'ACTIVE', 200), ('act_100', 'C4', 'Old', 'OUTCOME_SALES', 'PAUSED', 500)`);
  db.exec(`INSERT INTO meta_adsets VALUES ('act_100', 'S1', 'C1', 'Holiday | Everyone', 'ACTIVE', NULL), ('act_100', 'S2', 'C2', 'Test 412', 'ACTIVE', 60)`);
}
const twCalls = [];
const deps = (over = {}) => ({
  centralDate: () => TODAY, centralHour: () => 8, addDays, now: () => Date.parse('2026-12-09T14:00:00Z'),
  listAccounts: async () => ACCTS,
  spendFor: (piv, date, metaApi) => ({ spend: piv.blendedAds?.[date] ?? metaApi }),
  readShop: async () => ({ rows: {}, modes: {}, tz: {} }), storeSwitchMany: async () => ({}),
  twWindow: async (env, a, from, to) => { twCalls.push([a.act_id, from, to]); return from >= '2026-12-02' ? { pixelVisitSessions: 20000, pixelUniqueSessionsAtc: 400, pixelPurchases: 120 } : { pixelVisitSessions: 20000, pixelUniqueSessionsAtc: 1000, pixelPurchases: 300 }; },
  ...over,
});
const json = (o, status = 200) => ({ status, body: o });
const call = async (method, path, body, { owner = true, d = deps() } = {}) => {
  const url = new URL('https://x.example' + path);
  const req = { method, json: async () => body };
  return handleBuyingCheckin(req, env, url, url.pathname, owner, d, json, 'cole@example.com');
};

await ok('owner only: anyone else gets 403 and nothing is read', async () => {
  fresh();
  const r = await call('GET', '/api/buying-checkin', null, { owner: false });
  assert.equal(r.status, 403);
  assert.equal(await call('GET', '/api/other', null), null);
});

await ok('the chips: every brand with a Meta account, store MER over 7 days, budget moves open', async () => {
  fresh();
  const r = await call('GET', '/api/buying-checkin');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.brands.map(b => b.name), ['Northlake Golf', 'Copper Kettle Pets']);
  const nl = r.body.brands[0];
  assert.equal(nl.mer, 3);
  assert.equal(nl.floor, 2.5);
  assert.equal(nl.budget_open, 1, 'the CBO raise; the small ABO test is a fix-the-ads call, not a tiny cut');
  assert.equal(r.body.slot, '2026-12-09:am');
  assert.deepEqual(r.body.window, { from: '2026-12-02', to: '2026-12-08' });
});

await ok('one brand: hero, funnel with Triple Whale pixel steps, credit views, budget moves', async () => {
  fresh(); twCalls.length = 0;
  const r = await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=all');
  assert.equal(r.status, 200);
  const b = r.body;
  assert.equal(b.hero.mer, 3);
  assert.equal(b.hero.meta_spend, 5600);
  assert.equal(b.hero.sales, 7 * 12 + 3);     // A1 12 a day, T1 on 3 of the 7 days (Dec 3, 5, 7)
  assert.equal(b.hero.new_pct, 0.7);
  assert.equal(b.hero.goal_cpa, 30);
  const f = Object.fromEntries(b.funnel.cur.map(x => [x.key, x]));
  assert.equal(f.visits.value, 20000); assert.equal(f.atc.value, 400); assert.equal(f.atc.rate, 0.02);
  assert.equal(f.checkouts.value, null);
  assert.deepEqual(b.funnel.not_wired, ['checkouts']);
  assert.equal(b.funnel.weak.key, 'atc');
  assert.match(b.funnel.read, /add to cart/);
  assert.deepEqual(twCalls.map(x => x.slice(1)), [['2026-12-02', '2026-12-08'], ['2026-11-25', '2026-12-01']]);
  assert.equal(b.attr.last.orders, 87); assert.equal(b.attr.first.orders, 91); assert.equal(b.attr.meta.orders, 280);
  assert.match(b.attr.read, /Meta claims/);
  const ids = b.moves.map(m => m.id);
  assert.ok(ids.includes('budget:campaign:C1'));
  assert.ok(!ids.some(x => /C3|C4/.test(x)), 'no lead campaign, no paused campaign');
  const raise = b.moves.find(m => m.id === 'budget:campaign:C1');
  assert.equal(raise.kind, 'raise'); assert.equal(raise.from, 300); assert.equal(raise.to, 360); assert.equal(raise.spentToday, 90);
  /* the ABO test: $420 for 3 sales ($140 vs $30 goal) on a $60 budget. A 20% cut is $12: too small to matter, so it
     is one "needs new ads" call on the campaign, never a tiny cut */
  assert.ok(!ids.includes('budget:adset:S2'));
  const test = b.moves.find(m => m.id === 'budget:campaign:C2');
  assert.equal(test.kind, 'hold'); assert.equal(test.yes, false); assert.match(test.why, /needs new ads/); assert.equal(test.type, 'ABO');
  assert.equal(b.moves[0].kind, 'raise', 'raises first');
  /* the calls themselves: one per campaign, each with the exact Meta writes its Yes makes */
  assert.deepEqual(b.calls.map(c => c.kind), ['raise', 'fix']);
  assert.deepEqual(b.calls[0].writes.map(w => [w.kind, w.level, w.object, w.from, w.to]), [['budget', 'campaign', 'C1', 300, 360]]);
  assert.equal(b.calls[0].yes, true); assert.equal(b.calls[1].yes, false); assert.deepEqual(b.calls[1].writes, []);
  assert.equal(b.hero.goal.measure, 'cpa'); assert.equal(b.mer.under, false);
  assert.ok(!DASH.test(JSON.stringify(b)));
});

await ok('a brand with no Triple Whale says what is missing and still shows Meta', async () => {
  fresh();
  const r = await call('GET', '/api/buying-checkin?act=brand_copper_kettle&part=why');
  const b = r.body;
  assert.equal(b.part, 'why');
  assert.equal(b.hero.sales, null);
  assert.equal(b.hero.cpa, null);
  assert.ok(b.hero.meta_spend > 0);
  const f = Object.fromEntries(b.funnel.cur.map(x => [x.key, x]));
  assert.equal(f.visits.value, null); assert.ok(f.cpm.value > 0);
  assert.ok(b.missing.some(m => /Triple Whale is not connected/.test(m)));
  assert.match(b.attr.read, /Only Meta's own count/);
});

/* A brand with no Triple Whale reads its ad sales from the Locus pixel's own rows (lc: models in tw_ad_attr) once the
   order join has 14 days behind it. Copper Kettle: one campaign, one ad, $170 a day, 4 sales a day ($42.50, goal $50). */
function withLocusRows(firstJoinDay) {
  fresh();
  db.exec(`CREATE TABLE lc_order (shop TEXT, order_id TEXT, act_id TEXT, day TEXT, join_via TEXT)`);
  db.exec(`INSERT INTO meta_campaigns VALUES ('act_200', 'K1', 'Evergreen | CBO', 'OUTCOME_SALES', 'ACTIVE', 170)`);
  db.exec(`INSERT INTO meta_adsets VALUES ('act_200', 'KS1', 'K1', 'Everyone', 'ACTIVE', NULL)`);
  db.exec(`INSERT INTO ads (act_id, ad_id, name, adset_id, campaign_id, status, first_spend_date) VALUES ('act_200', 'K_A1', '112 - 8 | Still', 'KS1', 'K1', 'ACTIVE', NULL)`);
  for (let i = 0; i <= 20; i++) {
    const dt = addDays(TODAY, -i);
    db.prepare(`INSERT INTO ad_daily (act_id, ad_id, date, spend, impressions, reach, link_clicks) VALUES ('act_200', 'K_A1', ?, 170, 3000, 2000, 20)`).run(dt);
    if (dt === TODAY || dt < firstJoinDay) continue;
    db.prepare(`INSERT INTO lc_order VALUES ('ck.example', ?, 'brand_copper_kettle', ?, 'shopify_journey')`).run(`o${i}`, dt);
    db.prepare(`INSERT INTO tw_ad_attr VALUES ('brand_copper_kettle', ?, 'K_A1', 'lc:lastPlatformClick', 240, 4, 'facebook-ads')`).run(dt);
    db.prepare(`INSERT INTO tw_ad_attr VALUES ('brand_copper_kettle', ?, 'K_A1', 'lc:fullFirstClick', 180, 3, 'facebook-ads')`).run(dt);
  }
}
await ok('no Triple Whale: ad sales come from the Locus pixel rows, so the brand gets real calls', async () => {
  withLocusRows(addDays(TODAY, -20));
  const b = (await call('GET', '/api/buying-checkin?act=brand_copper_kettle&part=all')).body;
  assert.equal(b.hero.sales, 28, '7 days x 4 Locus pixel sales');
  assert.equal(b.hero.cpa, 170 * 7 / 28);
  assert.equal(b.attr.source, 'Locus pixel'); assert.equal(b.attr.last.orders, 28); assert.equal(b.attr.first.orders, 21);
  assert.ok(!/Triple Whale/.test(b.attr.read), b.attr.read);
  assert.ok(b.missing.some(m => /Ad sales are read by the Locus pixel/.test(m)));
  assert.ok(b.calls.length > 0);
  assert.ok(!b.calls.some(c => c.nodata), 'no "No data" call');
  const chip = (await call('GET', '/api/buying-checkin')).body.brands.find(x => x.act_id === 'brand_copper_kettle');
  assert.equal(chip.nodata, 0); assert.equal(chip.sales_source, 'Locus pixel');
  const day = (await call('GET', '/api/buying-checkin?act=brand_copper_kettle&part=day')).body;
  assert.equal(day.sales_source, 'Locus pixel');
  assert.ok(day.missing.some(m => /come from the Locus pixel/.test(m)));
  assert.ok(!day.missing.some(m => /has not sent/.test(m)), 'no Triple Whale sync warning on a Locus pixel brand');
  const camp = (await call('GET', '/api/buying-checkin?act=brand_copper_kettle&part=camp&id=K1')).body;
  assert.ok(camp.notes[0].startsWith('Sales are Locus pixel last click'));
  assert.ok(!DASH.test(JSON.stringify([b, day, camp])));
  /* Triple Whale brands are untouched by the Locus rows */
  const nl = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=all')).body;
  assert.equal(nl.hero.sales, 87); assert.equal(nl.attr.source, 'Triple Whale');
});
await ok('no Triple Whale and under 14 days of Locus pixel reads: still no call, and it says since when', async () => {
  withLocusRows(addDays(TODAY, -5));
  const b = (await call('GET', '/api/buying-checkin?act=brand_copper_kettle')).body;
  const nd = b.calls.filter(c => c.nodata);
  assert.equal(nd.length, 1);
  assert.match(nd[0].why, /only read this brand's sales since 2026-12-04 \(5 of the 14 days/);
});
await ok('the per-brand switch attrSource = locus moves a Triple Whale brand onto the Locus pixel rows', async () => {
  fresh();
  db.exec(`CREATE TABLE lc_order (shop TEXT, order_id TEXT, act_id TEXT, day TEXT, join_via TEXT)`);
  db.exec(`INSERT INTO lc_order VALUES ('nl.example', 'o1', 'brand_northlake_golf', '2026-11-01', 'pixel'), ('nl.example', 'o0', 'brand_northlake_golf', '2026-10-01', 'none')`);
  db.exec(`INSERT INTO settings VALUES ('attrSource:brand_northlake_golf', 'locus')`);
  for (let i = 1; i <= 7; i++) db.prepare(`INSERT INTO tw_ad_attr VALUES ('brand_northlake_golf', ?, 'A1', 'lc:lastPlatformClick', 1000, 10, 'facebook-ads')`).run(addDays(TODAY, -i));
  const b = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=why')).body;
  assert.equal(b.hero.sales, 70); assert.equal(b.attr.source, 'Locus pixel');
  assert.equal(attrOf({ tw_shop: 'x' }, 'tw', '2026-11-01'), TW_ATTR);
  assert.equal(attrOf({ tw_shop: null }, undefined, '2026-11-01T00:00').from, '2026-11-01');
  const G = { cpaLine: 30 }, sets = [{ sets: [{ d7: { spend: 900, sales: 0 } }] }];
  assert.match(blindOf({ tw_shop: null, attr: attrOf({}, '', null) }, sets, G, TODAY), /Triple Whale is not connected for this brand, and the Locus pixel has not matched/);
  assert.match(blindOf({ tw_shop: 'x', attr: attrOf({}, 'locus', '2026-10-01') }, sets, G, TODAY), /^The Locus pixel credits no sales to Meta in 7 days on \$900/);
  assert.match(blindOf({ tw_shop: 'x' }, sets, G, TODAY), /^Triple Whale credits no sales/);
  assert.equal(blindOf({ tw_shop: null, attr: attrOf({}, '', '2026-10-01') }, [{ sets: [{ d7: { spend: 900, sales: 9 } }] }], G, TODAY), null);
});

await ok('speed: the calls half never reads Triple Whale live, the why half does, and both reuse what the chips read', async () => {
  fresh(); twCalls.length = 0;
  const qs = []; const orig = env.DB.prepare; env.DB.prepare = sql => { qs.push(sql); return orig(sql); };
  try {
    await call('GET', '/api/buying-checkin');
    const chipQs = qs.length; assert.ok(chipQs > 0);
    qs.length = 0;
    const c = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf')).body;
    assert.equal(c.part, 'calls');
    assert.deepEqual(twCalls, [], 'no live Triple Whale read for the calls');
    assert.equal(c.hero.mer, 3); assert.equal(c.hero.goal_cpa, 30); assert.equal(c.hero.goal_roas, 2.5);
    assert.ok(c.moves.some(m => m.id === 'budget:campaign:C1'));
    assert.equal(c.funnel, undefined, 'the funnel waits for the why half');
    assert.ok(!qs.some(x => /meta_campaigns|ad_daily|tw_daily/.test(x)), 'the store read and budgets come from the chips: ' + qs.join(' | '));
    const w = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=why')).body;
    assert.equal(w.part, 'why'); assert.equal(w.funnel.weak.key, 'atc'); assert.equal(w.hero.mer, 3);
    assert.equal(twCalls.length, 2);
    await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=why');
    assert.equal(twCalls.length, 2, 'kept: a second open does not read Triple Whale again');
  } finally { env.DB.prepare = orig; }
});

await ok('a brand off the page is a 404', async () => {
  fresh();
  assert.equal((await call('GET', '/api/buying-checkin?act=brand_no_meta')).status, 404);
  assert.equal((await call('GET', '/api/buying-checkin?act=brand_no_meta&part=why')).status, 404);
});

await ok('decide records yes and no per brand per check-in, and clear takes it back', async () => {
  fresh();
  let r = await call('POST', '/api/buying-checkin/decide', { act: 'brand_northlake_golf', slot: '2026-12-09:am', move_id: 'budget:campaign:C1', kind: 'raise', decision: 'yes', write_id: 'mw_abc123' });
  assert.equal(r.status, 200); assert.equal(r.body.decision.write_id, 'mw_abc123');
  r = await call('POST', '/api/buying-checkin/decide', { act: 'brand_northlake_golf', slot: '2026-12-09:am', move_id: 'call:bl_1', kind: 'off', decision: 'no', note: 'Let it run to Friday' });
  const b = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf')).body;
  assert.equal(b.decisions['budget:campaign:C1'].decision, 'yes');
  assert.equal(b.decisions['call:bl_1'].note, 'Let it run to Friday');
  assert.equal(b.decisions['call:bl_1'].by, 'cole@example.com');
  const chips = (await call('GET', '/api/buying-checkin')).body;
  assert.equal(chips.brands[0].decided, 2); assert.equal(chips.brands[0].decided_budget, 1);
  /* the afternoon still shows what was answered this morning (marked earlier), so one line is never tapped twice */
  const pm = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&slot=2026-12-09:pm')).body.decisions;
  assert.equal(pm['budget:campaign:C1'].earlier, true); assert.equal(pm['call:bl_1'].decision, 'no');
  /* a clear in the afternoon takes the morning answer back too */
  await call('POST', '/api/buying-checkin/decide', { act: 'brand_northlake_golf', slot: '2026-12-09:pm', move_id: 'call:bl_1', decision: 'clear' });
  assert.equal((await call('GET', '/api/buying-checkin?act=brand_northlake_golf')).body.decisions['call:bl_1'], undefined);
  await call('POST', '/api/buying-checkin/decide', { act: 'brand_northlake_golf', slot: '2026-12-09:am', move_id: 'budget:campaign:C1', decision: 'clear' });
  assert.equal((await call('GET', '/api/buying-checkin?act=brand_northlake_golf')).body.decisions['budget:campaign:C1'], undefined);
});

await ok('decide refuses a bad slot, decision, brand or write id', async () => {
  fresh();
  assert.equal((await call('POST', '/api/buying-checkin/decide', { act: 'brand_northlake_golf', slot: 'today', move_id: 'x', decision: 'yes' })).status, 400);
  assert.equal((await call('POST', '/api/buying-checkin/decide', { act: 'brand_northlake_golf', slot: '2026-12-09:am', move_id: 'x', decision: 'maybe' })).status, 400);
  assert.equal((await call('POST', '/api/buying-checkin/decide', { act: 'Bad Brand!', slot: '2026-12-09:am', move_id: 'x', decision: 'yes' })).status, 400);
  const r = await call('POST', '/api/buying-checkin/decide', { act: 'brand_northlake_golf', slot: '2026-12-09:am', move_id: 'x', decision: 'yes', write_id: 'drop table' });
  assert.equal(r.body.decision.write_id, null);
});

await ok('the four rule questions save yes or no, and only those four', async () => {
  fresh();
  assert.equal((await call('POST', '/api/buying-checkin/rule', { key: 'cbo_testing', answer: 'yes' })).status, 200);
  assert.equal((await call('POST', '/api/buying-checkin/rule', { key: 'mon_thu', answer: 'no' })).status, 200);
  assert.equal((await call('POST', '/api/buying-checkin/rule', { key: 'something_else', answer: 'yes' })).status, 400);
  const b = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf')).body;
  assert.equal(b.rules.cbo_testing.decision, 'yes'); assert.equal(b.rules.mon_thu.decision, 'no');
});

await ok('a failed Triple Whale read leaves the site steps null and says so, never 0', async () => {
  fresh();
  const b = await buildBrand(env, deps({ twWindow: async () => { throw new Error('Triple Whale: HTTP 500'); } }), 'brand_northlake_golf', { fresh: true });
  const f = Object.fromEntries(b.funnel.cur.map(x => [x.key, x]));
  assert.equal(f.visits.value, null); assert.equal(f.atc.value, null);
  assert.ok(b.errors.some(e => /Triple Whale funnel/.test(e)));
  assert.ok(b.missing.some(m => /did not send the site funnel/.test(m)));
});

/* ---------- the day read (morning: yesterday) and the now read (afternoon: today) ---------- */
{
  const { metricsOf, tiredOf, waitOf } = await import('./src/buyingcheckin.js');
  await ok('metricsOf: ratios null on a 0 base, hook and hold only on video', () => {
    const m = metricsOf({ spend: 100, impressions: 10000, reach: 5000, link_clicks: 150, video_3s: 0, video_thruplay: 0, add_to_cart: 4, initiate_checkout: 2, purchases: 3, revenue: 300, tw: 2, tw_rev: 250, tw1: 3, tw1_rev: 320 });
    assert.equal(m.cpa, 50); assert.equal(m.roas, 2.5); assert.equal(m.ctr, 0.015); assert.equal(m.cpm, 10); assert.equal(m.freq, 2);
    assert.equal(m.hook, null); assert.equal(m.hold, null); assert.equal(m.first, 3); assert.equal(m.meta_sales, 3); assert.equal(m.checkouts, 2);
    assert.equal(metricsOf({ spend: 0, impressions: 0, tw: 0 }), null);
    assert.equal(metricsOf({ spend: 50, impressions: 1000, tw: 0, tw_rev: 0 }).cpa, null);
  });
  await ok('tired = CTR down 20% AND frequency up, with $30+ spend in 3 days', () => {
    assert.ok(tiredOf({ spend: 90, ctr: 0.012, freq: 2.4 }, { spend: 700, ctr: 0.02, freq: 1.5 }));
    assert.equal(tiredOf({ spend: 90, ctr: 0.012, freq: 1.4 }, { spend: 700, ctr: 0.02, freq: 1.5 }), null, 'frequency not up');
    assert.equal(tiredOf({ spend: 90, ctr: 0.018, freq: 2.4 }, { spend: 700, ctr: 0.02, freq: 1.5 }), null, 'only 10% down');
    assert.equal(tiredOf({ spend: 20, ctr: 0.01, freq: 3 }, { spend: 700, ctr: 0.02, freq: 1.5 }), null, 'too little spend');
  });
  await ok('wait window: under 3 days, or under 2x goal with no sale', () => {
    assert.deepEqual(waitOf('2026-12-07', '2026-12-08', 40, 0, 30), { days: 2, left: 20 });
    assert.deepEqual(waitOf('2026-12-01', '2026-12-08', 40, 0, 30), { days: 8, left: 20 });
    assert.equal(waitOf('2026-12-01', '2026-12-08', 80, 0, 30), null, 'spent past 2x goal and 3 days: judged');
    assert.equal(waitOf('2026-12-01', '2026-12-08', 40, 2, 30), null, 'has sales and 3+ days');
  });
  await ok('part=day: yesterday is the headline per campaign, ad set and ad, with 3 and 7 days beside it', async () => {
    fresh();
    const r = await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=day');
    assert.equal(r.status, 200);
    const b = r.body;
    assert.equal(b.part, 'day'); assert.equal(b.day, '2026-12-08');
    assert.equal(b.ads.y.spend, 380); assert.equal(b.ads.y.sales, 12);
    assert.equal(b.ads.d7.sales, 87);
    assert.equal(b.store.y.mer, 3); assert.equal(b.store.d7.mer, 3);
    const c1 = b.campaigns.find(c => c.id === 'C1');
    assert.equal(c1.y.spend, 320); assert.equal(c1.y.sales, 12); assert.equal(c1.y.cpa, 26.67); assert.equal(c1.budget, 300);
    assert.equal(c1.sets[0].ads[0].id, 'A1');
    const a1 = c1.sets[0].ads[0];
    assert.ok(a1.video); assert.equal(a1.y.hook, 0.3); assert.equal(a1.y.first, 13); assert.equal(a1.y.meta_sales, 14); assert.equal(a1.y.atc, 40); assert.equal(a1.y.checkouts, 20);
    assert.ok(b.campaigns.every(c => c.id !== 'C3'), 'no lead campaign');
    assert.ok(b.creative.tired.some(x => x.id === 'A1'), 'A1 is tired');
    assert.ok(b.creative.waiting.some(x => x.id === 'N1'), 'N1 is new');
    assert.equal(b.creative.carriers[0].id, 'A1');
    assert.equal(b.creative.concepts[0].test, '412');
    assert.ok(b.creative.winners.some(x => x.id === 'A1'), 'A1 at $25 a sale is a winner');
    assert.ok(!DASH.test(JSON.stringify(b)));
  });
  await ok('budget moves carry yesterday too', async () => {
    fresh();
    const b = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf')).body;
    const raise = b.moves.find(m => m.id === 'budget:campaign:C1');
    assert.equal(raise.spendY, 320); assert.equal(raise.salesY, 12);
  });
  await ok('part=now: today against normal by this hour, budgets spent today, broken things flagged', async () => {
    fresh();
    const d = deps({ centralHour: () => 15, brandNow: async () => ({ today_so_far: { revenue: 900, orders: 9, spend: 500, mer: 1.8 }, normal_by_now: { revenue: 2000, orders: 20, spend: 600, mer: 3 }, normal_day: { revenue: 3000 }, vs: { revenue: 0.45 }, share_of_day: 0.66, curve: 'x', signs: [{ level: 'high', metric: 'revenue', text: 'Revenue is at 45% of a normal day by this hour.' }], notes: [] }) });
    const r = await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=now', null, { d });
    const b = r.body;
    assert.equal(b.part, 'now'); assert.equal(b.now.vs.revenue, 0.45);
    assert.equal(b.signs[0].level, 'high');
    const c1 = b.budgets.find(x => x.id === 'budget:campaign:C1');
    assert.equal(c1.spend, 90); assert.equal(c1.budget, 300);
    const s2 = b.budgets.find(x => x.id === 'budget:adset:S2');
    assert.equal(s2.spend, 50);
    assert.ok(!DASH.test(JSON.stringify(b)));
  });
  await ok('part=now reads today per ad set live from Meta when it can, so a budget never reads as no spend', async () => {
    fresh();
    const asked = [];
    const metaAll = async (env, path, params) => { asked.push(path + ' ' + params.date_preset); return [{ campaign_id: 'C1', adset_id: 'S1', spend: '140.5', impressions: '7000', inline_link_clicks: '70', actions: [{ action_type: 'omni_add_to_cart', value: '9' }] }]; };
    const d = deps({ centralHour: () => 15, metaAll, brandNow: async () => ({ today_so_far: {}, normal_by_now: {}, vs: {}, signs: [], notes: [] }) });
    const b = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=now', null, { d })).body;
    assert.ok(asked.length && asked.every(x => /insights today$/.test(x)));
    const c1 = b.budgets.find(x => x.id === 'budget:campaign:C1');
    assert.equal(c1.spend, 140.5); assert.equal(c1.atc, 9); assert.equal(c1.ctr, 0.01);
    const s2 = b.budgets.find(x => x.id === 'budget:adset:S2');
    if (s2) assert.equal(s2.spend, 0);
    /* a Meta failure falls back to ad_daily and says so */
    fresh();
    const d2 = deps({ centralHour: () => 15, metaAll: async () => { throw new Error('rate limited'); }, brandNow: async () => ({ today_so_far: {}, normal_by_now: {}, vs: {}, signs: [], notes: [] }) });
    const b2 = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=now', null, { d: d2 })).body;
    assert.equal(b2.budgets.find(x => x.id === 'budget:campaign:C1').spend, 90);
    assert.ok(b2.errors.some(e => /rate limited/.test(e)));
  });
}

console.log(`\n${n} passed${process.exitCode ? ', some FAILED' : ''}`);

await ok('the buyer list reads the same engine: its rows on a judged campaign or ad set leave, on the same goal', async () => {
  fresh(); _resetCheckin();
  const { callsCore } = await import('./src/buyingcheckin.js');
  const { reconcileRows } = await import('./src/buyingcalls.js');
  const eng = await callsCore(env, deps(), 'brand_northlake_golf');
  assert.equal(eng.goal.says, 'Goal $30 a sale on Meta');
  assert.deepEqual(eng.covered.campaigns.sort(), ['C1', 'C2']); assert.deepEqual(eng.covered.adsets.sort(), ['S1', 'S2']);
  const rows = [{ key: 'a', kind: 'cut', level: 'adset', object: 'S2', adset_id: 'S2', campaign_id: 'C2', action: 'Pause this ad set', name: 'Test 412' },
    { key: 'b', kind: 'trim', level: 'ad', object: 'T1', ad_id: 'T1', adset_id: 'S2', campaign_id: 'C2', action: 'Pause this ad', name: 'Test still' }];
  const r = reconcileRows(rows, eng);
  assert.deepEqual(r.rows.map(x => x.key), ['b']); assert.deepEqual(r.dropped.map(x => x.key), ['a']);
  assert.equal(await callsCore(env, deps(), 'brand_not_here'), null);
});

/* standing answers are defaults until Brand settings saves the brand's own; hands off is the brand's own switch */
{
  const { BRAND_HOLDS, settingsDoc, HANDS_OFF_TEXT } = await import('./src/buyingcheckin.js');
  assert.ok(BRAND_HOLDS.brand_vetripaws.noCut, 'VetriPaws keeps its standing no-cut answer');
  assert.equal(BRAND_HOLDS.brand_ice_and_gold, undefined, 'Ice & Gold read only comes from the hands off switch, not code');
  const vp = { act_id: 'brand_vetripaws', goals: {} };
  assert.ok(settingsDoc(vp, null, '2026-12-14').no_cuts, 'unsaved: the standing answer');
  assert.equal(settingsDoc(vp, { no_cuts: '' }, '2026-12-14').no_cuts, '', 'a saved blank turns cuts back on');
  assert.equal(settingsDoc({ act_id: 'brand_ice_and_gold', goals: {} }, null, '2026-12-14').hands_off, HANDS_OFF_TEXT, 'I&G is hands off by the brand default');
  assert.equal(settingsDoc({ act_id: 'brand_ice_and_gold', goals: { hands_off: false } }, null, '2026-12-14').hands_off, undefined, 'switched back on in Brand settings');
  assert.equal(settingsDoc({ act_id: 'brand_x', goals: {} }, { hands_off: 'old text' }, '2026-12-14').hands_off, undefined, 'a rules doc cannot make a brand hands off');
  assert.deepEqual(settingsDoc({ act_id: 'brand_x', goals: {} }, { drop_campaigns: [{ id: '9', from: '2026-12-01' }, { id: '8', from: '2026-09-01' }] }, '2026-12-14').drop_campaigns, ['9'], 'saved drops end after DROP_DAYS');
  assert.deepEqual(settingsDoc({ act_id: 'brand_grunk_dolfer', goals: {} }, null, '2026-12-14').drop_campaigns, ['120251274010350115'], 'Grunk Mystery Box default');
  console.log('ok  brand holds: defaults until saved, hands off from the brand switch, saved drops dated');
}

/* since a change, and pace (Cole 2026-12-10: no waiting rule, the facts instead) */
{
  const { sinceOf, paceOf } = await import('./src/buyingcheckin.js');
  const sets = [{ id: 'S1', days: { '2026-12-11': { spend: 500, sales: 10 }, '2026-12-12': { spend: 780, sales: 22 }, '2026-12-13': { spend: 800, sales: 20 }, '2026-12-14': { spend: 100, sales: 1 } } }];
  const ch = { at: '2026-12-11T19:07:00Z', from: 650, to: 780 };
  const s = sinceOf(sets, ch, { today: '2026-12-14', cpaLine: 47 });
  assert.equal(s.days, 2); assert.equal(s.spend, 1680); assert.equal(s.sales, 43); assert.equal(s.cpa, 39); assert.equal(s.thin, false);
  assert.match(s.text, /^Since Dec 11: \$1,680 spent, 43 sales, CPA \$39\.$/);
  const t = sinceOf(sets, { at: '2026-12-14T15:00:00Z' }, { today: '2026-12-14', cpaLine: 47 });
  assert.equal(t.text, 'Changed today: no full day to read yet.');
  /* changed at 9am Central: that day ran on the new setting and counts (Cole 12-15, the Bonk "$0 since Dec 14" read) */
  const y = sinceOf(sets, { at: '2026-12-13T15:00:00Z' }, { today: '2026-12-14', cpaLine: 47 });
  assert.equal(y.days, 1); assert.equal(y.spend, 900); assert.equal(y.sales, 21);
  assert.equal(y.text, 'Since Dec 13 (changed that morning): $900 spent, 21 sales, CPA $43.');
  /* changed at 3pm Central: only the days after count */
  const pm = sinceOf(sets, { at: '2026-12-13T21:00:00Z' }, { today: '2026-12-14', cpaLine: 47 });
  assert.equal(pm.days, 0); assert.match(pm.text, /today so far\)\. Thin read\.$/);
  assert.equal(sinceOf(sets, null, { today: '2026-12-14' }), null);
  const p = paceOf(4000, 2400, { at: '2026-12-11T15:00:00Z', from: 3000, to: 4000 }, { today: '2026-12-14' });
  assert.equal(p.text, 'Budget $4,000, spent $2,400 yesterday: the raise has not kicked in yet.');
  assert.equal(paceOf(4000, 3900, null, { today: '2026-12-14' }).text, null, 'on pace says nothing');
  assert.match(paceOf(100, 40, null, { today: '2026-12-14' }).text, /^Spent \$40 of its \$100 budget yesterday\.$/);
  console.log('ok  since a change and pace: full days after the change, thin reads said, a raise that has not kicked in');
}

/* the follow-up (2026-12-11): the Mystery Box drop seed, and budgets that already moved today */
{
  const { BRAND_HOLDS, seedDrops, movedToday } = await import('./src/buyingcheckin.js');
  const g = BRAND_HOLDS.brand_grunk_dolfer;
  assert.deepEqual(seedDrops(g, '2026-12-11'), ['120251274010350115'], 'Grunk Mystery Box is a protected drop today');
  assert.deepEqual(seedDrops(g, '2027-01-22'), ['120251274010350115'], 'day 45 still counts');
  assert.deepEqual(seedDrops(g, '2027-01-23'), [], 'the protection ends 45 days after the offer went live');
  assert.deepEqual(seedDrops({}, '2026-12-11'), []);
  const ch = [
    { at: '2026-12-11T16:27:12Z', what: 'budget', level: 'campaign', object_id: 'C1', from: 3906, to: 4700 },
    { at: '2026-12-11T13:00:00Z', what: 'budget', level: 'campaign', object_id: 'C1', from: 3500, to: 3906 },
    { at: '2026-12-11T16:20:28Z', what: 'budget', level: 'adset', object_id: 'S2', from: 94, to: 115 },
    { at: '2026-12-11T15:00:00Z', what: 'status', level: 'adset', object_id: 'S3', from: null, to: null },
    { at: '2026-12-11T04:30:00Z', what: 'budget', level: 'adset', object_id: 'S4', from: 50, to: 60 },   // 10:30pm Central on Dec 10
    { at: '2026-12-11T15:00:00Z', what: 'budget', level: 'adset', object_id: 'S5', from: null, to: null },
  ];
  const m = movedToday(ch, '2026-12-11');
  assert.deepEqual(Object.keys(m).sort(), ['adset:S2', 'campaign:C1']);
  assert.deepEqual([m['campaign:C1'].from, m['campaign:C1'].to], [3906, 4700], 'the newest move of the day is the one named');
  assert.deepEqual(movedToday(null, '2026-12-11'), {});
  console.log('ok  follow-up: Mystery Box drop seed ends on its own, budgets moved today are read from the Change Log');
}

/* ---------- step 2 (2026-12-11): the account list, one campaign, what changed, the score, channels ---------- */
let m = 0;
async function ok2(name, fn) { try { await fn(); m++; console.log('PASS ', name); } catch (e) { process.exitCode = 1; console.error('FAIL', name, '\n ', e.stack || e.message); } }
const changeTables = () => {
  db.exec(`CREATE TABLE activities (id TEXT, act_id TEXT, event_time TEXT, event_type TEXT, translated TEXT, actor TEXT, object_type TEXT, object_id TEXT, object_name TEXT,
    extra_json TEXT, category TEXT, summary TEXT, reason TEXT, note TEXT, confirmed INTEGER, manual INTEGER, created_at TEXT, client_why TEXT)`);
  db.exec(`CREATE TABLE p_meta_write (id TEXT, act TEXT, brand TEXT, level TEXT, object TEXT, name TEXT, action TEXT, field TEXT, before TEXT, after TEXT, summary TEXT, by TEXT, at TEXT, undone INTEGER)`);
  const a = db.prepare(`INSERT INTO activities (id, act_id, event_time, event_type, actor, object_type, object_id, object_name, category, summary, manual) VALUES (?,?,?,?,?,?,?,?,?,?,?)`);
  a.run('x1', 'act_100', '2026-12-08T15:00:00Z', 'locus_write', 'cole@example.com in Locus', 'CAMPAIGN', 'C1', 'Holiday | CBO', 'budget', 'Budget: $250/day → $300/day', 1);
  a.run('x2', 'act_100', '2026-12-08T15:05:00Z', 'update_campaign_budget', 'Mobius Tools', 'CAMPAIGN', 'C1', 'Holiday | CBO', 'budget', 'Budget: $250/day → $300/day', 0);
  a.run('x3', 'act_100', '2026-12-08T18:00:00Z', 'update_ad_set_budget', 'Justin Smith', 'ADSET', 'S2', 'Test 412', 'budget', 'Budget: $40/day → $60/day', 0);
  a.run('x4', 'act_100', '2026-12-08T20:00:00Z', 'update_ad_set_budget', 'Justin Smith', 'ADSET', 'S2', 'Test 412', 'budget', 'Budget: $60/day → $50/day', 0);
  a.run('x5', 'act_100', '2026-12-09T09:00:00Z', 'update_ad_set_budget', 'Justin Smith', 'ADSET', 'S2', 'Test 412', 'budget', 'Budget: $50/day → $60/day', 0);
  a.run('x6', 'act_100', '2026-12-07T12:00:00Z', 'create_ad', 'Justin Smith', 'AD', 'N1', '415 A | New still', 'new_creative', 'New ad', 0);
};
const d11 = () => deps({ now: () => Date.parse('2026-12-09T14:00:00Z') });

await ok2('calls carry store, goal and the account list: pill, line, adds, who changed it', async () => {
  fresh(); changeTables();
  const b = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf', null, { d: d11() })).body;
  assert.equal(b.store.label, 'Store MER'); assert.deepEqual(b.store.channels, ['Online store']);
  assert.equal(b.store.y.mer, 3); assert.equal(b.store.y.spend, 1000); assert.equal(b.store.y.orders, 30); assert.equal(b.store.online, null);
  assert.equal(b.goal.measure, 'cpa'); assert.equal(b.goal.cpa_line, 30);
  const A = b.account;
  assert.equal(A.total, 2); assert.equal(A.campaigns[0].id, 'C1');
  const c1 = A.campaigns.find(c => c.id === 'C1'), c2 = A.campaigns.find(c => c.id === 'C2');
  assert.deepEqual(c1.pill, { tone: 'good', text: 'Raise' }); assert.equal(c1.need, true);
  assert.equal(c1.meta_act, 'act_act_100'.replace('act_act_', 'act_')); assert.equal(c1.type, 'CBO'); assert.equal(c1.budget, 300);
  assert.equal(c1.is_new, false); assert.ok(c1.age_days >= 14);
  assert.match(c1.meta, /^CBO, 1 ad set, \d+ days old$/);
  assert.equal(c1.changed.who, 'Cole'); assert.equal(c1.changed.via, 'Locus'); assert.equal(c1.changes_2d, 1, "Meta's echo of a Locus write is dropped");
  assert.deepEqual(c2.pill, { tone: 'look', text: 'Fix the ads' }); assert.equal(c2.budget, 60);
  assert.equal(c2.changed.who, 'Justin'); assert.equal(c2.changed.via, 'Ads Manager'); assert.equal(c2.changes_2d, 3);
  assert.equal(A.adds, 60); assert.match(A.line, /^Raise Holiday/); assert.ok(!DASH.test(JSON.stringify(b)));
  assert.equal(c1.sets[0].pill.text, 'Raise');
});

await ok2('part=camp: life days, steps with a status word, the ads holding the spend with first, last and Meta counts', async () => {
  fresh(); changeTables();
  const b = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=camp&id=C1', null, { d: d11() })).body;
  assert.equal(b.part, 'camp'); assert.equal(b.type, 'CBO'); assert.equal(b.days.length, 20); assert.equal(b.days.at(-1).date, Y);
  assert.deepEqual(b.steps.map(s => s.key), ['spend', 'cpm', 'freq', 'ctr', 'atc', 'co', 'cvr', 'cpa']);
  const cpa = b.steps.find(s => s.key === 'cpa'); assert.equal(cpa.status.text, 'Under goal'); assert.equal(cpa.used, true);
  const ctr = b.steps.find(s => s.key === 'ctr'); assert.ok(ctr.y < ctr.all, 'yesterday CTR under its life'); assert.equal(ctr.status.text, 'Flat', '7 days only 12% under its life: not fading yet'); assert.equal(ctr.all_label, 'All 20 days');
  assert.equal(b.ads.top[0].id, 'A1'); assert.equal(b.ads.top[0].last, 168); assert.equal(b.ads.top[0].first, 182); assert.ok(b.ads.top[0].meta > 0);
  assert.equal(b.ads.top[0].flag.text, 'Most of the spend');
  assert.ok(b.ads.all.length >= 2); assert.ok(b.proof.length >= 1);
  assert.ok(b.marks.some(x => x.who === 'Cole' && x.via === 'Locus'));
  assert.equal((await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=camp&id=999', null, { d: d11() })).body.error, 'That campaign is not on this brand.');
});

await ok2('part=changes: biggest money first, who made each, the next day after it, 3 in 2 days flagged', async () => {
  fresh(); changeTables();
  const b = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=changes&days=3', null, { d: d11() })).body;
  assert.equal(b.part, 'changes');
  assert.equal(b.rows[0].object, 'Holiday | CBO'); assert.equal(b.rows[0].from, '$250'); assert.equal(b.rows[0].to, '$300'); assert.equal(b.rows[0].via, 'Locus');
  assert.equal(b.rows[0].after, null, 'changed yesterday: the next day is today, not finished yet');
  const s2 = b.rows.filter(r => r.object === 'Test 412');
  assert.ok(s2.length >= 1 && s2.every(r => r.flag && r.flag.text === '3 changes in 2 days'));
  assert.match(b.more || '', /1 ad launched/);
});

await ok2('part=score: a past Yes is worked, did not, too early or undone, and the line counts only what can be read', async () => {
  fresh(); changeTables();
  assert.equal((await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=score', null, { d: d11() })).body.line, 'No past calls to read yet.');
  await call('POST', '/api/buying-checkin/decide', { act: 'brand_northlake_golf', slot: '2026-11-30:am', move_id: 'w:budget:C1', kind: 'raise', decision: 'yes', write_id: 'mw_1' });
  await call('POST', '/api/buying-checkin/decide', { act: 'brand_northlake_golf', slot: '2026-12-08:am', move_id: 'w:budget:S2', kind: 'raise', decision: 'yes', write_id: 'mw_2' });
  db.exec(`UPDATE p_checkin_decision SET at = '2026-11-30T15:00:00Z' WHERE write_id = 'mw_1'`);
  db.exec(`UPDATE p_checkin_decision SET at = '2026-12-08T15:00:00Z' WHERE write_id = 'mw_2'`);
  const w = db.prepare(`INSERT INTO p_meta_write VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  w.run('mw_1', 'act_100', 'brand_northlake_golf', 'campaign', 'C1', 'Holiday | CBO', 'budget', 'daily_budget', '{"daily_budget":25000}', '{"daily_budget":30000}', '', 'cole', '2026-11-30T15:00:00Z', 0);
  w.run('mw_2', 'act_100', 'brand_northlake_golf', 'adset', 'S2', 'Test 412', 'budget', 'daily_budget', '{"daily_budget":5000}', '{"daily_budget":6000}', '', 'cole', '2026-12-08T15:00:00Z', 0);
  const b = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=score', null, { d: deps({ now: () => Date.parse('2026-12-09T15:00:00Z') }), fresh: true })).body;
  _resetCheckin();
  const r = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=score&fresh=1', null, { d: d11() })).body;
  const by = Object.fromEntries(r.items.map(x => [x.text.replace(/^\w+ \d+: /, ''), x.result]));
  assert.equal(by['raised Holiday | CBO $250 to $300'], 'worked');
  assert.equal(by['raised Test 412 $50 to $60'], 'too_early');
  assert.equal(r.line, 'Right on 1 of the last 1 that can be read.');
  db.exec(`UPDATE p_meta_write SET undone = 1 WHERE id = 'mw_1'`); _resetCheckin();
  const u = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=score', null, { d: d11() })).body;
  assert.ok(u.items.some(x => x.result === 'undone')); assert.equal(u.line, 'No past calls to read yet.');
  void b;
});

await ok2('part=channels: yesterday per paid channel with the source named, email only when it sold', async () => {
  fresh();
  db.prepare(`INSERT INTO tw_daily VALUES ('brand_northlake_golf', ?, 'ga_adCost', 120)`).run(Y);
  db.prepare(`INSERT INTO tw_daily VALUES ('brand_northlake_golf', ?, 'klaviyoPlacedOrderSales', 900)`).run(Y);
  db.prepare(`INSERT INTO tw_ad_attr VALUES ('brand_northlake_golf', ?, 'google:G1', 'lastPlatformClick', 300, 3, 'google')`).run(Y);
  const b = (await call('GET', '/api/buying-checkin?act=brand_northlake_golf&part=channels', null, { d: d11() })).body;
  const by = Object.fromEntries(b.channels.map(c => [c.key, c]));
  const cell = (c, l) => c.cells.find(x => x.label === l).value;
  assert.equal(cell(by.meta, 'Spend'), 800); assert.equal(cell(by.meta, 'Sales'), 12); assert.equal(by.meta.source, 'Triple Whale last click');
  assert.equal(cell(by.google, 'Spend'), 120); assert.equal(cell(by.google, 'Sales'), 3); assert.equal(cell(by.google, 'CPA'), 40);
  assert.equal(cell(by.email, 'Revenue'), 900); assert.equal(cell(by.email, 'Sales'), null);
  assert.ok(b.errors.some(e => /Email sales as a count/.test(e)));
  assert.ok(!by.tiktok);
});

await ok2('the pure helpers: pills, the account line, adds skip suggestions, the score rule', async () => {
  const { pillOf, accountLine, addsOf, scoreOf, adFlag, changeOf } = await import('./src/buyingcheckin.js');
  assert.equal(pillOf({ kind: 'restructure', writes: [] }).text, 'Your call');
  /* a budget that already moved today: the campaign and its ad sets say "Changed today", never a green Raise */
  {
    const { accountOf, BRAND_HOLDS, seedDrops } = await import('./src/buyingcheckin.js');
    const { goalFor, callsFor } = await import('./src/buyingcalls.js');
    assert.deepEqual(pillOf({ kind: 'none', moved: true, writes: [] }), { tone: 'quiet', text: 'Changed today' });
    const Wn = (spend, sales) => ({ spend, sales, revenue: sales * 90 });
    const good = { y: Wn(100, 4), d3: Wn(300, 12), d7: Wn(700, 28) }, bad = { y: Wn(300, 2), d3: Wn(900, 6), d7: Wn(2100, 14) };
    const G = goalFor({ target_cpa: 30, target_roas: 2.5 }, { drop_campaigns: seedDrops(BRAND_HOLDS.brand_grunk_dolfer, '2026-12-11') });
    const campaigns = [
      { id: 'C1', name: '[MD] CBO #2', status: 'ACTIVE', budget: 4700, first_day: '2026-06-01', sets: [{ id: 'A1', name: '321 | Still - Hats', status: 'ACTIVE', budget: null, ...good }] },
      { id: 'C2', name: 'DATOS Test', status: 'ACTIVE', budget: null, first_day: '2026-06-01', sets: [
        { id: 'S1', name: 'A', status: 'ACTIVE', budget: 150, ...good }, { id: 'S2', name: 'B', status: 'ACTIVE', budget: 115, ...good }, { id: 'S3', name: 'C', status: 'ACTIVE', budget: 56, ...good }] },
      { id: '120251274010350115', name: 'Mystery Box | 3 Polos $99 + 3 Hats $59.95', status: 'ACTIVE', budget: 105, first_day: '2026-11-13', sets: [{ id: 'M1', name: 'Mystery Box | Broad US', status: 'ACTIVE', budget: null, ...bad }] },
      { id: 'C4', name: 'Evergreen', status: 'ACTIVE', budget: 300, first_day: '2026-06-01', sets: [{ id: 'E1', name: 'Everyone', status: 'ACTIVE', budget: null, ...good }] },
    ];
    const moved = { 'campaign:C1': { from: 3906, to: 4700 }, 'adset:S1': { from: 94, to: 150 }, 'adset:S2': { from: 94, to: 115 } };
    const store = { y: { mer: 3 }, d3: { mer: 3 }, d7: { mer: 3 } };
    const engine = callsFor({ goal: G, store, today: '2026-12-11', half: 'am', campaigns, moved });
    const rows = accountOf({ goal: G, engine, moved, campaigns }, [], { now: Date.parse('2026-12-11T17:00:00Z'), today: '2026-12-11' }).campaigns;
    const by = id => rows.find(r => r.id === id);
    assert.equal(by('C1').pill.text, 'Changed today'); assert.equal(by('C1').sets[0].pill.text, 'Changed today', 'the CBO ad set follows its campaign');
    /* ABO: the two that moved say so; the one that did not still raises, and the call is that one raise */
    assert.deepEqual(by('C2').sets.map(x => x.pill.text), ['Changed today', 'Changed today', 'Raise']); assert.equal(by('C2').pill.text, 'Raise');
    assert.equal(by('C4').sets[0].pill.text, 'Raise', 'a budget nobody touched today is unchanged');
    const mb = by('120251274010350115');
    assert.equal(mb.is_drop, true); assert.equal(mb.meta, 'CBO, 1 ad set, new drop', 'a drop says so, never "28 days old"'); assert.notEqual(mb.pill.text, 'Fix the ads', 'no drop hold');
    assert.equal(by('C1').is_drop, false); assert.match(by('C1').meta, /days old$/);
  }
  assert.equal(pillOf({ kind: 'none', thin: true, writes: [] }).text, 'Too little spend');
  assert.equal(pillOf({ kind: 'cut', writes: [] }).tone, 'bad');
  assert.equal(accountLine([{ kind: 'raise', campaign: { name: 'Holiday 2026 | Video' } }, { kind: 'fix', campaign: { name: 'Links Lizard Collection | Drop' } }, { kind: 'restructure', campaign: { name: '[MD] ABO | Creator Campaign' } }]),
    'Raise Holiday, fix the Links Lizard ads, reset creator budgets.');
  assert.equal(addsOf([{ yes: true, writes: [{ kind: 'budget', from: 30, to: 50 }, { kind: 'pause', from: 25, to: 0, suggest: true }] }]), 20);
  assert.equal(addsOf([{ yes: false, writes: [{ kind: 'budget', from: 30, to: 50 }] }]), null);
  assert.equal(scoreOf({ kind: 'raise' }, { spend: 300, sales: 10 }, { spend: 300, sales: 12, days: 4 }, 30), 'worked');
  assert.equal(scoreOf({ kind: 'raise' }, { spend: 300, sales: 10 }, { spend: 500, sales: 5, days: 4 }, 30), 'did_not');
  assert.equal(scoreOf({ kind: 'cut' }, null, { spend: 40, sales: 0, days: 5 }, 30), 'too_early');
  assert.equal(scoreOf({ kind: 'off', undone: true }, null, null, 30), 'undone');
  assert.equal(adFlag({ spend: 90, spend_y: 10, last: 0, first: 0, set_ads: 3, set_share: 0.2 }, { cpaLine: 30 }).text, 'No sales yet');
  assert.equal(adFlag({ spend: 20, spend_y: 10, last: 0, first: 0, first_day: '2026-12-07', set_ads: 3, set_share: 0.2 }, { cpaLine: 30, y: Y }).text, 'Too early');
  assert.equal(adFlag({ spend: 200, spend_y: 100, last: 4, first: 4, set_ads: 3, set_share: 0.3 }, { cpaLine: 30, winDays: 7 }).text, 'Spend jumped yesterday');
  assert.equal(adFlag({ spend: 200, spend_y: 28, last: 6, first: 2, set_ads: 3, set_share: 0.3 }, { cpaLine: 30, winDays: 7 }).text, 'Mostly last click');
  const c = changeOf({ at: '2026-12-08T15:00:00Z', actor: 'the Strategist, approved by cole', manual: 1, event_type: 'strategist_write', category: 'campaign_paused', object_type: 'CAMPAIGN', object_id: 'C9', object_name: 'X' });
  assert.equal(c.via, 'Locus'); assert.equal(c.who, 'Cole'); assert.equal(c.what, 'status'); assert.equal(c.text, 'turned off');
});
console.log(`\n${m} more passed (step 2)${process.exitCode ? ', some FAILED' : ''}`);
