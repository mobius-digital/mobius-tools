/* Page state in the address, after '?' in the hash, so a shared link opens the same cut:
     #/brand/northlake-golf/ads/meta?by=campaign&cmp=week&panel=store_mer
   Keys: by (breakdown), cmp (compare), cf / ct (custom compare dates), panel (an open metric panel), view (a saved
   table view), plus anything a page adds. Pure parts (parseCross, crossToQuery, compareFor) run in node for tests.
   setQuery uses replaceState (no new history entry, no page redraw) and fires 'lx:query'. */

/** Every breakdown the kit offers. `needs` names what the metrics layer must hand the control for it to show:
    a page passes the ids it can serve (metrics.js breakdown keys) and the picker lists only those. */
export const BREAKDOWNS = [
  { id: 'none', label: 'No breakdown', group: 'Total' },
  { id: 'platform', label: 'Platform', group: 'Ads' },
  { id: 'campaign', label: 'Campaign', group: 'Ads' },
  { id: 'adset', label: 'Ad set', group: 'Ads' },
  { id: 'ad', label: 'Ad', group: 'Ads' },
  { id: 'channel', label: 'Channel', group: 'Store' },
  { id: 'product', label: 'Product', group: 'Store' },
  { id: 'newret', label: 'New vs returning', group: 'Store' },
  { id: 'day', label: 'Day', group: 'Time' },
  { id: 'week', label: 'Week', group: 'Time' },
  { id: 'month', label: 'Month', group: 'Time' },
  { id: 'hour', label: 'Hour', group: 'Time' },
];
/** Compare kinds. 'previous' and 'year' map onto window.js compareWindow; 'week' is the same day (or same hours)
    a week back; 'custom' carries its own dates. */
export const COMPARES = [
  { id: 'none', label: 'No compare' },
  { id: 'previous', label: 'Previous period' },
  { id: 'week', label: 'Same day last week' },
  { id: 'year', label: 'Last year' },
  { id: 'custom', label: 'Custom dates' },
];
const BY = new Set(BREAKDOWNS.map(b => b.id));
const CMP = new Set(COMPARES.map(c => c.id));
const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** Read a query string ('by=campaign&cmp=week') into the cross-analysis state. Unknown values fall back. */
export function parseCross(qs, dflt = {}) {
  const q = new URLSearchParams(String(qs || '').replace(/^\?/, ''));
  const by = BY.has(q.get('by')) ? q.get('by') : (dflt.by || 'none');
  let cmp = CMP.has(q.get('cmp')) ? q.get('cmp') : (dflt.cmp || 'none');
  const cf = q.get('cf'), ct = q.get('ct');
  const custom = cmp === 'custom' && YMD.test(cf || '') && YMD.test(ct || '') && cf <= ct ? { from: cf, to: ct } : null;
  if (cmp === 'custom' && !custom) cmp = dflt.cmp && dflt.cmp !== 'custom' ? dflt.cmp : 'none';
  return { by, cmp, custom, panel: q.get('panel') || null, view: q.get('view') || null };
}
/** The cross state back to a query string. Defaults are left out so links stay short; other keys are kept. */
export function crossToQuery(state = {}, keep = '') {
  const q = new URLSearchParams(String(keep || '').replace(/^\?/, ''));
  const put = (k, v, skip) => { if (v == null || v === '' || v === skip) q.delete(k); else q.set(k, v); };
  if ('by' in state) put('by', state.by, 'none');
  if ('cmp' in state) put('cmp', state.cmp, 'none');
  if ('cmp' in state || 'custom' in state) {
    const c = state.cmp === 'custom' && state.custom ? state.custom : null;
    put('cf', c && c.from); put('ct', c && c.to);
  }
  if ('panel' in state) put('panel', state.panel);
  if ('view' in state) put('view', state.view);
  return q.toString();
}

const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const span = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5) + 1;
/** The compare window for a window { from, to } and a cross state. Same length as the window for previous;
    7 days back for week; one year back for year; the typed dates for custom. null for none. */
export function compareFor(win, state) {
  if (!win || !win.from || !win.to || !state || state.cmp === 'none') return null;
  if (state.cmp === 'custom') return state.custom ? { kind: 'custom', ...state.custom } : null;
  if (state.cmp === 'week') return { kind: 'week', from: addDays(win.from, -7), to: addDays(win.to, -7) };
  if (state.cmp === 'year') { const y = s => (+s.slice(0, 4) - 1) + s.slice(4); const fix = s => (s.slice(5) === '02-29' ? s.slice(0, 5) + '02-28' : s); return { kind: 'year', from: fix(y(win.from)), to: fix(y(win.to)) }; }
  const n = span(win.from, win.to);
  return { kind: 'previous', from: addDays(win.from, -n), to: addDays(win.from, -1) };
}

/* ---------- the browser side ---------- */
const hasWin = typeof window !== 'undefined' && typeof location !== 'undefined';
/** The query part of the hash now. */
export const queryNow = () => (hasWin ? String(location.hash).split('?')[1] || '' : '');
/** The cross state in the address now. */
export const crossNow = dflt => parseCross(queryNow(), dflt);
/** Merge a patch into the address (replaceState) and fire lx:query with the new state. */
export function setQuery(patch) {
  if (!hasWin) return '';
  const [path] = String(location.hash || '#/').split('?');
  const next = crossToQuery(patch, queryNow());
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (next ? '?' + next : '')); } catch {}
  try { window.dispatchEvent(new CustomEvent('lx:query', { detail: parseCross(next) })); } catch {}
  return next;
}
/** fn(state) whenever the address state changes. Returns an unsubscribe. */
export function onQuery(fn) {
  if (!hasWin) return () => {};
  const h = () => fn(crossNow());
  window.addEventListener('lx:query', h);
  return () => window.removeEventListener('lx:query', h);
}
