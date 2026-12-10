/* <Area> > Overview, Menu v2 (Dec 9 2026). "What is in this area, and where do I go for my question?"
   Every number area with tabs opens on an Overview. Creators and Reports have no summary page of their own yet, so
   their Overview is this light page: one tile per tab, the tab's name and the one line of what it holds, each a link.
   No numbers are drawn here on purpose (none are read): the area's own overview replaces this page when it is built.
   Pure part (overviewRows) runs in node (tests/menu-v2.mjs). */

import { h, ic } from '../../kit/v7-dom.js';
import { lineOf } from '../../menu.js';

/** The rows for a line: every tab but Overview, with its words and its address. Pure. */
export function overviewRows(line, route) {
  if (!line || !Array.isArray(line.tabs)) return [];
  const base = '#/' + [route && route.view === 'agency' ? 'agency' : 'brand', (route && route.brand) || 'all', line.id].map(encodeURIComponent).join('/');
  return line.tabs.filter(t => t.id !== 'overview').map(t => ({ id: t.id, label: t.label, text: t.text || '', href: base + '/' + encodeURIComponent(t.id) }));
}

export default {
  title: ctx => { const l = lineOf(ctx.route.line, ctx.brand); return l ? l.label : 'Overview'; },
  controls: [],
  render(el, ctx) {
    const line = lineOf(ctx.route.line, ctx.brand);
    const ov = line && line.tabs.find(t => t.id === 'overview');
    const rows = overviewRows(line, ctx.route);
    el.append(h('div', { class: 'l7 l7-ov' },
      ov && ov.text ? h('p', { class: 'l7-ov-ask' }, ov.text) : null,
      h('ul', { class: 'l7-ov-list', 'aria-label': (line ? line.label : '') + ' pages' }, rows.map(r =>
        h('li', null, h('a', { class: 'l7-ov-row', href: r.href },
          h('span', { class: 'l7-ov-t' }, h('b', null, r.label), r.text ? h('span', null, r.text) : null),
          ic('chevron-right')))))));
  },
};
