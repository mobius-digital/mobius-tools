/* All brands: the pure parts (no DOM, no network; tests/agency.mjs). One row per brand, worst first. Every number
   on a row is a Metric from metrics.js (the same reads as the brand's Home) and the totals strip is metrics.js
   'all' Metrics (reads.js); this file works out no number. Goal standing is metrics.goalStatus; this file only
   orders the rows and writes the links. */

import { goalStatus } from '../../metrics.js';
import { linkFor, approvalsHref } from '../approvals/model.js';

const ok = v => v != null && isFinite(v);
const val = m => (m && m.state !== 'error' && m.state !== 'not_connected' && ok(m.value) ? +m.value : null);

/** The agency Changes page (A1's), or the v5 one until it is built. No ?brand= (A1 does not promise to read it). */
export const changesHref = () => linkFor('changes/index', { v6: '#/agency/all/changes/index', v5: '#/agency/all/a-platforms/changes' });

/** Where a brand stands against its MER goal (metrics.goalStatus). -> { id, tone, text, rank } (rank 0 is worst) */
export function standing({ mer, connected, state }) {
  if (!connected) return { id: 'off', tone: 'bad', text: 'Store not connected', rank: 0 };
  if (state === 'error') return { id: 'error', tone: 'bad', text: 'Could not read', rank: 0 };
  const v = val(mer), g = mer && mer.goal && ok(mer.goal.value) ? +mer.goal.value : null;
  if (v == null) return { id: 'pending', tone: 'quiet', text: (mer && mer.stateNote) || 'Not synced yet', rank: 2 };
  const s = goalStatus(v, g, 'up');
  if (s == null) return { id: 'nogoal', tone: 'quiet', text: 'No goal set', rank: 2 };
  return s === 'under' ? { id: 'under', tone: 'warn', text: 'Under goal', rank: 1 } : { id: 'met', tone: 'good', text: 'At or over goal', rank: 3 };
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
      mer: val(x.mer), goal: x.mer && x.mer.goal && ok(x.mer.goal.value) ? x.mer.goal : null,
      metrics: { today: x.today, week: x.week, spend: x.spend, mer: x.mer },
      status: st, waiting: waiting[b.id] || 0, changes: changes[b.id] || 0,
      href: '#/brand/' + slug + '/home/index',
      waitingHref: approvalsHref('brand=' + slug),
      changesHref: changesHref(),
    };
  });
  /* worst first: not connected or unread, then under goal, then no number or no goal, then at goal; ties by name */
  return rows.sort((a, b) => a.status.rank - b.status.rank || String(a.name).localeCompare(String(b.name)));
}
/** Brands whose own row has a number that is not ok (not read, not synced, not connected, stale): the strip names
    them, so the gap between the totals (one agency read) and the rows below is explained. */
const FINE = new Set(['ok', 'partial_day']);
export const unread = rows => rows.filter(r => ['today', 'week', 'spend', 'mer'].some(k => { const m = r.metrics[k]; return !m || !FINE.has(m.state); })).map(r => r.name);
/** Changes per brand id from metrics.changes('all', win).rows. */
export const changesByBrand = rows => { const out = {}; for (const r of rows || []) if (r && r.brandId) out[r.brandId] = (out[r.brandId] || 0) + 1; return out; };
