/* The v7 top bar parts (Cole, Dec 7: "a long row of big pills that looks weird"). One thin row: brand, the date
   button (range name and its days), a Compare switch beside it, then Data / Suggestions, Refresh with its dot and a
   ⋯ menu. Every control is one 32px pill (44px to the finger on touch, v7-system.css .tb7).
     dateMenuButton   the date button: a short preset list (one click applies and closes), "Pick dates…" opens the
                      kit calendar (kit/dates.js datePicker), "Compare to" at the bottom of the same menu
     compareSwitch    on = the last compare kind used (The period before unless another was picked), off = none
     moreMenu         ⋯ : Ad sales credit (the attribution setting), Show the tour again, Old look
     liveStrip        the team's Store MER row: each brand's Store MER for the page's dates (metrics.storeMerAll, two
                      reads for every brand), never a stored check-in. ONE row, never wrapped: brands with a number
                      only, the current brand first, the rest behind a "+N" chip when the row is full
   The pure parts (menuPresets, compareOptions, stripHead, stripRow, stripState, stripPick, fitCount) run in node (tests/topbar-v7.mjs).
   Nothing here writes to a worker: picks go through window.js and sources.js like the old controls. */

import { h, ic, swap, tooltip } from './kit.js';
import { popover } from './kit/overlay.js';
import { datePicker } from './kit/dates.js';
import { settingNow, saveSetting } from './data.js';

/* ---------- the date menu ---------- */
/** The short list (Cole: "the date picker opens a big pop-up he dislikes"). */
export const SHORT_PRESETS = ['today', 'yesterday', '7d', '30d', 'mtd', 'last-month'];
/** The presets the menu lists: the short list, plus the saved one when it is a longer preset (14 or 90 days), so the
    pick on screen is always in the menu. A custom range shows on "Pick dates…" instead. */
export function menuPresets(cur) {
  return cur && cur !== 'custom' && !SHORT_PRESETS.includes(cur) ? [...SHORT_PRESETS.slice(0, 4), cur, ...SHORT_PRESETS.slice(4)] : [...SHORT_PRESETS];
}
/** The "Compare to" rows for a window: the period before (on Today the same hours yesterday) and the same days last
    year, each with the real dates; A week back only while it is the pick (kept from the old picker, not offered new). */
export function compareOptions(win, cur, resolve) {
  const today = !!win && win.preset === 'today';
  const r = k => { try { return (resolve && win ? resolve(win, k) : null) || {}; } catch { return {}; } };
  const rows = [
    { id: 'previous', label: today ? 'Same hours yesterday' : 'The period before', dates: r('previous').dates || '' },
    { id: 'year', label: today ? 'Same hours last year' : 'Same days last year', dates: r('year').dates || '' }];
  if (cur === 'week') rows.splice(1, 0, { id: 'week', label: r('week').label || 'A week back', dates: r('week').dates || '' });
  return rows;
}
/** The kind the Compare switch turns on: the last one picked, The period before when none was. */
export const LAST_KEY = 'compare_last';
export const lastCompare = () => { const v = settingNow(LAST_KEY, 'previous'); return ['previous', 'week', 'year'].includes(v) ? v : 'previous'; };
/** Words for a compare kind on a window, for the switch's tooltip. */
export function compareWords(kind, win) {
  if (!kind || kind === 'none') return 'Off';
  const today = win && win.preset === 'today';
  if (kind === 'year') return today ? 'vs the same hours last year' : 'vs the same days last year';
  if (kind === 'week') return today ? 'vs the same hours last week' : 'vs a week back';
  return today ? 'vs the same hours yesterday' : 'vs the period before';
}

/* arrow keys move between a menu's items, Home and End jump (menus are short, so no type-ahead) */
function menuKeys(box) {
  box.addEventListener('keydown', e => {
    const items = [...box.querySelectorAll('[role^="menuitem"]:not([disabled]), .tbm-i:not([disabled])')].filter((x, i, a) => a.indexOf(x) === i);
    const i = items.indexOf(document.activeElement);
    let n = null;
    if (e.key === 'ArrowDown') n = items[(i + 1) % items.length];
    else if (e.key === 'ArrowUp') n = items[(i - 1 + items.length) % items.length];
    else if (e.key === 'Home') n = items[0];
    else if (e.key === 'End') n = items[items.length - 1];
    if (n) { e.preventDefault(); n.focus(); }
  });
}
export const menuItem = (label, note, { checked = null, radio = false, onPick, disabled = false, cls = '' } = {}) => {
  const b = h('button', { type: 'button', class: 'tbm-i' + (cls ? ' ' + cls : ''), role: radio ? 'menuitemradio' : 'menuitem', 'aria-checked': checked == null ? null : String(!!checked), disabled: disabled || null },
    radio ? h('span', { class: 'tbm-r', 'aria-hidden': 'true' }) : null, h('span', { class: 'tbm-l' }, label), note ? h('small', null, note) : null);
  if (onPick) b.addEventListener('click', onPick);
  return b;
};

/** dateMenuButton({ W, brand, own }): the date button. W is window.js (choice, setChoice, windowFor, compareWindow,
    PRESETS). own: the page's own period ({ label, reason }), drawn as a locked pill. */
export function dateMenuButton({ W, brand, compare = true }) {
  const c = W.choice();
  const win = W.windowFor(brand, c);
  const face = h('span', { class: 'db-face' }, h('b', null, win.label || 'Custom'), win.dates && win.dates !== win.label ? h('span', { class: 'db-dates' }, win.dates) : null);
  const btn = h('button', { type: 'button', class: 'tb-c db', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Dates: ' + [win.label, win.dates !== win.label ? win.dates : null].filter(Boolean).join(', ') },
    face, ic('chevron', 'tb-chev'));
  let pop = null;
  const close = refocus => pop && pop.close(refocus);
  const openCalendar = (value, onApply, label) => {
    close(false);
    let cal = null;
    const body = datePicker({ value, presets: [], resolve: id => W.windowFor(brand, { ...c, preset: id }), onApply: v => { cal && cal.close(true); onApply(v); }, onCancel: () => cal && cal.close(true) });
    cal = popover(btn, body, { label, placement: 'bottom-start', cls: 'pop-dates tb-cal', sheetOnPhone: true, onClose: () => { cal = null; } });
    cal.el.querySelector('input')?.focus();
  };
  btn.addEventListener('click', () => {
    if (pop) return close(true);
    const now = W.choice(), w = W.windowFor(brand, now);
    const list = h('div', { class: 'tbm', role: 'menu', 'aria-label': 'Dates' },
      menuPresets(now.preset).map(id => {
        const r = W.windowFor(brand, { ...now, preset: id });
        return menuItem(r.label, r.dates !== r.label ? r.dates : null, { checked: now.preset === id, onPick: () => { close(true); if (now.preset !== id) W.setChoice({ preset: id }); } });
      }),
      h('div', { class: 'tbm-sep', role: 'separator' }),
      menuItem('Pick dates…', now.preset === 'custom' ? w.dates : 'Opens the calendar', { checked: now.preset === 'custom', cls: 'tbm-pick',
        onPick: () => openCalendar({ ...w, preset: 'custom' }, v => W.setChoice({ preset: 'custom', from: v.from, to: v.to }), 'Pick dates') }));
    if (compare) {
      const kind = now.compare && now.compare !== 'none' ? now.compare : lastCompare();
      const on = !!now.compare && now.compare !== 'none';
      list.append(h('div', { class: 'tbm-sep', role: 'separator' }), h('div', { class: 'tbm-h' }, on ? 'Compare to' : 'Compare to (turns Compare on)'),
        ...compareOptions(w, now.compare, W.compareWindow).map(o => menuItem(o.label, o.dates, { radio: true, checked: o.id === kind, onPick: () => { saveSetting(LAST_KEY, o.id); close(true); W.setChoice({ compare: o.id }); } })));
    }
    menuKeys(list);
    pop = popover(btn, list, { label: 'Dates', role: 'dialog', placement: 'bottom-start', cls: 'tb-pop', sheetOnPhone: true, onClose: () => { pop = null; btn.setAttribute('aria-expanded', 'false'); } });
    btn.setAttribute('aria-expanded', 'true');
    (list.querySelector('.tbm-i[aria-checked="true"]') || list.querySelector('.tbm-i'))?.focus();
  });
  return btn;
}

/** compareSwitch({ W, brand }): one switch beside the dates. On compares with the last kind picked. */
export function compareSwitch({ W, brand }) {
  const c = W.choice();
  const on = !!c.compare && c.compare !== 'none';
  const win = W.windowFor(brand, c);
  const kind = on ? c.compare : lastCompare();
  const cw = (() => { try { return W.compareWindow(win, kind); } catch { return null; } })();
  const b = h('button', { type: 'button', class: 'tb-c tb-sw', role: 'switch', 'aria-checked': String(on), 'aria-label': 'Compare, ' + compareWords(kind, win) },
    h('span', { class: 'tb-tr', 'aria-hidden': 'true' }, h('span', { class: 'tb-th' })), h('span', null, 'Compare'));
  tooltip(b, () => (on ? 'On: ' : 'Off. On would show ') + compareWords(kind, win) + (cw && cw.dates ? ', ' + cw.dates : '') + '. Pick what to compare to in the date menu.');
  b.addEventListener('click', () => {
    const next = !(b.getAttribute('aria-checked') === 'true');
    b.setAttribute('aria-checked', String(next));
    if (!next && c.compare && c.compare !== 'none') saveSetting(LAST_KEY, c.compare);
    W.setChoice({ compare: next ? lastCompare() : 'none' });
  });
  return b;
}

/* ---------- the ⋯ menu ---------- */
/** moreMenu(anchor, { Src, platform, brand, ownModel, client, phoneParts, onTour, onOldLook }): the menu body.
    Ad sales credit lists the models this page can use (sources.pickerModels, unconnected ones left out). */
export function moreMenu(anchor, { Src, platform = null, brand = null, ownModel = false, client = false, phoneParts = [], onTour, onOldLook, onClose } = {}) {
  let pop = null;
  const close = r => pop && pop.close(r);
  const cur = Src.attribution();
  const rows = Src.pickerModels(platform, brand).filter(m => !m.disabled);
  const credit = ownModel
    ? [menuItem(Src.modelLabel(Src.DEFAULT_MODEL, platform), 'This page always counts this way', { radio: true, checked: true, disabled: true })]
    : rows.map(m => menuItem(m.label, m.id === Src.DEFAULT_MODEL ? 'Triple Whale’s default' : null, { radio: true, checked: m.id === cur, onPick: () => { close(true); if (m.id !== cur) Src.setAttribution(m.id); } }));
  const list = h('div', { class: 'tbm', role: 'menu', 'aria-label': 'More' },
    ...phoneParts,
    h('div', { class: 'tbm-h' }, 'Ad sales credit'), ...credit,
    h('div', { class: 'tbm-sep', role: 'separator' }),
    menuItem('Show the tour again', null, { onPick: () => { close(false); onTour && onTour(); } }),
    client ? null : menuItem('Old look', 'Only you see it', { onPick: () => { close(false); onOldLook && onOldLook(); } }));
  menuKeys(list);
  pop = popover(anchor, list, { label: 'More', role: 'dialog', placement: 'bottom-end', cls: 'tb-pop', sheetOnPhone: true, onClose: () => { pop = null; anchor.setAttribute('aria-expanded', 'false'); onClose && onClose(); } });
  anchor.setAttribute('aria-expanded', 'true');
  (list.querySelector('.tbm-i[aria-checked="true"]:not([disabled])') || list.querySelector('.tbm-i:not([disabled])'))?.focus();
  return pop;
}

/* ---------- the live Store MER strip (team only) ---------- */
/** The strip's head names the dates: 'Store MER, Last 7 days, Nov 30 to Dec 6' ('Store MER, Nov 3 to 9' for a
    picked range whose name is its dates). */
export function stripHead(win, scope) {
  const name = scope === 'all' ? 'Store MER, all store sales' : 'Store MER';
  if (!win) return name;
  const parts = [win.label, win.dates && win.dates !== win.label ? win.dates : null].filter(Boolean);
  return parts.length ? name + ', ' + parts.join(', ') : name;
}
/** The words shown at the start of the row (the dates sit in the date button above it; the tooltip has them too).
    'all' says so in the row itself (Dec 7 live check: Lucky 3.32x on the strip against 3.05x on its Home tile, which is
    the online store): the all-brands reads carry no online store split, so the strip is all store sales, said plainly. */
export const STRIP_LABEL = { web: 'Store MER', all: 'Store MER, all store sales' };
/** The same on a phone, where the row is short (review of #560: a cut "all sto…" hid the point). */
export const STRIP_LABEL_SHORT = { web: 'Store MER', all: 'MER, all sales' };
/** The strip's one scope: 'web' only when every brand shown is the online store, else 'all'. */
export const stripScope = rows => (rows.length && rows.every(r => r.scope === 'web') ? 'web' : 'all');
export const STRIP_FORMULA = { short: 'Store sales over all ad spend', long: 'Each brand’s Store MER for the same dates as the page: store sales over all ad spend, read in one go for every brand (metrics.storeMerAll). It reads again when you open a page, change the dates or press Refresh.' };
export const SCOPE_WORDS = { web: 'Online store sales over all ad spend', all: 'All store sales (every channel Triple Whale counts) over all ad spend. The brand’s Home follows its own MER channels setting.' };
const fin = v => v != null && isFinite(v);
/** One chip from a brand and its storeMerAll row: the value, the goal state, and a plain reason when it is missing. */
export function stripRow(b, m) {
  const mer = m && fin(m.mer) ? +m.mer : null;
  const goal = m && fin(m.goal) ? +m.goal : null;
  const status = mer == null ? 'none' : goal == null ? 'nogoal' : mer >= goal ? 'met' : 'under';
  const note = mer != null ? null : !m ? 'Not in the store read for these dates' : (m.note || 'Not read for these dates');
  return { id: b.id, slug: b.slug || b.id, name: b.name, mer, goal, status, note, scope: (m && m.scope) || null };
}
/** The whole strip: ok, some missing, or nothing read (said plainly, never a row of zeros). */
export function stripState(rows) {
  if (!rows.length) return { state: 'empty', line: 'No brands to show.' };
  const read = rows.filter(r => r.mer != null).length;
  if (!read) return { state: 'none', line: 'Store MER could not be read for these dates.' };
  return { state: read === rows.length ? 'ok' : 'some', line: null };
}
/** stripPick(rows, isCurrent): the chips the row shows (Dec 7 live check: 12 brands wrapped into 3 rows). Only brands
    with a number, the current brand first, the rest in the order given. The brands left out are named in the head's
    tooltip: no ad spend in these dates, or not read. */
export function stripPick(rows, isCurrent = () => false) {
  const shown = rows.filter(r => r.mer != null);
  const left = rows.filter(r => r.mer == null);
  const noSpend = left.filter(r => /no ad spend/i.test(r.note || ''));
  return { shown: [...shown.filter(r => isCurrent(r.id)), ...shown.filter(r => !isCurrent(r.id))],
    noSpend: noSpend.map(r => r.name), notRead: left.filter(r => !noSpend.includes(r)).map(r => r.name) };
}
/** fitCount(widths, avail, gap, moreW): how many chips fit on one row of width avail, leaving room for the "+N" chip
    when not all of them fit. 0 widths (not laid out) = all. */
export function fitCount(widths, avail, gap = 6, moreW = 40) {
  if (!avail) return widths.length;
  const total = widths.reduce((t, w, i) => t + w + (i ? gap : 0), 0);
  if (total <= avail) return widths.length;
  let used = 0, n = 0;
  for (const w of widths) {
    const next = used + (n ? gap : 0) + w;
    if (next + gap + moreW > avail) break;
    used = next; n++;
  }
  return n;
}
const merText = v => (fin(v) ? (+v).toFixed(2) + 'x' : null);
/** liveStrip(el, { brands, W, M, hrefOf, isCurrent, mine, token }): ONE all-brands read (M.storeMerAll) for the page's
    dates, then one row of chips. token() !== mine drops the read as soon as a newer one started (checked inside the
    read and before anything is drawn). */
export async function liveStrip(el, { brands, W, M, hrefOf, isCurrent, mine, token, fresh = false }) {
  const stale = () => token() !== mine;
  const live = (brands || []).filter(b => !b.status || b.status === 'active');
  const win = W.windowFor(live[0] || null, W.choice());
  const res = await M.storeMerAll(win, { fresh, cancelled: stale }).catch(e => ({ state: 'error', rows: [], error: String(e && e.message || e) }));
  if (!res || stale()) return;
  const byId = Object.fromEntries((res.rows || []).map(r => [r.id, r]));
  const out = live.map(b => stripRow(b, res.state === 'error' ? { note: 'Could not read: ' + (res.error || 'no answer') } : byId[b.id]));
  const st = res.state === 'error' ? { state: 'none', line: 'Store MER could not be read for these dates.' } : stripState(out);
  const pick = stripPick(out, isCurrent);
  const scope = stripScope(pick.shown);
  const head = stripHead(win, scope);
  const headEl = h('span', { class: 'ms-h' }, h('span', { class: 'ms-hl' }, STRIP_LABEL[scope]), h('span', { class: 'ms-hs', 'aria-hidden': 'true' }, STRIP_LABEL_SHORT[scope]));
  tooltip(headEl, [h('b', null, head), h('span', null, SCOPE_WORDS[scope]), h('span', null, STRIP_FORMULA.long),
    pick.noSpend.length ? h('span', null, 'Not shown, no ad spend in these dates: ' + pick.noSpend.join(', ')) : null,
    pick.notRead.length ? h('span', null, 'Not shown, not read: ' + pick.notRead.join(', ')) : null].filter(Boolean));
  const chip = x => {
    const cur = isCurrent(x.id), v = merText(x.mer);
    const a = h('a', { class: 'ms-i st-' + x.status + (cur ? ' on' : ''), href: hrefOf(x.slug), 'aria-current': cur ? 'page' : null,
      'aria-label': x.name + ': Store MER ' + v + (x.goal != null ? ', goal ' + merText(x.goal) : '') + (x.status === 'under' ? ', under goal' : '') },
      h('span', { class: 'ms-n' }, x.name), h('b', { class: 'num' }, v));
    tooltip(a, [h('b', null, x.name), h('span', null, head + ': ' + v),
      h('span', null, x.goal != null ? 'Goal ' + merText(x.goal) + (x.status === 'under' ? ', under' : ', met') : 'No goal set'),
      x.scope ? h('span', null, SCOPE_WORDS[x.scope]) : null].filter(Boolean));
    return a;
  };
  if (st.line || !pick.shown.length) {
    swap(el, headEl, h('span', { class: 'ms-none' }, st.line || 'No brand has ad spend in these dates.'));
    el.hidden = false;
    return;
  }
  const items = pick.shown.map(x => h('div', { role: 'listitem' }, chip(x)));
  const more = h('button', { type: 'button', class: 'ms-i ms-more', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', hidden: true }, '+0');
  const moreItem = h('div', { role: 'listitem', class: 'ms-mi', hidden: true }, more);
  const list = h('div', { class: 'ms-list', role: 'list', 'aria-label': head }, ...items, moreItem);
  let pop = null, shown = items.length;
  more.addEventListener('click', () => {
    if (pop) { pop.close(); return; }
    const rest = h('div', { class: 'ms-rest', role: 'list', 'aria-label': 'More brands' }, ...pick.shown.slice(shown).map(x => h('div', { role: 'listitem' }, chip(x))));
    pop = popover(more, rest, { label: 'More brands', role: 'dialog', placement: 'bottom-end', cls: 'tb-pop ms-pop', sheetOnPhone: true,
      onClose: () => { pop = null; more.setAttribute('aria-expanded', 'false'); } });
    more.setAttribute('aria-expanded', 'true');
    rest.querySelector('a')?.focus();
  });
  /* never wrap: measure, keep what fits, the rest behind "+N" (again whenever the row changes width) */
  const fit = () => {
    items.forEach(i => { i.hidden = false; });
    moreItem.hidden = false; more.hidden = false;
    /* measured with its widest text ("+" and every brand), inside the list's padding, so "+10" never clips */
    more.textContent = '+' + items.length;
    const cs = typeof getComputedStyle === 'function' && list.isConnected !== false ? getComputedStyle(list) : null;
    const pad = cs ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) : 0;
    const avail = Math.max(0, (list.clientWidth || 0) - pad);
    const n = fitCount(items.map(i => i.offsetWidth || 0), avail, 6, more.offsetWidth || 40);
    shown = n;
    items.forEach((it, i) => { it.hidden = i >= n; });
    more.textContent = '+' + (items.length - n);
    more.setAttribute('aria-label', (items.length - n) + ' more brands');
    more.hidden = n >= items.length; moreItem.hidden = more.hidden;
  };
  swap(el, headEl, list);
  el.hidden = false;
  fit();
  if (el._msRo) el._msRo.disconnect();
  if (typeof ResizeObserver === 'function') { let raf = 0; el._msRo = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); }); el._msRo.observe(el); }
}
