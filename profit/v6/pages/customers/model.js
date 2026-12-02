/* Customers: table and view shaping. No number is worked out here (metrics.js does that); this file only picks
   words, labels and the order things are shown in. Pure: runs in node for tests/customers.mjs. */

import { numText } from '../../kit/number.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = ym => (ym && /^\d{4}-\d{2}/.test(ym) ? MON[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4) : String(ym || ''));
const longDate = d => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) + ', ' + d.slice(0, 4) : '');

/** The brand has an order history source (Triple Whale). A brand with only Shopify waits for the full order history. */
export const NEEDS_HISTORY = { title: 'Needs order history', text: 'Shopify full order history is being connected.' };
export const hasHistory = brand => !brand || !Array.isArray(brand.connections) || brand.connections.includes('triple_whale');

/** The sentence under the LTV chart, built from the numbers. */
export function ltvSentence(curve, ltv90) {
  if (!curve || !curve.points || !curve.points.length) return '';
  const p90 = curve.points.find(p => p.days === 90);
  const worth = p90 && p90.ltv != null ? `A new customer spends ${numText(p90.ltv, 'money')} in their first 90 days` : '';
  const cost = curve.cost != null ? ` and costs ${numText(curve.cost, 'money')} to win` : '';
  let pay = '';
  if (curve.margin == null) pay = '. Set product costs in Brand settings to see payback.';
  else if (curve.payback === 'first_order') pay = '. After product cost, the first order already pays it back.';
  else if (curve.payback === 'about') pay = `. After product cost, it pays back in about ${curve.paybackDays} days.`;
  else if (curve.payback === 'never') pay = '. After product cost, it is not paid back within a year.';
  else pay = '.';
  return (worth + cost + pay).replace(/^\. /, '');
}

/** The footer "How this is counted". */
export function countedLines(answer) {
  const j = answer && answer.journey;
  if (!j || j.have === false) return [];
  const h = j.history || {};
  const lines = [
    h.from && h.to ? `Order history from ${longDate(h.from)} to ${longDate(h.to)}, from Triple Whale.` : null,
    j.customers != null ? `${numText(j.customers, 'count')} customers counted; ${numText(j.certain_customers, 'count')} first seen after ${longDate(h.reliable_from)} are in the LTV curve (the first 60 days of history could be anyone's second order).` : null,
    j.guest_orders ? `${numText(j.guest_orders, 'count')} guest orders with no customer are left out.` : null,
    '$0 orders are counted.',
    h.days != null && h.days < 395 ? 'Under 13 months of history: the 365-day numbers are early.' : null,
  ];
  return lines.filter(Boolean);
}

/** The double counted sentence. */
export function doubleSentence(o) {
  if (!o || o.doublePct == null) return '';
  const p = Math.round(o.doublePct * 100);
  return p > 0 ? `The channels claim ${p}% more orders than happened.` : 'No order was claimed by two channels.';
}

/** Words for the range the paths cover, and the cut when the range was longer than the paths read allows. */
export function rangeNote(range, dates) {
  if (range && range.cut) return `Last ${range.cut.days} days only (${longDate(range.from)} to ${longDate(range.to)}): paths are read for at most ${range.cut.days} days.`;
  return dates || '';
}

/** Phone width: the flow opens on its Table. */
export const phoneNow = () => typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;
export const chartWidth = (w = 1240) => (phoneNow() ? 380 : w);

/* ---------- v7 Customers: the plain sentences (2026-12-02). Words only; the numbers come from metrics.js. ----------
   Review rules: a sentence never speaks from a thin sample (under 20 people who came back, a pair under 5, under 20
   2nd orders: "Too few repeat buyers to say yet"); a placeholder name ("Retired product (id)", "No category") is never
   the subject or the product named; timing is said as a bucket ("30 to 59 days", "within a month"), never a median
   (Cole: plain counts, no medians). */
export const MIN_BACK = 20, MIN_PAIR = 5, MIN_ORDERS = 20;
export const TOO_FEW = 'Too few repeat buyers to say yet.';
export const nth = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
const pctText = v => Math.round(v * 100) + '%';
/** A name a sentence may use: not a stand-in for a product the store no longer names. */
export const realName = name => !!name && !/^Retired product \(/.test(name) && !/^Product \d+$/.test(name) && name !== 'No category';
/** "a" or "an" before a word. */
export const article = w => (/^[aeiou]/i.test(String(w || '').trim()) ? 'an' : 'a');
/** Days as the bucket a person reads: within a month, 1 to 2 months later, and so on. */
export function monthWords(days) {
  if (days == null || !isFinite(days)) return '';
  return days < 30 ? 'within a month' : days < 60 ? '1 to 2 months later' : days < 90 ? '2 to 3 months later' : days < 180 ? '3 to 6 months later' : 'over 6 months later';
}
/* a range in a sentence: 'within 30 days of', '30 to 59 days after', '180 or more days after' */
export const rangePhrase = (r, what) => (r.from === 0 && r.to != null ? `within ${r.to + 1} days of ${what}` : r.to == null ? `${r.from} or more days after ${what}` : `${r.from} to ${r.to} days after ${what}`);

/** "About 3 in 10 customers buy again." (under 1 in 10 reads as a percent, nearly everyone as "Almost all") */
export function repeatLead(rate) {
  if (rate == null || !isFinite(rate)) return '';
  const tens = Math.round(rate * 10);
  if (tens >= 10) return 'Almost all customers buy again.';
  return rate >= 0.1 && tens >= 1 ? `About ${tens} in 10 customers buy again.` : `${pctText(rate)} of customers buy again.`;
}

const second = tm => (tm && tm.series ? tm.series.find(s => s.order === 2) : null);
/** The count and the share in one phrase: "312 people, 41% of 2nd-order buyers". The bars stay plain counts (Cole);
 *  the share rides in the words and the hover so a 4th order with far fewer people still compares by shape. */
export const peopleShare = (count, total, order = 2) => `${numText(count, 'count')} ${count === 1 ? 'person' : 'people'}` + (total ? `, ${pctText(count / total)} of ${nth(order)}-order buyers` : '');

/** The sentence over the timing chart: the bucket the most 2nd orders land in, with its count and share. */
export function timingSentence(tm) {
  const s2 = second(tm);
  if (!s2) return '';
  if (s2.total < MIN_ORDERS) return TOO_FEW;
  const r = tm.ranges[s2.top], n = s2.counts[s2.top], share = s2.total ? n / s2.total : 0;
  const who = peopleShare(n, s2.total, 2);
  return share >= 0.5 ? `Most repeat buyers come back ${rangePhrase(r, 'their first order')}: ${who}.` : `Most often, people come back ${rangePhrase(r, 'their first order')}: ${who}.`;
}

/** The line under it: how the 3rd order differs from the 2nd. */
export function timingFollow(tm) {
  if (!tm || !tm.series) return '';
  const s2 = second(tm), s3 = tm.series.find(s => s.order === 3);
  if (!s2 || !s3 || s2.total < MIN_ORDERS || s3.total < 30) return '';
  if (s3.top === s2.top) return `The ${nth(3)} order keeps the same rhythm: most often ${rangePhrase(tm.ranges[s3.top], 'the ' + nth(2))}.`;
  return `Then they come back ${s3.top < s2.top ? 'sooner' : 'later'}: the ${nth(3)} order most often lands ${rangePhrase(tm.ranges[s3.top], 'the ' + nth(2))}.`;
}

/** Not sold now (the worker's retired mark, or a name that says so). Such a product can be a first product, never the
 *  next product a sentence names or what a suggestion offers. */
export const noLongerSold = x => !!x && (x.retired === true || /retired|discontinued|archived/i.test(String(x.name || '')));
/** The first next product a sentence may name: a real name the store still sells, 5 or more customers. */
export const namedNext = row => ((row && row.next) || []).find(x => realName(x.name) && !noLongerSold(x) && x.customers >= MIN_PAIR) || null;

/** "First-time Tour Wedge 56 buyers most often buy Range Glove next (136 of 420 who came back), usually within a month." */
export function journeySentence(row, by = 'product') {
  if (!row) return '';
  if (row.cameBack != null && row.cameBack < MIN_BACK) return TOO_FEW;
  const who = realName(row.name) ? (by === 'category' ? `People whose first order was ${row.name}` : `First-time ${row.name} buyers`)
    : (by === 'category' ? 'People whose first order had no category' : 'First-time buyers of a product the store no longer lists');
  const x = namedNext(row);
  if (!x) return row.cameBack != null ? `No next ${by === 'category' ? 'category' : 'product'} stands out yet among the ${numText(row.cameBack, 'count')} who came back.` : TOO_FEW;
  const what = x.same ? (by === 'category' ? `more ${x.name}` : `${x.name} again`) : x.name;
  const of = row.cameBack != null ? ` (${numText(x.customers, 'count')} of ${numText(row.cameBack, 'count')} who came back)` : ` (${numText(x.customers, 'count')} customers)`;
  const when = x.medianDays != null ? ', usually ' + monthWords(x.medianDays) : '';
  return `${who} most often buy ${what} next${of}${when}.`;
}

/** The whole page in one paragraph: who comes back, when, what they buy next. Thin parts are left out. */
export function storySentence(rate, tm, pj) {
  const parts = [repeatLead(rate)];
  const s2 = second(tm);
  const row = pj && pj.rows ? pj.rows.find(r => realName(r.name) && !noLongerSold(r) && (r.cameBack == null || r.cameBack >= MIN_BACK) && namedNext(r) && !namedNext(r).same) : null;
  const x = row ? namedNext(row) : null;
  const when = s2 && s2.total >= MIN_ORDERS ? rangePhrase(tm.ranges[s2.top], 'their first order') : null;
  if (when) parts.push(`Most often they come back ${when}` + (x ? `, and first-time ${row.name} buyers most often add ${x.name}.` : '.'));
  else if (x) parts.push(`First-time ${row.name} buyers most often add ${x.name} next.`);
  return parts.filter(Boolean).join(' ');
}

const KIND = { cross: 'Cross-sell', again: 'Buy again', timing: 'Timing', lift: 'Win back' };
/** One suggestion as { kind, title, why }. Always worded as a suggestion; nothing here is sent or scheduled. */
export function ideaText(i) {
  const usually = i.median != null ? ', usually ' + monthWords(i.median) : '';
  if (i.kind === 'cross') return { kind: KIND.cross, title: `Email first-time ${i.subject} buyers ${article(i.offer)} ${i.offer} offer around day ${i.day}.`,
    why: `${numText(i.customers, 'count')} of the ${numText(i.of, 'count')} who came back bought ${i.offer} in their ${nth(2)} order (${pctText(i.share)})${usually}.` };
  if (i.kind === 'again') return { kind: KIND.again, title: `Remind first-time ${i.subject} buyers to buy it again around day ${i.day}.`,
    why: `${numText(i.customers, 'count')} of the ${numText(i.of, 'count')} who came back bought ${i.subject} again (${pctText(i.share)})${usually}.` };
  if (i.kind === 'timing') return { kind: KIND.timing, title: `Send the first come-back email around day ${i.day}` + (i.rangeObj && i.rangeObj.from > 0 ? `, before most ${nth(2)} orders land.` : '.'),
    why: `The ${nth(2)} order most often lands ${rangePhrase(i.rangeObj, 'the first')} (${numText(i.customers, 'count')} of ${numText(i.of, 'count')} people).` };
  if (i.kind === 'lift') return { kind: KIND.lift, title: `Give first-time ${i.subject} buyers a reason to come back` + (i.offer ? `, such as ${article(i.offer)} ${i.offer} offer.` : '.'),
    why: `Only ${pctText(i.share)} of first-time ${i.subject} buyers came back within 90 days, against ${pctText(i.storeRate)} across the store.` };
  return { kind: '', title: '', why: '' };
}
