/* Store > Website on the v7 design system (profit/DESIGN.md, kit/V7-PARTS.md). Drawn by website.js render() when
   html[data-look="v7"] is on; the old look never runs a line of it. Cole's Dec 1 walk: "unclear purpose. Funnel line on
   bars unexplained. Wants to view the landing page itself. Views/columns pickers weird." The funnel moved to its own
   page (Store > Funnel, Cole 12-04); this page answers "where do visits land, and which pages sell".

   Top to bottom:
     tiles     the one tile row: sessions, conversion, add to cart rate, orders (Google Analytics, else the pixel)
     by day    conversion by day (bucketed by the range: day, week, month) against the period before, with a table
     devices   conversion by device as ranked bars, with a table
     pages     the landing pages as ranked bars by sessions, with every page in the table view; a page opens its sheet:
               the page's picture and title (worker /api/page-card reads its og:image, since stores refuse a frame),
               "Open the page", its numbers, sessions by day, and the Meta ads pointing at it
   Numbers: websiteRead (metrics.js); nothing is worked out here beyond buckets. */

import { h } from '../../kit/v7-dom.js';
import { card, tile, rankBars, lineChart, table7, withTable, stateBox, sheet7, well, rise, skeleton7 } from '../../kit/v7.js';
import { withModel } from '../../sources.js';
import { drillRead, pageCard } from './reads.js';
import { pageName, pageKind, websiteSentence, pageUrl } from './model.js';
import { okN, money, count, pct, ratio, srcKey, changeChip, grainOf, grainWord, bucketName } from './v7parts.js';
import { bucketRatio, bucketize } from '../../kit/grain.js';
import { addStore7Css } from './style7.js';

const visits = v => (okN(v) ? count(v) : 'No visits');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayName = d => (d && /^\d{4}-\d\d-\d\d/.test(d) ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : d || '');
const rateTxt = v => (okN(v) ? pct(v) : 'No visits');

/** The four tiles. Changes show only with the compare on and a period before to read. */
export function websiteTiles(ctx, f) {
  const st = id => f.steps.find(s => s.id === id) || null;
  const s = st('sessions'), c = st('carts'), o = st('orders');
  const cmp = ctx.compare && ctx.compare !== 'none' && f.hasPrev;
  const src = srcKey(f.source) || (f.via === 'pixel' ? 'tw' : 'google');
  const sub = (d, extra) => (cmp && okN(d) ? changeChip(d, ctx.compare) : extra ? h('div', { class: 'l7-wn' }, extra) : null);
  return [
    tile({ label: 'Sessions', value: s && s.value, fmt: count, src, sub: sub(s && s.change) }),
    tile({ label: 'Conversion rate', value: o && o.rate, fmt: pct, src, sub: sub(o && o.rateChange, 'Orders per session') }),
    tile({ label: 'Add to cart rate', value: c && c.rate, fmt: pct, src, sub: sub(c && c.rateChange, c && okN(c.events) ? count(c.events) + ' add to cart clicks' : 'Sessions with an add to cart') }),
    tile({ label: 'Orders', value: o && o.value, fmt: count, src, sub: sub(o && o.change) }),
  ];
}

function byDayCard(ctx, f) {
  if (!f.days || f.days.length < 2) return null;
  const win = ctx.win, g = grainOf(win.days);
  const pts = k => p => ({ date: p.date, value: p[k] });
  const bk = bucketRatio(f.days.map(pts('orders')), f.days.map(pts('sessions')), g, { from: win.from, to: win.to });
  const sess = bucketize(f.days.map(pts('sessions')), g, { from: win.from, to: win.to });
  const prevOk = ctx.compare && ctx.compare !== 'none' && f.prevDays && f.prevDays.length;
  const pb = prevOk ? bucketRatio(f.prevDays.map(pts('orders')), f.prevDays.map(pts('sessions')), g, { from: f.prevDays[0].date, to: f.prevDays[f.prevDays.length - 1].date }) : null;
  const cur = bk.map(b => ({ label: bucketName(b, g), value: okN(b.value) ? +b.value : null }));
  const prev = pb ? bk.map((_, i) => ({ label: pb[i] ? bucketName(pb[i], g) : '', value: pb[i] && okN(pb[i].value) ? +pb[i].value : null })) : [];
  const best = cur.reduce((a, p, i) => (okN(p.value) && (a < 0 || p.value > cur[a].value) ? i : a), -1);
  const c = card({ title: 'Conversion by ' + grainWord(g), win: win.dates + ' · orders per session',
    answer: best >= 0 ? 'Best ' + grainWord(g) + ': ' + cur[best].label + ' at ' + pct(cur[best].value) + '.' : null });
  const chart = lineChart({ cur, prev: prev.some(p => okN(p.value)) ? prev : [], fmt: pct, axis: pct, from: cur[0].label, to: cur[cur.length - 1].label, legend: [win.dates, prev.length ? 'Period before' : ''] });
  c.append(withTable(chart, { cols: [{ key: 'label', label: g === 'day' ? 'Day' : g === 'week' ? 'Week' : 'Month', sort: false },
    { key: 'sessions', label: 'Sessions', num: true, fmt: visits }, { key: 'orders', label: 'Orders', num: true, fmt: count }, { key: 'value', label: 'Conversion', num: true, fmt: rateTxt, keep: true },
    prev.length ? { key: 'prev', label: 'Period before', num: true, fmt: rateTxt } : null].filter(Boolean),
    rows: bk.map((b, i) => ({ label: cur[i].label, sessions: sess[i] ? sess[i].value : null, orders: b.num, value: b.value, prev: prev[i] ? prev[i].value : null })) }));
  return c;
}

function devicesCard(ctx, f) {
  const list = (f.devices || []).filter(d => okN(d.sessions)).sort((a, b) => (b.sessions || 0) - (a.sessions || 0));
  if (!list.length) return null;
  const byConv = [...list].filter(d => okN(d.conversion)).sort((a, b) => b.conversion - a.conversion);
  const c = card({ title: 'Conversion by device', win: ctx.win.dates, answer: byConv[0] ? byConv[0].label + ' converts best, at ' + pct(byConv[0].conversion) + (byConv.length > 1 ? '; ' + byConv[byConv.length - 1].label.toLowerCase() + ' at ' + pct(byConv[byConv.length - 1].conversion) : '') + '.' : null });
  const bars = rankBars({ label: 'Conversion by device', rows: byConv.map(d => ({ label: d.label, sub: count(d.sessions) + ' sessions · ' + (okN(d.orders) ? count(d.orders) : '0') + ' orders',
    value: d.conversion, valueText: pct(d.conversion), tip: { t: d.label, v: pct(d.conversion) + ' conversion', s: count(d.sessions) + ' sessions · add to cart ' + rateTxt(d.atcRate) } })) });
  c.append(withTable(bars, { cols: [{ key: 'label', label: 'Device' }, { key: 'sessions', label: 'Sessions', num: true, fmt: visits, keep: true }, { key: 'orders', label: 'Orders', num: true, fmt: count },
    { key: 'conversion', label: 'Conversion', num: true, fmt: rateTxt, keep: true }, { key: 'atcRate', label: 'Add to cart rate', num: true, fmt: rateTxt }], rows: list, sortKey: 'sessions' }));
  return c;
}

/** The page's preview: its picture and title from the worker (stores refuse to be framed), or the address alone. */
function previewBox(ctx, url, r) {
  const box = h('div', { class: 'st7-prev' });
  /* the sheet's own title is the page name: the preview names the page only when the store calls it something else */
  const text = (title, site) => h('div', null, title && title.trim().toLowerCase() !== pageName(r).trim().toLowerCase() ? h('h4', null, title) : null, h('p', null, url || r.page), site ? h('p', null, site) : null,
    url ? h('a', { class: 'st7-link', href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Open the page') : h('p', null, 'The store address is not known yet, so the page cannot open from here.'));
  box.style.gridTemplateColumns = 'minmax(0, 1fr)';
  box.append(text());
  if (!url) return box;
  pageCard(url).then(p => {
    if (!p || (!p.image && !p.title)) return;
    const img = p.image ? h('img', { src: p.image, alt: 'Preview of ' + (p.title || pageName(r)), loading: 'lazy', referrerpolicy: 'no-referrer' }) : null;
    if (img) img.addEventListener('error', () => img.remove());
    box.replaceChildren(...[img, text(p.title, p.site)].filter(Boolean));
    if (img) box.style.gridTemplateColumns = '';
  }).catch(() => {});
  return box;
}

/** A landing page's sheet: the page itself first, then its numbers, its days and the ads pointing at it. */
export function openPage7(ctx, d, r) {
  const L = d.landing, url = pageUrl(L, r), roasLabel = withModel('ROAS', L.model, 'meta');
  const kv = [
    ['Sessions', visits(r.sessions)], ['Conversion', rateTxt(r.conversion)], ['Add to cart rate', rateTxt(r.atcRate)], ['Bounce', rateTxt(r.bounce)],
    ['Page sales', okN(r.pageSales) ? money(r.pageSales) : 'No sales'],
    ['Meta spend', okN(r.adSpend) ? money(r.adSpend) : L.adsState === 'error' ? 'Did not load' : 'No spend'],
    [roasLabel, okN(r.roas) ? ratio(r.roas) : okN(r.adSpend) ? 'No sales' : 'No spend'],
  ];
  const daysBox = h('div', null);
  const body = h('div', { class: 'st7-sheet' }, previewBox(ctx, url, r),
    h('h3', { class: 'st7-h3' }, 'Its numbers, ' + ctx.win.dates), well('l7-kv', kv.map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v)))),
    h('h3', { class: 'st7-h3' }, 'Sessions by day'), daysBox,
    h('h3', { class: 'st7-h3' }, r.ads.length ? 'Meta ads pointing here (' + r.ads.length + ')' : 'No Meta ad points here'),
    r.ads.length ? table7({ density: 'compact', sortKey: 'spend', cols: [{ key: 'name', label: 'Ad' }, { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true },
      { key: 'roas', label: roasLabel, num: true, fmt: v => (okN(v) ? ratio(v) : 'No sales'), keep: true }], rows: r.ads }) : null);
  sheet7({ title: pageName(r), body, wide: true });
  const t = setTimeout(() => daysBox.replaceChildren(skeleton7('line')), 300);
  drillRead(ctx.brand, ctx.win, d.ga, r).then(x => {
    clearTimeout(t);
    const days = (x && x.days) || [];
    if (days.length < 2) { daysBox.replaceChildren(h('p', { class: 'st7-note' }, r.gaPage ? 'No day by day numbers for this page in these dates.' : 'This page is not in the Google Analytics landing pages for these dates.')); return; }
    const cur = days.map(p => ({ label: dayName(p.date), value: okN(p.sessions) ? +p.sessions : null }));
    daysBox.replaceChildren(withTable(lineChart({ cur, prev: [], fmt: count, axis: count, from: cur[0].label, to: cur[cur.length - 1].label, legend: ['Sessions', ''] }),
      { cols: [{ key: 'date', label: 'Day', sort: false, fmt: dayName }, { key: 'sessions', label: 'Sessions', num: true, fmt: visits, keep: true }, { key: 'orders', label: 'Orders', num: true, fmt: count, keep: true }], rows: days }));
  }).catch(() => { clearTimeout(t); daysBox.replaceChildren(stateBox({ kind: 'error', title: 'The days did not load', text: 'Open the page again to retry.' })); });
  return { url };
}

function pagesCard(ctx, d) {
  const L = d.landing;
  if (!L.rows.length) {
    const e = card({ title: 'Where visits land', win: ctx.win.dates });
    e.append(stateBox(L.state === 'error' ? { kind: 'error', title: 'Landing pages did not load', text: [L.gaNote, L.adsNote].filter(Boolean).join('. ') }
      : { kind: 'empty', title: L.gaNote || 'No landing pages in these dates', text: L.stateNote || 'Pick a longer range at the top.' }));
    return e;
  }
  const open = r => openPage7(ctx, d, r);
  const roasLabel = withModel('ROAS', L.model, 'meta');
  const rows = L.rows.map(r => ({ ...r, name: pageName(r) }));
  const top = rows.filter(r => okN(r.sessions)).sort((a, b) => b.sessions - a.sessions).slice(0, 8);
  const lead = top[0];
  const c = card({ title: 'Where visits land', win: ctx.win.dates + ' · ' + rows.length + ' pages · press a page to see it',
    answer: lead ? lead.name + ' takes the most visits' + (okN(lead.conversion) ? ' and converts at ' + pct(lead.conversion) : '') + '.' : null });
  const bars = top.length ? rankBars({ label: 'Landing pages by sessions', onPick: x => open(x.r), rows: top.map(r => ({ r, label: r.name, sub: pageKind(r.page) + ' · ' + rateTxt(r.conversion) + ' conversion',
    value: r.sessions, valueText: count(r.sessions), tip: { t: r.name, v: count(r.sessions) + ' sessions', s: [rateTxt(r.conversion) + ' conversion', okN(r.adSpend) ? 'Meta ' + money(r.adSpend) : null, 'Press to open'].filter(Boolean).join(' · ') } })) }) : null;
  const cols = [{ key: 'name', label: 'Page' }, { key: 'sessions', label: 'Sessions', num: true, fmt: visits, keep: true }, { key: 'conversion', label: 'Conversion', num: true, fmt: rateTxt, keep: true },
    { key: 'atcRate', label: 'Add to cart rate', num: true, fmt: rateTxt }, { key: 'adSpend', label: 'Meta spend', num: true, fmt: v => (okN(v) ? money(v) : L.adsState === 'error' ? 'Did not load' : 'No spend') },
    { key: 'roas', label: roasLabel, num: true, fmt: (v, r) => (okN(v) ? ratio(v) : okN(r.adSpend) ? 'No sales' : '') }];
  c.append(bars ? withTable(bars, { cols, rows, sortKey: 'sessions', onRow: open }) : table7({ density: 'compact', cols, rows, sortKey: 'adSpend', onRow: open }));
  if (L.adsState === 'error') c.append(h('p', { class: 'st7-note' }, L.adsNote + '. Pages show their Analytics numbers only.'));
  else if (okN(L.unreadSpend) && L.unreadSpend > 0) c.append(h('p', { class: 'st7-note' }, money(L.unreadSpend) + ' of Meta spend is on ads whose link was not read' + (L.unread ? ` (${L.unread} ad${L.unread === 1 ? '' : 's'})` : '') + '.'));
  return c;
}

/** renderWebsiteV7(el, ctx, d): the whole page. */
export function renderWebsiteV7(el, ctx, d) {
  addStore7Css();
  const f = d.funnel;
  const page = h('div', { class: 'l7 st7' });
  const say = websiteSentence(f, { pct });
  if (say) page.append(h('p', { class: 'st7-say' }, say));
  const cards = h('div', { class: 'l7-rows' });
  if (f.state === 'ok') {
    const t = websiteTiles(ctx, f);
    page.append(rise(h('div', { class: 'st7-tiles', style: '--n:' + t.length }, t), 0));
    if (f.via === 'pixel') page.append(h('p', { class: 'st7-note' }, f.source.note + '.'));
    page.append(h('p', { class: 'st7-goto' }, 'Where visits drop before buying is on ', h('a', { href: '#/brand/' + encodeURIComponent(ctx.brand.id) + '/store/funnel' }, 'Funnel'), '.'));
    [byDayCard(ctx, f), devicesCard(ctx, f)].filter(Boolean).forEach(x => cards.append(x));
  } else cards.append(stateBox(f.state === 'error' ? { kind: 'error', title: 'Visits did not load', text: f.stateNote } : { kind: 'empty', title: 'No visits read', text: f.stateNote }));
  cards.append(pagesCard(ctx, d));
  page.append(cards);
  el.append(page);
}
