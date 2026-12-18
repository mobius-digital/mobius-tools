/* COLE'S MORNING REPORT (2026-12-08). The page Cole reads at 5am and 4pm: every Mobius client brand in three columns
 * (yesterday or today so far, the week, the month), the 14 days behind them, the best ads, what launches today, what
 * clients are waiting on, the flags with a likely why and a plain ask, and Lucky Golf's own section. Owner only.
 *
 * Routes (owner only, 403 for anyone else):
 *   GET  /api/morning-report?at=am|pm        the whole page (at: before noon Central = am, else pm). ?fresh=1 skips the
 *                                            5 minute copy.
 *   POST /api/morning-report/mine     {flag_id, title, notes}            a Google Task on Cole's "The List"
 *   POST /api/morning-report/handoff  {flag_id, person, due, ask, message}
 *        Mobius flag: a Locus task (p_action) for the person, a Slack DM with the message, and "check: <person>, <title>"
 *        due that day on Cole's The List. Lucky flag: a Google Task AS the person (their luckygolf.com account, domain
 *        wide delegation) in their default list; no luckygolf.com account = stored only, Cole copies the message.
 *   POST /api/morning-report/done     {flag_id}    a handoff marked done
 *   POST /api/morning-report/undo     {flag_id}    the state removed (the Google task we made deleted, best effort)
 *   POST /api/morning-report/client-line {writes: [mw_...], client_why}  the line the client reads about a change made
 *        with one tap Yes on the brand sheet, changed after (its Change Log rows, by the "Write <id>." note)
 *   GET  /api/morning-report/google-check          tasks scope tokens for Cole and every Lucky person, their lists
 *
 * WHERE EVERY NUMBER COMES FROM (nothing new is measured here):
 *   Store sales, orders, new customers  tw_daily (Triple Whale) with the Shopify switch and the ONLINE STORE split
 *                       (profit storesource.js readShop + storeSwitchMany, the same reads storeDaily makes, here for every
 *                       brand at once). A day the split does not cover is the whole store; the column says scope 'all'.
 *                       Today so far (4pm) = Shopify's own row for today when it carries the online split, else Triple
 *                       Whale's live whole-store row.
 *   Spend               worker.js spendFor per day (Triple Whale's blended spend, Meta's own figure put back when TW's
 *                       Meta row drops out): the same spend the Daily Brief and Cole's morning DM use.
 *   MER                 every channel (whole store + Amazon outside Shopify) / all ad spend (Cole 2026-12-15).
 *   CPC, CPM, CTR       daily_insights (Meta's own numbers): spend / link clicks, spend / impressions x 1000, link clicks /
 *                       impressions.
 *   Sessions, CVR       Triple Whale pixel: blendedAds / pixelCostPerSession per day (the same derivation as profit hub.js
 *                       storeRoll); CVR = orders / sessions.
 *   Budget %            today's Meta spend (daily_insights) over the summed active daily budgets (liveDailyBudget).
 *   Top ads             tw_ad_attr, model lastPlatformClick, yesterday, winners only; spend from ad_daily (Meta); names from
 *                       ads; covers from the ad_creative cache only (no Meta call).
 *   Break-even          a break_even on the brand (none today), else profit season.js STAND_BRANDS be_new, else none.
 *   Flags               see FLAG SOURCES below. Asks open = slack_msg (the Slack index), client channels, last 7 days.
 * A number that cannot be read is null, never 0. One brand's failed read leaves that brand's fields null; a failed
 * batch read is named in `errors`. No em or en dashes in any string. */
import { eligible, goalMer, V6_HOME } from './colemorning.js';
import { STAND_BRANDS } from '../../../profit/worker/src/season.js';
import { readShop, storeSwitchMany, webCovered } from '../../../profit/worker/src/storesource.js';
import { dmPerson } from './morning.js';
import { addAction, ROSTER } from './actions.js';

export const TASKS_SCOPE = 'https://www.googleapis.com/auth/tasks';
export const THE_LIST = 'The List';
const TASKS_API = 'https://tasks.googleapis.com/tasks/v1/';
const CACHE_MS = 5 * 60e3, GOOGLE_READ_MS = 10 * 60e3, PROBE_MS = 6 * 3600e3;
const LUCKY_ID = 'brand_lucky_golf';
const LUCKY_APP = 'https://creators.luckygolf.com';
const TW_IDS = ['netSales', 'totalSales', 'totalNetTaxes', 'totalAmazonSales', 'totalOrders', 'newCustomersOrders', 'blendedAds', 'fb_ads_spend', 'ga_adCost', 'pixelCostPerSession'];
const STORE_IDS = ['netSales', 'totalSales', 'totalNetTaxes', 'totalOrders', 'newCustomersOrders'];

/* ---------- small helpers ---------- */
const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
export const noDash = s => String(s ?? '').replace(/\s*[\u2014\u2013]\s*/g, ', ');
const clip = (s, n) => noDash(String(s ?? '').replace(/\s+/g, ' ').trim()).slice(0, n);
const safe = (s, fb) => { if (s == null || s === '') return fb; if (typeof s !== 'string') return s; try { const v = JSON.parse(s); return v == null ? fb : v; } catch { return fb; } };
const ymdOk = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && Number.isFinite(Date.parse(s + 'T12:00:00Z'));
const usd = v => `$${Math.round(v).toLocaleString('en-US')}`;
const usd2 = v => `$${(Math.round(v * 100) / 100).toFixed(2)}`;
const xx = v => `${(Math.round(v * 100) / 100).toFixed(2)}x`;
const pct1 = v => `${(Math.round(v * 1000) / 10).toFixed(1)}%`;
const dayLabel = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const shortDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthName = d => new Date(d.slice(0, 7) + '-15T12:00:00Z').toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const isLucky = a => a && (a.act_id === LUCKY_ID || /lucky golf/i.test(a.name || ''));
const inl = (n, s = 1) => Array.from({ length: n }, (_, i) => `?${i + s}`).join(',');
const slugOf = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export const brandLink = a => `${V6_HOME}#/brand/${a.slug || slugOf(a.name || a.act_id)}/home`;

/** "Dec 7 to 9", "Nov 30 to Dec 6", "Dec 7". */
export function rangeText(from, to) {
  if (from === to) return shortDay(from);
  return from.slice(0, 7) === to.slice(0, 7) ? `${shortDay(from)} to ${+to.slice(8)}` : `${shortDay(from)} to ${shortDay(to)}`;
}

/* ---------- the three columns ---------- */
/** The columns for a Central day and am/pm. Pure. */
export function windows(today, at, addDays) {
  const y = addDays(today, -1);
  const monday = new Date(today + 'T12:00:00Z').getUTCDay() === 1, first = today.slice(8) === '01';
  const kind = first ? 'first' : monday ? 'monday' : 'day';
  const end = at === 'pm' ? today : y;     // the last day the columns read
  const c1 = at === 'pm'
    ? { key: 'c1', title: 'Today so far', range: dayLabel(today), from: today, to: today, live: true }
    : { key: 'c1', title: 'Yesterday', range: dayLabel(y), from: y, to: y, live: false };
  let c2;
  if (monday) c2 = { key: 'c2', title: 'Last week', from: addDays(today, -7), to: y };
  else { const back = (new Date(end + 'T12:00:00Z').getUTCDay() + 6) % 7; c2 = { key: 'c2', title: 'This week', from: addDays(end, -back), to: end }; }
  const c3 = first ? { key: 'c3', title: 'Last month', from: `${y.slice(0, 7)}-01`, to: y }
    : { key: 'c3', title: monthName(end), from: `${end.slice(0, 7)}-01`, to: end };
  for (const c of [c2, c3]) { c.range = rangeText(c.from, c.to); c.live = c.to === today; }
  return { today, y, at, kind, end, cols: [c1, c2, c3] };
}

/* ---------- likely why ---------- */
/** One line from the checks, first yes wins (market, spend, ads, site, email), plus the short normal facts. Pure.
 *  Each check: null (not run) or { yes, line }. */
export function likelyWhy(c) {
  const order = ['market', 'spend', 'ads', 'site', 'email'];
  const win = order.find(k => c && c[k] && c[k].yes);
  if (!win) return null;
  const extra = [];
  if (win !== 'ads' && c.ads && c.ads.yes === false) extra.push('Ads normal.');
  if (win !== 'email' && c.email && c.email.yes) extra.push(c.email.line);
  return noDash([c[win].line, ...extra].join(' '));
}

/** The checks for one brand from its day rows. s = { day(date) -> {sales, spend, orders, sessions} }, meta = { date:
 *  {spend, impressions, link_clicks} }, mail = { lastSend, saleEnded: {name, ends} }, market = {under, of}. Pure. */
export function whyChecks({ y, today, addDays, day, meta, mail, market }) {
  const out = { market: null, spend: null, ads: null, site: null, email: null };
  if (market && market.of >= 3) out.market = { yes: market.under > market.of / 2, line: `Likely the whole market: ${market.under} of ${market.of} brands under their 30-day MER yesterday.` };
  /* spend: last 3 days against the 3 before, every day read */
  const sumOf = (from, n, k) => { let t = 0; for (let i = 0; i < n; i++) { const v = day(addDays(from, i))?.[k]; if (v == null) return null; t += v; } return t; };
  const last3 = sumOf(addDays(y, -2), 3, 'spend'), prev3 = sumOf(addDays(y, -5), 3, 'spend');
  if (last3 != null && prev3 != null && prev3 > 0) {
    const ch = last3 / prev3 - 1;
    out.spend = { yes: Math.abs(ch) >= 0.3, line: `Likely the spend ${ch > 0 ? 'jump' : 'drop'}: ${usd(last3 / 3)} a day vs ${usd(prev3 / 3)}.` };
  }
  /* ads: Meta's CPC, CPM, CTR yesterday (then the last 3 days) against the 30 days before them */
  if (meta) {
    const roll = (from, to) => { let s = 0, i = 0, l = 0, n = 0; for (let d = from; d <= to; d = addDays(d, 1)) { const r = meta[d]; if (!r) continue; s += r.spend; i += r.impressions; l += r.link_clicks; n++; } return n ? { s, i, l } : null; };
    const base = roll(addDays(y, -32), addDays(y, -3));
    const rate = r => r && r.i >= 1000 ? { cpc: r.l > 0 ? r.s / r.l : null, cpm: r.s / r.i * 1000, ctr: r.l / r.i } : null;
    const B = rate(base);
    if (B) {
      let hit = null;
      for (const W of [rate(roll(y, y)), rate(roll(addDays(y, -2), y))]) {
        if (!W || hit) continue;
        if (W.cpc != null && B.cpc != null && W.cpc >= B.cpc * 1.2) hit = `Likely the ads: CPC ${usd2(W.cpc)} vs ${usd2(B.cpc)} (30-day).`;
        else if (W.cpm >= B.cpm * 1.2) hit = `Likely the ads: CPM ${usd2(W.cpm)} vs ${usd2(B.cpm)} (30-day).`;
        else if (B.ctr > 0 && W.ctr <= B.ctr * 0.8) hit = `Likely the ads: CTR ${pct1(W.ctr)} vs ${pct1(B.ctr)} (30-day).`;
      }
      if (rate(roll(y, y)) || rate(roll(addDays(y, -2), y))) out.ads = { yes: !!hit, line: hit || 'Ads normal.' };
    }
  }
  /* site: sessions near normal, conversion down */
  const Y = day(y);
  if (Y && Y.sessions > 0 && Y.orders != null) {
    let s = 0, o = 0, n = 0;
    for (let i = 1; i <= 30; i++) { const r = day(addDays(y, -i)); if (r && r.sessions > 0 && r.orders != null) { s += r.sessions; o += r.orders; n++; } }
    if (n >= 7 && s > 0) {
      const avgS = s / n, baseCvr = o / s, cvr = Y.orders / Y.sessions;
      out.site = { yes: Math.abs(Y.sessions / avgS - 1) <= 0.2 && baseCvr > 0 && cvr <= baseCvr * 0.8, line: `Likely the site: conversion ${pct1(cvr)} vs ${pct1(baseCvr)} (30-day).` };
    }
  }
  /* email or offer: no campaign in 7+ days, or a sale ended in the last 3 days */
  if (mail) {
    const gap = mail.lastSend ? daysBetween(mail.lastSend, today) : null;
    if (gap != null && gap >= 7) out.email = { yes: true, line: `No email in ${gap} days.` };
    else if (mail.saleEnded) out.email = { yes: true, line: `A sale ended ${shortDay(mail.saleEnded.ends)} (${clip(mail.saleEnded.name, 60)}).` };
    else if (gap != null) out.email = { yes: false, line: `Email ${gap === 0 ? 'today' : `${gap} day${gap === 1 ? '' : 's'} ago`}.` };
  }
  return out;
}

/* ---------- flags ---------- */
export const ASKS = {
  over_budget: 'Find which campaign is over and bring spend back to budget, or tell me why it should stay.',
  under_break_even: 'Find why (start with the likely why line) and tell me the fix.',
  client_unanswered: 'Reply to the client today.',
  no_web_sales: 'Check checkout and tracking.',
  spend_stopped: 'Find why spend stopped and get it running, or tell me why it should stay off.',
  ad_rejected: 'Fix or replace the rejected ad.',
  tracking_gap: 'Find where tracking dropped and fix it.',
  launch_late: 'Get the launch live today or tell me the new date.',
};
export const flagId = (type, key, today) => `${type}:${key}:${today}`;
/* The alarm a flag reads (alarms.js types, raised as p_notice rows by urgent.js). */
export const ALARM_FLAG = { campaign_stalled: 'spend_stopped', account_blocked: 'spend_stopped', ad_rejected: 'ad_rejected', over_budget: 'over_budget', tracking_lost: 'tracking_gap' };
const WHY_TYPES = new Set(['under_break_even', 'no_web_sales']);
const TRIVIAL = /^(thanks?( you)?( so much)?|thx|ty|ok(ay)?|k|sounds good|great|perfect|awesome|got it|love (it|this)|yes|yep|no|cool|will do|nice|amazing|thank u)[!. ]*$/i;

/** The open client asks of one channel's messages, oldest first. msgs sorted by ts; team = Set of team user ids. */
export function openAsks(msgs, team, nowMs) {
  const pend = new Map();   // thread key -> first unanswered client message
  for (const m of msgs) {
    if (m.bot || !m.user) continue;
    const key = m.thread_ts && m.thread_ts !== m.ts ? m.thread_ts : m.ts;
    const top = key === m.ts;
    if (team.has(m.user)) {
      pend.delete(key);
      /* a top-level team post answers every top-level ask before it */
      if (top) for (const [k, p] of [...pend]) if (p.top && +p.ts < +m.ts) pend.delete(k);
      continue;
    }
    const t = String(m.text || '').trim();
    if (t.length < 4 || TRIVIAL.test(t) || /has joined the channel/.test(t)) continue;
    if (!pend.has(key)) pend.set(key, { ...m, top });
  }
  return [...pend.values()].sort((a, b) => +a.ts - +b.ts).map(m => ({ text: clip(m.text, 200), who: m.name || null, channel: m.chan ? `#${m.chan}` : null,
    hours: Math.max(0, Math.floor((nowMs - +m.ts * 1000) / 36e5)), ...(m.channel && m.ts ? { channel_id: m.channel, ts: String(m.ts), ...(m.thread_ts && m.thread_ts !== m.ts ? { thread_ts: String(m.thread_ts) } : {}) } : {}) }));
}

/* ---------- reads (every brand at once) ---------- */
async function q(env, errors, label, sql, ...b) {
  try { return (await env.DB.prepare(sql).bind(...b).all()).results || []; }
  catch (e) { errors.push(`${label}: ${e.message}`); return null; }
}
async function chunked(env, errors, label, sql, ids, pre = []) {
  const out = [];
  for (let i = 0; i < ids.length; i += 80) {
    const part = ids.slice(i, i + 80);
    const r = await q(env, errors, label, sql.replace('{IN}', inl(part.length, pre.length + 1)), ...pre, ...part);
    if (r == null) return null;
    out.push(...r);
  }
  return out;
}

/** Every number behind the page, read once. Returns the pieces each brand's row is built from. */
async function readAll(env, d, accts, W) {
  const errors = [];
  const acts = accts.map(a => a.act_id);
  const { today, y } = W;
  const from = [W.cols[2].from, d.addDays(y, -35)].sort()[0];
  const to = W.at === 'pm' ? today : y;
  const R = { errors, from, to, piv: {}, dec: {}, shopToday: {}, meta: {}, attr: {}, alarms: [], asks: {}, cards: {}, mail: {}, drops: {}, budgets: {} };
  if (!acts.length) return R;
  /* Triple Whale's days (store, spend, pixel), every brand in one query */
  const tw = await q(env, errors, 'tw_daily', `SELECT act_id, date, metric, value FROM tw_daily WHERE act_id IN (${inl(acts.length, 3)}) AND date BETWEEN ?1 AND ?2 AND metric IN (${inl(TW_IDS.length, acts.length + 3)})`, from, to, ...acts, ...TW_IDS);
  for (const a of acts) R.piv[a] = {};
  for (const r of tw || []) ((R.piv[r.act_id] ??= {})[r.metric] ??= {})[r.date] = num(r.value);
  /* The Shopify switch and the online store split (storesource.js), every brand at once */
  try {
    const shop = await (d.readShop || readShop)(env, accts, from, to, { web: true });
    const minShown = [W.cols[1].from, W.cols[2].from, d.addDays(y, -13)].sort()[0];
    /* MER IS THE TOTAL (Cole, 2026-12-15): the whole store, no online store split; Amazon outside Shopify is added in brandSeries */
    void minShown;
    R.dec = await (d.storeSwitchMany || storeSwitchMany)(env, accts, R.piv, from, y, { shop, ...(d.now ? { now: +d.now() } : {}) });
    /* the online store split stays beside the total, so the page can say what the total counts and show the other (2026-12-18) */
    R.shop = shop;
    if (W.at === 'pm') for (const a of acts) { const r = ((shop.rows || {})[a] || []).find(x => x.day === today); if (r) R.shopToday[a] = r; }
  } catch (e) { errors.push(`store switch: ${e.message}`); }
  /* Meta's own days per brand (spend for spendFor, delivery for CPC, CPM, CTR) */
  const mrows = await q(env, errors, 'daily_insights', `SELECT c.brand_id AS b, d.date AS date, SUM(d.spend) AS spend, SUM(d.impressions) AS impressions, SUM(d.link_clicks) AS link_clicks, SUM(d.clicks) AS clicks
      FROM daily_insights d JOIN connections c ON c.kind = 'meta' AND c.external_id = d.act_id WHERE d.date BETWEEN ?1 AND ?2 AND c.brand_id IN (${inl(acts.length, 3)}) GROUP BY c.brand_id, d.date`, from, to, ...acts);
  for (const r of mrows || []) (R.meta[r.b] ??= {})[r.date] = { spend: +r.spend || 0, impressions: +r.impressions || 0, link_clicks: +(r.link_clicks || r.clicks) || 0 };
  /* Triple Whale per ad, yesterday, last platform click */
  const attr = await q(env, errors, 'tw_ad_attr', `SELECT act_id, ad_id, revenue, orders, platform FROM tw_ad_attr WHERE act_id IN (${inl(acts.length, 2)}) AND date = ?1 AND model = 'lastPlatformClick'`, y, ...acts);
  if (attr) for (const a of acts) R.attr[a] = [];
  for (const r of attr || []) (R.attr[r.act_id] ??= []).push(r);
  /* the ads behind the winners: spend, names, covers */
  const win = [];
  for (const a of acts) win.push(...(R.attr[a] || []).filter(r => +r.orders > 0).sort((p, z) => +z.orders - +p.orders).slice(0, 12).map(r => String(r.ad_id)));
  R.adSpend = {}; R.adName = {}; R.adCover = {};
  if (win.length) {
    for (const r of (await chunked(env, errors, 'ad_daily', `SELECT ad_id, SUM(spend) AS spend FROM ad_daily WHERE date = ?1 AND ad_id IN ({IN}) GROUP BY ad_id`, win, [y])) || []) R.adSpend[r.ad_id] = +r.spend || 0;
    for (const r of (await chunked(env, errors, 'ads', `SELECT ad_id, name FROM ads WHERE ad_id IN ({IN})`, win)) || []) R.adName[r.ad_id] = r.name;
    /* the ad set and campaign behind each winner, so the ad opens with its set (2026-12-08); quiet when the columns are missing */
    R.adSet = {};
    for (const r of (await chunked(env, [], 'ads sets', `SELECT ad_id, adset_id, campaign_id FROM ads WHERE ad_id IN ({IN})`, win)) || []) R.adSet[r.ad_id] = { adset_id: r.adset_id || null, campaign_id: r.campaign_id || null };
    for (const r of (await chunked(env, [], 'ad_creative', `SELECT ad_id, json FROM ad_creative WHERE ad_id IN ({IN})`, win)) || []) R.adCover[r.ad_id] = safe(r.json, null);
  }
  /* open alarms (urgent.js rows, one per person: grouped by thing) */
  R.alarms = await q(env, errors, 'p_notice', `SELECT thing_key, ntype, brand_id, MAX(title) AS title, MAX(body) AS body, MIN(created_at) AS since FROM p_notice
      WHERE kind = 'alert' AND ntype IN ('campaign_stalled', 'account_blocked', 'ad_rejected', 'over_budget', 'tracking_lost')
        AND (state = 'open' OR (state = 'done' AND answer = 'hidden')) GROUP BY thing_key, ntype, brand_id`) || [];
  /* client asks: the Slack index, client channels, 7 days; the team = anyone who wrote in an internal channel in 90 days */
  const since7 = d.addDays(today, -7);
  const team = await q(env, errors, 'slack_msg team', `SELECT DISTINCT user FROM slack_msg WHERE side = 'internal' AND bot = 0 AND user IS NOT NULL AND day >= ?1`, d.addDays(today, -90));
  const cmsg = await q(env, errors, 'slack_msg client', `SELECT m.channel, m.ts, m.thread_ts, m.user, m.name, m.bot, m.text, m.brand, ch.name AS chan FROM slack_msg m LEFT JOIN slack_chan ch ON ch.channel = m.channel
      WHERE m.side = 'client' AND m.day >= ?1 AND m.brand IN (${inl(acts.length, 2)}) ORDER BY CAST(m.ts AS REAL) LIMIT 4000`, since7, ...acts);
  if (team && cmsg) {
    const T = new Set(team.map(r => r.user));
    const byBrand = {};
    for (const m of cmsg) ((byBrand[m.brand] ??= {})[m.channel] ??= []).push(m);
    const nowMs = d.now ? +d.now() : Date.now();
    /* each ask opens its Slack message (2026-12-08, Cole: the rows could not be clicked) */
    let dom = 'mobiusdigitalhq';
    try { dom = (d.getSetting && await d.getSetting(env, 'slackDomain')) || dom; } catch {}
    const link = x => (x.channel_id && x.ts ? { ...x, link: `https://${dom}.slack.com/archives/${x.channel_id}/p${x.ts.replace('.', '')}${x.thread_ts ? `?thread_ts=${x.thread_ts}&cid=${x.channel_id}` : ''}` } : x);
    for (const a of acts) R.asks[a] = Object.values(byBrand[a] || {}).flatMap(list => openAsks(list, T, nowMs)).sort((p, z) => z.hours - p.hours).map(link);
  } else R.asks = null;
  /* production cards: launching today and late (30 days back) */
  const cards = await q(env, errors, 'p_br_batch', `SELECT id, act_id, num, title, board_stage, stage, COALESCE(NULLIF(launch_on, ''), due_on) AS day FROM p_br_batch
      WHERE act_id IN (${inl(acts.length, 3)}) AND COALESCE(NULLIF(launch_on, ''), due_on) BETWEEN ?1 AND ?2
        AND COALESCE(board_stage, '') NOT IN ('off', 'done') AND COALESCE(stage, '') != 'done'`, d.addDays(today, -30), today, ...acts);
  if (cards) {
    for (const a of acts) R.cards[a] = [];
    const ids = cards.map(c => c.id);
    const n = {};
    if (ids.length) for (const r of (await chunked(env, [], 'p_work_file', `SELECT batch_id, COUNT(DISTINCT COALESCE(ad, id)) AS n FROM p_work_file WHERE kind = 'version' AND deleted_at IS NULL AND batch_id IN ({IN}) GROUP BY batch_id`, ids)) || []) n[r.batch_id] = +r.n || 0;
    for (const c of cards) (R.cards[c.act_id] ??= []).push({ ...c, ads: c.id in n ? n[c.id] : null });
  } else R.cards = null;
  /* email: the Klaviyo campaigns copy the Email page keeps (no Klaviyo call); sales that ended (the calendar's drops) */
  const kl = await q(env, errors, 'klaviyo copies', `SELECT key, value FROM settings WHERE key IN (${inl(acts.length)})`, ...acts.map(a => `klv:${a}:campaigns:2`));
  for (const r of kl || []) {
    const v = safe(r.value, null), list = (v && v.data && v.data.campaigns) || null;
    if (!list) continue;
    const sent = list.filter(c => !c.channel || c.channel === 'email').map(c => String(c.send_time || c.sent || '').slice(0, 10)).filter(ymdOk).sort();
    R.mail[r.key.split(':')[1]] = { lastSend: sent.pop() || null };
  }
  const drops = await q(env, [], 'p_drop', `SELECT act, name, ends, closed_at FROM p_drop WHERE act IN (${inl(acts.length, 2)}) AND (substr(ends, 1, 10) >= ?1 OR substr(closed_at, 1, 10) >= ?1)`, d.addDays(today, -3), ...acts);
  for (const r of drops || []) {
    const e = [String(r.closed_at || '').slice(0, 10), String(r.ends || '').slice(0, 10)].filter(x => ymdOk(x) && x < today && x >= d.addDays(today, -3)).sort().pop();
    if (e) R.drops[r.act] = { name: r.name, ends: e };
  }
  /* today's budgets (4pm column) */
  if (W.at === 'pm' && d.liveDailyBudget) for (const a of accts) R.budgets[a.act_id] = await d.liveDailyBudget(env, a).catch(() => null);
  return R;
}

/* ---------- one brand ---------- */
export function brandSeries(a, R, W, d) {
  const piv = R.piv[a.act_id] || {}, dec = R.dec[a.act_id] || {}, meta = R.meta[a.act_id] || {};
  const webFrom = dec.scope === 'web' && dec.web ? dec.web.from : null, webTo = webFrom ? dec.web.to : null;
  const g = (m, dt) => (piv[m] ? num(piv[m][dt]) : null);
  const shopRows = ((R.shop && R.shop.rows) || {})[a.act_id] || [], shopTz = ((R.shop && R.shop.tz) || {})[a.act_id] || a.tz || 'UTC';
  const shopBy = Object.fromEntries(shopRows.map(r => [r.day, r]));
  const memo = {};
  const day = dt => {
    if (dt in memo) return memo[dt];
    let sales = null, orders = g('totalOrders', dt), newc = g('newCustomersOrders', dt), web = !!(webFrom && dt >= webFrom && dt <= webTo);
    const tot = g('netSales', dt) ?? g('totalSales', dt);
    if (tot != null) sales = tot - (g('totalNetTaxes', dt) ?? 0);
    if (dt === W.today) {
      const s = R.shopToday[a.act_id];
      if (s && s.total_sales != null) {
        sales = (+s.total_sales) - (+s.taxes || 0);
        orders = num(s.orders) ?? orders; newc = num(s.new_orders) ?? newc;
      }
    }
    /* Amazon outside Shopify (TW totalAmazonSales; Bonk's synced Amazon orders are already in the store). An online store
       only day never counts it: that number is the online store (Store MER, Cole 2026-12-07). */
    const amz = g('totalAmazonSales', dt) ?? 0;
    if (sales != null && !web) sales += amz;
    /* both ways, every day (2026-12-18): all = every channel (whole store + Amazon outside Shopify), online = the online
       store split, only for a day whose split is whole (webCovered) or today */
    const whole = web ? ((dec.all_sales || {})[dt]) : sales;
    const all = whole == null ? null : web ? whole + amz : whole;
    const wr = shopBy[dt];
    const online = wr && wr.web_total_sales != null && (dt === W.today || webCovered(shopRows, dt, dt, { tz: shopTz }))
      ? (+wr.web_total_sales) - (+wr.web_taxes || 0) : null;
    let spend = null;
    try { spend = d.spendFor(piv, dt, meta[dt] ? meta[dt].spend : null).spend; } catch {}
    spend = num(spend);
    const bl = g('blendedAds', dt), cps = g('pixelCostPerSession', dt);
    const sessions = bl > 0 && cps > 0 ? bl / cps : null;
    return (memo[dt] = { sales, spend, orders, newc, sessions, web, all, online });
  };
  return { day, meta };
}
/** One column of numbers. Every closed day must be read, or the number is null. */
export function colOf(S, c, d, extra = {}) {
  const sum = k => { let t = 0; for (let dt = c.from; dt <= c.to; dt = d.addDays(dt, 1)) { const v = S.day(dt)[k]; if (v == null) return null; t += v; } return t; };
  const sales = sum('sales'), spend = sum('spend'), orders = sum('orders'), newc = sum('newc'), sessions = sum('sessions');
  const allS = sum('all'), onS = sum('online'), per = v => (v != null && spend > 0 ? v / spend : null);
  let ms = 0, lc = 0, any = false;
  for (let dt = c.from; dt <= c.to; dt = d.addDays(dt, 1)) { const r = S.meta[dt]; if (r) { ms += r.spend; lc += r.link_clicks; any = true; } }
  let web = true; for (let dt = c.from; dt <= c.to; dt = d.addDays(dt, 1)) if (!S.day(dt).web) web = false;
  return {
    sales, spend, mer: sales != null && spend > 0 ? sales / spend : null, orders, new_customers: newc,
    cac: spend != null && newc > 0 ? spend / newc : null, aov: sales != null && orders > 0 ? sales / orders : null,
    cpc: any && lc > 0 ? ms / lc : null, cvr: orders != null && sessions > 0 ? orders / sessions : null, sessions: sessions == null ? null : Math.round(sessions),
    budget_pct: null, scope: web ? 'web' : 'all', mer_all: per(allS), mer_online: per(onS), ...extra,
  };
}
function topAds(a, R) {
  const rows = (R.attr[a.act_id] || []).filter(r => +r.orders > 0 && !/organic/i.test(String(r.ad_id)));
  return rows.map(r => {
    const id = String(r.ad_id), spend = id in R.adSpend ? R.adSpend[id] : null, cover = R.adCover[id] || null;
    const thumb = cover && /^https:\/\//.test(cover.thumb || '') ? cover.thumb : null;
    return { ad_id: id, name: clip(R.adName[id] || id, 120), thumb, video: !!(cover && cover.media_type === 'video'), spend,
      sales: +r.orders, revenue: num(r.revenue), cps: spend != null ? spend / +r.orders : null, platform: r.platform || null, ...((R.adSet || {})[id] || {}) };
  }).sort((p, z) => z.sales - p.sales || (p.cps ?? Infinity) - (z.cps ?? Infinity)).slice(0, 3);
}
export const breakEvenOf = a => num(a.break_even) ?? num(a.goals && a.goals.break_even) ?? num(STAND_BRANDS[a.act_id] && STAND_BRANDS[a.act_id].be_new) ?? null;

/** The whole report, read now. d = deps (see morningReportDeps in worker.js). */
export async function buildMorningReport(env, d, { today = d.centralDate(), at } = {}) {
  at = at === 'am' || at === 'pm' ? at : (d.centralHour() < 12 ? 'am' : 'pm');
  const W = windows(today, at, d.addDays);
  const { y } = W;
  const all = eligible(await d.listAccounts(env, true));
  const luckyAcct = all.find(isLucky) || null;
  const brands = all.filter(a => !isLucky(a));
  const R = await readAll(env, d, all, W);
  const series = {};
  for (const a of all) { try { series[a.act_id] = brandSeries(a, R, W, d); } catch (e) { R.errors.push(`${a.name}: ${e.message}`); } }
  /* the market check: Mobius brands under their own 30-day MER yesterday */
  let under = 0, of = 0;
  for (const a of brands) {
    const S = series[a.act_id]; if (!S) continue;
    const Y = S.day(y);
    if (Y.sales == null || !(Y.spend > 0)) continue;
    let s = 0, p = 0, n = 0;
    for (let i = 1; i <= 30; i++) { const r = S.day(d.addDays(y, -i)); if (r.sales != null && r.spend != null) { s += r.sales; p += r.spend; n++; } }
    if (n < 14 || !(p > 0)) continue;
    of++; if (Y.sales / Y.spend < s / p) under++;
  }
  const days14 = S => { const out = []; for (let i = 13; i >= 0; i--) { const dt = d.addDays(y, -i), r = S.day(dt); out.push({ date: dt, sales: r.sales, spend: r.spend, mer: r.sales != null && r.spend > 0 ? r.sales / r.spend : null }); } return out; };
  const flags = [];
  const rows = [];
  const why = {};
  const whyOf = a => {
    if (a.act_id in why) return why[a.act_id];
    const S = series[a.act_id];
    let line = null;
    try { line = S ? likelyWhy(whyChecks({ y, today, addDays: d.addDays, day: S.day, meta: R.meta[a.act_id] || null, mail: (R.mail[a.act_id] || R.drops[a.act_id]) ? { lastSend: (R.mail[a.act_id] || {}).lastSend || null, saleEnded: R.drops[a.act_id] || null } : null, market: { under, of } })) : null; } catch {}
    return (why[a.act_id] = line);
  };
  const addFlag = (a, type, key, title, facts, link) => {
    const company = isLucky(a) ? 'lucky' : 'mobius';
    flags.push({ id: flagId(type, key, today), company, act_id: a.act_id, brand: a.name, type, title: clip(title, 160), facts: clip(facts, 400),
      why: WHY_TYPES.has(type) ? whyOf(a) : null, ask: ASKS[type] || null, link: link || brandLink(a), state: null });
  };
  for (const a of all) {
    const S = series[a.act_id];
    const be = breakEvenOf(a);
    try {
      /* under break-even: store MER under break-even 3+ days in a row, up to yesterday */
      if (S && be) {
        const run = [];
        for (let i = 0; i < 30; i++) { const r = S.day(d.addDays(y, -i)); const m = r.sales != null && r.spend > 0 ? r.sales / r.spend : null; if (m == null || m >= be) break; run.push(m); }
        if (run.length >= 3) addFlag(a, 'under_break_even', a.act_id, `Under break-even ${run.length} days in a row`, `Store MER ${run.slice(0, 3).reverse().map(xx).join(', ')}, break-even ${xx(be)}`);
      }
      /* no online sales yesterday with spend */
      if (S) { const Y = S.day(y); if (Y.sales === 0 && Y.spend > 0) addFlag(a, 'no_web_sales', a.act_id, `No ${Y.web ? 'online ' : ''}sales yesterday`, `$0 ${Y.web ? 'online store' : 'store'} sales on ${usd(Y.spend)} ad spend yesterday.`); }
    } catch (e) { R.errors.push(`${a.name} flags: ${e.message}`); }
  }
  /* the open alarms, one flag per type per brand */
  const seenAlarm = new Set();
  for (const r of (R.alarms || []).slice().sort((p, z) => String(z.since).localeCompare(String(p.since)))) {
    const type = ALARM_FLAG[r.ntype], a = all.find(x => x.act_id === r.brand_id);
    if (!type || !a || seenAlarm.has(`${type}:${a.act_id}`)) continue;
    seenAlarm.add(`${type}:${a.act_id}`);
    addFlag(a, type, a.act_id, r.title || type, r.body || '');
  }
  /* client asks over 24 hours, late launches */
  for (const a of all) {
    const asks = R.asks ? (R.asks[a.act_id] || []) : [];
    const old = asks.filter(x => x.hours >= 24);
    if (old.length) addFlag(a, 'client_unanswered', a.act_id, `Client waiting ${old[0].hours} hours`,
      `"${clip(old[0].text, 140)}"${old[0].who ? ` from ${old[0].who}` : ''}${old[0].channel ? ` in ${old[0].channel}` : ''}.${old.length > 1 ? ` ${old.length - 1} more waiting over a day.` : ''}`);
    const late = R.cards ? (R.cards[a.act_id] || []).filter(c => c.day < today && !['live', 'scheduled'].includes(c.board_stage) && c.stage !== 'live') : [];
    if (late.length) addFlag(a, 'launch_late', a.act_id, `${late.length} launch${late.length === 1 ? '' : 'es'} late`,
      late.slice(0, 2).map(c => `${c.num ? `#${c.num} ` : ''}${clip(c.title, 160)} (due ${shortDay(c.day)})`).join('; ') + (late.length > 2 ? `; and ${late.length - 2} more` : '') + '.');
  }
  /* every brand gets a card, Lucky Golf included (Cole 2026-12-15: "this should just be the same as other brands") */
  for (const a of all) {
    const S = series[a.act_id];
    let cols = null, d14 = null;
    if (S) {
      try {
        cols = W.cols.map(c => colOf(S, c, d));
        if (at === 'pm') {
          const m = (R.meta[a.act_id] || {})[today], b = R.budgets[a.act_id];
          cols[0].budget_pct = m && b > 0 ? m.spend / b : null;
        }
        d14 = days14(S);
      } catch (e) { R.errors.push(`${a.name}: ${e.message}`); cols = null; d14 = null; }
    }
    const empty = { sales: null, spend: null, mer: null, orders: null, new_customers: null, cac: null, aov: null, cpc: null, cvr: null, sessions: null, budget_pct: null, scope: 'all' };
    cols = cols || W.cols.map(() => ({ ...empty }));
    rows.push({
      act_id: a.act_id, name: a.name, goal_mer: goalMer(null, a, today.slice(0, 7)), break_even: breakEvenOf(a),
      scope: cols.every(c => c.sales == null || c.scope === 'web') && cols.some(c => c.sales != null) ? 'web' : 'all',
      cols, days14: d14 || [], top_ads: R.attr[a.act_id] ? topAds(a, R) : null,
      launches_today: R.cards ? (R.cards[a.act_id] || []).filter(c => c.day === today).map(c => ({ id: c.id, title: clip(`${c.num ? `#${c.num} ` : ''}${c.title || ''}`, 120), ads: c.ads, state: c.board_stage || c.stage || null })) : null,
      asks_open: R.asks ? (R.asks[a.act_id] || []).slice(0, 5) : null,
      link: brandLink(a),
    });
  }
  /* Lucky Golf's own section */
  const lucky = { name: luckyAcct ? luckyAcct.name : null, act_id: luckyAcct ? luckyAcct.act_id : null, website: null, ads: null, creators: null, not_connected: NOT_CONNECTED };
  if (luckyAcct && series[luckyAcct.act_id]) {
    try {
      const S = series[luckyAcct.act_id];
      lucky.website = { cols: W.cols.map(c => { const x = colOf(S, c, d); return { sales: x.sales, orders: x.orders, mer: x.mer, scope: x.scope }; }), goal_mer: goalMer(null, luckyAcct, today.slice(0, 7)), break_even: breakEvenOf(luckyAcct), days14: days14(S) };
      const at2 = R.attr[luckyAcct.act_id];
      lucky.ads = { date: y, spend: S.day(y).spend, sales: at2 && at2.length ? at2.reduce((t, r) => t + (+r.orders || 0), 0) : null,
        revenue: at2 && at2.length ? at2.reduce((t, r) => t + (+r.revenue || 0), 0) : null, top: at2 ? topAds(luckyAcct, R) : null };
    } catch (e) { R.errors.push(`Lucky: ${e.message}`); }
  }
  lucky.creators = await luckyCreators(env, d).catch(e => { R.errors.push(`Lucky creator app: ${e.message}`); return null; });
  /* the Google line first: its check decides which luckygolf.com accounts the people list may use */
  const google = await googleSummary(env, d, await peopleOf(env, d)).catch(e => ({ list: `error: ${noDash(e.message)}`, lucky: `error: ${noDash(e.message)}`, client_id: clientIdOf(env) }));
  const people = await peopleOf(env, d);
  return { asOf: new Date(d.now ? +d.now() : Date.now()).toISOString(), today, at, kind: W.kind, cols: W.cols, brands: rows, flags, lucky, people, google,
    errors: R.errors.map(noDash) };
}

export const NOT_CONNECTED = [
  { key: 'amazon', label: 'Amazon', needs: 'Seller Central access for Locus (SP-API) so orders, buy box and reviews can be read.' },
  { key: 'tiktok', label: 'TikTok Shop', needs: 'The TikTok Shop seller app connected to Locus.' },
  { key: 'whatnot', label: 'Whatnot', needs: 'A Whatnot sales export or API access for Locus.' },
  { key: 'factories', label: 'Factories', needs: 'The factory order list (Factory Desk) read into Locus.' },
  { key: 'customers', label: 'Customers', needs: 'Support inbox and reviews read into Locus.' },
  { key: 'social', label: 'Social', needs: 'The posting schedule read into Locus so a missed post shows.' },
  { key: 'cash', label: 'Cash', needs: 'The bank balance from the Lucky Ledger read into Locus.' },
];

/** The Lucky creator app's own numbers (the same feed as /api/lucky/summary and the review queue). */
async function luckyCreators(env, d) {
  if (!env.LUCKY_PROGRAM_KEY) return null;
  const get = async p => { const r = await d.fetch(LUCKY_APP + p, { headers: { Authorization: `Bearer ${env.LUCKY_PROGRAM_KEY}` } }); if (!r.ok) throw new Error(`the app answered ${r.status}`); return r.json(); };
  const [j, qq] = await Promise.all([get('/api/stats/program-summary'), get('/api/locus/review-queue').catch(() => null)]);
  const vids = qq && Array.isArray(qq.videos) ? qq.videos : null;
  const now = d.now ? +d.now() : Date.now();
  const oldest = vids && vids.length ? Math.max(...vids.map(v => Date.parse(v.created_at || v.submitted_at || '')).filter(Number.isFinite).map(t => Math.floor((now - t) / 864e5)), -1) : null;
  const w7 = j.last_7_days || {};
  return { videos_waiting: qq ? num(qq.count) ?? (vids ? vids.length : null) : null, oldest_days: oldest != null && oldest >= 0 ? oldest : null,
    payouts_owed: num(j.payouts && j.payouts.owed), payouts_listed: num(j.payouts && (j.payouts.listed ?? j.payouts.count)), posted_week: num(w7.videos_submitted) };
}

/* ---------- people ---------- */
export const DEFAULT_PEOPLE = [
  { name: 'William', company: 'mobius' }, { name: 'Ahsan', company: 'mobius' }, { name: 'Noma', company: 'mobius' }, { name: 'Ravo', company: 'mobius' },
  { name: 'Radhesh', company: 'mobius' }, { name: 'Arin', company: 'lucky' }, { name: 'Dan', company: 'lucky' }, { name: 'VA', company: 'both' },
];
const luckyGuess = name => `${String(name || '').trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9.]/g, '')}@luckygolf.com`;
/** The people a flag can go to: setting `morningPeople` (JSON list) or the defaults; Mobius emails from the roster; a
 *  luckygolf.com account only when set, or when the last google-check could act as `<first>@luckygolf.com`. */
export async function peopleOf(env, d) {
  const raw = safe(await d.getSetting(env, 'morningPeople').catch(() => null), null);
  const list = Array.isArray(raw) && raw.length ? raw : DEFAULT_PEOPLE;
  const check = safe(await d.getSetting(env, 'morningGoogle').catch(() => null), {}) || {};
  const okLucky = (check.lucky && typeof check.lucky === 'object') ? check.lucky : {};
  return list.filter(p => p && p.name).map(p => {
    const name = clip(p.name, 40), company = ['mobius', 'lucky', 'both'].includes(p.company) ? p.company : 'mobius';
    const roster = ROSTER.find(r => r.name.toLowerCase() === name.toLowerCase());
    const email = String(p.email || (company !== 'lucky' && roster && roster.email) || '').toLowerCase() || null;
    let lucky = p.lucky_email ? String(p.lucky_email).toLowerCase() : null;
    if (!lucky && company !== 'mobius' && okLucky[luckyGuess(name)] === 'ok') lucky = luckyGuess(name);
    return { name, company, email, lucky_email: lucky && /@luckygolf\.com$/.test(lucky) ? lucky : null, slack: !!email };
  });
}

/* ---------- Google Tasks ---------- */
export const clientIdOf = env => { const k = safe(env.GOOGLE_SA_KEY, null); return k && k.client_id ? String(k.client_id) : null; };
async function gtasks(env, d, email, path, init = {}) {
  const tok = await d.googleToken(env, email, TASKS_SCOPE);
  const r = await d.fetch(TASKS_API + path, { ...init, headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
  if (r.status === 204) return {};
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`Google Tasks ${r.status}: ${(j.error && j.error.message) || r.statusText || 'failed'}`), { status: r.status });
  return j;
}
async function theListId(env, d) {
  const j = await gtasks(env, d, d.ownerEmail, 'users/@me/lists?maxResults=100');
  const hit = (j.items || []).find(l => String(l.title || '').trim().toLowerCase() === THE_LIST.toLowerCase());
  return hit ? hit.id : null;
}
async function insertTask(env, d, email, list, { title, notes, due }) {
  const body = { title: clip(title, 900), notes: noDash(String(notes || '')).slice(0, 8000) };
  if (ymdOk(due)) body.due = `${due}T00:00:00.000Z`;
  return gtasks(env, d, email, `lists/${encodeURIComponent(list)}/tasks`, { method: 'POST', body: JSON.stringify(body) });
}
const noAccess = m => /unauthori[sz]ed|access_denied|not authori[sz]ed|forbidden|403/i.test(String(m || ''));

/** Mint a tasks token for Cole and for every Lucky person, list their task lists. Stored as settings morningGoogle. */
export async function googleCheck(env, d, people) {
  people = people || await peopleOf(env, d);
  const out = { at: new Date(d.now ? +d.now() : Date.now()).toISOString(), client_id: clientIdOf(env), mobius: null, the_list: 'not found', the_list_id: null, lucky: {} };
  try {
    const j = await gtasks(env, d, d.ownerEmail, 'users/@me/lists?maxResults=100');
    out.mobius = 'ok';
    const hit = (j.items || []).find(l => String(l.title || '').trim().toLowerCase() === THE_LIST.toLowerCase());
    if (hit) { out.the_list = 'found'; out.the_list_id = hit.id; }
  } catch (e) { out.mobius = noDash(e.message); }
  const emails = [...new Set(people.filter(p => p.company !== 'mobius').map(p => p.lucky_email || luckyGuess(p.name)))];
  for (const email of emails) {
    try { await gtasks(env, d, email, 'users/@me/lists?maxResults=1'); out.lucky[email] = 'ok'; }
    catch (e) { out.lucky[email] = noDash(e.message); }
  }
  await d.putSetting(env, 'morningGoogle', JSON.stringify(out)).catch(() => {});
  return out;
}
/** The page's google line from the last check (run again when 6 hours old). */
async function googleSummary(env, d, people) {
  let c = safe(await d.getSetting(env, 'morningGoogle').catch(() => null), null);
  const nowMs = d.now ? +d.now() : Date.now();
  if (!c || !(Date.parse(c.at) > nowMs - PROBE_MS)) c = await googleCheck(env, d, people);
  const list = c.mobius === 'ok' ? (c.the_list === 'found' ? 'ok' : 'not_found') : noAccess(c.mobius) ? 'no_access' : `error: ${c.mobius}`;
  const vals = Object.values(c.lucky || {});
  const lucky = !vals.length ? 'error: no Lucky person to check' : vals.some(v => v === 'ok') ? 'ok' : vals.every(noAccess) ? 'no_access' : `error: ${vals.find(v => v !== 'ok')}`;
  return { list, lucky, client_id: clientIdOf(env) };
}

/* ---------- flag state ---------- */
let tabled = false;
export function _resetMorningReport() { tabled = false; MEM.clear(); }
export async function ensureFlagState(env) {
  if (tabled) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS morning_flag_state (flag_id TEXT PRIMARY KEY, kind TEXT NOT NULL, person TEXT, due TEXT, via TEXT, ref TEXT,
    status TEXT, at TEXT NOT NULL, message TEXT, checked_at TEXT)`).run();
  tabled = true;
}
const stateOf = r => r.kind === 'mine' ? { kind: 'mine', at: r.at } : { kind: 'handoff', person: r.person, due: r.due, via: r.via, status: r.status || 'open', at: r.at };
/** Today's states, Google handoffs read back from Google (as that person) at most every 10 minutes. */
async function statesFor(env, d, today) {
  await ensureFlagState(env);
  const rows = (await env.DB.prepare(`SELECT * FROM morning_flag_state WHERE flag_id LIKE ?1`).bind(`%:${today}`).all()).results || [];
  const nowMs = d.now ? +d.now() : Date.now();
  for (const r of rows) {
    if (r.kind !== 'handoff' || r.via !== 'google' || r.status === 'done' || Date.parse(r.checked_at || '') > nowMs - GOOGLE_READ_MS) continue;
    const ref = safe(r.ref, {}) || {};
    if (!ref.email || !ref.task) continue;
    try {
      const t = await gtasks(env, d, ref.email, `lists/${encodeURIComponent(ref.list || '@default')}/tasks/${encodeURIComponent(ref.task)}`);
      r.status = t.status === 'completed' ? 'done' : 'open';
    } catch { /* keep what we had */ }
    r.checked_at = new Date(nowMs).toISOString();
    await env.DB.prepare(`UPDATE morning_flag_state SET status = ?2, checked_at = ?3 WHERE flag_id = ?1`).bind(r.flag_id, r.status, r.checked_at).run().catch(() => {});
  }
  return Object.fromEntries(rows.map(r => [r.flag_id, stateOf(r)]));
}
async function saveState(env, row) {
  await ensureFlagState(env);
  await env.DB.prepare(`INSERT INTO morning_flag_state (flag_id, kind, person, due, via, ref, status, at, message, checked_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, NULL)
    ON CONFLICT(flag_id) DO UPDATE SET kind = excluded.kind, person = excluded.person, due = excluded.due, via = excluded.via, ref = excluded.ref, status = excluded.status, at = excluded.at, message = excluded.message, checked_at = NULL`)
    .bind(row.flag_id, row.kind, row.person ?? null, row.due ?? null, row.via ?? null, row.ref ? JSON.stringify(row.ref) : null, row.status ?? null, row.at, row.message ?? null).run();
}

/* ---------- the cached answer ---------- */
const MEM = new Map();
async function reportNow(env, d, { today, at, fresh = false }) {
  const key = `morningReport:${at}:${today}`;
  const nowMs = d.now ? +d.now() : Date.now();
  if (!fresh) {
    const m = MEM.get(key);
    if (m && m.t > nowMs - CACHE_MS) return m.data;
    const s = safe(await d.getSetting(env, key).catch(() => null), null);
    if (s && s.t > nowMs - CACHE_MS && s.data) { MEM.set(key, s); return s.data; }
  }
  const data = await buildMorningReport(env, d, { today, at });
  const hit = { t: nowMs, data };
  MEM.set(key, hit);
  await d.putSetting(env, key, JSON.stringify(hit)).catch(() => {});
  return data;
}
/** The flag a write names, from today's report (either half of the day). */
async function flagFor(env, d, id) {
  const today = d.centralDate();
  if (typeof id !== 'string' || !id.endsWith(`:${today}`)) return null;
  for (const at of [d.centralHour() < 12 ? 'am' : 'pm', d.centralHour() < 12 ? 'pm' : 'am']) {
    const r = await reportNow(env, d, { today, at });
    const f = r.flags.find(x => x.id === id);
    if (f) return { flag: f, report: r };
  }
  return null;
}

/* ---------- the routes ---------- */
export async function handleMorningReport(request, env, url, path, isOwner, d, json) {
  if (path !== '/api/morning-report' && !path.startsWith('/api/morning-report/')) return null;
  if (!isOwner) return json({ error: 'Only the owner can see this.' }, 403);
  const today = d.centralDate();
  try {
    if (path === '/api/morning-report' && request.method === 'GET') {
      const qAt = url.searchParams.get('at');
      const at = qAt === 'am' || qAt === 'pm' ? qAt : (d.centralHour() < 12 ? 'am' : 'pm');
      const r = await reportNow(env, d, { today, at, fresh: url.searchParams.get('fresh') === '1' });
      const states = await statesFor(env, d, today).catch(() => ({}));
      return json({ ...r, flags: r.flags.map(f => ({ ...f, state: states[f.id] || null })) });
    }
    /* Send to clients (2026-12-09): yesterday's client dailies, read fresh (worker.js morningClients). */
    if (path === '/api/morning-report/clients' && request.method === 'GET') {
      if (!d.clientDailies) return json({ error: 'Client dailies are not wired on this worker.' }, 501);
      return json(await d.clientDailies(env, { lite: url.searchParams.get('lite') === '1' }));
    }
    if (path === '/api/morning-report/google-check' && request.method === 'GET') {
      const c = await googleCheck(env, d);
      return json({ client_id: c.client_id, scope: TASKS_SCOPE, mobius: c.mobius, the_list: c.the_list, lucky: c.lucky, at: c.at });
    }
    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    let b = {}; try { b = await request.json(); } catch { return json({ error: 'Send JSON.' }, 400); }
    const id = typeof b.flag_id === 'string' ? b.flag_id : '';
    const at = new Date(d.now ? +d.now() : Date.now()).toISOString();
    /* a Yes from the brand sheet writes the client line itself (the call's reason); this changes it after (2026-12-08).
       The Change Log row of a Locus write carries "Write <id>." in its note (metawrite.js logChange). */
    if (path === '/api/morning-report/client-line') {
      const writes = (Array.isArray(b.writes) ? b.writes : [b.write]).map(String).filter(w => /^mw_[A-Za-z0-9_-]+$/.test(w)).slice(0, 4);
      if (!writes.length) return json({ error: 'Which change?' }, 400);
      const line = noDash(String(b.client_why || '')).trim().slice(0, 600);
      let n = 0;
      for (const w of writes) n += (await env.DB.prepare(`UPDATE activities SET client_why = ?2 WHERE note LIKE ?1`).bind(`Write ${w}.%`, line || null).run()).meta?.changes || 0;
      if (!n) return json({ error: 'That change is not in the Change Log yet. Try again in a moment.' }, 404);
      return json({ ok: true, client_why: line || null });
    }
    if (path === '/api/morning-report/mine') {
      const hit = await flagFor(env, d, id);
      if (!hit) return json({ error: 'That flag is not on today\'s report.' }, 404);
      const list = await theListId(env, d);
      if (!list) return json({ error: 'Google Tasks has no list called The List.' }, 409);
      const t = await insertTask(env, d, d.ownerEmail, list, { title: clip(b.title, 300) || hit.flag.title, notes: b.notes || [hit.flag.facts, hit.flag.ask, hit.flag.link].filter(Boolean).join('\n') });
      await saveState(env, { flag_id: id, kind: 'mine', ref: { email: d.ownerEmail, list, task: t.id }, status: 'open', at });
      return json({ ok: true, state: { kind: 'mine', at } });
    }
    if (path === '/api/morning-report/handoff') {
      const hit = await flagFor(env, d, id);
      if (!hit) return json({ error: 'That flag is not on today\'s report.' }, 404);
      const person = hit.report.people.find(p => p.name.toLowerCase() === String(b.person || '').trim().toLowerCase());
      if (!person) return json({ error: 'Pick a person from the list.' }, 400);
      if (!ymdOk(b.due)) return json({ error: 'Pick a due date.' }, 400);
      const message = noDash(String(b.message || '')).trim();
      if (!message) return json({ error: 'Write the message first.' }, 400);
      const f = hit.flag;
      const warnings = [];
      if (f.company === 'lucky') {
        if (person.lucky_email) {
          const t = await insertTask(env, d, person.lucky_email, '@default', { title: f.title, notes: message, due: b.due })
            .catch(e => { throw Object.assign(new Error(`Google Tasks as ${person.lucky_email} said: ${e.message}`), { status: 502 }); });
          await saveState(env, { flag_id: id, kind: 'handoff', person: person.name, due: b.due, via: 'google', ref: { email: person.lucky_email, list: '@default', task: t.id }, status: 'open', at, message });
          return json({ ok: true, state: { kind: 'handoff', person: person.name, due: b.due, via: 'google', status: 'open', at } });
        }
        await saveState(env, { flag_id: id, kind: 'handoff', person: person.name, due: b.due, via: 'message', ref: null, status: 'open', at, message });
        return json({ ok: true, state: { kind: 'handoff', person: person.name, due: b.due, via: 'message', status: 'open', at } });
      }
      /* Mobius: a Locus task, a Slack DM, and a check task on Cole's The List */
      const row = await addAction(env, { act: f.act_id, text: f.title, detail: message, owner: person.name, due: b.due, kind: 'team', source: 'manual', source_id: id, created_by: d.ownerEmail, noPlace: true });
      const ref = { action_id: row.id };
      if (person.email) {
        const r = await dmPerson(env, d, person.email, { text: message }).catch(e => ({ ok: false, error: e.message }));
        if (r.ok) ref.dm_ts = r.ts; else warnings.push(`Slack DM did not go: ${r.error}`);
      } else warnings.push(`${person.name} has no email in the roster, so no Slack DM went.`);
      try {
        const list = await theListId(env, d);
        if (!list) warnings.push('Google Tasks has no list called The List, so no check task was made.');
        else { const t = await insertTask(env, d, d.ownerEmail, list, { title: `check: ${person.name}, ${f.title}`, notes: message, due: b.due }); ref.task = t.id; ref.list = list; ref.email = d.ownerEmail; }
      } catch (e) { warnings.push(`Check task not made: ${e.message}`); }
      await saveState(env, { flag_id: id, kind: 'handoff', person: person.name, due: b.due, via: 'slack', ref, status: 'open', at, message });
      return json({ ok: true, state: { kind: 'handoff', person: person.name, due: b.due, via: 'slack', status: 'open', at }, ...(warnings.length ? { warnings } : {}) });
    }
    if (path === '/api/morning-report/done' || path === '/api/morning-report/undo') {
      await ensureFlagState(env);
      const r = id ? await env.DB.prepare(`SELECT * FROM morning_flag_state WHERE flag_id = ?1`).bind(id).first() : null;
      if (!r) return json({ error: 'Nothing is stored for that flag.' }, 404);
      if (path.endsWith('/done')) {
        await env.DB.prepare(`UPDATE morning_flag_state SET status = 'done' WHERE flag_id = ?1`).bind(id).run();
        return json({ ok: true, state: { ...stateOf(r), status: 'done' } });
      }
      const ref = safe(r.ref, {}) || {};
      const notes = [];
      if (ref.task && ref.email) await gtasks(env, d, ref.email, `lists/${encodeURIComponent(ref.list || '@default')}/tasks/${encodeURIComponent(ref.task)}`, { method: 'DELETE' })
        .catch(e => { if (e.status !== 404 && e.status !== 410) notes.push(`The Google task was not deleted: ${e.message}`); });
      if (ref.action_id) await env.DB.prepare(`UPDATE p_action SET status = 'dropped', done_at = ?2, done_by = ?3, done_how = 'morning report undo' WHERE id = ?1 AND status = 'open'`)
        .bind(ref.action_id, at, d.ownerEmail).run().catch(e => notes.push(`The Locus task was not dropped: ${e.message}`));
      await env.DB.prepare(`DELETE FROM morning_flag_state WHERE flag_id = ?1`).bind(id).run();
      return json({ ok: true, state: null, ...(notes.length ? { warnings: notes } : {}) });
    }
    return json({ error: 'not found' }, 404);
  } catch (e) {
    return json({ error: noDash(e.message || 'failed') }, e.status && e.status >= 400 && e.status < 600 ? e.status : 500);
  }
}
