/* Customers: the reads (GET only, through reads.js load()). The sample world answers here (sample.js), so data.js is
   not edited.
     customersFor(brand, win)   profit GET /api/customers?act&months=12&days=90&from&to   (one read; ported in the engine)
     costFor(brand)             metrics.cac over the last 90 days (the same Cost per new customer as Home)
     pathsFor(brand, win)       profit GET /api/hub/paths?act&from&to   (new; not ported, so the engine pipes it to the
                                profit worker and v6 engine.js ported() sends it to the old worker). Over 92 days the
                                range is cut to the last 92 and the answer says so.
     adThumbs(ids)              ad pictures for the Ads view of the flow (metrics.adCreatives; sample placeholders) */

import { isSample } from '../../data.js';
import { load, enc } from '../../reads.js';
import { addDays, windowFor } from '../../window.js';
import * as M from '../../metrics.js';
import { sampleCustomers, samplePaths, sampleAdThumbs } from './sample.js';

export const MAX_DAYS = 92;
const okN = v => v != null && v !== '' && isFinite(+v);
const errOf = r => (r.error ? String(r.error.message || r.error) : null);

/** -> { answer, asOf, state, stateNote } */
export async function customersFor(brand, win) {
  if (isSample()) return { answer: sampleCustomers(brand.id, win.from, win.to), asOf: Date.now() - 20 * 60e3, state: 'ok', stateNote: null };
  const r = await load(`/api/customers?act=${enc(brand.id)}&months=12&days=90&from=${win.from}&to=${win.to}`, 'profit', { maxAge: 10 * 60e3 });
  if (!r.data) return { answer: null, asOf: null, state: 'error', stateNote: errOf(r) || 'Could not read customers' };
  return { answer: r.data, asOf: r.asOf, state: 'ok', stateNote: null };
}

/** The Cost per new customer metric over the last 90 days (closed days). */
export function costFor(brand) {
  return M.cac(brand, windowFor(brand, { preset: '90d' }), { compare: 'none', breakdown: false });
}

/** Plan > Profit's own read (the same path and age, so one cached answer): the last 90 days' new customer AOV,
    margin and cost per new customer, shaped by the same metrics.firstOrderProfitFrom Profit uses (2026-12-06 audit:
    Value said $92.94 to win a customer, Profit $96.45). -> firstOrderProfitFrom's answer */
export async function firstOrderFor(brand) {
  if (isSample()) return M.firstOrderProfitFrom(sampleCustomers(brand.id), { asOf: Date.now() - 4 * 60e3 });
  const r = await load(`/api/customers?act=${enc(brand.id)}&months=3&days=90&journey=0`, 'profit', { maxAge: 30 * 60e3 });
  return M.firstOrderProfitFrom(r.data || null, { asOf: r.asOf });
}

/** The cost to win one customer for the worth card: Plan > Profit's number when it answers, else Home's 90 day cost
    per new customer. Carries Profit's margin, so payback is worked out on the costs Profit already has. */
export function costToWin(first, fallback) {
  if (first && first.state === 'ok' && okN(first.cac)) {
    return { key: 'cac', label: 'Cost per new customer', value: +first.cac, state: 'ok', stateNote: null, source: first.source, asOf: first.asOf,
      window: { ...(first.window || {}), dates: 'Last 90 days' }, margin: okN(first.margin) ? +first.margin : null, from: 'profit' };
  }
  const f = fallback || null;
  if (f && first && okN(first.margin)) return { ...f, margin: +first.margin };
  return f;
}

/** The answer the LTV curve reads, with Profit's margin when the customer read has none of its own. */
export function withMargin(answer, cost) {
  if (!answer || !cost || !okN(cost.margin) || +cost.margin <= 0) return answer;
  return okN(answer.margin_pct) && +answer.margin_pct > 0 ? answer : { ...answer, margin_pct: +cost.margin };
}

/** The range tiles' reads: the same metrics Home and Store > Sales use (new customers, cost per new customer, orders
    with the new and returning split) and the Store page's own row for new customer sales.
    -> { nc, cac, orders, store } (each its own state; one failing never blanks the others) */
export async function rangeFor(brand, win) {
  const O = { compare: 'none', goal: false, series: false };
  const safe = p => p.catch(e => ({ value: null, state: 'error', stateNote: String((e && e.message) || e) }));
  const store = (async () => {
    const r = await load(`/api/hub/store?act=${enc(brand.id)}&from=${win.from}&to=${win.to}`, 'profit', { maxAge: 5 * 60e3 });
    const row = r.data && Array.isArray(r.data.brands) ? r.data.brands.find(x => x.act_id === brand.id) || null : null;
    return row && row.cur ? row.cur : null;
  })().catch(() => null);
  const [nc, cac, orders, cur] = await Promise.all([safe(M.newCustomers(brand, win, O)), safe(M.cac(brand, win, { ...O, breakdown: false })), safe(M.orders(brand, win, O)), store]);
  return { nc, cac, orders, store: cur };
}

/** The range for the paths read: at most MAX_DAYS, the last days kept. -> { from, to, cut } */
export function pathsRange(win) {
  const days = Math.round((Date.parse(win.to + 'T00:00:00Z') - Date.parse(win.from + 'T00:00:00Z')) / 864e5) + 1;
  if (days <= MAX_DAYS) return { from: win.from, to: win.to, cut: null };
  return { from: addDays(win.to, -(MAX_DAYS - 1)), to: win.to, cut: { askedFrom: win.from, days: MAX_DAYS } };
}

/** -> { paths, range, asOf, state, stateNote } */
export async function pathsFor(brand, win) {
  const range = pathsRange(win);
  if (isSample()) return { paths: samplePaths(brand.id, range.from, range.to), range, asOf: Date.now() - 20 * 60e3, state: 'ok', stateNote: null };
  const r = await load(`/api/hub/paths?act=${enc(brand.id)}&from=${range.from}&to=${range.to}`, 'profit', { maxAge: 10 * 60e3 });
  if (!r.data || r.data.error) return { paths: null, range, asOf: null, state: 'error', stateNote: (r.data && r.data.error) || errOf(r) || 'Could not read the paths' };
  return { paths: r.data, range, asOf: r.asOf, state: 'ok', stateNote: null };
}

/** { adId: picture } for the ads in the flow. Live: Meta ads only (the creative read). */
export async function adThumbs(ids) {
  if (isSample()) return sampleAdThumbs();
  const m = await M.adCreatives((ids || []).filter(id => id && id !== 'other')).catch(() => new Map());
  const out = {};
  m.forEach((v, k) => { if (v && v.thumb) out[k] = v.thumb; });
  return out;
}
