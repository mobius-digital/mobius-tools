/* Home (brand). Mockup D, Ember Night, on live data: the live day hero (one giant number, the dot pillar hourly
   chart with the running MER and last week's same day, any day by the arrows), Store MER against goal, month pace,
   spend and sales by source that add up, KPI tiles, top ads, changes and what is coming up. Every block is a tile in
   the kit tile grid (move, resize, add, remove, custom tiles; saved per person and brand). A metric tile opens the
   metric panel (?panel=<key>). Read only: nothing here sends anything; Undo is visual and says where it lives.
   Numbers come from metrics.js, plus pages/home/homedata.js (local helper, listed to move into metrics.js). */

import { h, ic, svgNode, metricCard, addStyles, tooltip, toast, dataTable, segmented } from '../../kit.js';
import { hourlyChart, lineArea, barsChart, bullet, splitBar, sourceColor } from '../../kit/ember.js';
import { block, heroNumber, deltaChip, platformLabel, notConnected } from '../../kit/blocks.js';
import { tileGrid } from '../../kit/tiles.js';
import { openPanel, openFromAddress } from '../../kit/panel.js';
import { shareButton } from '../../kit/share.js';
import { queryNow } from '../../kit/query.js';
import { addsUp } from '../../kit/layout.js';
import { skeleton, errorState, empty } from '../../kit/states.js';
import { fmtValue, pct, datesLabel, relativeTime } from '../../fmt.js';
import { settingNow, saveSetting } from '../../data.js';
import { modelOf, modelLabel } from '../../sources.js';
import { windowFor, localDate, addDays } from '../../window.js';
import { goalFor, breakEvenFor } from '../../goals.js';
import { CATALOG } from '../../defs.js';
import { sourceLogo } from '../../icons.js';
import * as M from '../../metrics.js';
import * as HD from './homedata.js';
import { HOME_CSS } from './style.js';

const money = v => fmtValue(v, 'money');
const cents = v => fmtValue(v, 'money_precise');
const ratio = v => fmtValue(v, 'ratio');
const NONE = 'No data';

/* ---------- the address: the hero's day rides after '?' (day, and the window it was picked in) ---------- */
const qGet = k => new URLSearchParams(queryNow()).get(k);
function qSet(patch) {
  const [path] = String(location.hash || '#/').split('?');
  const q = new URLSearchParams(queryNow());
  for (const [k, v] of Object.entries(patch)) (v == null ? q.delete(k) : q.set(k, v));
  const s = q.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}

/* ---------- the tile catalog ---------- */
const BLOCKS = [
  { key: 'blk_hourly', label: 'Sales by hour', group: 'Blocks' },
  { key: 'blk_pace', label: 'Month pace', group: 'Blocks' },
  { key: 'blk_mer', label: 'Store MER', group: 'Blocks' },
  { key: 'blk_sources', label: 'Spend and sales by source', group: 'Blocks' },
  { key: 'blk_ads', label: 'Top ads', group: 'Blocks' },
  { key: 'blk_changes', label: 'Changes', group: 'Blocks' },
  { key: 'blk_coming', label: 'Coming up', group: 'Blocks' },
];
const GROUP = { store_sales: 'Store', orders: 'Store', new_customers: 'Store', aov: 'Store', ad_spend: 'Blended', store_mer: 'Blended', new_customer_mer: 'Blended', cac: 'Blended' };
const METRIC_KEYS = ['store_sales', 'orders', 'new_customers', 'aov', 'ad_spend', 'store_mer', 'new_customer_mer', 'cac',
  'meta_spend', 'meta_sales', 'meta_roas', 'meta_cpa', 'google_spend', 'google_sales', 'google_roas', 'google_cpa', 'tiktok_spend'];
const CATALOG_LIST = [...BLOCKS, ...METRIC_KEYS.map(k => ({ key: k, label: (CATALOG[k] || {}).label || k, group: GROUP[k] || (/^meta/.test(k) ? 'Meta' : /^google/.test(k) ? 'Google' : 'TikTok') }))];
const DEFAULTS = { items: [
  { key: 'blk_hourly', size: 'wide' },
  { key: 'blk_pace', size: 'l' }, { key: 'blk_mer', size: 'l' },
  { key: 'blk_sources', size: 'wide' },
  { key: 'ad_spend', size: 'm' }, { key: 'orders', size: 'm' }, { key: 'aov', size: 'm' },
  { key: 'new_customers', size: 'm' }, { key: 'new_customer_mer', size: 'm' }, { key: 'cac', size: 'm' },
  { key: 'blk_ads', size: 'l' }, { key: 'blk_coming', size: 'l' },
  { key: 'blk_changes', size: 'wide' },
] };

/* ---------- small parts ---------- */
/** An async slot: a skeleton the real size, then the node, or the error with a retry. One failing block never
    takes the page down. */
function slot(kind, fn, label) {
  const el = h('div', { class: 'hm-slot' }, skeleton(kind, kind === 'row' ? 4 : 1));
  const run = () => Promise.resolve().then(fn).then(n => el.replaceChildren(n || h('span')), e => {
    if (e && e.name === 'AbortError') return;
    el.replaceChildren(errorState({ title: 'Could not load ' + label, text: HD.cleanError(e && e.message), onRetry: () => { el.replaceChildren(skeleton(kind)); run(); } }));
  });
  run();
  return el;
}
const logo = (id, size = 16) => (id ? svgNode(sourceLogo(id, size)) : null);
const timeIn = (tz, at) => { try { return new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz }); } catch { return ''; } };
const hourLabel = n => (n === 0 ? '12 AM' : n < 12 ? n + ' AM' : n === 12 ? '12 PM' : (n - 12) + ' PM');
const dayName = d => HD.weekday(d) + ', ' + HD.monthDay(d);
const stat = (label, value, sub) => (value === 'Not connected'
  ? h('div', { class: 'hm-stat off' }, h('span', { class: 'hm-stat-l' }, label), h('span', { class: 'hm-off' }, ic('plug'), 'Not connected', h('a', { class: 'hm-conn', href: '#/settings/connections' }, 'Connect')))
  : h('div', { class: 'hm-stat' }, h('span', { class: 'hm-stat-l' }, label), h('b', { class: 'num' }, value), sub ? h('small', null, sub) : null));
const valueOf = m => (m && m.value != null ? fmtValue(m.value, m.format, { cur: m.currency }) : m && m.state === 'not_connected' ? 'Not connected' : NONE);
const srcText = s => HD.sourceText(s);
/** The source a metric is shown with: a one-day window on today reads Triple Whale live (the live row), a longer
    window holding today names both, never "Shopify, today is Triple Whale live". */
const STORE_KEYS = ['store_sales', 'orders', 'new_customers', 'aov'];
function shownSource(m) {
  const s = m && m.source;
  if (!s) return null;
  const w = m.window || {};
  if (w.partial && s.id === 'shopify' && STORE_KEYS.includes(m.key)) return w.from === w.to ? HD.liveSource() : { ...s, name: 'Shopify and Triple Whale live (today)', note: null };
  return s;
}
const STORE_DEP = ['store_sales', 'orders', 'new_customers', 'aov', 'store_mer', 'new_customer_mer', 'cac'];
/** A tile's hourly line and same hours change from the hourly pair (sales and spend by hour are all the live read
    carries, so orders, AOV and new customers have none yet). */
function hourlyFor(key, hr, m) {
  const { d, c, through } = hr;
  const line = a => (a || []).map((v, i) => (v == null ? null : { date: hourLabel(i), value: v })).filter(Boolean);
  if (key === 'store_sales') return { series: line(HD.cumulative(d.sales)), change: c && c.sales ? HD.sameHoursChange({ now: d.sales, then: c.sales, through }) : null };
  if (key === 'ad_spend') return { series: line(HD.cumulative(d.spend)), change: c && c.spend ? HD.sameHoursChange({ now: d.spend, then: c.spend, through }) : null, note: 'by hour from Triple Whale' };
  if (key === 'store_mer') return { series: line(HD.rebaseMer(d.mer, m.value).mer), change: c && c.sales ? HD.sameHoursChange({ now: d.sales, then: c.sales, den: d.spend, denThen: c.spend, through }) : null, note: 'by hour from Triple Whale' };
  return null;
}
const r2s = n => Math.round(n * 100) / 100;
/** A ratio against its goal: the value, a small bullet with the goal tick, and the word when under goal. Shape and
    word, never color alone; muted fill under goal, brand fill at or above it. */
function roasWithGoal(v, goal, unit = '') {
  const st = HD.goalStatus(v, goal);
  const kids = [h('b', { class: 'num' }, ratio(v) + (unit ? ' ' + unit : ''))];
  if (goal) {
    const max = Math.max(v, goal) * 1.15, W = 52;
    const x = n => Math.max(1, Math.min(W - 1, (n / max) * W)).toFixed(1);
    kids.push(svgNode(`<svg class="hm-mb ${st || ''}" viewBox="0 0 ${W} 10" width="${W}" height="10" aria-hidden="true"><rect class="t" x="0" y="3" width="${W}" height="4" rx="2"/><rect class="f" x="0" y="3" width="${x(v)}" height="4" rx="2"/><line class="g" x1="${x(goal)}" x2="${x(goal)}" y1="0" y2="10"/></svg>`));
    kids.push(h('small', { class: 'num' }, 'goal ' + ratio(goal)));
    if (st === 'under') kids.push(h('small', { class: 'hm-under' }, 'under goal'));
  }
  return h('span', { class: 'hm-roas' + (st ? ' ' + st : '') }, ...kids);
}
/** A share as a number with an inline bar in the source's color. */
function shareCell(v, colorId) {
  return h('span', { class: 'hm-share' }, h('span', { class: 'num' }, pct(v, { digits: 1 })), h('i', { 'aria-hidden': 'true' }, h('b', { style: { width: Math.max(2, Math.min(100, v * 100)).toFixed(1) + '%', background: colorId ? sourceColor(colorId) : 'var(--ink-3, var(--muted))' } })));
}
const isPhone = () => { try { return matchMedia('(max-width: 767px)').matches; } catch { return false; } };
const cmpWord = kind => (kind === 'year' ? 'same hours a year back' : kind === 'week' ? 'same hours last week' : 'same hours yesterday');

export default {
  title: 'Home',
  controls: ['range', 'compare', 'attribution', 'mode'],
  async load(ctx) {
    if (!ctx.brand) return { brand: null };
    return { brand: ctx.brand, today: localDate(ctx.brand.tz) };
  },
  render(root, ctx, data) {
    addStyles('home-v6', HOME_CSS);
    if (!data.brand) {
      root.append(empty({ title: 'Home is per brand', text: 'Pick a brand in the switcher at the top to see its day.', icon: 'home' }));
      ctx.setHead({ title: 'Home' });
      return;
    }
    const P = new HomePage(root, ctx, data);
    P.draw();
  },
};

class HomePage {
  constructor(root, ctx, data) {
    this.root = root; this.ctx = ctx; this.b = data.brand; this.today = data.today; this.win = ctx.win;
    this.opts = { compare: ctx.compare, model: ctx.attribution };
    this.model = modelOf(ctx.attribution);
    this.metricCache = new Map();
    this.sources = new Map();
    this.promo = qGet('promo') === '1';
    const winKey = this.win.from + '..' + this.win.to;
    const asked = qGet('day');
    this.day = asked && qGet('dw') === winKey && /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked <= this.today ? asked : this.win.to;
    this.winKey = winKey;
  }
  /* the metric for the page window, read once per page */
  metric(key, win = this.win, opts = this.opts) {
    const k = key + '|' + win.from + '..' + win.to + '|' + JSON.stringify(opts);
    if (!this.metricCache.has(k)) this.metricCache.set(k, M.metric(key, this.b, win, opts));
    return this.metricCache.get(k);
  }
  spendFail(win = this.win) {
    const k = win.from + '..' + win.to;
    this.failCache = this.failCache || new Map();
    if (!this.failCache.has(k)) this.failCache.set(k, HD.spendFailures(this.b, win).catch(() => []));
    return this.failCache.get(k);
  }
  dayWin(d) { return windowFor(this.b, { preset: 'custom', from: d, to: d }); }
  noteSource(id, name, asOf, state) {
    const t = typeof asOf === 'number' ? asOf : Date.parse(asOf);
    if (!id || !isFinite(t)) return;
    const was = this.sources.get(id);
    if (was && was.asOf >= t) return;
    this.sources.set(id, { id, name, asOf: t, state: state === 'error' || state === 'stale' ? state : 'ok' });
    this.head();
  }
  head() {
    const page = this.root.querySelector('.hm');
    this.ctx.setHead({ title: 'Home', hideTitle: true, sources: [...this.sources.values()],
      actions: [shareButton({ page: true, title: 'Home', range: this.win.dates, source: 'Store: ' + (this.storeName || 'Shopify') + ' · Spend: each platform · Credited sales: ' + modelLabel(this.model.id, 'meta'), brand: this.b.name, target: () => page })] });
  }

  draw() {
    const page = h('div', { class: 'hm' + (this.promo ? ' promo' : '') }, h('div', { class: 'ember-bleed', 'aria-hidden': 'true' }));
    this.root.append(page);
    this.head();
    const grid = tileGrid({ id: 'home', brandId: this.b.id, catalog: CATALOG_LIST, defaults: DEFAULTS,
      shapes: ['number', 'spark', 'bars', 'line', 'split'],
      toolbar: [h('span', { class: 'hm-tb-note' }, this.win.label + ', ' + this.win.dates)],
      render: (t, { size }) => this.tile(t, size),
      onOpen: t => { if (!/^blk_/.test(t.key)) this.openMetric(t.key); } });
    page.append(grid.el);
    /* ?panel=<key> in the address is opened by the shared metric panel (pages/metric, loaded by app.js) */
  }

  tile(t, size) {
    if (t.custom) return this.customTile(t, size);
    switch (t.key) {
      case 'blk_hourly': return this.hourlyBlock();
      case 'blk_pace': return this.paceBlock();
      case 'blk_mer': return this.merBlock();
      case 'blk_sources': return this.sourcesBlock();
      case 'blk_ads': return this.adsBlock();
      case 'blk_changes': return this.changesBlock(size);
      case 'blk_coming': return this.comingBlock();
      default: return this.metricTile(t.key, size);
    }
  }

  /* ======================= metric tiles ======================= */
  metricTile(key, size) {
    return slot('tile', async () => {
      const m = await this.metric(key);
      const ss = shownSource(m);
      if (ss) this.noteSource(ss.id, ss.name, m.asOf, m.state);
      const card = shown => metricCard(shown, { spark: size !== 's', onOpen: () => this.openMetric(key) });
      /* the store is not connected: every number built on store sales says so the same way */
      if (STORE_DEP.includes(key) && !HD.connected(this.b, 'shopify', 'triple_whale')) return card({ ...m, source: ss, value: null, compare: null, state: 'not_connected', stateNote: 'The store is not connected' });
      const fails = ['ad_spend', 'store_mer', 'new_customer_mer', 'cac'].includes(key) ? await this.spendFail() : [];
      if (fails.length) return card({ ...m, source: ss, state: 'error', stateNote: `${fails.join(' and ')} spend did not load, so this number would be incomplete`, onRetry: () => location.reload() });
      if (m.state === 'error') return card({ ...m, source: ss, stateNote: HD.cleanError(m.stateNote) });
      const shown = { ...m, source: ss };
      let words = null;
      /* a part day: the date pill already says "so far"; the change is the same completed hours on the compare day */
      if (m.state === 'partial_day') {
        shown.state = 'ok'; shown.stateNote = null;
        const hr = this.oneDay() ? await this.hourPair() : null;
        const x = hr ? hourlyFor(key, hr, m) : null;
        if (x) {
          shown.series = x.series;
          if (x.change && x.change.deltaPct != null) {
            const better = (CATALOG[key] || {}).better;
            const dp = x.change.deltaPct;
            shown.compare = { kind: hr.kind, value: x.change.then, delta: null, deltaPct: dp, better: !better || Math.abs(dp) < 0.0005 ? null : better === 'up' ? dp > 0 : dp < 0,
              window: { label: cmpWord(hr.kind), dates: `12 AM to ${hourLabel(x.change.hours)}, ${dayName(hr.c.date)}` } };
            words = h('p', { class: 'hm-cmpw' }, `${pct(dp, { signed: true })} vs ${cmpWord(hr.kind)} · ${fmtValue(x.change.then, m.format)} then`, x.note ? h('span', { class: 'muted' }, ' · ' + x.note) : null);
          } else if (hr.c) words = h('p', { class: 'hm-cmpw muted' }, 'No same hours compare: ' + (hr.c.sales ? 'not enough spend yet' : 'the compare day has no hourly numbers'));
        } else if (this.oneDay() && this.opts.compare && this.opts.compare !== 'none') words = h('p', { class: 'hm-cmpw muted' }, 'Same hours: not connected yet');
      }
      const c = card(shown);
      if (key === 'ad_spend' && size !== 's' && m.breakdown && m.breakdown.rows.length > 1) {
        return h('div', { class: 'hm-mt' }, c, words, splitBar({ rows: m.breakdown.rows.map(r => ({ id: r.id === 'extra' ? 'other' : r.id, label: r.label, value: r.value })), format: 'money', label: 'Ad spend by source', legend: size !== 'm' }));
      }
      return words ? h('div', { class: 'hm-mt' }, c, words) : c;
    }, (CATALOG[key] || {}).label || key);
  }
  oneDay() { return this.win.from === this.win.to && this.win.to === this.today; }
  /** Today and the compare day by the hour, read once (the hero, the tiles and the panel share it). */
  hourPair() {
    if (!this._hp) this._hp = (async () => {
      const kind = this.opts.compare && this.opts.compare !== 'none' ? this.opts.compare : null;
      const cd = HD.compareDay(this.today, kind);
      const [d, c] = await Promise.all([HD.dayHours(this.b, this.today), cd ? HD.dayHours(this.b, cd) : Promise.resolve(null)]);
      if (!d.sales) return null;
      return { d, c, kind, through: d.now };
    })().catch(() => null);
    return this._hp;
  }
  customTile(t, size) {
    return slot('tile', async () => {
      const m = await this.metric(t.key);
      const title = t.title || m.label;
      const headEl = h('div', { class: 'hm-ct-h' }, logo(m.source && m.source.id, 14), h('span', null, title), h('span', { class: 'sp' }), m.compare ? deltaChip({ change: m.compare.deltaPct, good: m.compare.better == null ? null : (CATALOG[t.key] || {}).better !== 'down' }) : null);
      const big = h('div', { class: 'hm-ct-v num' }, valueOf(m));
      const foot = h('p', { class: 'hm-ct-f' }, [srcText(shownSource(m)), m.window && m.window.dates].filter(Boolean).join(' · '));
      const series = (m.series || []).map(p => ({ label: p.date, value: p.value }));
      let body = null;
      if (t.shape === 'spark') return metricCard({ ...m, label: title }, { spark: true, onOpen: () => this.openMetric(t.key) });
      if (t.shape === 'bars') body = series.length ? barsChart({ series, format: m.format, height: 120, title: title + ' by day' }) : notConnected('No daily numbers for this window');
      if (t.shape === 'line') body = series.length ? lineArea({ series, compare: m.compareSeries ? m.compareSeries.map(p => ({ label: p.date, value: p.value })) : null, format: m.format, height: 140, title, compareLabel: m.compare ? m.compare.window.dates : 'Compare' }) : notConnected('No daily numbers for this window');
      if (t.shape === 'split') body = m.breakdown && m.breakdown.kind === 'sum' ? splitBar({ rows: m.breakdown.rows.filter(r => !r.negative).map(r => ({ id: r.id, label: r.label, value: r.value })), format: m.format, label: title }) : notConnected('This data point has no split');
      return h('div', { class: 'hm-ct' }, headEl, big, body, foot);
    }, t.title || t.key);
  }

  /* ======================= the metric panel ======================= */
  async openMetric(key, { hour = null, day = null } = {}) {
    /* a tile opens the shared metric panel (pages/metric): the same panel on every page. An hour on the chart keeps
       Home's own hour view below. */
    if (hour == null && !day) {
      try { const mod = await import('../metric/index.js'); if (mod.openMetric(key, { brand: this.b, win: this.win, compare: this.opts.compare, model: this.opts.model })) return; } catch {}
    }
    const m = await this.metric(key);
    openPanel({ key, title: m.label, sub: day ? dayName(day) + (hour != null ? ', ' + hourLabel(hour) : '') : m.window ? m.window.label + ', ' + m.window.dates : '', source: srcText(day && day === this.today ? HD.liveSource() : shownSource(m)),
      tabs: [{ id: 'bars', label: 'Bars' }, { id: 'compare', label: 'Comparison' }, { id: 'breakdown', label: 'Breakdown' }, { id: 'orders', label: 'Orders' }],
      render: (body, { tab }) => {
        body.append(h('div', { class: 'hm-pv' }, h('b', { class: 'num' }, valueOf(m)), m.compare ? deltaChip({ change: m.compare.deltaPct, good: (CATALOG[key] || {}).better == null ? null : (CATALOG[key] || {}).better !== 'down', label: 'vs ' + m.compare.window.label }) : null,
          m.goal && m.goal.value != null ? h('span', { class: 'muted' }, m.goal.name) : null));
        const series = (m.series || []).map(p => ({ label: p.date, value: p.value }));
        if (tab === 'bars' && (day || (series.length < 2 && key === 'store_sales'))) {
          body.append(slot('chart', async () => {
            const d = await HD.dayHours(this.b, day || m.window.to);
            if (!d.sales) return notConnected(HD.cleanError(d.stateNote) || 'No hourly numbers for this day');
            const pts = d.sales.map((v, i) => ({ label: hourLabel(i), value: v })).filter(p => p.value != null);
            return h('div', null, hour != null && d.sales[hour] != null ? h('p', { class: 'hm-fn' }, `${hourLabel(hour)}: ${cents(d.sales[hour])} · ${srcText(d.source)}`) : null,
              barsChart({ series: pts, lit: hour != null && hour < pts.length ? hour : pts.length - 1, format: 'money', title: 'Store sales by hour', ticks: [0, 6, 12, 18].filter(i => d.sales[i] != null) }));
          }, 'sales by hour'));
          return;
        }
        if (tab === 'bars' && series.length < 2) { body.append(notConnected('A one day window has one bar. Pick a longer range for bars by day.')); return; }
        if (tab === 'bars') body.append(series.length ? barsChart({ series, format: m.format, goal: m.goal && m.goal.value != null && m.format === 'ratio' ? m.goal.value : null, goalLabel: m.goal ? m.goal.name : null, title: m.label + ' by day' }) : notConnected('No daily numbers for this window'));
        if (tab === 'compare') body.append(series.length && m.compareSeries ? lineArea({ series, compare: m.compareSeries.map(p => ({ label: p.date, value: p.value })), format: m.format, compareLabel: m.compare ? m.compare.window.dates : 'Compare', seriesLabel: m.window.dates, title: m.label }) : notConnected('Pick a compare period in the top bar to see this'));
        if (tab === 'breakdown') {
          const bd = m.breakdown;
          if (!bd) body.append(notConnected('No breakdown for this number'));
          else body.append(h('table', { class: 'hm-bd' }, h('tbody', null, bd.rows.map(r => h('tr', null, h('th', { scope: 'row' }, h('span', { class: 'hm-thi' }, logo(r.source && r.source.id, 14), (r.op ? r.op + ' ' : '') + r.label)), h('td', { class: 'num' }, (r.negative ? '-' : '') + fmtValue(r.value, r.format || m.format)), h('td', { class: 'muted' }, r.source ? r.source.name : '')))),
            h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, bd.kind === 'formula' ? '= ' + m.label : 'Total'), h('td', { class: 'num' }, valueOf(m)), h('td')))));
        }
        if (tab === 'orders') {
          if (!m.ordersRoute) { body.append(notConnected('The orders behind this number are not connected yet')); return; }
          body.append(slot('row', async () => {
            const o = await M.ordersBehind(m.ordersRoute);
            if (!o.orders.length) return h('p', { class: 'muted' }, o.note || 'No orders credited in this window.');
            return h('div', null, h('p', { class: 'muted' }, `${o.orders.length} orders${o.capped ? ', from the newest 300 touches' : ''} · ${srcText(o.source)}`),
              h('table', { class: 'hm-bd' }, h('tbody', null, o.orders.slice(0, 60).map(x => h('tr', null, h('th', { scope: 'row' }, x.date || ''), h('td', { class: 'num' }, cents(x.total)), h('td', { class: 'muted' }, x.isNew ? 'New customer' : 'Returning'))))));
          }, 'the orders'));
        }
      } });
  }

  /* ======================= the hero: sales by hour ======================= */
  hourlyBlock() {
    const box = h('section', { class: 'eb eb-hero eb-glow hm-hero' + (this.promo ? ' promo' : ''), 'aria-label': 'Sales by hour' }, h('div', { class: 'eb-glowfx', 'aria-hidden': 'true' }));
    const inner = h('div', { class: 'hm-hero-in' }, skeleton('chart'));
    box.append(inner);
    this.heroBox = box; this.heroInner = inner;
    /* the layout follows the width live (a rotated tablet, a resized window), not the width at first paint */
    try {
      const mq = matchMedia('(max-width: 767px)');
      const on = () => { if (!box.isConnected) { mq.removeEventListener('change', on); return; } this.drawHero({ quiet: true }); };
      mq.addEventListener('change', on);
    } catch {}
    this.drawHero();
    return h('div', { class: 'hb-blk' }, box);
  }
  setDay(d) {
    this.day = d;
    qSet({ day: d === this.win.to ? null : d, dw: d === this.win.to ? null : this.winKey });
    this.drawHero({ quiet: true });
  }
  async drawHero({ quiet = false } = {}) {
    const b = this.b, day = this.day, isToday = day === this.today, inner = this.heroInner, my = (this.heroRun = (this.heroRun || 0) + 1);
    const lastDay = addDays(day, -7);
    const cmpKind = this.opts.compare && this.opts.compare !== 'none' ? this.opts.compare : null;
    const cmpDay = HD.compareDay(day, cmpKind);
    const lines = settingNow('home:hourly:lines', { mer: true, last: true });
    const view = this.promo ? 'hour' : settingNow('home:hourly:view', 'hour');
    if (quiet) { inner.setAttribute('aria-busy', 'true'); inner.classList.add('hm-busy'); }
    let d, lw, cd, goal, be, spend, nc, cac, dm;
    try {
      [d, lw, cd, goal, be] = await Promise.all([HD.dayHours(b, day), HD.dayHours(b, lastDay), cmpDay && cmpDay !== lastDay ? HD.dayHours(b, cmpDay) : Promise.resolve(null),
        goalFor(b, 'store_mer', { date: day, from: day }), breakEvenFor(b, 'store_mer')]);
      if (cmpDay === lastDay) cd = lw;
      const w = this.dayWin(day), o = { compare: 'none', goal: false };
      [spend, nc, cac, dm] = await Promise.all([this.metric('ad_spend', w, o), this.metric('new_customers', w, o), this.metric('cac', w, o), this.metric('store_mer', w, o)]);
      this.dayFails = await this.spendFail(w);
    } catch (e) {
      if (my !== this.heroRun) return;
      inner.removeAttribute('aria-busy'); inner.classList.remove('hm-busy');
      inner.replaceChildren(errorState({ title: 'Could not load the day', text: HD.cleanError(e && e.message), onRetry: () => this.drawHero() }));
      return;
    }
    if (my !== this.heroRun) return;
    inner.removeAttribute('aria-busy'); inner.classList.remove('hm-busy');
    const storeOff = d.state === 'not_connected';
    this.storeName = d.source && d.source.name;
    if (!storeOff) this.noteSource(d.source && d.source.id, d.source && d.source.name, d.asOf, d.state);
    if (spend && spend.asOf) this.noteSource('mixed', 'Ad platforms', spend.asOf, spend.state);
    const phone = isPhone();

    /* left: the day, the one giant number, the change against the compare picker's day (same hours on today) */
    const prev = h('button', { type: 'button', class: 'hm-daybtn', 'aria-label': 'Previous day, ' + dayName(addDays(day, -1)) }, ic('chevron-left'));
    const next = h('button', { type: 'button', class: 'hm-daybtn', 'aria-label': isToday ? 'Next day (this is today)' : 'Next day, ' + dayName(addDays(day, 1)), disabled: isToday ? '' : null }, ic('chevron-right'));
    prev.addEventListener('click', () => this.setDay(addDays(day, -1)));
    next.addEventListener('click', () => { if (!isToday) this.setDay(addDays(day, 1)); });
    const through = isToday && d.now != null ? d.now : 24;
    /* today: the same completed hours (hourly read on both days); a closed day: the two days' store totals, so the
       number and its compare come from the same read (never Shopify's day against Triple Whale's hourly sum) */
    const same = !isToday && cd && d.total != null && cd.total != null ? { now: d.total, then: cd.total, hours: 24 }
      : cd && d.sales && cd.sales && d.total != null ? HD.sameHours(d.sales, cd.sales, through) : null;
    const asOfT = d.asOf ? timeIn(b.tz, d.asOf) : null;
    const rangeT = isToday ? `12 AM to ${asOfT || 'now'}` : 'Whole day';
    const cmpName = cmpDay ? (cmpKind === 'year' ? dayName(cmpDay) : isToday ? 'Yesterday' : dayName(cmpDay)) : null;
    const lastName = 'Last ' + HD.weekday(lastDay);
    const cmpLine = !cmpDay ? h('div', { class: 'hm-cmp muted' }, 'No compare picked')
      : same && same.then > 0
        ? h('div', { class: 'hm-cmp' }, deltaChip({ value: same.now, prev: same.then, label: 'vs ' + cmpName + (isToday ? ', same hours' : '') }),
          h('span', null, isToday ? `${cmpName} to ${hourLabel(same.hours)} ${cents(same.then)}` : `${cmpName} ${cents(same.then)}`))
        : h('div', { class: 'hm-cmp muted' }, d.sales && cd && cd.state === 'pending' ? `No hourly numbers stored for ${cmpName}` : '');
    const hero = storeOff ? h('div', { class: 'hero' }, h('span', { class: 'hero-l' }, 'Store sales'), notConnected('The store is not connected. Connect Shopify or Triple Whale in brand settings.'))
      : heroNumber({ value: d.total, format: 'money', label: isToday ? 'Store sales · live' : 'Store sales', live: isToday, sub: rangeT + ' · ' + srcText(d.source) });
    const off = v => (storeOff ? 'Not connected' : v);
    const statsEl = h('div', { class: 'hm-stats' },
      stat('Ad spend', this.dayFails.length ? 'Incomplete' : valueOf(spend), this.dayFails.length ? this.dayFails.join(' and ') + ' spend did not load' : null),
      stat('New customers', off(valueOf(nc))),
      stat('Cost per new customer', this.dayFails.length ? 'Incomplete' : off(valueOf(cac))),
      stat(lastName + ', full day', storeOff ? 'Not connected' : lw.total != null ? money(lw.total) : NONE));
    const chipsEl = h('div', { class: 'hm-chips' }, [storeOff ? null : d.source, spend && spend.source].filter(Boolean).map(s => {
      const c = h('span', { class: 'hm-chip', tabindex: s.note ? '0' : null }, logo(s.id, 14), s.name + (s === d.source && asOfT ? ' ' + asOfT : ''));
      if (s.note) tooltip(c, s.note);
      return c;
    }));
    /* a phone reads one number, one chart, then the rest (Mercury); a desktop keeps the numbers beside the chart */
    const left = h('div', { class: 'hm-hl' },
      h('div', { class: 'hm-dayrow' }, prev, h('b', { class: 'hm-day' }, isToday ? 'Today, ' + HD.monthDay(day) : dayName(day)), next),
      hero, cmpLine, phone ? null : statsEl, phone ? null : chipsEl);

    /* right: the chart. The running MER line is rebased so it ends on the day's Store MER (store sales over each
       platform's own spend); when that number is missing the line is Triple Whale's own hourly MER and says so. */
    const goalV = goal && goal.value != null && goal.measure === 'store_mer' ? +(+goal.value).toFixed(2) : null;
    const beV = be && be.value != null ? +(+be.value).toFixed(2) : null;
    const target = !this.dayFails.length && dm && dm.value != null ? dm.value : null;
    const rb = d.mer ? HD.rebaseMer(d.mer, target) : { mer: null, factor: null };
    const merName = rb.factor != null ? 'Store MER' : 'Triple Whale hourly MER';
    const merNow = HD.lastPoint(rb.mer);
    const right = h('div', { class: 'hm-hr' });
    const title = 'Sales by hour';
    const meta = storeOff ? `${isToday ? 'Today' : dayName(day)} · Sales: the store is not connected`
      : `${isToday ? 'Today' : dayName(day)}, ${rangeT} · Sales: ${srcText(d.source) || 'store'}${!d.mer ? '' : rb.factor != null ? ' · MER: Store MER, by the hour from Triple Whale' : ' · MER: Triple Whale sales over Triple Whale spend, by hour'}`;
    const shr = shareButton({ target: () => this.heroBox, title, range: dayName(day), source: meta, brand: b.name });
    const viewSeg = d.sales && !this.promo ? segmented([{ id: 'hour', label: 'By hour' }, { id: 'run', label: 'Running total' }], view, id => { saveSetting('home:hourly:view', id); this.drawHero({ quiet: true }); }, { label: 'Chart view', size: 'sm' }) : null;
    if (viewSeg) viewSeg.classList.add('no-export');
    right.append(h('header', { class: 'eb-h' }, h('div', { class: 'eb-t' }, h('h2', { class: 'eb-title' }, title), h('p', { class: 'eb-meta' }, phone && !storeOff ? `Sales: ${srcText(d.source)}${d.mer ? ' · MER: ' + (rb.factor != null ? 'Store MER' : 'Triple Whale') : ''}` : meta)), h('div', { class: 'eb-r' }, viewSeg, shr)));
    if (!d.sales) {
      right.append(h('div', { class: 'hm-nohours' }, ic(storeOff ? 'plug' : 'clock'), h('div', null, h('b', null, storeOff ? 'No store to read hourly sales from' : 'Hourly sales are not stored for this day'), h('p', { class: 'muted' }, storeOff ? 'Hourly sales come from the store read.' : d.total != null ? `The day sold ${cents(d.total)} in total.` : 'Pick another day with the arrows.'))));
    } else if (view === 'run') {
      const ref = cd && cd.sales ? cd : lw;
      const refName = ref === cd ? cmpName : `${lastName}, ${HD.monthDay(lastDay)}`;
      const toPts = a => (a || []).map((v, i) => ({ label: hourLabel(i), value: v }));
      /* today: an estimate line for the hours still to come, at the reference day's shape (named as an estimate) */
      const est = isToday && ref && ref.sales ? M.runningEstimate(d.sales, ref.sales, d.now) : null;
      right.append(lineArea({ series: toPts(HD.cumulative(d.sales)), compare: ref && ref.sales ? toPts(HD.cumulative(ref.sales)) : null, format: 'money', height: phone ? 220 : 300, width: phone ? 420 : 920,
        extra: est ? [{ series: toPts(est), label: 'Estimate at ' + refName + '’s shape' }] : null,
        title: 'Store sales running total, ' + dayName(day), seriesLabel: isToday ? 'Today' : HD.weekday(day), compareLabel: refName }));
      right.append(h('p', { class: 'hm-fn' }, 'Running total of store sales by the end of each hour.' + (est ? ' The dotted line is an estimate: the hours still to come at ' + refName + '’s pace, scaled by how today runs against it so far.' : '')));
    } else {
      const c = hourlyChart({ hours: d.sales, lastWeek: lw.sales || null, mer: rb.mer, goal: goalV, breakEven: beV, now: isToday ? d.now : null, promo: this.promo,
        title: 'Sales by hour, ' + dayName(day), lastLabel: `${lastName}, ${HD.monthDay(lastDay)}`, dayLabel: isToday ? 'Today' : HD.weekday(day),
        showMer: lines.mer !== false, showLast: lines.last !== false, ...(phone ? { width: 420, pitch: 10, dot: 3.4 } : { width: 920, pitch: this.promo ? 13 : 12 }),
        onToggle: s => saveSetting('home:hourly:lines', s) });
      if (quiet) c.svg.classList.remove('enter');
      /* a click on an hour opens the panel on that hour */
      c.svg.style.cursor = 'pointer';
      c.svg.addEventListener('click', e => { const col = e.target.closest && e.target.closest('.hc-col'); if (col) this.openMetric('store_sales', { hour: +col.dataset.i, day }); });
      c.el.querySelector('.chwrap').addEventListener('keydown', e => { if (e.key !== 'Enter') return; const on = c.svg.querySelector('.hc-col.on'); if (on) this.openMetric('store_sales', { hour: +on.dataset.i, day }); });
      right.append(c.el);
      const foot = [merNow != null ? `${merName} at ${isToday ? 'Now' : 'the end of the day'} ${(+merNow).toFixed(2)}x` : null,
        rb.factor == null && d.mer ? 'Store MER is not ready for this day, so the line is Triple Whale’s own' : null,
        goal && goal.value != null && goal.rung === 'brand' ? goal.name : null,
        beV ? null : 'No break-even set'].filter(Boolean);
      if (foot.length) right.append(h('p', { class: 'hm-fn' }, foot.join(' · ')));
    }
    inner.replaceChildren(...[left, right, phone ? h('div', { class: 'hm-tail' }, statsEl, chipsEl) : null].filter(Boolean));
  }

  /* ======================= Store MER ======================= */
  merBlock() {
    const b = this.b, win = this.win;
    const el = block({ title: 'Store MER', range: win.label + ', ' + win.dates, source: 'Store sales / all ad spend', brand: b.name },
      slot('card', async () => {
        const w7 = windowFor(b, { preset: '7d' });
        const first = this.today.slice(0, 8) + '01';
        const wm = windowFor(b, { preset: 'custom', from: first, to: this.today });
        const [m, be, m7, mm, s0, s7, sm] = await Promise.all([this.metric('store_mer'), breakEvenFor(b, 'store_mer'), this.metric('store_mer', w7, { compare: 'none' }), this.metric('store_mer', wm, { compare: 'none', goal: false }),
          this.spendFail(), this.spendFail(w7), this.spendFail(wm)]);
        const merStat = (label, x, sp, sub) => {
          if (!sp.length) return stat(label, valueOf(x), sub);
          const n = h('div', { class: 'hm-stat warn', tabindex: '0' }, h('span', { class: 'hm-stat-l' }, label), h('b', { class: 'num muted' }, 'Incomplete'), h('small', null, ic('alert'), sp.join(' and ') + ' spend did not load'));
          tooltip(n, sp.join(' and ') + ' spend did not load for this window, so the MER would leave that spend out.');
          return n;
        };
        if (!HD.connected(b, 'shopify', 'triple_whale')) return h('div', { class: 'hm-mer' }, notConnected('The store is not connected, so there is no MER. Connect Shopify or Triple Whale in brand settings.'));
        const goal = m.goal && m.goal.value != null ? +(+m.goal.value).toFixed(2) : null;
        const beV = be && be.value != null ? +(+be.value).toFixed(2) : null;
        const status = HD.goalStatus(m.value, goal);
        const parts = m.breakdown && m.breakdown.rows || [];
        const top = h('div', { class: 'hm-mer-top' },
          s0.length ? h('div', { class: 'hm-big num muted' }, 'Incomplete') : h('div', { class: 'hm-big num' }, m.value != null ? (+m.value).toFixed(2) : NONE, m.value != null ? h('span', { class: 'u' }, 'x') : null),
          m.compare ? deltaChip({ change: m.compare.deltaPct, label: 'vs ' + m.compare.window.label }) : null,
          m.compare && m.compare.value != null ? h('span', { class: 'muted' }, m.compare.window.label + ' ' + ratio(m.compare.value)) : null);
        const max = Math.max(4, Math.ceil(Math.max(m.value || 0, goal || 0, beV || 0) * 1.25));
        if (m.value == null && !s0.length) return h('div', { class: 'hm-mer' }, notConnected(HD.cleanError(m.stateNote) || 'No MER for this window'), h('p', { class: 'hm-fn' }, m.goal ? m.goal.name : 'No goal set'));
        const kids = [top,
          s0.length ? notConnected(s0.join(' and ') + ' spend did not load, so there is no MER to draw') : m.value != null ? h('div', { class: 'hm-bulw' + (status === 'under' ? ' under' : '') }, bullet({ value: m.value, goal, breakEven: beV, max, label: 'Store MER' + (status === 'under' ? ', under goal' : ''), width: 420 }),
            status ? h('span', { class: 'hm-gs ' + status }, ic(status === 'under' ? 'arrow-down' : 'check'), status === 'under' ? 'Under goal' : 'At or above goal') : null) : notConnected(HD.cleanError(m.stateNote) || 'No MER for this window'),
          parts.length === 2 ? h('p', { class: 'hm-formula' }, `${money(parts[0].value)} store sales / ${money(parts[1].value)} ad spend`) : null,
          h('p', { class: 'hm-fn' }, m.goal ? m.goal.name : 'No goal set', beV ? ' · Break-even ' + beV + 'x from the sale plan' : '')];
        if (m.stateNote && m.state !== 'ok' && m.state !== 'partial_day') kids.push(h('p', { class: 'hm-fn warn' }, HD.cleanError(m.stateNote)));
        /* by day: the window's own days, or on a one-day window the last 7 days plus this day */
        let byDay = m.series && m.series.length > 1 ? m.series : null, byTitle = 'Store MER by day';
        if (!byDay && m7.series && m7.series.length && !s7.length) { byDay = [...m7.series.filter(p => p.date < win.from), ...(m.value != null && !s0.length ? [{ date: win.to, value: m.value }] : [])]; byTitle = 'Store MER by day, last 7 days and ' + (win.to === this.today ? 'today' : HD.monthDay(win.to)); }
        if (byDay && byDay.length > 1) kids.push(h('div', { class: 'hm-byday' }, h('span', { class: 'hm-stat-l' }, byTitle), barsChart({ series: byDay.map(p => ({ label: p.date, value: p.value })), format: 'ratio', goal, goalLabel: goal ? 'Goal ' + goal + 'x' : null, height: 92, title: byTitle })));
        kids.push(h('div', { class: 'hm-trio' }, merStat(win.label, m, s0), merStat('Last 7 days', m7, s7), merStat('Month to date', mm, sm, 'Today so far included')));
        return h('div', { class: 'hm-mer' }, ...kids);
      }, 'Store MER'));
    return h('div', { class: 'hb-blk' }, el);
  }

  /* ======================= month pace ======================= */
  paceBlock() {
    const b = this.b, today = this.today, first = today.slice(0, 8) + '01';
    const monthName = new Date(today + 'T12:00:00Z').toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
    const el = block({ title: monthName + ' pace', range: `${datesLabel(first, today)}, today so far included`, source: 'Store sales · Plan: the monthly plan', brand: b.name },
      slot('card', async () => {
        const wm = windowFor(b, { preset: 'custom', from: first, to: today });
        const w7 = windowFor(b, { preset: '7d' });
        const o = { compare: 'none', goal: false };
        const [sales, s7, spend, gS, gP] = await Promise.all([this.metric('store_sales', wm, { ...o, series: true }), this.metric('store_sales', w7, o), this.metric('ad_spend', wm, o),
          goalFor(b, 'sales', { date: today, from: first, preset: 'mtd' }), goalFor(b, 'spend', { date: today, from: first, preset: 'mtd' })]);
        const spendFails = await this.spendFail(wm);
        const plan = gS && gS.value != null ? gS.value : null;
        const p = HD.monthPace({ mtd: sales.value, plan, day: today, last7: s7.value });
        if (!p) return notConnected(sales.stateNote || 'No store sales for this month yet');
        /* one scale to the largest of plan, so far and the estimate: a month past its plan shows the fill passing the plan tick */
        const sc = HD.paceScale({ mtd: p.mtd, plan, paceToDate: p.paceToDate, projected: p.projected });
        const at = v => (v * 100).toFixed(1) + '%';
        const bar = sc ? h('div', { class: 'hm-pbar', role: 'img', 'aria-label': `${pct(p.share)} of the ${money(plan)} plan${sc.reached ? ', ' + money(sc.over) + ' over plan' : `; the plan through yesterday is ${money(p.paceToDate)}`}` },
          h('i', { class: 'f', style: { width: at(sc.fill) } }),
          h('i', { class: 'p', style: { left: at(sc.plan) } }),
          !sc.reached && sc.notch != null ? h('i', { class: 'n', style: { left: at(sc.notch) } }) : null,
          sc.proj != null ? h('i', { class: 'o', style: { left: at(sc.proj) } }) : null) : null;
        const legend = plan ? h('div', { class: 'ch-legend' }, h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw dot' }), h('span', null, 'So far')), h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw tick' }), h('span', null, 'Month plan')),
          sc && !sc.reached ? h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw goal' }), h('span', null, 'Plan through yesterday')) : null, p.projected != null ? h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw ring' }), h('span', null, 'At the last 7 days pace (estimate)')) : null) : null;
        const series = (sales.series || []).map(x => ({ label: x.date, value: x.value }));
        const left = h('div', { class: 'hm-pace-l' },
          h('span', { class: 'hm-stat-l' }, 'Month to date'),
          h('div', { class: 'hm-big grad num' }, money(p.mtd)),
          h('p', { class: 'hm-fn' }, plan ? h('b', null, pct(p.share)) : null, plan ? ` of the ${money(plan)} plan` : (gS ? gS.name : 'No goal set'), sc && sc.reached ? h('b', { class: 'hm-over' }, ` · +${money(sc.over)} over plan`) : null, plan ? ` · ${p.left} day${p.left === 1 ? '' : 's'} left after today` : ''),
          bar, legend);
        const chart = series.length > 1 ? h('div', { class: 'hm-pace-ch' }, h('div', { class: 'ch-legend' }, h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq', style: { background: 'var(--hm-bar)' } }), h('span', null, 'Store sales by day')), p.perDay ? h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw goal' }), h('span', null, 'Plan pace ' + fmtValue(p.perDay, 'money', { compact: true }) + ' a day')) : null),
          barsChart({ series, format: 'money', goal: p.perDay, goalLabel: p.perDay ? 'Plan pace' : null, height: 120, width: 640, title: 'Store sales by day this month' })) : null;
        const cells = h('div', { class: 'hm-quad' },
          stat('So far', money(p.mtd)),
          sc && sc.reached ? stat('Plan reached', '+' + money(sc.over), 'Over the ' + money(plan) + ' plan') : stat('Needed a day', p.need != null ? money(p.need) : NONE, p.left ? `For the ${p.left} day${p.left === 1 ? '' : 's'} after today` : 'Last day of the month'),
          stat('Last 7 days, a day', p.runRate != null ? money(p.runRate) : NONE),
          spendFails.length ? stat('Ad spend so far', 'Incomplete', spendFails.join(' and ') + ' spend did not load') : stat('Ad spend so far', valueOf(spend), gP && gP.value != null ? 'Plan ' + money(gP.value) : null));
        return h('div', { class: 'hm-pace' }, h('div', { class: 'hm-pace-top' }, left, chart), cells);
      }, 'month pace'));
    return h('div', { class: 'hb-blk' }, el);
  }

  /* ======================= spend and sales by source ======================= */
  sourcesBlock() {
    const b = this.b, win = this.win, model = this.model;
    const range = win.label + ', ' + win.dates;
    const holder = h('div', { class: 'hb-blk' });
    const src = `Spend: each platform · Credited sales: ${modelLabel(model.id, 'meta')} · Total: store sales`;
    const el = block({ title: 'Spend and sales by source', range, source: src, brand: b.name, flush: true,
      actions: [h('a', { class: 'hm-link', href: `#/brand/${encodeURIComponent(b.slug)}/ads/index` }, 'Open Ads', ic('chevron-right'))] },
      slot('row', async () => {
        const o = { compare: 'none', series: false, goal: false };
        const [spend, store, nc, credit, gMeta, gGoogle, gTt] = await Promise.all([this.metric('ad_spend', win, o), this.metric('store_sales', win, o), this.metric('new_customers', win, o),
          HD.creditBySource(b, win, model.send), goalFor(b, 'roas', { platform: 'meta' }), goalFor(b, 'roas', { platform: 'google' }), goalFor(b, 'roas', { platform: 'tiktok' })]);
        const GOAL = { meta: gMeta, google: gGoogle, tiktok: gTt };
        const gm = await goalFor(b, 'store_mer', { date: win.to, from: win.from, preset: win.preset }).catch(() => null);
        const merGoal = gm && gm.value != null && gm.measure === 'store_mer' ? +gm.value : null;
        const sFails = await this.spendFail(win);
        const spendRows = spend.breakdown ? spend.breakdown.rows.map(r => ({ id: r.id, label: r.label, value: r.value })) : [];
        const storeOff = !HD.connected(b, 'shopify', 'triple_whale') || store.state === 'not_connected';
        /* store sales are the website (metrics marks them "Website only"): Amazon marketplace sales sit outside the total */
        const amazonIn = store.includes && /amazon/i.test(store.includes) && !/only/i.test(store.includes);
        const t = HD.sourceRows({ spend: spendRows, credit: storeOff ? [] : credit.rows, store: storeOff ? null : store.value, newCustomers: storeOff ? null : nc.value, outside: amazonIn ? [] : ['amazon'] });
        if (!t.rows.length) return h('div', { class: 'hm-src-empty' }, notConnected(store.state === 'not_connected' ? 'No store and no ad platform to read yet. Connect them in brand settings.' : 'No spend and no credited sales in this window.'));
        const check = addsUp(t.rows.filter(r => !r.outside), { ...t.total, spend: r2s(t.rows.filter(r => !r.outside).reduce((a, r) => a + (r.spend || 0), 0)) }, ['sales']);
        const checkSpend = addsUp(t.rows, t.total, ['spend']);
        const spendOk = spend.value == null || Math.abs((t.total.spend || 0) - spend.value) < 0.02;
        const NOTE = { meta: 'Facebook and Instagram', google: 'Search and Shopping', tiktok: 'TikTok ads', amazon: 'Not in store sales', email: 'No ad spend', extra: 'Typed in settings', direct: null };
        const LOGO_ID = { direct: 'shopify', extra: 'app', email: 'klaviyo' };
        const colorId = id => (id === 'extra' || id === 'pinterest' || id === 'snapchat' ? 'other' : id);
        const roasCell = r => {
          if (r.roas == null) return '';
          const g = GOAL[r.id]; const gv = g && g.value != null && g.measure === 'roas' ? g.value : null;
          return roasWithGoal(r.roas, gv);
        };
        const PAGE = { meta: 'meta', google: 'google', tiktok: 'tiktok', amazon: 'amazon' };
        const nameCell = r => {
          const lab = platformLabel({ id: LOGO_ID[r.id] || r.id, name: r.label, note: NOTE[r.id] });
          return PAGE[r.id] ? h('a', { class: 'hm-srcname', href: `#/brand/${encodeURIComponent(b.slug)}/ads/${PAGE[r.id]}`, 'aria-label': `${r.label}, open its Ads page for the same dates` }, lab, ic('chevron-right')) : lab;
        };
        const rows = t.rows.map(r => ({ ...r, name: r.label }));
        const table = dataTable({ id: 'home.sources', label: 'Spend and sales by source', chooser: false, views: false, rowHeight: 'roomy',
          columns: [
            { id: 'name', label: 'Source', pinned: true, format: 'text', cell: r => (r.id === 'total' ? 'Total' : nameCell(r)) },
            { id: 'spend', label: 'Spend', format: 'money' },
            { id: 'spendShare', label: 'Share of spend', format: 'pct', cell: r => (r.spendShare == null ? '' : shareCell(r.spendShare, r.id === 'total' ? null : colorId(r.id))) },
            { id: 'sales', label: model.id === 'platform' ? 'Platform says' : 'Credited sales', format: 'money_precise' },
            { id: 'salesShare', label: 'Share of sales', format: 'pct', cell: r => (r.salesShare == null ? '' : shareCell(r.salesShare, r.remainder ? 'direct' : colorId(r.id))) },
            ...(model.id === 'platform' ? [] : [{ id: 'platform', label: 'Platform says', format: 'money', cell: r => (r.platform != null ? h('span', { class: 'num muted' }, money(r.platform)) : '') }]),
            { id: 'roas', label: 'ROAS / goal', format: 'ratio', cell: r => (r.remainder || r.id === 'total' ? (r.id === 'total' && t.total.mer != null ? roasWithGoal(t.total.mer, merGoal, 'MER') : '') : roasCell(r)) },
            { id: 'nc', label: 'New customers', format: 'count' },
            { id: 'cpn', label: 'Cost per new', format: 'money_precise' },
          ],
          rows, total: { id: 'total', name: 'Total', label: 'Total', spend: t.total.spend, spendShare: t.total.spend ? 1 : null, sales: t.total.sales, salesShare: t.total.sales ? 1 : null, nc: t.total.nc, cpn: t.total.cpn } });
        const barRows = (field, list) => list.filter(r => r[field] > 0).map(r => ({ id: r.remainder ? 'direct' : colorId(r.id), label: r.label, value: r[field] }));
        const bars = h('div', { class: 'hm-srcbars' },
          h('div', { class: 'hm-srcbar' }, h('span', { class: 'hm-stat-l' }, 'Ad spend'), splitBar({ rows: barRows('spend', t.rows), format: 'money', label: 'Ad spend by source', legend: false }), h('b', { class: 'num' }, money(t.total.spend))),
          storeOff ? h('div', { class: 'hm-srcbar' }, h('span', { class: 'hm-stat-l' }, 'Store sales'), h('span', { class: 'hm-off' }, ic('plug'), 'Not connected', h('a', { class: 'hm-conn', href: '#/settings/connections' }, 'Connect')))
            : h('div', { class: 'hm-srcbar' }, h('span', { class: 'hm-stat-l' }, 'Store sales'), splitBar({ rows: barRows('sales', t.rows.filter(r => !r.outside)), format: 'money', label: 'Store sales by source', legend: false }), h('b', { class: 'num' }, t.total.sales != null ? cents(t.total.sales) : store.state === 'error' ? 'Could not load' : 'Not synced yet')));
        const legend = h('div', { class: 'ch-legend src-legend' }, t.rows.filter(r => r.spend > 0 || r.sales > 0).map(r => h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq', style: { background: sourceColor(r.remainder ? 'direct' : colorId(r.id)) }, 'aria-hidden': 'true' }), h('span', null, r.remainder ? 'Direct, organic' : r.label))));
        const notes = [];
        if (check.ok && checkSpend.ok && spendOk && t.total.sales != null && !t.over) notes.push(h('span', { class: 'hm-ok' }, ic('check'), 'Adds up: spend to ad spend, sales to store sales'));
        if (t.over) notes.push(h('span', { class: 'hm-warn' }, `Platforms claim ${money(t.credited)}, the store sold ${money(t.total.sales)}: ${money(t.over)} is claimed by more than one platform`));
        if (!spendOk) notes.push(h('span', { class: 'hm-warn' }, `Spend rows ${money(t.total.spend)} do not match ad spend ${money(spend.value)}`));
        if (t.rows.some(r => r.outside && r.sales > 0)) notes.push(h('span', { class: 'muted' }, 'Amazon sales are not in store sales, so they sit outside the total'));
        if (credit.pending && HD.connected(b, 'triple_whale')) notes.push(h('span', { class: 'muted' }, 'Credited sales so far: Triple Whale is still crediting today'));
        if (sFails.length) notes.push(h('span', { class: 'hm-warn' }, `${sFails.join(' and ')} spend did not load: the spend column leaves it out`));
        else if (spend.stateNote && spend.state !== 'partial_day') notes.push(h('span', { class: 'muted' }, HD.cleanError(spend.stateNote)));
        if (store.state === 'error') notes.push(h('span', { class: 'hm-warn' }, 'Store sales could not load, so there is no remainder row'));
        [spend, store].forEach(m => m.source && this.noteSource(m.source.id === 'mixed' ? 'mixed' : m.source.id, m.source.id === 'mixed' ? 'Ad platforms' : m.source.name, m.asOf, m.state));
        /* phone: one list, sales big on the right */
        const list = h('ul', { class: 'hm-srclist' }, [...t.rows.map(r => h('li', null, logo(LOGO_ID[r.id] || r.id, 22), h('div', { class: 'hm-sl-n' }, h('b', null, r.label), h('small', null, r.spend != null ? `${money(r.spend)} spend${r.roas != null ? ' · ' + ratio(r.roas) : ''}` : NOTE[r.id] || '')),
          h('div', { class: 'hm-sl-v' }, h('b', { class: 'num' }, r.sales != null ? cents(r.sales) : NONE), h('small', { class: 'num' }, r.salesShare != null ? pct(r.salesShare, { digits: 1 }) : '')))),
          h('li', { class: 'tot' }, h('span'), h('div', { class: 'hm-sl-n' }, h('b', null, 'Total'), check.ok && !t.over ? h('small', { class: 'hm-ok' }, ic('check'), 'Adds up') : null), h('div', { class: 'hm-sl-v' }, h('b', { class: 'num' }, cents(t.total.sales)), h('small', { class: 'num' }, `${money(t.total.spend)} spend${t.total.mer != null ? ' · ' + ratio(t.total.mer) + ' MER' : ''}`)))]);
        return h('div', { class: 'hm-src' }, h('div', { class: 'hm-src-top' }, bars, legend), h('div', { class: 'hm-src-desk' }, table.el), list, notes.length ? h('div', { class: 'hm-src-notes' }, notes) : null);
      }, 'the sources'));
    holder.append(el);
    return holder;
  }

  /* ======================= top ads ======================= */
  adsBlock() {
    const b = this.b, model = this.model;
    const holder = h('div', { class: 'hb-blk' });
    const body = h('div');
    const el = block({ title: 'Top ads', range: this.win.label + ', ' + this.win.dates, source: 'Spend: Meta · Sales: ' + modelLabel(model.id, 'meta'), brand: b.name,
      actions: [h('a', { class: 'hm-link', href: `#/brand/${encodeURIComponent(b.slug)}/creative/index` }, 'All ads', ic('chevron-right'))] }, body);
    body.append(slot('row', async () => {
      if (!HD.connected(b, 'meta')) return notConnected('Meta is not connected');
      let win = this.win, fell = false;
      const metaSpend = w => this.metric('meta_spend', w, { compare: 'none', breakdown: false, series: false, goal: false }).then(m => m.value, () => null);
      let list = await M.ads(b, win, { model: model.id });
      let rd = await HD.creativeRead(b, win, model.send);
      if (!rd.ok) throw new Error(rd.error || 'The ads read did not answer');
      let decision = HD.adsDecision({ list, partial: win.partial, metaSpend: await metaSpend(win) });
      if (decision === 'fallback') {
        const w7 = windowFor(b, { preset: '7d' });
        const l7 = await M.ads(b, w7, { model: model.id });
        const r7 = await HD.creativeRead(b, w7, model.send);
        /* the 7 day read failed: say so plainly and keep today's list (spend only) rather than an error box */
        if (!r7.ok) {
          const today = list.filter(a => a.spend > 0);
          const note = h('p', { class: 'hm-fn warn' }, `Today's ads are not credited yet, and the last 7 days could not be read here (${HD.cleanError(r7.error).replace(/\.$/, '').toLowerCase()}).`);
          if (!today.length) return note;
          list = today; decision = 'ok'; this._adsNote = note;
        } else { win = w7; fell = true; list = l7; decision = HD.adsDecision({ list, partial: false, metaSpend: await metaSpend(win) }); }
      }
      list = list.filter(a => a.spend > 0).sort((x, y) => (y.revenue || 0) - (x.revenue || 0) || (y.spend || 0) - (x.spend || 0));
      if (fell) el.querySelector('.eb-meta').textContent = `Last 7 days, ${win.dates}. Today's ads are not credited yet · Spend: Meta · Sales: ${modelLabel(model.id, 'meta')}`;
      if (decision === 'empty_read') return notConnected('Meta spent in this window, but the ads read came back empty. The ads list is not ready yet.');
      if (!list.length) return h('p', { class: 'muted hm-empty' }, 'No Meta ad spent in this window.');
      const g = await goalFor(b, 'roas', { platform: 'meta' });
      const gv = g && g.value != null && g.measure === 'roas' ? g.value : null;
      let top = list.slice(0, 5);
      /* thumbnails from the ad creative read (GET); an ad without one keeps the format icon */
      const cre = await M.adCreatives(top.map(a => a.id)).catch(() => new Map());
      if (cre.size) top = top.map(a => (cre.has(a.id) && cre.get(a.id).thumb ? { ...a, thumb: cre.get(a.id).thumb } : a));
      const sum = k => top.reduce((t, a) => t + (a[k] || 0), 0);
      const thumb = a => h('span', { class: 'hm-th' }, a.thumb ? h('img', { src: a.thumb, alt: '', loading: 'lazy' }) : ic(a.mediaType === 'video' ? 'video' : 'image'));
      const row = a => h('tr', null,
        h('th', { scope: 'row' }, h('span', { class: 'hm-ad' }, thumb(a), h('span', { class: 'hm-ad-n' }, h('b', null, a.name || 'Ad'), h('small', null, logo('meta', 12), ' ', a.adsetName || a.campaign || '')))),
        h('td', { class: 'num' }, money(a.spend)), h('td', { class: 'num' }, a.revenue != null ? money(a.revenue) : NONE),
        h('td', { class: 'num' }, a.roas != null ? roasWithGoal(a.roas, gv) : ''),
        h('td', { class: 'num' }, a.purchases != null ? String(a.purchases) : ''));
      const tbl = h('table', { class: 'hm-tbl' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Ad'), h('th', { scope: 'col', class: 'num' }, 'Spend'), h('th', { scope: 'col', class: 'num' }, 'Sales'), h('th', { scope: 'col', class: 'num' }, 'ROAS / goal'), h('th', { scope: 'col', class: 'num' }, 'Orders'))),
        h('tbody', null, top.map(row)),
        h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, `Top ${top.length} of ${list.length} ads with spend`), h('td', { class: 'num' }, money(sum('spend'))), h('td', { class: 'num' }, money(sum('revenue'))), h('td', { class: 'num' }, sum('spend') ? ratio(sum('revenue') / sum('spend')) : ''), h('td', { class: 'num' }, String(sum('purchases'))))));
      const note = this._adsNote; this._adsNote = null;
      return h('div', null, h('div', { class: 'hm-scroll' }, tbl), note);
    }, 'top ads'));
    holder.append(el);
    return holder;
  }

  /* ======================= changes ======================= */
  changesBlock(size = 'l') {
    const b = this.b, win = this.win;
    const holder = h('div', { class: 'hb-blk' });
    const body = h('div');
    const el = block({ title: 'Changes', range: win.label + ', ' + win.dates, source: 'The change log: Meta and every change made in the app', brand: b.name,
      actions: [h('a', { class: 'hm-link', href: `#/brand/${encodeURIComponent(b.slug)}/changes/index` }, 'All changes', ic('chevron-right'))] }, body);
    body.append(slot('row', async () => {
      const c = await M.changes(b, win);
      if (c.state === 'error') throw new Error(c.stateNote || 'The change log did not answer');
      const all = c.rows.filter(r => r.category !== 'billing');
      const billing = c.rows.length - all.length;
      /* the app's row and Meta's echo of it are one change; Meta's status echoes ("Pending Process") are not changes */
      const { rows, echoes } = HD.foldChanges(all);
      const cap = size === 'wide' ? 5 : 4;
      const multi = win.from !== win.to;
      el.querySelector('.eb-meta').textContent = `${win.label}, ${win.dates} · ${rows.length} change${rows.length === 1 ? '' : 's'}${echoes ? `, ${echoes} echo${echoes === 1 ? '' : 'es'} folded in` : ''} · The change log`;
      if (!rows.length) return h('p', { class: 'muted hm-empty' }, 'No changes in this window.' + (billing ? ` ${billing} billing rows are in All changes.` : ''));
      const undo = () => { const bt = h('button', { type: 'button', class: 'hm-undo no-export', 'aria-label': 'Undo opens in the live app' }, ic('undo'), 'Undo'); bt.addEventListener('click', () => toast('Undo opens in the live app. This preview only reads.')); tooltip(bt, 'Opens in the live app'); return bt; };
      const list = h('ul', { class: 'hm-ch' }, rows.slice(0, cap).map(r => h('li', null,
        h('span', { class: 'hm-ch-t num' }, (multi ? HD.monthDay(localDate(b.tz, Date.parse(r.at))) + ' ' : '') + timeIn(b.tz, r.at)),
        logo(HD.changePlatform(r), 18),
        h('div', { class: 'hm-ch-b' }, h('b', null, r.summary || r.category || 'Change'), h('small', null, [r.actor, r.objectType && r.objectType.toLowerCase() !== 'account' ? r.objectName : null, r.echoes ? `${r.echoes + 1} log rows` : null].filter(Boolean).join(' · '))),
        r.manual ? undo() : h('span'))));
      return h('div', null, list, rows.length > cap ? h('p', { class: 'hm-fn' }, `${rows.length - cap} more in All changes`) : null, c.capped ? h('p', { class: 'hm-fn warn' }, 'The change log holds more rows than one read brings back.') : null);
    }, 'the changes'));
    holder.append(el);
    return holder;
  }

  /* ======================= coming up ======================= */
  comingBlock() {
    const b = this.b, today = this.today;
    const holder = h('div', { class: 'hb-blk' });
    const el = block({ title: 'Coming up', range: `${datesLabel(addDays(today, 1), addDays(today, 14))}`, source: 'The sale plan and scheduled changes', brand: b.name,
      actions: [h('a', { class: 'hm-link', href: `#/brand/${encodeURIComponent(b.slug)}/plan/index` }, 'Plan', ic('chevron-right'))] },
      slot('row', async () => {
        const s = await HD.seasonOf(b);
        if (s.state === 'error') throw new Error('The sale plan did not answer');
        const list = HD.upcoming({ phases: s.phases, scheduled: s.scheduled, sale: s.sale, today, tz: b.tz });
        if (!list.length) return h('p', { class: 'muted hm-empty' }, 'Nothing scheduled in the next 14 days.');
        return h('ul', { class: 'hm-up' }, list.map(x => h('li', null,
          h('span', { class: 'hm-up-d' + (x.kind === 'sale' ? ' sale' : '') }, h('small', null, HD.weekday(x.date).toUpperCase()), h('b', { class: 'num' }, String(+x.date.slice(8, 10)))),
          h('div', { class: 'hm-up-b' }, h('b', null, x.title), h('small', null, [HD.longWeekday(x.date) + ', ' + HD.monthDay(x.date), x.at ? timeIn(b.tz, x.at) : null, x.sub].filter(Boolean).join(' · '))))));
      }, 'coming up'));
    holder.append(el);
    return holder;
  }
}
