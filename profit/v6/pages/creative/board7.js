/* Creative > Production in the new look (look.js isV7; production.js calls teamBoard7 only then, so the old look
   never runs a line of this). Cole, Dec 1: "Must feel like Asana / ClickUp: switch views (board, list, calendar),
   drag cards between columns, comments and @mentions on cards, a proper card detail panel, a good New card form."
     Board     the columns with counts. Drag a card to another column (drag7.js: it lifts and follows the pointer, a
               finger picks it up with a long press, the column shows where it lands), or Shift + Left / Right on a
               focused card, or "Move to" from its ⋯ (M). A move shows at once, has Undo in its toast, and goes back
               if the server refuses it.
     List      one group per column: picture, name, status, owner, due, brand.
     Calendar  a month by due date or by launch date; drag a card to another day to change its due date (Undo in the
               toast). Live cards stay put. Drag needs a mouse or pen; a touch screen uses Move to.
     New card  a pop-up form (name, brand, type, owner, due, brief): prod.create then prod.save.
     Mentions  a chip with the unread count: the comments that @mention me, every brand (mentions7.js); a row opens the
               card at that comment. ?view=mentions opens it from a link.
   The card opens in panel7.js. Pure parts: board7-model.js. Styles: board7-css.js (only added in the new look). */

import { h, swap, ic, addStyles, empty, toast, sheet, button, select, popover } from '../../kit.js';
import { settingNow, saveSetting, isSample } from '../../data.js';
import { markAlertSeen } from './sample.js';
import { boardColumns, counts, shown, dueThisWeek, FILTERS, isLate, isStale, staleWhy } from './model.js';
import { send, why, mentionsFor } from './reads.js';
import { query, setParam, said } from './sheet.js';
import { VIEWS, VIEW_KEY, viewFrom, statusOf, canDrop, moveWithRollback, listGroups, monthGrid, shiftMonth, monthLabel, dueChip,
  FORMATS, checkNewCard, newCardWrites, shortDay, canDragWith, keyStep, undoOf, readyDay } from './board7-model.js';
import { attachDrag } from './drag7.js';
import { openPanel, thumb, moveMenu } from './panel7.js';
import { aiBadge } from './aipics7.js';
import { BOARD7_CSS } from './board7-css.js';
import { keepFocus, select7, pageAsk } from '../../kit/v7.js';
import { drawMentions, mentionCount } from './mentions7.js';

const MINE = 'production.mine';
const CAL_BY = 'production.calBy';
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const FORMAT_ICON = { Static: 'image', Video: 'video', UGC: 'users', Carousel: 'carousel' };
/** A person on a card: their first name in neutral ink (DESIGN 5g: a person is a name, never an initials avatar).
    full: the whole name (the List view has the room). */
const person = (name, { full = false } = {}) => (name
  ? h('span', { class: 'b7-person', title: name }, full ? name : String(name).trim().split(/\s+/)[0])
  : h('span', { class: 'b7-person none' }, full ? 'Nobody yet' : 'Nobody'));

/** teamBoard7(root, ctx, data, { reread, alive, keep }): reread() -> a fresh board answer; alive() false once the
    page has gone; keep(sheet) hands the open panel to production.js so leaving the page closes it. */
export function teamBoard7(root, ctx, data, { reread: readBoard, alive = () => true, keep = () => {}, canWrite: write = false } = {}) {
  addStyles('b7-css', BOARD7_CSS);
  const s = ctx.session, act = ctx.brand.id;
  const me = (s.me && s.me.name) || '';
  let board = data.board || {};
  const today = board.today || new Date().toISOString().slice(0, 10);
  const photos = data.photos || {};
  const asked = query().get('view');
  const st = { view: viewFrom(asked || settingNow(VIEW_KEY, 'board')), filter: null, mine: !!settingNow(MINE, false), month: today.slice(0, 7), calBy: settingNow(CAL_BY, 'due') === 'launch' ? 'launch' : 'due', drag: null };
  let panel = null;
  /* Mentions: the answer (null until read, or when it could not be), and whether the list is showing */
  const ment = { data: null, open: asked === 'mentions' };
  /* drag needs a mouse or pen: on a touch screen the cards are not draggable and Move to does the job */
  const fine = (() => { try { return matchMedia('(pointer: fine)').matches; } catch { return true; } })();
  const dragOK = write && canDragWith(fine);
  /* the board's drag works with every pointer (a finger by long press); the calendar keeps the mouse-only drag */
  let detach = () => {};

  const wrap = h('div', { class: 'b7' });
  const barEl = h('div', { class: 'b7-bar' }), viewEl = h('div', { class: 'b7-view' });
  /* the page's question and its answer, from the cards: this week's ready count leads (the page's signature) */
  const ansEl = h('p', { class: 'b7-ans', role: 'status' });
  /* where this sits (Cole 12-07: "the hierarchy"): Creative holds Production, the Library of made ads and What works.
     A brand's page has those as tabs already (the shell); the every-brand board says it here, with the picked brand's
     Library and What works one click away */
  const placeEl = h('nav', { class: 'b7-place', 'aria-label': 'Creative' });
  wrap.append(h('div', { class: 'b7-head' }, placeEl, pageAsk({ q: 'What is the team making, and what is late?' }), ansEl), barEl, viewEl);
  swap(root, wrap);

  const brandName = ctx.brand.name || '';
  /* act 'all' = the Agency board: every brand's cards, with a brand chip row (the address keeps it, ?brand=<act>) */
  const every = act === 'all';
  st.brand = every ? query().get('brand') || null : null;
  const team = () => board.team || [];
  const allCards = () => board.cards || [];
  const cardsAll = () => (every ? allCards().filter(c => !st.brand || c.act_id === st.brand) : allCards().filter(c => !c.act_id || c.act_id === act));
  const cardsShown = () => shown(cardsAll(), { filter: st.filter, mine: st.mine, me, today });

  async function again() {
    try { const d = await readBoard(); if (!alive()) return; board = d.board || board; draw(); }
    catch (e) { toast('Could not read the board again: ' + why(e), { tone: 'bad' }); }
  }
  /* every move has Undo in its toast (the same write with the column it came from) */
  async function move(id, to, { undo = true } = {}) {
    const label = statusOf({ board: to }).label;
    const c0 = (board.cards || []).find(x => x.id === id);
    /* Ready carries a launch date (2026-12-11): a card with none asks for it first, prefilled with the next free day */
    let launch_on = null;
    if (to === 'ready' && c0 && !c0.launch_on && c0.board !== 'ready' && write) {
      launch_on = await askLaunch(c0, readyDay(c0, board.cards || [], today));
      if (!launch_on) { st.landing = null; draw(); return { ok: false, cancelled: true }; }
    }
    const r = await moveWithRollback({ cards: board.cards || [], id, to, send, launch_on, redraw: () => alive() && draw() });
    /* a worker that did not keep the date with the move (it answers launch_on when it did): save it as the card's field */
    if (r.ok && launch_on && !(r.answer && r.answer.launch_on)) {
      try { await send('prod.field', { id, launch_on }); } catch (e) { toast('Moved, but the launch date did not save: ' + why(e), { tone: 'bad' }); }
    }
    if (r.ok) {
      const back = undo ? undoOf(id, r.from) : null;
      toast(said('Moved #' + ((c0 && c0.num) || '') + ' to ' + label + '.'), { tone: 'good', undo: back ? () => move(back.id, back.to, { undo: false }) : null });
      again();
    } else { st.landing = null; toast(r.error, { tone: 'bad' }); }
    return r;
  }
  /* the launch date for a move to Ready: a small dialog, the default prefilled and editable; Cancel (or Escape) = no move */
  function askLaunch(c, day) {
    return new Promise(resolve => {
      const from = document.activeElement;
      const input = h('input', { type: 'date', value: day, min: today, 'aria-label': 'Launch date' });
      const done = v => { document.removeEventListener('keydown', key, true); host.remove(); if (from && from.focus) from.focus({ preventScroll: true }); resolve(v); };
      const yes = button('Move to Ready', { kind: 'primary', onClick: () => { const v = input.value; if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= today) done(v); else input.focus(); } });
      const no = button('Cancel', { kind: 'ghost', onClick: () => done(null) });
      const dlg = h('div', { class: 'confirm', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Launch date' },
        h('h2', null, 'When does #' + (c.num || '') + ' launch?'),
        h('p', null, 'Ready cards carry a launch date. This is the next free day; change it if it goes another day.'),
        h('label', { class: 'b7-launch' }, input),
        h('div', { class: 'confirm-a' }, no, yes));
      const host = h('div', { class: 'confirm-host' }, h('div', { class: 'scrim', onClick: () => done(null) }), dlg);
      const key = e => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } else if (e.key === 'Enter' && e.target === input) { e.preventDefault(); yes.click(); } };
      document.body.append(host);
      document.addEventListener('keydown', key, true);
      input.focus();
    });
  }
  /* at: a comment to scroll to and mark (a mention). A card of another brand (a mention) opens with its own brand. */
  function open(c, { at = null } = {}) {
    if (panel) { try { panel.close(true); } catch {} panel = null; }
    const other = c.act_id && c.act_id !== act;
    /* the sample world: opening a card clears its alerts in the bell (for real the server answers the notice) */
    if (isSample()) { markAlertSeen(c.id); import('../../bell.js').then(b => b.refreshCount()).catch(() => {}); }
    panel = openPanel(ctx, c, { act: other ? c.act_id : act, today, team: team(), photos, canWrite: write, brandName: other ? c.brand || '' : brandName, onChange: again, onMove: move, at });
    keep(panel);
  }
  async function readMentions() {
    const m = await mentionsFor();
    if (!alive()) return;
    ment.data = m;
    if (ment.open) { draw(); seen(); } else drawBar();
  }
  /* opening the list marks everything read on the server; the rows keep their marks until the next read */
  function seen() {
    if (!ment.data || !(ment.data.unread > 0)) return;
    ment.data.unread = 0;
    send('prod.mentionsseen', {}).catch(() => {});
    drawBar();
  }

  function drawPlace() {
    if (!every) { placeEl.hidden = true; return; }
    const b = st.brand && (s.brands || []).find(x => x.id === st.brand);
    /* Menu v2 (Dec 9): Production sits under Work beside Files; What works stays under Creative */
    const href = path => '#/brand/' + encodeURIComponent((b && (b.slug || b.id)) || '') + '/' + path;
    swap(placeEl, h('span', { class: 'area' }, ic('board'), 'Work'), h('span', { class: 'sep', 'aria-hidden': 'true' }, '/'),
      h('b', { 'aria-current': 'page' }, 'Production', h('span', { class: 'b7-quiet' }, b ? ', ' + b.name : ', every brand')),
      b ? h('span', { class: 'b7-siblings' }, h('a', { href: href('files/index') }, 'Files'), h('a', { href: href('creative/what-works') }, 'What works'))
        : h('span', { class: 'b7-quiet' }, 'Pick a brand for its Files and What works'));
  }

  /* ---------- the bar ---------- */
  function drawBar() {
    drawPlace();
    const cards = cardsAll(), n = counts(cards, today), w = dueThisWeek(cards, today);
    drawAnswer(cards, n, w);
    const views = h('div', { class: 'b7-views', role: 'group', 'aria-label': 'View' }, VIEWS.map(v => {
      const b = h('button', { type: 'button', 'aria-pressed': String(st.view === v.id && !ment.open) }, ic(v.icon), v.label);
      b.addEventListener('click', () => { if (st.view === v.id && !ment.open) return; st.view = v.id; ment.open = false; saveSetting(VIEW_KEY, v.id === 'board' ? null : v.id); draw(); });
      return b;
    }));
    const chips = h('div', { class: 'b7-chips', role: 'group', 'aria-label': 'Filter the cards' }, FILTERS.filter(f => !f.hideZero || n[f.id] || st.filter === f.id).map(f => {
      const b = h('button', { type: 'button', class: 'b7-chip' + (f.id === 'late' && n.late ? ' bad' : f.id === 'stale' && n.stale ? ' warn' : ''), 'aria-pressed': String(st.filter === f.id) }, h('b', null, String(n[f.id])), f.label);
      b.addEventListener('click', () => { st.filter = st.filter === f.id ? null : f.id; draw(); });
      return b;
    }), (() => {
      const b = h('button', { type: 'button', class: 'b7-chip', 'aria-pressed': String(st.mine) }, ic('users'), 'Mine');
      b.addEventListener('click', () => { st.mine = !st.mine; saveSetting(MINE, st.mine || null); draw(); });
      return b;
    })(), (() => {
      const n = mentionCount(ment.data);
      const b = h('button', { type: 'button', class: 'b7-chip b7-ment', 'aria-pressed': String(ment.open), 'aria-label': 'Mentions' + (n ? ', ' + n + ' new' : '') },
        h('span', { class: 'at', 'aria-hidden': 'true' }, '@'), 'Mentions', n ? h('span', { class: 'b7-count' }, String(n)) : null);
      b.addEventListener('click', () => { ment.open = !ment.open; draw(); if (ment.open) seen(); });
      return b;
    })());
    /* the Agency board's brand pick sits in the same filter row, as one menu (it was a second row of chips) */
    let brandSel = null;
    if (every) {
      const by = new Map();
      allCards().forEach(c => { if (c.act_id && c.board !== 'off') by.set(c.act_id, { name: c.brand || c.act_id, n: ((by.get(c.act_id) || {}).n || 0) + 1 }); });
      const opts = [{ value: '', label: 'Every brand' }, ...[...by.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([id, x]) => ({ value: id, label: x.name + ' (' + x.n + ')' }))];
      const sel = select7({ value: st.brand || '', label: 'Brand', options: opts, onChange: v => { st.brand = v || null; setParam('brand', st.brand); draw(); } });
      brandSel = h('div', { class: 'b7-brandsel' }, sel.el);
    }
    const back = keepFocus(barEl);
    swap(barEl, views, chips, brandSel,
      /* a brand's board points to the team's board for every brand (Agency > Production), opened on this brand */
      !every ? h('a', { class: 'b7-chip b7-every', href: '#/agency/all/production/index?brand=' + encodeURIComponent(act) }, ic('grid'), 'Every brand’s board') : null,
      h('span', { class: 'b7-end' },
        write ? button('New card', { kind: 'primary', icon: 'plus', onClick: () => newCard() }) : null));
    back();
  }

  /** The answer line, in the chips' own numbers (one "ready" count, the Ready column's): what is due this week and
      how much of it is done, then what is in the works, in review, ready, late, and old cards nobody closed. */
  function drawAnswer(cards, n, w) {
    const making = cards.filter(c => c.board === 'brief' || c.board === 'making' || c.board === 'review').length;
    const late = n.late ? h('b', { class: 'late' }, n.late + ' late') : null;
    const parts = [];
    if (w.total) parts.push(h('span', { class: 'b7-sig' }, 'Due this week: ', h('b', null, `${w.done} of ${w.total} done`)));
    else parts.push(h('span', { class: 'b7-sig' }, 'Nothing is due this week'));
    const rest = [];
    rest.push(making === 1 ? '1 card in the works' : making + ' cards in the works');
    if (n.needs) rest.push(n.needs + ' in review');
    rest.push(n.ready + ' in Ready');
    if (n.stale) rest.push((n.stale === 1 ? '1 old card' : n.stale + ' old cards') + ' to close');
    const tail = h('span', null, '. ', late, late ? ', ' : '', rest.join(', ') + (n.late ? '' : ', nothing late') + '.');
    swap(ansEl, ...parts, tail);
  }

  /* ---------- Board ---------- */
  function cardEl(c) {
    const chip = dueChip(c, today);
    const more = h('button', { type: 'button', class: 'b7-icon b7-more', 'aria-label': 'Move card ' + c.num, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, ic('more'));
    const el = h('div', { class: 'b7-card' + (c._moving ? ' moving' : '') + (st.landing === c.id ? ' landing' : ''), tabindex: '0', role: 'button', dataset: { card: c.id },
      'aria-label': `Card ${c.num}, ${c.title}${every && c.brand ? ', ' + c.brand : ''}, ${statusOf(c).label}${c.assignee ? ', ' + c.assignee : ''}${chip ? ', ' + (chip.label || chip.text) : ''}`,
      'aria-keyshortcuts': write ? 'M Shift+ArrowLeft Shift+ArrowRight' : null },
      (c.thumb || (c.art && c.art.kind === 'ad')) ? thumb({ src: c.thumb, art: c.art, video: !c.thumb && (c.format === 'Video' || c.format === 'UGC') }) : null,
      h('div', { class: 'b7-title' }, c.title || 'Untitled card'),
      c.needs_client && c.board !== 'live' ? h('span', { class: 'b7-flag' }, ic('clock'), 'With the client') : null,
      isStale(c, today) ? h('span', { class: 'b7-flag', title: staleWhy(c, today) }, ic('clock'), 'Old card, close it?') : null,
      h('div', { class: 'b7-meta' }, h('span', { class: 'num' }, '#' + c.num), every && !st.brand && c.brand ? h('span', { class: 'b7-bn', title: c.brand }, c.brand) : c.format ? h('span', null, c.format) : null,
        c.ai && c.ai.n ? h('span', { class: 'b7-notes', title: aiBadge(c.ai) }, ic('image'), aiBadge(c.ai)) : null,
        c.open_notes ? h('span', { class: 'b7-notes', title: c.open_notes + ' open notes', 'aria-label': c.open_notes + ' open notes' }, ic('edit'), String(c.open_notes)) : null,
        h('span', { class: 'sp' }), chip ? h('span', { class: 'b7-due ' + chip.tone, title: chip.label || null }, chip.text) : null, person(c.assignee)),
      write ? more : null);
    el.addEventListener('click', e => { if (e.target.closest('.b7-more')) return; open(c); });
    el.addEventListener('keydown', e => {
      if (e.target !== el) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(c); }
      else if (write && (e.key === 'm' || e.key === 'M' || e.key === '.')) { e.preventDefault(); menuFor(el, c); }
      else if (write && e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        /* the keyboard move: no animation (it is a keyboard action), focus stays on the card in its new column */
        e.preventDefault();
        const to = keyStep(c, e.key);
        if (!to) { toast(c.board === 'live' || c.board === 'scheduled' ? statusOf(c).label + ' follows Meta by itself.' : e.key === 'ArrowRight' ? 'Ready is the last column you move by hand.' : 'Brief is the first column.'); return; }
        st.refocus = c.id;
        move(c.id, to);
      }
    });
    more.addEventListener('click', e => { e.stopPropagation(); menuFor(more, c); });
    return el;
  }
  function menuFor(anchor, c) {
    moveMenu(anchor, c, to => move(c.id, to), { extra: [{ label: 'Open card', onPick: () => open(c) }] });
  }
  function columnEl(col) {
    const list = h('div', { class: 'b7-cards' }, col.cards.length ? col.cards.map(cardEl) : h('div', { class: 'b7-none' }, write && col.id !== 'live' ? 'Drag a card here' : 'Nothing here'));
    const add = write && col.id === 'brief' ? h('button', { type: 'button', class: 'b7-icon b7-add', 'aria-label': 'New card in Brief' }, ic('plus')) : null;
    if (add) add.addEventListener('click', () => newCard());
    const el = h('section', { class: 'b7-col', 'aria-label': `${col.label}, ${col.cards.length} cards`, dataset: { col: col.id } },
      h('div', { class: 'b7-col-h' }, h('i', { class: 'b7-dot ' + col.id, 'aria-hidden': 'true' }), col.label, h('span', { class: 'n' }, String(col.cards.length)), add), list);
    return el;
  }
  function drawBoard(list) {
    /* never under a held card: a redraw (an answer, a reread) waits until the drag is over and the card has landed,
       then draws the newest state (review of PR 559: a second card picked up right after a drop flew home) */
    if (detach.active && detach.active()) { st.redraw = true; return; }
    const old = viewEl.querySelector('.b7-board');
    const keepX = old ? old.scrollLeft : 0;
    const keepY = old ? Object.fromEntries([...old.querySelectorAll('.b7-col')].map(x => [x.dataset.col, x.querySelector('.b7-cards').scrollTop])) : {};
    /* a redraw keeps the focused card focused (a keyboard move redraws twice: at once, then on the answer) */
    const had = document.activeElement && viewEl.contains(document.activeElement) && document.activeElement.dataset ? document.activeElement.dataset.card : null;
    const cols = boardColumns(list);
    const el = h('div', { class: 'b7-board' + (write ? ' can-drag' : '') }, cols.map(columnEl));
    swap(viewEl, el);
    detach();
    detach = write ? attachDrag(el, {
      cardOf: id => cardsAll().find(x => x.id === id),
      colCards: id => (cols.find(k => k.id === id) || { cards: [] }).cards,
      onDrop: (c, to) => { st.landing = c.id; move(c.id, to); },
      onSettle: id => { if (st.landing === id) st.landing = null; const n = viewEl.querySelector('.b7-card.landing[data-card="' + CSS.escape(id) + '"]'); if (n) n.classList.remove('landing'); },
      onIdle: () => { if (st.redraw) { st.redraw = false; draw(); } },
    }) : () => {};
    const back = st.refocus || had;
    if (back) { const n = el.querySelector('.b7-card[data-card="' + CSS.escape(back) + '"]'); if (n) { n.focus({ preventScroll: true }); if (st.refocus) n.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } st.refocus = null; }
    el.scrollLeft = keepX;
    el.querySelectorAll('.b7-col').forEach(x => { const y = keepY[x.dataset.col]; if (y) x.querySelector('.b7-cards').scrollTop = y; });
    /* columns that do not fit scroll sideways; the fade on an edge says more is there */
    const edges = () => { const more = el.scrollWidth - el.clientWidth > 2; el.classList.toggle('fade-l', more && el.scrollLeft > 2); el.classList.toggle('fade-r', more && el.scrollLeft < el.scrollWidth - el.clientWidth - 2); };
    el.addEventListener('scroll', edges, { passive: true });
    requestAnimationFrame(edges);
    if (typeof ResizeObserver === 'function') new ResizeObserver(edges).observe(el);
  }

  /* ---------- List ---------- */
  function rowEl(c) {
    const chip = dueChip(c, today), stt = statusOf(c);
    const more = write ? h('button', { type: 'button', class: 'b7-icon', 'aria-label': 'Move card ' + c.num, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, ic('more')) : h('span');
    const r = h('div', { class: 'b7-row', role: 'row', tabindex: '0', 'aria-label': `Card ${c.num}, ${c.title}` },
      thumb({ src: c.thumb, art: c.art, video: !c.thumb && (c.format === 'Video' || c.format === 'UGC') }),
      h('div', { class: 't', role: 'cell' }, h('b', null, c.title || 'Untitled card'), h('span', null, '#' + c.num + (c.format ? ' · ' + c.format : '') + (c.needs_client && c.board !== 'live' ? ' · With the client' : ''))),
      h('span', { class: 'b7-status c-status', role: 'cell' }, h('i', { class: 'b7-dot ' + c.board, 'aria-hidden': 'true' }), stt.label),
      h('span', { class: 'b7-who', role: 'cell' }, person(c.assignee, { full: true })),
      h('span', { role: 'cell' }, chip ? h('span', { class: 'b7-due ' + chip.tone }, chip.label || chip.text) : h('span', { class: 'b7-brand' }, 'No date')),
      h('span', { class: 'b7-brand c-brand', role: 'cell' }, c.brand || brandName),
      h('span', { class: 'c-more', role: 'cell' }, more));
    r.addEventListener('click', e => { if (e.target.closest('.b7-icon')) return; open(c); });
    r.addEventListener('keydown', e => {
      if (e.target !== r) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(c); }
      else if (write && (e.key === 'm' || e.key === 'M')) { e.preventDefault(); menuFor(r, c); }
    });
    if (write) more.addEventListener('click', e => { e.stopPropagation(); menuFor(more, c); });
    return r;
  }
  function drawList(list) {
    const head = h('div', { class: 'b7-lhead', 'aria-hidden': 'true' }, h('span'), h('span', null, 'Card'), h('span', null, 'Status'), h('span', null, 'Owner'), h('span', null, 'Due'), h('span', null, 'Brand'), h('span'));
    swap(viewEl, h('div', { class: 'b7-list', role: 'table', 'aria-label': 'Cards' }, head, listGroups(list).map(g => h('section', { 'aria-label': g.label },
      h('div', { class: 'b7-group-h' }, h('i', { class: 'b7-dot ' + g.id, 'aria-hidden': 'true' }), g.label, h('span', { class: 'n' }, String(g.cards.length))),
      h('div', { class: 'b7-rows', role: 'rowgroup' }, g.cards.length ? g.cards.map(rowEl) : h('div', { class: 'b7-empty-row' }, 'Nothing here'))))));
  }

  /* ---------- Calendar ---------- */
  /* A calendar drop writes the due date (and Asana's), shown at once and put back on a refusal. The toast's Undo writes
     the old date back through the same route. */
  async function redate(c, date, { undo = true } = {}) {
    const was = c.due || '';
    if (was === (date || '')) return;
    c.due = date; draw();
    try {
      await send('prod.field', { id: c.id, due: date });
      toast(said(date ? 'Due ' + shortDay(date) + '.' : 'Due date cleared.'), { tone: 'good', undo: undo ? () => redate(c, was, { undo: false }) : null });
      again();
    } catch (e) { c.due = was; if (alive()) draw(); toast(why(e), { tone: 'bad' }); }
  }
  function evEl(c) {
    const movable = dragOK && st.calBy === 'due' && c.board !== 'live';
    const b = h('button', { type: 'button', class: 'b7-ev' + (isLate(c) ? ' late' : ''), draggable: movable ? 'true' : 'false', title: `#${c.num} ${c.title}` },
      h('i', { class: 'b7-dot ' + c.board, 'aria-hidden': 'true' }), h('span', { class: 'num' }, c.num), h('span', null, c.title || 'Untitled card'));
    b.addEventListener('click', () => open(c));
    if (movable) {
      b.addEventListener('dragstart', e => { st.drag = c.id; try { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; } catch {} });
      b.addEventListener('dragend', () => { st.drag = null; viewEl.querySelectorAll('.drop').forEach(x => x.classList.remove('drop')); });
    }
    return b;
  }
  function drawCalendar(list) {
    const g = monthGrid(st.month, list, st.calBy);
    const nav = (icon, label, fn) => { const b = h('button', { type: 'button', class: 'b7-icon', 'aria-label': label }, ic(icon)); b.addEventListener('click', fn); return b; };
    const prev = nav('back', 'Previous month', () => { st.month = shiftMonth(st.month, -1); draw(); });
    const next = nav('arrow', 'Next month', () => { st.month = shiftMonth(st.month, 1); draw(); });
    const now = button('Today', { size: 'sm', onClick: () => { st.month = today.slice(0, 7); draw(); } });
    const by = h('div', { class: 'b7-views', role: 'group', 'aria-label': 'Place cards by' }, [['due', 'Due date'], ['launch', 'Launch date']].map(([k, l]) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(st.calBy === k) }, l);
      b.addEventListener('click', () => { st.calBy = k; saveSetting(CAL_BY, k === 'due' ? null : k); draw(); });
      return b;
    }));
    const grid = h('div', { class: 'b7-grid', role: 'grid', 'aria-label': monthLabel(g.month) }, DOW.map(d => h('div', { class: 'b7-dow', role: 'columnheader' }, d)));
    for (const wk of g.weeks) for (const d of wk) {
      const shownN = d.cards.length > 3 ? 2 : 3;
      const cell = h('div', { class: 'b7-day' + (d.inMonth ? '' : ' out') + (d.date === today ? ' today' : ''), role: 'gridcell', 'aria-label': shortDay(d.date) + (d.cards.length ? ', ' + d.cards.length + ' cards' : '') },
        h('span', { class: 'd' }, String(+d.date.slice(8, 10))), d.cards.slice(0, shownN).map(evEl));
      if (d.cards.length > shownN) {
        const m = h('button', { type: 'button', class: 'b7-more-ev' }, `+${d.cards.length - shownN} more`);
        m.addEventListener('click', () => popover(m, h('div', { class: 'b7-menu', style: { gap: '4px' } }, h('div', { class: 'cap' }, shortDay(d.date)), d.cards.map(evEl)), { placement: 'bottom-start', label: 'Cards on ' + shortDay(d.date) }));
        cell.append(m);
      }
      if (dragOK && st.calBy === 'due') {
        cell.addEventListener('dragover', e => { if (!st.drag) return; e.preventDefault(); cell.classList.add('drop'); });
        cell.addEventListener('dragleave', e => { if (!cell.contains(e.relatedTarget)) cell.classList.remove('drop'); });
        cell.addEventListener('drop', e => { e.preventDefault(); cell.classList.remove('drop'); const c = cardsAll().find(x => x.id === st.drag); if (c && c.board !== 'live') redate(c, d.date); });
      }
      grid.append(cell);
    }
    const undated = g.undated.filter(c => st.calBy === 'due' ? c.board !== 'live' : true);
    /* old cards nobody closed (a title that says live on a past day, or no move in a month) get their own row first,
       so they read as "close these", not as work still coming */
    const old = undated.filter(c => isStale(c, today)), rest = undated.filter(c => !isStale(c, today));
    const tray = (title, list, cls = '') => h('div', { class: 'b7-tray' + cls }, h('h4', null, title + ', ' + list.length), h('div', { class: 'evs' }, list.map(evEl)));
    swap(viewEl, h('div', { class: 'b7-cal' },
      h('div', { class: 'b7-cal-h' }, h('h3', null, monthLabel(g.month)), prev, now, next, h('span', { class: 'sp', style: { flex: '1' } }), by),
      grid,
      old.length ? tray('Old cards to close or move (no date, never moved to Live)', old, ' old') : null,
      rest.length ? tray(st.calBy === 'due' ? 'No due date' : 'No launch date', rest) : null));
  }

  /* ---------- New card ---------- */
  function newCard() {
    const brands = (s.brands || []).map(b => ({ value: b.id, label: b.name }));
    if (!every && !brands.some(b => b.value === act)) brands.unshift({ value: act, label: brandName || act });
    const f = { title: '', act: every ? st.brand || '' : act, format: 'Static', owner: '', due: '', brief: '' };
    const errs = {};
    const fld = (label, ctl, key, hint) => h('label', { class: 'f' }, h('span', null, label, hint ? h('span', { class: 'b7n-opt' }, ' ' + hint) : null), ctl, errs[key] = h('span', { class: 'err', role: 'alert' }));
    const title = h('input', { type: 'text', maxlength: '300', placeholder: 'What is being made, e.g. Holiday gift guide stills', autocomplete: 'off', 'aria-required': 'true' });
    title.addEventListener('input', () => { f.title = title.value; if (errs.title.textContent) show(); });
    const brandSel = select({ label: 'Brand', value: f.act, options: brands, search: brands.length > 8, onChange: v => { f.act = v; } });
    const types = h('div', { class: 'types', role: 'radiogroup', 'aria-label': 'Type' });
    const drawTypes = () => swap(types, ...FORMATS.map(t => {
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(f.format === t) }, ic(FORMAT_ICON[t] || 'image'), t);
      b.addEventListener('click', () => { f.format = t; drawTypes(); types.querySelector('[aria-checked="true"]').focus(); });
      return b;
    }));
    drawTypes();
    const ownerSel = select({ label: 'Owner', value: '', placeholder: 'Nobody yet', options: [{ value: '', label: 'Nobody yet' }, ...team().map(n => ({ value: n, label: n }))], onChange: v => { f.owner = v; } });
    const due = h('input', { type: 'date' });
    due.addEventListener('change', () => { f.due = due.value; });
    const brief = h('textarea', { placeholder: 'Idea: ...\nOffer: ...\nMust show: ...\nHeadline: ...', rows: '6' });
    brief.addEventListener('input', () => { f.brief = brief.value; });
    const form = h('form', { class: 'b7n', novalidate: 'novalidate' },
      fld('Name', title, 'title'),
      h('div', { class: 'two' }, fld('Brand', brandSel, 'act'), fld('Owner', ownerSel, 'owner', 'optional')),
      h('div', { class: 'f', role: 'group', 'aria-label': 'Type' }, h('span', { style: { fontSize: 'var(--fs-13)', fontWeight: '500' } }, 'Type'), types, errs.format = h('span', { class: 'err', role: 'alert' })),
      h('div', { class: 'two' }, fld('Due date', due, 'due', 'optional'), h('div')),
      fld('Brief', brief, 'brief', 'optional, one line per part (Idea, Offer, Must show, Headline, Text)'));
    const show = () => {
      const r = checkNewCard(f);
      for (const k of Object.keys(errs)) errs[k].textContent = r.errors[k] || '';
      title.setAttribute('aria-invalid', r.errors.title ? 'true' : 'false');
      due.setAttribute('aria-invalid', r.errors.due ? 'true' : 'false');
      return r;
    };
    let busy = false;
    const go = button('Create card', { kind: 'primary', onClick: () => form.requestSubmit() });
    const cancel = button('Cancel', { kind: 'ghost', onClick: () => dlg.close() });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (busy) return;
      const r = show();
      if (!r.ok) { (r.errors.title ? title : r.errors.due ? due : form).focus(); return; }
      busy = true; go.setAttribute('aria-disabled', 'true');
      const w = newCardWrites(f);
      let made;
      try { made = await send('prod.create', w.create); }
      catch (err) { busy = false; go.removeAttribute('aria-disabled'); toast(why(err), { tone: 'bad' }); return; }
      let note = '';
      try { await send('prod.save', w.save(made.id)); }
      catch (err) { note = ' The brief did not save: ' + why(err) + ' Add it from the card.'; }
      dlg.close();
      toast(said('Card ' + (made.num || '') + ' made in Brief.' + (f.act !== act ? ' It is on ' + ((brands.find(b => b.value === f.act) || {}).label || 'the other brand') + "'s board." : '') + note), { tone: note ? 'bad' : 'good' });
      await again();
      const c = f.act === act && cardsAll().find(x => x.id === made.id);
      if (c) open(c);
    });
    const dlg = sheet({ title: 'New card', sub: 'It starts in Brief. Add files and notes once it is made.', body: form, footer: h('div', { class: 'b7n-foot' }, cancel, go), width: 560 });
    dlg.el.classList.add('b7n-sheet');
    requestAnimationFrame(() => title.focus());
  }

  /* ---------- draw ---------- */
  function draw() {
    if (!alive()) return;
    drawBar();
    if (ment.open) {
      if (!ment.data) { swap(viewEl, h('div', { class: 'b7m' }, h('p', { class: 'b7p-quiet' }, 'Reading your mentions...'))); return; }
      drawMentions(viewEl, ment.data, { photos, brandId: act, onBack: () => { ment.open = false; draw(); },
        onOpen: m => open({ id: m.card_id, num: m.num, title: m.title, act_id: m.act_id, brand: m.brand, board: 'brief' }, { at: m.id }) });
      return;
    }
    const all = cardsAll();
    if (!all.length && st.view !== 'calendar') {
      swap(viewEl, empty({ title: 'No cards on this board yet', text: write ? 'Make the first one with New card.' : 'A card appears here when a brief is written for this brand.', icon: 'board' }));
      return;
    }
    const list = cardsShown();
    if (st.view === 'list') drawList(list);
    else if (st.view === 'calendar') drawCalendar(list);
    else drawBoard(list);
  }
  draw();
  readMentions();
  const want = query().get('card');
  const c = want && cardsAll().find(x => x.id === want);
  if (c) open(c); else if (want) setParam('card', null);
  /* ?new=1 opens New card (a link from elsewhere, or a bookmark); ?view= picks the view once */
  if (query().get('new') === '1') { setParam('new', null); if (write) newCard(); }
  if (asked) setParam('view', null);
  return { draw, open };
}
