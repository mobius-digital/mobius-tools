// node tests/orders-window.mjs (from profit/v6). Audit 2026-12-06, finding 27: Ads > Orders summarized only the newest
// 25 orders. The answer line and the split now read the whole window (All channels' Triple Whale orders and sales per
// channel, same dates and model), and each split label carries one unit (the channel; the bar is sales).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
await useFixtures();
const { windowCredit, windowAnswer } = await import('../pages/ads/orders7.js');
const { allChannels } = await import('../metrics.js');
const { session } = await import('../session.js');
const { windowFor } = await import('../window.js');
const money = v => '$' + Math.round(v).toLocaleString('en-US');

await ok('the whole window, from All channels: biggest credited sales first, rows with nothing left out', () => {
  const list = windowCredit([
    { id: 'meta', label: 'Meta', kind: 'paid', twPurchases: 400, twSales: 48800 },
    { id: 'google', label: 'Google Ads', kind: 'paid', twPurchases: 177, twSales: 15400 },
    { id: 'klaviyo', label: 'Klaviyo', kind: 'unpaid', twPurchases: 81, twSales: 7900 },
    { id: 'organic', label: 'Direct, organic and not credited', kind: 'unpaid', twPurchases: 120, twSales: 9000 },
    { id: 'tiktok', label: 'TikTok', kind: 'paid', twPurchases: 0, twSales: 0 }]);
  assert.deepEqual(list.map(x => x.id), ['meta', 'google', 'organic', 'klaviyo']);
  const a = windowAnswer(list, money);
  assert.match(a, /^In these dates, Meta got credit for the most sales: \$48,800 from 400 orders\./);
  assert.match(a, /201 orders had no ad click/);
  assert.ok(!/newest/.test(a));
  assert.equal(windowCredit(null), null, 'no read: the page falls back to the orders listed');
});
await ok('the sample world: the answer covers the window, far more than 25 orders', async () => {
  const b = session().brands.find(x => x.id === NL);
  const win = windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
  const t = await allChannels(b, win, { model: 'lastPlatformClick' });
  const list = windowCredit(t.rows);
  assert.ok(list.reduce((n, x) => n + x.n, 0) > 25);
});
await ok('the page: whole window first, the split labels carry the channel only, no "newest" claim', () => {
  const s = fs.readFileSync(path.join(here, '..', 'pages/ads/orders7.js'), 'utf8');
  assert.match(s, /allChannels\(brand, win, \{ model: ctx\.attribution \}\)/);
  assert.ok(!/Of the newest/.test(s));
  assert.ok(!/label: x\.label \+ ', ' \+ x\.n/.test(s), 'no orders count mixed into a sales bar label');
});
done('orders-window');
