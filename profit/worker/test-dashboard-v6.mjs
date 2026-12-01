/* Offline checks for REPORT LAYOUTS (2026-12-01, the v6 report builder, PR A):
 *   the block catalog (profit/v6/kit/blocks-catalog.js): templateKey, zoneSort, layoutOrder, clientLayout;
 *   dashboard.js cleanSpecV6 (round trip, what it drops, the errors), layoutFromRow (brand, period, private, order),
 *   and the v5 cleanSpec unchanged;
 *   the handler against a real SQLite (node:sqlite): v6 rows team only and hidden from the v5 list, ?v=6 shows only
 *   them with report_layout_id, use:true sets layout_id keeping every other config key, a client is refused, a limited
 *   teammate sees only its brands, PUT /api/report-layout checks the brand, a delete clears layout_id, liveLayout.
 *   node test-dashboard-v6.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { CATALOG, BLOCK, DEFAULT_ORDER, templateKey, zoneSort, layoutOrder, clientLayout } from '../v6/kit/blocks-catalog.js';
import { cleanSpec, cleanSpecV6, layoutFromRow, handleDashboard, liveLayout, dashRow } from './src/dashboard.js';

let n = 0, bad = 0;
const ok = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n      ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n      ')); } };

/* ---------------- catalog ---------------- */
await ok('catalog: eleven blocks, keys unique, private blocks are never freezable or on the link, no em dashes', () => {
  assert.equal(CATALOG.length, 11);
  assert.equal(new Set(CATALOG.map(e => e.key)).size, 11);
  for (const e of CATALOG) {
    for (const k of ['key', 'group', 'label', 'block', 'size', 'zone', 'freezable', 'private', 'link', 'built']) assert.ok(k in e, e.key + ' ' + k);
    if (e.private) { assert.equal(e.freezable, false, e.key); assert.equal(e.link, false, e.key); }
    assert.ok(!/—/.test(e.label), e.key);
  }
  assert.deepEqual(CATALOG.filter(e => e.zone === 'top').map(e => e.key), ['read', 'numbers']);
  assert.deepEqual(DEFAULT_ORDER.page, ['numbers', 'read', 'month_pace', 'by_platform', 'day_by_day', 'best_ads', 'changes', 'plan', 'store_strip']);
  assert.deepEqual(DEFAULT_ORDER.link, ['read', 'numbers', 'by_platform', 'day_by_day', 'best_ads', 'plan']);
  assert.ok(!/\bimport\b/.test(fs.readFileSync(new URL('../v6/kit/blocks-catalog.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')), 'zero imports');
});
await ok('templateKey and zoneSort', () => {
  assert.equal(templateKey('read'), 'read');
  for (const k of ['note', 'agency_margin', 'nope', '', null, undefined, '__proto__', 'constructor']) assert.equal(templateKey(k), null, String(k));
  assert.deepEqual(zoneSort(['plan', 'numbers', 'best_ads', 'read']), ['numbers', 'read', 'plan', 'best_ads']);
});
await ok('layoutOrder: default on none / bad / empty, filters by surface and client, dedupes, top zone first', () => {
  assert.deepEqual(layoutOrder(null, 'page'), [...DEFAULT_ORDER.page]);
  assert.deepEqual(layoutOrder({ order: 'x' }, 'link'), [...DEFAULT_ORDER.link]);
  assert.deepEqual(layoutOrder({ order: ['nope', 'note'] }, 'link'), [...DEFAULT_ORDER.link], 'nothing left = default');
  const L = { order: ['plan', 'note', 'read', 'changes', 'plan', 'agency_margin', 'numbers', 'zzz'] };
  assert.deepEqual(layoutOrder(L, 'page'), ['read', 'numbers', 'plan', 'note', 'changes', 'agency_margin'], 'team page keeps private');
  assert.deepEqual(layoutOrder(L, 'page', { client: true }), ['read', 'numbers', 'plan', 'changes']);
  assert.deepEqual(layoutOrder(L, 'link'), ['read', 'numbers', 'plan'], 'link: no private, no page-only blocks');
});
await ok('clientLayout: null or { v: 1, order } with shareable link blocks only, never id or name', () => {
  assert.equal(clientLayout(null), null);
  assert.equal(clientLayout({ id: 'db_x' }), null);
  assert.equal(clientLayout({ order: ['note', 'agency_margin', 'changes'] }), null);
  const c = clientLayout({ v: 1, id: 'db_0123456789', name: 'Secret', frozen_at: 'x', order: ['plan', 'agency_margin', 'note', 'read', 'read', 'month_pace', 'numbers'] });
  assert.deepEqual(c, { v: 1, order: ['read', 'numbers', 'plan'] });
});

/* ---------------- cleanSpecV6 / layoutFromRow ---------------- */
const spec = (items, more = {}) => ({ v: 6, kind: 'report', sections: [{ id: 's1', title: 'Top', items }], ...more });
const it = (key, more = {}) => ({ id: 'i_' + key, key, block: 'whatever', size: 'wide', ...more });
await ok('cleanSpecV6: round trip of a clean spec', () => {
  const sp = { v: 6, kind: 'report', template: 'weekly', scope: 'brand_x', window: 'period', compare: 'none', model: 'linearAll',
    sections: [{ id: 's1', title: 'Opening', items: [{ id: 'i1', key: 'read', block: 'read', size: 'wide' }, { id: 'i2', key: 'numbers', block: 'numbers', size: 'wide', shape: 'spark' }] },
      { id: 'body', title: 'Body', items: [{ id: 'i3', key: 'best_ads', block: 'best_ads', size: 'm' }] }] };
  const c = cleanSpecV6(sp, 'brand_alpha');
  assert.ok(c.spec, JSON.stringify(c));
  assert.deepEqual(c.spec, { ...sp, scope: 'brand_alpha' });
  assert.deepEqual(cleanSpecV6(c.spec, 'brand_alpha').spec, c.spec, 'stable');
});
await ok('cleanSpecV6: drops private, unknown, duplicate, dates and bad fields; top zone first; caps', () => {
  const c = cleanSpecV6({ v: 6, kind: 'report', template: 'yearly', compare: 'yoy', model: 'drop table', window: 'last7',
    sections: [{ id: 'BAD ID', title: 'x'.repeat(90), items: [it('plan', { dates: { range: '7' }, shape: 'pie', size: 'huge' }), it('note'), it('agency_margin'), it('plan'), it('nope')] },
      { id: 's2', items: [it('numbers'), it('read')] }] }, 'brand_alpha').spec;
  assert.equal(c.template, 'both'); assert.equal(c.compare, 'previous'); assert.equal(c.model, 'lastPlatformClick'); assert.equal(c.window, 'period');
  assert.equal(c.sections[0].id, 's1'); assert.equal(c.sections[0].title.length, 60);
  assert.deepEqual(c.sections.flatMap(s => s.items.map(i => i.key)), ['numbers', 'read', 'plan'], 'top zone moved first, private and unknown gone');
  const plan = c.sections[0].items.find(i => i.key === 'plan');
  assert.deepEqual(plan, { id: 'i_plan', key: 'plan', block: 'plan', size: 'wide' }, 'no dates, no bad shape, catalog size');
  assert.equal(c.sections.length, 1, 'emptied section dropped');
  const many = Array.from({ length: 12 }, (_, i) => ({ id: 's' + i, items: CATALOG.map(e => it(e.key)) }));
  const m = cleanSpecV6({ v: 6, kind: 'report', sections: many }, 'brand_alpha').spec;
  assert.ok(m.sections.length <= 8);
  assert.equal(m.sections.flatMap(s => s.items).length, 9, 'each freezable key once');
});
await ok('cleanSpecV6: ids that collide with made ones (s2_1, i2_1) get a fresh id, never a loop', () => {
  const c = cleanSpecV6({ v: 6, kind: 'report', sections: [
    { id: 's2_1', items: [{ id: 'i2_1', key: 'read' }, { id: 'i2_1', key: 'numbers' }, { id: 'i2_1', key: 'plan' }] },
    { id: 's2_1', items: [{ id: 'i4_1', key: 'best_ads' }, { id: 'i4_1', key: 'changes' }] },
    { id: 's2_1', items: [{ id: 'i2_2', key: 'day_by_day' }] }] }, 'brand_alpha').spec;
  assert.deepEqual(c.sections.map(s => s.id), ['s2_1', 's2_2', 's3_1']);
  const ids = c.sections.flatMap(s => s.items.map(i => i.id));
  assert.equal(new Set(ids).size, ids.length, 'item ids unique: ' + ids.join(','));
  assert.deepEqual(ids, ['i2_1', 'i2_2', 'i3_1', 'i4_1', 'i5_1', 'i6_1']);
});
await ok('cleanSpecV6: errors in plain words', () => {
  assert.equal(cleanSpecV6(spec([it('read')]), null).error, 'A report layout belongs to one brand.');
  assert.equal(cleanSpecV6(spec([it('read')]), 'all').error, 'A report layout belongs to one brand.');
  assert.equal(cleanSpecV6(spec([it('note'), it('nope')]), 'brand_alpha').error, 'A report layout needs at least one block.');
  assert.ok(cleanSpecV6({ v: 6, kind: 'dashboard', sections: [] }, 'brand_alpha').error);
});
await ok('layoutFromRow: brand, period, order, private; only { v: 1, order } (no id, no time)', () => {
  const row = { id: 'db_0123456789', act_id: 'brand_alpha', spec_json: JSON.stringify(spec([it('plan'), it('read'), it('note'), it('best_ads')], { template: 'weekly' })) };
  assert.deepEqual(layoutFromRow(row, { act: 'brand_alpha', period: 'weekly', at: '2026-12-01T00:00:00.000Z' }), { v: 1, order: ['read', 'plan', 'best_ads'] });
  assert.equal(layoutFromRow(row, { act: 'brand_beta', period: 'weekly' }), null, 'another brand');
  assert.equal(layoutFromRow(row, { act: 'brand_alpha', period: 'monthly' }), null, 'weekly template on a monthly report');
  assert.deepEqual(Object.keys(layoutFromRow(row, { act: 'brand_alpha' })), ['v', 'order']);
  assert.equal(layoutFromRow({ id: 'db_1', act_id: 'brand_alpha', spec_json: JSON.stringify({ scope: 'all', blocks: [] }) }, { act: 'brand_alpha' }), null, 'a v5 dashboard is not a layout');
  assert.equal(layoutFromRow(null), null);
  assert.equal(layoutFromRow({ id: 'x', act_id: 'brand_alpha', spec_json: '{bad' }), null);
});
await ok('v5 cleanSpec is unchanged', () => {
  assert.deepEqual(cleanSpec({ range: '7', compare: 'yoy', blocks: [{ type: 'tiles', title: 'T', metrics: ['revenue', 'nope'] }, { type: 'note', text: 'hi' }, { type: 'bogus' }] }, 'brand_alpha'),
    { scope: 'brand_alpha', range: '7', compare: 'yoy', blocks: [{ type: 'tiles', title: 'T', metrics: ['revenue'] }, { type: 'note', title: '', text: 'hi' }] });
  assert.deepEqual(cleanSpec(null), { scope: 'all', range: '30', compare: 'prev', blocks: [] });
});

/* ---------------- the handler on a real SQLite ---------------- */
const db = new DatabaseSync(':memory:');
const bindSql = sql => sql.replace(/\?(\d+)/g, ':p$1');
const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]).filter(([k]) => used.has(k))); };
const DB = { prepare: sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { st().run(vals(args, sql)); return {}; } }; } };
/* the table as it is on live D1 before dash-002: ensureDash must add the column */
db.exec(`CREATE TABLE p_dashboard (id TEXT PRIMARY KEY, act_id TEXT, name TEXT NOT NULL, for_who TEXT, spec_json TEXT NOT NULL, schedule TEXT, channel TEXT, pinned INTEGER NOT NULL DEFAULT 1, created_by TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')), last_posted TEXT)`);
db.exec(`CREATE TABLE brands (id TEXT PRIMARY KEY, name TEXT, report_config_json TEXT)`);
db.exec(`CREATE VIEW brand_accounts AS SELECT id AS act_id, name, report_config_json FROM brands`);
db.exec(`INSERT INTO brands VALUES ('brand_alpha', 'Alpha', '{"weekly":true,"hide":["x"],"attr":"lastPlatformClick"}'), ('brand_beta', 'Beta', NULL)`);
const env = { DB };
const go = async (method, p, body, { client = null, only = null } = {}) => {
  const path = p.split('?')[0];
  const req = new Request('https://pf.test' + p, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, ...(body ? { body: JSON.stringify(body) } : {}) });
  const res = await handleDashboard({ path, request: req, env, email: 'cole@go-mobius-digital.com', client, only });
  return { status: res.status, j: await res.json() };
};
const CLIENT = { ids: new Set(['brand_alpha']) };
const cfg = id => JSON.parse(db.prepare(`SELECT report_config_json FROM brands WHERE id = ?`).get(id).report_config_json || '{}');

let alphaId, v5Id;
await ok('handler: a v6 save is team only, unposted, unpinned; use:true sets layout_id and keeps every other key', async () => {
  const r = await go('PUT', '/api/dashboard', { act: 'brand_alpha', use: true, schedule: 'daily', channel: 'C0123456789', pinned: true, spec: spec([it('plan'), it('read'), it('agency_margin')]) });
  assert.equal(r.status, 200, JSON.stringify(r.j));
  alphaId = r.j.id;
  assert.deepEqual([r.j.team_only, r.j.schedule, r.j.channel, r.j.pinned, r.j.name], [true, '', '', false, 'Report layout']);
  assert.equal(r.j.report_layout_id, alphaId);
  assert.deepEqual(cfg('brand_alpha'), { weekly: true, hide: ['x'], attr: 'lastPlatformClick', layout_id: alphaId });
  assert.deepEqual(r.j.spec.sections[0].items.map(i => i.key), ['read', 'plan']);
  const v5 = await go('PUT', '/api/dashboard', { act: 'brand_alpha', name: 'Board', spec: { blocks: [{ type: 'note', text: 'hi' }] } });
  v5Id = v5.j.id; assert.equal(v5.j.team_only, false);
});
await ok('handler: lists hide v6 unless ?v=6, which shows only v6 + report_layout_id', async () => {
  const v5 = await go('GET', '/api/dashboards?act=brand_alpha');
  assert.deepEqual(v5.j.dashboards.map(d => d.id), [v5Id]); assert.ok(!('report_layout_id' in v5.j));
  const v6 = await go('GET', '/api/dashboards?act=brand_alpha&v=6');
  assert.deepEqual(v6.j.dashboards.map(d => d.id), [alphaId]); assert.equal(v6.j.report_layout_id, alphaId);
  assert.ok(!('report_layout_id' in (await go('GET', '/api/dashboards?act=all&v=6')).j), 'only for one brand');
});
await ok('handler: a client never sees, opens, saves or deletes a layout or a team-only row', async () => {
  const teamRow = await go('PUT', '/api/dashboard', { act: 'brand_alpha', name: 'Team only', team_only: true, spec: { blocks: [{ type: 'note', text: 't' }] } });
  assert.equal(teamRow.j.team_only, true);
  const re = await go('PUT', '/api/dashboard', { id: teamRow.j.id, act: 'brand_alpha', name: 'Team only, renamed', spec: { blocks: [{ type: 'note', text: 't' }] } });
  assert.equal(re.j.team_only, true, 'a teammate save without the flag keeps it');
  for (const q of ['/api/dashboards?act=brand_alpha', '/api/dashboards?act=brand_alpha&v=6']) {
    const l = await go('GET', q, null, { client: CLIENT });
    assert.ok(l.j.dashboards.every(d => !d.team_only && Number(d.spec.v) !== 6), q); assert.ok(!('report_layout_id' in l.j), q);
  }
  for (const id of [alphaId, teamRow.j.id]) {
    assert.equal((await go('GET', '/api/dashboard?id=' + id, null, { client: CLIENT })).status, 404);
    assert.equal((await go('PUT', '/api/dashboard', { id, act: 'brand_alpha', name: 'x', spec: { blocks: [{ type: 'note', text: 'x' }] } }, { client: CLIENT })).status, 404);
    assert.equal((await go('DELETE', '/api/dashboard?id=' + id, null, { client: CLIENT })).status, 404);
  }
  const nv = await go('PUT', '/api/dashboard', { act: 'brand_alpha', spec: spec([it('read')]) }, { client: CLIENT });
  assert.deepEqual([nv.status, nv.j.error], [403, 'Report layouts are for the Mobius team for now.']);
  assert.equal((await go('PUT', '/api/report-layout', { act: 'brand_alpha', layout_id: null }, { client: CLIENT })).status, 403);
  assert.equal(cfg('brand_alpha').layout_id, alphaId, 'unchanged');
  const mine = await go('PUT', '/api/dashboard', { act: 'brand_alpha', name: 'Mine', team_only: true, spec: { blocks: [{ type: 'note', text: 'm' }] } }, { client: CLIENT });
  assert.equal(mine.j.team_only, false, 'a client cannot make a row team only');
});
await ok('handler: kinds do not cross (a v5 id cannot become a layout, or back)', async () => {
  assert.equal((await go('PUT', '/api/dashboard', { id: v5Id, act: 'brand_alpha', spec: spec([it('read')]) })).status, 400);
  assert.equal((await go('PUT', '/api/dashboard', { id: alphaId, act: 'brand_alpha', name: 'x', spec: { blocks: [{ type: 'note', text: 'x' }] } })).status, 400);
});
await ok('handler: a save naming another brand never moves a layout there (400), and nothing changes', async () => {
  const before = db.prepare(`SELECT act_id, spec_json FROM p_dashboard WHERE id = ?`).get(alphaId);
  const cfgBefore = JSON.stringify([cfg('brand_alpha'), cfg('brand_beta')]);
  const r = await go('PUT', '/api/dashboard', { id: alphaId, act: 'brand_beta', use: true, spec: spec([it('numbers')]) });
  assert.deepEqual([r.status, r.j.error], [400, 'That layout belongs to another brand.']);
  assert.deepEqual(db.prepare(`SELECT act_id, spec_json FROM p_dashboard WHERE id = ?`).get(alphaId), before);
  assert.equal(JSON.stringify([cfg('brand_alpha'), cfg('brand_beta')]), cfgBefore);
  assert.equal((await go('PUT', '/api/dashboard', { id: alphaId, act: 'brand_alpha', spec: spec([it('read'), it('plan')]) })).status, 200, 'its own brand still saves');
});
await ok('handler: a limited teammate sees and touches only its brands', async () => {
  const beta = await go('PUT', '/api/dashboard', { act: 'brand_beta', use: true, spec: spec([it('numbers'), it('day_by_day')]) });
  const only = new Set(['brand_alpha']);
  const l = await go('GET', '/api/dashboards?act=all&v=6', null, { only });
  assert.deepEqual(l.j.dashboards.map(d => d.act), ['brand_alpha']);
  assert.ok((await go('GET', '/api/dashboards?act=all', null, { only })).j.dashboards.every(d => d.act === 'brand_alpha'), 'no agency-wide or other brand');
  assert.equal((await go('GET', '/api/dashboard?id=' + beta.j.id, null, { only })).status, 403);
  assert.equal((await go('PUT', '/api/dashboard', { id: beta.j.id, act: 'brand_alpha', spec: spec([it('read')]) }, { only })).status, 403);
  assert.equal((await go('DELETE', '/api/dashboard?id=' + beta.j.id, null, { only })).status, 403);
  assert.equal((await go('PUT', '/api/report-layout', { act: 'brand_beta', layout_id: null }, { only })).status, 403);
  assert.equal(cfg('brand_beta').layout_id, beta.j.id);
});
await ok('PUT /api/report-layout: another brand\'s layout 400, unknown 404, null clears, keys kept', async () => {
  const betaId = cfg('brand_beta').layout_id;
  const x = await go('PUT', '/api/report-layout', { act: 'brand_alpha', layout_id: betaId });
  assert.deepEqual([x.status, x.j.error], [400, 'That layout belongs to another brand.']);
  assert.equal((await go('PUT', '/api/report-layout', { act: 'brand_alpha', layout_id: 'db_ffffffffff' })).status, 404);
  assert.equal((await go('PUT', '/api/report-layout', { act: 'brand_alpha', layout_id: v5Id })).status, 400, 'a v5 dashboard');
  assert.equal((await go('PUT', '/api/report-layout', { act: 'brand_nope', layout_id: null })).status, 404);
  assert.equal((await go('PUT', '/api/report-layout', { act: 'brand_alpha', layout_id: null })).status, 200);
  assert.deepEqual(cfg('brand_alpha'), { weekly: true, hide: ['x'], attr: 'lastPlatformClick' });
  assert.equal((await go('PUT', '/api/report-layout', { act: 'brand_alpha', layout_id: alphaId })).j.report_layout_id, alphaId);
});
await ok('liveLayout follows layout_id; a delete clears it back to the default', async () => {
  assert.deepEqual((await liveLayout(env, 'brand_alpha', 'monthly', '2026-12-01T00:00:00Z')).order, ['read', 'plan']);
  assert.deepEqual((await liveLayout(env, 'brand_beta', 'weekly')).order, ['numbers', 'day_by_day']);
  assert.equal(await liveLayout(env, 'brand_nope', 'weekly'), null);
  assert.equal((await go('DELETE', '/api/dashboard?id=' + alphaId)).status, 200);
  assert.ok(!('layout_id' in cfg('brand_alpha')));
  assert.equal(await liveLayout(env, 'brand_alpha', 'weekly'), null);
  assert.equal(dashRow({ id: 'x', spec_json: '{}', team_only: 1 }).team_only, true);
});

await ok('handler: a v6 save with no id reuses the brand layout row (layout_id first, else its newest v6 report row), never a second', async () => {
  db.exec(`INSERT INTO brands VALUES ('brand_delta', 'Delta', NULL)`);
  const count = () => db.prepare(`SELECT COUNT(*) AS n FROM p_dashboard WHERE act_id = 'brand_delta' AND spec_json LIKE '%"v":6%'`).get().n;
  const first = await go('PUT', '/api/dashboard', { act: 'brand_delta', spec: spec([it('read')]) });
  assert.equal(first.status, 200, JSON.stringify(first.j));
  const again = await go('PUT', '/api/dashboard', { act: 'brand_delta', spec: spec([it('numbers')]) });
  assert.equal(again.j.id, first.j.id, 'no layout_id: the newest v6 row is reused'); assert.equal(count(), 1);
  assert.deepEqual(again.j.spec.sections[0].items.map(i => i.key), ['numbers'], 'the save lands on it');
  /* a v5 board of the brand is never taken, even when newer */
  const v5 = await go('PUT', '/api/dashboard', { act: 'brand_delta', name: 'Delta board', spec: { blocks: [{ type: 'note', text: 'g' }] } });
  db.prepare(`UPDATE p_dashboard SET updated_at = '2099-01-01 00:00:00' WHERE id = ?`).run(v5.j.id);
  assert.equal((await go('PUT', '/api/dashboard', { act: 'brand_delta', spec: spec([it('read')]) })).j.id, first.j.id);
  /* layout_id wins over the newest row */
  db.prepare(`INSERT INTO p_dashboard (id, act_id, name, spec_json, pinned, team_only, updated_at) VALUES ('db_aaaaaaaaaa', 'brand_delta', 'Old', ?, 0, 1, '2000-01-01 00:00:00')`).run(JSON.stringify(spec([it('plan')], { scope: 'brand_delta' })));
  assert.equal((await go('PUT', '/api/report-layout', { act: 'brand_delta', layout_id: 'db_aaaaaaaaaa' })).status, 200);
  const chosen = await go('PUT', '/api/dashboard', { act: 'brand_delta', spec: spec([it('day_by_day')]) });
  assert.equal(chosen.j.id, 'db_aaaaaaaaaa', 'the chosen layout is reused'); assert.equal(count(), 2, 'no third row');
  /* an unknown id reuses too; a layout_id that is not the brand's own falls back to the newest of its own */
  assert.equal((await go('PUT', '/api/dashboard', { id: 'db_ffffffffff', act: 'brand_delta', spec: spec([it('read')]) })).j.id, 'db_aaaaaaaaaa');
  db.prepare(`UPDATE brands SET report_config_json = ? WHERE id = 'brand_delta'`).run(JSON.stringify({ layout_id: cfg('brand_beta').layout_id }));
  const fb = await go('PUT', '/api/dashboard', { act: 'brand_delta', spec: spec([it('numbers')]) });
  assert.equal(fb.j.act, 'brand_delta'); assert.equal(count(), 2, 'no new row');
  assert.equal(db.prepare(`SELECT act_id FROM p_dashboard WHERE id = ?`).get(cfg('brand_beta').layout_id).act_id, 'brand_beta', 'a row of another brand is never taken');
});

await ok('account-health stampLayout: stamps the brand\'s layout, clears a stale one, keeps it when the lookup fails; makeReport and sendReport call it', async () => {
  const { stampLayout, layoutChange } = await import('../../account-health/worker/src/reportlayout.js');
  const d = await stampLayout(env, { act_id: 'brand_beta' }, 'weekly', { totals: {} });
  assert.deepEqual(d.layout, { v: 1, order: ['numbers', 'day_by_day'] }, 'the order only: no id, no time');
  const e = await stampLayout(env, { act_id: 'brand_alpha' }, 'weekly', { layout: { v: 1, order: ['note'] } });
  assert.ok(!('layout' in e), 'no layout picked = no key');
  const busy = async () => { throw new Error('D1 busy'); };
  const broken = { DB: { prepare: () => ({ bind() { return this; }, first: busy, all: busy, run: busy }) } };
  const kept = await stampLayout(broken, { act_id: 'brand_beta' }, 'weekly', { layout: { v: 1, order: ['read', 'plan'] } });
  assert.deepEqual(kept.layout, { v: 1, order: ['read', 'plan'] }, 'a failed lookup keeps the stamped layout');
  assert.deepEqual(await layoutChange(broken, { act_id: 'brand_beta' }, 'weekly'), { keep: true });
  await assert.rejects(liveLayout(broken, 'brand_beta', 'weekly'), /D1 busy/, 'liveLayout tells an error from no layout');
  const src = fs.readFileSync(new URL('../../account-health/worker/src/worker.js', import.meta.url), 'utf8');
  const mk = src.slice(src.indexOf('async function makeReport('), src.indexOf('async function reportToken('));
  assert.ok(mk.indexOf('await stampLayout(env, acct, period, data);') > 0 && mk.indexOf('await stampLayout') < mk.indexOf('INSERT INTO reports'), 'makeReport stamps before the INSERT');
  const sd = src.slice(src.indexOf('async function sendReport('), src.indexOf('async function reportsPass('));
  assert.match(sd, /row\.status === 'sent' \? \{ keep: true \} : await layoutChange\(/);
  assert.match(sd, /json_set\(data_json, '\$\.layout', json\(\?7\)\)/);
  assert.match(sd, /json_remove\(data_json, '\$\.layout'\)/);
  assert.match(sd, /WHEN status = 'sent' OR NOT json_valid\(data_json\) THEN data_json/);
  assert.ok(!/JSON\.stringify\(await stampLayout/.test(sd), 'never rewrites the whole data_json');
});

await ok('setLayoutId is one statement: a config save in between is not undone; a broken config is treated as {}', async () => {
  const { setLayoutId } = await import('./src/dashboard.js');
  const seen = [];
  const spy = { DB: { prepare: sql => { seen.push(sql); return DB.prepare(sql); } } };
  db.exec(`INSERT INTO brands VALUES ('brand_gamma', 'Gamma', '{"weekly":true}')`);
  await setLayoutId(spy, 'brand_gamma', 'db_aaaaaaaaaa');
  assert.equal(seen.length, 1, 'no read before the write');
  assert.match(seen[0], /json_set\(/);
  assert.deepEqual(cfg('brand_gamma'), { weekly: true, layout_id: 'db_aaaaaaaaaa' });
  db.exec(`UPDATE brands SET report_config_json = '{"weekly":false,"hide":["meta"],"layout_id":"db_aaaaaaaaaa"}' WHERE id = 'brand_gamma'`);
  await setLayoutId(env, 'brand_gamma', null);
  assert.deepEqual(cfg('brand_gamma'), { weekly: false, hide: ['meta'] });
  for (const bad of ['', '{bad', '[1,2]']) {
    db.prepare(`UPDATE brands SET report_config_json = ? WHERE id = 'brand_gamma'`).run(bad);
    await setLayoutId(env, 'brand_gamma', 'db_bbbbbbbbbb');
    assert.deepEqual(cfg('brand_gamma'), { layout_id: 'db_bbbbbbbbbb' }, JSON.stringify(bad));
  }
  db.exec(`UPDATE brands SET report_config_json = NULL WHERE id = 'brand_gamma'`);
  await setLayoutId(env, 'brand_gamma', 'db_cccccccccc');
  assert.deepEqual(cfg('brand_gamma'), { layout_id: 'db_cccccccccc' });
});

await ok('ensureDash: ready only after the column is there (added, or already there); any other failure tries again', async () => {
  const { ensureDash } = await import('./src/dashboard.js');
  let alters = 0, fail = 'database is locked';
  const fake = { DB: { prepare: sql => ({ bind() { return this; }, run: async () => {
    if (/^ALTER/.test(sql)) { alters++; if (fail) throw new Error(fail); }
    return {};
  } }) } };
  await ensureDash(fake); await ensureDash(fake);
  assert.equal(alters, 2, 'a busy DB is not marked ready');
  fail = 'duplicate column name: team_only';
  await ensureDash(fake); await ensureDash(fake);
  assert.equal(alters, 3, 'a duplicate column = ready');
  const fresh = { DB: { prepare: sql => ({ bind() { return this; }, run: async () => { if (/^ALTER/.test(sql)) alters++; return {}; } }) } };
  await ensureDash(fresh); await ensureDash(fresh);
  assert.equal(alters, 4, 'the ALTER worked = ready');
});

console.log(`\n${n} passed${bad ? `, ${bad} FAILED` : ''}`);
process.exit(bad ? 1 : 0);
