/* Customers > Channel overlap (route #/brand/<brand>/customers/overlap). How many real orders the ad channels
   reached, how many more they claim together, and the paths orders took: the ribbon from first ad click to last ad
   click to the order's own source. One read: /api/hub/paths (reads.js pathsFor), Triple Whale linear (all) touches,
   so the attribution picker does not apply (ownModel). Paid ad clicks only: email and organic are the order's last
   click only. Over 92 days the range is cut to the last 92 and the page says so. */

import { h, swap, block, kpiTile, flowChart, dataTable, stackBar, hbar, barList, matrix, empty, errorState, gateChart, notConnected, numText, segmented, sheet, skeleton, svgNode } from '../../kit.js';
import { sourceLogo } from '../../icons.js';
import { APP_NAME } from '../../config.js';
import { queryNow } from '../../kit/query.js';
import * as M from '../../metrics.js';
import { session } from '../../session.js';
import { pathsFor, adThumbs } from './reads.js';
import { NEEDS_HISTORY, hasHistory, doubleSentence, rangeNote, phoneNow, chartWidth } from './model.js';
import { customersStyles } from './style.js';
import { isV7 } from '../../look.js';
import { renderOverlapV7, withStoreOrders } from './overlap7.js';

const isClient = () => { const s = session(); return s.role === 'client' || !!s.asClient; };
const PAID = ['meta', 'google', 'tiktok', 'pinterest'];
/* a channel marker only: the plain platform logo, no source tooltip (every number here is Triple Whale linear (all),
   never the platform's own count; the block's source chip says so) */
const chLogo = id => { const n = svgNode(sourceLogo(id, 14)); n.setAttribute('aria-hidden', 'true'); return n; };
const SAME_DAY = 'Clicks on the same day are in no set order: Triple Whale gives the click day, not the time.';
/* the Channels | Ads switch rides in the address as ?flow=ads (kept beside the kit's own keys) */
const flowNow = () => (new URLSearchParams(queryNow()).get('flow') === 'ads' ? 'ads' : 'channels');
function setFlow(v) {
  try {
    const [path, q] = String(location.hash || '#/').split('?');
    const p = new URLSearchParams(q || '');
    if (v === 'ads') p.set('flow', 'ads'); else p.delete('flow');
    const s = p.toString();
    history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : ''));
  } catch {}
}

function ordersSheet(row, ctx, paths) {
  const body = h('div', { class: 'cu' }, skeleton('line', 4));
  sheet({ title: row.channel + ': orders behind it', body });
  M.ordersBehind({ brandId: ctx.brand.id, from: paths.from, to: paths.to, model: 'linearAll', by: 'platform', id: row.pid }).then(o => {
    if (!o || o.state === 'error') { swap(body, errorState({ title: 'The orders did not answer', text: (o && o.note) || 'Try again in a minute.' })); return; }
    const t = dataTable({ id: 'customers.overlap.orders', label: 'Orders', currency: ctx.brand.currency, rows: o.orders.map(x => ({ ...x, id: x.id, adsText: x.ads.join(', ') })), columns: [
      { id: 'date', label: 'Date', format: 'text' }, { id: 'total', label: 'Order', format: 'money' },
      { id: 'isNew', label: 'Customer', format: 'text', value: r => (r.isNew ? 'New' : 'Returning') }, { id: 'adsText', label: 'Ads clicked', format: 'text' }] });
    swap(body, h('p', { class: 'cu-note' }, `${numText(o.orders.length, 'count')} orders${o.capped ? ', the newest 300 touches' : ''}. ${o.note || 'Triple Whale linear (all): every paid click on the journey.'}`), t.el);
  }).catch(() => swap(body, errorState({ title: 'The orders did not answer' })));
}

export default {
  title: 'Channel overlap',
  controls: ['range'],
  /* the v7 attribution line: one fixed model, every paid ad click before the order (the picker does not apply) */
  attrLine: { model: 'Triple Whale, linear (all clicks)', logo: 'triple_whale', window: 'Lifetime',
    windowTip: 'Every paid ad click Triple Whale saw before the order counts, with no cutoff. There is no window setting here.',
    source: { id: 'triple_whale', name: 'Triple Whale' } },
  async load(ctx) {
    if (!ctx.brand) return { agency: true };
    if (!hasHistory(ctx.brand)) return { noHistory: true };
    const p = await pathsFor(ctx.brand, ctx.win);
    /* the store order count from Store > Sales' read (2026-12-06 audit), when the range is not cut to 92 days */
    if (p.paths && !(p.range && p.range.cut)) p.storeOrders = await M.orders(ctx.brand, ctx.win, { compare: 'none', series: false, goal: false, breakdown: false }).catch(() => null);
    if (p.paths && flowNow() === 'ads') p.thumbs = await adThumbs((p.paths.ad_flow || []).flatMap(l => [l.from.id, l.to.id])).catch(() => ({}));
    return p;
  },
  render(el, ctx, d) {
    customersStyles();
    ctx.setHead({ title: 'Channel overlap', ownModel: true, asOf: d && d.asOf ? new Date(d.asOf).toISOString() : null,
      sources: d && d.paths ? [{ id: 'triple_whale', name: 'Triple Whale, linear (all)', asOf: d.asOf, state: 'ok' }] : [] });
    if (d.agency) { el.append(empty({ title: 'Pick a brand', text: 'Channel overlap is read one brand at a time.' })); return; }
    if (d.noHistory) { el.append(empty({ title: NEEDS_HISTORY.title, text: NEEDS_HISTORY.text, icon: 'clock' })); return; }
    if (d.state === 'error') { el.append(errorState({ title: 'Channel overlap did not answer', text: d.stateNote || 'Nothing was read. Try again in a minute.' })); return; }
    const mctx = { brand: ctx.brand, win: ctx.win, asOf: d.asOf };
    const P = d.paths, cur = ctx.brand.currency || 'USD';
    const ov = withStoreOrders(M.overlapFrom(P, mctx), d.storeOrders);
    if (ov.state !== 'ok' || !ov.real) { el.append(empty({ title: 'No ad clicks behind orders in this range', text: 'Pick a longer range at the top. Paths fill in overnight from Triple Whale.' })); return; }
    const when = rangeNote(d.range, ctx.win.dates);
    const missing = [];
    const page = h('div', { class: 'cu' });
    if (d.range && d.range.cut) page.append(h('p', { class: 'cu-note' }, when));
    /* over the row limit the newest orders are kept: say it at the top, and do not set a cut count against the store's full count */
    if (P.capped) page.append(h('p', { class: 'cu-note' }, 'This range has more ad clicks than one read holds: the newest orders are shown, the oldest are left out. Pick a shorter range for all of them.'));

    /* the new look: one sentence, the channel Venn, the most common paths (no heat grid, no order source column) */
    if (isV7()) { renderOverlapV7(page, ctx, P, ov, when); el.append(page); return; }

    /* 1. tiles */
    page.append(h('div', { class: 'cu-tiles' },
      kpiTile({ key: 'overlap_real', label: 'Orders with an ad click', logo: 'triple_whale', value: ov.real, format: 'count', cmp: 'Each order once', foot: when }),
      kpiTile({ key: 'overlap_claimed', label: 'Claimed by channels', logo: 'triple_whale', value: ov.claimed, format: 'count', cmp: 'Each channel counts every order it touched', foot: when }),
      kpiTile({ key: 'overlap_double', label: 'Double counted', logo: 'app', value: ov.doublePct, format: 'pct', cmp: '(claimed minus real) over real', foot: when }),
      kpiTile({ key: 'store_orders', label: 'Store orders in range', logo: 'triple_whale', value: ov.store, format: 'count', cmp: ov.store && !P.capped ? Math.round((ov.real / ov.store) * 100) + '% had a paid ad click' : P.capped ? 'Every order in the range, not cut' : '', foot: when })));

    /* 2. Double counted orders */
    const dbl = gateChart('customers-channel-overlap-double-counted-orders', () => {
      const max = Math.max(ov.claimed, ov.real);
      const row = (name, logo, v, kind, cls) => h('div', { class: 'cu-dbl-r' + (cls ? ' ' + cls : '') }, h('span', { class: 'cu-n' }, logo ? chLogo(logo) : null, name), hbar({ value: v, max, kind, label: name, format: 'count' }), h('b', null, numText(v, 'count')));
      return h('div', { class: 'cu-dbl' }, ov.rows.map(r => row(r.channel + ' touched', r.id, r.touched, 'data')),
        row('Claimed, added up', null, ov.claimed, 'miss', 'real'), row('Real orders', null, ov.real, 'data'),
        h('p', { class: 'cu-say' }, doubleSentence(ov)));
    });
    if (dbl) page.append(block({ title: 'Double counted orders', range: when, source: 'Triple Whale, linear (all)' }, dbl));

    /* 3. Top customer paths: the ribbon */
    let by = flowNow();
    const flowBox = h('div', { class: 'cu-flow-in' });
    const listBox = h('div');
    const drawFlow = () => {
      const f = M.pathFlowFrom(P, { by: by === 'ads' ? 'ad' : 'channel', thumbs: d.thumbs || null }, mctx);
      const ch = gateChart('customers-channel-overlap-top-customer-paths', () => flowChart({ columns: f.columns, links: f.links, columnLabels: f.columnLabels, valueLabel: 'Orders', format: 'count',
        width: chartWidth(1240), height: phoneNow() ? 420 : 600, title: by === 'ads' ? 'First ad clicked to last ad clicked' : 'First ad click to last ad click to the order source', view: phoneNow() ? 'table' : 'chart' }));
      swap(flowBox, ch, ch ? h('p', { class: 'cu-note' }, SAME_DAY + (by === 'ads' ? ` ${APP_NAME} keeps names for Meta ads only: Google and TikTok ads show as the platform, "ad" and the last 4 digits of the ad id.` : '')) : null);
    };
    const sw = segmented([{ id: 'channels', label: 'Channels' }, { id: 'ads', label: 'Ads' }], by, async v => {
      by = v; setFlow(v);
      if (v === 'ads' && !d.thumbs) { d.thumbs = await adThumbs((P.ad_flow || []).flatMap(l => [l.from.id, l.to.id])).catch(() => ({})); }
      drawFlow();
    }, { label: 'Show the flow by', size: 'sm' });
    drawFlow();
    const pr = M.pathRowsFrom(P, mctx);
    const bl = barList({ rows: pr.rows.map(r => ({ label: r.label, value: r.value, note: r.share != null ? Math.round(r.share * 100) + '%' : null })), format: 'count', label: 'Top customer paths' });
    swap(listBox, h('h3', { class: 'eb-title', style: { fontSize: '15px', margin: '8px 0' } }, 'Most common paths'), h('p', { class: 'cu-note' }, (bl.note ? bl.note + '. ' : '') + 'Repeat clicks on one channel in a row count once. Shares add to 100%.'), bl.el);
    if (flowBox.firstChild) page.append(block({ title: 'Top customer paths', range: when + ' · columns: first ad click, last ad click, order source (last click only)', source: 'Triple Whale, linear (all)', cls: 'cu-flow', actions: [sw] }, flowBox, listBox));

    /* 4. Channel overlap */
    const co = gateChart('customers-channel-overlap-channel-overlap', () => {
      const t = dataTable({ id: 'customers.overlap.channels', label: 'Solo and shared orders by channel', currency: cur, rows: ov.rows.map(r => ({ ...r, pid: r.id, id: r.id + ':' + r.channel })),
        onRow: r => (PAID.includes(r.pid) ? ordersSheet(r, ctx, P) : null),
        columns: [
          { id: 'channel', label: 'Channel', format: 'text', cell: r => h('span', { class: 'cu-n' }, chLogo(r.pid), ' ', r.channel) },
          { id: 'touched', label: 'Orders touched', format: 'count' },
          { id: 'solo', label: 'Only this channel', format: 'count' },
          { id: 'shared', label: 'With another channel', format: 'count' },
          { id: 'split', label: 'Solo and shared', format: 'text', sortable: false, cell: r => stackBar({ parts: [{ label: 'Solo', value: r.solo }, { label: 'Shared', value: r.shared }], format: 'count', label: r.channel, legend: false }) },
          { id: 'revenue', label: 'Sales on those orders', format: 'money' },
        ] }).el;
      const mp = ov.matrixPct;
      const grid = mp.labels.length > 1 ? matrix({ labels: mp.labels, values: mp.values.map((row, i) => row.map((v, j) => (v == null && i !== j ? 0 : v))), max: 1, format: 'pct', title: 'Share of the row channel’s orders that also touched the column channel',
        rowHead: 'Orders from', cellText: (v, r, c) => { const i = mp.labels.indexOf(r.label), j = mp.labels.indexOf(c); const p = mp.values[i] && mp.values[i][j]; return p != null ? numText(p, 'pct') : numText((mp.counts[i] || [])[j] || 0, 'count') + ' orders'; } }) : null;
      return h('div', { class: 'cu' }, t, grid ? h('p', { class: 'cu-note' }, 'Read across: of the orders the row channel touched, the share that also had a click on the column channel. Under 30 orders: the count only.') : null, grid);
    });
    if (co) page.append(block({ title: 'Channel overlap', range: when + (isClient() ? '' : ' · open a paid channel for the orders behind it'), source: 'Triple Whale, linear (all)' }, co));

    /* 5. First click vs last click by channel (registry needs_source: hidden live until the lead flips the row) */
    const roles = (P.roles || []).map(r => ({ ...r, id: M.channelId(r.channel) }));
    const fl = gateChart('customers-channel-overlap-first-click-vs-last-click-by-channel', () => dataTable({ id: 'customers.overlap.roles', label: 'Opens and closes', rows: roles.map(r => ({ ...r, pid: r.id, id: r.channel })), columns: [
      { id: 'channel', label: 'Channel', format: 'text', cell: r => h('span', { class: 'cu-n' }, chLogo(r.pid), ' ', r.channel) },
      { id: 'opens', label: 'First click', format: 'count' }, { id: 'assists', label: 'In between', format: 'count' }, { id: 'closes', label: 'Last click', format: 'count' }] }).el);
    if (fl) page.append(block({ title: 'First click vs last click by channel', range: when + ' · paid ad clicks only', source: 'Triple Whale, linear (all)' }, fl));
    else missing.push('First click vs last click by channel');

    /* 7. How to read this (the old look only: Cole, Dec 1, no "how to use this page" text in the new look) */
    if (!isV7()) page.append(h('details', { class: 'eb cu-fold' }, h('summary', null, 'How to read this'), h('ul', null,
      h('li', null, 'Only paid ad clicks are on a path (Triple Whale linear (all): every ad click before the order).'),
      h('li', null, 'Email, SMS and organic show only as the order source, the last click. They are never a first click here.'),
      h('li', null, 'A channel claims every order it touched, so the channels together claim more orders than happened.'),
      h('li', null, SAME_DAY),
      h('li', null, `Paths are read for at most 92 days at a time.${P.capped ? ' This range hit the row limit: the newest orders are kept, the oldest are left out.' : ''}`))));

    if (missing.length && !isClient()) { const n = notConnected(missing.join(', ') + ': not connected yet'); if (n) page.append(n); }
    el.append(page);
  },
};
