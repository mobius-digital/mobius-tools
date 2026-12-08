/**
 * SHOPIFY PRODUCT SALES AND SALES CHANNELS PER DAY (2026-12-06, Locus audit group B, Store > Products and Store > Sales).
 *
 * Why: Store > Products used Triple Whale's journeys (add-to-cart events, the first 3 per order, the top 12) and split
 * each order's TOTAL across its first 3 items, so a $9.98 divot tool given away with a hat "sold" $12,679 (Bonk, Nov 29
 * to Dec 5). A product's sales must be its own order lines: price x quantity, less the discounts on that line.
 * The same read gives the real split by sales channel (an order's sourceName), so "Where it sold" stops being a remainder.
 *
 * Tables (shared D1, p_ prefix):
 *   p_shop_product_daily (act_id, day, product_id): title, qty, orig (price x quantity before discounts), sales (orig less
 *     every discount allocated to the line, order level codes included), orders (orders with the product that day), and the
 *     same three over Online Store orders only (web_qty, web_sales, web_orders).
 *   p_shop_channel_daily (act_id, day, source): orders (classifyOrder 'paid'), sales (total sales less tax, refunds out, every
 *     order shopsync orderMoney keeps, pending included): exactly Store > Sales's rules, so the Online store row ties.
 *     source = the order's sourceName, or `app:<sales channel app name>` when the sourceName is an app id we cannot name.
 *   p_shop_lines_day (act_id, day): read_at (when the day was last read whole), line_orders, web_line_orders,
 *     product_sales, web_product_sales. A day with a row and no products is a real zero.
 * Product lines count only shopsync classifyOrder 'paid' orders (the rule Store > Sales counts orders by): test, cancelled, unpaid
 * (pending, voided, expired) and $0 orders (creator samples) are out. Refunds come OFF product sales so Products ties to
 * Sales: each line keeps (1 - refunded / order total) of its sales, the order's refund spread over its lines by their
 * sales (Shopify's per-line refunds would need refundLineItems, a connection under a list, which bulk reads refuse).
 * A line with no product (a custom line, a deleted product) is keyed `custom:<title>`.
 *
 * How it is read: Shopify BULK OPERATIONS (one query, Shopify writes a JSONL file, no page cap and no query cost limit;
 * an orders page with line items would fit about 8 orders under the 1,000 point cap). Each store is one step per hourly
 * tick (account-health, after shopDailyTick): a running operation is polled; a finished one is downloaded, folded by store
 * day and written, and the NEXT one starts in the same step. What starts next ALTERNATES while history is left (review
 * 2026-12-06: with recent due every 50 minutes and an hourly tick, history never ran): the last 3 days after a history
 * chunk, a 14-day chunk of history after a recent read, back to LINES_HISTORY_DAYS (about 18 hours for 120 days); once
 * history is read, only the recent read, when over 50 minutes old. State on p_shopify: lines_op (JSON {id, from, to, tz,
 * kind}), lines_recent_at, lines_back (the oldest day read so far), lines_last (the kind last tried, written or failed),
 * lines_tries (history fails in a row; a chunk is skipped after BACK_TRIES), lines_error. A failed read clears its op. Owner route: POST /api/shopify/lines-sync?act=
 * (starts, or finishes when one is running; &from=&to= for a chosen range).
 *
 * Covered (linesCovered): every day of the window up to yesterday was read after it ended (read_at past 08:00 UTC the next
 * day: after midnight in every US store), and today, when in the window, has a row. Anything less = not covered, and
 * Store > Products says so instead of printing a guess.
 */
import { shopGql, dayIn, orderMoney, classifyOrder, isWebOrder, isAccessDenied } from './shopsync.js';

export const LINES_HISTORY_DAYS = 120;
export const LINES_CHUNK_DAYS = 14;
export const RECENT_DAYS = 3;
export const RECENT_EVERY_MIN = 50;

export const LINES_DDL = [
  `CREATE TABLE IF NOT EXISTS p_shop_product_daily (act_id TEXT NOT NULL, day TEXT NOT NULL, product_id TEXT NOT NULL, title TEXT,
    qty INTEGER, orig REAL, sales REAL, orders INTEGER, web_qty INTEGER, web_sales REAL, web_orders INTEGER, PRIMARY KEY (act_id, day, product_id))`,
  `CREATE TABLE IF NOT EXISTS p_shop_channel_daily (act_id TEXT NOT NULL, day TEXT NOT NULL, source TEXT NOT NULL, orders INTEGER, sales REAL,
    PRIMARY KEY (act_id, day, source))`,
  `CREATE TABLE IF NOT EXISTS p_shop_lines_day (act_id TEXT NOT NULL, day TEXT NOT NULL, read_at TEXT NOT NULL, line_orders INTEGER,
    web_line_orders INTEGER, product_sales REAL, web_product_sales REAL, PRIMARY KEY (act_id, day))`,
];
const SHOPIFY_COLS = ['lines_op TEXT', 'lines_recent_at TEXT', 'lines_back TEXT', 'lines_last TEXT', 'lines_tries INTEGER', 'lines_error TEXT'];
/** A history chunk that fails this many times in a row is skipped (its days stay unread: the page falls back), so one bad
    week never holds the rest of history. */
export const BACK_TRIES = 3;
const READY = new WeakSet();
/* One look (2026-12-07): the three tables and the six p_shopify columns are probed in one batch (one subrequest), and only
   a database missing any of them runs the DDL below (3 creates and 6 alters, one after another, on every fresh isolate
   before: the store read's first page load paid ten round trips for it). */
const LINES_PROBE = [`SELECT ${SHOPIFY_COLS.map(c => c.split(' ')[0]).join(', ')} FROM p_shopify LIMIT 0`,
  `SELECT 1 FROM p_shop_product_daily LIMIT 0`, `SELECT 1 FROM p_shop_channel_daily LIMIT 0`, `SELECT 1 FROM p_shop_lines_day LIMIT 0`];
const PROBING = new WeakMap();
export async function ensureLines(env) {
  if (env && env.DB && READY.has(env.DB)) return;
  if (typeof env.DB.batch === 'function') {
    /* two reads asking at once share the one probe */
    let p = PROBING.get(env.DB);
    if (!p) { p = Promise.resolve().then(() => env.DB.batch(LINES_PROBE.map(s => env.DB.prepare(s)))).then(() => true, () => false); PROBING.set(env.DB, p); p.then(() => PROBING.delete(env.DB)); }
    if (await p) { READY.add(env.DB); return; }
  }
  for (const s of LINES_DDL) await env.DB.prepare(s).run().catch(() => {});
  for (const c of SHOPIFY_COLS) await env.DB.prepare(`ALTER TABLE p_shopify ADD COLUMN ${c}`).run().catch(() => {});
  if (await env.DB.prepare(`SELECT lines_op FROM p_shopify LIMIT 1`).all().then(() => true, () => false)) READY.add(env.DB);
}

const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const r2 = n => Math.round(n * 100) / 100;
const amt = m => num(m?.shopMoney?.amount);
const stampOf = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
export const addDay = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const gidNum = g => (g == null ? null : String(g).split('/').pop());

/** The bulk query for orders created in [from, to] (store days; the filter is a day wide on both sides in UTC, the parse
    keeps only store days inside). Order money fields as shopsync orderMoney reads them, then each line. */
export function linesBulkQuery(from, to) {
  const M = f => `${f} { shopMoney { amount } }`;
  return `{ orders(query: "created_at:>='${addDay(from, -1)}T00:00:00Z' AND created_at:<'${addDay(to, 2)}T00:00:00Z'") { edges { node {
  id createdAt test cancelledAt sourceName app { name } displayFinancialStatus ${M('totalPriceSet')} ${M('totalRefundedSet')} ${M('currentTotalTaxSet')} ${M('totalTipReceivedSet')}
  lineItems { edges { node { id quantity title product { id } ${M('originalTotalSet')} discountAllocations { ${M('allocatedAmountSet')} } } } } } } } }`;
}

/** A sales channel's plain name from Shopify's sourceName (or `app:<app name>`, see channelKey). */
export function channelLabel(source) {
  const raw = String(source || ''), s = raw.toLowerCase();
  if (s === 'web') return 'Online store';
  if (s === 'shop' || s === 'shop_app' || /\bshop app\b/.test(s)) return 'Shop app';
  if (s === 'pos') return 'Point of sale';
  if (s === 'shopify_draft_order') return 'Draft orders';
  if (s === 'iphone' || s === 'android') return 'Shopify mobile app';
  if (/amazon/.test(s)) return 'Amazon';
  if (/tiktok/.test(s)) return 'TikTok Shop';
  if (/whatnot/.test(s)) return 'Whatnot';
  if (/facebook|instagram|meta/.test(s)) return 'Facebook and Instagram shop';
  if (/google|youtube/.test(s)) return 'Google and YouTube';
  if (/wholesale|b2b|faire/.test(s)) return 'Wholesale';
  if (/walmart/.test(s)) return 'Walmart';
  if (/ebay/.test(s)) return 'eBay';
  if (/recharge|subscription/.test(s)) return 'Subscriptions';
  if (/^app:/.test(s)) return raw.slice(4).trim() || 'Other sales channels';
  if (/^\d+$/.test(s) || !s || s === 'unknown') return 'Other sales channels';
  return raw.replace(/[_-]+/g, ' ').replace(/^./, c => c.toUpperCase());
}

/** The channel key an order is filed under: its sourceName, or the sales channel app's own name when the sourceName is a
    bare app id (Amazon, eBay and other marketplace apps send their numeric app id). */
export function channelKey(o) {
  const src = String(o && o.sourceName ? o.sourceName : '');
  const app = o && o.app && o.app.name ? String(o.app.name).trim() : '';
  if ((!src || /^\d+$/.test(src)) && app) return 'app:' + app.slice(0, 60);
  return src || 'unknown';
}

/** Is an order counted? The rule Store > Sales counts orders by (shopsync classifyOrder): paid, above $0, not a test,
    not cancelled. */
const isSale = o => classifyOrder(o) === 'paid';
/** The share of an order's money still kept after its refunds, 0..1. */
const keptShare = o => { const t = amt(o.totalPriceSet), r = amt(o.totalRefundedSet); return t > 0 ? Math.min(1, Math.max(0, 1 - r / t)) : 1; };

/**
 * JSONL text (Shopify bulk output) -> per store day: { products: { pid: {title, qty, orig, sales, orders, web_*} },
 * channels: { source: {orders, sales} }, line_orders, web_line_orders, product_sales, web_product_sales }.
 * Orders first (two passes: a child line may come before its order). Days outside [from, to] are dropped.
 */
export function foldLines(text, { tz = 'UTC', from = '0000-00-00', to = '9999-99-99' } = {}) {
  const orders = new Map(), lines = [];
  for (const raw of String(text || '').split('\n')) {
    if (!raw.trim()) continue;
    let o; try { o = JSON.parse(raw); } catch { continue; }
    if (o.__parentId) { if (/LineItem/.test(String(o.id || '')) || 'quantity' in o) lines.push(o); }
    else if (/Order/.test(String(o.id || ''))) orders.set(o.id, o);
  }
  const days = {};
  const dayOf = d => (days[d] ||= { products: {}, channels: {}, line_orders: 0, web_line_orders: 0, product_sales: 0, web_product_sales: 0, _seen: new Set(), _web: new Set() });
  /* channels use Store > Sales's own rules exactly (review 2026-12-06), so the Online store row ties to the Sales tile:
     money from every order shopsync orderMoney keeps (pending included, like ShopifyQL's sales), the order count from
     classifyOrder 'paid' (the Orders tile) */
  for (const o of orders.values()) {
    const m = orderMoney(o);
    if (!m) continue;
    const day = dayIn(o.createdAt, tz);
    if (day < from || day > to) continue;
    const c = (dayOf(day).channels[channelKey(o)] ||= { orders: 0, sales: 0 });
    if (isSale(o)) c.orders++;
    c.sales = r2(c.sales + (m.total_sales - m.taxes));
  }
  for (const li of lines) {
    const o = orders.get(li.__parentId);
    if (!o || !isSale(o)) continue;
    const day = dayIn(o.createdAt, tz);
    if (day < from || day > to) continue;
    const D = dayOf(day), web = isWebOrder(o);
    const pid = li.product && li.product.id ? gidNum(li.product.id) : 'custom:' + String(li.title || 'Unnamed').slice(0, 80);
    const orig = amt(li.originalTotalSet), disc = (li.discountAllocations || []).reduce((t, a) => t + amt(a.allocatedAmountSet), 0);
    const sales = r2((orig - disc) * keptShare(o)), qty = Math.round(num(li.quantity));
    const p = (D.products[pid] ||= { title: li.title || pid, qty: 0, orig: 0, sales: 0, orders: 0, web_qty: 0, web_sales: 0, web_orders: 0, _o: new Set(), _w: new Set() });
    p.qty += qty; p.orig = r2(p.orig + orig); p.sales = r2(p.sales + sales);
    if (!p._o.has(o.id)) { p._o.add(o.id); p.orders++; }
    D.product_sales = r2(D.product_sales + sales);
    if (!D._seen.has(o.id)) { D._seen.add(o.id); D.line_orders++; }
    if (web) {
      p.web_qty += qty; p.web_sales = r2(p.web_sales + sales);
      if (!p._w.has(o.id)) { p._w.add(o.id); p.web_orders++; }
      D.web_product_sales = r2(D.web_product_sales + sales);
      if (!D._web.has(o.id)) { D._web.add(o.id); D.web_line_orders++; }
    }
  }
  for (const D of Object.values(days)) { delete D._seen; delete D._web; for (const p of Object.values(D.products)) { delete p._o; delete p._w; } }
  return days;
}

/** Write every day of [from, to] (a day with no orders is a real zero): old rows out, new rows in, read_at stamped. */
export async function writeLineDays(env, act, from, to, days, stamp) {
  const stmts = [];
  for (let d = from; d <= to; d = addDay(d, 1)) {
    const D = days[d] || { products: {}, channels: {}, line_orders: 0, web_line_orders: 0, product_sales: 0, web_product_sales: 0 };
    stmts.push(env.DB.prepare(`DELETE FROM p_shop_product_daily WHERE act_id = ?1 AND day = ?2`).bind(act, d));
    stmts.push(env.DB.prepare(`DELETE FROM p_shop_channel_daily WHERE act_id = ?1 AND day = ?2`).bind(act, d));
    for (const [pid, p] of Object.entries(D.products)) stmts.push(env.DB.prepare(
      `INSERT INTO p_shop_product_daily (act_id, day, product_id, title, qty, orig, sales, orders, web_qty, web_sales, web_orders) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)`,
    ).bind(act, d, pid, p.title, p.qty, p.orig, p.sales, p.orders, p.web_qty, p.web_sales, p.web_orders));
    for (const [src, c] of Object.entries(D.channels)) stmts.push(env.DB.prepare(
      `INSERT INTO p_shop_channel_daily (act_id, day, source, orders, sales) VALUES (?1,?2,?3,?4,?5)`).bind(act, d, src, c.orders, c.sales));
    stmts.push(env.DB.prepare(
      `INSERT INTO p_shop_lines_day (act_id, day, read_at, line_orders, web_line_orders, product_sales, web_product_sales) VALUES (?1,?2,?3,?4,?5,?6,?7)
       ON CONFLICT(act_id, day) DO UPDATE SET read_at = excluded.read_at, line_orders = excluded.line_orders, web_line_orders = excluded.web_line_orders,
         product_sales = excluded.product_sales, web_product_sales = excluded.web_product_sales`,
    ).bind(act, d, stamp, D.line_orders, D.web_line_orders, D.product_sales, D.web_product_sales));
  }
  for (let i = 0; i < stmts.length; i += 100) await env.DB.batch(stmts.slice(i, i + 100));
  return Object.keys(days).length;
}

const OP_Q = `query($id: ID!) { node(id: $id) { ... on BulkOperation { id status errorCode url partialDataUrl objectCount } } }`;
const RUN_Q = `mutation($q: String!) { bulkOperationRunQuery(query: $q) { bulkOperation { id status } userErrors { field message } } }`;

/** Start a bulk read of [from, to]. -> op { id, from, to, tz, kind } */
export async function startLinesOp(gql, { from, to, tz, kind }) {
  const d = await gql(RUN_Q, { q: linesBulkQuery(from, to) });
  const r = d?.bulkOperationRunQuery;
  const errs = (r?.userErrors || []).map(e => e.message).filter(Boolean);
  if (errs.length || !r?.bulkOperation?.id) throw new Error('Shopify did not start the product read: ' + (errs.join('; ') || 'no operation'));
  return { id: r.bulkOperation.id, from, to, tz, kind };
}

/** What to read next for a store with no operation running. -> { from, to, kind } | null when all is read and fresh.
    Recent first on a new store; then, while history is left, recent and history take turns (lines_last); after that,
    recent whenever it is over RECENT_EVERY_MIN old. */
export function nextRange(row, today, nowMs) {
  const recent = { from: addDay(today, -(RECENT_DAYS - 1)), to: today, kind: 'recent' };
  if (!row.lines_recent_at) return recent;
  const recentOld = String(row.lines_recent_at) < stampOf(nowMs - RECENT_EVERY_MIN * 60000);
  const floor = addDay(today, -LINES_HISTORY_DAYS);
  const end = row.lines_back ? addDay(row.lines_back, -1) : addDay(today, -RECENT_DAYS);
  const back = end < floor ? null : { from: addDay(end, -(LINES_CHUNK_DAYS - 1)) < floor ? floor : addDay(end, -(LINES_CHUNK_DAYS - 1)), to: end, kind: 'back' };
  if (recentOld && (!back || row.lines_last !== 'recent')) return recent;
  if (back) return back;
  return recentOld ? recent : null;
}

/**
 * One step for one store. row = { shop, act_id, lines_op, lines_recent_at, lines_back }. opts: token, F, now, range
 * ({from, to}: start this range instead of the next one). -> { shop, act_id, step: 'started'|'running'|'written'|'failed'|'idle', ... }
 */
export async function linesStep(env, row, opts = {}) {
  const { token, F = fetch, now = Date.now, wait } = opts;
  if (!token) throw new Error('the store has to open the Mobius Digital app in Shopify once to reconnect');
  await ensureLines(env);
  const gql = shopGql(F, row.shop, token, wait ? { wait } : {});
  const stamp = stampOf(now());
  const save = (sets, binds) => env.DB.prepare(`UPDATE p_shopify SET ${sets} WHERE shop = ?1`).bind(row.shop, ...binds).run().catch(() => {});
  let op = null; try { op = row.lines_op ? JSON.parse(row.lines_op) : null; } catch { op = null; }
  if (op && op.id) {
    const n = (await gql(OP_Q, { id: op.id }))?.node;
    const st = String(n?.status || '').toUpperCase();
    if (st === 'CREATED' || st === 'RUNNING' || st === 'CANCELING') return { shop: row.shop, act_id: row.act_id, step: 'running', op };
    if (st !== 'COMPLETED') return failOp(env, row, op, `Shopify's product read stopped (${st || 'gone'}${n?.errorCode ? ', ' + n.errorCode : ''})`);
    let days;
    try {
      let text = '';
      if (n.url) {
        const res = await F(n.url);
        if (!res.ok) throw new Error('the product read file did not download (' + res.status + ')');
        text = await res.text();
      }
      days = foldLines(text, { tz: op.tz, from: op.from, to: op.to });
      await writeLineDays(env, row.act_id, op.from, op.to, days, stamp);
    } catch (e) { return failOp(env, row, op, String(e && e.message || e).slice(0, 300)); }
    const next = { ...row, lines_op: null };
    if (op.kind === 'recent') { await save(`lines_op = NULL, lines_error = NULL, lines_recent_at = ?2, lines_last = 'recent'`, [stamp]); next.lines_recent_at = stamp; next.lines_last = 'recent'; }
    else if (op.kind === 'back') { const b = row.lines_back && row.lines_back < op.from ? row.lines_back : op.from; await save(`lines_op = NULL, lines_error = NULL, lines_back = ?2, lines_last = 'back', lines_tries = 0`, [b]); next.lines_back = b; next.lines_last = 'back'; next.lines_tries = 0; }
    else await save(`lines_op = NULL, lines_error = NULL`, []);
    const written = { shop: row.shop, act_id: row.act_id, step: 'written', from: op.from, to: op.to, days: Object.keys(days).length, objects: n.objectCount ?? null };
    /* the next read starts now, so a store moves one read every tick (finish + start), never one every other tick */
    if (opts.chain === false) return written;
    const then = await linesStep(env, next, { ...opts, range: null, chain: false }).catch(e => ({ step: 'failed', error: e.message }));
    return { ...written, next: then.step, ...(then.op ? { next_op: { from: then.op.from, to: then.op.to, kind: then.op.kind } } : {}) };
  }
  const info = await gql(`{ shop { ianaTimezone } }`);
  const tz = info?.shop?.ianaTimezone || 'UTC';
  const today = dayIn(new Date(now()).toISOString(), tz);
  const want = opts.range && opts.range.from && opts.range.to ? { from: opts.range.from, to: opts.range.to > today ? today : opts.range.to, kind: 'range' } : nextRange(row, today, now());
  if (!want) return { shop: row.shop, act_id: row.act_id, step: 'idle' };
  try {
    const started = await startLinesOp(gql, { ...want, tz });
    await save(`lines_op = ?2`, [JSON.stringify(started)]);
    return { shop: row.shop, act_id: row.act_id, step: 'started', op: started };
  } catch (e) {
    const msg = isAccessDenied(e) ? 'Needs read_orders and read_products to read product sales' : String(e.message).slice(0, 300);
    return failOp(env, row, want, msg);
  }
}

/**
 * A read that did not finish (Shopify stopped it, the file did not download, the write or the start failed): the op is
 * cleared (never re-polled), its kind counts as the last turn so the OTHER kind runs next (a failing history chunk never
 * blocks the recent read), and a history chunk that failed BACK_TRIES times in a row is skipped (lines_back moves past
 * it; its days stay unread and the page falls back for them). -> { step: 'failed', error, skipped? }
 */
export async function failOp(env, row, op, msg) {
  const kind = op && op.kind;
  const tries = kind === 'back' ? (Number(row.lines_tries) || 0) + 1 : Number(row.lines_tries) || 0;
  const skip = kind === 'back' && tries >= BACK_TRIES && op.from;
  const error = skip ? `${msg}. Skipped ${op.from} to ${op.to} after ${tries} tries` : msg;
  const sets = ['lines_op = NULL', 'lines_error = ?2', 'lines_tries = ?3'], binds = [error, skip ? 0 : tries];
  if (kind === 'recent' || kind === 'back') { sets.push('lines_last = ?4'); binds.push(kind); }
  if (skip) { sets.push(`lines_back = ?${binds.length + 2}`); binds.push(row.lines_back && row.lines_back < op.from ? row.lines_back : op.from); }
  await env.DB.prepare(`UPDATE p_shopify SET ${sets.join(', ')} WHERE shop = ?1`).bind(row.shop, ...binds).run().catch(() => {});
  return { shop: row.shop, act_id: row.act_id, step: 'failed', error, ...(skip ? { skipped: { from: op.from, to: op.to } } : {}), ...(op && op.id ? { op } : {}) };
}

/** The hourly pass (account-health tick, after shopDailyTick): one step per connected store while the budget lasts. */
export async function linesTick(env, { tokenFor, F = fetch, canAfford = () => true, limit = 12, now = Date.now } = {}) {
  await ensureLines(env);
  const { results } = await env.DB.prepare(
    `SELECT shop, act_id, lines_op, lines_recent_at, lines_back, lines_last, lines_tries FROM p_shopify
     WHERE act_id IS NOT NULL AND uninstalled_at IS NULL AND access_token <> '' ORDER BY COALESCE(lines_recent_at, '') ASC LIMIT ?1`,
  ).bind(limit).all().catch(() => ({ results: [] }));
  const out = [];
  for (const row of results || []) {
    if (!canAfford(5)) { out.push({ shop: row.shop, deferred: 'out of subrequest budget' }); break; }
    try {
      const token = await tokenFor(row.shop);
      if (!token) { out.push({ shop: row.shop, error: 'not connected' }); continue; }
      const r = await linesStep(env, row, { token, F, now });
      out.push({ shop: r.shop, step: r.step, ...(r.from ? { from: r.from, to: r.to } : {}), ...(r.error ? { error: r.error } : {}) });
    } catch (e) {
      await env.DB.prepare(`UPDATE p_shopify SET lines_error = ?2 WHERE shop = ?1`).bind(row.shop, String(e.message).slice(0, 300)).run().catch(() => {});
      out.push({ shop: row.shop, error: e.message });
    }
  }
  return out.length ? { stores: out } : { skipped: 'no connected store' };
}

/** Is [from, to] wholly read? today = the store's today. A day before today counts when read after 08:00 UTC the next day. */
export function linesCovered(rows, from, to, today) {
  const by = new Map((rows || []).map(r => [r.day, r]));
  for (let d = from; d <= to; d = addDay(d, 1)) {
    const r = by.get(d);
    if (!r) return false;
    if (d < today && String(r.read_at) < addDay(d, 1) + ' 08:00:00') return false;
  }
  return true;
}

/**
 * Product sales and channel sales for a window, or null when it is not wholly read.
 * web: true = Online Store orders only (when store sales are the online store's). -> { products, channels, product_total, line_orders }
 */
export async function readLines(env, act, from, to, today, { web = false } = {}) {
  /* web may be a promise (the store read starts this before it knows the scope): it is awaited only once the days
     are covered, below. */
  await ensureLines(env);
  const { results: days } = await env.DB.prepare(`SELECT day, read_at, line_orders, web_line_orders, product_sales, web_product_sales FROM p_shop_lines_day WHERE act_id = ?1 AND day BETWEEN ?2 AND ?3`)
    .bind(act, from, to).all().catch(() => ({ results: [] }));
  if (!linesCovered(days, from, to > today ? today : to, today)) return null;
  const q = (await web) ? 'web_' : '';
  const [{ results: prods }, { results: chans }] = await Promise.all([env.DB.prepare(
    `SELECT product_id id, MAX(title) title, SUM(${q}qty) qty, SUM(orig) orig, SUM(qty) all_qty, SUM(${q}sales) sales, SUM(${q}orders) orders
       FROM p_shop_product_daily WHERE act_id = ?1 AND day BETWEEN ?2 AND ?3 GROUP BY product_id`).bind(act, from, to).all().catch(() => ({ results: [] })),
  env.DB.prepare(
    `SELECT source, SUM(orders) orders, SUM(sales) sales FROM p_shop_channel_daily WHERE act_id = ?1 AND day BETWEEN ?2 AND ?3 GROUP BY source`).bind(act, from, to).all().catch(() => ({ results: [] }))]);
  const products = (prods || []).filter(p => num(p.qty) > 0 || num(p.sales) > 0)
    .map(p => ({ id: String(p.id), title: p.title || String(p.id), qty: num(p.qty), sales: r2(num(p.sales)), orders: num(p.orders),
      list_price: num(p.all_qty) > 0 ? r2(num(p.orig) / num(p.all_qty)) : null }))
    .sort((a, b) => b.sales - a.sales);
  const byLabel = {};
  for (const c of chans || []) {
    const label = channelLabel(c.source), k = label;
    const x = (byLabel[k] ||= { id: String(c.source).toLowerCase() === 'web' ? 'web' : label.toLowerCase().replace(/[^a-z]+/g, '_'), label, orders: 0, sales: 0, sources: [] });
    x.orders += num(c.orders); x.sales = r2(x.sales + num(c.sales)); x.sources.push(String(c.source));
  }
  const channels = Object.values(byLabel).filter(c => c.orders > 0 || c.sales !== 0).sort((a, b) => b.sales - a.sales);
  const sum = k => (days || []).reduce((t, d) => t + num(d[k]), 0);
  return { products, channels, product_total: r2(sum(q + 'product_sales')), line_orders: sum(q + 'line_orders'), channel_total: r2(channels.reduce((t, c) => t + c.sales, 0)) };
}
