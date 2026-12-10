/* Creative across every ad platform (Hiro game plan step 4, 2026-12-10): the pure parts, no DOM and no network
   (tests/creative-all-platforms.mjs). The pages (overview.js, themes.js, wearing.js, tests.js and the What works list)
   draw from these.

   One ad row for every platform, so Meta, Google and TikTok sit in one list:
     { key, platform, id, name, kind, thumb, campaign, set, setId, spend, impressions, clicks, ctr, cpm, frequency,
       purchases, revenue, roas, cpa, credit ('tw' | 'none' | 'platform'), why, angle, format, hook, age, meta (the Meta
       ad row, for its sheet) }
   Rules (memory: tw-attribution-always): sales, ROAS and CPA are Triple Whale's credit (tw_ad_attr, the picked model,
   lastPlatformClick by default), never a platform's own purchases. Spend, impressions, clicks, CTR, CPM and frequency
   are the platform's own. A cell the app cannot fill is null with a reason (why), never a zero.
   What each platform gives today:
     Meta    every ad with spend (hub/creative), Triple Whale per ad, angle, format and hook tags, days per ad (the
             refresh rule), ad sets (ad set first).
     Google  the 20 ads and 20 Performance Max asset groups with the most spend (ads-ads), Google's delivery, Triple
             Whale per ad (ads-credit `ads`); no pictures, no tags, no frequency and no days per ad. Asset groups get no
             Triple Whale credit of their own (Google's clicks carry no asset group).
     TikTok  campaigns only (tiktok/report), TikTok's delivery; Triple Whale is read for TikTok as one total. */

export const PLATFORMS = {
  meta: { id: 'meta', label: 'Meta', logo: 'meta' },
  google: { id: 'google', label: 'Google', logo: 'google' },
  tiktok: { id: 'tiktok', label: 'TikTok', logo: 'tiktok' },
  pinterest: { id: 'pinterest', label: 'Pinterest', logo: 'pinterest' },
  snapchat: { id: 'snapchat', label: 'Snapchat', logo: 'snapchat' },
  amazon: { id: 'amazon', label: 'Amazon', logo: 'amazon' },
  youtube: { id: 'youtube', label: 'YouTube', logo: 'youtube' },
  bing: { id: 'bing', label: 'Microsoft Ads', logo: null },
  microsoft: { id: 'microsoft', label: 'Microsoft Ads', logo: null },
  reddit: { id: 'reddit', label: 'Reddit', logo: null },
  applovin: { id: 'applovin', label: 'AppLovin', logo: null },
};
const ORDER = ['meta', 'google', 'tiktok', 'pinterest', 'snapchat', 'amazon'];
export const platformOf = id => PLATFORMS[id] || { id, label: String(id || '').replace(/[_-]+/g, ' ').replace(/^\w/, c => c.toUpperCase()), logo: null };
/** Not ad platforms: the paid read's email row and its remainder. */
const NOT_ADS = new Set(['email', 'rest', 'organic', 'klaviyo', 'attentive', 'sms']);

/** Why a platform has no ads listed one by one (the words a note says). */
export const NO_ADS_WHY = {
  tiktok: 'TikTok sends its numbers by campaign, not by ad, so its ads cannot be listed one by one yet. Its spend and Triple Whale sales are on Overview.',
  amazon: 'Amazon ads are read as one total through Triple Whale, so single ads are not listed.',
  other: 'This platform is read as one total through Triple Whale, so single ads are not listed.',
};
export const noAdsWhy = id => NO_ADS_WHY[id] || NO_ADS_WHY.other.replace('This platform', platformOf(id).label);

/* What a platform can show on each tab. The pages say the reason in a note, never a blank or a made up number. */
export const CAN = {
  meta: { ads: true, sales: true, tags: true, days: true, tests: true },
  google: { ads: true, sales: true, tags: false, days: false, tests: true },
  tiktok: { ads: false, sales: false, tags: false, days: false, tests: true },
};
export const can = (id, what) => !!(CAN[id] && CAN[id][what]);
export const WHY = {
  googleTags: 'Google ads carry no angle or hook tags, so Google is left out of Angle and Hook. Format uses each Google ad’s own type.',
  tiktokTags: 'TikTok is read by campaign, so it has no ads to group.',
  googleDays: 'Google sends no frequency, and each Google ad is read as one total for the dates, not day by day, so the refresh rule cannot run on Google ads yet.',
  tiktokDays: 'TikTok is read by campaign, with no frequency per ad, so the refresh rule cannot run on TikTok yet.',
  googleNoAdCredit: 'Triple Whale’s Google credit is not split by ad yet on this account, so Google ads show spend and clicks only.',
  assetGroup: 'Performance Max asset groups get no Triple Whale credit of their own: Google’s clicks do not say which asset group they came from.',
  googleTop: 'Google sends its 20 ads and 20 asset groups with the most spend.',
  googleNoClick: 'Triple Whale saw no click carrying this ad’s id in these dates, so no sale is credited to it.',
  googlePmaxFail: 'Performance Max asset groups did not load from Google, so only Google’s single ads are listed.',
  noTw: 'Sales, ROAS and cost per sale on these pages come from Triple Whale, which is not connected for this brand, so only spend and clicks show.',
  noTwRow: 'No Triple Whale for this brand, so no sales are shown',
};

const ok = v => v != null && v !== '' && isFinite(+v);
const num = v => (ok(v) ? +v : null);
const div = (a, b) => (ok(a) && ok(b) && +b !== 0 ? +a / +b : null);
const r2 = v => Math.round(v * 100) / 100;

/* ---------- one row per ad ---------- */
/** A Meta ad (the What works read, ww/reads.js creativeFor) as a cross platform row. model: 'platform' means the sales
    are Meta's own count (the attribution picker), said by credit. */
export function metaRow(a, model = 'tw') {
  const t = a.tags || {};
  /* Creative counts Triple Whale only: with no Triple Whale (model 'platform') a row has spend and clicks, never Meta's purchases */
  const none = a.obj === 'leads' || model === 'platform';
  return { key: 'meta:' + a.id, platform: 'meta', id: String(a.id), name: a.name || String(a.id), kind: a.mediaType === 'video' ? 'Video' : a.mediaType === 'carousel' ? 'Carousel' : 'Image',
    thumb: a.thumb || null, campaign: a.campaign || null, campaignId: a.campaignId || null, set: (a.adset && a.adset.name) || a.adsetName || null, setId: a.adsetId || null, firstSpend: a.firstSpend || null,
    spend: num(a.spend), impressions: num(a.impressions), clicks: num(a.clicks), ctr: num(a.ctr), cpm: num(a.cpm), frequency: num(a.frequency),
    purchases: none ? null : num(a.purchases), revenue: none ? null : num(a.revenue), roas: none ? null : num(a.roas), cpa: none ? null : num(a.cpa),
    credit: none ? 'none' : 'tw', why: a.obj === 'leads' ? 'A lead ad buys leads, not sales' : model === 'platform' ? WHY.noTwRow : null,
    angle: a.angle || t.angle || null, format: a.format || t.format || null, hook: t.hook || null, age: num(a.age), status: a.status || null, lead: a.obj === 'leads', meta: a };
}

const GOOGLE_KIND = { 'responsive search ad': 'Search', 'expanded text ad': 'Search', 'responsive display ad': 'Display', 'demand gen multi asset ad': 'Demand Gen',
  'demand gen video responsive ad': 'Demand Gen video', 'demand gen carousel ad': 'Demand Gen', 'video responsive ad': 'YouTube video', 'shopping product ad': 'Shopping',
  'performance max': 'Performance Max', 'smart shopping ad': 'Shopping', 'app ad': 'App' };
/** The words for a Google ad type ('RESPONSIVE_SEARCH_AD' or 'responsive search ad'). */
export const googleKind = type => { const k = String(type || '').replace(/_/g, ' ').toLowerCase().trim(); return GOOGLE_KIND[k] || (k ? k.replace(/\s*ad$/, '').replace(/^\w/, c => c.toUpperCase()) : 'Ad'); };

/** Google ads and asset groups as rows. ads, groups: the ads-ads read. byAd: Map(ad id -> { revenue, purchases }) from
    ads-credit, or null when the worker does not split it yet (then sales are null with a reason). */
export function googleRows(ads = [], groups = [], byAd = null, model = 'tw') {
  const own = model === 'platform';
  const one = (x, asset) => {
    const id = String(x.id || (asset ? 'ag:' : 'ad:') + (x.name || x.campaign || ''));
    const spend = num(x.spend), impressions = num(x.impressions), clicks = num(x.clicks);
    const c = !asset && byAd && x.id != null ? byAd.get(String(x.id)) || null : null;
    const why = own ? WHY.noTwRow : asset ? WHY.assetGroup : !byAd ? WHY.googleNoAdCredit : !c ? WHY.googleNoClick : null;
    const revenue = c && !own ? r2(+c.revenue || 0) : null, purchases = c && !own ? r2(+c.purchases || 0) : null;
    const heads = (x.headlines || []).map(h => (typeof h === 'string' ? h : h && h.text)).filter(Boolean);
    return { key: 'google:' + id, platform: 'google', id, name: x.name || heads[0] || (asset ? 'Asset group' : googleKind(x.type) + ' ad'), headline: heads[0] || null, headlines: heads,
      kind: asset ? 'Performance Max' : googleKind(x.type), thumb: null, campaign: x.campaign || null, campaignId: x.campaign_id != null ? String(x.campaign_id) : null,
      set: asset ? null : x.ad_group || null, setId: !asset && x.ad_group_id != null ? String(x.ad_group_id) : null,
      spend, impressions, clicks, ctr: div(clicks, impressions), cpm: div(ok(spend) ? spend * 1000 : null, impressions), frequency: null,
      purchases, revenue, roas: revenue != null && spend > 0 ? revenue / spend : null, cpa: purchases > 0 && spend > 0 ? spend / purchases : null,
      credit: revenue != null ? 'tw' : 'none', why, angle: null, format: asset ? 'Performance Max' : googleKind(x.type), hook: null, age: null, status: x.status || null,
      strength: x.strength ? String(x.strength).toLowerCase() : null, url: x.url || null, lead: false, meta: null };
  };
  return [...(ads || []).filter(x => x && num(x.spend) > 0).map(x => one(x, false)), ...(groups || []).filter(x => x && num(x.spend) > 0).map(x => one(x, true))];
}

/** TikTok campaigns as rows (no sales: TikTok's own purchases are never shown as sales). */
export function tiktokRows(campaigns = []) {
  return (campaigns || []).filter(c => c && num(c.spend) > 0).map(c => {
    const spend = num(c.spend), impressions = num(c.impressions), clicks = num(c.clicks);
    const id = String(c.id || c.campaign_id || c.name);
    return { key: 'tiktok:' + id, platform: 'tiktok', id, name: c.name || c.campaign_name || 'Campaign', kind: 'Campaign', thumb: null, campaign: c.name || null, set: null, setId: null,
      spend, impressions, clicks, ctr: div(clicks, impressions), cpm: div(ok(spend) ? spend * 1000 : null, impressions), frequency: null,
      purchases: null, revenue: null, roas: null, cpa: null, credit: 'none', why: 'TikTok is read by campaign; Triple Whale’s TikTok credit is one total', angle: null, format: null, hook: null, age: null,
      status: c.status || null, lead: false, meta: null };
  });
}

/* ---------- platforms ---------- */
/** The paid read's rows (hub/paid?platform=all) as platforms with spend, biggest first, Meta first when it spent.
    Each: { id, label, logo, spend, prevSpend, sales, prevSales, purchases, roas, prevRoas, credit } */
export function platformList(rows = [], { noSales = false } = {}) {
  const out = [];
  for (const r of rows || []) {
    if (!r || !r.id || NOT_ADS.has(r.id)) continue;
    const spend = num(r.spend);
    if (!(spend > 0) && !(num(r.prev_spend) > 0)) continue;
    const p = platformOf(r.id);
    const amazon = r.id === 'amazon' || noSales;
    const sales = amazon ? null : num(r.revenue), prevSales = amazon ? null : num(r.prev_revenue);
    out.push({ id: r.id, label: p.label, logo: p.logo, spend, prevSpend: num(r.prev_spend), sales, prevSales, purchases: amazon ? null : num(r.purchases),
      roas: div(sales, spend), prevRoas: div(prevSales, num(r.prev_spend)), why: noSales ? WHY.noTwRow : amazon ? 'Triple Whale does not credit Amazon ads' : null });
  }
  const rank = id => { const i = ORDER.indexOf(id); return i < 0 ? 99 : i; };
  const lead = p => p.id === 'meta' && (p.spend || 0) > 0;
  return out.sort((a, b) => (lead(a) ? -1 : lead(b) ? 1 : (b.spend || 0) - (a.spend || 0) || rank(a.id) - rank(b.id)));
}
/** The totals over the platforms: spend, sales (platforms Triple Whale credits only), ROAS, and the same before. */
export function platformTotal(list = []) {
  const add = (k, rows = list) => { const v = rows.map(r => r[k]).filter(ok); return v.length ? v.reduce((a, b) => a + +b, 0) : null; };
  const credited = list.filter(r => ok(r.sales));
  /* a platform with no period before makes the whole before unknown: a part of a total is never compared with a whole */
  const gap = (k, rows) => rows.some(r => !ok(r[k]));
  const spend = add('spend'), sales = add('sales', credited);
  const prevSpend = gap('prevSpend', list) ? null : add('prevSpend'), prevSales = gap('prevSales', credited) ? null : add('prevSales', credited);
  return { spend, sales, prevSpend, prevSales, purchases: add('purchases', credited), roas: div(sales, add('spend', credited)), prevRoas: prevSales == null || gap('prevSpend', credited) ? null : div(prevSales, add('prevSpend', credited)) };
}
/** The chips a list shows: All, then each platform with spend (Meta first). */
export function chipsFor(platforms = [], rows = []) {
  const n = id => rows.filter(r => r.platform === id).length;
  return [{ id: 'all', label: 'All', count: rows.length }, ...platforms.map(p => ({ id: p.id, label: p.label, logo: p.logo, count: can(p.id, 'ads') ? n(p.id) : null }))];
}

/* ---------- change ---------- */
/** The change from before to now as a share (0.12 = up 12%), or null when there is no before. */
export const changeOf = (now, before) => (ok(now) && ok(before) && +before !== 0 ? +now / +before - 1 : null);
/** { tone, words } for a change pill. lowBetter: a cost (CPA) that is good when it falls. Under half a percent is Flat. */
export function pillOf(change, { lowBetter = false } = {}) {
  if (change == null || !isFinite(change)) return null;
  if (Math.abs(change) < 0.005) return { tone: null, words: 'Flat' };
  const up = change > 0, good = lowBetter ? !up : up;
  return { tone: good ? 'good' : 'bad', words: (up ? 'Up ' : 'Down ') + Math.abs(Math.round(change * 100)) + '%' };
}

/* ---------- rank shading ---------- */
/** Each row's shade in one column, 0 (none) to 4 (best), by rank among the rows with a value. lowBetter: the smallest
    value is best (cost per sale). Rows with no value get 0. -> Map(key -> level) */
export function rankShade(rows = [], key, { lowBetter = false, id = r => r.key } = {}) {
  /* a zero (or a cost of 0) is never the best of a column; one row alone has nothing to rank against */
  const have = rows.filter(r => ok(r[key]) && +r[key] > 0);
  const out = new Map(rows.map(r => [id(r), 0]));
  if (have.length < 2) return out;
  const vals = [...new Set(have.map(r => +r[key]))].sort((a, b) => (lowBetter ? a - b : b - a));
  const n = vals.length;
  if (n < 2) return out;
  /* ties share a shade: the level follows the value's place among the distinct values */
  const level = v => 4 - Math.min(3, Math.floor((vals.indexOf(v) / n) * 4));
  for (const r of have) out.set(id(r), level(+r[key]));
  return out;
}

/* ---------- best ads across platforms ---------- */
export const BEST_MIN_SALES = 3;
/** The ads with at least 3 Triple Whale sales, best ROAS first (n at most). Lead ads and rows with no credit are out. */
export function bestAcross(rows = [], n = 5) {
  return rows.filter(r => !r.lead && r.credit !== 'none' && ok(r.purchases) && +r.purchases >= BEST_MIN_SALES && ok(r.roas))
    .sort((a, b) => b.roas - a.roas || b.revenue - a.revenue).slice(0, n);
}

/* ---------- themes ---------- */
export const THEME_BY = [
  { id: 'angle', label: 'Angle', of: r => r.angle },
  { id: 'format', label: 'Format', of: r => r.format || r.kind },
  { id: 'hook', label: 'Hook', of: r => r.hook },
];
export const themeOf = id => THEME_BY.find(t => t.id === id) || THEME_BY[0];
export const UNTAGGED = 'Untagged';
/** Which rows a theme can group: angle and hook are tags kept for Meta only; format works on Google too (its own
    ad type). TikTok has no ads. */
export const themeRows = (rows, by) => rows.filter(r => !r.lead && (r.platform === 'meta' || (by === 'format' && r.platform === 'google')));
/** Groups of ads by angle, format or hook: { key, ads, spend, sales, purchases, roas, cpa, share, prevSpend, prevSales,
    spendChange, salesChange, rows } biggest spend first, Untagged last. prev: the same rows for the period before (by
    key, so a group that is new has no change). */
export function themeGroups(rows = [], by = 'angle', prev = []) {
  const t = themeOf(by);
  const keyOf = r => { const k = t.of(r); return k == null || String(k).trim() === '' ? UNTAGGED : String(k).trim(); };
  const sum = (list, k) => { const v = list.map(r => r[k]).filter(ok); return v.length ? v.reduce((a, b) => a + +b, 0) : null; };
  const mine = themeRows(rows, by), before = themeRows(prev || [], by);
  const total = sum(mine, 'spend') || 0;
  const map = new Map();
  for (const r of mine) { const k = keyOf(r); (map.get(k) || map.set(k, []).get(k)).push(r); }
  const pmap = new Map();
  for (const r of before) { const k = keyOf(r); (pmap.get(k) || pmap.set(k, []).get(k)).push(r); }
  const out = [...map].map(([key, list]) => {
    const credited = list.filter(r => r.credit !== 'none');
    const spend = sum(list, 'spend') || 0, sales = sum(credited, 'revenue'), purchases = sum(credited, 'purchases'), cSpend = sum(credited, 'spend');
    const p = pmap.get(key) || [];
    const pc = p.filter(r => r.credit !== 'none');
    const prevSpend = p.length ? sum(p, 'spend') : null, prevSales = pc.length ? sum(pc, 'revenue') : null;
    return { key, ads: list.length, rows: list, spend: r2(spend), sales: sales == null ? null : r2(sales), purchases, roas: div(sales, cSpend), cpa: purchases > 0 ? cSpend / purchases : null,
      share: total > 0 ? spend / total : null, prevSpend, prevSales, spendChange: changeOf(spend, prevSpend), salesChange: changeOf(sales, prevSales), small: !(purchases >= 30) };
  });
  return out.sort((a, b) => (a.key === UNTAGGED ? 1 : b.key === UNTAGGED ? -1 : b.spend - a.spend));
}
/** The plain sentence for a theme table: the group that sells best per dollar with enough sales, and the biggest. */
export function themeSentence(groups = [], byLabel = 'angle', fmtRoas = v => v.toFixed(2) + 'x') {
  const tagged = groups.filter(g => g.key !== UNTAGGED);
  if (!tagged.length) return groups.length ? 'No ad carries a ' + byLabel.toLowerCase() + ' tag yet.' : 'No ads to group in these dates.';
  const big = tagged[0];
  const best = tagged.filter(g => ok(g.roas) && g.purchases >= BEST_MIN_SALES).sort((a, b) => b.roas - a.roas)[0];
  const share = g => Math.round((g.share || 0) * 100) + '%';
  if (best && best.key !== big.key) return best.key + ' returns the most per dollar (' + fmtRoas(best.roas) + ' ROAS). ' + big.key + ' takes the most spend (' + share(big) + ').';
  if (best) return best.key + ' takes the most spend (' + share(best) + ') and returns the most per dollar (' + fmtRoas(best.roas) + ' ROAS).';
  return big.key + ' takes the most spend (' + share(big) + '). No group has 3 sales yet, so none is called best.';
}

/* ---------- wearing out ---------- */
/** The plain sentence for one watch row (ww/watch.js watchRow): what moved, in numbers. */
export function wearSentence(row) {
  const f = row && row.read;
  if (!f) return row && row.state === 'few' ? 'Not enough recent days to judge.' : 'Could not read its days.';
  const p = v => (ok(v) ? (v * 100).toFixed(v < 0.1 ? 2 : 1) + '%' : 'no data');
  const fx = v => (ok(v) ? (+v).toFixed(2) : 'no data');
  const ch = v => (ok(v) ? Math.abs(Math.round(v * 100)) + '%' : '');
  const ctr = ok(f.ctr) ? 'CTR ' + (f.ctr < 0 ? 'fell ' : 'rose ') + ch(f.ctr) + ' (' + p(f.ctrBefore) + ' to ' + p(f.ctrAfter) + ')' : 'CTR has no read';
  const fr = ok(f.frequency) ? 'frequency ' + (f.frequency >= 0 ? 'rose ' : 'fell ') + ch(f.frequency) + ' (' + fx(f.freqBefore) + ' to ' + fx(f.freqAfter) + ')' : 'frequency has no read';
  return ctr + ' while ' + fr + ', last 7 days against the 7 before.';
}
/** The wearing out list: fading first (biggest spend first), then close. */
export function wearList(rows = []) {
  const by = s => (rows || []).filter(r => r && r.state === s).sort((a, b) => (b.ad.spend || 0) - (a.ad.spend || 0));
  return [...by('fading'), ...by('close')];
}

/* ---------- tests ---------- */
/** A test is named as one: the word test (tests, testing) or A/B in the ad set, ad group or campaign name. The app
    has no test object of its own, and Meta's own A/B experiments are not read, so the name is the signal. */
export const TEST_RX = /\b(test|tests|testing|a\s*\/\s*b)\b/i;
export const isTestName = s => TEST_RX.test(String(s || ''));
/** Tests found by name, per platform. rows: every ad row (Meta and Google); tiktok: TikTok rows (campaigns).
    -> [{ key, platform, name, campaign, level ('ad set' | 'ad group' | 'campaign'), rows, spend, sales, purchases, roas,
         cpa, winner, verdict, credited }] biggest spend first. A winner needs 3+ sales and the best ROAS of the test. */
export function findTests(rows = [], tiktok = [], { keys = null } = {}) {
  const groups = new Map();
  const put = (key, base, r) => { const g = groups.get(key) || groups.set(key, { key, ...base, rows: [] }).get(key); g.rows.push(r); };
  /* keys: the test keys the team named in this app (pages/testcard/named.js), so any ad set, ad group or campaign can be a
     test, named Test or not. A named ad set wins over its campaign, as a name does. */
  const named = k => !!(keys && keys.has(k));
  for (const r of rows) {
    if (r.lead) continue;
    if (r.platform === 'meta' && (named(metaSetKey(r)) || named(metaCampKey(r)))) {
      const bySet = named(metaSetKey(r));
      put(bySet ? metaSetKey(r) : metaCampKey(r), { platform: 'meta', name: bySet ? r.set || r.campaign : r.campaign, campaign: r.campaign, level: bySet ? 'ad set' : 'campaign' }, r);
    } else if (r.platform === 'google' && (named(googleSetKey(r)) || named(googleCampKey(r)))) {
      const bySet = named(googleSetKey(r));
      put(bySet ? googleSetKey(r) : googleCampKey(r), { platform: 'google', name: bySet ? r.set : r.campaign, campaign: r.campaign, level: bySet ? 'ad group' : 'campaign' }, r);
    } else if (r.platform === 'meta' && (isTestName(r.set) || isTestName(r.campaign))) {
      const bySet = isTestName(r.set);
      put(bySet ? metaSetKey(r) : metaCampKey(r), { platform: 'meta', name: bySet ? r.set || r.campaign : r.campaign, campaign: r.campaign, level: bySet ? 'ad set' : 'campaign' }, r);
    } else if (r.platform === 'google' && (isTestName(r.set) || isTestName(r.campaign))) {
      const bySet = isTestName(r.set) && r.set;
      put(bySet ? googleSetKey(r) : googleCampKey(r), { platform: 'google', name: bySet ? r.set : r.campaign, campaign: r.campaign, level: bySet ? 'ad group' : 'campaign' }, r);
    }
  }
  for (const r of tiktok) if (isTestName(r.name) || named('tiktok:' + r.id)) put('tiktok:' + r.id, { platform: 'tiktok', name: r.name, campaign: r.name, level: 'campaign' }, r);
  const sum = (list, k) => { const v = list.map(x => x[k]).filter(ok); return v.length ? v.reduce((a, b) => a + +b, 0) : null; };
  return [...groups.values()].map(g => {
    const credited = g.rows.filter(x => x.credit !== 'none');
    const spend = sum(g.rows, 'spend') || 0, sales = sum(credited, 'revenue'), purchases = sum(credited, 'purchases'), cSpend = sum(credited, 'spend');
    const ready = credited.filter(x => ok(x.purchases) && +x.purchases >= BEST_MIN_SALES && ok(x.roas)).sort((a, b) => b.roas - a.roas);
    const winner = g.rows.length > 1 && ready.length ? ready[0] : null;
    const verdict = !credited.length ? 'Sales are not split for this platform, so the test is read on clicks only.'
      : g.rows.length < 2 ? 'Only one ad has spent, so there is nothing to compare yet.'
      : winner ? winner.name + ' leads: ' + Math.round(winner.purchases) + ' sales at ' + winner.roas.toFixed(2) + 'x ROAS.' + (ready.length < 2 ? ' No other ad has 3 sales yet, so it is an early lead.' : '')
      : 'Too early: no ad has 3 sales yet.';
    return { ...g, spend: r2(spend), sales: sales == null ? null : r2(sales), purchases, roas: div(sales, cSpend), cpa: purchases > 0 ? cSpend / purchases : null, winner, verdict, credited: credited.length > 0 };
  }).sort((a, b) => b.spend - a.spend);
}
/* the test key of a row's ad set or campaign, the same key findTests gives the group (named tests are stored by it).
   The platform's id when the read carries one (a rename keeps the test), else the name: 'meta:<ad set id>',
   'meta:c<campaign id>' or 'meta:<campaign name>', 'google:g<ad group id>' or 'google:<campaign>|<ad group>',
   'google:c<campaign id>' or 'google:<campaign>'. */
export const metaSetKey = r => (r.setId || r.set ? 'meta:' + (r.setId || r.set) : null);
export const metaCampKey = r => (r.campaignId ? 'meta:c' + r.campaignId : r.campaign ? 'meta:' + r.campaign : null);
export const googleSetKey = r => (r.setId ? 'google:g' + r.setId : r.set ? 'google:' + r.campaign + '|' + r.set : null);
export const googleCampKey = r => (r.campaignId ? 'google:c' + r.campaignId : r.campaign ? 'google:' + r.campaign : null);
/** Everything the team can name as a test: each Meta ad set and campaign, each Google ad group and campaign, each TikTok
    campaign that spent in these dates, biggest spend first. -> [{ key, platform, level, name, campaign, ads, spend }] */
export function testTargets(rows = [], tiktok = []) {
  const out = new Map();
  const add = (key, base, r) => { if (!key) return; const t = out.get(key) || out.set(key, { key, ...base, ads: 0, spend: 0 }).get(key); t.ads++; t.spend += +r.spend || 0; };
  for (const r of rows) {
    if (r.lead) continue;
    if (r.platform === 'meta') { add(metaSetKey(r), { platform: 'meta', level: 'ad set', name: r.set || r.campaign, campaign: r.campaign }, r); add(metaCampKey(r), { platform: 'meta', level: 'campaign', name: r.campaign, campaign: r.campaign }, r); }
    else if (r.platform === 'google') { add(googleSetKey(r), { platform: 'google', level: 'ad group', name: r.set, campaign: r.campaign }, r); add(googleCampKey(r), { platform: 'google', level: 'campaign', name: r.campaign, campaign: r.campaign }, r); }
  }
  for (const r of tiktok) add('tiktok:' + r.id, { platform: 'tiktok', level: 'campaign', name: r.name, campaign: r.name }, r);
  return [...out.values()].map(t => ({ ...t, spend: r2(t.spend) })).sort((a, b) => b.spend - a.spend);
}

/* ---------- the test call (the shared engine, pages/tests/verdict.js) ---------- */
/** "Highlight winners by" on Creative > Tests. ROAS and cost per sale are Triple Whale's; money per is gated on sales
    per click (a two-proportion test), or 20 sales on every ad; a leader needs 3 sales. CTR is a rate on impressions. */
export const CX_TEST_METRICS = [
  { id: 'roas', label: 'ROAS', sales: true, gate: { id: 'cvr', base: 'clicks', label: 'sales per click' }, count: 'purchases', minLead: BEST_MIN_SALES },
  { id: 'cpa', label: 'Cost per sale', sales: true, lower: true, gate: { id: 'cvr', base: 'clicks', label: 'sales per click' }, count: 'purchases', minLead: BEST_MIN_SALES },
  { id: 'ctr', label: 'CTR', base: 'impressions', minBase: 1000, baseWord: 'impressions', unitWord: 'clicks' },
];
export const CX_TEST_RULES = { src: 'Triple Whale', unit: 'ad', minCount: 20, countWord: 'sales', countOne: 'sale', only: 'the only one with any sales' };
export const cxTestMetricOf = id => CX_TEST_METRICS.find(m => m.id === id) || CX_TEST_METRICS[0];
/** A test's ads as versions for the engine: sales per click, and an ad with spend and no sale costs "more than any"
    (it loses on cost per sale instead of leaving the test uncalled). */
export function testVersions(t) {
  return t.rows.map(r => ({ ...r, cvr: ok(r.purchases) && +r.clicks > 0 ? +r.purchases / +r.clicks : null,
    cpa: ok(r.cpa) ? r.cpa : ok(r.purchases) && +r.purchases === 0 && +r.spend > 0 ? Infinity : r.cpa }));
}

/** Why a platform shows no tests, and what to do next. */
export function noTestsWhy(id, { connected = true } = {}) {
  const what = id === 'google' ? 'a Google campaign or ad group' : id === 'tiktok' ? 'a TikTok campaign' : 'a Meta ad set or campaign';
  if (!connected) return platformOf(id).label + ' is not connected for this brand, so there is nothing to read.';
  return 'No ' + what + ' is named as a test in these dates. A test is found by its name: put the word Test in it, like "Test | Hook A vs B", and it shows here with each ad side by side.';
}

/* ---------- how it is calculated (the fold on every Creative page) ---------- */
export const HOW = {
  common: [
    'Sales, ROAS and cost per sale are Triple Whale’s last click credit for each ad, never a platform’s own count. These pages always read Triple Whale, so there is no attribution picker here.',
    'Spend, impressions, clicks, CTR, CPM and frequency are each platform’s own numbers.',
    'An order credited to two platforms counts on each, as in Triple Whale.',
  ],
  platforms: [
    'Meta: every ad that spent in the dates (the 400 biggest at most), with its ad set.',
    'Google: the 20 ads and the 20 Performance Max asset groups with the most spend. Asset groups get no Triple Whale credit of their own.',
    'TikTok and other platforms: read by campaign or as one total, so single ads are not listed.',
  ],
};
