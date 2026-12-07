/* The Ask panel, docked at the right of every page (420px). Opened by the top bar button, Ctrl K (Cmd K) and any page's
   ctx.ask(text) (the router fires lx:ask). It is a body level aside, so a page redraw never closes it, and it follows
   the person: the head names the page on screen and every question goes with that page, brand and dates (read from
   the route itself, so it never waits for the page to draw).
     mountAsk()            once, after the shell is up (app.js): listens for lx:ask, Ctrl K and lx:unauthorized
     openAsk({ text })     opens it (or focuses it); with text, asks at once
     closeAsk()            closes it
     dropThreads()         sign out: forgets every brand's thread on this device
   1280px and wider the page narrows to make room; 768 to 1279px it lies over the page; under 768px a bottom sheet.
   Every answer is a card. A proposal is its own card with Apply and No thanks and changes nothing until Apply is
   pressed: then ask.apply { id } goes, a toast says the server's words and the page on screen is read again.
   One thread per brand (kept per person and brand on this device, the last 12): an answer that lands after the person
   moved to another brand goes into the brand it was asked on. */

import { h, ic, addStyles, swap, button, iconButton, tooltip } from '../../kit.js';
import { toast } from '../../kit/overlay.js';
import { AI_NAME } from '../../config.js';
import { session, brandBySlug, viewOnly } from '../../session.js';
import { currentRoute, refresh } from '../../router.js';
import { settingNow, saveSetting } from '../../data.js';
import { windowFor, choice } from '../../window.js';
import { createThread, threadKey, screenOf, contextLine, suggestionsFor, openHref, canApply, isViewer, askIntent, newRunId, pageTitle, ASK_TITLE, FOOT, MAX_THREAD, REFUSED_HINT } from './model.js';
import { askSend, askApply, progressOf } from './reads.js';
import { CSS, DOCK_MIN } from './styles.js';
import { isV7 } from '../../look.js';

let P = null;            // the panel, once built
let mounted = false;
let shown = false;
const THREADS = new Map();          // brand id (or 'all') -> the thread controller and its waiting state

/* the new look (look.js isV7): ask7.js adds its rules after this folder's own; the panel carries ask7 and l7. Asked
   for once at mount, so the rules are in before the first open. */
let look7 = null;
export function loadLook7() {
  if (!look7) look7 = import('./ask7.js').then(m => { addStyles('ask-panel-v7', m.CSS); return true; }, () => { look7 = null; return false; });
  return look7;
}

/* the page on screen, from the route alone: title, brand and dates */
function pageNow() {
  const route = currentRoute();
  const brand = route && route.brand && route.brand !== 'all' ? brandBySlug(route.brand) : null;
  let win = null;
  try { win = windowFor(brand, choice()); } catch {}
  return { route, brand, win, title: pageTitle(route) };
}
const idOf = brand => (brand ? brand.id : 'all');

/** One thread per brand id ('all' for the agency view), for as long as the tab is open. Exported for the tests. */
export function threadOf(id) {
  if (!THREADS.has(id)) {
    const key = threadKey(id === 'all' ? null : id);
    const T = { step: '', poll: 0, run: 0, runId: null, dead: false };
    T.t = createThread({
      send: askSend, apply: body => askApply(body.id, !!body.cancel),
      load: () => { try { return settingNow(key, []) || []; } catch { return []; } },
      /* a thread forgotten on a person swap (forgetThreads) never saves: an answer still on its way for the person
         before would land under the new person's key */
      save: items => { if (T.dead) return; try { saveSetting(key, items.slice(-MAX_THREAD)); } catch {} },
    });
    THREADS.set(id, T);
  }
  return THREADS.get(id);
}

/** Sign out: every brand's thread on this device is forgotten. */
export function dropThreads() {
  const ids = new Set(['all', ...THREADS.keys(), ...(((session() || {}).brands) || []).map(b => b.id)]);
  for (const id of ids) { try { saveSetting(threadKey(id === 'all' ? null : id), null); } catch {} }
  THREADS.clear();
}

/** Another person signed in (app.js): forget the threads held in memory and close the panel. The saved copies stay
    (they are stamped with their own person). */
export function forgetThreads() {
  try { closeAsk(); } catch {}
  THREADS.forEach(T => { T.dead = true; try { clearTimeout(T.poll); T.run++; } catch {} });
  THREADS.clear();
}

/** Once, after the shell is up. */
export function mountAsk() {
  if (mounted || typeof document === 'undefined') return;
  mounted = true;
  addStyles('ask-panel', CSS);
  if (isV7()) loadLook7();
  window.addEventListener('lx:ask', e => {
    const want = askIntent(e && e.detail);
    openAsk({ text: want.ask });
  });
  /* the sign in ran out: the sign in page takes the screen, the panel goes */
  window.addEventListener('lx:unauthorized', () => closeAsk());
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && String(e.key).toLowerCase() === 'k') {
      e.preventDefault();
      if (shown) closeAsk(); else openAsk();
    }
  });
}

/** Close the panel. */
export function closeAsk() { if (P) P.close(); }

/** Open it (or focus it). { text } asks at once. */
export function openAsk({ text } = {}) {
  if (typeof document === 'undefined') return null;
  if (isViewer(session())) return null;   // WRITES-11: a read only login has no Ask (the worker refuses it)
  /* Ask sends (ask.send): never for a view only teammate or See as client, from Ctrl K, a link or lx:ask */
  const ss = session() || {};
  if (viewOnly(ss) || ss.preview || ss.asClient && ss.realRole !== 'client') return null;
  addStyles('ask-panel', CSS);
  if (isV7()) loadLook7();
  if (!P) P = build();
  P.show();
  if (text) P.ask(text);
  else P.focus();
  return P;
}

function build() {
  let routeT = 0;
  const inFlight = new Set();       // proposal ids being applied right now (the kit button ignores aria-disabled)

  const sub = h('p');
  const ctxLine = h('p', { class: 'ask-ctx' });
  const sug = h('div', { class: 'ask-sug' });
  const wait = h('p', { class: 'ask-wait', role: 'status', hidden: true });
  const list = h('div', { class: 'ask-list', 'aria-live': 'polite' });
  const input = h('textarea', { class: 'ask-in', rows: '1', maxlength: '600', placeholder: 'Ask about this page', 'aria-label': 'Your question' });
  const sendBtn = button('Ask', { kind: 'primary', icon: isV7() ? 'arrow-up' : 'ai', cls: 'ask-send', onClick: () => ask(input.value) });
  sendBtn.setAttribute('aria-label', 'Ask');
  const closeBtn = iconButton('close', { label: 'Close (Esc)', onClick: () => close() });
  const body = h('div', { class: 'ask-b' }, ctxLine, sug, list, wait);
  const titleId = 'ask-title';
  const el = h('aside', { class: 'ask-panel' + (isV7() ? ' ask7 l7' : ''), role: 'complementary', 'aria-labelledby': titleId, tabindex: '-1', hidden: true },
    h('div', { class: 'ask-grab', 'aria-hidden': 'true' }),
    h('header', { class: 'ask-h' }, h('span', { class: 'ask-gem', 'aria-hidden': 'true' }, ic('ai')),
      h('div', { class: 'ask-t' }, h('h2', { id: titleId }, ASK_TITLE), sub), closeBtn),
    body,
    h('footer', { class: 'ask-f' }, h('div', { class: 'ask-row' }, input, sendBtn), h('p', { class: 'ask-note' }, FOOT)));
  const scrim = h('div', { class: 'ask-scrim', hidden: true });
  scrim.addEventListener('click', () => close());
  document.body.append(scrim, el);

  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value); } });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; });
  el.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !document.querySelector('.sheet-host, .confirm-host, .lbx')) { e.preventDefault(); e.stopPropagation(); close(); }
  });

  const dot = () => h('span', { class: 'ask-dot', 'aria-hidden': 'true' });
  /* the head, the context line, the suggestions and the waiting line, for the page and brand on screen */
  function paint() {
    const pg = pageNow();
    const T = threadOf(idOf(pg.brand));
    sub.textContent = 'about ' + (pg.title || 'this page');
    swap(ctxLine, ic('target'), h('span', null, contextLine(pg)));
    swap(sug, h('span', { class: 'lab' }, 'Try asking'), suggestionsFor(pg.route, pg.brand, { client: (session() || {}).role === 'client' }).map(q => {
      const b = h('button', { type: 'button', class: 'ask-try', 'aria-disabled': T.t.busy ? 'true' : null }, q);
      b.addEventListener('click', () => ask(q));
      return b;
    }));
    if (T.t.busy) {
      swap(wait, dot(), h('span', null, T.step ? T.step + '...' : AI_NAME + ' is reading the numbers for ' + (pg.brand ? pg.brand.name : 'every brand') + '. Usually 10 to 40 seconds.'));
      wait.hidden = false;
      sendBtn.setAttribute('aria-disabled', 'true');
    } else { wait.hidden = true; sendBtn.removeAttribute('aria-disabled'); }
    paintList(T, pg);
  }
  function paintList(T, pg = pageNow()) {
    const may = canApply(session());
    swap(list, T.t.items().map(a => answerCard(a, { route: pg.route, may, onAgain: (q, o) => ask(q, o), onDecide: (p, yes) => decide(T, a, p, yes) })),
      T.t.pending ? h('article', { class: 'ask-a' }, h('div', { class: 'ask-q' }, h('span', null, T.t.pending))) : null);
  }
  const onScreen = T => shown && threadOf(idOf(pageNow().brand)) === T;

  /* the live steps for one waiting thread: one loop per thread at a time, stopped by done, the answer, or close */
  function startPoll(T, runId) {
    clearTimeout(T.poll);
    const run = ++T.run;
    const tick = async () => {
      if (run !== T.run || !T.t.busy || !shown) return;
      const pr = await progressOf(runId);
      if (run !== T.run || !T.t.busy || !shown) return;
      const last = pr.steps[pr.steps.length - 1];
      if (last && last !== T.step) { T.step = last; if (onScreen(T)) paint(); }
      if (pr.done) return;
      T.poll = setTimeout(tick, 2000);
    };
    T.poll = setTimeout(tick, 1200);
  }
  const stopPoll = T => { clearTimeout(T.poll); T.run++; };

  async function ask(q, o = {}) {
    q = String(q || '').trim();
    const pg = pageNow();
    const T = threadOf(idOf(pg.brand));
    if (!q || T.t.busy) return;
    input.value = ''; input.style.height = '';
    const runId = newRunId();
    T.step = ''; T.runId = runId;
    const pending = T.t.ask(q, { screen: screenOf(pg), full: !!o.full, runId });
    paint(); scrollEnd();
    startPoll(T, runId);
    await pending;
    stopPoll(T); T.step = ''; T.runId = null;
    /* the answer is saved to the brand it was asked on; it is drawn only when that brand is on screen */
    if (onScreen(T)) { paint(); scrollEnd(); }
  }

  async function decide(T, answer, p, yes) {
    if (inFlight.has(p.id) || p.state !== 'open') return;
    inFlight.add(p.id);
    try {
      const r = await T.t.decide(answer, p.id, yes);
      if (r.skipped) return;
      if (r.ok && yes) {
        toast(r.words, { tone: r.tone || 'good' });
        refresh();
      } else if (r.error) toast(p.state === 'refused' ? r.error + ' ' + REFUSED_HINT : r.error, { tone: p.state === 'refused' ? 'warn' : 'bad' });
      if (onScreen(T)) paintList(T);
    } finally { inFlight.delete(p.id); }
  }

  const scrollEnd = () => requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
  const dock = () => (typeof matchMedia === 'function' ? matchMedia('(min-width: ' + DOCK_MIN + 'px)').matches : true);
  /* the router has already taken the new route when hashchange reaches here (it listens first); dates move on lx:range */
  const onRoute = () => { clearTimeout(routeT); paint(); routeT = setTimeout(paint, 300); };

  function show() {
    if (shown) { paint(); return; }
    shown = true;
    el.hidden = false; scrim.hidden = false;
    document.body.classList.add('lx-ask-on');
    window.addEventListener('hashchange', onRoute);
    window.addEventListener('lx:session', onRoute);
    window.addEventListener('lx:range', onRoute);
    paint();
    scrollEnd();
    /* reopened while an answer is on its way: the live steps carry on */
    const T = threadOf(idOf(pageNow().brand));
    if (T.t.busy && T.runId) startPoll(T, T.runId);
    if (dock()) window.dispatchEvent(new Event('resize'));       // charts redraw at the narrower page
  }
  function close() {
    if (!shown) return;
    shown = false;
    el.hidden = true; scrim.hidden = true;
    document.body.classList.remove('lx-ask-on');
    window.removeEventListener('hashchange', onRoute);
    window.removeEventListener('lx:session', onRoute);
    window.removeEventListener('lx:range', onRoute);
    clearTimeout(routeT);
    THREADS.forEach(stopPoll);          // no progress reads while closed; the answer still lands in its thread
    window.dispatchEvent(new Event('resize'));
    const back = document.querySelector('.top-desk .ask-btn, .top-phone .ask-btn');
    if (back && el.contains(document.activeElement)) back.focus({ preventScroll: true });
  }
  const focus = () => requestAnimationFrame(() => { try { input.focus({ preventScroll: true }); } catch {} });

  return { show, close, ask, focus, el };
}

/* ---------- one answer, one card ---------- */
function answerCard(a, { route, may, onAgain, onDecide }) {
  const href = openHref(a.open, route);
  const foot = [
    a.source ? h('span', { class: 'ask-src' }, a.source) : null,
    a.cost ? h('span', { class: 'ask-cost' }, a.cost) : null,
    h('span', { class: 'ask-sp' }),
    href ? h('a', { class: 'ask-open', href }, a.open.label || 'Open the page') : null,
    a.why && !a.error ? button('Ask why', { size: 'sm', onClick: () => onAgain(a.q, { full: true }) }) : null,
    a.error ? button('Ask again', { size: 'sm', onClick: () => onAgain(a.q) }) : null,
  ].filter(Boolean);
  return h('article', { class: 'ask-a' + (a.error ? ' err' : '') },
    h('div', { class: 'ask-q' }, h('span', null, a.q)),
    h('section', { class: 'ask-card' },
      h('span', { class: 'ask-by' }, a.error ? 'Did not come back' : a.free ? 'Quick lookup' : AI_NAME + (a.sample ? ', sample' : '')),
      h('div', { class: 'ask-w' }, (a.lines || []).map(l => h('p', null, l))),
      (a.proposals || []).map(p => proposalCard(p, may, onDecide)),
      foot.length > 1 ? h('div', { class: 'ask-foot' }, foot) : null));
}

/* ---------- one proposal, its own card: nothing changes until Apply ---------- */
function proposalCard(p, may, onDecide) {
  const list = p.group
    ? h('ol', null, p.items.map(i => h('li', null, i.summary, i.detail ? h('small', null, i.detail) : null)))
    : p.detail.length ? h('ul', null, p.detail.map(l => h('li', null, l))) : null;
  let foot;
  if (p.state === 'applied') foot = h('p', { class: 'ask-p-st good' }, p.note || 'Applied.');
  else if (p.state === 'partial') foot = h('p', { class: 'ask-p-st warn' }, p.note || 'Partly applied.');
  else if (p.state === 'declined') foot = h('p', { class: 'ask-p-st quiet' }, p.note || 'Not applied. Nothing changed.');
  /* refused: the server's words, never "Not applied" (it may have gone through from another tab or Slack) */
  else if (p.state === 'refused') foot = h('p', { class: 'ask-p-st warn' }, (p.note || 'Already handled or expired.') + ' ' + REFUSED_HINT);
  else if (!may) foot = h('p', { class: 'ask-p-st quiet' }, 'Only the team can apply this. Nothing has changed.');
  else {
    const yes = button(p.group ? 'Apply all' : 'Apply', { kind: 'primary', size: 'sm', onClick: () => { yes.setAttribute('aria-disabled', 'true'); no.setAttribute('aria-disabled', 'true'); onDecide(p, true); } });
    const no = button('No thanks', { size: 'sm', onClick: () => { yes.setAttribute('aria-disabled', 'true'); no.setAttribute('aria-disabled', 'true'); onDecide(p, false); } });
    tooltip(yes, 'Nothing changes until you press this.');
    foot = h('div', null, p.note ? h('p', { class: 'ask-p-st bad' }, p.note) : null, h('div', { class: 'ask-p-act' }, yes, no));
  }
  return h('div', { class: 'ask-p' + (p.state === 'partial' || p.state === 'refused' ? ' warn' : ''), role: 'group', 'aria-label': 'Proposed change: ' + p.summary },
    h('span', { class: 'ask-p-k' }, p.group ? 'Proposed changes' : 'Proposed change'), h('b', null, p.summary), list, foot);
}
