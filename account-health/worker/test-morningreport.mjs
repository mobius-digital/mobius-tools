/* Cole's Morning report (src/morningreport.js): offline checks. D1 is in-memory SQLite (node:sqlite) with the real
 * tables the report reads; Slack, Google Tasks and the Lucky app are mocked. Invented brands, people and numbers.
 *   node test-morningreport.mjs      (from account-health/worker; run-tests.mjs loads stubwasm first)
 */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { windows, likelyWhy, whyChecks, ASKS, openAsks, buildMorningReport, handleMorningReport, googleCheck, peopleOf, _resetMorningReport, rangeText } from './src/morningreport.js';

let n = 0;
async function ok(name, fn) { try { await fn(); n++; } catch (e) { process.exitCode = 1; console.error('FAIL', name, '\n ', e.stack || e.message); } }

/* ---------- D1 on SQLite ---------- */
let db;
const bindSql = sql => sql.replace(/\?(\d+)/g, (_, k) => ':p' + k);
const vals = (sql, a) => { const o = {}; for (const m of sql.matchAll(/\?(\d+)/g)) { const v = a[+m[1] - 1]; o['p' + m[1]] = v === undefined ? null : typeof v === 'boolean' ? +v : v; } return o; };
const prep = sql => {
  let args = [];
  const st = () => db.prepare(bindSql(sql));
  const o = { bind(...a) { args = a; return o; }, async first() { return st().get(vals(sql, args)) || null; }, async all() { return { results: st().all(vals(sql, args)) }; },
    async run() { if (!/\?\d/.test(sql)) { db.exec(sql); return { meta: {} }; } const x = st().run(vals(sql, args)); return { meta: { changes: Number(x && x.changes) || 0 } }; } };
  return o;
};
const addDays = (ymd, k) => { const x = new Date(`${ymd}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
const TODAY = '2026-12-08', Y = '2026-12-07';
const NOW = Date.parse('2026-12-08T11:00:00Z');
const ACCTS = [
  { act_id: 'brand_northlake_golf', name: 'Northlake Golf', tz: 'America/Chicago', slug: 'northlake-golf', target_roas: 2.5, break_even: 1.2 },
  { act_id: 'brand_pinecrest_candle', name: 'Pinecrest Candle', tz: 'America/Chicago', slug: 'pinecrest-candle', target_roas: 2.5, break_even: 1.6 },
  { act_id: 'brand_quiet_co', name: 'Quiet Co', tz: 'America/Chicago' },
  { act_id: 'brand_lucky_golf', name: 'Lucky Golf', tz: 'America/Chicago', slug: 'lucky-golf', target_roas: 2.5 },
  { act_id: 'demo_x', name: 'Demo' },
];
function fresh({ noTw = false } = {}) {
  db = new DatabaseSync(':memory:'); _resetMorningReport();
  db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
  if (!noTw) db.exec(`CREATE TABLE tw_daily (act_id TEXT, date TEXT, metric TEXT, value REAL, synced_at TEXT, PRIMARY KEY (act_id, date, metric))`);
  db.exec(`CREATE TABLE connections (brand_id TEXT, kind TEXT, external_id TEXT)`);
  db.exec(`CREATE TABLE daily_insights (act_id TEXT, date TEXT, spend REAL, impressions INTEGER, link_clicks INTEGER, clicks INTEGER)`);
  db.exec(`CREATE TABLE tw_ad_attr (act_id TEXT, date TEXT, ad_id TEXT, model TEXT, revenue REAL, orders REAL, platform TEXT)`);
  db.exec(`CREATE TABLE ad_daily (act_id TEXT, ad_id TEXT, date TEXT, spend REAL)`);
  db.exec(`CREATE TABLE ads (act_id TEXT, ad_id TEXT, name TEXT)`);
  db.exec(`CREATE TABLE ad_creative (ad_id TEXT PRIMARY KEY, json TEXT, fetched_at TEXT)`);
  db.exec(`CREATE TABLE p_notice (id TEXT, person_id TEXT, brand_id TEXT, kind TEXT, ntype TEXT, thing_key TEXT, title TEXT, body TEXT, state TEXT, answer TEXT, created_at TEXT, done_at TEXT)`);
  db.exec(`CREATE TABLE slack_msg (channel TEXT, ts TEXT, thread_ts TEXT, user TEXT, name TEXT, bot INTEGER, text TEXT, files TEXT, brand TEXT, side TEXT, day TEXT)`);
  db.exec(`CREATE TABLE slack_chan (channel TEXT PRIMARY KEY, name TEXT)`);
  db.exec(`CREATE TABLE p_br_batch (id TEXT, act_id TEXT, num INTEGER, title TEXT, stage TEXT, board_stage TEXT, launch_on TEXT, due_on TEXT)`);
  db.exec(`CREATE TABLE p_work_file (id TEXT, batch_id TEXT, act_id TEXT, kind TEXT, ad TEXT, deleted_at TEXT)`);
  db.exec(`CREATE TABLE p_drop (id TEXT, act TEXT, name TEXT, tag TEXT, ends TEXT, status TEXT, closed_at TEXT, at TEXT)`);
  db.exec(`CREATE TABLE p_shop_daily (act_id TEXT, day TEXT, sales REAL, total_sales REAL, taxes REAL, shipping REAL, gross_sales REAL, refunds REAL, orders INTEGER, new_orders INTEGER, returning_orders INTEGER,
    zero_orders INTEGER, orders_source TEXT, synced_at TEXT, orders_at TEXT, web_total_sales REAL, web_taxes REAL, web_shipping REAL, web_gross_sales REAL, web_refunds REAL, web_sales REAL, web_orders INTEGER, web_new_orders INTEGER, web_at TEXT)`);
  const tw = noTw ? null : db.prepare(`INSERT INTO tw_daily (act_id, date, metric, value) VALUES (?, ?, ?, ?)`);
  const put = (act, date, m, v) => { if (!noTw) tw.run(act, date, m, v); };
  for (let i = 0; i <= 50; i++) {
    const dt = addDays(TODAY, -i);
    /* Northlake: steady 3.0x whole store, the online split below says 2.5x */
    put('brand_northlake_golf', dt, 'netSales', 3000); put('brand_northlake_golf', dt, 'totalNetTaxes', 0); put('brand_northlake_golf', dt, 'totalOrders', 30);
    put('brand_northlake_golf', dt, 'newCustomersOrders', 10); put('brand_northlake_golf', dt, 'blendedAds', 1000); put('brand_northlake_golf', dt, 'pixelCostPerSession', 0.5);
    db.prepare(`INSERT INTO p_shop_daily (act_id, day, sales, total_sales, taxes, refunds, orders, new_orders, orders_source, synced_at, orders_at, web_total_sales, web_taxes, web_refunds, web_orders, web_new_orders, web_at)
      VALUES (?, ?, 3000, 3000, 0, 0, 30, 10, 'orders', '2099-01-01 00:00:00', '2099-01-01 00:00:00', ?, 0, 0, ?, 8, '2099-01-01 00:00:00')`).run('brand_northlake_golf', dt, dt === TODAY ? 800 : 2500, dt === TODAY ? 8 : 25);
    /* Pinecrest: 2.0x, then 1.3x, 1.4x, 1.5x the last three days (break-even 1.6x); Dec 2 has no sales row */
    const ps = dt === Y ? 1500 : dt === addDays(Y, -1) ? 1400 : dt === addDays(Y, -2) ? 1300 : 2000;
    if (dt !== '2026-12-02') put('brand_pinecrest_candle', dt, 'netSales', ps);
    put('brand_pinecrest_candle', dt, 'blendedAds', 1000); put('brand_pinecrest_candle', dt, 'totalOrders', 20); put('brand_pinecrest_candle', dt, 'newCustomersOrders', 5);
    /* Lucky: no sales yesterday on $500 */
    put('brand_lucky_golf', dt, 'netSales', dt === Y ? 0 : 2000); put('brand_lucky_golf', dt, 'blendedAds', dt === Y ? 500 : 1000); put('brand_lucky_golf', dt, 'totalOrders', dt === Y ? 0 : 20);
    /* Meta delivery for Pinecrest: CPC $1.00 for a month, $1.67 yesterday */
    db.prepare(`INSERT INTO daily_insights VALUES ('act_200', ?, 1000, 50000, ?, ?)`).run(dt, dt === Y ? 600 : 1000, dt === Y ? 600 : 1000);
    db.prepare(`INSERT INTO daily_insights VALUES ('act_100', ?, ?, 60000, 1200, 1200)`).run(dt, dt === TODAY ? 500 : 1000);
  }
  db.exec(`INSERT INTO connections VALUES ('brand_pinecrest_candle', 'meta', 'act_200'), ('brand_northlake_golf', 'meta', 'act_100')`);
  /* the best ads yesterday (Triple Whale last platform click) */
  db.exec(`INSERT INTO tw_ad_attr VALUES ('brand_northlake_golf', '${Y}', 'A', 'lastPlatformClick', 500, 5, 'facebook-ads'), ('brand_northlake_golf', '${Y}', 'B', 'lastPlatformClick', 400, 5, 'facebook-ads'),
    ('brand_northlake_golf', '${Y}', 'C', 'lastPlatformClick', 100, 2, 'facebook-ads'), ('brand_northlake_golf', '${Y}', 'D', 'lastPlatformClick', 0, 0, 'facebook-ads'),
    ('brand_northlake_golf', '${Y}', 'A', 'fullFirstClick', 900, 9, 'facebook-ads'), ('brand_lucky_golf', '${Y}', 'L1', 'lastPlatformClick', 0, 0, 'facebook-ads')`);
  db.exec(`INSERT INTO ad_daily VALUES ('act_100', 'A', '${Y}', 100), ('act_100', 'B', '${Y}', 50), ('act_100', 'C', '${Y}', 40)`);
  db.exec(`INSERT INTO ads VALUES ('act_100', 'A', 'Putter video'), ('act_100', 'B', 'Bag still'), ('act_100', 'C', 'Glove still')`);
  db.exec(`INSERT INTO ad_creative VALUES ('A', '{"thumb":"https://mobius.example/a.jpg","media_type":"video"}', '2026-12-07'), ('B', '{"thumb":"data:image/jpeg;base64,xx","media_type":"image"}', '2026-12-07')`);
  /* open alarms: one row per person, the same thing */
  db.exec(`INSERT INTO p_notice VALUES ('n1', 'cole@go-mobius-digital.com', 'brand_northlake_golf', 'alert', 'over_budget', 'over_budget:brand_northlake_golf', 'Northlake Golf is over budget today', 'Spent $2,400 of $1,200 by 2pm.', 'open', NULL, '2026-12-08T09:00:00Z', NULL),
    ('n2', 'william@go-mobius-digital.com', 'brand_northlake_golf', 'alert', 'over_budget', 'over_budget:brand_northlake_golf', 'Northlake Golf is over budget today', 'Spent $2,400 of $1,200 by 2pm.', 'open', NULL, '2026-12-08T09:00:00Z', NULL),
    ('n3', 'cole@go-mobius-digital.com', 'brand_lucky_golf', 'alert', 'ad_rejected', 'ad_rejected:brand_lucky_golf:2026-12-08', 'Lucky Golf has 2 rejected ads', 'Rejected: "Wedge 4".', 'done', 'hidden', '2026-12-08T08:00:00Z', '2026-12-08T09:00:00Z'),
    ('n4', 'cole@go-mobius-digital.com', 'brand_pinecrest_candle', 'alert', 'tracking_lost', 'tracking_lost:brand_pinecrest_candle', 'old', 'old', 'done', 'fixed', '2026-12-01T08:00:00Z', '2026-12-02T09:00:00Z')`);
  /* Slack: a client ask with no answer for 30 hours, one answered, the team member known from the internal channel */
  const ts = h => String((NOW - h * 36e5) / 1000);
  db.prepare(`INSERT INTO slack_msg VALUES ('CI', ?, NULL, 'UT1', 'Will', 0, 'internal note', NULL, 'brand_northlake_golf', 'internal', '2026-12-06')`).run(ts(40));
  db.prepare(`INSERT INTO slack_msg VALUES ('CC', ?, NULL, 'UC1', 'Jamie Client', 0, 'Can you send the new ads by Friday?', NULL, 'brand_northlake_golf', 'client', '2026-12-07')`).run(ts(30));
  db.prepare(`INSERT INTO slack_msg VALUES ('CC', ?, NULL, 'UC1', 'Jamie Client', 0, 'thanks!', NULL, 'brand_northlake_golf', 'client', '2026-12-07')`).run(ts(29));
  db.prepare(`INSERT INTO slack_msg VALUES ('CC', ?, NULL, 'UC1', 'Jamie Client', 0, 'Where is the report link?', NULL, 'brand_northlake_golf', 'client', '2026-12-07')`).run(ts(20));
  db.prepare(`INSERT INTO slack_msg VALUES ('CC', ?, ?, 'UT1', 'Will', 0, 'Here it is', NULL, 'brand_northlake_golf', 'client', '2026-12-07')`).run(ts(19), ts(20));
  db.prepare(`INSERT INTO slack_msg VALUES ('CC', ?, NULL, NULL, 'Locus', 1, 'Daily brief', NULL, 'brand_northlake_golf', 'client', '2026-12-08')`).run(ts(2));
  db.exec(`INSERT INTO slack_chan VALUES ('CC', 'northlake-client')`);
  /* production: one late, one today (2 ads), one late but already live */
  db.exec(`INSERT INTO p_br_batch VALUES ('k12', 'brand_northlake_golf', 12, 'Winter putter statics', 'production', 'ready', '2026-12-06', NULL),
    ('k13', 'brand_northlake_golf', 13, 'Gift guide videos', 'production', 'ready', '${TODAY}', NULL),
    ('k14', 'brand_northlake_golf', 14, 'Old', 'live', 'live', '2026-12-01', NULL)`);
  db.exec(`INSERT INTO p_work_file VALUES ('f1', 'k13', 'brand_northlake_golf', 'version', '13-1', NULL), ('f2', 'k13', 'brand_northlake_golf', 'version', '13-2', NULL), ('f3', 'k13', 'brand_northlake_golf', 'version', '13-2', NULL)`);
  /* Klaviyo copies: Pinecrest last emailed Nov 29 */
  db.prepare(`INSERT INTO settings VALUES ('klv:brand_pinecrest_candle:campaigns:2', ?)`).run(JSON.stringify({ at: '2026-12-08T00:00:00Z', data: { campaigns: [{ channel: 'email', send_time: '2026-11-29T15:00:00Z' }, { channel: 'sms', send_time: '2026-12-06T15:00:00Z' }] } }));
}

/* ---------- deps ---------- */
function deps(over = {}) {
  const calls = { slack: [], google: [], tokens: [] };
  let taskN = 0;
  const tasks = {};
  const d = {
    calls, tasks,
    getSetting: async (env, k) => (db.prepare(`SELECT value FROM settings WHERE key = ?`).get(k) || {}).value ?? null,
    putSetting: async (env, k, v) => { db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(k, String(v)); },
    listAccounts: async () => ACCTS,
    centralDate: () => TODAY, centralHour: () => 5, addDays, now: () => NOW,
    spendFor: (piv, date, metaApi) => ({ spend: piv.blendedAds?.[date] ?? metaApi ?? null }),
    liveDailyBudget: async (env, a) => a.act_id === 'brand_northlake_golf' ? 2000 : null,
    slackApi: async (env, m, body) => { calls.slack.push([m, body]); return m === 'users.lookupByEmail' ? { ok: true, user: { id: 'U_' + body.email.split('@')[0] } } : { ok: true, ts: '111.222' }; },
    googleToken: async (env, sub, scope) => {
      calls.tokens.push([sub, scope]);
      if (/^dan@/.test(sub)) throw new Error('Google sign-in failed: Invalid email or User ID. Check the domain-wide delegation client ID and scope.');
      return 'tok:' + sub;
    },
    fetch: async (url, init = {}) => {
      const method = init.method || 'GET', who = String((init.headers || {}).Authorization || '').replace('Bearer tok:', '');
      calls.google.push([method, String(url), who, init.body ? JSON.parse(init.body) : null]);
      const res = (status, body) => ({ ok: status < 300, status, statusText: 'x', json: async () => body });
      if (/creators\.luckygolf\.com\/api\/stats\/program-summary/.test(url)) return res(200, { payouts: { owed: 420, listed: 3 }, last_7_days: { videos_submitted: 6 } });
      if (/creators\.luckygolf\.com\/api\/locus\/review-queue/.test(url)) return res(200, { count: 4, videos: [{ created_at: new Date(NOW - 3 * 864e5).toISOString() }] });
      if (/users\/@me\/lists/.test(url)) return res(200, { items: over.noList ? [{ id: 'L0', title: 'Groceries' }] : [{ id: 'L0', title: 'Groceries' }, { id: 'LIST1', title: 'The List' }] });
      if (method === 'POST' && /\/tasks$/.test(url)) { const id = 'T' + (++taskN); tasks[id] = { who, url: String(url), body: JSON.parse(init.body), status: 'needsAction' }; return res(200, { id }); }
      if (method === 'DELETE') { const id = String(url).split('/').pop(); delete tasks[id]; return { ok: true, status: 204, json: async () => ({}) }; }
      if (method === 'GET' && /\/tasks\/T\d+$/.test(url)) { const t = tasks[String(url).split('/').pop()]; return t ? res(200, { status: t.status }) : res(404, { error: { message: 'Not Found' } }); }
      return res(404, { error: { message: 'Not Found' } });
    },
    ownerEmail: 'cole@go-mobius-digital.com',
    ...over,
  };
  return d;
}
const env = () => ({ DB: { prepare: prep }, LUCKY_PROGRAM_KEY: 'k', GOOGLE_SA_KEY: JSON.stringify({ client_id: '1234567890', client_email: 'x@y.iam.gserviceaccount.com' }) });
const json = (o, s = 200) => ({ s, o });
const GET = (u) => ({ method: 'GET', url: u });
const POST = body => ({ method: 'POST', json: async () => body });
const route = (d, req, path, owner = true, u = 'https://x' + path) => handleMorningReport(req, env.cur, new URL(u), path, owner, d, json);
const noDashes = o => assert.ok(!/[—–]/.test(JSON.stringify(o)), 'no em or en dash anywhere');

/* ---------- the columns ---------- */
await ok('columns: a normal day, am and pm', () => {
  const am = windows('2026-12-09', 'am', addDays);
  assert.equal(am.kind, 'day');
  assert.deepEqual(am.cols.map(c => [c.title, c.range, c.from, c.to]), [['Yesterday', 'Tue, Dec 8', '2026-12-08', '2026-12-08'], ['This week', 'Dec 7 to 8', '2026-12-07', '2026-12-08'], ['December', 'Dec 1 to 8', '2026-12-01', '2026-12-08']]);
  assert.equal(am.cols[0].live, false);
  const pm = windows('2026-12-09', 'pm', addDays);
  assert.deepEqual(pm.cols.map(c => [c.title, c.range]), [['Today so far', 'Wed, Dec 9'], ['This week', 'Dec 7 to 9'], ['December', 'Dec 1 to 9']]);
  assert.equal(pm.cols[0].live, true);
});
await ok('columns: Monday shows last week, am and pm', () => {
  for (const at of ['am', 'pm']) {
    const w = windows('2026-12-14', at, addDays);
    assert.equal(w.kind, 'monday');
    assert.deepEqual([w.cols[1].title, w.cols[1].range, w.cols[1].from, w.cols[1].to], ['Last week', 'Dec 7 to 13', '2026-12-07', '2026-12-13']);
  }
  assert.equal(windows('2026-12-14', 'am', addDays).cols[2].range, 'Dec 1 to 13');
  assert.equal(windows('2026-12-14', 'pm', addDays).cols[2].range, 'Dec 1 to 14');
});
await ok('columns: the 1st shows last month, this week may be one day', () => {
  const am = windows('2026-12-01', 'am', addDays);
  assert.equal(am.kind, 'first');
  assert.deepEqual([am.cols[2].title, am.cols[2].range], ['Last month', 'Nov 1 to 30']);
  assert.deepEqual([am.cols[1].title, am.cols[1].range], ['This week', 'Nov 30']);
  const pm = windows('2026-12-01', 'pm', addDays);
  assert.deepEqual([pm.cols[1].range, pm.cols[2].title, pm.cols[2].range], ['Nov 30 to Dec 1', 'Last month', 'Nov 1 to 30']);
  /* a Monday that is the 1st: last week and last month */
  const mon1 = windows('2027-02-01', 'am', addDays);
  assert.deepEqual([mon1.kind, mon1.cols[1].title, mon1.cols[1].range, mon1.cols[2].title, mon1.cols[2].range], ['first', 'Last week', 'Jan 25 to 31', 'Last month', 'Jan 1 to 31']);
  assert.equal(rangeText('2026-11-30', '2026-12-06'), 'Nov 30 to Dec 6');
});

/* ---------- likely why ---------- */
await ok('likely why: first yes wins, normal facts appended, null when nothing', () => {
  const all = { market: { yes: true, line: 'Likely the whole market: 4 of 6 brands under their 30-day MER yesterday.' }, spend: { yes: true, line: 'Likely the spend jump: $900 a day vs $600.' },
    ads: { yes: true, line: 'Likely the ads: CPC $1.40 vs $0.95 (30-day).' }, site: { yes: true, line: 'S' }, email: { yes: true, line: 'No email in 9 days.' } };
  assert.equal(likelyWhy(all), 'Likely the whole market: 4 of 6 brands under their 30-day MER yesterday. No email in 9 days.');
  assert.equal(likelyWhy({ ...all, market: { yes: false } }), 'Likely the spend jump: $900 a day vs $600. No email in 9 days.');
  assert.equal(likelyWhy({ ...all, market: null, spend: { yes: false } }), 'Likely the ads: CPC $1.40 vs $0.95 (30-day). No email in 9 days.');
  assert.equal(likelyWhy({ market: null, spend: { yes: false }, ads: { yes: false, line: 'Ads normal.' }, site: { yes: true, line: 'Likely the site: conversion 1.1% vs 2.0% (30-day).' }, email: { yes: true, line: 'No email in 9 days.' } }),
    'Likely the site: conversion 1.1% vs 2.0% (30-day). Ads normal. No email in 9 days.');
  assert.equal(likelyWhy({ market: null, spend: null, ads: { yes: false }, site: null, email: { yes: true, line: 'No email in 9 days.' } }), 'No email in 9 days. Ads normal.');
  assert.equal(likelyWhy({ market: { yes: false }, spend: { yes: false }, ads: { yes: false }, site: null, email: { yes: false } }), null);
});
await ok('likely why checks: spend move, site conversion, a sale that ended', () => {
  const rows = {};
  for (let i = 0; i <= 40; i++) { const dt = addDays(Y, -i); rows[dt] = { spend: i <= 2 ? 900 : 600, sales: 1000, orders: i === 0 ? 11 : 20, sessions: 1000 }; }
  const c = whyChecks({ y: Y, today: TODAY, addDays, day: dt => rows[dt], meta: null, mail: { lastSend: '2026-12-06', saleEnded: { name: 'Cyber sale', ends: '2026-12-06' } }, market: { under: 1, of: 2 } });
  assert.equal(c.market, null, 'under 3 brands: not judged');
  assert.deepEqual(c.spend, { yes: true, line: 'Likely the spend jump: $900 a day vs $600.' });
  assert.deepEqual(c.site, { yes: true, line: 'Likely the site: conversion 1.1% vs 2.0% (30-day).' });
  assert.equal(c.email.line, 'A sale ended Dec 6 (Cyber sale).');
  assert.equal(likelyWhy(c), 'Likely the spend jump: $900 a day vs $600. A sale ended Dec 6 (Cyber sale).');
});

await ok('default asks by type are the contract words', () => {
  assert.equal(ASKS.over_budget, 'Find which campaign is over and bring spend back to budget, or tell me why it should stay.');
  assert.equal(ASKS.under_break_even, 'Find why (start with the likely why line) and tell me the fix.');
  assert.equal(ASKS.client_unanswered, 'Reply to the client today.');
  assert.equal(ASKS.no_web_sales, 'Check checkout and tracking.');
  assert.equal(ASKS.spend_stopped, 'Find why spend stopped and get it running, or tell me why it should stay off.');
  assert.equal(ASKS.ad_rejected, 'Fix or replace the rejected ad.');
  assert.equal(ASKS.tracking_gap, 'Find where tracking dropped and fix it.');
  assert.equal(ASKS.launch_late, 'Get the launch live today or tell me the new date.');
});

await ok('open asks: a team reply closes the thread, thanks and bots never count', () => {
  const team = new Set(['UT']);
  const now = 1_000_000 * 1000;
  const m = (ts, user, text, thread) => ({ ts: String(ts), thread_ts: thread ? String(thread) : null, user, text, bot: 0, name: user, chan: 'c' });
  const asks = openAsks([m(1_000_000 - 50 * 3600, 'UC', 'Need the invoice?'), m(1_000_000 - 49 * 3600, 'UC', 'ok'), m(1_000_000 - 40 * 3600, 'UC', 'Any update on the launch?'),
    m(1_000_000 - 39 * 3600, 'UT', 'Yes, tomorrow', 1_000_000 - 40 * 3600), m(1_000_000 - 30 * 3600, 'UT', 'Morning all')], team, now);
  assert.deepEqual(asks, [], 'the top-level team post answered the first ask, the thread reply the second');
  const open = openAsks([m(1_000_000 - 26 * 3600, 'UC', 'Can we pause the sale ads?'), { ...m(1_000_000 - 1, 'X', 'Daily brief'), bot: 1 }], team, now);
  assert.deepEqual(open, [{ text: 'Can we pause the sale ads?', who: 'UC', channel: '#c', hours: 26 }]);
});

/* ---------- the whole report ---------- */
await ok('report: columns, top ads, launches, asks, flags, Lucky, people', async () => {
  fresh(); env.cur = env();
  const d = deps();
  const r = await buildMorningReport(env.cur, d, { today: TODAY, at: 'am' });
  noDashes(r);
  assert.equal(r.at, 'am'); assert.equal(r.kind, 'day');
  assert.deepEqual(r.brands.map(b => b.name).sort(), ['Lucky Golf', 'Northlake Golf', 'Pinecrest Candle', 'Quiet Co'], 'Lucky is a brand row like the rest; demos are not');
  const N = r.brands.find(b => b.name === 'Northlake Golf');
  assert.equal(N.scope, 'all');
  assert.deepEqual([N.cols[0].sales, N.cols[0].spend, N.cols[0].mer, N.cols[0].orders, N.cols[0].new_customers], [3000, 1000, 3, 30, 10], 'MER is the total (2026-12-15): the whole store, not the online split');
  assert.equal(N.cols[0].cac, 100); assert.equal(N.cols[0].aov, 100); assert.equal(N.cols[0].sessions, 2000); assert.equal(N.cols[0].cvr, 30 / 2000);
  assert.equal(N.cols[0].cpc, 1000 / 1200);
  assert.equal(N.cols[0].budget_pct, null, 'budget % only on the 4pm column');
  assert.equal(N.cols[2].sales, 3000 * 7, 'December 1 to 7');
  assert.equal(N.days14.length, 14); assert.equal(N.days14[13].date, Y); assert.equal(N.days14[0].date, addDays(Y, -13));
  assert.equal(N.goal_mer, 2.5); assert.equal(N.break_even, 1.2);
  assert.deepEqual(N.top_ads.map(a => [a.ad_id, a.sales, a.cps, a.thumb, a.video]), [['B', 5, 10, null, false], ['A', 5, 20, 'https://mobius.example/a.jpg', true], ['C', 2, 20, null, false]]);
  assert.equal(N.top_ads[1].name, 'Putter video');
  assert.deepEqual(N.launches_today, [{ id: 'k13', title: '#13 Gift guide videos', ads: 2, state: 'ready' }]);
  assert.equal(N.asks_open.length, 1); assert.equal(N.asks_open[0].who, 'Jamie Client'); assert.equal(N.asks_open[0].channel, '#northlake-client'); assert.equal(N.asks_open[0].hours, 30);
  assert.match(N.link, /profit\/v6\/#\/brand\/northlake-golf\/home$/);
  /* null, never 0 */
  const Q = r.brands[2];
  for (const c of Q.cols) for (const k of ['sales', 'spend', 'mer', 'orders', 'new_customers', 'cac', 'aov', 'cpc', 'cvr', 'sessions']) assert.equal(c[k], null, `Quiet Co ${k}`);
  assert.ok(Q.days14.every(x => x.sales === null && x.spend === null && x.mer === null));
  const P = r.brands[1];
  assert.equal(P.cols[0].sales, 1500, 'yesterday read');
  assert.equal(P.cols[2].sales, null, 'Dec 2 has no sales row, so December is null, not a sum of the days we have');
  assert.equal(P.cols[2].mer, null);
  assert.equal(P.scope, 'all');
  /* flags */
  const ids = r.flags.map(f => f.id).sort();
  assert.deepEqual(ids, [
    `ad_rejected:brand_lucky_golf:${TODAY}`, `client_unanswered:brand_northlake_golf:${TODAY}`, `launch_late:brand_northlake_golf:${TODAY}`,
    `no_web_sales:brand_lucky_golf:${TODAY}`, `over_budget:brand_northlake_golf:${TODAY}`, `under_break_even:brand_pinecrest_candle:${TODAY}`]);
  const ube = r.flags.find(f => f.type === 'under_break_even');
  assert.equal(ube.title, 'Under break-even 3 days in a row');
  assert.equal(ube.facts, 'Store MER 1.30x, 1.40x, 1.50x, break-even 1.60x');
  assert.equal(ube.why, 'Likely the ads: CPC $1.67 vs $1.00 (30-day). No email in 9 days.');
  assert.equal(ube.ask, ASKS.under_break_even);
  assert.equal(ube.company, 'mobius'); assert.equal(ube.state, null);
  const nws = r.flags.find(f => f.type === 'no_web_sales');
  assert.equal(nws.company, 'lucky', 'company still routes the hand off');
  assert.equal(r.flags.find(f => f.type === 'over_budget').title, 'Northlake Golf is over budget today');
  assert.match(r.flags.find(f => f.type === 'client_unanswered').facts, /^"Can you send the new ads by Friday\?" from Jamie Client in #northlake-client\.$/);
  assert.equal(r.flags.find(f => f.type === 'launch_late').facts, '#12 Winter putter statics (due Dec 6).');
  /* Lucky */
  assert.equal(r.lucky.name, 'Lucky Golf');
  assert.equal(r.lucky.website.cols[0].sales, 0, 'a real $0 day stays 0');
  assert.equal(r.lucky.website.cols[0].mer, 0);
  assert.equal(r.lucky.website.goal_mer, 2.5);
  assert.deepEqual([r.lucky.ads.spend, r.lucky.ads.sales, r.lucky.ads.top.length], [500, 0, 0]);
  assert.deepEqual(r.lucky.creators, { videos_waiting: 4, oldest_days: 3, payouts_owed: 420, payouts_listed: 3, posted_week: 6 });
  assert.equal(r.lucky.not_connected.length, 7); assert.ok(!r.lucky.not_connected.some(x => x.key === 'stock'), 'stock lives in Lucky HQ, not here');
  /* people and the Google line */
  const W = r.people.find(p => p.name === 'William');
  assert.deepEqual(W, { name: 'William', company: 'mobius', email: 'william@go-mobius-digital.com', lucky_email: null, slack: true });
  assert.equal(r.people.find(p => p.name === 'Arin').lucky_email, 'arin@luckygolf.com', 'minted in the probe');
  assert.equal(r.people.find(p => p.name === 'Dan').lucky_email, null, 'Google refused dan@');
  assert.deepEqual(r.google, { list: 'ok', lucky: 'ok', client_id: '1234567890' });
  assert.deepEqual(r.errors, []);
});

await ok('report at 4pm: today so far, budget %, live column', async () => {
  fresh(); env.cur = env();
  const r = await buildMorningReport(env.cur, deps({ centralHour: () => 16 }), { today: TODAY });
  assert.equal(r.at, 'pm');
  const N = r.brands[0];
  assert.equal(r.cols[0].title, 'Today so far'); assert.equal(r.cols[0].live, true);
  assert.equal(N.cols[0].sales, 3000, 'Shopify whole store row for today'); assert.equal(N.cols[0].orders, 30);
  assert.equal(N.cols[0].budget_pct, 0.25, '$500 of $2,000');
  assert.equal(r.brands[1].cols[0].budget_pct, null, 'no budget read = null');
});

await ok('report: a failed read leaves fields null and names it, never breaks the page', async () => {
  fresh({ noTw: true }); env.cur = env();
  const r = await buildMorningReport(env.cur, deps(), { today: TODAY, at: 'am' });
  assert.ok(r.errors.some(e => /^tw_daily/.test(e)));
  for (const b of r.brands.filter(x => x.name !== 'Northlake Golf')) for (const c of b.cols) { assert.equal(c.sales, null); assert.equal(c.mer, null); }
  assert.equal(r.brands[2].cols[0].spend, null, 'no Triple Whale and no Meta: spend null');
  assert.equal(r.brands[0].cols[0].sales, 3000, 'Shopify still answers for Northlake');
  assert.equal(r.brands[0].cols[0].new_customers, 10);
  assert.ok(r.flags.some(f => f.type === 'over_budget'), 'the other reads still work');
});

/* ---------- routes ---------- */
await ok('routes: owner only, every one', async () => {
  fresh(); env.cur = env();
  const d = deps();
  for (const [req, path] of [[GET(), '/api/morning-report'], [GET(), '/api/morning-report/google-check'], [POST({}), '/api/morning-report/mine'], [POST({}), '/api/morning-report/handoff'],
    [POST({}), '/api/morning-report/done'], [POST({}), '/api/morning-report/undo']]) {
    const res = await route(d, req, path, false);
    assert.equal(res.s, 403, path);
    assert.equal(res.o.error, 'Only the owner can see this.');
  }
  assert.equal(d.calls.google.length, 0); assert.equal(d.calls.slack.length, 0);
  assert.equal(await route(d, GET(), '/api/other'), null);
});

await ok('GET: flags with state; cached 5 minutes', async () => {
  fresh(); env.cur = env();
  const d = deps();
  const a = await route(d, GET(), '/api/morning-report', true, 'https://x/api/morning-report?at=am');
  assert.equal(a.s, 200); assert.equal(a.o.at, 'am');
  assert.ok(a.o.flags.every(f => f.state === null));
  db.exec(`DELETE FROM p_notice`);
  const b = await route(d, GET(), '/api/morning-report', true, 'https://x/api/morning-report?at=am');
  assert.ok(b.o.flags.some(f => f.type === 'over_budget'), 'served from the copy');
  const c = await route(d, GET(), '/api/morning-report', true, 'https://x/api/morning-report?at=am&fresh=1');
  assert.ok(!c.o.flags.some(f => f.type === 'over_budget'), 'fresh=1 reads again');
});

await ok('handoff: Mobius flag = Locus task + Slack DM + check task on The List', async () => {
  fresh(); env.cur = env();
  const d = deps();
  const id = `over_budget:brand_northlake_golf:${TODAY}`;
  const msg = 'Northlake Golf is over budget today. Spent $2,400 of $1,200 by 2pm. Find which campaign is over. Due Wed, Dec 9.';
  const r = await route(d, POST({ flag_id: id, person: 'william', due: '2026-12-09', ask: ASKS.over_budget, message: msg }), '/api/morning-report/handoff');
  assert.equal(r.s, 200, JSON.stringify(r.o)); assert.equal(r.o.ok, true);
  assert.deepEqual({ ...r.o.state, at: undefined }, { kind: 'handoff', person: 'William', due: '2026-12-09', via: 'slack', status: 'open', at: undefined });
  const act = db.prepare(`SELECT * FROM p_action`).get();
  assert.deepEqual([act.owner, act.due, act.text, act.detail, act.act_id, act.status, act.source_id], ['William', '2026-12-09', 'Northlake Golf is over budget today', msg, 'brand_northlake_golf', 'open', id]);
  const dm = d.calls.slack.find(c => c[0] === 'chat.postMessage');
  assert.deepEqual([dm[1].channel, dm[1].text], ['U_william', msg]);
  const t = Object.values(d.tasks)[0];
  assert.equal(t.who, 'cole@go-mobius-digital.com'); assert.match(t.url, /lists\/LIST1\/tasks$/);
  assert.deepEqual(t.body, { title: 'check: William, Northlake Golf is over budget today', notes: msg, due: '2026-12-09T00:00:00.000Z' });
  assert.ok(d.calls.tokens.every(([, scope]) => /auth\/tasks$/.test(scope)));
  /* the state shows on the page */
  const g = await route(d, GET(), '/api/morning-report', true, 'https://x/api/morning-report?at=am');
  assert.equal(g.o.flags.find(f => f.id === id).state.via, 'slack');
  /* undo: the check task deleted, the Locus task dropped, the state gone */
  const u = await route(d, POST({ flag_id: id }), '/api/morning-report/undo');
  assert.equal(u.o.ok, true);
  assert.equal(Object.keys(d.tasks).length, 0);
  assert.equal(db.prepare(`SELECT status FROM p_action`).get().status, 'dropped');
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM morning_flag_state`).get().n, 0);
});

await ok('handoff: Lucky flag to a luckygolf.com person = Google Task as that person; read back done', async () => {
  fresh(); env.cur = env();
  const d = deps();
  const id = `no_web_sales:brand_lucky_golf:${TODAY}`;
  const r = await route(d, POST({ flag_id: id, person: 'Arin', due: '2026-12-09', message: 'No sales yesterday on $500. Check checkout and tracking.' }), '/api/morning-report/handoff');
  assert.equal(r.s, 200, JSON.stringify(r.o)); assert.equal(r.o.state.via, 'google');
  const [tid, t] = Object.entries(d.tasks)[0];
  assert.equal(t.who, 'arin@luckygolf.com'); assert.match(t.url, /lists\/%40default\/tasks$/);
  assert.deepEqual(t.body, { title: 'No sales yesterday', notes: 'No sales yesterday on $500. Check checkout and tracking.', due: '2026-12-09T00:00:00.000Z' });
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM sqlite_master WHERE name = 'p_action'`).get().n, 0, 'no Locus task for Lucky');
  assert.equal(d.calls.slack.length, 0, 'no Slack for Lucky');
  d.tasks[tid].status = 'completed';
  const g = await route(d, GET(), '/api/morning-report', true, 'https://x/api/morning-report?at=am');
  assert.equal(g.o.flags.find(f => f.id === id).state.status, 'done');
  /* undo deletes the person's task */
  await route(d, POST({ flag_id: id }), '/api/morning-report/undo');
  assert.ok(d.calls.google.some(([m, u, who]) => m === 'DELETE' && who === 'arin@luckygolf.com' && u.endsWith('/' + tid)));
});

await ok('handoff: Lucky flag to someone without a luckygolf.com account = message only; done marks it', async () => {
  fresh(); env.cur = env();
  const d = deps();
  const id = `ad_rejected:brand_lucky_golf:${TODAY}`;
  await buildMorningReport(env.cur, d, { today: TODAY, at: 'am' });   // the probe runs once
  const before = d.calls.google.length;
  const r = await route(d, POST({ flag_id: id, person: 'Dan', due: '2026-12-10', message: 'Fix the rejected ad.' }), '/api/morning-report/handoff');
  assert.equal(r.o.state.via, 'message'); assert.equal(r.o.state.status, 'open');
  assert.ok(!d.calls.google.slice(before).some(([m, u]) => m === 'POST' && /tasks/.test(u)), 'no Google task');
  const row = db.prepare(`SELECT * FROM morning_flag_state WHERE flag_id = ?`).get(id);
  assert.equal(row.message, 'Fix the rejected ad.');
  const dn = await route(d, POST({ flag_id: id }), '/api/morning-report/done');
  assert.equal(dn.o.state.status, 'done');
});

await ok('handoff: the server checks the flag, the person, the date and the message', async () => {
  fresh(); env.cur = env();
  const d = deps();
  const id = `over_budget:brand_northlake_golf:${TODAY}`;
  const h = b => route(d, POST(b), '/api/morning-report/handoff');
  assert.equal((await h({ flag_id: `over_budget:brand_northlake_golf:2026-12-07`, person: 'William', due: '2026-12-09', message: 'x' })).s, 404, 'not today');
  assert.equal((await h({ flag_id: `over_budget:brand_nobody:${TODAY}`, person: 'William', due: '2026-12-09', message: 'x' })).s, 404, 'no such flag');
  assert.equal((await h({ flag_id: id, person: 'Zed', due: '2026-12-09', message: 'x' })).s, 400);
  assert.equal((await h({ flag_id: id, person: 'William', due: 'tomorrow', message: 'x' })).s, 400);
  assert.equal((await h({ flag_id: id, person: 'William', due: '2026-12-09', message: '   ' })).s, 400);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM sqlite_master WHERE name = 'p_action'`).get().n, 0, 'nothing written');
});

await ok('mine: a task on The List; no such list says so', async () => {
  fresh(); env.cur = env();
  const d = deps();
  const id = `launch_late:brand_northlake_golf:${TODAY}`;
  const r = await route(d, POST({ flag_id: id, title: 'Northlake launch late', notes: 'Card 12' }), '/api/morning-report/mine');
  assert.equal(r.o.ok, true); assert.equal(r.o.state.kind, 'mine');
  const t = Object.values(d.tasks)[0];
  assert.equal(t.who, 'cole@go-mobius-digital.com'); assert.deepEqual(t.body, { title: 'Northlake launch late', notes: 'Card 12' });
  const d2 = deps({ noList: true });
  const r2 = await route(d2, POST({ flag_id: id, title: 'x' }), '/api/morning-report/mine');
  assert.equal(r2.o.error, 'Google Tasks has no list called The List.');
});

await ok('google-check: Google\'s own words per person, the client id', async () => {
  fresh(); env.cur = env();
  const d = deps();
  const r = await route(d, GET(), '/api/morning-report/google-check');
  assert.equal(r.s, 200);
  assert.equal(r.o.client_id, '1234567890'); assert.equal(r.o.mobius, 'ok'); assert.equal(r.o.the_list, 'found');
  assert.deepEqual(r.o.lucky, { 'arin@luckygolf.com': 'ok', 'dan@luckygolf.com': 'Google sign-in failed: Invalid email or User ID. Check the domain-wide delegation client ID and scope.', 'va@luckygolf.com': 'ok' });
  /* a refused delegation reads as no_access on the page */
  const refuse = deps({ googleToken: async () => { throw new Error('Google sign-in failed: Client is unauthorized to retrieve access tokens using this method, or client not authorized for any of the scopes requested.. Check the domain-wide delegation client ID and scope.'); } });
  fresh(); env.cur = env();
  const c = await googleCheck(env.cur, refuse);
  assert.match(c.mobius, /Client is unauthorized/);
  const rep = await buildMorningReport(env.cur, refuse, { today: TODAY, at: 'am' });
  assert.equal(rep.google.list, 'no_access'); assert.equal(rep.google.lucky, 'no_access');
  assert.deepEqual((await peopleOf(env.cur, refuse)).filter(p => p.lucky_email), [], 'no lucky_email unless it minted');
});

await ok('open asks carry the Slack message; the client line after a Yes is changed in place', async () => {
  const one = openAsks([{ channel: 'C1', ts: '1700000000.000100', thread_ts: null, user: 'UC', text: 'Can we pause the sale ads?', bot: 0, name: 'UC', chan: 'c' }], new Set(), 1700000000 * 1000 + 3 * 36e5);
  assert.equal(one[0].channel_id, 'C1'); assert.equal(one[0].ts, '1700000000.000100'); assert.equal(one[0].thread_ts, undefined);
  fresh(); env.cur = env();
  db.exec(`CREATE TABLE activities (id TEXT, act_id TEXT, note TEXT, client_why TEXT)`);
  db.prepare(`INSERT INTO activities VALUES ('a1', 'brand_x', 'Write mw_abc1. Undo within 24h.', 'We turned off an ad set.')`).run();
  const d = deps();
  const r = await route(d, POST({ writes: ['mw_abc1'], client_why: 'We paused a weak ad set — money moves to winners.' }), '/api/morning-report/client-line');
  assert.equal(r.o.ok, true);
  assert.equal(db.prepare(`SELECT client_why FROM activities WHERE id = 'a1'`).get().client_why, 'We paused a weak ad set, money moves to winners.');
  const miss = await route(d, POST({ write: 'mw_none' }), '/api/morning-report/client-line');
  assert.match(miss.o.error, /not in the Change Log/);
  const bad = await route(d, POST({ write: "x'; drop" }), '/api/morning-report/client-line');
  assert.equal(bad.o.error, 'Which change?');
});

console.log(process.exitCode ? 'test-morningreport: FAILED' : `test-morningreport: ${n} checks passed`);
