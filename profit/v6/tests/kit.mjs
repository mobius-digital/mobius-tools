// node tests/kit.mjs (from profit/v6). The kit's pure state: the address (breakdown, compare, panel), tile layouts
// saved per person and brand, saved table views, the totals check, and the chart scale helpers.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { parseCross, crossToQuery, compareFor, BREAKDOWNS, COMPARES } from '../kit/query.js';
import { normalise, layoutKey, loadLayout, saveLayout, resetLayout, moveTile, nudgeTile, resizeTile, stepSize, addTile, removeTile, addSection, listViews, saveView, deleteView, addsUp, SPAN } from '../kit/layout.js';
import { settingNow } from '../data.js';
import { niceStep, sourceColor } from '../kit/ember.js';

const CAT = [{ key: 'store_sales', label: 'Store sales' }, { key: 'ad_spend', label: 'Ad spend' }, { key: 'store_mer', label: 'Store MER' }];
const DFLT = { items: [{ key: 'store_sales', size: 'l' }, { key: 'ad_spend' }, { key: 'store_mer', size: 's' }] };

await ok('the address round trips breakdown, compare and custom dates', () => {
  const q = crossToQuery({ by: 'campaign', cmp: 'custom', custom: { from: '2026-11-01', to: '2026-11-07' } });
  assert.deepEqual(parseCross(q), { by: 'campaign', cmp: 'custom', custom: { from: '2026-11-01', to: '2026-11-07' }, panel: null, view: null });
  assert.equal(crossToQuery({ by: 'none', cmp: 'none' }), '', 'defaults stay out of the link');
  assert.equal(crossToQuery({ panel: 'store_mer' }, 'by=ad'), 'by=ad&panel=store_mer', 'other keys are kept');
});
await ok('bad values in a link fall back, never throw', () => {
  assert.deepEqual(parseCross('by=nope&cmp=custom&cf=2026-11-09&ct=2026-11-01'), { by: 'none', cmp: 'none', custom: null, panel: null, view: null });
  assert.equal(parseCross('', { by: 'platform' }).by, 'platform');
});
await ok('compare windows: previous, same day last week, last year, custom', () => {
  const w = { from: '2026-11-21', to: '2026-11-27' };
  assert.deepEqual(compareFor(w, { cmp: 'previous' }), { kind: 'previous', from: '2026-11-14', to: '2026-11-20' });
  assert.deepEqual(compareFor(w, { cmp: 'week' }), { kind: 'week', from: '2026-11-14', to: '2026-11-20' });
  assert.deepEqual(compareFor({ from: '2026-11-29', to: '2026-11-29' }, { cmp: 'week' }), { kind: 'week', from: '2026-11-22', to: '2026-11-22' });
  assert.deepEqual(compareFor(w, { cmp: 'year' }), { kind: 'year', from: '2025-11-21', to: '2025-11-27' });
  assert.deepEqual(compareFor({ from: '2028-02-29', to: '2028-02-29' }, { cmp: 'year' }), { kind: 'year', from: '2027-02-28', to: '2027-02-28' });
  assert.equal(compareFor(w, { cmp: 'none' }), null);
  assert.ok(BREAKDOWNS.some(b => b.id === 'adset') && COMPARES.some(c => c.id === 'week'));
});
await ok('tile layouts move, resize, add, remove, section, and drop unknown data points', () => {
  let L = normalise(DFLT, CAT);
  assert.equal(L.items.length, 3);
  const [a, b, c] = L.items.map(t => t.id);
  L = moveTile(L, c, 0); assert.deepEqual(L.items.map(t => t.id), [c, a, b]);
  L = nudgeTile(L, c, 1); assert.deepEqual(L.items.map(t => t.id), [a, c, b]);
  L = nudgeTile(L, a, -1); assert.equal(L.items[0].id, a, 'clamped at the start');
  L = resizeTile(L, b, 'wide'); assert.equal(L.items.find(t => t.id === b).size, 'wide');
  assert.equal(resizeTile(L, b, 'huge'), L, 'an unknown size is refused');
  assert.equal(stepSize('m', 1), 'l'); assert.equal(stepSize('wide', 1), 'wide'); assert.equal(stepSize('s', -1), 's');
  const r = addTile(L, { key: 'store_mer', shape: 'spark', custom: true }); L = r.layout; assert.equal(L.items.at(-1).id, r.id);
  L = addSection(L, 'Ads', 1).layout; assert.equal(L.items[1].kind, 'section');
  L = removeTile(L, r.id); assert.ok(!L.items.some(t => t.id === r.id));
  assert.equal(normalise({ items: [{ key: 'gone' }, { key: 'ad_spend', size: 'xl' }] }, CAT).items.map(t => t.size).join(), 'm');
  assert.equal(SPAN.wide, 12);
});
await ok('a layout is saved per person and brand, and reset clears it', () => {
  const k = layoutKey('home', 'brand_northlake_golf');
  assert.equal(k, 'tiles:home:brand_northlake_golf');
  let L = loadLayout('home', 'brand_northlake_golf', DFLT, CAT);
  L = resizeTile(L, L.items[0].id, 's');
  saveLayout('home', 'brand_northlake_golf', L);
  assert.equal(loadLayout('home', 'brand_northlake_golf', DFLT, CAT).items[0].size, 's');
  assert.equal(loadLayout('home', 'brand_summit_sticks', DFLT, CAT).items[0].size, 'l', 'another brand keeps its own');
  resetLayout('home', 'brand_northlake_golf', DFLT, CAT);
  assert.equal(settingNow(k, null), null);
});
await ok('saved table views: save, replace by name, delete', () => {
  saveView('ads-meta', { name: 'Buyer', cols: ['spend', 'roas'], sort: { by: 'spend', dir: 'desc' } });
  saveView('ads-meta', { name: 'Creative', cols: ['ctr', 'hook'] });
  saveView('ads-meta', { name: 'buyer', cols: ['spend'] });
  assert.deepEqual(listViews('ads-meta').map(v => v.name), ['Creative', 'buyer']);
  assert.equal(saveView('ads-meta', { name: '   ' }).length, 2, 'a blank name saves nothing');
  deleteView('ads-meta', 'Creative'); deleteView('ads-meta', 'buyer');
  assert.deepEqual(listViews('ads-meta'), []);
});
await ok('the totals check catches a row that does not add up', () => {
  const rows = [{ spend: 19800, sales: 61200 }, { spend: 4800, sales: 15900 }, { spend: 400, sales: 0 }];
  assert.deepEqual(addsUp(rows, { spend: 25000, sales: 77100, mer: 3.08 }, ['spend', 'sales']), { ok: true, off: [] });
  const bad = addsUp(rows, { spend: 25100 }, ['spend']);
  assert.equal(bad.ok, false); assert.deepEqual(bad.off, [{ key: 'spend', sum: 25000, total: 25100 }]);
});
await ok('chart scales: round steps; sources are never told apart by bar color (rule 3)', () => {
  assert.equal(niceStep(430), 500); assert.equal(niceStep(180), 200); assert.equal(niceStep(2.2), 2.5);
  for (const id of ['meta', 'klaviyo', 'pinterest', 'google']) assert.equal(sourceColor(id), 'var(--data)', id);
});

/* ---------- batch 1b foundation ---------- */
const N = await import('../kit/number.js');
const G = await import('../kit/grain.js');
const E = await import('../kit/ember.js');
const GL = await import('../kit/gallery.js');

await ok('one number rule: money $1,000 and up has no cents, under $1,000 has cents; ratios 2 decimals', () => {
  assert.equal(N.numText(10714.38, 'money'), '$10,714');
  assert.equal(N.numText(1000, 'money'), '$1,000');
  assert.equal(N.numText(999.5, 'money'), '$999.50');
  assert.equal(N.numText(35.12, 'money'), '$35.12');
  assert.equal(N.numText(450, 'money'), '$450.00');
  assert.equal(N.numText(35.12, 'money_precise'), '$35.12', 'money_precise follows the same rule');
  assert.equal(N.numText(12500.5, 'money_precise'), '$12,501');
  assert.equal(N.numText(-35.1, 'money'), '-$35.10');
  assert.equal(N.numText(2.6875, 'ratio'), '2.69x');
  assert.equal(N.numText(3, 'ratio'), '3.00x');
  assert.equal(N.numText(1039, 'count'), '1,039');
  assert.equal(N.numText(null, 'money'), 'No data');
});
await ok('number parts: only a ratio splits, and only its x; money is one piece', () => {
  assert.deepEqual(N.numParts(2.69, 'ratio'), { text: '2.69x', main: '2.69', suffix: 'x' });
  assert.deepEqual(N.numParts(10714, 'money'), { text: '$10,714', main: '$10,714', suffix: '' });
  assert.deepEqual(N.numParts(35.12, 'money'), { text: '$35.12', main: '$35.12', suffix: '' });
});
await ok('the kit hero and the number component draw no cents part, no currency part and no underline', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../kit/blocks.js', import.meta.url), 'utf8');
  const hero = src.slice(src.indexOf('export function heroNumber'), src.indexOf('export function deltaChip'));
  assert.ok(!/cents|'ul'|class: 'cur'/.test(hero), 'heroNumber builds no split parts');
  assert.ok(/bigNumber\(/.test(hero));
  const css = (await import('node:fs')).readFileSync(new URL('../kit/kit.css', import.meta.url), 'utf8');
  assert.ok(!/\.hero-n \.ul \{ display: block/.test(css), 'no underline in dark');
  assert.ok(/.bn .bn-x { font-size: 1em/.test(css), 'the x is full size (rule 5)');
  assert.ok(!/\.bn-x[^}]*color: var\(--muted\)/.test(css), 'the x keeps the number color');
});
await ok('grain follows the range: hour, day, day/week, week/month', () => {
  const g = (d, p) => { const r = G.grainFor(d, p); return [r.grain, r.toggle ? r.toggle.join('/') : null, r.default]; };
  assert.deepEqual(g(1), ['hour', null, 'hour']);
  assert.deepEqual(g({ from: '2026-11-28', to: '2026-11-28' }), ['hour', null, 'hour']);
  assert.deepEqual(g(2), ['day', null, 'day']);
  assert.deepEqual(g(7), ['day', null, 'day']);
  assert.deepEqual(g(31), ['day', null, 'day']);
  assert.deepEqual(g(32), ['day', 'day/week', 'day']);
  assert.deepEqual(g(60), ['day', 'day/week', 'day']);
  assert.deepEqual(g(90), ['week', 'day/week', 'week']);
  assert.deepEqual(g(90, 'day'), ['day', 'day/week', 'week'], 'the toggle pick wins');
  assert.deepEqual(g(120), ['week', 'day/week', 'week']);
  assert.deepEqual(g(121), ['week', 'week/month', 'week']);
  assert.deepEqual(g(300), ['week', 'week/month', 'week']);
  assert.deepEqual(g(334), ['month', 'week/month', 'month'], 'YTD on Nov 30');
  assert.deepEqual(g(365), ['month', 'week/month', 'month']);
  assert.deepEqual(g(365, 'week'), ['week', 'week/month', 'month']);
  assert.deepEqual(g(7, 'week'), ['day', null, 'day'], 'a pick the range does not offer is ignored');
  assert.equal(G.grainFor(7).label, 'by day');
});
await ok('compare range: the same number of days just before', () => {
  assert.deepEqual(G.compareRange({ from: '2026-11-21', to: '2026-11-27' }), { from: '2026-11-14', to: '2026-11-20' });
  assert.deepEqual(G.compareRange({ from: '2026-11-28', to: '2026-11-28' }), { from: '2026-11-27', to: '2026-11-27' });
  assert.deepEqual(G.compareRange({ from: '2026-09-01', to: '2026-11-29' }), { from: '2026-06-03', to: '2026-08-31' });
});
await ok('the hero panel steps by the grain: a day, a week, a month', () => {
  assert.equal(G.stepUnit('hour'), 'day'); assert.equal(G.stepUnit('day'), 'day'); assert.equal(G.stepUnit('week'), 'week'); assert.equal(G.stepUnit('month'), 'month');
  assert.equal(G.stepPoint('2026-11-28', -1, 'day'), '2026-11-27');
  assert.equal(G.stepPoint('2026-11-28', -1, 'week'), '2026-11-16', 'Saturday Nov 28 sits in the week of Monday Nov 23; one week back is Nov 16');
  assert.equal(G.stepPoint('2026-11-28', 1, 'week', { weekStart: 0 }), '2026-11-29', 'Sunday weeks');
  assert.equal(G.stepPoint('2026-11-28', -1, 'month'), '2026-10-01');
  assert.equal(G.stepPoint('2026-01-15', -1, 'month'), '2025-12-01');
});
await ok('buckets: sums by week and month, edge buckets say they are cut, missing stays null', () => {
  const pts = []; for (let d = 1; d <= 30; d++) pts.push({ date: '2026-11-' + String(d).padStart(2, '0'), value: d === 10 ? null : 100 });
  const wk = G.bucketize(pts, 'week');
  assert.equal(wk[0].key, '2026-10-26'); assert.equal(wk[0].from, '2026-11-01'); assert.equal(wk[0].days, 1); assert.equal(wk[0].full, false);
  assert.equal(wk[1].key, '2026-11-02'); assert.equal(wk[1].value, 700); assert.equal(wk[1].full, true);
  assert.equal(wk[2].value, 600, 'Nov 10 had no value: left out of the sum');
  assert.equal(wk.reduce((t, b) => t + b.value, 0), 2900);
  const mo = G.bucketize(pts, 'month'); assert.equal(mo.length, 1); assert.equal(mo[0].value, 2900); assert.equal(mo[0].full, true);
  assert.equal(G.bucketize([{ date: '2026-11-02', value: null }], 'week')[0].value, null, 'no value at all is null, never 0');
  assert.deepEqual(G.bucketize([{ date: '2026-11-02', value: 5 }], 'day').map(b => b.value), [5]);
});
await ok('a ratio per bucket comes from its parts, never a mean of daily ratios', () => {
  const sales = [{ date: '2026-11-23', value: 1000 }, { date: '2026-11-24', value: 9000 }];
  const spend = [{ date: '2026-11-23', value: 100 }, { date: '2026-11-24', value: 4500 }];
  const r = G.bucketRatio(sales, spend, 'week');
  assert.equal(r.length, 1); assert.equal(+r[0].value.toFixed(4), +(10000 / 4600).toFixed(4));
  assert.notEqual(+r[0].value.toFixed(2), 6, 'the mean of 10x and 2x would be 6x');
});
await ok('bucket names', () => {
  assert.equal(G.bucketLabel({ key: '2026-11-23' }, 'week'), 'Week of Nov 23');
  assert.equal(G.bucketLabel({ key: '2026-11-01' }, 'month'), 'November 2026');
  assert.equal(G.bucketLabel({ key: '2026-11-21' }, 'day'), 'Nov 21');
  assert.equal(G.bucketLabel(14, 'hour'), '2 PM');
  assert.equal(G.bucketTick({ key: '2026-11-01' }, 'month'), 'Nov');
  assert.equal(G.grainLabel('week'), 'by week');
});
await ok('one dot (promo render only): from the ladder, the tallest hour 15 to 25 dots, nearest 20', () => {
  const dots = m => m / E.dotValue(m);
  assert.equal(E.dotValue(1968), 100); assert.ok(dots(1968) >= 15 && dots(1968) <= 25);
  assert.equal(E.dotValue(1000), 50, '20 dots of $50');
  assert.equal(E.dotValue(5000), 250);
  assert.equal(E.dotValue(500), 25);
  assert.equal(E.dotValue(320), 25, 'none fits: the count nearest 20 wins (13 dots beats 32)');
  assert.equal(E.dotValue(3100), 100, 'in a ladder gap: 31 dots is nearer 20 than 12');
  assert.equal(E.dotValue(0), 10);
  assert.equal(E.dotValue(240000), 10000, 'past the ladder: the largest step');
  for (const m of [210, 400, 760, 1500, 2400, 5000, 12000, 24000, 51000, 99000]) { const n = dots(m); assert.ok(n >= 15 && n <= 25, m + ' gives ' + n); assert.ok(E.DOT_LADDER.includes(E.dotValue(m))); }
});
await ok('median for the histogram mark', () => {
  assert.equal(GL.median([5, 1, 3]), 3); assert.equal(GL.median([4, 1, 3, 2]), 2.5); assert.equal(GL.median([]), null); assert.equal(GL.median([null, 7]), 7);
});
await ok('break-even: store MER is computed from the dates’ costs (one break-even everywhere), be_new for new customer MER', async () => {
  const F = await import('./_fixtures.mjs');
  const { session } = await import('../session.js');
  const { breakEven } = await import('../metrics.js');
  await F.useFixtures();
  const nl = session().brands.find(b => b.id === F.NL);
  const s = await breakEven(nl, 'store_mer');
  assert.equal(s.rung, 'computed'); assert.ok(s.value > 1 && s.value !== 2, 'computed, not the ladder 2.0');
  assert.equal(s.holdLine, 2.3); assert.equal(s.name, 'Break-even ' + s.value.toFixed(2) + 'x');
  const n = await breakEven(nl, 'new_customer_mer');
  assert.equal(n.value, 1.7); assert.equal(n.rung, 'brand');
  await F.useFixtures({ 'season-war': j => ({ ...j, ladder: null, war: {} }) });
  assert.equal((await breakEven(nl, 'store_mer')).rung, 'computed', 'no ladder: still the computed break-even');
  await F.useFixtures({ client: new Error('down') });
  assert.equal((await breakEven(nl, 'store_mer')).name, 'No break-even set', 'no store read: no break-even, never a made up one');
});
await ok('all brands MER: one read, MER against the KPI, under flagged', async () => {
  const F = await import('./_fixtures.mjs');
  const { allBrandsMer } = await import('../metrics.js');
  await F.useFixtures();
  const r = await allBrandsMer();
  assert.equal(r.state, 'ok'); assert.ok(r.rows.length >= 1);
  const nl = r.rows.find(x => x.id === F.NL);
  assert.equal(+nl.mer.toFixed(2), 3.63); assert.equal(nl.goal, 2.6); assert.equal(nl.status, 'met');
});

done('kit');
