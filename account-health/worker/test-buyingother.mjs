/* Buying check-in steps 6 and 7: Google calls on Triple Whale credit (src/buyingother.js) and the creator roster
 * (buyingcheckin.js creatorOf / rosterRows). Google and TikTok are never reached: their reads are handed in.
 * Invented campaigns and numbers.
 *   node --no-warnings --import ./stubwasm.mjs test-buyingother.mjs      (from account-health/worker) */
import assert from 'node:assert/strict';
import { googleCalls, buildOther } from './src/buyingother.js';
import { creatorOf, rosterRows } from './src/buyingcheckin.js';

let n = 0;
const ok = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { process.exitCode = 1; console.error('FAIL ', name, '\n  ', e.stack || e.message); } };
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const G = { measure: 'cpa', goal: 40, cpaLine: 40, minStep: 20, says: 'Goal $40 a sale on Google' };
const camp = (id, spend, budget, extra = {}) => ({ id, name: 'C' + id, status: 'ENABLED', type: 'SEARCH', spend, budget, ...extra });

await ok('Google: raise on goal with 3+ sales, cut over 1.5x the goal, thin = no call, all on Triple Whale credit', () => {
  const rows = googleCalls([camp('1', 400, 100), camp('2', 600, 150), camp('3', 50, 20), camp('4', 300, 30), camp('5', 90, 50, { status: 'PAUSED' })],
    [{ id: '1', purchases: 20, revenue: 2000 }, { id: '2', purchases: 6, revenue: 300 }, { id: '4', purchases: 0 }], G);
  const by = Object.fromEntries(rows.map(r => [r.id, r]));
  assert.equal(by['5'], undefined, 'a paused campaign is not read');
  assert.equal(by['1'].call.kind, 'raise'); assert.deepEqual(by['1'].call.write, { kind: 'budget', object: '1', amount: 120, from: 100 });
  assert.equal(by['2'].call.kind, 'cut', '$100 a sale on a $40 goal'); assert.equal(by['2'].call.write.amount, 120);
  assert.equal(by['3'].call.kind, 'none'); assert.match(by['3'].call.line, /Too little spend/);
  assert.equal(by['4'].call.kind, 'fix', 'a $30 budget is too small to cut 20%');
  assert.equal(rows[rows.length - 1].call.kind, 'none', 'calls first');
  for (const r of rows) { assert.ok(!DASH.test(r.call.line + r.call.why)); assert.ok(/on Google/.test(r.call.why)); }
});
await ok('Google: no goal = no call; a shared budget is never written', () => {
  assert.equal(googleCalls([camp('1', 400, 100)], [{ id: '1', purchases: 20 }], { says: 'No goal set' })[0].call.kind, 'none');
  const r = googleCalls([camp('1', 400, 100, { budget_shared: true })], [{ id: '1', purchases: 20, revenue: 2000 }], G)[0];
  assert.equal(r.call.write, undefined);
});
await ok('Google follows the same holds as Meta: hands off, no cuts, moved in the last day, new customer goals', () => {
  const C = [camp('1', 400, 100), camp('2', 600, 150)], K = [{ id: '1', purchases: 20, revenue: 2000 }, { id: '2', purchases: 6 }];
  assert.ok(googleCalls(C, K, { ...G, handsOff: 'yes' }).every(r => !r.call.write), 'hands off = read only');
  const nc = googleCalls(C, K, { ...G, noCuts: 'yes' });
  assert.equal(nc.find(r => r.id === '2').call.kind, 'fix'); assert.equal(nc.find(r => r.id === '1').call.kind, 'raise', 'no cuts still raises');
  const mv = googleCalls(C, K, G, { moved: new Set(['1']) });
  assert.equal(mv.find(r => r.id === '1').call.write, undefined, 'no second 20% on the same week of data');
  assert.ok(googleCalls(C, K, { ...G, measure: 'ncpa' }).every(r => !r.call.write));
});
await ok('the block: only channels the brand runs; a credit read that failed is said, not zeros', async () => {
  const addDays = (d, k) => new Date(Date.parse(d + 'T12:00:00Z') + k * 864e5).toISOString().slice(0, 10);
  const none = await buildOther({}, 'b', G, '2026-12-17', addDays, { adsReport: async () => ({ error: 'not_linked' }), adsCredit: async () => ({}), tiktokReport: async () => ({ error: 'not_connected' }) });
  assert.deepEqual(none.channels, []);
  const seen = [];
  const r = await buildOther({}, 'b', G, '2026-12-17', addDays, {
    adsReport: async (e, act, from, to) => { seen.push([from, to]); return { campaigns: [camp('1', 400, 100)] }; },
    adsCredit: async () => ({ error: 'Google did not answer' }),
    tiktokReport: async () => ({ campaigns: [{ spend: 50 }, { spend: 0 }] }) });
  assert.deepEqual(seen, [['2026-12-10', '2026-12-16']], 'the last 7 full days');
  assert.equal(r.channels[0].credit_missing, true); assert.match(r.errors[0], /credit/);
  assert.equal(r.channels[1].line, '1 campaign, $50 over 7 days. No TikTok calls yet.');
});
await ok('creators: whose set, shared pools, and fewer than 3 live videos said', () => {
  assert.equal(creatorOf('Ace | Michael Kerr'), 'Michael Kerr');
  assert.equal(creatorOf('Creator | Patrick Bottinelli'), 'Patrick Bottinelli');
  assert.equal(creatorOf('999 | Ambassadors 111326'), null);
  assert.equal(creatorOf('Black Friday | New people | Creator videos'), null);
  assert.equal(creatorOf('Holiday | Everyone'), undefined);
  const rows = rosterRows([{ adset_id: 1, name: 'Ace | Rick' }, { adset_id: 2, name: 'Creators | Shared' }], { 1: 1, 2: 9 }, { 1: 120, 2: 300 }, { 1: 2 });
  assert.equal(rows[0].who, 'Rick'); assert.equal(rows[0].need, '1 live, needs 2 more to keep the set'); assert.equal(rows[0].cpa, 60);
  assert.equal(rows[1].shared, true); assert.equal(rows[1].need, null, 'a shared pool has no 3 video rule');
});

console.log(`\nbuyingother: ${n} passed`);
