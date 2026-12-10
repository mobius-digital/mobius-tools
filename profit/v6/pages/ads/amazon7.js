/* Ads > Amazon in the new look (audit 2026-12-06, findings 24 and 46). The tab shows when the brand spent or sold on
   Amazon (menu.js platformTabs). One tile row: Amazon ad spend (Triple Whale), Amazon sales (Triple Whale's Amazon
   sales), Amazon ad sales (Amazon's own count, named so) and TACOS (ad spend over Amazon sales). The Store MER tag
   reads the brand's "Sales channels that count in MER" (Brand settings, metrics.js merChannelsFor, Cole 12-07),
   never fixed text. Nothing to
   show = the same empty state as TikTok, with "Open Brand settings". No Share button. Read only. */

import { h } from '../../kit.js';
import { card, tile, stateBox } from '../../kit/v7.js';
import { includeChannels, salesChannels } from '../../metrics.js';
import { load } from '../../reads.js';
import { root, moneyOf, okN, div, pct, winText } from './ads7.js';

/** The Store MER tag's words: the brand's MER channels (Brand settings) decide both Amazon ad spend and Amazon sales.
    Pure. included: the page read's amazonInMer (other-view.js loadAmazon). */
export function merTag(included = includeChannels().includes('amazon')) {
  return included ? 'In Store MER (counted in Brand settings)' : 'Not in Store MER (not counted in Brand settings)';
}

/** Amazon's own sales from its ads (hub/paid all, the amazon row's revenue: Amazon's count passed through Triple Whale). */
export async function loadAmazon7(ctx, base) {
  const b = ctx.brand, win = ctx.win;
  const q = `act=${encodeURIComponent(b.id)}&from=${win.from}&to=${win.to}`;
  const [paid, ch] = await Promise.all([
    load(`/api/hub/paid?platform=all&${q}&model=lastPlatformClick`, 'profit', { maxAge: 5 * 60e3 }).catch(() => ({})),
    salesChannels(b, win).catch(() => null)]);
  const row = paid.data && Array.isArray(paid.data.brands) ? (paid.data.brands.find(x => !x.act_id || x.act_id === b.id) || {}).rows || [] : [];
  const amz = row.find(r => r && r.id === 'amazon') || null;
  const sales = ch && Array.isArray(ch.rows) ? ch.rows.find(r => r.id === 'amazon') || null : null;
  return { ...base, adSales: amz && okN(amz.revenue) ? +amz.revenue : null, amzSales: sales && okN(sales.sales) ? +sales.sales : null,
    amzOrders: sales && okN(sales.orders) ? +sales.orders : null, salesState: ch ? ch.state : 'error' };
}

export function renderAmazon7(el, ctx, d) {
  const brand = ctx.brand, win = ctx.win, cur = brand.currency || 'USD';
  const money = moneyOf(cur), page = root('l7-a7');
  el.append(page);
  const spend = d.row && okN(d.row.value) ? +d.row.value : null;
  const settings = () => { location.hash = '#/brand/' + encodeURIComponent(brand.slug || brand.id) + '/settings/index'; };
  if (!(spend > 0) && !(d.amzSales > 0) && !(d.adSales > 0)) {
    const nc = card({ title: 'No Amazon numbers for ' + win.dates, sub: 'Amazon ad spend and sales, once they come through Triple Whale.', answer: 'Amazon ad spend and Amazon sales come through Triple Whale. Neither came through for these dates.' });
    nc.append(stateBox({ kind: 'empty', title: 'Connect Amazon for ' + brand.name, text: 'Connect Amazon to Triple Whale, then check the brand in Brand settings.', action: 'Open Brand settings', onAction: settings }));
    page.append(nc);
    return;
  }
  ctx.setHead({ title: 'Ads', asOf: d.all && d.all.asOf, sources: [{ id: 'amazon', name: 'Amazon (through Triple Whale)', asOf: d.all && d.all.asOf ? Date.parse(d.all.asOf) : null, state: d.all ? d.all.state : 'ok' }] });
  const tacos = div(spend, d.amzSales);
  const c = card({ title: 'Amazon', win: winText(win), sub: 'Amazon ad spend against Amazon sales, all from Triple Whale.', head: h('span', { class: 'ads-tag' }, merTag(d.amazonInMer != null ? d.amazonInMer : undefined)) });
  c.append(h('div', { class: 'l7-quad', role: 'group', 'aria-label': 'Amazon totals' },
    tile({ label: 'Amazon ad spend', value: spend, fmt: money, src: 'amazon', sub: h('div', { class: 'l7-wn' }, 'Read through Triple Whale') }),
    tile({ label: 'Amazon sales', value: d.amzSales, fmt: money, text: okN(d.amzSales) ? null : 'Not read', src: 'tw', sub: h('div', { class: 'l7-wn' }, okN(d.amzOrders) ? Math.round(d.amzOrders) + ' orders, Triple Whale' : 'Triple Whale has no Amazon sales for these dates') }),
    tile({ label: 'Amazon ad sales', value: d.adSales, fmt: money, text: okN(d.adSales) ? null : 'Not read', src: 'amazon', sub: h('div', { class: 'l7-wn' }, 'Amazon’s own count, not Triple Whale') }),
    tile({ label: 'TACOS', value: tacos, fmt: pct, text: okN(tacos) ? null : 'Not read', sub: h('div', { class: 'l7-wn' }, 'Ad spend over Amazon sales') })));
  page.append(c);
  page.append(h('p', { class: 'l7-note' }, 'Not connected yet: the Amazon Ads API (campaigns, search terms, ACoS per campaign).'));
}
