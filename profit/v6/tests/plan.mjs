// node tests/plan.mjs (from profit/v6). Plan > Pace and Profit: paceFrom (running total, plan line, projection, need,
// planned: false), profitStatementFrom (rows add up, held), profitByDayFrom, breakEvenMerFrom, firstOrderProfitFrom,
// the reads each page asks for, and source / window / asOf on every return.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL, CK, NOW } from './_fixtures.mjs';
import { setReader, fixtureFor, fixture, shapeSample, resetCache } from '../data.js';
import { session } from '../session.js';
import { windowFor } from '../window.js';
import { netProfitFrom, storeSales, adSpend, storeMer, monthPace, paceFrom, profitStatementFrom, profitByDayFrom, breakEvenMerFrom, firstOrderProfitFrom, planHistoryFrom, dayFiguresFrom } from '../metrics.js';
import { withSampleCosts, samplePlanAnswer, sampleForecast, sampleSeason, sampleCustomers, sampleCostHealth } from '../pages/plan/sample.js';
import { loadPace, loadProfit, profitFor } from '../pages/plan/reads.js';
import { compareWindow } from '../window.js';

const brandOf = id => session().brands.find(b => b.id === id);
const O = { compare: 'none', goal: false, breakdown: false, series: true };
const cent = (a, b, msg) => assert.ok(Math.abs(a - b) <= 0.011, `${msg}: ${a} vs ${b}`);
const hasEnvelope = (x, name) => { for (const k of ['source', 'window', 'asOf', 'state']) assert.ok(k in x, `${name} carries ${k}`); };

await ok('paceFrom: running total ends on month to date, plan line ends on the plan, projection is the forecast, need is monthPace', async () => {
  await useFixtures();
  const b = brandOf(NL), day = '2026-11-28';
  const win = windowFor(b, { preset: 'custom', from: '2026-11-01', to: day }, NOW);
  const [sales, spend, mer, last7] = await Promise.all([storeSales(b, win, O), adSpend(b, win, O), storeMer(b, win, { compare: 'none', series: true }),
    storeSales(b, windowFor(b, { preset: '7d' }, NOW), { ...O, series: false })]);
  const plan = { sales: 380000, spend: 105000 };
  const fc = { projected: 412345.67, at_current_pace: { sales: 400000 } };
  const P = paceFrom({ sales, spend, mer, last7, plan, forecast: fc, planned: true, day, month: '2026-11', current: true }, { brand: b, win });
  assert.equal(P.state, 'ok');
  const last = P.running.filter(p => p.value != null).pop();
  assert.equal(last.date, day);
  cent(last.value, sales.value, 'running total ends on Store sales');
  assert.equal(P.planLine.length, 30);
  assert.equal(P.planLine[29].value, 380000, 'plan line ends on the plan');
  assert.equal(P.projection.value, 412345.67, 'projection is the forecast');
  assert.equal(P.projection.basis, 'about');
  const mp = monthPace({ mtd: sales.value, plan: 380000, day, last7: last7.value });
  assert.equal(P.need, mp.need, 'need is monthPace().need');
  assert.equal(P.projectionLine[29].value, 412345.67, 'the estimate line lands on the projection');
  hasEnvelope(P, 'paceFrom');
});
await ok('paceFrom: planned false is no goal even when a goal was handed back; no plan line; at-pace estimate', async () => {
  await useFixtures();
  const b = brandOf(NL), day = '2026-11-28';
  const win = windowFor(b, { preset: 'custom', from: '2026-11-01', to: day }, NOW);
  const sales = await storeSales(b, win, O);
  const P = paceFrom({ sales, plan: { sales: 380000, spend: 105000 }, forecast: { projected: 999999, at_current_pace: { sales: 401000 } }, planned: false, day, current: true }, { brand: b, win });
  assert.equal(P.state, 'no_goal');
  assert.equal(P.planLine, null);
  assert.equal(P.plan, null);
  assert.equal(P.projection.kind, 'pace');
  assert.equal(P.projection.value, 401000, 'never the budget forecast with no goal');
  assert.equal(P.tiles.find(t => t.key === 'projected').gap, null);
  /* a sales goal with no ad budget: the forecast is the pace, so it never says "If the rest of the budget is spent" */
  const Q = paceFrom({ sales, plan: { sales: 380000, spend: null }, forecast: { projected: 401000, at_current_pace: { sales: 401000 } }, planned: true, day, current: true }, { brand: b, win });
  assert.equal(Q.projection.kind, 'pace'); assert.equal(Q.projection.label, 'At this pace');
});
await ok('dayFiguresFrom: the cell store sales win; Store MER from them and the day spend', () => {
  const n = { sales: { value: 10200, state: 'ok' }, spend: { value: 4000, state: 'ok' }, mer: { value: 2.55, format: 'ratio', state: 'ok' } };
  const F = dayFiguresFrom(n, 18400);
  assert.equal(F.sales.value, 18400); assert.equal(F.mer.value, 4.6); assert.equal(F.mer.format, 'ratio');
  assert.equal(dayFiguresFrom(n, null), n);
  assert.equal(dayFiguresFrom({ ...n, spend: { value: 0 } }, 100).mer.value, 2.55, 'no spend keeps the read MER');
});
await ok('planHistoryFrom: Store MER is sum over sum, newest first; the month on screen, later months and empty months are dropped; no profit', () => {
  const A = samplePlanAnswer(NL, '2026-12');
  assert.equal(A.history[0].month, '2026-12', 'the live shape ends at the current month');
  assert.ok(A.history.some(r => r.empty), 'and carries an empty month');
  const H = planHistoryFrom(A, { win: null, month: '2026-12', asOf: NOW });
  assert.equal(H.rows.length, 6);
  assert.equal(H.rows[0].month, '2026-11', 'the month in progress is not a past month');
  assert.ok(H.rows[0].month > H.rows[1].month);
  assert.ok(H.rows.every(r => !('profit' in r)), 'Pace never prints profit (the plan cm does not know the cost check)');
  const N = planHistoryFrom(A, { win: null, month: '2026-10', asOf: NOW });
  assert.ok(N.rows.every(r => r.month < '2026-10'), 'viewing October lists only months before it');
  cent(H.rows[0].mer, H.rows[0].sales / H.rows[0].spend, 'mer');
  hasEnvelope(H, 'planHistoryFrom');
});

const client = async (b, win) => (await fixture('client'));
await ok('profitStatementFrom: rows add up; gross minus ad spend = Profit after ads = totals.cm; % and per order', async () => {
  await useFixtures();
  const b = brandOf(NL), win = windowFor(b, { preset: '7d' }, NOW);
  const ans = withSampleCosts(await client(b, win), { act: NL });
  const S = profitStatementFrom(ans, { health: sampleCostHealth(NL) }, { brand: b, win });
  assert.equal(S.state, 'ok');
  assert.ok(S.addsUp, 'adds up');
  const R = Object.fromEntries(S.rows.map(r => [r.id, r]));
  cent(R.gross_profit.value - R.spend.value, R.cm.value, 'gross - spend = cm');
  cent(R.cm.value, ans.totals.cm, 'cm = totals.cm');
  cent(R.sales.value - ['cogs', 'ship_cost', 'handling', 'fees'].reduce((a, k) => a + R[k].value, 0), R.gross_profit.value, 'sales - costs = gross');
  cent(R.net.value, R.cm.value - R.fixed.value, 'net = cm - fixed');
  cent(R.cogs.pct, R.cogs.value / R.sales.value, '% of store sales');
  cent(R.cm.perOrder, R.cm.value / ans.totals.orders, 'per order');
  assert.equal(R.sales.value, 90500, 'Store sales is the fixture week');
  hasEnvelope(S, 'profitStatementFrom');
});
await ok('profitStatementFrom: a failed cost check holds every profit value; Store sales and Ad spend still print', async () => {
  const ans = withSampleCosts(await fixture('client-copper-kettle'), { act: CK });
  const S = profitStatementFrom(ans, { health: sampleCostHealth(CK) }, { win: null });
  assert.equal(S.state, 'held');
  /* a web-only store read (web_sales) with all-channel costs is held too, never a made-up "Other costs" row */
  const W = profitStatementFrom({ ...withSampleCosts(await fixture('client'), { act: NL }), scope: { webOnly: true } }, { health: sampleCostHealth(NL) }, { win: null });
  assert.equal(W.state, 'held');
  assert.ok(/missing/.test(S.stateNote), 'the server reason');
  for (const r of S.rows) if (r.id !== 'sales' && r.id !== 'spend') assert.equal(r.value, null, r.id + ' held');
  assert.ok(S.rows.find(r => r.id === 'sales').value > 0);
  assert.equal(S.totals.cm, null);
  assert.equal(profitStatementFrom({ totals: { sales: 100, spend: 10 } }, {}, {}).state, 'no_costs');
  assert.equal(profitStatementFrom(null, {}, {}).state, 'error');
});
await ok('profitByDayFrom: the days sum to Profit after ads; held draws nothing', async () => {
  const ans = withSampleCosts(await fixture('client'), { act: NL });
  const D = profitByDayFrom(ans.rows, { win: null });
  cent(D.total, ans.totals.cm, 'days sum to cm');
  assert.equal(D.series.length, ans.rows.length);
  hasEnvelope(D, 'profitByDayFrom');
  assert.equal(profitByDayFrom(ans.rows, { held: true }).series, null);
  const L = profitByDayFrom([{ date: '2026-11-01', gross_profit: 100, spend: 150 }, { date: '2026-11-02', gross_profit: 300, spend: 100 }]);
  assert.equal(L.lossDays, 1);
  assert.equal(L.total, 150);
});
await ok('breakEvenMerFrom and firstOrderProfitFrom on hand numbers; null on a zero base', () => {
  const be = breakEvenMerFrom({ sales: 10000, gross: 4000 });
  assert.equal(be.value, 2.5);
  hasEnvelope(be, 'breakEvenMerFrom');
  assert.equal(breakEvenMerFrom({ sales: 10000, gross: 0 }).value, null);
  assert.equal(breakEvenMerFrom({ sales: 10000, gross: -50 }).value, null);
  const F = firstOrderProfitFrom({ headline: { new_aov: 100, margin: 0.5, cac: 30 }, window: { from: '2026-09-01', to: '2026-11-29', days: 90 } });
  assert.equal(F.state, 'ok');
  assert.equal(F.left, 20);
  assert.deepEqual(F.rows.map(r => r.value), [100, -50, -30, 20]);
  cent(F.rows.slice(0, 3).reduce((a, r) => a + r.value, 0), F.left, 'the waterfall adds up');
  hasEnvelope(F, 'firstOrderProfitFrom');
  assert.equal(firstOrderProfitFrom({ headline: { new_aov: 0, margin: 0.5, cac: 30 } }).left, null);
  assert.equal(firstOrderProfitFrom({ headline: null }).state, 'pending');
  assert.equal(firstOrderProfitFrom(null).state, 'error');
});

/* the recorder: a real-mode reader (not sample) that answers fixtures and the plan sample answers, and keeps the paths */
async function recorder() {
  const asked = [];
  setReader(async (path, { worker }) => {
    asked.push((worker || 'profit') + ' ' + path.split('?')[0]);
    const p = path.split('?')[0], q = new URLSearchParams(path.split('?')[1] || ''), act = q.get('act');
    if (p === '/api/forecast') return sampleForecast(act, { mtd: 100000, day: '2026-11-28' });
    if (p === '/api/plan') return samplePlanAnswer(act, q.get('month'));
    if (p === '/api/season') return sampleSeason(act);
    if (p === '/api/customers') return sampleCustomers(act, '2026-11-28');
    const f = fixtureFor(path, worker);
    if (!f) throw Object.assign(new Error('No fixture ' + worker + ' ' + path), { status: 404 });
    return shapeSample(await fixture(f.name), f);
  }, { sample: false });
  resetCache();
  return asked;
}
const METRIC_READS = ['profit /api/client', 'profit /api/hub/paid', 'ah /api/google/ads', 'ah /api/brands', 'profit /api/season/war', 'profit /api/brand/rules', 'ah /api/standing', 'profit /api/hub/store', 'profit /api/overview'];
await ok('Pace asks only /api/client, /api/forecast, /api/plan, /api/season (plus the metrics\' own spend and goal reads)', async () => {
  await useFixtures();
  const b = brandOf(NL);
  const asked = await recorder();
  const d = await loadPace(b, '2026-11', { now: NOW });
  const set = new Set(asked);
  for (const p of ['profit /api/client', 'profit /api/forecast', 'profit /api/plan', 'profit /api/season']) assert.ok(set.has(p), 'asked ' + p);
  const allowed = new Set(['profit /api/forecast', 'profit /api/plan', 'profit /api/season', ...METRIC_READS.filter(x => x !== 'profit /api/overview')]);
  for (const p of set) assert.ok(allowed.has(p), 'Pace never asks ' + p);
  assert.ok(!asked.some(p => /calendar|customers/.test(p)));
  assert.equal(d.pace.state, 'ok');
  setReader(null);
});
await ok('Profit asks only /api/client, /api/overview, /api/customers (plus the metrics\' own spend and goal reads)', async () => {
  await useFixtures();
  const b = brandOf(NL);
  const asked = await recorder();
  const win = windowFor(b, { preset: '7d' }, NOW);
  const d = await loadProfit(b, win, 'none');
  const set = new Set(asked);
  for (const p of ['profit /api/client', 'profit /api/overview', 'profit /api/customers']) assert.ok(set.has(p), 'asked ' + p);
  const allowed = new Set(['profit /api/customers', ...METRIC_READS]);
  for (const p of set) assert.ok(allowed.has(p), 'Profit never asks ' + p);
  assert.ok(!asked.some(p => /forecast|\/api\/plan|calendar/.test(p)));
  assert.ok(d.now.statement);
  setReader(null);
});
await ok('Sample world: Profit\'s Store sales and Ad spend equal Home\'s reads for the range; Copper Kettle is held with its reason', async () => {
  await useFixtures();
  const b = brandOf(NL), win = windowFor(b, { preset: '7d' }, NOW);
  const d = await loadProfit(b, win, 'none');
  const [hs, hp] = await Promise.all([storeSales(b, win, { compare: 'none', goal: false, breakdown: false, series: false }), adSpend(b, win, { compare: 'none', goal: false, breakdown: false, series: false })]);
  const R = Object.fromEntries(d.now.statement.rows.map(r => [r.id, r]));
  cent(R.sales.value, hs.value, 'Store sales = Home');
  assert.ok(Math.abs(R.spend.value - hp.value) < 1, 'Ad spend = Home to the dollar: ' + R.spend.value + ' vs ' + hp.value);
  assert.ok(d.now.statement.addsUp);
  const c = await loadProfit(brandOf(CK), windowFor(brandOf(CK), { preset: '7d' }, NOW), 'none');
  assert.equal(c.now.statement.state, 'held');
  assert.ok(c.now.statement.rows.find(r => r.id === 'sales').value > 0, 'Store sales still prints');
});
await ok('Sample world: Pace Store sales is Home\'s month to date; Summit Sticks has no goal', async () => {
  await useFixtures();
  const b = brandOf(NL);
  const d = await loadPace(b, '2026-11', { now: NOW });
  const home = await storeSales(b, windowFor(b, { preset: 'custom', from: '2026-11-01', to: '2026-11-28' }, NOW), { compare: 'none', goal: false, breakdown: false, series: false });
  cent(d.pace.tiles[0].value, home.value, 'tile = Home MTD');
  cent(d.pace.runningEnd, home.value, 'chart end = Home MTD');
  assert.equal(d.pace.planLine[d.pace.planLine.length - 1].value, d.plan.sales);
  const s = await loadPace(brandOf('brand_summit_sticks'), '2026-11', { now: NOW });
  assert.equal(s.pace.state, 'no_goal');
  assert.equal(s.pace.planLine, null);
});

/* ---------- the v7 Home Net profit tile (metrics.js netProfitFrom over profitFor): the same numbers as Plan > Profit ---------- */
const stOf = (ans, health = sampleCostHealth(NL)) => { const st = profitStatementFrom(ans, { health }, { win: null }); return { statement: st, days: profitByDayFrom(ans && ans.rows, { held: st.state !== 'ok', win: null }) }; };
await ok('Net profit, fixed costs set: net after fixed costs, the days add up to it, Plan > Profit\'s number', async () => {
  await useFixtures();
  const b = brandOf(NL), win = windowFor(b, { preset: '7d' }, NOW);
  const r = await profitFor(b, win, 'previous');
  const m = netProfitFrom(r, { brand: b, win });
  const plan = await loadProfit(b, win, 'previous');
  assert.equal(m.mode, 'net'); assert.equal(m.key, 'net_profit'); assert.equal(m.label, 'Net profit'); assert.equal(m.format, 'money');
  cent(m.value, plan.now.statement.totals.net, 'Home tile = Plan > Profit net profit');
  cent(m.value, plan.now.statement.totals.cm - plan.now.statement.totals.fixed, 'net = profit after ads - fixed');
  cent(m.series.reduce((a, p) => a + p.value, 0), m.value, 'the days add up to net profit');
  assert.ok(m.compare && m.compare.window.from === plan.cw.from, 'the compare window is Plan\'s');
  cent(m.compare.value, plan.then.statement.totals.net, 'compare = Plan\'s compare net');
  assert.ok(m.compareSeries && m.compareSeries.length === m.series.length);
  hasEnvelope(m, 'netProfitFrom');
  assert.ok(/Fixed costs/.test(m.definition.formula));
});
await ok('Net profit, no fixed costs: profit after ads, never blank, compared like with like', async () => {
  await useFixtures();
  const b = brandOf(NL), win = windowFor(b, { preset: '7d' }, NOW);
  const ans = withSampleCosts(await fixture('client'), { act: NL, costs: 'nofixed' });
  const m = netProfitFrom({ now: stOf(ans) }, { brand: b, win });
  assert.equal(m.mode, 'after_ads'); assert.equal(m.state, 'ok');
  cent(m.value, ans.totals.cm, 'the value is profit after ads');
  cent(m.series.reduce((a, p) => a + p.value, 0), ans.totals.cm, 'the days add up');
  assert.equal(m.fixed, 0);
  /* a compare window with fixed costs is read on the same line (after ads), never net against after ads */
  const withFixed = withSampleCosts(await fixture('client'), { act: NL });
  const cw = compareWindow(win, 'previous');
  const c = netProfitFrom({ now: stOf(ans), then: stOf(withFixed), cw }, { brand: b, win });
  cent(c.compare.value, withFixed.totals.cm, 'compare is profit after ads too');
  /* the change is only worked out against a profit above $0 */
  const loss = { statement: { state: 'ok', flat: null, rows: [{ id: 'cogs', value: 1 }], totals: { sales: 10, cm: -50, net: null, fixed: 0 } }, days: null };
  assert.equal(netProfitFrom({ now: stOf(ans), then: loss, cw }, { brand: b, win }).compare.deltaPct, null);
});
await ok('Net profit, no product costs: no number, the reason; the cost check held; the read down', async () => {
  await useFixtures();
  const b = brandOf(NL), win = windowFor(b, { preset: '7d' }, NOW);
  const ans = withSampleCosts(await fixture('client'), { act: NL, costs: 'nocogs' });
  assert.ok(ans.totals.gross_profit > 0, 'the gross profit the worker would send leaves product cost out');
  const m = netProfitFrom({ now: stOf(ans) }, { brand: b, win });
  assert.equal(m.mode, 'no_cogs'); assert.equal(m.value, null); assert.equal(m.series, null);
  assert.ok(/product costs/i.test(m.stateNote));
  assert.equal(netProfitFrom({ now: stOf({ totals: { sales: 100, spend: 10 } }) }, { brand: b, win }).mode, 'no_cogs', 'no gross profit at all');
  /* a flat margin stands in for product cost: that is a number, not a missing cost */
  const flat = netProfitFrom({ now: stOf({ totals: { sales: 1000, spend: 100, gross_profit: 500, cm: 400 }, margin_pct: 0.5, fixed: { total: 0 } }) }, { brand: b, win });
  assert.equal(flat.mode, 'after_ads'); assert.equal(flat.value, 400);
  const held = netProfitFrom({ now: stOf(withSampleCosts(await fixture('client-copper-kettle'), { act: CK }), sampleCostHealth(CK)) }, { brand: brandOf(CK), win });
  assert.equal(held.mode, 'held'); assert.equal(held.value, null); assert.equal(held.state, 'error'); assert.ok(/missing/.test(held.stateNote));
  const down = netProfitFrom({ now: stOf(null) }, { brand: b, win });
  assert.equal(down.mode, 'error'); assert.equal(down.state, 'error');
});
await ok('profitFor reads what loadProfit reads for the statements and nothing else', async () => {
  await useFixtures();
  const b = brandOf(NL), win = windowFor(b, { preset: 'today' }, NOW);
  const r = await profitFor(b, win, 'previous');
  assert.equal(r.cw, null, 'Today has no compare, as on Plan > Profit');
  assert.equal(r.then, null);
  assert.ok(r.now.statement && r.now.days);
});

await ok('Net profit sparkline: fixed costs spread over the days with a number, so the line adds up', () => {
  const st = { state: 'ok', flat: null, rows: [{ id: 'cogs', value: 10 }], totals: { sales: 1000, cm: 300, fixed: 90, net: 210 } };
  const m = netProfitFrom({ now: { statement: st, days: { series: [{ date: 'a', value: 100 }, { date: 'b', value: null }, { date: 'c', value: 200 }] } } }, {});
  assert.deepEqual(m.series.map(p => p.value), [55, null, 155]);
  cent(m.series.reduce((a, p) => a + (p.value || 0), 0), m.value, 'adds up to net profit');
});

done('plan.mjs');
