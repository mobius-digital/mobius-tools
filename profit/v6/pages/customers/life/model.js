/* Customers > Lifecycle, Retention, Product paths and Groups: the words and rows each page draws, from journey.lifecycle
   on /api/customers (life/core.js, the workers' own lines). No number is worked out here beyond shares and changes; the
   worker counted everything. Pure: runs in node for tests/customers-lifecycle.mjs.

   Plain words for clients and the team alike (Cole: everyone has access to these pages). A missing part says why and
   what happens next, never a made up 0. */

import { numText } from '../../../kit/number.js';
import { GROUPS, WINBACK_DAYS, MONTH_COLS } from './core.js';
import { NEEDS_HISTORY, hasHistory } from '../model.js';

export { GROUPS, WINBACK_DAYS, MONTH_COLS };
const ok = v => v != null && v !== '' && isFinite(+v);
export const money = v => (!ok(v) ? 'No data' : numText(Math.round(+v), 'money').replace(/\.00$/, ''));
export const count = v => (!ok(v) ? 'No data' : Math.round(+v).toLocaleString('en-US'));
export const pct = v => (!ok(v) ? 'No data' : +v > 0 && +v < 0.005 ? 'under 1%' : Math.round(+v * 100) + '%');
export const daysText = v => (!ok(v) ? 'No data' : Math.round(+v) + (Math.round(+v) === 1 ? ' day' : ' days'));
const people = n => count(n) + (+n === 1 ? ' person' : ' people');
const share = (a, b) => (ok(a) && ok(b) && +b > 0 ? +a / +b : null);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = ym => (ym && /^\d{4}-\d{2}/.test(ym) ? MON[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4) : String(ym || ''));
const md = d => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
const monYr = d => MON[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
/** The window line of a page that reads all history: "All orders, Aug 2025 to Dec 2026". */
export const histWinOf = hist => (hist && hist.from && hist.to ? 'All orders, ' + monYr(hist.from) + ' to ' + monYr(hist.to) : 'All order history');
/** "Nov 10 to Dec 9" for a range. */
export const spanText = (a, b) => (!a || !b ? '' : a === b ? md(a) : md(a) + ' to ' + md(b));

/* ---------- is there anything to show ---------- */
const NO_TW_WHAT = 'Once Triple Whale is connected for this brand, order history fills in overnight and these pages answer the next morning.';
/** -> { state: 'ok' | 'no_history' | 'not_connected' | 'failed' | 'missing' | 'empty', title, note, L, hist }
    failed: the worker caught an error building the numbers;
    no_history: a brand with only Shopify (the Value page's own rule); not_connected: no Triple Whale orders yet;
    missing: an answer from before these pages existed (it fills in on the next read). */
export function lifeOf(answer, brand) {
  if (brand && !hasHistory(brand)) return { state: 'no_history', title: NEEDS_HISTORY.title, note: NEEDS_HISTORY.text + ' These pages fill in once it is.' };
  const j = answer && answer.journey;
  if (!j || j.have === false) return { state: 'not_connected', title: 'No order history yet', note: ((j && j.reason) ? j.reason.replace(/\.?$/, '. ') : 'No order history from Triple Whale yet. ') + NO_TW_WHAT };
  const L = j.lifecycle;
  if (L && L.error) return { state: 'failed', title: 'Could not work these out', note: 'Something went wrong working these numbers out from the order history. The rest of Customers still works. The next read of the order history tries again.' };
  if (!L || !L.window) return { state: 'missing', title: 'Not read yet', note: 'These numbers are new and fill in on the next read of the order history. Try again in a few minutes.' };
  if (!L.customers) return { state: 'empty', title: 'No paying orders yet', note: 'Triple Whale has no paying orders with a customer for this brand yet. Orders of $0 and guest checkouts are not counted.', L, hist: L.history || j.history || {} };
  return { state: 'ok', L, hist: (L.history && L.history.from ? L.history : j.history) || {} };
}

/** Whole percents for parts of one total that add up to 100 (largest remainder). -> [n, ...] */
export function shares100(parts) {
  const t = parts.reduce((a, v) => a + (+v || 0), 0);
  if (!t) return parts.map(() => 0);
  const raw = parts.map(v => ((+v || 0) / t) * 100), out = raw.map(Math.floor);
  let left = 100 - out.reduce((a, v) => a + v, 0);
  raw.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
  return out;
}

/* ---------- Lifecycle: orders by order number ---------- */
export const STAGE = [
  { id: 'first', label: 'First order', short: '1st', def: 'Someone’s first paying order.' },
  { id: 'second', label: 'Second order', short: '2nd', def: 'Someone’s second paying order.' },
  { id: 'third', label: 'Third or more', short: '3rd+', def: 'A third, fourth or later paying order.' },
];
/** One row per stage: orders now and before, the click split, sales and the share of the range's orders. */
export function stageRows(L) {
  const now = L.window.stages, was = L.before.stages;
  const total = STAGE.reduce((t, s) => t + (now[s.id].orders || 0), 0);
  return STAGE.map(s => {
    const x = now[s.id], b = was[s.id];
    return { key: s.id, id: s.id, name: s.label, label: s.label, short: s.short, def: s.def, orders: x.orders, before: b.orders, revenue: x.revenue, beforeRevenue: b.revenue,
      ads: x.ads, email: x.email, none: x.none, click: x.ads + x.email, clickShare: share(x.ads + x.email, x.orders), share: share(x.orders, total) };
  });
}
export const stageTotal = rows => rows.reduce((t, r) => t + (r.orders || 0), 0);
/** "Of 897 orders, 674 were a first order and 223 came from people who bought before. 57% of those repeat orders had an
    ad or email click first." */
export function stageSentence(rows) {
  const total = stageTotal(rows);
  if (!total) return 'No paying orders in these dates.';
  const first = rows[0], rep = rows.slice(1).reduce((t, r) => t + r.orders, 0), repClick = rows.slice(1).reduce((t, r) => t + r.click, 0);
  const lead = `Of ${count(total)} orders, ${count(first.orders)} ${first.orders === 1 ? 'was a first order' : 'were first orders'}`;
  if (!rep) return lead + '. None came from someone who bought before.';
  return `${lead} and ${count(rep)} came from people who bought before. ${pct(repClick / rep)} of those repeat orders had an ad or email click first.`;
}

/** The click split of one part (first-time, returning, winbacks) as stack bar parts. */
export const CLICK_PARTS = [
  { id: 'ads', label: 'Ad click' },
  { id: 'email', label: 'Email or SMS click' },
  { id: 'none', label: 'No click' },
];

/** The four in-page views. */
export const VIEWS = [
  { id: 'first', label: 'First-time customers' },
  { id: 'returning', label: 'Returning customers' },
  { id: 'gaps', label: 'Time between orders' },
  { id: 'winbacks', label: 'Winbacks' },
];
export const viewOf = id => (VIEWS.some(v => v.id === id) ? id : 'first');

/** First-time customers: the figures, each with its before. */
export function firstView(L) {
  const a = L.window.first_time, b = L.before.first_time;
  const sentence = !a.customers ? 'No one placed a first order in these dates.'
    : (([ad, em, no]) => `${people(a.customers)} bought for the first time, ${money(a.revenue)} in sales. ${ad}% came from an ad click, ${em}% from email or SMS and ${no}% with no click.`)(shares100([a.ads, a.email, a.none]));
  return { sentence, split: a,
    figs: [
      { id: 'customers', label: 'First-time customers', now: a.customers, before: b.customers, fmt: 'count' },
      { id: 'revenue', label: 'Sales from first orders', now: a.revenue, before: b.revenue, fmt: 'money' },
      { id: 'aov', label: 'First order AOV', now: share(a.revenue, a.customers), before: share(b.revenue, b.customers), fmt: 'money' },
      { id: 'click', label: 'With an ad or email click', now: share(a.ads + a.email, a.customers), before: share(b.ads + b.email, b.customers), fmt: 'pct', neutral: true },
    ] };
}
/** Returning customers: orders from people who bought before. */
export function returningView(L) {
  const a = L.window.returning, b = L.before.returning;
  const sentence = !a.orders ? 'No one who bought before ordered again in these dates.'
    : `${people(a.customers)} who bought before placed ${count(a.orders)} ${a.orders === 1 ? 'order' : 'orders'}, ${money(a.revenue)} in sales. ${pct(share(a.ads + a.email, a.orders))} of those orders had an ad or email click first.`;
  return { sentence, split: a,
    figs: [
      { id: 'customers', label: 'Returning customers', now: a.customers, before: b.customers, fmt: 'count' },
      { id: 'revenue', label: 'Sales from repeat orders', now: a.revenue, before: b.revenue, fmt: 'money' },
      { id: 'aov', label: 'Repeat order AOV', now: share(a.revenue, a.orders), before: share(b.revenue, b.orders), fmt: 'money' },
      { id: 'click', label: 'With an ad or email click', now: share(a.ads + a.email, a.orders), before: share(b.ads + b.email, b.orders), fmt: 'pct', neutral: true },
    ] };
}
const bucketLabel = b => (b.to == null ? 'Over a year' : b.from + ' to ' + b.to + ' days');
/** Time between orders: the middle number of days (half came sooner) and the buckets, a click against no click. */
export function gapView(L) {
  const g = L.window.gaps, gb = L.before.gaps;
  const n = g.buckets.reduce((t, b) => t + b.orders, 0);
  let sentence = !n ? 'No repeat orders in these dates.' : `Half of repeat orders came ${daysText(g.median_days)} or less after the order before.`;
  if (n && ok(g.median_click) && ok(g.median_none)) {
    const d = Math.round(g.median_none - g.median_click);
    sentence += d > 0 ? ` With an ad or email click it was ${daysText(g.median_click)}, ${daysText(d)} sooner than with no click (${daysText(g.median_none)}).`
      : d < 0 ? ` With an ad or email click it was ${daysText(g.median_click)}, against ${daysText(g.median_none)} with no click.` : ' The same with a click or without.';
  }
  return { sentence, orders: n,
    figs: [
      { id: 'all', label: 'Days between orders, all', now: g.median_days, before: gb.median_days, fmt: 'days', neutral: true },
      { id: 'click', label: 'With an ad or email click', now: g.median_click, before: gb.median_click, fmt: 'days', neutral: true },
      { id: 'none', label: 'With no click', now: g.median_none, before: gb.median_none, fmt: 'days', neutral: true },
    ],
    buckets: g.buckets.map(b => ({ label: bucketLabel(b), orders: b.orders, click: b.click, none: b.none, share: share(b.orders, n) })) };
}
/** Winbacks: repeat orders 90 or more days after the order before. */
export function winbackView(L) {
  const a = L.window.winbacks, b = L.before.winbacks;
  const sentence = !a.orders ? `No one came back after more than ${WINBACK_DAYS} days without an order in these dates.`
    : `${people(a.customers)} came back after more than ${WINBACK_DAYS} days without an order, ${money(a.revenue)} in sales. ${pct(share(a.ads + a.email, a.orders))} had an ad or email click first.`;
  return { sentence, split: a, products: a.products || [],
    figs: [
      { id: 'customers', label: 'Won back', now: a.customers, before: b.customers, fmt: 'count' },
      { id: 'revenue', label: 'Sales from winbacks', now: a.revenue, before: b.revenue, fmt: 'money' },
      { id: 'click', label: 'With an ad or email click', now: share(a.ads + a.email, a.orders), before: share(b.ads + b.email, b.orders), fmt: 'pct', neutral: true },
    ] };
}
/** A figure's value as words, by its kind. */
export const fmtOf = kind => (kind === 'money' ? money : kind === 'pct' ? pct : kind === 'days' ? daysText : count);

/* ---------- Retention ---------- */
export const MIN_TREND = 20;
/** The 3 month tile: the newest first-time buyers who are all 3 months in, with a change against the buyers of the 90
    days before them. Only when both groups have 20 or more buyers; else the all-history share with no change. */
export function threeMonth(R) {
  const T = R.trend || {}, m = (R.marks || []).find(x => x.days === 90) || {};
  if (T.now && T.before && T.now.customers >= MIN_TREND && T.before.customers >= MIN_TREND && ok(T.now.rate) && ok(T.before.rate))
    return { trend: true, value: T.now.rate, before: T.before.rate, now: T.now, was: T.before, sub: 'First bought ' + spanText(T.now.from, T.now.to) };
  const thin = !(m.customers >= MIN_TREND);
  return { trend: false, value: thin ? null : m.rate, thin, sub: thin ? 'Too few buyers are 3 months in' : count(m.back) + ' of ' + count(m.customers) + ' first-time buyers' };
}
export const MARK_WORDS = { 30: '1 month', 90: '3 months', 180: '6 months', 365: '12 months' };
/** The come-back curve's points: one per week, the share back by then (a running product of weekly chances, so it
    never falls); customers = first-time buyers followed that far. */
export const curvePoints = R => (R.curve || []).filter(p => p.customers > 0 && p.rate != null).map(p => ({ week: p.week, rate: p.rate, customers: p.customers }));
/** "Of first-time buyers, 10% order again within a month, 21% within 3 months and 27% within 6 months." */
export function retentionSentence(R) {
  const ms = (R.marks || []).filter(m => m.customers >= 20 && ok(m.rate));
  if (!ms.length) return 'Too few first-time buyers are old enough to say yet.';
  const parts = ms.slice(0, 3).map((m, i) => pct(m.rate) + ' within ' + (m.days === 30 ? 'a month' : MARK_WORDS[m.days]));
  return 'Of first-time buyers, ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]) + ' order again.';
}
/** The shaded month table: one row per first order month, the share back within 1, 2, 3, 6 and 12 months. */
export function monthRows(R) {
  return (R.months || []).map(m => ({ month: m.month, label: monthName(m.month), size: m.customers, cells: m.cells }));
}
export const MONTH_LABELS = MONTH_COLS.map(m => (m === 1 ? '1 month' : m + ' months'));
/** The month table's sentence: the month whose buyers came back best at 3 months (20+ buyers, full 3 months). */
export function monthSentence(R) {
  const rows = (R.months || []).filter(m => m.customers >= 20 && ok(m.cells[2]));
  if (rows.length < 2) return 'The stronger the color, the better. A dash means the month is too new to judge.';
  const best = rows.slice().sort((a, b) => b.cells[2] - a.cells[2])[0];
  return `The stronger the color, the better. Customers who first bought in ${monthName(best.month)} came back best: ${pct(best.cells[2])} within 3 months. A dash means the month is too new to judge.`;
}

/* ---------- Product paths ---------- */
export const MIN_PATH = 5;
/** What the picked path shows: the first products, then what those who came back bought next, then what was new in the
    third order for the picked first then second. Picks fall back to the most bought. */
export function pathColumns(P, pick1, pick2) {
  const name = id => (P.names && P.names[id]) || `Retired product (${id})`;
  const gone = id => !!(P.retired && P.retired[id]);
  const firsts = (P.steps && P.steps[0]) || [];
  const a = firsts.find(x => x.id === pick1) ? pick1 : firsts[0] ? firsts[0].id : null;
  const step1 = (P.rows || []).filter(r => r.step === 1 && r.from === a && r.people >= MIN_PATH);
  const starting = step1.length ? step1[0].starting : (P.rows || []).find(r => r.step === 1 && r.from === a)?.starting || 0;
  const b = step1.find(r => r.to === pick2) ? pick2 : step1[0] ? step1[0].to : null;
  const ch = (P.chains || []).find(c => c.from === a);
  const nx = ch ? ch.next.find(x => x.id === b) : null;
  return {
    first: { pick: a, rows: firsts.map(x => ({ id: x.id, name: name(x.id), retired: gone(x.id), people: x.people, share: share(x.people, P.first_buyers) })) },
    second: { pick: b, starting, rows: step1.map(r => ({ id: r.to, name: name(r.to), retired: gone(r.to), people: r.people, share: r.share })) },
    third: { known: !!nx, base: nx ? nx.third : 0, rows: nx ? nx.then.filter(x => x.people >= 2).map(x => ({ id: x.id, name: name(x.id), retired: gone(x.id), people: x.people, share: share(x.people, nx.third) })) : [] },
    name,
  };
}
/** "Of the 610 first-time Tour Wedge 56 buyers who came back, 34% next bought Range Glove." */
export function pathSentence(cols) {
  const a = cols.first.rows.find(r => r.id === cols.first.pick);
  if (!a) return 'No first order has products to follow yet.';
  const b = cols.second.rows.find(r => r.id === cols.second.pick);
  if (!b) return cols.second.starting ? `${count(cols.second.starting)} first-time ${a.name} buyers came back. No next product stands out yet.` : `No first-time ${a.name} buyer has come back yet.`;
  let s = `Of the ${count(cols.second.starting)} first-time ${a.name} buyers who came back, ${pct(b.share)} next bought ${b.name}.`;
  const c = cols.third.rows[0];
  if (c && cols.third.base >= MIN_PATH) s += ` Of those who then made a third order, ${pct(c.share)} added ${c.name}.`;
  return s;
}
/** The flow chart (kit/sankey.js), three columns like Hiro's Product Paths: the 5 most bought first products, what
    the people who came back bought in their second order (the 7 biggest by name, the rest as Other products), and what
    was new in their third order (the 6 biggest by name, the rest as Other products). Every band carries `key`, the first
    product it started from, so it keeps that product's color across. Ids are column-prefixed ('1:', '2:', '3:')
    because one product can sit in two columns. 1st to 2nd bands need MIN_PATH people; 2nd to 3rd bands need 2 (third
    orders are rarer; the same line as the Third order column), and only follow a 1st to 2nd band the chart shows.
    -> { cols: [first, second, third], links, keys } */
export const OTHER_NEXT = '__other';
export function pathFlows(P, { top = 5, next = 7, third = 6 } = {}) {
  const name = id => (P.names && P.names[id]) || `Retired product (${id})`;
  const gone = id => !!(P.retired && P.retired[id]);
  const not = id => (gone(id) ? 'Not sold now, ' : '');
  const firsts = ((P.steps && P.steps[0]) || []).slice(0, top);
  const ids = new Set(firsts.map(x => x.id));
  const rows = (P.rows || []).filter(r => r.step === 1 && ids.has(r.from));
  const starting = id => (rows.find(r => r.from === id) || {}).starting || 0;
  const kept = rows.filter(r => r.people >= MIN_PATH);
  const biggest = (inflow, n) => Object.entries(inflow).sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n).map(([id]) => id);
  const add = (list, from, to, key, v) => { const l = list.find(x => x.from === from && x.to === to && x.key === key); if (l) l.value += v; else list.push({ from, to, key, value: v }); };

  const in2 = {};
  kept.forEach(r => { in2[r.to] = (in2[r.to] || 0) + r.people; });
  const named2 = new Set(biggest(in2, next));
  const at2 = id => '2:' + (named2.has(id) ? id : OTHER_NEXT);
  const links = [];
  for (const r of kept) add(links, '1:' + r.from, at2(r.to), r.from, r.people);

  /* 2nd to 3rd from the chains (a, then b, then what was new in the third order), only for a then b pairs drawn above */
  const pair = new Set(kept.map(r => r.from + '>' + r.to));
  const third3 = [];
  for (const ch of P.chains || []) {
    if (!ids.has(ch.from)) continue;
    for (const nx of ch.next || []) {
      if (!pair.has(ch.from + '>' + nx.id)) continue;
      for (const t of nx.then || []) if (t.people >= 2) third3.push({ a: ch.from, b: nx.id, x: t.id, people: t.people });
    }
  }
  const in3 = {};
  third3.forEach(r => { in3[r.x] = (in3[r.x] || 0) + r.people; });
  const named3 = new Set(biggest(in3, third));
  for (const r of third3) add(links, at2(r.b), '3:' + (named3.has(r.x) ? r.x : OTHER_NEXT), r.a, r.people);

  const sumTo = id => links.filter(l => l.to === id).reduce((t, l) => t + l.value, 0);
  const c1 = firsts.filter(x => links.some(l => l.from === '1:' + x.id)).map(x => ({ id: '1:' + x.id, pid: x.id, key: x.id, label: name(x.id), retired: gone(x.id),
    value: starting(x.id), first: x.people, sub: not(x.id) + count(starting(x.id)) + ' of ' + count(x.people) + ' came back' }));
  /* a node's count adds the bands into it: one person who started with two products counts in both, so it says next
     buys, not people */
  const side = (col, named, word) => [...[...named].filter(id => links.some(l => l.to === col + ':' + id)).sort((a, b) => sumTo(col + ':' + b) - sumTo(col + ':' + a))
    .map(id => ({ id: col + ':' + id, pid: id, label: name(id), retired: gone(id), value: 0, sub: not(id) + count(sumTo(col + ':' + id)) + ' ' + word })),
    ...(sumTo(col + ':' + OTHER_NEXT) ? [{ id: col + ':' + OTHER_NEXT, pid: OTHER_NEXT, label: 'Other products', quiet: true, value: 0, sub: count(sumTo(col + ':' + OTHER_NEXT)) + ' ' + word }] : [])];
  return { cols: [c1, side('2', named2, 'next buys'), side('3', named3, 'third buys')], links, keys: c1.map(n => n.key) };
}
/** The path table: started with, next bought, people, share of who started there (5 or more people). */
export function pathRows(P, step = 1) {
  const name = id => (P.names && P.names[id]) || `Retired product (${id})`;
  return (P.rows || []).filter(r => r.step === step && r.people >= MIN_PATH).slice(0, 25)
    .map(r => ({ key: r.step + ':' + r.from + '>' + r.to, name: name(r.from), from: name(r.from), to: name(r.to), people: r.people, starting: r.starting, share: r.share,
      fromRetired: !!(P.retired && P.retired[r.from]), toRetired: !!(P.retired && P.retired[r.to]) }));
}

/* ---------- Groups ---------- */
const GROUP = Object.fromEntries(GROUPS.map(g => [g.id, g]));
export const groupName = id => (id === 'none' ? 'Had not bought yet' : (GROUP[id] && GROUP[id].name) || id);
/** One row per group: people now and before, share of everyone, spend per customer, sales in the range. */
export function groupRows(G) {
  const total = G.groups.reduce((t, g) => t + g.now.people, 0);
  return G.groups.map(g => ({ key: g.id, id: g.id, name: groupName(g.id), rule: GROUP[g.id] ? GROUP[g.id].rule : '', people: g.now.people, before: g.before.people,
    share: share(g.now.people, total), perCustomer: share(g.now.spend, g.now.people), sales: g.now.sales, beforeSales: g.before.sales }));
}
/** The two lines that matter most: the best customers and the biggest group losing people (Big spenders slipping first). */
export function groupSentence(rows) {
  const at = id => rows.find(r => r.id === id);
  const best = at('best'), big = at('big_risk');
  const parts = [];
  if (best) {
    const c = best.before ? best.people / best.before - 1 : null;
    parts.push(`${count(best.people)} best customers` + (c == null || Math.abs(c) < 0.005 ? '' : `, ${c > 0 ? 'up' : 'down'} ${Math.abs(Math.round(c * 100))}% on the period before`) + '.');
  }
  if (big && big.people) parts.push(`${count(big.people)} big spenders have not ordered in 3 months or more: they spent ${money(big.perCustomer)} each.`);
  return parts.join(' ') || 'No customers yet.';
}
/** Where a group's people came from (the period before) and where the period before's people went. */
export function movesFor(G, id) {
  const moves = G.moves || [];
  const into = moves.filter(m => m.to === id && m.from !== id).map(m => ({ id: m.from, name: groupName(m.from), people: m.people }));
  const outOf = moves.filter(m => m.from === id && m.to !== id).map(m => ({ id: m.to, name: groupName(m.to), people: m.people }));
  const stayed = (moves.find(m => m.from === id && m.to === id) || {}).people || 0;
  return { into, outOf, stayed };
}

/* ---------- the How it's calculated folds ---------- */
export function howCommon(L, hist) {
  return [
    'Orders come from Triple Whale’s order history' + (hist && hist.from && hist.to ? ', ' + monYr(hist.from) + ' to ' + monYr(hist.to) : '') + '.',
    'Paying orders only: orders of $0 or less (replacements, creator samples, free gifts) are left out before anything is counted' + (L && L.zero_orders ? ` (${count(L.zero_orders)} in all).` : '.'),
    'Guest checkouts with no customer are left out: they cannot be followed from one order to the next.',
  ];
}
export const HOW_CLICK = 'A click is Triple Whale’s last click before the order. Ad click: Meta, Google, TikTok or another ad platform. Email or SMS click: Klaviyo, Attentive and the like. No click: direct, organic search and social, the Shop app.';
export const HOW_CARTS = 'Products come from Triple Whale carts, and a cart keeps what was added on earlier visits, so an order counts only the products new in it. Buying the very same product again cannot be read from carts. Gifts and add-ons under $5 are left out.';
export const HOW_EARLY = 'Customers first seen in the first 60 days of the history may have bought before it starts, so they are left out of Retention and Product paths (they are counted on Lifecycle and Groups).';
export const HOW_SAMEDAY = 'Orders by one customer on the same day count as one order (a split checkout), on every page.';
