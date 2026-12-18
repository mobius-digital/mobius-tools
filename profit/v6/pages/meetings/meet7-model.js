/* Meetings on the v7 look: the pure parts (no DOM), so tests/meetings-v7.mjs reads them in node.
     clock7State     the clock in words: time left or over, time used as a share, how long this step has run, paused
     clockStart / clockPause / clockReset   the saved clock after a press ({ min, at, held })
     stepRow         the stepper: each step done, current or ahead, and "Step 3 of 9"
     answerLine      the live answer under the page question
     pastRows7       Past meetings rows: date, kind, brand, who, length, what Finish filed, still open
     filterRows7     the type and brand chips
   Built on model.js clockState (the one clock rule, 3 hour stale start included). The saved clock keeps the v6 shape
   ({ at, min }) and adds held (minutes already run, in ms, while paused); v6 reads at and min only. */

import { clockState, CLOCK_MINUTES, clockDefault } from './model.js';
import { APP_NAME } from '../../config.js';

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** The clock at a moment. saved = { at, min, held }, steps = how many steps, stepSince = ms the current step opened.
    -> { mode: 'idle'|'run'|'held', min, used (whole minutes), fill 0..1, over, big, sub, step, stepOver, ticks } */
export function clock7State(saved = {}, { steps = 0, now = Date.now(), stepSince = null } = {}) {
  const min = CLOCK_MINUTES.includes(+saved.min) ? +saved.min : 60;
  const held = +saved.held > 0 ? +saved.held : 0;
  const t0 = saved.at ? Date.parse(saved.at) : NaN;
  const running = clockState({ at: saved.at, min, steps, now }).running;
  const mode = running ? 'run' : held ? 'held' : 'idle';
  const base = mode === 'held' ? clockState({ at: new Date(now - held).toISOString(), min, steps, now }) : clockState({ at: running ? saved.at : null, min, steps, now });
  const used = mode === 'idle' ? 0 : base.elapsed;
  const over = mode !== 'idle' && base.over;
  const per = steps > 0 ? min / steps : 0;
  const stepMin = stepSince != null && isFinite(stepSince) ? Math.max(0, Math.floor((now - stepSince) / 60e3)) : null;
  const big = mode === 'idle' ? `${min} min planned` : over ? `${Math.max(1, used - min)} min over` : `${min - used} min left`;
  const sub = mode === 'idle' ? 'Not started' : `${used} of ${min} min used` + (mode === 'held' ? ', paused' : '');
  const step = stepMin == null ? '' : `${stepMin} min on this step` + (per ? `, about ${Math.max(1, Math.round(per))} planned` : '');
  return { mode, min, used, fill: mode === 'idle' ? 0 : base.fill, over, big, sub, step, stepOver: !!(per && stepMin != null && stepMin > Math.ceil(per)), ticks: base.ticks, started: isFinite(t0) || !!held };
}
/** Start or resume: the clock runs from now, minus what already ran. */
export function clockStart(saved = {}, now = Date.now()) {
  const held = +saved.held > 0 ? +saved.held : 0;
  return { min: saved.min, at: new Date(now - held).toISOString(), held: null };
}
/** Pause: keep what ran, stop the clock. A clock that is not running stays as it is. */
export function clockPause(saved = {}, now = Date.now()) {
  if (!clockState({ at: saved.at, min: saved.min, now }).running) return { ...saved };
  return { min: saved.min, at: null, held: Math.max(0, now - Date.parse(saved.at)) };
}
export const clockReset = (saved = {}, kind = 'team') => ({ min: saved.min || clockDefault(kind), at: null, held: null });

/** Was this call closed by the app rather than a person? (finished_by from the old noon auto finish starts with the app's name) */
const APP_RE = new RegExp('^\\s*' + APP_NAME + '\\b', 'i');
export const byApp = who => APP_RE.test(String(who || ''));
const hasText = v => (Array.isArray(v) ? v.some(r => r && r.on !== false && String(r.text || '').trim()) : String(v || '').trim().length > 0);
/** The steps that carry typed lines: a brand step when any of its boxes has words, Agency when a top box does.
    Pure. -> Set of step ids */
export function ranSteps(state = {}, list = []) {
  const st = state || {}, out = new Set();
  const topTyped = ['theme', 'news', 'agency', 'promised', 'asks'].some(k => hasText(st[k]));
  for (const s of list || []) {
    if (!s) continue;
    if (s.kind === 'brand') { const b = (st.brands || {})[s.act] || {}; if (Object.values(b).some(hasText)) out.add(s.id); }
    else if (s.kind === 'agency' && topTyped) out.add(s.id);
  }
  return out;
}

/* the platform names a meeting prints; 'extra' is spend typed into Triple Whale by hand (not an ad platform) */
const PLAT = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', snapchat: 'Snapchat', pinterest: 'Pinterest', amazon: 'Amazon ads', email: 'Email and SMS', extra: 'Other spend, typed into Triple Whale' };
const PLAT_LOGO = { email: 'klaviyo', extra: null };
const r2 = v => Math.round(v * 100) / 100;
/** By platform on a brand step, from metrics.js sourceRows: the rows as printed and a Total that is the sum of those
    rows (2026-12-06 audit C-20: the total printed store sales, $1,625 under Meta + Google). The remainder row stays when
    the store took more than the platforms were credited; an outside row (Amazon marketplace) is listed, never totaled.
    Pure. -> { rows, total: { spend, sales }, over, outside } */
export function platSplit(sr = {}) {
  const rows = (sr.rows || []).map(r => ({ ...r, label: r.remainder ? 'Not credited to an ad' : PLAT[r.id] || r.label || r.id,
    logo: r.remainder ? null : PLAT_LOGO[r.id] !== undefined ? PLAT_LOGO[r.id] : r.id }));
  const add = (k, keep) => { const v = rows.filter(keep).map(r => r[k]).filter(v => v != null && isFinite(+v)); return v.length ? r2(v.reduce((a, b) => a + +b, 0)) : null; };
  const out = rows.filter(r => r.outside).map(r => r.label);
  return { rows, total: { spend: add('spend', r => !r.remainder), sales: add('sales', r => !r.outside) }, over: sr.over != null ? sr.over : null, outside: out.length ? out.join(' and ') : null };
}

/** The stepper. ->{ items: [{ id, label, n, cur, state: 'done'|'now'|'ahead'|'notrun' }], count: "Step 3 of 9", index }
    ran (a Set of step ids, or null): on a finished call nobody ran (the app closed it), only those steps are done and the
    rest say "Not run" (2026-12-06 audit C-18: 14 steps marked done with nothing decided). */
export function stepRow(list = [], currentId, { finished = false, ran = null, done = null } = {}) {
  const i = Math.max(0, list.findIndex(s => s && s.id === currentId));
  /* cur: the step on screen (ember). On a finished call every step is done and the one on screen is still marked.
     done (a Set of step ids, 2026-12-18): the steps the meeting moved past, kept on the call, so jumping back or ahead
     never ticks or clears a step; without it, the steps before the one on screen read as done (old calls, tests) */
  const past = (s, k) => (done ? done.has(s.id) && k !== i : k < i);
  const items = list.map((s, k) => ({ id: s.id, label: s.label, n: k + 1, cur: k === i,
    state: finished && ran ? (ran.has(s.id) ? 'done' : 'notrun') : finished || past(s, k) ? 'done' : k === i ? 'now' : 'ahead' }));
  return { items, index: i, count: list.length ? `Step ${i + 1} of ${list.length}` : '' };
}

/** The answer line live: "Step 3 of 9, Harbor & Pine. 42 min left of 60." */
export function answerLine({ list = [], currentId, clock = null, finished = false, made = '', app = false } = {}) {
  if (finished && app) return made ? `Not run. ${app} closed it, nobody pressed Finish. Typed before then: ${made}.` : `Not run. ${app} closed it and nothing was decided.`;
  if (finished) return made ? `Finished. ${made}.` : 'Finished. Nothing was typed on this call.';
  const r = stepRow(list, currentId);
  const s = list[r.index];
  const head = s ? `${r.count}, ${s.label}.` : '';
  if (!clock || clock.mode === 'idle') return `${head} ${clock ? clock.min : 60} min planned, the clock is not started.`.trim();
  const left = clock.over ? `${Math.max(1, clock.used - clock.min)} min over the ${clock.min} planned` : `${clock.min - clock.used} min left of ${clock.min}`;
  return `${head} ${left}${clock.mode === 'held' ? ', paused' : ''}.`.trim();
}

/* ---------- Past meetings ---------- */
const okN = arr => (arr || []).filter(t => t && !t.error).length;
/** What a finished call filed, from its result. -> { tasks, asks, report, total, texts: [{ act, text }] } */
export function filed(result) {
  const r = result || {};
  const all = [...(r.brands || []), ...(r.agency ? [r.agency] : [])];
  let tasks = 0, asks = 0, report = 0;
  const texts = [];
  for (const b of all) {
    tasks += okN(b.tasks); asks += okN(b.asks); if (b.report && !b.report.cleared) report++;
    for (const t of b.tasks || []) if (t && !t.error && t.text) texts.push({ act: b.brand_id || '', text: String(t.text) });
  }
  return { tasks, asks, report, total: tasks + asks, texts };
}
/** How many of a call's filed tasks are still open in Tasks (same words, same brand). open = the open task list. */
export function stillOpen(texts = [], open = []) {
  const norm = s => String(s || '').trim().toLowerCase();
  const keys = new Set((open || []).map(i => (i.act_id || i.act || '') + '|' + norm(i.text)));
  const anyAct = new Set((open || []).map(i => norm(i.text)));
  return texts.filter(t => keys.has(t.act + '|' + norm(t.text)) || (!t.act && anyAct.has(norm(t.text)))).length;
}
/** The words for what a call filed: "3 tasks, 1 ask". */
export const filedWords = f => (!f ? 'Not read' : [f.tasks ? plural(f.tasks, 'task') : '', f.asks ? plural(f.asks, 'client ask') : ''].filter(Boolean).join(', ') || 'Nothing filed');

/** The list rows. rows = pastList(), detail = Map(id -> call row with result and state), rec = recordings by id,
    clocks = Map(id -> saved clock), open = the open task list (or null when it was not read).
    -> [{ id, type, kind, act, acts: [act], date, who, at, minutes (or null), lengthFrom, filed, open, title }] */
export function pastRows7(rows = [], { detail = new Map(), recordings = [], clocks = new Map(), open = null } = {}) {
  const recBy = new Map((recordings || []).filter(m => m && m.id).map(m => [String(m.id), m]));
  return (rows || []).map(row => {
    if (row.type !== 'call') return { ...row, acts: [], minutes: +row.duration > 0 ? Math.round(+row.duration) : null, lengthFrom: +row.duration > 0 ? 'recording' : null, filed: row.made ? { tasks: row.made.tasks || 0, asks: row.made.asks || 0, report: row.made.report || 0, total: (row.made.tasks || 0) + (row.made.asks || 0), texts: [] } : null, open: null };
    const d = detail.get(row.id) || null;
    const f = d ? filed(d.result) : null;
    const rec = d && d.meeting_id ? recBy.get(String(d.meeting_id)) : null;
    let minutes = rec && +rec.duration > 0 ? Math.round(+rec.duration) : null, lengthFrom = minutes != null ? 'recording' : null;
    if (minutes == null) {
      const c = clocks.get(row.id);
      const t0 = c && c.at ? Date.parse(c.at) : NaN, t1 = Date.parse(row.at || '');
      const ms = isFinite(t0) && isFinite(t1) ? t1 - t0 : c && +c.held > 0 ? +c.held : NaN;
      if (isFinite(ms) && ms > 0 && ms < 5 * 3600e3) { minutes = Math.max(1, Math.round(ms / 60e3)); lengthFrom = 'clock'; }
    }
    const acts = row.kind === 'client' ? [row.act].filter(Boolean) : [...new Set([...((d && d.result && d.result.brands) || []).map(b => b && b.brand_id), ...Object.keys((d && d.state && d.state.brands) || {})].filter(Boolean))];
    return { ...row, acts, minutes, lengthFrom, filed: f, open: f && open ? stillOpen(f.texts, open) : null };
  });
}
/** A recording that filed nothing. 2026-12-06 audit C-22: 80 of 90 rows were these, so the All view folds them
    (they stay under the Recordings chip). */
export const quietRec = r => !!r && r.type === 'recording' && !(r.filed && r.filed.total) && !['new', 'error'].includes(r.status);
/** What a recording filed, in words: not read yet and failed reads say so (never folded away). */
export const recFiledWord = r => (r.status === 'error' ? 'Could not read it' : r.status === 'new' ? 'Not read yet' : 'Nothing filed');
/** The Who column: "Finished by X" on a call, the outside people on a recording, else the team. name = a first name. */
export function whoWord(r, name = x => x) {
  if (!r) return '';
  if (r.type === 'call') return r.who ? 'Finished by ' + name(r.who) : 'Finished';
  return (r.with || []).length ? r.with.join(', ') : 'Team only';
}
/** The chips: type 'all'|'team'|'client'|'recording', brand '' or an act id. fold = All leaves out quiet recordings. */
export function filterRows7(rows = [], { type = 'all', brand = '', fold = false } = {}) {
  return rows.filter(r => {
    if (fold && type === 'all' && quietRec(r)) return false;
    if (type === 'team' && !(r.type === 'call' && r.kind !== 'client')) return false;
    if (type === 'client' && !(r.type === 'call' && r.kind === 'client')) return false;
    if (type === 'recording' && r.type !== 'recording') return false;
    if (brand && !(r.acts || []).includes(brand)) return false;
    return true;
  });
}
/** The answer line for Past, over every meeting listed, so it agrees with the rows:
    "5 meetings, 7 tasks and 3 client asks filed, 1 still open." Any row with open work makes the line say so. A row
    whose Tasks were not read is never counted as done. day is kept for the old call shape. */
export function pastAnswer(rows = [], day = d => d) { // eslint-disable-line no-unused-vars
  if (!rows.length) return 'No finished meeting yet. A meeting shows here once it is finished.';
  const n = plural(rows.length, 'meeting');
  let tasks = 0, asks = 0, open = 0, unread = 0;
  for (const r of rows) {
    if (r.filed) { tasks += r.filed.tasks || 0; asks += r.filed.asks || 0; }
    if (r.open > 0) open += r.open;
    else if (r.type === 'call' && r.filed && r.filed.total && r.open == null) unread++;
  }
  const what = [tasks ? plural(tasks, 'task') : '', asks ? plural(asks, 'client ask') : ''].filter(Boolean).join(' and ');
  if (!what) return `${n}, nothing filed yet.`;
  const tail = open ? `${open} still open` : unread ? 'open tasks did not load' : 'none still open';
  return `${n}, ${what} filed, ${tail}.`;
}
