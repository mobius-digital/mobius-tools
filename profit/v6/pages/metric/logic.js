/* The metric panel's pure parts: which metric is which, the tabs it gets, the goal sentence, the comparison rows,
   the breakdown Change column, the orders strip and the CSV. No DOM, no network: tests/metric-panel.mjs runs it.
   Every number here is placed or labeled, never worked out from scratch, except where noted (Change = now minus
   then on a breakdown row, and days from click to order), which the metrics layer does not hand over yet. */

import { CATALOG } from '../../defs.js';
import { fmtValue } from '../../fmt.js';

const PLAT = { meta: 'Meta', google: 'Google', tiktok: 'TikTok' };

/** What the panel knows about a key: its group, platform, the two parts of a ratio, the breakdowns it can serve. */
export function infoFor(key) {
  const k = String(key || '');
  const p = /^(meta|google|tiktok)_(spend|sales|roas|cpa)$/.exec(k);
  if (p) {
    const [, platform, kind] = p;
    if (kind === 'spend') return { key: k, group: 'spend', platform, kind, parts: null, breakdowns: ['campaign'], attributed: false };
    const parts = kind === 'roas' ? [platform + '_sales', platform + '_spend'] : kind === 'cpa' ? [platform + '_spend', null] : null;
    return { key: k, group: 'attributed', platform, kind, parts, breakdowns: ['campaign', 'adset', 'ad'], attributed: true };
  }
  switch (k) {
    case 'store_sales': return { key: k, group: 'store', parts: null, breakdowns: [], attributed: false, waterfall: true };
    case 'orders': return { key: k, group: 'store', parts: null, breakdowns: ['newret'], attributed: false };
    case 'new_customers': return { key: k, group: 'store', parts: null, breakdowns: [], attributed: false };
    case 'aov': return { key: k, group: 'ratio', parts: ['store_sales', 'orders'], breakdowns: [], attributed: false };
    case 'ad_spend': return { key: k, group: 'spend', parts: null, breakdowns: ['platform', 'campaign'], attributed: false };
    case 'store_mer': return { key: k, group: 'ratio', parts: ['store_sales', 'ad_spend'], breakdowns: ['platform', 'campaign'], attributed: false };
    case 'new_customer_mer': return { key: k, group: 'ratio', parts: [null, 'ad_spend'], breakdowns: ['platform', 'campaign'], attributed: false };
    case 'cac': return { key: k, group: 'ratio', parts: ['ad_spend', 'new_customers'], breakdowns: ['platform', 'campaign'], attributed: false };
    default: return null;
  }
}
/** Keys the panel opens. A key not here is not a metric panel (the address may carry another page's panel). */
export const isMetricKey = key => !!infoFor(key);
export const PLATFORM_NAME = PLAT;

/** The tabs, in order. Orders only where a list of orders sits behind the number (attributed metrics). */
export function tabsFor(info) {
  const t = [{ id: 'bars', label: 'Bars' }, { id: 'comparison', label: 'Comparison' }, { id: 'breakdown', label: 'Breakdown' }];
  if (info && info.attributed) t.push({ id: 'orders', label: 'Orders' });
  return t;
}

/** The compare choices the metrics layer serves: none, previous, year. For a one day window today, previous reads
    "Same hours yesterday". */
export function compareOptions(win) {
  const today = win && win.preset === 'today';
  return [
    { value: 'none', label: 'No compare' },
    { value: 'previous', label: today ? 'Same hours yesterday' : 'Previous period' },
    { value: 'week', label: today ? 'Same hours last week' : 'A week back' },
    { value: 'year', label: 'Previous year' },
  ];
}
export const COMPARE_IDS = ['none', 'previous', 'week', 'year'];
export const okCompare = v => (COMPARE_IDS.includes(v) ? v : 'previous');

/** Good direction for a key: 'up', 'down' or null (spend). */
export const betterOf = key => (CATALOG[key] ? CATALOG[key].better : null);
/** deltaChip's good flag: true when up is good, false when down is good, null for neutral. */
export const goodFlag = key => { const b = betterOf(key); return b === 'up' ? true : b === 'down' ? false : null; };

/** The goal sentence under the bullet. Up metrics: "82% of goal, $4,120 to go" or "$420 over goal"; a ratio over its
    goal says both numbers and the gap, never one ratio minus another with an x ("64.54x against a 2.50x goal
    (+62.04)"). Cost metrics: "Under goal by $3.10, better" or "Over goal by $3.10, worse". null when there is no
    goal or no value. */
export function goalText(value, goal, key, format) {
  if (value == null || goal == null || !isFinite(value) || !isFinite(goal) || goal === 0) return null;
  const f = format || (CATALOG[key] || {}).format || 'count';
  const gap = Math.abs(value - goal);
  const g = fmtValue(gap, f);
  if (betterOf(key) === 'down') return value <= goal ? `Under goal by ${g}, better` : `Over goal by ${g}, worse`;
  if (f === 'ratio') {
    const d = (Math.round(gap * 100) / 100).toFixed(2);
    if (value >= goal) return `${fmtValue(value, f)} against a ${fmtValue(goal, f)} goal (+${d})`;
    return `${Math.round((value / goal) * 100)}% of goal, ${d} to go`;
  }
  if (value >= goal) return `${g} over goal`;
  return `${Math.round((value / goal) * 100)}% of goal, ${g} to go`;
}
/** A value far past its goal (over 3 times an up goal, or under a third of a cost goal) is worth a second look at
    the data before anyone celebrates. */
export function farFromGoal(value, goal, key) {
  if (value == null || goal == null || !(goal > 0) || !(value > 0)) return false;
  return betterOf(key) === 'down' ? value < goal / 3 : value / goal > 3;
}
/** The bullet's scale: a round top above the value, the goal and the break-even, capped at about twice the goal
    (or break-even) so the goal tick never crushes against the left edge. over: the value is past the top and the
    bar ends in an arrow with the value printed. */
export function bulletScale(value, goal, breakEven, format) {
  const v = +value || 0, mark = Math.max(+goal || 0, +breakEven || 0);
  const cap = mark > 0 ? mark * 2 : Infinity;
  const top = Math.min(Math.max(v, mark) * 1.2, cap);
  if (!(top > 0)) return { max: 1, over: false };
  let max;
  if (format === 'ratio') max = top >= 2 ? Math.ceil(top) : Math.ceil(top * 2) / 2;
  else { const p = 10 ** Math.floor(Math.log10(top)); max = Math.ceil(top / p) * p; }
  return { max, over: v > max };
}
/** The scale's top only (older callers). */
export const bulletMax = (value, goal, format, breakEven) => bulletScale(value, goal, breakEven, format).max;

/** Day by day now and then, lined up by position (the compare window has the same length). The footer is the
    Metric's own value and compare value, never a sum of the rows (a ratio is not a sum). */
export function comparisonRows(series, compareSeries) {
  const S = series || [], C = compareSeries || [];
  const n = Math.max(S.length, C.length);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const a = S[i] || null, b = C[i] || null;
    const now = a && a.value != null ? +a.value : null, then = b && b.value != null ? +b.value : null;
    rows.push({ date: a ? a.date : null, thenDate: b ? b.date : null, now, then, change: now != null && then != null ? Math.round((now - then) * 100) / 100 : null });
  }
  return rows;
}
/** The widest change in rows, for the gap bars. */
export const maxAbs = (rows, k = 'change') => Math.max(0, ...rows.map(r => Math.abs(+r[k] || 0)));

/** A sum breakdown's rows with the compare window's rows matched by id: { id, label, value, then, change, share,
    negative, children }. A row only in the compare window shows now as null. With both windows summing to their
    totals, the Change column sums to the header change. Signed: a minus row (discounts) counts against. */
export function withThen(rowsNow, rowsThen, { whole = true } = {}) {
  const thenBy = new Map((rowsThen || []).map(r => [String(r.id), r]));
  const seen = new Set();
  const sign = r => (r && r.negative ? -1 : 1);
  /* a row missing from the compare read is zero only when that read is whole (its rows land on its total) */
  const miss = rowsThen && whole ? 0 : null;
  const out = (rowsNow || []).map(r => {
    const t = thenBy.get(String(r.id)); seen.add(String(r.id));
    const now = r.value == null ? null : sign(r) * r.value, then = t && t.value != null ? sign(t) * t.value : miss;
    return { ...r, then: rowsThen ? (t ? t.value : miss) : null, change: rowsThen && now != null && then != null ? Math.round((now - then) * 100) / 100 : null,
      children: r.children ? withThen(r.children, t && t.children ? t.children : rowsThen && whole ? [] : null, { whole: whole && !!(t && t.children) }) : null };
  });
  for (const t of rowsThen || []) if (!seen.has(String(t.id)) && t.value) out.push({ ...t, value: null, share: null, then: t.value, change: Math.round(-sign(t) * t.value * 100) / 100, children: null });
  return out;
}
/** The rows' signed sum (a minus row counts against), to check the total row. */
export const signedSum = rows => Math.round((rows || []).reduce((t, r) => t + (r.value == null ? 0 : r.negative ? -r.value : +r.value), 0) * 100) / 100;
/** Does the Change column add up to the header change? */
export function changeAddsUp(rows, headerChange, tol = 0.5) {
  if (headerChange == null) return null;
  const sum = (rows || []).reduce((t, r) => t + (+r.change || 0), 0);
  return Math.abs(sum - headerChange) <= tol;
}

/** Flatten a tree to one level: 'campaign' keeps the top, 'adset' the second, 'ad' the third. Each row keeps the
    name of its parent for a quiet second line. */
export function flattenTo(rows, depth) {
  const out = [];
  const walk = (list, d, parent) => (list || []).forEach(r => { if (d === depth) out.push({ ...r, parent, children: null }); else walk(r.children, d + 1, r.name || r.label); });
  walk(rows, 0, null);
  return out;
}
export const DEPTH = { campaign: 0, platform: 0, adset: 1, ad: 2 };

/** Days from the click to the order, in bands: same day, 1 to 7, 8 to 30, 31 to 90, 90+ (Triple Whale credits
    clicks from long ago, so the old end needs room). Orders with no click date are counted apart. */
export const DAY_BANDS = [{ id: '0', label: 'Same day', lo: 0, hi: 0 }, { id: '1', label: '1 to 7', lo: 1, hi: 7 }, { id: '8', label: '8 to 30', lo: 8, hi: 30 }, { id: '31', label: '31 to 90', lo: 31, hi: 90 }, { id: '91', label: '90+', lo: 91, hi: Infinity }];
export function daysToOrder(order) {
  if (!order || !order.clickDate || !order.date) return null;
  const a = Date.parse(String(order.clickDate).slice(0, 10) + 'T00:00:00Z'), b = Date.parse(String(order.date).slice(0, 10) + 'T00:00:00Z');
  if (!isFinite(a) || !isFinite(b)) return null;
  return Math.max(0, Math.round((b - a) / 864e5));
}
/** The orders strip: count, new vs returning, the day bands, and how many were clicked over 28 days before the
    order (manyOld: more than a quarter of those with a click date, worth one muted line). */
export function orderStrip(orders) {
  const list = orders || [];
  const bands = DAY_BANDS.map(b => ({ ...b, count: 0 }));
  let unknown = 0, isNew = 0, old = 0;
  for (const o of list) {
    if (o.isNew) isNew++;
    const d = daysToOrder(o);
    if (d == null) { unknown++; continue; }
    if (d > 28) old++;
    bands.find(b => d >= b.lo && d <= b.hi).count++;
  }
  const known = list.length - unknown;
  return { count: list.length, isNew, returning: list.length - isNew, bands, unknown, old, known, manyOld: known > 0 && old / known > 0.25 };
}

/** CSV of what the panel shows: a few lines saying what it is, then the rows. */
export function csvOf({ title, brand, window, source, model }, columns, rows) {
  const q = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const head = [['Metric', title], ['Brand', brand], ['Window', window], ['Source', source], model ? ['Attribution', model] : null].filter(Boolean).map(r => r.map(q).join(','));
  return [...head, '', columns.map(c => q(c.label)).join(','), ...rows.map(r => columns.map(c => q(c.get(r))).join(','))].join('\n');
}

/* ---------- the panel's own keys in the address: sview (tab), scmp (compare), smodel (attribution), sby ---------- */
export const PANEL_KEYS = ['sview', 'scmp', 'smodel', 'sby'];
export function readPanelQuery(qs) {
  const q = new URLSearchParams(String(qs || '').replace(/^\?/, ''));
  return { panel: q.get('panel') || null, view: q.get('sview') || null, cmp: q.get('scmp') || null, model: q.get('smodel') || null, by: q.get('sby') || null };
}
/** Merge the panel keys into a query string; a null value removes the key. Other keys are kept. */
export function writePanelQuery(qs, patch) {
  const q = new URLSearchParams(String(qs || '').replace(/^\?/, ''));
  for (const [k, v] of Object.entries(patch || {})) { const key = k === 'view' ? 'sview' : k === 'cmp' ? 'scmp' : k === 'model' ? 'smodel' : k === 'by' ? 'sby' : k; if (v == null || v === '') q.delete(key); else q.set(key, v); }
  return q.toString();
}
/** Bar chart labels: the indexes of the highest, the lowest and the last bar (each once). */
export function labelIndexes(series) {
  const pts = (series || []).map((p, i) => ({ i, v: p && p.value })).filter(p => p.v != null);
  if (!pts.length) return [];
  const hi = pts.reduce((a, b) => (b.v > a.v ? b : a)), lo = pts.reduce((a, b) => (b.v < a.v ? b : a)), last = pts[pts.length - 1];
  return [...new Set([hi.i, lo.i, last.i])];
}

/** A state note fit to print: a worker's raw answer (JSON, a stack) never reaches the screen. */
export function plainNote(note) {
  const t = String(note == null ? '' : note).trim();
  if (!t) return '';
  const parts = t.split(/(?<=[.;])\s+/);
  const clean = parts.map(p => (/[{}\[\]]|":"|\\"/.test(p) ? (/^([A-Z][a-zA-Z ]+):/.exec(p) ? /^([A-Z][a-zA-Z ]+):/.exec(p)[1] + ': the read did not answer in full.' : 'The read did not answer in full.') : p));
  return [...new Set(clean)].join(' ').replace(/\s+/g, ' ').trim();
}

/** The row that makes a tree table land on its total: total minus the rows, per additive key ('spend', 'revenue',
    'purchases'). null when every key already adds up (within tol). Ratio columns are never summed. */
export function gapRow(rows, total, keys, tol = 0.5) {
  if (!total) return null;
  const out = {}; let any = false;
  for (const k of keys) {
    if (total[k] == null) { out[k] = null; continue; }
    const sum = (rows || []).reduce((t, r) => t + (+r[k] || 0), 0);
    const gap = Math.round((total[k] - sum) * 100) / 100;
    out[k] = gap; if (Math.abs(gap) > tol) any = true;
  }
  return any ? out : null;
}
const MINUS = '−';
const GAP_WORD = { revenue: 'of credited sales', spend: 'of spend', purchases: 'of orders' };
/** What the gap row says, never hidden. The key with the largest share of its total leads: "Not matched $1,493
    (100% of credited sales)". level: 'none' (the named rows land on the total by themselves), 'small' (2% or
    under: shown quietly), 'warn' (over 2%: a warning and a Why). why names the likely cause: credited sales with
    no spend behind them are ads now off or ads in another account; a negative gap means the rows add to more
    than the total (two reads that disagree) and is never called "ads now off". */
export function gapSummary(gap, total, { warnAt = 0.02, platform = 'ad' } = {}) {
  const none = { level: 'none', key: null, pct: 0, text: null, label: null, why: null, negative: false };
  if (!gap || !total) return none;
  let lead = null;
  for (const k of ['revenue', 'spend', 'purchases']) {
    const g = gap[k], t = total[k];
    if (g == null || Math.abs(g) < 0.005) continue;
    const pct = t ? Math.abs(g) / Math.abs(t) : 1;
    /* near ties go to the earlier key (credited sales before spend before orders): cents of rounding never decide */
    if (!lead || pct > lead.pct + 0.001) lead = { key: k, gap: g, pct };
  }
  if (!lead) return none;
  const negative = lead.gap < 0;
  const f = lead.key === 'purchases' ? 'count' : 'money';
  const pctTxt = Math.abs(lead.pct - 1) < 0.005 ? '100%' : (Math.round(lead.pct * 1000) / 10) + '%';
  const amount = (negative ? MINUS : '') + fmtValue(Math.abs(lead.gap), f);
  const label = negative ? 'Rows over the total' : 'Not matched';
  const text = label + ' ' + amount + ' (' + pctTxt + ' ' + GAP_WORD[lead.key] + ')';
  const spendGap = Math.abs(+gap.spend || 0), salesGap = +gap.revenue || 0;
  const why = negative
    ? 'The rows add to more than the total. The rows and the total come from two reads that disagree; neither is dropped.'
    : salesGap > 0 && spendGap <= 0.5
      ? 'Triple Whale credited these sales to ads with no spend in this list: ads now off, ads in another ad account, or ads it could not match to a campaign.'
      : 'Part of the total has no row here: campaigns in another ' + platform + ' account, or rows the read did not return.';
  return { level: lead.pct > warnAt ? 'warn' : 'small', key: lead.key, pct: lead.pct, text, label, why, negative };
}
/** A tolerance for a table whose rows are each rounded to the cent: half a cent per row, plus one cent. */
export const roundTol = n => Math.round((0.005 * Math.max(0, n) + 0.01) * 1000) / 1000;
/** A signed label with one minus glyph (U+2212) and never "-$0". plus: put "+" on a rise. */
export function fmtSigned(v, f, opts = {}, { plus = false } = {}) {
  if (v == null || !isFinite(v)) return '';
  const r = Math.abs(v) < 0.005 ? 0 : v;
  return (r < 0 ? MINUS : r > 0 && plus ? '+' : '') + fmtValue(Math.abs(r), f, opts);
}
/** A ratio's day by day series from its two parts (top over bottom, each day). null unless both have the same days. */
export function ratioSeries(top, bottom) {
  if (!Array.isArray(top) || !Array.isArray(bottom) || !top.length || top.length !== bottom.length) return null;
  return top.map((p, i) => { const a = p && p.value, b = bottom[i] && bottom[i].value; return { date: p && p.date, value: a != null && b ? a / b : null }; });
}
/** Thin sample: a number built on under 50 new customers. The count when thin, else null. */
export function thinSample(key, m, under = 50) {
  if (!m) return null;
  let n = null;
  if (key === 'new_customers') n = m.value;
  else if (key === 'cac' && m.breakdown && m.breakdown.rows) { const r = m.breakdown.rows.find(x => x.id === 'new_customers'); n = r ? r.value : null; }
  return n != null && isFinite(n) && n < under ? Math.round(n) : null;
}
/** Holds the one open panel's state. take(st) makes st the open one; release(st) clears it only while st is still
    the open one, so a closing panel never wipes the panel that replaced it. */
export function holder() {
  let cur = null;
  return { get: () => cur, take(st) { cur = st; return st; }, release(st) { if (cur === st) { cur = null; return true; } return false; } };
}
/** The address the "Set a goal" link opens: the brand's settings, Goals. null without a brand. */
export const goalHref = slug => (slug ? '#/brand/' + encodeURIComponent(slug) + '/settings/index?section=goals' : null);

/** A date label with the year when it is not the year of `ref`: 'Nov 28' or 'Nov 28, 2025'. */
export function dateWithYear(d, ref) {
  const s = String(d || '').slice(0, 10), r = String(ref || '').slice(0, 4);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return '';
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return MON[+m[2] - 1] + ' ' + (+m[3]) + (r && m[1] !== r ? ', ' + m[1] : '');
}
