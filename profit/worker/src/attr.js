/**
 * THE ORDER JOIN, READ BY THE TEAM (own tracking PR 3, 2026-12-01). Pure reads of the shared D1: lc_order and lc_touch
 * are written by the locus-track worker (track/worker/src/join.js), lc_journey by shopjourney.js, p_shop_orders by the
 * order webhooks. No CREATE or ALTER here: before the first join the tables are missing, which reads as no rows.
 *
 *   attrOrder(env, act, order)          GET /api/attr/order: the order, its touches oldest first, join_via.
 *   attrCoverage(env, act, from, to)    GET /api/attr/coverage: per day, web orders, joined, by source (via),
 *                                       cross device, no touch. act 'all' (team): one line per brand for the window.
 *   pixelList(env, accounts)            GET /api/shopify/pixel?act=all: every brand with a store, the pixel state.
 * The engine forwards the two attr reads here (engine/worker/src/store/routes.js, /pw/api/attr/order and /coverage).
 */
import { pixelScopesOk } from './shoppixel.js';

export const VIAS = ['pixel', 'checkout_token', 'cart_attr', 'person', 'shopify_journey', 'landing_site', 'none'];
const rows = p => p.then(r => r.results || [], () => []);

/** One joined order of one brand. -> { act, order, touches, join_via } or null when the brand has no such order. */
export async function attrOrder(env, act, orderId) {
  const id = String(orderId || '').replace(/^gid:\/\/shopify\/Order\//, '');
  if (!/^\d{1,20}$/.test(id)) return null;
  const o = await env.DB.prepare(
    `SELECT o.shop, o.order_id, o.act_id, o.created_at, o.total, o.currency, o.source_name, o.landing_path,
            l.day, l.created_ms, l.new_customer, l.join_via, l.touches, l.paid_touches, l.cross_device, l.joined_at
       FROM p_shop_orders o LEFT JOIN lc_order l ON l.shop = o.shop AND l.order_id = o.order_id
      WHERE o.act_id = ?1 AND o.order_id = ?2 LIMIT 1`).bind(act, id).first().catch(() => null);
  if (!o) return null;
  const touches = await rows(env.DB.prepare(
    `SELECT seq, at_ms, via, kind, channel, platform, campaign_id, adset_id, ad_id, click_id_type, utm_source, utm_medium,
            utm_campaign, utm_content, utm_term, landing_path, cross_device
       FROM lc_touch WHERE shop = ?1 AND order_id = ?2 ORDER BY seq`).bind(o.shop, id).all());
  const { shop, ...order } = o;
  return { act, order, touches, join_via: o.join_via || null, joined: !!o.joined_at };
}

const emptyVia = () => Object.fromEntries(VIAS.map(v => [v, 0]));
const dayAfter = d => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
/** Per day for one brand, or per brand for act 'all'. Days are the store's own day (the order's created_at date).
 *  joined = an lc_order row whose join_via is not 'none' (review 14). The window is created_at >= from AND < the day
 *  after to, so one brand reads p_shop_orders_act_idx (act_id, created_at); act=all still walks every web order of
 *  the window (one row per brand, team only). */
export async function attrCoverage(env, act, from, to) {
  const all = act === 'all';
  const res = await rows(env.DB.prepare(
    `SELECT ${all ? 'o.act_id' : 'substr(o.created_at, 1, 10)'} AS k, COUNT(*) AS web_orders,
            SUM(CASE WHEN l.order_id IS NOT NULL AND COALESCE(l.join_via, 'none') <> 'none' THEN 1 ELSE 0 END) AS joined,
            SUM(CASE WHEN l.order_id IS NULL OR l.touches = 0 THEN 1 ELSE 0 END) AS no_touch,
            SUM(COALESCE(l.cross_device, 0)) AS cross_device, SUM(CASE WHEN l.paid_touches > 0 THEN 1 ELSE 0 END) AS with_paid,
            ${VIAS.map(v => `SUM(CASE WHEN l.join_via = '${v}' THEN 1 ELSE 0 END) AS via_${v}`).join(', ')}
       FROM p_shop_orders o LEFT JOIN lc_order l ON l.shop = o.shop AND l.order_id = o.order_id
      WHERE ${all ? 'o.act_id IS NOT NULL' : 'o.act_id = ?3'} AND o.source_name = 'web' AND o.test = 0
        AND o.created_at >= ?1 AND o.created_at < ?2
      GROUP BY k ORDER BY k`).bind(from, dayAfter(to), ...(all ? [] : [act])).all());
  const line = r => {
    const via = emptyVia();
    for (const v of VIAS) via[v] = Number(r['via_' + v]) || 0;
    return { web_orders: Number(r.web_orders) || 0, joined: Number(r.joined) || 0, no_touch: Number(r.no_touch) || 0,
      cross_device: Number(r.cross_device) || 0, with_paid: Number(r.with_paid) || 0, via };
  };
  const total = { web_orders: 0, joined: 0, no_touch: 0, cross_device: 0, with_paid: 0, via: emptyVia() };
  const out = res.map(r => {
    const l = line(r);
    for (const k of ['web_orders', 'joined', 'no_touch', 'cross_device', 'with_paid']) total[k] += l[k];
    for (const v of VIAS) total.via[v] += l.via[v];
    return all ? { act_id: r.k, ...l } : { day: r.k, ...l };
  });
  /* No total across brands for 'all': a teammate limited to some brands gets the rows filtered by act_id, a sum would not be. */
  return all ? { act: 'all', from, to, brands: out } : { act, from, to, days: out, total };
}

/** Every brand with a connected store and its pixel state, from D1 only (no Shopify call). */
export async function pixelList(env, accounts = []) {
  const shops = await rows(env.DB.prepare(`SELECT shop, act_id, scopes FROM p_shopify WHERE act_id IS NOT NULL AND uninstalled_at IS NULL AND access_token <> '' ORDER BY installed_at DESC`).all());
  const px = await rows(env.DB.prepare(`SELECT shop, enabled, pixel_id, email_match, last_event_at, events_24h, embed_seen_at FROM p_lc_shop`).all());
  const pxBy = Object.fromEntries(px.map(r => [r.shop, r]));
  const name = Object.fromEntries(accounts.map(a => [a.act_id, a.name]));
  const seen = new Set();
  const out = [];
  for (const s of shops) {
    if (seen.has(s.act_id)) continue;   // the newest store of a brand, as the one-brand route reads it
    seen.add(s.act_id);
    const r = pxBy[s.shop] || null;
    out.push({ act_id: s.act_id, name: name[s.act_id] || s.act_id, shop: s.shop, on: !!(r && r.enabled && r.pixel_id), scopes_ok: pixelScopesOk(s.scopes),
      last_event_at: r?.last_event_at ?? null, events_24h: r?.events_24h ?? null, embed_seen_at: r?.embed_seen_at ?? null, email_match: !!r?.email_match });
  }
  return out.sort((a, b) => Number(b.on) - Number(a.on) || String(a.name).localeCompare(String(b.name)));
}
