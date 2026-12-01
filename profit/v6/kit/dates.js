/* The date picker, the calendar and the compare control (spec 5.3).
   window.js owns the clock. These parts draw a choice and hand it back; to show each preset's dates they take a
   resolve(presetId) from the caller (the shell passes window.js). Without one they fall back to plain local
   dates so the design sheet can draw them. */

import { swap, h, ic, button, iconButton, nextId, segmented } from '../kit.js';
import { popover, select } from './overlay.js';
import { datesLabel } from '../fmt.js';

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON3 = MON.map(m => m.slice(0, 3));
const pad = n => String(n).padStart(2, '0');
export const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const parseIso = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
export const addDays = (s, n) => { const d = parseIso(s); d.setDate(d.getDate() + n); return iso(d); };
const dayCount = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 864e5) + 1;
const longDate = s => { const d = parseIso(s); return d ? `${MON3[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` : ''; };

/** Read 'Nov 21, 2026', 'November 21 2026' or '2026-11-21'. Returns 'YYYY-MM-DD' or null. */
export function readDate(text) {
  const t = String(text || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return parseIso(t) ? t : null;
  const m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(t);
  if (!m) return null;
  const mi = MON.findIndex(x => x.toLowerCase().startsWith(m[1].toLowerCase().slice(0, 3)));
  if (mi < 0) return null;
  const d = new Date(+m[3], mi, +m[2]);
  return d.getMonth() === mi ? iso(d) : null;
}

export const PRESET_LIST = [
  { id: 'today', label: 'Today' }, { id: 'yesterday', label: 'Yesterday' }, { id: '7d', label: 'Last 7 days' }, { id: '14d', label: 'Last 14 days' },
  { id: '30d', label: 'Last 30 days' }, { id: '90d', label: 'Last 90 days' }, { id: 'mtd', label: 'Month to date' }, { id: 'last-month', label: 'Last month' }, { id: 'custom', label: 'Custom' }];

/* Display fallback only (window.js is the real clock): "Last N days" ends yesterday. */
export function presetRange(id, today = iso(new Date())) {
  const y = addDays(today, -1), t = parseIso(today);
  const n = { '7d': 7, '14d': 14, '30d': 30, '90d': 90 }[id];
  let from, to;
  if (id === 'today') from = to = today;
  else if (id === 'yesterday') from = to = y;
  else if (n) { to = y; from = addDays(y, -(n - 1)); }
  else if (id === 'mtd') { from = iso(new Date(t.getFullYear(), t.getMonth(), 1)); to = today; }
  else if (id === 'last-month') { from = iso(new Date(t.getFullYear(), t.getMonth() - 1, 1)); to = iso(new Date(t.getFullYear(), t.getMonth(), 0)); }
  else return null;
  const label = (PRESET_LIST.find(p => p.id === id) || {}).label;
  return { preset: id, from, to, label, dates: datesLabel(from, to), days: dayCount(from, to), partial: to === today };
}
function compareRange(win, kind) {
  if (!win || kind === 'none') return null;
  if (kind === 'previous') { const n = dayCount(win.from, win.to); const to = addDays(win.from, -1), from = addDays(to, -(n - 1)); return { from, to, dates: datesLabel(from, to) }; }
  const a = parseIso(win.from), b = parseIso(win.to); a.setFullYear(a.getFullYear() - 1); b.setFullYear(b.getFullYear() - 1);
  return { from: iso(a), to: iso(b), dates: datesLabel(iso(a), iso(b)) + (/\d{4}/.test(datesLabel(iso(a), iso(b))) ? '' : ', ' + iso(a).slice(0, 4)) };
}

/** calendar({ from, to, min, max, months, onChange, today }): pick a start then an end. Arrows move a day,
    PageUp and PageDown a month, Enter picks. Future days (after max) are disabled. Returns an element with setRange(). */
export function calendar({ from, to, min, max, months = 2, onChange, today = iso(new Date()), single = false } = {}) {
  max = max || today;
  let a = from, b = to, hover = null, picking = false;
  let view = parseIso(to || today); view = new Date(view.getFullYear(), view.getMonth() - (months - 1), 1);
  let focusDay = to || today;
  const box = h('div', { class: 'cal', style: { '--months': months } });
  const live = h('div', { class: 'sr', 'aria-live': 'polite' });
  const head = h('div', { class: 'cal-h' });
  const body = h('div', { class: 'cal-m' });
  box.append(head, body, live);
  const inRange = d => { const lo = a, hi = picking ? (hover || a) : b; if (!lo || !hi) return false; const [x, y] = lo <= hi ? [lo, hi] : [hi, lo]; return d >= x && d <= y; };
  const ends = d => { const hi = picking ? (hover || a) : b; return d === a || d === hi; };
  const disabled = d => (min && d < min) || (max && d > max);
  const draw = () => {
    swap(head, 
      iconButton('chevron-left', { label: 'Previous month', size: 'sm', onClick: () => { view.setMonth(view.getMonth() - 1); draw(); } }),
      h('span', { class: 'sp' }),
      iconButton('chevron-right', { label: 'Next month', size: 'sm', onClick: () => { view.setMonth(view.getMonth() + 1); draw(); } }));
    swap(body, ...Array.from({ length: months }, (_, k) => {
      const first = new Date(view.getFullYear(), view.getMonth() + k, 1);
      const gid = nextId('cg');
      const grid = h('table', { class: 'cal-g', role: 'grid', 'aria-labelledby': gid });
      grid.append(h('caption', { id: gid }, MON[first.getMonth()] + ' ' + first.getFullYear()));
      grid.append(h('thead', null, h('tr', null, ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => h('th', { scope: 'col', abbr: d }, d)))));
      const tb = h('tbody');
      let row = h('tr');
      for (let i = 0; i < first.getDay(); i++) row.append(h('td', { role: 'gridcell' }));
      const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
      for (let day = 1; day <= last; day++) {
        const d = iso(new Date(first.getFullYear(), first.getMonth(), day));
        const off = disabled(d);
        const cls = ['day', inRange(d) && 'in', ends(d) && 'end', d === a && 'start', d === today && 'today'].filter(Boolean).join(' ');
        const btn = h('button', { type: 'button', class: cls, tabindex: d === focusDay ? '0' : '-1', 'aria-disabled': off ? 'true' : null, 'aria-pressed': inRange(d) ? 'true' : 'false', 'aria-label': longDate(d) + (d === today ? ', today' : ''), dataset: { d } }, String(day));
        row.append(h('td', { role: 'gridcell', class: inRange(d) ? 'in' + (ends(d) ? ' edge' : '') + (d === a ? ' s' : '') + (d === (picking ? hover || a : b) ? ' e' : '') : null }, btn));
        if ((first.getDay() + day) % 7 === 0) { tb.append(row); row = h('tr'); }
      }
      if (row.children.length) tb.append(row);
      grid.append(tb);
      return grid;
    }));
  };
  const pick = d => {
    if (disabled(d)) return;
    /* single: one tap picks the day (dateField) */
    if (single) { a = b = d; picking = false; focusDay = d; live.textContent = longDate(d); draw(); onChange && onChange({ from: d, to: d }); return; }
    if (!picking) { a = d; b = null; picking = true; live.textContent = 'Start ' + longDate(d) + '. Pick the end date.'; }
    else { picking = false; if (d < a) { b = a; a = d; } else b = d; live.textContent = 'Range ' + longDate(a) + ' to ' + longDate(b); onChange && onChange({ from: a, to: b }); }
    focusDay = d; draw(); body.querySelector(`[data-d="${d}"]`)?.focus();
  };
  body.addEventListener('click', e => { const t = e.target.closest('.day'); if (t) pick(t.dataset.d); });
  body.addEventListener('pointerover', e => { const t = e.target.closest('.day'); if (t && picking && t.dataset.d !== hover) { hover = t.dataset.d; draw(); } });
  body.addEventListener('keydown', e => {
    const t = e.target.closest('.day'); if (!t) return;
    const d = t.dataset.d;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    let next = null;
    if (step) next = addDays(d, step);
    else if (e.key === 'PageUp' || e.key === 'PageDown') { const x = parseIso(d); x.setMonth(x.getMonth() + (e.key === 'PageUp' ? -1 : 1)); next = iso(x); }
    else if (e.key === 'Home') next = addDays(d, -parseIso(d).getDay());
    else if (e.key === 'End') next = addDays(d, 6 - parseIso(d).getDay());
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(d); return; }
    if (!next) return;
    e.preventDefault();
    focusDay = next; if (picking) hover = next;
    const nd = parseIso(next), lastShown = new Date(view.getFullYear(), view.getMonth() + months, 0);
    if (nd < view) view = new Date(nd.getFullYear(), nd.getMonth(), 1);
    else if (nd > lastShown) view = new Date(nd.getFullYear(), nd.getMonth() - (months - 1), 1);
    draw(); body.querySelector(`[data-d="${next}"]`)?.focus();
  });
  box.setRange = (f, t) => { a = f; b = t; picking = false; focusDay = t || f; const v = parseIso(t || f); view = new Date(v.getFullYear(), v.getMonth() - (months - 1), 1); draw(); };
  draw();
  return box;
}

/** dateField({ value, onChange, label, empty, clearLabel, max }): one day as a styled control (never the browser's own
    date box, Cole's rule; audit DESIGN-14). A button with the day on it opens a one month calendar (a bottom sheet on a
    phone); clearLabel adds a button that empties it (an optional end date). field.value reads and sets 'YYYY-MM-DD'. */
export function dateField({ value = '', onChange, label = 'Date', empty = 'Pick a day', clearLabel = '', max = '2100-12-31' } = {}) {
  let cur = value || '', pop = null;
  const face = h('span', { class: 'sel-v' });
  const btn = h('button', { type: 'button', class: 'sel md df', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': label }, ic('calendar'), face, ic('chevron', 'sel-chev'));
  const draw = () => { face.textContent = cur ? longDate(cur) : empty; face.classList.toggle('ph', !cur); };
  const set = v => { cur = v || ''; draw(); pop && pop.close(true); onChange && onChange(cur); };
  btn.addEventListener('click', () => {
    if (pop) return pop.close(true);
    const cal = calendar({ from: cur || null, to: cur || null, months: 1, max, single: true, onChange: ({ from }) => set(from) });
    const body = h('div', { class: 'df-pop' }, cal, clearLabel && cur ? h('div', { class: 'dp-f' }, h('span', { class: 'sp' }), button(clearLabel, { kind: 'ghost', size: 'sm', onClick: () => set('') })) : null);
    pop = popover(btn, body, { label, placement: 'bottom-start', sheetOnPhone: true, onClose: () => { pop = null; btn.setAttribute('aria-expanded', 'false'); } });
    btn.setAttribute('aria-expanded', 'true');
    pop.el.querySelector('.day[tabindex="0"]')?.focus();
  });
  draw();
  Object.defineProperty(btn, 'value', { configurable: true, get: () => cur, set: v => { cur = v || ''; draw(); } });
  return btn;
}

/** datePicker({ value, presets, compare, onApply, onCancel, resolve, today, sale }): the popover body.
    Presets on the left (picking one applies at once), two months on the right, typed fields, Apply and Cancel. */
export function datePicker({ value = {}, presets = PRESET_LIST, onApply, onCancel, resolve, today = iso(new Date()), sale, months } = {}) {
  const res = id => (resolve ? resolve(id) : presetRange(id, today));
  let from = value.from, to = value.to;
  const phone = innerWidth < 768;
  const list = sale ? [...presets.slice(0, -1), { id: 'sale', label: sale.label }, presets[presets.length - 1]] : presets;
  const pre = h('div', { class: 'dp-pre', role: 'listbox', 'aria-label': 'Presets' }, list.map(p => {
    const r = p.id === 'sale' ? sale : p.id === 'custom' ? null : res(p.id);
    const b = h('button', { type: 'button', class: 'dp-p' + (value.preset === p.id ? ' on' : ''), role: 'option', 'aria-selected': String(value.preset === p.id) }, h('span', null, p.label), r && h('span', { class: 'dp-d' }, r.dates));
    b.addEventListener('click', () => {
      if (p.id === 'custom') { fromIn.focus(); return; }
      onApply && onApply({ preset: p.id, from: r.from, to: r.to });
    });
    return b;
  }));
  const err = h('div', { class: 'field-h dp-err', 'aria-live': 'polite' });
  const fromIn = h('input', { class: 'inp sm', type: 'text', inputmode: 'text', autocomplete: 'off', 'aria-label': 'Start date', value: longDate(from), placeholder: 'Nov 21, 2026' });
  const toIn = h('input', { class: 'inp sm', type: 'text', inputmode: 'text', autocomplete: 'off', 'aria-label': 'End date', value: longDate(to), placeholder: 'Nov 27, 2026' });
  const cal = calendar({ from, to, months: months || (phone ? 1 : 2), today, onChange: r => { from = r.from; to = r.to; fromIn.value = longDate(from); toIn.value = longDate(to); err.textContent = ''; } });
  const typed = () => {
    const f = readDate(fromIn.value), t = readDate(toIn.value);
    if (!f || !t) { err.textContent = 'Type a date like Nov 21, 2026 or 2026-11-21.'; return false; }
    if (t > today) { err.textContent = 'The end date cannot be in the future.'; return false; }
    [from, to] = f <= t ? [f, t] : [t, f]; err.textContent = ''; cal.setRange(from, to); return true;
  };
  [fromIn, toIn].forEach(i => { i.addEventListener('change', typed); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (typed()) apply(); } }); });
  const apply = () => { if (from && to) onApply && onApply({ preset: 'custom', from, to }); };
  return h('div', { class: 'dp' }, pre,
    h('div', { class: 'dp-main' },
      h('div', { class: 'dp-in' }, h('label', null, h('span', null, 'Start'), fromIn), h('span', { class: 'muted', 'aria-hidden': 'true' }, 'to'), h('label', null, h('span', null, 'End'), toIn)),
      err, cal,
      h('div', { class: 'dp-f' }, h('span', { class: 'muted' }, from && to ? dayCount(from, to) + ' days' : 'Pick a start and an end day'), h('span', { class: 'sp' }),
        button('Cancel', { kind: 'ghost', size: 'sm', onClick: () => onCancel && onCancel() }), button('Apply dates', { kind: 'primary', size: 'sm', onClick: apply }))));
}

/** dateButton({ value, onChange, resolve, today }): the head control, "Last 7 days · Nov 21 to 27". Opens datePicker. */
export function dateButton({ value = {}, onChange, resolve, today, sale } = {}) {
  let cur = value, pop = null;
  const face = h('span', { class: 'db-face' });
  const btn = h('button', { type: 'button', class: 'sel md db', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': 'Date range' }, ic('calendar'), face, ic('chevron', 'sel-chev'));
  /* a custom range names its dates once (the label already is the dates) */
  const draw = () => swap(face, h('b', null, cur.label || 'Custom'), cur.dates && cur.dates !== cur.label && h('span', { class: 'muted db-dates' }, cur.dates));
  btn.addEventListener('click', () => {
    if (pop) return pop.close(true);
    const body = datePicker({ value: cur, resolve, today, sale,
      onApply: c => { const r = c.preset === 'custom' ? { ...c, label: 'Custom', dates: datesLabel(c.from, c.to) } : c.preset === 'sale' ? { ...c, ...sale } : { ...(resolve ? resolve(c.preset) : presetRange(c.preset, today)), preset: c.preset }; cur = r; draw(); pop && pop.close(true); onChange && onChange(r); },
      onCancel: () => pop && pop.close(true) });
    pop = popover(btn, body, { label: 'Pick dates', placement: 'bottom-start', cls: 'pop-dates', sheetOnPhone: true, onClose: () => { pop = null; btn.setAttribute('aria-expanded', 'false'); } });
    btn.setAttribute('aria-expanded', 'true');
    (pop.el.querySelector('.dp-p.on') || pop.el.querySelector('.dp-p')).focus();
  });
  draw();
  btn.setValue = v => { cur = v; draw(); };
  return btn;
}

/** compareButton({ value: 'none'|'previous'|'year', window, onChange }): each option prints the real dates
    it would use. A window of today offers 'Same hours yesterday' in place of Previous period. */
export function compareButton({ value = 'none', window: win, onChange, resolveCompare } = {}) {
  const today = win && win.preset === 'today';
  const r = k => resolveCompare ? resolveCompare(win, k) : today && k === 'previous' ? { dates: 'Same hours yesterday' } : compareRange(win, k);
  const opts = [
    { value: 'none', label: 'No compare', note: 'Numbers only' },
    { value: 'previous', label: today ? 'Same hours yesterday' : 'Previous period', face: today ? 'vs yesterday' : 'vs prev period', note: win && (r('previous') || {}).dates },
    { value: 'week', label: (win && (r('week') || {}).label) || 'A week back', note: win && (r('week') || {}).dates },
    { value: 'year', label: 'Previous year', face: 'vs last year', note: win && (r('year') || {}).dates }]
    /* two options that land on the same dates (Previous period and A week back on 7 days) show once */
    .filter((o, i, all) => o.value !== 'week' || value === 'week' || !o.note || o.note !== (all.find(x => x.value === 'previous') || {}).note);
  /* no "Compare:" prefix on the button (the top bar ran out of room at 1440); the name stays for screen readers */
  return select({ value, options: opts, label: 'Compare', showLabel: false, onChange });
}
