/* Agency > Money: the reads (GET only, through reads.js load()). Owner only, read only. Neither route is in the
   engine, so both go to the account-health worker. The sample world answers from sample.js in this folder.
     economicsFor(month)   GET /api/agency/economics?month=YYYY-MM   month is ALWAYS sent (with none the worker
                           answers the last full month, not the one on screen)
     billingFor(act)       GET /api/new-client/billing?act=   one per brand, 30 minutes old is fine. NEVER with sub:
                           a GET carrying sub saves that subscription as the brand's link.
     billingAll(brands)    billingFor for each brand, three at a time
     moneyRead(session, { month, tab, fresh })   the guard first: anyone but the real owner gets { refused: true }
                           and nothing is read */

import { isSample } from '../../data.js';
import { load, enc } from '../../reads.js';
import { localDate } from '../../window.js';
import { canSeeMoney, MONTH_RE } from './model.js';
import { sampleEconomics, sampleBilling, localToday } from './sample.js';

const TZ = 'America/Chicago';
/* today from this browser's own date parts (the sample world's invoice dates are built from it) */
export { localToday };
const wait = ms => new Promise(r => setTimeout(r, ms));
export const thisMonth = (now = Date.now()) => localDate(TZ, now).slice(0, 7);
/* fresh: &fresh=1 asks the worker to read the Ledger and Asana again (it keeps them 1 hour and 30 minutes) */
export const econPath = (month, { fresh = false } = {}) => '/api/agency/economics?month=' + enc(month) + (fresh ? '&fresh=1' : '');
export const billingPath = act => '/api/new-client/billing?act=' + enc(act);
const said = e => String((e && e.message) || e || 'Could not read this');

/** -> { data, asOf } or throws with the server's words. fresh (Refresh): first &fresh=1 so the worker reads the Ledger
    and Asana again, then the plain path read new, so the plain key every later redraw reads holds the new numbers. */
export async function economicsFor(month, { fresh = false, now = Date.now() } = {}) {
  if (!MONTH_RE.test(String(month))) throw new Error('Pick a month');
  if (isSample()) { await wait(60); return { data: sampleEconomics(month, thisMonth(now)), asOf: Date.now() - 4 * 60e3 }; }
  if (fresh) {
    const f = await load(econPath(month, { fresh: true }), 'ah', { maxAge: 0, fresh: true });
    if (!f.data) throw new Error(f.error ? said(f.error) : 'Agency money did not answer');
    if (f.data.error) throw new Error(String(f.data.error));
  }
  const r = await load(econPath(month), 'ah', { maxAge: 10 * 60e3, fresh });
  if (!r.data) throw new Error(r.error ? said(r.error) : 'Agency money did not answer');
  if (r.data.error) throw new Error(String(r.data.error));
  return { data: r.data, asOf: r.asOf };
}

export const BILLING_MAX_AGE = 30 * 60e3;
/** -> { state: 'ok'|'error', data, error, asOf } (never throws). A kept answer older than 30 minutes is read again
    fresh once (the session cache would otherwise paint a copy up to 6 hours old). */
export async function billingFor(act, { fresh = false, now = Date.now() } = {}) {
  if (isSample()) { await wait(40); return { state: 'ok', data: sampleBilling(act, localToday(now)), error: null, asOf: Date.now() - 4 * 60e3 }; }
  let r = await load(billingPath(act), 'ah', { maxAge: BILLING_MAX_AGE, fresh });
  if (!fresh && r.data && r.asOf && Date.now() - r.asOf > BILLING_MAX_AGE) r = await load(billingPath(act), 'ah', { maxAge: BILLING_MAX_AGE, fresh: true });
  if (!r.data) return { state: 'error', data: null, error: said(r.error), asOf: null };
  if (r.data.error) return { state: 'error', data: null, error: String(r.data.error), asOf: r.asOf || null };
  return { state: 'ok', data: r.data, error: null, asOf: r.asOf || null };
}
/** The oldest read among the billing answers (the Retainers card's stamp). */
export const oldestAsOf = answers => Object.values(answers || {}).map(a => a && a.asOf).filter(Boolean).reduce((m, t) => (m == null || t < m ? t : m), null);

/** Every brand's billing, three reads at a time. onOne(id, answer) as each lands. -> { [id]: answer } */
export async function billingAll(brands, { fresh = false, onOne, concurrency = 3, now } = {}) {
  const list = (brands || []).filter(b => b && b.id), out = {};
  let i = 0;
  const run = async () => { while (i < list.length) { const b = list[i++]; out[b.id] = await billingFor(b.id, { fresh, now }); if (onOne) onOne(b.id, out[b.id]); } };
  await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, run));
  return out;
}

/** The brands billing is read for: the session's, demo brands left out. */
export const billingBrands = s => ((s && s.brands) || []).filter(b => b && b.id && b.status !== 'demo');

/** The page's reads behind the owner guard. onEcon(economics answer) as soon as it lands, onBilling(id, answer) per
    brand. -> { refused } | { econ, asOf, billing } (billing null on the Margin tab: it is not read there) */
export async function moneyRead(s, { month, tab = 'billing', fresh = false, now, onEcon, onBilling } = {}) {
  if (!canSeeMoney(s)) return { refused: true };
  const ep = economicsFor(month, { fresh, now }).then(e => { if (onEcon) onEcon(e); return e; });
  const bp = tab === 'billing' ? billingAll(billingBrands(s), { fresh, now, onOne: onBilling }) : Promise.resolve(null);
  const [e, billing] = await Promise.all([ep, bp]);
  return { econ: e.data, asOf: e.asOf, billing };
}
