/* node test-adstatus-hub.mjs (from profit/worker). Audit 2026-12-06 group A line 10: the Ads > Meta tree read
 * (/api/hub/paid?platform=meta, hub.js metaBrand) sends each ad's OWN status from ads.status. Before the fix it sent
 * none, so the page drew every ad Off with no switch. Real SQL through node:sqlite (test-d1.mjs). */
import assert from 'node:assert/strict';
import { makeDb } from './test-d1.mjs';
import { handleHub } from './src/hub.js';

const ACT = 'brand_a';
let n = 0, bad = 0;
const ok = async (name, fn) => { try { await fn(); n++; console.log('ok  ', name); } catch (e) { bad++; console.error('FAIL', name, '\n', e); } };

function env() {
  const { db, DB } = makeDb();
  db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  db.exec(`CREATE TABLE connections (id TEXT, brand_id TEXT, kind TEXT, external_id TEXT, is_primary INTEGER)`);
  db.prepare(`INSERT INTO connections VALUES ('c1', ?, 'meta', 'act_999', 1)`).run(ACT);
  db.exec(`CREATE TABLE ads (act_id TEXT, ad_id TEXT, name TEXT, adset_id TEXT, campaign_id TEXT, media_type TEXT, first_spend_date TEXT, created_time TEXT, status TEXT)`);
  db.exec(`CREATE TABLE ad_daily (act_id TEXT, ad_id TEXT, date TEXT, spend REAL, impressions REAL, reach REAL, link_clicks REAL, clicks_all REAL, add_to_cart REAL,
    purchases REAL, revenue REAL, video_3s REAL, video_thruplay REAL, video_plays REAL, video_p25 REAL, video_p50 REAL, video_p75 REAL, video_p100 REAL, initiate_checkout REAL, leads REAL)`);
  db.exec(`CREATE TABLE meta_campaigns (act_id TEXT, campaign_id TEXT, name TEXT, objective TEXT, status TEXT, daily_budget REAL, lifetime_budget REAL, bid_strategy TEXT)`);
  db.exec(`CREATE TABLE meta_adsets (act_id TEXT, adset_id TEXT, campaign_id TEXT, name TEXT, status TEXT, daily_budget REAL, optimization_goal TEXT, min_spend REAL)`);
  db.exec(`CREATE TABLE tw_ad_attr (act_id TEXT, ad_id TEXT, date TEXT, model TEXT, platform TEXT, revenue REAL, orders REAL)`);
  db.exec(`CREATE TABLE activities (id TEXT PRIMARY KEY, act_id TEXT, event_time TEXT, event_type TEXT, category TEXT, summary TEXT, note TEXT, actor TEXT, object_type TEXT, object_id TEXT, object_name TEXT, confirmed INTEGER)`);
  db.prepare(`INSERT INTO meta_campaigns VALUES ('act_999', 'c1', 'Sales', 'OUTCOME_SALES', 'ACTIVE', 100, NULL, NULL)`).run();
  db.prepare(`INSERT INTO meta_adsets VALUES ('act_999', 's1', 'c1', 'Broad', 'ACTIVE', NULL, 'OFFSITE_CONVERSIONS', NULL)`).run();
  const ad = db.prepare(`INSERT INTO ads (act_id, ad_id, name, adset_id, campaign_id, status) VALUES ('act_999', ?, ?, 's1', 'c1', ?)`);
  ad.run('a1', 'Live one', 'ACTIVE'); ad.run('a2', 'Paused one', 'PAUSED'); ad.run('a3', 'Just launched', 'PENDING_REVIEW'); ad.run('a4', 'Never synced', null);
  const day = db.prepare(`INSERT INTO ad_daily (act_id, ad_id, date, spend, impressions, link_clicks, purchases, revenue) VALUES ('act_999', ?, '2026-11-10', ?, 1000, 20, 1, 50)`);
  for (const [id, s] of [['a1', 40], ['a2', 30], ['a3', 5], ['a4', 10]]) day.run(id, s);
  return { DB };
}

async function paid(e) {
  const url = new URL(`https://x.test/api/hub/paid?platform=meta&act=${ACT}&from=2026-11-08&to=2026-11-14`);
  const accts = [{ act_id: ACT, name: 'Alpha', tz: 'America/Chicago', currency: 'USD' }];
  const res = await handleHub({ path: url.pathname, url, env: e, json: (d, s = 200) => ({ status: s, body: d }), accountsFor: async () => accts,
    windowFor: () => ({ from: '2026-11-08', to: '2026-11-14' }), addDays: (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10),
    localDate: () => '2026-11-15' });
  return res.body;
}
const adsOf = body => {
  const out = {};
  const walk = x => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(walk);
    if (Array.isArray(x.ads)) x.ads.forEach(a => { if (a && a.id) out[a.id] = a; });
    Object.values(x).forEach(walk); };
  walk(body);
  return out;
};

await ok('each ad in the Meta tree carries its own status from ads.status (null when never synced, never invented)', async () => {
  const body = await paid(env());
  const ads = adsOf(body);
  assert.deepEqual(Object.keys(ads).sort(), ['a1', 'a2', 'a3', 'a4'], JSON.stringify(body).slice(0, 400));
  assert.equal(ads.a1.status, 'ACTIVE');
  assert.equal(ads.a2.status, 'PAUSED');
  assert.equal(ads.a3.status, 'PENDING_REVIEW');
  assert.equal(ads.a4.status, null);
});

console.log(`${n} passed, ${bad} failed`);
if (bad) process.exitCode = 1;
