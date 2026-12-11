/* Customers > Product paths (the new look; game plan step 5, 2026-12-10).
   Its question: what do customers buy first, second and third?
   Its job: find the next product worth offering after each first product (a bundle, a cross-sell, an email after the
   first order).
     0. The flow chart (Dec 11 2026, kit/sankey.js): the 5 most bought first products on the left, what the people who
        came back bought in their second order on the right, a band's thickness is people. Picking a first product
        lights its bands in ember and sets the columns below. Its Table view is the path table (1st to 2nd, 2nd to 3rd).
     1. Stepped columns: First order, then Second order, then Third order. Pick a first product: the second column is
        what the ones who came back bought next (share of who started there); pick one of those: the third column is
        what was new in their third order. Picks live in the address (?first=, ?then=).
     2. (now the flow chart's Table view) The path table: started with, next bought, people, share of who started there, rank shaded; 1st to 2nd or
        2nd to 3rd (?step=).
     3. By category (when the brand's products have categories): what a first order's category led to next
        (value7.js categoryCard; it lived on Customers > Overview until the tab cuts, Dec 10 2026).
     4. How it's calculated.
   No change pill here: paths read the whole order history, so there is no honest period before to set beside them.
   Reads all order history: no date picker (the dates at the top would change nothing).
   Reads: /api/customers (journey.lifecycle.paths). Read only. */

import { h } from '../../kit/v7-dom.js';
import { card, rankBars, stateChip, table7, seg, startDock } from '../../kit/v7.js';
import { sankey } from '../../kit/sankey.js';
import { note, howFold, holdFocus, shade } from '../creative/all/view.js';
import { rankShade } from '../creative/all/model.js';
import { lifeFrame, lifeAsk, param, setParam, allHistoryLine } from './life/view.js';
import { categoryCard } from './value7.js';
import { pathColumns, pathSentence, pathRows, pathFlows, MIN_PATH, count, pct, spanText, histWinOf, howCommon, HOW_CARTS, HOW_EARLY } from './life/model.js';

let FRAME = null, RO = null;

export default {
  title: 'Product paths',
  /* no date picker: this page reads all order history, so the dates at the top would change nothing */
  controls: [],
  render(el, ctx) {
    if (FRAME) FRAME.stop();
    FRAME = lifeFrame(el, ctx, { words: 'Following what each customer bought next', failTitle: 'Product paths did not load', allHistory: true, draw: (life, d) => draw(ctx, life, d) });
  },
  cleanup() { if (FRAME) FRAME.stop(); FRAME = null; if (RO) RO.disconnect(); RO = null; },
};

function draw(ctx, { L, hist }, d) {
  const P = L.paths;
  const histWin = histWinOf(hist);
  const page = h('div', { class: 'l7 cx lc' }, lifeAsk('What do customers buy first, second and third?'));
  if (RO) { RO.disconnect(); RO = null; }
  if (!P.first_buyers) {
    page.append(allHistoryLine(card({ title: 'Product paths', win: histWin, sub: 'What people buy first, second and third.' })), note('No first order has products to follow yet. Products come from Triple Whale carts; once carts carry product ids for this brand, paths show here the next morning.'));
    page.append(howFold([...howCommon(L, hist), HOW_CARTS, HOW_EARLY]));
    return page;
  }

  /* 1. stepped columns */
  const st = { first: param('first'), then: param('then') };
  const c1 = allHistoryLine(card({ title: 'Follow one path: first, second and third orders', win: histWin, sub: 'Pick a first product to see what those people bought next, and after that.' }));
  const say = h('p', { class: 'lc-say lc-pad' }), cols = h('div', { class: 'lc-cols' });
  const facts = h('p', { class: 'cx-sub' }, count(P.first_buyers) + ' first-time buyers with products, ' + count(P.second_buyers) + ' came back for a second order (' + pct(P.second_buyers / P.first_buyers) + '), ' + count(P.third_buyers) + ' for a third.');
  const col = (title, sub, rows, pick, onPick, none) => h('section', { class: 'lc-col', 'aria-label': title },
    h('h3', null, title, sub ? h('small', null, sub) : null),
    rows.length ? markPick(rankBars({ label: title, best: false, onPick, rows: rows.map(r => ({ key: r.id, label: r.name, value: r.people, valueText: pct(r.share),
      sub: count(r.people) + (r.people === 1 ? ' person' : ' people'), chip: r.retired ? stateChip(null, 'Not sold now') : null,
      tip: { t: r.name, v: count(r.people) + ' people', s: pct(r.share) + ' of ' + sub } })) }), rows, pick, title) : h('p', null, none));
  let paintFlow = () => {};
  const paint = () => {
    const back = holdFocus(cols);
    const C = pathColumns(P, st.first, st.then);
    st.first = C.first.pick; st.then = C.second.pick;
    paintFlow();
    say.textContent = pathSentence(C);
    const a = C.first.rows.find(r => r.id === C.first.pick), b = C.second.rows.find(r => r.id === C.second.pick);
    cols.replaceChildren(
      col('First order', 'first-time buyers', C.first.rows, C.first.pick, r => pickFirst(r.key), ''),
      col('Second order', a ? count(C.second.starting) + ' ' + a.name + ' buyers who came back' : '', C.second.rows, C.second.pick, r => { st.then = r.key; setParam('then', r.key); paint(); },
        'No next product has ' + MIN_PATH + ' or more people yet.'),
      col('Third order', b && C.third.base ? count(C.third.base) + ' who then made a third order' : '', C.third.rows, null, null,
        !b ? 'Pick a second product.' : !C.third.known ? 'Not enough to show for this pair yet.' : C.third.base ? 'Nothing new in their third order stands out yet.' : 'None of them has made a third order yet.'));
    back();
  };
  const pickFirst = id => { st.first = id; st.then = null; setParam('first', id); setParam('then', null); paint(); };

  /* 0. the flow chart, with the path table as its Table view */
  const F = pathFlows(P);
  const c2 = allHistoryLine(card({ title: 'Where first-time buyers went next', win: histWin, sub: 'The product in their first order, then what they bought in their second order. Pick a first product to follow it.' }));
  const tools = h('div', { class: 'lc-tools' }), holder = h('div'), stepBox = h('span');
  const flowBox = h('div', { class: 'lc-flow' });
  const hasFlow = F.links.length >= 2;
  const vw = { view: hasFlow && param('view') !== 'table' ? 'chart' : 'table' };
  let narrow = null, painted = false;
  paintFlow = () => {
    if (vw.view !== 'chart' || !hasFlow) return;
    const w = flowBox.clientWidth || Math.min(innerWidth - 64, 800);
    narrow = w < 560;
    const back = holdFocus(flowBox);
    const firstOf = id => F.left.find(n => n.id === id);
    flowBox.replaceChildren(sankey({ ...F, pick: st.first, then: st.then, narrow, height: narrow ? 260 : 340, label: 'First order products and what those buyers bought next',
      onPick: n => pickFirst(n.id),
      onPickRight: n => { st.then = n.id; setParam('then', n.id); paint(); },
      tip: l => { const a = firstOf(l.from), b = F.right.find(n => n.id === l.to); return { t: a.label + ', then ' + b.label, v: count(l.value) + (l.value === 1 ? ' person' : ' people'), s: l.to === '__other' ? 'Several products under ' + MIN_PATH + ' people each, added up' : pct(a.value ? l.value / a.value : null) + ' of the ' + count(a.value) + ' ' + a.label + ' buyers who came back' }; },
      nodeTip: (n, side) => side === 'l' ? { t: n.label + ' in a first order', v: count(n.first) + ' people', s: count(n.value) + ' came back for a second order (' + pct(n.first ? n.value / n.first : null) + ')' } : { t: n.label + ' in a second order', v: n.sub, s: 'Added up across the first products on the left; one person can count in two bands' } }));
    back();
  };
  if (RO) RO.disconnect();
  RO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { const w = flowBox.clientWidth; if (w && (w < 560) !== narrow) paintFlow(); }) : null;
  if (RO) RO.observe(flowBox);
  const sk = { step: param('step') === '2' ? 2 : 1 };
  const drawTable = () => {
    const rows = pathRows(P, sk.step);
    if (!rows.length) { holder.replaceChildren(note(sk.step === 1 ? 'No path has ' + MIN_PATH + ' or more people yet.' : 'Too few third orders to show a path from the second to the third yet.')); return; }
    const sh = { people: rankShade(rows, 'people'), share: rankShade(rows, 'share') };
    holder.replaceChildren(h('div', { class: 'cx-key', 'aria-hidden': 'true' }, 'Shade:', h('i', { class: 's1' }), 'fewer', h('i', { class: 's4' }), 'more'),
      table7({ caption: sk.step === 1 ? 'From the first order to the second' : 'From the second order to the third', sortKey: 'people', rows, cols: [
        { key: 'from', label: sk.step === 1 ? 'Started with' : 'Second order had', fmt: (v, r) => named(v, r.fromRetired) },
        { key: 'to', label: 'Next bought', keep: true, fmt: (v, r) => named(v, r.toRetired) },
        { key: 'people', label: 'People', num: true, keep: true, fmt: (v, r) => shade(count(v), sh.people.get(r.key)) },
        { key: 'share', label: 'Share of who started there', num: true, fmt: (v, r) => shade(pct(v), sh.share.get(r.key)) },
        { key: 'starting', label: 'Came back', num: true, drop: true, fmt: count }] }));
  };
  stepBox.append(seg({ items: [{ id: '1', label: '1st to 2nd' }, { id: '2', label: '2nd to 3rd' }], value: String(sk.step), label: 'Step', onChange: v => { sk.step = +v; setParam('step', v === '2' ? '2' : null); drawTable(); } }));
  const showView = () => {
    stepBox.hidden = vw.view === 'chart';
    if (vw.view === 'chart') { holder.replaceChildren(flowBox); if (painted) paintFlow(); } else drawTable();
  };
  /* the Chart / Table switch docks into the card head like every withTable chart (kit/v7.js dockPass); withTable itself
     cannot carry the step switch, ?view= or the empty note, so the shape is built here */
  tools.append(stepBox);
  if (hasFlow) {
    startDock();
    c2.append(h('div', { class: 'l7-withtbl' }, h('div', { class: 'l7-view-sw' }, seg({ items: [{ id: 'chart', label: 'Chart' }, { id: 'table', label: 'Table' }], value: vw.view, label: 'Show as', onChange: v => { vw.view = v; setParam('view', v === 'table' ? 'table' : null); showView(); } })), tools, holder));
  } else c2.append(tools, holder);
  page.append(c2);
  showView();
  painted = true;
  paint();
  c1.append(say, h('div', { class: 'lc-body' }, cols, facts));
  page.append(c1);

  /* 3. by category */
  const byCat = d && d.answer ? categoryCard(ctx, d.answer, histWin) : null;
  if (byCat) page.append(allHistoryLine(byCat));

  page.append(howFold([
    ...howCommon(L, hist),
    HOW_CARTS,
    'Share of who started there: of the people whose order had that product and who made another order, how many bought the next product. One order can hold more than one product, so shares can add past 100%.',
    'A path needs ' + MIN_PATH + ' or more people to show, so one person never reads as a pattern.',
    'Products the store no longer sells are marked Not sold now, on the product it belongs to.',
    'The columns, the table and the chains use one cut: the 8 most bought first products, each with its 6 most bought next products. The flow chart shows the 5 most bought first products and the 6 biggest next products by name; the rest are Other products.',
    'In the flow chart a band is people. A next product adds its bands up, so a person who started with two products counts in both: it says next buys, not people.',
    HOW_EARLY,
  ]));
  return page;
}

/* a product name that wraps on a phone, with Not sold now beside the product it belongs to */
const named = (v, retired) => h('span', { class: 'lc-name' }, v, retired ? stateChip(null, 'Not sold now') : null);

/* the picked row in a column carries an ember ring and aria-pressed, and keeps its data-fk so focus comes back to it */
function markPick(list, rows, pick, title) {
  [...list.querySelectorAll('.l7-rank-r')].forEach((el, i) => {
    const r = rows[i]; if (!r) return;
    el.dataset.fk = title + ':' + r.id;
    if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(r.id === pick));
    if (r.id === pick) el.classList.add('on');
  });
  return list;
}
