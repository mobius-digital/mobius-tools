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
 * A number that cannot be read is null, never 0. No em or en dashes in any string. */
import { brandSeries, colOf, noDash } from './morningreport.js';
import { eligible } from './colemorning.js';
import { readShop, storeSwitchMany } from '../../../profit/worker/src/storesource.js';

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
export const RAISE = 0.25, CUT = 0.25, CUT_OVER = 1.3;
/** The move for one budget (a campaign budget or an ad set budget). Pure.
 *  h = { budget, spend3, sales3, spend7, sales7, spentToday, prospecting }
 *  ctx = { goalCpa, storeMer, floor }
 *  -> { kind: 'raise'|'cut'|'hold', from, to, pct, why, yes } or null (nothing to say). `yes` = a Yes can be tapped. */
export function budgetMove(h, ctx) {
  const b = num(h && h.budget), G = num(ctx && ctx.goalCpa);
  if (!(b > 0) || !(G > 0)) return null;
  const cpa3 = h.sales3 > 0 ? h.spend3 / h.sales3 : null, cpa7 = h.sales7 > 0 ? h.spend7 / h.sales7 : null;
  const facts = `${usd(h.spend7 || 0)} for ${h.sales7 || 0} sale${h.sales7 === 1 ? '' : 's'} in 7 days${cpa7 != null ? ` (${usd(cpa7)} each)` : ''}${cpa3 != null ? `, ${usd(cpa3)} each in 3 days` : ''}, goal ${usd(G)}`;
  const floor = num(ctx.floor), mer = num(ctx.storeMer);
  /* raise: 3 and 7 day cost per sale at or under goal, 3+ sales in the week, store MER holding the floor */
  if (cpa7 != null && cpa3 != null && h.sales7 >= 3 && cpa7 <= G && cpa3 <= G) {
    if (floor && mer == null) return { kind: 'hold', from: b, to: b, pct: 0, yes: false, why: `${facts}. Store MER is not read yet, so no raise.` };
    if (floor && mer < floor) return { kind: 'hold', from: b, to: b, pct: 0, yes: false, why: `${facts}. Store MER ${xx(mer)} is under the ${xx(floor)} floor: no raises on this brand.` };
    const to = Math.round(b * (1 + RAISE));
    return { kind: 'raise', from: b, to, pct: RAISE, yes: to > b, why: `${facts}. Store MER ${mer != null ? xx(mer) : 'not set'}.` };
  }
  /* cut: 7 day cost per sale over 1.3x goal, or no sale on 3x goal spent; only once it has spent 2x goal in the week */
  const over = (cpa7 != null && cpa7 > G * CUT_OVER && h.spend7 >= 2 * G) || (!(h.sales7 > 0) && h.spend7 >= 3 * G);
  if (over) {
    if (h.prospecting) return { kind: 'hold', from: b, to: b, pct: 0, yes: false, why: `${facts}. A New people budget is never cut for weak ROAS: it needs new ads.` };
    const to = cutTo(b, CUT, h.spentToday);
    if (!(to < b)) return { kind: 'hold', from: b, to: b, pct: 0, yes: false, why: `${facts}. It already spent ${usd(h.spentToday)} today, so cut it at midnight.` };
    return { kind: 'cut', from: b, to, pct: (b - to) / b, yes: true, why: `${facts}.${to > Math.round(b * (1 - CUT)) ? ` Not under the ${usd(h.spentToday)} already spent today.` : ''}` };
  }
  return null;
}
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
/** The live budgets and what sits under them. */
async function budgetHolders(env, a, d, errors) {
  const today = d.centralDate(), y = d.addDays(today, -1), f7 = d.addDays(y, -6), f3 = d.addDays(y, -2);
  const A = a.meta_acts, n = A.length;
  const [camps, sets] = await Promise.all([
    q(env, errors, 'meta_campaigns', `SELECT campaign_id, name, objective, status, daily_budget FROM meta_campaigns WHERE act_id IN (${inl(n)})`, ...A),
    q(env, errors, 'meta_adsets', `SELECT adset_id, campaign_id, name, status, daily_budget FROM meta_adsets WHERE act_id IN (${inl(n)})`, ...A),
  ]);
  if (!camps || !sets) return null;
  const C = new Map(camps.map(c => [String(c.campaign_id), c]));
  const on = s => String(s || '').toUpperCase() === 'ACTIVE';
  const holders = [];
  for (const c of camps) if (on(c.status) && num(c.daily_budget) > 0 && !LEAD_OBJ.test(c.objective || '')) holders.push({ level: 'campaign', id: String(c.campaign_id), name: c.name, campaign: c.name, budget: +c.daily_budget, type: 'CBO' });
  for (const s of sets) {
    const c = C.get(String(s.campaign_id));
    if (!c || !on(c.status) || !on(s.status) || !(num(s.daily_budget) > 0) || LEAD_OBJ.test(c.objective || '')) continue;
    holders.push({ level: 'adset', id: String(s.adset_id), name: s.name, campaign: c.name, budget: +s.daily_budget, type: 'ABO' });
  }
  if (!holders.length) return [];
  /* spend and sales per campaign and ad set, 7 days, 3 days and today, through the ads table */
  const [spendRows, saleRows] = await Promise.all([q(env, errors, 'ad_daily', `SELECT a.campaign_id c, a.adset_id s, SUM(CASE WHEN d.date BETWEEN ?1 AND ?2 THEN d.spend ELSE 0 END) s7,
      SUM(CASE WHEN d.date BETWEEN ?3 AND ?2 THEN d.spend ELSE 0 END) s3, SUM(CASE WHEN d.date = ?4 THEN d.spend ELSE 0 END) st
      FROM ad_daily d JOIN ads a ON a.ad_id = d.ad_id AND a.act_id = d.act_id WHERE d.act_id IN (${inl(n, 5)}) AND d.date BETWEEN ?1 AND ?4 GROUP BY a.campaign_id, a.adset_id`, f7, y, f3, today, ...A),
    q(env, errors, 'tw_ad_attr', `SELECT a.campaign_id c, a.adset_id s, SUM(CASE WHEN t.date BETWEEN ?2 AND ?3 THEN t.orders ELSE 0 END) o7,
      SUM(CASE WHEN t.date BETWEEN ?4 AND ?3 THEN t.orders ELSE 0 END) o3
      FROM tw_ad_attr t JOIN ads a ON a.ad_id = t.ad_id WHERE t.act_id = ?1 AND t.model = 'lastPlatformClick' AND t.date BETWEEN ?2 AND ?3 AND a.act_id IN (${inl(n, 5)})
      GROUP BY a.campaign_id, a.adset_id`, a.act_id, f7, y, f3, ...A)]);
  if (!spendRows || !saleRows) return null;
  const add = (h, k, v) => { h[k] = (h[k] || 0) + (+v || 0); };
  for (const h of holders) {
    h.spend7 = 0; h.spend3 = 0; h.spentToday = 0; h.sales7 = 0; h.sales3 = 0;
    const hit = r => (h.level === 'campaign' ? String(r.c) === h.id : String(r.s) === h.id);
    for (const r of spendRows) if (hit(r)) { add(h, 'spend7', r.s7); add(h, 'spend3', r.s3); add(h, 'spentToday', r.st); }
    for (const r of saleRows) if (hit(r)) { add(h, 'sales7', r.o7); add(h, 'sales3', r.o3); }
    h.sales7 = Math.round(h.sales7 * 100) / 100; h.sales3 = Math.round(h.sales3 * 100) / 100;
    h.prospecting = PROSPECTING.test(h.name || '');
  }
  return holders;
}
/** The moves for one brand. -> [{ id, level, object, name, campaign, type, kind, from, to, pct, why, yes, spentToday }] */
function movesOf(holders, ctx) {
  const out = [];
  for (const h of holders || []) {
    if (!(h.spend7 > 0)) continue;
    const m = budgetMove(h, ctx);
    if (!m) continue;
    out.push({ id: `budget:${h.level}:${h.id}`, level: h.level, object: h.id, name: clip(h.name, 140), campaign: clip(h.campaign, 140), type: h.type,
      ...m, why: clip(m.why, 400), spentToday: Math.round((h.spentToday || 0) * 100) / 100, spend7: Math.round(h.spend7), sales7: h.sales7 });
  }
  const rank = { cut: 0, raise: 1, hold: 2 };
  return out.sort((p, z) => rank[p.kind] - rank[z.kind] || (z.spend7 || 0) - (p.spend7 || 0));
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
/** Standing brand rules from Cole. noCut: a cut becomes a hold with this reason. handsOff: every move becomes a hold
 *  (someone else runs the buying). Keyed by Locus brand id. */
export const BRAND_HOLDS = {
  brand_vetripaws: { noCut: 'Cole: VetriPaws spend stays where it is for now. Fix it with better ads and a better offer, not a cut.' },
  brand_ice_and_gold: { handsOff: 'Fela runs Ice & Gold buying herself. Read only here.' },
};
/** Applies a brand's standing rule to its moves. Pure. */
export function applyHold(moves, hold) {
  if (!hold) return moves;
  return moves.map(m => {
    if (hold.handsOff) return { ...m, kind: 'hold', to: m.from, pct: 0, yes: false, why: `${m.why} ${hold.handsOff}` };
    if (hold.noCut && m.kind === 'cut') return { ...m, kind: 'hold', to: m.from, pct: 0, yes: false, why: `${m.why} ${hold.noCut}` };
    return m;
  });
}
/** One brand's core: store MER over the last 7 days and its budget moves, kept 10 minutes. The chips make it for
 *  every brand at once, so the open brand's calls answer from memory. */
async function coreOf(env, d, a, fresh) {
  const today = d.centralDate(), y = d.addDays(today, -1), from = d.addDays(y, -6);
  return kept(env, d, `core:${today}:${a.act_id}`, fresh, async () => {
    const errors = [];
    const [st, holders] = await Promise.all([
      storeRead(env, d, a, from, y, errors).catch(e => { errors.push(`store: ${e.message}`); return null; }),
      budgetHolders(env, a, d, errors).catch(e => { errors.push(`budgets: ${e.message}`); return null; }),
    ]);
    const moves = applyHold(movesOf(holders, { goalCpa: num(a.target_cpa), storeMer: st && st.mer, floor: num(a.target_roas) }), BRAND_HOLDS[a.act_id]);
    return { st, moves, errors };
  }, CORE_MS);
}
const heroLite = (a, st) => ({ mer: st ? st.mer : null, floor: num(a.target_roas), scope: st ? st.scope : null, goal_cpa: num(a.target_cpa), goal_roas: num(a.target_roas) });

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
    return { act_id: a.act_id, name: a.name, slug: a.slug || null, mer: st ? st.mer : null, floor: num(a.target_roas), goal_cpa: num(a.target_cpa),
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
    hero: heroLite(a, core.st), moves: core.moves, hold: BRAND_HOLDS[a.act_id] || null, decisions, rules, errors: errors.map(noDash),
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
    const hero = { ...heroLite(a, st), store_sales: st ? st.sales : null, all_spend: st ? st.spend : null,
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
      const r = part === 'why' ? await buildWhy(env, d, act, { fresh }) : part === 'all' ? await buildBrand(env, d, act, { slot, fresh }) : await buildCalls(env, d, act, { slot, fresh });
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
