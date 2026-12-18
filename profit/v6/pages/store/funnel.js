/* Store > Funnel (route #/brand/<brand>/store/funnel; the v7 look only, the old look keeps it inside Website).
   Cole 12-04: the funnel gets its own page. 12-06 (DESIGN.md 5i): a page with one card is not a page, so it earns its
   place with depth. One question: where do visitors drop before they buy, and where do we fix it first?
   Why a page and not a Website card: Google Analytics gives every step (visit, add to cart, checkout, order) per device
   and per landing page, orders per traffic source, and orders per day, which is four views of one funnel.

   Shape: the funnel opens the page, wide, with the biggest leak named beside it (the device or page that loses the most
   people against the rest of the site, and roughly what closing it is worth in orders); then the steps by device and
   by landing page (wide tables, 6 columns); then conversion by source and by day, two across.
   With only the Triple Whale pixel (no Analytics) the page shows the funnel and says the breakdowns need Analytics.
   Numbers: reads.js funnelRead -> metrics.websiteFunnelFrom + the Analytics answer's devices, landing and channels. */

import { h } from '../../kit/v7-dom.js';
import { card, withTable, table7, rankBars, lineChart, stateBox, stateChip, rise } from '../../kit/v7.js';
import { pagePath } from '../../metrics.js';
import { pageName } from './model.js';
import { funnelRead } from './reads.js';
import { okN, count, pct, cmpWords } from './v7parts.js';
import { addStore7Css, storeAsk } from './style7.js';

/* Google Analytics counts each step on its own (a checkout can start without an add to cart it saw), so a later step
   can top the one before. Such a pair never gets a rate over 100% or a negative "go no further": the counts show and
   this line is said once on the card. */
export const OVER_NOTE = 'Google Analytics counts each step on its own, so a later step can top the one before.';
/** A later step over the one before it. -> { rate (0..1) | null, over } */
export function stepRate(before, after) {
  if (!okN(before) || !okN(after) || +before <= 0) return { rate: null, over: false };
  const r = +after / +before;
  return r > 1 ? { rate: null, over: true } : { rate: r, over: false };
}
/** "7 of 6": the counts of a step that tops the one before, never a percentage. */
export const overText = (before, after) => count(after) + ' of ' + count(before);

/** The step with the biggest drop from the step before. A pair whose later step tops the earlier one is skipped.
    -> { i, rate } | null */
export function biggestDrop(steps) {
  let at = null;
  steps.forEach((s, i) => {
    if (!i) return;
    const { rate } = stepRate(steps[i - 1].value, s.value);
    if (rate == null) return;
    if (!at || rate < at.rate) at = { i, rate };
  });
  return at;
}
/** Does any step top the one before it? */
export const anyOver = steps => steps.some((s, i) => i > 0 && stepRate(steps[i - 1].value, s.value).over);

/** The answer line: the biggest drop in words, then how many visits end in an order. */
export function funnelSentence(steps) {
  const d = biggestDrop(steps);
  if (!d) return null;
  const from = steps[d.i - 1], to = steps[d.i], last = steps[steps.length - 1];
  const lost = Math.round((1 - d.rate) * 100);
  const end = okN(last.rate) && last !== steps[0] ? ' ' + pct(last.rate) + ' of sessions end in ' + (last.id === 'orders' ? 'an order' : last.label.toLowerCase()) + '.' : '';
  return `The biggest drop is ${from.label.toLowerCase()} to ${to.label.toLowerCase()}: ${lost}% go no further.` + end;
}

const N = v => (okN(v) ? +v : null);
const STEPS = ['sessions', 'carts', 'checkouts', 'orders'];
const REACH = { carts: 'add to cart', checkouts: 'checkout', orders: 'an order' };
const OF = { sessions: 'visits', carts: 'carts', checkouts: 'checkouts' };
const ratioOf = (a, b) => (okN(a) && okN(b) && +b > 0 ? +a / +b : null);

/** The Analytics answer as segments with every step it has. -> { devices, pages, sources } (each [{ id, name, sessions,
    carts, checkouts, orders }]); a step Analytics did not send stays null, never 0. */
export function funnelSegments(ga) {
  if (!ga) return { devices: [], pages: [], sources: [] };
  const seg = (id, name, r) => ({ id, name, sessions: N(r.sessions), carts: N(r.atcSessions), checkouts: N(r.checkoutSessions), orders: N(r.ecommercePurchases ?? r.purchases) });
  const devices = (ga.devices || []).filter(r => r && r.device).map(r => seg(String(r.device), String(r.device).charAt(0).toUpperCase() + String(r.device).slice(1), r));
  const byPath = new Map();
  for (const r of ga.landing || []) {
    if (!r || !r.page || r.page === '(not set)') continue;
    const k = pagePath(r.page), x = seg(k, pageName({ page: k, title: r.pageTitle || r.title || null }), r), o = byPath.get(k);
    if (!o) { byPath.set(k, x); continue; }
    STEPS.forEach(s => { o[s] = o[s] == null && x[s] == null ? null : (o[s] || 0) + (x[s] || 0); });
  }
  const pages = [...byPath.values()].sort((a, b) => (b.sessions || 0) - (a.sessions || 0));
  const sources = (ga.channels || []).filter(r => r && r.group && r.group !== '(not set)').map(r => ({ id: String(r.group), name: String(r.group), sessions: N(r.sessions), carts: null, checkouts: null, orders: N(r.ecommercePurchases ?? r.purchases) }));
  return { devices, pages, sources };
}

/* The biggest leak is only called on enough people (walk step 5, 2026-12-18: Party Patch's "about 2 orders" was read
   off 21 sessions): the segment needs LEAK_MIN_SESSIONS sessions and the gap LEAK_MIN_ORDERS orders. */
export const LEAK_MIN_SESSIONS = 100;
export const LEAK_MIN_ORDERS = 3;
/** The biggest leak: across devices and landing pages (each with at least 2% of sessions and LEAK_MIN_SESSIONS), the step
    where a segment loses the most people against the REST of the site (the site without it), and what closing that gap
    is worth in orders at the site's own rate from that step on. A step pair whose rate tops 1 (the segment's, the rest's
    or the site's onward rate) is skipped. Under LEAK_MIN_ORDERS orders = no leak.
    -> { seg, kind, from, to, rate, rest, lost, orders } | null */
export function biggestLeak(site, segs) {
  if (!site || !okN(site.sessions) || !site.sessions) return null;
  let best = null;
  /* devices cover every visit, so a device is weighed against the other devices; landing pages are only the top ones,
     so a page is weighed against the site without it */
  const sumOf = (list, k) => (list.length && list.every(x => okN(x[k])) ? list.reduce((t, x) => t + x[k], 0) : null);
  for (const [kind, list] of [['device', segs.devices || []], ['page', segs.pages || []]]) for (const s of list) {
    if (!okN(s.sessions) || s.sessions < 0.02 * site.sessions || s.sessions < LEAK_MIN_SESSIONS) continue;
    const base = kind === 'device' ? Object.fromEntries(STEPS.map(k => [k, sumOf(list, k)])) : site;
    for (let i = 1; i < STEPS.length; i++) {
      const a = STEPS[i - 1], b = STEPS[i];
      if (![s[a], s[b], base[a], base[b]].every(okN) || s[a] <= 0) continue;
      const restA = base[a] - s[a], restB = base[b] - s[b];
      if (restA <= 0) continue;
      const rest = restB / restA, rate = s[b] / s[a];
      if (rate > 1 || rest > 1 || restB < 0) continue;
      const lost = s[a] * rest - s[b];
      if (lost <= 0) continue;
      const toOrder = b === 'orders' ? 1 : ratioOf(site.orders, site[b]);
      if (toOrder != null && toOrder > 1) continue;
      const orders = toOrder != null ? lost * toOrder : null;
      if (orders != null && (!best || orders > best.orders)) best = { seg: s, kind, from: a, to: b, rate, rest, lost, orders };
    }
  }
  return best && best.orders >= LEAK_MIN_ORDERS ? best : null;
}

export function leakSentence(L) {
  if (!L) return null;
  const who = L.kind === 'device' ? L.seg.name.toLowerCase() : L.seg.name;
  return `On ${who}, ${pct(L.rate)} of ${OF[L.from]} reach ${REACH[L.to]}, against ${pct(L.rest)} ${L.kind === 'device' ? 'on other devices' : 'on the rest of the site'}. Matching that would be about ${count(Math.round(L.lost))} more ${L.to === 'orders' ? 'orders' : OF[L.to] || REACH[L.to]}.`;
}

/** A segment table: a row per segment, each step as a share of the step before (where people drop), and conversion. */
/** One segment's step rates. A step that tops the one before keeps its counts ("7 of 6") and no rate. Pure. */
export function segRates(s) {
  const one = (a, b) => { const r = stepRate(a, b); return { rate: r.rate, text: r.over ? overText(a, b) : null, over: r.over }; };
  return { cart: one(s.sessions, s.carts), checkout: one(s.carts, s.checkouts), order: one(s.checkouts, s.orders), conv: one(s.sessions, s.orders) };
}
function stepTable(list, { label, leak }) {
  const rows = list.map(s => { const R = segRates(s); return { name: s.name, leak: leak && leak.seg === s ? 1 : 0, sessions: s.sessions, cart: R.cart.rate, checkout: R.checkout.rate, order: R.order.rate, conv: R.conv.rate, orders: s.orders, R }; });
  const p = k => (v, r) => (r.R[k].text || (okN(v) ? pct(v) : 'Not read'));
  const hasLeak = rows.some(r => r.leak);
  const t = table7({ density: 'compact', sortKey: 'sessions', cols: [{ key: 'name', label }, hasLeak ? { key: 'leak', label: 'Fix first', sort: false, keep: true, fmt: v => (v ? stateChip('bad', 'Biggest leak') : null) } : null, { key: 'sessions', label: 'Sessions', num: true, fmt: v => (okN(v) ? count(v) : 'Not read') },
    { key: 'cart', label: 'Add to cart, of visits', num: true, fmt: p('cart') }, { key: 'checkout', label: 'Checkout, of carts', num: true, fmt: p('checkout') }, { key: 'order', label: 'Order, of checkouts', num: true, fmt: p('order') },
    { key: 'conv', label: 'Conversion', num: true, fmt: p('conv'), keep: true }, { key: 'orders', label: 'Orders', num: true, fmt: v => (okN(v) ? count(v) : 'Not read') }].filter(Boolean), rows });
  return rows.some(r => r.R.cart.over || r.R.checkout.over || r.R.order.over || r.R.conv.over) ? [t, h('p', { class: 'st7-note' }, OVER_NOTE)] : [t];
}

/** The funnel itself: each step a centered bar as wide as its share of the first step, so the shape narrows; between
    two steps the share that went no further, the biggest drop in ember with its words (never color alone). */
export function narrowFunnel(steps) {
  const first = okN(steps[0] && steps[0].value) && +steps[0].value > 0 ? +steps[0].value : 1;
  const worst = biggestDrop(steps);
  const ol = h('ol', { class: 'st7-nf', 'aria-label': 'Where visits drop, step by step' });
  steps.forEach((s, i) => {
    if (i) {
      const r = stepRate(steps[i - 1].value, s.value), big = worst && worst.i === i;
      const words = r.over ? 'More than the step before' : r.rate == null ? 'Not read' : Math.round((1 - r.rate) * 100) + '% go no further';
      ol.append(h('li', { class: 'st7-nf-drop' + (big ? ' big' : ''), 'aria-hidden': big ? null : 'true' },
        h('span', null, words), big ? h('b', null, 'Biggest drop') : null));
    }
    const share = okN(s.value) ? Math.min(1, +s.value / first) : null;
    const w = share != null ? Math.max(2, share * 100) : 2;
    ol.append(h('li', { class: 'st7-nf-step' },
      h('div', { class: 'st7-nf-l' }, h('span', null, s.label), h('b', null, count(s.value)), i ? h('small', null, (okN(s.value) && +s.value > first ? count(s.value) + ' of ' + count(first) : pct(share)) + ' of sessions') : h('small', null, 'Where it starts')),
      h('div', { class: 'st7-nf-t' }, h('i', { style: 'width:' + w.toFixed(1) + '%' }))));
  });
  return ol;
}

function funnelCard(ctx, f, steps) {
  const cmp = ctx.compare && ctx.compare !== 'none' && f.hasPrev;
  const src = f.via === 'google_analytics' ? 'Google Analytics visits' : 'Triple Whale pixel';
  const c = card({ title: 'Drop-off by step', win: src, sub: 'How many visits reach each step, from landing to an order.', answer: funnelSentence(steps), cls: 'st7-main st7-w8',
    how: { text: 'Each step counts the sessions that reached it: a visit, an add to cart, a checkout and an order. Of sessions is the step over all sessions; of the step before is the step over the one above it.', limits: 'Google Analytics and the Triple Whale pixel miss visits from people who block them, so orders here can be lower than the store’s.' } });
  const rows = steps.map((s, i) => { const r = i ? stepRate(steps[i - 1].value, s.value) : { rate: null, over: false };
    return { label: s.label, value: s.value, rate: i ? s.rate : null, step: r.rate, stepText: r.over ? overText(steps[i - 1].value, s.value) : null,
      prev: s.prev, prevRate: i ? s.prevRate : null }; });
  c.append(withTable(narrowFunnel(steps), {
    cols: [{ key: 'label', label: 'Step', sort: false }, { key: 'value', label: 'Visits', num: true, fmt: count, keep: true },
      { key: 'rate', label: 'Of sessions', num: true, fmt: v => (okN(v) ? pct(v) : 'Start'), keep: true },
      { key: 'step', label: 'Of the step before', num: true, fmt: (v, r) => (r.stepText || (okN(v) ? pct(v) : '')) },
      cmp ? { key: 'prev', label: 'Visits, period before', num: true, fmt: v => (okN(v) ? count(v) : 'Not read') } : null,
      cmp ? { key: 'prevRate', label: 'Of sessions, period before', num: true, fmt: v => (okN(v) ? pct(v) : '') } : null].filter(Boolean), rows }, { label: 'Where visits drop' }));
  const notes = [];
  if (cmp) { const o = steps.find(s => s.id === 'orders'); if (o && okN(o.rate) && okN(o.prevRate)) notes.push('Conversion ' + pct(o.rate) + ', against ' + pct(o.prevRate) + ' ' + cmpWords(ctx.compare).replace(/^vs /, '') + '.'); }
  notes.push(f.via === 'pixel' ? (f.source && f.source.note ? f.source.note : 'Google Analytics is not connected, so visits come from the Triple Whale pixel') + '.' : 'Each step counts sessions that reached it.');
  if (anyOver(steps)) notes.push(OVER_NOTE);
  c.append(h('p', { class: 'st7-note' }, notes.join(' ')));
  return c;
}

/** Fix this first: the page's one ember moment, its own card beside the funnel (never a box inside it). The biggest leak,
    what closing it is worth, and the table that shows it. */
function fixCard(ctx, f, leak) {
  const c = card({ title: 'Biggest leak', cls: 'st7-fix st7-w4', sub: 'The one device or landing page that loses the most orders against the rest of the site.' });
  if (!leak) { c.append(h('p', { class: 'st7-fix-p' }, f.via === 'google_analytics' ? 'No device or landing page falls clearly behind the rest of the site in these dates.' : 'Connect Google Analytics to see which device and page lose the most people.')); return c; }
  const who = leak.seg.name;
  c.append(h('span', { class: 'st7-fix-k' }, who + ', ' + (leak.from === 'sessions' ? 'visit' : leak.from === 'carts' ? 'cart' : 'checkout') + ' to ' + REACH[leak.to]),
    h('span', { class: 'st7-fix-n' }, 'About ' + count(Math.max(1, Math.round(leak.orders))) + ' orders'),
    h('p', { class: 'st7-fix-p' }, leakSentence(leak)),
    h('p', { class: 'st7-note' }, 'About ' + count(Math.max(1, Math.round(leak.orders))) + ' = the orders ' + (leak.kind === 'device' ? who.toLowerCase() : who) + ' would add at the ' + (leak.kind === 'device' ? 'other devices\'' : 'rest of the site\'s') + ' ' + (leak.to === 'orders' ? 'checkout' : REACH[leak.to]) + ' rate.'),
    h('button', { type: 'button', class: 'st7-link', onclick: () => { const t = document.getElementById('st7-' + leak.kind); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); } }, leak.kind === 'device' ? 'See the steps by device' : 'See the steps by landing page'));
  return c;
}

function sourcesCard(ctx, list) {
  const rows = list.filter(s => okN(s.sessions) && s.sessions > 0).map(s => ({ ...s, conv: ratioOf(s.orders, s.sessions) })).sort((a, b) => (b.conv ?? -1) - (a.conv ?? -1));
  if (!rows.length) return null;
  const tot = rows.reduce((t, s) => t + s.sessions, 0);
  /* a source's conversion is shaded only with enough visits to judge: 1% of all and at least 20 (as Landing pages) */
  const minVisits = Math.max(20, tot * 0.01);
  const big = [...rows].sort((a, b) => b.sessions - a.sessions)[0];
  const ans = big && okN(big.conv) ? `${big.name} brings ${Math.round((big.sessions / tot) * 100)}% of visits and converts at ${pct(big.conv)}; ${rows[0].name} converts best, at ${pct(rows[0].conv)}.` : null;
  const c = card({ title: 'Conversion by source', sub: 'Where visits came from, and how often each ends in an order.', answer: ans });
  c.append(withTable(rankBars({ label: 'Conversion by source', rows: rows.map(s => ({ label: s.name, sub: count(s.sessions) + ' sessions · ' + (okN(s.orders) ? count(s.orders) : '0') + ' orders', value: s.conv, valueText: okN(s.conv) ? pct(s.conv) : 'Not read',
    tip: { t: s.name, v: (okN(s.conv) ? pct(s.conv) : 'Not read') + ' conversion', s: Math.round((s.sessions / tot) * 100) + '% of visits' } })) }),
    { cols: [{ key: 'name', label: 'Source' }, { key: 'sessions', label: 'Sessions', num: true, fmt: count, keep: true, shade: 'high' }, { key: 'orders', label: 'Orders', num: true, fmt: v => (okN(v) ? count(v) : 'Not read'), shade: 'high' }, { key: 'conv', label: 'Conversion', num: true, fmt: v => (okN(v) ? pct(v) : 'Not read'), keep: true, shade: 'high', shadeBy: s => (s.sessions >= minVisits ? s.conv : null) }], rows, sortKey: 'sessions' }));
  c.append(h('p', { class: 'st7-note' }, 'Google Analytics gives sessions and orders by source, not the steps between.'));
  return c;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
function daysCard(ctx, f) {
  const days = (f.days || []).filter(d => okN(d.rate));
  if (days.length < 2) return null;
  const cmp = ctx.compare && ctx.compare !== 'none' && f.prevDays && f.prevDays.length;
  const cur = days.map(d => ({ label: md(d.date), value: d.rate }));
  const prev = cmp ? days.map((_, i) => ({ label: f.prevDays[i] ? md(f.prevDays[i].date) : '', value: f.prevDays[i] && okN(f.prevDays[i].rate) ? f.prevDays[i].rate : null })) : [];
  const hi = days.reduce((a, d) => (d.rate > a.rate ? d : a)), lo = days.reduce((a, d) => (d.rate < a.rate ? d : a));
  const c = card({ cls: 'st7-cday', title: 'Conversion by day', win: 'Orders per session', sub: 'The share of visits that ended in an order, day by day.', answer: `Best ${md(hi.date)} at ${pct(hi.rate)}, lowest ${md(lo.date)} at ${pct(lo.rate)}.` });
  c.append(withTable(lineChart({ tight: true, cur, prev: prev.some(p => okN(p.value)) ? prev : [], fmt: pct, axis: pct, from: cur[0].label, to: cur[cur.length - 1].label, legend: [ctx.win.dates, prev.length ? 'Period before' : ''] }),
    { cols: [{ key: 'label', label: 'Day', sort: false }, { key: 'sessions', label: 'Sessions', num: true, fmt: count }, { key: 'orders', label: 'Orders', num: true, fmt: count }, { key: 'rate', label: 'Conversion', num: true, fmt: pct, keep: true }],
      rows: days.map(d => ({ label: md(d.date), sessions: d.sessions, orders: d.orders, rate: d.rate })) }));
  return c;
}

export function renderFunnel7(el, ctx, f, ga = null) {
  addStore7Css();
  const page = h('div', { class: 'l7 st7' });
  page.append(storeAsk('funnel'));
  if (f.state !== 'ok' || !f.steps.length) {
    page.append(stateBox(f.state === 'error' ? { kind: 'error', title: 'Visits did not load', text: f.stateNote } : { kind: 'empty', title: 'No visits yet', text: f.stateNote || 'Google Analytics is not connected for this brand.' }));
    el.append(page); return;
  }
  const steps = f.steps.filter(s => okN(s.value));
  const site = Object.fromEntries(steps.map(s => [s.id, s.value]));
  const segs = funnelSegments(f.via === 'google_analytics' ? ga : null);
  const leak = biggestLeak(site, segs);
  const grid = h('div', { class: 'st7-grid' });
  grid.append(rise(funnelCard(ctx, f, steps), 0));
  grid.append(fixCard(ctx, f, leak));
  if (segs.devices.length) { const c = card({ title: 'Funnel by device', id: 'st7-device', cls: 'st7-w12', sub: 'The same steps for phones, computers and tablets.', answer: 'Each step as a share of the step before it.' + (leak && leak.kind === 'device' ? ' ' + leak.seg.name + ' is the one to fix first.' : '') }); c.append(...stepTable(segs.devices, { label: 'Device', leak })); grid.append(c); }
  if (segs.pages.length) {
    const top = segs.pages.slice(0, 10);
    const c = card({ title: 'Funnel by landing page', win: 'Top ' + top.length + ' by sessions', id: 'st7-page', cls: 'st7-w12', sub: 'The same steps for the pages people land on most.', answer: 'Each step as a share of the step before it.' + (leak && leak.kind === 'page' ? ' ' + leak.seg.name + ' is the one to fix first.' : '') });
    c.append(...stepTable(top, { label: 'Landing page', leak }));
    c.append(h('p', { class: 'st7-goto' }, 'See each page and the ads sending people to it on ', h('a', { href: '#/brand/' + encodeURIComponent(ctx.brand.id) + '/store/website' }, 'Website'), '.'));
    grid.append(c);
  }
  const sc = sourcesCard(ctx, segs.sources), dc = daysCard(ctx, f);
  [sc, dc].filter(Boolean).forEach((x, _, all) => { x.className += ' ' + (all.length > 1 ? 'st7-w6' : 'st7-w12'); grid.append(x); });
  if (f.via !== 'google_analytics') { const n = card({ title: 'By device, page and source', cls: 'st7-w12', sub: 'Where each kind of visit drops off, once Google Analytics is connected.' }); n.append(h('p', { class: 'st7-note' }, 'These breakdowns need Google Analytics. Connect it in Settings to see where each kind of visit drops.')); grid.append(n); }
  page.append(grid);
  el.append(page);
}

export default {
  title: 'Funnel',
  controls: ['range', 'compare'],
  async load(ctx) {
    if (!ctx.brand) return { agency: true };
    return funnelRead(ctx.brand, ctx.win);
  },
  render(el, ctx, d) {
    const f = d.funnel;
    ctx.setHead({ title: 'Funnel', asOf: f ? f.asOf : null, sources: f && f.source ? [{ id: f.source.id, name: f.source.name, asOf: f.asOf ? Date.parse(f.asOf) : null, state: f.state === 'ok' ? 'ok' : 'error' }] : [] });
    if (d.agency) { addStore7Css(); el.append(h('div', { class: 'l7 st7' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Store pages read one brand at a time. Pick one at the top.' }))); return; }
    renderFunnel7(el, ctx, f, d.ga);
  },
};
