/* Ads > Meta on the v7 design system (profit/DESIGN.md, locked 2026-12-05), behind the look switch (look.js isV7,
   ?v7=1). The old look never loads this file: meta.js asks isV7() first. Same reads as the old page (meta-view.js
   loadMeta), so both looks print the same numbers.
   Top to bottom:
     1. The glow hero: Meta spend against the sales Triple Whale credits (the picked model, last click by default),
        by day (week past 60 days), Chart / Table; the glass holds ROAS or CPA against the goal; one tile row inside
        the hero (sales, orders, CPM, CTR). The AI card beside it: today's Meta calls with Yes / Not now / Why
        (pages/ads/act.js, the same Meta check and decision log as everywhere).
     2. Ad sets and their ads: every ad set as a scorecard with its ads as thumbnail cards beside it (the ad set first
        rule: an ad is never read without its set), each ad's share of the set's spend, the call on it, active ads
        against Meta's 50 per set, and Meta's own order count against Triple Whale's.
     3. Campaigns, ad sets and ads: one sortable table, a totals row, stacked rows on a phone.
     4. Paired: does Meta's count match Triple Whale (by campaign), and what changed on the account.
   Attribution: every sales, ROAS, CPA and order figure is the picked model (Triple Whale unless the brand has none);
   spend and delivery are Meta's own. Writes only from the AI card. */

import { h, ic } from '../../kit/v7-dom.js';
import { AI_NAME } from '../../config.js';
import { numText } from '../../kit/number.js';
import { modelLabel, modelOf, pixelModel } from '../../sources.js';
import { foldChanges, foldSame } from '../../metrics.js';
import { callsFor } from '../../calls.js';
import { isSample } from '../../data.js';
import { fig, card, tile, stateChip, btn, heroPanel, glass, aiCard, menu, sheet7, seg, table7, withTable, channelLines, adSetRow, stateBox, relTime, rise, metricPop, byState, statGrid, funnel, skeleton7 } from '../../kit/v7.js';
import { bucketFor, bucketSeries } from '../home/v7.js';
import { deliveryOf, derive, withShares, chartDays, salesSpendDays } from './model.js';
import { openAdPanel } from './detail.js';
import { adCreatives, adDaysAll } from './reads.js';
import { callFor } from '../../calls.js';

/* ---------- formats (the one number rule: $1,000 and up without cents, ratios 2 decimals) ---------- */
const okN = v => v != null && v !== '' && isFinite(+v);
const money = v => (!okN(v) ? 'No data' : numText(+v, 'money').replace(/\.00$/, ''));
const cents = v => (!okN(v) ? 'No data' : numText(+v, 'money_precise'));
const ratio = v => (!okN(v) ? 'No data' : numText(+v, 'ratio'));
const count = v => (!okN(v) ? 'No data' : Math.round(+v).toLocaleString('en-US'));
const pct = v => (!okN(v) ? 'No data' : (+v * 100).toFixed(+v < 0.1 ? 2 : 1) + '%');
const short = v => (v >= 1e6 ? '$' + (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : '$' + Math.round(v));
const num = v => (okN(v) ? +v : null);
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
  const turn = /^Turn (off|on) /i.test(x);
  x = x.replace(/:\s*(ACTIVE|PAUSED) to (ACTIVE|PAUSED)\s*$/i, (m, a, b) => (turn ? '' : ', turned ' + (b.toUpperCase() === 'PAUSED' ? 'off' : 'on')))
    .replace(/^Turn (off|on) /i, (m, w) => 'Turned ' + w.toLowerCase() + ' ')
    .replace(/^Undone:\s*([^:]+):\s*/i, (m, what) => 'Undid the ' + what.trim().toLowerCase() + ' change on ');
  return x;
}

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
  const brand = ctx.brand, win = ctx.win;
  if (d.notConnected) {
    const c = card({ title: 'Meta is not connected for ' + brand.name });
    c.append(stateBox({ kind: 'noaccess', title: 'Meta is not connected', text: 'Connect the ad account in Settings to see spend, sales, ROAS and every ad here.' }));
    el.append(h('div', { class: 'l7 l7-meta' }, c));
    return;
  }
  new Meta7(el, ctx, d).draw();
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
    this.sort = 'spend';
    this.showAll = false;
    this.level = 'campaign';
  }

  head() {
    const { spend, sales, tree } = this.d;
    const rs = tree.resultsSource || sales.source || { id: 'triple_whale', name: 'Triple Whale' };
    this.ctx.setHead({ title: 'Ads', asOf: tree.asOf || spend.asOf,
      sources: [{ id: 'meta', name: 'Meta', asOf: spend.asOf ? Date.parse(spend.asOf) : null, state: spend.state }, { id: rs.id, name: rs.name + ' (results)', asOf: sales.asOf ? Date.parse(sales.asOf) : null, state: sales.state }] });
  }

  draw() {
    this.head();
    const root = h('div', { class: 'l7 l7-meta' });
    root.append(h('div', { class: 'l7-top' }, rise(this.hero(), 0), rise(this.ai(), 1)));
    const rows = h('div', { class: 'l7-rows' });
    rows.append(this.setsCard(), this.tableCard(), h('div', { class: 'l7-pair' }, this.matchCard(), this.changesCard()));
    root.append(rows);
    this.el.replaceChildren(root);
    this.fillThumbs();
  }

  /* ---------- 1. the hero ---------- */
  days() {
    const { spend, sales, paid, tree } = this.d;
    const tPaid = (paid && paid.series) || [];
    const leadSpend = !!(spend.breakdown && spend.breakdown.rows.some(r => r.id === 'lead_ads' && r.value > 0));
    const days = chartDays({ spend: spend.series || [], sales: sales.series || [], salesSpend: salesSpendDays(tPaid, tree.campaigns || []), leadSpend });
    const n = days.length, grain = bucketFor(n);
    /* ROAS per row is sales over SALES campaign spend (lead campaigns sell nothing), the same rule as the hero's ROAS */
    if (grain === 'day') return { grain, leadSpend, rows: days.map(x => ({ from: x.date, to: x.date, spend: x.spend, base: x.salesSpend, sales: x.sales })) };
    const B = k => bucketSeries(days.map(x => ({ date: x.date, value: x[k] })), grain);
    const sp = B('spend'), sa = B('sales'), ba = B('salesSpend');
    return { grain, leadSpend, rows: sp.map((p, i) => ({ from: p.from, to: p.to, spend: p.value, base: ba[i] ? ba[i].value : null, sales: sa[i] ? sa[i].value : null })) };
  }

  hero() {
    const { spend, sales, ro, tree } = this.d, w = this.win;
    const t = tree.total || {};
    const cmp = spend.compare && okN(spend.compare.deltaPct) ? spend.compare : null;
    const cmpWord = this.ctx.compare === 'year' ? 'vs last year' : this.ctx.compare === 'week' ? 'vs a week back' : 'vs the period before';
    const head = h('div', { class: 'l7-card-h' }, h('h2', null, 'Meta spend against the sales it brought'), h('span', { class: 'l7-win' }, winText(w)));
    const big = h('div', { class: 'l7-hero-n' },
      h('div', { class: 'l7-hn-w' }, h('span', { class: 'l7-hn-l' }, 'Spent on Meta'), fig(spend.value, money, { cls: 'l7-hn' })),
      cmp ? stateChip(null, (cmp.deltaPct >= 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(cmp.deltaPct * 100)) + '% ' + cmpWord) : null);
    const salesOk = sales.state !== 'error' && okN(sales.value);
    const ans = h('p', { class: 'l7-hero-ans' }, salesOk
      ? [h('b', null, money(sales.value)), ' in sales credited to Meta by ' + this.credit + (okN(ro.value) ? ', a ' + ratio(ro.value) + ' ROAS' : '') + '.']
      : 'Sales from ' + this.credit + ' did not load. Spend is Meta’s own.');
    const line = h('div', { class: 'l7-hero-line' });
    const { grain, rows, leadSpend } = this.days();
    if (rows.length > 1) {
      const labels = rows.map(r => (grain === 'day' ? md(r.from) : 'Week of ' + md(r.from)));
      const chart = channelLines({ label: 'Meta spend and credited sales by ' + grain, labels, fmt: money, axis: short, height: 220,
        series: [{ label: 'Sales (' + this.credit + ')', color: 'var(--ember)', values: rows.map(r => r.sales) }, { label: 'Spend (Meta)', color: 'var(--meta)', values: rows.map(r => r.spend) }] });
      line.append(withTable(chart, {
        cols: [{ key: 'd', label: grain === 'day' ? 'Day' : 'Week', keep: true, sort: false }, { key: 'spend', label: 'Spend', num: true, keep: true, fmt: money }, { key: 'sales', label: 'Sales', num: true, keep: true, fmt: money }, { key: 'roas', label: leadSpend ? 'ROAS, sales campaigns' : 'ROAS', num: true, fmt: ratio }],
        rows: rows.map((r, i) => ({ d: labels[i], spend: r.spend, sales: r.sales, roas: div(r.sales, r.base) })),
        /* the total is the hero's own numbers, so the two views never disagree */
        total: { d: 'Total', spend: okN(spend.value) ? +spend.value : rows.reduce((a, r) => a + (+r.spend || 0), 0), sales: salesOk ? +sales.value : null, roas: salesOk && okN(ro.value) ? +ro.value : null },
      }, { label: 'Show spend and sales as' }));
    } else line.append(h('p', { class: 'l7-hero-one' }, w.partial ? 'Today so far. The day by day line needs two days or more.' : 'One day: pick a longer range for the day by day line.'));
    const stat = (label, v, fmt, src, key) => tile({ label, value: v, fmt, src, cls: 'l7-hstat', onClick: () => this.pop(key) });
    const stats = h('div', { class: 'l7-hstats' },
      stat('Sales', salesOk ? sales.value : null, money, 'tw', 'sales'),
      stat('Orders', t.purchases, count, 'tw', 'orders'),
      stat('CPM', t.cpm, cents, 'meta', 'cpm'),
      stat('CTR', t.ctr, pct, 'meta', 'ctr'));
    const g = h('div', { class: 'l7-glass-slot' }), chips = h('div', { class: 'l7-gchips' });
    this.drawGlass(g, chips, 'roas');
    return heroPanel({ label: 'Meta spend and sales, ' + winText(w), kids: [head, big, ans, line, stats], glass: g, chips });
  }

  drawGlass(slot, chips, pick) {
    const { ro, cp, sales } = this.d;
    const bad = sales.state === 'error';
    const opts = [{ id: 'roas', label: 'ROAS', v: bad ? null : ro.value, fmt: ratio, goal: this.goal, low: false }, { id: 'cpa', label: 'CPA', v: bad ? null : cp.value, fmt: cents, goal: this.goalCost, low: true }];
    const o = opts.find(x => x.id === pick) || opts[0];
    const sw = h('button', { type: 'button', class: 'l7-gsw', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, h('span', null, o.label + ', ' + this.credit), ic('chevron'));
    sw.addEventListener('click', () => menu(sw, { title: 'Show in the glass', items: opts.map(x => ({ label: x.label, note: x.id === 'roas' ? 'Credited sales over Meta spend' : 'Meta spend over credited orders', checked: x.id === o.id, onPick: () => this.drawGlass(slot, chips, x.id) })) }));
    let ok = null, fill = null; const ticks = [];
    if (okN(o.v) && okN(o.goal)) {
      const top = Math.max(+o.v, o.goal) * 1.3;
      fill = (+o.v / top) * 100;
      ticks.push({ kind: 'goal', at: (o.goal / top) * 100, label: this.gw + ' ' + o.fmt(o.goal) });
      const good = toneOf(o.v, o.goal, o.low) === 'good';
      ok = h('span', { class: 'l7-ok' }, ic(good ? 'arrow-up' : 'arrow-down'), o.low ? (good ? 'Under goal' : 'Over goal') : (good ? 'On goal' : 'Under goal'));
    } else if (okN(o.v)) ok = h('span', { class: 'l7-ok' }, 'No goal set');
    slot.replaceChildren(glass({ switcher: sw, value: fig(o.v, o.fmt), ok, fill, ticks }));
    chips.replaceChildren(...opts.map(x => {
      const tone = toneOf(x.v, x.goal, x.low);
      const c = h('button', { type: 'button', class: 'l7-gchip' + (x.id === o.id ? ' on' : '') }, h('span', { class: 'l7-sheen', 'aria-hidden': 'true' }), h('span', { class: 'gl-t' }, x.label), h('b', null, x.fmt(x.v)),
        tone ? h('em', null, ic((tone === 'good') !== x.low ? 'arrow-up' : 'arrow-down'), tone === 'good' ? (x.low ? 'Under goal' : 'On goal') : (x.low ? 'Over goal' : 'Under goal')) : null);
      c.addEventListener('click', () => this.pop(x.id));
      return c;
    }));
  }

  /** The metric pop-up behind every number in the hero. */
  pop(key) {
    const { spend, sales, ro, cp, tree } = this.d, t = tree.total || {}, w = winText(this.win);
    const src = 'Spend and delivery: Meta. Sales and orders: ' + this.credit + '.';
    const P = {
      sales: { title: 'Sales credited to Meta', value: money(sales.value), rows: [{ label: 'Spend', value: money(spend.value) }, { label: 'ROAS', value: ratio(ro.value) }, { label: 'Meta’s own sales count', value: money(t.platformRevenue) }], text: 'Sales ' + this.credit + ' credits to Meta ads. ' + src },
      orders: { title: 'Orders credited to Meta', value: count(t.purchases), rows: [{ label: 'CPA', value: cents(cp.value) }, { label: 'Orders Meta claims', value: count(t.platformPurchases) }], text: 'Orders ' + this.credit + ' credits to Meta ads. Meta’s own count is beside it, for reference only.' },
      cpm: { title: 'CPM', value: cents(t.cpm), rows: [{ label: 'Impressions', value: count(t.impressions) }, { label: 'Spend', value: money(spend.value) }], text: 'What Meta charged for a thousand impressions. Meta’s own figure.' },
      ctr: { title: 'CTR (link)', value: pct(t.ctr), rows: [{ label: 'Link clicks', value: count(t.clicks) }, { label: 'Cost per click', value: cents(t.cpc) }], text: 'Link clicks over impressions, Meta’s own count. Outbound CTR is not connected yet.' },
      roas: { title: 'ROAS', value: ratio(ro.value), rows: [{ label: this.gw + ', ROAS', value: this.goal ? ratio(this.goal) : 'No goal set' }, { label: 'Sales', value: money(sales.value) }, { label: 'Spend', value: money(spend.value) }], text: 'Sales ' + this.credit + ' credits to Meta over Meta spend.' },
      cpa: { title: 'CPA', value: cents(cp.value), rows: [{ label: this.gw + ', CPA', value: this.goalCost ? cents(this.goalCost) : 'No goal set' }, { label: 'Orders', value: count(t.purchases) }, { label: 'Spend', value: money(spend.value) }], text: 'Meta spend over the orders ' + this.credit + ' credits.' },
    }[key];
    if (P) metricPop({ ...P, win: w });
  }

  /* ---------- the AI card: today's Meta calls ---------- */
  ai() {
    const slot = h('div', { class: 'l7-ai-slot' }, card({ ai: true, cls: 'l7-aic', title: h('span', { class: 'l7-ai-mark' }, h('span', { class: 'l7-ring', 'aria-hidden': 'true' }), AI_NAME) }));
    slot.firstChild.append(h('div', { class: 'l7-skel', style: 'height:280px;margin:0 12px 12px', 'aria-hidden': 'true' }));
    (async () => {
      const act = await import('./act.js');
      const AM = await import('./act-model.js');
      const res = await callsFor(this.b).catch(() => ({ calls: [] }));
      this.calls = new Map((res.calls || []).filter(c => c.objectId && (c.platform || 'meta') === 'meta').map(c => [String(c.objectId), c]));
      const open = (res.calls || []).filter(c => (c.platform || 'meta') === 'meta' && c.action && !c.expired && !c.decided && AM.decidable(c));
      const order = { cut: 0, scale: 1, raise: 1, trim: 2, refresh: 3 };
      const moves = open.sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9)).slice(0, 3).map(c => {
        const raw = c.raw || {}, cr = this.crs.get(String(c.objectId));
        return {
          id: c.id, title: [c.label, c.objectName].filter(Boolean).join(': '), reason: c.reason,
          kind: c.level === 'ad' ? 'Ad' : c.level === 'adset' ? 'Ad set' : c.level === 'campaign' ? 'Campaign' : '',
          thumb: (cr && cr.thumb) || raw.thumb || raw.image || null,
          canAct: act.mayWrite(c),
          onYes: done => act.sayYes(c, r => done(r ? 'Done' : false)),
          onNo: done => act.sayNo(c, r => done(!!r)),
          onWhy: () => sheet7({ title: 'Why this move', body: h('div', { class: 'l7-why' }, h('p', null, c.reason || ''), (c.facts || []).length ? h('div', { class: 'l7-kv' }, c.facts.map(f => h('div', null, h('span', null, f.label), h('b', null, String(f.value))))) : null, h('p', { class: 'l7-wn' }, 'Suggested by ' + AI_NAME + ' from the ad rules for ' + this.b.name + '. Attribution: ' + this.credit + '.')) }),
        };
      });
      const more = open.length - moves.length;
      const head = moves.length ? h('div', null, h('p', null, open.length === 1 ? '1 call for today' : open.length + ' calls for today')) : null;
      if (res.mode === 'data') {
        /* Data only: one line, the hero takes the row, and the call filter leaves */
        this.el.querySelector('.l7-meta')?.classList.add('l7-dataonly');
        this.el.querySelectorAll('.l7-sets [role="radio"], .l7-sets button').forEach(x => { if (x.textContent.trim() === 'Has a call') x.hidden = true; });
        slot.replaceChildren(card({ ai: true, cls: 'l7-aic', title: h('span', { class: 'l7-ai-mark' }, h('span', { class: 'l7-ring', 'aria-hidden': 'true' }), AI_NAME), answer: 'Suggestions are off. Turn on Suggestions (top bar, or Dates and attribution on a phone) to see today’s Meta calls.' }));
        this.markCalls();
        return;
      }
      const ai = aiCard({ moves, head, read: 'Today’s Meta ad calls for ' + this.b.name + ', ' + this.credit,
        none: res.mode === 'data' ? 'Suggestions are off for this brand. Switch the top bar to Suggestions to see today’s calls here.' : 'No calls right now. Every ad set is inside its rules or still in its wait window.' });
      if (more > 0 || open.length) ai.append(h('div', { class: 'l7-ai-more' }, btn(more > 0 ? 'See all ' + open.length + ' calls' : 'Open the calls list', { onClick: () => import('./suggest.js').then(S => S.openSuggest(this.ctx, {})) })));
      slot.replaceChildren(ai);
      this.markCalls();
    })().catch(() => slot.replaceChildren(aiCard({ moves: [], none: AI_NAME + ' could not read today’s calls just now. Try Refresh.' })));
    return slot;
  }

  /* ---------- 2. ad sets and their ads ---------- */
  setsCard() {
    const n = this.sets.filter(s => okN(s.spend) && +s.spend > 0).length;
    const top = this.sets.slice().sort((a, b) => (+b.spend || 0) - (+a.spend || 0))[0];
    const answer = !n ? null : top && okN(top.share) ? [h('b', null, top.name), ' took ' + Math.round((top.spend / (this.total && this.total.spend || top.spend)) * 100) + '% of spend. Each ad sits beside its set: Meta runs a set as one funnel, so read the set first.'] : null;
    const el = card({ title: 'Ad sets and their ads', win: this.yest ? 'Yesterday' : winText(this.rowsWin), answer, cls: 'l7-sets' });
    if (this.yest) el.append(h('p', { class: 'l7-note' }, 'Ads sync each night, so today shows yesterday’s ads. The hero above is today.'));
    const body = h('div', { class: 'l7-sets-b' });
    const sorter = seg({ label: 'Sort ad sets by', items: ['Spend', 'ROAS', 'Has a call'], value: 'Spend', onChange: v => { this.sort = v; this.showAll = false; drawBody(); } });
    el.querySelector('.l7-card-h').insertBefore(sorter, el.querySelector('.l7-card-h .l7-win'));
    const drawBody = () => body.replaceChildren(...byState(() => this.setRows(), { empty: () => [stateBox({ kind: 'empty', title: 'No ad sets spent', text: 'No Meta ad set spent in ' + winText(this.rowsWin) + '.' })], error: () => [stateBox({ kind: 'error', title: 'The ad list did not load', text: 'Meta or ' + this.credit + ' did not answer.', action: 'Retry', onAction: () => location.reload() })] }));
    this.drawSets = drawBody;
    drawBody();
    el.append(body);
    return el;
  }

  setRows() {
    let list = this.sets.filter(s => okN(s.spend) && +s.spend > 0);
    if (!list.length) return [stateBox({ kind: 'empty', title: 'No ad sets spent', text: 'No Meta ad set spent in ' + winText(this.rowsWin) + '.' })];
    const callOn = s => !!(this.calls && (this.calls.get(String(s.id)) || s.ads.some(a => this.calls.get(String(a.id)))));
    if (this.sort === 'ROAS') list.sort((a, b) => (+b.roasShown || -1) - (+a.roasShown || -1));
    else if (this.sort === 'Has a call') { list = list.filter(callOn); if (!list.length) return [stateBox({ kind: 'filtered', title: 'No ad set has a call today', text: 'Every ad set is inside its rules or still in its wait window.' })]; }
    else list.sort((a, b) => (+b.spend || 0) - (+a.spend || 0));
    const shown = this.showAll ? list : list.slice(0, matchMedia('(max-width: 767px)').matches ? 3 : 6);
    const out = shown.map(s => this.setRow(s));
    if (list.length > shown.length) out.push(h('div', { class: 'l7-more-row' }, btn('Show all ' + list.length + ' ad sets', { onClick: () => { this.showAll = true; this.drawSets(); } })));
    return out;
  }

  setRow(s) {
    const st = setState(s, this);
    const active = (s.children || []).filter(a => LIVE.has(deliveryOf(a.status))).length;
    const gap = pixelModel(this.model) && okN(s.platformPurchases) && okN(s.purchases) ? { meta: +s.platformPurchases, ours: +s.purchases } : null;
    const notes = [];
    if (s.children && s.children.length) notes.push(active + ' of Meta’s ' + CAP + ' active ad slots in use' + (active >= CAP - 5 ? ', near the limit' : '') + '.');
    if (gap && (gap.meta || gap.ours)) notes.push('Meta claims ' + count(gap.meta) + (gap.meta === 1 ? ' order' : ' orders') + ', ' + this.credit + ' credits ' + count(gap.ours) + '.');
    const call = this.calls && this.calls.get(String(s.id));
    const ads = s.ads.filter(a => okN(a.spend) && +a.spend > 0);
    const showN = 5;
    return adSetRow({
      set: { name: s.name, sub: s.campaign.name + (deliveryOf(s.status) ? ' · ' + deliveryOf(s.status) : ''), state: st, call: call && call.label ? [h('b', null, AI_NAME + ' suggests: '), call.label] : null, note: notes.join(' '),
        onClick: () => this.openSet(s),
        stats: [{ label: 'Spend', value: money(s.spend), src: 'meta' }, { label: 'Sales', value: s.lead ? 'Lead ads' : money(s.revenue), src: 'tw' },
          { label: 'ROAS', value: s.lead ? 'Not judged' : goalCell(ratio(s.roasShown), toneOf(s.roasShown, this.goal, false), false) }, { label: 'CPA', value: s.lead ? 'Not judged' : goalCell(cents(s.cpaShown), toneOf(s.cpaShown, this.goalCost, true), true) }] },
      ads: ads.slice(0, showN).map(a => {
        const c = this.calls && this.calls.get(String(a.id));
        a = s.lead ? { ...a, lead: true } : a;
        return { id: a.id, name: a.name, thumb: a.thumb || (this.crs.get(a.id) || {}).thumb || null, video: a.mediaType === 'video', share: a.share,
          tag: okN(a.share) && a.share >= 0.6 && ads.length > 1 ? 'Anchor' : null,
          stats: [{ label: 'Spend', value: money(a.spend) }, { label: 'ROAS', value: s.lead ? 'Lead' : goalCell(ratio(a.roasShown), toneOf(a.roasShown, this.goal, false), false) }],
          call: c && c.label ? AI_NAME + ': ' + c.label : null, onClick: () => this.openAd(a, s) };
      }),
      more: ads.length > showN ? { text: 'and ' + (ads.length - showN) + ' more ads', onClick: () => this.openSet(s) } : null,
    });
  }

  /** The ads' pictures fill in behind the first paint (the creative read answers 10 new covers a call). */
  fillThumbs() {
    if (isSample()) return;
    const ids = this.sets.flatMap(s => s.ads.slice(0, 5).map(a => a.id)).filter(id => !(this.crs.get(id) || {}).thumb);
    if (!ids.length) return;
    adCreatives(ids, { fill: true }).then(m => {
      let got = 0; m.forEach((v, k) => { if (v && v.thumb) { this.crs.set(k, v); got++; } });
      if (got && this.drawSets && this.el.isConnected) this.drawSets();
    }).catch(() => {});
  }
  markCalls() { if (this.drawSets && this.el.isConnected) this.drawSets(); }

  findSet(adId) { for (const s of this.sets) if ((s.children || []).some(a => a.id === adId)) return s; return null; }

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
    const sec = this.sec('Suggestion', AI_NAME, body);
    callFor(this.b, level, id).then(c => {
      if (!c) return;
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

  numbers(r, { extra = [] } = {}) {
    return statGrid([
      { label: 'Spend', value: money(r.spend), src: 'meta' },
      { label: 'Sales', value: r.lead ? 'Lead ads' : money(r.revenue), src: 'tw' },
      r.lead ? { label: 'Leads', value: count(r.leads), src: 'meta' } : { label: 'ROAS', value: goalCell(ratio(r.roasShown ?? r.roas), toneOf(r.roasShown ?? r.roas, this.goal, false), false), src: 'tw' },
      r.lead ? { label: 'Cost per lead', value: cents(r.cpl), src: 'meta' } : { label: 'CPA', value: goalCell(cents(r.cpaShown ?? r.cpa), toneOf(r.cpaShown ?? r.cpa, this.goalCost, true), true), src: 'tw' },
      { label: 'Orders', value: count(r.purchases), src: 'tw', sub: okN(r.platformPurchases) ? 'Meta claims ' + count(r.platformPurchases) : null },
      ...extra]);
  }

  openAd(a, s = this.findSet(a.id), fromSet = false) {
    const ad = (s && (s.children || []).find(x => x.id === a.id)) || a;
    const cr = this.crs.get(ad.id) || {};
    const thumb = ad.thumb || cr.thumb || null;
    const fmt = ad.mediaType === 'video' ? 'Video' : ad.mediaType === 'carousel' ? 'Carousel' : 'Static';
    const del = deliveryOf(ad.status);
    const link = ad.landingUrl || (ad.creative && ad.creative.link) || null;
    const days = okN(ad.age) ? Math.round(ad.age) : null;
    const top = h('div', { class: 'l7-sh-top' },
      h('span', { class: 'l7-ad-pic' }, thumb ? h('img', { src: thumb, alt: 'The ad ' + (ad.name || '') }) : h('span', { class: 'l7-ad-none' }, ic(ad.mediaType === 'video' ? 'play' : 'image'), h('span', { class: 'l7-ad-none-n' }, fmt), h('small', null, 'Picture loads from Meta'))),
      h('div', { class: 'l7-shs', style: 'margin:0' },
        h('div', { class: 'l7-sh-tags' }, del ? stateChip(null, del) : null, stateChip(null, fmt), days != null ? stateChip(null, days + (days === 1 ? ' day live' : ' days live')) : null),
        s ? h('p', { class: 'l7-wn' }, 'In ' + s.name + (s.campaign ? ', ' + s.campaign.name : '')) : null,
        link ? h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, link.replace(/^https?:\/\//, '').replace(/\/$/, '')) : null));
    const nums = this.sec('Numbers', winText(this.rowsWin) + ', sales by ' + this.credit, this.numbers(ad, { extra: [
      { label: 'CTR (link)', value: pct(ad.ctr), src: 'meta' }, { label: 'CPM', value: cents(ad.cpm), src: 'meta' },
      { label: 'Frequency', value: okN(ad.frequency) ? (+ad.frequency).toFixed(2) : 'No data', src: 'meta' }] }));
    const sib = s ? (s.children || []).filter(x => okN(x.spend) && +x.spend > 0).sort((x, y) => (+y.spend || 0) - (+x.spend || 0)) : [];
    const setSec = s ? this.sec('Its ad set', 'Meta runs the set as one funnel: read it first', adSetRow({
      set: { name: s.name, state: setState(s, this), stats: [{ label: 'Spend', value: money(s.spend), src: 'meta' }, { label: 'ROAS', value: goalCell(ratio(s.roasShown), toneOf(s.roasShown, this.goal, false), false) }],
        note: okN(ad.share) ? 'This ad took ' + Math.round(ad.share * 100) + '% of the set’s spend' + (ad.share >= 0.6 && sib.length > 1 ? ': it is the set’s anchor, so replace it rather than turn it off.' : '.') : null, onClick: () => this.openSet(s) },
      ads: sib.slice(0, 6).map(x => ({ name: x.name, thumb: x.thumb || (this.crs.get(x.id) || {}).thumb || null, video: x.mediaType === 'video', share: x.share, tag: x.id === ad.id ? 'This ad' : null,
        stats: [{ label: 'Spend', value: money(x.spend) }, { label: 'ROAS', value: goalCell(ratio(x.roasShown), toneOf(x.roasShown, this.goal, false), false) }], onClick: x.id === ad.id ? null : () => this.openAd(x, s, fromSet) })) })) : null;
    const steps = [['Impressions', ad.impressions], ['Link clicks', ad.clicks], ['Adds to cart', ad.atc], ['Checkouts', ad.checkouts], ['Orders', ad.purchases]].filter(x => okN(x[1]));
    const fun = steps.length >= 3 && +steps[0][1] > 0 ? this.sec('From view to order', 'Meta delivery, ' + this.credit + ' orders', funnel({ steps: steps.map(([label, value]) => ({ label, value: +value })), fmt: count })) : null;
    const foot = h('div', { class: 'l7-sh-foot' }, h('p', null, 'Read only. Turning an ad off or changing a budget happens through the calls or in the live app.'),
      btn('Placements, retention and orders', { onClick: () => openAdPanel({ ad, adset: s, campaign: s && s.campaign, siblings: s ? s.children : [], goal: this.goal, goalCost: this.goalCost, brand: this.b, win: this.rowsWin, model: this.d.model, onOpen: r => this.openAd(r) }) }));
    const back = fromSet && s ? h('button', { type: 'button', class: 'l7-sh-back', onclick: () => this.openSet(s) }, ic('chevron-left'), 'Back to ' + s.name) : null;
    sheet7({ title: ad.name || 'Ad', wide: true, body: h('div', null, back, top, nums, setSec, this.callSec('ad', ad.id, this.goalWords(ad)), this.daysSec([String(ad.id)], { lead: !!ad.lead }), fun, foot) });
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
      { key: 'spend', label: 'Spend', num: true, fmt: money }, { key: 'roas', label: 'ROAS', num: true, keep: true, fmt: (v, row) => (row.lead ? 'Lead ads' : goalCell(ratio(v), toneOf(v, this.goal, false), false)) }, { key: 'cpa', label: 'CPA', num: true, fmt: (v, row) => (row.lead ? 'Lead ads' : goalCell(cents(v), toneOf(v, this.goalCost, true), true)) }];
    const rows = kids.map(x => ({ id: x.id, name: x.name || (isSet ? 'Ad' : 'Ad set'), share: div(x.spend, r.spend), spend: num(x.spend), roas: num(x.roasShown ?? x.roas), cpa: num(x.cpaShown ?? x.cpa), lead: !!x.lead, _r: x }));
    const inside = rows.length ? this.sec(isSet ? 'Its ads' : 'Its ad sets', 'Biggest share of spend first', table7({ density: 'compact', cols, rows, onRow: row => (isSet ? this.openAd(row._r, r, true) : this.openRow({ ...row._r, campaign: r })) })) : null;
    sheet7({ title: r.name || (isSet ? 'Ad set' : 'Campaign'), wide: true, body: h('div', null, head, nums, this.callSec(isSet ? 'adset' : 'campaign', r.id, this.goalWords(r)), inside, this.daysSec(ids, { lead: !!r.lead, part }),
      h('div', { class: 'l7-sh-foot' }, h('p', null, 'Read only. Budget and on or off changes happen through the calls or in the live app.'))) });
  }
  openSet(s) { this.openRow({ ...s, level: 'adset' }); }
  openCampaign(c) { this.openRow({ ...c, level: 'campaign' }); }

  /* ---------- 3. the table ---------- */
  tableCard() {
    const el = card({ title: 'Campaigns, ad sets and ads', win: this.yest ? 'Yesterday' : winText(this.rowsWin), cls: 'l7-camps' });
    const body = h('div', { class: 'l7-tbl-b' });
    const names = { campaign: 'Campaigns', adset: 'Ad sets', ad: 'Ads' };
    const lv = seg({ label: 'Show', items: Object.values(names), value: names[this.level], onChange: v => { this.level = Object.keys(names).find(k => names[k] === v); draw(); } });
    el.querySelector('.l7-card-h').insertBefore(lv, el.querySelector('.l7-card-h .l7-win'));
    const draw = () => body.replaceChildren(this.table());
    draw();
    el.append(body);
    return el;
  }

  table() {
    const list = this.level === 'campaign' ? this.rows : this.level === 'adset' ? this.sets : this.sets.flatMap(s => s.ads.map(a => ({ ...a, _set: s })));
    const rows = list.filter(r => okN(r.spend) && +r.spend > 0).map(r => ({
      _r: r, name: r.name || 'Unnamed', parent: this.level === 'adset' ? r.campaign.name : this.level === 'ad' ? r._set.name : '',
      delivery: deliveryOf(r.status) || '', lead: !!r.lead,
      spend: +r.spend, sales: r.lead ? null : num(r.revenue), roas: r.lead ? null : num(r.roasShown), cpa: r.lead ? null : num(r.cpaShown),
      orders: num(r.purchases), ctr: num(r.ctr), cpm: num(r.cpm),
    }));
    if (!rows.length) return stateBox({ kind: 'empty', title: 'Nothing spent', text: 'No Meta ' + LEVEL_ONE[this.level] + ' spent in ' + winText(this.rowsWin) + '.' });
    const t = this.total || {};
    /* the total is the account's; sales the attribution could not tie to one row get their own line, so the rows add up */
    const sumOf = k => list.reduce((a, r) => a + (okN(r[k]) && !r.lead ? +r[k] : 0), 0);
    const gapSales = okN(t.revenue) ? +t.revenue - sumOf('revenue') : 0, gapOrders = okN(t.purchases) ? +t.purchases - list.reduce((a, r) => a + (okN(r.purchases) ? +r.purchases : 0), 0) : 0;
    if (gapSales >= 1 || gapOrders >= 1) rows.push({ _r: null, _gap: true, name: 'Not tied to one ' + LEVEL_ONE[this.level], parent: '', delivery: '', lead: false, spend: null, sales: gapSales >= 1 ? gapSales : null, roas: null, cpa: null, orders: gapOrders >= 1 ? gapOrders : null, ctr: null, cpm: null });
    /* the total's ROAS and CPA are the hero's (sales campaigns only when lead ads ran), never revenue over all spend */
    const { ro, cp } = this.d, same = !this.yest;
    const total = { name: 'Total', spend: num(t.spend), sales: num(t.revenue), roas: same && okN(ro.value) ? +ro.value : div(t.revenue, t.spend), cpa: same && okN(cp.value) ? +cp.value : div(t.spend, t.purchases), orders: num(t.purchases), ctr: num(t.ctr), cpm: num(t.cpm) };
    const leadNote = this.rows.some(r => r.lead && +r.spend > 0) ? ' Total ROAS and CPA count sales campaigns only.' : '';
    const leadOr = f => (v, r) => (r && r.lead ? 'Lead ads' : f(v));
    const cols = [
      { key: 'name', label: LEVEL_HEAD[this.level], keep: true },
      ...(this.level === 'campaign' ? [] : [{ key: 'parent', label: this.level === 'adset' ? 'Campaign' : 'Ad set', drop: true }]),
      { key: 'delivery', label: 'Delivery', drop: true },
      { key: 'spend', label: 'Spend', num: true, keep: true, fmt: (v, r) => (r && r._gap ? 'No spend' : money(v)) }, { key: 'sales', label: 'Sales', num: true, fmt: leadOr(money) },
      { key: 'roas', label: 'ROAS', num: true, keep: true, fmt: (v, r) => (r && r._gap ? '' : r && r.lead ? 'Lead ads' : goalCell(ratio(v), r && r.name !== 'Total' ? toneOf(v, this.goal, false) : null, false)) },
      { key: 'cpa', label: 'CPA', num: true, fmt: (v, r) => (r && r._gap ? '' : r && r.lead ? '' : goalCell(cents(v), r && r.name !== 'Total' ? toneOf(v, this.goalCost, true) : null, true)) },
      { key: 'orders', label: 'Orders', num: true, fmt: count, drop: true }, { key: 'ctr', label: 'CTR', num: true, fmt: pct, drop: true }, { key: 'cpm', label: 'CPM', num: true, fmt: cents, drop: true },
    ];
    return table7({ cols, rows, total, sortKey: 'spend', sortDir: 'desc', caption: 'Meta ' + LEVEL_HEAD[this.level].toLowerCase() + '. Spend, CTR and CPM: Meta. Sales, ROAS, CPA and orders: ' + this.credit + '.' + leadNote,
      onRow: row => { const r = row._r; if (!r) return; if (this.level === 'ad') this.openAd(r, r._set); else if (this.level === 'adset') this.openSet(r); else this.openCampaign(r); } });
  }

  /* ---------- 4. paired cards ---------- */
  matchCard() {
    const t = this.total || {};
    const pix = pixelModel(this.model);
    const gap = div(t.platformPurchases, t.purchases);
    const answer = !pix ? 'This page reads Meta’s own count, so there is nothing to compare.'
      : gap != null ? ['Meta claims ', h('b', null, ratio(gap)), ' the orders ' + this.credit + ' credits. Decisions use ' + this.credit + '; Meta’s count is a second opinion.']
      : 'No orders to compare yet.';
    const el = card({ title: 'Does Meta’s count match Triple Whale?', win: this.yest ? 'Yesterday' : winText(this.rowsWin), answer, cls: 'l7-match' });
    if (!pix) return el;
    const rows = this.rows.filter(c => okN(c.spend) && +c.spend > 0 && (okN(c.platformPurchases) || okN(c.purchases))).sort((a, b) => (+b.spend || 0) - (+a.spend || 0)).slice(0, 8)
      .map(c => ({ name: c.name || 'Unnamed', meta: num(c.platformPurchases), tw: num(c.purchases), gap: div(c.platformPurchases, c.purchases) }));
    const gapText = (v, r) => (v != null ? ratio(v) : r && +r.meta > 0 ? 'No sales' : '');
    el.append(rows.length ? table7({ density: 'compact', cols: [{ key: 'name', label: 'Campaign', keep: true }, { key: 'meta', label: 'Meta claims', num: true, keep: true, fmt: count }, { key: 'tw', label: 'Triple Whale', num: true, keep: true, fmt: count }, { key: 'gap', label: 'Gap', num: true, fmt: gapText }], rows,
      total: { name: 'Total', meta: num(t.platformPurchases), tw: num(t.purchases), gap }, sortKey: 'meta', caption: 'Orders by campaign, Meta’s own count against ' + this.credit })
      : stateBox({ kind: 'empty', title: 'No orders yet', text: 'No campaign has orders in this window.' }));
    return el;
  }

  changesCard() {
    const d = this.d;
    const rows = d.ch && d.ch.rows ? foldSame(foldChanges(d.ch.rows.filter(r => !/google|klaviyo|shopify|tiktok/i.test((r.category || '') + ' ' + (r.objectType || '')))).rows) : null;
    const team = rows ? rows.filter(r => !/^meta$|facebook/i.test(r.actor || '')) : [];
    const el = card({ title: 'What changed on the account', win: winText(this.win), answer: rows == null ? 'The change log did not load.' : team.length ? team.length + (team.length === 1 ? ' change' : ' changes') + ' by the team or ' + AI_NAME + '.' : 'No team changes in this window.', cls: 'l7-chg' });
    if (team.length) {
      el.append(h('ol', { class: 'l7-chg-l' }, team.slice(0, 8).map(r => h('li', null,
        h('time', { datetime: r.at, title: r.at ? new Date(r.at).toLocaleString('en-US') : '' }, relTime(r.at)),
        h('span', { class: 'l7-chg-w' }, h('b', null, plainChange(r.summary || r.objectName || 'Change')), h('span', { class: 'l7-wn' }, (r.actor || 'Team') + (r.clientWhy || r.reason ? ' · ' + (r.clientWhy || r.reason) : '')))))));
      if (team.length > 8) el.append(h('p', { class: 'l7-note' }, 'And ' + (team.length - 8) + ' more in Changes.'));
    }
    return el;
  }
}
