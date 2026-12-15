/* My day, pure: the parts of the page that are rules, not drawing. No DOM, no network.
     split(bell)          Needs you (my own list, alerts and notices) and Waiting across the agency, from the bell's
                          Needs you rows: the head count is countOf(bell), the same number as the bell
     weekRows(bell)       This week: my own items due later this week (v5 My day week_rows)
     tickOf(item)         the write that ticks a row off, or null (v5 my-day/index.js:99 and :188)
     addTaskBody(o)       "+ Task": { text, owner, due, act, kind: 'team', source: 'manual' } (v5 :263)
     planBody(text), OUT  the check-in plan (v5 _plan.js:32, :48)
     mine(board), planLines(text)   v5 _plan.js, the same rules */

import { countOf } from '../../bell-model.js';

export { countOf };

export function split(bell) {
  const needs = (bell && bell.needs) || [];
  return { mine: needs.filter(r => !r.agency), agency: needs.filter(r => r.agency) };
}
export const weekRows = bell => ((bell && bell.watching) || []).filter(r => r.item);

/** -> { name, body } | null. A task is ticked on the task (actions.done), link or not: the worker gives every task a
    link (its own page), so a link never means "answered somewhere else". A new client setup line is ticked on My work
    (mywork.done, its onb: key). Slack asks and cards open where they are answered. */
export function tickOf(it) {
  if (!it) return null;
  if (it.source === 'task' && it.ref) return { name: 'actions.done', body: { id: it.ref, done: true } };
  if (it.source === 'onboard' && it.id) return { name: 'mywork.done', body: { key: it.id, done: true } };
  return null;
}
export function addTaskBody({ text, owner, today, brand }) {
  return { text: String(text || '').trim(), owner: owner || '', due: today || '', act: brand && brand.id ? brand.id : '', kind: 'team', source: 'manual' };
}
/** The lines of a typed plan: one per line, bullets dropped, blanks gone, at most 20. */
export function planLines(text) {
  return String(text || '').split(/\n+/).map(x => x.replace(/^[-*•]\s*/, '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 20);
}
export const planBody = text => ({ text: planLines(text).join('\n') });
export const OUT = Object.freeze({ out: true });
/** My row on today's board, or null when I am not on the check-in list. */
export function mine(board) {
  if (!board || !board.on_list || !board.me) return null;
  return (board.people || []).find(p => p.uid === board.me) || null;
}
/** "2 need you" */
export const countWords = n => (n === 1 ? 'needs you' : 'need you');

/* ---------- Work > Tasks v2: plan from tasks, wrap up, edit, Everyone (no DOM, no network) ----------
     firstName(name)                 "Sam Rivera" -> "Sam" (an /api/actions owner is a roster first name)
     sameOwner(owner, name)          one person, by first name, any case
     bucketOf(due, today)            'late' | 'today' | 'week' | 'later' | 'none' (the week ends on Sunday)
     nextWorkday(ymd), weekday(ymd)  the next Monday to Friday after a day; "Wednesday"
     planGroups(items, o)            the Plan my day sheet: my open tasks as Late / Today / This week / Later / No date,
                                     late and today ticked, or exactly the plan's task_ids when changing a plan
     planSend(o)                     mywork.plan { date, tasks, text } or null when there is nothing to post
     wrapBody(o)                     mywork.wrap { done, date }
     wrapWords(wrap)                 "Wrapped up: 4 of 5 done"
     everyone(items, o)              Everyone: one group per person, late count, rows late, today, this week, later, none
     dueFor(when, o)                 the due date a When pick means ('today' | 'next' | 'pick' | 'none')
     whenOf(due, o)                  the When pick a due date reads as
     editBody(o), dropBody(id)       actions.edit bodies
     newTaskBody(o)                  actions.add from the v7 sheet (who, when and brand chosen) */

export const firstName = name => String(name || '').trim().split(/\s+/)[0] || '';
export const sameOwner = (owner, name) => !!firstName(owner) && firstName(owner).toLowerCase() === firstName(name).toLowerCase();

const D = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(s || '')); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
const Y = t => t.toISOString().slice(0, 10);
const plus = (s, n) => { const t = D(s); if (!t) return ''; t.setUTCDate(t.getUTCDate() + n); return Y(t); };
/** The Sunday that ends the week a day sits in (Monday to Sunday). */
export const weekEnd = s => { const t = D(s); return t ? plus(s, (7 - t.getUTCDay()) % 7) : ''; };
export function bucketOf(due, today) {
  const d = String(due || '').slice(0, 10);
  if (!D(d)) return 'none';
  if (d < today) return 'late';
  if (d === today) return 'today';
  return d <= weekEnd(today) ? 'week' : 'later';
}
export function nextWorkday(s) {
  let n = plus(s, 1);
  while (n && [0, 6].includes(D(n).getUTCDay())) n = plus(n, 1);
  return n;
}
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekday = s => { const t = D(s); return t ? WEEKDAYS[t.getUTCDay()] : ''; };

export const BUCKETS = [
  { id: 'late', title: 'Late' }, { id: 'today', title: 'Today' }, { id: 'week', title: 'This week' },
  { id: 'later', title: 'Later' }, { id: 'none', title: 'No date' },
];
const RANK = { late: 0, today: 1, week: 2, later: 3, none: 4 };
const open = it => it && (!it.status || it.status === 'open');
const byDue = (a, b) => (RANK[a.bucket] - RANK[b.bucket]) || String(a.due || '').localeCompare(String(b.due || '')) || String(a.text || '').localeCompare(String(b.text || ''));

/** -> [{ id, title, items: [{ ...item, bucket, checked }] }], empty groups left out. picked = the plan's task_ids
    (changing a plan) or null (a new plan: late and today ticked). */
export function planGroups(items, { me, today, picked = null } = {}) {
  const ids = picked ? new Set(picked.map(String)) : null;
  const rows = (items || []).filter(it => open(it) && sameOwner(it.owner, me))
    .map(it => { const bucket = bucketOf(it.due, today); return { ...it, bucket, checked: ids ? ids.has(String(it.id)) : bucket === 'late' || bucket === 'today' }; })
    .sort(byDue);
  return BUCKETS.map(b => ({ ...b, items: rows.filter(r => r.bucket === b.id) })).filter(g => g.items.length);
}
/** -> { date, tasks, text } or null (no task ticked and nothing typed). */
export function planSend({ date, tasks = [], text = '' } = {}) {
  const lines = planLines(text), ids = [...new Set((tasks || []).map(String).filter(Boolean))];
  if (!ids.length && !lines.length) return null;
  return { date: date || '', tasks: ids, text: lines.join('\n') };
}
export const wrapBody = ({ date, done = [] } = {}) => ({ done: [...new Set((done || []).map(String).filter(Boolean))], date: date || '' });
export const wrapWords = w => (w && w.at ? 'Wrapped up: ' + (+w.done || 0) + ' of ' + (+w.of || 0) + ' done' : '');

/** -> [{ name, late, rows }]: people in team order (me first), then anyone else named on a task, then "Nobody yet" for
    tasks with no owner. Rows sorted late, today, this week, later, no date (then by date). */
export function everyone(items, { today, team = [], me = '' } = {}) {
  const m = new Map();
  const key = o => firstName(o).toLowerCase();
  for (const it of items || []) {
    if (!open(it)) continue;
    const k = key(it.owner);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push({ ...it, bucket: bucketOf(it.due, today) });
  }
  const order = [me, ...team].map(firstName).filter(Boolean);
  const seen = new Set();
  const out = [];
  const take = (k, name) => { if (seen.has(k) || !m.has(k)) return; seen.add(k); const rows = m.get(k).sort(byDue); out.push({ name, none: !k, late: rows.filter(r => r.bucket === 'late').length, rows }); };
  for (const n of order) take(n.toLowerCase(), n);
  for (const [k, rows] of m) if (k) take(k, firstName(rows[0].owner));
  take('', 'Nobody yet');
  return out;
}

/** The due date a When pick means. next = the next workday (the board's tomorrow when it has one). */
export function dueFor(when, { today, next, picked } = {}) {
  if (when === 'today') return today || '';
  if (when === 'next') return next || nextWorkday(today);
  if (when === 'pick') return picked || '';
  return '';
}
export function whenOf(due, { today, next } = {}) {
  const d = String(due || '').slice(0, 10);
  if (!d) return 'none';
  if (d === today) return 'today';
  if (d === (next || nextWorkday(today))) return 'next';
  return 'pick';
}
export function editBody({ id, text, owner, due, act }) {
  return { id: String(id), text: String(text || '').trim(), owner: owner || '', due: due || '', act: act || '' };
}
export const dropBody = id => ({ id: String(id), status: 'dropped' });
export function newTaskBody({ text, owner, due, act }) {
  return { text: String(text || '').trim(), owner: owner || '', due: due || '', act: act || '', kind: 'team', source: 'manual' };
}
