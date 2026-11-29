/* Ads page: parts every platform tab shares (KPI strip, health line, page address, the empty platform state). */
import { h, svgNode, tooltip, ic, spark } from '../../kit.js';
import { block, notConnected } from '../../kit.js';
import { fmtValue, relativeTime, NONE } from '../../fmt.js';
import { sourceLogo } from '../../icons.js';
import { pageQuery, parsePageQuery } from './model.js';

export const logo = (id, size = 13) => (id ? svgNode(sourceLogo(id, size)) : null);
export const fmtv = (v, k, cur) => (v == null ? NONE : fmtValue(v, k, { cur }));

/* ---------- the page's own keys in the address (after '?', beside the kit's) ---------- */
const hasWin = typeof window !== 'undefined';
export const pageNow = () => parsePageQuery(hasWin ? String(location.hash).split('?')[1] || '' : '');
export function setPage(patch) {
  if (!hasWin) return;
  const [path, q] = String(location.hash || '#/').split('?');
  const next = pageQuery(patch, q || '');
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (next ? '?' + next : '')); } catch {}
}

/* ---------- KPI strip ---------- */
/** One cell. m: { label, value, format, src, delta (compare object), spark: [values], goal, goalLabel, lowerIsBetter, sub, big, def } */
export function kpiCell(m, cur) {
  const v = m.value;
  const show = x => (m.format === 'freq' ? (+x).toFixed(2) : fmtValue(x, m.format || 'count', { cur }));
  const value = h('div', { class: 'kv num' + (v == null ? ' none' : '') }, v == null ? (m.none || 'No data') : show(v));
  const sub = h('div', { class: 'ks' });
  if (m.delta && m.delta.deltaPct != null && isFinite(m.delta.deltaPct)) {
    const d = m.delta.deltaPct, up = d >= 0, tone = m.delta.better == null || Math.abs(d) < 0.005 ? 'flat' : m.delta.better ? 'up' : 'down';
    sub.append(h('span', { class: 'dchip ' + tone, 'aria-label': (up ? 'Up ' : 'Down ') + fmtValue(Math.abs(d), 'pct') + ' vs compare' }, ic(up ? 'arrow-up' : 'arrow-down'), fmtValue(Math.abs(d), 'pct')));
  }
  if (m.sub) sub.append(h('span', null, m.sub));
  let mark = null;
  if (m.goal != null && v != null) {
    const max = Math.max(v, m.goal) * 1.25 || 1;
    const fill = Math.min(100, (v / max) * 100), tick = (m.goal / max) * 100;
    mark = h('div', null, h('div', { class: 'mb', role: 'img', 'aria-label': `${m.label} ${fmtValue(v, m.format, { cur })} against goal ${fmtValue(m.goal, m.format, { cur })}` },
      h('i', { class: 'tr' }), h('i', { class: 'fl', style: { width: fill + '%' } }), h('i', { class: 'tk', style: { left: tick + '%' } })),
      h('div', { class: 'gl' }, m.goalText || (m.goalLabel || 'Goal') + ' ' + fmtValue(m.goal, m.format, { cur })));
  } else if (m.spark && m.spark.filter(x => x != null).length > 1) mark = spark(m.spark, { width: 160, height: 26 });
  const label = h('div', { class: 'kl' }, logo(m.src, 12), h('span', null, m.label));
  if (m.def) tooltip(label, m.def);
  return h('div', { class: 'kpi' + (m.big ? ' big' : '') }, label, value, sub, mark);
}
export function kpiStrip(cells, cur, note) {
  const el = h('div', { class: 'kpis', role: 'group', 'aria-label': 'Key numbers', style: { '--kc': String(cells.length) } }, cells.map(c => kpiCell(c, cur)));
  if (note) el.append(h('div', { class: 'kpi-note' }, note));
  return el;
}

/* ---------- health line ---------- */
/** items: [{ label, value, tone: 'ok'|'bad'|'unread', icon }] */
export function healthLine(items, right) {
  const order = items.slice().sort((a, b) => (a.tone === 'bad' ? -1 : 0) - (b.tone === 'bad' ? -1 : 0));
  const unread = order.filter(i => i.tone === 'unread').length;
  return h('div', { class: 'ads-health', role: 'status', 'aria-label': 'Account health' }, order.map(i => h('span', { class: 'hi ' + (i.tone || '') },
    i.icon ? ic(i.icon) : null, h('span', null, i.label), i.value != null ? h('b', null, i.value) : null)),
    unread ? h('span', { class: 'hi unread ph', 'aria-hidden': 'true' }, h('span', null, unread + ' checks'), h('b', null, 'not read yet')) : null, h('span', { class: 'sp' }), right || null);
}
/** A read's failure note made safe for one line: never raw server text (JSON, HTML), never longer than a phrase. */
export const shortNote = n => { const t = String(n || '').trim(); if (!t || /^[{[<]/.test(t) || t.length > 90) return 'the read failed'; return t; };
export const syncedItem = (name, asOf) => ({ label: name + ' read', value: asOf ? relativeTime(asOf) : 'not yet', tone: asOf ? 'ok' : 'unread', icon: asOf ? 'check' : 'clock' });

/* ---------- a platform with no connection ---------- */
export function platformEmpty({ name, id, brandName, holds = [], why }) {
  return block({ title: name + ' is not connected for ' + (brandName || 'this brand'), source: why || 'Connect it in Brand settings, Connections', share: false },
    h('div', { class: 'nc-list' }, holds.map(t => notConnected(t))));
}
