/* Store > Funnel (route #/brand/<brand>/store/funnel; the v7 look only, the old look keeps it inside Website).
   Cole 12-04: the funnel gets its own page. One question: where do visits drop before buying?
   One card: the kit funnel (each bar as wide as its share of sessions, each step's rate of the step before, the biggest
   drop named in words), its table view (with the period before when the compare is on), and the source line.
   Numbers: reads.js funnelRead -> metrics.websiteFunnelFrom (Google Analytics visits, else the Triple Whale pixel). */

import { h } from '../../kit/v7-dom.js';
import { card, funnel, withTable, stateBox, rise } from '../../kit/v7.js';
import { funnelRead } from './reads.js';
import { okN, count, pct, cmpWords } from './v7parts.js';
import { addStore7Css } from './style7.js';

/** The step with the biggest drop from the step before. -> { i, rate } | null */
export function biggestDrop(steps) {
  let at = null;
  steps.forEach((s, i) => {
    if (!i || !okN(s.value) || !okN(steps[i - 1].value) || +steps[i - 1].value <= 0) return;
    const r = +s.value / +steps[i - 1].value;
    if (!at || r < at.rate) at = { i, rate: r };
  });
  return at;
}

/** The answer line: the biggest drop in words, then how many visits end in an order. */
export function funnelSentence(steps) {
  const d = biggestDrop(steps);
  if (!d) return null;
  const from = steps[d.i - 1], to = steps[d.i], last = steps[steps.length - 1];
  const lost = Math.round((1 - d.rate) * 100);
  const end = okN(last.rate) && last !== steps[0] ? ' ' + pct(last.rate) + ' of sessions end in ' + (last.id === 'orders' ? 'an order' : last.label.toLowerCase()) + '.' : '';
  return `The biggest drop is ${from.label.toLowerCase()} to ${to.label.toLowerCase()}: ${lost}% go no further.` + end;
}

export function renderFunnel7(el, ctx, f) {
  addStore7Css();
  const page = h('div', { class: 'l7 st7' });
  if (f.state !== 'ok' || !f.steps.length) {
    page.append(stateBox(f.state === 'error' ? { kind: 'error', title: 'Visits did not load', text: f.stateNote } : { kind: 'empty', title: 'No visits read', text: f.stateNote || 'Google Analytics is not connected for this brand.' }));
    el.append(page); return;
  }
  const steps = f.steps.filter(s => okN(s.value));
  const cmp = ctx.compare && ctx.compare !== 'none' && f.hasPrev;
  const src = f.via === 'google_analytics' ? 'Google Analytics visits' : 'Triple Whale pixel';
  const c = card({ title: 'Where visits drop', win: ctx.win.dates + ' · ' + src, answer: funnelSentence(steps), cls: 'st7-main' });
  const rows = steps.map((s, i) => ({ label: s.label, value: s.value, rate: i ? s.rate : null, step: i && okN(steps[i - 1].value) && +steps[i - 1].value > 0 ? +s.value / +steps[i - 1].value : null,
    prev: s.prev, prevRate: i ? s.prevRate : null }));
  c.append(withTable(funnel({ steps: steps.map(s => ({ label: s.label, value: s.value })), fmt: count }), {
    cols: [{ key: 'label', label: 'Step', sort: false }, { key: 'value', label: 'Visits', num: true, fmt: count, keep: true },
      { key: 'rate', label: 'Of sessions', num: true, fmt: v => (okN(v) ? pct(v) : 'Start'), keep: true },
      { key: 'step', label: 'Of the step before', num: true, fmt: v => (okN(v) ? pct(v) : '') },
      cmp ? { key: 'prev', label: 'Visits, period before', num: true, fmt: v => (okN(v) ? count(v) : 'Not read') } : null,
      cmp ? { key: 'prevRate', label: 'Of sessions, period before', num: true, fmt: v => (okN(v) ? pct(v) : '') } : null].filter(Boolean), rows }));
  if (cmp) {
    const o = steps.find(s => s.id === 'orders');
    if (o && okN(o.rate) && okN(o.prevRate)) c.append(h('p', { class: 'st7-note' }, 'Conversion ' + pct(o.rate) + ', against ' + pct(o.prevRate) + ' ' + cmpWords(ctx.compare).replace(/^vs /, '') + '.'));
  }
  if (f.via === 'pixel') c.append(h('p', { class: 'st7-note' }, (f.source && f.source.note ? f.source.note : 'Google Analytics is not connected, so visits come from the Triple Whale pixel') + '.'));
  else c.append(h('p', { class: 'st7-note' }, 'Each step counts sessions that reached it, so every bar is a share of the first.'));
  page.append(rise(c, 0));
  el.append(page);
}

export default {
  title: 'Funnel',
  controls: ['range', 'compare'],
  async load(ctx) {
    if (!ctx.brand) return { agency: true };
    return funnelRead(ctx.brand, ctx.win);
  },
  render(el, ctx, d) {
    const f = d.funnel;
    ctx.setHead({ title: 'Funnel', asOf: f ? f.asOf : null, sources: f && f.source ? [{ id: f.source.id, name: f.source.name, asOf: f.asOf ? Date.parse(f.asOf) : null, state: f.state === 'ok' ? 'ok' : 'error' }] : [] });
    if (d.agency) { addStore7Css(); el.append(h('div', { class: 'l7 st7' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Store pages read one brand at a time. Pick one at the top.' }))); return; }
    renderFunnel7(el, ctx, f);
  },
};
