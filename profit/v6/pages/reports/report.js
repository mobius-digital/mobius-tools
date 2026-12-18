/* Reports > Weekly and Monthly: the client report as a page. One page for everyone (owner answer 14).
   Order: the cover (period, state, store sales, the four numbers, our read), the month pace, by platform with the
   adds-up bar, day by day (week by week on a monthly), best ads, what we changed, what we learned and the plan, the
   store strip. Every report opens from the head (a drawer), never a list at the foot.
   Frozen means frozen: a Sent report draws the numbers it was sent with (ah GET /api/report, data_json) and says
   so; "Live now" shows only when the live store number moved. Switching the model off the one it was sent in
   re-reads the live period in that model, with a chip saying so.
   Data only: no written analysis. Our read is the team's approved text when the report was sent; before that it
   is a quiet placeholder. Every number comes from metrics.js or the frozen copy; the few sums the page needs are in
   model.js and listed as open.
   2026-12-01 (v6 Meetings + Reports plan 4.2): a DRAFT draws its frozen numbers too (the numbers that will be sent,
   "Numbers as they will be sent, made <time>"); live numbers only when no report row exists. The team panel
   (panel.js) replaces the old preview editor: Draft the read, edit, approve, send, all through write.js. It is
   never drawn and its team-only read is never asked for in "See as client" or for a client.
   2026-12-01 (report builder PR B): the page draws its blocks in a LAYOUT's order (kit/blocks-catalog.js layoutOrder).
   A sent report draws the layout frozen onto it (data.layout); a draft, or dates with no report yet, draw the brand's
   live layout for the team; a client and See as client never read layouts (a sent report's frozen order only, private
   blocks left out). No layout = today's order, drawn exactly as before. How we read it and The numbers sit in the
   cover (the top zone); the rest follow in order. The team gets a "Report layout" button (builder.js). */

import { h, ic, svgNode, pill, addStyles } from '../../kit.js';
import { block, heroNumber, notConnected, clientView } from '../../kit/blocks.js';
import { grainChart, phoneWidth } from '../../kit/ember.js';
import { kpiTile, changeChip } from '../../kit/tile.js';
import { title } from '../../defs.js';
import { creditBySource, fullyLoadedMerFrom } from '../../metrics.js';
import { salesByChannel as channelTable } from '../../kit/channels.js';
import { monthPlan, monthPaceRows } from '../../kit/monthpace.js';
import { dayTable } from './parts.js';
import { adCard } from '../../kit/adcard.js';
import { shareButton } from '../../kit/share.js';
import { openPanel } from '../../kit/panel.js';
import { empty } from '../../kit/states.js';
import { storeSales, adSpend, storeMer, newCustomers, cac, aov, orders, creditedSales, roas, changes, scopeOf } from '../../metrics.js';
import { goalFor, breakEvenFor } from '../../goals.js';
import { windowFor, localDate, setChoice } from '../../window.js';
import { modelLabel, modelOf } from '../../sources.js';
import { sourceLogo } from '../../icons.js';
import { isSample } from '../../data.js';
import { fmtValue, datesLabel, relativeTime, NONE } from '../../fmt.js';
import { refresh, currentRoute } from '../../router.js';
import { can } from '../../session.js';
import { periodFor, stepPeriod, latestPeriod, periodName, nextName, startFromQuery, withStart, platformRows, spendUnread, isPlatformChange, addsUpLine, reportRowFor, reportState, bestAds, addDays, plainNote,
  fromFrozen, FROZEN_MODEL, liveMoved, withEmailRow, channelSpendRows, everyDayRead, onPeriodDays, weekBuckets, paceMonth, tileMissing, goalName, splitDates, mergeChanges } from './model.js';
import { reportList, reportFrozen, adsWithState, reportLayouts, realMonthPlan } from './reads.js';
import { BLOCK, DEFAULT_ORDER, layoutOrder } from '../../kit/blocks-catalog.js';
import { usedLayout, liveFrom } from './layout.js';
import { openBuilder, onReportOf } from './builder.js';
import { reportPanel, loadPanel } from './panel.js';
import { confirm as confirmBox, toast } from '../../kit/overlay.js';
import { adCreatives, sourceRows, storeFunnel, changeSplit, plainStatus } from '../../metrics.js';
import { numText } from '../../kit/number.js';
import { grainFor } from '../../kit/grain.js';
import { CSS } from './styles.js';
import { isV7 } from '../../look.js';
import { sampleThumb } from '../creative/ww/sample.js';

/* the frozen copy's name: sent, or the draft that will be sent */
const asSent = d => (d.sent ? 'Report as sent' : 'Report draft');
const KIND_WORD = { weekly: 'Weekly report', monthly: 'Monthly report' };
const PREV_WORD = { weekly: 'Previous week', monthly: 'Previous month' };
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = s => MONTH[+s.slice(5, 7) - 1];
const query = () => String(location.hash).split('?')[1] || '';
const base = () => String(location.hash).split('?')[0];
const hrefFor = start => base() + (withStart(query(), start) ? '?' + withStart(query(), start) : '');
/* every number a person reads goes through the one number rule (kit/number.js): $1,000 and up no cents, under
   $1,000 cents, ratios two decimals */
const v = m => (m && m.value != null ? numText(m.value, m.format, { cur: m.currency }) : NONE);
const whole = x => (x == null ? NONE : numText(x, 'money'));
const rx = x => (x == null ? '' : numText(x, 'ratio'));
/* Team view only: "not connected yet" chips are our workings; a client (or a shared view with no team login) never
   sees them. Set once per render. */
let TEAM = true;
const nc = txt => (TEAM ? notConnected(txt) : null);
/* the grain words for a chart subtitle: a week or a month is drawn by day (the grain rule, kit/grain.js) */
const grainWord = p => grainFor({ from: p.from, to: p.to }).label;
/* the previous period by day: a sent report keeps only the previous totals, so its dashed line is the live read of
   the same earlier dates, labeled as live */
function prevDays(d) {
  if (d.store.compareSeries && d.store.compareSeries.length) return { series: d.store.compareSeries, live: false };
  if (d.useFrozen && d.live.store.compareSeries && d.live.store.compareSeries.length) return { series: d.live.store.compareSeries, live: true };
  return null;
}
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dayShort = s => WD[new Date(s + 'T12:00:00Z').getUTCDay()] + ' ' + (+s.slice(8, 10));
const stamp = (iso, tz) => { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).formatToParts(new Date(iso)).map(x => [x.type, x.value])); return `${p.weekday} ${p.month} ${p.day}, ${p.hour}:${p.minute} ${p.dayPeriod}`; } catch { return ''; } };
/* the sample world can show the client's view (?as=client in the address) to prove what a client never sees */
/* a client login, the team's "See as client" (profile menu), or ?as=client in the sample world */
const asClient = () => clientView() || (isSample() && /(^|&)as=client(&|$)/.test(query()));
const canEdit = ctx => !asClient() && can(ctx.session);
/* a goal's name in the one number rule (ratios two decimals) */
const gName = g => goalName(g, (x, f) => numText(x, f));
/* the change log for a window, paged by halves while an answer fills its limit (the route returns the newest 2000
   events first, so a busy month would drop the team's early changes); a single day that still fills it stays capped */
async function allChanges(b, from, to, depth = 0) {
  const r = await changes(b, { ...windowFor(b, { preset: 'custom', from, to }), label: datesLabel(from, to) });
  const halves = r && r.capped && depth < 5 ? splitDates(from, to) : null;
  if (!halves) return r;
  return mergeChanges(await Promise.all(halves.map(([f, t]) => allChanges(b, f, t, depth + 1))));
}

/* The sample world answers its own default window for any dates: place the days on the period's days, and drop a
   compare that only repeats the value (the sample has no separate earlier period). Never on real data. */
function sampleFit(m, p) {
  if (!m || !isSample()) return m;
  const out = { ...m };
  if (out.series) out.series = onPeriodDays(out.series, p);
  if (out.compareSeries) out.compareSeries = onPeriodDays(out.compareSeries, { from: addDays(p.from, -(1 + daysIn(p))), to: addDays(p.from, -1) });
  if (out.compare && out.value != null && out.compare.value === out.value) { out.compare = null; out.compareSeries = null; }
  return out;
}
const daysIn = p => Math.round((Date.parse(p.to) - Date.parse(p.from)) / 864e5);

/** Fully loaded MER for a month (metrics.js fullyLoadedMerFrom on Plan > Profit's statement); null when the costs are
    held or the read fails, so the tile never shows a made up number. */
export async function fullyLoadedFor(b, win) {
  try {
    const { profitFor } = await import('../plan/reads.js');
    const r = await profitFor(b, win, 'none');
    const S = r && r.now && r.now.statement;
    if (!S || S.state !== 'ok') return null;
    const F = fullyLoadedMerFrom(S.totals, { win });
    return F.state === 'ok' ? F : null;
  } catch { return null; }
}
/** The page module for one report kind ('weekly' | 'monthly'). */
export function reportPage(kind) {
  let onQ = null;
  return {
    title: 'Reports',
    controls: ['attribution'],
    async load(ctx) {
      const b = ctx.brand;
      if (!b) return { none: true };
      const today = localDate(b.tz);
      const p = periodFor(kind, startFromQuery(query()), today);
      /* the week (or month) on screen goes in the address (2026-12-18), so Back, a reload or a copied link keep it */
      if (!startFromQuery(query()) && /\/(weekly|monthly)$/.test(base())) { try { history.replaceState(history.state, '', location.pathname + location.search + hrefFor(p.from)); } catch {} }
      const prevP = stepPeriod(p, -1, today);
      const name = periodName(p, datesLabel, today);
      const win = { ...windowFor(b, { preset: 'custom', from: p.from, to: p.to }), label: name };
      const o = { compare: 'previous', model: ctx.attribution };
      const plat = ['meta', 'google', 'tiktok'];
      const pm = kind === 'weekly' ? paceMonth(p) : null;
      const mtdWin = pm ? { ...windowFor(b, { preset: 'custom', from: pm.from, to: pm.to }), label: datesLabel(pm.from, pm.to) } : null;
      const [store, spend, mer, nc, ncCost, avg, ord, credited, roasM, adList, ch, list, be, mtd] = await Promise.all([
        storeSales(b, win, o), adSpend(b, win, o), storeMer(b, win, o), newCustomers(b, win, o), cac(b, win, o), aov(b, win, o), orders(b, win, o),
        Promise.all(plat.map(id => creditedSales(b, id, win, { ...o, breakdown: false }))),
        Promise.all(plat.map(id => roas(b, id, win, { ...o, breakdown: false, series: false }))),
        adsWithState(b, win, o), allChanges(b, p.from, p.to), reportList(b, today), breakEvenFor(b, 'store_mer', { win }).catch(() => null),
        mtdWin ? storeSales(b, mtdWin, { compare: 'none', breakdown: false, series: false }) : null,
      ]);
      /* Month pace: ad spend so far and its plan (one plan number per month, the same read Home uses); Sales by
         channel: new customers and each platform's own number per channel (the hub read Home uses) */
      const [mtdSpend, plan, credit, funnel, fully] = await Promise.all([
        mtdWin ? adSpend(b, mtdWin, { compare: 'none', breakdown: false, series: false }) : null,
        realMonthPlan(b, pm ? pm.to : p.to).catch(() => null),
        modelOf(ctx.attribution).send ? creditBySource(b, win, modelOf(ctx.attribution).send).catch(() => null) : null,
        /* the store strip's conversion and add to cart rates (the hub store read, GET) */
        storeFunnel(b, win).catch(() => null),
        /* Fully loaded MER: a monthly report only (store sales over ad spend plus the costs flagged Marketing cost),
           from Plan > Profit's statement for the month so the two pages agree; held costs show nothing */
        kind === 'monthly' ? fullyLoadedFor(b, win) : null,
      ]);
      const by = arr => Object.fromEntries(plat.map((id, i) => [id, arr[i]]));
      /* thumbnails for the ads that spent most (the ad creative read, GET); an ad without one keeps the placeholder */
      if (adList && adList.rows && adList.rows.length) {
        const top = adList.rows.slice().sort((x, y) => (y.spend || 0) - (x.spend || 0)).slice(0, 12).map(a => a.id);
        /* sample: the fictional ad pictures the other sample pages use, never colored placeholders */
        const cre = isSample() ? new Map(top.map((id, i) => [id, sampleThumb({ id }, i)])) : await adCreatives(top).catch(() => new Map());
        if (cre.size) adList.rows = adList.rows.map(a => (cre.has(a.id) && cre.get(a.id).thumb ? { ...a, thumb: cre.get(a.id).thumb } : a));
      }
      const adGoal = await goalFor(b, 'cpa', { platform: 'meta' }).catch(() => null);
      const adRoasGoal = adGoal && adGoal.value != null ? null : await goalFor(b, 'roas', { platform: 'meta' }).catch(() => null);
      const row = reportRowFor(list.rows, p);
      const sent = !!(row && String(row.status || '').toLowerCase() === 'sent');
      /* the sample world sizes its frozen copy to the sample store, so "as sent" and "live now" agree within a few percent.
         Any report row is read frozen (a draft shows the numbers that will be sent). */
      /* review N1: a draft is drawn frozen for the team only; a client (and See as client) has no draft row, so it sees
         the live numbers for those dates, as a real client does. A draft is read fresh (review S1). */
      const frozenRead = row && (sent || canEdit(ctx)) ? await reportFrozen(b, p, prevP, isSample() ? { store: sampleFit(store, p), spend: sampleFit(spend, p) } : null, { fresh: !sent }) : null;
      /* the team panel's read (talking points, the draft read): team only, never asked for a client or See as client */
      /* the brand's report layouts: team only, never asked for a client or See as client (reads.js) */
      const [panel, layouts] = await Promise.all([loadPanel(b, p, row, { allowed: canEdit(ctx) }), reportLayouts(b, { allowed: canEdit(ctx) })]);
      const layout = usedLayout({ sent, team: canEdit(ctx), frozen: frozenRead && frozenRead.data ? frozenRead.data.layout : null, live: liveFrom(layouts.current, kind) });
      const frozen = frozenRead && frozenRead.data ? fromFrozen(frozenRead.data) : null;
      const fit = m => sampleFit(m, p);
      const live = { store: fit(store), spend: fit(spend), mer: fit(mer), nc: fit(nc), ncCost: fit(ncCost), avg: fit(avg), ord: fit(ord), credited: by(credited), roas: by(roasM) };
      const useFrozen = !!(frozen && ctx.attribution === FROZEN_MODEL);
      /* the goal objects ride on the live metrics (goals.js); the frozen copy keeps them */
      const shown = useFrozen ? { ...frozen, mer: { ...frozen.mer, goal: live.mer.goal }, ncCost: { ...frozen.ncCost, goal: live.ncCost.goal } } : live;
      return { b, today, p, prevP, name, win, ...shown, live, frozen, frozenRead, useFrozen, sent, row, panel, layouts, layout, ads: adList, ch, list, be, fully, mtd, mtdWin, mtdSpend, plan, credit, funnel, pm, adGoal, adRoasGoal, attr: ctx.attribution };
    },
    render(root, ctx, d) {
      addStyles('rp-css', CSS);
      if (d.none) { root.append(empty({ title: 'Pick a brand', text: 'Reports are made per brand. Pick one in the brand switcher.', icon: 'report' })); return; }
      TEAM = canEdit(ctx);
      onQ = () => refresh();
      window.addEventListener('lx:query', onQ);
      /* the v7 look draws the same data (the frozen rule lives in load(), above) on the v7 kit: report7.js */
      if (isV7()) { import('./report7.js').then(V => V.renderReport7(root, ctx, d, { team: TEAM, kind, layoutButton, shareButton, refresh: () => refresh(), sample: isSample() })); return; }
      const page = h('div', { class: 'rp' });
      root.append(h('div', { class: 'ember-bleed', 'aria-hidden': 'true' }), page);
      const model = d.useFrozen ? modelLabel(FROZEN_MODEL, 'meta') : modelLabel(ctx.attribution, 'meta');
      const storeSrc = d.useFrozen ? (d.sent ? 'Report as sent' : 'Report draft') : d.store.source ? d.store.source.name : 'Store';
      const srcLine = `Store: ${storeSrc} · Spend: each platform · Sales: ${model}`;
      const st = reportState(d.row, d.b.tz);
      const busy = () => { page.classList.add('rp-busy'); page.setAttribute('aria-busy', 'true'); };

      /* the team panel sits under the cover; a client and "See as client" never get it */
      const teamPanel = TEAM ? reportPanel(d, { refresh: () => refresh(), confirm: confirmBox, toast, sample: isSample(),
        fresh: () => reportFrozen(d.b, d.p, d.prevP, null, { fresh: true }) }) : null;
      /* the blocks in the layout's order: the top zone (our read, the numbers) inside the cover, the rest under the
         team panel. No layout = DEFAULT_ORDER.page = the order this page always drew. */
      const order = layoutOrder(d.layout, 'page', { client: !TEAM });
      const top = order.filter(k => BLOCK[k].zone === 'top');
      const BODY = { month_pace: () => pace(d), by_platform: () => salesByChannel(d, ctx, model), day_by_day: () => dayByDay(d), best_ads: () => bestAdsBlock(d),
        changes: () => changed(d), plan: () => learnedPlan(d, ctx), store_strip: () => storeStrip(d) };
      const own = k => Object.prototype.hasOwnProperty.call(BODY, k);
      page.append(...[cover(d, ctx, st, srcLine, busy, top, layoutChip(d, order)), teamPanel, ...order.filter(own).map(k => BODY[k]())].filter(Boolean));

      const every = h('button', { type: 'button', class: 'btn secondary rp-every-btn', 'aria-haspopup': 'dialog' }, ic('report'), h('span', null, 'Every report'));
      every.addEventListener('click', () => openEvery(d, kind, busy));
      ctx.setHead({
        title: 'Reports',
        asOf: d.useFrozen ? d.frozen.generatedAt : d.store.asOf, sources: d.useFrozen
          ? [{ id: 'app', name: asSent(d), asOf: d.frozen.generatedAt, state: 'ok' }]
          : [{ id: d.store.source ? d.store.source.id : 'shopify', name: storeSrc, asOf: d.store.asOf, state: d.store.state }, { id: 'meta', name: 'Meta', asOf: d.spend.asOf, state: d.spend.state }],
        ownPeriod: { label: d.name, reason: 'Reports go by full week or full month' },
        /* a phone has no room for the head buttons: the builder gets the one phone slot (a round icon button), team only */
        phoneAction: TEAM ? layoutButton(d, { phone: true }) : null,
        actions: [TEAM ? layoutButton(d) : null, every, shareButton({ page: true, title: KIND_WORD[kind] + ', ' + d.name, range: d.win.dates, source: srcLine, brand: d.b.name, target: () => page })].filter(Boolean),
      });
    },
    cleanup() { if (onQ) window.removeEventListener('lx:query', onQ); onQ = null; },
  };
}

/* ---------- the report layout (team only) ---------- */
/* the head button that opens the builder (builder.js); never drawn for a client or See as client */
function layoutButton(d, { phone = false } = {}) {
  const b = phone
    ? h('button', { type: 'button', class: 'rbtn', 'aria-haspopup': 'dialog', 'aria-label': 'Report layout', title: 'Report layout' }, ic('columns'))
    : h('button', { type: 'button', class: 'btn secondary rp-every-btn', 'aria-haspopup': 'dialog' }, ic('columns'), h('span', null, 'Report layout'));
  b.addEventListener('click', () => {
    if (d.layouts && d.layouts.state === 'error') { toast('Could not read this brand\'s report layout. Try again in a moment.', { tone: 'bad' }); return; }
    openBuilder({ brand: d.b, current: d.layouts ? d.layouts.current : null, rows: d.layouts ? d.layouts.rows : [], currentId: d.layouts ? d.layouts.currentId : null, onDone: () => { if (onReportOf(currentRoute(), d.b)) refresh(); } });
  });
  return b;
}
/* the chip beside the state: the team sees when this report is not in today's order ("Layout as sent" on a sent one) */
function layoutChip(d, order) {
  if (!TEAM || !d.layout) return null;
  const def = DEFAULT_ORDER.page;
  if (order.length === def.length && order.every((k, i) => k === def[i])) return null;
  return h('span', { class: 'rp-lay-chip', title: d.sent ? 'This report keeps the layout it was sent with' : 'This brand\'s report layout, set in Report layout' }, ic('columns'), d.sent ? 'Layout as sent' : 'Custom layout');
}

/* ---------- 1. the cover ---------- */
/* top = the top zone keys in order ('numbers', 'read'; either may be gone). The default ['numbers', 'read'] draws the
   cover exactly as before: the tiles, then our read in the right column (a long read full width under it). */
function cover(d, ctx, st, srcLine, busy, top = ['numbers', 'read'], chip = null) {
  const prev = stepPeriod(d.p, -1, d.today), next = stepPeriod(d.p, 1, d.today);
  const step = (p, dir) => {
    if (!p) return h('span', { class: 'rp-step off', 'aria-hidden': 'true' }, ic(dir < 0 ? 'chevron-left' : 'chevron-right'));
    const a = h('a', { class: 'rp-step', href: hrefFor(p.from), 'aria-label': (dir < 0 ? 'Earlier: ' : 'Later: ') + periodName(p, datesLabel, d.today) }, ic(dir < 0 ? 'chevron-left' : 'chevron-right'));
    a.addEventListener('click', busy);
    return a;
  };
  const s = d.store;
  const asOf = d.useFrozen ? d.frozen.generatedAt : s.asOf;
  const head = h('div', { class: 'rp-cv-head' },
    h('p', { class: 'rp-eyebrow' }, KIND_WORD[d.p.kind], ' · ', d.b.name),
    h('div', { class: 'rp-period' }, step(prev, -1), h('h2', { class: 'rp-pname' }, d.name), step(next, 1), TEAM || d.sent ? pill(st.tone, st.text) : null, chip),
    h('p', { class: 'rp-dates muted' }, asOf ? (d.useFrozen ? (d.sent ? 'Numbers as sent, made ' : 'Numbers as they will be sent, made ') : 'Numbers as of ') + stamp(asOf, d.b.tz) : 'Not read yet'));
  /* review S4: an online store report is never compared with a live read of every channel (the gap is Amazon and the
     other channels, not refunds) */
  const sameBasis = !d.useFrozen || d.frozen.scope.id !== 'web' || scopeOf(d.live.store).webOnly === true;
  const moved = d.useFrozen && sameBasis ? liveMoved(s.value, d.live.store.value) : null;
  const left = h('div', { class: 'rp-cv-l' }, head,
    heroNumber({ value: s.value, format: 'money', label: title('store_sales'), sub: s.value != null ? (d.useFrozen ? d.frozen.scope.label : scopeOf(s).label) : null }),
    h('div', { class: 'rp-vs' }, s.compare ? changeChip({ key: 'store_sales', value: s.value, prev: s.compare.value, label: 'vs ' + datesLabel(d.prevP.from, d.prevP.to) }) : null,
      h('span', { class: 'muted' }, s.compare ? `${PREV_WORD[d.p.kind]} ${whole(s.compare.value)}` : d.useFrozen && d.frozen.noCompare ? d.frozen.previousNote : 'No earlier period to compare')),
    /* a brand counting Amazon or TikTok Shop in MER: each part and the total, always (Cole 12-07) */
    s.partsText ? h('p', { class: 'muted rp-parts' }, s.partsText) : null,
    salesBars(d),
    stateNote(s),
    frozenLine(d, ctx, moved),
    h('p', { class: 'rp-model muted' }, srcLine + '.'));
  const goalMer = d.mer.goal && d.mer.goal.value != null ? d.mer.goal : null;
  const be = d.be && d.be.value != null ? d.be : null;
  const spendV = d.spend.value, ncV = d.nc.value;
  /* a platform whose spend read failed: the spend total, MER and cost per new customer leave it out; say so on each */
  const sg = spendUnread(d.spend);
  const gap = sg.length ? `Leaves out ${sg.join(' and ')} spend (not read)` : null;
  const cacGoal = d.ncCost.goal && d.ncCost.goal.value != null ? d.ncCost.goal : null;
  const hasNum = top.includes('numbers'), hasRead = top.includes('read');
  const tiles = !hasNum ? null : h('div', { class: 'rp-tiles' },
    tile(d.spend, d, { key: 'ad_spend', gap, foot: 'Each platform' }),
    tile(d.mer, d, { key: 'store_mer', gap, goal: goalMer, foot: ['Store sales / all ad spend', goalMer ? gName(goalMer) : 'No goal set', be ? 'Break-even ' + rx(be.value) : null, d.fully && d.fully.value != null ? 'Fully loaded ' + rx(d.fully.value) : null].filter(Boolean).join(' · '), missing: tileMissing('store_mer', { spend: spendV }) }),
    tile(d.nc, d, { key: 'new_customers', foot: d.useFrozen ? asSent(d) : d.nc.source ? d.nc.source.name : '' }),
    tile(d.ncCost, d, { key: 'cac', gap, goal: cacGoal, foot: ['Ad spend / new customers', cacGoal ? gName(cacGoal) : null].filter(Boolean).join(' · '), missing: tileMissing('cac', { spend: spendV, newCustomers: ncV }) }));
  /* a long read (past about 8 lines) runs full width under the cover so the left column never ends in a hole */
  const txt = hasRead ? readText(d) : null;
  const longRead = !!txt && (txt.length > 420 || txt.split('\n').length > 7);
  const kids = top.map(k => (k === 'numbers' ? tiles : k === 'read' && !longRead ? ourRead(d, ctx) : null)).filter(Boolean);
  /* nothing left for the right column (both taken off, or only a long read): the cover is one column */
  const right = kids.length ? h('div', { class: 'rp-cv-r' }, ...kids) : null;
  return block({ title: null, glow: true, hero: true, cls: 'rp-cover', share: false }, h('div', { class: right ? 'rp-cv' : 'rp-cv rp-cv-solo' }, left, right), longRead ? h('div', { class: 'rp-cv-read' }, ourRead(d, ctx)) : null);
}
function frozenLine(d, ctx, moved) {
  if (!d.row) return h('p', { class: 'rp-frz muted' }, 'Live numbers for these dates: no report is made for them yet.');
  if (!d.sent) {
    if (!d.frozen) return nc('The report draft: not read yet. These are live numbers for the same dates.') || h('p', { class: 'rp-frz muted' }, 'Live numbers for these dates.');
    if (!d.useFrozen) return h('p', { class: 'rp-chip-model' }, ic('info'), h('span', null, `Viewing ${modelLabel(ctx.attribution, 'meta')}: live numbers. The report uses ${modelLabel(FROZEN_MODEL, 'meta')}.`));
    return h('p', { class: 'rp-frz muted' }, ic('lock'), h('span', null, 'Numbers as they will be sent. Regenerate in the panel to read them again.'));
  }
  if (!d.frozen) return TEAM ? notConnected('Frozen copy as sent: not read yet. These are live numbers for the same dates.') : h('p', { class: 'rp-frz muted' }, 'Live numbers for these dates.');
  if (!d.useFrozen) return h('p', { class: 'rp-chip-model' }, ic('info'), h('span', null, `Viewing ${modelLabel(ctx.attribution, 'meta')}: live numbers. The report as sent uses ${modelLabel(FROZEN_MODEL, 'meta')}.`));
  return h('p', { class: 'rp-frz muted' }, ic('lock'), h('span', null, 'Frozen as sent.', moved != null ? ` Live now: ${whole(moved)} (late attribution or refunds).` : ''));
}
/* Store sales: the Home component (kit grainChart, one gradient bar per day, the same days of the previous
   period as ONE dashed step line over the bars). A week or a month is drawn by day (the grain rule). */
function salesBars(d) {
  const s = d.store;
  if (!s.series || s.series.length < 2) return null;
  const pd = prevDays(d);
  const cmp = pd ? s.series.map((_, i) => (pd.series[i] ? { date: pd.series[i].date, value: pd.series[i].value } : null)) : null;
  const c = grainChart({ store: true, grain: 'day', series: s.series.map(x => ({ key: x.date, date: x.date, label: x.date, value: x.value })), compare: cmp,
    seriesLabel: datesLabel(d.p.from, d.p.to), compareLabel: datesLabel(d.prevP.from, d.prevP.to) + (pd && pd.live ? ' (live)' : ''),
    format: 'money', width: phoneWidth() ? 360 : 560, height: phoneWidth() ? 220 : 200, lit: -1, phone: false, title: `${title('store_sales')} ${grainWord(d.p)}, ${d.win.dates}` });
  return h('div', { class: 'rp-cv-bars' }, h('h3', { class: 'rp-sub' }, title('store_sales')), c.el);
}
/* The shared tile (kit/tile.js): name, change chip colored by meaning, number, the previous period, the trend by day
   (gray dashed = the previous period), a goal line where the metric has one; a click opens the metric panel for the
   report's dates (the live panel; a frozen copy has no panel of its own). */
function tile(m, d, { key, foot, goal, missing, gap } = {}) {
  const label = title(key);
  const prev = m.compare && m.compare.value != null ? m.compare.value : null;
  const fmt = x => numText(x, m.format, { cur: m.currency });
  const pts = (m.series || []).filter(x => x.value != null);
  const pd = key === 'store_sales' ? prevDays(d) : null;
  const ghost = m.compareSeries && m.compareSeries.length ? (m.series || []).map((_, i) => (m.compareSeries[i] ? m.compareSeries[i].value : null)) : pd ? pd.series.map(x => x.value) : null;
  const trend = pts.length > 1 ? { series: m.series.map(x => x.value), labels: m.series.map(x => x.date), ghost, ghostLabel: PREV_WORD[d.p.kind], goal: goal ? goal.value : null, caption: grainWord(d.p) } : null;
  const t = kpiTile({ key, label, value: m.value, format: m.format, cur: m.currency, state: m.value == null && m.state === 'error' ? 'error' : 'ok',
    change: prev ? m.value / prev - 1 : null, changeLabel: 'vs ' + PREV_WORD[d.p.kind].toLowerCase(), goal: goal ? goal.value : null,
    cmp: prev != null ? `${PREV_WORD[d.p.kind]} ${fmt(prev)}` : (m.value == null ? (plainNote(m.stateNote, label.toLowerCase()) || missing || 'Not read') : 'No earlier period'),
    trend, trendKind: trend ? 'day' : 'none', foot });
  const el = h('div', { role: 'button', tabindex: '0', class: 'rp-tile', 'aria-haspopup': 'dialog', 'aria-label': `${label}: ${m.value != null ? fmt(m.value) : 'not read'}. Open the details` },
    t, gap && !d.useFrozen ? h('div', { class: 'rp-tile-gap' }, ic('alert'), h('span', null, gap)) : null);
  const open = async () => { try { const mod = await import('../metric/index.js'); mod.openMetric(key, { brand: d.b, win: d.win }); } catch {} };
  /* the tile's trend has its own hover and keys: a click or a key on it reads the chart, never opens the panel */
  el.addEventListener('click', e => { if (e.target.closest && e.target.closest('.chwrap')) return; open(); });
  el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); open(); } });
  return el;
}
function stateNote(m) {
  if (!m || !m.stateNote || m.state === 'ok') return null;
  if (/not synced|has not synced/i.test(m.stateNote) && everyDayRead(m.series)) return null;
  return h('p', { class: 'rp-state' }, ic('info'), h('span', null, plainNote(m.stateNote, m.label ? m.label.toLowerCase() : 'this')));
}

/* ---------- our read (in the cover) ---------- */
/* the approved read as sent; a draft's read lives in the team panel, never on the cover (a client never sees it) */
const readText = d => (d.sent && d.frozenRead ? d.frozenRead.summary || null : null);
/* the approved read as written: short title lines ("What we saw") as small heads, one paragraph per block, the whole
   text shown (never clamped), in one column at a reading width */
function readBody(text) {
  const blocks = String(text).split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  return h('div', { class: 'rp-read-t' }, blocks.map(x => (x.length <= 40 && !/[.!?:]$/.test(x) && !/^[•-]/.test(x) ? h('h4', { class: 'rp-read-k' }, x) : h('p', null, x))));
}
function ourRead(d, ctx) {
  const text = readText(d);
  const ph = TEAM && !d.sent && d.row ? 'Written and approved in the panel below.' : d.p.kind === 'monthly' ? 'Our read comes after the monthly call.' : 'Our read comes after Monday\'s call.';
  return h('section', { class: 'rp-read', 'aria-labelledby': 'rp-read-h' },
    h('div', { class: 'rp-read-h' }, h('h3', { id: 'rp-read-h' }, 'Our read'), h('span', { class: 'muted' }, text ? 'As approved and sent' : 'Written by the team after the call')),
    text ? readBody(text) : h('p', { class: 'rp-read-ph muted' }, ph));
}

/* ---------- 2. the month pace ---------- */
/* Month pace (the Home component's rows): Store sales and Ad spend so far against the ONE month plan (the Plan read
   Home uses, the full month's number, never a pro rata plan to date), the tick at the share of the month gone. A
   weekly report reads the month up to the week's last day; a monthly report reads the whole month. */
function pace(d) {
  const weekly = d.p.kind === 'weekly' && d.pm;
  const fp = weekly && d.useFrozen && d.frozen.pacing && d.frozen.pacing.month === d.pm.month ? d.frozen.pacing : null;
  const num = x => (x != null && isFinite(+x) ? +x : null);
  const pl = d.plan || {};
  const salesV = weekly ? (fp ? num(fp.mtd_sales) : d.mtd && d.mtd.value) : d.store.value;
  /* the plan is always the ONE month plan (kit/monthpace.js monthPlan), so Home and Reports print the same figure;
     a sent copy keeps only its numbers so far, never a frozen sale goal as the plan */
  const salesPlan = pl.sales;
  const spendV = weekly ? (fp && num(fp.mtd_spend) != null ? num(fp.mtd_spend) : d.mtdSpend && d.mtdSpend.value) : d.spend.value;
  const spendPlan = pl.spend;
  const day = weekly ? d.pm.to : d.p.to;
  const mName = monthName(day);
  const range = weekly ? `${mName}, ${datesLabel(d.pm.from, d.pm.to)}` : d.win.dates;
  const src = `${fp ? asSent(d) : 'Store sales and ad spend'} · Plan: the month plan`;
  return block({ title: 'Month pace', range, source: src, tag: 'h2', cls: 'rp-pace' },
    monthPaceRows({ day, label: 'Month pace', rows: [
      { label: title('store_sales'), kind: 'sales', value: salesV, plan: salesPlan, missing: 'Not read' },
      { label: title('ad_spend'), kind: 'spend', value: spendV, plan: spendPlan, missing: 'Not read' }] }),
    !salesPlan && !spendPlan ? h('p', { class: 'rp-note muted' }, `No month plan set for ${mName}.` + (TEAM && pl.copiedFrom ? ` The goal saved for it matches ${monthName(pl.copiedFrom + '-01')}'s actual numbers and nobody set it on Plan, so it is not used as a plan.` : '')) : null,
    weekly && d.mtd && !fp && !isSample() ? stateNote(d.mtd) : null);
}

/* ---------- 3. sales by channel, rows that add up ---------- */
function salesByChannel(d, ctx, model) {
  const t = platformRows({ store: d.store, spend: d.spend, credited: d.credited, roas: d.roas });
  const slug = encodeURIComponent(d.b.slug);
  const modelId = d.useFrozen ? FROZEN_MODEL : ctx.attribution;
  /* the kit table (the same as Home) over metrics sourceRows: spend rows from the spend read, credited sales, new
     customers and the platform's own number from the hub read; a sent report (or a hub read that failed) credits
     each platform from the per platform reads, with no new customers */
  const live = !d.useFrozen && d.credit && d.credit.rows && d.credit.rows.length ? d.credit.rows : null;
  const credit0 = live || Object.entries(d.credited || {}).filter(([, m]) => m && m.value != null).map(([id, m]) => ({ id, label: id, revenue: m.value }));
  /* the Klaviyo credits row shows whenever there is an email figure, never in the total (model.js withEmailRow); spend rows keep their names */
  const E = withEmailRow(credit0, d.useFrozen && d.frozen ? d.frozen.emailOwn : null);
  const sr = sourceRows({ spend: channelSpendRows(d.spend), credit: E.credit, store: d.store.value, newCustomers: live ? d.nc.value : null, outside: E.outside });
  /* no new customers per channel (a sent report): the remainder never claims them all; the total still matches the tile */
  sr.total = { ...sr.total, nc: d.nc.value, cpn: d.ncCost.value };
  const links = Object.fromEntries(['meta', 'google', 'tiktok', 'amazon'].map(id => [id, `#/brand/${slug}/ads/${id}`]));
  const table = channelTable({ t: sr, model: modelId, spendFails: spendUnread(d.spend), links, label: 'Sales by channel' });
  table.querySelectorAll('a.sbc-ch').forEach(a => a.addEventListener('click', () => { try { setChoice({ preset: 'custom', from: d.p.from, to: d.p.to }); } catch {} }));
  const email = sr.rows.some(r => r.id === 'email' && r.sales > 0);
  /* the footer line reads the rows the table prints: the hub rows when they came back (sourceRows adds the remainder,
     so sales reach the store unless a model credits twice), else the per platform rows */
  const spendSum = sr.rows.reduce((a, r) => a + (r.spend || 0), 0);
  let al = live
    ? sr.over != null ? { tone: 'warn', text: `This model credits some orders to more than one channel: the channels claim ${whole(sr.credited)} against the store's ${whole(d.store.value)}.` }
      : spendUnread(d.spend).length ? addsUpLine(t, x => whole(x))
      : d.spend.value != null && whole(spendSum) !== whole(d.spend.value) ? { tone: 'warn', text: `Rows reach ${whole(spendSum)} of ${whole(d.spend.value)} in spend.` }
      : { tone: 'ok', text: `Adds up: rows reach the store's ${whole(d.store.value)}${d.spend.value != null ? `. Spend adds up to ${whole(d.spend.value)}` : ''}.` }
    : addsUpLine(t, x => whole(x));
  /* Ad spend is the platforms' sum (Cole 11-30, fix 7): Triple Whale's own blended spend is never a line here; a gap
     over 5% is a hover note in the number panel (metrics.js spendGap) */
  const line = h('p', { class: 'rp-adds ' + al.tone }, ic(al.tone === 'ok' ? 'check' : 'alert'), al.text);
  const hasNc = sr.rows.some(r => r.nc != null && !r.remainder);
  const notes = [stateNote(d.spend),
    E.outside.includes('email') ? h('p', { class: 'rp-note muted' }, `Klaviyo credits is Klaviyo's own count of email and SMS sales: it overlaps the rows above, so it is not added to the total.`) : null,
    email ? null : h('p', { class: 'rp-note muted' }, 'Klaviyo credits: no email or SMS sales read for these dates. Any sit inside Direct, organic and not credited.'),
    hasNc ? null : nc('New customers and cost per new customer by channel: not connected yet'),
    hasNc && sr.ncNote ? h('p', { class: 'rp-note muted' }, sr.ncNote) : null,
    nc('Amazon new to brand and TikTok Shop (GMV Max, affiliate commissions): not connected yet')];
  return block({ title: 'Sales by channel', range: d.win.dates, source: `Spend: each platform · Total: ${d.useFrozen ? asSent(d).toLowerCase() : d.store.source ? d.store.source.name : 'store'}`, flush: true, cls: 'rp-plat' },
    table,
    h('div', { class: 'rp-plat-f' }, line, ...notes));
}

/* ---------- 4. day by day (a week report: days; a month report: weeks) ---------- */
function dayByDay(d) {
  const s = d.store.series || [];
  const weekly = d.p.kind === 'weekly';
  const titleText = weekly ? 'Day by day' : 'Week by week';
  const goal = d.mer.goal && d.mer.goal.value != null ? d.mer.goal : null;
  const srcText = `Sales: ${d.useFrozen ? asSent(d).toLowerCase() : d.store.source ? d.store.source.name : 'store'} · Spend: each platform · Store MER: store sales / all ad spend`;
  if (!s.length) return block({ title: titleText, range: d.win.dates, source: srcText }, empty({ title: 'No days read yet', text: plainNote(d.store.stateNote, 'the store days') || 'The store has not synced these days yet.', icon: 'calendar' }));
  const at = m => Object.fromEntries(((m && m.series) || []).map(x => [x.date, x.value]));
  const sp = at(d.spend), mr = at(d.mer), od = at(d.ord), nw = at(d.nc);
  const total = { sales: d.store.value, spend: d.spend.value, mer: d.mer.value, orders: d.ord.value, nc: d.nc.value };
  let rows;
  if (weekly) rows = s.map(x => ({ label: dayShort(x.date), sales: x.value, spend: sp[x.date], mer: mr[x.date] != null ? mr[x.date] : x.value != null && sp[x.date] ? x.value / sp[x.date] : null, orders: od[x.date], nc: nw[x.date] }));
  else {
    const frozenWeeks = d.useFrozen && d.frozen.weeks && d.frozen.weeks.length ? d.frozen.weeks : null;
    const weeks = frozenWeeks || weekBuckets(s, d.spend.series || []);
    const sumIn = (map, from, to) => { let t = 0, any = false; for (const k in map) if (k >= from && k <= to && map[k] != null) { t += +map[k]; any = true; } return any ? t : null; };
    rows = weeks.map(w => ({ label: datesLabel(w.from, w.to), note: [w.days != null && w.days < 7 ? 'part week' : null, w.missing ? `${w.missing} days pending` : null].filter(Boolean).join(', ') || null,
      sales: w.sales, spend: w.spend, mer: w.mer != null ? w.mer : w.spend ? w.sales / w.spend : null,
      orders: w.orders != null ? w.orders : sumIn(od, w.from, w.to), nc: w.new_orders != null ? w.new_orders : sumIn(nw, w.from, w.to) }));
  }
  return block({ title: titleText, range: d.win.dates + (weekly ? ' · by day' : ' · Monday to Sunday'), source: srcText, flush: true },
    dayTable({ rows, total, goal: goal ? goal.value : null, firstCol: weekly ? 'Date' : 'Week' }),
    h('div', { class: 'rp-plat-f' },
      spendGapNote(rows, total, d.spend, weekly),
      goal ? h('p', { class: 'rp-note muted' }, `Under: Store MER below ${gName(goal)}.`) : null,
      !rows.some(r => r.orders != null || r.nc != null) ? h('p', { class: 'rp-note muted' }, d.useFrozen ? `Orders and new customers by ${weekly ? 'day' : 'week'} are not kept in the report as sent. The totals are.` : `Orders and new customers by ${weekly ? 'day' : 'week'}: not read for these dates. The totals are.`) : null));
}

/* the Ad spend column must add up: a spend row with no daily numbers (Amazon ads) is in the total only, so the table
   says so under itself (the days' Store MER and Under flags use the days' spend) */
function spendGapNote(rows, total, spend, weekly) {
  const days = rows.reduce((t, r) => t + (r.spend != null ? +r.spend : 0), 0);
  const gap = total.spend != null ? total.spend - days : 0;
  if (!(gap > 1)) return null;
  const what = (spend && spend.seriesNote ? spend.seriesNote.split(' spend has')[0] : 'Some ad spend') + ' has no ' + (weekly ? 'daily' : 'weekly') + ' split';
  return h('p', { class: 'rp-note muted' }, `${what}: the ${weekly ? 'days' : 'weeks'} add to ${whole(days)} and the total includes ${whole(gap)} more. Store MER by ${weekly ? 'day' : 'week'} and the Under flags use the ${weekly ? 'days' : 'weeks'}' spend.`);
}

/* ---------- compact error row ---------- */
function errRow(text, note) {
  const b = h('button', { type: 'button', class: 'btn secondary sm no-export' }, ic('refresh'), 'Try again');
  b.addEventListener('click', () => refresh());
  return h('div', { class: 'rp-err', role: 'status' }, ic('alert'), h('span', null, text, note ? h('small', { class: 'muted' }, ' ' + note) : null), b);
}

/* ---------- 5. best ads ---------- */
const metaSpend = d => { const r = ((d.spend.breakdown && d.spend.breakdown.rows) || []).find(x => x.id === 'meta'); return r ? r.value : 0; };
function bestAdsBlock(d) {
  const st = d.ads || { rows: [], state: 'ok' };
  const list = bestAds(st.rows, { n: 4, floor: 50 });
  const useCpa = d.adGoal && d.adGoal.value != null;
  const goal = useCpa ? d.adGoal : d.adRoasGoal;
  const body = list.length
    ? h('div', { class: 'rp-ads' }, list.map(a => adCard(a, { metrics: useCpa ? ['spend', 'purchases', 'cpa'] : ['spend', 'purchases', 'roas'], goal, mode: 'data', detail: {} })))
    : st.state === 'error'
      ? (TEAM ? errRow('Could not read the Meta ads for these dates.', plainNote(st.stateNote, 'the ads')) : h('p', { class: 'rp-quiet muted' }, ic('image'), 'Best ads arrive with the sent report.'))
      : metaSpend(d) >= 50 && !TEAM ? h('p', { class: 'rp-quiet muted' }, ic('image'), 'Best ads arrive with the sent report.')
      : metaSpend(d) >= 50
        ? errRow(`Meta spent ${whole(metaSpend(d))} in these dates, but no ads came back.`)
        : h('p', { class: 'rp-quiet muted' }, ic('image'), 'No ads over $50 of spend in these dates.');
  return block({ title: 'Best ads', range: d.win.dates, source: `Meta ads by spend, live · Spend: Meta · Sales: ${modelLabel(list[0] ? list[0].attribution : d.attr, 'meta')}${goal && goal.value != null ? ' · ' + gName(goal) : ''}` }, body,
    nc('Google and TikTok ads in this list, ad set reads and Scaled or New tags: not connected yet'));
}

/* ---------- 6. what we changed ---------- */
function changed(d) {
  /* one count with Home and the number panel: billing and delivery notices out, echoes folded (metrics changeSplit) */
  const split = changeSplit(d.ch.rows || []);
  const rowsAll = split.all;
  /* team and app actions by default; the platform's own events (Meta deliveries, status changes) behind one switch */
  /* a client sees only the team's changes that carry a client line (client_why), said as "Our team"; never the tool
     names or Meta's own echoes (Pending Process, relaunches) */
  const team = rowsAll.filter(r => !isPlatformChange(r) && (TEAM || (r.clientWhy && !/pending process|relaunch/i.test(r.summary || '')))), events = rowsAll.length - rowsAll.filter(r => !isPlatformChange(r)).length;
  let showAll = false;
  const tz = d.b.tz;
  const when = at => { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).formatToParts(new Date(at)).map(x => [x.type, x.value])); return `${p.weekday} ${p.month} ${p.day}`; } catch { return ''; } };
  const slug = d.b.slug;
  const box = h('div', { class: 'rp-ch-box' });
  /* the client's view: team changes only, no switch, no partial note (TEAM is false for a client) */
  const tgl = events && TEAM ? h('button', { type: 'button', class: 'rp-tgl no-export', 'aria-pressed': 'false' }, h('i', { class: 'rp-tgl-sw', 'aria-hidden': 'true' }), 'Show Meta events', h('small', null, String(events))) : null;
  const paint = () => {
    const rows = (showAll ? rowsAll : team).slice(0, 8);
    const list = rows.length ? h('ol', { class: 'rp-ch' }, rows.map(r => h('li', { class: isPlatformChange(r) ? 'ev' : '' },
      h('span', { class: 'rp-ch-d num' }, when(r.at)),
      svgNode(sourceLogo(r.objectType && /google/i.test(r.objectType) ? 'google' : 'meta', 16)),
      h('div', { class: 'rp-ch-m' }, h('b', null, plainStatus(r.summary || r.category || 'Change')), h('span', { class: 'muted' }, [r.objectName, TEAM ? r.actor : 'Our team'].filter(Boolean).join(' · ')), r.clientWhy ? h('span', { class: 'rp-ch-why' }, r.clientWhy) : null))))
      : d.ch.state === 'error' && TEAM
        ? errRow('Could not read the change log for these dates.', plainNote(d.ch.stateNote, 'the change log'))
        : h('p', { class: 'rp-quiet muted' }, ic('undo'), d.ch.capped ? 'No team changes in the events read.' : events && !showAll && TEAM ? `No team changes in these dates. ${events} Meta ${events === 1 ? 'event' : 'events'} behind the switch.` : 'No changes in these dates.');
    const shownTotal = showAll ? rowsAll.length : team.length;
    const all = TEAM && shownTotal > rows.length ? h('a', { class: 'rp-more', href: `#/brand/${encodeURIComponent(slug)}/changes/index` }, `See all ${shownTotal} ${showAll ? 'changes' : 'team changes'}`, ic('chevron-right')) : null;
    box.replaceChildren(...[list, all].filter(Boolean));
  };
  if (tgl) tgl.addEventListener('click', () => { showAll = !showAll; tgl.setAttribute('aria-pressed', String(showAll)); paint(); });
  paint();
  /* a day that still filled the change log's limit: the list (and its counts) are partial, never called complete */
  const partial = d.ch.capped && TEAM ? h('p', { class: 'rp-state' }, ic('info'), h('span', null, 'Partial list: a busy day filled the change log read (2000 events), so some changes may be missing. ',
    h('a', { href: `#/brand/${encodeURIComponent(slug)}/changes/index` }, 'Open Changes'))) : null;
  return block({ title: 'What we changed', range: d.win.dates, source: 'Change log, live' + (d.ch.asOf ? ', read ' + relativeTime(d.ch.asOf) : '') + (events ? ' · Meta events when shown' : '') }, tgl ? h('div', { class: 'rp-ch-bar' }, h('span', { class: 'muted' }, (d.ch.capped ? 'At least ' : '') + team.length + (team.length === 1 ? ' team change' : ' team changes')), tgl) : null, partial, box,
    nc('What happened after each change and the daily budget steps: not connected yet'));
}

/* ---------- 7. what we learned, the plan ---------- */
function learnedPlan(d, ctx) {
  const nxt = d.p.kind === 'monthly' ? 'Plan for ' + nextName(d.p) : 'Plan for ' + datesLabel(addDays(d.p.to, 1), addDays(d.p.to, 7));
  const card = (title, src, ph) => block({ title, source: src, share: false }, h('p', { class: 'rp-read-ph muted' }, ph));
  return h('div', { class: 'rp-row ' + (TEAM ? 'rp-row-3' : 'rp-row-2') },
    card('What we learned', 'Written by the team', 'Lessons land here after the call, one per line with its number.'),
    card(nxt, 'Written by the team', 'The plan lands here after the call, one dated step per line with who owns it.'),
    TEAM ? block({ title: 'Waiting on you', source: 'Open asks to the client', share: false }, nc('Open asks: not connected yet')) : null);
}

/* ---------- 8. the store strip ---------- */
function storeStrip(d) {
  const nb = d.ord.breakdown && d.ord.breakdown.rows ? d.ord.breakdown.rows : null;
  const ret = nb ? nb.find(r => r.id === 'returning') : null;
  /* a sent copy keeps no sessions: the rates are live, so only the live view shows them */
  const fun = !d.useFrozen && d.funnel && d.funnel.state === 'ok' ? d.funnel : null;
  const rate = x => (x == null ? NONE : (x * 100).toFixed(x < 0.1 ? 2 : 1) + '%');
  const stat = (label, m, val, sub) => h('div', { class: 'rp-stat' }, h('span', { class: 'rp-tile-l' }, label), h('b', { class: 'num' }, val != null ? val : v(m)), sub ? h('span', { class: 'muted' }, sub) : null);
  return block({ title: 'Store', range: d.win.dates, source: (d.useFrozen ? asSent(d) : d.store.source ? d.store.source.name : 'Store') + ' · Store sales: ' + (d.useFrozen ? d.frozen.scope.label : scopeOf(d.store).label), cls: 'rp-store' },
    h('div', { class: 'rp-stats' },
      stat(title('orders'), d.ord, null, d.ord.compare && d.ord.compare.value != null ? `${PREV_WORD[d.p.kind]} ${fmtValue(d.ord.compare.value, 'count')}` : null),
      stat(title('aov'), d.avg, d.avg.value != null ? whole(d.avg.value) : null, d.avg.compare && d.avg.compare.value != null ? `${PREV_WORD[d.p.kind]} ${whole(d.avg.compare.value)}` : null),
      stat('Returning customer orders', null, ret ? fmtValue(ret.value, 'count') : NONE, ret && ret.share != null ? Math.round(ret.share * 100) + '% of orders' : null),
      /* conversion and add to cart rates: the hub store read (Triple Whale pixel sessions and carts over store orders) */
      ...(fun ? [
        stat('Conversion rate', null, rate(fun.conversion), fun.prev && fun.prev.conversion != null ? PREV_WORD[d.p.kind] + ' ' + rate(fun.prev.conversion) : fmtValue(fun.sessions, 'count') + ' sessions'),
        stat('Add to cart rate', null, rate(fun.atcRate), fun.prev && fun.prev.atcRate != null ? PREV_WORD[d.p.kind] + ' ' + rate(fun.prev.atcRate) : null)] : [])),
    fun ? null : nc('Conversion rate and add to cart rate: no sessions came back for these dates'));
}

/* ---------- every report (a drawer from the head) ---------- */
function openEvery(d, kind, busy) {
  const rows = (d.list.rows || []).filter(r => r.period === kind);
  const latest = latestPeriod(kind, d.today);
  const lineHref = r => base().replace(/\/(weekly|monthly)$/, '/' + r.period) + '?' + withStart(query(), r.period_start);
  openPanel({ key: 'every_report', title: kind === 'weekly' ? 'Every weekly report' : 'Every monthly report', sub: d.b.name, source: 'Made Monday at 6 AM (weekly) and on the 1st (monthly)',
    render(body) {
      const list = rows.length ? h('ul', { class: 'rp-list' }, rows.slice(0, 52).map(r => {
        const s = reportState(r, d.b.tz);
        const p = { kind: r.period, from: r.period_start, to: r.period_end };
        const on = r.period_start === d.p.from;
        const a = h('a', { href: lineHref(r), 'aria-current': on ? 'true' : null },
          h('span', { class: 'rp-l-n' }, periodName(p, datesLabel, d.today)), r.period_start.slice(0, 4) !== d.today.slice(0, 4) ? h('span', { class: 'rp-l-d muted' }, r.period_start.slice(0, 4)) : null, pill(s.tone, s.text));
        a.addEventListener('click', busy);
        return h('li', { class: on ? 'on' : '' }, a);
      })) : d.list.state === 'error'
        ? errRow('Could not read the list of reports.', plainNote(d.list.stateNote, 'the list of reports'))
        : h('p', { class: 'muted' }, `No ${kind} reports made yet. The latest full ${kind === 'weekly' ? 'week' : 'month'} is ${periodName(latest, datesLabel, d.today)}.`);
      body.append(h('div', { class: 'rp-drawer' }, list,
        h('h3', { class: 'rp-sub rp-drawer-h' }, 'Share this report'),
        h('p', { class: 'muted rp-drawer-p' }, 'Picture or PDF: the Share button at the top. A live page (they sign in), a frozen copy (no login) and who opened it: opens in the live app.'),
        nc('Frozen links and report opens: not connected yet')));
    } });
}

