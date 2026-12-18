/* THE STORE TODAY, AGAINST A NORMAL DAY BY THIS HOUR (walk step 5, 2026-12-18).
 *
 * GET /api/store/today?act=<brand>: sessions, add to carts and checkouts (Google Analytics, by dateHour) and paid
 * online-store orders (Shopify order webhooks, p_shop_orders, profit hourorders.js) so far today, each beside a normal
 * day by this hour and a whole normal day.
 *
 *   normal hour   the average of that hour over the last 28 FINISHED days the source covered (a day with any GA
 *                 session; a day with any webhook row). Under 7 such days = no normal (null), never a guess.
 *   normal by now the normal hours before this one, plus the share of this hour already gone (shareAt below, the
 *                 same reading of a cumulative curve as checknow.js).
 *   share_done    the share of a normal day done by now: sessions' curve, else orders', else the clock.
 *   add to carts  visits with an add to cart (GA atcSessions) when both today's read and the 28-day read have them,
 *                 else GA's add_to_cart EVENT count, and `note` says which.
 *
 * GA hours are in the property's own zone, the hour now is the brand's (accounts.tz); they match for every brand set
 * up so far. The 28-day GA read is one request pair a local day (settings `stnorm:<brand>:<date>`); the whole answer is
 * kept 10 minutes (`storetoday:<brand>`), like checknow. Nothing here writes anywhere else. */
import { gaHours } from './google.js';
import { readShopOrders, ordersByHour, ordersNormal } from '../../../profit/worker/src/hourorders.js';

export const TODAY_TTL = 10 * 60e3;
export const NORMAL_DAYS = 28;
export const MIN_DAYS = 7;
const r2 = v => (v == null || !isFinite(v) ? null : Math.round(v * 100) / 100);
const safe = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };

/** Of 24 hourly normals, how much is done by a fractional hour (9.5 = half past nine). */
export function byNowOf(avg, hourF) {
  if (!avg) return null;
  const x = Math.max(0, Math.min(24, hourF)), H = Math.floor(x);
  let s = 0;
  for (let i = 0; i < Math.min(H, 24); i++) s += avg[i] || 0;
  if (H < 24) s += (x - H) * (avg[H] || 0);
  return s;
}
const sum = a => (a ? a.reduce((t, v) => t + (v || 0), 0) : null);

/** GA hour rows (many days) -> per-hour averages of `field` over the finished days before `today` that had sessions.
 *  -> { avg: number[24], days } | null (under MIN_DAYS days). */
export function gaNormal(rows, today, field, { minDays = MIN_DAYS } = {}) {
  const days = new Map();
  for (const r of rows || []) {
    if (!r || !r.date || r.date >= today) continue;
    let d = days.get(r.date);
    if (!d) { d = { s: 0, v: Array(24).fill(0) }; days.set(r.date, d); }
    d.s += +r.sessions || 0;
    const h = +r.hour;
    if (h >= 0 && h < 24) d.v[h] += +r[field] || 0;
  }
  const ok = [...days.values()].filter(d => d.s > 0);
  if (ok.length < minDays) return null;
  const avg = Array(24).fill(0);
  for (const d of ok) d.v.forEach((v, h) => { avg[h] += v; });
  return { avg: avg.map(v => v / ok.length), days: ok.length };
}
/** Today's GA hour rows -> number[24] of `field` (0 for an hour GA sent no row for). null when field is null. */
export function gaToday(rows, today, field) {
  const a = Array(24).fill(0);
  for (const r of rows || []) {
    if (!r || r.date !== today) continue;
    if (r[field] == null) return null;
    const h = +r.hour;
    if (h >= 0 && h < 24) a[h] += +r[field] || 0;
  }
  return a;
}

/** One measure: { now, normal_by_now, normal_day } from today's hours and the normal. */
function measure(todayArr, norm, hourF) {
  return { now: todayArr ? sum(todayArr) : null, normal_by_now: norm ? r2(byNowOf(norm.avg, hourF)) : null, normal_day: norm ? r2(sum(norm.avg)) : null };
}

/**
 * The answer, pure (tested offline). in = { act, today, hourF, tz, ga: { today: {rows, visits_ok} | null | {error},
 * normal: {rows, visits_ok} | null | {error} }, orders: rows | null, now: ISO }.
 */
export function todayAnswer({ act, today, hourF, tz, ga = {}, orders = null, now = new Date().toISOString() }) {
  const notes = [];
  const H = Math.floor(Math.max(0, Math.min(23.999, hourF)));
  const gaT = ga.today && !ga.today.error ? ga.today : null, gaN = ga.normal && !ga.normal.error ? ga.normal : null;
  const linked = !(ga.today && ga.today.error === 'not_linked') && !(ga.normal && ga.normal.error === 'not_linked');
  if (!linked) notes.push('Google Analytics is not connected for this brand, so sessions and add to carts are not read.');
  else if (!gaT || !gaN) notes.push('Google Analytics did not answer, so sessions and add to carts are not read right now.');

  const sesT = gaT ? gaToday(gaT.rows, today, 'sessions') : null;
  const sesN = gaN ? gaNormal(gaN.rows, today, 'sessions') : null;
  /* add to carts: visits with one when both reads have them, else the event count */
  const visits = !!(gaT && gaN && gaT.visits_ok && gaN.visits_ok);
  const atcF = visits ? 'atcSessions' : 'addToCarts', chkF = visits ? 'checkoutSessions' : 'checkouts';
  const atcT = gaT ? gaToday(gaT.rows, today, atcF) : null, atcN = gaN ? gaNormal(gaN.rows, today, atcF) : null;
  const chkT = gaT ? gaToday(gaT.rows, today, chkF) : null, chkN = gaN ? gaNormal(gaN.rows, today, chkF) : null;
  if (gaT && gaN) notes.push(visits ? 'Add to carts and checkouts count visits that added to cart or started checkout.'
    : 'Add to carts and checkouts are Google Analytics event counts (every click), so they run higher than visits.');
  if (gaN && !sesN) notes.push(`Google Analytics has under ${MIN_DAYS} days of history, so there is no normal day for sessions yet.`);

  const ordT = orders ? ordersByHour(orders, today, tz) : null;
  const ordN = orders ? ordersNormal(orders, today, tz, { days: NORMAL_DAYS, minDays: MIN_DAYS }) : null;
  if (!orders) notes.push('Shopify orders did not load.');
  else if (!ordT) notes.push('No Shopify order webhooks today or yesterday, so orders are not read.');
  else if (!ordN) notes.push(`Under ${MIN_DAYS} days of Shopify order webhooks, so there is no normal day for orders yet.`);

  const ses = measure(sesT, sesN, hourF), atc = measure(atcT, atcN, hourF), chk = measure(chkT, chkN, hourF), ord = measure(ordT, ordN, hourF);
  const share = ses.normal_day > 0 ? ses.normal_by_now / ses.normal_day : ord.normal_day > 0 ? ord.normal_by_now / ord.normal_day : hourF / 24;
  const at = (arr, h) => (arr && h <= H ? arr[h] : null);
  const hours = Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    sessions: at(sesT, h), normal_sessions: sesN ? r2(sesN.avg[h]) : null,
    add_to_carts: at(atcT, h), normal_add_to_carts: atcN ? r2(atcN.avg[h]) : null,
    orders: at(ordT, h), normal_orders: ordN ? r2(ordN.hours[h]) : null,
  }));
  return {
    act, as_of: now, today, tz, hour_now: H, share_done: r2(Math.max(0, Math.min(1, share))),
    sessions: ses, add_to_carts: atc, checkouts: chk, orders: ord,
    atc_basis: gaT && gaN ? (visits ? 'visits' : 'events') : null,
    normal_days: { sessions: sesN ? sesN.days : 0, orders: ordN ? ordN.days : 0 },
    hours, source: { sessions: 'Google Analytics', orders: 'Shopify' }, note: notes.join(' '),
  };
}

/** One brand, live (cached 10 minutes). d = { getSetting, putSetting, localDate, localHourFrac, addDays, now? }. */
export async function storeToday(env, d, acct, { fresh = false, ga = gaHours } = {}) {
  const key = `storetoday:${acct.act_id}`;
  if (!fresh) { const c = safe(await d.getSetting(env, key).catch(() => null), null); if (c && c.at && Date.now() - Date.parse(c.at) < TODAY_TTL) return { ...c.data, cached: true }; }
  const tz = acct.tz || 'America/Chicago', today = d.localDate(tz), hourF = d.localHourFrac(tz);
  const from = d.addDays(today, -NORMAL_DAYS), yday = d.addDays(today, -1);
  /* the 28-day GA read, once a local day */
  const nKey = `stnorm:${acct.act_id}:${today}`;
  const normalP = (async () => {
    const have = safe(await d.getSetting(env, nKey).catch(() => null), null);
    if (have && Array.isArray(have.rows)) return have;
    const g = await ga(env, acct.act_id, from, yday);
    if (g && Array.isArray(g.rows)) {
      await d.putSetting(env, nKey, JSON.stringify({ rows: g.rows, visits_ok: g.visits_ok })).catch(() => {});
      /* yesterday's copy is never read again */
      if (env.DB) await env.DB.prepare(`DELETE FROM settings WHERE key = ?1`).bind(`stnorm:${acct.act_id}:${yday}`).run().catch(() => {});
    }
    return g;
  })().catch(e => ({ error: String((e && e.message) || e).slice(0, 200) }));
  const todayP = Promise.resolve().then(() => ga(env, acct.act_id, today, today)).catch(e => ({ error: String((e && e.message) || e).slice(0, 200) }));
  const [gT, gN, orders] = await Promise.all([todayP, normalP, readShopOrders(env.DB, acct.act_id, from, today)]);
  const out = todayAnswer({ act: acct.act_id, today, hourF, tz, ga: { today: gT, normal: gN }, orders, now: new Date(d.now ? +d.now() : Date.now()).toISOString() });
  /* an answer that missed Google for a passing reason is not kept, so the next look tries again */
  if (!(gT && gT.error && gT.error !== 'not_linked')) await d.putSetting(env, key, JSON.stringify({ at: out.as_of, data: out })).catch(() => {});
  return out;
}

/** GET /api/store/today?act=<brand>. Admin; a teammate or client only for their own brands (brandsFor). */
export async function handleStoreToday(request, env, url, path, json, h) {
  if (path !== '/api/store/today') return null;
  if (request.method !== 'GET') return json({ error: 'GET only' }, 405);
  if (!(await h.isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);
  const email = await h.sessionEmail(env, request).catch(() => null);
  const only = await h.brandsFor(env, email).catch(() => null);
  const act = await h.resolveBrandId(env, String(url.searchParams.get('act') || '')).catch(() => '');
  if (!/^[\w-]{3,80}$/.test(act) || act === 'all') return json({ error: 'Pick a brand first.' }, 400);
  if (only && !only.has(act)) return json({ error: 'You do not have access to this brand.' }, 403);
  const d = h.deps();
  const acct = (await d.listAccounts(env)).find(a => a.act_id === act);
  if (!acct) return json({ error: 'unknown brand' }, 404);
  try {
    return json(await storeToday(env, d, acct, { fresh: url.searchParams.get('fresh') === '1' }));
  } catch (e) {
    return json({ error: 'The store read did not load. Try again in a few minutes.', detail: String((e && e.message) || e).slice(0, 200) }, 500);
  }
}
