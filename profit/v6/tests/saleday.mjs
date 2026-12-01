// node tests/saleday.mjs (from profit/v6). Sale day (pages/sale-day): where today sits in the sale, the day table
// (Gap = actual minus goal, the total adds up, future days carry the goal only), the scoreboard's Today MER is
// metrics storeMer for today, a client gets no check-in row and never reads the check-in, a short window under 10
// orders says "Too few orders yet", after the sale the day table leads, the sample world adds up, and the page is
// read only (no load, no write import, no innerHTML).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done, useFixtures, NL, NOW, calls } from './_fixtures.mjs';
import { session } from '../session.js';
import { windowFor } from '../window.js';
import * as M from '../metrics.js';
import { dayOf, pickDay, pips, dayTable, scoreboard, sinceWindow, salesPace, spendPace, topAds, recentChanges, blockOrder, attrWords, saleName, FEW_ORDERS } from '../pages/sale-day/model.js';
import { liveBundle } from '../pages/sale-day/reads.js';
import { sampleBundle, sampleWar } from '../pages/sale-day/sample.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'pages', 'sale-day');
const SALE = { start: '2026-11-26', end: '2026-11-30' };
const nl = () => session().brands.find(b => b.id === NL);

await ok('dayOf: day 3 of 5 in the sale, a start date before it, the recap after it', () => {
  const d = dayOf(SALE, '2026-11-28');
  assert.equal(d.state, 'live'); assert.equal(d.n, 3); assert.equal(d.total, 5); assert.equal(d.label, 'Day 3 of 5');
  const b = dayOf(SALE, '2026-11-24');
  assert.equal(b.state, 'before'); assert.equal(b.n, 0); assert.equal(b.label, 'Starts Nov 26, in 2 days');
  assert.equal(dayOf(SALE, '2026-11-25').label, 'Starts Nov 26, tomorrow');
  const a = dayOf(SALE, '2026-12-01');
  assert.equal(a.state, 'after'); assert.equal(a.label, 'This sale ended Nov 30. Final numbers.');
  assert.equal(dayOf(null, '2026-11-28').state, 'none');
  assert.equal(dayOf(SALE, '2026-11-26').label, 'Day 1 of 5');
  assert.equal(dayOf(SALE, '2026-11-30').label, 'Day 5 of 5');
});

await ok('the day on screen: a finished pip opens its day; a future or outside day falls back; after the sale the last day', () => {
  assert.equal(pickDay(SALE, '2026-11-28', '2026-11-26'), '2026-11-26');
  assert.equal(pickDay(SALE, '2026-11-28', '2026-11-29'), '2026-11-28', 'a day not started yet is not shown');
  assert.equal(pickDay(SALE, '2026-11-28', '2026-11-20'), '2026-11-28', 'outside the sale');
  assert.equal(pickDay(SALE, '2026-11-28', 'nope'), '2026-11-28');
  assert.equal(pickDay(SALE, '2026-12-03', null), '2026-11-30');
  const p = pips(SALE, '2026-11-28', '2026-11-27');
  assert.deepEqual(p.map(x => x.state), ['done', 'done', 'today', 'future', 'future']);
  assert.deepEqual(p.map(x => x.on), [false, true, false, false, false]);
});

await ok('day table: Gap = actual minus goal, the total adds up, future days carry the goal only, today so far', () => {
  const plan = [['2026-11-26', 20000], ['2026-11-27', 30000], ['2026-11-28', 25000], ['2026-11-29', 15000], ['2026-11-30', 10000]].map(([date, revenue]) => ({ date, revenue }));
  const sales = [{ date: '2026-11-26', value: 21500 }, { date: '2026-11-27', value: 27000 }, { date: '2026-11-28', value: 9000 }];
  const spend = [{ date: '2026-11-26', value: 7000 }, { date: '2026-11-27', value: 9000 }, { date: '2026-11-28', value: 3000 }];
  const T = dayTable({ plan, sales, spend, today: '2026-11-28', sale: SALE });
  assert.equal(T.rows.length, 5);
  assert.deepEqual(T.rows.map(r => r.gap), [1500, -3000, -16000, null, null]);
  T.rows.forEach(r => { if (r.gap != null) assert.equal(r.gap, r.actual - r.goal); });
  const fut = T.rows.filter(r => r.future);
  assert.equal(fut.length, 2);
  fut.forEach(r => { assert.ok(r.goal > 0); assert.equal(r.actual, null); assert.equal(r.spend, null); assert.equal(r.mer, null); assert.equal(r.gap, null); });
  assert.equal(T.rows[2].today, true);
  const sum = k => T.rows.reduce((t, r) => t + (r[k] || 0), 0);
  assert.equal(T.total.goal, 100000);
  assert.equal(T.total.actual, sum('actual'));
  assert.equal(T.total.gap, sum('gap'));
  assert.equal(T.total.spend, sum('spend'));
  assert.equal(T.total.mer, Math.round((57500 / 19000) * 100) / 100);
  assert.equal(T.rows[0].mer, Math.round((21500 / 7000) * 100) / 100);
});

await ok('the scoreboard: Today MER is metrics storeMer for today, and the rows share one scale with the goal ticks once', async () => {
  await useFixtures();
  const win = windowFor(nl(), { preset: 'today' }, NOW);
  const today = await M.storeMer(nl(), win, { compare: 'none', goal: false, series: false });
  const sale = await M.storeMer(nl(), windowFor(nl(), { preset: 'custom', from: '2026-11-26', to: '2026-11-28' }, NOW), { compare: 'none', goal: false, series: false });
  const sb = scoreboard({ day: today, sale, goal: 2.6, breakEven: 2, isToday: true, team: true });
  assert.equal(sb.rows[0].id, 'day');
  assert.equal(sb.rows[0].label, 'Today');
  assert.equal(sb.rows[0].value, today.value == null ? null : Math.round(today.value * 100) / 100);
  assert.equal(sb.rows.find(r => r.id === 'sale').value, sale.value == null ? null : Math.round(sale.value * 100) / 100);
  assert.equal(sb.goal, 2.6); assert.equal(sb.breakEven, 2);
  assert.ok(sb.max >= Math.max(2.6, ...sb.rows.map(r => r.value || 0)), 'one scale holds every row and both ticks');
  const words = scoreboard({ day: { value: 3, state: 'ok' }, sale: { value: 2.2, state: 'ok' }, goal: 2.6, breakEven: 2.4 });
  assert.deepEqual(words.rows.map(r => r.status), ['Over goal', 'Under break-even']);
});

await ok('a short window under 10 orders says "Too few orders yet"; 10 or more prints its MER', () => {
  const hours = Array.from({ length: 14 }, (_, i) => ({ hour: i, sales: 300, spend: 100, orders: 1 }));
  const at = Date.parse('2026-11-28T14:41:00Z');           // 8:41am Central
  const s = sinceWindow(hours, at, 'America/Chicago');
  assert.equal(s.label, 'Since 8:41am check-in');
  assert.equal(s.hours, 6); assert.equal(s.orders, 6); assert.equal(s.mer, 3);
  const few = scoreboard({ day: { value: 3, state: 'ok' }, sale: { value: 3, state: 'ok' }, since: s, goal: 2.6, team: true });
  const row = few.rows.find(r => r.id === 'since');
  assert.equal(row.tooFew, true); assert.equal(row.value, null);
  assert.ok(FEW_ORDERS === 10);
  const many = sinceWindow(hours.map(x => ({ ...x, orders: 2 })), at, 'America/Chicago');
  const row2 = scoreboard({ day: { value: 3 }, sale: { value: 3 }, since: many, goal: 2.6, team: true }).rows.find(r => r.id === 'since');
  assert.equal(row2.tooFew, false); assert.equal(row2.value, 3);
  assert.equal(scoreboard({ day: { value: 3 }, sale: { value: 3 }, since: many, isToday: false, team: true }).rows.some(r => r.id === 'since'), false, 'a finished day has no check-in row');
});

await ok('a client model has no check-in row and never reads the check-in; the team reads it', async () => {
  await useFixtures({ role: 'client' });
  calls.length = 0;
  const bc = await liveBundle(nl(), { team: false, model: 'tw_pixel', now: NOW });
  assert.equal(bc.call, null);
  assert.equal(calls.some(c => c.includes('/api/standing')), false, 'no standing read for a client');
  const since = bc.call ? sinceWindow(bc.war.live.hours, Date.parse(bc.call.asOf), 'America/Chicago') : null;
  const sb = scoreboard({ day: bc.dayM.mer, sale: bc.saleM.mer, since, goal: bc.goal.value, breakEven: bc.breakEven.value, isToday: bc.isToday, team: false });
  assert.equal(sb.rows.some(r => r.id === 'since'), false);
  assert.equal(scoreboard({ day: { value: 3 }, sale: { value: 3 }, since: { label: 'x', orders: 50, mer: 3, spend: 1 }, team: false }).rows.some(r => r.id === 'since'), false);
  await useFixtures({ role: 'owner' });
  calls.length = 0;
  const bt = await liveBundle(nl(), { team: true, model: 'tw_pixel', now: NOW });
  assert.equal(bt.day, '2026-11-28'); assert.equal(bt.isToday, true);
  assert.ok(calls.some(c => c.includes('/api/standing')), 'the team reads the check-in');
  assert.equal(dayOf(bt.sale, bt.today).label, 'Day 3 of 5');
  assert.equal(bt.goal.value, 2.6, 'the sale goal from the plan');
  assert.equal(bt.breakEven.value, 2, 'break-even from the plan ladder');
});

await ok('after the sale the day table leads; live keeps the scoreboard first; every block is there', () => {
  const live = blockOrder('live'), after = blockOrder('after');
  assert.deepEqual(live, ['header', 'scoreboard', 'hours', 'channels', 'days', 'changes', 'ads']);
  assert.equal(after[0], 'header'); assert.equal(after[1], 'days');
  assert.deepEqual([...after].sort(), [...live].sort());
});

await ok('the sample world: day 3 of 5, Today MER is store sales over ad spend, the hours add up, after is the recap', () => {
  const now = NOW;
  const b = sampleBundle({ brand: { tz: 'America/Chicago' }, day: null, variant: 'live', team: true, now });
  assert.equal(dayOf(b.sale, b.today).label, 'Day 3 of 5');
  assert.equal(b.war.plan.length, 5); assert.equal(b.war.mode, 'live');
  assert.equal(b.dayM.mer.value, Math.round((b.dayM.sales.value / b.dayM.spend.value) * 100) / 100);
  const hs = b.hours.sales.filter(v => v != null).reduce((t, v) => t + v, 0);
  assert.ok(Math.abs(hs - b.dayM.sales.value) < 1, 'hourly sales add up to store sales today');
  const sp = b.dayM.spend.breakdown.rows.reduce((t, r) => t + r.value, 0);
  assert.ok(Math.abs(sp - b.dayM.spend.value) < 0.02, 'spend rows add up to ad spend');
  assert.ok(b.call && b.call.asOf, 'the team has a check-in');
  assert.equal(sampleBundle({ brand: { tz: 'America/Chicago' }, team: false, now }).call, null, 'a client has none');
  const past = sampleBundle({ brand: { tz: 'America/Chicago' }, day: b.sale.start, team: true, now });
  assert.equal(past.day, b.sale.start); assert.equal(past.isToday, false); assert.equal(past.call, null);
  const a = sampleBundle({ brand: { tz: 'America/Chicago' }, variant: 'after', now });
  assert.equal(a.war.mode, 'after'); assert.equal(dayOf(a.sale, a.today).state, 'after'); assert.equal(a.day, a.sale.end);
  const T = dayTable({ plan: a.war.plan, sales: a.saleM.sales.series, spend: a.saleM.spend.series, today: a.today, sale: a.sale });
  assert.equal(T.rows.filter(r => r.actual != null).length, 5);
  assert.equal(sampleWar({ variant: 'after', now }).live, undefined);
  const t = M.sourceRows({ spend: b.dayM.spend.breakdown.rows, credit: b.credit.rows, store: b.dayM.sales.value, newCustomers: b.dayM.newCustomers.value });
  assert.ok(Math.abs(t.rows.reduce((x, r) => x + (r.outside ? 0 : r.sales || 0), 0) - b.dayM.sales.value) < 0.02, 'channel rows add up to the store');
  assert.equal(recentChanges(b.changes.rows).length <= 8, true);
  assert.equal(topAds(b.ads.rows).length, 5);
});

await ok('pace sentences, top ads by sales, the newest changes, words for the model', () => {
  const p = salesPace({ sales: 18420, goal: 31000, planNow: 17270 });
  assert.equal(p.text, '$18,420 of $31,000. $1,150 ahead of plan.');
  assert.equal(p.tick, 17270);
  assert.equal(salesPace({ sales: 9000, goal: 10000 }).text, '$9,000 of $10,000. $1,000 behind the day goal.');
  assert.equal(salesPace({ sales: 1, goal: null }), null);
  assert.equal(spendPace({ spend: 6580, budget: 10400, dayShare: 0.61 }).text, '$6,580 of $10,400. 63% spent, 61% of the day gone.');
  const ads = [{ id: 'a', revenue: 100, purchases: 1 }, { id: 'b', revenue: 0, purchases: 0, spend: 50 }, { id: 'c', revenue: 300 }, { id: 'd', revenue: 300, purchases: 4 }];
  assert.deepEqual(topAds(ads).map(a => a.id), ['d', 'c', 'a']);
  const rows = Array.from({ length: 12 }, (_, i) => ({ id: String(i), summary: i === 0 ? 'Ad delivered' : 'Paused ad ' + i }));
  assert.deepEqual(recentChanges(rows).map(r => r.id), ['1', '2', '3', '4', '5', '6', '7', '8']);
  assert.equal(attrWords('tw_pixel'), 'Triple Whale, last platform click');
  assert.equal(attrWords('tw_first'), 'Triple Whale, first click');
  assert.equal(saleName({ phases: [{ name: 'Black Friday weekend', start: '2026-11-26', end: '2026-11-30' }] }, '2026-11-28'), 'Black Friday weekend');
  assert.equal(saleName({}, '2026-11-28'), 'The sale');
});

await ok('read only: no load(), no write import, no innerHTML, no fetch, never the words surging or fading', async () => {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js'));
  assert.deepEqual(files.sort(), ['index.js', 'model.js', 'reads.js', 'sample.js', 'styles.js']);
  for (const f of files) {
    const s = fs.readFileSync(path.join(DIR, f), 'utf8');
    const code = s.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/innerHTML/.test(s), f + ' has no innerHTML');
    assert.ok(!/\bhtml\s*:/.test(code), f + ' never hands h() an html string');
    assert.ok(!/write\.js/.test(s), f + ' does not import write.js');
    assert.ok(!/\bfetch\b/.test(code), f + ' has no fetch');
    assert.ok(!/\bmethod\s*:/.test(code), f + ' has no method key');
    assert.ok(!/surging|fading/i.test(s), f + ' never says surging or fading');
  }
  const page = (await import('../pages/sale-day/index.js')).default;
  assert.equal(page.load, undefined, 'the page has no load()');
  assert.deepEqual(page.controls, ['attribution']);
  assert.equal(typeof page.render, 'function'); assert.equal(typeof page.cleanup, 'function');
  assert.match(fs.readFileSync(path.join(ROOT, 'router.js'), 'utf8'), /'sale-day\/index'/);
});

done('saleday');
