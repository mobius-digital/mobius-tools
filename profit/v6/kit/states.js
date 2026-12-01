/* Empty, loading, error, stale and the AI note (spec 5.9, 5.10).
   One pattern everywhere: skeletons the real size, no "Reading..." sentences, errors say what failed and
   offer a retry. The AI note is a side note with an ember top edge, never a button that changes anything. */

import { swap, h, ic, button, iconButton, svgNode, tooltip } from '../kit.js';
import { relativeTime } from '../fmt.js';
import { AI_NAME } from '../config.js';

/** empty({ title, text, action, icon }): what is missing in plain words, one line on what to do, one action at most. */
export function empty({ title = 'Nothing here yet', text, action, icon = 'empty' } = {}) {
  text = text && screenText(text);
  return h('div', { class: 'empty', role: 'status' }, h('span', { class: 'empty-i' }, ic(icon)), h('h3', null, title), text && h('p', null, text), action || null);
}

/** skeleton('line' | 'card' | 'row' | 'chart' | 'tile', n): shapes of the real size so nothing jumps. */
export function skeleton(kind = 'line', n = 1) {
  const one = () => {
    switch (kind) {
      case 'tile': return h('div', { class: 'sk-tile' }, h('i', { class: 'sk w40' }), h('i', { class: 'sk h20 w60' }), h('i', { class: 'sk h28' }), h('i', { class: 'sk w50' }));
      case 'card': return h('div', { class: 'sk-card' }, h('i', { class: 'sk w30' }), h('i', { class: 'sk h20 w70' }), h('i', { class: 'sk' }), h('i', { class: 'sk w80' }));
      case 'row': return h('div', { class: 'sk-row' }, h('i', { class: 'sk w30' }), h('i', { class: 'sk w10' }), h('i', { class: 'sk w10' }), h('i', { class: 'sk w10' }));
      case 'chart': return h('div', { class: 'sk-chart' }, ...Array.from({ length: 14 }, (_, i) => h('i', { class: 'sk', style: { height: (30 + ((i * 37) % 60)) + '%' } })));
      default: return h('i', { class: 'sk' });
    }
  };
  const box = h('div', { class: 'skel ' + kind, 'aria-busy': 'true', 'aria-label': 'Loading' }, Array.from({ length: n }, one));
  return box;
}

/* ---------- one error text for the screen ----------
   Every error that reaches the screen goes through cleanError(): errorState, notConnected and toast call it on their
   text, and a page that prints a caught error prints cleanError(e.message). A worker's own words never reach a person
   when they hold an API path, an id, a model key, an HTTP code or a raw answer. */
const LABEL = /^([A-Z][A-Za-z&' ]{1,30}):\s+/;
const PLUMBING = /^HTTP \d+|\bHTTP \d{3}\b|No sample fixture|\/api\/|\b(brand|act|mw|ad|adset|cmp)_[a-z0-9_]{3,}|\b(lastPlatformClick|firstClick|lastClick|linearAll|linear_all|tripleAttribution|fullFirstClick)\b|[?&][a-z_]+=[^\s&]*/;
/** cleanError(msg, { long }) -> one plain line. long: true keeps a long human sentence (the kit's own states). */
export function cleanError(msg, { long = false } = {}) {
  const s = String(msg == null ? '' : msg).trim();
  if (!s) return 'That did not load. Try again in a minute.';
  /* the browser's own network words ("Failed to fetch", "NetworkError", "Load failed") read as plain words */
  if (/failed to fetch|networkerror|load failed|network request failed|err_/i.test(s)) return 'Could not reach the server. Try again.';
  /* a busy or tired backend reads as plain words, never its own error text (d1_error, 502, rate limits) */
  if (/d1_error|overloaded|too many resources|rate.?limit|\b(429|502|503|504)\b|bad gateway|gateway time|service unavailable/i.test(s)) return 'Busy right now. Try again in a moment.';
  /* the preview's own refusals */
  if (/v6 is read only|not in v6 yet/i.test(s)) return 'This cannot be changed here yet.';
  /* an API path, an id, a model key or an HTTP code: say what did not load, keep a leading name ("TikTok: ...") */
  if (PLUMBING.test(s)) { const m = LABEL.exec(s); return (m && !PLUMBING.test(m[1]) ? m[1] + ': ' : '') + 'That did not load. Try again in a minute.'; }
  if (/^[{[]/.test(s) || (!long && s.length > 160)) return 'The answer was too big to read here.';
  return s;
}
/** The kit's own states: a string is cleaned, an element is left as it is. */
export const screenText = t => (typeof t === 'string' ? cleanError(t, { long: true }) : t);

/** errorState({ title, text, onRetry, savedAt }): what failed, the retry, and the saved copy note when there is one. */
export function errorState({ title = 'Could not load this', text, onRetry, savedAt } = {}) {
  text = text && screenText(text);
  return h('div', { class: 'errst', role: 'alert' },
    h('span', { class: 'empty-i bad' }, ic('alert')),
    h('div', null, h('h3', null, title), text && h('p', null, text), savedAt && h('p', { class: 'muted' }, 'Showing numbers from ' + new Date(savedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }))),
    onRetry && button('Try again', { icon: 'refresh', size: 'sm', onClick: onRetry }));
}

/** staleStamp({ asOf, onRefresh, busy, shelf }): "Updated 4 min ago" with a refresh button; past the shelf life it turns warn. */
export function staleStamp({ asOf, onRefresh, busy = false, shelf = 15 * 60e3, now = Date.now() } = {}) {
  const old = asOf && now - new Date(asOf).getTime() > shelf;
  const el = h('span', { class: 'stamp' + (old ? ' old' : '') + (busy ? ' busy' : ''), role: 'status' },
    old && ic('clock'),
    h('span', null, asOf ? 'Updated ' + relativeTime(asOf, now) : 'Not read yet'),
    busy ? h('span', { class: 'spin', 'aria-label': 'Refreshing' }) : onRefresh && iconButton('refresh', { label: 'Refresh now', size: 'sm', onClick: onRefresh }));
  if (old) tooltip(el, 'Past its shelf life. Actions in this block wait for a fresh read.');
  return el;
}

/** aiNote({ text, asOf, onAsk, collapsed }): the AI side note. text may hold **bold** numbers. Collapses to a chip. */
export function aiNote({ text = '', asOf, onAsk, collapsed = false } = {}) {
  const body = h('p', { class: 'ai-t' });
  String(text).split(/(\*\*[^*]+\*\*)/).forEach(part => body.append(/^\*\*/.test(part) ? h('b', null, part.slice(2, -2)) : part));
  const box = h('aside', { class: 'ai-note', 'aria-label': AI_NAME + ' note' });
  const chip = h('button', { type: 'button', class: 'ai-chip', 'aria-expanded': 'false' }, ic('ai'), h('span', null, AI_NAME + ' note'));
  const open = h('div', { class: 'ai-open' },
    h('header', { class: 'ai-h' }, h('span', { class: 'ai-mark' }, ic('ai')), h('b', null, AI_NAME), h('span', { class: 'pill ai' }, 'AI'), asOf && h('span', { class: 'muted' }, relativeTime(asOf)), h('span', { class: 'sp' }),
      iconButton('minus', { label: 'Collapse note', size: 'sm', onClick: () => set(true) })),
    body,
    onAsk && h('button', { type: 'button', class: 'linkish', onClick: onAsk }, 'Ask a follow-up'));
  const set = c => { box.classList.toggle('collapsed', c); chip.setAttribute('aria-expanded', String(!c)); swap(box, c ? chip : open); if (!c) open.querySelector('button')?.focus?.(); };
  chip.addEventListener('click', () => set(false));
  swap(box, collapsed ? chip : open);
  box.classList.toggle('collapsed', collapsed);
  return box;
}

/* ---------- an empty chart shows the last day that loaded (Cole fix 7), never a sentence ---------- */
const emptyDefault = d => d == null || (Array.isArray(d) ? !d.some(v => v != null && +v !== 0) : typeof d === 'object' && Array.isArray(d.hours) ? !d.hours.some(v => v != null && +v !== 0) : false);
const dayBack = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
/** findLastLoaded({ date, back, load, isEmpty }): tries date, then each day before it (up to back days, default 7),
    and answers the first that is not empty. load(date) -> data (async). -> { date, data, tried } or null. */
export async function findLastLoaded({ date, back = 7, load, isEmpty = emptyDefault } = {}) {
  for (let i = 0; i <= back; i++) {
    const d = dayBack(date, i);
    let data = null; try { data = await load(d); } catch { data = null; }
    if (!isEmpty(data)) return { date: d, data, tried: i + 1 };
  }
  return null;
}
/** lastLoadedChart({ date, back, load, isEmpty, render(data, date), dayName(date) }): a skeleton, then the chart of
    the newest day that has data. When that is not the asked day it carries one chip with the day's name (a fact:
    "Nov 27"), not a sentence. Nothing loaded in the whole span: the skeleton stays as a flat, quiet empty plot. */
export function lastLoadedChart(o = {}) {
  const box = h('div', { class: 'llc' }, skeleton('chart'));
  findLastLoaded(o).then(found => {
    if (!found) { box.replaceChildren(h('div', { class: 'llc-flat', 'aria-label': 'No data in the last ' + ((o.back || 7) + 1) + ' days' })); return; }
    const chart = o.render(found.data, found.date);
    const name = o.dayName ? o.dayName(found.date) : found.date;
    box.replaceChildren(...[found.date !== o.date ? h('span', { class: 'pill quiet llc-chip' }, name) : null, chart].filter(Boolean));
    box.dataset.date = found.date;
  });
  return box;
}
