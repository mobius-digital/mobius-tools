/* Creative > What works, the new look: the fatigue watch list on screen (the numbers come from watch.js and the reads).
   One row per watched ad: the ad, two small 14 day lines stacked by kind (CTR, then frequency; never one chart with two
   axes), each with the 7 day averages as hairlines and the last 7 days shaded, the change in words, spend, and the
   words from verdict(). A red "Fading" chip only when it fades. Hover a day for its value. */

import { h, swap, pill, select, segmented, ic } from '../../../kit.js';
import { money, pct, NONE } from '../../../fmt.js';
import { watchSummary, verdict, sortWatch, MIN_OPTIONS, WATCH_FIRST } from './watch.js';
import { chartHover, tipTitle } from '../../../kit/hovertip.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); kids.forEach(k => k && e.append(k)); return e; };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ok = v => v != null && isFinite(+v);
const avg = list => { const v = list.filter(ok); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

/** A 14 day line: the last 7 days shaded, a hairline at each half's average, gaps where the ad did not run. */
function dayLine(values, dates, { fmt, label, name = '', bad = false, before = null, after = null, width = 120, height = 30 }) {
  const box = svg('svg', { class: 'wl-spark' + (bad ? ' bad' : ''), width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label });
  const n = values.length, pts = values.filter(ok);
  const pad = 3, step = (width - pad * 2) / (n - 1), X = i => pad + i * step;
  box.append(svg('rect', { class: 'wl-late', x: X(6.5).toFixed(1), y: 0, width: (width - X(6.5)).toFixed(1), height }));
  if (pts.length < 2) return box;
  /* the span never goes under half the mean, so a flat line stays flat instead of zigzagging across the box */
  const mean = pts.reduce((a, b) => a + b, 0) / pts.length;
  const span = Math.max(Math.max(...pts) - Math.min(...pts), 0.5 * Math.abs(mean)) || 1;
  const lo = (Math.max(...pts) + Math.min(...pts)) / 2 - span / 2;
  const Y = v => height - pad - ((v - lo) / span) * (height - pad * 2);
  const avgLine = (v, i0, i1) => (ok(v) ? box.append(svg('line', { class: 'wl-avg', x1: X(i0).toFixed(1), x2: X(i1).toFixed(1), y1: Y(v).toFixed(1), y2: Y(v).toFixed(1) })) : null);
  avgLine(before, 0, 6); avgLine(after, 7, n - 1);
  let d = '', pen = false;
  values.forEach((v, i) => { if (!ok(v)) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; });
  box.append(svg('path', { class: 'wl-line', d }));
  let last = -1; values.forEach((v, i) => { if (ok(v)) last = i; });
  if (last >= 0) box.append(svg('circle', { class: 'wl-end', cx: X(last).toFixed(1), cy: Y(values[last]).toFixed(1), r: 2.5 }));
  /* hover: the one shared box (kit/hovertip.js): the day, its value, and the 7 day average it belongs to; the guide
     and dot snap to the nearest day (no native title tooltips: they open late and sit on the line) */
  const wrap = document.createElement('span');
  wrap.className = 'wl-sw'; wrap.tabIndex = 0; wrap.setAttribute('aria-label', label + '. Use the arrow keys to read each day.');
  wrap.append(box);
  chartHover(wrap, box, { n, xAt: i => X(i) / width, yAt: i => (ok(values[i]) ? Y(values[i]) / height : null), dotKind: bad ? 'bad' : 'slate',
    content: i => ({ title: tipTitle(dates[i], 'day'), rows: [
      { name: name || 'Value', value: ok(values[i]) ? fmt(values[i]) : 'No delivery', sw: bad ? 'bad' : 'line2' },
      i < 7 ? (ok(before) ? { name: '7 days before, average', value: fmt(before), sw: 'dash' } : null) : (ok(after) ? { name: 'Last 7 days, average', value: fmt(after), sw: 'dash' } : null)] }) });
  return wrap;
}

const pct2 = v => (ok(v) ? pct(v, { digits: 2 }) : NONE);
const f2 = v => (ok(v) ? (+v).toFixed(2) : NONE);
const change = v => (ok(v) ? `${v >= 0 ? 'up' : 'down'} ${Math.round(Math.abs(v) * 100)}%` : '');

/** The tile's lines. -> { big, lines: [text], s } */
export function watchTileText(rows, ads, min, cur) {
  const s = watchSummary(rows, ads, min);
  if (!s.watched) return { big: '-', lines: ['No ad spent ' + money(min, { cur }) + ' or more'], s };
  if (!s.done) return { big: s.read ? String(s.fading) : '…', lines: [`Checked ${s.read + s.failed} of ${s.watched}` + (s.fading ? ', fading so far' : '')], s };
  if (!s.judged) return { big: '-', lines: [s.failed ? 'Could not read the days' : 'Not enough recent days to judge'], s };
  const lines = [`of ${s.judged} checked` + (s.fading ? ', holding ' + pct(s.share) + ' of spend' : '')];
  const left = [s.few ? `${s.few} without enough recent days` : null, s.failed ? `${s.failed} not read` : null].filter(Boolean);
  if (left.length) lines.push(left.join(', '));
  return { big: String(s.fading), lines, s };
}

/** The section. st: { watchRows, watchMin, watchSort, watchAll }; o: { ads, goals, cur, win, onOpen, onChange, retry } */
export function drawWatch(el, st, o) {
  const rows = st.watchRows || [];
  const s = watchSummary(rows, o.ads, st.watchMin);
  const minSel = select({ value: String(st.watchMin), label: 'Minimum spend', showLabel: true, size: 'sm', options: MIN_OPTIONS.map(v => ({ value: String(v), label: money(v, { cur: o.cur }) + '+' })),
    onChange: v => { st.watchMin = +v; st.watchAll = false; o.onChange('min'); } });
  const sortSeg = segmented([{ id: 'spend', label: 'Spend' }, { id: 'drop', label: 'CTR drop' }], st.watchSort, v => { st.watchSort = v; o.onChange('sort'); }, { label: 'Sort by', size: 'sm' });
  const progress = h('p', { class: 'wl-prog', role: 'status', 'aria-live': 'polite' },
    s.done ? (s.failed ? `Checked ${s.read} of ${s.watched} ads. ${s.failed} not read, so not counted.` : `Checked all ${s.watched} ads.`) + (s.few ? ` ${s.few} without enough recent days to judge.` : '') : `Checked ${s.read + s.failed} of ${s.watched}. The rest are still reading, and none is counted until it is.`,
    !s.done ? h('span', { class: 'wl-bar', 'aria-hidden': 'true' }, h('i', { style: { width: (s.watched ? ((s.read + s.failed) / s.watched) * 100 : 0).toFixed(1) + '%' } })) : null);
  const tools = h('div', { class: 'wl-tools' }, minSel, h('span', { class: 'sp' }), h('span', { class: 'muted' }, 'Sort by'), sortSeg);
  const mine = rows.filter(r => r.ad && +r.ad.spend >= st.watchMin);
  if (!s.watched) { swap(el, tools, h('p', { class: 'ww-note' }, `No ad spent ${money(st.watchMin, { cur: o.cur })} or more in ${o.win.dates}.`)); return; }
  if (s.done && !s.read) {
    const retry = h('button', { type: 'button', class: 'btn ghost sm' }, ic('refresh'), ' Try again');
    retry.addEventListener('click', o.retry);
    swap(el, tools, h('p', { class: 'ww-note' }, 'Could not read the days, so no ad is called fading. ', retry));
    return;
  }
  const list = sortWatch(mine, st.watchSort);
  const shown = st.watchAll ? list : list.slice(0, WATCH_FIRST);
  const head = h('div', { class: 'wl-row head', 'aria-hidden': 'true' }, h('span', null, 'Ad'), h('span', null, 'CTR, 14 days'), h('span', null, 'Daily frequency, 14 days'), h('span', { class: 'r' }, 'Spend'), h('span', null, 'What to do'));
  const body = shown.map(r => {
    const a = r.ad, f = r.read, L = r.lines, v = verdict(r, o.goals), fading = r.state === 'fading';
    const name = h('button', { type: 'button', class: 'ww-ad' }, a.thumb ? h('img', { src: a.thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'ph', 'aria-hidden': 'true' }),
      h('span', { class: 'wl-name' }, h('b', null, a.name), h('small', null, [a.adsetName, a.age != null ? Math.round(a.age) + ' days live' : null].filter(Boolean).join(', '))));
    name.addEventListener('click', () => o.onOpen(a));
    const cell = (kind, vals, fmt, before, after, ch, bad) => h('span', { class: 'wl-m' }, h('span', { class: 'wl-k' }, kind),
      L ? dayLine(vals, L.dates, { fmt, bad, before, after, name: kind, label: `${kind}, last 14 days: ${f ? fmt(before) + ' the 7 days before, ' + fmt(after) + ' the last 7' : 'too few days'}` }) : h('span', { class: 'wl-spark none' }),
      h('span', { class: 'wl-n' }, f ? `${fmt(before)} to ${fmt(after)}` : NONE, f && ok(ch) ? h('em', { class: bad ? 'dn' : '' }, ' ' + change(ch)) : null));
    return h('div', { class: 'wl-row' + (fading ? ' fading' : '') },
      h('span', { class: 'wl-ad' }, name),
      cell('CTR', L ? L.ctr : [], pct2, f && f.ctrBefore, f && f.ctrAfter, f && f.ctr, fading),
      cell('Daily frequency', L ? L.frequency : [], f2, f && f.freqBefore, f && f.freqAfter, f && f.frequency, false),
      h('span', { class: 'wl-spend r' }, money(a.spend, { cur: o.cur })),
      h('span', { class: 'wl-do' }, fading ? pill('bad', 'Fading') : null, v.text ? h('span', { class: v.action ? 'wl-say' : 'wl-say muted' }, v.text) : h('span', { class: 'wl-say muted' }, 'Steady')));
  });
  let more = null;
  if (list.length > shown.length) {
    more = h('button', { type: 'button', class: 'btn secondary sm' }, 'Show all ' + list.length + ' ads');
    more.addEventListener('click', () => { st.watchAll = true; o.onChange('all'); });
  }
  swap(el, tools, progress, h('div', { class: 'wl', role: 'list', 'aria-label': 'Fatigue watch list' }, head, body.map(b => { b.setAttribute('role', 'listitem'); return b; })), more ? h('div', { class: 'ww-more' }, more) : null);
}
