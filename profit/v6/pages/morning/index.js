/* Agency > Morning report (owner, the new look only). Cole reads it at 5:00am and 4:00pm, about 20 minutes, read only;
   the one thing it does is take each red flag (Mine) or hand it to someone (Hand off). Approved mock 2026-12-08
   (the claude.ai mock page) with Cole's six changes (the brand sheet's Yes and No on ad calls moved to the Buying
   check-in on 2026-12-09: ad calls live only there, the sheet says how many wait and links to it), the hand off says the exact ask and shows the message before Send, Lucky hand offs go into the person's own Google
   Tasks, a likely why line on every Mobius flag, cost per click and site conversion in the brand table, and the
   stock is not read here: it lives in the second company's own HQ app.

   The page's question: what happened yesterday in both companies, and is anything on fire?
   Top to bottom: the glow (the brands line, the open flag count), the ruler (what the three numbers on every card
   mean), the brands (MER against goal, tap for the sheet, each card sends its daily), the red flags.
   2026-12-15 (Cole): Lucky Golf is a brand card like every other brand, not its own section; its own daily report
   lives in Lucky HQ. The ruler no longer sticks (it slid over the brands header and hid Send all waiting).
   Read: GET /api/morning-report (reads.js). Writes, through write.js: morning.mine, morning.handoff, morning.done,
   morning.undo. No ad call is answered here: the Buying check-in (pages/checkin) is the ad calls page. */

import { h } from '../../kit/v7-dom.js';
import { sheet7, toast7, stateBox, skeleton7, heroPanel, stateChip, seg as seg7 } from '../../kit/v7.js';
import { isSample, read } from '../../data.js';
import { APP_NAME } from '../../config.js';
import { write, setWriter } from '../../write.js';
import { isV7 } from '../../look.js';
import { session } from '../../session.js';
import { callsFor } from '../../calls.js';
import { metaTreeBox } from './metatree.js';
import { loadDailies, dailyStrip, dailyBlock, sendAllButton, clientOnlyCards } from './clients.js';
import { chartHover, tipTitle } from '../../kit/hovertip.js';
import { openAdPanel } from '../ads/detail.js';
import { windowFor } from '../../window.js';
import { goalFor } from '../../goals.js';
import { readReport } from './reads.js';
import { sampleWrite } from './sample.js';
import { css } from './style.js';
import { peekButton, restorePeek } from '../../kit/peek7.js';
import * as M from './model.js';
const keep = (...a) => a.flat().filter(x => x != null && x !== false);   // replaceChildren would print null as text

let TICKET = 0, POP = null, AT = null, DATA = null, EL = null;
const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';
const esc = s => String(s == null ? '' : s);
const brandOf = id => (session().brands || []).find(b => b.id === id) || null;
const SVG = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };

/* ---------- small parts ---------- */
/* one day's hover box, the same words on the card's line and the sheet's bars: the day, every channel's sales, ad spend, MER
   against the goal (kit/hovertip.js, the one shared box) */
function dayTip(x, goal) {
  const mer = x.mer != null ? x.mer : x.sales != null && x.spend > 0 ? x.sales / x.spend : null;
  const ok = goal && mer != null ? M.atGoal(mer, goal) : null;
  return { title: tipTitle(x.date, 'day'),
    rows: [{ name: 'Sales', value: x.sales != null ? M.money(x.sales) : null, sw: 'var(--ember)' }, { name: 'Ad spend', value: x.spend != null ? M.money(x.spend) : null, sw: 'var(--ink-2)' },
      { name: 'MER', value: mer == null ? null : M.xx(mer), sw: ok == null ? 'var(--muted)' : ok ? 'var(--good)' : 'var(--bad)' }],
    notes: [ok == null ? (goal ? '' : 'No goal set.') : (ok ? 'At goal (' : 'Under goal (') + M.xx(goal) + ').'] };
}
/* the card's 14 days of MER (2026-12-15 redesign): the ember line on a scale fitted to the data, the goal as a
   dashed line labelled on the left, the last day's dot with its value on the right; hover or tap a day for its numbers */
function spark(days, goal) {
  const vals = days.map(x => x.mer);
  const w = 300, H = 44, xs = vals.filter(v => v != null);
  const svg = sv('svg', { class: 'mr-spark', viewBox: `0 0 ${w} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const wrap = h('div', { class: 'mr-spw' }, svg);
  if (xs.length < 2) return wrap;
  const all = goal ? [...xs, goal] : xs, hi = Math.max(...all) * 1.08, lo = Math.min(...all) * 0.92, span = hi - lo || 1;
  const x = i => i * (w / (vals.length - 1)), y = v => H - 2 - ((v - lo) / span) * (H - 4);
  chartHover(wrap, svg, { n: vals.length, xAt: i => x(i) / w, yAt: i => (vals[i] == null ? null : y(vals[i]) / H), content: i => dayTip(days[i], goal) });
  if (goal) {
    svg.append(sv('line', { x1: 0, x2: w, y1: y(goal), y2: y(goal), stroke: 'currentColor', 'stroke-width': 1, 'stroke-dasharray': '4 4', 'vector-effect': 'non-scaling-stroke', opacity: '.35' }));
    wrap.append(h('span', { class: 'gl', style: `top:${y(goal).toFixed(1)}px` }, 'goal'));
  }
  svg.append(sv('polyline', { points: vals.map((v, i) => v == null ? null : x(i).toFixed(1) + ',' + y(v).toFixed(1)).filter(Boolean).join(' '), fill: 'none', stroke: 'var(--ember)', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' }));
  const last = vals[vals.length - 1];
  if (last != null) wrap.append(h('i', { class: 'dot', style: `top:${y(last).toFixed(1)}px`, 'aria-hidden': 'true' }), h('span', { class: 'ev', style: `top:${y(last).toFixed(1)}px` }, M.xx(last)));
  return wrap;
}
/* a top ad opens its own sheet (2026-12-08: Cole could not click them); onOpen(a) is that sheet */
function adTile(a, i, onOpen) {
  const th = h('div', { class: 'mr-thumb' + (a.video ? ' v' : ''), 'aria-hidden': 'true' }, a.thumb ? h('img', { src: a.thumb, alt: '', loading: 'lazy' }) : null);
  const t = h(onOpen ? 'button' : 'div', { ...(onOpen ? { type: 'button', 'aria-label': `Open ad #${i + 1}: ${esc(a.name)}` } : {}), class: 'mr-ad' + (onOpen ? ' tap' : '') }, th, h('div', null, h('div', { class: 'rk' }, '#' + (i + 1) + (a.platform && a.platform !== 'meta' ? ' · ' + M.platformWord(a.platform) : '')), h('div', { class: 'an', title: a.name }, a.name),
    h('div', { class: 'am' }, h('div', null, 'Spend', h('b', null, M.money(a.spend))), h('div', null, 'Sales', h('b', null, M.int(a.sales))), h('div', null, 'Per sale', h('b', null, M.money(a.cps))))));
  if (onOpen) t.addEventListener('click', () => onOpen(a));
  return t;
}

/* ---------- the brand cards ---------- */
/* one tile: the window's word, MER green or red against goal, the spend under it */
function merTile(v, g, label, sub, online) {
  const ok = M.atGoal(v, g);
  /* the online store alone under the total (2026-12-18: the check-in judges the online store, this page every channel;
     Party Patch read 0.16x there and 37x here for the same day). A gap of 2x or more is set in ink. */
  const far = online > 0 && v > 0 && Math.max(online, v) / Math.min(online, v) >= 2;
  return h('div', { class: 'l7-tile' }, h('span', { class: 'k' }, label),
    h('span', { class: 'v' + (ok == null ? '' : ok ? ' good' : ' bad') }, v == null ? M.DASH : M.xx(v)),
    h('span', { class: 's' }, sub),
    online == null ? null : h('span', { class: 's mr-on' + (far ? ' far' : '') }, h('span', { class: 'mr-onk' }, 'Online'), M.xx(online)));
}
function brandCard(b, d) {
  const st = M.stateOf(b), C = d.cols, c = b.cols || [], live = C[0] && C[0].live;
  const pace = live && c[0] && c[0].budget_pct != null ? h('p', { class: 'mr-note' }, `${Math.round(c[0].budget_pct * 100)}% of today’s budget spent.`) : null;
  /* the card is a wrapper: the open button (name, tiles, line) on top, the daily strip under it, so a button never
     sits inside a button */
  const open = h('button', { type: 'button', class: 'mr-bc-open', 'aria-label': `${b.name}: ${st.word}, MER ${M.xx(c[0] && c[0].mer)}, goal ${M.xx(b.goal_mer)}. Open details` },
    h('div', { class: 'mr-ch' }, h('h3', null, b.name), stateChip(st.tone === 'quiet' ? '' : st.tone, st.word + (live && st.tone !== 'quiet' ? ' so far' : ''))),
    h('div', { class: 'mr-three' },
      merTile(c[0] && c[0].mer, b.goal_mer, M.colWord(C[0]) === 'Today' ? 'Today' : C[0].title, M.short$(c[0] && c[0].spend) + ' spend', c[0] && c[0].mer_online),
      merTile(c[1] && c[1].mer, b.goal_mer, C[1].title, M.short$(c[1] && c[1].spend), c[1] && c[1].mer_online),
      merTile(c[2] && c[2].mer, b.goal_mer, C[2].title, M.short$(c[2] && c[2].spend), c[2] && c[2].mer_online)),
    pace, spark(b.days14 || [], b.goal_mer));
  const foot = h('div', { class: 'mr-cf' }, h('span', { class: 'g' }, b.goal_mer ? 'Goal ' + M.xx(b.goal_mer) + (b.break_even ? ' · break-even ' + M.xx(b.break_even) : '') : 'No goal set'), dailyStrip(b.act_id, b.name));
  const card = h('article', { class: 'l7-card mr-bc' + (st.word === 'Under break-even' || st.word === 'No sales' ? ' be' : '') }, open, foot);
  open.addEventListener('click', () => openBrand(b, open));
  return card;
}
/* every brand's days added up by date: the glow's 14-day line */
function sumDays(brands) {
  const by = new Map();
  for (const b of brands) for (const x of b.days14 || []) { if (!x || x.sales == null || x.spend == null) continue; const r = by.get(x.date) || { date: x.date, sales: 0, spend: 0 }; r.sales += x.sales; r.spend += x.spend; by.set(x.date, r); }
  return [...by.values()].sort((a, b) => a.date.localeCompare(b.date)).map(r => ({ ...r, mer: r.spend ? r.sales / r.spend : null }));
}
/* all brands together: every brand's sales (every channel) over every brand's ad spend, per column, and the day before */
function together(brands, cols) {
  const sum = i => { let s = 0, p = 0, ok = false; for (const b of brands) { const c = (b.cols || [])[i]; if (c && c.sales != null && c.spend != null) { s += c.sales; p += c.spend; ok = true; } } return ok ? { sales: s, spend: p, mer: p ? s / p : null } : null; };
  const day = cols[0] && cols[0].from, prevDay = day ? new Date(Date.parse(day + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10) : null;
  let ps = 0, pp = 0, pok = false;
  for (const b of brands) { const x = (b.days14 || []).find(r => r.date === prevDay); if (x && x.sales != null && x.spend != null) { ps += x.sales; pp += x.spend; pok = true; } }
  return { c: [0, 1, 2].map(sum), prev: pok && pp ? { mer: ps / pp, date: prevDay } : null };
}
/* ---------- the brand sheet ---------- */
/* the sheet's numbers are CARDS (2026-12-09, Cole: cards instead of tables everywhere): one card per number, its three
   windows side by side, green or red only against the goal. rowTd keeps its old call shape and returns the cells. */
const rowTd = (arr, fmt, goal) => arr.map(v => { const ok = goal != null ? M.atGoal(v, goal) : null; return { text: fmt(v), tone: ok == null ? '' : ok ? 'g' : 'b' }; });
function metricTable(rows, C) {
  return h('div', { class: 'mr-mc', role: 'list' }, rows.map(([label, cells]) => h('div', { class: 'mr-mcard', role: 'listitem' },
    h('div', { class: 'mr-mcl' }, label),
    h('div', { class: 'mr-mc3' }, cells.map((c, i) => h('div', null, h('span', null, (C[i] && C[i].title) || ''), h('b', { class: c.tone }, c.text)))))));
}
function chartBlock(title, ans, days, { goal, be, fmt = 'x', legend } = {}) {
  const vals = days.map(x => (fmt === 'x' ? (x.mer != null ? x.mer : x.sales != null && x.spend > 0 ? x.sales / x.spend : null) : x.sales));
  const dl = ds => new Date(ds + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const chart = h('div', { class: 'mr-chart', tabindex: '0', role: 'img', 'aria-label': title + ', last ' + days.length + ' days. Left and right arrows move a day.' });
  /* By day = one card per day, newest first: sales, spend and MER (2026-12-09: cards, not a table) */
  const tab = h('div', { class: 'mr-days', hidden: true, role: 'list' }, [...days].reverse().map(x => {
    const mer = x.mer != null ? x.mer : x.sales != null && x.spend > 0 ? x.sales / x.spend : null;
    const ok = goal && mer != null ? M.atGoal(mer, goal) : null;
    return h('div', { class: 'mr-day', role: 'listitem' }, h('div', { class: 'd' }, dl(x.date)),
      h('div', { class: 'r' }, h('span', null, 'Sales'), h('b', null, M.money(x.sales))),
      h('div', { class: 'r' }, h('span', null, 'Spend'), h('b', null, x.spend != null ? M.money(x.spend) : M.DASH)),
      h('div', { class: 'r' }, h('span', null, 'MER'), h('b', { class: ok == null ? '' : ok ? 'g' : 'b' }, mer == null ? M.DASH : M.xx(mer))));
  }));
  const vt = h('span', { class: 'mr-vt', role: 'group', 'aria-label': 'Show as' });
  for (const [k, w] of [['c', 'Chart'], ['t', 'By day']]) {
    const b = h('button', { type: 'button', 'aria-pressed': String(k === 'c') }, w);
    b.addEventListener('click', () => { vt.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); chart.hidden = k === 't'; tab.hidden = k !== 't'; if (k === 'c') requestAnimationFrame(draw); });
    vt.append(b);
  }
  const sec = h('div', { class: 'mr-shs' }, ...keep(h('div', { class: 'mr-cardh' }, h('h3', null, title), vt), ans ? h('p', { class: 'mr-ans' }, ans) : null, legend || null, chart, tab));
  const draw = () => {
    const svg = sv('svg'); chart.replaceChildren(svg);
    const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
    /* headroom: the scale tops out on a round tick above the tallest bar, so the top bar and its label never clip */
    const { top: mx, ticks } = M.niceScale(vals, goal, fmt), n = vals.length, bw = W / n, y = v => H - (Math.max(0, v) / mx) * H;
    const xs = vals.filter(v => v != null), best = xs.length && Math.max(...xs) > 0 ? vals.indexOf(Math.max(...xs)) : -1;
    for (const t of ticks) { svg.append(sv('line', { x1: 0, x2: W, y1: y(t), y2: y(t), stroke: 'var(--line)' })); const tx = sv('text', { x: -8, y: y(t) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--muted)' }); tx.textContent = fmt === 'x' ? t + 'x' : M.short$(t); svg.append(tx); }
    vals.forEach((v, i) => {
      if (v == null) return;
      const x = i * bw + bw * 0.18, w = bw * 0.64;
      /* a zero day is a thin mark on the floor, so it reads as zero and not as missing */
      const p = v <= 0 ? sv('rect', { x, y: H - 2, width: w, height: 2, rx: 1, fill: 'var(--bad)', 'data-i': i })
        : sv('path', { d: `M${x},${H} V${Math.min(H, y(v) + 4)} q0,-4 4,-4 h${Math.max(0, w - 8)} q4,0 4,4 V${H} Z`, fill: i === best ? 'var(--ember)' : 'color-mix(in oklab,var(--muted) 62%,transparent)', 'data-i': i });
      if (i === best) p.style.filter = 'drop-shadow(0 8px 12px color-mix(in oklab,var(--ember) 50%,transparent))';
      svg.append(p);
    });
    if (goal) svg.append(sv('line', { x1: 0, x2: W, y1: y(goal), y2: y(goal), stroke: 'var(--good)', 'stroke-width': 2, 'stroke-dasharray': '6 5' }));
    if (be) svg.append(sv('line', { x1: 0, x2: W, y1: y(be), y2: y(be), stroke: 'var(--muted)', 'stroke-width': 2, 'stroke-dasharray': '2 4' }));
    for (const i of [0, Math.floor(n / 2), n - 1]) { const tx = sv('text', { x: i * bw + bw / 2, y: H + 18, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--muted)' }); tx.textContent = days[i] ? dl(days[i].date) : ''; svg.append(tx); }
    /* the one shared hover box (kit/hovertip.js): the day, sales, ad spend, MER and at or under goal; a tap on touch */
    chartHover(chart, svg, { n, xAt: i => (i + 0.5) / n, yAt: i => (vals[i] == null ? null : y(vals[i]) / H),
      content: i => (fmt === 'x' ? dayTip(days[i], goal) : { title: tipTitle(days[i].date, 'day'), rows: [{ name: 'Sales', value: vals[i] == null ? null : M.money(vals[i]), sw: 'var(--ember)' }] }),
      onMove: i => svg.querySelectorAll('[data-i]').forEach(p => (p.style.opacity = i < 0 || +p.dataset.i === i ? 1 : 0.45)) });
  };
  requestAnimationFrame(() => requestAnimationFrame(draw));
  return sec;
}
/* items: [text, sub, href, newTab]; a row with an href is a link (2026-12-08: launches open their card, asks their Slack message) */
const lst = (title, items, none) => h('div', { class: 'mr-lst' }, h('h4', null, title, h('span', { class: 'num' }, String(items.length))),
  items.length ? h('ul', null, items.map(([t, s, href, out]) => h('li', null, href
    ? h('a', { class: 'mr-row', href, ...(out ? { target: '_blank', rel: 'noopener' } : {}) }, h('span', null, t, s ? h('small', null, s) : null), h('span', { class: 'go', 'aria-hidden': 'true' }, out ? '↗' : '›'))
    : [t, s ? h('small', null, s) : null]))) : h('p', { class: 'mr-note' }, none));

function openBrand(b, from) {
  const C = DATA.cols, c = b.cols || [], col = k => [0, 1, 2].map(i => (c[i] || {})[k] ?? null), st = M.stateOf(b);
  const days = b.days14 || [];
  const atG = days.filter(x => x.mer != null && b.goal_mer && x.mer >= b.goal_mer).length;
  const callsBox = h('div', null, h('p', { class: 'mr-note' }, 'Counting the ad calls...'));
  const brand = brandOf(b.act_id);
  const body = h('div', { class: 'mr-sh mr' }, stateChip(st.tone === 'quiet' ? '' : st.tone, st.word), dailyBlock(b.act_id, b.name),
    metricTable([
      ['Spend', rowTd(col('spend'), M.money)], ['Sales', rowTd(col('sales'), M.money)], ['MER', rowTd(col('mer'), M.xx, b.goal_mer)],
      ['New customers', rowTd(col('new_customers'), M.int)], ['CAC', rowTd(col('cac'), M.money)], ['AOV', rowTd(col('aov'), M.money)],
      ['Cost per click', rowTd(col('cpc'), M.cents)], ['Site conversion', rowTd(col('cvr'), v => M.pct(v, 1))],
    ], C),
    h('p', { class: 'mr-note' }, [b.goal_mer ? `Goal ${M.xx(b.goal_mer)} MER (every channel).` : 'No goal set.', b.break_even ? `Break-even ${M.xx(b.break_even)}.` : '', 'CAC is ad spend over new customers. Cost per click is Meta. Site conversion is orders over store visits.'].filter(Boolean).join(' ')),
    chartBlock('MER by day', days.length ? `${atG} of the last ${days.length} days at goal.` : 'No days to show yet.', days, { goal: b.goal_mer, be: b.break_even, fmt: 'x',
      legend: h('div', { class: 'mr-legend' }, h('span', null, h('i', { class: 'bar' }), 'MER'), b.goal_mer ? h('span', null, h('i'), 'Goal ' + M.xx(b.goal_mer)) : null, b.break_even ? h('span', null, h('i', { class: 'be' }), 'Break-even ' + M.xx(b.break_even)) : null) }),
    h('div', { class: 'mr-shs' }, h('div', { class: 'mr-cardh' }, h('h3', null, 'Top 3 ads yesterday'), h('span', { class: 's' }, 'Triple Whale last click')),
      (b.top_ads || []).length ? h('div', { class: 'mr-ads' }, b.top_ads.slice(0, 3).map((a, i) => adTile(a, i, x => openAd(x, i, b)))) : h('p', { class: 'mr-ans' }, 'No ad made a sale yesterday.')),
    h('div', { class: 'mr-shs' }, callsBox),
    brand ? metaTreeBox(brand) : null,
    h('div', { class: 'mr-shs mr-threel', style: 'grid-template-columns:repeat(2,minmax(0,1fr))' },
      lst('Launches today', (b.launches_today || []).map(x => [x.title, [x.ads != null ? x.ads + ' ' + M.plural(x.ads, 'ads') : null, x.state].filter(Boolean).join(' · '), brand && x.id ? M.cardHref(brand.slug, x.id) : null]), 'Nothing launches today.'),
      lst('Client asks open', (b.asks_open || []).map(x => ['“' + x.text + '”', [x.channel, x.who, x.hours != null ? x.hours + ' hours' : null].filter(Boolean).join(' · '), x.link || null, true]), 'No client is waiting.')),
    brand ? h('div', { class: 'mr-shfoot' }, peekButton(b.act_id, M.colWord(C[0]) === 'Today' ? 'today' : 'yesterday', { label: 'Store, visits and hours', extra: { goal_mer: b.goal_mer, name: b.name } }), h('a', { class: 'l7-btn', style: 'display:inline-flex;align-items:center;text-decoration:none', href: `#/brand/${encodeURIComponent(brand.slug)}/home/index` }, 'Open ' + b.name)) : null);
  if (from && from.focus) from.focus();   // Escape puts focus back on the card
  const s = sheet7({ title: b.name, body, wide: true, expand: true });
  s.el.classList.add('mr-sheet');
  fillCalls(callsBox, brand, b, () => s.close());
}
/* ---------- ad calls: they live on the Buying check-in (2026-12-09, Cole: one page for ad calls). The Morning report
   says what is wrong across the business; the check-in is where the ads change. Here: only how many wait, and the
   way there with this brand open. ---------- */
const checkinHref = act => '#/agency/all/checkin/index' + (act ? '?act=' + encodeURIComponent(act) : '');
async function fillCalls(box, brand, b, close) {
  if (!brand) { box.replaceChildren(h('p', { class: 'mr-note' }, 'This brand is not on your login.')); return; }
  let r; try { r = await callsFor(brand, { mode: 'rules' }); } catch (e) { r = { calls: [], error: errText(e) }; }
  if (!box.isConnected) return;
  const open = (r.calls || []).filter(c => !c.decided && !c.expired && !c.handsOff && c.action).length;
  const word = r.error && !open ? 'Ad calls could not be counted' : open ? `${open} ad ${M.plural(open, 'calls')} waiting` : 'No ad calls waiting';
  box.replaceChildren(h('a', { class: 'mr-row', href: checkinHref(b.act_id), onclick: () => close && close() },
    h('span', null, word, h('small', null, 'Budget moves and ads on or off are on the Buying check-in.')), h('span', { class: 'go', 'aria-hidden': 'true' }, '›')));
}
/* back to the brand sheet this came from; the second company's ads have no brand sheet, so no back */
const backTo = b => { if (!b || !b.cols) return null; const x = h('button', { type: 'button', class: 'mr-back' }, '‹ ' + b.name); x.addEventListener('click', () => openBrand(b)); return x; };
const adsHref = (brand, q) => `#/brand/${encodeURIComponent(brand.slug)}/ads/meta${q ? '?' + q : ''}`;
/* one top ad: the picture, its numbers yesterday, its ad set and campaign (live from Meta), and the way into Ads */
async function openAd(a, i, b) {
  const brand = brandOf(b.act_id);
  const meta = !a.platform || a.platform === 'meta';
  /* a Meta ad on a brand this login has: the SAME ad detail as Ads and What works (2026-12-09, Cole: one ad screen) */
  if (meta && brand && a.ad_id && !isSample()) return openShared(a, brand);
  const roas = a.spend > 0 && a.revenue != null ? a.revenue / a.spend : null;
  const setLine = h('p', { class: 'mr-call-on' }, meta ? 'Reading its ad set...' : M.platformWord(a.platform) + ' ad. Its picture and ad set are not read here.');
  const pic = a.thumb ? h('a', { class: 'mr-adpic' + (a.video ? ' v' : ''), href: brand && meta ? adsHref(brand, 'ad=' + encodeURIComponent(a.ad_id)) : a.thumb, ...(brand && meta ? {} : { target: '_blank', rel: 'noopener' }), 'aria-label': 'Open the ad' }, h('img', { src: a.thumb, alt: 'The ad ' + esc(a.name) }))
    : h('div', { class: 'mr-adpic none' }, meta ? 'No picture saved for this ad yet.' : 'No picture for this ad.');
  let setBtn = null;
  const body = h('div', { class: 'mr-sh mr' }, backTo(b),
    h('p', { class: 'mr-call-what' }, '#' + (i + 1) + ' yesterday'), setLine,
    h('div', { class: 'mr-adwrap' }, pic,
      h('div', { class: 'mr-facts' }, [['Spend', M.money(a.spend)], ['Sales', M.int(a.sales)], ['Per sale', M.money(a.cps)], ['Sales value', M.money(a.revenue)], ['ROAS', roas == null ? M.DASH : M.xx(roas)]].map(([l, v]) => h('div', null, h('span', null, l), h('b', null, v))))),
    h('p', { class: 'mr-note' }, 'Sales are Triple Whale last click, yesterday. Spend is ' + (meta ? 'Meta' : M.platformWord(a.platform)) + '.'),
    h('div', { class: 'mr-shfoot' }, brand && meta ? h('a', { class: 'l7-btn yes', href: adsHref(brand, 'ad=' + encodeURIComponent(a.ad_id)) }, 'Open the ad in Ads') : null,
      setBtn = brand && meta && a.adset_id ? setLink(brand, a.adset_id) : null,
      brand && !meta ? h('a', { class: 'l7-btn', href: `#/brand/${encodeURIComponent(brand.slug)}/ads/${encodeURIComponent(a.platform)}` }, 'Open ' + M.platformWord(a.platform) + ' in Ads') : null));
  const s = sheet7({ title: a.name, body, wide: true, expand: true }); s.el.classList.add('mr-sheet');
  if (!meta || !brand) return;
  try {
    const live = isSample() ? null : await readLive(brand);
    if (!setLine.isConnected) return;
    const ad = live && live.ads && live.ads[a.ad_id];
    const setId = (ad && ad.adset) || a.adset_id, campId = (ad && ad.campaign) || a.campaign_id;
    const set = live && live.adsets && live.adsets[setId], camp = live && live.campaigns && live.campaigns[campId];
    setLine.replaceChildren(...keep(ad ? h('span', { class: 'st' }, M.statusWord(ad.eff || ad.status)) : null,
      set ? 'Ad set: ' + set.name : 'Ad set not found in Meta', camp ? h('small', null, 'Campaign: ' + camp.name + (camp.daily ? ', ' + M.money(camp.daily) + ' a day' : '')) : null));
    /* the stored ads table does not know every ad's set; the live read does */
    if (set && !setBtn) { setBtn = setLink(brand, setId); body.querySelector('.mr-shfoot').append(setBtn); }
  } catch (e) { if (setLine.isConnected) setLine.textContent = 'Its ad set could not be read: ' + errText(e); }
}
/* the shared ad detail: yesterday's window (the numbers on the tile), the ad set and campaign named from the live read */
async function openShared(a, brand) {
  const win = windowFor(brand, { preset: 'yesterday' });
  const roas = a.spend > 0 && a.revenue != null ? a.revenue / a.spend : null;
  const ad = { id: a.ad_id, name: a.name, spend: a.spend, revenue: a.revenue, purchases: a.sales, roas, cpa: a.cps, thumb: a.thumb, mediaType: a.video ? 'video' : 'image' };
  let adset = a.adset_id ? { id: a.adset_id, name: null } : null, campaign = null;
  try {
    const live = await readLive(brand);
    const L = live && live.ads && live.ads[a.ad_id];
    const sid = (L && L.adset) || a.adset_id, cid = (L && L.campaign) || a.campaign_id;
    const S = live && live.adsets && live.adsets[sid], Cm = live && live.campaigns && live.campaigns[cid];
    if (L) ad.status = L.eff || L.status;
    if (S) adset = { id: sid, name: S.name };
    if (Cm) campaign = { id: cid, name: Cm.name };
  } catch {}
  const [gc, gr] = await Promise.all([goalFor(brand, 'cpa', { platform: 'meta' }).catch(() => null), goalFor(brand, 'roas', { platform: 'meta' }).catch(() => null)]);
  const val = g => (g && g.value != null && isFinite(+g.value) ? +g.value : null);
  openAdPanel({ ad, adset, campaign, siblings: [], goal: val(gr), goalCost: val(gc), brand, win, model: 'lastPlatformClick' });
}
const setLink = (brand, id) => h('a', { class: 'l7-btn', href: adsHref(brand, 'row=' + encodeURIComponent(id)) }, 'Open its ad set');
const LIVE = new Map();
async function readLive(brand) {
  const hit = LIVE.get(brand.id);
  if (hit && Date.now() - hit.at < 5 * 60e3) return hit.j;
  const j = await read('/api/meta/live?act=' + encodeURIComponent(brand.id), { worker: 'ah', maxAge: 5 * 60e3 });
  if (!j || j.error) throw new Error((j && j.error) || 'Meta did not answer.');
  LIVE.set(brand.id, { at: Date.now(), j });
  return j;
}

/* ---------- flags: Mine and Hand off ---------- */
function closePop(back) {
  if (!POP) return;
  const { el, row, btn } = POP; POP = null; el.remove(); row.classList.remove('picking');
  if (back && btn && btn.isConnected) btn.focus();
}
async function act(name, body, said, undo) {
  try { const j = await write(name, body); if (j && j.error) throw new Error(j.error); if (said) toast7({ text: said, undo }); return j || { ok: true }; }
  catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); return null; }
}
async function setState(flag, name, body, said) {
  const j = await act(name, { flag_id: flag.id, ...body }, said, name === 'morning.undo' ? null : () => setState(flag, 'morning.undo', {}, 'Undone.'));
  if (!j) return;
  flag.state = name === 'morning.undo' ? null : j.state || (name === 'morning.mine' ? { kind: 'mine' } : flag.state);
  redrawFlags();
}
function flagRow(f) {
  /* the flag's own number big on the left (2, 3d, $158, 31h), else the red dot (2026-12-15 review) */
  const k = flagFigure(f), tag = TAGS[f.type] || '';
  const showTag = tag && !new RegExp('^' + tag, 'i').test(f.title || '') && tag !== f.brand;
  const named = f.brand && f.brand !== tag ? f.brand + ': ' : '';
  const row = h('div', { class: 'mr-flag' + (f.state ? ' done' : ''), 'data-f': f.id }, k == null ? h('span', { class: 'flc', 'aria-hidden': 'true' }, h('i', { class: 'mk' })) : h('span', { class: 'flc' + (k.length > 3 ? ' long' : ''), 'aria-hidden': 'true' }, k),
    h('div', { class: 'ft' }, h('span', { class: 'what' }, showTag ? h('span', { class: 'tag' }, tag) : (f.brand === tag ? h('span', { class: 'tag' }, tag) : null), named + f.title), f.facts ? h('small', null, f.facts) : null, f.why ? h('span', { class: 'why' }, f.why) : null));
  if (f.state) {
    const st = h('div', { class: 'state' }, M.stateWords(f.state));
    if (f.state.kind === 'handoff' && f.state.status !== 'done' && f.state.via === 'message') { const b = h('button', { type: 'button', class: 'mr-link' }, 'Mark done'); b.addEventListener('click', () => setState(f, 'morning.done', {}, 'Marked done.')); st.append(b); }
    const u = h('button', { type: 'button', class: 'mr-link' }, 'Undo'); u.addEventListener('click', () => setState(f, 'morning.undo', {}, 'Undone.')); st.append(u);
    row.append(st);
  } else {
    const gOff = DATA.google && DATA.google.list && DATA.google.list !== 'ok';
    const mine = h('button', { type: 'button', class: 'l7-btn sm', disabled: gOff, title: gOff ? 'Connect Google Tasks in Back office' : null }, 'Add to my tasks');
    mine.addEventListener('click', e => { e.stopPropagation(); mine.disabled = true; setState(f, 'morning.mine', { title: (f.brand ? f.brand + ': ' : '') + f.title, notes: [f.facts, f.why, f.link].filter(Boolean).join('\n') }, 'On The List.').finally(() => { mine.disabled = false; }); });
    const hand = h('button', { type: 'button', class: 'l7-btn sm', 'aria-haspopup': 'dialog' }, 'Hand off');
    hand.addEventListener('click', e => { e.stopPropagation(); handOff(f, row, hand); });
    row.append(h('div', { class: 'mr-btns' }, mine, hand));
  }
  return row;
}
function handOff(f, row, btn) {
  closePop(false);
  const people = M.peopleFor(f, DATA.people);
  const DUE = ['Today', 'Tomorrow', 'Friday', 'Monday'];
  let who = '', due = 'Tomorrow', ask = M.askOf(f), err = '';
  const el = h('div', { class: 'mr-pop', role: 'dialog', 'aria-label': 'Hand off' });
  el.addEventListener('click', e => e.stopPropagation());
  POP = { el, row, btn }; row.classList.add('picking');
  /* below the button, lifted so its foot stays on screen; on a phone it is a sheet over the tab bar (style.js) */
  const place = () => { if (matchMedia('(max-width: 767px)').matches) { el.style.top = ''; return; } const r = btn.getBoundingClientRect(), hh = el.offsetHeight; let top = r.bottom + 8; if (top + hh > innerHeight - 16) top = Math.max(16, innerHeight - 16 - hh); el.style.top = top + scrollY + 'px'; };
  const paint = focusSel => {
    const person = people.find(p => p.name === who) || null, route = M.routeOf(f, person), date = M.dueDate(DATA.today, due);
    const msg = person ? M.messageOf(f, { person: person.name, ask, due: date }) : '';
    const send = h('button', { type: 'button', class: 'l7-btn yes', disabled: !person || !ask.trim() }, 'Send');
    const note = h('textarea', { 'aria-label': 'The ask', rows: '2' }); note.value = ask;
    note.addEventListener('input', () => { ask = note.value; const m = el.querySelector('.mr-msg'); if (m && person) m.textContent = M.messageOf(f, { person: person.name, ask, due: date }); send.disabled = !person || !ask.trim(); });
    el.replaceChildren(...keep(h('h4', null, 'Hand this off'), h('p', { class: 'about' }, (f.brand ? f.brand + ': ' : '') + f.title),
      h('span', { class: 'lab' }, 'Who'), people.length ? h('div', { class: 'mr-picks' }, people.map(p => { const b = h('button', { type: 'button', 'data-p': p.name, 'aria-pressed': String(p.name === who) }, p.name); b.addEventListener('click', () => { who = p.name; paint(`[data-p="${CSS.escape(p.name)}"]`); }); return b; })) : h('p', { class: 'mr-note' }, 'Nobody is set up for this company yet.'),
      h('span', { class: 'lab' }, 'Due'), h('div', { class: 'mr-picks' }, DUE.map(x => { const b = h('button', { type: 'button', 'data-d': x, 'aria-pressed': String(x === due) }, x); b.addEventListener('click', () => { due = x; paint(`[data-d="${x}"]`); }); return b; })),
      h('label', { class: 'lab' }, 'The ask'), note,
      person ? h('span', { class: 'lab' }, `What ${person.name} gets`) : null, person ? h('pre', { class: 'mr-msg' }, msg) : null,
      h('div', { class: 'go' }, h('small', null, route ? route.words : 'Pick who, then Send.'), send),
      err ? h('p', { class: 'err', role: 'alert' }, err) : null));
    send.addEventListener('click', async () => {
      if (!person) return; send.disabled = true;
      try {
        const j = await write('morning.handoff', { flag_id: f.id, person: person.name, due: date, ask: ask.trim(), message: M.messageOf(f, { person: person.name, ask, due: date }) });
        if (j && j.error) throw new Error(j.error);
        f.state = (j && j.state) || { kind: 'handoff', person: person.name, due: date, via: route && route.via, status: 'open' };
        closePop(false); redrawFlags();
        if (route && route.via === 'message' && navigator.clipboard) { try { await navigator.clipboard.writeText(msg); } catch {} }
        toast7({ text: route && route.via === 'message' ? `Saved. The message for ${person.name} is copied; send it yourself.` : `Sent to ${person.name}.`, undo: () => setState(f, 'morning.undo', {}, 'Undone.') });
      } catch (e) { err = 'Not sent: ' + errText(e); paint('.l7-btn.yes'); }
    });
    const fx = el.querySelector(focusSel || '[data-p]') || el.querySelector('button'); if (el.isConnected) place(); if (fx) fx.focus({ preventScroll: true });
  };
  document.body.append(el); paint();
  const r = btn.getBoundingClientRect();
  el.style.left = Math.max(16, r.right + scrollX - 380) + 'px';
  place();
}
/* the big number on a flag row: the count its title leads with ("2 ads rejected"), else 1 */
/* the first number a flag's title carries, short: "3 days" -> 3d, "31 hours" -> 31h, "$158" -> $158 */
const flagFigure = f => { const m = /(\$?\d[\d,]*(?:\.\d+)?)\s*(days?|hours?)?/i.exec(String(f.title || '')); if (!m) return null; const u = m[2] ? m[2][0].toLowerCase() : ''; return m[1].replace(/,(?=\d{3}\b)/g, ',') + u; };
const flagCount = f => { const m = /^(\d+)\b/.exec(String(f.title || '')); return m ? +m[1] : 1; };
const TAGS = { ad_rejected: 'Rejected', over_budget: 'Over budget', under_break_even: 'Under break-even', client_unanswered: 'Client waiting', no_web_sales: 'No sales',
  spend_stopped: 'Spend stopped', tracking_gap: 'Tracking', factory_quiet: 'Factory', buy_box: 'Buy box', bad_review: 'Review', post_missed: 'Post missed', refunds_jump: 'Refunds', cash_floor: 'Cash' };
/* late launches are production backlog, not fires: one row that opens to every brand's count (2026-12-15) */
function lateRow(late) {
  const n = late.reduce((t, f) => t + flagCount(f), 0), brands = new Set(late.map(f => f.brand)).size;
  const list = [...late].sort((a, b) => flagCount(b) - flagCount(a));
  return h('details', { class: 'mr-flag mr-late', open: true },
    h('summary', null, h('span', { class: 'flc calm', 'aria-hidden': 'true' }, String(n)),
      h('div', { class: 'ft' }, h('span', { class: 'what' }, `${n} ${M.plural(n, 'launches')} late across ${brands} ${M.plural(brands, 'brands')}`), h('small', null, 'Production backlog, not fires.')),
      h('span', { class: 'chev', 'aria-hidden': 'true' }, svgChev())),
    h('ul', null, list.map(f => h('li', null, h('span', null, f.brand || ''), h('span', { class: 'n' }, String(flagCount(f))), h('span', null, f.facts || '')))));
}
function svgChev() { const s = sv('svg', { width: 14, height: 14, viewBox: '0 0 14 14' }); s.append(sv('path', { d: 'M3 5l4 4 4-4', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' })); return s; }
function flagList() {
  if (!DATA.flags.length) return h('p', { class: 'mr-none' }, 'No red flags.');
  const late = DATA.flags.filter(f => f.type === 'launch_late' && !f.state), rest = DATA.flags.filter(f => !late.includes(f));
  return keep(rest.map(flagRow), late.length ? lateRow(late) : null);
}
function flagsLine() {
  const open = DATA.flags.filter(f => !f.state), late = open.filter(f => f.type === 'launch_late').reduce((t, f) => t + flagCount(f), 0), fires = open.filter(f => f.type !== 'launch_late').length;
  const g = DATA.google && DATA.google.list && DATA.google.list !== 'ok';
  const parts = [fires ? `${fires} to handle` : 'Nothing on fire', late ? `${late} ${M.plural(late, 'launches')} late` : null].filter(Boolean).join(', ') + '.';
  return [parts, g ? ' Add to my tasks needs Google Tasks connected (' : null, g ? h('a', { href: '#/agency/all/backoffice/index' }, 'Back office') : null, g ? ').' : null];
}
function redrawFlags() {
  if (!EL || !EL.isConnected) return;
  const box = EL.querySelector('#mr-fl'); if (box) box.replaceChildren(...keep(flagList()));
  const line = EL.querySelector('#mr-mfl'); if (line) line.replaceChildren(...keep(flagsLine()));
}

/* ---------- the page ---------- */
function draw(el, ctx, d) {
  css(); DATA = d; EL = el;
  loadDailies();   // the client dailies: each brand card and its sheet paint from this one read (clients.js)
  const C = d.cols, live = !!(C[0] && C[0].live);
  const shown = d.brands.filter(M.hasNumbers);
  /* the top line (2026-12-15 redesign): 5:00am / 4:00pm, when it was read */
  const pick = seg7({ items: [{ id: 'am', label: '5:00am' }, { id: 'pm', label: '4:00pm' }], value: d.at, label: 'Which report', onChange: k => { if (AT === k) return; AT = k; reload(el, ctx); } });
  const asOf = d.asOf ? 'Read ' + new Date(d.asOf).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?([AP])M$/, (_, x) => x.toLowerCase() + 'm') : '';
  const top = h('div', { class: 'mr-top' }, h('div', { class: 'mr-when' }, live ? h('span', { class: 'mr-asof' }, 'Afternoon check, today so far') : null, pick, h('span', { class: 'mr-asof' }, asOf)));
  /* the glow: all brands' MER for the day, the change from the day before, four facts, Send all */
  const T = together(shown, C), t0 = T.c[0], states = shown.map(M.stateOf), judged = states.filter(x => x.tone !== 'quiet' || x.word === 'One soft day');
  const dayWord = live ? 'today so far' : M.dayWords(C[0].from).replace(/^(\w{3})\w*,/, '$1').replace(/,(?=[^,]*$)/, '');
  const chg = T.prev && t0 && t0.mer != null ? `${t0.mer >= T.prev.mer ? 'Up' : 'Down'} from ${M.xx(T.prev.mer)} on ${new Date(T.prev.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })}` : null;
  const fact = (v, w) => h('div', null, h('b', null, v), w);
  const hero = heroPanel({ label: 'All brands, ' + dayWord, kids: [h('div', { class: 'mr-hb' },
    h('div', null, h('div', { class: 'lbl' }, `All brands' MER, ${dayWord}`), h('div', { class: 'big' }, t0 && t0.mer != null ? M.xx(t0.mer) : M.DASH), chg ? h('div', { class: 'chg' }, chg) : null,
      h('div', { class: 'facts' }, fact(`${states.filter(x => x.tone === 'good').length} of ${judged.length}`, 'at goal'), fact(M.short$(t0 && t0.sales), 'sales'), fact(M.short$(t0 && t0.spend), 'ad spend'), fact(T.c[2] && T.c[2].mer != null ? M.xx(T.c[2].mer) : M.DASH, C[2].title + (C[2].live ? ' so far' : '')))),
    h('div', { class: 'mr-hline' }, h('span', { class: 'k' }, 'All brands, 14 days'), spark(sumDays(shown), null)),
    h('div', { class: 'act' }, sendAllButton()))] });
  hero.classList.add('mr-hero7');
  const empty = d.brands.filter(b => !M.hasNumbers(b));
  const brands = h('div', { class: 'mr-grid', id: 'mr-brands' }, shown.map(b => brandCard(b, d)));
  const emptyNote = empty.length ? h('p', { class: 'mr-note' }, `Not shown: ${empty.map(b => b.name).join(', ')}. No sales or ad spend are coming in for ${empty.length === 1 ? 'it' : 'them'} yet.`) : null;
  const brandSec = h('section', { class: 'mr-sec', 'aria-labelledby': 'mr-mh' }, h('div', { class: 'mr-sech' }, h('h2', { id: 'mr-mh' }, 'Brands'), h('p', null, `${C.map(c => c.title).join(', ')}: every channel's sales (store plus Amazon) over all ad spend, against each brand's goal. Online counts the online store only. Tap a brand for more. Ad calls are on the `, h('a', { href: checkinHref(null) }, 'Buying check-in'), '.')), brands, emptyNote, clientOnlyCards(shown.map(b => b.act_id)));
  const flags = h('section', { class: 'mr-sec', id: 'mr-mf', 'aria-labelledby': 'mr-mfh' }, h('div', { class: 'mr-sech' }, h('h2', { id: 'mr-mfh' }, 'Red flags'), h('p', { id: 'mr-mfl' }, ...keep(flagsLine()))), h('div', { class: 'mr-flags', id: 'mr-fl' }, ...keep(flagList())));
  const errs = (d.errors || []).length ? h('p', { class: 'mr-note', role: 'status' }, 'Not read this time, so those numbers show a dash: ' + d.errors.slice(0, 4).map(e => String(e).replace(/\.$/, '')).join('; ') + (d.errors.length > 4 ? ' and ' + (d.errors.length - 4) + ' more.' : '.')) : null;
  el.replaceChildren(h('div', { class: 'l7 mr' }, ...keep(top, errs, hero, brandSec, flags,
    /* the morning is three steps (2026-12-14): this report, the Buying check-in, then the Creator report */
    h('p', { class: 'mr-next' }, 'Next: ', h('a', { href: checkinHref() }, 'Buying check-in'), ', then ', h('a', { href: '#/agency/all/creatorday/index' }, 'Creators'), '.'))));
  ctx.setHead && ctx.setHead({ title: 'Morning report' });
}
async function reload(el, ctx) {
  const my = ++TICKET;
  const r = await readReport({ at: AT });
  if (my !== TICKET || !el.isConnected) return;
  if (!r.data) { el.replaceChildren(h('div', { class: 'l7 mr' }, stateBox({ kind: 'error', title: 'The report did not load', text: errText(r.error), action: 'Try again', onAction: () => reload(el, ctx) }))); return; }
  draw(el, ctx, r.data);
  restorePeek((r.data.brands || []).map(b => ({ id: b.act_id, name: b.name, goal_mer: b.goal_mer })));
}
const onDoc = () => closePop(false);
const onKey = e => {
  if (!POP) return;
  if (e.key === 'Escape') { e.preventDefault(); closePop(true); return; }
  if (e.key === 'Tab') { const f = [...POP.el.querySelectorAll('button:not(:disabled),textarea')]; if (!f.length) return; const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } else if (!POP.el.contains(document.activeElement)) { e.preventDefault(); a.focus(); } }
};

export default {
  title: 'Morning report',
  controls: [],
  render(el, ctx) {
    ctx.setHead && ctx.setHead({ title: 'Morning report' });
    if (!isV7()) { el.replaceChildren(h('div', { class: 'plain-body' }, h('p', null, 'The morning report opens in the new look. Turn it on from the top bar.'))); return; }
    const s = session() || {};
    if (s.role !== 'owner' || s.asClient) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'noaccess', title: 'The morning report is the owner’s', text: 'It reads both companies for the owner.' }))); return; }
    css();
    if (isSample()) setWriter(sampleWrite);
    loadDailies(true);
    el.replaceChildren(h('div', { class: 'l7 mr' }, skeleton7('bars')));
    document.addEventListener('click', onDoc); document.addEventListener('keydown', onKey);
    reload(el, ctx);
  },
  cleanup() { TICKET++; closePop(false); document.removeEventListener('click', onDoc); document.removeEventListener('keydown', onKey); EL = null; },
};
