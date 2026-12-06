/* Meetings: the reads (GET only, through data.js read() and reads.js load()). The sample world answers inside this
   file (sample.js), so data.js is not edited.
     openCall(kind, act)   ah GET /api/calls/open: opens the call row and nothing else; the brands in call order with
                           their strategist; the team. Never a saved copy (fresh, maxAge 0).
     pollCall(id)          ah GET /api/calls/open?id=: the row again (every 4 seconds while the page is visible)
     tasksFor(act)         ah GET /api/actions?act=&status=open ('' = agency, 'all' = every brand)
     boardFor(act)         ah GET /api/production?act=
     reportFor(brand, today)  the brand's weekly report for the last full week, as it will be sent (draft or sent):
                           the reports list, then the frozen row (pages/reports/reads.js), drawn through fromFrozen */

import { read, isSample } from '../../data.js';
import { load, enc } from '../../reads.js';
import { reportList, reportFrozen } from '../reports/reads.js';
import { fromFrozen, latestPeriod, stepPeriod, reportState } from '../reports/model.js';
import { sampleOpen, samplePoll, sampleTasks, sampleBoard, sampleHistory, sampleRecordings, sampleFigures } from './sample.js';

const wait = ms => new Promise(r => setTimeout(r, ms));

/* Past meetings (B4)
     historyFor()      ah GET /api/calls/history: the last 30 finished team and client calls
     recordingsFor()   ah GET /api/meetings?open=0: recordings of the last 60 days, read only
   A past call opens with pollCall(id) (GET /api/calls/open?id=), the whole row. */
/** -> { calls, state, stateNote } */
export async function historyFor({ fresh = false } = {}) {
  if (isSample()) { await wait(60); return { calls: sampleHistory(), state: 'ok', stateNote: null }; }
  const r = await load('/api/calls/history', 'ah', { maxAge: 30e3, fresh });
  if (!r.data) return { calls: [], state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read the past calls' };
  return { calls: r.data.calls || [], state: 'ok', stateNote: null };
}
/** -> { meetings, state, stateNote } */
export async function recordingsFor({ fresh = false } = {}) {
  if (isSample()) return { meetings: sampleRecordings(), state: 'ok', stateNote: null };
  const r = await load('/api/meetings?open=0', 'ah', { maxAge: 60e3, fresh });
  if (!r.data) return { meetings: [], state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read the recordings' };
  return { meetings: r.data.meetings || [], state: 'ok', stateNote: null };
}

export async function openCall(kind, act, today) {
  if (isSample()) { await wait(120); return sampleOpen(kind, act, today); }
  const q = 'kind=' + enc(kind) + (act ? '&act=' + enc(act) : '');
  return read('/api/calls/open?' + q, { worker: 'ah', fresh: true, maxAge: 0 });
}
export async function pollCall(id) {
  if (isSample()) return samplePoll(id);
  return read('/api/calls/open?id=' + enc(id), { worker: 'ah', fresh: true, maxAge: 0 });
}
/** -> { items, state, stateNote } */
export async function tasksFor(act, today, { fresh = false } = {}) {
  if (isSample()) return { items: sampleTasks(act, today), state: 'ok', stateNote: null };
  const r = await load('/api/actions?act=' + enc(act == null ? '' : act) + '&status=open', 'ah', { maxAge: 30e3, fresh });
  if (!r.data) return { items: [], state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read the tasks' };
  return { items: r.data.items || [], state: 'ok', stateNote: null };
}
/** -> { cards, state, stateNote } */
export async function boardFor(act) {
  if (isSample()) return { cards: sampleBoard(act).cards, state: 'ok', stateNote: null };
  const r = await load('/api/production?act=' + enc(act), 'ah', { maxAge: 60e3 });
  if (!r.data) return { cards: [], state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read Production' };
  return { cards: (r.data.cards || []).filter(c => c && c.act_id === act), state: 'ok', stateNote: null };
}

/** The store sales label a report carries: "Online store only" or "All channels" (missing = All channels). */
export function scopeLabel(f, data) {
  const s = (f && f.scope) || (data && data.store_scope) || null;
  const id = s && typeof s === 'object' ? s.id : s;
  if (data && data.store_scope_label && id === 'web') return data.store_scope_label;
  return id === 'web' ? 'Online store only' : 'All channels';
}

/** -> { p, prev, row, state: { text, tone }, frozen, data, summary, scope, generatedAt, read: 'ok'|'none'|'error', note } */
export async function reportFor(brand, today) {
  const p = latestPeriod('weekly', today), prev = stepPeriod(p, -1, today);
  const list = await reportList(brand, today);
  const row = (list.rows || []).find(r => r && r.period === 'weekly' && r.period_start === p.from) || null;
  const base = { p, prev, row, state: reportState(row, brand.tz), frozen: null, data: null, summary: null, scope: 'All channels', generatedAt: null };
  if (list.state === 'error') return { ...base, read: 'error', note: list.stateNote };
  if (!row) return { ...base, read: 'none', note: null };
  const fr = await reportFrozen(brand, p, prev);
  if (!fr.data) return { ...base, read: 'error', note: fr.stateNote };
  const f0 = fromFrozen(fr.data);
  /* the sample world shares one report across brands: each sample brand gets its own week (sample.js) */
  const f = isSample() && f0 ? sampleFigures(brand.act_id || brand.id, f0) : f0;
  /* the read a client sees: only once approved or sent */
  const approved = String(row.status || '').toLowerCase() === 'sent' || String(row.read_status || '').toLowerCase() === 'approved';
  return { ...base, frozen: f, data: fr.data, summary: approved ? fr.summary : null, scope: scopeLabel(f, fr.data), generatedAt: (f && f.generatedAt) || fr.data.generated_at || null, read: f ? 'ok' : 'error', note: f ? null : 'The report has no numbers yet' };
}
