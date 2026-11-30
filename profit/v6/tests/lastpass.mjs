// node tests/lastpass.mjs (from profit/v6). The chart decisions' last fix pass: each month's own plan, monotone lines
// (Cole 11-29 design note 5 replaced the straight lines), the 3-day result windows, the phone hero is the same dot
// chart with the Store MER line, and Ads tiles on one day draw a line only by the hour.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { planForMonth } from '../kit/monthpace.js';
import { hourlyMarkup, lineArea } from '../kit/ember.js';
import { changeWindows } from '../metrics.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

await ok('Month pace: a past month prints its own plan, never the current month', () => {
  const g = JSON.stringify({ '2026-08': { sales: 108000, spend: 43000 }, default: { sales: 50000, spend: 20000 }, '2026-09': { sales: 100000, spend: 33000 } });
  assert.deepEqual(planForMonth(g, '2026-09'), { sales: 100000, spend: 33000 }, 'the month key');
  assert.deepEqual(planForMonth(g, '2026-11'), { sales: 50000, spend: 20000 }, 'default covers a month with no later key');
  assert.equal(planForMonth(g, '2026-07'), null, 'default never covers a month before a later key');
  assert.equal(planForMonth(g, '2026-12'), null, 'default stops after the last default month');
  assert.equal(planForMonth('not json', '2026-09'), null);
  const src = read('kit/monthpace.js');
  assert.ok(/goals_json/.test(src) && /planForMonth\(rec\.goals_json, ym\)/.test(src), 'the brand record answers for any month');
});

await ok('lines are monotone curves outside the promo render (design note 5)', () => {
  const day = Array.from({ length: 24 }, (_, i) => 100 + i * 30);
  const m = hourlyMarkup({ hours: day, mer: day.map((v, i) => (i < 4 ? null : 2 + Math.sin(i) / 3)), goal: 2.5 });
  const d = (m.svg.match(/class="hc-mer" d="([^"]+)"/) || [])[1];
  assert.ok(d && /C/.test(d), 'the hourly MER line is a monotone curve');
  assert.match(read('kit/ember.js'), /const linePath = pts => monotonePath\(pts\)/, 'every app line goes through kit/curve.js');
  const promo = hourlyMarkup({ hours: day, mer: day.map(() => 2.4), promo: true });
  assert.match((promo.svg.match(/class="hc-mer" d="([^"]+)"/) || [])[1] || '', /C/, 'the promo render keeps its curve');
  assert.equal(typeof lineArea, 'function');
});

await ok('the 3-day result compares 3 whole days before with up to 3 whole days after', () => {
  assert.deepEqual(changeWindows('2026-11-20', '2026-11-29'), { before: { from: '2026-11-17', to: '2026-11-19' }, after: { from: '2026-11-21', to: '2026-11-23' }, firstDay: '2026-11-21' });
  assert.deepEqual(changeWindows('2026-11-27', '2026-11-29').after, { from: '2026-11-28', to: '2026-11-28' }, 'ends yesterday');
  assert.equal(changeWindows('2026-11-28', '2026-11-29').after, null, 'no whole day after yet');
  const home = read('pages/home/index.js');
  assert.ok(/changeResultEl\(r\)/.test(home) && /3 days before/.test(home), 'the side sheet shows the result');
});

await ok('the phone hero keeps the Store MER line on one day', () => {
  assert.ok(/if \(phone\) return grainChart\(\{ grain: 'hour', phone: false, hours: hrs[^\n]*\.\.\.o, width: 420/.test(read('pages/home/index.js')), 'the phone draws the desktop hourly chart, with its lines, at phone width');
});

await ok('Ads tiles on one day: no 7-day fallback, a line only by the hour', () => {
  for (const f of ['pages/ads/meta-view.js', 'pages/ads/google-view.js']) {
    const s = read(f);
    assert.ok(!/LAST7_CAPTION|trailRead|d\.trail/.test(s), f + ' has no 7-day fallback');
  }
  assert.ok(/hourCum/.test(read('pages/ads/meta-view.js')), 'Meta today: Ad spend as a running total by hour');
});

done('lastpass.mjs');
