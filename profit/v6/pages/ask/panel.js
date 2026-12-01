/* The Ask panel, docked at the right of every page (420px). Opened by the top bar button, Ctrl K (Cmd K) and any page's
   ctx.ask(text) (the router fires lx:ask). It is a body level aside, so a page redraw never closes it, and it follows
   the person: the head names the page on screen and every question goes with that page, brand and dates.
     mountAsk()            once, after the shell is up (app.js): listens for lx:ask and Ctrl K
     openAsk({ text })     opens it (or focuses it); with text, asks at once
     closeAsk()            closes it
   1280px and wider the page narrows to make room; 768 to 1279px it lies over the page; under 768px a bottom sheet.
   Every answer is a card. A proposal is its own card with Apply and No thanks and changes nothing until Apply is
   pressed: then ask.apply { id } goes, a toast says the server's words and the page on screen is read again.
   The thread is kept per person and brand on this device (the last 12). */

import { h, ic, addStyles, swap, button, iconButton, tooltip } from '../../kit.js';
import { toast } from '../../kit/overlay.js';
import { AI_NAME, APP_NAME } from '../../config.js';
import { session } from '../../session.js';
import { currentRoute, currentContext, refresh } from '../../router.js';
import { settingNow, saveSetting } from '../../data.js';
import { createThread, threadKey, screenOf, contextLine, suggestionsFor, openHref, canApply, askIntent, newRunId, ASK_TITLE, FOOT, MAX_THREAD } from './model.js';
import { askSend, askApply, progressOf } from './reads.js';
import { CSS, DOCK_MIN } from './styles.js';

let P = null;            // the open panel
let mounted = false;
let shown = false;

/* the page on screen: its title (the router writes "<title> · <app>" in the tab), route, brand and dates */
function pageNow() {
  const route = currentRoute();
  const ctx = currentContext() || {};
  const sep = ' · ' + APP_NAME;
  const t = String(document.title || '');
  const title = t.endsWith(sep) ? t.slice(0, -sep.length) : t === APP_NAME ? '' : t;
  return { route, brand: ctx.brand || (session() || {}).brand || null, win: ctx.win || null, title };
}

/** Once, after the shell is up. */
export function mountAsk() {
  if (mounted || typeof document === 'undefined') return;
  mounted = true;
  addStyles('ask-panel', CSS);
  window.addEventListener('lx:ask', e => {
    const want = askIntent(e && e.detail);
    openAsk({ text: want.ask });
  });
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
  addStyles('ask-panel', CSS);
  if (!P) P = build();
  P.show();
  if (text) P.ask(text);
  else P.focus();
  return P;
}

function build() {
  let brandId = null, thread = null, waitT = 0, routeT = 0;

  const sub = h('p');
  const ctxLine = h('p', { class: 'ask-ctx' });
  const sug = h('div', { class: 'ask-sug' });
  const wait = h('p', { class: 'ask-wait', role: 'status', hidden: true });
  const list = h('div', { class: 'ask-list', 'aria-live': 'polite' });
  const input = h('textarea', { class: 'ask-in', rows: '1', maxlength: '600', placeholder: 'Ask about this page', 'aria-label': 'Your question' });
  const sendBtn = button('Ask', { kind: 'primary', icon: 'ai', onClick: () => ask(input.value) });
  const closeBtn = iconButton('close', { label: 'Close (Esc)', onClick: () => close() });
  const body = h('div', { class: 'ask-b' }, ctxLine, sug, list, wait);
  const titleId = 'ask-title';
  const el = h('aside', { class: 'ask-panel', role: 'complementary', 'aria-labelledby': titleId, tabindex: '-1', hidden: true },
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

  /* the thread follows the brand on screen */
  function threadFor(id) {
    if (thread && id === brandId) return thread;
    brandId = id;
    const key = threadKey(id);
    thread = createThread({
      send: askSend, apply: body => askApply(body.id, !!body.cancel),
      load: () => { try { return settingNow(key, []) || []; } catch { return []; } },
      save: items => { try { saveSetting(key, items.slice(-MAX_THREAD)); } catch {} },
    });
    return thread;
  }

  function paintHead() {
    const pg = pageNow();
    sub.textContent = 'about ' + (pg.title || 'this page');
    swap(ctxLine, ic('target'), h('span', null, contextLine(pg)));
    const busy = thread && thread.busy;
    swap(sug, h('span', { class: 'lab' }, 'Try asking'), suggestionsFor(pg.route, pg.brand).map(q => {
      const b = h('button', { type: 'button', class: 'ask-try', 'aria-disabled': busy ? 'true' : null }, q);
      b.addEventListener('click', () => ask(q));
      return b;
    }));
    const t = threadFor(pg.brand ? pg.brand.id : null);
    if (list.dataset.for !== String(brandId)) { list.dataset.for = String(brandId); paintList(t); }
  }

  function paintList(t = thread) {
    const pg = pageNow();
    const may = canApply(session());
    swap(list, (t ? t.items() : []).map(a => answerCard(a, { route: pg.route, may, onAgain: (q, o) => ask(q, o), onDecide: (p, yes, btns) => decide(a, p, yes, btns) })));
  }

  async function ask(q, o = {}) {
    q = String(q || '').trim();
    const pg = pageNow();
    const t = threadFor(pg.brand ? pg.brand.id : null);
    if (!q || t.busy) return;
    input.value = ''; input.style.height = '';
    sendBtn.setAttribute('aria-disabled', 'true');
    const who = pg.brand ? pg.brand.name : 'every brand';
    const runId = newRunId();
    swap(wait, h('span', { class: 'ask-dot', 'aria-hidden': 'true' }), h('span', null, AI_NAME + ' is reading the numbers for ' + who + '. Usually 10 to 40 seconds.'));
    wait.hidden = false;
    /* the question shows at once, the answer under it when it comes */
    list.append(h('article', { class: 'ask-a' }, h('div', { class: 'ask-q' }, h('span', null, q))));
    scrollEnd();
    const poll = async () => {
      const pr = await progressOf(runId);
      if (!t.busy) return;
      const last = pr.steps[pr.steps.length - 1];
      if (last) swap(wait, h('span', { class: 'ask-dot', 'aria-hidden': 'true' }), h('span', null, last + '...'));
      waitT = setTimeout(poll, 2000);
    };
    clearTimeout(waitT); waitT = setTimeout(poll, 1200);
    const pending = t.ask(q, { screen: screenOf(pg), full: !!o.full, runId });
    paintHead();
    await pending;
    clearTimeout(waitT);
    wait.hidden = true;
    sendBtn.removeAttribute('aria-disabled');
    if (t === thread) { paintList(t); paintHead(); scrollEnd(); }
  }

  async function decide(answer, p, yes, btns) {
    if (!thread) return;
    btns.forEach(b => b.setAttribute('aria-disabled', 'true'));
    const r = await thread.decide(answer, p.id, yes);
    if (r.ok && yes) {
      toast(r.words, { tone: 'good' });
      refresh();
    } else if (r.error && p.state !== 'refused') toast(r.error, { tone: 'bad' });
    paintList();
  }

  const scrollEnd = () => requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
  const dock = () => (typeof matchMedia === 'function' ? matchMedia('(min-width: ' + DOCK_MIN + 'px)').matches : true);
  const onRoute = () => { clearTimeout(routeT); paintHead(); routeT = setTimeout(paintHead, 400); };

  function show() {
    if (shown) { paintHead(); return; }
    shown = true;
    el.hidden = false; scrim.hidden = false;
    document.body.classList.add('lx-ask-on');
    window.addEventListener('hashchange', onRoute);
    window.addEventListener('lx:session', onRoute);
    paintHead();
    paintList();
    scrollEnd();
    if (dock()) window.dispatchEvent(new Event('resize'));       // charts redraw at the narrower page
  }
  function close() {
    if (!shown) return;
    shown = false;
    el.hidden = true; scrim.hidden = true;
    document.body.classList.remove('lx-ask-on');
    window.removeEventListener('hashchange', onRoute);
    window.removeEventListener('lx:session', onRoute);
    clearTimeout(routeT);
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
  else if (p.state === 'declined') foot = h('p', { class: 'ask-p-st quiet' }, p.note || 'Not applied. Nothing changed.');
  else if (p.state === 'refused') foot = h('p', { class: 'ask-p-st bad' }, 'Not applied: ' + (p.note || 'the server said no.'));
  else if (!may) foot = h('p', { class: 'ask-p-st quiet' }, 'Only the team can apply this. Nothing has changed.');
  else {
    const btns = [];
    const yes = button(p.group ? 'Apply all' : 'Apply', { kind: 'primary', size: 'sm', onClick: () => onDecide(p, true, btns) });
    const no = button('No thanks', { size: 'sm', onClick: () => onDecide(p, false, btns) });
    btns.push(yes, no);
    tooltip(yes, 'Nothing changes until you press this.');
    foot = h('div', null, p.note ? h('p', { class: 'ask-p-st bad' }, p.note) : null, h('div', { class: 'ask-p-act' }, yes, no));
  }
  return h('div', { class: 'ask-p', role: 'group', 'aria-label': 'Proposed change: ' + p.summary },
    h('span', { class: 'ask-p-k' }, p.group ? 'Proposed changes' : 'Proposed change'), h('b', null, p.summary), list, foot);
}
