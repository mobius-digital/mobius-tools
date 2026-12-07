// node tests/scope.mjs (from profit/v6). Store sales scope: store sales and Store MER are the ONLINE STORE only
// (Shopify orders with source_name 'web'). A read with a web figure is used for every number; a read without one
// says so with the one label, the same in every place.
import assert from 'node:assert/strict';
import { useFixtures, ok, done, NL, NOW } from './_fixtures.mjs';
import * as M from '../metrics.js';
import { windowFor } from '../window.js';
import { session } from '../session.js';
import { CATALOG } from '../defs.js';

const nl = () => session().brands.find(b => b.id === NL);
const W = () => windowFor(nl(), { preset: '7d' }, NOW);
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.011, `${msg}: ${a} vs ${b}`);

/* the store read with a web only figure on the totals, each day and each hour: web = 70% of every channel */
const withWeb = j => {
  const c = structuredClone(j);
  const w = r => { if (r && typeof r.sales === 'number') r.web_sales = Math.round(r.sales * 0.7 * 100) / 100; return r; };
  if (c.totals) w(c.totals);
  (c.rows || []).forEach(w);
  (c.hours || []).forEach(w);
  return c;
};

await ok('one label pair: web only reads "Online store only", no split reads the same words everywhere', () => {
  assert.equal(M.STORE_SCOPE.web.label, 'Online store only');
  assert.equal(M.STORE_SCOPE.web.formula, 'Online store sales, minus tax');
  assert.match(M.STORE_SCOPE.all.label, /online store split not read yet/);
  assert.equal(CATALOG.store_sales.formula, M.STORE_SCOPE.all.formula, 'the catalog says what the read gives today');
  assert.equal(M.scopeOf(null), M.STORE_SCOPE.all);
});

await ok('webSales finds web_sales, sales_web and by_source.web; storeScope needs every row and hour', () => {
  assert.equal(M.webSales({ sales: 10, web_sales: 7 }), 7);
  assert.equal(M.webSales({ sales: 10, sales_web: 6 }), 6);
  assert.equal(M.webSales({ sales: 10, by_source: { web: { sales: 5 }, amazon: { sales: 5 } } }), 5);
  assert.equal(M.webSales({ sales: 10, by_source: [{ source_name: 'web', sales: 4 }] }), 4);
  assert.equal(M.webSales({ sales: 10 }), null);
  assert.equal(M.storeScope({ totals: { sales: 10, web_sales: 7 }, rows: [{ date: 'a', sales: 10, web_sales: 7 }] }).id, 'web');
  assert.equal(M.storeScope({ totals: { sales: 10, web_sales: 7 }, rows: [{ date: 'a', sales: 10 }] }).id, 'all', 'a day without the split keeps the whole window every channel');
  assert.equal(M.storeScope({ totals: { sales: 10, web_sales: 7 }, rows: [], hours: [{ hour: 0, sales: 1 }] }).id, 'all', 'hours without the split');
  const r = M.storeRead({ totals: { sales: 10, web_sales: 7, orders: 4, web_orders: 3 }, rows: [{ date: 'a', sales: 10, web_sales: 7 }] });
  assert.equal(r.totals.sales, 7); assert.equal(r.totals.all_sales, 10); assert.equal(r.totals.orders, 3); close(r.totals.aov, 7 / 3, 'web AOV');
  assert.equal(r.rows[0].sales, 7);
  assert.equal(M.storeRead(r), r, 'a read is scoped once');
});

await ok('the worker\'s full web split (storesource.js withWeb): new customers, CAC, MER and costs are the online store too', () => {
  const t = { sales: 100, web_sales: 60, orders: 10, web_orders: 5, new_orders: 8, web_new_orders: 4, aov: 10, web_aov: 12, cac: 5, web_cac: 10,
    mer: 2.5, web_mer: 1.5, gross_profit: 50, web_gross_profit: 30, cogs: 40, web_cogs: 24 };
  const r = M.storeRead({ totals: t, rows: [{ date: 'a', sales: 100, web_sales: 60, new_orders: 8, web_new_orders: 4, web_est: true }], web_costs: 'scaled' });
  assert.deepEqual([r.totals.sales, r.totals.orders, r.totals.new_orders, r.totals.aov, r.totals.cac, r.totals.mer, r.totals.gross_profit, r.totals.cogs], [60, 5, 4, 12, 10, 1.5, 30, 24]);
  assert.deepEqual([r.totals.all_new_orders, r.totals.all_cac, r.totals.all_mer], [8, 5, 2.5], 'the whole store stays readable as all_<key>');
  assert.equal(r.rows[0].new_orders, 4); assert.equal(r.rows[0].web_est, true, 'the estimate flag rides along');
  assert.equal(r.scope.id, 'web_est', 'a read with an estimated row says so');
  assert.equal(r.scope.label, 'Online store only, today estimated'); assert.equal(r.scope.webOnly, true);
  const closed = M.storeRead({ totals: { sales: 10, web_sales: 7 }, rows: [{ date: 'a', sales: 10, web_sales: 7 }] });
  assert.equal(closed.scope.id, 'web', 'closed days are measured, not estimated');
  /* review round 2: a closed single day (Bonk Nov 30 shape) with hours, even hours an older worker marked, reads
     "Online store only"; today with its live row reads "today estimated" */
  const hours = Array.from({ length: 24 }, (_, i) => ({ hour: i, sales: 580.85, web_sales: 325.2, web_est: true }));
  const nov30 = M.storeRead({ from: '2026-11-30', to: '2026-11-30', totals: { sales: 13940.5, web_sales: 7804.7, orders: 289, web_orders: 129 },
    rows: [{ date: '2026-11-30', sales: 13940.5, web_sales: 7804.7, orders: 289, web_orders: 129 }], hours });
  assert.equal(nov30.scope.id, 'web'); assert.equal(nov30.scope.label, 'Online store only');
  assert.equal(nov30.totals.sales, 7804.7);
  const today = M.storeRead({ from: '2026-12-01', to: '2026-12-01', totals: { sales: 4075.54, web_sales: 2945.31, web_est: true },
    rows: [{ date: '2026-12-01', sales: 4075.54, web_sales: 2945.31, web_est: true }], hours });
  assert.equal(today.scope.id, 'web_est'); assert.equal(today.scope.label, 'Online store only, today estimated');
});

await ok('the sample world reads the online store path (sampleAnswer gives every store figure its online store figure)', async () => {
  const { sampleAnswer } = await import('../data.js');
  const d = M.storeRead(await sampleAnswer('/api/client?act=' + NL + '&from=2026-11-21&to=2026-11-27', 'profit', { now: NOW }));
  assert.equal(d.scope.id, 'web'); assert.equal(d.scope.label, 'Online store only');
  assert.equal(d.totals.sales, d.totals.all_sales, 'the sample brand sells online only: the numbers do not move');
});

await useFixtures();
await ok('no web split in the read (today): every channel, the one label on store sales, orders and Store MER', async () => {
  const [s, o, mer] = await Promise.all([M.storeSales(nl(), W()), M.orders(nl(), W()), M.storeMer(nl(), W())]);
  for (const m of [s, o]) { assert.equal(m.scope, 'all', m.key); assert.equal(m.includes, M.STORE_SCOPE.all.label, m.key); }
  /* Store MER's own label says the top is every store channel until the split is read (coordinator 12-06) */
  assert.equal(mer.scope, 'all'); assert.ok(mer.includes.startsWith(M.MER_ALL_LABEL), mer.includes);
  assert.equal(s.definition.formula, M.STORE_SCOPE.all.formula);
  assert.ok(!/Website only|Total sales minus tax/.test(JSON.stringify([s, o, mer])), 'the old words are gone');
});

await useFixtures({ client: withWeb });
await ok('a read with the web split: store sales, Store MER, by day, by hour and the hero total are the web figure', async () => {
  const all = await (async () => { await useFixtures(); return M.storeSales(nl(), W(), { compare: 'none' }); })();
  await useFixtures({ client: withWeb });
  const s = await M.storeSales(nl(), W(), { compare: 'none' });
  assert.equal(s.scope, 'web'); assert.equal(s.includes, 'Online store only'); assert.equal(s.definition.formula, 'Online store sales, minus tax');
  close(s.value, all.value * 0.7, 'web total');
  s.series.forEach((p, i) => close(p.value, all.series[i].value * 0.7, 'day ' + p.date));
  const [mer, spend] = await Promise.all([M.storeMer(nl(), W(), { compare: 'none' }), M.adSpend(nl(), W(), { compare: 'none' })]);
  assert.equal(mer.scope, 'web'); assert.equal(mer.includes, 'Online store only');
  close(mer.value, s.value / spend.value, 'Store MER = web sales / ad spend');
});

/* one day by the hour (the Home hero): the day read answers for that one date with its hours */
const oneDay = j => withWeb({ ...structuredClone(j), from: '2026-11-27', to: '2026-11-27', rows: [j.rows.find(r => r.date === '2026-11-27')],
  totals: { ...j.rows.find(r => r.date === '2026-11-27') }, hours: Array.from({ length: 24 }, (_, i) => ({ hour: i, sales: 100, spend: 40 })) });
await useFixtures({ client: oneDay });
await ok('the hero day: by hour and the total are the web figure, labelled Online store only', async () => {
  const d = await M.dayHours(nl(), '2026-11-27');
  assert.equal(d.scope, 'web'); assert.equal(M.scopeOf(d).label, 'Online store only');
  d.sales.forEach(v => close(v, 70, 'hour'));
  const row = (await import('../data.js')).read;
  const day = await row('/api/client?act=' + NL + '&from=2026-11-27&to=2026-11-27');
  close(d.total, day.totals.web_sales, 'the hero total is the web day');
  await useFixtures({ client: j => ({ ...oneDay(j), hours: Array.from({ length: 24 }, (_, i) => ({ hour: i, sales: 100, spend: 40 })) }) });
  const e = await M.dayHours(nl(), '2026-11-27');
  assert.equal(e.scope, 'all', 'hours without the split keep the whole day every channel');
  assert.equal(M.scopeOf(e).label, M.STORE_SCOPE.all.label);
});

done('scope');
