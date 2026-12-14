/* Customers > Lifecycle, Retention, Product paths and Groups: the drawing parts the four pages share (v7 kit parts plus
   two charts of their own, DESIGN.md 5, 5i and 5j). The blue note, the change pill, the fold, the loading shapes, rank
   shading and the keyboard hold come from Creative's shared parts (pages/creative/all/view.js), so the habits read the
   same on every page.
     figRow(figs, win)          one row of tiles, each with its change pill and "vs X the period before"; a tile opens
                                the metric pop-up
     stageBar(rows)             orders by order number as ONE bar: solid = an ad or email click came first, striped = no click
     clickBar(split, total)     a part split by Ad click, Email or SMS click, No click (kit stackBar)
     curveChart(points)         the come-back curve: share back by week, 1, 3, 6 and 12 months marked, ember line on its
                                gradient, one shared tooltip, arrow keys walk the weeks
     hoverable(el, tip)         the one tooltip on hover and focus for a part of our own
     lifeFrame(el, ctx, ...)    the page run: the customers read, placeholder shapes plus words, a note when data is missing
   Color: ember for the line (the brand), an ember to ink ramp by order number for the click (solid) and no click
   (stripes), the email mark for email. */

import { h } from '../../../kit/v7-dom.js';
import { tile, stackBar, showTip, hideTip, metricPop, stateBox, stateChip } from '../../../kit/v7.js';
import { windowFor } from '../../../window.js';
import { addStyles } from '../../../kit.js';
import { headSource, headAsOf, SHELF } from '../../../heads.js';
import { cxStyles, note, vsPill, pageFrame, ask } from '../../creative/all/view.js';
import { customersFor } from '../reads.js';
import { lifeOf, fmtOf, count, pct, money, STAGE, CLICK_PARTS } from './model.js';

const ok = v => v != null && v !== '' && isFinite(+v);
/* the click (solid) and no click (stripes) on one ember ramp (Dec 11 2026, was grey): 1st order ember, then a deeper
   tone per order number toward ink, so order number is one hue that steps; Meta blue, Google teal and Email violet stay
   free for the channels */
const TONE = ['var(--lc-1)', 'var(--lc-2)', 'var(--lc-3)'];
const STRIPE = t => `repeating-linear-gradient(135deg, ${t} 0 3px, color-mix(in oklab, ${t} 28%, var(--surface)) 3px 7px)`;
export const CLICK_COLOR = { ads: 'var(--lc-1)', email: 'var(--email)', none: STRIPE('var(--lc-1)') };

/** The one tooltip beside a part of our own, on hover and keyboard focus. */
export function hoverable(el, tip) {
  const show = () => { const r = el.getBoundingClientRect(); showTip(r.left + r.width / 2, r.top, typeof tip === 'function' ? tip() : tip); };
  el.addEventListener('pointerenter', show); el.addEventListener('focus', show);
  el.addEventListener('pointerleave', hideTip); el.addEventListener('blur', hideTip);
  return el;
}

/** A change pill for a rate, in points (a share minus a share, never a percent of a percent): "Up 1 pt". neutral:
    a move that is neither good nor bad keeps its arrow and words with no green or red. */
export function ptsPill(now, before, { lowBetter = false, neutral = false, word = 'the period before', fmt = pct } = {}) {
  if (!ok(now) || !ok(before)) return ok(before) ? h('div', { class: 'cx-vs' }, h('span', null, 'vs ' + fmt(before) + ' ' + word)) : h('div', { class: 'cx-vs' }, h('span', null, 'Nothing to compare with ' + word));
  const d = Math.round((+now - +before) * 100);
  const words = d === 0 ? 'Flat' : (d > 0 ? 'Up ' : 'Down ') + Math.abs(d) + (Math.abs(d) === 1 ? ' pt' : ' pts');
  const tone = d === 0 || neutral ? null : (d > 0) !== lowBetter ? 'good' : 'bad';
  return h('div', { class: 'cx-vs' }, stateChip(tone, words), h('span', null, 'vs ' + fmt(before) + ' ' + word));
}

/** One row of tiles (DESIGN 5g: one row per page or per view), each with its change against the period before. */
export function figRow(figs, { win, beforeWin, word = 'the period before' } = {}) {
  return h('div', { class: 'l7-krow' + (figs.length === 4 ? ' l7-k4' : '') + ' lc-krow', role: 'group', 'aria-label': win || 'These dates' }, figs.map(f => {
    const fmt = fmtOf(f.fmt);
    const lowBetter = f.fmt === 'days';
    return tile({ label: f.label, value: ok(f.now) ? +f.now : null, fmt: v => fmt(v), src: 'tw',
      sub: f.fmt === 'pct' ? ptsPill(f.now, f.before, { neutral: !!f.neutral, word }) : vsPill(f.now, f.before, fmt, { lowBetter, neutral: !!f.neutral, word }),
      aria: f.label + ', ' + fmt(f.now) + (win ? ', ' + win : '') + '. Open the details',
      onClick: () => metricPop({ title: f.label, value: fmt(f.now), win, rows: [['These dates', fmt(f.now)], ['The period before' + (beforeWin ? ', ' + beforeWin : ''), fmt(f.before)]],
        text: 'From Triple Whale’s order history, paying orders only.' }) });
  }));
}

/** Orders by order number as one bar: each stage's width is its orders, its solid part the
    orders with an ad or email click first, its striped part no click. A legend under it carries each count and its pill. */
export function stageBar(rows, { onPick } = {}) {
  const total = rows.reduce((t, r) => t + r.orders, 0) || 1;
  const bar = h('div', { class: 'lc-bar', role: 'group', 'aria-label': 'Orders by order number' });
  rows.forEach((r, i) => {
    if (!r.orders) return;
    const seg = h('button', { type: 'button', class: 'lc-seg', style: `flex:${r.orders / total} 1 0`, 'data-fk': 'stage:' + r.id,
      'aria-label': `${r.label}: ${count(r.orders)} orders, ${count(r.click)} with a click, ${count(r.none)} with no click` },
      r.click ? h('span', { class: 'lc-solid', style: `flex:${r.click} 1 0;background:${TONE[i]}` }) : null,
      r.none ? h('span', { class: 'lc-stripe', style: `flex:${r.none} 1 0;background:${STRIPE(TONE[i])}` }) : null,
      r.orders / total > 0.09 ? h('span', { class: 'lc-seg-l' + (r.orders / total < 0.22 ? ' small' : ''), 'aria-hidden': 'true' }, r.short + ' ' + count(r.orders)) : null);
    hoverable(seg, () => ({ t: r.label + ', ' + pct(r.share) + ' of orders', v: count(r.orders) + ' orders, ' + money(r.revenue),
      s: `Ad click ${count(r.ads)}, email or SMS ${count(r.email)}, no click ${count(r.none)}` }));
    if (onPick) seg.addEventListener('click', () => { hideTip(); onPick(r); });
    bar.append(seg);
  });
  const key = h('div', { class: 'lc-key' },
    h('span', null, h('i', { class: 'lc-sw', style: `background:${TONE[0]}` }), 'Solid: an ad or email click came before the order'),
    h('span', null, h('i', { class: 'lc-sw', style: `background:${STRIPE(TONE[0])}` }), 'Striped: no click'));
  return h('div', { class: 'lc-barw' }, h('div', { class: 'l7-well lc-well' }, bar), key);
}

/** The legend rows under the stage bar: each stage's orders, its share and its change. */
export function stageLegend(rows, { onPick } = {}) {
  return h('ul', { class: 'lc-legend' }, rows.map((r, i) => {
    const kids = [h('span', { class: 'lc-ln' }, h('i', { class: 'lc-sw', style: `background:${TONE[i]}` }), h('b', null, r.label), h('small', null, r.def)),
      h('span', { class: 'lc-lv' }, h('b', null, count(r.orders)), h('small', null, pct(r.share) + ' of orders')),
      vsPill(r.orders, r.before, count)];
    /* the legend opens the same view as its piece of the bar (a 44px target on a phone) */
    return h('li', null, onPick ? h('button', { type: 'button', class: 'lc-lb', 'data-fk': 'legend:' + r.id, 'aria-label': `${r.label}: ${count(r.orders)} orders. Look closer`, onclick: () => onPick(r) }, ...kids) : kids);
  }));
}

/** A part split by click: Ad click, Email or SMS click, No click. */
export function clickBar(split, { of = 'orders', label = 'By click' } = {}) {
  const n = (split.ads || 0) + (split.email || 0) + (split.none || 0);
  if (!n) return null;
  return stackBar({ label, fmt: v => count(v) + ' ' + of, parts: CLICK_PARTS.map(p => ({ label: p.label, value: split[p.id] || 0, color: CLICK_COLOR[p.id],
    tip: { t: p.label, v: count(split[p.id] || 0) + ' ' + of, s: pct((split[p.id] || 0) / n) + ' of ' + count(n) } })) });
}

/** The come-back curve: one point per week since the first order, the share of first-time buyers old enough who have
    ordered again by then. Marks at 1, 3, 6 and 12 months. Hover or arrow keys move a crosshair and the one tooltip. */
export function curveChart(points, { height = 240, label = 'Share of first-time buyers who ordered again, by weeks since the first order' } = {}) {
  /* the SVG stretches to the box, so every word on it is HTML (a stretched SVG font would be unreadable on a phone) */
  const W = 1000, H = height, padL = 0, padR = 0, padT = 4, padB = 0;
  const n = points.length;
  const box = h('div', { class: 'lc-curve', tabindex: '0', role: 'img', 'aria-label': label + '. Use the arrow keys to read each week.' });
  if (!n) return box;
  const maxRate = Math.max(...points.map(p => p.rate || 0), 0.01);
  const top = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.8, 1].find(t => t >= maxRate * 1.08) || 1;
  const maxW = Math.max(52, points[n - 1].week);
  const x = w => padL + ((w - 1) / Math.max(1, maxW - 1)) * (W - padL - padR);
  const y = v => padT + (1 - v / top) * (H - padT - padB);
  const line = points.map((p, i) => (i ? 'L' : 'M') + x(p.week).toFixed(1) + ' ' + y(p.rate).toFixed(1)).join(' ');
  const area = line + ` L${x(points[n - 1].week).toFixed(1)} ${y(0)} L${x(points[0].week).toFixed(1)} ${y(0)} Z`;
  const grid = [0, 0.5, 1].map(f => `<line x1="0" x2="${W}" y1="${y(top * f)}" y2="${y(top * f)}" class="lc-gl${f === 0 ? ' base' : ''}" vector-effect="non-scaling-stroke"/>`).join('');
  /* the 12 month mark sits on the last week (52 weeks is 364 days) */
  const MK = [[30 / 7, '1 month'], [90 / 7, '3 months'], [180 / 7, '6 months'], [365 / 7, '12 months']].map(([w, t]) => [Math.min(w, maxW), t]).filter(([w]) => w <= maxW);
  const marks = MK.map(([w]) => `<line x1="${x(w)}" x2="${x(w)}" y1="${padT}" y2="${H - padB}" class="lc-mk" vector-effect="non-scaling-stroke"/>`).join('');
  const id = 'lcg' + Math.random().toString(36).slice(2, 8);
  const plot = h('div', { class: 'lc-plot' });
  plot.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--ember)" stop-opacity=".32"/><stop offset="1" stop-color="var(--ember)" stop-opacity="0"/></linearGradient></defs>${grid}${marks}<path d="${area}" fill="url(#${id})"/><path d="${line}" class="lc-ln" vector-effect="non-scaling-stroke"/><line class="lc-x" y1="${padT}" y2="${H - padB}" x1="0" x2="0" vector-effect="non-scaling-stroke"/></svg><span class="lc-dot" aria-hidden="true"></span>`;
  plot.append(...[0.5, 1].map(f => h('span', { class: 'lc-yl', 'aria-hidden': 'true', style: `top:${(y(top * f) / H) * 100}%` }, Math.round(top * f * 100) + '%')));
  const xl = h('div', { class: 'lc-xl', 'aria-hidden': 'true' }, MK.map(([w, t]) => h('span', { style: `left:${(x(w) / W) * 100}%` + (x(w) / W > 0.9 ? ';transform:translateX(-100%)' : '') }, h('span', { class: 'lc-full' }, t), h('span', { class: 'lc-short' }, t.replace(/ months?$/, ' mo')))));
  const live = h('span', { class: 'l7-sr', 'aria-live': 'polite' });
  box.append(plot, xl, live);
  const svg = plot.firstChild, cross = svg.querySelector('.lc-x'), dot = plot.querySelector('.lc-dot');
  let at = -1;
  const show = (i, announce = false) => {
    at = Math.max(0, Math.min(n - 1, i));
    const p = points[at], r = svg.getBoundingClientRect();
    const px = (x(p.week) / W) * r.width, py = (y(p.rate) / H) * r.height;
    cross.setAttribute('x1', x(p.week)); cross.setAttribute('x2', x(p.week)); box.classList.add('on');
    dot.style.transform = `translate(${px}px, ${py}px)`;
    const wk = p.week === 1 ? '1 week' : p.week + ' weeks';
    const tip = { t: 'Within ' + wk + ' of the first order', v: pct(p.rate) + ' ordered again', s: 'From ' + count(p.customers) + ' first-time buyers followed that far' };
    showTip(r.left + px, r.top + py, tip);
    if (announce) live.textContent = tip.t + ': ' + tip.v + '.';
  };
  const off = () => { at = -1; box.classList.remove('on'); hideTip(); };
  const pick = cx => { const r = svg.getBoundingClientRect(); const wx = ((cx - r.left) / r.width) * W; let best = 0; points.forEach((p, i) => { if (Math.abs(x(p.week) - wx) < Math.abs(x(points[best].week) - wx)) best = i; }); show(best); };
  box.addEventListener('pointermove', e => pick(e.clientX));
  box.addEventListener('pointerdown', e => pick(e.clientX));
  box.addEventListener('pointerleave', off);
  box.addEventListener('blur', off);
  box.addEventListener('focus', () => show(at >= 0 ? at : Math.min(n - 1, 12), true));
  box.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1, PageUp: 4, PageDown: -4 }[e.key];
    if (step) { e.preventDefault(); show((at < 0 ? 0 : at) + step, true); }
    else if (e.key === 'Home') { e.preventDefault(); show(0, true); } else if (e.key === 'End') { e.preventDefault(); show(n - 1, true); }
  });
  return box;
}

/** The one line under a card title on a page that reads all order history (Retention, Product paths). -> the card */
export function allHistoryLine(card) {
  const head = card.querySelector('.l7-card-h');
  const line = h('p', { class: 'cx-sub lc-allh' }, 'Uses all order history, not the dates at the top.');
  head ? head.after(line) : card.prepend(line);
  return card;
}

/** The page's opening line: its question, with Triple Whale as the source. */
export const lifeAsk = q => ask(q, ['tw']);

/** A blue note for each state with nothing to draw (no Triple Whale, an older answer, no paying orders). */
export function lifeNote(life) {
  return h('div', { class: 'l7 cx lc' }, stateBox({ kind: 'empty', title: life.title, text: '' }), note(life.note));
}

/** One run of a Customers page: the read, grey shapes plus words after 300ms, the note when data is missing, else
    draw(ctx, life, d). A failed read is an error with Try again. -> the frame (stop it on cleanup). */
export function lifeFrame(el, ctx, { words, failTitle, draw, allHistory = false }) {
  cxStyles(); lifeStyles();
  if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7 cx lc' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Customers are read one brand at a time. Pick a brand at the top.' }))); return null; }
  const frame = pageFrame(el, { words, failTitle,
    /* a page that reads all history (Retention, Paths) asks with one fixed window, so the date picker never refetches it */
    read: () => customersFor(ctx.brand, allHistory ? windowFor(ctx.brand, { preset: '30d' }) : ctx.win),
    draw: d => {
      if (d.state === 'error') throw new Error(d.stateNote || 'Customers did not answer');
      const src = [headSource({ id: 'triple_whale', name: 'Triple Whale orders', asOf: d.asOf, error: null, shelf: SHELF.nightly })];
      ctx.setHead({ asOf: headAsOf(src), sources: src });
      const life = lifeOf(d.answer, ctx.brand);
      if (life.state !== 'ok') return lifeNote(life);
      return draw(life, d);
    } });
  frame.run(false);
  return frame;
}

/** Address helpers: the in-page view (?view=) and picks live in the URL. */
export const param = k => { try { return new URLSearchParams(location.search).get(k); } catch { return null; } };
export const setParam = (k, v) => { try { const u = new URL(location.href); v ? u.searchParams.set(k, v) : u.searchParams.delete(k); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch {} };
/** A link to another Customers tab on the same brand. */
export function tabHref(ctx, tab) {
  const r = (ctx && ctx.route) || {};
  return '#/' + [r.view || 'brand', r.brand || 'all', 'customers', tab].map(encodeURIComponent).join('/');
}

const CSS = `
.lc { --lc-1: var(--ember); --lc-2: color-mix(in oklab, var(--ember) 66%, var(--ink)); --lc-3: color-mix(in oklab, var(--ember) 36%, var(--ink)); }
.lc { grid-template-columns: minmax(0, 1fr); }
.lc > *, .lc .l7-card > *, .lc-body > * { min-width: 0; }
.lc .l7-card > .lc-body { padding: 0 12px 12px; display: grid; gap: 16px; }
.lc-krow { margin: 0; }
.lc-krow .cx-vs { margin-top: 8px; }
.lc-barw { display: grid; gap: 10px; }
.lc-well { padding: 6px; border-radius: var(--r3, 12px); }
.lc-bar { display: flex; gap: 3px; height: 56px; min-width: 0; }
.lc-seg { position: relative; display: flex; min-width: 6px; padding: 0; border: 1px solid transparent; border-radius: 8px; overflow: hidden; background: none; cursor: pointer; transition: filter var(--d-fast, .18s) var(--ease-out), opacity var(--d-fast, .18s) var(--ease-out); }
.lc-seg > span:not(.lc-seg-l) { display: block; height: 100%; min-width: 2px; }
.lc-bar:hover .lc-seg:not(:hover) { opacity: .55; }
.lc-seg:hover { filter: brightness(1.06); }
.lc-seg:active { transform: scale(.985); }
.lc-seg:focus-visible { outline: 2px solid var(--ember-500, var(--ember)); outline-offset: 2px; }
.lc-seg-l { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); font-size: var(--t1); font-weight: 650; color: var(--ink); background: color-mix(in oklab, var(--surface) 82%, transparent); padding: 2px 6px; border-radius: 6px; white-space: nowrap; font-variant-numeric: tabular-nums; pointer-events: none; }
.lc-key { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: var(--t1); color: var(--muted); }
.lc-key span { display: inline-flex; align-items: center; gap: 8px; }
.lc-sw { display: inline-block; flex: none; width: 18px; height: 12px; border-radius: 3px; }
.lc-legend { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 24px; }
.lc-allh { margin: -4px 0 6px; }
.lc-name { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; white-space: normal; overflow-wrap: anywhere; min-width: 0; }
.lc-lb { display: grid; gap: 6px; align-content: start; width: 100%; min-height: 44px; padding: 8px; margin: -8px; border: 0; border-radius: 10px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.lc-lb:hover { background: color-mix(in oklab, var(--ink) 4%, transparent); }
.lc-lb:focus-visible { outline: 2px solid var(--ember-500, var(--ember)); outline-offset: 2px; }
.lc-legend li { display: grid; gap: 6px; align-content: start; padding-top: 12px; border-top: 1px solid var(--line); }
.lc-ln { display: grid; grid-template-columns: auto 1fr; gap: 2px 8px; align-items: center; }
.lc-ln b { font-weight: 600; color: var(--ink); } .lc-ln small { grid-column: 2; font-size: var(--t1); color: var(--muted); }
.lc-lv { display: flex; align-items: baseline; gap: 8px; font-variant-numeric: tabular-nums; }
.lc-lv b { font-family: var(--display); font-size: 26px; font-weight: 750; letter-spacing: -.02em; color: var(--ink); } .lc-lv small { font-size: var(--t1); color: var(--muted); }
.lc-views { padding: 0 12px; }
.lc-views .l7-seg, .lc-views .l7-tabs { max-width: 100%; overflow-x: auto; }
.lc-say { margin: 0; max-width: 70ch; font-size: 15px; line-height: 1.5; color: var(--ink-2); text-wrap: pretty; }
.lc-curve { position: relative; outline: none; border-radius: 10px; touch-action: pan-y; }
.lc-curve:focus-visible { box-shadow: var(--focus, 0 0 0 2px var(--ember)); }
.lc-curve svg { display: block; width: 100%; height: 240px; overflow: visible; }
.lc-curve .lc-gl { stroke: var(--line); stroke-width: 1; } .lc-curve .lc-gl.base { stroke: color-mix(in oklab, var(--ink) 22%, transparent); }
.lc-plot { position: relative; }
.lc-xl .lc-short { display: none; }
@media (max-width: 767px) { .lc-xl .lc-short { display: inline; } }
.lc-yl { position: absolute; left: 0; transform: translateY(calc(-100% - 2px)); font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; pointer-events: none; }
.lc-xl { position: relative; height: 22px; margin-top: 6px; }
.lc-xl > span { position: absolute; top: 0; transform: translateX(-50%); font-size: 12px; color: var(--muted); white-space: nowrap; }
.lc-curve .lc-mk { stroke: color-mix(in oklab, var(--ink) 30%, transparent); stroke-dasharray: 4 4; stroke-width: 1; }
.lc-curve .lc-ln { fill: none; stroke: var(--ember); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
.lc-curve .lc-x { stroke: color-mix(in oklab, var(--ink) 40%, transparent); stroke-width: 1; opacity: 0; }
.lc-curve.on .lc-x { opacity: 1; }
.lc-dot { position: absolute; left: -6px; top: -6px; width: 12px; height: 12px; border-radius: 50%; background: var(--ember); border: 2px solid var(--surface); box-shadow: 0 0 0 1px var(--ember-lo, var(--ember)); opacity: 0; pointer-events: none; }
.lc-curve.on .lc-dot { opacity: 1; }
.lc-link { font-size: var(--t1); color: var(--ink-2); }
.lc-link a { color: var(--ink); font-weight: 600; text-underline-offset: 3px; }
.lc .l7-coh td.nil { color: var(--muted); font-weight: 500; }
.lc-cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.lc-col { display: grid; gap: 8px; align-content: start; min-width: 0; padding: 12px; border-radius: var(--r3, 12px); background: color-mix(in oklab, var(--ink) 3%, transparent); border: 1px solid var(--line); }
.lc-col h3 { margin: 0 0 4px; display: grid; gap: 2px; font-size: var(--t2); font-weight: 650; color: var(--ink); }
.lc-col h3 small { font-size: var(--t1); font-weight: 500; color: var(--muted); }
/* a column is narrow: each row is its name and share, the bar under them (the kit's phone layout, at every width) */
.lc-col .l7-rank { margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
.lc-col .l7-rank > li { display: block; }
.lc-col .l7-rank-r, .lc-col .l7-rank > li > .l7-rank-r { grid-template-columns: minmax(0, 1fr) auto; gap: 4px 10px; padding: 8px; }
.lc-col .l7-rank-t { grid-column: 1 / -1; grid-row: 2; }
.lc-col .l7-rank-v .l7-state { font-size: 11px; }
.lc .l7-rank-l b { white-space: normal; overflow-wrap: anywhere; }
.lc-col .l7-rank-r.on { box-shadow: inset 0 0 0 2px var(--ember); border-radius: 10px; }
.lc-col p { margin: 0; font-size: var(--t1); color: var(--muted); line-height: 1.45; }
.lc-moves { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.lc-moves h3 { margin: 0 0 8px; font-size: var(--t2); font-weight: 650; color: var(--ink); }
.lc-gname { display: grid; min-width: 0; } .lc-gname small { font-size: var(--t1); color: var(--muted); font-weight: 400; white-space: normal; }
.l7-tbl tbody th span.lc-gname { display: grid; white-space: normal; }
.lc-h3 { margin: 8px 0 0; font-size: var(--t2); font-weight: 650; color: var(--ink); }
.lc-cohk { margin: 0; text-align: right; font-size: var(--t1); font-weight: 600; color: var(--muted); }
.lc-pad { padding: 0 12px; } .cx-sub.lc-pad0 { padding: 0; }
.lc-sw.lc-now { background: color-mix(in oklab, var(--ink) 45%, var(--surface)); } .lc-sw.lc-was { background: none; border: 1.5px dashed color-mix(in oklab, var(--ink) 50%, transparent); }
.l7-tbl tbody tr.lc-on th, .l7-tbl tbody tr.lc-on td { background: color-mix(in oklab, var(--ember) 7%, transparent); }
.lc-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 0 12px 12px; }
@media (max-width: 900px) {
  .lc-cols, .lc-moves { grid-template-columns: minmax(0, 1fr); }
  .lc-legend { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 767px) {
  .lc-curve svg { height: 200px; }
  .lc-bar { height: 48px; }
  .lc-seg-l.small { display: none; }
  .lc-xl .lc-full { display: none; }
  .lc .l7-coh td, .lc .l7-coh th { height: 44px; }
  .lc-link a { display: inline-flex; align-items: center; min-height: 44px; }
}
@media (prefers-reduced-motion: reduce) { .lc-seg { transition: none; } }
`;
export const lifeStyles = () => addStyles('lc-css', CSS);
export { STAGE };
