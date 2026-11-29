// node tests/grainmarks.mjs (from profit/v6). Fact line names sit at the right end of their line (kit markSpots), and
// Home tiles follow the page grain (homedata tileBuckets: sums by bucket, ratios from their parts).
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { markSpots } from '../kit/ember.js';
import { tileBuckets } from '../pages/home/homedata.js';

const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

await ok('a name sits at the right end, just above its line, right aligned', () => {
  const [m] = markSpots([{ y: 100, label: 'Goal 2.50x' }], { right: 556, top: 0, bottom: 170 });
  assert.equal(m.tx, 556);
  assert.ok(m.ty < 100 && m.ty > 88, 'just above: ' + m.ty);
  assert.ok(m.box[0] > 400, 'the box ends at the right, far from the y ticks at the left');
});

await ok('goal and break-even close together never overlap', () => {
  const ms = markSpots([{ y: 100, label: 'Goal 2.50x' }, { y: 104, label: 'Break-even 1.50x' }], { right: 556, top: 0, bottom: 170 });
  assert.ok(!hit(ms[0].box, ms[1].box), JSON.stringify(ms.map(m => m.box)));
});

await ok('a name steps off the last bar, and moves left of it when the bar fills the right end', () => {
  const bar = [520, 40, 560, 170];
  const [a] = markSpots([{ y: 100, label: 'Goal 2.50x' }], { right: 558, top: 0, bottom: 170, avoid: [[520, 120, 560, 170]] });
  assert.ok(!hit(a.box, [520, 120, 560, 170]) && a.tx === 558, 'above a short last bar');
  const [b] = markSpots([{ y: 100, label: 'Goal 2.50x' }], { right: 558, top: 0, bottom: 170, avoid: [bar], alt: [516] });
  assert.equal(b.tx, 516); assert.ok(!hit(b.box, bar));
});

const days = (from, n, f) => Array.from({ length: n }, (_, i) => { const d = new Date(Date.parse(from + 'T12:00:00Z') + i * 864e5).toISOString().slice(0, 10); return { date: d, value: f(i) }; });
const win = { from: '2026-08-31', to: '2026-11-28' }, cw = { from: '2026-06-02', to: '2026-08-30' };

await ok('a sum tile at week grain: each point is the week sum, the compare bucketed on its own dates', () => {
  const m = { key: 'store_sales', format: 'money', series: days(win.from, 90, () => 100), compareSeries: days(cw.from, 90, () => 50) };
  const t = tileBuckets(m, 'week', win, cw);
  assert.equal(t.series.length, 13);
  assert.equal(t.series[0].value, 700); assert.match(t.series[0].tip, /^Week of Aug 31/);
  assert.match(t.series[12].tip, /\(6 days\)/, 'a cut week names its days');
  assert.equal(t.ghost.length, 13);
});

await ok('a ratio tile at week grain: sum over sum, never a mean of daily ratios', () => {
  /* day 1 sells 1000 on 100 spend (10x), day 2 sells 100 on 100 (1x): the week is 1100 / 200 = 5.5x, the mean would be 5.5 too,
     so use uneven spend: 1000 on 100 and 100 on 400 -> 1100 / 500 = 2.2x (mean of ratios 5.125x) */
  const num = [{ date: '2026-11-23', value: 1000 }, { date: '2026-11-24', value: 100 }], den = [{ date: '2026-11-23', value: 100 }, { date: '2026-11-24', value: 400 }];
  const m = { key: 'store_mer', format: 'ratio', series: [{ date: '2026-11-23', value: 10 }, { date: '2026-11-24', value: 0.25 }], parts: { num, den } };
  const t = tileBuckets(m, 'week', { from: '2026-11-23', to: '2026-11-24' }, null);
  assert.equal(t.series.length, 1); assert.ok(Math.abs(t.series[0].value - 2.2) < 1e-9, String(t.series[0].value));
  assert.equal(tileBuckets({ ...m, parts: null }, 'week', win, null), null, 'no parts: the tile stays by day');
  assert.equal(tileBuckets(m, 'day', win, null), null, 'day grain: no buckets');
});

done('grainmarks');
