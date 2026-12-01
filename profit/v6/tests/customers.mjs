// node tests/customers.mjs (from profit/v6). Customers > Value and Channel overlap: the metrics.js shapers on the
// sample answers and on hand numbers, the reads each page makes (a recorder), the 92 day cut, the no history state,
// and that every return carries source, window and asOf.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL, CK } from './_fixtures.mjs';
import { setReader, fixtureFor, fixture, shapeSample, resetCache } from '../data.js';
import * as M from '../metrics.js';
import { sampleCustomers, samplePaths } from '../pages/customers/sample.js';
import { customersFor, costFor, pathsFor, pathsRange, MAX_DAYS } from '../pages/customers/reads.js';
import { overlapPct } from '../pages/gallery/journeys.js';
import { ltvSentence, countedLines, hasHistory } from '../pages/customers/model.js';

const WIN = { from: '2026-11-21', to: '2026-11-27', dates: 'Nov 21 to 27', tz: 'America/Chicago', partial: false };
const ctx = { brand: { id: NL, currency: 'USD' }, win: WIN, asOf: Date.parse('2026-11-28T10:00:00Z') };
const C = sampleCustomers(NL, WIN.from, WIN.to);
const P = samplePaths(NL, WIN.from, WIN.to);
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const hasEnvelope = (x, name) => { assert.ok(x.source && x.source.id, name + ': source'); assert.ok('window' in x, name + ': window'); assert.ok('asOf' in x, name + ': asOf'); };

await ok('overlapFrom: double % is (claimed - real) / real; the matrix shares equal the gallery overlapPct', () => {
  const o = M.overlapFrom(P, ctx);
  assert.equal(o.state, 'ok');
  assert.equal(o.real, P.orders);
  assert.equal(o.claimed, P.solo.reduce((t, r) => t + r.orders, 0));
  near(o.doublePct, (o.claimed - o.real) / o.real);
  const m = o.matrixPct, i = m.labels.indexOf('Meta'), g = m.labels.indexOf('Google');
  assert.equal(m.counts[i][g], 640);
  assert.equal(m.counts[i][i], 3210);
  assert.equal(m.counts[g][g], 2080);
  const gal = overlapPct({ channels: P.channels, matrix: P.matrix });
  near(m.values[i][g], gal.values[gal.labels.indexOf('Meta')][gal.labels.indexOf('Google')]);
  near(m.values[g][i], 640 / 2080);
  assert.ok(o.store >= o.real);
});
await ok('overlapFrom: a cell under 30 orders keeps its count and drops its percent', () => {
  const p = { orders: 100, store_orders: 200, channels: ['Meta', 'Google'], matrix: [[80, 12], [12, 32]], solo: [{ channel: 'Meta', orders: 80, solo: 68, shared: 12 }, { channel: 'Google', orders: 32, solo: 20, shared: 12 }] };
  const o = M.overlapFrom(p, ctx);
  assert.equal(o.matrixPct.values[0][1], null);
  assert.equal(o.matrixPct.counts[0][1], 12);
  assert.equal(o.matrixPct.values[0][0], 1);
});
await ok('pathFlowFrom: link sums equal orders; every column total equals the sum of its links', () => {
  const f = M.pathFlowFrom(P, { by: 'channel' }, ctx);
  assert.equal(f.columns.length, 3);
  const c12 = f.links.filter(l => l.from.startsWith('1:')), c23 = f.links.filter(l => l.from.startsWith('2:'));
  assert.equal(c12.reduce((t, l) => t + l.value, 0), P.orders);
  assert.equal(c23.reduce((t, l) => t + l.value, 0), P.orders);
  for (const [ci, col] of f.columns.entries()) assert.equal(col.reduce((t, n) => t + n.value, 0), P.orders, 'column ' + (ci + 1));
  assert.deepEqual(f.columnLabels, ['First ad click', 'Last ad click', 'Order source']);
});
await ok('pathFlowFrom: the ad flow folds the tail into Other ads, thumbs by ad id', () => {
  const f = M.pathFlowFrom(P, { by: 'ad', top: 3, thumbs: { ad_nl_101: 'x.png' } }, ctx);
  assert.equal(f.columns.length, 2);
  assert.equal(f.links.reduce((t, l) => t + l.value, 0), P.orders);
  for (const col of f.columns) assert.ok(col.filter(n => n.label !== 'Other ads').length <= 3);
  assert.ok(f.columns[0].some(n => n.label === 'Other ads'));
  assert.equal(f.columns[0].find(n => n.id === '1:ad_nl_101').thumb, 'x.png');
});
await ok('pathRowsFrom: shares add to 1, Other paths folds the rest', () => {
  const r = M.pathRowsFrom({ ...P, top_paths: P.top_paths.slice(0, 4) }, ctx);
  near(r.rows.reduce((t, x) => t + x.share, 0), 1);
  assert.ok(r.rows[r.rows.length - 1].other);
  const all = M.pathRowsFrom(P, ctx);
  near(all.rows.reduce((t, x) => t + x.share, 0), 1);
});
await ok('ltvCurveFrom: payback by interpolation, cost on the line, low under 30', () => {
  const c = M.ltvCurveFrom(C, { value: 39.81 }, ctx);
  assert.equal(c.points.length, 5);
  assert.equal(c.cost, 39.81);
  /* after cost: day 30 61 x 0.62 = 37.82, day 60 68 x 0.62 = 42.16 -> about day 44 */
  assert.equal(c.payback, 'about');
  assert.equal(c.paybackDays, Math.round(30 + ((39.81 - 37.82) / (42.16 - 37.82)) * 30));
  const none = M.ltvCurveFrom({ ...C, margin_pct: null }, { value: 39.81 }, ctx);
  assert.equal(none.paybackDays, null); assert.equal(none.payback, 'none');
  const never = M.ltvCurveFrom(C, { value: 500 }, ctx);
  assert.equal(never.paybackDays, null); assert.equal(never.payback, 'never');
  const first = M.ltvCurveFrom(C, { value: 20 }, ctx);
  assert.equal(first.payback, 'first_order'); assert.equal(first.paybackDays, 0);
  const thin = M.ltvCurveFrom({ ...C, journey: { ...C.journey, curve: [{ days: 30, customers: 12, ltv: 50, repeat_rate: 0.1 }] } }, { value: 40 }, ctx);
  assert.equal(thin.points[0].low, true);
  assert.match(ltvSentence(c), /about 44 days/);
});
await ok('gapBinsFrom: bins add to the repeat customers, the median sits in its bin, absent is pending', () => {
  const g = M.gapBinsFrom(C, ctx);
  assert.equal(g.total, C.journey.gap_buckets.reduce((t, b) => t + b.customers, 0));
  assert.equal(g.median, 64);
  assert.equal(g.bins[g.medianBin].label, '61 to 90');
  /* the median bin is where half the repeat customers are reached */
  let run = 0; const half = g.total / 2; let at = -1; g.bins.forEach((b, i) => { run += b.count; if (at < 0 && run >= half) at = i; });
  assert.equal(at, g.medianBin);
  const { gap_buckets, ...rest } = C.journey;
  const p = M.gapBinsFrom({ ...C, journey: rest }, ctx);
  assert.equal(p.state, 'pending'); assert.deepEqual(p.bins, []);
});
await ok('cohortRowsFrom: 14 months newest first; a month is too new until every customer in it is 90 days in', () => {
  const r = M.cohortRowsFrom(C, ctx);
  assert.equal(r.rows.length, 14);
  assert.equal(r.rows[0].month, '2026-11');
  const young = r.rows.filter(x => x.tooNew);
  assert.deepEqual(young.map(x => x.month), ['2026-11', '2026-10', '2026-09']);   // sample history ends Nov 30: Sep is 90 days from the 1st only
  for (const y of young) { assert.equal(y.ltv90, null); assert.equal(y.ltvCost, null); }
  assert.ok(r.rows.filter(x => !x.tooNew).every(x => x.ltv90 != null));
  /* Dec 1: the September row is 91 days from Sep 1 but Sep 30 buyers are only 62 days in -> too new until 119 */
  const one = (month, age) => M.cohortRowsFrom({ journey: { have: true, history: {}, cohorts: [{ month, customers: 820, cac: 40, ltv_90: 70, ltv_cac_90: 1.75, age_days: age }] } }, ctx).rows[0];
  assert.equal(one('2026-09', 91).tooNew, true);
  assert.equal(one('2026-09', 91).ltv90, null);
  assert.equal(one('2026-09', 118).tooNew, true);
  assert.equal(one('2026-09', 119).tooNew, false);
  assert.equal(one('2026-08', 120).tooNew, false);   // 31 days: 90 + 30
  assert.equal(one('2026-08', 119).tooNew, true);
  assert.equal(one('2026-02', 117).tooNew, false);   // 28 days: 90 + 27
  for (const c of C.journey.cohorts) if (c.ltv_90 != null) assert.ok(c.ltv_90 <= c.ltv_now, c.month + ': 90-day LTV over LTV so far');
});
await ok('firstProductFlowFrom: links out of a product never exceed its customers', () => {
  const f = M.firstProductFlowFrom(C, ctx, { withNone: true });
  for (const p of C.journey.products.first) {
    const out = f.links.filter(l => l.from === '1:' + p.name).reduce((t, l) => t + l.value, 0);
    assert.ok(out <= p.customers, p.name);
    assert.equal(out, p.customers, 'with the none link every customer is placed');
  }
  const g = M.firstProductFlowFrom(C, ctx);
  assert.ok(!g.links.some(l => /no second/.test(l.to)));
  assert.equal(g.rows.length, C.journey.products.first.length);
});
await ok('repeatStepsFrom and newVsReturningFrom on the sample', () => {
  const s = M.repeatStepsFrom(C, ctx);
  assert.deepEqual(s.series.map(x => x.days), [30, 60, 90, 180, 365]);
  const n = M.newVsReturningFrom(C.journey.window, null, ctx);
  assert.equal(n.now.orders.new + n.now.orders.returning, C.journey.window.orders);
  assert.equal(n.now.sales.new + n.now.sales.returning, C.journey.window.revenue);
  assert.equal(n.prev, null);
});
await ok('valueTilesFrom: LTV / cost is the 90-day LTV over the cost metric', async () => {
  await useFixtures();
  const cost = await M.cac({ id: NL, tz: 'America/Chicago', currency: 'USD' }, WIN, { compare: 'none' });
  const t = M.valueTilesFrom(C, cost, ctx);
  assert.equal(t.ltv.value, 74);
  near(t.ratio.value, 74 / cost.value);
  near(t.repeat.value, 0.287);
  /* a cost that is not read leaves the ratio pending with a note, never "ok" with no value */
  const pend = M.valueTilesFrom(C, { value: null, state: 'pending', stateNote: 'Not synced' }, ctx);
  assert.equal(pend.ratio.value, null); assert.equal(pend.ratio.state, 'pending'); assert.match(pend.ratio.stateNote, /Not synced/);
  const bad = M.valueTilesFrom(C, { value: null, state: 'error', stateNote: 'x' }, ctx);
  assert.equal(bad.ratio.state, 'error');
  /* the cost on the LTV line is the tile's cost */
  assert.equal(M.ltvCurveFrom(C, t.cost, ctx).cost, cost.value);
});
await ok('have: false -> a state, no numbers', () => {
  const ck = sampleCustomers(CK);
  for (const fn of [M.cohortRowsFrom, M.repeatStepsFrom, M.gapBinsFrom]) { const r = fn(ck, ctx); assert.equal(r.state, 'not_connected'); }
  const t = M.valueTilesFrom(ck, null, ctx);
  assert.equal(t.state, 'not_connected'); assert.equal(t.ltv.value, null); assert.equal(t.repeat.value, null);
  assert.equal(M.ltvCurveFrom(ck, 40, ctx).points.length, 0);
  assert.deepEqual(countedLines(ck), []);
  assert.equal(hasHistory({ connections: ['shopify', 'meta'] }), false);
  assert.equal(hasHistory({ connections: ['shopify', 'triple_whale'] }), true);
  const empty = M.overlapFrom({ error: 'x' }, ctx); assert.equal(empty.state, 'error'); assert.equal(empty.real, null);
});
await ok('every return carries source, window and asOf', () => {
  const rets = { ltvCurveFrom: M.ltvCurveFrom(C, 40, ctx), cohortRowsFrom: M.cohortRowsFrom(C, ctx), repeatStepsFrom: M.repeatStepsFrom(C, ctx), gapBinsFrom: M.gapBinsFrom(C, ctx),
    firstProductFlowFrom: M.firstProductFlowFrom(C, ctx), newVsReturningFrom: M.newVsReturningFrom(C.journey.window, null, ctx), overlapFrom: M.overlapFrom(P, ctx),
    pathFlowFrom: M.pathFlowFrom(P, {}, ctx), pathRowsFrom: M.pathRowsFrom(P, ctx) };
  for (const [k, v] of Object.entries(rets)) { hasEnvelope(v, k); assert.ok(v.asOf, k + ' asOf set'); }
  const t = M.valueTilesFrom(C, null, ctx);
  for (const k of ['ltv', 'ratio', 'repeat']) hasEnvelope(t[k], 'tile ' + k);
});

/* ---------- the reads (a recorder; not sample mode) ---------- */
const asked = [];
async function recorder() {
  setReader(async (path, { worker }) => {
    asked.push((worker || 'profit') + ' ' + path);
    const p = path.split('?')[0];
    if (p === '/api/customers') return sampleCustomers(NL);
    if (p === '/api/hub/paths') { const q = new URLSearchParams(path.split('?')[1]); return samplePaths(NL, q.get('from'), q.get('to')); }
    const f = fixtureFor(path, worker);
    if (!f) throw Object.assign(new Error('No fixture ' + path), { status: 0 });
    return shapeSample(await fixture(f.name), f);
  });
  resetCache();
}
await ok('Value asks exactly one /api/customers read (plus the cost reads)', async () => {
  await useFixtures(); await recorder(); asked.length = 0;
  const brand = { id: NL, tz: 'America/Chicago', currency: 'USD', connections: ['shopify', 'triple_whale', 'meta', 'google'] };
  const r = await customersFor(brand, WIN);
  assert.equal(r.state, 'ok');
  const cust = asked.filter(a => a.includes('/api/customers'));
  assert.deepEqual(cust, [`profit /api/customers?act=${NL}&months=12&days=90&from=2026-11-21&to=2026-11-27`]);
  asked.length = 0;
  await costFor(brand);
  assert.ok(asked.length > 0 && asked.every(a => !a.includes('/api/customers') && !a.includes('/api/hub/paths')), asked.join(' | '));
});
await ok('Overlap asks /api/hub/paths?act&from&to on profit; a 120 day range is cut to 92 and flagged', async () => {
  await recorder(); asked.length = 0;
  const brand = { id: NL, tz: 'America/Chicago' };
  const r = await pathsFor(brand, WIN);
  assert.deepEqual(asked, [`profit /api/hub/paths?act=${NL}&from=2026-11-21&to=2026-11-27`]);
  assert.equal(r.range.cut, null);
  asked.length = 0;
  const long = { from: '2026-07-31', to: '2026-11-27' };
  const r2 = await pathsFor(brand, long);
  const rg = pathsRange(long);
  assert.equal(rg.cut.days, MAX_DAYS);
  assert.equal(rg.from, '2026-08-28');
  assert.deepEqual(asked, [`profit /api/hub/paths?act=${NL}&from=2026-08-28&to=2026-11-27`]);
  assert.ok(r2.range.cut);
});
setReader(null);
done('customers.mjs');
