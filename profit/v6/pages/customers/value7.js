/* Customers > Value on the v7 design system (profit/DESIGN.md 5i, kit/V7-PARTS.md). Drawn by value.js render() when
   html[data-look="v7"] is on; the old look never runs a line of it. Built from kit parts only (kit/v7.js).

   The page's one question: is a new customer worth more than they cost to win, and when and how do they come back?
   No glow hero: the answer is a ratio, not a number moving over time. Top to bottom:
     worth      LTV / cost as the answer, 90-day LTV and cost to win beside it, then sales per customer at the first
                order and day 30 to 365 as bars against the cost line (kit barChart goal). Window: all order history,
                cost from the last 90 days
     range      one tile row for the picked range: new customers, new customer AOV, cost per new customer, share of
                sales from returning customers (orders, never a returning-customer rate). Each opens the metric pop-up
     timing     when they come back: the 2nd, 3rd and 4th order side by side (kit groupBars), each as a share of its own
                people (metrics.js repeatGroupsFrom), Wellcopy style. Two switches (2026-12-14): even ranges by month,
                week or day, and counted from the order before or from the first order
     ideas      What to offer next (nextOfferIdeasFrom), which copies text for the email team and sends nothing. What
                first-time buyers buy next is its own tab (What they buy next, pages/customers/paths.js)
     cohorts    the cohort triangle: first order month rows (oldest first) by months since, kit cohortTable, ember
     counted    How this is counted, a fold
   Every card names its window. Every number comes from metrics.js shapers; nothing here works one out beyond shares. */

import { h } from '../../kit/v7-dom.js';
import { card, tile, fig, stateChip, barChart, groupBars, withTable, select7, seg, rankBars, cohortTable, btn, toast7, stateBox, metricPop, rise } from '../../kit/v7.js';
import { numText } from '../../kit/number.js';
import { queryNow } from '../../kit/query.js';
import * as M from '../../metrics.js';
import { session } from '../../session.js';
import { monthName, countedLines, journeySentence, ideaText, monthWords, nth, MIN_BACK } from './model.js';
import { addCu7Css, cuAsk } from './style7.js';

const okN = v => v != null && v !== '' && isFinite(+v);
const money = v => (okN(v) ? numText(+v, 'money').replace(/\.00$/, '') : 'Not in yet');
const count = v => (okN(v) ? Math.round(+v).toLocaleString('en-US') : 'Not in yet');
const pct = v => (okN(v) ? (v > 0 && v < 0.005 ? 'under 1%' : Math.round(v * 100) + '%') : 'Not in yet');
const ratio = v => (okN(v) ? (+v).toFixed(2) + 'x' : 'Not in yet');
const short = v => (v >= 1e3 ? '$' + (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : '$' + Math.round(v));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monYr = d => (d && /^\d{4}-\d{2}/.test(d) ? MON[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4) : '');
const people = n => count(n) + (+n === 1 ? ' person' : ' people');

/* ---------- worth vs cost ---------- */
function worthCard(ctx, d, t, curve, histWin, costWin) {
  const j = d.answer.journey;
  /* payback is Plan > Profit's first order answer, word for word in its numbers (review 12-06): never sales over ad
     cost, never a second payback worked out here */
  const pc = paybackChip(d.first);
  const c = card({ title: 'Customer value vs cost', win: histWin, own: true, answer: worthLine(curve, pc),
    how: { text: 'Sales per customer over cost to win is what the average new customer spent with the brand in their first 90 days, divided by what one cost to win: ad spend over new customers. Above 1x means their sales have covered what they cost to get.', limits: 'This is sales, not profit: product cost is not taken off here. The payback after costs is on Plan > Profit.' } });
  const r = t.ratio.value;
  const state = !okN(r) ? h('p', { class: 'cu7-note' }, t.ratio.stateNote || 'Waiting on the cost to win.')
    : pc.tone !== undefined ? stateChip(pc.tone, pc.text) : h('p', { class: 'cu7-note' }, pc.text);
  const figBox = h('div', { class: 'cu7-fig' },
    h('div', { class: 'l7-lbl' }, h('span', null, 'Sales per customer over cost to win')),
    fig(okN(r) ? r : null, v => (okN(v) ? (+v).toFixed(2) + 'x' : 'Not in yet'), { cls: 'cu7-big', label: 'LTV over cost, ' + ratio(r) }),
    state,
    h('div', { class: 'cu7-parts' },
      h('div', null, h('span', null, '90-day LTV'), h('b', null, money(t.ltv.value)), h('span', null, t.ltv.customers != null ? count(t.ltv.customers) + ' customers 90+ days in' : '')),
      h('div', null, h('span', null, 'Cost to win one'), h('b', null, money(t.cost.value)), h('span', null, costWin))));
  const pts = [];
  if (okN(j.first_aov)) pts.push({ label: 'First order', days: 0, ltv: +j.first_aov, customers: null, low: false });
  curve.points.forEach(p => pts.push(p));
  /* a day no customer has reached yet says so (2026-12-06 audit: Day 365 was an empty slot) */
  const points = pts.map(p => ({ label: p.days === 0 ? '1st order' : 'Day ' + p.days + (okN(p.ltv) ? '' : ', too new'), value: p.ltv,
    tip: okN(p.ltv) || p.days === 0 ? { t: p.days === 0 ? 'The first order' : 'By day ' + p.days, v: money(p.ltv) + ' per customer', s: p.customers != null ? count(p.customers) + ' customers that far in' + (p.low ? ', thin' : '') : 'Average first order' }
      : { t: 'Day ' + p.days, v: 'Too new', s: 'No customer is ' + p.days + ' days past their first order yet' } }));
  const d90 = pts.findIndex(p => p.days === 90);
  const chart = barChart({ points, axis: short, best: false, bestAt: d90 >= 0 ? d90 : null, bestLabel: '90 days', height: 220, goal: okN(curve.cost) ? { value: curve.cost, label: 'Cost to win ' + money(curve.cost) } : null });
  const table = { caption: 'Sales per customer by days since the first order', cols: [
    { key: 'label', label: 'Since the first order' }, { key: 'ltv', label: 'Sales per customer', num: true, fmt: v => (okN(v) ? money(v) : 'Too new') },
    { key: 'customers', label: 'Customers counted', num: true, fmt: v => (v == null ? 'All' : count(v)) }, { key: 'repeat', label: 'Ordered again', num: true, fmt: v => (v == null ? '' : pct(v)) }],
    rows: pts.map(p => ({ label: p.days === 0 ? 'First order' : p.days + ' days', ltv: p.ltv, customers: p.customers, repeat: p.repeat })) };
  c.classList.add('cu7-hero');
  c.append(h('div', { class: 'cu7-worth' }, figBox, h('div', null, withTable(chart, table, { label: 'Sales per customer as' }),
    h('p', { class: 'cu7-note' }, 'Bars: what a customer spent in total by that day, first order included, among customers old enough to have reached it. The line: ad spend over new customers, ' + costWin + (t.cost && t.cost.from === 'profit' ? ', the same as Plan > Profit' : '') + '.'))));
  return c;
}

/** The payback line from Plan > Profit's first order (metrics.firstOrderProfitFrom via Profit's loader): what is left
    of the first order after product, delivery, fees and the cost to win. Held or not read = a plain note, no tone.
    -> { tone: 'good' | 'bad', text } | { text } (a note) */
export function paybackChip(F) {
  if (!F) return { text: 'Payback did not load. Plan > Profit works it out from product costs.' };
  if (F.state === 'ok' && okN(F.left)) {
    return +F.left >= 0 ? { tone: 'good', text: 'The first order pays back its cost: ' + money(F.left) + ' left after costs, as on Plan > Profit' }
      : { tone: 'bad', text: 'The first order is ' + money(-F.left) + ' short of its cost after costs, as on Plan > Profit' };
  }
  if (F.state === 'held') return { text: 'Payback is held back, as on Plan > Profit: ' + (F.stateNote || 'the costs have not passed their check') + '.' };
  return { text: 'No payback yet: ' + (F.stateNote || 'Plan > Profit has no answer') + '.' };
}
/** The worth card's sentence: what a customer spends in 90 days and what one costs to win, then Profit's payback. */
export function worthLine(curve, pc) {
  const p90 = curve && curve.points ? curve.points.find(p => p.days === 90) : null;
  const worth = p90 && okN(p90.ltv) ? 'A new customer spends ' + money(p90.ltv) + ' in their first 90 days' : '';
  const cost = curve && okN(curve.cost) ? (worth ? ' and costs ' : 'A new customer costs ') + money(curve.cost) + ' to win' : '';
  const lead = worth + cost;
  return lead ? lead + '.' : null;
}

/* ---------- this range: one tile row ---------- */
/** The range tiles, all from Home's one store read (/api/client through metrics.js): new customers and orders, new
    customer sales over that same new customer count, cost per new customer. Each tile names its own source (review
    12-06: the AOV divided by a different count and borrowed the tile's label).
    r: value.js load's range { nc, newRev, orders, cac }. -> { newCustomers, newAov, cac, orders, returningOrders,
    returningShare, src: { nc, aov, cac, ret } } (null where a read did not answer) */
const srcId = m => { const id = m && m.source && m.source.id; return id === 'shopify' ? 'shopify' : id === 'triple_whale' ? 'tw' : null; };
export function rangeTilesFrom(r) {
  const v = m => (m && m.state !== 'error' && okN(m.value) ? +m.value : null);
  const nc = v(r && r.nc), orders = v(r && r.orders), rev = v(r && r.newRev);
  const returning = orders != null && nc != null ? Math.max(0, orders - nc) : null;
  return { newCustomers: nc, newAov: rev != null && nc > 0 ? rev / nc : null, cac: v(r && r.cac), orders, returningOrders: returning,
    returningShare: orders > 0 && returning != null ? returning / orders : null,
    src: { nc: srcId(r && r.nc), aov: srcId(r && r.newRev), cac: null, ret: srcId(r && r.orders) } };
}
const SRC_WORD = { shopify: 'Shopify orders', tw: 'Triple Whale' };
function rangeTiles(ctx, d) {
  const win = ctx.win, T = rangeTilesFrom(d.range);
  const one = (label, value, fmt, src, rows, text) => tile({ label, value, fmt, src: src || undefined,
    onClick: () => metricPop({ title: label, value: fmt(value), win: win.dates, rows: [...rows, ['From', src ? SRC_WORD[src] : 'Ad spend over new customers']], text }),
    aria: label + ', ' + fmt(value) + ', ' + win.dates + '. Open the details' });
  return h('div', { class: 'cu7-tiles', style: '--n:4', role: 'group', 'aria-label': 'This range, ' + win.dates },
    one('New customers', T.newCustomers, count, T.src.nc, [['Orders in the range', count(T.orders)], ['From returning customers', count(T.returningOrders)]], 'First orders in the range: people who never bought before. The same count as Home.'),
    one('New customer AOV', T.newAov, money, T.src.aov, [], 'New customer sales over the new customers in the tile beside it. The new and returning sales split is Triple Whale\u2019s.'),
    one('Cost per new customer', T.cac, money, T.src.cac, [], 'Ad spend in the range over new customers in the range, the same as Home. The worth card uses the last 90 days.'),
    one('Returning share', T.returningShare, pct, T.src.ret, [['Orders in the range', count(T.orders)], ['From returning customers', count(T.returningOrders)]], 'Share of orders from people who bought before: orders minus new customers, over orders.'));
}

/* ---------- when they come back ---------- */
/* Wellcopy style (Cole, Dec 1): the 2nd, 3rd and 4th order side by side in the same time ranges.
   Each order's bars are shares of its own people (metrics.js repeatGroupsFrom), so they compare at a glance. One
   ember ramp like Repeat buyers (Dec 13 2026, was grey), keyed by order number: 2nd order ember, 3rd and 4th a step
   toward ink (darker in light, lighter in dark).
   Two switches (Dec 14 2026, Cole: "why is it 0 to 14? can I break it down by day, by week, by month? is it from the
   first order to the fourth?"): Group by Months / Weeks / Days, every range the same length (the old 0 to 14, 15 to 29,
   30 to 59 ranges made the wider bars look bigger), and Count from The order before / The first order. Both live in
   the address (tg=week|day, tf=first), months and the order before being the default. An answer without day counts
   keeps the old ranges and shows no switch. */
const ORDER_TONE = ['var(--ember)', 'color-mix(in oklab, var(--ember) 66%, var(--ink))', 'color-mix(in oklab, var(--ember) 36%, var(--ink))'];
const GRAIN_ITEMS = [{ id: 'month', label: 'Months' }, { id: 'week', label: 'Weeks' }, { id: 'day', label: 'Days' }];
const FROM_ITEMS = [{ id: 'before', label: 'The order before' }, { id: 'first', label: 'The first order' }];
const GRAIN_WORD = { month: 'Months after', week: 'Weeks after', day: 'Days after', fixed: 'Days after' };
/* the switches ride in the hash query (#/brand/x/customers/value?tg=week), like every page's own keys (overlap.js flow) */
const qp = k => new URLSearchParams(queryNow()).get(k);
const setQp = (k, v) => {
  try {
    const [path, q] = String(location.hash || '#/').split('?');
    const p = new URLSearchParams(q || '');
    if (v) p.set(k, v); else p.delete(k);
    const s = p.toString();
    history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : ''));
  } catch {}
};
export function timingLine(tm) {
  const os = tm.orders.filter(o => okN(o.median));
  if (!os.length) return null;
  const first = tm.from === 'first';
  const since = o => (first || o.order === 2 ? 'the first order' : 'the ' + nth(o.order - 1));
  /* whole days (2026-12-06 audit: "4th within 12.5 days") */
  const days = o => Math.round(+o.median);
  const parts = os.map((o, i) => (i === 0 ? `half of ${nth(o.order)} orders land within ${days(o)} days of ${since(o)}` : `${nth(o.order)} within ${days(o)} days of ${since(o)}`));
  const lead = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
  const m = os.map(days);
  /* counted from the first order the days always grow (the 4th comes after the 3rd), so no trend sentence there */
  const trend = first ? '' : os.length > 1 && m.every((v, i) => i === 0 || v < m[i - 1]) ? ' Each order after the first comes back sooner than the one before.'
    : os.length > 1 && m.every((v, i) => i === 0 || v > m[i - 1]) ? ' Each order after the first takes longer than the one before.' : '';
  return lead[0].toUpperCase() + lead.slice(1) + '.' + trend;
}
function timingCard(ctx, d, histWin) {
  const st = { grain: ['week', 'day'].includes(qp('tg')) ? qp('tg') : 'month', from: qp('tf') === 'first' ? 'first' : 'before' };
  const tm0 = M.repeatGroupsFrom(d.answer, { win: ctx.win }, { grain: st.grain, from: st.from });
  if (tm0.state !== 'ok') return null;
  const ans = h('p', { class: 'l7-ans' });
  const c = card({ title: 'Time between orders', win: histWin, own: true });
  const body = h('div'), note = h('p', { class: 'cu7-note' });
  const draw = () => {
    const tm = M.repeatGroupsFrom(d.answer, { win: ctx.win }, { grain: st.grain, from: st.from });
    ans.textContent = timingLine(tm) || '';
    ans.hidden = !ans.textContent;
    const first = tm.from === 'first';
    const series = tm.orders.map(o => ({ id: String(o.order), label: nth(o.order) + ' order', color: ORDER_TONE[Math.max(0, Math.min(o.order - 2, 2))] }));
    const before = o => (first || +o === 2 ? 'the first order' : 'the ' + nth(+o - 1) + ' order');
    const after = first ? 'after the first order' : 'after the order before';
    /* the open last range (31+ days, over 13 weeks, a year or more) is a line under the chart, not a bar: in Days it holds
       most people and would flatten every other bar. The table keeps it. The old fixed ranges keep their 180+ bar. */
    const tail = tm.grain === 'fixed' ? null : tm.buckets.find(b => b.to == null);
    const shown = tail ? tm.buckets.filter(b => b !== tail) : tm.buckets;
    const shares = b => series.map(s => s.label.replace(' order', '') + ' ' + pct(b.values[s.id])).join(', ');
    const points = shown.map(b => ({ label: b.tick, values: Object.fromEntries(series.map(s => [s.id, b.values[s.id]])),
      tip: { t: b.label + ' ' + after, v: shares(b), s: series.map(s => people(b.people[s.id])).join(', ') } }));
    const chart = groupBars({ series, points, axis: v => Math.round(v * 100) + '%', height: 220, label: 'Share of each order by ' + (tm.grain === 'fixed' ? 'days' : tm.grain + 's') + ' ' + after });
    const cols = [{ key: 'label', label: GRAIN_WORD[tm.grain] + (first ? ' the first order' : ' the order before') }, ...series.flatMap(s => [{ key: 'p' + s.id, label: s.label + ', people', num: true, fmt: count }, { key: 's' + s.id, label: 'Share', num: true, fmt: pct }])];
    const rows = tm.buckets.map(b => Object.assign({ label: b.label }, ...series.map(s => ({ ['p' + s.id]: b.people[s.id], ['s' + s.id]: b.values[s.id] }))));
    const axisName = tm.grain === 'fixed' ? null : h('p', { class: 'cu7-note cu7-axis' }, (tm.grain === 'month' ? 'Month' : tm.grain === 'week' ? 'Week' : 'Day') + ' ' + after + (tm.grain === 'month' ? ' (30 days each)' : tm.grain === 'week' ? ' (7 days each)' : ''));
    const later = tail ? h('p', { class: 'cu7-note cu7-axis' }, 'Not in the chart, ' + tail.label.replace(/^./, x => x.toLowerCase()) + ' ' + after + ': ' + shares(tail) + '.') : null;
    /* the dock moved the last drawing's Chart / Table switch into the card head: take it out so the new one docks, and
       keep Table open when it was (review 2026-12-14) */
    c.querySelector(':scope > .l7-card-h .l7-view-sw')?.remove();
    const wt = withTable(chart, { caption: 'Orders by ' + (tm.grain === 'fixed' ? 'days' : tm.grain + 's') + ' ' + after, cols, rows }, { label: 'Repeat timing as' });
    const views = [...wt.querySelectorAll('.l7-view-sw [role=radio]')];
    views.forEach(b => b.addEventListener('click', () => { st.view = b.dataset.id; }));
    if (st.view === 'Table') views.find(b => b.dataset.id === 'Table')?.click();
    body.replaceChildren(wt, ...[axisName, later].filter(Boolean));
    note.textContent = (first ? 'Days from the first order to each order: ' : 'Days from each order to the one before it: ')
      + series.map(s => s.label + ' after ' + before(s.id) + ' (' + people(tm.orders.find(o => String(o.order) === s.id).total) + ')').join(', ')
      + (tail ? '. Each color, with the line under the chart, adds to 100%.' : '. Each color adds to 100%.') + ' Days are counted between the dates the orders were placed.';
  };
  const ctl = tm0.canDay ? h('div', { class: 'cu7-ctl' },
    h('span', { class: 'cu7-lbl' }, 'Group by'), seg({ items: GRAIN_ITEMS, value: st.grain, label: 'Group by', onChange: v => { st.grain = v; setQp('tg', v === 'month' ? null : v); draw(); } }),
    ...(tm0.canFirst ? [h('span', { class: 'cu7-lbl' }, 'Count from'), seg({ items: FROM_ITEMS, value: st.from, label: 'Count from', onChange: v => { st.from = v; setQp('tf', v === 'first' ? 'first' : null); draw(); } })] : [])) : null;
  draw();
  c.append(ans, ...(ctl ? [ctl] : []), body, note);
  return c;
}

/* ---------- what first-time buyers buy next, by category ----------
   Lived on Overview as "Second order products" (products or categories). The tab cuts (Dec 10 2026): the products
   view was a smaller copy of What they buy next, so it went; the categories view moved there as this card
   (pages/customers/paths.js), shown when the brand's products have categories. answer: the /api/customers answer. */
export function categoryCard(ctx, answer, histWin) {
  addCu7Css();
  const mctx = { win: ctx.win };
  const pj0 = M.productJourneyFrom(answer, mctx, { by: 'category' });
  if (pj0.state !== 'ok' || !pj0.hasCategories || !pj0.rows.length) return null;
  const st = { key: firstPick(pj0.rows).key };
  const c = card({ title: 'By category', win: histWin, own: true, sub: 'Pick what a first order had to see what those buyers bought next.', cls: 'cu7-bycat' });
  const pickBox = h('div', { class: 'cu7-pick' }), say = h('p', { class: 'cu7-say' }), body = h('div');
  const catSrc = h('p', { class: 'cu7-note' }, ...categorySource(ctx, answer));
  const draw = () => {
    const row = pj0.rows.find(r => r.key === st.key) || firstPick(pj0.rows);
    st.key = row.key;
    pickBox.replaceChildren(h('div', { class: 'cu7-field' }, h('label', { for: 'cu7-first' }, 'First order had'),
      select7({ id: 'cu7-first', value: row.key, label: 'First order had', options: pj0.rows.map(r => ({ value: r.key, label: r.name, note: count(r.customers) + ' first-time buyers' + (r.cameBack != null ? ', ' + count(r.cameBack) + ' came back' : '') })), onChange: v => { st.key = v; draw(); } }).el));
    say.textContent = journeySentence(row, 'category');
    const next = row.next.slice(0, 5);
    body.replaceChildren(next.length && !(row.cameBack != null && row.cameBack < MIN_BACK)
      ? rankBars({ label: 'What they bought next', rows: next.map(x => ({ label: x.name, value: x.customers, valueText: x.share != null ? pct(x.share) : count(x.customers),
        sub: people(x.customers) + (x.medianDays != null ? ', usually ' + monthWords(x.medianDays) : ''), chip: x.retired ? stateChip(null, 'Not sold now') : null,
        tip: { t: x.name, v: people(x.customers), s: x.share != null ? pct(x.share) + ' of the ' + count(row.cameBack) + ' who came back' : null } })) })
      : stateBox({ title: 'Too few came back to say', text: row.cameBack != null ? count(row.cameBack) + ' of ' + count(row.customers) + ' came back. It needs ' + MIN_BACK + '.' : 'Needs more repeat buyers.' }));
  };
  c.append(pickBox, say, catSrc, body,
    h('p', { class: 'cu7-note' }, 'Only categories new in the 2nd order count. Gifts and add-ons under $5 are left out. Shares are of people who came back, so they can add past 100%.'));
  draw();
  return c;
}

/** The first product the picker opens on: the one most first-time buyers chose that the store still sells (2026-12-06
    audit: it opened on a retired wedge). A retired or unnamed product only when nothing else is there. */
export function firstPick(rows) {
  const named = r => !r.retired && !!r.name && !/^Retired product \(/.test(r.name) && !/^Product \d+$/.test(r.name);
  const pool = rows.filter(named);
  return (pool.length ? pool : rows).slice().sort((a, b) => (b.customers || 0) - (a.customers || 0))[0];
}

/** The line under the category picker: whose categories these are, with the way to change them for the team. */
export function categorySource(ctx, answer) {
  const f = answer && answer.journey && answer.journey.products && answer.journey.products.flow;
  const own = !!(f && f.category_source === 'brand');
  const s = session() || {};
  const team = !!s.role && s.role !== 'client' && !s.asClient;
  const words = own ? 'Categories: the ones set in Brand settings.' : 'Categories: the store’s product types.';
  if (!team || !ctx.brand) return [words];
  const href = '#/brand/' + encodeURIComponent(ctx.brand.slug || ctx.brand.id) + '/settings/index?s=categories';
  return [words + ' ', h('a', { href }, own ? 'Change them' : 'Pick collections or make your own')];
}

/* ---------- what to offer next ---------- */
function ideasCard(ctx, d, histWin) {
  const ideas = M.nextOfferIdeasFrom(d.answer, { win: ctx.win });
  const c = card({ title: 'Email ideas', win: histWin, own: true, answer: 'Suggestions built only from the numbers on this page. Nothing is sent or scheduled.' });
  if (!ideas.ideas.length) { c.append(stateBox({ title: 'Nothing stands out yet', text: 'A suggestion needs at least ' + MIN_BACK + ' repeat buyers behind it.' })); return c; }
  const items = ideas.ideas.map(ideaText);
  c.append(h('ol', { class: 'cu7-ideas' }, items.map(i => h('li', null, i.kind ? h('em', null, i.kind) : null, h('b', null, i.title), h('small', null, i.why)))));
  const text = items.map((i, k) => (k + 1) + '. ' + i.title + '\n   ' + i.why).join('\n');
  c.append(h('div', { class: 'cu7-acts' }, btn('Copy for the email team', { icon: 'copy', onClick: async () => {
    try { await navigator.clipboard.writeText(text); toast7({ text: 'Copied. Nothing was sent.' }); } catch { toast7({ text: 'Could not copy. Select the text instead.' }); }
  } })));
  return c;
}

/* ---------- the cohort triangle: what each month's new customers have spent since ---------- */
/* The standard cohort triangle: one row per first order month, oldest at the top; columns are months since the first
   order (0 = their first 30 days), so the filled cells step down to the right as the newer months have had less time.
   ltv_by_month[i] = sales per customer within 30 x (i + 1) days of the first order. Shaded on the ember ramp. */
function cohortCard(ctx, d, histWin) {
  const j = d.answer.journey;
  const list = (j.cohorts || []).filter(c => Array.isArray(c.ltv_by_month)).slice(-12);
  if (!list.length) return null;
  const c = card({ title: "Value by first order month", win: histWin, own: true,
    answer: 'Each row is the customers whose first order fell in that month. Read across for what each had spent in total 0, 1, 2 and more months later. Newer months have had less time, so their rows are shorter.' });
  const n = Math.max(0, ...list.map(x => x.ltv_by_month.reduce((m, v, i) => (okN(v) ? i + 1 : m), 0)));
  if (!n) return null;
  const idx = Array.from({ length: n }, (_, i) => i);
  const cohorts = list.map(x => ({ label: monthName(x.month) + (x.uncertain ? ' (early)' : ''), size: x.customers, cac: x.cac, cells: idx.map(i => (okN(x.ltv_by_month[i]) ? +x.ltv_by_month[i] : null)) }));
  c.append(h('p', { class: 'cu7-cohk' }, 'Months since the first order'));
  c.append(cohortTable({ cohorts, cols: idx.map(String), label: "Sales per customer by first order month and months since", fmtSize: count, fmt: v => short(v), shadeFirst: true,
    tip: (row, i, v) => ({ t: row.label + ', ' + (i === 0 ? 'first 30 days' : i + (i === 1 ? ' month' : ' months') + ' later'), v: money(v) + ' per customer', s: okN(row.cac) ? 'Cost to win that month ' + money(row.cac) + ' (' + ratio(v / row.cac) + ')' : count(row.size) + ' customers' }) }));
  c.append(h('p', { class: 'cu7-note' }, 'Month 0 is the first 30 days, first order included. A blank cell: too new to say.' + (list.some(x => x.uncertain) ? ' Early: the first 60 days of history, where a "first" order could be someone’s second. Left out of every average.' : '')));
  return c;
}

/** Email ideas are suggestions: never in Data only. */
export const showIdeas = ctx => !(ctx && ctx.mode === 'data');

/* ---------- the page ---------- */
/** renderV7(el, ctx, d): appends the page. d: { answer, cost } from value.js load(); the journey is already checked ok. */
export function renderV7(el, ctx, d) {
  addCu7Css();
  const j = d.answer.journey, hist = j.history || {};
  const mctx = { brand: ctx.brand, win: ctx.win, asOf: d.asOf };
  const t = M.valueTilesFrom(d.answer, d.cost, mctx);
  const curve = M.ltvCurveFrom(d.answer, t.cost, mctx);
  const histWin = hist.from && hist.to ? 'All orders, ' + monYr(hist.from) + ' to ' + monYr(hist.to) : 'All order history';
  const costWin = t.cost && t.cost.window && t.cost.window.dates ? t.cost.window.dates : 'Last 90 days';
  const page = h('div', { class: 'l7 cu7' });
  page.append(cuAsk('value'));
  const grid = h('div', { class: 'cu7-grid' });
  const put = (node, w) => { if (node) { node.classList.add('cu7-w' + w); grid.append(node); } };
  put(rise(worthCard(ctx, d, t, curve, histWin, costWin), 0), 12);
  const range = card({ title: 'New customers', win: ctx.win.dates, sub: 'New customers in the dates at the top, and what each one cost to get.' });
  range.append(rangeTiles(ctx, d));
  put(range, 12);
  put(timingCard(ctx, d, histWin), 12);
  /* Data only: no suggestion cards (2026-12-06 audit). What first-time buyers buy next lives on its own tab only
     (tab cuts, Dec 10 2026: "Second order products" here was a smaller copy of What they buy next) */
  const ideas = showIdeas(ctx) ? ideasCard(ctx, d, histWin) : null;
  put(ideas, 12);
  put(cohortCard(ctx, d, histWin), 12);
  page.append(grid);
  const lines = [...countedLines(d.answer),
    'Repeat rate counts customers with 2 or more orders. The share of sales from returning customers counts orders, not people.',
    'Cost to win: ad spend on every platform over new customers. The worth card uses the last 90 days. The tile row uses the range.'];
  put(h('details', { class: 'cu7-fold l7-card' }, h('summary', null, 'How this is counted'), h('ul', null, lines.map(l => h('li', null, l)))), 12);
  el.append(page);
}
