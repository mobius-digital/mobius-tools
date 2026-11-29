/* Home (brand). Mockup D, Ember Night, on live data: the live day hero (one giant number, the hourly bar
   chart with the running MER and last week's same day, any day by the arrows), Store MER against goal, month pace,
   spend and sales by source that add up, KPI tiles, top ads, changes and what is coming up. Every block is a tile in
   the kit tile grid (move, resize, add, remove, custom tiles; saved per person and brand). A metric tile opens the
   metric panel (?panel=<key>). Read only: nothing here sends anything; Undo is visual and says where it lives.
   Numbers come from metrics.js, plus pages/home/homedata.js (local helper, listed to move into metrics.js). */

import { h, ic, svgNode, addStyles, tooltip, toast, dataTable, segmented,
  bigNumber, numText, grainFor, grainLabel, bucketize, bucketRatio, bucketLabel, bucketStart, stepPoint, grainChart, dayTag, lastLoadedChart, grainToggle } from '../../kit.js';
import { lineArea, barsChart, bullet, splitBar, sourceColor, spark, pointName } from '../../kit/ember.js';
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
import { session } from '../../session.js';
import * as HD from './homedata.js';
import { HOME_CSS } from './style.js';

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
const BLOCKS = [
  { key: 'blk_hourly', label: 'Store sales', group: 'Blocks' },
  { key: 'blk_pace', label: 'Month pace', group: 'Blocks' },
  { key: 'blk_mer', label: 'Store MER', group: 'Blocks' },
  { key: 'blk_sources', label: 'Spend and sales by source', group: 'Blocks' },
  { key: 'blk_ads', label: 'Top ads', group: 'Blocks' },
  { key: 'blk_spendsrc', label: 'Spend by source', group: 'Blocks' },
  { key: 'blk_newcust', label: 'New customers by source', group: 'Blocks' },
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
  { key: 'orders', size: 's' }, { key: 'aov', size: 's' }, { key: 'new_customer_mer', size: 's' }, { key: 'cac', size: 's' },
  { key: 'blk_ads', size: 'l' }, { key: 'blk_spendsrc', size: 's' }, { key: 'blk_newcust', size: 's' },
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
const logo = (id, size = 16) => (id ? svgNode(sourceLogo(id, size)) : null);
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
const STORE_DEP = ['store_sales', 'orders', 'new_customers', 'aov', 'store_mer', 'new_customer_mer', 'cac'];
const SPEND_KEYS = ['ad_spend', 'store_mer', 'new_customer_mer', 'cac'];
const RATE_KEYS = ['aov', 'store_mer', 'new_customer_mer', 'cac'];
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
/** The Store MER bullet with hover and keyboard focus reading value, goal and break-even. The kit bullet carries its
    own tooltip now; an older kit without one gets it here. */
function bulletTip(o) {
  const node = bullet(o);
  if (!node.hasAttribute('tabindex')) {
    node.setAttribute('tabindex', '0');
    tooltip(node, () => [o.label + ' ' + ratio(o.value), o.goal != null ? 'Goal ' + ratio(o.goal) : null, o.breakEven != null ? 'Break-even ' + ratio(o.breakEven) : null].filter(Boolean).join(' · '));
  }
  return node;
}
/** The hero number fits its panel: the font is capped by the panel width over the number's length (CSS container
    units), so a 7 or 8 figure month never runs past the divider into the chart. */
function fitHero(hero, v) {
  if (!hero || v == null) return;
  const n = money(v).length;
  hero.style.setProperty('--hm-k', (1 / (0.6 * Math.max(4, n))).toFixed(4));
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
      actions: [shareButton({ page: true, title: 'Home', range: this.win.dates, source: 'Store: ' + (this.storeName || 'Shopify') + ' · Spend: each platform · Credited sales: ' + modelLabel(this.model.id, 'meta'), brand: this.b.name, target: () => page })] });
  }

  draw() {
    const page = h('div', { class: 'hm' + (this.promo ? ' promo' : '') }, h('div', { class: 'ember-bleed', 'aria-hidden': 'true' }));
    this.root.append(page);
    this.head();
    const grid = tileGrid({ id: 'home', brandId: this.b.id, catalog: CATALOG_LIST, defaults: DEFAULTS,
      shapes: ['number', 'spark', 'bars', 'line', 'split'],
      toolbar: [h('span', { class: 'hm-tb-note' }, winText(this.win))],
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
      /* a ratio tile draws its break-even too (New customer MER reads the brand's be_new from War Room standing) */
      if (key === 'new_customer_mer' || key === 'store_mer') { const be = await breakEvenFor(this.b, key).catch(() => null); if (be && be.value != null) x.be = +be.value; }
      Object.assign(x, await this.trendFor(key, m));
      const el = this.tileView(key, shown, size, x);
      if (key === 'ad_spend' && m.breakdown && m.breakdown.rows.length > 1 && (!opt.shape || opt.shape === 'split')) {
        el.append(splitBar({ rows: m.breakdown.rows.map(r => ({ id: r.id === 'extra' ? 'other' : r.id, label: r.label, value: r.value })), format: 'money', label: 'Ad spend by source', legend: false }));
      }
      return el;
    }, opt.title || (CATALOG[key] || {}).label || key);
  }
  /** The tile's trend line and, where the trend sets it, its change chip and compare line:
      -> { series, ghost, ghostLabel, chartNote, chip?, cmp? } (series empty when there is nothing to draw). */
  async trendFor(key, m) {
    const x = {};
    const oneDay = this.win.from === this.win.to;
    const day = this.win.to, isToday = day === this.today;
    const better = (CATALOG[key] || {}).better;
    const good = better == null ? null : better !== 'down';
    const kind = HD.trendKind({ key, oneDay, grain: this.grainInfo().grain });
    if (kind === 'hour') {
      const pair = await this.dayPair(day);
      const cmpLabel = pair && pair.c ? (isToday ? cmpWord(pair.kind) : dayName(pair.cd)) : '';
      const ht = pair ? HD.hourTrend(key, pair, { value: key === 'store_mer' ? m.value : null, isToday, dayLabel: dayName(day), cmpLabel }) : null;
      if (ht) {
        x.series = ht.series; x.ghost = ht.ghost; x.ghostLabel = isToday ? cmpLabel.replace(/^s/, 'S') : cmpLabel; x.chartNote = ht.caption; x.hourly = true;
        /* today: the same completed hours on both days; a closed day keeps the metric's own compare (same read as the number) */
        if (ht.change && ht.change.deltaPct != null && (isToday || !(m.compare && m.compare.deltaPct != null))) {
          x.chip = deltaChip({ change: ht.change.deltaPct, good, label: isToday ? cmpLabel : 'vs ' + cmpLabel });
          const w = isToday ? cmpLabel : cmpLabel;
          x.cmp = `${w[0].toUpperCase() + w.slice(1)} ${shownNum(ht.change.then, m.format)}`;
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
      /* the read carried no compare days (New customer MER, CAC): read the compare window as its own window, same grain */
      if (!x.ghost && cw && cw.from && cw.to) {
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
    if (oneDay) {
      /* one day and no hourly read: the last 7 whole days by day, the 7 before them dashed, and the caption says so */
      const end = isToday ? addDays(this.today, -1) : day;
      const w7 = windowFor(this.b, { preset: 'custom', from: addDays(end, -6), to: end });
      const [m7, f7] = await Promise.all([this.metric(key, w7, { compare: 'prev', goal: false, breakdown: false }).catch(() => null), SPEND_KEYS.includes(key) ? this.spendFail(w7) : []]);
      /* a platform's spend missing from these days would draw false points (a $1.84 CAC): no chart, said in the foot */
      if (f7.length) { x.chartNote = `${HD.LAST7_CAPTION}: ${f7.join(' and ')} spend did not load`; return x; }
      if (m7 && m7.series && m7.series.length > 1) {
        x.series = m7.series;
        x.ghost = m7.compareSeries && m7.compareSeries.length ? m7.compareSeries.map(p => p.value) : null;
        if (!x.ghost) {
          /* the read's prev block carries no days: read the 7 days before as their own window (same grain) */
          const wp = windowFor(this.b, { preset: 'custom', from: addDays(end, -13), to: addDays(end, -7) });
          const [mp, fp] = await Promise.all([this.metric(key, wp, { compare: 'none', goal: false, breakdown: false }).catch(() => null), SPEND_KEYS.includes(key) ? this.spendFail(wp) : []]);
          if (!fp.length && mp && mp.series && mp.series.length > 1) x.ghost = mp.series.map(p => p.value);
        }
        x.ghostLabel = 'The 7 days before';
        x.chartNote = HD.LAST7_CAPTION + (x.ghost ? ' · dashed: the 7 days before' : '');
        x.last7 = true;
        /* the day view's compare line and chip on today: the newest whole day in the 7 (yesterday), never a part day
           against a whole one; a count so far has no honest whole day compare */
        const last = [...m7.series].reverse().find(p => p.value != null);
        if (last && isToday) {
          x.cmp = `Yesterday ${shownNum(last.value, m.format, m.currency)}${RATE_KEYS.includes(key) ? '' : ', whole day'}`;
          if (RATE_KEYS.includes(key) && m.value != null && last.value) x.chip = deltaChip({ value: m.value, prev: last.value, good, label: 'vs yesterday' });
        }
      }
    }
    return x;
  }
  /** Tile view (mockup D): logo, name, change chip; the whole number; the compare line; the trend (a small line at
      Small and Medium; at Large and Wide a full chart with axes, the compare line dashed and hover); the source line.
      A number under its goal says "under goal" in words and drops the brand fill. */
  tileView(key, m, size, x = {}) {
    const st = m.state || 'ok';
    const better = (CATALOG[key] || {}).better;
    const live = st === 'ok' || st === 'stale' || st === 'partial_day';
    const chip = x.chip !== undefined ? x.chip : live && m.compare && m.compare.deltaPct != null ? deltaChip({ change: m.compare.deltaPct, good: better == null ? null : better !== 'down', label: 'vs ' + m.compare.window.label }) : null;
    const goal = m.goal && m.goal.value != null ? +m.goal.value : null;
    const status = live && m.value != null && goal != null ? HD.goalStatus(m.value, goal, better === 'down' ? 'down' : 'up') : null;
    const head = h('div', { class: 'ht-h' }, logo(m.source && m.source.id, 14), h('span', { class: 'ht-l' }, m.label), h('span', { class: 'sp' }), chip);
    let val;
    if (st === 'not_connected') val = h('div', { class: 'ht-v' }, h('span', { class: 'hm-off' }, ic('plug'), 'Not connected', h('a', { class: 'hm-conn', href: '#/settings/connections' }, 'Connect')));
    else if (st === 'error') val = h('div', { class: 'ht-v' }, h('span', { class: 'hm-off' }, ic('alert'), 'Could not load'));
    else val = h('div', { class: 'ht-v' }, bigNumber({ value: m.value, format: m.format, cur: m.currency, size: 'tile', label: m.label, tone: status === 'under' ? 'muted' : null }),
      status === 'under' ? h('span', { class: 'hm-under' }, ic('arrow-down'), 'under goal') : null);
    /* a day view never prints the metrics layer's "not read by the hour" note as its compare line */
    if (x.cmp == null && m.compareNote && /by the hour/i.test(m.compareNote)) x.cmp = '';
    const cmp = x.cmp != null ? x.cmp : live && m.compare && m.compare.value != null ? `${m.compare.window.label} ${shownNum(m.compare.value, m.format, m.currency)}` : live && m.compareNote ? m.compareNote : '';
    const series = (x.series || []).filter(p => p && p.value != null);
    const chart = live && series.length > 1 ? h('div', { class: 'ht-c' + (size === 'l' || size === 'wide' ? ' big' : '') }, this.trendChart(m, x, series, size, goal)) : null;
    const foot = x.foot || [srcText(m.source), x.chartNote || (m.window && m.window.dates)].filter(Boolean).join(' · ');
    return h('div', { class: 'ht' + (status === 'under' ? ' miss' : '') + (st === 'error' ? ' err' : '') + (size === 'l' || size === 'wide' ? ' ht-big' : ''), dataset: { key, trend: x.hourly ? 'hour' : x.last7 ? 'last7' : series.length ? 'grain' : 'none' } }, head, val,
      h('p', { class: 'ht-cmp num', title: cmp || null }, cmp || ' '), chart, h('p', { class: 'ht-f', title: foot }, foot));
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
    return spark(series.map(p => p.value), {
      labels: tips, ghost: x.ghost || null, ghostLabel,
      ...(mark ? { goal: mark.value, goalLabel: mark.label } : {}),
      format: m.format, width: 280, height: 52, label });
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
    if (t.shape !== 'split' || t.key === 'ad_spend') return this.metricTile(t.key, size, { title: t.title || null, shape: t.shape === 'number' || t.shape === 'spark' ? null : t.shape });
    return slot('tile', async () => {
      const m = await this.metric(t.key);
      const title = t.title || m.label;
      const inner = await this.metricTile(t.key, size, { title });
      const split = m.breakdown && m.breakdown.kind === 'sum' ? splitBar({ rows: m.breakdown.rows.filter(r => !r.negative).map(r => ({ id: r.id, label: r.label, value: r.value })), format: m.format, label: title }) : notConnected('This data point has no split');
      return h('div', { class: 'hm-ct' }, inner, split);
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

  /* ---------- 2+ days: one bar per day, week or month; the left panel steps by the same unit ---------- */
  async drawBuckets(info, { quiet = false } = {}) {
    const b = this.b, win = this.win, g = info.grain, inner = this.heroInner, my = (this.heroRun = (this.heroRun || 0) + 1);
    if (quiet) { inner.setAttribute('aria-busy', 'true'); inner.classList.add('hm-busy'); }
    let sales, spend, nc, fails;
    try {
      const o = { ...this.opts, series: true, goal: false, breakdown: false };
      [sales, spend, nc, fails] = await Promise.all([this.metric('store_sales', win, o), this.metric('ad_spend', win, { ...o, compare: 'none' }), this.metric('new_customers', win, { ...o, compare: 'none' }), this.spendFail(win)]);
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
    /* the picked bucket: the address day when it sits in this window at this grain, else the newest bucket */
    const want = bucketStart(this.day && this.day >= win.from && this.day <= win.to ? this.day : win.to, g);
    let at = bk.findIndex(x => x.key === want);
    if (at < 0) at = bk.length - 1;
    const cur = bk[at] || null, then = cb && cb[at] ? cb[at] : null;
    const unit = { day: 'day', week: 'week', month: 'month' }[g];
    const name = x => (x ? (g === 'day' ? dayName(x.key) : bucketLabel(x, g)) + (x.full === false ? ` (${x.days} days)` : '') : '');
    const go = dir => { const n = bk[at + dir]; if (n) this.setDay(n.key); };
    const prev = h('button', { type: 'button', class: 'hm-daybtn', 'aria-label': `Previous ${unit}${bk[at - 1] ? ', ' + name(bk[at - 1]) : ''}`, disabled: at > 0 ? null : '' }, ic('chevron-left'));
    const next = h('button', { type: 'button', class: 'hm-daybtn', 'aria-label': `Next ${unit}${bk[at + 1] ? ', ' + name(bk[at + 1]) : ''}`, disabled: at < bk.length - 1 ? null : '' }, ic('chevron-right'));
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    const partial = cur && cur.to === this.today;
    const hero = storeOff ? h('div', { class: 'hero' }, h('span', { class: 'hero-l' }, 'Store sales'), notConnected('The store is not connected. Connect Shopify or Triple Whale in brand settings.'))
      : heroNumber({ value: cur ? cur.value : null, format: 'money', label: partial ? 'Store sales · today so far included' : 'Store sales', sub: cur && cur.value != null ? [datesLabel(cur.from, cur.to), srcText(ss), M.scopeOf(sales).label].filter(Boolean).join(' · ') : null });
    fitHero(hero, cur && cur.value);
    const cmpName = cw ? (then ? datesLabel(then.from, then.to) : cw.label) : null;
    const asked = this.opts.compare && this.opts.compare !== 'none';
    const cmpLine = !cw ? h('div', { class: 'hm-cmp muted' }, asked ? 'Compare did not load' : 'No compare picked')
      : cur && then && then.value > 0 && cur.value != null ? h('div', { class: 'hm-cmp' }, deltaChip({ value: cur.value, prev: then.value, label: 'vs ' + cmpName }), h('span', null, `${cmpName} ${money(then.value)}`))
        : h('div', { class: 'hm-cmp muted' }, '');
    const bs = cur ? sp.get(cur.key) : null, bn = cur ? nn.get(cur.key) : null;
    const inc = fails.length ? 'Incomplete' : null;
    const statsEl = h('div', { class: 'hm-stats' },
      stat('Ad spend', inc || (bs != null ? money(bs) : NONE), inc ? fails.join(' and ') + ' spend did not load' : null),
      stat('New customers', storeOff ? 'Not connected' : bn != null ? fmtValue(bn, 'count') : NONE),
      stat('Cost per new customer', inc || (storeOff ? 'Not connected' : bs != null && bn > 0 ? money(bs / bn) : NONE)),
      stat('Store MER', inc || (storeOff ? 'Not connected' : cur && cur.value != null && bs > 0 ? ratio(cur.value / bs) : NONE), 'Store sales / ad spend'));
    const chipsEl = h('div', { class: 'hm-chips' }, [storeOff ? null : ss, spend && spend.source].filter(Boolean).map(s => { const c = h('span', { class: 'hm-chip', tabindex: s.note ? '0' : null }, logo(s.id, 14), s.name); if (s.note) tooltip(c, s.note); return c; }));
    const left = h('div', { class: 'hm-hl' }, h('div', { class: 'hm-dayrow' }, prev, h('b', { class: 'hm-day' }, name(cur)), next), hero, cmpLine, phone ? null : statsEl, phone ? null : chipsEl);

    const right = h('div', { class: 'hm-hr' });
    const title = 'Store sales';
    const meta = `${win.dates} · ${grainLabel(g)} · Sales: ${srcText(ss) || 'store'}${cw ? ' · Dashed: ' + datesLabel(cw.from, cw.to) : ''}`;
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
      const c = grainChart({ grain: g, series: bk, compare: cb ? bk.map((x, i) => (cb[i] ? cb[i].value : null)) : null, compareLabel: cw ? datesLabel(cw.from, cw.to) : 'Compare',
        lit: at, format: 'money', width: phone ? 420 : 920, height: phone ? 200 : 400, title: `Store sales ${grainLabel(g)}, ${win.dates}`, phone });
      const wrap = c.el.querySelector ? (c.el.matches('.chwrap') ? c.el : c.el.querySelector('.chwrap')) : null;
      if (wrap) {
        const svg = wrap.querySelector('svg');
        svg.style.cursor = 'pointer';
        svg.addEventListener('click', e => { const r = e.target.closest && e.target.closest('.bc-b'); const i = r ? +r.dataset.i : -1; const on = svg.querySelector('.bc-b.on'); const k = i >= 0 ? i : on ? +on.dataset.i : -1; if (bk[k]) this.setDay(bk[k].key); });
        wrap.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const on = svg.querySelector('.bc-b.on'); if (on && bk[+on.dataset.i]) this.setDay(bk[+on.dataset.i].key); });
      }
      right.append(c.el);
    }
    inner.replaceChildren(...[left, right, phone ? h('div', { class: 'hm-tail' }, statsEl, chipsEl) : null].filter(Boolean));
  }

  /* ---------- one day: by hour (bars with the running MER line on a desktop, plain bars on a phone) ---------- */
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
      : heroNumber({ value: d.total, format: 'money', label: isToday ? 'Store sales · live' : 'Store sales', live: isToday, sub: d.total != null ? [rangeT, srcText(d.source), M.scopeOf(d).label].filter(Boolean).join(' · ') : null });
    fitHero(hero, d.total);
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
    const title = 'Sales by hour';
    const meta = storeOff ? `${isToday ? 'Today' : dayName(day)} · Sales: the store is not connected`
      : `${isToday ? 'Today' : dayName(day)}, ${rangeT} · by hour · Sales: ${srcText(d.source) || 'store'}${!d.mer ? '' : rb.factor != null ? ' · MER: Store MER, by the hour from Triple Whale' : ' · MER: Triple Whale sales over Triple Whale spend, by hour'}`;
    const shr = shareButton({ target: () => this.heroBox, title, range: dayName(day), source: meta, brand: b.name });
    const viewSeg = d.sales && !this.promo ? segmented([{ id: 'hour', label: 'By hour' }, { id: 'run', label: 'Running total' }], view, id => { saveSetting('home:hourly:view', id); this.drawHero({ quiet: true }); }, { label: 'Chart view', size: 'sm' }) : null;
    if (viewSeg) viewSeg.classList.add('no-export');
    right.append(h('header', { class: 'eb-h' }, h('div', { class: 'eb-t' }, h('h2', { class: 'eb-title' }, title), h('p', { class: 'eb-meta' }, phone && !storeOff ? `by hour · Sales: ${srcText(d.source)}${d.mer ? ' · MER: ' + (rb.factor != null ? 'Store MER' : 'Triple Whale') : ''}` : meta)), h('div', { class: 'eb-r' }, viewSeg, shr)));
    const dayChart = (hrs, dd, o = {}) => {
      const dayLabel = dd === this.today ? 'Today' : dayTag(dd);
      /* phone: bars by hour drawn here so the legend names the day and only the current hour is lit (a closed day
         lights none); the kit's phone branch says "This period" and lights 11 PM (listed in needs_shared) */
      if (phone) {
        const series = (hrs || []).slice(0, 24).map((v, i) => ({ key: i, label: String(i), value: v }));
        const now = o.now != null ? o.now : null;
        const el = barsChart({ series, compare: o.lastWeek || null, compareLabel: o.lastLabel || 'Compare', seriesLabel: dayLabel, format: 'money', width: 420, height: 200, title: 'Sales by hour, ' + dayName(dd),
          lit: now != null ? now : -1, ticks: [0, 6, 12, 18, 23], tick: p => hourLabel(+p.key).replace(' ', ''), tipLabel: p => hourLabel(+p.key) + (now === +p.key ? ' so far' : '') });
        return { el, kind: 'bars', unit: null, grain: 'hour' };
      }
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
      right.append(lineArea({ series: toPts(HD.cumulative(d.sales)), compare: ref && ref.sales ? toPts(HD.cumulative(ref.sales)) : null, format: 'money', height: phone ? 220 : 300, width: phone ? 420 : 920,
        extra: est ? [{ series: toPts(est), label: 'Estimate at ' + refName + '’s shape' }] : null, tick: p => p.label,
        title: 'Store sales running total, ' + dayName(day), seriesLabel: isToday ? 'Today' : HD.weekday(day), compareLabel: refName }));
      right.append(h('p', { class: 'hm-fn' }, 'Running total of store sales by the end of each hour.' + (est ? ' The dotted line is an estimate: the hours still to come at ' + refName + '’s pace, scaled by how today runs against it so far.' : '')));
    } else {
      const c = dayChart(d.sales, day, { lastWeek: lw.sales || null, mer: rb.mer, goal: goalV, breakEven: beV, now: isToday ? d.now : null, promo: this.promo,
        lastLabel: `${lastName}, ${HD.monthDay(lastDay)}`, showMer: lines.mer !== false, showLast: lines.last !== false, onToggle: s => saveSetting('home:hourly:lines', s) });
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
        goal && goal.value != null && goal.rung === 'brand' ? goalName(goal.name) : null,
        beV || c.kind !== 'hour' ? null : 'No break-even set'].filter(Boolean);
      if (foot.length) right.append(h('p', { class: 'hm-fn' }, foot.join(' · ')));
    }
    inner.replaceChildren(...[left, right, phone ? h('div', { class: 'hm-tail' }, statsEl, chipsEl) : null].filter(Boolean));
  }

  /* ======================= Store MER ======================= */
  merBlock() {
    const b = this.b, win = this.win;
    const el = block({ title: 'Store MER', range: winText(win), source: 'Store sales / all ad spend', brand: b.name },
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
        /* the window's spend did not load: the last whole day, named, in place of a sentence (Cole fix 7) */
        const ll0 = s0.length ? await this.lastWhole('store_mer') : null;
        const top = h('div', { class: 'hm-mer-top' },
          s0.length ? (ll0 ? h('div', { class: 'hm-ll' }, bigNumber({ value: ll0.m.value, format: 'ratio', size: 'panel', label: 'Store MER, ' + dayName(ll0.date) }), h('small', { class: 'hm-thru' }, dayName(ll0.date) + ', the last day that loaded'))
            : incomplete(s0, 'spend did not load, so there is no MER to draw')) : bigNumber({ value: m.value, format: 'ratio', size: 'panel', label: 'Store MER' }),
          m.compare && !s0.length ? deltaChip({ change: m.compare.deltaPct, label: 'vs ' + m.compare.window.label }) : null,
          m.compare && m.compare.value != null && !s0.length ? h('span', { class: 'muted' }, m.compare.window.label + ' ' + ratio(m.compare.value)) : null);
        const max = Math.max(4, Math.ceil(Math.max(m.value || 0, goal || 0, beV || 0) * 1.25));
        if (m.value == null && !s0.length) return h('div', { class: 'hm-mer' }, notConnected(HD.cleanError(m.stateNote) || 'No MER for this window'), h('p', { class: 'hm-fn' }, m.goal ? goalName(m.goal.name) : 'No goal set'));
        const kids = [top,
          s0.length ? null : m.value != null ? h('div', { class: 'hm-bulw' + (status === 'under' ? ' under' : '') }, bulletTip({ value: m.value, goal, breakEven: beV, max, label: 'Store MER' + (status === 'under' ? ', under goal' : ''), width: 420 }),
            status ? h('span', { class: 'hm-gs ' + status }, ic(status === 'under' ? 'arrow-down' : 'check'), status === 'under' ? 'Under goal' : 'At or above goal') : null) : notConnected(HD.cleanError(m.stateNote) || 'No MER for this window'),
          /* the sum behind the number only when both halves are whole: a spend total missing a platform is not printed */
          parts.length === 2 && !s0.length && parts[0].value != null && parts[1].value != null ? h('p', { class: 'hm-formula' }, `${money(parts[0].value)} store sales / ${money(parts[1].value)} ad spend`) : null,
          h('p', { class: 'hm-fn' }, m.goal ? goalName(m.goal.name) : 'No goal set', beV ? ' · Break-even ' + ratio(beV) + ' from the sale plan' : ''),
          h('p', { class: 'hm-fn muted' }, 'Store sales: ' + M.scopeOf(m).label)];
        if (m.stateNote && m.state !== 'ok' && m.state !== 'partial_day') kids.push(h('p', { class: 'hm-fn warn' }, HD.cleanError(m.stateNote)));
        /* by day: the window's own days, or on a one-day window the last 7 days plus this day */
        /* the grain follows the range: by day up to 31 days (or the toggle), by week or month past it; a week's MER is its
           sales over its spend, never a mean of daily ratios */
        const g = this.grainInfo().grain;
        /* a window whose spend did not load has no MER by day either (each day would leave that spend out) */
        let byDay = m.series && m.series.length > 1 && !s0.length ? m.series : null, byTitle = 'Store MER by day', tick = null, tipLabel = null;
        if (byDay && (g === 'week' || g === 'month')) {
          const o2 = { compare: 'none', series: true, goal: false, breakdown: false };
          const [ss, sd] = await Promise.all([this.metric('store_sales', win, o2), this.metric('ad_spend', win, o2)]);
          const br = ss.series && sd.series ? bucketRatio(ss.series, sd.series, g, { from: win.from, to: win.to }) : null;
          if (br && br.length > 1) { byDay = br.map(x => ({ date: x.key, value: x.value, x })); byTitle = 'Store MER ' + grainLabel(g); tick = p => (g === 'month' ? bucketLabel(p.x, g).slice(0, 3) : HD.monthDay(p.date)); tipLabel = p => bucketLabel(p.x, g) + (p.x.full === false ? ` (${p.x.days} days)` : ''); }
        }
        if (!byDay && m7.series && m7.series.length && !s7.length) { byDay = [...m7.series.filter(p => p.date < win.from), ...(m.value != null && !s0.length ? [{ date: win.to, value: m.value }] : [])]; byTitle = 'Store MER by day, last 7 days and ' + (win.to === this.today ? 'today' : HD.monthDay(win.to)); }
        if (byDay && byDay.length > 1) {
          const marks = beV ? [{ value: beV, label: 'Break-even ' + ratio(beV), kind: 'be' }] : [];
          kids.push(h('div', { class: 'hm-byday' }, h('span', { class: 'hm-stat-l' }, byTitle),
            barsChart({ series: byDay.map(p => ({ label: p.date, value: p.value, x: p.x })), format: 'ratio', goal, goalLabel: goal ? 'Goal ' + ratio(goal) : null, marks, height: 176, width: 560, title: byTitle,
              ...(byDay.length <= 8 ? { tick: p => (tick ? tick(p) : HD.weekday(p.label) + ' ' + +p.label.slice(8, 10)) } : tick ? { tick } : {}), ...(tipLabel ? { tipLabel } : { tipLabel: p => dayName(p.label) }) })));
        }
        kids.push(h('div', { class: 'hm-trio' }, ...[[win.label, m, s0, null, win.from + win.to], ['Last 7 days', m7, s7, null, w7.from + w7.to], ['Month to date', mm, sm, 'Today so far included', wm.from + wm.to]].filter((x, i, a) => a.findIndex(y => y[4] === x[4]) === i).map(x => merStat(x[0], x[1], x[2], x[3]))));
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
          h('div', null, bigNumber({ value: p.mtd, format: 'money', size: 'panel', label: 'Month to date' })),
          h('p', { class: 'hm-fn' }, plan ? h('b', null, pct(p.share)) : null, plan ? ` of the ${money(plan)} plan` : (gS ? goalName(gS.name) : 'No goal set'), sc && sc.reached ? h('b', { class: 'hm-over' }, ` · +${money(sc.over)} over plan`) : null, plan ? ` · ${p.left} day${p.left === 1 ? '' : 's'} left after today` : ''),
          h('p', { class: 'hm-fn muted' }, 'Store sales: ' + M.scopeOf(sales).label),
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
    const range = winText(win);
    const holder = h('div', { class: 'hb-blk' });
    const src = `Spend: each platform · Credited sales: ${modelLabel(model.id, 'meta')} · Total: store sales`;
    const el = block({ title: 'Spend and sales by source', range, source: src, brand: b.name, flush: true,
      actions: [h('a', { class: 'hm-link', href: `#/brand/${encodeURIComponent(b.slug)}/ads/index` }, 'Open Ads', ic('chevron-right'))] },
      slot('row', async () => {
        const o = { compare: 'none', series: false, goal: false };
        const [spend, store, nc, credit, gMeta, gGoogle, gTt] = await Promise.all([this.metric('ad_spend', win, o), this.metric('store_sales', win, o), this.metric('new_customers', win, o),
          HD.creditBySource(b, win, model.send), goalFor(b, 'roas', { platform: 'meta' }), goalFor(b, 'roas', { platform: 'google' }), goalFor(b, 'roas', { platform: 'tiktok' })]);
        const GOAL = { meta: gMeta, google: gGoogle, tiktok: gTt };
        /* ROAS by day over the 7 days that end the window, one small line per platform (hover reads each day) */
        const w7 = windowFor(b, { preset: 'custom', from: addDays(win.to, -6), to: win.to });
        const R7 = {};
        await Promise.all(['meta', 'google', 'tiktok'].filter(p => HD.connected(b, p)).map(async p => {
          const r = await this.metric(p + '_roas', w7, { compare: 'none', breakdown: false, goal: false }).catch(() => null);
          if (r && r.series && r.series.filter(x => x.value != null).length > 1) R7[p] = r.series;
        }));
        const gm = await goalFor(b, 'store_mer', { date: win.to, from: win.from, preset: win.preset }).catch(() => null);
        const merGoal = gm && gm.value != null && gm.measure === 'store_mer' ? +gm.value : null;
        const sFails = await this.spendFail(win);
        const spendRows = spend.breakdown ? spend.breakdown.rows.map(r => ({ id: r.id, label: r.label, value: r.value })) : [];
        const storeOff = !HD.connected(b, 'shopify', 'triple_whale') || store.state === 'not_connected';
        /* Amazon marketplace sales (Triple Whale's Amazon channel) are never store sales: they sit outside the total */
        const t = HD.sourceRows({ spend: spendRows, credit: storeOff ? [] : credit.rows, store: storeOff ? null : store.value, newCustomers: storeOff ? null : nc.value, outside: ['amazon'] });
        if (!t.rows.length) return h('div', { class: 'hm-src-empty' }, notConnected(store.state === 'not_connected' ? 'No store and no ad platform to read yet. Connect them in brand settings.' : 'No spend and no credited sales in this window.'));
        const check = addsUp(t.rows.filter(r => !r.outside), { ...t.total, spend: r2s(t.rows.filter(r => !r.outside).reduce((a, r) => a + (r.spend || 0), 0)) }, ['sales']);
        const checkSpend = addsUp(t.rows, t.total, ['spend']);
        const spendOk = spend.value == null || Math.abs((t.total.spend || 0) - spend.value) < 0.02;
        const NOTE = { meta: 'Facebook and Instagram', google: 'Search and Shopping', tiktok: 'TikTok ads', amazon: M.scopeOf(store).webOnly ? 'Not in store sales' : 'Kept outside the total', email: 'No ad spend', extra: 'Typed in settings', direct: null };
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
            { id: 'spend', label: 'Spend', format: 'money', align: 'right', cell: r => (r.id === 'total' && sFails.length ? h('span', { class: 'hm-warn', title: sFails.join(' and ') + ' spend did not load' }, 'Incomplete') : r.spend == null && sFails.includes(r.label) ? h('span', { class: 'hm-warn', title: r.label + ' spend did not load' }, 'Did not load') : r.spend == null ? '' : money(r.spend)) },
            { id: 'spendShare', label: 'Share of spend', format: 'pct', cell: r => (r.spendShare == null ? '' : shareCell(r.spendShare, r.id === 'total' ? null : colorId(r.id))) },
            { id: 'sales', label: model.id === 'platform' ? 'Platform says' : 'Credited sales', format: 'money_precise' },
            { id: 'salesShare', label: 'Share of sales', format: 'pct', cell: r => (r.salesShare == null ? '' : shareCell(r.salesShare, r.remainder ? 'direct' : colorId(r.id))) },
            ...(model.id === 'platform' ? [] : [{ id: 'platform', label: 'Platform says', format: 'money', cell: r => (r.platform != null ? h('span', { class: 'num muted' }, money(r.platform)) : '') }]),
            { id: 'roas', label: 'ROAS / goal', format: 'ratio', cell: r => (r.remainder || r.id === 'total' ? (r.id === 'total' && t.total.mer != null && !sFails.length ? roasWithGoal(t.total.mer, merGoal, 'MER') : '') : roasCell(r)) },
            { id: 'nc', label: 'New customers', format: 'count' },
            { id: 'cpn', label: 'Cost per new', format: 'money_precise' },
            ...(Object.keys(R7).length ? [{ id: 'r7', label: 'ROAS, last 7 days', format: 'text', sortable: false, width: 100, cell: r => {
              const sr = R7[r.id]; if (!sr) return r.id === 'total' ? '' : h('span', { class: 'hm-nod', title: 'No ROAS by day for this source' }, 'No data');
              const g = GOAL[r.id]; const gv = g && g.value != null && g.measure === 'roas' ? +g.value : null;
              return spark(sr.map(p => p.value), { labels: sr.map(p => dayName(p.date)), format: 'ratio', goal: gv, width: 84, height: 28, label: r.label + ' ROAS by day, last 7 days' });
            } }] : []),
          ],
          rows, total: { id: 'total', name: 'Total', label: 'Total', spend: t.total.spend, spendShare: t.total.spend ? 1 : null, sales: t.total.sales, salesShare: t.total.sales ? 1 : null, nc: t.total.nc, cpn: sFails.length ? null : t.total.cpn } });
        const barRows = (field, list) => list.filter(r => r[field] > 0).map(r => ({ id: r.remainder ? 'direct' : colorId(r.id), label: r.label, value: r[field] }));
        const bars = h('div', { class: 'hm-srcbars' },
          h('div', { class: 'hm-srcbar' }, h('span', { class: 'hm-stat-l' }, 'Ad spend'), splitBar({ rows: barRows('spend', t.rows), format: 'money', label: 'Ad spend by source', legend: false }), h('b', { class: 'num' + (sFails.length ? ' hm-warn' : '') }, sFails.length ? 'Incomplete' : money(t.total.spend))),
          storeOff ? h('div', { class: 'hm-srcbar' }, h('span', { class: 'hm-stat-l' }, 'Store sales'), h('span', { class: 'hm-off' }, ic('plug'), 'Not connected', h('a', { class: 'hm-conn', href: '#/settings/connections' }, 'Connect')))
            : h('div', { class: 'hm-srcbar' }, h('span', { class: 'hm-stat-l' }, 'Store sales'), splitBar({ rows: barRows('sales', t.rows.filter(r => !r.outside)), format: 'money', label: 'Store sales by source', legend: false }), h('b', { class: 'num' }, t.total.sales != null ? cents(t.total.sales) : store.state === 'error' ? 'Could not load' : 'Not synced yet')));
        const legend = h('div', { class: 'ch-legend src-legend' }, t.rows.filter(r => r.spend > 0 || r.sales > 0).map(r => h('span', { class: 'lg-i' }, h('i', { class: 'lg-sw sq', style: { background: sourceColor(r.remainder ? 'direct' : colorId(r.id)) }, 'aria-hidden': 'true' }), h('span', null, r.remainder ? 'Direct, organic' : r.label))));
        const notes = [];
        if (check.ok && checkSpend.ok && spendOk && t.total.sales != null && !t.over && !sFails.length) notes.push(h('span', { class: 'hm-ok' }, ic('check'), 'Adds up: spend to ad spend, sales to store sales'));
        if (t.over) notes.push(h('span', { class: 'hm-warn' }, `Platforms claim ${money(t.credited)}, the store sold ${money(t.total.sales)}: ${money(t.over)} is claimed by more than one platform`));
        if (!spendOk) notes.push(h('span', { class: 'hm-warn' }, `Spend rows ${money(t.total.spend)} do not match ad spend ${money(spend.value)}`));
        if (t.rows.some(r => r.outside && r.sales > 0)) notes.push(h('span', { class: 'muted' }, M.scopeOf(store).webOnly ? 'Amazon sales are not in store sales, so they sit outside the total' : 'Amazon sales sit outside the total, so they are never counted twice'));
        if (credit.pending && HD.connected(b, 'triple_whale')) notes.push(h('span', { class: 'muted' }, 'Credited sales so far: Triple Whale is still crediting today'));
        if (sFails.length) notes.push(h('span', { class: 'hm-warn' }, `${sFails.join(' and ')} spend did not load: the spend column leaves it out`));
        else if (spend.stateNote && spend.state !== 'partial_day') notes.push(h('span', { class: 'muted' }, HD.cleanError(spend.stateNote)));
        if (store.state === 'error') notes.push(h('span', { class: 'hm-warn' }, 'Store sales could not load, so there is no remainder row'));
        if (!storeOff && store.state !== 'error') notes.push(h('span', { class: 'muted' }, 'Store sales: ' + M.scopeOf(store).label));
        [spend, store].forEach(m => m.source && this.noteSource(m.source.id === 'mixed' ? 'mixed' : m.source.id, m.source.id === 'mixed' ? 'Ad platforms' : m.source.name, m.asOf, m.state));
        /* phone: one list, sales big on the right */
        const list = h('ul', { class: 'hm-srclist' }, [...t.rows.map(r => h('li', null, logo(LOGO_ID[r.id] || r.id, 22), h('div', { class: 'hm-sl-n' }, h('b', null, r.label), h('small', null, r.spend != null ? `${money(r.spend)} spend${r.roas != null ? ' · ' + ratio(r.roas) : ''}` : NOTE[r.id] || '')),
          h('div', { class: 'hm-sl-v' }, h('b', { class: 'num' }, r.sales != null ? cents(r.sales) : NONE), h('small', { class: 'num' }, r.salesShare != null ? pct(r.salesShare, { digits: 1 }) : '')))),
          h('li', { class: 'tot' }, h('span'), h('div', { class: 'hm-sl-n' }, h('b', null, 'Total'), check.ok && !t.over && !sFails.length ? h('small', { class: 'hm-ok' }, ic('check'), 'Adds up') : null), h('div', { class: 'hm-sl-v' }, h('b', { class: 'num' }, cents(t.total.sales)), h('small', { class: 'num' }, sFails.length ? 'Spend incomplete' : `${money(t.total.spend)} spend${t.total.mer != null && !sFails.length ? ' · ' + ratio(t.total.mer) + ' MER' : ''}`)))]);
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
    /* team and app actions by default; Meta's own events (deliveries, status changes) behind one switch */
    /* a client sees the team's changes only: no Meta events switch, no Undo, no note about the read's limit */
    const client = session().role === 'client';
    let showMeta = client ? false : !!settingNow('home:changes:meta', false);
    const tgl = h('button', { type: 'button', class: 'hm-tgl no-export', 'aria-pressed': String(showMeta) }, h('i', { class: 'hm-tgl-sw', 'aria-hidden': 'true' }), 'Show Meta events');
    const el = block({ title: 'Changes', cls: 'hm-chg', range: winText(win), source: 'The change log: every change made in the app, and Meta events when shown', brand: b.name,
      actions: [client ? null : tgl, h('a', { class: 'hm-link', href: `#/brand/${encodeURIComponent(b.slug)}/changes/index` }, 'All changes', ic('chevron-right'))].filter(Boolean) }, body);
    let got = null;
    const box = h('div');
    const paint = () => {
      const { rows, echoes, billing, capped } = got;
      const isMeta = r => !r.manual && (!r.actor || /^meta\b/i.test(String(r.actor)));
      const team = rows.filter(r => !isMeta(r)), metaN = rows.length - team.length;
      const list0 = showMeta ? rows : team;
      const cap = size === 'wide' ? 6 : 5;
      const multi = win.from !== win.to;
      el.querySelector('.eb-meta').textContent = `${winText(win)} · ${team.length} team change${team.length === 1 ? '' : 's'} · ${metaN} Meta event${metaN === 1 ? '' : 's'}${showMeta ? ' shown' : ' hidden'}${echoes ? `, ${echoes} echo${echoes === 1 ? '' : 'es'} folded in` : ''} · The change log`;
      if (!list0.length) { box.replaceChildren(h('p', { class: 'muted hm-empty' }, (showMeta ? 'No changes in this window.' : 'No team changes in this window.') + (billing ? ` ${billing} billing rows are in All changes.` : ''))); return; }
      const undo = () => { const bt = h('button', { type: 'button', class: 'hm-undo no-export', 'aria-label': 'Undo opens in the live app' }, ic('undo'), 'Undo'); bt.addEventListener('click', () => toast('Undo opens in the live app. This preview only reads.')); tooltip(bt, 'Opens in the live app'); return bt; };
      const list = h('ul', { class: 'hm-ch' }, list0.slice(0, cap).map(r => h('li', { class: isMeta(r) ? 'meta' : null },
        h('span', { class: 'hm-ch-t num' }, (multi ? HD.monthDay(localDate(b.tz, Date.parse(r.at))) + ' ' : '') + timeIn(b.tz, r.at)),
        logo(HD.changePlatform(r), 18),
        h('div', { class: 'hm-ch-b' }, h('b', null, r.summary || r.category || 'Change'), h('small', null, [r.actor, r.objectType && r.objectType.toLowerCase() !== 'account' ? r.objectName : null, r.echoes ? `${r.echoes + 1} log rows` : null].filter(Boolean).join(' · '))),
        r.manual && !client ? undo() : h('span'))));
      box.replaceChildren(list, list0.length > cap ? h('p', { class: 'hm-fn' }, `${list0.length - cap} more in All changes`) : h('span'), capped && !client ? h('p', { class: 'hm-fn warn' }, 'The change log holds more rows than one read brings back.') : h('span'));
    };
    tgl.addEventListener('click', () => { showMeta = !showMeta; tgl.setAttribute('aria-pressed', String(showMeta)); saveSetting('home:changes:meta', showMeta); if (got) paint(); });
    body.append(slot('row', async () => {
      const c = await M.changes(b, win);
      if (c.state === 'error') throw new Error(c.stateNote || 'The change log did not answer');
      const all = c.rows.filter(r => r.category !== 'billing');
      /* the app's row and Meta's echo of it are one change; Meta's status echoes ("Pending Process") are not changes */
      const { rows, echoes } = HD.foldChanges(all);
      got = { rows, echoes, billing: c.rows.length - all.length, capped: c.capped };
      paint();
      return box;
    }, 'the changes'));
    holder.append(el);
    return holder;
  }

  /* ======================= spend by source ======================= */
  /** Ad spend for the window, its change, a small chart (by hour on one day, at the range's grain on more) and one row
      per platform with its share. */
  spendSrcBlock() {
    const b = this.b, win = this.win;
    const holder = h('div', { class: 'hb-blk' });
    const one = win.from === win.to;
    const info = this.grainInfo();
    const el = block({ title: 'Spend by source', range: winText(win) + (one ? ' · by hour' : ' · ' + grainLabel(info.grain)), source: 'Spend: each platform', brand: b.name, tag: 'h3' },
      slot('card', async () => {
        const [m, fails] = await Promise.all([this.metric('ad_spend', win, { ...this.opts, series: true, goal: false }), this.spendFail(win)]);
        if (m.state === 'not_connected') return notConnected('No ad platform is connected');
        if (fails.length) {
          /* the window's spend did not load: the last whole day by source, named (Cole fix 7), never a sentence */
          const ll = await this.lastWhole('ad_spend', win, { breakdown: true, series: false });
          if (!ll) return h('div', { class: 'hm-sc' }, incomplete(fails, 'spend did not load, so the total would leave it out'));
          const r1 = (ll.m.breakdown && ll.m.breakdown.rows || []).filter(r => !r.negative && r.value > 0).sort((x, y) => y.value - x.value);
          const mx = Math.max(1, ...r1.map(r => r.value));
          return h('div', { class: 'hm-sc' }, h('div', { class: 'hm-sc-top' }, bigNumber({ value: ll.m.value, format: 'money', size: 'tile', label: 'Ad spend, ' + dayName(ll.date) }), h('small', { class: 'hm-thru' }, dayName(ll.date) + ', the last day that loaded')),
            r1.length ? h('ul', { class: 'hm-sr' }, r1.map(r => { const id = r.id === 'extra' ? 'other' : r.id;
              return h('li', null, logo(r.id === 'extra' ? 'app' : r.id, 14), h('span', { class: 'hm-sr-n' }, r.label), h('i', { class: 'hm-sr-b', 'aria-hidden': 'true' }, h('b', { style: { width: (r.value / mx * 100).toFixed(1) + '%', background: sourceColor(id) } })), h('b', { class: 'num' }, money(r.value))); })) : null);
        }
        const top = h('div', { class: 'hm-sc-top' }, bigNumber({ value: m.value, format: 'money', size: 'tile', label: 'Ad spend' }),
          m.compare && m.compare.deltaPct != null ? h('div', { class: 'hm-cmp' }, deltaChip({ change: m.compare.deltaPct, good: null, label: 'vs ' + m.compare.window.label }), h('span', null, `${m.compare.window.label} ${money(m.compare.value)}`)) : null);
        let chart = null;
        if (one) {
          const d = await HD.dayHours(b, win.to).catch(() => null);
          if (d && d.spend) {
            const run = HD.cumulative(d.spend);
            chart = lineArea({ series: run.map((v, i) => ({ label: hourLabel(i), value: v })), format: 'money', height: 120, width: 320, legend: false, title: 'Ad spend running total by hour', tipLabel: p => 'By ' + p.label });
          }
        } else if (m.series && m.series.length > 1) {
          const g = info.grain, bk = bucketize(m.series, g, { from: win.from, to: win.to });
          const cw = m.compare && m.compare.window && m.compare.window.from ? m.compare.window : null;
          const cb = cw && m.compareSeries ? bucketize(m.compareSeries, g, { from: cw.from, to: cw.to }) : null;
          chart = grainChart({ grain: g, series: bk, compare: cb ? bk.map((x, i) => (cb[i] ? cb[i].value : null)) : null, compareLabel: cw ? datesLabel(cw.from, cw.to) : 'Compare', format: 'money', width: 320, height: 120, title: 'Ad spend ' + grainLabel(g), phone: true }).el;
        }
        const rows = (m.breakdown && m.breakdown.rows || []).filter(r => !r.negative && r.value > 0).sort((x, y) => y.value - x.value);
        const max = Math.max(1, ...rows.map(r => r.value));
        const list = rows.length ? h('ul', { class: 'hm-sr' }, rows.map(r => {
          const id = r.id === 'extra' ? 'other' : r.id;
          return h('li', null, logo(r.id === 'extra' ? 'app' : r.id, 14), h('span', { class: 'hm-sr-n' }, r.label), h('i', { class: 'hm-sr-b', 'aria-hidden': 'true' }, h('b', { style: { width: (r.value / max * 100).toFixed(1) + '%', background: sourceColor(id) } })), h('b', { class: 'num' }, money(r.value)));
        })) : null;
        return h('div', { class: 'hm-sc' }, top, chart, list);
      }, 'spend by source'));
    holder.append(el);
    return holder;
  }

  /* ======================= new customers ======================= */
  newCustBlock() {
    const b = this.b, win = this.win, model = this.model;
    const holder = h('div', { class: 'hb-blk' });
    const one = win.from === win.to;
    const info = this.grainInfo();
    const el = block({ title: 'New customers', range: winText(win) + (one ? '' : ' · ' + grainLabel(info.grain)), source: 'Store · by source: ' + modelLabel(model.id, 'meta'), brand: b.name, tag: 'h3' },
      slot('card', async () => {
        if (!HD.connected(b, 'shopify', 'triple_whale')) return notConnected('The store is not connected');
        const [m, credit] = await Promise.all([this.metric('new_customers', win, { ...this.opts, series: true, goal: false }), HD.creditBySource(b, win, model.send).catch(() => ({ rows: [] }))]);
        if (m.state === 'error') throw new Error(m.stateNote || 'The store read did not answer');
        const top = h('div', { class: 'hm-sc-top' }, bigNumber({ value: m.value, format: 'count', size: 'tile', label: 'New customers' }),
          m.compare && m.compare.deltaPct != null ? h('div', { class: 'hm-cmp' }, deltaChip({ change: m.compare.deltaPct, label: 'vs ' + m.compare.window.label }), h('span', null, `${m.compare.window.label} ${fmtValue(m.compare.value, 'count')}`)) : null);
        let chart = null;
        if (!one && m.series && m.series.length > 1) {
          const g = info.grain, bk = bucketize(m.series, g, { from: win.from, to: win.to });
          const cw = m.compare && m.compare.window && m.compare.window.from ? m.compare.window : null;
          const cb = cw && m.compareSeries ? bucketize(m.compareSeries, g, { from: cw.from, to: cw.to }) : null;
          chart = grainChart({ grain: g, series: bk, compare: cb ? bk.map((x, i) => (cb[i] ? cb[i].value : null)) : null, compareLabel: cw ? datesLabel(cw.from, cw.to) : 'Compare', format: 'count', width: 320, height: 120, title: 'New customers ' + grainLabel(g), phone: true }).el;
        } else if (one) {
          /* one day: the last 7 days by day with this day lit (new customers are not read by the hour) */
          const w7 = windowFor(b, { preset: 'custom', from: addDays(win.to, -6), to: win.to });
          const m7 = await this.metric('new_customers', w7, { compare: 'none', goal: false, breakdown: false }).catch(() => null);
          if (m7 && m7.series && m7.series.length > 1) chart = h('div', null, h('span', { class: 'hm-stat-l' }, 'Last 7 days by day'), barsChart({ series: m7.series.map(p => ({ label: p.date, value: p.value })), format: 'count', width: 320, height: 110, title: 'New customers by day, last 7 days', tick: p => HD.weekday(p.label).slice(0, 2), tipLabel: p => dayName(p.label) }));
        }
        const rows = (credit.rows || []).filter(r => r.nc > 0 && r.id !== 'rest').sort((x, y) => y.nc - x.nc);
        const shown = rows.slice(0, 2), rest = m.value != null ? Math.max(0, m.value - shown.reduce((t, r) => t + r.nc, 0)) : null;
        const max = Math.max(1, ...shown.map(r => r.nc), rest || 0);
        const LBL = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', email: 'Email and SMS', amazon: 'Amazon' };
        const line = (id, label, v) => h('li', null, id ? logo(id, 14) : h('span', { class: 'hm-sr-dot', 'aria-hidden': 'true' }, ic('more')), h('span', { class: 'hm-sr-n' }, label), h('i', { class: 'hm-sr-b', 'aria-hidden': 'true' }, h('b', { style: { width: (v / max * 100).toFixed(1) + '%', background: id ? sourceColor(id === 'klaviyo' ? 'email' : id) : 'var(--ink-3, var(--muted))' } })), h('b', { class: 'num' }, fmtValue(v, 'count')));
        const list = shown.length ? h('ul', { class: 'hm-sr' }, ...shown.map(r => line(r.id === 'email' ? 'klaviyo' : r.id, r.label || LBL[r.id] || r.id, r.nc)), rest != null ? line(null, 'All others', rest) : null) : null;
        return h('div', { class: 'hm-sc' }, top, chart, list);
      }, 'new customers'));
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
