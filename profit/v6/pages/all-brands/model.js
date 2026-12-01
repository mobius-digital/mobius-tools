/* All brands: the pure parts (no DOM, no network; tests/agency.mjs). One row per brand, worst first, a totals
   strip. Every number on a row is a Metric from metrics.js (the same reads as the brand's Home); this file only
   orders them, adds the plain sums for the totals strip and writes the links.
   LOCAL HELPER (listed for the foundation to move into metrics.js): `sumOf` (a plain sum of row values) and
   `ratio` (the totals strip's Store MER as total store sales over total ad spend, both sums of the rows above it). */

import { approvalsHref } from '../approvals/model.js';

const ok = v => v != null && isFinite(v);
const val = m => (m && m.state !== 'error' && m.state !== 'not_connected' && ok(m.value) ? +m.value : null);
export const sumOf = (rows, f) => { let t = 0, any = false; for (const r of rows) { const v = f(r); if (ok(v)) { t += v; any = true; } } return any ? Math.round(t * 100) / 100 : null; };
export const ratio = (a, b) => (ok(a) && ok(b) && b > 0 ? Math.round((a / b) * 100) / 100 : null);

/** Where a brand stands against its MER goal. -> { id, tone, text, rank, gap } (rank 0 is the worst) */
export function standing({ mer, connected, state }) {
  if (!connected) return { id: 'off', tone: 'bad', text: 'Store not connected', rank: 0, gap: null };
  if (state === 'error') return { id: 'error', tone: 'bad', text: 'Could not read', rank: 0, gap: null };
  const v = val(mer), g = mer && mer.goal && ok(mer.goal.value) ? +mer.goal.value : null;
  if (v == null) return { id: 'pending', tone: 'quiet', text: (mer && mer.stateNote) || 'Not synced yet', rank: 2, gap: null };
  if (g == null) return { id: 'nogoal', tone: 'quiet', text: 'No goal set', rank: 2, gap: null };
  const gap = v / g;
  if (gap < 1) return { id: 'under', tone: gap < 0.8 ? 'bad' : 'warn', text: 'Under goal', rank: 1, gap };
  return { id: 'met', tone: 'good', text: 'At or over goal', rank: 3, gap };
}

/** One row per brand. list: [{ brand, today, week, spend, mer }] (Metrics); waiting / changes: counts by brand id. */
export function brandRows(list, { waiting = {}, changes = {} } = {}) {
  const rows = list.map(x => {
    const b = x.brand;
    const conns = Array.isArray(b.connections) ? b.connections : null;
    const connected = !conns || conns.includes('shopify') || conns.includes('triple_whale');
    const st = standing({ mer: x.mer, connected, state: [x.today, x.week, x.spend, x.mer].every(m => m && m.state === 'error') ? 'error' : 'ok' });
    const slug = encodeURIComponent(b.slug);
    return {
      id: b.id, name: b.name, slug: b.slug, color: b.color || null, handsOff: !!b.handsOff, connected,
      salesToday: val(x.today), salesWeek: val(x.week), spend: val(x.spend), mer: val(x.mer),
      goal: x.mer && x.mer.goal && ok(x.mer.goal.value) ? x.mer.goal : null,
      metrics: { today: x.today, week: x.week, spend: x.spend, mer: x.mer },
      status: st, waiting: waiting[b.id] || 0, changes: changes[b.id] || 0,
      href: '#/brand/' + slug + '/home/index',
      waitingHref: approvalsHref('brand=' + slug),
      changesHref: '#/agency/all/changes/index?brand=' + slug,
    };
  });
  /* worst first: not connected or unread, then under goal (furthest under first), then no number or no goal, then
     at goal (closest to the line first); ties by name */
  return rows.sort((a, b) => a.status.rank - b.status.rank || (a.status.gap ?? 9) - (b.status.gap ?? 9) || String(a.name).localeCompare(String(b.name)));
}

/** The totals strip: each figure is the sum of the rows (Store MER: those two sums divided). */
export function totalsOf(rows) {
  const salesWeek = sumOf(rows, r => r.salesWeek), spend = sumOf(rows, r => r.spend);
  return {
    brands: rows.length,
    salesToday: sumOf(rows, r => r.salesToday), salesWeek, spend, mer: ratio(salesWeek, spend),
    under: rows.filter(r => r.status.id === 'under').length,
    waiting: rows.reduce((t, r) => t + (r.waiting || 0), 0), changes: rows.reduce((t, r) => t + (r.changes || 0), 0),
    waitingHref: approvalsHref(''), changesHref: '#/agency/all/changes/index',
  };
}
/** Changes per brand id from metrics.changes('all', win).rows. */
export const changesByBrand = rows => { const out = {}; for (const r of rows || []) if (r && r.brandId) out[r.brandId] = (out[r.brandId] || 0) + 1; return out; };
