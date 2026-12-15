// node tests/ads.mjs (from profit/v6). The Ads page's pure parts: the tree filter and search, group by ads,
// the remainder row that makes rows add up to the total, the role word, enough data, presets, Google shapes.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { deliveryOf, statusCounts, matches, filterTree, flattenAds, remainderRow, sumRows, derive, withShares, roleOf, enoughData,
  META_PRESETS, presetById, googleRows, byType, termRows, termSplit, parsePageQuery, pageQuery, googleType,
  levelRows, levelCounts, reconcile, salesSpendDays, chartDays, compareFrom, trackingWords, phoneOrder, grainDays, hoursFromCum, isPlatformEvent, zeroResult,
  typeRowOf, searchSplit, tileSeries, placementRows, retentionPoints, medianCurve, fadeRead, fadeWords, spansFrom, adChanges, attrRows, AD_MODEL_ROWS, sumDays, setShareRows, goalRead, sheetTiles, setCard, funnelRoute } from '../pages/ads/model.js';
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
  assert.equal(presetById('truth').label, 'Meta vs pixel', 'the Truth check card is a column preset named Meta vs pixel');
  assert.deepEqual(presetById('truth').columns, ['spend', 'platformPurchases', 'pixelPurchases', 'purchaseGap']);
  assert.equal(presetById('nope').id, 'performance');
  assert.ok(META_PRESETS.every(p => !new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(p.text + (p.missing || ''))));
});
await ok('Google rows, by type adds up, search term split', () => {
  const rows = googleRows([{ id: 1, name: 'Brand', type: 'SEARCH', spend: 100, clicks: 50, impressions: 1000, conversions: 4, value: 300 },
    { id: 2, name: 'PMax', type: 'PERFORMANCE_MAX', spend: 60, clicks: 10, impressions: 4000, conversions: 0, value: 0 },
    { id: 3, name: 'Generic', type: 'SEARCH', spend: 40, clicks: 20, impressions: 500, conversions: 1, value: 50 }]);
  assert.equal(rows[0].roas, 3); assert.equal(rows[1].cpa, null);
  const t = byType(rows);
  assert.deepEqual(t.map(r => [r.name, r.spend]), [['Brand search', 100], ['Performance Max', 60], ['Search', 40]], 'a Search campaign named for the brand is its own row');
  assert.equal(t.reduce((s, r) => s + r.spend, 0), 200);
  assert.equal(googleType('DEMAND_GEN'), 'Demand Gen'); assert.equal(googleType('VIDEO'), 'YouTube');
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
  const tw = trackingWords({ platformPurchases: 10, purchases: 6 });
  assert.equal(tw.label, 'Meta vs pixel'); assert.equal(tw.value, 'Meta 10 orders, pixel 6, 1.67x');
  assert.ok(!/triple whale/i.test(tw.label + tw.value), 'vendor neutral');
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

await ok('chart decisions: Search term spend splits sold, none and hidden by Google', () => {
  const rows = termRows([{ term: 'a', spend: 60, conversions: 1 }, { term: 'b', spend: 25, conversions: 0 }]);
  const sp = searchSplit(rows, 100);
  assert.equal(sp.sold.spend, 60); assert.equal(sp.none.spend, 25); assert.equal(sp.hidden.spend, 15); assert.equal(sp.total, 100);
  assert.ok(Math.abs(sp.sold.share + sp.none.share + sp.hidden.share - 1) < 1e-9);
  assert.equal(searchSplit(rows, null).hidden, null, 'no campaign total, no hidden part');
  assert.equal(searchSplit(rows, 50).hidden.spend, 0, 'never below 0');
  assert.equal(typeRowOf({ type: 'Search', name: 'Brand | Exact' }), 'Brand search'); assert.equal(typeRowOf({ type: 'Search', name: 'Generic' }), 'Search');
});
await ok('chart decisions: tile lines sum per week, ROAS and CPA from their parts', () => {
  const days = []; for (let i = 0; i < 14; i++) days.push({ date: new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10), spend: 100, sales: 250, purchases: 2 });
  const d = tileSeries(days, 'day'); assert.equal(d.labels.length, 14); assert.equal(d.roas[0], 2.5); assert.equal(d.cpa[0], 50);
  const w = tileSeries(days, 'week', { from: days[0].date, to: days[13].date });
  assert.equal(w.spend.length, 2); assert.equal(w.spend[0], 700); assert.equal(w.roas[0], 2.5); assert.equal(w.orders[0], 14); assert.equal(w.cpa[0], 50);
});
await ok('chart decisions: Spend by placement is scaled to 100% of spend, orders hidden under 5', () => {
  const p = placementRows([{ key: 'Facebook Feed', spend: 478, meta_purchases: 3 }, { key: 'Instagram Reels', spend: 322, meta_purchases: 1 }, { key: 'Instagram Stories', spend: 200, meta_purchases: 0 }]);
  assert.equal(p.total, 1000); assert.ok(Math.abs(p.rows[0].share - 0.478) < 1e-9, 'Feed at 47.8% fills about half the track, not all of it');
  assert.equal(p.showOrders, false); assert.equal(placementRows([{ key: 'x', spend: 10, meta_purchases: 5 }]).showOrders, true);
  assert.equal(p.rows[0].cpa, 478 / 3);
});
await ok('chart decisions: video retention starts at 100%, adds the 3 second step, median needs 3 videos', () => {
  const pts = retentionPoints([0.3, 0.2, 0.1, 0.05, 0.02]);
  assert.deepEqual(pts.map(p => p.label), ['Start', '3 sec', '25%', '50%', '75%', 'End']); assert.equal(pts[0].value, 1); assert.equal(pts[1].value, 0.3);
  assert.equal(retentionPoints(null), null, 'a still image has no curve');
  assert.equal(medianCurve([[1, 1, 1, 1, 1], [2, 2, 2, 2, 2]]), null);
  assert.deepEqual(medianCurve([[0.1, 0.1, 0.1, 0.1, 0.1], [0.3, 0.2, 0.1, 0, 0], [0.2, 0.2, 0.2, 0.2, 0.2]]), [0.2, 0.2, 0.1, 0.1, 0.1]);
});
await ok('chart decisions: fading read is the last 7 days against the 7 before, in plain words', () => {
  const days = []; for (let i = 0; i < 14; i++) days.push({ date: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), impressions: 1000, clicks: i < 7 ? 30 : 20, frequency: i < 7 ? 1 : 2.54 });
  const f = fadeRead(days);
  assert.ok(Math.abs(f.ctr - (-1 / 3)) < 1e-9); assert.ok(Math.abs(f.frequency - 1.54) < 1e-9);
  assert.equal(fadeWords(f), 'CTR down 33%, frequency up 154%');
  assert.equal(fadeRead(days.slice(0, 10)), null);
});
await ok('chart decisions: ad timeline spans and its changes', () => {
  const s = spansFrom([{ date: '2026-11-01', spend: 5 }, { date: '2026-11-02', spend: 5 }, { date: '2026-11-03', spend: 0 }, { date: '2026-11-04', spend: 2 }]);
  assert.deepEqual(s, [{ from: '2026-11-01', to: '2026-11-02', days: 2 }, { from: '2026-11-04', to: '2026-11-04', days: 1 }]);
  const ch = adChanges([{ objectId: 'a1', summary: 'Turned off' }, { objectId: 's1', summary: 'Budget $20 to $30' }, { objectId: 's1', summary: 'Ad set turned on' }, { objectId: 'x', summary: 'Turned off' }], { adId: 'a1', adsetId: 's1' });
  assert.deepEqual(ch.map(c => c.summary), ['Turned off', 'Ad set turned on'], 'the set only when it went on or off');
});
await ok('chart decisions: sales by attribution model uses the rule 4 names, unread models say so', () => {
  assert.deepEqual(AD_MODEL_ROWS.map(r => r.label).slice(0, 4), ['First click', 'Last click', 'Triple Attribution', 'Triple Attribution + views']);
  const rows = attrRows({ tw_pixel: sumDays([{ spend: 100, revenue: 250, purchases: 5 }, { spend: 50, revenue: 50, purchases: 1 }]) });
  const last = rows.find(r => r.id === 'tw_pixel');
  assert.equal(last.ready, true); assert.equal(last.orders, 6); assert.equal(last.roas, 2); assert.equal(last.cpa, 25);
  assert.equal(rows.find(r => r.id === 'tw_triple').ready, false);
  assert.ok(rows.every(r => !/7-day click only/i.test(r.label)));
});
await ok('chart decisions: share of ad set spend, biggest first, the anchor at 70%+', () => {
  const r = setShareRows([{ id: 'a', spend: 20 }, { id: 'b', spend: 75 }, { id: 'c', spend: 5 }], 100);
  assert.deepEqual(r.map(x => x.id), ['b', 'a', 'c']); assert.equal(r[0].anchor, true); assert.equal(r[1].anchor, false); assert.equal(r[0].share, 0.75);
});
await ok('chart decisions: the Ads page draws no cut chart and names its titles plainly', () => {
  const src = ['meta-view.js', 'google-view.js', 'other-view.js', 'detail.js', 'adcharts.js', 'chart.js', 'shared.js'].map(f => readFileSync(new URL('../pages/ads/' + f, import.meta.url), 'utf8')).join('\n');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const gone of ["'Credited sales'", "'Cost per sale'", 'Truth check', "'Spend and credited sales'", 'Amazon ledger', "'First click and last click'", "label: 'Pixel'"]) assert.ok(!code.includes(gone), gone);
  for (const t of ["'Spend and sales by day'", "'Google by campaign type'", "'Search term spend'", "'Ad timeline'", "'Sales by attribution model'", "'Share of ad set spend'", "'Video retention'", "'Spend by placement'", "'CTR and frequency by day'"]) assert.ok(src.includes(t), t);
  assert.ok(!new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']').test(code), 'no em or en dashes in copy');
});

await ok('the ad sheet: six numbers in order, goal tones, the goal read, the ad set beside it', () => {
  const ad = { spend: 1631, purchases: 28, revenue: 2447, roas: 1.5, cpa: 58.25, ctr: 0.014, frequency: 2.1, age: 9 };
  const t = sheetTiles(ad, { goal: 2.2, goalCost: 35, resultSrc: 'triple_whale' });
  assert.deepEqual(t.map(x => x.key), ['spend', 'sales', 'roas', 'cpa', 'ctr', 'frequency']);
  assert.equal(t[0].src, 'meta', 'spend is always from the platform');
  assert.equal(t[1].src, 'triple_whale', 'sales by the picked model');
  assert.equal(t[1].value, 28); assert.equal(t[1].sub.value, 2447);
  assert.equal(t[2].tone, 'bad'); assert.equal(t[3].tone, 'bad');
  assert.equal(sheetTiles({ ...ad, roas: 3, cpa: 20 }, { goal: 2.2, goalCost: 35 })[2].tone, 'good');
  assert.equal(sheetTiles(ad, { resultSrc: 'meta' })[2].tone, '', 'no goal, no color');
  assert.equal(sheetTiles(ad, { resultSrc: 'meta' })[1].src, 'meta');
  assert.equal(goalRead(ad, { goal: 2.2, goalCost: 35 }).state, 'under');
  assert.equal(goalRead({ ...ad, roas: 2.5 }, { goal: 2.2, goalCost: 35 }).state, 'meeting');
  assert.equal(goalRead({ ...ad, age: 2 }, { goal: 2.2, goalCost: 35 }).state, 'early');
  assert.equal(goalRead({ ...ad, spend: 50 }, { goal: 2.2, goalCost: 35 }).state, 'early', 'under 2x the goal cost spent');
  assert.equal(goalRead(ad, {}).state, null);
  const s = setCard({ name: 'New people', spend: 11535, roas: 2.12, purchases: 269 }, [{}, {}, {}], ad, { goal: 2.2, goalCost: 35 });
  assert.equal(s.ads, 3); assert.ok(Math.abs(s.share - 1631 / 11535) < 1e-9); assert.equal(s.read.state, 'under');
  assert.equal(setCard(null, [], ad), null);
});
await ok('the ad sheet: a lead ad reads leads and cost per lead, never ROAS; too early is never red; an unknown set has no verdict', () => {
  const lead = { lead: true, spend: 800, leads: 1400, purchases: 0, roas: 0, ctr: 0.02, frequency: 1.4, cpm: 9, age: 9 };
  const t = sheetTiles(lead, { goal: 2.2, goalCost: 35 });
  assert.deepEqual(t.map(x => x.key), ['spend', 'leads', 'cpl', 'ctr', 'frequency', 'cpm']);
  assert.ok(Math.abs(t[2].value - 800 / 1400) < 1e-9);
  assert.ok(t.every(x => !x.tone), 'no ROAS goal color on a lead ad');
  assert.equal(goalRead(lead, { goal: 2.2, goalCost: 35 }).state, null, 'no sales verdict on a lead ad');
  assert.equal(goalRead({ ...lead, obj: 'leads', lead: undefined }, { goalCpl: 0.75 }).state, 'meeting');
  assert.equal(goalRead({ ...lead, cpl: 1.2 }, { goalCpl: 0.75 }).state, 'under');
  const day1 = { spend: 20, purchases: 0, roas: 0, cpa: null, age: 1 };
  assert.equal(goalRead(day1, { goal: 2.2, goalCost: 35 }).state, 'early');
  assert.ok(sheetTiles(day1, { goal: 2.2, goalCost: 35 }).every(x => !x.tone), 'too early: no tile is colored');
  const noNums = setCard({ name: 'Set', spend: 900, roas: null, cpa: null, purchases: null }, [], { spend: 100 }, { goal: 2.2, goalCost: 35 });
  assert.equal(noNums.read.state, null); assert.equal(noNums.read.words, 'Not enough to read');
  assert.equal(goalRead({ spend: 900, roas: null, cpa: null, purchases: null, age: 9 }, { goalCost: 35 }).state, null, 'an unknown count is never under');
  assert.equal(goalRead({ spend: 900, roas: null, cpa: null, purchases: 0, age: 9 }, { goalCost: 35 }).state, 'under', '2x goal cost with zero sales');
});
await ok('a lead ad is known from its campaign too, and the sheet reads its leads and the cost per lead goal before drawing', async () => {
  const { isLeadAd } = await import('../pages/ads/model.js');
  assert.equal(isLeadAd({ id: 'cmp', objective: 'leads' }), true, 'a lead campaign row');
  assert.equal(isLeadAd({ id: 'ad', purchases: 4, leads: 2400 }), false, 'an ad row alone does not say');
  const src = readFileSync(new URL('../pages/ads/detail.js', import.meta.url), 'utf8');
  assert.match(src, /const leadOf = o => isLeadAd\(o\.ad\) \|\| isLeadAd\(o\.adset\) \|\| isLeadAd\(o\.campaign\)/);
  assert.match(src, /goalFor\(o\.brand, 'cpl', \{ platform: 'meta' \}\)/, 'the brand lead goal (Brand settings or the agency band)');
  assert.match(src, /adsTable\(o\.brand, 'meta', o\.win/, 'leads from the Meta tree when the row has none');
  /* the sample lead ad: $1,800 for 2,400 leads against the $0.75 agency band */
  const t = sheetTiles({ lead: true, spend: 1800, leads: 2400, roas: 0.17, cpa: 450, age: 20 }, { goal: 2.2, goalCost: 35, goalCpl: 0.75 });
  assert.deepEqual(t.map(x => x.key), ['spend', 'leads', 'cpl', 'ctr', 'frequency', 'cpm']);
  assert.equal(t[2].tone, 'good');
  assert.equal(goalRead({ lead: true, spend: 1800, leads: 2400, age: 20 }, { goalCpl: 0.75 }).state, 'meeting');
});
await ok('the sheet: a client never reads the live app line; What works hands the set its sales and cost per sale', () => {
  const src = readFileSync(new URL('../pages/ads/detail.js', import.meta.url), 'utf8');
  assert.match(src, /client \? null : h\('p', \{ class: 'adp-ro' \}/);
  assert.doesNotMatch(src, /read the set first/);
  const ww = readFileSync(new URL('../pages/creative/what-works.js', import.meta.url), 'utf8');
  assert.match(ww, /cpa: ad\.adset \? ad\.adset\.cpa : null, purchases: ad\.adset \? ad\.adset\.purchases : null/);
});
await ok('the ad sheet adds ATC, checkouts and CVR only when the read carries the funnel', () => {
  const base = { spend: 1000, purchases: 10, revenue: 2000, roas: 2, cpa: 100, ctr: 0.012, frequency: 1.4, clicks: 400, age: 20 };
  assert.deepEqual(sheetTiles(base).map(x => x.key), ['spend', 'sales', 'roas', 'cpa', 'ctr', 'frequency']);
  const t = sheetTiles({ ...base, atc: 80, checkouts: 30 }, { resultSrc: 'triple_whale' });
  assert.deepEqual(t.map(x => x.key), ['spend', 'sales', 'roas', 'cpa', 'ctr', 'atc', 'checkouts', 'cvr'], 'money first, then the funnel in order');
  assert.equal(t[5].src, 'meta'); assert.equal(t[6].src, 'meta'); assert.equal(t[7].src, 'triple_whale');
  assert.equal(t[5].note, '20.0% of link clicks'); assert.equal(t[6].note, '37.5% of ATC'); assert.equal(t[7].value, 0.025); assert.equal(t[7].note, '10 of 400 link clicks');
});

await ok('the funnel route: four stages, shares between pixel steps, the source change carries no share', () => {
  assert.equal(funnelRoute({ clicks: 400, purchases: 10 }), null, 'no funnel read, no route');
  const r = funnelRoute({ clicks: 3850, atc: 347, checkouts: 160, purchases: 85, ctr: 0.012 }, 'triple_whale');
  assert.deepEqual(r.stages.map(x => x.key), ['clicks', 'atc', 'checkouts', 'sales']);
  assert.equal(r.stages[3].src, 'triple_whale'); assert.equal(r.stages[1].src, 'meta');
  assert.equal(r.stages[0].note, 'CTR 1.2%'); assert.equal(r.stages[3].note, 'CVR 2.2%');
  assert.ok(Math.abs(r.hops[0].raw - 347 / 3850) < 1e-9); assert.ok(Math.abs(r.hops[1].raw - 160 / 347) < 1e-9);
  assert.equal(r.hops[2].cross, true); assert.equal(r.hops[2].raw, null);
  const thin = funnelRoute({ clicks: 8, atc: 2, checkouts: 1 });
  assert.equal(thin.hops[0].thin, true); assert.equal(thin.hops[0].raw, null); assert.equal(thin.hops[1].raw, null);
  assert.equal(funnelRoute({ clicks: 100, atc: 20, checkouts: 30 }).hops[1].rate, 1, 'the line never fills past its track');
});
await ok('the sample ad days add up to the ad row (tiles and chart agree)', async () => {
  const { sampleAnswer } = await import('../data.js');
  const now = Date.parse('2026-12-01T15:00:00Z');
  const tree = await sampleAnswer('/api/hub/paid?act=brand_northlake_golf&platform=meta&from=2026-11-24&to=2026-11-30', 'profit', { now });
  let row = null; const find = v => { if (row || !v || typeof v !== 'object') return; if (Array.isArray(v)) return v.forEach(find); if (v.id === 'ad_nl_103' && 'spend' in v) { row = v; return; } Object.values(v).forEach(find); };
  find(tree);
  const days = await sampleAnswer('/api/hub/ad-days?act=brand_northlake_golf&ads=ad_nl_103&model=lastPlatformClick', 'profit', { now });
  const inWin = days.days.filter(d => d.date >= '2026-11-24' && d.date <= '2026-11-30');
  assert.equal(inWin.length, 7);
  const sum = k => inWin.reduce((t, d) => t + d[k], 0);
  assert.ok(row, 'the ad row');
  assert.ok(Math.abs(sum('spend') - row.spend) <= 1, `spend ${sum('spend')} vs ${row.spend}`);
  assert.ok(Math.abs(sum('revenue') - row.revenue) <= 1, `sales ${sum('revenue')} vs ${row.revenue}`);
});
await ok('the ad sheet leads with the ad, folds the rest under More numbers, and carries its own styles', () => {
  const src = readFileSync(new URL('../pages/ads/detail.js', import.meta.url), 'utf8');
  const ov = src.slice(src.indexOf('function overview('), src.indexOf('function moreNumbers('));
  assert.match(ov, /mediaBox\(ad, hasPic \? 'lg' : 'sm'/, 'the media plays in the sheet, a short strip with no picture');
  assert.ok(ov.indexOf("'adx-hero'") < ov.indexOf("'adx-pair") && ov.indexOf("'adx-pair") < ov.indexOf("'Spend and sales by day'") && ov.indexOf("'Spend and sales by day'") < ov.indexOf("'More numbers'"), 'the order: ad, read and ad set, chart, more');
  assert.match(ov, /h\('details', \{ class: 'adx-more' \}/);
  assert.match(ov, /more\.open && !drawn/, 'the folded part reads only when opened');
  assert.match(ov, /callFor\(o\.brand, 'ad', ad\.id\)/, 'the suggestion comes from calls.js (mode filtered there)');
  assert.doesNotMatch(ov, /button\(/, 'no action buttons in the sheet');
  assert.match(src, /adsStyles\(\);/, 'styled where it opens (Creative > What works too)');
});

done('ads');

