/* Ads > All channels (route #/brand/<brand>/ads/channels). The new look only (menu.js puts the tab first behind
   look.js isV7; the old look never lists it, and a typed address opens the first platform tab there).
   Triple Whale's Attribution > All channels as one calm table: one row per source, paid and unpaid, numbers only (no
   bars), a logo per source, tabular numbers, a total row, sortable. Two patterns from the attribution tools:
     - one line over the table always names the model, the window and where each number comes from (Northbeam),
       with a link to the attribution picker in the top bar;
     - the platform's own count sits beside Triple Whale's on every row (Hyros: "Meta says 613, Triple Whale 545").
   Numbers come from metrics.js allChannels only. A cell that does not apply or cannot be read is a dash with the why
   on hover. A paid row opens its platform's tab; Klaviyo and Attentive open Email and SMS; any other unpaid row opens a
   small sheet of its newest orders. Read only. */

import { h, addStyles, tooltip, svgNode, ic, swap, sheet, block, dataTable, errorState, empty, skeleton } from '../../kit.js';
import { columnText, numText, wholeColumn } from '../../kit/number.js';
import { sourceLogo } from '../../icons.js';
import { allChannels, channelOrders } from '../../metrics.js';
import { modelLabel } from '../../sources.js';
import { pointName } from '../../kit.js';
import { adsStyles } from './style.js';
import { srcChip } from './shared.js';

const R = ':root[data-look="v7"]';
const CSS = `
${R} .ch-line { max-width: none; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin: 0 0 12px; padding: 10px 14px;
  border: 1px solid var(--line); border-radius: 10px; background: var(--surface-2); font-size: 13px; line-height: 1.4; color: var(--ink-2); }
${R} .ch-line b { font-weight: 600; color: var(--ink); }
${R} .ch-line .ch-part { display: inline-flex; align-items: center; gap: 6px; }
${R} .ch-line .ch-part + .ch-part::before { content: ''; width: 3px; height: 3px; border-radius: 50%; background: var(--line-strong); margin-right: 8px; }
${R} .ch-line .src-logo { flex: none; }
${R} .ch-change { margin-left: auto; border: 0; padding: 4px 8px; border-radius: 6px; background: transparent; color: var(--brand-ink); font: inherit; font-weight: 600; cursor: pointer; }
${R} .ch-change:hover { background: var(--surface); text-decoration: underline; text-underline-offset: 3px; }
${R} .ch-change:focus-visible { outline: 2px solid var(--focus); outline-offset: 1px; }
${R} .ch-nm { display: inline-flex; align-items: center; gap: 10px; min-width: 0; }
${R} .ch-nm .src-logo, ${R} .ch-nm .ch-dot { flex: none; }
${R} .ch-dot { display: inline-grid; place-items: center; width: 16px; height: 16px; color: var(--muted); }
${R} .ch-dot svg { width: 14px; height: 14px; }
${R} .ch-nm .c-nmt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${R} .ch-nil { color: var(--faint); cursor: help; font-variant-numeric: tabular-nums; }
${R} .ch-tw { font-variant-numeric: tabular-nums; }
${R} .ch-paid { cursor: help; font-variant-numeric: tabular-nums; }
${R} .ch-paid small { font-size: 10.5px; font-weight: 600; color: var(--muted); margin-right: 4px; }
${R} .ch-tbl .tbl tbody tr { cursor: pointer; }
@media (hover: hover) and (pointer: fine) {
  ${R} .ch-tbl .tbl tbody tr:hover .c-nmt { color: var(--brand-ink); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
}
${R} .ch-notes { margin: 10px 2px 0; font-size: 12px; line-height: 1.45; color: var(--muted); }
${R} .ch-orders { width: 100%; border-collapse: collapse; font-size: 14px; font-variant-numeric: tabular-nums; }
${R} .ch-orders th, ${R} .ch-orders td { padding: 9px 4px; border-bottom: 1px solid var(--line); text-align: left; }
${R} .ch-orders th { font-size: 12px; font-weight: 600; color: var(--muted); }
${R} .ch-orders td.r, ${R} .ch-orders th.r { text-align: right; }
@media (max-width: 767px) { ${R} .ch-line { display: grid; gap: 4px; } ${R} .ch-line .ch-part + .ch-part::before { display: none; } ${R} .ch-change { margin-left: 0; padding-left: 0; justify-self: start; } }
`;
const styles = () => addStyles('v7-channels-css', CSS);

/** The dash for a cell that does not apply or cannot be read, the why on hover and for a screen reader. */
function nil(why) {
  const el = h('span', { class: 'ch-nil', tabindex: why ? '0' : null, 'aria-label': why || 'No data' }, '-');
  if (why) tooltip(el, why);
  return el;
}
const logoOf = r => (r.logo ? svgNode(sourceLogo(r.logo, 16)) : h('span', { class: 'ch-dot', 'aria-hidden': 'true' }, ic(r.id === 'organic' ? 'users' : r.page ? 'mail' : 'store')));

/** Open the top bar's attribution picker (desktop), or the phone sheet that holds it. */
function openPicker() {
  const b = document.querySelector('.ctlrow button.sel[aria-label="Attribution"]');
  if (b && b.offsetParent) { b.focus(); b.click(); return; }
  const chip = document.querySelector('.pchip');
  if (chip) chip.click();
}

export default {
  title: 'Ads',
  controls: ['range', 'attribution'],
  async load(ctx) {
    adsStyles();
    if (!ctx.brand) return { noBrand: true };
    return { t: await allChannels(ctx.brand, ctx.win, { model: ctx.attribution }) };
  },
  render(el, ctx, d) {
    adsStyles(); styles();
    ctx.setHead({ title: 'Ads' });
    if (d && d.noBrand) { el.append(h('p', { class: 'muted' }, 'Pick a brand to see its channels.')); return; }
    const t = d.t, brand = ctx.brand, win = ctx.win, cur = t.currency || brand.currency || 'USD';
    const mName = t.model ? t.model.label : modelLabel(ctx.attribution);
    ctx.setHead({ title: 'Ads', asOf: t.asOf, sources: [{ id: 'meta', name: 'Each ad platform (spend)', asOf: t.asOf ? Date.parse(t.asOf) : null, state: t.state }, { id: 'triple_whale', name: 'Triple Whale (results)', asOf: t.asOf ? Date.parse(t.asOf) : null, state: t.state }] });
    if (t.state === 'error') { el.append(h('div', { class: 'ads' }, errorState({ text: 'All channels did not load. ' + (t.stateNote || '') }))); return; }
    if (!t.rows.length) { el.append(h('div', { class: 'ads' }, empty({ title: 'No channel had spend or sales from ' + win.dates }))); return; }

    /* the one line (Northbeam): model, window, where each number comes from, and the way to change the model */
    const change = h('button', { type: 'button', class: 'ch-change' }, 'Change model');
    change.addEventListener('click', openPicker);
    const line = h('p', { class: 'ch-line', role: 'note' },
      h('span', { class: 'ch-part' }, t.model && t.model.logo ? svgNode(sourceLogo(t.model.logo, 14)) : null, h('span', null, 'Results: ', h('b', null, mName))),
      h('span', { class: 'ch-part' }, h('b', null, win.dates)),
      h('span', { class: 'ch-part' }, 'Spend, CPM and CPC from each platform'),
      h('span', { class: 'ch-part' }, !t.lastClick ? 'Unpaid sources need Last click' : t.cut && t.cut.from ? 'Unpaid sources from ' + pointName(t.cut.from) + ': orders with no paid ad click' : t.cut ? 'Unpaid sources: not read for these dates' : 'Unpaid sources: orders with no paid ad click'),
      change);

    const rows = t.rows, total = t.total;
    const colVals = k => [...rows.map(r => r[k]), total[k]];
    const W = Object.fromEntries(['spend', 'platformSales', 'twSales', 'cpa', 'aov', 'cpm', 'cpc'].map(k => [k, wholeColumn(colVals(k), 'money')]));
    const text = (k, v, format) => (format === 'ratio' ? numText(v, 'ratio') : format === 'count' ? fmtCount(v) : columnText(v, 'money', { cur, whole: W[k] }));
    const cellFor = (k, format) => (r, o = {}) => {
      const v = r[k];
      if (v == null) return o.total ? nil(r.why && r.why[k]) : nil(r.why && r.why[k]);
      /* the total's ROAS and CPA are the paid rows' only, and say so */
      if (o.total && r.why && r.why[k]) { const s = h('span', { class: 'ch-paid', tabindex: '0' }, h('small', null, 'Paid ads '), text(k, v, format)); tooltip(s, r.why[k]); return s; }
      return text(k, v, format);
    };
    /* Hyros: the platform's count beside ours, said in words on hover of the credited cell */
    const twCell = (k, pk, format) => (r, o = {}) => {
      const v = r[k];
      if (v == null) return o.total ? nil(null) : nil(r.why && r.why[k]);
      const s = h('span', { class: 'ch-tw' }, text(k, v, format));
      if (!o.total && r[pk] != null) tooltip(s, `${r.label} says ${text(pk, r[pk], format)}, ${mName} ${text(k, v, format)}`);
      return s;
    };
    const credLogo = t.model && t.model.logo ? t.model.logo : 'triple_whale';
    const n = (id, label, format, x = {}) => ({ id, label, format, align: 'right', value: r => r[id], cell: cellFor(id, format), ...x });
    const table = dataTable({
      rowHeight: 'roomy', id: 'ads.channels', label: 'All channels', currency: cur, rows, total: { ...total, name: 'Total' }, chooser: false, views: false,
      rowClass: () => 'ch-row',
      columns: [
        { id: 'label', label: 'Source', pinned: true, format: 'text', width: 230, value: r => r.label,
          cell: r => h('span', { class: 'ch-nm' }, logoOf(r), h('span', { class: 'c-nmt' }, r.label)), totalCell: false },
        n('spend', 'Spend', 'money', { source: null }),
        n('cpm', 'CPM', 'money'),
        n('cpc', 'CPC', 'money'),
        n('platformPurchases', 'Platform purchases', 'count'),
        n('twPurchases', 'Purchases', 'count', { source: credLogo, cell: twCell('twPurchases', 'platformPurchases', 'count') }),
        n('platformSales', 'Platform sales', 'money'),
        n('twSales', 'Sales', 'money', { source: credLogo, cell: twCell('twSales', 'platformSales', 'money') }),
        n('roas', 'ROAS', 'ratio', { source: credLogo }),
        n('cpa', 'CPA', 'money', { source: credLogo }),
        n('aov', 'AOV', 'money', { source: credLogo }),
      ],
      onRow: r => openRow(r, ctx, win, cur),
    });
    const notes = h('p', { class: 'ch-notes' }, [...(t.notes || []), cutNote(t.cut)].filter(Boolean).join(' '));
    el.append(h('div', { class: 'ads' },
      block({ title: 'All channels', range: win.dates + ', ' + mName, brand: brand.name, flush: true, cls: 'ch-tbl', actions: [srcChip('Each platform, Triple Whale')] },
        h('div', { style: { padding: '14px 14px 0' } }, line), table.el, h('div', { style: { padding: '0 14px 14px' } }, notes))));
  },
};

/** Where the unpaid rows start, when not at the window's first day. */
function cutNote(cut) {
  if (!cut) return null;
  if (!cut.from) return 'No unpaid sources for these dates: Triple Whale’s order touches are not read this far back yet.';
  return 'Unpaid sources from ' + pointName(cut.from) + (cut.why === 'days' ? ' (92 days at most).' : ', the first day Triple Whale’s order touches are read.');
}

const fmtCount = v => {
  const x = +v;
  return Number.isInteger(x) ? x.toLocaleString('en-US') : x.toLocaleString('en-US', { maximumFractionDigits: 1 });
};

/** A row opens where its detail lives. */
function openRow(r, ctx, win, cur) {
  const slug = encodeURIComponent(ctx.brand.slug || ctx.brand.id);
  if (r.kind === 'paid' && r.tab) { location.hash = `#/brand/${slug}/ads/${r.tab}`; return; }
  if (r.page === 'email') { location.hash = `#/brand/${slug}/email/overview`; return; }
  if (r.kind !== 'unpaid') return;
  const body = h('div', null, skeleton('line', 6));
  sheet({ title: r.label, sub: win.dates + ', orders with no paid ad click, Triple Whale', body });
  channelOrders(ctx.brand, win, r.id).then(o => {
    if (o.state !== 'ok') { swap(body, errorState({ text: 'Could not load orders. ' + (o.stateNote || '') })); return; }
    if (!o.list.length) { swap(body, empty({ title: 'No orders from this source in these dates' })); return; }
    swap(body, h('table', { class: 'ch-orders' },
      h('thead', null, h('tr', null, h('th', null, 'Day'), h('th', null, 'Customer'), h('th', { class: 'r' }, 'Order total'))),
      h('tbody', null, o.list.map(x => h('tr', null, h('td', null, pointName(x.date)), h('td', null, x.new == null ? 'Not known' : x.new ? 'New' : 'Returning'), h('td', { class: 'r' }, columnText(x.total, 'money', { cur })))))),
    h('p', { class: 'ch-notes' }, o.list.length >= 100 ? 'The newest 100 orders.' : o.list.length + ' orders.'));
  });
}
