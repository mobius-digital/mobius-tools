// node tests/whatworks.mjs (from profit/v6). Creative > What works: the goal state per ad and the three spend shares
// adding to 100%; fading is CTR down 20%+ with frequency up, and under 14 days of rows is never fading; group rows add
// to 1 with Untagged last and small samples flagged; tiles show a dash (not 0) with no ads and a failed read is an
// error, never "no ads"; the model goes to the read and the platform model relabels the source line; at most 12
// ad-days reads, one id each, 3 at a time; the page has no load(), no write import and no innerHTML.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL, calls } from './_fixtures.mjs';
import { resetCache } from '../data.js';
import { session } from '../session.js';
import { goalState, goalsOf, stateSplit, wholePercents, tileModel, fadeRead, fadeState, fadingPick, groupRows, sourceLine, modelFor, runLimited, sortAds, filterAds, crossesAt, tireColumns, firstRows, DASH } from '../pages/creative/ww/model.js';
import { creativeFor, goalsFor, fadingFor, creativePath } from '../pages/creative/ww/reads.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await useFixtures();
const brand = () => session().brands.find(b => b.id === NL);
const WIN = { from: '2026-11-21', to: '2026-11-27', dates: 'Nov 21 to 27', preset: 'last-7' };
const G = goalsOf({ value: 35, name: 'Goal CPA $35' }, { value: 2.2, name: 'Meta goal 2.2x' });
const days = (ctr, freq) => ctr.map((c, i) => ({ date: '2026-11-' + String(10 + i).padStart(2, '0'), ctr: c, frequency: freq[i] }));
const flat = (v, n = 7) => Array(n).fill(v);

await ok('goal state per ad: Meeting, Under, Too early (under 3 days or under 2x goal spent); lead ads have none', () => {
  assert.equal(goalState({ spend: 500, age: 10, cpa: 30, roas: 1.5 }, G), 'meeting', 'cost per sale under goal');
  assert.equal(goalState({ spend: 500, age: 10, cpa: 60, roas: 2.4 }, G), 'meeting', 'ROAS over goal');
  assert.equal(goalState({ spend: 500, age: 10, cpa: 60, roas: 1.2 }, G), 'under');
  assert.equal(goalState({ spend: 500, age: 10, cpa: null, roas: null }, G), 'under', 'no sales on enough spend is under goal');
  assert.equal(goalState({ spend: 69, age: 10, cpa: 20, roas: 3 }, G), 'early', 'under 2x the goal cost spent');
  assert.equal(goalState({ spend: 900, age: 2, cpa: 20, roas: 3 }, G), 'early', 'under 3 days');
  assert.equal(goalState({ spend: 900, age: 10, cpa: 20, obj: 'leads' }, G), null, 'a lead ad is left out');
  assert.equal(goalState({ spend: 900, age: 10, cpa: 20 }, goalsOf(null, null)), null, 'no goal, no state');
});
await ok('the three shares of spend add up to 1, and their whole percents to 100', () => {
  const ads = [{ spend: 333, age: 10, cpa: 20 }, { spend: 333, age: 10, cpa: 90 }, { spend: 334, age: 1, cpa: 20 }, { spend: 999, obj: 'leads', age: 10 }];
  const s = stateSplit(ads, G);
  assert.equal(s.total, 1000, 'lead ads are not in the split');
  assert.ok(Math.abs(s.parts.reduce((t, p) => t + p.share, 0) - 1) < 1e-9);
  assert.equal(s.parts.reduce((t, p) => t + p.pct, 0), 100);
  assert.deepEqual(s.parts.map(p => p.id), ['meeting', 'under', 'early']);
  assert.deepEqual(wholePercents([1 / 3, 1 / 3, 1 / 3]).reduce((a, b) => a + b, 0), 100);
});
await ok('fading: CTR down 20%+ with frequency up; close is 10 to 20%; under 14 days of rows is never fading', () => {
  const fading = days([...flat(0.015), ...flat(0.011)], [...flat(2), ...flat(2.6)]);
  assert.equal(fadeState(fadeRead(fading)), 'fading');
  assert.equal(fadeState(fadeRead(days([...flat(0.015), ...flat(0.011)], [...flat(2), ...flat(1.9)]))), 'steady', 'frequency down is not fading');
  assert.equal(fadeState(fadeRead(days([...flat(0.015), ...flat(0.0130)], [...flat(2), ...flat(2.2)]))), 'close');
  assert.equal(fadeState(fadeRead(days([...flat(0.015), ...flat(0.015)], [...flat(2), ...flat(2.5)]))), 'steady');
  const short = days([...flat(0.02, 6), ...flat(0.005, 7)], [...flat(2, 6), ...flat(4, 7)]);
  assert.equal(short.length, 13);
  assert.equal(fadeRead(short), null);
  assert.equal(fadeState(fadeRead(short)), 'few', 'thirteen days of a steep drop is still not fading');
  const r = fadeRead(fading);
  assert.ok(Math.abs(r.ctr - (0.011 / 0.015 - 1)) < 1e-9 && r.frequency > 0);
});
await ok('group rows: shares add up to 1, Untagged pinned last, under 30 sales flagged small sample', () => {
  const rows = groupRows([{ key: 'Untagged', ads: 3, spend: 4000, purchases: 50 }, { key: 'Gifting', ads: 2, spend: 1000, purchases: 20 }, { key: 'Bundle', ads: 4, spend: 3000, purchases: 130 }]);
  assert.deepEqual(rows.map(r => r.key), ['Bundle', 'Gifting', 'Untagged']);
  assert.ok(Math.abs(rows.reduce((t, r) => t + r.spendShare, 0) - 1) < 1e-9);
  assert.ok(Math.abs(rows.reduce((t, r) => t + r.salesShare, 0) - 1) < 1e-9);
  assert.deepEqual(rows.map(r => r.small), [false, true, false]);
  assert.equal(groupRows([{ key: null, spend: 10, purchases: 1 }])[0].key, 'Untagged', 'a missing key is Untagged');
});
await ok('tiles: a dash, never 0, with no ads; a failed read is an error, never "no ads"', async () => {
  const none = tileModel({ state: 'ok', ads: [] }, G);
  assert.equal(none.state, 'empty');
  assert.equal(none.count, null);
  assert.equal(none.meeting, null);
  assert.equal(DASH, '-');
  const err = tileModel({ state: 'error', stateNote: 'HTTP 502', ads: [] }, G);
  assert.equal(err.state, 'error');
  assert.equal(err.count, undefined, 'an error carries no count');
  /* the read itself: a worker failure comes back as an error, with its words */
  await useFixtures({ 'hub-creative': new Error('HTTP 502') });
  const r = await creativeFor(brand(), WIN, 'tw_pixel');
  assert.equal(r.state, 'error');
  assert.match(r.stateNote, /502/);
  assert.equal(tileModel(r, G).state, 'error');
  await useFixtures();
});
await ok('the model goes to the read; one request for the creative path; the platform model relabels the source line', async () => {
  calls.length = 0; resetCache();
  const r = await creativeFor(brand(), WIN, 'tw_first');
  assert.equal(r.state, 'ok');
  const mine = calls.filter(c => c.includes('/api/hub/creative'));
  assert.equal(mine.length, 1, 'metrics.ads and the page share one cached read');
  assert.match(mine[0], /model=fullFirstClick/);
  assert.equal(mine[0], 'profit ' + creativePath(brand(), WIN, 'tw_first'));
  calls.length = 0; resetCache();
  await creativeFor(brand(), WIN, 'platform');
  assert.match(calls.find(c => c.includes('/api/hub/creative')), /model=platform/);
  assert.deepEqual(sourceLine('tw_pixel'), { text: 'Sales, ROAS and cost per sale: Triple Whale, last platform click. Spend, CTR, hook and hold: Meta.', logo: 'triple_whale' });
  assert.match(sourceLine('tw_first').text, /Triple Whale, first click/);
  const p = sourceLine('platform');
  assert.equal(p.logo, 'meta');
  assert.ok(!/Triple Whale/.test(p.text) && /Meta’s own count/.test(p.text));
  assert.equal(modelFor('tw_pixel', { connections: ['meta', 'shopify'] }), 'platform', 'no Triple Whale: the platform count');
  assert.equal(modelFor('tw_first', { connections: ['meta', 'triple_whale'] }), 'tw_first');
});
await ok('the page read keeps the keys metrics.ads drops, and the sample world fills fatigue, weeks and the rollups', async () => {
  const r = await creativeFor(brand(), WIN, 'tw_pixel');
  const a = r.ads.find(x => x.id === 'ad_nl_101');
  assert.equal(a.format, 'Video');
  assert.equal(a.obj, 'sales');
  assert.ok(a.setShare > 0 && a.setShare <= 1);
  assert.ok(a.adset && a.adset.spend > 0);
  assert.equal(r.fatigue.length, 7);
  assert.equal(r.weeks.length, 12);
  assert.ok(r.by_angle.length && r.by_format.length && r.by_type.length);
  assert.equal(groupRows(r.by_angle).slice(-1)[0].key, 'Untagged');
  assert.equal(r.ads.find(x => x.id === 'ad_nl_141').obj, 'leads');
  const g = await goalsFor(brand());
  assert.deepEqual([g.cpa, g.roas], [35, 2.2], 'the Meta goals from Brand settings');
});
await ok('at most 12 ad-days reads, one id each, never more than 3 at a time', async () => {
  const ads = Array.from({ length: 20 }, (_, i) => ({ id: 'ad_t_' + i, spend: 1000 - i, age: 10 }));
  assert.equal(fadingPick([...ads, { id: 'young', spend: 5000, age: 7 }]).some(a => a.id === 'young'), false, 'under 8 days is not checked');
  calls.length = 0; resetCache();
  const rows = await fadingFor(brand(), ads, 'tw_pixel', { to: WIN.to });
  const reads = calls.filter(c => c.includes('/api/hub/ad-days'));
  assert.equal(rows.length, 12);
  assert.equal(reads.length, 12);
  for (const c of reads) { const q = new URLSearchParams(c.split('?')[1]); assert.ok(!q.get('ads').includes(','), 'one id per read'); assert.equal(q.get('model'), 'lastPlatformClick'); }
  let now = 0, top = 0;
  await runLimited(Array.from({ length: 12 }), 3, async () => { now++; top = Math.max(top, now); await new Promise(r => setTimeout(r, 2)); now--; });
  assert.equal(top, 3);
});
await ok('Done when (sample): one fading ad, one close, the rest steady or too few days', async () => {
  const r = await creativeFor(brand(), WIN, 'tw_pixel');
  const rows = await fadingFor(brand(), r.ads, 'tw_pixel', { to: WIN.to });
  assert.deepEqual(rows.filter(x => x.state === 'fading').map(x => x.ad.id), ['ad_nl_121']);
  assert.deepEqual(rows.filter(x => x.state === 'close').map(x => x.ad.id), ['ad_nl_101']);
  assert.ok(rows.every(x => ['fading', 'close', 'steady', 'few'].includes(x.state)));
  const t = tileModel(r, G);
  assert.equal(t.state, 'ok');
  assert.equal(t.split.parts.reduce((s, p) => s + p.pct, 0), 100);
});
await ok('the wall: sort, the state and group filters, three rows', () => {
  const ads = [{ id: 'a', spend: 10, cpa: 50, age: 9, angle: 'X' }, { id: 'b', spend: 300, cpa: 20, age: 9, angle: null }, { id: 'c', spend: 200, cpa: null, age: 1, angle: 'X' }];
  assert.deepEqual(sortAds(ads, 'spend').map(a => a.id), ['b', 'c', 'a']);
  assert.deepEqual(sortAds(ads, 'cpa').map(a => a.id), ['b', 'a', 'c'], 'no value last');
  assert.deepEqual(filterAds(ads, { states: ['early'], goals: G }).map(a => a.id), ['a', 'c']);
  assert.deepEqual(filterAds(ads, { group: { by: 'angle', key: 'Untagged' } }).map(a => a.id), ['b']);
  assert.deepEqual(filterAds(ads, { states: ['fading'], fading: new Set(['c']) }).map(a => a.id), ['c']);
  assert.equal(firstRows(1000), 12);
  assert.equal(firstRows(350, { phone: true }), 6);
  assert.equal(crossesAt(tireColumns([{ label: 'Week 2', cpa: 30, orders: 40 }, { label: 'Week 3', cpa: 40, orders: 3 }, { label: 'Week 4', cpa: 45, orders: 20 }]), 35), 'Week 4', 'a small sample bucket is skipped');
});
await ok('the page has no load(); no write import, no innerHTML, no fetch in the page or its folder', async () => {
  const page = (await import('../pages/creative/what-works.js')).default;
  assert.ok(page && typeof page.render === 'function' && !('load' in page));
  assert.deepEqual(page.controls, ['range', 'compare', 'attribution']);
  const files = [path.join(ROOT, 'pages', 'creative', 'what-works.js'), ...fs.readdirSync(path.join(ROOT, 'pages', 'creative', 'ww')).map(f => path.join(ROOT, 'pages', 'creative', 'ww', f))];
  for (const f of files) {
    const s = fs.readFileSync(f, 'utf8');
    const code = s.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/write\.js/.test(code), path.basename(f) + ' imports no write.js');
    assert.ok(!/innerHTML|\bhtml\s*:/.test(s), path.basename(f) + ' has no innerHTML');
    assert.ok(!/\bfetch\b/.test(code), path.basename(f) + ' has no fetch');
    assert.ok(!/\bmethod\s*:/.test(code), path.basename(f) + ' has no method key');
  }
  assert.match(fs.readFileSync(path.join(ROOT, 'router.js'), 'utf8'), /'creative\/what-works'/);
});

done('whatworks');
