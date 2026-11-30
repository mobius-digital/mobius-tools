// node tests/tiletrend.mjs (from profit/v6). Cole 11-30 (fix 1, final): the single day hero is the ONE gradient bar by
// hour (dots only in the promo render), the compare a dashed step line, and every Home tile carries a trend: by hour on one day for a metric read by the hour, the last 7
// days by day (said in the caption) for any other metric, the page grain on a longer range.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { hourlyMarkup } from '../kit/ember.js';
import { trendKind, hourTrend, HOURLY_KEYS, LAST7_CAPTION, tileBuckets } from '../pages/home/homedata.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const day = Array.from({ length: 24 }, (_, i) => (i < 6 ? 0 : 100 + i * 40));
const bars = s => (s.match(/class="bk bk-data hc-b[ "]/g) || []).length;
const dots = s => (s.match(/<circle class="hc-d[ "]/g) || []).length;

await ok('a single day by hour draws gradient bars (no dots, with or without style); the compare is a dashed step', () => {
  const o = { hours: day, lastWeek: day.map(v => v * 0.9), mer: day.map((v, i) => (i < 8 ? null : 2 + i / 20)), goal: 2.5, breakEven: 1.8 };
  const m = hourlyMarkup(o);
  assert.equal(dots(m.svg), 0, 'no dot columns'); assert.equal(bars(m.svg), 18, 'one gradient bar per hour with sales');
  assert.equal(m.unit, null, 'no dot value'); assert.doesNotMatch(m.svg, /one dot is/);
  assert.match(m.svg, /class="hc-mer"/, 'the running MER line stays');
  assert.doesNotMatch(m.svg, /feGaussianBlur/, 'no glow outside the promo');
  assert.doesNotMatch(m.svg, /bk-cmp/, 'no gray compare bars');
  assert.equal((m.svg.match(/<path class="bk-step hc-last"/g) || []).length, 1, 'one dashed step line');
  const b = hourlyMarkup({ ...o, style: 'bars' });
  assert.equal(dots(b.svg), 0); assert.equal(bars(b.svg), 18, 'one bar per hour with sales');
  assert.equal(b.unit, null);
  assert.equal((b.svg.match(/<path class="bk-step hc-last"/g) || []).length, 1);
  assert.doesNotMatch(b.svg, /bk-cmp/);
});

await ok('the bar chart has a normal $ axis with 2 or 3 round ticks', () => {
  for (const top of [230, 1968, 5400, 31000]) {
    const hrs = day.map(v => (v / 1020) * top);
    const s = hourlyMarkup({ hours: hrs, style: 'bars' }).svg;
    const ticks = [...s.matchAll(/<text class="ch-ax" x="36" y="[\d.]+" text-anchor="end">([^<]+)<\/text>/g)].map(x => x[1]);
    assert.ok(ticks.length >= 2 && ticks.length <= 3, top + ': ' + ticks.join(', '));
    assert.ok(ticks.every(t => /^\$[\d.,]+K?$/.test(t)), 'money ticks: ' + ticks.join(', '));
  }
});

await ok('the promo render keeps the dot pillars', () => {
  const m = hourlyMarkup({ hours: day, promo: true });
  assert.ok(dots(m.svg) > 0); assert.equal(bars(m.svg), 0); assert.ok(m.unit > 0);
});

await ok('no page picks its own dot value (the kit picks it from the ladder)', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
  const files = walk(path.join(ROOT, 'pages'));
  const users = files.filter(f => /dotValue\(/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(users, [], 'pages still pick a dot value');
});

await ok('one day: hourly metrics trend by hour, the rest fall back to the last 7 days', () => {
  for (const k of ['store_sales', 'ad_spend', 'store_mer']) assert.equal(trendKind({ key: k, oneDay: true, grain: 'hour' }), 'hour', k);
  for (const k of ['orders', 'aov', 'new_customers', 'new_customer_mer', 'cac', 'meta_roas']) assert.equal(trendKind({ key: k, oneDay: true, grain: 'hour' }), 'last7', k);
  assert.deepEqual(HOURLY_KEYS, ['store_sales', 'ad_spend', 'store_mer']);
  assert.equal(LAST7_CAPTION, 'Last 7 days, by day');
});

await ok('more than one day: the trend follows the page grain', () => {
  assert.equal(trendKind({ key: 'orders', oneDay: false, grain: 'day' }), 'day');
  assert.equal(trendKind({ key: 'store_mer', oneDay: false, grain: 'week' }), 'grain');
  assert.equal(trendKind({ key: 'store_sales', oneDay: false, grain: 'month' }), 'grain');
  const days = Array.from({ length: 90 }, (_, i) => ({ date: new Date(Date.parse('2026-08-31T12:00:00Z') + i * 864e5).toISOString().slice(0, 10), value: 10 }));
  const t = tileBuckets({ key: 'orders', format: 'count', series: days }, 'week', { from: '2026-08-31', to: '2026-11-28' }, null);
  assert.equal(t.series.length, 13); assert.equal(t.series[0].value, 70);
});

const hrs = (n, f) => Array.from({ length: 24 }, (_, i) => (i <= n ? f(i) : null));
await ok('today: by hour up to the hour in progress, the same hours yesterday dashed', () => {
  const d = { sales: hrs(14, () => 100), spend: hrs(14, () => 40), mer: hrs(14, i => (i < 3 ? null : 2.5)), now: 14 };
  const c = { sales: hrs(23, () => 80), spend: hrs(23, () => 40), mer: hrs(23, () => 2) };
  const t = hourTrend('store_sales', { d, c, through: 14 }, { isToday: true, cmpLabel: 'same hours yesterday' });
  assert.equal(t.series.length, 15, 'midnight to the hour in progress');
  assert.equal(t.series[14].value, 1500, 'a running total');
  assert.equal(t.series[14].tip, '2 PM so far');
  assert.equal(t.ghost.length, 15, 'the compare stops at the same hour');
  assert.equal(t.ghost[14], 1200);
  assert.ok(Math.abs(t.change.deltaPct - 0.25) < 1e-9, 'same completed hours: 1400 vs 1120');
  assert.match(t.caption, /^By hour, today/); assert.match(t.caption, /dashed: same hours yesterday/);
  const sp = hourTrend('ad_spend', { d, c, through: 14 }, { isToday: true });
  assert.equal(sp.series[14].value, 600);
  const mer = hourTrend('store_mer', { d, c, through: 14 }, { isToday: true, value: 3 });
  assert.equal(mer.series[mer.series.length - 1].value, 3, 'the running MER ends on the day\'s Store MER');
  assert.equal(hourTrend('orders', { d, c, through: 14 }, { isToday: true }), null, 'orders have no hourly read');
});

await ok('a closed day (Yesterday, any one day): all 24 hours, the compare day whole', () => {
  const d = { sales: hrs(23, () => 50), spend: hrs(23, () => 20), mer: null, now: null };
  const t = hourTrend('store_sales', { d, c: null, through: 24 }, { isToday: false, dayLabel: 'Sat, Nov 28' });
  assert.equal(t.series.length, 24); assert.equal(t.ghost, null); assert.equal(t.caption, 'By hour, Sat, Nov 28, running total');
  assert.equal(hourTrend('store_mer', { d, c: null, through: 24 }, {}), null, 'no hourly MER read: no hourly trend (the tile falls back)');
});

done('tiletrend');
