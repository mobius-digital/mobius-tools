// node tests/kit.mjs (from profit/v6). The kit's pure state: the address (breakdown, compare, panel), tile layouts
// saved per person and brand, saved table views, the totals check, and the chart scale helpers.
import assert from 'node:assert/strict';
import { ok, done } from './_fixtures.mjs';
import { parseCross, crossToQuery, compareFor, BREAKDOWNS, COMPARES } from '../kit/query.js';
import { normalise, layoutKey, loadLayout, saveLayout, resetLayout, moveTile, nudgeTile, resizeTile, stepSize, addTile, removeTile, addSection, listViews, saveView, deleteView, addsUp, SPAN } from '../kit/layout.js';
import { settingNow } from '../data.js';
import { niceStep, dotUnit, sourceColor } from '../kit/ember.js';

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
await ok('chart scales: round steps, one dot per round value, a color per source', () => {
  assert.equal(niceStep(430), 500); assert.equal(niceStep(180), 200); assert.equal(niceStep(2.2), 2.5);
  assert.equal(dotUnit(1968, 26), 100); assert.equal(dotUnit(250, 26), 10); assert.equal(dotUnit(31000, 24), 2500);
  assert.equal(sourceColor('meta'), 'var(--src-meta)'); assert.equal(sourceColor('klaviyo'), 'var(--src-email)'); assert.equal(sourceColor('pinterest'), 'var(--src-other)');
});

done('kit');
