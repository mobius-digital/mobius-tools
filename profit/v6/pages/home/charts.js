/* Home's own chart part: timeline(o), Coming up: a day ruler, sale phases on the top lane (orange outline), scheduled
   changes on the bottom lane, a dashed line at today. Labels never cut: outside the bar when short, full name on
   hover. The Store sales bars and the straight Store MER line moved into the kit (kit/storesales.js); they are
   re-exported here for old imports. */

import { h, tooltip } from '../../kit.js';
export { storeSalesMarkup, storeSalesBars, straightLineMarkup, straightLine } from '../../kit/storesales.js';

/* ---------- Coming up ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dayMs = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const dIdx = (from, d) => Math.round((dayMs(d) - dayMs(from)) / 864e5);

/** The timeline's lanes as data (pure). phases: [{ name, start, end }]; scheduled: [{ date, at, title }] (dates in
    the brand's time zone). -> { days, phases: [{ name, a, b, full, cutL, cutR }], changes: [{ i, title, at, date }] } */
export function timelineLanes({ phases = [], changes = [], today, days = 14 }) {
  const end = dayMs(today) + days * 864e5;
  const P = (phases || []).filter(p => p && p.start && (p.end || p.start) >= today && dayMs(p.start) <= end).map(p => {
    const a = Math.max(0, dIdx(today, p.start)), b = Math.min(days, dIdx(today, p.end || p.start) + 1);
    return { name: p.name || 'Sale phase', start: p.start, end: p.end || p.start, a, b, cutL: p.start < today, cutR: dIdx(today, p.end || p.start) + 1 > days };
  }).filter(p => p.b > p.a);
  const Cg = (changes || []).filter(c => c && c.date && c.date >= today && dIdx(today, c.date) < days).map(c => ({ ...c, i: dIdx(today, c.date) }))
    .sort((x, y) => x.i - y.i || String(x.at || '').localeCompare(String(y.at || '')));
  return { days, phases: P, changes: Cg };
}

/** timeline({ phases, changes, today, days, timeText }) -> the Gantt-style ruler: one row per phase, one per change. */
export function timeline(o = {}) {
  const L = timelineLanes(o);
  const pct = i => (i / L.days * 100).toFixed(3) + '%';
  const ruler = h('div', { class: 'hm-tl-ruler', 'aria-hidden': 'true' }, [...Array(L.days).keys()].map(i => {
    const ms = dayMs(o.today) + i * 864e5, dt = new Date(ms);
    return h('span', { class: 'hm-tl-day' + (i === 0 ? ' now' : ''), style: { left: pct(i), width: pct(1) } }, h('small', null, DOW[dt.getUTCDay()].slice(0, 2)), h('b', null, String(dt.getUTCDate())));
  }));
  const row = (cls, a, b, label, tip, outside) => {
    const bar = h('span', { class: 'hm-tl-bar ' + cls, style: { left: pct(a), width: pct(Math.max(b - a, 0.18)) } });
    /* place: true -> right of the bar, 'left' -> left of the bar (right-aligned), false -> inside */
    const style = outside === 'left' ? { right: `calc(${(100 - a / L.days * 100).toFixed(3)}% + 6px)`, textAlign: 'right', maxWidth: `calc(${pct(a)} - 6px)` }
      : outside ? { left: `calc(${pct(b)} + 6px)`, maxWidth: `calc(${(100 - b / L.days * 100).toFixed(3)}% - 6px)` } : { left: `calc(${pct(a)} + 8px)`, maxWidth: `calc(${pct(b - a)} - 12px)` };
    const name = h('span', { class: 'hm-tl-name' + (outside ? ' out' : ''), style }, label);
    const r = h('li', { class: 'hm-tl-row', tabindex: '0', 'aria-label': tip }, bar, name);
    tooltip(r, tip);
    return r;
  };
  const phaseRows = L.phases.map(p => {
    const d1 = MON[+p.start.slice(5, 7) - 1] + ' ' + +p.start.slice(8, 10), d2 = MON[+p.end.slice(5, 7) - 1] + ' ' + +p.end.slice(8, 10);
    const outside = (p.b - p.a) / L.days < Math.min(0.9, (p.name.length * 7 + 20) / 640);
    return row('phase', p.a, p.b, p.name, `${p.name}, ${d1}${p.end !== p.start ? ' to ' + d2 : ''}`, !outside ? false : p.b < L.days * 0.6 ? true : 'left');
  });
  const changeRows = L.changes.map(c => {
    const d = MON[+c.date.slice(5, 7) - 1] + ' ' + +c.date.slice(8, 10);
    const t = o.timeText && c.at ? o.timeText(c.at) : '';
    const label = c.title + (t ? ' · ' + t : '');
    return row('change', c.i + 0.32, c.i + 0.68, label, `${c.title}, ${d}${t ? ', ' + t : ''}`, c.i < L.days * 0.55 ? true : 'left');
  });
  const lane = (title, rows) => (rows.length ? h('div', { class: 'hm-tl-lane' }, h('span', { class: 'hm-tl-lt' }, title), h('ul', { class: 'hm-tl-rows' }, rows)) : null);
  return h('div', { class: 'hm-tl' }, ruler,
    h('div', { class: 'hm-tl-body' }, h('i', { class: 'hm-tl-today', style: { left: '0%' }, 'aria-hidden': 'true' }),
      lane('Sale phases', phaseRows), lane('Scheduled changes', changeRows)));
}
