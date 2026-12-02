/* The shared KPI tile (Home, Ads, Reports, the metric pages): the name with its source logo, the change chip, the
   whole number, the compare line, the trend at the page grain and the source line. One tile everywhere.
     Change chip colors carry meaning (rule 3: red and green only on change chips and status words): green when the
     move is good for that metric, red when it is bad, gray when the metric has no good direction. Spend has none
     (up is not "good"); CPA and Cost per new customer are better down.
     Trend (Cole 11-29, unchanged): one day -> by hour for a metric read by the hour (Store sales, Ad spend, Store
     MER), else the last 7 days by day with LAST7_CAPTION; 2 to 31 days -> by day; longer -> the page grain.

     HOURLY_KEYS, LAST7_CAPTION
     trendKind({ key, oneDay, grain })            -> 'hour' | 'last7' | 'day' | 'grain'
     betterOf(key)                                -> 'up' | 'down' | null (from defs.js CATALOG, plus the rule 1 keys)
     changeTone(key, change)                      -> 'good' | 'bad' | 'flat'
     changeChip({ key, change, value, prev, label })   -> the chip (kit/blocks.js deltaChip) with the meaning color
     kpiTile({ key, label, logo, value, format, cur, change, chip, cmp, chart, trend, foot, state, goal, size, dataset })
       none: the words a missing value reads (default 'No data'), for a value that is missing for a known reason.
       cmp: the compare line, words or a node (the Net profit tile's "Before fixed costs" with its Costs link).
       definition: { definition, formula } for the v7 hover, when the tile's key reads one other than its catalog entry.
       -> <div class="ht"> ; chart: a node the page drew (its own trend), or trend: { series: [values], labels,
          ghost, ghostLabel, format, goal, goalLabel } for the plain spark */

import { h, ic, svgNode, srcIcon, tooltip } from '../kit.js';
import { isV7 } from '../look.js';
import { bigNumber } from './number.js';
import { deltaChip } from './blocks.js';
import { spark, sparkFit } from './ember.js';
import { goalStatus } from './ember.js';
import { CATALOG, PROFIT_CATALOG } from '../defs.js';

/** The metrics with an hourly read: the live and stored day carry store sales and ad spend by hour, so these two
    and their ratio (Store MER) trend by the hour on a one day range. Every other metric has no hourly read. */
export const HOURLY_KEYS = Object.freeze(['store_sales', 'ad_spend', 'store_mer']);
/** The caption a one day tile with no hourly read carries (it falls back to the last 7 days by day). */
export const LAST7_CAPTION = 'Last 7 days, by day';

/** What a tile's trend line is: 'hour' (one day, a metric read by the hour), 'last7' (one day, no hourly read: the
    last 7 days by day, said in the caption), 'grain' (a week or month page grain: buckets), 'day' (by day). */
export function trendKind({ key, oneDay, grain }) {
  if (oneDay) return HOURLY_KEYS.includes(key) ? 'hour' : 'last7';
  return grain === 'week' || grain === 'month' ? 'grain' : 'day';
}

/* rule 1 keys that are not catalog metrics yet, with their direction */
const EXTRA_BETTER = { cpa: 'down', roas: 'up', sales: 'up', ltv: 'up', repeat_rate: 'up', profit_after_ads: 'up', spend: null };
/** Which way is good for a metric key: 'up', 'down' or null (no good direction: spend). Platform keys read their
    kind (meta_cpa -> cpa). */
export function betterOf(key) {
  if (!key) return null;
  if (CATALOG[key]) return CATALOG[key].better;
  if (PROFIT_CATALOG[key]) return PROFIT_CATALOG[key].better;
  if (key in EXTRA_BETTER) return EXTRA_BETTER[key];
  const kind = String(key).replace(/^(meta|google|tiktok|snapchat|youtube|amazon)_/, '');
  if (/spend$/.test(kind)) return null;
  if (kind in EXTRA_BETTER) return EXTRA_BETTER[kind];
  return CATALOG[kind] ? CATALOG[kind].better : null;
}
/** The meaning of a change for a metric: 'good' (green), 'bad' (red) or 'flat' (gray: no good direction, or under
    half a percent). */
export function changeTone(key, change) {
  if (change == null || !isFinite(change) || Math.abs(change) < 0.005) return 'flat';
  const b = typeof key === 'object' && key ? key.better : betterOf(key);
  if (b !== 'up' && b !== 'down') return 'flat';
  return (change > 0) === (b === 'up') ? 'good' : 'bad';
}
/** The change chip with its meaning color: changeChip({ key: 'cac', change: 0.12, label: 'vs Sat, Nov 21' }). */
export function changeChip({ key, better, change, value, prev, label } = {}) {
  const b = better !== undefined ? better : betterOf(key);
  return deltaChip({ change, value, prev, good: b == null ? null : b !== 'down', label });
}

/* the source icon: focusable, its tooltip says where the number comes from and how it is worked out (o.source: the
   metric's Source with its note; o.logo: just the id) */
const logoOf = (o, size = 14) => (o.logo || o.source ? srcIcon(o.source && o.source.id ? o.source : o.logo, { size, key: o.key, formula: o.formula, tip: o.sourceTip }) : null);

/** kpiTile(o): the one tile. state: 'ok' | 'not_connected' | 'error'. goal: a number; a value on the wrong side of
    it reads "under goal" in words ("over goal" with an up arrow for a lower-is-better metric: CPA, cost per new customer) and the number drops the orange (tone muted). size 'l' | 'wide' draws big. */
export function kpiTile(o = {}) {
  const st = o.state || 'ok';
  const better = o.better !== undefined ? o.better : betterOf(o.key);
  const live = st === 'ok' || st === 'stale' || st === 'partial_day';
  const chip = o.chip !== undefined ? o.chip : live && o.change != null ? changeChip({ key: o.key, better, change: o.change, label: o.changeLabel }) : null;
  const goal = o.goal != null && isFinite(+o.goal) ? +o.goal : null;
  const status = o.status !== undefined ? o.status : live && o.value != null && goal != null ? goalStatus(o.value, goal, better === 'down' ? 'down' : 'up') : null;
  const big = o.size === 'l' || o.size === 'wide';
  const lab = h('span', { class: 'ht-l' }, o.label);
  /* v7: the name explains itself on hover, the way Triple Whale's tiles do: what it is, then the equation */
  const def = isV7() && o.key ? o.definition || CATALOG[o.key] || PROFIT_CATALOG[o.key] || null : null;
  if (def && (def.definition || def.formula)) { lab.classList.add('ht-l-def'); lab.tabIndex = 0; tooltip(lab, () => [h('b', null, o.label), def.definition ? h('span', null, def.definition) : null, def.formula ? h('span', { class: 'tip-eq' }, o.label + ' = ' + def.formula) : null].filter(Boolean)); }
  const head = h('div', { class: 'ht-h' }, logoOf(o), lab, h('span', { class: 'sp' }), chip);
  let val;
  if (st === 'not_connected') val = h('div', { class: 'ht-v' }, h('span', { class: 'hm-off' }, ic('plug'), 'Not connected', o.connectHref !== false ? h('a', { class: 'hm-conn', href: o.connectHref || '#/settings/connections' }, 'Connect') : null));
  else if (st === 'error') val = h('div', { class: 'ht-v' }, h('span', { class: 'hm-off' }, ic('alert'), o.errorText || 'Could not load'));
  else val = h('div', { class: 'ht-v' }, bigNumber({ value: o.value, format: o.format, cur: o.cur, size: 'tile', label: o.label, tone: status === 'under' ? 'muted' : null, none: o.none }),
    status === 'under' ? (better === 'down' ? h('span', { class: 'hm-under' }, ic('arrow-up'), 'over goal') : h('span', { class: 'hm-under' }, ic('arrow-down'), 'under goal')) : null);
  let chart = o.chart || null;
  if (!chart && live && o.trend && (o.trend.series || []).filter(v => v != null).length > 1) {
    const t = o.trend;
    const draw = width => spark(t.series, { labels: t.labels || t.series.map((_, i) => String(i + 1)), ghost: t.ghost || null, ghostLabel: t.ghostLabel, goal: t.goal, goalLabel: t.goalLabel, format: t.format || o.format, width, height: 52, label: o.label + (t.caption ? ', ' + t.caption.toLowerCase() : '') });
    chart = sparkFit(draw);
  }
  const foot = o.foot || '';
  return h('div', { class: 'ht' + (status === 'under' ? ' miss' : '') + (st === 'error' ? ' err' : '') + (big ? ' ht-big' : ''), dataset: { key: o.key || '', trend: o.trendKind || 'none', ...(o.dataset || {}) } },
    head, val, h('p', { class: 'ht-cmp num', title: typeof o.cmp === 'string' ? o.cmp || null : null }, o.cmp || ' '),
    chart ? h('div', { class: 'ht-c' + (big ? ' big' : '') }, chart) : null,
    h('p', { class: 'ht-f', title: foot || null }, foot));
}
