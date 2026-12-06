/* Store > Sales on the v7 design system (profit/DESIGN.md, kit/V7-PARTS.md). Drawn by sales.js render() when
   html[data-look="v7"] is on; the old look never runs a line of it. Cole's Dec 1 walk: "decent but unclear what to look
   at; sales-by-day table weird". Benchmark: Triple Whale's Summary and its sales pop-up.

   Top to bottom:
     hero      Store sales (the one big number, its change), the plain sentence (model.js salesSentence), the line
               against the compare period, and the one tile row: Orders, AOV, New customers, Store MER
     by day    Store sales as bars by day (week or month on a long range), the period before as a dashed outline.
               Its table view IS the day table (orders, AOV, new customers, ad spend, MER), with a total row that equals
               the tiles (layout.js addsUp says so when it does not)
     parts     Orders and AOV as two lines against the compare period, side by side (store sales = orders x AOV)
     who       new and returning orders as one split bar; the sales channels as one when Amazon or TikTok Shop sold
     hours     When people buy: sales by hour as bars, the busiest hour in ember (one day: that day; a range: its last day)
     walk      the sales breakdown, gross sales to store sales, checked against the tile (the Refunds row carries the
               cancelled orders line)
   Every chart carries its table view. Every number comes from salesRead (metrics.js); nothing here works one out
   beyond shares of a whole and sums over sums per bucket. */

import { h } from '../../kit/v7-dom.js';
import { card, fig, heroPanel, heroLine, barChart, lineChart, stackBar, table7, withTable, stateBox, tile, stateChip, rise } from '../../kit/v7.js';
import { addsUp } from '../../kit/layout.js';
import { scopeOf } from '../../metrics.js';
import { salesSentence, splitParts } from './model.js';
import { okN, money, cents, count, pct, ratio, short, shortCount, metricTile, changeChip, cmpWords, grainOf, grainWord, seriesAt, ratioAt, bucketName, bucketTick, isPhone, srcKey, openMetric } from './v7parts.js';
import { addStore7Css } from './style7.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
const dow = d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00Z').getUTCDay()];
const hourName = n => (n === 0 ? '12 AM' : n < 12 ? n + ' AM' : n === 12 ? '12 PM' : n - 12 + ' PM');
const hourTick = n => (n === 0 ? '12a' : n < 12 ? n + 'a' : n === 12 ? '12p' : n - 12 + 'p');

/* ---------- the hero: the number, the sentence, the line, the one tile row ---------- */
function hero(ctx, d) {
  const win = ctx.win, s = d.sales, kind = ctx.compare;
  const cw = s.compare && s.compare.window ? s.compare.window : null;
  const say = salesSentence(d, win, { money, count });
  const head = h('div', { class: 'l7-card-h' }, h('h2', null, 'Store sales'), h('span', { class: 'l7-win' }, win.dates));
  const big = h('div', { class: 'l7-hero-n' }, fig(s.value, money, { cls: 'l7-hn', label: 'Store sales' }), changeChip(s.compare && s.compare.deltaPct, kind));
  const sayEl = say ? h('p', { class: 'st7-say' }, say) : null;
  let line = null;
  const cur = (s.series || []).map(p => ({ label: dow(p.date) + ', ' + md(p.date), value: p.value }));
  const prev = (s.compareSeries || []).map(p => ({ label: md(p.date), value: p.value }));
  if (cur.length > 1) line = h('div', { class: 'l7-hero-line' }, heroLine({ cur, prev, fmt: money, axis: short, from: md(win.from), to: md(win.to),
    legend: [win.dates, cw ? cw.dates : ''] }));
  const mer = d.mer || {};
  const scoped = scopeOf(s).id !== 'all' && Array.isArray(s.channelsIncluded) && s.channelsIncluded.length > 0;
  const merTile = tile({ label: scoped ? 'MER incl. ' + s.channelsIncluded.join(' and ') : 'Store MER', value: okN(mer.value) ? mer.value : null, fmt: ratio, src: null, cls: 'l7-hstat',
    sub: h('div', { class: 'l7-wn' }, okN(d.spend && d.spend.value) ? 'On ' + money(d.spend.value) + ' of ad spend' : 'Ad spend not in yet'),
    onClick: () => openMetric({ ...mer, label: 'Store MER', format: 'ratio' }, win, { extra: [['Store sales', money(s.value)], ['Ad spend, every platform', money(d.spend && d.spend.value)]], text: 'Online store sales over all ad spend.' }) });
  const stats = h('div', { class: 'l7-hstats' }, metricTile(d.orders, win, { kind, cls: 'l7-hstat' }), metricTile(d.aov, win, { kind, cls: 'l7-hstat' }), metricTile(d.nc, win, { kind, cls: 'l7-hstat' }), merTile);
  return heroPanel({ label: 'Store sales, ' + win.dates, kids: [head, big, sayEl, line, stats, h('p', { class: 'st7-scope' }, 'Store sales: ' + scopeOf(s).label)] });
}

/* ---------- Store sales by day (week, month): bars against the period before, the table view is the day table ---------- */
function byDayCard(ctx, d) {
  const win = ctx.win, s = d.sales;
  const g = grainOf(win.days);
  const S = seriesAt(s, g, win);
  if (!S.bk.length) {
    const c = card({ title: 'Store sales by ' + grainWord(g), win: win.dates });
    c.append(stateBox({ kind: s.state === 'error' ? 'error' : 'empty', title: s.state === 'error' ? 'Store sales did not load' : 'No days in yet', text: s.stateNote || 'Nothing was read for these dates.' }));
    return c;
  }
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
  const c = card({ title: 'Store sales by ' + grainWord(g), win: win.dates, answer, cls: 'st7-main' });
  c.append(withTable(chart, daysTable(ctx, d, g, S)));
  if (s.seriesNote) c.append(h('p', { class: 'st7-note' }, s.seriesNote + '.'));
  return c;
}

/** The day table behind the chart: a row per bucket, sums over sums, the total row = the tiles. */
function daysTable(ctx, d, g, S) {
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
  ], rows, total, caption: check.ok ? 'The total row equals the tiles.' : 'The rows do not add up to the total for ' + check.off.map(o => ({ sales: 'store sales', orders: 'orders', newCustomers: 'new customers', spend: 'ad spend' }[o.key])).join(' and ') + (t.spendNote ? ': ' + t.spendNote : '') + '.' };
}

/* ---------- Orders and AOV, side by side ---------- */
function partCard(ctx, m, B, fmt, axis, title) {
  if (!B.bk.length || !B.bk.some(b => okN(b.value))) return null;
  const g = grainOf(ctx.win.days);
  const cur = B.bk.map(b => ({ label: bucketName(b, g), value: okN(b.value) ? +b.value : null }));
  const prev = B.cb ? B.bk.map((_, i) => ({ label: B.cb[i] ? bucketName(B.cb[i], g) : '', value: B.cb[i] && okN(B.cb[i].value) ? +B.cb[i].value : null })) : [];
  const c = card({ title, win: ctx.win.dates, cls: 'st7-half' });
  c.append(h('div', { class: 'st7-fig' }, fig(m.value, fmt, { cls: 'st7-figN', label: m.label }), changeChip(m.compare && m.compare.deltaPct, ctx.compare)));
  const chart = lineChart({ cur, prev: prev.some(p => okN(p.value)) ? prev : [], fmt, axis, from: cur[0] ? cur[0].label : '', to: cur.length ? cur[cur.length - 1].label : '', legend: [ctx.win.dates, B.cw ? B.cw.dates : ''] });
  c.append(withTable(chart, { cols: [{ key: 'label', label: grainWord(g) === 'day' ? 'Day' : 'Bucket', sort: false }, { key: 'value', label: m.label, num: true, fmt, keep: true }, B.cb ? { key: 'prev', label: B.cw.dates, num: true, fmt } : null].filter(Boolean),
    rows: cur.map((p, i) => ({ label: p.label, value: p.value, prev: prev[i] ? prev[i].value : null })) }));
  return c;
}

/* ---------- who bought and where ---------- */
function splitCard(title, win, parts, fmt, label, answer) {
  const P = splitParts(parts);
  if (!P.length) return null;
  const sum = P.reduce((a, p) => a + p.value, 0);
  const c = card({ title, win: win.dates, answer, cls: 'st7-half' });
  c.append(withTable(stackBar({ parts: P.map(p => ({ label: p.label, value: p.value, color: p.color, tip: { t: p.label, v: fmt(p.value), s: Math.round(p.share * 100) + '% of ' + label } })), fmt, label }),
    { cols: [{ key: 'label', label: 'Part', sort: false }, { key: 'value', label: 'Amount', num: true, fmt, keep: true }, { key: 'share', label: 'Share', num: true, fmt: pct, keep: true }], rows: P.map(p => ({ label: p.label, value: p.value, share: p.share })), total: { label: 'Total', value: sum, share: 1 } }));
  return c;
}

/* ---------- When people buy: sales by hour ---------- */
function hoursCard(ctx, d) {
  const day = d.hours;
  const one = ctx.win.days === 1;
  const date = day && day.date;
  const title = 'When people buy';
  if (!day || !Array.isArray(day.sales) || !day.sales.some(v => okN(v) && v > 0)) {
    const c = card({ title, win: date ? dow(date) + ', ' + md(date) : ctx.win.dates });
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
  const c = card({ title, win: winText, answer });
  const legend = [h('span', null, h('i', { class: 'sw' }), 'Sales in the hour'), h('span', null, h('i', { class: 'sb' }), 'Busiest hour')];
  const chart = barChart({ points, axis: short, legend, bestLabel: isPhone() ? '' : 'Busiest', height: isPhone() ? 200 : 240, labelEvery: isPhone() ? 4 : 3 });
  c.append(withTable(chart, { cols: [{ key: 'h', label: 'Hour', sort: false }, { key: 'v', label: 'Store sales', num: true, fmt: money, keep: true }, { key: 's', label: 'Ad spend', num: true, fmt: money, keep: true }],
    rows: points.map((p, i) => ({ h: hourName(i), v: p.next ? null : p.value, s: okN(spend[i]) ? spend[i] : null })), total: { h: 'Total', v: total, s: spend.reduce((a, v) => a + (okN(v) ? +v : 0), 0) || null } }));
  if (!one) c.append(h('p', { class: 'st7-note' }, 'Pick one day at the top to see any other day by the hour.'));
  return c;
}

/* ---------- the sales breakdown ---------- */
function walkCard(ctx, d) {
  const w = d.walk, s = d.sales;
  const c = card({ title: 'From gross sales to store sales', win: ctx.win.dates });
  if (!w || w.state !== 'ok' || !w.rows.length) { c.append(stateBox({ kind: w && w.state === 'error' ? 'error' : 'empty', title: 'No breakdown for these dates', text: (w && w.stateNote) || 'The store read sent no gross sales.' })); return c; }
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

/** Online store sales by day from the AOV and orders series (both the online store's). */
const onlineSales = (aov, orders) => { const o = new Map((orders || []).map(p => [p.date || p.label, p.value])); return (aov || []).map(p => { const n = o.get(p.date || p.label); return { date: p.date || p.label, value: okN(p.value) && okN(n) ? +p.value * +n : null }; }); };

/** renderSalesV7(el, ctx, d): appends the page. */
export function renderSalesV7(el, ctx, d) {
  addStore7Css();
  const win = ctx.win, s = d.sales;
  const page = h('div', { class: 'l7 st7' });
  page.append(rise(hero(ctx, d), 0));
  const rows = h('div', { class: 'l7-rows' });
  if (win.days > 1) rows.append(byDayCard(ctx, d));
  /* orders and AOV are the online store's: the equation holds only when Store sales is the online store alone */
  if (win.days > 1) {
    const g = grainOf(win.days);
    /* with Amazon or TikTok Shop inside Store sales, orders and AOV stay the online store's: the AOV buckets then
       weigh each day's AOV by its orders (online sales = AOV x orders), never Store sales over online orders */
    const mixed = Array.isArray(s.channelsIncluded) && s.channelsIncluded.length > 0;
    const online = mixed ? { ...s, series: onlineSales(d.aov.series, d.orders.series), compareSeries: d.aov.compareSeries && d.orders.compareSeries ? onlineSales(d.aov.compareSeries, d.orders.compareSeries) : null } : s;
    const o = partCard(ctx, d.orders, seriesAt(d.orders, g, win), count, shortCount, mixed ? 'Orders, online store only' : 'Orders');
    const a = partCard(ctx, d.aov, ratioAt(online, d.orders, g, win), cents, short, mixed ? 'AOV, online store only' : 'AOV');
    [o, a].filter(Boolean).forEach(x => rows.append(x));
  }
  const br = d.orders && d.orders.breakdown && Array.isArray(d.orders.breakdown.rows) ? d.orders.breakdown.rows.filter(r => r.id === 'new' || r.id === 'returning') : [];
  const nrParts = br.map(r => ({ id: r.id, label: r.id === 'new' ? 'New customers' : 'Returning customers', value: r.value, color: r.id === 'new' ? 'color-mix(in oklab, var(--ink) 72%, var(--surface))' : 'color-mix(in oklab, var(--ink) 30%, var(--surface))' }));
  const newP = splitParts(nrParts).find(p => p.id === 'new');
  const nr = splitCard('Who bought: new or returning', win, nrParts, count, 'orders', newP ? Math.round(newP.share * 100) + '% of orders came from new customers.' : null);
  const chParts = d.channels && d.channels.show ? d.channels.rows.map(r => ({ id: r.id, label: r.label, value: r.sales, color: r.id === 'amazon' ? 'var(--amz, var(--amazon))' : r.id === 'tiktok' ? 'var(--tts)' : 'var(--direct)' })) : [];
  const ch = splitCard('Where it sold', win, chParts, money, 'sales', null);
  if (nr || ch) rows.append(h('div', { class: 'st7-pair' + (nr && ch ? '' : ' one') }, nr, ch));
  rows.append(hoursCard(ctx, d));
  rows.append(walkCard(ctx, d));
  page.append(rows);
  el.append(page);
}
