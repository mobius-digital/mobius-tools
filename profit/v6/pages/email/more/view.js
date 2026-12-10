/* Email / SMS > Themes, Health and Tests: the drawing parts the three tabs share (v7 kit parts, DESIGN.md 5 and 5m). The
   blue note, change pills, rank shading, the fold and the loading shapes are Creative's shared parts
   (pages/creative/all/view.js), so the habits read the same on every page.
     emFrame(el, ctx, ...)    the page run: the read, grey shapes plus words, Klaviyo missing as a note (Attentive named)
     ptPill(now, before)      a change pill for a rate in points, with the decimals a small rate needs (click rate 0.2 pts)
     gradeChip(grade)         Excellent, Good, Fair or Poor, as words with a tone (never color alone)
     multiLine(...)           one line per group over weeks, a shared tooltip, arrow keys walk the weeks
   Color: the first line is ember (the group that sold the most), the others neutral ink with their own dash, so a line
   is told apart by its dash and its label, never by color alone. */

import { h, ic } from '../../../kit/v7-dom.js';
import { stateBox, stateChip, showTip, hideTip, niceTop } from '../../../kit/v7.js';
import { addStyles } from '../../../kit.js';
import { cxStyles, note, pageFrame } from '../../creative/all/view.js';
import { attentiveOf } from '../v7-model.js';
import { APP_NAME } from '../../../config.js';
import { md, pct } from './model.js';

const ok = v => v != null && v !== '' && isFinite(+v);

/** The page run for an Email / SMS tab. read() -> d with d.camps (the campaigns read) and d.sources; draw(d) -> node. */
export function emFrame(el, ctx, { words, failTitle, read, draw, what }) {
  cxStyles(); emStyles();
  if (!ctx.brand) { el.replaceChildren(h('div', { class: 'l7 cx em8' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Email / SMS reads one brand at a time. Pick a brand at the top.' }))); return null; }
  const frame = pageFrame(el, { words, failTitle, read: fresh => read(!!fresh),
    draw: d => {
      ctx.setHead({ asOf: d.asOf, sources: d.sources });
      if (d.camps && d.camps.error) {
        const miss = klaviyoMissing(ctx.brand, d.camps.error, what);
        if (miss) return miss;
        throw new Error('Klaviyo did not answer: ' + d.camps.error);
      }
      return draw(d);
    } });
  frame.run(false);
  return frame;
}
/** Klaviyo is not on this brand: a brand on Attentive is told what this page can and cannot read, never asked to
    connect Klaviyo. null when the error is something else (a failed read). */
export function klaviyoMissing(brand, err, what = 'This page') {
  if (!/not connected|not linked|no key/i.test(String(err || ''))) return null;
  if (attentiveOf(brand, null).connected) return h('div', { class: 'l7 cx em8' }, stateBox({ kind: 'noaccess', title: 'This brand sends with Attentive', text: '' }),
    note(what + ' reads each send from Klaviyo. ' + APP_NAME + ' does not read Attentive sends yet, so there is nothing to show here. Overview shows what Triple Whale credits to Attentive.'));
  return h('div', { class: 'l7 cx em8' }, stateBox({ kind: 'noaccess', title: 'No Klaviyo on this brand', text: '' }),
    note(what + ' reads each send from Klaviyo, and this brand has no Klaviyo connected. Connect it in Brand settings > Integrations, or ask your team to. On Attentive instead? Overview shows what Triple Whale credits to it.'));
}

/** A change pill for a rate in points (a rate minus a rate, never a percent of a percent). A small rate gets decimals,
    so a click rate moving from 0.7% to 0.9% reads "Up 0.2 pts", not "Flat". */
export function ptPill(now, before, { lowBetter = false, neutral = false, word = 'the period before', fmt = pct, step = 0 } = {}) {
  if (!ok(now) || !ok(before)) return ok(before) ? h('div', { class: 'cx-vs' }, h('span', null, 'vs ' + fmt(before) + ' ' + word)) : h('div', { class: 'cx-vs' }, h('span', null, 'Nothing to compare with ' + word));
  return h('div', { class: 'cx-vs' }, ptChip(now, before, { lowBetter, neutral, step }), h('span', null, 'vs ' + fmt(before) + ' ' + word));
}
/** Just the chip, for a table cell. step: a change smaller than this reads Flat (half a grade step on Health). */
export function ptChip(now, before, { lowBetter = false, neutral = false, step = 0 } = {}) {
  if (!ok(now) || !ok(before)) return h('span', { class: 'cx-q' }, ok(now) ? 'New' : '');
  const big = Math.max(Math.abs(+now), Math.abs(+before));
  const dec = big < 0.002 ? 3 : big < 0.02 ? 2 : big < 0.1 ? 1 : 0;
  const d = Math.abs(+now - +before) < step ? 0 : +((+now - +before) * 100).toFixed(dec);
  const words = d === 0 ? 'Flat' : (d > 0 ? 'Up ' : 'Down ') + Math.abs(d) + (Math.abs(d) === 1 ? ' pt' : ' pts');
  const tone = d === 0 || neutral ? null : (d > 0) !== lowBetter ? 'good' : 'bad';
  return stateChip(tone, words);
}

/** A grade as words with its tone: Excellent and Good read good, Fair a warning, Poor bad. */
export function gradeChip(g, { small = false } = {}) {
  if (!g) return h('span', { class: 'cx-q' }, 'Not graded');
  return h('span', { class: 'em8-g g-' + g.id + (small ? ' sm' : '') }, ic(g.id === 'poor' ? 'alert' : g.id === 'fair' ? 'info' : 'check'), g.label);
}

/* the lines' looks: the first ember, the rest ink with a dash each */
const LOOKS = [{ cls: 'l0', dash: '' }, { cls: 'l1', dash: '6 4' }, { cls: 'l2', dash: '2 4' }, { cls: 'l3', dash: '10 4 2 4' }];
/** One line per group over weeks. weeks: [monday]; lines: [{ key, label, values }]; fmt: a value's words; axis: the
    y axis's short words. A week with no value is a gap. -> node */
export function multiLine({ weeks = [], lines = [], fmt = String, axis = fmt, label = 'Over time' } = {}) {
  const n = weeks.length;
  let top = 0;
  for (const l of lines) for (const v of l.values) if (ok(v) && +v > top) top = +v;
  top = niceTop(top || 1);
  const X = i => (n <= 1 ? 50 : (i / (n - 1)) * 100), Y = v => 100 - (+v / top) * 100;
  const runs = vals => { const out = []; let r = null; vals.forEach((v, i) => { if (!ok(v)) { r = null; return; } if (!r) out.push(r = []); r.push(i); }); return out; };
  const pathOf = vals => runs(vals).map(r => r.map((i, j) => (j ? 'L' : 'M') + X(i).toFixed(2) + ' ' + Y(vals[i]).toFixed(2)).join(' ')).join(' ');
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
  lines.forEach((l, i) => {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', pathOf(l.values)); p.setAttribute('class', 'em8-ml-p ' + LOOKS[i % LOOKS.length].cls);
    if (LOOKS[i % LOOKS.length].dash) p.setAttribute('stroke-dasharray', LOOKS[i % LOOKS.length].dash);
    svg.append(p);
  });
  /* a lone week in a run has no segment to draw: a dot says it is there */
  const dots = h('div', { class: 'em8-ml-dots', 'aria-hidden': 'true' });
  lines.forEach((l, li) => l.values.forEach((v, i) => { if (ok(v) && !ok(l.values[i - 1]) && !ok(l.values[i + 1])) dots.append(h('i', { class: LOOKS[li % LOOKS.length].cls, style: `left:${X(i).toFixed(2)}%;top:${Y(v).toFixed(2)}%` })); }));
  const grid = h('div', { class: 'em8-ml-grid', 'aria-hidden': 'true' }, [1, 0.5, 0].map(f => h('i', { class: f === 0 ? 'base' : '', style: `top:${(100 - f * 100).toFixed(1)}%` }, h('span', null, axis(top * f)))));
  const xl = h('i', { class: 'em8-ml-x' });
  const marks = h('div', { class: 'em8-ml-marks', 'aria-hidden': 'true' });
  const box = h('div', { class: 'em8-ml-box', tabindex: '0', role: 'img', 'aria-label': label + '. Use the arrow keys to read each week.' }, grid, svg, dots, xl, marks);
  const tipOf = i => {
    const parts = lines.map(l => l.label + ': ' + (ok(l.values[i]) ? fmt(l.values[i]) : 'no send'));
    return { t: 'Week of ' + md(weeks[i]), v: parts[0], s: parts.slice(1).join('; ') || null };
  };
  let k = -1;
  const show = i => {
    if (i < 0 || !n) { box.classList.remove('on'); hideTip(); k = -1; return; }
    k = i;
    const r = box.getBoundingClientRect(), x = (X(i) / 100) * r.width;
    xl.style.transform = `translateX(${x}px)`;
    marks.replaceChildren(...lines.map((l, li) => (ok(l.values[i]) ? h('i', { class: LOOKS[li % LOOKS.length].cls, style: `left:${X(i).toFixed(2)}%;top:${Y(l.values[i]).toFixed(2)}%` }) : null)).filter(Boolean));
    box.classList.add('on');
    const firstY = lines.map(l => l.values[i]).find(ok);
    showTip(r.left + x, r.top + (ok(firstY) ? (Y(firstY) / 100) * r.height : 0), tipOf(i));
  };
  const at = e => { const r = box.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / (r.width || 1)) * (n - 1)))); };
  box.addEventListener('pointermove', e => show(at(e)));
  box.addEventListener('pointerdown', e => show(at(e)));
  box.addEventListener('pointerleave', () => show(-1));
  box.addEventListener('blur', () => show(-1));
  box.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(Math.max(0, Math.min(n - 1, (k < 0 ? (e.key === 'ArrowRight' ? -1 : n) : k) + (e.key === 'ArrowRight' ? 1 : -1)))); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); show(e.key === 'Home' ? 0 : n - 1); }
    else if (e.key === 'Escape') show(-1);
  });
  const xs = n ? [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i) : [];
  const xlab = h('div', { class: 'em8-ml-xl', 'aria-hidden': 'true' }, xs.map(i => h('span', { style: `left:${X(i).toFixed(2)}%` }, md(weeks[i]))));
  const legend = h('ul', { class: 'em8-ml-key', 'aria-label': 'Lines' }, lines.map((l, i) => h('li', null, h('i', { class: LOOKS[i % LOOKS.length].cls, 'aria-hidden': 'true' }), l.label)));
  return h('div', { class: 'em8-ml' }, legend, box, xlab);
}

/** A small "Chosen by" line of shared words under a card title. */
export const quiet = text => (text ? h('p', { class: 'cx-sub' }, text) : null);

const CSS = `
.em8 { grid-template-columns: minmax(0, 1fr); }
.em8 > *, .em8 .l7-card > * { min-width: 0; }
.em8 .l7-card > .em8-body { padding: 0 12px 12px; display: grid; gap: 16px; }
.em8-cv { display: inline-grid; justify-items: end; gap: 4px; }
.em8-cv .l7-state { font-size: 12px; padding: 1px 7px 1px 4px; }
.em8-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gap); min-width: 0; }
.em8-pair > * { min-width: 0; }
.em8-g { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px 3px 7px; border-radius: var(--pill, 999px); font-size: var(--t1); font-weight: 650; border: 1px solid transparent; white-space: nowrap; }
.em8-g svg { width: 14px; height: 14px; }
.em8-g.g-excellent, .em8-g.g-good { color: var(--good); background: var(--good-bg); }
.em8-g.g-fair { color: var(--warn, #7A5A00); background: var(--warn-bg, #FBF3CC); }
.em8-g.g-poor { color: var(--bad); background: var(--bad-bg); }
.em8-g.sm { padding: 1px 8px 1px 5px; font-weight: 600; }
.em8-cell { display: inline-grid; justify-items: end; gap: 2px; padding: 4px 8px; border-radius: 6px; font-variant-numeric: tabular-nums; }
.em8-cell small { font-size: var(--t1); font-weight: 600; }
.em8-cell.g-fair { background: var(--warn-bg, #FBF3CC); }
.em8-cell.g-fair small { color: var(--warn, #7A5A00); }
.em8-cell.g-poor { background: var(--bad-bg); }
.em8-cell.g-poor small { color: var(--bad); }
.em8-cell.g-good small, .em8-cell.g-excellent small { color: var(--muted); font-weight: 400; }
.em8-worst { display: inline-grid; justify-items: end; gap: 4px; }
.l7-tbl tbody td .em8-worst .em8-cell { text-align: right; }
.em8-score { display: grid; grid-template-columns: minmax(200px, 30%) minmax(0, 1fr); gap: 24px 32px; align-items: start; }
.em8-big { display: grid; gap: 8px; align-content: start; }
.em8-big > .em8-g { justify-self: start; }
.em8-big b { font-family: var(--display); font-size: 64px; line-height: 1; font-weight: 750; letter-spacing: -.02em; color: var(--ink); font-variant-numeric: tabular-nums; }
.em8-big b small { font-size: 20px; font-weight: 600; color: var(--muted); letter-spacing: 0; margin-left: 4px; }
.em8-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.em8-row { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 4px 16px; padding: 10px 8px; border-radius: 10px; border-bottom: 1px solid var(--line); }
.em8-row:last-child { border-bottom: 0; }
.em8-row-l { font-weight: 600; color: var(--ink); }
.em8-row-v { font-family: var(--display); font-size: 20px; font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; text-align: right; }
.em8-row-t { grid-column: 1 / -1; margin: 0; font-size: var(--t1); color: var(--muted); line-height: 1.4; }
.em8-row .cx-vs { grid-column: 1 / -1; margin-top: 0; }
.em8-subj { display: grid; gap: 2px; min-width: 0; white-space: normal; }
.l7-tbl tbody th span.em8-subj { display: grid; white-space: normal; }
.em8-subj b { font-weight: 600; color: var(--ink); overflow-wrap: break-word; }
.em8-subj small { font-size: var(--t1); color: var(--muted); font-weight: 400; overflow-wrap: break-word; }
.l7-tbl tbody th span.em8-subj b, .l7-tbl tbody th span.em8-subj small { display: block; white-space: normal; }
.em8-tags { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 4px; }
.l7-tbl tbody th span.em8-tags { display: flex; }
.em8-tag { display: inline-flex; align-items: center; padding: 1px 8px; border-radius: var(--pill, 999px); font-size: 12px; font-weight: 500; color: var(--ink-2); background: color-mix(in oklab, var(--ink) 6%, transparent); border: 1px solid transparent; white-space: nowrap; }
.l7-tbl tbody th span.em8-tag { display: inline-flex; }
.em8 .l7-tbl tbody th, .em8 .l7-tbl tbody th > span { white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: break-word; }
.em8-ml { display: grid; gap: 10px; min-width: 0; }
.em8-ml-key { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: var(--t1); color: var(--ink-2); }
.em8-ml-key li { display: inline-flex; align-items: center; gap: 8px; }
.em8-ml-key i { display: inline-block; width: 22px; height: 0; border-top: 2.5px solid; }
.em8-ml-key i.l0 { border-color: var(--ember); }
.em8-ml-key i.l1 { border-color: color-mix(in oklab, var(--ink) 72%, var(--surface)); border-top-style: dashed; }
.em8-ml-key i.l2 { border-color: color-mix(in oklab, var(--ink) 52%, var(--surface)); border-top-style: dotted; }
.em8-ml-key i.l3 { border-color: color-mix(in oklab, var(--ink) 38%, var(--surface)); border-top-style: dashed; }
.em8-ml-box { position: relative; height: 240px; margin-left: 44px; outline: none; touch-action: pan-y; }
.em8-ml-box:focus-visible { box-shadow: 0 0 0 2px var(--ember); border-radius: 6px; }
.em8-ml-box svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.em8-ml-p { fill: none; stroke-width: 2.25; vector-effect: non-scaling-stroke; stroke-linejoin: round; stroke-linecap: round; }
.em8-ml-p.l0 { stroke: var(--ember); stroke-width: 2.75; }
.em8-ml-p.l1 { stroke: color-mix(in oklab, var(--ink) 72%, var(--surface)); }
.em8-ml-p.l2 { stroke: color-mix(in oklab, var(--ink) 52%, var(--surface)); }
.em8-ml-p.l3 { stroke: color-mix(in oklab, var(--ink) 38%, var(--surface)); }
.em8-ml-grid i { position: absolute; left: 0; right: 0; height: 0; border-top: 1px solid color-mix(in oklab, var(--ink) 8%, transparent); }
.em8-ml-grid i.base { border-top-color: color-mix(in oklab, var(--ink) 18%, transparent); }
.em8-ml-grid span { position: absolute; right: calc(100% + 8px); transform: translateY(-50%); font-size: 12px; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.em8-ml-dots i, .em8-ml-marks i { position: absolute; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--surface); border: 2px solid color-mix(in oklab, var(--ink) 60%, var(--surface)); }
.em8-ml-dots i.l0, .em8-ml-marks i.l0 { border-color: var(--ember); }
.em8-ml-x { position: absolute; top: 0; bottom: 0; left: 0; width: 0; border-left: 1px solid color-mix(in oklab, var(--ink) 30%, transparent); opacity: 0; pointer-events: none; }
.em8-ml-box.on .em8-ml-x { opacity: 1; }
.em8-ml-marks { position: absolute; inset: 0; pointer-events: none; }
.em8-ml-xl { position: relative; height: 18px; margin-left: 44px; font-size: 12px; color: var(--muted); }
.em8-ml-xl span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
.em8-ml-xl span:first-child { transform: none; }
.em8-ml-xl span:last-child { transform: translateX(-100%); }
.em8-call { display: inline-flex; align-items: center; gap: 6px; font-size: var(--t1); font-weight: 600; color: var(--ink); }
.em8-call svg { width: 15px; height: 15px; }
.em8-call.early { color: var(--muted); font-weight: 500; }
.em8-test { display: grid; gap: 10px; padding-top: 4px; }
.em8-test + .em8-test { border-top: 1px solid var(--line); padding-top: 16px; }
.em8-test-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; padding: 0 12px; }
.em8-test-h h3 { margin: 0; font-size: var(--t3, 16px); font-weight: 650; color: var(--ink); }
.em8-test-h span { font-size: var(--t1); color: var(--muted); }
.em8-test-w { margin: 0; padding: 0 12px; font-size: var(--t2); color: var(--ink-2); }
.em8-win { display: inline-flex; align-items: center; gap: 4px; margin-top: 2px; font-size: var(--t1); font-weight: 650; color: var(--ink); }
.l7-tbl tbody th span.em8-win { display: inline-flex; }
.em8-win svg { width: 14px; height: 14px; }
@media (max-width: 900px) {
  .em8-pair, .em8-score { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 767px) {
  .em8-big b { font-size: 52px; }
  .em8-ml-box { height: 200px; }
}
`;
export const emStyles = () => addStyles('em8-css', CSS);
export { note };
