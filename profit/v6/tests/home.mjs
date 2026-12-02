// node tests/home.mjs (from profit/v6). Home's pure sums (pages/home/homedata.js): hours by the hour, the running
// MER, same hours on two days, sources that add up to store sales, month pace, what is coming up, the read-only page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done, useFixtures, NL } from './_fixtures.mjs';
import { setReader, sampleAnswer, resetCache } from '../data.js';
import { session } from '../session.js';
import { windowFor } from '../window.js';
import * as M from '../metrics.js';
import { hoursArray, runningMer, sameHours, sourceRows, monthPace, upcoming, cleanError, changePlatform, connected,
  rebaseMer, lastPoint, sourceText, liveSource, adsDecision, sameHoursChange, compareDay, cumulative, paceScale, goalStatus, foldChanges } from '../pages/home/homedata.js';

await ok('a closed day fills missing hours with 0; today leaves hours not reached empty', () => {
  const closed = hoursArray([{ hour: 0, sales: 10, spend: 5 }, { hour: 2, sales: 30, spend: 5 }]);
  assert.equal(closed.sales.length, 24);
  assert.deepEqual(closed.sales.slice(0, 4), [10, 0, 30, 0]);
  const today = hoursArray([{ hour: 0, sales: 10, spend: 5 }, { hour: 2, sales: 30, spend: 5 }], { closed: false });
  assert.deepEqual(today.sales.slice(0, 4), [10, 0, 30, null]);
  assert.equal(today.last, 2);
});

await ok('running MER is cumulative sales over cumulative spend, empty under the spend floor', () => {
  const m = runningMer([100, 50, null], [10, 40, null]);
  assert.deepEqual(m, [10, 3, null]);
  assert.deepEqual(runningMer([100, 50], [10, 40], { minSpend: 20 }), [null, 3]);
  assert.deepEqual(runningMer([5], [0]), [null]);
});

await ok('same hours compares completed hours only, never a part hour with a whole one', () => {
  const a = [10, 20, 30, 40].concat(Array(20).fill(null)), b = Array(24).fill(5);
  assert.deepEqual(sameHours(a, b, 3), { now: 60, then: 15, hours: 3 });
  assert.equal(sameHours(a, b, 0), null);
  assert.equal(sameHours(a, Array(24).fill(null), 3), null);
  assert.equal(sameHours(b, b, null).hours, 24);
});

await ok('sources add up: spend to ad spend, sales to store sales through the remainder row', () => {
  const t = sourceRows({ spend: [{ id: 'meta', label: 'Meta', value: 600 }, { id: 'google', label: 'Google', value: 400 }, { id: 'extra', label: 'Extra ad costs', value: 50 }],
    credit: [{ id: 'meta', revenue: 1200, nc: 10 }, { id: 'google', revenue: 800, nc: 4 }, { id: 'email', label: 'Email and SMS', revenue: 300, nc: 1 }, { id: 'rest', revenue: 999 }],
    store: 3000, newCustomers: 20 });
  const sum = k => t.rows.reduce((a, r) => a + (r[k] || 0), 0);
  assert.equal(sum('spend'), 1050);
  assert.equal(t.total.spend, 1050);
  assert.equal(sum('sales'), 3000);
  const rest = t.rows.find(r => r.remainder);
  assert.equal(rest.sales, 700);
  assert.equal(rest.nc, null, 'NUM-5: the channels\' new customers overlap, so no "not credited" count from their sum');
  assert.equal(t.total.nc, 20, 'the total is the store\'s distinct new customers');
  assert.equal(t.ncOverlap, true); assert.match(t.ncNote, /overlap/);
  assert.equal(t.rows.find(r => r.id === 'meta').roas, 2);
  assert.equal(t.over, null);
  assert.equal(t.rows.some(r => r.id === 'rest'), false, 'the server remainder is never a second remainder');
  assert.deepEqual(t.rows.map(r => r.id), ['meta', 'google', 'email', 'extra', 'direct']);
});

await ok('platforms claiming more than the store sold: no negative remainder, the overhang is named', () => {
  const t = sourceRows({ spend: [{ id: 'meta', label: 'Meta', value: 100 }], credit: [{ id: 'meta', revenue: 1300 }], store: 1000 });
  assert.equal(t.over, 300);
  assert.equal(t.rows.some(r => r.remainder), false);
});

await ok('no store total: no remainder row and no share of sales', () => {
  const t = sourceRows({ spend: [{ id: 'meta', label: 'Meta', value: 100 }], credit: [{ id: 'meta', revenue: 200 }], store: null });
  assert.equal(t.rows.length, 1);
  assert.equal(t.rows[0].salesShare, null);
  assert.equal(t.total.sales, null);
});

await ok('month pace: share of plan, plan through yesterday, needed per day, the estimate', () => {
  const p = monthPace({ mtd: 50000, plan: 90000, day: '2026-11-21', last7: 21000 });
  assert.equal(p.daysInMonth, 30);
  assert.equal(p.left, 9);
  assert.equal(p.paceToDate, 60000);
  assert.equal(p.perDay, 3000);
  assert.equal(p.need, 4444.44);
  assert.equal(p.runRate, 3000);
  assert.equal(p.projected, 77000);
  assert.equal(monthPace({ mtd: 100, plan: 50, day: '2026-11-30' }).need, null);
  assert.equal(monthPace({ mtd: null, plan: 50, day: '2026-11-30' }), null);
});

await ok('coming up: phases and scheduled changes in the next 14 days, sorted, no task ids', () => {
  const list = upcoming({ today: '2026-11-29', tz: 'America/Chicago',
    phases: [{ name: 'Black Friday', start: '2026-11-26', end: '2026-11-30' }, { name: 'Gifting', start: '2026-12-01', end: '2026-12-18' }, { name: 'Far', start: '2027-01-20' }],
    scheduled: [{ at: '2026-11-30T06:05:00.000Z', what: 'Cyber Monday ads on', task: 'internal-task-id' }] });
  assert.deepEqual(list.map(x => x.title), ['Black Friday ends', 'Cyber Monday ads on', 'Gifting starts']);
  assert.ok(!JSON.stringify(list).includes('internal-task-id'));
});

await ok('error text for the screen; change logos; connections', () => {
  assert.equal(cleanError('Timed out'), 'Timed out');
  assert.equal(changePlatform({ summary: 'Google budget raised' }), 'google');
  assert.equal(changePlatform({ summary: 'Paused ad' }), 'meta');
  assert.equal(connected({ connections: ['meta'] }, 'shopify', 'triple_whale'), false);
  assert.equal(connected({ connections: ['triple_whale'] }, 'shopify', 'triple_whale'), true);
  assert.equal(connected({}, 'meta'), true);
});

await ok('the running MER line ends on the Store MER block (to within 0.01), shape kept', () => {
  const sales = [200, 300, 500, 400].concat(Array(20).fill(null)), spend = [100, 100, 150, 150].concat(Array(20).fill(null));
  const line = runningMer(sales, spend);
  assert.equal(lastPoint(line), 2.8);
  const storeMer = 2.48;
  const { mer, factor } = rebaseMer(line, storeMer);
  assert.ok(Math.abs(lastPoint(mer) - storeMer) <= 0.01);
  assert.ok(Math.abs(mer[0] / mer[1] - line[0] / line[1]) < 0.02, 'the shape stays');
  assert.ok(factor > 0);
  assert.equal(rebaseMer(line, null).factor, null);
  assert.deepEqual(rebaseMer(Array(3).fill(null), 2).mer, [null, null, null]);
});

await ok('the hero names one source: today is Triple Whale live, never "Shopify, today is Triple Whale live"', () => {
  assert.equal(sourceText(liveSource()), 'Triple Whale live');
  assert.equal(sourceText({ id: 'shopify', name: 'Shopify', note: 'Today is Triple Whale live' }), 'Shopify');
  assert.equal(sourceText({ id: 'shopify', name: 'Shopify', note: 'Paid orders' }), 'Shopify, paid orders');
  assert.equal(sourceText(null), '');
});

await ok('cut short answers do not promise a retry', () => {
  assert.equal(cleanError('{"model":"x"'), 'The answer was too big to read here.');
  assert.ok(!/try again/i.test(cleanError('x'.repeat(300))));
});

await ok('a busy backend reads as plain words, never its own error text', () => {
  assert.equal(cleanError('d1_error: d1 db is overloaded. too many resources consumed within a 10 second window'), 'Busy right now. Try again in a moment.');
  assert.equal(cleanError('HTTP 502 Bad Gateway'), 'Busy right now. Try again in a moment.');
  assert.ok(!/d1_error|overloaded/i.test(cleanError('D1_ERROR: OVERLOADED')));
  assert.equal(cleanError('Timed out'), 'Timed out');
});

await ok('source notes read as plain copy: brand names keep their capital, the sync note is spelled out', () => {
  assert.equal(sourceText({ id: 'triple_whale', name: 'Triple Whale', note: 'Shopify not synced for every day yet' }), 'Triple Whale (Shopify still syncing some days)');
  assert.equal(sourceText({ id: 'x', name: 'Store', note: 'Meta spend only' }), 'Store, Meta spend only');
});

await ok('top ads: today with an empty list and Meta spend falls back to 7 days, never "no ad spent"', () => {
  assert.equal(adsDecision({ list: [], partial: true, metaSpend: 910 }), 'fallback');
  assert.equal(adsDecision({ list: [{ spend: 50, revenue: 0 }], partial: true, metaSpend: 910 }), 'fallback');
  assert.equal(adsDecision({ list: [{ spend: 50, revenue: 120 }], partial: true, metaSpend: 910 }), 'ok');
  assert.equal(adsDecision({ list: [], partial: false, metaSpend: 910 }), 'empty_read');
  assert.equal(adsDecision({ list: [], partial: false, metaSpend: 0 }), 'none');
});

await ok('same hours change on a part day: sums and ratios over completed hours only', () => {
  const a = [100, 100, 100].concat(Array(21).fill(null)), b = Array(24).fill(50);
  const s = sameHoursChange({ now: a, then: b, through: 2 });
  assert.equal(s.now, 200); assert.equal(s.then, 100); assert.equal(s.deltaPct, 1);
  const r = sameHoursChange({ now: a, then: b, through: 2, den: [50, 50, 50], denThen: Array(24).fill(50) });
  assert.equal(r.now, 2); assert.equal(r.then, 1);
  assert.equal(sameHoursChange({ now: a, then: Array(24).fill(null), through: 2 }), null);
  assert.equal(compareDay('2026-11-29', 'previous'), '2026-11-28');
  assert.equal(compareDay('2026-11-29', 'none'), null);
  assert.deepEqual(cumulative([1, 2, null]), [1, 3, null]);
});

await ok('month pace past its plan: the scale grows, the fill passes the plan tick, "Plan reached"', () => {
  const p = paceScale({ mtd: 81340, plan: 50000, paceToDate: 48000, projected: 87000 });
  assert.ok(p.fill > p.plan, 'the fill passes the plan');
  assert.ok(p.plan < 1 && p.proj <= 1);
  assert.equal(p.reached, true); assert.equal(p.over, 31340);
  const q = paceScale({ mtd: 20000, plan: 50000, paceToDate: 30000, projected: 45000 });
  assert.ok(Math.abs(q.plan - 1 / 1.05) < 1e-9); assert.equal(q.reached, false); assert.equal(q.over, null);
  assert.equal(paceScale({ mtd: 1, plan: null }), null);
});

await ok('under goal is one word for MER, ROAS and cost per', () => {
  assert.equal(goalStatus(2.48, 2.5), 'under');
  assert.equal(goalStatus(2.5, 2.5), 'met');
  assert.equal(goalStatus(30, 25, 'down'), 'under');
  assert.equal(goalStatus(2, null), null);
});

await ok('changes: same object within 2 minutes is one change, status echoes dropped, manual row kept', () => {
  const at = m => new Date(Date.UTC(2026, 10, 29, 13, 57) - m * 60e3).toISOString();
  const rows = [
    { id: '1', at: at(0), objectId: 'ad1', summary: 'status updated Active to Pending Process', actor: 'Meta' },
    { id: '2', at: at(0.2), objectId: 'ad1', summary: 'Relaunched', actor: 'Meta' },
    { id: '3', at: at(0.5), objectId: 'ad1', summary: 'Pause', actor: 'Cole', manual: true },
    { id: '4', at: at(1), objectId: 'ad1', summary: 'Relaunched', actor: 'Meta' },
    { id: '5', at: at(30), objectId: 'ad1', summary: 'Budget raised', actor: 'Cole' },
    { id: '6', at: at(1), objectId: 'ad2', summary: 'Budget raised', actor: 'Cole' },
  ];
  const f = foldChanges(rows);
  assert.deepEqual(f.rows.map(r => r.id), ['3', '5', '6']);
  assert.equal(f.rows[0].echoes, 2);
  assert.equal(f.echoes, 3);
});

await ok('Amazon sales outside the store total never take from the remainder', () => {
  const t = sourceRows({ spend: [{ id: 'meta', label: 'Meta', value: 100 }, { id: 'amazon', label: 'Amazon ads', value: 50 }],
    credit: [{ id: 'meta', revenue: 400 }, { id: 'amazon', revenue: 300 }], store: 1000, outside: ['amazon'] });
  assert.equal(t.rows.find(r => r.remainder).sales, 600);
  assert.equal(t.rows.find(r => r.id === 'amazon').salesShare, null);
  assert.equal(t.rows.find(r => r.id === 'amazon').roas, 6);
});

await ok('Home sends nothing: no write words and no network call outside data.js', () => {
  const dir = new URL('../pages/home/', import.meta.url);
  for (const f of fs.readdirSync(dir)) {
    const s = fs.readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!s.includes('fetch' + '('), f + ' opens the network');
    assert.ok(!/\bmethod\s*:/.test(s), f + ' names a request method');
    assert.ok(!/\b(meta_write|POST|PUT|DELETE)\b/.test(s), f + ' names a write');
  }
});

await ok('sample world: store sales today equal the sum of the hours, and the day adds up across reads', async () => {
  await useFixtures();
  setReader((path, { worker }) => sampleAnswer(path, worker), { sample: true });
  resetCache();
  const b = session().brands.find(x => x.id === NL);
  const today = windowFor(b, { preset: 'today' });
  const d = await M.dayHours(b, today.to);
  const hours = d.sales.reduce((t, v) => t + (+v || 0), 0);
  const store = await M.storeSales(b, today, { compare: 'none' });
  assert.equal(store.value, Math.round(hours * 100) / 100);
  /* the same day's ad spend is the sum of its platforms, and Store MER is the two over each other */
  const spend = await M.adSpend(b, today, { compare: 'none' });
  const mer = await M.storeMer(b, today, { compare: 'none' });
  assert.ok(spend.value > 0 && spend.value < 10000, 'one day of spend, not the week: ' + spend.value);
  assert.equal(Math.round(mer.value * 100), Math.round((store.value / spend.value) * 100));
  const parts = spend.breakdown.rows.reduce((t, r) => t + (r.negative ? -r.value : r.value), 0);
  assert.ok(Math.abs(parts - spend.value) < 0.02);
  /* the fixture week itself is unchanged */
  /* a closed day: its hours add up to its total (within rounding) */
  const y = windowFor(b, { preset: 'yesterday' });
  const dy = await M.dayHours(b, y.to);
  const sy = await M.storeSales(b, y, { compare: 'none' });
  assert.ok(dy.sales && Math.abs(dy.sales.reduce((t, v) => t + (+v || 0), 0) - sy.value) < 0.5, 'yesterday hours vs total');
  const wk = await M.storeSales(b, windowFor(b, { preset: 'custom', from: '2026-11-21', to: '2026-11-27' }), { compare: 'none' });
  assert.equal(wk.value, 90500);
  await useFixtures();
});

/* ---------- review.json decisions (Home) ---------- */
const HD2 = await import('../pages/home/homedata.js');
const CH = await import('../pages/home/charts.js');
const MP = await import('../kit/monthpace.js');
const KC = await import('../kit/channels.js');
const REG = await import('../kit/registry.js');

await ok('changes: the tool echo and the Relaunched line fold into the person\'s row; delivery and billing rows are noise', () => {
  const rows = [
    { at: '2026-11-29T10:00:05Z', manual: false, actor: 'Tool', summary: 'Relaunched campaign_group "Sale"' },
    { at: '2026-11-29T10:00:04Z', manual: true, actor: 'Sam', summary: 'Budget: campaign "Sale" budget $3,000/day → $3,600/day (+20%)' },
    { at: '2026-11-29T10:00:00Z', manual: false, actor: 'Tool', summary: 'Budget: $3,000.00/day → $3,600.00/day "Sale"' },
    { at: '2026-11-29T09:00:00Z', manual: true, actor: 'Sam', summary: 'Pause ad "Other": ACTIVE → PAUSED' }];
  const f = HD2.foldSame(rows);
  assert.equal(f.length, 2);
  assert.equal(f[0].actor, 'Sam'); assert.equal(f[0].echoes, 2);
  assert.deepEqual(HD2.beforeAfter(rows[2].summary), { before: '$3,000/day', after: '$3,600/day' });
  assert.deepEqual(HD2.beforeAfter(rows[3].summary), { before: 'ACTIVE', after: 'PAUSED' });
  assert.equal(HD2.wholeMoney('$2,775.00/day, $650.00'), '$2,775/day, $650.00');
  assert.ok(HD2.isNoise({ summary: 'Ad delivered "x"' }) && HD2.isNoise({ summary: 'Account billed "y"' }) && !HD2.isNoise({ summary: 'Pause ad "x"' }));
});

await ok('month pace: past the plan the bar stays full and prints the share; one plan read', async () => {
  const p = MP.paceRow({ value: 80000, plan: 50000 });
  assert.equal(p.fill, 1); assert.equal(p.over, true); assert.equal(Math.round(p.share * 100), 160);
  assert.equal(p.text, '$80,000 of $50,000');
  assert.equal(MP.paceRow({ value: 100, plan: 400 }).fill, 0.25);
  assert.equal(MP.monthGone('2026-11-15'), 0.5);
  const src = fs.readFileSync(new URL('../pages/home/index.js', import.meta.url), 'utf8');
  assert.ok(src.includes('monthPlan(b, today)'), 'Home reads the month plan through kit/monthpace.js');
  assert.ok(!/goalFor\(b, 'sales'/.test(src), 'Home never reads a sale goal as the month plan');
});

await ok('store sales bars: gradient bars, the compare a dashed step line, a part week lighter, the MER line off unless switched on', () => {
  const m = CH.storeSalesMarkup({ series: [{ value: 5, tick: 'a' }, { value: 8, full: false, days: 4, tick: 'b' }], compare: [4, 6], mer: [2, 3], goal: 2.5, showMer: false });
  assert.ok(m.svg.includes('bk-data') && m.svg.includes('ss-part') && !m.svg.includes('bk-part'), 'a part bucket is the same gradient, lighter');
  assert.ok(!m.svg.includes('bk-cmp'), 'no gray compare bars');
  assert.match(m.svg, /<path class="bk-step bc-cmp" d="M[^"]+H[^"]+"/, 'the compare is one dashed step path');
  assert.ok(!/filter=/i.test(m.svg), 'no glow');
  assert.ok(m.svg.includes('no-mer'), 'the MER line starts hidden on a longer range');
  assert.ok(m.svg.includes('Store MER goal 2.50x'));
});

await ok('Store MER line: monotone, dots, no fill, a gap stays a gap, marks at 2 decimals', () => {
  const m = CH.straightLineMarkup({ series: [{ value: 2.1 }, { value: 3 }, { value: null }, { value: 2.6 }], marks: [{ value: 2.5, label: 'Goal 2.50x', kind: 'go' }, { value: 1.5, label: 'Break-even 1.50x', kind: 'be' }], format: 'ratio' });
  const d = /class="sl-line" d="([^"]+)"/.exec(m.svg)[1];
  assert.ok(/M[^M]+M/.test(d), 'a gap stays a gap');
  const d3 = /class="sl-line" d="([^"]+)"/.exec(CH.straightLineMarkup({ series: [{ value: 2.1 }, { value: 3 }, { value: 2.4 }, { value: 2.6 }], format: 'ratio' }).svg)[1];
  assert.match(d3, /C/, 'a run of 3 or more points is a monotone curve');
  assert.ok(!/la-area|fill="url/.test(m.svg));
  assert.equal((m.svg.match(/sl-dot/g) || []).length, 3);
  assert.ok(m.svg.includes('Goal 2.50x') && m.svg.includes('Break-even 1.50x') && /\d\.\d\dx/.test(m.svg));
  /* a line that ends on the goal: the goal's name moves to the left end, never on top of the last point */
  const e = CH.straightLineMarkup({ series: [{ value: 4.8 }, { value: 3.4 }, { value: 2.5 }], marks: [{ value: 2.5, label: 'Goal 2.50x', kind: 'go' }], format: 'ratio' });
  assert.ok(/text-anchor="start">Goal 2\.50x/.test(e.svg), 'goal name at the far end from the line');
});

await ok('coming up: phases clipped to the 14 days, changes on their day, nothing past the range', () => {
  const L = CH.timelineLanes({ today: '2026-11-29', days: 14,
    phases: [{ name: 'Black Friday', start: '2026-11-26', end: '2026-11-30' }, { name: 'Gifting', start: '2026-12-01', end: '2026-12-20' }, { name: 'Old', start: '2026-11-01', end: '2026-11-10' }],
    changes: [{ date: '2026-11-30', title: 'Turn on ads' }, { date: '2027-01-01', title: 'Far' }] });
  assert.deepEqual(L.phases.map(p => [p.name, p.a, p.b, p.cutL, p.cutR]), [['Black Friday', 0, 2, true, false], ['Gifting', 2, 14, false, true]]);
  assert.deepEqual(L.changes.map(c => [c.title, c.i]), [['Turn on ads', 1]]);
});

await ok('sales by channel: the remainder reads "Not credited to an ad", platform numbers named, Amazon outside', () => {
  const t = sourceRows({ spend: [{ id: 'meta', label: 'Meta', value: 600 }, { id: 'amazon', label: 'Amazon', value: 50 }], credit: [{ id: 'meta', revenue: 1200, nc: 10, platformRevenue: 1500 }, { id: 'amazon', revenue: 300 }], store: 3000, newCustomers: 20, outside: ['amazon'] });
  const rows = KC.channelRows(t);
  assert.equal(rows.find(r => r.remainder).label, 'Not credited to an ad');
  assert.equal(rows.find(r => r.id === 'meta').platformText, 'Meta: $1,500');
  assert.equal(rows.find(r => r.id === 'amazon').outside, true);
});

await ok('Home draws one tile set and none of the cut charts', () => {
  const src = fs.readFileSync(new URL('../pages/home/index.js', import.meta.url), 'utf8');
  assert.ok(src.includes("SUMMARY_KEYS = ['store_sales', 'orders', 'ad_spend', 'store_mer', 'new_customer_mer', 'cac']"));
  for (const id of ['home-tiles-on-one-day', 'home-store-mer-against-goal', 'home-store-sales-by-day', 'home-store-sales-by-week']) assert.equal(REG.chartStatus(id), 'cut');
  assert.ok(!/splitBar|sourceColor|bulletTip|LAST7_CAPTION/.test(src), 'no 100% strips, platform colors, MER bullet card or 7-day tile fallback');
  assert.ok(!/Store sales by day this month|Spend and sales by source/.test(src));
});

/* ---------- v7: the Net profit tile (pages/home/netprofit.js, the page wiring behind isV7) ---------- */
const NP = await import('../pages/home/netprofit.js');
const TK = await import('../kit/tile.js');
const DF = await import('../defs.js');
await ok('Net profit tile: net with fixed costs; "Before fixed costs" with the Add fixed costs link; missing product costs in words', () => {
  const net = NP.netProfitView({ mode: 'net', value: 12345 });
  assert.equal(net.state, 'ok'); assert.equal(net.value, 12345); assert.equal(net.note, null, 'the usual compare line');
  const aa = NP.netProfitView({ mode: 'after_ads', value: 30244 });
  assert.equal(aa.value, 30244, 'never blank: profit after ads');
  assert.equal(aa.note.text, 'Before fixed costs');
  assert.deepEqual(aa.note.link, { text: 'Add fixed costs', at: 'fixed' });
  assert.ok(/no fixed costs/i.test(aa.definition.definition) && !/Fixed costs/.test(aa.definition.formula.replace('(no fixed costs set)', '')), 'the hover says fixed costs are not taken off');
  const nc = NP.netProfitView({ mode: 'no_cogs', value: null });
  assert.equal(nc.value, null, 'no wrong number'); assert.equal(nc.none, 'No product costs');
  assert.deepEqual(nc.note.link, { text: 'Add product costs to see profit', at: null });
  const held = NP.netProfitView({ mode: 'held', value: null });
  assert.equal(held.state, 'error'); assert.equal(held.errorText, 'Held back'); assert.ok(held.note.link);
  assert.equal(NP.netProfitView({ mode: 'error', stateNote: 'down' }).errorText, 'Could not load');
});
await ok('Net profit tile, client view: the number and "Before fixed costs", no settings link anywhere', () => {
  const aa = NP.netProfitView({ mode: 'after_ads', value: 30244 }, { client: true });
  assert.equal(aa.value, 30244); assert.equal(aa.note.text, 'Before fixed costs'); assert.equal(aa.note.link, null);
  const nc = NP.netProfitView({ mode: 'no_cogs', value: null }, { client: true });
  assert.equal(nc.note.link, null); assert.equal(nc.note.text, 'Product costs are not set');
  for (const mode of ['net', 'after_ads', 'no_cogs', 'held', 'error']) { const v = NP.netProfitView({ mode, value: 1 }, { client: true }); assert.ok(!v.note || !v.note.link, mode + ' has no link for a client'); }
  const src = fs.readFileSync(new URL('../pages/home/index.js', import.meta.url), 'utf8');
  assert.match(src, /netProfitView\(m, \{ client: this\.isClient\(\) \}\)/);
  assert.match(src, /isClient\(\) \{ return clientView\(\) \|\| isClientView\(\{ session: session\(\), query: queryNow\(\), sample: isSample\(\) \}\); \}/, 'a client login, See as client, or ?as=client in the sample world');
});
await ok('the Costs link lands on Brand settings > Costs, at the fixed cost lines for fixed costs', () => {
  assert.equal(NP.costsHref('northlake-golf', 'fixed'), '#/brand/northlake-golf/settings/index?s=costs&at=fixed');
  assert.equal(NP.costsHref('northlake-golf', null), '#/brand/northlake-golf/settings/index?s=costs');
  const st = fs.readFileSync(new URL('../pages/settings/index.js', import.meta.url), 'utf8');
  assert.ok(st.includes("fixedBlock.id = 'st6-fixed'") && st.includes("query().get('at') === 'fixed'"), 'settings scrolls to the fixed costs block once');
});
await ok('Net profit tile placement: after Store sales by default, nothing else added, once into a saved layout', () => {
  const src = fs.readFileSync(new URL('../pages/home/index.js', import.meta.url), 'utf8');
  const dflt = { items: [{ key: 'blk_hourly', size: 'wide' }, ...['store_sales', 'orders', 'ad_spend', 'store_mer', 'new_customer_mer', 'cac'].map(key => ({ key, size: 's' })), { key: 'blk_spendsrc', size: 'l' }] };
  const v7 = NP.v7Defaults(dflt);
  assert.deepEqual(v7.items.map(t => t.key), ['blk_hourly', 'store_sales', 'net_profit', 'orders', 'ad_spend', 'store_mer', 'new_customer_mer', 'cac', 'blk_spendsrc']);
  assert.ok(!v7.items.some(t => t.key === 'aov'), 'no filler tile: the row reflows');
  assert.equal(dflt.items.length, 8, 'the shared defaults are not changed in place');
  const saved = { v: 1, items: [{ id: 'a', key: 'ad_spend', size: 's' }, { id: 'b', key: 'store_sales', size: 'm' }] };
  assert.deepEqual(NP.seedNetProfit(saved).items.map(t => t.key), ['ad_spend', 'store_sales', 'net_profit']);
  assert.equal(NP.seedNetProfit({ items: [{ key: 'net_profit', size: 'l' }] }), null, 'already there: nothing changes');
  assert.equal(NP.seedNetProfit({ items: [{ key: 'orders' }] }).items[0].key, 'net_profit', 'no Store sales: first');
  assert.ok(src.includes('seedStep({ saved: settingNow(layoutKey('), 'seeded once per brand, so a removed tile stays removed');
  assert.ok(/can: t => keysNow\(\)\.includes\(t\.key\)/.test(src), 'pinnable like the others');
  assert.ok(/if \(key === NET_KEY\) return this\.profitTile\(size, opt\);/.test(src), 'a pinned or custom Net profit tile draws the same tile');
  assert.ok(/if \(key === NET_KEY\) \{ location\.hash = linkFor\('plan\/profit'/.test(src), 'the tile opens Plan > Profit');
});
await ok('Net profit survives the old look: new look visit, old look save, new look again, the tile is still there', async () => {
  const L = await import('../kit/layout.js');
  const { settingNow, saveSetting } = await import('../data.js');
  const brand = 'brand_np_roundtrip', key = L.layoutKey('home', brand);
  const oldCat = ['store_sales', 'orders', 'ad_spend'].map(k => ({ key: k })), newCat = [...oldCat, { key: 'net_profit' }];
  const dflt = { items: ['store_sales', 'orders', 'ad_spend'].map(k => ({ key: k, size: 's' })) };
  saveSetting(key, null);
  /* 1. the new look draws its defaults; a move there saves the layout with the tile */
  let v = L.loadLayout('home', brand, NP.v7Defaults(dflt), newCat, ['net_profit']);
  L.saveLayout('home', brand, L.moveTile(v, v.items[3].id, 0));
  assert.deepEqual(settingNow(key).items.map(t => t.key), ['ad_spend', 'store_sales', 'net_profit', 'orders']);
  /* 2. the old look loads it without drawing Net profit, and a move there saves it back in its place */
  let o = L.loadLayout('home', brand, dflt, oldCat, ['net_profit']);
  assert.deepEqual(o.items.map(t => t.key), ['ad_spend', 'store_sales', 'orders'], 'the old look draws what it always drew');
  L.saveLayout('home', brand, L.resizeTile(o, o.items[2].id, 'm'));
  /* 3. the new look again */
  v = L.loadLayout('home', brand, NP.v7Defaults(dflt), newCat, ['net_profit']);
  assert.deepEqual(v.items.map(t => t.key), ['ad_spend', 'store_sales', 'net_profit', 'orders'], 'Net profit is still there');
  assert.equal(v.items[3].size, 'm', 'the old look\'s change kept');
  /* a first new look visit with nothing saved sets no seeded flag (the defaults carry the tile) */
  const src = fs.readFileSync(new URL('../pages/home/index.js', import.meta.url), 'utf8');
  assert.ok(src.includes("onSave: v7 ? () => saveSetting(seededKey(this.b.id), true) : null"), 'a new look save marks the tile placed');
  assert.ok(src.includes('keep: [NET_KEY]'), 'both looks keep the tile on save');
  saveSetting(key, null);
});

await ok('Net profit removed as the first change in the new look stays gone after a reload', async () => {
  const L = await import('../kit/layout.js');
  const { settingNow, saveSetting } = await import('../data.js');
  const brand = 'brand_np_remove', key = L.layoutKey('home', brand);
  const cat = ['store_sales', 'orders', 'net_profit'].map(k => ({ key: k }));
  const dflt = NP.v7Defaults({ items: ['store_sales', 'orders'].map(k => ({ key: k, size: 's' })) });
  saveSetting(key, null); saveSetting(NP.seededKey(brand), null);
  /* first load: nothing saved, nothing seeded, no flag yet */
  let st = NP.seedStep({ saved: settingNow(key, null), seeded: !!settingNow(NP.seededKey(brand), null) });
  assert.deepEqual(st, { save: null, mark: false });
  let v = L.loadLayout('home', brand, dflt, cat, ['net_profit']);
  /* the first change removes Net profit: the grid saves, then onSave marks it (what index.js passes) */
  const next = L.removeTile(v, v.items.find(t => t.key === 'net_profit').id);
  L.saveLayout('home', brand, next); saveSetting(NP.seededKey(brand), true);
  /* reload */
  st = NP.seedStep({ saved: settingNow(key, null), seeded: !!settingNow(NP.seededKey(brand), null) });
  assert.equal(st.save, null, 'not seeded back');
  v = L.loadLayout('home', brand, dflt, cat, ['net_profit']);
  assert.ok(!v.items.some(t => t.key === 'net_profit'), 'the tile stays gone');
  /* a layout saved before the tile, never seeded: it goes in once */
  st = NP.seedStep({ saved: { items: [{ key: 'store_sales' }] }, seeded: false });
  assert.deepEqual(st.save.items.map(t => t.key), ['store_sales', 'net_profit']); assert.equal(st.mark, true);
  saveSetting(key, null); saveSetting(NP.seededKey(brand), null);
});

await ok('Reset layout, then an old look save, then the new look: Net profit is back', async () => {
  const L = await import('../kit/layout.js');
  const { settingNow, saveSetting } = await import('../data.js');
  const brand = 'brand_np_reset', key = L.layoutKey('home', brand);
  const oldDflt = { items: ['store_sales', 'orders'].map(k => ({ key: k, size: 's' })) };
  const oldCat = ['store_sales', 'orders'].map(k => ({ key: k })), newCat = [...oldCat, { key: 'net_profit' }];
  const v7Load = () => {
    const st = NP.seedStep({ saved: settingNow(key, null), seeded: !!settingNow(NP.seededKey(brand), null) });
    if (st.save) L.saveLayout('home', brand, st.save);
    if (st.mark) saveSetting(NP.seededKey(brand), true);
    return L.loadLayout('home', brand, NP.v7Defaults(oldDflt), newCat, ['net_profit']);
  };
  saveSetting(key, null); saveSetting(NP.seededKey(brand), null);
  /* the new look: an edit saves and marks the tile placed */
  let v = v7Load();
  L.saveLayout('home', brand, L.resizeTile(v, v.items[0].id, 'm')); saveSetting(NP.seededKey(brand), true);
  /* Reset layout in the new look: what tiles.js does, with Home's onReset */
  const src = fs.readFileSync(new URL('../pages/home/index.js', import.meta.url), 'utf8');
  assert.ok(src.includes('onReset: () => saveSetting(seededKey(this.b.id), null),'), 'Home clears the mark on reset');
  const kit = fs.readFileSync(new URL('../kit/tiles.js', import.meta.url), 'utf8');
  assert.ok(kit.includes('if (o.onReset) o.onReset(layout); else if (o.onSave) o.onSave(layout);'), 'reset calls onReset, not onSave');
  L.resetLayout('home', brand, NP.v7Defaults(oldDflt), newCat); saveSetting(NP.seededKey(brand), null);
  /* an old look edit saves the old defaults (no Net profit in its catalog) */
  const o = L.loadLayout('home', brand, oldDflt, oldCat, ['net_profit']);
  L.saveLayout('home', brand, L.resizeTile(o, o.items[1].id, 'm'));
  assert.ok(!settingNow(key, null).items.some(t => t.key === 'net_profit'));
  /* the new look again: the tile is back, after Store sales, and the old look's change kept */
  v = v7Load();
  assert.deepEqual(v.items.map(t => t.key), ['store_sales', 'net_profit', 'orders']);
  assert.equal(v.items[2].size, 'm');
  saveSetting(key, null); saveSetting(NP.seededKey(brand), null);
});

await ok('the old look does not change: same defaults, catalog, keys; Net profit only behind isV7', () => {
  const src = fs.readFileSync(new URL('../pages/home/index.js', import.meta.url), 'utf8');
  assert.ok(src.includes("const keysNow = () => (isV7() ? [...METRIC_KEYS, NET_KEY] : METRIC_KEYS);"));
  assert.ok(src.includes("const catalogNow = () => (isV7() ? [...CATALOG_LIST, { key: NET_KEY"));
  assert.ok(src.includes("const defaultsNow = () => (isV7() ? v7Defaults(DEFAULTS) : DEFAULTS);"));
  assert.ok(src.includes("if (v7) this.seedNetProfit();"));
  assert.ok(!/METRIC_KEYS = \[[^\]]*net_profit/.test(src) && !/export const DEFAULTS = \{ items: \[[^;]*net_profit/.test(src), 'the shared keys and defaults carry no Net profit');
  assert.equal(DF.CATALOG.net_profit, undefined, 'not in CATALOG: the Data page and the metric sheet list the same metrics as before');
  assert.equal(DF.defOf('net_profit').label, 'Net profit');
  assert.equal(TK.betterOf('net_profit'), 'up');
  assert.equal(TK.changeTone('net_profit', -0.2), 'bad');
});

done('home');
