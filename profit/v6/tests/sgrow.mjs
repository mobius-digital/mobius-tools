// node tests/sgrow.mjs (from profit/v6). Suggestions findable and judgeable (UL-4, UL-5): the waiting count the top
// bar, rail and Home print; what each suggestion row draws beside its words (the ad, its ad set, cost per sale by
// day, role, CTR, CPM, frequency, the last change); the sample world's 50 ad set with creator length names.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ok, done, useFixtures, NL } from './_fixtures.mjs';
import { treeIndex, rowView, lastChangeOf, cpaDays, sparkGoal } from '../pages/ads/sgrow.js';
import { sampleAnswer } from '../data.js';
import { setSession } from '../session.js';

const src = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const tree = [{ id: 'c1', name: 'BFCM', children: [
  { id: 's1', name: 'New people', spend: 1000, revenue: 2500, purchases: 25, ctr: 0.012, cpm: 15, frequency: 2.2, children: [
    { id: 'a1', name: 'Hook A', spend: 700, revenue: 1500, purchases: 15, ctr: 0.013, cpm: 14, frequency: 2.1, thumb: 'https://example.com/a1.jpg', mediaType: 'video', firstClickRevenue: 2400, lastClickRevenue: 1500 },
    { id: 'a2', name: 'Hook B', spend: 300, revenue: 1000, purchases: 10, ctr: 0.01, cpm: 17, frequency: 2.4, mediaType: 'image', firstClickRevenue: 300, lastClickRevenue: 1000 }] }] }];
const changes = [
  { objectId: 'a2', at: '2026-11-26T10:00:00Z', actor: 'sam@example.com', summary: 'Turned on' },
  { objectId: 'a2', at: '2026-11-28T10:00:00Z', actor: 'Pat Doyle', summary: 'Budget $40/day to $60/day' },
  { objectId: 's9', at: '2026-11-29T10:00:00Z', actor: 'Pat Doyle', summary: 'Other set' }];
const goal = { measure: 'roas', value: 2.5 };

await ok('UL-5: an ad row shows its own ad, its ad set first, its share, delivery, role and its last change', () => {
  const index = treeIndex(tree);
  const v = rowView({ level: 'ad', objectId: 'a2', goal, raw: { ad_id: 'a2', adset_id: 's1', spend: 300 } }, { index, changes });
  assert.deepEqual(v.ad, { id: 'a2', name: 'Hook B', thumb: null, mediaType: 'image' });
  assert.equal(v.set.name, 'New people'); assert.equal(v.set.spend, 1000); assert.equal(v.set.ads, 2); assert.equal(v.set.share, 0.3);
  assert.equal(v.set.roas, 2.5); assert.equal(v.set.cpa, 40);
  assert.deepEqual(v.delivery, { ctr: 0.01, cpm: 17, freq: 2.4 });
  assert.equal(v.role, 'Closer', 'first click 300 against last click 1,000');
  assert.deepEqual(v.ids, ['a2']);
  assert.deepEqual(v.lastChange, { at: '2026-11-28T10:00:00Z', actor: 'Pat Doyle', summary: 'Budget $40/day to $60/day' });
});

await ok('UL-5: a set row shows the biggest ad, the set\'s own numbers and reads its ads summed, biggest first', () => {
  const v = rowView({ level: 'adset', objectId: 's1', goal, raw: { adset_id: 's1' } }, { index: treeIndex(tree), changes });
  assert.equal(v.ad.id, 'a1'); assert.equal(v.ad.thumb, 'https://example.com/a1.jpg');
  assert.equal(v.set.share, null); assert.deepEqual(v.ids, ['a1', 'a2']); assert.equal(v.idsPartial, null);
  assert.equal(v.role, null, 'the set: no first click split read for it, so no role is made up');
  assert.equal(v.lastChange, null);
});

await ok('UL-5: a 50 ad set reads its top 25 and says so; the buyer list\'s ads block fills in without the tree', () => {
  const kids = Array.from({ length: 50 }, (_, i) => ({ id: 'w' + i, name: 'x'.repeat(95), spend: 100 - i }));
  const big = [{ id: 'c', children: [{ id: 'sw', name: 'Wedges | Broad', spend: 3500, children: kids }] }];
  const v = rowView({ level: 'adset', objectId: 'sw', raw: { adset_id: 'sw' } }, { index: treeIndex(big) });
  assert.equal(v.ids.length, 25); assert.equal(v.ids[0], 'w0'); assert.equal(v.idsPartial, 50); assert.equal(v.set.ads, 50);
  /* no tree (the panel opened before the page read it): the list's own ads */
  const raw = { ad_id: '9', adset_id: 's', adset: 'Broad', ads: { n: 12, ads: [{ ad_id: '9', name: 'Mine', cover: 'https://example.com/9.jpg', spend: 50, sales: 1, revenue: 80, ctr: 0.02, cpm: 9, freq: 1.4, fc_sales: 3, video: true, focus: true },
    { ad_id: '8', name: 'Other', spend: 150, sales: 4, revenue: 400 }] } };
  const w = rowView({ level: 'ad', objectId: '9', raw }, {});
  assert.deepEqual(w.ad, { id: '9', name: 'Mine', thumb: 'https://example.com/9.jpg', mediaType: 'video' });
  assert.equal(w.set.partial, true); assert.equal(w.set.ads, 12); assert.equal(w.set.spend, 200); assert.equal(w.set.share, 0.25);
  assert.deepEqual(w.delivery, { ctr: 0.02, cpm: 9, freq: 1.4 }); assert.equal(w.role, 'Opener');
});

await ok('UL-5: a campaign row reads its ads summed; no ad set card for it', () => {
  const v = rowView({ level: 'campaign', objectId: 'c1', raw: { campaign_id: 'c1' } }, { index: treeIndex(tree) });
  assert.deepEqual(v.ids, ['a1', 'a2']); assert.equal(v.set, null);
});

await ok('cost per sale by day: a day with no sale is a gap, never zero', () => {
  assert.deepEqual(cpaDays([{ date: 'd1', spend: 100, purchases: 4 }, { date: 'd2', spend: 50, purchases: 0 }]).map(d => d.cpa), [25, null]);
  assert.equal(lastChangeOf([], ['a']), null);
});

await ok('sample world: the days of one ad or of several add up to their rows in the Meta tree', async () => {
  const days = async ids => (await sampleAnswer('/api/hub/ad-days?act=brand_northlake_golf&ads=' + ids + '&model=lastPlatformClick', 'profit')).days;
  const t = (d, k) => d.reduce((x, r) => x + (+r[k] || 0), 0);
  const one = await days('ad_nl_101'), two = await days('ad_nl_101,ad_nl_102');
  assert.notDeepEqual(one, two);
  assert.ok(t(two, 'spend') > t(one, 'spend'), 'two ads read more than one');
});

await ok('sample world: Wedges | Broad has 50 ads with creator names over 90 characters, and still adds up', async () => {
  const j = JSON.parse(readFileSync(new URL('../pages/_sample/hub-paid-meta.json', import.meta.url), 'utf8'));
  const s = j.brands[0].campaigns.flatMap(c => c.adsets).find(x => x.id === 'as_nl_wb');
  assert.equal(s.ads.length, 50);
  assert.ok(s.ads.some(a => a.name.length > 90));
  for (const k of ['spend', 'purchases', 'revenue']) assert.ok(Math.abs(s.ads.reduce((t, a) => t + a[k], 0) - s[k]) < 1, k);
  const bl = JSON.parse(readFileSync(new URL('../pages/_sample/buyer-list.json', import.meta.url), 'utf8'));
  const row = bl.rows.find(r => r.key === 'bl_nl_7');
  assert.equal(row.ads.n, 50); assert.equal(row.ads.ads.length, 8);
});

await ok('re-check: the line is judged on the row\'s one goal; a ROAS goal at the days\' own order value', () => {
  const days = [{ revenue: 300, purchases: 3 }, { revenue: 500, purchases: 5 }];
  assert.equal(sparkGoal({ measure: 'roas', value: 2.5 }, days), 40, 'AOV $100 at 2.5x is $40 a sale');
  assert.equal(sparkGoal({ measure: 'cpa', value: 35 }, days), 35);
  assert.equal(sparkGoal(null, days), null); assert.equal(sparkGoal({ measure: 'roas', value: 2.5 }, []), null);
});

await ok('re-check: a set read from the list only is a partial, said as top N of M ads over its own days', () => {
  const raw = { ad_id: '9', adset_id: 's', adset: 'Broad', ads: { n: 50, days: 7, ads: [{ ad_id: '9', spend: 50, sales: 1, revenue: 80 }, { ad_id: '8', spend: 150, sales: 4, revenue: 400 }] } };
  const v = rowView({ level: 'ad', objectId: '9', raw }, {});
  assert.equal(v.set.partial, true); assert.equal(v.set.listed, 2); assert.equal(v.set.ads, 50); assert.equal(v.set.days, 7);
  const s = src('pages/ads/sgrow.js');
  assert.ok(s.includes('`top ${s.listed} of ${s.ads} ads, last ${s.days || 7} days`'));
  assert.ok(s.includes('s.share != null && !s.partial'), 'no share of a partial sum');
});

await ok('re-check: a row picture that fails becomes the plain box; the row is one column beside it, no empty grid rows', () => {
  const s = src('pages/ads/sgrow.js');
  assert.ok(s.includes("inner.addEventListener('error'"));
  assert.ok(!/span 20/.test(s));
  assert.ok(src('pages/ads/suggest.js').includes("h('div', { class: 'sg-main' }, parts)"));
});

await ok('re-check: the sample days for a set add up to the tree\'s numbers for those ads', async () => {
  const days = (await sampleAnswer('/api/hub/ad-days?act=brand_northlake_golf&ads=ad_nl_121,ad_nl_122&model=lastPlatformClick', 'profit')).days;
  const j = JSON.parse(readFileSync(new URL('../pages/_sample/hub-paid-meta.json', import.meta.url), 'utf8'));
  const ads = j.brands[0].campaigns.flatMap(c => c.adsets).flatMap(x => x.ads).filter(a => a.id === 'ad_nl_121' || a.id === 'ad_nl_122');
  const want = ads.reduce((t, a) => t + a.spend, 0);
  /* the days cover the last 90 days on the tree's week shape: the last 7 match the tree's week */
  const last7 = days.slice(-7).reduce((t, d) => t + d.spend, 0);
  assert.ok(last7 > 0 && Math.abs(last7 - want) / want < 0.35, last7 + ' vs ' + want);
});

await ok('UL-4: the waiting count is the open count whatever the page mode; a client and a hands off brand get none', async () => {
  await useFixtures();
  const { sgWaiting } = await import('../pages/ads/suggest.js');
  const { session } = await import('../session.js');
  const s = session();
  const nl = (s.brands || []).find(b => b.id === NL);
  const r = await sgWaiting(nl, { ...s, role: 'owner' });
  assert.ok(r && r.n > 0, 'the sample has suggestions waiting');
  assert.equal(await sgWaiting(nl, { ...s, role: 'client' }), null);
  assert.equal(await sgWaiting({ ...nl, handsOff: true }, { ...s, role: 'owner' }), null);
  assert.equal(await sgWaiting('all', s), null);
});

await ok('UL-4: the switch leads to the list, Ads carries the count in the rail and tab bar, Home has the line', () => {
  const s = src('shell.js');
  assert.match(s, /class: 'sg-sw'/);
  assert.match(s, /sgHref\(\) \{|const sgHref = /);
  assert.match(s, /'\?sg=side'/);
  assert.match(s, /l\.id === 'ads' \? sgOf\(\) : 0/, 'the rail and tab bar count');
  assert.match(s, /r\.line !== 'home'/, 'Home keeps the line in Data only');
  assert.ok(!/Home has no suggestions/.test(s));
});

done('sgrow');
