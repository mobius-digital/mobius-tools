/* The War Room ladder on the Meta side (backend one truth item 4).
 *   node test-standing-ladder.mjs        (from account-health/worker)
 * 1. budgetFor at the 100% rung doubles the budget and is capped by the Meta daily limit.
 * 2. POST /api/standing/approve refuses a step over 50% unless the body carries big: true (the page's "I mean this
 *    jump" tick); 50% or less needs nothing. A Slack Approve cannot send it and is told so.
 * 3. The check-in reads "Raise 100%" for the new call and prints the rows' own KPI.
 * Sample brands and numbers are made up; nothing reaches Meta or Slack (the write stops at a fake fetch). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
export async function load(url, ctx, next) {
  if (url.endsWith('.wasm')) return { format: 'module', shortCircuit: true,
    source: 'import fs from "node:fs"; export default new WebAssembly.Module(fs.readFileSync(new URL(' + JSON.stringify(url) + ')));' };
  return next(url, ctx);
}`));
const S = await import('./src/standing.js');
const DM = await import('./src/standingdm.js');
const IMG = await import('./src/standingimg.js');

let passed = 0, failed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log('ok   ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n     ')); }
}

await check('budgetFor: the 100% rung doubles, the Meta limit caps it', () => {
  assert.deepEqual(S.budgetFor({ pct: 1 }, 500, null, 500), { to: 1000 });
  assert.deepEqual(S.budgetFor({ pct: 1 }, 500, 5000, 1500), { to: 1000 });
  const c = S.budgetFor({ pct: 1 }, 500, 1200, 900);   // room = 1200 - (900 - 500) = 800
  assert.equal(c.to, 800);
  assert.match(c.note, /Capped at \$800/);
  assert.equal(S.budgetFor({ pct: 1 }, 500, 900, 900).to, null, 'no room at all');
});

function world() {
  const settings = new Map(), fetched = [];
  const DB = { prepare() { const st = { bind() { return st; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return {}; } }; return st; } };
  const xfetch = async url => { fetched.push(String(url)); throw new Error('no network in tests'); };
  const deps = { xfetch, listAccounts: async () => [], getSetting: async (e, k) => settings.has(k) ? settings.get(k) : null, putSetting: async (e, k, v) => { settings.set(k, v); },
    isAdmin: async () => true, sessionEmail: async () => 'owner@example.com', brandsFor: async () => null, mintSession: async () => ({ token: 't' }),
    slackApi: async () => ({ ok: true }) };
  return { env: { DB, OWNER_EMAIL: 'owner@example.com' }, deps, settings, fetched };
}
const SLOT = '2026-11-27T12';
function seed(w, to) {
  const rec = { slot: SLOT, at: new Date().toISOString(), label: '12pm CT', brands: [{ act_id: 'brand_north_kites', name: 'North Kites', checked_at: new Date().toISOString(),
    meta: { camp: { id: '1200', name: 'Sale campaign', daily: 500 } }, suggest: { call: 'double', pct: 1, to, why: 'Store return 3.60x so far.' } }], approved: {} };
  w.settings.set(`standing:${SLOT}`, JSON.stringify(rec));
}
const approve = async (w, body) => {
  const url = new URL('https://ah.example.com/api/standing/approve');
  const req = new Request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: SLOT, act: 'brand_north_kites', ...body }) });
  const res = await S.handleStanding(req, w.env, url, url.pathname, (j, s = 200) => Response.json(j, { status: s }), w.deps);
  return { status: res.status, j: await res.json() };
};

await check('approve: over 50% is refused without big, nothing is sent to Meta', async () => {
  const w = world(); seed(w, 1000);
  const r = await approve(w, {});
  assert.equal(r.status, 409);
  assert.equal(r.j.error, 'Over 50%: confirm it on the War Room page.');
  assert.equal(r.j.needs_confirm, true);
  assert.equal(w.fetched.length, 0);
  const big = await approve(w, { big: 'yes' });
  assert.equal(big.j.error, 'Over 50%: confirm it on the War Room page.', 'only a real true counts');
});

await check('approve: with big: true it goes on to the Meta write', async () => {
  const w = world(); seed(w, 1000);
  const r = await approve(w, { big: true });
  assert.notEqual(r.j.error, 'Over 50%: confirm it on the War Room page.');
  assert.ok(!r.j.ok, 'the fake Meta did not take it');
});

await check('approve: 50% or less needs no confirm', async () => {
  const w = world(); seed(w, 750);
  const r = await approve(w, {});
  assert.notEqual(r.j.error, 'Over 50%: confirm it on the War Room page.');
});

await check('the check-in names the 100% step and prints the rows\' KPI', () => {
  const b = (act, kpi, call) => ({ act_id: act, name: act, goal: 10000, kpi, so_far: { sales: 3000, spend: 800, mer: 3.75 }, last6: { mer: 3.6 }, meta: { camp: { id: '1', name: 'C', daily: 500 } },
    suggest: { call, pct: call === 'double' ? 1 : 0, to: call === 'double' ? 1000 : null, why: '' } });
  const rec = { slot: SLOT, label: '12pm CT', brands: [b('brand_north_kites', 2.5, 'double'), b('brand_river_tea', 2.5, 'hold')], approved: {} };
  const m = S.standingMessage(rec);
  const text = JSON.stringify(m);
  assert.match(text, /Raise 100%/);
  assert.match(text, /raise 100%, \$500 to \$1,000\/day/);
  assert.match(text, /KPI 2\.50x/);
  rec.brands[1].kpi = 3;
  assert.match(JSON.stringify(S.standingMessage(rec)), /KPI set per brand/);
});

/* A 100% call through every check-in style and every picture: no crash, no "undefined", the right words, a green
   (primary) Approve, never "holding" in the client line. */
const dbl = (kpi = 2.5) => ({ act_id: 'brand_north_kites', name: 'North Kites', goal: 10000, kpi, mode: 'live', so_far: { sales: 3000, spend: 800, mer: 3.75 }, last6: { mer: 3.6, spend: 300, sales: 1080 },
  meta: { camp: { id: '1', name: 'C', daily: 500 } }, suggest: { call: 'double', pct: 1, to: 1000, why: 'Store return 3.75x so far.' } });
await check('every check-in style and picture knows the 100% call', () => {
  const rec = { slot: SLOT, label: '12pm CT', brands: [dbl(), { ...dbl(), act_id: 'brand_river_tea', name: 'River Tea', suggest: { call: 'hold', pct: 0, why: '' } }], approved: {} };
  for (const style of ['wc', 'board', 'a', 'b', 'c', 'd']) {
    const m = DM.standingCard(rec, null, style, act => `https://locus.example.com/${act ? "#" + act : ""}`, {});
    const t = JSON.stringify(m);
    assert.ok(!/undefined/.test(t), `${style}: no undefined: ${t.slice(Math.max(0, t.indexOf("undefined") - 160), t.indexOf("undefined") + 20)}`);
    assert.match(t, /Raise 100%|raise 100%/i, `${style}: names the step`);
    assert.ok(!/"style":"danger"[^}]*North Kites|North Kites[^}]*"style":"danger"/.test(t), `${style}: a raise is not a red button`);
  }
  assert.match(DM.planLine(dbl()), /raising the Black Friday budget from \$500 to \$1,000/);
  for (const svg of [IMG.boardSvg(rec), IMG.opsSvg(rec), IMG.opsBrandSvg(rec, rec.brands[0])]) {
    assert.match(svg, /RAISE 100%/);
    assert.ok(!/RAISE 25%/.test(svg), 'never the 25% label on a 100% call');
  }
});

await check('the KPI line in every style is the brands\' own, not a typed 2.50x', () => {
  const rec = { slot: SLOT, label: '12pm CT', brands: [dbl(3)], approved: {} };
  for (const style of ['wc', 'board', 'a', 'b', 'c', 'd']) {
    const t = JSON.stringify(DM.standingCard(rec, null, style, () => 'https://locus.example.com/', {}));
    assert.ok(!/2\.50x/.test(t), `${style}: no typed 2.50x`);
  }
});

await check('approve: a 50% step rounded up to the next $5 still goes through without big', async () => {
  const w = world();
  const rec = { slot: SLOT, at: new Date().toISOString(), label: '12pm CT', brands: [{ act_id: 'brand_north_kites', name: 'North Kites', checked_at: new Date().toISOString(),
    meta: { camp: { id: '1200', name: 'Sale campaign', daily: 45 } }, suggest: { call: 'scale', pct: 0.5, to: S.budgetFor({ pct: 0.5 }, 45, null, 45).to, why: '' } }], approved: {} };
  assert.equal(rec.brands[0].suggest.to, 70, 'the 50% step of $45 rounds to $70');
  w.settings.set(`standing:${SLOT}`, JSON.stringify(rec));
  const r = await approve(w, {});
  assert.notEqual(r.j.error, 'Over 50%: confirm it on the War Room page.');
});

await check('no em or en dashes in this test', () => {
  assert.ok(!new RegExp(`[${String.fromCharCode(8211, 8212)}]`).test(fs.readFileSync(new URL('./test-standing-ladder.mjs', import.meta.url), 'utf8')));
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
