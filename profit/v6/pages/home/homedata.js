/* Home's own reads and the pure sums behind them. LOCAL HELPER: these belong in metrics.js (the one place a number
   is worked out) and are listed for the foundation to move there: dayHours (any day by the hour, running MER),
   sameHours, sourceRows (the remainder row so sources add up to store sales), monthPace, upcoming.
   Every read goes through reads.js load (GET only, shared cache with metrics.js: the same paths). Nothing here
   touches the DOM, so tests/home.mjs runs the pure parts in node. */

import { load, enc, num, okNum } from '../../reads.js';
import { isSample } from '../../data.js';
import { src } from '../../sources.js';
import { localDate, addDays, daysBetween } from '../../window.js';
import * as M from '../../metrics.js';
import { bucketize, bucketRatio, bucketLabel } from '../../kit/grain.js';
/* Moved into metrics.js (the one place a number is worked out); re-exported so the page and tests keep their imports. */
export { hoursArray, runningMer, sameHours, sourceRows, monthPace, connected, dayHours, liveSource, rebaseMer, lastPoint, cumulative, compareDay, sameHoursChange, adsDecision, paceScale, goalStatus, foldChanges, creditBySource, isNoise, wholeMoney, beforeAfter, foldSame, NC_OVERLAP_NOTE } from '../../metrics.js';
import { hoursArray, runningMer, sameHours, sourceRows, monthPace, connected, dayHours, liveSource, rebaseMer, lastPoint, cumulative, compareDay, sameHoursChange, adsDecision, paceScale, goalStatus, foldChanges } from '../../metrics.js';

const r2 = n => (n == null ? null : Math.round(n * 100) / 100);
const sum = a => a.reduce((t, v) => t + (+v || 0), 0);

/* ======================= pure ======================= */

/** What is coming up in the next `days` days: the sale's phases and the scheduled changes. Client safe: names and
    times only, never task ids. -> [{ date, at, title, sub, kind }] sorted. */
export function upcoming({ phases = [], scheduled = [], sale = null, today, days = 14, tz }) {
  if (!today) return [];
  const end = addDays(today, days);
  const out = [];
  const inRange = d => d && d > today && d <= end;
  for (const p of phases || []) {
    if (!p || !p.start) continue;
    if (inRange(p.start)) out.push({ date: p.start, at: null, title: (p.name || 'Sale phase') + ' starts', sub: p.end && p.end !== p.start ? 'Runs to ' + monthDay(p.end) : null, kind: 'sale' });
    if (p.end && inRange(p.end) && p.end !== p.start) out.push({ date: p.end, at: null, title: (p.name || 'Sale phase') + ' ends', sub: null, kind: 'sale' });
  }
  if (sale && sale.end && inRange(sale.end) && !out.some(x => x.date === sale.end && x.kind === 'sale')) out.push({ date: sale.end, at: null, title: 'Sale ends', sub: null, kind: 'sale' });
  for (const s of scheduled || []) {
    if (!s || !s.at || !s.what) continue;
    const t = Date.parse(s.at); if (!isFinite(t)) continue;
    const d = localDate(tz, t);
    if (d >= today && d <= end) out.push({ date: d, at: new Date(t).toISOString(), title: s.what, sub: null, kind: 'scheduled' });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.at || '') < (b.at || '') ? -1 : 1)).slice(0, 8);
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthDay = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) : '');
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weekday = d => DOW[new Date(d + 'T12:00:00Z').getUTCDay()];
export const longWeekday = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(d + 'T12:00:00Z').getUTCDay()];

/** The platform a change row is about, for its logo. */
export function changePlatform(row) {
  const t = String((row && (row.category || '')) + ' ' + (row && row.summary || '') + ' ' + (row && row.objectType || '')).toLowerCase();
  if (/google/.test(t)) return 'google';
  if (/tiktok/.test(t)) return 'tiktok';
  if (/klaviyo|email|sms/.test(t)) return 'klaviyo';
  return 'meta';
}

/** A tile's small chart at the page grain (week or month): a sum metric's buckets are sums of its days; a rate's
    (MER, ROAS, AOV, CAC, CPA) are its parts' sums divided (bucketRatio), never a mean of daily ratios. The compare
    period is bucketed the same way on its own dates. -> { series: [{ date, value, tip }], ghost: [values] | null },
    or null when a rate carries no parts by day (the tile then stays by day). */
export function tileBuckets(m, grain, win, cw) {
  if (!m || !win || (grain !== 'week' && grain !== 'month')) return null;
  const rate = m.format === 'ratio' || m.format === 'money_precise' || m.format === 'pct';
  const o = { from: win.from, to: win.to }, oc = cw ? { from: cw.from, to: cw.to } : null;
  let cur, then = null;
  if (rate) {
    const P = m.parts;
    if (!P || !P.num || !P.den) return null;
    cur = bucketRatio(P.num, P.den, grain, o);
    if (oc && P.numC && P.denC) then = bucketRatio(P.numC, P.denC, grain, oc);
  } else {
    if (!m.series) return null;
    cur = bucketize(m.series, grain, o);
    if (oc && m.compareSeries && m.compareSeries.length) then = bucketize(m.compareSeries, grain, oc);
  }
  const series = cur.map(b => ({ date: b.key, value: b.value, tip: bucketLabel(b, grain) + (b.full === false ? ` (${b.days} days)` : '') }));
  const ghost = then && then.length ? series.map((_, i) => (then[i] ? then[i].value : null)) : null;
  return { series, ghost };
}

/* ======================= reads ======================= */

/** The sale plan read (phases, scheduled changes) for Coming up. */
export async function seasonOf(brand) {
  const r = await load('/api/season/war?act=' + enc(brand.id), 'profit', { maxAge: 5 * 60e3 });
  const d = r.data && !r.data.empty ? r.data : null;
  return { phases: (d && d.phases) || [], scheduled: (d && d.scheduled) || [], sale: (d && d.sale) || null, asOf: r.asOf ? new Date(r.asOf).toISOString() : null,
    state: d ? 'ok' : r.error ? 'error' : 'none' };
}

export { daysBetween };

/** Did the creative read answer? metrics.ads() hands back [] on a failed read; Home must say "could not load"
    instead of "no ad spent". Same path as metrics.js ads(), so the answer comes from the shared cache. */
export async function creativeRead(brand, win, send) {
  const r = await load(`/api/hub/creative?act=${enc(brand.id)}&from=${win.from}&to=${win.to}&model=${send}`, 'profit', { maxAge: win.partial ? 60e3 : 5 * 60e3 });
  return { ok: !!r.data, error: r.error ? String(r.error.message || r.error) : null };
}

/** The connected ad platforms whose own spend read failed in this window (names). metrics.adSpend leaves a failed
    platform out of the total and, on a window that holds today, its note is replaced by "Today so far", so Home asks
    each platform read itself (the same cached reads). A total missing a platform is not a number to print. */
export async function spendFailures(brand, win) {
  const NAME = { meta: 'Meta', google: 'Google', tiktok: 'TikTok' };
  const on = p => !Array.isArray(brand.connections) || brand.connections.includes(p);
  const list = Object.keys(NAME).filter(on);
  const got = await Promise.all(list.map(p => M.platformSpend(brand, p, win, { compare: 'none', breakdown: false, series: false })));
  return list.filter((p, i) => got[i].state === 'error').map(p => NAME[p]);
}

/** An error message fit for the screen: a cut short or raw answer reads as one plain line. */
export function cleanError(msg) {
  const s = String(msg || '').trim();
  if (!s) return 'The read did not answer.';
  /* a busy or tired backend reads as plain words, never its own error text (d1_error, 502, rate limits) */
  /* the browser's own network words ("Failed to fetch", "NetworkError", "Load failed") read as plain words */
  if (/failed to fetch|networkerror|load failed|network request failed|err_/i.test(s)) return 'Could not reach the server. Try again.';
  if (/d1_error|overloaded|too many resources|rate.?limit|\b(429|502|503|504)\b|bad gateway|gateway time|service unavailable/i.test(s)) return 'Busy right now. Try again in a moment.';
  if (/^[{[]/.test(s) || s.length > 160) return 'The answer was too big to read here.';
  return s;
}

/* ======================= more pure parts (round 5) ======================= */

/** A source as one plain line. A note that names a different source than the name (Shopify with "today is Triple
    Whale live") is never joined to it: the name stands alone. */
export function sourceText(s) {
  if (!s) return '';
  const note = s.note ? String(s.note) : '';
  const name = String(s.name || '');
  const other = (/triple whale/i.test(note) && !/triple whale/i.test(name)) || (/shopify/i.test(note) && !/shopify/i.test(name) && s.id !== 'triple_whale');
  if (!note || other || / live$/i.test(name)) return name;
  if (/^shopify not synced/i.test(note)) return name + ' (Shopify still syncing some days)';
  /* a note that starts with a name keeps its capital (Shopify, Meta), any other word is lower case after the comma */
  const proper = /^(Shopify|Triple Whale|Meta|Google|Amazon|TikTok|Klaviyo)\b/.test(note);
  return name + ', ' + (proper ? note : note.charAt(0).toLowerCase() + note.slice(1));
}


/* ======================= tile trends (Cole 11-29, like Triple Whale) ======================= */

/* The tile trend rules live in the shared tile (kit/tile.js); re-exported so this page and its tests keep their imports. */
import { HOURLY_KEYS, LAST7_CAPTION, trendKind } from '../../kit/tile.js';
export { HOURLY_KEYS, LAST7_CAPTION, trendKind };
const HOUR_NAME = n => (n === 0 ? '12 AM' : n < 12 ? n + ' AM' : n === 12 ? '12 PM' : (n - 12) + ' PM');


/** A tile's trend by the hour for one day. pair = { d, c, through, kind } (dayHours of the day and of its compare
    day; through = the hours to compare, d.now on today, 24 on a closed day). Sums run as a running total by the
    end of each hour, Store MER as the running MER (rebased onto the day's store MER when `value` is given). The
    compare day is dashed over the SAME hours (cut at the current hour on today).
    -> { series: [{ date, value, tip }], ghost: [values] | null, change, caption } or null */
export function hourTrend(key, pair, { value = null, isToday = false, dayLabel = '', cmpLabel = '' } = {}) {
  if (!pair || !pair.d || !HOURLY_KEYS.includes(key)) return null;
  const { d, c } = pair;
  const through = pair.through != null ? pair.through : isToday && d.now != null ? d.now : 24;
  const upto = isToday && d.now != null ? d.now + 1 : 24;
  let cur, then, change = null;
  if (key === 'store_mer') {
    cur = d.mer ? (value != null ? rebaseMer(d.mer, value).mer : d.mer) : null;
    then = c && c.mer ? c.mer : null;
    change = c && c.sales ? sameHoursChange({ now: d.sales, then: c.sales, den: d.spend, denThen: c.spend, through }) : null;
  } else {
    const f = key === 'store_sales' ? 'sales' : 'spend';
    cur = cumulative(d[f]);
    then = c && c[f] ? cumulative(c[f]) : null;
    change = c && c[f] ? sameHoursChange({ now: d[f], then: c[f], through }) : null;
  }
  if (!Array.isArray(cur)) return null;
  const series = cur.slice(0, upto).map((v, i) => (v == null ? null : { date: HOUR_NAME(i), value: v, tip: HOUR_NAME(i) + (isToday && i === d.now ? ' so far' : '') })).filter(Boolean);
  if (series.length < 2) return null;
  /* the compare day over the same hours only: today cuts it at the hour in progress */
  const ghost = then ? then.slice(0, upto).map(v => (v == null ? null : v)) : null;
  const what = key === 'store_mer' ? 'running MER' : 'running total';
  const caption = 'By hour, ' + (isToday ? 'today' : dayLabel || 'this day') + ', ' + what + (ghost && cmpLabel ? ' · dashed: ' + cmpLabel : '');
  return { series, ghost: ghost && ghost.some(v => v != null) ? ghost : null, change, caption };
}



/* ======================= Changes (review.json "Changes") ======================= */

/* isNoise, wholeMoney, beforeAfter and foldSame live in metrics.js next to foldChanges (re-exported above). */

/** The multi-day hero's numbers for the WHOLE picked range (Cole 11-30, fix 2): the metric's own range total first,
    else the sum of its day buckets; the compare is the same-length earlier range. Pure.
    -> { sales, then, spend, nc } (null where nothing loaded) */
export function rangeTotals({ sales, spend, nc, bk, cb } = {}) {
  const sum = rows => { const v = (rows || []).filter(x => x && okNum(x.value)); return v.length ? v.reduce((a, x) => a + +x.value, 0) : null; };
  const val = m => (m && okNum(m.value) ? +m.value : null);
  return {
    sales: val(sales) != null ? val(sales) : sum(bk),
    then: sales && sales.compare && okNum(sales.compare.value) ? +sales.compare.value : sum(cb),
    spend: val(spend),
    nc: val(nc),
  };
}

/* ======================= Home v7 audit fixes (2026-12-06) ======================= */

/** Whole percents that add up to exactly 100 (largest remainder). values: numbers (null or under 0 count as 0).
    -> [fractions] (0.59 = 59%), all null when nothing is above 0. */
export function sharesTo100(values) {
  const v = (values || []).map(x => (okNum(x) && +x > 0 ? +x : 0));
  const tot = v.reduce((a, x) => a + x, 0);
  if (!(tot > 0)) return v.map(() => null);
  const raw = v.map(x => (x / tot) * 100), base = raw.map(Math.floor);
  let left = 100 - base.reduce((a, x) => a + x, 0);
  raw.map((x, i) => ({ i, f: x - base[i] })).sort((a, b) => b.f - a.f).forEach(({ i }) => { if (left > 0 && v[i] > 0) { base[i]++; left--; } });
  return base.map(x => x / 100);
}

/** The channels Home's Sales by channel always lists, so every brand reads the same rows (audit 12-06). */
export const CHANNEL_CORE = ['meta', 'google', 'email', 'direct'];
/** sourceRows' answer as the table rows: the core channels always (a $0 row when nothing came through), any other
    channel with spend or sales, the Direct row even when platforms claimed more than the store sold (then $0).
    Share = of the rows' sales, so it adds up to 100%. outside rows (sales not in store sales) stay out. */
export function channelTable(t) {
  const rows = ((t && t.rows) || []).filter(r => !r.outside);
  const has = new Set(rows.map(r => r.id));
  const out = rows.filter(r => CHANNEL_CORE.includes(r.id) || r.remainder || (r.sales > 0 || r.spend > 0));
  const LABEL = { meta: 'Meta', google: 'Google', email: 'Email and SMS', direct: 'Direct, organic and not credited' };
  for (const id of CHANNEL_CORE) if (!has.has(id)) out.push(id === 'direct' ? { id, label: LABEL[id], remainder: true, spend: null, sales: 0, roas: null } : { id, label: LABEL[id], spend: null, sales: 0, roas: null });
  const ORDER = ['meta', 'google', 'tiktok', 'pinterest', 'snapchat', 'amazon', 'email', 'extra'];
  out.sort((a, b) => (a.remainder ? 1 : 0) - (b.remainder ? 1 : 0) || (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99));
  const sh = sharesTo100(out.map(r => r.sales));
  return out.map((r, i) => ({ ...r, share: sh[i] }));
}

/** Today's store read is missing (audit 12-06: Yak at 7 PM read $0 sales, 0 orders, 0.00x against $151 of ad spend):
    no sales number; or $0 with no hourly read behind it; or $0 while ads spent today (live Yak: 14 hours of $0
    sales next to $151 of spend is a stalled read, not a day with no orders); or $0 with the hours stopping more than
    3 hours before now (nowHour, the brand's clock). A $0 day hour by hour with no spend and hours up to now is a read. */
export function todayStoreMissing({ sales, hours, spend, nowHour } = {}) {
  if (!okNum(sales)) return true;
  if (+sales !== 0) return false;
  const hs = (hours || []).filter(x => x && okNum(x.sales));
  if (!hs.length) return true;
  if (okNum(spend) && +spend > 0) return true;
  const last = Math.max(...hs.map(x => +x.hour).filter(Number.isFinite));
  return okNum(nowHour) && Number.isFinite(last) && +nowHour - last > 3;
}
/** The brand's hour of day now (0 to 23) in its time zone. */
export function hourIn(tz, now = new Date()) {
  try { const v = +new Intl.DateTimeFormat('en-US', { timeZone: tz || undefined, hour: 'numeric', hourCycle: 'h23' }).format(now); return Number.isFinite(v) ? v % 24 : null; } catch { return null; }
}
/** The note under a Store MER number, or null: what its top and bottom hold when that is not the plain online store
    over all ad spend (no online store split yet, Amazon left out or not read). */
export function merNote(m) {
  if (!m || m.value == null || !m.includes) return null;
  return m.scope === 'all' || /Amazon/.test(m.includes) ? m.includes : null;
}

/** The hero's words when Store sales has no number (audit 12-06, VetriPaws): why, in plain words. m: the metric. */
export function heroEmptyText(m) {
  const note = m && m.stateNote ? cleanError(m.stateNote) : null;
  if (m && m.state === 'not_connected') return 'No store sales: ' + (note ? note.replace(/\.$/, '') : 'the store is not connected') + '.';
  if (m && m.state === 'error') return 'No store sales: the store read did not answer. ' + (note || '');
  return 'No store sales for these dates yet' + (note ? ': ' + note.replace(/^./, c => c.toLowerCase()).replace(/\.$/, '') : '') + '.';
}

/* ======================= the main card (Cole 12-10: one card, four numbers, one chart) ======================= */

/** The four numbers by day from the three day series Home already reads (Store sales, Ad spend, New customers; each
    [{ date, value }], value null when that day was not read). -> [{ date, sales, spend, nc, mer, cac }], dates the
    union, oldest first. MER = store sales over ad spend that day; cost per new customer = ad spend over new customers
    that day. A part that is missing, or a bottom of 0, leaves a gap (null), never a fake zero. */
export function dayRows({ sales = [], spend = [], nc = [] } = {}) {
  const val = s => new Map((s || []).filter(p => p && p.date).map(p => [p.date, okNum(p.value) ? +p.value : null]));
  const S = val(sales), P = val(spend), N = val(nc);
  const dates = [...new Set([...S.keys(), ...P.keys(), ...N.keys()])].sort();
  return dates.map(date => {
    const s = S.has(date) ? S.get(date) : null, p = P.has(date) ? P.get(date) : null, n = N.has(date) ? N.get(date) : null;
    return { date, sales: s, spend: p, nc: n, mer: s != null && p > 0 ? s / p : null, cac: p != null && n > 0 ? p / n : null };
  });
}

/** Day rows grouped by 'day', 'week' (Monday first) or 'month': sums per bucket. A ratio counts only the days that
    have both of its parts (a week with one day of spend missing is that week's other days), so a gap never pulls a
    ratio up or down; merOut and cacOut count the days a ratio left out, so the tooltip can say so.
    -> [{ from, to, days, sales, spend, nc, mer, cac, merOut, cacOut }] */
export function bucketRows(rows = [], grain = 'day') {
  const keyOf = d => {
    if (grain === 'day') return d;
    if (grain === 'month') return d.slice(0, 7) + '-01';
    const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10);
  };
  const out = [];
  for (const r of rows) {
    const k = keyOf(r.date);
    let b = out[out.length - 1];
    if (!b || b.key !== k) out.push(b = { key: k, from: r.date, to: r.date, days: 0, s: [], p: [], n: [], ms: 0, mp: 0, mOk: false, cp: 0, cn: 0, cOk: false, mOut: [], cOut: [] });
    b.to = r.date; b.days++;
    if (r.sales != null) b.s.push(r.sales);
    if (r.spend != null) b.p.push(r.spend);
    if (r.nc != null) b.n.push(r.nc);
    if (r.sales != null && r.spend != null) { b.ms += r.sales; b.mp += r.spend; b.mOk = true; } else b.mOut.push(r.spend == null ? 'ad spend' : 'store sales');
    if (r.spend != null && r.nc != null) { b.cp += r.spend; b.cn += r.nc; b.cOk = true; } else b.cOut.push(r.spend == null ? 'ad spend' : 'new customers');
  }
  const tot = a => (a.length ? r2(a.reduce((t, v) => t + v, 0)) : null);
  return out.map(b => ({ from: b.from, to: b.to, days: b.days, sales: tot(b.s), spend: tot(b.p), nc: tot(b.n),
    mer: b.mOk && b.mp > 0 ? b.ms / b.mp : null, cac: b.cOk && b.cn > 0 ? b.cp / b.cn : null, merOut: b.mOut, cacOut: b.cOut }));
}

/** The words for the days a week or month ratio left out: '1 day without ad spend left out of MER'. out: the
    bucketRows merOut or cacOut list (what each left-out day was missing). -> string or null */
export function leftOutText(out, what) {
  if (!out || !out.length) return null;
  const n = out.length, why = out.every(x => x === out[0]) ? out[0] : 'a number';
  return n + (n === 1 ? ' day' : ' days') + ' without ' + why + ' left out of ' + what;
}

/** The period before, lined up with the chart's buckets: each bucket gets the sum of the same number of days from
    the period before, in order (the period before is the same length, so day 1 sits beside day 1). A week of 7 days
    is never set beside a stray day: a bucket whose span the period before does not fill is null.
    buckets: bucketRows rows; prevSeries: [{ date, value }]. -> [number | null] */
export function alignPrev(buckets = [], prevSeries = []) {
  const vals = (prevSeries || []).filter(p => p && p.date).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map(p => (okNum(p.value) ? +p.value : null));
  let i = 0;
  return buckets.map(b => {
    const part = vals.slice(i, i + b.days); i += b.days;
    if (part.length < b.days) return null;
    const nums = part.filter(v => v != null);
    return nums.length ? r2(nums.reduce((t, v) => t + v, 0)) : null;
  });
}

/** Today hour by hour for the main card, from metrics.todayByHour's hours ({ hour, sales, spend, running }). Hours
    after nowHour (the last hour read, or the brand's clock) are still to come: no numbers. An hour before that with
    no row is a gap. MER is the hour's own; running is MER so far (null while spend is too small to mean anything).
    New customers are not read by the hour, so cost per new customer is always a gap here. -> 24 rows. */
export function hourRows(hours = [], nowHour = null) {
  const by = new Map((hours || []).filter(x => x && Number.isFinite(+x.hour)).map(x => [+x.hour, x]));
  const last = by.size ? Math.max(...by.keys()) : -1;
  const now = Number.isFinite(+nowHour) && nowHour != null ? Math.max(+nowHour, last) : last;
  return Array.from({ length: 24 }, (_, hour) => {
    const x = by.get(hour), next = hour > now;
    const s = x && okNum(x.sales) ? +x.sales : null, p = x && okNum(x.spend) ? +x.spend : null;
    return { hour, next, sales: next ? null : s, spend: next ? null : p, nc: null, mer: !next && s != null && p > 0 ? s / p : null,
      running: !next && x && okNum(x.running) ? +x.running : null, cac: null };
  });
}

/** The main card's answer line parts: store sales, ad spend, MER and cost per new customer, or null when there is no
    store sales number (the card says why instead). */
export function mainAnswer({ sales, spend, mer, cac } = {}) {
  if (!okNum(sales)) return null;
  return { sales: +sales, spend: okNum(spend) ? +spend : null, mer: okNum(mer) ? +mer : null, cac: okNum(cac) ? +cac : null };
}

/** The main card's tooltip for one day, week, month or hour: all four numbers, the charted one marked (cls 'cur'),
    the period before for that bar when there is one, and the new customers count as a note. r: a bucketRows or
    hourRows row; fmt: { money, ratio, count }. -> { title, lines: [{ cls, label, value }], note } (metric/v7 hoverLayer).
    A missing number is null (the box says No data), never $0. */
export function mainTip(r, { pick = 'sales', grain = 'day', name = '', merWord = 'MER', prev = null, prevName = 'The period before', fmt } = {}) {
  const f = (v, k) => (v == null ? null : fmt[k](v));
  if (!r || r.next) return { title: name, lines: [], note: 'Still to come' };
  const hour = grain === 'hour';
  const lines = [
    { cls: pick === 'sales' ? 'cur' : 'none', label: 'Store sales', value: f(r.sales, 'money') },
    { cls: pick === 'spend' ? 'cur' : 'none', label: 'Ad spend', value: f(r.spend, 'money') },
    { cls: pick === 'mer' ? 'cur' : 'none', label: hour ? merWord + ' so far' : merWord, value: f(hour ? r.running : r.mer, 'ratio') },
    { cls: pick === 'cac' ? 'cur' : 'none', label: 'Cost per new customer', value: hour ? 'Not by the hour' : f(r.cac, 'money') },
  ];
  if (prev != null) lines.push({ cls: 'cmp', label: prevName, value: f(prev, 'money') });
  const notes = [hour ? 'New customers are not read by the hour' : r.nc != null ? fmt.count(r.nc) + ' new customers' : 'New customers not read'];
  /* a week or month: say which days a ratio left out (a day without ad spend is not in that week's MER) */
  if (!hour && grain !== 'day') notes.push(leftOutText(r.merOut, merWord), leftOutText(r.cacOut, 'cost per new customer'));
  return { title: name, lines, note: notes.filter(Boolean).join('. ') };
}
