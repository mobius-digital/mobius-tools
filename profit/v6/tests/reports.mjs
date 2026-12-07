// node tests/reports.mjs (from profit/v6). Reports' pure parts: the latest full week and month, stepping, the start in
// the address, the by platform rows that add up to the store, the state chip, the best ads, plain notes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done } from './_fixtures.mjs';
import { latestPeriod, periodFor, stepPeriod, periodName, nextName, mondayOf, startFromQuery, withStart, platformRows, spendUnread, isPlatformChange, reportRowFor, reportState, bestAds, plainNote,
  salesSegments, addsUpLine, fromFrozen, liveMoved, merScale, axisTicks, onPeriodDays, everyDayRead, weekBuckets, paceMonth, planToDate, tileMissing, wholeDollars,
  bulletLayout, goalName, flatChange, splitDates, mergeChanges, storeSpendGap } from '../pages/reports/model.js';
import { sampleFrozen } from '../pages/reports/sample.js';
import { datesLabel } from '../fmt.js';
import { APP_NAME } from '../config.js';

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
  assert.equal(meta.note, 'Could not read sales right now.');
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
  assert.equal(line.text, "Does not add up by platform yet: Google sales not read, so $3000 of the store's $5000 is not split by platform.");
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

/* ---------- batch 1b (Cole's review) ---------- */
import { numText } from '../kit/number.js';
const NT = x => numText(x, 'money');
await ok('adds up: a gap that prints as $0 is the green Adds up, never "Rows reach $X of $X"', () => {
  /* the stored spend total sits 34 cents under its stored platform rows (a real sent report) */
  const t = platformRows({ store: M(15671.77), spend: M(3544.89, { breakdown: { rows: [{ id: 'meta', label: 'Meta', value: 2754.48, share: 0.78 }, { id: 'google', label: 'Google', value: 790.75, share: 0.22 }] } }),
    credited: { meta: M(6052.24), google: M(2741.84) } });
  assert.equal(t.addsUp.spend, false, 'the raw sum is 34 cents over');
  const line = addsUpLine(t, NT);
  assert.equal(line.tone, 'ok');
  assert.equal(line.text, "Adds up: rows reach the store's $15,672. Spend adds up to $3,545.");
  assert.ok(!/Rows reach \$3,545 of \$3,545/.test(line.text));
});
await ok('adds up: a real gap is named with its size', () => {
  const t = platformRows({ store: M(15000), spend: M(3000, { breakdown: { rows: [{ id: 'meta', label: 'Meta', value: 2500, share: 0.83 }] } }), credited: { meta: M(6000) } });
  t.addsUp.spend = false; t.spendSum = 2500;
  const line = addsUpLine(t, NT);
  assert.equal(line.tone, 'warn');
  assert.equal(line.text, 'Rows reach $2,500 of $3,000 in spend ($500.00 short).');
});
await ok('adds up: a platform whose credited read failed is never a false all clear, and the gap is named', () => {
  const t = platformRows({ store: M(15671.77), spend: M(3545, { breakdown: { rows: [{ id: 'meta', label: 'Meta', value: 2754, share: 0.78 }, { id: 'google', label: 'Google', value: 791, share: 0.22 }] } }),
    credited: { meta: { value: null, state: 'error', stateNote: 'cut' }, google: M(2741.84) } });
  const line = addsUpLine(t, NT);
  assert.equal(line.tone, 'warn');
  assert.equal(line.text, "Does not add up by platform yet: Meta sales not read, so $12,930 of the store's $15,672 is not split by platform.");
});
await ok('a sent report a few cents off its rows gets no Other paid row', () => {
  const f = fromFrozen({ totals: { sales: 39997, spend: 19992.03 }, channels: [{ id: 'meta', cur: { spend: 15629 } }, { id: 'google', cur: { spend: 4363 } }] });
  assert.deepEqual(f.spend.breakdown.rows.map(r => r.id), ['meta', 'google']);
  const g = fromFrozen({ totals: { sales: 39997, spend: 20100 }, channels: [{ id: 'meta', cur: { spend: 15629 } }, { id: 'google', cur: { spend: 4363 } }] });
  assert.equal(g.spend.breakdown.rows.find(r => r.id === 'other').value, 108);
});
await ok('the page prints numbers through the one number rule and hides not connected chips from clients', () => {
  const src = fs.readFileSync(new URL('../pages/reports/report.js', import.meta.url), 'utf8');
  assert.ok(!/money\(/.test(src), 'no raw money() on the report page');
  assert.ok(!/fmtValue\([^)]*'ratio'\)/.test(src), 'ratios go through numText');
  assert.equal((src.match(/notConnected\(/g) || []).length, 2, 'only nc() and the frozen state line call notConnected');
  assert.ok(/TEAM = canEdit\(ctx\)/.test(src));
  const css = fs.readFileSync(new URL('../pages/reports/styles.js', import.meta.url), 'utf8');
  assert.ok(!/rp-read-t[^}]*max-height/.test(css), 'Our read expands fully');
});
await ok('decisions: Store sales uses the Home bar component (grainChart), never a smoothed area line', () => {
  const src = fs.readFileSync(new URL('../pages/reports/report.js', import.meta.url), 'utf8');
  assert.ok(/grainChart\(\{ store: true, grain: 'day'/.test(src), 'the one Store sales chart by day');
  assert.ok(!/salesLine|dayBars|merLine|rpcharts/.test(src), 'the local line and day charts are gone');
  assert.ok(!/splitBar|sourceColor/.test(src), 'no platform-colored strip');
  assert.ok(/kpiTile\(/.test(src) && /changeChip\(/.test(src), 'the shared tile and the meaning-colored chip');
  assert.ok(!fs.existsSync(new URL('../pages/reports/rpcharts.js', import.meta.url)));
  assert.equal(axisTicks(3100, 3).length - 1 <= 3, true);
});
await ok('decisions: Month pace and Sales by channel are the kit components Home uses, one plan number', () => {
  const src = fs.readFileSync(new URL('../pages/reports/report.js', import.meta.url), 'utf8');
  /* audit 12-06: the plan is read through reads.js realMonthPlan (its behavior is tested below) */
  assert.ok(/from '\.\.\/\.\.\/kit\/monthpace\.js'/.test(src) && /monthPaceRows\(/.test(src) && /realMonthPlan\(/.test(src));
  assert.ok(/from '\.\.\/\.\.\/kit\/channels\.js'/.test(src) && /sourceRows\(/.test(src));
  assert.ok(!/planToDate\(/.test(src), 'never a pro rata plan to date as the plan number');
  assert.ok(/title: 'Month pace'/.test(src) && /title: 'Sales by channel'/.test(src));
});
await ok('realMonthPlan: a failed plan read prints no plan (fails closed); a copy prints no plan; a real plan passes through', async () => {
  const { realMonthPlan } = await import('../pages/reports/reads.js');
  const plan = { sales: 49556, spend: 19785, state: 'set' };
  const monthPlan = async () => ({ ...plan });
  const failed = await realMonthPlan({ id: 'b' }, '2026-11-20', { monthPlan, loadGoal: async () => { throw new Error('down'); } });
  assert.equal(failed.sales, null); assert.equal(failed.spend, null); assert.equal(failed.state, 'none'); assert.equal(failed.unchecked, true);
  const empty = await realMonthPlan({ id: 'b' }, '2026-11-20', { monthPlan, loadGoal: async () => ({}) });
  assert.equal(empty.sales, null, 'an answer with no data also fails closed');
  const hist = [{ month: '2026-09', sales: 49712.69, spend: 19785.48 }];
  const copy = await realMonthPlan({ id: 'b' }, '2026-11-20', { monthPlan, loadGoal: async () => ({ data: { month: '2026-11', plan: null, planned: true, goals: { sales: 49556, spend: 19785 }, history: hist } }) });
  assert.equal(copy.sales, null); assert.equal(copy.copiedFrom, '2026-09');
  const real = await realMonthPlan({ id: 'b' }, '2026-11-20', { monthPlan, loadGoal: async () => ({ data: { month: '2026-11', plan: { month: '2026-11' }, planned: true, history: hist } }) });
  assert.equal(real.sales, 49556); assert.equal(real.spend, 19785);
  const none = await realMonthPlan({ id: 'b' }, '2026-11-20', { monthPlan: async () => ({ sales: null, spend: null, state: 'none' }), loadGoal: async () => { throw new Error('not asked'); } });
  assert.equal(none.state, 'none', 'no plan number: nothing to check');
});
await ok('decisions: Day by day is a table with in-cell bars, Under below goal, weeks on a monthly', async () => {
  const { underGoal } = await import('../pages/reports/parts.js');
  assert.equal(underGoal(2.0, 2.5), true);
  assert.equal(underGoal(2.5, 2.5), false);
  assert.equal(underGoal(null, 2.5), false);
  const parts = fs.readFileSync(new URL('../pages/reports/parts.js', import.meta.url), 'utf8');
  assert.ok(/cellBar\(/.test(parts) && /columnFormatter\(/.test(parts), 'kit in-cell bars, the whole-dollar column rule');
  const src = fs.readFileSync(new URL('../pages/reports/report.js', import.meta.url), 'utf8');
  assert.ok(/'Day by day' : 'Week by week'/.test(src));
});

await ok('a platform whose spend read failed is never a false Adds up; the tiles and the row name it', () => {
  const spend = M(1204.64, { stateNote: 'Meta: Could not read the Meta spend', breakdown: { rows: [{ id: 'google', label: 'Google', value: 790.75, share: 0.66 }, { id: 'amazon', label: 'Amazon ads', value: 413.89, share: 0.34 }] } });
  const t = platformRows({ store: M(15786), spend, credited: { meta: M(6100), google: M(2700) } });
  assert.deepEqual(t.spendGap, ['Meta']);
  assert.equal(t.addsUp.spend, false);
  assert.equal(t.rows.find(r => r.id === 'meta').spendNote, 'Not read');
  const line = addsUpLine(t, NT);
  assert.equal(line.tone, 'warn');
  assert.equal(line.text, 'Does not add up yet: Meta spend not read, so the $1,205 of ad spend leaves it out.');
  const src = fs.readFileSync(new URL('../pages/reports/report.js', import.meta.url), 'utf8');
  assert.ok(/spendUnread\(d\.spend\)/.test(src) && /rp-tile-gap/.test(src));
});

await ok('what we changed: team and app actions by default, the platform own events behind the switch', () => {
  assert.equal(isPlatformChange({ actor: 'Meta' }), true);
  assert.equal(isPlatformChange({ actor: null }), true);
  assert.equal(isPlatformChange({ actor: 'Meta', manual: true }), false, 'a manual row is the team');
  assert.equal(isPlatformChange({ actor: APP_NAME + ' (Sam)' }), false);
  assert.equal(isPlatformChange({ actor: 'Jordan' }), false);
  const src = fs.readFileSync(new URL('../pages/reports/report.js', import.meta.url), 'utf8');
  assert.ok(/'Show Meta events'/.test(src));
});

await ok('the goal bullet: labels clamp inside, and two close ticks take two rows', () => {
  const a = bulletLayout({ value: 4.42, goal: 2.5, breakEven: 1.5, max: 6 });
  assert.equal(a.rows, 2, 'break-even 1.50x and goal 2.50x on a 0 to 6 scale are close: stacked');
  assert.ok(a.ticks.every(t => t.at >= 0 && t.at <= 1));
  assert.equal(a.ticks.find(t => t.cls === 'be').row, 0, 'the left tick keeps the top row');
  const b = bulletLayout({ value: 3, goal: 5, breakEven: 0.5, max: 6 });
  assert.equal(b.rows, 1, 'far apart: one row');
  assert.equal(bulletLayout({ value: 9, goal: 2, max: 6 }).fill, 1, 'a value past the top stays inside');
});
await ok('goal names follow the one number rule: ratios two decimals, money kept', () => {
  const f = (x, k) => numText(x, k);
  assert.equal(goalName({ name: 'November goal 2.5x', value: 2.5, format: 'ratio' }, f), 'November goal 2.50x');
  assert.equal(goalName({ name: 'Goal ROAS 2.5x (no store goal set)', value: 2.5, format: 'ratio' }, f), 'Goal ROAS 2.50x (no store goal set)');
  assert.equal(goalName({ name: 'Goal CPA $25', value: 25, format: 'money' }, f), 'Goal CPA $25');
});
await ok('a change under half a percent is flat', () => {
  assert.equal(flatChange(3545, 3555), true, '0.3% down reads flat, no arrow');
  assert.equal(flatChange(3400, 3555), false);
  assert.equal(flatChange(5, 0), null);
});
await ok('the change log pages by halves and merges newest first', () => {
  assert.deepEqual(splitDates('2026-10-01', '2026-10-31'), [['2026-10-01', '2026-10-16'], ['2026-10-17', '2026-10-31']]);
  assert.equal(splitDates('2026-10-05', '2026-10-05'), null, 'one day cannot split');
  const m = mergeChanges([{ rows: [{ at: '2026-10-02', category: 'budget' }], capped: false, state: 'ok', counts: { folded: 1 } }, { rows: [{ at: '2026-10-20' }, { at: '2026-10-18' }], capped: false, state: 'ok', counts: { folded: 0 } }]);
  assert.deepEqual(m.rows.map(r => r.at), ['2026-10-20', '2026-10-18', '2026-10-02']);
  assert.equal(m.capped, false);
  assert.equal(m.counts.total, 3);
  assert.equal(mergeChanges([{ rows: [], capped: true, state: 'ok' }, { rows: [], state: 'ok' }]).capped, true, 'a day still full stays capped');
});
await ok('the spend gap rides on the metric (gap), only over 5%, never in the state note', () => {
  assert.equal(storeSpendGap({ stateNote: 'The store read says $22,120 of ad spend; the platforms say $21,621' }), null, 'the old note is not read any more');
  assert.equal(storeSpendGap({ gap: { store: 105, platforms: 100, show: false } }), null, 'under 5%: nothing');
  assert.deepEqual(storeSpendGap({ gap: { store: 110, platforms: 100, show: true, note: 'n' } }), { store: 110, platforms: 100, note: 'n' });
});
await ok('the sample frozen report sits on the live sample store, with a previous period by day', () => {
  const p = { kind: 'monthly', from: '2026-10-01', to: '2026-10-31' };
  const series = Array.from({ length: 31 }, (_, i) => ({ date: '2026-10-' + String(i + 1).padStart(2, '0'), value: 12000 }));
  const sp = series.map(x => ({ date: x.date, value: 3000 }));
  const raw = sampleFrozen(p, { kind: 'monthly', from: '2026-09-01', to: '2026-09-30' }, { store: { value: 372000, series }, spend: { value: 93000, series: sp } });
  assert.ok(Math.abs(raw.totals.sales / 372000 - 1) < 0.03, 'frozen within a few percent of live');
  const f = fromFrozen(raw);
  assert.ok(f.store.compareSeries && f.store.compareSeries.length === 30, 'the previous month by day');
});
await ok('the client view in the sample: ?as=client turns team-only parts off', () => {
  const src = fs.readFileSync(new URL('../pages/reports/report.js', import.meta.url), 'utf8');
  assert.ok(/as=client/.test(src) && /isSample\(\) && /.test(src), 'sample only, never on real data');
});

/* ---- 2026-12-01, B-ui: the online store scope and the no-compare report ---- */
await ok('fromFrozen: the scope follows store_scope (a report from before the split counts every channel)', () => {
  const base = { totals: { sales: 1000, spend: 400, mer: 2.5 }, previous: { sales: 800, spend: 400, mer: 2 } };
  assert.deepEqual(fromFrozen({ ...base, store_scope: 'web' }).scope, { id: 'web', label: 'Online store only', webOnly: true });
  assert.equal(fromFrozen({ ...base, store_scope: 'all' }).scope.label, 'All channels');
  assert.equal(fromFrozen(base).scope.label, 'All channels');
  assert.equal(fromFrozen(base).noCompare, false); assert.equal(fromFrozen(base).previousNote, null);
});
await ok('fromFrozen: previous null means no compare on any number, with the report\'s own note', () => {
  const f = fromFrozen({ totals: { sales: 1000, spend: 400, mer: 2.5, orders: 10, new_orders: 6, ncpa: 66.67, aov: 100 }, previous: null, previous_note: 'No compare: the earlier period was counted on every channel.', store_scope: 'web' });
  for (const k of ['store', 'spend', 'mer', 'nc', 'ncCost', 'avg', 'ord']) assert.equal(f[k].compare, null, k);
  assert.equal(f.noCompare, true); assert.equal(f.previousNote, 'No compare: the earlier period was counted on every channel.');
  assert.equal(f.store.value, 1000);
});
await ok('a draft row draws its frozen numbers; live numbers only when no row exists; the fake editor is gone', () => {
  const src = fs.readFileSync(new URL('../pages/reports/report.js', import.meta.url), 'utf8');
  assert.ok(/const frozenRead = row && \(sent \|\| canEdit\(ctx\)\) \? await reportFrozen\(/.test(src), 'any report row is read frozen for the team (a client never has a draft row)');
  assert.ok(/\{ fresh: !sent \}/.test(src), 'a draft is read fresh (review S1)');
  assert.ok(/const moved = d\.useFrozen && sameBasis \?/.test(src), 'Live now only on the same basis (review S4)');
  assert.ok(!/nothing typed here is saved/i.test(src), 'the preview editor is gone');
  assert.ok(/Numbers as they will be sent, made /.test(src));
  assert.ok(/loadPanel\(b, p, row, \{ allowed: canEdit\(ctx\) \}\)/.test(src), 'the team read is asked only when the panel is allowed');
  assert.ok(/const teamPanel = TEAM \?/.test(src), 'the panel only for the team');
  const s2 = sampleFrozen({ kind: 'weekly', from: '2026-11-16', to: '2026-11-22' }, null);
  const f = fromFrozen(s2);
  assert.equal(f.scope.id, 'web'); assert.ok(f.store.value > 0);
});

await ok('report builder: the page draws in the layout order; no layout = today\'s order, drawn as before', async () => {
  const { DEFAULT_ORDER, BLOCK } = await import('../kit/blocks-catalog.js');
  const src = fs.readFileSync(new URL('../pages/reports/report.js', import.meta.url), 'utf8');
  assert.ok(/const order = layoutOrder\(d\.layout, 'page', \{ client: !TEAM \}\)/.test(src));
  /* every body block of today's order has its drawer in BODY, and the cover's default top pair is today's */
  const body = src.slice(src.indexOf('const BODY = {'), src.indexOf('};', src.indexOf('const BODY = {')));
  const keys = [...body.matchAll(/([a-z_]+): \(\) =>/g)].map(m => m[1]);
  assert.deepEqual(keys, DEFAULT_ORDER.page.filter(k => BLOCK[k].zone !== 'top'), 'BODY lists the body blocks in today\'s order');
  assert.deepEqual(DEFAULT_ORDER.page.filter(k => BLOCK[k].zone === 'top'), ['numbers', 'read']);
  assert.ok(/function cover\(d, ctx, st, srcLine, busy, top = \['numbers', 'read'\], chip = null\)/.test(src), 'the cover defaults to the tiles then our read');
  assert.ok(/teamPanel, \.\.\.order\.filter\(own\)/.test(src), 'the team panel stays right under the cover');
  assert.ok(/'Layout as sent' : 'Custom layout'/.test(src) && /if \(!TEAM \|\| !d\.layout\) return null/.test(src), 'the layout chip is team only and absent with no layout');
});
await ok('report builder: a sample report as sent carries no layout unless one was in use', () => {
  const p = { kind: 'weekly', from: '2026-11-16', to: '2026-11-22' };
  assert.equal('layout' in sampleFrozen(p, null), false, 'reports from before layouts have no layout key');
  const f = sampleFrozen(p, null, null, { layout: { v: 1, id: 'db_0000000001', order: ['read', 'plan'] } });
  assert.deepEqual(f.layout, { v: 1, order: ['read', 'plan'] }, 'a frozen layout is { v: 1, order } only');
});
done('reports');
