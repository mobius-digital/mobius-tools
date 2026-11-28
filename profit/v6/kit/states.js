/* Empty, loading, error, stale and the AI note (spec 5.9, 5.10).
   One pattern everywhere: skeletons the real size, no "Reading..." sentences, errors say what failed and
   offer a retry. The AI note is a side note with an ember top edge, never a button that changes anything. */

import { swap, h, ic, button, iconButton, svgNode, tooltip } from '../kit.js';
import { relativeTime } from '../fmt.js';
import { AI_NAME } from '../config.js';

/** empty({ title, text, action, icon }): what is missing in plain words, one line on what to do, one action at most. */
export function empty({ title = 'Nothing here yet', text, action, icon = 'empty' } = {}) {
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

/** errorState({ title, text, onRetry, savedAt }): what failed, the retry, and the saved copy note when there is one. */
export function errorState({ title = 'Could not load this', text, onRetry, savedAt } = {}) {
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
