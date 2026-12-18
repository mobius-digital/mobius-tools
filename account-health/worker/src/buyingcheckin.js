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
import { afternoon, goalFor, callsFor, movesFrom, judge, thinOf, isNewCampaign, isDrop, DROP_DAYS } from './buyingcalls.js';
import { shopChannelDays, sumDays, channelLabel } from './dailychannels.js';
import { buildLaunch, buildPipeline, handleLaunchPost } from './buyinglaunch.js';
import { buildOther } from './buyingother.js';
import { adsReport, adsCredit } from './google.js';
import { tiktokReport } from './tiktok.js';
import { handsOff as brandHandsOff } from '../../../profit/worker/src/handsoff.js';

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
export function attrRead({ last, first, meta, name = 'Triple Whale' } = {}) {
  const o = x => (x && x.orders != null ? +x.orders : null);
  const L = o(last), F = o(first), M = o(meta);
  if (L == null && F == null) return M == null ? 'No credit numbers yet.' : `Only Meta's own count is here: ${name} has nothing for this brand. Fix that before trusting it.`;
  const tw = Math.max(L ?? 0, F ?? 0);
  if (M != null && tw > 0 && M > tw * 1.3) return `Meta claims ${Math.round((M / tw - 1) * 100)}% more sales than ${name}. Trust ${name}.`;
  if (F != null && L != null && F >= Math.max(L, 1) * 1.3) return 'More first click credit than last click: these ads open sales other channels close. Keep them running.';
  if (M != null && L > 0 && Math.abs(M / L - 1) <= 0.15) return `Meta and ${name} agree within ${Math.max(1, Math.round(Math.abs(M / L - 1) * 100))}%, so the numbers are real.`;
  if (M != null && L > 0 && M < L) return `Meta counts fewer sales than ${name}. Judge on ${name}.`;
  return `Judge on ${name} last click; the other two are context.`;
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
/* ---------- where a brand's attributed sales come from (2026-12-11) ----------
   Triple Whale by default. The Locus pixel's own rows (tw_ad_attr under the lc: model names, written by the locus-track
   worker from the order join: pixel visits, Shopify's order journey, landing tags) when the brand's switch
   `attrSource:<brand>` says 'locus', or when the brand has no Triple Whale shop at all (a brand with no Triple Whale
   used to read "No data"). One rule for every brand. `from` = the first day the join tied an order to a visit. */
export const TW_ATTR = { src: 'tw', last: 'lastPlatformClick', first: 'fullFirstClick', name: 'Triple Whale', from: null };
export function attrOf(a, mode, lcFrom) {
  if (mode !== 'locus' && a && a.tw_shop) return TW_ATTR;
  return { src: 'lc', last: 'lc:lastPlatformClick', first: 'lc:fullFirstClick', name: 'Locus pixel', from: lcFrom ? String(lcFrom).slice(0, 10) : null };
}
const AT = a => (a && a.attr) || TW_ATTR;
/** Days of ad credit a brand on the Locus pixel needs behind it before a call is made (slow ad sets are judged on 14). */
export const LC_COVER_DAYS = 14;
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
  const on = all.filter(a => (metas[a.act_id] || []).length);
  if (!on.length) return [];
  const modes = Object.fromEntries(((await q(env, [], 'settings', `SELECT key, value FROM settings WHERE key LIKE 'attrSource:%'`)) || []).map(r => [String(r.key).slice('attrSource:'.length), r.value]));
  return Promise.all(on.map(async a => {
    const lc = modes[a.act_id] === 'locus' || !a.tw_shop;
    /* one index seek on lc_order (act_id, day), only for a brand read on the Locus pixel; no table yet reads as none */
    const first = lc ? await q(env, [], 'lc_order', `SELECT MIN(day) d FROM lc_order WHERE act_id = ?1 AND join_via <> 'none'`, a.act_id) : null;
    return { ...a, meta_acts: metas[a.act_id], attr: attrOf(a, modes[a.act_id], first && first[0] && first[0].d) };
  }));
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
  const S = brandSeries(a, { piv: { [a.act_id]: piv }, dec, meta: { [a.act_id]: meta }, shopToday: {}, shop }, W, d);
  const c = colOf(S, { from, to }, d);
  return { mer: c.mer, sales: c.sales, spend: c.spend, orders: c.orders, newc: c.new_customers, scope: c.scope, mer_all: c.mer_all };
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
      WHERE t.act_id = ?1 AND t.date BETWEEN ?2 AND ?3 AND t.model IN ('${AT(a).last}', '${AT(a).first}')
        AND t.ad_id IN (SELECT ad_id FROM ads WHERE act_id IN (${inl(a.meta_acts.length, 4)})) GROUP BY t.model`, a.act_id, from, to, ...a.meta_acts);
  if (!rows) return null;
  const out = { lastPlatformClick: null, fullFirstClick: null };
  for (const r of rows) out[r.model === AT(a).first ? 'fullFirstClick' : 'lastPlatformClick'] = { orders: Math.round((+r.orders || 0) * 100) / 100, revenue: +r.revenue || 0 };
  return out;
}
/** The live sales campaigns with their ad sets: budgets, and spend (Meta) and sales, revenue and first click (Triple
 *  Whale, through the ads table) for yesterday, 3, 7 and 14 days. -> { campaigns (the engine's input), holders (every
 *  live budget, for the afternoon read) } or null when a read failed. */
async function buyTree(env, a, d, errors) {
  const today = d.centralDate(), y = d.addDays(today, -1), f7 = d.addDays(y, -6), f3 = d.addDays(y, -2), f14 = d.addDays(y, -13), f30 = d.addDays(y, -29);
  const A = a.meta_acts, n = A.length;
  const [camps, sets] = await Promise.all([
    q(env, errors, 'meta_campaigns', `SELECT campaign_id, name, objective, status, daily_budget, act_id FROM meta_campaigns WHERE act_id IN (${inl(n)})`, ...A),
    q(env, errors, 'meta_adsets', `SELECT adset_id, campaign_id, name, status, daily_budget FROM meta_adsets WHERE act_id IN (${inl(n)})`, ...A),
  ]);
  if (!camps || !sets) return null;
  const on = s => String(s || '').toUpperCase() === 'ACTIVE';
  /* every campaign and ad set, live or not, by id: the Change Log rows name objects that may be off now */
  const index = { camps: Object.fromEntries(camps.map(c => [String(c.campaign_id), { name: c.name, budget: num(c.daily_budget), act: c.act_id, status: c.status }])),
    sets: Object.fromEntries(sets.map(x => [String(x.adset_id), { campaign_id: String(x.campaign_id), name: x.name, budget: num(x.daily_budget), status: x.status }])) };
  const live = camps.filter(c => on(c.status) && !LEAD_OBJ.test(c.objective || ''));
  if (!live.length) return { campaigns: [], holders: [], index };
  const sum = (col, k) => `SUM(CASE WHEN ${col}.date BETWEEN ?5 AND ?2 THEN ${col}.${k} ELSE 0 END) ${k[0]}14, SUM(CASE WHEN ${col}.date BETWEEN ?1 AND ?2 THEN ${col}.${k} ELSE 0 END) ${k[0]}7,
      SUM(CASE WHEN ${col}.date BETWEEN ?3 AND ?2 THEN ${col}.${k} ELSE 0 END) ${k[0]}3, SUM(CASE WHEN ${col}.date = ?2 THEN ${col}.${k} ELSE 0 END) ${k[0]}y`;
  const [spendRows, saleRows, firstRows] = await Promise.all([q(env, errors, 'ad_daily', `SELECT a.campaign_id c, a.adset_id s, ${sum('d', 'spend')},
      SUM(CASE WHEN d.date = ?4 THEN d.spend ELSE 0 END) st, MIN(CASE WHEN d.spend > 0 THEN d.date END) first_day
      FROM ad_daily d JOIN ads a ON a.ad_id = d.ad_id AND a.act_id = d.act_id WHERE d.act_id IN (${inl(n, 7)}) AND d.date BETWEEN ?6 AND ?4 GROUP BY a.campaign_id, a.adset_id`, f7, y, f3, today, f14, f30, ...A),
    q(env, errors, 'tw_ad_attr', `SELECT a.campaign_id c, a.adset_id s, t.model m, ${sum('t', 'orders')}, ${sum('t', 'revenue')}
      FROM tw_ad_attr t JOIN ads a ON a.ad_id = t.ad_id WHERE t.act_id = ?4 AND t.model IN ('${AT(a).last}', '${AT(a).first}') AND t.date BETWEEN ?5 AND ?2 AND a.act_id IN (${inl(n, 6)})
      GROUP BY a.campaign_id, a.adset_id, t.model`, f7, y, f3, a.act_id, f14, ...A),
    /* the campaign's real first spend day (its age): an old campaign with one new ad set is not a new campaign */
    q(env, [], 'ads', `SELECT campaign_id c, MIN(first_spend_date) f FROM ads WHERE act_id IN (${inl(n)}) AND first_spend_date IS NOT NULL GROUP BY campaign_id`, ...A)]);
  /* the last 7 days and today by day, per ad set: what happened after a change (accountOf sinceOf). A failed read only
     costs the since line, never the calls. */
  const [daySpend, daySales] = await Promise.all([
    q(env, [], 'ad_daily', `SELECT a.adset_id s, d.date dt, SUM(d.spend) sp FROM ad_daily d JOIN ads a ON a.ad_id = d.ad_id AND a.act_id = d.act_id
      WHERE d.act_id IN (${inl(n, 3)}) AND d.date BETWEEN ?1 AND ?2 GROUP BY a.adset_id, d.date`, f7, today, ...A),
    q(env, [], 'tw_ad_attr', `SELECT a.adset_id s, t.date dt, SUM(t.orders) o FROM tw_ad_attr t JOIN ads a ON a.ad_id = t.ad_id WHERE t.act_id = ?3 AND t.model = '${AT(a).last}'
      AND t.date BETWEEN ?1 AND ?2 AND a.act_id IN (${inl(n, 4)}) GROUP BY a.adset_id, t.date`, f7, today, a.act_id, ...A)]);
  const DAYS = new Map();
  const dayOf = (id, dt) => { const k = String(id); if (!DAYS.has(k)) DAYS.set(k, {}); const m = DAYS.get(k); return (m[dt] ??= { spend: 0, sales: 0 }); };
  for (const r of daySpend || []) dayOf(r.s, String(r.dt).slice(0, 10)).spend += +r.sp || 0;
  for (const r of daySales || []) dayOf(r.s, String(r.dt).slice(0, 10)).sales += +r.o || 0;
  const firstOf = new Map((firstRows || []).map(r => [String(r.c), r.f ? String(r.f).slice(0, 10) : null]));
  if (!spendRows || !saleRows) return null;
  const S = new Map();   // ad set id -> its windows
  const win = () => ({ y: { spend: 0, sales: 0, revenue: 0, first: 0 }, d3: { spend: 0, sales: 0, revenue: 0, first: 0 }, d7: { spend: 0, sales: 0, revenue: 0, first: 0 }, d14: { spend: 0, sales: 0, revenue: 0, first: 0 }, spentToday: 0, first_day: null });
  const at = id => { const k = String(id); if (!S.has(k)) S.set(k, win()); return S.get(k); };
  const KEYS = [['y', 'y'], ['d3', '3'], ['d7', '7'], ['d14', '14']];
  for (const r of spendRows) { const x = at(r.s); for (const [w, k] of KEYS) x[w].spend += +r['s' + k] || 0; x.spentToday += +r.st || 0; if (r.first_day && (!x.first_day || r.first_day < x.first_day)) x.first_day = r.first_day; }
  for (const r of saleRows) { const x = at(r.s); for (const [w, k] of KEYS) { if (r.m === AT(a).last) { x[w].sales += +r['o' + k] || 0; x[w].revenue += +r['r' + k] || 0; } else x[w].first += +r['o' + k] || 0; } }
  const r2 = v => Math.round(v * 100) / 100;
  const tidy = x => { for (const [w] of KEYS) for (const k of Object.keys(x[w])) x[w][k] = r2(x[w][k]); return x; };
  const campaigns = [], holders = [];
  for (const c of live) {
    const mine = sets.filter(s => String(s.campaign_id) === String(c.campaign_id) && on(s.status)).map(s => ({ id: String(s.adset_id), name: s.name, status: s.status, budget: num(s.daily_budget), ...tidy(at(s.adset_id)), days: DAYS.get(String(s.adset_id)) || {} }));
    const first = [firstOf.get(String(c.campaign_id)), ...mine.map(s => s.first_day)].filter(Boolean).sort()[0] || null;
    const node = { id: String(c.campaign_id), name: c.name, status: c.status, budget: num(c.daily_budget) > 0 ? +c.daily_budget : null, sets: mine, first_day: first, meta_act: c.act_id || null,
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
  return { campaigns, holders, index };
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
    /* the afternoon also counts what was answered this morning */
    const rows = (await env.DB.prepare(`SELECT act, move_id FROM p_checkin_decision WHERE slot IN (?1, ?2)`).bind(slot, String(slot).replace(/:pm$/, ':am')).all()).results || [];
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
/** Cole's standing answers, used only until the brand saves its own value in Brand settings > Buying calls (rules doc
 *  `no_cuts`, `creator_offs`, `drop_campaigns`: any saved value, even blank, wins). They are settings every brand has,
 *  not brand rules. Hands off is the brand's own switch (Brand settings > Hands off, handsoff.js), never seeded here. */
export const BRAND_HOLDS = {
  brand_vetripaws: { noCut: 'Cole: VetriPaws spend stays where it is for now. Fix it with better ads and a better offer, not a cut.' },
  /* Cole, Dec 11: on Lucky a creator comes off only after the creator review, so the engine's offs are suggestions */
  brand_lucky_golf: { creatorOffs: 'suggest' },
  /* Cole, Dec 11: the Mystery Box offer (live Dec 8) runs in a campaign first used in November, so neither its age nor
     its name says "new". It is a new drop: keep the budget, change the ads. The protection ends DROP_DAYS after `from`. */
  brand_grunk_dolfer: { drops: [{ id: '120251274010350115', from: '2026-12-08' }] },
};
/** The seeded drop campaigns still inside their DROP_DAYS on a day. Pure. */
export const seedDrops = (seed, today) => ((seed && seed.drops) || []).map(x => (x && typeof x === 'object' ? x : { id: x })).filter(x => x.id != null && x.id !== '').filter(x => !today || !x.from || (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${x.from}T12:00:00Z`)) / 864e5 <= DROP_DAYS).map(x => String(x.id));
export const HANDS_OFF_TEXT = 'Hands off is on in Brand settings. Read only here: no budget or off moves.';
/** The doc the engine reads: the brand's saved Buying calls settings over Cole's standing answers (BRAND_HOLDS), with
 *  hands off from the brand's own switch and saved drops cut to the ones still inside DROP_DAYS. Pure. */
export function settingsDoc(a, doc, today) {
  const seed = BRAND_HOLDS[a && a.act_id] || {}, D = { ...(doc || {}) };
  if (!('no_cuts' in D) && seed.noCut) D.no_cuts = seed.noCut;
  if (!('creator_offs' in D) && seed.creatorOffs) D.creator_offs = seed.creatorOffs;
  D.drop_campaigns = seedDrops({ drops: Array.isArray(D.drop_campaigns) ? D.drop_campaigns : seed.drops }, today);
  delete D.hands_off;
  if (brandHandsOff(a)) D.hands_off = HANDS_OFF_TEXT;
  return D;
}
/** Budgets that already moved today, from the Change Log (newest first): 'campaign:<id>' | 'adset:<id>' -> { from, to }.
 *  The engine gives those no second raise or cut the same day. Pure. */
export function movedToday(changes, today) {
  const out = {};
  for (const c of changes || []) {
    if (c.what !== 'budget' || c.from == null || c.to == null || c.from === c.to || !(c.level === 'campaign' || c.level === 'adset')) continue;
    if (ymdC(c.at) !== today) continue;
    const k = `${c.level}:${c.object_id}`;
    if (!out[k]) out[k] = { from: c.from, to: c.to, at: c.at };
  }
  return out;
}
/** A blind brand: its sales source (Triple Whale, or the Locus pixel for a brand with no Triple Whale) credits Meta
 *  nothing on real spend, or has not read long enough, so a call from it would be a guess. Exported for the tests. */
export function blindOf(a, campaigns, G, today) {
  const t = campaigns.reduce((s, c) => { for (const x of c.sets) { s.spend += x.d7.spend; s.sales += x.d7.sales; } return s; }, { spend: 0, sales: 0 });
  const A = AT(a);
  if (A.src === 'lc') {
    const lead = a.tw_shop ? 'The' : 'Triple Whale is not connected for this brand, and the';
    if (!A.from) return `${lead} Locus pixel has not matched an order to a visit yet, so there are no sales to judge on. No call.`;
    const days = today ? Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${A.from}T12:00:00Z`)) / 864e5) : LC_COVER_DAYS;
    if (days < LC_COVER_DAYS) return `The Locus pixel has only read this brand's sales since ${A.from} (${days} of the ${LC_COVER_DAYS} days a call needs). No call until then.`;
  } else if (!a.tw_shop) return 'Triple Whale is not connected for this brand, so there are no sales to judge on. No call.';
  if (!(t.sales > 0) && G.cpaLine > 0 && t.spend >= 10 * G.cpaLine) return `${A.src === 'lc' ? 'The Locus pixel' : 'Triple Whale'} credits no sales to Meta in 7 days on $${Math.round(t.spend).toLocaleString('en-US')} spent. That is a tracking gap, not a read, so no call is made from it.`;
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
    /* the batches being made for a campaign (a card's "Goes to", set on the check-in's Launching rows): a fix call names
       them and links them. The column is added on first use by buyinglaunch.js, so a missing column reads as none. */
    if (campaigns.length) {
      const cardRows = await q(env, [], 'cards', `SELECT id, num, title, goes_campaign_id FROM p_br_batch WHERE act_id = ?1 AND goes_campaign_id IS NOT NULL AND goes_campaign_id != ''
        AND (board_stage IS NULL OR board_stage NOT IN ('done', 'off', 'live')) AND stage != 'done' ORDER BY CAST(num AS INTEGER) LIMIT 100`, a.act_id);
      for (const r of cardRows || []) { const c = campaigns.find(x => String(x.id) === String(r.goes_campaign_id)); if (c) (c.cards ??= []).push({ id: r.id, n: num(r.num), name: clip(r.title, 80) }); }
    }
    /* Meta credited revenue per sale over 7 days: turns a ROAS goal into dollars a sale */
    const t7 = campaigns.reduce((s, c) => { for (const x of c.sets) { s.rev += x.d7.revenue; s.sales += x.d7.sales; } return s; }, { rev: 0, sales: 0 });
    const G = goalFor(a, settingsDoc(a, doc, today), { aov: t7.sales > 0 ? t7.rev / t7.sales : null });
    /* the brand's MER channels: their sales count on top of the online store (their ad spend is already in all spend) */
    let chan = null;
    if (G.merChannels.length) { try { const days = await shopChannelDays(env, a.act_id, from, y); if (days) chan = days; else errors.push('MER channels: the orders by channel could not be read, so store MER is the online store only.'); } catch (e) { errors.push(`MER channels: ${e.message}`); } }
    /* sales (dollars) and orders on the brand's MER channels over a window; their ad spend is already in all spend */
    const extraOf = ([lo, hi]) => (chan ? G.merChannels.reduce((t, id) => { const x = sumDays(chan[id], lo, hi); return { sales: t.sales + x.sales, orders: t.orders + x.orders }; }, { sales: 0, orders: 0 }) : null);
    const ranges = { y: [y, y], d3: [f3, y], d7: [from, y] };
    const extra = { y: extraOf(ranges.y), d3: extraOf(ranges.d3), d7: extraOf(ranges.d7) };
    const merOf = (w, k) => (w ? { mer: w.mer, mer_all: extra[k] && w.spend > 0 ? (w.sales + extra[k].sales) / w.spend : null } : null);
    const store = { y: merOf(stY, 'y'), d3: merOf(st3, 'd3'), d7: merOf(st, 'd7'), channels: chan ? G.merChannels : [] };
    /* budgets that already moved today (anyone, Locus or Ads Manager): no second raise or cut on them today */
    const moved = tree ? movedToday(await changesSince(env, a, `${y}T00:00:00Z`, tree.index || { camps: {}, sets: {} }, errors).catch(() => null), today) : {};
    const engine = callsFor({ goal: G, store, today, campaigns, moved, blind: tree ? blindOf(a, campaigns, G, today) : null });
    return { st, stY, st3, store, extra, goal: G, engine, moved, campaigns, index: (tree && tree.index) || { camps: {}, sets: {} }, moves: movesFrom(engine.calls), holders: (tree && tree.holders) || [], errors };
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

/** How many campaigns still need a call: a call that is not "nothing to do", not held by a hands-off brand, and not
 *  answered yet in this check-in (its own id, or every one of its writes). */
const needList = core => (core.engine.calls || []).filter(c => (c.kind !== 'none' || c.your_call) && !(core.goal.handsOff && c.held)).map(c => [c.id, c.writes.map(w => `w:${w.kind}:${w.object}`)]);
const needOf = (list, taken) => (list || []).filter(([id, ws]) => !taken.has(id) && !(ws.length && ws.every(w => taken.has(w)))).length;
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
    const so = core ? storeOf(core, y) : null;
    return { act_id: a.act_id, name: a.name, slug: a.slug || null, mer: st ? st.mer : null, store: so ? { y: so.y.mer, d3: so.d3.mer, d7: so.d7.mer, label: so.label } : null, floor: core ? core.goal.floor : num(a.target_roas), goal_cpa: core ? core.goal.cpaLine : num(a.target_cpa),
      budget_open: moves.filter(m => m.yes && !taken.has(m.id)).length, need: core ? needOf(needList(core), taken) : null, need_calls: core ? needList(core) : null, nodata: core ? (core.engine.calls || []).filter(c => c.nodata).length : null, tw: !!a.tw_shop, sales_source: AT(a).name };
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
  const pm = slot.endsWith(':pm');
  const [core0, mine, early, rules] = await Promise.all([coreOf(env, d, a, fresh), decisionsOf(env, a.act_id, slot), pm ? decisionsOf(env, a.act_id, slot.replace(/:pm$/, ':am')) : {}, decisionsOf(env, '_rules', 'rules')]);
  /* the afternoon: raises wait for the morning, and what was decided this morning still shows as decided */
  const core = pm ? { ...core0, engine: { ...core0.engine, calls: afternoon(core0.engine.calls) } } : core0;
  const decisions = { ...Object.fromEntries(Object.entries(early).map(([k, v]) => [k, { ...v, earlier: true }])), ...mine };
  errors.push(...core.errors);
  /* who changed what in the last 48 hours (fresh each open: two people must not change the same budget in one day) */
  const nowMs = d.now ? +d.now() : Date.now();
  const changes = await changesSince(env, a, new Date(nowMs - 48 * 3600e3).toISOString(), core.index || { camps: {}, sets: {} }, errors).catch(e => { errors.push(`changes: ${e.message}`); return null; });
  return {
    part: 'calls', asOf: new Date(d.now ? +d.now() : Date.now()).toISOString(), today, slot, act_id: a.act_id, name: a.name, window: { from, to: y },
    hero: heroLite(a, core.st, core.goal), moves: movesFrom(core0.engine.calls, { half: pm ? 'pm' : 'am' }), calls: core.engine.calls, mer: core.engine.mer, notes: core.engine.notes.map(noDash),
    hold: core.goal.handsOff ? { handsOff: core.goal.handsOff } : core.goal.noCuts ? { noCut: core.goal.noCuts } : null, decisions, rules,
    store: storeOf(core, y), goal: goalOut(core.goal), account: accountOf(core, changes || [], { now: nowMs, today }), errors: errors.map(noDash),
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
    if (!a.tw_shop) missing.push(AT(a).src === 'lc' && AT(a).from ? 'Triple Whale is not connected for this brand, so site visits and carts are missing. Ad sales are read by the Locus pixel.' : 'Triple Whale is not connected for this brand, so site visits, carts and Triple Whale credit are missing.');
    else if (!fCur) missing.push('Triple Whale did not send the site funnel (visits, carts) for this week.');
    if (!last) missing.push(`No ${AT(a).name} credit on Meta ads this week.`);
    if (!mCur) missing.push('No Meta numbers this week.');
    const spend = mCur ? mCur.spend : null;
    const hero = { ...heroLite(a, st, core && core.goal), store_sales: st ? st.sales : null, all_spend: st ? st.spend : null,
      meta_spend: spend, sales: last ? last.orders : null, cpa: last && last.orders > 0 && spend != null ? spend / last.orders : null,
      new_pct: st && st.orders > 0 && st.newc != null ? st.newc / st.orders : null };
    const attr = { last: last || null, first: (cCur && cCur.fullFirstClick) || null, meta: mCur ? { orders: mCur.purchases, revenue: mCur.revenue } : null, spend };
    return {
      part: 'why', asOf: new Date(d.now ? +d.now() : Date.now()).toISOString(), act_id: a.act_id, name: a.name, window: { from, to: y }, prev: { from: pFrom, to: pTo },
      hero, funnel: { cur, prev, weak, read: funnelRead(cur, prev, weak), not_wired: ['checkouts'] }, attr: { ...attr, source: AT(a).name, read: attrRead({ ...attr, name: AT(a).name }) }, sales_source: AT(a).name,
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
  const twCols = Object.entries(W).map(([w, [lo, hi]]) => `SUM(CASE WHEN t.date BETWEEN '${lo}' AND '${hi}' AND t.model = '${AT(a).last}' THEN t.orders ELSE 0 END) ${w}_tw,
    SUM(CASE WHEN t.date BETWEEN '${lo}' AND '${hi}' AND t.model = '${AT(a).last}' THEN t.revenue ELSE 0 END) ${w}_tw_rev,
    SUM(CASE WHEN t.date BETWEEN '${lo}' AND '${hi}' AND t.model = '${AT(a).first}' THEN t.orders ELSE 0 END) ${w}_tw1,
    SUM(CASE WHEN t.date BETWEEN '${lo}' AND '${hi}' AND t.model = '${AT(a).first}' THEN t.revenue ELSE 0 END) ${w}_tw1_rev`).join(', ');
  const [adRows, twRows, adMeta, camps, sets, synced] = await Promise.all([
    q(env, errors, 'ad_daily', `SELECT d.ad_id, ${sumCols}, SUM(d.spend) s30, MIN(CASE WHEN d.spend > 0 THEN d.date END) first_day
      FROM ad_daily d WHERE d.act_id IN (${inl(n, 3)}) AND d.date BETWEEN ?1 AND ?2 GROUP BY d.ad_id HAVING SUM(d.spend) > 0`, d30, y, ...A),
    q(env, errors, 'tw_ad_attr', `SELECT t.ad_id, ${twCols}, SUM(CASE WHEN t.model = '${AT(a).last}' THEN t.orders ELSE 0 END) o30
      FROM tw_ad_attr t WHERE t.act_id = ?1 AND t.date BETWEEN ?2 AND ?3 AND t.model IN ('${AT(a).last}', '${AT(a).first}') GROUP BY t.ad_id`, a.act_id, d30, y),
    q(env, errors, 'ads', `SELECT ad_id, name, adset_id, campaign_id, status, first_spend_date FROM ads WHERE act_id IN (${inl(n)})`, ...A),
    q(env, errors, 'meta_campaigns', `SELECT campaign_id, name, objective, status, daily_budget FROM meta_campaigns WHERE act_id IN (${inl(n)})`, ...A),
    q(env, errors, 'meta_adsets', `SELECT adset_id, campaign_id, name, status, daily_budget FROM meta_adsets WHERE act_id IN (${inl(n)})`, ...A),
    q(env, errors, 'tw_ad_attr', `SELECT COUNT(*) n FROM tw_ad_attr WHERE act_id = ?1 AND date = ?2 AND model = '${AT(a).last}'`, a.act_id, y),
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
    const lcA = AT(a).src === 'lc';
    if (rd0 && !rd0.tw_synced && !lcA) missing.push(`Triple Whale has not sent ${y}'s ad credit yet, so yesterday's sales read 0 until it lands (it usually does by 8am).`);
    if (lcA && !AT(a).from) missing.push(`${a.tw_shop ? 'The' : 'Triple Whale is not connected for this brand, and the'} Locus pixel has not matched an order to a visit yet, so sales and ROAS are missing. Meta numbers still show.`);
    else if (lcA && !a.tw_shop) missing.push(`Triple Whale is not connected for this brand, so sales and ROAS come from the Locus pixel (reading since ${AT(a).from}).`);
    return { part: 'day', asOf: new Date(d.now ? +d.now() : Date.now()).toISOString(), act_id: a.act_id, name: a.name, sales_source: AT(a).name, day: y, windows: { y: [y, y], d3: [d3, y], d7: [d.addDays(y, -6), y] },
      goal_cpa: G ? G.cpaLine : num(a.target_cpa), goal_roas: G && G.goalRoas ? G.goalRoas : num(a.target_roas), floor: G ? G.floor : num(a.target_roas), goal: G ? { measure: G.measure, goal: G.goal, says: G.says } : null,
      store: { y: store(sY), d3: store(s3), d7: store(st7) }, ads: t.brand, campaigns: t.campaigns, creative: t.creative, missing, errors: errors.map(noDash) };
  }, DAY_MS);
}
/** The store today read (storetoday.js) as the afternoon card's two site rows: sessions and add to carts, each now and
 *  normal by now (null = not read), with the ratio and the plain note. Pure. -> object | null */
export function siteOf(st) {
  if (!st || typeof st !== 'object' || st.error) return null;
  const one = m => {
    const now = m && m.now != null ? m.now : null, by = m && m.normal_by_now != null ? m.normal_by_now : null;
    return { now, normal_by_now: by, normal_day: m && m.normal_day != null ? m.normal_day : null, vs: now != null && by > 0 ? Math.round((now / by) * 100) / 100 : null };
  };
  return { sessions: one(st.sessions), add_to_carts: one(st.add_to_carts), atc_basis: st.atc_basis || null, note: noDash(st.note || ''), as_of: st.as_of || null };
}
/** One brand, the afternoon half: today so far against a normal day by this hour, each live budget's spend today, and
 *  what looks broken. Reads Triple Whale live through checknow (kept 10 minutes there). */
export async function buildNow(env, d, act, { fresh = false } = {}) {
  const errors = [];
  const a = (await brandsKept(env, d, errors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  const today = d.centralDate(), hour = d.centralHour();
  const A = a.meta_acts, n = A.length;
  const [now, site, spendRows, core] = await Promise.all([
    d.brandNow ? Promise.resolve().then(() => d.brandNow(env, a, { fresh })).catch(e => { errors.push(`today: ${e.message}`); return null; }) : null,
    /* sessions and add to carts against a normal day by now (storetoday.js; Google Analytics), kept 10 minutes there */
    d.storeToday ? Promise.resolve().then(() => d.storeToday(env, a, { fresh })).catch(e => { errors.push(`site today: ${e.message}`); return null; }) : null,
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
    now: now ? { today_so_far: now.today_so_far, normal_by_now: now.normal_by_now, normal_day: now.normal_day, vs: now.vs, share_of_day: now.share_of_day, curve: now.curve, last3h: now.last3h || null, notes: now.notes || [], as_of: now.as_of,
      site: siteOf(site) } : null,
    signs: signs.map(s => ({ ...s, text: noDash(s.text) })), budgets, errors: errors.map(noDash) };
}

/* ---------- step 2 of the rework (2026-12-11): the account list, one campaign, what changed, the score, channels ----------
 * Contract: docs/handoffs/buying-page-contract.md sections 1 to 5. D1 only, a handful of GROUP BY reads per part, each
 * part kept 10 minutes. Sales and revenue are Triple Whale last platform click (first click = fullFirstClick); spend,
 * delivery, ATC and checkouts are Meta's (ad_daily). Meta's own purchase count rides along only as a labeled second
 * opinion. Who made a change comes from the Change Log (`activities`): a write through Locus (or the Strategist) is
 * "Locus", anything Meta's activity sync brought in is "Ads Manager". */
const r0 = v => (v == null || !Number.isFinite(+v) ? null : Math.round(+v));
const r2 = v => (v == null || !Number.isFinite(+v) ? null : Math.round(+v * 100) / 100);
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
const hourC = iso => { try { return +new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }); } catch { return 12; } };
const ymdC = iso => { try { return new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); } catch { return String(iso || '').slice(0, 10); } };
const shortDate = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const actLink = id => (id ? (String(id).startsWith('act_') ? String(id) : `act_${id}`) : null);
const CHANGE_CATS = ['budget', 'campaign_paused', 'campaign_relaunched', 'ad_paused', 'ad_relaunched', 'new_creative', 'new_adset', 'new_campaign'];
const LOCUS_EVENTS = /^(locus_write|strategist_write)$/;
const ECHO = /mobius tools/i;     // the system user Locus writes through: Meta's own copy of a Locus change

/** One Change Log row -> who, via, what, from / to. Pure. */
export function changeOf(r, index = { camps: {}, sets: {} }) {
  const cat = String(r.category || 'other');
  const via = (+r.manual && LOCUS_EVENTS.test(String(r.event_type || ''))) || ECHO.test(String(r.actor || '')) ? 'Locus' : 'Ads Manager';
  let who = String(r.actor || '').replace(/^the Strategist, approved by /i, '').replace(/ in Locus$/i, '').trim();
  if (ECHO.test(who) || !who) who = via === 'Locus' ? 'Locus' : 'Someone in Ads Manager';
  else { if (who.includes('@')) who = who.split('@')[0]; who = who.split(/[\s._]+/)[0]; who = who.charAt(0).toUpperCase() + who.slice(1); }
  const what = cat === 'budget' ? 'budget' : /_(paused|relaunched)$/.test(cat) ? 'status' : /^new_/.test(cat) ? 'launch' : 'other';
  const t = String(r.object_type || '').toUpperCase();
  const oid = String(r.object_id || '');
  const set = index.sets[oid] || (r.ad_set ? index.sets[String(r.ad_set)] : null);
  const level = t === 'AD' || r.ad_set ? 'ad' : t === 'ADSET' || t === 'AD_SET' || index.sets[oid] ? 'adset' : t === 'CAMPAIGN' || index.camps[oid] ? 'campaign' : (t ? t.toLowerCase() : null);
  const campaign_id = level === 'campaign' ? oid : level === 'adset' ? (index.sets[oid] || {}).campaign_id || null : r.ad_camp ? String(r.ad_camp) : null;
  const adset_id = level === 'adset' ? oid : level === 'ad' && r.ad_set ? String(r.ad_set) : null;
  let from = null, to = null;
  if (what === 'budget') {
    const m = [...String(r.summary || '').matchAll(/\$\s?([\d,]+(?:\.\d+)?)/g)].map(x => +x[1].replace(/,/g, ''));
    if (m.length >= 2) { from = m[0]; to = m[1]; }
    else { try { const x = JSON.parse(r.extra_json || 'null') || {}; const o = num(x.old_value), n = num(x.new_value); if (o != null && n != null) { from = o / 100; to = n / 100; } } catch { /* not readable */ } }
  }
  const objBudget = level === 'adset' ? (index.sets[oid] || {}).budget : level === 'campaign' ? (index.camps[oid] || {}).budget : null;
  const off = /_paused$/.test(cat);
  const name = clip(r.object_name || (level === 'adset' ? (index.sets[oid] || {}).name : level === 'campaign' ? (index.camps[oid] || {}).name : '') || oid, 140);
  const text = what === 'budget' ? (from != null ? `budget ${usd(from)} to ${usd(to)}` : 'budget changed') : what === 'status' ? (off ? 'turned off' : 'turned on') : what === 'launch' ? 'launched' : clip(r.summary || 'changed', 80);
  const money = what === 'budget' && from != null ? Math.abs(to - from) : what === 'status' && objBudget > 0 ? objBudget : 0;
  return { at: r.at, who, via, level, object_id: oid, object: name, campaign_id, adset_id, campaign: campaign_id ? clip((index.camps[campaign_id] || {}).name || '', 140) || null : null,
    what, from, to, money: r0(money), text, manual: !!+r.manual, set_name: set ? set.name : null };
}
/** The brand's Change Log since an ISO time, newest first, with Meta's own copy of a Locus write dropped. */
async function changesSince(env, a, sinceIso, index, errors) {
  const n = a.meta_acts.length;
  const rows = await q(env, errors, 'activities', `SELECT x.event_time at, x.actor, x.manual, x.event_type, x.category, x.summary, x.extra_json, x.object_type, x.object_id, x.object_name,
      ad.adset_id ad_set, ad.campaign_id ad_camp FROM activities x LEFT JOIN ads ad ON ad.ad_id = x.object_id AND ad.act_id = x.act_id
      WHERE x.act_id IN (${inl(n, 2)}) AND x.event_time >= ?1 AND x.category IN (${CHANGE_CATS.map(c => `'${c}'`).join(',')}) ORDER BY x.event_time DESC LIMIT 400`, sinceIso, ...a.meta_acts);
  if (!rows) return null;
  const list = rows.map(r => changeOf(r, index));
  /* Meta's activity sync brings in its own row for a change Locus made: drop it when a Locus row on the same object sits
     within 15 minutes */
  const locus = list.filter(c => c.manual);
  return list.filter(c => c.manual || !(c.via === 'Locus' && locus.some(l => l.object_id === c.object_id && Math.abs(Date.parse(l.at) - Date.parse(c.at)) < 15 * 60e3)));
}
/** Changes in a 48 hour window per object: 3 or more is flagged. */
const busyOf = list => {
  const by = new Map();
  for (const c of list) if (c.what === 'budget' || c.what === 'status') (by.get(c.object_id) || by.set(c.object_id, []).get(c.object_id)).push(Date.parse(c.at));
  const out = new Map();
  for (const [id, ts] of by) { ts.sort((x, y) => x - y); let best = 0; for (let i = 0; i < ts.length; i++) { let k = i; while (k + 1 < ts.length && ts[k + 1] - ts[i] <= 48 * 3600e3) k++; best = Math.max(best, k - i + 1); } out.set(id, best); }
  return out;
};

/* ---------- section 1: the account list ---------- */
export const PILL = {
  raise: { tone: 'good', text: 'Raise' }, fix: { tone: 'look', text: 'Fix the ads' }, your: { tone: 'look', text: 'Your call' }, cut: { tone: 'bad', text: 'Cut' },
  nodata: { tone: 'bad', text: 'No data' }, moved: { tone: 'quiet', text: 'Changed today' }, thin: { tone: 'quiet', text: 'Too little spend' }, none: { tone: 'quiet', text: 'Nothing to do' },
};
/** The pill a call shows. Pure. */
export function pillOf(call) {
  if (!call) return PILL.none;
  if (call.nodata) return PILL.nodata;
  if (call.moved) return PILL.moved;
  if (call.kind === 'raise' || call.kind === 'move') return PILL.raise;
  if (call.kind === 'fix') return PILL.fix;
  if (call.kind === 'restructure' || call.your_call) return PILL.your;
  if (call.kind === 'cut' || call.kind === 'off') return PILL.cut;
  if (call.thin) return PILL.thin;
  return PILL.none;
}
const shortName = n => String(n || '').split('|')[0].replace(/\[MD\]\s*/gi, '').replace(/\b(20\d\d|collection)\b/gi, '').replace(/\s+/g, ' ').trim() || String(n || '');
/** "Raise Holiday, fix the Links Lizard ads, reset creator budgets." Pure. */
export function accountLine(calls) {
  const bits = [];
  for (const c of calls) {
    const s = shortName(c.campaign.name);
    const b = c.kind === 'raise' || c.kind === 'move' ? `raise ${s}` : c.kind === 'fix' ? `fix the ${s} ads` : c.kind === 'restructure' ? (/creator|ambassador/i.test(c.campaign.name) ? 'reset creator budgets' : `reset ${s}`)
      : c.kind === 'cut' ? `cut ${s}` : c.kind === 'off' ? `turn off ${(c.writes[0] && c.writes[0].name) || s}` : c.your_call ? `your call on ${s}` : null;
    if (b && !bits.includes(b)) bits.push(b);
  }
  if (!bits.length) return 'Nothing needs a call today.';
  const t = bits.join(', ');
  return noDash(`${t.charAt(0).toUpperCase()}${t.slice(1)}.`);
}
/** Dollars a day all the Yes writes add (negative takes money out); null when there are none. Pure. */
export function addsOf(calls) {
  let t = 0, any = false;
  for (const c of calls) {
    if (!c.yes) continue;
    for (const w of c.writes) { if (w.suggest) continue; any = true; t += w.kind === 'budget' ? (w.to - w.from) : -(+w.from || 0); }
  }
  return any ? Math.round(t) : null;
}
const sumWin = (sets, k) => sets.reduce((t, s) => { const x = s[k]; if (x) { t.spend += x.spend || 0; t.sales += x.sales || 0; t.revenue += x.revenue || 0; } return t; }, { spend: 0, sales: 0, revenue: 0 });
const cellOf = (w, G) => (w && w.spend > 0 ? { spend: r0(w.spend), sales: r2(w.sales), cpa: w.sales > 0 ? r0(w.spend / w.sales) : null, thin: thinOf(w, G) } : { spend: w ? 0 : null, sales: w ? r2(w.sales || 0) : null, cpa: null, thin: true });
const changedOf = (list, now) => {
  const c = list[0];
  if (!c) return null;
  return { who: c.who, via: c.via, at: c.at, hours_ago: Math.max(0, Math.round((now - Date.parse(c.at)) / 3600e3)), text: noDash(c.level === 'campaign' ? c.text : `${c.object} ${c.text}`) };
};
/** What happened after a change (Cole 2026-12-10: no waiting rule, show the facts). The days strictly after the day of
 *  the change, through today so far, summed over the given ad sets' day rows. A read under 2x the goal a sale spent, or
 *  with no full day, says it is thin; it never blocks a move. -> { days, spend, sales, cpa, thin, text } | null. Pure. */
export function sinceOf(sets, change, { today, cpaLine } = {}) {
  if (!change || !change.at || !today) return null;
  const from = ymdC(change.at);
  /* a change made before noon Central ran most of that day on the new setting, so that day counts (Cole 12-15: a 7am
     raise read "Since Dec 14: $0 spent" the next morning, and the page asked for a second raise on top of it) */
  const morning = hourC(change.at) < 12, first = morning ? from : null;
  let spend = 0, sales = 0;
  const dates = new Set();
  for (const s of sets || []) for (const [dt, v] of Object.entries(s.days || {})) if ((dt > from || dt === first) && dt <= today) { spend += v.spend || 0; sales += v.sales || 0; dates.add(dt); }
  const full = [...dates].filter(dt => dt < today).length;
  spend = r0(spend); sales = r2(sales);
  const cpa = sales > 0 ? r0(spend / sales) : null;
  const thin = !full || !(cpaLine > 0) || spend < 2 * cpaLine;
  const head = from === today ? 'Changed today' : first && from < today ? `Since ${new Date(from + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })} (changed that morning)` : `Since ${new Date(from + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
  const body = from === today ? 'no full day to read yet' : `${usd(spend)} spent, ${plural(sales, 'sale')}${cpa != null ? `, CPA ${usd(cpa)}` : ''}${full ? '' : ' (today so far)'}`;
  return { from, days: full, spend, sales, cpa, thin, text: noDash(`${head}: ${body}.${thin && from !== today ? ' Thin read.' : ''}`) };
}
/** Is the budget being spent? Yesterday's spend against the budget a day; after a raise made before yesterday began,
 *  spending well under the new budget means the raise has not kicked in. -> { budget, spent, share, text } | null. Pure. */
export function paceOf(budget, ySpend, change, { today } = {}) {
  if (!(budget > 0) || ySpend == null) return null;
  const share = ySpend / budget, y = today ? addDaysIso(today, -1) : null;
  const raisedBefore = change && change.from != null && change.to != null && change.to > change.from && y && ymdC(change.at) < y;
  let text = null;
  if (raisedBefore && share < 0.8) text = `Budget ${usd(budget)}, spent ${usd(ySpend)} yesterday: the raise has not kicked in yet.`;
  else if (share < 0.6) text = `Spent ${usd(ySpend)} of its ${usd(budget)} budget yesterday.`;
  return { budget: r0(budget), spent: r0(ySpend), share: Math.round(share * 100) / 100, text: text && noDash(text) };
}
const addDaysIso = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
/** The account list (contract section 1). core = coreOf's answer, changes = the last 48 hours of the Change Log. Pure. */
export function accountOf(core, changes, { now, today } = {}) {
  const G = core.goal, calls = core.engine.calls || [], byId = new Map(calls.map(c => [c.campaign.id, c]));
  const mv = core.moved || {};      // budgets that already moved today: their rows say so, never "Raise"
  const moves = (changes || []).filter(c => c.what === 'budget' || c.what === 'status');
  const withSince = (ch, raw, list) => (ch ? { ...ch, since: sinceOf(raw && raw.adset_id && raw.level === 'adset' ? list.filter(s => String(s.id) === raw.adset_id) : list, raw, { today, cpaLine: G.cpaLine }) } : ch);
  const rows = (core.campaigns || []).map(c => {
    const call = byId.get(String(c.id)) || null, sets = c.sets || [];
    const type = c.budget > 0 ? 'CBO' : 'ABO';
    const setBudget = sets.reduce((t, s) => t + (num(s.budget) || 0), 0);
    const age = c.first_day && today ? daysBetween(c.first_day, today) : null;
    const drop = isDrop(c, age, G);
    const pill = pillOf(call);
    const need = !!call && (call.kind !== 'none' || !!call.your_call) && !(G.handsOff && call.held);
    const mine = moves.filter(x => x.campaign_id === String(c.id));
    const writeOn = id => call && call.writes.find(w => w.object === String(id));
    const setPill = s => {
      const w = writeOn(s.id);
      if (call && call.nodata) return PILL.nodata;
      if (w) return w.kind === 'budget' && w.to > w.from ? PILL.raise : PILL.cut;
      /* the pill follows the call: a budget that already moved today is left alone today */
      if (mv[`adset:${s.id}`] || (call && call.moved && type === 'CBO')) return PILL.moved;
      /* a CBO ad set has no budget of its own: it says what its campaign's call says, never a second verdict */
      if (type === 'CBO' && call && ['cut', 'raise', 'move', 'off'].includes(call.kind)) return pill;
      if (!(s.d7 && s.d7.spend > 0)) return PILL.thin;
      const j = judge(s, G);
      return j.v === 'thin' ? PILL.thin : j.v === 'miss' ? PILL.fix : j.v === 'raise' ? PILL.raise : PILL.none;
    };
    const win = k => cellOf(sets.length ? sumWin(sets, k) : null, G);
    return {
      id: String(c.id), name: c.name, meta_act: actLink(c.meta_act), type,
      meta: noDash(`${type}, ${plural(sets.length, 'ad set')}${drop ? ', new drop' : age != null ? `, ${plural(age, 'day')} old` : ''}`),
      age_days: age, is_new: isNewCampaign(c, age, G), is_drop: drop,
      budget: type === 'CBO' ? r0(c.budget) : setBudget > 0 ? r0(setBudget) : null,
      y: win('y'), d3: win('d3'), d7: win('d7'), pill, need, call,
      none: need ? null : noDash(call ? call.line : (core.engine.notes[0] || 'Nothing to do.')),
      changed: withSince(changedOf(mine, now), mine[0], sets), changes_2d: mine.length,
      pace_read: type === 'CBO' ? paceOf(c.budget, sumWin(sets, 'y').spend, mine.find(x => x.level === 'campaign' && x.what === 'budget'), { today }) : null,
      sets: sets.map(s => { const own = mine.filter(x => x.adset_id === String(s.id) && x.level === 'adset');
        return { id: s.id, name: s.name, budget: num(s.budget) > 0 ? r0(s.budget) : null, y: cellOf(s.y, G), d3: cellOf(s.d3, G), d7: cellOf(s.d7, G), pill: setPill(s),
          changed: withSince(changedOf(own, now), own[0], [s]), pace_read: type === 'ABO' ? paceOf(num(s.budget), s.y ? s.y.spend : null, own.find(x => x.what === 'budget'), { today }) : null }; }),
      _spend7: (sumWin(sets, 'd7').spend) || 0,
    };
  });
  rows.sort((p, z) => (z.need - p.need) || (z._spend7 - p._spend7));
  for (const r of rows) delete r._spend7;
  const needCalls = calls.filter(c => rows.some(r => r.need && r.id === c.campaign.id));
  return { need: rows.filter(r => r.need).length, total: rows.length, line: accountLine(needCalls), adds: addsOf(calls), campaigns: rows };
}
/** The MER strip (contract section 1, store). Pure. */
export function storeOf(core, y) {
  const G = core.goal, ch = (core.store && core.store.channels) || [], ex = core.extra || {}, has = ch.length > 0;
  const names = ['Online store', ...ch.map(channelLabel)];
  const all = (w, x) => {
    if (!w) return null;
    const rev = w.sales != null ? w.sales + (x ? x.sales : 0) : null, orders = w.orders != null ? w.orders + (x ? x.orders : 0) : null;
    return { mer: w.spend > 0 && rev != null ? r2(rev / w.spend) : null, spend: r0(w.spend), revenue: r0(rev), orders: r0(orders), new_customers: w.newc == null ? null : r0(w.newc), cac: w.newc > 0 && w.spend > 0 ? r0(w.spend / w.newc) : null };
  };
  /* 3 and 7 days carry the whole picture too (money in, money out, orders, CAC), not just the MER (Cole 12-14) */
  const mer = (w, x) => all(w, x) || { mer: null };
  /* which MER this is, in one line, and the other one beside it (2026-12-18: the check-in said 0.16x while the Morning
     report said 37x for the same day, and neither said what it counted) */
  const web = !!(core.stY && core.stY.scope === 'web');
  const basis = has ? 'channels' : web ? 'online' : 'all';
  const says = basis === 'channels' ? noDash(`Counts the online store and ${names.slice(1).join(' and ')}`) : basis === 'online' ? 'Counts the online store only' : 'Counts every channel';
  const r2n = v => (v == null ? null : r2(v));
  const other = basis === 'online' ? { label: 'Every channel', y: r2n(core.stY && core.stY.mer_all), d3: r2n(core.st3 && core.st3.mer_all), d7: r2n(core.st && core.st.mer_all) } : null;
  return { day: y, label: has ? noDash(`MER with ${names.slice(1).join(' and ')}`) : 'Store MER', channels: names, floor: G.floor || null, basis, says, other,
    y: all(core.stY, has ? ex.y : null) || { mer: null, spend: null, revenue: null, orders: null, new_customers: null, cac: null },
    d3: mer(core.st3, has ? ex.d3 : null), d7: mer(core.st, has ? ex.d7 : null),
    online: has ? { y: { mer: core.stY ? r2(core.stY.mer) : null }, d3: { mer: core.st3 ? r2(core.st3.mer) : null }, d7: { mer: core.st ? r2(core.st.mer) : null } } : null };
}
const goalOut = G => ({ measure: G.measure, goal: G.goal, says: G.says, cpa_line: G.cpaLine ? r2(G.cpaLine) : null });

/* ---------- shared: spend and sales by day per campaign and ad set (two GROUP BY reads) ---------- */
async function dayGrid(env, a, from, to, errors) {
  const n = a.meta_acts.length;
  const [sp, tw] = await Promise.all([
    q(env, errors, 'ad_daily', `SELECT d.date, a.campaign_id c, a.adset_id s, SUM(d.spend) spend FROM ad_daily d JOIN ads a ON a.ad_id = d.ad_id AND a.act_id = d.act_id
      WHERE d.act_id IN (${inl(n, 3)}) AND d.date BETWEEN ?1 AND ?2 GROUP BY d.date, a.campaign_id, a.adset_id`, from, to, ...a.meta_acts),
    q(env, errors, 'tw_ad_attr', `SELECT t.date, a.campaign_id c, a.adset_id s, SUM(t.orders) o FROM tw_ad_attr t JOIN ads a ON a.ad_id = t.ad_id
      WHERE t.act_id = ?1 AND t.model = '${AT(a).last}' AND t.date BETWEEN ?2 AND ?3 AND a.act_id IN (${inl(n, 4)}) GROUP BY t.date, a.campaign_id, a.adset_id`, a.act_id, from, to, ...a.meta_acts),
  ]);
  if (!sp) return null;
  const g = { campaign: {}, adset: {} };
  const put = (lvl, id, date, k, v) => { const o = ((g[lvl][String(id)] ??= {})[date] ??= { spend: 0, sales: 0 }); o[k] += +v || 0; };
  for (const r of sp) { put('campaign', r.c, r.date, 'spend', r.spend); put('adset', r.s, r.date, 'spend', r.spend); }
  for (const r of tw || []) { put('campaign', r.c, r.date, 'sales', r.o); put('adset', r.s, r.date, 'sales', r.o); }
  g.tw = !!tw;
  return g;
}
const gridSum = (days, lo, hi) => { const t = { spend: 0, sales: 0, days: 0 }; for (const [d, v] of Object.entries(days || {})) if (d >= lo && d <= hi) { t.spend += v.spend; t.sales += v.sales; t.days++; } return t; };

/* ---------- section 2: one campaign ---------- */
const STEP_DEF = [
  ['spend', 'Spend a day', 'money'], ['cpm', 'CPM', 'money2'], ['freq', 'Frequency', 'num2'], ['ctr', 'CTR', 'pct2'],
  ['atc', 'ATC rate', 'pct'], ['co', 'Checkout rate', 'pct'], ['cvr', 'CVR', 'pct2'], ['cpa', 'CPA', 'money'],
];
const rateOf = t => ({
  spend: t.days > 0 ? t.spend / t.days : null, cpm: t.imp > 0 ? t.spend / t.imp * 1000 : null, freq: t.reach > 0 ? t.imp / t.reach : null,
  ctr: t.imp > 0 ? t.clicks / t.imp : null, atc: t.clicks > 0 ? t.atc / t.clicks : null, co: t.atc > 0 ? t.co / t.atc : null,
  cvr: t.clicks > 0 ? t.sales / t.clicks : null, cpa: t.sales > 0 ? t.spend / t.sales : null,
});
/** A step's word against its own life. Pure. */
export function stepStatus(key, y, recent, all, { recentSpend = 0, cpaLine = null } = {}) {
  const Q = { tone: 'quiet', text: 'Flat' };
  if (key === 'cpa') {
    if (!(cpaLine > 0) || recentSpend < 2 * cpaLine) return { tone: 'quiet', text: 'Too little spend' };
    if (recent == null) return { tone: 'bad', text: 'No sales' };
    return recent <= cpaLine ? { tone: 'good', text: 'Under goal' } : { tone: 'bad', text: 'Over goal' };
  }
  if (key === 'spend') { if (!(all > 0) || y == null) return Q; const r = y / all; return r >= 1.5 ? { tone: 'look', text: 'Jumped' } : r <= 0.5 ? { tone: 'look', text: 'Dropped' } : Q; }
  if (recent == null || !(all > 0)) return Q;
  const r = recent / all;
  if (key === 'cpm') return r > 1.2 ? { tone: 'look', text: 'Up' } : r < 0.8 ? { tone: 'good', text: 'Down' } : Q;
  if (key === 'freq') return r > 1.2 ? { tone: 'look', text: 'Climbing' } : Q;
  return r < 0.8 ? { tone: 'bad', text: 'Fading' } : r > 1.2 ? { tone: 'good', text: 'Up' } : Q;
}
/** The flag on one ad, first that applies. Pure. x = { spend, spend_y, last, first, days, set_share, set_ads, first_day }. */
export function adFlag(x, { cpaLine = null, y = null, winDays = 7 } = {}) {
  const since = x.first_day && y ? daysBetween(x.first_day, y) + 1 : null;
  if (!(x.last > 0) && cpaLine > 0 && x.spend >= 2 * cpaLine) return { tone: 'bad', text: 'No sales yet' };
  if (since != null && since <= 3 && !(x.last > 0)) return { tone: 'quiet', text: 'Too early' };
  const before = winDays > 1 ? (x.spend - x.spend_y) / (winDays - 1) : 0;
  if (x.spend_y >= 20 && x.spend_y >= 2 * Math.max(before, 1)) return { tone: 'look', text: 'Spend jumped yesterday' };
  if (x.set_ads > 1 && x.set_share > 0.5) return { tone: 'look', text: 'Most of the spend' };
  if (x.last >= 2 && x.last >= 1.5 * (x.first || 0)) return { tone: 'quiet', text: 'Mostly last click' };
  return null;
}
export async function buildCamp(env, d, act, id, { fresh = false } = {}) {
  const today = d.centralDate(), y = d.addDays(today, -1);
  const brandErrors = [];
  const a = (await brandsKept(env, d, brandErrors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  if (!/^[A-Za-z0-9_]{1,40}$/.test(String(id || ''))) return { part: 'camp', act_id: act, id: id || null, error: 'Which campaign?', errors: [] };
  return kept(env, d, `camp:${today}:${act}:${id}`, fresh, async () => {
    const errors = [...brandErrors], A = a.meta_acts, n = A.length, lo60 = d.addDays(y, -59);
    const [core, camp, sets, ads, days, tws, marks] = await Promise.all([
      coreOf(env, d, a, false).catch(e => { errors.push(`goal: ${e.message}`); return null; }),
      q(env, errors, 'meta_campaigns', `SELECT campaign_id, name, status, daily_budget, act_id FROM meta_campaigns WHERE campaign_id = ?1 AND act_id IN (${inl(n, 2)})`, String(id), ...A),
      q(env, errors, 'meta_adsets', `SELECT adset_id, name, status, daily_budget FROM meta_adsets WHERE campaign_id = ?1`, String(id)),
      q(env, errors, 'ads', `SELECT ad_id, name, adset_id, status, first_spend_date, media_type FROM ads WHERE campaign_id = ?1 AND act_id IN (${inl(n, 2)})`, String(id), ...A),
      q(env, errors, 'ad_daily', `SELECT d.date, SUM(d.spend) spend, SUM(d.impressions) imp, SUM(d.reach) reach, SUM(d.link_clicks) clicks, SUM(d.add_to_cart) atc, SUM(d.initiate_checkout) co
        FROM ad_daily d JOIN ads a ON a.ad_id = d.ad_id AND a.act_id = d.act_id WHERE a.campaign_id = ?1 AND d.act_id IN (${inl(n, 4)}) AND d.date BETWEEN ?2 AND ?3 GROUP BY d.date`, String(id), lo60, y, ...A),
      q(env, errors, 'tw_ad_attr', `SELECT t.date, SUM(t.orders) o, SUM(t.revenue) r FROM tw_ad_attr t JOIN ads a ON a.ad_id = t.ad_id
        WHERE t.act_id = ?1 AND a.campaign_id = ?2 AND t.model = '${AT(a).last}' AND t.date BETWEEN ?3 AND ?4 AND a.act_id IN (${inl(n, 5)}) GROUP BY t.date`, a.act_id, String(id), lo60, y, ...A),
      q(env, errors, 'activities', `SELECT event_time at, actor, manual, event_type, category, summary, extra_json, object_type, object_id, object_name FROM activities
        WHERE act_id IN (${inl(n, 3)}) AND event_time >= ?2 AND category IN (${CHANGE_CATS.map(c => `'${c}'`).join(',')})
          AND (object_id = ?1 OR object_id IN (SELECT adset_id FROM meta_adsets WHERE campaign_id = ?1)) ORDER BY event_time LIMIT 200`, String(id), lo60, ...A),
    ]);
    const C = camp && camp[0];
    if (!C) return { part: 'camp', act_id: act, id: String(id), error: 'That campaign is not on this brand.', errors: errors.map(noDash) };
    const G = core ? core.goal : goalFor(a, {}), cpaLine = G.cpaLine;
    /* the whole life, 60 days at most: from the first spend day */
    const byDay = new Map();
    for (const r of days || []) byDay.set(r.date, { date: r.date, spend: +r.spend || 0, imp: +r.imp || 0, reach: +r.reach || 0, clicks: +r.clicks || 0, atc: +r.atc || 0, co: +r.co || 0, sales: 0, revenue: 0 });
    for (const r of tws || []) { const x = byDay.get(r.date) || { date: r.date, spend: 0, imp: 0, reach: 0, clicks: 0, atc: 0, co: 0, sales: 0, revenue: 0 }; x.sales += +r.o || 0; x.revenue += +r.r || 0; byDay.set(r.date, x); }
    const spentDays = [...byDay.values()].filter(x => x.spend > 0).map(x => x.date).sort();
    const adsFirst = (ads || []).map(x => x.first_spend_date).filter(Boolean).map(x => String(x).slice(0, 10)).sort()[0] || null;
    const first = [adsFirst, spentDays[0]].filter(Boolean).sort()[0] || null;
    const age = first ? daysBetween(first, today) : null;
    const lo = first && first > lo60 ? first : lo60;
    const list = [];
    for (let dt = spentDays.length ? lo : y; dt <= y; dt = d.addDays(dt, 1)) {
      const x = byDay.get(dt) || { date: dt, spend: 0, imp: 0, reach: 0, clicks: 0, atc: 0, co: 0, sales: 0, revenue: 0 };
      const m = rateOf({ ...x, days: 1 });
      list.push({ date: dt, spend: r0(x.spend), sales: r2(x.sales), revenue: r0(x.revenue), cpa: m.cpa == null ? null : r0(m.cpa), cpm: r2(m.cpm), freq: r2(m.freq), ctr: m.ctr == null ? null : Math.round(m.ctr * 1e5) / 1e5,
        atc_rate: m.atc == null ? null : Math.round(m.atc * 1e4) / 1e4, co_rate: m.co == null ? null : Math.round(m.co * 1e4) / 1e4, cvr: m.cvr == null ? null : Math.round(m.cvr * 1e5) / 1e5 });
    }
    const raw = dt => byDay.get(dt) || { spend: 0, imp: 0, reach: 0, clicks: 0, atc: 0, co: 0, sales: 0 };
    const tot = (from, to) => { const t = { spend: 0, imp: 0, reach: 0, clicks: 0, atc: 0, co: 0, sales: 0, days: 0 }; for (const x of list) if (x.date >= from && x.date <= to) { const r = raw(x.date); for (const k of Object.keys(r)) if (k in t) t[k] += r[k] || 0; t.days++; } return t; };
    const lifeDays = list.length, short = lifeDays < 7, recentN = short ? Math.min(3, lifeDays) : 7;
    const T = { y: tot(y, y), recent: tot(d.addDays(y, -(recentN - 1)), y), all: tot(lo, y) };
    const R = { y: rateOf(T.y), recent: rateOf(T.recent), all: rateOf(T.all) };
    const engine = core ? core.engine : null, call = engine ? engine.calls.find(c => c.campaign.id === String(id)) || null : null;
    const unitRound = (u, v) => (v == null ? null : u === 'money' ? r0(v) : u === 'money2' || u === 'num2' ? r2(v) : Math.round(v * 1e5) / 1e5);
    const steps = STEP_DEF.map(([key, label, unit]) => {
      const status = stepStatus(key, R.y[key], R.recent[key], R.all[key], { recentSpend: T.recent.spend, cpaLine });
      return { key, label, unit, y: unitRound(unit, R.y[key]), recent: unitRound(unit, R.recent[key]), all: unitRound(unit, R.all[key]),
        recent_label: short ? 'Last 3' : '7 days', all_label: `All ${plural(lifeDays, 'day')}`, status, used: false };
    });
    const used = new Set(!call ? [] : ['raise', 'move', 'cut', 'off'].includes(call.kind) ? ['cpa', 'spend'] : call.kind === 'fix' ? ['cpa', ...steps.filter(s => s.status.text === 'Fading').map(s => s.key)] : call.kind === 'restructure' ? ['cpa'] : []);
    for (const s of steps) s.used = used.has(s.key);
    /* the ads: the life window, 14 days at most */
    const winDays = Math.max(1, Math.min(14, lifeDays || 1)), wLo = d.addDays(y, -(winDays - 1));
    const [adSpend, adTw] = await Promise.all([
      q(env, errors, 'ad_daily', `SELECT d.ad_id, SUM(d.spend) spend, SUM(CASE WHEN d.date = ?3 THEN d.spend ELSE 0 END) sy, SUM(d.purchases) mp, SUM(d.impressions) imp, SUM(d.link_clicks) lc, SUM(d.reach) rch, SUM(d.add_to_cart) atc, SUM(d.initiate_checkout) co FROM ad_daily d JOIN ads a ON a.ad_id = d.ad_id AND a.act_id = d.act_id
        WHERE a.campaign_id = ?1 AND d.act_id IN (${inl(n, 4)}) AND d.date BETWEEN ?2 AND ?3 GROUP BY d.ad_id`, String(id), wLo, y, ...A),
      q(env, errors, 'tw_ad_attr', `SELECT t.ad_id, t.model m, SUM(t.orders) o, SUM(t.revenue) rv FROM tw_ad_attr t JOIN ads a ON a.ad_id = t.ad_id
        WHERE t.act_id = ?1 AND a.campaign_id = ?2 AND t.model IN ('${AT(a).last}', '${AT(a).first}') AND t.date BETWEEN ?3 AND ?4 AND a.act_id IN (${inl(n, 5)}) GROUP BY t.ad_id, t.model`, a.act_id, String(id), wLo, y, ...A),
    ]);
    const setName = new Map((sets || []).map(s => [String(s.adset_id), s.name]));
    const sp = new Map((adSpend || []).map(r => [String(r.ad_id), r]));
    const cr = new Map();
    for (const r of adTw || []) { const x = cr.get(String(r.ad_id)) || { last: 0, first: 0, rev: 0 }; if (r.m === AT(a).last) { x.last += +r.o || 0; x.rev += +r.rv || 0; } else x.first += +r.o || 0; cr.set(String(r.ad_id), x); }
    const rowsAll = (ads || []).map(x => {
      const s = sp.get(String(x.ad_id)) || {}, c = cr.get(String(x.ad_id)) || { last: 0, first: 0 };
      return { id: String(x.ad_id), name: clip(x.name || x.ad_id, 140), adset_id: String(x.adset_id || ''), adset: clip(setName.get(String(x.adset_id)) || '', 140), status: x.status || null, media: x.media_type || null,
        spend: +s.spend || 0, spend_y: +s.sy || 0, meta: +s.mp || 0, last: c.last, first: c.first, rev: c.rev || 0, imp: +s.imp || 0, lc: +s.lc || 0, rch: +s.rch || 0, atc: +s.atc || 0, co: +s.co || 0, first_day: x.first_spend_date ? String(x.first_spend_date).slice(0, 10) : null };
    }).filter(x => x.spend > 0 || String(x.status || '').toUpperCase() === 'ACTIVE').sort((p, z) => z.spend - p.spend);
    const total = rowsAll.reduce((t, x) => t + x.spend, 0);
    const setTot = new Map(), setN = new Map();
    for (const x of rowsAll) { setTot.set(x.adset_id, (setTot.get(x.adset_id) || 0) + x.spend); if (x.spend > 0) setN.set(x.adset_id, (setN.get(x.adset_id) || 0) + 1); }
    for (const x of rowsAll) x.flag = adFlag({ ...x, set_share: setTot.get(x.adset_id) > 0 ? x.spend / setTot.get(x.adset_id) : 0, set_ads: setN.get(x.adset_id) || 0 }, { cpaLine, y, winDays });
    const pick = new Set(); let cum = 0;
    for (const x of rowsAll) { if (total > 0 && cum / total >= 0.8) break; if (x.spend > 0) { pick.add(x.id); cum += x.spend; } }
    for (const x of rowsAll) if (x.flag) pick.add(x.id);
    for (const sid of new Set(rowsAll.map(x => x.adset_id))) if (![...pick].some(pid => rowsAll.find(x => x.id === pid).adset_id === sid)) { const top = rowsAll.find(x => x.adset_id === sid); if (top) pick.add(top.id); }
    const top = rowsAll.filter(x => pick.has(x.id)).slice(0, 15);
    const topSpend = top.reduce((t, x) => t + x.spend, 0), share = total > 0 ? Math.round(topSpend / total * 100) : 0;
    const rest = rowsAll.length - top.length;
    /* proof: the reasons, never a number the rows show */
    const proof = [];
    if (call) {
      const basis = call.kind === 'raise' || call.kind === 'move' ? (call.basis === 'recent' ? 'Getting better each window, so it is read on its recent days' : 'On goal on 3 and 7 days')
        : call.kind === 'fix' ? (isNewCampaign({ id, name: C.name }, age, G) ? 'A new campaign is never cut: it needs new ads' : 'Off goal, and a cut would be too small to matter')
        : call.kind === 'cut' ? 'Over 1.5x the goal cost on 3 and 7 days, first click weak too' : call.kind === 'off' ? 'One ad set misses while the others carry it'
        : call.kind === 'restructure' ? 'Creator budgets sit off their floors' : null;
      if (basis) proof.push({ text: basis, value: null });
    }
    const L = rowsAll.reduce((t, x) => t + x.last, 0), F = rowsAll.reduce((t, x) => t + x.first, 0), M = rowsAll.reduce((t, x) => t + x.meta, 0);
    if (L > 0 && F >= 1.3 * L) proof.push({ text: 'More first click credit than last click: it opens sales other channels close', value: `${(F / L).toFixed(1)}x` });
    else if (L >= 3 && F <= 0.7 * L) proof.push({ text: 'Mostly last click: it closes sales others opened', value: `${(F / L).toFixed(1)}x first click` });
    if (L > 0 && M > 1.3 * L) proof.push({ text: `Meta's own count runs above ${AT(a).name}. Judge on ${AT(a).name}`, value: `+${Math.round((M / L - 1) * 100)}%` });
    for (const s of steps.filter(x => x.status.text === 'Fading')) proof.push({ text: `${s.label} is fading against its own life`, value: `${Math.round((R.recent[s.key] / R.all[s.key] - 1) * 100)}%` });
    const big = rowsAll[0] && total > 0 ? rowsAll[0].spend / total : 0;
    const risk = big >= 0.8 && rowsAll.length > 1 ? `One ad, ${rowsAll[0].name}, takes over ${Math.floor(big * 10) * 10}% of the spend` : call && call.risk ? call.risk : core && core.engine.mer.under && call && call.kind === 'raise' ? 'Store MER sits under the floor on 3 or 7 days' : null;
    const index = core ? core.index : { camps: {}, sets: {} };
    const markRows = (marks || []).map(r => changeOf(r, { camps: { ...index.camps, [String(id)]: { name: C.name, budget: num(C.daily_budget) } }, sets: { ...index.sets, ...Object.fromEntries((sets || []).map(s => [String(s.adset_id), { campaign_id: String(id), name: s.name, budget: num(s.daily_budget) }])) } }));
    return {
      part: 'camp', act_id: a.act_id, id: String(id), name: C.name, type: num(C.daily_budget) > 0 ? 'CBO' : 'ABO', meta_act: actLink(C.act_id), first_day: first, age_days: age, goal_cpa: cpaLine ? r2(cpaLine) : null,
      scope: 'Whole campaign', days: list,
      marks: markRows.map(m => ({ date: ymdC(m.at), who: m.who, via: m.via, text: noDash(m.level === 'campaign' ? m.text : `${m.object} ${m.text}`) })),
      steps, proof: proof.map(p => ({ text: noDash(p.text), value: p.value })), risk: risk ? noDash(risk) : null,
      ads: { total: rowsAll.length, days: winDays,
        line: top.length ? `${plural(top.length, 'ad')} ${top.length === 1 ? 'holds' : 'hold'} ${share}% of the spend or carry a flag.` : 'No ad spent in this window.',
        rest: rest > 0 ? `${plural(rest, 'more ad')} share ${100 - share}% of the spend.` : null,
        top: top.map(x => ({ id: x.id, name: x.name, media: x.media, adset: x.adset, adset_id: x.adset_id, flag: x.flag, spend: r0(x.spend), spend_y: r0(x.spend_y), sales: r2(x.last), cpa: x.last > 0 ? r0(x.spend / x.last) : null, first: r2(x.first), last: r2(x.last), meta: r2(x.meta), revenue: r0(x.rev), roas: x.spend > 0 && x.rev > 0 ? r2(x.rev / x.spend) : null, ctr: x.imp > 0 ? rd(x.lc / x.imp, 5) : null, freq: x.rch > 0 ? r2(x.imp / x.rch) : null, impressions: x.imp, clicks: x.lc, atc: x.atc, checkouts: x.co, cvr: x.lc > 0 ? rd(x.last / x.lc, 5) : null, first_day: x.first_day })),
        all: rowsAll.slice(0, 300).map(x => ({ id: x.id, name: x.name, media: x.media, adset: x.adset, adset_id: x.adset_id || null, status: x.status, spend: r0(x.spend), sales: r2(x.last), cpa: x.last > 0 ? r0(x.spend / x.last) : null, revenue: r0(x.rev), roas: x.spend > 0 && x.rev > 0 ? r2(x.rev / x.spend) : null, ctr: x.imp > 0 ? rd(x.lc / x.imp, 5) : null, freq: x.rch > 0 ? r2(x.imp / x.rch) : null, impressions: x.imp, clicks: x.lc, atc: x.atc, checkouts: x.co, cvr: x.lc > 0 ? rd(x.last / x.lc, 5) : null, first_day: x.first_day })) },
      notes: [`Sales are ${AT(a).name} last click. Spend, CPM, frequency, CTR, ATC and checkout rate come from Meta.`, 'Spend a day in the recent and whole life columns is the average day.', "Meta's own count on an ad is a second opinion only."],
      errors: errors.map(noDash),
    };
  }, CORE_MS);
}

/* ---------- section 3: what changed ---------- */
export async function buildChanges(env, d, act, { days = 3, fresh = false } = {}) {
  const today = d.centralDate(), y = d.addDays(today, -1);
  days = Math.max(1, Math.min(14, Math.round(+days) || 3));
  const brandErrors = [];
  const a = (await brandsKept(env, d, brandErrors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  return kept(env, d, `changes:${today}:${act}:${days}`, fresh, async () => {
    const errors = [...brandErrors], from = d.addDays(today, -days);
    const core = await coreOf(env, d, a, false).catch(e => { errors.push(`budgets: ${e.message}`); return null; });
    const index = core ? core.index : { camps: {}, sets: {} }, minStep = core ? core.goal.minStep : 20;
    const [list, grid] = await Promise.all([changesSince(env, a, `${from}T00:00:00`, index, errors), dayGrid(env, a, from, y, errors)]);
    if (!list) return { part: 'changes', act_id: a.act_id, from, rows: [], more: null, errors: errors.map(noDash) };
    const busy = busyOf(list);
    const afterOf = c => {
      if (!grid || !(c.level === 'campaign' || c.level === 'adset')) return null;
      const next = d.addDays(ymdC(c.at), 1);
      if (next > y) return null;
      const v = (grid[c.level][c.object_id] || {})[next];
      if (!v) return null;
      return `${next === y ? 'Yesterday' : `${shortDate(next)}`}: ${usd(v.spend)} spent, ${plural(Math.round(v.sales * 10) / 10, 'sale')}${v.sales > 0 ? `, CPA ${usd(v.spend / v.sales)}` : ''}`;
    };
    const rows = list.map(c => ({ at: c.at, who: c.who, via: c.via, object: c.object, level: c.level, campaign: c.campaign, what: c.what,
      from: c.from != null ? usd(c.from) : null, to: c.to != null ? usd(c.to) : null, money: c.money || 0, after: afterOf(c),
      flag: (busy.get(c.object_id) || 0) >= 3 ? { tone: 'look', text: `${busy.get(c.object_id)} changes in 2 days` } : null, _c: c }));
    const big = rows.filter(r => (r.what === 'budget' || r.what === 'status') && (r.money >= minStep || r.flag)).sort((p, z) => (z.money - p.money) || (Date.parse(z.at) - Date.parse(p.at)));
    const shown = big.slice(0, 15), small = rows.filter(r => !shown.includes(r));
    let more = null;
    if (small.length) {
      const k = w => small.filter(w).length;
      const launched = k(r => r.what === 'launch' && r.level === 'ad'), offs = k(r => r.what === 'status' && r.level === 'ad'), other = small.length - launched - offs;
      const bits = [launched ? `${plural(launched, 'ad')} launched` : null, offs ? `${plural(offs, 'ad')} turned on or off` : null, other ? `${other} other` : null].filter(Boolean);
      more = `${plural(small.length, 'smaller change')}: ${bits.join(', ')}`;
    }
    return { part: 'changes', act_id: a.act_id, from, rows: shown.map(({ _c, ...r }) => ({ ...r, object: noDash(r.object), campaign: r.campaign ? noDash(r.campaign) : null })), more, errors: errors.map(noDash) };
  }, CORE_MS);
}

/* ---------- section 4: how past calls turned out ---------- */
/** One past Yes against its object's CPA before and after. Pure. w = { kind: raise|cut|off|on, undone }, before / after =
 *  { spend, sales, days }. */
export function scoreOf(w, before, after, cpaLine) {
  if (w.undone) return 'undone';
  if (!after || after.days < 3 || !(cpaLine > 0) || after.spend < 2 * cpaLine) return 'too_early';
  const ca = after.sales > 0 ? after.spend / after.sales : Infinity, cb = before && before.sales > 0 ? before.spend / before.sales : Infinity;
  if (w.kind === 'raise') return ca <= cpaLine || (Number.isFinite(cb) && ca <= cb * 1.1) ? 'worked' : 'did_not';
  return ca < cb || ca <= cpaLine ? 'worked' : 'did_not';
}
export async function buildScore(env, d, act, { fresh = false } = {}) {
  const today = d.centralDate(), y = d.addDays(today, -1);
  const brandErrors = [];
  const a = (await brandsKept(env, d, brandErrors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  return kept(env, d, `score:${today}:${act}`, fresh, async () => {
    const errors = [...brandErrors], since = d.addDays(today, -30);
    const core = await coreOf(env, d, a, false).catch(e => { errors.push(`goal: ${e.message}`); return null; });
    const cpaLine = core ? core.goal.cpaLine : null;
    let rows = [];
    try {
      rows = (await env.DB.prepare(`SELECT x.move_id, x.write_id, x.at, w.level, w.object, w.name, w.action, w.before, w.after, w.undone, w.at wat, ad.adset_id ad_set, s.campaign_id set_camp
        FROM p_checkin_decision x LEFT JOIN p_meta_write w ON w.id = x.write_id LEFT JOIN ads ad ON ad.ad_id = w.object LEFT JOIN meta_adsets s ON s.adset_id = COALESCE(ad.adset_id, w.object)
        WHERE x.act = ?1 AND x.decision = 'yes' AND x.write_id IS NOT NULL AND x.at >= ?2 ORDER BY x.at DESC LIMIT 40`).bind(a.act_id, since).all()).results || [];
    } catch (e) { if (!/no such table/i.test(e.message)) errors.push(`decisions: ${e.message}`); }
    if (!rows.length) return { part: 'score', act_id: a.act_id, line: 'No past calls to read yet.', items: [], errors: errors.map(noDash) };
    const days = rows.map(r => ymdC(r.wat || r.at)).sort();
    const grid = await dayGrid(env, a, d.addDays(days[0], -7), y, errors);
    const J = s => { try { return JSON.parse(s || 'null') || {}; } catch { return {}; } };
    const money = v => (v == null || !Number.isFinite(+v) ? null : +v / 100);
    const items = rows.map(r => {
      const day = ymdC(r.wat || r.at), b = J(r.before), f = J(r.after), name = clip(r.name || r.object || 'it', 100);
      const bk = 'daily_budget' in f ? 'daily_budget' : 'lifetime_budget' in f ? 'lifetime_budget' : null;
      const from = bk ? money(b[bk]) : null, to = bk ? money(f[bk]) : null;
      const status = String(f.status || '').toUpperCase();
      const kind = status === 'PAUSED' ? 'off' : status === 'ACTIVE' ? 'on' : from != null && to != null ? (to > from ? 'raise' : 'cut') : String(r.move_id || '').startsWith('w:pause:') ? 'off' : 'raise';
      const text = kind === 'off' ? `turned off ${name}` : kind === 'on' ? `turned on ${name}` : `${kind === 'raise' ? 'raised' : 'cut'} ${name}${from != null ? ` ${usd(from)} to ${usd(to)}` : ''}`;
      /* a budget is judged on itself; an off on the campaign that held it */
      const lvl = kind === 'off' || kind === 'on' ? 'campaign' : r.level === 'campaign' ? 'campaign' : 'adset';
      const oid = lvl === 'campaign' ? (r.level === 'campaign' ? r.object : r.set_camp) : r.level === 'ad' ? r.ad_set : r.object;
      const series = grid && oid ? grid[lvl][String(oid)] : null;
      const before = series ? gridSum(series, d.addDays(day, -7), d.addDays(day, -1)) : null;
      const afterTo = d.addDays(day, 7) < y ? d.addDays(day, 7) : y;
      const after = series && d.addDays(day, 1) <= y ? { ...gridSum(series, d.addDays(day, 1), afterTo), days: Math.max(0, daysBetween(d.addDays(day, 1), afterTo) + 1) } : { spend: 0, sales: 0, days: 0 };
      const result = scoreOf({ kind, undone: !!r.undone }, before, after, cpaLine);
      const cpa = w => (w && w.sales > 0 ? usd(w.spend / w.sales) : null);
      const proof = result === 'undone' ? 'The write was undone.' : result === 'too_early' ? `${plural(after.days, 'full day')} and ${usd(after.spend)} spent since. Read after 3 days and ${cpaLine ? usd(2 * cpaLine) : 'twice the goal'} spent.`
        : `CPA ${cpa(after) || 'no sale'} over ${plural(after.days, 'day')} after${cpa(before) ? `, ${cpa(before)} before` : ''}${cpaLine ? `, goal ${usd(cpaLine)}` : ''}${lvl === 'campaign' && r.level !== 'campaign' ? ' (its campaign)' : ''}`;
      return { at: day, result, text: noDash(`${shortDate(day)}: ${text}`), proof: noDash(proof) };
    });
    const read = items.filter(x => x.result === 'worked' || x.result === 'did_not'), right = read.filter(x => x.result === 'worked').length;
    return { part: 'score', act_id: a.act_id, line: read.length ? `Right on ${right} of the last ${read.length} that can be read.` : 'No past calls to read yet.', items, errors: errors.map(noDash) };
  }, CORE_MS);
}

/* ---------- section 5: channels, yesterday ---------- */
const CH_TW = ['ga_adCost', 'tiktokAdsSpend', 'tiktokSpend', 'tk_adCost', 'pinterestAdsSpend', 'pinterestSpend', 'pi_adCost', 'totalAmazonSales', 'totalAmazonOrders',
  'klaviyoPlacedOrderSales', 'totalKlaviyoPlacedOrderTotalPriceCampaigns', 'totalKlaviyoPlacedOrderTotalPriceFlows'];
const platOf = p => (/facebook|meta|instagram/i.test(p) ? 'meta' : /google/i.test(p) ? 'google' : /tiktok/i.test(p) ? 'tiktok' : /pinterest/i.test(p) ? 'pinterest' : null);
/* Step 7: the creator roster (Cole 2026-12-17: budget calls and launches stay in the Meta steps; this is read only).
 * One row per live creator ad set: whose it is, its live ads (3 or more keeps a creator's own set, fewer needs videos,
 * the creator graduate rule), 7 days spend, Triple Whale sales and CPA. A brand with no creator set gets no part. */
const CREATOR_SET = /\b(creators?|aces?|ambassadors?)\b/i;
const GENERIC = /^(videos?|content|pool|shared|campaign|ads?|ugc|test|creators?|ambassadors?)$/i;
/** Pure: 'Ace | Michael Kerr' -> 'Michael Kerr'; '999 | Ambassadors' or 'New people | Creator videos' -> null (shared). */
export function creatorOf(setName) {
  const parts = String(setName || '').split('|').map(x => x.trim()).filter(Boolean);
  const k = parts.findIndex(x => CREATOR_SET.test(x));
  if (k < 0) return undefined;
  const after = parts.slice(k + 1).find(x => !GENERIC.test(x) && !/^\d+$/.test(x) && x.split(/\s+/).every(w => !GENERIC.test(w)));
  const own = /^(creator|ace)$/i.test(parts[k]) && after ? after : null;
  return own ? noDash(own.slice(0, 40)) : null;
}
export function rosterRows(sets, liveBy, spendBy, salesBy, minLive = 3) {
  return sets.map(st => {
    const who = creatorOf(st.name), live = +liveBy[st.adset_id] || 0, spend = +spendBy[st.adset_id] || 0, sales = +salesBy[st.adset_id] || 0;
    const need = who && live < minLive ? `${live} live, needs ${minLive - live} more to keep the set` : null;
    return { adset_id: String(st.adset_id), name: noDash(String(st.name || '')), who: who || 'Shared', shared: !who, live, spend: Math.round(spend), sales: Math.round(sales * 10) / 10,
      cpa: sales > 0 ? Math.round(spend / sales) : null, need };
  }).sort((a, b) => (a.shared - b.shared) || b.spend - a.spend);
}
export async function buildCreators(env, d, act, { fresh = false } = {}) {
  const today = d.centralDate(), y = d.addDays(today, -1), from = d.addDays(y, -6), brandErrors = [];
  const a = (await brandsKept(env, d, brandErrors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  return kept(env, d, `creators:${today}:${act}`, fresh, async () => {
    const errors = [...brandErrors], A = a.meta_acts || [], n = A.length;
    if (!n) return { part: 'creators', act_id: act, rows: [], errors };
    const all = await q(env, errors, 'meta_adsets', `SELECT adset_id, name FROM meta_adsets WHERE act_id IN (${inl(n)}) AND status = 'ACTIVE'`, ...A);
    const sets = (all || []).filter(st => CREATOR_SET.test(st.name || ''));
    if (!sets.length) return { part: 'creators', act_id: act, rows: [], errors: errors.map(noDash) };
    const ids = sets.map(st => String(st.adset_id)), m = ids.length;
    const [live, spend, tw] = await Promise.all([
      q(env, errors, 'ads', `SELECT adset_id, COUNT(*) k FROM ads WHERE adset_id IN (${inl(m)}) AND act_id IN (${inl(n, m + 1)}) AND UPPER(status) = 'ACTIVE' GROUP BY adset_id`, ...ids, ...A),
      q(env, errors, 'ad_daily', `SELECT a.adset_id, SUM(x.spend) s FROM ad_daily x JOIN ads a ON a.act_id = x.act_id AND a.ad_id = x.ad_id
        WHERE a.adset_id IN (${inl(m, 3)}) AND x.date BETWEEN ?1 AND ?2 GROUP BY a.adset_id`, from, y, ...ids),
      q(env, errors, 'tw_ad_attr', `SELECT a.adset_id, SUM(t.orders) o FROM tw_ad_attr t JOIN ads a ON a.ad_id = t.ad_id
        WHERE t.act_id = ?1 AND t.model = '${AT(a).last}' AND t.date BETWEEN ?2 AND ?3 AND a.adset_id IN (${inl(m, 4)}) GROUP BY a.adset_id`, a.act_id, from, y, ...ids),
    ]);
    const by = (rows, k) => Object.fromEntries((rows || []).map(r => [String(r.adset_id), +r[k] || 0]));
    const rows = rosterRows(sets, by(live, 'k'), by(spend, 's'), by(tw, 'o'));
    const short = rows.filter(r => r.need).length;
    return { part: 'creators', act_id: act, from, to: y, rows, line: short ? `${short === 1 ? '1 creator set needs' : short + ' creator sets need'} more live videos.` : `Every creator set has ${3} or more live videos.`,
      errors: errors.map(noDash) };
  });
}

/** Step 6: Google and TikTok after Meta, on the same goal (buyingother.js). Kept 30 minutes like the other parts. */
export async function buildOtherPart(env, d, act, { fresh = false } = {}) {
  const today = d.centralDate(), brandErrors = [];
  const a = (await brandsKept(env, d, brandErrors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  return kept(env, d, `other:${today}:${act}`, fresh, async () => {
    /* Google's own goal when the brand set one (Brand settings, per platform goals), else the brand goal; the same hold
       rules as Meta (hands off, no cuts) */
    const core = await coreOf(env, d, a, fresh).catch(() => null);
    const doc = await rulesDoc(env, a.act_id).catch(() => null);
    const mg = core && core.goal, aov = mg && mg.measure === 'roas' && mg.cpaLine > 0 && mg.goal > 0 ? mg.cpaLine * mg.goal : null;
    const G = goalFor(a, settingsDoc(a, doc, today), { aov, platform: 'google' });
    /* a campaign whose budget Locus changed in the last 24 hours waits: the 7 days read has not seen the new budget */
    const since = new Date(Date.now() - 864e5).toISOString();
    const moved = new Set(((await q(env, [], 'p_ext_write', `SELECT object FROM p_ext_write WHERE platform = 'google' AND brand = ?1 AND at >= ?2 AND undone IS NULL`, act, since)) || []).map(r => String(r.object)));
    const r = await buildOther(env, act, G, today, d.addDays, d.otherDeps || { adsReport, adsCredit, tiktokReport }, { moved });
    return { ...r, errors: [...brandErrors, ...r.errors].map(noDash) };
  });
}
export async function buildChannels(env, d, act, { fresh = false } = {}) {
  const today = d.centralDate(), y = d.addDays(today, -1);
  const brandErrors = [];
  const a = (await brandsKept(env, d, brandErrors, fresh)).find(x => x.act_id === act);
  if (!a) return null;
  return kept(env, d, `channels:${today}:${act}`, fresh, async () => {
    const errors = [...brandErrors], A = a.meta_acts, n = A.length;
    const [tw, meta, attr] = await Promise.all([
      q(env, errors, 'tw_daily', `SELECT metric, value FROM tw_daily WHERE act_id = ?1 AND date = ?2 AND metric IN (${inl(CH_TW.length, 3)})`, a.act_id, y, ...CH_TW),
      q(env, errors, 'daily_insights', `SELECT COUNT(*) k, SUM(spend) spend FROM daily_insights WHERE act_id IN (${inl(n, 2)}) AND date = ?1`, y, ...A),
      q(env, errors, 'tw_ad_attr', `SELECT CASE WHEN t.ad_id IN (SELECT ad_id FROM ads WHERE act_id IN (${inl(n, 3)})) THEN 'meta' ELSE COALESCE(t.platform, '') END p, SUM(t.orders) o, SUM(t.revenue) r
        FROM tw_ad_attr t WHERE t.act_id = ?1 AND t.date = ?2 AND t.model = '${AT(a).last}' GROUP BY p`, a.act_id, y, ...A),
    ]);
    const M = Object.fromEntries((tw || []).map(r => [r.metric, num(r.value)]));
    const first = ids => { for (const id of ids) if (M[id] != null) return M[id]; return null; };
    const credit = {};
    for (const r of attr || []) { const p = platOf(String(r.p || '')) || (r.p === 'meta' ? 'meta' : null); if (!p) continue; const c = (credit[p] ??= { sales: 0, revenue: 0 }); c.sales += +r.o || 0; c.revenue += +r.r || 0; }
    const TWL = `${AT(a).name} last click`;
    const paid = (key, name, spend, can, on) => {
      const c = credit[key] || (attr ? { sales: 0, revenue: 0 } : null);
      if (!((spend || 0) > 0) && !(c && c.sales > 0)) return null;
      return { key, name, source: c ? TWL : 'Not read', can, on, cells: [{ label: 'Spend', value: r0(spend), unit: 'money' }, { label: 'Sales', value: c ? r2(c.sales) : null, unit: 'int' },
        { label: 'Revenue', value: c ? r0(c.revenue) : null, unit: 'money' }, { label: 'CPA', value: c && c.sales > 0 && spend > 0 ? r0(spend / c.sales) : null, unit: 'money' }] };
    };
    const m = meta && meta[0] && +meta[0].k > 0 ? +meta[0].spend || 0 : null;
    const out = [
      paid('meta', 'Meta', m, 'Calls and changes happen here', true),
      paid('google', 'Google', first(['ga_adCost']), 'Pause and budget, from Ads > Google', false),
      paid('tiktok', 'TikTok', first(['tiktokAdsSpend', 'tiktokSpend', 'tk_adCost']), 'Read only here', false),
      paid('pinterest', 'Pinterest', first(['pinterestAdsSpend', 'pinterestSpend', 'pi_adCost']), 'Read only here', false),
    ].filter(Boolean);
    const amz = M.totalAmazonSales, amzO = M.totalAmazonOrders;
    if (amz > 0 || amzO > 0) out.push({ key: 'amazon', name: 'Amazon', source: "Amazon's own count, through Triple Whale", can: 'Read only here', on: false,
      cells: [{ label: 'Spend', value: null, unit: 'money' }, { label: 'Sales', value: r0(amzO), unit: 'int' }, { label: 'Revenue', value: r0(amz), unit: 'money' }, { label: 'CPA', value: null, unit: 'money' }] });
    const em = M.klaviyoPlacedOrderSales;
    if (em > 0) out.push({ key: 'email', name: 'Email', source: "Klaviyo's own count, through Triple Whale. Email sales keep landing for days", can: 'Read only here', on: false,
      cells: [{ label: 'Sales', value: null, unit: 'int' }, { label: 'Revenue', value: r0(em), unit: 'money' },
        { label: 'Campaigns', value: r0(M.totalKlaviyoPlacedOrderTotalPriceCampaigns), unit: 'money' }, { label: 'Flows', value: r0(M.totalKlaviyoPlacedOrderTotalPriceFlows), unit: 'money' }] });
    if (em > 0) errors.push('Email sales as a count are not stored (only revenue), so the email Sales cell is empty.');
    return { part: 'channels', act_id: a.act_id, day: y, channels: out, errors: errors.map(noDash) };
  }, CORE_MS);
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
        return { ...r, brands: r.brands.map(b => { const set = [...(done[b.act_id] || new Set())]; const { need_calls, ...rest } = b; return { ...rest, need: need_calls ? needOf(need_calls, new Set(set)) : b.need, decided: set.length, decided_budget: set.filter(x => /^(w:)?budget:/.test(String(x))).length }; }) };
      }));
      const part = url.searchParams.get('part');
      const r = part === 'camp' ? await buildCamp(env, d, act, url.searchParams.get('id'), { fresh }) : part === 'changes' ? await buildChanges(env, d, act, { days: url.searchParams.get('days'), fresh })
        : part === 'score' ? await buildScore(env, d, act, { fresh }) : part === 'channels' ? await buildChannels(env, d, act, { fresh }) :
        part === 'why' ? await buildWhy(env, d, act, { fresh }) : part === 'day' ? await buildDay(env, d, act, { fresh }) : part === 'now' ? await buildNow(env, d, act, { fresh }) : part === 'launch' ? await buildLaunch(env, d, act, { fresh }) : part === 'pipeline' ? await buildPipeline(env, d, act, { fresh }) : part === 'other' ? await buildOtherPart(env, d, act, { fresh }) : part === 'creators' ? await buildCreators(env, d, act, { fresh }) : part === 'all' ? await buildBrand(env, d, act, { slot, fresh }) : await buildCalls(env, d, act, { slot, fresh });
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
      if (!['yes', 'no', 'hold', 'clear'].includes(dec)) return json({ error: 'Say yes, no, wait or clear.' }, 400);
      const wid = b.write_id && /^mw_[A-Za-z0-9_-]+$/.test(String(b.write_id)) ? String(b.write_id) : null;
      await ensureTable(env);
      /* a clear (an Undo) in the afternoon also clears this morning's answer on the same line, which the afternoon shows */
      if (dec === 'clear') { await env.DB.prepare(`DELETE FROM p_checkin_decision WHERE act = ?1 AND slot IN (?2, ?4) AND move_id = ?3`).bind(act, slot, id, slot.replace(/:pm$/, ':am')).run(); return json({ ok: true, decision: null }); }
      await env.DB.prepare(`INSERT INTO p_checkin_decision (act, slot, move_id, kind, decision, note, write_id, by_email, at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)
        ON CONFLICT(act, slot, move_id) DO UPDATE SET kind = excluded.kind, decision = excluded.decision, note = excluded.note, write_id = excluded.write_id, by_email = excluded.by_email, at = excluded.at`)
        .bind(act, slot, id, clip(b.kind, 20) || null, dec, clip(b.note, 400) || null, wid, who || null, at).run();
      return json({ ok: true, decision: { decision: dec, write_id: wid, at } });
    }
    if (path === '/api/buying-checkin/go' || path.startsWith('/api/buying-checkin/go/') || path === '/api/buying-checkin/more-post') {
      const r = await handleLaunchPost(env, d, path, b, { who, at });
      return json(r.body, r.status || 200);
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
