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
import { sampleEconomics, sampleBilling } from './sample.js';

const TZ = 'America/Chicago';
const wait = ms => new Promise(r => setTimeout(r, ms));
export const thisMonth = (now = Date.now()) => localDate(TZ, now).slice(0, 7);
export const econPath = month => '/api/agency/economics?month=' + enc(month);
export const billingPath = act => '/api/new-client/billing?act=' + enc(act);
const said = e => String((e && e.message) || e || 'Could not read this');

/** -> { data, asOf } or throws with the server's words. */
export async function economicsFor(month, { fresh = false, now = Date.now() } = {}) {
  if (!MONTH_RE.test(String(month))) throw new Error('Pick a month');
  if (isSample()) { await wait(60); return { data: sampleEconomics(month, thisMonth(now)), asOf: Date.now() - 4 * 60e3 }; }
  const r = await load(econPath(month), 'ah', { maxAge: 10 * 60e3, fresh });
  if (!r.data) throw new Error(r.error ? said(r.error) : 'Agency money did not answer');
  if (r.data.error) throw new Error(String(r.data.error));
  return { data: r.data, asOf: r.asOf };
}

/** -> { state: 'ok'|'error', data, error } (never throws) */
export async function billingFor(act, { fresh = false, now = Date.now() } = {}) {
  if (isSample()) { await wait(40); return { state: 'ok', data: sampleBilling(act, localDate(TZ, now)), error: null }; }
  const r = await load(billingPath(act), 'ah', { maxAge: 30 * 60e3, fresh });
  if (!r.data) return { state: 'error', data: null, error: said(r.error) };
  if (r.data.error) return { state: 'error', data: null, error: String(r.data.error) };
  return { state: 'ok', data: r.data, error: null };
}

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
