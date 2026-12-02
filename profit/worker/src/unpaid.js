/* Sales no ad platform was credited with (v7 Ads > All channels, 2026-12-02). GET /api/hub/sources?act=&from&to[&source=]
 * (hub.js). The paid rows of All channels come from /api/hub/paid?platform=all (Triple Whale's credit per ad, tw_ad_attr);
 * this read fills in the rest of Triple Whale's own All channels table: email, SMS, Shop app, organic and direct.
 *
 * How it is read:
 *  - An order counts here only when Triple Whale gave it NO paid ad touch under last platform click (no tw_order_touch
 *    row for the order and model lastPlatformClick) and its own last click source (tw_orders.source) is not an ad
 *    platform. So no order is in a paid row and here at once, and the table can add a paid row and these rows.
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
const PAID = /^(meta|facebook|instagram)|google|youtube|tiktok|pinterest|snapchat|reddit|microsoft|bing|applovin|taboola|outbrain|criteo/;

const num = v => (v == null || !isFinite(+v) ? 0 : +v);
/** tw_orders.source as one key: lower case, trimmed, 40 characters at most; empty is 'organic'. */
export const sourceKey = raw => String(raw == null ? '' : raw).trim().toLowerCase().slice(0, 40) || 'organic';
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

/** The window: at most SOURCES_MAX_DAYS, the last days kept. w: { from, to, span }. */
export function sourcesWindow(w, addDays) {
  if (!(w.span > SOURCES_MAX_DAYS)) return { from: w.from, to: w.to, cut: null };
  return { from: addDays(w.to, -(SOURCES_MAX_DAYS - 1)), to: w.to, cut: { asked_from: w.from, days: SOURCES_MAX_DAYS } };
}

/* The reads (hub.js). No paid touch under last platform click, grouped by the order's own source. */
export const UNPAID_SQL = `SELECT o.source, COUNT(*) n, SUM(o.total) rev FROM tw_orders o
  WHERE o.act_id = ?1 AND o.date BETWEEN ?2 AND ?3 AND o.total > 0
    AND NOT EXISTS (SELECT 1 FROM tw_order_touch t WHERE t.act_id = o.act_id AND t.order_id = o.order_id AND t.model = '${SOURCES_MODEL}')
  GROUP BY o.source`;
export const UNPAID_LIST_SQL = `SELECT o.date, o.total, CASE WHEN o.customer_id IS NULL THEN NULL ELSE
    (SELECT COUNT(*) FROM tw_orders p WHERE p.act_id = o.act_id AND p.customer_id = o.customer_id AND p.date < o.date) END prior
  FROM tw_orders o
  WHERE o.act_id = ?1 AND o.date BETWEEN ?2 AND ?3 AND o.total > 0 AND COALESCE(NULLIF(LOWER(TRIM(o.source)), ''), 'organic') = ?4
    AND NOT EXISTS (SELECT 1 FROM tw_order_touch t WHERE t.act_id = o.act_id AND t.order_id = o.order_id AND t.model = '${SOURCES_MODEL}')
  ORDER BY o.date DESC LIMIT 100`;
