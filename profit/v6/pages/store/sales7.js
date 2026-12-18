/* Store > Sales on the v7 design system (profit/DESIGN.md, kit/V7-PARTS.md). Drawn by sales.js render() when
   html[data-look="v7"] is on; the old look never runs a line of it. Cole's Dec 1 walk: "decent but unclear what to look
   at; sales-by-day table weird". Benchmark: Triple Whale's Summary and its sales pop-up.

   Top to bottom:
     hero      Store sales (the one big number, its change), the plain sentence (model.js salesSentence), the line
               against the compare period, and the one tile row: Orders, AOV, New customers, Store MER
     by day    Store sales as bars by day (week or month on a long range), the period before as a dashed outline.
               Its table view IS the day table (orders, AOV, new customers, ad spend, MER), with a total row that equals
               the tiles (layout.js addsUp says so when it does not)
     who       new and returning orders as one split bar; the sales channels (Shopify's own split by sales channel) as
               one when more than one channel sold; "not read" said in the card when the split is missing
     hours     When people buy: sales by hour as bars, the busiest hour in ember, only when one day is picked
     walk      the sales breakdown, gross sales to store sales, checked against the tile (the Refunds row carries the
               cancelled orders line)
   Every chart carries its table view. Every number comes from salesRead (metrics.js); nothing here works one out
   beyond shares of a whole and sums over sums per bucket. */

import { h } from '../../kit/v7-dom.js';
import { card, fig, heroPanel, barChart, splitRows, table7, withTable, stateBox, tile, rise, trendControl, skeleton7 } from '../../kit/v7.js';
import { trendChoice, setTrend, trendWindow, windowFor } from '../../window.js';
import { storeSales, salesByDay } from '../../metrics.js';
import { addsUp } from '../../kit/layout.js';
import { scopeOf } from '../../metrics.js';
import { salesSentence, splitParts, channelSays } from './model.js';
import { okN, money, cents, count, pct, ratio, short, metricTile, changeChip, cmpWords, grainOf, grainWord, seriesAt, bucketName, bucketTick, isPhone, srcKey, openMetric } from './v7parts.js';
import { addStore7Css, storeAsk } from './style7.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
const dow = d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00Z').getUTCDay()];
const hourName = n => (n === 0 ? '12 AM' : n < 12 ? n + ' AM' : n === 12 ? '12 PM' : n - 12 + ' PM');
const hourTick = n => (n === 0 ? '12a' : n < 12 ? n + 'a' : n === 12 ? '12p' : n - 12 + 'p');

/* ---------- the hero: the number, the sentence, the line, the one tile row ---------- */
function hero(ctx, d) {
  const win = ctx.win, s = d.sales, kind = ctx.compare;
  const say = salesSentence(d, win, { money, count });
  const head = h('div', { class: 'l7-card-h' }, h('h2', null, 'Store sales'), h('span', { class: 'l7-win' }, win.dates));
  const big = h('div', { class: 'l7-hero-n' }, fig(s.value, money, { cls: 'l7-hn', label: 'Store sales' }), changeChip(s.compare && s.compare.deltaPct, kind));
  const sayEl = say ? h('p', { class: 'st7-say' }, say) : null;
  const mer = d.mer || {};
  const scoped = scopeOf(s).id !== 'all' && Array.isArray(s.channelsIncluded) && s.channelsIncluded.length > 0;
  const merTile = tile({ label: scoped ? 'MER incl. ' + s.channelsIncluded.join(' and ') : 'Store MER', value: okN(mer.value) ? mer.value : null, fmt: ratio, src: srcKey(s.source) || 'shopify', cls: 'l7-hstat',
    sub: h('div', { class: 'l7-wn' }, okN(d.spend && d.spend.value) ? 'On ' + money(d.spend.value) + ' of ad spend' : 'Ad spend not in yet'),
    onClick: () => openMetric({ ...mer, label: 'Store MER', format: 'ratio' }, win, { extra: [['Store sales', money(s.value)], ['Ad spend, every platform', money(d.spend && d.spend.value)]], text: 'Online store sales over all ad spend.' }) });
  const stats = h('div', { class: 'l7-hstats' }, metricTile(d.orders, win, { kind, cls: 'l7-hstat' }), metricTile(d.aov, win, { kind, cls: 'l7-hstat' }), metricTile(d.nc, win, { kind, cls: 'l7-hstat' }), merTile);
  return heroPanel({ label: 'Store sales, ' + win.dates, kids: [head, big, sayEl, stats, h('p', { class: 'st7-scope' }, 'Store sales: ' + scopeOf(s).label)] });
}

/* ---------- Store sales by day (week, month): bars against the period before, the table view is the day table ----------
   The over time window (DESIGN 5o) is its own choice: Match the dates reads the page's own answer (d); a longer span reads
   store sales and the day table again for those dates (the same reads, no new route), with no period before. */
const BYDAY_HOW = scope => ({ text: (scope && scope.formula ? scope.formula + '.' : 'Store sales: Shopify total sales less tax.') + ' Each bar adds up the days in it, and the table under the chart is the same days with orders, AOV, new customers, ad spend and MER. On Match the dates the total row equals the tiles above; on a longer window it is the total for those dates.',
  limits: ['Today is still filling in, so its bar is short until the day ends.', 'A week or month cut by the start of the dates reads low; its name says how many days it holds.', 'On a longer over time window there is no period before to compare with.'] });
function byDayCard(ctx, d) {
  let tc = trendChoice();
  const first = trendWindow(ctx.win, tc);
  const c = card({ title: 'Store sales by ' + grainWord(first ? first.grain : grainOf(ctx.win.days)), cls: 'st7-main',
    sub: 'Store sales over time, one bar per day, week or month. The chart can reach further back than the dates at the top.', how: BYDAY_HOW(scopeOf(d.sales)) });
  const ans = h('p', { class: 'l7-ans' });
  /* the control is made once, so focus stays on its chip after a pick; the chart under it is redrawn */
  const out = h('div');
  const body = h('div', { class: 'st7-twrap' }, trendControl({ value: tc, onChange: v => { tc = setTrend(v); paint(); } }), out);
  c.append(ans, body);
  let ticket = 0;
  const paint = () => {
    const my = ++ticket;
    const tspan = trendWindow(ctx.win, tc);
    const g = tspan ? tspan.grain : grainOf(ctx.win.days);
    c.querySelector('h2').textContent = 'Store sales by ' + grainWord(g);
    const draw = (dd, win, longer) => { if (my !== ticket) return; const o = byDayBody(ctx, dd, win, g, longer); ans.replaceChildren(...(o.answer ? [o.answer] : [])); ans.hidden = !o.answer; out.replaceChildren(o.node); };
    if (!tspan || tspan.matched) { draw(d, ctx.win, false); return; }
    const win = windowFor(ctx.brand, { preset: 'custom', from: tspan.from, to: tspan.to });
    ans.replaceChildren(); ans.hidden = true;
    out.replaceChildren(h('p', { class: 'st7-note', 'aria-live': 'polite' }, 'Reading store sales for ' + win.dates + '.'), skeleton7('bars'));
    Promise.all([storeSales(ctx.brand, win, { compare: 'none', breakdown: false, goal: false }), salesByDay(ctx.brand, win)])
      .then(([sales, days]) => draw({ ...d, sales, days }, win, true), e => { if (my === ticket) out.replaceChildren(stateBox({ kind: 'error', title: 'Store sales did not load', text: (e && e.message) || 'Try again in a moment.', action: 'Try again', onAction: paint })); });
  };
  paint();
  return c;
}
function byDayBody(ctx, d, win, g, longer) {
  const s = d.sales;
  const S = seriesAt(s, g, win);
  if (!S.bk.length) return { answer: null, node: stateBox({ kind: s.state === 'error' ? 'error' : 'empty', title: s.state === 'error' ? 'Store sales did not load' : 'No days in yet', text: s.stateNote || 'Nothing came in for these dates.' }) };
  const cwName = S.cw ? S.cw.dates : null;
  const points = S.bk.map((b, i) => {
    const pv = S.cb && S.cb[i] ? S.cb[i].value : null;
    return { label: g === 'day' ? md(b.key) : bucketTick(b, g), sub: g === 'day' && S.bk.length <= 10 ? dow(b.key) : null, value: b.value, prev: pv,
      tip: { t: bucketName(b, g), v: money(b.value), s: okN(pv) ? (cwName ? 'Before ' : '') + money(pv) + (okN(b.value) && pv ? ', ' + (b.value >= pv ? 'up ' : 'down ') + Math.abs(Math.round((b.value / pv - 1) * 100)) + '%' : '') : null } };
  });
  const bi = points.reduce((a, p, i) => (okN(p.value) && (a < 0 || p.value > points[a].value) ? i : a), -1);
  const answer = bi >= 0 ? `${g === 'day' ? 'Best day' : g === 'week' ? 'Best week' : 'Best month'}: ${bucketName(S.bk[bi], g)}, ${money(points[bi].value)}.` : null;
  const legend = [h('span', null, h('i', { class: 'sw' }), win.dates), S.cb && S.bk.length <= 14 ? h('span', null, h('i', { class: 'ds' }), cwName) : null, h('span', null, h('i', { class: 'sb' }), g === 'day' ? 'Best day' : 'Best ' + g)];
  const chart = barChart({ points, axis: short, legend, bestLabel: g === 'day' ? 'Best day' : 'Best ' + g, height: isPhone() ? 220 : 280 });
  const node = h('div', null, withTable(chart, daysTable({ ...ctx, win }, d, g, S, longer)), s.seriesNote ? h('p', { class: 'st7-note' }, s.seriesNote + '.') : null,
    longer ? h('p', { class: 'st7-note' }, 'Showing ' + win.dates + '. The tiles above still read the dates at the top.') : null);
  return { answer, node };
}

/** The day table behind the chart: a row per bucket, sums over sums, the total row = the tiles (on a longer window, the
    total for those dates). */
function daysTable(ctx, d, g, S, longer = false) {
  const t = d.days;
  const sumBy = (rows, k) => rows.reduce((a, r) => a + (okN(r[k]) ? +r[k] : 0), 0);
  const dayRows = t && t.rows ? t.rows : [];
  const rows = S.bk.map(b => {
    const inB = dayRows.filter(r => r.date >= b.from && r.date <= b.to);
    const sales = okN(b.value) ? b.value : sumBy(inB, 'sales'), orders = sumBy(inB, 'orders'), spend = sumBy(inB, 'spend');
    return { name: bucketName(b, g), key: b.key, sales, orders, aov: orders ? sales / orders : null, nc: sumBy(inB, 'newCustomers'), spend: inB.some(r => okN(r.spend)) ? spend : null, mer: spend > 0 ? sales / spend : null };
  });
  const tot = t && t.total ? t.total : {};
  const check = t && t.rows ? addsUp(t.rows, t.total, ['sales', 'orders', 'newCustomers', 'spend']) : { ok: true, off: [] };
  const total = { name: check.ok ? 'Total' : 'Total (see note)', sales: tot.sales, orders: tot.orders, aov: tot.aov, nc: tot.newCustomers, spend: tot.spend, mer: tot.mer };
  return { cols: [
    { key: 'name', label: g === 'day' ? 'Day' : g === 'week' ? 'Week' : 'Month', sort: false },
    { key: 'sales', label: 'Store sales', num: true, fmt: money, keep: true },
    { key: 'orders', label: 'Orders', num: true, fmt: count, keep: true },
    { key: 'aov', label: 'AOV', num: true, fmt: cents },
    { key: 'nc', label: 'New customers', num: true, fmt: count },
    { key: 'spend', label: 'Ad spend', num: true, fmt: money },
    { key: 'mer', label: 'MER', num: true, fmt: ratio },
  ], rows, total, caption: check.ok ? (longer ? 'The total row is the total for ' + ctx.win.dates + ', not the tiles above.' : 'The total row equals the tiles.') : 'The rows do not add up to the total for ' + check.off.map(o => ({ sales: 'store sales', orders: 'orders', newCustomers: 'new customers', spend: 'ad spend' }[o.key])).join(' and ') + (t.spendNote ? ': ' + t.spendNote : '') + '.' };
}

/* ---------- who bought and where: one card, the splits as rows (DESIGN 5i: a card never holds just two numbers) ---------- */
const CH_COLOR = { web: 'var(--direct)', shopify: 'var(--direct)', amazon: 'var(--amz, var(--amazon))', tiktok: 'var(--tts)', tiktok_shop: 'var(--tts)' };
const CH_MIX = [72, 48, 30, 18];
function chColor(id, i) { return CH_COLOR[id] || `color-mix(in oklab, var(--ink) ${CH_MIX[i % CH_MIX.length]}%, var(--surface))`; }

function whoCard(win, nrParts, chParts, channels = null, webOnly = false) {
  const NR = splitParts(nrParts), CH = splitParts(chParts);
  /* audit B-18: a brand whose channel split was not read says so in the card, never a 100% online store bar */
  const unread = channels && channels.unread ? channels.unread : null;
  if (!NR.length && !CH.length) {
    if (!unread) return null;
    const c0 = card({ title: 'Where it sold', sub: 'Which sales channels the orders came through.' });
    c0.append(h('p', { class: 'st7-note' }, unread + '.'));
    return c0;
  }
  /* the channel split counts every channel; store sales at the top may count the online store only, so the line says
     which whole it is a share of and never rounds a channel to 100% while another sold (model.js channelSays) */
  const newP = NR.find(p => p.id === 'new');
  const says = [newP ? Math.round(newP.share * 100) + '% of orders came from new customers.' : null, channelSays(CH, { webOnly })].filter(Boolean).join(' ');
  const c = card({ title: CH.length > 1 ? 'Buyers and channels' : 'New vs returning', sub: CH.length > 1 ? 'Orders from new and returning customers, and sales by the channel they came through.' : 'Orders from new customers against orders from people who bought before.', answer: says || null, cls: 'st7-who',
    how: { text: 'A new customer is someone whose first paying order is in these dates. Returning is everyone else who ordered. Channels are Shopify’s own sales channel on each order, before tax.', limits: 'A guest checkout with a new email counts as a new customer.' } });
  const tip = (p, fmt, label) => ({ label: p.label, value: p.value, color: p.color, tip: { t: p.label, v: fmt(p.value), s: Math.round(p.share * 100) + '% of ' + label } });
  const rows = [NR.length ? { title: 'New or returning, by orders', parts: NR.map(p => tip(p, count, 'orders')), fmt: count, label: 'Orders by new or returning' } : null,
    CH.length > 1 ? { title: 'Where it sold, by sales', parts: CH.map(p => tip(p, money, 'sales')), fmt: money, label: 'Sales by channel' } : null].filter(Boolean);
  const tRows = [...NR.map(p => ({ part: p.label, kind: 'Orders', value: count(p.value), share: p.share })), ...(CH.length > 1 ? CH.map(p => ({ part: p.label, kind: 'Sales', value: money(p.value), share: p.share })) : [])];
  c.append(withTable(splitRows(rows), { cols: [{ key: 'part', label: 'Part', sort: false }, { key: 'kind', label: 'Of', sort: false }, { key: 'value', label: 'Amount', num: true, keep: true, sort: false }, { key: 'share', label: 'Share', num: true, fmt: pct, keep: true, sort: false }], rows: tRows }, { label: 'Who bought' }));
  const scopeNote = webOnly ? ' Store sales at the top count the online store only.' : '';
  if (CH.length > 1 && channels && channels.basis === 'shopify') c.append(h('p', { class: 'st7-note' }, 'Channels: every Shopify order by its sales channel, before tax.' + scopeNote));
  else if (CH.length > 1 && webOnly) c.append(h('p', { class: 'st7-note' }, 'Channels: the online store plus each other channel Triple Whale reads.' + scopeNote));
  else if (unread) c.append(h('p', { class: 'st7-note' }, unread + '.'));
  return c;
}

/* ---------- When people buy: sales by hour ---------- */
function hoursCard(ctx, d) {
  const day = d.hours;
  const one = ctx.win.days === 1;
  const date = day && day.date;
  const title = 'Sales by hour';
  if (!day || !Array.isArray(day.sales) || !day.sales.some(v => okN(v) && v > 0)) {
    const c = card({ title, win: date ? dow(date) + ', ' + md(date) : ctx.win.dates, sub: 'Store sales in each hour of the day, store time.' });
    c.append(stateBox({ kind: 'empty', title: 'No sales by hour for ' + (date ? md(date) : 'this day'), text: (day && day.stateNote) || 'Hourly sales are kept for each day once it has synced.' }));
    return c;
  }
  const spend = Array.isArray(day.spend) ? day.spend : [];
  const points = day.sales.map((v, i) => ({ label: hourTick(i), value: okN(v) ? v : null, next: day.today && day.now != null && i > day.now,
    tip: { t: hourName(i) + ' to ' + hourName((i + 1) % 24), v: okN(v) ? money(v) : 'No sales', s: okN(spend[i]) ? 'Ad spend ' + money(spend[i]) : null } }));
  const real = points.filter(p => okN(p.value) && !p.next);
  const bi = points.reduce((a, p, i) => (!p.next && okN(p.value) && (a < 0 || p.value > points[a].value) ? i : a), -1);
  const total = real.reduce((a, p) => a + p.value, 0);
  const am = points.slice(0, 12).reduce((a, p) => a + (okN(p.value) && !p.next ? p.value : 0), 0);
  const answer = bi >= 0 ? `Busiest hour: ${hourName(bi)} to ${hourName((bi + 1) % 24)}, ${money(points[bi].value)}. ${Math.round((1 - am / (total || 1)) * 100)}% of the day's sales came after noon.` : null;
  const winText = (day.today ? 'Today so far, ' : dow(date) + ', ') + md(date) + (one ? '' : ' (the last day of the range)') + ', store time';
  const c = card({ title, win: winText, sub: 'Store sales in each hour of the day, store time, with the busiest hour marked.', answer });
  const legend = [h('span', null, h('i', { class: 'sw' }), 'Sales in the hour'), h('span', null, h('i', { class: 'sb' }), 'Busiest hour')];
  const chart = barChart({ points, axis: short, legend, bestLabel: '', height: isPhone() ? 200 : 240, labelEvery: isPhone() ? 4 : 3 });
  c.append(withTable(chart, { cols: [{ key: 'h', label: 'Hour', sort: false }, { key: 'v', label: 'Store sales', num: true, fmt: money, keep: true }, { key: 's', label: 'Ad spend', num: true, fmt: money, keep: true }],
    rows: points.map((p, i) => ({ h: hourName(i), v: p.next ? null : p.value, s: okN(spend[i]) ? spend[i] : null })), total: { h: 'Total', v: total, s: spend.reduce((a, v) => a + (okN(v) ? +v : 0), 0) || null } }));
  if (!one) c.append(h('p', { class: 'st7-note' }, 'Pick one day at the top to see any other day by the hour.'));
  return c;
}

/* ---------- the sales breakdown ---------- */
function walkCard(ctx, d) {
  const w = d.walk, s = d.sales;
  const c = card({ title: 'Gross to store sales', sub: 'How gross sales become store sales, line by line: what was taken off and what was added.' });
  if (!w || w.state !== 'ok' || !w.rows.length) { c.append(stateBox({ kind: w && w.state === 'error' ? 'error' : 'empty', title: 'No breakdown for these dates', text: (w && w.stateNote) || 'The store sent no gross sales.' })); return c; }
  const ruleOk = w.equalsStoreSales && okN(s.value) && Math.abs(w.total - s.value) < 0.01;
  const hasPrev = w.rows.some(r => okN(r.prev));
  const disc = w.rows.find(r => r.id === 'discounts'), ref = w.rows.find(r => r.id === 'returns');
  c.append(h('p', { class: 'l7-ans' }, `${money(w.rows[0].value)} gross, less ${disc ? pct(disc.pctOfGross) : '0%'} in discounts and ${ref ? pct(ref.pctOfGross) : '0%'} in refunds, is ${money(w.total)} in store sales.`));
  const rows = w.rows.map(r => ({ label: (r.id === 'gross' ? '' : r.sign < 0 ? 'Less ' : 'Plus ') + r.label.toLowerCase().replace(/^gross/, 'Gross'), value: (r.sign < 0 ? -1 : 1) * (r.value || 0), share: r.pctOfGross, prev: okN(r.prev) ? (r.sign < 0 ? -1 : 1) * r.prev : null, note: r.note || null }));
  rows.forEach(r => { r.label = r.label.charAt(0).toUpperCase() + r.label.slice(1); });
  const signed = v => (okN(v) ? (v < 0 ? '−' : '') + money(Math.abs(v)) : '');
  const cols = [{ key: 'label', label: 'Line', sort: false }, { key: 'value', label: 'Amount', num: true, fmt: signed, keep: true, sort: false }, { key: 'share', label: 'Of gross', num: true, fmt: v => (okN(v) ? pct(v) : ''), keep: true, sort: false },
    hasPrev ? { key: 'prev', label: 'Before', num: true, fmt: signed, sort: false } : null].filter(Boolean);
  c.append(table7({ cols, rows, total: { label: 'Store sales', value: w.total, share: w.totalPctOfGross, prev: hasPrev ? w.prevTotal : null }, density: 'compact' }));
  const notes = [ruleOk ? 'Equals the Store sales number above.' : 'Off from the Store sales number above by ' + money(Math.abs((w.total || 0) - (s.value || 0))) + '.',
    ...w.rows.filter(r => r.note).map(r => r.note), 'Store sales: ' + w.includes, w.compareNote].filter(Boolean).map(t => String(t).replace(/\.?\s*$/, '.'));
  c.append(h('p', { class: 'st7-note' + (ruleOk ? '' : ' off') }, notes.join(' ')));
  return c;
}

/** renderSalesV7(el, ctx, d): appends the page. Shape (DESIGN.md 5i): the glow hero holds the number, the line and the one
    tile row (Orders, AOV, New customers, Store MER); below it cards sized by their data. The day chart goes full width only
    with 30+ points; otherwise it pairs with When people buy, and the who-bought split pairs with the sales breakdown. */
export function renderSalesV7(el, ctx, d) {
  addStore7Css();
  const win = ctx.win;
  const page = h('div', { class: 'l7 st7' });
  page.append(storeAsk('sales'));
  page.append(rise(hero(ctx, d), 0));
  const br = d.orders && d.orders.breakdown && Array.isArray(d.orders.breakdown.rows) ? d.orders.breakdown.rows.filter(r => r.id === 'new' || r.id === 'returning') : [];
  const nrParts = br.map(r => ({ id: r.id, label: r.id === 'new' ? 'New customers' : 'Returning customers', value: r.value, color: r.id === 'new' ? 'color-mix(in oklab, var(--ink) 72%, var(--surface))' : 'color-mix(in oklab, var(--ink) 30%, var(--surface))' }));
  const chParts = d.channels && d.channels.show ? d.channels.rows.map((r, i) => ({ id: r.id, label: r.label, value: r.sales, color: chColor(r.id, i) })) : [];
  const split = [whoCard(win, nrParts, chParts, d.channels, !!scopeOf(d.sales).webOnly)].filter(Boolean);
  const day = win.days > 1 ? byDayCard(ctx, d) : null;
  const grid = h('div', { class: 'st7-grid' });
  const put = (node, w) => { if (node) { node.className += ' ' + ('st7-w' + w); grid.append(node); } };
  const col = (w, ...kids) => { const k = kids.filter(Boolean); if (!k.length) return null; const c = h('div', { class: 'st7-col st7-w' + w }, ...k); grid.append(c); return c; };
  /* audit B-20: Sales by hour only when one day is picked (hours are kept per day; a range used to show its last day) */
  if (day) {
    put(day, 12);
    col(5, ...split);
    put(walkCard(ctx, d), split.length ? 7 : 12);
  } else {
    put(hoursCard(ctx, d), 7);
    col(5, ...split, walkCard(ctx, d));
  }
  page.append(grid);
  el.append(page);
}
