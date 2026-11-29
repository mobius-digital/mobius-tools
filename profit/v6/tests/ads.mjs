// node tests/ads.mjs (from profit/v6). The Ads page's pure parts: the tree filter and search, group by ads,
// the remainder row that makes rows add up to the total, the role word, enough data, presets, Google shapes.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { deliveryOf, statusCounts, matches, filterTree, flattenAds, remainderRow, sumRows, derive, withShares, roleOf, enoughData,
  META_PRESETS, presetById, googleRows, byType, termRows, termSplit, parsePageQuery, pageQuery, googleType,
  levelRows, levelCounts, reconcile, salesSpendDays, chartDays, compareFrom, trackingWords, phoneOrder, grainDays, hoursFromCum, isPlatformEvent, zeroResult } from '../pages/ads/model.js';
import { readFileSync } from 'node:fs';

const tree = [
  { id: 'c1', name: 'BFCM 2026', status: 'ACTIVE', spend: 600, revenue: 1500, purchases: 30, children: [
    { id: 's1', name: 'New people', status: 'ACTIVE', spend: 400, revenue: 900, purchases: 20, children: [
      { id: 'a1', name: '429-3 Range test', status: 'ACTIVE', spend: 300, revenue: 700, purchases: 15 },
      { id: 'a2', name: '1429 Bundle', status: 'PAUSED', spend: 100, revenue: 200, purchases: 5 }] },
    { id: 's2', name: 'Past buyers', status: 'PAUSED', spend: 200, revenue: 600, purchases: 10, children: [
      { id: 'a3', name: 'Gift card', status: 'PAUSED', spend: 200, revenue: 600, purchases: 10 }] }] },
  { id: 'c2', name: 'Giveaway', status: 'PAUSED', objective: 'leads', spend: 100, leads: 200, revenue: 0, purchases: 0, children: null },
];

await ok('delivery words for Meta and Google statuses', () => {
  assert.equal(deliveryOf('ACTIVE'), 'Live'); assert.equal(deliveryOf('ENABLED'), 'Live'); assert.equal(deliveryOf('PAUSED'), 'Off');
  assert.equal(deliveryOf('CAMPAIGN_PAUSED'), 'Off'); assert.equal(deliveryOf(null), null);
  assert.deepEqual(statusCounts(tree), { all: 2, Live: 1, Scheduled: 0, Off: 1 });
});
await ok('search by name, and a card number matches only that number', () => {
  assert.ok(matches('429-3 Range test', '429')); assert.ok(!matches('1429 Bundle', '429')); assert.ok(matches('1429 Bundle', 'bund')); assert.ok(matches('x', ''));
});
await ok('filter keeps the parents of a match, and a status tab keeps matching rows', () => {
  const f = filterTree(tree, { q: '429' });
  assert.equal(f.length, 1); assert.equal(f[0].children.length, 1); assert.deepEqual(f[0].children[0].children.map(a => a.id), ['a1']);
  const off = filterTree(tree, { status: 'Off' });
  assert.deepEqual(off.map(c => c.id), ['c1', 'c2']);
  assert.deepEqual(off[0].children.map(s => s.id), ['s1', 's2']);
  assert.deepEqual(off[0].children[0].children.map(a => a.id), ['a2']);
  assert.equal(tree[0].children[0].children.length, 2, 'input untouched');
});
await ok('group by ads flattens with the parent names', () => {
  const a = flattenAds(tree);
  assert.equal(a.length, 3); assert.equal(a[0].campaignName, 'BFCM 2026'); assert.equal(a[2].adsetName, 'Past buyers');
});
await ok('the remainder row makes rows add up to the total', () => {
  const total = { spend: 750, revenue: 1600, purchases: 32 };
  const rem = remainderRow(tree, total);
  assert.deepEqual([rem.spend, rem.revenue, rem.purchases], [50, 100, 2]);
  const sum = sumRows([...tree, rem], ['spend', 'revenue', 'purchases']);
  assert.deepEqual(sum, total);
  assert.equal(remainderRow(tree, { spend: 700, revenue: 1500, purchases: 30 }), null, 'nothing left over, no row');
});
await ok('lead rows carry cost per lead and no ROAS; shares sum to one inside a parent', () => {
  const d = tree.map(derive);
  assert.equal(d[1].lead, true); assert.equal(d[1].cpl, 0.5); assert.equal(d[1].roasShown, null);
  const s = withShares(d);
  assert.ok(Math.abs(s[0].share + s[1].share - 1) < 1e-9);
  assert.ok(Math.abs(s[0].children[0].share - 400 / 600) < 1e-9);
});
await ok('role word from first and last click', () => {
  assert.equal(roleOf(500, 100), 'Opener'); assert.equal(roleOf(100, 500), 'Closer'); assert.equal(roleOf(100, 110), 'Both'); assert.equal(roleOf(null, null), null); assert.equal(roleOf(0, 0), null);
});
await ok('enough data: 2x goal cost and 3 days', () => {
  assert.equal(enoughData({ spend: 100, days: 5 }, 40).words, 'Ready to read');
  assert.equal(enoughData({ spend: 100, days: 2 }, 40).words, 'Day 2 of 3');
  assert.equal(enoughData({ spend: 40, days: 5 }, 40).words, '50% of 2x goal spent');
  assert.equal(enoughData({ spend: 40 }, null).ready, null);
});
await ok('every preset names columns, the Page book six are there', () => {
  for (const id of ['performance', 'truth', 'delivery', 'creative', 'funnel', 'leads', 'budget', 'audience']) assert.ok(presetById(id).columns.length > 2, id);
  assert.equal(presetById('nope').id, 'performance');
  assert.ok(META_PRESETS.every(p => !new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(p.text + (p.missing || ''))));
});
await ok('Google rows, by type adds up, search term split', () => {
  const rows = googleRows([{ id: 1, name: 'Brand', type: 'SEARCH', spend: 100, clicks: 50, impressions: 1000, conversions: 4, value: 300 },
    { id: 2, name: 'PMax', type: 'PERFORMANCE_MAX', spend: 60, clicks: 10, impressions: 4000, conversions: 0, value: 0 },
    { id: 3, name: 'Generic', type: 'SEARCH', spend: 40, clicks: 20, impressions: 500, conversions: 1, value: 50 }]);
  assert.equal(rows[0].roas, 3); assert.equal(rows[1].cpa, null);
  const t = byType(rows);
  assert.deepEqual(t.map(r => [r.name, r.spend]), [['Search', 140], ['Performance Max', 60]]);
  assert.equal(t.reduce((s, r) => s + r.spend, 0), 200);
  assert.equal(googleType('DEMAND_GEN'), 'Demand Gen');
  const sp = termSplit(termRows([{ term: 'a', spend: 10, conversions: 1 }, { term: 'b', spend: 5, conversions: 0 }, { term: 'c', spend: 2 }]));
  assert.deepEqual(sp, { sold: { count: 1, spend: 10 }, none: { count: 2, spend: 7 } });
});
await ok('the page keys ride in the address beside the kit keys', () => {
  const q = pageQuery({ preset: 'truth', group: 'ads', q: '429' }, 'by=campaign&panel=x');
  const p = parsePageQuery(q);
  assert.deepEqual([p.preset, p.group, p.q], ['truth', 'ads', '429']);
  assert.ok(q.includes('by=campaign') && q.includes('panel=x'));
  assert.ok(!pageQuery({ preset: 'performance', group: 'tree' }, '').length, 'defaults are left out');
});

await ok('the Ads routes are in the router BUILT list, so the page opens in the app', () => {
  const src = readFileSync(new URL('../router.js', import.meta.url), 'utf8');
  const m = /export const BUILT = new Set\(\[([^\]]*)\]\)/.exec(src);
  assert.ok(m, 'BUILT found');
  const keys = m[1].split(',').map(x => x.trim().replace(/^'|'$/g, ''));
  for (const k of ['ads/meta', 'ads/google', 'ads/tiktok', 'ads/amazon']) assert.ok(keys.includes(k), k);
});
await ok('tab counts equal the rows shown, at every level', () => {
  for (const level of ['campaign', 'adset', 'ad']) {
    const n = levelCounts(tree, { level });
    for (const s of ['Live', 'Off']) assert.equal(levelRows(tree, { status: s, level }).length, n[s], level + ' ' + s);
    assert.equal(levelRows(tree, { level }).length, n.all);
  }
  assert.deepEqual(levelCounts(tree, { level: 'adset' }), { all: 2, Live: 1, Scheduled: 0, Off: 1 });
  assert.deepEqual(levelCounts(tree, { level: 'ad' }), { all: 3, Live: 1, Scheduled: 0, Off: 2 });
  assert.deepEqual(levelRows(tree, { status: 'Off', level: 'adset' }).map(r => r.id), ['s2']);
  assert.equal(levelCounts(tree, { level: 'ad', q: 'gift' }).all, 1);
});
await ok('reconcile reads the listed rows only: no false check when a remainder exists', () => {
  const total = { spend: 750, revenue: 1600 };
  const rem = remainderRow(tree, total, ['spend', 'revenue']);
  const r = reconcile([...tree, rem], total);
  assert.equal(r.state, 'warn'); assert.equal(r.rem.spend, 50);
  assert.ok(Math.abs(r.share - 50 / 750) < 1e-9);
  assert.equal(reconcile(tree, { spend: 700, revenue: 1500 }).state, 'ok');
  assert.equal(reconcile(tree, { spend: 720, revenue: 1500 }).state, 'remainder', 'under 5% of spend is not a warning');
});
await ok('the needed line leaves lead campaigns out', () => {
  const series = [{ date: 'd1', spend: 100, camps: { c1: 60, c2: 40 } }, { date: 'd2', spend: 50, camps: { c1: 50 } }];
  assert.deepEqual(salesSpendDays(series, tree).map(d => d.value), [60, 50]);
  assert.equal(salesSpendDays([{ date: 'd1', spend: 100 }], tree), null, 'no daily split, no needed line');
  assert.deepEqual(salesSpendDays([{ date: 'd1', spend: 100 }], [tree[0]]).map(d => d.value), [100], 'no lead campaigns: spend as is');
  const days = chartDays({ spend: [{ date: 'd1', value: 100 }], sales: [{ date: 'd1', value: 120 }], roas: [{ date: 'd1', value: 1.2 }], salesSpend: [{ date: 'd1', value: 60 }] });
  assert.equal(days[0].salesSpend, 60); assert.equal(days[0].roas, 2);
  assert.equal(chartDays({ spend: [{ date: 'd1', value: 100 }], leadSpend: true })[0].salesSpend, null);
});
await ok('compare, tracking and phone order facts', () => {
  const c = compareFrom(12, 10); assert.equal(c.value, 10); assert.ok(Math.abs(c.deltaPct - 0.2) < 1e-9); assert.equal(c.better, true);
  assert.equal(compareFrom(5, null), null);
  assert.equal(trackingWords({ platformPurchases: 10, purchases: 6 }).value, 'Meta saw 10 purchases, Triple Whale 6 (Meta 1.67x)');
  assert.equal(trackingWords({ purchases: 6 }), null);
  assert.deepEqual(phoneOrder(['delivery', 'budget', 'spend', 'roas']), ['spend', 'roas', 'delivery', 'budget']);
});

await ok('the chart grain: weeks sum their days, ROAS per week is its parts, the compare sums on the same weeks', () => {
  const days = [];
  for (let i = 0; i < 14; i++) { const d = new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10); days.push({ date: d, spend: 100, salesSpend: i < 7 ? 100 : 50, sales: i < 7 ? 200 : 300, roas: null, compareSales: 10 }); }
  const w = grainDays(days, 'week', { from: days[0].date, to: days[13].date });
  assert.equal(w.length, 2); assert.equal(w[0].date, '2026-11-16'); assert.equal(w[0].spend, 700); assert.equal(w[0].sales, 1400);
  assert.equal(w[0].roas, 2); assert.equal(w[1].roas, 2100 / 350, 'sales over sales campaign spend, not a mean of daily ROAS');
  assert.equal(w[0].compareSales, 70); assert.ok(w.every(b => b.full));
  const cut = grainDays(days.slice(2), 'week', { from: days[2].date, to: days[13].date });
  assert.equal(cut[0].full, false); assert.equal(cut[0].days, 5);
  assert.equal(grainDays(days, 'day').length, 14);
  assert.equal(grainDays(days, 'month').length, 1);
});
await ok('Meta spend by hour from the running totals', () => {
  assert.deepEqual(hoursFromCum([10, 25, 25, 60.5]), [10, 15, 0, 35.5]);
  assert.deepEqual(hoursFromCum(null), []);
});
await ok('change lists: the platform logged it vs a person or the app did', () => {
  assert.equal(isPlatformEvent('Meta', 'Meta'), true); assert.equal(isPlatformEvent(null, 'Meta'), true); assert.equal(isPlatformEvent('', 'Google'), true);
  assert.equal(isPlatformEvent('Sam Rivera', 'Meta'), false); assert.equal(isPlatformEvent('Claude Code (Cole) in the app', 'Meta'), false);
  assert.equal(isPlatformEvent('pat', 'Google'), false);
});
await ok('zero result rows: spent with no sales or no conversions, never lead or remainder rows', () => {
  assert.equal(zeroResult({ spend: 10.81, conversions: 0 }, 'conversions'), true);
  assert.equal(zeroResult({ spend: 0, conversions: 0 }, 'conversions'), false);
  assert.equal(zeroResult({ spend: 50, purchases: 0, lead: true }), false);
  assert.equal(zeroResult({ spend: 50, purchases: 0, level: 'remainder' }), false);
  assert.equal(zeroResult({ spend: 50, purchases: 2 }), false);
});
await ok('grain and the change toggle ride in the address', () => {
  const p = parsePageQuery(pageQuery({ grain: 'day', chg: 'all' }, ''));
  assert.equal(p.grain, 'day'); assert.equal(p.chg, 'all');
  assert.equal(parsePageQuery('grain=year').grain, null); assert.equal(parsePageQuery('').chg, 'team');
});

done('ads');
