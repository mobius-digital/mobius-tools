/* Requests: the pure model (no DOM, no network; tests/requests-v7.mjs). A port of the old app's Requests page
   (profit/v5/pages/requests/_page.js) with the replies, Mark done and Ask the team it sent to the old app.

   One brand's items from account-health GET /api/requests?act=<brand> (requests.js listRequests):
     approval  the team sent the client something to sign off (ads, a link, an offer, a calendar date)
     ask       the team asked the client for something (photos, an offer, a decision)
     request   the client asked the team for something
   Who it waits on: a request still open, or an approval the client sent back with changes, waits on the team;
   an open approval or ask waits on the client; approved and done wait on nobody.

   What each side may do (the worker checks all of it again, requests.js + brandguard.js):
     reply      both sides, on any item of their own brand
     decide     a client login only, on an open approval: Approve, or Ask for changes with a note
     done       the team only (a client login has no POST /api/requests/done), and Open again
     new        a client login asks the team for something (kind request); the team sends approvals from
                Production and Approvals, not from here */

import { viewOnly } from '../../session.js';

export const KIND_TEAM = { approval: 'For approval', ask: 'We asked', request: 'They asked' };
export const KIND_CLIENT = { approval: 'For your approval', ask: 'The team asked', request: 'You asked' };
export const WHAT = { studio: 'Ads', link: 'A link or file', offer: 'An offer', date: 'A calendar date' };

/** 'us' (the team), 'client' or 'done'. */
export function waitsOn(it) {
  if (!it || it.status === 'done' || it.status === 'approved') return 'done';
  if (it.kind === 'request' && it.status === 'open') return 'us';
  if (it.kind === 'approval' && it.status === 'changes') return 'us';
  return 'client';
}
/** The state in words, from the reader's side: { tone, text }. tone good | warn | bad. */
export function stateOf(it, client) {
  const w = waitsOn(it);
  if (it.status === 'approved') return { tone: 'good', text: 'Approved' };
  if (w === 'done') return { tone: 'good', text: 'Done' };
  if (it.status === 'changes') return { tone: 'bad', text: client ? 'You asked for changes' : 'Changes asked' };
  if (w === 'us') return { tone: 'warn', text: client ? 'With the team' : 'Waiting for us' };
  return { tone: 'warn', text: client ? 'Waiting for you' : 'Waiting for the client' };
}
/** When the item last moved: its last reply, else its update, else when it was opened. */
export const lastAt = it => (it.thread && it.thread.length ? it.thread[it.thread.length - 1].at : null) || it.updated_at || it.created_at || null;

/** The conversation, oldest first: the opening text, every reply, and a changes note the client left (the worker
    also writes that note as a reply, "Changes: ...", so it is shown once). -> [{ by, team, text, at }] */
export function threadOf(it) {
  const msgs = [{ by: it.by, role: it.by_role, text: it.body, at: it.created_at }, ...(it.thread || [])]
    .filter(m => m && String(m.text || '').trim())
    .map(m => ({ by: m.by || (m.role === 'team' ? 'The team' : 'The client'), team: m.role === 'team', text: String(m.text), at: m.at || null }));
  const note = String(it.decision_note || '').trim();
  if (note && !msgs.some(m => m.text.includes(note))) msgs.push({ by: it.decided_by || 'The client', team: false, text: 'Changes: ' + note, at: it.decided_at || null });
  return msgs;
}

/** What may the reader do on this item? s: the session. A team view as client (asClient) only looks. */
export function canDo(it, s) {
  const real = !!s && !s.asClient && !s.preview;
  const client = !!s && (s.role === 'client' || !!s.asClient);
  const team = real && !client && (s.role === 'owner' || s.role === 'team') && !viewOnly(s);
  const clientLogin = real && s.realRole === 'client';
  const open = it.status !== 'done' && it.status !== 'approved';
  return {
    reply: team || clientLogin,
    decide: clientLogin && it.kind === 'approval' && it.status === 'open',
    done: team && open,
    reopen: team && !open && it.kind !== 'approval',
  };
}
/** Can the reader open a new request here (a client login, its own brand)? */
export const canAsk = s => !!s && !s.asClient && !s.preview && s.realRole === 'client';

const DAY = 864e5;
const ymd = v => String(v || '').slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY);
export const ageWords = (iso, today) => {
  const d = ymd(iso);
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || !today) return '';
  const n = Math.max(0, daysBetween(d, today));
  return n === 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago';
};
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayWord = iso => { const d = ymd(iso); return /^\d{4}-\d\d-\d\d$/.test(d) ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8) : ''; };
const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');

/** The page in one object. d: the /api/requests answer. -> { items, us, them, done, answer, empty } or { error } */
export function requestsModel(d, { client = false, brandName = 'the client', today } = {}) {
  if (!d || !Array.isArray(d.items)) return { error: 'Requests did not answer. Nothing was read, so nothing here is a zero.' };
  const W = { us: 0, client: 1, done: 2 };
  /* the answer's own objects (not copies), so an answer saved on the page shows on the next draw */
  const items = d.items.filter(Boolean).map(it => Object.assign(it, { wait: waitsOn(it), last: lastAt(it) }))
    /* waiting for the team first, then the client, then done; newest movement first inside each */
    .sort((a, b) => W[a.wait] - W[b.wait] || String(b.last || '').localeCompare(String(a.last || '')));
  const us = items.filter(i => i.wait === 'us'), them = items.filter(i => i.wait === 'client'), done = items.filter(i => i.wait === 'done');
  const oldest = [...us].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))[0];
  const toApprove = them.filter(i => i.kind === 'approval').length;
  let answer;
  if (client) {
    answer = them.length ? many(them.length, 'thing waits', 'things wait') + ' on you' + (toApprove ? ', ' + toApprove + ' to approve' : '') + '.'
      : us.length ? 'Nothing waits on you. The team has ' + many(us.length, 'thing') + ' of yours open.' : 'Nothing is waiting between you and the team.';
  } else {
    const bits = [us.length ? many(us.length, 'thing waits', 'things wait') + ' on us' + (oldest ? ', the oldest opened ' + ageWords(oldest.created_at, today) : '') : null,
      them.length ? many(them.length, 'thing waits', 'things wait') + ' on ' + brandName : null].filter(Boolean);
    answer = bits.length ? bits.join('. ') + '.' : 'Nothing is open with ' + brandName + '.';
  }
  return { items, us, them, done, answer, toApprove, empty: !items.length };
}

/** The filter: open (default), done or all. */
export const FILTERS = [{ id: 'open', label: 'Open' }, { id: 'done', label: 'Done' }, { id: 'all', label: 'All' }];
export function shownBy(m, filter) {
  if (filter === 'done') return m.done;
  if (filter === 'all') return m.items;
  return [...m.us, ...m.them];
}

/** Apply a saved answer to the item in place, so the page shows it at once (the next read confirms it). */
export function applyLocal(it, what, { text, decision, who = 'You', team = false, at = new Date().toISOString() } = {}) {
  if (what === 'reply') {
    it.thread = [...(it.thread || []), { by: who, role: team ? 'team' : 'client', text, at }];
    if (!team && it.kind === 'request' && it.status === 'done') it.status = 'open';
  } else if (what === 'decide') {
    it.status = decision; it.decided_by = who; it.decided_at = at;
    if (decision === 'changes' && text) { it.decision_note = text; it.thread = [...(it.thread || []), { by: who, role: 'client', text: 'Changes: ' + text, at }]; }
  } else if (what === 'done') it.status = 'done';
  else if (what === 'reopen') it.status = 'open';
  it.updated_at = at;
  return it;
}

/** The address of one brand's Requests page in this app (a brand id or slug). */
export const requestsHref = (brand, item) => '#/brand/' + encodeURIComponent(String(brand || '')) + '/requests/index' + (item ? '?item=' + encodeURIComponent(item) : '');
