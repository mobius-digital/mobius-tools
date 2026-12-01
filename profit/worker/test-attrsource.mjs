/* Offline checks for the attribution source switch (src/attrsource.js, own tracking PR 4): the modes, the lc: names and
 * labels, the engine copy giving the same answers, GET and PUT /api/attr-source (owner only, refused without the gate
 * unless forced), and the hub's default model per brand (a 'tw' brand unchanged, a 'locus' brand on lc:, a named model
 * wins). The model rows themselves are checked in track/worker/test-models.mjs.
 *   node test-attrsource.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import * as P from './src/attrsource.js';
import * as E from '../../engine/worker/src/platform/attrsource.js';
import { makeDb } from './test-d1.mjs';
import { handleHub } from './src/hub.js';

let n = 0;
const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const ACT = 'brand_a', TODAY = '2026-11-20';

function setup(settings = {}) {
  const { db, DB } = makeDb();
  db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  db.exec(`CREATE TABLE connections (id TEXT, brand_id TEXT, kind TEXT, external_id TEXT, is_primary INTEGER)`);
  db.exec(`CREATE TABLE activities (id TEXT PRIMARY KEY, act_id TEXT, event_time TEXT, event_type TEXT, category TEXT, summary TEXT, note TEXT,
    confirmed INTEGER, manual INTEGER, actor TEXT, object_type TEXT, object_id TEXT, extra_json TEXT)`);
  db.prepare(`INSERT INTO connections VALUES ('c1', ?, 'meta', '999', 1)`).run(ACT);
  db.exec(`CREATE TABLE tw_ad_attr (act_id TEXT NOT NULL, ad_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL, platform TEXT,
    revenue REAL NOT NULL DEFAULT 0, orders REAL NOT NULL DEFAULT 0, PRIMARY KEY (act_id, ad_id, date, model))`);
  db.exec(`CREATE TABLE tw_order_touch (act_id TEXT NOT NULL, order_id TEXT NOT NULL, date TEXT NOT NULL, model TEXT NOT NULL,
    platform TEXT, ad_id TEXT NOT NULL, weight REAL NOT NULL DEFAULT 1, click_date TEXT, PRIMARY KEY (act_id, order_id, model, ad_id))`);
  db.exec(`CREATE TABLE tw_orders (act_id TEXT, order_id TEXT, customer_id TEXT, date TEXT, total REAL, products_json TEXT, source TEXT)`);
  db.exec(`CREATE TABLE ads (act_id TEXT, ad_id TEXT, name TEXT, adset_id TEXT, campaign_id TEXT)`);
  db.exec(`CREATE TABLE lc_order (shop TEXT, order_id TEXT, act_id TEXT, day TEXT, created_ms INTEGER, total REAL, web INTEGER DEFAULT 1,
    touches INTEGER DEFAULT 0, paid_touches INTEGER DEFAULT 0, new_customer INTEGER)`);
  /* A Locus model's orders come from the store's own rows (own tracking PR 5), not tw_orders. */
  db.exec(`CREATE TABLE p_shop_orders (shop TEXT, order_id TEXT, act_id TEXT, created_at TEXT, total REAL, customer_id TEXT, test INTEGER NOT NULL DEFAULT 0)`);
  db.prepare(`INSERT INTO p_shop_orders VALUES ('s', 'o2', ?, '2026-11-18T10:00:00-06:00', 61.5, 'c2', 0), ('s', 'o0', ?, '2026-11-01T10:00:00-06:00', 20, 'c2', 0),
    ('s', 'o5', ?, '2026-11-18T10:00:00-06:00', 30, 'c5', 0), ('s', 'o4', ?, '2026-11-02T10:00:00-06:00', 0, 'c5', 0), ('s', 'o3', ?, '2026-11-03T10:00:00-06:00', 40, 'c5', 1)`).run(ACT, ACT, ACT, ACT, ACT);
  /* o5's customer has only a $0 order and a test order before it: still new */
  db.prepare(`INSERT INTO tw_order_touch (act_id, order_id, date, model, platform, ad_id, weight) VALUES (?, 'o5', '2026-11-18', 'lc:lastPlatformClick', 'google', 'cmp:777', 1)`).run(ACT);
  for (const [k, v] of Object.entries(settings)) db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`).run(k, v);
  const touch = db.prepare(`INSERT INTO tw_order_touch (act_id, order_id, date, model, platform, ad_id, weight) VALUES (?, ?, ?, ?, 'meta', ?, ?)`);
  touch.run(ACT, 'o1', '2026-11-18', 'lastPlatformClick', 'ad_tw', 1);
  touch.run(ACT, 'o2', '2026-11-18', 'lc:lastPlatformClick', 'ad_lc', 1);
  touch.run(ACT, 'o2', '2026-11-18', 'lc:linearAll', 'ad_lc', 0.5);
  db.prepare(`INSERT INTO tw_orders (act_id, order_id, customer_id, date, total) VALUES (?, 'o1', 'c1', '2026-11-18', 80), (?, 'o2', 'c2', '2026-11-18', 60)`).run(ACT, ACT);
  db.prepare(`INSERT INTO tw_ad_attr (act_id, ad_id, date, model, platform, revenue, orders) VALUES (?, 'ad_lc', '2026-11-12', 'lc:linear@7', 'meta', 60, 1)`).run(ACT);
  db.prepare(`INSERT INTO lc_order (shop, order_id, act_id, day, created_ms, touches, paid_touches) VALUES ('s', '1', ?, '2026-11-15', 1, 3, 1), ('s', '2', ?, '2026-11-16', 1, 0, 0)`).run(ACT, ACT);
  return { db, env: { DB } };
}

async function hub(env, query, act = ACT) {
  const url = new URL(`https://x.test/api/hub/orders?${act ? `act=${act}&` : ''}from=2026-11-01&to=2026-11-19&${query}`);
  const accts = [{ act_id: ACT, name: 'Alpha', tz: 'America/Chicago', currency: 'USD' }];
  const res = await handleHub({ path: url.pathname, url, env, json: (d, s = 200) => ({ status: s, body: d }), accountsFor: async () => accts,
    windowFor: () => ({ from: '2026-11-01', to: '2026-11-19' }), addDays: (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10),
    localDate: () => TODAY });
  return res.body;
}

await ok('modes and names: anything but locus is tw; 15 lc: names; the label says Locus, the model and the window', () => {
  assert.equal(P.attrMode('locus'), 'locus'); assert.equal(P.attrMode('x'), 'tw'); assert.equal(P.attrMode(null), 'tw');
  assert.equal(P.attrSettingKey(ACT), 'attrSource:brand_a'); assert.equal(P.gateSettingKey(ACT), 'lcGate:brand_a');
  assert.equal(P.LC_MODELS.length, 15);
  assert.equal(P.modelFor('tw', 'linear'), 'linear');
  assert.equal(P.modelFor('locus', 'lastPlatformClick'), 'lc:lastPlatformClick');
  assert.equal(P.modelFor('locus', 'fullLastClick', '@life'), 'lc:fullLastClick@life');
  assert.equal(P.modelFor('locus', 'platform'), 'platform');
  assert.equal(P.isLocusModel('lc:linearAll@7'), true); assert.equal(P.isLocusModel('lc:nope'), false); assert.equal(P.isLocusModel('linear'), false);
  assert.equal(P.attrLabel('lc:lastPlatformClick'), 'Locus, last platform click, 30 days');
  assert.equal(P.attrLabel('lc:linear@7'), 'Locus, linear (paid), 7 days');
  assert.equal(P.attrLabel('platform'), 'Platform reported');
  assert.equal(P.attrLabel('nope'), null);
  assert.equal(P.touchModel('lc:fullFirstClick@life'), 'lc:fullFirstClick'); assert.equal(P.touchModel('linear'), 'linearAll');
  const NOW = Date.parse('2026-11-20T12:00:00Z'), fresh = JSON.stringify({ pass: true, at: '2026-11-19T11:30:00Z' });
  assert.equal(P.gatePasses(fresh, NOW), true); assert.equal(P.gatePasses('{"pass":false}', NOW), false); assert.equal(P.gatePasses(null, NOW), false);
  assert.equal(P.gatePasses('{"pass":true}', NOW), false, 'no at: not a pass');
  assert.equal(P.gatePasses(JSON.stringify({ pass: true, at: '2026-11-18T11:00:00Z' }), NOW), false, 'older than 48 hours: not a pass');
  for (const t of [fresh, '{"pass":true}', null]) assert.equal(P.gatePasses(t, NOW), E.gatePasses(t, NOW), 'the engine copy agrees');
});

await ok('the engine copy (engine/worker/src/platform/attrsource.js) gives the same answers', () => {
  for (const k of ['ATTR_MODES', 'TW_MODELS', 'LC_WINDOWS', 'LC_MODELS', 'TW_LABEL', 'ALL_MODELS']) assert.deepEqual(E[k], P[k], k);
  for (const m of [...P.ALL_MODELS, 'nope', '', null]) {
    assert.equal(E.attrLabel(m), P.attrLabel(m)); assert.equal(E.touchModel(m), P.touchModel(m));
    assert.deepEqual(E.sideModels(m), P.sideModels(m)); assert.deepEqual(E.splitModel(m), P.splitModel(m));
    for (const mode of ['tw', 'locus']) for (const w of ['', '@7', '@life', '@9']) assert.equal(E.modelFor(mode, m, w), P.modelFor(mode, m, w));
  }
});

await ok('GET: the mode, the first day with Locus rows, 14 days of the join, the gate', async () => {
  const { env } = setup({ 'attrSource:brand_a': 'locus' });
  const r = await P.attrSourceRead(env, { act_id: ACT }, TODAY);
  assert.deepEqual(r, { act: ACT, mode: 'locus', modes: ['tw', 'locus'], lc_from: '2026-11-15', gate: false,
    coverage_14d: { from: '2026-11-06', to: '2026-11-19', orders: 2, touched: 1, paid: 1, share: 0.5 } });
  const bare = await P.attrSourceRead({ DB: makeDb().DB }, { act_id: ACT }, TODAY);   // no tables: tw, nothing
  assert.equal(bare.mode, 'tw'); assert.equal(bare.lc_from, null); assert.equal(bare.coverage_14d.share, null);
});

await ok('PUT: owner only; locus refused without a passing gate unless forced; tw always allowed', async () => {
  const { db, env } = setup();
  const val = () => db.prepare(`SELECT value FROM settings WHERE key = 'attrSource:brand_a'`).get()?.value;
  assert.equal((await P.attrSourceWrite(env, { act_id: ACT }, { mode: 'locus', force: true }, { owner: false }))[0], 403);
  assert.equal((await P.attrSourceWrite(env, { act_id: ACT }, { mode: 'both' }, { owner: true }))[0], 400);
  const [s1, b1] = await P.attrSourceWrite(env, { act_id: ACT }, { mode: 'locus' }, { owner: true });
  assert.equal(s1, 409); assert.equal(b1.gate, false); assert.equal(val(), undefined);
  const [s2, b2] = await P.attrSourceWrite(env, { act_id: ACT }, { mode: 'locus', force: true }, { owner: true });
  assert.equal(s2, 200); assert.equal(b2.forced, true); assert.equal(val(), 'locus');
  /* review 12: a Change Log line with who and forced; the refused tries wrote none */
  const logs = () => db.prepare(`SELECT * FROM activities ORDER BY rowid`).all();
  assert.equal(logs().length, 1);
  const [l] = logs();
  assert.equal(l.act_id, '999'); assert.equal(l.event_type, 'attr_source'); assert.equal(l.actor, 'The owner'); assert.equal(l.object_id, ACT);
  assert.match(l.summary, /from Triple Whale to Locus tracking \(forced/);
  assert.deepEqual(JSON.parse(l.extra_json), { setting: 'attrSource:brand_a', before: 'tw', after: 'locus', forced: true });
  await P.attrSourceWrite(env, { act_id: ACT }, { mode: 'tw' }, { owner: true, who: 'cole@example.test' });
  assert.equal(logs()[1].actor, 'cole@example.test'); assert.equal(JSON.parse(logs()[1].extra_json).forced, false);
  await P.attrSourceWrite(env, { act_id: ACT }, { mode: 'locus', force: true }, { owner: true });
  assert.equal((await P.attrSourceWrite(env, { act_id: ACT }, { mode: 'tw' }, { owner: true }))[0], 200); assert.equal(val(), 'tw');
  db.prepare(`INSERT INTO settings (key, value) VALUES ('lcGate:brand_a', '{"pass":true}')`).run();
  assert.equal((await P.attrSourceWrite(env, { act_id: ACT }, { mode: 'locus' }, { owner: true }))[0], 409, 'a pass with no at is refused');
  db.prepare(`UPDATE settings SET value = ? WHERE key = 'lcGate:brand_a'`).run(JSON.stringify({ pass: true, at: new Date().toISOString() }));
  assert.equal((await P.attrSourceWrite(env, { act_id: ACT }, { mode: 'locus' }, { owner: true }))[0], 200); assert.equal(val(), 'locus');
});

await ok('hub: a tw brand keeps lastPlatformClick and its label; a locus brand reads lc:; a named model wins', async () => {
  const tw = await hub(setup().env, '');
  assert.equal(tw.model, 'lastPlatformClick'); assert.equal(tw.model_label, 'Triple Whale, last platform click');
  assert.equal(tw.model_used, 'lastPlatformClick'); assert.deepEqual(tw.orders.map(o => o.order_id), ['o1']);
  const lc = await hub(setup({ 'attrSource:brand_a': 'locus' }).env, '');
  assert.equal(lc.model, 'lc:lastPlatformClick'); assert.equal(lc.model_label, 'Locus, last platform click, 30 days');
  const lcBy = Object.fromEntries(lc.orders.map(o => [o.order_id, o]));
  assert.deepEqual(Object.keys(lcBy).sort(), ['o2', 'o5']);
  assert.equal(lcBy.o2.total, 61.5, 'the store total, not Triple Whale');
  assert.equal(lcBy.o2.new, false, 'c2 bought before, in the store rows');
  assert.equal(lcBy.o5.new, true, 'a $0 order and a test order before it do not count');
  assert.deepEqual(lcBy.o5.ads, ['Campaign 777, no ad id'], 'a cmp: key reads in words');
  assert.match(lc.note, /New customer is judged only against store orders since 2026-11-01/, 'the drill says how far back new customer looks');
  assert.equal(tw.note, null, 'a Triple Whale drill has no such note');
  const named = await hub(setup({ 'attrSource:brand_a': 'locus' }).env, 'model=fullFirstClick');
  assert.equal(named.model, 'fullFirstClick');
  const lin = await hub(setup().env, 'model=lc:linear@7');
  assert.equal(lin.model_used, 'lc:linearAll'); assert.match(lin.note, /Locus, linear \(all\), 30 days/);
  assert.equal(lin.orders[0].order_id, 'o2');
  /* review 7: no act, or act=all, is an all-brands read: Triple Whale, even when the one brand is locus (engine: same key) */
  for (const act of [null, 'all']) assert.equal((await hub(setup({ 'attrSource:brand_a': 'locus' }).env, '', act)).model, 'lastPlatformClick');
  for (const v of [undefined, null, '', 'all', ACT]) assert.equal(E.oneBrandAsked(v), P.oneBrandAsked(v));
  assert.equal(P.oneBrandAsked(ACT), true); assert.equal(P.oneBrandAsked('all'), false); assert.equal(P.oneBrandAsked(undefined), false);
});

console.log(`\n${n} passed`);
