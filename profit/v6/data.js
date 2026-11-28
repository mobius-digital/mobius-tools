/* Reading data. v6 is READ ONLY against the live workers.
     read()        the only network door: a GET to a worker with the stored session token. There is no method
                   option; passing method or body throws. Sample mode answers from fixtures and calls nothing.
     cached()      paint from the last saved copy at once, refresh behind (IndexedDB 'lx6', memory fallback)
     fixture()     a sample file under pages/_sample/
     settingNow / saveSetting   this person's own settings, in this browser only (lx6_set|<email>)
     announce / onAnnounce      tell the other open tabs (BroadcastChannel 'lx6')
   Runs in node for tests: setReader(fn) swaps the door for a function, and nothing touches the DOM. */

import { workers, token, SAMPLE, LS6 } from './config.js';
import { tryEngine } from './engine.js';

export { SAMPLE };
const hasWin = typeof window !== 'undefined';

export class ApiError extends Error {
  constructor(message, status, body = null) { super(message); this.status = status; this.body = body; }
}

/* ---------- sample routes ---------- */
/* path (no query) + worker -> fixture name. `pick` chooses by a query value; `byAct` trims an answer that
   lists many brands to the one asked for (as the worker does); `variants` names a brand's own file. */
export const ROUTE_FIXTURES = [
  { worker: 'ah', path: '/api/me', fixture: 'me' },
  { worker: 'ah', path: '/api/brands', fixture: 'brands' },
  { worker: 'ah', path: '/api/settings', fixture: 'settings' },
  { worker: 'profit', path: '/api/overview', fixture: 'overview', byAct: true },
  { worker: 'profit', path: '/api/client', fixture: 'client', byAct: true, variants: { brand_copper_kettle_pets: 'client-copper-kettle' } },
  { worker: 'profit', path: '/api/hub/store', fixture: 'hub-store', byAct: true },
  { worker: 'profit', path: '/api/hub/paid', fixture: q => 'hub-paid-' + (q.get('platform') || 'all'), byAct: true, known: ['hub-paid-all', 'hub-paid-meta', 'hub-paid-google'] },
  { worker: 'profit', path: '/api/hub/creative', fixture: 'hub-creative', byAct: true },
  { worker: 'profit', path: '/api/hub/ad-days', fixture: 'ad-days', byAct: true },
  { worker: 'profit', path: '/api/hub/orders', fixture: 'hub-orders', byAct: true },
  { worker: 'profit', path: '/api/hub/live', fixture: 'hub-live', byAct: true },
  { worker: 'profit', path: '/api/season/war', fixture: 'season-war', byAct: true },
  { worker: 'profit', path: '/api/brand/rules', fixture: 'brand-rules', byAct: true },
  { worker: 'ah', path: '/api/buyer-list', fixture: 'buyer-list', byAct: true },
  { worker: 'ah', path: '/api/standing', fixture: 'standing', byAct: true },
  { worker: 'ah', path: '/api/activities', fixture: 'activities', byAct: true },
  { worker: 'ah', path: '/api/google/ads', fixture: 'google-ads', byAct: true },
  { worker: 'engine', path: '/v1/metrics/definitions', fixture: 'definitions' },
];

/** The fixture for a path: { name, act } or null when the path has none (sample mode then throws). */
export function fixtureFor(path, worker = 'profit') {
  const [p, qs] = String(path).split('?');
  const q = new URLSearchParams(qs || '');
  const r = ROUTE_FIXTURES.find(x => x.path === p.replace(/\/+$/, '') && x.worker === (worker === 'ah' ? 'ah' : worker === 'engine' ? 'engine' : 'profit'));
  if (!r) return null;
  let name = typeof r.fixture === 'function' ? r.fixture(q) : r.fixture;
  if (r.known && !r.known.includes(name)) return null;
  const act = q.get('act');
  if (r.variants && act && r.variants[act]) name = r.variants[act];
  return { name, act: r.byAct && act && act !== 'all' ? act : null, model: q.get('model') || null, from: q.get('from'), to: q.get('to') };
}

/** The platform's own model, as the server answers model=platform: revenue and purchases become the
    platform's count everywhere in the answer (rows, series, prev blocks). Fixtures keep both side by side. */
export function asModel(json, model) {
  if (model !== 'platform' || !json || typeof json !== 'object') return json;
  const walk = v => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== 'object') return v;
    const o = {};
    for (const k of Object.keys(v)) o[k] = walk(v[k]);
    if ('platform_revenue' in v) o.revenue = v.platform_revenue;
    if ('platform_purchases' in v) o.purchases = v.platform_purchases;
    return o;
  };
  return walk(json);
}
/** A fixture answer as the worker would give it: one brand, under the model asked for. */
export const shapeSample = (json, f) => asModel(asWindow(trimToAct(json, f.act), f), f.model);
/** A fixture with `_windows` ({ 'from..to': { from, to, totals, rows } }) answers those windows from its own block,
    as the worker answers a second read for a compare window. Fixture only; the worker sends no such key. */
function asWindow(json, f) {
  if (!json || typeof json !== 'object' || !json._windows) return json;
  const { _windows, ...rest } = json;
  const w = f && f.from && f.to ? _windows[f.from + '..' + f.to] : null;
  return w ? { ...rest, ...w } : rest;
}

/** Trim an answer to one brand, the way the worker answers for one act. A single brand answer for another
    brand comes back as an empty answer for that brand (so the screen shows pending, never another brand's numbers). */
export function trimToAct(json, act) {
  if (!act || !json || typeof json !== 'object') return json;
  const own = r => r && (r.act_id === act || r.id === act);
  const out = { ...json };
  let touched = false;
  for (const k of ['accounts', 'brands', 'rows', 'quiet', 'ads']) {
    if (Array.isArray(out[k]) && out[k].length && out[k].some(r => r && 'act_id' in r)) { out[k] = out[k].filter(own); touched = true; }
  }
  if (out.standing && Array.isArray(out.standing.brands)) { out.standing = { ...out.standing, brands: out.standing.brands.filter(own) }; touched = true; }
  if (out.account && out.account.act_id && out.account.act_id !== act) return { account: { act_id: act }, rows: [], totals: null, empty: true };
  if (!touched && out.act_id && out.act_id !== act) return { act_id: act, empty: true };
  if (out.act && out.act !== act && !touched) return { act, empty: true };
  return out;
}

/* ---------- the reader (swappable for tests) ---------- */
let READER = null, READER_SAMPLE = false;
/** Tests: setReader((path, { worker }) => json). { sample: true } makes the layer treat it as sample data. */
export function setReader(fn, { sample = false } = {}) { READER = fn; READER_SAMPLE = !!fn && sample; resetCache(); }
/** True when the numbers come from fixtures (sample mode or a sample reader in a test). */
export const isSample = () => SAMPLE || READER_SAMPLE;

const BASE = typeof import.meta !== 'undefined' ? new URL('./', import.meta.url) : null;
const FIXTURE_MEM = new Map();
/** fixture('overview') reads pages/_sample/overview.json. Static files only, never an API. */
export async function fixture(name) {
  if (!FIXTURE_MEM.has(name)) {
    FIXTURE_MEM.set(name, (async () => {
      const url = new URL('pages/_sample/' + name + '.json', BASE);
      if (url.protocol === 'file:') {
        const fs = await import('node:fs/promises');
        return JSON.parse(await fs.readFile(url, 'utf8'));
      }
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('No sample file at pages/_sample/' + name + '.json');
      return res.json();
    })().catch(e => { FIXTURE_MEM.delete(name); throw e; }));
  }
  return structuredClone(await FIXTURE_MEM.get(name));
}

const wait = ms => new Promise(r => setTimeout(r, ms));
async function sampleRead(path, worker) {
  const f = fixtureFor(path, worker);
  if (!f) throw new ApiError('No sample fixture for ' + worker + ' ' + path, 0);
  await wait(150);
  return shapeSample(await fixture(f.name), f);
}

/** The one network door. GET only. */
export async function read(path, opts = {}) {
  if (opts && typeof opts === 'object' && ('method' in opts || 'body' in opts)) throw new ApiError('v6 is read only', 0);
  const { worker = 'profit', signal } = opts || {};
  if (READER) return READER(path, { worker });
  if (SAMPLE) return sampleRead(path, worker);
  const which = worker === 'ah' ? 'ah' : worker === 'engine' ? 'engine' : 'profit';
  const init = { signal, headers: { Authorization: 'Bearer ' + token() } };
  if (which !== 'engine') {
    const eng = await tryEngine(which, path, init);
    if (eng && eng.ok) return eng.json;
  }
  const res = await fetch(workers()[which] + path, init);
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && hasWin) window.dispatchEvent(new CustomEvent('lx:unauthorized'));
    throw new ApiError(j.error || 'HTTP ' + res.status, res.status, j);
  }
  return j;
}

/* ---------- the saved copy ---------- */
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise(resolve => {
    if (isSample() || typeof indexedDB === 'undefined') return resolve(null);
    setTimeout(() => resolve(null), 600);
    try {
      const req = indexedDB.open(LS6.db, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('pages');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbp;
}
const MEM = new Map();
function idb(mode, fn) {
  return db().then(d => d ? new Promise(resolve => {
    setTimeout(() => resolve(undefined), 600);
    try {
      const tx = d.transaction('pages', mode);
      const r = fn(tx.objectStore('pages'));
      tx.oncomplete = () => resolve(r ? r.result : undefined);
      tx.onerror = tx.onabort = () => resolve(undefined);
    } catch { resolve(undefined); }
  }) : undefined);
}

let USER = 'anon';
/** Saved copies and settings are stamped with the signed in person. */
export function setUser(email) { USER = (email || 'anon').toLowerCase(); }
const full = key => (isSample() ? 'sample' : USER) + '|' + key;

export async function getSaved(key) {
  const k = full(key);
  if (MEM.has(k)) return MEM.get(k);
  const v = await idb('readonly', s => s.get(k));
  if (v) MEM.set(k, v);
  return v || null;
}
export async function putSaved(key, data) {
  const rec = { data, asOf: Date.now() };
  MEM.set(full(key), rec);
  await idb('readwrite', s => s.put(rec, full(key)));
  return rec;
}
/** Wipe every saved copy (sign out). */
export async function wipeSaved() { MEM.clear(); await idb('readwrite', s => s.clear()); }
/** Forget the memory copies (tests, and a hard refresh). */
export function resetCache() { MEM.clear(); INFLIGHT.clear(); }

const INFLIGHT = new Map();
/** Stale while revalidate, the same contract as v5:
    const { data, asOf, fresh } = await cached(key, fetcher, onFresh, { maxAge })
    The saved copy comes back at once and is refreshed behind when older than maxAge; onFresh({ data, asOf })
    is called when the new answer differs. With no saved copy it waits for the fetcher. */
export async function cached(key, fetcher, onFresh, { maxAge = 20e3 } = {}) {
  const saved = await getSaved(key);
  const refresh = () => {
    const k = full(key);
    if (!INFLIGHT.has(k)) INFLIGHT.set(k, Promise.resolve().then(fetcher).then(data => putSaved(key, data)).finally(() => INFLIGHT.delete(k)));
    return INFLIGHT.get(k);
  };
  if (!saved) { const rec = await refresh(); return { data: rec.data, asOf: rec.asOf, fresh: true }; }
  if (Date.now() - saved.asOf > maxAge) {
    refresh().then(rec => { if (onFresh && JSON.stringify(rec.data) !== JSON.stringify(saved.data)) onFresh({ data: rec.data, asOf: rec.asOf, fresh: true }); },
      e => { if (onFresh && onFresh.error) onFresh.error(e); });
  }
  return { data: saved.data, asOf: saved.asOf, fresh: false };
}

/* ---------- other tabs ---------- */
let bc = null;
if (hasWin) { try { bc = new BroadcastChannel(LS6.channel); } catch {} }
const LOCAL_FNS = new Set();
export function announce(what) {
  const msg = { what, at: Date.now() };
  try { bc && bc.postMessage(msg); } catch {}
  LOCAL_FNS.forEach(fn => { try { fn(msg); } catch {} });
}
/** fn({ what, at }) for a change in this tab or another. Returns an unsubscribe. */
export function onAnnounce(fn) {
  LOCAL_FNS.add(fn);
  const h = e => fn(e.data);
  if (bc) bc.addEventListener('message', h);
  return () => { LOCAL_FNS.delete(fn); if (bc) bc.removeEventListener('message', h); };
}

/* ---------- settings: this person, this browser ---------- */
const MEMSTORE = new Map();
const store = {
  get: k => { try { if (typeof localStorage !== 'undefined') return localStorage.getItem(k); } catch {} return MEMSTORE.has(k) ? MEMSTORE.get(k) : null; },
  set: k => v => { try { if (typeof localStorage !== 'undefined') { localStorage.setItem(k, v); return; } } catch {} MEMSTORE.set(k, v); },
};
const localKey = () => LS6.set + '|' + (isSample() ? 'sample' : USER);
function localAll() { try { return JSON.parse(store.get(localKey()) || '{}') || {}; } catch { return {}; } }

/** The value now, or the fallback. */
export function settingNow(key, fallback) { const v = localAll()[key]; return v === undefined ? fallback : v; }
/** Saves in this browser only (v6 sends nothing to a worker), announces 'setting:<key>' and returns the value. */
export function saveSetting(key, value) {
  const all = localAll();
  if (value === undefined || value === null) delete all[key]; else all[key] = value;
  store.set(localKey())(JSON.stringify(all));
  announce('setting:' + key);
  return value;
}
