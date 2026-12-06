/* Email / SMS, the new look (v7): the numbers its charts, calendar and pop-up draw, worked out with no DOM. Every
   figure here comes from the same reads and models as the old look (model.js); nothing is made up and nothing is
   added across the two reads of Klaviyo's credit.

     calendarModel   the send calendar: a month grid (Monday first, DESIGN 5f) with each campaign on its send day in the STORE's
                     time zone (brand.tz), its Klaviyo count, and the scheduled sends still to go out
     storeDays       email and SMS sales by day (through Triple Whale) against store sales by day, with the share
     sendSeries      revenue per send over time (Klaviyo's count per send, oldest first)
     flowBars        flows sorted by what they made (Klaviyo's count, last 90 days)
     headline        the one plain sentence on top of the Overview
     safeDoc         the email's HTML made safe for a sandboxed srcdoc frame (FRAME_SANDBOX has no allow-scripts) */

import { addDays } from '../../window.js';
import { campaignsModel, ok } from './model.js';

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const n = v => (ok(v) ? +v : null);

/* ---------- months ---------- */
export const monthOf = date => String(date || '').slice(0, 7);
/** 'YYYY-MM' moved by k months. */
export function addMonths(month, k) {
  const y = +month.slice(0, 4), m = +month.slice(5, 7) - 1 + k;
  const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12;
  return yy + '-' + String(mm + 1).padStart(2, '0');
}
export function monthWin(month) {
  const from = month + '-01', next = addMonths(month, 1) + '-01';
  return { from, to: addDays(next, -1), partial: false };
}
export const monthLabel = month => MONTH[+month.slice(5, 7) - 1] + ' ' + month.slice(0, 4);
const dow = date => { const m = ISO.exec(date); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() : 0; };
export const shortDay = d => (ISO.test(String(d || '')) ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');

/* ---------- the send calendar ---------- */
/** The month grid. camps: the what=campaigns answer; tz: the STORE's time zone (the brand's), which places each send
    on its day, never Klaviyo's account zone; month: 'YYYY-MM'; today: the store's today.
    -> { month, label, weeks: [[{ date, day, inMonth, today, sends, upcoming }]], undated (drafts with no send time), total, count, error, noKey, reason,
         covered, coverFrom, first, last } */
export function calendarModel({ camps, tz = 'America/Chicago', month, today = null }) {
  const win = monthWin(month);
  /* the store's zone places the sends: campaignsModel dates every send in the zone it is given */
  const placed = camps && !camps.error ? { ...camps, timezone: tz } : camps;
  const m = campaignsModel({ camps: placed, hub: null, win, tz, today });
  const byDay = new Map(), upDay = new Map();
  for (const r of m.sent) { if (!byDay.has(r.sent)) byDay.set(r.sent, []); byDay.get(r.sent).push(r); }
  for (const u of m.upcoming) {
    const d = u.send_local ? u.send_local.slice(0, 10) : null;
    if (!d || d < win.from || d > win.to) continue;
    if (!upDay.has(d)) upDay.set(d, []); upDay.get(d).push(u);
  }
  for (const list of byDay.values()) list.sort((a, b) => String(a.send_local || '').localeCompare(String(b.send_local || '')));
  /* weeks start Monday (DESIGN 5f), the same as Plan > Calendar and the date picker */
  const mon = date => (dow(date) + 6) % 7;
  const start = addDays(win.from, -mon(win.from)), end = addDays(win.to, 6 - mon(win.to));
  const weeks = [];
  for (let d = start; d <= end; d = addDays(d, 7)) {
    const wk = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(d, i);
      wk.push({ date, day: +date.slice(8, 10), inMonth: date >= win.from && date <= win.to, today: date === today, sends: byDay.get(date) || [], upcoming: upDay.get(date) || [] });
    }
    weeks.push(wk);
  }
  const read = m.sent.filter(r => !r.notRead);
  const total = read.length ? read.reduce((t, r) => t + (r.sales || 0), 0) : null;
  /* the months there is anything to show: from the oldest listed send to the furthest scheduled one */
  const dates = m.sent.map(r => r.sent).concat(m.upcoming.map(u => (u.send_local ? u.send_local.slice(0, 10) : null))).filter(Boolean);
  const all = camps && !camps.error ? (camps.campaigns || []).map(x => x.send_time || x.sent).filter(Boolean).map(s => String(s).slice(0, 10)) : [];
  const span = dates.concat(all, today ? [today] : []).sort();
  return {
    month, label: monthLabel(month), weeks, undated: m.upcoming.filter(u => !u.send_local), total, count: m.sent.length, upcomingCount: [...upDay.values()].reduce((t, l) => t + l.length, 0),
    error: m.error, noKey: m.noKey, reason: m.reason, covered: m.covered, coverFrom: m.coverFrom, coverWhy: m.coverWhy,
    first: span.length ? monthOf(span[0]) : month, last: span.length ? monthOf(span[span.length - 1]) : month,
  };
}

/* ---------- Overview ---------- */
/** Email and SMS by day (the hub's Triple Whale read) against store sales by day (the Store page's series), with the
    share. A day with no store figure has no share, never 0%. */
export function storeDays(days, storeSeries) {
  const st = new Map((storeSeries || []).map(p => [p.date, n(p.value)]));
  return (days || []).map(r => {
    const email = n(r.total), store = st.has(r.date) ? st.get(r.date) : null;
    return { date: r.date, email, store, share: email != null && store != null && store > 0 ? email / store : null };
  });
}
/** Campaigns and flows by day, from the read that gave the split (m.split.by): Triple Whale's series when it splits,
    else Klaviyo's daily read (rev_campaign, rev_flow; a day Klaviyo left out of a good read is 0), on the window's
    days. null when no day is split (Lucky live: Triple Whale's campaigns null and every day 0), so no chart of zeros. */
export function splitDays(m) {
  const sp = m && m.split;
  if (!sp) return null;
  const days = m.days || [];
  const has = rows => rows.some(r => (r.campaigns || 0) + (r.flows || 0) > 0);
  if (sp.by === 'tw') return days.length && has(days) ? days : null;
  const kl = new Map((m.klDays || []).map(d => [d.date, d]));
  const axis = days.length ? days.map(r => r.date) : [...kl.keys()].sort();
  const rows = axis.map(date => { const d = kl.get(date) || {}; const c = n(d.rev_campaign) || 0, f = n(d.rev_flow) || 0; return { date, campaigns: c, flows: f, total: c + f }; });
  return rows.length && has(rows) ? rows : null;
}

/** The one sentence on top: what email and SMS made, its share, the split and the day to look at. Only numbers the
    page already shows; a part that is not read is left out of the sentence. usd: the page's money format. */
export function headline(m, rows, { usd, cmpWord = null } = {}) {
  const s = m.sales, parts = [];
  if (!ok(s.lead)) return m.tw.error ? 'Triple Whale did not answer, so email and SMS sales are not shown.' : 'No email or SMS sales came through for these dates.';
  let first = 'Email and SMS brought in ' + usd(s.lead);
  if (ok(m.share.value)) first += ', ' + Math.round(m.share.value * 1000) / 10 + '% of store sales';
  if (ok(s.prev) && s.prev > 0) {
    const ch = Math.round(((s.lead - s.prev) / s.prev) * 100);
    first += ch === 0 ? ', flat on ' + (cmpWord || 'the compare period') : ', ' + (ch > 0 ? 'up ' : 'down ') + Math.abs(ch) + '% on ' + (cmpWord || 'the compare period');
  }
  parts.push(first + '.');
  const sp = m.split;
  if (sp && sp.campaigns + sp.flows > 0) {
    const fs = Math.round((sp.flows / (sp.campaigns + sp.flows)) * 100);
    parts.push(fs >= 50 ? 'Flows made ' + fs + '% of it.' : 'Campaigns made ' + (100 - fs) + '% of it.');
  }
  const best = (rows || []).filter(r => ok(r.email)).sort((a, b) => b.email - a.email)[0];
  if (best && best.email > 0 && rows.length > 2) parts.push('The biggest day was ' + shortDay(best.date) + ', at ' + usd(best.email) + '.');
  return parts.join(' ');
}

/* ---------- Campaigns ---------- */
/** Revenue per send, oldest first: one point per send (Klaviyo's count). A send whose results were not read is null. */
export const sendSeries = sent => (sent || []).slice().sort((a, b) => String(a.send_local || a.sent).localeCompare(String(b.send_local || b.sent)))
  .map(r => ({ ...r, value: r.notRead ? null : n(r.sales) }));

/* ---------- Flows ---------- */
/** Flows with sales, biggest first, and how many earned nothing (they stay in the table under the chart). */
export function flowBars(rows) {
  const earned = (rows || []).filter(r => !r.notRead && ok(r.sales) && r.sales > 0).sort((a, b) => b.sales - a.sales);
  const total = earned.reduce((t, r) => t + r.sales, 0);
  return { bars: earned.map(r => ({ ...r, share: total ? r.sales / total : null })), total, idle: (rows || []).length - earned.length };
}

/* ---------- the email itself ---------- */
/** The frame's sandbox: links may open a new tab; nothing in the email can run (no allow-scripts) or reach this app
    (no allow-same-origin), submit a form or move the page. */
export const FRAME_SANDBOX = 'allow-popups allow-popups-to-escape-sandbox';
/* A link or image in a srcdoc frame resolves against THIS app's address, so a template tag ("[unsubscribe_tag]",
   "{% unsubscribe %}") or a relative path would open a page of this app. Only absolute http(s) (and mailto:, tel: for links,
   data:image for images) stay; anything else is dropped, so the link is inert and the image is not fetched. */
const OK_LINK = /^(https?:\/\/|mailto:|tel:)/i, OK_IMG = /^(https?:\/\/|data:image\/)/i;
function safeUrlAttr(attr, raw) {
  const v = String(raw).replace(/^["']|["']$/g, '').trim(), a = attr.toLowerCase();
  if (a === 'srcset') return v.split(',').every(p => OK_IMG.test(p.trim())) ? ' srcset="' + v.replace(/"/g, '&quot;') + '"' : '';
  const good = a === 'href' ? OK_LINK.test(v) : a === 'action' ? false : OK_IMG.test(v);
  return good ? ' ' + attr + '="' + v.replace(/"/g, '&quot;') + '"' : '';
}
/** The email's HTML for srcdoc: scripts, frames, refreshes and inline handlers taken out (the sandbox already stops
    them; this keeps the copy clean), links opening in a new tab. */
export function safeDoc(html) {
  let s = String(html || '');
  s = s.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '').replace(/<script\b[^>]*>/gi, '')
    .replace(/<(iframe|object|embed)\b[\s\S]*?(<\/\1\s*>|>)/gi, '')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(href|src|srcset|action|background|poster)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, (all, attr, raw) => safeUrlAttr(attr, raw));
  const base = '<base target="_blank">';
  return /<head\b[^>]*>/i.test(s) ? s.replace(/<head\b([^>]*)>/i, '<head$1>' + base) : base + s;
}
