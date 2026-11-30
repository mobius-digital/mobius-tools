/* The ONE number rule for every number a person reads (Cole, batch 1 review, fix 1). Hero, tiles, the metric panel,
   reports and tables all print through numText or bigNumber, so no part shrinks or lifts a piece of a number.
     money      $1,000 and up: no cents ($10,714). Under $1,000: cents at full size ($35.12, $450.00).
     ratio      always 2 decimals ("2.69x"). In bigNumber the x is full size (rule 5) and the same color as the digits.
     count      whole number with separators (1,039).
     pct        one decimal (12.3%).
   bigNumber puts the app gradient on the WHOLE number (currency sign, digits, decimals and the x), never on part.
     numText(value, format, { cur })        -> string ('No data' when missing)
     numParts(value, format, { cur })       -> { text, main, suffix }  (suffix is the ratio's 'x', else '')
     bigNumber({ value, format, cur, size, label, tone })  -> <span class="bn bn-<size>"> (size hero | panel | tile | stat)
   Columns (section rule 5): any column holding $1,000 or more is whole dollars all the way down.
     wholeColumn(values, format)            -> true when a money column must drop cents on every row
     columnText(value, format, { whole, cur }) -> the cell string under that rule
     columnFormatter(values, format, { cur }) -> v => string for one column
   Rate changes are in points: pointsText(0.012) '+1.2 pts' (a share minus a share), never a percent of a percent.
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

const MONEY_F = ['money', 'money_precise'];
/** True when a money column holds $1,000 or more anywhere: then every row prints whole dollars (rule 5). */
export function wholeColumn(values, format = 'money') {
  if (!MONEY_F.includes(format)) return false;
  return (values || []).some(v => ok(v) && Math.abs(+v) >= 1000);
}
/** One cell under the column rule. whole: the column's wholeColumn answer. */
export function columnText(v, format = 'money', { whole = false, cur = 'USD' } = {}) {
  if (!ok(v)) return NONE;
  if (MONEY_F.includes(format) && whole) return money(+v, { cur, cents: false });
  return numText(v, format, { cur });
}
/** A formatter for one column: columnFormatter(rows.map(r => r.spend), 'money')(12.5) -> '$13' when the column
    also holds $1,000 or more. */
export function columnFormatter(values, format = 'money', { cur = 'USD' } = {}) {
  const whole = wholeColumn(values, format);
  return v => columnText(v, format, { whole, cur });
}
/** A rate change in points (rule 5): pointsText(0.0123) '+1.2 pts', pointsText(-0.004) '−0.4 pts', 0 '0 pts'. */
export function pointsText(delta, { digits = 1 } = {}) {
  if (!ok(delta)) return NONE;
  const p = +(+delta * 100).toFixed(digits);
  if (p === 0) return '0 pts';
  return (p > 0 ? '+' : '−') + Math.abs(p).toFixed(digits) + ' pts';
}

/** numParts: the text split where the x suffix starts (printed at full size, rule 5). */
export function numParts(v, format = 'money', o = {}) {
  const text = numText(v, format, o);
  if (text === NONE) return { text, main: text, suffix: '' };
  if (format === 'ratio' && text.endsWith('x')) return { text, main: text.slice(0, -1), suffix: 'x' };
  return { text, main: text, suffix: '' };
}

/** bigNumber({ value, format, cur, size, label, tone }): the big number. The gradient is on the whole span; the x of
    a ratio is full size in the same color (rule 5). tone 'muted' (a closed or stale view) drops the gradient for ink.
    The accessible name is the plain text (with the label in front when given). */
export function bigNumber(o = {}) {
  const f = o.format || 'money', size = o.size || 'hero';
  const p = numParts(o.value, f, { cur: o.cur });
  if (p.text === NONE) return h('span', { class: `bn bn-${size} none` }, o.none || 'No data');
  return h('span', { class: `bn bn-${size} num${o.tone ? ' ' + o.tone : ''}`, role: 'text', 'aria-label': (o.label ? o.label + ' ' : '') + p.text },
    h('span', { class: 'bn-m', 'aria-hidden': 'true' }, p.main), p.suffix ? h('span', { class: 'bn-x', 'aria-hidden': 'true' }, p.suffix) : null);
}
