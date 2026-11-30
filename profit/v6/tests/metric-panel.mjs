// node tests/metric-panel.mjs (from profit/v6). The metric panel's pure parts: which key is which, the tabs, the goal
// sentence, comparison rows, the Change column that adds up, the gap row, the orders strip, the CSV, the address.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL } from './_fixtures.mjs';
import { infoFor, isMetricKey, tabsFor, compareOptions, okCompare, goalText, bulletMax, comparisonRows, withThen, changeAddsUp, signedSum,
  flattenTo, orderStrip, daysToOrder, csvOf, readPanelQuery, writePanelQuery, labelIndexes, plainNote, gapRow, dateWithYear,
  gapSummary, roundTol, fmtSigned, ratioSeries, thinSample, holder, bulletScale, farFromGoal, goalHref, showNum, bucketKind, panelGrain, onDates,
  partsMatch, grainRows, changesByBucket, ratioText, minusSign, winText, axisStep, barLabeler, nudgeMarks, boxesHit, failedPlatforms, wholeOf, colText } from '../pages/metric/logic.js';
import { readFileSync } from 'node:fs';
import { pickerModels, ATTRIBUTION_NAMES, withModel } from '../sources.js';
import { title } from '../defs.js';
import { changeTone } from '../kit/tile.js';
import { niceStep } from '../kit/ember.js';

await ok('every store and attributed key the panel serves is known; others are not', () => {
  for (const k of ['store_sales', 'orders', 'aov', 'store_mer', 'new_customers', 'cac', 'ad_spend', 'new_customer_mer', 'meta_roas', 'google_roas', 'meta_spend', 'tiktok_spend', 'meta_cpa', 'meta_sales']) assert.ok(isMetricKey(k), k);
  for (const k of ['', 'store_mer2', 'bing_roas', 'panel']) assert.equal(isMetricKey(k), false, k);
  assert.deepEqual(infoFor('store_mer').parts, ['store_sales', 'ad_spend']);
  assert.deepEqual(infoFor('meta_roas').parts, ['meta_sales', 'meta_spend']);
  assert.equal(infoFor('google_roas').platform, 'google');
});
await ok('Orders is a tab only for attributed metrics', () => {
  assert.deepEqual(tabsFor(infoFor('store_sales')).map(t => t.id), ['bars', 'comparison', 'breakdown']);
  assert.deepEqual(tabsFor(infoFor('meta_roas')).map(t => t.id), ['bars', 'comparison', 'breakdown', 'orders']);
});
await ok('compare offers only what the metrics layer serves; today reads same hours yesterday', () => {
  assert.deepEqual(compareOptions({ preset: '7d' }).map(o => o.value), ['none', 'previous', 'week', 'year']);
  assert.equal(compareOptions({ preset: 'today' })[1].label, 'Same hours yesterday');
  assert.equal(okCompare('month'), 'previous'); assert.equal(okCompare('week'), 'week'); assert.equal(okCompare('year'), 'year');
});
await ok('the goal sentence: up metrics, cost metrics, no goal', () => {
  assert.equal(goalText(2.0, 2.5, 'store_mer', 'ratio'), '80% of goal, 0.50 to go');
  /* a ratio over goal names both numbers and the gap; never "62.04x over goal" (reads as 62 times the goal) */
  assert.equal(goalText(3.1, 2.5, 'store_mer', 'ratio'), '3.10x against a 2.50x goal (+0.60)');
  assert.equal(goalText(64.54, 2.5, 'store_mer', 'ratio'), '64.54x against a 2.50x goal (+62.04)');
  assert.ok(!/62\.04x/.test(goalText(64.54, 2.5, 'store_mer', 'ratio')));
  assert.equal(farFromGoal(64.54, 2.5, 'store_mer'), true); assert.equal(farFromGoal(3.1, 2.5, 'store_mer'), false);
  assert.equal(goalText(4200, 4000, 'store_sales', 'money'), '$200 over goal');
  assert.equal(goalText(40, 45, 'cac', 'money_precise'), 'Under goal by $5.00, better');
  assert.equal(goalText(50, 45, 'cac', 'money_precise'), 'Over goal by $5.00, worse');
  assert.equal(goalText(50, null, 'cac'), null);
  assert.equal(bulletMax(3.1, 2.5, 'ratio'), 4);
});
await ok('comparison rows line up by position; the change is now minus then', () => {
  const r = comparisonRows([{ date: '2026-11-21', value: 10 }, { date: '2026-11-22', value: 12 }], [{ date: '2026-11-14', value: 8 }, { date: '2026-11-15', value: null }]);
  assert.deepEqual(r.map(x => x.change), [2, null]);
  assert.equal(r[0].thenDate, '2026-11-14');
});
await ok('the Change column adds up to the header change, minus rows counted against', () => {
  const now = [{ id: 'gross', value: 100 }, { id: 'discounts', value: 20, negative: true }, { id: 'shipping', value: 5 }];
  const then = [{ id: 'gross', value: 80 }, { id: 'discounts', value: 10, negative: true }, { id: 'returns', value: 3, negative: true }];
  const rows = withThen(now, then);
  assert.equal(signedSum(now), 85);
  assert.equal(changeAddsUp(rows, 85 - (80 - 10 - 3)), true);
  assert.equal(rows.find(r => r.id === 'returns').value, null);
  assert.equal(rows.find(r => r.id === 'discounts').change, -10);
  assert.equal(withThen(now, null)[0].change, null);
});
await ok('flatten a campaign tree to ad sets or ads, keeping the parent name', () => {
  const tree = [{ id: 'c1', name: 'Camp', children: [{ id: 's1', name: 'Set', children: [{ id: 'a1', name: 'Ad' }] }] }];
  assert.deepEqual(flattenTo(tree, 1).map(r => [r.id, r.parent]), [['s1', 'Camp']]);
  assert.deepEqual(flattenTo(tree, 2).map(r => [r.id, r.parent]), [['a1', 'Set']]);
});
await ok('the gap row lands a tree table on its total; ratios are never summed', () => {
  const g = gapRow([{ spend: 20, revenue: 0, purchases: 0 }], { spend: 20, revenue: 1493, purchases: 16, roas: 70 }, ['spend', 'revenue', 'purchases']);
  assert.deepEqual(g, { spend: 0, revenue: 1493, purchases: 16 });
  assert.equal(gapRow([{ spend: 10 }], { spend: 10 }, ['spend']), null);
});
await ok('orders strip: count, new vs returning, days from click in bands', () => {
  const s = orderStrip([{ isNew: true, date: '2026-11-27', clickDate: '2026-11-27' }, { isNew: false, date: '2026-11-27', clickDate: '2026-11-20' }, { isNew: false, date: '2026-11-27' }]);
  assert.equal(s.count, 3); assert.equal(s.isNew, 1); assert.equal(s.returning, 2); assert.equal(s.unknown, 1);
  assert.deepEqual(s.bands.map(b => b.count), [1, 1, 0, 0, 0]);
  assert.deepEqual(s.bands.map(b => b.label), ['Same day', '1 to 7', '8 to 30', '31 to 90', '90+']);
  assert.equal(s.manyOld, false);
  assert.equal(daysToOrder({ date: '2026-11-28T10:00:00', clickDate: '2025-11-28' }), 365);
  assert.equal(dateWithYear('2025-11-28', '2026-11-28'), 'Nov 28, 2025');
  assert.equal(dateWithYear('2026-11-20', '2026-11-28'), 'Nov 20');
});
await ok('CSV says what it is, then the rows, quoted where needed', () => {
  const t = csvOf({ title: 'Store MER', brand: 'Northlake Golf', window: 'Last 7 days, Nov 21 to 27', source: 'Shopify' }, [{ label: 'Date', get: r => r.d }, { label: 'Value', get: r => r.v }], [{ d: '2026-11-21', v: 3.1 }, { d: 'a,b', v: null }]);
  const lines = t.split('\n');
  assert.equal(lines[0], 'Metric,Store MER');
  assert.ok(lines.includes('"a,b",'));
});
await ok('the panel keys round trip in the address and leave other keys alone', () => {
  const q = writePanelQuery('panel=store_mer&by=campaign', { view: 'breakdown', cmp: 'year', model: null });
  assert.deepEqual(readPanelQuery(q), { panel: 'store_mer', view: 'breakdown', cmp: 'year', model: null, by: null });
  assert.ok(q.includes('by=campaign'));
  assert.equal(readPanelQuery(writePanelQuery(q, { view: null })).view, null);
});
await ok('labels go on the highest, the lowest and the last bar, once each', () => {
  assert.deepEqual(labelIndexes([{ value: 3 }, { value: 9 }, { value: 1 }, { value: 4 }]).sort(), [1, 2, 3]);
  assert.deepEqual(labelIndexes([]), []);
});
await ok('a raw worker answer never reaches the screen', () => {
  assert.equal(plainNote('{"model":"x","brands":[{"a":1'), 'The read did not answer in full.');
  assert.equal(plainNote('Meta: {"a":1}. The store read says $10; the platforms say $9'), 'Meta: the read did not answer in full. The store read says $10; the platforms say $9');
  assert.equal(plainNote('Shopify has not synced 2 of 7 days yet'), 'Shopify has not synced 2 of 7 days yet');
});
await ok('on the sample world, the panel keys read a Metric with a source, window and as-of', async () => {
  await useFixtures(); const M = await import('../metrics.js');
  for (const k of ['store_sales', 'store_mer', 'ad_spend', 'meta_roas']) {
    const m = await M.metric(k, NL, null, { compare: 'previous' });
    assert.ok(m.source && m.window && (m.asOf || m.state !== 'ok'), k);
    if (infoFor(k).parts) assert.equal(m.breakdown.kind, 'formula', k);
  }
});

await ok('a row missing from a compare read that was not whole is blank, not zero', () => {
  const r = withThen([{ id: 'meta', value: 851 }], [], { whole: false });
  assert.equal(r[0].then, null); assert.equal(r[0].change, null);
  assert.equal(withThen([{ id: 'meta', value: 851 }], [], { whole: true })[0].change, 851);
});

await ok('very old clicks get their own band and a line when over a quarter', () => {
  const o = d => ({ date: '2026-11-27', clickDate: d });
  const s = orderStrip([o('2026-11-27'), o('2026-11-10'), o('2024-07-05'), o('2026-09-15')]);
  assert.deepEqual(s.bands.map(b => b.count), [1, 0, 1, 1, 1]);
  assert.equal(s.old, 2); assert.equal(s.manyOld, true);
});
await ok('the bullet scale is capped near the goal so the goal tick keeps its place; past the top is "over"', () => {
  const far = bulletScale(64.54, 2.5, null, 'ratio');
  assert.equal(far.max, 5); assert.equal(far.over, true);
  const near = bulletScale(3.1, 2.5, 1.8, 'ratio');
  assert.equal(near.max, 4); assert.equal(near.over, false);
  assert.equal(bulletScale(2, 2.5, 3, 'ratio').max, 4);   // break-even above goal widens the scale
  assert.equal(bulletScale(0, 0, null, 'ratio').max, 1);
});
await ok('the gap row says what it is, its share, and warns over 2%; a negative gap is never "ads now off"', () => {
  const tot = { spend: 23, revenue: 1493, purchases: 16 };
  const g = gapRow([{ spend: 23, revenue: 0, purchases: 0 }], tot, ['spend', 'revenue', 'purchases']);
  const s = gapSummary(g, tot, { platform: 'Meta' });
  assert.equal(s.level, 'warn'); assert.equal(s.key, 'revenue');
  assert.equal(s.text, 'Not matched $1,493 (100% of sales)');
  assert.ok(/ads now off/.test(s.why));
  const small = gapSummary({ spend: 0, revenue: 10, purchases: 0 }, { spend: 500, revenue: 1000, purchases: 20 });
  assert.equal(small.level, 'small'); assert.equal(small.text, 'Not matched $10 (1% of sales)');
  const neg = gapSummary({ spend: -40, revenue: 0, purchases: 0 }, { spend: 400, revenue: 900, purchases: 9 });
  assert.equal(neg.negative, true); assert.ok(neg.text.startsWith('Rows over the total \u2212$40'));
  assert.ok(!/ads now off/i.test(neg.why));
  assert.equal(gapSummary(null, tot).level, 'none');
});
await ok('signed labels use one minus glyph and never print -$0; the tolerance follows the rounding', () => {
  /* the one number rule: under $1,000 cents at full size, $1,000 and up no cents, ratios 2 decimals */
  assert.equal(fmtSigned(-0, 'money'), '$0.00'); assert.equal(fmtSigned(-0.001, 'money'), '$0.00');
  assert.equal(fmtSigned(-5, 'money'), '\u2212$5.00'); assert.equal(fmtSigned(5, 'money', {}, { plus: true }), '+$5.00');
  assert.equal(fmtSigned(13149.94, 'money_precise'), '$13,150'); assert.equal(fmtSigned(2.6875, 'ratio'), '2.69x');
  assert.equal(showNum(35.12, 'money'), '$35.12'); assert.equal(showNum(10714.38, 'money'), '$10,714'); assert.equal(showNum(1039, 'count'), '1,039');
  assert.equal(fmtSigned(null, 'money'), '');
  assert.equal(roundTol(0), 0.01); assert.equal(roundTol(10), 0.06);
});
await ok('a ratio\'s compare days come from its parts, day by day', () => {
  const r = ratioSeries([{ date: 'a', value: 100 }, { date: 'b', value: 50 }, { date: 'c', value: 10 }], [{ date: 'a', value: 20 }, { date: 'b', value: 0 }, { date: 'c', value: null }]);
  assert.deepEqual(r.map(x => x.value), [5, null, null]);
  assert.equal(ratioSeries([{ value: 1 }], []), null); assert.equal(ratioSeries(null, null), null);
});
await ok('thin sample: under 50 new customers carries the chip', () => {
  assert.equal(thinSample('new_customers', { value: 34 }), 34);
  assert.equal(thinSample('new_customers', { value: 80 }), null);
  assert.equal(thinSample('cac', { breakdown: { rows: [{ id: 'ad_spend', value: 900 }, { id: 'new_customers', value: 12 }] } }), 12);
  assert.equal(thinSample('store_mer', { value: 3 }), null);
});
await ok('opening a second panel: the first panel closing never clears the second (the part click bug)', () => {
  /* openMetric takes the new state, then openPanel closes the old panel, whose onClose releases its own state */
  const o = holder();
  const merSt = o.take({ key: 'store_mer' });
  const salesSt = o.take({ key: 'store_sales' });   // a part click opens the next panel
  assert.equal(o.release(merSt), false);             // the old panel's onClose runs now
  assert.equal(o.get(), salesSt);                    // the new panel still has its state, so .mx-hd renders
  assert.equal(o.release(salesSt), true); assert.equal(o.get(), null);
});
await ok('"Set a goal" links to the brand settings', () => {
  assert.equal(goalHref('northlake-golf'), '#/brand/northlake-golf/settings/index?section=goals');
  assert.equal(goalHref(null), null);
});

await ok('the Bars tab grain follows the range: hour, day, day/week, week/month; a key that cannot bucket stays by day', () => {
  const W = (from, to) => ({ from, to });
  const mer = infoFor('store_mer');
  assert.equal(panelGrain(W('2026-11-28', '2026-11-28'), null, mer, { hourly: true }).grain, 'hour');
  assert.equal(panelGrain(W('2026-11-28', '2026-11-28'), null, infoFor('aov')).grain, 'day');   // no hourly read: one bar
  assert.equal(panelGrain(W('2026-11-22', '2026-11-28'), null, mer).grain, 'day');
  const g60 = panelGrain(W('2026-09-30', '2026-11-28'), null, mer);
  assert.equal(g60.grain, 'day'); assert.deepEqual(g60.toggle, ['day', 'week']);
  const g90 = panelGrain(W('2026-08-31', '2026-11-28'), null, mer);
  assert.equal(g90.grain, 'week'); assert.equal(panelGrain(W('2026-08-31', '2026-11-28'), 'day', mer).grain, 'day');
  assert.equal(panelGrain(W('2025-11-29', '2026-11-28'), null, infoFor('store_sales')).grain, 'month');
  /* meta_cpa has no purchases part: it cannot be bucketed, so 90 days stay by day with no toggle */
  const cpa = panelGrain(W('2026-08-31', '2026-11-28'), null, infoFor('meta_cpa'));
  assert.equal(cpa.grain, 'day'); assert.equal(cpa.toggle, null);
  assert.equal(bucketKind(infoFor('ad_spend')), 'sum'); assert.equal(bucketKind(infoFor('meta_sales')), 'sum');
  assert.equal(bucketKind(infoFor('meta_roas')), 'ratio'); assert.equal(bucketKind(infoFor('new_customer_mer')), null);
});
await ok('week bars: sums add up, a ratio is its parts per week (never a mean of daily ratios), the compare lands by position', () => {
  const days = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24'];
  const sales = days.map((d, i) => ({ date: d, value: 100 * (i + 1) }));
  const spend = days.map((d, i) => ({ date: d, value: i === 0 ? 900 : 10 }));
  const prevDays = days.map((d, i) => '2026-11-0' + (i + 1));
  const salesC = prevDays.map(d => ({ date: d, value: 50 }));
  const s = grainRows({ grain: 'week', kind: 'sum', series: sales, compare: salesC, from: days[0], to: days[8] });
  assert.deepEqual(s.rows.map(r => [r.key, r.value, r.full]), [['2026-11-16', 2800, true], ['2026-11-23', 1700, false]]);
  assert.deepEqual(s.cmp.map(r => r.value), [350, 100]);
  const r = grainRows({ grain: 'week', kind: 'ratio', top: sales, bottom: spend, topC: salesC, bottomC: salesC.map(p => ({ ...p, value: 25 })), from: days[0], to: days[8] });
  assert.equal(r.rows[0].value, 2800 / 960);                          // not the mean of the seven daily ratios
  assert.deepEqual(r.cmp.map(x => x.value), [2, 2]);
  assert.equal(grainRows({ grain: 'day', kind: 'sum', series: sales }).rows.length, 9);
  assert.deepEqual(onDates([{ date: 'x', value: 1 }, { date: 'y', value: 2 }], ['a']), [{ date: 'a', value: 1, then: 'x' }]);
  assert.equal(partsMatch(sales, spend, 4500 / 980), true); assert.equal(partsMatch(sales, spend, 2), false);
  assert.deepEqual(Object.keys(changesByBucket({ '2026-11-18': [1], '2026-11-24': [2, 3] }, 'week')), ['2026-11-16', '2026-11-23']);
});

await ok('review round 2: ratios at 2 decimals, minus glyph, one window line, 2+ ticks, one label precision', () => {
  assert.equal(ratioText('Sale goal 2.6x'), 'Sale goal 2.60x'); assert.equal(ratioText('4x'), '4.00x'); assert.equal(ratioText('MER goal 2.5x · Break-even 1.5x'), 'MER goal 2.50x · Break-even 1.50x');
  assert.equal(ratioText('$1,200 and 3 dots'), '$1,200 and 3 dots');
  assert.equal(minusSign('-47%'), '−47%'); assert.equal(minusSign('Nov-28'), 'Nov-28');
  assert.equal(winText({ label: 'Last 7 days', dates: 'Nov 22 to Nov 28' }), 'Last 7 days: Nov 22 to Nov 28');
  assert.equal(winText({ label: 'Dec 1, 2025 to Nov 28, 2026', dates: 'Dec 1, 2025 to Nov 28, 2026' }), 'Dec 1, 2025 to Nov 28, 2026');
  for (const mx of [2.2, 3.9, 115, 14136, 0.8]) { const st = axisStep(mx, niceStep); assert.ok(Math.floor((mx - 1e-9) / st) >= 2, 'ticks under ' + mx); }
  const L = barLabeler(408400, 'money'); assert.equal(L(362000), '$362K'); assert.equal(L(408400), '$408K');
  const L2 = barLabeler(40840, 'money'); assert.equal(L2(36200), '$36.2K'); assert.equal(L2(40840), '$40.8K');
  assert.equal(barLabeler(5, 'ratio', 'fb'), 'fb');
});
await ok('mark names are nudged apart; a value label touching one is caught', () => {
  const m = nudgeMarks([{ y: 100 }, { y: 104 }], { gap: 15, top: 0, bottom: 200 });
  assert.ok(Math.abs(m[0].ty - m[1].ty) >= 15);
  const b = nudgeMarks([{ y: 198 }, { y: 199 }], { gap: 15, top: 0, bottom: 195 });
  assert.ok(Math.max(b[0].ty, b[1].ty) <= 195 && Math.abs(b[0].ty - b[1].ty) >= 15);
  assert.equal(boxesHit([0, 0, 10, 10], [5, 5, 20, 20]), true); assert.equal(boxesHit([0, 0, 10, 10], [30, 30, 40, 40]), false);
});
await ok('a platform whose spend read failed makes the total Incomplete (Home rule)', () => {
  assert.deepEqual(failedPlatforms([{ id: 'meta', state: 'error' }, { id: 'google', state: 'ok' }]), ['Meta']);
  assert.deepEqual(failedPlatforms([{ id: 'meta', state: 'ok' }]), []);
});

/* ---------- the chart decisions applied to the panel (review.json section rules) ---------- */
const SRC = readFileSync(new URL('../pages/metric/index.js', import.meta.url), 'utf8');
const BARS = readFileSync(new URL('../pages/metric/bars.js', import.meta.url), 'utf8');
const CSS = readFileSync(new URL('../pages/metric/styles.js', import.meta.url), 'utf8');
await ok('rule 5: a money column with $1,000 or more prints whole dollars all the way down', () => {
  assert.equal(wholeOf([12.5, 2775], 'money'), true);
  assert.equal(wholeOf([12.5, 999.99], 'money'), false);
  assert.equal(wholeOf([-1200, 3], 'money_precise'), true);
  assert.equal(wholeOf([2.5, 4000], 'ratio'), false);
  assert.equal(colText(676.4, 'money', { whole: true }), '$676');
  assert.equal(colText(676.4, 'money', { whole: false }), '$676.40');
  assert.equal(showNum(2775.4, 'money'), '$2,775');
  assert.ok(/^\u2212\$12$/.test(fmtSigned(-12.4, 'money', { whole: true })));
});
await ok('rule 1: the panel uses the one name per metric, never the old ones', () => {
  assert.equal(title('cac'), 'Cost per new customer');
  for (const old of ['Cost per sale', "'Credited sales'", 'Running MER', 'running MER']) assert.ok(!SRC.includes(old), old);
  assert.ok(SRC.includes("withModel('ROAS'") && SRC.includes("withModel('CPA'"), 'ROAS and CPA columns name their model');
  assert.equal(withModel('CPA', 'tw_pixel', 'meta'), 'CPA, Last click');
  assert.equal(withModel('ROAS', 'platform', 'meta'), 'ROAS, Meta');
  assert.ok(SRC.includes("'Store MER so far'"));
});
await ok('rule 4: the panel picker lists the rule 4 names, platform rows only on their own page', () => {
  assert.ok(SRC.includes('pickerModels(S.info.platform'));
  assert.ok(!/modelsOn\(|modelsFor\(/.test(SRC));
  const rows = pickerModels('meta', null);
  assert.deepEqual(rows.map(r => r.label), ATTRIBUTION_NAMES);
  assert.equal(rows.find(r => r.label === 'Meta').id, 'platform');
  assert.equal(rows.find(r => r.label === 'Google').disabled, true);
});
await ok('rules 2 and 3: every bar is the kit bar; flat, compare gray behind, no red or green bars', () => {
  assert.ok(BARS.includes("from '../../kit/bar.js'") && BARS.includes('columnMarkup('), 'day bars draw through the kit column');
  assert.ok(!/linearGradient|url\(#\$\{id\}g\)|mx-out/.test(BARS), 'no gradient, no hollow outline for the compare');
  assert.ok(/kind: under \? 'miss' : 'data'/.test(BARS), 'a missed goal is an outline');
  assert.ok(SRC.includes('hbar({') && !SRC.includes("background: 'var(--good)'") && !SRC.includes("background: 'var(--bad)'"));
  assert.ok(!/ember-500\);? *\}/.test(CSS.replace(/button\.mx-part[^\n]*/g, '')), 'no ember-500 bar fills left');
  assert.ok(!/\.mx-gap[^\n]*var\(--(good|bad)\)/.test(CSS) && !/\.mx-wf[^\n]*var\(--bad\)/.test(CSS), 'bars are never red or green');
  assert.ok(SRC.includes('changeChip({ key: m.key'), 'the header chip is the shared tile chip');
  assert.equal(changeTone('cac', 0.1), 'bad'); assert.equal(changeTone('store_mer', -0.1), 'bad'); assert.equal(changeTone('ad_spend', 0.3), 'flat');
});
await ok('rule 7: no placeholder cards for reads that do not exist', () => {
  assert.ok(!SRC.includes('notConnected('), 'not connected placeholders are hidden until wired');
  for (const t of ['Sales by region', 'Order value spread', 'New customers by source', 'Age, gender, placement']) assert.ok(!SRC.includes(t), t);
});

await ok('Today by hour: Store MER one day draws Store sales, Ad spend and Store MER so far as three rows, each with its own scale', () => {
  assert.ok(SRC.includes("m.key === 'store_mer' ? spendRow(d, c,"), 'an Ad spend row sits between the sales bars and Store MER so far');
  assert.ok(/function spendRow[\s\S]*?mer: null/.test(SRC), 'the spend row is its own chart, never a second axis');
  assert.ok(SRC.includes("bucketTick(i, 'hour')"), 'Store MER so far uses the same hour labels as the bars');
  assert.ok(SRC.includes("m.key === 'ad_spend' ? (d.spendSource || d.source)"), 'the Ad spend hourly chip names the spend source, not the sales source');
  assert.ok(!SRC.includes('stateLine('), 'the scope is said once, in the footer chip');
});

done('metric-panel');
