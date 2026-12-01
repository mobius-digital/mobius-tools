/* Email and SMS > Overview. "What are email and texts bringing in?"
   Four tiles (Email and SMS sales with the two-count line, Share of store sales, Flows against campaigns, List
   size), the two counts side by side with their gap, Sales by day (campaigns and flows stacked, the compare period as
   a dashed mark), Email against SMS, and List growth (joined above the line, left below).
   Reads (pages/email/reads.js): Triple Whale GET /api/hub/email for the window (and the compare window), Klaviyo
   what=daily and what=overview. Each source keeps its own state: Klaviyo not connected or failing never hides the
   Triple Whale blocks. Read only. No load(): the page reads inside render with a ticket, so a redraw never lands an
   old answer. */

import { h, swap, addStyles, skeleton, errorState, staleStamp, block, dataTable, deltaChip, barSwatch } from '../../kit.js';
import { compareWindow } from '../../window.js';
import { num, pct } from '../../fmt.js';
import { hubFor, klaviyoFor, orError, oldest } from './reads.js';
import { overviewModel, ok } from './model.js';
import { tile, footLine, klaviyoState, dayColumns, mirrorColumns, splitBar, usd, windowWords } from './sheet.js';
import { CSS } from './styles.js';

let TICKET = 0, ALIVE = false;

export async function readOverview(ctx, { fresh = false } = {}) {
  const b = ctx.brand, win = ctx.win, cw = compareWindow(win, ctx.compare);
  const [hub, cmp, daily, ov] = await Promise.all([
    hubFor(b, win, { fresh }),
    cw ? hubFor(b, cw, { fresh }) : Promise.resolve(null),
    klaviyoFor(b, 'daily', { fresh }),
    klaviyoFor(b, 'overview', { fresh }),
  ]);
  return { cw, asOf: oldest([hub, cmp, daily, ov]),
    model: overviewModel({ hub: orError(hub), cmp: cmp ? orError(cmp) : null, daily: orError(daily), ov: orError(ov), win }) };
}

export default {
  title: 'Email and SMS',
  controls: ['range', 'compare'],
  render(el, ctx) {
    addStyles('em-css', CSS);
    ctx.setHead({ ownModel: true });
    const my = ++TICKET; ALIVE = true;
    const root = h('div', { class: 'em' }, skeleton('tile', 4), skeleton('chart'), skeleton('row', 3));
    swap(el, root);
    if (!ctx.brand) { swap(root, errorState({ title: 'Pick a brand', text: 'Email and SMS shows one brand. Pick a brand at the top.' })); return; }
    const run = fresh => readOverview(ctx, { fresh }).then(d => { if (my === TICKET && ALIVE) draw(root, ctx, d, () => run(true)); })
      .catch(e => { if (my === TICKET && ALIVE) swap(root, errorState({ title: 'Could not load Email and SMS', text: (e && e.message) || 'Try again.', onRetry: () => run(true) })); });
    run(false);
  },
  cleanup() { ALIVE = false; TICKET++; },
};

function draw(root, ctx, d, refresh) {
  const m = d.model, b = ctx.brand, win = ctx.win, W = windowWords(win);
  const cmpWord = d.cw ? d.cw.label || 'Compare' : null;
  const top = h('div', { class: 'em-top' }, h('span', null, W), h('span', { class: 'sp' }), staleStamp({ asOf: d.asOf, onRefresh: refresh }));
  swap(root, top, tiles(m, b, cmpWord), twoCounts(m), byDay(m, W, cmpWord), h('div', { class: 'em-grid2' }, channels(m, b, W), growth(m, b, W)), footLine());
}

function tiles(m, b, cmpWord) {
  const s = m.sales, kl = m.klaviyo;
  const twBad = m.tw.error;
  const t1 = tile({ label: 'Email and SMS sales', source: 'triple_whale', state: ok(s.lead) ? null : 'none',
    value: twBad ? 'Could not read' : ok(s.lead) ? usd(s.lead) : 'No data',
    under: [ok(s.lead) && ok(s.prev) ? deltaChip({ value: s.lead, prev: s.prev, good: true, label: cmpWord ? 'vs ' + cmpWord : null }) : null,
      h('span', null, ok(s.second) ? ['Klaviyo counts ', h('b', null, usd(s.second))] : kl.noKey ? 'Klaviyo is not connected' : kl.error ? 'Klaviyo not read' : 'Klaviyo counts no sales')],
    foot: twBad ? 'Triple Whale: ' + twBad : "Klaviyo's credit, as Triple Whale carries it" });
  const sh = m.share;
  const pts = ok(sh.value) && ok(sh.prev) ? Math.round((sh.value - sh.prev) * 1000) / 10 : null;
  const t2 = tile({ label: 'Share of store sales', source: 'triple_whale', state: ok(sh.value) ? null : 'none',
    value: ok(sh.value) ? pct(sh.value, { digits: 1 }) : 'No data',
    under: ok(sh.value) ? [h('span', null, 'of ', h('b', null, usd(sh.revenue)), ' store sales'), ok(pts) ? h('span', { class: pts >= 0 ? 'em-up-t' : 'em-dn-t' }, (pts >= 0 ? '+' : '') + pts + ' pts') : null]
      : h('span', null, ok(sh.revenue) ? 'No email sales read' : 'No store sales read'),
    foot: 'Email and SMS sales over store sales' });
  const sp = m.split;
  const t3 = tile({ label: 'Flows vs campaigns', source: sp && sp.by === 'klaviyo' ? 'klaviyo' : 'triple_whale', state: sp ? null : 'none',
    value: sp ? 'Flows ' + pct(sp.flows / (sp.flows + sp.campaigns)) : 'No data',
    part: sp ? splitBar(sp) : null,
    foot: sp ? sp.note : 'Neither Triple Whale nor Klaviyo split these dates' });
  const L = m.list;
  const t4 = kl.ok || ok(L.size)
    ? tile({ label: 'List size' + (L.name ? ', ' + L.name : ''), source: 'klaviyo', state: ok(L.size) ? null : 'none', value: ok(L.size) ? num(L.size) : 'No data',
      under: ok(L.net) ? h('span', { class: L.net >= 0 ? 'em-up-t' : 'em-dn-t' }, (L.net >= 0 ? '+' : '') + num(L.net) + ' in these dates') : null,
      foot: ok(L.joined) ? num(L.joined) + ' joined, ' + num(L.left || 0) + ' left' : "Klaviyo's count today" })
    : tile({ label: 'List size', source: 'klaviyo', state: 'none', value: kl.noKey ? 'Not connected' : 'Not read', foot: kl.noKey ? 'Add the Klaviyo key in Brand settings' : String(kl.error || '') });
  return h('div', { class: 'em-tiles' }, t1, t2, t3, t4);
}

function twoCounts(m) {
  const s = m.sales;
  const gapText = ok(s.gap) ? (s.gap >= 0 ? '+' : '-') + usd(Math.abs(s.gap)) + (ok(s.gapShare) ? ' (' + pct(Math.abs(s.gapShare)) + ')' : '') : 'No data';
  return block({ title: 'Two counts, never added', range: 'Email and SMS sales for these dates', source: 'Triple Whale · Klaviyo', share: false },
    h('div', { class: 'em-two' },
      h('div', null, h('small', null, 'Triple Whale carries'), h('b', { class: 'num' }, usd(s.lead)), h('p', null, 'The lead number on every tab')),
      h('div', null, h('small', null, 'Klaviyo counts'), h('b', { class: 'num' }, usd(s.second)), h('p', null, m.klaviyo.noKey ? 'Klaviyo is not connected' : m.klaviyo.error ? 'Klaviyo not read' : 'Read straight from Klaviyo')),
      h('div', null, h('small', null, 'Gap'), h('b', { class: 'num' }, gapText), h('p', null, 'Triple Whale minus Klaviyo'))),
    h('p', { class: 'em-why' }, "Both are Klaviyo's placed order credit. Triple Whale carries a copy by order day; Klaviyo counts by the day the order happened in its own time zone, so the two drift apart at the edges of a date range. Never add them."));
}

function byDay(m, W, cmpWord) {
  const rows = m.days;
  const any = rows.some(r => (r.total || 0) > 0);
  const unsplit = rows.some(r => (r.total || 0) - (r.campaigns || 0) - (r.flows || 0) > 0.5);
  const body = m.tw.error ? errorState({ title: 'Triple Whale did not answer', text: m.tw.error })
    : !any ? h('p', { class: 'em-quiet' }, 'No email or SMS sales came through Triple Whale for these dates.')
      : [dayColumns(rows, { ghostLabel: cmpWord }),
        h('div', { class: 'em-key' }, h('span', null, barSwatch('data'), 'Campaigns'), h('span', null, barSwatch('part'), 'Flows'),
          unsplit ? h('span', null, barSwatch('wait'), 'Not split') : null,
          rows.some(r => ok(r.ghost)) ? h('span', null, h('i', { class: 'dash', 'aria-hidden': 'true' }), cmpWord) : null)];
  return block({ title: 'Sales by day', range: W + ' · campaigns and flows', source: 'Triple Whale', share: false }, ...[].concat(body));
}

function channels(m, b, W) {
  if (!m.klaviyo.ok) return block({ title: 'Email vs SMS', range: W, source: 'Klaviyo', share: false }, klaviyoState(b, m.klaviyo, 'Email and SMS numbers'));
  const t = dataTable({ label: 'Email vs SMS', chooser: false, views: false, rows: m.channels, columns: [
    { id: 'name', label: 'Channel', format: 'text' },
    { id: 'sales', label: 'Sales', format: 'money' },
    { id: 'orders', label: 'Orders', format: 'count' },
    { id: 'sent', label: 'Messages', format: 'count' },
    { id: 'clicked', label: 'Clicked', format: 'count' },
    { id: 'joined', label: 'Joined', format: 'count' },
    { id: 'left', label: 'Left', format: 'count' },
  ] });
  return block({ title: 'Email vs SMS', range: W + " · Klaviyo's count", source: 'Klaviyo', share: false }, t.el,
    h('p', { class: 'em-quiet' }, 'Attentive is not connected: texts sent through Attentive are not in these numbers.'));
}

function growth(m, b, W) {
  if (!m.klaviyo.ok) return block({ title: 'List growth', range: W, source: 'Klaviyo', share: false }, klaviyoState(b, m.klaviyo, 'List numbers'));
  const L = m.list;
  return block({ title: 'List growth', range: W + ' · email', source: 'Klaviyo', share: false },
    h('p', { class: 'em-sum' }, h('span', null, 'Joined ', h('b', null, num(L.joined || 0))), h('span', null, 'Left ', h('b', null, num(L.left || 0))),
      h('span', null, 'Net ', h('b', null, (L.net >= 0 ? '+' : '') + num(L.net || 0)))),
    m.growth.length ? mirrorColumns(m.growth) : h('p', { class: 'em-quiet' }, 'No days read for these dates.'),
    h('div', { class: 'em-key' }, h('span', null, barSwatch('data'), 'Joined, above the line'), h('span', null, barSwatch('part'), 'Left, below')));
}
