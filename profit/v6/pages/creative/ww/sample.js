/* Creative > What works: the sample world's extra keys. The shared hub-creative fixture (pages/_sample, not edited)
   carries the ads; this file adds what the worker's answer also holds: fatigue (7 age buckets), weeks (12), the
   by_angle, by_format and by_type rollups (worked from the ads, the worker's way), each ad's share of its ad set and
   first spend day, and 14 day rows for three ads: one fading, one close to fading, one steady. Sample only. */

const BUCKETS = [
  { label: 'Days 0-3', spend: 2100, orders: 70, impr: 140000, clicks: 2100, ads: 9 },
  { label: 'Days 4-7', spend: 3300, orders: 112, impr: 210000, clicks: 2940, ads: 9 },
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

/* ---------- the new look's fatigue watch list (v7 only) ----------
   The shared fixture has 9 ads; the watch list wants a real account's spread. sampleWatchAds adds 40 more Northlake ads
   (AdRows, the shape creativeFor answers) from $24 to $2,950, and sampleWatchDays draws 14 days for any ad: most steady,
   six fading (one above goal, one the main ad of a working ad set, the rest under goal), four close, and the young ones
   with too few days. Sample only; the old look never reads these. */
const SETS = [
  { id: 'as_nl_np', name: 'Black Friday | New people', campaign: 'BFCM 2026' },
  { id: 'as_nl_pb', name: 'Black Friday | Past buyers', campaign: 'BFCM 2026' },
  { id: 'as_nl_wb', name: 'Evergreen | Wedges broad', campaign: 'Evergreen' },
  { id: 'as_nl_pt', name: 'Evergreen | Putters', campaign: 'Evergreen' },
  { id: 'as_nl_cr', name: 'Creators | Shared pool', campaign: 'Creators' },
];
const NAMES = ['Wedge spin test', 'Founder story', 'Gift guide still', 'Bundle unboxing', 'Range day UGC', 'Putter roll close', 'Grip swap how to', 'Before and after chips',
  'Review wall', 'Course vlog cut', 'Holiday box still', 'Spin rate chart', 'Bunker save', 'Pro shop walk', 'Dad gift still', 'Carry distance test', 'Putter face macro',
  'Slow motion strike', 'Creator duo', 'Price drop still', 'Green read tip', 'Muddy lie test', 'Weekend round recap', 'Grind options', 'Customer quote card',
  'Three wedge set', 'Shaft options still', 'Short game drill', 'Night range', 'Lob shot trick', 'Black finish still', 'Raw finish macro', 'Bag drop', 'Gift card still',
  'Chipping ladder', 'Fitting talk', 'Swing slow mo', 'Unbox and hit', 'Putting mirror', 'Stocking stuffer'];
const TEST_SET = { id: 'as_nl_test', name: 'Test | Hook A vs B', campaign: 'Evergreen' };
const TEST_IDS = ['ad_nl_216', 'ad_nl_217', 'ad_nl_218', 'ad_nl_219'];
const ANGLES = ['Spin control', 'Gift for dad', 'Founder story', 'Customer proof', 'Price drop'];
const HOOKS = ['Problem first', 'Product close up', 'Social proof', 'Question', 'Unboxing'];
const rnd = seed => { let x = 0; for (const c of String(seed)) x = (x * 31 + c.charCodeAt(0)) >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32); };
/* the ads with a shape: fading (f) or close (c) */
const WATCH_SHAPE = { ad_nl_201: 'f', ad_nl_203: 'f', ad_nl_206: 'f', ad_nl_210: 'f', ad_nl_215: 'f', ad_nl_204: 'c', ad_nl_208: 'c', ad_nl_219: 'c' };

/** 40 extra AdRows for Northlake (the window ends `to`). */
export function sampleWatchAds({ to } = {}) {
  const end = to || '2026-11-27';
  return NAMES.map((name, i) => {
    const r = rnd('w' + i);
    const id = 'ad_nl_' + (201 + i);
    const spend = Math.round(2950 * Math.pow(0.885, i) + 8 * r());
    const age = id === 'ad_nl_210' ? 30 : i % 7 === 6 ? 4 + Math.round(r() * 5) : 10 + Math.round(r() * 50);
    /* four ads share a test ad set (Creative > Tests); the rest cycle through the five sets */
    const set = TEST_IDS.includes(id) ? TEST_SET : SETS[i % SETS.length];
    /* angle and hook tags (Creative > Themes); every ninth ad has none, so Untagged shows */
    const angle = i % 9 === 8 ? null : ANGLES[i % ANGLES.length], hook = i % 9 === 8 ? null : HOOKS[(i * 3) % HOOKS.length];
    /* 201 beats goal (keep it running); 203 sits under goal as the main ad of a working set; the rest vary */
    const roas = id === 'ad_nl_201' ? 3.1 : id === 'ad_nl_203' ? 1.7 : id === 'ad_nl_206' || id === 'ad_nl_215' ? 1.4 : +(1.2 + r() * 2.2).toFixed(2);
    const revenue = Math.round(spend * roas), purchases = Math.max(0, Math.round(revenue / 92));
    const impressions = Math.round(spend / 0.016), clicks = Math.round(impressions * (0.008 + r() * 0.008));
    return {
      id, name, status: 'ACTIVE', mediaType: i % 3 === 0 ? 'video' : 'image', thumb: null, videoUrl: null, landingUrl: null, campaign: set.campaign, adsetId: set.id, adsetName: set.name,
      spend, impressions, clicks, ctr: clicks / impressions, cpm: 16, cpc: spend / clicks, frequency: +(1.6 + r()).toFixed(2), hook: null, hold: null, atc: null, checkouts: null, leads: null,
      purchases, revenue, roas: revenue / spend, cpa: purchases ? spend / purchases : null, platformPurchases: null, platformRevenue: null, firstClickRevenue: null, lastClickRevenue: null, curve: null,
      age, tags: { format: null, angle, hook, person: null, product: null, offer: null }, call: null, attribution: 'tw_pixel', window: null, source: null, asOf: null,
      obj: 'sales', format: i % 3 === 0 ? 'Video' : 'Static', angle, firstSpend: day(end, -age),
      setShare: id === 'ad_nl_203' ? 0.72 : +(0.05 + r() * 0.3).toFixed(2), setRank: id === 'ad_nl_203' ? 1 : 2 + (i % 4), ltv90: null,
      adset: { id: set.id, name: set.name, spend: null, roas: id === 'ad_nl_203' ? 2.6 : +(1.5 + r() * 1.5).toFixed(2), cpa: null, purchases: null },
    };
  });
}

/** 14 sample days for any ad (null days for an ad younger than that: it only has `age` days). */
export function sampleWatchDays(adId, { to, age = 30 } = {}) {
  const own = sampleDays(adId, { to });
  if (own) return own;
  const end = to || '2026-11-27';
  const r = rnd('d' + adId);
  const shape = WATCH_SHAPE[adId] || null;
  /* daily frequency (impressions over that day's reach) runs about 1.0 to 1.3 in real accounts */
    const base = 0.009 + r() * 0.008, f0 = 1.04 + r() * 0.12;
  const n = Math.min(14, Math.max(1, Math.round(+age || 30)));
  return Array.from({ length: n }, (_, k) => {
    const i = 14 - n + k, late = i >= 7;
    const drop = shape === 'f' ? 0.66 + r() * 0.08 : shape === 'c' ? 0.85 + r() * 0.04 : 0.97 + r() * 0.08;
    const ctr = base * (late ? drop : 1) * (0.96 + r() * 0.08);
    const freq = f0 * (late && shape ? 1.1 + r() * 0.06 : 1 + (r() - 0.5) * 0.02) + i * 0.002;
    const impressions = 9000 + Math.round(r() * 6000);
    return { date: day(end, i - 13), spend: Math.round(impressions * 0.016), impressions, reach: Math.round(impressions / freq), clicks: Math.round(impressions * ctr), ctr, frequency: freq };
  });
}

/* ---------- pictures for the new look's sample world ---------- */
/* 24 real golf product photos (cropped 4:5) in pages/_sample/ads, from the Bonk BFCM shoot in docs/bfcm-bonk. A video ad
   plays the Mobius intro, so playing in place can be checked with no network. Sample only. */
const PICS = 24;
const hashOf = s => { let x = 0; for (const c of String(s || '')) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
/** -> { thumb, videoUrl, mediaType, duration (seconds, videos) } for a sample ad (index i keeps neighbours apart). */
export function sampleThumb(ad, i = 0) {
  const n = ((hashOf(ad && ad.id) + i) % PICS) + 1;
  const vid = ad && ad.mediaType === 'video';
  return { thumb: 'pages/_sample/ads/ad-' + String(n).padStart(2, '0') + '.jpg', videoUrl: vid ? '../assets/intro/mobius-intro-square.mp4' : null, mediaType: null, duration: vid ? 9 + (n * 7) % 38 : null };
}
