// node tests/fatigue.mjs (from profit/v6). Creative > What works, the new look's fatigue watch list (ww/watch.js,
// ww/reads.js watchFor, metrics.adDaysEach): every ad at $50 or more is watched (never under the floor); an unread or
// failed ad is never counted as fading or not fading; fatigue says Refresh and never Cut, and keeps an ad above goal or the
// main ad of a working ad set running; sort by spend or CTR drop; 50 ads a read through /api/hub/ad-days-each, 2 reads at
// a time, progress as batches land, a 404 falls back to one ad-days read per ad; the sample world has enough ads.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done, NL } from './_fixtures.mjs';
import { resetCache, setReader } from '../data.js';
import { session } from '../session.js';
import { goalsOf } from '../pages/creative/ww/model.js';
import { creativeFor, watchFor, WATCH_TIMEOUT } from '../pages/creative/ww/reads.js';
import { watchTileText } from '../pages/creative/ww/watch-view.js';
import { watchPick, watchRow, failedRow, watchSummary, verdict, sortWatch, mainOfWorkingSet, paintLater, WATCH_MIN } from '../pages/creative/ww/watch.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await useFixtures();
const brand = () => session().brands.find(b => b.id === NL);
const WIN = { from: '2026-11-21', to: '2026-11-27', dates: 'Nov 21 to 27', preset: 'last-7' };
const G = goalsOf({ value: 35, name: 'Goal CPA $35' }, { value: 2.2, name: 'Meta goal 2.2x' });
const DAYS14 = (ctr0, ctr1, f0, f1) => Array.from({ length: 14 }, (_, i) => ({ date: '2026-11-' + String(14 + i).padStart(2, '0'), impressions: 10000, reach: Math.round(10000 / (i < 7 ? f0 : f1)), clicks: Math.round(10000 * (i < 7 ? ctr0 : ctr1)) }))
  .map(d => ({ ...d, ctr: d.clicks / d.impressions, frequency: d.impressions / d.reach }));
const W = (id, spend, extra = {}) => ({ id, name: 'Ad ' + id, spend, age: 30, obj: 'sales', ...extra });
const TO = '2026-11-27';

await ok('every ad at $50 or more is watched (not the top 12); the floor never goes under $50', () => {
  const ads = [...Array.from({ length: 30 }, (_, i) => W(String(1000 + i), 60 + i * 10)), W('49', 49.99), W('lead', 80, { obj: 'leads' })];
  assert.equal(watchPick(ads).length, 31, 'all 30 sales ads and the lead ad, never the $49.99 one');
  assert.ok(!watchPick(ads).some(a => a.id === '49'));
  assert.equal(watchPick(ads, 10).length, 31, 'a floor under $50 is $50');
  assert.equal(watchPick(ads, 250).length, 11);
  assert.deepEqual(watchPick(ads).slice(0, 2).map(a => a.id), ['1029', '1028'], 'biggest first');
  assert.equal(WATCH_MIN, 50);
});
await ok('an unread ad is never counted, fading or not; a failed ad is failed, never steady', () => {
  const ads = [W('1', 900), W('2', 600), W('3', 300), W('4', 100)];
  const fade = watchRow(ads[0], DAYS14(0.015, 0.010, 2, 2.6), TO);
  assert.equal(fade.state, 'fading');
  const s1 = watchSummary([fade], ads);
  assert.deepEqual([s1.watched, s1.read, s1.judged, s1.fading, s1.unread, s1.done], [4, 1, 1, 1, 3, false], 'three unread ads are unread, not steady');
  const steady = watchRow(ads[1], DAYS14(0.012, 0.012, 2, 2), TO);
  const few = watchRow(ads[2], DAYS14(0.012, 0.012, 2, 2).slice(-5), TO);
  assert.equal(few.state, 'few');
  assert.equal(verdict(few, G).text, 'Not enough recent days to judge.');
  const s2 = watchSummary([fade, steady, few, failedRow(ads[3])], ads);
  assert.deepEqual([s2.read, s2.judged, s2.fading, s2.few, s2.failed, s2.unread, s2.done], [3, 2, 1, 1, 1, 0, true]);
  assert.ok(Math.abs(s2.share - 900 / 1900) < 1e-9, 'share of all spend');
  assert.equal(watchSummary([fade], ads, 1000).watched, 0, 'the minimum spend filter applies to the tile');
  assert.equal(watchSummary([], ads).done, false);
});
await ok('fatigue says Refresh, never Cut; above goal or the main ad of a working set says keep it running', () => {
  const row = ad => watchRow(ad, DAYS14(0.015, 0.010, 2, 2.6), TO);
  const above = verdict(row(W('a', 900, { roas: 3, cpa: 20 })), G);
  assert.equal(above.action, 'refresh');
  assert.equal(above.text, 'Refresh: make a new version. Still above goal, keep it running.');
  const main = verdict(row(W('b', 900, { roas: 1.5, cpa: 60, setRank: 1, setShare: 0.7, adset: { roas: 2.6 } })), G);
  assert.equal(main.text, 'Refresh: make a new version. Main ad of a working ad set, keep it running.');
  assert.equal(mainOfWorkingSet({ setRank: 1, adset: { roas: 1.8 } }, G), false, 'a set under goal is not a working set');
  assert.equal(mainOfWorkingSet({ setRank: 3, setShare: 0.1, adset: { roas: 3 } }, G), false, 'a small ad of a working set is not the main ad');
  const under = verdict(row(W('c', 900, { roas: 1.2, cpa: 80, setRank: 3, setShare: 0.1, adset: { roas: 1.8 } })), G);
  assert.match(under.text, /^Refresh: make a new version\./);
  for (const v of [above, main, under]) assert.ok(!/\bcut\b|pause|turn (it )?off/i.test(v.text), 'never Cut: ' + v.text);
  assert.equal(verdict(watchRow(W('d', 900), DAYS14(0.015, 0.0130, 2, 2.2), TO), G).action, 'watch', 'close is Watch');
  assert.equal(verdict(watchRow(W('e', 900), DAYS14(0.015, 0.015, 2, 2), TO), G).action, null, 'steady says nothing');
  const src = ['watch.js', 'watch-view.js'].map(f => fs.readFileSync(path.join(ROOT, 'pages', 'creative', 'ww', f), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/'[^'\n]*\bCut\b[^'\n]*'/.test(src), 'no Cut string in the watch list');
});
await ok('sort by spend or by how much CTR dropped (unjudged last)', () => {
  const r = (id, spend, ctr) => ({ ad: { id, spend }, read: ctr == null ? null : { ctr }, state: ctr == null ? 'few' : 'steady' });
  const rows = [r('a', 100, -0.1), r('b', 500, null), r('c', 300, -0.4), r('d', 200, 0.05)];
  assert.deepEqual(sortWatch(rows, 'spend').map(x => x.ad.id), ['b', 'c', 'd', 'a']);
  assert.deepEqual(sortWatch(rows, 'drop').map(x => x.ad.id), ['c', 'a', 'd', 'b']);
});
await ok('batching: 50 ads a read through /api/hub/ad-days-each, 2 at a time, each ad on its own, progress as batches land', async () => {
  const ads = Array.from({ length: 137 }, (_, i) => W(String(5000000 + i), 2000 - i * 10));
  let now = 0, top = 0, n = 0;
  const seen = [];
  setReader(async p => {
    seen.push(p); const k = n++; now++; top = Math.max(top, now);
    await new Promise(r => setTimeout(r, 3));
    now--;
    const ids = new URLSearchParams(p.split('?')[1]).get('ads').split(',');
    /* the second read answers only 10 of its ids: the other 40 stay failed, never steady */
    const keep = k === 1 ? ids.slice(0, 10) : ids;
    return { ads: Object.fromEntries(keep.map(id => [id, DAYS14(0.012, id.endsWith('7') ? 0.008 : 0.012, 2, id.endsWith('7') ? 2.5 : 2)])) };
  }, { sample: false });
  resetCache();
  const progress = [];
  const rows = await watchFor(brand(), ads, { to: TO, onRows: r => progress.push(r.length) });
  const reads = seen.filter(p => p.startsWith('/api/hub/ad-days-each?'));
  assert.equal(reads.length, 3, '137 ads = 3 reads of at most 50');
  for (const p of reads) { const q = new URLSearchParams(p.split('?')[1]); assert.ok(q.get('ads').split(',').length <= 50); assert.equal(q.get('to'), TO); assert.equal(q.get('days'), '14'); }
  assert.equal(seen.filter(p => p.startsWith('/api/hub/ad-days?')).length, 0, 'no one-ad reads');
  assert.equal(top, 2, 'two reads at a time');
  assert.equal(rows.length, 137);
  assert.deepEqual(progress, [...progress].sort((a, b) => a - b), 'progress only grows');
  assert.equal(progress.length, 3);
  assert.equal(progress[progress.length - 1], 137);
  const s = watchSummary(rows, ads);
  assert.equal(s.failed, 40, 'ids the worker did not answer are failed rows');
  assert.equal(s.read, 97);
  assert.ok(s.fading > 0 && rows.filter(x => x.state === 'fading').every(x => x.ad.id.endsWith('7')));
  /* a read that errors is failed for every ad in it */
  setReader(async () => { throw Object.assign(new Error('HTTP 500'), { status: 500 }); }, { sample: false });
  resetCache();
  const bad = await watchFor(brand(), ads.slice(0, 60), { to: TO });
  assert.deepEqual([watchSummary(bad, ads.slice(0, 60)).failed, watchSummary(bad, ads.slice(0, 60)).fading, watchSummary(bad, ads.slice(0, 60)).judged], [60, 0, 0]);
  /* a 404 (no route, or an unknown brand): one ad-days read per ad for the 12 biggest only, the rest Not read */
  const old = [];
  setReader(async p => { old.push(p); if (p.startsWith('/api/hub/ad-days-each')) throw Object.assign(new Error('Not found'), { status: 404 }); return { days: DAYS14(0.012, 0.012, 2, 2) }; }, { sample: false });
  resetCache();
  const steps = [];
  const fb = await watchFor(brand(), ads, { to: TO, onRows: r => steps.push(r.length) });
  assert.equal(fb.length, 137);
  assert.equal(old.filter(p => p.startsWith('/api/hub/ad-days?')).length, 12, 'capped at 12 one-ad reads');
  const fs2 = watchSummary(fb, ads);
  assert.deepEqual([fs2.judged, fs2.failed, fs2.fading], [12, 125, 0]);
  assert.ok(fb.filter(r => r.failed).every(r => r.note === 'Not read' && verdict(r, G).text === 'Not read.'));
  assert.ok(steps.length >= 12, 'progress after each one-ad read');
  /* a newer run stops the reads not yet started */
  resetCache();
  let live = true; const asked = [];
  setReader(async p => { asked.push(p); live = false; return { ads: {} }; }, { sample: false });
  await watchFor(brand(), ads, { to: TO, alive: () => live });
  assert.ok(asked.length <= 2, 'at most the reads already started');
  await useFixtures();
});
await ok('the sample world (new look): 40 more ads, fading ones, the $50 floor leaves some out; the old look keeps its 9', async () => {
  const r = await creativeFor(brand(), WIN, 'tw_pixel', { watch: true });
  assert.equal(r.ads.length, 49);
  assert.equal((await creativeFor(brand(), WIN, 'tw_pixel')).ads.length, 9);
  const rows = await watchFor(brand(), r.ads, { to: WIN.to });
  const s = watchSummary(rows, r.ads);
  assert.ok(s.watched < r.ads.length, 'ads under $50 are not watched');
  assert.ok(s.fading >= 5 && s.close >= 3 && s.few >= 1, JSON.stringify(s));
  assert.equal(s.done, true);
});
await ok('the old look is untouched: the watch list draws only behind isV7()', () => {
  const src = fs.readFileSync(path.join(ROOT, 'pages', 'creative', 'what-works.js'), 'utf8');
  assert.match(src, /if \(ads\.length && V7\) \{[\s\S]*?watchFor\(/);
  assert.match(src, /\} else if \(ads\.length\) \{\s*fadingFor\(/);
  assert.match(src, /creativeFor\(ctx\.brand, rowsWin, model, \{ fresh, watch: isV7\(\) \}\)/);
});

await ok('over 100 ads: every batch lands and the list draws to the end with no animation frame (a hidden pane never runs one)', async () => {
  assert.equal(typeof globalThis.requestAnimationFrame, 'undefined', 'node has no frames, like a hidden tab');
  const ads = Array.from({ length: 163 }, (_, i) => W(String(7000000 + i), 3000 - i * 15));
  setReader(async p => {
    await new Promise(r => setTimeout(r, 2 + Math.random() * 6));
    const ids = new URLSearchParams(p.split('?')[1]).get('ads').split(',');
    return { ads: Object.fromEntries(ids.map(id => [id, DAYS14(0.012, id.endsWith('3') ? 0.008 : 0.012, 1.1, id.endsWith('3') ? 1.3 : 1.1)])) };
  }, { sample: false });
  resetCache();
  let shown = null, draws = 0;
  const paint = paintLater(rows => { shown = rows; }, () => { draws++; });
  const rows = await watchFor(brand(), ads, { to: TO, onRows: paint });
  paint(rows);
  await new Promise(r => setTimeout(r, 80));
  assert.ok(draws >= 1, 'the timer drew');
  const s = watchSummary(shown, ads);
  assert.equal(s.watched, 163);
  assert.equal(s.done, true, 'all 4 batches counted');
  assert.equal(s.read, 163);
  assert.ok(s.fading > 0);
  const src = fs.readFileSync(path.join(ROOT, 'pages', 'creative', 'what-works.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/requestAnimationFrame/.test(src), 'What works draws the watch list on a timer, never a frame');
  await useFixtures();
});

await ok('a batch that stalls: after the timeout its ads are Not read, the list finishes, nothing unread counts as steady', async () => {
  assert.equal(WATCH_TIMEOUT, 20e3, '20 seconds on the page');
  const ads = Array.from({ length: 120 }, (_, i) => W(String(8000000 + i), 2500 - i * 10));
  let n = 0;
  setReader(async p => {
    const k = n++;
    if (k === 1) return new Promise(() => {});   /* the second batch never answers */
    const ids = new URLSearchParams(p.split('?')[1]).get('ads').split(',');
    return { ads: Object.fromEntries(ids.map(id => [id, DAYS14(0.012, 0.012, 1.1, 1.1)])) };
  }, { sample: false });
  resetCache();
  const seen = [];
  const t0 = Date.now();
  const rows = await watchFor(brand(), ads, { to: TO, timeoutMs: 60, onRows: r => seen.push(r) });
  assert.ok(Date.now() - t0 < 2000, 'finishes instead of waiting forever');
  const s = watchSummary(rows, ads);
  assert.deepEqual([s.watched, s.done, s.read, s.failed, s.fading, s.judged], [120, true, 70, 50, 0, 70]);
  assert.ok(rows.filter(r => r.failed).every(r => r.note === 'Not read' && r.state === 'failed'), 'stalled ads are Not read, never steady');
  assert.equal(rows.filter(r => r.state === 'steady').length, 70);
  const t = watchTileText(rows, ads, 50, 'USD');
  assert.ok(!/Checking|Checked \d+ of \d+$/.test(t.lines[0]), 'the tile stops saying Checking: ' + t.lines.join(' | '));
  assert.ok(t.lines.some(x => /50 not read/.test(x)), t.lines.join(' | '));
  await useFixtures();
});

done('fatigue');
