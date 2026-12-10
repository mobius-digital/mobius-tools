// node tests/pacing.mjs (from profit/v6). Agency > All brands > Pacing: the pace math in metrics.js (pacingFrom,
// pacingStatus, pacingBenchMonth, pacingBenchDay, pacingRows), the words (pages/all-brands/pacing-model.js) and the
// reads (pages/all-brands/pacing-reads.js): finished days only (the 1st through yesterday in the brand's own time
// zone), the projection at the last 7 days' rate, the % against the benchmark, the status buckets (exactly 10% behind
// is Within), no benchmark, not read, scope, last month across a year boundary, and the menu tab. No DOM, no network.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL, calls } from './_fixtures.mjs';
import { pacingFrom, pacingStatus, pacingBenchMonth, pacingBenchDay, pacingRows, pacingDays, monthPace, storeSales } from '../metrics.js';
import { paceSentence, pctText, headLine, bulletScale, vsFrom, stFrom, STATUSES } from '../pages/all-brands/pacing-model.js';
import { pacingBrand, loadPacing, _forgetPacing } from '../pages/all-brands/pacing-reads.js';
import { windowFor } from '../window.js';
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

await ok('finished days: Dec 9 counts the 1st through the 8th; the 1st has none', () => {
  assert.deepEqual(pacingDays('2026-12-09'), { month: '2026-12', dim: 31, n: 8, first: '2026-12-01', through: '2026-12-08', today: '2026-12-09' });
  assert.equal(pacingDays('2026-12-01').n, 0); assert.equal(pacingDays('2026-12-01').through, null);
});

await ok('pacingFrom: finished days only, today never counts; projection = Pace\'s monthPace from yesterday at the last 7 days\' rate', () => {
  const today = '2026-12-10';
  /* today's part day sits in the series and must be left out */
  const cur = metric(days('2026-12', [500, 520, 480, 510, 530, 600, 610, 490, 300, 77]));
  const bench = metric(month('2025-12', 31, 400));
  const last7 = { value: 3780, state: 'ok' };
  const P = pacingFrom({ cur, bench, last7, today, vs: 'year' });
  assert.equal(P.dim, 31); assert.equal(P.dayN, 10); assert.equal(P.n, 9); assert.equal(P.through, '2026-12-09'); assert.equal(P.benchDay, '2025-12-09');
  assert.equal(P.soFar, 4540); assert.equal(P.benchToDate, 3600); assert.equal(P.benchTotal, 12400);
  assert.equal(P.gap, 940);
  assert.ok(Math.abs(P.pct - (4540 / 3600 - 1)) < 1e-9);
  assert.equal(P.status, 'ahead'); assert.equal(P.beat, false);
  assert.equal(P.projection, monthPace({ mtd: 4540, day: '2026-12-09', last7: 3780 }).projected);
  assert.equal(P.projection, 4540 + 540 * 22);
  assert.equal(pctText(P), '+26%');
  assert.equal(paceSentence(P), '$4,540 through Dec 9, $940 ahead of last December through the 9th. On pace for $16,420 at the last 7 days’ rate; last December $12,400.');
  /* cur.value (which may hold today) is never the so far */
  assert.equal(pacingFrom({ cur: { ...cur, value: 999999 }, bench, last7, today }).soFar, 4540);
});

await ok('the 1st: "No finished days yet", no read, no status', () => {
  const P = pacingFrom({ cur: null, bench: null, today: '2026-12-01' });
  assert.equal(P.status, 'unread'); assert.equal(P.soFar, null); assert.equal(P.pct, null);
  assert.equal(paceSentence(P), 'No finished days yet this month.');
});

await ok('pacingFrom: exactly 10% behind lands in Within 10%; 11% behind is Behind', () => {
  const today = '2026-12-11';
  const bench = metric(month('2025-12', 31, 100));
  const P = pacingFrom({ cur: metric(month('2026-12', 10, 90)), bench, today });
  assert.equal(P.benchToDate, 1000); assert.equal(P.soFar, 900); assert.equal(P.status, 'within');
  const Q = pacingFrom({ cur: metric(month('2026-12', 10, 89)), bench, today });
  assert.equal(Q.status, 'behind');
  assert.match(paceSentence(Q), /^\$890 through Dec 10, \$110 behind last December through the 10th\./);
});

await ok('last month wording: "last month through the 8th"', () => {
  const P = pacingFrom({ cur: metric(month('2026-12', 8, 100)), bench: metric(month('2026-11', 30, 90)), today: '2026-12-09', vs: 'month' });
  assert.equal(paceSentence(P), '$800 through Dec 8, $80 ahead of last month through the 8th. Last month $2,700.');
  assert.equal(paceSentence({ ...P, projection: 3100 }), '$800 through Dec 8, $80 ahead of last month through the 8th. On pace for $3,100 at the last 7 days’ rate; last month $2,700.');
  assert.doesNotMatch(paceSentence(P), /November/);
});

await ok('already beat: so far past the benchmark month\'s whole total', () => {
  const P = pacingFrom({ cur: metric(month('2026-12', 9, 1000)), bench: metric(month('2025-12', 31, 200)), today: '2026-12-10' });
  assert.equal(P.beat, true); assert.equal(P.status, 'ahead');
  assert.match(paceSentence(P), /Already past all of last December \(\$6,200\)/);
});

await ok('no benchmark: none read, a day missing up to the same day, an error, nothing sold by that day', () => {
  const cur = metric(month('2026-12', 9, 500)), today = '2026-12-10';
  const none = pacingFrom({ cur, bench: { value: null, series: [], state: 'pending' }, today });
  assert.equal(none.status, 'none'); assert.equal(none.pct, null); assert.equal(none.soFar, 4500);
  assert.match(paceSentence(none), /No December 2025 to compare with: no store sales read for it\./);
  const gap = month('2025-12', 31, 300).filter(p => p.date !== '2025-12-04');
  const miss = pacingFrom({ cur, bench: metric(gap), today });
  assert.equal(miss.status, 'none'); assert.match(miss.reason, /Only 8 of its first 9 days/);
  /* a day missing AFTER the same day still compares, but there is no whole month total */
  const late = pacingFrom({ cur, bench: metric(month('2025-12', 31, 300).filter(p => p.date !== '2025-12-20')), today });
  assert.equal(late.status, 'ahead'); assert.equal(late.benchTotal, null);
  assert.equal(pacingFrom({ cur, bench: { value: null, state: 'error', stateNote: 'boom' }, today }).status, 'none');
  assert.equal(pacingFrom({ cur, bench: metric(month('2025-12', 31, 0)), today }).status, 'none');
});

await ok('this month not all in: "This month: 7 of 9 days synced", Not read, no status, no number', () => {
  const bench = metric(month('2025-12', 31, 300)), today = '2026-12-10';
  const part = pacingFrom({ cur: metric(month('2026-12', 9, 500).filter(p => p.date !== '2026-12-03' && p.date !== '2026-12-07')), bench, today });
  assert.equal(part.status, 'unread'); assert.equal(part.soFar, null); assert.equal(part.pct, null);
  assert.equal(part.reason, 'This month: 7 of 9 days synced');
  assert.equal(paceSentence(part), 'This month: 7 of 9 days synced.');
  /* a read error or a store not connected is Not read too, never No benchmark */
  const err = pacingFrom({ cur: { value: null, state: 'error', stateNote: 'HTTP 500', series: null }, bench, today });
  assert.equal(err.status, 'unread'); assert.equal(err.reason, 'This month could not be read (HTTP 500)');
  assert.equal(paceSentence(err), 'This month could not be read (HTTP 500).');
  const nc = pacingFrom({ cur: { value: null, state: 'not_connected', series: null }, bench, today });
  assert.equal(nc.status, 'unread'); assert.equal(paceSentence(nc), 'The store is not connected.');
});

await ok('last month across a year boundary: Jan 31 against December; Mar 29 to 31 against February says "all of February"', () => {
  const P = pacingFrom({ cur: metric(month('2027-01', 30, 100)), bench: metric(month('2026-12', 31, 80)), today: '2027-01-31', vs: 'month' });
  assert.equal(P.benchMonth, '2026-12'); assert.equal(P.benchDay, '2026-12-30'); assert.equal(P.benchToDate, 2400);
  assert.match(paceSentence(P), /ahead of last month through the 30th/);
  const F = pacingFrom({ cur: metric(month('2027-03', 30, 100)), bench: metric(month('2027-02', 28, 100)), today: '2027-03-31', vs: 'month' });
  assert.equal(F.benchDay, '2027-02-28'); assert.equal(F.benchToDate, 2800); assert.equal(F.status, 'ahead'); assert.equal(F.benchAll, true);
  assert.match(paceSentence(F), /\$200 ahead of all of February\./);
  const E = pacingFrom({ cur: metric(month('2027-03', 27, 100)), bench: metric(month('2027-02', 28, 100)), today: '2027-03-28', vs: 'month' });
  assert.equal(E.benchAll, false); assert.match(paceSentence(E), /last month through the 27th/);
});

await ok('scope: online store now against every Shopify channel then (or the other way) is No benchmark with the reason', () => {
  const cur = metric(month('2026-12', 9, 500)), today = '2026-12-10';
  const A = pacingFrom({ cur, bench: metric(month('2025-12', 31, 400), { scope: 'all' }), today });
  assert.equal(A.status, 'none'); assert.equal(A.pct, null); assert.match(A.reason, /every Shopify channel/);
  const B = pacingFrom({ cur: metric(month('2026-12', 9, 500), { scope: 'all' }), bench: metric(month('2025-12', 31, 400)), today });
  assert.equal(B.status, 'none'); assert.match(B.reason, /^This month counts every Shopify channel/);
  /* web and web_est are the same scope (both online store only) */
  const C = pacingFrom({ cur: metric(month('2026-12', 9, 500), { scope: 'web_est' }), bench: metric(month('2025-12', 31, 400)), today });
  assert.equal(C.status, 'ahead');
});

await ok('pacingRows: most behind first, no benchmark then not read last; counts per status', () => {
  const mk = (name, pct, status, beat = false) => ({ name, pace: { pct, status, beat } });
  const { rows, counts } = pacingRows([mk('E', null, 'unread'), mk('A', 0.2, 'ahead', true), mk('B', null, 'none'), mk('C', -0.3, 'behind'), mk('D', -0.05, 'within')]);
  assert.deepEqual(rows.map(r => r.name), ['C', 'D', 'A', 'B', 'E']);
  assert.deepEqual(counts, { behind: 1, within: 1, ahead: 1, none: 1, unread: 1, beat: 1 });
});

await ok('head and query: "December pacing, day 9 of 31, through Dec 8", vs and st from the address, the chips', () => {
  const r = { pace: { month: '2026-12', dayN: 9, dim: 31, through: '2026-12-08' } };
  assert.equal(headLine([r, r, { pace: { month: '2026-12', dayN: 8, dim: 31, through: '2026-12-07' } }], 'year').title, 'December pacing, day 9 of 31, through Dec 8');
  assert.equal(vsFrom('vs=month'), 'month'); assert.equal(vsFrom(''), 'year'); assert.equal(vsFrom('vs=bogus'), 'year');
  assert.equal(stFrom('st=behind'), 'behind'); assert.equal(stFrom('st=unread'), 'unread'); assert.equal(stFrom('st=x'), null);
  assert.deepEqual(STATUSES.map(s => s.label), ['Behind more than 10%', 'Within 10%', 'Ahead', 'No benchmark', 'Not read']);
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
  assert.equal(pac.pace.through, '2026-12-07'); assert.equal(cen.pace.through, '2026-12-08');
  assert.equal(pac.pace.benchDay, '2025-12-07');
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

await ok('reads: the 1st reads nothing (windowFor would turn the empty window into Last 7 days)', async () => {
  await useFixtures(); _forgetPacing();
  calls.length = 0;
  const b = { ...session().brands.find(x => x.id === NL) };
  const r = await pacingBrand(b, 'year', Date.parse('2026-12-01T18:00:00Z'));
  assert.equal(calls.length, 0, calls.join(', '));
  assert.equal(r.pace.status, 'unread'); assert.equal(r.pace.reason, 'No finished days yet this month');
});

await ok('reads: the vs toggle reads only the benchmark again (this month and the last 7 days are kept)', async () => {
  await useFixtures(); _forgetPacing();
  const now = Date.parse('2026-12-09T18:00:00Z');
  const b = { ...session().brands.find(x => x.id === NL) };
  await pacingBrand(b, 'year', now);
  calls.length = 0;
  await pacingBrand(b, 'month', now + 1000);
  /* sample world: the benchmark is made, not read, so the toggle reads nothing at all */
  assert.equal(calls.filter(c => /api\/client/.test(c)).length, 0, calls.join(', '));
});

await ok('storeSales: breakdown off and noInclude on skips the store read; the default still makes it', async () => {
  await useFixtures();
  const b = { ...session().brands.find(x => x.id === NL) };
  const win = windowFor(b, { preset: '7d' }, Date.parse('2026-11-28T18:10:00Z'));
  calls.length = 0;
  await storeSales(b, win, { compare: 'none', goal: false, breakdown: false, series: true, noInclude: true });
  assert.equal(calls.filter(c => c.includes('/api/hub/store')).length, 0, calls.join(', '));
  await useFixtures();
  calls.length = 0;
  await storeSales(b, win, { compare: 'none', goal: false });
  assert.ok(calls.some(c => c.includes('/api/hub/store')), calls.join(', '));
  await useFixtures();
  calls.length = 0;
  await storeSales(b, win, { compare: 'none', goal: false, breakdown: false });
  assert.ok(calls.some(c => c.includes('/api/hub/store')), 'breakdown off alone still reads the store (the Amazon add): ' + calls.join(', '));
});

await ok('menu and router: All brands has Today then Pacing; the page is built; read only; team only', () => {
  const menu = readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(menu, /L\('all-brands', 'All brands'[^\n]*\[t\('index', 'Today'\), t\('pacing', 'Pacing'\)[,\]]/);
  assert.match(readFileSync(new URL('../router.js', import.meta.url), 'utf8'), /'all-brands\/pacing'/);
  for (const f of ['pacing.js', 'pacing-reads.js', 'pacing-model.js', 'pacing-sample.js']) {
    const src = readFileSync(new URL('../pages/all-brands/' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /write\.js|innerHTML/, f);
    assert.ok(!src.includes(String.fromCharCode(8212)) && !src.includes(String.fromCharCode(8211)), f + ' has no dashes');
  }
  assert.match(readFileSync(new URL('../pages/all-brands/pacing.js', import.meta.url), 'utf8'), /canOpen\(ctx\.session\)/);
});

done('pacing.mjs');
