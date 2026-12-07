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
import { loadProfit } from '../plan/reads.js';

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

/** Plan > Profit's first order, from Profit's own loader (plan/reads.js loadProfit: the same read, the same
    metrics.firstOrderProfitFrom, the same hold while the costs fail their check). Review 12-06: Value had its own read
    and its own payback. -> firstOrderProfitFrom's answer (state ok | held | pending | error) */
export async function profitFirstOrder(brand, win, loader = loadProfit) {
  const p = await loader(brand, win, 'none');
  return (p && p.firstOrder) || null;
}

/** The cost to win one customer for the worth card: Plan > Profit's cost per new customer (it does not hang on product
    costs, so a held answer still carries it), else Home's 90 day cost per new customer. */
export function costToWin(first, fallback) {
  if (first && okN(first.cac)) {
    return { key: 'cac', label: 'Cost per new customer', value: +first.cac, state: 'ok', stateNote: null, source: first.source, asOf: first.asOf,
      window: { ...(first.window || {}), dates: 'Last 90 days' }, from: 'profit' };
  }
  return fallback || null;
}

/** The range tiles' reads: the same metrics Home uses, all from one store read (/api/client): new customers, new
    customer sales (the top of new customer MER), orders, and cost per new customer.
    -> { nc, newRev, orders, cac } (each its own state; one failing never blanks the others) */
export async function rangeFor(brand, win) {
  const O = { compare: 'none', goal: false, series: false };
  const safe = p => p.catch(e => ({ value: null, state: 'error', stateNote: String((e && e.message) || e) }));
  const [nc, ncm, orders, cac] = await Promise.all([safe(M.newCustomers(brand, win, O)), safe(M.newCustomerMer(brand, win, O)),
    safe(M.orders(brand, win, { ...O, breakdown: false })), safe(M.cac(brand, win, { ...O, breakdown: false }))]);
  const top = ncm && ncm.breakdown && ncm.breakdown.rows ? ncm.breakdown.rows[0] : null;
  const newRev = top ? { value: top.value, state: ncm.state === 'error' ? 'error' : 'ok', source: top.source || null } : { value: null, state: 'error' };
  return { nc, newRev, orders, cac };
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
