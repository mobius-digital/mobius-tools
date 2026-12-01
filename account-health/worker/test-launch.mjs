/* Offline checks for Launch to Meta (src/launch.js, 2026-10-10): an approved Studio ad or a creator asset becomes a
 * PAUSED Meta ad through metawrite.js meta_create_ad, named "<test> <letter> | <Format>", in the suggested ad set,
 * tied to its test, and the test's verdict files the learning onto the angle. In-memory SQLite, the Graph API
 * mocked, no secrets, nothing real is written anywhere.
 *   node test-launch.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const db = new DatabaseSync(':memory:');
const load = f => { for (const st of fs.readFileSync(f, 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (st.trim()) db.exec(st); } catch { /* re-applied ALTER */ } } };
load(path.join(here, 'schema.sql'));
for (const f of ['brand-001.sql', 'brand-002.sql', 'brand-003.sql', 'brand-004.sql', 'brand-005.sql', 'studio-001.sql', 'studio-002.sql']) load(path.join(root, 'profit', 'worker', 'migrations', f));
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

/* ---------------- fixtures: Lucky (writable) and Dartee (read-only) ---------------- */
const LUCKY = 'act_111', DARTEE = 'act_222';
const AD_OK = 'a'.repeat(24), AD_REVIEW = 'b'.repeat(24), AD_LOOSE = 'c'.repeat(24), AD_DARTEE = 'd'.repeat(24);
db.exec(`INSERT INTO accounts (act_id, name, currency, tz) VALUES ('${LUCKY}', 'Lucky Golf', 'USD', 'America/Chicago'), ('${DARTEE}', 'Dartee Golf', 'USD', 'America/New_York')`);
db.exec(`INSERT INTO brands (id, slug, name, status, currency, tz, legacy_key, source) VALUES ('brand_lucky', 'lucky_golf', 'Lucky Golf', 'active', 'USD', 'America/Chicago', '${LUCKY}', 'locus'),
  ('brand_dartee', 'dartee', 'Dartee Golf', 'active', 'USD', 'America/New_York', '${DARTEE}', 'locus')`);
db.exec(`INSERT INTO connections (id, brand_id, kind, external_id, is_primary, source) VALUES ('m1', 'brand_lucky', 'meta', '${LUCKY}', 1, 'locus'), ('m2', 'brand_dartee', 'meta', '${DARTEE}', 1, 'locus')`);
db.exec(`INSERT INTO p_br_angle (id, act_id, name, note) VALUES ('ang1', 'brand_lucky', 'Spin you can hear', 'Started from the range videos.')`);
db.exec(`INSERT INTO p_br_batch (id, act_id, num, title, angle_id) VALUES ('bb415', 'brand_lucky', '415', 'Wedge spin, the sound', 'ang1'), ('bb500', 'brand_lucky', '500', 'Late test', 'ang1')`);
db.exec(`INSERT INTO p_studio_batch (id, act_id, num, br_batch_id, name, brief_json, setup_json, status) VALUES
  ('sb1', 'brand_lucky', '415', 'bb415', 'Wedge spin', '{"angle":"Spin","post_copy":"You can hear the spin before you see it."}', '{"products":[{"handle":"carver","title":"The Carver"}]}', 'made'),
  ('sbd', 'brand_dartee', '77', NULL, 'Belts', '{"post_copy":"Belt"}', '{}', 'made')`);
db.exec(`INSERT INTO p_studio_ad (id, act_id, status, spec_json, batch_id, line, has_final) VALUES
  ('${AD_OK}', 'brand_lucky', 'approved', '{"headline":"The wedge they ask about"}', 'sb1', 1, 0),
  ('${AD_REVIEW}', 'brand_lucky', 'review', '{"headline":"Not yet"}', 'sb1', 2, 0),
  ('${AD_LOOSE}', 'brand_lucky', 'approved', '{"headline":"No batch"}', NULL, NULL, 1),
  ('${AD_DARTEE}', 'brand_dartee', 'approved', '{"headline":"Belt"}', 'sbd', 0, 0)`);

/* ---------------- a tiny Meta ---------------- */
const objs = {
  2300002: { id: '2300002', name: 'Lucky | Tests', status: 'ACTIVE', effective_status: 'ACTIVE', account_id: '111', _lv: 'campaign', _act: LUCKY },
  2300003: { id: '2300003', name: 'Lucky | Scale CBO', status: 'ACTIVE', effective_status: 'ACTIVE', account_id: '111', _lv: 'campaign', _act: LUCKY },
  2300011: { id: '2300011', name: '412 | Putters | CONCEPTS', status: 'ACTIVE', effective_status: 'ACTIVE', campaign_id: '2300002', created_time: '2026-10-01T10:00:00+0000', account_id: '111', _lv: 'adset', _act: LUCKY },
  2300013: { id: '2300013', name: '415 | Wedges | CONCEPTS', status: 'ACTIVE', effective_status: 'ACTIVE', campaign_id: '2300002', created_time: '2026-10-05T10:00:00+0000', account_id: '111', _lv: 'adset', _act: LUCKY },
  2300014: { id: '2300014', name: 'Running | Winners', status: 'ACTIVE', effective_status: 'ACTIVE', campaign_id: '2300003', created_time: '2026-10-09T10:00:00+0000', account_id: '111', _lv: 'adset', _act: LUCKY },
  2300015: { id: '2300015', name: 'Old test', status: 'ARCHIVED', effective_status: 'ARCHIVED', campaign_id: '2300002', created_time: '2026-10-09T11:00:00+0000', account_id: '111', _lv: 'adset', _act: LUCKY },
  2300022: { id: '2300022', name: '415 A | Still', status: 'ACTIVE', effective_status: 'ACTIVE', adset_id: '2300013', campaign_id: '2300002', account_id: '111', _lv: 'ad', _act: LUCKY,
    creative: { id: 'CR1', object_story_spec: { page_id: 'PAGE1', instagram_user_id: 'IG1', link_data: { link: 'https://luckygolf.com/products/old-wedge?utm=x', message: 'Old copy' } } } },
  2300031: { id: '2300031', name: '77 | Belts', status: 'ACTIVE', effective_status: 'ACTIVE', campaign_id: '2300030', created_time: '2026-10-01T10:00:00+0000', account_id: '222', _lv: 'adset', _act: DARTEE },
  2300030: { id: '2300030', name: 'Dartee | Tests', status: 'ACTIVE', effective_status: 'ACTIVE', account_id: '222', _lv: 'campaign', _act: DARTEE },
  2300099: { id: '2300099', title: 'creator clip', picture: 'https://scontent/v9.jpg', _lv: 'video' },
};
const tasksOf = { [LUCKY]: ['MANAGE', 'ADVERTISE', 'ANALYZE'], [DARTEE]: ['ANALYZE'] };
const posts = [];
let nextId = 900;
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const pick = (o, fields) => {
  const out = {};
  for (const f of String(fields || 'id').split(/,(?![^{]*})/)) {
    const [k, sub] = [f.replace(/\{.*$/, ''), (f.match(/\{(.*)\}$/) || [])[1]];
    if (k === 'campaign' && o.campaign_id && objs[o.campaign_id]) out.campaign = pick(objs[o.campaign_id], sub);
    else if (k === 'adset' && o.adset_id && objs[o.adset_id]) out.adset = pick(objs[o.adset_id], sub);
    else if (k === 'creative' && o.creative) out.creative = sub ? Object.fromEntries(sub.split(',').map(x => [x, o.creative[x]]).filter(([, v]) => v != null)) : o.creative;
    else if (o[k] !== undefined) out[k] = o[k];
  }
  return out;
};
const EDGE_LV = { campaigns: 'campaign', adsets: 'adset', ads: 'ad' };
async function graph(url, init = {}) {
  const u = new URL(url);
  const p = u.pathname.replace('/v23.0/', '');
  if ((init.method || 'GET') === 'POST') {
    const b = Object.fromEntries(new URLSearchParams(init.body));
    delete b.access_token;
    posts.push({ path: p, body: b });
    let m;
    if ((m = p.match(/^(act_\d+)\/adimages$/))) return J({ images: { bytes: { hash: 'HASH1' } } });
    if ((m = p.match(/^(act_\d+)\/adcreatives$/))) return J({ id: 'CR' + (++nextId) });
    if ((m = p.match(/^(act_\d+)\/adsets$/))) return J(b.execution_options ? { success: true } : { id: String(2500000 + (++nextId)) });
    if ((m = p.match(/^(act_\d+)\/ads$/))) {
      const id = String(2400000 + (++nextId));
      const spec = JSON.parse(posts.find(x => x.path === `${m[1]}/adcreatives` && x === posts.at(-2))?.body.object_story_spec || '{}');
      objs[id] = { id, name: b.name, status: b.status, effective_status: b.status, adset_id: b.adset_id, account_id: m[1].slice(4), _lv: 'ad', _act: m[1], creative: { id: 'X', object_story_spec: spec } };
      return J({ id });
    }
    const o = objs[p];
    if (!o) return J({ error: { message: 'Unsupported post request' } }, 400);
    Object.assign(o, b);
    if (b.status) o.effective_status = b.status;
    return J({ success: true });
  }
  const q = Object.fromEntries(u.searchParams);
  if (p === 'me/permissions') return J({ data: [{ permission: 'ads_read', status: 'granted' }, { permission: 'ads_management', status: 'granted' }] });
  let m;
  if ((m = p.match(/^(act_\d+)$/))) return J({ id: m[1], name: m[1] === LUCKY ? 'Lucky Golf' : 'Dartee Golf', user_tasks: tasksOf[m[1]] });
  if ((m = p.match(/^(act_\d+)\/promote_pages$/))) return J({ data: [{ id: 'PAGE1', name: 'Lucky Golf' }] });
  if ((m = p.match(/^(act_\d+)\/(campaigns|adsets|ads)$/))) {
    const lv = EDGE_LV[m[2]];
    const flt = q.filtering ? JSON.parse(q.filtering) : [];
    let rows = Object.values(objs).filter(o => o._lv === lv && o._act === m[1]);
    for (const f of flt) {
      if (/\.name$/.test(f.field)) rows = rows.filter(o => o.name.toLowerCase().includes(String(f.value).toLowerCase()));
      if (f.field === 'ad.id') rows = rows.filter(o => f.value.includes(o.id));
      if (f.field === 'effective_status') rows = rows.filter(o => f.value.includes(o.effective_status));
    }
    return J({ data: rows.map(o => pick(o, q.fields)) });
  }
  if ((m = p.match(/^(\w+)\/ads$/))) return J({ data: Object.values(objs).filter(o => o._lv === 'ad' && o.adset_id === m[1]).map(o => pick(o, q.fields)) });
  const o = objs[p];
  if (!o) return J({ error: { message: `Unsupported get request. Object with ID '${p}' does not exist` } }, 400);
  return J(pick(o, q.fields));
}
const imageGets = [];
async function xfetch(url, init = {}) {
  const s = String(url);
  if (s.startsWith('https://graph.facebook.com/')) return graph(s, init);
  if (s.startsWith('https://mobius-profit.mobius-digital.workers.dev/api/studio/img/') || s.startsWith('https://cdn.example.com/creator.png') || s.startsWith('https://mobius-account-health.mobius-digital.workers.dev/api/production/f/')) {
    imageGets.push(s);
    return new Response(new Uint8Array([137, 80, 78, 71, 1, 2, 3]), { status: 200, headers: { 'Content-Type': 'image/png' } });
  }
  return new Response('not mocked ' + s, { status: 404 });
}
const asanaBrand = await import('./src/asana-brand.js');
asanaBrand.useFetch(async () => J({ data: [] }));

/* R2 for Production files: metawrite's fetchImage reads a Production picture straight from the bucket (never over the worker's own public address) */
const env = { DB, META_TOKEN: 'mt', MEDIA: { get: async key => /^work\//.test(key) ? { body: new Uint8Array([137, 80, 78, 71, 1, 2, 3]), size: 7 } : null } };
const d = {
  getSetting: async (env, k) => (await env.DB.prepare('SELECT value FROM settings WHERE key = ?1').bind(k).first())?.value ?? null,
  putSetting: async (env, k, v) => env.DB.prepare('INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, typeof v === 'string' ? v : JSON.stringify(v)).run(),
  safeJson: (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } },
  listAccounts: async env => (await env.DB.prepare('SELECT * FROM brand_accounts').all()).results,
  xfetch,
};
const L = await import('./src/launch.js');
const mw = await import('./src/metawrite.js');
const COLE = { who: 'cole@go-mobius-digital.com' };
const graphPosts = () => posts.filter(x => /adimages|adcreatives|\/ads$/.test(x.path));

const checks = [];
async function check(name, fn) { try { await fn(); checks.push({ name, pass: true }); console.log('PASS ', name); } catch (e) { checks.push({ name, pass: false, error: e.message }); console.log('FAIL ', name, '\n      ' + e.message); } }

await check('naming: "<num> <letter> | <Format>", next free letter, creator handle, no number falls back to the headline', async () => {
  assert.equal(L.adName({ num: '415', line: 0, format: 'Still' }), '415 A | Still');
  assert.equal(L.adName({ num: '415', line: 1, format: 'Still', taken: new Set(['B']) }), '415 C | Still');
  assert.equal(L.adName({ num: '416', line: 0, format: '@cartpathbandit' }), '416 A | @cartpathbandit');
  assert.equal(L.adName({ num: null, headline: 'Spin you can hear', format: 'Still' }), 'Spin you can hear | Still');
  assert.deepEqual([...L.lettersTaken(['415 A | Still', '415-B | UGC', '415C | x', '4150 A | no', '416 D | other', 'GD_415 E | x'], '415')].sort(), ['A', 'B', 'C', 'E']);
});

await check('suggest: the test\'s own ad set first, else the newest live set in a testing campaign, else the newest live one', async () => {
  const sets = [{ id: '1', num: '412', status: 'ACTIVE', campaign: 'Tests', created: '2026-10-01' }, { id: '2', num: null, status: 'ACTIVE', campaign: 'Scale', created: '2026-10-09' }, { id: '3', num: null, status: 'ACTIVE', campaign: 'Lucky | Tests', created: '2026-10-05' }];
  assert.equal(L.suggest(sets, '412').id, '1');
  const t = L.suggest(sets, '999'); assert.equal(t.id, '1', 'a Studio ad: the newest live NUMBERED test ad set'); assert.match(t.why, /newest live test ad set.*No ad set starts with 999/);
  assert.equal(L.suggest(sets.filter(s => s.id !== '1'), '999').id, '3', 'no numbered set: the testing campaign');
  assert.equal(L.suggest(sets.filter(s => s.id === '2'), '999').id, '2');
  /* Lucky, 2026-10-10: a newer Trybe creator set must not win a Studio static; a creator asset goes there. */
  const lucky = [{ id: 'c', name: 'Trybe | LGP02 - 09/25', num: null, status: 'ACTIVE', campaign: '[MD] CBO | Creator Campaign', created: '2026-10-09' },
    { id: 'p', name: 'Josh | Partnership - 09/03', num: null, status: 'ACTIVE', campaign: '[MD] CBO | Creator Campaign', created: '2026-10-08' },
    { id: 'a', name: '413 UGC', num: '413', status: 'ACTIVE', campaign: '[MD] CBO', created: '2026-09-30' },
    { id: 'b', name: '414 | Still', num: '414', status: 'ACTIVE', campaign: '[MD] CBO', created: '2026-09-29' }];
  assert.equal(L.suggest(lucky, '421').id, 'b', 'Studio static: the highest-numbered live test set, never the creator campaign');
  assert.equal(L.suggest(lucky, '421', 'creator').id, 'c', 'creator asset: the creator campaign');
  assert.equal(L.suggest(lucky, '421', 'studio', new Set(['414'])).id, 'a', 'a test called a loser is never the home for a new ad');
});

await check('prep: an approved Studio ad gets its test, the own ad set suggested, the name, and fields from the brief and the set', async () => {
  const r = await L.launchPrep(env, d, 'brand_lucky', { studio_ad: AD_OK });
  assert.ok(r.ok, r.error);
  assert.equal(r.suggested, '2300013'); assert.match(r.why, /own ad set/);
  assert.equal(r.adsets[0].id, '2300013'); assert.ok(!r.adsets.some(s => s.id === '2300015'), 'archived ad sets are not offered');
  assert.equal(r.name, '415 B | Still');
  assert.deepEqual(r.test, { id: 'bb415', num: '415', title: 'Wedge spin, the sound', verdict: null });
  assert.equal(r.fields.primary_text, 'You can hear the spin before you see it.');
  assert.equal(r.fields.headline, 'The wedge they ask about');
  assert.equal(r.fields.link, 'https://luckygolf.com/products/carver');
  assert.equal(r.source.image_url, `https://mobius-profit.mobius-digital.workers.dev/api/studio/img/${AD_OK}/full`);
  assert.equal(r.can, true); assert.deepEqual(r.warnings, []);
  assert.equal(graphPosts().length, 0, 'prep writes nothing');
});

await check('prep refuses an ad that is not approved, and another brand\'s ad; an ad with no test says so', async () => {
  assert.match((await L.launchPrep(env, d, 'brand_lucky', { studio_ad: AD_REVIEW })).error, /Approve the ad in Studio first/);
  assert.match((await L.launchPrep(env, d, 'brand_lucky', { studio_ad: AD_DARTEE })).error, /not this brand/);
  const loose = await L.launchPrep(env, d, 'brand_lucky', { studio_ad: AD_LOOSE });
  assert.ok(loose.ok, loose.error); assert.equal(loose.name, 'No batch | Still'); assert.match(loose.warnings[0], /no test number/);
  assert.match(loose.source.image_url, /\/final$/);
});

const form = { act: 'brand_lucky', studio_ad: AD_OK, adset: '2300013', name: '415 B | Still', primary_text: 'You can hear the spin before you see it.', headline: 'The wedge they ask about', link: 'https://luckygolf.com/products/carver', cta: 'SHOP_NOW' };

await check('preview: a dry run with the ad set before and after, PAUSED, and nothing written to Meta', async () => {
  const p = await L.launchPreview(env, d, 'brand_lucky', form, COLE);
  assert.ok(p.ok, p.error);
  assert.deepEqual(p.before, { adset: '415 | Wedges | CONCEPTS', ads: 1, names: ['415 A | Still'] });
  assert.equal(p.after.ads, 2); assert.equal(p.after.ad_name, '415 B | Still'); assert.equal(p.after.status, 'PAUSED'); assert.equal(p.after.page, 'PAGE1');
  assert.match(p.summary, /new ad "415 B \| Still" in "415 \| Wedges \| CONCEPTS" \(PAUSED\)/);
  assert.equal(graphPosts().length, 0, 'the dry run writes nothing');
  assert.ok(imageGets.length >= 1, 'the image was checked');
});

await check('preview refuses a name without the test number, a missing link, and no ad set', async () => {
  assert.match((await L.launchPreview(env, d, 'brand_lucky', { ...form, name: 'Spin | Still' }, COLE)).error, /must start with the test number 415/);
  assert.match((await L.launchPreview(env, d, 'brand_lucky', { ...form, link: 'luckygolf.com' }, COLE)).error, /https:\/\//);
  assert.match((await L.launchPreview(env, d, 'brand_lucky', { ...form, adset: '' }, COLE)).error, /Pick the ad set/);
  assert.match((await L.launchPreview(env, d, 'brand_lucky', { ...form, primary_text: ' ' }, COLE)).error, /primary text/);
});

await check('a read-only ad account refuses with the exact Business settings fix', async () => {
  const r = await L.launchPreview(env, d, 'brand_dartee', { act: 'brand_dartee', studio_ad: AD_DARTEE, adset: '2300031', name: '77 A | Still', primary_text: 'x', link: 'https://dartee.com' }, COLE);
  assert.match(r.error, /Give the Mobius Tools system user Manage campaigns on Dartee Golf \(act_222\)/);
  const p = await L.launchPrep(env, d, 'brand_dartee', { studio_ad: AD_DARTEE });
  assert.equal(p.can, false); assert.ok(p.warnings.some(w => /can only read/.test(w)));
});

let launched;
await check('create: one meta_create_ad write, PAUSED, logged as the person, tied to its test; a second launch into the same set is refused', async () => {
  const r = await L.launchCreate(env, d, 'brand_lucky', form, COLE);
  assert.ok(r.ok, r.error); launched = r.launch;
  const ad = posts.find(x => x.path === `${LUCKY}/ads`);
  assert.equal(ad.body.status, 'PAUSED'); assert.equal(ad.body.adset_id, '2300013'); assert.equal(ad.body.name, '415 B | Still');
  const spec = JSON.parse(posts.find(x => x.path === `${LUCKY}/adcreatives`).body.object_story_spec);
  assert.deepEqual(spec, { page_id: 'PAGE1', instagram_user_id: 'IG1', link_data: { image_hash: 'HASH1', link: 'https://luckygolf.com/products/carver', message: 'You can hear the spin before you see it.', name: 'The wedge they ask about', call_to_action: { type: 'SHOP_NOW', value: { link: 'https://luckygolf.com/products/carver' } } } });
  assert.match(r.launch.ad_id, /^\d{7}$/); assert.match(r.ads_manager, new RegExp(`selected_ad_ids=${r.launch.ad_id}`));
  const row = db.prepare(`SELECT * FROM p_launch WHERE id = ?`).get(r.launch.id);
  assert.equal(row.act, 'brand_lucky'); assert.equal(row.meta_act, LUCKY); assert.equal(row.batch_id, 'bb415'); assert.equal(row.studio_ad, AD_OK); assert.equal(row.status, 'PAUSED'); assert.equal(row.by, 'cole@go-mobius-digital.com');
  const tag = db.prepare(`SELECT * FROM p_br_adtag WHERE ad_id = ?`).get(r.launch.ad_id);
  assert.equal(tag.batch_id, 'bb415'); assert.equal(tag.act_id, 'brand_lucky'); assert.match(tag.tagged_by, /Launch to Meta/);
  const log = db.prepare(`SELECT * FROM activities WHERE manual = 1 ORDER BY event_time DESC LIMIT 1`).get();
  assert.equal(log.event_type, 'locus_write'); assert.equal(log.category, 'new_creative'); assert.match(log.actor, /cole@go-mobius-digital\.com in Locus/); assert.match(log.reason, /test 415 \(Studio ad\)/);
  const w = db.prepare(`SELECT * FROM p_meta_write ORDER BY at DESC LIMIT 1`).get();
  assert.equal(JSON.parse(w.after).created, r.launch.ad_id); assert.equal(w.id, r.launch.write);
  const n = graphPosts().length;
  const again = await L.launchCreate(env, d, 'brand_lucky', form, COLE);
  assert.ok(again.duplicate, 'second launch refused'); assert.equal(graphPosts().length, n, 'nothing written the second time');
  const prep = await L.launchPrep(env, d, 'brand_lucky', { studio_ad: AD_OK });
  assert.ok(prep.warnings.some(x => /Already launched once/.test(x))); assert.equal(prep.name, '415 C | Still', 'the next free letter');
});

await check('a creator asset: "<num> <letter> | @handle", a Meta video id, tied to the same test', async () => {
  const asset = { video_id: '2300099', handle: '@cartpathbandit', num: '415', primary_text: 'He hit it.', headline: 'Real swings' };
  const p = await L.launchPrep(env, d, 'brand_lucky', { asset });
  assert.ok(p.ok, p.error); assert.equal(p.name, '415 C | @cartpathbandit'); assert.equal(p.source.kind, 'creator'); assert.equal(p.test.id, 'bb415');
  const r = await L.launchCreate(env, d, 'brand_lucky', { asset, adset: p.suggested, name: p.name, primary_text: 'He hit it.', headline: 'Real swings', link: 'https://luckygolf.com/products/carver' }, COLE);
  assert.ok(r.ok, r.error);
  const spec = JSON.parse(posts.filter(x => x.path === `${LUCKY}/adcreatives`).at(-1).body.object_story_spec);
  assert.equal(spec.video_data.video_id, '2300099'); assert.equal(spec.video_data.image_url, 'https://scontent/v9.jpg');
  assert.equal(posts.filter(x => x.path === `${LUCKY}/ads`).at(-1).body.status, 'PAUSED');
  assert.equal(db.prepare(`SELECT source FROM p_launch WHERE ad_id = ?`).get(r.launch.ad_id).source, 'creator');
});

await check('a creator VIDEO LINK (2026-10-27): uploaded to Meta once (advideos), partnership with the creator, Triple Whale tags, Meta edits off', async () => {
  objs['2300777'] = { id: '2300777', picture: 'https://scontent/v7.jpg', status: { video_status: 'ready' }, _lv: 'video' };
  const before = posts.filter(x => /advideos$/.test(x.path)).length;
  const asset = { video_url: 'https://files.example.com/leo_carver_gold.mp4', handle: '@backyard_bogey', num: '415', sponsor_ig: '17841400000000001' };
  /* the advideos post answers with the id above */
  const once = posts.length;
  const p = await L.launchPrep(env, { ...d, xfetch: async (u, i) => (String(u).includes('/advideos') ? (posts.push({ path: `${LUCKY}/advideos`, body: Object.fromEntries(new URLSearchParams(i.body)) }), J({ id: '2300777' })) : xfetch(u, i)) }, 'brand_lucky', { asset });
  assert.ok(p.ok, p.error); assert.equal(p.source.video_id, '2300777'); assert.ok(posts.length > once);
  const up = posts.filter(x => /advideos$/.test(x.path));
  assert.equal(up.length, before + 1); assert.equal(up.at(-1).body.file_url, asset.video_url);
  const r = await L.launchCreate(env, d, 'brand_lucky', { asset, adset: p.suggested, name: p.name, primary_text: 'Hit it.', headline: 'Carver 02 Gold', link: 'https://luckygolf.com/products/carver-02-gold' }, COLE);
  assert.ok(r.ok, r.error);
  assert.equal(posts.filter(x => /advideos$/.test(x.path)).length, before + 1, 'the same upload: never twice');
  const cr = posts.filter(x => x.path === `${LUCKY}/adcreatives`).at(-1).body;
  assert.equal(cr.url_tags, mw.TW_URL_TAGS); assert.match(cr.url_tags, /tw_adid=\{\{ad\.id\}\}/);
  assert.deepEqual(JSON.parse(cr.instagram_branded_content), { sponsor_id: '17841400000000001' });
  assert.deepEqual(JSON.parse(cr.branded_content), { ad_format: 3 });
  assert.equal(JSON.parse(cr.contextual_multi_ads).enroll_status, 'OPT_OUT');
  assert.equal(JSON.parse(cr.degrees_of_freedom_spec).creative_features_spec.video_auto_crop.enroll_status, 'OPT_OUT');
  assert.equal(JSON.parse(cr.object_story_spec).video_data.video_id, '2300777');
});
await check('create_adset through the Locus write path: a new empty set in the campaign, PAUSED, targeting from like, logged', async () => {
  objs['2300013'].targeting = { geo_locations: { countries: ['US'] }, age_min: 25 }; objs['2300013'].promoted_object = { pixel_id: 'PX', custom_event_type: 'PURCHASE' };
  objs['2300013'].optimization_goal = 'OFFSITE_CONVERSIONS'; objs['2300013'].billing_event = 'IMPRESSIONS'; objs['2300003'].daily_budget = '50000';
  const r = await mw.locusWrite(env, d, { act: 'brand_lucky', kind: 'create_adset', object: '2300003', name: '444 | UGC | Carver 02 Black', like: '2300013', reason: 'test' }, COLE);
  assert.ok(r.ok, r.error); assert.ok(r.created);
  const made = posts.filter(x => x.path === `${LUCKY}/adsets` && !/validate_only/.test(x.body.execution_options || '')).at(-1).body;
  assert.equal(made.name, '444 | UGC | Carver 02 Black'); assert.equal(made.status, 'PAUSED'); assert.equal(made.campaign_id, '2300003');
  assert.equal(made.daily_budget, undefined, 'a CBO set carries no budget'); assert.equal(JSON.parse(made.promoted_object).pixel_id, 'PX');
});

await check('list: live status from Meta on refresh; the verdict files the learning onto the launch and the angle, once', async () => {
  objs[launched.ad_id].status = 'ACTIVE'; objs[launched.ad_id].effective_status = 'ACTIVE';
  let l = await L.launchList(env, d, 'brand_lucky', { refresh: true });
  const mine = l.launches.find(x => x.id === launched.id);
  assert.equal(mine.eff_status, 'ACTIVE'); assert.ok(mine.checked_at); assert.equal(mine.verdict, null);
  db.exec(`UPDATE p_br_batch SET verdict = 'winner', learning = 'The sound of spin sells it, lead with audio.' WHERE id = 'bb415'`);
  l = await L.launchList(env, d, 'brand_lucky');
  assert.equal(l.launches.find(x => x.id === launched.id).verdict, 'winner');
  assert.match(l.launches.find(x => x.id === launched.id).learning, /lead with audio/);
  const note = () => db.prepare(`SELECT note FROM p_br_angle WHERE id = 'ang1'`).get().note;
  assert.equal(note(), 'Started from the range videos.\n#415 Winner: The sound of spin sells it, lead with audio.');
  await L.launchList(env, d, 'brand_lucky'); await L.fileLearnings(env, 'brand_lucky');
  assert.equal(note().split('#415').length, 2, 'filed once');
  const all = await L.launchList(env, d, null, { only: new Set(['brand_dartee']) });
  assert.equal(all.launches.length, 0, 'brand limits apply to the all-brands list');
});

await check('a launch made before its test reached the library links up by number later', async () => {
  const asset = { image_url: 'https://cdn.example.com/creator.png', handle: 'swingqueen', num: '501', primary_text: 'x' };
  const r = await L.launchCreate(env, d, 'brand_lucky', { asset, adset: '2300011', name: '501 A | @swingqueen', primary_text: 'x', link: 'https://luckygolf.com' }, COLE);
  assert.ok(r.ok, r.error); assert.equal(r.launch.batch_id, null);
  db.exec(`INSERT INTO p_br_batch (id, act_id, num, title, angle_id, verdict, learning) VALUES ('bb501', 'brand_lucky', '501', 'Creators', 'ang1', 'loser', 'Creators without the product in frame did not sell.')`);
  await L.fileLearnings(env, 'brand_lucky');
  const row = db.prepare(`SELECT batch_id, verdict FROM p_launch WHERE id = ?`).get(r.launch.id);
  assert.equal(row.batch_id, 'bb501'); assert.equal(row.verdict, 'loser');
  assert.match(db.prepare(`SELECT note FROM p_br_angle WHERE id = 'ang1'`).get().note, /\n#501 Loser: Creators without/);
});

await check('undo from the toast archives a launched ad (the same metawrite undo)', async () => {
  const u = await mw.locusUndo(env, d, { act: 'brand_lucky', write: launched.write }, COLE);
  assert.ok(!u.error, u.error); assert.equal(objs[launched.ad_id].status, 'ARCHIVED');
  /* WRITES-9: the launch row is archived at once, so loading the same ad into the same set again is not refused */
  const row = db.prepare(`SELECT status, eff_status FROM p_launch WHERE id = ?`).get(launched.id);
  assert.equal(row.eff_status, 'ARCHIVED'); assert.equal(row.status, 'ARCHIVED');
  const again = await L.launchCreate(env, d, 'brand_lucky', form, COLE);
  assert.ok(!again.duplicate, again.error); assert.ok(again.ok, again.error);
});

/* ---------------- the batch (2026-10-14): every approved ad of a Production card, the brief's copy ---------------- */
await check('briefCopy: shared lines, lines under an ad heading, inline labels, words over several paragraphs, hints are not words', async () => {
  const html = `<h2>The test</h2><p><strong>Angle</strong></p><p>Spin</p><h2>The ads</h2>
<p><strong>Ad 415-1</strong></p><p>Wedge on the range</p>
<p><strong>Ad 415-2:</strong> close up of the face</p><p><strong>Headline</strong></p><p>Hear the spin</p><p><strong>Landing page:</strong> <a href="https://luckygolf.com/products/carver?v=2&amp;x=1">carver</a></p>
<p><strong>Ad 415-3</strong></p><p>The sound</p><p><strong>Primary text</strong></p><p>Only for three.</p>
<h2>Copy</h2><p><strong>Headline</strong></p><p><span data-ph>The words on the ad</span></p><p><strong>Primary text</strong></p><p>You can hear it.</p><p>Before you see it.</p><p><br></p><p>Not this line.</p><p><strong>Landing page</strong></p><p><span data-ph>Where the click goes</span></p>`;
  const c = L.briefCopy(html);
  assert.deepEqual(c.shared, { primary_text: 'You can hear it.\nBefore you see it.' }, 'a hint is not a headline; words stop at a blank line');
  assert.deepEqual(c.ads['415-2'], { headline: 'Hear the spin', link: 'https://luckygolf.com/products/carver?v=2&x=1' });
  assert.deepEqual(c.ads['415-3'], { primary_text: 'Only for three.' });
  assert.equal(c.ads['415-1'], undefined);
  assert.deepEqual(L.briefCopy('<p><strong>Headline:</strong> One line</p><p><strong>Link</strong></p><p>https://x.com/p</p>').shared, { headline: 'One line', link: 'https://x.com/p' });
  /* Ice & Gold #5 (2026-10-14): one shared Headline line listing every ad, one "5-2: ..." paragraph per ad under Primary text, bold "5-4." ad lines */
  const ig = L.briefCopy(`<h2>The ads</h2><p><strong>5-1.</strong> The chain (real photo)</p><p><strong>5-2.</strong> The list</p><p><strong>Headline</strong></p><p>Own line for two</p><h2>Copy</h2><p><strong>Headline</strong></p><p>5-1 The chain he'd never buy himself · 5-2 Your whole list, one order · 5-3 Ready to hand over</p><p><strong>Primary text:</strong></p><p>5-1: He won't buy himself a chain. So you do.</p><p>5-2: One order and the women on your list are done.</p><p>5-3: You don't have to wrap it.</p><p><strong>Landing page</strong></p><p>5-1 <a target="_blank" rel="noopener" href="https://iceandgold.com/products/chain">10mm Cuban</a> · 5-2: https://iceandgold.com/collections/gifts · 5-4 <a href="https://iceandgold.com/products/lion">Lion</a> / <a href="https://iceandgold.com/products/compass">Compass</a></p>`);
  assert.deepEqual(ig.shared, {}, 'nothing stays shared when every line names its ad');
  assert.deepEqual(ig.ads['5-1'], { headline: "The chain he'd never buy himself", primary_text: "He won't buy himself a chain. So you do.", link: 'https://iceandgold.com/products/chain' });
  assert.deepEqual(ig.ads['5-2'], { headline: 'Own line for two', primary_text: 'One order and the women on your list are done.', link: 'https://iceandgold.com/collections/gifts' }, 'the line under the ad\'s own heading wins');
  assert.deepEqual(ig.ads['5-3'], { headline: 'Ready to hand over', primary_text: "You don't have to wrap it." });
  assert.deepEqual(ig.ads['5-4'], { link: 'https://iceandgold.com/products/lion' }, 'a link written as a product name gives its address; two links, the first');
  assert.deepEqual(L.briefCopy('<p><strong>Primary text</strong></p><p>Buy the 5-1 model today</p>').shared, { primary_text: 'Buy the 5-1 model today' }, 'a number inside a sentence does not split');
});

const FILES = { f1: 'f1f1f1f1f1f1f1f1', f2: 'f2f2f2f2f2f2f2f2', f3: 'f3f3f3f3f3f3f3f3', f4: 'f4f4f4f4f4f4f4f4' };
await check('batch prep: the approved ads only, names "415-n | Still", copy per ad with its source, the missing ones flagged, the test\'s own set first', async () => {
  const PW = await import('./src/prodwork.js');
  await PW.ensureWork(env);
  const brief = { v: 2, format: 'Static', sizes: [], html: `<h2>The ads</h2><p><strong>Ad 415-1</strong></p><p>Range</p><p><strong>Ad 415-2</strong></p><p>Face</p><p><strong>Headline</strong></p><p>Hear the spin</p><p><strong>Landing page</strong></p><p><a href="https://luckygolf.com/products/carver?utm=2">carver</a></p><p><strong>Ad 415-3</strong></p><p>Sound</p><h2>Copy</h2><p><strong>Primary text</strong></p><p>You can hear it.</p>` };
  db.exec(`UPDATE p_br_batch SET brief_json = '${JSON.stringify(brief).replace(/'/g, "''")}' WHERE id = 'bb415'`);
  for (const [k, fid] of Object.entries(FILES)) db.exec(`INSERT INTO p_work_file (id, batch_id, act_id, kind, version, r2_key, name, mime, ad) VALUES ('${fid}', 'bb415', 'brand_lucky', 'version', 1, 'work/${fid}.png', '${k}.png', 'image/png', '415-${k.slice(1)}')`);
  for (const fid of [FILES.f1, FILES.f2, FILES.f3]) db.exec(`INSERT INTO p_work_comment (id, batch_id, act_id, author_name, kind, file_id) VALUES ('ap${fid.slice(0, 2)}', 'bb415', 'brand_lucky', 'Nick', 'approval', '${fid}')`);
  const n0 = graphPosts().length;
  const p = await L.batchPrep(env, d, 'brand_lucky', { card_id: 'bb415' });
  assert.ok(p.ok, p.error);
  assert.deepEqual(p.ads.map(a => a.ad), ['415-1', '415-2', '415-3'], 'the fourth ad is not approved');
  assert.deepEqual(p.ads.map(a => a.name), ['415-1 | Still', '415-2 | Still', '415-3 | Still']);
  const [a1, a2, a3] = p.ads;
  assert.deepEqual(a1.missing, ['headline']); assert.deepEqual(a3.missing, ['headline']); assert.deepEqual(a2.missing, []);
  assert.deepEqual(a2.headline, { value: 'Hear the spin', source: 'ad' });
  assert.deepEqual(a2.primary_text, { value: 'You can hear it.', source: 'shared' });
  assert.deepEqual(a2.link, { value: 'https://luckygolf.com/products/carver?utm=2', source: 'ad' });
  assert.deepEqual(a1.link, { value: 'https://luckygolf.com/products/old-wedge?utm=x', source: 'set' }, 'no link in the brief: the ad set\'s own');
  assert.equal(a1.headline.source, 'none');
  assert.match(a1.thumb, /\/api\/production\/f\/f1f1f1f1f1f1f1f1\?e=\d+&s=[a-f0-9]{32}&w=600$/);
  assert.equal(p.suggested, '2300013', 'the test\'s own ad set'); assert.equal(p.cta, 'SHOP_NOW');
  assert.ok(p.warnings.some(w => /2 of 3 ads have its headline and primary text/.test(w)), p.warnings.join(' | '));
  assert.equal(graphPosts().length, n0, 'prep writes nothing');
  assert.match((await L.batchPrep(env, d, 'brand_dartee', { card_id: 'bb415' })).error, /not one of this brand/);
});

await check('batch create refuses the whole batch while the brief lacks copy; the browser\'s words are never used', async () => {
  const n = graphPosts().length;
  const r = await L.batchCreate(env, d, 'brand_lucky', { card_id: 'bb415', adset: '2300013', cta: 'LEARN_MORE', ads: [{ file_id: FILES.f1, headline: 'typed here' }, { file_id: FILES.f2 }] }, COLE);
  assert.match(r.error, /missing copy.*Ad 415-1: no headline.*nothing was made/i);
  assert.equal(graphPosts().length, n, 'nothing written');
  const pv = await L.batchPreview(env, d, 'brand_lucky', { card_id: 'bb415', adset: '2300013', ads: [{ file_id: FILES.f2 }] }, COLE);
  assert.ok(pv.ok, pv.error); assert.equal(pv.rows[0].name, '415-2 | Still'); assert.equal(pv.rows[0].headline, 'Hear the spin'); assert.equal(pv.after.ads, pv.before.ads + 1); assert.deepEqual(pv.after.names, ['415-2 | Still']);
  assert.equal(graphPosts().length, n, 'the dry run writes nothing');
  assert.match((await L.batchPreview(env, d, 'brand_lucky', { card_id: 'bb415', adset: '', ads: [{ file_id: FILES.f2 }] }, COLE)).error, /Pick the ad set/);
  assert.match((await L.batchPreview(env, d, 'brand_lucky', { card_id: 'bb415', adset: '2300013', ads: [{ file_id: FILES.f4 }] }, COLE)).error, /not an approved ad/);
});

await check('batch create: one PAUSED ad per picked ad with the brief\'s words, the row keeps the file and the button, a repeat is refused per ad', async () => {
  const r = await L.batchCreate(env, d, 'brand_lucky', { card_id: 'bb415', adset: '2300013', cta: 'LEARN_MORE', ads: [{ file_id: FILES.f2, name: '415-2 | Still', link: 'https://luckygolf.com/products/carver' }] }, COLE);
  assert.ok(r.ok, r.error); assert.equal(r.made, 1); assert.equal(r.failed, 0); assert.equal(r.adset, '415 | Wedges | CONCEPTS');
  const ad = posts.filter(x => x.path === `${LUCKY}/ads`).at(-1);
  assert.equal(ad.body.status, 'PAUSED'); assert.equal(ad.body.name, '415-2 | Still');
  const spec = JSON.parse(posts.filter(x => x.path === `${LUCKY}/adcreatives`).at(-1).body.object_story_spec);
  assert.equal(spec.link_data.name, 'Hear the spin'); assert.equal(spec.link_data.message, 'You can hear it.'); assert.equal(spec.link_data.link, 'https://luckygolf.com/products/carver'); assert.equal(spec.link_data.call_to_action.type, 'LEARN_MORE');
  const row = db.prepare(`SELECT * FROM p_launch WHERE id = ?`).get(r.rows[0].launch.id);
  assert.equal(row.work_file, FILES.f2); assert.equal(row.cta, 'LEARN_MORE'); assert.equal(row.batch_id, 'bb415'); assert.equal(row.num, '415'); assert.equal(row.source, 'asset');
  assert.equal(db.prepare(`SELECT batch_id FROM p_br_adtag WHERE ad_id = ?`).get(r.rows[0].launch.ad_id).batch_id, 'bb415');
  /* the brief gains a shared headline: the two short ads can go; 415-2 again is refused in its row, the others are made */
  const brief = { v: 2, format: 'Static', sizes: [], html: `<h2>The ads</h2><p><strong>Ad 415-1</strong></p><p>Range</p><p><strong>Ad 415-2</strong></p><p>Face</p><p><strong>Headline</strong></p><p>Hear the spin</p><p><strong>Ad 415-3</strong></p><p>Sound</p><h2>Copy</h2><p><strong>Headline</strong></p><p>The wedge they ask about</p><p><strong>Primary text</strong></p><p>You can hear it.</p>` };
  db.exec(`UPDATE p_br_batch SET brief_json = '${JSON.stringify(brief).replace(/'/g, "''")}' WHERE id = 'bb415'`);
  const p = await L.batchPrep(env, d, 'brand_lucky', { card_id: 'bb415' });
  assert.deepEqual(p.ads.map(a => a.missing.length), [0, 0, 0]);
  assert.equal(p.ads[1].launched.length, 1, 'the launched ad says so'); assert.equal(p.ads[1].launched[0].ad_name, '415-2 | Still');
  assert.equal(p.cta, 'LEARN_MORE', 'the button the brand used last');
  /* WRITES-18: the Check already refuses 415-2 (live in this set), so it never passes the Check and fails the Load */
  const pv = await L.batchPreview(env, d, 'brand_lucky', { card_id: 'bb415', adset: '2300013', ads: [{ file_id: FILES.f1 }, { file_id: FILES.f2 }, { file_id: FILES.f3 }] }, COLE);
  assert.ok(pv.ok, pv.error); assert.deepEqual(pv.rows.map(x => [!!x.ok, !!x.duplicate]), [[true, false], [false, true], [true, false]]);
  const n = graphPosts().length;
  const r2 = await L.batchCreate(env, d, 'brand_lucky', { card_id: 'bb415', adset: '2300013', ads: [{ file_id: FILES.f1 }, { file_id: FILES.f2 }, { file_id: FILES.f3 }] }, COLE);
  assert.ok(r2.ok, r2.error); assert.equal(r2.made, 2); assert.equal(r2.failed, 1);
  assert.deepEqual(r2.rows.map(x => [x.name, !!x.ok, !!x.duplicate]), [['415-1 | Still', true, false], ['415-2 | Still', false, true], ['415-3 | Still', true, false]]);
  assert.equal(graphPosts().length, n + 6, 'two ads written (image, creative, ad each), the duplicate none');
  assert.equal(JSON.parse(posts.filter(x => x.path === `${LUCKY}/adcreatives`).at(-1).body.object_story_spec).link_data.name, 'The wedge they ask about');
  assert.ok(!imageGets.some(u => u.includes('/api/production/f/')), "a Production picture is read from R2, never fetched over the worker's own address");
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM p_launch WHERE batch_id = 'bb415' AND work_file IS NOT NULL`).get().n, 3);
  const one = await L.launchPrep(env, d, 'brand_lucky', { work_file: FILES.f3 });
  assert.equal(one.name, '415-3 | Still', 'the single launch names a Production file the same way'); assert.equal(one.fields.headline, 'The wedge they ask about');
});

await check('batch routes: team only, brand limits, a client is not on the rules', async () => {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
  const h = (admin, only) => ({ isAdmin: async () => admin, sessionEmail: async () => 'noma@go-mobius-digital.com', brandsFor: async () => only, resolveBrandId: async (e, w) => w, md: d });
  const req = (p, b) => new Request('https://ah.test' + p, { method: 'POST', body: JSON.stringify(b), headers: { 'Content-Type': 'application/json' } });
  assert.equal((await L.handleLaunch(req('/api/launch/batch-prep', { act: 'brand_lucky', card_id: 'bb415' }), env, new URL('https://ah.test/api/launch/batch-prep'), '/api/launch/batch-prep', json, h(false, null))).status, 401);
  assert.equal((await L.handleLaunch(req('/api/launch/batch-prep', { act: 'brand_lucky', card_id: 'bb415' }), env, new URL('https://ah.test/api/launch/batch-prep'), '/api/launch/batch-prep', json, h(true, new Set(['brand_dartee'])))).status, 403);
  const ok = await L.handleLaunch(req('/api/launch/batch-prep', { act: 'brand_lucky', card_id: 'bb415' }), env, new URL('https://ah.test/api/launch/batch-prep'), '/api/launch/batch-prep', json, h(true, null));
  assert.equal(ok.status, 200); assert.equal((await ok.json()).ads.length, 3);
  const bad = await L.handleLaunch(req('/api/launch/batch-create', { act: 'brand_lucky', card_id: 'bb415', adset: '2300013', ads: [] }), env, new URL('https://ah.test/api/launch/batch-create'), '/api/launch/batch-create', json, h(true, null));
  assert.equal(bad.status, 400);
  const bg = fs.readFileSync(path.join(here, 'src', 'brandguard.js'), 'utf8');
  assert.ok(!/launch\/batch/.test(bg), 'the batch routes are the team\'s: not on the client rules');
});

/* ---------------- the carousel: a Studio carousel batch = ONE Meta carousel ad (2026-10-21) ---------------- */
const C1 = '1'.repeat(24), C2 = '2'.repeat(24), C3 = '3'.repeat(24), C4 = '4'.repeat(24), C5 = '5'.repeat(24);
db.exec(`INSERT INTO p_studio_batch (id, act_id, num, br_batch_id, name, brief_json, setup_json, plan_json, status) VALUES
  ('sbc', 'brand_lucky', '420', NULL, 'Eclipse launch carousel', '{"format":"carousel","post_copy":"The putter that took two years.","lines":[{"text":"a"},{"text":"b"},{"text":"c"},{"text":"d"}]}',
   '{"products":[{"handle":"eclipse","title":"Eclipse"}],"carousel_order":["${C3}","${C1}","${C2}"]}',
   '{"format":"carousel","ads":[{"headline":"Two years","card_title":"Two years in the making"},{"headline":"The face","card_title":"Milled, not cast"},{"headline":"The clover","card_title":"Get yours"},{"headline":"Spare","card_title":"Spare"}]}', 'made'),
  ('sbc1', 'brand_lucky', '421', NULL, 'Too short', '{"format":"carousel"}', '{}', NULL, 'made')`);
db.exec(`INSERT INTO p_studio_ad (id, act_id, status, spec_json, batch_id, line, has_final) VALUES
  ('${C1}', 'brand_lucky', 'approved', '{"headline":"Two years"}', 'sbc', 0, 1),
  ('${C2}', 'brand_lucky', 'approved', '{"headline":"The face"}', 'sbc', 1, 1),
  ('${C3}', 'brand_lucky', 'approved', '{"headline":"The clover"}', 'sbc', 2, 0),
  ('${C4}', 'brand_lucky', 'review', '{"headline":"Spare"}', 'sbc', 3, 0),
  ('${C5}', 'brand_lucky', 'approved', '{"headline":"Lonely"}', 'sbc1', 0, 0)`);
const cform = { act: 'brand_lucky', studio_batch: 'sbc', order: [C3, C1, C2], adset: '2300013', name: '420 A | Carousel', primary_text: 'The putter that took two years.', link: 'https://luckygolf.com/products/eclipse', cta: 'SHOP_NOW',
  cards: [{ studio_ad: C3, headline: 'The clover, up close' }, { studio_ad: C1, headline: 'Two years in the making' }, { studio_ad: C2, headline: 'Milled, not cast', link: 'https://luckygolf.com/pages/milling' }] };

await check('carousel source: only a carousel batch of this brand, 2 to 10 approved cards, the order from Studio', async () => {
  const S = L._test.carouselSource;
  assert.match((await S(env, 'brand_lucky', { studio_batch: 'sb1' })).error, /not a carousel/);
  assert.match((await S(env, 'brand_dartee', { studio_batch: 'sbc' })).error, /not this brand's/);
  assert.match((await S(env, 'brand_lucky', { studio_batch: 'sbc1' })).error, /at least 2 approved cards/);
  assert.match((await S(env, 'brand_lucky', { studio_batch: 'sbc', order: [C1, C4] })).error, /not an approved ad/);
  const s = await S(env, 'brand_lucky', { studio_batch: 'sbc' });
  assert.deepEqual(s.cards.map(c => c.studio_ad), [C3, C1, C2], 'the Approve step order');
  assert.deepEqual(s.cards.map(c => c.headline), ['Get yours', 'Two years in the making', 'Milled, not cast'], "the plan's card titles");
  assert.match(s.cards[1].image_url, /\/final$/); assert.match(s.cards[0].image_url, /\/full$/);
  const t = await S(env, 'brand_lucky', { studio_batch: 'sbc', order: [C2, C1] });
  assert.deepEqual(t.cards.map(c => c.studio_ad), [C2, C1], 'the window can send its own order');
});

await check('carousel prep: the cards in order, "<test> A | Carousel", the suggested set, nothing written', async () => {
  const n = graphPosts().length;
  const p = await L.carouselPrep(env, d, 'brand_lucky', { studio_batch: 'sbc' });
  assert.ok(p.ok, p.error); assert.equal(p.carousel, true);
  assert.equal(p.name, '420 A | Carousel'); assert.equal(p.cards.length, 3); assert.equal(p.cards[0].studio_ad, C3);
  assert.equal(p.fields.primary_text, 'The putter that took two years.');
  assert.ok(p.warnings.some(w => /Test 420 is not in the test library/.test(w)));
  assert.equal(graphPosts().length, n);
});

await check('carousel dry run: every card checked, the order and headlines shown, nothing written to Meta', async () => {
  const n = graphPosts().length, g = imageGets.length;
  const r = await L.carouselPreview(env, d, 'brand_lucky', cform, COLE);
  assert.ok(r.ok, r.error); assert.equal(r.carousel, true);
  assert.deepEqual(r.after.cards.map(c => c.headline), ['The clover, up close', 'Two years in the making', 'Milled, not cast']);
  assert.equal(r.after.cards[2].link, 'https://luckygolf.com/pages/milling'); assert.equal(r.after.cards[0].link, cform.link);
  assert.equal(r.after.status, 'PAUSED'); assert.match(r.detail, /Carousel, 3 cards in this order/);
  assert.equal(imageGets.length - g, 3, 'three pictures fetched');
  assert.equal(graphPosts().length, n, 'the dry run writes nothing');
  assert.match((await L.carouselPreview(env, d, 'brand_lucky', { ...cform, name: 'Eclipse | Carousel' }, COLE)).error, /test number 420/);
  assert.match((await L.carouselPreview(env, d, 'brand_lucky', { ...cform, cards: [{ studio_ad: C3, link: 'luckygolf.com' }] }, COLE)).error, /Card 1: its link/);
});

await check('carousel create: ONE ad, child_attachments in order, Meta may not reorder, PAUSED, one p_launch row with the cards; a repeat is refused', async () => {
  const i0 = posts.length;
  const r = await L.carouselCreate(env, d, 'brand_lucky', cform, COLE);
  assert.ok(r.ok, r.error);
  const mine = posts.slice(i0);
  assert.equal(mine.filter(x => /adimages$/.test(x.path)).length, 3, 'three pictures uploaded');
  assert.equal(mine.filter(x => /adcreatives$/.test(x.path)).length, 1, 'one creative');
  const ads = mine.filter(x => x.path === `${LUCKY}/ads`); assert.equal(ads.length, 1, 'one ad'); assert.equal(ads[0].body.status, 'PAUSED'); assert.equal(ads[0].body.name, '420 A | Carousel');
  const ld = JSON.parse(mine.find(x => /adcreatives$/.test(x.path)).body.object_story_spec).link_data;
  assert.equal(ld.multi_share_optimized, false); assert.equal(ld.multi_share_end_card, false); assert.equal(ld.message, cform.primary_text);
  assert.deepEqual(ld.child_attachments.map(c => c.name), ['The clover, up close', 'Two years in the making', 'Milled, not cast']);
  assert.equal(ld.child_attachments[2].link, 'https://luckygolf.com/pages/milling'); assert.equal(ld.child_attachments[0].link, cform.link);
  assert.deepEqual(ld.child_attachments[2].call_to_action, { type: 'SHOP_NOW', value: { link: 'https://luckygolf.com/pages/milling' } });
  const row = db.prepare(`SELECT * FROM p_launch WHERE id = ?`).get(r.launch.id);
  assert.deepEqual(JSON.parse(row.cards), [C3, C1, C2]); assert.equal(row.studio_batch, 'sbc'); assert.equal(row.studio_ad, C3);
  const list = await L.launchList(env, d, 'brand_lucky');
  assert.deepEqual(list.launches.find(x => x.id === r.launch.id).cards, [C3, C1, C2], 'the list carries the cards so Studio marks every slide');
  const n = graphPosts().length;
  const again = await L.carouselCreate(env, d, 'brand_lucky', cform, COLE);
  assert.ok(again.duplicate); assert.equal(graphPosts().length, n);
});

/* ---------------- a Production card whose format is Carousel = ONE carousel ad from its cards (2026-10-21) ---------------- */
const PC = { c1: 'c1c1c1c1c1c1c1c1', c2: 'c2c2c2c2c2c2c2c2', c3: 'c3c3c3c3c3c3c3c3', c2b: 'c2b2c2b2c2b2c2b2' };
await check('Production carousel: one ad of cards in swipe order (a re-sent card keeps its place), one approve, one carousel launch', async () => {
  const brief = { v: 2, format: 'Carousel', sizes: [], html: `<h2>Copy</h2><p><strong>Primary text</strong></p><p>Three reasons, one swipe.</p><p><strong>Landing page</strong></p><p>https://luckygolf.com/products/eclipse</p>` };
  db.exec(`INSERT INTO p_br_batch (id, act_id, num, title, angle_id, brief_json) VALUES ('bb430', 'brand_lucky', '430', 'Eclipse carousel', 'ang1', '${JSON.stringify(brief).replace(/'/g, "''")}')`);
  const up = [[PC.c1, 1, '430-1 card 1 of 3 The clover.png'], [PC.c2, 2, '430-1 card 2 of 3 Two years.png'], [PC.c3, 3, '430-1 card 3 of 3 Milled.png'], [PC.c2b, 4, '430-1 card 2 of 3 Two years in the making.png']];
  for (const [fid, v, name] of up) db.exec(`INSERT INTO p_work_file (id, batch_id, act_id, kind, version, r2_key, name, mime, ad) VALUES ('${fid}', 'bb430', 'brand_lucky', 'version', ${v}, 'work/${fid}.png', '${name}', 'image/png', '430-1')`);
  /* one call for the whole carousel, made on its newest card */
  db.exec(`INSERT INTO p_work_comment (id, batch_id, act_id, author_name, kind, file_id) VALUES ('apc430', 'bb430', 'brand_lucky', 'Nick', 'approval', '${PC.c2b}')`);
  const n0 = graphPosts().length;
  const p = await L.batchPrep(env, d, 'brand_lucky', { card_id: 'bb430' });
  assert.ok(p.ok, p.error); assert.equal(p.carousel, true);
  assert.equal(p.ads.length, 1, 'four uploads are ONE ad');
  const a = p.ads[0];
  assert.equal(a.carousel, true); assert.equal(a.name, '430-1 | Carousel'); assert.equal(a.file_id, PC.c2b); assert.deepEqual(a.missing, []);
  assert.deepEqual(a.cards.map(c => c.file_id), [PC.c1, PC.c2b, PC.c3], 'swipe order from "card k of n"; the re-sent card 2 takes its place');
  assert.deepEqual(a.cards.map(c => c.headline), ['The clover', 'Two years in the making', 'Milled'], 'each card\'s headline from its file name');
  assert.ok(a.cards.every(c => /&w=600$/.test(c.thumb)));
  const body = { card_id: 'bb430', adset: '2300013', cta: 'SHOP_NOW', ads: [{ file_id: a.file_id }] };
  const pv = await L.batchPreview(env, d, 'brand_lucky', body, COLE);
  assert.ok(pv.ok, pv.error); assert.ok(pv.rows[0].ok, pv.rows[0].error); assert.equal(pv.rows[0].carousel, true);
  assert.deepEqual(pv.rows[0].cards.map(c => c.headline), ['The clover', 'Two years in the making', 'Milled']);
  assert.match(pv.rows[0].summary + '', /./); assert.equal(graphPosts().length, n0, 'the dry run writes nothing');
  const i0 = posts.length;
  const r = await L.batchCreate(env, d, 'brand_lucky', body, COLE);
  assert.ok(r.ok, r.error); assert.equal(r.made, 1, JSON.stringify(r.rows));
  const mine = posts.slice(i0);
  assert.equal(mine.filter(x => /adimages$/.test(x.path)).length, 3, 'three pictures, not one ad per file');
  assert.equal(mine.filter(x => /adcreatives$/.test(x.path)).length, 1);
  const ads = mine.filter(x => x.path === `${LUCKY}/ads`); assert.equal(ads.length, 1, 'ONE ad'); assert.equal(ads[0].body.status, 'PAUSED'); assert.equal(ads[0].body.name, '430-1 | Carousel');
  const ld = JSON.parse(mine.find(x => /adcreatives$/.test(x.path)).body.object_story_spec).link_data;
  assert.equal(ld.multi_share_optimized, false); assert.equal(ld.message, 'Three reasons, one swipe.');
  assert.deepEqual(ld.child_attachments.map(c => c.name), ['The clover', 'Two years in the making', 'Milled']);
  assert.equal(ld.child_attachments[1].link, 'https://luckygolf.com/products/eclipse');
  const row = db.prepare(`SELECT * FROM p_launch WHERE id = ?`).get(r.rows[0].launch.id);
  assert.equal(row.work_file, PC.c2b); assert.equal(row.batch_id, 'bb430'); assert.equal(row.source, 'asset');
  assert.deepEqual(JSON.parse(row.cards), [PC.c1, PC.c2b, PC.c3]);
  const again = await L.batchCreate(env, d, 'brand_lucky', body, COLE);
  assert.ok(again.rows[0].duplicate, 'a repeat into the same set is refused');
  /* a carousel with one card is not ready */
  db.exec(`UPDATE p_work_file SET deleted_at = datetime('now') WHERE id IN ('${PC.c1}', '${PC.c3}')`);
  db.exec(`INSERT INTO p_work_comment (id, batch_id, act_id, author_name, kind, file_id) VALUES ('apc430b', 'bb430', 'brand_lucky', 'Nick', 'approval', '${PC.c2b}')`);
  const short = await L.batchPreview(env, d, 'brand_lucky', body, COLE);
  assert.match(short.error, /Not ready to launch.*needs 2 to 10 cards/);
});

await check('meta_create_ad: cards and an image together, or one card, are refused', async () => {
  const a = mw.metaActions(d).find(x => x.name === 'meta_create_ad');
  const base = { brand: 'brand_lucky', adset: '2300013', primary_text: 'x', link: 'https://luckygolf.com', reason: 'test' };
  assert.match((await a.propose(env, { ...base, image_url: 'https://cdn.example.com/creator.png', cards: [{ image_url: 'https://cdn.example.com/creator.png' }, { image_url: 'https://cdn.example.com/creator.png' }] }, null, COLE)).error, /exactly one/);
  assert.match((await a.propose(env, { ...base, cards: [{ image_url: 'https://cdn.example.com/creator.png' }] }, null, COLE)).error, /2 to 10 cards/);
});

await check('routes: team only (admin), brand limits, mounted once in worker.js, no em dashes', async () => {
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
  const h = (admin, only) => ({ isAdmin: async () => admin, sessionEmail: async () => 'noma@go-mobius-digital.com', brandsFor: async () => only, resolveBrandId: async (e, w) => w, md: d });
  const req = (m, p, b) => new Request('https://ah.test' + p, { method: m, ...(b ? { body: JSON.stringify(b), headers: { 'Content-Type': 'application/json' } } : {}) });
  assert.equal(await L.handleLaunch(req('GET', '/api/other'), env, new URL('https://ah.test/api/other'), '/api/other', json, h(true, null)), null);
  assert.equal((await L.handleLaunch(req('POST', '/api/launch/prep', { act: 'brand_lucky' }), env, new URL('https://ah.test/api/launch/prep'), '/api/launch/prep', json, h(false, null))).status, 401);
  assert.equal((await L.handleLaunch(req('POST', '/api/launch/prep', { act: 'brand_lucky', studio_ad: AD_OK }), env, new URL('https://ah.test/api/launch/prep'), '/api/launch/prep', json, h(true, new Set(['brand_dartee'])))).status, 403);
  const ok = await L.handleLaunch(req('POST', '/api/launch/prep', { act: 'brand_lucky', studio_ad: AD_OK }), env, new URL('https://ah.test/api/launch/prep'), '/api/launch/prep', json, h(true, null));
  assert.equal(ok.status, 200); assert.equal((await ok.json()).suggested, '2300013');
  const cp = await L.handleLaunch(req('POST', '/api/launch/carousel-prep', { act: 'brand_lucky', studio_batch: 'sbc' }), env, new URL('https://ah.test/api/launch/carousel-prep'), '/api/launch/carousel-prep', json, h(true, null));
  assert.equal(cp.status, 200); assert.equal((await cp.json()).name, '420 B | Carousel', 'A is taken by the carousel made above');
  const wk = fs.readFileSync(path.join(here, 'src', 'worker.js'), 'utf8');
  assert.equal(wk.split('handleLaunch(').length - 1, 1, 'mounted once');
  for (const f of [path.join(here, 'src', 'launch.js'), path.join(root, 'profit', 'launch.js'), path.join(root, 'profit', 'prodsheet.js'), path.join(here, 'test-launch.mjs')]) assert.ok(!fs.readFileSync(f, 'utf8').includes(String.fromCharCode(0x2014)), 'em dash in ' + f);
});

const failed = checks.filter(c => !c.pass);
console.log(`\n${checks.length - failed.length}/${checks.length} passed`);
process.exit(failed.length ? 1 : 0);
