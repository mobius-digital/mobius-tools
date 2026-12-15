/* WHEN THE CLIENT POSTS GO OUT, PER BRAND (2026-12-15, Cole: "each client can turn the daily and the weekly on or off,
 * and pick the day, same default for every brand"). The switches live where they always did:
 *   daily   = brand_accounts.brief_enabled
 *   weekly  = report_config_json.weekly (false = off), monthly = report_config_json.monthly (false = off)
 *   NEW: report_config_json.weekly_day = 1 (Monday) .. 7 (Sunday), the day the weekly is drafted and goes out.
 * Default for every brand: daily on, weekly on, Monday, monthly on. The weekly always covers the last full Monday to
 * Sunday week, whatever day it goes out. */
export const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const isoDow = ymd => ((new Date(ymd + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1;
const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const cfgOf = c => { if (!c) return {}; if (typeof c === 'string') { try { const v = JSON.parse(c); return v && typeof v === 'object' ? v : {}; } catch { return {}; } } return typeof c === 'object' ? c : {}; };

/** The brand's weekly day, 1 (Monday) to 7 (Sunday); anything else = Monday. */
export function weeklyDay(cfg) {
  const d = +cfgOf(cfg).weekly_day;
  return Number.isInteger(d) && d >= 1 && d <= 7 ? d : 1;
}
/** The weekly due on `today` for this brand: { period: 'weekly', start } (the last full Mon to Sun), or null. */
export function weeklyJob(cfg, today) {
  const c = cfgOf(cfg);
  if (c.weekly === false || isoDow(today) !== weeklyDay(c)) return null;
  return { period: 'weekly', start: addDays(today, -(isoDow(today) - 1) - 7) };
}
/** The monthly due on `today`: { period: 'monthly', start } on the 1st, or null. */
export function monthlyJob(cfg, today) {
  if (cfgOf(cfg).monthly === false || today.slice(8) !== '01') return null;
  const d = new Date(today + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1);
  return { period: 'monthly', start: d.toISOString().slice(0, 8) + '01' };
}
/** Both, in the order the passes run them (weekly, then monthly). */
export const reportJobs = (cfg, today) => [weeklyJob(cfg, today), monthlyJob(cfg, today)].filter(Boolean);
/** Clean a client-posts settings write: { daily, weekly, weekly_day, monthly } -> the report_config keys + brief_enabled. */
export function cleanPostSettings(b = {}) {
  const out = {};
  if ('daily' in b) out.brief_enabled = !!b.daily;
  if ('weekly' in b) out.weekly = !!b.weekly;
  if ('monthly' in b) out.monthly = !!b.monthly;
  if ('weekly_day' in b) { const d = +b.weekly_day; if (!(Number.isInteger(d) && d >= 1 && d <= 7)) throw new Error('weekly_day must be 1 (Monday) to 7 (Sunday)'); out.weekly_day = d; }
  return out;
}
