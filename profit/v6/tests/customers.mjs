// node tests/customers.mjs (from profit/v6). Customers > Value and Channel overlap: the metrics.js shapers on the
// sample answers and on hand numbers, the reads each page makes (a recorder), the 92 day cut, the no history state,
// and that every return carries source, window and asOf.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL, CK } from './_fixtures.mjs';
import { setReader, fixtureFor, fixture, shapeSample, resetCache } from '../data.js';
import * as M from '../metrics.js';
import { sendDay } from '../metrics.js';
import { sampleCustomers, samplePaths } from '../pages/customers/sample.js';
import { customersFor, costFor, pathsFor, pathsRange, MAX_DAYS } from '../pages/customers/reads.js';
import { overlapPct } from '../pages/gallery/journeys.js';
import { ltvSentence, countedLines, hasHistory, timingSentence, timingFollow, journeySentence, storySentence, repeatLead, ideaText, rangePhrase, nth, monthWords, TOO_FEW, peopleShare, namedNext, noLongerSold } from '../pages/customers/model.js';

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
/* ---------- v7 flagship: repeat timing, what they buy next, what to offer next (2026-12-02) ---------- */
await ok('repeatTimingFrom: 2nd, 3rd and 4th order in the same 30 day buckets; counts add up; shares add to 1; the tallest is top', () => {
  const t = M.repeatTimingFrom(C, ctx);
  assert.equal(t.state, 'ok');
  assert.deepEqual(t.ranges.map(r => r.label), ['0 to 29 days', '30 to 59 days', '60 to 89 days', '90 to 119 days', '120 to 149 days', '150 to 179 days', '180+ days']);
  assert.deepEqual(t.series.map(s => s.order), [2, 3, 4]);
  for (const s of t.series) {
    const g = C.journey.gap_by_order.find(x => x.order === s.order);
    assert.equal(s.total, g.customers);
    near(s.shares.reduce((a, b) => a + b, 0), 1);
    assert.equal(s.counts[s.top], Math.max(...s.counts));
  }
  assert.deepEqual(t.series[0].counts, [470, 630, 570, 410, 290, 200, 130]);
  assert.equal(timingSentence(t), 'Most often, people come back 30 to 59 days after their first order: 630 people, 23% of 2nd-order buyers.');
  /* under 20 people with a 2nd order: no claim */
  const few = { ranges: t.ranges, series: [{ order: 2, total: 12, counts: [1, 9, 2, 0, 0, 0, 0], top: 1 }] };
  assert.equal(timingSentence(few), TOO_FEW);
  assert.equal(timingFollow(few), '');
  /* half or more in one bucket reads "Most repeat buyers" */
  assert.equal(timingSentence({ ranges: t.ranges, series: [{ order: 2, total: 40, counts: [25, 9, 6, 0, 0, 0, 0], top: 0 }] }), 'Most repeat buyers come back within 30 days of their first order: 25 people, 63% of 2nd-order buyers.');
  assert.match(timingFollow(t), /3rd order keeps the same rhythm: most often 30 to 59 days after the 2nd/);
  /* an older answer: gap_buckets only, read as the 2nd order, labeled from the bins it really holds */
  const { gap_by_order, ...old } = C.journey;
  const o = M.repeatTimingFrom({ ...C, journey: old }, ctx);
  assert.deepEqual(o.series.map(s => s.order), [2]);
  assert.equal(o.ranges[0].label, '0 to 30 days');
  assert.equal(o.series[0].total, C.journey.gap_buckets.reduce((a, b) => a + b.customers, 0));
  assert.equal(M.repeatTimingFrom(sampleCustomers(CK), ctx).state, 'not_connected');
  assert.equal(rangePhrase({ from: 0, to: 29 }, 'their first order'), 'within 30 days of their first order');
  assert.equal(rangePhrase({ from: 180, to: null }, 'the 2nd'), '180 or more days after the 2nd');
});
await ok('productJourneyFrom: shares are of the people who came back; categories when the store has types; older answers fall back', () => {
  const p = M.productJourneyFrom(C, ctx);
  assert.equal(p.full, true); assert.equal(p.hasCategories, true);
  const w = p.rows[0];
  assert.equal(w.name, 'Tour Wedge 56');
  assert.equal(w.cameBack, 420); near(w.backRate, 420 / 1450);
  near(w.next[0].share, 136 / 420);
  assert.equal(w.next[0].medianDays, 28);
  assert.ok(w.next.find(x => x.name === 'Tour Wedge 56').same);
  assert.equal(journeySentence(w), 'First-time Tour Wedge 56 buyers most often buy Range Glove next (136 of 420 who came back), usually within a month.');
  /* floors: under 20 came back, or no pair of 5, says so; a placeholder name is never the subject or the product named */
  assert.equal(journeySentence({ ...w, cameBack: 19 }), TOO_FEW);
  assert.equal(journeySentence({ ...w, next: w.next.map(x => ({ ...x, customers: 4 })) }), 'No next product stands out yet among the 420 who came back.');
  assert.match(journeySentence({ ...w, name: 'Retired product (9277775315221)' }), /^First-time buyers of a product the store no longer lists most often buy Range Glove next/);
  assert.match(journeySentence({ ...w, next: [{ name: 'Retired product (1)', customers: 200, medianDays: 10, same: false }, ...w.next] }), /most often buy Range Glove next/);
  assert.equal(monthWords(28) + '|' + monthWords(41) + '|' + monthWords(200), 'within a month|1 to 2 months later|over 6 months later');
  const c = M.productJourneyFrom(C, ctx, { by: 'category' });
  assert.equal(c.rows[0].name, 'Wedges');
  assert.match(journeySentence(c.rows[0], 'category'), /^People whose first order was Wedges most often buy Gloves next/);
  /* no flow (an answer from before the product flow): the first products with their top 3 next, no shares */
  const { flow, ...prods } = C.journey.products;
  const f = M.productJourneyFrom({ ...C, journey: { ...C.journey, products: prods } }, ctx);
  assert.equal(f.full, false); assert.equal(f.rows[0].cameBack, null); assert.equal(f.rows[0].next[0].share, null);
  assert.equal(journeySentence(f.rows[0]), 'First-time Tour Wedge 56 buyers most often buy Tour Wedge 60 next (92 customers).');
  assert.equal(M.productJourneyFrom({ ...C, journey: { ...C.journey, products: prods } }, ctx, { by: 'category' }).state, 'pending');
});
await ok('nextOfferIdeasFrom: at most four labeled suggestions, each from the numbers, never from a thin sample', () => {
  const r = M.nextOfferIdeasFrom(C, ctx);
  assert.ok(r.ideas.length >= 1 && r.ideas.length <= 4);
  assert.deepEqual(r.ideas.map(i => i.kind), ['cross', 'cross', 'again', 'timing']);
  const x = ideaText(r.ideas[0]);
  assert.equal(x.kind, 'Cross-sell');
  assert.equal(x.title, 'Email first-time Tour Wedge 56 buyers a Range Glove offer around day 25.');
  assert.equal(x.why, '136 of the 420 who came back bought Range Glove in their 2nd order (32%), usually within a month.');
  assert.equal(ideaText({ ...r.ideas[0], offer: 'Eclipse Putter' }).title, 'Email first-time Tour Wedge 56 buyers an Eclipse Putter offer around day 25.');
  /* a top bucket of 0 to 29 days drops "before most 2nd orders land" */
  assert.equal(ideaText({ ...r.ideas[3], day: 7, rangeObj: { from: 0, to: 29 } }).title, 'Send the first come-back email around day 7.');
  /* a retired product is never a suggestion's subject or offer */
  const ret = JSON.parse(JSON.stringify(C));
  ret.journey.products.flow.products[0].name = 'Retired product (1)';
  assert.ok(!M.nextOfferIdeasFrom(ret, ctx).ideas.some(i => /Retired/.test(i.subject || '') || /Retired/.test(i.offer || '')));
  assert.equal(ideaText(r.ideas[2]).title, 'Remind first-time Range Glove buyers to buy it again around day 30.');
  assert.match(ideaText(r.ideas[3]).title, /around day 25, before most 2nd orders land/);
  assert.equal(sendDay(28), 25); assert.equal(sendDay(4), 7); assert.equal(sendDay(null), null);
  /* a thin flow (under 20 came back) gives no product suggestion */
  const thin = JSON.parse(JSON.stringify(C));
  thin.journey.products.flow.products.forEach(p => { p.came_back = 12; });
  assert.ok(!M.nextOfferIdeasFrom(thin, ctx).ideas.some(i => i.kind === 'cross' || i.kind === 'again'));
  /* the win back idea compares 90-day repeat rates among aged buyers (products.first[].repeat_rate against the curve's
     day 90), never a new product against the store's all-time rate */
  const lift = JSON.parse(JSON.stringify(C));
  lift.journey.gap_by_order = []; lift.journey.gap_buckets = [];
  lift.journey.products.flow.products[6].customers = 400;
  lift.journey.products.first[6].repeat_rate = 0.05;
  const w = M.nextOfferIdeasFrom(lift, ctx).ideas.find(i => i.kind === 'lift');
  assert.ok(w, 'a win back idea');
  assert.equal(ideaText(w).title, 'Give first-time Club Cover buyers a reason to come back, such as a Tour Wedge 56 offer.');
  assert.equal(ideaText(w).why, 'Only 5% of first-time Club Cover buyers came back within 90 days, against 17% across the store.');
  /* a new product (no aged 90-day rate) is never called out, however low its all-time return */
  lift.journey.products.first[6].repeat_rate = null;
  assert.ok(!M.nextOfferIdeasFrom(lift, ctx).ideas.some(i => i.kind === 'lift'));
  assert.deepEqual(M.nextOfferIdeasFrom(sampleCustomers(CK), ctx).ideas, []);
});
await ok('storySentence and repeatLead: the page in one paragraph', () => {
  const s = storySentence(0.287, M.repeatTimingFrom(C, ctx), M.productJourneyFrom(C, ctx));
  assert.equal(s, 'About 3 in 10 customers buy again. Most often they come back 30 to 59 days after their first order, and first-time Tour Wedge 56 buyers most often add Range Glove.');
  assert.equal(repeatLead(0.06), '6% of customers buy again.');
  assert.equal(repeatLead(null), '');
  assert.equal(repeatLead(0.97), 'Almost all customers buy again.');
  assert.equal(storySentence(0.3, { ranges: [], series: [{ order: 2, total: 5, counts: [5], top: 0 }] }, { rows: [{ name: 'Retired product (1)', cameBack: 50, next: [{ name: 'Glove', customers: 9 }] }] }), 'About 3 in 10 customers buy again.');
  assert.equal(nth(2) + nth(3) + nth(4) + nth(11) + nth(21), '2nd3rd4th11th21st');
});
await ok('share wording: the count and the share of that order’s buyers ride together in the sentence and the hover', () => {
  assert.equal(peopleShare(312, 761, 2), '312 people, 41% of 2nd-order buyers');
  assert.equal(peopleShare(1, 40, 3), '1 person, 3% of 3rd-order buyers');
  assert.equal(peopleShare(1200, 0, 4), '1,200 people');
  const t = M.repeatTimingFrom(C, ctx);
  /* every bar's hover line carries the count and that order's share (bars stay counts) */
  for (const s of t.series) s.counts.forEach((n, i) => near(s.shares[i], n / s.total));
  assert.match(timingSentence(t), /: 630 people, 23% of 2nd-order buyers\.$/);
});
await ok('retired products: in the flow and the picker as a first product, never offered, never "buy it again", never the next product named', () => {
  const p = M.productJourneyFrom(C, ctx);
  const w52 = p.rows.find(r => r.name === 'Classic Wedge 52');
  assert.ok(w52 && w52.retired, 'the retired product is still a first product, marked');
  assert.ok(!p.rows.find(r => r.name === 'Tour Wedge 56').retired);
  /* its returners mostly buy it again, but the sentence names the top product still sold */
  assert.equal(journeySentence(w52), 'First-time Classic Wedge 52 buyers most often buy Tour Wedge 56 next (30 of 110 who came back), usually 1 to 2 months later.');
  /* Tour Wedge 60's top next product is the retired one: skipped for the next one still sold */
  const w60 = p.rows.find(r => r.name === 'Tour Wedge 60');
  assert.equal(w60.next[0].name, 'Classic Wedge 52'); assert.ok(w60.next[0].retired);
  assert.equal(namedNext(w60).name, 'Tour Wedge 56');
  const ideas = M.nextOfferIdeasFrom(C, ctx).ideas;
  assert.ok(!ideas.some(i => i.offer === 'Classic Wedge 52'), 'never offered');
  assert.ok(!ideas.some(i => i.kind === 'again' && i.subject === 'Classic Wedge 52'), 'never buy it again');
  assert.equal(ideaText(ideas[1]).title, 'Email first-time Tour Wedge 60 buyers a Tour Wedge 56 offer around day 40.');
  /* the name alone marks it on an answer without the worker mark (Lucky's "LGW01 Gold wedge, Carver 01, retired") */
  const live = JSON.parse(JSON.stringify(C));
  for (const r of live.journey.products.flow.products) for (const x of [r, ...r.next]) { if (x.id === 'p_nl_w52') { delete x.retired; x.name = 'LGW01 Gold wedge, Carver 01, retired'; } }
  live.journey.products.flow.products.unshift({ id: 'p_old', name: 'Old Putter, discontinued', customers: 3000, came_back: 300, median_days: 30, next: [{ id: 'p_old', name: 'Old Putter, discontinued', customers: 280, median_days: 20, same: true }, { id: 'p_nl_glove', name: 'Range Glove', customers: 6, median_days: 20, same: false }] });
  const lp = M.productJourneyFrom(live, ctx);
  assert.ok(lp.rows[0].retired && lp.rows.find(r => /LGW01/.test(r.name)).retired);
  assert.ok(noLongerSold({ name: 'Archived hat' }) && !noLongerSold({ name: 'Stryker' }));
  const li = M.nextOfferIdeasFrom(live, ctx).ideas;
  assert.ok(!li.some(i => /retired|discontinued/i.test(i.offer || '')), 'no retired offer');
  assert.ok(!li.some(i => i.kind === 'again' && /discontinued|retired/i.test(i.subject)), 'no buy it again for a retired product');
  assert.equal(journeySentence(lp.rows[0]), 'First-time Old Putter, discontinued buyers most often buy Range Glove next (6 of 300 who came back), usually within a month.');
  /* nothing sold qualifies: the sentence says so instead of naming the retired product */
  assert.equal(journeySentence({ ...lp.rows[0], next: lp.rows[0].next.slice(0, 1) }), 'No next product stands out yet among the 300 who came back.');
  /* the headline paragraph never leads with a retired product */
  assert.doesNotMatch(storySentence(0.3, M.repeatTimingFrom(live, ctx), lp), /Old Putter|LGW01/);
  /* the older first-product flow carries the mark too */
  assert.ok(M.firstProductFlowFrom(C, ctx).rows.find(r => r.name === 'Classic Wedge 52').retired);
});
setReader(null);
done('customers.mjs');
