/* The privacy line on the old workers (backend one truth item 7).
 *   node test-privacy.mjs      (from account-health/worker)
 * Brand data is shared with everyone on the brand; the agency's own business is agency only (engine
 * platform/privacy.js). guardBrands (brandguard.js, the same file in both workers) is driven as a client, a
 * teammate with every brand, a teammate limited to one brand and the owner over a handler that answers with canary
 * values in each private class. Checks: the owner gets everything; a teammate loses team pay and the agency's fees
 * and margin but keeps internal notes and creator rates; a client loses all four; brand data (product margin, cost
 * rules, open rate) survives for everyone; the AI tool door holds a teammate's question to the same line.
 * A real SQLite (node:sqlite) with the workers' own schema. Made-up people and brands. */
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { guardBrands } from './src/brandguard.js';
import { guardBrands as pwGuard } from '../../profit/worker/src/brandguard.js';
import { redactText, askAudience } from '../../engine/worker/src/platform/privacy.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
let passed = 0, failed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log('ok   ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n     ')); }
}

const db = new DatabaseSync(':memory:');
const bindSql = sql => { let hi = 0; return sql.replace(/\?(\d*)/g, (_, n) => { if (n) { hi = Math.max(hi, +n); return ':p' + n; } hi++; return ':p' + hi; }); };
const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : v]).filter(([k]) => used.has(k))); };
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql));
  return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { return st().run(vals(args, sql)); } }; };
const load = f => { for (const s of fs.readFileSync(f, 'utf8').replace(/--[^\n]*/g, '').split(/;\s*(?:\n|$)/)) { try { if (s.trim()) db.exec(s); } catch { /* re-applied */ } } };
load(path.join(root, 'profit', 'worker', 'schema.sql'));
load(path.join(root, 'profit', 'worker', 'migrations', 'brand-001.sql'));
load(path.join(here, 'schema.sql'));
db.exec(`INSERT INTO brands (id, slug, name, status, currency, tz, source) VALUES
  ('brand_north_kites', 'north-kites', 'North Kites', 'active', 'USD', 'America/Chicago', 'locus'),
  ('brand_river_tea', 'river-tea', 'River Tea', 'active', 'USD', 'America/Chicago', 'locus')`);
const setSetting = (k, v) => db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(k, JSON.stringify(v));
setSetting('clientUsers', { 'client@northkites.example.com': { brands: ['brand_north_kites'], name: 'Client Person' } });
setSetting('userBrands', { 'limited@go-mobius-digital.com': ['brand_north_kites'] });
const env = { DB: { prepare: stmt }, OWNER_EMAIL: 'owner@go-mobius-digital.com' };

/* One canary per private class, beside the brand data a client must keep. */
const C = { pay: 'CANARY_PAY_8812', fee: 'CANARY_FEE_4471', note: 'CANARY_NOTE_3390', rate: 'CANARY_RATE_7710' };
const answer = () => ({
  act_id: 'brand_north_kites', name: 'North Kites',
  war: { goals: [{ metric: 'mer', target: 2.5 }], notes: C.note },
  brand: { margin_pct: 0.62, cost_rules: [{ name: 'Shipping', pct: 0.08 }], open_rate: 0.41 },
  client: { retainer: C.fee, billing_day: C.fee, team_cost: C.pay, per_hour: C.pay },
  creators: [{ handle: 'kite_flyer', payouts_owed: C.rate, creator_rate: C.rate, videos: 4 }],
  tasks: [{ title: 'Brief', internal_notes: C.note, team_notes: C.note }],
});
const handle = async () => new Response(JSON.stringify(answer()), { headers: { 'Content-Type': 'application/json' } });
const ask = async (guard, email, route = '/api/season/war') => {
  const req = new Request(`https://ah.example.com${route}?act=brand_north_kites`, { headers: { Authorization: 'Bearer t' } });
  const res = await guard(req, env, async () => email, handle, {});
  return { status: res.status, text: await res.text() };
};
const has = (r, k) => r.text.includes(C[k]);

for (const [label, guard] of [['account-health', guardBrands], ['profit', pwGuard]]) {
  await check(`${label}: the owner gets every class`, async () => {
    const r = await ask(guard, 'owner@go-mobius-digital.com');
    for (const k of ['pay', 'fee', 'note', 'rate']) assert.ok(has(r, k), k);
  });
  await check(`${label}: a teammate loses pay and fees, keeps notes and creator rates`, async () => {
    for (const who of ['team@go-mobius-digital.com', 'limited@go-mobius-digital.com']) {
      const r = await ask(guard, who);
      assert.equal(r.status, 200);
      assert.ok(!has(r, 'pay') && !has(r, 'fee'), who);
      assert.ok(has(r, 'note') && has(r, 'rate'), who);
    }
  });
  await check(`${label}: a client loses all four classes`, async () => {
    const r = await ask(guard, 'client@northkites.example.com');
    assert.equal(r.status, 200, r.text);
    for (const k of ['pay', 'fee', 'note', 'rate']) assert.ok(!has(r, k), k);
  });
  await check(`${label}: brand data survives for a client`, async () => {
    const j = JSON.parse((await ask(guard, 'client@northkites.example.com')).text);
    assert.equal(j.brand.margin_pct, 0.62);
    assert.equal(j.brand.cost_rules[0].pct, 0.08);
    assert.equal(j.brand.open_rate, 0.41);
    assert.equal(j.creators[0].videos, 4);
    assert.deepEqual(j.war.goals, [{ metric: 'mer', target: 2.5 }]);
  });
  await check(`${label}: no session email (the admin token) is the owner's`, async () => {
    const r = await ask(guard, null);
    for (const k of ['pay', 'fee']) assert.ok(has(r, k), k);
  });
}

await check('the two brandguard.js files are identical', () => {
  assert.equal(fs.readFileSync(path.join(here, 'src', 'brandguard.js'), 'utf8'), fs.readFileSync(path.join(root, 'profit', 'worker', 'src', 'brandguard.js'), 'utf8'));
});

await check('the AI tool door: a teammate\'s and a client\'s question are held to the line', () => {
  const text = JSON.stringify(answer());
  const owner = 'owner@go-mobius-digital.com';
  assert.equal(askAudience({ who: owner }, owner), 'owner');
  assert.equal(askAudience({ who: 'admin' }, owner), 'owner');
  assert.equal(askAudience({ who: 'team@go-mobius-digital.com' }, owner), 'team');
  assert.equal(askAudience({ client: { email: 'c@example.com' }, who: 'c@example.com' }, owner), 'client');
  const t = redactText(text, 'team'), c = redactText(text, 'client');
  assert.ok(!t.includes(C.fee) && !t.includes(C.pay) && t.includes(C.note));
  const cj = JSON.parse(c);
  assert.ok(!('internal_notes' in cj.tasks[0]) && !('team_notes' in cj.tasks[0]) && !c.includes(C.rate) && !c.includes(C.fee));
  assert.equal(redactText(text, 'owner'), text);
  assert.equal(redactText('plain words with retainer in them', 'client'), 'plain words with retainer in them');
});

await check('no em or en dashes in this test', () => {
  assert.ok(!new RegExp(`[${String.fromCharCode(8211, 8212)}]`).test(fs.readFileSync(path.join(here, 'test-privacy.mjs'), 'utf8')));
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
