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
