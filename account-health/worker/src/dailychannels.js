/* WHICH SALES CHANNELS A CLIENT DAILY SHOWS (2026-12-09, Cole: "per-brand saved choice of which sales channels the
 * daily shows: web by default, Amazon, TikTok Shop, Whatnot, others connected").
 *
 *   Stored on the brand: the rules doc (p_br_doc act / '' / 'rules', the profit worker's /api/brand/rules), key
 *   `daily_channels`, the same place and the same save (rules.save) as `mer_channels`. Never a second copy.
 *   The online store ('web') is always the daily's Sales line; every other id ticked is its own line under it.
 *   Not saved yet: the online store, plus Amazon when Triple Whale shows Amazon orders this month (the line Bonk has had
 *   since 2026-11-16), so nothing a client already reads disappears the morning this ships. Saved: exactly that list.
 *
 *   Where each channel's money comes from (data stays Triple Whale / Shopify):
 *     amazon        Triple Whale's orders table (worker.js amazonOrdersByDay, the source Bonk's line already uses)
 *     everything    Shopify orders by sourceName (p_shop_orders, the order webhooks since 2026-12-01): total minus tax
 *     else          minus refunds, cancelled and test orders out, booked on the order's own day (shop time).
 */

export const DAILY_CHANNELS = Object.freeze([
  { id: 'amazon', label: 'Amazon' },
  { id: 'tiktok_shop', label: 'TikTok Shop' },
  { id: 'whatnot', label: 'Whatnot' },
  { id: 'pos', label: 'In person' },
  { id: 'draft', label: 'Draft orders' },
]);
const IDS = DAILY_CHANNELS.map(c => c.id);
export const channelLabel = id => (DAILY_CHANNELS.find(c => c.id === id) || {}).label || String(id);

/** A Shopify sourceName -> a channel id ('web', one of DAILY_CHANNELS, or 'other'). */
export function channelOf(sourceName) {
  const s = String(sourceName || '').trim().toLowerCase();
  if (!s || s === 'web') return 'web';
  if (s.includes('amazon')) return 'amazon';
  if (s.includes('tiktok')) return 'tiktok_shop';
  if (s.includes('whatnot')) return 'whatnot';
  if (s === 'pos' || s.includes('point of sale')) return 'pos';
  if (s === 'shopify_draft_order' || s.includes('draft')) return 'draft';
  return 'other';
}

/** A saved or sent list, cleaned: known ids only, no repeats, in catalog order. null = never saved. */
export const dailyChannelsOf = v => (Array.isArray(v) ? IDS.filter(id => v.includes(id)) : null);

/** The channels the daily shows besides the online store. saved = the cleaned saved list (null = never saved);
 *  amazonNow = Triple Whale shows Amazon orders this month. */
export function extraChannels(saved, { amazonNow = false } = {}) {
  if (Array.isArray(saved)) return saved.slice();
  return amazonNow ? ['amazon'] : [];
}

/** The rules doc's saved list for a brand, or null when it was never saved (or the read failed). */
export async function savedDailyChannels(env, act) {
  try {
    const row = await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'rules'`).bind(act).first();
    const doc = row && row.data_json ? JSON.parse(row.data_json) : null;
    return dailyChannelsOf(doc && doc.daily_channels);
  } catch { return null; }
}

/** Shopify orders by channel and day for one brand: { channel: { 'YYYY-MM-DD': { sales, orders } } }, or null when the
 *  table cannot be read. The day is the order's own local date (Shopify writes created_at with the shop's offset). */
export async function shopChannelDays(env, act, from, to) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT substr(created_at, 1, 10) AS d, source_name AS s, COUNT(*) AS n,
              SUM(COALESCE(total, 0) - COALESCE(taxes, 0) - COALESCE(refunded, 0)) AS sales
         FROM p_shop_orders
        WHERE act_id = ?1 AND substr(created_at, 1, 10) BETWEEN ?2 AND ?3 AND cancelled_at IS NULL AND COALESCE(test, 0) = 0
        GROUP BY d, s`,
    ).bind(act, from, to).all();
    return groupChannels(results || []);
  } catch { return null; }
}
/** Rows [{d, s, n, sales}] -> { channel: { day: { sales, orders } } } (pure, tested). */
export function groupChannels(rows) {
  const out = {};
  for (const r of rows) {
    const ch = channelOf(r.s), d = String(r.d || '').slice(0, 10);
    if (!d) continue;
    const day = ((out[ch] ??= {})[d] ??= { sales: 0, orders: 0 });
    day.sales += Number(r.sales) || 0; day.orders += Number(r.n) || 0;
  }
  return out;
}
/** Sum one channel's days over [from, to]: { sales, orders } (zeros when nothing sold). */
export function sumDays(byDay, from, to) {
  let sales = 0, orders = 0;
  for (const [d, v] of Object.entries(byDay || {})) if (d >= from && d <= to) { sales += v.sales; orders += v.orders; }
  return { sales: Math.round(sales * 100) / 100, orders };
}

/** The channels a brand has sold through lately (for the picker: "others connected"), from the same grouping. */
export const channelsSeen = grouped => Object.keys(grouped || {}).filter(id => IDS.includes(id));
