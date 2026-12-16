/* Agency > Team: who has too much this week. The load per person (open tasks due this week plus late ones, from
   our own tasks or Asana as the answer's source says,
   by day, plus work with no date), the No owner list (tasks with nobody on them), today's check-in (who posted a plan, who is out) and who
   does what by brand. Read only: each person posts their own plan from My day or Slack. A person opens their list. */

import { h, put, swap, statusDot, pill, empty, errorState, avatar } from '../../kit.js';
import { sheet } from '../../kit/overlay.js';
import { canOpen, shortDay } from '../approvals/model.js';
import { loadTeam, teamModel } from './reads.js';
import { style as abStyle } from '../all-brands/style.js';
import { style as apStyle } from '../approvals/style.js';
import { addStyles } from '../../kit.js';
import { isV7 } from '../../look.js';

let TICKET = 0, V7MOD = null;

const CSS = `.tm-wk{display:grid;grid-template-columns:repeat(7,minmax(28px,1fr));gap:4px;min-width:220px}
.tm-wk i{display:grid;place-items:center;height:26px;border-radius:7px;background:var(--bg-sunk);font-style:normal;font-size:var(--fs-12);font-weight:600;color:var(--ink-2)}
.tm-wk i.z{color:transparent}.tm-wk i.late{background:var(--bad-bg);color:var(--bad)}.tm-wk i.now{box-shadow:inset 0 0 0 1.5px var(--ink)}
.tm-wk.h span{text-align:center;font-size:var(--fs-11);color:var(--muted)}.tm-wk.h span.now{color:var(--ink);font-weight:600}
.tm-bp{display:flex;flex-wrap:wrap;gap:6px}`;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const wd = d => WD[new Date(d + 'T12:00:00Z').getUTCDay()];

function openPerson(p, m) {
  const task = t => h('div', { class: 'ap-row', style: { gridTemplateColumns: 'minmax(0,1fr) auto' } },
    h('span', { class: 'ap-what' }, h('b', null, t.name), h('small', null, [t.brand_name, t.section].filter(Boolean).join(', '))),
    t.late ? pill('bad', 'Late, due ' + shortDay(t.due)) : h('span', { class: 'ap-age' }, wd(t.due) + ', ' + shortDay(t.due)));
  sheet({ title: p.name + ', this week', body: h('div', { class: 'ap-sheet' },
    h('div', { class: 'ab-strip' }, h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Due this week'), h('span', { class: 'v' }, String(p.n - p.late))),
      h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Late'), h('span', { class: 'v' }, String(p.late)))),
    p.tasks.length ? h('div', { class: 'ap-grp' }, p.tasks.map(task)) : empty({ title: 'Nothing due this week' }),
    p.undated.length ? h('div', { class: 'ap-grp' }, h('p', { class: 'ap-note' }, 'No date'), p.undated.map(t => h('div', { class: 'ap-row', style: { gridTemplateColumns: 'minmax(0,1fr)' } }, h('span', { class: 'ap-what' }, h('b', null, t.name), h('small', null, t.brand_name || ''))))) : null,
    h('p', { class: 'ap-note' }, 'A full week is ' + m.busy + ' tasks.')) });
}

function draw(el, d) {
  abStyle(); apStyle(); addStyles('tm6-css', CSS);
  const m = teamModel(d);
  const span = m.week.length ? shortDay(m.week[0]) + ' to ' + shortDay(m.week[m.week.length - 1]) : 'This week';
  const c = m.counts;
  const strip = h('div', { class: 'ab-strip' },
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Due this week, everyone'), h('span', { class: 'v' }, String(c.total)), h('span', { class: 's' }, span)),
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'Already late'), h('span', { class: 'v' }, String(c.late)), h('span', { class: 's' }, c.late ? m.people.filter(p => p.late).map(p => p.name.split(' ')[0]).join(', ') : 'nothing late')),
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, m.busy + ' or more this week'), h('span', { class: 'v' }, String(c.full)), h('span', { class: 's' }, c.full ? m.people.filter(p => p.full).map(p => p.name.split(' ')[0]).join(', ') : 'nobody over the line')),
    h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, 'No owner'), h('span', { class: 'v' }, String(c.noOwner)), h('span', { class: 's' }, c.noOwner ? 'tasks with nobody on them' : 'every task has someone')));
  const head = h('tr', null, h('th', { scope: 'col' }, 'Person'), h('th', { scope: 'col', style: { textAlign: 'left' } }, h('div', { class: 'tm-wk h' }, m.week.map(dy => h('span', { class: dy === m.today ? 'now' : null }, wd(dy) + ' ' + (+dy.slice(8, 10)))))), h('th', { scope: 'col' }, 'Total'));
  const load = h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Load per person'), h('p', null, 'Late first, then most tasks. Outlined = today (late work is counted there), red = late. Tap a person for their list.')),
    m.people.length ? h('div', { class: 'ab-scroll', style: { display: 'block' } }, h('table', { class: 'ab-t' }, h('thead', null, head),
      h('tbody', null, m.people.map(p => h('tr', { tabindex: '0', onClick: () => openPerson(p, m), onKeydown: e => { if (e.key === 'Enter') openPerson(p, m); } },
        h('td', null, h('span', { class: 'ab-name' }, avatar({ name: p.name }, { size: 28 }), h('span', null, p.name)), p.role ? h('div', { class: 'ab-st' }, p.role) : null),
        h('td', { class: 'l' }, h('div', { class: 'tm-wk' }, p.days.map(x => h('i', { class: (x.n ? '' : 'z') + (x.late ? ' late' : '') + (x.date === m.today ? ' now' : ''), title: wd(x.date) + ' ' + shortDay(x.date) + ': ' + (x.n ? x.n + ' due' : 'nothing due') }, x.n ? String(x.n) : '')))),
        h('td', null, h('b', null, String(p.n)), ' ', p.late ? pill('bad', p.late + ' late') : p.full ? pill('warn', 'Full week') : statusDot('good', 'Room')))))))
      : h('div', { class: 'ap-empty' }, empty({ title: 'No tasks due this week', text: m.words.none })));
  const noOwner = h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'No owner'), h('p', null, 'Open tasks due this week or late with nobody on them')),
    m.noOwner.length ? m.noOwner.map(t => h('div', { class: 'ap-row', style: { gridTemplateColumns: 'minmax(0,1fr) auto' } },
      h('span', { class: 'ap-what' }, h('b', null, t.name), h('small', null, [t.brand_name, t.section].filter(Boolean).join(', '))),
      t.late ? pill('bad', 'Late, due ' + shortDay(t.due)) : h('span', { class: 'ap-age' }, t.due ? wd(t.due) + ', ' + shortDay(t.due) : 'No date')))
      : h('p', { class: 'ap-note', style: { padding: '0 20px 16px' } }, 'Every task has someone on it.'),
    (m.clientTasks || []).length ? h('p', { class: 'ap-note', style: { padding: '0 20px 16px' } }, 'Client tasks (' + m.clientTasks.length + '): given to someone off the team, so not counted on a teammate.') : null);
  const ci = m.checkin;
  const checkin = ci ? h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Today\'s check-in'), h('p', null, ci.weekend ? 'Weekend, no check-in' : `${ci.counts.plan || 0} in, ${ci.counts.out || 0} out, ${ci.counts.none || 0} not yet`)),
    ci.rows.length ? ci.rows.map(r => h('div', { class: 'ap-row', style: { gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.4fr) auto' } },
      h('span', { class: 'ab-name' }, avatar({ name: r.name }, { size: 28 }), h('span', null, r.name)),
      h('span', { class: 'ap-what' }, r.items.length ? r.items.slice(0, 3).map(x => h('small', null, x.text)) : h('small', null, r.state === 'out' ? '' : 'Nothing posted yet'), r.items.length > 3 ? h('small', null, `and ${r.items.length - 3} more`) : null, r.wrap || r.need ? h('small', null, r.wrap ? 'wrap-up: ' + r.wrap : 'needs: ' + r.need) : null),
      statusDot(r.tone, r.label)))
      : h('p', { class: 'ap-note', style: { padding: '0 20px 16px' } }, 'No one is on the daily check-in list yet.'))
    : h('p', { class: 'ab-warn' }, 'Today\'s check-in did not answer, so it is left out.');
  const byBrand = h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Who does what, by brand'), h('p', null, 'Tasks due this week or late, per brand and person')),
    m.byBrand.length ? m.byBrand.map(b => h('div', { class: 'ap-row', style: { gridTemplateColumns: 'minmax(140px,.6fr) minmax(0,1.4fr) auto' } },
      h('b', null, b.name),
      h('span', { class: 'tm-bp' }, b.people.map(p => pill('quiet', p.name.split(' ')[0] + ' ' + p.n)), b.noOwner ? pill('warn', 'No owner ' + b.noOwner) : null),
      h('span', { class: 'ap-age' }, b.n === 1 ? '1 task' : b.n + ' tasks')))
      : h('p', { class: 'ap-note', style: { padding: '0 20px 16px' } }, 'No tasks this week.'));
  const owner = m.owner ? h('section', { class: 'ab-card' }, h('header', null, h('h3', null, 'Owner only')),
    h('div', { class: 'ab-figs', style: { padding: '0 20px 16px' } }, Object.entries(m.owner).filter(([, v]) => v == null || typeof v !== 'object').map(([k, v]) => h('span', null, h('small', null, k.replace(/_/g, ' ')), h('b', null, String(v ?? ''))))))
    : null;
  put(el, h('div', { class: 'ab' }, strip,
    m.errors.length ? h('p', { class: 'ab-warn' }, (m.words.source === 'asana' ? 'Some Asana projects did not answer' : 'Some tasks did not load') + ', so they are missing: ' + m.errors.join(', ')) : null,
    checkin, load, noOwner, byBrand, owner));
}

export default {
  title: 'Team',
  controls: [],
  async load(ctx) {
    if (!canOpen(ctx.session)) return { refused: true };
    return loadTeam();
  },
  render(el, ctx, d) {
    /* the new look has its own page (team7.js); the old look below is unchanged */
    if (isV7()) { const my = ++TICKET; import('./team7.js').then(M => { V7MOD = M; if (my === TICKET) M.renderTeam7(el, ctx, d); }); return; }
    ctx.setHead({ title: 'Team' });
    if (!d || d.refused) return put(el, empty({ title: 'The team\'s page', text: 'Team is for the team.', icon: 'lock' }));
    try { draw(el, d); } catch (e) { swap(el, errorState({ title: 'Could not draw Team', text: (e && e.message) || '' })); }
  },
  cleanup() { TICKET++; if (V7MOD) V7MOD.cleanupTeam7(); },
};
