/* THE CLIENT POSTS (2026-10-19, the reporting audit, phase 1: docs/locus-reporting-audit.html; third pass the same night
 * after Cole's review: "it shouldn't sound like AI, it should sound like it's coming from the team").
 *
 * Everything a client channel receives is ONE post a day from Cole's own token, in one of two shapes. The text is built
 * here from stored numbers by fixed rules, so the same data always draws the same lines and a test can read them.
 * NO MODEL WRITES ANY LINE a client reads. The only words that are not numbers come from a person: the daily's Next
 * (the buyer's note) and the weekly's This week (typed on the Monday call) and We need from you (the call's asks).
 *
 *   The daily (sendBrief, worker.js), posted the morning after the day it covers:
 *     *Dartee Golf · Daily update*
 *     *Yesterday, Thursday Oct 15*
 *     • Sales: *$1,458* (goal $1,800, under goal)      one verdict: on goal / under goal / best day this month
 *     • Ad spend: *$519*
 *     • MER: *2.81x*
 *     • aMER (new customers): *1.95x*
 *     *October so far* (15 of 31 days)
 *     • Sales: *$17.8K* of $27K goal  • Ad spend  • MER
 *     *Next:* ...                                         only when a person wrote one
 *     _More numbers in the thread._
 *   The thread reply (dailyThread) is numbers only: orders, new vs returning, each ad channel that spent (Meta, Google)
 *   with the sales Triple Whale tracked to it, contribution margin when the cost data is trusted, and one line saying
 *   what those words mean. The old AI narrative (What we saw / What it means / What we're doing) is gone from the client.
 *   One day per post; a missed day gets its own post, or nothing.
 *
 *   The weekly and the monthly (sendReport), after the Monday call (new order 2026-11-26, the client reports rebuild):
 *     *Sample Golf Co · Weekly report, Oct 12 to 18*
 *     *How we read it*   the read a PERSON approved in Locus (reportread.js); without one (a draft preview) the
 *                        rule sentence (weekSentence) stands in. sendReport refuses a report with no approved read.
 *     *The numbers* (compared with the week before)
 *     • Sales (up 7%)  • Ad spend (down 22%)  • MER (whole store) (was 1.46x)  • Amazon  • Contribution margin + net
 *       (only when the report's frozen in_posts switch says so)
 *     *By platform* (Triple Whale attributed)   • Meta: $X spent, 2.40x ROAS   (low signal: "too few orders to read")
 *     *This week*        = the Monday call's lines + the calendar's confirmed dates in the next 7 days
 *     *We need from you* = the call's asks + the calendar's asks + open Requests, each with when it was asked and when it is needed
 *     <link|Open the full report>
 *
 * Rules: one comparison per number (vs the prior period; the goal lives on the page), no "Hey Team" opener, no em dashes,
 * no channel named in the top post, nothing invented. */

import { STATUS_COLOR } from './house.js';

const MONTHS =['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const noDash = s => String(s ?? '').replace(/\s*[—–]\s*/g, ', ').replace(/\s+/g, ' ').trim();
const at = ymd => new Date(`${ymd}T12:00:00Z`);

/** "Thursday Oct 15" */
export const dayLabel = ymd => `${DAYS[at(ymd).getUTCDay()]} ${MONTHS[at(ymd).getUTCMonth()].slice(0, 3)} ${+ymd.slice(8, 10)}`;
/** "Oct 12" */
export const monDay = ymd => `${MONTHS[at(ymd).getUTCMonth()].slice(0, 3)} ${+ymd.slice(8, 10)}`;
/** Whole units, "$5,890"; null = " - ". */
export const money = (n, cur = 'USD') => n == null || !isFinite(n) ? ' - ' : new Intl.NumberFormat('en-US', { style: 'currency', currency: cur || 'USD', maximumFractionDigits: 0 }).format(n);
/** Thousands shortened for the month line: "$19.6K"; under $10,000 stays whole. */
export const shortMoney = (n, cur = 'USD') => {
  if (n == null || !isFinite(n)) return ' - ';
  if (Math.abs(n) < 10000) return money(n, cur);
  const sym = money(0, cur).replace(/[\d.,\s]/g, '') || '$';
  return `${n < 0 ? '-' : ''}${sym}${(Math.abs(n) / 1000).toFixed(1).replace(/\.0$/, '')}K`;
};
const x = n => n == null || !isFinite(n) ? null : `${n.toFixed(2)}x`;
const whole = n => n == null || !isFinite(n) ? null : Math.round(n).toLocaleString('en-US');

/** ▲15% / ▼15% / flat (under 2% either way) / '' when there is nothing to compare against. */
export function pctChange(now, before) {
  if (now == null || before == null || !(before > 0)) return '';
  const p = Math.round((now / before - 1) * 100);
  if (Math.abs(p) < 2) return 'flat';
  return `${p > 0 ? '▲' : '▼'}${Math.abs(p)}%`;
}

/** One word on the day. Best day beats the goal read; no goal and not the best = no word.
 *  CLIENT WORDING (2026-11-26, Cole): a client reads "goal", never "plan". The number is the month's sales goal the team
 *  typed on the Plan page (accounts.goals_json[month]), split evenly over the days of the month (briefData). It is a
 *  target, not a forecast: no model or day of week curve shapes it. A month with no goal typed inherits the last
 *  month's (or the default) in briefData; the client daily drops it (dailyPost goal_set false). Code keys stay plan. */
export function dailyVerdict({ sales, plan, others = [] }) {
  if (sales == null) return null;
  const rest = others.filter(v => v != null);
  if (rest.length >= 2 && sales > 0 && sales >= Math.max(...rest)) return 'best day this month';
  if (plan == null || !(plan > 0)) return null;
  return sales >= plan ? 'on goal' : 'under goal';
}

/** The client daily. `day` = {sales, spend, mer, amer, plan}; `month` = {ym, sales, plan, spend, day_of_month,
 *  days_in_month}; `others` = the month's other finished days' sales (for "best day"); `next` = the human line. */
/* NO GOAL TYPED, NO GOAL SHOWN (2026-11-26, Cole's team): a month with no goal typed for it must never reuse an earlier
   month's goal in front of a client. `goal_set: false` (briefData goals_planned false) drops the day's goal, the on or
   under goal word and the month's "of $X goal", and says "No goal set for <Month>" instead. Best day this month stays.
   Left out or true = every line exactly as before. */
export const noGoalLine = ym => `No goal set for ${MONTHS[+String(ym).slice(5, 7) - 1]}`;
export function dailyPost({ brand, date, currency = 'USD', day = {}, month = {}, others = [], next = null, amazon = null, goal_set = true }) {
  const L = [`*${noDash(brand)} · Daily update*`];
  if (goal_set === false) { day = { ...day, plan: null }; month = { ...month, plan: null }; }
  const verdict = dailyVerdict({ sales: day.sales, plan: day.plan, others });
  const plan = day.plan > 0 ? `goal ${money(day.plan, currency)}` : '';
  const note = [plan, verdict].filter(Boolean).join(', ');
  L.push(`*Yesterday, ${dayLabel(date)}*`, `• Sales: *${money(day.sales, currency)}*${note ? ` (${note})` : ''}`, `• Ad spend: *${money(day.spend, currency)}*`);
  if (x(day.mer)) L.push(`• MER: *${x(day.mer)}*`);
  if (x(day.amer)) L.push(`• aMER (new customers): *${x(day.amer)}*`);
  /* Amazon (2026-11-16, Floyd at Bonk): its sales are inside the sales line above; this says how much of it was Amazon. */
  if (amazon?.day) L.push(`• Amazon: *${money(amazon.day.sales, currency)}* (${amazon.day.orders} order${amazon.day.orders === 1 ? '' : 's'})`);
  if (month.sales != null) {
    const mName = month.ym ? MONTHS[+String(month.ym).slice(5, 7) - 1] : MONTHS[at(date).getUTCMonth()];
    const dom = month.day_of_month || +date.slice(8, 10);
    L.push('', `*${mName} so far* (${dom}${month.days_in_month ? ` of ${month.days_in_month}` : ''} days)`,
      `• Sales: *${shortMoney(month.sales, currency)}*${month.plan > 0 ? ` of ${shortMoney(month.plan, currency)} goal` : ''}`);
    if (month.spend != null) L.push(`• Ad spend: *${shortMoney(month.spend, currency)}*`);
    if (month.spend > 0) L.push(`• MER: *${x(month.sales / month.spend)}*`);
    if (amazon?.month?.orders > 0) L.push(`• Amazon: *${shortMoney(amazon.month.sales, currency)}* (${amazon.month.orders} orders)`);
  }
  if (goal_set === false) L.push(`• ${noGoalLine(month.ym || date.slice(0, 7))}`);
  const n = noDash(next);
  if (n) L.push('', `*Next:* ${n.replace(/^next:\s*/i, '').slice(0, 240)}`);
  L.push('', '_More numbers in the thread._');
  return L.join('\n');
}

export const CM_WORDS = 'Contribution margin = sales minus product cost, shipping, fees and ad spend.';
export const NET_WORDS = 'Net profit = contribution margin minus the fixed costs you entered, each spread evenly over the days it covers.';
export const NET_WORDS_AD = 'Net profit = contribution margin minus the fixed costs you entered, each spread evenly over the days it covers, and minus the extra ad costs: costs you marked as ad spend that no ad platform reports.';
/** The bullet lines under Contribution margin, so the sum is on the page: fixed costs, the extra ad costs when there
 *  are any (this contribution margin does not hold them), then net profit. cm minus the lines above net = net. */
const netLines = (x, currency, was = '') => [`• Fixed costs: *${money(x.fixed ?? 0, currency)}*`,
  ...(x.ad_expense > 0 ? [`• Extra ad costs: *${money(x.ad_expense, currency)}*`] : []), `• Net profit: *${money(x.net, currency)}*${was}`];

/** The thread reply under the daily: more numbers for the same day, nothing written by a model.
 *  `day` = {orders, new_orders, new_rev, ret_rev, cm, attr (true when Triple Whale attribution is synced for the day),
 *  channels: [{name, spend, roas, purchases}]}; `cm_ok` = the brand's cost data is trusted (judgeCogs).
 *  The channel rule: every ad channel that spent that day, biggest first, with the sales Triple Whale tracked to it;
 *  under two tracked orders the rate is withheld ("too few orders to rate yet"); no attribution synced = spend only. */
export function dailyThread({ date, currency = 'USD', day = {}, cm_ok = false }) {
  const L = [`*More on ${dayLabel(date)}*`];
  if (day.orders != null) L.push(`• Orders: *${whole(day.orders)}*${day.new_orders != null ? ` (${whole(day.new_orders)} from new customers)` : ''}${day.orders > 0 && day.sales != null ? `, average order ${money(day.sales / day.orders, currency)}` : ''}`);
  if (day.new_rev != null && day.ret_rev != null) L.push(`• Sales from new customers: *${money(day.new_rev, currency)}*, returning *${money(day.ret_rev, currency)}*`);
  const chans = (day.channels || []).filter(c => c && c.spend > 0).sort((a, b) => b.spend - a.spend);
  for (const c of chans) {
    let tail = '';
    if (day.attr === false) tail = '';
    else if (c.purchases != null && c.purchases < 2) tail = ', too few tracked orders to rate yet';
    else if (c.roas != null && isFinite(c.roas)) tail = `, *${money(c.roas * c.spend, currency)}* in sales tracked to it (${x(c.roas)})`;
    L.push(`• ${c.name}: *${money(c.spend, currency)}* spent${tail}`);
  }
  if (cm_ok && day.cm != null) L.push(`• Contribution margin: *${money(day.cm, currency)}*`);
  if (cm_ok && day.cm != null && day.net != null) L.push(...netLines(day, currency));
  if (L.length === 1) return '';
  const notes = [];
  if (chans.length && day.attr !== false) notes.push('Sales tracked to a channel are Triple Whale’s count, so the channels can add up to more than the day.');
  if (cm_ok && day.cm != null) notes.push(CM_WORDS);
  if (cm_ok && day.cm != null && day.net != null) notes.push(day.ad_expense > 0 ? NET_WORDS_AD : NET_WORDS);
  if (notes.length) L.push('', `_${notes.join(' ')}_`);
  return L.join('\n');
}

/* ---------------------------------------------------------------------------------------------------------------- *
 * THE CLIENT DAILY IN THE HOUSE STYLE (2026-11-26, Cole approved the v2 look). Sent from the next morning's run on.
 *
 *   header   "<Brand> · Wed, Nov 25"                       the day the post covers
 *   summary  "Ahead of goal: $4,860 in sales against $4,200."  one plain sentence (dailyVerdictLine), then the
 *            person's Next line when it fits in the summary (else it gets its own line under the numbers)
 *   fields   *Yesterday*            *November so far*         the same rows in the same order in both columns:
 *            Sales / Goal / Ad spend / MER / aMER / Amazon    Goal only with a goal, Amazon only for an Amazon brand;
 *                                                             a row shows when either column has it ("-" for the other)
 *   context  "Triple Whale · 7:05am CT · aMER = new customer MER · ad spend by channel in the thread"
 *
 *   The thread (threadCard): header "Ad spend by channel", one field per channel that spent (biggest first) with
 *   Spend, ROAS and CPA (Triple Whale, last platform click; under two tracked orders the rates are withheld and the
 *   order count shows), New ROAS and New CPA (first orders, tw_orders) when that data exists, then Profit (contribution
 *   margin, and net profit when the brand puts it in posts) when the cost data is trusted.
 *
 * Every card returns { text, blocks, plain }: `text` is the Slack notification fallback (header plus summary, house
 * rule 9), `blocks` the message, and `plain` the same words as mrkdwn lines. `plain` is what the team reads on the
 * draft card and edits in the Edit the post box; an EDITED draft is sent as that person's text exactly as typed (a
 * plain text post, house rule 10), an unedited one as these blocks. No line here is written by a model. */

const DOW3 = ymd => DAYS[at(ymd).getUTCDay()].slice(0, 3);
/** "Wed, Nov 25" */
export const headerDay = ymd => `${DOW3(ymd)}, ${monDay(ymd)}`;
const nextDay = ymd => { const d = at(ymd); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const monthName = ym => MONTHS[+String(ym).slice(5, 7) - 1];
const has = v => v != null && isFinite(v);

/** The one sentence under the header. Best day beats the goal read; within 5% of the goal is on goal. */
export function dailyVerdictLine({ sales, plan, others = [], goal_set = true, ym, currency = 'USD' }) {
  const noGoal = goal_set === false ? `No goal set for ${monthName(ym)}` : '';
  if (!has(sales)) return noGoal ? `${noGoal}. No sales numbers for this day yet.` : 'No sales numbers for this day yet.';
  const rest = others.filter(has);
  const best = rest.length >= 2 && sales > 0 && sales >= Math.max(...rest);
  const goal = goal_set !== false && plan > 0 ? plan : null;
  const against = goal ? ` against ${money(goal, currency)}` : '';
  if (best) return `Best day this month: ${money(sales, currency)} in sales${against}.${noGoal ? ` ${noGoal}.` : ''}`;
  if (goal) {
    const word = sales >= goal * 1.05 ? 'Ahead of goal' : sales >= goal * 0.95 ? 'On goal' : 'Under goal';
    return `${word}: ${money(sales, currency)} in sales${against}.`;
  }
  return noGoal ? `${noGoal}: ${money(sales, currency)} in sales.` : `${money(sales, currency)} in sales.`;
}

/** Two columns of labeled rows that line up: a row is kept when either side has a value; the other side shows "-". */
function twoColumns(rows) {
  const keep = rows.filter(([, a, b]) => a != null || b != null);
  const col = i => keep.map(r => `${r[0]}: ${r[i] != null ? `*${r[i]}*` : '-'}`).join('\n');
  return keep.length ? [col(1), col(2)] : null;
}

/** The blocks as mrkdwn lines, in block order, no blank lines: the draft card and the edit box show this. */
export function cardText(m) {
  const all = [...(m?.blocks || []), ...((m?.attachments || []).flatMap(a => a.blocks || []))];
  const L = [];
  for (const b of all) {
    if (b.type === 'header') L.push(`*${b.text.text}*`);
    else if (b.type === 'section') { if (b.text?.text) L.push(b.text.text); for (const f of b.fields || []) L.push(String(f.text).replace(/\n/, ': ')); }
    else if (b.type === 'context') L.push(`_${(b.elements || []).map(e => e.text).join(' ')}_`);
  }
  return L.join('\n');
}

/** An edited daily is the same as a built one when only the context line (its time) differs. */
export const sameDaily = (a, b) => {
  const norm = s => String(s ?? '').replace(/\r/g, '').split('\n').filter(l => !/^_(Triple Whale|Shopify)\b/.test(l.trim())).map(l => l.trim()).join('\n').trim();
  return a != null && b != null && norm(a) === norm(b);
};

/* THE CLIENT DAILY, ROUND 2 (2026-12-09, Cole approved the mock https://claude.ai/artifact/EqxY7jrmPmhGbGfGytrsiW).
 * Posted by the Locus bot (sender.js locks client_daily to Locus); a note Cole adds goes out as HIM, as its own
 * message right under the daily, never inside it.
 *
 *   header   Bonk Golf · Tuesday, Dec 8                              the day the post covers
 *   context  Sales = online store (Amazon listed separately) · goal 2.50x MER, break-even 1.80x
 *   divider
 *   one block per section, each with a colored bar = THAT SECTION'S MER (green at or over goal, yellow between
 *   break-even and goal, red under break-even; no break-even known = green or yellow; no goal = no bar):
 *     *Yesterday*          Tue, Dec 8
 *     Sales $8,219 plan $3,032 | Ad spend $2,564 | MER 3.21x goal 2.50x | Amazon $1,961   (fields, two across)
 *     *Week to date*       Dec 7 – 8                Monday to the day covered
 *     *December so far*    Dec 1 – 8
 *   *Yesterday's changes* (gray)  2 or 3 short lines in client words + "See every change in Locus". Left out when
 *                                 nothing changed (changeLines, from the Change Log, machine noise dropped).
 *
 * The thread (threadCard): header "Ad spend by channel", ONE context line, one colored block per platform with
 * Ad spend / Attributed sales / Attributed orders / Cost per order. No line here is written by a model.
 *
 * Date ranges use an en dash with spaces ("Dec 7 – 8"), written here and never passed through noDash.
 * Returns { text, blocks, attachments?, plain, tone } (tone = yesterday's bar, for an edited daily's textCard). */

/** "Tuesday, Dec 8" */
export const longDay = ymd => `${DAYS[at(ymd).getUTCDay()]}, ${monDay(ymd)}`;
const EN = ' – ';
/** "Tue, Dec 8" for one day, "Dec 7 – 8" in one month, "Nov 30 – Dec 2" across two. */
export function rangeLabel(from, to) {
  if (!from || from === to) return headerDay(to);
  if (from.slice(0, 7) === to.slice(0, 7)) return `${monDay(from)}${EN}${+to.slice(8, 10)}`;
  return `${monDay(from)}${EN}${monDay(to)}`;
}
/** The attribution words on the thread. One constant so it can read "Locus attribution" later. */
export const ATTR_LABEL = 'Triple Whale, last click';
/** The bar per platform on the thread (anything else is gray). */
export const PLATFORM_COLOR = { Meta: '#0866FF', Google: '#34A853', Amazon: '#FF9900', TikTok: '#111111' };
export const GRAY_BAR = '#9a9a9a';
/** The MER bar: good at or over goal, bad under break-even, warn between. No goal = null (no bar). */
export function merTone(mer, goal, be = null) {
  if (!has(mer) || !(goal > 0)) return null;
  if (mer >= goal * 0.995) return 'good';
  return be > 0 && mer < be ? 'bad' : 'warn';
}
/** Kept for older callers: the day's tone against its own plan. */
export function dayTone({ sales, mer, plan, plan_mer } = {}) {
  if (has(mer) && plan_mer > 0) return mer >= plan_mer * 0.995 ? 'good' : 'warn';
  if (has(sales) && plan > 0) return sales >= plan * 0.995 ? 'good' : 'warn';
  return null;
}
/* a missing number reads as a plain dash: Slack shows "* - *" as is (bold needs no space inside the stars) */
const field = (k, v, small = '') => ({ type: 'mrkdwn', text: `${k}\n${String(v).trim() === '-' ? '-' : `*${v}*`}${small ? `   _${small}_` : ''}` });
const merOf = (o = {}) => has(o.mer) ? o.mer : o.spend > 0 && has(o.sales) ? o.sales / o.spend : null;

/* ---- Yesterday's changes, in client words ---- */
const NOISE = /^(image edited in library|ad delivered|account billed|relaunched\b)|pending process|in process|pending review/i;
const noiseRow = r => r.category === 'billing' || r.category === 'review' || r.category === 'currency' || NOISE.test(String(r.summary || '').trim());
const num = s => +String(s).replace(/[$,]/g, '');
const quoted = s => { const m = /"([^"]+)"/.exec(String(s || '')); return m ? m[1] : null; };
/** A budget line's before and after a day ("$200/day → $260/day"); an "Undone:" line swaps them. */
export function budgetMove(summary) {
  const s = String(summary || '');
  const m = /\$([\d,]+(?:\.\d+)?)(?:\/day)?\s*(?:→|->|\bto\b)\s*\$([\d,]+(?:\.\d+)?)/i.exec(s);
  if (!m) return null;
  let from = num(m[1]), to = num(m[2]);
  if (/^undone:/i.test(s.trim())) [from, to] = [to, from];
  return isFinite(from) && isFinite(to) && from !== to ? { from, to } : null;
}
function onOff(r) {
  const c = String(r.category || ''), s = String(r.summary || '');
  if (/_paused$/.test(c)) return 'off';
  if (/_relaunched$/.test(c)) return 'on';
  if (/\b(ACTIVE|on)\s*(?:→|->|\bto\b)\s*(PAUSED|off)\b/.test(s) || /^turn(ed)? off\b/i.test(s)) return 'off';
  if (/\b(PAUSED|off)\s*(?:→|->|\bto\b)\s*(ACTIVE|on)\b/.test(s) || /^turn(ed)? on\b/i.test(s)) return 'on';
  return null;
}
const levelOf = r => {
  const c = String(r.category || ''), t = String(r.object_type || '').toUpperCase();
  if (/^adset_/.test(c) || /ADSET|AD_SET/.test(t)) return 'set';
  if (/^campaign_/.test(c) || /CAMPAIGN/.test(t)) return 'campaign';
  return 'ad';
};
const mins = t => { const v = Date.parse(t); return isFinite(v) ? v / 60e3 : null; };
const family = r => (String(r.category || '') === 'budget' ? 'budget' : onOff(r) ? 'onoff' : String(r.category || ''));
/** Rows from the Change Log for one day -> the rows a client would call a change: no billing, review or delivery
 *  notices, no library edits, and no Meta echo of our own write (Meta's sync brings its own row for a change Locus or
 *  the Strategist made: same object, same kind of change, within an hour). */
export function clientChanges(rows) {
  const list = (rows || []).filter(r => r && !noiseRow(r));
  const ours = list.filter(r => +r.manual === 1 || /^(locus|strategist|klaviyo)_write$/.test(String(r.event_type || '')));
  return list.filter(r => {
    if (ours.includes(r)) return true;
    const t = mins(r.event_time);
    return !ours.some(o => o.object_id && o.object_id === r.object_id && family(o) === family(r) && t != null && mins(o.event_time) != null && Math.abs(mins(o.event_time) - t) <= 60);
  });
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** The day's changes in at most three short lines: budgets (how many raised and cut, the biggest by name and dollars),
 *  ads (new loaded, turned on, turned off), ad sets and campaigns turned on or off. [] when nothing changed. */
export function changeLines(rows, currency = 'USD') {
  const B = { up: 0, down: 0, top: null }, A = { made: 0, on: 0, off: 0 }, S = { on: 0, off: 0, made: 0 };
  for (const r of clientChanges(rows)) {
    const cat = String(r.category || ''), s = String(r.summary || '');
    const bm = cat === 'budget' || /^(undone:\s*)?budget\b/i.test(s) ? budgetMove(s) : null;
    if (bm) {
      if (bm.to > bm.from) B.up++; else B.down++;
      if (!B.top || Math.abs(bm.to - bm.from) > Math.abs(B.top.to - B.top.from)) B.top = { name: quoted(s) || r.object_name || 'A budget', ...bm };
      continue;
    }
    if (cat === 'new_creative') { A.made++; continue; }
    if (cat === 'new_adset' || cat === 'new_campaign') { S.made++; continue; }
    const w = onOff(r);
    if (w) { (levelOf(r) === 'ad' ? A : S)[w]++; }
  }
  const L = [];
  const budgets = B.up || B.down;
  const ads = A.made || A.on || A.off;
  const sets = S.on || S.off || S.made;
  if (budgets) {
    const parts = [B.up ? `${B.up} raised` : '', B.down ? `${B.down} cut` : ''].filter(Boolean).join(', ');
    const t = B.top;
    L.push(`Budgets: ${parts}. ${noDash(t.name).slice(0, 60)} ${money(t.from, currency)} to ${money(t.to, currency)} a day.`);
  }
  if (ads) L.push(`Ads: ${[A.made ? `${A.made} new loaded` : '', A.on ? `${A.on} turned on` : '', A.off ? `${A.off} turned off` : ''].filter(Boolean).join(', ')}.`);
  if (sets) L.push(`Ad sets and campaigns: ${[S.made ? `${S.made} new` : '', S.on ? `${S.on} turned on` : '', S.off ? `${S.off} turned off` : ''].filter(Boolean).join(', ')}.`);
  if (L.length === 1 && budgets) L.push('Ads: no changes.');
  else if (L.length && !budgets) L.push('Budgets: no changes.');
  return L.slice(0, 3);
}
export const UPDATES_URL = act => `https://mobiuslocus.com/profit/?open=adupdates&act=${encodeURIComponent(act)}`;
/** The gray "Yesterday's changes" block, or null with no lines. */
export function changesBlock(lines, url, title = "Yesterday's changes") {
  if (!lines || !lines.length) return null;
  const blocks = [
    { type: 'section', text: { type: 'mrkdwn', text: `*${title}*\n${lines.map(l => `• ${l}`).join('\n')}` } },
  ];
  if (url) blocks.push({ type: 'actions', elements: [{ type: 'button', action_id: 'noop_open', text: { type: 'plain_text', text: 'See every change in Locus' }, url }] });
  return { color: GRAY_BAR, blocks };
}

export function dailyCard({ brand, date, currency = 'USD', day = {}, week = null, month = {}, extra = [], amazon = null, scope = null,
  goal_set = true, goal_mer = null, break_even = null, changes = [], updates_url = null, today = null } = {}) {
  const ym = month.ym || date.slice(0, 7);
  const goalOn = goal_set !== false;
  const goal = goal_mer > 0 ? goal_mer : null, be = goal && break_even > 0 && break_even < goal ? break_even : null;
  const chans = [...(amazon ? [{ label: 'Amazon', day: amazon.day, week: amazon.week, month: amazon.month }] : []), ...(Array.isArray(extra) ? extra : [])].filter(c => c && c.label);
  const name = (!today || today === nextDay(date)) ? 'Yesterday' : DAYS[at(date).getUTCDay()];
  const section = (label, when, o, key, { plan = null, showGoal = false } = {}) => {
    const mer = merOf(o);
    const fields = [
      field('Sales', money(o.sales, currency), goalOn && plan > 0 ? `plan ${money(plan, currency)}` : ''),
      field('Ad spend', money(o.spend, currency)),
      field('MER', x(mer) || ' - ', showGoal && goal ? `goal ${x(goal)}` : ''),
      ...chans.map(c => field(noDash(c.label), money(c[key]?.sales ?? 0, currency))),
    ].slice(0, 10);
    return { tone: merTone(mer, goal, be), blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: `*${label}*` } },
      { type: 'context', elements: [{ type: 'mrkdwn', text: when }] },
      { type: 'section', fields },
    ] };
  };
  const secs = [section(name, headerDay(date), day, 'day', { plan: day.plan, showGoal: true })];
  if (week && (has(week.sales) || has(week.spend))) secs.push(section('Week to date', rangeLabel(week.from || date, date), week, 'week'));
  const mFrom = `${ym}-01`;
  if (has(month.sales) || has(month.spend)) secs.push(section(`${monthName(ym)} so far`, rangeLabel(mFrom, date), month, 'month', { plan: month.plan }));
  const sales = scope === 'web' ? 'online store' : scope === 'total' ? 'every channel, split in the thread' : 'whole store';
  const ctx = [`Sales = ${sales}${chans.length ? ` (${chans.map(c => noDash(c.label)).join(', ')} listed separately)` : ''}`,
    goal ? `goal ${x(goal)} MER${be ? `, break-even ${x(be)}` : ''}` : '',
    !goalOn ? noGoalLine(ym) : ''].filter(Boolean).join(' · ');
  const title = `${noDash(brand)} · ${longDay(date)}`.slice(0, 150);
  const head = [{ type: 'header', text: { type: 'plain_text', text: title } }, { type: 'context', elements: [{ type: 'mrkdwn', text: ctx }] }, { type: 'divider' }];
  const chg = changesBlock(changes, updates_url);
  const tone = secs[0].tone;
  const yMer = merOf(day);
  const text = `${title}. Sales ${money(day.sales, currency)}${x(yMer) ? `, MER ${x(yMer)}` : ''}.`;
  let msg;
  if (goal) msg = { text, blocks: head, attachments: [...secs.map(s => ({ color: STATUS_COLOR[s.tone], blocks: s.blocks })), ...(chg ? [chg] : [])] };
  else {
    /* no goal = no bar: the sections are plain blocks with a divider between them */
    const body = secs.flatMap((s, i) => [...(i ? [{ type: 'divider' }] : []), ...s.blocks]);
    msg = { text, blocks: [...head, ...body], ...(chg ? { attachments: [chg] } : {}) };
  }
  return { ...msg, plain: cardText(msg), tone };
}

/** A daily someone retyped ("Fix the daily"), in the card's shape: its first line (the bold title) as the header, the
 *  rest as one section inside the colored bar. tone null = no bar. */
export function textCard(text, tone = null) {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n');
  const first = (lines[0] || '').trim(), m = /^\*([^*\n]+)\*$/.exec(first);
  const title = m ? m[1].trim() : '';
  const rest = (title ? lines.slice(1) : lines).join('\n').trim();
  const body = rest ? [{ type: 'section', text: { type: 'mrkdwn', text: rest.slice(0, 2990) } }] : [];
  const header = title ? [{ type: 'header', text: { type: 'plain_text', text: title.slice(0, 150) } }] : [];
  const fallback = (title || first || 'Daily update').replace(/[*_]/g, '').slice(0, 300);
  const color = tone && STATUS_COLOR[tone];
  if (color && body.length && header.length) return { text: fallback, blocks: header, attachments: [{ color, blocks: body }] };
  return { text: fallback, blocks: [...header, ...body] };
}

/** Was this daily written in a format from before round 2 (2026-12-09 night)? The two columns and a "Wed, Nov 25"
 *  title, the plain "Daily update" post, or the first approved format with its bold caps labels. */
export const oldDaily = s => {
  const t = String(s ?? '');
  return /^\*[^\n]+ · (Sun|Mon|Tue|Wed|Thu|Fri|Sat), [A-Z][a-z]{2} \d{1,2}\*/.test(t) || /\n\*Yesterday\*\nSales:/.test(t) || /^\*[^\n]+ · Daily update\*/.test(t)
    || /\n\*(YESTERDAY|[A-Z]+DAY|THIS WEEK|[A-Z]+ SO FAR|WHAT WE'RE DOING)\*\n/.test(t);
};

/** The thread under the client daily, "Ad spend by channel". `channels` = [{name, spend, attr: {rev, orders} | null}]
 *  (attr null = Triple Whale attribution not synced for the day: spend only). One block per platform that spent,
 *  biggest first, colored by platform. null when nothing spent. */
export function threadCard({ currency = 'USD', channels = [], sales = null, date = null, today = null, sources = [] }) {
  const chans = (channels || []).filter(c => c && c.spend > 0).sort((a, b) => b.spend - a.spend);
  const sRows = (sales?.rows || []).filter(r => r && r.sales > 0);
  /* 2026-12-15: email, SMS and every other source the brand has connected, under the paid platforms */
  const others = sourcesBlock((sources || []).filter(r => r && !(r.spend > 0)), currency, 'Email, SMS and other sources');
  if (!chans.length && !sRows.length && !others) return null;
  const cents = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  let anyAttr = false;
  const atts = chans.map(c => {
    const fields = [field('Ad spend', money(c.spend, currency))];
    if (c.attr) {
      anyAttr = true;
      const ord = Math.round(c.attr.orders || 0);
      fields.push(field('Attributed sales', money(c.attr.rev || 0, currency)), field('Attributed orders', whole(ord)),
        field('Cost per order', ord > 0 ? cents(c.spend / ord) : 'no orders'));
    }
    return { color: PLATFORM_COLOR[c.name] || GRAY_BAR, blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: `*${noDash(c.name)}*` } },
      { type: 'section', fields },
    ] };
  });
  /* 2026-12-15: the daily's Sales is every channel together; this block is how it splits */
  if (sRows.length) atts.unshift({ color: GRAY_BAR, blocks: [
    { type: 'section', text: { type: 'mrkdwn', text: `*Sales by channel*${sales.total > 0 ? `   ${money(sales.total, currency)} in all` : ''}` } },
    { type: 'section', fields: sRows.slice(0, 10).map(r => field(noDash(r.label), money(r.sales, currency))) },
  ] });
  if (others) atts.push(others);
  const lead = date ? `${(!today || today === nextDay(date)) ? 'Yesterday, ' : ''}${headerDay(date)} · ` : '';
  const title = sRows.length ? 'Sales and ad spend by channel' : 'Ad spend by channel';
  const ctx = `${lead}${chans.length ? `Spend: each platform · Attributed: ${anyAttr ? ATTR_LABEL : 'not synced yet, spend only'}` : 'Sales: Shopify and Amazon'}`;
  const msg = { text: title, blocks: [
    { type: 'header', text: { type: 'plain_text', text: title } },
    { type: 'context', elements: [{ type: 'mrkdwn', text: ctx }] },
  ], attachments: atts };
  return { ...msg, plain: cardText(msg) };
}

/** Plain words for a change: "up 7%", "down 15%", "flat"; '' when there is nothing to compare. */
export function changeWords(now, before) {
  const c = pctChange(now, before);
  return !c ? '' : c === 'flat' ? 'flat' : `${c[0] === '▲' ? 'up' : 'down'} ${c.slice(1)}`;
}

/** The one sentence under the weekly title, from the numbers alone, the same way every week (no model):
 *  sales and ad spend against the period before, and what that did to each ad dollar. */
export function weekSentence(totals = {}, previous = {}, unit = 'week') {
  const t = totals || {}, p = previous || {};
  const s = changeWords(t.sales, p.sales), a = changeWords(t.spend, p.spend);
  if (!s && !a) return null;
  const merUp = t.mer != null && p.mer != null ? (t.mer > p.mer * 1.02 ? 'up' : t.mer < p.mer * 0.98 ? 'down' : 'flat') : null;
  /* "22% less ad spend" / "25% more ad spend" / "the same ad spend" */
  const A = a === 'flat' ? 'the same ad spend' : a.startsWith('down') ? `${a.slice(5)} less ad spend` : a.startsWith('up') ? `${a.slice(3)} more ad spend` : '';
  const on = A ? ` on ${A}` : '';
  if (s === 'flat' && a === 'flat') return `A steady ${unit}: sales and ad spend both about where they were.`;
  if (s.startsWith('up') && a.startsWith('down')) return `Sales ${s}${on}, so each ad dollar brought back more.`;
  if (s.startsWith('up') && a.startsWith('up')) return merUp === 'down' ? `Sales ${s}${on}, but each ad dollar brought back a little less.` : merUp === 'up' ? `Sales ${s}${on}, and it paid: each ad dollar brought back more.` : `Sales ${s}${on}, with each ad dollar bringing back about the same.`;
  if (s.startsWith('up')) return `Sales ${s}${on}.`;
  if (s.startsWith('down') && a.startsWith('down')) return `A quieter ${unit}: sales ${s}${on}${merUp === 'up' ? ', though each ad dollar brought back more' : ''}.`;
  if (s.startsWith('down') && a.startsWith('up')) return `Sales ${s}${on}, so each ad dollar brought back less.`;
  if (s.startsWith('down')) return `A quieter ${unit}: sales ${s}${on}.`;
  if (a.startsWith('down')) return `Sales held${on}, so each ad dollar brought back more.`;
  if (a.startsWith('up')) return `Sales held${on}, so each ad dollar brought back less.`;
  return null;
}

/** An ask line with its context: "Photos for Splatter (asked Oct 13, needed by Oct 22)". Strings pass through. */
function askLine(a) {
  if (typeof a === 'string') return a;
  const bits = [];
  if (a.asked) bits.push(`asked ${monDay(a.asked)}`);
  if (a.due) bits.push(`needed by ${monDay(a.due)}`);
  return `${a.text || ''}${bits.length ? ` (${bits.join(', ')})` : ''}`;
}

/** The weekly or monthly client post: labeled bullets, one comparison each vs the period before. */
/* OUR WORK (2026-11-21, Cole: learn from Well Copy's weekly report, for an ADS agency): every weekly report shows the
   client the work, the way Well Copy shows "16 to 24 emails a month": new ads launched (Meta, by created time) and the
   changes we made that the client can read about (Ads > Updates rows with a client why), with the link to those. */
export function workLines(w) {
  if (!w || !(w.ads > 0 || w.changes > 0)) return [];
  const L = [];
  if (w.ads > 0) L.push(`• New ads launched: *${w.ads}*${w.ads_prev != null ? ` (${w.ads_prev} the week before)` : ''}`);
  if (w.changes > 0) L.push(`• Changes we made to your ads: *${w.changes}*${w.updates_url ? ` (<${w.updates_url}|see each one and why>)` : ''}`);
  return L;
}

/** One line per paid platform that spent, Triple Whale attributed (2026-11-26, client reports rebuild). `platforms` =
 *  [{name, spend, roas, low_signal}]; roas is null when it is not Triple Whale's (spend only). Biggest spend first. */
export function platformLines(platforms, currency = 'USD') {
  return (Array.isArray(platforms) ? platforms : []).filter(c => c && c.spend > 0).sort((a, b) => b.spend - a.spend).map(c => {
    const tail = c.low_signal ? ', too few orders to read' : x(c.roas) ? `, ${x(c.roas)} ROAS` : '';
    return `• ${noDash(c.name)}: ${money(c.spend, currency)} spent${tail}`;
  });
}

/* THE WEEKLY AND MONTHLY POST, NEW ORDER (2026-11-26, Cole: "CEOs want our read"): the title, *How we read it* (the
   person-approved read, line breaks kept), *The numbers* (Sales, Ad spend, MER of the whole store, Amazon, contribution
   margin and net only when the caller passes them), *By platform* (Triple Whale attributed), Our work, This week, We
   need from you, the link. The rule sentence (weekSentence) only stands in when there is no read (a draft preview). */
/* scope (2026-12-01, the online store split): 'web' = the report's store numbers are the Shopify Online Store's only,
   so the lines say so; anything else prints exactly as before. previous null = the report has no compare (its earlier
   period was counted on every channel): no "compared with" header, no change words, no "was" figures. */
export function weeklyPost({ brand, period = 'weekly', start, end = null, currency = 'USD', totals = {}, previous = {}, read = null, sentence, platforms = [], this_week = [], from_you = [], url = null, amazon = null, work = null, scope = null }) {
  const monthly = period === 'monthly';
  const endTxt = end ? (end.slice(5, 7) === start.slice(5, 7) ? String(+end.slice(8, 10)) : monDay(end)) : '';
  const span = monthly ? `${MONTHS[at(start).getUTCMonth()]} report` : `Weekly report, ${monDay(start)}${endTxt ? ` to ${endTxt}` : ''}`;
  const L = [`*${noDash(brand)} · ${span}*`];
  const unit = monthly ? 'month' : 'week';
  const readLines = String(read ?? '').replace(/\r/g, '').split('\n').map(l => l.trim() ? noDash(l) : '');
  while (readLines.length && !readLines[0]) readLines.shift();
  while (readLines.length && !readLines[readLines.length - 1]) readLines.pop();
  if (readLines.length) L.push('', '*Summary*', ...readLines);
  else {
    const line = sentence === undefined ? weekSentence(totals, previous, unit) : sentence;
    if (line) L.push(`_${noDash(line)}_`);
  }
  const t = totals || {}, p = previous || {}, web = scope === 'web';
  const pct = (a, b) => { const w = changeWords(a, b); return w ? ` (${w})` : ''; };
  L.push('', previous === null ? '*The numbers*' : `*The numbers* (compared with the ${unit} before)`,
    `• ${web ? 'Online store sales' : 'Sales'}: *${money(t.sales, currency)}*${pct(t.sales, p.sales)}`,
    `• Ad spend: *${money(t.spend, currency)}*${pct(t.spend, p.spend)}`);
  if (x(t.mer)) L.push(`• MER (${web ? 'online store sales over all ad spend' : 'whole store'}): *${x(t.mer)}*${x(p.mer) ? ` (was ${x(p.mer)})` : ''}`);
  if (amazon?.cur?.orders > 0) L.push(`• Amazon: *${money(amazon.cur.sales, currency)}* (${amazon.cur.orders} orders${previous !== null && amazon.prev?.orders > 0 ? `, was ${money(amazon.prev.sales, currency)}` : ''})`);
  if (t.cm != null) L.push(`• Contribution margin: *${money(t.cm, currency)}*${p.cm != null ? ` (was ${money(p.cm, currency)})` : ''}`, `_${CM_WORDS}_`);
  if (t.cm != null && t.net != null) L.push(...netLines(t, currency, p.net != null ? ` (was ${money(p.net, currency)})` : ''), `_${t.ad_expense > 0 ? NET_WORDS_AD : NET_WORDS}_`);
  const pl = platformLines(platforms, currency);
  if (pl.length) L.push('', '*By platform* (Triple Whale attributed)', ...pl);
  const clip = s => s.length <= 160 ? s : s.slice(0, 157).replace(/\s+\S*$/, '') + '...';
  const clean = list => [...new Set((Array.isArray(list) ? list : []).map(s => clip(noDash(askLine(s)).replace(/^[•\-\s]+/, ''))).filter(Boolean))];
  const wl = workLines(work);
  if (wl.length) L.push('', `*Our work this ${unit}*`, ...wl);
  const tw = clean(this_week), fy = clean(from_you);
  if (tw.length) L.push('', `*This ${unit}*`, ...tw.slice(0, 5).map(s => `• ${s}`));
  if (fy.length) L.push('', '*We need from you*', ...fy.slice(0, 3).map(s => `• ${s}`));
  if (url) L.push('', `<${url}|Open the full report>`);
  return L.join('\n');
}

/** A brand with ONE channel (its internal channel is the client's) gets no internal post anywhere. */
export const oneChannel = a => !!(a && a.slack_channel && a.slack_channel === a.brief_channel);
/** The internal channel a team post may use: null for a one-channel brand or a brand with none. */
export const internalChannel = a => (a && a.slack_channel && !oneChannel(a)) ? a.slack_channel : null;

/* ---- WHERE SALES CAME FROM (2026-12-15, Cole: "it should show Klaviyo, it should show the other stuff connected") ----
 * One row per source Locus holds a number for. Paid platforms: their own spend (Meta = Meta's own dated spend, every
 * connected ad account) with Triple Whale's last click sales; Amazon from its orders; email and SMS from Klaviyo's own
 * count; every other source Triple Whale credits (Shop app, creators, TikTok...). Sources overlap, so the rows do not
 * add up to Sales, and the block says so. Nothing is invented: a source with no number is left out. */
const SOURCE_LABEL = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', pinterest: 'Pinterest', shop_app: 'Shop app',
  influencers: 'Creators', ambassador: 'Creators', attentive: 'Email and SMS (Attentive)', klaviyo: 'Email and SMS (Klaviyo)',
  'snapchat-ads': 'Snapchat', applovin: 'AppLovin', linktree: 'Linktree', 'tiktok-shop': 'TikTok Shop' };
const PAID_IDS = ['meta', 'google', 'tiktok', 'pinterest'];
export const SOURCES_NOTE = 'Each source as it is credited (Triple Whale last click; email by Klaviyo). Sources overlap, so they do not add up to Sales.';

/** rows = [{label, sales, spend?, roas?, orders?}], biggest sales first (paid platforms keep their spend line).
 *  `channels` = the report's channel sections, `attr` = { platform: {revenue, orders} } under last click,
 *  `spend` = { meta, google } the store's own platform spend (wins over a channel's TW spend). */
export function sourceRows({ channels = [], attr = {}, spend = {} } = {}) {
  const ch = id => (Array.isArray(channels) ? channels : []).find(c => c && c.id === id)?.cur || null;
  const rows = [], used = new Set();
  for (const id of PAID_IDS) {
    const c = ch(id), a = attr?.[id];
    const sp = has(spend?.[id]) && spend[id] > 0 ? spend[id] : (c?.spend > 0 ? c.spend : null);
    const rev = a ? (a.revenue || 0) : c && c.source === 'Triple Whale' && !c.awaiting_attr ? c.revenue : null;
    if (!(sp > 0) && !(rev > 0)) continue;
    used.add(id);
    rows.push({ label: SOURCE_LABEL[id], sales: has(rev) ? rev : null, spend: sp, roas: sp > 0 && has(rev) ? rev / sp : null,
      orders: a?.orders != null ? Math.round(a.orders) : null });
  }
  const az = ch('amazon');
  if (az && (az.sales > 0)) rows.push({ label: 'Amazon', sales: az.sales, orders: az.orders ?? null });
  const em = ch('email');
  if (em && em.revenue > 0) { rows.push({ label: 'Email and SMS (Klaviyo)', sales: em.revenue }); used.add('klaviyo'); }
  const byLabel = {};
  for (const [p, a] of Object.entries(attr || {})) {
    if (used.has(p) || PAID_IDS.includes(p) || !SOURCE_LABEL[p] || !(a?.revenue >= 1)) continue;
    const lb = SOURCE_LABEL[p];
    if (byLabel[lb]) { byLabel[lb].sales += a.revenue; byLabel[lb].orders = (byLabel[lb].orders || 0) + Math.round(a.orders || 0); }
    else rows.push(byLabel[lb] = { label: lb, sales: a.revenue, orders: Math.round(a.orders || 0) || null });
  }
  return rows.sort((a, b) => (b.sales || 0) - (a.sales || 0)).slice(0, 10);
}

/** The gray block for a set of source rows, or null. Paid rows read "$60,528 on $25,479 · 2.38x". */
export function sourcesBlock(rows, currency = 'USD', title = 'Where sales came from') {
  const list = (rows || []).filter(r => r && (r.sales > 0 || r.spend > 0));
  if (!list.length) return null;
  const fields = list.map(r => {
    const main = has(r.sales) ? money(r.sales, currency) : '-';
    const small = r.spend > 0 ? `on ${money(r.spend, currency)} spend${x(r.roas) ? ` · ${x(r.roas)}` : ''}` : r.orders > 0 ? `${whole(r.orders)} orders` : '';
    return field(noDash(r.label), main, small);
  });
  return { color: GRAY_BAR, blocks: [
    { type: 'section', text: { type: 'mrkdwn', text: `*${title}*` } },
    { type: 'section', fields: fields.slice(0, 10) },
    { type: 'context', elements: [{ type: 'mrkdwn', text: SOURCES_NOTE }] },
  ] };
}

/** "▰▰▰▰▰▰▰▱▱▱  72% of the month's goal · 13 of 31 days gone": the month's pace as one bar (10 steps, capped). */
export function paceBar(sales, goal, elapsed = null, dim = null) {
  if (!has(sales) || !(goal > 0)) return null;
  const r = sales / goal, n = Math.max(0, Math.min(10, Math.round(r * 10)));
  return `${'▰'.repeat(n)}${'▱'.repeat(10 - n)}  ${Math.round(r * 100)}% of the month's goal${elapsed > 0 && dim > 0 ? ` · ${elapsed} of ${dim} days gone` : ''}`;
}

/* THE WEEKLY AND MONTHLY AS A CARD (2026-12-15, Cole: "that weekly report is so shitty ... our daily report looks
 * clean, people can analyze it"; the mock https://claude.ai/artifact/PQCBtf9UboWiEq1ZU61Rrm, approved the same day).
 * Same house style as dailyCard: header + one context line, then colored blocks.
 *   *This week* (bar = the week's MER vs goal)      Sales (up 40%) | Ad spend | MER goal 2.50x | Orders | New customers | AOV
 *   *December so far* (weekly only, when a goal exists)   Sales of goal | Ad spend | MER, and one pace bar
 *   *Where sales came from* (gray)                   sourceRows
 *   *Best ads this week* (gray)                      up to 3, picture + spend + sales + CPA (Triple Whale)
 *   *What we did* (gray)                             new ads + changes, link to each change
 *   *Coming up* / *We need from you*                 only when a person or the calendar has something
 *   the person-approved read sits under the header, short; the "Open the full report" button closes the card.
 * Returns { text, blocks, attachments, plain, tone }. No line is written by a model. */
export function weeklyCard({ brand, period = 'weekly', start, end = null, currency = 'USD', totals = {}, previous = {}, read = null,
  goal_mer = null, break_even = null, sources = [], pacing = null, ads = [], work = null, this_week = [], from_you = [], url = null, scope = null } = {}) {
  const monthly = period === 'monthly';
  const unit = monthly ? 'month' : 'week';
  const t = totals || {}, p = previous || {}, noCmp = previous == null;
  const goal = goal_mer > 0 ? goal_mer : null, be = goal && break_even > 0 && break_even < goal ? break_even : null;
  const span = monthly ? `${MONTHS[at(start).getUTCMonth()]} ${start.slice(0, 4)}` : `Week of ${end ? rangeLabel(start, end) : monDay(start)}`;
  const title = `${noDash(brand)} · ${span}`.slice(0, 150);
  const chg = (a, b) => noCmp ? '' : changeWords(a, b);
  const was = (v, fmt) => noCmp || !has(v) ? '' : `was ${fmt(v)}`;
  const mer = has(t.mer) ? t.mer : merOf(t);
  const orders = t.orders ?? null, newCust = t.new_orders ?? null;
  const cac = has(t.ncpa) ? t.ncpa : newCust > 0 && t.spend > 0 ? t.spend / newCust : null;
  const aov = has(t.aov) ? t.aov : orders > 0 && has(t.sales) ? t.sales / orders : null;
  const cents = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  const fields = [
    field(scope === 'web' ? 'Online store sales' : 'Sales', money(t.sales, currency), chg(t.sales, p.sales)),
    field('Ad spend', money(t.spend, currency), chg(t.spend, p.spend)),
    field('MER', x(mer) || ' - ', goal ? `goal ${x(goal)}` : was(p.mer, x)),
  ];
  if (has(orders)) fields.push(field('Orders', whole(orders), was(p.orders, whole)));
  if (has(newCust)) fields.push(field('New customers', whole(newCust), has(cac) ? `${cents(cac)} each` : ''));
  if (has(aov)) fields.push(field('AOV', cents(aov), was(p.aov, cents)));
  const tone = merTone(mer, goal, be);
  const att = [{ color: tone ? STATUS_COLOR[tone] : GRAY_BAR, blocks: [
    { type: 'section', text: { type: 'mrkdwn', text: `*This ${unit}*` } },
    { type: 'context', elements: [{ type: 'mrkdwn', text: `${end ? rangeLabel(start, end) : monDay(start)}${noCmp ? '' : ` · compared with the ${unit} before`}` }] },
    { type: 'section', fields: fields.slice(0, 10) },
  ] }];
  if (!monthly && pacing && (has(pacing.mtd_sales) || has(pacing.mtd_spend))) {
    const mMer = pacing.mtd_spend > 0 && has(pacing.mtd_sales) ? pacing.mtd_sales / pacing.mtd_spend : null;
    const bar = paceBar(pacing.mtd_sales, pacing.goal_sales, pacing.days_elapsed, pacing.days_in_month);
    att.push({ color: STATUS_COLOR[merTone(mMer, goal, be)] || GRAY_BAR, blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: `*${monthName(pacing.month || (end || start).slice(0, 7))} so far*` } },
      { type: 'section', fields: [
        field('Sales', money(pacing.mtd_sales, currency), pacing.goal_sales > 0 ? `month goal ${money(pacing.goal_sales, currency)}` : ''),
        field('Ad spend', money(pacing.mtd_spend, currency)),
        field('MER', x(mMer) || ' - '),
      ] },
      ...(bar ? [{ type: 'context', elements: [{ type: 'mrkdwn', text: bar }] }] : []),
    ] });
  }
  const src = sourcesBlock(sources, currency);
  if (src) att.push(src);
  const best = (Array.isArray(ads) ? ads : []).filter(a => a && a.name && a.spend > 0).slice(0, 3);
  if (best.length) att.push({ color: GRAY_BAR, blocks: [
    { type: 'section', text: { type: 'mrkdwn', text: `*Best ads this ${unit}*` } },
    ...best.map(a => ({ type: 'section', text: { type: 'mrkdwn', text: `*${noDash(a.name).slice(0, 80)}*\n${money(a.spend, currency)} spent · ${a.orders > 0 ? `${whole(a.orders)} sales · ${cents(a.spend / a.orders)} each` : 'no sales yet'}` },
      ...(a.thumb && /^https:\/\//.test(a.thumb) ? { accessory: { type: 'image', image_url: a.thumb, alt_text: noDash(a.name).slice(0, 80) } } : {}) })),
    { type: 'context', elements: [{ type: 'mrkdwn', text: `Most sales by ${ATTR_LABEL}` }] },
  ] });
  const wl = workLines(work).map(l => l.replace(/^•\s*/, ''));
  if (wl.length) att.push({ color: GRAY_BAR, blocks: [{ type: 'section', text: { type: 'mrkdwn', text: `*What we did*\n${wl.map(l => `• ${l}`).join('\n')}` } }] });
  const clip = s => s.length <= 160 ? s : s.slice(0, 157).replace(/\s+\S*$/, '') + '...';
  const clean = list => [...new Set((Array.isArray(list) ? list : []).map(s => clip(noDash(askLine(s)).replace(/^[•\-\s]+/, ''))).filter(Boolean))];
  const tw = clean(this_week), fy = clean(from_you);
  if (tw.length) att.push({ color: GRAY_BAR, blocks: [{ type: 'section', text: { type: 'mrkdwn', text: `*Coming up*\n${tw.slice(0, 5).map(s => `• ${s}`).join('\n')}` } }] });
  if (fy.length) att.push({ color: STATUS_COLOR.warn || GRAY_BAR, blocks: [{ type: 'section', text: { type: 'mrkdwn', text: `*We need from you*\n${fy.slice(0, 3).map(s => `• ${s}`).join('\n')}` } }] });
  if (url) att.push({ color: GRAY_BAR, blocks: [{ type: 'actions', elements: [{ type: 'button', action_id: 'noop_open', text: { type: 'plain_text', text: 'Open the full report' }, url }] }] });
  const ctx = [`Sales = ${scope === 'web' ? 'online store' : 'every channel'}`, goal ? `goal ${x(goal)} MER${be ? `, break-even ${x(be)}` : ''}` : ''].filter(Boolean).join(' · ');
  const readLines = String(read ?? '').replace(/\r/g, '').split('\n').map(l => noDash(l)).filter(Boolean);
  const head = [{ type: 'header', text: { type: 'plain_text', text: title } }, { type: 'context', elements: [{ type: 'mrkdwn', text: ctx }] },
    ...(readLines.length ? [{ type: 'section', text: { type: 'mrkdwn', text: readLines.join('\n').slice(0, 2990) } }] : []), { type: 'divider' }];
  const text = `${title}. Sales ${money(t.sales, currency)}${x(mer) ? `, MER ${x(mer)}` : ''}.`;
  const msg = { text, blocks: head, attachments: att };
  return { ...msg, plain: cardText(msg), tone };
}
