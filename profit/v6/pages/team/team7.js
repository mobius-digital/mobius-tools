/* Agency > Team on the v7 design system (profit/DESIGN.md 5i), behind the look switch (look.js isV7, ?v7=1).
   index.js hands off here only in the new look; the old look never loads this file. Read only, same reads as the old
   page (reads.js loadTeam, through index.js load()) plus the production board (creative/reads.js boardFor('all')) and
   the comments that name me (mentionsFor()).

   The page's question: who has too much this week? (page plan page-plan-team.md, 2026-12-06)
   Top to bottom:
     1. The question and the answer in a sentence.
     2. Each person's week (wide): busiest first, a load bar against the full-week line (10 tasks; ember at or over
        the line, a red start for late work), open and late (the busiest person's count is the page's one large
        figure), a state in words (Over the line, Late, On track), their cards and open comments. A row opens the
        person's sheet: their week by day, their Asana tasks (late first, out to Asana), their production cards (into
        Production). The open comments count opens the same sheet on their cards with comments.
        ?person=<key>[&show=comments] reopens it on reload.
     3. Comments for you: the @mentions of the signed-in person, the quoted comment as the lead; opens the card.
     4. No owner (tasks, and cards with open comments nobody owns) and Today's check-in, side by side.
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
/* no person mark: a person is a name (DESIGN.md; initials avatars are banned and no team photos are synced) */
const chipOf = st => h('span', { class: 'l7-state' + (st.tone ? ' ' + st.tone : '') }, ic(st.icon), st.text);
/* a row says late once, in its state: "Over the line, 3 late" or "3 late" (the numbers column carries only the count) */
const rowState = (st, late) => (st.text === 'Late' && late ? { ...st, text: late + ' late' } : st);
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
    catch (e) { el.replaceChildren(h('div', { class: 'l7 t7' }, stateBox({ kind: 'error', title: 'Team did not load', text: (e && e.message) || 'Try again in a minute.', action: 'Try again', onAction: () => run(el, ctx, d) }))); }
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

  const openPerson = (p, show) => { SHEET = personSheet(p, m, j, show); setParam('person', p.key); setParam('show', show || null); };

  /* 2. each person's week */
  const loadCard = card({ title: "Workload this week", win: span, cls: 't7-loadc', sub: 'Open tasks and production cards per person this week, against a full week.' });
  if (!j.people.length) loadCard.append(stateBox({ kind: 'empty', title: 'Nothing due this week', text: 'No one has open Asana tasks or production cards this week.' }));
  else {
    loadCard.append(h('div', { class: 't7-key', 'aria-hidden': 'true' },
      h('span', null, h('i', { class: 'ln' }), 'Full week, ' + m.busy + ' tasks'),
      h('span', null, h('i', { class: 'ov' }), 'At or over the line'),
      h('span', null, h('i', { class: 'lt' }), 'Late')));
    loadCard.append(h('div', { class: 't7-load', role: 'list', 'aria-label': 'Load per person, busiest first' },
      h('div', { class: 't7-cols', 'aria-hidden': 'true' }, h('span', null, 'Person'), h('span', null, 'Tasks against a full week'), h('span', null, 'Open'), h('span', null, 'State'), h('span', null, 'Production')),
      j.people.map(p => personRow(p, m, j.cardsOk, j.busiest === p.key, show => openPerson(p, show)))));
  }

  /* 3. comments for you */
  const meName = (ctx.session && ctx.session.me && ctx.session.me.name) || '';
  const mentCard = card({ title: 'Comments for you', sub: 'Comments where someone named you.', win: ment && ment.unread ? ment.unread + ' new' : null });
  const mlist = (ment && ment.mentions) || [];
  if (ment == null) mentCard.append(stateBox({ kind: 'error', title: 'Your comments did not load', text: 'Production did not answer. They show here on the next refresh.' }));
  else if (!mlist.length) mentCard.append(stateBox({ kind: 'empty', title: 'No comments for you', text: 'When someone writes @' + (ment.person || firstName(meName) || 'your name') + ' on a card, it shows here.' }));
  else mentCard.append(...folded(mlist, 6, x => mentionRow(x), 'comments'));

  /* 4. no owner (Asana tasks, and production cards with open comments nobody owns) + today's check-in */
  const loose = j.cardsOk ? ((waitingGroups(j, board).find(g => g.key === 'none') || {}).cards || []) : [];
  const noWin = [m.noOwner.length ? plural(m.noOwner.length, 'task') : '', loose.length ? plural(loose.length, 'card') : ''].filter(Boolean).join(', ');
  const noCard = card({ title: 'No owner', win: noWin || null, sub: 'Tasks nobody owns yet.' });
  if (!m.noOwner.length && !loose.length) noCard.append(stateBox({ kind: 'empty', title: 'Every task has an owner', text: 'Open Asana tasks due this week or late all have someone on them.' }));
  if (m.noOwner.length) noCard.append(h('ul', { class: 't7-list', 'aria-label': 'Tasks with no owner' }, m.noOwner.map(t => h('li', null, taskRow(t)))));
  /* review of #546: work given to someone off the team (a client's Asana user, a client name on a card) is listed
     here, never as a teammate */
  const ct = m.clientTasks || [], offCards = j.offTeamCards || 0;
  if (ct.length || offCards) noCard.append(h('h3', { class: 't7-sub' }, 'Off the team: ' + [ct.length ? plural(ct.length, 'client task') : '', offCards ? plural(offCards, 'card') + ' owned by someone off the team' : ''].filter(Boolean).join(', ')),
    ct.length ? h('ul', { class: 't7-list', 'aria-label': 'Tasks given to the client' }, ct.map(t => h('li', null, taskRow(t)))) : null);
  if (loose.length) noCard.append(h('h3', { class: 't7-sub' }, 'Open comments, no owner'), h('ul', { class: 't7-list', 'aria-label': 'Cards with open comments and no owner' }, loose.map(c => h('li', null, cardRow(c)))));
  const ci = m.checkin;
  const ciCard = card({ title: "Today's check-in", sub: 'Who sent their plan for today, who is out, and who has not yet.', win: ci && !ci.weekend ? `${ci.counts.plan || 0} in, ${ci.counts.out || 0} out, ${ci.counts.none || 0} not yet` : null, cls: 't7-ci' });
  if (!ci) ciCard.append(stateBox({ kind: 'error', title: "Today's check-in did not load", text: 'Plans posted from My day or Slack show here on the next refresh.' }));
  else if (ci.weekend) ciCard.append(stateBox({ kind: 'empty', title: 'Weekend, no check-in', text: 'The daily check-in runs Monday to Friday.' }));
  else if (!ci.rows.length) ciCard.append(stateBox({ kind: 'empty', title: 'No one is on the check-in list yet', text: 'People are added to the daily check-in in Agency settings.' }));
  else ciCard.append(h('ul', { class: 't7-cirow', 'aria-label': "Today's check-in" }, ci.rows.map(r => h('li', null, checkinRow(r)))));

  const root = h('div', { class: 'l7 t7' },
    pageAsk({ q: 'Who has too much this week?', a: answerLine(m, j, m.busy) }),
    m.errors.length ? h('p', { class: 't7-warn', role: 'status' }, ic('alert'), 'Some Asana projects did not answer, so their tasks are missing: ' + m.errors.join(', ')) : null,
    loadCard, mentCard, h('div', { class: 't7-pair' }, noCard, ciCard));
  el.replaceChildren(root);

  const want = query().get('person');
  const p = want && j.people.find(x => x.key === want);
  if (p) openPerson(p, query().get('show') === 'comments' ? 'comments' : null);
  else if (want) { setParam('person', null); setParam('show', null); }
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

function personRow(p, m, cardsOk, top, onOpen) {
  const L = loadOf(p, m.busy);
  const late = L.n ? Math.min(1, L.late / L.n) * L.share : 0;
  const bar = h('span', { class: 't7-bar', 'aria-hidden': 'true' },
    h('span', { class: 't7-fill' + (L.over ? ' over' : ''), style: `width:${(L.share * 100).toFixed(1)}%` }),
    late ? h('span', { class: 't7-late', style: `width:${(late * 100).toFixed(1)}%` }) : null,
    h('span', { class: 't7-line', style: `left:${(L.line * 100).toFixed(1)}%` }));
  /* the open comments count is its own button: it opens the sheet on the person's cards with comments */
  const cardsLine = !cardsOk ? h('span', { class: 't7-cards' }, 'Production did not answer')
    : h('span', { class: 't7-cards' }, p.nCards ? plural(p.nCards, 'card') : 'No cards',
      p.notes ? h('button', { type: 'button', class: 't7-cmt', 'aria-label': `${comments(p.notes)} on ${p.name}'s cards. Open them.`, onclick: e => { e.stopPropagation(); onOpen('comments'); } }, ic('edit'), comments(p.notes))
        : h('small', null, 'No open comments'));
  const st = rowState(p.state, L.late);
  const said = `${p.name}${p.role ? ', ' + p.role : ''}: ${plural(L.n, 'open task')}, ${st.text}` + (cardsOk ? `, ${plural(p.nCards, 'card')}` : '') + '. Open their week.';
  const nums = top
    ? h('span', { class: 't7-nums big' }, h('b', null, String(L.n)), h('small', null, L.n === 1 ? 'open task' : 'open tasks'))
    : h('span', { class: 't7-nums' }, h('b', null, plural(L.n, 'task')));
  /* the hot row is .hot, never .top (.top is the app's sticky top bar and brought its padding along) */
  return h('div', { role: 'listitem', class: 't7-row' + (top ? ' hot' : '') },
    h('span', { class: 't7-who' }, h('button', { type: 'button', class: 't7-open', 'aria-label': said, onclick: () => onOpen(null) }, h('span', { class: 't7-nm', title: p.name }, p.name)), h('span', { class: 't7-role' }, p.role || (p.asana ? 'On the team' : 'Production only'))),
    bar, nums,
    h('span', { class: 't7-st' }, chipOf(st)),
    cardsLine);
}

/* the quoted comment leads; who, card and when sit small under it */
function mentionRow(x) {
  const when = x.created_at ? relTime(x.created_at) : '';
  return h('a', { class: 't7-item t7-ment', href: cardHref(x.act_id, x.card_id) },
    h('span', { class: 't7-it' }, h('q', null, x.body || ''),
      h('small', null, [(x.who || 'Someone') + ' on #' + x.num + ' ' + (x.title || ''), x.brand, when].filter(Boolean).join(', '))),
    x.unread ? h('span', { class: 't7-side' }, h('span', { class: 't7-new' }, 'New')) : null);
}

function cardRow(c, { count = true } = {}) {
  return h('a', { class: 't7-item', href: cardHref(c.act_id, c.id) },
    h('span', { class: 't7-it' }, h('b', null, '#' + c.num + ' ' + (c.title || '')), h('small', null, [c.brand, STAGE[c.board] || c.board].filter(Boolean).join(', '))),
    h('span', { class: 't7-side' }, count && c.open_notes ? h('span', { class: 't7-cnt' }, ic('edit'), comments(c.open_notes)) : null, c.due ? dueTag({ due: c.due, late: c.late }) : null));
}

function taskRow(t) {
  const url = safeUrl(t.url);
  const kids = [h('span', { class: 't7-it' }, h('b', null, t.name), h('small', null, [t.brand_name, t.section].filter(Boolean).join(', '))),
    h('span', { class: 't7-side' }, dueTag(t), url ? h('span', { class: 't7-ext' }, ic('external'), 'Asana') : null)];
  return url ? h('a', { class: 't7-item', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': t.name + ', open in Asana' }, ...kids) : h('div', { class: 't7-item' }, ...kids);
}

/* the check-in is a row of states: each person, their state in words, and one short line (what they plan, or why not) */
function checkinRow(r) {
  const tone = r.state === 'plan' ? 'good' : '';
  const icon = r.state === 'plan' ? 'check' : r.state === 'out' ? 'moon' : 'clock';
  const n = r.items.length + (r.more || 0);
  /* the state already says out or not yet; the line only adds what it cannot (what is planned, the wrap-up, a need) */
  const line = [r.state === 'plan' ? (n ? plural(n, 'thing') + ' planned' : '') : '', r.wrap || (r.need ? 'Needs ' + r.need : '')].filter(Boolean).join('. ');
  const full = r.items.length ? r.items.join(', ') + (r.more ? ', and ' + r.more + ' more' : '') : '';
  return h('div', { class: 't7-ci-i', title: full || null },
    h('b', null, r.name),
    h('span', { class: 'l7-state' + (tone ? ' ' + tone : '') }, ic(icon), r.label),
    line ? h('small', null, line) : null);
}

function personSheet(p, m, j, show) {
  const peak = j.busiest === p.key ? j.busyDay : null;
  const week = h('div', { class: 't7-wk' }, h('div', { class: 't7-wkg', role: 'list', 'aria-label': 'Tasks due each day' },
    m.week.map(dy => h('span', { class: dy === m.today ? 'now' : null, 'aria-hidden': 'true' }, wd(dy) + ' ' + (+dy.slice(8, 10)))),
    p.days.map(x => h('i', { role: 'listitem', class: [x.n ? '' : 'z', x.late ? 'late' : '', x.date === peak ? 'peak' : '', x.date === m.today ? 'now' : ''].filter(Boolean).join(' ') || null,
      'aria-label': wd(x.date) + ' ' + shortDay(x.date) + ': ' + (x.n ? x.n + ' due' : 'nothing due') + (x.late ? ', late' : '') + (x.date === m.today ? ', today' : '') + (x.date === peak ? ', the busiest day' : '') }, x.n ? String(x.n) : '0'))));
  const body = h('div', { class: 't7-sh' },
    statGrid([{ label: 'Open tasks', value: String(p.n) }, { label: 'Late', value: String(p.late) }, { label: 'Cards', value: String(p.nCards) }, { label: 'Open comments', value: String(p.notes) }]),
    h('div', null, h('h3', null, 'This week by day'), week, h('p', { class: 't7-sh-note' }, 'Outlined is today, and late work is counted there.' + (peak ? ' The orange day is the busiest one on the team.' : ''))));
  const asanaSec = h('div', null, h('h3', null, 'Asana tasks'), p.tasks.length ? h('ul', { class: 't7-list' }, p.tasks.map(t => h('li', null, taskRow(t)))) : h('p', { class: 't7-sh-note' }, p.asana ? 'Nothing open in Asana is due this week.' : 'Not matched to anyone in Asana, so only their cards show.'));
  /* on comments: the cards with open comments lead the sheet, the rest follow */
  const withNotes = p.cards.filter(c => (c.open_notes || 0) > 0);
  const cardsSec = show === 'comments' && withNotes.length
    ? h('div', null, h('h3', { tabindex: '-1', class: 't7-focus' }, 'Cards with open comments'), h('ul', { class: 't7-list' }, withNotes.map(c => h('li', null, cardRow(c)))),
      p.cards.length > withNotes.length ? h('div', null, h('h3', { class: 't7-sub' }, 'Other production cards'), h('ul', { class: 't7-list' }, p.cards.filter(c => !(c.open_notes > 0)).map(c => h('li', null, cardRow(c))))) : null)
    : h('div', null, h('h3', null, 'Production cards'), p.cards.length ? h('ul', { class: 't7-list' }, p.cards.map(c => h('li', null, cardRow(c)))) : h('p', { class: 't7-sh-note' }, j.cardsOk ? 'No cards in production.' : 'Production did not answer.'));
  if (show === 'comments') body.append(cardsSec, asanaSec); else body.append(asanaSec, cardsSec);
  body.append(h('p', { class: 't7-sh-note' }, 'A full week is ' + m.busy + ' tasks. Tasks come from Asana and cards from Production. Change them there.'));
  const sh = sheet7({ title: p.name + ', this week', body, onClose: () => { if (query().get('person') === p.key) { setParam('person', null); setParam('show', null); } SHEET = null; } });
  const lead = show === 'comments' && body.querySelector('.t7-focus');
  if (lead) setTimeout(() => { lead.scrollIntoView({ block: 'start' }); lead.focus({ preventScroll: true }); }, 280);
  return sh;
}
