/* My day on v7 (?v7=1). One question: what do I do today, across every brand?
   One job: tick a task off (actions.done / mywork.done), add one (actions.add), post a plan or say out (mywork.plan).
   The big number is countOf(bell), the bell's own count, so it always matches the badge and Notifications.
   Needs you is grouped by brand (rows with no brand last, "Across brands"); the agency's waiting rows and This week
   follow; Done today sits in the side column. load(), the writes and the sheets are index.js's, passed in. */

import { h, ic, svgNode } from '../../kit/v7-dom.js';
import { card, btn, stateBox, rise } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { session, can } from '../../session.js';
import { split, weekRows, tickOf, mine, countOf } from './model.js';
import { byBrand, row7, rowsCss, linkBtn, dueWords } from './rows7.js';

/* the signature: the day as a ring around the count; the ring fills in ember as you tick things off
   (done today against done + what still needs you, the same 10 the bell shows) */
function ring(done, n) {
  const total = done + n, f = total ? done / total : 0, r = 50, c = 2 * Math.PI * r;
  const svg = svgNode('<svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true"><circle cx="60" cy="60" r="' + r + '" fill="none" stroke="currentColor" stroke-opacity=".1" stroke-width="10"/>'
    + '<circle class="md7-arc" cx="60" cy="60" r="' + r + '" fill="none" stroke="var(--ember)" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (c * f).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 60 60)"/></svg>');
  return h('span', { class: 'md7-ring', role: 'img', 'aria-label': n + ' need you, ' + done + ' done today' }, svg, h('b', { class: 'num' }, String(n)));
}

/** renderMyDay7(el, ctx, d, { act, openPlan, TICKED, clock }) */
export function renderMyDay7(el, ctx, d, o) {
  rowsCss(); css();
  const { bell, team } = d;
  const n = countOf(bell);
  const { mine: own, agency } = split(bell);
  const me = mine(d.board);

  const tick = it => {
    const t = tickOf(it);
    if (!t || !can(session())) return null;
    const b = btn('Mark done', { icon: 'check', aria: 'Mark done: ' + it.text, onClick: async () => {
      const ok = await o.act(b, t.name, t.body, 'Done.');
      if (ok) o.TICKED.unshift({ text: it.text, at: 'just now' });
    } });
    return b;
  };
  const rowOf = (r, opt = {}) => {
    if (r.items) {
      const node = row7({ ...r, items: null, btn: null }, opt);
      node.querySelector('.rw7-t').append(h('ul', { class: 'rw7-sub md7-sub' }, r.items.map(it => h('li', null,
        h('span', null, it.text, it.brand && !opt.hideBrand && !String(it.text).includes(it.brand) ? h('small', null, it.brand) : null,
          it.bucket === 'late' ? h('small', { class: 'late' }, 'late') : it.due ? h('small', null, 'due ' + dueWords(it.due)) : null),
        tick(it)))));
      return node;
    }
    const t = r.item ? tick(r.item) : null;
    if (!t) return row7(r, opt);
    const open = r.btn && r.btn.href && r.btn.label !== 'Open My day' ? linkBtn(r.btn.label || 'Open', r.btn.href, { out: r.btn.out }) : null;
    return row7(r, { ...opt, actions: [open, t].filter(Boolean) });
  };

  /* the plan, beside the count */
  const plan = (() => {
    if (!team || !me || (d.board.weekend && me.state === 'none')) return null;
    const change = (label, kind) => (d.writes ? btn(label, { kind, onClick: () => o.openPlan(me) }) : null);
    const c = card({ title: me.state === 'out' ? 'You are out today' : 'Your plan for today', cls: 'md7-plan' + (me.state === 'plan' ? '' : ' empty'),
      head: h('span', { class: 'md7-pstate' + (me.state === 'plan' ? ' on' : '') }, me.state === 'plan' ? 'Posted ' + o.clock(me.plan && me.plan.at) : me.state === 'out' ? 'On the check-in' : 'Not posted yet') });
    const add = (...k) => c.append(...k.filter(Boolean));
    if (me.state === 'plan') add(h('ul', { class: 'md7-items' }, (me.items || []).map(x => h('li', null, x))), d.writes && h('div', { class: 'md7-pact' }, change('Change it', '')));
    else if (me.state === 'out') add(h('p', { class: 'md7-ptext' }, 'The team sees you are out. Working after all? Post your plan and it replaces this.'), d.writes && h('div', { class: 'md7-pact' }, change('Post my plan', '')));
    else add(h('p', { class: 'md7-ptext' }, 'One line per thing you are working on. It goes on the team check-in, the same as in Slack.'), d.writes && h('div', { class: 'md7-pact' }, change('Post my plan', '')));
    return c;
  })();

  const done = [...o.TICKED.map(t => ({ text: t.text, sub: t.at })), ...(bell.done || []).map(r => ({ text: r.text, sub: [r.brand, r.by].filter(Boolean).join(' · ') }))];
  const top = h('div', { class: 'md7-top' + (plan ? '' : ' solo') },
    h('div', { class: 'md7-count', role: 'status' },
      h('p', { class: 'md7-ask' }, team ? 'What do I do today, across every brand?' : 'What is waiting on you today?'),
      h('div', { class: 'md7-n' }, ring(done.length, n), h('div', { class: 'md7-nt' },
        h('span', null, (n === 1 ? 'needs you' : 'need you') + ' today'),
        h('small', null, [done.length + ' done', team ? own.length + ' yours' : null, team ? agency.length + ' across the agency' : null].filter(Boolean).join(' · ')),
        d.writes ? h('div', { class: 'md7-acts' }, ...[btn('Add a task', { icon: 'plus', onClick: () => o.addTask(d, ctx.brand) }), me && me.state !== 'out' ? btn("I'm out today", { kind: 'quiet', onClick: o.askOut }) : null].filter(Boolean)) : null))),
    plan);
  const err = bell.error ? h('p', { class: 'md7-err', role: 'alert' }, ic('alert'), bell.error) : null;

  /* Needs you, one section per brand */
  const groups = byBrand(own);
  const needs = card({ title: team ? 'Needs you, by brand' : 'Waiting on you', cls: 'md7-needs', head: h('span', { class: 'rw7-count' + (own.length ? ' hot' : '') }, String(own.length)) });
  if (!groups.length) needs.append(stateBox({ kind: 'empty', title: 'Nothing needs you today', text: bell.error ? 'Only what loaded is shown.' : 'New asks show here and on the bell.' }));
  else groups.forEach(({ brand, none, rows }, i) => needs.append(h('section', { class: 'md7-brand' },
    h('header', { class: 'md7-bh' }, h('h3', { class: none ? 'none' : '' }, brand), h('span', null, rows.length + (rows.length === 1 ? ' thing' : ' things'))),
    h('ul', { class: 'rw7-list' }, rows.map((r, j) => rowOf(r, { hideBrand: !none, lead: i === 0 && j === 0 }))))));

  const failed = bell.failed && bell.failed.length ? 'Could not read: ' + bell.failed.join(', ') + '.' : null;
  const listCard = (title, rows, empty, cls) => {
    const c = card({ title, cls, head: h('span', { class: 'rw7-count' }, String(rows.length)) });
    c.append(rows.length ? h('ul', { class: 'rw7-list' }, rows.map(r => rowOf(r))) : h('p', { class: 'rw7-none' }, empty));
    return c;
  };
  const agencyCard = team ? listCard('Waiting across the agency', agency, failed ? 'Nothing found in what loaded. ' + failed : 'Nothing is waiting on the team.', 'md7-agency') : null;
  if (agencyCard && failed && agency.length) agencyCard.append(h('p', { class: 'rw7-none' }, failed));
  const week = team ? listCard('Later this week', weekRows(bell), 'Nothing else is due this week.', 'md7-week') : null;

  const doneCard = card({ title: 'Done today', sub: 'What you ticked off today.', cls: 'md7-done', head: h('span', { class: 'rw7-count' }, String(done.length)) });
  doneCard.append(done.length ? h('ul', { class: 'md7-dl' }, done.map(x => h('li', null, ic('check'), h('span', null, x.text, x.sub ? h('small', null, x.sub) : null))))
    : h('p', { class: 'rw7-none' }, 'Nothing ticked off yet.'));

  const page = h('div', { class: 'l7 md7' }, ...[top, err].filter(Boolean),
    h('div', { class: 'md7-cols' },
      h('div', { class: 'md7-main' }, ...[rise(needs, 0), agencyCard ? rise(agencyCard, 60) : null].filter(Boolean)),
      h('aside', { class: 'md7-side' }, ...[week ? rise(week, 40) : null, rise(doneCard, 80)].filter(Boolean))));
  el.replaceChildren(page);
}

function css() {
  addStyles('myday7', `
.l7.md7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.md7-top { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: var(--gap); align-items: stretch; }
.md7-top.solo { grid-template-columns: minmax(0, 1fr); }
.md7-count { display: flex; flex-direction: column; justify-content: center; gap: 8px; padding: 8px 12px; min-width: 0; }
.md7-ask { margin: 0; font-size: 16px; font-weight: 600; color: var(--ink); }
.md7-n { display: flex; align-items: center; gap: 20px; }
.md7-nt > span { font-size: 20px; font-weight: 600; color: var(--ink); }
.md7-count small { font-size: var(--t1); color: var(--muted); }
.md7-plan .l7-card-h, .md7-needs .l7-card-h, .md7-agency .l7-card-h, .md7-week .l7-card-h, .md7-done .l7-card-h { justify-content: space-between; }
.md7-pstate { font-size: var(--t1); font-weight: 600; color: var(--muted); }
.md7-pstate.on { color: var(--good); }
.md7-items { margin: 0; padding: 0 12px 0 32px; display: flex; flex-direction: column; gap: 6px; font-size: 15px; color: var(--ink); }
.md7-ptext { margin: 0; padding: 0 12px; text-align: left; font-size: var(--t2); line-height: 1.5; color: var(--ink-2); }
.md7-pact { display: flex; gap: 8px; padding: 14px 12px 4px; }
.md7-cols { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: var(--gap); align-items: start; }
.md7-main, .md7-side { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }
.md7-brand + .md7-brand { margin-top: 8px; padding-top: 12px; position: relative; }
.md7-brand + .md7-brand::before { content: ''; position: absolute; top: 0; left: 12px; right: 12px; height: 1px; background: var(--line); }
.md7-bh { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 4px 12px 0; }
.md7-bh h3 { margin: 0; font-size: 15px; font-weight: 600; color: var(--ink); }
.md7-bh h3.none { color: var(--ink-2); }
.md7-bh span { font-size: var(--t1); color: var(--muted); }
.md7-sub { list-style: none; padding-left: 0; gap: 8px; }
.md7-sub li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; border-top: 1px dashed var(--line); }
.md7-sub li > span { min-width: 0; }
.md7-sub small { white-space: nowrap; margin-left: 8px; }
.md7-sub small.late { color: var(--ember); font-weight: 600; }
.md7-sub .l7-btn { height: 32px; flex: none; }
.md7-dl { list-style: none; margin: 0; padding: 0 12px; display: flex; flex-direction: column; }
.md7-dl li { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 10px; padding: 10px 0; border-top: 1px solid var(--line); font-size: var(--t2); color: var(--ink); }
.md7-dl li:first-child { border-top: 0; }
.md7-dl .ic { width: 16px; height: 16px; color: var(--good); margin-top: 2px; }
.md7-dl small { display: block; color: var(--muted); font-size: var(--t1); margin-top: 2px; }
.md7-side .rw7 { grid-template-columns: 32px minmax(0, 1fr); }
.md7-side .rw7-go { grid-column: 2; justify-content: flex-start; }
.md7-side .rw7.nomark { grid-template-columns: minmax(0, 1fr); }
.md7-side .rw7.nomark .rw7-go { grid-column: 1; }
.md7-n { align-items: center; }
.md7-err { margin: 0 12px; display: flex; gap: 8px; align-items: flex-start; font-size: var(--t2); color: var(--ink); }
.md7-err .ic { width: 16px; height: 16px; color: var(--bad); flex: none; margin-top: 2px; }
.md7-ring { position: relative; display: inline-grid; place-items: center; width: 120px; height: 120px; color: var(--ink); flex: none; }
.md7-ring svg { position: absolute; inset: 0; }
.md7-ring b { font-size: 48px; line-height: 1; font-weight: 600; letter-spacing: -.02em; color: var(--ember); font-variant-numeric: tabular-nums; }
.md7-nt { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.md7-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.md7-arc { transition: stroke-dasharray .5s cubic-bezier(.2, .8, .2, 1); }
@media (prefers-reduced-motion: reduce) { .md7-arc { transition: none; } }
@media (max-width: 1100px) { .md7-top { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 1100px) { .md7-cols { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) { .md7-sub li { flex-direction: column; align-items: flex-start; } .md7-top { grid-template-columns: minmax(0, 1fr); } .md7-ring { width: 96px; height: 96px; } .md7-ring svg { width: 96px; height: 96px; } .md7-ring b { font-size: 38px; } }
`);
}
