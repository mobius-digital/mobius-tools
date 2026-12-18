/* NUMBERS AUDIT NUM-3, NUM-4, NUM-5 (2026-12-01): how a Triple Whale journey touchpoint becomes a row of tw_ad_attr and
   tw_order_touch. Two faults, both proven against Triple Whale's own Triple Attribution:

   1. A touchpoint with no adId was dropped. Performance Max (and some Search clicks) reach Triple Whale with no ad id
      ("(not set)" in its ad breakdown), so Locus credited Google with only the orders that had one. Bonk, Nov 24 to 30:
      every Google ad id matched Triple Whale exactly (832543806159 33 orders, 793585417626 15, 793836666907 7 ...),
      and the 55 orders with no ad id (PMax "(not set)" 44 and orders with no ad row at all) were missing: Locus 92
      orders / $5,863 against Triple Whale 147 / $9,879. A paid touchpoint with no ad id is now kept, filed under
      `<platform>:(no ad)`.
   2. tw_ad_attr is keyed (date, ad_id, model) and the platform was the FIRST touch's (`??=`). Triple Whale sends the
      same ad id string under more than one platform (Grunk's TikTok touches carry its Google ad 673437535866, plus
      '0', 'web', '{{ad.id}}', '__CID__'), so on a day the first order with that id came through TikTok, every Google
      order with it that day was credited to TikTok: Grunk TikTok read 50 orders / $2,272 against Triple Whale's
      41 / $1,354. Rows are now kept apart by platform; an id that two platforms share on a day is stored as
      `<platform>:<id>` for every platform but Meta (Meta's ids are its own and the Meta screens join on them).

   Pure: worker.js syncTwAttribution calls these. Tests: node test-twattr.mjs. */

export const PAID_PLATFORMS = new Set(['meta', 'google', 'tiktok', 'pinterest']);

/** The touchpoints of one model that get credit: a touch with an ad id, or a paid platform's touch without one. */
export function creditTouches(list, platformOf) {
  const kept = (list || []).filter(t => t && (t.adId || PAID_PLATFORMS.has(platformOf(t.source))));
  /* one order, one platform, one credit (review 2026-12-01): a no-ad touch is dropped when the same order already has
     an ad id touch on that platform, so a click model never credits the order twice to it */
  const withAd = new Set(kept.filter(t => t.adId).map(t => platformOf(t.source)));
  const noAdSeen = new Set();
  return kept.filter(t => {
    if (t.adId) return true;
    const p = platformOf(t.source);
    if (withAd.has(p) || noAdSeen.has(p)) return false;
    noAdSeen.add(p); return true;
  });
}

/** The id a touch is filed under before collisions are resolved. */
/* PMax zero (2026-12-18, Radhesh): a no-ad touch that names its campaign is filed under `cmp:<campaign id>` (the same key
   Locus's own pixel uses, hub.js adKeyName), so Google's screens can put Performance Max sales on their campaign. Before,
   every one of them landed in `google:(no ad)` and each PMax campaign read 0 sales (Bonk PROMOs, Dec 11-17: 267 orders). */
export const touchId = (t, platform) => {
  if (t.adId) return String(t.adId);
  const c = String(t.campaignId ?? '').trim();
  return /^\d{3,25}$/.test(c) ? `cmp:${c}` : `${platform || 'unknown'}:(no ad)`;
};

/** The aggregation key: platform is part of it, so two platforms never share a row. */
export const aggKey = (date, id, model, platform) => `${date}|${id}|${model}|${platform ?? ''}`;

/**
 * agg: Map(aggKey -> { rev, ord, platform }). Returns [[date, ad_id, model, rev, ord, platform]] with each stored ad_id
 * unique per (date, model): when two platforms share an id on a day, every platform but Meta stores `<platform>:<id>`
 * (all of them, when Meta is not one of them).
 */
export function attrRows(agg) {
  const plats = new Map();                                   // date|id|model -> Set(platform)
  for (const [k, v] of agg) {
    const [date, id, model] = k.split('|');
    const kk = `${date}|${id}|${model}`;
    if (!plats.has(kk)) plats.set(kk, new Set());
    plats.get(kk).add(v.platform ?? '');
  }
  const out = [];
  for (const [k, v] of agg) {
    const [date, id, model] = k.split('|');
    const shared = plats.get(`${date}|${id}|${model}`).size > 1;
    const stored = shared && v.platform !== 'meta' && !id.startsWith(`${v.platform}:`) ? `${v.platform || 'unknown'}:${id}` : id;
    out.push([date, stored, model, v.rev, v.ord, v.platform ?? null]);
  }
  return out;
}

/** One order's touches of one model, the same rule inside the order: items [{ id, platform, ... }] come back with
    unique ids (an id two platforms share stored as `<platform>:<id>` for all but Meta), the first of a repeat kept. */
export function orderTouchIds(items) {
  const by = new Map();
  for (const x of items) { if (!by.has(x.id)) by.set(x.id, new Set()); by.get(x.id).add(x.platform ?? ''); }
  const seen = new Set(), out = [];
  for (const x of items) {
    const p = x.platform;
    const id = by.get(x.id).size > 1 && p !== 'meta' && !x.id.startsWith(`${p}:`) ? `${p || 'unknown'}:${x.id}` : x.id;
    if (seen.has(id)) continue;
    seen.add(id); out.push({ ...x, id, platform: p ?? null });
  }
  return out;
}
