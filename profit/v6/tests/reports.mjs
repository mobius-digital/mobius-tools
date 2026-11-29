// node tests/reports.mjs (from profit/v6). Reports' pure parts: the latest full week and month, stepping, the start in
// the address, the by platform rows that add up to the store, the state chip, the best ads, plain notes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done } from './_fixtures.mjs';
import { latestPeriod, periodFor, stepPeriod, periodName, nextName, mondayOf, startFromQuery, withStart, platformRows, reportRowFor, reportState, bestAds, plainNote,
  salesSegments, addsUpLine, fromFrozen, liveMoved, merScale, axisTicks, onPeriodDays, everyDayRead, weekBuckets, paceMonth, planToDate, tileMissing, wholeDollars } from '../pages/reports/model.js';
import { sampleFrozen } from '../pages/reports/sample.js';
import { datesLabel } from '../fmt.js';

await ok('the latest full week is Monday to Sunday, never the week in progress', () => {
  assert.deepEqual(latestPeriod('weekly', '2026-11-29'), { kind: 'weekly', from: '2026-11-16', to: '2026-11-22' }, 'a Sunday: this week is not over');
  assert.deepEqual(latestPeriod('weekly', '2026-11-30'), { kind: 'weekly', from: '2026-11-23', to: '2026-11-29' }, 'a Monday: last week just ended');
  assert.equal(mondayOf('2026-11-22'), '2026-11-16');
  assert.deepEqual(latestPeriod('weekly', '2027-01-02'), { kind: 'weekly', from: '2026-12-21', to: '2026-12-27' }, 'across the year');
});
await ok('the latest full month, named by month', () => {
  assert.deepEqual(latestPeriod('monthly', '2026-11-29'), { kind: 'monthly', from: '2026-10-01', to: '2026-10-31' });
  assert.deepEqual(latestPeriod('monthly', '2026-03-01'), { kind: 'monthly', from: '2026-02-01', to: '2026-02-28' });
  assert.equal(periodName(latestPeriod('monthly', '2026-11-29'), datesLabel, '2026-11-29'), 'October');
  assert.equal(periodName(latestPeriod('monthly', '2027-01-04'), datesLabel, '2027-01-04'), 'December 2026', 'another year says the year');
  assert.equal(periodName(latestPeriod('weekly', '2026-11-29'), datesLabel, '2026-11-29'), 'Nov 16 to 22');
  assert.equal(nextName({ kind: 'monthly', from: '2026-10-01' }), 'November');
});
await ok('a start in the address snaps to a Monday or a 1st and never passes the latest', () => {
  assert.deepEqual(periodFor('weekly', '2026-11-11', '2026-11-29'), { kind: 'weekly', from: '2026-11-09', to: '2026-11-15' });
  assert.deepEqual(periodFor('weekly', '2026-11-25', '2026-11-29'), latestPeriod('weekly', '2026-11-29'), 'the week in progress falls back');
  assert.deepEqual(periodFor('weekly', 'nope', '2026-11-29'), latestPeriod('weekly', '2026-11-29'));
  assert.deepEqual(periodFor('monthly', '2026-09-17', '2026-11-29'), { kind: 'monthly', from: '2026-09-01', to: '2026-09-30' });
  assert.deepEqual(periodFor('monthly', '2026-11-01', '2026-11-29'), latestPeriod('monthly', '2026-11-29'));
});
await ok('stepping back and on, null past the latest', () => {
  const w = latestPeriod('weekly', '2026-11-29');
  assert.deepEqual(stepPeriod(w, -1, '2026-11-29'), { kind: 'weekly', from: '2026-11-09', to: '2026-11-15' });
  assert.equal(stepPeriod(w, 1, '2026-11-29'), null);
  const m = latestPeriod('monthly', '2026-11-29');
  assert.deepEqual(stepPeriod(m, -1, '2026-11-29'), { kind: 'monthly', from: '2026-09-01', to: '2026-09-30' });
  assert.deepEqual(stepPeriod({ kind: 'monthly', from: '2026-01-01', to: '2026-01-31' }, -1, '2026-11-29'), { kind: 'monthly', from: '2025-12-01', to: '2025-12-31' });
});
await ok('the start rides in the address with other keys kept', () => {
  assert.equal(startFromQuery('by=ad&start=2026-11-09'), '2026-11-09');
  assert.equal(startFromQuery('start=bad'), null);
  assert.equal(withStart('by=ad&start=2026-11-02', '2026-11-09'), 'by=ad&start=2026-11-09');
  assert.equal(withStart('', null), '');
});

const M = (value, extra = {}) => ({ value, state: 'ok', stateNote: null, ...extra });
const SPEND = M(25000, { breakdown: { rows: [
  { id: 'meta', label: 'Meta', value: 19800, share: 0.792 }, { id: 'google', label: 'Google', value: 4800, share: 0.192 }, { id: 'extra', label: 'Extra ad costs', value: 400, share: 0.016 }] } });
await ok('by platform: credited rows plus the remainder equal the store; spend rows equal ad spend', () => {
  const t = platformRows({ store: M(90500), spend: SPEND, credited: { meta: M(48000), google: M(16500), tiktok: { value: null, state: 'not_connected' } }, roas: { meta: M(2.42, { compare: { value: 2.1 } }) } });
  assert.deepEqual(t.rows.map(r => r.id), ['meta', 'google', 'extra', 'direct'], 'fixed order, no TikTok when not connected');
  assert.equal(t.remainder, 26000);
  assert.equal(t.addsUp.sales, true);
  assert.equal(t.addsUp.spend, true);
  assert.equal(t.rows[0].label, 'Meta');
  assert.equal(t.rows[0].roasPrev, 2.1);
  assert.equal(t.rows.find(r => r.id === 'extra').sales, null, 'spend only rows are never given sales');
});
await ok('by platform: a model that credits twice is named, never forced', () => {
  const t = platformRows({ store: M(50000), spend: SPEND, credited: { meta: M(40000), google: M(15000) } });
  assert.equal(t.remainder, null);
  assert.equal(t.overCredited, 5000);
  assert.equal(t.addsUp.sales, false);
});
await ok('by platform: an unread platform keeps its row with a plain note', () => {
  const t = platformRows({ store: M(1000), spend: M(100, { breakdown: { rows: [{ id: 'google', label: 'Google', value: 100, share: 1 }] } }),
    credited: { meta: { value: null, state: 'error', stateNote: '{"model":"lastPlatformClick","window":{' }, google: M(300) } });
  const meta = t.rows.find(r => r.id === 'meta');
  assert.equal(meta.sales, null);
  assert.equal(meta.note, 'Could not read credited sales right now.');
  assert.equal(t.remainder, 700, 'the store is still reached');
});
await ok('the state chip', () => {
  const rows = [{ period: 'weekly', period_start: '2026-11-16', status: 'sent', sent_at: '2026-11-23T16:07:05Z' }, { period: 'weekly', period_start: '2026-11-09', status: 'draft', read_status: 'drafted' }];
  assert.deepEqual(reportState(reportRowFor(rows, { kind: 'weekly', from: '2026-11-16' }), 'America/Chicago'), { text: 'Sent Mon Nov 23', tone: 'good' });
  assert.equal(reportState(reportRowFor(rows, { kind: 'weekly', from: '2026-11-09' })).text, 'Read drafted');
  assert.equal(reportState(reportRowFor(rows, { kind: 'monthly', from: '2026-10-01' })).text, 'Not made yet');
  assert.equal(reportState({ status: 'handled' }).text, 'Own brand');
});
await ok('best ads: by spend over the floor, lead ads left out', () => {
  const ads = [{ id: 1, spend: 40 }, { id: 2, spend: 900 }, { id: 3, spend: 300, campaign: 'Giveaway | Leads' }, { id: 4, spend: 120 }, { id: 5, spend: 500 }, { id: 6, spend: 80 }, { id: 7, spend: 60 }];
  assert.deepEqual(bestAds(ads).map(a => a.id), [2, 5, 4, 6]);
});
await ok('plain notes keep the finding and drop a pasted answer', () => {
  assert.equal(plainNote(null), null);
  assert.equal(plainNote('Shopify has not synced 2 of 7 days yet'), 'Shopify has not synced 2 of 7 days yet.');
  assert.equal(plainNote('Meta: {"a":"b. The store read says $6,930 of ad spend; the platforms say $2,061', 'ad spend'), 'Meta: could not read ad spend right now. The store read says $6,930 of ad spend; the platforms say $2,061.');
});

/* ---------- fix pass 2 ---------- */
await ok('by platform: Google spent but its credited read failed: no false all clear', () => {
  const t = platformRows({ store: M(5000), spend: M(1200, { breakdown: { rows: [{ id: 'meta', label: 'Meta', value: 800, share: 0.667 }, { id: 'google', label: 'Google', value: 400, share: 0.333 }] } }),
    credited: { meta: M(2000), google: { value: null, state: 'error', stateNote: '{"error":"upstream"}' } } });
  assert.deepEqual(t.unread, ['Google']);
  assert.equal(t.addsUp.sales, false, 'the remainder took in the unread Google sales');
  const rem = t.rows.find(r => r.kind === 'remainder');
  assert.equal(rem.label, 'Not from an ad or not read');
  const line = addsUpLine(t, x => '$' + x);
  assert.equal(line.tone, 'warn');
  assert.equal(line.text, 'Google credited sales not read: Not from an ad includes them.');
  for (const st of ['pending', 'not_connected']) assert.equal(platformRows({ store: M(10), spend: M(5, { breakdown: { rows: [{ id: 'google', label: 'Google', value: 5, share: 1 }] } }), credited: { google: { value: null, state: st } } }).addsUp.sales, false, st);
});
await ok('by platform: spend id other is an Other paid row, never dropped', () => {
  const t = platformRows({ store: M(1000), spend: M(120, { breakdown: { rows: [{ id: 'meta', label: 'Meta', value: 100, share: 0.83 }, { id: 'other', label: 'Other', value: 20, share: 0.17 }] } }), credited: { meta: M(400) } });
  const o = t.rows.find(r => r.id === 'other');
  assert.equal(o.label, 'Other paid');
  assert.equal(o.kind, 'spend_only');
  assert.equal(t.addsUp.spend, true);
  assert.equal(addsUpLine(t, x => String(x)).tone, 'ok');
});
await ok('by platform: a model that credits twice hides the bar', () => {
  const t = platformRows({ store: M(50000), spend: SPEND, credited: { meta: M(40000), google: M(15000) } });
  assert.equal(salesSegments(t), null);
  const ok2 = platformRows({ store: M(90500), spend: SPEND, credited: { meta: M(48000), google: M(16500) } });
  assert.deepEqual(salesSegments(ok2).map(s => s.id), ['meta', 'google', 'direct']);
});
await ok('the report as sent: totals, rows and days placed as stored, rows add up', () => {
  const p = { kind: 'weekly', from: '2026-11-16', to: '2026-11-22' };
  const raw = sampleFrozen(p, { kind: 'weekly', from: '2026-11-09', to: '2026-11-15' });
  const f = fromFrozen(raw);
  assert.equal(f.store.value, raw.totals.sales);
  assert.equal(f.store.compare.value, raw.previous.sales);
  assert.deepEqual(f.store.series.map(x => x.date), ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22']);
  const daySum = Math.round(f.store.series.reduce((a, x) => a + x.value, 0) * 100) / 100;
  assert.equal(daySum, raw.totals.sales, 'the days add up to the total');
  const spendRows = f.spend.breakdown.rows;
  assert.ok(spendRows.some(r => r.id === 'other'), 'what the platform rows leave is Other paid');
  assert.ok(Math.abs(spendRows.reduce((a, r) => a + r.value, 0) - raw.totals.spend) < 0.01);
  const t = platformRows({ store: f.store, spend: f.spend, credited: f.credited, roas: f.roas });
  assert.equal(t.addsUp.sales, true);
  assert.equal(t.addsUp.spend, true);
  assert.equal(f.emailOwn.label, 'Email (Klaviyo)', 'email by its own count is shown, never added');
  assert.equal(fromFrozen(null), null);
  assert.equal(liveMoved(100, 100.2), null);
  assert.equal(liveMoved(100, 104), 104);
});
await ok('day charts: one huge MER day cannot flatten the rest', () => {
  const s = merScale([35.98, 5.13, 4.21, 3.85, 3.76, 1.27, 4.35], 2.5);
  assert.equal(s.max, 7.5);
  assert.deepEqual(s.clipped, [0]);
  assert.deepEqual(merScale([2, 3], 2.5), { max: 3.3000000000000003, clipped: [] });
  assert.deepEqual(axisTicks(7.5, 3), [0, 2.5, 5, 7.5]);
  assert.deepEqual(axisTicks(2300, 4), [0, 1000, 2000, 3000], 'the top tick is at or above the tallest bar');
  const m = merScale([8, 7.9, 7.8, 7.7, 2, 3, 40], 2.5);
  assert.ok(m.max >= 7.8 * 1.15 - 1e-9 && m.clipped.length <= 2, 'a run of high days is never all capped');
});
await ok('sample days follow the period and the sync warning drops when every day is read', () => {
  const p = { kind: 'weekly', from: '2026-11-16', to: '2026-11-22' };
  const s = onPeriodDays([21, 22, 23, 24, 25, 26, 27].map(n => ({ date: '2026-11-' + n, value: n })), p);
  assert.deepEqual(s.map(x => x.date), ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22']);
  assert.equal(s[0].value, 21);
  assert.equal(everyDayRead(s), true);
  assert.equal(everyDayRead([{ value: 1 }, { value: null }]), false);
});
await ok('week by week buckets sum Monday to Sunday', () => {
  const sales = [], spend = [];
  for (let d = 1; d <= 10; d++) { const date = '2026-10-' + String(d).padStart(2, '0'); sales.push({ date, value: 100 }); spend.push({ date, value: 25 }); }
  const w = weekBuckets(sales, spend);
  assert.deepEqual(w.map(x => [x.from, x.to, x.sales, x.spend, x.days]), [['2026-10-01', '2026-10-04', 400, 100, 4], ['2026-10-05', '2026-10-10', 600, 150, 6]]);
  assert.equal(w[0].mer, 4);
});
await ok('month pace: a week over two months uses the month it mostly sits in, pro rata', () => {
  assert.deepEqual(paceMonth({ from: '2026-10-26', to: '2026-11-01' }), { month: '2026-10', from: '2026-10-01', to: '2026-10-31', daysElapsed: 31, daysInMonth: 31 });
  assert.deepEqual(paceMonth({ from: '2026-11-16', to: '2026-11-22' }), { month: '2026-11', from: '2026-11-01', to: '2026-11-22', daysElapsed: 22, daysInMonth: 30 });
  assert.equal(planToDate(30000, { daysElapsed: 22, daysInMonth: 30 }), 22000);
  assert.equal(planToDate(null, { daysElapsed: 1, daysInMonth: 30 }), null);
});
await ok('tile words branch on the denominator; cells are whole dollars', () => {
  assert.equal(tileMissing('store_mer', { spend: 0 }), 'No ad spend these dates');
  assert.equal(tileMissing('cac', { spend: 50, newCustomers: 0 }), 'No new customers');
  assert.equal(tileMissing('cac', { spend: 50, newCustomers: 3, note: 'Could not read x right now.' }), 'Could not read x right now.');
  assert.equal(wholeDollars(20.61), 21);
  assert.equal(wholeDollars(null), null);
});
await ok('raw server text never reaches the day or list empty states', () => {
  assert.equal(plainNote('{"rows":[{"id":"x"', 'the store days'), 'Could not read the store days right now.');
  assert.equal(plainNote('{"error":"Bad gateway"}', 'the list of reports'), 'Could not read the list of reports right now.');
});

await ok("day bars keep 3:1 against the card in both themes (solid ember, never faded)", async () => {
  const { contrast } = await import("../theme.js");
  const css = fs.readFileSync(new URL("../tokens.css", import.meta.url), "utf8");
  const tok = n => (new RegExp("--" + n + ":\\s*(#[0-9A-Fa-f]{6})").exec(css) || [])[1];
  const light = "#FFFFFF", dark = "#151311";
  for (const t of ["ember-600", "ember-700"]) assert.ok(contrast(tok(t), light) >= 3, t + " on light");
  for (const t of ["ember-600", "ember-400"]) assert.ok(contrast(tok(t), dark) >= 3, t + " on dark");
});

done('reports');
