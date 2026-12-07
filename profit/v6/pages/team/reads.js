/* Team: the reads and the pure model (no DOM; tests/agency.mjs). Read only (v5 a-team):
     ah GET /api/agency/workload   every open Asana task due this week or late, by person (a limited teammate gets
                                   their brands only); the "Not assigned" bucket is the No owner list
     ah GET /api/mywork/plans      today's check-in: who posted a plan, who is out (the page draws without it)
   A "full week" is 10 tasks (v5 agency.teamBusy default). An owner-only block is drawn only when the answer
   carries one (owner_only); nothing is asked for it. */

import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { localDate } from '../../window.js';
import { sampleTeam } from './sample.js';

export const BUSY = 10;
const wait = ms => new Promise(r => setTimeout(r, ms));

export async function loadTeam() {
  if (isSample()) { await wait(80); return sampleTeam(localDate('America/Chicago')); }
  const [w, p] = await Promise.all([load('/api/agency/workload', 'ah', { maxAge: 5 * 60e3 }), load('/api/mywork/plans', 'ah', { maxAge: 60e3 })]);
  if (!w.data) throw w.error || new Error('The team workload did not answer');
  return { workload: w.data, plans: p.data || null };
}

const nobody = p => p.key === 'none' || /^(not assigned|unassigned)$/i.test(p.name || '');
const tasksOf = (p, week) => [...(p.overdue || []).map(t => ({ ...t, late: true })), ...week.flatMap(d => (p.days || {})[d] || [])];
const ORDER = { none: 0, plan: 1, out: 2 };
const clock = iso => { try { return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(' ', '').toLowerCase(); } catch { return ''; } };

/** One row per daily person on today's check-in: not posted first, then plans, then out (v5 a-team boardRows). */
export function boardRows(board) {
  return ((board && board.people) || []).filter(p => !p.week_only).map(p => ({
    name: p.name, state: p.state,
    tone: p.state === 'plan' ? 'good' : p.state === 'out' ? 'quiet' : 'warn',
    label: p.state === 'plan' ? 'Plan in' + (p.plan && p.plan.at ? ', ' + clock(p.plan.at) : '') : p.state === 'out' ? 'Out today' + (p.back ? ', back ' + p.back : '') : 'No plan yet',
    items: (p.items || []).slice(0, 3), more: Math.max(0, (p.items || []).length - 3),
    wrap: p.wrap ? (p.wrap.of ? `wrap-up: ${p.wrap.done} of ${p.wrap.of} done` : 'wrap-up posted') : '',
    need: (p.need || [])[0] || '',
  })).sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.name.localeCompare(b.name));
}

/** The page model. -> { people, noOwner, byBrand, checkin, counts, week, today, errors, owner? } */
export function teamModel({ workload, plans } = {}, { busy = BUSY } = {}) {
  const w = workload || {};
  const week = w.week || [], today = w.today || null;
  const all = w.people || [];
  /* 2026-12-06 audit C-24: a task given to a client's Asana user is the client's, never a row "on the team" */
  const people = all.filter(p => !nobody(p) && !p.client).map(p => ({ key: p.key, name: p.name, role: p.role || '', n: p.n || 0, late: p.late || 0,
    days: week.map(d => ({ date: d, n: ((p.days || {})[d] || []).length + (d === today ? (p.overdue || []).length : 0), late: (d < today && ((p.days || {})[d] || []).length > 0) || (d === today && (p.overdue || []).length > 0) })),
    tasks: tasksOf(p, week), full: (p.n || 0) >= busy }))
    .sort((a, b) => b.late - a.late || b.n - a.n || a.name.localeCompare(b.name));
  const none = all.find(nobody);
  const clientP = all.find(p => p.client);
  const clientTasks = clientP ? tasksOf(clientP, week).sort((a, b) => String(a.due).localeCompare(String(b.due))) : [];
  const noOwner = none ? tasksOf(none, week).sort((a, b) => String(a.due).localeCompare(String(b.due))) : [];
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
    people, noOwner, clientTasks, byBrand, checkin: plans ? { rows: boardRows(plans), counts: plans.counts || {}, weekend: !!plans.weekend } : null,
    counts: { total: w.total ?? all.reduce((t, p) => t + (p.n || 0), 0), late: people.reduce((t, p) => t + p.late, 0), full: people.filter(p => p.full).length, noOwner: noOwner.length },
    week, today, errors: (w.errors || []).map(e => e.brand || e.name || String(e)), busy, roster: !!w.roster,
  };
  if (w.owner_only && typeof w.owner_only === 'object') out.owner = w.owner_only;
  return out;
}
