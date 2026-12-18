/* Offline checks for GET /api/google/ads-credit (src/google.js adsCredit, audit 2026-12-06): Ads > Google showed "No
 * data" on every campaign row because Triple Whale files Google credit under AD ids and nothing mapped them to
 * campaigns. Ad ids are summed for the window and model, mapped to their campaign by one GAQL read by id (kept for
 * a day per miss), clicks with no ad id stay their own total, a refused lookup is a failed read (review of PR #540).
 * Google Ads is mocked.
 *   node test-googlecredit.mjs      (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const db = new DatabaseSync(':memory:');
const bindSql = sql => { let hi = 0; return sql.replace(/\?(\d*)/g, (_, n) => { if (n) { hi = Math.max(hi, +n); return ':p' + n; } hi++; return ':p' + hi; }); };
const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : v]).filter(([k]) => used.has(k))); };
const DB = { prepare(sql) { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { const r = st().run(vals(args, sql)); return { meta: { changes: r.changes } }; } }; } };
const load = f => { for (const st of fs.readFileSync(f, 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (st.trim()) db.exec(st); } catch { /* re-applied */ } } };
load(path.join(root, 'profit', 'worker', 'schema.sql'));
load(path.join(root, 'profit', 'worker', 'migrations', 'brand-001.sql'));
load(path.join(here, 'schema.sql'));
const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = { DB, GOOGLE_ADS_MCC: '5566468199', GOOGLE_SA_KEY: JSON.stringify({ client_email: 'sa@x.iam', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }) };
db.exec(`INSERT INTO brands (id, slug, name, status, currency, tz, source) VALUES ('brand_x', 'x', 'Test Golf', 'active', 'USD', 'America/Chicago', 'locus'), ('brand_y', 'y', 'Bare Co', 'active', 'USD', 'America/Chicago', 'locus')`);
db.exec(`INSERT INTO connections (id, brand_id, kind, external_id, is_primary, source) VALUES ('gads:1', 'brand_x', 'google_ads', '1234567890', 1, 'locus')`);
db.exec(`CREATE TABLE IF NOT EXISTS tw_ad_attr (act_id TEXT NOT NULL, ad_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL, platform TEXT, revenue REAL NOT NULL DEFAULT 0, orders REAL NOT NULL DEFAULT 0, PRIMARY KEY (act_id, ad_id, date, model))`);
const A = (ad, date, rev, ord, platform = 'google', model = 'lastPlatformClick') => db.prepare(`INSERT INTO tw_ad_attr VALUES (?, ?, ?, ?, ?, ?, ?)`).run('brand_x', ad, date, model, platform, rev, ord);
/* two search ads in one campaign, an ad stored with its platform prefix, a PMax click with no ad id, an ad Google no
   longer knows, then rows that must not count: another platform, another model, outside the window */
A('9001', '2026-11-22', 1000, 10); A('9001', '2026-11-23', 500, 5); A('9002', '2026-11-23', 100, 1);
A('google:9100', '2026-11-24', 300, 3);
A('google:(no ad)', '2026-11-25', 700, 7);
A('9999', '2026-11-25', 50, 1);
A('meta1', '2026-11-25', 999, 9, 'meta');
A('9001', '2026-11-26', 999, 9, 'google', 'firstClick');
A('9001', '2026-11-10', 999, 9);

const seen = { gaql: [] };
let pmaxCount = 1, gaqlFail = false;
const R = (j, s = 200) => new Response(JSON.stringify(j), { status: s, headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (url, init = {}) => {
  const u = String(url), body = init.body && /^\s*[{[]/.test(String(init.body)) ? JSON.parse(init.body) : null;
  if (u.startsWith('https://oauth2.googleapis.com/token')) return R({ access_token: 'tok', expires_in: 3600 });
  if (u.includes('googleads.googleapis.com') && u.endsWith(':search')) {
    const q = body.query; seen.gaql.push(q);
    if (/FROM ad_group_ad WHERE ad_group_ad\.ad\.id IN/.test(q)) {
      if (gaqlFail) return R({ error: { code: 429, message: 'Resource has been exhausted', status: 'RESOURCE_EXHAUSTED' } }, 429);
      const ids = /IN \(([^)]*)\)/.exec(q)[1].split(',');
      const camp = { 9001: '111', 9002: '111', 9100: '333' };
      return R({ results: ids.filter(i => camp[i]).map(i => ({ adGroupAd: { ad: { id: i } }, campaign: { id: camp[i] } })) });
    }
    if (/FROM campaign WHERE/.test(q)) return R({ results: [
      { campaign: { id: '111', name: 'Brand', status: 'ENABLED', advertisingChannelType: 'SEARCH' }, campaignBudget: {}, metrics: { costMicros: '300000000' } },
      ...Array.from({ length: pmaxCount }, (_, i) => ({ campaign: { id: String(222 + i * 1000), name: 'PMax ' + i, status: 'ENABLED', advertisingChannelType: 'PERFORMANCE_MAX' }, campaignBudget: {}, metrics: { costMicros: '900000000' } }))] });
    if (/FROM customer WHERE/.test(q)) return R({ results: [] });
    throw new Error('unexpected GAQL ' + q);
  }
  throw new Error('unexpected fetch ' + u);
};

const G = await import('./src/google.js');
G.useFetch(globalThis.fetch);
let n = 0, bad = 0;
const check = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n      ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n      ')); } };

await check('Triple Whale credit lands on each campaign through its ad ids (the join the page could not make)', async () => {
  const c = await G.adsCredit(env, 'brand_x', '2026-11-21', '2026-11-27', 'lastPlatformClick');
  assert.equal(c.error, undefined, c.error);
  const by = Object.fromEntries(c.campaigns.map(x => [x.id, x]));
  assert.deepEqual([by['111'].revenue, by['111'].purchases], [1600, 16], 'two ads of one campaign summed; other platform, model and dates left out');
  assert.deepEqual([by['333'].revenue, by['333'].purchases], [300, 3], 'a google:<id> row is the same ad');
  assert.equal(by['222'], undefined, 'no ad id is never put on the Performance Max campaign (Search clicks arrive without one too)');
  assert.deepEqual(c.no_ad, { revenue: 700, purchases: 7 }, 'the no-ad clicks are their own total');
  assert.equal(c.no_ad_to, undefined);
  assert.deepEqual(c.rest, { revenue: 50, purchases: 1, unknown_ads: 1 }, 'an ad Google does not know stays apart');
  assert.deepEqual(c.total, { revenue: 2650, purchases: 27 });
  assert.ok(seen.gaql.some(q => /ad_group_ad\.ad\.id IN \(/.test(q) && !/segments\.date/.test(q)), 'the map read has no date filter');
});
const mapReads = () => seen.gaql.filter(q => /ad\.id IN/.test(q));
await check('the ad to campaign map is kept: a second read the same day asks Google for nothing new', async () => {
  const before = mapReads().length;
  await G.adsCredit(env, 'brand_x', '2026-11-21', '2026-11-27', 'lastPlatformClick');
  assert.equal(mapReads().length, before, 'no new map read; a miss is remembered for the day');
  const map = JSON.parse(db.prepare(`SELECT value FROM settings WHERE key LIKE 'gadmap:brand_x:%'`).get().value);
  assert.equal('9999' in map, false, 'a miss is never stored in the map for good');
  const miss = JSON.parse(db.prepare(`SELECT value FROM settings WHERE key LIKE 'gadmiss:brand_x:%'`).get().value);
  assert.ok(miss['9999'] > 0, 'the miss carries the time it was asked');
});
await check('review of PR #540: a miss is asked again after a day, and found then', async () => {
  const k = db.prepare(`SELECT key FROM settings WHERE key LIKE 'gadmiss:brand_x:%'`).get().key;
  db.prepare(`UPDATE settings SET value = ? WHERE key = ?`).run(JSON.stringify({ 9999: Date.now() - 25 * 3600e3 }), k);
  const before = mapReads().length;
  let c = await G.adsCredit(env, 'brand_x', '2026-11-21', '2026-11-27', 'lastPlatformClick');
  assert.equal(mapReads().length, before + 1);
  assert.match(mapReads().at(-1), /IN \(9999\)/, 'only the stale miss is asked');
  assert.deepEqual(c.rest, { revenue: 50, purchases: 1, unknown_ads: 1 }, 'still unknown: stays apart, retried tomorrow');
  /* an old map that kept the miss as '' for good is asked again too */
  const mk = db.prepare(`SELECT key FROM settings WHERE key LIKE 'gadmap:brand_x:%'`).get().key;
  const map = JSON.parse(db.prepare(`SELECT value FROM settings WHERE key = ?`).get(mk).value); map['9999'] = '';
  db.prepare(`UPDATE settings SET value = ? WHERE key = ?`).run(JSON.stringify(map), mk);
  db.prepare(`DELETE FROM settings WHERE key = ?`).run(k);
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = init && init.body && /^\s*[{[]/.test(String(init.body)) ? JSON.parse(init.body) : null;
    if (body && /ad_group_ad\.ad\.id IN \(9999\)/.test(body.query)) { seen.gaql.push(body.query); return R({ results: [{ adGroupAd: { ad: { id: '9999' } }, campaign: { id: '111' } }] }); }
    return real(url, init);
  };
  G.useFetch(globalThis.fetch);
  c = await G.adsCredit(env, 'brand_x', '2026-11-21', '2026-11-27', 'lastPlatformClick');
  globalThis.fetch = real; G.useFetch(real);
  const by = Object.fromEntries(c.campaigns.map(x => [x.id, x]));
  assert.deepEqual([by['111'].revenue, by['111'].purchases], [1650, 17], 'found the next time: lands on its campaign');
  assert.equal(c.rest, null);
  assert.deepEqual(c.total, { revenue: 2650, purchases: 27 });
});
await check('review of PR #540: a refused ad lookup is a failed read, never zeros on every campaign', async () => {
  db.exec(`DELETE FROM settings WHERE key LIKE 'gadmap:%' OR key LIKE 'gadmiss:%'`);
  gaqlFail = true;
  const c = await G.adsCredit(env, 'brand_x', '2026-11-21', '2026-11-27', 'lastPlatformClick');
  gaqlFail = false;
  assert.match(c.error || '', /Google did not answer the ad lookup/);
  assert.ok(c.map_error);
  assert.equal(c.campaigns, undefined, 'no campaign rows to read as $0');
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM settings WHERE key LIKE 'gadmap:%' OR key LIKE 'gadmiss:%'`).get().n, 0, 'nothing kept from a failed lookup');
});
await check('the platform model and a bad model: no credit read; no Google link: not_linked', async () => {
  assert.equal((await G.adsCredit(env, 'brand_x', '2026-11-21', '2026-11-27', 'platform')).platform, true);
  assert.equal((await G.adsCredit(env, 'brand_x', '2026-11-21', '2026-11-27', "x' OR 1")).error, 'unknown model');
  assert.equal((await G.adsCredit(env, 'brand_y', '2026-11-21', '2026-11-27', 'lastPlatformClick')).error, 'not_linked');
});
await check('creditByCampaign is pure: empty in, empty out', async () => {
  const c = G.creditByCampaign(new Map(), {});
  assert.deepEqual(c.campaigns, []); assert.equal(c.rest, null); assert.equal(c.no_ad, null); assert.deepEqual(c.total, { revenue: 0, purchases: 0 });
  const d = G.creditByCampaign(new Map([['1', { rev: 10, ord: 1 }]]), { 1: '5' }, { rev: 3, ord: 1 });
  assert.deepEqual(d.no_ad, { revenue: 3, purchases: 1 }); assert.deepEqual(d.total, { revenue: 13, purchases: 2 });
});
await check('creditByCampaign also sends each ad\'s own credit, biggest first, with its campaign when known', async () => {
  const c = G.creditByCampaign(new Map([['1', { rev: 10, ord: 1 }], ['2', { rev: 40.004, ord: 2 }], ['3', { rev: 5, ord: 1 }]]), { 1: '5', 2: '5' });
  assert.deepEqual(c.ads, [{ id: '2', campaign_id: '5', revenue: 40, purchases: 2 }, { id: '1', campaign_id: '5', revenue: 10, purchases: 1 }, { id: '3', campaign_id: null, revenue: 5, purchases: 1 }]);
  assert.deepEqual(G.creditByCampaign(new Map(), {}).ads, []);
});
await check('Performance Max: a no-ad click that named its campaign goes on that campaign (12-18, Radhesh)', async () => {
  const c = G.creditByCampaign(new Map([['1', { rev: 10, ord: 1 }]]), { 1: '5' }, { rev: 3, ord: 1 }, new Map([['77', { rev: 200, ord: 4 }], ['5', { rev: 1, ord: 1 }]]));
  assert.deepEqual(c.campaigns, [{ id: '77', revenue: 200, purchases: 4 }, { id: '5', revenue: 11, purchases: 2 }]);
  assert.deepEqual(c.total, { revenue: 214, purchases: 7 });
});
await check('the route is wired in the Google block and open to a client for its own brand (like /api/google/ads)', async () => {
  const src = fs.readFileSync(path.join(here, 'src', 'worker.js'), 'utf8');
  const block = src.slice(src.indexOf("if (path.startsWith('/api/google/')) {"), src.indexOf("return json({ error: 'unknown google route' }, 404);"));
  assert.match(block, /path === '\/api\/google\/ads-credit'\) return json\(await adsCredit\(env, act, q\('from'\), q\('to'\), q\('model'\)\)\)/);
  const { CLIENT_RULES } = await import('./src/brandguard.js');
  assert.ok(CLIENT_RULES.some(r => r.p === '/api/google/ads-credit' && r.m === 'GET'));
});

console.log(`\n${n} passed, ${bad} failed`);
if (bad) process.exit(1);
