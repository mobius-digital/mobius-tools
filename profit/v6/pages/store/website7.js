/* Store > Website on the v7 design system (profit/DESIGN.md, kit/V7-PARTS.md). Drawn by website.js render() when
   html[data-look="v7"] is on; the old look never runs a line of it. Cole's Dec 1 walk: "unclear purpose. Funnel line on
   bars unexplained. Wants to view the landing page itself. Views/columns pickers weird." The funnel moved to its own
   page (Store > Funnel, Cole 12-04); this page answers "which pages turn visits into orders".

   Top to bottom:
     tiles     the one tile row: sessions, conversion, add to cart rate, orders, from the store read (the same source as
               Store > Sales: Triple Whale pixel sessions, Shopify orders); GA4 only when the store read has no sessions
     pages     Which pages convert: pages with enough visits ranked by conversion (above or below the site as a chip),
               every page in the table view; the pressed page opens beside the list on desktop (a sheet on tablet and
               phone): its picture and title (worker /api/page-card reads its og:image, stores refuse a frame), "Open the
               page", its numbers, sessions by day, and the Meta ads pointing at it. Devices and by-day are on Funnel.
   Numbers: websiteRead (metrics.js); nothing is worked out here beyond buckets. */

import { h } from '../../kit/v7-dom.js';
import { card, tile, rankBars, lineChart, table7, withTable, stateBox, stateChip, sheet7, well, rise, skeleton7 } from '../../kit/v7.js';
import { withModel } from '../../sources.js';
import { drillRead, pageCard } from './reads.js';
import { pageName, pageKind, websiteSentence, pageUrl } from './model.js';
import { okN, money, count, pct, ratio, srcKey, cmpWords } from './v7parts.js';
import { addStore7Css, storeAsk } from './style7.js';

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
  /* a change is plain signed text (pills are for goal state only) */
  const sub = (d, extra) => (cmp && okN(d) ? h('div', { class: 'l7-wn st7-delta' }, (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(Math.round(d * 100)) + '% ' + cmpWords(ctx.compare)) : extra ? h('div', { class: 'l7-wn' }, extra) : null);
  return [
    tile({ label: 'Sessions', value: s && s.value, fmt: count, src, sub: sub(s && s.change) }),
    tile({ label: 'Conversion rate', value: o && o.rate, fmt: pct, src, sub: sub(o && o.rateChange, 'Orders per session') }),
    tile({ label: 'Add to cart rate', value: c && c.rate, fmt: pct, src, sub: sub(c && c.rateChange, c && okN(c.events) ? count(c.events) + ' add to cart clicks' : 'Sessions with an add to cart') }),
    tile({ label: 'Orders', value: o && o.value, fmt: count, src, sub: sub(o && o.change) }),
  ];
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

/** The Meta spend on no page, said for what it is (audit B-23 review): ads Meta answered for with no website link, and
    ads whose creative read never answered, each with its own spend. -> [sentence] */
export function unplacedNotes(L) {
  const ads = n => n + (n === 1 ? ' ad' : ' ads');
  const out = [];
  if (okN(L.noLinkSpend) && L.noLinkSpend > 0) out.push('Not on any page: ' + money(L.noLinkSpend) + ' of Meta spend on ' + ads(L.noLink) + ' with no website link in Meta (catalog, lead form or partnership ads).');
  if (okN(L.notReadSpend) && L.notReadSpend > 0) out.push('Not read yet: ' + money(L.notReadSpend) + ' of Meta spend on ' + ads(L.notRead) + ' whose link Meta has not sent yet. Links are asked for again after 6 hours.');
  return out;
}

/** A page's numbers as label/value pairs (audit B-23). The page's own visits and sales are Google Analytics (GA4) and
    say so; the Meta line is ONE sales number with its ROAS beside it: "$3,958 credited on $2,356, 1.68x", the sales
    the attribution model credits to the ads pointing here, never GA4's page sales under a Meta ROAS. */
export function pageKv(L, r, roasLabel = 'ROAS') {
  const credited = (r.ads || []).reduce((t, a) => t + (okN(a.revenue) ? +a.revenue : 0), 0);
  const metaLine = okN(r.adSpend) && +r.adSpend > 0
    ? (okN(r.roas) && +r.roas > 0 ? money(credited) + ' credited on ' + money(r.adSpend) + ', ' + ratio(r.roas) : money(r.adSpend) + ' spent, no sales credited')
    : L.adsState === 'error' ? 'Did not load' : 'No spend';
  return [
    ['Sessions (GA4)', visits(r.sessions)], ['Conversion (GA4)', rateTxt(r.conversion)], ['Add to cart rate (GA4)', rateTxt(r.atcRate)], ['Bounce (GA4)', rateTxt(r.bounce)],
    ['Page sales (GA4)', okN(r.pageSales) ? money(r.pageSales) : 'No sales'],
    ['Meta ads to this page, ' + roasLabel, metaLine],
  ];
}

/** A landing page's numbers: the page itself first, then its numbers, its days and the ads pointing at it. Used by the
    open-page panel beside the list (desktop) and by the sheet (tablet and phone). */
function pageBody(ctx, d, r) {
  const L = d.landing, url = pageUrl(L, r), roasLabel = withModel('ROAS', L.model, 'meta');
  const kv = pageKv(L, r, roasLabel);
  const daysBox = h('div', null);
  const body = h('div', { class: 'st7-sheet' }, previewBox(ctx, url, r),
    h('h3', { class: 'st7-h3' }, 'Its numbers, ' + ctx.win.dates), well('l7-kv', kv.map(([k, v]) => h('div', null, h('span', null, k), h('b', null, v)))),
    h('h3', { class: 'st7-h3 gap' }, 'Sessions by day (GA4)'), daysBox,
    h('h3', { class: 'st7-h3' }, r.ads.length ? 'Meta ads pointing here (' + r.ads.length + ')' : 'No Meta ad points here'),
    r.ads.length ? table7({ density: 'compact', sortKey: 'spend', cols: [{ key: 'name', label: 'Ad' }, { key: 'spend', label: 'Spend', num: true, fmt: money, keep: true },
      { key: 'roas', label: roasLabel, num: true, fmt: v => (okN(v) ? ratio(v) : 'No sales'), keep: true }], rows: r.ads }) : null);
  const t = setTimeout(() => daysBox.replaceChildren(skeleton7('line')), 300);
  drillRead(ctx.brand, ctx.win, d.ga, r).then(x => {
    clearTimeout(t);
    const days = (x && x.days) || [];
    if (days.length < 2) { daysBox.replaceChildren(h('p', { class: 'st7-note' }, r.gaPage ? 'No day by day numbers for this page in these dates.' : 'This page is not in the Google Analytics landing pages for these dates.')); return; }
    const cur = days.map(p => ({ label: dayName(p.date), value: okN(p.sessions) ? +p.sessions : null }));
    daysBox.replaceChildren(withTable(lineChart({ cur, prev: [], fmt: count, axis: count, from: cur[0].label, to: cur[cur.length - 1].label, legend: ['Sessions', ''] }),
      { cols: [{ key: 'date', label: 'Day', sort: false, fmt: dayName }, { key: 'sessions', label: 'Sessions', num: true, fmt: visits, keep: true }, { key: 'orders', label: 'Orders', num: true, fmt: count, keep: true }], rows: days }));
  }).catch(() => { clearTimeout(t); daysBox.replaceChildren(stateBox({ kind: 'error', title: 'The days did not load', text: 'Open the page again to retry.' })); });
  return { body, url };
}

/** A landing page's sheet (tablet and phone, or from a table row). */
export function openPage7(ctx, d, r) {
  const { body, url } = pageBody(ctx, d, r);
  sheet7({ title: pageName(r), body, wide: true });
  return { url };
}

/** Pages with enough visits to judge: at least 1% of sessions (and 20), so one lucky visit does not top the list. */
export function convertible(rows) {
  const tot = rows.reduce((t, r) => t + (okN(r.sessions) ? +r.sessions : 0), 0);
  const min = Math.max(20, tot * 0.01);
  return rows.filter(r => okN(r.sessions) && r.sessions >= min && okN(r.conversion)).sort((a, b) => b.conversion - a.conversion || b.sessions - a.sessions);
}

/** Which pages convert: the pages ranked by conversion (enough visits only), the open page beside the list on desktop. */
function pagesBlock(ctx, d) {
  const L = d.landing;
  if (!L.rows.length) {
    const e = card({ title: 'Landing page conversion', cls: 'st7-w12', sub: 'Which pages people land on turn the most visits into orders.' });
    e.append(stateBox(L.state === 'error' ? { kind: 'error', title: 'Landing pages did not load', text: [L.gaNote, L.adsNote].filter(Boolean).join('. ') }
      : { kind: 'empty', title: L.gaNote || 'No landing pages in these dates', text: L.stateNote || 'Pick a longer range at the top.' }));
    return [e];
  }
  const roasLabel = withModel('ROAS', L.model, 'meta');
  const rows = L.rows.map(r => ({ ...r, name: pageName(r) }));
  const ranked = convertible(rows).slice(0, 10);
  const avg = d.funnel && d.funnel.steps ? (d.funnel.steps.find(s => s.id === 'orders') || {}).rate : null;
  const wideNow = () => !window.matchMedia || window.matchMedia('(min-width: 1001px)').matches;
  const detail = card({ title: 'Page details', cls: 'st7-w5 st7-detail', sub: 'The page you pick: its picture, its numbers by day and the ads that send people to it.' });
  const show = (r, btn) => {
    if (!wideNow()) { openPage7(ctx, d, r); return; }
    list.querySelectorAll('.l7-rank-r.on').forEach(x => x.classList.remove('on'));
    if (btn) btn.classList.add('on');
    const { body } = pageBody(ctx, d, r);
    detail.replaceChildren(h('div', { class: 'l7-card-h' }, h('h2', null, r.name), h('span', { class: 'l7-win' }, pageKind(r.page))), body);
  };
  const best = ranked[0], worst = ranked[ranked.length - 1];
  const answer = best ? best.name + ' converts best, at ' + pct(best.conversion) + (okN(avg) ? ' against ' + pct(avg) + ' for the site' : '') + (worst && worst !== best ? '. ' + worst.name + ' converts least, at ' + pct(worst.conversion) + '.' : '.') : 'No page has enough visits to judge yet.';
  const c = card({ title: 'Landing page conversion', win: 'Google Analytics (GA4), pages with 1% of visits or more', sub: 'The pages people land on, best converting first.', answer, cls: 'st7-w7',
    how: { text: 'Conversion is orders over sessions that started on the page, from Google Analytics (GA4). A page needs 1% of all visits, and at least 20, to be ranked. Above site and Below site mean 15% better or worse than the whole site. Meta spend is the spend on ads whose link points at the page; ROAS is its sales credit over that spend.', limits: 'Google Analytics misses visits from people who block it, so its orders can be lower than the store’s.' } });
  const list = ranked.length ? rankBars({ label: 'Landing pages by conversion', onPick: (x, btn) => show(x.r, btn), rows: ranked.map(r => ({ r, label: r.name, sub: count(r.sessions) + ' sessions · ' + (okN(r.orders) ? count(r.orders) : '0') + ' orders' + (okN(r.adSpend) ? ' · Meta ' + money(r.adSpend) : ''),
    value: r.conversion, valueText: pct(r.conversion), chip: okN(avg) && avg > 0 ? (r.conversion >= avg * 1.15 ? stateChip('good', 'Above site') : r.conversion <= avg * 0.85 ? stateChip('bad', 'Below site') : null) : null,
    tip: { t: r.name, v: pct(r.conversion) + ' conversion', s: [count(r.sessions) + ' sessions', okN(r.adSpend) ? 'Meta ' + money(r.adSpend) : null, 'Press to open'].filter(Boolean).join(' · ') } })) }) : h('div');
  /* rates are shaded only on pages with enough visits to judge (the card's own 1% and 20 minimum, convertible) */
  const judged = new Set(convertible(rows));
  const fair = k => r => (judged.has(r) ? r[k] : null);
  const cols = [{ key: 'name', label: 'Page' }, { key: 'sessions', label: 'Sessions', num: true, fmt: visits, keep: true }, { key: 'conversion', label: 'Conversion', num: true, fmt: rateTxt, keep: true, shade: 'high', shadeBy: fair('conversion') },
    { key: 'atcRate', label: 'Add to cart rate', num: true, fmt: rateTxt, shade: 'high', shadeBy: fair('atcRate') }, { key: 'adSpend', label: 'Meta spend', num: true, fmt: v => (okN(v) ? money(v) : L.adsState === 'error' ? 'Did not load' : 'No spend') },
    { key: 'roas', label: roasLabel, num: true, fmt: (v, r) => (okN(v) ? ratio(v) : okN(r.adSpend) ? 'No sales' : ''), shade: 'high', shadeBy: fair('roas') }];
  c.append(withTable(list, { cols, rows, sortKey: 'sessions', onRow: r => openPage7(ctx, d, r) }));
  const notes = [(wideNow() ? '' : 'Press a page to see its picture, its days and the ads sending people there. ') + 'The table view lists every page, ' + rows.length + ' in all.'];
  if (L.adsState === 'error') notes.push(L.adsNote + '. Pages show their Analytics numbers only.');
  else notes.push(...unplacedNotes(L));
  c.append(h('p', { class: 'st7-note' }, notes.join(' ')));
  if (best) setTimeout(() => { const first = list.querySelector('.l7-rank-r'); if (wideNow()) show(best, first); }, 0);
  else detail.append(h('p', { class: 'st7-note' }, 'Press a page to see it here.'));
  return [c, detail];
}

/** Visits by device (audit B-24): the split the sentence at the top talks about ("mobile converts at a third of
    desktop"), from Google Analytics (GA4) and labelled so. Bars of conversion per device, sessions in the table view. */
export function deviceCard(f) {
  const rows = (f && f.devices ? f.devices : []).filter(d => okN(d.sessions) && +d.sessions > 0);
  if (!rows.length) return null;
  const tot = rows.reduce((t, d) => t + +d.sessions, 0);
  const best = [...rows].filter(d => okN(d.conversion)).sort((a, b) => b.conversion - a.conversion)[0];
  const mob = rows.find(d => /mobile/i.test(d.id)), desk = rows.find(d => /desktop/i.test(d.id));
  const answer = mob && desk && okN(mob.conversion) && okN(desk.conversion) && desk.conversion > 0
    ? 'Mobile converts at ' + pct(mob.conversion) + ' and desktop at ' + pct(desk.conversion) + '; mobile brings ' + pct(mob.sessions / tot) + ' of visits.'
    : best ? best.label + ' converts best, at ' + pct(best.conversion) + '.' : null;
  const c = card({ title: 'Conversion by device', win: 'Google Analytics (GA4)', sub: 'How often a visit on a phone, a computer or a tablet ends in an order.', answer });
  const list = rankBars({ label: 'Conversion by device', rows: [...rows].sort((a, b) => (b.conversion || 0) - (a.conversion || 0)).map(d => ({ label: d.label, sub: count(d.sessions) + ' sessions · ' + (okN(d.orders) ? count(d.orders) : '0') + ' orders', value: okN(d.conversion) ? d.conversion : 0, valueText: rateTxt(d.conversion) })) });
  c.append(withTable(list, { cols: [{ key: 'label', label: 'Device' }, { key: 'sessions', label: 'Sessions', num: true, fmt: visits, keep: true }, { key: 'share', label: 'Of visits', num: true, fmt: pct },
    { key: 'orders', label: 'Orders', num: true, fmt: count }, { key: 'conversion', label: 'Conversion', num: true, fmt: rateTxt, keep: true }], rows: rows.map(d => ({ ...d, share: +d.sessions / tot })), sortKey: 'sessions' }));
  c.append(h('p', { class: 'st7-note' }, 'Device numbers are Google Analytics (GA4); the tiles above are the store read, the same as Store > Sales.'));
  return c;
}

/** renderWebsiteV7(el, ctx, d): the whole page. Shape (DESIGN.md 5i): a list page with the open item beside it. The one
    tile row (sessions, conversion, add to cart rate, orders), then the pages ranked by conversion on the left and the
    page you pressed on the right: its picture, its numbers, its days and the Meta ads sending people there. Devices and
    conversion by day live on Funnel. */
export function renderWebsiteV7(el, ctx, d) {
  addStore7Css();
  const f = d.funnel;
  const page = h('div', { class: 'l7 st7' });
  page.append(storeAsk('website'));
  const say = websiteSentence(f, { pct });
  if (say) page.append(h('p', { class: 'st7-say' }, say));
  if (f.state === 'ok') {
    const t = websiteTiles(ctx, f);
    page.append(rise(h('div', { class: 'st7-tiles', style: '--n:' + t.length }, t), 0));
    if (f.via === 'pixel' || f.via === 'store') page.append(h('p', { class: 'st7-note' }, f.source.note + '.'));
  } else page.append(stateBox(f.state === 'error' ? { kind: 'error', title: 'Visits did not load', text: f.stateNote } : { kind: 'empty', title: 'No visits yet', text: f.stateNote }));
  const grid = h('div', { class: 'st7-grid stretch st7-web' });
  pagesBlock(ctx, d).forEach(x => grid.append(x));
  page.append(grid);
  const dev = deviceCard(f);
  if (dev) page.append(dev);
  el.append(page);
}
