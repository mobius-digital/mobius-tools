/* The one spend rule (numbers/spend.js): the rows always add up to the total, the fallback day, no double count for
   the platforms the tracker's blended figure already holds, the switch, and the extra costs. Made up numbers only. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spendDay, spendWindow, spendDays, daySpend, windowOfDays, trackerParts, IN_BLENDED, SPEND_METRICS, sourceOf } from '../../src/numbers/spend.js';

const rowsSum = x => x.rows.reduce((s, r) => s + (r.spend || 0), 0);
const row = (x, id) => x.rows.find(r => r.id === id).spend;

test('a day: Meta from the sync, the rest from the tracker, other = blended minus every platform it holds', () => {
  const d = spendDay({ meta_sync: 230, meta_tracker: 200, google: 60, tiktok: 25, pinterest: 5, amazon: 10, tracker_blended: 330, extras: 12 });
  assert.equal(row(d, 'meta'), 230);
  assert.equal(row(d, 'other'), 330 - (200 + 60 + 25 + 5 + 10));
  assert.equal(row(d, 'extra'), 12);
  assert.equal(d.total, rowsSum(d));
  assert.equal(d.total, 230 + 330 - 200 + 12);
  assert.equal(d.gap, 30);       // the sync is 30 over the tracker's Meta figure
  assert.equal(d.state, 'ok');
});

test('no Meta sync: the tracker figure, marked partial, and the total is the old blended figure plus extras', () => {
  const d = spendDay({ meta_tracker: 200, google: 60, tracker_blended: 300, extras: 5 });
  assert.equal(row(d, 'meta'), 200);
  assert.equal(d.state, 'partial');
  assert.equal(d.total, 305);
  assert.equal(d.gap, 0);
});

test('no double count: a platform in IN_BLENDED is taken off "other"; other never goes under 0', () => {
  for (const id of ['google', 'tiktok', 'pinterest', 'amazon']) assert.ok(IN_BLENDED.includes(id));
  const d = spendDay({ meta_sync: 100, meta_tracker: 100, google: 60, amazon: 15, tracker_blended: 160 });
  assert.equal(row(d, 'other'), 0);
  assert.equal(d.total, 175);
  assert.equal(d.total, rowsSum(d));
});

test('the tracker has no Meta figure: the Meta row comes off blended instead, so Meta is never counted twice', () => {
  const d = spendDay({ meta_sync: 120, google: 30, tracker_blended: 150 });
  assert.equal(d.total, 150);
  assert.equal(row(d, 'other'), 0);
});

test('nothing known is null, never 0', () => {
  const d = spendDay({});
  assert.equal(d.total, null);
  assert.equal(spendWindow([]).total, null);
  assert.equal(spendWindow([]).state, 'none');
});

test('the switch: tracker gives back the old total with the same rows; anything else is the platform default', () => {
  const p = { meta_sync: 230, meta_tracker: 200, google: 60, tracker_blended: 300 };
  const t = spendDay(p, { source: 'tracker' });
  assert.equal(t.total, 300);
  assert.equal(row(t, 'meta'), 200);
  assert.equal(t.total, rowsSum(t));
  assert.equal(sourceOf('nonsense'), 'platform');
  assert.equal(sourceOf(' tracker '), 'tracker');
});

test('a window sums the days, the rows still add up, and partial days are counted', () => {
  const a = spendDay({ meta_sync: 100, meta_tracker: 90, google: 20, tracker_blended: 120 });
  const b = spendDay({ meta_tracker: 80, google: 20, tracker_blended: 110 });
  const w = spendWindow([a, b]);
  assert.equal(w.total, a.total + b.total);
  assert.equal(w.total, rowsSum(w));
  assert.equal(w.partial_days, 1);
  assert.equal(w.state, 'partial');
  assert.equal(w.days, 2);
});

test('from a tracker pivot: a day with no store sales does not count; extras are spread over the counted days', () => {
  const piv = { netSales: { '2026-02-01': 500, '2026-02-02': 600 }, blendedAds: { '2026-02-01': 100, '2026-02-02': 100, '2026-02-03': 100 },
    fb_ads_spend: { '2026-02-01': 70, '2026-02-02': 70, '2026-02-03': 70 }, ga_adCost: { '2026-02-01': 30, '2026-02-02': 30, '2026-02-03': 30 } };
  const exp = [{ id: 1, name: 'fee', kind: 'daily', amount: 4, start_date: '2026-01-01', is_ad_spend: 1 }];
  const out = spendDays({ piv, metaByDate: { '2026-02-01': 75 }, expenses: exp, from: '2026-02-01', to: '2026-02-03' });
  assert.deepEqual(Object.keys(out.byDate), ['2026-02-01', '2026-02-02']);
  assert.equal(out.window.total, (75 + 30 + 4) + (70 + 30 + 4));
  assert.equal(windowOfDays(out.byDate, '2026-02-02', '2026-02-02').total, 104);
  assert.equal(daySpend(piv, '2026-02-01', 75).total, 105);
  assert.deepEqual(trackerParts(piv, '2026-02-03').tracker_blended, 100);
});

test('the loaders read every measure the rule needs', () => {
  for (const id of ['blendedAds', 'fb_ads_spend', 'ga_adCost', 'amazonAds']) assert.ok(SPEND_METRICS.includes(id), id);
});

test('a Meta sync that has not caught up uses the tracker figure and is partial', () => {
  const d = spendDay({ meta_sync: 12, meta_tracker: 900, tracker_blended: 1000 });
  assert.equal(d.total, 1000);
  assert.equal(d.state, 'partial');
  assert.match(d.rows.find(r => r.id === 'meta').source, /behind/);
  /* within 10%, or a small day, the sync stands */
  assert.equal(spendDay({ meta_sync: 850, meta_tracker: 900, tracker_blended: 1000 }).total, 950);
  assert.equal(spendDay({ meta_sync: 5, meta_tracker: 20, tracker_blended: 40 }).state, 'ok');
});

test('no sync and a tracker Meta figure of 0 is a day with no Meta, not a partial day', () => {
  assert.equal(spendDay({ meta_sync: null, meta_tracker: 0, tracker_blended: 300, google: 300 }).state, 'ok');
  assert.equal(spendDay({ meta_sync: null, meta_tracker: 50, tracker_blended: 300 }).state, 'partial');
});

test("'tracker' gives back the old total exactly: blended plus extra costs", () => {
  const d = spendDay({ meta_sync: 70, meta_tracker: 80, google: 40, tracker_blended: 100, extras: 10 }, { source: 'tracker' });
  assert.equal(d.total, 110);
  assert.equal(d.gap, 0);
  assert.equal(d.rows.reduce((t, r) => t + (r.spend || 0), 0), d.total, 'the total is still the sum of the rows');
});
