/* The client's report page (profit/v6/report.html, plan 4.2 B). ALWAYS the client view: there is no team mode here.
   It reads profit GET /api/report-view/<token> (sent reports only; a signed in team member also gets drafts, which
   this page draws exactly like the client's view under a "Preview, not sent yet" bar).
   A WHITELIST RENDERER: publicView() copies only named fields into a plain view, and renderPublic() prints only that
   view, so nothing the server adds later can reach the page. Never printed: owner, actor or assignee names, campaign
   and ad set names, ad names (internal codes), the change log, talking points, team notes, the plan, cross-brand
   figures. Numbers come from fromFrozen (model.js), the same function the Reports page draws a frozen report with, so
   the page and the team panel print the same number.
   This file never imports session.js, router.js, shell.js, write.js or kit/blocks.js (tests/reportpublic.mjs).
   2026-12-01 (report builder): the sections follow the report's layout (data.layout, which report-view hands over
   as { v: 1, order } of link blocks only). layoutOrder('link', { client: true }) filters it again here, and the
   renderer prints only the sections it owns, so a team-only or private block in a layout is never drawn. No layout =
   today's order (How we read it, The numbers, By platform, Day by day, Best ads, This week). */

import { h, s } from '../../kit.js';
import { numText } from '../../kit/number.js';
import { datesLabel } from '../../fmt.js';
import { read, isSample, ApiError } from '../../data.js';
import { ORG_NAME, APP_NAME } from '../../config.js';
import { fromFrozen, frozenScope } from './model.js';
import { sampleFrozen } from './sample.js';
import { layoutOrder } from '../../kit/blocks-catalog.js';
/* 2026-12-09: period=daily draws the client's daily (publicdaily.js, /api/daily-view) in this page's look. */
import { dailyView, renderDaily, loadDaily, sampleDaily } from './publicdaily.js';

const TOKEN_RE = /^[a-f0-9]{16,}$/i;
export const BAD_TOKEN = 'This report link is no longer valid.';
export const NO_REPORT = 'Your first report shows here as soon as it is sent. This link stays the same, so keep it handy.';
export const NET_ERROR = 'The report could not load. Check your connection and try again.';
export const SIGNED_IN = 'Your ' + APP_NAME + ' login cannot open this link yet. Open it in a private window, or sign out and open it again.';
export const NOT_SENT = 'This report is not sent yet. Your sent reports are below.';
const PAID = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', pinterest: 'Pinterest' };
const ATTR = 'lastPlatformClick';
const DASHES = new RegExp('\\s*[' + String.fromCharCode(0x2013, 0x2014) + ']\\s*', 'g');
const clean = t => String(t == null ? '' : t).replace(DASHES, ', ').trim();
const ok = v => v != null && v !== '' && isFinite(+v);
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dateWords = iso => { const d = new Date(String(iso).slice(0, 10) + 'T12:00:00Z'); return isNaN(d) ? '' : `${MONTH[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
const shortDay = ymd => { const d = new Date(ymd + 'T12:00:00Z'); return `${WD[d.getUTCDay()]} ${d.getUTCDate()}`; };
const periodTitle = (period, start, end) => (period === 'monthly' ? `${MONTH[+start.slice(5, 7) - 1]} report` : `Weekly report, ${datesLabel(start, end)}`);

/** Lines (strings or { text }) as plain strings. */
const lines = v => (Array.isArray(v) ? v : []).map(x => (typeof x === 'string' ? x : x && typeof x === 'object' ? x.text : '')).map(clean).filter(Boolean).slice(0, 6);

/**
 * The view the page prints, from a /api/report-view answer. Pure (no DOM, no network). linkOf(row) -> href of an
 * earlier report. -> { state: 'ok' | 'none', brand, title, meta, preview, read, scope, tiles, noCompare, platforms,
 *    days, ads, thisWeek, needFromYou, earlier, foot }
 */
export function publicView(answer, { linkOf = () => '#', asked = false } = {}) {
  const a = answer && typeof answer === 'object' ? answer : {};
  const brand = clean((a.account && a.account.name) || 'Your brand');
  const cur = (a.account && a.account.currency) || 'USD';
  const r = a.report && typeof a.report === 'object' ? a.report : null;
  const earlier = (Array.isArray(a.reports) ? a.reports : [])
    .filter(x => x && (x.period === 'weekly' || x.period === 'monthly') && /^\d{4}-\d{2}-\d{2}$/.test(String(x.period_start)) && (x.status === 'sent' || (a.preview === true && x.status !== 'skipped')))
    .slice(0, 24).map(x => ({ label: periodTitle(x.period, x.period_start, x.period_end || x.period_start) + (x.status !== 'sent' ? ' (not sent yet)' : ''),
      note: x.sent_at ? 'Sent ' + dateWords(x.sent_at) : '', href: linkOf(x), on: !!(r && x.period === r.period && x.period_start === r.start) }));
  /* No report to draw (review S3): a period that is not sent (yet) still lists the sent ones. */
  if (!r || !r.data || !r.data.totals) return { state: 'none', brand, earlier, note: asked && earlier.length ? NOT_SENT : NO_REPORT };
  const d = r.data, f = fromFrozen(d);
  const money = v => numText(v, 'money', { cur });
  const unit = r.period === 'monthly' ? 'month' : 'week';
  const scope = frozenScope(d);
  const change = (m, plain = false) => {
    if (!m.compare || !ok(m.compare.value) || !ok(m.value) || +m.compare.value === 0) return null;
    const pct = Math.round((m.value / m.compare.value - 1) * 100);
    return { text: `${pct > 0 ? '+' : ''}${pct}% on last ${unit}`, tone: plain || pct === 0 ? 'flat' : pct > 0 ? 'up' : 'down' };
  };
  const tile = (key, label, m, format, sub, opts = {}) => ({ key, label, value: numText(m.value, format, { cur }), change: change(m, opts.plain), sub: sub || null });
  const tiles = [
    tile('store_sales', scope.id === 'web' ? 'Online store sales' : 'Store sales', f.store, 'money', scope.label),
    tile('ad_spend', 'Ad spend', f.spend, 'money', 'Every ad platform', { plain: true }),
    tile('store_mer', 'Store MER', f.mer, 'ratio', scope.id === 'web' ? 'Online store sales / all ad spend' : 'Store sales / all ad spend'),
    tile('new_customers', 'New customers', f.nc, 'count', 'First orders'),
    tile('cac', 'Cost per new customer', f.ncCost, 'money', 'Ad spend / new customers', { plain: true }),
  ];
  const platforms = (Array.isArray(d.channels) ? d.channels : []).filter(c => c && PAID[c.id] && c.cur && ok(c.cur.spend) && +c.cur.spend > 0).map(c => {
    const tw = c.cur.source === 'Triple Whale' && !c.cur.awaiting_attr;
    const low = tw && !!c.cur.low_signal;
    return { label: PAID[c.id], spend: money(c.cur.spend), sales: tw && ok(c.cur.revenue) ? money(c.cur.revenue) : null,
      roas: tw && !low && ok(c.cur.roas) ? numText(c.cur.roas, 'ratio') : null, note: !tw ? 'Sales not credited yet' : low ? 'Too few orders to read' : null };
  });
  const days = (Array.isArray(d.chart) ? d.chart : []).filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.date))).map(x => ({ date: x.date, label: shortDay(x.date), sales: ok(x.sales) ? +x.sales : null, spend: ok(x.spend) ? +x.spend : null }));
  const byAd = d.attr && d.attr.ads && d.attr.ads[ATTR] ? d.attr.ads[ATTR] : null;
  const ads = (d.ads && Array.isArray(d.ads.top) ? d.ads.top : []).filter(x => x && ok(x.spend)).slice(0, 4).map(x => {
    const at = byAd ? byAd[x.ad_id] || { revenue: 0 } : null;
    const words = clean(x.headline || (x.body ? String(x.body).split('\n')[0] : ''));
    return { title: words ? (words.length > 80 ? words.slice(0, 77).replace(/\s+\S*$/, '') + '...' : words) : (x.video ? 'Video ad' : 'Image ad'),
      spend: money(x.spend), roas: at && +x.spend > 0 ? numText((+at.revenue || 0) / +x.spend, 'ratio') : null,
      thumb: typeof x.thumb === 'string' && /^(https:|data:image\/)/.test(x.thumb) ? x.thumb : null, video: !!x.video };
  });
  const readText = clean(r.summary || '');
  return {
    state: 'ok', brand, cur, period: r.period, start: r.start, end: r.end,
    title: periodTitle(r.period, r.start, r.end),
    meta: (r.sent_at ? 'Sent ' + dateWords(r.sent_at) + '. ' : '') + 'Prepared by ' + ORG_NAME + '.',
    preview: r.preview === true,
    read: readText ? readText.split('\n').map(x => x.trim()) : [],
    scope: scope.label,
    tiles,
    noCompare: f.noCompare ? f.previousNote : null,
    platforms, days, ads,
    thisWeek: lines(d.this_week), needFromYou: lines(d.need_from_you),
    unit, earlier,
    /* the sections in order: link blocks only, never a private one (kit/blocks-catalog.js) */
    order: layoutOrder(d.layout, 'link', { client: true }),
    foot: (scope.id === 'web' ? 'Store sales are your online store only: Amazon, TikTok Shop, Whatnot and in-person sales are not in them. ' : '')
      + 'Store MER is store sales over all ad spend on every platform. Platform sales are Triple Whale attributed (last platform click) and overlap. Each report is a fixed snapshot of the period it covers.',
  };
}

/* ---------- the DOM ---------- */
const lab = t => h('h2', { class: 'pr-lab' }, t);
function dayChart(days, cur) {
  const pts = days.filter(x => x.sales != null || x.spend != null);
  if (pts.length < 2) return null;
  const W = 640, H = 220, L = 8, R = 8, T = 12, B = 26, iw = W - L - R, ih = H - T - B;
  const max = Math.max(1, ...pts.map(x => Math.max(x.sales || 0, x.spend || 0)));
  const bw = iw / pts.length;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'pr-chart', role: 'img', 'aria-label': 'Store sales and ad spend by day' });
  pts.forEach((x, i) => {
    const bh = (x.sales || 0) / max * ih;
    svg.append(s('rect', { x: L + i * bw + bw * 0.18, y: T + ih - bh, width: bw * 0.64, height: Math.max(0, bh), rx: 3, class: 'pr-bar' },
      s('title', null, `${x.label}: sales ${numText(x.sales, 'money', { cur })}, ad spend ${numText(x.spend, 'money', { cur })}`)));
    if (pts.length <= 10 || i % Math.ceil(pts.length / 8) === 0) svg.append(s('text', { x: L + i * bw + bw / 2, y: H - 8, 'text-anchor': 'middle', class: 'pr-ax' }, pts.length <= 10 ? x.label : String(+x.date.slice(8, 10))));
  });
  const line = pts.map((x, i) => `${i ? 'L' : 'M'}${(L + i * bw + bw / 2).toFixed(1)} ${(T + ih - (x.spend || 0) / max * ih).toFixed(1)}`).join(' ');
  svg.append(s('path', { d: line, class: 'pr-spend' }));
  return svg;
}

const olderNav = list => h('nav', { class: 'pr-older', 'aria-label': 'Earlier reports' }, list.map(x =>
  h('a', { href: x.href, class: x.on ? 'on' : null, 'aria-current': x.on ? 'page' : null }, h('span', null, x.label), h('span', { class: 'pr-quiet' }, x.on ? 'Open now' : x.note))));

/** Draw a view into root. */
export function renderPublic(root, v) {
  document.title = v.state === 'ok' ? `${v.brand}, ${v.title}` : `${v.brand}, reports`;
  if (v.state !== 'ok') {
    const some = (v.earlier || []).length > 0;
    root.replaceChildren(...[h('div', { class: 'pr-gate' + (some ? ' pr-gate-s' : '') }, h('p', { class: 'pr-brand' }, v.brand), h('h1', null, some ? 'Your reports' : 'No reports yet'), h('p', null, v.note || NO_REPORT)),
      some ? h('section', null, lab('Sent reports'), olderNav(v.earlier)) : null].filter(Boolean));
    return;
  }
  const tiles = h('div', { class: 'pr-tiles' }, v.tiles.map(t => h('div', { class: 'pr-tile' + (t.key === 'store_sales' ? ' pr-hero' : '') },
    h('span', { class: 'pr-tl' }, t.label), h('b', { class: 'pr-tv num' }, t.value),
    t.change ? h('span', { class: 'pr-ch ' + t.change.tone }, t.change.text) : null,
    t.sub ? h('span', { class: 'pr-ts' }, t.sub) : null)));
  const list = (t, items) => items.length ? h('div', null, lab(t), h('ul', { class: 'pr-ul' }, items.map(x => h('li', null, x)))) : null;
  const plans = v.thisWeek.length || v.needFromYou.length ? h('section', { class: 'pr-lists' }, list(v.unit === 'month' ? 'This month' : 'This week', v.thisWeek), list('We need from you', v.needFromYou)) : null;
  const chart = dayChart(v.days, v.cur);
  /* every section this page can print, by catalog key; anything else in an order prints nothing */
  const SECTIONS = {
    read: () => h('section', { class: 'pr-read' }, lab('Summary'), v.read.length ? h('div', { class: 'pr-read-t' }, v.read.map(x => (x ? h('p', null, x) : null))) : h('p', { class: 'pr-quiet' }, 'Our summary of this period is on its way.')),
    numbers: () => h('section', null, lab('The numbers'), tiles, v.noCompare ? h('p', { class: 'pr-note' }, v.noCompare) : null),
    by_platform: () => v.platforms.length ? h('section', null, lab('By platform'), h('div', { class: 'pr-tw' }, h('table', { class: 'pr-t' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Platform'), h('th', { scope: 'col', class: 'n' }, 'Spend'), h('th', { scope: 'col', class: 'n' }, 'Sales'), h('th', { scope: 'col', class: 'n' }, 'ROAS'))),
      h('tbody', null, v.platforms.map(p => h('tr', null, h('th', { scope: 'row' }, p.label), h('td', { class: 'n num' }, p.spend),
        p.note && !p.sales ? h('td', { class: 'pr-quiet', colspan: '2' }, p.note) : [h('td', { class: 'n num' }, p.sales || ''), h('td', { class: 'n num' }, p.roas || (p.note || ''))]))))),
      h('p', { class: 'pr-note' }, 'Platform sales are Triple Whale attributed and overlap, so they add up to more than the store.')) : null,
    day_by_day: () => chart ? h('section', null, lab('Day by day'), h('p', { class: 'pr-legend' }, h('i', { class: 'k-sales' }), 'Store sales', h('i', { class: 'k-spend' }), 'Ad spend'), chart) : null,
    best_ads: () => v.ads.length ? h('section', null, lab('Best ads'), h('div', { class: 'pr-ads' }, v.ads.map(x => h('article', { class: 'pr-ad' },
      h('div', { class: 'pr-pic' }, x.thumb ? h('img', { src: x.thumb, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }) : null, x.video ? h('span', { class: 'pr-vid' }, 'Video') : null),
      h('div', { class: 'pr-ab' }, h('b', null, x.title), h('span', { class: 'pr-quiet num' }, `${x.spend} spent${x.roas ? ', ' + x.roas + ' ROAS' : ''}`))))),
      h('p', { class: 'pr-note' }, 'ROAS here is Triple Whale attributed.')) : null,
    plan: () => plans,
  };
  /* the view's order, filtered once more (link blocks, never private; empty or bad = today's order) */
  const order = layoutOrder({ order: Array.isArray(v.order) ? v.order : [] }, 'link', { client: true });
  root.replaceChildren(...[
    v.preview ? h('p', { class: 'pr-preview', role: 'note' }, h('b', null, 'Preview, not sent yet. '), 'Only the team sees this. The client sees this page once the report is sent.') : null,
    h('header', { class: 'pr-head' }, h('p', { class: 'pr-brand' }, v.brand), h('h1', { class: 'pr-title' }, v.title), h('p', { class: 'pr-meta' }, v.meta)),
    ...order.filter(k => Object.prototype.hasOwnProperty.call(SECTIONS, k)).map(k => SECTIONS[k]()),
    v.earlier.length > 1 ? h('section', null, lab('Earlier reports'), olderNav(v.earlier)) : null,
    h('p', { class: 'pr-foot' }, v.foot),
  ].filter(Boolean));
}

/** A failed or bad link: one plain card. links = [{ href, label }] under it (a daily day that cannot open). */
export function renderGate(root, title, text, links = []) {
  document.title = title;
  root.replaceChildren(h('div', { class: 'pr-gate' }, h('h1', null, title), h('p', null, text),
    links.length ? h('p', { class: 'pr-gate-l' }, links.map(l => h('a', { href: l.href }, l.label))) : null));
}

/* ---------- sample answer (?sample=1): invented numbers for a sample world brand, no network ---------- */
export function sampleAnswer(qs) {
  const want = { period: qs.get('period') === 'monthly' ? 'monthly' : 'weekly', start: /^\d{4}-\d{2}-\d{2}$/.test(qs.get('start') || '') ? qs.get('start') : '2026-11-23' };
  const end = want.period === 'monthly' ? new Date(Date.UTC(+want.start.slice(0, 4), +want.start.slice(5, 7), 0)).toISOString().slice(0, 10) : new Date(Date.parse(want.start + 'T12:00:00Z') + 6 * 864e5).toISOString().slice(0, 10);
  const p = { kind: want.period, from: want.start, to: end };
  const prevFrom = new Date(Date.parse(want.start + 'T12:00:00Z') - 7 * 864e5).toISOString().slice(0, 10);
  /* ?layout=numbers,best_ads,read: a layout as report-view would hand it over (filtered again by publicView) */
  const lay = String(qs.get('layout') || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 24);
  const data = sampleFrozen(p, want.period === 'weekly' ? { kind: 'weekly', from: prevFrom, to: new Date(Date.parse(want.start + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10) } : null, null, { layout: lay.length ? { v: 1, order: lay } : null });
  return {
    share: true, preview: false, account: { name: 'Northlake Golf', currency: 'USD' },
    reports: [{ period: 'weekly', period_start: '2026-11-23', period_end: '2026-11-29', sent_at: '2026-11-30T16:10:00Z', status: 'sent' },
      { period: 'weekly', period_start: '2026-11-16', period_end: '2026-11-22', sent_at: '2026-11-23T16:05:00Z', status: 'sent' },
      { period: 'monthly', period_start: '2026-11-01', period_end: '2026-11-30', sent_at: '2026-12-01T16:00:00Z', status: 'sent' }],
    report: { period: p.kind, start: p.from, end: p.to, sent_at: new Date(Date.parse(end + 'T16:00:00Z') + 864e5).toISOString(), preview: false,
      summary: 'A good ' + (p.kind === 'monthly' ? 'month' : 'week') + '. Online store sales grew while ad spend held, so each ad dollar brought back more.\nThe two best ads did most of the work.\nNext: more budget behind them, and new gift guide ads on Thursday.', data },
  };
}

/** Read the answer for this page's address. -> { answer } or { gate: { title, text } }. */
export async function loadPublic(qs, { reader = read } = {}) {
  if (qs.get('period') === 'daily') {
    if (qs.get('sample') === '1' || isSample()) return { daily: sampleDaily(qs) };
    const got = await loadDaily(qs, { reader, ApiError });
    if (got.answer) return { daily: got.answer };
    const title = 'Daily report unavailable';
    if (got.fail === 'token') return { gate: { title, text: BAD_TOKEN } };
    if (got.fail === 'signed') return { gate: { title, text: SIGNED_IN } };
    if (got.fail === 'date') return { gate: { title, text: got.message || NET_ERROR }, latest: got.latest || null, dayGate: true };
    return { gate: { title, text: NET_ERROR }, retry: true };
  }
  if (qs.get('sample') === '1' || isSample()) return { answer: sampleAnswer(qs) };
  const tok = String(qs.get('t') || '').trim();
  if (!TOKEN_RE.test(tok)) return { gate: { title: 'Report unavailable', text: BAD_TOKEN } };
  const sel = qs.get('period') && qs.get('start') ? `?period=${encodeURIComponent(qs.get('period'))}&start=${encodeURIComponent(qs.get('start'))}` : '';
  try {
    return { answer: await reader('/api/report-view/' + tok + sel, { worker: 'profit', fresh: true, maxAge: 0 }) };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return { gate: { title: 'Report unavailable', text: BAD_TOKEN } };
    /* review R2-4: a login still in Get started (or a one-step login) is refused before the route; say so plainly */
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return { gate: { title: 'Report unavailable', text: SIGNED_IN } };
    return { gate: { title: 'Report unavailable', text: NET_ERROR }, retry: true };
  }
}

/** The page: read, then draw. root = the <main> element. */
export async function startPublic(root, qs = new URLSearchParams(location.search)) {
  const got = await loadPublic(qs);
  const keep = ['t', 'sample'].filter(k => qs.get(k)).map(k => `${k}=${encodeURIComponent(qs.get(k))}`).join('&');
  const dayHref = d => `?${keep}&period=daily&start=${d}`, allHref = `?${keep}`;
  if (got.gate) {
    const links = got.dayGate ? [...(got.latest && got.latest !== qs.get('start') ? [{ href: dayHref(got.latest), label: 'Open the latest day' }] : []), { href: allHref, label: 'Weekly and monthly reports' }] : [];
    return renderGate(root, got.gate.title, got.gate.text, links);
  }
  if (got.daily) {
    const dv = dailyView(got.daily, { dayHref, allHref });
    if (dv.state !== 'ok') return renderGate(root, 'Daily report unavailable', 'The numbers for that day are not in yet.', [{ href: allHref, label: 'Weekly and monthly reports' }]);
    return renderDaily(root, dv);
  }
  renderPublic(root, publicView(got.answer, { linkOf: x => `?${keep}&period=${x.period}&start=${x.period_start}`, asked: !!(qs.get('period') && qs.get('start')) }));
}
