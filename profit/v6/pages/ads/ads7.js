/* Ads pages on the v7 design system (profit/DESIGN.md, 2026-12-05): the parts the Google, TikTok, All channels and
   Orders pages share. Only kit/v7.js parts; no CSS of its own. Ads > Meta is another session's and does not use this.
   Numbers: attributed figures (sales, orders, ROAS, CPA) are Triple Whale by the picked model; spend and delivery are
   each platform's own. A platform's own count is only ever shown beside ours, named ("Google says"). */

import { h, ic, svgNode } from '../../kit.js';
import { numText } from '../../kit/number.js';
import { sourceLogo } from '../../icons.js';
import { modelOf, modelLabel } from '../../sources.js';
import { card, tile, fig, stateChip, heroPanel, heroLine, glass, barChart, withTable, metricPop, stateBox, trendControl } from '../../kit/v7.js';
import { windowFor, trendChoice, setTrend, trendWindow } from '../../window.js';
import { platformSpend, creditedSales } from '../../metrics.js';

/* ---------- numbers (one rule: $1,000 and up without cents, ratios two decimals) ---------- */
export const okN = v => v != null && v !== '' && isFinite(+v);
export const moneyOf = cur => v => (!okN(v) ? 'No data' : Math.abs(+v) >= 100 ? numText(Math.round(+v), 'money', { cur }).replace(/\.00$/, '') : numText(+v, 'money', { cur }));
export const ratio = v => (!okN(v) ? 'No data' : numText(+v, 'ratio'));
export const count = v => (!okN(v) ? 'No data' : Math.round(+v).toLocaleString('en-US'));
export const pct = v => (!okN(v) ? 'No data' : (+v * 100).toFixed(+v < 0.1 ? 2 : 1) + '%');
export const short = v => (v >= 1e6 ? '$' + (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : '$' + Math.round(v));
export const div = (a, b) => (okN(a) && okN(b) && +b ? +a / +b : null);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
export const dow = d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00Z').getUTCDay()];
export const winText = w => (!w ? '' : !w.label || w.label === w.dates ? w.dates || '' : w.label);

/** The platform's real mark (DESIGN 7: logo glyph plus the name). */
export const mark = id => (id ? svgNode(sourceLogo(id, 16)) : null);

/** Who gave the credit, in words: "Triple Whale last click" for a Triple Whale model, else the model's label. */
export function creditBy(id) { const m = modelOf(id); if (m && m.lc) return m.label; return m && m.tw ? 'Triple Whale ' + String(m.label).toLowerCase() : modelLabel(id); }
/** The badge id for the credit: 'tw' for Triple Whale models, else the platform's. */
export const creditSrc = (id, platform) => { const m = modelOf(id); return !m || m.tw || m.lc ? 'tw' : platform; };

/* ---------- buckets: the bar follows the range (DESIGN 5b) ---------- */
export const grainFor = days => (days <= 60 ? 'day' : days <= 366 ? 'week' : 'month');
/** Sum day rows [{ date, ...keys }] into the grain. Keys are summed; a bucket keeps its first and last date. */
export function bucket(rows, grain, keys) {
  if (grain === 'day') return rows.map(r => ({ ...r, from: r.date, to: r.date }));
  const out = [];
  for (const r of rows) {
    const d = new Date(r.date + 'T12:00:00Z');
    let k;
    if (grain === 'week') { const m = new Date(d); m.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); k = m.toISOString().slice(0, 10); } else k = r.date.slice(0, 7);
    const last = out[out.length - 1];
    if (last && last.k === k) { keys.forEach(x => { if (okN(r[x])) last[x] = (last[x] || 0) + +r[x]; }); last.to = r.date; }
    else out.push({ k, date: r.date, from: r.date, to: r.date, ...Object.fromEntries(keys.map(x => [x, okN(r[x]) ? +r[x] : null])) });
  }
  return out;
}
export const bucketLabel = (b, grain) => (grain === 'day' ? md(b.from) : grain === 'week' ? 'Week of ' + md(b.from) : MON[+b.from.slice(5, 7) - 1] + ' ' + b.from.slice(0, 4));
export const grainWord = g => (g === 'week' ? 'week' : g === 'month' ? 'month' : 'day');

/** Day rows from a spend series and a sales series (both [{ date, value }]). */
export function dayRows(spendSeries = [], salesSeries = []) {
  const m = new Map();
  (spendSeries || []).forEach(p => m.set(p.date, { date: p.date, spend: okN(p.value) ? +p.value : null, sales: null }));
  (salesSeries || []).forEach(p => { const r = m.get(p.date) || { date: p.date, spend: null, sales: null }; r.sales = okN(p.value) ? +p.value : null; m.set(p.date, r); });
  return [...m.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/* ---------- the page frame ---------- */
export const root = cls => h('div', { class: 'l7 l7-page l7-ads7' + (cls ? ' ' + cls : '') });

/** The hero (once per page): the platform's credited sales, the change, the line against the period before, three
    stat tiles (the page's one KPI row) and the ROAS glass against the platform goal. */
export function platformHero({ name, logo, win, cmpName, sales, spend, roasV, goal, orders, cpaV, goalCpa, cur, model, platform, onOpen }) {
  const money = moneyOf(cur);
  const head = h('div', { class: 'l7-card-h' }, h('h2', null, h('span', { class: 'l7-nm' }, h('span', { class: 'l7-nm-m', 'aria-hidden': 'true' }, mark(logo)), h('span', null, name + ' sales'))), h('span', { class: 'l7-win' }, winText(win)));
  const dp = sales.compare && sales.compare.deltaPct != null ? sales.compare.deltaPct : null;
  const big = h('div', { class: 'l7-hero-n' }, sales.state === 'error' ? h('span', { class: 'l7-num l7-hn' }, 'No data') : fig(sales.value, money, { cls: 'l7-hn' }),
    dp != null && cmpName ? stateChip(dp >= 0 ? 'good' : 'bad', (dp >= 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(dp * 100)) + '% vs ' + cmpName) : null);
  const curS = (sales.series || []).map(p => ({ label: dow(p.date) + ', ' + md(p.date), value: p.value, tip: { t: dow(p.date) + ', ' + md(p.date), v: money(p.value), s: name + ' sales, ' + creditBy(model) } }));
  const prevS = (sales.compareSeries || []).map(p => ({ label: md(p.date), value: p.value }));
  const line = h('div', { class: 'l7-hero-line' }, curS.length > 1
    ? heroLine({ cur: curS, prev: cmpName ? prevS : [], fmt: money, axis: short, from: md(win.from), to: md(win.to), legend: [winText(win), cmpName ? 'The ' + cmpName : ''] })
    : h('p', { class: 'l7-hero-one' }, win.days === 1 ? 'One day has no line to draw. Pick a longer range.' : 'No day by day for these dates yet.'));
  const credit = 'Credit: ' + creditBy(model);
  const src = creditSrc(model, platform);
  const stat = (label, v, fmt, sub, s, pop) => tile({ label, value: v, fmt, src: s, sub: sub ? h('div', { class: 'l7-wn' }, sub) : null, cls: 'l7-hstat', onClick: () => onOpen(pop) });
  const cpaWord = okN(goalCpa) && okN(cpaV) ? (+cpaV <= +goalCpa ? 'On goal ' : 'Over goal ') + money(goalCpa) : null;
  const stats = h('div', { class: 'l7-hstats' },
    stat('Ad spend', spend.value, money, name + ' own count', platform, 'spend'),
    stat('Orders', orders, count, credit, src, 'orders'),
    stat('CPA', cpaV, money, cpaWord ? cpaWord + ' · ' + creditBy(model) : credit, src, 'cpa'),
    stat('ROAS', roasV, ratio, (okN(goal) ? 'Goal ' + ratio(goal) : 'No ' + name + ' goal') + ' · ' + creditBy(model), src, 'roas'));
  if (okN(roasV)) stats.lastChild.classList.add('narrow'); // the glass carries ROAS on a desk; the tile on tablet and phone
  /* the glass: ROAS against the goal, with its tick (desktop); under 1000px the ROAS tile above carries it */
  let g = null;
  if (okN(roasV)) {
    const top = Math.max(+roasV, okN(goal) ? +goal : 0) * 1.25 || 1;
    const ok = okN(goal) ? h('span', { class: 'l7-ok' }, ic(+roasV >= +goal ? 'arrow-up' : 'arrow-down'), +roasV >= +goal ? 'On goal' : 'Under goal') : null;
    g = h('div', { class: 'l7-glass-slot' }, glass({ switcher: h('span', { class: 'l7-gsw' }, h('span', null, 'ROAS')), value: fig(roasV, ratio), ok, fill: (+roasV / top) * 100,
      ticks: okN(goal) ? [{ kind: 'goal', at: (+goal / top) * 100, label: 'Goal ' + ratio(goal) }] : [] }));
  }
  return heroPanel({ label: name + ' sales, ' + winText(win), kids: [head, big, line, stats], glass: g });
}

/** The page's one tile row (DESIGN.md 5i: a platform page opens on its campaigns, not a hero): Ad spend, Sales, ROAS,
    CPA as four tiles in a .l7-quad (2 across under 1000px). Each opens its metric pop-up. */
export function platformTiles({ name, platform, spend, sales, roasV, goal, orders, cpaV, goalCpa, cur, model, onOpen, days = null }) {
  const money = moneyOf(cur), src = creditSrc(model, platform), credit = creditBy(model);
  const t = (label, v, fmt, sub, s, pop, err, extra) => tile({ label, value: v, fmt, text: err ? 'No data' : null, src: s, sub: h('div', { class: 'l7-wn' }, sub, extra || null), onClick: () => onOpen(pop) });
  /* a short range (14 days or fewer) draws its spend by day inside the Ad spend tile: 7 bars do not earn a wide card (DESIGN 5i) */
  const short = days && days.length > 1 && days.length <= SHORT;
  const bars = short ? dayBars(days, 'spend', money, name + ' spend') : null;
  const sBars = short ? dayBars(days, 'sales', money, name + ' sales') : null;
  const rBars = short ? dayBars(days.map(d => ({ ...d, roas: div(d.sales, d.spend) })), 'roas', ratio, name + ' ROAS') : null;
  const cMeter = okN(cpaV) && okN(goalCpa) ? goalMeter(+cpaV, +goalCpa, money) : null;
  const roasSub = okN(goal) && okN(roasV) ? (+roasV >= +goal ? 'On goal ' : 'Under goal ') + ratio(goal) : okN(goal) ? 'Goal ' + ratio(goal) : 'No ' + name + ' goal set';
  const cpaSub = (okN(orders) ? count(orders) + (+orders === 1 ? ' order' : ' orders') : 'Orders did not load') + (okN(goalCpa) && okN(cpaV) ? ', ' + (+cpaV <= +goalCpa ? 'on goal ' : 'over goal ') + money(goalCpa) : '');
  return h('div', { class: 'l7-quad', role: 'group', 'aria-label': name + ' totals' },
    t('Ad spend', spend.value, money, name + '’s own count', platform, 'spend', spend.state === 'error', bars),
    t('Sales', sales.value, money, credit, src, 'sales', sales.state === 'error', sBars),
    t('ROAS', roasV, ratio, roasSub, src, 'roas', false, rBars),
    t('CPA', cpaV, money, cpaSub, src, 'cpa', false, cMeter));
}

/** Days or fewer that fit in a tile; longer ranges get the full spend card. */
export const SHORT = 14;
/** True when the spend by day earns its own card (more than SHORT buckets). rows: dayRows(). */
export const wantsSpendCard = (win, rows) => bucket(rows, grainFor(win.days || rows.length), ['spend']).length > SHORT;
/** Thin day bars for a tile: neutral, the biggest day in ember. The tile's pop-up carries the same days as a table. */
function dayBars(days, key, fmt, what) {
  const v = d => (okN(d[key]) ? +d[key] : 0);
  const top = Math.max(...days.map(v)) || 1;
  const best = days.reduce((x, d, i) => (v(d) > v(days[x]) ? i : x), 0);
  return h('span', { class: 'l7-tbars', role: 'img', 'aria-label': what + ' by day, highest on ' + dow(days[best].date) + ' ' + md(days[best].date) + ', ' + fmt(days[best][key]) },
    days.map((d, i) => h('i', { class: i === best ? 'hot' : null, style: 'height:' + Math.max(8, Math.round((v(d) / top) * 100)) + '%' })));
}
/** CPA against its goal on one thin track: the fill is the CPA, the tick is the goal (lower is better). */
function goalMeter(cpa, goal, money) {
  const top = Math.max(cpa, goal) * 1.3;
  return h('span', { class: 'l7-tmeter' + (cpa <= goal ? ' ok' : ' over'), role: 'img', 'aria-label': 'CPA ' + money(cpa) + ' against a ' + money(goal) + ' goal' },
    h('i', { class: 'f', style: 'width:' + Math.round((cpa / top) * 100) + '%' }), h('i', { class: 'g', style: 'left:' + Math.round((goal / top) * 100) + '%' }));
}

/** The metric pop-up for a hero tile: the number, its window, what it is made of, where it comes from. */
export function popFor(key, { name, win, cur, spend, sales, orders, cpaV, roasV, goal, goalCpa, model, platformSays, days }) {
  const money = moneyOf(cur), credit = creditBy(model);
  const byDay = days && days.length > 1 && days.length <= SHORT ? days.map(d => [dow(d.date) + ', ' + md(d.date), money(d.spend)]) : [];
  const P = {
    spend: { title: name + ' ad spend', value: money(spend), rows: [['Source', name + ', its own count'], ...byDay], text: 'What ' + name + ' charged for these dates' + (byDay.length ? ', day by day.' : '.') },
    sales: { title: name + ' sales', value: money(sales), rows: [['Credit', credit]], text: 'Sales ' + credit + ' gives to ' + name + ' ads.' },
    orders: { title: name + ' orders', value: count(orders), rows: [['Credit', credit], ...(platformSays && okN(platformSays.orders) ? [[name + ' says', count(platformSays.orders)]] : [])], text: 'Orders ' + credit + ' gives to ' + name + ' ads.' },
    cpa: { title: name + ' CPA', value: money(cpaV), rows: [['Ad spend', money(spend)], ['Orders', count(orders)], ['Goal', okN(goalCpa) ? money(goalCpa) : 'No goal set']], text: 'Ad spend over the orders ' + credit + ' credits.' },
    roas: { title: name + ' ROAS', value: ratio(roasV), rows: [['Sales', money(sales)], ['Ad spend', money(spend)], ['Goal', okN(goal) ? ratio(goal) : 'No goal set'], ...(platformSays && okN(platformSays.roas) ? [[name + ' says', ratio(platformSays.roas)]] : [])], text: 'Sales ' + credit + ' credits, over ' + name + ' ad spend.' },
  }[key];
  if (P) metricPop({ ...P, win: winText(win) });
}

/** "Spend by day" with its table: neutral bars, ember on the best, the bucket from the range, the period before dashed
    (14 bars or fewer). rows: [{ date, spend, sales }]. With brand + platform it carries the over time window (DESIGN 5o):
    a longer span reads that platform's spend and credited sales again for its own dates. */
export function spendCard({ name, rows, win, cur, model, prevSpend = null, brand = null, platform = null }) {
  const money = moneyOf(cur);
  const c = card({ title: name + ' spend by day', win: winText(win), sub: 'What ' + name + ' spent over time, and the sales credited to it.' + (platform ? ' The chart can reach further back than the dates at the top.' : ''), answer: ' ' });
  const title = c.querySelector('h2'), answer = c.querySelector('.l7-ans'), pill = c.querySelector('.l7-win');
  const out = h('div');
  const bars = (rr, w, g, prevRows, label) => {
    const b = bucket(rr, g, ['spend', 'sales']);
    const prev = prevRows ? bucket(prevRows, g, ['spend']) : [];
    const word = grainWord(g);
    if (title) title.textContent = name + ' spend by ' + word;
    if (pill) pill.textContent = label;
    const best = b.reduce((x, r) => (okN(r.spend) && (!x || r.spend > x.spend) ? r : x), null);
    if (answer) { answer.textContent = best ? 'Most spend went out ' + (g === 'day' ? 'on ' + dow(best.from) + ', ' + md(best.from) : 'in the ' + bucketLabel(best, g).replace(/^Week/, 'week')) + ': ' + money(best.spend) + '.' : 'No ' + name + ' spend in these dates.'; answer.hidden = false; }
    if (!b.length) return out.replaceChildren(stateBox({ kind: 'empty', title: 'No ' + name + ' spend in ' + label }));
    const points = b.map((r, i) => ({ label: g === 'day' ? md(r.from) : bucketLabel(r, g).replace('Week of ', ''), value: r.spend, prev: prev[i] ? prev[i].spend : null,
      tip: { t: bucketLabel(r, g), v: money(r.spend) + ' spent', s: 'Sales ' + money(r.sales) + ', ROAS ' + ratio(div(r.sales, r.spend)) } }));
    const tbl = { cols: [
      { key: 'label', label: g === 'day' ? 'Day' : g === 'week' ? 'Week' : 'Month' },
      { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true },
      { key: 'sales', label: 'Sales', num: true, fmt: money, keep: true },
      { key: 'roas', label: 'ROAS', num: true, fmt: ratio }],
      rows: b.map(r => ({ label: bucketLabel(r, g), spend: r.spend, sales: r.sales, roas: div(r.sales, r.spend) })) };
    out.replaceChildren(withTable(barChart({ points, axis: short, bestLabel: 'Most', height: 220,
    legend: [h('span', null, h('i', { class: 'sw' }), 'Spend, ' + name), h('span', null, h('i', { class: 'sb' }), 'Most'), points.length <= 14 && prev.length ? h('span', null, h('i', { class: 'ds' }), 'The period before') : null].filter(Boolean) }), tbl));
  };
  if (!brand || !platform) { bars(rows, win, grainFor(win.days || rows.length), prevSpend, winText(win)); c.append(out, h('p', { class: 'l7-note' }, 'Spend is ' + name + '’s own. Sales in the table: ' + creditBy(model) + '.')); return c; }
  let pick = trendChoice(), ticket = 0;
  const kept = new Map();
  const paint = () => {
    const my = ++ticket;
    const span = trendWindow(win, pick);
    if (!span || span.matched) return bars(rows, win, span ? span.grain : grainFor(win.days || rows.length), prevSpend, winText(win));
    const key = span.from + '/' + span.to;
    if (!kept.has(key)) {
      const w = windowFor(brand, { preset: 'custom', from: span.from, to: span.to });
      const opts = { compare: 'none', model };
      const p = Promise.all([platformSpend(brand, platform, w, opts), creditedSales(brand, platform, w, opts)]).then(([sp, sl]) => {
        if (sp.state === 'error') throw new Error(sp.stateNote || name + ' spend did not load.');
        if (sl.state === 'error') throw new Error((sl.stateNote || name + ' sales credit did not load') + ' for this window. Try a shorter one.');
        return { w, rows: dayRows(sp.series, sl.series) };
      });
      p.catch(() => kept.delete(key)); kept.set(key, p);
    }
    if (answer) answer.hidden = true;
    out.replaceChildren(h('p', { class: 'l7-note', 'aria-live': 'polite' }, 'Reading ' + name + ' spend for ' + span.label + '.'));
    kept.get(key).then(r => { if (my === ticket) bars(r.rows, r.w, span.grain, null, span.label); },
      e => { if (my === ticket) out.replaceChildren(stateBox({ kind: 'error', title: 'The longer window did not load', text: (e && e.message) || 'Try again in a moment.', action: 'Try again', onAction: paint })); });
  };
  c.append(h('div', { class: 'l7-twrap' }, trendControl({ value: pick, onChange: v => { pick = setTrend(v); paint(); } }), out), h('p', { class: 'l7-note' }, 'Spend is ' + name + '’s own. Sales in the table: ' + creditBy(model) + '.'));
  paint();
  return c;
}

