/* What a page tells the top bar about its reads (setHead sources: the new look's Refresh dot and its tooltip). One rule
   for every page, so a late read is never shown green:
     'error'  a read failed (or the page says the source failed, e.g. a Trybe sync that did not go through)
     'stale'  its oldest read is past the source's shelf life
     'pending' no read time came back at all (never read)
     'ok'     otherwise
   A read that says the source is not connected (no key) is not late: it is left out, and a source with only such
   reads is left out. Pure: tests/globals-v7.mjs and tests/attrbar.mjs run it.
     headSource({ id, name, asOf, error, shelf, now })        -> { id, name, asOf, state }
     headSources(groups, { now, shelf, noKey })               -> [{ id, name, asOf, state }]
       groups: [{ id, name, reads: [{ asOf, error }], shelf?, error? }] */

/** How long a read stays current, by what refreshes it. */
export const SHELF = {
  live: 15 * 60e3,          // reads the worker keeps minutes (Klaviyo, Triple Whale, Stripe, the sale day)
  hourly: 3 * 3600e3,       // synced about every hour (the photo folder, Trybe)
  nightly: 26 * 3600e3,     // made once a night (Meta ad rows, the ad tag check)
};

const ms = v => { if (v == null || v === '') return null; const n = typeof v === 'number' ? v : Date.parse(v); return isFinite(n) ? n : isFinite(+v) ? +v : null; };

/** One source from one read time. */
export function headSource({ id, name, asOf, error = null, shelf = SHELF.live, now = Date.now() } = {}) {
  const t = ms(asOf);
  const state = error ? 'error' : t == null ? 'pending' : now - t > shelf ? 'stale' : 'ok';
  return { id, name, asOf: t, state };
}

/** Several sources, each from the oldest of its reads. */
export function headSources(groups, { now = Date.now(), shelf = SHELF.live, noKey = () => false } = {}) {
  return (groups || []).map(g => {
    const all = (g.reads || []).filter(Boolean);
    const rs = all.filter(r => !(r.error && noKey(r.error)));
    if (!rs.length && !g.error) return null;   // no read, or not connected: nothing late to say
    const ts = rs.map(r => ms(r.asOf)).filter(t => t != null);
    const asOf = ts.length ? Math.min(...ts) : null;
    const s = headSource({ id: g.id, name: g.name, asOf, error: g.error || (rs.some(r => r.error) ? 'failed' : null), shelf: g.shelf || shelf, now });
    return s;
  }).filter(Boolean);
}

/** The page's newest-of-oldest time for setHead's asOf (ISO), or null. */
export const headAsOf = list => { const t = (list || []).map(x => x.asOf).filter(x => x != null); return t.length ? new Date(Math.min(...t)).toISOString() : null; };
