/* Notifications: the bell's three lists on one page, the same rows as the bell (bell.js loadBell) and the same count
   in the head. v5 profit/v5/pages/notifications (needs-you.js:82-101, watching.js, done-today.js), trimmed to the
   three lists. A notice row is answered in place: notices.done { id, done: true } or { id, answer } (v5
   automations/_auto.js noticeActions), then the count again everywhere (bell.js bellWrite).
   ?row=<notice id> scrolls to that row (a held client message from Approvals links here). */

import { h, button, card, count, sheet, toast } from '../../kit.js';
import { BUILT } from '../../router.js';
import { loadBell, bellArgs, setCount, bellWrite, rowNode } from '../../bell.js';
import { countOf, noticeAnswers, noticeFoot } from '../../bell-model.js';
import { countWords } from '../my-day/model.js';
import { css } from '../my-day/style.js';
import { isV7 } from '../../look.js';

let OFF = null;
const rowWanted = () => { try { return new URLSearchParams(String(location.hash).split('?')[1] || '').get('row') || ''; } catch { return ''; } };
const plain = t => [].concat(t || '').map(p => (p && typeof p === 'object' ? p.b : p)).join('');

const TEAM = [
  { id: 'needs', title: 'Needs you', groups: [{ id: 'alert', title: 'Urgent', note: 'Each one clears itself when it is fixed', test: r => r.urgent }, { id: 'mine', title: 'Your list', test: r => !r.urgent && !r.agency }, { id: 'agency', title: 'Waiting across the agency', note: 'Every brand, today', test: r => r.agency }] },
  { id: 'watching', title: 'Watching', note: 'Moving without you, until it is done' },
  { id: 'done', title: 'Done today' },
];
const CLIENT = [
  { id: 'needs', title: 'Waiting on your answer' },
  { id: 'watching', title: 'With the team', note: 'Nothing for you to do' },
  { id: 'done', title: 'Closed in the last day' },
];
const NONE = { needs: 'Nothing needs you.', watching: 'Nothing to watch.', done: 'Nothing ticked off yet today.' };

/* the answer buttons on a notice row; Answer opens the sheet with the full message too */
function answers(r, brands) {
  const list = noticeAnswers(r.notice, brands, BUILT);
  if (!list.length) return null;
  return list.map(a => (a.href
    ? button(a.label, { size: 'sm', kind: a.primary ? 'primary' : 'secondary', href: a.href })
    : (() => { const b = button(a.label, { size: 'sm', kind: a.primary ? 'primary' : 'secondary', onClick: () => answer(b, a) }); return b; })()));
}
async function answer(btn, a) {
  btn.setAttribute('aria-disabled', 'true'); btn.classList.add('busy');
  try { await bellWrite('notices.done', a.body); toast(a.said, { tone: 'good' }); }
  catch (e) { btn.removeAttribute('aria-disabled'); btn.classList.remove('busy'); toast('Not saved: ' + ((e && e.message) || 'try again'), { tone: 'bad' }); }
}
function openRow(r, brands) {
  const acts = answers(r, brands);
  const s = sheet({ title: r.notice ? (r.urgent ? 'Alert' : 'Notification') : 'Notification', body: h('div', { class: 'nf-sheet' },
    h('p', { class: 'say' }, plain(r.text)),
    r.detail ? h('p', { class: 'more' }, r.detail) : null,
    h('p', { class: 'nf-foot' }, [r.brand, r.by, r.when].filter(Boolean).join(', ')),
    acts ? h('div', { class: 'bl-go', style: { justifyContent: 'flex-start' } }, acts) : (r.btn && r.btn.href ? button(r.btn.label || 'Open', { kind: 'primary', href: r.btn.href, onClick: () => s.close() }) : null),
    h('p', { class: 'nf-foot' }, r.notice ? noticeFoot(r.notice) : 'Nothing changes from this panel. The button opens the page where this is handled.')) });
  if (acts) addEventListener('lx:bell', () => s.close(), { once: true });
}
function rowFor(r, lead, brands) {
  const acts = r.notice ? answers(r, brands) : null;
  const more = r.notice && r.detail ? button('Details', { size: 'sm', kind: 'ghost', onClick: () => openRow(r, brands) }) : null;
  return rowNode(r, { lead, actions: acts ? [...acts, more].filter(Boolean) : null, id: r.notice ? r.notice.id : null });
}

function draw(el, ctx, bell) {
  if (isV7()) { ctx.setHead({ title: 'Notifications' }); const at = location.hash.split('?')[0]; import('./notify7.js').then(V => { if (location.hash.split('?')[0] !== at || !el.isConnected) return; V.renderNotify7(el, ctx, bell, { openRow, rowWanted }); }); return; }
  css();
  const s = bellArgs();
  const client = s.role === 'client';
  const n = countOf(bell);
  ctx.setHead({ title: 'Notifications', sub: n + ' ' + countWords(n) });
  const failed = !client && bell.failed && bell.failed.length ? 'Could not read: ' + bell.failed.join(', ') : null;
  let lead = true;
  const lists = (client ? CLIENT : TEAM).map(L => {
    const rows = bell[L.id] || [];
    const body = !rows.length ? [h('p', { class: 'md-none' }, L.id === 'needs' && bell.error ? bell.error : NONE[L.id])]
      : L.groups ? L.groups.map(g => { const mine = rows.filter(g.test); if (!mine.length) return null;
        return h('div', null, h('h4', { class: 'card-n', style: { margin: 'var(--sp-3) 0 0' } }, g.title + (g.note ? ', ' + g.note.toLowerCase() : '')), h('div', { class: 'bl-list' }, mine.map(r => { const x = rowFor(r, lead && L.id === 'needs', s.brands); lead = false; return x; }))); })
      : [h('div', { class: 'bl-list' }, rows.map(r => rowFor(r, false, s.brands)))];
    return card({ title: L.title, note: L.id === 'needs' && failed ? failed : L.note, action: count(rows.length, 'quiet') }, body);
  });
  el.replaceChildren(h('div', { class: 'md' },
    h('div', { class: 'md-top' }, h('div', { class: 'md-count', role: 'status' }, h('b', { class: 'num' }, String(n)), h('span', null, countWords(n))),
      bell.error && (bell.needs || []).length ? h('p', { class: 'md-none' }, bell.error) : null),
    h('div', { class: 'nf-groups' }, lists)));
  const want = rowWanted();
  if (want) {
    const node = el.querySelector('[data-row="' + CSS.escape(want) + '"]');
    if (node) { node.classList.add('flash'); requestAnimationFrame(() => node.scrollIntoView({ block: 'center' })); }
  }
}

export default {
  title: 'Notifications',
  controls: [],
  async load() { const b = await loadBell(bellArgs()); setCount(b); return b; },
  render(el, ctx, bell) {
    draw(el, ctx, bell);
    if (OFF) OFF();
    const on = e => { if (el.isConnected && e.detail) draw(el, ctx, e.detail); };
    window.addEventListener('lx:bell', on);
    OFF = () => { window.removeEventListener('lx:bell', on); OFF = null; };
  },
  cleanup() { if (OFF) OFF(); },
};
