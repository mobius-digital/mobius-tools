/* Ads > Meta on the v7 design system (profit/DESIGN.md), behind the look switch (look.js isV7, ?v7=1). The old look
   never loads this file: meta.js asks isV7() first. Same reads as the old page (meta-view.js loadMeta).
   The page's question: which campaigns, ad sets and ads are earning, and what do I change? Its job: change them here.
   DESIGN 5i: Ads opens on the work, not a hero. Top to bottom:
     1. One row of tiles: Meta spend, credited sales, ROAS and CPA against the goal, orders (each opens its pop-up).
     2. The tree (wide card): campaigns > ad sets > ads, like Ads Manager or Triple Whale's Ads view. Search by name, a
        status filter, "Has a call" and the calls list; the date range is the top bar's; the filters live in the address.
        Every row has its on or off switch, and the row that holds the budget (a CBO campaign or an ABO ad set) edits it
        in place. Writes go through write.js meta.check then meta.write (v7-write.js, the same door as the buyer list and
        the Change sheet): the row moves at once and goes back if Meta refuses, a step over 50% asks first, and a toast
        offers Undo (24 hours in the Change Log). The info button on a campaign or ad set opens its scorecard (ad set
        first: its ads as picture cards); an ad opens its own sheet. Today's AI call sits in its own column.
     3. Paired cards: spend and sales by day (Chart / Table), and what changed on the account.
   Attribution: every sales, ROAS, CPA and order figure is the picked model (Triple Whale unless the brand has none);
   spend, budget and delivery are Meta's own. Sample mode writes to the sample writer only (nothing is sent). */

import { h, ic } from '../../kit/v7-dom.js';
import { AI_NAME } from '../../config.js';
import { numText } from '../../kit/number.js';
import { modelLabel, modelOf, pixelModel } from '../../sources.js';
import { foldChanges, foldSame, platformSpend, creditedSales } from '../../metrics.js';
import { windowFor, trendChoice, setTrend, trendWindow } from '../../window.js';
import { changeOverview, overviewLines } from './changes-sum.js';
import { callsFor, callFor } from '../../calls.js';
import { isSample } from '../../data.js';
import { setWriter } from '../../write.js';
import { queryNow } from '../../kit/query.js';
import { card, tile, stateChip, btn, sheet7, table7, withTable, channelLines, adSetRow, stateBox, relTime, rise, metricPop, statGrid, funnel, skeleton7, treeTable7, search7, select7, chip, trendControl } from '../../kit/v7.js';
import { bucketFor, bucketSeries } from '../home/v7.js';
import { deliveryOf, derive, withShares, chartDays, salesSpendDays } from './model.js';
import { openAdPanel } from './detail.js';
import { adCreatives, adDaysAll } from './reads.js';
import { onOff, budgetCell, platformCount } from './v7-table.js';
import { metaSwitch, metaBudgetCheck } from './v7-write.js';
import { carriesBudget, switchState, controlsFor, paybackLine, resultsBadge, adStatusOf, adEarly, treeTotals } from './v7-model.js';
import { applyEdit } from './edit-model.js';
import { openEdit } from './edit.js';
import { sampleWrite, sampleObjects } from './write-sample.js';

/* ---------- formats (the one number rule: $1,000 and up without cents, ratios 2 decimals) ---------- */
const okN = v => v != null && v !== '' && isFinite(+v);
const money = v => (!okN(v) ? 'No data' : numText(+v, 'money').replace(/\.00$/, ''));
const cents = v => (!okN(v) ? 'No data' : numText(+v, 'money_precise'));
const ratio = v => (!okN(v) ? 'No data' : numText(+v, 'ratio'));
const count = v => (!okN(v) ? 'No data' : Math.round(+v).toLocaleString('en-US'));
const pct = v => (!okN(v) ? 'No data' : (+v * 100).toFixed(+v < 0.1 ? 2 : 1) + '%');
const short = v => (v >= 1e6 ? '$' + (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : '$' + Math.round(v));
const num = v => (okN(v) ? +v : null);
const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
const div = (a, b) => (okN(a) && okN(b) && +b > 0 ? +a / +b : null);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
const winText = w => (!w ? '' : !w.label || w.label === w.dates ? w.dates || '' : w.label);
const LIVE = new Set(['Live', 'Scheduled']);
const CAP = 50;
const LEVEL_ONE = { campaign: 'campaign', adset: 'ad set', ad: 'ad' };
const LEVEL_HEAD = { campaign: 'Campaigns', adset: 'Ad sets', ad: 'Ads' };
/** A number against its goal: the arrow and the word go with the color, never color alone. */
const goalCell = (text, tone, low) => (!tone ? text : h('span', { class: 'l7-gc l7-t-' + tone, title: tone === 'good' ? (low ? 'Under goal' : 'Above goal') : (low ? 'Over goal' : 'Under goal') }, ic(tone === 'good' ? (low ? 'arrow-down' : 'arrow-up') : (low ? 'arrow-up' : 'arrow-down')), text, h('span', { class: 'l7-sr' }, tone === 'good' ? (low ? ', under goal' : ', above goal') : (low ? ', over goal' : ', under goal')))); // Meta's limit of active ads in one ad set

/** Who gave the credit, in words. */
function creditBy(id) { const m = modelOf(id); if (m && m.lc) return m.label; return m && m.tw ? 'Triple Whale ' + String(m.label).toLowerCase() : modelLabel(id, 'meta'); }

/** The goal read on one number: 'good' | 'bad' | null. lowerBetter for a cost. */
/** The change log's API words in plain English: "ACTIVE to PAUSED" reads "turned off", no double colons. */
function plainChange(t) {
  let x = String(t);
  /* a budget change reads as one sentence shape, the undo as "back to" the old number */
  const bm = x.match(/^(Undone:\s*)?Budget:\s*(?:ad set|campaign)?\s*"([^"]+)"\s*(?:daily )?budget\s*\$([\d,.]+)(?:\/day)?\s*to\s*\$([\d,.]+)(?:\/day)?\s*(?:\([+-]?\d+%\))?\s*$/i);
  if (bm) {
    const [, undo, name, a, b] = bm, from = +a.replace(/,/g, ''), to = +b.replace(/,/g, '');
    const up = to > from, pct = from > 0 ? Math.round(Math.abs(to - from) / from * 100) : null;
    return undo ? 'Undid the ' + (up ? 'raise' : 'cut') + ' on "' + name + '": back to $' + a + ' a day'
      : (up ? 'Raised' : 'Lowered') + ' the daily budget on "' + name + '" from $' + a + ' to $' + b + (pct != null ? ' (' + (up ? '+' : '-') + pct + '%)' : '');
  }
  const turn = /^Turn (off|on) /i.test(x);
  x = x.replace(/:\s*(ACTIVE|PAUSED) to (ACTIVE|PAUSED)\s*$/i, (m, a, b) => (turn ? '' : ', turned ' + (b.toUpperCase() === 'PAUSED' ? 'off' : 'on')))
    .replace(/^Turn (off|on) /i, (m, w) => 'Turned ' + w.toLowerCase() + ' ')
    .replace(/^Undone:\s*([^:]+):\s*/i, (m, what) => 'Undid the ' + what.trim().toLowerCase() + ' change on ');
  return x;
}

/** CPM is spend over impressions (the account's on the total row, never the last row's), Meta's own figure when impressions are missing. */
function cpmOf(r) { return r && okN(r.spend) && okN(r.impressions) && +r.impressions > 0 ? +r.spend / +r.impressions * 1000 : num(r && r.cpm); }

function toneOf(v, goal, lowerBetter) {
  if (!okN(v) || !okN(goal)) return null;
  return lowerBetter ? (+v <= +goal ? 'good' : 'bad') : (+v >= +goal ? 'good' : 'bad');
}

/** One ad set's state in words (ad set first: the set is judged before any ad in it). */
export function setState(s, { goal, goalCost }) {
  if (s.lead) return { tone: null, text: 'Lead ads' };
  if (!okN(s.spend) || +s.spend <= 0) return { tone: null, text: 'No spend' };
  if (!(+s.purchases > 0)) return okN(goalCost) && +s.spend < 2 * goalCost ? { tone: null, text: 'Waiting for data' } : { tone: 'bad', text: 'No sales yet' };
  if (okN(goal)) return +s.roas >= goal ? { tone: 'good', text: 'Above goal ROAS' } : { tone: 'bad', text: 'Under goal ROAS' };
  if (okN(goalCost)) return +s.cpa <= goalCost ? { tone: 'good', text: 'Under goal CPA' } : { tone: 'bad', text: 'Over goal CPA' };
  return { tone: null, text: 'No goal set' };
}

/** Every ad set with its campaign and its ads, newest numbers merged, sorted. */
export function setsOf(campaigns = []) {
  const out = [];
  campaigns.forEach(c => (c.children || []).forEach(s => out.push({ ...s, lead: !!(s.lead || c.lead), campaign: c, ads: (s.children || []).map(a => (s.lead || c.lead ? { ...a, lead: true } : a)).slice().sort((a, b) => (+b.spend || 0) - (+a.spend || 0)) })));
  return out;
}

export function renderMeta7(el, ctx, d) {
  const brand = ctx.brand;
  if (d.notConnected) {
    const c = card({ title: 'Meta is not connected for ' + brand.name, sub: 'Meta spend, sales, ROAS and every ad show here once the ad account is connected.' });
    c.append(stateBox({ kind: 'noaccess', title: 'Meta is not connected', text: 'Connect the ad account in Settings to see spend, sales, ROAS and every ad here.' }));
    el.append(h('div', { class: 'l7 l7-meta' }, c));
    return;
  }
  new Meta7(el, ctx, d).draw();
}

/* the status filter: what the tree shows */
export const STATUS = [
  { value: 'active', label: 'On, or spent in these dates', note: 'On, or had spend in these dates' },
  { value: 'on', label: 'On', note: 'Switched on in Meta' },
  { value: 'off', label: 'Off', note: 'Switched off in Meta' },
  { value: 'all', label: 'Everything', note: 'Every row, spend or not' },
];
const KIDS = { campaign: 'ad sets', adset: 'ads' };

/** The page's filters in the address (#/...?q=bfcm&st=on&calls=1), so a shared link opens the same cut. */
export function parseFilters(qs) { const q = new URLSearchParams(String(qs || '')); return { q: q.get('q') || '', st: STATUS.some(s => s.value === q.get('st')) ? q.get('st') : 'active', calls: q.get('calls') === '1' }; }
export function filterQuery(f, keep = '') {
  const q = new URLSearchParams(String(keep || ''));
  const put = (k, v) => (v ? q.set(k, v) : q.delete(k));
  put('q', String(f.q || '').trim()); put('st', f.st === 'active' ? '' : f.st); put('calls', f.calls ? '1' : '');
  return q.toString();
}
function writeQuery(f) {
  try {
    const [path] = String(location.hash || '#/').split('?');
    const next = filterQuery(f, queryNow());
    history.replaceState(history.state, '', location.pathname + location.search + path + (next ? '?' + next : ''));
  } catch {}
}

/** Filter a tree of nodes ({ id, name, on, spend, call, children }). The status filter applies to every row; a name
    match keeps the row and everything under it (still status filtered) and the rows above it; "Has a call" keeps the
    rows with a call and the rows above them. -> { rows, hits, open (ids of rows to open so a match shows) } */
export function filterTree(nodes, { q = '', st = 'active', calls = false } = {}) {
  const needle = String(q).trim().toLowerCase();
  const open = new Set();
  let hits = 0;
  const okSt = n => (st === 'all' ? true : st === 'on' ? !!n.on : st === 'off' ? !n.on : !!n.on || (n.spend != null && n.spend > 0));
  const walk = (list, inMatch) => list.map(n => {
    const named = !needle || inMatch || String(n.name || '').toLowerCase().includes(needle);
    const self = named && (!calls || !!n.call) && okSt(n);
    const kids = n.children ? walk(n.children, inMatch || (!!needle && String(n.name || '').toLowerCase().includes(needle))).filter(Boolean) : [];
    if (!self && !kids.length) return null;
    const via = kids.some(k => k._hit || k._via);
    if (via && (needle || calls)) open.add(String(n.id));
    if (self) hits++;
    return { ...n, children: kids.length ? kids : undefined, _hit: !!(self && (needle || calls)), _via: via };
  }).filter(Boolean);
  return { rows: walk(nodes, false), hits, open };
}

class Meta7 {
  constructor(el, ctx, d) {
    this.el = el; this.ctx = ctx; this.d = d; this.b = ctx.brand; this.win = ctx.win;
    const { ro, cp } = d;
    this.goal = ro.goal && okN(ro.goal.value) ? +ro.goal.value : null;
    this.goalCost = cp.goal && okN(cp.goal.value) ? +cp.goal.value : null;
    /* the goal this page judges by: the Meta goal when one is set (a platform rung), else the brand goal. Named every time it shows. */
    this.gw = (ro.goal && ro.goal.rung === 'platform') || (cp.goal && cp.goal.rung === 'platform') ? 'Meta goal' : 'Brand goal';
    this.model = modelOf(d.model);
    this.credit = creditBy(d.model);
    /* the badge on every sales, ROAS, CPA and order figure names who counted it: Meta when the read is Meta's own */
    this.res = resultsBadge({ model: d.model, noTw: d.noTw, resultsId: ((d.tree && d.tree.resultsSource) || (d.sales && d.sales.source) || {}).id });
    this.rowsWin = d.rowsWin || this.win;
    this.yest = this.rowsWin !== this.win;
    const rowsTree = d.rowsTree || d.tree;
    const byAd = new Map((d.adList || []).map(a => [a.id, a]));
    this.crs = d.creatives || new Map();
    const enrich = r => {
      const a = r.level === 'ad' ? byAd.get(r.id) : null;
      const cr = r.level === 'ad' ? this.crs.get(r.id) : null;
      const out = a ? { ...r, firstClickRevenue: a.firstClickRevenue, lastClickRevenue: a.lastClickRevenue, age: a.age, thumb: a.thumb || undefined, tags: a.tags } : { ...r };
      if (cr && cr.thumb) out.thumb = cr.thumb;
      if (r.children) out.children = r.children.map(enrich);
      return out;
    };
    this.rows = withShares((rowsTree.campaigns || []).map(enrich).map(derive), rowsTree.total && rowsTree.total.spend);
    this.total = rowsTree.total ? derive(rowsTree.total) : null;
    this.sets = setsOf(this.rows);
    this.calls = null;
    this.callsOff = false;
    this.f = parseFilters(queryNow());
    this.opened = null;
    this.controls = controlsFor(ctx.session, this.b, { failed: !(rowsTree.campaigns || []).length });
    /* what the switch and the budget cell hand v7-write.js: the rows (the ad set first read), the goal, and how the page moves after a write */
    const opts = { brand: this.b, rows: this.rows, win: this.rowsWin, model: d.model, goal: this.goal, goalCost: this.goalCost, onDone: e => this.moved(e), onUndo: e => this.moved(e) };
    this.wo = { ...opts, editOpts: opts };
  }

  head() {
    const { spend, sales, tree } = this.d;
    const rs = tree.resultsSource || sales.source || { id: 'triple_whale', name: 'Triple Whale' };
    this.ctx.setHead({ title: 'Ads', asOf: tree.asOf || spend.asOf,
      sources: [{ id: 'meta', name: 'Meta', asOf: spend.asOf ? Date.parse(spend.asOf) : null, state: spend.state }, { id: rs.id, name: rs.name + ' (results)', asOf: sales.asOf ? Date.parse(sales.asOf) : null, state: sales.state }] });
  }

  draw() {
    this.head();
    /* sample mode: switches, budgets, Yes and Undo run against the sample writer (nothing is sent); meta.js cleanup puts the door back */
    if (isSample()) { setWriter(sampleWrite); sampleObjects(this.rows); }
    const root = h('div', { class: 'l7 l7-meta l7-meta2' });
    root.append(this.ask(), rise(this.kpis(), 0), rise(this.treeCard(), 1), h('div', { class: 'l7-pair' }, this.chartCard(), this.changesCard()));
    this.el.replaceChildren(root);
    this.loadCalls();
    this.openFromLink();
  }

  /* a link from the Morning report (2026-12-08): ?ad=<id> opens that ad, ?row=<id> that ad set or campaign. Once per
     draw; a row that is not on the page (no spend in the window, or off with Live picked) leaves the page as it is. */
  openFromLink() {
    if (this.linked) return;
    const q = new URLSearchParams(queryNow());
    const ad = q.get('ad'), row = q.get('row');
    if (!ad && !row) return;
    this.linked = true;
    const go = () => {
      if (ad) { const s = this.findSet(ad); const a = s && (s.children || []).find(x => String(x.id) === String(ad)); if (a) return this.openAd(a, s); }
      const r = row && (this.rowById(row, 'adset') || this.rowById(row, 'campaign'));
      if (r) this.openRow(r);
    };
    requestAnimationFrame(() => requestAnimationFrame(go));
  }

  /* ---------- 0. the page question and its answer in one line (ROAS against the goal, then cost a sale) ---------- */
  ask() {
    const { sales, ro, cp } = this.d;
    const ok = sales.state !== 'error' && okN(ro.value);
    /* one rule with the tiles: Yes only when every goal that is set is met; ROAS and CPA disagreeing says both */
    const a = ok ? paybackLine({ roas: ro.value, goal: this.goal, cpa: cp.value, goalCost: this.goalCost, fmt: { ratio, money: cents } }) : null;
    return h('div', { class: 'l7-ask l7-ask-meta' }, h('b', null, 'Is Meta paying back?'), a ? h('span', { class: 'l7-ask-a' + (a.tone ? ' l7-ask-' + a.tone : '') }, a.text) : null);
  }

  /* ---------- 1. one row of tiles ---------- */
  kpis() {
    const { spend, sales, ro, cp, tree } = this.d, t = tree.total || {};
    const salesOk = sales.state !== 'error' && okN(sales.value);
    const cmp = spend.compare && okN(spend.compare.deltaPct) ? spend.compare : null;
    const goalSub = (v, g, low) => {
      const tone = toneOf(v, g, low);
      if (!tone) return okN(v) && !okN(g) ? h('div', { class: 'l7-wn' }, 'No goal set') : null;
      const good = tone === 'good';
      return h('div', { class: 'l7-tsub l7-t-' + tone }, ic(good !== low ? 'arrow-up' : 'arrow-down'), (low ? (good ? 'Under ' : 'Over ') : (good ? 'Above ' : 'Under ')) + (this.gw === 'Meta goal' ? 'Meta goal' : 'brand goal') + ' ' + (low ? cents(g) : ratio(g)));
    };
    return h('div', { class: 'l7-krow l7-k4', role: 'group', 'aria-label': 'Meta, ' + winText(this.win) },
      tile({ label: 'Spend', value: spend.value, fmt: money, src: 'meta', onClick: () => this.pop('spend'), sub: cmp ? h('div', { class: 'l7-wn' }, (cmp.deltaPct >= 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(cmp.deltaPct * 100)) + '% on the period before') : null }),
      /* four tiles, one row down to 768 and 2 x 2 on a phone (no orphan): the order count rides under Sales and opens its own pop-up */
      tile({ label: 'Sales', value: salesOk ? sales.value : null, fmt: money, src: this.res, onClick: () => this.pop('sales'),
        sub: okN(t.purchases) ? h('div', { class: 'l7-wn' }, count(t.purchases) + ' orders') : null }),
      tile({ label: 'ROAS', value: salesOk ? ro.value : null, fmt: ratio, src: this.res, onClick: () => this.pop('roas'), sub: goalSub(ro.value, this.goal, false) }),
      tile({ label: 'CPA', value: salesOk ? cp.value : null, fmt: cents, src: this.res, onClick: () => this.pop('cpa'), sub: goalSub(cp.value, this.goalCost, true) }));
  }

  /** The metric pop-up behind every tile. */
  pop(key) {
    const { spend, sales, ro, cp, tree } = this.d, t = tree.total || {}, w = winText(this.win);
    const src = 'Spend and delivery: Meta. Sales and orders: ' + this.credit + '.';
    const P = {
      spend: { title: 'Meta ad spend', value: money(spend.value), rows: [{ label: 'CPM', value: cents(t.cpm) }, { label: 'CTR (link)', value: pct(t.ctr) }, { label: 'Impressions', value: count(t.impressions) }], text: 'Meta’s own spend. ' + src },
      sales: { title: 'Meta sales', value: money(sales.value), rows: [{ label: 'Orders', value: count(t.purchases) }, { label: 'Orders Meta claims', value: count(t.platformPurchases) }, { label: 'Spend', value: money(spend.value) }, { label: 'ROAS', value: ratio(ro.value) }, { label: 'Meta’s own sales count', value: money(t.platformRevenue) }], text: 'Sales ' + this.credit + ' credits to Meta ads. ' + src },
      orders: { title: 'Meta orders', value: count(t.purchases), rows: [{ label: 'CPA', value: cents(cp.value) }, { label: 'Orders Meta claims', value: count(t.platformPurchases) }], text: 'Orders ' + this.credit + ' credits to Meta ads. Meta’s own count is beside it, for reference only.' },
      roas: { title: 'ROAS', value: ratio(ro.value), rows: [{ label: this.gw + ', ROAS', value: this.goal ? ratio(this.goal) : 'No goal set' }, { label: 'Sales', value: money(sales.value) }, { label: 'Spend', value: money(spend.value) }], text: 'Sales ' + this.credit + ' credits to Meta over Meta spend.' },
      cpa: { title: 'CPA', value: cents(cp.value), rows: [{ label: this.gw + ', CPA', value: this.goalCost ? cents(this.goalCost) : 'No goal set' }, { label: 'Orders', value: count(t.purchases) }, { label: 'Spend', value: money(spend.value) }], text: 'Meta spend over the orders ' + this.credit + ' credits.' },
    }[key];
    if (P) metricPop({ ...P, win: w });
  }

  /* ---------- 2. the tree ---------- */
  /** Today's AI calls by the object they move; the tree draws them in their own column. */
  loadCalls() {
    callsFor(this.b).then(res => {
      this.callsOff = res.mode === 'data';
      this.calls = new Map((res.calls || []).filter(c => c.objectId && (c.platform || 'meta') === 'meta' && !c.expired && !c.decided).map(c => [String(c.objectId), c]));
      if (this.el.isConnected) this.redrawTree(false, true);
    }).catch(() => { this.calls = new Map(); if (this.el.isConnected) this.redrawTree(false, true); });
  }
  callOf(r) { return (r && this.calls && !this.callsOff && this.calls.get(String(r.id))) || null; }

  treeCard() {
    const el = card({ title: 'Campaigns, ad sets and ads', win: this.yest ? 'Yesterday' : winText(this.rowsWin), cls: 'l7-tree-c', sub: 'Every campaign with its ad sets and ads under it. Open a row to see the ones inside it.' });
    if (this.yest) el.append(h('p', { class: 'l7-note' }, 'Ads sync each night, so today shows yesterday’s campaigns. The tiles above are today.'));
    const bar = h('div', { class: 'l7-tbar', role: 'search', 'aria-label': 'Filter campaigns, ad sets and ads' });
    this.find = search7({ value: this.f.q, label: 'Search campaigns, ad sets and ads by name', placeholder: 'Search by name, like BFCM', onInput: v => { this.f.q = v; writeQuery(this.f); this.redrawTree(true); } });
    this.stSel = select7({ value: this.f.st, label: 'Show', options: STATUS, onChange: v => { this.f.st = v; writeQuery(this.f); this.redrawTree(true); } });
    this.callChip = chip('Has a call', { on: this.f.calls, onClick: b => { this.f.calls = b.getAttribute('aria-pressed') === 'true'; writeQuery(this.f); this.redrawTree(true); } });
    const allCalls = btn('All calls', { kind: 'quiet', onClick: () => import('./suggest.js').then(S => S.openSuggest(this.ctx, {})) });
    /* the AI mark is the ember ring, never a sparkle (DESIGN 9.5) */
    for (const b of [this.callChip, allCalls]) b.prepend(h('span', { class: 'l7-ring l7-ring-s', 'aria-hidden': 'true' }));
    this.allCalls = allCalls;
    bar.append(this.find.el, h('span', { class: 'l7-tbar-l' }, h('span', { 'aria-hidden': 'true' }, 'Show'), this.stSel.el), this.callChip, h('span', { class: 'l7-tbar-sp' }), allCalls);
    this.countEl = h('p', { class: 'l7-tcount', 'aria-live': 'polite' });
    this.treeBody = h('div', { class: 'l7-tree-b' });
    el.append(bar, this.countEl, this.treeBody);
    this.redrawTree();
    return el;
  }
  /** Redraw the tree with the same rows open, the same sort and the same focus. soft = a background redraw (calls, pictures):
      it waits while someone is typing a budget or has its confirm open, so an edit is never torn down. */
  redrawTree(filtering = false, soft = false) {
    if (!this.treeBody) return;
    const a = document.activeElement, inside = a && this.treeBody.contains(a);
    if (soft && ((inside && a.tagName === 'INPUT') || this.treeBody.querySelector('.v7-bin'))) { clearTimeout(this.softT); this.softT = setTimeout(() => this.redrawTree(false, true), 900); return; }
    if (filtering) this.autoOpen = true;
    const tr = inside ? a.closest('tr') : null, rid = tr && tr.getAttribute('data-rid');
    const what = !inside ? null : a === tr ? 'row' : a.closest('[role="switch"]') ? '[role="switch"]' : a.classList.contains('l7-tdisc') ? '.l7-tdisc' : a.classList.contains('l7-topen') ? '.l7-topen' : a.closest('.tbud') ? '.tbud button, .tbud input' : 'row';
    this.treeBody.replaceChildren(this.tree());
    if (rid) {
      const row = this.treeBody.querySelector('tr[data-rid="' + CSS.escape(rid) + '"]');
      const to = row && (what === 'row' ? row : row.querySelector(what) || row);
      if (to && to.focus) to.focus({ preventScroll: true });
    }
  }

  /** One tree node from a Meta row, with the values the columns read. */
  node(r, campaign = null) {
    const lead = !!r.lead;
    const n = { id: String(r.id), level: r.level, _r: r, _c: campaign, name: r.name || 'Unnamed', delivery: (r.level === 'ad' && adStatusOf(r.status).label) || deliveryOf(r.status) || '', lead, on: r.level === 'ad' ? adStatusOf(r.status).on : switchState(r.status).on, early: r.level === 'ad' && !lead && this.early(r),
      budget: num(r.budget), spend: num(r.spend), sales: lead ? null : num(r.revenue), roas: lead ? null : num(r.roasShown ?? r.roas), cpa: lead ? null : num(r.cpaShown ?? r.cpa),
      orders: num(r.purchases), metaOrders: num(r.platformPurchases), ctr: num(r.ctr), cpm: cpmOf(r), call: this.callOf(r) ? 1 : 0 };
    if (r.children && r.children.length) n.children = r.children.map(k => this.node(k, r.level === 'campaign' ? r : campaign));
    return n;
  }

  /** Too early to judge an ad (the ad call rules, v7-model adEarly): its ROAS and CPA are not painted against the goal. */
  early(r) { const t = this.total || {}; return adEarly(r, { goal: this.goal, goalCost: this.goalCost, aov: okN(t.revenue) && +t.purchases > 0 ? +t.revenue / +t.purchases : null }); }
  /** The ROAS or CPA cell of a tree row: the goal read, or "Too early" on an ad that has not had the time or the spend. */
  judged(text, v, r, goal, low) {
    if (r && r.early) return h('span', { class: 'm7-early', title: 'Too early to judge: wait for 2x the goal cost spent and 3 days live' }, h('span', null, text), h('small', null, 'Too early'));
    return goalCell(text, r && !r._total ? toneOf(v, goal, low) : null, low);
  }

  clearFilters() {
    this.f = { q: '', st: 'active', calls: false };
    writeQuery(this.f);
    const inp = this.find && this.find.input; if (inp) inp.value = '';
    this.callChip.setAttribute('aria-pressed', 'false');
    this.stSel.set('active');
    this.redrawTree();
  }

  tree() {
    const { rows, hits, open } = filterTree(this.rows.map(r => this.node(r)), this.f);
    const filtering = !!(this.f.q.trim() || this.f.calls || this.f.st !== 'active');
    if (!this.opened) {
      /* first paint: the campaign with the most spend open, so the tree shows its depth */
      const top = rows.slice().sort((a, b) => (b.spend || 0) - (a.spend || 0))[0];
      this.opened = new Set(top && top.children ? [top.id] : []);
      if (filtering) this.autoOpen = true;
    }
    if (this.autoOpen) { open.forEach(id => this.opened.add(id)); this.autoOpen = false; }
    const camps = rows.length;
    this.countEl.textContent = filtering
      ? (hits ? hits + (hits === 1 ? ' row matches' : ' rows match') + (this.f.q.trim() ? ' "' + this.f.q.trim() + '"' : '') + '.' : '')
      : camps + (camps === 1 ? ' campaign is on or had spend' : ' campaigns are on or had spend') + ' in these dates. Open one for its ad sets and ads.';
    this.callChip.querySelector('em')?.remove();
    let nCalls = 0; if (this.calls && !this.callsOff) { const walk = l => (l || []).forEach(x => { if (this.callOf(x)) nCalls++; walk(x.children); }); walk(this.rows); }
    this.callChip.hidden = this.callsOff; this.allCalls.hidden = this.callsOff;
    if (nCalls) this.callChip.append(h('em', null, String(nCalls)));
    if (!rows.length) {
      if (filtering) return stateBox({ kind: 'filtered', title: this.f.q.trim() ? 'Nothing matches "' + this.f.q.trim() + '"' : 'Nothing matches these filters', text: 'Try another name, or show everything.', action: 'Clear filters', onAction: () => this.clearFilters() });
      return stateBox({ kind: 'empty', title: 'No campaigns', text: 'No Meta campaign is on or had spend in ' + winText(this.rowsWin) + '.' });
    }
    /* the sales the attribution could not tie to one campaign get their own line, so the rows add up to the total */
    const t = this.total || {};
    const { ro, cp, spend } = this.d, same = !this.yest;
    /* the Total row's spend is the tile's (Meta's account figure) on the same dates; what the rows do not hold of it
       rides on the line below, so the rows still add up to the total (audit 12-06: $20,676 vs $20,681) */
    const { totSpend, gap } = treeTotals({ rows: this.rows, total: t, tileSpend: spend.value, same });
    if (!filtering && gap) rows.push({ id: '_gap', level: 'gap', _gap: true, name: 'Not tied to one campaign', delivery: '', ...gap, _r: {} });
    const total = filtering ? null : { name: 'Total', spend: totSpend, sales: num(t.revenue), roas: same && okN(ro.value) ? +ro.value : div(t.revenue, t.spend), cpa: same && okN(cp.value) ? +cp.value : div(t.spend, t.purchases), orders: num(t.purchases), metaOrders: num(t.platformPurchases), ctr: num(t.ctr), cpm: cpmOf(t), _total: true };
    const pix = pixelModel(this.model);
    const leadOr = f => (v, r) => (r && r.lead ? 'Lead ads' : f(v));
    const cols = [
      { key: 'on', label: 'On or off', ctl: true, sort: false, fmt: (v, r) => this.switchCell(r) },
      { key: 'name', label: 'Name', name: true, fmt: (v, r) => this.nameCell(r) },
      { key: 'delivery', label: 'Delivery', drop: true, cls: 'm7-wide' },
      { key: 'budget', label: 'Daily budget', num: true, keep: true, cls: 'tbud', fmt: (v, r) => this.budgetCellOf(r) },
      { key: 'spend', label: 'Spend', num: true, keep: true, fmt: (v, r) => (r && r._gap && v == null ? 'No spend' : money(v)) },
      { key: 'sales', label: 'Sales', num: true, fmt: leadOr(money) },
      { key: 'roas', label: 'ROAS vs goal', num: true, keep: true, fmt: (v, r) => (r && r._gap ? '' : r && r.lead ? 'Lead ads' : this.judged(ratio(v), v, r, this.goal, false)) },
      { key: 'cpa', label: 'CPA vs goal', num: true, fmt: (v, r) => (r && (r._gap || r.lead) ? '' : r && r.early ? h('span', { class: 'm7-early' }, cents(v)) : goalCell(cents(v), r && !r._total ? toneOf(v, this.goalCost, true) : null, true)) },
      { key: 'orders', label: 'Orders', num: true, drop: true, fmt: (v, r) => (pix && r && okN(r.metaOrders) && !r._gap ? platformCount(count(v), { platform: 'Meta', count: r.metaOrders, countText: count(r.metaOrders), mainText: count(v) + ' orders', credited: this.credit }) : count(v)) },
      { key: 'cpm', label: 'CPM', num: true, drop: true, fmt: (v, r) => (r && r._gap ? '' : cents(v)) },
    ];
    /* the calls column needs the room: CPM steps out (it stays on the Spend tile's sheet), or the tree scrolls sideways at 1440 */
    if (!this.callsOff) cols.splice(cols.findIndex(c => c.key === 'cpm'), 1);
    if (!this.callsOff) cols.push({ key: 'call', label: AI_NAME, sort: false, keep: true, cls: 'tcall', fmt: (v, r) => this.callCell(r) });
    const leadNote = this.rows.some(r => r.lead && +r.spend > 0) ? ' Total ROAS and CPA count sales campaigns only.' : '';
    const tt = treeTable7({ cols, rows, total, sortKey: this.sortKey || 'spend', sortDir: this.sortDir || 'desc', onSort: (k, d) => { this.sortKey = k; this.sortDir = d; }, open: [...this.opened], kids: r => KIDS[r.level] || 'rows',
      caption: 'Spend, budget, delivery and CPM: Meta. Sales, ROAS, CPA and orders: ' + this.credit + '.' + leadNote,
      onToggle: (id, isOpen) => { if (isOpen) { this.opened.add(id); this.thumbsFor(id); } else this.opened.delete(id); },
      onRow: r => {
        if (r._gap) return this.openGap(r);
        if (r.level === 'ad') this.openAd(r._r, this.findSet(r._r.id));
        else if (r.level === 'adset') this.openSet(this.sets.find(s => String(s.id) === r.id) || { ...r._r, campaign: r._c });
        else this.openCampaign(r._r);
      } });
    this.opened.forEach(id => this.thumbsFor(id));
    return tt.el;
  }

  /** What "Not tied to one campaign" holds, in words (audit 12-06: it could not be opened). */
  openGap(r) {
    const lines = [];
    if (okN(r.sales) || okN(r.orders)) lines.push(h('p', null, (okN(r.sales) ? money(r.sales) + ' in sales' : '') + (okN(r.sales) && okN(r.orders) ? ' and ' : '') + (okN(r.orders) ? many(Math.round(r.orders), 'order') : '') + ' that ' + this.credit + ' credits to Meta in these dates that no row above holds: mostly ads with no spend in these dates (someone clicked before the window and bought now) or ads deleted since. They count in the Meta total, so they are not left out.'));
    if (okN(r.spend)) lines.push(h('p', null, money(r.spend) + ' of spend Meta reports for the account that its ad by ad read does not hold (a late correction or a deleted ad). The Total row uses Meta’s account figure, the same as the Spend tile.'));
    sheet7({ title: 'Not tied to one campaign', body: h('div', { class: 'l7-why' }, ...lines) });
  }

  /* ---------- the cells ---------- */
  switchCell(r) {
    if (!r || r._gap || r._total) return '';
    /* an ad reads its own status (audit 12-06: none was sent, so every ad drew Off with no switch); a missing one says so */
    const a = r.level === 'ad' ? adStatusOf(r._r.status) : null;
    const s = a || switchState(r._r.status);
    const word = a ? a.word : s.on ? 'On' : 'Off';
    if (a && a.state === 'unknown') return h('span', { class: 'l7-tdot unk', title: word }, h('span', { class: 'l7-sr' }, word));
    if (!this.controls || !s.can) return h('span', { class: 'l7-tdot' + (s.on ? ' on' : ''), title: word }, h('span', { class: 'l7-sr' }, word));
    const sw = onOff({ on: s.on, name: r.name, level: r.level === 'adset' ? 'ad set' : r.level, onToggle: () => metaSwitch(this.wo, r._r) });
    if (a && (a.state === 'held' || a.state === 'review')) sw.title = word + '. Turn the ad off';
    return sw;
  }
  nameCell(r) {
    if (!r || r._gap) return h('span', { class: 'l7-wn' }, r ? r.name : '');
    if (r._total) return h('span', null, 'Total');
    if (r.level !== 'ad') {
      /* calls further down the tree: say so on the parent, so the "Has a call" count matches what a closed tree shows */
      let inside = 0; if (this.calls && !this.callsOff) { const walk = l => (l || []).forEach(x => { if (this.callOf(x)) inside++; walk(x.children); }); walk(r._r && r._r.children); }
      return inside ? [h('span', null, r.name), h('span', { class: 'm7-inside' }, h('span', { class: 'l7-ring l7-ring-s', 'aria-hidden': 'true' }), many(inside, 'call') + ' inside')] : h('span', null, r.name);
    }
    const thumb = r._r.thumb || (this.crs.get(r._r.id) || {}).thumb || null;
    /* Meta's review or issue state rides beside the name (In review, Disapproved...), so it shows even when Delivery steps out */
    const label = adStatusOf(r._r.status).label;
    return [thumb ? h('img', { class: 'l7-tthumb', src: thumb, alt: '', loading: 'lazy' }) : h('span', { class: 'l7-tthumb', 'aria-hidden': 'true' }, ic(r._r.mediaType === 'video' ? 'play' : 'image')), h('span', null, r.name),
      label ? h('span', { class: 'm7-inside m7-review' }, label) : null].filter(Boolean);
  }
  budgetCellOf(r) {
    if (!r || r._gap || r._total || r.level === 'ad') return '';
    const row = r._r, camp = r._c;
    if (r.level === 'adset' && camp && +camp.budget > 0) return h('span', { class: 'l7-wn', title: 'This ad set spends from its campaign’s budget' }, 'Set on the campaign');
    if (!(+row.budget > 0)) return r.level === 'campaign' ? h('span', { class: 'l7-wn', title: 'Each ad set has its own budget' }, 'Ad sets') : '';
    if (!this.controls || !carriesBudget(row, camp)) return money(row.budget);
    return budgetCell({ value: +row.budget, cur: this.b.currency, whole: true, name: r.name, check: amt => metaBudgetCheck(this.wo, row, amt) });
  }
  callCell(r) {
    const c = r && r._r && this.callOf(r._r);
    if (!c) return '';
    const tone = c.kind === 'scale' || c.kind === 'raise' ? 'good' : c.kind === 'cut' || c.kind === 'trim' ? 'bad' : '';
    const b = h('button', { type: 'button', class: 'l7-callp' + (tone ? ' l7-t-' + tone : ''), 'aria-label': AI_NAME + ' suggests ' + c.label + ' on ' + r.name + '. Open it' }, h('span', { class: 'l7-ring', 'aria-hidden': 'true' }), h('span', null, c.label));
    b.addEventListener('click', e => { e.stopPropagation(); this.openCall(c, r); });
    return b;
  }

  /** A call from its column: the move, why, and Yes / Not now (act.js, the same check and decision log as the calls list). */
  async openCall(c, r) {
    const act = await import('./act.js');
    const AM = await import('./act-model.js');
    const can = act.mayWrite(c) && AM.decidable(c);
    let sh = null;
    const after = res => {
      if (!res) return;
      if (res.decision === 'yes' && c.raw && (c.raw.do === 'pause' || c.raw.do === 'resume')) applyEdit(this.rows, { level: r.level, id: r.id, status: c.raw.do === 'pause' ? 'PAUSED' : 'ACTIVE' });
      if (res.decision === 'yes' && res.amount > 0) applyEdit(this.rows, { level: r.level, id: r.id, budget: res.amount });
      if (res.decision) this.calls.delete(String(c.objectId));
      this.redrawTree();
      if (sh && sh.close) sh.close();
    };
    const tone = c.kind === 'scale' || c.kind === 'raise' ? 'good' : c.kind === 'cut' || c.kind === 'trim' ? 'bad' : null;
    const body = h('div', { class: 'l7-why' },
      h('p', null, stateChip(tone, c.label)),
      c.reason ? h('p', null, c.reason) : null,
      h('p', { class: 'l7-wn' }, 'Suggested by ' + AI_NAME + ' from the ad rules for ' + this.b.name + '. Attribution: ' + this.credit + '. Against goal: ' + this.goalWords(r._r)),
      can ? h('div', { class: 'l7-sh-acts' }, btn('Yes, do it', { kind: 'yes', onClick: () => act.sayYes(c, after) }), btn('Not now', { onClick: () => act.sayNo(c, after) }))
        : h('p', { class: 'l7-wn' }, 'Only the team can act on a call.'));
    sh = sheet7({ title: c.objectName || r.name, body, expand: true });
  }

  /** After a write or its undo: the new value on the rows, the tree redrawn with the same rows open. */
  moved(e) {
    if (!e) return;
    applyEdit(this.rows, e);
    this.redrawTree();
  }

  /** The ads' pictures for an open ad set fill in behind the paint (the creative read answers 10 new covers a call). */
  thumbsFor(id) {
    if (isSample()) return;
    const s = this.sets.find(x => String(x.id) === String(id));
    if (!s || (this.asked && this.asked.has(id))) return;
    const ids = s.ads.slice(0, 20).map(a => a.id).filter(x => !(this.crs.get(x) || {}).thumb);
    if (!ids.length) return;
    (this.asked = this.asked || new Set()).add(id);
    adCreatives(ids, { fill: true }).then(m => { let got = 0; m.forEach((v, k) => { if (v && v.thumb) { this.crs.set(k, v); got++; } }); if (got && this.el.isConnected) this.redrawTree(false, true); }).catch(() => {});
  }

  findSet(adId) { for (const s of this.sets) if ((s.children || []).some(a => String(a.id) === String(adId))) return s; return null; }

  /* ---------- 3. paired cards ---------- */
  /** The chart's rows from a read d ({ spend, sales, paid?, tree? }), bucketed by grain (null = by the length). A longer
      over time read has no campaign tree, so ROAS there is sales over all spend, and left out when lead ads spent. */
  days(d = this.d, pick = null) {
    const { spend, sales, paid, tree } = d;
    const tPaid = (paid && paid.series) || [];
    const leadSpend = !!(spend.breakdown && spend.breakdown.rows.some(r => r.id === 'lead_ads' && r.value > 0));
    const days = chartDays({ spend: spend.series || [], sales: sales.series || [], salesSpend: tree ? salesSpendDays(tPaid, tree.campaigns || []) : null, leadSpend });
    const n = days.length, grain = pick || bucketFor(n);
    if (grain === 'day') return { grain, leadSpend, rows: days.map(x => ({ from: x.date, to: x.date, spend: x.spend, base: x.salesSpend, sales: x.sales })) };
    const B = k => bucketSeries(days.map(x => ({ date: x.date, value: x[k] })), grain);
    const sp = B('spend'), sa = B('sales'), ba = B('salesSpend');
    return { grain, leadSpend, rows: sp.map((p, i) => ({ from: p.from, to: p.to, spend: p.value, base: ba[i] ? ba[i].value : null, sales: sa[i] ? sa[i].value : null })) };
  }

  /** The over time read for a longer span: Meta spend and credited sales only (no compare, no tree). Kept per span. */
  trendRead(span) {
    const key = span.from + '/' + span.to;
    this.trendReads = this.trendReads || new Map();
    if (!this.trendReads.has(key)) {
      const w = windowFor(this.b, { preset: 'custom', from: span.from, to: span.to });
      const opts = { compare: 'none', model: this.d.model };
      const p = Promise.all([platformSpend(this.b, 'meta', w, opts), creditedSales(this.b, 'meta', w, opts)]).then(([spend, sales]) => {
        if (spend.state === 'error') throw new Error(spend.stateNote || 'Meta spend did not load.');
        if (sales.state === 'error') throw new Error((sales.stateNote || 'Meta sales credit did not load') + ' for this window. Try a shorter one.');
        return { spend, sales, w };
      });
      p.catch(() => this.trendReads.delete(key));
      this.trendReads.set(key, p);
    }
    return this.trendReads.get(key);
  }

  chartCard() {
    const w = this.win;
    const word = g => (g === 'day' ? 'day' : g === 'week' ? 'week' : 'month');
    let tc = trendChoice();
    const first = trendWindow(w, tc);
    const el = card({ title: 'Spend and sales by ' + word(first ? first.grain : 'day'), win: first && !first.matched ? first.label : winText(w), cls: 'l7-spsl',
      sub: 'What Meta spent against the sales it was credited with. The chart can reach further back than the dates at the top.',
      how: { text: 'Spend is Meta’s own. Sales are ' + this.credit + ' for Meta ads, on the day of the order. Pick Last 90 days or Last 12 months above the chart to see further back; the dates at the top stay as they are.',
        limits: ['Sales credit for the last day or two can still grow as late orders are matched to clicks.', 'On a longer window ROAS is sales over all Meta spend, and is left out when lead ads spent.', 'A week or month cut by the start of the window reads low.'] } });
    const out = h('div');
    el.append(h('div', { class: 'l7-twrap' }, trendControl({ value: tc, onChange: v => { tc = setTrend(v); paint(); } }), out));
    let ticket = 0;
    const draw = (d, span, longer) => {
      const { grain, rows, leadSpend } = this.days(d, span ? span.grain : null);
      const h2 = el.querySelector('h2'); if (h2) h2.textContent = 'Spend and sales by ' + word(grain);
      const pill = el.querySelector('.l7-win'); if (pill) pill.textContent = longer ? span.label : winText(w);
      if (rows.length < 2) return out.replaceChildren(h('p', { class: 'l7-note' }, longer ? 'Meta had no spend or sales in ' + span.label + '.' : w.partial ? 'Today so far. The day by day line needs two days or more.' : 'One day: pick a longer range for the day by day line.'));
      const { spend, sales } = d, ro = longer ? null : this.d.ro;
      const salesOk = sales.state !== 'error' && okN(sales.value);
      const labels = rows.map(r => (grain === 'day' ? md(r.from) : grain === 'week' ? 'Week of ' + md(r.from) : MON[+r.from.slice(5, 7) - 1] + ' ' + r.from.slice(0, 4)));
      const chart = channelLines({ label: 'Meta spend and credited sales by ' + word(grain), labels, fmt: money, axis: short, height: 290,
        series: [{ label: 'Sales (' + this.credit + ')', color: 'var(--ember)', values: rows.map(r => r.sales) }, { label: 'Spend (Meta)', color: 'var(--ink-2)', values: rows.map(r => r.spend) }] });
      const spendTotal = okN(spend.value) ? +spend.value : rows.reduce((a, r) => a + (+r.spend || 0), 0);
      const roTotal = longer ? (leadSpend || !salesOk ? null : div(+sales.value, spendTotal)) : salesOk && okN(ro && ro.value) ? +ro.value : null;
      out.replaceChildren(withTable(chart, {
        cols: [{ key: 'd', label: grain === 'day' ? 'Day' : grain === 'week' ? 'Week' : 'Month', keep: true, sort: false }, { key: 'spend', label: 'Spend', num: true, keep: true, fmt: money }, { key: 'sales', label: 'Sales', num: true, keep: true, fmt: money }, { key: 'roas', label: leadSpend ? 'ROAS, sales campaigns' : 'ROAS', num: true, fmt: ratio }],
        rows: rows.map((r, i) => ({ d: labels[i], spend: r.spend, sales: r.sales, roas: div(r.sales, r.base) })),
        total: { d: 'Total', spend: spendTotal, sales: salesOk ? +sales.value : null, roas: roTotal },
      }, { label: 'Show spend and sales as' }));
      /* the Chart / Table switch sits in the card's head, so the chart starts right under the title */
      const sw = out.querySelector('.l7-view-sw'), head = el.querySelector('.l7-card-h');
      el.querySelectorAll('.l7-card-h > .l7-view-sw').forEach(x => x !== sw && x.remove());
      if (sw && head) head.insertBefore(sw, head.querySelector('.l7-win'));
    };
    const paint = () => {
      const my = ++ticket;
      el.querySelectorAll('.l7-card-h > .l7-view-sw').forEach(x => x.remove());
      const span = trendWindow(w, tc);
      if (!span || span.matched) return draw(this.d, span, false);
      out.replaceChildren(h('p', { class: 'l7-note', 'aria-live': 'polite' }, 'Reading Meta spend and sales for ' + span.label + '.'), skeleton7('line'));
      this.trendRead(span).then(d => { if (my === ticket && el.isConnected !== false) draw(d, span, true); },
        e => { if (my === ticket) out.replaceChildren(stateBox({ kind: 'error', title: 'The longer window did not load', text: (e && e.message) || 'Try again in a moment.', action: 'Try again', onAction: paint })); });
    };
    paint();
    return el;
  }

  /* ---------- the sheets: an ad, an ad set, a campaign (kit sheet7, ad set first) ---------- */
  sec(title, sub, ...kids) { return h('section', { class: 'l7-shs' }, h('h3', null, title, sub ? h('small', null, sub) : null), ...kids); }

  /** Spend and sales by day for one ad or a set of ads (their top 25 by spend), chart or table. */
  daysSec(ids, { lead = false, part = null } = {}) {
    const body = h('div', null, skeleton7('line'));
    const sec = this.sec(lead ? 'Spend by day' : 'Spend and sales by day', winText(this.rowsWin), body);
    if (!ids.length) { body.replaceChildren(h('p', { class: 'l7-wn' }, 'No ads spent in ' + winText(this.rowsWin) + '.')); return sec; }
    adDaysAll(this.b, ids.join(','), (modelOf(this.d.model) || {}).send || 'lastPlatformClick').then(r => {
      const w = this.rowsWin;
      const days = r && r.state === 'ok' ? r.days.filter(d => d.date >= w.from && d.date <= w.to) : null;
      if (!days) return body.replaceChildren(stateBox({ kind: 'error', title: 'The days did not load', text: (r && r.stateNote) || 'Meta or ' + this.credit + ' did not answer.' }));
      if (!days.length) return body.replaceChildren(h('p', { class: 'l7-wn' }, 'No days with spend in ' + winText(w) + '.'));
      const labels = days.map(d => md(d.date));
      const series = [{ label: 'Spend (Meta)', color: 'var(--meta)', values: days.map(d => d.spend) }];
      if (!lead) series.unshift({ label: 'Sales (' + this.credit + ')', color: 'var(--ember)', values: days.map(d => d.revenue) });
      const sum = k => days.reduce((a, d) => a + (+d[k] || 0), 0);
      const chart = days.length > 1 ? channelLines({ label: 'Spend and sales by day', labels, fmt: money, axis: short, height: 180, series }) : h('p', { class: 'l7-wn' }, 'One day: ' + money(days[0].spend) + ' spent' + (lead ? '.' : ', ' + money(days[0].revenue) + ' in sales.'));
      body.replaceChildren(withTable(chart, {
        cols: [{ key: 'd', label: 'Day', keep: true, sort: false }, { key: 'spend', label: 'Spend', num: true, keep: true, fmt: money }].concat(lead ? [] : [{ key: 'sales', label: 'Sales', num: true, keep: true, fmt: money }, { key: 'orders', label: 'Orders', num: true, fmt: count }]),
        rows: days.slice().reverse().map(d => ({ d: md(d.date) + (d.pending ? ', sales not synced yet' : ''), spend: d.spend, sales: d.revenue, orders: d.purchases })),
        total: { d: 'Total', spend: sum('spend'), sales: sum('revenue'), orders: sum('purchases') },
      }, { label: 'Show the days as' }), ...(part ? [h('p', { class: 'l7-wn' }, part)] : []));
    }, e => body.replaceChildren(stateBox({ kind: 'error', title: 'The days did not load', text: String((e && e.message) || e) })));
    return sec;
  }

  /** The suggestion for one object (when the brand shows suggestions), else where it stands against goal. */
  callSec(level, id, fallback) {
    const body = h('div', null, h('p', { class: 'l7-wn' }, fallback));
    /* Data only (audit 12-06): no "Suggestion" block at all; the section reads "Against goal" until a call exists */
    const sec = this.sec('Against goal', null, body);
    callFor(this.b, level, id).then(c => {
      if (!c) return;
      const head = sec.querySelector('h3');
      if (head) head.replaceChildren('Suggestion', h('small', null, AI_NAME));
      // The call's own facts are left out: they come from the rule run, not this window, so they can disagree with the numbers above.
      body.replaceChildren(...[h('p', null, stateChip(c.kind === 'scale' || c.kind === 'raise' ? 'good' : c.kind === 'cut' || c.kind === 'trim' ? 'bad' : null, c.label)),
        c.reason ? h('p', null, c.reason) : null,
        h('p', { class: 'l7-wn' }, 'Against goal: ' + fallback)].filter(Boolean));
    }).catch(() => {});
    return sec;
  }

  goalWords(r) {
    const st = setState(r, this);
    const g = okN(this.goal) ? this.gw + ': ROAS ' + ratio(this.goal) + (okN(this.goalCost) ? ', CPA ' + cents(this.goalCost) : '') : okN(this.goalCost) ? this.gw + ': CPA ' + cents(this.goalCost) : 'No goal set for ' + this.b.name;
    return st.text + '. ' + g + '.';
  }

  numbers(r, { extra = [], early = false } = {}) {
    /* an ad under the wait (adEarly) is never toned against the goal here either: plain number, "Too early" beside it */
    const judge = (text, v, goal, low) => (early ? h('span', { class: 'm7-early' }, h('span', null, text), h('small', null, 'Too early')) : goalCell(text, toneOf(v, goal, low), low));
    return statGrid([
      { label: 'Spend', value: money(r.spend), src: 'meta' },
      { label: 'Sales', value: r.lead ? 'Lead ads' : money(r.revenue), src: this.res },
      r.lead ? { label: 'Leads', value: count(r.leads), src: 'meta' } : { label: 'ROAS', value: judge(ratio(r.roasShown ?? r.roas), r.roasShown ?? r.roas, this.goal, false), src: this.res },
      r.lead ? { label: 'Cost per lead', value: cents(r.cpl), src: 'meta' } : { label: 'CPA', value: judge(cents(r.cpaShown ?? r.cpa), r.cpaShown ?? r.cpa, this.goalCost, true), src: this.res },
      { label: 'Orders', value: count(r.purchases), src: this.res, sub: okN(r.platformPurchases) ? 'Meta claims ' + count(r.platformPurchases) : null },
      ...extra]);
  }

  openAd(a, s = this.findSet(a.id), fromSet = false) {
    const ad = (s && (s.children || []).find(x => x.id === a.id)) || a;
    const cr = this.crs.get(ad.id) || {};
    const thumb = ad.thumb || cr.thumb || null;
    const fmt = ad.mediaType === 'video' ? 'Video' : ad.mediaType === 'carousel' ? 'Carousel' : 'Static';
    const del = adStatusOf(ad.status).label || deliveryOf(ad.status);
    const link = ad.landingUrl || (ad.creative && ad.creative.link) || null;
    const days = okN(ad.age) ? Math.round(ad.age) : null;
    const top = h('div', { class: 'l7-sh-top' },
      h('span', { class: 'l7-ad-pic' }, thumb ? h('img', { src: thumb, alt: 'The ad ' + (ad.name || '') }) : h('span', { class: 'l7-ad-none' }, ic(ad.mediaType === 'video' ? 'play' : 'image'), h('span', { class: 'l7-ad-none-n' }, fmt), h('small', null, 'Picture loads from Meta'))),
      h('div', { class: 'l7-shs', style: 'margin:0' },
        h('div', { class: 'l7-sh-tags' }, del ? stateChip(null, del) : null, stateChip(null, fmt), days != null ? stateChip(null, days + (days === 1 ? ' day live' : ' days live')) : null),
        s ? h('p', { class: 'l7-wn' }, 'In ' + s.name + (s.campaign ? ', ' + s.campaign.name : '')) : null,
        link ? h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, link.replace(/^https?:\/\//, '').replace(/\/$/, '')) : null));
    const nums = this.sec('Numbers', winText(this.rowsWin) + ', sales by ' + this.credit, this.numbers(ad, { early: this.early(ad), extra: [
      { label: 'CTR (link)', value: pct(ad.ctr), src: 'meta' }, { label: 'CPM', value: cents(ad.cpm), src: 'meta' },
      { label: 'Frequency', value: okN(ad.frequency) ? (+ad.frequency).toFixed(2) : 'No data', src: 'meta' }] }));
    const sib = s ? (s.children || []).filter(x => okN(x.spend) && +x.spend > 0).sort((x, y) => (+y.spend || 0) - (+x.spend || 0)) : [];
    const setSec = s ? this.sec('Its ad set', 'Meta runs the set as one funnel: read it first', adSetRow({
      set: { name: s.name, state: setState(s, this), stats: [{ label: 'Spend', value: money(s.spend), src: 'meta' }, { label: 'ROAS', value: goalCell(ratio(s.roasShown), toneOf(s.roasShown, this.goal, false), false) }],
        note: okN(ad.share) ? 'This ad took ' + Math.round(ad.share * 100) + '% of the set’s spend' + (ad.share >= 0.6 && sib.length > 1 ? ': it’s the set’s anchor. Replace it, don’t turn it off.' : '.') : null, onClick: () => this.openSet(s) },
      ads: sib.slice(0, 6).map(x => ({ name: x.name, thumb: x.thumb || (this.crs.get(x.id) || {}).thumb || null, video: x.mediaType === 'video', share: x.share, tag: x.id === ad.id ? 'This ad' : null,
        stats: [{ label: 'Spend', value: money(x.spend) }, { label: 'ROAS', value: goalCell(ratio(x.roasShown), toneOf(x.roasShown, this.goal, false), false) }], onClick: x.id === ad.id ? null : () => this.openAd(x, s, fromSet) })) })) : null;
    const steps = [['Impressions', ad.impressions], ['Link clicks', ad.clicks], ['Adds to cart', ad.atc], ['Checkouts', ad.checkouts], ['Orders', ad.purchases]].filter(x => okN(x[1]));
    const fun = steps.length >= 3 && +steps[0][1] > 0 ? this.sec('Funnel', 'Meta delivery, ' + this.credit + ' orders', funnel({ steps: steps.map(([label, value]) => ({ label, value: +value })), fmt: count, dropFrom: Math.max(1, steps.findIndex(x => x[0] === 'Link clicks') + 1) })) : null;
    const foot = h('div', { class: 'l7-sh-foot' }, this.controls ? btn('Turn on or off, or change its budget', { kind: 'yes', icon: 'edit', onClick: () => openEdit({ ...this.wo.editOpts, row: this.rowById(ad.id, 'ad') || ad, start: 'status' }) }) : null,
      btn('Placements, retention and orders', { onClick: () => openAdPanel({ ad, adset: s, campaign: s && s.campaign, siblings: s ? s.children : [], goal: this.goal, goalCost: this.goalCost, brand: this.b, win: this.rowsWin, model: this.d.model, onOpen: r => this.openAd(r) }) }));
    const back = fromSet && s ? h('button', { type: 'button', class: 'l7-sh-back', onclick: () => this.openSet(s) }, ic('chevron-left'), 'Back to ' + s.name) : null;
    sheet7({ title: ad.name || 'Ad', wide: true, expand: true, body: h('div', null, back, top, nums, setSec, this.callSec('ad', ad.id, this.goalWords(ad)), this.daysSec([String(ad.id)], { lead: !!ad.lead }), fun, foot) });
  }

  /** An ad set or a campaign: its numbers, the call, its days, and what is inside it (ads by share of spend). */
  openRow(r) {
    const isSet = r.level === 'adset';
    const kids = (r.children || []).filter(x => okN(x.spend) && +x.spend > 0).sort((x, y) => (+y.spend || 0) - (+x.spend || 0));
    const all = isSet ? (r.children || []) : (r.children || []).flatMap(x => x.children || []);
    const top = all.filter(x => okN(x.spend)).sort((x, y) => (+y.spend || 0) - (+x.spend || 0));
    const ids = top.slice(0, 25).map(x => String(x.id));
    const tot = top.reduce((a, x) => a + (+x.spend || 0), 0), got = top.slice(0, 25).reduce((a, x) => a + (+x.spend || 0), 0);
    const part = top.length > 25 && tot > 0 ? 'Its top 25 of ' + top.length + ' ads by spend, ' + Math.round((got / tot) * 100) + '% of its spend.' : null;
    const active = isSet ? (r.children || []).filter(a => LIVE.has(deliveryOf(a.status))).length : null;
    const head = h('div', { class: 'l7-sh-tags', style: 'margin-top:8px' }, stateChip(setState(r, this).tone, setState(r, this).text), deliveryOf(r.status) ? stateChip(null, deliveryOf(r.status)) : null,
      isSet && r.campaign ? h('span', { class: 'l7-wn' }, 'In ' + r.campaign.name) : null);
    const nums = this.sec('Numbers', winText(this.rowsWin) + ', sales by ' + this.credit, this.numbers(r, { extra: [
      +r.budget > 0 ? { label: 'Daily budget', value: money(r.budget), src: 'meta' } : { label: 'Budget set by', value: isSet ? 'Its campaign' : 'Its ad sets', src: 'meta', sub: isSet ? 'Campaign budget (CBO)' : 'Each ad set has its own' },
      isSet ? { label: 'Active ads', value: active + ' of ' + CAP, src: 'meta', sub: active >= CAP - 5 ? 'Near Meta’s limit' : null } : { label: 'Ad sets', value: count((r.children || []).length) }] }));
    const cols = [{ key: 'name', label: isSet ? 'Ad' : 'Ad set', keep: true }, { key: 'share', label: 'Share of spend', num: true, keep: true, fmt: v => (okN(v) ? Math.round(v * 100) + '%' : 'No data') },
      { key: 'spend', label: 'Spend', num: true, fmt: money }, { key: 'roas', label: 'ROAS vs goal', num: true, keep: true, fmt: (v, row) => (row.lead ? 'Lead ads' : goalCell(ratio(v), toneOf(v, this.goal, false), false)) }, { key: 'cpa', label: 'CPA vs goal', num: true, fmt: (v, row) => (row.lead ? 'Lead ads' : goalCell(cents(v), toneOf(v, this.goalCost, true), true)) }];
    const rows = kids.map(x => ({ id: x.id, name: x.name || (isSet ? 'Ad' : 'Ad set'), share: div(x.spend, r.spend), spend: num(x.spend), roas: num(x.roasShown ?? x.roas), cpa: num(x.cpaShown ?? x.cpa), lead: !!x.lead, _r: x }));
    const inside = !rows.length ? null : isSet ? this.sec('Its ads', 'Biggest share of spend first. Meta runs the set as one funnel', adSetRow({
      set: { name: r.name, state: setState(r, this), stats: [{ label: 'Spend', value: money(r.spend), src: 'meta' }, { label: 'ROAS', value: r.lead ? 'Not judged' : goalCell(ratio(r.roasShown ?? r.roas), toneOf(r.roasShown ?? r.roas, this.goal, false), false) }],
        note: active != null ? active + ' of Meta’s ' + CAP + ' active ad slots in use.' : null },
      ads: kids.slice(0, 8).map(a => ({ id: a.id, name: a.name, thumb: a.thumb || (this.crs.get(a.id) || {}).thumb || null, video: a.mediaType === 'video', share: div(a.spend, r.spend),
        tag: div(a.spend, r.spend) >= 0.6 && kids.length > 1 ? 'Anchor' : null,
        stats: [{ label: 'Spend', value: money(a.spend) }, { label: 'ROAS', value: r.lead ? 'Lead' : goalCell(ratio(a.roasShown), toneOf(a.roasShown, this.goal, false), false) }],
        call: this.callOf(a) ? AI_NAME + ': ' + this.callOf(a).label : null, onClick: () => this.openAd(a, r, true) })),
      more: kids.length > 8 ? { text: 'and ' + (kids.length - 8) + ' more ads in the tree', onClick: () => sheet7.close && sheet7.close() } : null }))
      : this.sec('Its ad sets', 'Biggest share of spend first', table7({ density: 'compact', cols, rows, onRow: row => this.openRow({ ...row._r, campaign: r }) }));
    sheet7({ title: r.name || (isSet ? 'Ad set' : 'Campaign'), wide: true, expand: true, body: h('div', null, head, nums, this.callSec(isSet ? 'adset' : 'campaign', r.id, this.goalWords(r)), inside, this.daysSec(ids, { lead: !!r.lead, part }),
      this.controls ? h('div', { class: 'l7-sh-foot' }, btn(carriesBudget(r, isSet ? r.campaign : null) ? 'Change its budget, or turn it on or off' : 'Turn it on or off', { kind: 'yes', icon: 'edit', onClick: () => openEdit({ ...this.wo.editOpts, row: this.rowById(r.id, r.level) || r, start: carriesBudget(r, isSet ? r.campaign : null) ? 'budget' : 'status' }) })) : null) });
  }
  openSet(s) { this.openRow({ ...s, level: 'adset' }); }
  openCampaign(c) { this.openRow({ ...c, level: 'campaign' }); }

  rowById(id, level) { let hit = null; const walk = l => (l || []).forEach(x => { if (!hit && String(x.id) === String(id) && x.level === level) hit = x; walk(x.children); }); walk(this.rows); return hit; }

  /* ACCOUNT CHANGES AS AN OVERVIEW (Morning report fixes, 2026-12-09): the window in a few lines (budget raises and cuts
     with the net a day and the biggest by name, what was turned on and off, new ads and copy edits, Meta spend against
     the day or period before), noise counted out (changes-sum.js). The rows are one tap away ("Show the list"), and
     every change is in the Change Log ("See all N changes"). */
  changesCard() {
    const d = this.d;
    const rows = d.ch && d.ch.rows ? foldSame(foldChanges(d.ch.rows.filter(r => !/google|klaviyo|shopify|tiktok/i.test((r.category || '') + ' ' + (r.objectType || '')))).rows) : null;
    const team = rows ? rows.filter(r => !/^meta$|facebook/i.test(r.actor || '')) : [];
    const o = changeOverview(team);
    const el = card({ title: 'Account changes', win: winText(this.win), answer: rows == null ? 'The change log did not load.' : o.total ? o.total + (o.total === 1 ? ' change' : ' changes') + ' by the team or ' + AI_NAME + (o.noise ? ', not counting ' + o.noise + ' routine ' + (o.noise === 1 ? 'line' : 'lines') : '') + '.' : 'No team changes in this window.', cls: 'l7-chg' });
    const lines = rows == null ? [] : overviewLines(o, money);
    const spendLine = h('div', { class: 'l7-chg-o', hidden: true }, h('span', { class: 'l7-wn' }, 'Meta spend'), h('b', null, ''));
    if (lines.length || rows != null) el.append(h('div', { class: 'l7-chg-ov' }, lines.map(x => h('div', { class: 'l7-chg-o' }, h('span', { class: 'l7-wn' }, x.label), h('b', null, x.text))), spendLine));
    this.spendVsBefore().then(t => { if (t) { spendLine.lastChild.textContent = t; spendLine.hidden = false; } }).catch(() => {});
    if (team.length) {
      /* an ad's change carries the ad itself (DESIGN 7: show the creative wherever an ad is named) */
      const art = r => { const t = r.objectType === 'ad' ? (this.crs.get(r.objectId) || {}).thumb : null; return t ? h('img', { class: 'l7-chg-t', src: t, alt: '', loading: 'lazy' }) : null; };
      const list = h('ol', { class: 'l7-chg-l', hidden: true }, team.slice(0, 12).map(r => h('li', { class: art(r) ? 'has-t' : null }, art(r),
        h('time', { datetime: r.at, title: r.at ? new Date(r.at).toLocaleString('en-US') : '' }, relTime(r.at)),
        h('span', { class: 'l7-chg-w' }, h('b', null, plainChange(r.summary || r.objectName || 'Change')), h('span', { class: 'l7-wn' }, (r.actor || 'Team') + (r.clientWhy || r.reason ? ' · ' + (r.clientWhy || r.reason) : ''))))));
      const tog = h('button', { type: 'button', class: 'l7-chg-tog', 'aria-expanded': 'false' }, 'Show the list');
      tog.addEventListener('click', () => {
        const open = list.hidden;
        list.hidden = !open; tog.setAttribute('aria-expanded', String(open)); tog.textContent = open ? 'Hide the list' : 'Show the list';
        /* thumbnails only once the list is open */
        const adIds = open ? team.slice(0, 12).filter(r => r.objectType === 'ad' && r.objectId && !(this.crs.get(r.objectId) || {}).thumb).map(r => r.objectId) : [];
        if (adIds.length && !this._chgThumbs) { this._chgThumbs = true; adCreatives(adIds, { fill: true }).then(m => { m.forEach((v, k) => { if (v && v.thumb) this.crs.set(k, v); }); list.querySelectorAll('li').forEach((li, i) => { const r = team[i], a = r && art(r); if (a && !li.querySelector('img')) { li.classList.add('has-t'); li.prepend(a); } }); }).catch(() => {}); }
      });
      const slug = this.b && this.b.slug;
      el.append(h('div', { class: 'l7-chg-foot' }, tog, slug ? h('a', { class: 'l7-chg-all', href: '#/brand/' + encodeURIComponent(slug) + '/changes/index' }, 'See all ' + rows.length + ' ' + (rows.length === 1 ? 'change' : 'changes')) : null), list);
    }
    return el;
  }
  /* Meta spend in this window against the window before it ("$1,745, up 12% on the day before"), or null. */
  async spendVsBefore() {
    const w = this.win;
    if (!w || !this.b) return null;
    const s = await platformSpend(this.b, 'meta', w, { compare: 'previous' });
    const now = s && okN(s.value) ? +s.value : null, then = s && s.compare && okN(s.compare.value) ? +s.compare.value : null;
    if (now == null) return null;
    const before = w.days === 1 ? 'the day before' : 'the ' + w.days + ' days before';
    if (then == null || then <= 0) return money(now) + '.';
    const p = Math.round(((now - then) / then) * 100);
    return money(now) + ', ' + (p === 0 ? 'the same as ' + before : (p > 0 ? 'up ' : 'down ') + Math.abs(p) + '% on ' + before) + ' (' + money(then) + ').';
  }
}
