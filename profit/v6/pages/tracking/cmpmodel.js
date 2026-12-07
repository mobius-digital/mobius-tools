/* Tracking > Side by side (own tracking PR 5): the pure parts (no DOM, no network), so tests/tracking.mjs can run them.
   Answers come from profit attrcompare.js: GET /api/attr/compare (one brand) and /api/attr/compare-all (one row per brand).
   Rule 4: every orders or sales column names its model and its source (the column's logo is its source). */

import { VIAS, VIA_WORD } from './model.js';
import { APP_NAME } from '../../config.js';

export const CMP_WINS = [{ id: '30', label: '30 days' }, { id: '7', label: '7 days' }, { id: 'life', label: 'Every click we hold' }];
export const MODEL_WORD = { lastPlatformClick: 'last platform click', fullFirstClick: 'first click', fullLastClick: 'last click', linear: 'linear (paid)', linearAll: 'linear (all)' };
const WIN_WORD = { 30: 'clicks up to 30 days old', 7: 'clicks up to 7 days old', life: 'every click we hold' };
/** The click age note under the table, for the window on screen. null for "every click we hold": no 30-day cut then. */
export function ageNote(win = '30') {
  if (win === 'life') return null;
  return `Triple Whale counts clicks of any age; ${APP_NAME} counts ${win === '7' ? '7' : '30'} days.`;
}
export const AGE_NOTE = ageNote('30');
/** The platform as the page names it (Meta, Google), never the stored key. */
export const platformName = (p, sources = {}) => (sources[p] && sources[p].name) || (p ? String(p).charAt(0).toUpperCase() + String(p).slice(1) : '');
export const WHY_NOTE = `Two known reasons ${APP_NAME} reads lower: older clicks, which Triple Whale keeps, and a shopper who clicks on one browser and buys on another.`;

/** The orders and sales columns, each naming its model and its source. app: the app's name. */
export function cmpColumns(model = 'lastPlatformClick', win = '30', app = APP_NAME) {
  const m = MODEL_WORD[model] || model;
  const w = WIN_WORD[win] || WIN_WORD[30];
  return [
    { key: 'tw_orders', source: 'triple_whale', format: 'count', short: 'Orders', label: `Orders, Triple Whale ${m}, clicks of any age` },
    { key: 'lc_orders', source: 'app', format: 'count', short: 'Orders', label: `Orders, ${app} ${m}, ${w}` },
    { key: 'ratio_orders', source: 'app', format: 'ratio', short: 'Our share', label: `${app} as a share of Triple Whale, orders, ${m}` },
    { key: 'tw_revenue', source: 'triple_whale', format: 'money', short: 'Sales', label: `Sales, Triple Whale ${m}, clicks of any age` },
    { key: 'lc_revenue', source: 'app', format: 'money', short: 'Sales', label: `Sales, ${app} ${m}, ${w}` },
  ];
}
/** The per ad columns: spend is Meta's, the two orders columns name their model and source. */
export function adColumns(model = 'lastPlatformClick', win = '30', app = APP_NAME) {
  const c = cmpColumns(model, win, app);
  return [{ key: 'spend', source: 'meta', format: 'money', short: 'Spend', label: 'Spend, Meta' }, c[0], c[1]];
}
/** The Side by side tab's one question and its answer (audit 12-06: the tab never said what it was for). */
export function compareAsk(rows = []) {
  const read = rows.filter(r => r.hasLc && r.ratio != null);
  const low = read.filter(r => r.ratio < 0.5).map(r => `${r.name} ${pctText(r.ratio)}`);
  const ready = rows.filter(r => r.pass).length;
  const a = !read.length ? `No brand has ${APP_NAME} orders to compare yet.`
    : `${ready ? `${ready} of ${rows.length} brands pass every check.` : 'No brand passes every check yet.'}${low.length ? ` Far under Triple Whale: ${low.join(', ')}. That is usually our pixel not on yet, so most orders have no visit to tie to, plus older clicks Triple Whale keeps.` : ''}`;
  return { q: `Can ${APP_NAME} count ad sales as well as Triple Whale?`, a };
}

/** A share as a whole percent, or '' when unknown (never a made up zero). */
export const pctText = v => (v == null || !isFinite(v) ? '' : Math.round(v * 100) + '%');
/** The per ad mark: within 15% or 2 orders, further apart, or nothing to judge. */
export function adMark(a) {
  if (!a || a.within == null) return { tone: 'quiet', word: a && a.lc_orders == null ? `No ${APP_NAME} data` : '' };
  return a.within ? { tone: 'good', word: 'Within 15% or 2 orders' } : { tone: 'warn', word: 'Further apart' };
}

export const GATE_ORDER = ['joined_90', 'account_within_10', 'top_ads_within_15', 'no_zero_event_day', 'google_within_20'];
/** Each check before switching, in plain words: what it asks and why it matters. */
export const GATE_WHY = { joined_90: 'We need to see the visit before 9 of 10 web orders, or ads go uncredited.',
  account_within_10: 'Our order count for the whole account should land close to Triple Whale.',
  top_ads_within_15: 'The ads that spend most should get about the same credit on both sides.',
  no_zero_event_day: 'A day with orders and no visits means the pixel dropped out that day.',
  google_within_20: 'Google needs our tracking tags on its links before we can count its orders.' };
export const GATE_WORD = { joined_90: 'Orders tied to a visit, 90% or more', account_within_10: 'Account orders within 10% of Triple Whale',
  top_ads_within_15: 'Top 20 ads each within 15% or 2 orders', no_zero_event_day: 'No day with orders and no visits', google_within_20: 'Google within 20% of Triple Whale' };
const n = v => (v == null ? '?' : String(Math.round(Number(v) * 10) / 10));

const EMPTY = { joined_90: 'No web orders in these 14 days, so nothing to judge.', account_within_10: 'No Triple Whale orders in these 14 days, so nothing to judge.',
  top_ads_within_15: 'No Meta ad spent in these 14 days, so nothing to judge.', no_zero_event_day: 'No pixel days with orders in these 14 days, so nothing to judge.',
  google_within_20: 'No Triple Whale Google orders in these 14 days, so nothing to judge.' };
const GOOGLE_NOTE = `${APP_NAME} also counts Google clicks it cannot tie to an ad, which Triple Whale leaves out, so this leans toward ${APP_NAME}.`;
function gateText(k, c) {
  if (c.state === 'na' && c.why === 'empty') return EMPTY[k];
  if (c.state === 'na') return k === 'google_within_20' ? 'Starts once our tags are on the Google links and the nightly tag check sees them.' : 'Only for a brand with our pixel on.';
  if (k === 'google_within_20') return c.value == null ? 'No Google orders on one side yet.' : `${pctText(c.value)} of ${n(c.orders)} Google orders. ${GOOGLE_NOTE}`;
  if (k === 'joined_90') return c.value == null ? 'No web orders to judge yet.' : `${pctText(c.value)} of ${n(c.orders)} web orders tied to a visit.`;
  if (k === 'account_within_10') {
    if (c.value == null) return 'No orders on one side yet.';
    return `${APP_NAME} ${n(c.lc_orders)} against Triple Whale ${n(c.orders)} orders: ${pctText(c.value)}.${c.life_ratio != null ? ` With every click we hold: ${pctText(c.life_ratio)}.` : ''}`;
  }
  if (k === 'top_ads_within_15') return !c.ads ? 'No Meta ad spent in the window.' : `${n(c.within)} of ${n(c.ads)} ads within, on ${n(c.orders)} Triple Whale orders.`;
  if (k === 'no_zero_event_day') {
    if (c.value == null) return 'No pixel days to judge yet.';
    return c.value ? `${c.value} day${c.value === 1 ? '' : 's'} with orders and no visits: ${(c.days || []).join(', ')}.` : `None, over ${n(c.orders)} web orders.`;
  }
  return c.value == null ? 'No Google orders on one side yet.' : `${pctText(c.value)} of ${n(c.orders)} Google orders.`;
}
/** One gate as the page prints it: a pill (Pass, Not yet, Does not apply yet) and the number behind it with the order count. */
export function gateView(k, c = {}, daysRun = 0) {
  const state = c.state || 'not_yet';
  const pill = state === 'pass' ? { tone: 'good', word: 'Pass' } : state === 'na' ? { tone: 'quiet', word: 'Does not apply yet' } : { tone: state === 'fail' ? 'warn' : 'quiet', word: 'Not yet' };
  let text = gateText(k, c);
  if (state !== 'pass' && state !== 'na' && daysRun < 28) text += ` ${daysRun} of 28 days run.`;
  return { key: k, label: GATE_WORD[k], why: GATE_WHY[k], ...pill, state, text };
}
/** The gate strip: every gate in order and the counts for the headline. */
export function gateRows(gates = {}) {
  const checks = (gates && gates.checks) || {};
  const daysRun = Number(gates && gates.days_run) || 0;
  const rows = GATE_ORDER.map(k => gateView(k, checks[k] || { state: 'not_yet' }, daysRun));
  return { rows, passed: rows.filter(r => r.state === 'pass').length, apply: rows.filter(r => r.state !== 'na').length, pass: !!gates && gates.pass === true, daysRun };
}
/** The coverage strip: "<app> saw the visit for 93% of 412 web orders", split by how. null when nothing is stored yet. */
export function coverageStrip(cov) {
  if (!cov || cov.web_orders == null) return null;
  const via = cov.by_via || {};
  return { line: `${APP_NAME} saw the visit for ${pctText(cov.pct) || '0%'} of ${cov.web_orders} web orders.`,
    parts: VIAS.filter(v => v !== 'none' && via[v]).map(v => `${VIA_WORD[v]}: ${via[v]}`), zero: cov.zero_event_days || [] };
}
/** The all brands view: one row per brand, in the server's order (brands that pass first). */
export function compareBrands(answer) {
  return ((answer && answer.brands) || []).map(b => {
    const g = gateRows(b.gates || {});
    return { act: b.act_id, name: b.name || b.act_id, tw: b.tw_orders ?? null, lc: b.lc_orders ?? null, ratio: b.ratio_orders ?? null,
      coverage: b.coverage_pct ?? null, passed: g.passed, apply: g.apply, pass: g.pass, daysRun: g.daysRun, hasLc: !!b.lc_from };
  });
}
