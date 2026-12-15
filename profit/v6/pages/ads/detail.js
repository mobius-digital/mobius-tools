/* Ads page: the ad detail in the side panel (Page book: ad-detail.md), read only. Opens from a tree row with
   ?panel=ad-<id> in the address, so a link or Back holds it. Tabs: Overview, Day by day, Orders.
   Chart decisions (2026-11-29):
     Overview     (redesign 2026-12-01) the ad big and playing in place, status and days live, six numbers (spend,
                  sales, ROAS, cost per sale, CTR, frequency), the suggestion or the goal read beside the ad set's
                  scorecard, a small spend and sales chart; under More numbers (drawn on first open): numbers,
                  funnel, delivery, Sales by attribution model, Share of ad set spend, Spend by placement, Video
                  retention, the copy
     Day by day   Spend and sales by day, CTR and frequency by day (moved from Creative > What works), Ad timeline
   Cut: "First click, last click and Meta" (its numbers are rows of Sales by attribution model).
   Numbers come from the metrics layer rows (adsTable, ads, ordersBehind) and the page's local reads (reads.js:
   adDaysAll, adCurves, adPlacements; GET only). Nothing here writes: for someone who may write, the page hands in
   o.actions (edit.js adEditActions: on or off, the budget), drawn in place of the read only line. */

import { srcIcon, h, ic, svgNode, pill, statusDot, swap, numText, gateChart, callChip, mediaBox, lightbox } from '../../kit.js';
import { openPanel, notConnected, skeleton, errorState, empty } from '../../kit.js';
import { hbar, BAR } from '../../kit/bar.js';
import { wholeColumn, columnText } from '../../kit/number.js';
import { pointName } from '../../kit/ember.js';
import { ordersBehind, changes, adsTable } from '../../metrics.js';
import { goalFor } from '../../goals.js';
import { fmtValue, NONE } from '../../fmt.js';
import { sourceLogo } from '../../icons.js';
import { modelLabel, modelOf, withModel } from '../../sources.js';
import { windowFor } from '../../window.js';
import { dailyChart, fitChart } from './chart.js';
import { adDaysAll, adCurves, adPlacements } from './reads.js';
import { goalRead, sheetTiles, setCard, isLeadAd, funnelRoute } from './model.js';
import { session } from '../../session.js';
import { adsStyles } from './style.js';
import { callFor } from '../../calls.js';
import { flattenAds, deliveryOf, attrRows, sumDays, setShareRows, placementRows, medianCurve, fadeRead, fadeWords, spansFrom, adChanges } from './model.js';
import { setShare, attrTable, placements, retention, ctrFrequency, timeline } from './adcharts.js';
import { isV7 } from '../../look.js';
import { panel, dayChart, dayRows, onOffSegments, onOffTimeline, daysFold, setStrip, isOnOff } from './adpop-v7.js';
/* the new look's styles load the first time a pop-out draws in the new look (read per render, so switching looks
   without a reload still gets them), and the panel waits for them so it never draws unstyled; every rule also sits
   behind html[data-look="v7"] .adx-v7, so the old look never loads or sees them */
let v7Styles = null, v7Ready = false;
export function v7StylesNow(v7 = isV7()) {
  if (!v7) return null;
  if (!v7Styles) v7Styles = import('./adpop-v7-style.js').then(m => { m.adpopV7Styles(); }).catch(() => {}).then(() => { v7Ready = true; });
  return v7Styles;
}

const f = (v, k, cur) => (v == null ? NONE : numText(v, k, { cur }));
const logo = id => srcIcon(id, { size: 12 });
const FORMAT = { video: 'Video', image: 'Static', carousel: 'Carousel' };
const panelWidth = () => (typeof innerWidth !== 'undefined' && innerWidth < 768 ? Math.max(300, innerWidth - 48) : 680);

function stat(label, value, src, sub) {
  return h('div', null, h('dt', null, src ? logo(src) : null, label), h('dd', { class: 'num' }, value, sub ? h('small', null, sub) : null));
}
function funnelRow(label, n, rate, base, nc) {
  /* a step no read serves yet: the team-only chip (fix 6), and no row at all for a client */
  if (nc) { const c = notConnected(label + ': not connected yet'); return c ? h('div', { class: 'fun-r nc' }, c) : null; }
  return h('div', { class: 'fun-r' }, h('span', null, label), h('span', { class: 'n' }, n == null ? NONE : fmtValue(n, 'count')),
    h('span', { class: 'bar', role: 'img', 'aria-label': rate == null ? 'No rate' : fmtValue(rate, 'pct') }, rate == null ? null : hbar({ value: rate, max: 1, height: BAR.row - 2 })),
    h('span', { class: 'b' }, rate == null ? (base || '') : fmtValue(rate, 'pct') + ' ' + base));
}
const rate = (a, b) => (a != null && b ? a / b : null);
/** A titled section of the sheet; null body = nothing drawn (a chart with no data is left out, never a sample). */
const section = (title, sub, body) => (body ? h('section', null, h('h3', { class: 'adp-s' }, title, sub ? h('small', null, sub) : null), body) : null);
/** A section that fills when its read answers. load() -> node or null (null hides the whole section). */
function lazySection(title, sub, load) {
  const body = h('div', null, skeleton('line', 3));
  const sec = h('section', null, h('h3', { class: 'adp-s' }, title, sub ? h('small', null, sub) : null), body);
  Promise.resolve().then(load).then(n => { if (n) swap(body, n); else sec.remove(); }, e => swap(body, errorState({ text: String((e && e.message) || e) })));
  return sec;
}

/** The new look: &adtab=days (or orders) in the address opens the pop-out on that tab, so a link can land on Day by day. */
function tabFromAddress() {
  try { const q = new URLSearchParams(String(location.hash || '').split('?')[1] || ''); const t = q.get('adtab'); return t === 'days' || t === 'orders' ? t : undefined; } catch { return undefined; }
}
/** The new look's lazy section: a white chart panel (adpop-v7.js panel) that fills when its read answers. */
function lazyPanel(title, sub, load) {
  const body = h('div', null, skeleton('line', 3));
  const sec = panel(title, sub, body);
  Promise.resolve().then(load).then(n => { if (n) swap(body, n); else sec.remove(); }, e => swap(body, errorState({ text: String((e && e.message) || e) })));
  return sec;
}

/* The funnel as one route (Construct routed-line): four stages on one hairline, each hop carrying its share of the step
   before as the ember part of the line, so the drop reads as length. The last hop changes source (Meta pixel to the
   attribution), so it is dashed and carries no share; CVR sits on Sales. Stacks on a phone. */
function routeEl(r, cur) {
  if (!r) return null;
  const pct = v => (v * 100).toFixed(1) + '%';
  const stage = s => h('li', { class: 'adx-rs' },
    h('span', { class: 'adx-rp' }, logo(s.src), s.label),
    h('b', { class: 'num' }, s.value == null ? NONE : numText(s.value, 'count', { cur })),
    s.money != null ? h('small', null, numText(s.money, 'money', { cur }) + ' ' + s.moneyWord) : null,
    s.note ? h('small', null, s.note) : null);
  const hop = (p, i) => h('li', { class: 'adx-rh' + (p.cross ? ' cross' : ''), 'aria-label': p.cross ? 'Sales are counted by Triple Whale' : p.raw == null ? 'Too few to rate' : pct(p.raw) + ' ' + p.of },
    p.cross ? h('i', { class: 'adx-rl dash', 'aria-hidden': 'true' }) : hbar({ value: p.rate || 0, max: 1, height: 6 }),
    h('span', { class: 'adx-rt', 'aria-hidden': 'true' }, p.cross ? 'Triple Whale' : p.raw == null ? 'Under 10' : pct(p.raw),
      p.of && p.raw != null ? h('small', null, ' ' + p.of) : null));
  const items = [];
  r.stages.forEach((s, i) => { items.push(stage(s)); if (i < r.hops.length) items.push(hop(r.hops[i], i)); });
  return h('ol', { class: 'adx-route', 'aria-label': 'Click to sale' }, items);
}

/** openAdPanel({ ad, adset, campaign, siblings, goal, goalCost, brand, win, model, onOpen }) */
export function openAdPanel(o) {
  const { ad, brand, win } = o;
  const cur = brand && brand.currency;
  const model = modelLabel(o.model, 'meta');
  /* the sheet carries its own styles: it also opens over Creative > What works, which does not load the Ads page's */
  adsStyles();
  return openPanel({
    key: 'ad-' + ad.id, title: ad.name || 'Ad', sub: [o.campaign && o.campaign.name, o.adset && o.adset.name].filter(Boolean).join(' › '),
    source: win.dates, width: 760,
    tabs: [{ id: 'top', label: 'Overview' }, { id: 'days', label: 'Day by day' }, { id: 'orders', label: 'Orders' }],
    tab: isV7() ? tabFromAddress() : undefined,
    render(body, { tab }) {
      /* the new look: wait for its styles (already loading with this module) so nothing flashes unstyled */
      const v7s = v7StylesNow();
      if (v7s && !v7Ready) { v7s.then(() => { if (body.isConnected) { body.replaceChildren(); this.render(body, { tab }); } }); return; }
      if (tab === 'days') return body.append(isV7() ? daysTabV7(o, cur, model) : daysTab(o, cur, model));
      if (tab === 'orders') { const t = ordersTab(o, cur, model); if (isV7()) t.classList.add('adx-v7'); return body.append(t); }
      /* a lead ad (its own row, its ad set or its campaign says leads): read its leads and the brand's cost per lead
         goal first, so it is never judged on ROAS and always has its verdict */
      if (!leadOf(o)) return body.append(overview(o, cur, model));
      body.append(skeleton('tile', 4));
      leadFill(o).then(o2 => { if (body.isConnected && tab === 'top') swap(body, overview(o2, cur, model)); },
        () => { if (body.isConnected) swap(body, overview({ ...o, ad: { ...o.ad, lead: true } }, cur, model)); });
    },
  });
}

/** openOrdersPanel({ row, brand, win, model }): the orders behind a campaign, ad set or ad cell. */
export function openOrdersPanel({ row, brand, win, model }) {
  const cur = brand && brand.currency, name = modelLabel(model, 'meta');
  return openPanel({ key: 'orders-' + row.id, title: 'Orders behind ' + (row.name || 'this row'), sub: win.dates, source: name, width: 720,
    render(body) { body.append(ordersTab({ ad: row, win }, cur, name)); } });
}

/* The Overview: the ad big and first, its name and status, the six numbers a buyer reads, the suggestion (or where
   it stands against goal) beside its ad set's scorecard (ad set first), a small spend and sales chart, and the rest
   folded under More numbers (drawn on first open, so its reads wait until asked). A lead ad reads leads and cost per
   lead, never ROAS. With no picture the ad is a short strip, so the numbers still lead. */
function overview(o, cur, model) {
  const { ad, adset, siblings = [], goal, goalCost, goalCpl } = o;
  const del = deliveryOf(ad.status);
  const lead = isLeadAd(ad) || leadOf(o);
  const resultSrc = o.model === 'platform' ? 'meta' : 'triple_whale';
  const goals = { goal, goalCost, goalCpl };
  const adL = lead ? { ...ad, lead: true } : ad;
  const client = isClientView();
  const hasPic = !!(ad.thumb || ad.full || ad.videoUrl);
  const media = mediaBox(ad, hasPic ? 'lg' : 'sm', { onImage: a => (a.thumb || a.full) && lightbox([{ kind: 'image', url: a.full || a.thumb, poster: a.thumb, name: a.name }]) });
  const days = ad.age != null ? Math.round(ad.age) : null;
  const link = ad.landingUrl || (ad.creative && ad.creative.link) || null;
  const tags = h('div', { class: 'adx-tags' },
    del ? statusDot(del === 'Live' ? 'good' : 'quiet', del) : null,
    days != null ? pill('quiet', days + (days === 1 ? ' day live' : ' days live')) : null,
    lead ? pill('quiet', 'Lead ad') : null,
    link ? h('a', { class: 'adx-link', href: link, target: '_blank', rel: 'noopener noreferrer' }, hostOf(link)) : null);
  const all = sheetTiles(adL, goals, { resultSrc });
  const funnel = all.some(t => t.group === 'funnel');
  const tileEl = t => {
    const v = t.value == null ? NONE : t.format === 'freq' ? t.value.toFixed(2) : numText(t.value, t.format, { cur });
    const under = t.goal != null ? h('small', { class: 'adx-kg' }, 'Goal ' + numText(t.goal, t.goalFormat || t.format, { cur }), t.tone ? h('span', { class: 'sr' }, t.tone === 'good' ? ', on goal' : ', off goal') : null)
      : t.sub ? h('small', { class: 'adx-kg' }, numText(t.sub.value, t.sub.format, { cur }) + ' in sales')
      : t.note ? h('small', { class: 'adx-kg' }, t.note) : null;
    return h('div', { class: 'adx-k' + (t.tone ? ' ' + t.tone : '') }, h('dt', null, t.src ? logo(t.src) : null, t.label), h('dd', { class: 'num' }, v), under);
  };
  /* with the funnel read: money first, then the funnel click to sale, two groups of four (Cole 12-15) */
  const tiles = !funnel ? h('dl', { class: 'adx-key' }, all.map(tileEl))
    : h('div', { class: 'adx-groups' }, h('p', { class: 'adx-kh' }, 'Click to sale'), routeEl(funnelRoute(adL, resultSrc), cur),
      h('dl', { class: 'adx-key g2', 'aria-label': 'Against goal' }, all.filter(t => t.key === 'roas' || t.key === 'cpa').map(tileEl)));
  const srcLine = lead ? 'Spend, leads, CTR, frequency and CPM from Meta. ' + o.win.dates + '.'
    : funnel ? `Sales, ROAS, CPA and CVR: ${srcName(o, model)}. Spend, clicks and CTR: Meta. ATC and checkouts: ${nb('Meta pixel')}. ${nb(o.win.dates)}.`
    : 'Sales, ROAS and CPA by ' + model + '. Spend, CTR and frequency from Meta. ' + o.win.dates + '.';
  const hero = h('div', { class: 'adx-hero' + (hasPic ? '' : ' nopic') },
    h('div', { class: 'adx-media' }, media, hasPic ? null : h('span', { class: 'adx-nopic' }, (FORMAT[ad.mediaType] || 'Ad') + ', no preview yet')),
    h('div', { class: 'adx-side' }, tags, tiles, h('p', { class: 'adx-src' }, funnel ? null : logo(lead ? 'meta' : resultSrc), h('span', null, srcLine))));

  /* the suggestion when the person's mode shows them, else where the ad stands against goal (data, not advice) */
  const read = goalRead(adL, goals);
  const goalLine = lead ? (goalCpl != null ? 'Goal cost per lead ' + numText(goalCpl, 'money_precise', { cur }) + '.' : 'Lead ads are judged on cost per lead; none is set.')
    : goal != null ? 'Goal ROAS ' + numText(goal, 'ratio') + (goalCost != null ? ', cost per sale ' + numText(goalCost, 'money', { cur }) : '') + '.'
      : goalCost != null ? 'Goal cost per sale ' + numText(goalCost, 'money', { cur }) + '.' : 'No goal set for this brand.';
  const callBox = h('section', { class: 'adx-card adx-call' },
    h('h3', { class: 'adp-s' }, 'This ad'),
    h('div', { class: 'adx-verdict ' + (read.state || 'none') }, h('i', { 'aria-hidden': 'true' }), h('b', null, read.words)),
    h('p', { class: 'adp-note' }, goalLine));
  Promise.resolve().then(() => callFor(o.brand, 'ad', ad.id)).then(c => {
    if (!c) return;
    /* the goal the rule judged on, when it is not the goal shown here (the call's own fact) */
    const used = (c.facts || []).find(f => f.label === 'Goal used' && f.tone === 'warn');
    callBox.replaceChildren(h('h3', { class: 'adp-s' }, 'Suggestion', h('small', null, c.origin === 'ai' ? 'AI' : 'Your rules')),
      h('div', { class: 'adx-callrow' }, callChip(c)),
      c.reason ? h('p', { class: 'adx-why', 'aria-hidden': 'true' }, c.reason) : null,
      c.rule ? h('p', { class: 'adp-note' }, 'Rule: ' + c.rule + '.') : null,
      used ? h('p', { class: 'adp-note adx-warn' }, used.value + '.') : null,
      h('p', { class: 'adp-note' }, 'Against goal: ' + read.words + '. ' + goalLine));
  }).catch(() => {});
  const sc = setCard(adset, siblings, adL, goals);
  const cell = (label, value, tone) => h('div', { class: tone || '' }, h('dt', null, label), h('dd', { class: 'num' }, value));
  const sibs = siblings.filter(s => s && s.id !== ad.id).slice(0, 6);
  const setBox = sc ? h('section', { class: 'adx-card adx-set' },
    h('h3', { class: 'adp-s' }, 'Its ad set', h('small', null, sc.ads ? sc.ads + (sc.ads === 1 ? ' ad' : ' ads') : '')),
    h('b', { class: 'adx-setn' }, sc.name),
    h('dl', { class: 'adx-mini' },
      cell('Spend', f(sc.spend, 'money', cur)),
      sc.lead ? null : cell('ROAS', f(sc.roas, 'ratio'), sc.read.state === 'meeting' ? 'good' : sc.read.state === 'under' ? 'bad' : ''),
      sc.lead ? null : cell(goal == null && goalCost != null ? 'CPA' : 'Sales', goal == null && goalCost != null ? f(sc.cpa, 'money_precise', cur) : f(sc.purchases, 'count')),
      cell('This ad’s share of spend', sc.share == null ? NONE : Math.round(sc.share * 100) + '%')),
    h('p', { class: 'adp-note' }, sc.read.words + '.'),
    sibs.length ? h('div', { class: 'adx-sibs', role: 'list', 'aria-label': 'Other ads in this ad set' }, sibs.map(s => {
      const b = h('button', { type: 'button', class: 'adx-sib', role: 'listitem', title: s.name || '' },
        s.thumb ? h('img', { src: s.thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'ph', 'aria-hidden': 'true' }, ic(s.mediaType === 'video' ? 'video' : 'image')),
        h('span', { class: 'adx-sibn' }, s.name || 'Ad'));
      if (o.onOpen) b.addEventListener('click', () => o.onOpen(s)); else b.disabled = true;
      return b;
    })) : null) : null;
  const pair = h('div', { class: 'adx-pair' + (setBox ? '' : ' one') }, setBox, callBox);

  /* a small spend and sales chart for the page's range (a lead ad: spend only); the new look draws it on a white panel */
  const chart = isV7() ? lazyPanel(lead ? 'Spend by day' : 'Spend and sales by day', o.win.dates + (lead ? ', Meta' : ', ' + model), async () => {
    const r = await adDaysAll(o.brand, ad.id, modelOf(o.model).send || 'lastPlatformClick');
    if (!r || r.state !== 'ok') return h('p', { class: 'v7-note' }, (r && r.stateNote) || 'The ad’s days did not load.');
    const rows = dayRows(r.days, o.win);
    if (!rows.length) return h('p', { class: 'v7-note' }, 'No days with spend in ' + o.win.dates + '.');
    return fitChart(width => dayChart({ rows, width, height: 150, partial: !!o.win.partial, spendOnly: lead, salesLabel: 'Sales, ' + model, cur, goal }), panelWidth());
  }) : lazySection(lead ? 'Spend by day' : 'Spend and sales by day', o.win.dates + (lead ? ', Meta' : ', ' + model), async () => {
    const r = await adDaysAll(o.brand, ad.id, modelOf(o.model).send || 'lastPlatformClick');
    if (!r || r.state !== 'ok') return h('p', { class: 'adp-note' }, (r && r.stateNote) || 'The ad’s days did not load.');
    const rows = r.days.filter(d => d.date >= o.win.from && d.date <= o.win.to).map(d => ({ date: d.date, spend: d.spend, sales: lead ? null : d.revenue, roas: null }));
    if (!rows.length) return h('p', { class: 'adp-note' }, 'No days with spend in ' + o.win.dates + '.');
    return fitChart(width => dailyChart({ days: rows, width, partial: !!o.win.partial, roasStrip: false, spendOnly: lead, salesLabel: 'Sales, ' + model }), panelWidth());
  });

  /* everything else, folded */
  const more = h('details', { class: 'adx-more' }, h('summary', null, h('span', null, 'More numbers'), h('small', null, 'Funnel, delivery, attribution models, placements, retention, copy')));
  let drawn = false;
  more.addEventListener('toggle', () => { if (more.open && !drawn) { drawn = true; more.append(moreNumbers(o, cur, model)); } });

  return h('div', { class: 'adp adx-sheet' + (isV7() ? ' adx-v7' : '') }, hero, pair, chart, more,
    client ? null : h('p', { class: 'adp-ro' }, 'Read only. Turning an ad off or changing a budget opens in the live app.'));
}
/* the attributed source in words: "Triple Whale last click", or the platform's own count */
const srcName = (o, model) => (o.model === 'platform' ? String(model) : /triple whale/i.test(model) ? String(model) : 'Triple Whale ' + String(model).toLowerCase());
const nb = t => String(t || '').replace(/ /g, '\u00a0');
const hostOf = u => { try { const x = new URL(u); return (x.host + x.pathname).replace(/\/$/, ''); } catch { return String(u); } };
/** Is this a lead ad? The ad row, its ad set or its campaign (a lead campaign's ads often carry no objective). */
const leadOf = o => isLeadAd(o.ad) || isLeadAd(o.adset) || isLeadAd(o.campaign);
/** The lead numbers a page did not hand over: the ad's leads (from the Meta tree when the row has none, as the What
    works read does) and the brand's cost per lead goal (goals.js, Brand settings or the agency band). */
async function leadFill(o) {
  const ad = { ...o.ad, lead: true };
  const [g, tree] = await Promise.all([
    o.goalCpl != null ? null : goalFor(o.brand, 'cpl', { platform: 'meta' }).catch(() => null),
    ad.leads != null ? null : adsTable(o.brand, 'meta', o.win, { model: o.model }).catch(() => null)]);
  if (tree && Array.isArray(tree.campaigns)) {
    const r = flattenAds(tree.campaigns).find(x => String(x.id) === String(ad.id));
    if (r) { ad.leads = r.leads; if (ad.cpm == null) ad.cpm = r.cpm; }
  }
  return { ...o, ad, goalCpl: o.goalCpl != null ? o.goalCpl : g && g.value != null ? g.value : null };
}
const isClientView = () => { const s = session(); return !!s && (s.role === 'client' || !!s.asClient); };

function moreNumbers(o, cur, model) {
  const { ad, adset, siblings = [], goal, goalCost } = o;
  const resultSrc = o.model === 'platform' ? 'meta' : 'triple_whale';
  const nums = h('dl', { class: 'adp-grid' },
    stat('Ad spend', f(ad.spend, 'money', cur), 'meta'),
    stat('Sales', f(ad.revenue, 'money', cur), resultSrc),
    stat(withModel('ROAS', o.model, 'meta'), f(ad.roas, 'ratio'), null, goal != null ? 'goal ' + numText(goal, 'ratio') : null),
    stat(withModel('CPA', o.model, 'meta'), f(ad.cpa, 'money_precise', cur), null, goalCost != null ? 'goal ' + f(goalCost, 'money', cur) : null),
    stat('Orders', f(ad.purchases, 'count'), resultSrc),
    stat('Orders (Meta)', f(ad.platformPurchases, 'count'), 'meta', ad.platformRevenue != null ? f(ad.platformRevenue, 'money', cur) : null));
  const funnel = h('div', { class: 'fun' },
    funnelRow('Impressions', ad.impressions, null, ''),
    funnelRow('Link clicks', ad.clicks, rate(ad.clicks, ad.impressions), 'of impressions'),
    funnelRow('Landing page views', null, null, '', true),
    funnelRow('ATC', ad.atc, rate(ad.atc, ad.clicks), 'of link clicks'),
    funnelRow('Checkouts', ad.checkouts, rate(ad.checkouts, ad.atc), 'of carts'),
    funnelRow('Orders', ad.purchases, rate(ad.purchases, ad.checkouts), 'of checkouts'),
    ad.atc != null || ad.checkouts != null ? h('p', { class: 'adp-note' }, 'ATC and checkouts are Meta pixel counts. Orders are ' + model + '.') : null);
  const delivery = h('dl', { class: 'adp-grid' },
    stat('CPM', f(ad.cpm, 'money_precise', cur), 'meta'), stat('CTR (link)', f(ad.ctr, 'pct'), 'meta'), stat('Frequency', ad.frequency == null ? NONE : ad.frequency.toFixed(2), 'meta'),
    stat('Hook rate', ad.mediaType && ad.mediaType !== 'video' ? 'Still image' : f(ad.hook, 'pct'), 'meta'), stat('Hold rate', ad.mediaType && ad.mediaType !== 'video' ? 'Still image' : f(ad.hold, 'pct'), 'meta'), stat('Cost per click', f(ad.cpc, 'money_precise', cur), 'meta'));

  /* Sales by attribution model: the ad's days under each model with a read, summed over the page range */
  const attr = gateChart('ad-detail-sales-by-attribution-model', () => lazySection('Sales by attribution model', o.win.dates, async () => {
    const reads = [['tw_first', 'fullFirstClick'], ['tw_pixel', 'lastPlatformClick'], ['platform', 'platform']];
    const noTw = Array.isArray(o.brand.connections) && !o.brand.connections.includes('triple_whale');
    const got = {};
    await Promise.all(reads.filter(([id]) => !noTw || id === 'platform').map(async ([id, send]) => {
      const r = await adDaysAll(o.brand, ad.id, send).catch(() => null);
      if (r && r.state === 'ok') got[id] = sumDays(r.days.filter(d => d.date >= o.win.from && d.date <= o.win.to));
    }));
    if (!Object.keys(got).length) return notConnected('The ad’s days did not load, so the models are not shown');
    const picked = modelOf(o.model).id === 'tw_last' ? null : modelOf(o.model).id;
    return attrTable({ rows: attrRows(got), picked, cur });
  }));

  /* Share of ad set spend: the set's ads in one color, track = 100% of the set's spend */
  const shareRows = adset && siblings.length ? setShareRows(siblings, adset.spend) : null;
  const share = shareRows && shareRows.length ? gateChart('ad-detail-share-of-ad-set-spend', () => section('Share of ad set spend', o.win.dates,
    setShare({ rows: shareRows, adId: ad.id, set: { name: adset.name, spend: adset.spend, roas: adset.roas }, goal, cur, onOpen: s => o.onOpen && o.onOpen(s) }))) : null;

  /* Spend by placement: Meta's split, track = 100% of this ad's spend */
  const place = gateChart('ad-detail-spend-by-placement', () => lazySection('Spend by placement', o.win.dates + ', Meta', async () => {
    const r = await adPlacements(ad.id, o.win);
    if (r.state === 'not_connected') return null;
    if (r.state !== 'ok') return notConnected('Placements did not load from Meta');
    const data = placementRows(r.rows);
    return data.rows.length ? placements({ data, cur }) : h('p', { class: 'ac-note' }, 'No placement spend in ' + o.win.dates + '.');
  }));

  /* Video retention: this ad against the brand's median video (the curves ride on the creative read) */
  const isVideo = ad.mediaType === 'video';
  const ret = gateChart('ad-detail-video-retention', () => (isVideo ? lazySection('Video retention', o.win.dates, async () => {
    const c = await adCurves(o.brand, o.win, modelOf(o.model).send || 'lastPlatformClick');
    if (c.state !== 'ok') return notConnected('Watch counts did not load');
    const curve = c.map.get(String(ad.id));
    if (!curve) return h('p', { class: 'ac-note' }, 'No watch counts for this ad in ' + o.win.dates + '.');
    return retention({ curve, median: medianCurve(c.videos), width: panelWidth() });
  }) : section('Video retention', null, h('p', { class: 'ac-note' }, 'Still image: no video retention.'))));

  return h('div', { class: 'adp' },
    section('All numbers', o.win.dates, nums),
    section('Funnel', 'each rate on its own base', funnel),
    section('Delivery', null, delivery),
    attr, share, place, ret,
    copySection(ad.creative),
    h('section', { class: 'nc-list' }, notConnected('Who saw it (age and gender): not connected yet'), ad.creative ? null : notConnected('The copy and landing page as run: not connected yet'), notConnected("The set's audience and exclusions: not connected yet")),
    (o.actions && o.actions()) || h('p', { class: 'adp-ro' }, 'Read only. Turning an ad off or changing a budget opens in the live app.'));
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
  const send = modelOf(o.model).send || 'lastPlatformClick';
  adDaysAll(o.brand, o.ad.id, send).then(r => {
    if (r.state !== 'ok') return swap(box, errorState({ text: r.stateNote || 'The ad’s days did not load' }));
    const all = r.days;
    const days = all.filter(d => d.date >= o.win.from && d.date <= o.win.to);
    const thumb = o.ad.thumb ? h('img', { class: 'adp-th', src: o.ad.thumb, alt: '', width: 28, height: 28 }) : null;
    /* 1. Spend and sales by day */
    const rows = days.map(d => ({ date: d.date, spend: d.spend, sales: d.revenue, roas: d.spend ? (d.revenue == null ? null : d.revenue / d.spend) : null }));
    const chart = rows.length ? section('Spend and sales by day', o.win.dates + ', ' + model,
      fitChart(width => dailyChart({ days: rows, goal: o.goal, width, partial: !!o.win.partial, salesLabel: 'Sales, ' + model, goalLabel: o.goal != null ? 'Goal ' + numText(o.goal, 'ratio') : null }), panelWidth())) : null;
    /* 2. CTR and frequency by day: the page range; the fading read is always the last 7 days against the 7 before */
    const fade = fadeRead(all);
    const cf = days.map(x => ({ ...x, ctr: x.ctr != null ? x.ctr : x.impressions ? (x.clicks || 0) / x.impressions : null }));
    const cfOk = cf.some(x => x.ctr != null) && cf.some(x => x.frequency != null);
    const ctr = gateChart('ad-detail-ctr-and-frequency-by-day', () => (cfOk ? h('section', null,
      h('h3', { class: 'adp-s adp-sh' }, thumb, h('span', null, 'CTR and frequency by day'), h('small', null, (o.ad.name || 'This ad') + ', ' + o.win.dates)),
      ctrFrequency({ days: cf, fade, words: fadeWords(fade), width: panelWidth() })) : null));
    /* 3. Ad timeline since launch: on spans from days with spend, changes from the Change Log */
    const tl = gateChart('ad-detail-ad-timeline', () => (all.length ? lazySection('Ad timeline', 'Since launch' + (all.length >= 90 ? ', last 90 days' : ''), async () => {
      const from = all[0].date, to = all[all.length - 1].date;
      const w = windowFor(o.brand, { preset: 'custom', from, to });
      const ch = await changes(o.brand, w).catch(() => null);
      const list = ch && ch.state === 'ok' ? adChanges(ch.rows, { adId: o.ad.id, adsetId: o.adset && o.adset.id }).slice().reverse() : [];
      return h('div', null, timeline({ spans: spansFrom(all), changes: list.map(c => ({ at: c.at, actor: c.actor, summary: c.summary || c.objectName || '' })), from, to, tz: o.brand.tz, logRead: !!(ch && ch.state === 'ok') }),
        !ch || ch.state !== 'ok' ? notConnected('The change log did not answer, so changes are not marked') : null);
    }) : null));
    /* rule 5: a money column holding $1,000 or more is whole dollars all the way down; days read 'Nov 28' */
    const wS = wholeColumn(days.map(d => d.spend), 'money'), wR = wholeColumn(days.map(d => d.revenue), 'money');
    const money = (v, whole) => (v == null ? NONE : columnText(v, 'money', { cur, whole }));
    const table = days.length ? h('div', { class: 'st-wrap' }, h('table', { class: 'st' }, h('thead', null, h('tr', null, h('th', null, 'Day'), h('th', { class: 'r' }, 'Spend'), h('th', { class: 'r' }, 'Sales, ' + model), h('th', { class: 'r' }, 'Orders'))),
      h('tbody', null, days.slice().reverse().map(d => h('tr', null, h('td', null, pointName(d.date) + (d.pending ? ' (sales not synced yet)' : '')), h('td', { class: 'r' }, money(d.spend, wS)), h('td', { class: 'r' }, money(d.revenue, wR)), h('td', { class: 'r' }, f(d.purchases, 'count'))))))) : null;
    swap(box, ...[chart, ctr, tl, table].filter(Boolean));
    if (!days.length) box.prepend(empty({ title: 'No days with spend in ' + o.win.dates }));
  }, e => swap(box, errorState({ text: String((e && e.message) || e) })));
  return box;
}

/* The new look's Day by day (Cole, Dec 1: charts before tables, a clear on and off, no cream): the ad set strip (ad set
   first), spend and sales by day as a chart with the day table folded under it, the ad's On and Off stretches with
   their dates and the changes that explain them, then CTR and frequency on white with the last 7 days ruled off.
   The same reads and the same numbers as daysTab. */
function daysTabV7(o, cur, model) {
  const box = h('div', { class: 'adp adx-v7' }, skeleton('chart'));
  const send = modelOf(o.model).send || 'lastPlatformClick';
  const lead = isLeadAd(o.ad) || leadOf(o);
  const sc = setCard(o.adset, o.siblings || [], lead ? { ...o.ad, lead: true } : o.ad, { goal: o.goal, goalCost: o.goalCost, goalCpl: o.goalCpl });
  const strip = setStrip(sc, { goal: o.goal, goalCost: o.goalCost, cur });
  adDaysAll(o.brand, o.ad.id, send).then(r => {
    if (r.state !== 'ok') return swap(box, strip, errorState({ text: r.stateNote || 'The ad’s days did not load' }));
    const all = r.days;
    const days = all.filter(d => d.date >= o.win.from && d.date <= o.win.to);
    /* 1. Spend and sales by day, the table folded under it */
    const rows = dayRows(all, o.win);
    const chart = rows.length ? panel(lead ? 'Spend by day' : 'Spend and sales by day', o.win.dates + (lead ? ', Meta' : ', ' + model),
      fitChart(width => dayChart({ rows, width, partial: !!o.win.partial, spendOnly: lead, salesLabel: 'Sales, ' + model, cur, goal: o.goal }), panelWidth()),
      daysFold({ days, model, cur })) : null;
    /* 2. On and off since launch: every day from the first spend to the last read day (or to the window's end when
          the ad is off now), each stretch labeled with its dates; the Change Log says why where it can */
    const live = deliveryOf(o.ad.status) === 'Live';
    const lastRead = all.length ? all[all.length - 1].date : null;
    const end = lastRead && !live && o.ad.status && o.win.to > lastRead ? o.win.to : lastRead;
    const segs = onOffSegments(all, { to: end });
    const tl = gateChart('ad-detail-ad-timeline', () => (segs.length ? lazyPanel('On and off', 'Since launch' + (all.length >= 90 ? ', last 90 days' : ''), async () => {
      const from = segs[0].from, to = segs[segs.length - 1].to;
      const w = windowFor(o.brand, { preset: 'custom', from, to });
      const ch = await changes(o.brand, w).catch(() => null);
      /* the ad's own rows, and its ad set's on or off by the Change Log's category (never by the words in a summary) */
      const set = o.adset && o.adset.id != null ? String(o.adset.id) : null;
      const list = ch && ch.state === 'ok' ? (ch.rows || []).filter(c => c && (String(c.objectId) === String(o.ad.id) || (set && String(c.objectId) === set && isOnOff(c)))).slice().reverse() : [];
      return onOffTimeline({ segments: segs, changes: list.map(c => ({ at: c.at, actor: c.actor, category: c.category || null, summary: c.summary || c.objectName || '' })), tz: o.brand.tz, cur, logRead: !!(ch && ch.state === 'ok') });
    }) : null));
    /* 3. CTR and frequency by day */
    const fade = fadeRead(all);
    /* every date on the axis, as in the day chart: an Off day keeps its place (no reading, no squeezed axis) */
    const byDate = new Map(days.map(x => [x.date, x]));
    const cf = rows.map(rw => byDate.get(rw.date) || { date: rw.date, ctr: null, frequency: null }).map(x => ({ ...x, ctr: x.ctr != null ? x.ctr : x.impressions ? (x.clicks || 0) / x.impressions : null }));
    const cfOk = cf.some(x => x.ctr != null) && cf.some(x => x.frequency != null);
    const ctr = gateChart('ad-detail-ctr-and-frequency-by-day', () => (cfOk ? panel('CTR and frequency by day', o.win.dates + ', Meta',
      ctrFrequency({ days: cf, fade, words: fadeWords(fade), width: panelWidth() - 36, rule: true })) : null));
    swap(box, ...[strip, chart, tl, ctr].filter(Boolean));
    if (!days.length) box.append(empty({ title: 'No days with spend in ' + o.win.dates }));
  }, e => swap(box, strip, errorState({ text: String((e && e.message) || e) })));
  return box;
}

/* an order or click date reads 'Nov 29' like every other date in the app (an ISO day from the read) */
const dayText = d => (!d ? '' : /^\d{4}-\d{2}-\d{2}/.test(String(d)) ? pointName(String(d).slice(0, 10)) : String(d));
function ordersTab(o, cur, model) {
  const box = h('div', { class: 'adp' });
  if (!o.ad.ordersRoute) { box.append(h('p', { class: 'adp-note' }, "Meta does not share the orders behind its own count. Pick First click or Last click to see the orders.")); return box; }
  box.append(skeleton('line', 6));
  ordersBehind(o.ad.ordersRoute).then(r => {
    if (r.state === 'error') return swap(box, errorState({ text: r.note || 'Could not read the orders' }));
    if (!r.orders.length) return swap(box, empty({ title: 'No orders credited to this row in ' + o.win.dates }));
    const listed = r.orders.reduce((t, x) => t + (x.total || 0), 0);
    const nNew = r.orders.filter(x => x.isNew).length;
    swap(box,
      h('dl', { class: 'adp-grid' }, stat('Orders', fmtValue(r.orders.length, 'count'), 'triple_whale'), stat('New customers', fmtValue(nNew, 'count')), stat('Returning', fmtValue(r.orders.length - nNew, 'count'))),
      h('p', { class: 'adp-note' }, 'Credited by ' + model + '. ' + (r.capped ? 'From the newest 300 touches. ' : '') +
        'Listed orders add to ' + f(listed, 'money_precise', cur) + '; the cell says ' + f(o.ad.revenue, 'money_precise', cur) + '.'),
      h('div', { class: 'st-wrap' }, h('table', { class: 'st' }, h('thead', null, h('tr', null, h('th', null, 'Order'), h('th', null, 'Date'), h('th', { class: 'r' }, 'Total'), h('th', null, 'Customer'), h('th', null, 'Clicked'))),
        h('tbody', null, r.orders.map(x => h('tr', null, h('td', null, x.id), h('td', null, dayText(x.date)), h('td', { class: 'r' }, f(x.total, 'money_precise', cur)), h('td', null, x.isNew ? 'New' : 'Returning'), h('td', null, dayText(x.clickDate))))))));
  }, e => swap(box, errorState({ text: String((e && e.message) || e) })));
  return box;
}
