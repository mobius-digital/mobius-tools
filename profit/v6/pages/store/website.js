/* Store > Website (route #/brand/<brand>/store/website, ?view=funnel|pages). Where visits go and how many buy:
   the tiles, the conversion funnel (Google Analytics event counts; the Triple Whale pixel when Analytics is missing,
   said so), conversion by day, devices, and the landing pages with the Meta ads that point at each one (spend and
   ROAS by the attribution model picked). A page's row opens its days and its ads. Read only.
   Reads: reads.js websiteRead, drillRead. */

import { h, numText, kpiTile, dataTable, empty, errorState, barList, sheet, adCard, segmented, skeleton, swap, addStyles, ic, gateChart } from '../../kit.js';
import { block, notConnected } from '../../kit/blocks.js';
import { lineArea, pointName } from '../../kit/ember.js';
import { crossNow, setQuery } from '../../kit/query.js';
import { withModel } from '../../sources.js';
import { GALLERY_CSS } from '../gallery/style.js';
import { websiteRead, drillRead } from './reads.js';
import { pageName, pageKind, viewOf } from './model.js';
import { storeStyles } from './style.js';
import { isV7 } from '../../look.js';
import { renderWebsiteV7 } from './website7.js';

const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;

function tiles(ctx, f) {
  const step = id => f.steps.find(s => s.id === id) || null;
  /* the raw Google Analytics clicks stay one hover away: visits is the number, clicks the note (2026-12-02) */
  const cartNote = c => (c && c.events != null && c.value != null ? numText(c.events, 'count') + ' add to cart clicks from ' + numText(c.value, 'count') + ' visits' : '');
  const s = step('sessions'), c = step('carts'), o = step('orders');
  const show = ctx.compare === 'previous' && f.hasPrev;
  const t = (key, label, value, prev, format, change, note = '') => {
    const ch = show ? change : null;
    return kpiTile({ key, label, logo: f.source && f.source.id, source: f.source, value, format, cur: ctx.brand.currency, better: 'up', state: value == null ? 'error' : 'ok', errorText: f.stateNote || 'Not read',
      change: ch, changeLabel: 'vs previous period', cmp: show && prev != null ? 'Previous period ' + numText(prev, format) : ' ', foot: note, sourceTip: note ? 'Google Analytics. ' + note : undefined });
  };
  const list = [t('sessions', 'Sessions', s && s.value, s && s.prev, 'count', s && s.change), t('conversion', 'Conversion rate', o && o.rate, o && o.prevRate, 'pct', o && o.rateChange),
    t('atc_rate', 'Add to cart rate', c && c.rate, c && c.prevRate, 'pct', c && c.rateChange, cartNote(c)), t('web_orders', 'Orders', o && o.value, o && o.prev, 'count', o && o.change)];
  return h('div', { class: 'st-tiles', style: { '--tc': '4' } }, list);
}

function funnelView(ctx, d) {
  const f = d.funnel, win = ctx.win, phone = isPhone();
  if (f.state === 'error') return [errorState({ title: 'Visits did not load', text: f.stateNote })];
  if (f.state !== 'ok') return [empty({ title: 'No visits read', text: f.stateNote, icon: 'plug' })];
  const src = f.via === 'google_analytics' ? 'Google Analytics, ' + (f.source && f.source.note ? String(f.source.note).toLowerCase() : 'event counts') : 'Triple Whale pixel';
  const cmp = ctx.compare === 'previous' && f.hasPrev;
  /* one base: every step and its previous period as a share of sessions (metrics.websiteFunnelFrom) */
  const rows = f.steps.map(st => ({ label: st.label, value: st.value, prev: cmp ? st.prev : null,
    note: st.id === 'sessions' ? (cmp && st.prev != null ? 'prev ' + numText(st.prev, 'count') : null)
      : numText(st.rate, 'pct') + ' of sessions' + (cmp && st.prevRate != null ? ', prev ' + numText(st.prevRate, 'pct') : '') }));
  const chart = gateChart('store-website-conversion-funnel', () => barList({ rows, format: 'count', label: 'Conversion funnel', prevLabel: 'Previous period' }));
  const out = [block({ title: 'Conversion funnel', range: win.dates + ' · each step as a share of sessions' + (cmp ? ' · dashed tick: previous period' : ''), source: src }, chart ? chart.el : null,
    f.via === 'pixel' ? h('p', { class: 'st-foot' }, f.source.note + '.') : null)];
  if (f.days.length > 1) {
    const prev = cmp && f.prevDays.length === f.days.length ? f.prevDays.map(p => ({ label: p.date, value: p.rate })) : null;
    const line = gateChart('store-website-conversion-by-day', () => lineArea({ series: f.days.map(p => ({ label: p.date, value: p.rate })), compare: prev, compareLabel: 'Previous period', seriesLabel: win.dates, format: 'pct', width: phone ? 420 : 920, height: phone ? 200 : 240,
        tick: p => pointName(p.label), tipLabel: p => pointName(p.label), title: 'Conversion by day' }));
    if (line) out.push(block({ title: 'Conversion by day', range: win.dates + ' · orders / sessions', source: 'Google Analytics' }, line));
  }
  if (f.devices.length) {
    out.push(block({ title: 'Devices', range: win.dates, source: 'Google Analytics', flush: true },
      dataTable({ id: 'store.website.devices', label: 'Devices', chooser: false, views: false, rows: f.devices.map(r => ({ ...r, name: r.label })), sort: { by: 'sessions', dir: 'desc' },
        columns: [{ id: 'name', label: 'Device', format: 'text', pinned: true }, { id: 'sessions', label: 'Sessions', format: 'count' }, { id: 'orders', label: 'Orders', format: 'count' },
          { id: 'conversion', label: 'Conversion', format: 'pct' }, { id: 'atcRate', label: 'Add to cart rate', format: 'pct' }] }).el));
  }
  return out;
}

const thumbs = ads => h('span', { class: 'st-thumbs', 'aria-hidden': 'true' }, ads.slice(0, 3).map(a => h('i', null, a.thumb ? h('img', { src: a.thumb, alt: '', loading: 'lazy' }) : ic(a.mediaType === 'video' ? 'video' : 'image'))));

function openPage(ctx, d, r) {
  const cur = ctx.brand.currency, L = d.landing;
  const kv = (k, v) => h('div', null, h('small', null, k), h('b', null, v));
  const pc = (v) => (v == null ? 'No data' : numText(v, 'pct'));
  const daysBox = h('div', null, skeleton('chart'));
  sheet({ title: pageName(r), sub: r.page, body: h('div', { class: 'st-sheet' },
    h('div', { class: 'st-kv' }, kv('Sessions', r.sessions != null ? numText(r.sessions, 'count') : 'No data'), kv('Conversion', pc(r.conversion)), kv('Add to cart rate', pc(r.atcRate)), kv('Bounce', pc(r.bounce)),
      kv('Page sales', r.pageSales != null ? numText(r.pageSales, 'money', { cur }) : 'No data'), kv('Meta spend', r.adSpend != null ? numText(r.adSpend, 'money', { cur }) : L.adsState === 'error' ? 'Did not load' : 'No ads'),
      kv(withModel('ROAS', L.model, 'meta'), r.roas != null ? numText(r.roas, 'ratio') : 'No data')),
    h('h4', { class: 'st-h4' }, 'Sessions by day'), daysBox,
    h('h4', { class: 'st-h4' }, r.ads.length ? `Ads pointing here (${r.ads.length})` : 'No Meta ad points here'),
    r.ads.length ? h('div', { class: 'st-ads' }, r.ads.map(a => adCard(a, { size: 'md', metrics: ['spend', 'roas'], mode: 'data' }))) : null) });
  drillRead(ctx.brand, ctx.win, d.ga, r).then(x => {
    const days = (x && x.days) || [];
    swap(daysBox, days.length > 1 ? lineArea({ series: days.map(p => ({ label: p.date, value: p.sessions })), format: 'count', width: 560, height: 180, tick: p => pointName(p.label), tipLabel: p => pointName(p.label), title: 'Sessions by day, ' + pageName(r) })
      : h('p', { class: 'st-foot' }, r.gaPage ? 'No day by day numbers for this page in these dates.' : 'This page is not in Google Analytics landing pages for these dates.'));
  }).catch(() => swap(daysBox, h('p', { class: 'st-foot' }, 'The days did not load.')));
}

function pagesView(ctx, d) {
  const L = d.landing, cur = ctx.brand.currency;
  if (!L.rows.length && L.state === 'error') return [errorState({ title: 'Landing pages did not load', text: [L.gaNote, L.adsNote].filter(Boolean).join('. ') })];
  if (!L.rows.length) return [empty({ title: L.gaNote || 'No landing pages in these dates', text: L.stateNote || 'Pick a longer range at the top.', icon: 'plug' })];
  const roasLabel = withModel('ROAS', L.model, 'meta');
  const columns = [
    { id: 'name', label: 'Page', format: 'text', pinned: true, value: r => r.page, cell: r => h('span', null, pageName(r), h('small', { class: 'muted', style: { display: 'block' } }, r.outside ? r.page : pageKind(r.page) + ' · ' + r.page)) },
    { id: 'sessions', label: 'Sessions', format: 'count', source: 'google_analytics' },
    { id: 'conversion', label: 'Conversion', format: 'pct', source: 'google_analytics' },
    { id: 'atcRate', label: 'Add to cart rate', format: 'pct', source: 'google_analytics' },
    { id: 'bounce', label: 'Bounce', format: 'pct', source: 'google_analytics' },
    { id: 'pageSales', label: 'Page sales', format: 'money', source: 'google_analytics' },
    { id: 'adCount', label: 'Ads pointing here', format: 'count', source: 'meta', cell: r => (r.adCount ? h('span', null, h('span', { class: 'num' }, numText(r.adCount, 'count')), thumbs(r.ads)) : '') },
    { id: 'adSpend', label: 'Meta spend', format: 'money', source: 'meta' },
    { id: 'roas', label: roasLabel, format: 'ratio', source: L.modelSource },
  ];
  const t = dataTable({ id: 'store.website.pages', label: 'Landing pages', columns, rows: L.rows.map(r => ({ ...r, id: r.page })), currency: cur, wrapNames: true, onRow: r => openPage(ctx, d, r) });
  return [block({ title: 'Landing pages', range: ctx.win.dates + ' · ' + L.rows.length + ' pages · ' + roasLabel, source: 'Google Analytics, Meta', flush: true }, t.el,
    L.adsState === 'error' ? h('p', { class: 'st-foot', style: { padding: '0 16px 12px' } }, L.adsNote + '. Pages show their Analytics numbers only.')
      : h('p', { class: 'st-foot', style: { padding: '0 16px 12px' } }, 'Spend on ads whose link was not read: ', h('b', null, numText(L.unreadSpend, 'money', { cur })),
        L.unread ? ` (${L.unread} ad${L.unread === 1 ? '' : 's'})` : '', L.gaState !== 'ok' ? '. ' + L.gaNote + ', so pages show their ads only.' : '.'))];
}

export default {
  title: 'Website',
  controls: ['range', 'compare', 'attribution'],
  async load(ctx) {
    if (!ctx.brand) return { agency: true };
    return websiteRead(ctx.brand, ctx.win, { model: ctx.attribution });
  },
  render(el, ctx, d) {
    storeStyles(); addStyles('gallery-v6', GALLERY_CSS);
    const f = d.funnel;
    ctx.setHead({ title: 'Website', asOf: f ? f.asOf : null, sources: f && f.source ? [{ id: f.source.id, name: f.source.name, asOf: f.asOf ? Date.parse(f.asOf) : null, state: f.state === 'ok' ? 'ok' : 'error' }] : [] });
    if (d.agency) { el.append(empty({ title: 'Pick a brand', text: 'Store pages read one brand at a time. Pick one at the top.' })); return; }
    /* the new look: one page with no view picker (website7.js), sharing this look's tiles */
    if (isV7()) { renderWebsiteV7(el, ctx, d, { tiles: () => tiles(ctx, f) }); return; }
    let view = viewOf(crossNow().view);
    const body = h('div', { class: 'st' });
    const segFor = () => segmented([{ id: 'funnel', label: 'Funnel' }, { id: 'pages', label: 'Landing pages' }], view, id => { view = id; setQuery({ view: id }); draw(); }, { label: 'Website view', size: 'sm' });
    let seg = segFor();
    const draw = () => swap(body, ...(view === 'pages' ? pagesView(ctx, d) : funnelView(ctx, d)));
    draw();
    /* a hash-only change of ?view= (Back, a pasted link) switches the view in place */
    if (this.offQuery) this.offQuery();
    const onQ = () => { const v = viewOf(crossNow().view); if (v !== view && body.isConnected) { view = v; seg.replaceWith(seg = segFor()); draw(); } };
    window.addEventListener('lx:query', onQ);
    this.offQuery = () => window.removeEventListener('lx:query', onQ);
    el.append(h('div', { class: 'st' }, f.state === 'ok' ? tiles(ctx, f) : null, f.via === 'pixel' ? notConnected(f.gaNote + '. Visits come from the Triple Whale pixel') : null,
      h('div', { class: 'st-seg' }, seg), body));
  },
  cleanup() { if (this.offQuery) { this.offQuery(); this.offQuery = null; } },
};
