/* The read cache (Cole 11-30, fix 3: speed). Every GET answer is kept for the browser session, keyed by the whole
   read (who, which worker, the path with its brand and dates), so a page drawn once draws again at once, a reload
   included, while a quiet refresh runs behind.
     tiers        memory (the answer itself, newest 400), then sessionStorage (JSON, one answer up to 1.5M characters,
                  3M in all, oldest out first). An answer too big for sessionStorage stays in memory only.
     get()        stale while revalidate: a kept answer comes back at once; older than maxAge it is read again behind
                  and onChange(key, rec) runs only when the new answer differs. Nothing kept (or wait: true): it waits.
     errors       never kept. A failed refresh behind leaves the kept answer as it is.
     prefetchPlan the reads a page just made for its window, moved to other windows (Today, Yesterday, 7 and 30 days).
   No network here: the reader is passed in (data.js read() is the only door). Runs in node for tests. */

export const LIMITS = { entryChars: 1.5e6, sessionChars: 3e6, memEntries: 400, maxStale: 6 * 3600e3 };
const PREFIX = 'lx6_rc|', INDEX = 'lx6_rc_idx';

/** A short signature of an answer's text (FNV-1a and the length): two answers differ when their signatures do. */
export function signature(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36) + '.' + text.length;
}

function sessionStore() {
  try { if (typeof sessionStorage !== 'undefined') { sessionStorage.getItem(INDEX); return sessionStorage; } } catch {}
  return null;
}

/** createCache({ storage, now, limits }): storage is a Storage-like object (getItem, setItem, removeItem) or null. */
export function createCache({ storage = sessionStore(), now = () => Date.now(), limits = LIMITS } = {}) {
  const L = { ...LIMITS, ...limits };
  const mem = new Map();          // key -> { data, asOf, sig }
  const inflight = new Map();     // key -> Promise<{ rec, changed }>
  let index = null;               // key -> { n: characters, t: asOf } of what sessionStorage holds

  const idx = () => {
    if (index) return index;
    index = {};
    if (storage) { try { index = JSON.parse(storage.getItem(INDEX) || '{}') || {}; } catch { index = {}; } }
    return index;
  };
  const saveIdx = () => { if (storage) { try { storage.setItem(INDEX, JSON.stringify(idx())); } catch {} } };
  const used = () => Object.values(idx()).reduce((t, x) => t + (x.n || 0), 0);
  const drop = key => { if (!storage) return; try { storage.removeItem(PREFIX + key); } catch {} delete idx()[key]; };
  /* oldest out until `need` more characters fit */
  const evict = need => {
    const keys = Object.keys(idx()).sort((a, b) => idx()[a].t - idx()[b].t);
    while (keys.length && used() + need > L.sessionChars) drop(keys.shift());
  };
  const memSet = (key, rec) => {
    mem.delete(key); mem.set(key, rec);
    while (mem.size > L.memEntries) mem.delete(mem.keys().next().value);
  };

  function persist(key, rec, text) {
    if (!storage) return false;
    if (text.length > L.entryChars) { drop(key); saveIdx(); return false; }
    const body = '{"asOf":' + rec.asOf + ',"sig":' + JSON.stringify(rec.sig) + ',"data":' + text + '}';
    drop(key);
    evict(body.length);
    for (let tries = 0; tries < 4; tries++) {
      try { storage.setItem(PREFIX + key, body); idx()[key] = { n: body.length, t: rec.asOf }; saveIdx(); return true; }
      catch {
        /* the browser's own limit: make room and try again, then give up (memory still holds it) */
        const keys = Object.keys(idx()).sort((a, b) => idx()[a].t - idx()[b].t);
        if (!keys.length) break;
        for (let i = 0; i < Math.max(1, Math.ceil(keys.length / 4)); i++) drop(keys[i]);
      }
    }
    saveIdx();
    return false;
  }

  /** The kept answer for a key, or null. A sessionStorage answer is brought back into memory. */
  function peek(key) {
    if (mem.has(key)) { const r = mem.get(key); memSet(key, r); return r; }
    if (!storage || !idx()[key]) return null;
    try {
      const raw = storage.getItem(PREFIX + key);
      if (!raw) { drop(key); return null; }
      const r = JSON.parse(raw);
      if (!r || typeof r.asOf !== 'number') return null;
      memSet(key, r);
      return r;
    } catch { drop(key); return null; }
  }

  /** Keep an answer. -> { rec, changed } (changed: there was no kept answer, or it differs). */
  function put(key, data, { asOf = now(), persist: keep = true } = {}) {
    const before = peek(key);
    let text = null;
    try { text = JSON.stringify(data); } catch {}
    if (text === undefined || text === null) return { rec: { data, asOf, sig: null }, changed: true };
    const rec = { data, asOf, sig: signature(text) };
    memSet(key, rec);
    if (keep) persist(key, rec, text);
    return { rec, changed: !before || before.sig !== rec.sig };
  }

  /** Read once (shared by everyone asking for the same key at the same time) and keep the answer. Errors are thrown
      and never kept. */
  function fetchInto(key, fetcher, opts = {}) {
    if (inflight.has(key)) return inflight.get(key);
    const p = Promise.resolve().then(fetcher).then(data => put(key, data, opts)).finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  }

  /** Stale while revalidate. -> { data, asOf, sig, cached } */
  async function get(key, fetcher, { maxAge = 30e3, maxStale = L.maxStale, wait = false, persist: keep = true, onChange = null, seed = null } = {}) {
    let hit = wait ? null : peek(key);
    if (!hit && !wait && seed) {
      /* a slower saved copy (data.js: the IndexedDB copy from an earlier visit) */
      let s = null; try { s = await seed(); } catch {}
      if (s && typeof s.asOf === 'number' && now() - s.asOf <= maxStale) hit = put(key, s.data, { asOf: s.asOf, persist: keep }).rec;
    }
    if (hit && now() - hit.asOf <= maxStale) {
      if (now() - hit.asOf > maxAge) {
        fetchInto(key, fetcher, { persist: keep }).then(({ rec, changed }) => { if (changed && onChange) onChange(key, rec); }, () => {});
      }
      return { ...hit, cached: true };
    }
    const { rec } = await fetchInto(key, fetcher, { persist: keep });
    return { ...rec, cached: false };
  }

  /** True when a kept answer is younger than maxAge (or a read for it is on the way). */
  const fresh = (key, maxAge) => inflight.has(key) || (() => { const r = peek(key); return !!r && now() - r.asOf <= maxAge; })();

  function clear() {
    mem.clear(); inflight.clear();
    if (storage) { for (const k of Object.keys(idx())) { try { storage.removeItem(PREFIX + k); } catch {} } try { storage.removeItem(INDEX); } catch {} }
    index = {};
  }

  return { get, peek, put, fetchInto, fresh, clear, inflightCount: () => inflight.size, size: () => ({ mem: mem.size, session: Object.keys(idx()).length, chars: used() }) };
}

/* ---------- prefetch ---------- */

/* Only the store and paid reads are read ahead: they are the page's numbers and cheap for the workers. Never the
   Google Ads API (a daily quota), the change log, or anything that is not a GET of the profit worker. */
export const PREFETCH_READS = /^\/api\/(client|hub\/store|hub\/paid|hub\/creative|overview)$/;
export const PREFETCH_PRESETS = ['today', 'yesterday', '7d', '30d'];

const param = (path, k) => { const m = String(path).match(new RegExp('[?&]' + k + '=([^&]*)')); return m ? decodeURIComponent(m[1]) : null; };
const swap = (path, from, to) => String(path).replace(/([?&])from=[^&]*/, '$1from=' + from).replace(/([?&])to=[^&]*/, '$1to=' + to);

/** The reads to make ahead of time.
    recent:  [{ worker, path }] the reads the page on screen made (cache hits included)
    brandId: the brand on screen (only its reads move)
    cur:     { from, to, cmp: { from, to } | null } the window on screen and its compare window
    targets: [{ id, from, to, cmp: { from, to } | null }] in order (Today, Yesterday, 7 days, 30 days)
    -> [{ worker, path, target }] with the dates swapped in, in target order, no repeats, never the window on screen. */
export function prefetchPlan({ recent = [], brandId, cur, targets = [] }) {
  if (!brandId || !cur || !cur.from || !cur.to) return [];
  const seen = new Set(), out = [];
  const mine = recent.filter(r => r && (r.worker || 'profit') === 'profit' && PREFETCH_READS.test(String(r.path).split('?')[0]) && param(r.path, 'act') === brandId);
  for (const t of targets) {
    if (!t || !t.from || !t.to || (t.from === cur.from && t.to === cur.to)) continue;
    for (const r of mine) {
      const f = param(r.path, 'from'), to = param(r.path, 'to');
      let next = null;
      if (f === cur.from && to === cur.to) next = swap(r.path, t.from, t.to);
      else if (cur.cmp && t.cmp && f === cur.cmp.from && to === cur.cmp.to) next = swap(r.path, t.cmp.from, t.cmp.to);
      if (!next || seen.has(next)) continue;
      seen.add(next);
      out.push({ worker: 'profit', path: next, target: t.id });
    }
  }
  return out;
}

/** Run jobs a few at a time when the browser is idle. job(signal) -> Promise. Stops when the signal aborts.
    -> Promise<{ done, failed, skipped }> */
export async function runIdle(jobs, { concurrency = 2, signal = null, idle = defaultIdle } = {}) {
  const stats = { done: 0, failed: 0, skipped: 0 };
  let i = 0;
  const lane = async () => {
    while (i < jobs.length) {
      if (signal && signal.aborted) { stats.skipped += jobs.length - i; i = jobs.length; return; }
      const job = jobs[i++];
      await idle();
      if (signal && signal.aborted) { stats.skipped++; continue; }
      try { const r = await job(signal); if (r === 'skip') stats.skipped++; else stats.done++; } catch { stats.failed++; }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, lane));
  return stats;
}
function defaultIdle() {
  return new Promise(r => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => r(), { timeout: 2000 });
    else setTimeout(r, 0);
  });
}
