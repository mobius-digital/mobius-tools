// node tests/home-one-card.mjs (from profit/v6). Home's main card (Cole 12-10): Store sales, Ad spend, MER and Cost per
// new customer over one chart. The pure parts: the four numbers by day with gaps (never a fake zero), weeks and months
// as sum over sum on the days that have both parts, Today hour by hour, the one tooltip with all four, the saved pick.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useFixtures, ok, done } from './_fixtures.mjs';

await useFixtures();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HD = await import('../pages/home/homedata.js');
const near = (a, b) => assert.ok(a != null && Math.abs(a - b) < 1e-9, a + ' vs ' + b);

await ok('dayRows: MER = sales / spend and cost per new customer = spend / new customers, per day', () => {
  const rows = HD.dayRows({
    sales: [{ date: '2026-12-01', value: 1000 }, { date: '2026-12-02', value: 600 }],
    spend: [{ date: '2026-12-01', value: 250 }, { date: '2026-12-02', value: 300 }],
    nc: [{ date: '2026-12-01', value: 10 }, { date: '2026-12-02', value: 4 }],
  });
  assert.deepEqual(rows.map(r => r.date), ['2026-12-01', '2026-12-02']);
  near(rows[0].mer, 4); near(rows[0].cac, 25);
  near(rows[1].mer, 2); near(rows[1].cac, 75);
});

await ok('dayRows: a missing part is a gap, never a zero; a bottom of 0 is a gap too', () => {
  const rows = HD.dayRows({
    sales: [{ date: '2026-12-01', value: 500 }, { date: '2026-12-02', value: null }, { date: '2026-12-03', value: 800 }, { date: '2026-12-04', value: 300 }],
    spend: [{ date: '2026-12-01', value: 0 }, { date: '2026-12-02', value: 200 }, { date: '2026-12-04', value: 100 }],
    nc: [{ date: '2026-12-01', value: 3 }, { date: '2026-12-02', value: 0 }, { date: '2026-12-03', value: 5 }],
  });
  const by = Object.fromEntries(rows.map(r => [r.date, r]));
  assert.equal(by['2026-12-01'].mer, null, 'no spend: no MER');
  assert.equal(by['2026-12-01'].cac, 0, 'no spend with 3 new customers: $0 each is real');
  assert.equal(by['2026-12-02'].sales, null, 'sales not read stays null');
  assert.equal(by['2026-12-02'].mer, null);
  assert.equal(by['2026-12-02'].cac, null, 'no new customers: no cost per new customer');
  assert.equal(by['2026-12-03'].spend, null, 'a day the spend series lacks is a gap');
  assert.equal(by['2026-12-03'].mer, null); assert.equal(by['2026-12-03'].cac, null);
  assert.equal(by['2026-12-04'].nc, null); assert.equal(by['2026-12-04'].cac, null);
  near(by['2026-12-04'].mer, 3);
});

await ok('bucketRows: weeks are sum over sum, a ratio only counts days that have both parts', () => {
  const day = (date, sales, spend, nc) => ({ date, sales, spend, nc });
  /* Mon Nov 30 to Sun Dec 6 is one week; Dec 7 starts the next */
  const rows = [day('2026-11-30', 1000, 200, 4), day('2026-12-01', 500, null, 2), day('2026-12-02', 900, 300, null), day('2026-12-07', 400, 100, 2)];
  const w = HD.bucketRows(rows, 'week');
  assert.equal(w.length, 2);
  assert.deepEqual([w[0].from, w[0].to, w[0].days], ['2026-11-30', '2026-12-02', 3]);
  assert.equal(w[0].sales, 2400); assert.equal(w[0].spend, 500); assert.equal(w[0].nc, 6);
  near(w[0].mer, (1000 + 900) / (200 + 300)); // Dec 1 has no spend: its sales stay out of MER
  near(w[0].cac, 200 / 4);                    // Dec 1 has no spend, Dec 2 no new customers
  near(w[1].mer, 4); near(w[1].cac, 50);
  const m = HD.bucketRows(rows, 'month');
  assert.deepEqual(m.map(b => b.from), ['2026-11-30', '2026-12-01']);
  const empty = HD.bucketRows([day('2026-12-01', null, null, null)], 'day');
  assert.deepEqual([empty[0].sales, empty[0].spend, empty[0].mer, empty[0].cac], [null, null, null, null], 'nothing read: gaps, not $0');
  assert.equal(HD.bucketRows(rows, 'day').length, 4);
});

await ok('hourRows: Today hour by hour; hours to come and unread hours are gaps; MER so far rides along; no hourly cost per new customer', () => {
  const hours = [{ hour: 0, sales: 120, spend: 40, running: 3 }, { hour: 1, sales: 0, spend: 20, running: 2 }, { hour: 3, sales: 300, spend: 0, running: 2.5 }];
  const r = HD.hourRows(hours, 4);
  assert.equal(r.length, 24);
  near(r[0].mer, 3); assert.equal(r[0].running, 3);
  assert.equal(r[1].sales, 0, 'a read hour with no sales is a real $0'); assert.equal(r[1].mer, 0);
  assert.equal(r[2].sales, null, 'hour 2 has no row: a gap'); assert.equal(r[2].next, false);
  assert.equal(r[3].mer, null, 'no spend that hour: no MER');
  assert.equal(r[4].next, false, 'the hour we are in'); assert.equal(r[5].next, true);
  assert.equal(r[5].sales, null); assert.equal(r[23].spend, null);
  assert.ok(r.every(x => x.cac === null && x.nc === null), 'new customers are not read by the hour');
  assert.equal(HD.hourRows([], null).every(x => x.next), true, 'no read at all: every hour is still to come');
});

const fmt = { money: v => '$' + Math.round(v).toLocaleString('en-US'), ratio: v => v.toFixed(2) + 'x', count: v => String(Math.round(v)) };
await ok('mainTip: one box with all four numbers, the charted one marked, the period before, the new customers', () => {
  const r = { from: '2026-12-03', sales: 1200, spend: 400, nc: 8, mer: 3, cac: 50 };
  const t = HD.mainTip(r, { pick: 'mer', grain: 'day', name: 'Dec 3 (Thu)', merWord: 'MER', prev: 900, prevName: 'The period before', fmt });
  assert.equal(t.title, 'Dec 3 (Thu)');
  assert.deepEqual(t.lines.map(l => [l.label, l.value, l.cls]), [['Store sales', '$1,200', 'none'], ['Ad spend', '$400', 'none'], ['MER', '3.00x', 'cur'], ['Cost per new customer', '$50', 'none'], ['The period before', '$900', 'cmp']]);
  assert.equal(t.note, '8 new customers');
  const gap = HD.mainTip({ from: '2026-12-04', sales: 300, spend: null, nc: null, mer: null, cac: null }, { pick: 'sales', fmt });
  assert.deepEqual(gap.lines.map(l => l.value), ['$300', null, null, null], 'missing numbers are null (the box says No data), never $0');
  assert.equal(gap.note, 'New customers not read');
  const hr = HD.mainTip({ hour: 14, sales: 80, spend: 20, mer: 4, running: 2.5, cac: null, nc: null }, { pick: 'spend', grain: 'hour', name: '2 PM to 3 PM', merWord: 'MER incl. Amazon', fmt });
  assert.deepEqual(hr.lines.map(l => [l.label, l.value]), [['Store sales', '$80'], ['Ad spend', '$20'], ['MER incl. Amazon so far', '2.50x'], ['Cost per new customer', 'Not by the hour']]);
  assert.equal(hr.lines[1].cls, 'cur');
  assert.equal(HD.mainTip({ hour: 20, next: true }, { grain: 'hour', name: '8 PM', fmt }).note, 'Still to come');
});

await ok('mainAnswer: no store sales, no answer line (the card says why instead)', () => {
  assert.equal(HD.mainAnswer({ sales: null, spend: 10 }), null);
  assert.deepEqual(HD.mainAnswer({ sales: 1000, spend: 250, mer: 4, cac: null }), { sales: 1000, spend: 250, mer: 4, cac: null });
});

await ok('the page: one main card, no Sales by day and no Today so far, Today = hour by hour, the pick is saved', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'pages/home/v7.js'), 'utf8');
  const { DEFAULT_ORDER, CHART_KEY, mainPick } = await import('../pages/home/v7.js');
  assert.deepEqual(DEFAULT_ORDER, ['sources', 'customers'], 'the cards under the main card');
  assert.equal(CHART_KEY, 'home7:chart');
  assert.equal(mainPick('cac'), 'cac'); assert.equal(mainPick('glass'), 'sales'); assert.equal(mainPick(null), 'sales');
  assert.match(src, /if \(isToday\) return \{ w, span: null, grain: 'hour', matched: true \}/);
  assert.match(src, /M\.todayByHour\(this\.b\)/);
  assert.doesNotMatch(src, /'Today so far', win:|title: 'Sales by '/);
  assert.ok(!src.includes(String.fromCharCode(0x2014)) && !src.includes(String.fromCharCode(0x2013)), 'no em or en dashes');
});
await ok('alignPrev (review 12-10): the period before lines up bucket by bucket over the same number of days', () => {
  const day = (from, n, v) => Array.from({ length: n }, (_, i) => { const d = new Date(from + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return { date: d.toISOString().slice(0, 10), value: v }; });
  /* Dec 3 (Thu) to Dec 9: weeks of 4 and 3 days; the period before (Nov 26 to Dec 2) has its own week line at Nov 30 */
  const rows = HD.bucketRows(HD.dayRows({ sales: day('2026-12-03', 7, 10) }), 'week');
  assert.deepEqual(rows.map(r => r.days), [4, 3]);
  assert.deepEqual(HD.alignPrev(rows, day('2026-11-26', 7, 1)), [4, 3], 'four days beside four, three beside three');
  assert.deepEqual(HD.alignPrev(rows, day('2026-11-26', 5, 1)), [4, null], 'a bucket the period before does not fill is left empty');
  assert.deepEqual(HD.alignPrev(rows, []), [null, null]);
});
await ok('week and month tooltips (review 12-10) say which days a ratio left out', () => {
  const rows = HD.bucketRows(HD.dayRows({ sales: [{ date: '2026-12-07', value: 100 }, { date: '2026-12-08', value: 100 }, { date: '2026-12-09', value: 100 }],
    spend: [{ date: '2026-12-07', value: 50 }, { date: '2026-12-08', value: 50 }], nc: [{ date: '2026-12-07', value: 2 }, { date: '2026-12-08', value: 2 }, { date: '2026-12-09', value: 1 }] }), 'week');
  assert.equal(rows.length, 1); assert.equal(rows[0].mer, 2, 'the day without spend is not in the ratio');
  assert.equal(HD.leftOutText(rows[0].merOut, 'MER'), '1 day without ad spend left out of MER');
  assert.equal(HD.leftOutText([], 'MER'), null);
  assert.equal(HD.leftOutText(['ad spend', 'store sales'], 'MER'), '2 days without a number left out of MER');
  const fmt = { money: v => '$' + v, ratio: v => v + 'x', count: v => String(v) };
  const t = HD.mainTip(rows[0], { pick: 'mer', grain: 'week', name: 'Week of Dec 7', fmt });
  assert.match(t.note, /5 new customers\. 1 day without ad spend left out of MER\. 1 day without ad spend left out of cost per new customer/);
  const d = HD.mainTip(HD.bucketRows(HD.dayRows({ sales: [{ date: '2026-12-09', value: 1 }] }), 'day')[0], { grain: 'day', name: 'Dec 9', fmt });
  assert.doesNotMatch(d.note, /left out/, 'a single day says nothing about left out days');
});
done('home-one-card');
