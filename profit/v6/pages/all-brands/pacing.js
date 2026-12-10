/* Agency > All brands > Pacing (DESIGN.md 5i). One question: is each brand ahead of last year (or last month) this
   month? One job: spot the brand that is falling behind and open its Plan > Pace. The team and the owner only.

   Top to bottom:
     the question
     one card   head: "December pacing, day 9 of 31" + vs last year | vs last month
                the answer line (how many are ahead, who is furthest behind)
                the status chips with counts (Behind more than 10%, Within 10%, Ahead, No benchmark); a chip filters
                one row per brand, most behind first: the % pill, the name, a plain sentence with the real numbers and
                the bullet bar (solid = so far, hatched = the gap to the same day, tick = the same day of the benchmark,
                light = the benchmark's whole month); a row opens the brand's Plan > Pace
                the legend and the source line
   Numbers: metrics.js pacingFrom over Store sales (pacing-reads.js). Words: pacing-model.js. No writes.
   ?vs=month compares with last month; ?st=<status> keeps a chip on. */

import { h, ic } from '../../kit/v7-dom.js';
import { card, chip, seg, stateChip, stateBox, pageAsk, rise, showTip, hideTip } from '../../kit/v7.js';
import { addStyles, empty, put, swap, errorState } from '../../kit.js';
import { isV7 } from '../../look.js';
import { refresh } from '../../router.js';
import { pacingRows } from '../../metrics.js';
import { canOpen } from '../approvals/model.js';
import { hashQuery, setParams } from '../plan/style.js';
import { loadPacing } from './pacing-reads.js';
import { STATUSES, statusLabel, vsFrom, stFrom, paceSentence, pctText, headLine, bulletScale, monthWord, dayWord, money } from './pacing-model.js';
import { addAgency7Css } from '../approvals/style7.js';

const TONE = { behind: 'bad', within: null, ahead: 'good', none: null };
const pctW = v => (v * 100).toFixed(2) + '%';

const CSS = `
.pc7 .pc7-head { display: flex; align-items: center; justify-content: space-between; gap: 12px 16px; flex-wrap: wrap; padding: 20px 20px 0; }
.pc7 .pc7-head h2 { margin: 0; font: 600 var(--t3)/1.2 var(--display); letter-spacing: -0.01em; color: var(--ink); text-wrap: balance; }
.pc7 .pc7-ans { margin: 8px 20px 0; color: var(--ink-2); font-size: var(--t2); line-height: 1.5; max-width: 72ch; }
.pc7 .pc7-chips { display: flex; flex-wrap: wrap; gap: 8px; padding: 16px 20px 4px; }
.pc7 .pc7-list { list-style: none; margin: 0; padding: 8px 8px 4px; }
.pc7 .pc7-row { display: grid; grid-template-columns: 112px minmax(0, 1fr) minmax(200px, 34%); align-items: center; gap: 8px 16px; padding: 14px 12px; border-radius: var(--r3); border: 1px solid transparent; color: inherit; text-decoration: none; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: background-color 180ms var(--ease-out, ease-out); }
.pc7 .pc7-list li + li { border-top: 1px solid var(--line); }
.pc7 .pc7-row:hover { background: var(--row-hover); }
.pc7 .pc7-row:active { transform: scale(.985); transition-duration: 100ms; }
.pc7 .pc7-row:focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; }
.pc7 .pc7-pill { justify-self: start; }
.pc7 .pc7-pill .l7-state { font-variant-numeric: tabular-nums; }
.pc7 .pc7-none { display: inline-flex; padding: 6px 10px; border-radius: var(--pill); font-size: var(--t1); font-weight: 600; white-space: nowrap; color: var(--muted); border: 1px dashed color-mix(in oklab, var(--ink) 28%, transparent); }
.pc7 .pc7-txt { min-width: 0; }
.pc7 .pc7-name { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.pc7 .pc7-name b { font-weight: 600; color: var(--ink); }
.pc7 .pc7-name span { font-size: var(--t1); color: var(--muted); }
.pc7 .pc7-say { margin: 4px 0 0; color: var(--ink-2); font-size: var(--t2); line-height: 1.45; font-variant-numeric: tabular-nums; }
.pc7 .pc7-note { margin: 4px 0 0; color: var(--muted); font-size: var(--t1); }
/* the bullet bar: a sunk track, the benchmark month light, so far solid ember, the gap hatched, the same day a tick */
.pc7 .pc7-bul { position: relative; height: 14px; border-radius: var(--pill); background: var(--sunk); box-shadow: var(--sh-sunk, none); }
.pc7 .pc7-bul > * { position: absolute; top: 0; bottom: 0; display: block; border-radius: var(--pill); }
.pc7 .pc7-bul .tot { left: 0; background: color-mix(in oklab, var(--ink) 17%, var(--sunk)); }
.pc7 .pc7-bul .so { left: 0; background: linear-gradient(90deg, var(--ember-hi), var(--ember-lo)); }
.pc7 .pc7-bul .gap { border-radius: 0; }
.pc7 .pc7-bul .gap.behind { background: repeating-linear-gradient(135deg, var(--bad) 0 2px, transparent 2px 6px), var(--bad-bg); }
.pc7 .pc7-bul .gap.ahead { background: repeating-linear-gradient(135deg, var(--good) 0 2px, transparent 2px 6px), var(--good-bg); }
.pc7 .pc7-bul .tick { top: -4px; bottom: -4px; width: 2px; margin-left: -1px; border-radius: 1px; background: var(--ink); box-shadow: 0 0 0 2px var(--surface); }
.pc7 .pc7-bul.nobench { background: transparent; box-shadow: inset 0 0 0 1px var(--line); }
.pc7 .pc7-leg { display: flex; flex-wrap: wrap; gap: 8px 18px; padding: 12px 20px 0; margin: 0; list-style: none; font-size: var(--t1); color: var(--muted); }
.pc7 .pc7-leg li { display: inline-flex; align-items: center; gap: 8px; }
.pc7 .pc7-leg i { display: inline-block; width: 16px; height: 10px; border-radius: 3px; }
.pc7 .pc7-leg .so { background: linear-gradient(90deg, var(--ember-hi), var(--ember-lo)); }
.pc7 .pc7-leg .behind { background: repeating-linear-gradient(135deg, var(--bad) 0 2px, transparent 2px 5px), var(--bad-bg); }
.pc7 .pc7-leg .ahead { background: repeating-linear-gradient(135deg, var(--good) 0 2px, transparent 2px 5px), var(--good-bg); }
.pc7 .pc7-leg .tick { width: 2px; height: 14px; border-radius: 1px; background: var(--ink); }
.pc7 .pc7-leg .tot { background: color-mix(in oklab, var(--ink) 17%, var(--sunk)); }
.pc7 .pc7-src { margin: 10px 20px 20px; color: var(--muted); font-size: var(--t1); line-height: 1.5; max-width: 90ch; }
.pc7 .pc7-empty { padding: 8px 12px 4px; }
@media (max-width: 760px) {
  /* phone: the pill and the name share the first line, the sentence and the bar take the whole width */
  .pc7 .pc7-row { grid-template-columns: auto minmax(0, 1fr); grid-template-areas: 'pill name' 'say say' 'note note' 'bar bar'; gap: 8px 12px; padding: 14px 8px; }
  .pc7 .pc7-txt { display: contents; }
  .pc7 .pc7-pill { grid-area: pill; } .pc7 .pc7-name { grid-area: name; } .pc7 .pc7-say { grid-area: say; margin: 0; } .pc7 .pc7-note { grid-area: note; margin: 0; }
  .pc7 .pc7-bul { grid-area: bar; margin-top: 4px; }
  .pc7 .pc7-head, .pc7 .pc7-chips { padding-left: 16px; padding-right: 16px; }
  .pc7 .pc7-ans, .pc7 .pc7-leg, .pc7 .pc7-src { margin-left: 16px; margin-right: 16px; padding-left: 0; padding-right: 0; }
  .pc7 .pc7-chips { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .pc7 .pc7-chips .l7-chip { flex: none; }
}
@media (prefers-reduced-motion: reduce) { .pc7 .pc7-row:active { transform: none; } }
`;

/** The bullet bar for one row (role img, with its numbers in words and on hover). */
function bullet(r) {
  const P = r.pace, S = bulletScale(P), bench = monthWord(P.benchMonth);
  if (!S || P.status === 'none') return h('span', { class: 'pc7-bul nobench', role: 'img', 'aria-label': P.soFar != null ? money(P.soFar) + ' so far, no benchmark' : 'Not read' },
    P.soFar != null && S ? h('i', { class: 'so', style: { width: pctW(S.soFar) } }) : null);
  const lo = Math.min(S.soFar, S.tick), hi = Math.max(S.soFar, S.tick);
  const ahead = P.gap >= 0;
  const label = money(P.soFar) + ' so far, ' + money(P.benchToDate) + ' by ' + dayWord(P.benchDay) + (P.benchTotal != null ? ', ' + money(P.benchTotal) + ' in all of ' + bench : '');
  const bar = h('span', { class: 'pc7-bul', role: 'img', 'aria-label': label },
    S.total != null ? h('b', { class: 'tot', style: { width: pctW(S.total) } }) : null,
    h('i', { class: 'so', style: { width: pctW(ahead ? S.tick : S.soFar) } }),
    hi - lo > 0.002 ? h('s', { class: 'gap ' + (ahead ? 'ahead' : 'behind'), style: { left: pctW(lo), width: pctW(hi - lo) } }) : null,
    h('u', { class: 'tick', style: { left: pctW(S.tick) } }));
  const tip = e => {
    const box = bar.getBoundingClientRect();
    showTip(e.clientX, box.top, { t: r.name, v: money(P.soFar) + ' so far (' + pctText(P) + ')',
      s: dayWord(P.benchDay) + ': ' + money(P.benchToDate) + (P.benchTotal != null ? '. All of ' + bench + ': ' + money(P.benchTotal) : '') + (P.projection != null ? '. On pace for ' + money(P.projection) : '') });
  };
  bar.addEventListener('pointermove', tip);
  bar.addEventListener('pointerleave', hideTip);
  return bar;
}

function row(r) {
  const P = r.pace, pt = pctText(P);
  const pill = P.status === 'none' ? h('span', { class: 'pc7-none' }, 'No benchmark') : stateChip(TONE[P.status], pt);
  const status = P.beat ? 'Already beat last ' + monthWord(P.benchMonth) : statusLabel(P.status);
  return h('li', null, h('a', { class: 'pc7-row', href: r.href, 'aria-label': r.name + ', ' + (pt ? pt + ', ' : '') + status + '. ' + paceSentence(P) + ' Opens Plan, Pace.' },
    h('span', { class: 'pc7-pill' }, pill),
    h('span', { class: 'pc7-txt' },
      h('span', { class: 'pc7-name' }, h('b', null, r.name), h('span', null, status)),
      h('p', { class: 'pc7-say' }, paceSentence(P)),
      P.scopeNote ? h('p', { class: 'pc7-note' }, P.scopeNote + '.') : null),
    bullet(r)));
}

function answer(list, counts, vs) {
  const bench = vs === 'month' ? 'last month' : 'last year';
  const read = list.length - counts.none;
  if (!read) return 'No brand has a ' + bench + ' to compare with yet.';
  const worst = list.find(r => r.pace.status === 'behind');
  const ahead = counts.ahead;
  return ahead + ' of ' + read + ' brands with a benchmark ' + (ahead === 1 ? 'is' : 'are') + ' ahead of ' + bench + '.' +
    (worst ? ' ' + worst.name + ' is furthest behind at ' + pctText(worst.pace) + '.' : counts.within ? ' None is more than 10% behind.' : '') +
    (counts.beat ? ' ' + counts.beat + (counts.beat === 1 ? ' has' : ' have') + ' already passed ' + bench + '’s whole month.' : '');
}

function renderV7(el, ctx, d) {
  addAgency7Css();
  addStyles('pacing-v7', CSS);
  ctx.setHead({ title: 'All brands' });
  const page = h('div', { class: 'l7 ag7 pc7' });
  if (!d || d.refused) { el.replaceChildren(h('div', { class: 'l7 ag7' }, stateBox({ kind: 'noaccess', title: 'The team\'s page', text: 'Pacing is for the team.' }))); return; }
  const vs = d.vs;
  const { rows, counts } = pacingRows(d.rows);
  page.append(pageAsk({ q: vs === 'month' ? 'Is each brand ahead of last month this month?' : 'Is each brand ahead of last year this month?' }));
  if (!rows.length) { page.append(stateBox({ kind: 'empty', title: 'No brands yet', text: 'Brands show here once they are connected.' })); el.replaceChildren(page); return; }
  const H = headLine(rows, vs);
  const toggle = seg({ label: 'Compare with', value: vs, items: [{ id: 'year', label: 'vs last year' }, { id: 'month', label: 'vs last month' }],
    onChange: id => { setParams({ vs: id === 'month' ? 'month' : null }); refresh(); } });
  const c = card({ cls: 'ag7-w12' });
  c.append(h('div', { class: 'pc7-head' }, h('h2', null, H.title), toggle), h('p', { class: 'pc7-ans' }, answer(rows, counts, vs)));
  let st = stFrom(hashQuery());
  const list = h('ul', { class: 'pc7-list', 'aria-label': 'Brands, most behind first' });
  const said = h('p', { class: 'l7-sr', role: 'status', style: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' } });
  const chips = STATUSES.map(s => chip(s.label, { count: counts[s.id] || 0, on: st === s.id, aria: s.label + ', ' + (counts[s.id] || 0) + (counts[s.id] === 1 ? ' brand' : ' brands') + (st === s.id ? ', showing only these' : ''),
    onClick: () => { st = st === s.id ? null : s.id; setParams({ st }); draw(); } }));
  chips.forEach((b, i) => { b.dataset.st = STATUSES[i].id; });
  const draw = () => {
    chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.st === st)));
    const shown = st ? rows.filter(r => r.pace.status === st) : rows;
    said.textContent = st ? shown.length + (shown.length === 1 ? ' brand' : ' brands') + ' ' + statusLabel(st).toLowerCase() : 'Every brand';
    list.replaceChildren(...(shown.length ? shown.map(row) : [h('li', { class: 'pc7-empty' }, stateBox({ kind: 'filtered', title: 'No brand is ' + statusLabel(st).toLowerCase(), text: 'Clear the filter to see every brand.', action: 'Show every brand', onAction: () => { st = null; setParams({ st: null }); draw(); } }))]));
  };
  draw();
  const bench = vs === 'month' ? 'last month' : 'last year';
  c.append(h('div', { class: 'pc7-chips', role: 'group', 'aria-label': 'Filter by status' }, chips), said, list,
    h('ul', { class: 'pc7-leg', 'aria-label': 'How to read the bars' },
      h('li', null, h('i', { class: 'so' }), 'So far'),
      h('li', null, h('i', { class: 'ahead' }), 'Ahead of ' + bench),
      h('li', null, h('i', { class: 'behind' }), 'Behind ' + bench),
      h('li', null, h('i', { class: 'tick' }), 'Same day ' + bench),
      h('li', null, h('i', { class: 'tot' }), (vs === 'month' ? 'Last month' : 'Last year’s month') + ', all of it')),
    h('p', { class: 'pc7-src' }, 'Online store sales from each brand’s store read (Shopify web orders, minus tax; Amazon and TikTok Shop not added), the same Store sales as Store MER. ' +
      'Month to date is the 1st through today so far in each brand’s own time zone, as Plan > Pace counts, against the same days ' + (vs === 'month' ? 'of last month' : 'a year back') + '. ' +
      'On pace for = the month so far plus the last 7 days’ daily rate for the days left. Each bar is on its own scale. ' +
      'No benchmark = that month is not synced for the brand, so there is nothing honest to compare with.'));
  page.append(rise(c, 0));
  el.replaceChildren(page);
}

export default {
  title: 'Pacing',
  controls: [],
  async load(ctx) {
    if (!canOpen(ctx.session)) return { refused: true };
    if (!isV7()) return { old: true };
    return loadPacing(ctx.session.brands, { vs: vsFrom(hashQuery()) });
  },
  render(el, ctx, d) {
    if (d && d.old) { ctx.setHead({ title: 'All brands' }); return put(el, empty({ title: 'Pacing is in the new look', text: 'Switch on the new look from the top bar to see every brand against last year.' })); }
    el.replaceChildren();
    try { renderV7(el, ctx, d); } catch (e) { console.error(e); swap(el, errorState({ title: 'Could not draw Pacing', text: (e && e.message) || '' })); }
  },
};
