// node tests/plan-audit.mjs (from profit/v6). The 12-06 audit fixes on Plan: Klaviyo sends placed in the store's
// time zone and never "Sent" in the future, Past sales = only sales that ran (overlaps named), a goal copied from a past
// month's sales is not a plan, one ad spend on Profit, Suggestions off in Data only, weeks start on Sunday, the
// Delivery label, and the one line that explains where the month lands.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { klaviyoSends, ranSales, planIsReal, boxGoal, oneSpend, planSuggestions, leadDays, WEEKDAYS, deliveryLabel, landingHow } from '../pages/plan/model.js';

await ok('klaviyoSends: a send at 11pm Central on the 4th is the 4th (not the UTC 5th), named by its subject; a future send is Scheduled', async () => {
  const camps = { campaigns: [
    { id: 'a', name: 'BF 1', subject: 'Black Friday starts now', channel: 'email', send_time: '2026-12-05T05:00:00Z' },
    { id: 'b', name: 'Later', subject: 'Coming soon', channel: 'email', send_time: '2026-12-20T15:00:00Z' },
  ], upcoming: [{ id: 'c', name: 'Draft one', subject: 'Draft subject', status: 'Draft', channel: 'email', send_at: '2026-12-22T15:00:00Z' }] };
  const s = klaviyoSends(camps, { tz: 'America/Chicago', win: { from: '2026-12-01', to: '2026-12-31' }, today: '2026-12-06' });
  const a = s.find(x => x.id === 'a'), b = s.find(x => x.id === 'b'), c = s.find(x => x.id === 'c');
  assert.equal(a.date, '2026-12-04', 'placed in the store time zone');
  assert.equal(a.name, 'Black Friday starts now', 'named by subject');
  assert.equal(a.status, 'Sent');
  assert.equal(b.status, 'Scheduled', 'a future send is never Sent');
  assert.equal(b.planned, true);
  assert.equal(c.status, 'Draft');
});

await ok('klaviyoSends: Klaviyo down keeps the calendar\'s own planned sends', async () => {
  const s = klaviyoSends({ error: 'Klaviyo did not answer' }, { planned: [{ name: 'Plan', date: '2026-12-09' }], today: '2026-12-06' });
  assert.equal(s.length, 1);
  assert.equal(s[0].status, 'Planned');
});

await ok('ranSales: only confirmed past sales; Plan B (penciled) is left out; overlapping sales name each other', async () => {
  const items = [
    { name: 'Early Black Friday', kind: 'sale', start: '2026-11-01', end: '2026-11-20', status: 'conf' },
    { name: 'Black Friday', kind: 'sale', start: '2026-11-20', end: '2026-11-30', status: 'conf' },
    { name: 'Plan B (only if BF misses)', kind: 'sale', start: '2026-11-28', end: '2026-11-30', status: 'pen' },
    { name: 'Holiday', kind: 'sale', start: '2026-12-10', end: '2026-12-20', status: 'conf' },
  ];
  const r = ranSales(items, '2026-12-06');
  assert.deepEqual(r.map(x => x.name), ['Black Friday', 'Early Black Friday']);
  assert.deepEqual(r[0].overlaps, ['Early Black Friday']);
});

await ok('planIsReal: real only when someone set it (a saved plan or a stamp for this month); a copy of a past month is named; unknown is no plan', async () => {
  /* live Bonk, November 2026 (review of PR #544): goal $49,556 / $19,785, no plan row, no stamp; September sold $49,712.69 on $19,785.48 */
  const bonk = { month: '2026-11', plan: null, goals: { sales: 49556, spend: 19785 }, history: [{ month: '2026-09', sales: 49712.69, spend: 19785.48 }, { month: '2026-10', sales: 61000, spend: 22000 }] };
  const b = planIsReal({ sales: 49556, spend: 19785 }, bonk);
  assert.equal(b.real, false, 'the Bonk November goal is not a plan');
  assert.equal(b.copiedFrom, '2026-09', 'named by the spend match even though sales are 0.3% off');
  const ans = { month: '2026-11', plan: null, history: [{ month: '2026-09', sales: 50253.81 }, { month: '2026-10', sales: 61000 }] };
  assert.equal(planIsReal({ sales: 50254 }, ans).copiedFrom, '2026-09', 'sales equal to a past month');
  const unknown = planIsReal({ sales: 55000 }, ans);
  assert.equal(unknown.real, false, 'no plan row, no stamp, no match: unknown reads as no plan');
  assert.equal(unknown.copiedFrom, null);
  assert.equal(planIsReal({ sales: 50254 }, { ...ans, plan: { month: '2026-11' } }).real, true, 'a saved plan row is real');
  assert.equal(planIsReal({ sales: 49556, spend: 19785 }, { ...bonk, goals: { sales: 49556, set: { month: '2026-11', via: 'plan' } } }).real, true, 'a stamp for this month is real, even when it matches a past month');
  assert.equal(planIsReal({ sales: 55000 }, { ...ans, goals: { sales: 55000, set: { month: '2026-10', via: 'goals' } } }).real, false, 'a stamp from another month is not this month plan');
  assert.equal(planIsReal({ sales: 0 }, { ...ans, plan: { month: '2026-11' } }).real, false, 'no sales goal is no plan');
});

await ok('boxGoal: the goal box agrees with Pace: a goal nobody set for the month shows unset, a stamped one shows', async () => {
  const hist = [{ month: '2026-09', sales: 49712.69, spend: 19785.48 }];
  const copy = boxGoal({ month: '2026-11', planned: true, plan: null, goals: { sales: 49556, spend: 19785 }, history: hist });
  assert.equal(copy.planned, false); assert.equal(copy.goal, null); assert.equal(copy.copiedFrom, '2026-09');
  const unknown = boxGoal({ month: '2026-12', planned: true, plan: null, goals: { sales: 70000, spend: 20000 }, history: hist });
  assert.equal(unknown.planned, false, 'not a copy of anything, but nobody set it: unset all the same');
  assert.equal(unknown.copiedFrom, null);
  const set = boxGoal({ month: '2026-12', planned: true, plan: null, goals: { sales: 70000, spend: 20000, set: { month: '2026-12' } }, history: hist });
  assert.equal(set.planned, true); assert.equal(set.goal.sales, 70000); assert.equal(set.goal.mer, 3.5);
  assert.equal(boxGoal({ month: '2026-12', planned: false, goals: null }).planned, false, 'no goal stays no goal');
});

await ok('oneSpend: the Ad spend metric replaces the blended spend, profit after ads is worked again from it', async () => {
  const data = { totals: { sales: 1000, spend: 300, gross_profit: 600, cm: 300 }, rows: [{ date: '2026-12-01', spend: 150, gross_profit: 300, cm: 150 }, { date: '2026-12-02', spend: 150, gross_profit: 300, cm: 150 }] };
  const out = oneSpend(data, { value: 280, series: [{ date: '2026-12-01', value: 140 }, { date: '2026-12-02', value: 140 }] });
  assert.equal(out.totals.spend, 280);
  assert.equal(out.totals.store_spend, 300);
  assert.equal(out.totals.cm, 320);
  assert.equal(out.rows[0].cm, 160);
  assert.equal(data.totals.spend, 300, 'the input is not changed');
  const part = oneSpend(data, { value: 280, series: [{ date: '2026-12-01', value: 140 }] });
  assert.equal(part.rows[1].spend, 150, 'days stay as they were when the metric misses one');
  assert.equal(oneSpend(data, { value: null }), data);
});

await ok('planSuggestions: none in Data only; rule lines in Rules', async () => {
  const d = { month: '2026-12', current: true, pace: { state: 'no_goal', tiles: [] } };
  assert.deepEqual(planSuggestions('pace', d, { mode: 'data' }), []);
  const r = planSuggestions('pace', d, { mode: 'rules' });
  assert.equal(r.length, 1);
  assert.ok(r[0].rule);
  assert.equal(planSuggestions('calendar', { upcoming: [] }, { mode: 'rules' }).length, 2);
  assert.deepEqual(planSuggestions('calendar', { upcoming: [] }, { mode: 'data' }), []);
});

await ok('weeks start on Sunday: Dec 1 2026 (a Tuesday) has two blank cells', async () => {
  assert.equal(WEEKDAYS[0], 'Sun');
  assert.equal(leadDays('2026-12-01'), 2);
  assert.equal(leadDays('2026-11-01'), 0);
});

await ok('deliveryLabel: delivery cost equal to shipping charged is labeled assumed', async () => {
  assert.equal(deliveryLabel({ ship_cost: 1234.5, ship_rev: 1234.5 }), 'Delivery (assumed = shipping charged)');
  assert.equal(deliveryLabel({ ship_cost: 900, ship_rev: 1234.5 }), 'Delivery');
  assert.equal(deliveryLabel(null), 'Delivery');
});

await ok('landingHow: one line that adds up (so far plus a day times the days left)', async () => {
  const P = { left: 10, projection: { value: 30000, kind: 'about' }, tiles: [{ value: 20000 }] };
  const t = landingHow(P, { basis: { days: 28 } }, v => '$' + Math.round(v).toLocaleString('en-US'));
  assert.match(t, /^About \$30,000: \$20,000 so far plus about \$1,000 a day for the 10 days left/);
  assert.ok(!t.includes(String.fromCharCode(0x2014)), 'no em dash');
  assert.equal(landingHow({ ...P, left: 0 }, null, String), null);
});

done('plan-audit.mjs');
