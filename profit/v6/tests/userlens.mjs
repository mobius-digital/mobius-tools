// node tests/userlens.mjs (from profit/v6). The user lens bugs (audit/user-lens.md, UL-2 to UL-9): the client call
// listens for the brand pick before it draws the picker, a client call never prints "null", the ad sheet's model
// table repeats the head's own numbers, the orders tab says which part of the cell it lists, a client reads only a
// sent report, and Sale recaps stays hidden while it has nothing to show.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ok, done } from './_fixtures.mjs';
import { headRows, ordersList, ORDERS_PAGE, attrRows } from '../pages/ads/model.js';
import { lastSentRow, reportRowFor } from '../pages/reports/model.js';
import { menuFor } from '../menu.js';

const src = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

await ok('UL-2: the client call listens for ?brand= before the picker draws, and the restart is the only redraw', () => {
  const s = src('pages/meetings/meeting.js');
  const start = s.indexOf('C.start = async');
  const listen = s.indexOf("window.addEventListener('lx:query', onQuery)", start);
  const pick = s.indexOf('return pickBrand()', start);
  assert.ok(start > 0 && listen > start && pick > listen, 'the listener is added before the picker returns');
  assert.equal(s.split("window.addEventListener('lx:query', onQuery)").length - 1, 1, 'added once');
  assert.match(s, /window\.removeEventListener\('lx:query', onQuery\)/, 'and removed on stop');
  assert.match(s, /if \(id !== \(C\.act \|\| null\)\) restart\(\);/, 'Back to the picker (?brand= gone) restarts too');
});

await ok('UL-3: a client call never appends a null (append() prints it as the word "null")', () => {
  const s = src('pages/meetings/meeting.js');
  assert.ok(!/\.append\(isClient \? null/.test(s));
  assert.ok(!/\.append\([^)]*\? null :/.test(s), 'no append with a null branch');
});

await ok('UL-8: the model table takes the head\'s own numbers for the picked model and Meta, the day read for the rest', () => {
  const ad = { spend: 4600, revenue: 13749, purchases: 149, platformRevenue: 15100, platformPurchases: 160 };
  const day = { spend: 4600, revenue: 7716, purchases: 82 };
  const got = { tw_first: { ...day, revenue: 6100, purchases: 64 }, tw_pixel: day, platform: day };
  Object.assign(got, headRows(ad, 'tw_pixel', got));
  const rows = attrRows(got).filter(r => r.ready);
  assert.deepEqual(rows.map(r => [r.id, r.orders, r.sales]), [['tw_first', 64, 6100], ['tw_pixel', 149, 13749], ['platform', 160, 15100]]);
  /* no head numbers: the day read stays */
  assert.deepEqual(headRows({ spend: 10 }, 'tw_pixel', got), {});
  /* the platform model picked: its row is the head's own count */
  assert.deepEqual(headRows({ spend: 5, revenue: 50, purchases: 2 }, 'platform', {}), { platform: { spend: 5, revenue: 50, purchases: 2 } });
});

await ok('UL-8: only models with numbers are listed (no "Not in" rows)', () => {
  const s = src('pages/ads/adcharts.js');
  assert.match(s, /rows = ready;/);
  assert.ok(!src('pages/ads/detail.js').includes('nc-list'), 'the three "not connected yet" lines are gone from the sheet');
  assert.ok(!src('pages/ads/detail.js').includes("funnelRow('Landing page views'"), 'no not-read funnel step');
});

await ok('UL-9: the orders tab repeats the cell and says which part it lists', () => {
  const o = n => Array.from({ length: n }, (_, i) => ({ id: String(i) }));
  const p = ordersList(o(128), 456, true);
  assert.equal(p.cell, 456); assert.equal(p.partial, true);
  assert.equal(p.note, 'Showing the newest 128 of 456 orders: the order list stops at its newest 128.');
  assert.equal(ordersList(o(128), 456, false).note, 'Showing 128 of the 456 orders in the cell, newest first.', 'no cause claimed when the read was not capped');
  assert.equal(ordersList(o(14), 12).note, '14 orders listed, newest first; the cell counts 12.');
  const all = ordersList(o(12), 12);
  assert.equal(all.partial, false); assert.equal(all.note, 'All 12 orders, newest first.');
  assert.equal(ordersList(o(1), null).note, 'All 1 order, newest first.');
  assert.ok(!/add to|the cell says/.test(src('pages/ads/detail.js')), 'no second total that reads as a contradiction');
  assert.equal(ORDERS_PAGE, 50);
});

await ok('UL-7: a client reads only a sent report; the last one sent is one tap away', () => {
  const rows = [
    { period: 'weekly', period_start: '2026-11-23', status: 'draft' },
    { period: 'weekly', period_start: '2026-11-16', status: 'sent' },
    { period: 'weekly', period_start: '2026-11-09', status: 'Sent' },
    { period: 'monthly', period_start: '2026-11-01', status: 'sent' },
  ];
  assert.equal(lastSentRow(rows, 'weekly').period_start, '2026-11-16');
  assert.equal(lastSentRow(rows, 'monthly').period_start, '2026-11-01');
  assert.equal(lastSentRow([], 'weekly'), null);
  assert.equal(reportRowFor(rows, { kind: 'weekly', from: '2026-11-23' }).status, 'draft');
  const s = src('pages/reports/report.js');
  /* decided from the week: a real client's list has sent rows only, so no draft row is needed */
  assert.match(s, /if \(asClient\(\) && !sent && list\.state !== 'error'\) return \{ b, notSent: true/);
  assert.match(s, /sent && asClient\(\)/, 'a sent report is frozen for a client whatever the model');
});

await ok('UL-7: the sample answers a client as the worker does: sent rows only, so the gate cannot need a draft row', async () => {
  const { reportList } = await import('../pages/reports/reads.js');
  const { setReader } = await import('../data.js');
  setReader(async () => ({}), { sample: true });
  const b = { id: 'brand_northlake_golf' };
  const team = await reportList(b, '2026-12-01'), client = await reportList(b, '2026-12-01', { client: true });
  assert.ok(team.rows.some(r => r.status === 'draft'));
  assert.ok(client.rows.length && client.rows.every(r => r.status === 'sent'));
  setReader(null);
});

await ok('Reports: Sale recaps is hidden while it is empty', () => {
  for (const role of ['owner', 'team', 'client']) {
    const reports = menuFor('brand', role, {}).flatMap(g => g.lines).find(l => l.id === 'reports');
    assert.deepEqual(reports.tabs.map(t => t.id), ['weekly', 'monthly']);
  }
});

done('userlens');
