// node tests/googlecredit-v7.mjs (from profit/v6). Audit 2026-12-06, finding 9: Ads > Google showed "No data" for
// Triple Whale sales, orders, ROAS and CPA on every campaign while the total had them, because the hub sends no Google
// campaign rows. The page now reads ah /api/google/ads-credit (Triple Whale's ad credit mapped to campaigns) and joins
// it by campaign id. Finding 45: no how-to paragraph under the campaigns, and ROAS by campaign type is a chart first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = f => fs.readFileSync(path.join(here, '..', f), 'utf8');
await useFixtures();
const { withCredit, restRow, typeRows, googleGap } = await import('../pages/ads/google7.js');
const { googleCredit } = await import('../pages/ads/reads.js');
const { session } = await import('../session.js');
const { windowFor } = await import('../window.js');

const camps = [
  { id: '1', name: 'Brand', type: 'SEARCH', spend: 100, value: 500, conversions: 5 },
  { id: '2', name: 'PMax', type: 'PERFORMANCE_MAX', spend: 300, value: 900, conversions: 9 },
  { id: '3', name: 'Off one', type: 'SEARCH', spend: 50, value: 0, conversions: 0 }];
const credit = (over = {}) => ({ state: 'ok', byId: new Map([['1', { revenue: 400, purchases: 4 }], ['2', { revenue: 1200, purchases: 12, noAd: true }]]), rest: null, total: { revenue: 1600, purchases: 16 }, ...over });

await ok('finding 9: each campaign gets Triple Whale credit by id; a campaign it did not credit sold 0, never "No data"', () => {
  const r = Object.fromEntries(withCredit(camps, credit(), null).map(x => [x.id, x]));
  assert.deepEqual([r['1'].sales, r['1'].orders, r['1'].twRoas, r['1'].twCpa], [400, 4, 4, 25]);
  assert.deepEqual([r['2'].sales, r['2'].orders], [1200, 12]);
  assert.deepEqual([r['3'].sales, r['3'].orders, r['3'].twRoas], [0, 0, 0]);
  assert.equal(r['1'].gSales, 500, 'Google’s own value stays beside it');
});
await ok('a failed credit read leaves the cells empty (null), never a made-up 0; the platform model takes Google’s own count', () => {
  assert.ok(withCredit(camps, { state: 'error', byId: new Map() }, null).every(x => x.sales === null && x.orders === null));
  const p = withCredit(camps, { state: 'platform', byId: new Map() }, null);
  assert.deepEqual(p.map(x => x.sales), [500, 900, 0]);
});
await ok('the old hub shape (tree.campaigns) still joins when the credit read is absent', () => {
  const r = withCredit(camps, null, { campaigns: [{ id: '1', revenue: 10, purchases: 1 }] });
  assert.deepEqual(r.map(x => x.sales), [10, 0, 0]);
});
await ok('credit no one campaign holds is one "Not tied to one campaign" row, with no spend, switch or budget', () => {
  assert.equal(restRow(credit()), null);
  const x = restRow(credit({ rest: { revenue: 750, purchases: 8, noAd: true } }));
  assert.equal(x.name, 'Not tied to one campaign');
  assert.equal(x.level, 'rest');
  assert.deepEqual([x.sales, x.orders, x.spend], [750, 8, null]);
  assert.match(x.kind, /Performance Max/);
  assert.equal(restRow({ state: 'error', rest: { revenue: 5, purchases: 1 } }), null);
});
await ok('campaign types sum the joined credit', () => {
  const t = Object.fromEntries(typeRows(withCredit(camps, credit(), null)).map(x => [x.name, x]));
  const search = Object.values(t).find(x => x.campaigns === 2);
  assert.equal(search.sales, 400);
  assert.equal(search.orders, 4);
});
await ok('googleCredit reads ah /api/google/ads-credit with the model and maps the sample campaigns by id', async () => {
  const b = session().brands.find(x => x.id === NL);
  const win = windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }, NOW);
  const c = await googleCredit(b, win, 'lastPlatformClick');
  assert.equal(c.state, 'ok');
  assert.ok(c.byId.get('20240002').revenue > 0 && c.byId.get('20240002').noAd);
  assert.ok(c.byId.get('20240001').purchases > 0);
});
await ok('the page loads the credit and joins it; the worker route is in the fixtures', () => {
  assert.match(src('pages/ads/google-view.js'), /googleCredit\(b, win, send\)/);
  assert.match(src('pages/ads/google7.js'), /withCredit\(googleRows\(camps\.rows\), credit, tree\)/);
  assert.match(src('data.js'), /\/api\/google\/ads-credit/);
});
await ok('finding 45: no how-to paragraph under the campaigns; ROAS by campaign type draws a chart with a table switch', () => {
  const s = src('pages/ads/google7.js');
  assert.ok(!/The switch and the daily budget change the campaign in Google/.test(s));
  assert.ok(!/Ad groups and ads are read only here/.test(s));
  assert.match(s, /withTable\(typeChart\(types/);
});
await ok('finding 26: Google days with spend and 0 conversions are flagged by date; a 2x gap is flagged; a small one is not', () => {
  const money = v => '$' + Math.round(v);
  const g = googleGap({ twOrders: 165, gOrders: 65, money, days: [{ date: '2026-12-02', spend: 300, conversions: 3 }, { date: '2026-12-03', spend: 310, conversions: 0 }, { date: '2026-12-04', spend: 290, conversions: 0 }, { date: '2026-12-05', spend: 305, conversions: 0 }] });
  assert.match(g.title, /no sales on 3 days/);
  assert.match(g.text, /Dec 3, Dec 4 and Dec 5/); assert.match(g.text, /\$905/); assert.match(g.text, /conversion tracking/);
  const h2 = googleGap({ twOrders: 165, gOrders: 65, days: [] });
  assert.match(h2.text, /165 orders.*65/);
  assert.equal(googleGap({ twOrders: 177, gOrders: 210, days: [] }), null);
  assert.equal(googleGap({ twOrders: 4, gOrders: 0, days: [] }), null, 'too few orders to call it');
  assert.match(src('pages/ads/google7.js'), /googleGap\(\{ twOrders: orders, gOrders: platformSays\.orders, days: camps\.days/);
});
done('googlecredit-v7');
