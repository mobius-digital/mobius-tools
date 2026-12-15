/* =====================================================================
   Ad spend comes from the ad platforms, never from Triple Whale (Cole 2026-12-14:
   "I thought we're calculating spend through the platforms itself, and that Triple
   Whale was only for attribution").

   Triple Whale's `blendedAds` is the sum of its own per-platform rows. When its Meta
   connection drops, its Meta row goes to 0 and blendedAds silently loses Meta: Bonk
   and Lucky from Dec 11 2026 read MER 10-73x in every job that used it.

   The fix, in ONE place: Meta's spend is Meta's own API (daily_insights, synced through
   the day over every Meta account of the brand). Every other platform keeps Triple
   Whale's own per-platform row (Google's ga_adCost matches the Google Ads API to the
   cent, checked Dec 7-13 on every brand), so:

     spend = Meta API + (blendedAds - TW's Meta row)
     (no TW Meta row at all: the larger of blendedAds and Meta API, never both added)

   A day with no Meta API row (no Meta account, sync not landed yet) keeps Triple
   Whale's number. Used by tw_daily readers in both workers (profit hub + account-health
   jobs): call fixBlended / fixBlendedRows right after reading tw_daily.
   ===================================================================== */

const inList = (n, start) => Array.from({ length: n }, (_, i) => `?${i + start}`).join(',');
const r2 = v => Math.round(v * 100) / 100;

/** The true day spend from the three numbers. metaApi null = keep Triple Whale's. */
export function trueSpend(blended, twMeta, metaApi) {
  if (metaApi == null) return blended ?? null;
  /* No Triple Whale Meta row to take out: never add Meta on top of a total that may already hold it. */
  if (twMeta == null && blended != null) return r2(Math.max(+blended || 0, +metaApi));
  return r2(+metaApi + Math.max(0, (+blended || 0) - (+twMeta || 0)));
}

/** { brand: { date: { meta, twMeta } } } for brands (tw_daily act_id = brand id) over a window. Never throws. */
export async function spendParts(env, brands, from, to) {
  const out = Object.fromEntries((brands || []).map(b => [b, {}]));
  if (!brands?.length) return out;
  const [meta, tw] = await Promise.all([
    env.DB.prepare(`SELECT c.brand_id b, d.date, SUM(d.spend) s FROM daily_insights d
        JOIN connections c ON c.kind = 'meta' AND c.external_id = d.act_id
        WHERE c.brand_id IN (${inList(brands.length, 3)}) AND d.date BETWEEN ?1 AND ?2 GROUP BY c.brand_id, d.date`)
      .bind(from, to, ...brands).all().catch(() => ({ results: [] })),
    env.DB.prepare(`SELECT act_id b, date, value v FROM tw_daily WHERE act_id IN (${inList(brands.length, 3)}) AND date BETWEEN ?1 AND ?2 AND metric = 'fb_ads_spend'`)
      .bind(from, to, ...brands).all().catch(() => ({ results: [] })),
  ]);
  for (const r of meta.results || []) ((out[r.b] ??= {})[r.date] ??= {}).meta = +r.s || 0;
  for (const r of tw.results || []) ((out[r.b] ??= {})[r.date] ??= {}).twMeta = +r.v || 0;
  return out;
}

/** Rewrite piv.blendedAds ({ date: value }) in place from the brand's parts. Adds days Meta spent that TW lacks. */
export function applyParts(piv, parts) {
  if (!piv || !parts) return piv;
  const b = (piv.blendedAds ??= {});
  /* Triple Whale's own total stays readable as twBlendedAds: its pixel cost-per figures (pixelCostPerSession, ...)
     are over that total, so sessions = twBlendedAds / pixelCostPerSession, never the platform spend. */
  if (!piv.twBlendedAds) Object.defineProperty(piv, 'twBlendedAds', { value: { ...b }, enumerable: false });
  for (const [date, p] of Object.entries(parts)) {
    if (p.meta == null) continue;
    b[date] = trueSpend(b[date], p.twMeta ?? piv.fb_ads_spend?.[date] ?? null, p.meta);
  }
  return piv;
}

/** One brand's pivot ({ metric: { date: value } }): blendedAds put on platform spend. */
export async function fixBlended(env, brand, piv, from, to) {
  if (!piv || !brand) return piv;
  const parts = await spendParts(env, [brand], from, to);
  return applyParts(piv, parts[brand]);
}

/** Many brands' pivots ({ brand: { metric: { date } } }). */
export async function fixBlendedMany(env, pivs, from, to) {
  const brands = Object.keys(pivs || {});
  const parts = await spendParts(env, brands, from, to);
  for (const b of brands) applyParts(pivs[b], parts[b]);
  return pivs;
}

/** Raw tw_daily rows ({ [act_id,] date, metric, value }): blendedAds rows rewritten, missing ones added.
    `brand` is used for rows without an act_id column. Returns a new array. */
export async function fixBlendedRows(env, rows, { brand = null, from, to } = {}) {
  const list = rows || [];
  const brands = [...new Set(list.map(r => r.act_id ?? brand).filter(Boolean))];
  if (brand && !brands.includes(brand)) brands.push(brand);
  if (!brands.length) return list;
  const parts = await spendParts(env, brands, from, to);
  const hasAct = list.some(r => r.act_id != null);
  const seen = new Set(), out = [];
  for (const r of list) {
    if (r.metric !== 'blendedAds') { out.push(r); continue; }
    const b = r.act_id ?? brand, p = parts[b]?.[r.date];
    seen.add(b + '|' + r.date);
    out.push(p && p.meta != null ? { ...r, value: trueSpend(r.value, p.twMeta, p.meta) } : r);
  }
  for (const b of brands) for (const [date, p] of Object.entries(parts[b] || {})) {
    if (p.meta == null || seen.has(b + '|' + date)) continue;
    out.push({ ...(hasAct || !brand ? { act_id: b } : {}), date, metric: 'blendedAds', value: trueSpend(null, p.twMeta, p.meta) });
  }
  return out;
}

/** A live Triple Whale summary map (today so far): blendedAds with Meta's own spend so far in place of TW's Meta row. */
export function liveSpend(tw, metaSoFar) {
  if (!tw) return null;
  return trueSpend(tw.blendedAds ?? null, tw.fb_ads_spend ?? null, metaSoFar ?? null);
}
