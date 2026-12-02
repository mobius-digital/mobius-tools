/* Customers, v7 look (Cole's Dec 1 walkthrough; the flagship page of the new look, Dec 2). Drawn by
   pages/customers/value.js when html[data-look="v7"] is on.
   Benchmarks: Wellcopy and Lifetimely "time between orders" (repeat timing by order number), Peel (LTV by cohort grid,
   audience overlap, "what to send next" ideas), Triple Whale (Product Journey from a chosen first product, cohorts with
   payback, Channel Overlap).

   The story reads top to bottom: who comes back, when, what they buy next, what to do about it, then the detail.
     story        one paragraph from the numbers below ("About 3 in 10 customers buy again. Most often ...")
     tiles        90-day LTV, cost to win a customer, LTV / cost, repeat rate
     timing       days to the 2nd, 3rd and 4th order as bars side by side in the same 30 day buckets, a sentence on top
     journey      what first-time buyers of a product (or category) buy in their 2nd order: pick a first product, its
                  flow to the next ones (customers, share of the ones who came back, days later), a sentence on top
     ideas        what to offer next: labeled suggestions built from the two blocks above, never sent or scheduled
     worth        what a customer is worth over time against what one costs to win, payback marked
     cohorts      the cohort grid: sales per customer by month since the first order, shaded, payback month outlined
     overlap      the channel Venn and the ranked ad paths
   Every block says the window it uses in its head (Cole: "unclear what window it uses"). Numbers come from metrics.js
   shapers and the /api/customers answer; nothing is worked out here beyond shares and the cohort average row. */

import { h, addStyles, svgNode, segmented } from '../../kit.js';
import { numText } from '../../kit/number.js';
import * as M from '../../metrics.js';
import { sized, hoverLayer, esc, linesChart, barPath, niceMax, axisText, V7_CSS } from '../metric/v7.js';
import { tipAt, hideFor, markHover } from '../../kit/hovertip.js';

/* marks drawn with data-tip-t / -n / -v (journey ribbons, overlap callouts) read in the shared box, beside the mark */
const markTips = root => root.querySelectorAll('[data-tip-t]').forEach(el => markHover(el, () => ({ title: el.getAttribute('data-tip-t'),
  rows: [{ name: el.getAttribute('data-tip-n') || '', value: el.getAttribute('data-tip-v') || '', sw: 'none' }] })));
import { monthName, nth, storySentence, timingSentence, timingFollow, journeySentence, ideaText, monthWords, realName, namedNext, noLongerSold, phoneNow } from './model.js';
import { sourceLogo } from '../../icons.js';

const okN = v => v != null && v !== '' && isFinite(+v);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const longDate = d => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) + ', ' + d.slice(0, 4) : '');
const CH = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', pinterest: 'Pinterest' };
const chId = name => { const n = String(name || '').toLowerCase(); return Object.keys(CH).find(k => n.includes(k)) || null; };
const pct = v => (okN(v) ? Math.round(v * 100) + '%' : '');

function sec(title, when, ...kids) {
  return h('section', { class: 'cv-sec' }, h('header', { class: 'cv-h' }, h('h2', null, title), when ? h('span', { class: 'cv-when' }, when) : null), ...kids);
}
function tile(label, value, line, tone) {
  return h('div', { class: 'cv-tile' + (tone ? ' ' + tone : '') }, h('span', { class: 'cv-tl' }, label), h('b', { class: 'cv-tv num' }, value), h('span', { class: 'cv-ts' }, line));
}

/** renderV7(el, ctx, d): appends the page. d: { answer, cost, paths } from value.js load(). */
export function renderV7(el, ctx, d) {
  addStyles('mx-v7-styles', V7_CSS);
  addStyles('cv7-styles', CSS);
  const cur = (ctx.brand && ctx.brand.currency) || 'USD';
  const j = d.answer.journey;
  const mctx = { brand: ctx.brand, win: ctx.win, asOf: d.asOf };
  const tiles = M.valueTilesFrom(d.answer, d.cost, mctx);
  const curve = M.ltvCurveFrom(d.answer, tiles.cost, mctx);
  const timing = M.repeatTimingFrom(d.answer, mctx);
  const journey = M.productJourneyFrom(d.answer, mctx, { by: 'product' });
  const ideas = M.nextOfferIdeasFrom(d.answer, mctx);
  const hist = j.history || {};
  const allHist = 'All order history, ' + longDate(hist.from) + ' to ' + longDate(hist.to);
  const page = h('div', { class: 'cv' });

  /* the story: the page in one paragraph, from the same numbers as the blocks under it */
  const story = storySentence(tiles.repeat.value, timing, journey);
  if (story) page.append(h('p', { class: 'cv-story' }, story));

  /* the tiles: headline numbers in the app's data orange (Cole's one orange rule); green or red only for the one goal
     state (LTV over cost) */
  const t = tiles;
  const ratioTone = okN(t.ratio.value) ? (t.ratio.value >= 1 ? 'good' : 'bad') : null;
  page.append(h('div', { class: 'cv-tiles' },
    tile('Repeat rate', okN(t.repeat.value) ? numText(t.repeat.value, 'pct') : 'Not in yet', 'Customers who ordered 2 or more times'),
    tile('90-day LTV', okN(t.ltv.value) ? numText(t.ltv.value, 'money', { cur }) : 'Not in yet', 'Sales per customer in their first 90 days'),
    tile('Cost to win a customer', okN(t.cost.value) ? numText(t.cost.value, 'money', { cur }) : 'Not in yet', 'Ad spend over new customers, last 90 days'),
    tile('LTV / cost', okN(t.ratio.value) ? numText(t.ratio.value, 'ratio') : 'Not in yet', okN(t.ratio.value) ? (t.ratio.value >= 1 ? 'Pays back their cost within 90 days' : 'Not paid back within 90 days') : (t.ratio.stateNote || ''), ratioTone)));

  /* when they come back: 2nd, 3rd and 4th order side by side in the same buckets (Wellcopy), a sentence on top */
  if (timing.state === 'ok' && timing.series.length) {
    const say = timingSentence(timing), follow = timingFollow(timing);
    page.append(sec('When customers buy again', allHist,
      say ? h('p', { class: 'cv-lead' }, say) : null,
      timingChart(timing),
      follow ? h('p', { class: 'cv-say' }, follow) : null,
      timing.series.length === 1 ? h('p', { class: 'cv-say muted' }, 'The 3rd and 4th order show here after the next customer data update.') : null));
  }

  /* what they buy next: pick a first product, see what the ones who came back bought in their 2nd order */
  if (journey.state === 'ok') page.append(journeySection(d.answer, mctx, journey));

  /* what to offer next: suggestions only, built from the two blocks above */
  if (ideas.ideas.length) page.append(ideasSection(ideas.ideas));

  /* worth vs cost: days spaced as days from the first order, the payback day marked on the chart */
  if (curve.points.filter(p => okN(p.ltv) && !p.low).length >= 1) {
    const first = okN(j.first_aov) ? +j.first_aov : null;
    /* thin points (under 30 customers old enough) and empty ones are left out, so the line ends at the last real
       point; a running total never steps down, so a later point that reads lower (fewer, different customers) is
       held at the one before it */
    const real = curve.points.filter(p => okN(p.ltv) && !p.low);
    let hold = first != null ? first : 0, holdA = first != null && curve.margin != null ? first * curve.margin : 0;
    const steady = real.map(p => { hold = Math.max(hold, +p.ltv); holdA = curve.margin != null ? Math.max(holdA, hold * curve.margin) : null; return { ...p, ltv: hold, afterCost: holdA }; });
    const pts = [...(first != null ? [{ days: 0, ltv: first, afterCost: curve.margin != null ? first * curve.margin : null, customers: null }] : []), ...steady];
    const labels = pts.map(p => (p.days === 0 ? 'First order' : 'Day ' + p.days));
    const cost = curve.cost;
    const payback = curve.payback === 'first_order' ? 'The first order already pays back the cost to win, after product cost.'
      : curve.payback === 'about' ? `After product cost, a new customer pays back what they cost to win in about ${curve.paybackDays} days.`
      : curve.payback === 'never' ? 'Not paid back within a year, after product cost.'
      : curve.margin == null ? 'Add product costs in Brand settings to see when a customer pays back.' : '';
    const marker = curve.payback === 'about' && cost != null ? { x: curve.paybackDays, y: cost, label: 'Paid back, day ' + curve.paybackDays } : null;
    const chart = linesChart({ cur: pts.map(p => p.ltv), prev: curve.margin != null ? pts.map(p => p.afterCost) : null, prevSolid: true, labels, xs: pts.map(p => p.days), format: 'money',
      goal: cost, goalLabel: 'Cost to win', names: { cur: 'Sales per customer' }, height: 280, fill: false, marker,
      tipTitle: i => ({ title: labels[i] + (pts[i].customers != null ? ', ' + numText(pts[i].customers, 'count') + ' customers' : ''), lines: [{ cls: 'cur', label: 'Sales per customer', value: numText(pts[i].ltv, 'money', { cur }) },
        curve.margin != null ? { cls: 'aft', label: 'After product cost', value: numText(pts[i].afterCost, 'money', { cur }) } : null].filter(Boolean),
        note: cost != null && okN(pts[i].ltv) ? (pts[i].ltv >= cost ? numText(pts[i].ltv / cost, 'ratio') + ' the cost to win' : 'Under the cost to win') : null }) });
    page.append(sec('What a customer is worth over time', allHist,
      payback ? h('p', { class: 'cv-lead' }, payback) : null,
      h('div', { class: 'cv-lg' }, h('span', null, h('i', { class: 'sw cur' }), 'Sales per customer'), curve.margin != null ? h('span', null, h('i', { class: 'sw aft' }), 'After product cost') : null, cost != null ? h('span', null, h('i', { class: 'sw dash' }), 'Cost to win a customer, last 90 days') : null),
      chart));
  }

  /* the cohort grid */
  const grid = cohortGrid(j.cohorts || [], cur);
  if (grid) page.append(sec('Sales per customer, by first order month', grid.dataset.range + '. Each row is the customers whose first order was that month (30 or more)', grid));

  /* the channels: the Venn first (Triple Whale's Channel Overlap), the ranked paths under it */
  const ov = d.paths ? M.overlapFrom(d.paths, mctx) : null;
  const paths = ov && ov.state === 'ok' ? pathList(ov) : null;
  const venn = d.paths ? vennPicker(d.paths, cur) : null;
  if (venn) page.append(sec('Which ad channels reached the same buyers', (ctx.win.label ? ctx.win.label + ', ' : '') + (ctx.win.dates || '') + ', orders with an ad click', venn));
  if (paths) page.append(sec('Which ads buyers clicked before they ordered', (ctx.win.label ? ctx.win.label + ', ' : '') + (ctx.win.dates || '') + ', orders with an ad click', paths));

  el.append(page);
}

/* ---------- repeat timing: bars side by side by order number ---------- */
/* One hue, the vivid step for the 2nd order, deeper for the 3rd and 4th; every step 3:1 or more against the card in both
   themes (light #E2661A 3.4, #A8400A, #6E2504 on #FFFFFF; dark #FFA060, #DA6A22, #A84D14 3.3 on #151311), and the
   dataviz ordinal check passes in both. Text never wears these colors. */
const ORDER_CLS = { 2: 'o2', 3: 'o3', 4: 'o4' };
function timingChart(tm) {
  /* Cole: plain counts of people, no medians. Bars are people per bucket per order number. The share of that order's
     buyers rides in the sentence, the hover and the table (Dec 2), so a 4th order with far fewer people compares by
     shape; the bars themselves stay counts. */
  const n = tm.ranges.length, S = tm.series, k = S.length;
  const max = Math.max(...S.flatMap(s => s.counts.filter(okN)));
  const { top, step } = niceMax(max);
  const L = 44, R = 8, T = 22, H = 300;
  const short = r => (r.to == null ? r.from + '+' : r.from + '-' + r.to);
  const geo = W => { const pw = W - L - R, slot = pw / n; const tilt = slot < 46; return { pw, slot, tilt, B: tilt ? 70 : 50 }; };
  const draw = W => {
    const { pw, slot, tilt, B } = geo(W), ph = H - T - B, gap = 2;
    const bw = Math.max(4, Math.min(26, (slot * 0.74 - gap * (k - 1)) / k));
    const y = v => T + ph - (v / top) * ph;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="People by days since the order before, for the ${esc(S.map(x => nth(x.order)).join(', '))} order">`;
    for (let v = 0; v <= top + 1e-9; v += step) s += `<line class="v7c-g${v === 0 ? ' base' : ''}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="v7c-ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${esc(axisText(v, 'count'))}</text>`;
    const base = T + ph;
    for (let i = 0; i < n; i++) {
      const cx = L + slot * i + slot / 2, x0 = cx - (k * bw + (k - 1) * gap) / 2;
      S.forEach((sr, si) => {
        const v = sr.counts[i];
        if (!okN(v) || v <= 0) return;
        const hh = Math.max(1, (v / top) * ph);
        s += `<path class="cv-tb ${ORDER_CLS[sr.order] || 'o4'}" data-i="${i}" d="${barPath(x0 + si * (bw + gap), y(v), bw, hh)}"/>`;
        /* one direct label: the tallest bar of the 2nd order, as a count */
        if (si === 0 && i === sr.top && bw >= 16) s += `<text class="cv-tbv" x="${x0 + bw / 2}" y="${y(v) - 6}" text-anchor="middle">${esc(numText(v, 'count'))}</text>`;
      });
      /* ticks: the whole range when the slot is wide, a short one, tilted, on a phone */
      s += tilt ? `<text class="v7c-ax" transform="translate(${cx + 3},${base + 12}) rotate(-40)" text-anchor="end">${esc(short(tm.ranges[i]))}</text>`
        : `<text class="v7c-ax" x="${cx}" y="${base + 17}" text-anchor="middle">${esc(slot < 80 ? short(tm.ranges[i]) : tm.ranges[i].label.replace(/ days$/, ''))}</text>`;
    }
    s += `<text class="v7c-ax cv-axt" x="${L + pw / 2}" y="${H - 4}" text-anchor="middle">Days since the order before</text>`;
    return s + '</svg>';
  };
  const chart = sized(draw, { height: H, hover: (box, svg, tip, W) => {
    const { slot, B } = geo(W);
    hoverLayer(box, svg, tip, { n, x: i => L + slot * i + slot / 2, plotTop: T, plotBottom: H - B, sw: { o2: 'var(--cv-o2)', o3: 'var(--cv-o3)', o4: 'var(--cv-o4)' }, rows: i => ({
      title: tm.ranges[i].label + ' after the order before',
      lines: S.map(sr => ({ cls: ORDER_CLS[sr.order] || 'o4', label: nth(sr.order) + ' order', value: numText(sr.counts[i], 'count') + ' people' + (okN(sr.shares[i]) ? ', ' + pct(sr.shares[i]) : '') })),
      note: 'Share of each order’s buyers' }) });
    box.setAttribute('aria-label', 'Repeat timing chart. Arrow keys move along the time buckets.');
  } });
  const legend = h('div', { class: 'cv-lg cv-tlg' }, S.map(sr => h('span', null, h('i', { class: 'sw ' + (ORDER_CLS[sr.order] || 'o4') }), h('b', null, nth(sr.order) + ' order'), h('span', { class: 'muted' }, 'of ' + numText(sr.total, 'count') + ' people'))));
  /* the table view under the chart: every count, for a screen reader and for anyone who wants the numbers */
  const table = h('details', { class: 'cv-fold' }, h('summary', null, 'See the numbers'),
    h('div', { class: 'cv-gwrap' }, h('table', { class: 'cv-gt cv-tt' },
      h('thead', null,
        h('tr', null, h('th', { class: 'l', rowspan: '2' }, 'Days since the order before'), S.map(sr => h('th', { colspan: '2', scope: 'colgroup', class: 'cv-tg' }, nth(sr.order) + ' order'))),
        h('tr', null, S.flatMap(sr => [h('th', { scope: 'col' }, 'People'), h('th', { scope: 'col', class: 'cv-ts' }, 'Share')]))),
      h('tbody', null, tm.ranges.map((r, i) => h('tr', null, h('th', { class: 'l', scope: 'row' }, r.label),
        S.flatMap(sr => [h('td', { class: 'num' }, numText(sr.counts[i], 'count')), h('td', { class: 'num cv-ts' }, okN(sr.shares[i]) ? pct(sr.shares[i]) : '')])))),
      h('tfoot', null, h('tr', null, h('th', { class: 'l', scope: 'row' }, 'People'), S.flatMap(sr => [h('td', { class: 'num' }, numText(sr.total, 'count')), h('td', { class: 'num cv-ts' }, '100%')]))))));
  return h('div', { class: 'cv-timing' }, legend, chart, table);
}

/* ---------- what they buy next ---------- */
function journeySection(answer, mctx, first) {
  let by = 'product', pick = null;
  const body = h('div', { class: 'cv-jr' });
  const lead = h('p', { class: 'cv-lead', 'aria-live': 'polite' });
  const head = h('header', { class: 'cv-h' }, h('h2', null, 'What they buy next'), h('span', { class: 'cv-when' }, 'All order history. A customer’s first order, then their 2nd order'));
  const toggle = first.hasCategories ? segmented([{ id: 'product', label: 'Products' }, { id: 'category', label: 'Categories' }], 'product', id => { by = id; pick = null; draw(); }, { label: 'Group by', size: 'sm' }) : null;
  if (toggle) head.append(h('span', { class: 'cv-hx' }, toggle));
  const note = h('p', { class: 'cv-say muted' }, 'Gifts and add-ons under $5 are left out. A 2nd order can hold more than one product, so the shares can add up past 100%.');
  const draw = () => {
    const pj = by === 'product' ? first : M.productJourneyFrom(answer, mctx, { by });
    const rows = pj.rows.slice(0, 6);
    if (!rows.length) { body.replaceChildren(h('p', { class: 'cv-say muted' }, 'No product history yet.')); lead.textContent = ''; return; }
    const sel = rows.find(r => r.key === pick) || rows[0];
    pick = sel.key;
    lead.textContent = journeySentence(sel, by);
    const list = h('div', { class: 'cv-jl', role: 'radiogroup', 'aria-label': by === 'product' ? 'First product' : 'First category' }, rows.map(r => {
      const on = r.key === sel.key;
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(on), tabindex: on ? '0' : '-1', class: 'cv-jli' + (on ? ' on' : ''), dataset: { key: r.key } },
        h('span', { class: 'cv-jln' }, r.name),
        r.retired ? h('span', { class: 'cv-jlx' }, 'No longer sold') : null,
        h('span', { class: 'cv-jlm' }, numText(r.customers, 'count') + ' first-time buyers'),
        r.backRate != null ? h('span', { class: 'cv-jlr' }, h('span', { class: 'cv-jlt' }, h('i', { style: { width: Math.max(2, r.backRate * 100) + '%' } })), h('b', { class: 'num' }, pct(r.backRate) + ' came back')) : null);
      b.addEventListener('click', () => { pick = r.key; draw(); body.querySelector('.cv-jli.on')?.focus(); });
      return b;
    }));
    list.addEventListener('keydown', e => {
      const i = rows.findIndex(r => r.key === pick);
      const jx = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? (i + 1) % rows.length : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? (i - 1 + rows.length) % rows.length : -1;
      if (jx < 0) return; e.preventDefault(); pick = rows[jx].key; draw(); body.querySelector('.cv-jli.on')?.focus();
    });
    body.replaceChildren(list, h('div', { class: 'cv-jf' }, flowPicture(sel, by)));
  };
  draw();
  return h('section', { class: 'cv-sec' }, head, lead, body, note);
}

/* One first product to the products the ones who came back bought next (Triple Whale's Product Journey). The node on
   the left is exactly the people who came back (the number in the caption). Each ribbon is as thick as the people who
   bought that product next; "Something else" holds the returners left over, so the heights add up to the printed
   numbers. A 2nd order can hold two of the listed products: when the ribbons add up past the returners, their left
   ends are scaled into the node and the right ends keep their true size. */
function flowPicture(row, by) {
  const next = row.next.filter(x => realName(x.name)).slice(0, 5);
  if (!next.length) return h('p', { class: 'cv-say muted' }, 'Nobody who came back bought a listed product yet.');
  const listed = next.reduce((t, x) => t + (x.customers || 0), 0);
  const back = row.cameBack != null ? row.cameBack : listed;
  const other = Math.max(0, back - listed);
  /* the highlighted ribbon is the product the sentence names: the top one the store still sells (never a retired one) */
  const named = namedNext(row);
  const items = [...next.map(x => ({ ...x, top: named ? x.key === named.key : false })), ...(other > 0 ? [{ name: by === 'category' ? 'Something else' : 'Something else', customers: other, other: true }] : [])];
  const H = Math.max(280, items.length * 64 + 48);
  const draw = W => {
    const narrow = W < 560;
    const lx = narrow ? 4 : 8, nw = 10, T = 30, gapR = 12, room = narrow ? 150 : 250;
    const rx = Math.max(Math.round(W * 0.38), W - room - nw - 10);
    const rightTotal = items.reduce((t, x) => t + x.customers, 0);
    const scale = (H - T - 12 - gapR * (items.length - 1)) / Math.max(rightTotal, back);
    const leftH = back * scale, squeeze = rightTotal > back ? back / rightTotal : 1;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(row.name)}: what the ${esc(numText(back, 'count'))} who came back bought next">`;
    s += `<text class="cv-fh" x="${lx}" y="16">${esc(numText(back, 'count'))} came back</text><text class="cv-fh" x="${rx}" y="16">${esc(by === 'product' ? 'In their 2nd order' : 'Category in their 2nd order')}</text>`;
    let ly = T, ry = T;
    /* label spots: each at its node's middle, pushed down so labels never sit on each other (2 lines wide, 3 on a phone) */
    const anyGone = items.some(x => !x.other && noLongerSold(x));
    const lineH = 16, block = narrow || anyGone ? 3 * lineH : 2 * lineH;
    const mids = []; { let yy = T; items.forEach(x => { const hr = Math.max(2, x.customers * scale); mids.push(yy + hr / 2); yy += hr + gapR; }); }
    const spot = []; mids.forEach((m, i) => { spot.push(Math.max(m, i ? spot[i - 1] + block + 6 : T + block / 2)); });
    const over = spot.length ? spot[spot.length - 1] + block / 2 - (H - 4) : 0;
    if (over > 0) for (let i = spot.length - 1; i >= 0; i--) spot[i] = Math.max(T + block / 2, Math.min(spot[i] - over, i < spot.length - 1 ? spot[i + 1] - block - 6 : Infinity));
    items.forEach((x, idx) => {
      const hr = Math.max(2, x.customers * scale), hl = Math.max(1, x.customers * scale * squeeze);
      const c = (lx + nw + rx) / 2, cls = x.other ? ' other' : x.top ? ' top' : '';
      s += `<path class="cv-rib${cls}" d="M${lx + nw},${ly} C${c},${ly} ${c},${ry} ${rx},${ry} L${rx},${ry + hr} C${c},${ry + hr} ${c},${ly + hl} ${lx + nw},${ly + hl} Z" role="img" aria-label="${esc((x.other ? 'Something else or nothing listed' : x.name) + ': ' + numText(x.customers, 'count') + ' people')}" data-tip-t="${esc(x.other ? 'Something else or nothing listed' : x.name)}" data-tip-n="People" data-tip-v="${esc(numText(x.customers, 'count'))}"></path>`;
      s += `<rect class="cv-fn${cls}" x="${rx}" y="${ry}" width="${nw}" height="${hr}" rx="2"/>`;
      const ty = spot[idx], tx = rx + nw + 10;
      const name = x.other ? 'Something else' : x.same ? x.name + (by === 'product' ? ' again' : '') : x.name;
      const count = numText(x.customers, 'count') + ' people' + (x.share != null && !x.other ? ', ' + pct(x.share) : '');
      const gone = !x.other && noLongerSold(x);
      const when = x.medianDays != null && !x.other ? monthWords(x.medianDays) : '';
      const fit = (str, px) => (str.length * px > room ? str.slice(0, Math.max(4, Math.floor(room / px) - 1)) + '…' : str);
      if (Math.abs(ty - (ry + hr / 2)) > 2) s += `<path class="cv-vlead" d="M${rx + nw + 2} ${(ry + hr / 2).toFixed(1)} L${tx - 3} ${(ty - block / 2 + 8).toFixed(1)}"/>`;
      const y0 = ty - block / 2 + 12;
      s += `<text class="cv-fl${x.other ? ' other' : ''}" x="${tx}" y="${y0}">${esc(fit(name, 7.6))}</text>`;
      /* a product the store no longer sells keeps its ribbon (people did buy it) and says so on its own line */
      const goneLine = gone ? `<text class="cv-fs cv-fgone" x="${tx}" y="${y0 + 2 * lineH}">No longer sold</text>` : '';
      if (narrow) s += `<text class="cv-fs" x="${tx}" y="${y0 + lineH}">${esc(fit(count, 6.6))}</text>` + (gone ? goneLine : when ? `<text class="cv-fs" x="${tx}" y="${y0 + 2 * lineH}">${esc(fit(when, 6.6))}</text>` : '');
      else s += `<text class="cv-fs" x="${tx}" y="${y0 + lineH}">${esc(fit(count + (when ? ', ' + when : ''), 6.6))}</text>` + goneLine;
      ly += hl; ry += hr + gapR;
    });
    s += `<rect class="cv-fn top" x="${lx}" y="${T}" width="${nw}" height="${leftH}" rx="2"/>`;
    return s + '</svg>';
  };
  /* each ribbon reads its product and count in the one shared box (no native title tooltips) */
  const pic = sized(draw, { height: H, hover: (box, svg) => markTips(svg) });
  pic.classList.add('cv-flow');
  const when = row.medianDays != null ? ', usually ' + monthWords(row.medianDays) : '';
  const leftNote = h('p', { class: 'cv-fcap' }, h('b', null, realName(row.name) ? row.name : 'A product the store no longer lists'), row.retired && realName(row.name) ? h('span', { class: 'cv-jlx' }, 'No longer sold') : null,
    row.cameBack != null ? ' · ' + numText(row.cameBack, 'count') + ' of ' + numText(row.customers, 'count') + ' first-time buyers came back' + when : '');
  return h('div', { class: 'cv-fwrap' }, leftNote, pic);
}

/* ---------- what to offer next ---------- */
function ideasSection(list) {
  return sec('What to offer next', 'Suggestions from the numbers above. Nothing here sends or schedules anything',
    h('ol', { class: 'cv-ideas' }, list.map(i => {
      const x = ideaText(i);
      return h('li', { class: 'cv-idea' },
        h('span', { class: 'cv-itag' }, 'Suggestion', h('span', { class: 'muted' }, ' · ' + x.kind)),
        h('p', { class: 'cv-it' }, x.title),
        h('p', { class: 'cv-iw' }, x.why));
    })));
}

/* the order paths, ranked: only one ad channel, two together, and the rest; counts of orders, biggest first */
function pathList(ov) {
  const { labels, counts } = ov.matrixPct || {};
  if (!labels || !labels.length) return null;
  const name = i => CH[chId(labels[i])] || labels[i];
  const id = i => chId(labels[i]);
  const n = labels.length;
  const rows = [];
  for (let i = 0; i < n; i++) {
    const touched = counts[i][i] || 0;
    let shared = 0;
    for (let k = 0; k < n; k++) if (k !== i) shared += counts[i][k] || 0;
    const only = Math.max(0, touched - shared);
    if (only > 0) rows.push({ ids: [id(i)], label: name(i) + ' ads only', n: only });
  }
  for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) {
    const both = Math.min(counts[i][k] || 0, counts[i][i] || 0, counts[k][k] || 0);
    if (both > 0) rows.push({ ids: [id(i), id(k)], label: name(i) + ' and ' + name(k), n: both, both: true });
  }
  if (!rows.length) return null;
  rows.sort((x, y) => y.n - x.n);
  const max = rows[0].n;
  const logo = cid => { const el = cid ? svgNode(sourceLogo(cid, 16)) : null; if (el) el.setAttribute('aria-hidden', 'true'); return el; };
  const top = rows[0], bothRows = rows.filter(r => r.both), bothN = bothRows.reduce((t, r) => t + r.n, 0);
  const say = [h('span', null, 'Most ad-clicked orders came from ', h('b', null, top.label.replace(' ads only', ' alone').toLowerCase().replace(/^./, c => c.toUpperCase())), ' (' + numText(top.n, 'count') + ' orders).'),
    bothN > 0 ? h('span', null, ' ' + numText(bothN, 'count') + ' orders clicked ads on two channels, and each channel counts them as its own sale.') : null];
  return h('div', { class: 'cv-pl' },
    h('p', { class: 'cv-say' }, ...say.filter(Boolean)),
    h('div', { class: 'cv-pl-rows', role: 'list' }, rows.slice(0, 8).map(r => h('div', { class: 'cv-pl-r' + (r.both ? ' both' : ''), role: 'listitem' },
      h('span', { class: 'cv-pl-l' }, h('span', { class: 'cv-pl-ic' }, ...r.ids.map(logo).filter(Boolean)), h('span', null, r.label)),
      h('span', { class: 'cv-ag-t' }, h('i', { style: { width: Math.max(2, (r.n / max) * 100) + '%' } })),
      h('b', { class: 'num' }, numText(r.n, 'count') + ' orders')))),
    ov.doublePct != null && ov.doublePct > 0 ? h('p', { class: 'cv-say muted' }, 'Added up, the ad channels claim ' + Math.round(ov.doublePct * 100) + '% more orders than really happened.') : null);
}

/* The channel overlap Venn (Triple Whale's Channel Overlap; Cole wants it back). Up to three ad channels, the ones
   that touched the most orders, as circles sized by the orders they touched (area true) and placed so each pair
   overlaps by the orders both touched. Every region carries its exact count from the paths answer's `sets` (orders
   whose paid clicks were exactly those channels); orders that touched only other channels are left out and said so.
   Hover a region: which channels, the orders and the sales. */
let VENN_ID = 0;
const VCOL = { Meta: '--src-meta', Google: '--src-google', TikTok: '--src-tiktok', Pinterest: '--src-pinterest', Snapchat: '--src-snapchat' };
function vennOverlap(paths, cur, pick, phone = false) {
  const chans = (paths && paths.channels) || [];
  if (chans.length < 2) return null;
  const top = (pick && pick.length >= 2 ? chans.filter(c => pick.includes(c)) : chans).slice(0, 3);
  const k = top.length;
  /* region counts by membership mask over the top channels (bit i = top[i]) */
  const region = new Map();
  let outside = 0;
  const sets = Array.isArray(paths.sets) && paths.sets.length ? paths.sets : null;
  if (sets) {
    for (const s of sets) {
      let mask = 0;
      (s.set || []).forEach(c => { const i = top.indexOf(c); if (i >= 0) mask |= 1 << i; });
      if (!mask) { outside += +s.orders || 0; continue; }
      const r = region.get(mask) || { orders: 0, revenue: 0 };
      r.orders += +s.orders || 0; r.revenue += +s.revenue || 0; region.set(mask, r);
    }
  } else {
    /* an older answer without sets: two channels from the matrix only */
    const m = paths.matrix || [];
    const a = (m[0] || [])[0] || 0, b = (m[1] || [])[1] || 0, ab = Math.min((m[0] || [])[1] || 0, a, b);
    region.set(1, { orders: a - ab, revenue: null }); region.set(2, { orders: b - ab, revenue: null }); region.set(3, { orders: ab, revenue: null });
    top.length = 2;
  }
  const kk = top.length;
  const tot = i => [...region].filter(([m]) => m & (1 << i)).reduce((t, [, r]) => t + r.orders, 0);
  const pair = (i, j) => [...region].filter(([m]) => (m & (1 << i)) && (m & (1 << j))).reduce((t, [, r]) => t + r.orders, 0);
  const n = top.map((_, i) => tot(i));
  if (n.filter(x => x > 0).length < 2) return null;
  /* geometry in abstract units: radius = sqrt(orders); pair distance from the lens area by bisection */
  const R = n.map(x => Math.sqrt(Math.max(x, 0.0001) / Math.PI));
  const lens = (r1, r2, d) => {
    if (d >= r1 + r2) return 0;
    if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
    const a = Math.acos(Math.max(-1, Math.min(1, (d * d + r1 * r1 - r2 * r2) / (2 * d * r1)))), b = Math.acos(Math.max(-1, Math.min(1, (d * d + r2 * r2 - r1 * r1) / (2 * d * r2))));
    return r1 * r1 * a + r2 * r2 * b - 0.5 * Math.sqrt(Math.max(0, (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2)));
  };
  const dist = (i, j) => {
    const want = pair(i, j);
    let lo = Math.abs(R[i] - R[j]), hi = R[i] + R[j];
    if (want <= 0) return hi * 1.04;
    for (let t = 0; t < 60; t++) { const mid = (lo + hi) / 2; if (lens(R[i], R[j], mid) > want) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  const P = [{ x: 0, y: 0 }, { x: dist(0, 1), y: 0 }];
  if (kk === 3) {
    const d02 = dist(0, 2), d12 = dist(1, 2), d01 = P[1].x;
    let cx = (d02 * d02 - d12 * d12 + d01 * d01) / (2 * d01);
    let cy2 = d02 * d02 - cx * cx;
    if (cy2 < 0) { cx = Math.max(-d02, Math.min(d02, cx)); cy2 = Math.max(0, d02 * d02 - cx * cx); }
    P.push({ x: cx, y: Math.sqrt(cy2) });
  }
  /* fit into the drawing box */
  /* three circles: a 110 wide callout column (logos + a count) is kept on the right from the start, so small parts never shrink the text */
  /* Phone (under 600px, Dec 2): the desktop box (560 to 670 wide) scaled to about 0.46 and its words read 6 to 8px.
     On a phone the box is drawn about as wide as the screen gives it (360, with a 110 wide callout column kept on the
     right), so the picture scales by 0.85 or more and its words, a size up (svg.ph), render at 11px or more. */
  const Wc = phone ? 250 : 560, W = phone ? 360 : kk === 3 ? 670 : 560, H = phone ? (kk === 3 ? 250 : 210) : kk === 3 ? 440 : 320, pad = phone ? 16 : 40;
  const charW = phone ? 7.9 : 7.2, rowGap = phone ? 22 : 20;
  const minX = Math.min(...P.map((p, i) => p.x - R[i])), maxX = Math.max(...P.map((p, i) => p.x + R[i]));
  const minY = Math.min(...P.map((p, i) => p.y - R[i])), maxY = Math.max(...P.map((p, i) => p.y + R[i]));
  const sc = Math.min((Wc - 2 * pad) / (maxX - minX), (H - 2 * pad) / (maxY - minY));
  const C = P.map((p, i) => ({ x: pad + (p.x - minX) * sc + ((Wc - 2 * pad) - (maxX - minX) * sc) / 2, y: pad + (p.y - minY) * sc + ((H - 2 * pad) - (maxY - minY) * sc) / 2, r: R[i] * sc }));
  const maskAt = (x, y) => C.reduce((m, c, i) => ((x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r ? m | (1 << i) : m), 0);
  /* label spots: the middle of each region, from a grid of sample points */
  const acc = new Map();
  for (let x = 0; x < W; x += 4) for (let y = 0; y < H; y += 4) { const m = maskAt(x, y); if (!m) continue; const a = acc.get(m) || { x: 0, y: 0, n: 0 }; a.x += x; a.y += y; a.n++; acc.set(m, a); }
  const name = i => top[i];
  const regionName = m => { const inn = top.filter((_, i) => m & (1 << i)), out = top.filter((_, i) => !(m & (1 << i))); return inn.length === 1 ? inn[0] + ' only' : inn.join(' and ') + (out.length ? ', not ' + out.join(' or ') : ''); };
  /* Craft (2026-12-02, Cole: "ours looks like Canva", Triple Whale's blends): each circle is a soft radial wash of its
     channel color that multiplies where circles meet, so overlaps mix like ink; the channel's logo sits in its own part.
     A part too small for its words gets them outside, on a short leader line, so labels never sit on each other. */
  const uid = 'vg' + (++VENN_ID);
  const total = [...region.values()].reduce((t, r) => t + r.orders, 0);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg"${phone ? ' class="ph"' : ''} viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="max-width:100%;height:auto" role="img" aria-label="Orders by the ad channels they clicked: ${esc(top.join(', '))}"><defs>`;
  C.forEach((c, i) => { const v = 'var(' + (VCOL[name(i)] || '--muted') + ')';
    svg += `<radialGradient id="${uid}-${i}" cx="50%" cy="42%" r="62%"><stop offset="0%" style="stop-color:${v};stop-opacity:.18"/><stop offset="72%" style="stop-color:${v};stop-opacity:.34"/><stop offset="100%" style="stop-color:${v};stop-opacity:.50"/></radialGradient>`; });
  svg += '</defs><g class="cv-vcs">';
  C.forEach((c, i) => { svg += `<circle class="cv-vc" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${c.r.toFixed(1)}" fill="url(#${uid}-${i})" style="--vc: var(${VCOL[name(i)] || '--muted'})"/>`; });
  svg += '</g>';
  const gx = C.reduce((t, c) => t + c.x, 0) / C.length, gy = C.reduce((t, c) => t + c.y, 0) / C.length;
  const logoAt = (id, x, y, size) => sourceLogo(id, size).replace('<svg class="src-logo"', `<svg class="src-logo cv-vlogo" x="${(x - size / 2).toFixed(1)}" y="${(y - size / 2).toFixed(1)}"`);
  const placed = [], outsideList = [];
  let extentR = W, extentL = 0;
  const clash = (x, y, w, hh) => placed.some(p => Math.abs(p.x - x) < (p.w + w) / 2 + 4 && Math.abs(p.y - y) < (p.h + hh) / 2 + 2);
  for (const [m, r] of [...region].sort((a, b) => b[1].orders - a[1].orders)) {
    const a = acc.get(m); if (!a || !r.orders) continue;
    const rx = a.x / a.n, ry = a.y / a.n, single = (m & (m - 1)) === 0, area = a.n * 16;
    const count = esc(numText(r.orders, 'count'));
    const idx = single ? Math.log2(m) : -1, lid = single ? chId(top[idx]) : null;
    /* on a phone a part with a logo shows the logo and the count only (the list beside it names the part), so it needs
       less room and more parts keep their words inside */
    const slim = phone && single && lid;
    const needW = slim ? 62 : single ? (phone ? 92 : 78) : (phone ? 46 : 40), needH = slim ? 52 : single ? (lid ? 70 : (phone ? 46 : 42)) : (phone ? 26 : 24);
    const fits = [[-needW / 2, 0], [needW / 2, 0], [0, -needH / 2], [0, needH / 2]].every(([dx, dy]) => maskAt(rx + dx, ry + dy) === m);
    if (area >= needW * needH * 1.6 && fits && !clash(rx, ry, needW, needH)) {
      placed.push({ x: rx, y: ry, w: needW, h: needH });
      if (single && lid) svg += logoAt(lid, rx, ry - (slim ? 13 : 24), slim ? 20 : 22);
      svg += `<text class="cv-vn" x="${rx.toFixed(1)}" y="${(slim ? ry + 19 : single ? ry + (lid ? 10 : 2) : ry + 6).toFixed(1)}" text-anchor="middle">${count}</text>`;
      if (single && !slim) svg += `<text class="cv-vl" x="${rx.toFixed(1)}" y="${(ry + (lid ? 27 : 20)).toFixed(1)}" text-anchor="middle">${esc(top[idx])} only</text>`;
      continue;
    }
    outsideList.push({ m, r, rx, ry, single, idx, lid, count });
  }
  /* Parts too small for their words: a callout column beside the circles (right, or left if the right has no room),
     sorted top to bottom so leader lines never cross, each line led by the channel logo(s). */
  if (outsideList.length) {
    const right = Math.max(...C.map(c => c.x + c.r)), left = Math.min(...C.map(c => c.x - c.r));
    const midParts = outsideList.reduce((t, o) => t + o.rx, 0) / outsideList.length;
    const onRight = W - right >= (phone ? 100 : 150) || midParts >= (left + right) / 2;
    const colX = onRight ? right + 30 : left - 30;
    const items = outsideList.sort((p, q) => p.ry - q.ry);
    let y = -Infinity;
    items.forEach(o => { o.ly = Math.max(o.ry, y + rowGap); y = o.ly; });
    const over = y - (H - 8); if (over > 0) items.forEach(o => { o.ly -= over; });
    for (const o of items) {
      const ids = top.filter((_, i) => o.m & (1 << i)).map(chId).filter(Boolean);
      const lx = colX, lw = ids.length * 16;
      svg += `<path class="cv-vlead" d="M${o.rx.toFixed(1)} ${o.ry.toFixed(1)} L${(onRight ? lx - 6 : lx + 6).toFixed(1)} ${o.ly.toFixed(1)}"/><circle class="cv-vdot" cx="${o.rx.toFixed(1)}" cy="${o.ry.toFixed(1)}" r="2.5"/>`;
      ids.forEach((id, k) => { const x = onRight ? lx + k * 16 + 7 : lx - lw + k * 16 + 7; svg += logoAt(id, x, o.ly, 13); });
      const words = o.single ? `${o.count} only` : o.count;
      const tw = words.length * charW + lw + 8; extentR = Math.max(extentR, onRight ? lx + tw : lx); extentL = Math.min(extentL, onRight ? lx : lx - tw);
      { const nm = o.single ? top[o.idx] + ' only' : top.filter((_, i) => o.m & (1 << i)).join(' and ');
        svg += `<g class="cv-vcall" role="img" aria-label="${esc(nm)}: ${o.count}" data-tip-t="${esc(nm)}" data-tip-n="Orders" data-tip-v="${esc(o.count)}">`; }
      svg += `<text class="cv-vo" x="${(onRight ? lx + lw + 4 : lx - lw - 4).toFixed(1)}" y="${(o.ly + 4).toFixed(1)}" text-anchor="${onRight ? 'start' : 'end'}">${words}</text></g>`;
    }
  }
  svg += '</svg>';
  /* a phone picture with no callouts drops the empty column, so the circles sit in the middle */
  if (phone && !outsideList.length) svg = svg.replace(`viewBox="0 0 ${W} ${H}" width="${W}"`, `viewBox="0 0 ${Wc} ${H}" width="${Wc}"`);
  /* the callout column can run past the circles' box: widen the picture to hold it (it scales down to fit) */
  else if (extentR > W || extentL < 0) { const x0 = extentL < 0 ? Math.floor(extentL - 6) : 0, w2 = Math.ceil(Math.max(W, extentR + 6) - x0);
    svg = svg.replace(`viewBox="0 0 ${W} ${H}" width="${W}"`, `viewBox="${x0} 0 ${w2} ${H}" width="${w2}"`); }
  const pic = h('div', { class: 'cv-vpic' }, svgNode(svg));
  const svgEl = pic.querySelector('svg');
  markTips(svgEl);
  /* hover a region: the one shared box (kit/hovertip.js) beside the pointer; gone when the pointer leaves */
  const clear = () => { svgEl.classList.remove('hov'); svgEl.querySelectorAll('.cv-vc.on').forEach(c => c.classList.remove('on')); };
  const hover = e => {
    const b = svgEl.getBoundingClientRect(), vb = svgEl.viewBox.baseVal; const x = vb.x + (e.clientX - b.left) * (vb.width / b.width), y = vb.y + (e.clientY - b.top) * (vb.height / b.height);
    const m = maskAt(x, y), r = m ? region.get(m) : null;
    svgEl.querySelectorAll('.cv-vc').forEach((c, i) => c.classList.toggle('on', !!(m & (1 << i))));
    svgEl.classList.toggle('hov', !!m);
    if (!r) { hideFor(pic); return; }
    tipAt(pic, { title: regionName(m), rows: [{ name: 'Orders', value: numText(r.orders, 'count'), sw: 'bar' },
      r.revenue != null ? { name: 'Sales', value: numText(r.revenue, 'money', { cur }), sw: 'none' } : null],
      notes: [Math.round((r.orders / Math.max(1, total)) * 100) + '% of the orders in the picture'] }, { x: e.clientX, y: e.clientY, onOff: clear, key: m });
  };
  svgEl.addEventListener('pointermove', hover);
  svgEl.addEventListener('pointerup', e => { if (e.pointerType === 'touch') hover(e); });
  svgEl.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') { hideFor(pic); clear(); } });
  /* the side: one line per region, biggest first, so the numbers read without the picture too */
  const rows = [...region].filter(([, r]) => r.orders > 0).sort((a, b) => b[1].orders - a[1].orders);
  const shared = rows.filter(([m]) => m & (m - 1)).reduce((t, [, r]) => t + r.orders, 0);
  const side = h('div', { class: 'cv-vside' },
    h('p', { class: 'cv-say' }, h('b', null, numText(shared, 'count') + ' of ' + numText(total, 'count')), ' orders clicked ads on more than one of these channels. Each of those channels counts the order as its own sale.'),
    h('div', { class: 'cv-ag-rows', role: 'list' }, rows.map(([m, r]) => h('div', { class: 'cv-ag-r', role: 'listitem' },
      h('span', { class: 'cv-ag-l' }, regionName(m)), h('span', { class: 'cv-ag-t' }, h('i', { style: { width: Math.max(2, (r.orders / rows[0][1].orders) * 100) + '%' } })), h('b', { class: 'num' }, numText(r.orders, 'count'))))),
    outside > 0 ? h('p', { class: 'cv-say muted' }, numText(outside, 'count') + ' more orders clicked only other ad channels and are not in the picture.') : null);
  return h('div', { class: 'cv-venn3' + (kk === 3 ? ' three' : '') }, pic, side);
}

/* the channel chips under the Venn, like Triple Whale: pick two or three channels to compare (the three that touched
   the most orders to start); the Venn redraws in place */
function vennPicker(paths, cur) {
  const chans = ((paths && paths.channels) || []).filter(c => c !== 'Other ads');
  if (chans.length < 2) return null;
  let pick = chans.slice(0, 3);
  const sets = Array.isArray(paths.sets) && paths.sets.length ? paths.sets : null;
  const totalOf = c => (sets ? sets.filter(s => (s.set || []).includes(c)).reduce((t, s) => t + (+s.orders || 0), 0) : null);
  const box = h('div', { class: 'cv-vbox' });
  const chips = h('div', { class: 'cv-vchips', role: 'group', 'aria-label': 'Channels to compare' });
  const draw = () => {
    const v = vennOverlap(paths, cur, pick, phoneNow());
    box.replaceChildren(...[v, chips].filter(Boolean));
    chips.replaceChildren(...chans.slice(0, 6).map(c => {
      const on = pick.includes(c);
      const id = chId(c);
      const n = totalOf(c);
      const b = h('button', { type: 'button', class: 'cv-vchip' + (on ? ' on' : ''), 'aria-pressed': String(on), style: { '--vc': 'var(' + (VCOL[c] || '--muted') + ')' } },
        id ? (() => { const n = svgNode(sourceLogo(id, 14)); n.setAttribute('aria-hidden', 'true'); return n; })() : null, h('span', null, c), n != null ? h('b', { class: 'num' }, numText(n, 'count')) : null);
      b.addEventListener('click', () => {
        if (on) { if (pick.length <= 2) return; pick = pick.filter(x => x !== c); }
        else { pick = [...pick, c]; if (pick.length > 3) pick = pick.slice(1); }
        draw();
      });
      return b;
    }));
  };
  draw();
  /* crossing 600px (a phone turned, a window resized) redraws at the other size; the listener goes with the page */
  try { const mq = matchMedia('(max-width: 600px)'); const on = () => { if (!box.isConnected) { mq.removeEventListener('change', on); return; } draw(); }; mq.addEventListener('change', on); } catch { /* no matchMedia: one size */ }
  return box;
}

/* the cohort grid (Peel / Triple Whale style): oldest first so the triangle reads down, months since first order
   across, cumulative sales per customer shaded, the month each cohort paid back its cost to win outlined, and the
   average weighted by customers */
function cohortGrid(cohorts, cur) {
  const has = r => Array.isArray(r.ltv_by_month) && r.ltv_by_month.some(okN);
  const hasMonths = cohorts.some(has);
  const cols = hasMonths ? Array.from({ length: 12 }, (_, i) => ({ id: i, label: 'Month ' + (i + 1), get: r => (r.ltv_by_month || [])[i] }))
    : [{ id: 'ltv_90', label: 'Day 90', get: r => r.ltv_90 }, { id: 'ltv_365', label: 'Day 365', get: r => r.ltv_365 }, { id: 'ltv_now', label: 'So far', get: r => r.ltv_now }];
  const rows = cohorts.filter(c => c && c.customers >= 30 && cols.some(col => okN(col.get(c)))).slice(-12);
  if (!rows.length) return null;
  const vals = rows.flatMap(r => cols.map(c => c.get(r))).filter(okN).map(Number);
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const tOf = v => (hi > lo ? (v - lo) / (hi - lo) : 0.5);
  const shade = v => `color-mix(in oklab, var(--data) ${Math.round(10 + tOf(v) * 80)}%, var(--surface))`;
  const ink = v => (tOf(v) > 0.5 ? 'var(--on-brand)' : 'var(--ink)');
  const cell = (v, extra, title) => (okN(v) ? h('td', { class: 'cv-c num' + (extra || ''), style: { background: shade(+v), color: ink(+v) }, title }, '$' + Math.round(+v).toLocaleString('en-US')) : h('td', { class: 'cv-e' }));
  const head = h('tr', null, h('th', { class: 'l' }, 'First order'), h('th', null, 'Customers'), h('th', null, 'Cost to win'), cols.map(c => h('th', null, c.label)));
  const body = rows.map(r => {
    const paidAt0 = okN(r.cac) ? cols.findIndex(c => okN(c.get(r)) && +c.get(r) >= +r.cac) : -1;
    const paidAt = hasMonths && paidAt0 === 0 ? -1 : paidAt0;
    return h('tr', null, h('th', { class: 'l', scope: 'row' }, monthName(r.month)), h('td', { class: 'num' }, numText(r.customers, 'count')), h('td', { class: 'num' }, okN(r.cac) ? numText(r.cac, 'money', { cur }) : ''),
      cols.map((c, i) => cell(c.get(r), i === paidAt ? ' paid' : '', monthName(r.month) + ', ' + c.label + ': ' + numText(c.get(r), 'money', { cur }) + ' per customer' + (i === paidAt ? ', paid back here' : ''))));
  });
  const avg = cols.map(c => { let t = 0, n = 0, k = 0; rows.forEach(r => { const v = c.get(r); if (okN(v)) { t += +v * r.customers; n += r.customers; k++; } }); return n && k >= 3 ? t / n : null; });
  let cn = 0, ct = 0;
  rows.forEach(r => { if (okN(r.cac)) { ct += +r.cac * r.customers; cn += r.customers; } });
  const foot = h('tr', { class: 'cv-avg' }, h('th', { class: 'l', scope: 'row' }, 'Average'), h('td', { class: 'num' }, numText(rows.reduce((t, r) => t + r.customers, 0), 'count')), h('td', { class: 'num' }, cn ? numText(ct / cn, 'money', { cur }) : ''),
    avg.map(v => (okN(v) ? h('td', { class: 'num' }, '$' + Math.round(v).toLocaleString('en-US')) : h('td'))));
  return h('div', { class: 'cv-grid', dataset: { range: 'First orders ' + monthName(rows[0].month) + ' to ' + monthName(rows[rows.length - 1].month) } },
    h('div', { class: 'cv-gwrap' }, h('table', { class: 'cv-gt' }, h('thead', null, head), h('tbody', null, body), h('tfoot', null, foot))),
    h('div', { class: 'cv-lg' }, h('span', null, h('i', { class: 'sw ramp' }), 'Stronger color = more sales per customer'), h('span', null, h('i', { class: 'sw paid' }), 'Outlined = the month it paid back its cost to win (blank when the first month already did)'),
      hasMonths ? h('span', null, 'Blank = not that old yet') : null));
}

const CSS = `
.cv-vbox { display: grid; gap: 14px; }
.cv-vchips { display: flex; flex-wrap: wrap; gap: 8px; }
.cv-vchip { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border: 0; border-radius: 999px; background: var(--surface-2); color: var(--muted); font: 500 12.5px inherit; box-shadow: inset 0 0 0 1px var(--line); cursor: pointer; transition: transform 160ms var(--ease-out), background-color 160ms ease; }
.cv-vchip:active { transform: scale(.97); }
.cv-vchip.on { background: color-mix(in oklab, var(--vc) 12%, var(--surface)); color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--vc); }
.cv-vchip .ic, .cv-vchip svg { width: 14px; height: 14px; }
.cv-venn3 { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 28px; align-items: center; }
.cv-venn3.three { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); }
.cv-venn3 .cv-vpic { position: relative; display: grid; place-items: center; min-width: 0; }
.cv-venn3 .cv-vpic svg { overflow: visible; }
.cv-vcs { isolation: isolate; }
.cv-vc { stroke: color-mix(in oklab, var(--vc) 55%, transparent); stroke-width: 1; mix-blend-mode: multiply; transition: opacity 160ms ease, stroke-width 160ms ease; }
:root[data-theme="dark"] .cv-vc { mix-blend-mode: screen; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) .cv-vc { mix-blend-mode: screen; } }
svg.hov .cv-vc:not(.on) { opacity: .35; }
.cv-vc.on { stroke-width: 1.75; stroke: var(--vc); }
.cv-vlogo { pointer-events: none; }
.cv-vlead { fill: none; stroke: var(--muted); stroke-width: 1; opacity: .7; }
.cv-vdot { fill: var(--ink-2); }
.cv-vpic svg.ph .cv-vn { font-size: 18px; }
.cv-vpic svg.ph .cv-vl { font-size: 13.5px; }
.cv-vpic svg.ph .cv-vo { font-size: 14px; }
.cv-vo { fill: var(--ink-2); font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--surface); stroke-width: 3px; }
.cv-vchip .num { font-weight: 650; color: var(--ink); margin-left: 2px; font-variant-numeric: tabular-nums; }
.cv-venn3 .cv-vside { display: grid; gap: 12px; }
@media (max-width: 1000px) { .cv-venn3, .cv-venn3.three { grid-template-columns: minmax(0, 1fr); } }
.cv { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; min-width: 0; }
.cv > *, .cv-sec > * { min-width: 0; }
.cv-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.cv-tile { display: grid; gap: 6px; padding: 18px 20px; border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); min-width: 0; }
.cv-tl { font-size: 12.5px; color: var(--muted); font-weight: 500; }
.cv-tv { font-family: 'Bricolage Grotesque', inherit; font-size: 32px; line-height: 1.05; font-weight: 600; letter-spacing: -.015em; color: var(--data); }
.cv-tile.good .cv-tv { color: var(--good); } .cv-tile.bad .cv-tv { color: var(--bad); }
.cv-ts { font-size: 12.5px; color: var(--ink-2); }
.cv-sec { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 22px 24px 20px; border-radius: var(--r-card); background: var(--surface); box-shadow: var(--sh-1); min-width: 0; }
.cv-h { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 14px; }
.cv-h h2 { margin: 0; font-size: 16px; font-weight: 650; color: var(--ink); letter-spacing: -.005em; }
.cv-when { font-size: 12.5px; color: var(--muted); }
.cv-say { margin: 0; font-size: 13px; color: var(--ink-2); }
.cv-say.muted, .cv .muted { color: var(--muted); }
.cv-lg { display: flex; flex-wrap: wrap; gap: 8px 18px; font-size: 12px; color: var(--muted); }
.cv-lg span { display: inline-flex; align-items: center; gap: 6px; }
.sw.aft, .v7c-l .sw.aft { background: var(--data-2); }
.sw.dash { height: 0; width: 14px; border-radius: 0; border-top: 2px dashed var(--ink-2); }
.sw.ramp { background: linear-gradient(90deg, color-mix(in oklab, var(--data) 10%, var(--surface)), var(--data)); width: 22px; }
.sw.paid { background: var(--surface); box-shadow: inset 0 0 0 2px var(--ink); }
.sw.bar { background: var(--data); }
.sw.cum, .v7c-l .sw.cum { background: var(--v7-cmp); border-radius: 50%; }
.sw.med { width: 0; height: 12px; border-radius: 0; border-left: 2px dashed var(--ink); }
.cv-bar { fill: var(--data); transition: opacity 120ms ease; }
.cv-cum { fill: none; stroke: var(--v7-cmp); stroke-width: 2; stroke-linejoin: round; }
.cv-cumd { fill: var(--surface); stroke: var(--v7-cmp); stroke-width: 2; }
.cv-med { stroke: var(--ink); stroke-width: 1.5; stroke-dasharray: 3 3; }
.cv-bv { fill: var(--ink-2); font-size: 10px; font-weight: 600; font-variant-numeric: tabular-nums; }
.cv-medt { fill: var(--ink); font-size: 11px; font-weight: 650; paint-order: stroke; stroke: var(--surface); stroke-width: 4px; }
.cv-axl { font-size: 11px; color: var(--muted); text-align: center; }
.cv-ag { display: grid; gap: 10px; padding: 16px 18px; border-radius: 14px; box-shadow: inset 0 0 0 1px var(--line); min-width: 0; align-content: start; }
.cv-ag-h { display: flex; justify-content: space-between; gap: 8px; font-size: 13px; font-weight: 650; color: var(--ink); }
.cv-ag-h .muted { font-weight: 400; }
.cv-ag-say { margin: 0; font-size: 14px; line-height: 1.45; color: var(--ink-2); text-wrap: pretty; }
.cv-ag-say b { color: var(--ink); }
.cv-ag-rows, .cv-pl-rows { display: grid; gap: 2px; }
.cv-ag-r, .cv-pl-r { display: grid; grid-template-columns: minmax(96px, 120px) 1fr auto; align-items: center; gap: 12px; padding: 7px 0; font-size: 13px; color: var(--ink-2); }
.cv-ag-r.is-top .cv-ag-l { color: var(--ink); font-weight: 650; }
.cv-ag-t { height: 10px; border-radius: 99px; background: var(--surface-3); overflow: hidden; }
.cv-ag-t i { display: block; height: 100%; border-radius: 99px; background: color-mix(in oklab, var(--data) 55%, var(--surface)); }
.cv-ag-r.is-top .cv-ag-t i, .cv-pl-r:first-child .cv-ag-t i { background: var(--data); }
.cv-ag-r b, .cv-pl-r b { color: var(--ink); font-weight: 650; text-align: right; }
.cv-pl { display: grid; gap: 12px; max-width: 860px; }
.cv-pl-r { grid-template-columns: minmax(180px, 260px) 1fr auto; }
.cv-pl-l { display: inline-flex; align-items: center; gap: 8px; min-width: 0; color: var(--ink); }
.cv-pl-ic { display: inline-flex; gap: 2px; }
.cv-pl-r.both .cv-ag-t i { background: color-mix(in oklab, var(--data) 35%, var(--surface)); }
@media (max-width: 600px) { .cv-pl-r { grid-template-columns: minmax(0, 1fr) auto; } .cv-pl-r .cv-ag-t { grid-column: 1 / -1; grid-row: 2; } }
.cv-venn { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; align-items: center; }
.cv-vpic { display: grid; place-items: center; min-width: 0; }
.cv-va { fill: color-mix(in oklab, var(--src-meta) 20%, transparent); stroke: var(--src-meta); stroke-width: 1.5; }
.cv-vb { fill: color-mix(in oklab, var(--src-google) 20%, transparent); stroke: var(--src-google); stroke-width: 1.5; }
.cv-vn { fill: var(--ink); font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--surface); stroke-width: 4px; }
.cv-vl { fill: var(--ink-2); font-size: 12px; font-weight: 600; }
.cv-vside { display: grid; gap: 10px; }
.cv-vs { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; padding: 12px 14px; border-radius: 12px; box-shadow: inset 0 0 0 1px var(--line); }
.cv-vs .cv-vk { font-size: 12.5px; font-weight: 600; color: var(--ink); display: inline-flex; align-items: center; gap: 8px; }
.cv-vs .cv-vk::before { content: ''; width: 10px; height: 10px; border-radius: 3px; }
.cv-vs.a .cv-vk::before { background: var(--src-meta); }
.cv-vs.b .cv-vk::before { background: var(--src-google); }
.cv-vs.ab .cv-vk::before { background: color-mix(in oklab, var(--src-meta) 50%, var(--src-google)); }
.cv-vs b { font-size: 20px; font-weight: 650; text-align: right; grid-row: span 2; align-self: center; }
.cv-vs .muted { font-size: 12px; }
.cv-vo { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 6px; font-size: 12.5px; }
.cv-vo li { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.cv-gwrap { overflow-x: auto; margin: 0 -4px; padding: 0 4px 4px; }
.cv-gt { border-collapse: separate; border-spacing: 3px; width: 100%; font-size: 12px; font-variant-numeric: tabular-nums; }
.cv-gt th { font-weight: 500; color: var(--muted); text-align: right; padding: 6px 8px; white-space: nowrap; }
.cv-gt th.l { text-align: left; color: var(--ink); font-weight: 600; position: sticky; left: 0; background: var(--surface); z-index: 1; }
.cv-gt thead th.l { color: var(--muted); font-weight: 500; }
.cv-gt td { padding: 7px 8px; text-align: right; white-space: nowrap; color: var(--ink-2); border-radius: 6px; }
.cv-gt td.cv-c { font-weight: 600; }
.cv-gt td.cv-c.paid { box-shadow: inset 0 0 0 2px var(--ink); }
.cv-gt td.cv-e { background: var(--surface-2); }
.cv-gt tfoot th, .cv-gt tfoot td { padding-top: 10px; font-weight: 650; color: var(--ink); text-align: right; box-shadow: inset 0 1px 0 var(--line-strong); border-radius: 0; }
.cv-gt tfoot th.l { text-align: left; }
@media (max-width: 1100px) { .cv-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cv-venn { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) { .cv-sec { padding: 16px; } .cv-tv { font-size: 26px; } .cv-tile { padding: 14px; } .cv-tiles { gap: 10px; } }
/* v7 Customers flagship (2026-12-02): the story, the lead sentences, repeat timing, the product journey, the ideas */
.cv { --cv-o2: #E2661A; --cv-o3: #A8400A; --cv-o4: #6E2504; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) .cv { --cv-o2: #FFA060; --cv-o3: #DA6A22; --cv-o4: #A84D14; } }
:root[data-theme="dark"] .cv { --cv-o2: #FFA060; --cv-o3: #DA6A22; --cv-o4: #A84D14; }
.cv-story { margin: 6px 0 4px; max-width: 60ch; font-family: 'Bricolage Grotesque', inherit; font-size: 23px; line-height: 1.32; font-weight: 500; letter-spacing: -.012em; color: var(--ink); text-wrap: pretty; }
.cv-lead { margin: 0; max-width: 70ch; font-size: 15.5px; line-height: 1.45; font-weight: 600; color: var(--ink); text-wrap: pretty; }
.cv-h .cv-hx { margin-left: auto; }
.cv-timing { display: grid; gap: 10px; }
.cv-tlg { gap: 8px 20px; font-size: 12.5px; }
.cv-tlg b { font-weight: 600; color: var(--ink); }
.sw.o2, .v7c-l .sw.o2 { background: var(--cv-o2); } .sw.o3, .v7c-l .sw.o3 { background: var(--cv-o3); } .sw.o4, .v7c-l .sw.o4 { background: var(--cv-o4); }
.cv-tb { transition: opacity 120ms ease; }
.cv-tb.o2 { fill: var(--cv-o2); } .cv-tb.o3 { fill: var(--cv-o3); } .cv-tb.o4 { fill: var(--cv-o4); }
.cv-timing svg:has(.cv-tb.on) .cv-tb:not(.on) { opacity: .4; }
.cv-tbv { fill: var(--ink); font-size: 11.5px; font-weight: 650; font-variant-numeric: tabular-nums; }
.cv-axt { fill: var(--muted); }
.cv-fold { font-size: 13px; }
.cv-fold summary { cursor: pointer; width: max-content; padding: 4px 0; font-weight: 600; color: var(--ink-2); }
.cv-fold[open] summary { margin-bottom: 8px; }
.cv-tt { max-width: 640px; }
.cv-jr { display: grid; grid-template-columns: minmax(220px, 300px) minmax(0, 1fr); gap: 28px; align-items: start; }
.cv-jl { display: grid; gap: 4px; align-content: start; }
.cv-jli { display: grid; gap: 5px; padding: 10px 12px; border: 0; border-radius: 12px; background: transparent; color: var(--ink); font: inherit; text-align: left; cursor: pointer; box-shadow: inset 0 0 0 1px transparent; transition: background-color 160ms ease, box-shadow 160ms ease, transform 120ms var(--ease-out, ease-out); }
@media (hover: hover) and (pointer: fine) { .cv-jli:not(.on):hover { background: var(--surface-2); } }
.cv-jli:active { transform: scale(.985); }
.cv-jli.on { background: color-mix(in oklab, var(--data) 8%, var(--surface)); box-shadow: inset 0 0 0 1.5px color-mix(in oklab, var(--data) 55%, transparent); }
.cv-jli:focus-visible { outline: 2px solid var(--data); outline-offset: 2px; }
.cv-jln { font-size: 14px; font-weight: 600; line-height: 1.3; }
.cv-jlm { font-size: 12px; color: var(--muted); }
.cv-jlr { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; font-size: 12px; color: var(--ink-2); }
.cv-jlr b { font-weight: 600; }
.cv-jlt { height: 6px; border-radius: 99px; background: var(--surface-3); overflow: hidden; }
.cv-jlt i { display: block; height: 100%; border-radius: 99px; background: var(--data); }
.cv-jf { min-width: 0; }
.cv-fwrap { display: grid; gap: 8px; min-width: 0; }
.cv-fcap { margin: 0; font-size: 13px; color: var(--ink-2); }
.cv-fcap .cv-jlx { margin-left: 8px; vertical-align: 1px; }
.cv-jlx { justify-self: start; display: inline-block; padding: 1px 7px; border-radius: 999px; font-size: 11.5px; font-weight: 600; line-height: 18px; color: var(--ink-2); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); }
.cv-fgone { font-style: italic; }
.cv-gt th.cv-tg { text-align: center; color: var(--ink); font-weight: 600; }
.cv-gt .cv-ts { color: var(--muted); }
.cv-fcap b { color: var(--ink); font-weight: 650; }
.cv-rib { fill: color-mix(in oklab, var(--data) 20%, transparent); transition: fill 160ms ease; }
.cv-rib.top { fill: color-mix(in oklab, var(--data) 46%, transparent); }
@media (hover: hover) and (pointer: fine) { .cv-rib:hover { fill: color-mix(in oklab, var(--data) 64%, transparent); } }
.cv-fn { fill: var(--data-2); } .cv-fn.top { fill: var(--data); } .cv-fn.other { fill: var(--data-cmp); }
.cv-rib.other { fill: color-mix(in oklab, var(--muted) 14%, transparent); } .cv-fl.other { fill: var(--ink-2); font-weight: 500; }
.cv-fh { fill: var(--muted); font-size: 11.5px; font-weight: 500; }
.cv-fl { fill: var(--ink); font-size: 13px; font-weight: 600; }
.cv-fs { fill: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
.cv-ideas { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.cv-idea { display: grid; gap: 6px; align-content: start; padding: 16px 18px; border-radius: 14px; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--line); min-width: 0; }
.cv-itag { font-size: 12px; font-weight: 650; color: var(--ink-2); }
.cv-itag .muted { font-weight: 500; }
.cv-it { margin: 0; font-size: 15px; line-height: 1.4; font-weight: 600; color: var(--ink); text-wrap: pretty; }
.cv-iw { margin: 0; font-size: 13px; line-height: 1.45; color: var(--muted); text-wrap: pretty; }
@media (max-width: 900px) { .cv-jr { grid-template-columns: minmax(0, 1fr); gap: 16px; } .cv-jl { grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); } }
@media (max-width: 760px) { .cv-ideas { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) { .cv-story { font-size: 19px; } .cv-lead { font-size: 14.5px; } .cv-h .cv-hx { margin-left: 0; } .cv-jl { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; } .cv-jli { padding: 8px 10px; box-shadow: inset 0 0 0 1px var(--line); } .cv-jlm, .cv-jlt { display: none; } .cv-jlr { grid-template-columns: minmax(0, 1fr); } .cv-jlr b { font-weight: 500; color: var(--muted); } }
`;
