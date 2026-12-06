/* Agency > Team on the v7 design system (profit/DESIGN.md 5i), behind the look switch (look.js isV7, ?v7=1).
   index.js hands off here only in the new look; the old look never loads this file. Read only, same reads as the old
   page (reads.js loadTeam, through index.js load()) plus the production board (creative/reads.js boardFor('all')) and
   the comments that name me (mentionsFor()).

   The page's question: who has too much this week? (page plan page-plan-team.md, 2026-12-06)
   Top to bottom:
     1. The question and the answer in a sentence.
     2. Each person's week (wide): busiest first, a load bar against the full-week line (10 tasks; ember at or over
        the line, a red start for late work), open and late, a state in words, their cards and open comments. A row
        opens the person's sheet: their week by day, their Asana tasks (late first, out to Asana), their production
        cards (into Production). ?person=<key> reopens it on reload.
     3. Comments for you: the @mentions of the signed-in person; a row opens the card in Production.
     4. Comments waiting on each person: open notes on the cards they own, by person, folded past 3 people.
     5. No owner and Today's check-in, side by side (short lists).
   Cut on purpose (the plan): the KPI tile row, the who-does-what-by-brand table, history charts. */

import { h, ic } from '../../kit/v7-dom.js';
import { card, btn, sheet7, stateBox, skeleton7, pageAsk, statGrid, relTime } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { canOpen, shortDay } from '../approvals/model.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { boardFor, mentionsFor } from '../creative/reads.js';
import { query, setParam } from '../creative/sheet.js';
import { teamModel } from './reads.js';
import { joinTeam, answerLine, loadOf, waitingGroups, cardHref, safeUrl, firstName, plural } from './team7-model.js';
import { TEAM7_CSS } from './team7-css.js';

let ALIVE = false, TICKET = 0, SHEET = null;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const wd = d => WD[new Date(d + 'T12:00:00Z').getUTCDay()];
const STAGE = { brief: 'Brief', making: 'Making', review: 'In review', ready: 'Ready', scheduled: 'Scheduled' };
/* a neutral person mark: initials avatars are banned in v7 (audit 2026-12-06); no team photos are synced yet */
const NS = 'http://www.w3.org/2000/svg';
const personMark = () => {
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: '16', height: '16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' })) svg.setAttribute(k, v);
  const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', '12'); c.setAttribute('cy', '8'); c.setAttribute('r', '4');
  const b = document.createElementNS(NS, 'path'); b.setAttribute('d', 'M4.5 21a7.5 7.5 0 0 1 15 0');
  svg.append(c, b); return svg;
};
const avatar = (name, sm) => h('span', { class: 't7-av' + (sm ? ' sm' : ''), 'aria-hidden': 'true' }, personMark());
const chipOf = st => h('span', { class: 'l7-state' + (st.tone ? ' ' + st.tone : '') }, ic(st.icon), st.text);
const dueTag = t => (t.late ? h('span', { class: 't7-due bad' }, ic('alert'), 'Late, due ' + shortDay(t.due)) : t.due ? h('span', { class: 't7-due' }, ic('clock'), wd(t.due) + ' ' + shortDay(t.due)) : null);
const comments = n => (n === 1 ? '1 open comment' : n + ' open comments');

export function renderTeam7(el, ctx, d) { run(el, ctx, d); }
export function cleanupTeam7() { ALIVE = false; TICKET++; if (SHEET) { try { SHEET.close(); } catch {} SHEET = null; } }

function run(el, ctx, d) {
  addStyles('team7-css', TEAM7_CSS);
  const my = ++TICKET;
  ALIVE = true;
  const alive = () => my === TICKET && ALIVE;
  ctx.setHead({ title: 'Team' });
  if (!canOpen(ctx.session) || !d || d.refused) {
    el.replaceChildren(h('div', { class: 'l7 t7' }, stateBox({ kind: 'noaccess', title: 'Team is for the team', text: "This page shows who is working on what across every brand, so a client login cannot open it." })));
    return;
  }
  el.replaceChildren(h('div', { class: 'l7 t7' }, skeleton7('rows', { n: 6 }), skeleton7('rows', { n: 3 })));
  Promise.all([boardFor('all').catch(() => ({ data: null, state: 'error' })), mentionsFor()]).then(([board, ment]) => {
    if (!alive()) return;
    try { page(el, ctx, d, board, ment); }
    catch (e) { el.replaceChildren(h('div', { class: 'l7 t7' }, stateBox({ kind: 'error', title: 'Team did not draw', text: (e && e.message) || 'Try again in a minute.', action: 'Try again', onAction: () => run(el, ctx, d) }))); }
  });
}

function page(el, ctx, d, boardAns, ment) {
  const m = teamModel(d);
  const board = boardAns && boardAns.data;
  const j = joinTeam(m, board);
  const span = m.week.length ? shortDay(m.week[0]) + ' to ' + shortDay(m.week[m.week.length - 1]) : 'This week';
  const src = [headSource({ id: 'asana', name: 'Asana', asOf: d.workload && d.workload.as_of, shelf: SHELF.live }),
    headSource({ id: 'production', name: 'Production', asOf: boardAns && boardAns.asOf, error: board ? null : 'Production did not answer', shelf: SHELF.live })];
  ctx.setHead({ title: 'Team', asOf: headAsOf(src), sources: src });

  const openPerson = p => { SHEET = personSheet(p, m, j); setParam('person', p.key); };

  /* 2. each person's week */
  const loadCard = card({ title: "Each person's week", win: span, cls: 't7-loadc' });
  if (!j.people.length) loadCard.append(stateBox({ kind: 'empty', title: 'Nothing due this week', text: 'No one has open Asana tasks or production cards this week.' }));
  else {
    loadCard.append(h('div', { class: 't7-key', 'aria-hidden': 'true' },
      h('span', null, h('i', { class: 'ln' }), 'Full week, ' + m.busy + ' tasks'),
      h('span', null, h('i', { class: 'ov' }), 'At or over the line'),
      h('span', null, h('i', { class: 'lt' }), 'Late')));
    loadCard.append(h('div', { class: 't7-load', role: 'list', 'aria-label': 'Load per person, busiest first' },
      h('div', { class: 't7-cols', 'aria-hidden': 'true' }, h('span', null, 'Person'), h('span', null, 'Tasks against a full week'), h('span', null, 'Open'), h('span', null, 'State'), h('span', null, 'Production')),
      j.people.map(p => personRow(p, m, j.cardsOk, () => openPerson(p)))));
  }

  /* 3. comments for you */
  const meName = (ctx.session && ctx.session.me && ctx.session.me.name) || '';
  const mentCard = card({ title: 'Comments for you', win: ment && ment.unread ? ment.unread + ' new' : null });
  const mlist = (ment && ment.mentions) || [];
  if (ment == null) mentCard.append(stateBox({ kind: 'error', title: 'Your comments could not be read', text: 'Production did not answer. They show here on the next read.' }));
  else if (!mlist.length) mentCard.append(stateBox({ kind: 'empty', title: 'No comments for you', text: 'When someone writes @' + (ment.person || firstName(meName) || 'your name') + ' on a card, it shows here.' }));
  else mentCard.append(...folded(mlist, 6, x => mentionRow(x), 'comments'));

  /* 4. comments waiting on each person */
  const waitCard = card({ title: 'Comments waiting on each person', win: j.cardsOk ? comments(j.comments) : null });
  if (!j.cardsOk) waitCard.append(stateBox({ kind: 'error', title: 'Production did not answer', text: 'Open comments on cards show here once the board can be read.' }));
  else {
    const groups = waitingGroups(j, board);
    if (!groups.length) waitCard.append(stateBox({ kind: 'empty', title: 'No open comments', text: 'Every comment on a card in production is answered.' }));
    else waitCard.append(...folded(groups, 3, g => groupBlock(g), 'people'));
  }

  /* 5. no owner + today's check-in */
  const noCard = card({ title: 'No owner', win: m.noOwner.length ? plural(m.noOwner.length, 'task') : null });
  if (!m.noOwner.length) noCard.append(stateBox({ kind: 'empty', title: 'Every task has an owner', text: 'Open Asana tasks due this week or late all have someone on them.' }));
  else noCard.append(h('ul', { class: 't7-list', 'aria-label': 'Tasks with no owner' }, m.noOwner.map(t => h('li', null, taskRow(t)))));
  const ci = m.checkin;
  const ciCard = card({ title: "Today's check-in", win: ci && !ci.weekend ? `${ci.counts.plan || 0} in, ${ci.counts.out || 0} out, ${ci.counts.none || 0} not yet` : null, cls: 't7-ci' });
  if (!ci) ciCard.append(stateBox({ kind: 'error', title: "Today's check-in did not answer", text: 'Plans posted from My day or Slack show here on the next read.' }));
  else if (ci.weekend) ciCard.append(stateBox({ kind: 'empty', title: 'Weekend, no check-in', text: 'The daily check-in runs Monday to Friday.' }));
  else if (!ci.rows.length) ciCard.append(stateBox({ kind: 'empty', title: 'No one is on the check-in list yet', text: 'People are added to the daily check-in in Agency settings.' }));
  else ciCard.append(h('ul', { class: 't7-list', 'aria-label': "Today's check-in" }, ci.rows.map(r => h('li', null, checkinRow(r)))));

  const root = h('div', { class: 'l7 t7' },
    pageAsk({ q: 'Who has too much this week?', a: answerLine(m, j, m.busy) }),
    m.errors.length ? h('p', { class: 't7-warn', role: 'status' }, ic('alert'), 'Some Asana projects did not answer, so their tasks are missing: ' + m.errors.join(', ')) : null,
    loadCard, mentCard, waitCard, h('div', { class: 't7-pair' }, noCard, ciCard));
  el.replaceChildren(root);

  const want = query().get('person');
  const p = want && j.people.find(x => x.key === want);
  if (p) openPerson(p); else if (want) setParam('person', null);
}

/** A list that shows `n` first and the rest behind one button (the button goes once the rest is shown). */
function folded(items, n, draw, noun) {
  const list = h('ul', { class: 't7-list' }, items.slice(0, n).map(x => h('li', null, draw(x))));
  if (items.length <= n) return [list];
  const more = h('div', { class: 't7-more' });
  const b = btn('Show ' + (items.length - n) + ' more ' + noun, { kind: 'quiet', icon: 'chevron', onClick: () => {
    const rest = items.slice(n).map(x => h('li', null, draw(x)));
    list.append(...rest); more.remove();
    const f = rest[0] && rest[0].querySelector('a, button'); if (f) f.focus({ preventScroll: true });
  } });
  more.append(b);
  return [list, more];
}

function personRow(p, m, cardsOk, onOpen) {
  const L = loadOf(p, m.busy);
  const late = L.n ? Math.min(1, L.late / L.n) * L.share : 0;
  const bar = h('span', { class: 't7-bar', 'aria-hidden': 'true' },
    h('span', { class: 't7-fill' + (L.over ? ' over' : ''), style: `width:${(L.share * 100).toFixed(1)}%` }),
    late ? h('span', { class: 't7-late', style: `width:${(late * 100).toFixed(1)}%` }) : null,
    h('span', { class: 't7-line', style: `left:${(L.line * 100).toFixed(1)}%` }));
  const cardsLine = !cardsOk ? h('span', { class: 't7-cards' }, 'Production did not answer')
    : h('span', { class: 't7-cards' }, p.nCards ? plural(p.nCards, 'card') : 'No cards', h('small', null, p.notes ? comments(p.notes) : 'No open comments'));
  const said = `${p.name}${p.role ? ', ' + p.role : ''}: ${plural(L.n, 'open task')}${L.late ? ', ' + L.late + ' late' : ''}, ${p.state.text}` + (cardsOk ? `, ${plural(p.nCards, 'card')}, ${comments(p.notes)}` : '') + '. Open their week.';
  return h('div', { role: 'listitem' }, h('button', { type: 'button', class: 't7-row', 'aria-label': said, onclick: onOpen },
    h('span', { class: 't7-who' }, avatar(p.name), h('span', null, h('span', { class: 't7-nm', title: p.name }, p.name), h('span', { class: 't7-role' }, p.role || (p.asana ? 'On the team' : 'Production only')))),
    bar,
    h('span', { class: 't7-nums' }, h('b', null, plural(L.n, 'task')), L.late ? h('small', { class: 'bad' }, L.late + ' late') : h('small', null, 'none late')),
    h('span', { class: 't7-st' }, chipOf(p.state)),
    cardsLine));
}

function mentionRow(x) {
  return h('a', { class: 't7-item', href: cardHref(x.act_id, x.card_id) },
    avatar(x.who, true),
    h('span', { class: 't7-it' }, h('b', null, (x.who || 'Someone') + ' on #' + x.num + ' ' + (x.title || '')), h('small', null, x.brand || ''), h('p', null, x.body || '')),
    h('span', { class: 't7-side' }, x.unread ? h('span', { class: 't7-new' }, 'New') : null, h('span', { title: x.created_at ? new Date(x.created_at).toLocaleString('en-US') : null }, x.created_at ? relTime(x.created_at) : '')));
}

function cardRow(c, { count = true } = {}) {
  return h('a', { class: 't7-item noav', href: cardHref(c.act_id, c.id) },
    h('span', { class: 't7-it' }, h('b', null, '#' + c.num + ' ' + (c.title || '')), h('small', null, [c.brand, STAGE[c.board] || c.board].filter(Boolean).join(', '))),
    h('span', { class: 't7-side' }, count && c.open_notes ? h('span', { class: 't7-cnt' }, ic('edit'), comments(c.open_notes)) : null, c.due ? dueTag({ due: c.due, late: c.late }) : null));
}

function groupBlock(g) {
  return h('div', { class: 't7-group' },
    h('div', { class: 't7-gh' }, avatar(g.name === 'No owner' ? '?' : g.name, true), h('b', { title: g.name }, g.name), h('small', null, comments(g.notes))),
    h('ul', { class: 't7-list', 'aria-label': 'Cards waiting on ' + g.name }, g.cards.map(c => h('li', null, cardRow(c, { count: g.cards.length > 1 })))));
}

function taskRow(t) {
  const url = safeUrl(t.url);
  const kids = [h('span', { class: 't7-it' }, h('b', null, t.name), h('small', null, [t.brand_name, t.section].filter(Boolean).join(', '))),
    h('span', { class: 't7-side' }, dueTag(t), url ? h('span', { class: 't7-ext' }, ic('external'), 'Asana') : null)];
  return url ? h('a', { class: 't7-item noav', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': t.name + ', open in Asana' }, ...kids) : h('div', { class: 't7-item noav' }, ...kids);
}

function checkinRow(r) {
  const tone = r.state === 'plan' ? 'good' : '';
  const icon = r.state === 'plan' ? 'check' : r.state === 'out' ? 'moon' : 'clock';
  return h('div', { class: 't7-item' }, avatar(r.name, true),
    h('span', { class: 't7-it' }, h('b', null, r.name),
      r.items.length ? r.items.map(x => h('small', null, x)) : h('small', null, r.state === 'out' ? 'Out today' : 'Nothing posted yet'),
      r.more ? h('small', null, 'and ' + r.more + ' more') : null, r.wrap || r.need ? h('small', null, r.wrap || 'Needs: ' + r.need) : null),
    h('span', { class: 't7-side' }, h('span', { class: 'l7-state' + (tone ? ' ' + tone : '') }, ic(icon), r.label)));
}

function personSheet(p, m, j) {
  const peak = j.busiest === p.key ? j.busyDay : null;
  const week = h('div', { class: 't7-wk' }, h('div', { class: 't7-wkg', role: 'list', 'aria-label': 'Tasks due each day' },
    m.week.map(dy => h('span', { class: dy === m.today ? 'now' : null, 'aria-hidden': 'true' }, wd(dy) + ' ' + (+dy.slice(8, 10)))),
    p.days.map(x => h('i', { role: 'listitem', class: [x.n ? '' : 'z', x.late ? 'late' : '', x.date === peak ? 'peak' : '', x.date === m.today ? 'now' : ''].filter(Boolean).join(' ') || null,
      'aria-label': wd(x.date) + ' ' + shortDay(x.date) + ': ' + (x.n ? x.n + ' due' : 'nothing due') + (x.late ? ', late' : '') + (x.date === m.today ? ', today' : '') + (x.date === peak ? ', the busiest day' : '') }, x.n ? String(x.n) : '0'))));
  const body = h('div', { class: 't7-sh' },
    statGrid([{ label: 'Open tasks', value: String(p.n) }, { label: 'Late', value: String(p.late) }, { label: 'Cards', value: String(p.nCards) }, { label: 'Open comments', value: String(p.notes) }]),
    h('div', null, h('h3', null, 'This week by day'), week, h('p', { class: 't7-sh-note' }, 'Outlined is today, and late work is counted there.' + (peak ? ' The orange day is the busiest one on the team.' : ''))),
    h('div', null, h('h3', null, 'Asana tasks'), p.tasks.length ? h('ul', { class: 't7-list' }, p.tasks.map(t => h('li', null, taskRow(t)))) : h('p', { class: 't7-sh-note' }, p.asana ? 'Nothing open in Asana is due this week.' : 'Not matched to anyone in Asana, so only their cards show.')),
    h('div', null, h('h3', null, 'Production cards'), p.cards.length ? h('ul', { class: 't7-list' }, p.cards.map(c => h('li', null, cardRow(c)))) : h('p', { class: 't7-sh-note' }, j.cardsOk ? 'No cards in production.' : 'Production did not answer.')),
    h('p', { class: 't7-sh-note' }, 'A full week is ' + m.busy + ' tasks. Tasks come from Asana and cards from Production; change them there.'));
  return sheet7({ title: p.name + ', this week', body, onClose: () => { if (query().get('person') === p.key) setParam('person', null); SHEET = null; } });
}
