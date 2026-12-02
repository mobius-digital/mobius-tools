/* Each order with its click path (v7 Ads > Orders, 2026-12-02). Triple Whale's Attribution > Live Orders and its order
 * journey, Hyros and Northbeam's order lookup: the newest orders, the channels each touched, and one order's touches in
 * time order with the one that got the credit.
 *
 *   GET /api/hub/orders-paths?act=&from&to[&limit][&cursor][&channel][&who=new|returning][&q=]   (hub.js)
 *   GET /api/hub/order-path?act=&order=[&model=]
 *
 * Where it comes from:
 *  - The orders: tw_orders (Triple Whale's journeys: the order id, day, total, the products' ids, the order's own last
 *    platform click source). New or returning: an earlier paying order of the same customer in tw_orders.
 *  - The touches: tw_order_touch. Model linearAll holds EVERY paid ad click on the journey (paths.js), so it is the
 *    timeline; the rows of the picked model (touchModel) are the credit. A touch's day is click_date (the sync keeps a
 *    day, not a time). Email, SMS and organic are never touches: they are the order's own source, shown as the last
 *    step when it is not an ad platform.
 *  - The order number as Shopify shows it (#1234), the time and the landing page: p_shop_orders (the store's order
 *    webhooks), when Locus has the order; otherwise the Shopify order id. Locus's own pixel touches (lc_touch) add a
 *    landing page per ad click when they exist.
 *  - Names: Meta's ads, meta_adsets and meta_campaigns. Locus keeps no Google, TikTok or Snapchat ad names.
 *
 * Privacy: never a customer id, name, email, phone or address. An order is its number, day, total and "New customer" or
 * "Returning". Bounded: at most ORDERS_MAX_DAYS, LIST_MAX orders a page (keyset cursor), TOUCH_MAX touches an order.
 *
 * The pure parts (listSql, listFrom, pathFrom, cursorOf) are tested in test-orderpaths.mjs; hub.js does the reads. */

import { sourceKey, isPaidSource, SOURCE_KEY_SQL } from './unpaid.js';

export const ORDERS_MAX_DAYS = 92;
export const LIST_DEFAULT = 25, LIST_MAX = 50, TOUCH_MAX = 60;
export const TIMELINE_MODEL = 'linearAll';

/* The channels a touch or a source can be: the id the page draws a logo for. */
const PLATFORM_OF = [[/^(meta|facebook|instagram|fb\b|fb[-_])/, 'meta'], [/^(google|youtube)/, 'google'], [/^tiktok/, 'tiktok'], [/^pinterest/, 'pinterest'], [/^snapchat/, 'snapchat'],
  [/^(bing|microsoft)/, 'microsoft'], [/^reddit/, 'reddit'], [/^applovin/, 'applovin']];
/* Triple Whale's words for "no source we can name" (live on Lucky, 2026-12-02): one channel, Organic, never a logo of
   its own reading "Excluded" or "Non Attributed". */
export const ORGANIC_KEYS = ['organic', 'organic_and_social', 'excluded', 'direct', 'non-attributed', 'non_attributed', 'not-attributed', 'not_attributed', 'none', '(direct)'];
const unpaidOf = raw => { const k = sourceKey(raw); return ORGANIC_KEYS.includes(k) ? 'organic' : k; };
/** A touch's platform (tw_order_touch.platform) as one channel id. linearAll also carries unpaid touches (shop_app,
    klaviyo, attentive, copytopasteboard, redo, influencers, '{{site_source_name}}'): those keep their own key. */
export function channelOfTouch(platform) {
  const s = String(platform || '').trim().toLowerCase();
  if (!s) return 'meta';                                   // Meta's old rows carry no platform (attrMany reads NULL as Meta)
  for (const [re, id] of PLATFORM_OF) if (re.test(s)) return id;
  return unpaidOf(s);
}
/** An order's own source (tw_orders.source) as one channel id: an ad platform's id, or the unpaid key. */
export function channelOfSource(source) {
  const k = sourceKey(source);
  if (isPaidSource(k)) return channelOfTouch(k);
  return unpaidOf(k);
}
/** True for an ad platform's channel id (a click), false for an unpaid one (a visit). */
export const isAdChannel = id => ['meta', 'google', 'tiktok', 'pinterest', 'snapchat', 'microsoft', 'reddit', 'applovin'].includes(id);
export const PAID_CHANNELS = ['meta', 'google', 'tiktok', 'pinterest', 'snapchat'];
const PLAT_SQL = { meta: `(t.platform = 'meta' OR t.platform IS NULL OR t.platform LIKE 'fb-%')`, google: `t.platform = 'google'`, tiktok: `t.platform = 'tiktok'`, pinterest: `t.platform = 'pinterest'`, snapchat: `t.platform LIKE 'snapchat%'` };
const SRC_SQL = { meta: `(LOWER(o.source) LIKE 'meta%' OR LOWER(o.source) LIKE 'facebook%' OR LOWER(o.source) LIKE 'instagram%')`, google: `LOWER(o.source) LIKE 'google%'`,
  tiktok: `LOWER(o.source) LIKE 'tiktok%'`, pinterest: `LOWER(o.source) LIKE 'pinterest%'`, snapchat: `LOWER(o.source) LIKE 'snapchat%'` };

const num = v => (v == null || !isFinite(+v) ? 0 : +v);
const r2 = v => Math.round(num(v) * 100) / 100;
const ID = /^[\w:.-]{1,64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The window: at most ORDERS_MAX_DAYS, the last days kept. w: { from, to, span }. -> { from, to, cut } */
export function ordersWindow(w, addDays) {
  if (!(w.span > ORDERS_MAX_DAYS)) return { from: w.from, to: w.to, cut: null };
  return { from: addDays(w.to, -(ORDERS_MAX_DAYS - 1)), to: w.to, cut: { asked_from: w.from, days: ORDERS_MAX_DAYS } };
}

/** The next page's cursor from the last order shown, and back. 'YYYY-MM-DD~orderId'. */
export const cursorOf = o => (o ? `${o.date}~${o.order_id}` : null);
export function parseCursor(c) {
  const m = /^(\d{4}-\d{2}-\d{2})~([\w:.-]{1,64})$/.exec(String(c || ''));
  return m ? { date: m[1], id: m[2] } : null;
}
/** What the page asked for, cleaned: { limit, cursor, channel, who, q } (anything unknown is dropped). */
export function askOf(params) {
  const get = k => (params.get(k) || '').trim();
  const lim = Math.floor(+get('limit') || LIST_DEFAULT);
  const ch = get('channel').toLowerCase();
  const q = get('q').replace(/^#/, '').replace(/[^\w.-]/g, '').slice(0, 40);
  return { limit: Math.max(1, Math.min(LIST_MAX, lim)), cursor: parseCursor(get('cursor')), channel: /^[a-z0-9_-]{1,40}$/.test(ch) ? ch : null,
    who: ['new', 'returning'].includes(get('who')) ? get('who') : null, q: q || null };
}

const PRIOR = `(SELECT COUNT(*) FROM tw_orders p WHERE p.act_id = o.act_id AND p.customer_id = o.customer_id AND p.date < o.date)`;
/** The list query for one page. Binds: ?1 act, ?2 from, ?3 to, then the asks in order. A search (q) looks across the
    brand's whole order history (by Shopify order id or by the order number when Locus has it), still one page. */
export function listSql(ask, { names = true } = {}) {
  const where = ['o.act_id = ?1', 'o.total > 0'], binds = [];
  const bind = v => { binds.push(v); return `?${binds.length + 3}`; };
  if (ask.q) {
    const a = bind(ask.q), b = bind('#' + ask.q);
    where.push(names ? `(o.order_id = ${a} OR o.order_id IN (SELECT s.order_id FROM p_shop_orders s WHERE s.act_id = o.act_id AND (s.order_number = ${b} OR s.order_number = ${a})))` : `o.order_id = ${a}`);
  } else where.push('o.date BETWEEN ?2 AND ?3');
  if (ask.cursor) { const d = bind(ask.cursor.date), i = bind(ask.cursor.id); where.push(`(o.date < ${d} OR (o.date = ${d} AND o.order_id < ${i}))`); }
  if (ask.who === 'new') where.push(`o.customer_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM tw_orders p WHERE p.act_id = o.act_id AND p.customer_id = o.customer_id AND p.date < o.date)`);
  if (ask.who === 'returning') where.push(`EXISTS (SELECT 1 FROM tw_orders p WHERE p.act_id = o.act_id AND p.customer_id = o.customer_id AND p.date < o.date)`);
  if (ask.channel && PLAT_SQL[ask.channel]) where.push(`(EXISTS (SELECT 1 FROM tw_order_touch t WHERE t.act_id = o.act_id AND t.order_id = o.order_id AND t.model = '${TIMELINE_MODEL}' AND ${PLAT_SQL[ask.channel]}) OR ${SRC_SQL[ask.channel]})`);
  else if (ask.channel) {
    /* an unpaid channel: the order's own source, or an unpaid touch on its journey; Organic folds Triple Whale's words */
    const keys = ask.channel === 'organic' ? ORGANIC_KEYS : [ask.channel];
    const ins = keys.map(k => bind(k)).join(', ');
    const touchKey = `CASE WHEN t.platform LIKE '%{{%' OR t.platform LIKE '%}}%' THEN 'other_app' ELSE LOWER(TRIM(t.platform)) END`;
    where.push(`(${SOURCE_KEY_SQL} IN (${ins}) OR EXISTS (SELECT 1 FROM tw_order_touch t WHERE t.act_id = o.act_id AND t.order_id = o.order_id AND t.model = '${TIMELINE_MODEL}' AND ${touchKey} IN (${ins})))`);
  }
  const sql = `SELECT o.order_id, o.date, o.total, o.source, o.products_json, CASE WHEN o.customer_id IS NULL THEN NULL ELSE ${PRIOR} END prior
  FROM tw_orders o WHERE ${where.join(' AND ')} ORDER BY o.date DESC, o.order_id DESC LIMIT ${ask.limit + 1}`;
  return { sql, binds };
}
/** The touches of a page of orders (linearAll and the picked model). Binds: ?1 act, ?2 model, then the ids. */
export const touchesSql = n => `SELECT order_id, model, platform, ad_id, click_date, weight FROM tw_order_touch
  WHERE act_id = ?1 AND model IN ('${TIMELINE_MODEL}', ?2) AND order_id IN (${Array.from({ length: n }, (_, i) => `?${i + 3}`).join(',')})`;
/** The order numbers and times Locus has from the store's webhooks. Binds: ?1 act, then the ids. */
export const namesSql = n => `SELECT order_id, order_number, created_at, landing_path FROM p_shop_orders
  WHERE act_id = ?1 AND order_id IN (${Array.from({ length: n }, (_, i) => `?${i + 2}`).join(',')})`;

const productCount = j => { try { const a = JSON.parse(j || '[]'); return Array.isArray(a) ? a.length : 0; } catch { return 0; } };
const newOf = prior => (prior == null ? null : !num(prior));
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** One page: rows (listSql), touches (touchesSql), names (namesSql) -> { orders, next }. Each order: { order_id, name,
    date, time, total, products, new, channels: [id] (first touched first, the order's own unpaid source last), clicks,
    credited: [id] }. Never a customer id. */
export function listFrom(rows, touches, names, { limit = LIST_DEFAULT, model = 'lastPlatformClick' } = {}) {
  const page = (rows || []).slice(0, limit);
  const more = (rows || []).length > limit;
  const byOrder = new Map(), nameOf = new Map();
  for (const t of touches || []) { if (!byOrder.has(t.order_id)) byOrder.set(t.order_id, []); byOrder.get(t.order_id).push(t); }
  for (const n of names || []) nameOf.set(String(n.order_id), n);
  const orders = page.map(o => {
    const ts = byOrder.get(o.order_id) || [];
    const path = ts.filter(t => t.model === TIMELINE_MODEL).sort((a, b) => cmp(a.click_date || '', b.click_date || '') || cmp(channelOfTouch(a.platform), channelOfTouch(b.platform)));
    const channels = [];
    for (const t of path) { const c = channelOfTouch(t.platform); if (!channels.includes(c)) channels.push(c); }
    const own = channelOfSource(o.source);
    if (!channels.includes(own) && !PAID_CHANNELS.includes(own)) channels.push(own);
    else if (!channels.length) channels.push(own);
    const credited = [...new Set(ts.filter(t => t.model === model).map(t => channelOfTouch(t.platform)))];
    if (!credited.length && model === 'lastPlatformClick' && !PAID_CHANNELS.includes(own)) credited.push(own);
    const nm = nameOf.get(String(o.order_id));
    return { order_id: String(o.order_id), name: nm && nm.order_number ? String(nm.order_number) : null, date: o.date, time: nm && nm.created_at ? String(nm.created_at) : null,
      total: r2(o.total), products: productCount(o.products_json), new: newOf(o.prior), channels, clicks: path.length, credited };
  });
  return { orders, next: more ? cursorOf(page[page.length - 1]) : null };
}

/** Days from a click to the order ("3 days before"), counted on the store's calendar: both days are the store's own
    dates (Triple Whale's click_date and order date are in the shop's time zone, and a Shopify created_at carries the
    store's offset, so its date part is the store's day). Noon UTC on each side keeps a daylight saving change out. */
export const storeDay = (createdAt, fallback) => (/^\d{4}-\d{2}-\d{2}T/.test(String(createdAt || '')) ? String(createdAt).slice(0, 10) : fallback);
export function daysBefore(clickDay, orderDay) {
  if (!DAY.test(String(clickDay || '')) || !DAY.test(String(orderDay || ''))) return null;
  return Math.round((Date.parse(orderDay + 'T12:00:00Z') - Date.parse(clickDay + 'T12:00:00Z')) / 864e5);
}

/** A touch's ad key as words when it is no real ad id (hub.js adKeyName and twattr.js `<platform>:(no ad)`). */
export function noAdWords(id) {
  const s = String(id ?? '');
  if (s.startsWith('cmp:')) return 'Campaign ' + s.slice(4) + ', no ad id';
  if (/^plat:|:\(no ad\)$/.test(s) || s === '') return 'No ad id';
  return null;
}

/**
 * One order's click path. o: the tw_orders row (with prior); touches: every tw_order_touch row of the order (no lc:);
 * names: { ads: { id: { name, adset_id, campaign_id } }, adsets: { id: name }, campaigns: { id: name } }; shop: the
 * p_shop_orders row or null; lc: lc_touch rows (Locus's own pixel) or []. model: the touch model the credit is read on.
 * -> { order, steps: [...], credited_model, note } with steps oldest first and the order's own unpaid source last.
 */
export function pathFrom(o, touches, { names = {}, shop = null, lc = [], model = 'lastPlatformClick' } = {}) {
  if (!o) return null;
  const all = (touches || []).filter(t => t && !String(t.model || '').startsWith('lc:'));
  let line = all.filter(t => t.model === TIMELINE_MODEL);
  if (!line.length) {                                      // no linearAll rows: every model's touches, once each
    const seen = new Set();
    line = all.filter(t => { const k = `${t.platform}|${t.ad_id}|${t.click_date}`; if (seen.has(k)) return false; seen.add(k); return true; });
  }
  const cred = new Map();
  for (const t of all) if (t.model === model) cred.set(`${channelOfTouch(t.platform)}|${t.ad_id}`, num(t.weight) || 1);
  line = line.slice().sort((a, b) => cmp(a.click_date || '', b.click_date || '') || cmp(channelOfTouch(a.platform), channelOfTouch(b.platform)) || cmp(String(a.ad_id), String(b.ad_id))).slice(0, TOUCH_MAX);
  const ads = names.ads || {}, sets = names.adsets || {}, camps = names.campaigns || {};
  const lcByAd = new Map();
  for (const x of lc || []) if (x && x.ad_id && x.landing_path && !lcByAd.has(String(x.ad_id))) lcByAd.set(String(x.ad_id), x.landing_path);
  const orderDay = storeDay(shop && shop.created_at, o.date);
  const steps = line.map(t => {
    const channel = channelOfTouch(t.platform), id = String(t.ad_id ?? '');
    const paid = isAdChannel(channel);
    const ad = paid ? ads[id] || null : null, no = paid ? noAdWords(id) : null;
    const w = cred.get(`${channel}|${t.ad_id}`);
    return { kind: paid ? 'click' : 'visit', channel, day: t.click_date || null, days_before: daysBefore(t.click_date, orderDay),
      ad_id: !paid || no ? null : id, ad: ad ? ad.name || null : no, adset: ad && ad.adset_id ? sets[ad.adset_id] || null : null, campaign: ad && ad.campaign_id ? camps[ad.campaign_id] || null : null,
      landing: lcByAd.get(id) || null, credited: w != null, share: w != null && w < 0.999 ? Math.round(w * 1000) / 1000 : null };
  });
  const own = channelOfSource(o.source);
  const last = steps[steps.length - 1];
  if (last && last.channel === own) {
    /* the order's own source is the last touch already: that step is the one, credited on last click when nothing else is */
    if (!cred.size && model === 'lastPlatformClick') last.credited = true;
  } else if (!PAID_CHANNELS.includes(own)) {
    const credited = !cred.size && model === 'lastPlatformClick';
    steps.push({ kind: 'source', channel: own, day: null, days_before: null, ad_id: null, ad: null, adset: null, campaign: null, landing: null, credited, share: null });
  }
  return {
    order: { order_id: String(o.order_id), name: shop && shop.order_number ? String(shop.order_number) : null, date: o.date, time: shop && shop.created_at ? String(shop.created_at) : null,
      total: r2(o.total), currency: o.currency || null, products: productCount(o.products_json), new: newOf(o.prior), landing: shop && shop.landing_path ? String(shop.landing_path) : null },
    steps, credited_model: model, capped: (touches || []).filter(t => t.model === TIMELINE_MODEL).length > TOUCH_MAX,
    note: steps.length ? null : 'No ad clicks and no source for this order in Triple Whale.',
  };
}

/** The order lookup: by Shopify order id or the order number (#1234). Binds ?1 act, ?2 the id, ?3 '#'+id. */
export const ORDER_SQL = `SELECT o.order_id, o.date, o.total, o.currency, o.source, o.products_json, CASE WHEN o.customer_id IS NULL THEN NULL ELSE ${PRIOR} END prior
  FROM tw_orders o WHERE o.act_id = ?1 AND o.order_id = ?2 LIMIT 1`;
export const ORDER_BY_NAME_SQL = `SELECT order_id FROM p_shop_orders WHERE act_id = ?1 AND (order_number = ?2 OR order_number = ?3) LIMIT 1`;
export const ORDER_TOUCHES_SQL = `SELECT model, platform, ad_id, click_date, weight FROM tw_order_touch WHERE act_id = ?1 AND order_id = ?2 AND model NOT LIKE 'lc:%' LIMIT 400`;
export const ORDER_SHOP_SQL = `SELECT order_number, created_at, landing_path FROM p_shop_orders WHERE act_id = ?1 AND order_id = ?2 LIMIT 1`;
export const ORDER_LC_SQL = `SELECT ad_id, landing_path FROM lc_touch WHERE act_id = ?1 AND order_id = ?2 ORDER BY seq LIMIT 60`;
export const cleanOrder = v => { const s = String(v || '').trim().replace(/^#/, ''); return ID.test(s) ? s : null; };

/* The index the list reads on (2026-12-02): tw_orders is read by brand and day. account-health creates tw_orders and
   adds the same index (worker.js ensureTwOrders, schema.sql); this keeps a reader from waiting on that deploy. */
export const ORDERS_INDEX_SQL = `CREATE INDEX IF NOT EXISTS tw_orders_act_date ON tw_orders (act_id, date)`;
const INDEXED = new WeakSet();
export async function ensureOrdersIndex(env) {
  if (!env?.DB || INDEXED.has(env.DB)) return;
  await env.DB.prepare(ORDERS_INDEX_SQL).run().then(() => INDEXED.add(env.DB), () => {});
}
