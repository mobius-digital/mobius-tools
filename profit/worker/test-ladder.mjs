/* The War Room ladder on the old profit worker (backend one truth item 4).
 *   node test-ladder.mjs      (from profit/worker)
 * standCall (the check-in) and callOf (the war page's call) answer with the one ladder (engine numbers/ladder.js):
 * raise 25% at 2.5x, 50% at 3.0x, 100% at 3.5x store MER, the Nov 24 guards kept, a saved ladder per brand. The
 * standing route returns the ladder on each row. A real SQLite (node:sqlite) stands in for D1 with the worker's own
 * schema. Numbers are made up; the brand id is read from the code's own list, never typed here. */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { standCall, callOf, handleSeason, STAND_BRANDS } from './src/season.js';
import { ladderCall, ladderFor } from '../../engine/worker/src/numbers/ladder.js';

let passed = 0, failed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log('ok   ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n     ')); }
}

await check('standCall is ladderCall over a grid of store returns, windows and goals', () => {
  for (const kpi of [2.5, 3.0]) for (const mer of [1.2, 1.9, 2.2, 2.49, 2.5, 2.8, 3.0, 3.3, 3.5, 5]) for (const l6 of [null, 1.0, 2.6, 4]) for (const spend of [90, 2000]) {
    const soFar = { mer, spend, new_mer: null }, last6 = { mer: l6, spend: l6 == null ? 0 : 300 };
    const a = standCall({ soFar, last6, kpi, hold: kpi * 0.8 });
    const b = ladderCall({ mer, spend, mer6: l6, spend6: last6.spend, ladder: ladderFor(null), goal: kpi, hold: kpi * 0.8 });
    assert.deepEqual([a.call, a.pct, a.needs_confirm, a.why], [b.call, b.pct, b.needs_confirm, b.why], JSON.stringify({ kpi, mer, l6, spend }));
  }
});

await check('standCall: the new rungs and the 100% confirm', () => {
  const s = mer => standCall({ soFar: { mer, spend: 1000 }, last6: { mer: null, spend: 0 }, kpi: 2.5, hold: 2.0 });
  assert.deepEqual([s(2.49).call, s(2.5).pct, s(3.0).pct, s(3.5).pct, s(3.5).needs_confirm], ['hold', 0.25, 0.5, 1, true]);
  assert.equal(s(3.5).call, 'double');
  assert.equal(s(1.5).call, 'cut');
  const saved = ladderFor({ target: 2.5, s50: 3.2, s100: 4 });
  assert.equal(standCall({ soFar: { mer: 3.6, spend: 1000 }, kpi: 2.5, hold: 2, ladder: saved }).pct, 0.5, 'a saved ladder moves the rungs');
  const nc = standCall({ soFar: { mer: 2.6, spend: 1000, new_mer: 1.2 }, kpi: 2.5, hold: 2, beNew: 1.5 });
  assert.match(nc.why, /New customers 1\.20x \(break-even 1\.50x\)/, 'the new-customer line is shown, never decides');
  assert.equal(nc.pct, 0.25);
});

await check('callOf uses the same rungs: default, saved, a raise only at or over the goal', () => {
  const c = (g, mer, acct = { target_roas: 2.5 }) => callOf(g, { mer, spend: 800 }, acct);
  assert.deepEqual([c({}, 2.6).pct, c({}, 3.0).pct, c({}, 3.5).pct], [0.25, 0.5, 1]);
  assert.equal(c({}, 3.5).needs_confirm, true);
  assert.equal(c({ hold: 2.4 }, 2.7, { target_roas: 3 }).call, 'hold', 'a 3.0 goal holds under 3.0');
  /* a 3.0 goal moves the ladder up from the goal (3.0, 3.6, 4.2): 25% is still the first step */
  assert.equal(c({}, 3.0, { target_roas: 3 }).pct, 0.25);
  assert.equal(c({}, 3.6, { target_roas: 3 }).pct, 0.5);
  const g = { be: 1.6, hold: 2.4, target: 3, s50: 3.3, s100: 3.8 };
  assert.deepEqual([c(g, 3.1).pct, c(g, 3.4).pct, c(g, 3.9).pct], [0.25, 0.5, 1]);
  assert.equal(c(g, 2.5).call, 'hold');
  assert.deepEqual([c(g, 3.9).ladder.s50, c(g, 3.9).ladder.s100, c({}, 3.9).ladder.s100], [3.3, 3.8, 3.5]);
  assert.equal(c({}, 2.6).ladder.source, 'default');
});

await check('callOf judges on the goal it is given and reads the last 6 hours like the check-in', () => {
  /* the resolver's goal (the War Room list, 2.6) wins over the saved target (2.5): 2.55x holds, as the record does */
  const g = { target: 2.5, hold: 2.0 };
  assert.equal(callOf(g, { mer: 2.55, spend: 800 }, { target_roas: 2.5 }, { goal: 2.6 }).call, 'hold');
  assert.equal(standCall({ soFar: { mer: 2.55, spend: 800 }, kpi: 2.6, hold: 2.0 }).call, 'hold');
  /* the lower window picks the rung on both */
  const six = { mer: 2.6, spend: 400 };
  assert.equal(callOf(g, { mer: 3.6, spend: 800 }, {}, { goal: 2.5, last6: six }).pct, 0.25);
  assert.equal(standCall({ soFar: { mer: 3.6, spend: 800 }, last6: six, kpi: 2.5, hold: 2.0 }).pct, 0.25);
  /* the last 6 hours under break-even hold a raise on both */
  const low = { mer: 1.5, spend: 400 };
  assert.equal(callOf(g, { mer: 3.6, spend: 800 }, {}, { goal: 2.5, last6: low }).call, 'hold');
  assert.equal(standCall({ soFar: { mer: 3.6, spend: 800 }, last6: low, kpi: 2.5, hold: 2.0 }).call, 'hold');
});

/* The standing route: one brand from the code's own list (a run brand, not a watched one), a made-up live day. */
const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
/* SQLite numbers a bare ? one past the highest so far; D1 does the same, so the bare ones get numbers first. */
const numbered = sql => { let max = 0; return sql.replace(/\?(\d*)/g, (_, n) => { const k = n ? +n : max + 1; max = Math.max(max, k); return '?' + k; }); };
const named = sql => numbered(sql).replace(/\?(\d+)/g, (_, n) => ':p' + n);
const used = (sql, a) => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : v]).filter(([k]) => new RegExp(`:${k}\\b`).test(named(sql))));
const env = { DB: { prepare(sql) { let args = []; const st = () => db.prepare(named(sql));
  return { bind(...a) { args = a; return this; }, async first() { return st().get(used(sql, args)) || null; }, async all() { return { results: st().all(used(sql, args)) }; }, async run() { return st().run(used(sql, args)); } }; } } };
const ACT = Object.keys(STAND_BRANDS).find(k => !STAND_BRANDS[k].watch && !STAND_BRANDS[k].client_approve);
const acct = { act_id: ACT, name: 'North Kites', currency: 'USD', tz: 'America/Chicago', target_roas: 2.5 };
const hours = Array.from({ length: 24 }, (_, i) => ({ hour: i, sales: i < 14 ? 3600 : 0, spend: i < 14 ? 1000 : 0 }));
const live = async () => ({ hours, as_of: null, row: {} });
const series = async () => ({ rows: [] });

await check('the standing route returns the ladder on each row and the call made with it', async () => {
  const run = async () => {
    const res = await handleSeason({ path: '/api/season/standing', request: new Request('https://x.example.com/api/season/standing'), env, accountsFor: async () => [acct], email: 'team@example.com', series, live });
    return res.json();
  };
  let j = await run();
  const r = j.brands.find(b => b.act_id === ACT);
  assert.ok(r, 'the brand is on the board');
  assert.deepEqual(r.ladder.raise.map(x => x.at), [2.5, 3.0, 3.5]);
  assert.equal(r.ladder.source, 'default');
  assert.ok(r.suggest && ['double', 'scale', 'raise', 'hold', 'cut'].includes(r.suggest.call), JSON.stringify(r.suggest));
  db.prepare(`INSERT INTO p_season_answer (act_id, season, key, value) VALUES (?, '2026', 'goals', ?)`).run(ACT, JSON.stringify({ target: '2.5', r25: '2.5', s50: '3.4', s100: '4.2', be: '1.8' }));
  j = await run();
  const r2 = j.brands.find(b => b.act_id === ACT);
  assert.deepEqual(r2.ladder.raise.map(x => x.at), [2.5, 3.4, 4.2], JSON.stringify(r2.ladder));
  assert.equal(r2.ladder.source, 'saved');
});

const DASH = new RegExp(`[${String.fromCharCode(8211, 8212)}]`);
await check('no em or en dashes in the ladder file or this test', () => {
  for (const f of ['../../engine/worker/src/numbers/ladder.js', './test-ladder.mjs']) {
    assert.ok(!DASH.test(fs.readFileSync(new URL(f, import.meta.url), 'utf8')), f);
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
