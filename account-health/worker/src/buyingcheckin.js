/* BUYING CHECK-IN (2026-12-09). The page Cole opens twice a day (morning: decide, afternoon: safety), one brand at a
 * time: store MER and cost per sale against goal, the Meta to site funnel with its weakest step, three views of who
 * gets credit, budget moves on every campaign or ad set budget, and the Yes and No he taps. Owner only.
 *
 * Routes (owner only, 403 for anyone else):
 *   GET  /api/buying-checkin                 the brand chips: store MER (7 days), floor, goal, budget moves open
 *   GET  /api/buying-checkin?act=<brand>     one brand, the calls half (fast, D1 only): store MER, goals, budget
 *                                            moves, this check-in's decisions. ?slot=YYYY-MM-DD:am|pm, ?fresh=1
 *   GET  /api/buying-checkin?act=<brand>&part=why
 *                                            one brand, the why half (slow: Triple Whale's live pixel read): the store
 *                                            hero, funnel (this 7 days vs the 7 before), the 3 views of credit
 *
 * SPEED (2026-12-09 rework, Cole: "It's super slow"): the first version read every brand one after the other for the
 * chips, then read the open brand again whole, live Triple Whale included, before anything showed. Now the chips read
 * every brand at the same time, and keep each brand's store MER and budget moves (the "core") for 10 minutes, so the
 * calls half of the first brand answers from memory; the Triple Whale reads live only in the why half, which the page
 * asks for after the calls are on screen, one brand at a time.
 *   POST /api/buying-checkin/decide  {act, slot, move_id, kind, decision: yes|no|clear, note?, write_id?}
 *                                    records a Yes or No for one move in one check-in (the Meta change itself goes
 *                                    through /api/meta/write first, from the page, with client_why and undo)
 *   POST /api/buying-checkin/rule    {key, answer: yes|no|clear}  Cole's answer to one of the four open rule questions
 *
 * WHERE EVERY NUMBER COMES FROM (nothing new is measured here):
 *   Store MER            online store sales (Shopify source 'web', the Morning report's own read: morningreport.js
 *                        brandSeries) over all ad spend (worker.js spendFor). Floor = the brand's goal ROAS.
 *   Meta spend, CPM, frequency, click-through, clicks
 *                        daily_insights (Meta's own numbers). Frequency = impressions / daily reach, so it is the
 *                        average day's frequency, and says so.
 *   Site visits, add to cart, purchases (funnel)
 *                        Triple Whale's pixel through the summary page (pixelVisitSessions, pixelUniqueSessionsAtc,
 *                        pixelPurchases), read live for the two windows and kept 30 minutes.
 *   Checkouts started    NOT WIRED: Triple Whale's summary page has no checkout count. Shown as "not wired".
 *   Sales, cost per sale, ROAS
 *                        tw_ad_attr on Meta ads (ads table), model lastPlatformClick (the house default). First click
 *                        = model fullFirstClick. Meta's own count = daily_insights purchases and revenue, shown only as
 *                        the third opinion.
 *   New customers        Triple Whale (or Shopify through the store switch) newCustomersOrders / totalOrders.
 *   Budget moves         meta_campaigns (campaign budget) and meta_adsets (ad set budget), active, sales campaigns only;
 *                        spend from ad_daily, sales from tw_ad_attr lastPlatformClick through the ads table.
 * A number that cannot be read is null, never 0. No em or en dashes in any string.
 *
 * ONE CALLS ENGINE (2026-12-11): the calls are made in buyingcalls.js (callsFor) on the brand's one goal (goalFor: the
 * measure and Meta goal saved in Brand settings, the same rulesFor + goalOf the rule rows use). This file only reads:
 * the budgets and what sits under them (buyTree), store MER for yesterday, 3 and 7 days on the brand's MER channels,
 * and the rules doc. `moves` in the answer is the engine's calls in the page's old shape (movesFrom) until the page is
 * rebuilt; `calls` is the new shape. /api/buyer-list drops any row the engine speaks for (buyerlist.js). */
import { brandSeries, colOf, noDash } from './morningreport.js';
import { eligible } from './colemorning.js';
import { readShop, storeSwitchMany } from '../../../profit/worker/src/storesource.js';
import { goalFor, callsFor, movesFrom } from './buyingcalls.js';
import { shopChannelDays, sumDays } from './dailychannels.js';
import { buildLaunch, handleLaunchPost } from './buyinglaunch.js';

const TW_IDS = ['netSales', 'totalSales', 'totalNetTaxes', 'totalOrders', 'newCustomersOrders', 'blendedAds', 'fb_ads_spend', 'ga_adCost', 'pixelCostPerSession'];
const TW_FUNNEL = { visits: 'pixelVisitSessions', atc: 'pixelUniqueSessionsAtc', purchases: 'pixelPurchases' };
const LEAD_OBJ = /lead|engagement|traffic|awareness|reach|video|message|app_install/i;
const PROSPECTING = /new people|prospect/i;
const CACHE_MS = 30 * 60e3;
export const RULE_KEYS = ['cbo_testing', 'test_minimum', 'atc_in_cut', 'mon_thu'];

/* ---------- small helpers ---------- */
const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
const usd = v => `$${Math.round(v).toLocaleString('en-US')}`;
const usd2 = v => `$${(Math.round(v * 100) / 100).toFixed(2)}`;
const pct1 = v => `${(Math.round(v * 1000) / 10).toFixed(1)}%`;
const pct2 = v => `${(Math.round(v * 10000) / 100).toFixed(2)}%`;
const xx = v => `${(Math.round(v * 100) / 100).toFixed(2)}x`;
const inl = (n, s = 1) => Array.from({ length: n }, (_, i) => `?${i + s}`).join(',');
const div = (a, b) => (a != null && b != null && b > 0 ? a / b : null);
const clip = (s, n) => noDash(String(s ?? '').replace(/\s+/g, ' ').trim()).slice(0, n);

/** The check-in a moment belongs to: YYYY-MM-DD:am before noon Central, :pm after. */
export const slotOf = (today, hour) => `${today}:${hour < 12 ? 'am' : 'pm'}`;
export const slotOk = s => /^\d{4}-\d{2}-\d{2}:(am|pm)$/.test(String(s || ''));

/* ---------- the funnel ---------- */
/** The funnel's steps for one window. m = { spend, impressions, reach, clicks, visits, atc, checkouts, purchases,
 *  revenue }; anything null stays null. Each step: { key, label, value, rate, rateLabel, src }. Pure. */
export function funnelSteps(m) {
  m = m || {};
  const s = (key, label, value, src, rate = null, rateLabel = null) => ({ key, label, value: value == null ? null : value, src, rate, rateLabel });
  return [
    s('cpm', 'CPM', div(m.spend, m.impressions) == null ? null : (m.spend / m.impressions) * 1000, 'meta'),
    s('freq', 'Frequency', div(m.impressions, m.reach), 'meta'),
    s('ctr', 'Click-through', div(m.clicks, m.impressions), 'meta'),
    s('clicks', 'Clicks', m.clicks, 'meta'),
    s('visits', 'Site visits', m.visits, 'tw'),
    s('atc', 'Add to cart', m.atc, 'tw', div(m.atc, m.visits), 'of visits'),
    s('checkouts', 'Checkouts started', m.checkouts == null ? null : m.checkouts, m.checkouts == null ? null : 'tw', div(m.checkouts, m.atc), 'of carts'),
    s('purchases', 'Purchases', m.purchases, 'tw', div(m.purchases, m.visits), 'of visits'),
    s('cpp', 'Cost per purchase', div(m.spend, m.sales), 'tw'),
    s('roas', 'ROAS', div(m.revenue, m.spend), 'tw'),
  ];
}
/* How much worse a step got against the prior period, as a share (0.25 = 25% worse); null when either side is missing.
   Cost and frequency are worse when up; the rates are worse when down. */
const WORSE = {
  cpm: (c, p) => (c.value != null && p.value > 0 ? c.value / p.value - 1 : null),
  freq: (c, p) => (c.value != null && p.value > 0 ? c.value / p.value - 1 : null),
  ctr: (c, p) => (c.value > 0 && p.value != null ? p.value / c.value - 1 : c.value === 0 && p.value > 0 ? 1 : null),
  atc: (c, p) => (c.rate > 0 && p.rate != null ? p.rate / c.rate - 1 : c.rate === 0 && p.rate > 0 ? 1 : null),
  checkouts: (c, p) => (c.rate > 0 && p.rate != null ? p.rate / c.rate - 1 : c.rate === 0 && p.rate > 0 ? 1 : null),
  purchases: (c, p) => {
    /* the cart to order step: purchases over add to carts */
    const cr = c.cart, pr = p.cart;
    return cr > 0 && pr != null ? pr / cr - 1 : cr === 0 && pr > 0 ? 1 : null;
  },
};
export const STEP_MIN = 0.1;   // a step has to be 10% worse than last week to be called the weak one
/** The weakest step against the brand's own prior period: { key, worse } or null when nothing is 10%+ worse. Pure. */
export function weakestStep(cur, prev) {
  const by = list => Object.fromEntries((list || []).map(x => [x.key, x]));
  const C = by(cur), P = by(prev);
  const cart = (L) => (L.purchases && L.atc && L.atc.value > 0 && L.purchases.value != null ? L.purchases.value / L.atc.value : null);
  if (C.purchases) C.purchases = { ...C.purchases, cart: cart(C) };
  if (P.purchases) P.purchases = { ...P.purchases, cart: cart(P) };
  let best = null;
  for (const k of Object.keys(WORSE)) {
    if (!C[k] || !P[k]) continue;
    const w = WORSE[k](C[k], P[k]);
    if (w == null || w < STEP_MIN) continue;
    if (!best || w > best.worse) best = { key: k, worse: w };
  }
  return best;
}
const DO = {
  cpm: 'New creative, and no raise until it comes back down.',
  freq: 'The same people are seeing it more. New creative, no raise.',
  ctr: 'People are not stopping. A new angle or offer.',
  atc: 'Clicks are fine but fewer carts: the page, price or offer does not match the ad.',
  checkouts: 'Carts are fine but fewer checkouts: shipping or a cart problem on the site.',
  purchases: 'Carts are fine but fewer orders: test the checkout today.',
};
/** One plain line for the funnel. Pure. */
export function funnelRead(cur, prev, weak) {
  const C = Object.fromEntries((cur || []).map(x => [x.key, x])), P = Object.fromEntries((prev || []).map(x => [x.key, x]));
  const has = k => C[k] && C[k].value != null;
  if (!has('ctr') && !has('visits')) return 'No Meta or site numbers for this week yet.';
  if (!weak) {
    const bits = [];
    if (has('ctr')) bits.push(`click-through ${pct2(C.ctr.value)}`);
    if (C.atc && C.atc.rate != null) bits.push(`${pct1(C.atc.rate)} of visits add to cart`);
    if (C.purchases && C.purchases.rate != null) bits.push(`${pct1(C.purchases.rate)} buy`);
    return noDash(`Nothing got worse than last week${bits.length ? ': ' + bits.join(', ') : ''}.`);
  }
  const k = weak.key, c = C[k], p = P[k];
  let what;
  if (k === 'cpm') what = `CPM is ${usd2(c.value)}, up from ${usd2(p.value)}.`;
  else if (k === 'freq') what = `Frequency is ${c.value.toFixed(2)} a day, up from ${p.value.toFixed(2)}.`;
  else if (k === 'ctr') what = `Click-through fell to ${pct2(c.value)} from ${pct2(p.value)}.`;
  else if (k === 'atc') what = `${pct1(c.rate)} of visits add to cart, down from ${pct1(p.rate)}${C.purchases && C.purchases.rate != null ? `, and ${pct1(C.purchases.rate)} buy` : ''}.`;
  else if (k === 'checkouts') what = `${pct1(c.rate)} of carts start a checkout, down from ${pct1(p.rate)}.`;
  else what = `Orders per cart fell to ${pct1(c.cart)} from ${pct1(p.cart)}.`;
  /* the ads are fine when the step is on the site and click-through held */
  const adsOk = ['atc', 'checkouts', 'purchases'].includes(k) && has('ctr') && P.ctr && P.ctr.value != null && C.ctr.value >= P.ctr.value * 0.9;
  return noDash(`${what}${adsOk ? ` Click-through held at ${pct2(C.ctr.value)}, so it is the site or offer, not the ads.` : ''} ${DO[k]}`);
}

/* ---------- three views of the credit ---------- */
/** { last: {orders, revenue}, first: {...}, meta: {...} } -> one plain line. Pure. */
export function attrRead({ last, first, meta } = {}) {
  const o = x => (x && x.orders != null ? +x.orders : null);
  const L = o(last), F = o(first), M = o(meta);
  if (L == null && F == null) return M == null ? 'No credit numbers yet.' : 'Only Meta\'s own count is here: Triple Whale has nothing for this brand. Fix that before trusting it.';
  const tw = Math.max(L ?? 0, F ?? 0);
  if (M != null && tw > 0 && M > tw * 1.3) return `Meta claims ${Math.round((M / tw - 1) * 100)}% more sales than Triple Whale. Trust Triple Whale.`;
  if (F != null && L != null && F >= Math.max(L, 1) * 1.3) return 'More first click credit than last click: these ads open sales other channels close. Keep them running.';
  if (M != null && L > 0 && Math.abs(M / L - 1) <= 0.15) return `Meta and Triple Whale agree within ${Math.max(1, Math.round(Math.abs(M / L - 1) * 100))}%, so the numbers are real.`;
  if (M != null && L > 0 && M < L) return 'Meta counts fewer sales than Triple Whale. Judge on Triple Whale.';
  return 'Judge on Triple Whale last click; the other two are context.';
}

/* ---------- budget moves ---------- */
/** A cut never goes under what the budget already spent today (a cut under it stops the budget for the rest of the
 *  day). Pure. */
export function cutTo(budget, share, spentToday) {
  const want = Math.round(budget * (1 - share));
  const floor = spentToday > 0 ? Math.ceil(spentToday) + 1 : 0;
  return Math.min(budget, Math.max(want, floor));
}

/* ---------- ads on or off (the buyer list's rows, held to Cole's lines) ---------- */
/** True when an off call on an ad or a test set has met its line: 2x goal cost spent over 3+ days with no sale, or 3x
 *  goal spent at over 1.5x goal; never while its ROAS beats goal ROAS; never a New people / prospecting set for weak
 *  ROAS alone. x = { level, name, spend, sales, days, roas, prospecting }, g = { goalCpa, goalRoas }. Pure. */
export function offLine(x, g) {
  const G = num(g && g.goalCpa), R = num(g && g.goalRoas), spend = num(x && x.spend) || 0, sales = num(x && x.sales) || 0;
  if (!(G > 0)) return { ok: false, why: 'No goal cost per sale set.' };
  if (R > 0 && num(x.roas) != null && x.roas > R) return { ok: false, why: 'Its ROAS beats the goal.' };
  if (x.level !== 'ad' && (x.prospecting || PROSPECTING.test(x.name || ''))) return { ok: false, why: 'A New people set is never turned off for weak ROAS. It needs new ads.' };
  if (sales === 0 && spend >= 2 * G && (x.days == null || x.days >= 3)) return { ok: true, why: `${usd(spend)} with no sale (line: ${usd(2 * G)} and 3 days).` };
  if (sales > 0 && spend >= 3 * G && spend / sales > 1.5 * G) return { ok: true, why: `${usd(spend)} at ${usd(spend / sales)} a sale (line: ${usd(3 * G)} spent over ${usd(1.5 * G)} a sale).` };
  return { ok: false, why: 'Not at its line yet.' };
}

/* ---------- reads ---------- */
async function q(env, errors, label, sql, ...b) {
  try { return (await env.DB.prepare(sql).bind(...b).all()).results || []; }
  catch (e) { errors.push(`${label}: ${e.message}`); return null; }
}
async function metaActsOf(env, errors, ids) {
  const rows = await q(env, errors, 'connections', `SELECT brand_id, external_id FROM connections WHERE kind = 'meta' AND brand_id IN (${inl(ids.length)})`, ...ids);
  const out = {};
  for (const r of rows || []) (out[r.brand_id] ??= []).push(r.external_id);
  return out;
}
/** The brands on the page: active, not a demo or a paused one (the Morning report's set), with a Meta account. Lucky
 *  is in (it has its own buying). */
async function brandsOf(env, d, errors) {
  const all = eligible(await d.listAccounts(env, true));
  const metas = all.length ? await metaActsOf(env, errors, all.map(a => a.act_id)) : {};
  return all.filter(a => (metas[a.act_id] || []).length).map(a => ({ ...a, meta_acts: metas[a.act_id] }));
}
/** Store MER over a window for one brand, the Morning report's own read. -> { mer, sales, spend, orders, newc } */
async function storeRead(env, d, a, from, to, errors) {
  const W = { today: d.centralDate() };
  const lo = d.addDays(from, -1);
  /* the three reads at the same time */
  const [tw, shop, mrows] = await Promise.all([
    q(env, errors, 'tw_daily', `SELECT date, metric, value FROM tw_daily WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3 AND metric IN (${inl(TW_IDS.length, 4)})`, a.act_id, lo, to, ...TW_IDS),
    Promise.resolve().then(() => (d.readShop || readShop)(env, [a], lo, to, { web: true })).catch(e => { errors.push(`store switch: ${e.message}`); return null; }),
    q(env, errors, 'daily_insights', `SELECT date, SUM(spend) spend FROM daily_insights WHERE act_id IN (${inl(a.meta_acts.length, 3)}) AND date BETWEEN ?1 AND ?2 GROUP BY date`, lo, to, ...a.meta_acts),
  ]);
  const piv = {};
  for (const r of tw || []) (piv[r.metric] ??= {})[r.date] = num(r.value);
  let dec = {};
  if (shop) {
    try { dec = await (d.storeSwitchMany || storeSwitchMany)(env, [a], { [a.act_id]: piv }, lo, to, { web: { from: lo, to }, shop }); }
    catch (e) { errors.push(`store switch: ${e.message}`); }
  }
  const meta = {};
  for (const r of mrows || []) meta[r.date] = { spend: +r.spend || 0, impressions: 0, link_clicks: 0 };
  const S = brandSeries(a, { piv: { [a.act_id]: piv }, dec, meta: { [a.act_id]: meta }, shopToday: {} }, W, d);
  const c = colOf(S, { from, to }, d);
  return { mer: c.mer, sales: c.sales, spend: c.spend, orders: c.orders, newc: c.new_customers, scope: c.scope };
}
/** Meta's own numbers for a window: spend, delivery, Meta's purchases and revenue. */
async function metaWindow(env, a, from, to, errors) {
  const r = await q(env, errors, 'daily_insights', `SELECT COUNT(*) n, SUM(spend) spend, SUM(impressions) impressions, SUM(reach) reach, SUM(CASE WHEN link_clicks > 0 THEN link_clicks ELSE clicks END) clicks,
      SUM(purchases) purchases, SUM(revenue) revenue FROM daily_insights WHERE act_id IN (${inl(a.meta_acts.length, 3)}) AND date BETWEEN ?1 AND ?2`, from, to, ...a.meta_acts);
  const x = r && r[0];
  if (!x || !(+x.n > 0)) return null;
  return { spend: +x.spend || 0, impressions: +x.impressions || 0, reach: +x.reach || 0, clicks: +x.clicks || 0, purchases: +x.purchases || 0, revenue: +x.revenue || 0 };
}
/** Triple Whale's credit on Meta ads for a window, per model. -> { lastPlatformClick: {orders, revenue}, fullFirstClick } */
async function twCredit(env, a, from, to, errors) {
  const rows = await q(env, errors, 'tw_ad_attr', `SELECT t.model, SUM(t.orders) orders, SUM(t.revenue) revenue, COUNT(*) n FROM tw_ad_attr t
      WHERE t.act_id = ?1 AND t.date BETWEEN ?2 AND ?3 AND t.model IN ('lastPlatformClick', 'fullFirstClick')
        AND t.ad_id IN (SELECT ad_id FROM ads WHERE act_id IN (${inl(a.meta_acts.length, 4)})) GROUP BY t.model`, a.act_id, from, to, ...a.meta_acts);
  if (!rows) return null;
  const out = { lastPlatformClick: null, fullFirstClick: null };
  for (const r of rows) out[r.model] = { orders: Math.round((+r.orders || 0) * 100) / 100, revenue: +r.revenue || 0 };
  return out;
}
/** The live sales campaigns with their ad sets: budgets, and spend (Meta) and sales, revenue and first click (Triple
 *  Whale, through the ads table) for yesterday, 3, 7 and 14 days. -> { campaigns (the engine's input), holders (every
 *  live budget, for the afternoon read) } or null when a read failed. */
async function buyTree(env, a, d, errors) {
  const today = d.centralDate(), y = d.addDays(today, -1), f7 = d.addDays(y, -6), f3 = d.addDays(y, -2), f14 = d.addDays(y, -13), f30 = d.addDays(y, -29);
  const A = a.meta_acts, n = A.length;
  const [camps, sets] = await Promise.all([
    q(env, errors, 'meta_campaigns', `SELECT campaign_id, name, objective, status, daily_budget FROM meta_campaigns WHERE act_id IN (${inl(n)})`, ...A),
    q(env, errors, 'meta_adsets', `SELECT adset_id, campaign_id, name, status, daily_budget FROM meta_adsets WHERE act_id IN (${inl(n)})`, ...A),
  ]);
  if (!camps || !sets) return null;
  const on = s => String(s || '').toUpperCase() === 'ACTIVE';
  const live = camps.filter(c => on(c.status) && !LEAD_OBJ.test(c.objective || ''));
  if (!live.length) return { campaigns: [], holders: [] };
  const sum = (col, k) => `SUM(CASE WHEN ${col}.date BETWEEN ?5 AND ?2 THEN ${col}.${k} ELSE 0 END) ${k[0]}14, SUM(CASE WHEN ${col}.date BETWEEN ?1 AND ?2 THEN ${col}.${k} ELSE 0 END) ${k[0]}7,
      SUM(CASE WHEN ${col}.date BETWEEN ?3 AND ?2 THEN ${col}.${k} ELSE 0 END) ${k[0]}3, SUM(CASE WHEN ${col}.date = ?2 THEN ${col}.${k} ELSE 0 END) ${k[0]}y`;
  const [spendRows, saleRows] = await Promise.all([q(env, errors, 'ad_daily', `SELECT a.campaign_id c, a.adset_id s, ${sum('d', 'spend')},
      SUM(CASE WHEN d.date = ?4 THEN d.spend ELSE 0 END) st, MIN(CASE WHEN d.spend > 0 THEN d.date END) first_day
      FROM ad_daily d JOIN ads a ON a.ad_id = d.ad_id AND a.act_id = d.act_id WHERE d.act_id IN (${inl(n, 7)}) AND d.date BETWEEN ?6 AND ?4 GROUP BY a.campaign_id, a.adset_id`, f7, y, f3, today, f14, f30, ...A),
    q(env, errors, 'tw_ad_attr', `SELECT a.campaign_id c, a.adset_id s, t.model m, ${sum('t', 'orders')}, ${sum('t', 'revenue')}
      FROM tw_ad_attr t JOIN ads a ON a.ad_id = t.ad_id WHERE t.act_id = ?4 AND t.model IN ('lastPlatformClick', 'fullFirstClick') AND t.date BETWEEN ?5 AND ?2 AND a.act_id IN (${inl(n, 6)})
      GROUP BY a.campaign_id, a.adset_id, t.model`, f7, y, f3, a.act_id, f14, ...A)]);
  if (!spendRows || !saleRows) return null;
  const S = new Map();   // ad set id -> its windows
  const win = () => ({ y: { spend: 0, sales: 0, revenue: 0, first: 0 }, d3: { spend: 0, sales: 0, revenue: 0, first: 0 }, d7: { spend: 0, sales: 0, revenue: 0, first: 0 }, d14: { spend: 0, sales: 0, revenue: 0, first: 0 }, spentToday: 0, first_day: null });
  const at = id => { const k = String(id); if (!S.has(k)) S.set(k, win()); return S.get(k); };
  const KEYS = [['y', 'y'], ['d3', '3'], ['d7', '7'], ['d14', '14']];
  for (const r of spendRows) { const x = at(r.s); for (const [w, k] of KEYS) x[w].spend += +r['s' + k] || 0; x.spentToday += +r.st || 0; if (r.first_day && (!x.first_day || r.first_day < x.first_day)) x.first_day = r.first_day; }
  for (const r of saleRows) { const x = at(r.s); for (const [w, k] of KEYS) { if (r.m === 'lastPlatformClick') { x[w].sales += +r['o' + k] || 0; x[w].revenue += +r['r' + k] || 0; } else x[w].first += +r['o' + k] || 0; } }
  const r2 = v => Math.round(v * 100) / 100;
  const tidy = x => { for (const [w] of KEYS) for (const k of Object.keys(x[w])) x[w][k] = r2(x[w][k]); return x; };
  const campaigns = [], holders = [];
  for (const c of live) {
    const mine = sets.filter(s => String(s.campaign_id) === String(c.campaign_id) && on(s.status)).map(s => ({ id: String(s.adset_id), name: s.name, status: s.status, budget: num(s.daily_budget), ...tidy(at(s.adset_id)) }));
    const node = { id: String(c.campaign_id), name: c.name, status: c.status, budget: num(c.daily_budget) > 0 ? +c.daily_budget : null, sets: mine,
      spentToday: r2(mine.reduce((t, s) => t + (s.spentToday || 0), 0)) };
    campaigns.push(node);
    const hold = (level, id, name, budget, list) => {
      const t = k => list.reduce((s, x) => s + ((x[k[0]] && x[k[0]][k[1]]) || 0), 0);
      holders.push({ level, id, name, campaign: c.name, budget, type: level === 'campaign' ? 'CBO' : 'ABO', spend7: t(['d7', 'spend']), spend3: t(['d3', 'spend']), spendY: t(['y', 'spend']),
        sales7: r2(t(['d7', 'sales'])), sales3: r2(t(['d3', 'sales'])), salesY: r2(t(['y', 'sales'])), spentToday: list.reduce((s, x) => s + (x.spentToday || 0), 0), prospecting: PROSPECTING.test(name || '') });
    };
    if (node.budget) hold('campaign', node.id, c.name, node.budget, mine);
    else for (const s of mine) if (s.budget > 0) hold('adset', s.id, s.name, s.budget, [s]);
  }
  return { campaigns, holders };
}
/** The brand's saved rules doc (Brand settings > Goals and ad rules), or null. */
async function rulesDoc(env, act) {
  try { const r = await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'rules'`).bind(act).first(); return r && r.data_json ? JSON.parse(r.data_json) : null; }
  catch { return null; }
}

/* ---------- decisions ---------- */
let tabled = false;
export function _resetCheckin() { tabled = false; MEM.clear(); }
async function ensureTable(env) {
  if (tabled) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_checkin_decision (act TEXT NOT NULL, slot TEXT NOT NULL, move_id TEXT NOT NULL, kind TEXT, decision TEXT NOT NULL,
    note TEXT, write_id TEXT, by_email TEXT, at TEXT NOT NULL, PRIMARY KEY (act, slot, move_id))`).run();
  tabled = true;
}
/** Decisions of one check-in, by move id. A missing table reads as none. */
async function decisionsOf(env, act, slot) {
  try {
    const rows = (await env.DB.prepare(`SELECT move_id, kind, decision, note, write_id, by_email, at FROM p_checkin_decision WHERE act = ?1 AND slot = ?2`).bind(act, slot).all()).results || [];
    return Object.fromEntries(rows.map(r => [r.move_id, { decision: r.decision, kind: r.kind, note: r.note, write_id: r.write_id, by: r.by_email, at: r.at }]));
  } catch { return {}; }
}
async function decisionCounts(env, slot) {
  try {
    const rows = (await env.DB.prepare(`SELECT act, move_id FROM p_checkin_decision WHERE slot = ?1`).bind(slot).all()).results || [];
    const out = {};
    for (const r of rows) (out[r.act] ??= new Set()).add(r.move_id);
    return out;
  } catch { return {}; }
}

/* ---------- the answers ---------- */
const MEM = new Map();
/* kept answers per worker instance. A promise is kept, not just its value, so two reads at once share one read. */
async function kept(env, d, key, fresh, make, ms = CACHE_MS) {
  const now = d.now ? +d.now() : Date.now();
  const m = MEM.get(key);
  if (!fresh && m && m.t > now - m.ms) return m.p;
  const p = Promise.resolve().then(make);
  MEM.set(key, { t: now, ms, p });
  p.catch(() => { if (MEM.get(key) && MEM.get(key).p === p) MEM.delete(key); });
  if (MEM.size > 200) for (const [k, x] of MEM) if (x.t < now - x.ms) MEM.delete(k);
  return p;
}
/** Triple Whale's pixel funnel for a window (live summary page), kept 30 minutes. null = not read. */
async function twFunnel(env, d, a, from, to, errors, fresh) {
  if (!a.tw_shop || !d.twWindow) return null;
  try {
    return await kept(env, d, `tw:${a.act_id}:${from}:${to}`, fresh, async () => {
      const m = await d.twWindow(env, a, from, to);
      const pick = k => (m && m[k] != null && Number.isFinite(+m[k]) ? +m[k] : null);
      return { visits: pick(TW_FUNNEL.visits), atc: pick(TW_FUNNEL.atc), purchases: pick(TW_FUNNEL.purchases) };
    });
  } catch (e) { errors.push(`Triple Whale funnel: ${e.message}`); return null; }
}
const CORE_MS = 10 * 60e3;
/** The brands on the page, kept 10 minutes (the account list and the Meta connections). */
async function brandsKept(env, d, errors, fresh) {
  return kept(env, d, `brands:${d.centralDate()}`, fresh, () => brandsOf(env, d, errors), CORE_MS);
}
/** Standing holds until Brand settings has the two switches (rules doc `no_cuts`, `hands_off`: a saved value wins).
 *  They are settings every brand has, not brand rules; this seed only keeps Cole's two standing answers alive. */
export const BRAND_HOLDS = {
  brand_vetripaws: { noCut: 'Cole: VetriPaws spend stays where it is for now. Fix it with better ads and a better offer, not a cut.' },
  brand_ice_and_gold: { handsOff: 'Fela runs Ice & Gold buying herself. Read only here.' },
};
/** A blind brand: Triple Whale credits Meta nothing on real spend, so a call from it would be a guess. */
function blindOf(a, campaigns, G) {
  const t = campaigns.reduce((s, c) => { for (const x of c.sets) { s.spend += x.d7.spend; s.sales += x.d7.sales; } return s; }, { spend: 0, sales: 0 });
  if (!a.tw_shop) return 'Triple Whale is not connected for this brand, so there are no sales to judge on. No call.';
  if (!(t.sales > 0) && G.cpaLine > 0 && t.spend >= 10 * G.cpaLine) return `Triple Whale credits no sales to Meta in 7 days on $${Math.round(t.spend).toLocaleString('en-US')} spent. That is a tracking gap, not a read, so no call is made from it.`;
  return null;
}
/** One brand's core: store MER (yesterday, 3 and 7 days), the live budgets, the brand's one goal and the engine's
 *  calls, kept 10 minutes. The chips make it for every brand at once, so the open brand's calls answer from memory. */
async function coreOf(env, d, a, fresh) {
  const today = d.centralDate(), y = d.addDays(today, -1), from = d.addDays(y, -6), f3 = d.addDays(y, -2);
  return kept(env, d, `core:${today}:${a.act_id}`, fresh, async () => {
    const errors = [];
    const sr = (lo, hi) => storeRead(env, d, a, lo, hi, errors).catch(e => { errors.push(`store: ${e.message}`); return null; });
    const [st, stY, st3, tree, doc] = await Promise.all([sr(from, y), sr(y, y), sr(f3, y),
      buyTree(env, a, d, errors).catch(e => { errors.push(`budgets: ${e.message}`); return null; }), rulesDoc(env, a.act_id)]);
    const campaigns = (tree && tree.campaigns) || [];
    /* Meta credited revenue per sale over 7 days: turns a ROAS goal into dollars a sale */
    const t7 = campaigns.reduce((s, c) => { for (const x of c.sets) { s.rev += x.d7.revenue; s.sales += x.d7.sales; } return s; }, { rev: 0, sales: 0 });
    const seed = BRAND_HOLDS[a.act_id] || {};
    const G = goalFor(a, { ...(seed.noCut ? { no_cuts: seed.noCut } : {}), ...(seed.handsOff ? { hands_off: seed.handsOff } : {}), ...(doc || {}) }, { aov: t7.sales > 0 ? t7.rev / t7.sales : null });
    /* the brand's MER channels: their sales count on top of the online store (their ad spend is already in all spend) */
    let extra = null;
    if (G.merChannels.length) { try { const days = await shopChannelDays(env, a.act_id, from, y); if (days) extra = w => G.merChannels.reduce((s, id) => s + sumDays(days[id], w[0], w[1]).sales, 0); else errors.push('MER channels: the orders by channel could not be read, so store MER is the online store only.'); } catch (e) { errors.push(`MER channels: ${e.message}`); } }
    const merOf = (w, range) => (w ? { mer: w.mer, mer_all: extra && w.spend > 0 ? (w.sales + extra(range)) / w.spend : null } : null);
    const store = { y: merOf(stY, [y, y]), d3: merOf(st3, [f3, y]), d7: merOf(st, [from, y]), channels: extra ? G.merChannels : [] };
    const engine = callsFor({ goal: G, store, today, campaigns, blind: tree ? blindOf(a, campaigns, G) : null });
    return { st, store, goal: G, engine, moves: movesFrom(engine.calls), holders: (tree && tree.holders) || [], errors };
  }, CORE_MS);
}
/** The engine's answer for one brand (the buyer list reads it so the two lists cannot disagree). null = not on the page. */
export async function callsCore(env, d, act, { fresh = false } = {}) {
  const a = (await brandsKept(env, d, [], fresh)).find(x => x.act_id === act);
  return a ? (await coreOf(env, d, a, fresh)).engine : null;
}
/* goal_cpa is the dollar line the page colors against (a ROAS brand's goal at its Meta credited order value);
   goal says which measure the brand is judged on. */
const heroLite = (a, st, G) => ({ mer: st ? st.mer : null, floor: G ? G.floor : num(a.target_roas), scope: st ? st.scope : null, goal_cpa: G ? G.cpaLine : num(a.target_cpa), goal_roas: G && G.goalRoas ? G.goalRoas : num(a.target_roas),
  goal: G ? { measure: G.measure, goal: G.goal, says: G.says } : null });

/** The chips: every brand's store MER (7 days), its floor and goal, and how many budget moves wait for a tap. Every
 *  brand is read at the same time. */
export async function buildChips(env, d, { slot, fresh = false } = {}) {
  const errors = [];
  const today = d.centralDate(), y = d.addDays(today, -1), from = d.addDays(y, -6);
  slot = slotOk(slot) ? slot : slotOf(today, d.centralHour());
  const [brands, done] = await Promise.all([brandsKept(env, d, errors, fresh), decisionCounts(env, slot)]);
  const out = await Promise.all(brands.map(async a => {
    let core = null;
    try { core = await coreOf(env, d, a, fresh); errors.push(...core.errors.map(e => `${a.name}: ${e}`)); } catch (e) { errors.push(`${a.name}: ${e.message}`); }
    const taken = done[a.act_id] || new Set(), st = core && core.st, moves = (core && core.moves) || [];
    return { act_id: a.act_id, name: a.name, slug: a.slug || null, mer: st ? st.mer : null, floor: core ? core.goal.floor : num(a.target_roas), goal_cpa: core ? core.goal.cpaLine : num(a.target_cpa),
      budget_open: moves.filter(m => m.yes && !taken.has(m.id)).length, tw: !!a.tw_shop };
  }));
  return { asOf: new Date(d.now ? +d.now() : Date.now()).toISOString(), today, slot, window: { from, to: y }, brands: out, errors: errors.map(noDash) };
}

/** One brand, the calls half: what to tap. Fast (D1 only, the core usually from memory). */
export async function buildCalls(env, d, act, { slot, fresh = false } = {}) {
  const errors = [];
  const today = d.centralDate(), y = d.addDays(today, -1), from = d.addDays(y, -6);
  slot = slotOk(slot) ? slot : slotOf(today, d.centralHour());
  const a = (await brandsKept(env, d, errors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  const [core, decisions, rules] = await Promise.all([coreOf(env, d, a, fresh), decisionsOf(env, a.act_id, slot), decisionsOf(env, '_rules', 'rules')]);
  errors.push(...core.errors);
  return {
    part: 'calls', asOf: new Date(d.now ? +d.now() : Date.now()).toISOString(), today, slot, act_id: a.act_id, name: a.name, window: { from, to: y },
    hero: heroLite(a, core.st, core.goal), moves: movesFrom(core.engine.calls, { half: slot.endsWith(':pm') ? 'pm' : 'am' }), calls: core.engine.calls, mer: core.engine.mer, notes: core.engine.notes.map(noDash),
    hold: core.goal.handsOff ? { handsOff: core.goal.handsOff } : core.goal.noCuts ? { noCut: core.goal.noCuts } : null, decisions, rules, errors: errors.map(noDash),
  };
}

/** One brand, the why half: the store hero, the funnel against last week, the 3 views of credit. Slow (Triple Whale's
 *  live pixel read), so the page asks for it after the calls are on screen; kept 30 minutes. */
export async function buildWhy(env, d, act, { fresh = false } = {}) {
  const today = d.centralDate(), y = d.addDays(today, -1), from = d.addDays(y, -6), pTo = d.addDays(from, -1), pFrom = d.addDays(pTo, -6);
  const brandErrors = [];
  const a = (await brandsKept(env, d, brandErrors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  return kept(env, d, `why:${today}:${act}`, fresh, async () => {
    const errors = [...brandErrors];
    const [core, mCur, mPrev, cCur, cPrev, fCur, fPrev] = await Promise.all([
      coreOf(env, d, a, false).catch(e => { errors.push(`store: ${e.message}`); return null; }),
      metaWindow(env, a, from, y, errors), metaWindow(env, a, pFrom, pTo, errors),
      twCredit(env, a, from, y, errors), twCredit(env, a, pFrom, pTo, errors),
      twFunnel(env, d, a, from, y, errors, fresh), twFunnel(env, d, a, pFrom, pTo, errors, fresh),
    ]);
    const st = core && core.st;
    const last = cCur && cCur.lastPlatformClick, lastP = cPrev && cPrev.lastPlatformClick;
    const win = (m, f, l) => ({ spend: m ? m.spend : null, impressions: m ? m.impressions : null, reach: m && m.reach > 0 ? m.reach : null, clicks: m ? m.clicks : null,
      visits: f ? f.visits : null, atc: f ? f.atc : null, checkouts: null, purchases: f ? f.purchases : null, sales: l ? l.orders : null, revenue: l ? l.revenue : null });
    const cur = funnelSteps(win(mCur, fCur, last)), prev = funnelSteps(win(mPrev, fPrev, lastP));
    const weak = weakestStep(cur, prev);
    const missing = [];
    if (!a.tw_shop) missing.push('Triple Whale is not connected for this brand, so site visits, carts and Triple Whale credit are missing.');
    else if (!fCur) missing.push('Triple Whale did not send the site funnel (visits, carts) for this week.');
    if (!last) missing.push('No Triple Whale credit on Meta ads this week.');
    if (!mCur) missing.push('No Meta numbers this week.');
    const spend = mCur ? mCur.spend : null;
    const hero = { ...heroLite(a, st, core && core.goal), store_sales: st ? st.sales : null, all_spend: st ? st.spend : null,
      meta_spend: spend, sales: last ? last.orders : null, cpa: last && last.orders > 0 && spend != null ? spend / last.orders : null,
      new_pct: st && st.orders > 0 && st.newc != null ? st.newc / st.orders : null };
    const attr = { last: last || null, first: (cCur && cCur.fullFirstClick) || null, meta: mCur ? { orders: mCur.purchases, revenue: mCur.revenue } : null, spend };
    return {
      part: 'why', asOf: new Date(d.now ? +d.now() : Date.now()).toISOString(), act_id: a.act_id, name: a.name, window: { from, to: y }, prev: { from: pFrom, to: pTo },
      hero, funnel: { cur, prev, weak, read: funnelRead(cur, prev, weak), not_wired: ['checkouts'] }, attr: { ...attr, read: attrRead(attr) },
      missing, errors: errors.map(noDash),
    };
  });
}

/** One brand, whole (both halves in one answer). Kept for scripts and tests; the page asks for the halves. */
export async function buildBrand(env, d, act, { slot, fresh = false } = {}) {
  const c = await buildCalls(env, d, act, { slot, fresh });
  if (!c) return null;
  const w = await buildWhy(env, d, act, { fresh });
  return { ...c, ...w, part: 'all', hero: { ...c.hero, ...w.hero }, moves: c.moves, decisions: c.decisions, rules: c.rules, slot: c.slot, today: c.today, errors: [...c.errors, ...w.errors] };
}

/* ---------- the day read (2026-12-09 rework, Cole: "In the morning I look at yesterday's results, and then the later
 * check-ins through the day I look at how today is doing") ----------
 * part=day: YESTERDAY per brand, campaign, ad set and ad, with the 3 and 7 days beside it as trend, plus the creative
 * strategist's read (who carries the spend, tired ads, new ads in their wait window, winners). D1 only.
 * part=now: TODAY so far against a normal day by this hour (checknow.js brandNow through d.now), each live budget's
 * spend today, and what looks broken. Safety only: the page offers no raises in the afternoon.
 * Every attributed number is Triple Whale (lastPlatformClick, first click beside it); Meta's own purchases are the
 * second opinion; spend, CTR, CPM, frequency, hook, hold, add to cart and checkouts are Meta's, per ad per day. */
const DAY_MS = 10 * 60e3;
const AD_COLS = ['spend', 'impressions', 'reach', 'link_clicks', 'video_3s', 'video_thruplay', 'add_to_cart', 'initiate_checkout', 'purchases', 'revenue'];
export const WINS = ['y', 'd3', 'd7', 'f'];   // f = the 7 days before the last 3 (fatigue base)
export const FATIGUE = { ctrDrop: 0.2, minSpend: 30 };
export const WAIT_DAYS = 3;
const zero = () => Object.fromEntries([...AD_COLS, 'tw', 'tw_rev', 'tw1', 'tw1_rev'].map(k => [k, 0]));
const addInto = (t, s) => { for (const k of Object.keys(t)) t[k] += s[k] || 0; return t; };
const rd = (v, p = 2) => (v == null ? null : Math.round(v * 10 ** p) / 10 ** p);
/** One window's raw sums -> the numbers on the page. Pure. Ratios are null when the base is 0. */
export function metricsOf(r) {
  if (!r || !(r.spend > 0 || r.impressions > 0 || r.tw > 0)) return null;
  const v3 = r.video_3s || 0;
  return {
    spend: rd(r.spend), sales: rd(r.tw), revenue: rd(r.tw_rev), cpa: r.tw > 0 ? rd(r.spend / r.tw) : null, roas: r.spend > 0 ? rd(r.tw_rev / r.spend) : null,
    first: rd(r.tw1), first_roas: r.spend > 0 ? rd(r.tw1_rev / r.spend) : null, meta_sales: rd(r.purchases), meta_roas: r.spend > 0 ? rd(r.revenue / r.spend) : null,
    ctr: r.impressions > 0 ? rd(r.link_clicks / r.impressions, 5) : null, cpm: r.impressions > 0 ? rd(r.spend / r.impressions * 1000) : null,
    freq: r.reach > 0 ? rd(r.impressions / r.reach) : null, hook: v3 > 0 && r.impressions > 0 ? rd(v3 / r.impressions, 4) : null,
    hold: v3 > 0 ? rd(r.video_thruplay / v3, 4) : null, atc: rd(r.add_to_cart), checkouts: rd(r.initiate_checkout),
  };
}
/** Tired: last 3 days' CTR down 20%+ on the 7 days before AND frequency up, with real spend. Pure. */
export function tiredOf(d3, f) {
  if (!d3 || !f || !(d3.spend >= FATIGUE.minSpend) || d3.ctr == null || !(f.ctr > 0) || d3.freq == null || f.freq == null) return null;
  const drop = 1 - d3.ctr / f.ctr;
  return drop >= FATIGUE.ctrDrop && d3.freq > f.freq ? { ctr_from: f.ctr, ctr_to: d3.ctr, freq_from: f.freq, freq_to: d3.freq, drop: rd(drop) } : null;
}
/** Still in its wait window (Cole's line: 2x goal spent AND 3 days): -> { days, left } or null once judged. Pure. */
export function waitOf(firstDay, y, spend30, sales30, G) {
  if (!firstDay) return null;
  const days = Math.round((Date.parse(y + 'T12:00:00Z') - Date.parse(firstDay + 'T12:00:00Z')) / 864e5) + 1;
  if (sales30 > 0 && days >= WAIT_DAYS) return null;
  const left = G > 0 ? Math.max(0, 2 * G - (spend30 || 0)) : null;
  if (days >= WAIT_DAYS && (left == null || left <= 0)) return null;
  return { days, left: left == null ? null : Math.round(left) };
}
const testNum = name => { const m = /^\s*#?(\d{2,4})(?!\d)/.exec(String(name || '')); return m ? m[1] : null; };

async function dayRead(env, d, a, errors) {
  const today = d.centralDate(), y = d.addDays(today, -1), d3 = d.addDays(y, -2), d7 = d.addDays(y, -6), fTo = d.addDays(y, -3), fFrom = d.addDays(y, -9), d30 = d.addDays(y, -29);
  const A = a.meta_acts, n = A.length;
  const W = { y: [y, y], d3: [d3, y], d7: [d7, y], f: [fFrom, fTo] };
  const sumCols = AD_COLS.map(c => Object.entries(W).map(([w, [lo, hi]]) => `SUM(CASE WHEN d.date BETWEEN '${lo}' AND '${hi}' THEN d.${c} ELSE 0 END) ${w}_${c}`).join(', ')).join(', ');
  const twCols = Object.entries(W).map(([w, [lo, hi]]) => `SUM(CASE WHEN t.date BETWEEN '${lo}' AND '${hi}' AND t.model = 'lastPlatformClick' THEN t.orders ELSE 0 END) ${w}_tw,
    SUM(CASE WHEN t.date BETWEEN '${lo}' AND '${hi}' AND t.model = 'lastPlatformClick' THEN t.revenue ELSE 0 END) ${w}_tw_rev,
    SUM(CASE WHEN t.date BETWEEN '${lo}' AND '${hi}' AND t.model = 'fullFirstClick' THEN t.orders ELSE 0 END) ${w}_tw1,
    SUM(CASE WHEN t.date BETWEEN '${lo}' AND '${hi}' AND t.model = 'fullFirstClick' THEN t.revenue ELSE 0 END) ${w}_tw1_rev`).join(', ');
  const [adRows, twRows, adMeta, camps, sets, synced] = await Promise.all([
    q(env, errors, 'ad_daily', `SELECT d.ad_id, ${sumCols}, SUM(d.spend) s30, MIN(CASE WHEN d.spend > 0 THEN d.date END) first_day
      FROM ad_daily d WHERE d.act_id IN (${inl(n, 3)}) AND d.date BETWEEN ?1 AND ?2 GROUP BY d.ad_id HAVING SUM(d.spend) > 0`, d30, y, ...A),
    q(env, errors, 'tw_ad_attr', `SELECT t.ad_id, ${twCols}, SUM(CASE WHEN t.model = 'lastPlatformClick' THEN t.orders ELSE 0 END) o30
      FROM tw_ad_attr t WHERE t.act_id = ?1 AND t.date BETWEEN ?2 AND ?3 AND t.model IN ('lastPlatformClick', 'fullFirstClick') GROUP BY t.ad_id`, a.act_id, d30, y),
    q(env, errors, 'ads', `SELECT ad_id, name, adset_id, campaign_id, status, first_spend_date FROM ads WHERE act_id IN (${inl(n)})`, ...A),
    q(env, errors, 'meta_campaigns', `SELECT campaign_id, name, objective, status, daily_budget FROM meta_campaigns WHERE act_id IN (${inl(n)})`, ...A),
    q(env, errors, 'meta_adsets', `SELECT adset_id, campaign_id, name, status, daily_budget FROM meta_adsets WHERE act_id IN (${inl(n)})`, ...A),
    q(env, errors, 'tw_ad_attr', `SELECT COUNT(*) n FROM tw_ad_attr WHERE act_id = ?1 AND date = ?2`, a.act_id, y),
  ]);
  if (!adRows) return null;
  const tw = new Map((twRows || []).map(r => [String(r.ad_id), r]));
  const meta = new Map((adMeta || []).map(r => [String(r.ad_id), r]));
  const C = new Map((camps || []).map(c => [String(c.campaign_id), c])), S = new Map((sets || []).map(s => [String(s.adset_id), s]));
  const ads = [];
  for (const r of adRows) {
    const id = String(r.ad_id), m = meta.get(id) || {}, t = tw.get(id) || {};
    const c = C.get(String(m.campaign_id)) || {};
    if (LEAD_OBJ.test(c.objective || '')) continue;
    const raw = {};
    for (const w of WINS) {
      raw[w] = zero();
      for (const k of AD_COLS) raw[w][k] = +r[`${w}_${k}`] || 0;
      for (const k of ['tw', 'tw_rev', 'tw1', 'tw1_rev']) raw[w][k] = +t[`${w}_${k}`] || 0;
    }
    const first = [m.first_spend_date, r.first_day].filter(Boolean).sort()[0] || null;
    ads.push({ id, name: clip(m.name || id, 140), campaign_id: String(m.campaign_id || ''), adset_id: String(m.adset_id || ''), status: m.status || null,
      raw, first_day: first, spend30: +r.s30 || 0, sales30: +t.o30 || 0, test: testNum(m.name) });
  }
  return { ads, C, S, y, windows: W, tw_synced: !!(synced && synced[0] && +synced[0].n > 0) };
}
/** The tree and the creative read from the day read. Pure. */
export function dayTree(rd0, { goalCpa, goalRoas } = {}) {
  const { ads, C, S } = rd0, G = num(goalCpa);
  const on = s => String(s || '').toUpperCase() === 'ACTIVE';
  const camps = new Map(), sets = new Map(), brandRaw = Object.fromEntries(WINS.map(w => [w, zero()]));
  const rowOf = (lvl, id, name, extra) => ({ level: lvl, id, name, raw: Object.fromEntries(WINS.map(w => [w, zero()])), ...extra });
  const adRows = [];
  for (const ad of ads) {
    const c = C.get(ad.campaign_id) || {}, s = S.get(ad.adset_id) || {};
    if (!camps.has(ad.campaign_id)) camps.set(ad.campaign_id, rowOf('campaign', ad.campaign_id, clip(c.name || 'Campaign ' + ad.campaign_id, 140), { status: c.status || null, budget: num(c.daily_budget), sets: [] }));
    const cr = camps.get(ad.campaign_id);
    if (!sets.has(ad.adset_id)) { const sr = rowOf('adset', ad.adset_id, clip(s.name || 'Ad set ' + ad.adset_id, 140), { status: s.status || null, budget: num(s.daily_budget), prospecting: PROSPECTING.test(s.name || ''), ads: [] }); sets.set(ad.adset_id, sr); cr.sets.push(sr); }
    const sr = sets.get(ad.adset_id);
    for (const w of WINS) { addInto(sr.raw[w], ad.raw[w]); addInto(cr.raw[w], ad.raw[w]); addInto(brandRaw[w], ad.raw[w]); }
    const M = Object.fromEntries(WINS.map(w => [w, metricsOf(ad.raw[w])]));
    const row = { level: 'ad', id: ad.id, name: ad.name, status: ad.status, test: ad.test, video: (ad.raw.d7.video_3s || 0) > 0,
      y: M.y, d3: M.d3, d7: M.d7, tired: tiredOf(M.d3, M.f), wait: on(ad.status) ? waitOf(ad.first_day, rd0.y, ad.spend30, ad.sales30, G) : null, first_day: ad.first_day,
      live: on(ad.status) };
    /* the tree shows what spent this week or is on now; an off ad that never spent is noise */
    if (row.live || (M.d7 && M.d7.spend > 0)) sr.ads.push(row); adRows.push({ ...row, adset: sr.name, campaign: cr.name, adset_id: ad.adset_id, prospecting: sr.prospecting });
  }
  const fin = r => { const M = Object.fromEntries(WINS.map(w => [w, metricsOf(r.raw[w])])); delete r.raw; return Object.assign(r, { y: M.y, d3: M.d3, d7: M.d7 }); };
  const bySpend = (a, b) => ((b.d7 && b.d7.spend) || 0) - ((a.d7 && a.d7.spend) || 0);
  const campaigns = [...camps.values()].map(c => { c.sets.forEach(s => { fin(s); s.ads.sort(bySpend); }); c.sets = c.sets.filter(s => s.ads.length && ((s.d7 && s.d7.spend > 0) || on(s.status))); c.sets.sort(bySpend); return fin(c); })
    .filter(c => (c.d7 && c.d7.spend > 0)).sort(bySpend);
  const brand = Object.fromEntries(WINS.filter(w => w !== 'f').map(w => [w, metricsOf(brandRaw[w])]));
  /* the creative read */
  const total7 = (brand.d7 && brand.d7.spend) || 0;
  const share = x => (total7 > 0 && x.d7 ? rd(x.d7.spend / total7, 3) : null);
  const carriers = adRows.filter(x => x.d7 && x.d7.spend > 0).sort(bySpend).slice(0, 8).map(x => ({ ...x, share: share(x) }));
  const con = new Map();
  for (const x of adRows) {
    if (!x.test || !x.d7) continue;
    const k = x.test;
    if (!con.has(k)) con.set(k, { test: k, ads: 0, spend: 0, sales: 0, revenue: 0, top: x });
    const g = con.get(k); g.ads++; g.spend += x.d7.spend || 0; g.sales += x.d7.sales || 0; g.revenue += x.d7.revenue || 0;
    if ((x.d7.spend || 0) > ((g.top.d7 && g.top.d7.spend) || 0)) g.top = x;
  }
  const concepts = [...con.values()].filter(g => g.spend > 0).sort((a, b) => b.spend - a.spend).slice(0, 6)
    .map(g => ({ test: g.test, ads: g.ads, spend: rd(g.spend), sales: rd(g.sales), cpa: g.sales > 0 ? rd(g.spend / g.sales) : null, roas: g.spend > 0 ? rd(g.revenue / g.spend) : null,
      share: total7 > 0 ? rd(g.spend / total7, 3) : null, top: { id: g.top.id, name: g.top.name } }));
  const tired = adRows.filter(x => x.tired && x.live).sort((a, b) => b.tired.drop - a.tired.drop).slice(0, 8);
  const waiting = adRows.filter(x => x.wait && x.live).sort((a, b) => (a.wait.days - b.wait.days)).slice(0, 12);
  const winners = adRows.filter(x => x.d7 && x.d7.sales >= 3 && G > 0 && x.d7.cpa != null && x.d7.cpa <= G).sort((a, b) => a.d7.cpa - b.d7.cpa).slice(0, 8);
  const slim = x => ({ id: x.id, name: x.name, adset: x.adset, campaign: x.campaign, video: x.video, y: x.y, d3: x.d3, d7: x.d7, tired: x.tired, wait: x.wait, share: x.share ?? share(x), first_day: x.first_day });
  return { brand, campaigns, creative: { carriers: carriers.map(slim), concepts, tired: tired.map(slim), waiting: waiting.map(slim), winners: winners.map(slim), spend7: rd(total7) } };
}
/** One brand, the morning half: yesterday whole, with 3 and 7 days as trend. Kept 10 minutes. */
export async function buildDay(env, d, act, { fresh = false } = {}) {
  const today = d.centralDate();
  const brandErrors = [];
  const a = (await brandsKept(env, d, brandErrors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  return kept(env, d, `day:${today}:${act}`, fresh, async () => {
    const errors = [...brandErrors];
    const y = d.addDays(today, -1), d3 = d.addDays(y, -2);
    const [core, rd0, sY, s3] = await Promise.all([
      coreOf(env, d, a, false).catch(e => { errors.push(`store: ${e.message}`); return null; }),
      dayRead(env, d, a, errors).catch(e => { errors.push(`ads: ${e.message}`); return null; }),
      storeRead(env, d, a, y, y, errors).catch(e => { errors.push(`store: ${e.message}`); return null; }),
      storeRead(env, d, a, d3, y, errors).catch(e => { errors.push(`store: ${e.message}`); return null; }),
    ]);
    const G = core ? core.goal : null;
    const t = rd0 ? dayTree(rd0, { goalCpa: G ? G.cpaLine : a.target_cpa, goalRoas: G && G.goalRoas ? G.goalRoas : a.target_roas }) : { brand: {}, campaigns: [], creative: null };
    const st7 = core && core.st;
    const store = w => (w ? { mer: w.mer, sales: w.sales, spend: w.spend, orders: w.orders, new_pct: w.orders > 0 && w.newc != null ? w.newc / w.orders : null } : null);
    const missing = [];
    if (rd0 && !rd0.tw_synced) missing.push(`Triple Whale has not sent ${y}'s ad credit yet, so yesterday's sales read 0 until it lands (it usually does by 8am).`);
    if (!a.tw_shop) missing.push('Triple Whale is not connected for this brand, so sales and ROAS are missing. Meta numbers still show.');
    return { part: 'day', asOf: new Date(d.now ? +d.now() : Date.now()).toISOString(), act_id: a.act_id, name: a.name, day: y, windows: { y: [y, y], d3: [d3, y], d7: [d.addDays(y, -6), y] },
      goal_cpa: G ? G.cpaLine : num(a.target_cpa), goal_roas: G && G.goalRoas ? G.goalRoas : num(a.target_roas), floor: G ? G.floor : num(a.target_roas), goal: G ? { measure: G.measure, goal: G.goal, says: G.says } : null,
      store: { y: store(sY), d3: store(s3), d7: store(st7) }, ads: t.brand, campaigns: t.campaigns, creative: t.creative, missing, errors: errors.map(noDash) };
  }, DAY_MS);
}
/** One brand, the afternoon half: today so far against a normal day by this hour, each live budget's spend today, and
 *  what looks broken. Reads Triple Whale live through checknow (kept 10 minutes there). */
export async function buildNow(env, d, act, { fresh = false } = {}) {
  const errors = [];
  const a = (await brandsKept(env, d, errors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  const today = d.centralDate(), hour = d.centralHour();
  const A = a.meta_acts, n = A.length;
  const [now, spendRows, core] = await Promise.all([
    d.brandNow ? Promise.resolve().then(() => d.brandNow(env, a, { fresh })).catch(e => { errors.push(`today: ${e.message}`); return null; }) : null,
    q(env, errors, 'ad_daily', `SELECT a.campaign_id c, a.adset_id s, SUM(d.spend) spend, SUM(d.impressions) imps, SUM(d.link_clicks) clicks, SUM(d.add_to_cart) atc
      FROM ad_daily d JOIN ads a ON a.ad_id = d.ad_id AND a.act_id = d.act_id WHERE d.act_id IN (${inl(n, 2)}) AND d.date = ?1 GROUP BY a.campaign_id, a.adset_id`, today, ...A),
    coreOf(env, d, a, false).catch(e => { errors.push(`budgets: ${e.message}`); return null; }),
  ]);
  const holders = (core && core.holders) || [];
  /* today per ad set, live from Meta (ad_daily only holds finished days); ad_daily's rows are the fallback */
  let rows = spendRows || [];
  if (d.metaAll && n) {
    const live = await Promise.all(A.map(id => d.metaAll(env, `${String(id).startsWith('act_') ? id : 'act_' + id}/insights`,
      { level: 'adset', date_preset: 'today', fields: 'campaign_id,adset_id,spend,impressions,inline_link_clicks,actions', limit: 500 }, 5)
      .catch(e => { errors.push(`today by ad set: ${e.message}`); return null; })));
    if (live.every(Boolean)) rows = live.flat().map(r => ({ c: r.campaign_id, s: r.adset_id, spend: +r.spend || 0, imps: +r.impressions || 0, clicks: +r.inline_link_clicks || 0,
      atc: +(((r.actions || []).find(x => x.action_type === 'omni_add_to_cart' || x.action_type === 'add_to_cart') || {}).value || 0) }));
  }
  const budgets = holders.map(h => {
    const hit = r => (h.level === 'campaign' ? String(r.c) === h.id : String(r.s) === h.id);
    const t = rows.filter(hit).reduce((s, r) => ({ spend: s.spend + (+r.spend || 0), imps: s.imps + (+r.imps || 0), clicks: s.clicks + (+r.clicks || 0), atc: s.atc + (+r.atc || 0) }), { spend: 0, imps: 0, clicks: 0, atc: 0 });
    const pace = h.budget > 0 ? t.spend / h.budget : null;
    let flag = null;
    if (pace != null && pace >= 0.95 && hour < 18) flag = { level: 'med', text: `Spent ${Math.round(pace * 100)}% of its $${Math.round(h.budget)} budget by ${hour > 12 ? hour - 12 + 'pm' : hour + 'am'}: it will sit out the evening.` };
    else if (t.spend === 0 && hour >= 10 && h.spend7 > 0) flag = { level: 'high', text: 'No spend today. Check it is on, billing, and that its ads are approved.' };
    return { id: `budget:${h.level}:${h.id}`, level: h.level, name: clip(h.name, 140), campaign: clip(h.campaign, 140), type: h.type, budget: h.budget, spend: Math.round(t.spend * 100) / 100,
      pace: pace == null ? null : Math.round(pace * 100) / 100, ctr: t.imps > 0 ? t.clicks / t.imps : null, cpm: t.imps > 0 ? t.spend / t.imps * 1000 : null, atc: t.atc, normal: h.spend7 > 0 ? Math.round(h.spend7 / 7) : null, flag };
  }).sort((p, z) => (z.spend || 0) - (p.spend || 0));
  const signs = [...((now && now.signs) || []), ...budgets.filter(b => b.flag).map(b => ({ level: b.flag.level, metric: 'budget', text: `${b.name}: ${b.flag.text}` }))];
  const rank = { high: 0, med: 1, good: 2 };
  signs.sort((p, z) => rank[p.level] - rank[z.level]);
  return { part: 'now', asOf: new Date(d.now ? +d.now() : Date.now()).toISOString(), act_id: a.act_id, name: a.name, today, hour,
    now: now ? { today_so_far: now.today_so_far, normal_by_now: now.normal_by_now, normal_day: now.normal_day, vs: now.vs, share_of_day: now.share_of_day, curve: now.curve, last3h: now.last3h || null, notes: now.notes || [], as_of: now.as_of } : null,
    signs: signs.map(s => ({ ...s, text: noDash(s.text) })), budgets, errors: errors.map(noDash) };
}

/* ---------- the routes ---------- */
export async function handleBuyingCheckin(request, env, url, path, isOwner, d, json, who) {
  if (path !== '/api/buying-checkin' && !path.startsWith('/api/buying-checkin/')) return null;
  if (!isOwner) return json({ error: 'Only the owner can see this.' }, 403);
  try {
    if (path === '/api/buying-checkin' && request.method === 'GET') {
      const act = url.searchParams.get('act'), slot = url.searchParams.get('slot'), fresh = url.searchParams.get('fresh') === '1';
      if (!act) return json(await kept(env, d, `chips:${d.centralDate()}:${slot || ''}`, fresh, () => buildChips(env, d, { slot, fresh }), CORE_MS).then(async r => {
        /* the open counts move with every tap, so they are read again even from a kept answer */
        const done = await decisionCounts(env, r.slot);
        return { ...r, brands: r.brands.map(b => { const set = [...(done[b.act_id] || new Set())]; return { ...b, decided: set.length, decided_budget: set.filter(x => String(x).startsWith('budget:')).length }; }) };
      }));
      const part = url.searchParams.get('part');
      const r = part === 'why' ? await buildWhy(env, d, act, { fresh }) : part === 'day' ? await buildDay(env, d, act, { fresh }) : part === 'now' ? await buildNow(env, d, act, { fresh }) : part === 'launch' ? await buildLaunch(env, d, act, { fresh }) : part === 'all' ? await buildBrand(env, d, act, { slot, fresh }) : await buildCalls(env, d, act, { slot, fresh });
      return r ? json(r) : json({ error: 'That brand is not on the check-in.' }, 404);
    }
    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    let b = {}; try { b = await request.json(); } catch { return json({ error: 'Send JSON.' }, 400); }
    const at = new Date(d.now ? +d.now() : Date.now()).toISOString();
    if (path === '/api/buying-checkin/decide') {
      const act = String(b.act || ''), slot = String(b.slot || ''), id = String(b.move_id || '').slice(0, 200), dec = String(b.decision || '');
      if (!/^[a-z0-9_]+$/.test(act)) return json({ error: 'Which brand?' }, 400);
      if (!slotOk(slot)) return json({ error: 'Which check-in?' }, 400);
      if (!id) return json({ error: 'Which move?' }, 400);
      if (!['yes', 'no', 'clear'].includes(dec)) return json({ error: 'Say yes, no or clear.' }, 400);
      const wid = b.write_id && /^mw_[A-Za-z0-9_-]+$/.test(String(b.write_id)) ? String(b.write_id) : null;
      await ensureTable(env);
      if (dec === 'clear') { await env.DB.prepare(`DELETE FROM p_checkin_decision WHERE act = ?1 AND slot = ?2 AND move_id = ?3`).bind(act, slot, id).run(); return json({ ok: true, decision: null }); }
      await env.DB.prepare(`INSERT INTO p_checkin_decision (act, slot, move_id, kind, decision, note, write_id, by_email, at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)
        ON CONFLICT(act, slot, move_id) DO UPDATE SET kind = excluded.kind, decision = excluded.decision, note = excluded.note, write_id = excluded.write_id, by_email = excluded.by_email, at = excluded.at`)
        .bind(act, slot, id, clip(b.kind, 20) || null, dec, clip(b.note, 400) || null, wid, who || null, at).run();
      return json({ ok: true, decision: { decision: dec, write_id: wid, at } });
    }
    if (path === '/api/buying-checkin/launch' || path === '/api/buying-checkin/brief') {
      const r = await handleLaunchPost(env, d, path, b, { who, at });
      return json(r.body, r.status || 200);
    }
    if (path === '/api/buying-checkin/rule') {
      const key = String(b.key || ''), ans = String(b.answer || '');
      if (!RULE_KEYS.includes(key)) return json({ error: 'Which question?' }, 400);
      if (!['yes', 'no', 'clear'].includes(ans)) return json({ error: 'Say yes, no or clear.' }, 400);
      await ensureTable(env);
      if (ans === 'clear') await env.DB.prepare(`DELETE FROM p_checkin_decision WHERE act = '_rules' AND slot = 'rules' AND move_id = ?1`).bind(key).run();
      else await env.DB.prepare(`INSERT INTO p_checkin_decision (act, slot, move_id, kind, decision, note, write_id, by_email, at) VALUES ('_rules', 'rules', ?1, 'rule', ?2, NULL, NULL, ?3, ?4)
        ON CONFLICT(act, slot, move_id) DO UPDATE SET decision = excluded.decision, by_email = excluded.by_email, at = excluded.at`).bind(key, ans, who || null, at).run();
      return json({ ok: true, answer: ans === 'clear' ? null : ans });
    }
    return json({ error: 'not found' }, 404);
  } catch (e) {
    return json({ error: noDash(e.message || 'failed') }, 500);
  }
}
