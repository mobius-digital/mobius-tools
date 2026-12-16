/* Ads page: the pure parts (no DOM, no network), so node tests can prove them.
   Every number here comes from metrics.js rows (adsTable, ads) or the page's local reads (reads.js). What this file
   does is arrange them: filter, search, flatten, label, and the reconciliation rows that make a table add up to its
   total. The few ratios it forms (cost per lead, the truth check gap, funnel step rates) are listed in the page's
   open items to move into metrics.js; they are plain divisions of numbers the layer already returned. */

import { bucketize } from '../../kit/grain.js';

const ok = v => v != null && isFinite(+v);
const div = (a, b) => (ok(a) && ok(b) && +b !== 0 ? +a / +b : null);
const r2 = n => (n == null ? null : Math.round(n * 100) / 100);

/* ---------- delivery status ---------- */
const LIVE = new Set(['ACTIVE', 'ENABLED', 'ENABLE', 'enabled', 'active']);
const SCHEDULED = new Set(['SCHEDULED', 'PENDING_REVIEW', 'IN_PROCESS', 'WITH_ISSUES']);
/** The delivery word for a status from Meta or Google: Live, Scheduled, Off or null. */
export function deliveryOf(status) {
  if (!status) return null;
  if (LIVE.has(status)) return 'Live';
  if (SCHEDULED.has(String(status).toUpperCase())) return 'Scheduled';
  return 'Off';
}
/** Count of rows by delivery word at the top level (campaigns), plus the ads under them. */
export function statusCounts(campaigns = []) {
  const out = { all: campaigns.length, Live: 0, Scheduled: 0, Off: 0 };
  campaigns.forEach(c => { const d = deliveryOf(c.status) || 'Off'; out[d] = (out[d] || 0) + 1; });
  return out;
}

/* ---------- search and filter ---------- */
/** A search matches a name, or a card number typed alone ("429" finds "429-3 Range test"). */
export function matches(name, q) {
  const t = String(q || '').trim().toLowerCase();
  if (!t) return true;
  const n = String(name || '').toLowerCase();
  if (/^#?\d{2,5}$/.test(t)) return new RegExp('(^|[^0-9])' + t.replace('#', '') + '([^0-9]|$)').test(n);
  return n.includes(t);
}
/** Keep the tree rows that match the status tab and the search. A parent stays when any child matches; a
    matching parent keeps all its children. Returns new objects; the input is not changed. */
export function filterTree(rows = [], { status = 'all', q = '' } = {}) {
  const want = r => status === 'all' || (deliveryOf(r.status) || 'Off') === status;
  const walk = list => list.map(r => {
    const kids = r.children ? walk(r.children) : null;
    const self = want(r) && matches(r.name, q);
    if (self) return { ...r, children: r.children ? (q ? r.children : kids) : null };
    if (kids && kids.length) return { ...r, children: kids };
    return null;
  }).filter(Boolean);
  return walk(rows).map(r => ({ ...r, children: r.children && r.children.length ? r.children : null }));
}
/** Group by ads: every ad row, with its campaign and ad set names on it. */
export function flattenAds(campaigns = []) {
  const out = [];
  campaigns.forEach(c => (c.children || []).forEach(s => (s.children || []).forEach(a => out.push({ ...a, campaignName: c.name, adsetName: s.name, adsetId: s.id, children: null }))));
  return out;
}
/** Every ad set row with its campaign name. */
export function flattenSets(campaigns = []) {
  const out = [];
  campaigns.forEach(c => (c.children || []).forEach(s => out.push({ ...s, campaignName: c.name })));
  return out;
}

/* ---------- reconciliation ---------- */
/** The remainder row: what the total holds that the listed rows do not (ads now off, or credit Triple Whale
    could not tie to an ad). null when every key already adds up. keys: the summable columns. */
export function remainderRow(rows = [], total, keys = ['spend', 'revenue', 'purchases'], { tol = 0.01, name = 'Ads now off or not matched' } = {}) {
  if (!total) return null;
  const out = { id: 'remainder', name, level: 'remainder', muted: true, children: null };
  let any = false;
  keys.forEach(k => {
    if (!ok(total[k])) { out[k] = null; return; }
    const sum = rows.reduce((t, r) => t + (ok(r[k]) ? +r[k] : 0), 0);
    const gap = r2(+total[k] - sum);
    out[k] = Math.abs(gap) > tol ? gap : 0;
    if (Math.abs(gap) > tol) any = true;
  });
  return any ? out : null;
}
/** The sum of rows for each key, so a page can say whether rows plus remainder equal the total. */
export function sumRows(rows = [], keys = []) {
  const out = {};
  keys.forEach(k => { out[k] = r2(rows.reduce((t, r) => t + (ok(r[k]) ? +r[k] : 0), 0)); });
  return out;
}

/* ---------- derived cells (plain divisions of layer numbers; see the header) ---------- */
/** Adds cpl, gap ratios and funnel rates to a tree row (and its children). Lead rows carry no ROAS. */
export function derive(r) {
  const lead = r.objective === 'leads' || (ok(r.leads) && +r.leads > 0 && !(+r.purchases > 0));
  const out = {
    ...r,
    lead,
    cpl: div(r.spend, r.leads),
    revenueGap: div(r.platformRevenue, r.revenue),
    purchaseGap: div(r.platformPurchases, r.purchases),
    atcRate: div(r.atc, r.clicks),
    checkoutRate: div(r.checkouts, r.atc),
    buyRate: div(r.purchases, r.checkouts),
  };
  if (lead) { out.roasShown = null; out.cpaShown = null; } else { out.roasShown = r.roas; out.cpaShown = r.cpa; }
  if (r.children) out.children = r.children.map(derive);
  return out;
}
/** Share of the parent's spend for each child (the in-cell bar). Mutates nothing; returns new rows. */
export function withShares(rows = [], parentSpend = null) {
  const total = ok(parentSpend) ? +parentSpend : rows.reduce((t, r) => t + (ok(r.spend) ? +r.spend : 0), 0);
  return rows.map(r => ({ ...r, share: total > 0 && ok(r.spend) ? +r.spend / total : null, children: r.children ? withShares(r.children, r.spend) : null }));
}

/* ---------- first and last click ---------- */
/** The role word from first click and last click credit: Opener, Closer or Both (within 20%). */
export function roleOf(first, last) {
  if (!ok(first) && !ok(last)) return null;
  const f = +first || 0, l = +last || 0;
  if (f === 0 && l === 0) return null;
  if (Math.abs(f - l) <= 0.2 * Math.max(f, l)) return 'Both';
  return f > l ? 'Opener' : 'Closer';
}

/* ---------- enough data to judge (a fact from the rule thresholds: 2x goal cost spent and 3 days) ---------- */
/** { ready, spendPip, dayPip, words }. goalCost: the goal cost per sale; days: days since first spend. */
export function enoughData({ spend, days } = {}, goalCost) {
  const needSpend = ok(goalCost) ? 2 * +goalCost : null;
  const spendPip = needSpend == null || !ok(spend) ? null : +spend >= needSpend;
  const dayPip = ok(days) ? +days >= 3 : null;
  if (spendPip == null && dayPip == null) return { ready: null, spendPip, dayPip, words: null };
  const ready = spendPip !== false && dayPip !== false;
  let words = 'Ready to read';
  if (dayPip === false) words = `Day ${Math.max(1, Math.round(+days))} of 3`;
  else if (spendPip === false) words = `${Math.round((+spend / needSpend) * 100)}% of 2x goal spent`;
  return { ready, spendPip, dayPip, words };
}

/* ---------- the ad sheet (pages/ads/detail.js overview) ---------- */
/** A lead ad buys leads, not sales: judged on cost per lead, never ROAS (the table prints "Lead ads" there too). */
export const isLeadAd = ad => !!ad && (ad.lead === true || ad.obj === 'leads' || ad.objective === 'leads');
/** Where an ad (or an ad set) stands against the brand goal, from its own numbers (data, never a suggestion):
    'early' (under 3 days or under 2x the goal cost spent), 'meeting', 'under', or null (no goal, a lead ad with no
    lead goal, or nothing to judge on). goals: { goal (ROAS), goalCost (cost per sale), goalCpl (cost per lead) } */
export function goalRead(ad = {}, { goal, goalCost, goalCpl } = {}) {
  const { spend, roas, cpa, age, purchases } = ad;
  if (isLeadAd(ad)) {
    if (!ok(goalCpl)) return { state: null, words: 'Lead ad: no cost per lead goal' };
    const cpl = ok(ad.cpl) ? +ad.cpl : div(spend, ad.leads);
    if (ok(age) && +age < 3) return { state: 'early', words: `Too early: day ${Math.max(1, Math.round(+age))} of 3` };
    if (cpl == null) return { state: null, words: 'Not enough to read' };
    return cpl <= +goalCpl ? { state: 'meeting', words: 'At or under the cost per lead goal' } : { state: 'under', words: 'Over the cost per lead goal' };
  }
  if (!ok(goal) && !ok(goalCost)) return { state: null, words: 'No goal set' };
  const e = enoughData({ spend, days: age }, goalCost);
  if (e.ready === false) return { state: 'early', words: 'Too early: ' + e.words.replace(/^Day/, 'day') };
  let meets = null;
  if (ok(goal) && ok(roas)) meets = +roas >= +goal;
  else if (ok(goalCost) && ok(cpa)) meets = +cpa <= +goalCost;
  /* no sale at all after 2x the goal cost: under (only when the count says zero, never when it is unknown) */
  else if (ok(goalCost) && ok(spend) && +spend >= 2 * +goalCost && ok(purchases) && +purchases === 0) meets = false;
  else if (!ok(goalCost) && !(ok(purchases) && +purchases > 0)) return { state: 'early', words: 'Too early: no sale yet' };
  if (meets == null) return { state: null, words: 'Not enough to read' };
  return meets ? { state: 'meeting', words: 'At or over goal' } : { state: 'under', words: 'Under goal' };
}
/** The few numbers the sheet leads with, in order. resultSrc: who counts the sales ('triple_whale' or 'meta').
    No goal color while the ad is too early to judge. A lead ad: spend, leads, cost per lead, CTR, frequency, CPM. */
export function sheetTiles(ad, goals = {}, { resultSrc = goals.resultSrc || 'triple_whale' } = {}) {
  const early = goalRead(ad, goals).state === 'early';
  const tone = (v, g, lower) => (early || !ok(v) || !ok(g) ? '' : (lower ? +v <= +g : +v >= +g) ? 'good' : 'bad');
  const n = v => (ok(v) ? +v : null);
  const spend = { key: 'spend', label: 'Spend', value: n(ad.spend), format: 'money', src: 'meta' };
  const ctr = { key: 'ctr', label: 'CTR', value: n(ad.ctr), format: 'pct', src: 'meta' };
  const freq = { key: 'frequency', label: 'Frequency', value: n(ad.frequency), format: 'freq', src: 'meta' };
  if (isLeadAd(ad)) {
    const cpl = ok(ad.cpl) ? +ad.cpl : div(ad.spend, ad.leads);
    return [spend, { key: 'leads', label: 'Leads', value: n(ad.leads), format: 'count', src: 'meta' },
      { key: 'cpl', label: 'Cost per lead', value: cpl, format: 'money_precise', src: 'meta', goal: n(goals.goalCpl), goalFormat: 'money_precise', tone: tone(cpl, goals.goalCpl, true) },
      ctr, freq, { key: 'cpm', label: 'CPM', value: n(ad.cpm), format: 'money_precise', src: 'meta' }];
  }
  const f = funnelTiles(ad, resultSrc);
  return [spend,
    { key: 'sales', label: 'Sales', value: n(ad.purchases), format: 'count', src: resultSrc, sub: ok(ad.revenue) ? { value: +ad.revenue, format: 'money' } : null },
    { key: 'roas', label: 'ROAS', value: n(ad.roas), format: 'ratio', src: resultSrc, goal: n(goals.goal), tone: tone(ad.roas, goals.goal, false) },
    { key: 'cpa', label: 'CPA', value: n(ad.cpa), format: 'money_precise', src: resultSrc, goal: n(goals.goalCost), goalFormat: 'money', tone: tone(ad.cpa, goals.goalCost, true) },
    ...(f.length ? [{ ...ctr, note: 'Link clicks per impression' }, ...f] : [ctr, freq])];   // with the funnel, frequency lives under More numbers > delivery
}
/* Where the ad's funnel breaks (Cole 12-15): ATC and checkouts are Meta pixel counts, CVR is the attributed sales per
   link click. Only when the read carries them, so a page that has no funnel read shows six tiles, never dashes. */
function funnelTiles(ad, resultSrc) {
  if (!ok(ad.atc) && !ok(ad.checkouts)) return [];
  const pct = (a, b) => (ok(a) && ok(b) && +b > 0 ? (+a / +b * 100).toFixed(1) + '%' : null);
  const cvr = ok(ad.cvr) ? +ad.cvr : div(ad.purchases, ad.clicks);
  const atcOf = pct(ad.atc, ad.clicks), coOf = pct(ad.checkouts, ad.atc);
  return [
    { key: 'atc', group: 'funnel', label: 'ATC', value: ok(ad.atc) ? +ad.atc : null, format: 'count', src: 'meta', note: atcOf ? atcOf + ' of link clicks' : null },
    { key: 'checkouts', group: 'funnel', label: 'Checkouts', value: ok(ad.checkouts) ? +ad.checkouts : null, format: 'count', src: 'meta', note: coOf ? coOf + ' of ATC' : null },
    { key: 'cvr', group: 'funnel', label: 'CVR', value: cvr, format: 'pct', src: resultSrc, note: ok(ad.purchases) && ok(ad.clicks) ? `${Math.round(+ad.purchases).toLocaleString('en-US')} of ${Math.round(+ad.clicks).toLocaleString('en-US')} link clicks` : null }];
}
/** The ad set beside the ad (ad set first): its numbers, how many ads, this ad's share of its spend, its goal read.
    A set with neither ROAS nor cost per sale gets no verdict. */
export function setCard(adset, siblings = [], ad = {}, goals = {}) {
  if (!adset) return null;
  const spend = ok(adset.spend) ? +adset.spend : null;
  const roas = ok(adset.roas) ? +adset.roas : null, cpa = ok(adset.cpa) ? +adset.cpa : null;
  const lead = isLeadAd(ad);
  const read = lead ? { state: null, words: 'Lead ad set' } : roas == null && cpa == null ? { state: null, words: 'Not enough to read' } : goalRead({ spend, roas, cpa, purchases: adset.purchases }, goals);
  return {
    name: adset.name || 'Ad set', spend, roas, cpa,
    purchases: ok(adset.purchases) ? +adset.purchases : null, ads: siblings.length || null,
    share: div(ad.spend, spend), read, lead,
  };
}

/* ---------- column presets (Page book: Ads > Meta, block 5) ---------- */
export const META_PRESETS = [
  { id: 'performance', label: 'Performance', text: 'Is each campaign, ad set and ad paying back against the goal?',
    columns: ['delivery', 'budget', 'spend', 'revenue', 'roas', 'cpa', 'purchases', 'ctr', 'cpm', 'frequency'], missing: 'CTR (outbound) and cost per outbound click: not connected yet, so CTR here is link CTR' },
  /* id 'truth' kept so old links still open it; the name is vendor neutral (rule 4) */
  { id: 'truth', label: 'Meta vs pixel', text: "Orders Meta claims beside the orders the pixel credits, and how many times higher Meta is.",
    columns: ['spend', 'platformPurchases', 'pixelPurchases', 'purchaseGap'], missing: "Meta's count split by click and view, and each ad set's attribution setting: not connected yet" },
  { id: 'delivery', label: 'Delivery', text: 'What the money bought: reach, frequency, clicks and cost per click.',
    columns: ['spend', 'impressions', 'cpm', 'clicks', 'ctr', 'cpc', 'frequency'], missing: 'Outbound clicks, and reach and frequency for 7 and 30 days per ad set: not connected yet' },
  { id: 'creative', label: 'Creative', text: 'How each ad holds attention and what it sells.',
    columns: ['spend', 'hook', 'hold', 'ctr', 'cpm', 'purchases', 'roas', 'firstClick', 'lastClick', 'role', 'age'], missing: 'CTR (outbound): not connected yet, so CTR here is link CTR' },
  { id: 'funnel', label: 'Funnel', text: 'Clicks to carts to checkouts to purchases, each rate on its own base.',
    columns: ['clicks', 'atc', 'atcRate', 'checkouts', 'checkoutRate', 'purchases', 'buyRate'], missing: 'Landing page views: not connected yet' },
  { id: 'leads', label: 'Leads', text: 'Lead campaigns judged on cost per lead, never ROAS.',
    columns: ['delivery', 'spend', 'leads', 'cpl', 'ctr', 'cpm'], missing: 'Leads that bought, revenue per lead and form completion: not connected yet' },
  { id: 'budget', label: 'Budget', text: 'Budgets as Meta holds them now, and the spend in this window.',
    columns: ['delivery', 'budget', 'spend', 'purchases', 'cpa', 'enough'], missing: 'Learning stage, bid strategy, spend caps and active ads of 50: not connected yet' },
  { id: 'audience', label: 'Audience', text: 'Who each ad set is allowed to reach.',
    columns: ['delivery', 'spend', 'purchases', 'cpa'], missing: 'Includes, excludes, Advantage+ audience, geo, age, audience size and the new vs existing split: not connected yet' },
];
export const presetById = id => META_PRESETS.find(p => p.id === id) || META_PRESETS[0];

/* ---------- Google ---------- */
const TYPE_LABEL = { SEARCH: 'Search', PERFORMANCE_MAX: 'Performance Max', SHOPPING: 'Shopping', DISPLAY: 'Display', VIDEO: 'YouTube', DEMAND_GEN: 'Demand Gen', DISCOVERY: 'Demand Gen', SMART: 'Smart', LOCAL: 'Local', APP: 'App' };
export const googleType = t => TYPE_LABEL[String(t || '').toUpperCase()] || (t ? String(t).charAt(0) + String(t).slice(1).toLowerCase().replace(/_/g, ' ') : 'Other');
/** Google campaigns from the Google Ads read, in table shape, with Google's own conversions and value. */
export function googleRows(campaigns = []) {
  return campaigns.map(c => ({
    id: String(c.id), name: c.name, status: c.status || null, type: googleType(c.type), budget: ok(c.budget) ? +c.budget : null, budgetShared: !!c.budget_shared,
    spend: ok(c.spend) ? +c.spend : null, impressions: ok(c.impressions) ? +c.impressions : null, clicks: ok(c.clicks) ? +c.clicks : null,
    conversions: ok(c.conversions) ? +c.conversions : null, value: ok(c.value) ? +c.value : null,
    ctr: div(c.clicks, c.impressions), cpc: div(c.spend, c.clicks), roas: div(c.value, c.spend), cpa: div(c.spend, c.conversions), children: null,
  }));
}
/** The row a campaign lands on in "Google by campaign type": its type, with Search campaigns named for the brand
    split out as 'Brand search' (Google has no brand type; the campaign name says it). */
export const typeRowOf = r => (r.type === 'Search' && /\bbrand/i.test(String(r.name || '')) ? 'Brand search' : r.type || 'Other');
/** Google campaigns summed by type. Rows add up to the campaign rows by construction. */
export function byType(rows = []) {
  const m = new Map();
  rows.forEach(r => {
    const k = typeRowOf(r);
    const t = m.get(k) || { id: k, name: k, spend: 0, clicks: 0, impressions: 0, conversions: 0, value: 0, campaigns: 0 };
    ['spend', 'clicks', 'impressions', 'conversions', 'value'].forEach(f => { t[f] += ok(r[f]) ? +r[f] : 0; });
    t.campaigns += 1; m.set(k, t);
  });
  const total = [...m.values()].reduce((s, r) => s + r.spend, 0);
  return [...m.values()].map(r => ({ ...r, spend: r2(r.spend), value: r2(r.value), roas: div(r.value, r.spend), cpa: div(r.spend, r.conversions), share: total > 0 ? r.spend / total : null }))
    .sort((a, b) => b.spend - a.spend);
}
/** Search terms in table shape. */
export function termRows(terms = []) {
  return terms.map((t, i) => ({ id: 't' + i, name: t.term, status: t.status || null, campaign: t.campaign || null, adGroup: t.ad_group || null,
    impressions: ok(t.impressions) ? +t.impressions : null, clicks: ok(t.clicks) ? +t.clicks : null, spend: ok(t.spend) ? +t.spend : null,
    conversions: ok(t.conversions) ? +t.conversions : null, value: ok(t.value) ? +t.value : null, cpc: div(t.spend, t.clicks), roas: div(t.value, t.spend), children: null }));
}
/** "Search term spend" (one bar, three parts): terms that got a sale, terms that got none, and the search spend
    Google does not show by term (search campaign spend less the listed terms' spend; never below 0). searchSpend:
    the Search and Brand search campaigns' spend, null when unknown (then no hidden part). */
export function searchSplit(rows = [], searchSpend = null) {
  const t = termSplit(rows);
  const shown = (t.sold.spend || 0) + (t.none.spend || 0);
  const hidden = ok(searchSpend) ? Math.max(0, r2(+searchSpend - shown)) : null;
  const total = shown + (hidden || 0);
  const share = v => (total > 0 && ok(v) ? v / total : null);
  return { sold: { ...t.sold, share: share(t.sold.spend) }, none: { ...t.none, share: share(t.none.spend) }, hidden: hidden == null ? null : { spend: hidden, share: share(hidden) }, total: r2(total) };
}
/** Spend on terms that converted vs did not. */
export function termSplit(rows = []) {
  const sold = rows.filter(r => +r.conversions > 0), none = rows.filter(r => !(+r.conversions > 0));
  const s = list => r2(list.reduce((t, r) => t + (ok(r.spend) ? +r.spend : 0), 0));
  return { sold: { count: sold.length, spend: s(sold) }, none: { count: none.length, spend: s(none) } };
}

/* ---------- the address (the page's own keys after '?', beside the kit's) ---------- */
/** Read the page's own keys from a query string: tab, preset, group, status, q. */
export function parsePageQuery(qs) {
  const q = new URLSearchParams(String(qs || '').replace(/^\?/, ''));
  return { tab: q.get('tab') || null, grain: ['day', 'week', 'month'].includes(q.get('grain')) ? q.get('grain') : null, chg: q.get('chg') === 'all' ? 'all' : 'team', preset: q.get('preset') || null, group: q.get('group') === 'ads' ? 'ads' : 'tree', status: ['Live', 'Scheduled', 'Off'].includes(q.get('status')) ? q.get('status') : 'all', q: q.get('q') || '', ad: q.get('ad') || null };
}
/** Merge a patch of the page's own keys into a query string, dropping defaults. Other keys are kept. */
export function pageQuery(patch = {}, keep = '') {
  const q = new URLSearchParams(String(keep || '').replace(/^\?/, ''));
  const dflt = { group: 'tree', status: 'all', q: '', preset: 'performance', tab: null, ad: null, grain: null, chg: 'team' };
  Object.entries(patch).forEach(([k, v]) => { if (v == null || v === '' || v === dflt[k]) q.delete(k); else q.set(k, v); });
  return q.toString();
}

/* ---------- rows at the level the Rows picker shows (one walk for the rows and the tab counts) ---------- */
/** The rows for a level ('campaign' | 'adset' | 'ad'). The search keeps a match's parents and a matching parent
    keeps its children; the status tab then keeps the rows at this level whose OWN delivery matches, so the count on
    a tab is always the number of rows under it. */
export function levelRows(rows = [], { status = 'all', q = '', level = 'campaign' } = {}) {
  const base = filterTree(rows, { q });
  const list = level === 'ad' ? flattenAds(base) : level === 'adset' ? flattenSets(base).map(s => ({ ...s, children: null })) : base;
  return status === 'all' ? list : list.filter(r => (deliveryOf(r.status) || 'Off') === status);
}
/** { all, Live, Scheduled, Off } for a level, counted by the same walk as levelRows. */
export function levelCounts(rows = [], { q = '', level = 'campaign' } = {}) {
  const all = levelRows(rows, { q, level });
  const out = { all: all.length, Live: 0, Scheduled: 0, Off: 0 };
  all.forEach(r => { out[deliveryOf(r.status) || 'Off'] += 1; });
  return out;
}
export const LEVEL_WORD = { campaign: ['campaign', 'campaigns'], adset: ['ad set', 'ad sets'], ad: ['ad', 'ads'] };

/* ---------- reconciliation of the listed rows (no remainder) against the total ---------- */
/** { state: 'ok' | 'remainder' | 'warn', rem: { spend, revenue }, share } from the listed rows only.
    ok: the listed rows add up to the total within tol. remainder: some spend or sales sit in ads now off or not
    matched. warn: that remainder is over warnShare of total spend. */
export function reconcile(rows = [], total, { keys = ['spend', 'revenue'], tol = 0.5, warnShare = 0.05 } = {}) {
  if (!total) return null;
  const listed = rows.filter(r => r.level !== 'remainder');
  const sum = sumRows(listed, keys);
  const rem = {};
  let off = false;
  keys.forEach(k => { const t = ok(total[k]) ? +total[k] : null; rem[k] = t == null ? null : r2(t - sum[k]); if (rem[k] != null && Math.abs(rem[k]) > tol) off = true; });
  if (!off) return { state: 'ok', rem, share: 0 };
  const share = ok(total.spend) && +total.spend > 0 && rem.spend != null ? Math.abs(rem.spend) / +total.spend : null;
  return { state: share != null && share > warnShare ? 'warn' : 'remainder', rem, share };
}

/* ---------- the daily chart's days (sales campaigns only for the needed line) ---------- */
/** Spend per day on sales campaigns, from the paid read's series[].camps (spend per campaign id) and the tree's
    campaign objectives. null when the split is not in the read. No lead campaigns: the day's spend as it is. */
export function salesSpendDays(series = [], campaigns = []) {
  const lead = new Set(campaigns.filter(c => c.objective === 'leads').map(c => String(c.id)));
  if (!series.length) return null;
  if (!lead.size) return series.map(d => ({ date: d.date, value: ok(d.spend) ? +d.spend : null }));
  if (!series.every(d => d.camps && typeof d.camps === 'object')) return null;
  return series.map(d => ({ date: d.date, value: r2(Object.entries(d.camps).reduce((t, [id, v]) => t + (lead.has(String(id)) || !ok(v) ? 0 : +v), 0)) }));
}
/** The chart's days: spend (every campaign, the bars), salesSpend (the needed line's base), credited sales, ROAS
    on sales campaigns, the compare sales. salesSpend null on a day = no needed step that day. */
export function chartDays({ spend = [], sales = [], roas = [], salesSpend = null, compare = null, leadSpend = false } = {}) {
  const s0 = new Map(sales.map(p => [p.date, p.value]));
  const r0 = new Map(roas.map(p => [p.date, p.value]));
  const ss = salesSpend ? new Map(salesSpend.map(p => [p.date, p.value])) : null;
  return spend.map((p, i) => {
    const sv = s0.has(p.date) ? s0.get(p.date) : null;
    const base = ss ? (ss.has(p.date) ? ss.get(p.date) : null) : leadSpend ? null : p.value;
    return { date: p.date, spend: p.value, salesSpend: base, sales: sv, roas: ss ? div(sv, base) : r0.has(p.date) ? r0.get(p.date) : null, compareSales: compare && compare[i] ? compare[i].value : null };
  });
}

/* ---------- small compare and tracking facts ---------- */
/** A compare object like the layer's ({ value, delta, deltaPct, better }) from two plain numbers. */
export function compareFrom(now, then, betterUp = true) {
  if (!ok(then)) return null;
  const delta = ok(now) ? +now - +then : null;
  return { value: +then, delta: r2(delta), deltaPct: delta != null && +then ? delta / Math.abs(+then) : null, better: delta == null || delta === 0 ? null : betterUp ? delta > 0 : delta < 0 };
}
/** The tracking line from numbers already on the page: Meta's own purchases beside Triple Whale's. */
export function trackingWords(total) {
  if (!total || !ok(total.platformPurchases) || !ok(total.purchases)) return null;
  const m = +total.platformPurchases, t = +total.purchases;
  const ratio = t > 0 ? m / t : null;
  /* vendor neutral (rule 4): the pixel, not the vendor behind it */
  return { label: 'Meta vs pixel', value: `Meta ${m.toLocaleString('en-US')} orders, pixel ${t.toLocaleString('en-US')}` + (ratio != null ? `, ${ratio.toFixed(2)}x` : ''), tone: null };
}
/** Phone column order: the result columns first, delivery and budget after them. */
export function phoneOrder(cols = []) {
  const back = ['delivery', 'budget'];
  return [...cols.filter(c => !back.includes(c)), ...cols.filter(c => back.includes(c))];
}

/* ---------- the chart's grain (Cole fix 4): days summed into weeks or months, ratios from their parts ---------- */
/** grainDays(days, grain, { from, to, weekStart }): the chart's days ({ date, spend, salesSpend, sales, roas,
    compareSales }) summed per week or month. ROAS per bucket = sales / sales campaign spend of that bucket, never a
    mean of daily ROAS. compareSales is already aligned day by day to this window (the same-length earlier period),
    so summing it on this window's buckets keeps the same grain. Day and hour grain return the days as they are,
    each with full: true. Each bucket carries from, to, days and full (false when the range edge cuts it). */
export function grainDays(days = [], grain = 'day', o = {}) {
  if (grain !== 'week' && grain !== 'month') return days.map(d => ({ ...d, full: true, days: 1 }));
  const pts = k => days.map(d => ({ date: d.date, value: d[k] }));
  const sp = bucketize(pts('spend'), grain, o), ss = bucketize(pts('salesSpend'), grain, o), sa = bucketize(pts('sales'), grain, o), cs = bucketize(pts('compareSales'), grain, o);
  const by = list => new Map(list.map(b => [b.key, b.value]));
  const S = by(ss), A = by(sa), C = by(cs);
  return sp.map(b => {
    const sales = A.has(b.key) ? A.get(b.key) : null, base = S.has(b.key) ? S.get(b.key) : null;
    return { date: b.key, from: b.from, to: b.to, days: b.days, full: b.full, spend: b.value, salesSpend: base, sales, roas: div(sales, base), compareSales: C.has(b.key) ? C.get(b.key) : null };
  });
}
/** Meta spend by hour from the pacing read's running totals (today_cum, l7_cum): each hour's own spend. */
export function hoursFromCum(cum = []) {
  if (!Array.isArray(cum)) return [];
  return cum.map((v, i) => (ok(v) ? r2(+v - (i && ok(cum[i - 1]) ? +cum[i - 1] : 0)) : null));
}

/* ---------- change lists: team and app actions first, platform events behind a toggle ---------- */
/** True for an event the platform logged on its own (Meta "Ad delivered", "Account billed"; a Google auto change),
    false for a change a person or the app made. actor: the row's actor; the platform's own name or none is an event. */
export function isPlatformEvent(actor, platform = 'Meta') {
  const a = String(actor || '').trim();
  if (!a) return true;
  return new RegExp('^(' + platform + '|facebook|meta|google|google ads|system|automated)$', 'i').test(a);
}

/* ---------- zero result rows ---------- */
/** A row that spent and has no result: sales rows with 0 purchases, Google rows with 0 conversions. Lead rows and
    the remainder row are never flagged. key: the result column. */
export function zeroResult(r, key = 'purchases') {
  if (!r || r.level === 'remainder' || r.level === 'total' || r.lead) return false;
  return ok(r.spend) && +r.spend > 0 && ok(r[key]) && +r[key] === 0;
}

/* ---------- chart decisions (2026-11-29): the tiles, the ad sheet's cards ---------- */
/** The tile trends at the page grain: days [{ date, spend, salesSpend, sales, purchases }] summed per bucket (week or
    month past 31 days), each ratio from its parts: ROAS = sales / sales campaign spend, CPA = sales campaign spend /
    orders. -> { labels, spend, sales, roas, orders, cpa } (arrays of the same length). */
export function tileSeries(days = [], grain = 'day', o = {}) {
  const g = grain === 'week' || grain === 'month' ? grain : 'day';
  const base = d => (d.salesSpend !== undefined && d.salesSpend !== null ? d.salesSpend : d.spend);
  let rows;
  if (g === 'day') rows = days.map(d => ({ key: d.date, spend: d.spend, salesSpend: base(d), sales: d.sales, purchases: d.purchases }));
  else {
    const pts = k => days.map(d => ({ date: d.date, value: k === 'salesSpend' ? base(d) : d[k] }));
    const by = list => new Map(list.map(b => [b.key, b.value]));
    const sp = bucketize(pts('spend'), g, o), S = by(bucketize(pts('salesSpend'), g, o)), A = by(bucketize(pts('sales'), g, o)), P = by(bucketize(pts('purchases'), g, o));
    rows = sp.map(b => ({ key: b.key, spend: b.value, salesSpend: S.has(b.key) ? S.get(b.key) : null, sales: A.has(b.key) ? A.get(b.key) : null, purchases: P.has(b.key) ? P.get(b.key) : null }));
  }
  return { labels: rows.map(r => r.key), spend: rows.map(r => (ok(r.spend) ? +r.spend : null)), sales: rows.map(r => (ok(r.sales) ? +r.sales : null)),
    orders: rows.map(r => (ok(r.purchases) ? +r.purchases : null)), roas: rows.map(r => div(r.sales, r.salesSpend)), cpa: rows.map(r => div(r.salesSpend, r.purchases)) };
}

/** "Spend by placement": Meta's placement split for one ad. The track is 100% of the ad's spend (the sum of its
    placements), so a 47.8% placement fills about half (the old bug scaled to the biggest row). Orders and CPA are
    Meta's own count (the pixel does not split by placement); showOrders is false under 5 orders in all.
    -> { rows: [{ name, spend, share, orders, cpa }], total, orders, showOrders } */
/** A placement name as Meta's two parts read it, said once: 'Audience Network Audience Network' -> 'Audience Network',
    'Facebook facebook notification' -> 'Facebook notification', 'unknown unknown' -> 'Unknown'. */
export function placementName(key) {
  const seen = new Set(), out = [];
  String(key || '').split(/\s+/).filter(Boolean).forEach(w => { const k = w.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(w); } });
  const t = out.join(' ') || 'Other';
  return t.charAt(0).toUpperCase() + t.slice(1);
}
export function placementRows(list = []) {
  const rows = (list || []).map(p => ({ name: placementName(p.key || p.name), spend: ok(p.spend) ? +p.spend : 0, orders: ok(p.meta_purchases) ? +p.meta_purchases : ok(p.orders) ? +p.orders : null }))
    .filter(r => r.spend > 0).sort((a, b) => b.spend - a.spend);
  const total = r2(rows.reduce((t, r) => t + r.spend, 0));
  const orders = rows.reduce((t, r) => t + (r.orders || 0), 0);
  return { rows: rows.map(r => ({ ...r, share: total > 0 ? r.spend / total : null, cpa: div(r.spend, r.orders) })), total, orders, showOrders: orders >= 5 };
}

/** "Video retention": the points of a curve. curve: the read's share of impressions still watching at 3 seconds, 25%,
    50%, 75% and the end ([v3, p25, p50, p75, p100]); the drawn line starts at 100% at 0. -> [{ label, value }] */
export const RETENTION_STEPS = ['Start', '3 sec', '25%', '50%', '75%', 'End'];
export function retentionPoints(curve) {
  if (!Array.isArray(curve) || curve.length < 5 || !curve.some(v => ok(v) && +v > 0)) return null;
  return RETENTION_STEPS.map((label, i) => ({ label, value: i === 0 ? 1 : ok(curve[i - 1]) ? Math.max(0, Math.min(1, +curve[i - 1])) : null }));
}
/** The brand's median video, step by step, from every video ad's curve (the gray line). null under 3 videos. */
export function medianCurve(curves = []) {
  const ok5 = (curves || []).filter(c => Array.isArray(c) && c.length >= 5 && c.every(v => ok(v)));
  if (ok5.length < 3) return null;
  const med = a => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  return [0, 1, 2, 3, 4].map(i => med(ok5.map(c => +c[i])));
}

const mean = a => { const v = a.filter(x => ok(x)).map(Number); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; };
/** "CTR and frequency by day": the fading read the refresh rule uses, the last 7 days against the 7 before, from the
    ad's days (whatever the page range). -> { ctr, frequency, from, to } as changes (0.33 = up 33%); null without 14 days. */
export function fadeRead(days = []) {
  const d = (days || []).filter(x => x && x.date).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
  if (d.length < 14) return null;
  const last = d.slice(-7), prev = d.slice(-14, -7);
  const avgCtr = list => { const c = list.reduce((t, x) => t + (ok(x.clicks) ? +x.clicks : 0), 0), i = list.reduce((t, x) => t + (ok(x.impressions) ? +x.impressions : 0), 0); return i > 0 ? c / i : mean(list.map(x => x.ctr)); };
  const avgF = list => mean(list.map(x => x.frequency));
  const ch = (a, b) => (ok(a) && ok(b) && +b !== 0 ? +a / +b - 1 : null);
  return { ctr: ch(avgCtr(last), avgCtr(prev)), frequency: ch(avgF(last), avgF(prev)), from: last[0].date, to: last[last.length - 1].date };
}
/** The fading words, printed under the chart: 'CTR down 33%, frequency up 154%'. */
export function fadeWords(f) {
  if (!f) return null;
  const w = (name, v) => (v == null ? null : `${name} ${v >= 0 ? 'up' : 'down'} ${Math.round(Math.abs(v) * 100)}%`);
  return [w('CTR', f.ctr), w('frequency', f.frequency)].filter(Boolean).join(', ') || null;
}

/** "Ad timeline": the stretches of days the ad was on (days with spend), each { from, to, days }. */
export function spansFrom(days = []) {
  const on = (days || []).filter(x => x && x.date && ok(x.spend) && +x.spend > 0).map(x => x.date).sort();
  const out = [];
  const next = d => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
  on.forEach(d => { const last = out[out.length - 1]; if (last && next(last.to) === d) { last.to = d; last.days += 1; } else out.push({ from: d, to: d, days: 1 }); });
  return out;
}
/** The changes that belong on one ad's timeline: the ad's own, and its ad set going on or off. */
export function adChanges(rows = [], { adId, adsetId } = {}) {
  const onOff = /(turn|paus|resum|activ|\bon\b|\boff\b)/i;
  return (rows || []).filter(r => r && (String(r.objectId) === String(adId) || (adsetId && String(r.objectId) === String(adsetId) && onOff.test(r.summary || ''))));
}

/** "Sales by attribution model": the rows in rule 4 order. got: { [modelId]: { spend, revenue, purchases } } for the
    models read; a model with no read is a row that says "Not connected". -> [{ id, label, orders, sales, roas, cpa,
    ready }] */
export const AD_MODEL_ROWS = [
  { id: 'tw_first', label: 'First click' }, { id: 'tw_pixel', label: 'Last click' },
  { id: 'tw_triple', label: 'Triple Attribution' }, { id: 'tw_triple_views', label: 'Triple Attribution + views' },
  { id: 'platform', label: 'Meta (7 day click, 1 day view)' }, { id: 'platform_1dc', label: 'Meta (1 day click)' },
];
export function attrRows(got = {}) {
  return AD_MODEL_ROWS.map(m => {
    const g = got[m.id];
    if (!g) return { ...m, ready: false, orders: null, sales: null, roas: null, cpa: null };
    return { ...m, ready: true, orders: ok(g.purchases) ? +g.purchases : null, sales: ok(g.revenue) ? +g.revenue : null, roas: div(g.revenue, g.spend), cpa: div(g.spend, g.purchases) };
  });
}
/** Days summed: { spend, revenue, purchases }. */
export function sumDays(days = []) {
  const s = k => r2((days || []).reduce((t, d) => t + (ok(d[k]) ? +d[k] : 0), 0));
  return { spend: s('spend'), revenue: s('revenue'), purchases: s('purchases') };
}

/** "Share of ad set spend": the set's ads, biggest first, each a share of the set's spend; the anchor (70%+). */
export const ANCHOR_SHARE = 0.7;
export function setShareRows(ads = [], setSpend = null) {
  const total = ok(setSpend) && +setSpend > 0 ? +setSpend : ads.reduce((t, a) => t + (ok(a.spend) ? +a.spend : 0), 0);
  return ads.slice().sort((a, b) => (b.spend || 0) - (a.spend || 0)).map(a => {
    const share = total > 0 && ok(a.spend) ? +a.spend / total : null;
    return { ...a, share, anchor: share != null && share >= ANCHOR_SHARE };
  });
}

/* The ad's funnel as a route (Cole 12-15, Construct routed-line): link clicks, ATC, checkouts (Meta pixel), then sales
   (the attribution source). Between two pixel steps the hop carries its share of the step before; a step under 10 is
   too thin for a share (rate null, thin true). The last hop changes source, so it carries no rate: CVR sits on Sales.
   -> null when the read has no funnel. */
export function funnelRoute(ad, resultSrc = 'triple_whale') {
  if (!ad || (!ok(ad.atc) && !ok(ad.checkouts))) return null;
  const n = v => (ok(v) ? +v : null);
  const clicks = n(ad.clicks), atc = n(ad.atc), co = n(ad.checkouts), sales = n(ad.purchases);
  const cvr = ok(ad.cvr) ? +ad.cvr : div(sales, clicks);
  const hop = (a, b, of) => {
    const thin = a == null || a < 10;
    return { rate: thin || b == null ? null : Math.min(b / a, 1), raw: thin || b == null ? null : b / a, thin, of };
  };
  return {
    stages: [
      { key: 'clicks', label: 'Link clicks', value: clicks, src: 'meta', money: n(ad.spend), moneyWord: 'spent', note: ok(ad.ctr) ? 'CTR ' + (+ad.ctr * 100).toFixed(1) + '%' : null },
      { key: 'atc', label: 'ATC', value: atc, src: 'meta' },
      { key: 'checkouts', label: 'Checkouts', value: co, src: 'meta' },
      { key: 'sales', label: 'Sales', value: sales, src: resultSrc, money: n(ad.revenue), moneyWord: 'in sales', note: cvr != null ? 'CVR ' + (cvr * 100).toFixed(1) + '%' : null }],
    hops: [hop(clicks, atc, 'of link clicks'), hop(atc, co, 'of ATC'), { rate: null, raw: null, thin: false, of: null, cross: true }],
  };
}
