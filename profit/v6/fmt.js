/* Formatting, pure (no DOM, no network). Every number on screen goes through one of these.
   A missing value is never drawn as 0: it reads NONE ('No data'). */

export const NONE = 'No data';
const ok = n => n !== null && n !== undefined && n !== '' && isFinite(+n);
const NBSP = ' ';

const MONEY = new Map();
function moneyFmt(cur, digits, compact) {
  const k = cur + '|' + digits + '|' + compact;
  if (!MONEY.has(k)) {
    MONEY.set(k, new Intl.NumberFormat('en-US', { style: 'currency', currency: cur || 'USD',
      minimumFractionDigits: compact ? 0 : digits, maximumFractionDigits: digits, ...(compact ? { notation: 'compact' } : {}) }));
  }
  return MONEY.get(k);
}

/** money(1234.5) '$1,235'; money(12.5, { cents: true }) '$12.50'; money(123456, { compact: true }) '$123K'.
    cents defaults to on under $100 so a cost per sale keeps its cents. */
export function money(n, { cur = 'USD', compact = false, cents } = {}) {
  if (!ok(n)) return NONE;
  const v = +n;
  const withCents = cents === undefined ? Math.abs(v) < 100 && v % 1 !== 0 : !!cents;
  return moneyFmt(cur, compact ? 1 : withCents ? 2 : 0, compact).format(v);
}

/** num(1234) '1,234'; num(1.234, 2) '1.23' */
export function num(n, digits = 0) {
  if (!ok(n)) return NONE;
  return (+n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** pct(0.123) '12%'; pct(0.123, { signed: true, digits: 1 }) '+12.3%'. Takes a share (0.12), not a percent (12).
    Rounds first, then signs, so a hair under zero never reads '-0%'. */
export function pct(n, { digits = 0, signed = false } = {}) {
  if (!ok(n)) return NONE;
  const r = +(+n * 100).toFixed(digits);
  const s = Math.abs(r).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  if (r === 0) return s + '%';
  return (r < 0 ? '-' : signed ? '+' : '') + s + '%';
}

/** x(2.536) '2.54x' */
export function x(n, digits = 2) {
  if (!ok(n)) return NONE;
  return (+n).toFixed(digits) + 'x';
}

/** By Metric.format: 'money' | 'money_precise' | 'count' | 'ratio' | 'pct'. */
export function fmtValue(value, format, { cur = 'USD', compact = false } = {}) {
  if (!ok(value)) return NONE;
  switch (format) {
    case 'money': return money(value, { cur, compact, cents: compact ? undefined : false });
    case 'money_precise': return money(value, { cur, cents: true });
    case 'count': return compact && Math.abs(value) >= 10000 ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value) : num(value);
    case 'ratio': return x(value);
    case 'pct': return pct(value, { digits: 1 });
    default: return num(value, 2);
  }
}

/** '4 min ago', 'just now', '3 hr ago', 'yesterday', 'Nov 21' */
export function relativeTime(ts, now = Date.now()) {
  const t = typeof ts === 'number' ? ts : Date.parse(ts);
  if (!isFinite(t)) return NONE;
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return m + NBSP + 'min ago';
  const h = Math.round(m / 60);
  if (h < 24) return h + NBSP + 'hr ago';
  if (h < 48) return 'yesterday';
  return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const dayOf = s => new Date(s + 'T12:00:00Z');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const lastDay = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

/** 'Nov 21 to 27', 'Oct 25 to Nov 23', 'Nov 22', a whole month 'October', across years 'Dec 28, 2025 to Jan 3, 2026'. */
export function datesLabel(from, to) {
  if (!from || !to) return '';
  const a = dayOf(from), b = dayOf(to);
  const ay = a.getUTCFullYear(), am = a.getUTCMonth(), ad = a.getUTCDate();
  const by = b.getUTCFullYear(), bm = b.getUTCMonth(), bd = b.getUTCDate();
  if (ay === by && am === bm && ad === 1 && bd === lastDay(by, bm)) return MONTH[am];
  const short = (m, d) => MON[m] + ' ' + d;
  if (from === to) return short(am, ad);
  if (ay !== by) return `${short(am, ad)}, ${ay} to ${short(bm, bd)}, ${by}`;
  if (am === bm) return `${short(am, ad)} to ${bd}`;
  return `${short(am, ad)} to ${short(bm, bd)}`;
}
/** '2026-11-16' -> 'Nov 16' (the app's one day form); anything else as it came. */
export const dayText = d => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? datesLabel(d, d) : String(d == null ? '' : d));
/** Every ISO day inside a line in the same form ("Monday call 2026-11-16" -> "Monday call Nov 16"). */
export const isoDays = t => String(t == null ? '' : t).replace(/\b\d{4}-\d{2}-\d{2}\b/g, d => datesLabel(d, d));
