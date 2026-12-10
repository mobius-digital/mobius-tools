// node tests/trend-ads.mjs (from profit/v6). The over time window (DESIGN 5o) on the Ads charts: Meta's spend and sales
// card, Ads Overview's chart, and the Google / TikTok spend card. Checks the pure pieces (chartSeries buckets by the
// picked grain, paidOf picks the paid platforms, channelSeries reads a longer span) and that each page wires the control.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { session } from '../session.js';
import { windowFor } from '../window.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');

await useFixtures();
const { chartSeries } = await import('../pages/ads/channels7.js');
const channels = await import('../pages/ads/channels.js');
const brand = () => session().brands.find(b => b.id === NL);

await ok('paidOf keeps only paid Meta, Google and TikTok rows', async () => {
  const t = { rows: [{ id: 'meta', kind: 'paid', label: 'Meta' }, { id: 'google', tab: 'google', kind: 'paid', label: 'Google' },
    { id: 'klaviyo', kind: 'unpaid', label: 'Email' }, { id: 'amazon', kind: 'paid', label: 'Amazon' }] };
  assert.deepEqual(channels.paidOf(t).map(r => r.id), ['meta', 'google']);
  assert.deepEqual(channels.paidOf({}), []);
});

await ok('channelSeries reads each platform for a longer span, one row per day', async () => {
  const b = brand();
  const win = windowFor(b, { preset: 'custom', from: '2026-09-01', to: '2026-11-27' });
  const s = await channels.channelSeries(b, win, 'tw_pixel', [{ id: 'meta', label: 'Meta' }]);
  assert.equal(s.length, 1); assert.equal(s[0].id, 'meta');
  assert.ok(Array.isArray(s[0].rows));
  for (const r of s[0].rows) assert.match(r.date, /^\d{4}-\d{2}-\d{2}$/);
});

await ok('chartSeries buckets by the picked grain, not only by the day count', async () => {
  const rows = []; for (let d = 1; d <= 28; d++) rows.push({ date: '2026-11-' + String(d).padStart(2, '0'), sales: 10, spend: 5 });
  const byDay = chartSeries([{ id: 'meta', label: 'Meta', rows }], 28);
  const byWeek = chartSeries([{ id: 'meta', label: 'Meta', rows }], 28, 'week');
  assert.equal(byDay.g, 'day'); assert.equal(byDay.labels.length, 28);
  assert.equal(byWeek.g, 'week'); assert.ok(byWeek.labels.length <= 5);
  assert.equal(byWeek.series[0].sales.reduce((a, v) => a + v, 0), 280, 'weeks add up to the days');
});

await ok('each Ads chart carries the over time control', async () => {
  for (const f of ['pages/ads/meta7.js', 'pages/ads/channels7.js', 'pages/ads/ads7.js']) {
    const s = read(f);
    assert.match(s, /trendControl\(/, f + ' draws the control');
    assert.match(s, /trendWindow\(/, f + ' reads the picked span');
  }
  for (const f of ['pages/ads/google7.js', 'pages/ads/tiktok7.js']) assert.match(read(f), /trendChoice\(\)\.span !== 'match'/, f);
});

done('trend-ads');
