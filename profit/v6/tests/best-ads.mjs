// node tests/best-ads.mjs (from profit/v6). Creative > Best ads (2026-12-13): the window, the three reads joined into
// Videos and Stills, the tags, the file names, the words, the menu tab and the router.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { WINDOWS, DEFAULT_WINDOW, windowOf, rangeOf, KINDS, adsPath, adOf, joinBest, tagsOf, isSale, isWarm, fileName, ruleLine, answerLine, sampleBest } from '../pages/creative/best-model.js';
import { BUILT } from '../router.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const src = f => fs.readFileSync(path.join(HERE, '..', f), 'utf8');

await ok('window: 12 months by default, ends yesterday, all time from 2015', () => {
  assert.equal(DEFAULT_WINDOW, '365');
  assert.deepEqual(WINDOWS.map(w => w.label), ['30 days', '90 days', '12 months', 'All time']);
  assert.equal(windowOf('nope').id, '365');
  assert.deepEqual(rangeOf('30', '2026-12-13'), { from: '2026-11-13', to: '2026-12-12' });
  assert.deepEqual(rangeOf('365', '2026-12-13'), { from: '2025-12-13', to: '2026-12-12' });
  assert.deepEqual(rangeOf('all', '2026-03-01'), { from: '2015-01-01', to: '2026-02-28' });
});

await ok('reads: one per kind, Triple Whale last click, the best sort', () => {
  assert.deepEqual(KINDS.map(k => k.format), ['video', 'static', 'carousel']);
  const p = adsPath('brand_dartee_golf', { from: '2025-12-13', to: '2026-12-12' }, 'video');
  assert.match(p, /^\/api\/ads\?act=brand_dartee_golf&/);
  for (const q of ['sort=best', 'attr=lastPlatformClick', 'format=video', 'limit=40', 'from=2025-12-13', 'to=2026-12-12']) assert.ok(p.includes(q), q);
});

await ok('join: videos and stills apart, carousels with stills, most sales first, counts added, a failed kind named', () => {
  const best = (missed, creatives) => ({ min_sales: 10, cpa_mult: 1.25, cpa_line: 58.75, basis: 'target_cpa', missed_on_cost: missed, creatives });
  const j = joinBest([
    { kind: 'video', data: { target_cpa: 47, ads: [{ ad_id: 1, name: 'V1', media_type: 'video', purchases: 20, cpa: 40 }, { ad_id: 2, name: 'V2', media_type: 'video', purchases: 73, cpa: 50, copies: 3 }], best: best(2, 300) } },
    { kind: 'static', data: { ads: [{ ad_id: 3, name: 'S1', media_type: 'image', purchases: 15, cpa: 30 }], best: best(4, 900) } },
    { kind: 'carousel', data: null, error: new Error('timeout') },
  ]);
  assert.deepEqual(j.videos.map(a => a.name), ['V2', 'V1']);
  assert.deepEqual(j.stills.map(a => a.name), ['S1']);
  assert.equal(j.missed, 6); assert.equal(j.creatives, 1200); assert.equal(j.line, 58.75);
  assert.deepEqual(j.failed, ['carousel']); assert.equal(j.goal, 47);
  assert.equal(j.videos[0].copies, 3); assert.equal(j.videos[0].video, true); assert.equal(j.videos[0].id, '2');
  const sTies = joinBest([{ kind: 'static', data: { ads: [{ ad_id: 'a', purchases: 15, cpa: 57 }, { ad_id: 'b', purchases: 15, cpa: 24 }] } }]);
  assert.deepEqual(sTies.stills.map(a => a.id), ['b', 'a'], 'a tie on sales goes to the cheaper sale');
  assert.equal(joinBest([{ kind: 'video', data: { ads: [], attr_missing: true } }]).noTw, true);
});

await ok('tags: copies, warm audience, sale ad, partnership; only from words in the ad', () => {
  const ids = a => tagsOf(adOf(a)).map(t => t.id);
  assert.deepEqual(ids({ ad_id: 1, name: 'E38 Bubble Gum Gator BOGO', copies: 3 }), ['copies', 'sale']);
  assert.deepEqual(ids({ ad_id: 2, name: 'EA vh3404', adset: 'Early access | Warm' }), ['warm'], 'the server sends the ad set name as adset');
  assert.deepEqual(ids({ ad_id: 3, name: '298 A', headline: 'One belt. Thousands of fans.' }), []);
  assert.deepEqual(ids({ ad_id: 4, name: 'Jett | Product', partnership: true }), ['partner']);
  assert.ok(isSale({ body: 'Holiday 20% off today' })); assert.ok(!isSale({ name: 'Wholesale page' }), 'a word inside another word is not a sale');
  assert.ok(isWarm({ campaign: 'Retargeting 180d' })); assert.ok(!isWarm({ adset: 'Broad US' }));
});

await ok('file names: safe letters, the right ending, never empty', () => {
  assert.equal(fileName({ name: 'JD, 291 B | Holiday 20% Off', id: '9' }, 'mp4'), 'JD 291 B Holiday 20 Off.mp4');
  assert.equal(fileName({ name: '||', id: '123' }, 'jpg'), '123.jpg');
  assert.ok(fileName({ name: 'x'.repeat(200) }, 'jpg').length <= 84);
});

await ok('words: the rule names the line and the goal; the answer counts videos and stills', () => {
  const j = { noTw: false, line: 58.75, mult: 1.25, minSales: 10, basis: 'target_cpa', videos: [{}, {}], stills: [{}] };
  assert.equal(ruleLine(j, 47), 'The most sales, at least 10, at no more than $59 a sale (1.25x the $47 goal). Copies of one creative count once.');
  assert.match(ruleLine({ ...j, basis: 'actual_cpa' }, null), /no goal set/);
  assert.equal(answerLine(j, '12 months'), '2 videos and 1 still made the list in the last 12 months.');
  assert.equal(answerLine({ ...j, videos: [], stills: [] }, '30 days'), 'No ad cleared the bar in the last 30 days. Try a longer window.');
  assert.match(answerLine(j, 'All time'), /of all time\.$/);
});

await ok('sample: the page draws without a server', () => {
  const s = sampleBest();
  const j = joinBest(KINDS.map(k => ({ kind: k.id, data: s[k.id] })));
  assert.ok(j.videos.length && j.stills.length);
});

await ok('menu and router: Creative has a Best ads tab that loads pages/creative/best.js', () => {
  assert.ok(BUILT.has('creative/best'));
  assert.match(src('menu.js'), /t\('best', 'Best ads'\)/);
  assert.match(src('menu.js'), /'creative\/best': 'Best ads to remake'/);
  assert.match(src('pages/creative/overview.js'), /goCreative\(ctx, 'best'\)/);
});

done('best-ads.mjs');
