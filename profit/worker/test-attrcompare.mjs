/* Offline checks for the side by side (src/attrcompare.js, own tracking PR 5): exact platform ratios from fixture rows in
 * both model families, the top ads rule (within 15% or 2 orders), a brand with no Locus rows answers lc_* null and its
 * gates "not yet" (never zero), the window picks the right lc: name, another brand's rows never appear, the all brands
 * view, and the copies shared with track/worker/src/compare.js (platform CASE, within, the lc_coverage table).
 *   node test-attrcompare.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeDb } from './test-d1.mjs';
import { compare, compareAll, gatesOf, within, lcModel, PLAT_SQL, coverageOf } from './src/attrcompare.js';
import * as T from '../../track/worker/src/compare.js';

let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const A = 'brand_a', B = 'brand_b', NONE = 'brand_none';
const FROM = '2026-11-10', TO = '2026-11-23';

function setup() {
  const { db, DB } = makeDb();
  db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  db.exec(`CREATE TABLE tw_ad_attr (act_id TEXT NOT NULL, ad_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL, platform TEXT,
    revenue REAL NOT NULL DEFAULT 0, orders REAL NOT NULL DEFAULT 0, PRIMARY KEY (act_id, ad_id, date, model))`);
  db.exec(`CREATE TABLE lc_order (shop TEXT, order_id TEXT, act_id TEXT, day TEXT, created_ms INTEGER, join_via TEXT)`);
  db.exec(`CREATE TABLE brands (id TEXT PRIMARY KEY)`);
  db.exec(`INSERT INTO brands VALUES ('brand_a'), ('brand_b'), ('brand_none')`);
  db.exec(`CREATE TABLE connections (id TEXT, brand_id TEXT, kind TEXT, external_id TEXT)`);
  db.exec(`CREATE TABLE ads (act_id TEXT, ad_id TEXT, name TEXT)`);
  db.exec(`CREATE TABLE ad_daily (act_id TEXT, ad_id TEXT, date TEXT, spend REAL)`);
  db.exec(`CREATE TABLE p_shop_orders (shop TEXT, order_id TEXT, act_id TEXT)`);
  db.exec(readFileSync(new URL('./migrations/tracking-003.sql', import.meta.url), 'utf8'));
  const attr = db.prepare(`INSERT INTO tw_ad_attr (act_id, ad_id, date, model, platform, revenue, orders) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  /* brand A: Meta ads ad1 (TW 10, Locus 9), ad2 (TW 20, Locus 14), ad3 (TW 1, Locus 3); Google TW 8, Locus 6 */
  for (const [ad, tw, lc] of [['ad1', 10, 9], ['ad2', 20, 14], ['ad3', 1, 3]]) {
    attr.run(A, ad, '2026-11-12', 'lastPlatformClick', null, tw * 50, tw);                 // TW leaves Meta's platform empty
    attr.run(A, ad, '2026-11-12', 'lc:lastPlatformClick', 'meta', lc * 50, lc);
    attr.run(A, ad, '2026-11-12', 'lc:lastPlatformClick@7', 'meta', lc * 25, lc / 2);
    attr.run(A, ad, '2026-11-12', 'fullFirstClick', 'meta', 999, 99);                       // another model: never read
  }
  attr.run(A, 'plat:google', '2026-11-13', 'lastPlatformClick', 'google', 400, 8);
  attr.run(A, 'plat:google', '2026-11-13', 'lc:lastPlatformClick', 'google', 300, 6);
  attr.run(A, 'ad1', '2026-11-01', 'lastPlatformClick', null, 5000, 100);                   // before the window
  /* brand B: its own rows on the same ad id, and spend */
  attr.run(B, 'ad1', '2026-11-12', 'lastPlatformClick', 'meta', 7000, 70);
  attr.run(B, 'ad1', '2026-11-12', 'lc:lastPlatformClick', 'meta', 7000, 70);
  /* brand NONE: Triple Whale only */
  attr.run(NONE, 'adn', '2026-11-12', 'lastPlatformClick', 'meta', 500, 5);
  db.prepare(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms, join_via) VALUES ('a', '1', ?, '2026-10-20', 1, 'pixel'), ('b', '1', ?, '2026-10-01', 1, 'pixel'),
    ('a', '0', ?, '2026-09-01', 1, 'none'), ('z', '9', ?, '2026-09-01', 1, 'none')`).run(A, B, A, NONE);   // looked at, nothing found: not Locus data
  db.prepare(`INSERT INTO connections VALUES ('meta:act_1', ?, 'meta', 'act_1'), ('meta:act_2', ?, 'meta', 'act_2'), ('meta:act_3', ?, 'meta', 'act_3')`).run(A, B, NONE);
  const spend = db.prepare(`INSERT INTO ad_daily VALUES (?, ?, ?, ?)`);
  spend.run('act_1', 'ad1', '2026-11-12', 300); spend.run('act_1', 'ad2', '2026-11-12', 500); spend.run('act_1', 'ad3', '2026-11-12', 100);
  spend.run('act_2', 'ad9', '2026-11-12', 9000); spend.run('act_3', 'adn', '2026-11-12', 50);
  db.prepare(`INSERT INTO ads VALUES ('act_1', 'ad1', 'Ad one'), ('act_1', 'ad2', 'Ad two')`).run();
  const cov = db.prepare(`INSERT INTO lc_coverage (act_id, day, web_orders, joined, via_pixel, via_journey, via_none, events) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
  cov.run(A, '2026-11-12', 20, 18, 15, 3, 2, 400); cov.run(A, '2026-11-13', 10, 9, 8, 1, 1, 0);
  cov.run(B, '2026-11-12', 99, 1, 1, 0, 98, null);
  const gate = T.summarize({ act: A, from: FROM, to: TO, lc_from: '2026-10-20', first_run: '2026-10-20', web_orders: 30, joined: 27, tw_orders: 39, lc_orders: 32, lc_life_orders: 36,
    ads: [{ ad_id: 'ad1', tw_orders: 10, lc_orders: 9 }], pixel: true, pixel_days: 2, zero_event_days: ['2026-11-13'], google_on: false });
  db.prepare(`INSERT INTO settings VALUES (?, ?)`).run(`lcGate:${A}`, JSON.stringify(gate));
  return { db, env: { DB } };
}
const run = (env, act, o = {}) => compare(env, { act_id: act, tz: 'America/Chicago' }, { from: FROM, to: TO, ...o });

await ok('platforms: Triple Whale against Locus, exact ratios; an empty TW platform is Meta; other models and days left out', async () => {
  const [status, d] = await run(setup().env, A);
  assert.equal(status, 200);
  assert.equal(d.tw_model, 'lastPlatformClick'); assert.equal(d.lc_model, 'lc:lastPlatformClick'); assert.equal(d.tw_window, 'lifetime');
  const by = Object.fromEntries(d.platforms.map(p => [p.platform, p]));
  assert.deepEqual(Object.keys(by).sort(), ['google', 'meta']);
  assert.equal(by.meta.tw_orders, 31); assert.equal(by.meta.lc_orders, 26); assert.equal(by.meta.ratio_orders, 26 / 31);
  assert.equal(by.meta.tw_revenue, 1550); assert.equal(by.meta.lc_revenue, 1300);
  assert.equal(by.google.ratio_orders, 6 / 8); assert.equal(by.google.ratio_revenue, 300 / 400);
  assert.equal(d.totals.tw_orders, 39); assert.equal(d.totals.lc_orders, 32);
  assert.equal(d.lc_from, '2026-10-20'); assert.equal(d.pixel_from, '2026-11-12');
  assert.equal(d.days.length, 14);
  assert.deepEqual(d.days.find(x => x.day === '2026-11-12'), { day: '2026-11-12', tw_orders: 31, lc_orders: 26 });
  assert.deepEqual(d.days.find(x => x.day === '2026-11-20'), { day: '2026-11-20', tw_orders: 0, lc_orders: 0 });
});

await ok('top ads by Meta spend, the within 15% or 2 orders rule, names from ads', async () => {
  const [, d] = await run(setup().env, A);
  assert.deepEqual(d.ads.map(a => a.ad_id), ['ad2', 'ad1', 'ad3']);
  const by = Object.fromEntries(d.ads.map(a => [a.ad_id, a]));
  assert.equal(by.ad1.name, 'Ad one'); assert.equal(by.ad3.name, 'ad3');
  assert.equal(by.ad1.within, true);           // 9 against 10: 1 order apart
  assert.equal(by.ad2.within, false);          // 14 against 20: 6 apart, more than 15% (3) and 2
  assert.equal(by.ad3.within, true);           // 3 against 1: 2 orders apart
  assert.equal(by.ad2.diff, -6); assert.equal(by.ad2.spend, 500);
  assert.equal(within(100, 86), true); assert.equal(within(100, 84), false); assert.equal(within(4, 6), true); assert.equal(within(4, 7), false);
  assert.equal(within(null, 3), null);
});

await ok('a brand with no Locus rows: every lc_* null, the gates not yet, never zero', async () => {
  const [, d] = await run(setup().env, NONE);
  assert.equal(d.lc_from, null);
  assert.ok(d.platforms.length && d.platforms.every(p => p.lc_orders === null && p.lc_revenue === null && p.ratio_orders === null));
  assert.equal(d.platforms[0].tw_orders, 5);
  assert.ok(d.ads.every(a => a.lc_orders === null && a.within === null && a.diff === null));
  assert.ok(d.days.every(x => x.lc_orders === null));
  assert.equal(d.totals.lc_orders, null);
  assert.equal(d.coverage.web_orders, null); assert.equal(d.coverage.pct, null);
  assert.equal(d.gates.pass, false); assert.equal(d.gates.days_run, 0);
  assert.ok(Object.values(d.gates.checks).every(c => c.state === 'not_yet'));
  assert.equal(gatesOf('not json').pass, false);
});

await ok('the window picks the lc: name; the model is checked', async () => {
  const { env } = setup();
  assert.equal(lcModel('lastPlatformClick', '7'), 'lc:lastPlatformClick@7'); assert.equal(lcModel('linear', 'life'), 'lc:linear@life'); assert.equal(lcModel('fullFirstClick', '30'), 'lc:fullFirstClick');
  const [, d7] = await run(env, A, { win: '7' });
  assert.equal(d7.lc_model, 'lc:lastPlatformClick@7');
  assert.equal(d7.platforms.find(p => p.platform === 'meta').lc_orders, 13);
  assert.equal(d7.platforms.find(p => p.platform === 'google').lc_orders, 0);
  assert.equal((await run(env, A, { win: '14' }))[0], 400);
  assert.equal((await run(env, A, { model: 'platform' }))[0], 400);
  const [, ff] = await run(env, A, { model: 'fullFirstClick' });
  assert.equal(ff.platforms.find(p => p.platform === 'meta').tw_orders, 297);
});

await ok('coverage and gates come from the daily run; another brand\'s rows never appear', async () => {
  const [, d] = await run(setup().env, A);
  assert.equal(d.coverage.web_orders, 30); assert.equal(d.coverage.joined, 27); assert.equal(d.coverage.pct, 0.9);
  assert.equal(d.coverage.by_via.pixel, 23); assert.equal(d.coverage.by_via.shopify_journey, 4); assert.equal(d.coverage.by_via.none, 3);
  assert.deepEqual(d.coverage.zero_event_days, ['2026-11-13']);
  assert.equal(d.gates.joined_90, true); assert.equal(d.gates.no_zero_event_day, false); assert.equal(d.gates.google_within_20, null);
  assert.equal(d.gates.checks.joined_90.orders, 30);
  assert.ok(!d.ads.some(a => a.ad_id === 'ad9'));
  assert.equal(d.platforms.find(p => p.platform === 'meta').tw_orders, 31, 'brand B\'s 70 on ad1 are not here');
  const fresh = { v: 1, pass: true, at: new Date().toISOString(), checks: {} };
  assert.equal(gatesOf(JSON.stringify(fresh)).pass, true);
  assert.equal(gatesOf(JSON.stringify({ ...fresh, at: '2026-01-01T00:00:00Z' })).pass, false, 'a gate older than 48 hours is not a pass on the page either');
  assert.equal(gatesOf(JSON.stringify({ ...fresh, stale: true, pass: false })).stale, true);
  assert.deepEqual(coverageOf([]),{ web_orders: null, joined: null, pct: null, by_via: null, cross_device: null, zero_event_days: [], days: 0 });
});

await ok('all brands: one line per brand, only the brands given, no Locus data reads null', async () => {
  const { env } = setup();
  const all = await compareAll(env, [{ act_id: A, name: 'Alpha' }, { act_id: NONE, name: 'Nope' }], { from: FROM, to: TO });
  assert.equal(all.brands.length, 2);
  assert.ok(!all.brands.some(b => b.act_id === B));
  const a = all.brands.find(b => b.act_id === A), z = all.brands.find(b => b.act_id === NONE);
  assert.equal(a.tw_orders, 39); assert.equal(a.lc_orders, 32); assert.equal(a.ratio_orders, 32 / 39); assert.equal(a.coverage_pct, 0.9); assert.equal(a.lc_from, '2026-10-20');
  assert.equal(z.tw_orders, 5); assert.equal(z.lc_orders, null); assert.equal(z.ratio_orders, null); assert.equal(z.coverage_pct, null); assert.equal(z.gates.pass, false);
  assert.deepEqual((await compareAll(env, [], { from: FROM, to: TO })).brands, []);
});

await ok('the copies match track/worker/src/compare.js: platform CASE, within, the lc_coverage table', () => {
  assert.equal(PLAT_SQL, T.PLAT_SQL);
  for (const [tw, lc] of [[100, 86], [100, 84], [4, 6], [4, 7], [0, 2], [0, 3], [null, 1]]) assert.equal(within(tw, lc), T.within(tw, lc));
  const flat = s => s.replace(/--[^\n]*/g, '').replace(/\s+/g, ' ').replace(/;\s*$/, '').trim();
  assert.equal(flat(readFileSync(new URL('./migrations/tracking-003.sql', import.meta.url), 'utf8')), flat(`${T.COVERAGE_DDL}; ${T.ORDER_INDEX_DDL}`));
});

console.log(`\n${n} passed`);
