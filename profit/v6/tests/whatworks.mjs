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
import { resetCache, setReader } from '../data.js';
import { session } from '../session.js';
import { goalState, goalsOf, stateSplit, wholePercents, tileModel, fadeRead, fadeState, fadingPick, fadingSummary, groupRows, sourceLine, modelFor, runLimited, sortAds, filterAds, crossesAt, tireColumns, firstRows, cardGoal, applyThumbs, rebindFadeRows, countText, meetingText, freshNow, bestAd, wallCounts, isOff, BEST_MIN_SALES, DASH } from '../pages/creative/ww/model.js';
import { creativeFor, goalsFor, fadingFor, creativePath, thumbsFor } from '../pages/creative/ww/reads.js';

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
await ok('fading: CTR down 20%+ with frequency up 3%+; close is 10 to 20%; too few days in either half is never fading', () => {
  const fading = days([...flat(0.015), ...flat(0.011)], [...flat(2), ...flat(2.6)]);
  assert.equal(fadeState(fadeRead(fading)), 'fading');
  assert.equal(fadeState(fadeRead(days([...flat(0.015), ...flat(0.011)], [...flat(2), ...flat(1.9)]))), 'steady', 'frequency down is not fading');
  assert.equal(fadeState(fadeRead(days([...flat(0.015), ...flat(0.011)], [...flat(2), ...flat(2.04)]))), 'steady', 'frequency up 2% is not up');
  assert.equal(fadeState(fadeRead(days([...flat(0.015), ...flat(0.0130)], [...flat(2), ...flat(2.2)]))), 'close');
  assert.equal(fadeState(fadeRead(days([...flat(0.015), ...flat(0.015)], [...flat(2), ...flat(2.5)]))), 'steady');
  /* a steep drop with only 2 rows in the earlier 7 days is still not fading */
  const short = days([...flat(0.02), ...flat(0.005)], [...flat(2), ...flat(4)]).filter((_, i) => i >= 5);
  assert.equal(short.length, 9);
  assert.equal(fadeRead(short), null);
  assert.equal(fadeState(fadeRead(short)), 'few');
  const r = fadeRead(fading);
  assert.ok(Math.abs(r.ctr - (0.011 / 0.015 - 1)) < 1e-9 && r.frequency > 0);
});
await ok('fading reads the 14 days ending at the window end, not the last 14 rows; frequency is impressions over reach', () => {
  /* rows Nov 10 to 23 */
  const rows = days([...flat(0.015), ...flat(0.011)], [...flat(2), ...flat(2.6)]);
  assert.ok(fadeRead(rows, '2026-11-25'), 'the newest row 2 days before the end still reads');
  assert.equal(fadeRead(rows, '2026-11-26'), null, 'the newest row 3 days old: too few days');
  assert.equal(fadeRead(rows, '2026-11-30'), null);
  /* rows before the 14 days never count */
  const old = [{ date: '2026-10-01', clicks: 9999, impressions: 10000, reach: 100 }, ...rows];
  assert.deepEqual(fadeRead(old, '2026-11-23'), fadeRead(rows, '2026-11-23'));
  /* frequency = summed impressions over summed reach per half, not the mean of daily frequency */
  const R = Array.from({ length: 14 }, (_, i) => ({ date: '2026-11-' + String(10 + i).padStart(2, '0'), clicks: i < 7 ? 150 : 100, impressions: 10000, reach: i < 7 ? 5000 : 4000, frequency: 9 }));
  const f = fadeRead(R, '2026-11-23');
  assert.equal(f.freqBefore, 2);
  assert.equal(f.freqAfter, 2.5);
  assert.equal(fadeState(f), 'fading');
});
await ok('a failed or too-short day read is never "0 fading": a dash with the reason, or N of M checked', () => {
  const ad = { id: 'x', spend: 100 };
  const none = fadingSummary([], [ad], G);
  assert.deepEqual([none.n, none.note], [null, 'No ad old enough to check']);
  const bad = fadingSummary([{ ad, failed: true, state: 'failed' }, { ad, state: 'few' }], [ad], G);
  assert.deepEqual([bad.n, bad.note], [null, 'Could not read the days']);
  const few = fadingSummary([{ ad, state: 'few' }], [ad], G);
  assert.deepEqual([few.n, few.note], [null, 'Too few days to check']);
  const some = fadingSummary([{ ad, state: 'steady' }, { ad, state: 'few' }, { ad, failed: true, state: 'failed' }], [ad], G);
  assert.deepEqual([some.n, some.checked, some.picked], [0, 1, 3]);
});
await ok('goals: judged by the brand goal_metric; ROAS at goal is never under; a failed read is "Goal not loaded"', () => {
  const c = { value: 35, name: 'Goal CPA $35' }, r = { value: 2.2, name: 'Meta goal 2.20x' };
  const byRoas = goalsOf(c, r, { metric: 'roas' }), byCpa = goalsOf(c, r, { metric: 'cpa' });
  const ad = { spend: 500, age: 10, cpa: 30, roas: 1.8 };
  assert.equal(goalState(ad, byCpa), 'meeting');
  assert.equal(goalState(ad, byRoas), 'under', 'on a ROAS brand a cheap sale under the ROAS goal is under');
  assert.equal(goalState({ ...ad, cpa: 60, roas: 2.5 }, byCpa), 'meeting', 'ROAS at goal is never under');
  assert.deepEqual(cardGoal(byRoas), { measure: 'roas', value: 2.2 }, 'the card colors by the same measure');
  assert.deepEqual(cardGoal(byCpa), { measure: 'cpa', value: 35 });
  assert.equal(goalsOf(c, r, { metric: 'ncpa' }).measure, 'cpa');
  /* no cost goal: the spend floor from AOV over goal ROAS, else only the 3 day rule */
  const noCost = { value: null, name: 'No goal set' };
  const withAov = goalsOf(noCost, r, { metric: 'roas', aov: 88 });
  assert.equal(withAov.floor, 80);
  assert.equal(goalState({ spend: 70, age: 10, roas: 3 }, withAov), 'early');
  const noAov = goalsOf(noCost, r, { metric: 'roas' });
  assert.equal(noAov.floor, null);
  assert.equal(goalState({ spend: 5, age: 10, roas: 3 }, noAov), 'meeting');
  assert.equal(goalState({ spend: 5, age: 2, roas: 3 }, noAov), 'early');
  /* a failed read is not "no goal" */
  assert.equal(goalsOf(null, null).notLoaded, true);
  assert.equal(goalsOf({ value: null, notLoaded: true }, { value: null, notLoaded: true }).notLoaded, true);
  assert.equal(goalsOf(noCost, { value: null, name: 'No goal set' }).notLoaded, false, 'no goal set is not a failure');
  const t = tileModel({ state: 'ok', ads: [{ spend: 10, age: 5 }] }, goalsOf(null, null));
  assert.deepEqual([t.noGoal, t.notLoaded], [true, true]);
  const page = fs.readFileSync(path.join(ROOT, 'pages', 'creative', 'what-works.js'), 'utf8');
  assert.match(page, /'Goal not loaded\. ', retry/);
});
await ok('second review: zero-sale ads with no spend floor are Too early; redraws keep thumbnails and the last fading rows', () => {
  const r = { value: 2.2, name: 'Meta goal 2.20x' }, noCost = { value: null, name: 'No goal set' };
  const noFloor = goalsOf(noCost, r, { metric: 'roas' });
  assert.equal(goalState({ spend: 900, age: 20, purchases: 0, roas: 0 }, noFloor), 'early', 'no floor: no sale yet is too early');
  assert.equal(goalState({ spend: 900, age: 20, purchases: 3, roas: 1.1 }, noFloor), 'under', 'with sales it can be judged');
  assert.equal(goalState({ spend: 900, age: 20, purchases: 0, roas: 0 }, goalsOf(noCost, r, { metric: 'roas', aov: 88 })), 'under', 'with a floor, spent past it and no sale is under');
  /* thumbnails kept in a map and put back on the next draw's ad objects */
  const m = new Map([['a', 'https://img.example.com/a.jpg']]);
  const next = [{ id: 'a' }, { id: 'b', thumb: 'https://img.example.com/b.jpg' }];
  assert.equal(applyThumbs(next, m), 1);
  assert.equal(next[0].thumb, 'https://img.example.com/a.jpg');
  assert.equal(applyThumbs(next, m), 0, 'an ad with a thumb is left alone');
  /* last fading rows bound to the new ad objects; an ad no longer in the read drops out */
  const rows = [{ ad: { id: 'a', spend: 1 }, state: 'fading' }, { ad: { id: 'gone' }, state: 'close' }];
  const bound = rebindFadeRows(rows, next);
  assert.equal(bound.length, 1);
  assert.equal(bound[0].ad, next[0]);
  assert.equal(rebindFadeRows(null, next), null);
  const src = fs.readFileSync(path.join(ROOT, 'pages', 'creative', 'what-works.js'), 'utf8');
  assert.match(src, /fillThumbs\(shown\);\s*\}/, 'the wall reads thumbnails for whatever it shows');
  assert.match(src, /if \(playing\(\)\) \{ setTimeout\(paint/, 'a late thumbnail never redraws under a playing video');
  assert.match(src, /WAIT = setInterval\([\s\S]*?!panelOpen\(\) && !playing\(\)\) \{ stopWait\(\); run\(/, 'a skipped lx:fresh redraws when the sheet closes');
  assert.match(src, /KEEP = \{ key: keepKey, st, thumbs \}/);
  assert.match(src, /if \(st\.fadeRows \|\| st\.watchRows\) \{ drawFadeTile\(\); drawFading\(\); \}/, 'the last fading rows stay until the new ones land');
});
await ok('same rounding in the headline and key, 400+ at the cap, the weekly basis for new ads, lead ads out of a group filter', () => {
  const s = stateSplit([{ spend: 333, age: 10, cpa: 20 }, { spend: 333, age: 10, cpa: 90 }, { spend: 334, age: 1, cpa: 20 }], G);
  assert.equal(meetingText(s), s.parts[0].pct + '%');
  assert.equal(meetingText(null), DASH);
  const many = Array.from({ length: 400 }, (_, i) => ({ id: 'a' + i, spend: 10 }));
  const t = tileModel({ state: 'ok', ads: many }, G);
  assert.equal(countText(t.count, t.capped), '400+');
  assert.equal(countText(12, false), '12');
  assert.equal(countText(null, false), DASH);
  assert.equal(freshNow([{ fresh_share: 0.1 }, { fresh_share: 0.33 }]), 0.33, 'the tile is the line\'s last point');
  assert.equal(freshNow([]), null);
  const ads = [{ id: 'l', obj: 'leads', angle: 'X', spend: 5 }, { id: 's', angle: 'X', spend: 5 }];
  assert.deepEqual(filterAds(ads, { group: { by: 'angle', key: 'X' } }).map(a => a.id), ['s'], 'group rows count sales ads only, so the wall does too');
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
  assert.deepEqual(sourceLine('tw_pixel'), { text: 'Sales, ROAS and CPA: Triple Whale, last platform click. Spend, CTR, hook and hold: Meta.', logo: 'triple_whale' });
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
  assert.equal(g.measure, 'roas', 'judged by the sample brand goal_metric');
  await useFixtures({ 'brand-rules': new Error('HTTP 500') });
  const gf = await goalsFor(brand());
  assert.equal(gf.notLoaded, true, 'a failed rules read is Goal not loaded');
  assert.equal(gf.measure, null);
  await useFixtures();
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
  /* a newer run: alive() false stops the reads not yet started */
  let started = 0, live = true;
  await runLimited(Array.from({ length: 12 }), 3, async () => { started++; if (started === 3) live = false; await new Promise(r => setTimeout(r, 1)); }, () => live);
  assert.equal(started, 3, 'no read starts after the run is replaced');
  /* Refresh reads the days fresh: a plain run uses the kept answers, a fresh run asks again */
  calls.length = 0;
  await fadingFor(brand(), ads, 'tw_pixel', { to: WIN.to });
  assert.equal(calls.filter(c => c.includes('/api/hub/ad-days')).length, 0, 'kept answers');
  await fadingFor(brand(), ads, 'tw_pixel', { to: WIN.to, fresh: true });
  assert.equal(calls.filter(c => c.includes('/api/hub/ad-days')).length, 12, 'a fresh run asks again');
});
await ok('thumbnails come from the ad creative read (the creative read has none), merged by id, drawn after the page', async () => {
  const seen = [];
  setReader(async p => { seen.push(p); return { assets: { ad_1: { thumb: 'https://img.example.com/1.jpg' }, ad_2: { image: 'https://img.example.com/2.jpg' }, ad_3: null } }; }, { sample: false });
  const m = await thumbsFor(['ad_1', 'ad_2', 'ad_3']);
  assert.equal(m.get('ad_1'), 'https://img.example.com/1.jpg');
  assert.equal(m.get('ad_2'), 'https://img.example.com/2.jpg');
  assert.equal(m.has('ad_3'), false);
  assert.ok(seen.length && seen.every(p => p.startsWith('/api/ad-creatives?ads=')));
  setReader(async () => { throw new Error('down'); }, { sample: false });
  assert.equal((await thumbsFor(['ad_9'])).size, 0, 'a failed read leaves the placeholders');
  await useFixtures();
  const page = fs.readFileSync(path.join(ROOT, 'pages', 'creative', 'what-works.js'), 'utf8');
  assert.match(page, /drawTiles\(\); drawTools\(\); drawGroups\(\); drawWall\(\);\s*fillThumbs\(/, 'draw first, fill after');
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
await ok('audit 35: the wall buckets add up, the best ad has real spend and sales, off ads are marked', async () => {
  const g = goalsOf({ value: 25, name: 'Goal CPA $25' }, { value: 2.5, name: 'Goal ROAS 2.5x' }, { metric: 'cpa' });
  const ads = [
    { id: 'a', spend: 104, roas: 11.62, cpa: 20.8, purchases: 5, age: 2, status: 'ACTIVE' },   /* the audit's case: 2 days live = too early */
    { id: 'b', spend: 60, roas: 9, cpa: 12, purchases: 5, age: 10, status: 'ACTIVE' },        /* past the $50 floor, 5 sales */
    { id: 'c', spend: 900, roas: 3, cpa: 20, purchases: 45, age: 30, status: 'PAUSED' },      /* most sales on goal, off now */
    { id: 'd', spend: 120, roas: 6, cpa: 6, purchases: 2, age: 9, status: 'ACTIVE' },         /* on goal, only 2 sales */
    { id: 'e', spend: 300, roas: 1, cpa: 100, purchases: 3, age: 20 },                        /* under */
    { id: 'f', spend: 80, obj: 'leads', age: 20 },                                            /* a lead ad: no state */
  ];
  const c = wallCounts(ads, g);
  assert.deepEqual(c, { total: 6, meeting: 3, under: 1, early: 1, other: 1 });
  assert.equal(c.meeting + c.under + c.early + c.other, c.total, 'the chips add up to the total');
  assert.equal(BEST_MIN_SALES, 3);
  assert.equal(bestAd(ads, g).id, 'c', 'most sales on goal wins, never the 2 day 11.62x');
  assert.equal(bestAd(ads.filter(a => a.id !== 'c'), g).id, 'b');
  assert.equal(bestAd(ads.filter(a => a.id === 'a' || a.id === 'd'), g), null, 'too early or under 3 sales = no best ad');
  assert.equal(bestAd(ads, goalsOf(null, null)), null, 'no goal = no best ad');
  /* a ROAS-only brand with no AOV has no floor: the 3 sales bar still keeps a thin ad out */
  const r = goalsOf({ value: null }, { value: 2.5 }, { metric: 'roas' });
  assert.equal(bestAd([{ id: 'x', spend: 104, roas: 11.62, cpa: 52, purchases: 2, age: 10 }], r), null);
  assert.equal(isOff(ads[2]), true); assert.equal(isOff(ads[0]), false); assert.equal(isOff(ads[4]), false, 'no status = not known, no mark');
  const src = fs.readFileSync(path.join(ROOT, 'pages', 'creative', 'ww7.js'), 'utf8');
  assert.match(src, /label: 'CPA'[\s\S]*?label: 'Sales'[\s\S]*?label: 'Spend'/, 'tiles show CPA, sales and spend beside ROAS');
  assert.match(src, /'Off now'/, 'an off ad is marked');
  assert.match(src, /this\.win\.forToday \? h\('span', \{ class: 'l7-ww-yday' \}, 'Yesterday’s ads/, 'audit 28: the Today window says it shows yesterday');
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
  const src = fs.readFileSync(path.join(ROOT, 'pages', 'creative', 'what-works.js'), 'utf8');
  assert.match(src, /addEventListener\('lx:fresh', ON_FRESH\)/, 'a newer saved answer redraws the page');
  assert.match(src, /if \(!panelOpen\(\) && !playing\(\)\) \{ run\(el, ctx, false\); return; \}/, 'never under an open sheet');
  assert.match(src, /cleanup\(\) \{[\s\S]*?removeEventListener\('lx:fresh', ON_FRESH\)/, 'cleanup removes the listener');
});

done('whatworks');
