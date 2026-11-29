/* Ads page: the ad detail in the side panel (Page book: ad-detail.md), read only. Opens from a tree row with
   ?panel=ad-<id> in the address, so a link or Back holds it. Tabs: Overview, Day by day, Orders.
   Numbers come from the metrics layer rows (adsTable, ads, adDays, ordersBehind). Nothing here writes. */

import { h, svgNode, pill, statusDot, swap, numText } from '../../kit.js';
import { openPanel, notConnected, skeleton, errorState, empty } from '../../kit.js';
import { adDays, ordersBehind } from '../../metrics.js';
import { fmtValue, NONE } from '../../fmt.js';
import { sourceLogo } from '../../icons.js';
import { modelLabel } from '../../sources.js';
import { dailyChart, fitChart } from './chart.js';
import { deliveryOf, roleOf, enoughData } from './model.js';

const f = (v, k, cur) => (v == null ? NONE : numText(v, k, { cur }));
const logo = id => svgNode(sourceLogo(id, 12));
const FORMAT = { video: 'Video', image: 'Static', carousel: 'Carousel' };

function stat(label, value, src, sub) {
  return h('div', null, h('dt', null, src ? logo(src) : null, label), h('dd', { class: 'num' }, value, sub ? h('small', null, sub) : null));
}
function funnelRow(label, n, rate, base, nc) {
  if (nc) return h('div', { class: 'fun-r nc' }, h('span', null, label), h('span', { class: 'n' }, ''), h('span', null, 'Not connected yet'), h('span', { class: 'b' }, ''));
  return h('div', { class: 'fun-r' }, h('span', null, label), h('span', { class: 'n' }, n == null ? NONE : fmtValue(n, 'count')),
    h('span', { class: 'bar', role: 'img', 'aria-label': rate == null ? 'No rate' : fmtValue(rate, 'pct') }, rate == null ? null : h('i', { style: { width: Math.max(1, Math.min(100, rate * 100)) + '%' } })),
    h('span', { class: 'b' }, rate == null ? (base || '') : fmtValue(rate, 'pct') + ' ' + base));
}
const rate = (a, b) => (a != null && b ? a / b : null);

/** openAdPanel({ ad, adset, campaign, siblings, goal, goalCost, brand, win, model, onOpen }) */
export function openAdPanel(o) {
  const { ad, brand, win } = o;
  const cur = brand && brand.currency;
  const model = modelLabel(o.model, 'meta');
  return openPanel({
    key: 'ad-' + ad.id, title: ad.name || 'Ad', sub: [o.campaign && o.campaign.name, o.adset && o.adset.name].filter(Boolean).join(' › '),
    source: win.dates, width: 760,
    tabs: [{ id: 'top', label: 'Overview' }, { id: 'days', label: 'Day by day' }, { id: 'orders', label: 'Orders' }],
    render(body, { tab }) {
      if (tab === 'days') return body.append(daysTab(o, cur, model));
      if (tab === 'orders') return body.append(ordersTab(o, cur, model));
      body.append(overview(o, cur, model));
    },
  });
}

/** openOrdersPanel({ row, brand, win, model }): the orders behind a campaign, ad set or ad cell. */
export function openOrdersPanel({ row, brand, win, model }) {
  const cur = brand && brand.currency, name = modelLabel(model, 'meta');
  return openPanel({ key: 'orders-' + row.id, title: 'Orders behind ' + (row.name || 'this row'), sub: win.dates, source: name, width: 720,
    render(body) { body.append(ordersTab({ ad: row, win }, cur, name)); } });
}

function overview(o, cur, model) {
  const { ad, adset, siblings = [], goal, goalCost } = o;
  const del = deliveryOf(ad.status);
  const enough = enoughData({ spend: ad.spend, days: ad.age }, goalCost);
  const head = h('div', { class: 'adp-h' },
    h('div', { class: 'adp-media' + (ad.thumb ? '' : ' none') }, ad.thumb ? h('img', { src: ad.thumb, alt: 'The ad: ' + (ad.name || '') }) : h('span', null, FORMAT[ad.mediaType] || 'Ad', h('small', null, 'Thumbnail not read yet'))),
    h('div', null,
      h('div', { class: 'adp-tags' }, del ? statusDot(del === 'Live' ? 'good' : 'quiet', del) : null, ad.mediaType ? pill('quiet', FORMAT[ad.mediaType] || ad.mediaType) : null,
        ad.age != null ? pill('quiet', 'Day ' + Math.round(ad.age)) : null, enough.words ? pill('quiet', enough.words) : null),
      h('p', { class: 'adp-path' }, [o.campaign && o.campaign.name, adset && adset.name].filter(Boolean).join(' › ')),
      h('p', { class: 'adp-note' }, 'Results by ' + model + '. Spend and delivery from Meta.')));
  const nums = h('dl', { class: 'adp-grid' },
    stat('Spend', f(ad.spend, 'money', cur), 'meta'),
    stat('Credited sales', f(ad.revenue, 'money', cur), o.model === 'platform' ? 'meta' : 'triple_whale'),
    stat('ROAS', f(ad.roas, 'ratio'), null, goal != null ? 'goal ' + numText(goal, 'ratio') : null),
    stat('Cost per sale', f(ad.cpa, 'money_precise', cur), null, goalCost != null ? 'goal ' + f(goalCost, 'money', cur) : null),
    stat('Purchases', f(ad.purchases, 'count'), o.model === 'platform' ? 'meta' : 'triple_whale'),
    stat("Meta's purchases", f(ad.platformPurchases, 'count'), 'meta', ad.platformRevenue != null ? f(ad.platformRevenue, 'money', cur) : null));
  const funnel = h('div', { class: 'fun' },
    funnelRow('Impressions', ad.impressions, null, ''),
    funnelRow('Link clicks', ad.clicks, rate(ad.clicks, ad.impressions), 'of impressions'),
    funnelRow('Landing page views', null, null, '', true),
    funnelRow('Adds to cart', ad.atc, rate(ad.atc, ad.clicks), 'of link clicks'),
    funnelRow('Checkouts', ad.checkouts, rate(ad.checkouts, ad.atc), 'of carts'),
    funnelRow('Purchases', ad.purchases, rate(ad.purchases, ad.checkouts), 'of checkouts'));
  const delivery = h('dl', { class: 'adp-grid' },
    stat('CPM', f(ad.cpm, 'money_precise', cur), 'meta'), stat('CTR (link)', f(ad.ctr, 'pct'), 'meta'), stat('Frequency', ad.frequency == null ? NONE : ad.frequency.toFixed(2), 'meta'),
    stat('Hook rate', f(ad.hook, 'pct'), 'meta'), stat('Hold rate', f(ad.hold, 'pct'), 'meta'), stat('Cost per click', f(ad.cpc, 'money_precise', cur), 'meta'));
  const role = roleOf(ad.firstClickRevenue, ad.lastClickRevenue);
  const clicks = h('dl', { class: 'adp-grid' },
    stat('First click', f(ad.firstClickRevenue, 'money', cur), 'triple_whale'), stat('Last click', f(ad.lastClickRevenue, 'money', cur), 'triple_whale'),
    stat('Role', role || NONE));
  const sibRows = siblings.slice().sort((a, b) => (b.spend || 0) - (a.spend || 0));
  const setSpend = adset && adset.spend;
  const sib = adset ? h('div', null,
    h('dl', { class: 'adp-grid' }, stat('Ad set spend', f(adset.spend, 'money', cur), 'meta'), stat('Ad set ROAS', f(adset.roas, 'ratio')), stat('This ad, share of set spend', setSpend ? fmtValue((ad.spend || 0) / setSpend, 'pct') : NONE)),
    sibRows.length > 1 ? h('div', { class: 'st-wrap' }, h('table', { class: 'st' },
      h('thead', null, h('tr', null, h('th', null, 'Ads in this set'), h('th', { class: 'r' }, 'Spend'), h('th', { class: 'r' }, 'Share'), h('th', { class: 'r' }, 'ROAS'), h('th', { class: 'r' }, 'Purchases'))),
      h('tbody', null, sibRows.map(s => {
        const name = s.id === ad.id ? h('b', null, s.name) : (() => { const b = h('button', { type: 'button', class: 'cell-link' }, s.name); b.addEventListener('click', () => o.onOpen && o.onOpen(s)); return b; })();
        return h('tr', null, h('td', null, name), h('td', { class: 'r' }, f(s.spend, 'money', cur)), h('td', { class: 'r' }, setSpend ? fmtValue((s.spend || 0) / setSpend, 'pct') : NONE), h('td', { class: 'r' }, f(s.roas, 'ratio')), h('td', { class: 'r' }, f(s.purchases, 'count')));
      })))) : null) : null;
  return h('div', { class: 'adp' }, head,
    h('section', null, h('h3', { class: 'adp-s' }, 'Numbers', h('small', null, o.win.dates)), nums),
    h('section', null, h('h3', { class: 'adp-s' }, 'Funnel', h('small', null, 'each rate on its own base')), funnel),
    h('section', null, h('h3', { class: 'adp-s' }, 'Delivery'), delivery),
    h('section', null, h('h3', { class: 'adp-s' }, 'First click and last click', h('small', null, 'Triple Whale')), clicks),
    sib ? h('section', null, h('h3', { class: 'adp-s' }, 'Ad set first', h('small', null, adset.name)), sib) : null,
    copySection(ad.creative),
    h('section', { class: 'nc-list' }, notConnected('Who saw it (age, gender, placement): not connected yet'), ad.creative ? null : notConnected('The copy and landing page as run: not connected yet'), notConnected("The set's audience and exclusions: not connected yet")),
    h('p', { class: 'adp-ro' }, 'Read only. Turning an ad off or changing a budget opens in the live app.'));
}

/** The copy and link as the ad runs, from the ad creative read. */
function copySection(c) {
  if (!c || !(c.headline || c.body || c.link)) return null;
  let host = null;
  try { host = c.link ? new URL(c.link).host + new URL(c.link).pathname.replace(/\/$/, '') : null; } catch { host = c.link; }
  return h('section', null, h('h3', { class: 'adp-s' }, 'Copy as it runs', h('small', null, 'Meta')),
    h('div', { class: 'adp-copy' }, c.headline ? h('b', null, c.headline) : null, c.body ? h('p', null, c.body) : null,
      host ? h('a', { href: c.link, target: '_blank', rel: 'noopener noreferrer' }, host) : null));
}

function daysTab(o, cur, model) {
  const box = h('div', { class: 'adp' }, skeleton('chart'));
  adDays(o.brand, o.ad.id, o.win, { model: o.model }).then(days => {
    if (!days.length) return swap(box, empty({ title: 'No days with spend in ' + o.win.dates }));
    const rows = days.map(d => ({ date: d.date, spend: d.spend, sales: d.revenue, roas: d.spend ? (d.revenue == null ? null : d.revenue / d.spend) : null }));
    swap(box, h('section', null, h('h3', { class: 'adp-s' }, 'Spend and credited sales by day', h('small', null, model)), fitChart(width => dailyChart({ days: rows, goal: o.goal, width, partial: !!o.win.partial }), 700)),
      h('div', { class: 'st-wrap' }, h('table', { class: 'st' }, h('thead', null, h('tr', null, h('th', null, 'Day'), h('th', { class: 'r' }, 'Spend'), h('th', { class: 'r' }, 'Credited sales'), h('th', { class: 'r' }, 'Purchases'))),
        h('tbody', null, days.slice().reverse().map(d => h('tr', null, h('td', null, d.date + (d.pending ? ' (sales not synced yet)' : '')), h('td', { class: 'r' }, f(d.spend, 'money', cur)), h('td', { class: 'r' }, f(d.revenue, 'money', cur)), h('td', { class: 'r' }, f(d.purchases, 'count'))))))));
  }, e => swap(box, errorState({ text: String((e && e.message) || e) })));
  return box;
}

function ordersTab(o, cur, model) {
  const box = h('div', { class: 'adp' });
  if (!o.ad.ordersRoute) { box.append(h('p', { class: 'adp-note' }, "Meta does not share the orders behind its own count. Pick a Triple Whale model to see the orders.")); return box; }
  box.append(skeleton('line', 6));
  ordersBehind(o.ad.ordersRoute).then(r => {
    if (r.state === 'error') return swap(box, errorState({ text: r.note || 'Could not read the orders' }));
    if (!r.orders.length) return swap(box, empty({ title: 'No orders credited to this row in ' + o.win.dates }));
    const listed = r.orders.reduce((t, x) => t + (x.total || 0), 0);
    const nNew = r.orders.filter(x => x.isNew).length;
    swap(box,
      h('dl', { class: 'adp-grid' }, stat('Orders', fmtValue(r.orders.length, 'count'), 'triple_whale'), stat('New customers', fmtValue(nNew, 'count')), stat('Returning', fmtValue(r.orders.length - nNew, 'count'))),
      h('p', { class: 'adp-note' }, (r.modelUsed ? 'Model used: ' + r.modelUsed + '. ' : 'Credited by ' + model + '. ') + (r.capped ? 'From the newest 300 touches. ' : '') +
        'Listed orders add to ' + f(listed, 'money_precise', cur) + '; the cell says ' + f(o.ad.revenue, 'money_precise', cur) + '.'),
      h('div', { class: 'st-wrap' }, h('table', { class: 'st' }, h('thead', null, h('tr', null, h('th', null, 'Order'), h('th', null, 'Date'), h('th', { class: 'r' }, 'Total'), h('th', null, 'Customer'), h('th', null, 'Clicked'))),
        h('tbody', null, r.orders.map(x => h('tr', null, h('td', null, x.id), h('td', null, x.date || ''), h('td', { class: 'r' }, f(x.total, 'money_precise', cur)), h('td', null, x.isNew ? 'New' : 'Returning'), h('td', null, x.clickDate || '')))))));
  }, e => swap(box, errorState({ text: String((e && e.message) || e) })));
  return box;
}
