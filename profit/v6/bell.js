/* The bell: the reads behind it, the ONE count, and the panel.
     loadBell(args)       -> { needs, watching, done, failed, error? } from the reads (pages/my-day/reads.js) and the
                             pure rows (bell-model.js, a port of v5 bell.js). bellArgs() is the one set of arguments
                             every caller uses, so the badge, the panel, My day and Notifications always agree.
     (team) Production alerts are notices with button kind 'card' (Open card); the sample world adds prodAlertRows
     loadWaiting(o)       what waits on the team across every brand; team only, kept 5 minutes; never throws
     forgetWaiting()      read it again next time (after a write)
     refreshCount()       read the bell and put its count in the session (counts.bell = counts.myDay = needs.length);
                          the shell redraws the badge (app.js onSession). Fires lx:bell with the rows. Runs once when
                          this file is first imported in a browser, and after every write made through bellWrite
     setCount(bell)       the same from rows a page already holds (no second read, no lx:bell)
     bellWrite(name, b)   a write through write.js, then forgetWaiting() and refreshCount(); in the sample world the
                          write is also applied to this tab's answers (pages/my-day/sample.js), so the count moves
     openBell(anchor)     the panel: a side panel on a desktop, a bottom sheet on a phone (kit drawer); Needs you,
                          Watching, Done today; "Open full page" goes to Notifications
     rowNode(r, o)        one row as the bell, My day and Notifications draw it */

import { session, setSession, can } from './session.js';
import { isSample } from './data.js';
import { write } from './write.js';
import { BUILT } from './router.js';
import { bellFrom, countOf, waitingFrom, quickOf, clearable, snoozeKey } from './bell-model.js';
import * as R from './pages/my-day/reads.js';
import { sampleApply } from './pages/my-day/sample.js';
import { modeFor } from './modes.js';
import { h, avatar, ic, button, drawer, tabs, empty, skeleton, tooltip, toast } from './kit.js';
import { css } from './pages/my-day/style.js';

const WAIT_TTL = 5 * 60e3;
let WAIT = null;              // { at, p }
let LAST = null;              // the last rows read (any caller)
const hasWin = typeof window !== 'undefined';
const fire = (name, detail) => { if (hasWin) { try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch {} } };

/** Read the agency list again on the next call. */
export function forgetWaiting() { WAIT = null; }

/** -> { at, items, failed }. Team only: a client (or See as client) gets an empty list. Never throws. */
export async function loadWaiting({ brands = [], role = 'team', asClient = false } = {}) {
  const none = { at: Date.now(), items: [], failed: [] };
  if (role === 'client' || asClient) return none;
  if (WAIT && Date.now() - WAIT.at < WAIT_TTL) return WAIT.p;
  const p = R.waitingAnswers().then(a => waitingFrom(a, brands, { built: BUILT, modeOf: id => modeFor({ id }) })).catch(() => none);
  WAIT = { at: Date.now(), p };
  return p;
}

/** The arguments every caller passes, from the session. A client's notices are kept to its first brand (v5 app.js:192). */
export function bellArgs(s = session()) {
  return { me: s.me || {}, role: s.role, asClient: !!s.asClient, brand: s.role === 'client' ? (s.brands || [])[0] || null : null, brands: s.brands || [] };
}

/** loadBell({ me, role, asClient, brand, brands }) -> { needs, watching, done, failed, error? }. Never throws. */
export async function loadBell(o = bellArgs()) {
  const { me = {}, role = 'team', asClient = false, brand = null, brands = [] } = o || {};
  const opts = { role, asClient, brand, brands, built: BUILT };
  if (asClient) return bellFrom({}, opts);
  try {
    const client = role === 'client';
    /* this person's Hide for today (prefs nudge); a failed read hides nothing */
    const pp = R.myPrefs().then(r => (r && r.data && r.data.prefs && r.data.prefs.nudge) || null).catch(() => null);
    const n = await R.notices(me.email, { client });
    if (client) {
      const list = brands.length ? brands : brand ? [brand] : [];
      const requests = {};
      for (const b of list) requests[b.id] = (await R.requestsFor(b.id)).data;
      return bellFrom({ notices: n.data, requests, nudge: await pp }, opts);
    }
    /* Production team alerts: for real they are notices (button kind 'card'); the sample world builds its own rows */
    const prod = isSample() ? import('./pages/creative/reads.js').then(m => m.alertsFor()).catch(() => null) : null;
    const [mw, waiting, prodAlerts] = await Promise.all([R.myWork(me.email), loadWaiting({ brands, role }), prod]);
    return bellFrom({ mywork: mw.data, myworkError: mw.data ? '' : R.msg(mw.error) || 'no answer', notices: n.data, waiting, prodAlerts, nudge: await pp }, opts);
  } catch (e) {
    return { needs: [], watching: [], done: [], failed: [], error: 'Notifications could not be read just now.' };
  }
}

/** The last rows any caller read, or null. */
export const lastBell = () => LAST;
/** Put this bell's count in the session (the badge, the panel head, My day and Notifications read it). */
export function setCount(bell) {
  LAST = bell;
  const n = countOf(bell), s = session(), c = s.counts || {};
  if (c.bell !== n || c.myDay !== n) setSession({ counts: { ...c, bell: n, myDay: n } });
  return n;
}
/** Read the bell and set the count. Fires lx:bell with the rows (open panels and pages redraw from it). */
export async function refreshCount() {
  const b = await loadBell(bellArgs());
  setCount(b);
  fire('lx:bell', b);
  return b;
}

/** One write from the bell's pages (actions.done, actions.add, actions.edit, mywork.done, mywork.plan, mywork.wrap,
    notices.done; any write.js name is sent), then the count again. */
export async function bellWrite(name, body = {}) {
  let j = await write(name, body);
  if (isSample()) {
    const s = sampleApply(name, body, ((session().me) || {}).email);
    if (!j || j.sample) j = s;
  }
  forgetWaiting();
  await refreshCount();
  return j;
}

/** Several quick answers at once (the bell's Clear all): each write in turn, then ONE read of the count.
    -> { done: [i...], failed: [{ i, error }] } by index into the list. Never throws. */
export async function bellWriteMany(list = []) {
  const out = { done: [], failed: [] };
  const email = ((session().me) || {}).email;
  for (let i = 0; i < list.length; i++) {
    const { name, body } = list[i];
    try {
      if (list[i].local === 'alertseen') {
        /* production alerts only come as their own rows in the sample world (for real they are card notices) */
        if (isSample()) (await import('./pages/creative/sample.js')).markAlertSeen(body.card_id);
        out.done.push(i); continue;
      }
      const j = await write(name, body);
      if (isSample()) { if (name === 'me.prefs') (await import('./pages/profile/sample.js')).sampleApply(name, body); else sampleApply(name, body, email); }
      if (j && j.ok === false) throw new Error(j.error || 'not saved');
      out.done.push(i);
    } catch (e) { out.failed.push({ i, error: (e && e.message) || 'not saved' }); }
  }
  forgetWaiting();
  await refreshCount().catch(() => {});
  return out;
}

/* the first import in a browser reads the count once (the shell's first bell draw imports this file); a Suggestions
   mode change rewords the ad suggestion rows (the count stays) */
if (typeof document !== 'undefined') {
  setTimeout(() => { refreshCount().catch(() => {}); }, 0);
  window.addEventListener('lx:mode', () => { forgetWaiting(); refreshCount().catch(() => {}); });
}

/* ---------- drawing (browser only) ---------- */
export const EMPTY = {
  needs: ['Nothing needs you', 'When something is waiting on a yes, a no or a look from you, it shows here.'],
  watching: ['Nothing to watch', 'Things you handed to someone else show here until they are done.'],
  done: ['Nothing ticked off yet today', 'What you finish today is listed here.'],
};
export const TABS = [{ id: 'needs', label: 'Needs you' }, { id: 'watching', label: 'Watching' }, { id: 'done', label: 'Done today' }];
const plain = t => [].concat(t || '').map(p => (p && typeof p === 'object' ? p.b : p)).join('');

/** One row: mark or face, the words, brand · from · when, and the row's button (or the given actions). */
export function rowNode(r, { lead = false, actions = null, onGo = null, id = null } = {}) {
  css();
  const b = r.btn;
  const meta = [r.brand && h('b', null, r.brand), r.by, r.when && h('span', { class: r.when === 'late' || /late$/.test(r.when) ? 'late' : '' }, r.when)].filter(Boolean).flatMap((x, i) => (i ? [h('i', { 'aria-hidden': 'true' }), x] : [x]));
  const go = actions || (b && b.href ? button(b.label || 'Open', { kind: lead && b.primary ? 'primary' : 'secondary', size: 'sm', href: b.href, onClick: () => onGo && onGo() }) : null);
  if (go && b && /^https?:/.test(b.href || '') && go.tagName === 'A') { go.target = '_blank'; go.rel = 'noopener'; }
  return h('div', { class: 'bl-row' + (r.urgent ? ' urgent' : ''), dataset: { row: id || (r.notice && r.notice.id) || '' } },
    r.who ? avatar(r.who, { size: 32 }) : h('span', { class: 'bl-mark' + (r.urgent ? ' bad' : ''), 'aria-hidden': 'true' }, ic(r.urgent ? 'alert' : r.agency ? 'grid' : r.notice ? 'bolt' : 'check')),
    h('div', { class: 'bl-t' }, h('p', null, plain(r.text)), meta.length ? h('span', { class: 'bl-m' }, meta) : null),
    go ? h('div', { class: 'bl-go' }, go) : null);
}

let OPEN = null;
/* the bell's own key for a row (bell-model.js snoozeKey: one per row, the same key its Hide for today uses) */
const keyOf = r => snoozeKey(r);
/* rows ticked off here: out of the list (and the count) at once, until the read after the write lands */
const GONE = new Set();
const reduced = () => hasWin && typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/* the row folds away: fades and slides right, then its height closes (my-day/style.js .bl-leave) */
function leave(node) {
  return new Promise(res => {
    if (!node || !node.isConnected || reduced()) return res();
    node.style.height = node.offsetHeight + 'px';
    node.classList.add('bl-leave');
    requestAnimationFrame(() => requestAnimationFrame(() => { node.style.height = '0px'; }));
    setTimeout(res, 260);
  });
}

/** The panel. A side panel on a desktop (the page stays live), a bottom sheet at phone width. Every row that can be
    ticked off has its own Done (or Hide for today on an alert) beside Open, and Needs you has Clear all. */
export async function openBell(anchor) {
  if (OPEN) { OPEN.close(); return; }
  css();
  let tab = 'needs', data = LAST, armed = null;
  const canTick = can(session());
  const head = h('p', { class: 'bl-head', role: 'status' });
  const clearSlot = h('div', { class: 'bl-clear' });
  const top = h('div', { class: 'bl-top' }, head, clearSlot);
  const tabRow = h('div', { class: 'bl-tabs' });
  const list = h('div', { class: 'bl-list', id: 'bell-list' });
  const close = () => api && api.close();
  const needsNow = () => ((data && data.needs) || []).filter(r => !GONE.has(keyOf(r)));
  /* tick rows off: they leave the list with a short fold, the badge drops at once, then the writes run */
  const tickOff = async (items, nodes) => {
    const keys = items.map(x => keyOf(x.row));
    keys.forEach(k => GONE.add(k));
    if (data) setCount({ ...data, needs: needsNow() });
    head.replaceChildren(...countWords(needsNow().length));
    await Promise.all(nodes.map(leave));
    paint();
    const res = await bellWriteMany(items.map(x => x.q));
    keys.forEach(k => GONE.delete(k));
    if (res.failed.length) toast('Not saved: ' + res.failed[0].error + '. ' + (res.failed.length === 1 ? 'That row is back.' : res.failed.length + ' rows are back.'), { tone: 'bad' });
    else toast(items.length === 1 ? items[0].q.said : items.length + ' cleared.', { tone: 'good' });
    if (OPEN === api) paint();
  };
  const quick = (r, q) => {
    const b = button(q.label, { size: 'sm', kind: 'secondary', icon: q.icon, cls: 'bl-q' + (q.icon === 'check' ? ' ok' : ''), onClick: e => {
      const row = e.currentTarget.closest('.bl-row');
      e.currentTarget.disabled = true;
      tickOff([{ row: r, q }], [row]);
    } });
    b.setAttribute('aria-label', q.label + ': ' + plain(r.text));
    tooltip(b, q.tip);
    return b;
  };
  const countWords = n => (n == null ? ['Reading your list'] : [h('b', { class: 'num' }, String(n)), n === 1 ? ' needs you' : ' need you']);
  const drawClear = () => {
    const can2 = tab === 'needs' && data ? clearable(needsNow(), { canTick }) : [];
    if (can2.length < 2) { armed = null; return clearSlot.replaceChildren(); }
    const n = can2.length;
    const b = button(armed ? 'Clear ' + n + '? Yes' : 'Clear all', { size: 'sm', kind: armed ? 'primary' : 'ghost', icon: armed ? 'check' : null, cls: 'bl-clear-b', onClick: () => {
      if (!armed) { armed = setTimeout(() => { armed = null; drawClear(); }, 4000); drawClear(); return; }
      clearTimeout(armed); armed = null;
      const nodes = can2.map(x => list.querySelector('[data-row="' + cssEsc(keyOf(x.row)) + '"]')).filter(Boolean);
      tickOff(can2, nodes);
    } });
    tooltip(b, 'Takes all ' + n + ' rows off Needs you: notices and tasks marked done or read, the rest hidden for you until tomorrow.');
    clearSlot.replaceChildren(b);
  };
  const paint = () => {
    const needs = needsNow();
    head.replaceChildren(...countWords(data ? needs.length : null));
    tabRow.replaceChildren(tabs(TABS.map(t => ({ ...t, count: data ? (t.id === 'needs' ? needs : data[t.id] || []).length : null })), tab, id => { tab = id; armed && clearTimeout(armed); armed = null; paint(); }, { label: 'Notifications', controls: 'bell-list' }));
    drawClear();
    if (!data) { list.replaceChildren(skeleton('line', 4)); return; }
    const rows = tab === 'needs' ? needs : data[tab] || [];
    const nodes = rows.map((r, i) => {
      const q = tab === 'needs' ? quickOf(r, { canTick }) : null;
      const b = r.btn;
      const open = b && b.href ? button(b.label || 'Open', { kind: i === 0 && b.primary ? 'primary' : 'secondary', size: 'sm', href: b.href, onClick: () => close() }) : null;
      if (open && /^https?:/.test(b.href || '') && open.tagName === 'A') { open.target = '_blank'; open.rel = 'noopener'; }
      return rowNode(r, { lead: tab === 'needs' && i === 0, onGo: close, id: keyOf(r) || null, actions: q ? [open, quick(r, q)].filter(Boolean) : null });
    });
    const notes = [data.error, tab === 'needs' && data.failed && data.failed.length ? 'Could not read: ' + data.failed.join(', ') : null].filter(Boolean);
    list.replaceChildren(...(nodes.length ? nodes : [empty({ title: EMPTY[tab][0], text: data.error || EMPTY[tab][1], icon: 'bell' })]),
      ...notes.filter(x => nodes.length || x !== data.error).map(t => h('p', { class: 'bl-note' }, t)));
  };
  const full = button('Open full page', { kind: 'secondary', iconRight: 'arrow', href: '#/agency/all/notifications/index', onClick: close });
  const onBell = e => { data = e.detail; paint(); };
  const api = drawer({ title: 'Notifications', width: 440, body: h('div', { class: 'bl-panel' }, top, tabRow, list), footer: h('div', { class: 'bl-foot' }, full),
    onClose: () => { OPEN = null; if (armed) clearTimeout(armed); if (hasWin) window.removeEventListener('lx:bell', onBell); if (anchor) anchor.setAttribute('aria-expanded', 'false'); } });
  OPEN = api;
  if (anchor) anchor.setAttribute('aria-expanded', 'true');
  if (hasWin) window.addEventListener('lx:bell', onBell);
  paint();
  data = await loadBell(bellArgs());
  setCount(data);
  if (OPEN === api) paint();
}
const cssEsc = v => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(v) : String(v).replace(/["\\]/g, '\\$&'));
