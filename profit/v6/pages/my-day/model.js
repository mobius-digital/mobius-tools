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
