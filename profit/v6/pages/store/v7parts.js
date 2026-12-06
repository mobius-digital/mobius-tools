/* Store pages on the v7 design system (profit/DESIGN.md, kit/V7-PARTS.md): the small helpers the four pages share.
   Formats, the source badge key of a Metric, a tile that opens the metric pop-up, the bucket a range draws at, and the
   table columns every chart's table view uses. No reads and no writes here. */

import { h } from '../../kit/v7-dom.js';
import { numText } from '../../kit/number.js';
import { tile, stateChip, metricPop } from '../../kit/v7.js';
import { bucketize, bucketRatio, bucketLabel, bucketTick } from '../../kit/grain.js';

export const okN = v => v != null && v !== '' && isFinite(+v);
export const money = v => (okN(v) ? numText(+v, 'money').replace(/\.00$/, '') : 'No data');
export const cents = v => (okN(v) ? numText(+v, 'money_precise') : 'No data');
export const count = v => (okN(v) ? Math.round(+v).toLocaleString('en-US') : 'No data');
export const pct = v => (okN(v) ? numText(+v, 'pct') : 'No data');
export const ratio = v => (okN(v) ? numText(+v, 'ratio') : 'No data');
export const short = v => (v >= 1e6 ? '$' + (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : '$' + Math.round(v));
export const shortCount = v => (v >= 1e3 ? (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : String(Math.round(v)));
export const fmtOf = f => (f === 'money' ? money : f === 'money_precise' ? cents : f === 'ratio' ? ratio : f === 'pct' ? pct : count);
export const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;

/** The source badge key of a Metric's source (kit/v7.js SOURCES). */
export function srcKey(source) {
  const id = source && (source.id || source);
  if (!id) return null;
  if (/triple|tw/.test(id)) return 'tw';
  if (/google/.test(id)) return 'google';
  if (/shopify/.test(id)) return 'shopify';
  if (/meta/.test(id)) return 'meta';
  if (/klaviyo/.test(id)) return 'klaviyo';
  return null;
}

/** The words of the compare: 'vs the period before', 'vs last year', 'vs a week back'. */
export function cmpWords(kind) { return kind === 'year' ? 'vs last year' : kind === 'week' ? 'vs a week back' : 'vs the period before'; }
/** A change as an arrow and words. better: 'up' (default) or 'down' (lower is better: refunds, discounts). */
export function changeChip(deltaPct, kind, { better = 'up' } = {}) {
  if (!okN(deltaPct)) return null;
  const d = +deltaPct, flat = Math.abs(d) < 0.005;
  if (flat) return stateChip(null, 'Flat ' + cmpWords(kind));
  const good = better === 'down' ? d < 0 : d > 0;
  return stateChip(good ? 'good' : 'bad', (d > 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(d * 100)) + '% ' + cmpWords(kind));
}

/** The metric pop-up for a Metric: the number, its window, what it is made of, where it came from. */
export function openMetric(m, win, { extra = [], text } = {}) {
  const f = fmtOf(m.format);
  const c = m.compare && okN(m.compare.value) ? m.compare : null;
  const rows = [
    c ? [c.window && c.window.dates ? c.window.dates : 'Before', f(c.value)] : null,
    c && okN(c.deltaPct) ? ['Change', (c.deltaPct >= 0 ? '+' : '') + Math.round(c.deltaPct * 100) + '%'] : null,
    ...extra,
    m.source && m.source.name ? ['From', m.source.name] : null,
  ].filter(Boolean);
  const def = m.definition && (m.definition.formula || m.definition.text);
  return metricPop({ title: m.label, value: f(m.value), win: win.dates, rows, text: text || def || m.definitionText || m.stateNote || null });
}

/** A tile for a Metric: its number, the change as words, its source badge; a press opens the pop-up. */
export function metricTile(m, win, { kind, better, sub, label, cls = '' } = {}) {
  const c = m.compare && okN(m.compare.deltaPct) ? m.compare.deltaPct : null;
  const off = m.state === 'error' || m.state === 'not_connected' || !okN(m.value);
  return tile({ label: label || m.label, value: off ? null : m.value, fmt: fmtOf(m.format), src: srcKey(m.source), cls,
    sub: sub !== undefined ? sub : off ? h('div', { class: 'l7-wn' }, m.stateNote || 'Not in yet') : changeChip(c, kind, { better }),
    onClick: () => openMetric(m, win), aria: (label || m.label) + ', ' + (off ? 'no data' : fmtOf(m.format)(m.value)) + '. Open the details' });
}

/** The bucket a range draws at (DESIGN 5b): up to 60 days by day, up to a year by week, past that by month. */
export const grainOf = days => (days <= 60 ? 'day' : days <= 366 ? 'week' : 'month');
export const grainWord = g => (g === 'day' ? 'day' : g === 'week' ? 'week' : 'month');
/** A Metric's series at a grain, with the compare buckets slot by slot. sum: true adds (sales, orders). */
export function seriesAt(m, g, win) {
  const cw = m.compare && m.compare.window ? m.compare.window : null;
  const bk = bucketize(m.series || [], g, { from: win.from, to: win.to });
  const cb = cw && m.compareSeries ? bucketize(m.compareSeries, g, { from: cw.from, to: cw.to }) : null;
  return { bk, cb, cw };
}
export function ratioAt(num, den, g, win) {
  const cw = num.compare && num.compare.window ? num.compare.window : null;
  const bk = bucketRatio(num.series || [], den.series || [], g, { from: win.from, to: win.to });
  const cb = cw && num.compareSeries && den.compareSeries ? bucketRatio(num.compareSeries, den.compareSeries, g, { from: cw.from, to: cw.to }) : null;
  return { bk, cb, cw };
}
export { bucketLabel, bucketTick };

/** "Week of Nov 16 (5 of 7 days)" for a part bucket. */
export const bucketName = (b, g) => bucketLabel(b, g) + (b && b.full === false && b.days ? ` (${b.days} ${b.days === 1 ? 'day' : 'days'} in range)` : '');
