/* A NUMBER FELL BELOW ITS USUAL RANGE (2026-12-10, Hiro game plan step 10). The read behind the automations trigger
 * `usual_range` (automations.js). Plain SELECTs on the daily tables, no new read from any platform.
 *
 * The metric list is alerts.js METRICS (metricdefs.js): the same keys, labels and the `lower` flag that says a cost is
 * better low. The rule (review of PR 613: the first rule, the middle 80% of the last 28 days, fired on about 1 day in 8
 * of steady data, mostly weekends):
 *
 *   USUAL RANGE = the lowest to the highest of the same weekday over the 8 weeks before (yesterday a Sunday: the 8
 *   Sundays before it). It needs 6 of those 8 days with data.
 *   A number that is better high (sales, orders, new customers, spend, MER, AOV, ROAS) sets it off when the day is at
 *   least 15% UNDER the lowest of them. A cost (CPA) sets it off when the day is at least 15% OVER the highest.
 *   On steady numbers that is rare: in a simulation of a year of steady days with a weekend dip (test-usualrange.mjs)
 *   it fired on about 1 day in 50 or fewer, while a real 40% drop sets it off almost every time.
 *
 * A gap is not a drop. A day Triple Whale has not synced, or synced only part of (the row was written before the end
 * of that day in the brand's own time zone), is "no data", never a zero or a drop. A missing day in the history is
 * left out (not counted as zero). A ratio with nothing to divide by (MER on a day with no spend, CPA or AOV on a day
 * with no orders) has no value that day, so it is skipped too. Spend is Triple Whale's blended ad spend, or Meta's own
 * spend when that is missing (as alerts.js reads it). Triple Whale for anything attributed: ROAS is Triple Whale's Meta
 * credit over Meta's own spend. */
import { fixBlendedRows } from '../../../profit/worker/src/platformspend.js';
import { METRICS } from './metricdefs.js';

export const RANGE_METRICS = ['revenue', 'orders', 'new_customers', 'spend', 'mer', 'cpa', 'aov', 'roas'];
export const RANGE_WEEKS = 8;
export const RANGE_MIN = 6;
export const CUT = 0.15;
/* the words a person reads; revenue is "store sales" everywhere else in the app */
export const RANGE_WORD = Object.fromEntries(RANGE_METRICS.map(m => [m, m === 'revenue' ? 'store sales' : METRICS[m].label]));
/** Is lower better for this number (a cost)? From alerts.js METRICS, so the two never disagree. */
export const isCost = m => !!(METRICS[m] && METRICS[m].lower);
export const HOW_RANGE = `It compares yesterday with the same weekday over the ${RANGE_WEEKS} weeks before (a Sunday with the ${RANGE_WEEKS} Sundays before it), and needs ${RANGE_MIN} of those days with data. It goes off only when yesterday is at least ${CUT * 100}% under the lowest of them; a cost like CPA when it is ${CUT * 100}% over the highest. On steady numbers that is rare, about 1 day in 50 or fewer. A day with no data, or one not fully synced yet, is never counted as a drop.`;

const addDay = (ymd, n) => { const t = new Date(ymd + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const ok = v => typeof v === 'number' && Number.isFinite(v);
/** The date of an instant in a time zone, 'YYYY-MM-DD'. */
const localDate = (tz, at) => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at); } catch { return at.toISOString().slice(0, 10); } };
/** Was a row written after the day ended in the brand's zone? (worker.js brief "fresh": the same test.) */
export function syncedAfter(syncedAt, day, tz) {
  const s = syncedAt ? String(syncedAt) : '';
  if (!s) return false;
  const at = new Date(s.replace(' ', 'T') + (/Z$|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z'));
  return !isNaN(at) && localDate(tz, at) > day;
}
/** The days the range is read from: the same weekday, 1 to RANGE_WEEKS weeks before. */
export const sameWeekdays = day => Array.from({ length: RANGE_WEEKS }, (_, i) => addDay(day, -7 * (i + 1)));

/** The usual range of a list of values (missing days already left out). -> { low, high, n } or { short: n }. */
export function usualRange(values) {
  const v = (values || []).filter(ok).sort((a, b) => a - b);
  if (v.length < RANGE_MIN) return { short: v.length };
  return { low: v[0], high: v[v.length - 1], n: v.length };
}

/** Does this day's value set it off? Pure. A cost at least CUT over the highest, anything else CUT under the lowest. */
export function outside(metric, value, range) {
  if (!ok(value) || !range || range.short != null) return false;
  return isCost(metric) ? value > range.high * (1 + CUT) : value < range.low * (1 - CUT);
}

/** One brand's daily values on the given dates: { date: { revenue, ..., roas, synced_at } }. A date with no store row
 *  is left out entirely (no data); a ratio with nothing to divide by is null. Spend falls back to Meta's own. */
export async function dailyValues(env, d, acct, dates) {
  const M = ['netSales', 'totalSales', 'totalNetTaxes', 'totalOrders', 'newCustomersOrders', 'blendedAds'];
  const from = dates.reduce((a, b) => (a < b ? a : b)), to = dates.reduce((a, b) => (a > b ? a : b)), want = new Set(dates);
  let { results } = await env.DB.prepare(`SELECT date, metric, value, synced_at FROM tw_daily WHERE act_id = ?1 AND date >= ?2 AND date <= ?3 AND metric IN (?4, ?5, ?6, ?7, ?8, ?9)`)
    .bind(acct.act_id, from, to, ...M).all().catch(() => ({ results: [] }));
  results = await fixBlendedRows(env, results, { brand: acct.act_id, from, to });   // spend from the platforms
  const { results: mr } = await env.DB.prepare(`SELECT date, SUM(spend) AS s FROM daily_insights WHERE act_id IN (SELECT external_id FROM connections WHERE brand_id = ?1 AND kind = 'meta') AND date >= ?2 AND date <= ?3 GROUP BY date`)
    .bind(acct.act_id, from, to).all().catch(() => ({ results: [] }));
  const meta = Object.fromEntries((mr || []).map(r => [r.date, r.s]));
  const by = {}, synced = {};
  for (const r of results || []) {
    if (!want.has(r.date)) continue;
    (by[r.date] ??= {})[r.metric] = r.value;
    if (r.metric === 'totalSales' || (r.metric === 'netSales' && !synced[r.date])) synced[r.date] = r.synced_at;
  }
  const out = {};
  for (const [date, t] of Object.entries(by)) {
    const sales = t.netSales ?? t.totalSales;
    if (sales == null) continue;
    const revenue = sales - (t.totalNetTaxes || 0), orders = t.totalOrders ?? null, spend = t.blendedAds ?? meta[date] ?? null;
    out[date] = {
      revenue, orders, new_customers: t.newCustomersOrders ?? null, spend,
      mer: spend > 0 ? revenue / spend : null,
      cpa: orders > 0 && spend != null ? spend / orders : null,
      aov: orders > 0 ? revenue / orders : null,
      roas: null, synced_at: synced[date] || null, meta_spend: meta[date] ?? null,
    };
  }
  return out;
}

/** ROAS by day: Triple Whale's Meta credit over Meta's own spend, only where both exist. Mutates `days`. */
async function addRoas(env, d, acct, days, from, to) {
  if (!d.twMetaDaily) return false;
  const tw = await d.twMetaDaily(env, acct.act_id, from, to).catch(() => ({}));
  for (const [date, v] of Object.entries(days)) v.roas = tw && tw[date] && v.meta_spend > 0 ? (tw[date].rev || 0) / v.meta_spend : null;
  return true;
}
/* why a number has no value on a day, per number */
const NO_VALUE = { mer: 'no ad spend that day', cpa: 'no orders that day', aov: 'no orders that day', orders: 'no order count that day', new_customers: 'no new customer count that day', spend: 'no ad spend number that day' };

/** Judge one brand's number for one finished day. day = 'YYYY-MM-DD' (yesterday in the brand's zone).
 *  -> { fire, value, range, day, dates } | { gap: why } | { short: why } | { none: why } */
export async function usualCheck(env, d, acct, metric, day) {
  if (!RANGE_METRICS.includes(metric)) return { none: 'That number is not one this can watch' };
  const dates = sameWeekdays(day), all = [day, ...dates];
  const days = await dailyValues(env, d, acct, all);
  if (metric === 'roas' && !(await addRoas(env, d, acct, days, dates[dates.length - 1], day))) return { none: 'ROAS cannot be read here' };
  const word = RANGE_WORD[metric];
  if (!days[day]) return { gap: `No data for ${day} yet, so ${word} was not judged (a day with no data is not a drop)` };
  if (!syncedAfter(days[day].synced_at, day, acct.tz)) return { gap: `${day} was synced before that day ended, so ${word} was not judged yet (a part day is not a drop)` };
  const value = days[day][metric];
  if (!ok(value)) {
    if (metric === 'roas') return { gap: `Triple Whale has not credited ${day} yet, so ROAS was not judged` };
    return { none: `${word} has no value on ${day} (${NO_VALUE[metric] || 'nothing to count that day'})` };
  }
  const range = usualRange(dates.map(dt => (days[dt] ? days[dt][metric] : null)));
  if (range.short != null) return { short: `Only ${range.short} of the ${RANGE_WEEKS} same weekdays before have ${word}, and it needs ${RANGE_MIN}` };
  return { fire: outside(metric, value, range), value, range, day, dates };
}

/** A number in the words the app prints it (money whole dollars, under $1,000 with cents, ratios two decimals). */
export function rangeFmt(metric, v) {
  if (!ok(v)) return 'no data';
  const f = METRICS[metric] && METRICS[metric].fmt;
  if (f === 'x') return `${v.toFixed(2)}x`;
  if (f === 'money') return Math.abs(v) >= 1000 ? `$${Math.round(v).toLocaleString('en-US')}` : `$${v.toFixed(2)}`;
  return Math.round(v).toLocaleString('en-US');
}
