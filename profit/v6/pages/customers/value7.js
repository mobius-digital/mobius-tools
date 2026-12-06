/* Customers > Value on the v7 design system (profit/DESIGN.md 5i, kit/V7-PARTS.md). Drawn by value.js render() when
   html[data-look="v7"] is on; the old look never runs a line of it. Built from kit parts only (kit/v7.js).

   The page's one question: is a new customer worth more than they cost to win, and when and how do they come back?
   No glow hero: the answer is a ratio, not a number moving over time. Top to bottom:
     worth      LTV / cost as the answer, 90-day LTV and cost to win beside it, then sales per customer at the first
                order and day 30 to 365 as bars against the cost line (kit barChart goal). Window: all order history,
                cost from the last 90 days
     range      one tile row for the picked range: new customers, new customer AOV, cost per new customer, share of
                sales from returning customers (orders, never a returning-customer rate). Each opens the metric pop-up
     timing     when they come back: Days / Weeks, 2nd / 3rd / 4th order, people by days since the order before
                (metrics.js repeatDaysFrom, from gap_by_order.by_day), the most common day in ember
     next       pick a first product: what the ones who came back bought new in their 2nd order (rankBars), beside
                What to offer next (nextOfferIdeasFrom), which copies text for the email team and sends nothing
     cohorts    the cohort triangle: first order month rows (oldest first) by months since, kit cohortTable, ember
     counted    How this is counted, a fold
   Every card names its window. Every number comes from metrics.js shapers; nothing here works one out beyond shares. */

import { h } from '../../kit/v7-dom.js';
import { card, tile, fig, stateChip, barChart, withTable, seg, select7, rankBars, cohortTable, btn, toast7, stateBox, metricPop, rise } from '../../kit/v7.js';
import { numText } from '../../kit/number.js';
import * as M from '../../metrics.js';
import { session } from '../../session.js';
import { monthName, ltvSentence, countedLines, journeySentence, ideaText, monthWords, nth, MIN_BACK } from './model.js';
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
  const c = card({ title: 'Customer value vs cost', win: histWin, answer: ltvSentence(curve) || null });
  const r = t.ratio.value;
  const state = okN(r) ? stateChip(r >= 1 ? 'good' : 'bad', r >= 1 ? 'Pays back their cost within 90 days' : 'Not paid back within 90 days') : h('p', { class: 'cu7-note' }, t.ratio.stateNote || 'Waiting on the cost to win.');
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
  const points = pts.map(p => ({ label: p.days === 0 ? '1st order' : 'Day ' + p.days, value: p.ltv,
    tip: { t: p.days === 0 ? 'The first order' : 'By day ' + p.days, v: money(p.ltv) + ' per customer', s: p.customers != null ? count(p.customers) + ' customers that far in' + (p.low ? ', thin' : '') : 'Average first order' } }));
  const d90 = pts.findIndex(p => p.days === 90);
  const chart = barChart({ points, axis: short, best: false, bestAt: d90 >= 0 ? d90 : null, bestLabel: '90 days', height: 220, goal: okN(curve.cost) ? { value: curve.cost, label: 'Cost to win ' + money(curve.cost) } : null });
  const table = { caption: 'Sales per customer by days since the first order', cols: [
    { key: 'label', label: 'Since the first order' }, { key: 'ltv', label: 'Sales per customer', num: true, fmt: money },
    { key: 'customers', label: 'Customers counted', num: true, fmt: v => (v == null ? 'All' : count(v)) }, { key: 'repeat', label: 'Ordered again', num: true, fmt: v => (v == null ? '' : pct(v)) }],
    rows: pts.map(p => ({ label: p.days === 0 ? 'First order' : p.days + ' days', ltv: p.ltv, customers: p.customers, repeat: p.repeat })) };
  c.classList.add('cu7-hero');
  c.append(h('div', { class: 'cu7-worth' }, figBox, h('div', null, withTable(chart, table, { label: 'Sales per customer as' }),
    h('p', { class: 'cu7-note' }, 'Bars: what a customer spent in total by that day, first order included, among customers old enough to have reached it. The line: ad spend over new customers, ' + costWin + '.'))));
  return c;
}

/* ---------- this range: one tile row ---------- */
function rangeTiles(ctx, d) {
  const win = ctx.win, hd = d.answer.headline || {}, w = d.answer.journey.window || {};
  const newOrders = okN(hd.new_orders) ? +hd.new_orders : okN(w.orders) ? +w.orders - (+w.returning_orders || 0) : null;
  const retShare = okN(w.revenue) && +w.revenue > 0 ? (+w.returning_revenue || 0) / +w.revenue : null;
  const pop = (title, value, rows, text) => () => metricPop({ title, value, win: win.dates, rows: [...rows, ['From', 'Triple Whale orders']], text });
  const one = (label, value, fmt, rows, text) => tile({ label, value, fmt, src: 'tw', onClick: pop(label, fmt(value), rows, text), aria: label + ', ' + fmt(value) + ', ' + win.dates + '. Open the details' });
  return h('div', { class: 'cu7-tiles', style: '--n:4', role: 'group', 'aria-label': 'This range, ' + win.dates },
    one('New customers', newOrders, count, [['Orders in the range', count(w.orders)], ['From returning customers', count(w.returning_orders)]], 'First orders in the range: people who never bought before it opened.'),
    one('New customer AOV', hd.new_aov, money, [], 'The average first order in the range: new customer sales over new customer orders.'),
    one('Cost per new customer', hd.cac, money, [], 'Ad spend in the range over new customers in the range. The worth card uses the last 90 days.'),
    one('Returning share', retShare, pct, [['Sales in the range', money(w.revenue)], ['From returning customers', money(w.returning_revenue)]], 'Share of sales from people who bought before the range opened. This counts orders, not people: one shopper buying three times counts three times.'));
}

/* ---------- when they come back ---------- */
function timingCard(ctx, d, histWin) {
  const j = d.answer.journey;
  const orders = (j.gap_by_order || []).map(g => +g.order).filter(n => n >= 2 && n <= 4).sort();
  if (!orders.length) return null;
  const st = { order: orders[0], grain: 'week' };   /* weeks first on every screen: 26 bars read at a glance, 60 day bars are hairlines */
  const c = card({ title: 'Time to second order', win: histWin });
  const say = h('p', { class: 'cu7-say' }), body = h('div'), note = h('p', { class: 'cu7-note' });
  const draw = () => {
    const tm = M.repeatDaysFrom(d.answer, { win: ctx.win }, st);
    if (tm.state !== 'ok') { say.textContent = ''; body.replaceChildren(stateBox({ title: 'No repeat orders yet', text: tm.stateNote })); note.textContent = ''; return; }
    const top = tm.points[tm.top];
    const before = st.order === 2 ? 'the first order' : 'the ' + nth(st.order - 1) + ' order';
    /* the open tail ("60+ days", "Over 26 weeks") spans far more time than one bar: it is said in words, not drawn */
    const shown = tm.points.filter(p => p.to != null), tail = tm.points.find(p => p.to == null);
    const when = p => (st.grain === 'week' ? (p.from === 0 ? 'in the first week after' : 'in ' + p.label.toLowerCase() + ' after') : p.from === 0 ? 'the same day as' : p.label + ' after');
    /* the headline reads the busiest WEEK on both views: one busy day (a same-day bump) is noise next to a week */
    const wk = M.repeatDaysFrom(d.answer, { win: ctx.win }, { ...st, grain: 'week' });
    const wTop = wk.state === 'ok' && wk.byDay ? wk.points[wk.top] : top;
    const span = wTop.to != null ? (wTop.from === 0 ? 'within a week of' : `${wTop.from} to ${wTop.to} days after`) : when(wTop);
    const line = `${nth(st.order)} orders land most often ${span} ${before} (${people(wTop.value)}, ${pct(wTop.value / (wk.total || tm.total))}).` + (okN(tm.median) ? ` Half come back within ${tm.median} days.` : '');
    say.textContent = line[0].toUpperCase() + line.slice(1);
    const points = shown.map(p => ({ label: st.grain === 'week' ? String(p.from / 7 + 1) : String(p.from), value: p.value,
      tip: { t: st.grain === 'week' ? p.label + ' after ' + before : p.from === 0 ? 'Same day as ' + before : p.label + ' after ' + before, v: people(p.value), s: pct(p.value / tm.total) + ' of ' + nth(st.order) + ' orders' } }));
    /* day view: mark the busiest day inside the busiest week, so the orange bar and the headline agree */
    let dayAt = null;
    if (st.grain !== 'week' && tm.byDay && wTop && wTop.to != null) { for (let i = wTop.from; i <= Math.min(wTop.to, points.length - 1); i++) if (dayAt == null || points[i].value > points[dayAt].value) dayAt = i; }
    const chart = barChart({ points, axis: v => String(Math.round(v)), best: st.grain === 'week' || !tm.byDay, bestAt: dayAt, bestLabel: st.grain === 'week' || !tm.byDay ? 'Busiest week' : 'Busiest day', height: 200, labelEvery: st.grain === 'week' ? 4 : 7 });
    body.replaceChildren(withTable(chart, { caption: nth(st.order) + ' orders by time since ' + before, cols: [{ key: 'label', label: st.grain === 'week' ? 'Weeks after' : 'Days after' }, { key: 'value', label: 'People', num: true, fmt: count }, { key: 'share', label: 'Share', num: true, fmt: pct }],
      rows: tm.points.map(p => ({ label: p.label, value: p.value, share: p.value / tm.total })) }, { label: 'Repeat timing as' }));
    note.textContent = (st.grain === 'day' ? 'Days after ' + before + ', 0 to 59. ' : 'Weeks after ' + before + ', 1 to 26. ') + count(tm.total) + ' people placed a ' + nth(st.order) + ' order' +
      (tail && tail.value ? '. ' + people(tail.value) + ' (' + pct(tail.value / tm.total) + ') came back later than the chart shows (in the table).' : '.') + (tm.byDay ? '' : ' Day by day shows after the next customer data update. These are 15 day steps.');
  };
  c.append(h('div', { class: 'cu7-ctl' },
    seg({ items: [{ id: 'week', label: 'Weeks' }, { id: 'day', label: 'Days' }], value: st.grain, label: 'Show by', onChange: v => { st.grain = v; draw(); } }),
    orders.length > 1 ? seg({ items: orders.map(n => ({ id: String(n), label: nth(n) + ' order' })), value: String(st.order), label: 'Which order', onChange: v => { st.order = +v; draw(); } }) : null),
    say, body, note);
  draw();
  return c;
}

/* ---------- what first-time buyers buy next ---------- */
function nextCard(ctx, d, histWin) {
  const mctx = { win: ctx.win };
  const pj0 = M.productJourneyFrom(d.answer, mctx, { by: 'product' });
  if (pj0.state !== 'ok') return null;
  const st = { by: 'product', key: pj0.rows[0].key };
  const c = card({ title: 'Second order products', win: histWin });
  const pickBox = h('div', { class: 'cu7-pick' }), say = h('p', { class: 'cu7-say' }), body = h('div');
  /* where the categories come from (2026-12-06): the brand's own (Brand settings > Categories) or the store's product type */
  const catSrc = h('p', { class: 'cu7-note', hidden: '' });
  const draw = () => {
    const pj = M.productJourneyFrom(d.answer, mctx, { by: st.by });
    const row = pj.rows.find(r => r.key === st.key) || pj.rows[0];
    st.key = row.key;
    const label = st.by === 'category' ? 'First order had' : 'First product';
    pickBox.replaceChildren(
      pj0.hasCategories ? seg({ items: [{ id: 'product', label: 'Products' }, { id: 'category', label: 'Categories' }], value: st.by, label: 'Group by', onChange: v => { st.by = v; st.key = null; draw(); } }) : null,
      h('div', { class: 'cu7-field' }, h('label', { for: 'cu7-first' }, label),
      select7({ id: 'cu7-first', value: row.key, label, options: pj.rows.map(r => ({ value: r.key, label: r.name, note: count(r.customers) + ' first-time buyers' + (r.cameBack != null ? ', ' + count(r.cameBack) + ' came back' : '') })), onChange: v => { st.key = v; draw(); } }).el));
    say.textContent = journeySentence(row, st.by);
    catSrc.replaceChildren(...categorySource(ctx, d.answer));
    catSrc.hidden = st.by !== 'category';
    const next = row.next.slice(0, 5);
    body.replaceChildren(next.length && !(row.cameBack != null && row.cameBack < MIN_BACK)
      ? rankBars({ label: 'What they bought next', rows: next.map(x => ({ label: x.name, value: x.customers, valueText: x.share != null ? pct(x.share) : count(x.customers),
        sub: people(x.customers) + (x.medianDays != null ? ', usually ' + monthWords(x.medianDays) : ''), chip: x.retired ? stateChip(null, 'Not sold now') : null,
        tip: { t: x.name, v: people(x.customers), s: x.share != null ? pct(x.share) + ' of the ' + count(row.cameBack) + ' who came back' : null } })) })
      : stateBox({ title: 'Too few came back to say', text: row.cameBack != null ? count(row.cameBack) + ' of ' + count(row.customers) + ' came back. It needs ' + MIN_BACK + '.' : 'Needs more repeat buyers.' }));
  };
  c.append(pickBox, say, catSrc, body,
    h('p', { class: 'cu7-note' }, 'Only products new in the 2nd order count. Triple Whale carts can’t show a repeat of the same product (that needs Shopify order lines). Gifts and add-ons under $5 are left out. Shares are of people who came back, so they can add past 100%.'));
  draw();
  return c;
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
  const c = card({ title: 'Email ideas', win: histWin, answer: 'Suggestions built only from the numbers on this page. Nothing is sent or scheduled.' });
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
  const c = card({ title: "Value by first order month", win: histWin,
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
  const range = card({ title: 'New customers', win: ctx.win.dates });
  range.append(rangeTiles(ctx, d));
  put(range, 12);
  put(timingCard(ctx, d, histWin), 12);
  const next = nextCard(ctx, d, histWin), ideas = ideasCard(ctx, d, histWin);
  put(next, next ? 7 : 12); put(ideas, next ? 5 : 12);
  put(cohortCard(ctx, d, histWin), 12);
  page.append(grid);
  const lines = [...countedLines(d.answer),
    'Repeat rate counts customers with 2 or more orders. The share of sales from returning customers counts orders, not people.',
    'Cost to win: ad spend on every platform over new customers. The worth card uses the last 90 days. The tile row uses the range.'];
  put(h('details', { class: 'cu7-fold l7-card' }, h('summary', null, 'How this is counted'), h('ul', null, lines.map(l => h('li', null, l)))), 12);
  el.append(page);
}
