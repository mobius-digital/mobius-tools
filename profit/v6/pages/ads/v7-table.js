/* v7 campaign tables (the plan, step 3, the new look only): the cells. Triple Whale's plain table: numbers only, the
   goal read as text on the number, an on or off switch and an inline daily budget. Nothing here draws a bar, a goal
   tick or a sparkline (tests/v7tables.mjs reads this file). The writes are v7-write.js; the pure rules v7-model.js.
     v7Styles()                     the styles, every rule under :root[data-look="v7"] (v6 never sees them)
     goalNum(text, tone)            a number with its goal read: muted ink + the word "under" or "over", never color alone
     onOff({ on, name, onToggle })  the row switch; onToggle(next) -> Promise<boolean> (false puts it back)
     budgetCell({ value, ... })     the budget: click, type, Enter checks, a confirm for a big or flagged step, Escape cancels
     platformCount(main, { ... })   the platform's own count under the credited one, muted ("Meta 318"), only when the
                                    read carries it (Hyros: "Meta 322 vs Hyros 460"; the All channels tab's pattern) */

import { h, ic, addStyles, toast, tooltip } from '../../kit.js';
import { popover } from '../../kit/overlay.js';
import { columnText } from '../../kit/number.js';
import { budgetStep, budgetText } from './v7-model.js';

const R = ':root[data-look="v7"]';
const CSS = `
${R} .v7-row { display: flex; align-items: center; gap: 10px; min-width: 0; }
@media (max-width: 767px) { ${R} .v7-row { gap: 8px; } ${R} .ads .tbl:has(.v7-row) .stick { width: min(52vw, 200px) !important; min-width: min(52vw, 200px) !important; max-width: min(52vw, 200px); } }
${R} .v7-row > .c-nm { flex: 1 1 auto; min-width: 0; }
/* the name opens a drill-in on the Meta tree only (Google rows have none, so no pointer or underline there) */
${R} .ads-tree .tbl tbody tr:not(.muted) .c-nmt { transition: color 120ms ease; }
@media (hover: hover) and (pointer: fine) {
  ${R} .ads-tree .tbl tbody tr:not(.muted):hover .c-nmt { color: var(--brand-ink); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
}
${R} .ads-tree .tbl tbody tr:not(.muted) { cursor: pointer; }
/* a paused row is quiet: its words and numbers step back, the switch stays readable */
${R} .tbl tr.v7-off > th .c-nmt, ${R} .tbl tr.v7-off > td { color: var(--muted); }
${R} .tbl tr.v7-off .v7-g.under { color: var(--muted); }
/* the goal read: the number in the bad ink and a small word beside it; on goal reads as plain ink (calm) */
${R} .v7-g { display: inline-flex; align-items: baseline; gap: 5px; font-variant-numeric: tabular-nums; }
${R} .v7-g.under { color: var(--bad); }
/* with a compare on, the kit stacks a cell's children as blocks; the goal number keeps its word beside it */
${R} .tbl.cmp td.num > .v7-g { display: inline-flex; }
${R} .v7-g small { margin-left: 4px; font-size: 10.5px; font-weight: 600; letter-spacing: .01em; color: var(--muted); }
/* the platform's own count under ours: same column edge, smaller and muted, so the credited number still leads */
${R} .v7-pc { display: inline-grid; justify-items: end; gap: 1px; font-variant-numeric: tabular-nums; cursor: help; }
${R} .v7-pc small { font-size: 11px; line-height: 1.2; font-weight: 500; color: var(--muted); white-space: nowrap; }
${R} .tbl tr.v7-off .v7-pc small { color: var(--faint); }

/* the switch: 30 by 18, the thumb slides, a press gives a little */
.v7-sw { position: relative; flex: none; width: 30px; height: 18px; padding: 0; border: 0; border-radius: 999px; cursor: pointer;
  background: var(--line-strong); transition: background-color 160ms ease, transform 160ms var(--ease-out), opacity 160ms ease; }
.v7-sw::before { content: ''; position: absolute; inset: -13px -8px; }
.v7-sw i { position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: #fff;
  box-shadow: 0 1px 2px rgba(0,0,0,.22); transition: transform 180ms var(--ease-out); }
.v7-sw[aria-checked="true"] { background: var(--ink); }  /* on is ink, never ember: ember is the brand, not a state (DESIGN 9.1) */
.v7-sw[aria-checked="true"] i { background: var(--surface); }
.v7-sw[aria-checked="true"] i { transform: translateX(12px); }
.v7-sw:active { transform: scale(.94); }
.v7-sw:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
.v7-sw[aria-busy="true"] { opacity: .55; pointer-events: none; }
.v7-sw:disabled { cursor: not-allowed; opacity: .4; }
@media (prefers-reduced-motion: reduce) { .v7-sw, .v7-sw i { transition: none; } }

/* the budget: reads as the number until it is pressed */
.v7-bud { display: inline-flex; align-items: center; justify-content: flex-end; min-height: 30px; margin: -5px -8px; padding: 0 8px; border: 0; border-radius: 8px;
  background: transparent; color: inherit; font: inherit; font-variant-numeric: tabular-nums; cursor: text;
  box-shadow: inset 0 -1px 0 transparent; transition: background-color 120ms ease, box-shadow 120ms ease; }
@media (hover: hover) and (pointer: fine) { .v7-bud:hover { background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line-strong); } }
/* the edit affordance (audit 12-06): a quiet pencil beside the number always, a 1px edge on hover and focus */
.v7-bud { gap: 5px; }
.v7-bpen { width: 13px; height: 13px; flex: none; color: var(--muted); opacity: .7; transition: opacity 120ms ease, color 120ms ease; }
@media (hover: hover) and (pointer: fine) { .v7-bud:hover .v7-bpen { opacity: 1; color: var(--ink); } }
.v7-bud:focus-visible .v7-bpen { opacity: 1; color: var(--ink); }
.v7-bud:focus-visible { outline: 2px solid var(--focus); outline-offset: 1px; }
.v7-bin { display: inline-flex; align-items: center; justify-content: flex-end; gap: 6px; }
.v7-bin input { width: 92px; height: 30px; margin: -5px -8px -5px 0; padding: 0 8px; box-sizing: border-box; text-align: right; font: inherit; font-size: 14px; font-variant-numeric: tabular-nums;
  color: var(--ink); background: var(--surface); border: 1px solid var(--line-strong); border-radius: 8px; }
.v7-bin input:focus { outline: 2px solid var(--focus); outline-offset: 0; border-color: transparent; }
.v7-bin input[aria-invalid="true"] { outline-color: var(--bad); }
.v7-bin input:disabled { color: var(--muted); background: var(--surface-2); }
.v7-bhint { font-size: 11px; color: var(--muted); white-space: nowrap; }
@media (max-width: 767px) { .v7-bin input { font-size: 16px; width: 96px; } }

/* the confirm under a big or flagged budget step */
.v7-cf { display: grid; gap: 10px; padding: 14px; width: min(340px, calc(100vw - 32px)); box-sizing: border-box; }
.v7-cf b { font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; }
.v7-cf b span { color: var(--muted); font-weight: 500; }
.v7-cf p { margin: 0; font-size: 13px; line-height: 1.45; color: var(--ink-2); }
.v7-cf p.bad { color: var(--bad); }
.v7-cf .row { display: flex; justify-content: flex-end; gap: 8px; }
.v7-cf .btn.v7-red { background: var(--bad); border-color: var(--bad); color: #fff; }
`;
export const v7Styles = () => addStyles('v7-tables-css', CSS);

/** A number with its goal read. tone 'under': bad ink and the word; anything else plain. */
export function goalNum(text, { tone = null, word = null } = {}) {
  return h('span', { class: 'v7-g' + (tone === 'under' ? ' under' : '') }, h('span', null, text), tone === 'under' && word ? h('small', null, word) : null);
}

/** The platform's own count under the credited number. count null (the read does not carry it): the number alone,
    never a made up count. platform: 'Meta'; credited: who credited the main number ('Triple Whale'). */
export function platformCount(main, { platform, count, countText, mainText, credited }) {
  if (count == null) return h('span', null, main);
  v7Styles();
  const s = h('span', { class: 'v7-pc', tabindex: '0', 'aria-label': `${mainText} by ${credited}, ${platform} says ${countText}` },
    h('span', null, main), h('small', { 'aria-hidden': 'true' }, platform + ' ' + countText));
  tooltip(s, `${platform} says ${countText}, ${credited} ${mainText}`);
  return s;
}

/** The row switch. onToggle(next) -> Promise<boolean>: false (refused, sent to the sheet, failed) puts it back. */
export function onOff({ on, name, level = 'campaign', disabled = false, onToggle }) {
  v7Styles();
  const b = h('button', { type: 'button', class: 'v7-sw', role: 'switch', 'aria-checked': String(!!on), 'aria-label': (on ? 'On: ' : 'Off: ') + level + ' ' + (name || '') + '. Press to turn ' + (on ? 'off' : 'on'), title: on ? 'On. Turn off' : 'Off. Turn on' }, h('i', { 'aria-hidden': 'true' }));
  if (disabled) b.disabled = true;
  b.addEventListener('click', async e => {
    e.stopPropagation();
    if (b.getAttribute('aria-busy') === 'true') return;
    const now = b.getAttribute('aria-checked') === 'true';
    b.setAttribute('aria-checked', String(!now)); b.setAttribute('aria-busy', 'true');
    let ok = false;
    try { ok = await onToggle(!now); } catch { ok = false; }
    if (!b.isConnected) return;
    b.removeAttribute('aria-busy');
    if (!ok) b.setAttribute('aria-checked', String(now));
  });
  return b;
}

/** The inline daily budget. check(amount) -> Promise<{ error } | { lines: [{ tone, text }], big, commit() }>: the dry run
    and the warnings; commit() -> Promise<boolean> makes the write (the page redraws the row on success).
    whole: true (whole dollars), false (the column rule), or 'cents' (2026-12-02, Google: $171.50 in the cell and the
    confirm, whole dollars only when the budget is whole). */
export function budgetCell({ value, cur, whole = false, name = '', check }) {
  v7Styles();
  const box = h('span', { class: 'v7-bwrap' });
  const text = () => (whole === 'cents' ? budgetText(value, cur) : columnText(value, 'money', { cur, whole }));
  const rest = () => {
    const b = h('button', { type: 'button', class: 'v7-bud num', 'aria-label': 'Daily budget ' + text() + (name ? ' on ' + name : '') + '. Change it', title: 'Change the daily budget' }, h('span', null, text()), ic('edit', 'v7-bpen'));
    b.addEventListener('click', e => { e.stopPropagation(); edit(); });
    box.replaceChildren(b);
    return b;
  };
  let busy = false, pop = null;
  function edit() {
    const inp = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'New daily budget' + (name ? ' for ' + name : '') + ', Enter to save, Escape to cancel', value: String(Math.round(+value * 100) / 100) });
    const hint = h('span', { class: 'v7-bhint', 'aria-live': 'polite' }, '');
    box.replaceChildren(h('span', { class: 'v7-bin' }, hint, inp));
    const cancel = () => { if (pop) { pop.close(); pop = null; } busy = false; rest().focus(); };
    inp.addEventListener('click', e => e.stopPropagation());
    inp.addEventListener('input', () => { inp.removeAttribute('aria-invalid'); const s = budgetStep(value, inp.value); hint.textContent = s.invalid || s.same ? '' : s.pct; });
    inp.addEventListener('keydown', async e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); cancel(); return; }
      if (e.key !== 'Enter' || busy) return;
      e.preventDefault();
      const s = budgetStep(value, inp.value);
      if (s.invalid) { inp.setAttribute('aria-invalid', 'true'); hint.textContent = 'Type an amount'; return; }
      if (s.same) { cancel(); return; }
      busy = true; inp.disabled = true; hint.textContent = 'Checking';
      const r = await check(s.amount).catch(err => ({ error: (err && err.message) || 'It did not answer.' }));
      if (!box.isConnected) return;
      if (r.error) { busy = false; toast(r.error, { tone: 'bad', ms: 8000 }); cancel(); return; }
      const go = async () => { hint.textContent = 'Saving'; const ok = await r.commit().catch(() => false); busy = false; if (!ok && box.isConnected) cancel(); };
      if (!r.big && !(r.lines || []).length) { go(); return; }
      /* a step over 50% or a house rule says so first; nothing is sent until Set */
      hint.textContent = s.pct;
      const fmt = v => (whole === 'cents' ? budgetText(v, cur) : columnText(v, 'money', { cur, whole: true }));
      const set = h('button', { type: 'button', class: 'btn md primary' + (r.big ? ' v7-red' : '') }, 'Set ' + fmt(s.amount) + ' a day');
      const no = h('button', { type: 'button', class: 'btn md secondary' }, 'Cancel');
      const body = h('div', { class: 'v7-cf' },
        h('b', null, fmt(value), h('span', null, ' to '), fmt(s.amount), h('span', null, ' a day, ' + s.pct)),
        ...(r.lines || []).map(l => h('p', { class: l.tone === 'bad' ? 'bad' : '' }, l.text)),
        h('div', { class: 'row' }, no, set));
      let settled = false;
      pop = popover(inp, body, { label: 'Confirm the new budget', placement: 'bottom-end', sheetOnPhone: true, onClose: () => { pop = null; if (!settled) cancel(); } });
      /* Cancel closes the confirm; its onClose puts the number back (once) */
      no.addEventListener('click', () => { if (settled) return; if (pop) pop.close(); else cancel(); });
      /* one write per confirm: a second click on Set (a double click) does nothing */
      set.addEventListener('click', () => { if (settled) return; settled = true; set.disabled = true; no.disabled = true; if (pop) { pop.close(); pop = null; } go(); });
      setTimeout(() => { try { set.focus(); } catch {} }, 30);
    });
    inp.addEventListener('blur', () => { setTimeout(() => { if (!busy && !pop && box.isConnected && box.contains(inp)) cancel(); }, 120); });
    setTimeout(() => { try { inp.focus(); inp.select(); } catch {} }, 0);
  }
  rest();
  return box;
}
