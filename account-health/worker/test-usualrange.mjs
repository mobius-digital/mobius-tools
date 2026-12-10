/* Offline checks for the two automations triggers of Hiro game plan step 10: "a number fell below its usual range"
 * (usualrange.js) and "an email flow stopped sending" (flowstop.js), as automations.js runs them. In-memory SQLite
 * for D1; brands made up; Klaviyo is a stub (no network), Triple Whale credits are a stub.
 *   node test-usualrange.mjs      (from account-health/worker)
 */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
/* the two dashes, built from char codes so this file holds neither */
const EM = String.fromCharCode(0x2014), EN = String.fromCharCode(0x2013), DASH = new RegExp('[' + EM + EN + ']');
import { usualRange, outside, isCost, usualCheck, syncedAfter, sameWeekdays, RANGE_METRICS, RANGE_WORD } from './src/usualrange.js';
import { stoppedFlows, flowLine } from './src/flowstop.js';
import { cleanAutomation, sentence, gallery, eventsFor, OPTIONS, automationTick, ensure, _reset } from './src/automations.js';
import { METRICS } from './src/alerts.js';

let db;
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
const vals = (sql, a) => { const o = {}; for (const m of sql.matchAll(/\?(\d+)/g)) { const v = a[+m[1] - 1]; o['p' + m[1]] = v === undefined ? null : v; } return o; };
const prep = sql => { let args = []; const st = () => db.prepare(bindSql(sql));
  const o = { bind(...a) { args = a; return o; }, async first() { return st().get(vals(sql, args)) || null; }, async all() { return { results: st().all(vals(sql, args)) }; }, async run() { st().run(vals(sql, args)); return {}; } };
  return o; };
const env = { DB: { prepare: prep } };
function fresh() {
  db = new DatabaseSync(':memory:'); _reset();
  db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  db.exec(`CREATE TABLE tw_daily (act_id TEXT, date TEXT, metric TEXT, value REAL, synced_at TEXT, PRIMARY KEY (act_id, date, metric))`);
  db.exec(`CREATE TABLE daily_insights (act_id TEXT, date TEXT, spend REAL)`);
  db.exec(`CREATE TABLE connections (brand_id TEXT, kind TEXT, external_id TEXT)`);
  db.exec(`CREATE TABLE p_br_doc (act_id TEXT, line_id TEXT, key TEXT, data_json TEXT)`);
}
const addDay = (ymd, n) => { const t = new Date(ymd + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const put = (act, date, m, synced = '2026-03-13 12:00:00') => { for (const [k, v] of Object.entries(m)) db.prepare(`INSERT OR REPLACE INTO tw_daily VALUES (?, ?, ?, ?, ?)`).run(act, date, k, v, synced); };
/* 63 ordinary days before Mar 10: sales 1,000 to 1,620 (step 10), 20 orders, spend 400. Mar 10's same weekdays (7, 14 ...
   56 days before) run $1,060 to $1,550. */
function history(act, { days = 63, skip = [], spend = true } = {}) {
  for (let i = 1; i <= days; i++) { const date = addDay('2026-03-10', -i); if (skip.includes(i)) continue; put(act, date, { totalSales: 1000 + (i - 1) * 10, totalNetTaxes: 0, totalOrders: 20, newCustomersOrders: 8, ...(spend ? { blendedAds: 400 } : {}) }); }
}
const setS = (k, v) => db.prepare(`INSERT OR REPLACE INTO settings VALUES (?, ?)`).run(k, typeof v === 'string' ? v : JSON.stringify(v));

/* Wednesday 2026-03-11, 15:00 UTC = 10am in Chicago, 11am in New York */
const NOW = new Date('2026-03-11T15:00:00Z');
const A = { act_id: 'brand_northlake', name: 'Northlake Golf', tz: 'America/Chicago', active: 1, tw_shop: 'x' };
const B = { act_id: 'brand_harbor', name: 'Harbor & Pine', tz: 'America/New_York', active: 1, tw_shop: 'y' };
let flowCalls = [];
const FLOWS = {};
const d = {
  now: () => NOW,
  getSetting: async (e, k) => db.prepare(`SELECT value FROM settings WHERE key = ?`).get(k)?.value ?? null,
  putSetting: async (e, k, v) => setS(k, String(v)),
  subCanAfford: () => true,
  twMetaDaily: async () => ({}),
  klaviyoView: async (e, act, what, bg, opts) => { flowCalls.push([act, what, opts.from, opts.to, opts.slot, opts.tz]); const f = FLOWS[act]; if (f instanceof Error) throw f; return f ? f(opts) : { flows: [] }; },
};
const auto = when => ({ ...cleanAutomation({ when, tell: { who: [{ kind: 'me' }] } }).automation, id: 'au_t', owner: 'me@agency.example' });
let n = 0;
const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; }, e => { console.error('FAILED: ' + name + '\n', e); process.exitCode = 1; });

/* ---------------- the range math ---------------- */
await ok('the usual range is the lowest to the highest of the same weekday over 8 weeks; it needs 6 of them', () => {
  assert.deepEqual(sameWeekdays('2026-03-10'), ['2026-03-03', '2026-02-24', '2026-02-17', '2026-02-10', '2026-02-03', '2026-01-27', '2026-01-20', '2026-01-13']);
  assert.deepEqual(usualRange([5, 9, 7, 6, 8, 10]), { low: 5, high: 10, n: 6 });
  assert.deepEqual(usualRange([1, 2, 3, null, undefined, NaN, 4, 5]), { short: 5 }, 'missing values never count');
  const r = usualRange([100, 110, 120, 130, 140, 150]);
  assert.ok(!outside('revenue', 86, r) && outside('revenue', 84.9, r), 'fires only 15% under the lowest');
});
await ok('direction: a cost fires 15% ABOVE the highest, every other number 15% BELOW the lowest', () => {
  assert.ok(isCost('cpa') && !isCost('revenue') && !isCost('mer') && !isCost('spend'));
  assert.equal(isCost('cpa'), !!METRICS.cpa.lower);
  const r = usualRange([10, 12, 14, 16, 18, 20]);
  assert.ok(outside('cpa', 23.1, r) && !outside('cpa', 22.9, r) && !outside('cpa', 2, r), 'a cheap day is good news, not an alert');
  assert.ok(outside('mer', 8.4, r) && !outside('mer', 40, r));
  assert.ok(RANGE_METRICS.every(m => METRICS[m]), 'every number is on the alerts.js list');
});
await ok('simulation: steady days with a weekend dip fire on under 3% of days; a real 40% drop fires', () => {
  let seed = 11; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const gauss = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
  const days = Array.from({ length: 800 }, (_, i) => 1000 * (i % 7 >= 5 ? 0.65 : 1) * Math.max(0.05, 1 + 0.12 * gauss()));
  let fired = 0, drops = 0, n = 0;
  for (let i = 56; i < days.length; i++) {
    const r = usualRange(Array.from({ length: 8 }, (_, k) => days[i - 7 * (k + 1)]));
    n++; if (outside('revenue', days[i], r)) fired++; if (outside('revenue', days[i] * 0.6, r)) drops++;
  }
  assert.ok(fired / n < 0.03, `fired on ${(100 * fired / n).toFixed(1)}% of steady days`);
  assert.ok(drops / n > 0.75, `a 40% drop fired on ${(100 * drops / n).toFixed(1)}% of days`);
  const flat = usualRange(Array(8).fill(1000));
  assert.ok(outside('revenue', 600, flat), 'a 40% drop on a steady number always fires');
});

/* ---------------- one brand, one day ---------------- */
await ok('a low day fires with the range named; an ordinary day does not', async () => {
  fresh(); history(A.act_id);
  put(A.act_id, '2026-03-10', { totalSales: 500, totalNetTaxes: 0, totalOrders: 20, newCustomersOrders: 8, blendedAds: 400 });
  const low = await usualCheck(env, d, A, 'revenue', '2026-03-10');
  assert.equal(low.fire, true); assert.equal(low.value, 500); assert.deepEqual([low.range.low, low.range.high, low.range.n], [1060, 1550, 8]);
  put(A.act_id, '2026-03-10', { totalSales: 1000 });
  assert.equal((await usualCheck(env, d, A, 'revenue', '2026-03-10')).fire, false, '$1,000 is under the lowest but not 15% under');
});
await ok('a missing day is "no data", never a drop', async () => {
  fresh(); history(A.act_id);
  const r = await usualCheck(env, d, A, 'revenue', '2026-03-10');
  assert.ok(r.gap && !r.fire); assert.match(r.gap, /No data for 2026-03-10/); assert.match(r.gap, /not a drop/);
});
await ok('a day synced before it ended in the brand\'s zone is a part day: no data, never a drop', async () => {
  fresh(); history(A.act_id);
  put(A.act_id, '2026-03-10', { totalSales: 300, totalNetTaxes: 0, totalOrders: 6, blendedAds: 200 }, '2026-03-11 03:00:00');   // 9pm Mar 10 in Chicago
  const r = await usualCheck(env, d, A, 'revenue', '2026-03-10');
  assert.ok(r.gap && !r.fire); assert.match(r.gap, /synced before that day ended/);
  put(A.act_id, '2026-03-10', { totalSales: 300 }, '2026-03-11T06:30:00Z');   // 12:30am Mar 11 in Chicago
  assert.equal((await usualCheck(env, d, A, 'revenue', '2026-03-10')).fire, true);
  assert.ok(syncedAfter('2026-03-11 06:30:00', '2026-03-10', 'America/Chicago') && !syncedAfter('2026-03-11 06:30:00', '2026-03-10', 'America/Los_Angeles'), 'midnight is the brand\'s own');
  assert.ok(!syncedAfter(null, '2026-03-10', 'America/Chicago'));
});
await ok('not enough history: says how many same weekdays it has and does not fire', async () => {
  fresh(); history(A.act_id, { days: 35 });
  put(A.act_id, '2026-03-10', { totalSales: 1, totalNetTaxes: 0, totalOrders: 1, blendedAds: 400 });
  const r = await usualCheck(env, d, A, 'revenue', '2026-03-10');
  assert.ok(r.short && !r.fire); assert.match(r.short, /Only 5 of the 8 same weekdays/);
});
await ok('gaps in the history are left out, not zeros (a zero would drag the range down)', async () => {
  fresh(); history(A.act_id, { skip: [7, 14] });
  put(A.act_id, '2026-03-10', { totalSales: 900, totalNetTaxes: 0, totalOrders: 20, blendedAds: 400 });
  const r = await usualCheck(env, d, A, 'revenue', '2026-03-10');
  assert.equal(r.range.n, 6); assert.equal(r.range.low, 1200); assert.equal(r.fire, true);
});
await ok('CPA fires when it rises well above, MER with no spend and CPA with no orders say why', async () => {
  fresh(); history(A.act_id);
  put(A.act_id, '2026-03-10', { totalSales: 1100, totalNetTaxes: 0, totalOrders: 4, blendedAds: 400 });   // $100 a sale vs $20 usual
  const c = await usualCheck(env, d, A, 'cpa', '2026-03-10');
  assert.equal(c.fire, true); assert.equal(c.value, 100);
  put(A.act_id, '2026-03-10', { blendedAds: 0 });
  assert.match((await usualCheck(env, d, A, 'mer', '2026-03-10')).none, /MER has no value on 2026-03-10 \(no ad spend that day\)/);
  put(A.act_id, '2026-03-10', { totalOrders: 0, blendedAds: 400 });
  assert.match((await usualCheck(env, d, A, 'aov', '2026-03-10')).none, /AOV has no value on 2026-03-10 \(no orders that day\)/);
});
await ok('spend falls back to Meta\'s own spend when Triple Whale has no blended spend', async () => {
  fresh(); history(A.act_id, { spend: false });
  db.exec(`INSERT INTO connections VALUES ('brand_northlake', 'meta', 'act_1')`);
  for (let i = 0; i <= 63; i++) db.prepare(`INSERT INTO daily_insights VALUES ('act_1', ?, 300)`).run(addDay('2026-03-10', -i));
  put(A.act_id, '2026-03-10', { totalSales: 1100, totalNetTaxes: 0, totalOrders: 20 });
  const r = await usualCheck(env, d, A, 'spend', '2026-03-10');
  assert.equal(r.value, 300); assert.equal(r.range.low, 300); assert.equal(r.fire, false);
});
await ok('ROAS is Triple Whale credit over Meta spend; a day Triple Whale has not credited is a gap', async () => {
  fresh(); history(A.act_id);
  put(A.act_id, '2026-03-10', { totalSales: 1100, totalNetTaxes: 0, totalOrders: 20, blendedAds: 400 });
  db.exec(`INSERT INTO connections VALUES ('brand_northlake', 'meta', 'act_1')`);
  for (let i = 0; i <= 63; i++) db.prepare(`INSERT INTO daily_insights VALUES ('act_1', ?, 300)`).run(addDay('2026-03-10', -i));
  const tw = {}; for (let i = 1; i <= 63; i++) tw[addDay('2026-03-10', -i)] = { rev: 900 };
  const d2 = { ...d, twMetaDaily: async () => tw };
  assert.match((await usualCheck(env, d2, A, 'roas', '2026-03-10')).gap, /Triple Whale has not credited/);
  tw['2026-03-10'] = { rev: 150 };   // 0.5x against a steady 3.0x
  const r = await usualCheck(env, d2, A, 'roas', '2026-03-10');
  assert.equal(r.fire, true); assert.equal(r.value, 0.5); assert.equal(r.range.low, 3);
});

/* ---------------- as an automation ---------------- */
await ok('the sentence and the cleaning: costs read "rose above", the rest "fell below"', () => {
  assert.equal(sentence(auto({ type: 'usual_range', metric: 'revenue' })).text, 'When store sales yesterday fell well below its usual range, for any brand, tell me.');
  assert.equal(sentence(auto({ type: 'usual_range', metric: 'cpa' })).text, 'When CPA yesterday rose well above its usual range, for any brand, tell me.');
  assert.match(cleanAutomation({ when: { type: 'usual_range', metric: 'nope' }, tell: { who: [{ kind: 'me' }] } }).error, /Pick the number/);
  assert.deepEqual(OPTIONS['when.usual'].map(o => o.id), RANGE_METRICS);
  assert.equal(RANGE_WORD.revenue, 'store sales');
  assert.equal(auto({ type: 'flow_stopped' }).when.days, 2, 'default 2 days');
  assert.equal(auto({ type: 'flow_stopped', days: 99 }).when.days, 2, 'out of range falls back');
  assert.equal(sentence(auto({ type: 'flow_stopped', days: 1 })).text, 'When a Klaviyo flow that was sending has sent nothing for 1 day, for any brand, tell me.');
});
await ok('the gallery has both, off, with How it\'s calculated in plain words', () => {
  const g = gallery();
  const u = g.find(t => t.key === 'number_unusual'), f = g.find(t => t.key === 'flow_stopped');
  assert.ok(u && f && u.ready && f.ready && !u.on && !f.on);
  assert.equal(u.automation.state, 'draft'); assert.equal(f.automation.state, 'draft');
  assert.match(u.note, /How it's calculated: .*same weekday over the 8 weeks.*15% under the lowest.*about 1 day in 50/);
  assert.match(f.note, /Klaviyo brands only/); assert.match(f.note, /Attentive/);
  assert.ok(!DASH.test(JSON.stringify(g)));
});
await ok('the trigger fires per brand with its key and thing, skips a brand with no data and says why', async () => {
  fresh(); history(A.act_id); history(B.act_id);
  put(A.act_id, '2026-03-10', { totalSales: 400, totalNetTaxes: 0, totalOrders: 20, blendedAds: 400 });
  const { events, skipped } = await eventsFor(env, d, auto({ type: 'usual_range', metric: 'revenue' }), { now: NOW, accts: [A, B] });
  assert.equal(events.length, 1);
  const e = events[0];
  assert.equal(e.key, 'usual:brand_northlake:revenue:2026-03-10'); assert.equal(e.thing, 'usual:brand_northlake:revenue'); assert.equal(e.problem, true);
  assert.equal(e.title, 'Northlake Golf: store sales yesterday came in at $400.00, more than 15% under the lowest of the same weekday over the last 8 weeks with data ($1,060 to $1,550)');
  assert.deepEqual(skipped, ['Harbor & Pine: No data for 2026-03-10 yet, so store sales was not judged (a day with no data is not a drop)']);
});
await ok('before 8am in the brand\'s zone it waits (yesterday may not have synced)', async () => {
  fresh(); history(A.act_id);
  put(A.act_id, '2026-03-10', { totalSales: 400, totalNetTaxes: 0, totalOrders: 20, blendedAds: 400 });
  const early = new Date('2026-03-11T12:00:00Z');   // 7am Chicago
  assert.equal((await eventsFor(env, d, auto({ type: 'usual_range', metric: 'revenue' }), { now: early, accts: [A] })).events.length, 0);
});

/* ---------------- a flow stopped sending ---------------- */
const F = (id, name, recipients, status = 'live') => ({ id, name, recipients, status });
await ok('stoppedFlows: zero or under a tenth of usual counts; a quiet small flow does not', () => {
  const prior = { flows: [F('w', 'Welcome', 560), F('c', 'Abandoned cart', 280), F('p', 'Post purchase', 280), F('t', 'Tiny', 10), F('m', 'Winback', 600, 'manual'), F('dr', 'New draft', 300, 'draft')] };
  const recent = { flows: [F('w', 'Welcome', 0), F('c', 'Abandoned cart', 2), F('p', 'Post purchase', 15), F('t', 'Tiny', 0), F('m', 'Winback', 0, 'manual'), F('dr', 'New draft', 0, 'draft')] };
  const r = stoppedFlows(recent, prior, 2);
  assert.deepEqual(r.stopped.map(x => [x.id, x.sent, x.expected]), [['w', 0, 40], ['c', 2, 20]]);
  assert.equal(r.counted, 3, 'the tiny flow is too small to judge; the manual and draft ones are off on purpose');
  assert.deepEqual(r.left, ['Winback is switched off in Klaviyo (manual), so it was not counted', 'New draft is still a draft in Klaviyo, so it was not counted']);
});
await ok('a status Klaviyo did not give is counted as live, and the line says so', () => {
  const r = stoppedFlows({ flows: [{ id: 'x', name: 'Browse', recipients: 0 }] }, { flows: [{ id: 'x', name: 'Browse', recipients: 300 }] }, 2);
  assert.equal(r.stopped.length, 1); assert.equal(r.stopped[0].status_known, false);
  assert.match(flowLine('Northlake Golf', r.stopped[0], 2), /did not say whether it is switched on/);
  assert.match(flowLine('Northlake Golf', r.stopped[0], 2), /^Northlake Golf: the Klaviyo flow "Browse" has sent nothing for 2 days \(about 21 in 2 days at its usual pace\)\. It may be broken, or nobody set it off\./);
});
await ok('archived and deleted flows are not stops; an empty flow list judges nothing', () => {
  const prior = { flows: [F('a', 'Old welcome', 500), F('g', 'Gone', 500), F('w', 'Welcome', 500)] };
  const recent = { flows: [{ ...F('a', 'Old welcome', 0), archived: true }, F('w', 'Welcome', 0)] };
  const r = stoppedFlows(recent, prior, 2);
  assert.deepEqual(r.stopped.map(x => x.id), ['w']);
  assert.deepEqual(r.left, ['Old welcome is archived in Klaviyo, so it was not counted', "Gone is no longer in Klaviyo's flow list (deleted or archived), so it was not counted"]);
  assert.deepEqual(stoppedFlows({ flows: [{ ...F('w', 'Welcome', 0), deleted: true }] }, prior, 2).stopped, [], 'a flow with sends but no longer listed');
  const none = stoppedFlows({ flows: [] }, prior, 2);
  assert.deepEqual([none.stopped.length, none.left], [0, ['Klaviyo listed no flows this time, so nothing was judged']]);
});
await ok('the trigger: reads two date ranges once, fires a stopped flow, skips paused ones, Attentive and no key', async () => {
  fresh(); flowCalls = [];
  const C = { act_id: 'brand_icegold', name: 'Ice Studio', tz: 'America/Chicago', active: 1 }, Dk = { act_id: 'brand_nokey', name: 'No Key Co', tz: 'America/Chicago', active: 1 };
  db.prepare(`INSERT INTO p_br_doc VALUES ('brand_northlake', '', 'klaviyo', '{}')`).run();
  db.prepare(`INSERT INTO p_br_doc VALUES ('brand_icegold', '', 'klaviyo', '{}')`).run();
  setS('emailTool:brand_icegold', 'attentive');
  FLOWS.brand_northlake = o => (o.to === '2026-03-10' ? { flows: [F('w', 'Welcome', 0), F('m', 'Winback', 0, 'manual')] } : { flows: [F('w', 'Welcome', 560), F('m', 'Winback', 600, 'manual')] });
  const { events, skipped } = await eventsFor(env, d, auto({ type: 'flow_stopped', days: 2 }), { now: NOW, accts: [A, C, Dk] });
  assert.deepEqual(flowCalls, [['brand_northlake', 'flows_report', '2026-03-09', '2026-03-10', 'autonow', 'America/Chicago'], ['brand_northlake', 'flows_report', '2026-02-09', '2026-03-08', 'autoprior', 'America/Chicago']], 'one cache row per brand and range kind, the brand\'s own zone');
  assert.equal(events.length, 1);
  assert.equal(events[0].key, 'flow:brand_northlake:w:2026-03-10'); assert.equal(events[0].thing, 'flow:brand_northlake:w');
  assert.match(events[0].title, /"Welcome" has sent nothing for 2 days/);
  assert.ok(skipped.includes('Northlake Golf: Winback is switched off in Klaviyo (manual), so it was not counted'));
  assert.ok(skipped.includes('Ice Studio: sends with Attentive, which is not connected directly. This needs Klaviyo'));
  assert.ok(skipped.includes('No Key Co: no Klaviyo key, so its flows cannot be read. This needs Klaviyo'));
});
await ok('a Klaviyo read that fails is "could not be read", never a stop; outside 8 to 10am nothing is read', async () => {
  fresh(); flowCalls = [];
  db.prepare(`INSERT INTO p_br_doc VALUES ('brand_northlake', '', 'klaviyo', '{}')`).run();
  FLOWS.brand_northlake = () => ({ flows: [], results_note: 'Flow results could not be read: Klaviyo 429' });
  const r = await eventsFor(env, d, auto({ type: 'flow_stopped', days: 2 }), { now: NOW, accts: [A] });
  assert.equal(r.events.length, 0); assert.match(r.skipped[0], /could not be read this time, so nothing was judged/);
  flowCalls = [];
  await eventsFor(env, d, auto({ type: 'flow_stopped', days: 2 }), { now: new Date('2026-03-11T19:00:00Z'), accts: [A] });   // 2pm
  assert.equal(flowCalls.length, 0, 'no Klaviyo read after 10am');
  delete FLOWS.brand_northlake;
});

/* ---------------- the automations rules: off by default, once, the repeat rule, clients only as held drafts ---------------- */
await ok('switched on: told once, the next hour is not told again, a client gets only a held draft', async () => {
  fresh(); history(A.act_id);
  put(A.act_id, '2026-03-10', { totalSales: 400, totalNetTaxes: 0, totalOrders: 20, blendedAds: 400 });
  const d3 = { ...d, listAccounts: async () => [A] };
  assert.deepEqual(await automationTick(env, d3), { on: 0 }, 'nothing saved = nothing runs');
  await ensure(env);
  const a = cleanAutomation({ when: { type: 'usual_range', metric: 'revenue' }, tell: { who: [{ kind: 'me' }, { kind: 'clients' }] }, state: 'on' }, { owner: true }).automation;
  db.prepare(`INSERT INTO p_automation (id, name, trigger_json, conditions_json, actions_json, audience_json, state, owner_person, created_at, updated_at) VALUES ('au_1', ?, ?, '[]', '[]', ?, 'on', 'owner@agency.example', '2026-03-01', '2026-03-01')`)
    .run(a.name, JSON.stringify(a.when), JSON.stringify(a.tell));
  const off = await automationTick(env, d3);
  assert.match(off.off, /switched off/, 'the workspace switch is off by default');
  setS('automationsOn', 'on'); setS('clientUsers', { 'pat@client.example': { brands: ['brand_northlake'] } });
  await automationTick(env, d3);
  const notes = db.prepare(`SELECT person_id, state, kind, title FROM p_notice ORDER BY person_id`).all().map(r => ({ ...r }));
  assert.deepEqual(notes.map(r => [r.person_id, r.state, r.kind]), [['owner@agency.example', 'open', 'tell'], ['owner@agency.example', 'open', 'release'], ['pat@client.example', 'draft', 'tell']]);
  assert.match(notes[0].title, /store sales yesterday came in at \$400\.00, more than 15% under the lowest/);
  let twReads = 0; const env2 = { DB: { prepare: sql => { if (/FROM tw_daily/.test(sql)) twReads++; return prep(sql); } } };
  await automationTick(env2, { ...d3, now: () => new Date('2026-03-11T16:00:00Z') });
  assert.equal(twReads, 0, 'a brand and number already judged for that day is not read again');
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM p_notice`).get().n, 3, 'the same day is not told twice');
  const tomorrow = new Date('2026-03-12T15:00:00Z');
  put(A.act_id, '2026-03-11', { totalSales: 410, totalNetTaxes: 0, totalOrders: 20, blendedAds: 400 });
  await automationTick(env, { ...d3, now: () => tomorrow });
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM p_notice WHERE person_id = 'owner@agency.example' AND kind = 'tell'`).get().n, 2, 'still low the next day: the repeat rule tells once more (day +1)');
});

console.log(process.exitCode ? 'test-usualrange: FAILED' : `test-usualrange: ${n} checks passed`);
