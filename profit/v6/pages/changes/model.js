/* Changes: the rows, pure (node tests). The same mapping as v5:
     one brand   profit/v5/pages/meta/changes.js:38-59 (every change, "Changes that matter" by default, kind filters)
     agency      profit/v5/pages/a-platforms/changes.js:14-27 (act=all, the changes that matter only, a brand on each)
     client      /api/ad-updates (only the changes with a line written for the client, no names)
   A change made in the app carries its write id ("Write mw_..." in the note); a later "Undo of mw_..." row marks it
   undone (pages/ads/act-model.js writeOf, undoneSet). */

import { writeOf, undoneSet } from '../ads/act-model.js';
import { plainStatus } from '../../metrics.js';

export const CAT = { budget: 'Budget', new_campaign: 'New campaign', campaign_paused: 'Turned off', campaign_relaunched: 'Turned back on', bid_strategy: 'Bid strategy',
  targeting: 'Audience', new_creative: 'New ad', new_adset: 'New ad set', ad_paused: 'Ad turned off', ad_relaunched: 'Ad turned back on', adset_paused: 'Ad set turned off',
  optimisation: 'Optimization', schedule: 'Schedule', name: 'Rename', review: 'Ad review', billing: 'Billing', manual: 'Note', other: 'Other' };
export const catWord = c => CAT[c] || String(c || 'other').replace(/_/g, ' ').replace(/^./, m => m.toUpperCase());
/* the changes a person would want to hear about; the rest is Meta's own housekeeping (v5 MATTERS, brand page) */
export const MATTERS = new Set(['budget', 'new_campaign', 'campaign_paused', 'campaign_relaunched', 'bid_strategy', 'targeting', 'new_creative', 'new_adset', 'manual']);
/* the agency list (v5 a-platforms MATTER): the same plus ads and ad sets turned off */
export const MATTER = new Set([...MATTERS, 'ad_paused', 'adset_paused']);
export const GROUP = c => (/budget|bid/.test(c) ? 'budget' : /paused|relaunched/.test(c) ? 'onoff' : /^new_/.test(c) ? 'new' : 'other');
/* kind filters (v5 meta changes.js :62-63) */
export const KINDS = [['all', 'All'], ['budget', 'Budgets', c => c === 'budget' || c === 'bid_strategy'], ['off', 'Turned off', c => /paused/.test(c)], ['on', 'Turned on', c => /relaunched/.test(c)],
  ['new', 'New ads and sets', c => /^new_/.test(c)], ['audience', 'Audience', c => c === 'targeting']];
export const LEVEL = t => { const s = String(t || '').toUpperCase(); return /ADSET|AD_SET/.test(s) ? 'Ad set' : /CAMPAIGN/.test(s) ? 'Campaign' : /(^|_)AD$/.test(s) ? 'Ad' : /ACCOUNT/.test(s) ? 'Account' : ''; };
export const platOf = r => (/^google/i.test(r.eventType || '') || /^GOOGLE/.test(r.objectType || '') ? 'google' : /^tiktok/i.test(r.eventType || '') || /^TIKTOK/.test(r.objectType || '') ? 'tiktok' : 'meta');
const APP = /^(locus_write|strategist_write)$/;

/** A raw /api/activities row in the metrics.changes() row shape (the sample log adds rows in the raw shape). */
export const fromRaw = a => ({ id: String(a.id), brandId: a.act_id || null, brandName: a.account_name || null, at: a.event_time, actor: a.actor || null, objectType: a.object_type || null,
  objectId: String(a.object_id || ''), objectName: a.object_name || null, category: a.category || null, summary: a.summary || '', reason: a.reason || null,
  manual: !!a.manual, clientWhy: a.client_why || null, folded: 0, note: a.note || null, eventType: a.event_type || null, confirmed: a.confirmed ?? null });

/** The team's rows from metrics.changes() rows: who, what, why, made in the app, the write id, undone. Dismissed
    rows (confirmed -1) are left out. brandName falls back to the session's name for the brand id. */
export function teamRows(rows, { names = {} } = {}) {
  const all = (rows || []).filter(a => a && a.confirmed !== -1);
  const undone = undoneSet(all);
  return all.map(a => {
    const app = APP.test(String(a.eventType || '')), write = writeOf(a);
    const cat = a.manual && !a.category ? 'manual' : a.category;
    return { id: a.id, at: a.at, brandId: a.brandId || null, brandName: a.brandName || names[a.brandId] || null, who: a.actor || null, app, write,
      undone: !!(write && undone.has(write)), by_hand: !!a.manual && !app, cat, what: plainStatus(a.summary || catWord(cat)), name: a.objectName || '', level: LEVEL(a.objectType),
      why: a.reason || a.clientWhy || '', clientWhy: a.clientWhy || '', matters: !!a.manual || MATTERS.has(cat), platform: platOf(a),
      via: app ? 'in the app' : a.manual ? 'added by hand' : '' };
  });
}
/* ---------- the one client filter ----------
   Every surface a client (or See as client) reads changes on runs its rows through clientChanges(): Home's Changes
   tile, Ads "Changes on Meta", Sale day "What changed today" and the Changes page. Only a change with a line written
   for the client, never an "Undone:" row, never a write that was later undone, never a dismissed row, and the actor
   is always "Our team" (no staff names, no tool names). */
export const CLIENT_ACTOR = 'Our team';
const isUndoRow = a => /^\s*Undone:/i.test(String(a.summary || '')) || /\bUndo of\b/i.test(String(a.note || ''));
/** metrics.changes() rows -> the rows a client may read, in the same shape. */
export function clientChanges(rows) {
  const all = (rows || []).filter(a => a && a.confirmed !== -1);
  const undone = undoneSet(all);
  return all.filter(a => String(a.clientWhy || '').trim() && !isUndoRow(a) && !(writeOf(a) && undone.has(writeOf(a))))
    .map(a => ({ ...a, actor: CLIENT_ACTOR, reason: a.clientWhy, note: null }));
}
/** "3 changes made for you" / "1 change made for you". */
export const clientCount = n => `${n} ${n === 1 ? 'change' : 'changes'} made for you`;

/** The agency list: only the changes that matter, each with its brand. -> { rows, other } */
export function agencyRows(rows, opts) {
  const all = teamRows(rows, opts);
  const keep = all.filter(r => MATTER.has(r.cat) || r.app);
  return { rows: keep, other: all.length - keep.length };
}
/** What a client sees (as /api/ad-updates answers): only the changes with a line written for them, not undone, no names. */
export const clientRows = rows => (rows || []).filter(r => r.clientWhy && !r.undone)
  .map(r => ({ id: r.id, at: r.at, brandId: r.brandId, brandName: r.brandName, who: null, via: '', app: false, write: null, undone: false, cat: r.cat, what: r.what,
    name: r.name, level: r.level, why: r.clientWhy, matters: true, platform: r.platform }));
/** The client's own read, GET /api/ad-updates (v5 :46). */
export const fromUpdates = (changes = []) => changes.filter(c => (c.platform || 'meta') === 'meta')
  .map(c => ({ id: c.id, at: c.at, brandId: null, brandName: null, who: null, via: '', app: false, write: null, undone: false, cat: c.category, what: plainStatus(c.summary || catWord(c.category)),
    name: c.name || '', level: LEVEL(c.level), why: c.why || '', matters: true, platform: 'meta' }));

/** Rows for a kind filter and the matters toggle. */
export function filterRows(rows, { kind = 'all', key = false } = {}) {
  const test = (KINDS.find(k => k[0] === kind) || [])[2];
  return (rows || []).filter(r => (!key || r.matters) && (!test || test(r.cat || '')));
}
/** The four counts over the list. */
export function counts(rows) {
  const r = rows || [], n = f => r.filter(f).length;
  return { total: r.length, matters: n(a => a.matters), budget: n(a => a.cat === 'budget'), off: n(a => /paused/.test(a.cat || '')), fresh: n(a => a.cat === 'new_creative' || a.cat === 'new_adset'),
    brands: new Set(r.map(a => a.brandId).filter(Boolean)).size };
}
/** The local date and time of a change in a time zone. */
export function stamp(at, tz) {
  const t = Date.parse(at);
  if (!isFinite(t)) return { day: '', time: '' };
  let day, time;
  try { day = new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t); } catch { day = new Date(t).toISOString().slice(0, 10); }
  try { time = new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz || undefined }); } catch { time = ''; }
  return { day, time };
}
/** One group per local day, newest first, the rows newest first: [{ day, rows: [{ r, time }] }]. */
export function dayGroups(rows, tz) {
  const shown = (rows || []).map(r => ({ r, s: stamp(r.at, tz), t: Date.parse(r.at) || 0 })).sort((a, b) => b.t - a.t);
  const days = new Map();
  for (const v of shown) (days.get(v.s.day) || days.set(v.s.day, []).get(v.s.day)).push({ r: v.r, time: v.s.time });
  return [...days].map(([day, rs]) => ({ day, rows: rs }));
}
/** "Mon, Nov 30" from 2026-11-30. */
export const longDay = d => { const t = Date.parse(d + 'T12:00:00Z'); return isFinite(t) ? new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }) : d; };
/** A person's name from an email or a log actor ("sam.rivera@example.com" -> "Sam Rivera"). */
export const nameOf = v => { const s = String(v || ''); return s.includes('@') ? s.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, m => m.toUpperCase()) : s; };
