/* A NUMBER FELL BELOW ITS USUAL RANGE (2026-12-10, Hiro game plan step 10). The read behind the automations trigger
 * `usual_range` (automations.js). Plain SELECTs on the daily tables, no new read from any platform.
 *
 * The metric list is alerts.js METRICS (metricdefs.js) (the same keys, labels and the `lower` flag that says a cost is better low), and
 * the history is the one alerts.js calls normal: the 28 days before the day being judged, with at least 14 of them
 * synced. Where alerts.js averages those days, this keeps each day on its own and takes the middle 80% of them:
 *
 *   USUAL RANGE = from the 10th to the 90th percentile of the brand's own daily values over the 28 days before.
 *   In plain words: 4 days in 5 land inside it. The day judged is never part of its own range.
 *   A number that is better high (sales, orders, new customers, spend, MER, AOV, ROAS) sets it off when the day lands
 *   UNDER the low end. A cost (CPA) sets it off when the day lands OVER the high end.
 *
 * A gap is not a drop. A day Triple Whale has not synced is "no data", never a zero: the day judged is skipped with
 * that said, and a missing day in the history is left out of the range (not counted as zero). A ratio with nothing to
 * divide by (MER on a day with no spend, CPA on a day with no orders) has no value that day, so it is skipped too.
 * Triple Whale for anything attributed: ROAS is Triple Whale's Meta credit over Meta's own spend, finished days only.
 * Spend, orders and sales come from tw_daily (the store), as alerts.js reads them. */
import { METRICS } from './metricdefs.js';

export const RANGE_METRICS = ['revenue', 'orders', 'new_customers', 'spend', 'mer', 'cpa', 'aov', 'roas'];
export const RANGE_DAYS = 28;
export const RANGE_MIN = 14;
export const LOW_P = 0.1, HIGH_P = 0.9;
/* the words a person reads; revenue is "store sales" everywhere else in the app */
export const RANGE_WORD = Object.fromEntries(RANGE_METRICS.map(m => [m, m === 'revenue' ? 'store sales' : METRICS[m].label]));
/** Is lower better for this number (a cost)? From alerts.js METRICS, so the two never disagree. */
export const isCost = m => !!(METRICS[m] && METRICS[m].lower);
export const HOW_RANGE = `Its usual range is the middle 80% of its own days over the ${RANGE_DAYS} days before: 4 days in 5 land inside it. It needs at least ${RANGE_MIN} of those days synced. A day with no data is never counted as a zero.`;

const addDay = (ymd, n) => { const t = new Date(ymd + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const ok = v => typeof v === 'number' && Number.isFinite(v);

/** The value at fraction p of a sorted list, read between the two nearest days (linear, the common spreadsheet rule). */
export function quantile(sorted, p) {
  if (!sorted.length) return null;
  const at = (sorted.length - 1) * p, lo = Math.floor(at), hi = Math.ceil(at);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
}

/** The usual range of a list of daily values (missing days already left out). -> { low, high, mid, n } or { short: n }. */
export function usualRange(values) {
  const v = (values || []).filter(ok).sort((a, b) => a - b);
  if (v.length < RANGE_MIN) return { short: v.length };
  return { low: quantile(v, LOW_P), high: quantile(v, HIGH_P), mid: quantile(v, 0.5), n: v.length };
}

/** Does this day's value set it off? A cost when over the high end, anything else when under the low end. Pure. */
export function outside(metric, value, range) {
  if (!ok(value) || !range || range.short != null) return false;
  return isCost(metric) ? value > range.high : value < range.low;
}

/** One brand's daily values from `from` to `to` (inclusive): { date: { revenue, orders, ..., roas } }. A date with no
 *  store row is left out entirely (no data); a ratio with nothing to divide by is null. */
export async function dailyValues(env, d, acct, from, to) {
  const M = ['netSales', 'totalSales', 'totalNetTaxes', 'totalOrders', 'newCustomersOrders', 'blendedAds'];
  const { results } = await env.DB.prepare(`SELECT date, metric, value FROM tw_daily WHERE act_id = ?1 AND date >= ?2 AND date <= ?3 AND metric IN (?4, ?5, ?6, ?7, ?8, ?9)`)
    .bind(acct.act_id, from, to, ...M).all().catch(() => ({ results: [] }));
  const by = {};
  for (const r of results || []) (by[r.date] ??= {})[r.metric] = r.value;
  const out = {};
  for (const [date, t] of Object.entries(by)) {
    const sales = t.netSales ?? t.totalSales;
    if (sales == null) continue;
    const revenue = sales - (t.totalNetTaxes || 0), orders = t.totalOrders ?? null, spend = t.blendedAds ?? null;
    out[date] = {
      revenue, orders, new_customers: t.newCustomersOrders ?? null, spend,
      mer: spend > 0 ? revenue / spend : null,
      cpa: orders > 0 && spend != null ? spend / orders : null,
      aov: orders > 0 ? revenue / orders : null,
      roas: null,
    };
  }
  return out;
}

/** ROAS by day: Triple Whale's Meta credit over Meta's own spend, only where both exist. Mutates `days`. */
async function addRoas(env, d, acct, days, from, to) {
  if (!d.twMetaDaily) return false;
  const tw = await d.twMetaDaily(env, acct.act_id, from, to).catch(() => ({}));
  const { results } = await env.DB.prepare(`SELECT date, SUM(spend) AS s FROM daily_insights WHERE act_id IN (SELECT external_id FROM connections WHERE brand_id = ?1 AND kind = 'meta') AND date >= ?2 AND date <= ?3 GROUP BY date`)
    .bind(acct.act_id, from, to).all().catch(() => ({ results: [] }));
  const spend = Object.fromEntries((results || []).map(r => [r.date, r.s]));
  for (const [date, v] of Object.entries(days)) v.roas = tw && tw[date] && spend[date] > 0 ? (tw[date].rev || 0) / spend[date] : null;
  return true;
}

/** Judge one brand's number for one finished day. day = 'YYYY-MM-DD' (yesterday in the brand's zone).
 *  -> { fire, value, range, day, from, to } | { gap: why } | { short: why } | { none: why } */
export async function usualCheck(env, d, acct, metric, day) {
  if (!RANGE_METRICS.includes(metric)) return { none: 'That number is not one this can watch' };
  const from = addDay(day, -RANGE_DAYS), to = addDay(day, -1);
  const days = await dailyValues(env, d, acct, from, day);
  if (metric === 'roas' && !(await addRoas(env, d, acct, days, from, day))) return { none: 'ROAS cannot be read here' };
  const word = RANGE_WORD[metric];
  if (!days[day]) return { gap: `No data for ${day} yet, so ${word} was not judged (a day with no data is not a drop)` };
  const value = days[day][metric];
  if (!ok(value)) {
    if (metric === 'roas') return { gap: `Triple Whale has not credited ${day} yet, so ROAS was not judged` };
    return { none: `${word} has no value on ${day} (${metric === 'mer' ? 'no ad spend' : 'no orders'} that day)` };
  }
  const history = Object.entries(days).filter(([dt]) => dt >= from && dt <= to).map(([, v]) => v[metric]);
  const range = usualRange(history);
  if (range.short != null) return { short: `Only ${range.short} of the ${RANGE_DAYS} days before have ${word}, and the usual range needs ${RANGE_MIN}` };
  return { fire: outside(metric, value, range), value, range, day, from, to };
}

/** A number in the words the app prints it (money whole dollars, under $1,000 with cents, ratios two decimals). */
export function rangeFmt(metric, v) {
  if (!ok(v)) return 'no data';
  const f = METRICS[metric] && METRICS[metric].fmt;
  if (f === 'x') return `${v.toFixed(2)}x`;
  if (f === 'money') return Math.abs(v) >= 1000 ? `$${Math.round(v).toLocaleString('en-US')}` : `$${v.toFixed(2)}`;
  return Math.round(v).toLocaleString('en-US');
}
