/* Cole's morning DM (src/colemorning.js): offline checks, D1 / Slack / briefData / storeDaily mocked.
 * Run: node test-colemorning.mjs */
import assert from 'node:assert/strict';
import { coleMorningTick, buildColeMorning, handleColeMorning, paceOf, goalMer, lookAt, brandLine, eligible, messageOf } from './src/colemorning.js';

let n = 0;
async function ok(name, fn) { try { await fn(); n++; } catch (e) { process.exitCode = 1; console.error('FAIL', name, '\n ', e.stack || e.message); } }

const addDays = (d, k) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
const ACCTS = [
  { act_id: 'brand_dartee_golf', name: 'Dartee Golf', target_roas: 2.5 },
  { act_id: 'brand_grunk_dolfer', name: 'Grunk Dolfer', target_roas: 3 },
  { act_id: 'brand_golf_sock', name: 'The Golf Sock' },
  { act_id: 'brand_dental_fresh', name: 'Dental Fresh' },
  { act_id: 'brand_veterinary_formula', name: 'Veterinary Formula' },
  { act_id: 'brand_galway', name: 'Galway Golf' },
  { act_id: 'brand_quiet', name: 'Quiet Brand' },
  { act_id: 'demo_x', name: 'Demo' },
];
/* briefData stand-in: a month of days with a plan. */
function bd(act, upTo, { sales = 1000, spend = 400, plan = 40000, planSpend = 16000, mtdSales, broken = false, none = false } = {}) {
  if (none) return { goals: null, goals_planned: false, mtd: {}, days: [] };
  const ym = upTo.slice(0, 7), days = [];
  for (let d = `${ym}-01`; d <= upTo; d = addDays(d, 1)) days.push({ date: d, f: { sales: plan / 30 }, a: { sales, spend, issues: d === upTo && broken ? [{ severity: 'broken', label: 'Triple Whale has no data for these days' }] : [] } });
  const el = days.length, dim = 30;
  if (mtdSales != null) days.forEach(x => { x.a.sales = mtdSales / el; });
  return { goals: { sales: plan, spend: planSpend }, goals_planned: true, days,
    mtd: { sales: mtdSales ?? sales * el, sales_f: plan / dim * el, spend: spend * el } };
}
const DB = { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }) }) };
function deps(over = {}) {
  const settings = {}, posts = [];
  const d = {
    settings, posts,
    getSetting: async (env, k) => settings[k] ?? null,
    putSetting: async (env, k, v) => { settings[k] = v; },
    centralDate: () => '2026-11-18', centralHour: () => 5, addDays,
    listAccounts: async () => ACCTS,
    briefData: async (env, a, upTo) => a.act_id === 'brand_quiet' ? bd(a.act_id, upTo, { none: true })
      : a.act_id === 'brand_dartee_golf' ? bd(a.act_id, upTo, { sales: 2000, spend: 1000, mtdSales: 20000 })
      : bd(a.act_id, upTo, { sales: 3000, spend: 900 }),
    storeDaily: async (env, a, from, to) => {
      const days = []; for (let d = from; d <= to; d = addDays(d, 1)) days.push({ date: d, sales: a.act_id === 'brand_dartee_golf' ? 1800 : 2900 });
      return { scope: a.act_id === 'brand_quiet' ? 'all' : 'web', days: a.act_id === 'brand_quiet' ? [] : days };
    },
    slackApi: async (env, m, body) => { posts.push([m, body]); return m === 'users.lookupByEmail' ? { ok: true, user: { id: 'U1' } } : { ok: true, ts: '1.2' }; },
    ownerEmail: 'cole@go-mobius-digital.com',
    ...over,
  };
  return d;
}
const env = { DB };

await ok('eligible: skips paused, The Golf Sock, Synergy and demo brands', () => {
  assert.deepEqual(eligible(ACCTS).map(a => a.act_id), ['brand_dartee_golf', 'brand_grunk_dolfer', 'brand_quiet']);
});

await ok('paceOf: behind, on track, ahead, no plan, and an unsynced day is not counted', () => {
  const P = (sales, planned = true) => ({ goals_planned: planned, goals: { sales: 3000 }, days: [{ f: { sales: 100 }, a: { sales } }, { f: { sales: 100 }, a: null }] });
  assert.equal(paceOf(P(50)).state, 'behind');
  assert.equal(paceOf(P(98)).state, 'on');
  assert.equal(paceOf(P(110)).state, 'ahead');
  assert.equal(paceOf(P(50, false)), null);
  assert.equal(paceOf({ goals_planned: true, goals: { sales: 3000 }, days: [{ f: { sales: 100 }, a: { sales: 100 } }, { f: { sales: 100 }, a: { sales: null } }] }).state, 'on');
  assert.equal(paceOf({ goals_planned: true, goals: { sales: 3000 }, days: [{ f: { sales: 100 }, a: { sales: null } }] }), null);
});

await ok('goalMer: goal ROAS first, then plan sales / spend', () => {
  assert.equal(goalMer({ goals_planned: true, goals: { sales: 1000, spend: 400 } }, { target_roas: 3 }), 3);
  assert.equal(goalMer({ goals_planned: true, goals: { sales: 1000, spend: 400 } }, {}), 2.5);
  assert.equal(goalMer({ goals_planned: false, goals: { sales: 1000, spend: 400 } }, {}), null);
  assert.equal(goalMer(null, {}), null);
});
await ok('goalMer: a month planned with a Store MER goal beats goal ROAS (Yak 12-14)', () => {
  assert.equal(goalMer({ goals_planned: true, goals: { sales: 25575, spend: 6820, amer: 3.75 } }, { target_roas: 2.5 }), 3.75);
  assert.equal(goalMer({ goals_planned: false, goals: { sales: 1, spend: 1, amer: 3.75 } }, { target_roas: 2.5 }), 2.5, 'an inherited month is not a plan');
  const gj = JSON.stringify({ '2026-12': { sales: 25575, spend: 6820, amer: 3.75 } });
  assert.equal(goalMer(null, { target_roas: 2.5, goals_json: gj }, '2026-12'), 3.75, 'the morning report reads goals_json');
  assert.equal(goalMer(null, { target_roas: 2.5, goals_json: gj }, '2027-01'), 2.5);
});

await ok('lookAt: missing day, broken day, bad move before good move, MER under goal', () => {
  assert.match(lookAt({ has: false }), /No numbers/);
  assert.match(lookAt({ has: true, issues: [{ severity: 'broken', label: 'Triple Whale has no data for these days' }] }), /no data/);
  const moves = { flags: [{ label: 'Ad spend', change: 0.6, z: 3, good: null }, { label: 'Revenue', change: -0.4, z: -1.8, good: false, why: 'orders 40% down' }] };
  assert.equal(lookAt({ has: true, moves }), 'Revenue 40% down on a normal day (orders 40% down).');
  assert.match(lookAt({ has: true, moves: { flags: [] }, mer: 1.5, gMer: 2.5 }), /under the 2\.50x goal/);
  assert.equal(lookAt({ has: true, moves: { flags: [] }, mer: 2.4, gMer: 2.5 }), null);
});

await ok('brandLine: plain words, no em dash, online vs store', () => {
  const l = brandLine({ name: 'Grunk', has: true, scope: 'web', sales: 2900, spend: 900, mer: 3.22, gMer: 3, month: '2026-11', pace: { state: 'behind', diff: -1234 }, look: 'Revenue 40% down on a normal day.' });
  assert.equal(l, '*Grunk*: $2,900 online on $900 spend, 3.22x MER (goal 3.00x). Behind November plan by $1,234. Look: revenue 40% down on a normal day.');
  assert.ok(!/[—–]/.test(l));
  assert.match(brandLine({ name: 'X', has: true, scope: 'all', sales: 10, spend: 0, mer: null, month: '2026-11', pace: null }), /\$10 store on \$0 spend, no MER \(no spend\)\. No plan for November\./);
});

await ok('build: lines for live brands, behind first, agency total, Home link', async () => {
  const b = await buildColeMorning(env, deps(), '2026-11-18');
  assert.deepEqual(b.rows.map(r => r.name), ['Dartee Golf', 'Grunk Dolfer']);   // Quiet Brand: nothing in 7 days, no plan
  const t = b.message.text;
  assert.match(t, /^Yesterday, Tue, Nov 17: \$4,700 online sales on \$1,900 ad spend, 2\.47x MER across 2 brands\. 1 of 2 behind plan\./);
  assert.ok(t.indexOf('*Dartee Golf*') < t.indexOf('*Grunk Dolfer*'), 'behind first');
  assert.match(t, /\*Dartee Golf\*: \$1,800 online on \$1,000 spend, 1\.80x MER \(goal 2\.50x\)\. Behind November plan by \$/);
  assert.match(t, /Open Home>$/);
  assert.match(t, /profit\/v6\//);
  assert.ok(!/Last week/.test(t), 'not a Monday');
  assert.ok(!/[—–]/.test(t));
});

await ok('Monday: adds last week, across a month boundary', async () => {
  const seen = [];
  const d = deps({ briefData: async (env, a, upTo) => { seen.push(upTo); return bd(a.act_id, upTo, { sales: 1000, spend: 500 }); } });
  const b = await buildColeMorning(env, d, '2026-12-07');   // Monday: last week Nov 30 to Dec 6
  assert.ok(seen.includes('2026-11-30'), 'read November too');
  assert.match(b.message.text, /\nLast week, Nov 30 to Dec 6: \$/);
  assert.match(b.message.text, /Last week 5\.80x\./);   // 2900 a day online / 500 a day spend
});

await ok('tick: 5am gate, sends once, quiet switch, waits for missing data until 7am', async () => {
  let d = deps({ centralHour: () => 4 });
  assert.match((await coleMorningTick(env, d)).skipped, /before 5am/);
  d = deps();
  const r = await coleMorningTick(env, d);
  assert.equal(r.status, 'sent');
  assert.equal(d.posts.filter(p => p[0] === 'chat.postMessage').length, 1);
  assert.equal(d.posts.find(p => p[0] === 'chat.postMessage')[1].channel, 'U1');
  assert.equal((await coleMorningTick(env, d)).skipped, 'sent today');
  const q = deps(); q.settings['jobOn:coleMorningDm'] = 'off';
  assert.equal((await coleMorningTick(env, q)).skipped, 'quiet');
  /* Yesterday missing on one brand: wait at 7, send at 9. */
  const miss = { briefData: async (env, a, upTo) => { const x = bd(a.act_id, upTo); x.days = x.days.filter(z => z.date !== upTo); return x; },
    storeDaily: async () => ({ scope: 'all', days: [] }) };
  const w = deps(miss);
  assert.ok((await coleMorningTick(env, w)).waiting);
  assert.equal(w.posts.length, 0);
  const w9 = deps({ ...miss, centralHour: () => 7 });
  assert.equal((await coleMorningTick(env, w9)).status, 'sent');
  assert.match(w9.posts.find(p => p[0] === 'chat.postMessage')[1].text, /no numbers for yesterday yet/);
});

await ok('tick: a yesterday synced before the brand midnight waits until 7am', async () => {
  const lateEnv = { DB: { prepare: sql => ({ bind: () => ({ all: async () => ({ results: /synced_at/.test(sql) ? [{ act_id: 'brand_dartee_golf', synced_at: '2026-11-17 22:00:00' }] : [] }) }) }) } };
  const localDate = (tz, t) => t.toISOString().slice(0, 10);
  const w = deps({ localDate });
  const r = await coleMorningTick(lateEnv, w);
  assert.deepEqual(r.waiting, ['Dartee Golf']);
  assert.equal(w.posts.length, 0);
  const w7 = deps({ localDate, centralHour: () => 7 });
  assert.equal((await coleMorningTick(lateEnv, w7)).status, 'sent');
  const fresh = { DB: { prepare: sql => ({ bind: () => ({ all: async () => ({ results: /synced_at/.test(sql) ? [{ act_id: 'brand_dartee_golf', synced_at: '2026-11-18 09:00:00' }] : [] }) }) }) } };
  assert.equal((await coleMorningTick(fresh, deps({ localDate }))).status, 'sent');
});

await ok('tick: out of budget mid build defers, never a partial DM', async () => {
  let calls = 0;
  const d = deps({ canAfford: () => (calls++ < 2) });   // the tick's own check, then one brand
  const r = await coleMorningTick(env, d);
  assert.equal(r.deferred, 'budget');
  assert.equal(d.posts.length, 0);
  assert.equal(d.settings.coleMorningDone, undefined);
});

await ok('tick: a failed send retries, 3 tries a day', async () => {
  const d = deps({ slackApi: async (env, m) => m === 'users.lookupByEmail' ? { ok: true, user: { id: 'U1' } } : { ok: false, error: 'channel_not_found' } });
  for (let i = 0; i < 3; i++) assert.equal((await coleMorningTick(env, d)).status, 'failed');
  assert.equal((await coleMorningTick(env, d)).skipped, 'gave up today');
});

await ok('routes: owner only; preview sends nothing; send DMs the owner', async () => {
  const json = (o, s = 200) => ({ s, o });
  const d = deps();
  assert.equal((await handleColeMorning({ method: 'GET' }, env, '/api/cole-morning', false, d, json)).s, 403);
  const g = await handleColeMorning({ method: 'GET' }, env, '/api/cole-morning', true, d, json);
  assert.equal(g.s, 200); assert.match(g.o.text, /^Yesterday/); assert.equal(g.o.on, true);
  assert.equal(d.posts.length, 0);
  const s = await handleColeMorning({ method: 'POST' }, env, '/api/cole-morning/send', true, d, json);
  assert.equal(s.o.ok, true);
  assert.equal(d.settings.coleMorningDone, undefined, 'a test send does not count as the day');
  assert.equal(await handleColeMorning({ method: 'GET' }, env, '/api/other', true, d, json), null);
});

await ok('messageOf: no plan anywhere says so', () => {
  const m = messageOf([{ name: 'A', has: true, scope: 'web', sales: 100, spend: 50, mer: 2, month: '2026-11', pace: null }], { y: '2026-11-17' });
  assert.match(m.text, /No brand has a plan for the month\./);
  assert.ok(m.blocks.every(b => b.type));
});

console.log(process.exitCode ? 'test-colemorning: FAILED' : `test-colemorning: ${n} checks passed`);
