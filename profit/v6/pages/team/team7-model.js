import { planLine } from './reads.js';

/* Agency > Team in the new look: the pure join (no DOM; tests/team-v7.mjs). Task people (reads.js teamModel) meet
   the production board (creative/reads.js boardFor('all')) by name: the full name first, then the first name when only
   one person on the team carries it ("Avery" on a card is "Avery Stone" on the task list). A card owner nobody on the
   task list matches still gets a row, so a person with a full board and no tasks is never hidden. */

/* cards still being worked on: a live or switched off card holds no work for its owner */
export const ACTIVE = new Set(['brief', 'making', 'review', 'ready', 'scheduled']);
const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
export const firstName = s => String(s || '').trim().split(/\s+/)[0] || '';

/** matcher(names) -> (cardName) => the matching name in names, or null. */
export function matcher(names) {
  const full = new Map(names.map(n => [norm(n), n]));
  const firsts = new Map();
  for (const n of names) { const f = norm(firstName(n)); firsts.set(f, firsts.has(f) ? null : n); }
  return raw => {
    const k = norm(raw);
    if (!k) return null;
    if (full.has(k)) return full.get(k);
    const f = norm(firstName(raw));
    return firsts.get(f) || null;
  };
}

/** joinTeam(m, board) -> { people, cardsOk, comments, busiest, busyDay, noOwnerCards }
    m = teamModel(...). board = the production answer ({ cards }) or null when it did not answer. Each person gains
    cards (their active cards, open comments first), nCards, notes (open comments on them), state { tone, text, icon }. */
export function joinTeam(m, board) {
  const cardsOk = !!(board && Array.isArray(board.cards));
  const active = cardsOk ? board.cards.filter(c => ACTIVE.has(c.board)) : [];
  const base = (m.people || []).map(p => ({ ...p, cards: [], nCards: 0, notes: 0, listed: true }));
  const match = matcher(base.map(p => p.name));
  const extra = new Map();
  let offTeamCards = 0;
  for (const c of active) {
    if (!String(c.assignee || '').trim()) continue;
    const name = match(c.assignee);
    let p = name ? base.find(x => x.name === name) : extra.get(norm(c.assignee));
    /* 2026-12-06 audit C-24: when the workload lists the whole team (roster), a card owner nobody on it matches is
       not a teammate (a client's name on a card), so it gets no row */
    if (!p && m.roster) { offTeamCards++; continue; }
    if (!p) {
      p = { key: 'prod:' + norm(c.assignee), name: String(c.assignee).trim(), role: '', n: 0, late: 0, full: false, tasks: [], undated: [],
        days: (m.week || []).map(d => ({ date: d, n: 0, late: false })), cards: [], nCards: 0, notes: 0, listed: false };
      extra.set(norm(c.assignee), p);
    }
    p.cards.push(c);
  }
  const people = [...base, ...[...extra.values()].sort((a, b) => b.cards.length - a.cards.length || a.name.localeCompare(b.name))];
  for (const p of people) {
    p.cards.sort((a, b) => (b.open_notes || 0) - (a.open_notes || 0) || (b.late ? 1 : 0) - (a.late ? 1 : 0) || String(a.due || '9').localeCompare(String(b.due || '9')));
    p.nCards = p.cards.length;
    p.notes = p.cards.reduce((t, c) => t + (c.open_notes || 0), 0);
    p.state = stateOf(p, m.busy);
    p.tasks = [...(p.tasks || [])].sort((a, b) => (b.late ? 1 : 0) - (a.late ? 1 : 0) || String(a.due || '9999').localeCompare(String(b.due || '9999')));
    p.undated = p.undated || [];
  }
  /* busiest first (the plan): most open tasks, then most late, then most cards */
  people.sort((a, b) => b.n - a.n || b.late - a.late || b.nCards - a.nCards || a.name.localeCompare(b.name));
  /* the one highlight: the person with the most tasks (cards break a tie), and their fullest day that is not late */
  let busiest = null;
  for (const p of people) if (p.n > 0 && (!busiest || p.n > busiest.n || (p.n === busiest.n && p.nCards > busiest.nCards))) busiest = p;
  let busyDay = null;
  if (busiest) for (const d of busiest.days) if (d.n >= 2 && !d.late && (!busyDay || d.n > busyDay.n)) busyDay = d;
  const comments = active.reduce((t, c) => t + (c.open_notes || 0), 0);
  return { people, cardsOk, comments, busiest: busiest ? busiest.key : null, busyDay: busyDay ? busyDay.date : null, offTeamCards, noOwnerCards: active.filter(c => !String(c.assignee || '').trim()).length };
}

/** Over the line first (the page's question: who has too much), then Late, then On track. Words and an icon, never
    color alone. busy = the full-week line (10 tasks). */
export function stateOf(p, busy = 10) {
  const late = p.late || 0;
  if (p.full || (p.n || 0) >= busy) return { tone: 'bad', text: 'Over the line' + (late ? ', ' + late + ' late' : ''), icon: 'alert' };
  if (late > 0) return { tone: '', text: 'Late', icon: 'clock' };
  return { tone: 'good', text: 'On track', icon: 'check' };
}

export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

/** The page's answer, lead first: who is over the line (or who has the most), then who planned today, who else is
    over, late work and the no owner count. -> [lead, ...rest] (the lead is the page's first line, in bold). */
export function answerParts(m, j, busy = 10) {
  const rest = [];
  let lead;
  const top = j.people.find(p => p.n > 0 || p.nCards > 0);
  const pl = planLine(m.checkin);
  if (!top) lead = 'Nothing is due this week.';
  else if (top.n >= busy) lead = `${firstName(top.name)} is over the line: ${plural(top.n, 'task')}${top.late ? `, ${top.late} late` : ''}.`;
  else if (top.n) lead = `Nobody is over the line. ${firstName(top.name)} has the most: ${plural(top.n, 'task')}${top.late ? `, ${top.late} late` : ''}.`;
  else lead = `Nobody is over the line. ${firstName(top.name)} has ${plural(top.nCards, 'card')} in production.`;
  if (pl) rest.push(pl.charAt(0).toUpperCase() + pl.slice(1) + '.');
  if (top) {
    const over = j.people.filter(p => p !== top && p.n >= busy).map(p => firstName(p.name));
    const late = j.people.filter(p => p !== top && p.late && p.n < busy).map(p => firstName(p.name));
    if (over.length) rest.push(`${list(over)} ${over.length === 1 ? 'is' : 'are'} also over.`);
    if (late.length) rest.push(`${list(late)} ${late.length === 1 ? 'has' : 'have'} late work.`);
  }
  const no = (m.noOwner || []).length;
  if (no) rest.push(`${plural(no, 'task')} ${no === 1 ? 'has' : 'have'} no owner.`);
  return [lead, ...rest];
}
export const answerLine = (m, j, busy = 10) => answerParts(m, j, busy).join(' ');
const list = a => (a.length <= 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

/** The bar scale shared by every row: the full-week line sits at the same x on each row, with room past it so an
    over-the-line bar visibly runs past the tick. */
export const scaleOf = (people, busy = 10) => Math.max(Math.ceil(busy * 1.3), ...(people || []).map(p => p.n || 0));

/** The load bar: share of the shared scale (0 to 1), the line's place on it, over when at or past the line. */
export function loadOf(p, busy = 10, scale = scaleOf([p], busy)) {
  const n = p.n || 0, top = Math.max(scale, 1);
  return { n, late: p.late || 0, share: Math.min(1, n / top), line: busy / top, over: n >= busy };
}

/** Open comments by person: their active cards with open notes, most notes first. Unowned cards go last as
    "No owner" (the page shows that group in the No owner card; a person's own sit behind their Production count).
    -> [{ name, key, notes, cards }] */
export function waitingGroups(j, board) {
  const out = j.people.filter(p => p.notes > 0).map(p => ({ name: p.name, key: p.key, notes: p.notes, cards: p.cards.filter(c => (c.open_notes || 0) > 0) }));
  out.sort((a, b) => b.notes - a.notes || a.name.localeCompare(b.name));
  const none = ((board && board.cards) || []).filter(c => ACTIVE.has(c.board) && !String(c.assignee || '').trim() && (c.open_notes || 0) > 0);
  if (none.length) out.push({ name: 'No owner', key: 'none', notes: none.reduce((t, c) => t + c.open_notes, 0), cards: none });
  return out;
}

/** The Production address for one card (board7.js opens ?card=, inside the brand's chip with ?brand=). */
export const cardHref = (act, id) => '#/agency/all/production/index?' + (act ? 'brand=' + encodeURIComponent(act) + '&' : '') + (id ? 'card=' + encodeURIComponent(id) : '').replace(/&$/, '');

/** An outside task link (Asana) only when it is one (never a script or a relative address). */
export const safeUrl = u => (/^https:\/\//i.test(String(u || '')) ? String(u) : null);
