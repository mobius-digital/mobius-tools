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
function ad(id, set, { tags = '', link = 'https://example.com/kite', status = 'ACTIVE', story = true, refuse = false } = {}) {
  const cid = 'CR' + id;
  creatives[cid] = { id: cid, name: 'cr ' + id, url_tags: tags || undefined, effective_object_story_id: story ? 'PAGE1_' + id : undefined, object_story_spec: { page_id: 'PAGE1', link_data: { link } }, _refuse: refuse };
  objs[id] = { id: String(id), name: 'Ad ' + id, status, effective_status: status, adset_id: String(set), campaign_id: '4001', account_id: '111', creative: cid };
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
      if (src && src._refuse) return J({ error: { message: 'Invalid parameter', error_user_msg: 'This ad is a creator partnership ad and cannot be edited.' } }, 400);
      if (b.execution_options) return J({ success: true });
      const id = 'CRN' + (++n);
      creatives[id] = { id, name: b.name, url_tags: b.url_tags, effective_object_story_id: b.object_story_id, object_story_spec: src ? src.object_story_spec : {} };
      return J({ id });
    }
    const o = objs[p];
    if (!o) return J({ error: { message: 'Unsupported post request' } }, 400);
    if (b.creative) o.creative = JSON.parse(b.creative).creative_id;
    return J({ success: true });
  }
  const q = Object.fromEntries(u.searchParams);
  if (p === 'me/permissions') return J({ data: [{ permission: 'ads_management', status: 'granted' }] });
  if (p === ACT) return J({ id: ACT, name: 'North Kites', user_tasks: ['MANAGE', 'ADVERTISE'] });
  if (p === `${ACT}/ads`) {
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
  assert.equal(at.metaTagState('', ''), 'untagged');
});

await check('metaTagCheck lists live ads only, with state, ad set and counts', async () => {
  const r = await at.metaTagCheck(env, d, BRAND);
  assert.equal(r.connected, true);
  assert.ok(!r.rows.some(x => x.id === '9997030'), 'a paused ad is not listed');
  const st = Object.fromEntries(r.rows.map(x => [x.id, x.state]));
  assert.equal(st['9997001'], 'untagged'); assert.equal(st['9997002'], 'partial'); assert.equal(st['9997003'], 'legacy'); assert.equal(st['9997004'], 'standard'); assert.equal(st['9997005'], 'partial');
  assert.equal(r.counts.live, r.rows.length); assert.equal(r.counts.standard, 1); assert.equal(r.counts.legacy, 1);
  assert.equal(r.rows.find(x => x.id === '9997001').adset, 'Set 5001');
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
  /* the same day again: the per ad set count carries over */
  const again = await at.applyBatch(env, d, { act: BRAND, ids: ['9997014'] }, OWNER);
  assert.equal(again.rows[0].result, 'skipped');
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
  const stale = await at.googleSuffixWrite(env, d, BRAND, { expect: { final_url_suffix: 'x=1' } }, OWNER);
  assert.ok(stale.stale);
  const v = await at.googleSuffixWrite(env, d, BRAND, { validate: true }, OWNER);
  assert.ok(v.validated);
  const m = gcalls.filter(c => /:mutate/.test(c.url));
  assert.equal(m.length, 1); assert.equal(m[0].body.validateOnly, true); assert.equal(m[0].body.operation.updateMask, 'final_url_suffix');
  assert.equal(gSuffix, '', 'validate changed nothing');
  const w = await at.googleSuffixWrite(env, d, BRAND, {}, OWNER);
  assert.ok(w.ok && w.write, w.error); assert.equal(gSuffix, at.GOOGLE_SUFFIX);
  const row = db.prepare(`SELECT * FROM p_ext_write WHERE id = ?`).get(w.write);
  assert.equal(JSON.parse(row.undo).suffix.value, '');
  const ext = await import('./src/extwrite.js');
  await import('./src/googlewrite.js');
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
  assert.equal(team.status, 403);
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

const failed = checks.filter(c => !c.pass);
console.log(`\n${checks.length - failed.length}/${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
