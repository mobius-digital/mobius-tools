/* The ONE number rule for every number a person reads (Cole, batch 1 review, fix 1). Hero, tiles, the metric panel,
   reports and tables all print through numText or bigNumber, so no part shrinks or lifts a piece of a number.
     money      $1,000 and up: no cents ($10,714). Under $1,000: cents at full size ($35.12, $450.00).
     ratio      always 2 decimals ("2.69x"). In bigNumber the x is about 70% size and the same color as the digits.
     count      whole number with separators (1,039).
     pct        one decimal (12.3%).
   bigNumber puts the app gradient on the WHOLE number (currency sign, digits, decimals and the x), never on part.
     numText(value, format, { cur })        -> string ('No data' when missing)
     numParts(value, format, { cur })       -> { text, main, suffix }  (suffix is the ratio's 'x', else '')
     bigNumber({ value, format, cur, size, label, tone })  -> <span class="bn bn-<size>"> (size hero | panel | tile | stat)
   Compact axis ticks keep fmtValue(v, f, { compact: true }); this file is for the numbers people read. */

import { h } from '../kit.js';
import { fmtValue, money, NONE } from '../fmt.js';

const ok = n => n !== null && n !== undefined && n !== '' && isFinite(+n);

/** The money rule alone: '$10,714' at $1,000 and up, '$35.12' under. */
export function moneyText(v, { cur = 'USD' } = {}) {
  if (!ok(v)) return NONE;
  return money(+v, { cur, cents: Math.abs(+v) < 1000 });
}

/** numText(value, format, { cur }): the string every display number uses. format: money | money_precise | ratio |
    count | pct | (anything else: fmtValue). money_precise follows the same rule (cents only under $1,000). */
export function numText(v, format = 'money', { cur = 'USD' } = {}) {
  if (!ok(v)) return NONE;
  if (format === 'money' || format === 'money_precise') return moneyText(v, { cur });
  if (format === 'ratio') return (+v).toFixed(2) + 'x';
  return fmtValue(v, format, { cur });
}

/** numParts: the text split only where the x suffix starts (the one part allowed a smaller size). */
export function numParts(v, format = 'money', o = {}) {
  const text = numText(v, format, o);
  if (text === NONE) return { text, main: text, suffix: '' };
  if (format === 'ratio' && text.endsWith('x')) return { text, main: text.slice(0, -1), suffix: 'x' };
  return { text, main: text, suffix: '' };
}

/** bigNumber({ value, format, cur, size, label, tone }): the big number. The gradient is on the whole span; the x of
    a ratio is ~70% size in the same color. tone 'muted' (a closed or stale view) drops the gradient for ink.
    The accessible name is the plain text (with the label in front when given). */
export function bigNumber(o = {}) {
  const f = o.format || 'money', size = o.size || 'hero';
  const p = numParts(o.value, f, { cur: o.cur });
  if (p.text === NONE) return h('span', { class: `bn bn-${size} none` }, o.none || 'No data');
  return h('span', { class: `bn bn-${size} num${o.tone ? ' ' + o.tone : ''}`, role: 'text', 'aria-label': (o.label ? o.label + ' ' : '') + p.text },
    h('span', { class: 'bn-m', 'aria-hidden': 'true' }, p.main), p.suffix ? h('span', { class: 'bn-x', 'aria-hidden': 'true' }, p.suffix) : null);
}
