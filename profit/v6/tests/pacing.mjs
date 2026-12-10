// node tests/pacing.mjs (from profit/v6). Agency > All brands > Pacing: the pace math in metrics.js (pacingFrom,
// pacingStatus, pacingBenchMonth, pacingBenchDay, pacingRows), the words (pages/all-brands/pacing-model.js) and the
// reads (pages/all-brands/pacing-reads.js): day N of M in the brand's own time zone, the on pace projection, the %
// against the benchmark, the status buckets (exactly 10% behind is Within), no benchmark, last month across a year
// boundary, and the menu tab. No DOM, no network.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL } from './_fixtures.mjs';
import { pacingFrom, pacingStatus, pacingBenchMonth, pacingBenchDay, pacingRows, monthPace } from '../metrics.js';
import { paceSentence, pctText, headLine, bulletScale, vsFrom, stFrom, STATUSES } from '../pages/all-brands/pacing-model.js';
import { pacingBrand, loadPacing } from '../pages/all-brands/pacing-reads.js';
import { session } from '../session.js';
import { readFileSync } from 'node:fs';

const days = (ym, vals) => vals.map((v, i) => ({ date: ym + '-' + String(i + 1).padStart(2, '0'), value: v }));
const metric = (series, extra = {}) => ({ value: series.reduce((t, p) => t + p.value, 0), series, state: 'ok', scope: 'web', ...extra });
const month = (ym, n, v) => days(ym, Array(n).fill(v));

await ok('benchmark month: same month a year back, or the month before; January vs last month is December of the year before', () => {
  assert.equal(pacingBenchMonth('2026-12', 'year'), '2025-12');
  assert.equal(pacingBenchMonth('2026-12', 'month'), '2026-11');
  assert.equal(pacingBenchMonth('2027-01', 'month'), '2026-12');
  assert.equal(pacingBenchMonth('2027-01', 'year'), '2026-01');
  assert.equal(pacingBenchMonth('2027-03', 'month'), '2027-02');
});

await ok('benchmark day: day N clamped to the benchmark month (31 vs November is the 30th, Feb 29 vs 2025 is the 28th)', () => {
  assert.equal(pacingBenchDay('2026-11', 31), '2026-11-30');
  assert.equal(pacingBenchDay('2025-02', 29), '2025-02-28');
  assert.equal(pacingBenchDay('2025-12', 9), '2025-12-09');
});

await ok('status buckets: more than 10% behind, within 10% (exactly 10% is within), level is ahead, none', () => {
  assert.equal(pacingStatus(-0.25), 'behind');
  assert.equal(pacingStatus(-0.1001), 'behind');
  assert.equal(pacingStatus(0.9 / 1 - 1), 'within');   // -0.0999999... in floats
  assert.equal(pacingStatus(-0.1), 'within');
  assert.equal(pacingStatus(-0.03), 'within');
  assert.equal(pacingStatus(0), 'ahead');
  assert.equal(pacingStatus(0.28), 'ahead');
  assert.equal(pacingStatus(null), 'none');
  assert.equal(pacingStatus(NaN), 'none');
});

await ok('pacingFrom: day N of 31, so far, same day last year, %, gap, whole month, projection = Pace\'s monthPace', () => {
  const day = '2026-12-09';
  const cur = metric(days('2026-12', [500, 520, 480, 510, 530, 600, 610, 490, 300]));   // today a part day
  const bench = metric(month('2025-12', 31, 400));
  const last7 = { value: 3780, state: 'ok' };
  const P = pacingFrom({ cur, bench, last7, day, vs: 'year' });
  assert.equal(P.dim, 31); assert.equal(P.dayN, 9); assert.equal(P.benchDay, '2025-12-09');
  assert.equal(P.soFar, 4540); assert.equal(P.benchToDate, 3600); assert.equal(P.benchTotal, 12400);
  assert.equal(P.gap, 940);
  assert.ok(Math.abs(P.pct - (4540 / 3600 - 1)) < 1e-9);
  assert.equal(P.status, 'ahead'); assert.equal(P.beat, false);
  assert.equal(P.projection, monthPace({ mtd: 4540, day, last7: 3780 }).projected);
  assert.equal(P.projection, 4540 + 540 * 22);
  assert.equal(pctText(P), '+26%');
  assert.equal(paceSentence(P), '$4,540 so far, $940 ahead of Dec 9, 2025. On pace for $16,420; last December $12,400.');
});

await ok('pacingFrom: exactly 10% behind lands in Within 10%; 11% behind is Behind', () => {
  const day = '2026-12-10';
  const bench = metric(month('2025-12', 31, 100));
  const P = pacingFrom({ cur: metric(month('2026-12', 10, 90)), bench, day });
  assert.equal(P.benchToDate, 1000); assert.equal(P.soFar, 900); assert.equal(P.status, 'within');
  const Q = pacingFrom({ cur: metric(month('2026-12', 10, 89)), bench, day });
  assert.equal(Q.status, 'behind');
  assert.match(paceSentence(Q), /^\$890 so far, \$110 behind Dec 10, 2025\./);
});

await ok('already beat: so far past the benchmark month\'s whole total', () => {
  const P = pacingFrom({ cur: metric(month('2026-12', 9, 1000)), bench: metric(month('2025-12', 31, 200)), day: '2026-12-09' });
  assert.equal(P.beat, true); assert.equal(P.status, 'ahead');
  assert.match(paceSentence(P), /Already past last December’s \$6,200/);
});

await ok('no benchmark: none read, a day missing up to the same day, an error, nothing sold by that day, this month not read', () => {
  const cur = metric(month('2026-12', 9, 500)), day = '2026-12-09';
  const none = pacingFrom({ cur, bench: { value: null, series: [], state: 'pending' }, day });
  assert.equal(none.status, 'none'); assert.equal(none.pct, null); assert.equal(none.soFar, 4500);
  assert.match(paceSentence(none), /No December 2025 to compare with: no store sales read for it\./);
  const gap = month('2025-12', 31, 300).filter(p => p.date !== '2025-12-04');
  const miss = pacingFrom({ cur, bench: metric(gap), day });
  assert.equal(miss.status, 'none'); assert.match(miss.reason, /Only 8 of its first 9 days/);
  /* a day missing AFTER the same day still compares, but there is no whole month total */
  const late = pacingFrom({ cur, bench: metric(month('2025-12', 31, 300).filter(p => p.date !== '2025-12-20')), day });
  assert.equal(late.status, 'ahead'); assert.equal(late.benchTotal, null);
  assert.equal(pacingFrom({ cur, bench: { value: null, state: 'error', stateNote: 'boom' }, day }).status, 'none');
  assert.equal(pacingFrom({ cur, bench: metric(month('2025-12', 31, 0)), day }).status, 'none');
  const unread = pacingFrom({ cur: { value: null, state: 'pending', series: null }, bench: metric(month('2025-12', 31, 300)), day });
  assert.equal(unread.status, 'none'); assert.equal(unread.soFar, null); assert.match(paceSentence(unread), /not read yet/);
});

await ok('last month across a year boundary: Jan 31 against December, Mar 31 against a 28 day February', () => {
  const P = pacingFrom({ cur: metric(month('2027-01', 31, 100)), bench: metric(month('2026-12', 31, 80)), day: '2027-01-31', vs: 'month' });
  assert.equal(P.benchMonth, '2026-12'); assert.equal(P.benchDay, '2026-12-31'); assert.equal(P.benchToDate, 2480);
  assert.match(paceSentence(P), /ahead of Dec 31, 2026/);
  const F = pacingFrom({ cur: metric(month('2027-03', 31, 100)), bench: metric(month('2027-02', 28, 100)), day: '2027-03-31', vs: 'month' });
  assert.equal(F.benchDay, '2027-02-28'); assert.equal(F.benchToDate, 2800); assert.equal(F.status, 'ahead');
});

await ok('scope: a benchmark that counts every Shopify channel says so', () => {
  const P = pacingFrom({ cur: metric(month('2026-12', 9, 500)), bench: metric(month('2025-12', 31, 400), { scope: 'all' }), day: '2026-12-09' });
  assert.match(P.scopeNote, /every Shopify channel/);
});

await ok('pacingRows: most behind first, no benchmark last; counts per status', () => {
  const mk = (name, pct, status, beat = false) => ({ name, pace: { pct, status, beat } });
  const { rows, counts } = pacingRows([mk('A', 0.2, 'ahead', true), mk('B', null, 'none'), mk('C', -0.3, 'behind'), mk('D', -0.05, 'within')]);
  assert.deepEqual(rows.map(r => r.name), ['C', 'D', 'A', 'B']);
  assert.deepEqual(counts, { behind: 1, within: 1, ahead: 1, none: 1, beat: 1 });
});

await ok('head and query: "December pacing, day 9 of 31", vs and st from the address, the four chips', () => {
  const r = { pace: { month: '2026-12', dayN: 9, dim: 31 } };
  assert.equal(headLine([r, r, { pace: { month: '2026-12', dayN: 8, dim: 31 } }], 'year').title, 'December pacing, day 9 of 31');
  assert.equal(vsFrom('vs=month'), 'month'); assert.equal(vsFrom(''), 'year'); assert.equal(vsFrom('vs=bogus'), 'year');
  assert.equal(stFrom('st=behind'), 'behind'); assert.equal(stFrom('st=x'), null);
  assert.deepEqual(STATUSES.map(s => s.label), ['Behind more than 10%', 'Within 10%', 'Ahead', 'No benchmark']);
});

await ok('bullet scale: the largest of so far, the benchmark month and the projection is the full bar', () => {
  const S = bulletScale({ soFar: 400, benchToDate: 500, benchTotal: 1000, projection: 1200 });
  assert.equal(S.top, 1200); assert.ok(Math.abs(S.soFar - 1 / 3) < 1e-9); assert.ok(Math.abs(S.tick - 500 / 1200) < 1e-9);
  assert.equal(bulletScale({ soFar: null, benchToDate: null, benchTotal: null, projection: null }), null);
});

await ok('reads: day N in the brand\'s own time zone (a Pacific brand is still on the 8th at 1am Central on the 9th)', async () => {
  await useFixtures();
  const now = Date.parse('2026-12-09T07:30:00Z');   // 1:30am Central Dec 9, 11:30pm Pacific Dec 8
  const b = { ...session().brands.find(x => x.id === 'brand_copper_kettle_pets') };
  const c = { ...session().brands.find(x => x.id === NL) };
  const [pac, cen] = await Promise.all([pacingBrand(b, 'year', now), pacingBrand(c, 'year', now)]);
  assert.equal(b.tz, 'America/Los_Angeles');
  assert.equal(pac.pace.dayN, 8); assert.equal(cen.pace.dayN, 9);
  assert.equal(pac.pace.benchDay, '2025-12-08');
  assert.equal(pac.href, '#/brand/' + encodeURIComponent(b.slug || b.id) + '/plan/pace');
});

await ok('reads (sample world): uneven rows, at least one per bucket, Fairway Supply has no last year, last month toggle', async () => {
  await useFixtures();
  const now = Date.parse('2026-12-09T18:00:00Z');
  const y = await loadPacing(session().brands, { vs: 'year', now });
  const { counts, rows } = pacingRows(y.rows);
  assert.ok(counts.behind >= 1 && counts.within >= 1 && counts.ahead >= 1 && counts.none >= 1, JSON.stringify(counts));
  assert.equal(rows.find(r => r.id === 'brand_fairway_supply').pace.status, 'none');
  assert.ok(counts.beat >= 1);
  const pcts = rows.filter(r => r.pace.pct != null).map(r => Math.round(r.pace.pct * 100));
  assert.equal(new Set(pcts).size, pcts.length, 'every brand its own %');
  const m = await loadPacing(session().brands, { vs: 'month', now });
  assert.ok(m.rows.every(r => r.pace.benchMonth === '2026-11'));
  assert.equal(m.rows.find(r => r.id === 'brand_fairway_supply').pace.status === 'none', false);
});

await ok('menu and router: All brands has Today then Pacing; the page is built; read only; team only', () => {
  const menu = readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(menu, /L\('all-brands', 'All brands'[^\n]*\[t\('index', 'Today'\), t\('pacing', 'Pacing'\)\]/);
  assert.match(readFileSync(new URL('../router.js', import.meta.url), 'utf8'), /'all-brands\/pacing'/);
  for (const f of ['pacing.js', 'pacing-reads.js', 'pacing-model.js', 'pacing-sample.js']) {
    const src = readFileSync(new URL('../pages/all-brands/' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /write\.js|innerHTML/, f);
    assert.ok(!src.includes(String.fromCharCode(8212)) && !src.includes(String.fromCharCode(8211)), f + ' has no dashes');
  }
  assert.match(readFileSync(new URL('../pages/all-brands/pacing.js', import.meta.url), 'utf8'), /canOpen\(ctx\.session\)/);
});

done('pacing.mjs');
