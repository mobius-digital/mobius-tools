/**
 * SHOPIFY CUSTOMER JOURNEY PER ORDER (own tracking PR 3, 2026-12-01).
 *
 * Shopify keeps, on every order, a customerJourneySummary: the store visits before the order (CustomerVisit moments,
 * about 30 days back) with the landing page, the referrer, Shopify's own source words and the UTM fields of each visit.
 * It works on every connected store, pixel or not, and it survives on old orders (research: 39 of 40 back to Nov 2025),
 * which is what lets October and November be filled for the side by side. It holds no query string beyond the UTMs, so
 * an old ad shows by name only (track/worker/src/join.js matches a name to an ad id when exactly one ad has it).
 *
 *   journeyQuery(ids)    one call for up to 10 orders (JOURNEY_PER_CALL), each with up to 40 visits.
 *   journeyRows(...)     a summary -> lc_journey rows (pure). UTM values cleaned like the order webhook's
 *                        (shoporders.js cleanUtm: an exact ad id is kept on a paid visit, anything that could be a
 *                        person is dropped). Landing pages keep the path only. Referrers keep the host only.
 *   shopJourneyTick      account-health's hourly tick, right after shopDailyTick: web orders of the last 35 days with
 *                        no journey yet, or one Shopify said was not ready (asked again after 6 hours), oldest first,
 *                        at most `limit` calls. Writes lc_journey, stamps the order (journey_at, journey_ready,
 *                        order_index). A refusal (access denied) is stored ONCE on p_shopify (journey_denied_at,
 *                        journey_error) and the store is asked again after 24 hours, like orders_denied_at.
 *   journeyBackfill      POST /api/shopify/journeys-backfill (owner): one store, a window of at most 92 days, read from
 *                        the orders list (read_all_orders reaches past 60 days). Orders the webhooks never saw get a
 *                        small p_shop_orders row (money and channel only, never over a webhook row), then their journey.
 *
 * QUERY COST (Shopify refuses a query over 1,000 points before it runs; rule as in shopsync.js ordersQueryCost: an
 * object is 1, a connection is 2 plus `first` times its node). A visit node is 2 (the visit and utmParameters), so
 * moments(first: 40) is 2 + 40 * 2 = 82; an order adds itself, the summary and momentsCount: 85. Ten orders by id: 850.
 * The backfill's orders page adds totalPriceSet, shopMoney and customer (the id only; 88 each) plus 2: 882. Both are tested
 * to stay under 1,000.
 * That is why 10 orders per call and 40 visits per order: momentsCount says when an order had more (rare).
 */
import { shopGql, isAccessDenied } from './shopsync.js';
import { ensureShopOrders, cleanUtm, paidContext, parseLanding, shopifyId } from './shoporders.js';

export const JOURNEY_PER_CALL = 10;
export const MOMENTS_FIRST = 40;
export const JOURNEY_DAYS = 35;
export const NOT_READY_RETRY_HOURS = 6;
export const DENIED_RETRY_HOURS = 24;
export const BACKFILL_MAX_SPAN = 92;
export const RECENT_FIRST_DAYS = 3;
/** Calls per hourly pass (account-health tick passes this): 12 calls = 120 orders an hour across all stores. */
export const JOURNEY_TICK_CALLS = 12;
export const MAX_QUERY_COST = 1000;
export const ACCESS_JOURNEY = 'Needs read_orders and Shopify protected customer data to read the customer journey';

const SUMMARY = `customerJourneySummary { ready customerOrderIndex daysToConversion momentsCount { count }
  moments(first: ${MOMENTS_FIRST}) { nodes { ... on CustomerVisit { occurredAt landingPage referrerUrl source sourceType
  utmParameters { source medium campaign content term } } } } }`;

/** One call: the journeys of up to 10 orders by id (gid://shopify/Order/<id>). */
export function journeyQuery(ids) {
  return `query($ids: [ID!]!) { nodes(ids: $ids) { ... on Order { id ${SUMMARY} } } }`;
}
/** The backfill's orders page: 10 orders of a window, with their money, channel and journey. */
export function ordersJourneyQuery() {
  return `query($q: String!, $after: String) { orders(first: ${JOURNEY_PER_CALL}, after: $after, query: $q, sortKey: CREATED_AT) {
  pageInfo { hasNextPage endCursor }
  nodes { id createdAt sourceName test cancelledAt currencyCode customer { id } totalPriceSet { shopMoney { amount } } ${SUMMARY} } } }`;
}
/** Requested points (see the header): by id, and the backfill page. */
export function journeyQueryCost({ orders = JOURNEY_PER_CALL, first = MOMENTS_FIRST, page = false } = {}) {
  const perOrder = 1 + 1 + 1 + (2 + first * 2) + (page ? 3 : 0);
  return (page ? 2 : 0) + orders * perOrder;
}

const short = (v, n = 200) => (v == null || v === '' ? null : String(v).slice(0, n));
const gid = id => `gid://shopify/Order/${id}`;
const stampOf = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
/** The host of a referrer address, lowercase, or null. Never its path or query (a search query can name a person). */
export function hostOf(u) {
  if (!u) return null;
  try { return short(new URL(String(u)).hostname.toLowerCase(), 200); } catch { return null; }
}

/** One order's summary -> lc_journey rows, oldest visit first (seq 1). Pure. */
export function journeyRows(shop, orderId, summary) {
  const nodes = (summary?.moments?.nodes || []).filter(m => m && m.occurredAt && Number.isFinite(Date.parse(m.occurredAt)));
  nodes.sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
  return nodes.map((m, i) => {
    const land = parseLanding(m.landingPage);
    const u = m.utmParameters || {};
    /* Shopify gives the UTM fields on their own; a landing address that still carries them is the fallback. */
    const raw = { utm_source: u.source || null, utm_medium: u.medium || null, utm_campaign: u.campaign || null, utm_content: u.content || null, utm_term: u.term || null };
    const paid = paidContext({ ...land, ...raw });
    const utm = {};
    for (const k of Object.keys(raw)) utm[k] = raw[k] ? cleanUtm(k, raw[k], paid) : land[k] ?? null;
    return { shop, order_id: orderId, seq: i + 1, at_ms: Date.parse(m.occurredAt), source: short(m.source, 60),
      source_type: short(m.sourceType, 30), landing_path: land.landing_path, referrer_host: hostOf(m.referrerUrl), ...utm };
  });
}

const JCOLS = ['shop', 'order_id', 'seq', 'at_ms', 'source', 'source_type', 'landing_path', 'referrer_host', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
/** The statements that replace one order's journey and stamp the order (one batch, so a re-run only converges). */
function journeyStatements(env, shop, orderId, summary, nowMs) {
  const rows = journeyRows(shop, orderId, summary);
  const out = [env.DB.prepare(`DELETE FROM lc_journey WHERE shop = ?1 AND order_id = ?2`).bind(shop, orderId)];
  for (const r of rows) {
    out.push(env.DB.prepare(`INSERT INTO lc_journey (${JCOLS.join(', ')}) VALUES (${JCOLS.map((_, i) => `?${i + 1}`).join(', ')})`).bind(...JCOLS.map(c => r[c] ?? null)));
  }
  const idx = Number.isFinite(+summary?.customerOrderIndex) && summary?.customerOrderIndex != null ? +summary.customerOrderIndex : null;
  out.push(env.DB.prepare(`UPDATE p_shop_orders SET journey_at = ?3, journey_ready = ?4, order_index = COALESCE(?5, order_index) WHERE shop = ?1 AND order_id = ?2`)
    .bind(shop, orderId, stampOf(nowMs), summary?.ready ? 1 : 0, idx));
  return { stmts: out, moments: rows.length };
}

const READY = new WeakSet();
/** The order tables (shoporders.js) plus the three p_shopify columns for the refusal hold. */
export async function ensureJourney(env) {
  if (READY.has(env.DB)) return;
  await ensureShopOrders(env);
  for (const c of ['journey_denied_at TEXT', 'journey_error TEXT', 'journey_try_at TEXT']) {
    await env.DB.prepare(`ALTER TABLE p_shopify ADD COLUMN ${c}`).run().catch(() => {});
  }
  const ok = await env.DB.prepare(`SELECT journey_denied_at, journey_error, journey_try_at FROM p_shopify LIMIT 1`).all().then(() => true, () => false);
  if (ok) READY.add(env.DB);
}

/* A refusal is held for 24 hours (journey_denied_at); any other failure is noted and tried again next hour. */
async function noteFail(env, shop, nowMs, e) {
  const denied = isAccessDenied(e);
  await env.DB.prepare(`UPDATE p_shopify SET journey_denied_at = ?2, journey_error = ?3 WHERE shop = ?1`)
    .bind(shop, denied ? stampOf(nowMs) : null, denied ? ACCESS_JOURNEY : short(e?.message || 'failed', 300)).run().catch(() => {});
}

/** Read and store the journeys of these order ids (at most 10) of one store. -> { orders, moments, ready }. */
export async function readJourneys(env, gql, shop, ids, nowMs) {
  const d = await gql(journeyQuery(ids), { ids: ids.map(gid) });
  const stmts = [];
  let moments = 0, ready = 0, orders = 0;
  /* seen: only the orders that came back WITH a summary (review 3: a null customerJourneySummary is allowed by the
     Admin API; such an order used to count as seen, got no stamp and was picked again on every tick). */
  const seen = new Set();
  for (const n of d?.nodes || []) {
    const id = shopifyId(n?.id);
    if (!id || !n.customerJourneySummary) continue;
    const j = journeyStatements(env, shop, id, n.customerJourneySummary, nowMs);
    stmts.push(...j.stmts); moments += j.moments; orders++; seen.add(id); if (n.customerJourneySummary.ready) ready++;
  }
  /* An order Shopify answered without a summary (null, deleted, or not an order): stamped not ready, so it waits 6 hours. */
  for (const id of ids) if (!seen.has(String(id))) stmts.push(env.DB.prepare(`UPDATE p_shop_orders SET journey_at = ?3, journey_ready = 0 WHERE shop = ?1 AND order_id = ?2`).bind(shop, String(id), stampOf(nowMs)));
  if (stmts.length) await env.DB.batch(stmts);
  return { orders, moments, ready };
}

/**
 * The hourly pass (account-health tick, after shopDailyTick). deps: { tokenFor, F, canAfford, limit (calls, default JOURNEY_TICK_CALLS = 12),
 * wait, now }. Stores tried longest ago first; a store inside its 24-hour refusal hold is skipped.
 */
export async function shopJourneyTick(env, { tokenFor, F = fetch, canAfford = () => true, limit = JOURNEY_TICK_CALLS, wait, now = Date.now } = {}) {
  await ensureJourney(env);
  const nowMs = now();
  const since = new Date(nowMs - JOURNEY_DAYS * 864e5).toISOString().slice(0, 10);
  const retry = stampOf(nowMs - NOT_READY_RETRY_HOURS * 3600e3), hold = stampOf(nowMs - DENIED_RETRY_HOURS * 3600e3);
  const { results: shops } = await env.DB.prepare(
    `SELECT shop, act_id FROM p_shopify WHERE act_id IS NOT NULL AND uninstalled_at IS NULL AND access_token <> ''
       AND COALESCE(journey_denied_at, '') < ?1 ORDER BY COALESCE(journey_try_at, '') ASC LIMIT 20`,
  ).bind(hold).all().catch(() => ({ results: [] }));
  const out = [];
  let calls = 0;
  /* Review 7: orders under 3 days old first (newest first), then the backlog oldest first, so new orders never wait
     behind the first 35-day backlog. */
  const recent = new Date(nowMs - RECENT_FIRST_DAYS * 864e5).toISOString().slice(0, 10);
  for (const s of shops) {
    if (calls >= limit) break;
    const pick = () => env.DB.prepare(
      `SELECT order_id FROM p_shop_orders WHERE shop = ?1 AND source_name = 'web' AND test = 0 AND created_at >= ?2
         AND (journey_at IS NULL OR (COALESCE(journey_ready, 0) = 0 AND journey_at < ?3))
       ORDER BY CASE WHEN created_at >= ?4 THEN 0 ELSE 1 END, CASE WHEN created_at >= ?4 THEN created_at END DESC, created_at ASC
       LIMIT ${JOURNEY_PER_CALL}`).bind(s.shop, since, retry, recent).all().then(r => r.results.map(x => x.order_id)).catch(() => []);
    let ids = await pick();
    /* stamped even with nothing to read, so a quiet store moves to the back of the LIMIT 20 (review nit) */
    await env.DB.prepare(`UPDATE p_shopify SET journey_try_at = ?2 WHERE shop = ?1`).bind(s.shop, stampOf(nowMs)).run().catch(() => {});
    if (!ids.length) continue;
    if (!canAfford(4)) { out.push({ shop: s.shop, deferred: 'out of subrequest budget' }); break; }
    const res = { shop: s.shop, calls: 0, orders: 0, moments: 0 };
    try {
      const token = await tokenFor(s.shop);
      if (!token) { out.push({ shop: s.shop, error: 'not connected' }); continue; }
      const gql = shopGql(F, s.shop, token, wait ? { wait } : {});
      while (ids.length && calls < limit && canAfford(2)) {
        const r = await readJourneys(env, gql, s.shop, ids, nowMs);
        calls++; res.calls++; res.orders += r.orders; res.moments += r.moments;
        ids = await pick();
      }
      if (res.calls) await env.DB.prepare(`UPDATE p_shopify SET journey_denied_at = NULL, journey_error = NULL WHERE shop = ?1 AND journey_error IS NOT NULL`).bind(s.shop).run().catch(() => {});
    } catch (e) {
      /* A refusal is stored once and the store left alone for 24 hours, so it never loops inside one tick or across ticks. */
      await noteFail(env, s.shop, nowMs, e);
      res.error = isAccessDenied(e) ? ACCESS_JOURNEY : e.message;
    }
    out.push(res);
  }
  return { calls, stores: out };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const addDay = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
/** The backfill window, checked: both days, from <= to, to no later than today, at most 92 days, at most 400 days back.
    -> null when fine, else the reason in words. */
export function backfillBounds(from, to, today) {
  if (!DAY.test(String(from || '')) || !DAY.test(String(to || ''))) return 'from and to are days: YYYY-MM-DD';
  if (from > to) return 'from is after to';
  if (to > today) return 'to is in the future';
  const span = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
  if (span > BACKFILL_MAX_SPAN) return `at most ${BACKFILL_MAX_SPAN} days per call`;
  if (from < addDay(today, -400)) return 'the orders list reaches 400 days back at most';
  return null;
}

/** An instant as the store's own local time with its offset ('2026-10-05T09:00:00-05:00'), like a webhook created_at. */
export function localIso(ms, tz) {
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz || 'UTC', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'longOffset' });
    const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    const off = /GMT([+-]\d{2}:\d{2})/.exec(p.timeZoneName || '');
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${off ? off[1] : '+00:00'}`;
  } catch { return new Date(ms).toISOString().slice(0, 19) + '+00:00'; }
}

/**
 * The journey backfill for one store (owner route). row = { shop, act_id }. opts: { token, F, wait, from, to, after,
 * maxPages (default 10, max 40), now }. Web orders only, never test orders. Returns
 * { shop, from, to, pages, orders, added, moments, resume_after? } (call again with &after= to go on).
 * An order a customers/redact named (lc_redact_queue) is skipped, so a backfill never brings a redacted order back.
 */
export async function journeyBackfill(env, row, opts = {}) {
  const { token, F = fetch, wait, now = Date.now } = opts;
  await ensureJourney(env);
  if (!token) throw new Error('the store has to open the Mobius Digital app in Shopify once to reconnect');
  const gql = shopGql(F, row.shop, token, wait ? { wait } : {});
  const info = await gql(`{ shop { ianaTimezone } }`);
  const tz = info?.shop?.ianaTimezone || 'UTC';
  const nowMs = now();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(nowMs));
  const bad = backfillBounds(opts.from, opts.to, today);
  if (bad) throw Object.assign(new Error(bad), { status: 400 });
  const maxPages = Math.min(40, Math.max(1, Math.floor(Number(opts.maxPages) || 10)));
  /* Review 9: a customers/redact may name no orders (order_ids null), so the customer ids are skipped too. */
  const redacted = new Set(), redactedCustomers = new Set();
  for (const r of (await env.DB.prepare(`SELECT customer_id, order_ids FROM lc_redact_queue WHERE shop = ?1 AND kind = 'customer'`).bind(row.shop).all().catch(() => ({ results: [] }))).results) {
    if (shopifyId(r.customer_id)) redactedCustomers.add(shopifyId(r.customer_id));
    try { for (const id of JSON.parse(r.order_ids || '[]')) redacted.add(String(id)); } catch { /* not a list */ }
  }
  /* created_at in UTC, a day wide on both sides (the filter does not know the store's offset); the local day drops the rest. */
  const q = `created_at:>='${addDay(opts.from, -1)}T00:00:00Z' AND created_at:<'${addDay(opts.to, 2)}T00:00:00Z'`;
  let after = opts.after || null, pages = 0, orders = 0, added = 0, moments = 0, more = false;
  do {
    const page = (await gql(ordersJourneyQuery(), { q, after }))?.orders;
    pages++;
    const stmts = [], inserts = [];
    for (const o of page?.nodes || []) {
      const id = shopifyId(o.id), ms = Date.parse(o.createdAt || '');
      if (!id || !Number.isFinite(ms) || o.test || o.sourceName !== 'web' || redacted.has(id)) continue;
      if (redactedCustomers.has(shopifyId(o.customer?.id))) continue;
      const created = localIso(ms, tz);
      if (created.slice(0, 10) < opts.from || created.slice(0, 10) > opts.to) continue;
      /* A row the webhooks never wrote: money, channel and the customer's id (the number only, so customers/redact finds
         the row by customer_id, not only through orders_to_redact). updated_ms 0, so any later webhook overwrites it
         whole; DO NOTHING keeps a webhook row as it is. */
      inserts.push(stmts.length);
      stmts.push(env.DB.prepare(`INSERT INTO p_shop_orders (shop, order_id, act_id, created_at, created_ms, updated_ms, cancelled_at, source_name, currency, total, test, customer_id)
          VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, 'web', ?7, ?8, 0, ?9) ON CONFLICT(shop, order_id) DO NOTHING`)
        .bind(row.shop, id, row.act_id ?? null, created, ms, short(o.cancelledAt, 40), short(o.currencyCode, 8), Number(o.totalPriceSet?.shopMoney?.amount) || 0,
          shopifyId(o.customer?.id) || null));
      if (o.customerJourneySummary) {
        const j = journeyStatements(env, row.shop, id, o.customerJourneySummary, nowMs);
        stmts.push(...j.stmts); moments += j.moments;
      }
      orders++;
    }
    if (stmts.length) {
      const res = await env.DB.batch(stmts);
      added += inserts.filter(i => (res[i]?.meta?.changes || 0) > 0).length;
    }
    more = !!page?.pageInfo?.hasNextPage;
    after = page?.pageInfo?.endCursor || null;
  } while (more && after && pages < maxPages);
  return { shop: row.shop, from: opts.from, to: opts.to, pages, orders, added, moments, ...(more && after ? { resume_after: after } : {}) };
}
