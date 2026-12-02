/* Offline checks for GET /api/hub/ad-days-each (src/addayseach.js): many ads, each day by day, one D1 query.
 *   node test-addayseach.mjs   (from profit/worker) */
import assert from 'node:assert/strict';
import { eachAsk, eachShape, adDaysEach, EACH_MAX } from './src/addayseach.js';

let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const P = o => new URLSearchParams(o);
const ids = k => Array.from({ length: k }, (_, i) => String(1200000 + i));

await ok('the ask: digits only, deduped, 14 days ending at to, never past today', () => {
  const a = eachAsk(P({ ads: '12345678,12345678,abc,99999', to: '2026-11-27' }), '2026-12-02');
  assert.deepEqual(a.ids, ['12345678', '99999']);
  assert.deepEqual([a.from, a.to, a.days], ['2026-11-14', '2026-11-27', 14]);
  assert.equal(eachAsk(P({ ads: '12345', to: '2027-01-01' }), '2026-12-02').to, '2026-12-02', 'a future to is today');
  assert.equal(eachAsk(P({ ads: '12345', days: '3' }), '2026-12-02').days, 14, 'days outside 7..28 is 14');
  assert.equal(eachAsk(P({ ads: '' }), '2026-12-02').error, 'ads is required');
  const bad = eachAsk(P({ ads: '12345', to: '2026-13-01' }), '2026-12-02');
  assert.deepEqual([bad.to, bad.from], ['2026-12-02', '2026-11-19'], 'a date that is not a date is today, never a throw');
  assert.equal(eachAsk(P({ ads: '12345', to: '2026-02-30' }), '2026-12-02').to, '2026-12-02');
});
await ok(`over ${EACH_MAX} ads is refused, never cut short (a cut ad would read as "not fading")`, () => {
  assert.equal(eachAsk(P({ ads: ids(EACH_MAX).join(',') }), '2026-12-02').ids.length, EACH_MAX);
  assert.match(eachAsk(P({ ads: ids(EACH_MAX + 1).join(',') }), '2026-12-02').error, /at most 50/);
});
await ok('every asked ad is in the answer; an ad with no rows is [] (read, nothing ran); days oldest first', () => {
  const out = eachShape([{ ad_id: 22222, date: '2026-11-20', spend: 5, impr: 100, reach: 50, clicks: 2 }, { ad_id: '22222', date: '2026-11-19', spend: 4, impr: 90, reach: 45, clicks: 1 }, { ad_id: '777', date: '2026-11-19' }], ['22222', '33333']);
  assert.deepEqual(Object.keys(out), ['22222', '33333']);
  assert.deepEqual(out['22222'].map(d => d.date), ['2026-11-19', '2026-11-20']);
  assert.deepEqual(out['22222'][1], { date: '2026-11-20', spend: 5, impressions: 100, reach: 50, clicks: 2 });
  assert.deepEqual(out['33333'], []);
});
await ok('one D1 query for the whole batch, bound brand, window, then ids', async () => {
  const seen = [];
  const env = { DB: { prepare: sql => ({ bind: (...b) => ({ all: async () => { seen.push({ sql, b }); return { results: [] }; } }) }) } };
  const ask = eachAsk(P({ ads: ids(30).join(','), to: '2026-11-27' }), '2026-12-02');
  const r = await adDaysEach(env, { act_id: 'brand_x' }, ask);
  assert.equal(seen.length, 1);
  assert.deepEqual(seen[0].b.slice(0, 3), ['brand_x', '2026-11-14', '2026-11-27']);
  assert.equal(seen[0].b.length, 33);
  assert.match(seen[0].sql, /GROUP BY d\.ad_id, d\.date/);
  assert.equal(Object.keys(r.ads).length, 30);
});
console.log(`test-addayseach: ${n} passed`);
