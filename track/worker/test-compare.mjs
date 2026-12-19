/* Own tracking PR 5: the daily side by side (src/compare.js).  node test-compare.mjs
 * Real SQL over node:sqlite (test-d1.mjs): coverage counts by source, a day with orders and no events is listed (and no
 * events is null before the pixel and for a brand without one), the gates need 28 days of run, no Locus rows is "not
 * yet", the gate summary shape the attribution switch reads, a daily rewrite can turn a pass back to false, and the
 * daily cron runs it last. */
import assert from 'node:assert/strict';
import { makeEnv } from './test-d1.mjs';
import { coverageRows, coverageDay, gateSummary, summarize, compareTick, within, daysRun, gateKey, tagSnapGoogle, _resetCompare } from './src/compare.js';
import { runCron, DAILY_CRON, COMPARE_CRON } from './src/worker.js';
import { readFileSync } from 'node:fs';
import { gatePasses } from '../../profit/worker/src/attrsource.js';

let n = 0, total = 0;
async function check(name, fn) {
  total++;
  try { await fn(); n++; console.log('PASS ', name); } catch (e) { console.log('FAIL ', name, '\n      ', e?.stack || e); process.exitCode = 1; }
}
const SHOP = 'demo-store.myshopify.com', ACT = 'brand_demo', OTHER = 'brand_other', SHOP2 = 'other-store.myshopify.com';

function setup({ pixelSince = '2026-11-01 06:00:00' } = {}) {
  _resetCompare();
  const { px, shared, env } = makeEnv();
  shared.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  shared.exec(`CREATE TABLE tw_ad_attr (act_id TEXT NOT NULL, ad_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL, platform TEXT,
    revenue REAL NOT NULL DEFAULT 0, orders REAL NOT NULL DEFAULT 0, PRIMARY KEY (act_id, ad_id, date, model))`);
  shared.exec(`CREATE TABLE ad_daily (act_id TEXT, ad_id TEXT, date TEXT, spend REAL)`);
  shared.exec(`CREATE TABLE brands (id TEXT PRIMARY KEY, tz TEXT)`);
  shared.prepare(`INSERT INTO brands VALUES (?, 'America/Chicago')`).run(ACT);
  if (pixelSince) shared.prepare(`INSERT INTO p_lc_shop (shop, act_id, ingest_key, tz, created_at) VALUES (?, ?, 'k_0123456789abcdef', 'America/Chicago', ?)`).run(SHOP, ACT, pixelSince);
  let id = 0;
  const order = (act, day, via, { test = 0, source = 'web', cross = 0, shop = act === ACT ? SHOP : SHOP2 } = {}) => {
    const oid = String(++id);
    shared.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, source_name, total, test) VALUES (?, ?, ?, ?, ?, 50, ?)`)
      .run(shop, oid, act, `${day}T12:00:00-06:00`, source, test);
    if (via) shared.prepare(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms, total, join_via, cross_device) VALUES (?, ?, ?, ?, 1, 50, ?, ?)`).run(shop, oid, act, day, via, cross);
  };
  const event = (day, k) => { for (let i = 0; i < k; i++) px.prepare(`INSERT INTO lc_event (shop, event_id, name, at_ms, day, vid, sid) VALUES (?, ?, 'page_viewed', 1, ?, 'v', 's')`).run(SHOP, `${day}-${i}`, day); };
  return { px, shared, env, order, event };
}

await check('coverage by source: joined, each via, none, cross device; test and non web orders left out', async () => {
  const s = setup();
  for (const v of ['pixel', 'pixel', 'checkout_token', 'cart_attr', 'person', 'shopify_journey', 'landing_site', 'none']) s.order(ACT, '2026-11-20', v);
  s.order(ACT, '2026-11-20', null);                                   // never joined: none
  s.order(ACT, '2026-11-20', 'pixel', { cross: 1 });
  s.order(ACT, '2026-11-20', 'pixel', { test: 1 }); s.order(ACT, '2026-11-20', 'pixel', { source: 'pos' });
  s.order(OTHER, '2026-11-20', 'pixel');
  s.event('2026-11-20', 3);
  const d = await coverageDay(s.env, ACT, '2026-11-20');
  assert.equal(d.web_orders, 10); assert.equal(d.joined, 8);
  assert.equal(d.via_pixel, 3); assert.equal(d.via_checkout, 1); assert.equal(d.via_cart, 1); assert.equal(d.via_person, 1);
  assert.equal(d.via_journey, 1); assert.equal(d.via_landing, 1); assert.equal(d.via_none, 2); assert.equal(d.cross_device, 1);
  assert.equal(d.events, 3);
});

await check('a day with orders and no events is listed; no events is null before the pixel and for a brand without one', async () => {
  const s = setup({ pixelSince: '2026-11-18 12:00:00' });
  s.order(ACT, '2026-11-17', 'shopify_journey'); s.order(ACT, '2026-11-19', 'pixel'); s.order(ACT, '2026-11-20', 'pixel');
  s.event('2026-11-19', 4);
  const rows = await coverageRows(s.env, ACT, '2026-11-17', '2026-11-20');
  assert.deepEqual(rows.map(r => r.events), [null, 0, 4, 0]);
  s.shared.exec(`CREATE TABLE IF NOT EXISTS lc_coverage (act_id TEXT)`); // compareTick makes the real one; dropped below
  s.shared.exec(`DROP TABLE lc_coverage`);
  s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'a1', '2026-11-19', 'lc:lastPlatformClick', 'meta', 50, 1)`).run(ACT);
  await compareTick(s.env, { now: Date.parse('2026-11-21T18:00:00Z') });
  const g = JSON.parse(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)).value);
  assert.deepEqual(g.checks.no_zero_event_day.days, ['2026-11-20'], 'the 18th had no orders, the 17th was before the pixel');
  assert.equal(g.checks.no_zero_event_day.state, 'fail');
  const none = setup({ pixelSince: null });
  none.order(ACT, '2026-11-19', 'shopify_journey');
  assert.deepEqual((await coverageRows(none.env, ACT, '2026-11-19', '2026-11-19')).map(r => r.events), [null]);
});

await check('the gates: pass only after 28 days of run; under that a gate that holds reads not yet', () => {
  const base = { act: ACT, from: '2026-11-07', to: '2026-11-20', web_orders: 100, joined: 95, tw_orders: 50, lc_orders: 48, lc_life_orders: 50,
    ads: [{ ad_id: 'a', tw_orders: 10, lc_orders: 9 }, { ad_id: 'b', tw_orders: 1, lc_orders: 3 }], pixel: true, pixel_days: 14, zero_event_days: [],
    google_on: false };
  /* the run counts from the first comparison (first_run), never from the oldest stored order (lc_from) */
  const young = summarize({ ...base, lc_from: '2026-08-01', first_run: '2026-10-25', pixel_from: '2026-10-01' });
  assert.equal(young.days_run, 27); assert.equal(young.pass, false); assert.equal(young.first_run, '2026-10-25');
  assert.ok(['joined_90', 'account_within_10', 'top_ads_within_15', 'no_zero_event_day'].every(k => young.checks[k].state === 'not_yet'));
  const old = summarize({ ...base, lc_from: '2026-08-01', first_run: '2026-10-24', pixel_from: '2026-10-01' });
  assert.equal(old.days_run, 28); assert.equal(old.pass, true);
  assert.equal(old.checks.joined_90.state, 'pass'); assert.equal(old.checks.joined_90.orders, 100); assert.equal(old.checks.joined_90.value, 0.95);
  assert.equal(old.checks.google_within_20.state, 'na'); assert.equal(old.checks.google_within_20.ok, null); assert.equal(old.checks.google_within_20.why, 'off');
  assert.equal(old.checks.top_ads_within_15.within, 2);
  assert.equal(old.checks.account_within_10.life_ratio, 1);
  const latePixel = summarize({ ...base, lc_from: '2026-08-01', first_run: '2026-10-01', pixel_from: '2026-11-01' });
  assert.equal(latePixel.days_run, 20, 'a pixel brand counts from its first pixel day when that is later'); assert.equal(latePixel.pass, false);
  assert.equal(summarize({ ...base, lc_from: '2026-08-01', first_run: null }).days_run, 0, 'no first run: nothing counted yet');
  const run = { lc_from: '2026-10-01', first_run: '2026-10-01' };
  const off = summarize({ ...base, ...run, lc_orders: 40 });
  assert.equal(off.checks.account_within_10.state, 'fail'); assert.equal(off.pass, false);
  const google = summarize({ ...base, ...run, google_on: true, google_tw: 10, google_lc: 7 });
  assert.equal(google.checks.google_within_20.state, 'fail');
  /* nothing to judge: na, which neither blocks nor counts; the joined and account gates must still apply */
  const quiet = summarize({ ...base, ...run, ads: [], google_on: true, google_tw: 0, google_lc: 0 });
  assert.equal(quiet.checks.top_ads_within_15.state, 'na'); assert.equal(quiet.checks.top_ads_within_15.why, 'empty');
  assert.equal(quiet.checks.google_within_20.state, 'na'); assert.equal(quiet.checks.google_within_20.why, 'empty');
  assert.equal(quiet.pass, true);
  const noTw = summarize({ ...base, ...run, tw_orders: 0 });
  assert.equal(noTw.checks.account_within_10.state, 'na'); assert.equal(noTw.pass, false, 'the account gate must apply to pass');
  assert.equal(daysRun('2026-11-01', '2026-11-28'), 28); assert.equal(daysRun(null, '2026-11-28'), 0);
  assert.equal(within(10, 12), true); assert.equal(within(20, 14), false);
});

await check('no Locus rows: every gate not yet, never a zero; a non pixel brand has no event gate', () => {
  const g = summarize({ act: ACT, from: '2026-11-07', to: '2026-11-20', lc_from: null, web_orders: 40, joined: 0, tw_orders: 12, lc_orders: 0,
    lc_life_orders: 0, ads: [{ ad_id: 'a', tw_orders: 5, lc_orders: 0 }], pixel: false, pixel_days: 0, zero_event_days: [], google_on: false });
  assert.equal(g.pass, false); assert.equal(g.days_run, 0);
  for (const k of ['joined_90', 'account_within_10', 'top_ads_within_15']) assert.equal(g.checks[k].state, 'not_yet', k);
  assert.equal(g.checks.account_within_10.lc_orders, null, 'no Locus rows is null, not 0');
  assert.equal(g.checks.no_zero_event_day.state, 'na');
});

await check('the daily run: lc_coverage for 35 days and lcGate:<brand> as { v: 1, pass, at, from, to, checks }; a pass turns back to false', async () => {
  const s = setup({ pixelSince: '2026-09-01 12:00:00' });
  const now = Date.parse('2026-11-21T18:00:00Z');
  /* 35 days: 10 web orders a day, all joined by the pixel, events every day; Locus credits the same as Triple Whale */
  for (let i = 1; i <= 34; i++) {
    const day = new Date(now - i * 864e5).toISOString().slice(0, 10);
    for (let k = 0; k < 2; k++) s.order(ACT, day, 'pixel');
    s.event(day, 5);
    s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'a1', ?, 'lastPlatformClick', NULL, 100, 2)`).run(ACT, day);
    s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'a1', ?, 'lc:lastPlatformClick', 'meta', 100, 2)`).run(ACT, day);
  }
  s.shared.prepare(`INSERT INTO ad_daily VALUES ('act_9', 'a1', '2026-11-15', 100)`).run();
  s.shared.prepare(`INSERT INTO connections VALUES ('meta:act_9', ?, 'meta', 'act_9')`).run(ACT);
  /* the first run: everything matches, but the run starts today, so no pass yet (backfilled orders do not count as run) */
  const first = await compareTick(s.env, { now });
  assert.equal(first.length, 1); assert.equal(first[0].days, 35);
  const g1 = JSON.parse(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)).value);
  assert.equal(g1.first_run, '2026-11-20'); assert.equal(g1.days_run, 1); assert.equal(g1.pass, false);
  assert.equal(g1.checks.joined_90.state, 'not_yet');
  /* 30 days on (the stored first_run moved back to stand for that), the same numbers pass */
  s.shared.prepare(`UPDATE settings SET value = json_set(value, '$.first_run', '2026-10-15') WHERE key = ?`).run(gateKey(ACT));
  const out = await compareTick(s.env, { now });
  assert.equal(out.length, 1);
  assert.equal(s.shared.prepare(`SELECT COUNT(*) n FROM lc_coverage WHERE act_id = ?`).get(ACT).n, 35);
  const text = s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)).value;
  const g = JSON.parse(text);
  assert.equal(g.v, 1); assert.equal(g.from, '2026-11-07'); assert.equal(g.to, '2026-11-20'); assert.ok(g.at);
  assert.deepEqual(Object.keys(g.checks).sort(), ['account_within_10', 'google_within_20', 'joined_90', 'no_zero_event_day', 'top_ads_within_15']);
  assert.equal(g.checks.top_ads_within_15.ads, 1);
  assert.equal(g.pass, true); assert.equal(gatePasses(text, now), true, 'profit attrsource.js reads this as a pass');
  /* the same run a day later with Locus now far under Triple Whale: the pass turns false */
  s.shared.prepare(`UPDATE tw_ad_attr SET orders = 1 WHERE model = 'lc:lastPlatformClick'`).run();
  await compareTick(s.env, { now });
  assert.equal(gatePasses(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)).value, now), false);
  /* a brand with no web orders left keeps getting rewritten */
  s.shared.prepare(`INSERT INTO settings VALUES (?, '{"pass":true}')`).run(gateKey('brand_gone'));
  await compareTick(s.env, { now });
  assert.equal(gatePasses(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey('brand_gone')).value, now), false);
});

await check('gateSummary reads the brand\'s own rows only', async () => {
  const s = setup();
  s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'a1', '2026-11-15', 'lastPlatformClick', 'meta', 100, 9)`).run(OTHER);
  const g = await gateSummary(s.env, ACT, '2026-11-20');
  assert.equal(g.checks.account_within_10.orders, null);
  assert.equal(g.lc_from, null);
});

await check('backfilled orders from 60 days ago: the first run is not yet, never a day one pass', async () => {
  const s = setup({ pixelSince: null });
  const now = Date.parse('2026-11-21T18:00:00Z');
  s.order(ACT, '2026-09-22', 'shopify_journey');                    // the Oct to Nov journey backfill reaches back
  for (let i = 1; i <= 14; i++) {
    const day = new Date(now - i * 864e5).toISOString().slice(0, 10);
    for (let k = 0; k < 2; k++) s.order(ACT, day, 'shopify_journey');
    s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'a1', ?, 'lastPlatformClick', NULL, 100, 2)`).run(ACT, day);
    s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'a1', ?, 'lc:lastPlatformClick', 'meta', 100, 2)`).run(ACT, day);
  }
  await compareTick(s.env, { now });
  const g = JSON.parse(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)).value);
  assert.equal(g.lc_from, '2026-09-22'); assert.equal(g.days_run, 1); assert.equal(g.pass, false);
  assert.equal(g.checks.joined_90.state, 'not_yet'); assert.equal(g.checks.account_within_10.state, 'not_yet');
  /* an order the join looked at and found nothing for is not Locus data */
  const t = setup({ pixelSince: null });
  t.order(ACT, '2026-09-22', 'none');
  assert.equal((await gateSummary(t.env, ACT, '2026-11-20', { first_run: '2026-11-20' })).lc_from, null);
});

await check('a brand whose run fails keeps its checks but loses its pass; the reader refuses a gate older than 48 hours', async () => {
  const s = setup();
  const now = Date.parse('2026-11-21T18:00:00Z');
  const stored = { v: 1, pass: true, at: new Date(now - 3600e3).toISOString(), from: '2026-11-06', to: '2026-11-19', first_run: '2026-10-01', checks: { joined_90: { state: 'pass', ok: true } } };
  s.shared.prepare(`INSERT INTO settings VALUES (?, ?)`).run(gateKey(ACT), JSON.stringify(stored));
  assert.equal(gatePasses(JSON.stringify(stored), now), true);
  s.env.DB.fail = /FROM p_shop_orders o LEFT JOIN lc_order/;            // the coverage read breaks
  const out = await compareTick(s.env, { now });
  s.env.DB.fail = null;
  assert.ok(out[0].error);
  const g = JSON.parse(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)).value);
  assert.equal(g.pass, false); assert.equal(g.stale, true); assert.equal(g.first_run, '2026-10-01'); assert.equal(g.checks.joined_90.state, 'pass');
  assert.equal(gatePasses(JSON.stringify({ ...stored, at: new Date(now - 49 * 3600e3).toISOString() }), now), false, 'older than 48 hours');
  assert.equal(gatePasses('{"pass":true}', now), false, 'no at');
});

await check('Google counts only with the owner\'s OK and the nightly tag check seeing the suffix; a pixel turned off reads no events', async () => {
  const s = setup();
  s.order(ACT, '2026-11-15', 'pixel');
  s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'g', '2026-11-15', 'lastPlatformClick', 'google', 100, 10)`).run(ACT);
  s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'g', '2026-11-15', 'lc:lastPlatformClick', 'google', 100, 10)`).run(ACT);
  s.shared.prepare(`INSERT INTO settings VALUES (?, '1')`).run(`adtagsGoogleOk:${ACT}`);
  let g = await gateSummary(s.env, ACT, '2026-11-20', { first_run: '2026-10-01' });
  assert.equal(g.checks.google_within_20.state, 'na', 'the OK alone is not proof'); assert.equal(g.checks.google_within_20.why, 'off');
  s.shared.prepare(`INSERT INTO settings VALUES (?, ?)`).run(`adtags:${ACT}`, JSON.stringify({ google: { state: 'other' } }));
  g = await gateSummary(s.env, ACT, '2026-11-20', { first_run: '2026-10-01' });
  assert.equal(g.checks.google_within_20.state, 'na');
  s.shared.prepare(`UPDATE settings SET value = ? WHERE key = ?`).run(JSON.stringify({ google: { state: 'ok' } }), `adtags:${ACT}`);
  g = await gateSummary(s.env, ACT, '2026-11-20', { first_run: '2026-10-01' });
  assert.equal(g.checks.google_within_20.state, 'pass');
  s.shared.prepare(`UPDATE p_lc_shop SET enabled = 0`).run();
  assert.deepEqual((await coverageRows(s.env, ACT, '2026-11-15', '2026-11-15')).map(r => r.events), [null]);
});

await check('the side by side has its own cron line after the daily join; the daily join no longer runs it', async () => {
  const s = setup();
  s.order(ACT, '2026-11-20', 'pixel');
  const daily = await runCron(s.env, DAILY_CRON, Date.parse('2026-11-21T11:15:00Z'));
  assert.ok(!('compare' in daily));
  assert.equal(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)), undefined);
  const out = await runCron(s.env, COMPARE_CRON, Date.parse('2026-11-21T11:30:00Z'));
  assert.ok(Array.isArray(out.compare));
  assert.ok(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)));
  const toml = readFileSync(new URL('./wrangler.toml', import.meta.url), 'utf8');
  assert.match(toml, /crons = \["\*\/15 \* \* \* \*", "15 11 \* \* \*", "30 11 \* \* \*"\]/);
  assert.equal(COMPARE_CRON, '30 11 * * *');
});

await check('first_run starts only once the brand has Locus data, then stays', async () => {
  const s = setup({ pixelSince: null });
  const now = Date.parse('2026-11-21T18:00:00Z');
  s.order(ACT, '2026-11-15', null);                                 // web orders, nothing joined yet
  await compareTick(s.env, { now });
  let g = JSON.parse(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)).value);
  assert.equal(g.first_run, null); assert.equal(g.days_run, 0);
  s.order(ACT, '2026-11-18', 'shopify_journey');                     // the first joined order
  await compareTick(s.env, { now });
  g = JSON.parse(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)).value);
  assert.equal(g.first_run, '2026-11-20'); assert.equal(g.days_run, 1);
  await compareTick(s.env, { now: now + 864e5 });
  g = JSON.parse(s.shared.prepare(`SELECT value FROM settings WHERE key = ?`).get(gateKey(ACT)).value);
  assert.equal(g.first_run, '2026-11-20', 'carried'); assert.equal(g.days_run, 2);
});

await check('the tag snapshot as account-health stores it (one level of JSON from tagSnapshot + putSetting) gives google.state', async () => {
  /* the shape of adtags.js brandSummary, stored as tagSnapshot does: putSetting(env, key, JSON.stringify(s)), bound as is */
  const summary = { at: '2026-11-20T09:00:00.000Z', meta: { live: 12, standard: 3, legacy: 7, partial: 1, untagged: 1 },
    google: { state: 'ok', overrides: 0 }, tiktok: { connected: false, untagged: null } };
  const stored = JSON.stringify(summary);
  assert.equal(tagSnapGoogle(stored), 'ok');
  assert.equal(tagSnapGoogle(JSON.stringify(stored)), 'ok', 'a double encoded value reads the same');
  assert.equal(tagSnapGoogle(JSON.stringify({ ...summary, google: { state: 'not_connected', overrides: 0 } })), 'not_connected');
  assert.equal(tagSnapGoogle(JSON.stringify({ error: 'boom' })), null); assert.equal(tagSnapGoogle(null), null); assert.equal(tagSnapGoogle('not json'), null);
  const s = setup();
  s.order(ACT, '2026-11-15', 'pixel');
  s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'g', '2026-11-15', 'lastPlatformClick', 'google', 100, 10)`).run(ACT);
  s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'g', '2026-11-15', 'lc:lastPlatformClick', 'google', 100, 10)`).run(ACT);
  s.shared.prepare(`INSERT INTO settings VALUES (?, '1'), (?, ?)`).run(`adtagsGoogleOk:${ACT}`, `adtags:${ACT}`, stored);
  const g = await gateSummary(s.env, ACT, '2026-11-20', { first_run: '2026-10-01' });
  assert.equal(g.checks.google_within_20.state, 'pass');
});

await check('account gate is like for like: ad platforms only, Triple Whale web orders only (Shop app, Klaviyo, TikTok Shop left out)', async () => {
  const s = setup();
  s.shared.exec(`CREATE TABLE tw_order_touch (act_id TEXT NOT NULL, order_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL, platform TEXT,
    ad_id TEXT NOT NULL, weight REAL NOT NULL DEFAULT 1, click_date TEXT, PRIMARY KEY (act_id, order_id, model, ad_id))`);
  for (let i = 0; i < 4; i++) s.order(ACT, '2026-11-15', 'pixel');                  // order ids 1-4: web
  s.order(ACT, '2026-11-15', null, { source: 'tiktok' });                             // 5: TikTok Shop
  const tw = (oid, plat, ad) => s.shared.prepare(`INSERT INTO tw_order_touch VALUES (?, ?, '2026-11-15', 'lastPlatformClick', ?, ?, 1, NULL)`).run(ACT, oid, plat, ad);
  tw('1', 'facebook-ads', 'a'); tw('2', 'facebook-ads', 'a'); tw('3', 'google-ads', 'g'); tw('4', 'shop_app', 's'); tw('4', 'klaviyo', 'k'); tw('5', 'tiktok', 't');
  for (const [plat, o] of [['facebook-ads', 2], ['google-ads', 1], ['shop_app', 1], ['klaviyo', 1], ['tiktok', 1]]) {
    s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, ?, '2026-11-15', 'lastPlatformClick', ?, 100, ?)`).run(ACT, plat, plat, o);
  }
  s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'a', '2026-11-15', 'lc:lastPlatformClick', 'meta', 100, 2)`).run(ACT);
  s.shared.prepare(`INSERT INTO tw_ad_attr VALUES (?, 'g', '2026-11-15', 'lc:lastPlatformClick', 'google', 50, 1)`).run(ACT);
  const g = await gateSummary(s.env, ACT, '2026-11-20', { first_run: '2026-10-01' });
  const a = g.checks.account_within_10;
  assert.equal(a.orders, 3, 'two Meta and one Google web order; not the Shop app, Klaviyo or TikTok Shop ones');
  assert.equal(a.tw_orders_all, 6);
  assert.equal(a.lc_orders, 3); assert.equal(a.state, 'pass');
  /* no per order rows: the ad platforms of tw_ad_attr */
  s.shared.exec(`DELETE FROM tw_order_touch`);
  const g2 = await gateSummary(s.env, ACT, '2026-11-20', { first_run: '2026-10-01' });
  assert.equal(g2.checks.account_within_10.orders, 4, 'Meta 2, Google 1, TikTok 1');
});

console.log(`\n${n} of ${total} passed`);
