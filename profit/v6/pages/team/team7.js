/* Agency > Team on the v7 design system (profit/DESIGN.md 5i), behind the look switch (look.js isV7, ?v7=1).
   index.js hands off here only in the new look; the old look never loads this file. Read only, same reads as the old
   page (reads.js loadTeam, through index.js load()) plus the production board (creative/reads.js boardFor('all')) and
   the comments that name me (mentionsFor()).

   The page's questions: what is everyone doing today, and who has too much this week? (page plan
   page-plan-team.md, 2026-12-06; tasks + check-in v2, 2026-12-15: our own tasks, not Asana)
   Top to bottom (review 2026-12-15: lead with the answer):
     1. The answer in a sentence or two, built from the data, in bold ("Casey is over the line: 11 tasks, 3 late.
        3 of 5 planned today, 1 out."). No heading that repeats the brief.
     2. Over the line (only when someone is): their rows, the first one's count the page's one large ember figure.
     3. Today: one tile per person in two columns, plans first. Every plan item (folded after 5), each one a link into
        its task on Work > Tasks; when they planned, the wrap-up ("4 of 5 done"), out, or No plan yet. From 3pm
        Central (and on weekends) a plan already made for tomorrow shows inside the tile.
     4. Everyone else this week: busiest first, a load bar on one shared scale (the full-week tick at the same x on
        every row, an over bar runs past it, a red start for late work), a state in words (Over the line, Late, On
        track), their cards and open comments. A row opens the person's sheet: their week by day, their tasks (late
        first, then No date; into Tasks, or out to Asana on the old read), their production cards (into Production).
        The open comments count opens the same sheet on their cards with comments. ?person=<key>[&show=comments]
        reopens it on reload.
     5. Comments for you (the @mentions of the signed-in person), then No owner, each full width.
   Cut on purpose (the plan): the KPI tile row, the who-does-what-by-brand table, history charts. */

import { whoName } from '../../session.js';
import { h, ic } from '../../kit/v7-dom.js';
import { card, btn, sheet7, stateBox, skeleton7, statGrid, relTime, heroPanel } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { canOpen, shortDay } from '../approvals/model.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { boardFor, mentionsFor } from '../creative/reads.js';
import { query, setParam } from '../creative/sheet.js';
import { teamModel, taskHref, planLine, sourceWords } from './reads.js';
import { joinTeam, answerParts, loadOf, scaleOf, waitingGroups, cardHref, safeUrl, firstName, plural } from './team7-model.js';
import { TEAM7_CSS } from './team7-css.js';

let ALIVE = false, TICKET = 0, SHEET = null, WORDS = sourceWords('');
const FOLD = 5;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const wd = d => WD[new Date(d + 'T12:00:00Z').getUTCDay()];
/* one date format with the Tasks page: "Wed, Dec 16" */
const dayDate = d => wd(d) + ', ' + shortDay(d);
const STAGE = { brief: 'Brief', making: 'Making', review: 'In review', ready: 'Ready', scheduled: 'Scheduled' };
/* no person mark: a person is a name (DESIGN.md; initials avatars are banned and no team photos are synced) */
const chipOf = st => h('span', { class: 'l7-state' + (st.tone ? ' ' + st.tone : '') }, ic(st.icon), st.text);
/* a row says late once, in its state: "Over the line, 3 late" or "3 late" (the numbers column carries only the count) */
const rowState = (st, late) => (st.text === 'Late' && late ? { ...st, text: late + ' late' } : st);
const dueTag = (t, { noDate = true } = {}) => (t.late ? h('span', { class: 't7-due bad' }, ic('alert'), 'Late, due ' + dayDate(t.due)) : t.due ? h('span', { class: 't7-due' }, ic('clock'), dayDate(t.due)) : noDate ? h('span', { class: 't7-due' }, 'No date') : null);
const comments = n => (n === 1 ? '1 open comment' : n + ' open comments');

export function renderTeam7(el, ctx, d) { run(el, ctx, d); }
export function cleanupTeam7() { ALIVE = false; TICKET++; if (PACK) { PACK.disconnect(); PACK = null; } if (SHEET) { try { SHEET.close(); } catch {} SHEET = null; } }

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
  WORDS = m.words;
  const board = boardAns && boardAns.data;
  const j = joinTeam(m, board);
  const span = m.week.length ? shortDay(m.week[0]) + ' to ' + shortDay(m.week[m.week.length - 1]) : 'This week';
  const src = [headSource({ id: WORDS.source, name: WORDS.name, asOf: d.workload && d.workload.as_of, shelf: SHELF.live }),
    headSource({ id: 'production', name: 'Production', asOf: boardAns && boardAns.asOf, error: board ? null : 'Production did not answer', shelf: SHELF.live })];
  ctx.setHead({ title: 'Team', hideTitle: true, asOf: headAsOf(src), sources: src });

  const openPerson = (p, show) => { SHEET = personSheet(p, m, j, show); setParam('person', p.key); setParam('show', show || null); };

  /* the week's load: one shared scale, so the full-week tick sits at the same x on every row and an over-the-line
     bar runs past it. Over-the-line people lead the page (the answer); everyone else is in Workload. */
  const scale = scaleOf(j.people, m.busy);
  const over = j.people.filter(p => (p.n || 0) >= m.busy);
  const under = j.people.filter(p => (p.n || 0) < m.busy);
  const cols = () => h('div', { class: 't7-cols', 'aria-hidden': 'true' }, h('span', null, 'Person'), h('span', null, 'Tasks against a full week'), h('span', null, 'Open'), h('span', null, 'State'), h('span', null, 'Production'));
  const key = () => h('div', { class: 't7-key', 'aria-hidden': 'true' },
    h('span', null, h('i', { class: 'ln' }), 'Full week, ' + m.busy + ' tasks'),
    h('span', null, h('i', { class: 'lt' }), 'Late'));
  const rows = (list, label) => h('div', { class: 't7-load', role: 'list', 'aria-label': label }, cols(), list.map((p, i) => personRow(p, m, j.cardsOk, { big: list === over && i === 0, scale }, show => openPerson(p, show))));
  /* the page's one warm object: the kit's glow panel (ember as light, never as the state; the red pill says over) */
  const overCard = over.length ? heroPanel({ label: 'Over the line', kids: [h('div', { class: 't7-hero-in' },
    h('div', { class: 'l7-card-h' }, h('h2', null, 'Over the line'), h('span', { class: 'l7-win' }, span)),
    key(), rows(over, 'Over the line this week'))] }) : null;
  if (overCard) overCard.classList.add('t7-hero');
  const loadCard = card({ title: over.length ? 'Everyone else this week' : 'Workload this week', win: span, cls: 't7-loadc', sub: 'Open tasks and production cards per person this week, against a full week.' });
  if (!j.people.length) loadCard.append(stateBox({ kind: 'empty', title: 'Nothing due this week', text: 'No one has open tasks or production cards this week.' }));
  else if (!under.length) loadCard.append(stateBox({ kind: 'empty', title: 'Everyone is over the line', text: 'Every person with work this week is at ' + m.busy + ' tasks or more.' }));
  else loadCard.append(...(over.length ? [] : [key()]), rows(under, 'Load per person, busiest first'));

  /* 3. comments for you */
  const meName = whoName(ctx.session && ctx.session.me);
  const mentCard = card({ title: 'Comments for you', sub: 'Comments where someone named you.', win: ment && ment.unread ? ment.unread + ' new' : null });
  const mlist = (ment && ment.mentions) || [];
  if (ment == null) mentCard.append(stateBox({ kind: 'error', title: 'Your comments did not load', text: 'Production did not answer. They show here on the next refresh.' }));
  else if (!mlist.length) mentCard.append(stateBox({ kind: 'empty', title: 'No comments for you', text: 'When someone writes @' + (ment.person || firstName(meName) || 'your name') + ' on a card, it shows here.' }));
  else mentCard.append(...folded(mlist, 6, x => mentionRow(x), 'comments'));

  /* 4. no owner (tasks, and production cards with open comments nobody owns), under Comments for you */
  const loose = j.cardsOk ? ((waitingGroups(j, board).find(g => g.key === 'none') || {}).cards || []) : [];
  const noWin = [m.noOwner.length ? plural(m.noOwner.length, 'task') : '', loose.length ? plural(loose.length, 'card') : ''].filter(Boolean).join(', ');
  const noCard = card({ title: 'No owner', win: noWin || null, sub: 'Tasks nobody owns yet.' });
  if (!m.noOwner.length && !loose.length) noCard.append(stateBox({ kind: 'empty', title: 'Every task has an owner', text: 'Open tasks due this week, late or with no date all have someone on them.' }));
  if (m.noOwner.length) noCard.append(h('ul', { class: 't7-list', 'aria-label': 'Tasks with no owner' }, m.noOwner.map(t => h('li', null, taskRow(t)))));
  /* review of #546: work given to someone off the team (a client's task user, a client name on a card) is listed
     here, never as a teammate */
  const ct = m.clientTasks || [], offCards = j.offTeamCards || 0;
  if (ct.length || offCards) noCard.append(h('h3', { class: 't7-sub' }, 'Off the team: ' + [ct.length ? plural(ct.length, 'client task') : '', offCards ? plural(offCards, 'card') + ' owned by someone off the team' : ''].filter(Boolean).join(', ')),
    ct.length ? h('ul', { class: 't7-list', 'aria-label': 'Tasks given to the client' }, ct.map(t => h('li', null, taskRow(t)))) : null);
  if (loose.length) noCard.append(h('h3', { class: 't7-sub' }, 'Open comments, no owner'), h('ul', { class: 't7-list', 'aria-label': 'Cards with open comments and no owner' }, loose.map(c => h('li', null, cardRow(c)))));
  const dayCard = todayCard(m);

  const [lead, ...rest] = answerParts(m, j, m.busy);
  const root = h('div', { class: 'l7 t7' },
    /* the answer leads the page, built from the data; the page name is a small label over it (the shell's title is
       kept for screen readers only) */
    h('span', { class: 't7-eyebrow', 'aria-hidden': 'true' }, 'Team'),
    h('div', { class: 'l7-ask t7-answer', role: 'status' }, h('b', null, lead), rest.length ? h('span', { class: 'l7-ask-a' }, rest.join(' ')) : null),
    overCard,
    m.errors.length ? h('p', { class: 't7-warn', role: 'status' }, ic('alert'), (WORDS.source === 'asana' ? 'Some Asana projects did not answer, so their tasks are missing: ' : 'Some tasks did not load, so they are missing: ') + m.errors.join(', ')) : null,
    dayCard, loadCard, mentCard, noCard);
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

function personRow(p, m, cardsOk, { big = false, scale } = {}, onOpen) {
  const L = loadOf(p, m.busy, scale);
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
  /* the page's one large figure: the first over-the-line count, in ink (ember is never a status; the red pill says over) */
  const nums = big
    ? h('span', { class: 't7-nums big' }, h('b', null, String(L.n)), h('small', null, L.n + ' open, a full week is ' + m.busy))
    : h('span', { class: 't7-nums' }, h('b', null, plural(L.n, 'task')));
  /* the hot row is .hot, never .top (.top is the app's sticky top bar and brought its padding along) */
  return h('div', { role: 'listitem', class: 't7-row' + (big ? ' hot' : '') },
    h('span', { class: 't7-who' }, h('button', { type: 'button', class: 't7-open', 'aria-label': said, onclick: () => onOpen(null) }, h('span', { class: 't7-nm', title: p.name }, p.name)), h('span', { class: 't7-role' }, p.role || (p.listed ? 'On the team' : 'Production only'))),
    bar, nums,
    h('span', { class: 't7-st' }, chipOf(st)),
    cardsLine,
    h('span', { class: 't7-chev', 'aria-hidden': 'true' }, ic('chevron-right')));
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

/* one of our own tasks opens its edit sheet on Work > Tasks; an Asana task (the old read) goes out to Asana */
function taskRow(t, { noDate = true } = {}) {
  const inner = (t.source || WORDS.source) !== 'asana' && t.id != null && t.id !== '';
  const url = inner ? taskHref(t.id) : safeUrl(t.url);
  const kids = [h('span', { class: 't7-it' }, h('b', null, t.name), h('small', null, [t.brand_name, t.section].filter(Boolean).join(', ') || null)),
    h('span', { class: 't7-side' }, dueTag(t, { noDate }), url && !inner ? h('span', { class: 't7-ext' }, ic('external'), 'Asana') : null)];
  if (!url) return h('div', { class: 't7-item' }, ...kids);
  return inner ? h('a', { class: 't7-item', href: url, 'aria-label': t.name + ', open in Tasks' }, ...kids)
    : h('a', { class: 't7-item', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': t.name + ', open in Asana' }, ...kids);
}

/* Today: what everyone is doing. One row per person: who and their state in words, every plan item (folded after 5,
   each a link into its task), when they planned and how the day ended. Tomorrow's plan, when made, sits under it. */
function todayCard(m) {
  const ci = m.checkin;
  const pl = planLine(ci);
  const c = card({ title: 'Today', cls: 't7-day', win: pl ? pl.charAt(0).toUpperCase() + pl.slice(1) : null, sub: 'What each person planned for today and how far they got. Open a line to see the task.' });
  if (!ci) { c.append(stateBox({ kind: 'error', title: "Today's plans did not load", text: 'Plans posted from Tasks or Slack show here on the next refresh.' })); return c; }
  const ahead = ci.rows.filter(r => r.tomorrow.length);
  if (ci.weekend) {
    c.append(stateBox({ kind: 'empty', title: 'Weekend, no check-in', text: 'The daily check-in runs Monday to Friday.' }));
    if (ahead.length) c.append(h('ul', { class: 't7-days', 'aria-label': 'Plans for ' + nextName(ci, m) }, ahead.map(r => h('li', null, dayRow({ ...r, state: 'ahead' }, ci, m)))));
    return c;
  }
  if (!ci.rows.length) { c.append(stateBox({ kind: 'empty', title: 'No one is on the check-in list yet', text: 'People are added to the daily check-in in Agency settings.' })); return c; }
  /* two columns on desktop, packed: each tile spans as many 4px grid rows as it is tall, so a short tile drops
     into the gap under a short neighbour and no column is left with a hole (reading order stays the list order) */
  const list = h('ul', { class: 't7-days', 'aria-label': 'What everyone is doing today' }, ci.rows.map(r => h('li', null, dayRow(r, ci, m))));
  c.append(list);
  packTiles(list);
  return c;
}

let PACK = null;
function packTiles(list) {
  if (PACK) PACK.disconnect();
  const fit = () => {
    const one = getComputedStyle(list).gridTemplateColumns.split(' ').length < 2;
    for (const li of list.children) {
      const tile = li.firstElementChild;
      li.style.gridRowEnd = one || !tile ? '' : 'span ' + Math.ceil((tile.getBoundingClientRect().height + 12) / 4);
    }
  };
  if (typeof ResizeObserver === 'function') { PACK = new ResizeObserver(() => requestAnimationFrame(fit)); PACK.observe(list); }
  requestAnimationFrame(fit);
}

const nextName = (ci, m) => {
  const t = ci.tomorrow;
  if (!t) return 'tomorrow';
  const d1 = m.today ? new Date(m.today + 'T12:00:00Z') : null;
  if (d1) { d1.setUTCDate(d1.getUTCDate() + 1); if (d1.toISOString().slice(0, 10) === t) return 'tomorrow'; }
  return dayDate(t);
};

/* plan items: each a link into its task when it came from one, the rest behind one "N more" button */
function planList(items, label) {
  const one = x => h('li', null, x.id ? h('a', { href: taskHref(x.id), 'aria-label': x.text + ', open in Tasks' }, x.text) : h('span', null, x.text));
  const list = h('ul', { class: 't7-plan', 'aria-label': label }, items.slice(0, FOLD).map(one));
  if (items.length <= FOLD) return [list];
  const more = btn(items.length - FOLD + ' more', { kind: 'quiet', icon: 'chevron', aria: 'Show ' + (items.length - FOLD) + ' more on ' + label, onClick: () => {
    const rest = items.slice(FOLD).map(one);
    list.append(...rest); more.remove();
    const f = rest[0] && rest[0].querySelector('a'); if (f) f.focus({ preventScroll: true });
  } });
  more.classList.add('t7-plan-more');
  return [list, more];
}

function dayRow(r, ci, m) {
  const ahead = r.state === 'ahead';
  const st = ahead ? { tone: '', icon: 'calendar', text: 'Planned ahead' }
    : r.state === 'plan' ? { tone: 'good', icon: 'check', text: r.at ? 'Planned at ' + r.at : 'Planned' }
    : r.state === 'out' ? { tone: '', icon: 'moon', text: r.label }
    : { tone: '', icon: 'clock', text: 'No plan yet' };
  const next = nextName(ci, m);
  const body = [];
  if (!ahead && r.state === 'plan' && r.items.length) body.push(...planList(r.items, r.name + "'s plan for today"));
  else if (!ahead && r.state === 'none') body.push(h('p', { class: 't7-day-none' }, 'Nothing posted yet.'));
  if (!ahead && r.need) body.push(h('p', { class: 't7-day-need' }, ic('alert'), 'Needs ' + r.need));
  if (r.tomorrow.length) body.push(h('div', { class: 't7-ahead' }, h('h4', null, next.charAt(0).toUpperCase() + next.slice(1)), ...planList(r.tomorrow, r.name + "'s plan for " + next)));
  /* the wrap-up is one line of text on the name's line: "4 of 5 done" or "Not wrapped up yet" */
  const side = ahead ? [] : r.state === 'plan'
    ? [r.wrap ? h('span', { class: 't7-wrap ok' }, ic('check'), r.wrap) : h('span', { class: 't7-wrap' }, 'Not wrapped up yet')]
    : [];
  return h('div', { class: 't7-dayrow' + (r.state === 'out' ? ' is-out' : '') },
    h('span', { class: 't7-dwho' }, h('b', null, r.name), h('span', { class: 'l7-state' + (st.tone ? ' ' + st.tone : '') }, ic(st.icon), st.text)),
    h('div', { class: 't7-dwhat' }, ...body),
    h('span', { class: 't7-dside' }, ...side.filter(Boolean)));
}

function personSheet(p, m, j, show) {
  const peak = j.busiest === p.key ? j.busyDay : null;
  const week = h('div', { class: 't7-wk' }, h('div', { class: 't7-wkg', role: 'list', 'aria-label': 'Tasks due each day' },
    m.week.map(dy => h('span', { class: dy === m.today ? 'now' : null, 'aria-hidden': 'true' }, wd(dy) + ' ' + (+dy.slice(8, 10)))),
    p.days.map(x => h('i', { role: 'listitem', class: [x.n ? '' : 'z', x.late ? 'late' : '', x.date === peak ? 'peak' : '', x.date === m.today ? 'now' : ''].filter(Boolean).join(' ') || null,
      'aria-label': dayDate(x.date) + ': ' + (x.n ? x.n + ' due' : 'nothing due') + (x.late ? ', late' : '') + (x.date === m.today ? ', today' : '') + (x.date === peak ? ', the busiest day' : '') }, x.n ? String(x.n) : '0'))));
  const body = h('div', { class: 't7-sh' },
    statGrid([{ label: 'Open tasks', value: String(p.n) }, { label: 'Late', value: String(p.late) }, { label: 'No date', value: String(p.undated.length) }, { label: 'Cards', value: String(p.nCards) }]),
    h('div', null, h('h3', null, 'This week by day'), week, h('p', { class: 't7-sh-note' }, 'The outlined box is today. Late work counts on today.' + (peak ? ' The orange box is the busiest day on the team.' : ''))));
  const taskSec = h('div', null, h('h3', null, WORDS.tasks),
    p.tasks.length ? h('ul', { class: 't7-list', 'aria-label': WORDS.tasks + ' due this week or late' }, p.tasks.map(t => h('li', null, taskRow(t))))
      : h('p', { class: 't7-sh-note' }, p.listed ? WORDS.none : 'Not matched to anyone on the task list, so only their cards show.'),
    p.undated.length ? h('h3', { class: 't7-sub t7-nodate' }, 'No date, ' + plural(p.undated.length, 'task')) : null,
    p.undated.length ? h('ul', { class: 't7-list', 'aria-label': 'Tasks with no date' }, p.undated.map(t => h('li', null, taskRow(t, { noDate: false })))) : null);
  /* on comments: the cards with open comments lead the sheet, the rest follow */
  const withNotes = p.cards.filter(c => (c.open_notes || 0) > 0);
  const cardsSec = show === 'comments' && withNotes.length
    ? h('div', null, h('h3', { tabindex: '-1', class: 't7-focus' }, 'Cards with open comments'), h('ul', { class: 't7-list' }, withNotes.map(c => h('li', null, cardRow(c)))),
      p.cards.length > withNotes.length ? h('div', null, h('h3', { class: 't7-sub' }, 'Other production cards'), h('ul', { class: 't7-list' }, p.cards.filter(c => !(c.open_notes > 0)).map(c => h('li', null, cardRow(c))))) : null)
    : h('div', null, h('h3', null, 'Production cards' + (p.notes ? ', ' + comments(p.notes) : '')), p.cards.length ? h('ul', { class: 't7-list' }, p.cards.map(c => h('li', null, cardRow(c)))) : h('p', { class: 't7-sh-note' }, j.cardsOk ? 'No cards in production.' : 'Production did not answer.'));
  if (show === 'comments') body.append(cardsSec, taskSec); else body.append(taskSec, cardsSec);
  body.append(h('p', { class: 't7-sh-note' }, 'A full week is ' + m.busy + ' tasks, no-date work included. ' + (WORDS.source === 'asana' ? 'Tasks come from Asana and cards from Production. Change them there.' : 'Tasks open in Tasks and cards in Production. Change them there.')));
  const sh = sheet7({ title: p.name + ', this week', body, onClose: () => { if (query().get('person') === p.key) { setParam('person', null); setParam('show', null); } SHEET = null; } });
  const lead = show === 'comments' && body.querySelector('.t7-focus');
  if (lead) setTimeout(() => { lead.scrollIntoView({ block: 'start' }); lead.focus({ preventScroll: true }); }, 280);
  return sh;
}
