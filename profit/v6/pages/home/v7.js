/* Home on the v7 design system (profit/DESIGN.md section 5c, the approved mock of 2026-12-05), on live data.
   Default cards: the hero (Store sales, the line against the last period, the glass metric), the AI card, Sales by day,
   Today so far, Where sales came from, What a new customer is worth. Edit home: drag or move, Remove, and
   "Add a card" opens the card library; saved per person and brand (setting home7:<brand id>).
   Numbers: metrics.js only. Attribution: the picked model (Triple Whale last click by default). MER: online store
   sales over ad spend without Amazon ads; the Include Amazon / TikTok Shop switch adds their sales to the top and
   Amazon ads to the bottom (Cole 12-06), and it reads "MER incl. ..." with no verdict. Every number says its window. Read only, except Yes / Not now on an AI move, which go
   through pages/ads/act.js (the Meta check, the write and the decision, the same as Ads). */

import { h, ic, tooltip } from '../../kit.js';
import { AI_NAME } from '../../config.js';
import { numText } from '../../kit/number.js';
import { settingNow, saveSetting } from '../../data.js';
import { modelLabel, modelOf } from '../../sources.js';
import { windowFor, trendChoice, setTrend, trendWindow, compareWords } from '../../window.js';
import { goalFor, breakEvenFor } from '../../goals.js';
import { CATALOG } from '../../defs.js';
import * as M from '../../metrics.js';
import * as HD from './homedata.js';
import { callsFor } from '../../calls.js';
import { customersFor, costFor } from '../customers/reads.js';
import { fig, card, tile, well, stateChip, btn, heroPanel, heroLine, glass, aiCard, barChart, menu, metricPop, cardLibrary, rise, sheet7, withTable, table7, trendControl } from '../../kit/v7.js';

/* ---------- formats (the one number rule: $1,000 and up without cents, ratios 2 decimals) ---------- */
const money = v => (v == null ? 'No data' : numText(v, 'money').replace(/\.00$/, '')); // whole dollars drop the .00
/** Who gave the credit, in words: 'Triple Whale last click' for a Triple Whale model, the platform's name for its own count. */
/* the Sales by day fold: the store's own sales formula (scopeOf) and the compare window's own words */
const SALES_HOW = (scope, cw) => (scope && scope.formula ? scope.formula + '.' : 'Store sales: Shopify total sales less tax, for the channels counted in Brand settings.') +
  ' Each bar adds up the days in it, and the best bar is the highest.' + (cw ? ' The dashed outline is ' + compareWords(cw) + ' (' + (cw.dates || '') + '), shown when there are 14 bars or fewer.' : ' With a compare picked at the top, the dashed outline shows it when there are 14 bars or fewer.');
const creditBy = id => { const m = modelOf(id); if (m && m.lc) return m.label; return m && m.tw ? 'Triple Whale ' + String(m.label).toLowerCase() : modelLabel(id, 'meta'); };
const ratio = v => (v == null ? 'No data' : numText(v, 'ratio'));
const count = v => (v == null ? 'No data' : Math.round(v).toLocaleString('en-US'));
const pctTxt = v => (v == null ? 'No data' : Math.round(v * 100) + '%');
const short = v => (v >= 1e6 ? '$' + (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(v >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K' : '$' + Math.round(v));
const asFmt = f => (f === 'money' || f === 'money_precise' ? money : f === 'ratio' ? ratio : f === 'pct' ? pctTxt : count);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = d => (d ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10) : '');
const dow = d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00Z').getUTCDay()];
const hourName = n => (n === 0 ? '12 AM' : n < 12 ? n + ' AM' : n === 12 ? '12 PM' : n - 12 + ' PM');
const winText = w => (!w ? '' : !w.label || w.label === w.dates ? w.dates || '' : w.label);
const SCOPE_NAME = { amazon: 'Amazon', tiktok_shop: 'TikTok Shop' };

/* ---------- the cards ---------- */
export const DEFAULT_ORDER = ['sales', 'today', 'sources', 'customers'];
const CARD_NAME = { sales: 'Sales by day', today: 'Today so far', sources: 'Where sales came from', customers: 'What a new customer is worth' };
const METRIC_GROUPS = [
  { name: 'Store', keys: ['store_sales', 'orders', 'new_customers', 'aov'] },
  { name: 'All ads', keys: ['ad_spend', 'store_mer', 'new_customer_mer', 'cac'] },
  { name: 'Ads: Meta', keys: ['meta_spend', 'meta_sales', 'meta_roas', 'meta_cpa'] },
  { name: 'Ads: Google', keys: ['google_spend', 'google_sales', 'google_roas', 'google_cpa'] },
  { name: 'Ads: TikTok', keys: ['tiktok_spend'] },
];
const GLASS = [
  { id: 'store_mer', label: 'MER', note: 'Online store sales over all ad spend' },
  { id: 'new_customer_mer', label: 'New customer MER', note: 'New customer sales over all ad spend' },
  { id: 'blended_roas', label: 'Blended ROAS', note: 'Ad sales Triple Whale credits, over all ad spend' },
  { id: 'cac', label: 'Cost per new customer', note: 'All ad spend over new customers' },
];

/** The glass pick, saved per person for every brand. */
export const GLASS_KEY = 'home7:glass';

/** Bucket a daily series by the range: up to 60 days by day, up to a year by week, past that by month. */
export function bucketFor(days) { return days <= 60 ? 'day' : days <= 366 ? 'week' : 'month'; }
export function bucketSeries(series, grain) {
  if (grain === 'day') return series.map(p => ({ from: p.date, to: p.date, value: p.value }));
  const out = [];
  for (const p of series) {
    const d = new Date(p.date + 'T12:00:00Z');
    let key;
    if (grain === 'week') { const m = new Date(d); m.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); key = m.toISOString().slice(0, 10); }
    else key = p.date.slice(0, 7) + '-01';
    const last = out[out.length - 1];
    if (last && last.key === key) { last.value = (last.value || 0) + (+p.value || 0); last.to = p.date; last.n++; }
    else out.push({ key, from: p.date, to: p.date, value: +p.value || 0, n: 1, nullish: p.value == null });
  }
  return out;
}
const daysIn = w => Math.round((Date.parse(w.to) - Date.parse(w.from)) / 864e5) + 1;

export class Home7 {
  constructor(root, ctx, data) {
    this.root = root; this.ctx = ctx; this.b = data.brand; this.today = data.today; this.win = ctx.win;
    this.opts = { compare: ctx.compare || 'none', model: ctx.attribution };
    this.model = modelOf(ctx.attribution);
    this.cache = new Map();
    this.sources = new Map();
    this.editing = false;
  }
  metric(key, win = this.win, opts = {}) {
    const o = { ...this.opts, ...opts };
    const k = key + '|' + win.from + '|' + win.to + '|' + JSON.stringify(o);
    if (!this.cache.has(k)) this.cache.set(k, M.metric(key, this.b, win, o).then(m => { this.note(m); return m; }).catch(e => ({ key, value: null, state: 'error', stateNote: e && e.message })));
    return this.cache.get(k);
  }
  note(m) {
    const s = m && m.source;
    if (!s || !s.id) return;
    const prev = this.sources.get(s.id);
    if (!prev || (m.asOf && (!prev.asOf || m.asOf < prev.asOf))) this.sources.set(s.id, { id: s.id, name: s.name || s.id, asOf: m.asOf, state: m.state === 'stale' ? 'stale' : 'ok' });
    clearTimeout(this._h); this._h = setTimeout(() => this.head(), 120);
  }
  /* the brand's MER channels (Brand settings), read in index.js load() before this draws */
  scope() { return M.includeChannels(this.b); }
  merWord() { const s = this.scope(); return s.length ? 'MER incl. ' + s.map(x => SCOPE_NAME[x] || x).join(' and ') : 'MER'; }

  /* ---------- the saved layout ---------- */
  layoutKey() { return 'home7:' + this.b.id; }
  layout() {
    const v = settingNow(this.layoutKey(), null) || {};
    const order = Array.isArray(v.order) ? v.order.filter(x => DEFAULT_ORDER.includes(x) || /^m:/.test(x)) : DEFAULT_ORDER.slice();
    DEFAULT_ORDER.forEach(k => { if (!order.includes(k) && !(v.hidden || []).includes(k)) order.push(k); });
    /* the glass metric is one pick for every brand (audit 12-06: a pick saved on Bonk alone made Bonk's hero CAC
       while every other brand showed MER); an old per-brand pick is ignored */
    const gp = settingNow(GLASS_KEY, null);
    return { order, hidden: Array.isArray(v.hidden) ? v.hidden : [], ai: v.ai !== false, glass: GLASS.some(g => g.id === gp) ? gp : 'store_mer' };
  }
  saveLayout(patch) {
    const { glass: gp, ...rest } = patch;
    if (gp !== undefined) saveSetting(GLASS_KEY, gp);
    if (Object.keys(rest).length) { const { glass: _g, ...cur } = this.layout(); saveSetting(this.layoutKey(), { ...cur, ...rest }); }
  }

  head() {
    this.ctx.setHead({ title: 'Home', hideTitle: true, sources: [...this.sources.values()], actions: [this.editButton()], phoneAction: null });
  }
  editButton() {
    const b = h('button', { type: 'button', class: 'v7-chip v7-edit' + (this.editing ? ' on' : ''), 'aria-pressed': String(this.editing), 'aria-label': this.editing ? 'Done editing home' : 'Edit home' }, ic(this.editing ? 'check' : 'edit'), h('span', { class: 'v7-chip-x' }, this.editing ? 'Done' : 'Edit home'));
    /* the pencil alone on a narrower desk (Cole, Dec 7: what is the pencil?): the hover says what it does */
    tooltip(b, this.editing ? 'Done: keep this Home layout' : 'Edit home: move, add or remove the cards on this page');
    b.addEventListener('click', () => { this.editing = !this.editing; this.draw(); });
    return b;
  }

  draw() {
    this.head();
    const L = this.layout();
    const grid = h('div', { class: 'l7 l7-home' + (this.editing ? ' editing' : '') });
    const top = h('div', { class: 'l7-top' + (L.ai ? '' : ' solo') }, rise(this.hero(L), 0), L.ai ? rise(this.ai(), 1) : null);
    grid.append(top);
    if (this.editing) grid.append(this.editBar(L));
    const rows = h('div', { class: 'l7-rows' });
    L.order.forEach((k, i) => { const el = this.cardFor(k); if (el) rows.append(this.editing ? this.editable(el, k, L) : rise(el, Math.min(i, 3))); });
    grid.append(rows);
    /* a phone's top row has no room for it (the brand name was cut to four letters): Edit home sits under the cards */
    grid.append(h('div', { class: 'l7-phone-edit' }, this.editButton()));
    this.root.replaceChildren(grid);
  }
  cardFor(k) {
    if (k === 'sales') return this.salesCard();
    if (k === 'today') return this.todayCard();
    if (k === 'sources') return this.sourcesCard();
    if (k === 'customers') return this.customersCard();
    if (/^m:/.test(k)) return this.metricCard(k.slice(2));
    return null;
  }

  /* ---------- edit home ---------- */
  editBar(L) {
    const add = btn('Add a card', { kind: 'yes', icon: 'plus', onClick: () => this.library() });
    const aiT = btn(L.ai ? 'Hide ' + AI_NAME : 'Show ' + AI_NAME, { onClick: () => { this.saveLayout({ ai: !L.ai }); this.draw(); } });
    const reset = btn('Start over', { onClick: () => { saveSetting(this.layoutKey(), null); this.draw(); } });
    return h('div', { class: 'l7-editbar', role: 'toolbar', 'aria-label': 'Edit home' }, h('p', null, 'Drag a card by its handle to move it, or use the arrows. Saved for you on this brand.'), add, aiT, reset);
  }
  editable(el, k, L) {
    const move = d => {
      const o = this.layout().order, i = o.indexOf(k), j = i + d;
      if (j < 0 || j >= o.length) return;
      [o[i], o[j]] = [o[j], o[i]];
      this.saveLayout({ order: o }); this.draw();
      requestAnimationFrame(() => this.root.querySelector(`[data-card="${k}"] .l7-ed-h`)?.focus());
    };
    const name = CARD_NAME[k] || (CATALOG[k.slice(2)] || {}).label || k;
    const handle = h('button', { type: 'button', class: 'l7-btn ico l7-ed-h', 'aria-label': 'Move ' + name + '. Arrow keys move it up or down.' }, ic('drag'));
    handle.addEventListener('keydown', e => { if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); } if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } });
    const up = btn('', { kind: 'ico', icon: 'chevron', aria: 'Move ' + name + ' up', onClick: () => move(-1) });
    up.classList.add('l7-up-btn');
    const down = btn('', { kind: 'ico', icon: 'chevron', aria: 'Move ' + name + ' down', onClick: () => move(1) });
    const rm = btn('Remove', { icon: 'close', aria: 'Remove ' + name, onClick: () => {
      const cur = this.layout();
      this.saveLayout({ order: cur.order.filter(x => x !== k), hidden: DEFAULT_ORDER.includes(k) ? [...new Set([...cur.hidden, k])] : cur.hidden });
      this.draw();
    } });
    const bar = h('div', { class: 'l7-ed' }, handle, h('b', null, name), h('span', { class: 'sp' }), up, down, rm);
    const wrap = h('div', { class: 'l7-edw', dataset: { card: k } }, bar, el);
    /* pointer drag: the card follows the pointer; crossing the middle of a neighbour swaps them */
    handle.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault(); handle.setPointerCapture(e.pointerId);
      const y0 = e.clientY; wrap.classList.add('dragging');
      const onMove = ev => {
        wrap.style.transform = `translateY(${ev.clientY - y0}px)`;
        const sibs = [...wrap.parentNode.children].filter(x => x !== wrap);
        const mid = wrap.getBoundingClientRect(), cy = mid.top + mid.height / 2;
        for (const s of sibs) {
          const r = s.getBoundingClientRect();
          if (cy > r.top && cy < r.bottom) {
            const o = this.layout().order, a = o.indexOf(k), bI = o.indexOf(s.dataset.card);
            if (a < 0 || bI < 0) break;
            o.splice(a, 1); o.splice(bI, 0, k);
            this.saveLayout({ order: o });
            const before = wrap.getBoundingClientRect().top;
            bI > a ? s.after(wrap) : s.before(wrap);
            const after = wrap.getBoundingClientRect().top;
            this._y0 = (this._y0 || 0) + (after - before);
            wrap.style.transform = `translateY(${ev.clientY - y0 - this._y0}px)`;
            break;
          }
        }
      };
      this._y0 = 0;
      const onUp = () => { handle.removeEventListener('pointermove', onMove); handle.removeEventListener('pointerup', onUp); handle.removeEventListener('pointercancel', onUp); wrap.classList.remove('dragging'); wrap.style.transform = ''; this._y0 = 0; };
      handle.addEventListener('pointermove', onMove); handle.addEventListener('pointerup', onUp); handle.addEventListener('pointercancel', onUp);
    });
    return wrap;
  }
  library() {
    const L = this.layout();
    const on = new Set(L.order);
    const groups = [
      { name: 'Home cards', items: DEFAULT_ORDER.map(k => ({ id: k, label: CARD_NAME[k], note: 'The full card', on: on.has(k) })) },
      ...METRIC_GROUPS.map(g => ({ name: g.name, items: g.keys.map(k => ({ id: 'm:' + k, label: (CATALOG[k] || {}).label || k, note: (CATALOG[k] || {}).definition ? String(CATALOG[k].definition).split('.')[0] : '', on: on.has('m:' + k) })) })),
      { name: 'Customers', items: [{ id: 'customers', label: CARD_NAME.customers, note: 'Spent in 90 days, repeat, payback', on: on.has('customers') }] },
      { name: 'Email and SMS', items: [{ id: 'email', label: 'Email and SMS sales', soon: true }] },
      { name: 'Creative', items: [{ id: 'creative', label: 'Top ads by sales', soon: true }] },
      { name: 'Creators', items: [{ id: 'creators', label: 'Creator videos live', soon: true }] },
    ];
    cardLibrary({ groups,
      onAdd: id => { const cur = this.layout(); this.saveLayout({ order: [...cur.order.filter(x => x !== id), id], hidden: cur.hidden.filter(x => x !== id) }); this.draw(); },
      onRemove: id => { const cur = this.layout(); this.saveLayout({ order: cur.order.filter(x => x !== id), hidden: DEFAULT_ORDER.includes(id) ? [...new Set([...cur.hidden, id])] : cur.hidden }); this.draw(); } });
  }

  /* ---------- an async body: skeleton, then the node, or a plain error with Retry ---------- */
  slot(fn, hgt = 220) {
    const el = h('div', { class: 'l7-slot' }, h('div', { class: 'l7-skel', style: `height:${hgt}px`, 'aria-hidden': 'true' }));
    const run = () => Promise.resolve().then(fn).then(n => el.replaceChildren(n || ''), e => {
      el.replaceChildren(h('div', { class: 'l7-empty' }, h('p', null, 'Could not load this. ' + HD.cleanError(e && e.message)), btn('Try again', { onClick: () => { el.replaceChildren(h('div', { class: 'l7-skel', style: `height:${hgt}px` })); run(); } })));
    });
    run();
    return el;
  }

  /* ---------- the hero ---------- */
  hero(L) {
    const w = this.win, cmp = this.opts.compare;
    const head = h('div', { class: 'l7-card-h' }, h('h2', null, 'Store sales'), h('span', { class: 'l7-win' }, winText(w)));
    const big = h('div', { class: 'l7-hero-n' }, h('div', { class: 'l7-skel', style: 'height:96px;width:60%' }));
    const line = h('div', { class: 'l7-hero-line' });
    const stats = h('div', { class: 'l7-hstats' });
    const g = h('div', { class: 'l7-glass-slot' });
    /* one tile row (Home mock): under 1000px the glass becomes the first tile of the row (l7-gtile) and the CAC tile,
       which the glass can show, steps out, so no number shows twice */
    const panel = heroPanel({ label: 'Store sales, ' + winText(w), kids: [head, big, line, stats], glass: g, chips: null });
    (async () => {
      const sales = await this.metric('store_sales', w, { series: true, compare: cmp });
      const c = sales.compare;
      const dp = c && c.deltaPct != null ? c.deltaPct : null;
      /* no number: a plain line that says why, never "No data" in giant type (audit 12-06, VetriPaws) */
      if (sales.value == null) { big.replaceChildren(h('p', { class: 'l7-hero-one' }, HD.heroEmptyText(sales))); line.replaceChildren(); return; }
      /* today at $0 with no hourly read behind it is a missing read, not a sale-less day (audit 12-06, Yak) */
      if (w.partial && !(sales.value > 0)) {
        const [hrs, sp] = await Promise.all([M.todayByHour(this.b).catch(() => ({ hours: [] })), this.metric('ad_spend', w, { compare: 'none' }).catch(() => ({}))]);
        if (HD.todayStoreMissing({ sales: sales.value, hours: hrs.hours, spend: sp.value, nowHour: HD.hourIn(this.b.tz) })) { big.replaceChildren(h('p', { class: 'l7-hero-one' }, 'No store read yet today.')); line.replaceChildren(); return; }
      }
      /* the number opens the shared metric panel (compare chart, picker, expand), like every tile */
      const openSales = h('button', { type: 'button', class: 'l7-gopen', style: 'color:inherit', 'aria-label': 'Open Store sales' }, fig(sales.value, money, { cls: 'l7-hn' }));
      openSales.addEventListener('click', () => this.openMetric('store_sales'));
      big.replaceChildren(...[openSales,
        dp != null ? stateChip(dp >= 0 ? 'good' : 'bad', (dp >= 0 ? 'Up ' : 'Down ') + Math.abs(Math.round(dp * 100)) + '% ' + (cmp === 'year' ? 'vs last year' : cmp === 'week' ? 'vs a week back' : 'vs the period before')) : null].filter(Boolean));
      const cur = (sales.series || []).map(p => ({ label: dow(p.date) + ', ' + md(p.date), value: p.value }));
      const prev = (sales.compareSeries || []).map(p => ({ label: md(p.date), value: p.value }));
      const prevName = cmp === 'none' ? '' : cmp === 'year' ? 'Last year' : 'The period before';
      if (cur.length > 1) line.replaceChildren(withTable(heroLine({ cur, prev, fmt: money, axis: short, from: md(w.from), to: md(w.to), legend: [winText(w), prevName] }), {
        caption: 'Store sales by day', cols: [{ key: 'name', label: 'Day', sort: false }, { key: 'v', label: 'Store sales', num: true, fmt: money, keep: true }, ...(prev.length ? [{ key: 'p', label: prevName, num: true, fmt: money, keep: true }] : [])],
        rows: (sales.series || []).map((p, i) => ({ name: dow(p.date) + ', ' + md(p.date), v: p.value, p: prev[i] ? prev[i].value : null })) }));
      else line.replaceChildren(h('p', { class: 'l7-hero-one' }, HD.heroOneDayLine({ days: daysIn(w), partial: !!w.partial, todayCard: L.order.includes('today') })));
    })().catch(e => big.replaceChildren(h('p', { class: 'l7-hero-one' }, 'No store sales: ' + HD.cleanError(e && e.message))));
    (async () => {
      /* the fourth tile is whichever of Cost per new customer and MER the glass is not showing, so no number shows
         twice (audit 12-06: Bonk's glass and tile both read $16.47) */
      const fourth = L.glass === 'cac' ? 'store_mer' : 'cac';
      const [spend, nc, four, credit, store] = await Promise.all([this.metric('ad_spend', w, { breakdown: true }), this.metric('new_customers', w), this.metric(fourth, w), HD.creditBySource(this.b, w, this.model.send).catch(() => ({ rows: [] })), this.metric('store_sales', w, { series: true, compare: cmp })]);
      const parts = spend.breakdown ? spend.breakdown.rows.filter(r => !r.negative && r.value > 0).map(r => r.label + ' ' + money(r.value)).slice(0, 2).join(' · ') : '';
      /* ads only: email and SMS are not ad sales (audit 12-06: Lucky's $93,078 was ads $79,903 plus email $13,176) */
      const split = HD.creditedSplit(credit.rows, store.value);
      this.credited = split.ads; this.spendTotal = spend.value;
      const stat = (label, v, fmt, sub, key) => tile({ label, value: v, fmt, sub: sub ? h('div', { class: 'l7-wn' }, sub) : null, cls: 'l7-hstat', onClick: key ? () => this.openMetric(key) : null });
      this.gtile = h('div', { class: 'l7-tile l7-hstat l7-gtile' });
      const creditSub = [split.adsShare != null ? pctTxt(split.adsShare) + ' of store sales' : null, split.email ? 'Email and SMS ' + money(split.email) + ' apart' : null, 'Credit: ' + creditBy(this.model.id)].filter(Boolean).join(' · ');
      /* today: Triple Whale credits orders after the fact, so an empty count is "not credited yet", never $0 */
      const creditTile = w.partial && !(split.ads > 0)
        ? tile({ label: 'Ad sales credited', text: 'Not credited yet', sub: h('div', { class: 'l7-wn' }, 'Credit for today lands through the day'), cls: 'l7-hstat' })
        : stat('Ad sales credited', split.ads, money, creditSub, null);
      stats.replaceChildren(this.gtile,
        stat('Ad spend', spend.value, money, parts, 'ad_spend'),
        stat('New customers', nc.value, count, null, 'new_customers'),
        tile({ label: fourth === 'cac' ? 'Cost per new customer' : this.merWord(), value: four.value, fmt: fourth === 'cac' ? money : ratio, sub: fourth === 'store_mer' && HD.merNote(four) ? h('div', { class: 'l7-wn l7-mernote' }, HD.merNote(four)) : null, cls: 'l7-hstat dup', onClick: () => this.openMetric(fourth) }),
        creditTile);
      this.drawGlass(g, this.gtile, L);
    })().catch(() => {});
    return panel;
  }
  async glassValue(id) {
    const w = this.win;
    if (id === 'blended_roas') return { value: this.spendTotal > 0 && this.credited ? this.credited / this.spendTotal : null, format: 'ratio' };
    const m = await this.metric(id, w);
    /* New customer MER counts every first order (Cole 12-07); the email and SMS share is its note */
    if (id === 'new_customer_mer') {
      const es = await import('../customers/reads.js').then(C => C.customersFor(this.b, w)).then(r => M.firstOrderEmailShare(r && r.answer)).catch(() => null);
      return { value: m.value, format: m.format, note: es ? es.text : null };
    }
    return { value: m.value, format: m.format, note: id === 'store_mer' ? HD.merNote(m) : id === 'store_sales' ? m.partsText || null : null };
  }
  async drawGlass(slot, gtile, L) {
    const pick = L.glass, def = GLASS.find(x => x.id === pick);
    const scoped = this.scope().length > 0;
    const label = pick === 'store_mer' ? this.merWord() : def.label;
    const sw = h('button', { type: 'button', class: 'l7-gsw', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, h('span', null, label), ic('chevron'));
    const pickMenu = anchor => menu(anchor, { title: 'Show in the glass', items: GLASS.map(x => ({ label: x.id === 'store_mer' ? this.merWord() : x.label, note: x.note, checked: x.id === pick, onPick: () => { this.saveLayout({ glass: x.id }); this.draw(); } })) });
    sw.addEventListener('click', () => pickMenu(sw));
    const v = await this.glassValue(pick);
    const fmt = asFmt(v.format);
    let ok = null, fill = null, ticks = [];
    if (pick === 'store_mer' && !scoped && v.value != null) {
      const [goal, be] = await Promise.all([goalFor(this.b, 'store_mer', { from: this.win.from }).catch(() => null), breakEvenFor(this.b, 'store_mer', { win: this.win }).catch(() => null)]);
      const gv = goal && goal.value, bv = be && be.value;
      const top = Math.max(v.value, gv || 0, bv || 0) * 1.25 || 1;
      fill = (v.value / top) * 100;
      if (gv) ticks.push({ kind: 'goal', at: (gv / top) * 100, label: 'Goal ' + ratio(gv) });
      if (bv) ticks.push({ kind: 'be', at: (bv / top) * 100, label: 'Break-even ' + ratio(bv) });
      if (gv) ok = h('span', { class: 'l7-ok' }, ic(v.value >= gv ? 'arrow-up' : 'arrow-down'), v.value >= gv ? 'On goal' : 'Under goal');
    }
    /* the glass number opens the shared metric panel too (audit 12-06: clicking MER opened nothing) */
    const openG = h('button', { type: 'button', class: 'l7-gopen', style: 'color:inherit', 'aria-label': 'Open ' + label }, fig(v.value, fmt));
    openG.addEventListener('click', () => this.openMetric(pick === 'blended_roas' ? 'ad_spend' : pick));
    /* the MER number's own label when its top is every store channel or Amazon is left out (coordinator 12-06) */
    slot.replaceChildren(...[glass({ switcher: sw, value: openG, ok, fill, ticks }), v.note ? h('p', { class: 'l7-wn l7-gnote l7-mernote' }, v.note) : null].filter(Boolean));
    /* tablet and phone: the glass is the first tile of the one tile row; its label picks the metric, the number opens it */
    if (!gtile) return;
    const sw2 = h('button', { type: 'button', class: 'l7-gsw2', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Metric in this tile: ' + label + '. Change' }, h('span', null, label), ic('chevron'));
    sw2.addEventListener('click', () => pickMenu(sw2));
    const open = h('button', { type: 'button', class: 'l7-gopen', 'aria-label': 'Open ' + label }, fig(v.value, fmt));
    open.addEventListener('click', () => this.openMetric(pick === 'blended_roas' ? 'ad_spend' : pick));
    gtile.replaceChildren(...[sw2, open, ok ? ok.cloneNode(true) : null, v.note ? h('div', { class: 'l7-wn l7-mernote' }, v.note) : null].filter(Boolean));
  }

  /* ---------- the AI card ---------- */
  ai() {
    const slot = h('div', { class: 'l7-ai-slot' }, card({ ai: true, cls: 'l7-aic', title: h('span', { class: 'l7-ai-mark' }, h('span', { class: 'l7-ring', 'aria-hidden': 'true' }), AI_NAME) }));
    slot.firstChild.append(h('div', { class: 'l7-skel', style: 'height:280px;margin:0 12px 12px', 'aria-hidden': 'true' }));
    (async () => {
      const act = await import('../ads/act.js');
      const AM = await import('../ads/act-model.js');
      const res = await callsFor(this.b).catch(() => ({ calls: [] }));
      const open = (res.calls || []).filter(c => c.action && !c.expired && !c.decided && AM.decidable(c));
      const order = { cut: 0, scale: 1, raise: 1, trim: 2, refresh: 3 };
      const moves = open.sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9)).slice(0, 3).map(c => {
        const raw = c.raw || {};
        const worth = +raw.worth || +raw.impact || null;
        return {
          id: c.id, title: [c.label, c.objectName].filter(Boolean).join(': '), reason: c.reason, kind: c.level === 'ad' ? 'Ad' : c.level === 'adset' ? 'Ad set' : c.level === 'campaign' ? 'Campaign' : '',
          thumb: raw.thumb || raw.image || null, icon: c.kind === 'cut' ? 'close' : 'refresh',
          worth: worth ? (worth > 0 ? '+' : '') + money(worth) + ' a day' : null, worthN: worth, worthTone: c.kind === 'cut' ? 'cut' : null,
          canAct: act.mayWrite(c),
          onYes: done => act.sayYes(c, r => done(r ? 'Done' : false)),
          onNo: done => act.sayNo(c, r => done(!!r)),
          onWhy: () => sheet7({ title: 'Why this move', body: h('div', null, h('p', null, c.reason || ''), (c.facts || []).length ? well('l7-kv', c.facts.map(f => h('div', null, h('span', null, f.label), h('b', null, String(f.value))))) : null, h('p', null, 'Suggested by ' + AI_NAME + ' from the ad rules for ' + this.b.name + '. Attribution: ' + creditBy(this.model.id) + '.')) }),
        };
      });
      const sum = moves.every(m => m.worthN) ? moves.reduce((t, m) => t + m.worthN, 0) : null;
      const head = moves.length ? h('div', null, h('p', null, moves.length === 1 ? '1 move for today' : moves.length + ' moves for today'), sum ? h('span', { class: 'l7-num' }, (sum > 0 ? '+' : '') + money(sum), h('small', null, 'a day, if you say yes to all')) : null) : null;
      /* Data only: no AI block at all (product rule; audit 12-06 called the "Suggestions are off" card noise), and the
         hero takes the row */
      if (res.mode === 'data') {
        const top = slot.closest('.l7-top'); if (top) top.classList.add('solo');
        slot.remove();
        return;
      }
      slot.replaceChildren(aiCard({ moves, head, read: "Today's ad calls for " + this.b.name + ', Triple Whale attribution', none: 'No moves right now. Every ad set is inside its rules or still in its wait window.' }));
    })().catch(() => slot.replaceChildren(aiCard({ moves: [], none: AI_NAME + ' could not read today’s ad calls just now. Try Refresh.' })));
    return slot;
  }

  /* ---------- Sales by day ---------- */
  salesCard() {
    /* the over time window (DESIGN 5o): its own choice, apart from the dates at the top; Match the dates by default */
    let tc = trendChoice();
    const at = () => {
      const span = trendWindow(this.win, tc);
      const w = !span || span.matched ? this.win : windowFor(this.b, { preset: 'custom', from: span.from, to: span.to });
      return { w, span, grain: span ? span.grain : bucketFor(daysIn(this.win)) };
    };
    const wordOf = g => (g === 'day' ? 'day' : g === 'week' ? 'week' : 'month');
    const first = at();
    const el = card({ title: 'Sales by ' + wordOf(first.grain), win: first.span && !first.span.matched ? first.span.label : winText(this.win), cls: 'l7-sales',
      sub: 'Online store sales over time, one bar per day, week or month. The chart can reach further back than the dates at the top.',
      how: { text: SALES_HOW(null, null),
        limits: ['Today is still filling in, so its bar is short until the day ends.', 'A week or month cut by the start of the window reads low.'] } });
    /* the control is made once (focus stays on it after a pick); each paint takes a ticket so a slow read for an old
       pick never writes the answer line over a newer one */
    const slotBox = h('div');
    const body = h('div', { class: 'l7-twrap' }, trendControl({ value: tc, onChange: v => { tc = setTrend(v); paint(); } }), slotBox);
    let ticket = 0;
    const paint = () => {
      const my = ++ticket;
      const { w, span, grain } = at();
      const word = wordOf(grain);
      const h2 = el.querySelector('h2'); if (h2) h2.textContent = 'Sales by ' + word;
      const pill = el.querySelector('.l7-win'); if (pill) pill.textContent = span && !span.matched ? span.label : winText(this.win);
      el.querySelector('.l7-ans')?.remove();
      slotBox.replaceChildren(this.slot(async () => {
      const m = await this.metric('store_sales', w, { series: true, compare: span && !span.matched ? 'none' : this.opts.compare });
      if (my !== ticket) return null;
      const howP = el.querySelector('.l7-how-b p'); if (howP) howP.textContent = SALES_HOW(M.scopeOf(m), m.compare && m.compare.window);
      const s = m.series || [];
      if (!s.length) return h('p', { class: 'l7-empty' }, HD.heroEmptyText(m));
      const cur = bucketSeries(s, grain), prev = bucketSeries(m.compareSeries || [], grain);
      const showPrev = cur.length <= 14 && prev.length > 0;
      const total = cur.reduce((t, p) => t + p.value, 0), avg = total / cur.length;
      const bi = cur.reduce((b, p, i) => (p.value > cur[b].value ? i : b), 0);
      const pts = cur.map((p, i) => ({
        label: grain === 'day' ? (cur.length <= 14 ? dow(p.from) : md(p.from)) : grain === 'week' ? md(p.from) : MON[+p.from.slice(5, 7) - 1],
        sub: grain === 'day' && cur.length <= 14 ? md(p.from).split(' ')[1] : null,
        value: p.value, prev: showPrev && prev[i] ? prev[i].value : null, next: p.from > this.today,
        tip: { t: grain === 'day' ? dow(p.from) + ', ' + md(p.from) : grain === 'week' ? 'Week of ' + md(p.from) : MON[+p.from.slice(5, 7) - 1] + ' ' + p.from.slice(0, 4), v: money(p.value), s: showPrev && prev[i] ? 'The period before ' + money(prev[i].value) : p.from === this.today ? 'Today so far' : null },
        from: p.from, to: p.to,
      }));
      el.querySelector('.l7-ans')?.remove();
      /* a best and an average need more than one bar (audit 12-06, Today read "Best day: Sun, Dec 6") */
      if (cur.length > 1) el.insertBefore(h('p', { class: 'l7-ans' }, 'Best ' + word + ': ', h('b', null, pts[bi].tip.t + ', ' + money(cur[bi].value)), '. Average ' + money(avg) + ' a ' + word + '.'), body);
      const W = word[0].toUpperCase() + word.slice(1);
      return withTable(barChart({
        points: pts, axis: v => (v === 0 ? '$0' : short(v)), bestLabel: cur.length > 1 ? 'Best ' + word : null, best: cur.length > 1,
        legend: [h('span', null, h('i', { class: 'sw' }), 'Store sales'), cur.length > 1 ? h('span', null, h('i', { class: 'sb' }), 'Best ' + word) : null, showPrev ? h('span', null, h('i', { class: 'ds' }), 'The period before (dashed, or a line in a taller bar)') : null],
        onPick: (i, p) => metricPop({ title: p.tip.t, value: money(p.value), win: p.from === p.to ? md(p.from) : md(p.from) + ' to ' + md(p.to),
          rows: [['Store sales', money(p.value)], p.prev != null ? ['The period before', money(p.prev)] : null, ['Share of the range', total > 0 ? pctTxt(p.value / total) : 'No data']].filter(Boolean),
          text: 'Online store sales' + (this.scope().length ? ' plus ' + this.scope().map(x => SCOPE_NAME[x]).join(' and ') : '') + ', Shopify total sales less tax.' }),
      }), { caption: 'Store sales by ' + word, cols: [{ key: 'name', label: W, sort: false }, { key: 'value', label: 'Store sales', num: true, fmt: money, keep: true }, ...(showPrev ? [{ key: 'prev', label: 'The period before', num: true, fmt: money, keep: true }] : []), { key: 'share', label: 'Share', num: true, fmt: pctTxt }],
        rows: pts.map(p => ({ name: p.tip.t, value: p.value, prev: p.prev, share: total > 0 ? p.value / total : null })) });
    }, 340));
    };
    el.append(body);
    paint();
    return el;
  }

  /* ---------- Today so far ---------- */
  todayCard() {
    const el = card({ title: 'Today so far', win: 'Today, ' + md(this.today), cls: 'l7-today', sub: 'Store sales hour by hour today, with MER, sales, ad spend and orders so far.',
      how: { text: 'Each bar is one hour of store sales in the store’s own time zone. MER so far is today’s store sales over today’s ad spend on every platform.', limits: 'Ad spend lands through the day, so MER early in the day can read high or low. Hours still to come are dashed.' } });
    el.append(this.slot(async () => {
      const tw = windowFor(this.b, { preset: 'today' });
      const [hrs, orders, mer, sales, spend, goal] = await Promise.all([
        M.todayByHour(this.b).catch(() => ({ hours: [] })), this.metric('orders', tw, { compare: 'none' }), this.metric('store_mer', tw, { compare: 'none' }),
        this.metric('store_sales', tw, { compare: 'none' }), this.metric('ad_spend', tw, { compare: 'none' }), goalFor(this.b, 'store_mer', { from: this.today }).catch(() => null)]);
      const gv = goal && goal.value, scoped = this.scope().length > 0;
      /* no store read yet (audit 12-06: Yak at 7 PM read $0, 0 orders, 0.00x against $151 of spend): say so, never a
         fake $0 */
      const missing = HD.todayStoreMissing({ sales: sales.value, hours: hrs.hours, spend: spend.value, nowHour: HD.hourIn(this.b.tz) });
      const NO_READ = 'No store read yet today';
      const merChip = !missing && mer.value != null && gv && !scoped ? stateChip(mer.value >= gv ? 'good' : 'bad', (mer.value >= gv ? 'On goal ' : 'Under goal ') + ratio(gv)) : null;
      /* the label on the number: all store sales until the online store split is read, Amazon left out (coordinator 12-06) */
      const merNote = HD.merNote(mer);
      const merSub = merChip || merNote ? h('div', null, merChip, merNote ? h('div', { class: 'l7-wn l7-mernote' }, merNote) : null) : null;
      /* on the Today window the hero already shows today's numbers: the card keeps only the hours (audit 12-06) */
      const quad = this.win.preset === 'today' ? null : h('div', { class: 'l7-quad' },
        missing ? tile({ label: 'Store ' + this.merWord(), text: 'Not read yet' }) : tile({ label: 'Store ' + this.merWord(), value: mer.value, fmt: ratio, sub: merSub, onClick: () => this.openMetric('store_mer', tw) }),
        missing ? tile({ label: 'Sales', text: 'Not read yet' }) : tile({ label: 'Sales', value: sales.value, fmt: money, onClick: () => this.openMetric('store_sales', tw) }),
        tile({ label: 'Ad spend', value: spend.value, fmt: money, onClick: () => this.openMetric('ad_spend', tw) }),
        missing ? tile({ label: 'Orders', text: 'Not read yet' }) : tile({ label: 'Orders', value: orders.value, fmt: count, onClick: () => this.openMetric('orders', tw) }));
      if (missing) return h('div', { class: 'l7-today-b' }, quad, h('p', { class: 'l7-empty' }, NO_READ + '. ' + (sales.stateNote ? HD.cleanError(sales.stateNote).replace(/\.?$/, '. ') : '') + 'Sales, orders and MER show once the store answers.'));
      const by = new Map((hrs.hours || []).map(x => [x.hour, x]));
      const nowH = hrs.hours && hrs.hours.length ? Math.max(...hrs.hours.map(x => x.hour)) : -1;
      const pts = Array.from({ length: 24 }, (_, i) => {
        const x = by.get(i);
        return { label: i % 4 === 0 ? hourName(i).replace(' ', '') : '', value: x ? x.sales : 0, next: i > nowH,
          tip: { t: hourName(i) + ' to ' + hourName((i + 1) % 24), v: x ? money(x.sales) : i > nowH ? 'Still to come' : '$0', s: x && x.spend ? 'Ad spend ' + money(x.spend) + (x.running != null ? ', ' + this.merWord() + ' so far ' + ratio(x.running) : '') : null } };
      });
      const peak = pts.reduce((b, p, i) => (!p.next && p.value > pts[b].value ? i : b), 0);
      const hours = barChart({ points: pts, axis: v => (v === 0 ? '$0' : short(v)), inWell: true, bestLabel: null, height: 150, labelEvery: 1 });
      const foot = nowH >= 0 && pts[peak].value > 0 ? h('p', { class: 'l7-foot' }, 'Busiest hour so far: ', h('b', null, hourName(peak) + ', ' + money(pts[peak].value)), '. Hours still to come are dashed.') : h('p', { class: 'l7-foot' }, 'No hourly read for today yet.');
      const hourRows = pts.map((p, i) => ({ name: p.tip.t, sales: p.next ? null : p.value, spend: by.get(i) ? by.get(i).spend : null })).filter(r => r.sales != null);
      return h('div', { class: 'l7-today-b' }, quad, withTable(well('l7-hours', hours), { caption: 'Store sales by hour today', cols: [{ key: 'name', label: 'Hour', sort: false }, { key: 'sales', label: 'Sales', num: true, fmt: money, keep: true }, { key: 'spend', label: 'Ad spend', num: true, fmt: v => (v == null ? 'No data' : money(v)), keep: true }], rows: hourRows }), foot);
    }, 300));
    return el;
  }

  /* ---------- Where sales came from ---------- */
  sourcesCard() {
    const w = this.win;
    const el = card({ title: 'Sales by channel', win: winText(w), cls: 'l7-sources', sub: 'How much of the store’s sales each channel was credited with, next to what was spent on it.',
      how: { text: 'Sales per channel are the sales each channel gets credit for, counted the way picked at the top (Triple Whale by default). Spend is each platform’s own. ROAS is credited sales over spend. Direct is what is left of store sales after the credited channels.', limits: 'Platforms can claim more than the store sold. When they do, Direct reads $0 and the shares are of the credited sales.' } });
    el.append(this.slot(async () => {
      const [store, spend, nc, credit] = await Promise.all([this.metric('store_sales', w, { compare: 'none' }), this.metric('ad_spend', w, { breakdown: true, compare: 'none' }), this.metric('new_customers', w, { compare: 'none' }), HD.creditBySource(this.b, w, this.model.send).catch(() => ({ rows: [] }))]);
      const spendRows = spend.breakdown ? spend.breakdown.rows.filter(r => !r.negative).map(r => ({ id: r.id, label: r.label, value: r.value })) : [];
      const t = HD.sourceRows({ spend: spendRows, credit: credit.rows || [], store: store.value, newCustomers: nc.value, outside: this.scope().includes('amazon') ? [] : ['amazon'] });
      /* the same rows on every brand (Meta, Google, Email and SMS, Direct, plus any channel with spend or sales; Amazon when
         the Include Amazon switch counts it), shares of the rows' sales that add up to 100% (audit 12-06: Lucky read 108%) */
      const rows = HD.channelTable(t);
      if (!rows.some(r => r.sales > 0 || r.spend > 0)) return h('p', { class: 'l7-empty' }, 'No spend and no sales for these dates.');
      const best = rows.filter(r => !r.remainder).reduce((b, r) => (b == null || (r.sales || 0) > (b.sales || 0) ? r : b), null);
      el.querySelector('.l7-ans')?.remove();
      el.insertBefore(h('p', { class: 'l7-ans' }, best ? [h('b', null, best.label), ' brought the most credited sales, ', h('b', null, money(best.sales)), best.roas != null ? ' at ' + ratio(best.roas) + ' ROAS.' : '.'] : 'No channel was credited with sales.', ' Credit: ' + creditBy(this.model.id) + '.'), el.lastChild);
      const COLOR = { meta: 'var(--meta)', google: 'var(--google)', tiktok: 'var(--tiktok-c)', email: 'var(--email)', direct: 'var(--direct)', amazon: 'var(--amz)' };
      const stack = well('l7-stack', h('div', { class: 'l7-stack-bar', role: 'img', 'aria-label': rows.map(r => r.label + ' ' + pctTxt(r.share)).join(', ') },
        rows.filter(r => r.share > 0).map(r => h('i', { style: `flex:${r.share};background:${COLOR[r.id] || 'var(--muted)'}` }))));
      /* a real table (Home mock, DESIGN 5d): one row per channel, the row opens that channel */
      const openRow = r => metricPop({ title: r.label, value: money(r.sales), win: winText(w),
        rows: [['Sales credited', money(r.sales)], ['Share of the channels', r.share != null ? pctTxt(r.share) : 'No data'], ['Ad spend', r.spend != null ? money(r.spend) : 'Not paid'], ['ROAS', r.roas != null ? ratio(r.roas) : 'Not paid'], r.nc != null ? ['New customers credited', count(r.nc)] : null].filter(Boolean),
        text: r.remainder ? 'Store sales no ad platform was credited with: people who came direct, from search or from a post, and orders the pixel could not tie to an ad.' : 'Sales ' + creditBy(this.model.id) + ' credits to ' + r.label + '. Spend is the platform’s own.',
        actions: !r.remainder && ['meta', 'google', 'tiktok'].includes(r.id) ? [h('a', { class: 'l7-btn', href: `#/brand/${encodeURIComponent(this.b.slug)}/ads/${r.id}` }, 'Open ' + r.label)] : [] });
      const notPaid = v => (v == null ? h('span', { class: 'l7-nil' }, 'Not paid') : null);
      const list = table7({ caption: 'Sales by channel: sales, share, ad spend and ROAS', onRow: openRow,
        cols: [
          { key: 'label', label: 'Channel', sort: false, fmt: (v, r) => h('span', { class: 'l7-chn' }, h('i', { class: 'mk', style: `background:${COLOR[r.id] || 'var(--muted)'}`, 'aria-hidden': 'true' }), v) },
          { key: 'sales', label: 'Sales', num: true, keep: true, fmt: v => (v != null ? money(v) : h('span', { class: 'l7-nil' }, 'Not credited')) },
          { key: 'share', label: 'Share', num: true, fmt: v => (v != null ? pctTxt(v) : '') },
          { key: 'spend', label: 'Ad spend', num: true, fmt: v => notPaid(v) || money(v) },
          { key: 'roas', label: 'ROAS', num: true, keep: true, fmt: v => notPaid(v) || ratio(v) }],
        rows });
      const totals = h('p', { class: 'l7-foot' }, 'Store sales ', h('b', null, money(t.total.sales)), ' · Ad spend ', h('b', null, money(t.total.spend)), t.total.mer != null ? [' · ' + this.merWord() + ' ', h('b', null, ratio(t.total.mer))] : null, t.over ? ' · Platforms claimed ' + money(t.over) + ' more than the store sold, so Direct reads $0 and the shares are of the credited sales.' : '');
      return h('div', null, stack, list, totals);
    }, 280));
    return el;
  }

  /* ---------- What a new customer is worth ---------- */
  customersCard() {
    const el = card({ title: 'New customer value', win: 'Customers from the last 12 months', cls: 'l7-cust', sub: 'What a new customer spends in their first 90 days, and how fast that pays back what they cost to get.',
      how: { text: 'Every customer whose first order was in the last 12 months is followed for 90 days after it. Spent in first 90 days is their average total, paying orders only. Cost to get one is ad spend over new customers. Pays back is the day what they spent, after product cost, passes that cost.', limits: 'Customers newer than 90 days are left out of the 90 day numbers. Payback needs product costs set in Brand settings.' } });
    el.append(this.slot(async () => {
      const w90 = windowFor(this.b, { preset: '90d' });
      let [c, cost] = await Promise.all([customersFor(this.b, w90), costFor(this.b).catch(() => null)]);
      /* a read that did not reach the server (Lucky's twelve months is a big answer: "Failed to fetch", audit 12-06)
         is tried once more, then shown as a plain error with Try again (slot), never the browser's own words */
      if (!c.answer && c.state === 'error') c = await customersFor(this.b, w90);
      if (!c.answer && c.state === 'error') throw new Error(HD.cleanError(c.stateNote));
      if (!c.answer) return h('p', { class: 'l7-empty' }, c.stateNote || 'No customer data for this brand yet.');
      const v = M.valueTilesFrom(c.answer, cost, { brand: this.b, win: w90 });
      const curve = M.ltvCurveFrom(c.answer, cost, { brand: this.b, win: w90 });
      const gap = M.gapBinsFrom(c.answer, { brand: this.b, win: w90 });
      const p90 = (curve.points || []).find(p => p.days === 90);
      const first = curve.firstAov;
      el.querySelector('.l7-ans')?.remove();
      const ratioV = v.ratio && v.ratio.value;
      el.insertBefore(h('p', { class: 'l7-ans' }, ratioV != null ? [h('b', null, (ratioV >= 1 ? 'Yes' : 'Not yet') + ': '), 'a new customer spends ', h('b', null, money(v.ltv.value)), ' in 90 days against ', h('b', null, money(v.cost.value)), ' to get them, so they bring back ' + ratio(ratioV) + ' what they cost.'] : 'Spent in the first 90 days, against what a new customer costs.'), el.lastChild);
      const pts = (curve.points || []).filter(p => p.days <= 365);
      const maxV = Math.max(...pts.map(p => p.ltv || 0), curve.cost || 0, 1);
      const curveSvg = pts.length > 1 ? (() => {
        const X = i => (i / (pts.length - 1)) * 100, Y = val => 100 - (val / maxV) * 92;
        const d = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.ltv || 0).toFixed(1)).join(' ');
        const n = h('div', { class: 'l7-curve', 'aria-hidden': 'true' }); n.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="ca" d="${d} L100 100 L0 100 Z"/><path class="cl" d="${d}"/>${curve.cost ? `<line class="cc" x1="0" x2="100" y1="${Y(curve.cost)}" y2="${Y(curve.cost)}"/>` : ''}</svg>`; return n;
      })() : null;
      const rep = p90 && p90.repeat != null ? p90.repeat : v.repeat.value;
      const ring = h('div', { class: 'l7-ringw', 'aria-hidden': 'true', style: `--v:${Math.round((rep || 0) * 100)}` });
      const payTxt = curve.payback === 'first_order' ? 'On the first order' : curve.paybackDays != null ? 'About day ' + curve.paybackDays : curve.payback === 'never' ? 'Not within a year' : 'Needs brand costs';
      const payShort = curve.payback === 'first_order' ? 'First order' : curve.paybackDays != null ? 'Day ' + curve.paybackDays : curve.payback === 'never' ? 'Not in a year' : 'Needs costs'; // fits a tile on a phone; the pop-up says it in full
      const payPct = curve.paybackDays != null ? Math.min(100, (curve.paybackDays / 90) * 100) : curve.payback === 'first_order' ? 0 : null;
      const grid = h('div', { class: 'l7-cust-g' },
        tile({ label: 'First order', value: first, fmt: money, win: 'Average first order', onClick: () => this.custPop('First order', money(first), 'The average first order of a new customer.', c.answer) }),
        tile({ label: 'Spent in first 90 days', value: v.ltv.value, fmt: money, sub: curveSvg, win: v.ltv.customers != null ? count(v.ltv.customers) + ' customers 90+ days old' : null, onClick: () => this.custPop('Spent in first 90 days', money(v.ltv.value), v.ltv.definition && v.ltv.definition.text) }),
        tile({ label: 'Buy again within 90 days', value: rep, fmt: pctTxt, sub: ring, onClick: () => this.custPop('Buy again within 90 days', pctTxt(rep), 'Share of new customers who ordered a second time within 90 days of their first order.') }),
        tile({ label: 'Days to second order', value: gap.median, fmt: v2 => (v2 == null ? 'No data' : Math.round(v2) + ' days'), win: 'Median, customers with 2+ orders', onClick: () => this.custPop('Days to second order', gap.median != null ? Math.round(gap.median) + ' days' : 'No data', 'The middle customer of those who came back placed their second order this many days after the first.') }),
        tile({ label: 'Pays back', text: payShort, sub: payPct != null ? h('div', { class: 'l7-pbar', 'aria-hidden': 'true' }, h('i', { style: `left:${payPct}%` })) : null, win: curve.margin != null ? 'After product cost, against ' + money(curve.cost) : 'Set product costs to see payback', onClick: () => this.custPop('Pays back', payTxt, 'When what a new customer spent, after product cost, passes what it cost to get them. ' + (curve.costLabel || '')) }));
      return grid;
    }, 200));
    return el;
  }
  custPop(title, value, text) { metricPop({ title, value, win: 'Customers from the last 12 months', text: (text || '') + ' Source: Triple Whale orders, followed per customer.' }); }

  /* ---------- an added metric card ---------- */
  metricCard(key) {
    const d = CATALOG[key] || {};
    const el = card({ title: d.label || key, win: winText(this.win), cls: 'l7-mcard', sub: d.text || d.definition || 'This number by day for the dates at the top.' });
    el.append(this.slot(async () => {
      const m = await this.metric(key, this.win, { series: true });
      const f = asFmt(m.format);
      const c = m.compare;
      return h('div', { class: 'l7-mrow' },
        tile({ label: m.label, value: m.value, fmt: f, vs: c && c.value != null ? { before: c.value, change: c.deltaPct ?? null, better: c.better ?? null, pts: m.format === 'pct', word: compareWords(c.window) } : null, sub: !(c && c.value != null) && m.state !== 'ok' && m.stateNote ? h('div', { class: 'l7-wn' }, m.stateNote) : null, onClick: () => this.openMetric(key) }),
        (m.series || []).length > 1 ? barChart({ points: m.series.map(p => ({ label: md(p.date), value: p.value || 0, tip: { t: dow(p.date) + ', ' + md(p.date), v: f(p.value) } })), axis: v => (m.format === 'money' ? short(v) : m.format === 'ratio' ? v.toFixed(1) + 'x' : String(Math.round(v))), height: 140, bestLabel: null, best: false }) : null);
    }, 160));
    return el;
  }

  /* ---------- the metric pop-up ---------- */
  async openMetric(key, win = this.win) {
    /* the shared metric panel (pages/metric): the compare chart, the compare picker and expand by the title, the same
       panel every page opens (audit 12-06: Home opened a small list). The small pop-up is only the fallback. */
    try {
      const mod = await import('../metric/index.js');
      if (mod.openMetric(key, { brand: this.b, win, compare: this.opts.compare && this.opts.compare !== 'none' ? this.opts.compare : undefined, model: this.opts.model })) return;
    } catch {}
    const m = await this.metric(key, win, { breakdown: true });
    const f = asFmt(m.format);
    const rows = m.breakdown && m.breakdown.rows ? m.breakdown.rows.filter(r => r.value != null).map(r => [r.label, asFmt(r.format || m.format)(r.value)]) : [];
    if (m.compare && m.compare.value != null) rows.push([m.compare.kind === 'year' ? 'Last year' : 'The period before', f(m.compare.value)]);
    if (m.source && m.source.name) rows.push(['Source', m.source.name]);
    metricPop({ title: m.label, value: f(m.value), win: winText(win), rows, text: [m.definition && m.definition.text, m.state !== 'ok' && m.stateNote ? m.stateNote + '.' : null].filter(Boolean).join(' ') });
  }
}
