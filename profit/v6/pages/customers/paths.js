/* Customers > Product paths (the new look; game plan step 5, 2026-12-10).
   Its question: what do customers buy first, second and third?
   Its job: find the next product worth offering after each first product (a bundle, a cross-sell, an email after the
   first order).
     0. The flow chart (Dec 11 2026, kit/sankey.js, rebuilt the same day): three columns across the card's full width,
        first order, second order, third order, a band's thickness is people and its color the first product it started
        from. Picking a first product fades the other colors and sets the columns below; press it again to see all.
        A phone gets a list instead (pick a first product, what they bought next). Table view = the path table.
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
import { pathColumns, pathSentence, pathRows, pathFlows, OTHER_NEXT, MIN_PATH, count, pct, spanText, histWinOf, howCommon, HOW_CARTS, HOW_EARLY } from './life/model.js';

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
  const c2 = allHistoryLine(card({ title: 'Where first-time buyers went next', win: histWin, sub: 'The product in their first order, then their second and third orders. Each first product keeps its color across. Pick one to follow it.' }));
  const tools = h('div', { class: 'lc-tools' }), holder = h('div'), stepBox = h('span');
  const flowBox = h('div', { class: 'lc-flow' });
  const hasFlow = F.links.length >= 2;
  const vw = { view: hasFlow && param('view') !== 'table' ? 'chart' : 'table' };
  let narrow = null, painted = false;
  /* one color per first product, kept across every band it starts (Hiro's Product Paths). Ember leads; the rest are the
     kit's other data hues, which on this card mean only "which first product" (the dot beside each name says so) */
  const HUES = ['var(--data)', 'var(--src-meta)', 'var(--src-google)', 'var(--src-email)', 'var(--src-amazon)'];
  const hue = key => HUES[Math.max(0, F.keys.indexOf(key)) % HUES.length];
  const pickedKey = () => (param('first') && F.keys.includes(st.first) ? st.first : null);
  const firstNode = key => F.cols[0].find(n => n.key === key);
  const people = v => count(v) + (v === 1 ? ' person' : ' people');
  paintFlow = () => {
    if (vw.view !== 'chart' || !hasFlow) return;
    const w = flowBox.clientWidth || Math.min(innerWidth - 64, 1100);
    narrow = w < 640;
    const back = holdFocus(flowBox);
    if (narrow) { flowBox.replaceChildren(phoneFlow()); back(); return; }
    const key = pickedKey();
    flowBox.replaceChildren(sankey({ ...F, color: hue, pick: key, then: key && param('then') && st.then ? '2:' + st.then : null, width: w, height: 380,
      titles: ['First order', 'Second order', 'Third order'], label: 'First order products, what those buyers bought next, and after that',
      onPick: (n, ci) => { if (ci === 0) { if (key === n.key) clearFirst(); else pickFirst(n.key); return; }
        /* a second order product: keep the picked first product when it leads there, else focus the one that sends it the most */
        const via = key && F.links.some(l => l.key === key && l.to === n.id) ? key : firstVia(n.pid);
        if (via !== key) { st.first = via; setParam('first', via); }
        st.then = n.pid; setParam('then', n.pid); paint(); },
      tip: l => { const a = firstNode(l.key); const from = l.from.startsWith('1:') ? a.label : nodeOf(l.from).label; const to = nodeOf(l.to).label;
        return { t: l.from.startsWith('1:') ? a.label + ', then ' + to : 'Started with ' + a.label + ': ' + from + ', then ' + to, v: people(l.value),
          s: l.to.endsWith(OTHER_NEXT) ? 'Several products, each too small to name, added up' : l.from.startsWith('1:') ? pct(a.value ? l.value / a.value : null) + ' of the ' + count(a.value) + ' ' + a.label + ' buyers who came back' : 'New in their third order' }; },
      nodeTip: (n, ci) => ci === 0 ? { t: n.label + ' in a first order', v: count(n.first) + ' people', s: count(n.value) + ' came back for a second order (' + pct(n.first ? n.value / n.first : null) + ')' }
        : { t: n.label + (ci === 1 ? ' in a second order' : ' new in a third order'), v: n.sub, s: 'Added up across the bands into it; one person can count in two bands' } }));
    back();
  };
  const nodeOf = id => F.cols.flat().find(n => n.id === id);
  /* a second order product pressed with no first product in focus: focus the first product that sends it the most */
  const firstVia = pid => { const ls = F.links.filter(l => l.to === '2:' + pid).sort((a, b) => b.value - a.value); return ls.length ? ls[0].key : F.keys[0]; };
  const clearFirst = () => { setParam('first', null); setParam('then', null); st.first = null; st.then = null; paint(); };
  /* the phone: no flow chart. Pick a first product, then what those people bought next, biggest first */
  const phoneFlow = () => {
    const key = pickedKey() || (F.keys.includes(st.first) ? st.first : F.keys[0]);
    const chips = h('div', { class: 'lc-chips', role: 'group', 'aria-label': 'First order product' }, ...F.cols[0].map(n => h('button', { type: 'button', class: 'lc-chip' + (n.key === key ? ' on' : ''), 'aria-pressed': String(n.key === key), 'data-fk': 'chip:' + n.key, onclick: () => pickFirst(n.key) },
      h('i', { class: 'l7-sk-dot', style: 'background:' + hue(n.key) }), n.label)));
    const a = firstNode(key);
    const rows = F.links.filter(l => l.key === key && l.from === '1:' + key).map(l => ({ l, n: nodeOf(l.to) })).sort((x, y) => (x.n.quiet ? 1 : 0) - (y.n.quiet ? 1 : 0) || y.l.value - x.l.value);
    return h('div', { class: 'lc-phone', style: '--lc-hue:' + hue(key) }, chips,
      h('p', { class: 'cx-sub' }, a ? count(a.value) + ' of the ' + count(a.first) + ' ' + a.label + ' buyers came back. What they bought next:' : ''),
      rankBars({ label: 'What they bought next', best: false, rows: rows.map(({ l, n }) => ({ key: n.id, label: n.label, value: l.value, valueText: pct(a && a.value ? l.value / a.value : null), sub: people(l.value), chip: n.retired ? stateChip(null, 'Not sold now') : null })) }));
  };
  if (RO) RO.disconnect();
  let lastW = 0, raf = 0;
  /* repaint when the width moves (the chart is drawn at real pixels) or crosses the phone line */
  RO = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const w = flowBox.clientWidth; if (w && (Math.abs(w - lastW) > 2 || (w < 640) !== narrow)) { lastW = w; paintFlow(); } }); }) : null;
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
    'The columns, the table and the chains use one cut: the 8 most bought first products, each with its 6 most bought next products. The flow chart shows the 5 most bought first products, the 7 biggest second order products and the 6 biggest third order products by name; the rest are Other products.',
    'In the flow chart a band is people and keeps the color of the first product it started from. A band from the second to the third order needs 2 or more people (third orders are rarer). A product adds its bands up, so a person who started with two products counts in both: it says next buys, not people.',
    'On a phone the flow chart is a list: pick a first product to see what those people bought next.',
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
