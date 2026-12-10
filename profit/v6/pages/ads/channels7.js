/* Ads > All channels on the v7 design system (DESIGN.md, 2026-12-05). channels.js loads; this draws.
   Chart first (the page had none): one line per paid platform, sales credited by the picked model (Triple Whale), or
   each platform's own spend, by day / week / month, with its table view. Then every source, paid and unpaid, as one
   table7: the platform's own count beside Triple Whale's ("Meta says"), a total row. A paid row opens its tab, email
   opens Email, any other unpaid row opens a sheet of its newest orders. Read only. */

import { h } from '../../kit.js';
import { card, table7, withTable, channelLines, seg, stateBox, nameCell, sheet7, skeleton7, byState, trendControl } from '../../kit/v7.js';
import { windowFor, trendChoice, setTrend, trendWindow } from '../../window.js';
import { channelSeries, paidOf } from './channels.js';
import { channelOrders } from '../../metrics.js';
import { pointName } from '../../kit.js';
import { root, mark, moneyOf, ratio, count, short, okN, div, creditBy, winText, grainFor, bucket, bucketLabel, grainWord, md } from './ads7.js';

const COLOR = { meta: 'var(--meta)', google: 'var(--google)', tiktok: 'var(--tiktok-c)', amazon: 'var(--amz)', klaviyo: 'var(--email)', attentive: 'var(--email)' };
const plain = v => (v == null ? null : +v);

/** Paid platforms as chart series: [{ id, label, color, rows: [{ date, sales, spend }] }] -> buckets on one set of labels. Pure. */
export function chartSeries(plats = [], days = 30, grain = null) {
  const g = grain || grainFor(days);
  const dates = [...new Set(plats.flatMap(p => p.rows.map(r => r.date)))].sort();
  const base = dates.map(date => ({ date }));
  const labels = bucket(base, g, []).map(b => (g === 'day' ? md(b.from) : bucketLabel(b, g).replace('Week of ', '')));
  const full = bucket(base, g, []).map(b => bucketLabel(b, g));
  const series = plats.map(p => {
    const by = new Map(p.rows.map(r => [r.date, r]));
    const b = bucket(dates.map(date => ({ date, sales: plain((by.get(date) || {}).sales), spend: plain((by.get(date) || {}).spend) })), g, ['sales', 'spend']);
    return { id: p.id, label: p.label, color: COLOR[p.id] || 'var(--ink-3)', sales: b.map(x => x.sales || 0), spend: b.map(x => x.spend || 0) };
  });
  return { g, labels, full, series };
}

export function renderChannels7(el, ctx, d) {
  const t = d.t, brand = ctx.brand, win = ctx.win, model = ctx.attribution;
  const cur = t.currency || brand.currency || 'USD', money = moneyOf(cur), credit = creditBy(model);
  const page = root('l7-ch7');
  el.append(page);
  ctx.setHead({ title: 'Ads', asOf: t.asOf, sources: [{ id: 'meta', name: 'Each ad platform (spend)', asOf: t.asOf ? Date.parse(t.asOf) : null, state: t.state },
    { id: 'triple_whale', name: 'Triple Whale (results)', asOf: t.asOf ? Date.parse(t.asOf) : null, state: t.state }] });
  if (t.state === 'error') { page.append(stateBox({ kind: 'error', title: 'All channels did not load', text: String(t.stateNote || '') })); return; }
  if (!t.rows.length) { page.append(stateBox({ kind: 'empty', title: 'No channel had spend or sales from ' + win.dates })); return; }

  /* ---- the chart ---- */
  /* the over time window (DESIGN 5o): Match the dates draws the page's own read; a longer span reads the same
     platforms again for its own dates (channelSeries), kept per span */
  let trendPick = trendChoice();
  const longer = new Map();
  const readLonger = span => {
    const key = span.from + '/' + span.to;
    if (!longer.has(key)) {
      const w = windowFor(brand, { preset: 'custom', from: span.from, to: span.to });
      /* every platform failing is an error (Try again), never an empty chart; the page's own load keeps swallowing */
      const p = channelSeries(brand, w, model, paidOf(t)).then(all => {
        if (all.length && all.every(x => x.failed)) throw new Error(all[0].note || 'The ad platforms did not answer.');
        return all.filter(x => !x.failed);
      });
      p.catch(() => longer.delete(key)); longer.set(key, p);
    }
    return longer.get(key);
  };
  const plats = (d.series || []).filter(p => p.rows.length);
  const span0 = trendWindow(win, trendPick);
  let cs = chartSeries(plats, win.days || 30, span0 ? span0.grain : null), shown = span0 && !span0.matched ? null : 'match';
  let metric = 'sales';
  /* the answer reads the same numbers as the table under it (allChannels), so the two never disagree; on a longer
     span it reads the chart's own sums */
  const paidRows = t.rows.filter(r => r.kind === 'paid');
  const answerFor = k => {
    const tt = shown === 'match' ? paidRows.map(r => ({ s: { label: r.label }, v: +r[k === 'sales' ? 'twSales' : 'spend'] || 0 }))
      : cs.series.map(s => ({ s: { label: s.label }, v: s[k].reduce((a, x) => a + (+x || 0), 0) }));
    tt.sort((a, b) => b.v - a.v);
    if (!tt.length || !tt[0].v) return 'No paid channel ' + (k === 'sales' ? 'was credited with sales.' : 'spent.');
    const sum = tt.reduce((a, x) => a + x.v, 0);
    return tt[0].s.label + ' ' + (k === 'sales' ? 'brought the most sales' : 'took the most spend') + ', ' + money(tt[0].v) + ' of ' + money(sum) + (shown === 'match' ? '' : ' across the channels charted') + ' (' + Math.round((tt[0].v / sum) * 100) + '%).'; };
  const pick = seg({ label: 'Show', value: 'sales', items: [{ id: 'sales', label: 'Sales' }, { id: 'spend', label: 'Spend' }], onChange: v => { metric = v; if (!pending) draw(); } });
  let pending = false;
  const cc = card({ title: 'Ad sales by channel, by ' + grainWord(cs.g), win: span0 && !span0.matched ? span0.label : winText(win), sub: 'Each paid channel’s credited sales, or its spend, over time. One line per channel. The chart can reach further back than the dates at the top.', answer: answerFor('sales'), head: pick });
  const title = cc.querySelector('.l7-card-h h2'), answer = cc.querySelector('.l7-ans'), pill = cc.querySelector('.l7-win');
  const slot = h('div');
  let label = span0 && !span0.matched ? span0.label : winText(win);
  const draw = () => {
    if (pill) pill.textContent = label;
    pick.hidden = !cs.series.length;
    if (answer) answer.hidden = false;
    if (!cs.series.length) { slot.replaceChildren(stateBox({ kind: 'empty', title: 'No paid channel ran in ' + label })); return; }
    const k = metric;
    const series = cs.series.map(s => ({ label: s.label, color: s.color, values: s[k] }));
    const tbl = { cols: [{ key: 'k', label: cs.g === 'day' ? 'Day' : cs.g === 'week' ? 'Week' : 'Month', sort: false }, ...cs.series.map((s, j) => ({ key: 's' + j, label: s.label, num: true, fmt: money }))],
      rows: cs.full.map((l, i) => Object.fromEntries([['k', l], ...cs.series.map((s, j) => ['s' + j, s[k][i]])])) };
    slot.replaceChildren(withTable(channelLines({ series, labels: cs.labels, fmt: money, axis: short, label: (k === 'sales' ? 'Sales' : 'Spend') + ' by channel', height: 300 }), tbl));
    if (title) title.textContent = (k === 'sales' ? 'Ad sales' : 'Ad spend') + ' by channel, by ' + grainWord(cs.g);
    if (answer) answer.textContent = answerFor(k);
  };
  let ticket = 0;
  const repaint = () => {
    const my = ++ticket;
    const span = trendWindow(win, trendPick);
    pending = false;
    if (!span || span.matched) { cs = chartSeries(plats, win.days || 30, span ? span.grain : null); shown = 'match'; label = winText(win); draw(); return; }
    pending = true;
    if (answer) answer.hidden = true;
    if (pill) pill.textContent = span.label;
    slot.replaceChildren(h('p', { class: 'l7-note', 'aria-live': 'polite' }, 'Reading channel sales and spend for ' + span.label + '.'), skeleton7('line'));
    readLonger(span).then(all => { if (my !== ticket) return; pending = false; cs = chartSeries(all.filter(p => p.rows.length), span.days, span.grain); shown = span.span; label = span.label; draw(); },
      e => { if (my === ticket) { pick.hidden = true; slot.replaceChildren(stateBox({ kind: 'error', title: 'The longer window did not load', text: (e && e.message) || 'Try again in a moment.', action: 'Try again', onAction: repaint })); } });
  };
  const ctl = trendControl({ value: trendPick, onChange: v => { trendPick = setTrend(v); repaint(); } });
  cc.append(h('div', { class: 'l7-twrap' }, ctl, byState(() => { if (shown === 'match') draw(); else { cs = { g: 'day', labels: [], full: [], series: [] }; repaint(); } return slot; }, { loading: () => skeleton7('bars') })),
    h('p', { class: 'l7-note' }, 'Sales: ' + credit + '. Spend: each platform’s own.' + (d.seriesNote ? ' ' + d.seriesNote : '')));
  page.append(cc);

  /* ---- every source ---- */
  const rows = t.rows.map(r => ({ ...r, name: r.label }));
  const why = (r, k) => (r.why && r.why[k]) || null;
  const dash = (r, k) => h('span', { class: 'l7-dash', title: why(r, k) || 'Does not apply', 'aria-label': why(r, k) || 'Does not apply' }, '-');
  const m = (k, f) => (v, r) => (v == null ? dash(r, k) : f(v));
  const says = (r) => (r.platformPurchases == null ? dash(r, 'platformPurchases') : count(r.platformPurchases));
  const best = rows.filter(r => r.kind === 'paid' && okN(r.roas)).sort((a, b) => b.roas - a.roas)[0];
  const top = rows.slice().sort((a, b) => (b.twSales || 0) - (a.twSales || 0))[0];
  const tc = card({ title: 'Every source', win: winText(win), sub: 'Every place an order came from, paid or not, with its spend, credited sales and what each sale cost.',
    how: { text: 'Sales, orders, ROAS, CPA and AOV are the credit from ' + credit + ': each order counts once, for the touch the model picks. Spend, cost per 1,000 views (CPM) and cost per click (CPC) are each platform’s own. Orders, platform says is the platform’s own count, shown beside the credit so the gap is easy to see.', limits: ['Unpaid sources (email, organic, direct) need the Last click model, and Triple Whale keeps their order touches for 92 days at most.', 'A platform usually claims more orders than it gets credit for, since it counts people who saw an ad and bought later.'] },
    answer: (top && top.twSales ? top.label + ' got credit for the most sales, ' + money(top.twSales) + '.' : '') + (best ? ' ' + (best.id === (top && top.id) ? 'It also' : best.label) + ' had the best ROAS, ' + ratio(best.roas) + '.' : '') });
  const tot = t.total ? { ...t.total, name: 'Total', platformPurchases: t.total.platformPurchases } : null;
  tc.append(table7({ rows, total: tot, sortKey: 'twSales',
    onRow: r => openRow(r, ctx, win, money),
    cols: [
      { key: 'name', label: 'Source', fmt: (v, r) => (r.name === 'Total' ? 'Total' : nameCell({ mark: r.logo ? mark(r.logo) : null, color: r.logo ? null : COLOR[r.id] || 'var(--muted)', label: r.label, sub: r.kind === 'paid' ? 'Paid ads' : 'No paid click' })), title: r => r.label },
      { key: 'spend', label: 'Spend', num: true, fmt: m('spend', money) },
      { key: 'twSales', label: 'Sales', num: true, fmt: m('twSales', money), keep: true, shade: 'high' },
      { key: 'twPurchases', label: 'Orders', num: true, fmt: m('twPurchases', count) },
      { key: 'roas', label: 'ROAS', num: true, fmt: m('roas', v => (best && v === best.roas ? h('span', { class: 'l7-hotn', title: 'The best ROAS' }, ratio(v)) : ratio(v))), keep: true, shade: 'high' },
      { key: 'cpa', label: 'CPA', num: true, fmt: m('cpa', money), shade: 'low' },
      { key: 'aov', label: 'AOV', num: true, fmt: m('aov', money) },
      { key: 'platformPurchases', label: 'Orders, platform says', num: true, fmt: (v, r) => says(r) },
      { key: 'cpm', label: 'CPM', num: true, fmt: m('cpm', money) },
      { key: 'cpc', label: 'CPC', num: true, fmt: m('cpc', money) }] }),
  h('p', { class: 'l7-note' }, ['Sales, Orders, ROAS, CPA and AOV: ' + credit + '. Spend, CPM, CPC and Orders, platform says: each platform’s own.',
    !t.lastClick ? 'Unpaid sources need Last click.' : null, cutNote(t.cut), ...(t.notes || [])].filter(Boolean).join(' ')));
  page.append(tc);
}

function cutNote(cut) {
  if (!cut) return null;
  if (!cut.from) return 'No unpaid sources for these dates. Triple Whale’s order touches don’t go back this far yet.';
  return 'Unpaid sources from ' + pointName(cut.from) + (cut.why === 'days' ? ' (92 days at most).' : ', the first day Triple Whale has order touches for.');
}

/** A row opens where its detail lives. */
function openRow(r, ctx, win, money) {
  if (r.name === 'Total') return;
  const slug = encodeURIComponent(ctx.brand.slug || ctx.brand.id);
  if (r.kind === 'paid' && r.tab) { location.hash = `#/brand/${slug}/ads/${r.tab}`; return; }
  if (r.page === 'email') { location.hash = `#/brand/${slug}/email/overview`; return; }
  if (r.kind !== 'unpaid') return;
  const body = h('div', null, skeleton7('rows', { n: 6 }));
  sheet7({ title: r.label + ': newest orders', body });
  channelOrders(ctx.brand, win, r.id).then(o => {
    if (o.state !== 'ok') { body.replaceChildren(stateBox({ kind: 'error', title: 'Orders did not load', text: String(o.stateNote || '') })); return; }
    if (!o.list.length) { body.replaceChildren(stateBox({ kind: 'empty', title: 'No orders from ' + r.label + ' in these dates' })); return; }
    body.replaceChildren(
      h('p', { class: 'l7-note' }, win.dates + '. Orders with no paid ad click, Triple Whale.'),
      table7({ density: 'compact', rows: o.list.map((x, i) => ({ i, day: x.date, who: x.new == null ? 'Not known' : x.new ? 'New' : 'Returning', total: x.total })), sortKey: 'day',
        cols: [{ key: 'day', label: 'Day', fmt: v => pointName(v) }, { key: 'who', label: 'Customer', keep: true }, { key: 'total', label: 'Order total', num: true, fmt: money, keep: true }] }),
      h('p', { class: 'l7-note' }, o.list.length >= 100 ? 'The newest 100 orders.' : o.list.length + ' orders.'));
  });
}
