/* Brand settings: the reads (GET only, through reads.js load()) and the saves (named writes through write.js).
   The sample world answers the routes with no fixture inside this page (sample.js), so data.js is not edited.
   Reads, each -> { data, error }:
     brandsRead()          ah  GET /api/brands             goal ROAS, goal CPA, connections
     accountsRead()        ah  GET /api/accounts           the brand's goals object (hands off)
     rulesRead(act)        pw  GET /api/brand/rules?act=   platform goals and ad rules
     expensesRead(act)     pw  GET /api/expenses?act=      fixed cost lines and where each cost comes from
     connectionsRead()     pw  GET /api/connections        Shopify per brand
     storeRead(act)        pw  GET /api/store-source?act=&days=30
     attrRead(act)         pw  GET /api/attr-source?act=   Triple Whale or our own tracking (own tracking PR 4)
   Saves (each throws ApiError with the server's words, also on a 200 answer that carries { error }):
     saveGoals(brand, before, after)  brand.save per changed brand goal, then rules.save with only the changed keys
     saveHandsOff(brand, on)          a fresh /api/accounts read, then brand.save { id, goals } with every key kept
     saveExpenses(brand, change)      a fresh /api/expenses read, the change, then expenses.save (max 60 lines)
     saveStore(brand, mode)           store.source { act, mode } (the owner only; the worker checks too)
     saveAttr(brand, mode)            attr.save { act, mode } (the owner only; our own tracking waits on the brand's tracking checks)
   AFTER EVERY SAVE what was written is read again with { fresh: true }. write.js empties the memory copies, but the
   saved copy in this browser (IndexedDB) still holds the answer from before the save and the next plain read would
   paint from it: a fresh read replaces both, so the page, goals.js (rules), Home, Ads and the calls read the new
   value at once. The brand list read fresh also goes into the session (goals.js brandRecord reads the session brand). */

import { ApiError, isSample, read } from '../../data.js';
import { load, enc } from '../../reads.js';
import { write } from '../../write.js';
import { setSession, session } from '../../session.js';
import { goalWrites, handsOffBody, nextExpenses, savedNames, merChannelsOf, dailyChannelsOf } from './model.js';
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
export const attrRead = (act, o = {}) => get('/api/attr-source?act=' + enc(act), 'profit', o);
/* Brand settings > Categories (categories7.js): the saved set, and with store the collections and products to pick from */
export const categoriesRead = (act, { store = false, ...o } = {}) => get('/api/product-categories?act=' + enc(act) + (store ? '&store=1' : ''), 'ah', o);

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

/** -> { sent: [names], saved: [plain names] }. A write that fails part way throws with what did save named; the
    brands and rules are read fresh either way once anything went out. */
export async function saveGoals(brand, before, after) {
  const writes = goalWrites(brand.id, before, after);
  const sent = [], saved = [];
  try {
    for (const [name, body] of writes) { await send(name, body); sent.push(name); saved.push(...savedNames(name, body)); }
  } catch (e) {
    if (saved.length) {
      const err = new ApiError(String((e && e.message) || 'No answer from the server.') + ' Saved before it stopped: ' + saved.join(', ') + '. The rest was not saved.', e && e.status, e && e.body);
      err.saved = saved.slice();
      throw err;
    }
    throw e;
  } finally {
    if (sent.length) {
      if (sent.includes('rules.save')) await rulesRead(brand.id, { fresh: true });
      await refreshBrands(brand.id);
    }
  }
  return { sent, saved };
}

/** The brand's "Sales channels that count in MER" (rules doc mer_channels), saved alone; the rules read fresh after,
    so metrics.js merChannelsFor (the same cached read) and every page see the new list at once. */
export async function saveMerChannels(brand, list) {
  try { return await send('rules.save', { act: brand.id, rules: { mer_channels: merChannelsOf(list) } }); }
  finally { await rulesRead(brand.id, { fresh: true }); }
}

/** Brand settings > Buying calls (buying7.js): only the changed keys, then the rules read fresh. */
export async function saveBuying(brand, changes) {
  try { return await send('rules.save', { act: brand.id, rules: changes }); }
  finally { await rulesRead(brand.id, { fresh: true }); }
}

/** The brand's client daily channels (rules doc daily_channels, 2026-12-09), saved alone like mer_channels. */
export async function saveDailyChannels(brand, list) {
  try { return await send('rules.save', { act: brand.id, rules: { daily_channels: dailyChannelsOf(list) || [] } }); }
  finally { await rulesRead(brand.id, { fresh: true }); }
}

export async function saveHandsOff(brand, on) {
  const r = await accountsRead({ fresh: true });
  const row = r.data && (r.data.accounts || []).find(a => a.act_id === brand.id);
  const g = row && row.goals;
  if (!g || typeof g !== 'object' || Array.isArray(g)) throw new ApiError('The brand could not be read fresh, so nothing was saved. Try again.', 0);
  try { await send('brand.save', handsOffBody(brand.id, g, on)); }
  finally { await accountsRead({ fresh: true }); await refreshBrands(brand.id); }
  return { on: !!on };
}

/** change(items) -> items, applied to the list read fresh right before the save (a line a teammate just added stays). */
export async function saveExpenses(brand, change) {
  const r = await expensesRead(brand.id, { fresh: true });
  if (!r.data) throw new ApiError('The cost list could not be read fresh, so nothing was saved. Try again.', 0);
  const items = nextExpenses(r.data.items || [], change);
  try { return await send('expenses.save', { act: brand.id, items }); }
  finally { await expensesRead(brand.id, { fresh: true }); }
}

export async function saveStore(brand, mode) {
  try { return await send('store.source', { act: brand.id, mode }); }
  finally { await storeRead(brand.id, { fresh: true }); }
}

export async function saveAttr(brand, mode) {
  try { return await send('attr.save', { act: brand.id, mode }); }
  finally { await attrRead(brand.id, { fresh: true }); }
}

/** The categories, saved: { act, collections, custom } (categories-model.js bodyOf). The worker reads the picked
    collections' products from the store first, and saves nothing when the store does not answer. */
export async function saveCategories(brand, body) {
  try { return await send('categories.save', body); }
  finally { await categoriesRead(brand.id, { fresh: true }); }
}
