/* Changes: the reads (GET only, through metrics.js changes() and reads.js load()).
     team, one brand or all   ah GET /api/activities?act=<brand id|all>&from=&to=&limit=2000 (metrics.changes)
     a client                 ah GET /api/ad-updates?act=&from=&to= (only changes with a line written for the client)
   The window is the date bar's dates, exactly (audit 12-06: the bar said Nov 29 to Dec 5 while the list opened on Dec 6
   and the tiles counted it too). A change made this morning shows when the date bar includes today. throughToday is
   kept for callers that want the old reach. A launch (many new ads in one minute) is one row (model.js groupLaunches).
   Sample mode: the fixture log plus the changes made in this tab (pages/ads/write-sample.js sampleLog). */

import { isSample } from '../../data.js';
import { load, enc } from '../../reads.js';
import { changes } from '../../metrics.js';
import { session } from '../../session.js';
import { localDate, addDays, DEFAULT_TZ } from '../../window.js';
import { sampleLog } from '../ads/write-sample.js';
import { fromRaw, teamRows, agencyRows, clientRows, fromUpdates, groupLaunches } from './model.js';

/** The window with its end moved to today when it ends earlier. */
export function throughToday(win, tz, now = Date.now()) {
  const t = localDate(tz || DEFAULT_TZ, now);
  return win && win.to && win.to < t ? { ...win, to: t } : win;
}

/** -> { rows, other, state, stateNote, asOf, window, client, agency, capped } */
export async function changesFor(brand, win, { client = false, now = Date.now() } = {}) {
  const tz = (brand && brand.tz) || DEFAULT_TZ;
  const w = win;
  const base = { window: w, client, agency: !brand, other: 0, capped: false };
  if (client && brand && !isSample()) {
    const r = await load(`/api/ad-updates?act=${enc(brand.id)}&from=${w.from}&to=${addDays(w.to, 1)}T14:00:00`, 'ah', { maxAge: 60e3 });
    if (!r.data) return { ...base, rows: [], state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'No answer', asOf: null };
    return { ...base, rows: fromUpdates(r.data.changes || []), state: 'ok', stateNote: null, asOf: r.asOf ? new Date(r.asOf).toISOString() : null };
  }
  const m = await changes(brand || 'all', w);
  let raw = m.rows || [];
  if (isSample()) {
    const mine = sampleLog().filter(a => !brand || a.act_id === brand.id).map(fromRaw)
      .filter(a => { const d = localDate(tz, Date.parse(a.at)); return d >= w.from && d <= w.to; });
    raw = [...mine, ...raw];
  }
  const names = Object.fromEntries((session().brands || []).map(b => [b.id, b.name]));
  const head = { ...base, state: m.state === 'error' && !raw.length ? 'error' : 'ok', stateNote: m.stateNote || null, asOf: m.asOf || null, capped: !!m.capped };
  if (client) return { ...head, rows: groupLaunches(clientRows(teamRows(raw, { names }))) };
  if (!brand) { const a = agencyRows(raw, { names }); return { ...head, rows: groupLaunches(a.rows), other: a.other }; }
  return { ...head, rows: groupLaunches(teamRows(raw, { names })) };
}
