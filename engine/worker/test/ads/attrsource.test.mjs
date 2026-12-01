/* Own tracking PR 4: the attribution source switch on the ported hub reads, and GET /pw/api/attr-source.
   A 'tw' brand reads exactly what it read before; a 'locus' brand reads lc:lastPlatformClick when no model is named;
   a named model always wins. Run: node --test "engine/worker/test/ads/*.test.mjs" */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, asCaller, call, NORTH } from '../../src/platform/testkit/index.mjs';
import { seedRows, WINDOW } from './seed.mjs';
import { attrLabel, modelFor, touchModel, sideModels, LC_MODELS, ALL_MODELS } from '../../src/platform/attrsource.js';

const LC_ORDER = `CREATE TABLE IF NOT EXISTS lc_order (shop TEXT NOT NULL, order_id TEXT NOT NULL, act_id TEXT, day TEXT NOT NULL,
  created_ms INTEGER NOT NULL, total REAL, web INTEGER NOT NULL DEFAULT 1, new_customer INTEGER, vid TEXT, join_via TEXT,
  touches INTEGER NOT NULL DEFAULT 0, paid_touches INTEGER NOT NULL DEFAULT 0, cross_device INTEGER NOT NULL DEFAULT 0,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (shop, order_id))`;
const DAYS = ['2026-01-05', '2026-01-07', '2026-01-10'];
const lcCredit = d => ({ act_id: NORTH, ad_id: '1001', date: d, model: 'lc:lastPlatformClick', platform: 'meta', revenue: 50, orders: 1 });

function env({ mode = null, sql = '', more = {} } = {}) {
  const rows = seedRows();
  rows.tw_ad_attr = [...rows.tw_ad_attr, ...DAYS.map(lcCredit)];
  if (mode) rows.settings = [{ key: `attrSource:${NORTH}`, value: mode }];
  return makeEnv({ groups: ['ads'], rows: { ...rows, ...more }, sql });
}
const get = (e, path, kind = 'owner') => call(e, 'GET', path, { token: asCaller(kind) });
const META = `/pw/api/hub/paid?platform=meta&act=${NORTH}&${WINDOW}`;

test('the mapper: 15 Locus names, labels, the order list and the first and last click pair', () => {
  assert.equal(LC_MODELS.length, 15);
  assert.equal(ALL_MODELS.length, 21);
  assert.equal(modelFor('tw', 'fullFirstClick'), 'fullFirstClick');
  assert.equal(modelFor('locus', 'linear', '@7'), 'lc:linear@7');
  assert.equal(modelFor('locus', 'platform'), 'platform');
  assert.equal(attrLabel('lc:lastPlatformClick'), 'Locus, last platform click, 30 days');
  assert.equal(attrLabel('lc:fullFirstClick@life'), 'Locus, first click, since tracking began');
  assert.equal(attrLabel('lastPlatformClick'), 'Triple Whale, last platform click');
  assert.equal(touchModel('lc:linear@7'), 'lc:linearAll');
  assert.deepEqual(sideModels('lc:linear@7'), { first: 'lc:fullFirstClick@7', last: 'lc:lastPlatformClick@7' });
  assert.deepEqual(sideModels('linear'), { first: 'fullFirstClick', last: 'lastPlatformClick' });
});

test('hub/paid: a tw brand (no setting, or set to tw) reads Triple Whale as before', async () => {
  for (const mode of [null, 'tw']) {
    const r = await get(env({ mode }), META);
    assert.equal(r.engine, 'new');
    assert.equal(r.json.model, 'lastPlatformClick');
    assert.equal(r.json.model_label, 'Triple Whale, last platform click');
    assert.equal(r.json.brands[0].cur.revenue, 450);
  }
});

test('hub/paid: a locus brand reads lc:lastPlatformClick with no model named; a named model wins', async () => {
  const r = await get(env({ mode: 'locus' }), META);
  assert.equal(r.json.model, 'lc:lastPlatformClick');
  assert.equal(r.json.model_label, 'Locus, last platform click, 30 days');
  assert.equal(r.json.brands[0].cur.revenue, 150);
  assert.equal(r.json.brands[0].cur.spend, 225);          // spend never moves with the model
  const named = await get(env({ mode: 'locus' }), `${META}&model=lastPlatformClick`);
  assert.equal(named.json.model, 'lastPlatformClick');
  assert.equal(named.json.brands[0].cur.revenue, 450);
  const asked = await get(env(), `${META}&model=lc:lastPlatformClick`);
  assert.equal(asked.json.brands[0].cur.revenue, 150);
});

test('review 7: keyed on act like the old hub: a one-brand teammate with no act (or act=all) stays on Triple Whale', async () => {
  for (const q of ['', '&act=all']) {
    const r = await get(env({ mode: 'locus' }), `/pw/api/hub/paid?platform=meta&${WINDOW}${q}`, 'limited');
    assert.equal(r.status, 200); assert.equal(r.json.model, 'lastPlatformClick', q || 'no act');
  }
  const named = await get(env({ mode: 'locus' }), META, 'limited');
  assert.equal(named.json.model, 'lc:lastPlatformClick');
});

test('hub/paid for every brand stays on Triple Whale; hub/creative follows the brand', async () => {
  const all = await get(env({ mode: 'locus' }), `/pw/api/hub/paid?platform=meta&${WINDOW}`);
  assert.equal(all.json.model, 'lastPlatformClick');
  const c = await get(env({ mode: 'locus' }), `/pw/api/hub/creative?act=${NORTH}&${WINDOW}`);
  assert.equal(c.json.model, 'lc:lastPlatformClick');
  assert.equal(c.engine, 'new');
});

test('GET /pw/api/attr-source: the mode, the first Locus day, 14 days of coverage; PUT goes to the old worker', async () => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const day = new Date(Date.parse(`${today}T00:00:00Z`) - 3 * 864e5).toISOString().slice(0, 10);
  const lc = [{ shop: 's', order_id: '1', act_id: NORTH, day, created_ms: 1, touches: 2, paid_touches: 1 },
    { shop: 's', order_id: '2', act_id: NORTH, day, created_ms: 1, touches: 0, paid_touches: 0 }];
  const r = await get(env({ mode: 'locus', sql: LC_ORDER, more: { lc_order: lc } }), `/pw/api/attr-source?act=${NORTH}`);
  assert.equal(r.status, 200); assert.equal(r.engine, 'new');
  assert.equal(r.json.mode, 'locus'); assert.deepEqual(r.json.modes, ['tw', 'locus']);
  assert.equal(r.json.lc_from, day); assert.equal(r.json.gate, false);
  assert.deepEqual([r.json.coverage_14d.orders, r.json.coverage_14d.touched, r.json.coverage_14d.paid, r.json.coverage_14d.share], [2, 1, 1, 0.5]);
  const bare = await get(env(), `/pw/api/attr-source?act=${NORTH}`);   // no lc_order table yet: none, not an error
  assert.equal(bare.status, 200); assert.equal(bare.json.mode, 'tw'); assert.equal(bare.json.coverage_14d.orders, 0);
  assert.equal((await get(env(), `/pw/api/attr-source?act=${NORTH}`, 'client')).status, 403);
  const put = await call(env(), 'PUT', '/pw/api/attr-source', { token: asCaller('owner'), body: { act: NORTH, mode: 'locus' } });
  assert.equal(put.engine, 'forward');
});
