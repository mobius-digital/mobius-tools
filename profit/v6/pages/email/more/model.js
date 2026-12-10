/* Email / SMS > Themes, Health and Tests (2026-12-10): the numbers and words the three tabs
   draw, worked out once, with no DOM. tests/email-themes.mjs checks them.

   The reads are the ones the Email pages already make (pages/email/reads.js), plus one new read for Tests:
     what=campaigns       the newest 60 sends with Klaviyo's results over its last 90 days (recipients, delivered, open,
                          click, orders, sales, unsubscribe, bounce and spam complaint rates; texts have no opens, bounces
                          or spam complaints)
     what=flows_report    each flow for the dates at the top, with its messages' own results
     what=daily           Klaviyo's counts by day for 180 days: received, opened, clicked, bounced, spam, unsubscribed
     what=campaign_tests  A/B test results per version (the worker's new read, never run live before this build)
   Sales are Klaviyo's own credit (placed order), the same as the Campaigns tab, never Triple Whale's pixel. */

import { ok, localOf, sumKey, isNoKey, failedNote } from '../model.js';
import { addDays, daysBetween } from '../../../window.js';
import { labelSend, OFFERS, ANGLES, NONE, UNLABELED } from './label.js';

const n = v => (ok(v) ? +v : null);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
export const spanText = (a, b) => (!a || !b ? '' : a === b ? md(a) : a.slice(0, 7) === b.slice(0, 7) ? md(a) + ' to ' + +b.slice(8, 10) : md(a) + ' to ' + md(b));
export const money = v => (!ok(v) ? 'No data' : '$' + Math.round(+v).toLocaleString('en-US'));
export const cents = v => (!ok(v) ? 'No data' : '$' + (+v).toFixed(2));
export const count = v => (!ok(v) ? 'No data' : Math.round(+v).toLocaleString('en-US'));
/** A rate as a percent: 1 decimal under 10%, 2 under 1%, never a long tail. */
export const pct = v => { if (!ok(v)) return 'No data'; const x = +v * 100; const d = Math.abs(x) < 0.1 ? 3 : Math.abs(x) < 2 ? 2 : Math.abs(x) < 10 ? 1 : 0; return x.toFixed(d).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') + '%'; };
export const plural = (k, one, many) => count(k) + ' ' + (+k === 1 ? one : many || one + 's');

/* ---------- Klaviyo's coverage ---------- */
export const RESULT_DAYS = 90, MAX_SENDS = 60;
/** The first day Klaviyo's campaign results cover: 90 days back, or the oldest of the 60 sends listed when the list is full. */
export function coverFrom(rows, today) {
  let from = today ? addDays(today, -RESULT_DAYS) : null;
  if (rows.length >= MAX_SENDS) { const oldest = rows.map(r => r.sent).filter(Boolean).sort()[0]; if (oldest && (!from || oldest > from)) from = oldest; }
  return from;
}
/** The period before a window: the same number of days just before it. */
export function beforeOf(win) {
  if (!win || !win.from || !win.to) return null;
  const len = daysBetween(win.from, win.to);
  return { from: addDays(win.from, -len), to: addDays(win.from, -1) };
}

/* ---------- sends ---------- */
/** Klaviyo's sends (what=campaigns) as rows, dated in the store's time zone, each with its offer and angle.
    A send whose results Klaviyo did not return keeps its name and date and has notRead, never zeros. */
export function sendRows(camps, tz = 'America/Chicago', cal = []) {
  if (!camps || camps.error) return [];
  const zone = tz || camps.timezone || 'America/Chicago';
  const note = String(camps.results_note || '');
  const allFailed = /^results could not be read/i.test(note), smsFailed = /sms results could not be read/i.test(note);
  return (Array.isArray(camps.campaigns) ? camps.campaigns : []).map(x => {
    const at = localOf(x.send_time || x.sent, zone), sms = x.channel === 'sms', bad = allFailed || (smsFailed && sms);
    const r = { id: String(x.id), name: x.name || x.subject || 'Untitled campaign', subject: x.subject || null, preview: x.preview || null, tags: x.tags || null,
      channel: sms ? 'sms' : 'email', sent: at.date, send_local: at.local, notRead: bad,
      /* a send that goes out in each person's own time zone, or at Klaviyo's smart send time, has no one hour */
      oneHour: !(x.is_local || /smart/i.test(String(x.send_method || ''))),
      recipients: bad ? null : n(x.recipients), delivered: bad ? null : n(x.delivered), open_rate: sms || bad ? null : n(x.open_rate), click_rate: bad ? null : n(x.click_rate),
      orders: bad ? null : n(x.conversions), sales: bad ? null : n(x.conversion_value), order_rate: bad ? null : n(x.conversion_rate), unsub_rate: bad ? null : n(x.unsubscribe_rate),
      bounce_rate: sms || bad ? null : n(x.bounce_rate), spam_rate: sms || bad ? null : n(x.spam_complaint_rate) };
    return { ...r, ...labelSend(r, cal) };
  }).filter(r => r.sent);
}
export const inside = (rows, w) => (w ? rows.filter(r => r.sent >= w.from && r.sent <= w.to) : []);

/** A group of sends added up. Rates are weighted by who got each send (delivered, else recipients); a total no send
    has is null, never 0. */
export function sumUp(rows = []) {
  const read = rows.filter(r => !r.notRead);
  const w = r => (ok(r.delivered) && +r.delivered > 0 ? +r.delivered : ok(r.recipients) ? +r.recipients : 0);
  const rate = key => { let t = 0, d = 0; for (const r of read) if (ok(r[key]) && w(r) > 0) { t += +r[key] * w(r); d += w(r); } return d ? t / d : null; };
  const rec = sumKey(read, 'recipients'), sales = sumKey(read, 'sales'), orders = sumKey(read, 'orders');
  return { campaigns: rows.length, read: read.length, recipients: rec, sales, orders, open: rate('open_rate'), click: rate('click_rate'), unsub: rate('unsub_rate'),
    order: rec && orders != null ? orders / rec : null, spr: rec && sales != null ? sales / rec : null, spc: read.length && sales != null ? sales / read.length : null };
}

/* ---------- Themes ---------- */
export const THEME_BY = [{ id: 'offer', label: 'Offer' }, { id: 'angle', label: 'Angle' }];
export const themeOf = id => THEME_BY.find(t => t.id === id) || THEME_BY[0];
const LAST = [NONE.id, UNLABELED.id];
/** Sends grouped by offer or angle, biggest sales first, No offer and Not labeled last. prev: the period before's sends
    (null when that period is outside Klaviyo's coverage, so nothing is compared). */
export function groupsOf(rows = [], by = 'offer', prev = null) {
  const key = r => (by === 'angle' ? r.angle : r.offer);
  const map = new Map();
  for (const r of rows) { const k = key(r); if (!map.has(k.id)) map.set(k.id, { key: k.id, label: k.label, rows: [] }); map.get(k.id).rows.push(r); }
  const was = new Map();
  if (prev) for (const r of prev) { const k = key(r).id; if (!was.has(k)) was.set(k, []); was.get(k).push(r); }
  return [...map.values()].map(g => ({ ...g, ...sumUp(g.rows), was: prev ? (was.has(g.key) ? sumUp(was.get(g.key)) : sumUp([])) : null, fromCal: g.rows.filter(r => r.offerFrom === 'calendar').length }))
    .sort((a, b) => (LAST.includes(a.key) ? 1 : 0) - (LAST.includes(b.key) ? 1 : 0) || (b.sales || 0) - (a.sales || 0) || b.campaigns - a.campaigns);
}
/** The answer under the Themes card's title. */
export function themeSentence(groups = [], by = 'offer') {
  const named = groups.filter(g => !LAST.includes(g.key) && g.sales != null);
  if (!groups.length) return null;
  if (!named.length) return by === 'offer' ? 'No send in these dates named an offer in its subject, preview or name.' : 'No send in these dates matched an angle yet. They sit under Not labeled.';
  const top = named[0];
  let s = `${top.label} sends sold the most: ${money(top.sales)} from ${plural(top.campaigns, 'campaign')}, ${cents(top.spr)} per recipient.`;
  const best = named.filter(g => g.read >= 2 && g.spr != null).sort((a, b) => b.spr - a.spr)[0];
  if (best && best.key !== top.key) s += ` ${best.label} earned the most per recipient: ${cents(best.spr)}.`;
  return s;
}

/* over time: its own 12 weeks, one line per group */
export const TREND_WEEKS = 12;
export const TREND_METRICS = [{ id: 'sales', label: 'Sales', fmt: 'money' }, { id: 'spr', label: 'Sales per recipient', fmt: 'cents' }, { id: 'open', label: 'Open rate', fmt: 'pct' }, { id: 'click', label: 'Click rate', fmt: 'pct' }];
/** Monday of a day's week. */
export const weekOf = d => { const x = new Date(d + 'T12:00:00Z'); const back = (x.getUTCDay() + 6) % 7; return addDays(d, -back); };
/** The 12 weeks ending this week, and per group a value each week (a rate with no send that week is null, a gap; sales are $0).
    Lines: the 4 groups with the most sales over those weeks. -> { weeks: [monday], lines: [{ key, label, values }], more } */
export function trendOf(rows = [], by = 'offer', metric = 'sales', today) {
  const end = weekOf(today), first = addDays(end, -7 * (TREND_WEEKS - 1));
  const weeks = Array.from({ length: TREND_WEEKS }, (_, i) => addDays(first, 7 * i));
  const inRange = rows.filter(r => r.sent >= first && r.sent <= addDays(end, 6));
  const groups = groupsOf(inRange, by).filter(g => g.read);
  const top = groups.slice().sort((a, b) => (b.sales || 0) - (a.sales || 0)).slice(0, 4);
  /* sales: a week with no send in a group made $0 from it (once Klaviyo has results); a rate has no value that week, a gap */
  const lo = rows.reduce((m, r) => (!r.notRead && r.sent && (!m || r.sent < m) ? r.sent : m), null);
  const none = w => (metric === 'sales' && lo && w >= weekOf(lo) ? 0 : null);
  const lines = top.map(g => ({ key: g.key, label: g.label, values: weeks.map(w => { const s = sumUp(g.rows.filter(r => weekOf(r.sent) === w)); return s.read ? s[metric] : none(w); }) }));
  return { weeks, lines, more: Math.max(0, groups.length - top.length), from: first, to: addDays(end, 6) };
}

/* subject lines: the email sends in the dates with the best open rate */
export const SUBJECT_MIN = 500;
export function subjectRows(rows = [], k = 10, testIds = new Set()) {
  return rows.filter(r => r.channel === 'email' && !r.notRead && !testIds.has(r.id) && ok(r.open_rate) && (r.recipients || 0) >= SUBJECT_MIN && (r.subject || r.name))
    .sort((a, b) => b.open_rate - a.open_rate).slice(0, k)
    .map(r => ({ key: r.id, subject: r.subject || r.name, preview: r.preview, name: r.name, sent: r.sent, recipients: r.recipients, open: r.open_rate, click: r.click_rate, sales: r.sales, offer: r.offer, angle: r.angle }));
}

/* send timing: by day of week or hour of day, each figure against the average of every send */
const DOW = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const hourWords = hr => (hr % 12 || 12) + (hr < 12 ? ' AM' : ' PM');
export const TIMING_BY = [{ id: 'day', label: 'Day of week' }, { id: 'hour', label: 'Hour of day' }];
/** -> { rows: [{ key, label, ...sumUp, enough }], avg: sumUp(all), local } (a day or hour with no send is left out, never a 0
    row). The hour view leaves out sends that went out in each person's own time zone (local, counted). A day or hour
    needs TIMING_MIN sends before it gets a pill or the answer line (enough). */
export const TIMING_MIN = 4;
export function timingOf(rows = [], by = 'day') {
  const all = rows.filter(r => !r.notRead && r.send_local);
  const sent = by === 'hour' ? all.filter(r => r.oneHour !== false) : all;
  const keyOf = r => (by === 'hour' ? +r.send_local.slice(11, 13) : (new Date(r.sent + 'T12:00:00Z').getUTCDay() + 6) % 7);
  const map = new Map();
  for (const r of sent) { const k = keyOf(r); if (!isFinite(k)) continue; if (!map.has(k)) map.set(k, []); map.get(k).push(r); }
  const out = [...map.entries()].sort((a, b) => a[0] - b[0]).map(([k, list]) => { const u = sumUp(list); return { key: String(k), label: by === 'hour' ? hourWords(k) : DOW[k], ...u, enough: u.read >= TIMING_MIN }; });
  return { rows: out, avg: sumUp(sent), local: all.length - sent.length };
}

/* ---------- Health ---------- */
/** The grades, best first. A metric's score is its grade's points; the page score is their average. */
export const GRADES = [{ id: 'excellent', label: 'Excellent', pts: 100 }, { id: 'good', label: 'Good', pts: 80 }, { id: 'fair', label: 'Fair', pts: 55 }, { id: 'poor', label: 'Poor', pts: 25 }];
/* cuts: the Excellent, Good and Fair lines. higher: more is better (opens, clicks); else less is better. */
export const EMAIL_METRICS = [
  { id: 'open', label: 'Open rate', higher: true, cuts: [0.40, 0.30, 0.20] },
  { id: 'click', label: 'Click rate', higher: true, cuts: [0.025, 0.012, 0.006] },
  { id: 'bounce', label: 'Bounce rate', higher: false, cuts: [0.005, 0.01, 0.02] },
  { id: 'unsub', label: 'Unsubscribe rate', higher: false, cuts: [0.002, 0.004, 0.008] },
  { id: 'spam', label: 'Spam complaint rate', higher: false, cuts: [0.0002, 0.0005, 0.001] },
];
export const SMS_METRICS = [
  { id: 'click', label: 'Click rate', higher: true, cuts: [0.08, 0.05, 0.03] },
  { id: 'unsub', label: 'Unsubscribe rate', higher: false, cuts: [0.01, 0.02, 0.03] },
];
export const metricsOf = ch => (ch === 'sms' ? SMS_METRICS : EMAIL_METRICS);
/** Half the smallest gap between a metric's lines: a change smaller than that reads Flat. */
export const stepOf = m => (m && m.cuts ? m.cuts.slice(1).reduce((s, c, i) => Math.min(s, Math.abs(c - m.cuts[i])), Infinity) / 2 : 0);
/** When a result lands in the tables: opens and clicks only when Poor (a Fair open rate is normal for a big list);
    bounces, unsubscribes and spam complaints at Fair, since they hurt the list. */
export const flagAt = m => (m.higher ? 3 : 2);
/** A rate's grade on a metric, or null with no rate. */
export function gradeOf(m, v) {
  if (!ok(v)) return null;
  const x = +v, [a, b, c] = m.cuts;
  const i = m.higher ? (x >= a ? 0 : x >= b ? 1 : x >= c ? 2 : 3) : (x < a ? 0 : x < b ? 1 : x < c ? 2 : 3);
  return GRADES[i];
}
/** The line written under a metric: "Excellent 40% or more, Good 30 to 40%, Fair 20 to 30%, Poor under 20%". */
export function thresholdText(m) {
  const [a, b, c] = m.cuts.map(v => pct(v).replace('%', ''));
  return m.higher ? `Excellent ${a}% or more, Good ${b} to ${a}%, Fair ${c} to ${b}%, Poor under ${c}%`
    : `Excellent under ${a}%, Good ${a} to ${b}%, Fair ${b} to ${c}%, Poor ${c}% or more`;
}
/** The score from a set of rates: the average of the graded metrics' points, and its band. Metrics with no rate are left
    out (and named). -> { score, grade, rows: [{ id, label, value, grade, line }], missing: [label] } */
export function scoreOf(rates, ch = 'email') {
  const rows = metricsOf(ch).map(m => ({ id: m.id, label: m.label, higher: m.higher, value: rates ? rates[m.id] : null, grade: gradeOf(m, rates ? rates[m.id] : null), line: thresholdText(m) }));
  const have = rows.filter(r => r.grade);
  const score = have.length ? Math.round(have.reduce((t, r) => t + r.grade.pts, 0) / have.length) : null;
  return { score, grade: score == null ? null : bandOf(score), rows, missing: rows.filter(r => !r.grade).map(r => r.label) };
}
export const bandOf = s => (s >= 85 ? GRADES[0] : s >= 70 ? GRADES[1] : s >= 50 ? GRADES[2] : GRADES[3]);

/* the daily counts: Klaviyo's metric names, so a count that failed to read is said, never 0 */
const DAILY = { received: ['Received Email'], opened: ['Opened Email'], clicked: ['Clicked Email'], bounced: ['Bounced Email'], spam: ['Marked Email as Spam'],
  unsub: ['Unsubscribed from Email Marketing', 'Unsubscribed'], sms_received: ['Received SMS'], sms_clicked: ['Clicked SMS'], sms_lost: ['Unsubscribed from SMS Marketing', 'Unsubscribed from SMS'] };
/** Which daily counts were read. A metric Klaviyo does not have, or one whose read failed, is not read. */
export function dailyRead(daily) {
  const miss = new Set(Array.isArray(daily && daily.metrics_missing) ? daily.metrics_missing : []);
  const note = String((daily && daily.results_note) || '');
  const out = {};
  for (const [k, names] of Object.entries(DAILY)) out[k] = !!daily && !daily.error && !miss.has(k) && !names.some(x => note.includes(x + ':'));
  return out;
}
/** Email or text rates from Klaviyo's daily counts over some days. Counts by event day: opens and clicks are people a day.
    -> { rates: { open, click, bounce, unsub, spam }, sent: received count, days } (a rate whose count was not read is null) */
export function ratesFromDays(daily, w, ch = 'email') {
  if (!daily || daily.error || !Array.isArray(daily.days) || !w) return { rates: null, sent: null, days: 0 };
  const read = dailyRead(daily);
  const days = daily.days.filter(d => d.date >= w.from && d.date <= w.to);
  const sum = k => days.reduce((t, d) => t + (ok(d[k]) ? +d[k] : 0), 0);
  if (ch === 'sms') {
    if (!read.sms_received) return { rates: null, sent: null, days: days.length };
    const rec = sum('sms_received');
    if (!rec) return { rates: null, sent: 0, days: days.length };
    return { rates: { click: read.sms_clicked ? sum('sms_clicked') / rec : null, unsub: read.sms_lost ? sum('sms_lost') / rec : null }, sent: rec, days: days.length };
  }
  if (!read.received) return { rates: null, sent: null, days: days.length };
  const rec = sum('received');
  if (!rec) return { rates: null, sent: 0, days: days.length };
  const r = k => (read[k] ? sum(k) / rec : null);
  return { rates: { open: r('opened'), click: r('clicked'), bounce: read.bounced ? sum('bounced') / (rec + sum('bounced')) : null, unsub: r('unsub'), spam: r('spam') }, sent: rec, days: days.length };
}
/** The score by week for 12 weeks (its own window), from the daily counts. A week with nothing sent is a gap. */
export function scoreWeeks(daily, today, ch = 'email') {
  const end = weekOf(today), first = addDays(end, -7 * (TREND_WEEKS - 1));
  const lo = daily && daily.from ? daily.from : null;
  return Array.from({ length: TREND_WEEKS }, (_, i) => {
    const from = addDays(first, 7 * i), to = addDays(from, 6);
    if (lo && from < lo) return { week: from, score: null, grade: null, sent: null };
    const r = ratesFromDays(daily, { from, to: to > today ? today : to }, ch);
    const s = r.rates && r.sent ? scoreOf(r.rates, ch) : { score: null, grade: null };
    return { week: from, score: s.score, grade: s.grade, sent: r.sent };
  });
}

/** Campaigns and flows to look at: a Poor open or click rate, or a Fair or Poor bounce, unsubscribe or spam complaint
    rate (a send to under 250 people is too small to grade).
    -> [{ key, name, kind, sent, recipients, cells: { metric id: { value, grade } }, worst }] worst first */
export const GRADE_MIN = 250;
export function problemRows(items = [], ch = 'email') {
  const ms = metricsOf(ch);
  return items.filter(x => (x.recipients || 0) >= GRADE_MIN).map(x => {
    const cells = Object.fromEntries(ms.map(m => [m.id, { value: x[m.id], grade: gradeOf(m, x[m.id]) }]));
    const worst = ms.reduce((w, m) => Math.max(w, cells[m.id].grade ? GRADES.indexOf(cells[m.id].grade) : -1), -1);
    const flagged = ms.filter(m => cells[m.id].grade && GRADES.indexOf(cells[m.id].grade) >= flagAt(m)).map(m => m.id);
    return { ...x, cells, worst, flagged };
  }).filter(x => x.flagged.length).sort((a, b) => b.worst - a.worst || (b.recipients || 0) - (a.recipients || 0));
}
/** A campaign row's rates by the Health metric ids. */
export const campaignRates = r => ({ key: 'c:' + r.id, id: r.id, name: r.subject || r.name, sub: r.subject && r.subject !== r.name ? r.name : null, kind: 'campaign', sent: r.sent, channel: r.channel, recipients: r.recipients,
  open: r.open_rate, click: r.click_rate, bounce: r.bounce_rate, unsub: r.unsub_rate, spam: r.spam_rate });
/** A flow's rates on one channel, from its messages on that channel (a flow with email and texts is split, so a text
    never pulls down an open rate). The flow's own spam rate counts only when it sends email alone. */
export function flowRates(f, ch = 'email') {
  const msgs = (Array.isArray(f.messages) ? f.messages : []).filter(m => (m.channel === 'sms' ? 'sms' : 'email') === ch);
  const chans = Array.isArray(f.channels) ? f.channels : [];
  if (!msgs.length) {
    /* no messages listed: the flow's own rates, only when it sends on this channel alone */
    if (chans.length !== 1 || chans[0] !== ch) return null;
    return { key: 'f:' + f.id, id: f.id, name: f.name || f.id, kind: 'flow', recipients: n(f.recipients), open: ch === 'sms' ? null : n(f.open_rate), click: n(f.click_rate), bounce: ch === 'sms' ? null : n(f.bounce_rate), unsub: n(f.unsubscribe_rate), spam: ch === 'sms' ? null : n(f.spam_rate) };
  }
  const w = m => (ok(m.delivered) && +m.delivered > 0 ? +m.delivered : +m.recipients || 0);
  const rate = k => { let t = 0, d = 0; for (const m of msgs) if (ok(m[k]) && w(m) > 0) { t += +m[k] * w(m); d += w(m); } return d ? t / d : null; };
  return { key: 'f:' + f.id, id: f.id, name: f.name || f.id, kind: 'flow', recipients: msgs.reduce((t, m) => t + (+m.recipients || 0), 0),
    open: ch === 'sms' ? null : rate('open_rate'), click: rate('click_rate'), bounce: ch === 'sms' ? null : rate('bounce_rate'), unsub: rate('unsubscribe_rate'),
    spam: ch === 'email' && chans.length === 1 && chans[0] === 'email' ? n(f.spam_rate) : null };
}
/** Does this brand have texts to grade? (an SMS send in the list, a flow that texts, or texts in the daily counts) */
export function hasSms(rows = [], flows = [], daily = null) {
  if (rows.some(r => r.channel === 'sms')) return true;
  if ((flows || []).some(f => Array.isArray(f.channels) && f.channels.includes('sms'))) return true;
  return !!(daily && Array.isArray(daily.days) && daily.days.some(d => +d.sms_received > 0));
}

/* ---------- Tests ---------- */
export const TEST_METRICS = [{ id: 'spr', label: 'Sales per recipient', fmt: 'cents', sales: true }, { id: 'order', label: 'Order rate', fmt: 'pct', sales: true },
  { id: 'click', label: 'Click rate', fmt: 'pct' }, { id: 'open', label: 'Open rate', fmt: 'pct' }];
export const testMetricOf = id => TEST_METRICS.find(m => m.id === id) || TEST_METRICS[0];
/* a call needs every version to reach 1,000 recipients; a rate's lead must pass a two-proportion test at about 90%
   (z 1.645); sales per recipient needs the order rate's test to pass, or 30 orders on every version */
export const TEST_MIN = { recipients: 1000, z: 1.645, orders: 30 };
/** Klaviyo's test answer (what=campaign_tests) joined to the sends list for names and dates. -> [{ id, name, subject, sent,
    channel, variants: [{ key, name, recipients, open, click, orders, sales, spr, order }] }] newest first */
export function testsOf(answer, rows = []) {
  const byId = new Map(rows.map(r => [r.id, r]));
  const list = answer && Array.isArray(answer.tests) ? answer.tests : [];
  return list.map(t => {
    const r = byId.get(String(t.campaign_id)) || {};
    const variants = (t.variants || []).map((v, i) => {
      const rec = n(v.recipients), sales = n(v.conversion_value), orders = n(v.conversions);
      return { key: String(v.id || i), name: v.name || 'Version ' + String.fromCharCode(65 + i), recipients: rec, open: r.channel === 'sms' ? null : n(v.open_rate), click: n(v.click_rate),
        orders, sales, spr: rec && sales != null ? sales / rec : null, order: rec && orders != null ? orders / rec : n(v.conversion_rate) };
    });
    return { id: String(t.campaign_id), name: r.name || t.name || 'Campaign ' + t.campaign_id, subject: r.subject || null, sent: r.sent || (t.sent ? String(t.sent).slice(0, 10) : null), channel: r.channel || 'email', variants };
  }).filter(t => t.variants.length >= 2).sort((a, b) => String(b.sent || '').localeCompare(String(a.sent || '')));
}
/** The two-proportion z score for rate a on na people against rate b on nb (0 when it cannot be worked out). */
export function zOf(a, na, b, nb) {
  if (!(na > 0 && nb > 0) || !ok(a) || !ok(b)) return 0;
  const p = (a * na + b * nb) / (na + nb), se = Math.sqrt(p * (1 - p) * (1 / na + 1 / nb));
  return se > 0 ? (a - b) / se : 0;
}
/** The call on one test by a metric: a winner, leading but not sure yet, or too early, each with why in plain words.
    -> { state: 'winner' | 'leading' | 'early', winner, leader, lead, why } */
export function callTest(t, metric = 'spr') {
  const m = testMetricOf(metric);
  const vs = t.variants;
  if (vs.some(v => !ok(v[m.id]))) return { state: 'early', winner: null, leader: null, why: 'Klaviyo has no ' + m.label.toLowerCase() + ' for every version.' };
  const small = vs.reduce((a, v) => Math.min(a, v.recipients || 0), Infinity);
  if (small < TEST_MIN.recipients) return { state: 'early', winner: null, leader: null, why: 'Each version needs ' + count(TEST_MIN.recipients) + ' recipients. The smallest had ' + count(small) + '.' };
  const [a, b] = vs.slice().sort((x, y) => y[m.id] - x[m.id]);
  const lead = b[m.id] > 0 ? a[m.id] / b[m.id] - 1 : a[m.id] > 0 ? Infinity : 0;
  const ahead = isFinite(lead) ? Math.round(lead * 100) + '% ahead' : 'the only one with any';
  let sure;
  if (m.id === 'spr') {
    const z = zOf(a.order, a.recipients, b.order, b.recipients);
    sure = (a.order >= b.order && z >= TEST_MIN.z) || vs.every(v => (v.orders || 0) >= TEST_MIN.orders);
  } else sure = zOf(a[m.id], a.recipients, b[m.id], b.recipients) >= TEST_MIN.z;
  if (!(lead > 0)) return { state: 'leading', winner: null, leader: null, lead: 0, why: 'The top two are level on ' + m.label.toLowerCase() + '.' };
  if (!sure) return { state: 'leading', winner: null, leader: a.key, lead, why: a.name + ' leads on ' + m.label.toLowerCase() + ', ' + ahead + ', but the gap could still be chance' + (m.id === 'spr' ? ': it needs a clear gap in order rate, or ' + TEST_MIN.orders + ' orders on every version.' : '.') };
  return { state: 'winner', winner: a.key, leader: a.key, lead, why: a.name + ' won on ' + m.label.toLowerCase() + ', ' + ahead + '.' };
}
/** Klaviyo's answer for tests: ok; refused (Klaviyo would not split results by version); busy (the read failed just
    now); nokey or error. */
export function testsState(answer, err) {
  if (err) return { state: isNoKey(err) ? 'nokey' : 'error', why: String(err) };
  if (!answer) return { state: 'error', why: 'Klaviyo did not answer' };
  if (answer.tests_error) return { state: 'refused', why: String(answer.tests_error) };
  if (failedNote(answer.results_note)) return { state: 'busy', why: String(answer.results_note) };
  return { state: 'ok', why: null };
}

/* ---------- the folds ---------- */
export const HOW = {
  common: [
    "Sales are Klaviyo's own credit for each send (placed order), the same as the Campaigns tab. They are not Triple Whale's pixel.",
    "Klaviyo gives results for the newest 60 campaigns over its last 90 days. Dates before that say so and are not compared.",
    'Rates are weighted by how many people got each send, so a big send counts more than a small one. Changes in rates are in points.',
  ],
  themes: [
    'Each send gets one offer and one angle from its own words: its subject, preview text and campaign name. The first rule that matches wins. No AI reads them.',
    'When the words name no offer and the calendar has a sale or drop running that day, the calendar offer is used, and the row says so.',
    'No offer means nothing in the words or the calendar named one. Not labeled means no angle matched. Neither is guessed.',
    'Sales per recipient is sales over everyone the sends went to. Sales per campaign is sales over the sends with results.',
    'The change pills compare each group with the same group in the days just before.',
    'Over time keeps its own 12 weeks, whatever the dates at the top. A week with no send in a group is $0 of sales, and a gap for the rates.',
    'Subject lines lists email sends to ' + count(SUBJECT_MIN) + ' or more people, A/B tests left out (they are on the Tests tab).',
    'Send timing reads the store time zone. A day or hour needs ' + TIMING_MIN + ' sends before it gets a pill. Sends that went out in each person\u2019s own time zone, or at Klaviyo\u2019s smart send time, are left out of the hours.',
  ],
  health: [
    'Email gets a score out of 100: the average of its five grades, where Excellent counts 100, Good 80, Fair 55, Poor 25. 85 or more is Excellent, 70 Good, 50 Fair, under 50 Poor.',
    'The lines: open rate Excellent 40% or more, Good 30%, Fair 20%. Click rate Excellent 2.5% or more, Good 1.2%, Fair 0.6%. Bounce rate Excellent under 0.5%, Good under 1%, Fair under 2%. Unsubscribe rate Excellent under 0.2%, Good under 0.4%, Fair under 0.8%. Spam complaint rate Excellent under 0.02%, Good under 0.05%, Fair under 0.1%.',
    'Texts are graded on two measures, click rate (Excellent 8% or more, Good 5%, Fair 3%) and unsubscribe rate (Excellent under 1%, Good under 2%, Fair under 3%), so they get two grades, not a score. Text clicks can include link previews some phones open on their own, so a click rate may read high.',
    "The grades read Klaviyo's counts by day for every send, campaigns and flows: received, opened, clicked, bounced, spam complaints and unsubscribes. Opens and clicks are people a day.",
    'Bounce rate is bounces over emails sent. The other rates are over emails received. A change smaller than half the gap between two grade lines reads Flat.',
    'The score over time keeps its own 12 weeks, whatever the dates at the top.',
    'The tables list campaigns and flows sent to ' + count(GRADE_MIN) + ' or more people with a Poor open or click rate, or a Fair or Poor bounce, unsubscribe or spam complaint rate. A Fair open or click rate is common on a big list, so it is not listed.',
  ],
  tests: [
    "Klaviyo's A/B test results per version, over its last 90 days. The dates at the top do not change this page.",
    'Klaviyo sends each version to a slice of the list, then sends the winner to the rest. So versions can differ in size and send time, and the version sent to the rest gets later, bigger numbers.',
    'A winner needs every version to reach ' + count(TEST_MIN.recipients) + ' recipients and a gap that is very unlikely to be chance (a two-proportion test at about 90%). On sales per recipient, the order rate must pass that test, or every version needs ' + TEST_MIN.orders + ' orders.',
    'Leading, not sure yet means one version is ahead but the gap could still be chance. Too early means a version went to too few people.',
    'Shading compares the versions of one test: the darker cell is the better one.',
  ],
};
export { OFFERS, ANGLES, NONE, UNLABELED };
