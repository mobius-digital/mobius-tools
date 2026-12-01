// node tests/metasettle.mjs (from profit/v6). Numbers audit NUM-2 and NUM-11 (2026-12-01): Meta's campaign rows for the
// last closed day land short (pulled before the day ends); the hub sends Meta's account total by day beside them.
// settleMeta reads the account total for a short day, scales the sales campaign spend, puts ROAS and CPA on the
// settled spend and says which days are still syncing; metaAsOf is the last Meta sync for a recent window only.
import assert from 'node:assert/strict';
import * as M from '../metrics.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, `${msg}: ${a} vs ${b}`);

/* Bonk, Nov 29 and 30: the ad rows say $2,896.12 for Nov 30, Meta's account total says $3,086.06 */
const row = () => ({
  act_id: 'brand_bonk_golf',
  cur: { spend: 3470.02 + 2896.12, sales_spend: 6000, lead_spend: 366.14, revenue: 12000, purchases: 200, roas: 2, cpa: 30 },
  series: [{ date: '2026-11-29', spend: 3470.02 }, { date: '2026-11-30', spend: 2896.12 }],
  meta_account: { spend: 3470.05 + 3086.06, days: { '2026-11-29': 3470.05, '2026-11-30': 3086.06 }, synced_at: '2026-12-01 18:00:00', short_days: ['2026-11-30'] },
});

ok('a short day reads the account total; the other days keep the campaign rows', () => {
  const s = M.settleMeta(row());
  close(s.cur.spend, 3470.02 + 3086.06, 'spend = campaign rows + the gap on Nov 30');
  close(s.cur.ad_rows_spend, 6366.14, 'what the campaign rows said is kept');
  assert.deepEqual(s.settling.days, ['2026-11-30']); close(s.settling.gap, 189.94, 'gap');
  assert.equal(s.series[0].spend, 3470.02, 'Nov 29 was not short: untouched');
  assert.equal(s.series[1].spend, 3086.06); assert.equal(s.series[1].ad_rows_spend, 2896.12);
});

ok('sales campaign spend rises in proportion; ROAS and CPA are on the settled sales spend', () => {
  const s = M.settleMeta(row());
  const k = (6366.14 + 189.94) / 6366.14;
  close(s.cur.sales_spend, 6000 * k, 'sales spend'); close(s.cur.lead_spend, 366.14 * k, 'lead spend');
  close(s.cur.roas, 12000 / s.cur.sales_spend, 'ROAS'); close(s.cur.cpa, s.cur.sales_spend / 200, 'CPA');
  assert.ok(s.cur.roas < 2, 'ROAS was flattered by the short day');
});

ok('today, no ad rows yet: the hub already answers with the account total, so spend is not doubled', () => {
  /* live: /api/hub/paid?platform=meta Bonk 2026-12-01 answers cur.spend 2263 (its live fallback) and series [] */
  const today = { act_id: 'brand_bonk_golf', cur: { spend: 2263, revenue: 1245, purchases: 21, roas: 0.55, cpa: 107.76 }, series: [],
    meta_account: { spend: 2263, days: { '2026-12-01': 2263 }, synced_at: '2026-12-01 20:00:00', short_days: ['2026-12-01'] } };
  const s = M.settleMeta(today);
  assert.equal(s, today, 'returned as it came');
  assert.equal(s.cur.spend, 2263); assert.equal(s.cur.roas, 0.55);
  /* the same day with part of the ad rows in: only the missing part is added */
  const part = { ...today, cur: { ...today.cur, spend: 2000 }, series: [{ date: '2026-12-01', spend: 2000 }] };
  close(M.settleMeta(part).cur.spend, 2263, 'up to the account total, not 2000 + 2263');
});

ok('nothing short, or no account total: the row is returned as it came', () => {
  const r = row(); r.meta_account.short_days = [];
  assert.equal(M.settleMeta(r), r);
  const r2 = row(); delete r2.meta_account;
  assert.equal(M.settleMeta(r2), r2);
});

ok('metaAsOf: the last Meta sync for a window that ends in the last days; an older window keeps the fetch time', () => {
  const r = row();
  const recent = { to: new Date(Date.now() - 864e5).toISOString().slice(0, 10) };
  assert.equal(M.metaAsOf(r, 123, recent), Date.parse('2026-12-01T18:00:00Z'));
  assert.equal(M.metaAsOf(r, 123, { to: '2026-10-01' }), 123, 'a final old window is not stale');
  assert.equal(M.metaAsOf({}, 123, recent), 123);
});

console.log(`\n${n} passed`);
