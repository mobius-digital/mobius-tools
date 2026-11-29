/* Reports > Weekly and Monthly: the client report as a page. One page for everyone (owner answer 14).
   Order: the cover (period, state, store sales, the four numbers, our read), the month pace, by platform with the
   adds-up bar, day by day (week by week on a monthly), best ads, what we changed, what we learned and the plan, the
   store strip. Every report opens from the head (a drawer), never a list at the foot.
   Frozen means frozen: a Sent report draws the numbers it was sent with (ah GET /api/report, data_json) and says
   so; "Live now" shows only when the live store number moved. Switching the model off the one it was sent in
   re-reads the live period in that model, with a chip saying so.
   Data only: no written analysis. Our read is the team's approved text when the report was sent; before that it
   is a quiet placeholder (the team edits in the live app; this preview saves nothing). Every number comes from
   metrics.js or the frozen copy; the few sums the page needs are in model.js and listed as open. */

import { h, ic, svgNode, pill, addStyles } from '../../kit.js';
import { block, heroNumber, deltaChip, notConnected } from '../../kit/blocks.js';
import { spark, splitBar, sourceColor } from '../../kit/ember.js';
import { adCard } from '../../kit/adcard.js';
import { shareButton } from '../../kit/share.js';
import { openPanel } from '../../kit/panel.js';
import { empty } from '../../kit/states.js';
import { storeSales, adSpend, storeMer, newCustomers, cac, aov, orders, creditedSales, roas, changes, scopeOf } from '../../metrics.js';
import { goalFor, breakEvenFor } from '../../goals.js';
import { windowFor, localDate, setChoice } from '../../window.js';
import { modelLabel } from '../../sources.js';
import { sourceLogo } from '../../icons.js';
import { isSample } from '../../data.js';
import { fmtValue, datesLabel, relativeTime, NONE } from '../../fmt.js';
import { refresh } from '../../router.js';
import { periodFor, stepPeriod, latestPeriod, periodName, nextName, startFromQuery, withStart, platformRows, spendUnread, isPlatformChange, salesSegments, addsUpLine, reportRowFor, reportState, bestAds, addDays, plainNote,
  fromFrozen, FROZEN_MODEL, liveMoved, everyDayRead, onPeriodDays, weekBuckets, paceMonth, planToDate, tileMissing, goalName, flatChange, splitDates, mergeChanges, storeSpendGap } from './model.js';
import { reportList, reportFrozen, adsWithState } from './reads.js';
import { adCreatives } from '../../metrics.js';
import { dayBars, merLine, salesLine, goalBullet } from './rpcharts.js';
import { numText, bigNumber } from '../../kit/number.js';
import { grainFor } from '../../kit/grain.js';
import { CSS } from './styles.js';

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
const asClient = () => isSample() && /(^|&)as=client(&|$)/.test(query());
const canEdit = ctx => { if (asClient()) return false; const r = ctx.session && ctx.session.role; return r === 'owner' || r === 'team'; };
/* a goal's name in the one number rule (ratios two decimals) */
const gName = g => goalName(g, (x, f) => numText(x, f));
/* the change chip: under half a percent it is flat, no arrow (kit deltaChip keeps the arrow) */
const chip = (o) => (flatChange(o.value, o.prev) ? h('span', { class: 'dchip flat', 'aria-label': 'No change' }, '0%') : deltaChip(o));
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
      const prevP = stepPeriod(p, -1, today);
      const name = periodName(p, datesLabel, today);
      const win = { ...windowFor(b, { preset: 'custom', from: p.from, to: p.to }), label: name };
      const o = { compare: 'previous', model: ctx.attribution };
      const plat = ['meta', 'google', 'tiktok'];
      const pm = kind === 'weekly' ? paceMonth(p) : null;
      const mtdWin = pm ? { ...windowFor(b, { preset: 'custom', from: pm.from, to: pm.to }), label: datesLabel(pm.from, pm.to) } : null;
      const [store, spend, mer, nc, ncCost, avg, ord, credited, roasM, adList, ch, list, be, monthGoal, mtd, mtdGoal] = await Promise.all([
        storeSales(b, win, o), adSpend(b, win, o), storeMer(b, win, o), newCustomers(b, win, o), cac(b, win, o), aov(b, win, o), orders(b, win, o),
        Promise.all(plat.map(id => creditedSales(b, id, win, { ...o, breakdown: false }))),
        Promise.all(plat.map(id => roas(b, id, win, { ...o, breakdown: false, series: false }))),
        adsWithState(b, win, o), allChanges(b, p.from, p.to), reportList(b, today), breakEvenFor(b, 'store_mer').catch(() => null),
        kind === 'monthly' ? goalFor(b, 'sales', { date: p.to, from: p.from, preset: 'last-month' }).catch(() => null) : null,
        mtdWin ? storeSales(b, mtdWin, { compare: 'none', breakdown: false, series: false }) : null,
        mtdWin ? goalFor(b, 'sales', { date: pm.to, from: pm.from, preset: 'mtd' }).catch(() => null) : null,
      ]);
      const by = arr => Object.fromEntries(plat.map((id, i) => [id, arr[i]]));
      /* thumbnails for the ads that spent most (the ad creative read, GET); an ad without one keeps the placeholder */
      if (adList && adList.rows && adList.rows.length) {
        const top = adList.rows.slice().sort((x, y) => (y.spend || 0) - (x.spend || 0)).slice(0, 12).map(a => a.id);
        const cre = await adCreatives(top).catch(() => new Map());
        if (cre.size) adList.rows = adList.rows.map(a => (cre.has(a.id) && cre.get(a.id).thumb ? { ...a, thumb: cre.get(a.id).thumb } : a));
      }
      const adGoal = await goalFor(b, 'cpa', { platform: 'meta' }).catch(() => null);
      const adRoasGoal = adGoal && adGoal.value != null ? null : await goalFor(b, 'roas', { platform: 'meta' }).catch(() => null);
      const row = reportRowFor(list.rows, p);
      const sent = !!(row && String(row.status || '').toLowerCase() === 'sent');
      /* the sample world sizes its frozen copy to the sample store, so "as sent" and "live now" agree within a few percent */
      const frozenRead = sent ? await reportFrozen(b, p, prevP, isSample() ? { store: sampleFit(store, p), spend: sampleFit(spend, p) } : null) : null;
      const frozen = frozenRead && frozenRead.data ? fromFrozen(frozenRead.data) : null;
      const fit = m => sampleFit(m, p);
      const live = { store: fit(store), spend: fit(spend), mer: fit(mer), nc: fit(nc), ncCost: fit(ncCost), avg: fit(avg), ord: fit(ord), credited: by(credited), roas: by(roasM) };
      const useFrozen = !!(frozen && ctx.attribution === FROZEN_MODEL);
      /* the goal objects ride on the live metrics (goals.js); the frozen copy keeps them */
      const shown = useFrozen ? { ...frozen, mer: { ...frozen.mer, goal: live.mer.goal }, ncCost: { ...frozen.ncCost, goal: live.ncCost.goal } } : live;
      return { b, today, p, prevP, name, win, ...shown, live, frozen, frozenRead, useFrozen, sent, row, ads: adList, ch, list, be, monthGoal, mtd, mtdWin, mtdGoal, pm, adGoal, adRoasGoal };
    },
    render(root, ctx, d) {
      addStyles('rp-css', CSS);
      if (d.none) { root.append(empty({ title: 'Pick a brand', text: 'Reports are made per brand. Pick one in the brand switcher.', icon: 'report' })); return; }
      TEAM = canEdit(ctx);
      onQ = () => refresh();
      window.addEventListener('lx:query', onQ);
      const page = h('div', { class: 'rp' });
      root.append(h('div', { class: 'ember-bleed', 'aria-hidden': 'true' }), page);
      const model = d.useFrozen ? modelLabel(FROZEN_MODEL, 'meta') : modelLabel(ctx.attribution, 'meta');
      const storeSrc = d.useFrozen ? 'Report as sent' : d.store.source ? d.store.source.name : 'Store';
      const srcLine = `Store: ${storeSrc} · Spend: each platform · Credited sales: ${model}`;
      const st = reportState(d.row, d.b.tz);
      const busy = () => { page.classList.add('rp-busy'); page.setAttribute('aria-busy', 'true'); };

      page.append(...[cover(d, ctx, st, srcLine, busy), pace(d), byPlatform(d, model), d.p.kind === 'monthly' ? weekByWeek(d) : null, dayByDay(d), bestAdsBlock(d), changed(d), learnedPlan(d, ctx), storeStrip(d)].filter(Boolean));

      const every = h('button', { type: 'button', class: 'btn secondary rp-every-btn', 'aria-haspopup': 'dialog' }, ic('report'), h('span', null, 'Every report'));
      every.addEventListener('click', () => openEvery(d, kind, busy));
      ctx.setHead({
        title: 'Reports',
        asOf: d.useFrozen ? d.frozen.generatedAt : d.store.asOf, sources: d.useFrozen
          ? [{ id: 'app', name: 'Report as sent', asOf: d.frozen.generatedAt, state: 'ok' }]
          : [{ id: d.store.source ? d.store.source.id : 'shopify', name: storeSrc, asOf: d.store.asOf, state: d.store.state }, { id: 'meta', name: 'Meta', asOf: d.spend.asOf, state: d.spend.state }],
        ownPeriod: { label: d.name, reason: 'Reports go by full week or full month' },
        actions: [every, shareButton({ page: true, title: KIND_WORD[kind] + ', ' + d.name, range: d.win.dates, source: srcLine, brand: d.b.name, target: () => page })],
      });
    },
    cleanup() { if (onQ) window.removeEventListener('lx:query', onQ); onQ = null; },
  };
}

/* ---------- 1. the cover ---------- */
function cover(d, ctx, st, srcLine, busy) {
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
    h('div', { class: 'rp-period' }, step(prev, -1), h('h2', { class: 'rp-pname' }, d.name), step(next, 1), pill(st.tone, st.text)),
    h('p', { class: 'rp-dates muted' }, asOf ? (d.useFrozen ? 'Numbers as sent, made ' : 'Numbers as of ') + stamp(asOf, d.b.tz) : 'Not read yet'));
  const pd = prevDays(d);
  const ghost = pd && s.series ? s.series.map((_, i) => (pd.series[i] ? pd.series[i].value : null)) : null;
  const ghostLabel = PREV_WORD[d.p.kind] + (pd && pd.live ? ' (live)' : '');
  const moved = d.useFrozen ? liveMoved(s.value, d.live.store.value) : null;
  const left = h('div', { class: 'rp-cv-l' }, head,
    heroNumber({ value: s.value, format: 'money', label: 'Store sales', sub: s.value != null ? scopeOf(s).label : null }),
    h('div', { class: 'rp-vs' }, s.compare ? chip({ value: s.value, prev: s.compare.value }) : null,
      h('span', { class: 'muted' }, s.compare ? `${PREV_WORD[d.p.kind]} ${whole(s.compare.value)}` : 'No earlier period to compare')),
    s.series && s.series.length > 1 ? h('div', { class: 'rp-cv-spark' },
      h('div', { class: 'rp-spark-k muted' }, h('span', null, h('i', { class: 'rp-k line' }), 'Store sales ' + grainWord(d.p)), ghost ? h('span', null, h('i', { class: 'rp-k ghost' }), ghostLabel) : null),
      salesLine({ days: s.series.map(x => ({ date: x.date, value: x.value })), ghost, ghostLabel, title: 'Store sales ' + grainWord(d.p) })) : null,
    stateNote(s),
    frozenLine(d, ctx, moved),
    h('p', { class: 'rp-model muted' }, srcLine + '.'));
  const goalMer = d.mer.goal && d.mer.goal.value != null ? d.mer.goal : null;
  const be = d.be && d.be.value != null ? d.be : null;
  const spendV = d.spend.value, ncV = d.nc.value;
  /* a platform whose spend read failed: the spend total, MER and cost per new customer leave it out; say so on each */
  const sg = spendUnread(d.spend);
  const gap = sg.length ? `Leaves out ${sg.join(' and ')} spend (not read)` : null;
  const tiles = h('div', { class: 'rp-tiles' },
    tile('Ad spend', d.spend, d, { key: 'ad_spend', good: null, gap, foot: 'Each platform', extra: spendSplit(d.spend) }),
    tile('Store MER', d.mer, d, { key: 'store_mer', gap, foot: 'Store sales / all ad spend', missing: tileMissing('store_mer', { spend: spendV }), extra: d.mer.value != null ? goalBullet({ value: d.mer.value, goal: goalMer ? goalMer.value : null, breakEven: be ? be.value : null, max: Math.max(4, Math.ceil(Math.max(d.mer.value, goalMer ? goalMer.value : 0, be ? be.value : 0) * 1.25)), label: 'Store MER' }) : null,
      goalText: goalMer ? gName(goalMer) : 'No goal set' }),
    tile('New customers', d.nc, d, { key: 'new_customers', foot: d.useFrozen ? 'Report as sent' : d.nc.source ? d.nc.source.name : '' }),
    tile('Cost per new customer', d.ncCost, d, { key: 'cac', good: false, gap, foot: 'Ad spend / new customers', missing: tileMissing('cac', { spend: spendV, newCustomers: ncV }), goalText: d.ncCost.goal && d.ncCost.goal.value != null ? gName(d.ncCost.goal) : null }));
  /* a long read (past about 8 lines) runs full width under the cover so the left column never ends in a hole */
  const txt = readText(d);
  const longRead = !!txt && (txt.length > 420 || txt.split('\n').length > 7);
  const right = h('div', { class: 'rp-cv-r' }, tiles, longRead ? null : ourRead(d, ctx));
  return block({ title: null, glow: true, hero: true, cls: 'rp-cover', share: false }, h('div', { class: 'rp-cv' }, left, right), longRead ? h('div', { class: 'rp-cv-read' }, ourRead(d, ctx)) : null);
}
function frozenLine(d, ctx, moved) {
  if (!d.sent) return h('p', { class: 'rp-frz muted' }, 'Live numbers for these dates. When the report is sent, it keeps the numbers it was sent with.');
  if (!d.frozen) return TEAM ? notConnected('Frozen copy as sent: not read yet. These are live numbers for the same dates.') : h('p', { class: 'rp-frz muted' }, 'Live numbers for these dates.');
  if (!d.useFrozen) return h('p', { class: 'rp-chip-model' }, ic('info'), h('span', null, `Viewing ${modelLabel(ctx.attribution, 'meta')}: live numbers. The report as sent uses ${modelLabel(FROZEN_MODEL, 'meta')}.`));
  return h('p', { class: 'rp-frz muted' }, ic('lock'), h('span', null, 'Frozen as sent.', moved != null ? ` Live now: ${whole(moved)} (late attribution or refunds).` : ''));
}
function spendSplit(m) {
  const rows = ((m.breakdown && m.breakdown.rows) || []).filter(r => r.value > 0).map(r => ({ id: ['meta', 'google', 'tiktok', 'amazon'].includes(r.id) ? r.id : 'other', label: r.id === 'other' ? 'Other paid' : r.label, value: r.value }));
  return rows.length ? h('div', { class: 'rp-msplit' }, splitBar({ rows, format: 'money', label: 'Ad spend by platform' })) : null;
}
/* A shared-style tile: label, change, value, a day spark when the metric has days, and a click that opens the metric
   panel for the report's dates (the live panel; a frozen copy has no panel of its own). */
function tile(label, m, d, { key, good = true, foot, extra, goalText, missing, gap } = {}) {
  const prev = m.compare && m.compare.value != null ? m.compare.value : null;
  const fmt = x => numText(x, m.format, { cur: m.currency });
  const sp = m.series && m.series.filter(x => x.value != null).length > 1 ? h('span', { class: 'rp-tile-sp' }, spark(m.series.map(x => x.value), { width: 72, height: 24, labels: m.series.map(x => x.date), format: m.format, label: label + ' by day' })) : null;
  const el = h('div', { role: 'button', tabindex: '0', class: 'rp-tile', 'aria-haspopup': 'dialog', 'aria-label': `${label}: ${m.value != null ? fmt(m.value) : 'not read'}. Open the details` },
    h('div', { class: 'rp-tile-h' }, h('span', { class: 'rp-tile-l' }, label), prev != null ? chip({ value: m.value, prev, good }) : null),
    h('div', { class: 'rp-tile-vr' }, h('span', { class: 'rp-tile-v' }, bigNumber({ value: m.value, format: m.format, cur: m.currency, size: 'tile', tone: 'muted', label, none: NONE })), sp),
    h('div', { class: 'rp-tile-s muted' }, prev != null ? `${PREV_WORD[d.p.kind]} ${fmt(prev)}` : (m.value == null ? (plainNote(m.stateNote, label.toLowerCase()) || missing || 'Not read') : 'No earlier period')),
    gap && !d.useFrozen ? h('div', { class: 'rp-tile-gap' }, ic('alert'), h('span', null, gap)) : null,
    extra ? h('div', { class: 'rp-tile-x' }, extra) : null,
    goalText ? h('div', { class: 'rp-tile-g' }, goalText) : null,
    foot ? h('div', { class: 'rp-tile-f' }, foot) : null);
  const open = async () => { try { const mod = await import('../metric/index.js'); mod.openMetric(key, { brand: d.b, win: d.win }); } catch {} };
  /* the tile's spark has its own hover and keys: a click or a key on it reads the chart, never opens the panel */
  el.addEventListener('click', e => { if (e.target.closest && e.target.closest('.chwrap')) return; open(); });
  el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === el) { e.preventDefault(); open(); } });
  return el;
}
function stateNote(m) {
  if (!m || !m.stateNote || (m.state === 'ok' && !/store read says/.test(m.stateNote))) return null;
  if (/not synced|has not synced/i.test(m.stateNote) && everyDayRead(m.series)) return null;
  return h('p', { class: 'rp-state' }, ic('info'), h('span', null, plainNote(m.stateNote, m.label ? m.label.toLowerCase() : 'this')));
}

/* ---------- our read (in the cover) ---------- */
function editToggle(ctx, label, rows = 4) {
  if (!canEdit(ctx)) return null;
  const ta = h('textarea', { class: 'rp-ta', rows: String(rows), 'aria-label': label, spellcheck: 'true' });
  const box = h('div', { class: 'rp-edit no-export', hidden: true }, ta, h('p', { class: 'rp-ta-note' }, ic('lock'), 'Preview: nothing typed here is saved. The team writes this in the live app.'));
  const btn = h('button', { type: 'button', class: 'rp-edit-btn no-export', 'aria-expanded': 'false' }, ic('edit'), h('span', null, 'Edit'));
  btn.addEventListener('click', () => { const on = box.hidden; box.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) ta.focus(); });
  return { btn, box };
}
const readText = d => (d.useFrozen || (d.sent && d.frozenRead) ? (d.frozenRead && d.frozenRead.summary) || null : null);
/* the approved read as written: short title lines ("What we saw") as small heads, one paragraph per block, the whole
   text shown (never clamped), in one column at a reading width */
function readBody(text) {
  const blocks = String(text).split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
  return h('div', { class: 'rp-read-t' }, blocks.map(x => (x.length <= 40 && !/[.!?:]$/.test(x) && !/^[•-]/.test(x) ? h('h4', { class: 'rp-read-k' }, x) : h('p', null, x))));
}
function ourRead(d, ctx) {
  const text = readText(d);
  const ed = text ? null : editToggle(ctx, 'Our read', 5);
  return h('section', { class: 'rp-read', 'aria-labelledby': 'rp-read-h' },
    h('div', { class: 'rp-read-h' }, h('h3', { id: 'rp-read-h' }, 'Our read'), h('span', { class: 'muted' }, text ? 'As approved and sent' : 'Written by the team after the call'), ed ? ed.btn : null),
    text ? readBody(text) : h('p', { class: 'rp-read-ph muted' }, d.p.kind === 'monthly' ? 'Our read comes after the monthly call.' : 'Our read comes after Monday\'s call.'),
    ed ? ed.box : null);
}

/* ---------- 2. the month pace ---------- */
function pace(d) {
  if (d.p.kind === 'weekly' && d.pm) {
    const fp = d.useFrozen && d.frozen.pacing && d.frozen.pacing.month === d.pm.month ? d.frozen.pacing : null;
    const mtdV = fp ? fp.mtd_sales : d.mtd && d.mtd.value;
    const goal = fp && fp.planned !== false && fp.goal_sales != null ? fp.goal_sales : d.mtdGoal && d.mtdGoal.value != null ? d.mtdGoal.value : null;
    const ptd = fp && fp.plan_to_date != null && fp.planned !== false ? fp.plan_to_date : planToDate(goal, d.pm);
    const proj = fp && fp.projected != null ? fp.projected : null;
    const mName = monthName(d.pm.from);
    const max = Math.max(goal || 0, mtdV || 0, proj || 0) * 1.12 || 1;
    return block({ title: `${mName} so far`, range: datesLabel(d.pm.from, d.pm.to), source: `${fp ? 'Report as sent' : d.mtd && d.mtd.source ? d.mtd.source.name : 'Store'}, store sales · goal from Plan, plan to date pro rata`, tag: 'h2', cls: 'rp-pace' },
      h('div', { class: 'rp-pace-g' },
        h('div', null, h('div', { class: 'rp-big num' }, mtdV != null ? whole(mtdV) : NONE), h('p', { class: 'muted rp-pace-s' }, `${d.pm.daysElapsed} of ${d.pm.daysInMonth} days`)),
        h('dl', { class: 'rp-pace-dl' },
          h('div', null, h('dt', null, 'Plan to date'), h('dd', { class: 'num' }, ptd != null ? whole(ptd) : NONE)),
          h('div', null, h('dt', null, 'Month goal'), h('dd', { class: 'num' }, goal != null ? whole(goal) : 'No goal set')),
          proj != null || TEAM ? h('div', null, h('dt', null, 'Projected'), h('dd', { class: 'num' }, proj != null ? whole(proj) : h('span', { class: 'muted' }, 'Not connected yet'))) : null),
        mtdV != null && ptd != null ? h('div', { class: 'rp-pace-b' }, goalBullet({ value: mtdV, goal: ptd, max, format: 'money', label: mName + ' so far against plan to date' })) : null),
      d.mtd && !fp && !isSample() ? stateNote(d.mtd) : null);
  }
  const g = d.monthGoal && d.monthGoal.value != null ? d.monthGoal : null;
  return block({ title: d.name + ' against goal', range: d.win.dates, source: 'Store sales · goal from Plan', tag: 'h2', cls: 'rp-pace' },
    h('div', { class: 'rp-pace-g' },
      h('div', null, h('div', { class: 'rp-big num' }, v(d.store)), h('p', { class: 'muted rp-pace-s' }, g ? `Goal ${whole(g.value)}` : 'No goal set for ' + d.name)),
      d.store.value != null && g ? h('div', { class: 'rp-pace-b' }, goalBullet({ value: d.store.value, goal: g.value, max: Math.max(g.value, d.store.value) * 1.18, format: 'money', label: d.name })) : null));
}

/* ---------- 3. by platform, rows that add up ---------- */
function byPlatform(d, model) {
  const t = platformRows({ store: d.store, spend: d.spend, credited: d.credited, roas: d.roas });
  const segs = salesSegments(t);
  const slug = encodeURIComponent(d.b.slug);
  const logo = r => r.kind === 'remainder' ? h('i', { class: 'rp-sw', style: { background: sourceColor('direct') }, 'aria-hidden': 'true' })
    : r.kind === 'spend_only' && !['amazon', 'pinterest', 'snapchat'].includes(r.id) ? h('i', { class: 'rp-sw', style: { background: sourceColor('other') }, 'aria-hidden': 'true' })
    : svgNode(sourceLogo(['meta', 'google', 'tiktok', 'amazon', 'pinterest', 'snapchat'].includes(r.id) ? r.id : 'app', 16));
  const muted = txt => h('span', { class: 'muted' }, txt);
  const name = r => {
    if (r.kind !== 'platform') return h('b', null, r.label);
    const a = h('a', { class: 'rp-pl-a', href: `#/brand/${slug}/ads/${r.id}`, title: `Open ${r.label} in Ads for these dates` }, r.label);
    a.addEventListener('click', () => { try { setChoice({ preset: 'custom', from: d.p.from, to: d.p.to }); } catch {} });
    return a;
  };
  const head = h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Platform'), h('th', { scope: 'col', class: 'n' }, 'Spend'), h('th', { scope: 'col', class: 'n rp-hide-s' }, 'Share of spend'),
    h('th', { scope: 'col', class: 'n' }, 'Sales credited'), h('th', { scope: 'col', class: 'n' }, 'ROAS'), h('th', { scope: 'col', class: 'n rp-hide-s' }, PREV_WORD[d.p.kind])));
  const body = h('tbody', null, t.rows.map(r => h('tr', { class: 'rp-r-' + r.kind, dataset: { row: r.id } },
    h('th', { scope: 'row' }, h('span', { class: 'rp-pl' }, logo(r), name(r), r.kind !== 'platform' ? h('small', { class: 'muted rp-hide-s' }, r.note) : null)),
    h('td', { class: 'n num' }, r.kind === 'remainder' ? muted('No spend') : r.spend == null ? muted(r.spendNote || 'No spend') : whole(r.spend)),
    h('td', { class: 'n num rp-hide-s' }, r.spendShare != null ? Math.round(r.spendShare * 100) + '%' : ''),
    h('td', { class: 'n num' }, r.sales != null ? whole(r.sales) : muted(r.kind === 'spend_only' ? 'Not credited' : (r.note || 'Not read'))),
    h('td', { class: 'n num' }, r.roas != null ? rx(r.roas) : ''),
    h('td', { class: 'n num rp-hide-s muted' }, r.roasPrev != null ? 'was ' + rx(r.roasPrev) : ''))));
  const foot = h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total = store'), h('td', { class: 'n num' }, whole(d.spend.value)), h('td', { class: 'n num rp-hide-s' }, d.spend.value != null ? '100%' : ''),
    h('td', { class: 'n num' }, whole(d.store.value)), h('td', { class: 'n num' }, d.mer.value != null ? rx(d.mer.value) + ' MER' : ''), h('td', { class: 'n num rp-hide-s muted' }, d.mer.compare && d.mer.compare.value != null ? 'was ' + rx(d.mer.compare.value) : '')));
  let al = addsUpLine(t, x => whole(x));
  /* the store read's own spend disagrees with the platforms: never a green check above an amber line, one amber line
     with the gap instead (and the separate state note is dropped) */
  const sGap = d.useFrozen ? null : storeSpendGap(d.spend);
  if (sGap && al.tone === 'ok') al = { tone: 'warn', text: `Sales add up to the store's ${whole(d.store.value)}. Spend does not match: the store read says ${whole(sGap.store)}, the platforms say ${whole(sGap.platforms)} (${whole(Math.abs(sGap.store - sGap.platforms))} ${sGap.store > sGap.platforms ? 'more in the store read' : 'less in the store read'}).` };
  const line = h('p', { class: 'rp-adds ' + al.tone }, ic(al.tone === 'ok' ? 'check' : 'alert'), al.text);
  const email = d.useFrozen && d.frozen.emailOwn
    ? h('p', { class: 'rp-note muted' }, `${d.frozen.emailOwn.label} by its own count: ${whole(d.frozen.emailOwn.value)}. Its count overlaps the rows above, so it is not added.`)
    : nc('Email and SMS as their own row: not connected yet. They sit inside Not from an ad.');
  const notes = [sGap && /store read says/.test(al.text) ? null : stateNote(d.spend), email,
    nc('Spend by type (prospecting, retargeting, creators): not connected yet'),
    nc('New customers and cost per new customer by platform: not connected yet'),
    nc('Amazon new to brand and TikTok Shop (GMV Max, affiliate commissions): not connected yet')];
  let bar = null;
  if (segs && segs.length) {
    bar = h('div', { class: 'rp-split' }, splitBar({ rows: segs, format: 'money', label: 'Store sales by platform' }));
    /* a segment or its legend entry lights its row */
    const tbl = () => bar.closest('.rp-plat');
    const pick = (i, on) => { const sg = segs[i]; const tr = sg && tbl() && tbl().querySelector(`tr[data-row="${sg.rowId}"]`); if (tr) tr.classList.toggle('lit', on); };
    queueMicrotask(() => {
      bar.querySelectorAll('.split i').forEach((el, i) => { el.addEventListener('pointerenter', () => pick(i, true)); el.addEventListener('pointerleave', () => pick(i, false)); });
      bar.querySelectorAll('.src-legend > *').forEach((el, i) => { el.addEventListener('pointerenter', () => pick(i, true)); el.addEventListener('pointerleave', () => pick(i, false)); });
    });
  }
  return block({ title: 'By platform', range: d.win.dates, source: `Spend: each platform · Credited sales: ${model} · Total: ${d.useFrozen ? 'report as sent' : d.store.source ? d.store.source.name : 'store'}`, flush: true, cls: 'rp-plat' },
    bar,
    h('div', { class: 'rp-tw' }, h('table', { class: 'rp-t' }, head, body, foot)),
    h('div', { class: 'rp-plat-f' }, line, ...notes));
}

/* ---------- 4. day by day ---------- */
function marksFor(d, days) {
  const rows = (d.ch && d.ch.rows) || [];
  if (!rows.length) return null;
  const tz = d.b.tz;
  const dayOf = at => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at)); } catch { return String(at).slice(0, 10); } };
  const count = {}; rows.forEach(r => { const k = dayOf(r.at); count[k] = (count[k] || 0) + 1; });
  return days.map(x => count[x] || 0);
}
function dayByDay(d) {
  const s = d.store.series || [], sp = d.spend.series || [], mr = d.mer.series || [];
  if (!s.length) return block({ title: 'Day by day', range: d.win.dates, source: 'Store sales by day' }, empty({ title: 'No days read yet', text: plainNote(d.store.stateNote, 'the store days') || 'The store has not synced these days yet.', icon: 'calendar' }));
  const spAt = Object.fromEntries(sp.map(x => [x.date, x.value])), mrAt = Object.fromEntries(mr.map(x => [x.date, x.value]));
  const days = s.map(x => x.date);
  const goal = d.mer.goal && d.mer.goal.value != null ? d.mer.goal : null;
  const pd = prevDays(d);
  const ghost = pd ? days.map((_, i) => (pd.series[i] ? pd.series[i].value : null)) : null;
  const ghostLabel = PREV_WORD[d.p.kind] + (pd && pd.live ? ' (live)' : '');
  const marks = marksFor(d, days);
  const legend = h('div', { class: 'rp-lg muted' },
    h('span', null, h('i', { class: 'rp-k bar' }), 'Store sales'), h('span', null, h('i', { class: 'rp-k step' }), 'Ad spend'),
    ghost ? h('span', null, h('i', { class: 'rp-k ghost' }), ghostLabel) : null, marks && marks.some(Boolean) ? h('span', null, h('i', { class: 'rp-k mk' }), 'Days with changes') : null);
  const charts = h('div', { class: 'rp-row rp-row-2 rp-inner' },
    h('div', { class: 'rp-daych' }, h('h3', { class: 'rp-sub' }, 'Store sales and ad spend ' + grainWord(d.p)), legend,
      dayBars({ days: s.map(x => ({ date: x.date, value: x.value })), spend: days.map(x => (spAt[x] == null ? null : spAt[x])), ghost, ghostLabel, marks, title: 'Store sales and ad spend ' + grainWord(d.p) })),
    h('div', null, h('h3', { class: 'rp-sub' }, 'Store MER ' + grainWord(d.p)), h('div', { class: 'rp-lg muted' }, h('span', null, h('i', { class: 'rp-k line' }), 'Store MER'), goal ? h('span', null, h('i', { class: 'rp-k goal' }), gName(goal)) : null),
      mr.length ? merLine({ days: mr.map(x => ({ date: x.date, value: x.value })), goal: goal ? goal.value : null, goalLabel: goal ? gName(goal) : null, title: 'Store MER ' + grainWord(d.p) }) : h('p', { class: 'muted' }, 'Not read')));
  const cell = x => (x == null ? h('span', { class: 'muted' }, 'Pending') : whole(x));
  const ratio = rx;
  /* days as rows: the phone form of the weekly table, and the monthly table everywhere */
  const tall = h('table', { class: 'rp-t rp-days rp-days-tall' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Day'), h('th', { scope: 'col', class: 'n' }, 'Sales'), h('th', { scope: 'col', class: 'n' }, 'Ad spend'), h('th', { scope: 'col', class: 'n' }, 'MER'))),
    h('tbody', null, ...days.map((x, i) => h('tr', null, h('th', { scope: 'row' }, dayShort(x)), h('td', { class: 'n num' }, cell(s[i].value)), h('td', { class: 'n num' }, cell(spAt[x])), h('td', { class: 'n num' }, ratio(mrAt[x])))),
      h('tr', { class: 'rp-tot' }, h('th', { scope: 'row' }, 'Total'), h('td', { class: 'n num' }, whole(d.store.value)), h('td', { class: 'n num' }, whole(d.spend.value)), h('td', { class: 'n num' }, d.mer.value != null ? rx(d.mer.value) : ''))));
  let table;
  if (d.p.kind === 'weekly') {
    const wide = h('table', { class: 'rp-t rp-days rp-days-wide' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, h('span', { class: 'sr' }, 'Row')), ...days.map(x => h('th', { scope: 'col', class: 'n' }, dayShort(x))), h('th', { scope: 'col', class: 'n' }, 'Total'))),
      h('tbody', null,
        h('tr', null, h('th', { scope: 'row' }, 'Sales'), ...s.map(x => h('td', { class: 'n num' }, cell(x.value))), h('td', { class: 'n num b' }, whole(d.store.value))),
        h('tr', null, h('th', { scope: 'row' }, 'Ad spend'), ...days.map(x => h('td', { class: 'n num' }, cell(spAt[x]))), h('td', { class: 'n num b' }, whole(d.spend.value))),
        h('tr', null, h('th', { scope: 'row' }, 'MER'), ...days.map(x => h('td', { class: 'n num' }, ratio(mrAt[x]))), h('td', { class: 'n num b' }, d.mer.value != null ? rx(d.mer.value) : ''))));
    table = h('div', { class: 'rp-tw' }, wide, tall);
  } else table = h('details', { class: 'rp-det' }, h('summary', null, 'Every day as a table'), h('div', { class: 'rp-tw' }, tall));
  return block({ title: d.p.kind === 'weekly' ? 'Day by day' : 'Day by day in ' + d.name, range: d.win.dates + ' · ' + grainWord(d.p), source: `Sales: ${d.useFrozen ? 'report as sent' : d.store.source ? d.store.source.name : 'store'} · Spend: each platform · MER: store sales / all ad spend · Changes: change log` }, charts, table,
    d.useFrozen && !ghost ? nc('The previous period by day is not kept in the report as sent') : null,
    pd && pd.live ? h('p', { class: 'rp-note muted' }, 'The report as sent keeps only the previous period totals, so the dashed days are live numbers for those dates.') : null);
}

/* ---------- 4b. week by week (monthly) ---------- */
function weekByWeek(d) {
  const frozenWeeks = d.useFrozen && d.frozen.weeks && d.frozen.weeks.length ? d.frozen.weeks : null;
  const weeks = frozenWeeks || weekBuckets(d.store.series || [], d.spend.series || []);
  if (!weeks.length) return null;
  const rows = weeks.map(w => ({ from: w.from, to: w.to, sales: w.sales, spend: w.spend, mer: w.mer != null ? w.mer : w.spend ? w.sales / w.spend : null, part: w.days != null && w.days < 7, missing: w.missing || 0 }));
  return block({ title: 'Week by week', range: d.win.dates, source: frozenWeeks ? 'Report as sent' : 'Store sales and ad spend by day, summed Monday to Sunday', flush: true },
    h('div', { class: 'rp-tw' }, h('table', { class: 'rp-t' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Week'), h('th', { scope: 'col', class: 'n' }, 'Sales'), h('th', { scope: 'col', class: 'n' }, 'Ad spend'), h('th', { scope: 'col', class: 'n' }, 'MER'))),
      h('tbody', null, rows.map(r => h('tr', null, h('th', { scope: 'row' }, datesLabel(r.from, r.to), r.part ? h('small', { class: 'muted' }, ' part week') : null, r.missing ? h('small', { class: 'muted' }, ` ${r.missing} days pending`) : null),
        h('td', { class: 'n num' }, whole(r.sales)), h('td', { class: 'n num' }, whole(r.spend)), h('td', { class: 'n num' }, r.mer != null ? rx(r.mer) : '')))),
      h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), h('td', { class: 'n num' }, whole(d.store.value)), h('td', { class: 'n num' }, whole(d.spend.value)), h('td', { class: 'n num' }, d.mer.value != null ? rx(d.mer.value) : ''))))));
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
      ? errRow('Could not read the Meta ads for these dates.', plainNote(st.stateNote, 'the ads'))
      : metaSpend(d) >= 50
        ? errRow(`Meta spent ${whole(metaSpend(d))} in these dates, but no ads came back.`)
        : h('p', { class: 'rp-quiet muted' }, ic('image'), 'No ads over $50 of spend in these dates.');
  return block({ title: 'Best ads', range: d.win.dates, source: `Meta ads by spend, live · Spend: Meta · Sales: ${modelLabel(list[0] ? list[0].attribution : 'tw_pixel', 'meta')}${goal && goal.value != null ? ' · ' + gName(goal) : ''}` }, body,
    nc('Google and TikTok ads in this list, ad set reads and Scaled or New tags: not connected yet'));
}

/* ---------- 6. what we changed ---------- */
function changed(d) {
  const rowsAll = d.ch.rows || [];
  /* team and app actions by default; the platform's own events (Meta deliveries, status changes) behind one switch */
  const team = rowsAll.filter(r => !isPlatformChange(r)), events = rowsAll.length - team.length;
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
      h('div', { class: 'rp-ch-m' }, h('b', null, r.summary || r.category || 'Change'), h('span', { class: 'muted' }, [r.objectName, r.actor].filter(Boolean).join(' · ')), r.clientWhy ? h('span', { class: 'rp-ch-why' }, r.clientWhy) : null))))
      : d.ch.state === 'error'
        ? errRow('Could not read the change log for these dates.', plainNote(d.ch.stateNote, 'the change log'))
        : h('p', { class: 'rp-quiet muted' }, ic('undo'), d.ch.capped ? 'No team changes in the events read.' : events && !showAll && TEAM ? `No team changes in these dates. ${events} Meta ${events === 1 ? 'event' : 'events'} behind the switch.` : 'No changes in these dates.');
    const shownTotal = showAll ? rowsAll.length : team.length;
    const all = shownTotal > rows.length ? h('a', { class: 'rp-more', href: `#/brand/${encodeURIComponent(slug)}/changes/index` }, `See all ${shownTotal} ${showAll ? 'changes' : 'team changes'}`, ic('chevron-right')) : null;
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
  const card = (title, src, ph) => {
    const ed = editToggle(ctx, title, 4);
    return block({ title, source: src, share: false, actions: ed ? [ed.btn] : null }, h('p', { class: 'rp-read-ph muted' }, ph), ed ? ed.box : null);
  };
  return h('div', { class: 'rp-row ' + (TEAM ? 'rp-row-3' : 'rp-row-2') },
    card('What we learned', 'Written by the team', 'Lessons land here after the call, one per line with its number.'),
    card(nxt, 'Written by the team', 'The plan lands here after the call, one dated step per line with who owns it.'),
    TEAM ? block({ title: 'Waiting on you', source: 'Open asks to the client', share: false }, nc('Open asks: not connected yet')) : null);
}

/* ---------- 8. the store strip ---------- */
function storeStrip(d) {
  const nb = d.ord.breakdown && d.ord.breakdown.rows ? d.ord.breakdown.rows : null;
  const ret = nb ? nb.find(r => r.id === 'returning') : null;
  const stat = (label, m, val, sub) => h('div', { class: 'rp-stat' }, h('span', { class: 'rp-tile-l' }, label), h('b', { class: 'num' }, val != null ? val : v(m)), sub ? h('span', { class: 'muted' }, sub) : null);
  return block({ title: 'Store', range: d.win.dates, source: (d.useFrozen ? 'Report as sent' : d.store.source ? d.store.source.name : 'Store') + ' · Store sales: ' + scopeOf(d.store).label, cls: 'rp-store' },
    h('div', { class: 'rp-stats' },
      stat('Orders', d.ord, null, d.ord.compare && d.ord.compare.value != null ? `${PREV_WORD[d.p.kind]} ${fmtValue(d.ord.compare.value, 'count')}` : null),
      stat('Average order', d.avg, d.avg.value != null ? whole(d.avg.value) : null, d.avg.compare && d.avg.compare.value != null ? `${PREV_WORD[d.p.kind]} ${whole(d.avg.compare.value)}` : null),
      stat('Returning customer orders', null, ret ? fmtValue(ret.value, 'count') : NONE, ret && ret.share != null ? Math.round(ret.share * 100) + '% of orders' : null)),
    nc('Conversion rate and add to cart rate: not connected yet'));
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

