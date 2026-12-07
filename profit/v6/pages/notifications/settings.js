/* Notifications > Settings (the new look only; menu.js shows the tab to the team when look.js isV7). Cole, Dec 1:
   "notifications designed by area with a settings page". One question: what should reach you, and where?
   One card per area of work (Production, Tasks, Calendar). In each: How much (Everything, Only these, Nothing), the
   events when it is Only these (Production: assigned to me, mentions, comments, approvals), and where it lands (in
   the app, a Slack DM). Every tap saves at once through write.js 'me.areas' (account-health PUT /api/me/notify-areas,
   notifyareas.js) and says so; a failed save puts the tap back. Reachable from the Notifications tab row and from
   Profile. A client never sees it (the worker refuses a client too). Sample mode answers in this tab. */

import { h, ic } from '../../kit/v7-dom.js';
import { addStyles } from '../../kit.js';
import { card, seg, stateBox, toast7, pageAsk, rise } from '../../kit/v7.js';
import { session } from '../../session.js';
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { write, setWriter } from '../../write.js';
import { isV7 } from '../../look.js';

/* The sample world's catalog and defaults: the same words as the worker's notifyareas.js (the real page reads the
   server's catalog). */
export const SAMPLE_CATALOG = [
  { id: 'production', name: 'Production', events: [
    { id: 'everything', name: 'Everything', note: 'Every move, comment and file on every card you can see.' },
    { id: 'assigned', name: 'Assigned to me', note: 'A card is given to you, or its due date moves.' },
    { id: 'mentions', name: 'Mentions', note: 'Someone writes @ and your name on a card.' },
    { id: 'comments', name: 'Comments', note: 'A new comment on a card you made or are on.' },
    { id: 'approvals', name: 'Approvals', note: 'A card waits on your yes, or yours got a yes or a change asked.' }] },
  { id: 'tasks', name: 'Tasks', events: [
    { id: 'everything', name: 'Everything', note: 'Every task made, moved or finished on your brands.' },
    { id: 'assigned', name: 'Assigned to me', note: 'A task is given to you.' },
    { id: 'due', name: 'Due today or late', note: 'Your tasks due today, and any that run late.' },
    { id: 'mentions', name: 'Mentions', note: 'Someone writes @ and your name on a task.' },
    { id: 'comments', name: 'Comments', note: 'A new comment on a task you are on.' }] },
  { id: 'calendar', name: 'Calendar', events: [
    { id: 'everything', name: 'Everything', note: 'Every launch, send and content date added or moved.' },
    { id: 'mine', name: 'My dates', note: 'Launches, sends and posts you own.' },
    { id: 'reminders', name: 'The day before', note: 'A reminder the day before a launch or send goes out.' },
    { id: 'moved', name: 'Dates that move', note: 'A launch or send you are on changes date.' }] },
];
const SAMPLE_DEFAULTS = {
  production: { get: ['assigned', 'mentions', 'approvals'], in_app: true, slack: true },   // an @mention and changes asked already DM today (notifyareas.js DEFAULTS)
  tasks: { get: ['assigned', 'due', 'mentions'], in_app: true, slack: false },
  calendar: { get: ['mine', 'reminders'], in_app: true, slack: false },
};
const copy = v => JSON.parse(JSON.stringify(v));

/* ---------- the pure model (tests/notify-settings-v7.mjs) ---------- */
/** How much of an area: 'all' (everything), 'some' (the events picked), 'none'. */
export const levelOf = a => (!a || !a.get || !a.get.length ? 'none' : a.get.includes('everything') ? 'all' : 'some');
/** The events of an area without 'everything' (the ones a person picks one by one). */
export const pickable = area => (area.events || []).filter(e => e.id !== 'everything');
/** Set the level: all = ['everything']; none = []; some = the events picked before, or the first two when none were. */
export function setLevel(a, area, level, before = null) {
  const out = { ...a };
  if (level === 'all') out.get = ['everything'];
  else if (level === 'none') out.get = [];
  else { const prev = (before || a.get || []).filter(x => x !== 'everything'); out.get = prev.length ? prev : pickable(area).slice(0, 2).map(e => e.id); }
  return out;
}
/** Turn one event on or off; the last one off leaves the area at Nothing. Order follows the catalog. */
export function toggleEvent(a, area, id) {
  const cur = new Set((a.get || []).filter(x => x !== 'everything'));
  cur.has(id) ? cur.delete(id) : cur.add(id);
  return { ...a, get: pickable(area).map(e => e.id).filter(x => cur.has(x)) };
}
const list = names => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);
/** The card's answer line: what comes, then where, in plain words. */
export function areaLine(a, area) {
  const lv = levelOf(a);
  if (lv === 'none') return 'Nothing from ' + area.name + '.';
  const where = a.in_app && a.slack ? 'in the app and as a Slack DM' : a.in_app ? 'in the app' : a.slack ? 'as a Slack DM only' : null;
  if (!where) return 'Picked, but both places are off, so nothing reaches you.';
  const what = lv === 'all' ? 'Everything' : list(pickable(area).filter(e => a.get.includes(e.id)).map(e => e.name.toLowerCase())).replace(/^./, c => c.toUpperCase());
  return what + ', ' + where + '.';
}

/* ---------- the sample world: kept in this tab ---------- */
const KEY = 'lx6_sample_notify_areas';
let SAMPLE = null;
const sampleState = () => { if (SAMPLE) return SAMPLE; try { SAMPLE = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch {} return (SAMPLE = SAMPLE || copy(SAMPLE_DEFAULTS)); };
/** The sample side of 'me.areas': merges per area like the worker. */
export function sampleAreasWrite(name, body = {}) {
  if (name !== 'me.areas') return { ok: true, sample: true };
  const st = sampleState();
  for (const [k, v] of Object.entries((body && body.areas) || {})) if (st[k] && v && typeof v === 'object') st[k] = { ...st[k], ...copy(v) };
  try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch {}
  return { ok: true, sample: true, areas: copy(st), catalog: SAMPLE_CATALOG };
}
export function _resetSample() { SAMPLE = null; try { sessionStorage.removeItem(KEY); } catch {} }

async function readAreas() {
  if (isSample()) return { data: { ok: true, areas: copy(sampleState()), catalog: SAMPLE_CATALOG }, error: null };
  return load('/api/me/notify-areas', 'ah', { maxAge: 0, fresh: true });
}

/* ---------- one area card ---------- */
function check({ label, note, on, disabled, onClick }) {
  const b = h('button', { type: 'button', class: 'ns7-check', role: 'checkbox', 'aria-checked': String(on), 'aria-disabled': disabled ? 'true' : null },
    h('i', { 'aria-hidden': 'true' }, ic('check')), h('span', null, h('b', null, label), note ? h('small', null, note) : null));
  b.addEventListener('click', () => { if (!disabled) onClick(); });
  return b;
}
function toggle({ label, note, icon, on, onClick }) {
  const b = h('button', { type: 'button', class: 'ns7-tog', role: 'switch', 'aria-checked': String(on) },
    icon ? h('span', { class: 'ns7-tog-i', 'aria-hidden': 'true' }, ic(icon)) : null, h('span', { class: 'ns7-tog-w' }, h('b', null, label), note ? h('small', null, note) : null), h('i', { class: 'ns7-sw', 'aria-hidden': 'true' }));
  b.addEventListener('click', onClick);
  return b;
}

function areaCard(area, st, save) {
  const c = card({ title: area.name, cls: 'ns7-area', id: 'ns7-' + area.id });
  const say = h('p', { class: 'ns7-say', role: 'status' });
  const events = h('div', { class: 'ns7-events', role: 'group', 'aria-label': area.name + ': which events' });
  const where = h('div', { class: 'ns7-where', role: 'group', 'aria-label': area.name + ': where it lands' });
  let lastSome = levelOf(st.areas[area.id]) === 'some' ? st.areas[area.id].get.slice() : null;
  const set = next => save(area.id, next, paint);
  const lvlBox = h('div', { class: 'ns7-lvl' });
  let shown = null;
  function paint() {
    const a = st.areas[area.id], lv = levelOf(a);
    if (lv === 'some') lastSome = a.get.slice();
    say.textContent = areaLine(a, area);
    /* the segment follows a revert or a last event switched off: drawn again (never clicked, which would save) */
    if (shown !== lv) {
      shown = lv;
      lvlBox.replaceChildren(seg({ items: [{ id: 'all', label: 'Everything' }, { id: 'some', label: 'Only these' }, { id: 'none', label: 'Nothing' }], value: lv, label: area.name + ': how much',
        onChange: v => { shown = v; set(setLevel(st.areas[area.id], area, v, lastSome)); } }));
    }
    const all = (area.events || []).find(e => e.id === 'everything');
    events.replaceChildren(...(lv === 'all' && all ? [h('p', { class: 'ns7-all' }, ic('check'), h('span', null, all.note))]
      : lv === 'none' ? [h('p', { class: 'ns7-all off' }, h('span', null, 'Nothing from ' + area.name + ' reaches you. The rows still show on its own page.'))]
      : pickable(area).map(e => check({ label: e.name, note: e.note, on: a.get.includes(e.id), onClick: () => set(toggleEvent(a, area, e.id)) }))));
    where.replaceChildren(h('p', { class: 'ns7-wl' }, 'Where it lands'),
      toggle({ label: 'In the app', note: 'The bell and Notifications', icon: 'bell', on: !!a.in_app, onClick: () => set({ ...a, in_app: !a.in_app }) }),
      toggle({ label: 'Slack DM', note: 'A direct message from the app', icon: 'send', on: !!a.slack, onClick: () => set({ ...a, slack: !a.slack }) }));
    where.classList.toggle('off', lv === 'none');
  }
  c.append(say, lvlBox, events, where);
  paint();
  return c;
}

/** renderSettings7(el, ctx, d): d = { data: { areas, catalog } } | { error }. */
export function renderSettings7(el, ctx, d) {
  css();
  const page = h('div', { class: 'l7 ns7' }, pageAsk({ q: 'What should reach you, and where?' }));
  const s = session();
  if (s.role === 'client' || s.asClient) { page.append(stateBox({ kind: 'noaccess', title: 'These settings are for the team', text: 'Your own alert choices are on your Profile.' })); el.replaceChildren(page); return; }
  if (!d || d.error || !d.data || !d.data.areas) {
    page.append(stateBox({ kind: 'error', title: 'Your settings did not load', text: ((d && d.error && d.error.message) ? d.error.message + '. ' : '') + 'Nothing was changed. Everything still shows in the bell.', action: 'Try again', onAction: () => ctx.reload && ctx.reload() }));
    el.replaceChildren(page); return;
  }
  const catalog = Array.isArray(d.data.catalog) && d.data.catalog.length ? d.data.catalog : SAMPLE_CATALOG;
  const st = { areas: copy(d.data.areas) };
  const save = async (id, next, paint) => {
    const before = st.areas[id];
    st.areas[id] = next; paint();
    try {
      const j = await write('me.areas', { areas: { [id]: next } });
      if (j && j.areas && j.areas[id]) { st.areas[id] = j.areas[id]; paint(); }
      toast7({ text: 'Saved. ' + areaLine(st.areas[id], catalog.find(a => a.id === id)) });
    } catch (e) {
      st.areas[id] = before; paint();
      toast7({ text: 'Not saved: ' + ((e && e.message) || 'try again') });
    }
  };
  const grid = h('div', { class: 'ns7-grid' }, catalog.filter(a => st.areas[a.id]).map((a, i) => rise(areaCard(a, st, save), Math.min(i, 3) * 40)));
  page.append(grid, h('p', { class: 'ns7-foot' }, 'Saved to your account, so every computer and phone you sign in on follows it. Urgent alerts (spend, tracking, a blocked account) are set on your Profile.'));
  el.replaceChildren(page);
}

export default {
  title: 'Notification settings',
  controls: [],
  async load() { return readAreas(); },
  render(el, ctx, d) {
    ctx.setHead && ctx.setHead({ title: 'Notifications' });
    if (isSample()) setWriter(sampleAreasWrite);
    if (!isV7()) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'empty', title: 'In the new look', text: 'Notification settings are part of the new look.' }))); return; }
    const reload = () => readAreas().then(x => renderSettings7(el, { ...ctx, reload }, x));
    renderSettings7(el, { ...ctx, reload }, d);
  },
  cleanup() { if (isSample()) setWriter(null); },
};

function css() {
  addStyles('notify-settings7', `
.l7.ns7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.ns7-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--gap); align-items: start; }
.ns7-area { display: flex; flex-direction: column; gap: 14px; }
.ns7-say { margin: 0; font-size: var(--t2); line-height: 1.45; color: var(--ink-2); min-height: 2.9em; text-wrap: pretty; }
.ns7-lvl .l7-segc { width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.ns7-lvl .l7-segc button { min-height: 44px; }
.ns7-events { display: flex; flex-direction: column; gap: 2px; }
.ns7-check { all: unset; box-sizing: border-box; display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 12px; align-items: start; min-height: 44px; padding: 10px 8px; border-radius: var(--r3); cursor: pointer; }
.ns7-check > i { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 6px; border: 1.5px solid var(--muted); background: var(--surface); color: var(--surface); transition: background var(--d-fast) var(--ease-out), border-color var(--d-fast) var(--ease-out); }
.ns7-check > i .ic { width: 14px; height: 14px; stroke-width: 2.6; }
.ns7-check[aria-checked="true"] > i { background: var(--ink); border-color: var(--ink); }
.ns7-check b, .ns7-tog b { display: block; font-size: var(--t2); font-weight: 600; color: var(--ink); }
.ns7-check small, .ns7-tog small { display: block; margin-top: 2px; font-size: var(--t1); line-height: 1.4; color: var(--muted); }
.ns7-check:focus-visible, .ns7-tog:focus-visible { box-shadow: var(--focus); }
.ns7-all { margin: 0; display: flex; gap: 10px; align-items: flex-start; padding: 10px 8px; font-size: var(--t2); line-height: 1.45; color: var(--ink-2); }
.ns7-all .ic { width: 16px; height: 16px; flex: none; margin-top: 2px; color: var(--ember); }
.ns7-all.off { color: var(--muted); }
.ns7-where { display: flex; flex-direction: column; gap: 2px; padding-top: 12px; border-top: 1px solid var(--line); }
.ns7-where.off { opacity: .55; }
.ns7-wl { margin: 0 0 4px; font-size: var(--t1); font-weight: 600; color: var(--muted); }
.ns7-tog { all: unset; box-sizing: border-box; display: grid; grid-template-columns: 28px minmax(0, 1fr) 40px; gap: 12px; align-items: center; min-height: 44px; padding: 8px; border-radius: var(--r3); cursor: pointer; }
.ns7-tog-i { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; background: color-mix(in oklab, var(--ink) 7%, var(--surface)); color: var(--ink-2); }
.ns7-tog-i .ic { width: 16px; height: 16px; }
.ns7-sw { position: relative; width: 40px; height: 24px; border-radius: 12px; background: color-mix(in oklab, var(--ink) 18%, var(--surface)); transition: background var(--d-fast) var(--ease-out); }
.ns7-sw::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: var(--surface); box-shadow: 0 1px 2px rgb(0 0 0 / .2); transition: transform var(--d-fast) var(--ease-out); }
.ns7-tog[aria-checked="true"] .ns7-sw { background: var(--ink); }
.ns7-tog[aria-checked="true"] .ns7-sw::after { transform: translateX(16px); }
.ns7-foot { margin: 0 12px; font-size: var(--t1); color: var(--muted); max-width: 80ch; }
@media (hover: hover) and (pointer: fine) { .ns7-check:not([aria-disabled="true"]):hover, .ns7-tog:hover { background: var(--row-hover); } }
.ns7-check:active, .ns7-tog:active { transform: scale(.99); }
@media (prefers-reduced-motion: reduce) { .ns7-sw, .ns7-sw::after, .ns7-check > i { transition: none; } .ns7-check:active, .ns7-tog:active { transform: none; } }
@media (max-width: 1100px) { .ns7-grid { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) { .ns7-foot { margin: 0 4px; } }
`);
}
