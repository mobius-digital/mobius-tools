/* Ads > Orders (route #/brand/<brand>/ads/orders). The new look only (menu.js puts the tab beside All channels behind
   look.js isV7; the old look never lists it, and a typed address opens its first platform tab there).
   Triple Whale's Attribution > Live Orders and its order journey, Hyros's and Northbeam's order lookup:
     - the newest orders in the window: time, the order number as Shopify shows it, New customer or Returning, the total,
       and a row of logos for every channel it touched (paid ad clicks first clicked first, the order's own unpaid source
       last); the logo that got the credit under the picked model carries a ring
     - search by order number, a channel filter, Everyone / New customers / Returning, then "Show more" (a cursor)
     - a click opens the order's click path in a side panel: every touch oldest first ("3 days before"), its channel,
       campaign > ad set > ad (the ad's picture when the creative read has it), the landing page, "Credited: <model>" on
       the touch that got the credit, and the order line at the end with the total and the products
   Privacy: no customer name or email anywhere; an order is its number. Numbers come from metrics.js only. Read only. */

import { h, addStyles, svgNode, ic, swap, sheet, segmented, errorState, empty, skeleton, tooltip, button, block } from '../../kit.js';
import { select } from '../../kit/overlay.js';
import { setQuery, queryNow } from '../../kit/query.js';
import { numText } from '../../kit/number.js';
import { pointName } from '../../kit/ember.js';
import { sourceLogo } from '../../icons.js';
import { ordersPaths, orderPath, channelMeta, ORDER_FILTERS } from '../../metrics.js';
import { modelLabel } from '../../sources.js';
import { adThumbs } from '../customers/reads.js';
import { adsStyles } from './style.js';
import { srcChip } from './shared.js';
import { isV7 } from '../../look.js';

const R = ':root[data-look="v7"]';
const CSS = `
${R} .op { display: grid; gap: 12px; }
${R} .op-line { margin: 0; padding: 10px 14px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface-2); font-size: 13px; line-height: 1.45; color: var(--ink-2); max-width: none; }
${R} .op-line b { color: var(--ink); font-weight: 600; }
${R} .op-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; padding: 14px 14px 0; }
${R} .op-find { position: relative; flex: 1 1 220px; max-width: 300px; }
${R} .op-find svg { position: absolute; left: 10px; top: 50%; width: 15px; height: 15px; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
${R} .op-find input { width: 100%; height: var(--ctl-md, 34px); padding: 0 10px 0 32px; border: 1px solid var(--line-strong); border-radius: var(--r-ctl, 8px); background: var(--surface); color: var(--ink); font: inherit; font-size: 14px; font-variant-numeric: tabular-nums; }
${R} .op-find input::placeholder { color: var(--muted); }
${R} .op-find input:focus-visible { outline: 2px solid var(--focus); outline-offset: 1px; border-color: transparent; }
${R} .op-count { margin-left: auto; font-size: 12.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
${R} .op-head, ${R} .op-row { display: grid; grid-template-columns: 112px minmax(96px, 1.1fr) 128px minmax(140px, 2fr) 104px 20px; align-items: center; column-gap: 16px; padding: 0 14px; }
${R} .op-head { height: 34px; margin-top: 12px; border-bottom: 1px solid var(--line); font-size: 12px; font-weight: 600; color: var(--muted); }
${R} .op-head .r, ${R} .op-row .r { text-align: right; }
${R} .op-list { list-style: none; margin: 0; padding: 0; }
${R} .op-list li + li { border-top: 1px solid var(--line); }
${R} .op-row { width: 100%; min-height: 52px; border: 0; background: transparent; color: var(--ink); font: inherit; font-size: 14px; text-align: left; cursor: pointer;
  transition: background-color var(--dur-1, 120ms) ease, transform 140ms var(--ease-out); }
@media (hover: hover) and (pointer: fine) {
  ${R} .op-row:hover { background: var(--row-hover, var(--surface-2)); }
  ${R} .op-row:hover .op-num { color: var(--brand-ink); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
  ${R} .op-row:hover .op-go { color: var(--ink-2); }
}
${R} .op-row:active { transform: scale(0.995); }
${R} .op-row:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; border-radius: 6px; }
${R} .op-time { display: grid; line-height: 1.25; font-variant-numeric: tabular-nums; }
${R} .op-time small { font-size: 12px; color: var(--muted); }
${R} .op-num { font-weight: 600; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${R} .op-num.id { font-weight: 500; color: var(--ink-2); font-size: 13px; }
${R} .op-who { justify-self: start; display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; background: var(--surface-2); color: var(--ink-2); }
${R} .op-who.new { background: var(--good-bg); color: var(--good); }
${R} .op-who.none { background: transparent; color: var(--muted); font-weight: 500; padding: 0; }
${R} .op-chs { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; }
${R} .op-ch { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 7px; background: var(--surface); border: 1px solid var(--line); flex: none; }
${R} .op-ch.cred { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
${R} .op-ch .src-logo { width: 14px; height: 14px; }
${R} .op-ch .op-glyph { width: 14px; height: 14px; color: var(--muted); }
${R} .op-ch .op-glyph svg { width: 14px; height: 14px; }
${R} .op-arrow { width: 8px; height: 1px; background: var(--line-strong); flex: none; }
${R} .op-total { font-weight: 600; font-variant-numeric: tabular-nums; }
${R} .op-go { color: var(--faint); display: inline-grid; place-items: center; }
${R} .op-go svg { width: 14px; height: 14px; }
${R} .op-more { display: flex; justify-content: center; padding: 14px; border-top: 1px solid var(--line); }
${R} .op-notes { margin: 0; padding: 0 14px 14px; font-size: 12px; line-height: 1.45; color: var(--muted); }
${R} .op-legend { white-space: nowrap; }
${R} .op-legend .op-ch { display: inline-block; width: 14px; height: 14px; border-radius: 4px; vertical-align: -2px; margin-right: 5px; }

/* the click path (side panel) */
${R} .oj { display: grid; gap: 16px; }
${R} .oj-sum { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 13px; color: var(--ink-2); font-variant-numeric: tabular-nums; }
${R} .oj-sum b { color: var(--ink); font-weight: 600; }
${R} .oj-tl { list-style: none; margin: 0; padding: 0; position: relative; }
${R} .oj-st { position: relative; display: grid; grid-template-columns: 32px 1fr; column-gap: 12px; padding-bottom: 18px; }
${R} .oj-st::before { content: ''; position: absolute; left: 15.5px; top: 32px; bottom: 0; width: 1px; background: var(--line-strong); }
${R} .oj-st:last-child { padding-bottom: 0; }
${R} .oj-st:last-child::before { display: none; }
${R} .oj-node { width: 32px; height: 32px; border-radius: 9px; border: 1px solid var(--line); background: var(--surface); display: grid; place-items: center; }
${R} .oj-node .src-logo { width: 16px; height: 16px; }
${R} .oj-node .op-glyph, ${R} .oj-node .op-glyph svg { width: 16px; height: 16px; color: var(--muted); }
${R} .oj-st.cred .oj-node { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
${R} .oj-st.buy .oj-node { background: var(--ink); border-color: var(--ink); color: var(--surface); }
${R} .oj-st.buy .oj-node svg { width: 16px; height: 16px; color: var(--surface); }
${R} .oj-body { min-width: 0; padding-top: 5px; display: grid; gap: 4px; }
${R} .oj-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
${R} .oj-ch { font-weight: 600; color: var(--ink); }
${R} .oj-when { font-size: 12.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
${R} .oj-cred { display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 7px; border-radius: 999px; background: var(--ink); color: var(--surface); font-size: 11.5px; font-weight: 600; }
${R} .oj-cred svg { width: 12px; height: 12px; }
${R} .oj-path { display: flex; align-items: center; gap: 10px; min-width: 0; }
${R} .oj-th { width: 40px; height: 40px; border-radius: 8px; object-fit: cover; flex: none; background: var(--surface-2); border: 1px solid var(--line); }
${R} .oj-crumbs { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; font-size: 13px; color: var(--ink-2); min-width: 0; }
${R} .oj-crumbs span { overflow-wrap: anywhere; }
${R} .oj-crumbs .sep { color: var(--faint); }
${R} .oj-crumbs .ad { color: var(--ink); font-weight: 500; }
${R} .oj-land { font-size: 12.5px; color: var(--ink-2); overflow-wrap: anywhere; }
${R} .oj-land code { font-family: var(--mono); font-size: 12px; background: var(--surface-2); padding: 1px 5px; border-radius: 4px; }
${R} .oj-muted { font-size: 12.5px; color: var(--muted); }
${R} .oj-note { margin: 0; font-size: 12px; line-height: 1.45; color: var(--muted); border-top: 1px solid var(--line); padding-top: 12px; }

@media (max-width: 767px) {
  ${R} .op-head { display: none; }
  ${R} .op-bar { padding: 12px 12px 0; }
  ${R} .op-find { max-width: none; flex-basis: 100%; }
  ${R} .op-count { margin-left: 0; width: 100%; }
  ${R} .op-row { grid-template-columns: 1fr auto; grid-template-areas: "num total" "time time" "chs who"; row-gap: 6px; padding: 12px; }
  ${R} .op-row .op-num { grid-area: num; } ${R} .op-row .op-total { grid-area: total; }
  ${R} .op-row .op-time { grid-area: time; display: flex; gap: 6px; font-size: 12.5px; color: var(--ink-2); }
  ${R} .op-row .op-chs { grid-area: chs; } ${R} .op-row .op-who { grid-area: who; justify-self: end; }
  ${R} .op-row .op-go { display: none; }
}
@media (prefers-reduced-motion: reduce) { ${R} .op-row { transition: none; } ${R} .op-row:active { transform: none; } }
`;
const styles = () => addStyles('v7-orders-css', CSS);

/* ---------- small parts ---------- */
const GLYPH = { klaviyo: 'mail', attentive: 'mail', postscript: 'mail', organic: 'users', shop_app: 'store', other_app: 'store', postpilot: 'mail', other_ads: 'target' };
function logoNode(ch) {
  if (ch.logo) return svgNode(sourceLogo(ch.logo, 16));
  return h('span', { class: 'op-glyph', 'aria-hidden': 'true' }, ic(GLYPH[ch.id] || 'store'));
}
/** "10:04pm" from the store's own time ('2026-11-27T22:04:00-06:00'); the clock as the store has it, never moved. */
export function clockOf(t) {
  const m = /T(\d{2}):(\d{2})/.exec(String(t || ''));
  if (!m) return null;
  const hh = +m[1];
  return `${hh % 12 || 12}:${m[2]}${hh < 12 ? 'am' : 'pm'}`;
}
const money = (v, cur) => numText(v, 'money', { cur });
const whoNode = who => h('span', { class: 'op-who' + (who === 'New customer' ? ' new' : who ? '' : ' none') }, who || 'Not known');

function channelsNode(o) {
  const box = h('span', { class: 'op-chs' });
  o.channels.forEach((c, i) => {
    if (i) box.append(h('i', { class: 'op-arrow', 'aria-hidden': 'true' }));
    const cred = o.credited.includes(c.id);
    const el = h('span', { class: 'op-ch' + (cred ? ' cred' : ''), role: 'img', 'aria-label': c.label + (cred ? ', credited' : '') }, logoNode(c));
    tooltip(el, c.label + (cred ? ' (got the credit)' : ''));
    box.append(el);
  });
  if (!o.channels.length) box.append(h('span', { class: 'oj-muted' }, 'No touches'));
  return box;
}

function rowNode(o, cur, onOpen) {
  const b = h('button', { type: 'button', class: 'op-row', 'aria-label': `${o.label}, ${pointName(o.date)}, ${money(o.total, cur)}. Open the click path` },
    h('span', { class: 'op-time' }, h('span', null, pointName(o.date)), h('small', null, clockOf(o.time) || '')),
    h('span', { class: 'op-num' + (o.hasNumber ? '' : ' id') }, o.label),
    whoNode(o.who),
    channelsNode(o),
    h('span', { class: 'op-total r' }, money(o.total, cur)),
    h('span', { class: 'op-go', 'aria-hidden': 'true' }, ic('chevron-right')));
  b.addEventListener('click', () => onOpen(o));
  return h('li', null, b);
}

/* ---------- the page ---------- */
export default {
  title: 'Ads',
  controls: ['range', 'attribution'],
  async load(ctx) {
    adsStyles();
    if (!ctx.brand) return { noBrand: true };
    return { first: await ordersPaths(ctx.brand, ctx.win, { model: ctx.attribution }) };
  },
  render(el, ctx, d) {
    adsStyles(); styles();
    ctx.setHead({ title: 'Ads' });
    if (d && d.noBrand) { el.append(h('p', { class: 'muted' }, 'Pick a brand to see its orders.')); return; }
    if (isV7()) { import('./orders7.js').then(V => V.renderOrders7(el, ctx, d)); return; }
    const brand = ctx.brand, win = ctx.win, first = d.first;
    const cur = first.currency || brand.currency || 'USD';
    const mName = first.model ? first.model.label : modelLabel(ctx.attribution);
    ctx.setHead({ title: 'Ads', asOf: first.asOf, sources: [{ id: 'triple_whale', name: 'Triple Whale (orders and clicks)', asOf: first.asOf ? Date.parse(first.asOf) : null, state: first.state }] });

    const state = { q: '', channel: null, who: null, orders: first.orders.slice(), next: first.next, busy: false };
    const list = h('ul', { class: 'op-list', 'aria-label': 'Orders, newest first' });
    const moreBox = h('div', { class: 'op-more' });
    const countEl = h('span', { class: 'op-count', 'aria-live': 'polite' });
    const body = h('div', null);

    const open = o => openPath(o, ctx, cur, mName);
    const draw = (stateNote) => {
      if (stateNote) { swap(body, errorState({ text: 'Could not load orders. ' + stateNote })); swap(moreBox); countEl.textContent = ''; return; }
      if (!state.orders.length) {
        swap(body, empty({ title: state.q ? 'No order ' + state.q.replace(/^#?/, '#') + ' for this brand' : 'No orders match', text: state.q ? 'Search takes the order number as Shopify shows it, or its Shopify order id.' : 'Try another channel, or Everyone.' }));
        swap(moreBox); countEl.textContent = ''; return;
      }
      swap(list, ...state.orders.map(o => rowNode(o, cur, open)));
      swap(body, list);
      countEl.textContent = state.orders.length + (state.next ? '+ orders' : state.orders.length === 1 ? ' order' : ' orders');
      swap(moreBox, state.next ? button(state.busy ? 'Loading' : 'Show more', { busy: state.busy, onClick: more }) : '');
      moreBox.hidden = !state.next;
    };
    const ask = () => ({ model: ctx.attribution, q: state.q || null, channel: state.channel, who: state.who });
    let seq = 0;
    const reload = async () => {
      const my = ++seq;
      swap(body, skeleton('line', 6));
      const r = await ordersPaths(brand, win, ask());
      if (my !== seq) return;
      state.orders = r.orders; state.next = r.next;
      draw(r.state === 'ok' ? null : r.stateNote || 'no answer');
    };
    async function more() {
      if (!state.next || state.busy) return;
      state.busy = true; draw();
      const r = await ordersPaths(brand, win, { ...ask(), cursor: state.next });
      state.busy = false;
      if (r.state === 'ok') { state.orders = state.orders.concat(r.orders); state.next = r.next; }
      draw();
    }

    /* controls: search, channel, who */
    const input = h('input', { type: 'search', placeholder: 'Find an order number', 'aria-label': 'Find an order by its number', inputmode: 'search', autocomplete: 'off', spellcheck: 'false' });
    let t = null;
    input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { state.q = input.value.trim(); reload(); }, 280); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(t); state.q = input.value.trim(); reload(); } });
    const chSel = select({ value: 'all', label: 'Channel', size: 'md', showLabel: true,
      options: [{ value: 'all', label: 'All channels' }, ...ORDER_FILTERS.map(id => { const c = channelMeta(id); return { value: id, label: c.label, logo: c.logo || null, icon: c.logo ? null : GLYPH[id] || 'store' }; })],
      onChange: v => { state.channel = v === 'all' ? null : v; reload(); } });
    const whoSeg = segmented([{ id: 'all', label: 'Everyone' }, { id: 'new', label: 'New customers' }, { id: 'returning', label: 'Returning' }], 'all', id => { state.who = id === 'all' ? null : id; reload(); }, { label: 'Customers' });

    const credLegend = h('span', { class: 'op-legend' }, h('span', { class: 'op-ch cred', 'aria-hidden': 'true' }), 'got the credit');
    const line = h('p', { class: 'op-line', role: 'note' },
      'Every order in ', h('b', null, win.dates), ', newest first. The logos are the channels it touched before buying, first click first; ',
      credLegend, ' under ', h('b', null, mName), '. Click an order to see its full path.');

    const head = h('div', { class: 'op-head', 'aria-hidden': 'true' }, h('span', null, 'Time'), h('span', null, 'Order'), h('span', null, 'Customer'), h('span', null, 'Channels touched'), h('span', { class: 'r' }, 'Total'), h('span'));
    const notes = h('p', { class: 'op-notes' }, [
      'Ad clicks come from Triple Whale. Email, SMS, Shop app and organic are the order’s own last source, shown last.',
      first.cut ? 'Orders from the last ' + first.cut.days + ' days of the range.' : null,
      'No customer names or emails are shown here.',
    ].filter(Boolean).join(' '));

    el.append(h('div', { class: 'ads' },
      block({ title: 'Orders', range: win.dates + ', ' + mName, brand: brand.name, flush: true, cls: 'op-blk', actions: [srcChip('Triple Whale')] },
        h('div', { style: { padding: '14px 14px 0' } }, line),
        h('div', { class: 'op-bar' }, h('label', { class: 'op-find' }, ic('search'), input), chSel, whoSeg, countEl),
        head, body, moreBox, notes)));
    draw(first.state === 'ok' ? null : first.stateNote || 'no answer');
    /* a shared link opens the same order: ?panel=order-<id> */
    const asked = new URLSearchParams(queryNow()).get('panel');
    if (asked && asked.startsWith('order-')) {
      const id = asked.slice(6);
      openPath(state.orders.find(x => x.id === id) || { id, label: 'Order ' + id, date: null, time: null, who: null, total: null }, ctx, cur, mName);
    }
  },
};

/* ---------- the click path ---------- */
async function openPath(o, ctx, cur, mName) {
  const subOf = x => [x.date ? pointName(x.date) + (clockOf(x.time) ? ', ' + clockOf(x.time) : '') : null, x.who, x.total != null ? money(x.total, cur) : null].filter(Boolean).join(' · ');
  const read = orderPath(ctx.brand, o.id, { model: ctx.attribution });
  /* opened from the address: the order is read first so the panel's title is its number */
  if (o.date == null) { const p = await read; if (p.state === 'ok') o = { ...o, ...p.order }; }
  const box = h('div', { class: 'oj' }, skeleton('line', 6));
  setQuery({ panel: 'order-' + o.id });
  sheet({ title: o.label, sub: subOf(o), body: box, width: 520, onClose: () => setQuery({ panel: null }) });
  const p = await read;
  if (p.state !== 'ok') { swap(box, errorState({ text: 'Could not load this order. ' + (p.stateNote || '') })); return; }
  const ids = p.steps.map(s => s.adId).filter(Boolean);
  const thumbs = ids.length ? await adThumbs(ids).catch(() => ({})) : {};
  swap(box, ...journey(p, cur, mName, thumbs));
}

/** The panel's body: a summary line, the timeline oldest first, the order at the end, one note. */
export function journey(p, cur, mName, thumbs = {}) {
  const ord = p.order;
  const clicks = p.steps.filter(s => s.kind === 'click').length, visits = p.steps.filter(s => s.kind === 'visit').length;
  const sum = h('p', { class: 'oj-sum' },
    h('span', null, h('b', null, String(clicks)), clicks === 1 ? ' ad click' : ' ad clicks'),
    visits ? h('span', null, h('b', null, String(visits)), visits === 1 ? ' other visit' : ' other visits') : null,
    h('span', null, 'Credit: ', h('b', null, mName)));
  const tl = h('ol', { class: 'oj-tl', 'aria-label': 'Click path, oldest first' });
  for (const s of p.steps) {
    const crumbs = s.path.filter(Boolean);
    const thumb = s.adId && thumbs[s.adId] ? h('img', { class: 'oj-th', src: thumbs[s.adId], alt: '', width: 40, height: 40, loading: 'lazy' }) : null;
    const path = crumbs.length
      ? h('div', { class: 'oj-path' }, thumb, h('p', { class: 'oj-crumbs' }, ...crumbs.flatMap((c, i) => [i ? h('span', { class: 'sep', 'aria-hidden': 'true' }, '›') : null, h('span', { class: i === crumbs.length - 1 && s.path[2] ? 'ad' : null }, c)]).filter(Boolean)))
      : s.kind === 'visit' ? h('p', { class: 'oj-muted' }, 'A visit from ' + s.channel.label + ', not an ad') : s.kind === 'click' ? h('p', { class: 'oj-muted' }, s.adId ? `${s.channel.label} ad ${s.adId} (ad names are kept for Meta only)` : 'No ad named in the click') : h('p', { class: 'oj-muted' }, 'The order’s own last source: no ad click after it');
    tl.append(h('li', { class: 'oj-st' + (s.credited ? ' cred' : '') },
      h('span', { class: 'oj-node', 'aria-hidden': 'true' }, logoNode(s.channel)),
      h('div', { class: 'oj-body' },
        h('div', { class: 'oj-top' }, h('span', { class: 'oj-ch' }, s.channel.label), h('span', { class: 'oj-when' }, [s.when, s.day ? pointName(s.day) : null].filter(Boolean).join(', ')),
          s.credited ? h('span', { class: 'oj-cred' }, ic('check'), 'Credited: ' + mName + (s.share != null ? ', ' + Math.round(s.share * 100) + '% share' : '')) : null),
        path,
        s.landing ? h('p', { class: 'oj-land' }, 'Landed on ', h('code', null, s.landing)) : null)));
  }
  tl.append(h('li', { class: 'oj-st buy' },
    h('span', { class: 'oj-node', 'aria-hidden': 'true' }, ic('store')),
    h('div', { class: 'oj-body' },
      h('div', { class: 'oj-top' }, h('span', { class: 'oj-ch' }, 'Bought ' + money(ord.total, ord.currency || cur)), h('span', { class: 'oj-when' }, [pointName(ord.date), clockOf(ord.time)].filter(Boolean).join(', '))),
      h('p', { class: 'oj-muted' }, ord.products ? ord.products + (ord.products === 1 ? ' product' : ' products') + ' in the cart' : 'Products not read'),
      ord.landing ? h('p', { class: 'oj-land' }, 'Visit started on ', h('code', null, ord.landing)) : null)));
  const note = h('p', { class: 'oj-note' }, [
    p.note,
    'Days are the store’s calendar days; clicks are kept by day, so two on the same day are in no set order.',
    ord.hasNumber ? null : 'Shown by its Shopify order id: the store has not sent its order number yet.',
    p.capped ? 'Only the first 60 clicks are shown.' : null,
  ].filter(Boolean).join(' '));
  return [sum, tl, note];
}
