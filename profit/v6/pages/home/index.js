/* Home (brand). Mockup D, Ember Night, on live data: the live day hero (one giant number, the hourly bar
   chart with the running MER and last week's same day, any day by the arrows), Store MER against goal, month pace,
   spend and sales by source that add up, KPI tiles, top ads, changes and what is coming up. Every block is a tile in
   the kit tile grid (move, resize, add, remove, custom tiles; saved per person and brand). A metric tile opens the
   metric panel (?panel=<key>). Read only: nothing here sends anything; Undo is visual and says where it lives.
   Numbers come from metrics.js, plus pages/home/homedata.js (local helper, listed to move into metrics.js). */

import { h, ic, svgNode, addStyles, tooltip, toast, dataTable, segmented,
  bigNumber, numText, grainFor, grainLabel, bucketize, bucketRatio, bucketLabel, bucketStart, stepPoint, grainChart, straightLine, dayTag, lastLoadedChart, grainToggle, srcIcon } from '../../kit.js';
import { lineArea, barsChart, spark, sparkFit, pointName } from '../../kit/ember.js';
import { stackBar, barList } from '../../kit/bar.js';
import { columnFormatter } from '../../kit/number.js';
import { salesByChannel } from '../../kit/channels.js';
import { monthPlan, monthPaceRows } from '../../kit/monthpace.js';
import { showChart } from '../../kit/registry.js';
import { drawer, popover } from '../../kit/overlay.js';
import { isV7 } from '../../look.js';
import { playThumb } from '../../kit/admedia.js';
import { timeline } from './charts.js';
import { bucketTick } from '../../kit/grain.js';
import { block, heroNumber, deltaChip, platformLabel, notConnected, clientView } from '../../kit/blocks.js';
import { tileGrid } from '../../kit/tiles.js';
import { kpiTile, changeChip } from '../../kit/tile.js';
import { openPanel, openFromAddress } from '../../kit/panel.js';
import { shareButton } from '../../kit/share.js';
import { queryNow } from '../../kit/query.js';
import { addsUp, layoutKey, saveLayout } from '../../kit/layout.js';
import { skeleton, errorState, empty } from '../../kit/states.js';
import { fmtValue, pct, datesLabel, relativeTime } from '../../fmt.js';
import { settingNow, saveSetting, resetCache, isSample } from '../../data.js';
import { modelOf, modelLabel } from '../../sources.js';
import { windowFor, localDate, addDays, setChoice, stepRange } from '../../window.js';
import { goalFor, breakEvenFor } from '../../goals.js';
import { CATALOG, PROFIT_CATALOG } from '../../defs.js';
import { sourceName } from '../../icons.js';
import * as M from '../../metrics.js';
import { session } from '../../session.js';
import * as HD from './homedata.js';
import { HOME_CSS } from './style.js';
import { salesSplit7, spendRank7, paceChart7, adsRank7, fold } from './blocks7.js';
import { NET_KEY, v7Defaults, seedStep, seededKey, netProfitView, costsHref } from './netprofit.js';
import { profitFor } from '../plan/reads.js';
import { isClientView, linkFor } from '../plan/model.js';

/* one number rule (kit/number.js): $1,000 and up without cents, under $1,000 with cents, ratios 2 decimals */
const money = v => numText(v, 'money');
const cents = v => numText(v, 'money');
const ratio = v => numText(v, 'ratio');
const NONE = 'No data';
const RULED = ['money', 'money_precise', 'ratio'];
const shownNum = (v, f, cur) => (RULED.includes(f) ? numText(v, f, { cur }) : fmtValue(v, f, { cur }));
/** The window as words: a custom range has its dates as its label, so it is said once. */
const winText = w => (!w ? '' : !w.label || w.label === w.dates ? w.dates || '' : w.label + ', ' + w.dates);
/** A goal's name with every ratio at 2 decimals ("MER goal 2.5x" reads "MER goal 2.50x"), the one number rule.
    goals.js goalText strips the zeros; this keeps Home's copy right until it is fixed there. */
const goalName = s => String(s || '').replace(/(\d+(?:\.\d+)?)x\b/g, (m, n) => numText(+n, 'ratio'));
/** A number that would leave a platform's spend out: the word at the stat size with the warning chip, never a
    headline-size "Incomplete". */
function incomplete(fails, what = 'spend did not load') {
  const n = h('div', { class: 'hm-inc', tabindex: '0', role: 'note' }, h('span', { class: 'hm-inc-chip' }, ic('alert'), 'Incomplete'), h('small', null, fails.join(' and ') + ' ' + what));
  tooltip(n, fails.join(' and ') + ' spend did not load for this window, so the number would leave that spend out.');
  return n;
}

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
/* review.json Home decisions (kit/registry.js ids): every block names its chart id, and a block whose chart is cut or
   has no source is never drawn on a live page (showChart). Cut: Tiles on one day, Store MER against goal, Store
   sales by day, Store sales by week (the main Store sales chart follows the picker grain). */
const BLOCKS = [
  { key: 'blk_hourly', label: 'Store sales', group: 'Blocks', chart: 'home-store-sales' },
  { key: 'blk_pace', label: 'Month pace', group: 'Blocks', chart: 'home-month-pace' },
  { key: 'blk_mer', label: 'Store MER', group: 'Blocks', chart: 'home-store-mer' },
  { key: 'blk_sources', label: 'Sales by channel', group: 'Blocks', chart: 'home-sales-by-channel' },
  { key: 'blk_ads', label: 'Top ads', group: 'Blocks' },
  { key: 'blk_spendsrc', label: 'Ad spend', group: 'Blocks', chart: 'home-ad-spend' },
  { key: 'blk_newcust', label: 'New customers', group: 'Blocks' },
  { key: 'blk_changes', label: 'Changes', group: 'Blocks', chart: 'home-changes' },
  { key: 'blk_coming', label: 'Coming up', group: 'Blocks', chart: 'home-coming-up' },
];
const CHART_OF = Object.fromEntries(BLOCKS.filter(b => b.chart).map(b => [b.key, b.chart]));
const GROUP = { store_sales: 'Store', orders: 'Store', new_customers: 'Store', aov: 'Store', ad_spend: 'Blended', store_mer: 'Blended', new_customer_mer: 'Blended', cac: 'Blended' };
const METRIC_KEYS = ['store_sales', 'orders', 'new_customers', 'aov', 'ad_spend', 'store_mer', 'new_customer_mer', 'cac',
  'meta_spend', 'meta_sales', 'meta_roas', 'meta_cpa', 'google_spend', 'google_sales', 'google_roas', 'google_cpa', 'tiktok_spend'];
const CATALOG_LIST = [...BLOCKS, ...METRIC_KEYS.map(k => ({ key: k, label: (CATALOG[k] || {}).label || k, group: GROUP[k] || (/^meta/.test(k) ? 'Meta' : /^google/.test(k) ? 'Google' : 'TikTok') }))];
/* v7 only: the Net profit tile (pages/home/netprofit.js). The old look's keys, catalog and default layout stay as they are. */
const keysNow = () => (isV7() ? [...METRIC_KEYS, NET_KEY] : METRIC_KEYS);
const catalogNow = () => (isV7() ? [...CATALOG_LIST, { key: NET_KEY, label: PROFIT_CATALOG.net_profit.label, group: 'Store' }] : CATALOG_LIST);
const defaultsNow = () => (isV7() ? v7Defaults(DEFAULTS) : DEFAULTS);
/* Summary (one tile set): Store sales, Orders, Ad spend, Store MER, New customer MER, Cost per new customer */
export const SUMMARY_KEYS = ['store_sales', 'orders', 'ad_spend', 'store_mer', 'new_customer_mer', 'cac'];
export const DEFAULTS = { items: [
  { key: 'blk_hourly', size: 'wide' },
  ...SUMMARY_KEYS.map(key => ({ key, size: 's' })),
  { key: 'blk_spendsrc', size: 'l' },
  { key: 'blk_mer', size: 'l' }, { key: 'blk_pace', size: 'l' },
  { key: 'blk_sources', size: 'wide' },
  { key: 'blk_ads', size: 'l' }, { key: 'blk_newcust', size: 'l' },
  { key: 'blk_changes', size: 'l' }, { key: 'blk_coming', size: 'l' },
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
const timeIn = (tz, at) => { try { return new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz }); } catch { return ''; } };
const hourLabel = n => (n === 0 ? '12 AM' : n < 12 ? n + ' AM' : n === 12 ? '12 PM' : (n - 12) + ' PM');
const dayName = d => HD.weekday(d) + ', ' + HD.monthDay(d);
const stat = (label, value, sub) => (value === 'Not connected'
  ? h('div', { class: 'hm-stat off' }, h('span', { class: 'hm-stat-l' }, label), h('span', { class: 'hm-off' }, ic('plug'), 'Not connected', h('a', { class: 'hm-conn', href: '#/settings/connections' }, 'Connect')))
  : h('div', { class: 'hm-stat' }, h('span', { class: 'hm-stat-l' }, label), h('b', { class: 'num' }, value), sub ? h('small', null, sub) : null));
const valueOf = m => (m && m.value != null ? shownNum(m.value, m.format, m.currency) : m && m.state === 'not_connected' ? 'Not connected' : NONE);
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
/** 'Online store only' / 'Online store plus Amazon': the brand's MER channels in words. */
export const merChannelWords = (cur = []) => {
  const NAMES = { amazon: 'Amazon', tiktok_shop: 'TikTok Shop' };
  const add = (cur || []).map(x => NAMES[x]).filter(Boolean);
  return add.length ? 'Online store plus ' + add.join(' and ') : 'Online store only';
};
const STORE_DEP = ['store_sales', 'orders', 'new_customers', 'aov', 'store_mer', 'new_customer_mer', 'cac'];
const SPEND_KEYS = ['ad_spend', 'store_mer', 'new_customer_mer', 'cac'];
const RATE_KEYS = ['aov', 'store_mer', 'new_customer_mer', 'cac'];
const r2s = n => Math.round(n * 100) / 100;
/** The hero number fits its panel: the font is capped by the panel width over the number's length (CSS container
    units), so a 7 or 8 figure month never runs past the divider into the chart. */
function fitHero(hero, v) {
  if (!hero || v == null) return;
  const n = money(v).length;
  hero.style.setProperty('--hm-k', (1 / (0.6 * Math.max(4, n))).toFixed(4));
}
const isPhone = () => { try { return matchMedia('(max-width: 767px)').matches; } catch { return false; } };

export default {
  title: 'Home',
  controls: ['range', 'compare', 'attribution', 'scope', 'mode'],
  async load(ctx) {
    if (!ctx.brand) return { brand: null };
    /* the brand's "Sales channels that count in MER" (Brand settings), read before the page draws so every tile and
       label that says which sales count (v7 merWord, scope) reads the brand's setting, never a person's */
    const merChannels = await M.merChannelsFor(ctx.brand).catch(() => []);
    return { brand: ctx.brand, today: localDate(ctx.brand.tz), merChannels };
  },
  render(root, ctx, data) {
    addStyles('home-v6', HOME_CSS);
    if (!data.brand) {
      root.append(empty({ title: 'Home is per brand', text: 'Pick a brand in the switcher at the top to see its day.', icon: 'home' }));
      ctx.setHead({ title: 'Home' });
      return;
    }
    if (isV7()) { import('./v7.js').then(V => new V.Home7(root, ctx, data).draw()); return; }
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
  /** Fix 7: when a window's spend did not load, the newest single day (back 7 from the window's end) whose spend and
      metric did load: { date, m } or null. A card then draws that day with a small note, never a sentence. */
  async lastWhole(key, win = this.win, opts = {}) {
    for (let i = 0; i < 8; i++) {
      const d = addDays(win.to, -i);
      const w = this.dayWin(d);
      const [f, m] = await Promise.all([this.spendFail(w), this.metric(key, w, { compare: 'none', goal: false, ...opts }).catch(() => null)]);
      if (!f.length && m && m.value != null && m.state !== 'error') return { date: d, m };
    }
    return null;
  }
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
      actions: [isV7() ? this.pageMenu() : null, shareButton({ page: true, title: 'Home', range: this.win.dates, source: 'Store: ' + (this.storeName || 'Shopify') + ' · Spend: each platform · Sales: ' + modelLabel(this.model.id, 'meta'), brand: this.b.name, target: () => page })] });
  }

  /** v7: the page settings, like Triple Whale's page menu: which sales count in MER (read only here: it is the brand's
      setting in Brand settings, Cole 12-07, so every person sees the same Store MER) and the way to the brand's costs. */
  pageMenu() {
    const b = h('button', { type: 'button', class: 'rbtn hm-pm', 'aria-label': 'Page settings', 'aria-haspopup': 'dialog' }, ic('more'));
    tooltip(b, 'Page settings');
    b.addEventListener('click', () => {
      const cur = M.includeChannels(this.b);
      const words = merChannelWords(cur);
      const goals = h('a', { class: 'hm-pm-link', href: `#/brand/${encodeURIComponent(this.b.slug)}/settings/index?s=goals` }, ic('edit'), h('span', null, words), h('small', null, 'Set for the brand in Brand settings'));
      goals.addEventListener('click', () => pop.close(true));
      const costs = h('a', { class: 'hm-pm-link', href: `#/brand/${encodeURIComponent(this.b.slug)}/settings/index?s=costs` }, ic('edit'), h('span', null, 'Edit costs'), h('small', null, 'Product costs, shipping and fixed costs'));
      costs.addEventListener('click', () => pop.close(true));
      const body = h('div', { class: 'menu-list hm-pm-list', role: 'dialog', 'aria-label': 'Page settings' },
        h('div', { class: 'menu-h' }, 'Sales that count in MER'), goals,
        h('div', { class: 'menu-h' }, 'Costs'), costs);
      const pop = popover(b, body, { placement: 'bottom-end', label: 'Page settings', sheetOnPhone: true });
    });
    return b;
  }

  draw() {
    const page = h('div', { class: 'hm' + (this.promo ? ' promo' : '') }, h('div', { class: 'ember-bleed', 'aria-hidden': 'true' }));
    this.root.append(page);
    this.head();
    /* v7: Pins, like Triple Whale. Pin any number from its tile (hover, the pin); pinned numbers sit in one row on top.
       Saved per person and brand. */
    const v7 = isV7();
    const pinKey = 'pins:' + this.b.id;
    const pinned = () => { const v = settingNow(pinKey, null); return Array.isArray(v) ? v.filter(k => keysNow().includes(k)) : []; };
    const pinsBox = v7 ? h('section', { class: 'hm-pins', 'aria-label': 'Pins' }) : null;
    const drawPins = () => {
      if (!pinsBox) return;
      const keys = pinned();
      pinsBox.hidden = !keys.length;
      pinsBox.replaceChildren(...(keys.length ? [h('header', { class: 'hm-pins-h' }, ic('pin'), h('h2', null, 'Pins')),
        h('div', { class: 'hm-pins-g' }, keys.map(k => {
          const t = h('div', { class: 'tile sz-s t-open hm-pin', tabindex: '0', role: 'button', 'aria-label': 'Open ' + ((CATALOG[k] || PROFIT_CATALOG[k] || {}).label || k) }, this.metricTile(k, 's'));
          t.addEventListener('click', e => { if (e.target.closest('button, a')) return; this.openMetric(k); });
          t.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === t) this.openMetric(k); });
          return t;
        }))] : []));
    };
    const pins = v7 ? { can: t => keysNow().includes(t.key) && !t.custom, isOn: t => pinned().includes(t.key),
      toggle: t => { const k = pinned(); const on = !k.includes(t.key); saveSetting(pinKey, on ? [...k, t.key] : k.filter(x => x !== t.key)); drawPins(); return on; } } : null;
    if (pinsBox) { page.append(pinsBox); drawPins(); }
    if (v7) this.seedNetProfit();
    /* keep: the old look saves the one shared layout without dropping the new look's Net profit tile */
    const grid = tileGrid({ id: 'home', brandId: this.b.id, catalog: catalogNow(), defaults: defaultsNow(), pins, keep: [NET_KEY],
      onSave: v7 ? () => saveSetting(seededKey(this.b.id), true) : null,
      /* a reset (either look) clears the placed mark: the defaults carry Net profit again, and a later old look save
         without it gets it seeded back on the next new look visit */
      onReset: () => saveSetting(seededKey(this.b.id), null),
      shapes: ['number', 'spark', 'bars', 'line', 'split'],
      toolbar: [h('span', { class: 'hm-tb-note' }, winText(this.win))],
      /* the new look's even grid: Store MER, Month pace and Ad spend read best across the whole row (one main chart a row, kit/layout.js evenSpans) */
      isFull: t => ['blk_mer', 'blk_pace', 'blk_spendsrc'].includes(t.key) || (!!t.custom && ['line', 'split', 'bars'].includes(t.shape)),
      render: (t, { size }) => this.tile(t, size),
      onOpen: t => { if (!/^blk_/.test(t.key)) this.openMetric(t.key); } });
    page.append(grid.el);
    /* ?panel=<key> in the address is opened by the shared metric panel (pages/metric, loaded by app.js) */
  }

  tile(t, size) {
    if (t.custom) return this.customTile(t, size);
    /* a cut or unsourced chart is never drawn on a live page (section rule 7) */
    if (CHART_OF[t.key] && !showChart(CHART_OF[t.key])) return h('p', { class: 'muted hm-empty' }, 'Not shown on a live page');
    switch (t.key) {
      case 'blk_hourly': return this.hourlyBlock();
      case 'blk_pace': return this.paceBlock();
      case 'blk_mer': return this.merBlock();
      case 'blk_sources': return this.sourcesBlock();
      case 'blk_ads': return this.adsBlock();
      case 'blk_spendsrc': return this.spendSrcBlock();
      case 'blk_newcust': return this.newCustBlock();
      case 'blk_changes': return this.changesBlock(size);
      case 'blk_coming': return this.comingBlock();
      default: return this.metricTile(t.key, size);
    }
  }

  /* ======================= metric tiles ======================= */
  /** One KPI tile (Cole 11-29, like Triple Whale): the number, its change against the compare, and a trend line.
      More than one day: the trend is at the page grain (day, week, month; a rate from its parts). One day: by the hour
      for a metric read by the hour (store sales, ad spend, Store MER; today up to the hour in progress with the
      compare day's same hours dashed), else the last 7 days by day, said in the caption. Large and Wide draw the same
      trend as a full chart with axes, the compare line and hover. opt: { title, shape } for a custom tile. */
  metricTile(key, size, opt = {}) {
    if (key === NET_KEY) return this.profitTile(size, opt);
    return slot('tile', async () => {
      const m0 = await this.metric(key);
      const m = opt.title ? { ...m0, label: opt.title } : m0;
      const ss = shownSource(m);
      if (ss) this.noteSource(ss.id, ss.name, m.asOf, m.state);
      /* the store is not connected: every number built on store sales says so the same way */
      if (STORE_DEP.includes(key) && !HD.connected(this.b, 'shopify', 'triple_whale')) return this.tileView(key, { ...m, source: ss, value: null, compare: null, state: 'not_connected' }, size, { foot: 'The store is not connected' });
      const fails = SPEND_KEYS.includes(key) ? await this.spendFail() : [];
      if (fails.length) return this.tileView(key, { ...m, source: ss, state: 'error' }, size, { foot: `${fails.join(' and ')} spend did not load, so this number would be incomplete` });
      if (m.state === 'error') return this.tileView(key, { ...m, source: ss }, size, { foot: HD.cleanError(m.stateNote) });
      const shown = { ...m, source: ss };
      if (m.state === 'partial_day') { shown.state = 'ok'; shown.stateNote = null; }
      const x = { open: () => this.openMetric(key), shape: opt.shape || null };
      /* a ratio tile draws its break-even too: Store MER the one computed from this window's costs (goals.js), New
         customer MER the brand's be_new from War Room standing */
      if (key === 'new_customer_mer' || key === 'store_mer') { const be = await breakEvenFor(this.b, key, { win: this.win }).catch(() => null); if (be && be.value != null) x.be = +be.value; }
      /* New customer MER counts every first order, email and SMS included (Cole 12-07): the share is said under it */
      if (key === 'new_customer_mer') { const n = await this.emailShare(); if (n) x.foot = n.text; }
      /* a brand that counts Amazon or TikTok Shop: Store sales always lists each part (Cole 12-07), "not read" never $0 */
      if (key === 'store_sales' && m.partsText) x.foot = m.partsText;
      Object.assign(x, await this.trendFor(key, m));
      return this.tileView(key, shown, size, x);
    }, opt.title || (CATALOG[key] || {}).label || key);
  }
  /** The share of first orders from email or SMS (the Customers read, metrics.js firstOrderEmailShare), or null. */
  emailShare() {
    if (!this._es) this._es = import('../customers/reads.js').then(C => C.customersFor(this.b, this.win)).then(r => M.firstOrderEmailShare(r && r.answer)).catch(() => null);
    return this._es;
  }
  /** The tile's trend line and, where the trend sets it, its change chip and compare line:
      -> { series, ghost, ghostLabel, chartNote, chip?, cmp? } (series empty when there is nothing to draw). */
  async trendFor(key, m) {
    const x = {};
    const oneDay = this.win.from === this.win.to;
    const day = this.win.to, isToday = day === this.today;
    const kind = HD.trendKind({ key, oneDay, grain: this.grainInfo().grain });
    if (kind === 'hour') {
      const pair = await this.dayPair(day);
      /* the compare names its day ('vs Sat, Nov 28'), with 'same hours' on today */
      const cmpLabel = pair && pair.c ? dayName(pair.cd) + (isToday ? ', same hours' : '') : '';
      const ht = pair ? HD.hourTrend(key, pair, { value: key === 'store_mer' ? m.value : null, isToday, dayLabel: dayName(day), cmpLabel }) : null;
      if (ht) {
        x.series = ht.series; x.ghost = ht.ghost; x.ghostLabel = cmpLabel; x.chartNote = ht.caption; x.hourly = true;
        /* today: the same completed hours on both days; a closed day keeps the metric's own compare (same read as the number) */
        if (ht.change && ht.change.deltaPct != null && (isToday || !(m.compare && m.compare.deltaPct != null))) {
          x.chip = changeChip({ key, change: ht.change.deltaPct, label: 'vs ' + cmpLabel });
          /* today: the chip compares the completed hours, so the line prints both of those values (audit: the chip,
             the number and the line must agree); a closed day prints the compare day's value */
          x.cmp = isToday && ht.change.hours != null
            ? `To ${hourLabel(ht.change.hours)}: ${shownNum(ht.change.now, m.format)} vs ${shownNum(ht.change.then, m.format)} ${dayName(pair.cd)}`
            : `${cmpLabel} ${shownNum(ht.change.then, m.format)}`;
        }
        return x;
      }
    }
    if (!oneDay && m.series && m.series.length > 1) {
      /* the tile follows the page grain: a week or month of a sum is the bucket's sum, of a ratio its parts' sums
         (bucketRatio), never a mean of daily ratios; a ratio with no parts by day stays by day and says so */
      const g = this.grainInfo().grain, cw = m.compare && m.compare.window;
      const wk = kind === 'grain' ? HD.tileBuckets(m, g, this.win, cw) : null;
      if (wk && wk.series.length > 1) {
        x.series = wk.series; x.ghost = wk.ghost;
        x.chartNote = grainLabel(g).replace(/^b/, 'B') + (x.ghost && m.compare ? ' · dashed: ' + m.compare.window.label.toLowerCase() : '');
      } else {
        x.series = m.series;
        x.ghost = m.compareSeries && m.compareSeries.length ? m.compareSeries.map(p => p.value) : null;
        x.chartNote = 'By day' + (x.ghost && m.compare ? ' · dashed: ' + m.compare.window.label.toLowerCase() : '');
      }
      /* the read carried no compare days (New customer MER, CAC): read the compare window as its own window, same grain
         (Net profit has no metric() read: its compare days come with it or not at all) */
      if (!x.ghost && cw && cw.from && cw.to && key !== NET_KEY) {
        const wc = windowFor(this.b, { preset: 'custom', from: cw.from, to: cw.to });
        const [mc, fc] = await Promise.all([this.metric(key, wc, { compare: 'none', goal: false, breakdown: false }).catch(() => null), SPEND_KEYS.includes(key) ? this.spendFail(wc) : []]);
        if (!fc.length && mc && mc.series && mc.series.length > 1) {
          const cb = wk && wk.series.length > 1 ? HD.tileBuckets(mc, g, wc, null) : null;
          const vals = cb ? cb.series.map(p => p.value) : mc.series.map(p => p.value);
          if (vals.some(v => v != null)) {
            x.ghost = x.series.map((_, i) => (vals[i] != null ? vals[i] : null));
            x.chartNote += ' · dashed: ' + m.compare.window.label.toLowerCase();
          }
        }
      }
      return x;
    }
    /* one day and no hourly read (Orders, New customer MER, Cost per new customer): no line. The cut "Tiles on one
       day" mixed hourly running totals with 7-day lines in one row; a tile never draws a different range. */
    return x;
  }
  /** Tile view (mockup D): logo, name, change chip; the whole number; the compare line; the trend (a small line at
      Small and Medium; at Large and Wide a full chart with axes, the compare line dashed and hover); the source line.
      A number under its goal says "under goal" in words and drops the brand fill. */
  tileView(key, m, size, x = {}) {
    /* the one shared tile (kit/tile.js kpiTile); this page draws its trend and works out its compare line */
    const st = m.state || 'ok';
    const live = st === 'ok' || st === 'stale' || st === 'partial_day';
    const chip = x.chip !== undefined ? x.chip : live && m.compare && m.compare.deltaPct != null ? changeChip({ key, change: m.compare.deltaPct, label: 'vs ' + m.compare.window.label }) : null;
    const goal = m.goal && m.goal.value != null ? +m.goal.value : null;
    /* a day view never prints the metrics layer's "not read by the hour" note as its compare line */
    if (x.cmp == null && m.compareNote && /by the hour/i.test(m.compareNote)) x.cmp = '';
    const cmp = x.cmp != null ? x.cmp : live && m.compare && m.compare.value != null ? `${m.compare.window.label} ${shownNum(m.compare.value, m.format, m.currency)}` : live && m.compareNote ? m.compareNote : '';
    const series = (x.series || []).filter(p => p && p.value != null);
    const chart = live && series.length > 1 ? this.trendChart(m, x, series, size, goal) : null;
    /* the source only: no grain caption (Triple Whale prints none) */
    const foot = x.foot || srcText(m.source);
    return kpiTile({ key, label: m.label, logo: m.source && m.source.id, source: m.source, formula: m.definition && m.definition.formula, value: m.value, format: m.format, cur: m.currency, chip, cmp, chart, foot, state: st, goal, size,
      ...(x.definition ? { definition: x.definition } : {}), ...(x.dataset ? { dataset: x.dataset } : {}), ...(x.none ? { none: x.none } : {}), ...(x.errorText ? { errorText: x.errorText } : {}),
      trendKind: x.hourly ? 'hour' : x.last7 ? 'last7' : series.length ? 'grain' : 'none' });
  }
  /** The trend itself: a small line (Small, Medium), or at Large and Wide the same points as a full chart with axes,
      the compare dashed and hover; a custom tile's Bars shape draws bars of the same points. */
  trendChart(m, x, series, size, goal) {
    const tips = series.map(p => (p.tip ? p.tip : /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? HD.weekday(p.date) + ', ' + HD.monthDay(p.date) : p.date));
    const mark = goal != null && m.format !== 'money' ? { value: goal, label: 'Goal ' + shownNum(goal, m.format), kind: 'go' } : x.be != null ? { value: x.be, label: 'Break-even ' + shownNum(x.be, m.format), kind: 'be' } : null;
    const ghostLabel = x.ghostLabel || (m.compare ? m.compare.window.label : 'Compare');
    const big = size === 'l' || size === 'wide' || x.shape === 'line';
    const label = m.label + (x.chartNote ? ', ' + x.chartNote.toLowerCase() : '');
    const tick = (p, i) => (x.hourly ? String(p.label).replace(':00', '').replace(' ', '').replace('AM', 'a').replace('PM', 'p') : pointName(p.date || p.label));
    if (x.shape === 'bars') {
      return barsChart({ series: series.map(p => ({ label: p.date, date: p.date, value: p.value })), compare: x.ghost ? x.ghost.slice(0, series.length) : null, compareLabel: ghostLabel, format: m.format, height: big ? 180 : 120, width: size === 'wide' ? 920 : 560,
        marks: mark ? [mark] : null, tick, tipLabel: (p, i) => tips[i], title: label });
    }
    if (big) {
      const pts = series.map((p, i) => ({ label: p.date, value: p.value, tip: tips[i] }));
      const cmp = x.ghost ? x.ghost.slice(0, series.length).map((v, i) => ({ label: pts[i] ? pts[i].label : '', value: v })) : null;
      return lineArea({ series: pts, compare: cmp, format: m.format, height: size === 'wide' ? 220 : 190, width: size === 'wide' ? 1100 : 560, marks: mark ? [mark] : null, yTicks: 2.5,
        tick: (p, i) => tick(p, i), tipLabel: (p, i) => (pts[i] ? pts[i].tip : p.label), seriesLabel: x.hourly ? (this.win.to === this.today ? 'Today' : dayName(this.win.to)) : x.last7 ? 'Last 7 days' : (m.window && m.window.dates) || 'This period', compareLabel: ghostLabel, title: label });
    }
    return sparkFit(width => spark(series.map(p => p.value), {
      labels: tips, ghost: x.ghost || null, ghostLabel,
      ...(mark ? { goal: mark.value, goalLabel: mark.label } : {}),
      format: m.format, width, height: 52, label }));
  }
  oneDay() { return this.win.from === this.win.to && this.win.to === this.today; }
  /** A day and its compare day by the hour, read once per day (the hero, the tiles and the panel share the reads).
      The compare day follows the picker; with no compare picked a tile still dashes the day before. */
  dayPair(day) {
    this._dp = this._dp || new Map();
    if (!this._dp.has(day)) this._dp.set(day, (async () => {
      const kind = this.opts.compare && this.opts.compare !== 'none' ? this.opts.compare : 'previous';
      const cd = HD.compareDay(day, kind);
      const [d, c] = await Promise.all([HD.dayHours(this.b, day), cd ? HD.dayHours(this.b, cd) : Promise.resolve(null)]);
      if (!d || !d.sales) return null;
      return { d, c: c && c.sales ? c : null, cd, kind, through: day === this.today && d.now != null ? d.now : 24 };
    })().catch(() => null));
    return this._dp.get(day);
  }
  hourPair() { return this.dayPair(this.today); }
  customTile(t, size) {
    /* a custom tile is a KPI tile with its own name and shape: number, line and bars all carry the number, the change
       and the trend; split adds the source split under it (spark is the plain tile) */
    if (t.shape !== 'split' || t.key === 'ad_spend' || t.key === NET_KEY) return this.metricTile(t.key, size, { title: t.title || null, shape: t.shape === 'number' || t.shape === 'spark' ? null : t.shape });
    return slot('tile', async () => {
      const m = await this.metric(t.key);
      const title = t.title || m.label;
      const inner = await this.metricTile(t.key, size, { title });
      const split = m.breakdown && m.breakdown.kind === 'sum' ? stackBar({ parts: m.breakdown.rows.filter(r => !r.negative).map(r => ({ id: r.id === 'extra' ? 'app' : r.id, label: r.label, value: r.value })), format: m.format, label: title }) : notConnected('This data point has no split');
      return h('div', { class: 'hm-ct' }, inner, split);
    }, t.title || t.key);
  }

  /* ======================= v7: the Net profit tile ======================= */
  /** A layout this person saved before the tile came: Net profit goes in once, after Store sales. The flag keeps a
      tile someone removed from coming back. */
  seedNetProfit() {
    /* no saved layout: the v7 defaults carry the tile; the flag is set when the new look first saves (onSave) */
    const step = seedStep({ saved: settingNow(layoutKey('home', this.b.id), null), seeded: !!settingNow(seededKey(this.b.id), null) });
    if (step.save) saveLayout('home', this.b.id, step.save);
    if (step.mark) saveSetting(seededKey(this.b.id), true);
  }
  /** Plan > Profit's statements for the page window and its compare, shaped into one Metric (metrics.js). */
  netProfit() {
    if (!this._np) this._np = profitFor(this.b, this.win, this.opts.compare).then(r => M.netProfitFrom(r, { brand: this.b, win: this.win }));
    return this._np;
  }
  isClient() { return clientView() || isClientView({ session: session(), query: queryNow(), sample: isSample() }); }
  /** Net profit, never blank: net after fixed costs; with no fixed costs the profit after ads, "Before fixed costs";
      with no product cost the words for what is missing. The team gets a one tap link to Brand settings > Costs. */
  profitTile(size, opt = {}) {
    return slot('tile', async () => {
      const label = opt.title || PROFIT_CATALOG.net_profit.label;
      if (!HD.connected(this.b, 'shopify', 'triple_whale')) return kpiTile({ key: NET_KEY, label, state: 'not_connected', foot: 'The store is not connected', size });
      const m0 = await this.netProfit();
      const m = { ...m0, label };
      const v = netProfitView(m, { client: this.isClient() });
      const x = { open: () => this.openMetric(NET_KEY), shape: opt.shape || null, definition: v.definition, none: v.none, errorText: v.errorText, dataset: { np: m.mode || '' } };
      if (v.state === 'ok' && v.value != null) Object.assign(x, await this.trendFor(NET_KEY, m));
      if (v.note) x.cmp = this.profitNote(v.note);
      /* POAS rides under Profit after ads as a second line (Cole 12-07), never its own tile */
      if (m.mode === 'after_ads' && m.poas && m.poas.text) x.foot = m.poas.text;
      return this.tileView(NET_KEY, { ...m, value: v.value, state: v.state, compare: v.value == null ? null : m.compare }, size, x);
    }, opt.title || 'Net profit');
  }
  /** The line under the number: the words, then the Costs link for the team (a link inside the tile never opens Profit). */
  profitNote(n) {
    const a = n.link ? h('a', { class: 'hm-conn hm-np-a', href: costsHref(this.b.slug, n.link.at) }, n.link.text) : null;
    return h('span', { class: 'hm-np' }, n.text ? h('span', null, n.text) : null, n.text && a ? h('span', { 'aria-hidden': 'true' }, ' · ') : null, a);
  }

  /* ======================= the metric panel ======================= */
  async openMetric(key, { hour = null, day = null } = {}) {
    /* Net profit opens Plan > Profit (the statement behind it, on the same dates): the metric panel has no profit read */
    if (key === NET_KEY) { location.hash = linkFor('plan/profit', this.b, 'profit'); return; }
    /* a tile opens the shared metric panel (pages/metric): the same panel on every page. An hour on the chart keeps
       Home's own hour view below. */
    if (hour == null && !day) {
      try { const mod = await import('../metric/index.js'); if (mod.openMetric(key, { brand: this.b, win: this.win, compare: this.opts.compare, model: this.opts.model })) return; } catch {}
    }
    const m = await this.metric(key);
    openPanel({ key, title: m.label, sub: day ? dayName(day) + (hour != null ? ', ' + hourLabel(hour) : '') : m.window ? m.window.label + ', ' + m.window.dates : '', source: srcText(day && day === this.today ? HD.liveSource() : shownSource(m)),
      tabs: [{ id: 'bars', label: 'Bars' }, { id: 'compare', label: 'Comparison' }, { id: 'breakdown', label: 'Breakdown' }, { id: 'orders', label: 'Orders' }],
      render: (body, { tab }) => {
        body.append(h('div', { class: 'hm-pv' }, m.value != null ? bigNumber({ value: m.value, format: m.format, cur: m.currency, size: 'panel', label: m.label }) : h('b', null, valueOf(m)), m.compare ? deltaChip({ change: m.compare.deltaPct, good: (CATALOG[key] || {}).better == null ? null : (CATALOG[key] || {}).better !== 'down', label: 'vs ' + m.compare.window.label }) : null,
          m.goal && m.goal.value != null ? h('span', { class: 'muted' }, goalName(m.goal.name)) : null));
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
        if (tab === 'bars') body.append(series.length ? barsChart({ series, format: m.format, goal: m.goal && m.goal.value != null && m.format === 'ratio' ? m.goal.value : null, goalLabel: m.goal ? goalName(m.goal.name) : null, title: m.label + ' by day' }) : notConnected('No daily numbers for this window'));
        if (tab === 'compare') body.append(series.length && m.compareSeries ? lineArea({ series, compare: m.compareSeries.map(p => ({ label: p.date, value: p.value })), format: m.format, compareLabel: m.compare ? m.compare.window.dates : 'Compare', seriesLabel: m.window.dates, title: m.label }) : notConnected('Pick a compare period in the top bar to see this'));
        if (tab === 'breakdown') {
          const bd = m.breakdown;
          if (!bd) body.append(notConnected('No breakdown for this number'));
          else body.append(h('table', { class: 'hm-bd' }, h('tbody', null, bd.rows.map(r => h('tr', null, h('th', { scope: 'row' }, h('span', { class: 'hm-thi' }, r.source ? srcIcon(r.source, { size: 14, key: r.id }) : null, (r.op ? r.op + ' ' : '') + r.label)), h('td', { class: 'num' }, (r.negative ? '-' : '') + fmtValue(r.value, r.format || m.format)), h('td', { class: 'muted' }, r.source ? r.source.name : '')))),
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
    const dflt = this.grainInfo().grain === 'hour' ? this.win.to : this.lastBucket();
    qSet({ day: d === dflt ? null : d, dw: d === dflt ? null : this.winKey });
    this.drawHero({ quiet: true });
  }
  /** The grain the page window asks for (Cole fix 4): one day by hour, 2-31 days by day, 32-120 by day or week, 121+
      by week or month. The person's pick on the toggle is kept per person. */
  grainInfo() { return grainFor(this.win, settingNow('home:grain', null)); }
  lastBucket() { const g = this.grainInfo().grain; const s = bucketStart(this.win.to, g); return s < this.win.from ? this.win.from : s; }
  drawHero(o = {}) {
    const info = this.grainInfo();
    if (info.grain === 'hour') return this.drawDay(o);
    return this.drawBuckets(info, o);
  }

  /* ---------- 2+ days: one bar per day, week or month; the left panel shows the whole range and steps whole ranges ---------- */
  async drawBuckets(info, { quiet = false } = {}) {
    const b = this.b, win = this.win, g = info.grain, inner = this.heroInner, my = (this.heroRun = (this.heroRun || 0) + 1);
    if (quiet) { inner.setAttribute('aria-busy', 'true'); inner.classList.add('hm-busy'); }
    let sales, spend, nc, fails, gm;
    try {
      const o = { ...this.opts, series: true, goal: false, breakdown: false };
      [sales, spend, nc, fails, gm] = await Promise.all([this.metric('store_sales', win, o), this.metric('ad_spend', win, { ...o, compare: 'none' }), this.metric('new_customers', win, { ...o, compare: 'none' }), this.spendFail(win),
        goalFor(b, 'store_mer', { date: win.to, from: win.from, preset: win.preset }).catch(() => null)]);
    } catch (e) {
      if (my !== this.heroRun) return;
      inner.removeAttribute('aria-busy'); inner.classList.remove('hm-busy');
      inner.replaceChildren(errorState({ title: 'Could not load the dates', text: HD.cleanError(e && e.message), onRetry: () => this.drawHero() }));
      return;
    }
    if (my !== this.heroRun) return;
    inner.removeAttribute('aria-busy'); inner.classList.remove('hm-busy');
    const phone = isPhone();
    const storeOff = !HD.connected(b, 'shopify', 'triple_whale') || sales.state === 'not_connected';
    const ss = shownSource(sales);
    this.storeName = ss && ss.name;
    if (ss && !storeOff) this.noteSource(ss.id, ss.name, sales.asOf, sales.state);
    if (spend && spend.asOf) this.noteSource('mixed', 'Ad platforms', spend.asOf, spend.state);
    const cw = sales.compare && sales.compare.window && sales.compare.window.from ? sales.compare.window : null;
    const bk = bucketize(sales.series || [], g, { from: win.from, to: win.to });
    const cb = cw && sales.compareSeries ? bucketize(sales.compareSeries, g, { from: cw.from, to: cw.to }) : null;
    const sp = new Map(bucketize(spend.series || [], g, { from: win.from, to: win.to }).map(x => [x.key, x.value]));
    const nn = new Map(bucketize(nc.series || [], g, { from: win.from, to: win.to }).map(x => [x.key, x.value]));
    /* the hero number is the WHOLE picked range (Cole 11-30, fix 2): Last 7 days = 7 days of store sales, and its
       stats too. The arrows step whole ranges (the 7 days before); a single day's number shows only on a one-day range. */
    const name = x => (x ? (g === 'day' ? dayName(x.key) : bucketLabel(x, g)) + (x.full === false ? ` (${x.days} days)` : '') : '');
    const tot = HD.rangeTotals({ sales, spend, nc, bk, cb });
    const span = win.days + ' days';
    const back = stepRange(win, -1, this.today), on = stepRange(win, 1, this.today);
    const backW = back && windowFor(b, back), onW = on && windowFor(b, on);
    const prev = h('button', { type: 'button', class: 'hm-daybtn', 'aria-label': `Previous ${span}${backW ? ', ' + backW.dates : ''}`, disabled: back ? null : '' }, ic('chevron-left'));
    const next = h('button', { type: 'button', class: 'hm-daybtn', 'aria-label': onW ? `Next ${span}, ${onW.dates}` : `Next ${span} (this range ends yesterday)`, disabled: on ? null : '' }, ic('chevron-right'));
    prev.addEventListener('click', () => { if (back) setChoice(back); });
    next.addEventListener('click', () => { if (on) setChoice(on); });
    const partial = win.to === this.today;
    const hero = storeOff ? h('div', { class: 'hero' }, h('span', { class: 'hero-l' }, 'Store sales'), notConnected('The store is not connected. Connect Shopify or Triple Whale in brand settings.'))
      : heroNumber({ value: tot.sales, format: 'money', label: partial ? 'Store sales · today so far included' : 'Store sales', sub: tot.sales != null ? [win.dates, srcText(ss), M.scopeOf(sales).label].filter(Boolean).join(' · ') : null });
    fitHero(hero, tot.sales);
    const cmpName = cw ? datesLabel(cw.from, cw.to) : null;
    const asked = this.opts.compare && this.opts.compare !== 'none';
    const cmpLine = !cw ? h('div', { class: 'hm-cmp muted' }, asked ? 'Compare did not load' : 'No compare picked')
      : tot.then > 0 && tot.sales != null ? h('div', { class: 'hm-cmp' }, deltaChip({ value: tot.sales, prev: tot.then, label: 'vs ' + cmpName }), h('span', null, `${cmpName} ${money(tot.then)}`))
        : h('div', { class: 'hm-cmp muted' }, '');
    const bs = tot.spend, bn = tot.nc;
    const inc = fails.length ? 'Incomplete' : null;
    const statsEl = h('div', { class: 'hm-stats' },
      stat('Ad spend', inc || (bs != null ? money(bs) : NONE), inc ? fails.join(' and ') + ' spend did not load' : null),
      stat('New customers', storeOff ? 'Not connected' : bn != null ? fmtValue(bn, 'count') : NONE),
      stat('Cost per new customer', inc || (storeOff ? 'Not connected' : bs != null && bn > 0 ? money(bs / bn) : NONE)),
      stat('Store MER', inc || (storeOff ? 'Not connected' : tot.sales != null && bs > 0 ? ratio(tot.sales / bs) : NONE), 'Store sales / ad spend'));
    const chipsEl = h('div', { class: 'hm-chips' }, [storeOff ? null : ss, spend && spend.source].filter(Boolean).map(s => h('span', { class: 'hm-chip' }, srcIcon(s, { size: 14, key: s === ss ? 'store_sales' : 'ad_spend' }), s.name)));
    const left = h('div', { class: 'hm-hl' }, h('div', { class: 'hm-dayrow' }, prev, h('b', { class: 'hm-day' }, win.label && win.label !== win.dates ? win.label : win.dates), next), hero, cmpLine, phone ? null : statsEl, phone ? null : chipsEl);

    const right = h('div', { class: 'hm-hr' });
    const title = 'Store sales';
    /* the subtitle gives only dates and grain; the source is a chip, the compare is in the legend */
    const meta = `${win.dates} · ${grainLabel(g)}`;
    const shr = shareButton({ target: () => this.heroBox, title: title + ' ' + grainLabel(g), range: win.dates, source: meta, brand: b.name });
    const tog = grainToggle({ info, onChange: id => { saveSetting('home:grain', id); this.drawHero({ quiet: true }); } });
    if (tog) tog.classList.add('no-export');
    right.append(h('header', { class: 'eb-h' }, h('div', { class: 'eb-t' }, h('h2', { class: 'eb-title' }, title), h('p', { class: 'eb-meta' }, meta)), h('div', { class: 'eb-r' }, tog, shr)));
    if (storeOff) {
      right.append(h('div', { class: 'hm-nohours' }, ic('plug'), h('div', null, h('b', null, 'No store to read sales from'))));
    } else if (!bk.length) {
      /* the dates did not load: a skeleton the chart's size with a retry, never a sentence in place of the chart */
      right.append(h('div', { class: 'hm-chfail' }, skeleton('chart'), errorState({ title: `Store sales ${grainLabel(g)} did not load`, text: HD.cleanError(sales.stateNote), onRetry: () => { this.metricCache.clear(); this.drawHero(); } })));
    } else {
      /* Store MER per bucket from its parts (sales over spend), never a mean of daily MERs; none when spend is missing */
      const merB = !fails.length && spend.series ? bucketRatio(sales.series || [], spend.series, g, { from: win.from, to: win.to }) : null;
      const mer = merB && merB.some(x => x.value != null) ? bk.map(x => { const m = merB.find(y => y.key === x.key); return m ? m.value : null; }) : null;
      const goalV = gm && gm.value != null && gm.measure === 'store_mer' ? +gm.value : null;
      const series = bk.map((x, i) => ({ key: x.key, value: x.value, full: x.full, days: x.days, of: g === 'week' ? 7 : null, tick: bucketTick(x.key, g), tip: name(x).replace(/ \(\d+ days\)$/, ''),
        cmpTip: cb && cb[i] ? (g === 'day' ? dayName(cb[i].key) : datesLabel(cb[i].from, cb[i].to)) : null }));
      if (g === 'month') series.forEach(x => { if (x.full === false) x.of = new Date(Date.UTC(+x.key.slice(0, 4), +x.key.slice(5, 7), 0)).getUTCDate(); });
      const c = grainChart({ store: true, grain: g, phone, series, compare: cb ? bk.map((x, i) => (cb[i] ? cb[i].value : null)) : null, compareLabel: cw ? datesLabel(cw.from, cw.to) : 'Compare', seriesLabel: win.dates,
        mer, goal: goalV, showMer: !!settingNow('home:buckets:mer', false), onToggle: v => saveSetting('home:buckets:mer', v),
        lit: -1, format: 'money', width: phone ? 420 : 920, height: phone ? 220 : 380, title: `Store sales ${grainLabel(g)}, ${win.dates}` });
      right.append(c.el);
      /* a spend row with no daily numbers (Amazon ads through the hub) is left out of each bucket's Store MER: say so */
      if (mer && spend.seriesNote) right.append(h('p', { class: 'hm-fn muted' }, 'Store MER by ' + (g === 'day' ? 'day' : g) + ': ' + spend.seriesNote + '.'));
    }
    inner.replaceChildren(...[left, right, phone ? h('div', { class: 'hm-tail' }, statsEl, chipsEl) : null].filter(Boolean));
  }

  /* ---------- one day: by hour (bars with the running MER line; a phone draws plain bars only when the line is off) ---------- */
  async drawDay({ quiet = false } = {}) {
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
        goalFor(b, 'store_mer', { date: day, from: day }), breakEvenFor(b, 'store_mer', { win: this.win })]);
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
    /* a one-day step sets the page's range (the picker, the tiles and the panel all follow), never the hero alone */
    const toDay = t => setChoice(t === this.today ? { preset: 'today', from: null, to: null } : t === addDays(this.today, -1) ? { preset: 'yesterday', from: null, to: null } : { preset: 'custom', from: t, to: t });
    prev.addEventListener('click', () => toDay(addDays(day, -1)));
    next.addEventListener('click', () => { if (!isToday) toDay(addDays(day, 1)); });
    const through = isToday && d.now != null ? d.now : 24;
    /* today: the same completed hours (hourly read on both days); a closed day: the two days' store totals, so the
       number and its compare come from the same read (never Shopify's day against Triple Whale's hourly sum) */
    const same = !isToday && cd && d.total != null && cd.total != null ? { now: d.total, then: cd.total, hours: 24 }
      : cd && d.sales && cd.sales && d.total != null ? HD.sameHours(d.sales, cd.sales, through) : null;
    const asOfT = d.asOf ? timeIn(b.tz, d.asOf) : null;
    const rangeT = isToday ? `12 AM to ${asOfT || 'now'}` : 'Whole day';
    const cmpName = cmpDay ? dayName(cmpDay) : null;
    const lastName = 'Last ' + HD.weekday(lastDay);
    const cmpLine = !cmpDay ? h('div', { class: 'hm-cmp muted' }, 'No compare picked')
      : same && same.then > 0
        ? h('div', { class: 'hm-cmp' }, deltaChip({ value: same.now, prev: same.then, label: 'vs ' + cmpName + (isToday ? ', same hours' : '') }),
          h('span', null, isToday ? `To ${hourLabel(same.hours)}: ${cents(same.now)} vs ${cents(same.then)} ${cmpName}` : `${cmpName} ${cents(same.then)}`))
        : h('div', { class: 'hm-cmp muted' }, d.sales && cd && cd.state === 'pending' ? `No hourly numbers stored for ${cmpName}` : '');
    const hero = storeOff ? h('div', { class: 'hero' }, h('span', { class: 'hero-l' }, 'Store sales'), notConnected('The store is not connected. Connect Shopify or Triple Whale in brand settings.'))
      : heroNumber({ value: d.total, format: 'money', label: isToday ? 'Store sales · live' : 'Store sales', live: isToday, sub: d.total != null ? [rangeT, srcText(d.source), M.scopeOf(d).label].filter(Boolean).join(' · ') : null });
    fitHero(hero, d.total);
    const off = v => (storeOff ? 'Not connected' : v);
    const statsEl = h('div', { class: 'hm-stats' },
      stat('Ad spend', this.dayFails.length ? 'Incomplete' : valueOf(spend), this.dayFails.length ? this.dayFails.join(' and ') + ' spend did not load' : null),
      stat('New customers', off(valueOf(nc))),
      stat('Cost per new customer', this.dayFails.length ? 'Incomplete' : off(valueOf(cac))),
      stat('Store MER', this.dayFails.length ? 'Incomplete' : off(valueOf(dm)), 'Store sales / ad spend'));
    const chipsEl = h('div', { class: 'hm-chips' }, [storeOff ? null : d.source, spend && spend.source].filter(Boolean).map(s => {
      return h('span', { class: 'hm-chip' }, srcIcon(s, { size: 14, key: s === d.source ? 'store_sales' : 'ad_spend' }), s.name + (s === d.source && asOfT ? ' ' + asOfT : ''));
    }));
    /* a phone reads one number, one chart, then the rest (Mercury); a desktop keeps the numbers beside the chart */
    const left = h('div', { class: 'hm-hl' },
      h('div', { class: 'hm-dayrow' }, prev, h('b', { class: 'hm-day' }, isToday ? 'Today, ' + HD.monthDay(day) : dayName(day)), next),
      hero, cmpLine, phone ? null : statsEl, phone ? null : chipsEl);

    /* right: the chart. The running MER line is rebased so it ends on the day's Store MER (store sales over each
       platform's own spend); when that number is missing the line is Triple Whale's own hourly MER and says so. */
    /* the hourly chart writes its marks as `${v}x`: a number that prints itself with 2 decimals keeps "2.50x" while the
       chart still does its sums on the value (kit fix listed in needs_shared) */
    const two = v => (v == null ? null : Object.assign(new Number(+(+v).toFixed(2)), { toString() { return (+this).toFixed(2); } }));
    const goalV = two(goal && goal.value != null && goal.measure === 'store_mer' ? goal.value : null);
    const beV = two(be && be.value != null ? be.value : null);
    const target =!this.dayFails.length && dm && dm.value != null ? dm.value : null;
    const rb = d.mer ? HD.rebaseMer(d.mer, target) : { mer: null, factor: null };
    const merName = rb.factor != null ? 'Store MER' : 'Triple Whale hourly MER';
    const merNow = HD.lastPoint(rb.mer);
    const right = h('div', { class: 'hm-hr' });
    const title = 'Store sales';
    /* the subtitle gives only the date and grain; sources sit in the chips */
    const meta = `${isToday ? 'Today' : dayName(day)}, ${rangeT} · by hour`;
    const shr = shareButton({ target: () => this.heroBox, title, range: dayName(day), source: meta, brand: b.name });
    const viewSeg = d.sales && !this.promo ? segmented([{ id: 'hour', label: 'By hour' }, { id: 'run', label: 'Running total' }], view, id => { saveSetting('home:hourly:view', id); this.drawHero({ quiet: true }); }, { label: 'Chart view', size: 'sm' }) : null;
    if (viewSeg) viewSeg.classList.add('no-export');
    right.append(h('header', { class: 'eb-h' }, h('div', { class: 'eb-t' }, h('h2', { class: 'eb-title' }, title), h('p', { class: 'eb-meta' }, meta)), h('div', { class: 'eb-r' }, viewSeg, shr)));
    const dayChart = (hrs, dd, o = {}) => {
      const dayLabel = dd === this.today ? 'Today' : dayTag(dd);
      /* the hero is the ONE gradient bar by hour on a desktop and a phone alike (Cole 11-30, fix 1), the compare day
         a dashed step line; a phone draws the same chart at its own width */
      if (phone) return grainChart({ grain: 'hour', phone: false, hours: hrs, format: 'money', title: 'Sales by hour, ' + dayName(dd), dayLabel, ...o, width: 420, plotH: 180, padL: 40, padR: o.mer ? 38 : 14 });
      return grainChart({ grain: 'hour', phone, hours: hrs, format: 'money', title: 'Sales by hour, ' + dayName(dd), dayLabel, width: 920, ...o });
    };
    if (storeOff) {
      right.append(h('div', { class: 'hm-nohours' }, ic('plug'), h('div', null, h('b', null, 'No store to read hourly sales from'), h('p', { class: 'muted' }, 'Hourly sales come from the store read.'))));
    } else if (!d.sales) {
      /* an empty chart shows the newest day before it that did load (a date chip names it), never a sentence */
      right.append(lastLoadedChart({ date: day, back: 7, load: dd => HD.dayHours(b, dd).then(x => x && x.sales ? x.sales : null), dayName,
        render: (hrs, dd) => dayChart(hrs, dd, { promo: this.promo }).el }));
    } else if (view === 'run') {
      const ref = cd && cd.sales ? cd : lw;
      const refName = ref === cd ? cmpName : `${lastName}, ${HD.monthDay(lastDay)}`;
      const toPts = a => (a || []).map((v, i) => ({ label: hourLabel(i), value: v }));
      /* today: an estimate line for the hours still to come, at the reference day's shape (named as an estimate) */
      const est = isToday && ref && ref.sales ? M.runningEstimate(d.sales, ref.sales, d.now) : null;
      right.append(lineArea({ series: toPts(HD.cumulative(d.sales)), compare: ref && ref.sales ? toPts(HD.cumulative(ref.sales)) : null, area: true, format: 'money', height: phone ? 220 : 300, width: phone ? 420 : 920,
        extra: est ? [{ series: toPts(est), label: 'Estimate at ' + refName + '’s shape' }] : null, tick: p => p.label,
        title: 'Store sales running total, ' + dayName(day), seriesLabel: isToday ? 'Today' : HD.weekday(day), compareLabel: refName }));
      right.append(h('p', { class: 'hm-fn' }, 'Running total of store sales by the end of each hour.' + (est ? ' The dotted line is an estimate: the hours still to come at ' + refName + '’s pace, scaled by how today runs against it so far.' : '')));
    } else {
      /* the dashed step line = the same hours on the compare day the picker names; break-even lives on the Store MER chart only */
      const cmpHours = cd && cd.sales ? cd.sales : null;
      const c = dayChart(d.sales, day, { lastWeek: cmpHours, mer: rb.mer, goal: goalV, breakEven: null, now: isToday ? d.now : null, promo: this.promo,
        lastLabel: cmpName || 'Compare', showMer: lines.mer !== false, showLast: lines.last !== false, onToggle: s => saveSetting('home:hourly:lines', s) });
      if (c.kind === 'hour') {
        if (quiet && c.svg) c.svg.classList.remove('enter');
        /* a click on an hour opens the panel on that hour */
        c.svg.style.cursor = 'pointer';
        c.svg.addEventListener('click', e => { const col = e.target.closest && e.target.closest('.hc-col'); if (col) this.openMetric('store_sales', { hour: +col.dataset.i, day }); });
        c.el.querySelector('.chwrap').addEventListener('keydown', e => { if (e.key !== 'Enter') return; const on = c.svg.querySelector('.hc-col.on'); if (on) this.openMetric('store_sales', { hour: +on.dataset.i, day }); });
      }
      right.append(c.el);
      const foot = [merNow != null && c.kind === 'hour' ? `${merName} at ${isToday ? 'Now' : 'the end of the day'} ${ratio(merNow)}` : null,
        rb.factor == null && d.mer && c.kind === 'hour' ? 'Store MER is not ready for this day, so the line is Triple Whale’s own' : null,
        goal && goal.value != null && goal.rung === 'brand' ? goalName(goal.name) : null].filter(Boolean);
      if (foot.length) right.append(h('p', { class: 'hm-fn' }, foot.join(' · ')));
    }
    inner.replaceChildren(...[left, right, phone ? h('div', { class: 'hm-tail' }, statsEl, chipsEl) : null].filter(Boolean));
  }

  /* ======================= Store MER ======================= */
  /** Store MER (review.json "Store MER", was "Store MER by week"): one straight line at the picker grain (hour on one
      day: the running MER rebased onto the day's Store MER), dots on points, no fill, goal and break-even as thin
      dashed labeled lines. Each point is store sales over all ad spend for its slot, never a mean of daily MERs. */
  merBlock() {
    const b = this.b, win = this.win;
    const g = this.grainInfo().grain;
    const el = block({ title: 'Store MER', range: `${win.dates} · ${grainLabel(g)}`, source: 'Store sales / all ad spend', brand: b.name },
      slot('chart', async () => {
        if (!HD.connected(b, 'shopify', 'triple_whale')) return notConnected('The store is not connected, so there is no MER. Connect Shopify or Triple Whale in brand settings.');
        const [m, be, gm, fails] = await Promise.all([this.metric('store_mer', win, { ...this.opts, compare: 'none' }), breakEvenFor(b, 'store_mer', { win }).catch(() => null),
          goalFor(b, 'store_mer', { date: win.to, from: win.from, preset: win.preset }).catch(() => null), this.spendFail()]);
        if (fails.length) return incomplete(fails, 'spend did not load, so there is no MER to draw');
        const goal = gm && gm.value != null && gm.measure === 'store_mer' ? +gm.value : null;
        const beV = be && be.value != null ? +be.value : null;
        const marks = [goal != null ? { value: goal, label: 'Goal ' + ratio(goal), kind: 'go' } : null, beV != null ? { value: beV, label: 'Break-even ' + ratio(beV), kind: 'be' } : null].filter(Boolean);
        let series = null;
        if (g === 'hour') {
          const d = await HD.dayHours(b, win.to);
          const rb = d && d.mer ? HD.rebaseMer(d.mer, m.value) : null;
          if (rb && rb.mer) {
            const upto = d.now != null ? d.now + 1 : 24;
            series = rb.mer.slice(0, upto).map((v, i) => ({ value: v, tick: bucketTick(i, 'hour'), tip: hourLabel(i) + (d.now === i ? ' so far' : '') + ', running' }));
          }
        } else if (g === 'day') {
          series = (m.series || []).map(p => ({ value: p.value, tick: bucketTick(p.date, 'day'), tip: dayName(p.date) }));
        } else {
          const o2 = { compare: 'none', series: true, goal: false, breakdown: false };
          const [ss, sd] = await Promise.all([this.metric('store_sales', win, o2), this.metric('ad_spend', win, o2)]);
          const br = ss.series && sd.series ? bucketRatio(ss.series, sd.series, g, { from: win.from, to: win.to }) : [];
          series = br.map(x => ({ value: x.value, tick: bucketTick(x.key, g), tip: bucketLabel(x, g) + (x.full === false ? ` (${x.days} days)` : '') }));
        }
        if (!series || series.filter(p => p.value != null).length < 2) return notConnected(m.value != null ? `Store MER ${ratio(m.value)} for these dates. Pick a longer range for a line.` : HD.cleanError(m.stateNote) || 'No MER for these dates');
        /* the new look draws this block across the whole row (kit/layout.js evenSpans): drawn that wide, so its words stay
           their own size instead of scaling up */
        return h('div', { class: 'hm-mer' }, straightLine({ series, marks, format: 'ratio', width: isPhone() ? 420 : isV7() ? 1240 : 560, height: isV7() && !isPhone() ? 240 : 220, title: `Store MER ${grainLabel(g)}, ${win.dates}`, seriesLabel: 'Store MER' }),
          h('p', { class: 'hm-fn muted' }, 'Store sales: ' + M.scopeOf(m).label));
      }, 'Store MER'));
    return h('div', { class: 'hb-blk' }, el);
  }

  /* ======================= month pace ======================= */
  /** Month pace (kit/monthpace.js, the same component and plan number as Reports): Store sales and Ad spend, month
      to date as a share of the month plan; the tick is how much of the month has gone. */
  paceBlock() {
    const b = this.b, today = this.today, first = today.slice(0, 8) + '01';
    const el = block({ title: 'Month pace', range: `${datesLabel(first, today)}, today so far included`, source: 'Store sales and ad spend · Plan: the month plan', brand: b.name },
      slot('card', async () => {
        const wm = windowFor(b, { preset: 'custom', from: first, to: today });
        const v7 = isV7();
        const o = { compare: 'none', goal: false, breakdown: false, series: v7 };
        const [sales, spend, plan, fails] = await Promise.all([this.metric('store_sales', wm, o), this.metric('ad_spend', wm, o), monthPlan(b, today), this.spendFail(wm)]);
        const storeOff = !HD.connected(b, 'shopify', 'triple_whale') || sales.state === 'not_connected';
        const rows = [
          { label: 'Store sales', kind: 'sales', value: storeOff ? null : sales.value, plan: plan.sales, missing: storeOff ? 'Not connected' : HD.cleanError(sales.stateNote) },
          { label: 'Ad spend', kind: 'spend', value: fails.length ? null : spend.value, plan: plan.spend, missing: fails.length ? fails.join(' and ') + ' spend did not load' : 'No data' },
        ];
        /* v7: month to date against the even pace and the plan line, ad spend as one bar to its plan */
        const pace = v7 ? paceChart7({ rows, day: today, series: storeOff ? null : sales.series, width: isPhone() ? 420 : 1240, height: isPhone() ? 180 : 240 }) : monthPaceRows({ rows, day: today, label: 'Month pace' });
        return h('div', { class: 'hm-pace' }, pace,
          !plan.sales && !plan.spend ? h('p', { class: 'hm-fn' }, 'No month plan set. Set it in Plan.') : null,
          h('p', { class: 'hm-fn muted' }, 'Store sales: ' + M.scopeOf(sales).label));
      }, 'month pace'));
    return h('div', { class: 'hb-blk' }, el);
  }

  /* ======================= sales by channel ======================= */
  /** Sales by channel (kit/channels.js, the same table as Reports): spend, credited sales and ROAS on the picked
      model, new customers, the platform's own number in gray, the remainder row, totals equal to the tiles. */
  sourcesBlock() {
    const b = this.b, win = this.win, model = this.model;
    const holder = h('div', { class: 'hb-blk' });
    const el = block({ title: 'Sales by channel', range: `${winText(win)} · ${modelLabel(model.id, 'meta')}`, source: 'Spend: each platform · Total: store sales', brand: b.name, flush: !isV7(),
      actions: [h('a', { class: 'hm-link', href: `#/brand/${encodeURIComponent(b.slug)}/ads/index` }, 'Open Ads', ic('chevron-right'))] },
      slot('row', async () => {
        const o = { compare: 'none', series: false, goal: false };
        const [spend, store, nc, credit, sFails] = await Promise.all([this.metric('ad_spend', win, o), this.metric('store_sales', win, o), this.metric('new_customers', win, o),
          HD.creditBySource(b, win, model.send), this.spendFail(win)]);
        const spendRows = spend.breakdown ? spend.breakdown.rows.filter(r => !r.negative).map(r => ({ id: r.id, label: r.label, value: r.value })) : [];
        const storeOff = !HD.connected(b, 'shopify', 'triple_whale') || store.state === 'not_connected';
        /* Amazon marketplace sales are never store sales: they keep a row outside the total */
        const t = HD.sourceRows({ spend: spendRows, credit: storeOff ? [] : credit.rows, store: storeOff ? null : store.value, newCustomers: storeOff ? null : nc.value, outside: ['amazon'] });
        if (!t.rows.length) return h('div', { class: 'hm-src-empty' }, notConnected(storeOff ? 'No store and no ad platform to read yet. Connect them in brand settings.' : 'No spend and no sales in this window.'));
        const slug = encodeURIComponent(b.slug);
        const links = Object.fromEntries(['meta', 'google', 'tiktok', 'amazon'].map(id => [id, `#/brand/${slug}/ads/${id}`]));
        const notes = [];
        if (t.over) notes.push(h('span', { class: 'hm-warn' }, `Platforms claim ${money(t.credited)}, the store sold ${money(t.total.sales)}: ${money(t.over)} is claimed by more than one platform`));
        if (sFails.length) notes.push(h('span', { class: 'hm-warn' }, `${sFails.join(' and ')} spend did not load`));
        if (store.state === 'error') notes.push(h('span', { class: 'hm-warn' }, 'Store sales could not load, so there is no remainder row'));
        if (credit.pending && HD.connected(b, 'triple_whale')) notes.push(h('span', { class: 'muted' }, 'Sales so far: today is still being credited'));
        if (!storeOff && store.state !== 'error') notes.push(h('span', { class: 'muted' }, 'Store sales: ' + M.scopeOf(store).label));
        [spend, store].forEach(m => m.source && this.noteSource(m.source.id === 'mixed' ? 'mixed' : m.source.id, m.source.id === 'mixed' ? 'Ad platforms' : m.source.name, m.asOf, m.state));
        const view = isV7() ? salesSplit7({ t, model: model.id, spendFails: sFails, links, label: 'Sales by channel', partial: !!win.partial })
          : salesByChannel({ t, model: model.id, spendFails: sFails, links, label: 'Sales by channel', partial: !!win.partial });
        return h('div', { class: 'hm-src' }, view, notes.length ? h('div', { class: 'hm-src-notes' }, notes) : null);
      }, 'sales by channel'));
    holder.append(el);
    return holder;
  }

  /* ======================= top ads ======================= */
  adsBlock() {
    const b = this.b, model = this.model;
    const holder = h('div', { class: 'hb-blk' });
    const body = h('div');
    const el = block({ title: 'Top ads', range: winText(this.win), source: 'Spend: Meta · Sales: ' + modelLabel(model.id, 'meta'), brand: b.name,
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
        /* the 7 day read failed: nothing to show is the standard error box with a retry (the slot cleans the words);
           today's spend-only list stays with one plain line, never the backend's own error text */
        if (!r7.ok) {
          const today = list.filter(a => a.spend > 0);
          if (!today.length) throw new Error(r7.error || 'The ads read did not answer');
          const note = h('p', { class: 'hm-fn warn' }, 'Sales for today’s ads are not credited yet, and the last 7 days did not load. ' + HD.cleanError(r7.error));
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
      /* a video's picture plays it over the page (kit/admedia.js); a still stays a plain picture */
      const thumb = a => playThumb(a, a.thumb ? h('img', { src: a.thumb, alt: '', loading: 'lazy' }) : ic(a.mediaType === 'video' ? 'video' : 'image'), 'hm-th');
      /* whole dollars down a column that holds $1,000 or more (rule 5); ROAS names its model and says "under goal" in words */
      const fS = columnFormatter([...top.map(a => a.spend), sum('spend')]), fR = columnFormatter([...top.map(a => a.revenue), sum('revenue')]);
      const roasCell = v => (v == null ? '' : h('span', { class: 'hm-roas' }, h('b', { class: 'num' }, ratio(v)), gv != null && v < gv ? h('small', { class: 'hm-under' }, ' under goal') : null));
      const row = a => h('tr', null,
        h('th', { scope: 'row' }, h('span', { class: 'hm-ad' }, thumb(a), h('span', { class: 'hm-ad-n' }, h('b', null, a.name || 'Ad'), h('small', null, srcIcon('meta', { size: 12, tip: 'From Meta Ads: spend and delivery as Meta reports them; sales by the attribution model in use.' }), ' ', a.adsetName || a.campaign || '')))),
        h('td', { class: 'num' }, fS(a.spend)), h('td', { class: 'num' }, a.revenue != null ? fR(a.revenue) : NONE),
        h('td', { class: 'num' }, roasCell(a.roas)),
        h('td', { class: 'num' }, a.purchases != null ? String(a.purchases) : ''));
      const tbl = h('table', { class: 'hm-tbl' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Ad'), h('th', { scope: 'col', class: 'num' }, 'Spend'), h('th', { scope: 'col', class: 'num' }, 'Sales'), h('th', { scope: 'col', class: 'num' }, 'ROAS, ' + modelLabel(model.id, 'meta')), h('th', { scope: 'col', class: 'num' }, 'Orders'))),
        h('tbody', null, top.map(row)),
        h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, `Top ${top.length} of ${list.length} ads with spend`), h('td', { class: 'num' }, fS(sum('spend'))), h('td', { class: 'num' }, fR(sum('revenue'))), h('td', { class: 'num' }, sum('spend') ? ratio(sum('revenue') / sum('spend')) : ''), h('td', { class: 'num' }, String(sum('purchases'))))));
      const note = this._adsNote; this._adsNote = null;
      /* v7: ranked bars of credited sales, spend and ROAS beside; the table folded */
      if (isV7()) return h('div', null, adsRank7({ ads: top, thumb, goal: gv, model: model.id }), fold('Show the table', h('div', { class: 'hm-scroll' }, tbl)), note);
      return h('div', null, h('div', { class: 'hm-scroll' }, tbl), note);
    }, 'top ads'));
    holder.append(el);
    return holder;
  }

  /** The 3-day result inside a change's side sheet: the changed ad, ad set or campaign, 3 whole days before the
      change against the up to 3 whole days after it (Meta spend; sales, ROAS and orders by the model in use). */
  changeResultEl(r) {
    const b = this.b, model = this.model;
    const wrap = h('section', { class: 'hm-chr', 'aria-label': '3-day result' }, h('h3', null, '3-day result'), h('p', { class: 'muted hm-chr-s' }, 'Reading...'));
    M.changeResult(b, r, { model: model.id }).then(res => {
      const sub = wrap.querySelector('.hm-chr-s');
      if (res.state === 'none') { sub.textContent = 'Only an ad, ad set or campaign change has a result here.'; return; }
      if (res.state === 'error') { sub.textContent = 'The result did not load. ' + HD.cleanError(res.stateNote); return; }
      if (res.state === 'waiting' || !res.after) { sub.textContent = `Waiting: the first whole day after the change is ${HD.monthDay(res.firstDay)}.`; return; }
      const w = res.windows;
      sub.textContent = `${datesLabel(w.before.from, w.before.to)} against ${datesLabel(w.after.from, w.after.to)}${res.days < 3 ? ` (${res.days} of 3 days so far)` : ''} · Sales, ROAS and CPA: ${modelLabel(model.id, 'meta')}`;
      const B = res.before, A = res.after;
      const mf = columnFormatter([B.spend, A.spend, B.revenue, A.revenue, B.cpa, A.cpa], 'money');
      const rows = [['Spend', mf(B.spend), mf(A.spend)], ['Sales', mf(B.revenue), mf(A.revenue)], ['ROAS', ratio(B.roas), ratio(A.roas)],
        ['Orders', numText(B.purchases, 'count'), numText(A.purchases, 'count')], ['CPA', mf(B.cpa), mf(A.cpa)]];
      wrap.append(h('table', { class: 'hm-tbl hm-chr-t' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, ''), h('th', { scope: 'col' }, '3 days before'), h('th', { scope: 'col' }, res.days < 3 ? `${res.days} day${res.days === 1 ? '' : 's'} after` : '3 days after'))),
        h('tbody', null, rows.map(x => h('tr', null, h('th', { scope: 'row' }, x[0]), h('td', null, x[1]), h('td', null, x[2]))))));
    });
    return wrap;
  }

  /* ======================= changes ======================= */
  /** Changes (review.json "Changes"): a log table, newest first: When, Who, What, On. A row opens a side sheet
      (before and after when the log carries them, who, when, Undo). Duplicate log lines are folded, Meta's "Ad
      delivered" and billing rows are dropped, and money prints whole from $1,000 up. Read only: Undo says where it
      lives. */
  changesBlock(size = 'l') {
    const b = this.b, win = this.win;
    const holder = h('div', { class: 'hb-blk' });
    const body = h('div');
    const client = session().role === 'client';
    let showMeta = client ? false : !!settingNow('home:changes:meta', false);
    const tgl = h('button', { type: 'button', class: 'hm-tgl no-export', 'aria-pressed': String(showMeta) }, h('i', { class: 'hm-tgl-sw', 'aria-hidden': 'true' }), 'Show Meta events');
    const el = block({ title: 'Changes', cls: 'hm-chg', range: winText(win), source: 'The change log', brand: b.name,
      actions: [client ? null : tgl, h('a', { class: 'hm-link', href: `#/brand/${encodeURIComponent(b.slug)}/changes/index` }, 'All changes', ic('chevron-right'))].filter(Boolean) }, body);
    let got = null;
    const box = h('div');
    const multi = win.from !== win.to;
    const when = r => (multi ? HD.monthDay(localDate(b.tz, Date.parse(r.at))) + ', ' : '') + timeIn(b.tz, r.at);
    const undo = () => { const bt = h('button', { type: 'button', class: 'hm-undo no-export', 'aria-label': 'Undo opens in the live app' }, ic('undo'), 'Undo'); bt.addEventListener('click', e => { e.stopPropagation(); toast('Undo opens in the live app. This preview only reads.'); }); tooltip(bt, 'Opens in the live app'); return bt; };
    const open = r => {
      const ba = HD.beforeAfter(r.summary);
      const dl = (k, v) => (v ? [h('dt', null, k), h('dd', null, v)] : []);
      drawer({ title: M.plainStatus(HD.wholeMoney(r.summary || r.category || 'Change')), sub: when(r), width: 460,
        body: h('div', { class: 'hm-chs' }, h('dl', null, ...dl('Who', r.actor || 'Unknown'), ...dl('When', HD.longWeekday(localDate(b.tz, Date.parse(r.at))) + ', ' + HD.monthDay(localDate(b.tz, Date.parse(r.at))) + ', ' + timeIn(b.tz, r.at)),
          ...dl('On', [r.objectType, r.objectName].filter(Boolean).join(': ')), ...dl('Before', ba && ba.before), ...dl('After', ba && ba.after), ...dl('Why', r.clientWhy || r.reason),
          ...dl('Log rows', r.echoes ? String(r.echoes + 1) + ' folded into one' : null)),
          r.manual && !client ? undo() : null, this.changeResultEl(r)) });
    };
    const paint = () => {
      const { rows, billing, capped } = got;
      const isMeta = r => !r.manual && (!r.actor || /^(meta|facebook|google|google ads|system|automated)\b/i.test(String(r.actor).trim()));
      const team = rows.filter(r => !isMeta(r)), metaN = rows.length - team.length;
      const list0 = showMeta ? rows : team;
      const cap = size === 'wide' ? 8 : 6;
      /* an empty window carries no zero counts in its sub line */
      el.querySelector('.eb-meta').textContent = !rows.length ? winText(win) : `${winText(win)} · ${team.length} team change${team.length === 1 ? '' : 's'}${client || !metaN ? '' : ` · ${metaN} Meta event${metaN === 1 ? '' : 's'}${showMeta ? '' : ' hidden'}`} · newest first`;
      if (!list0.length) { box.replaceChildren(h('p', { class: 'muted hm-empty' }, (showMeta ? 'No changes in this window.' : 'No team changes in this window.') + (billing ? ` ${billing} billing ${billing === 1 ? 'row is' : 'rows are'} in All changes.` : ''))); return; }
      const tr = r => {
        const row = h('tr', { class: isMeta(r) ? 'meta' : null, tabindex: '0', role: 'button', 'aria-label': `${HD.wholeMoney(r.summary || 'Change')}, ${r.actor || ''}, ${when(r)}. Open the details.` },
          h('td', { class: 'hm-ch-t' }, when(r)),
          h('td', { class: 'hm-ch-who' }, r.actor || ''),
          h('td', { class: 'hm-ch-what' }, h('span', { class: 'hm-ch-wi' }, HD.changePlatform(r) ? srcIcon(HD.changePlatform(r), { size: 14, tip: 'Changed on ' + sourceName(HD.changePlatform(r)) + ', from the change log.' }) : null, M.plainStatus(HD.wholeMoney(r.summary || r.category || 'Change')))),
          h('td', { class: 'hm-ch-on' }, r.objectType && r.objectType.toLowerCase() !== 'account' ? r.objectName || '' : ''));
        row.addEventListener('click', () => open(r));
        row.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r); } });
        return row;
      };
      const tbl = h('table', { class: 'hm-tbl hm-chtbl' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'When'), h('th', { scope: 'col' }, 'Who'), h('th', { scope: 'col' }, 'What'), h('th', { scope: 'col' }, 'On'))),
        h('tbody', null, list0.slice(0, cap).map(tr)));
      /* v7: a log reads as a list (time, what, who and on what under it), never a table */
      const v7list = () => h('ol', { class: 'hm-chlog' }, list0.slice(0, cap).map(r => {
        const li = h('li', { class: isMeta(r) ? 'meta' : null, tabindex: '0', role: 'button', 'aria-label': `${HD.wholeMoney(r.summary || 'Change')}, ${r.actor || ''}, ${when(r)}. Open the details.` },
          h('span', { class: 'hm-chlog-t' }, when(r)),
          h('span', { class: 'hm-chlog-w' }, h('b', null, HD.changePlatform(r) ? srcIcon(HD.changePlatform(r), { size: 14 }) : null, M.plainStatus(HD.wholeMoney(r.summary || r.category || 'Change'))),
            h('small', null, [r.actor, r.objectType && r.objectType.toLowerCase() !== 'account' ? r.objectName : null].filter(Boolean).join(' · '))));
        li.addEventListener('click', () => open(r));
        li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r); } });
        return li;
      }));
      box.replaceChildren(isV7() ? v7list() : h('div', { class: 'hm-scroll' }, tbl), list0.length > cap ? h('p', { class: 'hm-fn' }, `${list0.length - cap} more in All changes`) : h('span'), capped && !client ? h('p', { class: 'hm-fn warn' }, 'The change log holds more rows than one read brings back.') : h('span'));
    };
    tgl.addEventListener('click', () => { showMeta = !showMeta; tgl.setAttribute('aria-pressed', String(showMeta)); saveSetting('home:changes:meta', showMeta); if (got) paint(); });
    body.append(slot('row', async () => {
      const c = await M.changes(b, win);
      if (c.state === 'error') throw new Error(c.stateNote || 'The change log did not answer');
      /* billing rows and Meta's delivery and billing notices are not changes */
      const all = c.rows.filter(r => r.category !== 'billing' && !HD.isNoise(r));
      const { rows, echoes } = HD.foldChanges(all);
      got = { rows: HD.foldSame(rows), echoes, billing: c.rows.length - all.length, capped: c.capped };
      paint();
      return box;
    }, 'the changes'));
    holder.append(el);
    return holder;
  }

  /* ======================= ad spend ======================= */
  /** Ad spend (review.json "Ad spend", was "Ad spend by source"): one ranked bar list (kit/bar.js), a row per
      platform with spend, length to the largest row, value and share; the total equals the Ad spend tile. */
  spendSrcBlock() {
    const b = this.b, win = this.win;
    const holder = h('div', { class: 'hb-blk' });
    const el = block({ title: 'Ad spend', range: winText(win), source: 'Spend: each platform', brand: b.name, tag: 'h3' },
      slot('card', async () => {
        const [m, fails] = await Promise.all([this.metric('ad_spend', win, { ...this.opts, series: false, goal: false }), this.spendFail(win)]);
        if (m.state === 'not_connected') return notConnected('No ad platform is connected');
        const rows = (m.breakdown && m.breakdown.rows || []).filter(r => !r.negative && r.value > 0).sort((x, y) => y.value - x.value)
          .map(r => ({ id: r.id, label: r.id === 'extra' ? 'Other ad costs' : r.label, logo: r.id === 'extra' ? 'app' : r.id, value: r.value }));
        if (!rows.length) return h('p', { class: 'muted hm-empty' }, 'No ad spend in this window.');
        if (isV7()) {
          /* v7: ranked bars with share, each platform's ROAS beside (credited sales by the model in use), the total and
             Store MER at the foot. Spend stays the platforms' own; the rows are metrics.js sourceRows */
          const o = { compare: 'none', series: false, goal: false };
          const [store, mer, credit] = await Promise.all([this.metric('store_sales', win, o), this.metric('store_mer', win, o), HD.creditBySource(b, win, this.model.send).catch(() => ({ rows: [] }))]);
          const storeOff = !HD.connected(b, 'shopify', 'triple_whale') || store.state === 'not_connected';
          const t = HD.sourceRows({ spend: rows.map(r => ({ id: r.id, label: r.label, value: r.value })), credit: storeOff ? [] : credit.rows || [], store: storeOff ? null : store.value, outside: ['amazon'] });
          return h('div', { class: 'hm-sc' }, spendRank7({ t, total: m.value, fails, mer: storeOff || mer.value == null ? null : mer.value, model: this.model.id }),
            fails.length ? h('p', { class: 'hm-fn warn' }, fails.join(' and ') + ' spend did not load') : null);
        }
        const bl = barList({ rows, format: 'money', share: true, label: 'Ad spend by platform', cur: b.currency });
        const total = h('div', { class: 'hm-sp-tot' }, h('span', null, 'Total'), fails.length ? h('b', { class: 'hm-warn', title: fails.join(' and ') + ' spend did not load' }, 'Incomplete') : h('b', { class: 'num' }, money(m.value)));
        return h('div', { class: 'hm-sc' }, bl.el, total, bl.note ? h('p', { class: 'hm-fn muted' }, bl.note) : null,
          fails.length ? h('p', { class: 'hm-fn warn' }, fails.join(' and ') + ' spend did not load') : null);
      }, 'ad spend'));
    holder.append(el);
    return holder;
  }

  /* ======================= new customers ======================= */
  newCustBlock() {
    const b = this.b, win = this.win, model = this.model;
    const holder = h('div', { class: 'hb-blk' });
    const one = win.from === win.to;
    const info = this.grainInfo();
    const el = block({ title: 'New customers', range: winText(win) + (one ? '' : ' · ' + grainLabel(info.grain)) + ' · ' + modelLabel(model.id, 'meta'), source: 'Store · by channel: ' + modelLabel(model.id, 'meta'), brand: b.name, tag: 'h3' },
      slot('card', async () => {
        if (!HD.connected(b, 'shopify', 'triple_whale')) return notConnected('The store is not connected');
        const [m, credit] = await Promise.all([this.metric('new_customers', win, { ...this.opts, series: true, goal: false }), HD.creditBySource(b, win, model.send).catch(() => ({ rows: [] }))]);
        if (m.state === 'error') throw new Error(m.stateNote || 'The store read did not answer');
        const top = h('div', { class: 'hm-sc-top' }, bigNumber({ value: m.value, format: 'count', size: 'tile', label: 'New customers' }),
          m.compare && m.compare.deltaPct != null ? h('div', { class: 'hm-cmp' }, changeChip({ key: 'new_customers', change: m.compare.deltaPct, label: 'vs ' + m.compare.window.label }), h('span', null, `${m.compare.window.label} ${fmtValue(m.compare.value, 'count')}`)) : null);
        let chart = null;
        if (!one && m.series && m.series.length > 1) {
          const g = info.grain, bk = bucketize(m.series, g, { from: win.from, to: win.to });
          const cw = m.compare && m.compare.window && m.compare.window.from ? m.compare.window : null;
          const cb = cw && m.compareSeries ? bucketize(m.compareSeries, g, { from: cw.from, to: cw.to }) : null;
          chart = grainChart({ grain: g, series: bk, compare: cb ? bk.map((x, i) => (cb[i] ? cb[i].value : null)) : null, compareLabel: cw ? datesLabel(cw.from, cw.to) : 'Compare', format: 'count', width: isPhone() ? 420 : 720, height: isPhone() ? 160 : 200, lit: -1, title: 'New customers ' + grainLabel(g) }).el;
        }
        const LBL = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', email: 'Email and SMS', amazon: 'Amazon' };
        const rows = (credit.rows || []).filter(r => r.nc > 0 && r.id !== 'rest').sort((x, y) => y.nc - x.nc);
        /* NUM-5 (review 2026-12-01): the channels overlap (one customer credited to two channels counts in each), so
           they are not summed, carry no share and no "Not credited to an ad" row is worked out from them. */
        const list = rows.length ? barList({ rows: rows.map(r => ({ id: r.id, label: LBL[r.id] || r.label || r.id, logo: r.id === 'email' ? 'klaviyo' : r.id, value: r.nc })),
          format: 'count', share: false, label: 'New customers by channel' }).el : null;
        const note = rows.length ? h('p', { class: 'hm-note muted' }, HD.NC_OVERLAP_NOTE) : null;
        return h('div', { class: 'hm-sc' }, top, chart, list, note);
      }, 'new customers'));
    holder.append(el);
    return holder;
  }

  /* ======================= coming up ======================= */
  /** Coming up (review.json, keep): a day ruler for the next 14 days, sale phases on the top lane as an orange
      outline (dates, not data), scheduled changes on the bottom lane, a dashed line at today. */
  comingBlock() {
    const b = this.b, today = this.today;
    const holder = h('div', { class: 'hb-blk' });
    const el = block({ title: 'Coming up', range: `${datesLabel(today, addDays(today, 13))}`, source: 'The sale plan and scheduled changes', brand: b.name,
      actions: [h('a', { class: 'hm-link', href: `#/brand/${encodeURIComponent(b.slug)}/plan/index` }, 'Plan', ic('chevron-right'))] },
      slot('row', async () => {
        const s = await HD.seasonOf(b);
        if (s.state === 'error') throw new Error('The sale plan did not answer');
        const phases = [...(s.phases || [])];
        if (s.sale && s.sale.start && !phases.some(p => p.start === s.sale.start && p.end === s.sale.end)) phases.unshift({ name: s.sale.name || 'Sale', start: s.sale.start, end: s.sale.end });
        const changes = (s.scheduled || []).filter(x => x && x.at && x.what).map(x => ({ date: localDate(b.tz, Date.parse(x.at)), at: x.at, title: x.what }));
        const tl = timeline({ phases, changes, today, days: 14, timeText: at => timeIn(b.tz, at) });
        if (!tl.querySelector('.hm-tl-row')) return h('p', { class: 'muted hm-empty' }, 'Nothing scheduled in the next 14 days.');
        return tl;
      }, 'coming up'));
    holder.append(el);
    return holder;
  }
}
