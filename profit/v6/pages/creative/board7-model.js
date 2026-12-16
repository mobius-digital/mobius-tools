/* Creative > Production in the new look (look.js isV7): the pure parts, so node tests run them with no DOM.
     VIEWS, viewFrom(saved)          Board, List, Calendar (the switch at the top, saved per person)
     canDrop(card, to)               a person may move a card only into Brief, Making, Review or Ready
     moveWithRollback(...)           the optimistic move: the card shows in its new column at once, prod.move is sent,
                                     and a refusal puts it back where it was (with the server's words)
     listGroups(cards)               List view: one group per column, rows sorted by due date
     monthGrid(month, cards, by)     Calendar view: the weeks of a month, each day with the cards dated on it
     dueChip(card, today)            the due chip on a card: tone and words
     checkNewCard(form), newCardWrites(form)
                                     the New card form: what is wrong (per field), and the two writes it sends
                                     (prod.create = POST /api/production/brief, then prod.save = POST /api/production/save
                                     with the brief and the type, the same pair trybe.js sends in the current app)
     panelFields(sheet, card)        the detail panel's field rows (status, owner, due, launch, brand, type)
     briefHtml(text)                 plain lines typed in the form, as the brief's own html (escaped) */

import { MOVES, columnOf, isLate, briefLines } from './model.js';

export const VIEWS = Object.freeze([
  { id: 'board', label: 'Board', icon: 'columns' },
  { id: 'list', label: 'List', icon: 'menu' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'mine', label: 'My tasks', icon: 'users' },
]);
export const VIEW_KEY = 'production.view';
/** The view to draw for a saved pick (anything else is the Board). */
export const viewFrom = saved => (VIEWS.some(v => v.id === saved) ? saved : 'board');

export const STATUS = Object.freeze({
  brief: { label: 'Brief', tone: 'quiet' }, making: { label: 'Making', tone: 'info' }, review: { label: 'In review', tone: 'warn' },
  ready: { label: 'Ready', tone: 'good' }, scheduled: { label: 'Scheduled', tone: 'good' }, live: { label: 'Live', tone: 'brand' }, off: { label: 'Off', tone: 'quiet' },
});
export const statusOf = c => STATUS[c && c.board] || STATUS.brief;

const HAND = new Set(MOVES.map(m => m[0]));
/** True when a person may move this card to this column by hand. Scheduled, Live and Off follow Meta by themselves. */
export function canDrop(card, to) {
  if (!card || !HAND.has(to)) return false;
  return columnOf(card) !== to;
}
/** The "Move to" choices for a card: every hand column, the one it sits in marked. */
export function moveChoices(card) {
  return MOVES.map(([id, label]) => ({ id, label, here: columnOf(card) === id, ok: canDrop(card, id) }));
}

/** The optimistic move. cards: the board's array (changed in place); redraw(): draws the board; send(name, body): the
    page's write door. -> { ok: true, answer } or { ok: false, error, from } after the card was put back. */
/** The launch date a card gets when it moves to Ready (2026-12-11, same rule as the worker's prodwork.js readyLaunch):
 *  the date it already has, else today if nothing else on this board launches where it goes today, else the next day
 *  with nothing set. Where it goes = goes_adset_id, else goes_campaign_id, else the whole brand. */
export function readyDay(card, cards, today) {
  if (card && /^\d{4}-\d{2}-\d{2}$/.test(card.launch_on || '')) return card.launch_on;
  const same = x => (card && card.goes_adset_id ? x.goes_adset_id === card.goes_adset_id : card && card.goes_campaign_id ? x.goes_campaign_id === card.goes_campaign_id : true);
  const taken = new Set((cards || []).filter(x => x && (!card || x.id !== card.id) && x.board !== 'live' && x.board !== 'off' && /^\d{4}-\d{2}-\d{2}$/.test(x.launch_on || '') && x.launch_on >= today && same(x)).map(x => x.launch_on));
  let day = today;
  for (let i = 0; i < 366 && taken.has(day); i++) { const t = new Date(day + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); day = t.toISOString().slice(0, 10); }
  return day;
}

/** launch_on: the date picked for a move to Ready, sent with the move (the worker keeps it, else sets its own default). */
export async function moveWithRollback({ cards, id, to, send, redraw = () => {}, launch_on = null }) {
  const c = (cards || []).find(x => x.id === id);
  if (!c) return { ok: false, error: 'That card is not on this board any more.' };
  if (!canDrop(c, to)) return { ok: false, error: to === 'live' || to === 'scheduled' ? 'Live and Scheduled follow Meta by themselves.' : 'It is already there.' };
  const from = c.board, wasNeeds = c.needs_client, wasLaunch = c.launch_on;
  c.board = to;
  if (to === 'ready' && launch_on) c.launch_on = launch_on;
  c._moving = true;
  redraw();
  try {
    const answer = await send('prod.move', to === 'ready' && launch_on ? { id, to, launch_on } : { id, to });
    c._moving = false;
    if (answer && answer.to) c.board = answer.to;
    if (answer && answer.launch_on) c.launch_on = answer.launch_on;
    redraw();
    return { ok: true, answer, from };
  } catch (e) {
    c.board = from; c.needs_client = wasNeeds; c.launch_on = wasLaunch; c._moving = false;
    redraw();
    return { ok: false, error: String((e && e.message) || 'The move did not save.'), from };
  }
}

const byDue = (a, b) => String(a.due || '9').localeCompare(String(b.due || '9')) || (+b.num || 0) - (+a.num || 0);
/** List view: the five columns as groups (Scheduled with Ready), each sorted by due date. Empty groups stay, so a
    person sees where nothing is. */
export function listGroups(cards = []) {
  const order = ['brief', 'making', 'review', 'ready', 'live'];
  return order.map(id => ({ id, label: STATUS[id].label, cards: cards.filter(c => columnOf(c) === id).sort(byDue) }));
}

const at = d => Date.parse(String(d).slice(0, 10) + 'T12:00:00Z');
const ymd = t => new Date(t).toISOString().slice(0, 10);
/** The date a card sits on in the calendar: by 'due' (the due date) or by 'launch' (goes live, else live since). */
export function dateOf(c, by = 'due') {
  if (!c) return '';
  const d = by === 'launch' ? (c.launch_on || (c.board === 'live' ? c.since : '') || '') : (c.due || '');
  return /^\d{4}-\d{2}-\d{2}/.test(String(d)) ? String(d).slice(0, 10) : '';
}
/** A month as weeks (Monday first), six rows at most. month = 'YYYY-MM'. Each day: { date, inMonth, cards }. Also the
    cards with no date in this mode (shown in a tray under the grid). */
export function monthGrid(month, cards = [], by = 'due') {
  const first = at(month + '-01');
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const start = first - lead * 864e5;
  const m = month.slice(0, 7);
  const byDay = {};
  const undated = [];
  for (const c of cards) {
    const d = dateOf(c, by);
    if (!d) { undated.push(c); continue; }
    (byDay[d] = byDay[d] || []).push(c);
  }
  const weeks = [];
  for (let w = 0; w < 6; w++) {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = ymd(start + (w * 7 + i) * 864e5);
      days.push({ date, inMonth: date.slice(0, 7) === m, cards: (byDay[date] || []).sort((a, b) => (+a.num || 0) - (+b.num || 0)) });
    }
    if (w >= 4 && !days.some(d => d.inMonth)) break;
    weeks.push(days);
  }
  return { month: m, weeks, undated: undated.sort(byDue) };
}
export const shiftMonth = (month, n) => { const d = new Date(at(month.slice(0, 7) + '-01')); d.setUTCMonth(d.getUTCMonth() + n); return ymd(d.getTime()).slice(0, 7); };
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthLabel = month => MON[+month.slice(5, 7) - 1] + ' ' + month.slice(0, 4);

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const shortDay = s => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? SHORT[+String(s).slice(5, 7) - 1] + ' ' + (+String(s).slice(8, 10)) : '');
/** The due chip: { tone: 'bad'|'warn'|'quiet'|'done', text } or null when there is no date to show. */
export function dueChip(c, today) {
  if (!c) return null;
  if (c.board === 'live') return c.since ? { tone: 'done', text: 'Live ' + shortDay(c.since) } : { tone: 'done', text: 'Live' };
  if ((c.board === 'ready' || c.board === 'scheduled') && c.launch_on) return { tone: 'quiet', text: shortDay(c.launch_on), label: 'Goes live ' + shortDay(c.launch_on) };
  if (!c.due) return null;
  if (isLate(c)) return { tone: 'bad', text: shortDay(c.due) };
  if (c.due === today) return { tone: 'warn', text: 'Today' };
  if (today && c.due > today && at(c.due) - at(today) === 864e5) return { tone: 'quiet', text: 'Tomorrow' };
  return { tone: 'quiet', text: shortDay(c.due) };
}

/* ---------- the New card form ---------- */
export const FORMATS = Object.freeze(['Static', 'Video', 'UGC', 'Carousel']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** -> { ok, errors: { field: words } }. The same limits the worker holds (title 300, owner 40, a real date). */
export function checkNewCard(f = {}) {
  const errors = {};
  const title = String(f.title || '').trim();
  if (!title) errors.title = 'Name the card.';
  else if (title.length > 300) errors.title = 'Keep the name under 300 characters.';
  if (!String(f.act || '').trim()) errors.act = 'Pick the brand.';
  if (!FORMATS.includes(f.format)) errors.format = 'Pick a type.';
  if (f.owner && String(f.owner).trim().length > 40) errors.owner = 'Pick someone on the team.';
  if (f.due && (!DATE.test(f.due) || Number.isNaN(at(f.due)))) errors.due = 'Pick a date.';
  if (String(f.brief || '').length > 8000) errors.brief = 'Keep the brief under 8,000 characters.';
  return { ok: !Object.keys(errors).length, errors };
}
const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Lines typed in the form as the brief's html: "Offer: Buy one" keeps its label bold (briefLines reads it back). */
export function briefHtml(text) {
  return String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const kv = /^([A-Z][A-Za-z' ]{1,28}):\s*(.+)$/.exec(l);
    return kv ? `<p><strong>${escHtml(kv[1])}:</strong> ${escHtml(kv[2])}</p>` : `<p>${escHtml(l)}</p>`;
  }).join('');
}
/** The writes for a checked form: create first (the card and its number), then save the brief and the type on it. */
export function newCardWrites(f = {}) {
  const create = { act: String(f.act).trim(), text: String(f.title).trim(), owner: String(f.owner || '').trim(), due: f.due || '' };
  const save = id => ({ id, brief: { v: 2, html: briefHtml(f.brief), format: f.format, sizes: [] } });
  return { create, save };
}

/* ---------- the detail panel ---------- */
/** The field rows the panel shows, in order. Each: { key, label, value, edit } where edit names the write that changes
    it ('move' | 'owner' | 'due' | 'launch_on' | 'format' | null). */
export function panelFields(sheet, card = {}, { brandName = '' } = {}) {
  const c = { ...card, ...((sheet && sheet.card) || {}) };
  const fmt = (sheet && sheet.brief && sheet.brief.format) || c.format || '';
  const hand = HAND.has(c.board);
  return [
    { key: 'status', label: 'Status', value: statusOf(c).label, edit: hand ? 'move' : null },
    { key: 'owner', label: 'Owner', value: c.owner != null && c.owner !== '' ? c.owner : c.assignee || '', edit: 'owner' },
    { key: 'due', label: 'Due', value: c.due || '', edit: 'due' },
    { key: 'launch', label: 'Goes live', value: c.launch_on || '', edit: 'launch_on' },
    { key: 'brand', label: 'Brand', value: c.brand || brandName || '', edit: null },
    { key: 'format', label: 'Type', value: fmt, edit: 'format' },
  ];
}
/** The comments as threads, oldest first: each top-level comment with its replies (parent_id) under it, oldest first.
    A reply whose parent is gone stands on its own. -> [{ ...comment, replies: [] }] */
export function threads(comments = []) {
  const at = x => String(x.created_at || '');
  const all = comments.slice().sort((a, b) => at(a).localeCompare(at(b)));
  const top = all.filter(x => !x.parent_id || !all.some(p => p.id === x.parent_id)).map(x => ({ ...x, replies: [] }));
  const byId = Object.fromEntries(top.map(x => [x.id, x]));
  for (const r of all) if (r.parent_id && byId[r.parent_id]) byId[r.parent_id].replies.push(r);
  return top;
}
/** The brief lines to show beside the ads: Headline and Text sit with each ad when the card has ads, so the brief
    leaves them out there (one place for each). With no ads the brief shows every line. */
export function briefShown(lines = [], hasAds = false) {
  return hasAds ? lines.filter(l => !/^(headline|text|primary|copy)/i.test(l.label || '')) : lines;
}
/** Drag works with a mouse or pen (HTML drag and drop never starts from a finger on most phones); a touch screen gets
    the Move to menu instead. */
export const canDragWith = (finePointer = true) => !!finePointer;
/** The links a card carries (only the ones it has). */
export function cardLinks(sheet, card = {}) {
  const c = { ...card, ...((sheet && sheet.card) || {}) };
  const out = [];
  if (c.asana_url) out.push({ label: 'Asana task', url: c.asana_url });
  if (c.brief_url) out.push({ label: 'Brief doc', url: c.brief_url });
  if (c.share) out.push({ label: 'Client review link', url: typeof c.share === 'string' ? c.share : c.share.url });
  return out.filter(l => /^https?:\/\//.test(String(l.url || '')));
}
/** @mention: the word being typed after an @ at the caret, or null. -> { start, q } */
export function mentionAt(text, caret) {
  const before = String(text || '').slice(0, caret);
  const m = /(^|\s)@([A-Za-z'-]{0,20})$/.exec(before);
  return m ? { start: before.length - m[2].length - 1, q: m[2].toLowerCase() } : null;
}
/** The worker DMs "@First" when it matches a teammate's name (prodwork.js notifyComment), so a pick writes the first name. */
export const mentionText = name => '@' + String(name || '').trim().split(/\s+/)[0];

/* ---------- versions and Update (2026-12-02) ---------- */
/** Every version of one ad, newest first, the one the ad shows marked current. */
export function versionsOf(sheet, ad) {
  const name = (ad && ad.ad) || '';
  return ((sheet && sheet.files) || []).filter(f => f.kind === 'version' && (f.ad || '') === name)
    .sort((a, b) => (b.version || 0) - (a.version || 0)).map(f => ({ ...f, current: !!ad && f.id === ad.file_id }));
}
/** The name of a new ad on the card: the number after its highest ad ("48-3" after 48-1 and 48-2; "48-1" on none). */
export function nextAdName(sheet, num) {
  const ns = ((sheet && sheet.ads) || []).map(a => parseInt(String(a.ad || '').split('-')[1], 10) || 0);
  return String(num || '') + '-' + (Math.max(0, ...ns) + 1);
}
/* Files over 20 MB go up in parts (write.js, uploadparts.js), so the limit is the file store's, not one request's.
   Editors send 200 MB to 2 GB; past 10 GB the app says so before a byte is sent. */
export const UPLOAD_MAX = 10 * 1024 * 1024 * 1024;
/** Can this file go up from the app? null, or the words for why not. */
export function uploadProblem(file) {
  if (!file) return 'Pick a file first.';
  if (!/^(image|video)\//.test(file.type || '') && !/\.(png|jpe?g|gif|webp|avif|mp4|mov|webm)$/i.test(file.name || '')) return 'Upload an image or a video.';
  if ((file.size || 0) > UPLOAD_MAX) return 'Over 10 GB. Export a smaller file, or send a link in a comment.';
  return null;
}
/** "35%", the bytes as "120 MB of 1.4 GB": the upload's progress line. */
export function sizeWords(n) {
  const v = +n || 0;
  if (v >= 1024 ** 3) return (v / 1024 ** 3).toFixed(v >= 10 * 1024 ** 3 ? 0 : 1) + ' GB';
  if (v >= 1024 ** 2) return Math.round(v / 1024 ** 2) + ' MB';
  return Math.max(v ? 1 : 0, Math.round(v / 1024)) + ' KB';
}
export function progressWords(sent, total) {
  const t = Math.max(0, +total || 0), s = Math.min(t, Math.max(0, +sent || 0));
  const pct = t ? Math.floor((s / t) * 100) : 0;
  return { pct, text: pct + '%', bytes: sizeWords(s) + ' of ' + sizeWords(t) };
}
/** True when a drag carries files (a drop on the card pop-up uploads; text and links do not). */
export const dragHasFiles = e => !!(e && e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files'));

/* ---------- drag on the board (2026-12-07, Cole: "you don't really see the card drag itself") ----------
   Pointer events, not HTML drag and drop: the card lifts and follows the pointer or finger 1:1, the column under it
   opens a gap where the card will land (the column's own sort decides, so the gap never lies), and on release it
   settles there. A mouse or pen starts after a few pixels; a finger starts after a long press, so a swipe still
   scrolls the board. drag7.js runs the DOM; these are the decisions, so node tests run them. */
export const DRAG = Object.freeze({ slop: 4, holdMs: 320, holdSlop: 8, edge: 56, maxScroll: 16, maxLean: 3, settleMs: 180 });

/** Has a press become a drag? -> 'start' | 'wait' | 'cancel'. pointerType: 'mouse' | 'pen' | 'touch'.
    dx, dy: how far it moved since the press; ms: how long it has been held. */
export function dragDecision({ pointerType = 'mouse', dx = 0, dy = 0, ms = 0 } = {}) {
  const d = Math.hypot(dx, dy);
  if (pointerType !== 'touch') return d >= DRAG.slop ? 'start' : 'wait';
  if (d > DRAG.holdSlop) return 'cancel';            // the finger moved first: it is a scroll
  return ms >= DRAG.holdMs ? 'start' : 'wait';
}

/** The lean of a carried card, in degrees, from its sideways speed (px per ms), never past DRAG.maxLean. */
export function leanFor(vx = 0) {
  const d = (+vx || 0) * 4;
  return Math.max(-DRAG.maxLean, Math.min(DRAG.maxLean, Math.round(d * 10) / 10));
}

/** The column under the pointer: [{ id, left, right }] -> id or null. */
export function columnAt(cols = [], x = 0) {
  const c = cols.find(k => x >= k.left && x <= k.right);
  return c ? c.id : null;
}

/** How fast to scroll when the pointer is near an edge (negative = back). 0 in the middle. */
export function edgeSpeed(p, lo, hi, edge = DRAG.edge, max = DRAG.maxScroll) {
  if (!(hi > lo)) return 0;
  if (p < lo + edge) return -Math.ceil(max * Math.min(1, (lo + edge - p) / edge));
  if (p > hi - edge) return Math.ceil(max * Math.min(1, (p - (hi - edge)) / edge));
  return 0;
}

const colSort = (a, b) => String(a.due || a.launch_on || '9').localeCompare(String(b.due || b.launch_on || '9')) || (+b.num || 0) - (+a.num || 0);
/** Where a card will land in a column (the same sort boardColumns uses): the index among the column's other cards. */
export function landIndex(colCards = [], card) {
  if (!card) return 0;
  const rest = colCards.filter(c => c.id !== card.id);
  const i = rest.findIndex(c => colSort(card, c) < 0);
  return i < 0 ? rest.length : i;
}

/** The drop decision for a column id: { ok, to, why }. why is the plain reason a column will not take it. */
export function dropFor(card, colId) {
  if (!card || !colId) return { ok: false, to: null, why: '' };
  if (columnOf(card) === colId) return { ok: false, to: colId, why: '' };
  if (canDrop(card, colId)) return { ok: true, to: colId, why: '' };
  if (colId === 'live') return { ok: false, to: colId, why: 'Live follows Meta by itself' };
  if (card.board === 'scheduled' || card.board === 'live') return { ok: false, to: colId, why: statusOf(card).label + ' follows Meta by itself' };
  return { ok: false, to: colId, why: 'Cannot go here' };
}

/** Keyboard move: Shift + Arrow Right / Left steps the card one hand column over (Brief, Making, Review, Ready).
    -> the column id, or null at an end or for a card Meta moves. */
export function keyStep(card, key) {
  const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
  if (!step || !card || !HAND.has(card.board)) return null;
  const ids = MOVES.map(m => m[0]);
  const next = ids[ids.indexOf(card.board) + step];
  return next && canDrop(card, next) ? next : null;
}

/** The undo for a move: put it back where it was (only into a hand column). -> { id, to } or null */
export function undoOf(id, from) {
  return id && HAND.has(from) ? { id, to: from } : null;
}

/* ---------- the card panel, top to bottom (2026-12-07) ----------
   Cole: "When I click into stuff ... it's a little clunky ... I'm trying to understand where to upload stuff ... and
   the hierarchy." One column, read top to bottom: who and what, where it stands, what to make, the files, the talk,
   what happened. The client's view has no Activity and no editing. */
export const PANEL_ORDER = Object.freeze(['head', 'facts', 'brief', 'files', 'comments', 'activity']);
export function panelOrder({ canWrite = false } = {}) {
  return canWrite ? PANEL_ORDER.slice() : PANEL_ORDER.filter(x => x !== 'activity');
}
/** Comments and Activity apart: people talking vs what happened (uploads, moves, approvals the system wrote). */
export function splitFeed(comments = []) {
  const sys = x => x.kind === 'system';
  return { talk: comments.filter(x => !sys(x)), log: comments.filter(sys).slice().sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))) };
}

/** The brief as plain lines to edit ("Offer: Buy one"), and back. lines: briefLines() output. */
export function briefText(lines = []) {
  return lines.map(l => (l.label ? l.label + ': ' : '') + (l.text || '')).join('\n');
}
/* The brief's own html, cleaned to draw and to save (review of PR 559: the brief is edited WHOLE, links, pictures and
   length kept; it goes on to Asana as it is). Every tag is rebuilt from an allow list, every other tag dropped (script,
   style and the like with their insides), only safe attributes kept (href http/https/mailto, src http/https/data:image),
   and a stray "<" in the text is escaped. Pure, so it runs in the tests without a page. */
const BRIEF_TAGS = new Set(['p', 'div', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'b', 'strong', 'i', 'em', 'u', 's', 'a', 'img', 'span', 'blockquote', 'code', 'pre', 'hr', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'sub', 'sup']);
const BRIEF_VOID = new Set(['br', 'img', 'hr']);
const BRIEF_DROP = /<(script|style|iframe|object|embed|template|noscript|svg|math|textarea|select|title|head)\b[\s\S]*?<\/\1\s*>/gi;
const attrEsc = s => String(s).replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const safeUrl = (u, img) => {
  const v = String(u || '').replace(/&amp;/g, '&').trim(), low = v.replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
  if (/^https?:\/\//.test(low) || (!img && /^mailto:/.test(low))) return v;
  if (img && /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(v)) return v;
  return '';
};
export function cleanBrief(html) {
  const src = String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(BRIEF_DROP, '');
  const tag = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let out = '', last = 0, m;
  while ((m = tag.exec(src))) {
    out += src.slice(last, m.index).replace(/</g, '&lt;').replace(/>/g, '&gt;');
    last = tag.lastIndex;
    const close = m[1] === '/', name = m[2].toLowerCase();
    if (!BRIEF_TAGS.has(name)) continue;
    if (close) { if (!BRIEF_VOID.has(name)) out += '</' + name + '>'; continue; }
    const at = {};
    for (const a of m[3].matchAll(/([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) at[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? '';
    let keep = '';
    if (name === 'a' && at.href && safeUrl(at.href, false)) keep += ' href="' + attrEsc(safeUrl(at.href, false)) + '" target="_blank" rel="noopener noreferrer"';
    if (name === 'img') { const u = safeUrl(at.src, true); if (!u) continue; keep += ' src="' + attrEsc(u) + '" alt="' + attrEsc(at.alt || '') + '" loading="lazy"'; }
    if (at.title) keep += ' title="' + attrEsc(at.title) + '"';
    out += '<' + name + keep + '>';
  }
  return out + src.slice(last).replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
/** Has the brief anything in it (words or a picture)? */
export const briefHasBody = html => /<img\b/i.test(String(html || '')) || !!String(html || '').replace(/<[^>]*>/g, '').replace(/&nbsp;|\s/g, '');
/** The brief write for an edit (the app is the source now, prod-api.md): the WHOLE brief as edited, cleaned, never cut;
    the type and sizes kept. -> { ok, error, body } */
export const BRIEF_MAX = 1000000;
export function briefEdit(id, html, brief = {}) {
  const clean = cleanBrief(html);
  if (!briefHasBody(clean)) return { ok: false, error: 'The brief is empty. Write what to make first.' };
  if (clean.length > BRIEF_MAX) return { ok: false, error: 'This brief is too big to save (over 1 MB). Link the big pictures instead of pasting them.' };
  return { ok: true, body: { id, brief: { ...(brief || {}), v: 2, html: clean, format: (brief && brief.format) || '', sizes: (brief && brief.sizes) || [] } } };
}
/** What the upload zone says: where the file goes. */
export function dropWords(sheet, ad, num) {
  const name = ad || nextAdName(sheet, num);
  const has = ((sheet && sheet.ads) || []).some(a => a.ad === name);
  return has ? 'Goes up as the next version of ' + name : 'Goes up as a new ad, ' + name;
}

/* ---------- card v4 (2026-12-16): the card like an Asana task ----------
   Ahsan got stuck on card 483: a reference picture went up as ad "483-1" and could not be taken back. Cole: as clean as
   Asana or ClickUp. The card's own fields (one click each), references that are never ads, the ads as subtask rows with
   their brief spec, a New brief form with one block per ad, My tasks, and a review screen with pinned notes.
   Stored on the card as card.meta (the worker's card_json), written through prod.field. */
export const PRIORITIES = Object.freeze(['High', 'Medium', 'Low']);
export const TESTING = Object.freeze([
  { id: 'New concept', note: 'A new idea' },
  { id: 'New angle', note: 'Same product, a new reason to buy' },
  { id: 'Inside a concept', note: 'A new version of a working ad' },
]);
export const RESULTS = Object.freeze(['Winner', 'Loser', 'Keep running']);
export const AWARENESS = Object.freeze(['Problem aware', 'Product aware', 'Most aware']);
export const TAG_IDEAS = Object.freeze(['Static', 'Video', 'UGC', 'Carousel', 'Problem aware', 'Product aware', 'Most aware', 'Holiday', 'Offer', 'Proof']);
/** The tone of a result chip: a winner is good, a loser bad, keep running quiet. */
export const resultTone = r => (r === 'Winner' ? 'good' : r === 'Loser' ? 'bad' : r ? 'quiet' : '');
const EMPTY_META = () => ({ priority: '', angle: '', testing: '', tags: [], watch: [], result: '', learning: '', idea: '', rules: [], ads: [] });
/** The card's own fields, with every key present (an old card has none). */
export function metaOf(sheet, card = {}) {
  const m = { ...EMPTY_META(), ...((card && card.meta) || {}), ...((sheet && sheet.card && sheet.card.meta) || {}) };
  for (const k of ['tags', 'watch', 'rules', 'ads']) if (!Array.isArray(m[k])) m[k] = [];
  return m;
}
/** Show Result and Learning: once the card is Live, or once either is set. */
export const showsResult = (c, meta) => (c && (c.board === 'live' || c.board === 'off')) || !!(meta && (meta.result || meta.learning));
/** "483-2" -> "Ad 2". */
export const adLabel = ad => { const n = String(ad || '').split('-')[1]; return n ? 'Ad ' + (+n) : String(ad || 'Ad'); };
const adNum = ad => parseInt(String(ad || '').split('-')[1], 10) || 0;
/** The ads as subtask rows: every ad the brief plans (meta.ads) and every ad with a file, in number order.
    Each: { ad, label, spec, file, status, version, versions, made, owner, due, head }. A row with no file is "Not made yet". */
export function adRows(sheet, card = {}) {
  const meta = metaOf(sheet, card);
  const files = (sheet && sheet.files) || [];
  const up = (sheet && sheet.ads) || [];
  const names = [...new Set([...meta.ads.map(a => a.ad), ...up.map(a => a.ad)].filter(Boolean))].sort((a, b) => adNum(a) - adNum(b));
  const lines = briefLines(sheet && sheet.brief && sheet.brief.html);
  const shared = (re) => (lines.find(l => re.test(l.label || '')) || {}).text || '';
  const c = { ...card, ...((sheet && sheet.card) || {}) };
  return names.map(ad => {
    const spec = meta.ads.find(a => a.ad === ad) || { ad };
    const u = up.find(a => a.ad === ad) || null;
    const file = u ? files.find(f => f.id === u.file_id) || null : null;
    return { ad, label: adLabel(ad), spec, file, upload: u, made: !!u, status: u ? u.status || 'review' : 'todo', version: u ? u.version || 1 : 0, versions: u ? u.versions || 1 : 0,
      owner: spec.owner || c.owner || c.assignee || '', due: spec.due || '', head: spec.head || shared(/headline/i) };
  });
}
/** The status pill of an ad row: { tone, text }. */
export function adPill(row, openNotes = 0) {
  if (!row || row.status === 'todo') return { tone: 'quiet', text: 'Not made yet' };
  if (row.status === 'approved') return { tone: 'good', text: 'Approved' };
  if (row.status === 'changes') return { tone: 'warn', text: openNotes ? openNotes + ' to fix' : 'Changes asked' };
  return { tone: 'info', text: 'In review' };
}
/** Inspo and photos: the reference files (kind insp; never ads) and the brief's inspo links, layout inspo first by ad.
    Each: { key, kind: 'inspo'|'photo', ad, title, sub, file, link, src, thumb }. */
export function refsOf(sheet, card = {}) {
  const meta = metaOf(sheet, card);
  const files = ((sheet && sheet.files) || []).filter(f => f.kind === 'insp' && !f.deleted);
  const out = [];
  const ads = [...new Set([...meta.ads.map(a => a.ad), ...files.map(f => f.ad).filter(Boolean)])].sort((a, b) => adNum(a) - adNum(b));
  for (const ad of ads) {
    const spec = meta.ads.find(a => a.ad === ad) || {};
    const f = files.find(x => x.ad === ad);
    if (!f && !spec.inspo) continue;
    out.push({ key: f ? f.id : 'link:' + ad, kind: 'inspo', ad, title: adLabel(ad) + ' layout', sub: f ? f.name || 'Inspo' : 'Inspo link', file: f || null, link: spec.inspo || '',
      src: f ? f.view || f.url || f.thumb : '', thumb: f ? f.thumb || f.url : '' });
  }
  for (const f of files.filter(x => !x.ad || !ads.includes(x.ad) || files.find(y => y.ad === x.ad) !== x)) {
    out.push({ key: f.id, kind: 'photo', ad: f.ad || '', title: String(f.name || 'Photo').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 40), sub: [f.by, f.created_at ? shortDay(f.created_at) : ''].filter(Boolean).join(', '),
      file: f, link: '', src: f.view || f.url || f.thumb, thumb: f.thumb || f.url });
  }
  return out;
}
/** The lightbox steps through the references that have a picture. */
export const lightboxOf = refs => refs.filter(r => r.src);
/** The pinned notes on one ad: comments on any of its files that carry a pin or a box, numbered in order. */
export function notesFor(sheet, ad) {
  const ids = new Set(((sheet && sheet.files) || []).filter(f => f.kind === 'version' && f.ad === ad).map(f => f.id));
  const vOf = id => (((sheet && sheet.files) || []).find(f => f.id === id) || {}).version || 1;
  return ((sheet && sheet.comments) || []).filter(c => c.file_id && ids.has(c.file_id) && !c.parent_id && !c.deleted && c.kind !== 'system' && c.kind !== 'approval' && c.kind !== 'change_request' && c.kind !== 'reopen')
    .slice().sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')))
    .map((c, i) => ({ ...c, num: i + 1, v: vOf(c.file_id), pinned: !!(c.shape && (c.shape.tool === 'pin' || c.shape.tool === 'box')) }));
}
/** A pin or a box from the review screen, as the worker stores it (0 to 1 of the picture). */
export function shapeOf(p) {
  const n = v => Math.max(0, Math.min(1, Math.round((+v || 0) * 10000) / 10000));
  if (!p) return null;
  return p.w > 0.01 && p.h > 0.01 ? { tool: 'box', color: 'coral', x: n(p.x), y: n(p.y), w: n(p.w), h: n(p.h) } : { tool: 'pin', color: 'coral', x: n(p.x), y: n(p.y) };
}
/** "N of M decided": ads with a file that are approved or sent back. */
export function decided(rows = []) {
  const made = rows.filter(r => r.made);
  return { done: made.filter(r => r.status === 'approved' || r.status === 'changes').length, of: made.length };
}
/** The words for "Ask for changes" on one ad: its open notes, numbered. */
export function changesBody(row, notes = []) {
  const open = notes.filter(n => !n.fixed);
  return 'Changes on ' + (row ? row.ad : 'this ad') + ': ' + open.map(n => '(' + n.num + ') ' + String(n.body || '').trim()).join(' ');
}

/* ---------- My tasks ---------- */
const first = s => String(s || '').trim().split(/\s+/)[0].toLowerCase();
const isMe = (name, me) => !!me && !!name && first(name) === first(me);
/** Waiting on me: my own card to make (Brief or Making), or a card in Review that I watch and do not make. */
export function waitingOnMe(c, me) {
  if (!c || !me) return false;
  const owner = c.assignee || c.owner || '';
  if (isMe(owner, me)) return c.board === 'brief' || c.board === 'making';
  return c.board === 'review' && (c.watch || []).some(w => isMe(w, me));
}
/** My tasks: waiting on me first, then mine with nothing waiting (Live and Off left out). */
export function myTasks(cards = [], me = '') {
  const waiting = cards.filter(c => waitingOnMe(c, me)).sort(byDue);
  const mine = cards.filter(c => !waiting.includes(c) && isMe(c.assignee || c.owner, me) && !['live', 'off'].includes(c.board)).sort(byDue);
  return [{ id: 'waiting', label: 'Waiting on you', cards: waiting }, { id: 'mine', label: 'Yours, nothing waiting', cards: mine }];
}

/* ---------- New brief (one block per ad) ---------- */
export const AD_FIELDS = Object.freeze([['head', 'Headline'], ['sub', 'Sub'], ['cta', 'Button'], ['vis', 'Picture: what the photo shows'], ['els', 'On it: labels, pills, arrows'], ['inspo', 'Layout inspo link']]);
export const BRIEF_TEMPLATES = Object.freeze([
  { id: 'static', label: 'Static ads', format: 'Static', ads: 2, rules: ['Follow the inspo for layout only', 'Real product photos, no AI generations'] },
  { id: 'video', label: 'Video ads', format: 'Video', ads: 2, rules: ['Hook in the first 2 seconds', 'Captions on, sound off works'] },
]);
const adBlank = a => !a || !['head', 'sub', 'cta', 'vis', 'els', 'inspo'].some(k => String(a[k] || '').trim());
/** -> { ok, errors }. The New card limits, plus the ads: at least one with words, inspo links must be links. */
export function checkNewBrief(f = {}) {
  const base = checkNewCard({ ...f, brief: '' });
  const errors = { ...base.errors };
  const ads = (f.ads || []).filter(a => !adBlank(a));
  if (!ads.length) errors.ads = 'Write at least one ad: its headline is enough.';
  (f.ads || []).forEach((a, i) => { if (a && a.inspo && !/^https?:\/\//i.test(String(a.inspo).trim())) errors['ad' + i] = 'The inspo link starts with https://'; });
  if (f.due && !DATE.test(f.due)) errors.due = 'Pick a date.';
  return { ok: !Object.keys(errors).length, errors };
}
/** The brief page for a New brief: the idea, the rules, then one heading per ad with its lines (Load into Meta reads
    Headline and Text under each ad's own heading). */
export function briefFromForm(f = {}, num = '') {
  const p = (k, v) => (String(v || '').trim() ? `<p><strong>${escHtml(k)}:</strong> ${escHtml(String(v).trim())}</p>` : '');
  let out = p('Idea', f.idea) + p('Angle', [f.awareness, f.angle].filter(Boolean).join(': ')) + p('Testing', f.testing);
  const rules = String(f.rules || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (rules.length) out += '<h3>Rules</h3><ul>' + rules.map(r => `<li>${escHtml(r)}</li>`).join('') + '</ul>';
  (f.ads || []).filter(a => !adBlank(a)).forEach((a, i) => {
    out += `<h3>${escHtml(String(num || '') + '-' + (i + 1))}</h3>` + p('Headline', a.head) + p('Text', a.sub) + p('Button', a.cta) + p('Picture', a.vis) + p('On it', a.els) +
      (String(a.inspo || '').trim() ? `<p><strong>Inspo:</strong> <a href="${escHtml(a.inspo.trim())}">${escHtml(a.inspo.trim())}</a></p>` : '');
  });
  return out;
}
/** The three writes a New brief sends: create (the card and its number), save (the brief page and the type), then the
    card's own fields and the per-ad spec (prod.field). */
export function newBriefWrites(f = {}) {
  const create = { act: String(f.act).trim(), text: String(f.title).trim(), owner: String(f.owner || '').trim(), due: f.due || '' };
  const ads = num => (f.ads || []).filter(a => !adBlank(a)).map((a, i) => ({ ad: String(num) + '-' + (i + 1), head: String(a.head || '').trim(), sub: String(a.sub || '').trim(), cta: String(a.cta || '').trim(),
    vis: String(a.vis || '').trim(), els: String(a.els || '').trim(), inspo: String(a.inspo || '').trim(), owner: String(f.owner || '').trim(), due: f.due || '' }));
  const save = (id, num) => ({ id, brief: { v: 2, html: briefFromForm(f, num), format: f.format, sizes: [] } });
  const field = (id, num) => ({ id, priority: f.priority || '', angle: [f.awareness, f.angle].filter(Boolean).join(': '), testing: f.testing || '', idea: String(f.idea || '').trim(),
    rules: String(f.rules || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean), tags: [f.product, f.format].map(x => String(x || '').trim()).filter(Boolean), watch: f.watch || [], ads: ads(num) });
  return { create, save, field };
}
/** "Copy a past card" fills the form from a card's sheet: the name (copy), the idea, rules, fields and each ad's words. */
export function formFromCard(sheet, card = {}) {
  const m = metaOf(sheet, card), c = { ...card, ...((sheet && sheet.card) || {}) };
  const [aw, ...rest] = String(m.angle || '').split(': ');
  const known = AWARENESS.includes(aw);
  return { title: (c.title || 'Card') + ' (copy)', format: (sheet && sheet.brief && sheet.brief.format) || c.format || 'Static', priority: m.priority || 'Medium', testing: m.testing || '',
    awareness: known ? aw : '', angle: known ? rest.join(': ') : m.angle, idea: m.idea, rules: m.rules.join('\n'), owner: c.owner || c.assignee || '',
    ads: (m.ads.length ? m.ads : adRows(sheet, card).map(r => ({ head: r.head }))).map(a => ({ head: a.head || '', sub: a.sub || '', cta: a.cta || '', vis: a.vis || '', els: a.els || '', inspo: a.inspo || '' })) };
}
