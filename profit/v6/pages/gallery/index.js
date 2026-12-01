/* #/gallery: every chart the app will use, on one page, grouped by the page it lives on (Home, Ads, Creative,
   Store, Customers, Plan, Reports, Agency), so Cole can judge each visual before batch 2.
   Real data where a source exists: live GET reads through data.js read() and metrics.js (the brand in the address,
   yesterday and the days before it), and the customer journey files the local preview proxy serves (journeys.js).
   Everything else is marked Sample and drawn from sample.js (Northlake Golf, made up). Read only: no write, no
   approve, no send; every chart has a hover and keyboard tooltip with exact values. */

import { h, dataTable, addStyles, segmented, swap } from '../../kit.js';
import { block, heroNumber, deltaChip } from '../../kit/blocks.js';
import { bigNumber, numText } from '../../kit/number.js';
import { lineArea, barsChart, spark, bullet, miniBullet, splitBar, grainChart } from '../../kit/ember.js';
import { stepChart, heatmap, matrix, flowChart, multiLine, cellBar, grainToggle, histogram } from '../../kit/gallery.js';
import { grainFor, bucketize, bucketRatio, grainLabel } from '../../kit/grain.js';
import { adCard } from '../../kit/adcard.js';
import { monthPaceRows } from '../../kit/monthpace.js';
import { read, isSample } from '../../data.js';
import { session } from '../../session.js';
import { localDate, addDays, windowFor } from '../../window.js';
import { dayHours, adsTable, ads, metaDaily, changes, allBrandsMer, breakEven, adCreatives, storeRead, scopeOf, STORE_SCOPE } from '../../metrics.js';
import { goalFor } from '../../goals.js';
import { pointName, dayTag } from '../../kit/ember.js';
import { creditBySource, seasonOf, upcoming, hourTrend, LAST7_CAPTION } from '../home/homedata.js';
import * as S from './sample.js';
import * as P from './parts.js';
import * as P2 from './parts2.js';
import * as J from './journeys.js';
import { GALLERY_CSS } from './style.js';

/* a wide chart's drawing width: the SVG scales to its box, so a phone draws at phone width to keep text readable */
const WW = (w = 1240) => (typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches ? 380 : w);
const GROUPS = [['home', 'Home'], ['ads', 'Ads'], ['addetail', 'Ad detail'], ['creative', 'Creative'], ['store', 'Store'], ['customers', 'Customers'], ['plan', 'Plan'], ['saleday', 'Sale day'], ['reports', 'Reports'], ['agency', 'Agency']];
/* page book charts not drawn here yet (said on the page, so the lead line never overclaims) */
const TO_COME = ['Ad detail: lettered change pins between stacked panels', 'Customers > Overlap: survey vs last click, the pause test lanes, Meta spend by customer type', 'Customers > Repeat: customers by orders and days since last order, subscriptions', 'Store > Website: the funnel by device and landing page'];
/* change log words in plain English (the Changes page will own this map) */
const PLAIN = [[/campaign_group/gi, 'campaign'], [/adgroup|ad_set|adset/gi, 'ad set'], [/Campaign status updated:\s*Active/i, 'Campaign turned on'], [/Campaign status updated:\s*Paused/i, 'Campaign turned off'], [/Ad set status updated:\s*Active/i, 'Ad set turned on'], [/Ad set status updated:\s*Paused/i, 'Ad set turned off'], [/Ad status updated:\s*Active/i, 'Ad turned on'], [/Ad status updated:\s*Paused/i, 'Ad turned off'], [/\bstatus updated\b/i, 'status changed'], [/_/g, ' ']];
const plainChange = t => PLAIN.reduce((s, [re, to]) => s.replace(re, to), String(t || '')).replace(/\s+/g, ' ').trim().replace(/^./, c => c.toUpperCase());
const sum = (a, k) => a.reduce((t, r) => t + (+r[k] || 0), 0);
const div = (a, b) => (b > 0 && a != null ? a / b : null);
const range = (a, b) => (a === b ? pointName(a) : pointName(a) + ' to ' + pointName(b));
const settle = p => Promise.resolve().then(() => p).then(v => ({ ok: true, v }), e => ({ ok: false, e: String((e && e.message) || e) }));
const qParam = k => { try { return new URLSearchParams(String(location.hash).split('?')[1] || '').get(k); } catch { return null; } };

/* ---------- load: every real read at once, each allowed to fail on its own ---------- */
async function loadAll(ctx) {
  const s = session();
  const b = ctx.brand || (s.brands || [])[0] || null;
  const adsSlug = qParam('ads');
  const ab = (adsSlug && (s.brands || []).find(x => x.slug === adsSlug || x.id === adsSlug)) || b;
  const journeys = J.loadJourneys();
  if (!b) return { b: null, journeys: await journeys };
  const tz = b.tz || 'America/Chicago', y = addDays(localDate(tz), -1);
  const W = (from, to, br = b) => windowFor(br, { preset: 'custom', from, to });
  const id = encodeURIComponent(b.id);
  const [d90, store7, hy, hlw, metaY, ads7, meta7, ch, standing, goal, be, roasGoal, jr] = await Promise.all([
    /* store sales through storeRead: the online store figure when the read carries one (metrics.js STORE_SCOPE) */
    settle(read(`/api/client?act=${id}&from=${addDays(y, -89)}&to=${y}`).then(storeRead)),
    settle(read(`/api/hub/store?act=${id}&from=${addDays(y, -6)}&to=${y}&cmp=prev`)),
    settle(dayHours(b, y)), settle(dayHours(b, addDays(y, -7))),
    settle(adsTable(ab, 'meta', W(y, y, ab), {})),
    settle(ads(b, W(addDays(y, -6), y), {})),
    settle(metaDaily(ab, W(addDays(y, -6), y, ab), { compare: 'previous' })),
    settle(changes(b, W(addDays(y, -13), y))),
    settle(allBrandsMer()),
    settle(goalFor(b, 'store_mer', { date: y })), settle(breakEven(b, 'store_mer')), settle(goalFor(b, 'roas')),
    journeys]);
  /* Sources, Coming up, Sale day and By hour every brand on real reads (the same reads Home uses) */
  const today = localDate(tz);
  const others = (s.brands || []).filter(x => x && x.id && x.status !== 'paused').slice(0, 10);
  const [credit7, season, hToday, allHours] = await Promise.all([
    settle(creditBySource(b, W(addDays(y, -6), y), 'lastPlatformClick')), settle(seasonOf(b)), settle(dayHours(b, today)),
    Promise.all(others.map(x => settle(dayHours(x, localDate(x.tz || tz))).then(r => ({ b: x, r }))))]);
  /* a week's Meta read can come back too long to read in one answer: then read it a day at a time and join the days */
  let meta7d = meta7;
  if (!(meta7.ok && meta7.v && meta7.v.state === 'ok' && meta7.v.series.length)) {
    const days = await Promise.all(Array.from({ length: 7 }, (_, i) => addDays(y, i - 6)).map(d => settle(metaDaily(ab, W(d, d, ab), {}))));
    const series = days.flatMap(r => (r.ok && r.v && r.v.state === 'ok' ? r.v.series : []));
    if (series.length >= 5) meta7d = { ok: true, v: { state: 'ok', series, prev: null, byDay: true } };
  }
  /* thumbnails: the creative read, for the ads the wall and the stages table show */
  if (ads7.ok && Array.isArray(ads7.v) && ads7.v.length) {
    const top = ads7.v.slice().sort((p, q) => (q.spend || 0) - (p.spend || 0)).slice(0, 16);
    const cre = await adCreatives(top.map(a => a.id), b).catch(() => new Map());
    top.forEach(a => { const c = cre.get(String(a.id)); if (c && c.thumb && !a.thumb) a.thumb = c.thumb; });
  }
  return { b, ab, y, tz, today, d90, store7, hy, hlw, metaY, ads7, meta7: meta7d, ch, standing, goal, be, roasGoal, journeys: jr, credit7, season, hToday, allHours };
}

/* ---------- one gallery item: the block, then the caption (what it answers, where it lives, real or sample) ---------- */
function item(o, ...kids) {
  const tag = o.real ? h('span', { class: 'gx-tag real' }, 'Real') : h('span', { class: 'gx-tag' }, 'Sample');
  const who = o.real ? o.who : (o.why || S.SAMPLE_BRAND);
  const cap = h('p', { class: 'gx-cap' }, tag, h('span', null, who), h('span', { class: 'gx-sep', 'aria-hidden': 'true' }, '·'), h('span', null, o.answers), h('span', { class: 'gx-sep', 'aria-hidden': 'true' }, '·'), h('span', { class: 'gx-on' }, 'On ' + o.page));
  return h('div', { class: 'gx-item' + (o.wide ? ' wide' : '') }, block({ title: o.title, range: o.range, source: o.source, brand: o.real ? o.brandName : S.SAMPLE_BRAND, tag: 'h3', share: o.share === true, flush: o.flush }, ...kids), cap);
}
const group = (id, label, items) => h('section', { class: 'gx-group', id: 'gx-' + id, 'aria-labelledby': 'gx-h-' + id }, h('h2', { class: 'gx-gh', id: 'gx-h-' + id }, label), h('div', { class: 'gx-grid' }, items.filter(Boolean)));

export default {
  title: 'Chart gallery',
  controls: [],
  async load(ctx) { return loadAll(ctx); },
  render(el, ctx, D) {
    addStyles('gallery-v6', GALLERY_CSS);
    ctx.setHead({ title: 'Chart gallery' });
    const G = build(D);
    const nav = h('nav', { class: 'gx-nav', 'aria-label': 'Page groups' }, h('a', { href: '#gx-themes', onClick: jump('gx-themes') }, 'Light and dark'), GROUPS.map(([id, label]) => h('a', { href: '#gx-' + id, onClick: jump('gx-' + id) }, label)));
    el.append(h('div', { class: 'gx' },
      h('div', { class: 'gx-head' }, h('p', { class: 'gx-lead' }, 'The batch 1b charts, grouped by the page they live on. ', h('span', { class: 'gx-tag real' }, 'Real'), ' reads live data; ', h('span', { class: 'gx-tag' }, 'Sample'), ' has no source yet.'),
        h('details', { class: 'gx-come' }, h('summary', null, 'Still to come (' + TO_COME.length + ')'), h('ul', null, TO_COME.map(t => h('li', null, t)))), nav),
      G.themes, ...GROUPS.map(([id, label]) => group(id, id === 'ads' && G.adsBrand ? label + ', ' + G.adsBrand : label, G[id]))));
  },
};
const jump = id => e => { e.preventDefault(); const t = document.getElementById(id); if (t) t.scrollIntoView({ block: 'start' }); };

/* ======================= the charts ======================= */
function build(D) {
  const b = D.b, bn = b ? b.name : S.SAMPLE_BRAND;
  const live = r => !!(r && r.ok && !isSample());
  const realBrand = !isSample();
  /* store days: the real 90 day read, else the sample rows */
  const okRows = D.d90 && D.d90.ok && Array.isArray(D.d90.v.rows) && D.d90.v.rows.length;
  const rows = okRows ? D.d90.v.rows.slice().sort((p, q) => (p.date < q.date ? -1 : 1)) : S.sampleRows(D.y || '2026-11-28');
  const rReal = !!okRows && realBrand;
  const last = rows[rows.length - 1].date;
  const L7 = rows.slice(-7), P7 = rows.slice(-14, -7), L30 = rows.slice(-30), P30 = rows.slice(-60, -30);
  const r7 = range(L7[0].date, last), r30 = range(L30[0].date, last), r90 = range(rows[0].date, last);
  const who = (rng, brand = bn) => `${brand}, ${rng}`;
  const goalMer = D.goal && D.goal.ok && D.goal.v && D.goal.v.value > 0 ? +D.goal.v.value : 2.5;
  const beMer = D.be && D.be.ok && D.be.v && D.be.v.value > 0 ? +D.be.v.value : null;
  const goalReal = !!(D.goal && D.goal.ok && D.goal.v && D.goal.v.value > 0) && realBrand;
  const pts = (A, k) => A.map(r => ({ date: r.date, value: r[k] == null ? null : +r[k] }));
  const pts2 = (A, fn) => A.map(r => ({ date: r.date, value: fn(r) }));
  const merOf = A => div(sum(A, 'sales'), sum(A, 'spend'));

  /* ---------- Home ---------- */
  const hy = D.hy && D.hy.ok && D.hy.v && Array.isArray(D.hy.v.sales) ? D.hy.v : null;
  const hlw = D.hlw && D.hlw.ok && D.hlw.v && Array.isArray(D.hlw.v.sales) ? D.hlw.v : null;
  const sh = S.sampleHours();
  const hours = hy ? hy.sales : sh.sales, lw = hlw ? hlw.sales : sh.last, merH = hy ? hy.mer : sh.mer;
  const hReal = !!hy && realBrand;
  const hourTotal = hy ? hy.total : sh.sales.reduce((t, v) => t + v, 0);
  const heroFor = () => h('div', { class: 'gx-hero' }, h('div', { class: 'gx-hero-n' }, heroNumber({ value: hourTotal, format: 'money', label: 'Store sales', sub: scopeOf(hy).label }), hlw ? deltaChip({ value: hourTotal, prev: hlw.total }) : null),
    grainChart({ grain: 'hour', hours, lastWeek: lw, mer: merH, goal: goalMer, breakEven: beMer, now: null, dayLabel: hy ? dayTag(hy.date) : 'Sat, Nov 28', lastLabel: 'Same day last week', title: 'Sales by hour', format: 'money' }).el);
  const dayName = hy ? dayTag(hy.date) : 'Sat, Nov 28';

  const TILES = [
    { label: 'Store sales', k: 'sales', f: 'money', v: A => sum(A, 'sales') },
    { label: 'Orders', k: 'orders', f: 'count', v: A => sum(A, 'orders') },
    { label: 'Ad spend', k: 'spend', f: 'money', v: A => sum(A, 'spend'), good: false },
    { label: 'Store MER', f: 'ratio', v: merOf, day: r => div(r.sales, r.spend) },
    { label: 'New customer MER', f: 'ratio', v: A => div(sum(A, 'new_rev'), sum(A, 'spend')), day: r => div(r.new_rev, r.spend) },
    { label: 'Cost per new customer', f: 'money', v: A => div(sum(A, 'spend'), sum(A, 'new_orders')), day: r => div(r.spend, r.new_orders), good: false },
  ];
  const tile = t => h('div', { class: 'gx-tile' }, h('span', { class: 'gx-tl' }, t.label), h('div', { class: 'gx-tv' }, bigNumber({ value: t.v(L7), format: t.f, size: 'tile' }), deltaChip({ value: t.v(L7), prev: t.v(P7), good: t.good === false ? false : true })),
    spark(L7.map(r => (t.day ? t.day(r) : +r[t.k] || 0)), { labels: L7.map(r => r.date), format: t.f, label: t.label + ' by day', ghost: P7.map(r => (t.day ? t.day(r) : +r[t.k] || 0)), ghostLabel: 'Previous 7 days' }));
  /* Tiles on one day (Cole 11-29): store sales, ad spend and Store MER by the hour (running), the same day last week
     dashed; a metric with no hourly read falls back to the last 7 days by day and says so */
  const hPair = hy ? { d: hy, c: hlw, through: 24 } : { d: { sales: sh.sales, spend: sh.sales.map(v => (v == null ? null : v / 3)), mer: sh.mer, now: null }, c: { sales: sh.last, spend: sh.last.map(v => (v == null ? null : v / 3)), mer: null }, through: 24 };
  const dayTile = (label, key, f, good) => {
    const t = hourTrend(key, hPair, { isToday: false, dayLabel: dayName, cmpLabel: 'same day last week' });
    const v = key === 'store_mer' ? div(sum(hPair.d.sales.map(x => ({ x })), 'x'), sum(hPair.d.spend.map(x => ({ x })), 'x')) : key === 'store_sales' && hPair.d.total != null ? hPair.d.total : t ? t.series[t.series.length - 1].value : null;
    return h('div', { class: 'gx-tile' }, h('span', { class: 'gx-tl' }, label), h('div', { class: 'gx-tv' }, bigNumber({ value: v, format: f, size: 'tile' }), t && t.change && t.change.deltaPct != null ? deltaChip({ change: t.change.deltaPct, good }) : null),
      t ? spark(t.series.map(p => p.value), { labels: t.series.map(p => p.tip), ghost: t.ghost, ghostLabel: 'Same day last week', format: f, label: label + ', ' + t.caption.toLowerCase() }) : null,
      h('small', { class: 'gx-tcap' }, t ? t.caption : 'No hourly read'));
  };
  const day7Tile = (label, k, f, fn, good) => h('div', { class: 'gx-tile' }, h('span', { class: 'gx-tl' }, label), h('div', { class: 'gx-tv' }, bigNumber({ value: fn(L7.slice(-1)[0]), format: f, size: 'tile' }), deltaChip({ value: fn(L7.slice(-1)[0]), prev: fn(L7.slice(-2)[0]), good })),
    spark(L7.map(fn), { labels: L7.map(r => r.date), ghost: P7.map(fn), ghostLabel: 'The 7 days before', format: f, label: label + ', last 7 days by day' }), h('small', { class: 'gx-tcap' }, LAST7_CAPTION + ' · dashed: the 7 days before'));
  const oneDayTiles = h('div', { class: 'gx-tiles' }, dayTile('Store sales', 'store_sales', 'money', true), dayTile('Ad spend', 'ad_spend', 'money', null), dayTile('Store MER', 'store_mer', 'ratio', true),
    day7Tile('Orders', 'orders', 'count', r => +r.orders || 0, true), day7Tile('New customer MER', 'nc', 'ratio', r => div(r.new_rev, r.spend), true), day7Tile('Cost per new customer', 'cac', 'money', r => div(r.spend, r.new_orders), false));
  const metaSp = sum(L7, 'meta_spend'), googSp = sum(L7, 'google_spend'), allSp = sum(L7, 'spend');
  const spendRows = [{ id: 'meta', label: 'Meta', value: metaSp }, { id: 'google', label: 'Google', value: googSp }, { id: 'other', label: 'Other ad costs', value: Math.max(0, allSp - metaSp - googSp) }].filter(r => r.value > 0.5);
  const grain30 = grainChart({ grain: 'day', series: bucketize(pts(L30, 'sales'), 'day'), compare: P30.map(r => +r.sales || 0), compareLabel: range(P30[0].date, P30[P30.length - 1].date), format: 'money', title: 'Store sales by day', width: WW(620) });
  const g90 = grainFor({ from: rows[0].date, to: last });
  const weekBox = h('div');
  const drawWeek = g => swap(weekBox, grainChart({ grain: g, series: bucketize(pts(rows, 'sales'), g, { from: rows[0].date, to: last }), format: 'money', title: 'Store sales ' + grainLabel(g), width: WW(620) }).el);
  drawWeek(g90.grain);
  const merWeek = bucketRatio(pts(rows, 'sales'), pts(rows, 'spend'), 'week', { from: rows[0].date, to: last });
  const mtd = rows.filter(r => r.date.slice(0, 7) === last.slice(0, 7));
  const goals = okRows && D.d90.v.goals && D.d90.v.goals_planned ? D.d90.v.goals : null;
  const dim = new Date(Date.UTC(+last.slice(0, 4), +last.slice(5, 7), 0)).getUTCDate(), gone = mtd.length / dim;
  const paceRows = goals ? [{ label: 'Store sales', value: sum(mtd, 'sales'), max: +goals.sales, tick: gone }, { label: 'Ad spend', value: sum(mtd, 'spend'), max: +goals.spend, tick: gone }]
    : [{ label: 'Store sales', value: 186400, max: 240000, tick: gone }, { label: 'Ad spend', value: 61200, max: 80000, tick: gone }];
  const ch = D.ch && D.ch.ok && D.ch.v && D.ch.v.state === 'ok' ? D.ch.v.rows : null;
  const chRows = (ch || []).slice(0, 12).map((c, i) => ({ id: 'c' + i, when: c.at, who: c.actor || '', what: plainChange(c.summary || c.category || ''), on: c.objectName || '' }));
  const changeTable = dataTable({ id: 'gallery.changes', label: 'Changes', views: false, chooser: false, wrapNames: true, rows: chRows.length ? chRows : [{ id: 's1', when: '2026-11-28T14:05:00Z', who: 'Maya', what: 'Budget $400 to $520', on: 'BFCM | New people' }, { id: 's2', when: '2026-11-28T09:40:00Z', who: 'Dev', what: 'Ad turned off', on: 'Tour Wedge static B' }],
    columns: [{ id: 'on', label: 'On', pinned: true, format: 'text', width: 200 }, { id: 'what', label: 'What changed', format: 'text', width: 260 }, { id: 'who', label: 'Who', format: 'text' }, { id: 'when', label: 'When', format: 'text', cell: r => new Date(r.when).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: D.tz || 'America/Chicago' }) }] });

  /* Sources that add up: the hub's credited sales by source over the same 7 days, plus the rest of store sales */
  const cr = D.credit7 && D.credit7.ok && D.credit7.v && D.credit7.v.state === 'ok' ? D.credit7.v.rows : null;
  const SRC_IN = ['meta', 'google', 'tiktok', 'pinterest', 'email', 'klaviyo'];
  const srcReal = !!cr && rReal && cr.some(r => r.revenue > 0);
  const storeL7 = sum(L7, 'sales');
  const srcRows = srcReal ? (() => {
    const inStore = cr.filter(r => r.revenue > 0 && r.id !== 'amazon' && SRC_IN.includes(r.id));
    const credited = inStore.reduce((t, r) => t + r.revenue, 0);
    return [...inStore.map(r => ({ id: r.id, label: r.label || r.id, spend: (spendRows.find(x => x.id === r.id) || {}).value || 0, sales: r.revenue })),
      { id: 'other', label: 'Not credited to an ad', spend: 0, sales: Math.max(0, storeL7 - credited) }];
  })() : S.sampleSources;
  /* Coming up: the sale plan's phases and scheduled changes on a 14 day ruler from today */
  const sv = D.season && D.season.ok && D.season.v && D.season.v.state === 'ok' ? D.season.v : null;
  const today = D.today || last;
  const dIdx = d => Math.round((Date.parse(d + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 864e5);
  const upReal = !!sv && realBrand && (sv.phases.length || sv.scheduled.length);
  const lanesReal = upReal ? (() => {
    const ph = sv.phases.filter(p => p.start && dIdx(p.end || p.start) >= 0 && dIdx(p.start) <= 13).map(p => ({ from: Math.max(0, dIdx(p.start)), to: Math.min(13, dIdx(p.end || p.start)), label: p.name || 'Sale phase' }));
    const sc = upcoming({ phases: [], scheduled: sv.scheduled, today: addDays(today, -1), tz: D.tz, days: 14 }).map(x => ({ from: Math.max(0, dIdx(x.date)), to: Math.max(0, dIdx(x.date)), label: x.title }));
    const L = [{ label: 'Sales', items: ph }, { label: 'Changes', items: sc }].filter(l => l.items.length);
    return L.length ? { start: today, days: 14, today: 0, lanes: L } : null;
  })() : null;
  /* Sale day: today's hours (store sales, ad spend, running MER) under the sale phase that holds today */
  const ht = D.hToday && D.hToday.ok && D.hToday.v && Array.isArray(D.hToday.v.sales) ? D.hToday.v : null;
  const sdReal = !!ht && realBrand;
  const todayPhase = sv ? sv.phases.find(p => p.start && p.start <= today && (p.end || p.start) >= today) : null;
  /* Now sits on the last hour with sales (the hour in progress reads $0 until it syncs) */
  const sdNow = sdReal ? ht.sales.reduce((a, v, i) => (v > 0 ? i : a), ht.now != null ? Math.min(ht.now, 0) : 0) : null;
  const saleDayReal = sdReal ? { now: sdNow, phases: todayPhase ? [{ from: 0, to: 24, label: todayPhase.name }] : [],
    panels: [{ label: 'Store sales', values: ht.sales.slice(0, 24), format: 'money' }, { label: 'Ad spend', values: (ht.spend || []).slice(0, 24), format: 'money' }, ...(ht.mer ? [{ label: 'Running MER', values: ht.mer.slice(0, 24), format: 'ratio', kind: 'line' }] : [])] } : null;
  /* By hour, every brand: each brand's own today by hour */
  const bh = (D.allHours || []).filter(x => x.r && x.r.ok && x.r.v && Array.isArray(x.r.v.sales) && x.r.v.sales.some(v => v > 0));
  const bhReal = bh.length > 1 && realBrand;

  const home = [
    item({ title: 'Store sales by hour', range: dayName + ' · by hour', source: 'Bars: store sales · line: running store MER · dashed: same day last week', real: hReal, who: who(dayName), brandName: bn, answers: 'How did the day run, hour by hour, against goal and break-even?', page: 'Home, and the metric panel on a one day range', wide: true }, heroFor()),
    item({ title: 'Tiles', range: r7 + ' · vs the 7 days before', source: 'Store: Shopify or Triple Whale · spend: each platform', real: rReal, who: who(r7), brandName: bn, answers: 'Is each headline number up or down, and how did it move day by day?', page: 'Home tiles, Reports scoreboard', wide: true }, h('div', { class: 'gx-tiles' }, TILES.map(tile))),
    item({ title: 'Tiles on one day', range: dayName + ' · by hour, or the last 7 days by day', source: 'By hour: store sales and ad spend as a running total, Store MER as the running MER · dashed: same day last week · no hourly read: the last 7 days', real: hReal, who: who(dayName), brandName: bn, answers: 'On a one day range, how did each headline number run through the day?', page: 'Home tiles on Today, Yesterday or any one day', wide: true }, oneDayTiles),
    item({ title: 'Store MER against goal', range: r7, source: 'Store sales / all ad spend', real: rReal, who: who(r7) + (goalReal ? '' : ', goal is sample'), brandName: bn, answers: 'Is the store MER on goal, and how far over break-even?', page: 'Home MER tile, metric panel header' },
      h('div', { class: 'gx-bul' }, bullet({ value: merOf(L7), goal: goalMer, breakEven: beMer, label: 'Store MER' }))),
    item({ title: 'Ad spend by source', range: r7, source: 'Each platform’s own spend', real: rReal, who: who(r7), brandName: bn, answers: 'Where did the ad money go?', page: 'Home Ad spend tile' }, splitBar({ rows: spendRows, format: 'money', label: 'Ad spend by source' })),
    item({ title: 'Sources that add up', range: srcReal ? r7 : 'Nov 22 to 28', source: 'Spend: each platform · sales: Triple Whale pixel · the rest: store sales not credited to an ad', real: srcReal, who: who(r7), brandName: bn, why: srcReal ? null : 'Sample: the credited sales read did not answer', answers: 'Which source brought the sales, and does it add up to the store total?', page: 'Home Sources block, Reports by platform' },
      (() => { const ts = srcRows.reduce((t, x) => t + x.spend, 0) || 1, tl = srcRows.reduce((t, x) => t + x.sales, 0) || 1; return P.segBars({ bars: [{ label: 'Share of spend', parts: srcRows.filter(x => x.spend).map(x => ({ label: x.label, value: x.spend / ts, src: x.id })) }, { label: 'Share of sales', parts: srcRows.map(x => ({ label: x.label, value: x.sales / tl, src: x.id })) }], format: 'pct', max: 1, title: 'Sources that add up' }); })()),
    item({ title: 'Month pace', range: (goals ? '' : 'Sample plan · ') + 'Month to date, ' + mtd.length + ' of ' + dim + ' days', source: 'Bar: so far · tick: share of the month gone', real: rReal && !!goals, who: who('month to date'), why: rReal ? bn + ' month to date, the plan is sample (no plan typed for this month)' : null, brandName: bn, answers: 'Are we ahead of or behind the month’s plan?', page: 'Home Month pace, Plan Pace' }, monthPaceRows({ day: last, label: 'Month pace', rows: paceRows.map((r, i) => ({ label: r.label, value: r.value, plan: r.max, kind: i ? 'spend' : 'sales', format: 'money' })) })),
    item({ title: 'Store sales by day', range: r30 + ' · by day', source: 'Bars: this period · dashed: the 30 days before', real: rReal, who: who(r30), brandName: bn, answers: 'How did sales move day by day (a 2 to 31 day range draws one bar per day)?', page: 'Home, metric panel Bars' }, grain30.el),
    item({ title: 'Store sales by week', range: r90 + ' · ' + grainLabel(g90.grain), source: 'Day / Week switch for 32 to 120 days', real: rReal, who: who(r90), brandName: bn, answers: 'How did sales move week by week (cut edge weeks say how many days they hold)?', page: 'Home, metric panel, Reports month' }, h('div', { class: 'gx-tools' }, grainToggle({ info: g90, onChange: drawWeek })), weekBox),
    item({ title: 'Store MER by week', range: r90 + ' · by week', source: 'Each week’s sales / that week’s spend, never a mean of daily MERs', real: rReal, who: who(r90), brandName: bn, answers: 'Is MER holding week over week against goal?', page: 'Home, Plan Pace' }, lineArea({ width: WW(640), series: merWeek.map(x => ({ label: x.key, value: x.value })), format: 'ratio', height: 170, goal: goalMer, goalLabel: 'Goal ' + numText(goalMer, 'ratio'), marks: beMer ? [{ value: beMer, label: 'Break-even ' + numText(beMer, 'ratio'), kind: 'be' }] : [], tipLabel: p => 'Week of ' + pointName(p.label), title: 'Store MER by week' })),
    item({ title: 'Changes', range: range(addDays(last, -13), last), source: 'The change log, newest first', real: !!ch && chRows.length > 0 && realBrand, who: who('last 14 days'), brandName: bn, answers: 'What did the team change, who, and when?', page: 'Home Changes, Changes page', flush: true }, changeTable.el),
    item({ title: 'Coming up', range: lanesReal ? range(today, addDays(today, 13)) : 'Next 14 days', source: lanesReal ? 'The sale plan’s phases and scheduled changes on one day ruler' : 'Sales, sends, ad switches and stock on one day ruler', real: !!lanesReal, who: who('next 14 days'), brandName: bn, answers: 'What is about to happen on this brand?', page: 'Home Coming up, Plan Calendar', wide: true }, P.lanes({ ...(lanesReal || S.sampleLanes), width: WW(), title: 'Coming up' })),
  ];

  /* ---------- Ads ---------- */
  const m7 = D.meta7 && D.meta7.ok && D.meta7.v && D.meta7.v.state === 'ok' && D.meta7.v.series.length ? D.meta7.v : null;
  const abn = D.ab ? D.ab.name : bn;
  const mSeries = m7 ? m7.series.map(d => ({ date: d.date, spend: +d.spend || 0, revenue: +d.revenue || 0, purchases: +d.purchases || 0 })) : S.sampleRows(last).slice(-7).map(r => ({ date: r.date, spend: r.meta_spend, revenue: r.meta_spend * 2.1, purchases: Math.round(r.meta_spend / 38) }));
  const mReal = !!m7 && realBrand, mr = range(mSeries[0].date, mSeries[mSeries.length - 1].date);
  const mt = { spend: sum(mSeries, 'spend'), revenue: sum(mSeries, 'revenue'), purchases: sum(mSeries, 'purchases') };
  /* credited sales of 0 while spend > 0 is Triple Whale not read for these days, never a true zero */
  const notRead = mReal && mt.spend > 0 && !(mt.revenue > 0) && !(mt.purchases > 0);
  const kpi = (label, v, f, arr, credited) => h('div', { class: 'gx-kpi' + (credited && notRead ? ' nr' : '') }, h('span', { class: 'gx-tl' }, label), credited && notRead ? h('span', { class: 'bn bn-stat none' }, 'Not read') : bigNumber({ value: v, format: f, size: 'stat' }), credited && notRead ? h('span', { class: 'gx-nr' }, 'Triple Whale has no credit for these days yet') : spark(arr, { labels: mSeries.map(d => d.date), format: f, label: label + ' by day' }));
  const roasG = D.roasGoal && D.roasGoal.ok && D.roasGoal.v && D.roasGoal.v.value > 0 ? +D.roasGoal.v.value : 2.5;
  const mt3 = D.metaY && D.metaY.ok && D.metaY.v && D.metaY.v.state === 'ok' && D.metaY.v.campaigns.length ? D.metaY.v : null;
  const yd = D.y ? pointName(D.y) : 'Nov 28';
  const tree = mt3 ? mt3.campaigns.slice().sort((p, q) => (q.spend || 0) - (p.spend || 0)).slice(0, 8) : [
    { id: 'a', name: 'BFCM 2026 | New people', level: 'campaign', spend: 2840, purchases: 61, revenue: 6900, roas: 2.43, cpa: 46.56, platformPurchases: 88, children: [{ id: 'a1', name: 'Black Friday | New people', level: 'adset', spend: 2400, purchases: 52, revenue: 6100, roas: 2.54, cpa: 46.15, platformPurchases: 74 }, { id: 'a2', name: 'Black Friday | Past buyers', level: 'adset', spend: 440, purchases: 9, revenue: 800, roas: 1.82, cpa: 48.89, platformPurchases: 14 }] },
    { id: 'b', name: 'Evergreen | CBO', level: 'campaign', spend: 920, purchases: 19, revenue: 2210, roas: 2.4, cpa: 48.42, platformPurchases: 27 },
    { id: 'c', name: 'Creator videos', level: 'campaign', spend: 210, purchases: 0, revenue: 0, roas: 0, cpa: null, platformPurchases: 2 }];
  const maxSp = Math.max(1, ...tree.map(r => r.spend || 0));
  const treeTable = dataTable({ id: 'gallery.meta.tree', label: 'Meta campaigns', views: false, wrapNames: true, rows: tree, zeroFlag: { key: 'purchases', label: 'No sales' }, sort: { by: 'spend', dir: 'desc' },
    columns: [{ id: 'name', label: 'Campaign', pinned: true, format: 'text' }, { id: 'spend', label: 'Spend', format: 'money', cell: r => cellBar({ value: r.spend, max: maxSp, format: 'money' }) }, { id: 'purchases', label: 'Sales', format: 'count' },
      { id: 'roas', label: 'ROAS', format: 'ratio', cell: r => h('span', { class: 'gx-rc' }, h('span', { class: 'num' }, numText(r.roas, 'ratio')), miniBullet({ value: r.roas, goal: roasG })) }, { id: 'cpa', label: 'Cost per sale', format: 'money' }] });
  const truth = tree.filter(r => r.platformPurchases != null).slice(0, 6).map(r => ({ ...r, children: null }));
  const gapMax = Math.max(1, ...truth.map(r => div(r.platformPurchases, r.purchases) || 0));
  const truthTable = dataTable({ id: 'gallery.meta.truth', label: 'Meta and Triple Whale counts', views: false, chooser: false, wrapNames: true, rows: truth,
    columns: [{ id: 'name', label: 'Campaign', pinned: true, format: 'text' }, { id: 'platformPurchases', label: 'Meta says', format: 'count' }, { id: 'purchases', label: 'Triple Whale', format: 'count' },
      { id: 'gap', label: 'Gap', format: 'ratio', value: r => div(r.platformPurchases, r.purchases), cell: r => { const g = div(r.platformPurchases, r.purchases); return g == null ? h('span', { class: 'muted' }, 'No sales') : cellBar({ value: g, max: gapMax, format: 'ratio', tone: g > 1.5 ? 'under' : null }); } }] });
  const gt = S.sampleGoogleTypes, gsp = gt.reduce((t, x) => t + x.spend, 0), gsl = gt.reduce((t, x) => t + x.sales, 0);
  const adsG = [
    item({ title: 'Meta headline numbers', range: mr, source: 'Spend: Meta · sales: Triple Whale last platform click' + (notRead ? ' (not read for these days)' : ''), real: mReal, who: who(mr, abn), brandName: abn, answers: 'What did Meta spend and return this week, day by day?', page: 'Ads > Meta KPI strip', wide: true },
      h('div', { class: 'gx-kpis' }, kpi('Spend', mt.spend, 'money', mSeries.map(d => d.spend)), kpi('Credited sales', mt.revenue, 'money', mSeries.map(d => d.revenue), true), kpi('ROAS', div(mt.revenue, mt.spend), 'ratio', mSeries.map(d => div(d.revenue, d.spend)), true), kpi('Sales', mt.purchases, 'count', mSeries.map(d => d.purchases), true), kpi('Cost per sale', div(mt.spend, mt.purchases), 'money', mSeries.map(d => div(d.spend, d.purchases)), true))),
    item({ title: 'Spend and credited sales by day', range: mr + ' · by day', source: notRead ? 'Top: spend bars · credited sales: Triple Whale not read for these days' : 'Top: spend bars · bottom: credited sales' + (m7 && m7.byDay ? ' (read a day at a time)' : ', dashed the week before'), real: mReal, who: who(mr, abn), brandName: abn, answers: 'Did spend turn into sales each day?', page: 'Ads > Meta daily chart' },
      barsChart({ width: WW(640), series: mSeries.map(d => ({ date: d.date, value: d.spend })), format: 'money', height: 120, title: 'Meta spend by day' }),
      notRead ? h('p', { class: 'gx-nrp' }, 'Credited sales not read') : lineArea({ width: WW(640), series: mSeries.map(d => ({ date: d.date, value: d.revenue })), compare: m7 && !notRead && Array.isArray(m7.prev && m7.prev.series) ? m7.prev.series.map(d => ({ date: d.date, value: +d.revenue || 0 })) : null, format: 'money', height: 130, xLabels: 'all', compareLabel: 'Previous 7 days', title: 'Credited sales by day' })),
    item({ title: 'Campaigns', range: yd, source: 'Spend with an in-cell bar · ROAS with the goal tick · zero sales flagged', real: !!mt3 && realBrand, who: who(yd, abn), brandName: abn, answers: 'Which campaign, ad set and ad is on goal?', page: 'Ads > Meta tree (also Google, TikTok)', flush: true, wide: true }, treeTable.el),
    item({ title: 'Truth check', range: yd, source: 'Meta’s own count next to Triple Whale’s, the gap as a ratio', real: !!mt3 && realBrand, who: who(yd, abn), brandName: abn, answers: 'How far apart are Meta’s own count and the pixel’s?', page: 'Ads > Meta, Truth check column set', flush: true }, truthTable.el),
    item({ title: 'Budget pace', range: 'November so far', source: 'Bar: spent of the month budget · tick: the month gone', real: false, answers: 'Will each platform land on its budget?', page: 'Ads health line, Plan Pace' }, P.meterRows({ rows: S.sampleBudgets.map(x => ({ id: x.id, label: x.label, value: x.spent, max: x.budget, tick: x.tick })), format: 'money' })),
    item({ title: 'Google by type', range: 'Last 7 days', source: 'Share of spend over share of sales', real: false, answers: 'Which Google campaign type takes the money, and which returns it?', page: 'Ads > Google' },
      P.segBars({ bars: [{ label: 'Share of spend', parts: gt.map((x, i) => ({ label: x.label, value: x.spend / gsp, cls: 'g' + i })) }, { label: 'Share of sales', parts: gt.map((x, i) => ({ label: x.label, value: x.sales / gsl, cls: 'g' + i })) }], format: 'pct', max: 1, title: 'Google by type' })),
    item({ title: 'Search terms spend', range: 'Last 7 days', source: 'Sold / no sale / not shown by Google', real: false, answers: 'How much search money bought nothing?', page: 'Ads > Google search terms' }, splitBar({ rows: S.sampleSearchSpend, format: 'money', label: 'Search spend' })),
    item({ title: 'TikTok against goal', range: 'Last 7 days', source: 'Triple Whale last platform click', real: false, answers: 'Is TikTok on goal?', page: 'Ads > TikTok tiles' }, h('div', { class: 'gx-stack gx-bul' }, S.sampleTikTok.map(x => bullet({ ...x, label: x.label })))),
    item({ title: 'Amazon ledger', range: 'Last 7 days', source: 'Ordered sales down to net', real: false, answers: 'What does Amazon leave after fees and ads?', page: 'Ads > Amazon' }, P.waterfall({ rows: S.sampleAmazon, format: 'money', title: 'Amazon ledger' })),
  ];

  /* ---------- Creative ---------- */
  const A7 = D.ads7 && D.ads7.ok && Array.isArray(D.ads7.v) && D.ads7.v.length ? D.ads7.v.slice().sort((p, q) => (q.spend || 0) - (p.spend || 0)) : null;
  const ar = range(addDays(last, -6), last);
  const wall = (A7 || []).slice(0, 8);
  const stageRows = (A7 || []).slice(0, 16).map(a => ({ ...a, hook: a.mediaType === 'video' ? a.hook : null, hold: a.mediaType === 'video' ? a.hold : null })).sort((p, q) => (q.hook != null) - (p.hook != null)).slice(0, 8);
  const sampleStage = [{ id: 's1', name: 'Tour Wedge UGC, deal on top', hook: 0.31, hold: 0.12, ctr: 0.018, cpa: 34.2 }, { id: 's2', name: 'Range Glove static', hook: null, hold: null, ctr: 0.011, cpa: 48.9 }, { id: 's3', name: 'Founder story video', hook: 0.24, hold: 0.09, ctr: 0.009, cpa: 61.0 }];
  const SR = stageRows.length ? stageRows : sampleStage;
  const mx = k => Math.max(1e-9, ...SR.map(r => +r[k] || 0));
  const stageTable = dataTable({ id: 'gallery.stages', label: 'Hook, hold, click, buy', views: false, chooser: false, wrapNames: true, rows: SR,
    columns: [{ id: 'name', label: 'Ad', pinned: true, format: 'text' }, { id: 'hook', label: 'Hook', format: 'pct', cell: r => (r.hook == null ? h('span', { class: 'muted' }, 'Still') : cellBar({ value: r.hook, max: mx('hook'), format: 'pct' })) },
      { id: 'hold', label: 'Hold', format: 'pct', cell: r => (r.hold == null ? h('span', { class: 'muted' }, 'Still') : cellBar({ value: r.hold, max: mx('hold'), format: 'pct' })) }, { id: 'ctr', label: 'CTR', format: 'pct', cell: r => cellBar({ value: r.ctr, max: mx('ctr'), format: 'pct' }) }, { id: 'cpa', label: 'Cost per sale', format: 'money' }] });
  const fat = S.sampleFatigue();
  const creative = [
    item({ title: 'The ad wall', range: ar, source: 'Thumbnails: Meta · sales: Triple Whale last platform click', real: !!A7 && realBrand, who: who(ar), brandName: bn, answers: 'Which ads are spending, and are they on goal?', page: 'Creative > What works, Home Best ads, Reports', wide: true },
      wall.length ? h('div', { class: 'gx-wall' }, wall.map(a => adCard(a, { size: 'md', mode: 'data', goal: null }))) : h('p', { class: 'muted' }, 'No ads read for this range')),
    item({ title: 'Hook, hold, click, buy', range: ar, source: 'Meta delivery · cost per sale: Triple Whale', real: stageRows.length > 0 && realBrand, who: who(ar), brandName: bn, answers: 'Where does each ad lose people?', page: 'Creative > What works, Stages', flush: true }, stageTable.el),
    item({ title: 'New ads and launch pace', range: 'Last 12 weeks', source: 'Reached goal / missed / still in the wait window', real: false, answers: 'How many new ads went out each week, and how many won?', page: 'Creative > What works' },
      P.stackCols({ series: S.sampleLaunches(), keys: [{ id: 'hit', label: 'Reached goal', cls: 's0' }, { id: 'miss', label: 'Missed', cls: 's2' }, { id: 'wait', label: 'Still waiting', cls: 's3' }], format: 'count', title: 'New ads by week' })),
    item({ title: 'Fatigue', range: 'Last 14 days', source: 'Two panels, each on its own axis · day 7 marked · first and last value printed', real: false, answers: 'Is an ad wearing out (CTR down while frequency climbs)?', page: 'Creative > What works, ad detail' },
      P2.panelPair({ width: WW(640), labels: fat.map(p => p.label), a: { label: 'CTR', values: fat.map(p => p.ctr / 100), format: 'pct' }, b: { label: 'Frequency', values: fat.map(p => p.freq), format: 'ratio' }, divider: 6, dividerLabel: 'Day 7', title: 'CTR and frequency' })),
    item({ title: 'Before and after a change', range: '7 days before vs since', source: 'Cost per sale', real: false, answers: 'Did the change help?', page: 'Creative changes, Changes, Reports' }, P.dumbbell({ rows: S.sampleDumbbell, format: 'money', aLabel: '7 days before', bLabel: 'Since', title: 'Cost per sale before and after' })),
  ];

  /* ---------- Store ---------- */
  const st = D.store7 && D.store7.ok && D.store7.v && Array.isArray(D.store7.v.brands) && D.store7.v.brands[0] && D.store7.v.brands[0].cur ? D.store7.v.brands[0].cur : null;
  const stReal = !!st && realBrand;
  const cur = st || { gross: 104200, discounts: 14900, returns: 2100, shipping: 4300, revenue: 91500, sessions: 41200, carts: 3480, orders: 1180, new_revenue: 63100, returning_revenue: 28400, new_orders: 820, returning_orders: 360 };
  const NR14 = rows.slice(-14);
  const J0 = D.journeys[0];
  const firstProducts = ((J0.buy_next_product && J0.buy_next_product.top_by_column && J0.buy_next_product.top_by_column.order_1) || []).slice(0, 8);
  const ehr = S.sampleWeekHours();
  const store = [
    item({ title: 'Sales, spend and MER by day', range: r30 + ' · by day', source: 'Columns: store sales, dashed the 30 days before · lane: store MER with goal · Store sales: ' + scopeOf(okRows ? D.d90.v : null).label, real: rReal, who: who(r30), brandName: bn, answers: 'How did each day sell, and at what MER?', page: 'Store > Sales hero', wide: true },
      barsChart({ width: WW(920), series: pts(L30, 'sales'), compare: P30.map(r => +r.sales || 0), compareLabel: 'The 30 days before', format: 'money', height: 150, title: 'Store sales by day' }),
      lineArea({ width: WW(920), series: pts2(L30, r => div(r.sales, r.spend)), format: 'ratio', height: 110, goal: goalMer, goalLabel: 'Goal ' + numText(goalMer, 'ratio'), marks: beMer ? [{ value: beMer, label: 'Break-even', kind: 'be' }] : [], title: 'Store MER by day', area: false })),
    item({ title: 'Money walk', range: r7, source: 'Shopify: gross sales to store sales · Store sales: ' + STORE_SCOPE.all.label, real: stReal, who: who(r7), brandName: bn, answers: 'What came off gross sales before it reached the store total?', page: 'Store > Sales, metric panel Breakdown' },
      P.waterfall({ rows: [{ label: 'Gross sales', value: +cur.gross, kind: 'total' }, { label: 'Discounts', value: -cur.discounts }, { label: 'Returns', value: -cur.returns }, { label: 'Shipping charged', value: +cur.shipping }, { label: 'Store sales', value: +cur.revenue, kind: 'total' }], format: 'money', title: 'Money walk' })),
    item({ title: 'New and returning', range: range(NR14[0].date, last) + ' · by day', source: 'Triple Whale new vs returning revenue split', real: rReal, who: who(range(NR14[0].date, last)), brandName: bn, answers: 'How much of each day came from new customers?', page: 'Store > Sales, Customers' },
      P.stackCols({ series: NR14.map(r => ({ label: r.date, parts: [{ id: 'new', value: +r.new_rev || 0 }, { id: 'ret', value: +r.ret_rev || 0 }] })), keys: [{ id: 'new', label: 'New customers', cls: 's0' }, { id: 'ret', label: 'Returning', cls: 's2' }], format: 'money', title: 'New and returning sales' })),
    item({ title: 'Website funnel', range: r7, source: stReal ? 'Shopify sessions, carts and orders' : 'Sessions to orders', real: stReal, who: who(r7), brandName: bn, answers: 'Where do visitors drop out?', page: 'Store > Website' },
      P.funnelSteps({ steps: st ? [{ label: 'Sessions', value: +st.sessions }, { label: 'Added to cart', value: +st.carts }, { label: 'Orders', value: +st.orders }] : S.sampleFunnel, title: 'Website funnel' })),
    item({ title: 'First orders by product', range: J0.real ? 'Nov 30, 2025 to Nov 29, 2026' : 'Last 12 months', source: 'Each first order labeled by its main line', real: J0.real, who: J0.brand + ', first-time customers', brandName: J0.brand, answers: 'Which product brings new customers in?', page: 'Store > Products, Customers > Value' },
      P.rankBars({ rows: firstProducts.map(p => ({ label: p.name, value: p.customers, thumb: p.image_url })), format: 'count', unit: 'customers', title: 'First orders by product' })),
    item({ title: 'When people buy', range: 'Last 8 weeks', source: 'Orders by weekday and hour', real: false, answers: 'Which hours and days sell?', page: 'Store > Sales', wide: true },
      heatmap({ rows: ehr, cols: Array.from({ length: 24 }, (_, i) => (i % 12 || 12) + (i < 12 ? 'a' : 'p')), format: 'count', title: 'Orders by weekday and hour', rowHead: '', cellText: v => String(v) })),
    item({ title: 'Order value', range: 'Last 7 days', source: '320 orders, median marked', real: false, answers: 'What do people spend per order?', page: 'Metric panel, AOV' }, histogramOf(S.sampleOrderValues())),
    item({ title: 'Email share of store sales', range: r30 + ' · by day', source: 'Triple Whale email and SMS revenue / store sales', real: rReal, who: who(r30), brandName: bn, answers: 'How much of each day did email carry?', page: 'Store > Email and SMS' },
      lineArea({ width: WW(640), series: pts2(L30, r => div(r.email_rev, r.sales)), format: 'pct', height: 150, title: 'Email share by day' })),
    item({ title: 'Email sales by day', range: 'Last 14 days', source: 'Flows on the baseline, campaigns on top', real: false, answers: 'What did flows and campaigns each bring in?', page: 'Store > Email and SMS hero' },
      P.stackCols({ series: S.sampleEmailDays(last), keys: [{ id: 'flows', label: 'Flows', cls: 'e1' }, { id: 'camps', label: 'Campaigns', cls: 'e2' }], format: 'money', title: 'Email sales by day' })),
    item({ title: 'List growth', range: 'Last 14 days', source: 'Joined up, left down, net line', real: false, answers: 'Is the list growing?', page: 'Store > Email and SMS' }, P.mirrorCols({ series: S.sampleListGrowth(last), title: 'List growth' })),
    item({ title: 'Restocks', range: 'Factory orders', source: 'Placed to lands, late hatched', real: false, answers: 'When does stock land, and is any order late?', page: 'Store > Products' },
      P.lanes({ start: '2026-11-09', days: 46, today: 20, lanes: S.sampleRestocks.map(r => ({ label: r.label, items: [{ from: r.from, to: r.to, label: 'Ordered to lands', late: r.late }] })), title: 'Restocks' })),
  ];

  /* ---------- Customers (journey files) ---------- */
  const jBox = h('div', { class: 'gx-jbox' });
  const drawJ = j => swap(jBox, ...customersFor(j));
  const jPick = D.journeys.length > 1 ? segmented(D.journeys.map(j => ({ id: j.key, label: j.brand })), D.journeys[0].key, k => drawJ(D.journeys.find(j => j.key === k)), { label: 'Brand', size: 'sm' }) : null;
  drawJ(D.journeys[0]);
  const customers = [h('div', { class: 'gx-item wide gx-jhead' }, jPick ? h('div', { class: 'gx-tools' }, h('span', { class: 'gx-tl' }, 'Customer journeys for'), jPick) : null, jBox)];

  /* ---------- Plan ---------- */
  const cm = rows.filter(r => r.cm != null);
  const cmRows = (cm.length ? cm : S.sampleRows(last)).slice(-30);
  const cmReal = rReal && cm.length > 0;
  const prof = (cm.length ? L7 : S.sampleRows(last).slice(-7));
  const cumGoal = goals ? +goals.sales : 240000;
  let run = 0; const cumS = mtd.map(r => { run += +r.sales || 0; return { date: r.date, value: run }; });
  const goalLine = Array.from({ length: dim }, (_, i) => ({ value: cumGoal * (i + 1) / dim }));
  const dayLab = i => last.slice(0, 8) + String(i + 1).padStart(2, '0');
  const paceEnd = cumS.length ? cumS[cumS.length - 1].value / cumS.length * dim : null;
  const proj = cumS.length && cumS.length < dim ? Array.from({ length: dim }, (_, i) => ({ label: dayLab(i), value: i < cumS.length - 1 ? null : cumS[cumS.length - 1].value + (i - cumS.length + 1) * (cumS[cumS.length - 1].value / cumS.length) })) : null;
  const splitNow = [{ id: 'meta', label: 'Meta', value: sum(mtd, 'meta_spend') }, { id: 'google', label: 'Google', value: sum(mtd, 'google_spend') }].filter(x => x.value > 0);
  const plan = [
    item({ title: 'Running sales against the plan', range: 'Month to date, by day', source: 'Line: sales so far · dashed: the plan spread evenly · dotted: the same daily pace to the month end', real: rReal, who: who('month to date') + (goals ? '' : ', plan is sample'), brandName: bn, answers: 'Will the month land on plan?', page: 'Plan > Pace hero', wide: true },
      lineArea({ width: WW(920), area: true, series: [...cumS, ...goalLine.slice(cumS.length).map(() => ({ value: null }))].map((p, i) => ({ ...p, label: p.date || (last.slice(0, 8) + String(i + 1).padStart(2, '0')) })), compare: goalLine.map((p, i) => ({ ...p, label: dayLab(i) })), compareLabel: 'Plan', extra: proj ? [{ series: proj, label: 'At this pace: ' + numText(paceEnd, 'money') + ' by ' + pointName(dayLab(dim - 1)) }] : [], format: 'money', height: 200, title: 'Running store sales' })),
    item({ title: 'The month on a calendar', range: 'This month', source: 'A sales column in every day, one scale', real: rReal, who: who('this month') + (last.slice(5, 7) === '11' ? ', the sale band is sample' : ''), brandName: bn, answers: 'Which days carried the month?', page: 'Plan > Calendar month grid' },
      P.monthGrid({ days: Array.from({ length: dim }, (_, i) => { const d = last.slice(0, 8) + String(i + 1).padStart(2, '0'); const r = mtd.find(x => x.date === d); return { date: d, value: r ? +r.sales : null, sale: last.slice(5, 7) === '11' && d >= last.slice(0, 8) + '26' && d <= last.slice(0, 8) + '30' ? 'BFCM' : null }; }), format: 'money' })),
    item({ title: 'Where each dollar of sales went', range: range(prof[0].date, prof[prof.length - 1].date), source: 'Store sales less product, shipping, fees and ads', real: cmReal, who: who(r7), brandName: bn, answers: 'What is left after costs and ads?', page: 'Plan > Profit statement' },
      P.waterfall({ rows: [{ label: 'Store sales', value: sum(prof, 'sales'), kind: 'total' }, { label: 'Product cost', value: -sum(prof, 'cogs') }, { label: 'Shipping', value: -sum(prof, 'ship_cost') }, { label: 'Fees', value: -sum(prof, 'fees') }, { label: 'Ad spend', value: -sum(prof, 'spend') }, { label: 'Left after ads', value: sum(prof, 'sales') - sum(prof, 'cogs') - sum(prof, 'ship_cost') - sum(prof, 'fees') - sum(prof, 'spend'), kind: 'total' }], format: 'money', title: 'Where each dollar went' })),
    item({ title: 'Does each day cover its ads?', range: range(cmRows[0].date, cmRows[cmRows.length - 1].date) + ' · by day', source: 'Contribution after ads, above or below $0', real: cmReal, who: who(r30), brandName: bn, answers: 'Which days lost money after ads?', page: 'Plan > Profit' },
      P.diverging({ series: cmRows.map(r => ({ label: r.date, value: +r.cm || 0, note: [['Store sales', numText(r.sales, 'money')], ['Ad spend', numText(r.spend, 'money')]] })), format: 'money', title: 'Contribution after ads by day' })),
    item({ title: 'Budget split', range: 'This month vs next month', source: 'This month: spent · next month: the plan', real: false, why: rReal ? bn + ' spend so far; next month’s plan is sample' : null, answers: 'How does next month’s money split by platform?', page: 'Plan > Month plan' },
      P.segBars({ bars: [{ label: 'Spent so far', parts: (splitNow.length ? splitNow : S.samplePlanSplit.now).map(x => ({ label: x.label, value: x.value, src: x.id })) }, { label: 'Next month plan', parts: S.samplePlanSplit.next.map(x => ({ label: x.label, value: x.value, src: x.id })) }], format: 'money', title: 'Budget split' })),
  ];

  /* ---------- more Plan, Store and Creative forms from the page book (Sample until their sources exist) ---------- */
  const ue = S.sampleUnit;
  plan.push(
    item({ title: 'Profit by day under the spend steps', range: 'Last 21 days', source: 'Columns: left after ads · hatched cap: short of the plan · steps: ad spend', real: false, answers: 'Which days fell short of plan after a spend change?', page: 'Plan > Profit', wide: true }, P2.profitSteps({ series: S.sampleProfitDays(last), width: WW(920), title: 'Profit by day' })),
    item({ title: 'One first order, dollar by dollar', range: 'Last 30 days', source: 'Average first order split into costs and what is left', real: false, answers: 'Does a first order pay for its own costs and the cost of getting it?', page: 'Plan > Profit, Customers > Value' },
      P2.segBars({ bars: [{ label: 'First order', parts: [{ label: 'Spent', value: ue.aov, cls: 's1' }] }, { label: 'Where it went', parts: ue.parts }], format: 'money', max: Math.max(ue.aov, ue.parts.reduce((t, p) => t + p.value, 0)), labelW: 120, title: 'One first order' })));
  creative.push(
    item({ title: 'Creator ladder', range: 'Live now', source: '8 squares a creator: filled live, hatched waiting; a gap at 3, where a creator gets their own ad set', real: false, answers: 'Which creators have their own ad set, and who is close?', page: 'Creative > Creators' }, P2.squares({ rows: S.sampleCreators, slots: 8, bar: 3, title: 'Creator ladder' })));
  store.push(
    item({ title: 'Website steps, sessions as 100', range: 'Last 7 days', source: 'Each step as a share of sessions', real: false, answers: 'Where do visitors drop out, on one scale?', page: 'Store > Website' }, P.funnelSteps({ steps: S.sampleFunnel, title: 'Website steps' })),
    item({ title: 'Conversion, last week to this week', range: 'This week vs last', source: 'Points of conversion each step added or took away', real: false, answers: 'Which step moved the conversion rate?', page: 'Store > Website' }, P.waterfall({ rows: S.sampleBridge.map(r => ({ ...r, value: r.value / 100 })), format: 'pct', title: 'Conversion bridge', labelW: 190 })),
    item({ title: 'What the pixel saw', range: 'Last 7 days', source: 'Triple Whale pixel against Shopify', real: false, answers: 'How much of the store does the pixel see?', page: 'Store > Website' }, P.meterRows({ rows: S.sampleCoverage.map(r => ({ ...r })), format: 'count' })));

  /* ---------- Ad detail (Sample) ---------- */
  const ret = S.sampleRetention;
  const addetail = [
    item({ title: 'The ad’s life', range: 'Since launch', source: 'On and off spans, its ad set, and dated changes on one ruler', real: false, answers: 'When was the ad on, and what changed around it?', page: 'Ad detail header', wide: true }, P.lanes({ ...S.sampleAdLife, width: WW(), title: 'The ad’s life' })),
    item({ title: 'Sales by attribution window', range: 'Last 7 days', source: 'Meta windows next to Triple Whale last click', real: false, answers: 'How much does the count depend on the window?', page: 'Ad detail, Truth check', flush: true },
      dataTable({ id: 'gallery.ad.windows', label: 'Attribution windows', views: false, chooser: false, rows: S.sampleWindows, columns: [{ id: 'window', label: 'Window', pinned: true, format: 'text' }, { id: 'sales', label: 'Sales', format: 'count', cell: r => cellBar({ value: r.sales, max: 44, format: 'count' }) }, { id: 'cpa', label: 'Cost per sale', format: 'money' }] }).el),
    item({ title: 'Its ad set', range: 'Last 7 days', source: 'Share of the ad set’s spend per ad · the tick marks 70%, where one ad is the set’s anchor', real: false, answers: 'Is this ad the anchor of its set?', page: 'Ad detail, ad set first' },
      P2.segBars({ bars: [{ label: 'Ad set spend', parts: S.sampleSetSpend.map((x, i) => ({ label: x.label, value: x.value, cls: ['s0', 's1', 's2', 's3'][i] })), tick: 0.7, tickLabel: '70%' }], format: 'pct', max: 1, labelW: 110, title: 'Share of the ad set' })),
    item({ title: 'Video retention', range: 'Last 7 days', source: 'Share still watching at each quarter · gray: the median of the brand’s videos', real: false, answers: 'Where do people stop watching, against our usual video?', page: 'Ad detail' },
      multiLine({ width: WW(640), series: [{ label: 'This ad', strong: true, points: ret.labels.map((l, i) => ({ label: l, value: ret.ad[i] })) }, { label: 'Median video', points: ret.labels.map((l, i) => ({ label: l, value: ret.median[i] })) }], format: 'pct', title: 'Video retention' })),
    item({ title: 'Spend by placement', range: 'Last 7 days', source: 'Biggest placement first', real: false, answers: 'Where is Meta showing the ad?', page: 'Ad detail' }, P.rankBars({ rows: S.samplePlacements, format: 'money', unit: 'spend', share: true, title: 'Spend by placement' })),
    item({ title: 'First click, last click and Meta', range: 'Last 7 days', source: 'Hollow: first click · filled: last click · square: Meta’s own count', real: false, answers: 'Does the ad open sales, close them, or only claim them?', page: 'Ad detail, Customers > Overlap' },
      P.dumbbell({ rows: S.sampleClickSplit, format: 'count', aLabel: 'First click', bLabel: 'Last click', cLabel: 'Meta says', title: 'Sales by credit', labelW: 150 })),
  ];

  /* ---------- Sale day (Sample) ---------- */
  const sd0 = S.sampleSaleDay();
  const saleday = [
    item({ title: 'The sale day by hour', range: 'Today, so far', source: saleDayReal ? 'The sale phase on top · store sales, ad spend and running MER share one hour axis (orders by hour are not read yet)' : 'Phases on top · sales, orders, spend and running MER share one hour axis', real: !!saleDayReal, who: who('today so far'), brandName: bn, answers: 'How is the sale day running hour by hour?', page: 'Sale day', wide: true }, P2.hourPanels({ ...(saleDayReal || { phases: sd0.phases, panels: sd0.panels, now: sd0.now }), width: WW(920), title: 'Sale day by hour' })),
  ];

  /* ---------- Reports ---------- */
  const reports = [
    item({ title: 'Store sales, this week and last', range: r7 + ' · by day', source: 'Line: this week · dashed: the week before', real: rReal, who: who(r7), brandName: bn, answers: 'How did this week compare with last, day by day?', page: 'Reports hero line' },
      lineArea({ width: WW(640), series: pts(L7, 'sales'), compare: pts(P7, 'sales'), format: 'money', height: 170, xLabels: 'all', tick: p => new Date(p.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }), tipLabel: p => new Date(p.date + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }), compareLabel: 'Previous week', seriesLabel: r7, title: 'Store sales this week and last' })),
    item({ title: 'Day by day with MER', range: r7, source: 'Columns: store sales · steps: ad spend · lane: MER with goal', real: rReal, who: who(r7), brandName: bn, answers: 'What did each day sell and spend?', page: 'Reports day by day (week), week by week (month)' },
      barsChart({ width: WW(640), series: pts(L7, 'sales'), format: 'money', height: 120, title: 'Store sales by day' }),
      stepChart({ width: WW(640), series: pts(L7, 'spend'), format: 'money', height: 100, title: 'Ad spend by day' }),
      lineArea({ width: WW(640), series: pts2(L7, r => div(r.sales, r.spend)), format: 'ratio', height: 100, goal: goalMer, xLabels: 'all', area: false, title: 'Store MER by day' })),
    item({ title: 'By platform', range: r7, source: 'Spend share, one bar, then the table that adds up', real: rReal, who: who(r7), brandName: bn, answers: 'Where did the money go, and does it add up to total spend?', page: 'Reports by platform', flush: true },
      h('div', { class: 'gx-pad' }, splitBar({ rows: spendRows, format: 'money', label: 'Ad spend by platform' })),
      dataTable({ id: 'gallery.reports.platform', label: 'By platform', views: false, chooser: false, rows: spendRows.map(r => ({ id: r.id, name: r.label, spend: r.value, share: r.value / (allSp || 1) })), total: { id: 'total', name: 'Total', spend: allSp, share: 1 },
        columns: [{ id: 'name', label: 'Platform', pinned: true, format: 'text' }, { id: 'spend', label: 'Spend', format: 'money', cell: r => cellBar({ value: r.spend, max: allSp, format: 'money' }) }, { id: 'share', label: 'Share', format: 'pct' }] }).el),
    item({ title: 'Month pace', range: 'Month to date', source: 'Bar: store sales so far · tick: the month gone', real: rReal && !!goals, who: who('month to date'), brandName: bn, answers: 'Is the month on pace (weekly report only)?', page: 'Reports weekly' },
      h('div', { class: 'gx-bul' }, bullet({ value: sum(mtd, 'sales'), goal: cumGoal * gone, max: Math.max(cumGoal, sum(mtd, 'sales') * 1.1), format: 'money', label: 'Store sales to date' }))),
  ];

  /* ---------- Agency ---------- */
  const sd = D.standing && D.standing.ok && D.standing.v && D.standing.v.rows && D.standing.v.rows.length ? D.standing.v.rows.filter(r => r.mer != null) : null;
  const AR = sd ? sd.map(r => ({ id: r.id, name: r.name, mer: r.mer, goal: r.goal, sales: r.sales, spend: r.spend })) : S.AGENCY.map((r, i) => ({ id: 'a' + i, ...r }));
  const merMax = Math.max(1, ...AR.map(r => r.sales || 0));
  const allTable = dataTable({ id: 'gallery.agency.mer', label: 'All brands', views: false, chooser: false, wrapNames: true, rows: AR, sort: { by: 'sales', dir: 'desc' },
    columns: [{ id: 'name', label: 'Brand', pinned: true, format: 'text' }, { id: 'mer', label: 'Store MER', format: 'ratio', cell: r => h('span', { class: 'gx-rc' }, h('span', { class: 'num' }, numText(r.mer, 'ratio')), r.goal ? miniBullet({ value: r.mer, goal: r.goal }) : null) },
      { id: 'goal', label: 'KPI', format: 'ratio' }, { id: 'sales', label: 'Store sales', format: 'money', cell: r => cellBar({ value: r.sales, max: merMax, format: 'money' }) }, { id: 'spend', label: 'Ad spend', format: 'money' }] });
  const ai = S.sampleAiCost;
  const agency = [
    item({ title: 'All brands now', range: 'Today so far', source: 'The War Room’s stored check-in: store MER against each brand’s KPI', real: !!sd && realBrand, who: 'Every brand, today', brandName: 'All brands', answers: 'Which brand is under its KPI right now?', page: 'All brands, the MER strip', flush: true, wide: true }, allTable.el),
    item({ title: 'By hour, every brand', range: 'Today', source: 'Store sales in 24 slots per brand, each brand’s own time zone', real: bhReal, who: 'Every brand, today so far', brandName: 'All brands', answers: 'Is any brand stalling this afternoon?', page: 'All brands By hour' },
      h('div', { class: 'gx-mrows' }, bhReal ? bh.map(x => h('div', { class: 'gx-mrow' }, h('span', null, x.b.name), P.microBars(x.r.v.sales.slice(0, 24).map(v => v || 0), { label: x.b.name + ' sales by hour' })))
        : S.AGENCY.map((r, i) => h('div', { class: 'gx-mrow' }, h('span', null, r.name), P.microBars(S.sampleBrandHours(i), { label: r.name + ' sales by hour' }))))),
    item({ title: 'Profit by brand', range: 'Month to date', source: 'Contribution after ads, one zero line', real: false, answers: 'Which brands make money after ads?', page: 'All brands Profit, Money' },
      P.diverging({ series: S.AGENCY.map(r => ({ label: r.name, value: r.profit })), format: 'money', title: 'Contribution by brand' })),
    item({ title: 'Margin per client', range: 'This month', source: 'Money in against team cost', real: false, answers: 'Which client is worth the team’s time?', page: 'Money > Margin' }, P.dumbbell({ rows: S.sampleMargin.map(r => ({ label: r.label, a: r.cost, b: r.money })), format: 'money', aLabel: 'Team cost', bLabel: 'Money in', title: 'Margin per client', labelW: 150 })),
    item({ title: 'AI cost by client', range: 'This month', source: 'Dollars per kind, one hue', real: false, answers: 'Where does the AI money go?', page: 'Money > AI cost' }, heatmap({ rows: ai.rows, cols: ai.kinds, format: 'money', title: 'AI cost by client', cellText: v => numText(v, 'money') })),
    item({ title: 'Team load', range: 'Open work', source: 'Late first, then open, against a typed limit', real: false, answers: 'Who is overloaded?', page: 'Team' }, P.segBars({ bars: S.sampleTeam.map(t => ({ label: t.label, parts: [{ label: 'Late', value: t.late, cls: 'neg' }, { label: 'Open', value: t.open - t.late, cls: 's2' }] })), max: 14, format: 'count', title: 'Team load', labelW: 80 })),
  ];

  /* ---------- light and dark, side by side ---------- */
  const pane = theme => h('div', { class: 'gx-pane theme-' + theme, 'aria-label': theme === 'dark' ? 'Dark' : 'Light' }, h('p', { class: 'gx-pl' }, theme === 'dark' ? 'Dark' : 'Light'),
    block({ title: 'Store sales by hour', range: dayName, source: 'Bars: store sales · line: running MER', brand: bn, tag: 'h3', share: false, glow: true }, heroFor()),
    block({ title: 'Campaigns', range: yd, source: 'In-cell bars, goal ticks', brand: bn, tag: 'h3', share: false, flush: true }, dataTable({ id: 'gallery.theme.' + theme, label: 'Campaigns', views: false, chooser: false, wrapNames: true, rows: tree.slice(0, 5).map(r => ({ ...r, children: null })), zeroFlag: { key: 'purchases', label: 'No sales' },
      columns: [{ id: 'name', label: 'Campaign', pinned: true, format: 'text' }, { id: 'spend', label: 'Spend', format: 'money', cell: r => cellBar({ value: r.spend, max: maxSp, format: 'money' }) }, { id: 'roas', label: 'ROAS', format: 'ratio', cell: r => h('span', { class: 'gx-rc' }, h('span', { class: 'num' }, numText(r.roas, 'ratio')), miniBullet({ value: r.roas, goal: roasG })) }] }).el));
  const themes = h('section', { class: 'gx-group', id: 'gx-themes', 'aria-labelledby': 'gx-h-themes' }, h('h2', { class: 'gx-gh', id: 'gx-h-themes' }, 'Light and dark'),
    h('p', { class: 'gx-cap' }, h('span', { class: 'gx-tag' + (hReal ? ' real' : '') }, hReal ? 'Real' : 'Sample'), h('span', null, hReal ? who(dayName) + ' (table ' + yd + ')' : S.SAMPLE_BRAND), h('span', { class: 'gx-sep' }, '·'), h('span', null, 'The hero and one table in both themes, whatever the app theme is.')),
    h('div', { class: 'gx-panes' }, pane('light'), pane('dark')));

  return { adsBrand: abn, themes, home, ads: adsG, addetail, creative, store, customers, plan, saleday, reports, agency };
}

/* the order value histogram (kit histogram: equal bins from values, median marked) */
const histogramOf = vals => histogram({ width: WW(640), values: vals, format: 'money', unit: 'orders', title: 'Order value', median: true });

/* ---------- the Customers group for one journey set ---------- */
const phoneNow = () => typeof matchMedia === 'function' && matchMedia('(max-width: 600px)').matches;
const REV_DEF = 'Sales without tax: gross sales less discounts plus shipping charged, before refunds (the same line as store sales)';
function customersFor(j) {
  const real = j.real, src = j.brand, rng = (j.days_between && j.days_between.meta && j.days_between.meta.date_range) || { from: '2025-11-30', to: '2026-11-29' };
  const yr = pointName(rng.from) + ', ' + rng.from.slice(0, 4) + ' to ' + pointName(rng.to) + ', ' + rng.to.slice(0, 4);
  const yrP = yr + ' (the last day is partial)';
  const R = k => real && !j['sample_' + k];
  const base = { brandName: src, who: src + ', first orders ' + yr };
  const D = j.days_between || {};
  const steps = (D.steps || []).map(J.binsOf);
  const stepNames = ['1st to 2nd order', '2nd to 3rd order', '3rd to 4th order'];
  const histBox = h('div', { class: 'gx-hists' }, steps.map((st, i) => h('div', { class: 'gx-hist' }, h('p', { class: 'gx-tl' }, stepNames[i] + ' · ' + numText(st.customers, 'count') + ' customers'), P.binHist({ bins: st.bins, median: st.median, unit: 'customers', title: 'Days from the ' + stepNames[i] }))));
  const back = J.cameBack(D);
  const firstN = (D.meta && D.meta.first_order_customers) || null, everN = steps[0] ? steps[0].customers : null;
  const med2 = steps[0] ? steps[0].median : null;

  /* buy next: product (pictures) or category, 2 or 3 columns, with or without the no next order ends; a phone opens on 2 columns as a table */
  const phone = phoneNow();
  const flowState = { what: 'product', cols: phone ? 2 : 3, all: false };
  const flowBox = h('div');
  const drawFlow = () => {
    const src2 = flowState.what === 'product' ? j.buy_next_product : j.buy_next_category;
    const f = J.flowOf(src2, { cols: flowState.cols, withNoNext: flowState.all, thumbs: flowState.what === 'product' });
    swap(flowBox, flowChart({ width: WW(1240), columns: f.columns, links: f.links, columnLabels: ['First order', 'Second order', 'Third order'].slice(0, flowState.cols), format: 'count', valueLabel: 'Customers', title: flowState.what === 'product' ? 'First product to next product' : 'First category to next category', height: flowState.cols === 3 ? 520 : 440, view: phone ? 'table' : 'chart' }));
  };
  drawFlow();
  const flowTools = h('div', { class: 'gx-tools' },
    segmented([{ id: 'product', label: 'By product' }, { id: 'category', label: 'By category' }], 'product', v => { flowState.what = v; drawFlow(); }, { label: 'Flow by', size: 'sm' }),
    segmented([{ id: '2', label: 'Order 1 > 2' }, { id: '3', label: 'Order 1 > 2 > 3' }], String(flowState.cols), v => { flowState.cols = +v; drawFlow(); }, { label: 'Columns', size: 'sm' }),
    segmented([{ id: 'back', label: 'Came back only' }, { id: 'all', label: 'Everyone' }], 'back', v => { flowState.all = v === 'all'; drawFlow(); }, { label: 'Who', size: 'sm' }));

  /* cohort grid: share who ordered again, or money per customer against each row's own cost */
  const coh = mode => J.cohortRows(j.cohort_retention, mode);
  const cohBox = h('div');
  const drawCoh = mode => { const c = coh(mode); swap(cohBox, P2.cohortGrid({ rows: c.rows, cols: c.cols, mode, title: 'Cohort retention', rowHead: 'First order' })); };
  drawCoh('pct');
  const cm = coh('money').rows.filter(r => r.cost != null && r.cells[3] != null);
  const cohDumb = P.dumbbell({ rows: cm.map(r => ({ label: r.label, a: r.cost, b: r.cells[3] })), format: 'money', aLabel: 'Cost per new customer', bLabel: 'Worth by month 3', title: 'Cost to worth by month 3', labelW: 110 });

  /* LTV on a true day axis with the cost line */
  const L = j.ltv_curves || {}, cost = L.cost && L.cost.cost_per_new_customer != null ? +L.cost.cost_per_new_customer : null;
  const ltvBox = h('div');
  const drawLtv = by => swap(ltvBox, P2.ltvLines({ width: WW(1240), series: J.ltvSeries(L, by), focus: 0, cost, costLabel: 'Cost per new customer', title: 'Spent per customer' }));
  drawLtv('product');

  /* first product table with what the same people bought next (from the flow file) */
  const bnx = j.buy_next_product || {}, firsts = ((bnx.top_by_column && bnx.top_by_column.order_1) || []).slice(0, 6);
  const nextOf = name => (bnx.links || []).filter(l => l.from.col === 1 && l.from.name === name && l.to.col === 2 && !/^\(no /.test(l.to.name)).sort((a, b) => b.customers - a.customers);
  const img = new Map((bnx.nodes || []).map(n => [n.col + ':' + n.name, n.image_url]));
  const maxF = Math.max(1, ...firsts.map(f => f.customers));
  const prodTable = h('div', { class: 'gx-ptbl', role: 'table', 'aria-label': 'First products and what came next' },
    h('div', { class: 'gx-pr gx-phd', role: 'row' }, ['First product', 'Customers', 'Ordered again', 'Then bought'].map(t => h('span', { role: 'columnheader' }, t))),
    firsts.map(f => {
      const nx = nextOf(f.name), again = nx.reduce((t, l) => t + l.customers, 0);
      return h('div', { class: 'gx-pr', role: 'row' },
        h('span', { class: 'gx-pn', role: 'cell' }, f.image_url ? h('img', { src: f.image_url, alt: '', width: 32, height: 32, loading: 'lazy', class: 'gx-th' }) : null, h('span', null, f.name)),
        h('span', { role: 'cell' }, cellBar({ value: f.customers, max: maxF, format: 'count' })),
        h('span', { class: 'num', role: 'cell' }, numText(again / (f.customers || 1), 'pct')),
        h('span', { class: 'gx-chips', role: 'cell' }, nx.slice(0, 3).map(l => h('span', { class: 'gx-chip' }, img.get('2:' + l.to.name) ? h('img', { src: img.get('2:' + l.to.name), alt: '', width: 20, height: 20, loading: 'lazy' }) : null, (l.to.name === 'Other' ? 'Other products' : l.to.name) + ' · ' + numText(l.customers, 'count')))));
    }));

  /* overlap */
  const ov = J.overlapPct(j.channel_overlap);
  const cr = J.claimReal(j.channel_overlap);
  const pr = J.pathRows(j.channel_overlap);
  const pathBox = h('div');
  const drawPaths = v => swap(pathBox, v === 'list' ? P.rankBars({ rows: pr.rows, format: 'count', unit: 'orders', total: pr.total, share: true, title: 'Most common paths' })
    : (() => { const f = J.pathFlow(j.channel_overlap); return flowChart({ width: WW(720), columns: f.columns, links: f.links, columnLabels: ['First touch', 'Last touch'], format: 'count', valueLabel: 'Orders', title: 'First touch to last touch', height: 300 }); })());
  drawPaths('list');
  const ovOrders = numText(J.ordersOf(j.channel_overlap) || 0, 'count');
  const ovWho = src + ', ' + ovOrders + ' orders with a pixel row, ' + yrP;
  const perOrder = ' · per order, not per customer';
  const twice = cr ? cr.meta + cr.google - cr.real : 0;

  /* sample forms the page book asks for */
  const rt = S.sampleReturning, sv = S.sampleSecondValue;
  const samp = {};
  const share2 = (a, b) => a / ((a + b) || 1);
  return [
    h('h3', { class: 'gx-sub' }, 'Value tab'),
    h('div', { class: 'gx-grid' },
      item({ ...base, title: 'Spent per customer', range: 'Days after the first order', source: REV_DEF + ' · a point only counts customers old enough to reach it, hollow when that group is smaller than the point before · cost: all ad spend / first-time website customers', real: R('ltv_curves'), answers: 'What is a new customer worth over time, against what they cost?', page: 'Customers > Value', wide: true },
        h('div', { class: 'gx-tools' }, segmented([{ id: 'product', label: 'By first product' }, { id: 'channel', label: 'By first channel' }, { id: 'matured', label: 'A full year' }], 'product', drawLtv, { label: 'Lines by', size: 'sm' })), ltvBox),
      item({ ...base, title: 'Cohort retention', range: 'By first order month', source: 'Ordered again: share of each month’s new customers with another order that month · Spent: sales without tax per customer so far, gray under the month’s own cost, outlined where it first pays back', real: R('cohort_retention'), answers: 'Do newer customers come back and pay back sooner than older ones?', page: 'Customers > Value cohorts', wide: true },
        h('div', { class: 'gx-tools' }, segmented([{ id: 'pct', label: 'Ordered again' }, { id: 'money', label: 'Spent per customer' }], 'pct', drawCoh, { label: 'Cells show', size: 'sm' })), cohBox),
      item({ ...base, title: 'Cost to worth by month 3', range: 'By first order month', source: 'Hollow: that month’s ad spend per new customer · filled: spent per customer by month 3', real: R('cohort_retention'), answers: 'Which months’ customers paid back within 3 months?', page: 'Customers > Value cohorts' }, cohDumb),
      item({ ...base, title: 'First products and what came next', range: 'First, then second orders', source: 'Main line of each order · ordered again: share with any second order · chips: the top 3 second products', real: R('buy_next_product'), answers: 'Which first product brings customers back, and to what?', page: 'Customers > Value, Product table' }, prodTable),
      item({ ...samp, title: 'First order source vs repeat order source', range: 'Last 90 days', source: 'Hollow: share of first orders · filled: share of repeat orders', real: false, answers: 'Which source finds customers, and which brings them back?', page: 'Customers > Value, Source table' }, P.dumbbell({ rows: S.sampleSourceMix, format: 'pct', aLabel: 'First orders', bLabel: 'Repeat orders', title: 'Source mix', labelW: 150 })),
      item({ ...samp, title: 'Giveaway payback', range: 'Per giveaway', source: 'Back per $1 of giveaway spend at 30 and 90 days · tick: $1.00', real: false, answers: 'Did the giveaway money come back?', page: 'Customers > Value, Giveaway payback' },
        h('div', { class: 'gx-stack gx-bul' }, S.sampleGiveaway.flatMap(g => [bullet({ value: g.d30, goal: 1, format: 'money', max: 1.5, label: g.label + ', 30 days', status: null }), g.d90 != null ? bullet({ value: g.d90, goal: 1, format: 'money', max: 1.5, label: g.label + ', 90 days', status: null }) : h('p', { class: 'gx-tl' }, g.label + ', 90 days: too new')])))),
    h('h3', { class: 'gx-sub' }, 'Repeat'),
    h('div', { class: 'gx-grid' },
      item({ ...samp, title: 'Returning in this range', range: 'Last 30 days · tick: the 30 days before', source: 'Returning = bought before this range opened', real: false, answers: 'How much of this range came from people who had bought before?', page: 'Customers > Repeat', wide: true },
        P2.segBars({ bars: [
          { label: 'Orders', parts: [{ label: 'Returning', value: share2(rt.orders.back, rt.orders.fresh), cls: 's2' }, { label: 'New in this range', value: share2(rt.orders.fresh, rt.orders.back), cls: 's3' }], tick: rt.orders.prev, tickLabel: 'Before ' + numText(rt.orders.prev, 'pct') },
          { label: 'Sales', parts: [{ label: 'Returning', value: share2(rt.sales.back, rt.sales.fresh), cls: 's2' }, { label: 'New in this range', value: share2(rt.sales.fresh, rt.sales.back), cls: 's3' }], tick: rt.sales.prev, tickLabel: 'Before ' + numText(rt.sales.prev, 'pct') }], format: 'pct', max: 1, labelW: 80, width: WW(920), title: 'Returning in this range' })),
      item({ ...base, title: 'Came back by day', range: 'Days after the first order', source: 'Second paying order by each day · each day counts only customers old enough to reach it · hollow under 50', real: R('days_between'), answers: 'What share has come back by day 30, 90, 365?', page: 'Customers > Repeat', wide: true },
        firstN && everN ? h('p', { class: 'gx-fig' }, h('b', null, numText(everN / firstN, 'pct')), ' came back ever (' + numText(everN, 'count') + ' of ' + numText(firstN, 'count') + ', includes customers too new for a year)') : null,
        P2.dayStep({ width: WW(1240), points: back, median: med2, medianLabel: med2 != null ? 'Half of repeaters by day ' + P.dayText(med2) : null, title: 'Came back by day' })),
      item({ ...base, title: 'Days to the next order', range: 'Each order step', source: 'Customers per day bucket (0-7, 8-30, 31-60, 61-90, 91-180, 181-365, 365+), drawn as equal columns · median inside its bucket', real: R('days_between'), answers: 'How long until people buy a 2nd, 3rd and 4th time?', page: 'Customers > Repeat', wide: true }, histBox),
      (() => {
        const c = J.back90Cols(j);
        return item({ ...base, title: 'Came back within 90 days, by first order month', range: 'Last 14 first order months', source: 'Same 90 day horizon for every month · hatched: under 90 days old · customers under each column', real: R('cohort_retention') && !!(j.cohort_retention && j.cohort_retention.came_back_90), answers: 'Did a push bring customers who came back?', page: 'Customers > Repeat', wide: true },
          P2.monthCols({ cols: c.cols, ref: c.ref, refLabel: c.ref != null ? 'All months ' + numText(c.ref, 'pct') : '', width: WW(1240), title: 'Came back within 90 days' }));
      })(),
      item({ ...samp, title: 'Second order value', range: 'All time', source: 'First order average next to the returning order average', real: false, answers: 'Are second orders refills or upgrades?', page: 'Customers > Repeat' },
        h('p', { class: 'gx-fig' }, h('b', null, String(sv.perYear)), ' orders in the first year (' + numText(sv.yearCustomers, 'count') + ' customers)'),
        P2.segBars({ bars: [{ label: 'First order', parts: [{ label: 'First order', value: sv.first, cls: 's3' }] }, { label: 'Returning order', parts: [{ label: 'Returning order', value: sv.returning, cls: 's2' }] }], format: 'money', legend: false, labelW: 120, title: 'Second order value' })),
      item({ ...samp, title: 'Second orders by week', range: 'Last 13 weeks', source: 'Second orders stacked by source group', real: false, answers: 'Which source brings the second order?', page: 'Customers > Repeat' },
        P.stackCols({ series: S.sampleSecondWeeks(rng.to), keys: [{ id: 'paid', label: 'Paid ads', cls: 's2' }, { id: 'email', label: 'Email and SMS', cls: 'e1' }, { id: 'own', label: 'Own (organic, direct)', cls: 's3' }], format: 'count', title: 'Second orders by week' })),
      item({ ...base, title: 'Buy next', range: 'First, second and third orders', source: 'Each order labeled by its main line; top 8 per column, the rest as Other', real: R('buy_next_product'), answers: 'After the first product, what do people buy next?', page: 'Customers > Repeat, Second order was', wide: true }, flowTools, flowBox)),
    h('h3', { class: 'gx-sub' }, 'Channel overlap tab'),
    h('div', { class: 'gx-grid' },
      cr ? item({ ...base, who: ovWho, title: 'The real count', range: yr, source: 'Triple Whale pixel, every touch' + perOrder + ' · bar 3: orders with a pixel row, not the Shopify store total', real: R('channel_overlap'), answers: 'How many orders do the platforms count twice?', page: 'Customers > Channel overlap', wide: true },
        P2.segBars({ bars: [
          { label: 'Platforms claim', parts: [{ label: 'Meta', value: cr.meta, src: 'meta' }, { label: 'Google', value: cr.google, src: 'google' }] },
          { label: 'Real orders with a paid click', parts: [{ label: 'Meta only', value: cr.meta - cr.both, src: 'meta' }, { label: 'Both', value: cr.both, hatch: true, legend: 'Both (counted twice)' }, { label: 'Google only', value: cr.google - cr.both, src: 'google' }] },
          ...(cr.store ? [{ label: 'Orders with a pixel row', parts: [{ label: 'With a paid click', value: cr.real, cls: 's0' }, { label: 'No paid click', value: Math.max(0, cr.store - cr.real), cls: 's3' }] }] : [])],
        drop: { from: 1, over: 0, label: numText(twice, 'count') + ' counted twice (' + numText(twice / ((cr.meta + cr.google) || 1), 'pct') + ')' }, format: 'count', title: 'The real count', width: WW(1240), labelW: 210 })) : null,
      item({ ...samp, title: 'Solo and shared, per channel', range: 'Last 30 days', source: 'Solo: only this channel touched the order · hatched: another channel did too · one scale for every row', real: false, answers: 'Which channel mostly shares its orders?', page: 'Customers > Channel overlap, main table' },
        P2.segBars({ bars: S.sampleSolo.map(c => ({ label: c.label, parts: [{ label: 'Solo', value: c.solo, src: c.id, key: 'solo', legend: 'Solo (channel color)' }, { label: 'Shared', value: c.shared, hatch: true, legend: 'Shared' }] })), format: 'count', labelW: 120, title: 'Solo and shared' })),
      item({ ...samp, title: 'Who opens and who closes', range: 'Last 30 days', source: 'Opens: first click · closes: last click · email and SMS are last click only', real: false, answers: 'Which channel starts the sale and which finishes it?', page: 'Customers > Channel overlap' },
        P2.segBars({ bars: S.sampleRoles.map(c => { const t = c.opens + c.assists + c.closes; return { label: c.label + (c.lastOnly ? ' (last click only)' : ''), parts: [{ label: 'Opens', value: c.opens / t, cls: 's0' }, { label: 'Assists', value: c.assists / t, cls: 's1' }, { label: 'Closes', value: c.closes / t, cls: 's3' }] }; }), format: 'pct', max: 1, labelW: 170, title: 'Opens, assists, closes' })),
      item({ ...base, who: ovWho, title: 'Channel pairs', range: yr, source: 'Share of the ROW channel’s orders that also touched the COLUMN channel' + perOrder, real: R('channel_overlap'), answers: 'Which channel leans on which?', page: 'Customers > Channel overlap' },
        matrix({ labels: ov.labels, values: ov.values, format: 'pct', title: 'Channel pairs', cellText: v => numText(v, 'pct') })),
      item({ ...base, who: ovWho, title: 'Most common paths', range: yr, source: 'Channel order by click time, repeats collapsed · the rest and no known touch as Other paths, so shares add to 100%' + perOrder, real: R('channel_overlap'), answers: 'What is the normal way people buy?', page: 'Customers > Channel overlap' },
        h('div', { class: 'gx-tools' }, segmented([{ id: 'list', label: 'List' }, { id: 'flow', label: 'Flow' }], 'list', drawPaths, { label: 'Show as', size: 'sm' })), pathBox)),
  ];
}
