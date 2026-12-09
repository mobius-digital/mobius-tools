/* Agency > Morning report (owner, the new look only). Cole reads it at 5:00am and 4:00pm, about 20 minutes, read only;
   the one thing it does is take each red flag (Mine) or hand it to someone (Hand off). Approved mock 2026-12-08
   (the claude.ai mock page) with Cole's six changes: Yes and No on the brand sheet's calls,
   the hand off says the exact ask and shows the message before Send, Lucky hand offs go into the person's own Google
   Tasks, a likely why line on every Mobius flag, cost per click and site conversion in the brand table, and the
   stock is not read here: it lives in the second company's own HQ app.

   The page's question: what happened yesterday in both companies, and is anything on fire?
   Top to bottom: the glow (one line per company, the open flag count), the ruler (what the three numbers on every
   card mean), the Mobius brands (store MER against goal, tap for the sheet), the Mobius flags, the second company
   (each channel on its own, never added together; what is not connected says so and what it needs), its flags.
   Read: GET /api/morning-report (reads.js). Writes, through write.js: morning.mine, morning.handoff, morning.done,
   morning.undo, and the buyer list Yes and No through pages/ads/act.js (the same path as the Buyer list). */

import { h } from '../../kit/v7-dom.js';
import { sheet7, toast7, stateBox, skeleton7 } from '../../kit/v7.js';
import { isSample, read } from '../../data.js';
import { APP_NAME } from '../../config.js';
import { write, setWriter } from '../../write.js';
import { isV7 } from '../../look.js';
import { session } from '../../session.js';
import { callsFor } from '../../calls.js';
import { quickYes, sayNo, mayWrite } from '../ads/act.js';
import { decidable } from '../ads/act-model.js';
import { metaTreeBox } from './metatree.js';
import { loadDailies, dailyStrip, dailyBlock, sendAllButton, clientOnlyCards } from './clients.js';
import { chartHover, tipTitle } from '../../kit/hovertip.js';
import { openAdPanel } from '../ads/detail.js';
import { windowFor } from '../../window.js';
import { goalFor } from '../../goals.js';
import { readReport } from './reads.js';
import { sampleWrite } from './sample.js';
import { css } from './style.js';
import * as M from './model.js';
const LUCKY = 'brand_lucky_golf';
const keep = (...a) => a.flat().filter(x => x != null && x !== false);   // replaceChildren would print null as text

let TICKET = 0, POP = null, AT = null, DATA = null, EL = null;
const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';
const esc = s => String(s == null ? '' : s);
const brandOf = id => (session().brands || []).find(b => b.id === id) || null;
const SVG = 'http://www.w3.org/2000/svg';
const sv = (tag, attrs) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };

/* ---------- small parts ---------- */
const pill = (tone, word) => h('span', { class: 'mr-pill ' + tone }, (tone === 'good' ? '↑ ' : tone === 'bad' ? '↓ ' : '') + word);
function merCol(v, g, label, sub) {
  const ok = M.atGoal(v, g);
  return h('div', null, h('div', { class: 'l' }, label),
    h('div', { class: 'num ' + (ok == null ? '' : ok ? 'g' : 'b') }, v == null ? M.DASH : (+v).toFixed(2), v == null ? null : h('small', null, 'x'),
      ok == null ? null : h('span', { class: 'mr-arr', 'aria-label': ok ? 'at goal' : 'under goal' }, ok ? '↑' : '↓')),
    h('div', { class: 's' }, sub));
}
/* one day's hover box, the same words on the card's line and the sheet's bars: the day, web sales, ad spend, store MER
   against the goal (kit/hovertip.js, the one shared box) */
function dayTip(x, goal) {
  const mer = x.mer != null ? x.mer : x.sales != null && x.spend > 0 ? x.sales / x.spend : null;
  const ok = goal && mer != null ? M.atGoal(mer, goal) : null;
  return { title: tipTitle(x.date, 'day'),
    rows: [{ name: 'Web sales', value: x.sales != null ? M.money(x.sales) : null, sw: 'var(--ember)' }, { name: 'Ad spend', value: x.spend != null ? M.money(x.spend) : null, sw: 'var(--ink-2)' },
      { name: 'Store MER', value: mer == null ? null : M.xx(mer), sw: ok == null ? 'var(--muted)' : ok ? 'var(--good)' : 'var(--bad)' }],
    notes: [ok == null ? (goal ? '' : 'No goal set.') : (ok ? 'At goal (' : 'Under goal (') + M.xx(goal) + ').'] };
}
/* the card's 14 days of store MER: hover (or tap) a day for its numbers, with a guide line (2026-12-09) */
function spark(days, goal) {
  const vals = days.map(x => x.mer);
  const w = 280, H = 56, xs = vals.filter(v => v != null);
  const svg = sv('svg', { class: 'mr-spark', viewBox: `0 0 ${w} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  const wrap = h('div', { class: 'mr-spw' }, svg);
  if (xs.length < 2) return wrap;
  const mx = Math.max(goal ? goal * 1.4 : 0, ...xs) * 1.05 || 1, x = i => i * (w / (vals.length - 1)), y = v => H - 4 - (v / mx) * (H - 8);
  chartHover(wrap, svg, { n: vals.length, xAt: i => x(i) / w, yAt: i => (vals[i] == null ? null : y(vals[i]) / H), content: i => dayTip(days[i], goal) });
  if (goal) svg.append(sv('line', { x1: 0, x2: w, y1: y(goal), y2: y(goal), stroke: 'var(--good)', 'stroke-width': 1.5, 'stroke-dasharray': '4 4', 'vector-effect': 'non-scaling-stroke', opacity: '.85' }));
  svg.append(sv('polyline', { points: vals.map((v, i) => v == null ? null : x(i).toFixed(1) + ',' + y(v).toFixed(1)).filter(Boolean).join(' '), fill: 'none', stroke: 'var(--ink)', 'stroke-opacity': '.75', 'stroke-width': 2, 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' }));
  const last = vals[vals.length - 1];
  if (last != null) svg.append(sv('circle', { cx: x(vals.length - 1), cy: y(last), r: 4, fill: goal && last >= goal ? 'var(--good)' : goal ? 'var(--bad)' : 'var(--ink)' }));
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
const rowsList = items => h('ul', { class: 'mr-rows' }, items.map(([t, sub, v, unit]) => h('li', null, h('span', { class: 't' }, t, sub ? h('small', null, sub) : null), h('span', { class: 'v' }, v != null ? h('b', null, v) : null, unit || ''))));
const offCard = (title, needs, tag = 'h3') => h('div', { class: 'mr-card mr-off' }, h('div', { class: 'mr-cardh' }, h(tag, null, title), h('span', { class: 'mr-notc' }, 'Not connected')), h('p', { class: 'why' }, needs));

/* ---------- the brand cards ---------- */
function brandCard(b, d) {
  const st = M.stateOf(b), C = d.cols, nFlags = d.flags.filter(f => f.act_id === b.act_id).length;
  const c = b.cols || [];
  const sub0 = M.short$(c[0] && c[0].spend);
  const pace = C[0] && C[0].live && c[0] && c[0].budget_pct != null ? h('p', { class: 'mr-note' }, `${Math.round(c[0].budget_pct * 100)}% of today’s budget spent.`) : null;
  /* the card is a wrapper (2026-12-09): the open button on top, the client daily strip under it (Send lives here now),
     so a button never sits inside a button */
  const open = h('button', { type: 'button', class: 'mr-bc-open', 'aria-label': `${b.name}: store MER ${M.xx(c[0] && c[0].mer)}, goal ${M.xx(b.goal_mer)}. Open details` },
    h('div', { class: 'mr-hd' }, h('span', { class: 'nm' }, b.name), pill(st.tone, st.word + (st.tone === 'quiet' ? '' : C[0] && C[0].live ? ' so far' : ' yesterday'))),
    h('div', { class: 'mr-three' }, merCol(c[0] && c[0].mer, b.goal_mer, M.colWord(C[0]), sub0), merCol(c[1] && c[1].mer, b.goal_mer, M.colWord(C[1]), M.short$(c[1] && c[1].spend)), merCol(c[2] && c[2].mer, b.goal_mer, M.colWord(C[2]), M.short$(c[2] && c[2].spend))),
    pace,
    spark(b.days14 || [], b.goal_mer),
    h('div', { class: 'mr-foot' }, h('span', null, '14 days' + (b.goal_mer ? ' · goal ' + M.xx(b.goal_mer) : '')), nFlags ? h('span', { class: 'fl' }, h('i', { class: 'mr-fdot', 'aria-hidden': 'true' }), nFlags + ' red ' + M.plural(nFlags, 'flags')) : null));
  const card = h('div', { class: 'mr-card mr-bc' + (st.tone === 'bad' ? ' flagged' : '') }, open, dailyStrip(b.act_id, b.name));
  open.addEventListener('click', () => openBrand(b, open));
  return card;
}
function totalCard(d) {
  const T = [0, 1, 2].map(i => { let s = 0, p = 0, ok = false; for (const b of d.brands) { const c = (b.cols || [])[i]; if (c && c.sales != null && c.spend != null) { s += c.sales; p += c.spend; ok = true; } } return ok ? { m: p ? s / p : null, p } : { m: null, p: null }; });
  return h('div', { class: 'mr-card total' }, h('div', { class: 'mr-hd' }, h('span', { class: 'nm' }, `All ${d.brands.length} brands`), pill('quiet', 'Together')),
    h('div', { class: 'mr-three' }, T.map((x, i) => h('div', null, h('div', { class: 'l' }, M.colWord(d.cols[i])), h('div', { class: 'num' }, x.m == null ? M.DASH : x.m.toFixed(2), x.m == null ? null : h('small', null, 'x')), h('div', { class: 's' }, M.short$(x.p))))),
    h('p', { class: 'mr-note', style: 'margin-top:16px' }, "Every brand's store sales over every brand's ad spend."));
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
    /* the one shared hover box (kit/hovertip.js): the day, web sales, ad spend, MER and at or under goal; a tap on touch */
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
  const callsBox = h('div', null, h('p', { class: 'mr-note' }, 'Reading the calls...'));
  const brand = brandOf(b.act_id);
  const body = h('div', { class: 'mr-sh mr' }, pill(st.tone, st.word), dailyBlock(b.act_id, b.name),
    metricTable([
      ['Spend', rowTd(col('spend'), M.money)], ['Web sales', rowTd(col('sales'), M.money)], ['Store MER', rowTd(col('mer'), M.xx, b.goal_mer)],
      ['New customers', rowTd(col('new_customers'), M.int)], ['CAC', rowTd(col('cac'), M.money)], ['AOV', rowTd(col('aov'), M.money)],
      ['Cost per click', rowTd(col('cpc'), M.cents)], ['Site conversion', rowTd(col('cvr'), v => M.pct(v, 1))],
    ], C),
    h('p', { class: 'mr-note' }, [b.goal_mer ? `Goal ${M.xx(b.goal_mer)} store MER.` : 'No goal set.', b.break_even ? `Break-even ${M.xx(b.break_even)}.` : '', 'CAC is ad spend over new customers. Cost per click is Meta. Site conversion is orders over store visits.'].filter(Boolean).join(' ')),
    chartBlock('Store MER by day', days.length ? `${atG} of the last ${days.length} days at goal.` : 'No days to show yet.', days, { goal: b.goal_mer, be: b.break_even, fmt: 'x',
      legend: h('div', { class: 'mr-legend' }, h('span', null, h('i', { class: 'bar' }), 'Store MER'), b.goal_mer ? h('span', null, h('i'), 'Goal ' + M.xx(b.goal_mer)) : null, b.break_even ? h('span', null, h('i', { class: 'be' }), 'Break-even ' + M.xx(b.break_even)) : null) }),
    h('div', { class: 'mr-shs' }, h('div', { class: 'mr-cardh' }, h('h3', null, 'Top 3 ads yesterday'), h('span', { class: 's' }, 'Triple Whale last click')),
      (b.top_ads || []).length ? h('div', { class: 'mr-ads' }, b.top_ads.slice(0, 3).map((a, i) => adTile(a, i, x => openAd(x, i, b)))) : h('p', { class: 'mr-ans' }, 'No ad made a sale yesterday.')),
    h('div', { class: 'mr-shs' }, h('div', { class: 'mr-cardh' }, h('h3', null, 'Calls waiting'), h('span', { class: 's' }, 'The Buyer list')), callsBox),
    brand ? metaTreeBox(brand) : null,
    h('div', { class: 'mr-shs mr-threel', style: 'grid-template-columns:repeat(2,minmax(0,1fr))' },
      lst('Launches today', (b.launches_today || []).map(x => [x.title, [x.ads != null ? x.ads + ' ' + M.plural(x.ads, 'ads') : null, x.state].filter(Boolean).join(' · '), brand && x.id ? M.cardHref(brand.slug, x.id) : null]), 'Nothing launches today.'),
      lst('Client asks open', (b.asks_open || []).map(x => ['“' + x.text + '”', [x.channel, x.who, x.hours != null ? x.hours + ' hours' : null].filter(Boolean).join(' · '), x.link || null, true]), 'No client is waiting.')),
    brand ? h('div', { class: 'mr-shfoot' }, h('a', { class: 'mr-btn', style: 'display:inline-flex;align-items:center;text-decoration:none', href: `#/brand/${encodeURIComponent(brand.slug)}/home/index` }, 'Open ' + b.name)) : null);
  if (from && from.focus) from.focus();   // Escape puts focus back on the card
  const s = sheet7({ title: b.name, body, wide: true, expand: true });
  s.el.classList.add('mr-sheet');
  fillCalls(callsBox, brand, b);
}
/* ---------- calls: one tap Yes, No with a reason, the details in a full panel ---------- */
/* Yes is one tap (2026-12-08, Cole: typing the client line first was "too tedious"): pages/ads/act.js quickYes makes the
   change with the client line written from the call's reason, and the row then shows that line with Change. The Yes
   sheet still opens when something needs a person: a change over 50%, one turned off by hand before, a failed check.
   No keeps its reason box (it is filed as a lesson for the brand's calls). */
function answerBox(c, after) {
  if (!mayWrite(c) || !decidable(c)) return h('span', { class: 'done' }, 'Answer on the Buyer list');
  const label = (c.raw && c.raw.action) || c.label || 'this call';
  const yes = h('button', { type: 'button', class: 'mr-btn pri', 'aria-label': 'Yes: ' + label }, 'Yes');
  const no = h('button', { type: 'button', class: 'mr-btn', 'aria-label': 'No: ' + label }, 'No');
  const box = h('div', { class: 'mr-yn' }, yes, no);
  const landed = res => { if (box.isConnected) box.replaceWith(saidBox(res)); after && after(res); };
  yes.addEventListener('click', async () => {
    yes.disabled = no.disabled = true; yes.textContent = 'Doing it...';
    /* onDone lands the row: at once after a one tap Yes, or later when the Yes sheet opened instead and was answered */
    let r; try { r = await quickYes(c, res => { if (res && res.decision === 'yes') landed(res); }); } catch (e) { r = { error: errText(e) }; }
    if (!(r && r.ok) && box.isConnected) { yes.disabled = no.disabled = false; yes.textContent = 'Yes'; if (r && r.error) toast7({ text: 'Not done: ' + r.error }); }
  });
  no.addEventListener('click', () => sayNo(c, res => { if (res && res.decision === 'no') landed(res); }));
  return box;
}
/* what the row says after an answer; after a Yes, the client line with Change (morning.clientline) */
function saidBox(res) {
  if (!res || res.decision !== 'yes') return h('span', { class: 'done' }, res && res.decision === 'no' ? 'Said no.' : 'Back to waiting.');
  const box = h('div', { class: 'mr-said' });
  const show = line => {
    const ch = h('button', { type: 'button', class: 'mr-link' }, 'Change');
    box.replaceChildren(...keep(h('span', { class: 'done' }, 'Done. ' + (res.summary || '')), line ? h('span', { class: 'cl' }, 'Client reads: ', h('q', null, line), ch) : null));
    ch.addEventListener('click', () => edit(line));
  };
  const edit = line => {
    const ta = h('textarea', { rows: '3', maxlength: '600', 'aria-label': 'What the client reads' }); ta.value = line || '';
    const save = h('button', { type: 'button', class: 'mr-btn pri' }, 'Save'), cancel = h('button', { type: 'button', class: 'mr-btn' }, 'Cancel');
    cancel.addEventListener('click', () => show(line));
    save.addEventListener('click', async () => {
      const v = ta.value.trim(); save.disabled = true; save.textContent = 'Saving...';
      try { const j = await write('morning.clientline', { writes: res.writes || [res.write_id], client_why: v }); if (j && j.error) throw new Error(j.error); res.client_why = (j && j.client_why) ?? v; show(res.client_why); toast7({ text: 'Client line saved.' }); }
      catch (e) { save.disabled = false; save.textContent = 'Save'; toast7({ text: 'Not saved: ' + errText(e) }); }
    });
    box.replaceChildren(h('label', { class: 'mr-lab' }, 'What the client reads', ta), h('div', { class: 'mr-cs-go' }, cancel, save));
    ta.focus();
  };
  show(res.client_why || '');
  return box;
}
/* the Buyer list's own calls for the brand (calls.js callsFor), the same calls as the Buyer list */
async function fillCalls(box, brand, b) {
  if (!brand) { box.replaceChildren(h('p', { class: 'mr-note' }, 'This brand is not on your login.')); return; }
  let r; try { r = await callsFor(brand, { mode: 'rules' }); } catch (e) { r = { calls: [], error: errText(e) }; }
  if (!box.isConnected) return;
  const open = (r.calls || []).filter(c => !c.decided && !c.expired);
  if (r.error && !open.length) { box.replaceChildren(h('p', { class: 'mr-note' }, 'The calls could not be read: ' + r.error)); return; }
  if (!open.length) { box.replaceChildren(h('p', { class: 'mr-note' }, 'No calls waiting.')); return; }
  box.replaceChildren(...keep(h('ul', { class: 'mr-calls' }, open.slice(0, 8).map(c => {
    const raw = c.raw || {};
    const t = h('button', { type: 'button', class: 't', 'aria-label': 'Details: ' + (raw.action || c.label || 'call') + ', ' + (raw.name || c.objectName || '') },
      raw.action || c.label || 'Call', h('small', null, [raw.name || c.objectName, raw.why].filter(Boolean).join(' · ')), h('span', { class: 'more' }, 'Details'));
    t.addEventListener('click', () => openCall(c, brand, b));
    return h('li', null, t, answerBox(c));
  })), open.length > 8 ? h('p', { class: 'mr-note' }, `${open.length - 8} more on the Buyer list.`) : null));
}
/* back to the brand sheet this came from; the second company's ads have no brand sheet, so no back */
const backTo = b => { if (!b || !b.cols) return null; const x = h('button', { type: 'button', class: 'mr-back' }, '‹ ' + b.name); x.addEventListener('click', () => openBrand(b)); return x; };
const adsHref = (brand, q) => `#/brand/${encodeURIComponent(brand.slug)}/ads/meta${q ? '?' + q : ''}`;
/* one call in a full panel (2026-12-08: the details were a small popup that could not be made bigger) */
function openCall(c, brand, b) {
  const raw = c.raw || {};
  const where = [raw.campaign || null, raw.adset && raw.adset !== raw.name ? raw.adset : null].filter(Boolean);
  const target = c.level === 'ad' && (raw.ad_id || c.objectId) ? 'ad=' + encodeURIComponent(raw.ad_id || c.objectId) : c.objectId ? 'row=' + encodeURIComponent(raw.adset_id || c.objectId) : '';
  const facts = (c.facts || []).filter(f => f && f.label);
  const said = h('div', { class: 'mr-callact' }, answerBox(c));
  const body = h('div', { class: 'mr-sh mr' }, backTo(b),
    h('p', { class: 'mr-call-what' }, raw.action || c.label || 'Call'),
    h('p', { class: 'mr-call-on' }, [M.levelWord(c.level), c.objectName || raw.name].filter(Boolean).join(': '), where.length ? h('small', null, 'In ' + where.join(', ')) : null),
    facts.length ? h('div', { class: 'mr-facts' }, facts.map(f => h('div', { class: f.tone === 'bad' ? 'b' : f.tone === 'good' ? 'g' : '' }, h('span', null, f.label), h('b', null, f.value)))) : null,
    c.reason || raw.why_full ? h('div', { class: 'mr-shs' }, h('h3', null, 'Why'), h('p', { class: 'mr-ans' }, c.reason || raw.why_full)) : null,
    c.goal && c.goal.name ? h('p', { class: 'mr-note' }, 'Judged on ' + c.goal.name + (c.window && c.window.label ? ', ' + c.window.label.toLowerCase() : '') + '.') : null,
    c.aiNote ? h('p', { class: 'mr-note' }, c.aiNote) : null,
    said,
    h('div', { class: 'mr-shfoot' }, brand ? h('a', { class: 'mr-btn', href: adsHref(brand, target) }, 'Open in Ads') : null));
  const s = sheet7({ title: (raw.action || c.label || 'Call'), body, wide: true, expand: true }); s.el.classList.add('mr-sheet');
}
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
    h('div', { class: 'mr-shfoot' }, brand && meta ? h('a', { class: 'mr-btn pri', href: adsHref(brand, 'ad=' + encodeURIComponent(a.ad_id)) }, 'Open the ad in Ads') : null,
      setBtn = brand && meta && a.adset_id ? setLink(brand, a.adset_id) : null,
      brand && !meta ? h('a', { class: 'mr-btn', href: `#/brand/${encodeURIComponent(brand.slug)}/ads/${encodeURIComponent(a.platform)}` }, 'Open ' + M.platformWord(a.platform) + ' in Ads') : null));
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
const setLink = (brand, id) => h('a', { class: 'mr-btn', href: adsHref(brand, 'row=' + encodeURIComponent(id)) }, 'Open its ad set');
const LIVE = new Map();
async function readLive(brand) {
  const hit = LIVE.get(brand.id);
  if (hit && Date.now() - hit.at < 5 * 60e3) return hit.j;
  const j = await read('/api/meta/live?act=' + encodeURIComponent(brand.id), { worker: 'ah', maxAge: 5 * 60e3 });
  if (!j || j.error) throw new Error((j && j.error) || 'Meta did not answer.');
  LIVE.set(brand.id, { at: Date.now(), j });
  return j;
}

/* ---------- the second company ---------- */
function channelCard(ch, d) {
  const C = d.cols;
  const cells = [0, 1, 2].map(i => { const c = ch.cols[i] || {}; const k = ch.unit === 'shows' ? c.orders : c.orders; return h('div', null, h('div', { class: 'l' }, M.colWord(C[i])), h('div', { class: 'num' }, M.short$(c.sales)), h('div', { class: 's' }, k == null ? M.DASH : k + ' ' + M.plural(k, ch.unit || 'orders'))); });
  const extra = ch.extra ? h('div', { class: 'mr-extra' }, ch.extra) : null;
  const card = h('button', { type: 'button', class: 'mr-card', 'aria-label': ch.label + ' details' }, h('div', { class: 'mr-hd' }, h('span', { class: 'nm' }, ch.label), h('span', { class: 'src' }, ch.src || '')), h('div', { class: 'mr-three' }, cells), extra);
  card.addEventListener('click', () => openChannel(ch, card));
  return card;
}
function openChannel(ch) {
  const C = DATA.cols, money = ch.cols.map(c => (c || {}).sales ?? null);
  const rows = [['Sales', rowTd(money, M.money)], [ch.unit === 'shows' ? 'Shows' : 'Orders', rowTd(ch.cols.map(c => (c || {}).orders ?? null), M.int)]];
  if (ch.key === 'website') rows.push(['Store MER', rowTd(ch.cols.map(c => (c || {}).mer ?? null), M.xx, ch.goal)]);
  if (ch.key === 'whatnot') rows.push(['Buyers', rowTd(ch.cols.map(c => (c || {}).buyers ?? null), M.int)]);
  const body = h('div', { class: 'mr-sh mr' }, metricTable(rows, C),
    ch.days ? chartBlock(ch.key === 'website' ? 'Store MER by day' : 'Sales by day', '', ch.days, { goal: ch.goal, fmt: ch.key === 'website' ? 'x' : '$' }) : null,
    (ch.top || []).length ? h('div', { class: 'mr-shs' }, h('div', { class: 'mr-cardh' }, h('h3', null, 'Top products yesterday')), rowsList(ch.top.map(p => [p[0], p[1] + ' sold', M.money(p[2])]))) : null);
  const s = sheet7({ title: ch.label, body, wide: true }); s.el.classList.add('mr-sheet');
}
function luckySection(d) {
  const L = d.lucky || {}, NC = new Map((L.not_connected || []).map(x => [x.key, x]));
  const name = L.name || 'Second company';
  const cards = [];
  if (L.website && L.website.cols) {
    const c0 = L.website.cols[0] || {}, ok = M.atGoal(c0.mer, L.website.goal_mer);
    cards.push(channelCard({ key: 'website', label: 'Website', src: 'Online store', cols: L.website.cols, goal: L.website.goal_mer, days: L.website.days14, unit: 'orders',
      extra: h('span', null, 'Store MER, ' + M.colWord(d.cols[0]).toLowerCase(), h('b', { class: ok == null ? '' : ok ? 'g' : 'b' }, M.xx(c0.mer))) }, d));
  } else cards.push(offCard('Website', 'Website numbers are not in yet.'));
  for (const key of ['amazon', 'tiktok', 'whatnot']) {
    const ch = (L.channels || []).find(x => x.key === key);
    if (ch) cards.push(channelCard({ ...ch, src: key === 'whatnot' ? 'Shows' : key === 'tiktok' ? 'Shop' : 'Seller Central' }, d));
    else { const n = NC.get(key) || { label: key === 'amazon' ? 'Amazon' : key === 'tiktok' ? 'TikTok Shop' : 'Whatnot', needs: 'Not read by ' + APP_NAME + ' yet.' }; cards.push(offCard(n.label, n.needs)); }
  }
  const ads = L.ads;
  const cr = L.creators;
  const creatorsCard = cr ? h('div', { class: 'mr-card' }, h('div', { class: 'mr-cardh' }, h('h3', null, 'Creators'), h('span', { class: 's' }, 'Creator program')),
    rowsList([['Videos waiting for review', cr.oldest_days != null ? `oldest ${cr.oldest_days} ${M.plural(cr.oldest_days, 'days')}` : null, M.int(cr.videos_waiting)],
      ['Payouts due', `${M.money(cr.payouts_owed)} owed · ${M.money(cr.payouts_listed)} on the payout list`, M.money((+cr.payouts_owed || 0) + (+cr.payouts_listed || 0))],
      ...(cr.posted_week != null ? [['Creators who posted this week', null, M.int(cr.posted_week)]] : [])])) : offCard('Creators', 'The creator numbers could not be read.');
  const keyCard = (key, label) => (NC.get(key) ? offCard(label, NC.get(key).needs) : L[key] ? h('div', { class: 'mr-card' }, h('div', { class: 'mr-cardh' }, h('h3', null, label)), rowsList(L[key].rows || [])) : offCard(label, 'Not read by ' + APP_NAME + ' yet.'));
  return h('section', { class: 'mr-sec', 'aria-labelledby': 'mr-lh' },
    h('div', { class: 'mr-sech' }, h('h2', { id: 'mr-lh' }, name), h('p', null, 'Each channel on its own, never added together.')),
    h('div', { class: 'mr-grid4' }, cards),
    h('div', { class: 'mr-stack' },
      ads ? h('div', { class: 'mr-card' }, h('div', { class: 'mr-cardh' }, h('h3', null, 'Ads, top 3 yesterday'), h('span', { class: 's' }, 'Meta · Triple Whale last click')),
        h('p', { class: 'mr-ans' }, `Spend ${M.money(ads.spend)}, ${M.int(ads.sales)} ${M.plural(ads.sales, 'sales')} credited.`),
        (ads.top || []).length ? h('div', { class: 'mr-ads' }, ads.top.slice(0, 3).map((a, i) => adTile(a, i, brandOf(LUCKY) ? x => openAd(x, i, { act_id: LUCKY, name: name }) : null))) : h('p', { class: 'mr-note' }, 'No ad made a sale yesterday.')) : offCard('Ads', 'The ads could not be read.'),
      h('div', { class: 'mr-grid2' }, keyCard('factories', 'Factories'), creatorsCard, keyCard('customers', 'Customers'), keyCard('social', 'Social')),
      keyCard('cash', 'Cash')));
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
  const row = h('div', { class: 'mr-flag' + (f.state ? ' done' : ''), 'data-f': f.id }, h('span', { class: 'mk', 'aria-hidden': 'true' }),
    h('div', { class: 'ft' }, h('span', { class: 'what' }, (f.brand ? f.brand + ': ' : '') + f.title), f.facts ? h('small', null, f.facts) : null, f.why ? h('span', { class: 'why' }, f.why) : null));
  if (f.state) {
    const st = h('div', { class: 'state' }, M.stateWords(f.state));
    if (f.state.kind === 'handoff' && f.state.status !== 'done' && f.state.via === 'message') { const b = h('button', { type: 'button', class: 'mr-link' }, 'Mark done'); b.addEventListener('click', () => setState(f, 'morning.done', {}, 'Marked done.')); st.append(b); }
    const u = h('button', { type: 'button', class: 'mr-link' }, 'Undo'); u.addEventListener('click', () => setState(f, 'morning.undo', {}, 'Undone.')); st.append(u);
    row.append(st);
  } else {
    const mine = h('button', { type: 'button', class: 'mr-btn' }, 'Mine');
    mine.addEventListener('click', e => { e.stopPropagation(); mine.disabled = true; setState(f, 'morning.mine', { title: (f.brand ? f.brand + ': ' : '') + f.title, notes: [f.facts, f.why, f.link].filter(Boolean).join('\n') }, 'On The List.').finally(() => { mine.disabled = false; }); });
    const hand = h('button', { type: 'button', class: 'mr-btn', 'aria-haspopup': 'dialog' }, 'Hand off');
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
    const send = h('button', { type: 'button', class: 'mr-btn pri', disabled: !person || !ask.trim() }, 'Send');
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
      } catch (e) { err = 'Not sent: ' + errText(e); paint('.mr-btn.pri'); }
    });
    const fx = el.querySelector(focusSel || '[data-p]') || el.querySelector('button'); if (el.isConnected) place(); if (fx) fx.focus({ preventScroll: true });
  };
  document.body.append(el); paint();
  const r = btn.getBoundingClientRect();
  el.style.left = Math.max(16, r.right + scrollX - 380) + 'px';
  place();
}
function flagList(company) {
  const fl = DATA.flags.filter(f => f.company === company);
  if (!fl.length) return company === 'lucky' && (DATA.lucky.not_connected || []).length > 1
    ? h('p', { class: 'mr-none' }, 'None can fire yet: ' + DATA.lucky.not_connected.map(x => x.label).join(', ') + ' are not connected.')
    : h('p', { class: 'mr-none' }, 'No red flags.');
  return fl.map(flagRow);
}
function redrawFlags() {
  if (!EL || !EL.isConnected) return;
  for (const c of ['mobius', 'lucky']) { const box = EL.querySelector('#mr-fl-' + c); if (box) box.replaceChildren(...keep(flagList(c))); }
  const n = M.openCounts(DATA.flags); const g = EL.querySelector('.mr-glass');
  if (g) { g.querySelector('.num').textContent = String(n.all); g.querySelector('.s').textContent = `${n.mobius} Mobius · ${n.lucky} ${(DATA.lucky && DATA.lucky.name) || 'second company'}`; }
}

/* ---------- the page ---------- */
function draw(el, ctx, d) {
  css(); DATA = d; EL = el;
  loadDailies();   // the client dailies: each brand card and its sheet paint from this one read (clients.js)
  const C = d.cols, live = !!(C[0] && C[0].live);
  const mo = M.mobiusLine(d.brands, live), lu = M.luckyLine(d.lucky, live);
  const n = M.openCounts(d.flags), lname = (d.lucky && d.lucky.name) || 'Second company';
  const glass = h('button', { type: 'button', class: 'mr-glass' }, h('div', { class: 'lab' }, 'Red flags'), h('div', { class: 'num' }, String(n.all)), h('div', { class: 's' }, `${n.mobius} Mobius · ${n.lucky} ${lname}`));
  glass.addEventListener('click', () => { const first = el.querySelector('.mr-flag:not(.done)'); (first ? first.closest('section') : el.querySelector('#mr-mf')).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); });
  const seg = h('span', { class: 'mr-seg', role: 'group', 'aria-label': 'Which read' });
  for (const [k, w] of [['am', '5:00am read'], ['pm', '4:00pm read']]) { const b = h('button', { type: 'button', 'aria-pressed': String(d.at === k) }, w); b.addEventListener('click', () => { if (AT === k) return; AT = k; reload(el, ctx); }); seg.append(b); }
  const asOf = d.asOf ? 'Read ' + new Date(d.asOf).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';
  const hero = h('section', { class: 'mr-hero', 'aria-labelledby': 'mr-h1' },
    h('div', { class: 'kick' }, live ? 'Afternoon check' : d.kind === 'monday' ? 'Morning report, Monday' : d.kind === 'first' ? 'Morning report, the 1st' : 'Morning report'),
    h('h1', { id: 'mr-h1' }, live ? 'Today so far' : 'Yesterday, ' + M.dayWords(C[0].from).replace(/,(?=[^,]*$)/, '')),
    h('div', { class: 'mr-lines' },
      h('p', { class: 'mr-line' }, h('span', { class: 'who' }, 'Mobius Digital'), h('span', null, h('b', null, mo.lead), ' ', mo.rest)),
      h('p', { class: 'mr-line' }, h('span', { class: 'who' }, lname), h('span', null, lu.parts.map(p => (p.b ? h('b', null, p.b) : p.t)), lu.tail))),
    glass);
  const ruler = h('div', { class: 'mr-ruler', role: 'note', 'aria-label': 'What the three numbers mean' },
    h('div', { class: 'what' }, 'Every card reads left to right: ', h('b', null, C.map(c => c.title).join(', ')), '. Brand cards are against their goal.'),
    h('div', { class: 'mr-cols3' }, C.map(c => h('span', null, c.title, h('i', null, c.range)))));
  const shown = d.brands.filter(M.hasNumbers), empty = d.brands.filter(b => !M.hasNumbers(b));
  const brands = h('div', { class: 'mr-grid4', id: 'mr-brands' }, shown.map(b => brandCard(b, d)), shown.length > 1 ? totalCard({ ...d, brands: shown }) : null);
  const emptyNote = empty.length ? h('p', { class: 'mr-note' }, `Not shown: ${empty.map(b => b.name).join(', ')}. No store sales or ad spend are coming in for ${empty.length === 1 ? 'it' : 'them'} yet.`) : null;
  const mflags = h('section', { class: 'mr-sec', id: 'mr-mf', 'aria-labelledby': 'mr-mfh' }, h('div', { class: 'mr-sech' }, h('h2', { id: 'mr-mfh' }, 'Mobius red flags'), h('p', null, 'Mine puts it on The List. Hand off sends it to someone.')), h('div', { class: 'mr-card mr-flags', id: 'mr-fl-mobius' }, flagList('mobius')));
  const lflags = h('section', { class: 'mr-sec', id: 'mr-lf', 'aria-labelledby': 'mr-lfh' }, h('div', { class: 'mr-sech' }, h('h2', { id: 'mr-lfh' }, lname + ' red flags')), h('div', { class: 'mr-card mr-flags', id: 'mr-fl-lucky' }, flagList('lucky')));
  const brandSec = h('section', { class: 'mr-sec', 'aria-labelledby': 'mr-mh' }, h('div', { class: 'mr-sech' }, h('h2', { id: 'mr-mh' }, 'Mobius brands'), h('p', null, 'Store MER = online store sales over all ad spend. Tap a brand. Each card sends its daily.'), sendAllButton()), brands, emptyNote, clientOnlyCards(shown.map(b => b.act_id)));
  const lucky = luckySection(d);
  const phone = matchMedia('(max-width: 767px)').matches;
  const google = d.google && (d.google.list !== 'ok' || d.google.lucky !== 'ok') ? h('p', { class: 'mr-note', role: 'status' }, googleWords(d.google)) : null;
  const errs = (d.errors || []).length ? h('p', { class: 'mr-note', role: 'status' }, 'Not read this time, so those numbers show a dash: ' + d.errors.slice(0, 4).map(e => String(e).replace(/\.$/, '')).join('; ') + (d.errors.length > 4 ? ' and ' + (d.errors.length - 4) + ' more.' : '.')) : null;
  el.replaceChildren(h('div', { class: 'l7 mr' }, ...keep(
    h('div', { class: 'mr-when' }, seg, h('span', { class: 'mr-asof' }, asOf)), google, errs, hero,
    ...(phone ? [mflags, lflags, ruler, brandSec, lucky] : [ruler, brandSec, mflags, lucky, lflags]))));
  ctx.setHead && ctx.setHead({ title: 'Morning report' });
}
function googleWords(g) {
  const parts = [];
  if (g.list === 'no_access') parts.push('Mine cannot reach your Google Tasks yet (the Tasks permission is not granted).');
  else if (g.list === 'not_found') parts.push('Mine needs a Google Tasks list called The List.');
  else if (g.list && g.list !== 'ok') parts.push('Mine: ' + g.list);
  if (g.lucky === 'no_access') parts.push('Hand offs into Google Tasks are not allowed on the second company’s Google yet, so they go as a message to copy.');
  return parts.join(' ');
}
async function reload(el, ctx) {
  const my = ++TICKET;
  const r = await readReport({ at: AT });
  if (my !== TICKET || !el.isConnected) return;
  if (!r.data) { el.replaceChildren(h('div', { class: 'l7 mr' }, stateBox({ kind: 'error', title: 'The report did not load', text: errText(r.error), action: 'Try again', onAction: () => reload(el, ctx) }))); return; }
  draw(el, ctx, r.data);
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
