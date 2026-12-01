/* Brand settings: the reads (GET only, through reads.js load()) and the saves (named writes through write.js).
   The sample world answers the routes with no fixture inside this page (sample.js), so data.js is not edited.
   Reads, each -> { data, error }:
     brandsRead()          ah  GET /api/brands             goal ROAS, goal CPA, connections
     accountsRead()        ah  GET /api/accounts           the brand's goals object (hands off)
     rulesRead(act)        pw  GET /api/brand/rules?act=   platform goals and ad rules
     expensesRead(act)     pw  GET /api/expenses?act=      fixed cost lines and where each cost comes from
     connectionsRead()     pw  GET /api/connections        Shopify per brand
     storeRead(act)        pw  GET /api/store-source?act=&days=30
   Saves (each throws ApiError with the server's words, also on a 200 answer that carries { error }):
     saveGoals(brand, before, after)  brand.save per changed brand goal, then rules.save with only the changed keys
     saveHandsOff(brand, on)          a fresh /api/accounts read, then brand.save { id, goals } with every key kept
     saveExpenses(brand, change)      a fresh /api/expenses read, the change, then expenses.save (max 60 lines)
     saveStore(brand, mode)           store.source { act, mode } (the owner only; the worker checks too)
   After a goal or hands off save the brand list is read fresh and put in the session, so goals.js (brandRecord reads
   the session brand) and every page show the new value at once. */

import { ApiError, isSample, read } from '../../data.js';
import { load, enc } from '../../reads.js';
import { write } from '../../write.js';
import { setSession, session } from '../../session.js';
import { goalWrites, handsOffBody, nextExpenses } from './model.js';
import { sampleGet, sampleOwns } from './sample.js';

async function get(path, worker, { fresh = false } = {}) {
  if (isSample()) {
    try { const j = await sampleGet(path); if (j) return { data: j, error: null }; }
    catch (e) { return { data: null, error: e }; }
    if (sampleOwns(path)) return { data: null, error: new ApiError('No sample answer', 0) };
  }
  const r = await load(path, worker, { maxAge: fresh ? 0 : 60e3, fresh });
  return { data: r.data, error: r.error };
}
export const brandsRead = (o = {}) => get('/api/brands', 'ah', o);
export const accountsRead = (o = {}) => get('/api/accounts', 'ah', o);
export const rulesRead = (act, o = {}) => get('/api/brand/rules?act=' + enc(act), 'profit', o);
export const expensesRead = (act, o = {}) => get('/api/expenses?act=' + enc(act), 'profit', o);
export const connectionsRead = (o = {}) => get('/api/connections', 'profit', o);
export const storeRead = (act, o = {}) => get('/api/store-source?act=' + enc(act) + '&days=30', 'profit', o);

/** One named write; a 200 answer with { error } throws too (some routes answer that way). */
export async function send(name, body) {
  const j = await write(name, body);
  if (j && j.error) throw new ApiError(String(j.error), 200, j);
  return j;
}

/** The brand list read fresh, into the session (the brand on screen stays picked). */
export async function refreshBrands(id) {
  let j;
  try { j = isSample() ? await sampleGet('/api/brands') : await read('/api/brands', { worker: 'ah', fresh: true }); }
  catch { return false; }
  const list = ((j && j.brands) || []).filter(x => !x.status || x.status === 'active');
  if (!list.length) return false;
  const keep = session().brand;
  setSession({ brands: list, brand: keep ? keep.id : id });
  return true;
}

/** -> { sent: [names] } */
export async function saveGoals(brand, before, after) {
  const writes = goalWrites(brand.id, before, after);
  const sent = [];
  for (const [name, body] of writes) { await send(name, body); sent.push(name); }
  if (sent.length) await refreshBrands(brand.id);
  return { sent };
}

export async function saveHandsOff(brand, on) {
  const r = await accountsRead({ fresh: true });
  const row = r.data && (r.data.accounts || []).find(a => a.act_id === brand.id);
  if (!row) throw new ApiError('The brand could not be read fresh, so nothing was saved. Try again.', 0);
  await send('brand.save', handsOffBody(brand.id, row.goals || {}, on));
  await refreshBrands(brand.id);
  return { on: !!on };
}

/** change(items) -> items, applied to the list read fresh right before the save (a line a teammate just added stays). */
export async function saveExpenses(brand, change) {
  const r = await expensesRead(brand.id, { fresh: true });
  if (!r.data) throw new ApiError('The cost list could not be read fresh, so nothing was saved. Try again.', 0);
  const items = nextExpenses(r.data.items || [], change);
  return send('expenses.save', { act: brand.id, items });
}

export const saveStore = (brand, mode) => send('store.source', { act: brand.id, mode });
