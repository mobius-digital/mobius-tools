/**
 * WHERE STORE NUMBERS COME FROM (2026-11-26, Cole): sales, orders, AOV, refunds, new vs returning customers and the
 * sales side of MER come from SHOPIFY, through Locus's own Shopify app (shopsync.js -> p_shop_daily). Triple Whale stays
 * for attribution only (which channel, campaign or ad gets the credit) and for what Shopify does not hold (ad spend,
 * product and shipping costs, the email tool's figures, the new vs returning REVENUE split).
 *
 * The switch works on the tracker pivot every screen already reads ({ metric: { date: value } }): when the brand's
 * Shopify days cover the window, the store metrics in the pivot are replaced by Shopify's, so dayEconomics, the hub
 * rolls, the brief and the reports keep their one formula and simply see Shopify's figures. When they do not cover it,
 * the pivot is left exactly as it was: today's numbers, byte for byte, plus a source label.
 *
 *   covered = every day from `from` to the earlier of `to` and yesterday (the brand's own time zone) has a Shopify row
 *             with money, paid orders read order by order (orders_source 'orders'), the money stamped (synced_at) AND
 *             the orders stamped (orders_at) after that day ended (so a day synced at 10pm is not taken as the whole
 *             day, and a later run that rewrote the money but whose orders pass failed does not pass a mid-day count).
 *             Today's row is used when there is one.
 *   Any gap: the whole window stays Triple Whale. Never a window half from one source and half from the other.
 *
 * Per-brand setting `storeSource:<brand>` in `settings`: 'auto' (default) | 'tw' (always Triple Whale) |
 * 'shopify' (always Shopify: a day Shopify does not have reads as missing, never as Triple Whale's).
 *
 * ONLINE STORE ONLY (2026-12-01, the v6 reports): `storeSwitch(..., { web: { from, to, or } })` puts the online store
 * figures (p_shop_daily web_* columns: Shopify orders whose sourceName is exactly 'web') in place of the whole store's
 * for [from, to] only when the normal decision is Shopify AND every day of that range has its web split (webCovered).
 * `or` is a later start to try when [from, to] is not covered (a report's current window when its compare window is
 * older than Shopify's 60 day orders read). The decision then carries scope 'web' or 'all', web: { from, to } and
 * all_sales (the whole store's sales per web day, for the record). With `web`, the tracker's whole-store costs of
 * each web day (product, shipping, handling, payment fees) are scaled by web_total_sales / total_sales so the margin
 * stays honest. Without `web` nothing changes: v5, the daily brief, the hub and the engine copy read exactly as before.
 *
 * The same rules live in account-health (it imports this file) and in the engine (engine/worker/src/metrics/
 * storesource.js, a copy of the pure part). Tests: node test-storesource.mjs.
 */

export const STORE_MODES = ['auto', 'tw', 'shopify'];
export const storeSettingKey = act => `storeSource:${act}`;
export const storeMode = v => (STORE_MODES.includes(v) ? v : 'auto');

/* The tracker metrics Shopify replaces. Everything else in the pivot (spend, costs, email, the new vs returning revenue
   split) stays Triple Whale's. */
export const SHOP_METRICS = ['netSales', 'totalSales', 'totalNetTaxes', 'totalTaxes', 'totalShippingPrice',
  'totalNewGrossSales', 'totalRefunds', 'totalOrders', 'newCustomersOrders'];

export const SHOP_COLS = 'act_id, day, sales, total_sales, taxes, shipping, gross_sales, refunds, orders, new_orders, returning_orders, zero_orders, orders_source, synced_at, orders_at';
/* The online store split (shopsync.js WEB_COLS), read only when a caller asks for it. */
export const WEB_SHOP_COLS = 'web_total_sales, web_taxes, web_shipping, web_gross_sales, web_refunds, web_sales, web_orders, web_new_orders, web_at';
/* The tracker's whole-store cost metrics, scaled to the online store's share of a day's sales in a web overlay. */
export const WEB_COST_METRICS = ['totalProductCosts', 'totalShippingCosts', 'totalHandlingFees', 'totalPaymentGatewayCosts'];
export const STORE_SCOPE_LABEL = { web: 'Online store only', all: 'All channels' };

const pad = n => String(n).padStart(2, '0');
export function addDay(d, n) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }

/** The calendar day of an instant in a time zone (YYYY-MM-DD). */
export function localDay(tz, nowMs = Date.now()) {
  try {
    return fmtFor(DAY_FMT, tz || 'UTC', 'en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(nowMs));
  } catch { return new Date(nowMs).toISOString().slice(0, 10); }
}
/* One formatter per time zone, made once (2026-12-07): building an Intl.DateTimeFormat is the slow part, and a 90 day
   store read asked for one per day several times over (shopCoverage, webCovered). Same formatter options, same answers.
   A bad zone still throws where it did: the constructor runs inside the callers' try. */
const DAY_FMT = new Map(), WALL_FMT = new Map();
function fmtFor(cache, tz, locale, opts) {
  let f = cache.get(tz);
  if (!f) { f = new Intl.DateTimeFormat(locale, { timeZone: tz, ...opts }); if (cache.size > 200) cache.clear(); cache.set(tz, f); }
  return f;
}

/* Wall clock of an instant in a time zone, read back as if it were UTC (ms). */
function wallMs(ms, tz) {
  const p = Object.fromEntries(fmtFor(WALL_FMT, tz, 'en-US', { hourCycle: 'h23', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
}

/** When store day `day` ended, in UTC, as a D1 stamp ('YYYY-MM-DD HH:MM:SS'): the next local midnight. */
const END_STAMP = new Map();
export function dayEndStamp(day, tz) {
  /* A pure function of (day, zone): kept, so a long window's coverage checks work each day out once (2026-12-07). */
  const k = `${day}|${tz || ''}`;
  let v = END_STAMP.get(k);
  if (v === undefined) { v = dayEndStampOf(day, tz); if (END_STAMP.size > 20000) END_STAMP.clear(); END_STAMP.set(k, v); }
  return v;
}
function dayEndStampOf(day, tz) {
  const guess = Date.parse(addDay(day, 1) + 'T00:00:00Z');
  let ms = guess;
  try {
    ms = guess - (wallMs(guess, tz || 'UTC') - guess);
    ms = guess - (wallMs(ms, tz || 'UTC') - ms);          // once more across a clock change
  } catch { ms = guess; }
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

/* A row has the day's money: ShopifyQL gave it, or the orders list read the day and found no order (ShopifyQL can
   leave a day with no sales out of its answer). */
const hasMoney = r => !!r && (r.sales != null || (r.orders_source === 'orders' && !(+r.orders > 0)));
/* A whole day of store numbers: money, paid orders counted order by order, both stamped after the day ended. The
   orders have their own stamp (orders_at): synced_at moves on every money write, even when the orders pass failed. */
const stampOf = v => String(v || '').replace('T', ' ');
export function dayComplete(r, day, tz) {
  if (!hasMoney(r) || r.orders_source !== 'orders' || r.orders == null) return false;
  const end = dayEndStamp(day, tz);
  return stampOf(r.synced_at) >= end && stampOf(r.orders_at) >= end;
}

/** Does Shopify cover [from, to] for one brand? rows = that brand's p_shop_daily rows. */
export function shopCoverage(rows, from, to, { tz = 'UTC', now = Date.now() } = {}) {
  const by = Object.fromEntries((rows || []).map(r => [r.day, r]));
  const today = localDay(tz, now);
  const last = to < today ? to : addDay(today, -1);
  let need = 0, first = null, gaps = 0;
  for (let d = from; d <= last; d = addDay(d, 1)) {
    need++;
    if (!dayComplete(by[d], d, tz)) { gaps++; first ??= d; }
  }
  const todayRow = to >= today && from <= today && hasMoney(by[today]);
  return { ok: gaps === 0 && (need > 0 || todayRow), need, gaps, first_missing: first, rows: (rows || []).length, today };
}

/** Which source a window reads. mode = the brand setting. Returns { source, mode, label, reason, first_missing }. */
export function decideStore(mode, rows, from, to, opts = {}) {
  const m = storeMode(mode);
  const cov = shopCoverage(rows, from, to, opts);
  let source, reason;
  if (m === 'tw') { source = 'triple_whale'; reason = 'set'; }
  else if (m === 'shopify') { source = 'shopify'; reason = cov.ok ? 'covered' : 'set'; }
  else if (cov.ok) { source = 'shopify'; reason = 'covered'; }
  else { source = 'triple_whale'; reason = cov.rows ? 'partial' : 'not_synced'; }
  return { source, mode: m, reason, label: storeLabel(source, reason), first_missing: cov.ok ? null : cov.first_missing };
}

/** The plain line every screen shows. */
export function storeLabel(source, reason) {
  if (source === 'shopify') return reason === 'set' ? 'Store numbers: Shopify (set in brand settings; days Shopify has not synced are missing)' : 'Store numbers: Shopify';
  if (reason === 'set') return 'Store numbers: Triple Whale (set in brand settings)';
  if (reason === 'partial') return 'Store numbers: Triple Whale (Shopify not synced for every day yet)';
  return 'Store numbers: Triple Whale (Shopify not synced yet)';
}

/** The two keys a payload carries. */
export const storeTag = d => ({ store_source: d ? d.source : 'triple_whale', store_label: d ? d.label : storeLabel('triple_whale', 'not_synced') });

/**
 * Put Shopify's store figures into a tracker pivot for [from, to] (mutates and returns piv). Every store metric of every
 * day in the window is replaced: a day Shopify has no row for reads as missing, never as Triple Whale's.
 *   netSales = total_sales (Triple Whale's netSales IS Shopify total sales: shipping and tax inside, net of returns)
 *   totalSales = total_sales + refunds (Triple Whale's "order revenue", before returns)
 *   totalNetTaxes = totalTaxes = taxes, totalShippingPrice = shipping, totalNewGrossSales = gross_sales,
 *   totalRefunds = refunds, totalOrders = PAID orders, newCustomersOrders = first paid orders.
 * So sales = netSales - totalNetTaxes = Shopify total sales minus tax, the one revenue definition.
 */
export function overlayShopify(piv, rows, from, to, { web = false } = {}) {
  if (web) return overlayWeb(piv, rows, from, to);
  const by = Object.fromEntries((rows || []).map(r => [r.day, r]));
  const set = (m, d, v) => { (piv[m] ??= {})[d] = v; };
  for (let d = from; d <= to; d = addDay(d, 1)) {
    for (const m of SHOP_METRICS) if (piv[m]) delete piv[m][d];
    const r = by[d];
    if (!hasMoney(r)) continue;
    const z = v => (v == null ? 0 : +v);
    set('netSales', d, z(r.total_sales));
    set('totalSales', d, z(r.total_sales) + z(r.refunds));
    set('totalNetTaxes', d, z(r.taxes));
    set('totalTaxes', d, z(r.taxes));
    set('totalShippingPrice', d, z(r.shipping));
    set('totalNewGrossSales', d, z(r.gross_sales));
    set('totalRefunds', d, z(r.refunds));
    if (r.orders_source === 'orders' && r.orders != null) {
      set('totalOrders', d, +r.orders);
      if (r.new_orders != null) set('newCustomersOrders', d, +r.new_orders);   // not read: missing, never 0
    }
  }
  return piv;
}

/* A row carries the day's online store split (an orders-money day; shopsync.js). */
const hasWeb = r => !!r && r.web_total_sales != null;

/** Does every day of [from, to] have its WHOLE online store split? rows = that brand's p_shop_daily rows (with web_*).
    A day counts only when its split was written (web_at) after the day ended in the store's time zone (review S6):
    a split written mid-day and never rewritten (a later run by code that does not write it) is not taken as the day. */
export function webCovered(rows, from, to, { tz = 'UTC' } = {}) {
  if (!from || !to || from > to) return false;
  const by = Object.fromEntries((rows || []).map(r => [r.day, r]));
  for (let d = from; d <= to; d = addDay(d, 1)) {
    const r = by[d];
    if (!hasWeb(r) || !(stampOf(r.web_at) >= dayEndStamp(d, tz))) return false;
  }
  return true;
}

/* Cancelled orders left out of sales and refunds (shopsync.js CANCELLED ORDERS), read only by the store hub. */
export const CANCEL_SHOP_COLS = 'day, cancelled_orders, cancelled_sales, web_cancelled_orders, web_cancelled_sales';

/** The cancelled orders of [from, to]: { orders, sales, web: { orders, sales } | null } summed over the days, or null
    when any day is missing its count (a ShopifyQL-money day, where cancelled orders are in the money, or a day not
    read again since the columns came). A part count is never shown as the window's. web is null the same way. */
export function cancelledRoll(rows, from, to) {
  if (!from || !to || from > to) return null;
  const by = Object.fromEntries((rows || []).map(r => [r.day, r]));
  let o = 0, s = 0, wo = 0, ws = 0, web = true;
  for (let d = from; d <= to; d = addDay(d, 1)) {
    const r = by[d];
    if (!r || r.cancelled_orders == null || r.cancelled_sales == null) return null;
    o += +r.cancelled_orders; s += +r.cancelled_sales;
    if (r.web_cancelled_orders == null || r.web_cancelled_sales == null) web = false;
    else { wo += +r.web_cancelled_orders; ws += +r.web_cancelled_sales; }
  }
  const r2 = n => Math.round(n * 100) / 100;
  return { orders: o, sales: r2(s), web: web ? { orders: wo, sales: r2(ws) } : null };
}

/** p_shop_daily's cancelled columns for one brand and [from, to]. A table without the columns yet reads as no rows. */
export async function readCancelled(env, act, from, to) {
  const { results } = await env.DB.prepare(`SELECT ${CANCEL_SHOP_COLS} FROM p_shop_daily WHERE act_id = ?1 AND day BETWEEN ?2 AND ?3`)
    .bind(act, from, to).all().catch(() => ({ results: [] }));
  return results || [];
}

/** The share of a day's whole-store sales the online store made, 0..1 (1 when the whole store sold nothing). */
export function webShare(r) {
  const all = +r?.total_sales, web = +r?.web_total_sales;
  if (!(all > 0) || !Number.isFinite(web)) return 1;
  return Math.min(1, Math.max(0, web / all));
}

/**
 * The online store overlay (overlayShopify with { web: true }): the same mapping as the whole-store overlay, from the
 * web_* columns, and the tracker's whole-store costs of each day scaled by webShare. Call it only on a range
 * webCovered says yes to (a day with no split reads as missing).
 */
function overlayWeb(piv, rows, from, to) {
  const by = Object.fromEntries((rows || []).map(r => [r.day, r]));
  const set = (m, d, v) => { (piv[m] ??= {})[d] = v; };
  const z = v => (v == null ? 0 : +v);
  for (let d = from; d <= to; d = addDay(d, 1)) {
    for (const m of SHOP_METRICS) if (piv[m]) delete piv[m][d];
    const r = by[d];
    if (!hasWeb(r)) continue;
    set('netSales', d, z(r.web_total_sales));
    set('totalSales', d, z(r.web_total_sales) + z(r.web_refunds));
    set('totalNetTaxes', d, z(r.web_taxes));
    set('totalTaxes', d, z(r.web_taxes));
    set('totalShippingPrice', d, z(r.web_shipping));
    set('totalNewGrossSales', d, z(r.web_gross_sales));
    set('totalRefunds', d, z(r.web_refunds));
    if (r.web_orders != null) set('totalOrders', d, +r.web_orders);
    if (r.web_new_orders != null) set('newCustomersOrders', d, +r.web_new_orders);   // not read: missing, never 0
    const k = webShare(r);
    for (const m of WEB_COST_METRICS) if (piv[m]?.[d] != null) piv[m][d] = piv[m][d] * k;
  }
  return piv;
}

const inList = (n, start) => Array.from({ length: n }, (_, i) => `?${i + start}`).join(',');

/**
 * Read what the switch needs for some brands: their Shopify days in [from, to], their setting and their time zone.
 * accts = [{ act_id, tz }] or brand ids (the time zone is then read). Two or three light reads, one after another;
 * a missing table (before the first sync) reads as no rows.
 */
export async function readShop(env, accts, from, to, { web = false } = {}) {
  const list = (accts || []).map(a => (typeof a === 'string' ? { act_id: a } : a)).filter(a => a && a.act_id);
  const acts = [...new Set(list.map(a => a.act_id))];
  const out = { rows: {}, modes: {}, tz: {} };
  if (!acts.length || !env?.DB) return out;
  for (const a of list) if (a.tz) out.tz[a.act_id] = a.tz;
  const q = cols => env.DB.prepare(
    `SELECT ${cols} FROM p_shop_daily WHERE act_id IN (${inList(acts.length, 3)}) AND day BETWEEN ?1 AND ?2`,
  ).bind(from, to, ...acts).all();
  /* The web columns are asked for only by a web caller, and a database without them yet (before the first sync after
     the deploy adds them) reads the whole-store columns as before: the web split is then simply not covered. */
  /* The days and the setting are read at the same time (2026-12-07); the time zone, when it is needed, after. */
  const [{ results: rows }, { results: sets }] = await Promise.all([
    web
      ? q(`${SHOP_COLS}, ${WEB_SHOP_COLS}`).catch(() => q(SHOP_COLS)).catch(() => ({ results: [] }))
      : q(SHOP_COLS).catch(() => ({ results: [] })),
    env.DB.prepare(`SELECT key, value FROM settings WHERE key IN (${inList(acts.length, 1)})`)
      .bind(...acts.map(storeSettingKey)).all().catch(() => ({ results: [] })),
  ]);
  for (const r of rows || []) (out.rows[r.act_id] ??= []).push(r);
  for (const s of sets || []) out.modes[s.key.slice('storeSource:'.length)] = storeMode(s.value);
  const noTz = acts.filter(a => !out.tz[a]);
  if (noTz.length && (rows || []).length) {
    const { results: tzs } = await env.DB.prepare(`SELECT act_id, tz FROM brand_accounts WHERE act_id IN (${inList(noTz.length, 1)})`)
      .bind(...noTz).all().catch(() => ({ results: [] }));
    for (const t of tzs || []) out.tz[t.act_id] = t.tz;
  }
  return out;
}

/**
 * The switch for many brands at once. pivs = { brand: pivot } (mutated where Shopify wins).
 * Returns { brand: decision }. opts.now for tests.
 */
export async function storeSwitchMany(env, accts, pivs, from, to, opts = {}) {
  const web = opts.web && opts.web.from && opts.web.to ? opts.web : null;
  const shop = opts.shop || await readShop(env, accts, from, to, { web: !!web });
  const out = {};
  for (const a of accts || []) {
    const act = typeof a === 'string' ? a : a.act_id;
    const tz = (typeof a === 'object' && a.tz) || shop.tz[act] || 'UTC';
    const d = decideStore(shop.modes[act], shop.rows[act] || [], from, to, { tz, now: opts.now ?? Date.now() });
    if (d.source === 'shopify') overlayShopify((pivs[act] ??= {}), shop.rows[act] || [], from, to);
    if (web) Object.assign(d, webStep(pivs, act, d, shop.rows[act] || [], web, tz));
    out[act] = d;
  }
  return out;
}

/* The online store step of the switch: the first of [web.from, web.to] and [web.or, web.to] that webCovered says yes
   to gets the web overlay, only when the whole-store decision is Shopify. Returns the keys the decision gains. */
function webStep(pivs, act, d, rows, web, tz = 'UTC') {
  const all = { scope: 'all', web: null, all_sales: null };
  if (d.source !== 'shopify') return all;
  const starts = [web.from, ...(web.or && web.or > web.from ? [web.or] : [])];
  const from = starts.find(f => webCovered(rows, f, web.to, { tz }));
  if (!from) return all;
  const by = Object.fromEntries(rows.map(r => [r.day, r]));
  const sales = {};
  for (let day = from; day <= web.to; day = addDay(day, 1)) {
    const r = by[day];
    if (r && r.total_sales != null) sales[day] = (+r.total_sales) - (+r.taxes || 0);
  }
  overlayShopify((pivs[act] ??= {}), rows, from, web.to, { web: true });
  return { scope: 'web', web: { from, to: web.to }, all_sales: sales };
}

/** The switch for one brand's pivot. acct = { act_id, tz } or a brand id. Returns the decision. */
export async function storeSwitch(env, acct, piv, from, to, opts = {}) {
  const act = typeof acct === 'string' ? acct : acct.act_id;
  return (await storeSwitchMany(env, [acct], { [act]: piv }, from, to, opts))[act];
}

/* Remember which source a pivot was built from, without adding a key anything iterates. */
const SOURCE = new WeakMap();
export const markSource = (piv, d) => { if (piv && typeof piv === 'object') SOURCE.set(piv, d); return piv; };
export const sourceOf = piv => (piv && SOURCE.get(piv)) || null;

/* What storeDaily reads from the tracker when Shopify does not cover the window. */
const TW_STORE = ['netSales', 'totalSales', 'totalNetTaxes', 'totalShippingPrice', 'totalRefunds', 'totalOrders', 'newCustomersOrders'];

/**
 * storeDaily(env, acct, from, to): the store's daily totals from the source the switch picks.
 * Returns { source, label, mode, days: [{ date, sales, total_sales, tax, shipping, refunds, orders, new_orders }] }.
 * sales = total sales minus tax. orders = paid orders when the source is Shopify, Triple Whale's count otherwise.
 */
export async function storeDaily(env, acct, from, to, opts = {}) {
  const act = typeof acct === 'string' ? acct : acct.act_id;
  const { results } = await env.DB.prepare(
    `SELECT date, metric, value FROM tw_daily WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3 AND metric IN (${inList(TW_STORE.length, 4)})`,
  ).bind(act, from, to, ...TW_STORE).all().catch(() => ({ results: [] }));
  const piv = {};
  for (const r of results || []) (piv[r.metric] ??= {})[r.date] = r.value;
  const d = await storeSwitch(env, acct, piv, from, to, opts);
  const days = [];
  for (let day = from; day <= to; day = addDay(day, 1)) {
    const total = piv.netSales?.[day] ?? piv.totalSales?.[day];
    if (total == null) continue;
    const tax = piv.totalNetTaxes?.[day] ?? 0;
    days.push({ date: day, sales: total - tax, total_sales: total, tax, shipping: piv.totalShippingPrice?.[day] ?? null,
      refunds: piv.totalRefunds?.[day] ?? null, orders: piv.totalOrders?.[day] ?? null, new_orders: piv.newCustomersOrders?.[day] ?? null });
  }
  /* scope: 'web' when opts.web was asked and the online store split covered it (webStep), else 'all'. */
  return { ...storeTag(d), mode: d.mode, scope: d.scope || 'all', days };
}

/* ---------- the online store split on a /api/client answer (2026-12-01, numbers audit NUM-1 and NUM-9) ----------
   Cole: Store sales, orders, AOV, new customers and Store MER are the ONLINE STORE (Shopify orders whose sourceName
   is 'web'), never Amazon, TikTok Shop or Whatnot orders a sync app writes into Shopify. /api/client keeps `sales`,
   `orders` and the rest as every channel (v5, the brief and the plan read them) and sends the online store figure of
   each beside it as `web_<key>` on every row, the totals, the month so far and every hour. v6 (metrics.js storeRead)
   swaps them in. A closed day's split is Shopify's own (overlayWeb, costs scaled by the web share of the day);
   today's live row and the hours of a day are the live figure scaled by the online store's share (web_est). The
   engine copy (engine/worker/src/metrics/storesource.js) holds the same pure helpers. */
export const WEB_ROW_KEYS = ['sales', 'total_sales', 'tax', 'net_sales', 'ship_rev', 'orders', 'new_orders', 'new_rev', 'ret_rev',
  'cogs', 'ship_cost', 'handling', 'fees', 'gross_profit', 'mer', 'amer', 'cm', 'margin', 'new_share'];
export const WEB_TOTAL_KEYS = [...WEB_ROW_KEYS, 'aov', 'new_aov', 'cac'];

/** Copy the online store figures of `web` onto `row` as web_<key> (mutates and returns row). est = an estimate. */
export function withWeb(row, web, keys = WEB_ROW_KEYS, est = false) {
  if (!row || !web) return row;
  for (const k of keys) row['web_' + k] = web[k] ?? null;
  if (est) row.web_est = true;
  return row;
}

/** A row read back with its online store figures in place of the whole store's (for totals over web rows). */
export function webView(row, keys = WEB_ROW_KEYS) {
  const o = { ...row };
  for (const k of keys) if (('web_' + k) in row) o[k] = row['web_' + k];
  return o;
}

/** The online store estimate of a live row (today): the row scaled by the online store's share of Shopify's own
    figures for the same day so far (shopRow, a p_shop_daily row with its web split). Null when there is no split. */
export function webEstimate(row, shopRow) {
  if (!row || !shopRow || shopRow.web_total_sales == null) return null;
  const k = webShare(shopRow);
  const part = (a, b) => (+b > 0 && Number.isFinite(+a) ? Math.min(1, Math.max(0, +a / +b)) : k);
  const ko = part(shopRow.web_orders, shopRow.orders), kn = part(shopRow.web_new_orders, shopRow.new_orders);
  const m = (v, f) => (v == null ? null : v * f);
  const sales = m(row.sales, k), gp = m(row.gross_profit, k), newRev = m(row.new_rev, k), spend = row.spend;
  return {
    sales, total_sales: m(row.total_sales, k), tax: m(row.tax, k), net_sales: m(row.net_sales, k), ship_rev: m(row.ship_rev, k),
    orders: row.orders == null ? null : Math.round(row.orders * ko), new_orders: row.new_orders == null ? null : Math.round(row.new_orders * kn),
    new_rev: newRev, ret_rev: m(row.ret_rev, k), cogs: m(row.cogs, k), ship_cost: m(row.ship_cost, k), handling: m(row.handling, k),
    fees: m(row.fees, k), gross_profit: gp, new_share: row.new_share ?? null,
    mer: spend ? sales / spend : null, amer: newRev != null && spend ? newRev / spend : null,
    cm: gp != null && spend != null ? gp - spend : null, margin: sales > 0 && gp != null ? gp / sales : null,
  };
}

/** The hours of a day with the online store figure on each (the day's web share of sales), marked as an estimate. */
export function webHours(hours, row) {
  if (!Array.isArray(hours) || !row || row.web_sales == null) return hours;
  const k = row.sales > 0 ? Math.min(1, Math.max(0, row.web_sales / row.sales)) : 1;
  /* the hours of a closed day are its measured online store total spread by the hourly shape: marked an estimate only
     when the day itself is one (today), so Yesterday never reads "today estimated" (review round 2) */
  return hours.map(h => ({ ...h, web_sales: h.sales == null ? null : h.sales * k, ...(row.web_est ? { web_est: true } : {}) }));
}

/** The first of `starts` from which every day to `to` has its online store split (webCovered), or null. */
export function webStart(rows, starts, to, tz = 'UTC') {
  return starts.find(f => f && f <= to && webCovered(rows, f, to, { tz })) || null;
}
