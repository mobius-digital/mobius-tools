/* Numbers audit NUM-3, NUM-4, NUM-5 (2026-12-01): Triple Whale journey touchpoints into tw_ad_attr and tw_order_touch.
 *   node test-twattr.mjs      (from account-health/worker)
 * Checks: a paid touch with no ad id (Performance Max) is kept, organic is not; two platforms that share an ad id on a
 * day never merge (Grunk's TikTok touches carrying its Google ad id); Meta keeps its own ids; inside one order the
 * touch ids are unique; the paid platforms' new customers come from the touch counts in both the old hub and the engine. */
import assert from 'node:assert/strict';
import { creditTouches, touchId, aggKey, attrRows, orderTouchIds } from './src/twattr.js';
import { mergePaidNc } from '../../profit/worker/src/hub.js';
import { mergePaidNc as engineMerge } from '../../engine/worker/src/ads/channels.js';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS ', name); };
const plat = s => { s = String(s || '').toLowerCase(); return !s ? null : s.includes('facebook') ? 'meta' : s.includes('google') ? 'google' : s.includes('tiktok') ? 'tiktok' : s; };

/* the journey rollup of syncTwAttribution, on its own: orders -> agg -> rows */
function rollup(orders, model = 'lastPlatformClick') {
  const agg = new Map();
  for (const o of orders) {
    const tps = creditTouches(o.attribution[model], plat);
    for (const t of tps) {
      const p = plat(t.source), k = aggKey(o.date, touchId(t, p), model, p);
      const cur = agg.get(k) || { rev: 0, ord: 0, platform: p };
      cur.rev += o.total; cur.ord += 1; agg.set(k, cur);
    }
  }
  return attrRows(agg);
}
const sumBy = (rows, p) => rows.filter(r => r[5] === p).reduce((a, r) => ({ rev: a.rev + r[3], ord: a.ord + r[4] }), { rev: 0, ord: 0 });

ok('a paid touch with no ad id counts for its platform (Performance Max); organic and direct do not', () => {
  const rows = rollup([
    { date: '2026-11-27', total: 80, attribution: { lastPlatformClick: [{ source: 'google-ads', adId: '832543806159' }] } },
    { date: '2026-11-27', total: 70, attribution: { lastPlatformClick: [{ source: 'google-ads', campaignId: '24538991436' }] } },
    { date: '2026-11-27', total: 50, attribution: { lastPlatformClick: [{ source: 'organic' }] } },
  ]);
  assert.deepEqual(sumBy(rows, 'google'), { rev: 150, ord: 2 }, 'the PMax order was dropped before');
  assert.ok(rows.some(r => r[1] === 'cmp:24538991436'), 'a no-ad touch that names its campaign is filed under it (PMax, 12-18)');
  assert.ok(!rows.some(r => r[5] === 'organic'));
  const bare = rollup([{ date: '2026-11-27', total: 20, attribution: { lastPlatformClick: [{ source: 'google-ads' }] } }]);
  assert.ok(bare.some(r => r[1] === 'google:(no ad)'), 'no campaign either: the platform bucket');
});

ok('an order with an ad id touch and a no-ad touch on the same platform is credited to it once', () => {
  const rows = rollup([
    { date: '2026-11-27', total: 45, attribution: { lastPlatformClick: [{ source: 'tiktok', adId: '1801' }, { source: 'tiktok' }, { source: 'google-ads' }] } },
    { date: '2026-11-27', total: 30, attribution: { lastPlatformClick: [{ source: 'tiktok' }, { source: 'tiktok' }] } },
  ]);
  assert.deepEqual(sumBy(rows, 'tiktok'), { rev: 75, ord: 2 }, 'two orders, each once');
  assert.deepEqual(sumBy(rows, 'google'), { rev: 45, ord: 1 }, 'another platform on the same order keeps its own credit');
});

ok('two platforms sharing an ad id on a day stay apart; the first one no longer takes the other\'s orders', () => {
  const rows = rollup([
    { date: '2026-11-27', total: 30, attribution: { lastPlatformClick: [{ source: 'tiktok', adId: '673437535866' }] } },
    { date: '2026-11-27', total: 90, attribution: { lastPlatformClick: [{ source: 'google-ads', adId: '673437535866' }] } },
    { date: '2026-11-27', total: 60, attribution: { lastPlatformClick: [{ source: 'google-ads', adId: '673437535866' }] } },
  ]);
  assert.deepEqual(sumBy(rows, 'tiktok'), { rev: 30, ord: 1 }, 'TikTok read 3 orders / $180 before');
  assert.deepEqual(sumBy(rows, 'google'), { rev: 150, ord: 2 });
  const ids = rows.map(r => `${r[0]}|${r[1]}|${r[2]}`);
  assert.equal(new Set(ids).size, ids.length, 'the table key (date, ad_id, model) is unique');
  assert.deepEqual(rows.map(r => r[1]).sort(), ['google:673437535866', 'tiktok:673437535866']);
});

ok('Meta keeps its own ad id when another platform shares it; an id alone on its day is stored as it came', () => {
  const rows = rollup([
    { date: '2026-11-28', total: 40, attribution: { lastPlatformClick: [{ source: 'facebook-ads', adId: '120251' }] } },
    { date: '2026-11-28', total: 20, attribution: { lastPlatformClick: [{ source: 'tiktok', adId: '120251' }] } },
    { date: '2026-11-29', total: 10, attribution: { lastPlatformClick: [{ source: 'tiktok', adId: '0' }] } },
  ]);
  assert.deepEqual(rows.map(r => [r[0], r[1], r[5]]).sort(), [['2026-11-28', '120251', 'meta'], ['2026-11-28', 'tiktok:120251', 'tiktok'], ['2026-11-29', '0', 'tiktok']]);
});

ok('one click model order credits each platform once; the touch ids inside an order are unique', () => {
  const items = orderTouchIds([{ id: '0', platform: 'tiktok' }, { id: '0', platform: 'google' }, { id: '0', platform: 'google' }, { id: '777', platform: 'meta' }]);
  assert.deepEqual(items.map(x => [x.id, x.platform]), [['tiktok:0', 'tiktok'], ['google:0', 'google'], ['777', 'meta']]);
});

ok('new customers per paid platform come from the touch counts, email and organic from the order source (old and engine)', () => {
  const src = () => ({ brand_bonk_golf: { meta: 399, google: 86, klaviyo: 12, organic: 40 } });
  const touch = [{ act_id: 'brand_bonk_golf', source: 'meta', n: 446 }, { act_id: 'brand_bonk_golf', source: 'google', n: 128 }, { act_id: 'brand_bonk_golf', source: 'organic', n: 99 }];
  const a = mergePaidNc(src(), touch);
  assert.deepEqual(a.brand_bonk_golf, { meta: 446, google: 128, klaviyo: 12, organic: 40 });
  assert.deepEqual(engineMerge(src(), touch), a);
});

console.log(`\n${n} passed`);
