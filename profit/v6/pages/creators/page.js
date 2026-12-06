/* Creators: what the three tabs share. The tab row with counts, "Trybe read 1:52 PM" with Refresh, the program strip,
   the no-key state, and the read itself. No load(): every tab reads inside render with a ticket (as Production), so a
   newer saved read never redraws the page under an open video sheet.
     mount(el, ctx, tab, drawTab)   drawTab(bodyEl, ctx, st) draws the tab body; st = { act, view, review, reviewError,
                                    canWrite, goal, today, redraw(next), openVideo(item), slug }
     cleanup()                      closes the sheet, puts the real write door back */

import { h, swap, ic, addStyles, empty, skeleton, errorState, button, bullet, toast, svgNode } from '../../kit.js';
import { sourceLogo } from '../../icons.js';
import { money, num } from '../../fmt.js';
import { isSample } from '../../data.js';
import { setWriter } from '../../write.js';
import { localDate } from '../../window.js';
import { readAll, refresh, why, send } from './reads.js';
import { isV7 } from '../../look.js';
import { headSource, headAsOf, SHELF } from '../../heads.js';
import { sampleWrite } from './sample.js';
import { canWrite as mayWrite, strip, tabCounts, safeUrl } from './model.js';
import { reviewState } from './reads.js';
import { openVideo as openSheet } from './sheet.js';
import { CSS } from './styles.js';

let TICKET = 0, ALIVE = false, SHEET = null;
/* The new look has no Refresh of its own here: the one Refresh at the top fires lx:refresh before it draws the page
   again, so a teammate who may write asks Trybe for a new read first (trybe.sync), and the new draw waits for it.
   A failed sync is said once, through the Refresh dot's error state (its tooltip carries Trybe's words); it is never
   tried again by itself: only the next Refresh press asks again. */
export const SYNC = { last: null, pending: null, error: null };
/** One top Refresh: ask Trybe once when this page is on screen in the new look for someone who may write.
    -> the pending promise (it never rejects: a failure lands in SYNC.error) or null when nothing was asked. */
export function syncOnRefresh({ alive = ALIVE, v7 = isV7(), sendFn = send } = {}) {
  const last = SYNC.last;
  if (!alive || !last || !last.canWrite || !v7) return null;
  SYNC.pending = Promise.resolve().then(() => sendFn('trybe.sync', { act: last.act }))
    .then(() => { SYNC.error = null; }, e => { SYNC.error = why(e); });
  return SYNC.pending;
}
if (typeof addEventListener === 'function') addEventListener('lx:refresh', () => { syncOnRefresh(); });
/** The error is the last asked brand's (SYNC.last.act): a page drawn for another brand drops it. */
/** The new look's own mount (v7.js) marks the page on screen, so the top Refresh still asks Trybe first. */
export const setAlive = v => { ALIVE = !!v; };
export function clearSyncErrorFor(act) { if (SYNC.error && (!SYNC.last || SYNC.last.act !== act)) SYNC.error = null; }
const TABS = [['review', 'To review'], ['videos', 'Videos'], ['people', 'People']];

/** A source mark: the logo and its name, so a number always says where it is from. */
export const src = (id, name) => h('span', { class: 'cr-src' }, svgNode(sourceLogo(id, 14)), name);
const readTime = iso => {
  if (!iso) return 'Not read from Trybe yet';
  const d = new Date(iso);
  return isNaN(d) ? 'Not read from Trybe yet' : 'Trybe read ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

function tabRow(ctx, tab, counts) {
  const base = '#/brand/' + encodeURIComponent(ctx.route.brand) + '/creators/';
  const label = { review: counts.review, videos: counts.videos, people: counts.people };
  return h('nav', { class: 'tabs ptabs', 'aria-label': 'Creators' },
    TABS.map(([id, name]) => h('a', { href: base + id, class: 'ptab', 'aria-current': id === tab ? 'page' : null },
      h('span', null, name), label[id] != null ? h('span', { class: 'count quiet', 'aria-label': label[id] + (id === 'videos' ? ' live' : '') }, String(label[id])) : null)));
}

export function mount(el, ctx, tab, drawTab) {
  addStyles('cr-css', CSS);
  const my = ++TICKET;
  ALIVE = true;
  if (isSample()) setWriter(sampleWrite);
  const root = h('div', { class: 'cr' }, skeleton('tile', 4), skeleton('row', 4));
  swap(el, root);
  if (!ctx.brand) { swap(root, empty({ title: 'Pick a brand', text: "Creators shows one brand's creator program. Pick a brand at the top.", icon: 'video' })); return; }
  const act = ctx.brand.id, s = ctx.session;
  /* a failed Trybe sync belongs to the brand it was asked for: switching brands clears it off the Refresh dot */
  clearSyncErrorFor(act);
  const st = { act, slug: ctx.route.brand, canWrite: mayWrite(s), goal: +ctx.brand.target_cpa > 0 ? +ctx.brand.target_cpa : null, today: localDate(ctx.brand.tz), busy: false };
  const live = () => my === TICKET && ALIVE;

  const draw = data => {
    if (!live()) return;
    st.view = data.view; st.review = data.review; st.reviewError = data.reviewError || null;
    /* no key: no counts beside the tabs (there is nothing to count, not zero) */
    /* one head call: the tabs with their counts, and in the new look Trybe's read time for the top bar (the Refresh
       dot and its tooltip; a failed sync is its error state) */
    const v7 = isV7();
    const src = v7 && st.view.has_key ? [headSource({ id: 'trybe', name: SYNC.error ? 'Trybe, the new read did not go through: ' + SYNC.error : 'Trybe', asOf: st.view.synced_at, error: SYNC.error, shelf: SHELF.hourly })] : null;
    ctx.setHead({ tabs: tabRow(ctx, tab, st.view.has_key ? tabCounts(st.view, st.review) : {}), ...(src ? { asOf: headAsOf(src), sources: src } : {}) });
    if (!st.view.has_key) {
      swap(root, empty({ title: ctx.brand.name + ' is not on Trybe', text: 'Creator videos, creators and payouts show here once the brand runs a Trybe creator program and its Trybe key is saved in Brand settings.', icon: 'video' }));
      return;
    }
    /* the new look: no read time row of its own (the top bar carries it) */
    const top = v7 ? null : h('div', { class: 'cr-top' });
    const drawTop = () => top && swap(top, h('span', null, readTime(st.view.synced_at)), h('span', { class: 'sp' }),
      st.canWrite ? button(st.busy ? 'Reading Trybe' : 'Refresh', { size: 'sm', icon: 'refresh', busy: st.busy, disabled: st.busy, onClick: again }) : null);
    async function again() {
      if (st.busy) return;
      st.busy = true; drawTop();
      try { const d = await refresh(act); if (!live()) return; if (d.error) throw new Error(d.error); st.busy = false; draw(d); toast(isSample() ? 'Read again. Sample: nothing was sent.' : 'Read again from Trybe.', { tone: 'good' }); }
      catch (e) { st.busy = false; if (live()) { drawTop(); toast(why(e), { tone: 'bad' }); } }
    }
    drawTop();
    const body = h('div', { class: 'cr', style: { gap: 'var(--sp-4)' } });
    swap(root, top, stripNode(st), body);
    st.redraw = next => draw(next);
    st.openVideo = item => {
      /* a video reviewed (or being sent) in this tab never opens again, whatever an older read still says */
      const sent = reviewState(item.id, act);
      if (sent === 'done' || sent === 'sending') { toast(sent === 'done' ? 'Already reviewed in this tab.' : 'This video is being sent. Wait for the answer.'); return; }
      if (SHEET) { try { SHEET.close(true); } catch {} SHEET = null; }
      SHEET = openSheet(ctx, item, { act, canWrite: st.canWrite, today: st.today, onDone: next => afterReview(item.id, next) });
    };
    /* after a yes: the new reads when they came; when the read failed the video still comes off here, and the page
       says the read failed. A page that has gone (another route) draws nothing: its next visit reads new. */
    function afterReview(id, next) {
      if (!live()) return;
      if (next && next.view && next.review) { draw(next); return; }
      const review = st.review ? { ...st.review, items: (st.review.items || []).filter(x => x.id !== id) } : st.review;
      draw({ view: (next && next.view) || st.view, review, reviewError: st.reviewError });
      if (next && next.readError) toast('Saved, but the page could not read Trybe again: ' + next.readError + ' Press Refresh.', { tone: 'warn', ms: 8000 });
    }
    drawTab(body, ctx, st);
  };
  const fail = e => { if (live()) swap(root, errorState({ title: 'Could not load Creators', text: (e && e.message) || 'Check the connection and try again.', onRetry: () => mount(el, ctx, tab, drawTab) })); };
  SYNC.last = { act, canWrite: st.canWrite };
  const sync = SYNC.pending; SYNC.pending = null;
  (sync ? sync.then(() => readAll(act, { fresh: true })) : readAll(act, { fresh: true })).then(d => (d.error ? fail(new Error(d.error)) : draw(d)), fail);
}

export function cleanup() {
  ALIVE = false;
  TICKET++;
  if (SHEET) { try { SHEET.leave(); } catch {} SHEET = null; }
  if (isSample()) setWriter(null);
}

/* the program strip: creator spend (Meta), cost per sale (Triple Whale) against the goal, sales, waiting to load */
function stripNode(st) {
  const p = strip(st.view, st.goal);
  const tile = (label, source, value, sub, extra) => h('div', { class: 'cr-tile' }, h('span', { class: 'cr-sub' }, label), source, h('b', null, value), extra || null, sub ? h('span', { class: 'cr-sub' }, sub) : null);
  return h('section', { class: 'cr-strip', 'aria-label': 'The creator program, last ' + p.days + ' days' },
    tile('Creator spend', src('meta', 'Meta'), p.spend != null ? money(p.spend) : 'No spend',
      (p.share != null ? Math.round(p.share * 100) + '% of all Meta spend, ' : '') + 'last ' + p.days + ' days'),
    tile('Cost per sale', src('triple_whale', 'Triple Whale'), p.cpa != null ? money(p.cpa, { cents: true }) : 'No sales yet',
      p.goal ? 'Goal ' + money(p.goal) + (p.accountCpa != null ? ', the whole account ' + money(p.accountCpa) : '') : 'No goal set in Brand settings',
      p.cpa != null && p.goal ? bullet({ value: p.cpa, goal: p.goal, better: 'down', format: 'money', label: 'Creator cost per sale', width: 280 }) : null),
    tile('Sales', src('triple_whale', 'Triple Whale'), p.sales != null ? num(p.sales) : '0', 'From creator ads, last ' + p.days + ' days'),
    tile('Waiting to load', null, num(p.waiting || 0), p.waiting ? 'Oldest approved ' + (p.oldest || 0) + (p.oldest === 1 ? ' day ago' : ' days ago') : 'Every approved video is in Meta'));
}

/** The 9:16 picture: the real thumb, or the sample's own color with the creator's initial. */
export function pic(item, { wide = false } = {}) {
  const el = h('div', { class: 'cr-pic' + (wide ? ' wide' : ''), style: item && item.art ? { background: item.art } : null });
  const thumb = item && safeUrl(item.thumb);
  if (thumb) {
    const img = h('img', { src: thumb, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    img.addEventListener('error', () => img.replaceWith(h('span', { class: 'cr-in' }, initial(item))), { once: true });
    el.append(img);
  } else el.append(h('span', { class: 'cr-in', 'aria-hidden': 'true' }, initial(item)));
  if (!wide) el.append(h('span', { class: 'cr-play', 'aria-hidden': 'true' }, ic('play')));
  return el;
}
const initial = item => String((item && item.creator) || '?').trim().charAt(0).toUpperCase() || '?';
