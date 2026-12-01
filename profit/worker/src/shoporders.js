/**
 * SHOPIFY ORDER WEBHOOKS + CUSTOMER COMPLIANCE (2026-12-01).
 *
 * orders/create, orders/updated, orders/cancelled and refunds/create (profit/shopify.app.toml) land here after the
 * signature check in worker.js. Each order is kept as ONE small row in p_shop_orders: money, dates, status, the sales
 * channel, the numeric Shopify customer id and where the visit came from (landing page path, referring site, UTM
 * fields and ad click ids read out of the landing page address). NEVER stored: names, emails, phones, addresses,
 * line items, notes, the raw payload, or the landing page's own query string (a Klaviyo `_kx` or similar can identify
 * a person; only the whitelisted keys in AD_KEYS are kept).
 *
 * Refunds sit in p_shop_order_refunds (one row per refund id, money only) and p_shop_orders.refunded is their sum, so
 * a refund delivered twice, or delivered both on its own and inside orders/updated, counts once.
 *
 * Each webhook marks the store's order day for a re-read (p_shopify.orders_dirty_day, the earliest day touched): the
 * hourly sync (shopsync.js shopDailyTick) reads that store first and reaches back to that day, then clears the mark.
 *
 * Compliance:
 *   customers/redact      deletes the customer's rows (customer_id match, or order id in orders_to_redact), their
 *                         refunds, and any saved data-request export for that customer.
 *   customers/data_request builds the export of every row held for the customer and saves it in p_shop_data_requests
 *                         (status 'ready'); the team reads it at GET /api/shopify/data-requests and sends it to the
 *                         store owner, then marks it sent.
 *   shop/redact           (worker.js redactShop) calls redactShopOrders: all three tables, that shop.
 */

export const SHOP_ORDERS_DDL = [
  `CREATE TABLE IF NOT EXISTS p_shop_orders (
    shop TEXT NOT NULL, order_id TEXT NOT NULL, act_id TEXT,
    created_at TEXT, processed_at TEXT, updated_at TEXT, updated_ms INTEGER, cancelled_at TEXT,
    source_name TEXT, currency TEXT, total REAL, subtotal REAL, discounts REAL, shipping REAL, taxes REAL,
    refunded REAL NOT NULL DEFAULT 0, financial_status TEXT, test INTEGER NOT NULL DEFAULT 0, customer_id TEXT,
    landing_path TEXT, referring_site TEXT, utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT,
    utm_term TEXT, tw_adid TEXT, fbclid TEXT, gclid TEXT, ttclid TEXT,
    received_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (shop, order_id))`,
  `CREATE INDEX IF NOT EXISTS p_shop_orders_customer_idx ON p_shop_orders (shop, customer_id)`,
  `CREATE INDEX IF NOT EXISTS p_shop_orders_act_idx ON p_shop_orders (act_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS p_shop_order_refunds (
    shop TEXT NOT NULL, refund_id TEXT NOT NULL, order_id TEXT NOT NULL, created_at TEXT, amount REAL NOT NULL DEFAULT 0,
    PRIMARY KEY (shop, refund_id))`,
  `CREATE INDEX IF NOT EXISTS p_shop_order_refunds_order_idx ON p_shop_order_refunds (shop, order_id)`,
  `CREATE TABLE IF NOT EXISTS p_shop_data_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT, shop TEXT NOT NULL, customer_id TEXT, request_id TEXT,
    requested_at TEXT NOT NULL DEFAULT (datetime('now')), export_json TEXT, status TEXT NOT NULL DEFAULT 'ready',
    sent_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS p_shop_data_requests_shop_idx ON p_shop_data_requests (shop, status)`,
];

const READY = new WeakSet();
export async function ensureShopOrders(env) {
  if (env?.DB && READY.has(env.DB)) return;
  for (const s of SHOP_ORDERS_DDL) await env.DB.prepare(s).run().catch(() => {});
  for (const c of ['orders_dirty_day TEXT']) await env.DB.prepare(`ALTER TABLE p_shopify ADD COLUMN ${c}`).run().catch(() => {});
  /* memo only once all three tables read back, so a CREATE that failed for a passing reason is tried again */
  const ok = await env.DB.prepare(`SELECT (SELECT 1 FROM p_shop_orders LIMIT 1), (SELECT 1 FROM p_shop_order_refunds LIMIT 1), (SELECT 1 FROM p_shop_data_requests LIMIT 1)`).all().then(() => true, () => false);
  if (env?.DB && ok) READY.add(env.DB);
}

export const ORDER_TOPICS = ['orders/create', 'orders/updated', 'orders/cancelled', 'refunds/create'];

const num = v => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) / 100 : null; };
/** A Shopify numeric id as text, or null (a gid, an email or anything else is refused). */
export const shopifyId = v => { const s = String(v ?? '').replace(/^gid:\/\/shopify\/\w+\//, ''); return /^\d{1,20}$/.test(s) ? s : null; };
const short = (v, n = 200) => (v == null || v === '' ? null : String(v).slice(0, n));

/** The query keys kept from a landing page address. Everything else in the query string is dropped. */
export const AD_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'tw_adid', 'fbclid', 'gclid', 'ttclid'];

/* A value that could be a person: an email address, a phone number, or a long token. Dropped, never stored. */
const PERSONAL = /@|%40|\+\d[\d\s().-]{7,}\d|\(\d{3}\)|\d{10,}|[A-Za-z0-9]{32,}/;
/* A path is stricter about what it drops: product handles carry dates and sizes, so only an email or a long token. */
const PERSONAL_PATH = /@|%40|[A-Za-z0-9]{32,}/;
const cleanValue = v => (v && !PERSONAL.test(v) ? short(v) : null);
/* Paths that carry a customer's own token (account activation, order status, checkout): only the first segment kept. */
const PRIVATE_PATH = /^\/(account|accounts|checkouts?|orders|\d+\/orders|\d+\/checkouts|tools\/recurring|apps\/[^/]+\/account)(\/|$)/i;
/** landing_site ("/products/x?utm_source=fb&fbclid=..." or a full URL) -> { landing_path, utm_*, ad ids }. */
export function parseLanding(landing) {
  const out = Object.fromEntries([['landing_path', null], ...AD_KEYS.map(k => [k, null])]);
  if (!landing) return out;
  let u;
  try { u = new URL(String(landing), 'https://shop.invalid'); } catch { return out; }
  const path = u.pathname;
  out.landing_path = PRIVATE_PATH.test(path) ? '/' + path.split('/')[1] : PERSONAL_PATH.test(path) ? null : short(path, 300);
  /* Ad click ids are opaque and long by design: kept as they are. UTM fields are free text: cleaned. */
  for (const k of AD_KEYS) { const v = u.searchParams.get(k); if (v) out[k] = k.startsWith('utm_') ? cleanValue(v) : short(v); }
  return out;
}
/** The referring site without its query string or fragment (a search query or a token can sit there). */
export function referrer(ref) {
  if (!ref) return null;
  try { const u = new URL(String(ref)); return PERSONAL_PATH.test(u.pathname) ? short(u.origin, 300) : short(u.origin + u.pathname, 300); } catch { return null; }
}

/** The money refunded by one refund: its successful refund transactions. */
export const refundAmount = r => num((r?.transactions || [])
  .filter(t => String(t.kind) === 'refund' && String(t.status || 'success') === 'success')
  .reduce((s, t) => s + (Number(t.amount) || 0), 0)) || 0;

/** One order webhook payload -> the p_shop_orders row (no personal fields). */
export function orderRow(shop, actId, o) {
  const ship = o.total_shipping_price_set?.shop_money?.amount ?? o.shipping_lines?.reduce?.((s, l) => s + (Number(l.price) || 0), 0);
  const upd = Date.parse(o.updated_at || o.created_at || '');
  return {
    shop, order_id: shopifyId(o.id), act_id: actId ?? null,
    created_at: short(o.created_at, 40), processed_at: short(o.processed_at, 40), updated_at: short(o.updated_at, 40),
    updated_ms: Number.isFinite(upd) ? upd : 0, cancelled_at: short(o.cancelled_at, 40),
    source_name: short(o.source_name, 60), currency: short(o.currency, 8),
    total: num(o.total_price), subtotal: num(o.subtotal_price), discounts: num(o.total_discounts), shipping: num(ship),
    taxes: num(o.total_tax), financial_status: short(o.financial_status, 30), test: o.test ? 1 : 0,
    customer_id: shopifyId(o.customer?.id), referring_site: referrer(o.referring_site), ...parseLanding(o.landing_site),
  };
}
const COLS = ['shop', 'order_id', 'act_id', 'created_at', 'processed_at', 'updated_at', 'updated_ms', 'cancelled_at',
  'source_name', 'currency', 'total', 'subtotal', 'discounts', 'shipping', 'taxes', 'financial_status', 'test',
  'customer_id', 'landing_path', 'referring_site', ...AD_KEYS];

/** The store day an order belongs to: Shopify sends created_at with the store's own offset, so its date part is it. */
const dayOf = iso => (/^\d{4}-\d{2}-\d{2}/.test(String(iso || '')) ? String(iso).slice(0, 10) : null);

/** Mark the store's day for a re-read by the hourly sync (keeps the EARLIEST day waiting). */
export async function markDirty(env, shop, day) {
  if (!shop || !day) return;
  await env.DB.prepare(`UPDATE p_shopify SET orders_dirty_day = ?2 WHERE shop = ?1 AND (orders_dirty_day IS NULL OR orders_dirty_day > ?2)`)
    .bind(shop, day).run().catch(() => {});
}

async function saveRefund(env, shop, orderId, r) {
  const id = shopifyId(r?.id);
  if (!id || !orderId) return;
  await env.DB.prepare(`INSERT INTO p_shop_order_refunds (shop, refund_id, order_id, created_at, amount) VALUES (?1, ?2, ?3, ?4, ?5)
      ON CONFLICT(shop, refund_id) DO UPDATE SET amount = excluded.amount, created_at = excluded.created_at`)
    .bind(shop, id, orderId, short(r.created_at, 40), refundAmount(r)).run();
}
const sumRefunds = (env, shop, orderId) => env.DB.prepare(
  `UPDATE p_shop_orders SET refunded = COALESCE((SELECT SUM(amount) FROM p_shop_order_refunds WHERE shop = ?1 AND order_id = ?2), 0)
   WHERE shop = ?1 AND order_id = ?2`).bind(shop, orderId).run();

/**
 * One order or refund webhook. Idempotent: the order row is an upsert on (shop, order_id) that never lets an older
 * update overwrite a newer one (updated_ms), refunds are keyed by refund id. Returns { order_id, day } or { skipped }.
 */
export async function handleOrderWebhook(env, shop, topic, body) {
  if (!shop || !body || typeof body !== 'object') return { skipped: 'no shop or body' };
  await ensureShopOrders(env);
  if (topic === 'refunds/create') {
    const orderId = shopifyId(body.order_id);
    if (!orderId) return { skipped: 'no order id' };
    await saveRefund(env, shop, orderId, body);
    await sumRefunds(env, shop, orderId);
    /* Orders money books a refund on its ORDER day (shopsync.js orderMoney), so that is the day to re-read. */
    const o = await env.DB.prepare(`SELECT created_at FROM p_shop_orders WHERE shop = ?1 AND order_id = ?2`).bind(shop, orderId).first().catch(() => null);
    const day = dayOf(o?.created_at) || dayOf(body.created_at);
    await markDirty(env, shop, day);
    return { order_id: orderId, day };
  }
  const shopRow = await env.DB.prepare(`SELECT act_id FROM p_shopify WHERE shop = ?1`).bind(shop).first().catch(() => null);
  const row = orderRow(shop, shopRow?.act_id, body);
  if (!row.order_id) return { skipped: 'no order id' };
  /* What the day's totals depend on, before and after: an edit that moves none of it (a tag, a note, a fulfillment)
     does not send the day back for a re-read. */
  const MONEY_SQL = `SELECT total, subtotal, discounts, shipping, taxes, refunded, financial_status, cancelled_at, test, source_name, created_at FROM p_shop_orders WHERE shop = ?1 AND order_id = ?2`;
  const before = await env.DB.prepare(MONEY_SQL).bind(shop, row.order_id).first();
  const ph = COLS.map((_, i) => `?${i + 1}`).join(', ');
  const set = COLS.filter(c => c !== 'shop' && c !== 'order_id').map(c => c === 'act_id' ? `act_id = COALESCE(excluded.act_id, p_shop_orders.act_id)` : `${c} = excluded.${c}`).join(', ');
  await env.DB.prepare(`INSERT INTO p_shop_orders (${COLS.join(', ')}) VALUES (${ph})
      ON CONFLICT(shop, order_id) DO UPDATE SET ${set}, received_at = datetime('now')
      WHERE excluded.updated_ms >= COALESCE(p_shop_orders.updated_ms, 0)`)
    .bind(...COLS.map(c => row[c])).run();
  for (const r of Array.isArray(body.refunds) ? body.refunds : []) await saveRefund(env, shop, row.order_id, r);
  await sumRefunds(env, shop, row.order_id);
  const after = await env.DB.prepare(MONEY_SQL).bind(shop, row.order_id).first();
  const day = dayOf(row.created_at);
  const changed = !before || JSON.stringify(before) !== JSON.stringify(after);
  if (changed) await markDirty(env, shop, day);
  return { order_id: row.order_id, day, changed };
}

/** customers/redact: every row held for that customer in that shop, gone. Returns counts. */
export async function redactCustomer(env, shop, body) {
  await ensureShopOrders(env);
  const cid = shopifyId(body?.customer?.id);
  const listed = (Array.isArray(body?.orders_to_redact) ? body.orders_to_redact : []).map(shopifyId).filter(Boolean);
  const own = cid ? (await env.DB.prepare(`SELECT order_id FROM p_shop_orders WHERE shop = ?1 AND customer_id = ?2`).bind(shop, cid).all().catch(() => ({ results: [] }))).results.map(r => r.order_id) : [];
  const ids = [...new Set([...listed, ...own])];
  let orders = 0, refunds = 0, requests = 0;
  if (cid) refunds += (await env.DB.prepare(`DELETE FROM p_shop_order_refunds WHERE shop = ?1 AND order_id IN (SELECT order_id FROM p_shop_orders WHERE shop = ?1 AND customer_id = ?2)`).bind(shop, cid).run()).meta?.changes || 0;
  for (let i = 0; i < ids.length; i += 50) {
    const part = ids.slice(i, i + 50), ph = part.map((_, j) => `?${j + 2}`).join(',');
    refunds += (await env.DB.prepare(`DELETE FROM p_shop_order_refunds WHERE shop = ?1 AND order_id IN (${ph})`).bind(shop, ...part).run()).meta?.changes || 0;
    orders += (await env.DB.prepare(`DELETE FROM p_shop_orders WHERE shop = ?1 AND order_id IN (${ph})`).bind(shop, ...part).run()).meta?.changes || 0;
  }
  if (cid) {
    orders += (await env.DB.prepare(`DELETE FROM p_shop_orders WHERE shop = ?1 AND customer_id = ?2`).bind(shop, cid).run()).meta?.changes || 0;
    requests += (await env.DB.prepare(`DELETE FROM p_shop_data_requests WHERE shop = ?1 AND customer_id = ?2`).bind(shop, cid).run()).meta?.changes || 0;
  }
  /* An export saved without a customer id (the request named orders only) goes when it holds a redacted order. */
  for (const id of ids) {
    requests += (await env.DB.prepare(`DELETE FROM p_shop_data_requests WHERE shop = ?1 AND customer_id IS NULL AND instr(export_json, ?2) > 0`)
      .bind(shop, `"order_id":"${id}"`).run()).meta?.changes || 0;
  }
  return { orders, refunds, requests };
}

/** customers/data_request: the export of every row held for the customer (orders + their refunds), saved for the team. */
export async function dataRequest(env, shop, body) {
  await ensureShopOrders(env);
  const cid = shopifyId(body?.customer?.id);
  const asked = (Array.isArray(body?.orders_requested) ? body.orders_requested : []).map(shopifyId).filter(Boolean);
  const byCustomer = cid ? (await env.DB.prepare(`SELECT * FROM p_shop_orders WHERE shop = ?1 AND customer_id = ?2 ORDER BY created_at`).bind(shop, cid).all().catch(() => ({ results: [] }))).results : [];
  const have = new Set(byCustomer.map(o => o.order_id));
  const extra = [];
  for (let i = 0; i < asked.length; i += 50) {
    const part = asked.slice(i, i + 50).filter(id => !have.has(id));
    if (!part.length) continue;
    const ph = part.map((_, j) => `?${j + 2}`).join(',');
    extra.push(...(await env.DB.prepare(`SELECT * FROM p_shop_orders WHERE shop = ?1 AND order_id IN (${ph})`).bind(shop, ...part).all().catch(() => ({ results: [] }))).results);
  }
  const orders = [...byCustomer, ...extra].map(o => { const { received_at, updated_ms, act_id, ...rest } = o; return rest; });
  for (const o of orders) {
    o.refunds = (await env.DB.prepare(`SELECT refund_id, created_at, amount FROM p_shop_order_refunds WHERE shop = ?1 AND order_id = ?2 ORDER BY created_at`)
      .bind(shop, o.order_id).all().catch(() => ({ results: [] }))).results;
  }
  const exp = {
    shop, customer_id: cid, request_id: shopifyId(body?.data_request?.id), orders_requested: asked,
    note: 'Every record this app holds for the customer. The app stores no name, email, phone or address.',
    /* Web pixel visitor rows (own tracking PR 2) live in the locus-track worker's database, keyed by visitor id; PR 3
       joins them into this export (change this line back then). Until then it says they exist and how to get them. */
    visitor_data: 'If the store turned on visit tracking, the app may also hold visit records (pages viewed, carts, checkouts, campaign tags) under this customer number. They are available on request.',
    orders,
  };
  const r = await env.DB.prepare(`INSERT INTO p_shop_data_requests (shop, customer_id, request_id, export_json, status) VALUES (?1, ?2, ?3, ?4, 'ready')`)
    .bind(shop, cid, exp.request_id, JSON.stringify(exp)).run();
  return { orders: orders.length, id: r.meta?.last_row_id ?? null };
}

/** shop/redact: every order, refund and data-request row for the shop. */
export async function redactShopOrders(env, shop) {
  if (!shop) return;
  for (const t of ['p_shop_order_refunds', 'p_shop_orders', 'p_shop_data_requests']) {
    await env.DB.prepare(`DELETE FROM ${t} WHERE shop = ?1`).bind(shop).run().catch(() => {});
  }
}
