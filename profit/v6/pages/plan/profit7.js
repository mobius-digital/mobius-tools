/* Plan > Profit on the v7 design system (DESIGN.md 5i). Drawn by profit.js render() when the new look is on.
   Cole's Dec 1 walk: "purpose unclear". The one question: is the brand making money after every cost? The one job:
   find the cost that eats the money (and fix the cost inputs in Brand settings when the check fails).

   Top to bottom:
     hero      profit after ads (the one number), its change, the plain sentence, profit after ads by day as bars above
               and below zero (losing days in red), and four tiles: store sales, gross profit, net profit, break-even.
               A failed cost check holds every profit figure back and says why, with the way to fix it.
     where     where each dollar of store sales goes: the statement as stepping bars (store sales, each cost, the three
               profit lines), with % of store sales and per order.
     even      break-even: Store MER against the MER that leaves zero after ads, how much room there is.
     first     first order profit: an average first order against what it cost to win the customer.
     fixed     fixed costs in these dates (read only; edited in Brand settings).
   Every number comes from metrics.js (profitStatementFrom, profitByDayFrom, breakEvenMerFrom, firstOrderProfitFrom),
   the same reads as the old look. */

import { h } from '../../kit/v7-dom.js';
import { card, fig, tile, heroPanel, posNegBars, withTable, stateChip, stateBox, btn, rise } from '../../kit/v7.js';
import { okN, money, ratio, pct, short, isPhone } from '../store/v7parts.js';
import { dayName, costsHref, deliveryLabel, planSuggestions } from './model.js';
import { addPlan7Css, planAsk, suggestCard } from './style7.js';

/* a missing value is a dash with words beside it, never the bare words "No data" (audit 12-06) */
const signed = v => (okN(v) ? (v < 0 ? '−' : '') + money(Math.abs(v)) : 'Not set');
const sshort = v => (v < 0 ? '−' + short(-v) : short(v));
const dow = d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00Z').getUTCDay()];

function hero(ctx, d, client) {
  const S = d.now.statement, T = S.totals || {}, held = S.state !== 'ok';
  const then = d.then && d.then.statement.state === 'ok' ? d.then.statement.totals : null;
  const head = h('div', { class: 'l7-card-h' }, h('h2', null, 'Profit after ads'), h('span', { class: 'l7-win' }, d.win.dates + (d.cw ? ', compared with ' + d.cw.dates : '')));
  const change = !held && then && okN(T.cm) && okN(then.cm) && then.cm > 0 ? Math.round((T.cm / then.cm - 1) * 100) : null;
  const big = h('div', { class: 'l7-hero-n' }, held ? h('span', { class: 'l7-hn' }, 'Held back') : fig(T.cm, signed, { cls: 'l7-hn', label: 'Profit after ads' }),
    change != null ? stateChip(change >= 0 ? 'good' : 'bad', (change >= 0 ? 'Up ' : 'Down ') + Math.abs(change) + '% vs ' + d.cw.dates) : null);
  const poasLine = !held && d.poas && d.poas.text ? h('p', { class: 'pl7-note pl7-poas' }, d.poas.text) : null;
  const D = d.now.days;
  let say;
  if (held) {
    say = [h('b', null, S.state === 'no_costs' ? 'No product costs yet.' : 'The costs did not pass their check.'), ' ' + (S.state === 'no_costs' ? 'Profit shows once product costs come in from Triple Whale or the brand cost rules.' : (S.stateNote || 'Profit would read wrong, so it is held back.')),
      client ? null : h('a', { href: costsHref(d.brand), class: 'pl7-fix' }, ' Fix the costs in Brand settings')];
  } else {
    const share = okN(T.sales) && T.sales > 0 && okN(T.cm) ? Math.round(T.cm / T.sales * 100) : null;
    say = [`Of `, h('b', null, money(T.sales)), ` in store sales, `, h('b', null, signed(T.cm)), ` was left after product, delivery, fees and ads` + (share != null ? `: ${share}% of every sale.` : '.') +
      (D && D.state !== 'held' && D.days ? ' ' + (D.lossDays ? `${D.lossDays} of ${D.days} days lost money after ads.` : 'Every day made money after ads.') : '')];
  }
  const series = D && D.state !== 'held' ? (D.series || []).filter(p => p && p.date) : [];
  const line = series.filter(p => okN(p.value)).length > 1 ? h('div', { class: 'l7-hero-line pl7-pnh' }, withTable(posNegBars({
    points: series.map(p => ({ label: series.length > 14 || isPhone() ? String(+p.date.slice(8, 10)) : dayName(p.date), value: p.value,
      tip: { t: dow(p.date) + ', ' + dayName(p.date), v: okN(p.value) ? signed(p.value) + ' after ads' : 'Not read for this day', s: okN(p.value) && p.value < 0 ? 'Lost money after ads' : null } })),
    axis: sshort, height: isPhone() ? 150 : 190, label: 'Profit after ads by day', legend: ['Profit after ads', 'Best day', 'Lost money'] }), { cols: [{ key: 'd', label: 'Day', sort: false }, { key: 'v', label: 'Profit after ads', num: true, keep: true, fmt: v => (okN(v) ? signed(v) : 'Not read') }],
    rows: series.map(p => ({ d: dow(p.date) + ', ' + dayName(p.date), v: okN(p.value) ? +p.value : null })) })) : null;
  const of = v => (okN(v) && okN(T.sales) && T.sales > 0 ? Math.round(v / T.sales * 100) + '% of store sales' : '');
  const s = d.sales;
  const be = d.rangeBreakEven || {}, mer = d.mer || {};
  const stats = h('div', { class: 'l7-hstats' },
    tile({ label: 'Store sales', value: s.value, fmt: money, cls: 'l7-hstat', sub: h('div', { class: 'l7-wn' }, okN(T.orders) ? Math.round(T.orders).toLocaleString('en-US') + ' orders' : d.win.dates) }),
    tile({ label: 'Gross profit', text: held ? 'Held back' : signed(T.gross), cls: 'l7-hstat', sub: h('div', { class: 'l7-wn' }, held ? 'Until the costs pass' : of(T.gross) + ', before ads') }),
    tile({ label: 'Net profit', text: held ? 'Held back' : okN(T.net) ? signed(T.net) : 'No fixed costs', cls: 'l7-hstat', sub: h('div', { class: 'l7-wn' }, held ? 'Until the costs pass' : okN(T.net) ? 'After ' + money(T.fixed) + ' of fixed costs' : client ? 'No fixed costs set' : 'Add fixed costs to see it') }),
    tile({ label: 'Break-even MER', text: held || !okN(be.value) ? 'Held back' : ratio(be.value), cls: 'l7-hstat',
      sub: !held && okN(be.value) && okN(mer.value) ? stateChip(mer.value >= be.value ? 'good' : 'bad', (mer.value >= be.value ? 'Above, at ' : 'Under, at ') + ratio(mer.value)) : h('div', { class: 'l7-wn' }, 'Store MER that leaves $0 after ads') }));
  return heroPanel({ label: 'Profit after ads, ' + d.win.dates, kids: [head, big, poasLine, h('p', { class: 'pl7-say' }, ...say), line, stats] });
}

/* ---------- where each dollar of store sales goes ---------- */
function whereCard(d) {
  const S = d.now.statement, T = S.totals || {};
  const ct = d.now.client && d.now.client.data && d.now.client.data.totals;
  const label = r => (r.id === 'ship_cost' ? deliveryLabel(ct) : r.label);
  const c = card({ title: 'Profit breakdown', win: d.win.dates + (okN(T.orders) ? ' · ' + Math.round(T.orders).toLocaleString('en-US') + ' orders' : ''), sub: 'Store sales, then every cost taken off in turn, down to what is left.',
    how: { text: 'Store sales less product cost, delivery and fees (Triple Whale’s cost settings and the brand’s cost rules), then ad spend on every platform, then fixed costs. What is left is profit for the dates.', limits: 'Costs are held back until they pass their check, so a brand with missing or failed costs shows no profit rather than a wrong one.' } });
  if (S.state !== 'ok') { c.append(stateBox({ kind: 'error', title: 'Held back until the costs pass their check', text: S.stateNote || '' })); return c; }
  const costs = S.rows.filter(r => r.kind === 'cost' && okN(r.value) && r.value > 0).sort((a, b) => b.value - a.value);
  if (costs.length) c.append(h('p', { class: 'l7-ans' }, `${label(costs[0])} is the biggest cost at ${money(costs[0].value)}, ${okN(T.sales) && T.sales ? Math.round(costs[0].value / T.sales * 100) : 0}% of store sales.`));
  const top = Math.max(1, T.sales || 0, ...S.rows.map(r => Math.abs(r.value || 0)));
  let run = T.sales || 0;
  const list = h('ul', { class: 'pl7-walk', 'aria-label': 'From store sales to net profit' }, S.rows.map(r => {
    const shown = r.kind === 'cost' && okN(r.value) ? -r.value : r.value;
    let a = 0, b = 0;
    if (okN(r.value)) { if (r.kind === 'cost') { b = run; a = run - r.value; run = a; } else { a = Math.min(0, r.value); b = Math.max(0, r.value); run = r.value; } }
    const L = Math.max(0, Math.min(a, b)) / top * 100, W = Math.abs(b - a) / top * 100;
    const isSum = r.kind !== 'cost';
    return h('li', { class: (isSum ? 'sum' : 'cost') + (isSum && r.id === 'cm' ? ' hot' : '') + (isSum && okN(shown) && shown < 0 ? ' neg' : '') },
      h('span', { class: 'lb' }, label(r), r.note && r.value == null ? h('small', null, r.note) : null),
      h('span', { class: 'tr', role: 'img', 'aria-label': label(r) + ' ' + (okN(shown) ? signed(shown) : (r.note || 'not set')) }, okN(r.value) ? h('i', { style: `left:${L.toFixed(2)}%;width:${Math.max(0.6, W).toFixed(2)}%` }) : null),
      h('span', { class: 'v' }, okN(shown) ? signed(shown) : r.id === 'net' ? 'Needs fixed costs' : r.id === 'fixed' ? 'None set' : 'Not set'),
      h('span', { class: 'p' }, okN(r.pct) ? (r.kind !== 'cost' && r.pct < 0 ? '−' : '') + pct(Math.abs(r.pct)) : ''));
  }));
  c.append(list);
  c.append(h('p', { class: 'pl7-note' }, S.addsUp ? 'Store sales minus every line is net profit' + (okN(T.net) ? '.' : ' (profit after ads, with no fixed costs set).') : 'Some lines are off by a few cents. The server totals are shown.'));
  return c;
}

/* ---------- break-even ---------- */
/** Fully loaded MER in words, on a month window only (metrics.js fullyLoadedMerFrom); null otherwise. */
export function fullyLoadedLine(d) {
  const F = d && d.fullyLoaded;
  if (!F || F.state !== 'ok' || !okN(F.value)) return null;
  const mk = F.parts && okN(F.parts.marketing) ? +F.parts.marketing : 0;
  return 'Fully loaded MER ' + ratio(F.value) + (mk > 0 ? ', counting ' + money(mk) + ' of marketing costs on top of ad spend.' : ', the same as ' + (d.merWord || 'Store MER') + ': no marketing costs are flagged in Brand settings.');
}
function breakEvenCard(d) {
  const W = d.merWord || 'Store MER';
  const m = d.mer || {}, R = d.rangeBreakEven || {}, held = d.now.statement.state !== 'ok';
  const goal = m.goal && okN(m.goal.value) ? +m.goal.value : null;
  const room = !held && okN(m.value) && okN(R.value) && R.value > 0 ? Math.round((m.value / R.value - 1) * 100) : null;
  const c = card({ title: 'MER vs break-even', win: d.win.dates, sub: 'Store MER on one line with the MER that leaves $0 after ads, and the goal.',
    how: { text: 'Store MER is online store sales over all ad spend. Break-even is the MER at which sales, after product cost, shipping and fees, just pay for the ads.', limits: 'Break-even moves with the product mix and costs in the dates.' }, answer: room == null ? null : room >= 0 ? `${W} is ${room}% above the ${ratio(R.value)} that leaves $0 after ads.` : `${W} is ${-room}% under break-even. Every ad dollar loses money here.` });
  if (held || !okN(R.value)) { c.append(stateBox({ kind: held ? 'error' : 'empty', title: held ? 'Held back until the costs pass their check' : 'No break-even for these dates', text: R.note || '' })); return c; }
  /* one bar on one scale: today's store MER as the fill, break-even and the goal as marks (audit 12-06: no tiles in a card) */
  const marks = [{ k: 'be', v: +R.value, t: 'Break-even ' + ratio(R.value) }];
  if (goal != null && Math.abs(goal - (+m.value || 0)) > 0.005) marks.push({ k: 'goal', v: goal, t: 'Goal ' + ratio(goal) });
  const top = Math.max(+m.value || 0, ...marks.map(x => x.v)) * 1.15 || 1;
  const at = v => Math.max(0, Math.min(100, v / top * 100)).toFixed(2) + '%';
  const under = !(room != null && room >= 0);
  c.append(h('div', { class: 'pl7-be' + (under ? ' under' : ''), role: 'img', 'aria-label': W + ' ' + ratio(m.value) + ', break-even ' + ratio(R.value) + (goal != null ? ', goal ' + ratio(goal) : '') },
    h('div', { class: 'pl7-be-now', style: `--at:${at(+m.value || 0)}` }, h('b', null, ratio(m.value)), h('small', null, goal != null && Math.abs(goal - (+m.value || 0)) <= 0.005 ? W + ', at goal' : W)),
    h('div', { class: 'pl7-be-tr' }, h('i', { class: 'fill', style: `width:${at(+m.value || 0)}` }), marks.map(x => h('i', { class: 'mk ' + x.k, style: `left:${at(x.v)}` }))),
    h('div', { class: 'pl7-be-lb' }, marks.map(x => h('span', { class: x.k, style: `left:${at(x.v)}` }, x.t)))));
  if (goal == null) c.append(h('p', { class: 'pl7-note' }, 'No MER goal set.'));
  const fl = fullyLoadedLine(d);
  if (fl) c.append(h('p', { class: 'pl7-note pl7-fl' }, fl));
  if (R.note) c.append(h('p', { class: 'pl7-note' }, String(R.note).replace(/\.?$/, '.')));
  if (d.webOnly) c.append(h('p', { class: 'pl7-note' }, 'Online store only: Amazon and TikTok Shop have no costs read, so their sales and Amazon ads stay out of profit.'));
  return c;
}

/* ---------- first order profit ---------- */
function firstOrderCard(d) {
  const F = d.firstOrder || {};
  const days = F.window && +F.window.days > 0 ? +F.window.days : 90;
  const c = card({ title: 'First order payback', win: 'Last ' + days + ' days, one average first order', sub: 'Whether one average first order pays for what it cost to win the customer.',
    answer: F.state === 'ok' ? (F.left >= 0 ? `Yes: ${money(F.left)} is left on an average first order after what it cost to win the customer.` : `No: an average first order is ${money(-F.left)} short. The repeat order pays it back.`) : null });
  if (F.state !== 'ok') { c.append(stateBox({ kind: F.state === 'held' ? 'error' : 'empty', title: F.state === 'held' ? 'Held back until the costs pass their check' : 'Needs order history', text: F.stateNote || '' })); return c; }
  const rows = (F.rows || []).filter(r => okN(r.value));
  c.append(h('ul', { class: 'pl7-fixed' }, rows.map((r, i) => h('li', { class: i === rows.length - 1 ? 't' : '' }, h('span', null, r.label), h('span', null, signed(r.value))))));
  if (F.thin) c.append(h('p', { class: 'pl7-note' }, 'Small sample: under 50 new customers.'));
  return c;
}

/* ---------- fixed costs ---------- */
function fixedCard(d, client) {
  const S = d.now.statement, T = S.totals || {};
  /* Edit sits in the card's head row, so the card ends at its Total (no dead gap) */
  const link = client ? null : btn('Edit', { kind: 'quiet', aria: 'Edit fixed costs', onClick: () => { location.hash = costsHref(d.brand).replace(/^#/, ''); } });
  const c = card({ title: 'Fixed costs', win: d.win.dates, sub: 'Rent, software, salaries and other costs that do not move with sales.', head: link ? h('span', { class: 'pl7-head-act' }, link) : null, answer: T.fixed > 0 ? `${money(T.fixed)} of rent, software and salaries in these dates.` : null });
  if (S.state !== 'ok') { c.append(stateBox({ kind: 'error', title: 'Held back until the costs pass their check' })); return c; }
  if (!(T.fixed > 0)) { c.append(stateBox({ kind: 'empty', title: 'No fixed costs set', text: 'Add rent, software or salaries and net profit shows.' })); return c; }
  const items = (T.fixedItems || []).slice().sort((a, b) => (b.amount || 0) - (a.amount || 0));
  c.append(h('ul', { class: 'pl7-fixed' }, client ? null : items.map(it => h('li', null, h('span', null, it.name || 'Fixed cost'), h('span', null, money(it.amount)))),
    h('li', { class: 't' }, h('span', null, 'Total'), h('span', null, money(T.fixed)))));
  return c;
}

/** renderProfitV7(el, ctx, d, { client }) */
export function renderProfitV7(el, ctx, d, { client = false, mode = 'data' } = {}) {
  addPlan7Css();
  const page = h('div', { class: 'l7 pl7' });
  page.append(planAsk('Is ' + d.brand.name + ' making money?', 'What is left of store sales after product, delivery, fees, ads and fixed costs.'));
  page.append(rise(hero(ctx, d, client), 0));
  const grid = h('div', { class: 'pl7-grid' });
  const put = (node, w) => { if (node) { node.classList.add('pl7-w' + w); grid.append(node); } };
  grid.append(h('div', { class: 'pl7-col pl7-w7' }, whereCard(d), fixedCard(d, client)));
  grid.append(h('div', { class: 'pl7-col pl7-w5' }, breakEvenCard(d), firstOrderCard(d)));
  page.append(grid);
  /* Suggestions (the top switch): rule lines, none in Data only, never for a client */
  const sug = client ? [] : planSuggestions('profit', d, { mode, money, ratio });
  if (sug.length) page.append(suggestCard(sug));
  el.append(page);
}
