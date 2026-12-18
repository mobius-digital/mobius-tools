/* Creative > Production. "Are the ads we need getting made on time?"
   One brand's cards from brief to live in five columns (Scheduled sits in Ready with a mark; Off is not drawn).
   Head: three count tiles that filter (Needs review, Ready to load, Late), a Mine chip (saved per person), the
   "Due this week" line and the read stamp. A card opens as a drawer (sheet.js, address ?card=<id>); a Ready card
   loads into Meta from there (load.js). A client, See as client, or ?as=client in the sample world gets the review
   page instead (review.js). New cards and uploads stay in the current app for now.
   Reads: pages/creative/reads.js. Writes: write.js names through reads.js send(). Sample mode: sample.js, with
   setWriter(sampleWrite) on load and setWriter(null) on cleanup, so nothing leaves the tab.
   The new look (look.js isV7) draws the team board from board7.js instead; this file's own board is the old look. */

import { whoName } from '../../session.js';
import { h, swap, ic, addStyles, empty, skeleton, errorState, staleStamp, toast } from '../../kit.js';
import { APP_NAME } from '../../config.js';
import { isSample, settingNow, saveSetting } from '../../data.js';
import { setWriter } from '../../write.js';
import { localDate } from '../../window.js';
import { boardFor, photosFor } from './reads.js';
import { sampleWrite } from './sample.js';
import { boardColumns, counts, shown, dueThisWeek, FILTERS, canWrite, isLate } from './model.js';
import { openCard, picture, mark, day, plural, query, setParam, oldCardLink } from './sheet.js';
import { loadReview, renderReview } from './review.js';
import { CSS } from './styles.js';
import { isV7 } from '../../look.js';
import { teamBoard7 } from './board7.js';

const MINE = 'production.mine';
let SHEET = null, ALIVE = false;
const clientSide = s => !!s && (s.role === 'client' || !!s.asClient);

async function readAll(ctx, { fresh = false } = {}) {
  const s = ctx.session;
  const act = ctx.brand.id;
  if (clientSide(s)) {
    const b = await boardFor(act, { client: s.realRole === 'client', fresh });
    if (b.state === 'error') throw new Error(b.stateNote);
    return { client: true, ...(await loadReview(b.data)), today: (b.data && b.data.today) || localDate(ctx.brand.tz) };
  }
  const [b, photos] = await Promise.all([boardFor(act, { fresh }), photosFor()]);
  if (b.state === 'error') throw new Error(b.stateNote);
  return { client: false, board: b.data || {}, asOf: b.asOf, photos };
}

/* No load(): the page reads inside render (as Meetings does), so a newer saved read (lx:fresh) never redraws the
   board under an open card. Each render gets a ticket; an answer for an older ticket is dropped. */
let TICKET = 0;
export default {
  title: 'Production',
  controls: [],
  render(el, ctx) {
    addStyles('pr-css', CSS);
    const my = ++TICKET;
    ALIVE = true;
    if (isSample()) setWriter(sampleWrite);
    const root = h('div', { class: 'pr' }, skeleton('tile', 3), skeleton('row', 5));
    swap(el, root);
    if (!ctx.brand) {
      swap(root, empty({ title: 'Pick a brand', text: "Production shows one brand's cards. Pick a brand at the top.", icon: 'board' }));
      return;
    }
    const draw = data => {
      if (my !== TICKET || !ALIVE) return;
      if (data.client) {
        /* a real client login answers; See as client sees the buttons off */
        const s = ctx.session;
        renderReview(root, data, { canAnswer: s.realRole === 'client' && !s.asClient, today: data.today });
        return;
      }
      /* the new look (look.js isV7): Board, List and Calendar, the side panel and New card (board7.js) */
      if (isV7()) {
        teamBoard7(root, ctx, data, { canWrite: canWrite(ctx.session), alive: () => my === TICKET && ALIVE,
          reread: () => readAll(ctx, { fresh: true }), keep: sh => { SHEET = sh; } });
        return;
      }
      teamBoard(root, ctx, data);
    };
    const fail = e => {
      if (my !== TICKET || !ALIVE) return;
      swap(root, errorState({ title: 'Could not load Production', text: (e && e.message) || 'Check the connection and try again.', onRetry: () => this.render(el, ctx) }));
    };
    /* no saved copy: always a new read (the skeleton is up meanwhile), as Meetings does */
    readAll(ctx, { fresh: true }).then(draw, fail);
  },
  cleanup() {
    ALIVE = false;
    TICKET++;
    if (SHEET) { try { SHEET.leave(); } catch {} SHEET = null; }
    if (isSample()) setWriter(null);
  },
};

function teamBoard(root, ctx, data) {
  const s = ctx.session, act = ctx.brand.id;
  const write = canWrite(s);
  const me = whoName(s.me);
  const st = { filter: null, mine: !!settingNow(MINE, false), busy: false };
  let board = data.board, asOf = data.asOf;
  const today = board.today || localDate(ctx.brand.tz);
  const team = board.team || [];

  const topEl = h('div', { class: 'pr-top' }), tilesEl = h('div', { class: 'pr-tiles', role: 'group', 'aria-label': 'Filter the board' }), weekEl = h('p', { class: 'pr-week' }), boardEl = h('div', { class: 'pr-board' });
  swap(root, topEl, tilesEl, weekEl, boardEl);

  async function reread() {
    st.busy = true; drawTop();
    try { const d = await readAll(ctx, { fresh: true }); if (!ALIVE) return; board = d.board; asOf = d.asOf || Date.now(); }
    catch (e) { toast('Could not read the board again: ' + ((e && e.message) || 'try again'), { tone: 'bad' }); }
    st.busy = false;
    if (ALIVE) draw();
  }
  function drawTop() {
    const mine = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(st.mine) }, ic('users'), ' Mine');
    mine.addEventListener('click', () => { st.mine = !st.mine; saveSetting(MINE, st.mine || null); draw(); });
    swap(topEl, mine, h('span', { class: 'sp' }),
      staleStamp({ asOf, busy: st.busy, onRefresh: reread }),
      write ? h('a', { class: 'btn secondary sm', href: oldCardLink(act), target: '_blank', rel: 'noopener' }, ic('plus'), h('span', { class: 'btn-l' }, 'New card in the current ' + APP_NAME)) : null);
  }
  function drawTiles(cards) {
    const n = counts(cards, today);
    swap(tilesEl, ...FILTERS.filter(f => !f.hideZero || n[f.id] || st.filter === f.id).map(f => {
      const b = h('button', { type: 'button', class: 'pr-tile' + (f.id === 'late' && n.late ? ' bad' : ''), 'aria-pressed': String(st.filter === f.id) },
        h('b', null, String(n[f.id])), h('span', null, f.label));
      b.addEventListener('click', () => { st.filter = st.filter === f.id ? null : f.id; draw(); });
      return b;
    }));
  }
  function tile(c) {
    const sub = c.board === 'live' ? (c.since ? 'Live since ' + day(c.since) : 'Live') : c.board === 'ready' || c.board === 'scheduled' ? (c.launch_on ? 'Goes live ' + day(c.launch_on) : c.due ? 'Due ' + day(c.due) : 'No date') : c.due ? (c.due === today ? 'Due today' : 'Due ' + day(c.due)) : 'No date';
    const b = h('button', { type: 'button', class: 'pr-card', dataset: { card: c.id }, 'aria-label': `Card ${c.num}, ${c.title}` },
      picture({ src: c.thumb, art: c.art, video: !c.thumb && (c.format === 'Video' || c.format === 'UGC') }),
      h('div', { class: 'pr-body' },
        h('div', { class: 'pr-meta' }, h('b', null, c.num), h('span', null, c.format || ''), mark(c, today)),
        h('div', { class: 'pr-t' }, c.title || 'Untitled card'),
        h('div', { class: 'pr-foot' }, h('span', { class: isLate(c) ? 'late' : '' }, sub), h('span', { class: 'sp' }),
          c.open_notes ? h('span', { title: plural(c.open_notes, 'open note') }, ic('edit'), ' ' + c.open_notes) : null,
          h('span', null, c.assignee || 'Nobody'))));
    b.addEventListener('click', () => open(c));
    return b;
  }
  function open(c) {
    /* one card at a time: the open one closes before another opens (never a stack of drawers) */
    if (SHEET) { try { SHEET.close(true); } catch {} SHEET = null; }
    SHEET = openCard(ctx, c, { act, today, team, canWrite: write, onChange: reread });
  }
  function draw() {
    const cards = (board.cards || []).filter(c => !c.act_id || c.act_id === act);
    drawTop();
    drawTiles(cards);
    const w = dueThisWeek(cards, today);
    swap(weekEl, w.total ? ['Due this week, ', day(w.from), ' to ', day(w.to), ': ', h('b', null, `${w.done} of ${w.total} ready`)] : 'Nothing due this week.');
    const list = shown(cards, { filter: st.filter, mine: st.mine, me, today });
    if (!cards.length) { swap(boardEl, empty({ title: 'No cards on this board yet', text: 'A card appears here when a brief is written for this brand.', icon: 'board' })); return; }
    swap(boardEl, ...boardColumns(list).map(col => h('section', { class: 'pr-col', 'aria-label': col.label },
      h('div', { class: 'pr-col-h' }, col.label, h('span', null, String(col.cards.length))),
      col.cards.length ? col.cards.map(tile) : h('div', { class: 'pr-none' }, 'Nothing here'))));
  }
  draw();
  /* a link with ?card= opens that card */
  const want = query().get('card');
  const c = want && (board.cards || []).find(x => x.id === want);
  if (c) open(c); else if (want) setParam('card', null);
}
