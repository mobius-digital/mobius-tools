/* Creative > What works: the sample world's extra keys. The shared hub-creative fixture (pages/_sample, not edited)
   carries the ads; this file adds what the worker's answer also holds: fatigue (7 age buckets), weeks (12), the
   by_angle, by_format and by_type rollups (worked from the ads, the worker's way), each ad's share of its ad set and
   first spend day, and 14 day rows for three ads: one fading, one close to fading, one steady. Sample only. */

const BUCKETS = [
  { label: 'Days 0 to 3', spend: 2100, orders: 70, impr: 140000, clicks: 2100, ads: 9 },
  { label: 'Days 4 to 7', spend: 3300, orders: 112, impr: 210000, clicks: 2940, ads: 9 },
  { label: 'Week 2', spend: 5200, orders: 160, impr: 340000, clicks: 4250, ads: 8 },
  { label: 'Week 3', spend: 3900, orders: 98, impr: 262000, clicks: 2900, ads: 6 },
  { label: 'Week 4', spend: 1500, orders: 33, impr: 104000, clicks: 1000, ads: 3 },
  { label: 'Month 2', spend: 2300, orders: 48, impr: 160000, clicks: 1500, ads: 2 },
  { label: 'Older', spend: 600, orders: 4, impr: 45000, clicks: 380, ads: 1 },
];
const LAUNCHED = [3, 5, 2, 4, 6, 3, 1, 4, 7, 9, 6, 4];
const FRESH = [0.22, 0.31, 0.18, 0.26, 0.35, 0.29, 0.12, 0.24, 0.38, 0.46, 0.41, 0.33];
const WEEK_SPEND = [6100, 6400, 6200, 6800, 7300, 7100, 6900, 7600, 9800, 13400, 16800, 15100];

const day = (iso, n) => { const t = new Date(iso + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const div = (a, b) => (b ? a / b : null);
const r2 = v => Math.round(v * 10000) / 10000;

function roll(ads, key) {
  const by = {};
  for (const a of ads) {
    if (a.obj === 'leads') continue;
    const k = (key === 'media_type' ? a.media_type : a[key]) || 'Untagged';
    const b = by[k] || (by[k] = { key: k, ads: 0, spend: 0, revenue: 0, purchases: 0, impr: 0, clicks: 0 });
    b.ads++; b.spend += +a.spend || 0; b.revenue += +a.revenue || 0; b.purchases += +a.purchases || 0; b.impr += +a.impressions || 0; b.clicks += +a.clicks || 0;
  }
  return Object.values(by).map(b => ({ ...b, roas: div(b.revenue, b.spend), cpa: div(b.spend, b.purchases), ctr: div(b.clicks, b.impr) })).sort((x, y) => y.spend - x.spend);
}

/** The hub-creative answer with the keys the fixture lacks. to: the window's last day. */
export function overlayCreative(json, { to } = {}) {
  if (!json || !Array.isArray(json.ads)) return json;
  const end = to || '2026-11-27';
  /* one ad with no angle, so the Untagged row shows */
  const ads = json.ads.map(a => ({ ...a, angle: a.id === 'ad_nl_131' ? null : a.angle, first_spend: a.first_spend || (a.age != null ? day(end, -Math.round(a.age)) : null) }));
  const sets = {};
  for (const a of ads) { if (!a.adset_id) continue; const s = sets[a.adset_id] || (sets[a.adset_id] = { spend: 0, revenue: 0, purchases: 0, ads: 0 }); s.spend += +a.spend || 0; s.revenue += +a.revenue || 0; s.purchases += +a.purchases || 0; s.ads++; }
  const rank = {};
  ads.slice().sort((x, y) => y.spend - x.spend).forEach(a => {
    if (!a.adset_id) return;
    const s = sets[a.adset_id];
    a.set_share = s.spend ? +(a.spend / s.spend).toFixed(4) : null;
    a.set_rank = rank[a.adset_id] = (rank[a.adset_id] || 0) + 1;
    a.adset = { ...(a.adset || {}), id: a.adset_id, spend: s.spend, revenue: s.revenue, purchases: s.purchases, roas: div(s.revenue, s.spend), cpa: div(s.spend, s.purchases), ads: s.ads };
  });
  const from12 = day(end, -83);
  return {
    ...json, ads,
    fatigue: BUCKETS.map(b => ({ label: b.label, spend: b.spend, orders: b.orders, cpa: div(b.spend, b.orders), ctr: r2(b.clicks / b.impr), ads: b.ads })),
    weeks: LAUNCHED.map((n, i) => ({ week: day(from12, i * 7), launched: n, spend: WEEK_SPEND[i], fresh: Math.round(WEEK_SPEND[i] * FRESH[i]), fresh_share: FRESH[i] })),
    by_angle: roll(ads, 'angle'), by_format: roll(ads, 'format'), by_type: roll(ads, 'media_type'),
  };
}

/* 14 days for three ads. ctr and frequency per day; clicks, impressions and reach so both are worked the worker's way. */
const SHAPES = {
  ad_nl_121: { ctr: [0.0150, 0.0148, 0.0151, 0.0149, 0.0147, 0.0150, 0.0146, 0.0118, 0.0112, 0.0109, 0.0105, 0.0102, 0.0098, 0.0095], freq: [1.9, 1.95, 2.0, 2.05, 2.1, 2.15, 2.2, 2.6, 2.75, 2.9, 3.0, 3.1, 3.25, 3.4] },
  ad_nl_101: { ctr: [0.0130, 0.0129, 0.0131, 0.0128, 0.0130, 0.0127, 0.0129, 0.0117, 0.0115, 0.0114, 0.0113, 0.0112, 0.0111, 0.0110], freq: [1.8, 1.82, 1.85, 1.87, 1.9, 1.92, 1.95, 2.05, 2.1, 2.12, 2.15, 2.18, 2.2, 2.22] },
  ad_nl_102: { ctr: [0.0130, 0.0132, 0.0129, 0.0131, 0.0130, 0.0128, 0.0131, 0.0130, 0.0132, 0.0129, 0.0131, 0.0130, 0.0133, 0.0131], freq: [2.0, 2.0, 2.05, 2.05, 2.1, 2.1, 2.1, 2.1, 2.1, 2.15, 2.1, 2.1, 2.15, 2.1] },
};
/** Sample day rows for one ad (14 days ending on `to`, reach so frequency is worked the worker's way) (null: the ad keeps the shared fixture's days). */
export function sampleDays(adId, { to } = {}) {
  const sh = SHAPES[adId];
  if (!sh) return null;
  const end = to || '2026-11-27';
  return sh.ctr.map((c, i) => {
    const impressions = 20000 + i * 300;
    return { date: day(end, i - 13), spend: Math.round(impressions * 0.016), impressions, reach: Math.round(impressions / sh.freq[i]), clicks: Math.round(impressions * c), ctr: c, frequency: sh.freq[i], revenue: null, purchases: null, attr_pending: false };
  });
}
