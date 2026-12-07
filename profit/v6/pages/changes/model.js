/* Changes: the rows, pure (node tests). The same mapping as v5:
     one brand   profit/v5/pages/meta/changes.js:38-59 (every change, "Changes that matter" by default, kind filters)
     agency      profit/v5/pages/a-platforms/changes.js:14-27 (act=all, the changes that matter only, a brand on each)
     client      /api/ad-updates (only the changes with a line written for the client, no names)
   A change made in the app carries its write id ("Write mw_..." in the note); a later "Undo of mw_..." row marks it
   undone (pages/ads/act-model.js writeOf, undoneSet). */

import { writeOf, undoneSet } from '../ads/act-model.js';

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
/* The level a change is tagged with (audit 12-06: "New ad set Warm States" was tagged Campaign, because Meta logs an
   ad set's creation on its campaign). The kind of change says the level first; the object type only when it does not. */
const CAT_LEVEL = { new_adset: 'Ad set', adset_paused: 'Ad set', new_creative: 'Ad', ad_paused: 'Ad', ad_relaunched: 'Ad', new_campaign: 'Campaign', campaign_paused: 'Campaign', campaign_relaunched: 'Campaign' };
export const levelOf = (cat, objectType) => CAT_LEVEL[cat] || LEVEL(objectType);
/** Meta's own words in plain words (audit 12-06): "PAUSED → ACTIVE" reads "Off → On", "campaign_group" reads
    "campaign", and the other status words lose their capitals. */
const STATUS_WORD = { ACTIVE: 'On', PAUSED: 'Off', ARCHIVED: 'Archived', DELETED: 'Deleted', CAMPAIGN_PAUSED: 'Off', ADSET_PAUSED: 'Off', IN_PROCESS: 'Processing', WITH_ISSUES: 'With issues' };
export function plainWords(s) {
  return String(s || '')
    .replace(/\b(ACTIVE|PAUSED|ARCHIVED|DELETED|CAMPAIGN_PAUSED|ADSET_PAUSED|IN_PROCESS|WITH_ISSUES)\s*(?:→|->|=>|\bto\b)\s*(ACTIVE|PAUSED|ARCHIVED|DELETED|CAMPAIGN_PAUSED|ADSET_PAUSED|IN_PROCESS|WITH_ISSUES)\b/g, (m, a, b) => `${STATUS_WORD[a]} → ${STATUS_WORD[b]}`)
    .replace(/\bcampaign_groups?\b/gi, 'campaign').replace(/\bad_sets?\b/gi, m => (/s$/i.test(m) ? 'ad sets' : 'ad set'))
    .replace(/\b(ACTIVE|PAUSED|ARCHIVED|DELETED)\b/g, m => STATUS_WORD[m].toLowerCase());
}
/* Boilerplate the log writes in the reason field: not a reason, so it counts as missing (audit 12-06). */
const NOT_A_REASON = /^(changed (by hand|manually)( in [a-z ]+)?|made in [a-z ]+|no reason|n\/a|-)\.?$/i;
export const realReason = s => { const t = String(s || '').trim(); return t && !NOT_A_REASON.test(t) ? t : ''; };

/** A launch is one row (audit 12-06: one 1:28 PM launch was 37 rows of "New ad"). New ads (or new ad sets) made by the
    same person on the same brand in the same minute fold into one row with a count: "Launched 31 new ads in Warm States
    Test". The row keeps its parts in `items`; a single new ad stays as it was. Undo stays on each part's own write. */
export function groupLaunches(rows) {
  const out = [], seen = new Map();
  for (const r of rows || []) {
    const isNew = r && (r.cat === 'new_creative' || r.cat === 'new_adset');
    const key = isNew ? [r.brandId, r.who || '', r.cat, String(r.at || '').slice(0, 16)].join('|') : null;
    if (!key) { out.push(r); continue; }
    const g = seen.get(key);
    if (g) { g.items.push(r); continue; }
    const first = { ...r, items: [r] };
    seen.set(key, first); out.push(first);
  }
  return out.map(r => {
    if (!r.items) return r;
    if (r.items.length === 1) { const { items, ...one } = r; return one; }
    const n = r.items.length, noun = r.cat === 'new_adset' ? 'ad sets' : 'ads';
    const where = commonName(r.items.map(x => x.name));
    const why = r.items.map(x => x.why).find(Boolean) || '';
    const { undone: _u, ...rest } = r, items = r.items;
    return { ...rest, id: 'launch:' + items[0].id, count: n, what: `Launched ${n} new ${noun}` + (where ? ' in ' + where : ''), name: where, write: null,
      /* the row reads Undone once every ad in it was undone, and stays live as each part's Undo lands (review of PR #544) */
      get undone() { return items.every(x => x.undone); }, set undone(v) { /* follows the parts, never set directly */ },
      app: items.some(x => x.app), why, clientWhy: items.map(x => x.clientWhy).find(Boolean) || '', matters: true };
  });
}
/* the shared start of a set of names, cut back to a whole word or separator ("Warm States | Static 1", "... 2" -> "Warm States") */
function commonName(names) {
  const list = (names || []).filter(Boolean);
  if (list.length < 2) return list[0] || '';
  let p = list[0];
  for (const s of list) while (p && !s.startsWith(p)) p = p.slice(0, -1);
  /* names differ: keep whole name parts (Meta names split on "|"), else whole words */
  if (!list.every(s => s === p)) p = p.includes('|') ? p.slice(0, p.lastIndexOf('|')) : list.every(s => s.length === p.length || /[\s\-_:#]/.test(s[p.length])) ? p : p.replace(/\S*$/, '');
  p = p.replace(/[\s|\-_:#,]+$/, '').trim();
  return p.length >= 3 ? p : '';
}
export const platOf = r => (/^google/i.test(r.eventType || '') || /^GOOGLE/.test(r.objectType || '') ? 'google' : /^tiktok/i.test(r.eventType || '') || /^TIKTOK/.test(r.objectType || '') ? 'tiktok' : 'meta');
const APP = /^(locus_write|strategist_write|google_write)$/;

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
      undone: !!(write && undone.has(write)), by_hand: !!a.manual && !app, cat, what: plainWords(a.summary) || catWord(cat), name: a.objectName || '', level: levelOf(cat, a.objectType),
      why: realReason(a.reason) || realReason(a.clientWhy), clientWhy: a.clientWhy || '', matters: !!a.manual || MATTERS.has(cat), platform: platOf(a),
      via: app ? 'in the app' : a.manual ? 'added by hand' : '' };
  });
}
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
/** The client's own read, GET /api/ad-updates (v5 :46). Meta and Google (2026-12-02: a Google campaign change made from a
    table carries its client line too); TikTok's never come through this route. */
export const fromUpdates = (changes = []) => changes.filter(c => ['meta', 'google'].includes(c.platform || 'meta'))
  .map(c => ({ id: c.id, at: c.at, brandId: null, brandName: null, who: null, via: '', app: false, write: null, undone: false, cat: c.category, what: plainWords(c.summary) || catWord(c.category),
    name: c.name || '', level: levelOf(c.category, c.level), why: c.why || '', matters: true, platform: c.platform || 'meta' }));

/** Rows for a kind filter and the matters toggle. */
export function filterRows(rows, { kind = 'all', key = false } = {}) {
  const test = (KINDS.find(k => k[0] === kind) || [])[2];
  return (rows || []).filter(r => (!key || r.matters) && (!test || test(r.cat || '')));
}
/** The four counts over the list. */
export function counts(rows) {
  /* a launch row counts each of its ads (groupLaunches), so the tiles say how many changes, not how many rows */
  const r = rows || [], n = f => r.filter(f).reduce((s, a) => s + (a.count || 1), 0);
  return { total: n(() => true), matters: n(a => a.matters), budget: n(a => a.cat === 'budget'), off: n(a => /paused/.test(a.cat || '')), fresh: n(a => a.cat === 'new_creative' || a.cat === 'new_adset'),
    brands: new Set(r.map(a => a.brandId).filter(Boolean)).size };
}
/** One page of the list (audit 12-06: "Show all" opened an endless list). -> { rows, page (0-based), pages, from, to, total } */
export const PAGE_SIZE = 50;
export function pageOf(rows, page = 0, size = PAGE_SIZE) {
  const all = rows || [], pages = Math.max(1, Math.ceil(all.length / size)), p = Math.min(Math.max(0, page | 0), pages - 1);
  return { rows: all.slice(p * size, p * size + size), page: p, pages, from: all.length ? p * size + 1 : 0, to: Math.min(all.length, p * size + size), total: all.length };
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
