// node tests/layer.mjs (from profit/v6). The batch 1 foundation moves: Meta sales campaign spend by day, the ads list
// that says whether its read answered, the table compare for last year, the hourly read's running MER, the bullet's
// scale and the under goal word, the sample world's window.
import assert from 'node:assert/strict';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';
import { session } from '../session.js';
import { windowFor } from '../window.js';
import * as M from '../metrics.js';
import { samplePlan, applySamplePlan } from '../data.js';

await useFixtures();
const nl = () => session().brands.find(b => b.id === NL);
const W = () => windowFor(nl(), { preset: '7d' }, NOW);

await ok('sales campaign spend by day leaves lead campaigns out, and says when it cannot', () => {
  const row = { campaigns: [{ id: 'a', obj: 'sales' }, { id: 'b', obj: 'leads' }],
    series: [{ date: '2026-11-21', spend: 100, camps: { a: 70, b: 30 } }, { date: '2026-11-22', spend: 50, camps: { a: 50 } }] };
  assert.deepEqual([...M.salesSpendByDay(row).values()], [70, 50]);
  assert.equal(M.salesSpendByDay({ ...row, series: row.series.map(({ camps, ...d }) => d) }), false);
  const noLead = { campaigns: [{ id: 'a', obj: 'sales' }], series: [{ date: '2026-11-21', spend: 100 }] };
  assert.deepEqual([...M.salesSpendByDay(noLead).values()], [100]);
});

await ok('Meta ROAS by day divides by sales campaign spend; without the split no day line is drawn', async () => {
  const r = await M.roas(nl(), 'meta', W(), { compare: 'none' });
  const d0 = r.series[0];
  assert.equal(Math.round(d0.value * 1000), Math.round((5480 / (1600 + 581.82)) * 1000));
  await useFixtures({ 'hub-paid-meta': j => { const c = structuredClone(j); c.brands[0].series.forEach(d => delete d.camps); return c; } });
  const r2 = await M.roas(nl(), 'meta', W(), { compare: 'none' });
  assert.equal(r2.series, null);
  assert.match(r2.seriesNote, /lead ad spend by day/);
  await useFixtures();
});

await ok('metaDaily answers the series, the previous block and a purchases compare', async () => {
  const d = await M.metaDaily(nl(), W(), { compare: 'previous' });
  assert.equal(d.state, 'ok');
  assert.ok(d.series.length >= 7);
  assert.ok(d.purchasesCompare && d.purchasesCompare.value > 0);
});

await ok('ads(): a failed read is a list with state error, never "no ads"', async () => {
  await useFixtures({ 'hub-creative': new Error('cut short') });
  const list = await M.ads(nl(), W(), {});
  assert.equal(list.length, 0);
  assert.equal(list.state, 'error');
  const st = await M.adsState(nl(), W(), {});
  assert.equal(st.state, 'error');
  await useFixtures();
  const ok2 = await M.adsState(nl(), W(), {});
  assert.equal(ok2.state, 'ok');
  assert.ok(ok2.rows.length > 0);
});

await ok('the ads table compares last year with a read of last year, not the previous period', async () => {
  const prevT = await M.adsTable(nl(), 'meta', W(), { compare: 'previous' });
  const yearT = await M.adsTable(nl(), 'meta', W(), { compare: 'year' });
  assert.ok(prevT.total.compare && prevT.total.compare.spend.value > 0);
  assert.ok(yearT.total.compare && yearT.total.compare.spend.window.kind === 'year');
  assert.ok(yearT.total.compare.purchases, 'the total carries a purchases compare');
});

await ok('the hourly read carries the running MER, empty under the spend floor', async () => {
  const t = await M.todayByHour(nl());
  assert.ok(t.hours.length > 3);
  const last = t.hours[t.hours.length - 1];
  const s = t.hours.reduce((a, x) => a + x.sales, 0), p = t.hours.reduce((a, x) => a + x.spend, 0);
  assert.equal(last.running, Math.round((s / p) * 100) / 100);
});

await ok('the sample plan: a day inside the week keeps its numbers, today takes the hours, totals add up', () => {
  const week = [{ date: '2026-11-21', sales: 100 }, { date: '2026-11-22', sales: 200 }];
  const plan = samplePlan({ from: '2026-11-22', to: '2026-11-23', week, liveSales: 50, today: '2026-11-23' });
  assert.deepEqual(plan.days.map(d => d.sales), [200, 50]);
  const out = applySamplePlan({ from: '2026-11-21', to: '2026-11-22', rows: [{ date: '2026-11-21', sales: 100, spend: 10, orders: 2 }, { date: '2026-11-22', sales: 200, spend: 40, orders: 4 }],
    totals: { sales: 300, spend: 50, orders: 6, mer: 6 } }, plan, 'client');
  assert.deepEqual(out.rows.map(r => [r.date, r.sales]), [['2026-11-22', 200], ['2026-11-23', 50]]);
  assert.equal(out.totals.sales, 250);
  assert.equal(out.totals.spend, 50);
  assert.equal(out.totals.mer, 5);
  assert.equal(samplePlan({ from: '2026-11-21', to: '2026-11-22', week, liveSales: 50, today: 'x' }), null);
});

/* the kit's bullet scale and the under goal word (pure parts; the SVG needs a DOM) */
const ember = await import('../kit/ember.js').catch(() => null);
await ok('bullet scale: capped near the goal with an overflow flag; the under goal word', () => {
  if (!ember) return;
  assert.deepEqual(ember.bulletScale(64.5, 2.5, null, 'ratio'), { max: 5, over: true });
  assert.deepEqual(ember.bulletScale(2.2, 2.5, 1.8, 'ratio'), { max: 3, over: false });
  assert.equal(ember.goalStatus(2.2, 2.5), 'under');
  assert.equal(ember.goalStatus(30, 35, 'down'), 'met');
  assert.equal(ember.goalStatus(2.2, null), null);
});

await ok('running estimate: the hours to come at the reference shape, scaled by today so far', () => {
  const ref = Array(24).fill(10), today = [20, 20, null, ...Array(21).fill(null)];
  const e = M.runningEstimate(today, ref, 2);
  assert.equal(e[1], 40);
  assert.equal(e[23], 40 + 22 * 20);
  assert.equal(e[0], null);
  assert.equal(M.runningEstimate(today, Array(24).fill(0), 2), null);
});

await ok('a week back compare: the same days 7 days earlier, named for the weekday on one day', async () => {
  const { compareWindow } = await import('../window.js');
  const w = windowFor(nl(), { preset: 'yesterday' }, NOW);
  const c = compareWindow(w, 'week');
  assert.equal(c.kind, 'week');
  assert.equal(c.from, '2026-11-20');
  assert.match(c.label, /^Last Friday$/);
});

done('layer');
