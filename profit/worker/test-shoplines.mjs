/* node test-shoplines.mjs: Shopify order lines and sales channels per store day (src/shoplines.js, 2026-12-06 audit B-13,
 * B-14, B-17, B-18). Product sales are each line's own revenue (price x quantity less that line's discounts), every
 * product, test / cancelled / voided orders out; channels by sourceName; a bulk operation is started, polled, then
 * written; a window counts only when wholly read. */
import assert from 'node:assert/strict';
import { ensureLines, foldLines, linesStep, linesTick, readLines, linesCovered, nextRange, channelLabel, linesBulkQuery } from './src/shoplines.js';
import { makeDb } from './test-d1.mjs';

const SHOP = 'test-store.myshopify.com', ACT = 'brand_test';
const NOW = Date.parse('2026-12-06T18:00:00Z'), now = () => NOW;
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const $ = a => ({ shopMoney: { amount: String(a) } });

/* Bonk's case: a $34.95 hat order with a $9.98 divot tool given free (100% off its line). The old read split the order
   total across the cart, so the divot tool "sold" the hat's money. */
const ORDER = (id, at, o = {}) => ({ id: 'gid://shopify/Order/' + id, createdAt: at, test: false, cancelledAt: null, sourceName: 'web', displayFinancialStatus: 'PAID',
  totalPriceSet: $(o.total ?? 34.95), totalRefundedSet: $(0), currentTotalTaxSet: $(o.tax ?? 0), totalTipReceivedSet: $(0), ...o });
const LINE = (id, parent, pid, title, qty, orig, disc = 0) => ({ id: 'gid://shopify/LineItem/' + id, __parentId: 'gid://shopify/Order/' + parent, quantity: qty, title,
  product: pid ? { id: 'gid://shopify/Product/' + pid } : null, originalTotalSet: $(orig), discountAllocations: disc ? [{ allocatedAmountSet: $(disc) }] : [] });
const JSONL = [
  LINE(1, 100, 7, 'Divot Tool', 1, 9.98, 9.98),          // a child line before its order: the fold reads orders first
  ORDER(100, '2026-12-01T18:00:00Z'),
  LINE(2, 100, 8, 'Rope Hat', 1, 34.95),
  ORDER(101, '2026-12-01T19:00:00Z', { total: 39.92, sourceName: 'amazon-us' }),
  LINE(3, 101, 7, 'Divot Tool', 4, 39.92),
  ORDER(102, '2026-12-01T20:00:00Z', { test: true }),    // test order: out
  LINE(4, 102, 8, 'Rope Hat', 9, 314.55),
  ORDER(103, '2026-12-01T21:00:00Z', { displayFinancialStatus: 'VOIDED' }),
  LINE(5, 103, 8, 'Rope Hat', 1, 34.95),
  ORDER(104, '2026-12-02T03:00:00Z', { total: 20, sourceName: 'pos' }),   // Dec 1, 9pm in Chicago
  LINE(6, 104, null, 'Gift wrap', 2, 20),
].map(x => JSON.stringify(x)).join('\n');

await ok('fold: a line\'s own revenue less its discounts, every product, test and voided orders out, store days', () => {
  const days = foldLines(JSONL, { tz: 'America/Chicago', from: '2026-12-01', to: '2026-12-01' });
  const D = days['2026-12-01'];
  assert.ok(D, 'Dec 1 in the store time zone');
  assert.deepEqual(Object.keys(days), ['2026-12-01']);
  assert.equal(D.products['7'].sales, 39.92, 'the divot tool: $0 on the free line + $39.92 sold on Amazon, never the hat\'s money');
  assert.equal(D.products['7'].qty, 5);
  assert.equal(D.products['7'].orders, 2);
  assert.equal(D.products['7'].web_sales, 0, 'online store only: the free one');
  assert.equal(D.products['8'].sales, 34.95, 'the hat once: the test and voided orders are out');
  assert.equal(D.products['custom:Gift wrap'].sales, 20, 'a line with no product is kept by its title');
  assert.equal(D.product_sales, 94.87);
  assert.equal(D.web_product_sales, 34.95);
  assert.equal(D.line_orders, 3);
  assert.deepEqual(D.channels, { web: { orders: 1, sales: 34.95 }, 'amazon-us': { orders: 1, sales: 39.92 }, pos: { orders: 1, sales: 20 } });
});

await ok('channel names and the bulk query', () => {
  assert.equal(channelLabel('web'), 'Online store');
  assert.equal(channelLabel('amazon-us'), 'Amazon');
  assert.equal(channelLabel('tiktok_shop'), 'TikTok Shop');
  assert.equal(channelLabel('pos'), 'Point of sale');
  assert.equal(channelLabel('1234567'), 'Other sales channels');
  const q = linesBulkQuery('2026-12-01', '2026-12-03');
  assert.match(q, /created_at:>='2026-11-30T00:00:00Z' AND created_at:<'2026-12-05T00:00:00Z'/, 'a day wide in UTC on both sides');
  assert.match(q, /originalTotalSet/); assert.match(q, /discountAllocations/); assert.match(q, /sourceName/);
});

await ok('covered: every day read after it ended, today only needs a row', () => {
  const rows = [{ day: '2026-12-04', read_at: '2026-12-05 09:00:00' }, { day: '2026-12-05', read_at: '2026-12-06 08:30:00' }, { day: '2026-12-06', read_at: '2026-12-06 17:00:00' }];
  assert.equal(linesCovered(rows, '2026-12-04', '2026-12-06', '2026-12-06'), true);
  assert.equal(linesCovered(rows, '2026-12-03', '2026-12-06', '2026-12-06'), false, 'a day never read');
  assert.equal(linesCovered([{ day: '2026-12-05', read_at: '2026-12-05 20:00:00' }], '2026-12-05', '2026-12-05', '2026-12-06'), false, 'read before the day ended');
});

await ok('next range: the last 3 days when stale, else 7-day chunks back to 120 days, then nothing', () => {
  assert.deepEqual(nextRange({}, '2026-12-06', NOW), { from: '2026-12-04', to: '2026-12-06', kind: 'recent' });
  const fresh = '2026-12-06 17:30:00';
  assert.deepEqual(nextRange({ lines_recent_at: fresh }, '2026-12-06', NOW), { from: '2026-11-27', to: '2026-12-03', kind: 'back' });
  assert.deepEqual(nextRange({ lines_recent_at: fresh, lines_back: '2026-11-27' }, '2026-12-06', NOW), { from: '2026-11-20', to: '2026-11-26', kind: 'back' });
  assert.equal(nextRange({ lines_recent_at: fresh, lines_back: '2026-08-08' }, '2026-12-06', NOW), null, 'all 120 days read');
});

/* A fake Shopify: shop info, the bulk start, the poll, and the file. */
function fakeShop({ status = 'COMPLETED', text = JSONL } = {}) {
  const calls = [];
  const F = async (url, init) => {
    if (url === 'https://files.example/lines.jsonl') return new Response(text);
    const { query, variables } = JSON.parse(init.body); calls.push(query);
    const reply = data => new Response(JSON.stringify({ data, extensions: { cost: { throttleStatus: { currentlyAvailable: 1800, restoreRate: 100 } } } }));
    if (query.includes('ianaTimezone')) return reply({ shop: { ianaTimezone: 'America/Chicago' } });
    if (query.includes('bulkOperationRunQuery')) return reply({ bulkOperationRunQuery: { bulkOperation: { id: 'gid://shopify/BulkOperation/9', status: 'CREATED' }, userErrors: [] } });
    if (query.includes('BulkOperation')) return reply({ node: { id: variables.id, status, url: status === 'COMPLETED' ? 'https://files.example/lines.jsonl' : null, objectCount: 11 } });
    throw new Error('unexpected query');
  };
  F.calls = calls; return F;
}

await ok('a store: start, poll while running, then write the days; read the window back', async () => {
  const { db, DB } = makeDb();
  const env = { DB };
  db.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?,?,?)`).run(SHOP, ACT, 'tok');
  const row = () => db.prepare(`SELECT shop, act_id, lines_op, lines_recent_at, lines_back, lines_error FROM p_shopify WHERE shop = ?`).get(SHOP);
  let r = await linesTick(env, { tokenFor: async () => 'tok', F: fakeShop(), now });
  assert.equal(r.stores[0].step, 'started');
  assert.equal(JSON.parse(row().lines_op).from, '2026-12-04', 'the last 3 days first');
  assert.equal(await readLines(env, ACT, '2026-12-01', '2026-12-01', '2026-12-06'), null, 'nothing read yet: not covered, never zeros');
  r = await linesStep(env, row(), { token: 'tok', F: fakeShop({ status: 'RUNNING' }), now });
  assert.equal(r.step, 'running');
  /* finish a chosen range that holds Dec 1 */
  db.prepare(`UPDATE p_shopify SET lines_op = ? WHERE shop = ?`).run(JSON.stringify({ id: 'gid://shopify/BulkOperation/9', from: '2026-12-01', to: '2026-12-01', tz: 'America/Chicago', kind: 'range' }), SHOP);
  r = await linesStep(env, row(), { token: 'tok', F: fakeShop(), now });
  assert.equal(r.step, 'written');
  assert.equal(row().lines_op, null);
  const all = await readLines(env, ACT, '2026-12-01', '2026-12-01', '2026-12-06');
  assert.deepEqual(all.products.map(p => [p.id, p.sales]), [['7', 39.92], ['8', 34.95], ['custom:Gift wrap', 20]], 'every product, by its own sales');
  assert.equal(all.products.find(p => p.id === '7').list_price, 9.98);
  assert.equal(all.product_total, 94.87);
  assert.deepEqual(all.channels.map(c => [c.label, c.sales]), [['Amazon', 39.92], ['Online store', 34.95], ['Point of sale', 20]]);
  assert.equal(all.channels.find(c => c.label === 'Online store').id, 'web');
  const web = await readLines(env, ACT, '2026-12-01', '2026-12-01', '2026-12-06', { web: true });
  assert.deepEqual(web.products.map(p => [p.id, p.sales, p.qty]), [['8', 34.95, 1], ['7', 0, 1]], 'online store orders only');
  assert.equal(web.product_total, 34.95);
});

await ok('a failed read says why and frees the store', async () => {
  const { db, DB } = makeDb();
  db.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?,?,?)`).run(SHOP, ACT, 'tok');
  await ensureLines({ DB });
  db.prepare(`UPDATE p_shopify SET lines_op = ? WHERE shop = ?`).run(JSON.stringify({ id: 'x', from: '2026-12-01', to: '2026-12-01', tz: 'UTC', kind: 'recent' }), SHOP);
  const row = db.prepare(`SELECT shop, act_id, lines_op, lines_recent_at, lines_back FROM p_shopify WHERE shop = ?`).get(SHOP);
  const r = await linesStep({ DB }, row, { token: 'tok', F: fakeShop({ status: 'FAILED' }), now });
  assert.equal(r.step, 'failed');
  const after = db.prepare(`SELECT lines_op, lines_error FROM p_shopify WHERE shop = ?`).get(SHOP);
  assert.equal(after.lines_op, null);
  assert.match(after.lines_error, /stopped \(FAILED\)/);
});

console.log(`\n${n} passed`);
