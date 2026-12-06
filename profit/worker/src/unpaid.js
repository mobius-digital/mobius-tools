/* Sales no ad platform was credited with (v7 Ads > All channels, 2026-12-02). GET /api/hub/sources?act=&from&to[&source=]
 * (hub.js). The paid rows of All channels come from /api/hub/paid?platform=all (Triple Whale's credit per ad, tw_ad_attr);
 * this read fills in the rest of Triple Whale's own All channels table: email, SMS, Shop app, organic and direct.
 *
 * How it is read:
 *  - An order counts here only when Triple Whale gave it NO touch under last platform click on a platform that has a
 *    paid row (tw_order_touch, model lastPlatformClick, platform meta, google, tiktok, pinterest or snapchat) and its own last click
 *    source (tw_orders.source) is not one of those platforms. So no order is in a paid row and here at once, and an order
 *    credited only to a platform with no paid row (YouTube, an "other ads" source) lands here under its own source.
 *  - The window starts no earlier than the brand's first last platform click touch (the touch backfill walks back a
 *    slice a night): before that every order would read as unpaid. The answer's `cut` says where it starts.
 *  - The source is the order's own last platform click source as Triple Whale names it (klaviyo, attentive, shop_app,
 *    postpilot...), lower case; an order Triple Whale gave no source is 'organic' (organic, direct and not attributed
 *    together: the sync keeps no finer split).
 *  - Revenue is the order total Triple Whale sends (tw_orders.total), the same figure the paid rows' revenue is made of.
 *  - Last platform click only: Locus keeps one source per order, so a first click or linear table has no unpaid rows.
 *  - With &source=, `list`: the newest 100 orders of that source (date, total, new customer), never a customer or order id.
 *
 * unpaidFrom and listFrom are pure (tested in test-unpaid.mjs); hub.js does the reads. */

export const SOURCES_MAX_DAYS = 92;
export const SOURCES_MODEL = 'lastPlatformClick';
/* The platforms that have a paid row on All channels (hub.js channelRows). Anchored: an order whose own source is a
   platform with no paid row (YouTube, Bing, Reddit...) or a word that only contains one is an unpaid row.
   Snapchat (2026-12-02) has a paid row now (its spend from Triple Whale), so its orders leave the unpaid rows. Triple
   Whale files Snapchat touches under the raw source ('snapchat-ads'), so a touch is matched by prefix. */
export const PAID_PLATFORMS = ['meta', 'google', 'tiktok', 'pinterest', 'snapchat'];
const PAID = /^(meta|facebook|instagram|google|tiktok|pinterest|snapchat)(\b|[-_ ]|ads?\b|$)/;
const PAID_IN = PAID_PLATFORMS.filter(p => p !== 'snapchat').map(p => `'${p}'`).join(',');
export const PAID_TOUCH = `(t.platform IN (${PAID_IN}) OR t.platform LIKE 'snapchat%')`;

const num = v => (v == null || !isFinite(+v) ? 0 : +v);
/** tw_orders.source as one key: lower case, trimmed, 40 characters at most; empty is 'organic'. A Shopify app's untemplated
    source name ('{{Site Source Name}}', seen live on Lucky 2026-12-02) is 'other_app' (the page says "Other app"). */
export const OTHER_APP = 'other_app';
const TEMPLATED = /\{\{|\}\}/;
export const sourceKey = raw => { const s = String(raw == null ? '' : raw).trim().toLowerCase(); return TEMPLATED.test(s) ? OTHER_APP : s.slice(0, 40) || 'organic'; };
/* The same key in SQL (the drill-in's &source= match). */
export const SOURCE_KEY_SQL = `CASE WHEN o.source LIKE '%{{%' OR o.source LIKE '%}}%' THEN '${'other_app'}' ELSE COALESCE(NULLIF(SUBSTR(LOWER(TRIM(o.source)), 1, 40), ''), 'organic') END`;
/** True for a source that is an ad platform (its orders belong to the paid rows, never here). */
export const isPaidSource = raw => PAID.test(sourceKey(raw));

/** Rows { source, n, rev } (one per raw source) -> { model, sources: [{ source, orders, revenue }], orders, revenue }.
    Paid sources are dropped, keys that fold to the same name are added together, biggest revenue first. */
export function unpaidFrom(rows, { act_id = null, from = null, to = null, cut = null } = {}) {
  const by = new Map();
  for (const r of rows || []) {
    if (!r || isPaidSource(r.source)) continue;
    const k = sourceKey(r.source);
    const x = by.get(k) || { source: k, orders: 0, revenue: 0 };
    x.orders += num(r.n); x.revenue += num(r.rev);
    by.set(k, x);
  }
  const sources = [...by.values()].filter(x => x.orders > 0).map(x => ({ ...x, revenue: Math.round(x.revenue * 100) / 100 }))
    .sort((a, b) => b.revenue - a.revenue || a.source.localeCompare(b.source));
  return { act_id, from, to, model: SOURCES_MODEL, sources, cut,
    orders: sources.reduce((t, x) => t + x.orders, 0), revenue: Math.round(sources.reduce((t, x) => t + x.revenue, 0) * 100) / 100 };
}

/** One source's newest orders: rows { date, total, prior } -> [{ date, total, new }]. prior: earlier orders of the
    same customer (null when the order has no customer). */
export function listFrom(rows) {
  return (rows || []).map(r => ({ date: r.date, total: Math.round(num(r.total) * 100) / 100, new: r.prior == null ? null : !num(r.prior) }));
}

/** The window: at most SOURCES_MAX_DAYS, the last days kept, and never before `first`, the brand's first last platform
    click touch (null: none kept yet, the whole window reads as unpaid, so it is cut to nothing). w: { from, to, span }.
    -> { from, to, cut: null | { asked_from, from, why: 'days' | 'touches' } } */
export function sourcesWindow(w, addDays, first) {
  let from = w.from, why = null;
  if (w.span > SOURCES_MAX_DAYS) { from = addDays(w.to, -(SOURCES_MAX_DAYS - 1)); why = 'days'; }
  if (first === null) return { from: w.to, to: w.to, cut: { asked_from: w.from, from: null, why: 'touches' }, empty: true };
  if (first && first > from) { from = first; why = 'touches'; }
  if (from > w.to) return { from: w.to, to: w.to, cut: { asked_from: w.from, from: null, why: 'touches' }, empty: true };
  return { from, to: w.to, cut: why ? { asked_from: w.from, from, why } : null };
}
export const FIRST_TOUCH_SQL = `SELECT MIN(date) d FROM tw_order_touch WHERE act_id = ?1 AND model = '${'lastPlatformClick'}'`;

/* The reads (hub.js). No paid touch under last platform click, grouped by the order's own source. */
export const UNPAID_SQL = `SELECT o.source, COUNT(*) n, SUM(o.total) rev FROM tw_orders o
  WHERE o.act_id = ?1 AND o.date BETWEEN ?2 AND ?3 AND o.total > 0
    AND NOT EXISTS (SELECT 1 FROM tw_order_touch t WHERE t.act_id = o.act_id AND t.order_id = o.order_id AND t.model = '${SOURCES_MODEL}' AND ${PAID_TOUCH})
  GROUP BY o.source`;
export const UNPAID_LIST_SQL = `SELECT o.date, o.total, CASE WHEN o.customer_id IS NULL THEN NULL ELSE
    (SELECT COUNT(*) FROM tw_orders p WHERE p.act_id = o.act_id AND p.customer_id = o.customer_id AND p.date < o.date) END prior
  FROM tw_orders o
  WHERE o.act_id = ?1 AND o.date BETWEEN ?2 AND ?3 AND o.total > 0 AND ${SOURCE_KEY_SQL} = ?4
    AND NOT EXISTS (SELECT 1 FROM tw_order_touch t WHERE t.act_id = o.act_id AND t.order_id = o.order_id AND t.model = '${SOURCES_MODEL}' AND ${PAID_TOUCH})
  ORDER BY o.date DESC LIMIT 100`;
