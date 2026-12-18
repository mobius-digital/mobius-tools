/**
 * ORDERS BY HOUR (walk step 5, 2026-12-18). The store's own paid online-store orders, from the order webhooks
 * (p_shop_orders, shoporders.js), counted by the hour in the brand's time zone. Used by profit /api/client (hours[].orders
 * for a one-day window) and account-health /api/store/today (orders now against a normal day by this hour).
 *
 * An order counts when it is a paid online-store order: source_name 'web', not a test, not cancelled, total above $0,
 * and a payment state that means the money was taken or will be (shopsync.js PAID, in the webhook's lowercase).
 * The hour is read from the order's own instant (created_ms, else created_at with its offset) in the brand's zone, so a
 * brand whose zone differs from the store's still lands each order in the brand's hour.
 *
 * "Not read" (null) is not 0: a brand whose webhooks sent no row on the day or the day before reads null, so a store
 * without webhooks never shows an empty day as no orders. Pure apart from readShopOrders (one indexed D1 read).
 */

/** Payment states that mean the money was taken, or will be on capture (the webhook sends them lowercase). */
export const PAID_STATES = new Set(['paid', 'partially_paid', 'partially_refunded', 'refunded', 'authorized']);

const fmtCache = new Map();
function fmt(tz) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
    fmtCache.set(tz, f);
  }
  return f;
}

/** An instant (ms) -> { date: 'YYYY-MM-DD', hour: 0..23 } in the zone. */
export function localParts(ms, tz = 'America/Chicago') {
  let parts;
  try { parts = fmt(tz).formatToParts(new Date(ms)); } catch { parts = fmt('America/Chicago').formatToParts(new Date(ms)); }
  const g = t => (parts.find(p => p.type === t) || {}).value || '';
  return { date: `${g('year')}-${g('month')}-${g('day')}`, hour: (+g('hour') || 0) % 24 };
}

/** The order's instant in ms, or null. */
export function orderMs(o) {
  if (o && o.created_ms != null && isFinite(+o.created_ms) && +o.created_ms > 0) return +o.created_ms;
  const t = Date.parse(o && o.created_at || '');
  return Number.isFinite(t) ? t : null;
}

/** One p_shop_orders row -> is it a paid online-store order? */
export function isPaidWebOrder(o) {
  if (!o || +o.test || o.cancelled_at) return false;
  if (!(+o.total > 0)) return false;
  if (String(o.source_name || '').toLowerCase() !== 'web') return false;
  const st = String(o.financial_status || '').toLowerCase();
  return PAID_STATES.has(st);
}

/** Rows -> per local date, which hours had paid web orders and whether the day had any row at all.
 *  -> Map(date -> { hours: number[24], any: true }) */
export function byDayHour(rows, tz) {
  const out = new Map();
  for (const o of rows || []) {
    const ms = orderMs(o);
    if (ms == null) continue;
    const { date, hour } = localParts(ms, tz);
    let d = out.get(date);
    if (!d) { d = { hours: Array(24).fill(0), any: true }; out.set(date, d); }
    if (isPaidWebOrder(o)) d.hours[hour]++;
  }
  return out;
}

const addDays = (ymd, n) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Paid web orders by hour on one local day: number[24], or null when the brand's webhooks sent no row that day nor the
 *  day before (not read, never 0). */
export function ordersByHour(rows, day, tz) {
  const m = byDayHour(rows, tz);
  const d = m.get(day);
  if (!d && !m.get(addDays(day, -1))) return null;
  return d ? d.hours : Array(24).fill(0);
}

/** The normal hour over the days before `today` (default 28): the average of each hour over the days the webhooks
 *  covered (a day with any row). -> { hours: number[24], days } or null when under `minDays` days were covered. */
export function ordersNormal(rows, today, tz, { days = 28, minDays = 7 } = {}) {
  const m = byDayHour(rows, tz);
  const from = addDays(today, -days);
  const sum = Array(24).fill(0);
  let n = 0;
  for (const [date, d] of m) {
    if (date < from || date >= today) continue;
    n++;
    d.hours.forEach((v, h) => { sum[h] += v; });
  }
  if (n < minDays) return null;
  return { hours: sum.map(v => v / n), days: n };
}

/** The p_shop_orders rows of a brand from local day `from` to `to` (a day either side, for the zone). A missing table
 *  or a failed read is null (not read), never []. */
export async function readShopOrders(db, act, from, to) {
  if (!db || !act) return null;
  try {
    const r = await db.prepare(`SELECT created_at, created_ms, test, cancelled_at, total, financial_status, source_name
        FROM p_shop_orders WHERE act_id = ?1 AND created_at >= ?2 AND created_at < ?3`)
      .bind(act, addDays(from, -1), addDays(to, 2)).all();
    return (r && r.results) || [];
  } catch { return null; }
}
