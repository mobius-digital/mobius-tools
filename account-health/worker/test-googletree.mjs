/* Offline checks for GET /api/google/ads-tree (src/google.js adsTree, 2026-12-06): Ads > Google > Campaigns opens each
 * campaign onto its ad groups and ads (and a Performance Max campaign onto its asset groups). Every row carries its
 * campaign id; a part Google refuses never sinks the rest and is not kept; the route is wired and team only.
 * Google Ads is mocked; nothing leaves the machine.
 *   node test-googletree.mjs      (from account-health/worker) */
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

const seen = { gaql: [] };
let refuseAds = false;
const R = (j, s = 200) => new Response(JSON.stringify(j), { status: s, headers: { 'content-type': 'application/json' } });
const M = (cost, conv = 0, value = 0) => ({ costMicros: String(cost * 1e6), clicks: '10', impressions: '100', conversions: conv, conversionsValue: value });
globalThis.fetch = async (url, init = {}) => {
  const u = String(url), body = init.body && /^\s*[{[]/.test(String(init.body)) ? JSON.parse(init.body) : null;
  if (u.startsWith('https://oauth2.googleapis.com/token')) return R({ access_token: 'tok', expires_in: 3600 });
  if (u.includes('googleads.googleapis.com') && u.endsWith(':search')) {
    const q = body.query; seen.gaql.push(q);
    assert.match(q, /segments\.date BETWEEN '2026-11-21' AND '2026-11-27' AND metrics\.cost_micros > 0/);
    if (/FROM ad_group_ad/.test(q)) {
      if (refuseAds) return R({ error: { message: 'bad', details: [{ errors: [{ message: 'Ads are not readable.', errorCode: { authorizationError: 'DENIED' } }] }] } }, 400);
      return R({ results: [
        { campaign: { id: '111' }, adGroup: { id: '5001' }, adGroupAd: { status: 'ENABLED', adStrength: 'EXCELLENT', ad: { id: '9001', type: 'RESPONSIVE_SEARCH_AD', responsiveSearchAd: { headlines: [{ text: 'Test Golf Official' }, { text: 'Free Fitting' }, { text: 'Shop Wedges' }, { text: 'Fourth' }] } } }, metrics: M(300, 20, 2000) },
        { campaign: { id: '111' }, adGroup: { id: '5001' }, adGroupAd: { status: 'PAUSED', adStrength: 'AD_STRENGTH_UNSPECIFIED', ad: { id: '9002', type: 'RESPONSIVE_SEARCH_AD', responsiveSearchAd: { headlines: [{ text: 'Old line' }] } } }, metrics: M(20) }] });
    }
    if (/FROM ad_group WHERE/.test(q)) return R({ results: [
      { campaign: { id: '111' }, adGroup: { id: '5001', name: 'Brand', status: 'ENABLED', type: 'SEARCH_STANDARD' }, metrics: M(320, 20, 2000) },
      { campaign: { id: '111' }, adGroup: { id: '5002', name: 'Brand misspellings', status: 'PAUSED', type: 'SEARCH_STANDARD' }, metrics: M(15) }] });
    if (/FROM asset_group/.test(q)) return R({ results: [{ campaign: { id: '222' }, assetGroup: { id: '7001', name: 'Holiday gifts', status: 'ENABLED', adStrength: 'GOOD' }, metrics: M(900, 30, 2700) }] });
    throw new Error('unexpected GAQL ' + q);
  }
  throw new Error('unexpected fetch ' + u);
};

const G = await import('./src/google.js');
G.useFetch(globalThis.fetch);
let n = 0, bad = 0;
const check = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n      ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n      ')); } };

await check('ad groups, ads and asset groups, each with its campaign id (and the ad its ad group id), Google\'s own count', async () => {
  const t = await G.adsTree(env, 'brand_x', '2026-11-21', '2026-11-27');
  assert.equal(t.error, undefined, t.error);
  assert.equal(seen.gaql.length, 3, 'three reads');
  assert.deepEqual(t.groups.map(g => [g.id, g.campaign_id, g.name, g.status, g.spend]), [['5001', '111', 'Brand', 'ENABLED', 320], ['5002', '111', 'Brand misspellings', 'PAUSED', 15]]);
  assert.deepEqual(t.ads.map(a => [a.id, a.campaign_id, a.group_id, a.status]), [['9001', '111', '5001', 'ENABLED'], ['9002', '111', '5001', 'PAUSED']]);
  assert.deepEqual(t.ads[0].headlines, ['Test Golf Official', 'Free Fitting', 'Shop Wedges'], 'the first three headlines');
  assert.equal(t.ads[0].strength, 'excellent'); assert.equal(t.ads[1].strength, null, 'an unspecified strength says nothing');
  assert.equal(t.ads[0].conversions, 20); assert.equal(t.ads[0].value, 2000);
  assert.deepEqual(t.asset_groups.map(g => [g.id, g.campaign_id, g.name, g.spend]), [['7001', '222', 'Holiday gifts', 900]]);
  assert.deepEqual(t.cut, { groups: false, ads: false, asset_groups: false });
  assert.equal(t.customer, '1234567890');
});
await check('kept an hour: a second read in the same window asks Google nothing', async () => {
  const before = seen.gaql.length;
  const t = await G.adsTree(env, 'brand_x', '2026-11-21', '2026-11-27');
  assert.equal(seen.gaql.length, before); assert.ok(t.cached_at); assert.equal(t.groups.length, 2);
});
await check('a refused part comes back as its own error, the rest answers, and the answer is not kept', async () => {
  db.exec(`DELETE FROM settings WHERE key LIKE 'gadtr:%'`);
  refuseAds = true;
  const t = await G.adsTree(env, 'brand_x', '2026-11-21', '2026-11-27');
  assert.equal(t.ads.length, 0); assert.match(t.ads_error, /Ads are not readable/);
  assert.equal(t.groups.length, 2); assert.equal(t.asset_groups.length, 1);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM settings WHERE key LIKE 'gadtr:%'`).get().n, 0, 'not kept');
  refuseAds = false;
});
await check('no dates or a malformed date: the last 7 full days, never raw text in the GAQL', async () => {
  const now = Date.parse('2026-12-06T18:00:00Z');
  assert.deepEqual(G.adsWindow(null, undefined, now), ['2026-11-29', '2026-12-05']);
  assert.deepEqual(G.adsWindow('', "2026-12-01' OR 1=1", now), ['2026-11-29', '2026-12-05']);
  assert.deepEqual(G.adsWindow('2026-11-01', '2026-11-30', now), ['2026-11-01', '2026-11-30']);
  assert.deepEqual(G.adsWindow('2026-11-30', '2026-11-01', now), ['2026-11-01', '2026-11-30']);
  const src = fs.readFileSync(path.join(here, 'src', 'google.js'), 'utf8');
  for (const f of ['adsReport', 'adsAds', 'adsTree', 'adsTerms']) assert.ok(new RegExp(`export async function ${f}\\(env, act, from, to\\) \\{\\r?\\n  \\[from, to\\] = adsWindow\\(from, to\\);`).test(src), f);
});

await check('a brand with no Google Ads customer id: not_linked, no read', async () => {
  const before = seen.gaql.length;
  const t = await G.adsTree(env, 'brand_y', '2026-11-21', '2026-11-27');
  assert.equal(t.error, 'not_linked'); assert.equal(seen.gaql.length, before);
});
await check('the route: GET /api/google/ads-tree in the Google block (admin), never on the client allowlist', async () => {
  const src = fs.readFileSync(path.join(here, 'src', 'worker.js'), 'utf8');
  const block = src.slice(src.indexOf("if (path.startsWith('/api/google/')) {"), src.indexOf("return json({ error: 'unknown google route' }, 404);"));
  assert.match(block, /if \(!\(await isAdmin\(request, env\)\)\) return json\(\{ error: 'unauthorized' \}, 401\);/);
  assert.match(block, /path === '\/api\/google\/ads-tree'\) return json\(await adsTree\(env, act, q\('from'\), q\('to'\)\)\)/);
  const { CLIENT_RULES } = await import('./src/brandguard.js');
  assert.ok(!CLIENT_RULES.some(r => r.p === '/api/google/ads-tree' || (r.re && r.re.test('/api/google/ads-tree'))), 'team only');
});
await check('no write here: the tree read never calls a mutate', async () => {
  assert.ok(seen.gaql.every(q => /^SELECT /.test(q)));
  const fn = fs.readFileSync(path.join(here, 'src', 'google.js'), 'utf8');
  const body = fn.slice(fn.indexOf('export async function adsTree'), fn.indexOf('/** The top 50 search terms'));
  assert.ok(!/mutate/.test(body));
});

console.log(`\n${n} passed, ${bad} failed`);
if (bad) process.exit(1);
