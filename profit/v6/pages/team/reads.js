/* Team: the reads and the pure model (no DOM; tests/agency.mjs). Read only (v5 a-team):
     ah GET /api/agency/workload   every open task due this week or late, plus open tasks with no date (undated), by
                                   person (a limited teammate gets their brands only); the "Not assigned" bucket is
                                   the No owner list. source = the app's own tasks (the product name in lower case, the default from 2026-12-15) or
                                   'asana' (the old read, setting workloadSource); every word on the page follows it
     ah GET /api/mywork/plans      today's check-in: who posted a plan, who is out (the page draws without it)
     ah GET /api/mywork/plans?date=<tomorrow>   only when the first answer says can_plan_tomorrow (3pm Central on, and
                                   weekends): plans already made for the next workday. Failure leaves it out.
   A "full week" is 10 tasks (v5 agency.teamBusy default). An owner-only block is drawn only when the answer
   carries one (owner_only); nothing is asked for it. */

import { isSample } from '../../data.js';
import { APP_NAME } from '../../config.js';
import { load } from '../../reads.js';
import { localDate } from '../../window.js';
import { sampleTeam } from './sample.js';

export const BUSY = 10;
const wait = ms => new Promise(r => setTimeout(r, ms));

export async function loadTeam() {
  if (isSample()) { await wait(80); return sampleTeam(localDate('America/Chicago')); }
  const [w, p] = await Promise.all([load('/api/agency/workload', 'ah', { maxAge: 5 * 60e3 }), load('/api/mywork/plans', 'ah', { maxAge: 60e3 })]);
  if (!w.data) throw w.error || new Error('The team workload did not answer');
  const plans = p.data || null;
  let tomorrow = null;
  if (plans && plans.can_plan_tomorrow && /^\d{4}-\d{2}-\d{2}$/.test(String(plans.tomorrow || ''))) {
    const t = await load('/api/mywork/plans?date=' + plans.tomorrow, 'ah', { maxAge: 60e3 });
    tomorrow = t.data || null;
  }
  return { workload: w.data, plans, tomorrow };
}

const nobody = p => p.key === 'none' || /^(not assigned|unassigned)$/i.test(p.name || '');
/* dated work (late, then this week's days); undated work is kept apart (the sheet's No date group) */
const datedOf = (p, week) => [...(p.overdue || []).map(t => ({ ...t, late: true })), ...week.flatMap(d => (p.days || {})[d] || [])];
const undatedOf = p => (p.undated || []).map(t => ({ ...t, due: t.due || null, late: false }));
const tasksOf = (p, week) => [...datedOf(p, week), ...undatedOf(p)];
const byDue = (a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999'));
/* plans first (what everyone is doing), then who has not planned, then who is out */
const ORDER = { plan: 0, none: 1, out: 2 };
/** The words that follow the task source: our own tasks or Asana. */
/* the worker's source token for our own task list is the product name in lower case */
export const OWN = APP_NAME.toLowerCase();
export function sourceWords(source) {
  return source === 'asana'
    ? { source: 'asana', name: 'Asana', tasks: 'Asana tasks', none: 'Nothing open in Asana is due this week.', where: 'in Asana' }
    : { source: OWN, name: APP_NAME + ' tasks', tasks: 'Tasks', none: 'No open tasks this week.', where: 'in Tasks' };
}
/** The Tasks page (Work > Tasks, pages/my-day) opened on one task's edit sheet. */
export const taskHref = id => '#/agency/all/tasks/index?item=' + encodeURIComponent(String(id));
/* one time format with the Tasks page: "12:13 PM" */
const clock = iso => { try { return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };

/** One row per daily person on today's check-in: not posted first, then plans, then out (v5 a-team boardRows). */
export function boardRows(board, next = null) {
  const ahead = new Map();
  for (const p of ((next && next.people) || [])) if (p.state === 'plan' && (p.items || []).length) ahead.set(p.uid || p.name, planItems(p));
  return ((board && board.people) || []).filter(p => !p.week_only).map(p => ({
    uid: p.uid || null, name: p.name, state: p.state,
    tone: p.state === 'plan' ? 'good' : p.state === 'out' ? 'quiet' : 'warn',
    label: p.state === 'plan' ? 'Planned' : p.state === 'out' ? 'Out today' + (p.back ? ', back ' + p.back : '') : 'No plan yet',
    at: p.state === 'plan' && p.plan && p.plan.at ? clock(p.plan.at) : '',
    /* every item (the page folds after 5), each with its own task id when it came from one */
    items: planItems(p),
    wrap: p.wrap ? (p.wrap.of ? `${p.wrap.done} of ${p.wrap.of} done` : 'Wrapped up') : '',
    need: (p.need || [])[0] || '',
    tomorrow: ahead.get(p.uid || p.name) || ahead.get(p.name) || [],
  })).sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.name.localeCompare(b.name));
}
const planItems = p => (p.items || []).map((text, i) => ({ text: String(text), id: ((p.task_ids || [])[i]) || null }));

/** "3 of 4 planned today, 1 out" (null on a weekend or with nobody on the list). */
export function planLine(ci) {
  if (!ci || ci.weekend || !ci.rows.length) return null;
  const plan = ci.rows.filter(r => r.state === 'plan').length, out = ci.rows.filter(r => r.state === 'out').length;
  return `${plan} of ${ci.rows.length} planned today` + (out ? `, ${out} out` : '');
}

/** The page model. -> { people, noOwner, byBrand, checkin, counts, week, today, errors, owner? } */
export function teamModel({ workload, plans, tomorrow } = {}, { busy = BUSY } = {}) {
  const w = workload || {};
  const week = w.week || [], today = w.today || null;
  const all = w.people || [];
  /* 2026-12-06 audit C-24: a task given to a client's Asana user is the client's, never a row "on the team" */
  /* n from the worker already counts the undated work (the contract); the sheet lists it under No date */
  const people = all.filter(p => !nobody(p) && !p.client).map(p => ({ key: p.key, name: p.name, role: p.role || '', n: p.n || 0, late: p.late || 0,
    days: week.map(d => ({ date: d, n: ((p.days || {})[d] || []).length + (d === today ? (p.overdue || []).length : 0), late: (d < today && ((p.days || {})[d] || []).length > 0) || (d === today && (p.overdue || []).length > 0) })),
    tasks: datedOf(p, week), undated: undatedOf(p), full: (p.n || 0) >= busy }))
    .sort((a, b) => b.late - a.late || b.n - a.n || a.name.localeCompare(b.name));
  const none = all.find(nobody);
  const clientP = all.find(p => p.client);
  const clientTasks = clientP ? tasksOf(clientP, week).sort(byDue) : [];
  const noOwner = none ? tasksOf(none, week).sort(byDue) : [];
  const brands = new Map();
  for (const p of all) for (const t of tasksOf(p, week)) {
    const b = brands.get(t.brand) || { id: t.brand, name: t.brand_name || t.brand, people: new Map(), n: 0, noOwner: 0 };
    b.n++;
    if (nobody(p)) b.noOwner++; else b.people.set(p.client ? 'The client' : p.name, (b.people.get(p.client ? 'The client' : p.name) || 0) + 1);
    brands.set(t.brand, b);
  }
  const byBrand = [...brands.values()].map(b => ({ id: b.id, name: b.name, n: b.n, noOwner: b.noOwner, people: [...b.people].map(([name, n]) => ({ name, n })).sort((x, y) => y.n - x.n || x.name.localeCompare(y.name)) }))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const out = {
    people, noOwner, clientTasks, byBrand,
    checkin: plans ? { rows: boardRows(plans, plans.can_plan_tomorrow ? tomorrow : null), counts: plans.counts || {}, weekend: !!plans.weekend, tomorrow: (plans.can_plan_tomorrow && tomorrow && tomorrow.date) || plans.tomorrow || null, canPlanTomorrow: !!plans.can_plan_tomorrow } : null,
    words: sourceWords(w.source || 'asana'),
    counts: { total: w.total ?? all.reduce((t, p) => t + (p.n || 0), 0), late: people.reduce((t, p) => t + p.late, 0), full: people.filter(p => p.full).length, noOwner: noOwner.length },
    week, today, errors: (w.errors || []).map(e => e.brand || e.name || String(e)), busy, roster: !!w.roster,
  };
  if (w.owner_only && typeof w.owner_only === 'object') out.owner = w.owner_only;
  return out;
}
