/* node test-shoplines.mjs: Shopify order lines and sales channels per store day (src/shoplines.js, 2026-12-06 audit B-13,
 * B-14, B-17, B-18, and the review of PR 542). Product sales are each line's own revenue (price x quantity less that
 * line's discounts, less its share of the order's refunds), every product, only the orders Store > Sales counts (paid,
 * above $0, not test, not cancelled); channels by sourceName, or the sales channel app's name; a bulk operation is
 * started, polled, then written, and the next one starts in the same step; recent and history take turns, so 120 days
 * of history fill on an hourly tick; a window counts only when wholly read, else the Triple Whale orders fallback. */
import assert from 'node:assert/strict';
import { ensureLines, foldLines, linesStep, linesTick, readLines, linesCovered, nextRange, channelLabel, linesBulkQuery, LINES_HISTORY_DAYS } from './src/shoplines.js';
import { cartOrdersBlock } from './src/hub.js';
import { makeDb } from './test-d1.mjs';

const SHOP = 'test-store.myshopify.com', ACT = 'brand_test';
const NOW = Date.parse('2026-12-06T18:00:00Z'), now = () => NOW;
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS ', name); };
const $ = a => ({ shopMoney: { amount: String(a) } });

/* Bonk's case: a $34.95 hat order with a $9.98 divot tool given free (100% off its line). The old read split the order
   total across the cart, so the divot tool "sold" the hat's money. */
const ORDER = (id, at, o = {}) => ({ id: 'gid://shopify/Order/' + id, createdAt: at, test: false, cancelledAt: null, sourceName: 'web', displayFinancialStatus: 'PAID',
  totalPriceSet: $(o.total ?? 34.95), totalRefundedSet: $(o.refunded ?? 0), currentTotalTaxSet: $(o.tax ?? 0), totalTipReceivedSet: $(0), ...o });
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
  ORDER(105, '2026-12-01T15:00:00Z', { displayFinancialStatus: 'PENDING' }),   // unpaid: not an order Store > Sales counts
  LINE(7, 105, 8, 'Rope Hat', 1, 34.95),
  ORDER(106, '2026-12-01T16:00:00Z', { total: 0 }),                            // a $0 creator sample: out
  LINE(8, 106, 8, 'Rope Hat', 1, 34.95, 34.95),
  ORDER(107, '2026-12-01T17:00:00Z', { total: 80, refunded: 40, sourceName: '6167201', app: { name: 'Amazon Marketplace Connect' } }),
  LINE(9, 107, 9, 'Putter', 1, 80),                                            // half refunded: half its sales stay
].map(x => JSON.stringify(x)).join('\n');

await ok('fold: a line\'s own revenue less discounts and refunds, every product, only the orders Store > Sales counts, store days', () => {
  const days = foldLines(JSONL, { tz: 'America/Chicago', from: '2026-12-01', to: '2026-12-01' });
  const D = days['2026-12-01'];
  assert.ok(D, 'Dec 1 in the store time zone');
  assert.deepEqual(Object.keys(days), ['2026-12-01']);
  assert.equal(D.products['7'].sales, 39.92, 'the divot tool: $0 on the free line + $39.92 sold on Amazon, never the hat\'s money');
  assert.equal(D.products['7'].qty, 5);
  assert.equal(D.products['7'].orders, 2);
  assert.equal(D.products['7'].web_sales, 0, 'online store only: the free one');
  assert.equal(D.products['8'].sales, 34.95, 'the hat once: test, voided, unpaid and $0 sample orders are out');
  assert.equal(D.products['8'].orders, 1);
  assert.equal(D.products['9'].sales, 40, 'a half refunded order keeps half its line sales, so Products ties to Sales');
  assert.equal(D.products['custom:Gift wrap'].sales, 20, 'a line with no product is kept by its title');
  assert.equal(D.product_sales, 134.87);
  assert.equal(D.web_product_sales, 34.95);
  assert.equal(D.line_orders, 4);
  assert.deepEqual(D.channels, { web: { orders: 1, sales: 69.9 }, 'amazon-us': { orders: 1, sales: 39.92 }, pos: { orders: 1, sales: 20 }, 'app:Amazon Marketplace Connect': { orders: 1, sales: 40 } },
    'channels follow Store > Sales exactly: the pending order money is in (like the Sales tile), its count is not (like the Orders tile); a bare app id is filed under its app name');
});

await ok('channel names and the bulk query', () => {
  assert.equal(channelLabel('web'), 'Online store');
  assert.equal(channelLabel('amazon-us'), 'Amazon');
  assert.equal(channelLabel('app:Amazon Marketplace Connect'), 'Amazon', 'an app named Amazon is Amazon');
  assert.equal(channelLabel('tiktok_shop'), 'TikTok Shop');
  assert.equal(channelLabel('pos'), 'Point of sale');
  assert.equal(channelLabel('shop_app'), 'Shop app');
  assert.equal(channelLabel('ebay'), 'eBay');
  assert.equal(channelLabel('app:Faire'), 'Wholesale');
  assert.equal(channelLabel('app:Some Channel'), 'Some Channel', 'an app we do not map keeps its own name');
  assert.equal(channelLabel('1234567'), 'Other sales channels', 'a bare id with no app name');
  const q = linesBulkQuery('2026-12-01', '2026-12-03');
  assert.match(q, /created_at:>='2026-11-30T00:00:00Z' AND created_at:<'2026-12-05T00:00:00Z'/, 'a day wide in UTC on both sides');
  assert.match(q, /app \{ name \}/, 'the sales channel app name is read');
  assert.match(q, /originalTotalSet/); assert.match(q, /discountAllocations/); assert.match(q, /sourceName/); assert.match(q, /totalRefundedSet/);
});

await ok('covered: every day read after it ended, today only needs a row', () => {
  const rows = [{ day: '2026-12-04', read_at: '2026-12-05 09:00:00' }, { day: '2026-12-05', read_at: '2026-12-06 08:30:00' }, { day: '2026-12-06', read_at: '2026-12-06 17:00:00' }];
  assert.equal(linesCovered(rows, '2026-12-04', '2026-12-06', '2026-12-06'), true);
  assert.equal(linesCovered(rows, '2026-12-03', '2026-12-06', '2026-12-06'), false, 'a day never read');
  assert.equal(linesCovered([{ day: '2026-12-05', read_at: '2026-12-05 20:00:00' }], '2026-12-05', '2026-12-05', '2026-12-06'), false, 'read before the day ended');
});

await ok('next range: recent first, then recent and 14-day history chunks take turns, recent only once history is read', () => {
  assert.deepEqual(nextRange({}, '2026-12-06', NOW), { from: '2026-12-04', to: '2026-12-06', kind: 'recent' });
  const stale = '2026-12-06 16:00:00', fresh = '2026-12-06 17:30:00';
  assert.deepEqual(nextRange({ lines_recent_at: stale, lines_last: 'recent' }, '2026-12-06', NOW), { from: '2026-11-20', to: '2026-12-03', kind: 'back' }, 'history right after a recent read, even with recent due');
  assert.deepEqual(nextRange({ lines_recent_at: stale, lines_last: 'back', lines_back: '2026-11-20' }, '2026-12-06', NOW), { from: '2026-12-04', to: '2026-12-06', kind: 'recent' }, 'recent after history');
  assert.deepEqual(nextRange({ lines_recent_at: fresh, lines_last: 'back', lines_back: '2026-11-20' }, '2026-12-06', NOW), { from: '2026-11-06', to: '2026-11-19', kind: 'back' }, 'recent fresh: history');
  assert.equal(nextRange({ lines_recent_at: fresh, lines_back: '2026-08-08' }, '2026-12-06', NOW), null, 'all 120 days read, recent fresh');
  assert.equal(nextRange({ lines_recent_at: stale, lines_last: 'recent', lines_back: '2026-08-08' }, '2026-12-06', NOW).kind, 'recent', 'history done: recent whenever due');
});

/* A fake Shopify: shop info, the bulk start, the poll, and the file. Each start is remembered, so a poll finishes the
   operation that was started (status COMPLETED unless told otherwise). */
function fakeShop({ status = 'COMPLETED', text = JSONL } = {}) {
  const calls = [], starts = [];
  const F = async (url, init) => {
    if (url === 'https://files.example/lines.jsonl') return new Response(text);
    const { query, variables } = JSON.parse(init.body); calls.push(query);
    const reply = data => new Response(JSON.stringify({ data, extensions: { cost: { throttleStatus: { currentlyAvailable: 1800, restoreRate: 100 } } } }));
    if (query.includes('ianaTimezone')) return reply({ shop: { ianaTimezone: 'America/Chicago' } });
    if (query.includes('bulkOperationRunQuery')) { starts.push(variables.q); return reply({ bulkOperationRunQuery: { bulkOperation: { id: 'gid://shopify/BulkOperation/' + starts.length, status: 'CREATED' }, userErrors: [] } }); }
    if (query.includes('BulkOperation')) return reply({ node: { id: variables.id, status, url: status === 'COMPLETED' ? 'https://files.example/lines.jsonl' : null, objectCount: 11 } });
    throw new Error('unexpected query');
  };
  F.calls = calls; F.starts = starts; return F;
}
const COLS = `shop, act_id, lines_op, lines_recent_at, lines_back, lines_last, lines_tries, lines_error`;

await ok('a store: start, poll while running, write the days and start the next read in the same step; read the window back', async () => {
  const { db, DB } = makeDb();
  const env = { DB };
  db.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?,?,?)`).run(SHOP, ACT, 'tok');
  const row = () => db.prepare(`SELECT ${COLS} FROM p_shopify WHERE shop = ?`).get(SHOP);
  let r = await linesTick(env, { tokenFor: async () => 'tok', F: fakeShop(), now });
  assert.equal(r.stores[0].step, 'started');
  assert.equal(JSON.parse(row().lines_op).from, '2026-12-04', 'the last 3 days first');
  assert.equal(await readLines(env, ACT, '2026-12-01', '2026-12-01', '2026-12-06'), null, 'nothing read yet: not covered, never zeros');
  r = await linesStep(env, row(), { token: 'tok', F: fakeShop({ status: 'RUNNING' }), now });
  assert.equal(r.step, 'running');
  /* finish a chosen range that holds Dec 1 */
  db.prepare(`UPDATE p_shopify SET lines_op = ? WHERE shop = ?`).run(JSON.stringify({ id: 'gid://shopify/BulkOperation/9', from: '2026-12-01', to: '2026-12-01', tz: 'America/Chicago', kind: 'range' }), SHOP);
  const F = fakeShop();
  r = await linesStep(env, row(), { token: 'tok', F, now });
  assert.equal(r.step, 'written');
  assert.equal(r.next, 'started', 'the next read starts in the same step');
  assert.equal(F.starts.length, 1);
  assert.ok(row().lines_op, 'a read is running again');
  const all = await readLines(env, ACT, '2026-12-01', '2026-12-01', '2026-12-06');
  assert.deepEqual(all.products.map(p => [p.id, p.sales]), [['9', 40], ['7', 39.92], ['8', 34.95], ['custom:Gift wrap', 20]], 'every product, by its own sales');
  assert.equal(all.products.find(p => p.id === '7').list_price, 9.98);
  assert.equal(all.product_total, 134.87);
  assert.deepEqual(all.channels.map(c => [c.label, c.sales, c.orders]), [['Amazon', 79.92, 2], ['Online store', 69.9, 1], ['Point of sale', 20, 1]], 'both Amazon sources under one Amazon');
  assert.equal(all.channels.find(c => c.label === 'Online store').id, 'web');
  const web = await readLines(env, ACT, '2026-12-01', '2026-12-01', '2026-12-06', { web: true });
  assert.deepEqual(web.products.map(p => [p.id, p.sales, p.qty]), [['8', 34.95, 1], ['7', 0, 1]], 'online store orders only');
  assert.equal(web.product_total, 34.95);
});

await ok('hourly ticks: history reaches 120 days in about a day while the recent read stays under 2 hours old', async () => {
  const { db, DB } = makeDb();
  const env = { DB };
  db.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?,?,?)`).run(SHOP, ACT, 'tok');
  const row = () => db.prepare(`SELECT ${COLS} FROM p_shopify WHERE shop = ?`).get(SHOP);
  const F = fakeShop({ text: '' });
  const kinds = [];
  let t = NOW;
  for (let i = 0; i < 24; i++) {
    t = NOW + i * 3600e3;
    await linesTick(env, { tokenFor: async () => 'tok', F, now: () => t });
    const op = row().lines_op ? JSON.parse(row().lines_op) : null;
    kinds.push(op ? op.kind : 'idle');
    if (i >= 2) {
      const age = (t - Date.parse(row().lines_recent_at.replace(' ', 'T') + 'Z')) / 3600e3;
      assert.ok(age <= 2.01, `tick ${i}: the recent read is ${age.toFixed(2)} hours old`);
    }
  }
  assert.ok(kinds.slice(0, 6).includes('back'), 'history starts within the first hours: ' + kinds.slice(0, 6).join(','));
  /* the last tick is Dec 7 in Chicago, so the 120-day floor moved with it */
  const today = '2026-12-07', floor = new Date(Date.parse(today + 'T00:00:00Z') - LINES_HISTORY_DAYS * 864e5).toISOString().slice(0, 10);
  assert.ok(row().lines_back <= floor, `all ${LINES_HISTORY_DAYS} days read in 24 hourly ticks (back to ${row().lines_back})`);
  assert.equal(await readLines(env, ACT, '2026-09-01', '2026-09-30', '2026-12-07') != null, true, 'an older month reads as covered');
});

await ok('a failed read says why and frees the store', async () => {
  const { db, DB } = makeDb();
  db.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?,?,?)`).run(SHOP, ACT, 'tok');
  await ensureLines({ DB });
  db.prepare(`UPDATE p_shopify SET lines_op = ? WHERE shop = ?`).run(JSON.stringify({ id: 'x', from: '2026-12-01', to: '2026-12-01', tz: 'UTC', kind: 'recent' }), SHOP);
  const row = db.prepare(`SELECT ${COLS} FROM p_shopify WHERE shop = ?`).get(SHOP);
  const r = await linesStep({ DB }, row, { token: 'tok', F: fakeShop({ status: 'FAILED' }), now });
  assert.equal(r.step, 'failed');
  const after = db.prepare(`SELECT lines_op, lines_error FROM p_shopify WHERE shop = ?`).get(SHOP);
  assert.equal(after.lines_op, null);
  assert.match(after.lines_error, /stopped \(FAILED\)/);
});

await ok('a failing history chunk never blocks the recent read, a broken download clears its op, a chunk failing 3 times is skipped', async () => {
  const { db, DB } = makeDb();
  const env = { DB };
  db.prepare(`INSERT INTO p_shopify (shop, act_id, access_token) VALUES (?,?,?)`).run(SHOP, ACT, 'tok');
  await ensureLines(env);
  const row = () => db.prepare(`SELECT ${COLS} FROM p_shopify WHERE shop = ?`).get(SHOP);
  const backOp = JSON.stringify({ id: 'gid://shopify/BulkOperation/5', from: '2026-11-20', to: '2026-12-03', tz: 'America/Chicago', kind: 'back' });
  db.prepare(`UPDATE p_shopify SET lines_recent_at = ?, lines_last = 'recent', lines_op = ? WHERE shop = ?`).run('2026-12-06 16:00:00', backOp, SHOP);
  /* 1: Shopify stops the history read: op cleared, history counted as the turn, so recent starts next */
  let r = await linesStep(env, row(), { token: 'tok', F: fakeShop({ status: 'FAILED' }), now });
  assert.equal(r.step, 'failed');
  assert.deepEqual([row().lines_op, row().lines_last, row().lines_tries], [null, 'back', 1]);
  const F = fakeShop();
  r = await linesStep(env, row(), { token: 'tok', F, now });
  assert.equal(r.op.kind, 'recent', 'the recent read runs next, not the same history chunk again');
  /* 2: a finished op whose file does not download: op cleared, never re-polled */
  db.prepare(`UPDATE p_shopify SET lines_op = ? WHERE shop = ?`).run(backOp, SHOP);
  const broken = fakeShop(); const badF = async (url, init) => (url === 'https://files.example/lines.jsonl' ? new Response('gone', { status: 410 }) : broken(url, init));
  r = await linesStep(env, row(), { token: 'tok', F: badF, now });
  assert.equal(r.step, 'failed');
  assert.match(r.error, /did not download \(410\)/);
  assert.deepEqual([row().lines_op, row().lines_tries], [null, 2]);
  /* 3: the third failure in a row skips the chunk: history moves on, the error names the skipped days */
  db.prepare(`UPDATE p_shopify SET lines_op = ? WHERE shop = ?`).run(backOp, SHOP);
  r = await linesStep(env, row(), { token: 'tok', F: fakeShop({ status: 'FAILED' }), now });
  assert.deepEqual(r.skipped, { from: '2026-11-20', to: '2026-12-03' });
  assert.deepEqual([row().lines_back, row().lines_tries], ['2026-11-20', 0]);
  assert.match(row().lines_error, /Skipped 2026-11-20 to 2026-12-03 after 3 tries/);
  assert.equal(nextRange({ ...row(), lines_last: 'recent', lines_recent_at: '2026-12-06 17:30:00' }, '2026-12-06', NOW).to, '2026-11-19', 'the next chunk is the week before the skipped one');
  /* a recent read that fails also hands the turn over */
  db.prepare(`UPDATE p_shopify SET lines_op = ? WHERE shop = ?`).run(JSON.stringify({ id: 'x', from: '2026-12-04', to: '2026-12-06', tz: 'America/Chicago', kind: 'recent' }), SHOP);
  await linesStep(env, row(), { token: 'tok', F: fakeShop({ status: 'FAILED' }), now });
  assert.equal(row().lines_last, 'recent');
});

await ok('fallback for a window the order lines do not cover: orders per product (Triple Whale), every item, never sales', async () => {
  const { db, DB } = makeDb();
  db.exec(`CREATE TABLE IF NOT EXISTS tw_orders (act_id TEXT, order_id TEXT, date TEXT, total REAL, products_json TEXT)`);
  const ins = db.prepare(`INSERT INTO tw_orders (act_id, order_id, date, total, products_json) VALUES (?,?,?,?,?)`);
  ins.run(ACT, 'o1', '2026-06-02', 44.93, JSON.stringify(['8', '7']));
  ins.run(ACT, 'o2', '2026-06-03', 9.98, JSON.stringify(['7', '7']));
  ins.run(ACT, 'o3', '2026-06-03', 120, JSON.stringify(['1', '2', '3', '9']));
  const ctx = { productTitles: async (a, ids) => Object.fromEntries(ids.map(id => [id, 'P' + id])), productPrices: async (a, ids) => Object.fromEntries(ids.map(id => [id, id === '7' ? 0 : 30])) };
  const b = await cartOrdersBlock({ DB }, ctx, { act_id: ACT }, { from: '2026-06-01', to: '2026-06-30' });
  assert.equal(b.product_basis, 'cart_orders');
  assert.equal(b.product_orders, 3);
  assert.deepEqual(b.products[0], { ...b.products[0], id: '7', orders: 2 }, 'each product once per order, most orders first');
  assert.equal(b.products.find(p => p.id === '8').orders, 1);
  assert.ok(b.products.some(p => p.id === '9'), 'every item in the cart, not the first 3');
  assert.ok(b.products.every(p => p.revenue === null), 'no sales per product: never an order total split across items');
  assert.equal(b.products.find(p => p.id === '7').gift, true, 'a $0 add-on is marked');
  const none = await cartOrdersBlock({ DB }, ctx, { act_id: ACT }, { from: '2025-01-01', to: '2025-01-31' });
  assert.equal(none.product_basis, 'pending');
});

await ok('speed: a database that has the line tables is probed once (one batch), with no create or alter; a missing table still gets them', async () => {
  const { db, DB } = makeDb();
  await ensureLines({ DB });                                  // a fresh database: tables made
  const seen = [];
  const spy = { prepare: sql => { seen.push(sql); return DB.prepare(sql); }, batch: list => { seen.push('BATCH'); return DB.batch(list); } };
  await Promise.all([ensureLines({ DB: spy }), ensureLines({ DB: spy })]);
  assert.equal(seen.filter(x => x === 'BATCH').length, 1, 'two reads at once share one probe');
  assert.ok(!seen.some(x => /CREATE|ALTER/i.test(x)), 'no DDL on a ready database: ' + seen.filter(x => /CREATE|ALTER/i.test(x)).join(' | '));
  db.exec('DROP TABLE p_shop_channel_daily');
  const DB2 = { prepare: DB.prepare, batch: DB.batch };
  await ensureLines({ DB: DB2 });
  assert.ok(db.prepare(`SELECT name FROM sqlite_master WHERE name = 'p_shop_channel_daily'`).get(), 'a missing table is made again');
});

await ok('speed: readLines takes the scope as a promise (the store read starts it before it knows the scope), same answer', async () => {
  const { db, DB } = makeDb();
  const env = { DB };
  await ensureLines(env);
  db.prepare(`INSERT INTO p_shop_lines_day (act_id, day, read_at, line_orders, web_line_orders, product_sales, web_product_sales) VALUES (?,?,?,?,?,?,?)`).run(ACT, '2026-12-01', '2026-12-03 00:00:00', 3, 1, 90, 30);
  db.prepare(`INSERT INTO p_shop_product_daily (act_id, day, product_id, title, qty, orig, sales, orders, web_qty, web_sales, web_orders) VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(ACT, '2026-12-01', '7', 'Wedge', 3, 120, 90, 3, 1, 30, 1);
  db.prepare(`INSERT INTO p_shop_channel_daily (act_id, day, source, orders, sales) VALUES (?,?,?,?,?)`).run(ACT, '2026-12-01', 'web', 1, 30);
  for (const web of [true, false]) {
    const plain = await readLines(env, ACT, '2026-12-01', '2026-12-01', '2026-12-06', { web });
    const later = await readLines(env, ACT, '2026-12-01', '2026-12-01', '2026-12-06', { web: new Promise(r => setTimeout(() => r(web), 5)) });
    assert.ok(plain, 'covered');
    assert.deepEqual(later, plain);
  }
  assert.equal((await readLines(env, ACT, '2026-12-01', '2026-12-01', '2026-12-06', { web: Promise.resolve(true) })).product_total, 30);
});

console.log(`\n${n} passed`);
