/* Offline checks for THE CLIENT DAILY, ROUND 2 (2026-12-09 night, Cole approved the mock
 * https://claude.ai/artifact/EqxY7jrmPmhGbGfGytrsiW): clientpost.js dailyCard + threadCard + changeLines, and the send
 * and edit paths in worker.js (sendBrief through POST /api/brief-send: the daily and thread as the Locus bot, Cole's note
 * as HIM right under it; the draft and the sent-post edit through /api/brief-client-post; POST /api/brief-test).
 *   node run-tests.mjs clientdaily      (from account-health/worker; a loader stubs .wasm)
 *   ... test-clientdaily.mjs --sample <file>   also writes one sample payload (the daily and its thread) for Slack's
 *       Block Kit Builder.
 * A real SQLite (node:sqlite) stands in for D1, the clock is frozen, Slack is a fake that records every call, and every
 * brand and number is made up.
 *
 * What it proves, per input class: the header and the context line, one block per section with fields two across, the
 * bar of each section from ITS MER against the goal and break-even (green / yellow / red, none with no goal), en dash
 * ranges and never an em dash, the changes block in client words with machine noise and Meta echoes dropped. */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dailyCard, threadCard, cardText, sameDaily, longDay, textCard, oldDaily, rangeLabel, merTone, changeLines, clientChanges,
  ATTR_LABEL, PLATFORM_COLOR, GRAY_BAR, UPDATES_URL } from './src/clientpost.js';
import { STATUS_COLOR } from './src/house.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
let passed = 0, failed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log('PASS ', name); }
  catch (e) { failed++; console.log('FAIL ', name, '\n      ' + String(e && e.stack || e).split('\n').slice(0, 4).join('\n      ')); }
}
const EM = /—/;
const BARS = new Set([...Object.values(STATUS_COLOR), ...Object.values(PLATFORM_COLOR), GRAY_BAR]);
/* The house rules this card keeps (houseLint does not fit it: it has several attachments and dividers on purpose):
   a header first, no em dash, en dashes only as " – " in a range, known bar colors, at most 10 fields a section, at most
   one actions block in the message, every text under Slack's 3000. */
const lintOk = (m, what) => {
  const s = JSON.stringify(m);
  assert.ok(!EM.test(s), `${what}: no em dash`);
  for (const t of s.match(/.{0,3}–.{0,3}/g) || []) assert.ok(/ – /.test(t), `${what}: an en dash only in a range: ${t}`);
  assert.equal(m.blocks[0].type, 'header', `${what}: header first`);
  for (const a of m.attachments || []) assert.ok(BARS.has(a.color), `${what}: bar ${a.color}`);
  const all = [...m.blocks, ...(m.attachments || []).flatMap(a => a.blocks)];
  assert.ok(all.filter(b => b.type === 'actions').length <= 1, `${what}: one actions block at most`);
  for (const b of all) { if (b.fields) assert.ok(b.fields.length <= 10); if (b.text?.text) assert.ok(b.text.text.length < 3000); }
  assert.ok(m.text && m.text.length > 5, `${what}: notification text`);
};
const header = m => m.blocks[0].text.text;
const ctxOf = m => m.blocks[1].elements[0].text;
/* each section: { label, when, fields, color } */
const secs = m => {
  const groups = m.attachments?.some(a => a.color !== GRAY_BAR) ? m.attachments.filter(a => a.color !== GRAY_BAR).map(a => ({ color: a.color, blocks: a.blocks }))
    : (() => { const out = []; let cur = null; for (const b of m.blocks.slice(3)) { if (b.type === 'divider') { cur = null; continue; } if (!cur) out.push(cur = { color: null, blocks: [] }); cur.blocks.push(b); } return out; })();
  return groups.map(g => ({ color: g.color, label: g.blocks[0].text.text, when: g.blocks[1].elements[0].text, fields: g.blocks[2].fields.map(f => f.text) }));
};

const BASE = { brand: 'Sample Golf', date: '2026-12-08', currency: 'USD', today: '2026-12-09', scope: 'web', goal_mer: 2.5, break_even: 1.8,
  day: { sales: 8219, spend: 2564, plan: 3032 }, week: { from: '2026-12-07', sales: 13966, spend: 4317 },
  month: { ym: '2026-12', sales: 58719, plan: 24258, spend: 20215 } };

/* ---------------- the pieces ---------------- */
await check('dates: one day, a range in a month and across two, an en dash with spaces, never an em dash', () => {
  assert.equal(rangeLabel('2026-12-08', '2026-12-08'), 'Tue, Dec 8');
  assert.equal(rangeLabel('2026-12-07', '2026-12-08'), 'Dec 7 – 8');
  assert.equal(rangeLabel('2026-12-01', '2026-12-08'), 'Dec 1 – 8');
  assert.equal(rangeLabel('2026-11-30', '2026-12-02'), 'Nov 30 – Dec 2');
  assert.equal(longDay('2026-12-08'), 'Tuesday, Dec 8');
});
await check('the bar: green at or over goal, yellow between break-even and goal, red under break-even, none with no goal', () => {
  assert.equal(merTone(3.21, 2.5, 1.8), 'good');
  assert.equal(merTone(2.49, 2.5, 1.8), 'good', 'within half a percent counts');
  assert.equal(merTone(2.1, 2.5, 1.8), 'warn');
  assert.equal(merTone(1.24, 2.5, 1.8), 'bad');
  assert.equal(merTone(1.24, 2.5, null), 'warn', 'no break-even known: green or yellow only');
  assert.equal(merTone(3, null, 1.8), null);
  assert.equal(merTone(null, 2.5, 1.8), null);
});

/* ---------------- the daily card ---------------- */
await check("Cole's mock, Bonk: header, context, three green sections with fields two across, Amazon on each", () => {
  const m = dailyCard({ ...BASE, brand: 'Bonk Golf', extra: [{ label: 'Amazon', day: { sales: 1961 }, week: { sales: 4690 }, month: { sales: 14097 } }] });
  lintOk(m, 'bonk');
  assert.equal(header(m), 'Bonk Golf · Tuesday, Dec 8');
  assert.equal(ctxOf(m), 'Sales = online store (Amazon listed separately) · goal 2.50x MER, break-even 1.80x');
  assert.equal(m.blocks[2].type, 'divider');
  const S = secs(m);
  assert.deepEqual(S.map(s => [s.label, s.when, s.color]), [
    ['*Yesterday*', 'Tue, Dec 8', STATUS_COLOR.good], ['*Week to date*', 'Dec 7 – 8', STATUS_COLOR.good], ['*December so far*', 'Dec 1 – 8', STATUS_COLOR.good]]);
  assert.deepEqual(S[0].fields, ['Sales\n*$8,219*   _plan $3,032_', 'Ad spend\n*$2,564*', 'MER\n*3.21x*   _goal 2.50x_', 'Amazon\n*$1,961*']);
  assert.deepEqual(S[1].fields, ['Sales\n*$13,966*', 'Ad spend\n*$4,317*', 'MER\n*3.24x*', 'Amazon\n*$4,690*']);
  assert.deepEqual(S[2].fields, ['Sales\n*$58,719*   _plan $24,258_', 'Ad spend\n*$20,215*', 'MER\n*2.90x*', 'Amazon\n*$14,097*']);
  assert.equal(m.tone, 'good');
  assert.equal(m.text, 'Bonk Golf · Tuesday, Dec 8. Sales $8,219, MER 3.21x.');
  assert.ok(!/WHAT WE'RE DOING/.test(JSON.stringify(m)), 'the old section is gone');
});
await check("Cole's mock, Grunk: red yesterday, yellow week and month, online store only", () => {
  const m = dailyCard({ ...BASE, brand: 'Grunk Dolfer', goal_mer: 3, break_even: 2.05,
    day: { sales: 629, spend: 507, plan: 2097 }, week: { from: '2026-12-07', sales: 2144, spend: 930 }, month: { ym: '2026-12', sales: 8842, spend: 4124, plan: 16774 } });
  lintOk(m, 'grunk');
  assert.equal(ctxOf(m), 'Sales = online store · goal 3.00x MER, break-even 2.05x');
  assert.deepEqual(secs(m).map(s => s.color), [STATUS_COLOR.bad, STATUS_COLOR.warn, STATUS_COLOR.warn]);
  assert.equal(m.tone, 'bad');
});
await check('no goal: no bars, the sections are plain blocks with a divider between; no goal set for the month: no plan numbers', () => {
  const m = dailyCard({ ...BASE, goal_mer: null });
  lintOk(m, 'no goal');
  assert.ok(!m.attachments, 'no colored blocks');
  assert.equal(m.tone, null);
  assert.equal(ctxOf(m), 'Sales = online store');
  assert.equal(m.blocks.filter(b => b.type === 'divider').length, 3, 'one after the context, one between each section');
  assert.equal(secs(m).length, 3);
  const n = dailyCard({ ...BASE, goal_set: false });
  assert.ok(!/plan \$/.test(JSON.stringify(n)) && ctxOf(n).endsWith('No goal set for December'), ctxOf(n));
  const w = dailyCard({ ...BASE, scope: null, break_even: 3 });
  assert.equal(ctxOf(w), 'Sales = whole store · goal 2.50x MER', 'a break-even over the goal is ignored');
});
await check('a missing week is left out; a day that is not yesterday is named; missing numbers read as a plain dash', () => {
  const m = dailyCard({ ...BASE, week: null, today: '2026-12-11' });
  assert.deepEqual(secs(m).map(s => s.label), ['*Tuesday*', '*December so far*']);
  const z = dailyCard({ ...BASE, day: { sales: 1200, spend: null } });
  assert.deepEqual(secs(z)[0].fields.slice(1, 3), ['Ad spend\n-', 'MER\n-   _goal 2.50x_']);
});

/* ---------------- yesterday's changes ---------------- */
const ROW = (o) => ({ manual: 0, event_type: 'meta', event_time: '2026-12-08T15:00:00Z', ...o });
await check("changes: budgets raised and cut with the biggest by name, ads loaded / on / off, at most 3 lines, noise and Meta echoes dropped", () => {
  const rows = [
    ROW({ category: 'budget', summary: 'Budget: campaign "Main hat campaign" $1,750/day → $2,100/day', manual: 1, event_type: 'locus_write', object_id: 'c1' }),
    ROW({ category: 'budget', summary: 'Budget: $1,750.00/day → $2,100.00/day', object_id: 'c1', event_time: '2026-12-08T15:20:00Z' }),   // Meta's echo
    ROW({ category: 'budget', summary: 'Budget: "Holiday" $100/day → $120/day', object_id: 'c2' }),
    ROW({ category: 'budget', summary: 'Budget: "Old set" $80/day → $40/day', object_id: 'c3' }),
    ROW({ category: 'new_creative', summary: 'Created ad', object_id: 'a1' }), ROW({ category: 'new_creative', summary: 'Created ad', object_id: 'a2' }),
    ROW({ category: 'ad_paused', summary: 'Ad paused', object_id: 'a3' }),
    ROW({ category: 'ad_relaunched', summary: 'Ad on', object_id: 'a4' }),
    ROW({ category: 'other', summary: 'Image edited in library' }), ROW({ category: 'billing', summary: 'Account billed' }),
    ROW({ category: 'review', summary: 'Ad approved' }), ROW({ category: 'other', summary: 'Ad delivered' }),
  ];
  assert.equal(clientChanges(rows).length, 7);
  assert.deepEqual(changeLines(rows), ['Budgets: 2 raised, 1 cut. Main hat campaign $1,750 to $2,100 a day.', 'Ads: 2 new loaded, 1 turned on, 1 turned off.']);
  assert.deepEqual(changeLines([ROW({ category: 'ad_relaunched', summary: 'on' }), ROW({ category: 'campaign_paused', summary: 'off', object_type: 'CAMPAIGN' })]),
    ['Ads: 1 turned on.', 'Ad sets and campaigns: 1 turned off.', 'Budgets: no changes.']);
  assert.deepEqual(changeLines([ROW({ category: 'budget', summary: 'Budget: $10/day → $20/day', object_name: 'Set A' })]), ['Budgets: 1 raised. Set A $10 to $20 a day.', 'Ads: no changes.']);
  assert.deepEqual(changeLines([ROW({ category: 'billing', summary: 'x' })]), []);
  assert.deepEqual(changeLines([]), []);
});
await check('the changes block: gray, its lines, the button to the client Updates page; left out with no changes', () => {
  const m = dailyCard({ ...BASE, changes: ['Budgets: 2 raised. Main hat campaign $1,750 to $2,100 a day.', 'Ads: 3 new loaded.'], updates_url: UPDATES_URL('brand_bonk_golf') });
  lintOk(m, 'changes');
  const c = m.attachments.at(-1);
  assert.equal(c.color, GRAY_BAR);
  assert.equal(c.blocks[0].text.text, "*Yesterday's changes*\n• Budgets: 2 raised. Main hat campaign $1,750 to $2,100 a day.\n• Ads: 3 new loaded.");
  const btn = c.blocks[1].elements[0];
  assert.equal(btn.text.text, 'See every change in Locus');
  assert.equal(btn.url, 'https://mobiuslocus.com/profit/?open=adupdates&act=brand_bonk_golf');
  assert.equal(btn.action_id, 'noop_open', 'the one link id the router acks');
  assert.equal(dailyCard(BASE).attachments.length, 3, 'no changes, no block');
  const ng = dailyCard({ ...BASE, goal_mer: null, changes: ['Ads: 1 turned off.'] });
  assert.equal(ng.attachments.length, 1, 'with no goal the changes block is still its own gray block');
});
await check('plain: the same words as mrkdwn lines (the edit box); textCard keeps the title and the bar (red too); old formats are spotted', () => {
  const m = dailyCard({ ...BASE, changes: ['Ads: 1 turned off.'] });
  assert.equal(m.plain, cardText(m));
  const L = m.plain.split('\n');
  assert.deepEqual(L.slice(0, 6), ['*Sample Golf · Tuesday, Dec 8*', '_Sales = online store · goal 2.50x MER, break-even 1.80x_', '*Yesterday*', '_Tue, Dec 8_', 'Sales: *$8,219*   _plan $3,032_', 'Ad spend: *$2,564*']);
  const t = textCard('*Bonk Golf · Tuesday, Dec 8*\nSales $1', 'bad');
  assert.equal(t.blocks[0].text.text, 'Bonk Golf · Tuesday, Dec 8'); assert.equal(t.attachments[0].color, STATUS_COLOR.bad);
  assert.ok(oldDaily('*Alpha Golf · Wed, Nov 25*\n*Yesterday*\nSales: *$1*'));
  assert.ok(oldDaily("*Bonk Golf · Monday, Dec 7*\n*YESTERDAY*\nSales $8,503"), 'the first approved format');
  assert.ok(!oldDaily(m.plain));
  assert.ok(sameDaily(m.plain, m.plain + '\n') && !sameDaily(m.plain, m.plain.replace('$8,219', '$8,300')));
});

/* ---------------- the thread card ---------------- */
await check('thread: header, ONE context line, one colored block per platform biggest first, four fields, no subtitle', () => {
  const t = threadCard({ date: '2026-12-08', today: '2026-12-09', channels: [
    { name: 'Google', spend: 255, attr: { rev: 900, orders: 16 } },
    { name: 'Meta', spend: 2309, attr: { rev: 6368, orders: 118 } },
    { name: 'Snapchat', spend: 60, attr: { rev: 0, orders: 0 } },
    { name: 'Vibe', spend: 0, attr: null }] });
  lintOk(t, 'thread');
  assert.equal(header(t), 'Ad spend by channel');
  assert.equal(t.blocks.length, 2);
  assert.equal(ctxOf(t), `Yesterday, Tue, Dec 8 · Spend: each platform · Attributed: ${ATTR_LABEL}`);
  assert.equal(ATTR_LABEL, 'Triple Whale, last click');
  assert.deepEqual(t.attachments.map(a => a.color), [PLATFORM_COLOR.Meta, PLATFORM_COLOR.Google, GRAY_BAR]);
  assert.deepEqual(t.attachments.map(a => a.blocks.length), [2, 2, 2], 'name + fields, no subtitle');
  assert.equal(t.attachments[0].blocks[0].text.text, '*Meta*');
  assert.deepEqual(t.attachments[0].blocks[1].fields.map(f => f.text), ['Ad spend\n*$2,309*', 'Attributed sales\n*$6,368*', 'Attributed orders\n*118*', 'Cost per order\n*$19.57*']);
  assert.equal(t.attachments[2].blocks[1].fields[3].text, 'Cost per order\n*no orders*');
  assert.equal(PLATFORM_COLOR.Amazon, '#FF9900'); assert.equal(PLATFORM_COLOR.TikTok, '#111111'); assert.equal(PLATFORM_COLOR.Google, '#34A853');
});
await check('thread: no attribution synced = spend only and the line says so; nothing spent = null', () => {
  const t = threadCard({ date: '2026-12-08', today: '2026-12-09', channels: [{ name: 'Meta', spend: 500, attr: null }] });
  assert.deepEqual(t.attachments[0].blocks[1].fields.map(f => f.text), ['Ad spend\n*$500*']);
  assert.ok(ctxOf(t).endsWith('Attributed: not synced yet, spend only'));
  assert.equal(threadCard({ channels: [] }), null);
  assert.equal(threadCard({ channels: [{ name: 'Meta', spend: 0 }] }), null);
});

/* ---------------- the worker: send, edited draft, edit after send ---------------- */
const RealDate = Date, NOW = RealDate.parse('2026-11-26T14:00:00Z');
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };
const db = new DatabaseSync(':memory:');
const bindSql = sql => { let hi = 0; return sql.replace(/\?(\d*)/g, (_, n) => { if (n) { hi = Math.max(hi, +n); return ':p' + n; } hi++; return ':p' + hi; }); };
const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]).filter(([k]) => used.has(k))); };
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { const r = st().run(vals(args, sql)); return { meta: { changes: r.changes } }; } }; };
const DB = { prepare: stmt, async batch(list) { const out = []; for (const s of list) out.push(await s.run()); return out; } };
const load = f => { for (const st of fs.readFileSync(f, 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (st.trim()) db.exec(st); } catch { /* re-applied */ } } };
load(path.join(root, 'profit', 'worker', 'schema.sql'));
load(path.join(root, 'profit', 'worker', 'migrations', 'brand-001.sql'));
load(path.join(here, 'schema.sql'));
db.exec(`CREATE TABLE IF NOT EXISTS tw_ad_attr (act_id TEXT NOT NULL, date TEXT NOT NULL, ad_id TEXT NOT NULL, model TEXT NOT NULL, revenue REAL NOT NULL DEFAULT 0, orders REAL NOT NULL DEFAULT 0, platform TEXT)`);
db.exec(`CREATE TABLE IF NOT EXISTS tw_orders (act_id TEXT NOT NULL, order_id TEXT NOT NULL, customer_id TEXT, date TEXT NOT NULL, total REAL NOT NULL DEFAULT 0, currency TEXT, products_json TEXT, source TEXT, synced_at TEXT, PRIMARY KEY (act_id, order_id))`);
const goals = JSON.stringify({ '2026-11': { sales: 90000, spend: 22000 } });
db.prepare(`INSERT INTO brands (id, slug, name, status, currency, tz, source, internal_channel, client_channel, goals_json) VALUES (?, ?, ?, 'active', 'USD', 'America/Chicago', 'locus', ?, ?, ?)`)
  .run('brand_alpha', 'alpha', 'Alpha Golf', 'C_ALPHA_IN', 'C_ALPHA_CLIENT', goals);
db.prepare(`INSERT INTO brands (id, slug, name, status, currency, tz, source, internal_channel, client_channel, goals_json) VALUES (?, ?, ?, 'active', 'USD', 'America/Chicago', 'locus', ?, ?, ?)`)
  .run('brand_beta', 'beta', 'Beta Socks', 'C_BETA_IN', 'C_BETA_CLIENT', goals);
{
  const put = db.prepare(`INSERT INTO tw_daily (act_id, date, metric, value, synced_at) VALUES (?, ?, ?, ?, '2026-11-26 06:00:00')`);
  const addDay = (d, n) => { const t = new RealDate(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  let i = 0;
  for (let d = '2026-09-20'; d <= '2026-11-25'; d = addDay(d, 1), i++) {
    for (const act of ['brand_alpha', 'brand_beta']) {
      const sales = 2800 + (i % 7) * 150, meta = 700 + (i % 5) * 20, google = 200, tiktok = d === '2026-11-25' ? 90 : 0;
      const m = { netSales: sales, totalNetTaxes: 0, totalOrders: 40, newCustomersOrders: 22, blendedAds: meta + google + tiktok,
        newCustomerSales: sales * 0.55, rcRevenue: sales * 0.45, fb_ads_spend: meta, ga_adCost: google, tiktok_spend: tiktok };
      for (const [k, v] of Object.entries(m)) put.run(act, d, k, v);
    }
  }
  const attr = db.prepare(`INSERT INTO tw_ad_attr (act_id, date, ad_id, model, revenue, orders, platform) VALUES (?, '2026-11-25', ?, 'lastPlatformClick', ?, ?, ?)`);
  for (const act of ['brand_alpha', 'brand_beta']) { attr.run(act, 'm1', 1500, 20, 'meta'); attr.run(act, 'm2', 300, 4, 'meta'); attr.run(act, 'g1', 120, 1, 'google'); }
  const ord = db.prepare(`INSERT INTO tw_orders (act_id, order_id, customer_id, date, total, source) VALUES (?, ?, ?, ?, ?, ?)`);
  for (const act of ['brand_alpha', 'brand_beta']) {
    ord.run(act, 'o0', 'c3', '2026-10-01', 60, 'meta');     // c3 bought before: not new
    ord.run(act, 'o1', 'c1', '2026-11-25', 80, 'meta'); ord.run(act, 'o2', 'c2', '2026-11-25', 120, 'meta');
    ord.run(act, 'o3', 'c3', '2026-11-25', 50, 'meta'); ord.run(act, 'o4', 'c4', '2026-11-25', 90, 'google');
  }
  const set = db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`);
  set.run('twOrdersDone:brand_alpha', '2026-11-01'); set.run('twOrdersDone:brand_beta', '2026-11-01');
  const brief = db.prepare(`INSERT INTO briefs (act_id, date, status, text) VALUES (?, ?, ?, ?)`);
  brief.run('brand_alpha', '2026-11-23', 'sent', 'old'); brief.run('brand_alpha', '2026-11-25', 'draft', 'The team brief.');
  brief.run('brand_beta', '2026-11-24', 'sent', 'old'); brief.run('brand_beta', '2026-11-25', 'draft', 'The team brief.');
}
const slack = [];
globalThis.fetch = async (url, init) => {
  const u = String(url?.url || url);
  if (u.startsWith('https://slack.com/api/')) {
    const method = u.slice('https://slack.com/api/'.length), body = init?.body ? (() => { try { return JSON.parse(init.body); } catch { return { raw: String(init.body) }; } })() : {};
    slack.push({ method, body, token: String(init?.headers?.Authorization || init?.headers?.authorization || '') });
    const no = globalThis.SLACK_REFUSE ? globalThis.SLACK_REFUSE(method, body) : null;   // a shape Slack would not draw
    if (no) return new Response(JSON.stringify({ ok: false, ...no }), { headers: { 'content-type': 'application/json' } });
    if (method === 'conversations.open') return new Response(JSON.stringify({ ok: true, channel: { id: 'D_COLE' } }), { headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ ok: true, ts: `17000.${slack.length}`, channel: body.channel }), { headers: { 'content-type': 'application/json' } });
  }
  return new Response(JSON.stringify({ error: 'offline' }), { status: 503 });
};
const AH = (await import('./src/worker.js')).default;
const env = { DB, ADMIN_TOKEN: 'tok', SLACK_BOT_TOKEN: 'xoxb-test', SLACK_USER_TOKEN: 'xoxp-test' };
const call = async (method, p, body) => {
  const r = await AH.fetch(new Request(`https://ah.test${p}`, { method, headers: { Authorization: 'Bearer tok', 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) }), env, { waitUntil() {} });
  return { status: r.status, body: await r.json() };
};
const posts = ch => slack.filter(s => s.method === 'chat.postMessage' && s.body.channel === ch);
const updates = () => slack.filter(s => s.method === 'chat.update' && /^C_(ALPHA|BETA)_CLIENT$/.test(s.body.channel));
const BOT = 'Bearer xoxb-test', COLE = 'Bearer xoxp-test';

let builtAlpha = null;
await check('worker: the draft text is the new daily (Fix the daily opens with it); the week reads the days back to Monday', async () => {
  const g = await call('GET', '/api/brief-client-post?act=brand_alpha&date=2026-11-25');
  assert.equal(g.status, 200, JSON.stringify(g.body));
  assert.equal(g.body.sent, false); assert.equal(g.body.edited, false);
  builtAlpha = g.body.text;
  const L = builtAlpha.split('\n');
  assert.equal(L[0], '*Alpha Golf · Wednesday, Nov 25*', builtAlpha);
  assert.ok(/^_Sales = every channel, split in the thread · goal \d\.\d\dx MER_$/.test(L[1]), L[1]);
  assert.deepEqual(L.slice(2, 4), ['*Yesterday*', '_Wed, Nov 25_']);
  assert.ok(/^Sales: \*\$[\d,]+\*   _plan \$[\d,]+_$/.test(L[4]), L[4]);
  assert.ok(L.includes('*Week to date*') && L.includes('_Nov 23 – 25_'), 'Mon Nov 23 to Wed Nov 25');
  assert.ok(L.includes('*November so far*') && L.includes('_Nov 1 – 25_'));
  assert.ok(!builtAlpha.includes("WHAT WE'RE DOING"));
  assert.ok(g.body.tone === 'good' || g.body.tone === 'warn', String(g.body.tone));
});
await check('worker: the daily, a missed day and the thread go as the LOCUS BOT; colored sections; the thread is one block per platform', async () => {
  const r = await call('POST', '/api/brief-send', { act: 'brand_alpha', date: '2026-11-25', ignore_health: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const p = posts('C_ALPHA_CLIENT');
  assert.equal(p.length, 3, JSON.stringify(p.map(x => x.body.text)));
  const [missed, top, thread] = p.map(x => x.body);
  assert.ok(p.every(x => x.token === BOT), 'posted as the Locus bot, whatever the senders setting says');
  assert.ok(p.every(x => x.body.username === 'Locus'));
  for (const [m, what] of [[missed, 'missed'], [top, 'top'], [thread, 'thread']]) lintOk(m, what);
  assert.equal(missed.blocks[0].text.text, 'Alpha Golf · Tuesday, Nov 24');
  assert.equal(secs(missed)[0].label, '*Tuesday*');
  assert.equal(top.blocks[0].text.text, 'Alpha Golf · Wednesday, Nov 25');
  assert.ok(top.text.startsWith('Alpha Golf · Wednesday, Nov 25. Sales $'), top.text);
  assert.equal(secs(top).length, 3);
  assert.ok(secs(top).every(s => [STATUS_COLOR.good, STATUS_COLOR.warn].includes(s.color)), 'no break-even for this brand: green or yellow');
  assert.ok(!top.thread_ts && thread.thread_ts, 'the card is a reply under the daily');
  assert.equal(thread.blocks[0].text.text, 'Sales and ad spend by channel');
  assert.equal(thread.blocks[1].elements[0].text, 'Yesterday, Wed, Nov 25 · Spend: each platform · Attributed: Triple Whale, last click');
  /* 2026-12-15: sales by channel first (the daily's Sales is every channel together), then one block per platform */
  assert.ok(thread.attachments[0].blocks[0].text.text.startsWith('*Sales by channel*'), thread.attachments[0].blocks[0].text.text);
  thread.attachments.shift();
  assert.deepEqual(thread.attachments.map(a => a.blocks[0].text.text), ['*Meta*', '*Google*', '*TikTok*']);
  const metaSpend = 700 + (66 % 5) * 20;
  assert.deepEqual(thread.attachments[0].blocks[1].fields.map(f => f.text), [`Ad spend\n*$${metaSpend.toLocaleString('en-US')}*`, 'Attributed sales\n*$1,800*', 'Attributed orders\n*24*',
    `Cost per order\n*$${(metaSpend / 24).toFixed(2)}*`]);
  assert.deepEqual(thread.attachments.map(a => a.color), [PLATFORM_COLOR.Meta, PLATFORM_COLOR.Google, PLATFORM_COLOR.TikTok]);
  const ref = JSON.parse(db.prepare(`SELECT value FROM settings WHERE key = 'clientPost:brand_alpha:2026-11-25'`).get().value);
  assert.ok(sameDaily(ref.text, builtAlpha) && Array.isArray(ref.blocks) && ref.tone, 'kept: the words, the blocks and the bar');
  assert.equal(db.prepare(`SELECT status FROM briefs WHERE act_id = 'brand_alpha' AND date = '2026-11-25'`).get().status, 'sent');
});
await check('worker: Edit the sent post with no change leaves it alone; a change keeps the header and the colored bar around the new words', async () => {
  const g = await call('GET', '/api/brief-client-post?act=brand_alpha&date=2026-11-25');
  assert.equal(g.body.sent, true); assert.ok(sameDaily(g.body.text, builtAlpha));
  const before = updates().length;
  const same = await call('PUT', '/api/brief-client-post', { act: 'brand_alpha', date: '2026-11-25', text: g.body.text });
  assert.equal(same.status, 200, JSON.stringify(same.body)); assert.equal(same.body.unchanged, true);
  assert.equal(updates().length, before, 'no chat.update for an unchanged post');
  const changed = g.body.text.replace('*November so far*', '*November so far*\nBlack Friday starts tonight.');
  const r = await call('PUT', '/api/brief-client-post', { act: 'brand_alpha', date: '2026-11-25', text: changed });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const u = updates().at(-1);
  assert.equal(u.token, BOT, 'the bot edits its own post');
  assert.equal(u.body.blocks[0].text.text, 'Alpha Golf · Wednesday, Nov 25');
  assert.equal(u.body.attachments.length, 1); assert.ok(u.body.attachments[0].blocks[0].text.text.includes('Black Friday starts tonight.'));
  const ref = JSON.parse(db.prepare(`SELECT value FROM settings WHERE key = 'clientPost:brand_alpha:2026-11-25'`).get().value);
  assert.ok(ref.text === changed && ref.edited_at && ref.tone);
});
await check('worker: a post from before this change (no blocks kept) is edited with the same body as before', async () => {
  db.prepare(`INSERT INTO settings (key, value) VALUES ('clientPost:brand_beta:2026-11-20', ?)`).run(JSON.stringify({ channel: 'C_BETA_CLIENT', ts: '16000.1', text: '*Beta Socks · Daily update*' }));
  const r = await call('PUT', '/api/brief-client-post', { act: 'brand_beta', date: '2026-11-20', text: '*Beta Socks · Daily update* fixed' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(updates().at(-1).body, { channel: 'C_BETA_CLIENT', ts: '16000.1', text: '*Beta Socks · Daily update* fixed' });
});
await check('worker: an OLD-FORMAT draft nobody typed is dropped on read and the new daily is built', async () => {
  const oldBuilt = "*Beta Socks · Wednesday, Nov 25*\n*YESTERDAY*\nSales $3,100 · Ad spend $900\n_Triple Whale · more in the thread_";
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('clientBuilt:brand_beta:2026-11-25', ?)`).run(oldBuilt);
  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('clientDraft:brand_beta:2026-11-25', ?)`).run(oldBuilt + '\n');
  const g = await call('GET', '/api/brief-client-post?act=brand_beta&date=2026-11-25');
  assert.equal(g.body.edited, false); assert.ok(g.body.text.startsWith('*Beta Socks · Wednesday, Nov 25*\n_Sales = '), g.body.text);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM settings WHERE key = 'clientDraft:brand_beta:2026-11-25'`).get().n, 0);
});
await check('worker: an EDITED draft goes out as the person\'s text exactly as typed, inside yesterday\'s bar; the thread is still the card', async () => {
  const typed = '*Beta Socks · Wednesday, Nov 25*\nMorning! Yesterday was $3,100 in sales on $900 of ads.\nBlack Friday ads go live tonight.';
  const put = await call('PUT', '/api/brief-client-post', { act: 'brand_beta', date: '2026-11-25', text: typed });
  assert.equal(put.status, 200, JSON.stringify(put.body)); assert.equal(put.body.edited, true);
  const g = await call('GET', '/api/brief-client-post?act=brand_beta&date=2026-11-25');
  assert.equal(g.body.text, typed); assert.equal(g.body.edited, true);
  const r = await call('POST', '/api/brief-send', { act: 'brand_beta', date: '2026-11-25', ignore_health: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const [top, thread] = posts('C_BETA_CLIENT').map(x => x.body);
  assert.equal(top.blocks[0].text.text, 'Beta Socks · Wednesday, Nov 25');
  assert.equal(top.attachments[0].blocks[0].text.text, typed.split('\n').slice(1).join('\n'), 'the words exactly as typed');
  assert.equal(thread.blocks[0].text.text, 'Sales and ad spend by channel');
  const ref = JSON.parse(db.prepare(`SELECT value FROM settings WHERE key = 'clientPost:brand_beta:2026-11-25'`).get().value);
  assert.ok(ref.text === typed);
});
await check('worker: a draft saved with no change is not an edit: the card goes out', async () => {
  db.prepare(`UPDATE briefs SET status = 'draft' WHERE act_id = 'brand_alpha' AND date = '2026-11-25'`).run();
  db.prepare(`DELETE FROM settings WHERE key = 'clientPost:brand_alpha:2026-11-25'`).run();
  db.prepare(`UPDATE briefs SET status = 'sent' WHERE act_id = 'brand_alpha' AND date = '2026-11-24'`).run();
  const g = await call('GET', '/api/brief-client-post?act=brand_alpha&date=2026-11-25');
  await call('PUT', '/api/brief-client-post', { act: 'brand_alpha', date: '2026-11-25', text: g.body.text + '\n' });
  const n = posts('C_ALPHA_CLIENT').length;
  const r = await call('POST', '/api/brief-send', { act: 'brand_alpha', date: '2026-11-25', ignore_health: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const top = posts('C_ALPHA_CLIENT')[n].body;
  assert.ok(Array.isArray(top.blocks) && top.blocks[1].type === 'context' && top.attachments?.length >= 3, 'sent as the card');
});
await check("worker: Cole's note is NEVER in the daily; Send posts it as COLE, in the channel (not the thread), right after the daily and thread", async () => {
  const p = await call('PUT', '/api/brief-note', { act: 'brand_beta', text: 'Christmas order-by ads go live Thursday.', date: '2026-11-25' });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  db.prepare(`DELETE FROM settings WHERE key = 'clientDraft:brand_beta:2026-11-25'`).run();
  db.prepare(`DELETE FROM settings WHERE key = 'clientPost:brand_beta:2026-11-25'`).run();
  db.prepare(`UPDATE briefs SET status = 'draft' WHERE act_id = 'brand_beta' AND date = '2026-11-25'`).run();
  const g = await call('GET', '/api/brief-client-post?act=brand_beta&date=2026-11-25');
  assert.ok(!g.body.text.includes('Christmas order-by'), 'not in the daily');
  const n = posts('C_BETA_CLIENT').length;
  const r = await call('POST', '/api/brief-send', { act: 'brand_beta', date: '2026-11-25', ignore_health: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const [daily, thread, note] = posts('C_BETA_CLIENT').slice(n);
  assert.equal(daily.token, BOT); assert.equal(thread.token, BOT); assert.ok(thread.body.thread_ts);
  assert.equal(note.token, COLE, 'the note goes as Cole');
  assert.equal(note.body.text, 'Christmas order-by ads go live Thursday.');
  assert.ok(!note.body.thread_ts && !note.body.blocks && !('username' in note.body), 'a plain channel message, not in the thread');
  assert.ok(!JSON.stringify(daily.body).includes('Christmas'), 'never inside the daily');
  const kept = JSON.parse(db.prepare(`SELECT value FROM settings WHERE key = 'clientNotePost:brand_beta:2026-11-25'`).get().value);
  assert.equal(kept.text, 'Christmas order-by ads go live Thursday.');
  const g2 = await call('GET', '/api/brief-client-post?act=brand_beta&date=2026-11-24');
  assert.ok(!String(g2.body.text).includes('Christmas order-by'), 'not the day before');
});
await check("worker: yesterday's changes come from the brand's day in the Change Log, in client words, with the Updates button", async () => {
  db.prepare(`INSERT INTO connections (id, brand_id, kind, external_id, is_primary) VALUES ('cx_a', 'brand_alpha', 'meta', 'act_alpha', 1)`).run();
  const ins = db.prepare(`INSERT INTO activities (id, act_id, event_time, event_type, category, summary, confirmed, manual, object_id, object_name) VALUES (?, 'act_alpha', ?, ?, ?, ?, 0, ?, ?, ?)`);
  ins.run('w1', '2026-11-25T15:00:00Z', 'locus_write', 'budget', 'Budget: campaign "Black Friday" $500/day → $700/day', 1, 'c1', 'Black Friday');
  ins.run('w2', '2026-11-25T15:30:00Z', 'UPDATE_CAMPAIGN_BUDGET', 'budget', 'Budget: $500.00/day → $700.00/day', 0, 'c1', 'Black Friday');
  ins.run('w3', '2026-11-25T17:00:00Z', 'x', 'ad_paused', 'Ad paused', 0, 'a1', 'Old ad');
  ins.run('w4', '2026-11-26T03:00:00Z', 'x', 'new_creative', 'Created ad', 0, 'a2', 'New ad');   // still Nov 25 in Chicago
  ins.run('w5', '2026-11-26T15:00:00Z', 'x', 'ad_paused', 'Ad paused', 0, 'a3', 'Next day');
  ins.run('w6', '2026-11-25T18:00:00Z', 'x', 'other', 'Image edited in library', 0, 'a4', 'x');
  db.prepare(`DELETE FROM settings WHERE key = 'clientDraft:brand_alpha:2026-11-25'`).run();
  db.prepare(`DELETE FROM settings WHERE key = 'clientPost:brand_alpha:2026-11-25'`).run();
  db.prepare(`UPDATE briefs SET status = 'draft' WHERE act_id = 'brand_alpha' AND date = '2026-11-25'`).run();
  const g = await call('GET', '/api/brief-client-post?act=brand_alpha&date=2026-11-25');
  const i = g.body.text.indexOf("*Yesterday's changes*");
  assert.ok(i > 0, g.body.text);
  assert.deepEqual(g.body.text.slice(i).split('\n').slice(1, 3), ['• Budgets: 1 raised. Black Friday $500 to $700 a day.', '• Ads: 1 new loaded, 1 turned off.']);
  const n = posts('C_ALPHA_CLIENT').length;
  await call('POST', '/api/brief-send', { act: 'brand_alpha', date: '2026-11-25', ignore_health: true });
  const top = posts('C_ALPHA_CLIENT')[n].body;
  const c = top.attachments.at(-1);
  assert.equal(c.color, GRAY_BAR);
  assert.equal(c.blocks[1].elements[0].url, 'https://mobiuslocus.com/profit/?open=adupdates&act=brand_alpha');
});
await check('worker: POST /api/brief-test posts the daily and thread as the bot and a note as Cole into Cole\'s DM with the app; nothing recorded as sent', async () => {
  const before = db.prepare(`SELECT status FROM briefs WHERE act_id = 'brand_beta' AND date = '2026-11-25'`).get().status;
  db.prepare(`DELETE FROM settings WHERE key = 'briefNote:brand_beta'`).run();
  const r = await call('POST', '/api/brief-test', { act: 'brand_beta' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.date, '2026-11-25'); assert.equal(r.body.channel, 'D_COLE');
  const open = slack.filter(s => s.method === 'conversations.open').at(-1);
  assert.equal(open.body.users, 'U06C37MDWD7'); assert.equal(open.token, BOT);
  const [daily, thread, note] = posts('D_COLE');
  assert.equal(daily.token, BOT); assert.equal(daily.body.blocks[0].text.text, 'Beta Socks · Wednesday, Nov 25');
  assert.equal(thread.token, BOT); assert.equal(thread.body.thread_ts, r.body.daily_ts);
  assert.equal(note.token, COLE); assert.ok(!note.body.thread_ts && /Test note for Beta Socks/.test(note.body.text));
  assert.equal(db.prepare(`SELECT status FROM briefs WHERE act_id = 'brand_beta' AND date = '2026-11-25'`).get().status, before);
  const bad = await AH.fetch(new Request('https://ah.test/api/brief-test', { method: 'POST', body: '{"act":"brand_beta"}', headers: { 'Content-Type': 'application/json' } }), env, { waitUntil() {} });
  assert.ok(bad.status === 401 || bad.status === 403, String(bad.status));
});

await check('worker: POST /api/brief-test {style} posts each trial layout with its "Layout X" line, a thread in the same style and the note; a bad style is refused', async () => {
  for (const st of ['a', 'b', 'c']) {
    const n0 = posts('D_COLE').length;
    const r = await call('POST', '/api/brief-test', { act: 'brand_beta', style: st });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.style, st); assert.equal(r.body.daily_shape, 0, 'the trial shape itself went out'); assert.deepEqual(r.body.refused, []);
    const [daily, thread, note] = posts('D_COLE').slice(n0);
    assert.equal(daily.token, BOT); assert.equal(daily.body.blocks[0].elements[0].text, `Layout ${st.toUpperCase()}`);
    assert.equal(daily.body.blocks[1].text.text, 'Beta Socks · Wednesday, Nov 25');
    const all = JSON.stringify(daily.body);
    assert.ok(!EM.test(all) && !EM.test(JSON.stringify(thread.body)));
    if (st === 'a') { assert.equal(daily.body.attachments[0].blocks[0].type, 'header'); assert.equal(daily.body.attachments[0].blocks[1].type, 'layout'); }
    if (st === 'b') assert.equal(daily.body.attachments[0].blocks[0].type, 'table');
    if (st === 'c') assert.ok(daily.body.blocks.some(b => b.type === 'layout' && b.rows[0].items.every(i => i.block.type === 'card')));
    assert.equal(thread.body.thread_ts, r.body.daily_ts); assert.equal(thread.body.blocks[0].elements[0].text, `Layout ${st.toUpperCase()}`);
    assert.ok(/Ad spend by channel/.test(JSON.stringify(thread.body)));
    assert.equal(note.token, COLE); assert.ok(!note.body.thread_ts);
  }
  const bad = await call('POST', '/api/brief-test', { act: 'brand_beta', style: 'z' });
  assert.equal(bad.status, 400); assert.match(bad.body.error, /style must be one of a, b, c/);
});

await check('worker: when Slack refuses a trial shape, the next safer one goes out and Slack\'s own words come back in `refused`', async () => {
  /* say Slack will not draw a layout inside a legacy attachment */
  globalThis.SLACK_REFUSE = (method, body) => method === 'chat.postMessage' && (body.attachments || []).some(a => (a.blocks || []).some(b => b.type === 'layout'))
    ? { error: 'invalid_attachments', response_metadata: { messages: ['[ERROR] unsupported type: layout [json-pointer:/attachments/0/blocks/1/type]'] } } : null;
  try {
    const n0 = posts('D_COLE').length;
    const r = await call('POST', '/api/brief-test', { act: 'brand_beta', style: 'a' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.daily_shape, 1, 'the no-bar shape'); assert.equal(r.body.thread_shape, 1);
    assert.equal(r.body.refused.length, 2);
    assert.deepEqual(r.body.refused.map(x => x.part), ['daily', 'thread']);
    assert.match(r.body.refused[0].error, /^Slack: invalid_attachments \(\[ERROR\] unsupported type: layout \[json-pointer:\/attachments\/0\/blocks\/1\/type\]\)$/);
    const sent = posts('D_COLE').slice(n0).filter(p => p.body.blocks);
    const daily = sent[1];   // [0] was the refused try (recorded by the fake), [1] the one Slack took
    assert.ok(daily.body.blocks.some(b => b.type === 'header' && /^:large_(green|yellow)_circle: |^:red_circle: /.test(b.text.text)), 'the tone moves into the header as a dot');
    assert.ok(!(daily.body.attachments || []).some(a => a.blocks.some(b => b.type === 'layout')));
  } finally { globalThis.SLACK_REFUSE = null; }
});

if (process.argv.includes('--sample')) {
  const out = process.argv[process.argv.indexOf('--sample') + 1];
  const daily = dailyCard({ ...BASE, brand: 'Sample Golf', extra: [{ label: 'Amazon', day: { sales: 1961 }, week: { sales: 4690 }, month: { sales: 14097 } }],
    changes: ['Budgets: 2 raised. Main hat campaign $1,750 to $2,100 a day.', 'Ads: 3 new loaded.'], updates_url: UPDATES_URL('brand_sample') });
  const thread = threadCard({ date: '2026-12-08', today: '2026-12-09', channels: [
    { name: 'Meta', spend: 2309, attr: { rev: 6368, orders: 118 } }, { name: 'Google', spend: 255, attr: { rev: 900, orders: 16 } }] });
  const threadOut = out.replace(/(\.json)?$/, '-thread.json');
  fs.writeFileSync(out, JSON.stringify({ text: daily.text, blocks: daily.blocks, attachments: daily.attachments }, null, 2) + '\n');
  fs.writeFileSync(threadOut, JSON.stringify({ text: thread.text, blocks: thread.blocks, attachments: thread.attachments }, null, 2) + '\n');
  console.log('wrote', out, 'and', threadOut);
}
console.log(`\n${passed}/${passed + failed} passed`);
process.exit(failed ? 1 : 0);
