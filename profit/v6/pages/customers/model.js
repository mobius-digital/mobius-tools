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

/* ---------- v7 Customers: the plain sentences (2026-12-02). Words only; the numbers come from metrics.js. ---------- */
export const nth = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th');
const pctText = v => Math.round(v * 100) + '%';
/* a range in a sentence: 'within 30 days of', '30 to 59 days after', '180 or more days after' */
export const rangePhrase = (r, what) => (r.from === 0 && r.to != null ? `within ${r.to + 1} days of ${what}` : r.to == null ? `${r.from} or more days after ${what}` : `${r.from} to ${r.to} days after ${what}`);

/** "About 3 in 10 customers buy again." (a share under 1 in 10 reads as a percent) */
export function repeatLead(rate) {
  if (rate == null || !isFinite(rate)) return '';
  const tens = Math.round(rate * 10);
  return rate >= 0.1 && tens >= 1 ? `About ${tens} in 10 customers buy again.` : `${pctText(rate)} of customers buy again.`;
}

/** The sentence over the timing chart: when the 2nd order most often lands (the tallest bar). */
export function timingSentence(tm) {
  const s2 = tm && tm.series ? tm.series.find(s => s.order === 2) : null;
  if (!s2) return '';
  return `Most often, people buy again ${rangePhrase(tm.ranges[s2.top], 'their first order')}.`;
}

/** The line under it: how the 3rd and 4th orders differ from the 2nd. */
export function timingFollow(tm) {
  if (!tm || !tm.series) return '';
  const s2 = tm.series.find(s => s.order === 2), s3 = tm.series.find(s => s.order === 3);
  if (!s2 || !s3 || s3.total < 30) return '';
  if (s3.top === s2.top) return `The ${nth(3)} order keeps the same rhythm: most often ${rangePhrase(tm.ranges[s3.top], 'the ' + nth(2))}.`;
  return `Then they come back ${s3.top < s2.top ? 'sooner' : 'later'}: the ${nth(3)} order most often lands ${rangePhrase(tm.ranges[s3.top], 'the ' + nth(2))}.`;
}

/** "First-time Tour Wedge 56 buyers most often buy Range Glove next (136 of 420 who came back), about 28 days later." */
export function journeySentence(row, by = 'product') {
  if (!row) return '';
  const who = by === 'category' ? `People whose first order was ${row.name}` : `First-time ${row.name} buyers`;
  const x = (row.next || [])[0];
  if (!x) return row.cameBack ? `${numText(row.cameBack, 'count')} ${row.name} buyers came back; no next ${by === 'category' ? 'category' : 'product'} stands out yet.` : '';
  const what = x.same ? (by === 'category' ? `more ${x.name}` : `${x.name} again`) : x.name;
  const of = row.cameBack != null ? ` (${numText(x.customers, 'count')} of ${numText(row.cameBack, 'count')} who came back)` : ` (${numText(x.customers, 'count')} customers)`;
  const when = x.medianDays != null ? `, about ${Math.round(x.medianDays)} days later` : '';
  return `${who} most often buy ${what} next${of}${when}.`;
}

/** The whole page in one paragraph: who comes back, when, what they buy next. */
export function storySentence(rate, tm, pj) {
  const parts = [repeatLead(rate)];
  const s2 = tm && tm.series ? tm.series.find(s => s.order === 2) : null;
  const row = pj && pj.rows ? pj.rows.find(r => r.next && r.next.some(x => !x.same)) : null;
  const x = row ? row.next.find(n => !n.same) : null;
  if (s2) parts.push(`Most often they come back ${rangePhrase(tm.ranges[s2.top], 'their first order')}` + (x ? `, and first-time ${row.name} buyers most often add ${x.name}.` : '.'));
  else if (x) parts.push(`First-time ${row.name} buyers most often add ${x.name} next.`);
  return parts.filter(Boolean).join(' ');
}

const KIND = { cross: 'Cross-sell', again: 'Buy again', timing: 'Timing', lift: 'Win back' };
/** One suggestion as { kind, title, why }. Always worded as a suggestion; nothing here is sent or scheduled. */
export function ideaText(i) {
  const half = i.median != null ? `, half of them within ${Math.round(i.median)} days` : '';
  if (i.kind === 'cross') return { kind: KIND.cross, title: `Email first-time ${i.subject} buyers a ${i.offer} offer around day ${i.day}.`,
    why: `${numText(i.customers, 'count')} of the ${numText(i.of, 'count')} who came back bought ${i.offer} in their ${nth(2)} order (${pctText(i.share)})${half}.` };
  if (i.kind === 'again') return { kind: KIND.again, title: `Remind first-time ${i.subject} buyers to stock up again around day ${i.day}.`,
    why: `${numText(i.customers, 'count')} of the ${numText(i.of, 'count')} who came back bought ${i.subject} again (${pctText(i.share)})${half}.` };
  if (i.kind === 'timing') return { kind: KIND.timing, title: `Send the first come-back email around day ${i.day}, before most ${nth(2)} orders land.`,
    why: `The ${nth(2)} order most often lands ${rangePhrase(i.rangeObj, 'the first')} (${numText(i.customers, 'count')} of ${numText(i.of, 'count')} people).` };
  if (i.kind === 'lift') return { kind: KIND.lift, title: `Give first-time ${i.subject} buyers a reason to come back` + (i.offer ? `, such as a ${i.offer} offer.` : '.'),
    why: `Only ${pctText(i.share)} of ${numText(i.customers, 'count')} first-time ${i.subject} buyers came back, against ${pctText(i.storeRate)} across the store.` };
  return { kind: '', title: '', why: '' };
}
