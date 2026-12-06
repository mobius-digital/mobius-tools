/* Sale day in the new look: the pure parts (no DOM, no reads), so tests/sale-day-v7.mjs runs them in node. Every
   number here is one the old look's model.js or the reads already worked out; this file only words and places them.
     answer({ ... })             the one sentence under the page's question
     ladder({ sb, hold })        the scoreboard rows with the hold line added (break-even, hold, goal on one scale)
     hourPoints(hours, ...)      the hour bars (sales per hour, running MER in the tooltip and the table)
     moveList(calls)             the check-in's campaign calls: moves first, then holds
     approveHref(brand, slot)    the War Room check-in where Approve lives (account-health standing.js link form)
     callTone(call)              good / bad / null for the state chip */

import { okNum } from '../../reads.js';
import { money } from '../../fmt.js';
import { merText, clock } from './model.js';

const usd = v => (okNum(v) ? money(Math.round(+v)) : 'No data');
const hourWord = h => (h === 0 ? '12am' : h < 12 ? h + 'am' : h === 12 ? '12pm' : (h - 12) + 'pm');
export { hourWord };

/** The answer line. mer / goal / be / hold: numbers or null; pace: salesPace() or null; call: the check-in or null;
    state: dayOf().state; isToday; dayWords ('Today' or 'Sat, Nov 28'). */
export function answer({ mer, goal, be, hold = null, pace = null, call = null, since = null, tz, state = 'live', isToday = true, dayWords = 'Today' } = {}) {
  const when = isToday ? 'today' : 'on ' + dayWords;
  const parts = [];
  /* a cut or a hold is decided on the window since the check-in, so the answer leads with that number (the same one the
     ladder's since row shows) */
  const sinceLed = call && !call.expired && since && okNum(since.mer) && !['raise', 'scale'].includes(call.kind);
  if (sinceLed) {
    const sm = +since.mer, w = `MER since the ${since.checkIn} check-in is ${merText(sm)}`;
    parts.push(okNum(be) && sm < be ? `${w}, under the ${merText(be)} break-even.` : okNum(goal) && sm >= goal ? `${w}, over the ${merText(goal)} goal.`
      : `${w}, over ${okNum(be) ? `the ${merText(be)} break-even` : 'break-even'} but under ${okNum(goal) ? `the ${merText(goal)} goal` : 'the goal'}.`);
  }
  if (!okNum(mer)) parts.push(`Store MER is not read ${when} yet.`);
  else {
    const m = merText(mer);
    const lines = [okNum(goal) ? `the ${merText(goal)} goal` : null, okNum(be) ? `the ${merText(be)} break-even` : null].filter(Boolean);
    const over = okNum(goal) && mer >= goal ? 'over' : okNum(be) && mer < be ? 'under' : null;
    if (!lines.length) parts.push(`Store MER is ${m} ${when}. No MER goal is set.`);
    else if (over === 'over') parts.push(`Store MER is ${m} ${when}, over ${lines.join(' and ')}.`);
    else if (over === 'under') parts.push(`Store MER is ${m} ${when}, under ${okNum(be) ? `the ${merText(be)} break-even` : lines[0]}.`);
    else parts.push(`Store MER is ${m} ${when}, over ${okNum(be) ? `the ${merText(be)} break-even` : 'break-even'} but under ${okNum(goal) ? `the ${merText(goal)} goal` : 'the goal'}${okNum(hold) && mer >= hold ? ', in the hold zone' : ''}.`);
  }
  if (state !== 'before' && pace && okNum(pace.ahead)) parts.push(`Sales are ${usd(Math.abs(pace.ahead))} ${pace.ahead >= 0 ? 'ahead of' : 'behind'} ${okNum(pace.tick) ? 'plan by now' : 'the day goal'}.`);
  if (call && call.asOf) parts.push(call.expired ? `The ${clock(Date.parse(call.asOf), tz)} check-in is out of date: wait for the next one.` : `The ${clock(Date.parse(call.asOf), tz)} check-in says ${String(call.label || '').toLowerCase()}.`);
  return parts.join(' ');
}

/** The ladder: the scoreboard (model.js scoreboard()) with the hold line, and a scale that holds all three lines.
    -> { rows, live, max, marks: [{ id, label, value }] } */
export function ladder({ sb, hold = null } = {}) {
  const h = okNum(hold) && (!okNum(sb.goal) || +hold < sb.goal) && (!okNum(sb.breakEven) || +hold > sb.breakEven) ? +hold : null;
  const marks = [['be', 'Break-even', sb.breakEven], ['hold', 'Hold', h], ['goal', 'Goal', sb.goal]].filter(m => okNum(m[2])).map(([id, label, value]) => ({ id, label, value: +value }));
  const top = Math.max(sb.max, h != null ? h * 1.15 : 0);
  const max = Math.max(1, top >= 2 ? Math.ceil(top) : Math.ceil(top * 2) / 2);
  return { rows: sb.rows, live: sb.live, max, marks };
}

/** The hour bars. d: metrics.dayHours ({ sales: [24], spend: [24], mer: [24] running }); mer is already rebased.
    -> [{ label, value, tip, hour, sales, spend, mer }] for the hours that have a value (through now today). */
export function hourPoints(d, mer = null) {
  if (!d || !Array.isArray(d.sales)) return [];
  const last = d.sales.reduce((a, v, i) => (v != null ? i : a), -1);
  const out = [];
  for (let i = 0; i <= last; i++) {
    const s = okNum(d.sales[i]) ? +d.sales[i] : 0, sp = Array.isArray(d.spend) && okNum(d.spend[i]) ? +d.spend[i] : null;
    const m = mer && okNum(mer[i]) ? +mer[i] : null;
    out.push({ hour: i, label: hourWord(i), value: s, sales: s, spend: sp, mer: m,
      tip: { t: hourWord(i) + ' to ' + hourWord((i + 1) % 24), v: usd(s) + ' in store sales', s: [sp != null ? usd(sp) + ' ad spend' : null, m != null ? 'running MER ' + merText(m) : null].filter(Boolean).join(', ') || null } });
  }
  return out;
}

/** The check-in's campaign calls: the ones with a move first (raise, then cut), then the holds. */
export function moveList(calls) {
  const rank = c => (c.action ? (c.kind === 'raise' || c.kind === 'scale' ? 0 : 1) : 2);
  return (Array.isArray(calls) ? calls : []).filter(c => c && c.objectName).slice().sort((a, b) => rank(a) - rank(b));
}

/** The moves on today's live budget. The check-in priced each move on the budget it read (action.before); a budget
    changed in the log since then makes that "from" stale. rows: the change log, newest first (metrics.changes).
    A campaign whose newest logged budget change ends on a different figure gets its move rebuilt from that figure at
    the same step (Raise 25%: $8,400/day to $10,500/day) and carries { rebased: { at, from } }. -> calls (new objects) */
const BUDGET_RX = /\bbudget \$([\d,]+(?:\.\d+)?)\/day to \$([\d,]+(?:\.\d+)?)\/day/i;
const num = s => +String(s).replace(/,/g, '');
const dollars = v => '$' + Math.round(v).toLocaleString('en-US');
export function liveBudget(rows, call) {
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || (r.category && r.category !== 'budget')) continue;
    const same = call.objectId && r.objectId ? String(r.objectId) === String(call.objectId) : !!r.objectName && r.objectName === call.objectName;
    const m = same ? BUDGET_RX.exec(String(r.summary || '')) : null;
    if (m) return { at: r.at || null, from: num(m[1]), to: num(m[2]) };
  }
  return null;
}
export function liveMoves(calls, rows) {
  return (Array.isArray(calls) ? calls : []).map(c => {
    const a = c && c.action;
    if (!a || !okNum(a.before) || !okNum(a.after) || +a.before <= 0) return c;
    const lb = liveBudget(rows, c);
    if (!lb || !okNum(lb.to) || Math.round(lb.to) === Math.round(+a.before)) return c;
    const after = Math.round(lb.to * (+a.after / +a.before));
    const word = String(a.summary || '').split(':')[0] || c.label || 'Move';
    return { ...c, action: { ...a, before: lb.to, after, summary: `${word}: ${dollars(lb.to)}/day to ${dollars(after)}/day` }, rebased: { at: lb.at, from: +a.before } };
  });
}

/** Where Approve lives: the War Room check-in in the app (the same link account-health standing.js sends in the 3 hour DM). */
export function approveHref(brandId, slot) {
  return '../?open=warlive&act=all' + (slot ? '&standing=' + encodeURIComponent(slot) : '') + (brandId ? '&brand=' + encodeURIComponent(brandId) : '');
}

export const callTone = c => (!c || c.expired ? null : c.kind === 'raise' || c.kind === 'scale' ? 'good' : c.kind === 'cut' || c.kind === 'trim' ? 'bad' : null);
