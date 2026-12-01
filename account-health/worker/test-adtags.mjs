/* Offline checks for the ad tag standard (src/adtags.js, Locus own tracking 1/5): parse and merge, the four tag
 * states, the meta_url_tags write (propose, apply, undo), the staged apply caps, Google's account suffix and TikTok's
 * read only check. In-memory SQLite, Graph, Google Ads and TikTok mocked, no secrets, no network.
 *   node test-adtags.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const db = new DatabaseSync(':memory:');
const load = f => { for (const st of fs.readFileSync(f, 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (st.trim()) db.exec(st); } catch { /* re-applied ALTER */ } } };
load(path.join(here, 'schema.sql'));
for (const f of ['brand-001.sql', 'brand-002.sql', 'brand-003.sql', 'brand-004.sql', 'brand-005.sql']) load(path.join(root, 'profit', 'worker', 'migrations', f));
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]));
const DB = {
  prepare(sql) {
    let args = [];
    const st = () => db.prepare(bindSql(sql));
    return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args)) || null; },
      async all() { return { results: st().all(vals(args)) }; }, async run() { const r = st().run(vals(args)); return { meta: { changes: r.changes } }; } };
  },
};

/* ---------------- one made up brand with one Meta account and one Google Ads customer ---------------- */
const ACT = 'act_111', BRAND = 'brand_north_kites';
db.exec(`INSERT INTO accounts (act_id, name, currency, tz) VALUES ('${ACT}', 'North Kites', 'USD', 'America/Chicago')`);
db.exec(`INSERT INTO brands (id, slug, name, status, currency, tz, legacy_key, source) VALUES ('${BRAND}', 'north_kites', 'North Kites', 'active', 'USD', 'America/Chicago', '${ACT}', 'locus')`);
db.exec(`INSERT INTO connections (id, brand_id, kind, external_id, is_primary, source) VALUES ('m1', '${BRAND}', 'meta', '${ACT}', 1, 'locus'), ('g1', '${BRAND}', 'google_ads', '123-456-7890', 1, 'locus')`);

const at = await import('./src/adtags.js');
const mw = await import('./src/metawrite.js');
const OLD_TW = 'utm_source=facebook&utm_medium=paid&utm_campaign={{campaign.name}}&utm_term={{adset.name}}&utm_content={{ad.name}}&tw_source={{site_source_name}}&tw_adid={{ad.id}}';

/* ---------------- a tiny Meta ---------------- */
const objs = {}, creatives = {};
const sets = { 5001: 'ACTIVE', 5002: 'ACTIVE', 5003: 'LEARNING', 5004: 'ACTIVE', 5005: 'ACTIVE' };
let n = 0;
function ad(id, set, { tags = '', link = 'https://example.com/kite', status = 'ACTIVE', story = true, refuse = false, swapFail = false, afsTags = '' } = {}) {
  const cid = 'CR' + id;
  creatives[cid] = { id: cid, name: 'cr ' + id, url_tags: tags || undefined, effective_object_story_id: story ? 'PAGE1_' + id : undefined, object_story_spec: { page_id: 'PAGE1', link_data: { link } },
    ...(afsTags ? { asset_feed_spec: { link_urls: [{ website_url: link, url_tags: afsTags }] } } : {}), _refuse: refuse };
  objs[id] = { id: String(id), name: 'Ad ' + id, status, effective_status: status, adset_id: String(set), campaign_id: '4001', account_id: '111', creative: cid, _swapFail: swapFail };
}
ad(9997001, 5001);                                            // untagged
ad(9997002, 5001, { tags: 'utm_source=fb&trybe_adid=ab12cd34' });   // partial, keeps trybe_adid
ad(9997003, 5002, { tags: OLD_TW });                          // legacy
ad(9997004, 5002, { tags: at.metaTags() });                   // standard
ad(9997005, 5002, { link: 'https://example.com/kite?utm_source=x' }); // partial by its link
ad(9997006, 5003);                                            // untagged, ad set in Learning
ad(9997007, 5005, { refuse: true });                          // Meta refuses (a creator partnership)
for (const id of [9997011, 9997012, 9997013, 9997014]) ad(id, 5004);   // 4 untagged in one set: the per set cap
for (const id of [9997021, 9997022, 9997023, 9997024, 9997025, 9997026, 9997027, 9997028]) ad(id, 5000 + (id % 3) + 6);  // more sets: the per call cap
for (const id of [9997021, 9997022, 9997023, 9997024, 9997025, 9997026, 9997027, 9997028]) sets[objs[id].adset_id] = 'ACTIVE';
ad(9997030, 5001, { status: 'PAUSED' });                      // not live: never listed
ad(9997031, 5009);                                            // its ad set's Learning state cannot be read
ad(9997032, 5010, { swapFail: true });                        // the creative swap itself throws
ad(9997033, 5011);
ad(9997034, 5012);                                            // undone writes still count toward its ad set
ad(9997035, 5013, { afsTags: at.metaTags() });                // standard tags only in asset_feed_spec
ad(9997036, 5014, { refuse: 'rate' });                        // Meta refuses for a rate limit: an error, not a lock
for (const id of [9997041, 9997042, 9997043, 9997044]) ad(id, 5015);   // two cards for one ad set (the apply guard)
ad(9997045, 5016);                                            // the Change Log write fails after the swap
for (const s of [5010, 5011, 5012, 5013, 5014, 5015, 5016]) sets[s] = 'ACTIVE';
const gets = [];
let lastAdsQuery = null;

const posts = [];
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const adOut = (o, fields) => {
  const c = creatives[o.creative];
  const out = { id: o.id, name: o.name, status: o.status, effective_status: o.effective_status, adset_id: o.adset_id, campaign_id: o.campaign_id, account_id: o.account_id, adset: { id: o.adset_id, name: 'Set ' + o.adset_id } };
  out.creative = /creative\{id\}/.test(fields || '') ? { id: c.id } : Object.fromEntries(Object.entries(c).filter(([k, v]) => !k.startsWith('_') && v !== undefined));
  return out;
};
async function graph(url, init = {}) {
  const u = new URL(url);
  const p = u.pathname.replace('/v23.0/', '');
  if ((init.method || 'GET') === 'POST') {
    const b = Object.fromEntries(new URLSearchParams(init.body));
    delete b.access_token;
    posts.push({ path: p, body: b });
    if (p === `${ACT}/adcreatives`) {
      const src = Object.values(creatives).find(c => c.effective_object_story_id === b.object_story_id);
      if (src && src._refuse === 'rate') return J({ error: { message: 'User request limit reached' } }, 400);
      if (src && src._refuse) return J({ error: { message: 'Invalid parameter', error_user_msg: 'This ad is a creator partnership ad and cannot be edited.' } }, 400);
      if (b.execution_options) return J({ success: true });
      const id = 'CRN' + (++n);
      creatives[id] = { id, name: b.name, url_tags: b.url_tags, effective_object_story_id: b.object_story_id, object_story_spec: src ? src.object_story_spec : {} };
      return J({ id });
    }
    const o = objs[p];
    if (!o) return J({ error: { message: 'Unsupported post request' } }, 400);
    if (b.creative && o._swapFail) return J({ error: { message: 'An unknown error occurred' } }, 500);
    /* a creative swap sends the ad back through review, like Meta does */
    if (b.creative) { o.creative = JSON.parse(b.creative).creative_id; o.effective_status = 'PENDING_REVIEW'; }
    return J({ success: true });
  }
  const q = Object.fromEntries(u.searchParams);
  gets.push(p);
  if (p === 'me/permissions') return J({ data: [{ permission: 'ads_management', status: 'granted' }] });
  if (p === ACT) return J({ id: ACT, name: 'North Kites', user_tasks: ['MANAGE', 'ADVERTISE'] });
  if (p === `${ACT}/ads`) {
    lastAdsQuery = q;
    const flt = q.filtering ? JSON.parse(q.filtering) : [];
    let rows = Object.values(objs);
    for (const f of flt) if (f.field === 'effective_status') rows = rows.filter(o => f.value.includes(o.effective_status));
    return J({ data: rows.map(o => adOut(o, q.fields)) });
  }
  if (sets[p]) return J({ id: p, learning_stage_info: { status: sets[p] === 'LEARNING' ? 'LEARNING' : 'SUCCESS' } });
  const o = objs[p];
  if (!o) return J({ error: { message: `Unsupported get request. Object with ID '${p}' does not exist` } }, 400);
  return J(adOut(o, q.fields));
}
const d = {
  getSetting: async (env, k) => (await env.DB.prepare('SELECT value FROM settings WHERE key = ?1').bind(k).first())?.value ?? null,
  putSetting: async (env, k, v) => env.DB.prepare('INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, typeof v === 'string' ? v : JSON.stringify(v)).run(),
  listAccounts: async env => (await env.DB.prepare('SELECT * FROM brand_accounts').all()).results,
  xfetch: async (url, init) => graph(String(url), init),
};

/* ---------------- Google Ads and TikTok ---------------- */
const gcalls = [];
let gSuffix = '', gCamps = [];
const googleMock = async (url, init = {}) => {
  const s = String(url);
  if (s.startsWith('https://oauth2.googleapis.com/token')) return J({ access_token: 'gtok', expires_in: 3600 });
  const body = init.body ? JSON.parse(init.body) : null;
  gcalls.push({ url: s, body });
  if (s.endsWith('/googleAds:search')) {
    if (/FROM customer/.test(body.query)) return J({ results: [{ customer: { finalUrlSuffix: gSuffix || undefined, autoTaggingEnabled: true } }] });
    if (/FROM campaign/.test(body.query)) return J({ results: gCamps.map(c => ({ campaign: c })) });
  }
  if (s.endsWith('/customers/1234567890:mutate')) { if (!body.validateOnly) gSuffix = body.operation.update.finalUrlSuffix; return J({ result: { resourceName: 'customers/1234567890' } }); }
  return J({ error: { message: 'not mocked ' + s } }, 404);
};
(await import('./src/asana-brand.js')).useFetch(googleMock);
(await import('./src/google.js')).useFetch(googleMock);
const ttCalls = [];
(await import('./src/tiktok.js')).useFetch(async url => { ttCalls.push(String(url)); return J({ code: 0, data: { list: [] } }); });

const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = { DB, META_TOKEN: 'mt', GOOGLE_SA_KEY: JSON.stringify({ client_email: 'sa@x.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }) };
const OWNER = { who: 'owner@example.com' };
const writes = () => db.prepare(`SELECT * FROM p_meta_write WHERE action = 'meta_url_tags' AND undone IS NULL`).all();

const checks = [];
async function check(name, fn) { try { await fn(); checks.push({ name, pass: true }); console.log('PASS ', name); } catch (e) { checks.push({ name, pass: false, error: e.message }); console.log('FAIL ', name, '\n      ' + e.message); } }

await check('the standard: ad id in utm_content and lc_adid, Triple Whale tags kept, one constant flips D1', () => {
  const m = at.parseTags(at.META_TAGS);
  assert.equal(m.get('utm_content'), '{{ad.id}}'); assert.equal(m.get('lc_adid'), '{{ad.id}}'); assert.equal(m.get('tw_adid'), '{{ad.id}}');
  assert.equal(at.utmContentIsId, true);
  assert.ok(!at.parseTags(at.metaTags({ keepTw: false })).has('tw_adid'));
  assert.equal(at.parseTags(at.GOOGLE_SUFFIX).get('utm_campaign'), '{campaignid}');
  assert.match(at.TIKTOK_TAGS, /__CID__/);
  const src = fs.readFileSync(path.join(here, 'src', 'adtags.js'), 'utf8');
  assert.match(src, /UNVERIFIED/); assert.ok(!new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(src), 'no em or en dash in adtags.js');
  assert.ok(src.split('\n').length < 400, 'adtags.js under 400 lines');
});

await check('parseTags and mergeTags: keep trybe_adid, replace utm_content, never a duplicate key', () => {
  assert.deepEqual([...at.parseTags('?a=1&b=2&a=3&&c')], [['a', '1'], ['b', '2'], ['c', '']]);
  const merged = at.mergeTags('utm_source=fb&utm_content={{ad.name}}&trybe_adid=ab12&utm_id=9&tw_adid={{ad.id}}');
  const m = at.parseTags(merged);
  assert.equal(m.get('trybe_adid'), 'ab12'); assert.equal(m.get('utm_id'), '9');
  assert.equal(m.get('utm_content'), '{{ad.id}}'); assert.equal(m.get('utm_source'), 'facebook');
  const keys = merged.split('&').map(x => x.split('=')[0]);
  assert.equal(keys.length, new Set(keys).size, 'no duplicate key');
  assert.ok(!at.parseTags(at.mergeTags('tw_adid={{ad.id}}', at.metaTags({ keepTw: false }))).has('tw_adid'), 'keepTw false drops ours');
});

await check('metaTagState: standard, legacy, partial, untagged, and a hard-coded ?utm_ in the link', () => {
  assert.equal(at.metaTagState(at.META_TAGS, 'https://x.com'), 'standard');
  assert.equal(at.metaTagState(OLD_TW, 'https://x.com'), 'legacy');
  assert.equal(at.metaTagState('utm_source=fb', 'https://x.com'), 'partial');
  assert.equal(at.metaTagState('', 'https://x.com/p?utm_source=ig&utm_medium=paid'), 'partial');
  assert.equal(at.metaTagState('', 'https://x.com/p?ref=1'), 'untagged');
  assert.equal(at.metaTagState(at.META_TAGS, 'https://x.com/p?utm_source=ig'), 'partial', 'a link with our keys is never standard');
  assert.equal(at.metaTagState(at.META_TAGS, 'https://x.com/p?ref=1'), 'standard', 'other link keys are fine');
  assert.equal(at.metaTagState('', ''), 'untagged');
});

await check('metaTagCheck lists live ads only, with state, ad set and counts', async () => {
  const r = await at.metaTagCheck(env, d, BRAND);
  assert.equal(r.connected, true);
  assert.ok(!r.rows.some(x => x.id === '9997030'), 'a paused ad is not listed');
  const st = Object.fromEntries(r.rows.map(x => [x.id, x.state]));
  assert.equal(st['9997001'], 'untagged'); assert.equal(st['9997002'], 'partial'); assert.equal(st['9997003'], 'legacy'); assert.equal(st['9997004'], 'standard'); assert.equal(st['9997005'], 'partial');
  assert.equal(r.counts.live, r.rows.length); assert.equal(r.counts.standard, 2); assert.equal(r.counts.legacy, 1);
  assert.equal(r.rows.find(x => x.id === '9997001').adset, 'Set 5001');
  assert.equal(lastAdsQuery.limit, '100', 'pages of 100');
  assert.ok(JSON.parse(lastAdsQuery.filtering)[0].value.includes('PENDING_REVIEW'), 'ads in review are read too');
  assert.equal(r.rows.find(x => x.id === '9997005').link_utms, true);
  assert.equal(st['9997035'], 'standard', 'asset_feed_spec tags are read');
});

await check('meta_url_tags propose: before and after creative, the Learning warning, nothing written', async () => {
  const act = mw.metaActions(d).find(a => a.name === 'meta_url_tags');
  assert.ok(act, 'registered in metaActions');
  posts.length = 0;
  const p = await act.propose(env, { brand: BRAND, target: '9997002', reason: 'test' }, null, OWNER);
  assert.ok(!p.error, p.error);
  assert.equal(p.patch.old, 'CR9997002');
  assert.match(p.detail, /may re-enter Learning/);
  assert.match(p.patch.params.url_tags, /trybe_adid=ab12cd34/); assert.match(p.patch.params.url_tags, /lc_adid=\{\{ad\.id\}\}/);
  assert.equal(p.patch.params.object_story_id, 'PAGE1_9997002');
  assert.ok(posts.every(x => x.body.execution_options), 'only a validate_only post');
  assert.equal(writes().length, 0);
});

await check('meta_url_tags apply refuses when the creative changed since the card; undo restores the old creative', async () => {
  const act = mw.metaActions(d).find(a => a.name === 'meta_url_tags');
  const p = await act.propose(env, { brand: BRAND, target: '9997001', reason: 'test' }, null, OWNER);
  objs[9997001].creative = 'CR9997030';  // someone swapped it in Ads Manager
  const r1 = await act.apply(env, p.patch, null, OWNER);
  assert.match(r1.error || '', /changed creative since/);
  objs[9997001].creative = 'CR9997001';
  const r = await act.apply(env, p.patch, null, OWNER);
  assert.ok(r.ok, r.error);
  assert.notEqual(objs[9997001].creative, 'CR9997001');
  assert.match(creatives[objs[9997001].creative].url_tags, /utm_content=\{\{ad\.id\}\}/);
  const u = await mw.locusUndo(env, d, { act: BRAND, write: r.write }, OWNER);
  assert.ok(u.ok, u.error);
  assert.equal(objs[9997001].creative, 'CR9997001');
  assert.equal(objs[9997001].effective_status, 'PENDING_REVIEW', 'the swap sent it back through review');
  objs[9997001].effective_status = 'ACTIVE';
  db.exec(`DELETE FROM p_meta_write`);
});

await check('locusWrite kind url_tags: dry shows the change, writes nothing', async () => {
  posts.length = 0;
  const r = await mw.locusWrite(env, d, { act: BRAND, kind: 'url_tags', level: 'ad', object: '9997002', dry: true }, OWNER);
  assert.ok(r.ok && r.dry, r.error);
  assert.equal(r.step[0].field, 'url_tags');
  assert.ok(posts.every(x => x.body.execution_options));
});

await check('applyBatch: dry by default writes nothing, picks untagged and partial, never legacy or standard', async () => {
  posts.length = 0;
  const r = await at.applyBatch(env, d, { act: BRAND }, OWNER);
  assert.equal(r.dry, true);
  assert.equal(writes().length, 0); assert.ok(posts.every(x => x.body.execution_options), 'no real post');
  const ids = r.rows.map(x => x.id);
  assert.ok(!ids.includes('9997003') && !ids.includes('9997004'), 'legacy and standard untouched');
  assert.ok(ids.includes('9997001') && ids.includes('9997002') && ids.includes('9997005'));
});

await check('applyBatch caps: 10 per call, 3 per ad set per day, Learning skipped, a refused ad is locked and the batch goes on', async () => {
  const r = await at.applyBatch(env, d, { act: BRAND, dry: false }, OWNER);
  const by = Object.fromEntries(r.rows.map(x => [x.id, x]));
  assert.equal(by['9997006'].result, 'skipped'); assert.match(by['9997006'].why, /Learning/);
  assert.equal(by['9997007'].result, 'locked'); assert.match(by['9997007'].why, /creator partnership/);
  const set4 = r.rows.filter(x => x.adset_id === '5004');
  assert.equal(set4.filter(x => x.result === 'done').length, 3, '3 per ad set');
  assert.ok(set4.some(x => x.result === 'skipped' && /24 hours/.test(x.why)));
  assert.equal(r.rows.filter(x => x.result === 'done').length, 10, '10 per call');
  assert.ok(r.rows.some(x => x.result === 'later'));
  assert.equal(writes().length, 10);
  assert.ok(!r.rows.some(x => x.id === '9997003'), 'legacy untouched');
  assert.equal(by['9997005'].result, 'locked'); assert.match(by['9997005'].why, /Take the UTMs out of the link/);
  /* the tagged ads are in review now (not ACTIVE): their writes still count, so a second real run adds nothing to set 5004 */
  assert.equal(objs[9997011].effective_status, 'PENDING_REVIEW');
  const again = await at.applyBatch(env, d, { act: BRAND, dry: false, ids: ['9997014', '9997011'] }, OWNER);
  assert.equal(again.rows.length, 1, 'an ad in review is not picked');
  assert.equal(again.rows[0].id, '9997014'); assert.equal(again.rows[0].result, 'skipped');
  assert.equal(writes().length, 10);
});

await check('applyBatch: legacy only when asked; a real run needs a name', async () => {
  const r = await at.applyBatch(env, d, { act: BRAND, include_legacy: true, ids: ['9997003'] }, OWNER);
  assert.equal(r.rows[0].id, '9997003'); assert.equal(r.rows[0].result, 'ready');
  const none = await at.applyBatch(env, d, { act: BRAND, ids: ['9997003'] }, OWNER);
  assert.equal(none.rows.length, 0);
  const anon = await at.applyBatch(env, d, { act: BRAND, dry: false }, {});
  assert.match(anon.error, /Say who/);
});

await check('Google: suffix refused without adtagsGoogleOk; dry allowed; expect; validate sends validateOnly', async () => {
  gcalls.length = 0;
  const off = await at.googleSuffixWrite(env, d, BRAND, { dry: false }, OWNER);
  assert.match(off.error, /off for this brand/);
  assert.ok(!gcalls.some(c => /:mutate/.test(c.url)), 'no mutate');
  const dry = await at.googleSuffixWrite(env, d, BRAND, { dry: true }, OWNER);
  assert.ok(dry.ok && dry.dry); assert.equal(dry.after.final_url_suffix, at.GOOGLE_SUFFIX);
  await d.putSetting(env, `adtagsGoogleOk:${BRAND}`, '1');
  const stale = await at.googleSuffixWrite(env, d, BRAND, { dry: false, expect: { final_url_suffix: 'x=1' } }, OWNER);
  assert.ok(stale.stale);
  const plain = await at.googleSuffixWrite(env, d, BRAND, {}, OWNER);
  assert.ok(plain.dry, 'no dry key = a dry run');
  const noExpect = await at.googleSuffixWrite(env, d, BRAND, { dry: false }, OWNER);
  assert.match(noExpect.error, /Check the suffix first/);
  const v = await at.googleSuffixWrite(env, d, BRAND, { validate: true }, OWNER);
  assert.ok(v.validated);
  const m = gcalls.filter(c => /:mutate/.test(c.url));
  assert.equal(m.length, 1); assert.equal(m[0].body.validateOnly, true); assert.equal(m[0].body.operation.updateMask, 'final_url_suffix');
  assert.equal(gSuffix, '', 'validate changed nothing');
  assert.equal(gcalls.filter(c => /:mutate/.test(c.url)).length, 1, 'dry, stale and no-expect never mutate');
  await d.putSetting(env, `adtagc:${BRAND}:all`, '{"at":"x"}');
  const w = await at.googleSuffixWrite(env, d, BRAND, { dry: false, expect: { final_url_suffix: '' } }, OWNER);
  assert.ok(w.ok && w.write, w.error); assert.equal(gSuffix, at.GOOGLE_SUFFIX);
  assert.equal(await d.getSetting(env, `adtagc:${BRAND}:all`), null, 'the 15 minute check cache is dropped');
  const row = db.prepare(`SELECT * FROM p_ext_write WHERE id = ?`).get(w.write);
  assert.equal(JSON.parse(row.undo).suffix.value, '');
  const ext = await import('./src/extwrite.js');
  await import('./src/googlewrite.js');
  gSuffix = 'someone=else';
  const moved = await ext._test.UNDO.google(env, d, row, JSON.parse(row.undo), OWNER);
  assert.match(moved.error || '', /changed since/, 'undo refuses when the account no longer holds what we wrote');
  assert.equal(gSuffix, 'someone=else');
  gSuffix = at.GOOGLE_SUFFIX;
  const r = await ext._test.UNDO.google(env, d, row, JSON.parse(row.undo), OWNER);
  assert.ok(r.ok, r.error); assert.equal(gSuffix, '');
});

await check('Google check: campaign overrides listed, PMax and Shopping flagged', async () => {
  gSuffix = at.GOOGLE_SUFFIX;
  gCamps = [{ id: '1', name: 'Brand', advertisingChannelType: 'SEARCH' }, { id: '2', name: 'Search B', advertisingChannelType: 'SEARCH', finalUrlSuffix: 'utm_source=x' },
    { id: '3', name: 'PMax', advertisingChannelType: 'PERFORMANCE_MAX' }, { id: '4', name: 'Shop', advertisingChannelType: 'SHOPPING', trackingUrlTemplate: '{lpurl}?t=1' }];
  const g = await at.googleTagCheck(env, BRAND);
  assert.equal(g.state, 'ok');
  assert.deepEqual(g.overrides.map(x => x.id), ['2', '4']);
  assert.deepEqual(g.feed.map(x => x.id), ['3', '4']); assert.match(g.feed[0].note, /campaign-level credit only/i);
});

await check('TikTok: not connected gives the paste string and makes no call', async () => {
  ttCalls.length = 0;
  const t = await at.tiktokTagCheck(env, BRAND, d);
  assert.equal(t.connected, false); assert.equal(t.paste, at.TIKTOK_TAGS); assert.match(t.unverified, /not checked/);
  assert.equal(ttCalls.length, 0);
});

await check('new ads: meta_create_ad and meta_ad_copy send metaTags()', async () => {
  assert.equal(mw.TW_URL_TAGS, at.metaTags());
  const src = fs.readFileSync(path.join(here, 'src', 'metawrite.js'), 'utf8');
  assert.match(src, /const extra = \{ url_tags: TW_URL_TAGS \}/);
  assert.match(src, /url_tags: c\.url_tags \|\| TW_URL_TAGS/);
});

await check('the nightly snapshot and the cached check', async () => {
  const s = await at.tagSnapshot(env, { ...d, listAccounts: async () => [{ act_id: BRAND, name: 'North Kites', meta_act: ACT }], canAfford: () => true });
  assert.equal(s.done.length, 1);
  const snap = JSON.parse(await d.getSetting(env, `adtags:${BRAND}`));
  assert.ok(snap.meta.live > 0); assert.equal(snap.google.state, 'ok'); assert.equal(snap.tiktok.connected, false);
  const c1 = await at.tagCheck(env, d, BRAND, 'meta');
  assert.equal(c1.cached, false); assert.ok(c1.snapshot);
  const c2 = await at.tagCheck(env, d, BRAND, 'meta');
  assert.equal(c2.cached, true);
});

await check('routes: team reads, the owner applies, a client is refused, apply is dry unless dry: false', async () => {
  const json = (o, status = 200) => ({ status, o });
  const h = (owner, client = false) => ({ isAdmin: async () => true, isOwner: async () => owner, isClient: () => client, sessionEmail: async () => null, brandsFor: async () => null,
    resolveBrandId: async (e, x) => x, listAccounts: async () => [{ act_id: BRAND, name: 'North Kites', meta_act: ACT }], md: d });
  const req = (method, body) => ({ method, json: async () => body || {} });
  const U = p => new URL('https://x' + p);
  const std = await at.handleAdTags(req('GET'), env, U('/api/adtags/standard'), '/api/adtags/standard', json, h(false));
  assert.equal(std.o.meta, at.META_TAGS);
  const all = await at.handleAdTags(req('GET'), env, U('/api/adtags/check'), '/api/adtags/check', json, h(false));
  assert.equal(all.o.brands[0].act, BRAND); assert.ok(all.o.brands[0].snapshot);
  const cl = await at.handleAdTags(req('GET'), env, U('/api/adtags/standard'), '/api/adtags/standard', json, h(false, true));
  assert.equal(cl.status, 403);
  const team = await at.handleAdTags(req('POST', { act: BRAND }), env, U('/api/adtags/apply'), '/api/adtags/apply', json, h(false));
  assert.equal(team.status, 200); assert.equal(team.o.dry, true, 'the team may run a Check');
  const teamReal = await at.handleAdTags(req('POST', { act: BRAND, dry: false, by: 'Team' }), env, U('/api/adtags/apply'), '/api/adtags/apply', json, h(false));
  assert.equal(teamReal.status, 403, 'only the owner applies');
  const teamOk = await at.handleAdTags(req('PUT', { act: BRAND, ok: true }), env, U('/api/adtags/google-ok'), '/api/adtags/google-ok', json, h(false));
  assert.equal(teamOk.status, 403, 'only the owner turns Google on');
  const before = writes().length;
  const own = await at.handleAdTags(req('POST', { act: BRAND, by: 'Owner via test' }), env, U('/api/adtags/apply'), '/api/adtags/apply', json, h(true));
  assert.equal(own.o.dry, true, JSON.stringify(own.o).slice(0, 300)); assert.equal(writes().length, before);
  const ok = await at.handleAdTags(req('PUT', { act: BRAND, ok: false, note: 'not yet' }), env, U('/api/adtags/google-ok'), '/api/adtags/google-ok', json, h(true));
  assert.equal(ok.o.google_ok, false);
  assert.equal(await d.getSetting(env, `adtagsGoogleOk:${BRAND}`), '0');
});

await check('metawrite.js stays a small edit (protected file): the new kind and the import only', () => {
  const src = fs.readFileSync(path.join(here, 'src', 'metawrite.js'), 'utf8');
  assert.match(src, /url_tags: 'meta_url_tags'/); assert.match(src, /import \{ urlTagsAction, metaTags \} from '\.\/adtags\.js'/);
  assert.match(src, /if \(b\.kind === 'url_tags'\) return \{ \.\.\.base, level: 'ad' \}/);
});

await check('/api/meta/write only previews a tag write (metaWriteGate), and worker.js uses the gate', () => {
  assert.match(at.metaWriteGate({ kind: 'url_tags', object: '9997001' }), /adtags\/apply/);
  assert.match(at.metaWriteGate({ kind: 'url_tags', dry: false }), /adtags\/apply/);
  assert.equal(at.metaWriteGate({ kind: 'url_tags', dry: true }), null);
  assert.equal(at.metaWriteGate({ kind: 'budget' }), null);
  const src = fs.readFileSync(path.join(here, 'src', 'worker.js'), 'utf8');
  assert.match(src, /const gate = metaWriteGate\(body\); if \(gate\) return json\(\{ error: gate \}, 400\);\s*const r = await metaLocusWrite/);
});

await check('the card path shares the guard: Learning and the per ad set cap refuse; force passes Learning', async () => {
  const act = mw.metaActions(d).find(a => a.name === 'meta_url_tags');
  const l = await act.propose(env, { brand: BRAND, target: '9997006', reason: 't' }, null, OWNER);
  assert.equal(l.need, 'wait'); assert.match(l.error, /Learning/);
  const f = await act.propose(env, { brand: BRAND, target: '9997006', reason: 't', force: true }, null, OWNER);
  assert.ok(!f.error, f.error); assert.match(f.detail, /Forced past Learning/); assert.equal(f.patch.force, true);
  const cap = await act.propose(env, { brand: BRAND, target: '9997014', reason: 't' }, null, OWNER);
  assert.equal(cap.need, 'wait'); assert.match(cap.error, /3 ads in this ad set/);
});

await check('Learning state that cannot be read is a skip; a thrown write is an error and the batch goes on', async () => {
  const u = await at.applyBatch(env, d, { act: BRAND, ids: ['9997031'] }, OWNER);
  assert.equal(u.rows[0].result, 'skipped'); assert.match(u.rows[0].why, /Could not read the ad set's Learning state/);
  const r = await at.applyBatch(env, d, { act: BRAND, dry: false, ids: ['9997032', '9997033'] }, OWNER);
  const by = Object.fromEntries(r.rows.map(x => [x.id, x]));
  assert.equal(by['9997032'].result, 'error'); assert.equal(by['9997033'].result, 'done');
});

await check('a rate limit at validate is an error, not a lock; undone writes still count toward the cap', async () => {
  const r = await at.applyBatch(env, d, { act: BRAND, ids: ['9997036'] }, OWNER);
  assert.equal(r.rows[0].result, 'error'); assert.match(r.rows[0].why, /limit/);
  const ins = db.prepare(`INSERT INTO p_meta_write (id, act, brand, level, object, name, action, at, undone) VALUES (?, ?, ?, 'ad', '9997034', 'x', 'meta_url_tags', ?, 'undone')`);
  for (const i of [1, 2, 3]) ins.run('mw_u' + i, ACT, BRAND, new Date().toISOString());
  const c = await at.applyBatch(env, d, { act: BRAND, ids: ['9997034'] }, OWNER);
  assert.equal(c.rows[0].result, 'skipped');
  db.exec(`DELETE FROM p_meta_write WHERE id LIKE 'mw_u%'`);
});

await check('fails closed: a failed count or an unknown ad set of a past write writes nothing', async () => {
  const bad = { ...env, DB: { prepare(sql) { if (/FROM p_meta_write/.test(sql)) return { bind() { return this; }, async all() { throw new Error('D1 overloaded'); } }; return DB.prepare(sql); } } };
  const a = await at.applyBatch(bad, d, { act: BRAND, dry: false }, OWNER);
  assert.match(a.error, /Could not count/);
  db.prepare(`INSERT INTO p_meta_write (id, act, brand, level, object, name, action, at) VALUES ('mw_ghost', ?, ?, 'ad', '8888888', 'x', 'meta_url_tags', ?)`).run(ACT, BRAND, new Date().toISOString());
  const before = writes().length;
  const b = await at.applyBatch(env, d, { act: BRAND, dry: false }, OWNER);
  assert.match(b.error, /Could not read the ad set of ad 8888888/);
  assert.equal(writes().length, before);
  db.exec(`DELETE FROM p_meta_write WHERE id = 'mw_ghost'`);
});

await check('tags in asset_feed_spec are read by the write like the check: already standard', async () => {
  const act = mw.metaActions(d).find(a => a.name === 'meta_url_tags');
  const p = await act.propose(env, { brand: BRAND, target: '9997035', reason: 't' }, null, OWNER);
  assert.match(p.error, /already has the standard tags/);
});

await check('R2-1: the guard runs again at Apply: two cards for a set at 2 of 3, the second apply is refused', async () => {
  const ins = db.prepare(`INSERT INTO p_meta_write (id, act, brand, level, object, name, action, at) VALUES (?, ?, ?, 'ad', ?, 'x', 'meta_url_tags', ?)`);
  ins.run('mw_c1', ACT, BRAND, '9997041', new Date().toISOString()); ins.run('mw_c2', ACT, BRAND, '9997044', new Date().toISOString());
  const act = mw.metaActions(d).find(a => a.name === 'meta_url_tags');
  const a = await act.propose(env, { brand: BRAND, target: '9997042', reason: 't' }, null, OWNER);
  const b = await act.propose(env, { brand: BRAND, target: '9997043', reason: 't' }, null, OWNER);
  assert.ok(!a.error && !b.error, a.error || b.error);
  const ra = await act.apply(env, a.patch, null, OWNER);
  assert.ok(ra.ok, ra.error);
  const before = creatives[objs[9997043].creative].id;
  const rb = await act.apply(env, b.patch, null, OWNER);
  assert.equal(rb.need, 'wait'); assert.match(rb.error, /3 ads in this ad set/);
  assert.equal(objs[9997043].creative, before, 'nothing swapped');
});

await check('R2-2: an ad with UTMs in its link is locked with no Graph call; skip leaves ids out of the run', async () => {
  gets.length = 0;
  const r = await at.applyBatch(env, d, { act: BRAND, ids: ['9997005'] }, OWNER);
  assert.equal(r.rows[0].result, 'locked'); assert.match(r.rows[0].why, /Take the UTMs out of the link/);
  assert.ok(!gets.includes('9997005'), 'no read of the ad itself');
  const s2 = await at.applyBatch(env, d, { act: BRAND, ids: ['9997026', '9997027'], skip: ['9997026'] }, OWNER);
  assert.deepEqual(s2.rows.map(x => x.id), ['9997027']);
});

await check('R2-4: a swap whose Change Log write fails is reported done, unrecorded, and still counted', async () => {
  const bad = { ...env, DB: { prepare(sql) { if (/INSERT INTO p_meta_write/.test(sql)) return { bind() { return this; }, async run() { throw new Error('D1 full'); } }; return DB.prepare(sql); } } };
  const r = await at.applyBatch(bad, d, { act: BRAND, dry: false, ids: ['9997045'] }, OWNER);
  assert.equal(r.rows[0].result, 'done'); assert.equal(r.rows[0].write, null);
  assert.match(r.rows[0].why, /Change Log write failed/);
  assert.notEqual(objs[9997045].creative, 'CR9997045', 'the swap did land');
});

const failed = checks.filter(c => !c.pass);
console.log(`\n${checks.length - failed.length}/${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
