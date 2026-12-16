/* My day: one person's day. One count in the head (the bell's: Needs you rows, the same number as the badge, the
   bell panel and Notifications), then Needs you, Waiting across the agency (team), This week, Done today and the
   day plan box. v5 profit/v5/pages/my-day (index.js, _plan.js, _waiting.js), trimmed.
   Reads: pages/my-day/reads.js through bell.js loadBell (one set of answers for every count) and the check-in board.
   Writes, all through bell.js bellWrite (then the count again, everywhere, no reload):
     actions.done { id, done: true }      a task ticked off            mywork.done { key, done: true }   a setup line
     actions.add  { text, owner, due, act, kind: 'team', source: 'manual' }      "+ Task"
     mywork.plan  { text } or { out: true }                                         the check-in plan, "I'm out today"
   The new look (myday7.js) also plans from tasks and wraps up: mywork.plan { date, tasks, text }, mywork.wrap
   { done, date }, actions.edit { id, text, owner, due, act } or { id, status: 'dropped' }. */

import { h, ic, button, card, count, field, sheet, toast, statusDot } from '../../kit.js';
import { loadBell, bellArgs, setCount, bellWrite, rowNode } from '../../bell.js';
import { split, weekRows, tickOf, addTaskBody, planBody, planLines, OUT, mine, countOf, countWords } from './model.js';
import { plans, plansFor, actionsAll, msg } from './reads.js';
import { localDate, DEFAULT_TZ } from '../../window.js';
import { css } from './style.js';
import { isV7 } from '../../look.js';
import { session, can } from '../../session.js';
import { dayShort } from '../../kit/v7.js';

const TICKED = [];           // rows ticked in this tab: a ticked task leaves the worker's list, so Done today keeps it here
let OFF = null;

const dayWords = ymd => { try { return new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }); } catch { return ''; } };
const clock = iso => (iso ? new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '');
const errText = e => (e && e.message) || 'Something went wrong.';

async function loadData() {
  const args = bellArgs();
  const team = args.role !== 'client' && !args.asClient;
  const email = (args.me || {}).email;
  const [bell, pl, ac] = await Promise.all([loadBell(args), team ? plans(email) : null, team ? actionsAll() : null]);
  setCount(bell);
  /* the next workday's board, only when it can be planned (from 3pm Central, and all weekend) */
  const b0 = pl && pl.data;
  const nx = b0 && b0.can_plan_tomorrow && b0.tomorrow ? await plansFor(email, b0.tomorrow) : null;
  /* who and which day come from the /api/mywork answer (the roster name and the worker's own date), as v5 does
     (my-day/index.js:69, :263): the real /api/me carries no name, and the browser's UTC date is tomorrow after 6pm Central */
  const p = bell.person || {};
  const person = { name: p.name || (args.me || {}).name || '', role: p.role || '', email };
  /* writes: Mark done, + Task, I'm out today, Post my plan. Never for a view only teammate (2026-12-01 audit, ISO-2). */
  return { bell, board: b0, next: nx && nx.data, tasks: ac && ac.data, tasksError: ac && !ac.data ? msg(ac.error) || 'no answer' : '',
    team, writes: team && can(session()), person, today: (b0 && b0.today) || bell.today || localDate(DEFAULT_TZ) };
}
/** The "+ Task" body this page sends for this day and person (v5 my-day/index.js:263). */
export const taskBody = (d, text, brand) => addTaskBody({ text, owner: d.person.name, today: d.today, brand });
export { loadData };

/* a write, with the button busy while it runs and the failure said in words */
async function act(btn, name, body, said) {
  if (btn) { btn.setAttribute('aria-disabled', 'true'); btn.classList.add('busy'); }
  try { const j = await bellWrite(name, body); if (said) toast(said, { tone: 'good' }); return j; }
  catch (e) { if (btn) { btn.removeAttribute('aria-disabled'); btn.classList.remove('busy'); } toast('Not saved: ' + errText(e), { tone: 'bad' }); return null; }
}

function tickButton(it) {
  const t = tickOf(it);
  if (!t || !can(session())) return null;
  const b = button('Mark done', { size: 'sm', icon: 'check', onClick: async () => {
    const ok = await act(b, t.name, t.body, 'Done.');
    if (ok) TICKED.unshift({ text: it.text, at: 'just now' });
  } });
  b.setAttribute('aria-label', 'Mark done: ' + it.text);
  return b;
}
/* a My work row: its own button, plus Mark done when it can be ticked here; a grouped tasks row lists its tasks */
function myRow(r, lead) {
  if (r.items) {
    return h('div', null, rowNode({ ...r, btn: null }, { lead }),
      h('div', { class: 'bl-sub', role: 'list', 'aria-label': r.text }, r.items.map(it => rowNode(
        { text: it.text, brand: it.brand, by: it.from || 'Task', when: it.bucket === 'late' ? 'late' : it.due ? 'due ' + it.due : '' },
        { actions: tickButton(it) }))));
  }
  const tick = r.item ? tickButton(r.item) : null;
  const open = r.btn && r.btn.href && !(tick && r.btn.label === 'Open My day') ? button(r.btn.label || 'Open', { size: 'sm', kind: lead && r.btn.primary ? 'primary' : 'secondary', href: r.btn.href }) : null;
  if (open && r.btn.out) { open.target = '_blank'; open.rel = 'noopener'; }
  return rowNode(r, { lead, actions: tick || open ? [open, tick].filter(Boolean) : null });
}

function planBand(d) {
  const me = mine(d.board);
  if (!d.team || !me || (d.board.weekend && me.state === 'none')) return null;
  const change = label => (d.writes ? button(label, { size: 'sm', onClick: () => openPlan(me) }) : null);
  if (me.state === 'out') return card({ cls: 'md-plan' }, h('div', { class: 'md-plan-h' }, statusDot('quiet', 'You are out today.'), h('span', { class: 'sp' }), change('Working after all? Post my plan')));
  if (me.state === 'plan') return card({ cls: 'md-plan' }, h('div', { class: 'md-plan-h' }, h('b', null, 'Your plan for today'), statusDot('good', 'posted ' + clock(me.plan && me.plan.at)), h('span', { class: 'sp' }), change('Change it')),
    h('ul', null, (me.items || []).map(x => h('li', null, x))));
  return card({ cls: 'md-plan' }, h('div', { class: 'md-plan-h' }, h('b', null, 'Your plan for today'), statusDot('quiet', 'not posted yet'), h('span', { class: 'sp' }), change('Post my plan')));
}
function openPlan(me) {
  const box = h('textarea', { rows: 7, 'aria-label': 'Your plan for today', placeholder: 'One thing per line.\nNorthlake Golf: brief batch 16\nHarbor & Pine: recut the best video' });
  if (me && me.items && me.items.length) box.value = me.items.join('\n');
  const save = button('Post my plan', { kind: 'primary', onClick: async () => {
    if (!planLines(box.value).length) { box.focus(); return toast('Write at least one thing for today.'); }
    if (await act(save, 'mywork.plan', planBody(box.value), 'Your plan is in.')) s.close();
  } });
  const s = sheet({ title: 'Your plan for today', body: h('div', { class: 'md-form' },
    h('p', { class: 'md-none' }, 'What you are working on today, one thing per line. It goes on the team check-in, the same as Post my plan in Slack.'), box, save) });
  setTimeout(() => box.focus(), 30);
}
function askOut() {
  const yes = button("Yes, I'm out today", { kind: 'primary', onClick: async () => { if (await act(yes, 'mywork.plan', { ...OUT }, 'Marked out today. The team sees it on the check-in.')) s.close(); } });
  const s = sheet({ title: 'Out today?', body: h('div', { class: 'md-form' },
    h('p', { class: 'md-none' }, 'The team sees "out today" on the check-in, in Slack too. If you are working after all, post your plan and it replaces this.'),
    h('div', { class: 'md-acts' }, yes, button('Cancel', { kind: 'ghost', onClick: () => s.close() }))) });
}
function addTask(d, brand) {
  /* a task with no owner lands on nobody's list: without the roster name, say so instead of saving it */
  if (!d.person.name) return toast('Your own list could not be read just now, so a task cannot be added. Try again in a minute.', { tone: 'bad' });
  const f = field({ label: 'What needs doing?', placeholder: 'Send the recut brief', maxlength: 200 });
  const input = f.querySelector('input');
  const add = button('Add to today', { kind: 'primary', onClick: async () => {
    const text = input.value.trim();
    if (!text) return input.focus();
    if (await act(add, 'actions.add', taskBody(d, text, brand), 'Added to today.')) s.close();
  } });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') add.click(); });
  const s = sheet({ title: 'Add a task', body: h('div', { class: 'md-form' }, f, add) });
  setTimeout(() => input.focus(), 30);
}

function group(title, rows, none, { note, lead = false, draw = myRow } = {}) {
  return card({ title, note, action: count(rows.length, 'quiet') },
    rows.length ? h('div', { class: 'bl-list' }, rows.map((r, i) => draw(r, lead && i === 0))) : h('p', { class: 'md-none' }, none));
}

function draw(el, ctx, d) {
  css();
  const { bell, team } = d;
  const n = countOf(bell);
  const { mine: own, agency } = split(bell);
  const me = mine(d.board);
  ctx.setHead({ title: isV7() ? 'Tasks' : 'My day', sub: (d.person.name ? d.person.name + ', ' : '') + (isV7() ? dayShort(d.today) : dayWords(d.today)),
    actions: isV7() ? [] : d.writes ? [me && me.state !== 'out' ? button("I'm out today", { kind: 'ghost', size: 'sm', onClick: askOut }) : null, button('Task', { size: 'sm', icon: 'plus', onClick: () => addTask(d, ctx.brand) })].filter(Boolean) : [] });
  if (isV7()) { const at = location.hash.split('?')[0]; import('./myday7.js').then(V => { if (location.hash.split('?')[0] !== at || !el.isConnected) return; V.renderMyDay7(el, ctx, d, { act, openPlan, askOut, addTask, TICKED, clock }); }); return; }
  const failed = bell.failed && bell.failed.length ? 'Could not read: ' + bell.failed.join(', ') : null;
  const done = [...TICKED.map(t => ({ text: t.text, sub: t.at })), ...(bell.done || []).map(r => ({ text: r.text, sub: [r.brand, r.by].filter(Boolean).join(', ') }))];
  el.replaceChildren(h('div', { class: 'md-page' },
    h('div', { class: 'md-top' },
      h('div', { class: 'md-count', role: 'status' }, h('b', { class: 'num' }, String(n)), h('span', null, countWords(n) + ' today')),
      bell.error ? h('p', { class: 'md-none' }, bell.error) : null),
    h('div', { class: 'md-cols' },
      h('div', { class: 'md-main' },
        planBand(d),
        group('Needs you', own, bell.error && !own.length ? bell.error : 'Nothing needs you today.', { lead: true }),
        team ? group('Waiting across the agency', agency, failed ? 'Nothing found in what could be read.' : 'Nothing is waiting on the team.', { note: failed || 'Every brand, the same rows as the bell' }) : null,
        team ? group('This week', weekRows(bell), 'Nothing else is due this week.') : null),
      h('aside', { class: 'md-side' },
        card({ title: 'Done today', action: count(done.length, 'quiet') },
          done.length ? h('div', null, done.map(x => h('div', { class: 'md-done' }, ic('check'), h('span', null, x.text, x.sub ? h('small', null, x.sub) : null))))
            : h('p', { class: 'md-none' }, 'Nothing ticked off yet.'))))));
}

export default {
  /* Menu v2: the new look calls it Tasks (Work > Tasks) */
  title: () => (isV7() ? 'Tasks' : 'My day'),
  controls: [],
  load: () => loadData(),
  render(el, ctx, d) {
    draw(el, ctx, d);
    /* a write anywhere (here, the bell, Notifications) reads the bell again: draw again from it, no reload */
    if (OFF) OFF();
    const on = async () => { if (!el.isConnected) return; const next = await loadData(); if (el.isConnected) draw(el, ctx, next); };
    window.addEventListener('lx:bell', on);
    OFF = () => { window.removeEventListener('lx:bell', on); OFF = null; };
  },
  cleanup() { if (OFF) OFF(); },
};
