/* Home on the v7 design system (profit/DESIGN.md section 5c, the approved mock of 2026-12-05), on live data.
   Default cards: the main card (Cole 12-10: Store sales, Ad spend, MER and Cost per new customer side by side over one
   chart that any of the four can draw, hour by hour on the Today window; it replaced the hero line, Sales by day and
   Today so far, which said the same thing three times), the AI card, Sales by channel, New customer value. Edit home: drag or move, Remove, and
   "Add a card" opens the card library; saved per person and brand (setting home7:<brand id>).
   Numbers: metrics.js only. Attribution: the picked model (Triple Whale last click by default). MER: online store
   sales over ad spend without Amazon ads; the Include Amazon / TikTok Shop switch adds their sales to the top and
   Amazon ads to the bottom (Cole 12-06), and it reads "MER incl. ..." with no verdict. Every number says its window. Read only, except Yes / Not now on an AI move, which go
   through pages/ads/act.js (the Meta check, the write and the decision, the same as Ads). */

import { h, ic, tooltip, addStyles } from '../../kit.js';
import { AI_NAME } from '../../config.js';
import { numText } from '../../kit/number.js';
import { settingNow, saveSetting } from '../../data.js';
import { modelLabel, modelOf } from '../../sources.js';
import { windowFor, trendChoice, setTrend, trendWindow, compareWords } from '../../window.js';
import { CATALOG } from '../../defs.js';
import { popover } from '../../kit/overlay.js';
import { session } from '../../session.js';
import { saveMerChannels } from '../settings/reads.js';
import { MER_CHANNEL_CHOICES, merChannelsOf, merChannelsNext, merChannelsText } from '../settings/model.js';
import * as M from '../../metrics.js';
import * as HD from './homedata.js';
import { callsFor } from '../../calls.js';
import { customersFor, costFor } from '../customers/reads.js';
import { card, tile, well, btn, heroPanel, howFold7, aiCard, barChart, metricPop, cardLibrary, rise, sheet7, withTable, table7, trendControl } from '../../kit/v7.js';
import { columnsChart, linesChart, V7_CSS } from '../metric/v7.js';
import { tipTitle, hideTip } from '../../kit/hovertip.js';

/* ---------- formats (the one number rule: $1,000 and up without cents, ratios 2 decimals) ---------- */
const money = v => (v == null ? 'No data' : numText(v, 'money').replace(/\.00$/, '')); // whole dollars drop the .00
/** Who gave the credit, in words: 'Triple Whale last click' for a Triple Whale model, the platform's name for its own count. */
/* the main card's fold: where each of the four numbers comes from (it took Sales by day's fold) */
const MAIN_HOW = isToday => ({
  text: 'Store sales: Shopify total sales less tax, for the channels counted in Brand settings. Ad spend: what each ad platform says it spent. ' +
    'MER: store sales over ad spend. Cost per new customer: ad spend over new customers. ' +
    (isToday ? 'Today the chart is hour by hour in the store’s own time zone; MER by the hour is MER so far, today’s sales over today’s spend up to that hour.'
      : 'Each bar or point is one day, week or month. A week or month adds up its days, and its MER and cost per new customer use only the days that have both numbers.') +
    ' The dashed shape is the period before, shown for store sales when a compare is picked at the top.',
  limits: ['A day with a number missing shows a gap, never $0.', 'Today is still filling in, so its bar is short until the day ends.', 'New customers are not read by the hour, so cost per new customer has no hourly chart.', 'A week or month cut by the start of the window reads low.'],
});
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
export const DEFAULT_ORDER = ['sources', 'customers'];
const CARD_NAME = { sources: 'Sales by channel', customers: 'New customer value' };
const METRIC_GROUPS = [
  { name: 'Store', keys: ['store_sales', 'orders', 'new_customers', 'aov'] },
  { name: 'All ads', keys: ['ad_spend', 'store_mer', 'new_customer_mer', 'cac'] },
  { name: 'Ads: Meta', keys: ['meta_spend', 'meta_sales', 'meta_roas', 'meta_cpa'] },
  { name: 'Ads: Google', keys: ['google_spend', 'google_sales', 'google_roas', 'google_cpa'] },
  { name: 'Ads: TikTok', keys: ['tiktok_spend'] },
];
/* the main card's four numbers: the read, the words, the format, how its change reads and how it is charted */
const MAIN = [
  { id: 'sales', key: 'store_sales', label: 'Store sales', fmt: money, format: 'money', chart: 'bars' },
  { id: 'spend', key: 'ad_spend', label: 'Ad spend', fmt: money, format: 'money', chart: 'bars' },
  { id: 'mer', key: 'store_mer', label: 'MER', fmt: ratio, format: 'ratio', chart: 'line' },
  { id: 'cac', key: 'cac', label: 'Cost per new customer', fmt: money, format: 'money', chart: 'line', lowBetter: true },
];
/** Which of the four the main chart draws, saved per person for every brand. */
export const CHART_KEY = 'home7:chart';
export const mainPick = v => (MAIN.some(m => m.id === v) ? v : 'sales');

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
    return { order, hidden: Array.isArray(v.hidden) ? v.hidden : [], ai: v.ai !== false };
  }
  saveLayout(patch) {
    if (Object.keys(patch).length) saveSetting(this.layoutKey(), { ...this.layout(), ...patch });
  }

  head() {
    this.ctx.setHead({ title: 'Home', hideTitle: true, sources: [...this.sources.values()], actions: [this.pageMenu(), this.editButton()], phoneAction: null });
  }
  /** The ⋯ page menu (back on the new Home, Cole 2026-12-14: "where we choose if TikTok Shop and Amazon sales are
      included"). The boxes ARE the brand's setting (Brand settings > Goals and ad rules, mer_channels), so everyone
      sees the same Store MER; ticking one saves it and redraws Home. Clients see the boxes but cannot change them. */
  pageMenu() {
    const b = h('button', { type: 'button', class: 'v7-chip hm7-pm', 'aria-label': 'Page settings', 'aria-haspopup': 'dialog' }, ic('more'));
    tooltip(b, 'Page settings: which sales count in MER');
    b.addEventListener('click', () => {
      const who = (() => { try { return session(); } catch { return {}; } })();
      const ro = who.role === 'client' || !!who.asClient;
      let cur = merChannelsOf(M.includeChannels(this.b));
      const say = h('small', { class: 'hm7-pm-say', role: 'status' }, 'Counted now: ' + merChannelsText(cur) + '.');
      const line = (label, note, box) => h('label', { class: 'hm7-pm-row' }, box, h('span', null, h('b', null, label), h('small', null, note)));
      const store = h('input', { type: 'checkbox', checked: '', disabled: '', 'aria-label': 'Online store counts in MER' });
      const boxes = MER_CHANNEL_CHOICES.map(c => {
        const x = h('input', { type: 'checkbox', disabled: ro ? '' : null, 'aria-label': c.label + ' counts in MER' });
        x.checked = cur.includes(c.id);
        x.addEventListener('change', async () => {
          const next = merChannelsNext(cur, c.id, x.checked);
          x.disabled = true;
          try {
            await saveMerChannels(this.b, next);
            cur = next; say.textContent = 'Counted now: ' + merChannelsText(cur) + '. Updating Home...';
            location.reload();
          } catch (e) { x.checked = !x.checked; x.disabled = false; say.textContent = 'Not saved: ' + ((e && e.message) || 'try again'); }
        });
        return line(c.label, c.note, x);
      });
      const costs = h('a', { class: 'hm7-pm-link', href: `#/brand/${encodeURIComponent(this.b.slug)}/settings/index?s=costs` }, 'Edit costs');
      costs.addEventListener('click', () => pop.close(true));
      const body = h('div', { class: 'hm7-pm-list', role: 'dialog', 'aria-label': 'Page settings' },
        h('div', { class: 'hm7-pm-h' }, 'Sales that count in MER'),
        line('Online store', 'Always counts', store), ...boxes, say,
        ro ? h('small', { class: 'hm7-pm-say' }, 'The agency team sets this.') : null,
        h('div', { class: 'hm7-pm-h' }, 'Costs'), costs);
      const pop = popover(b, body, { placement: 'bottom-end', label: 'Page settings', sheetOnPhone: true });
    });
    return b;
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
    const top = h('div', { class: 'l7-top' + (L.ai ? '' : ' solo') }, rise(this.hero(), 0), L.ai ? rise(this.ai(), 1) : null);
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

  /* ---------- the main card (Cole 12-10): four numbers, one chart, the fold ----------
     Store sales, Ad spend, MER and Cost per new customer for the dates at the top, each with its change pill. Under
     them one chart for the same dates; pointing at a day shows all four numbers for that day in the one shared
     tooltip (kit/hovertip.js through metric/v7.js), and pressing a number switches what the chart draws. On the Today
     window the chart is hour by hour (metrics.todayByHour, the read Today so far used). The day numbers come from the
     day series the tiles already read (Store sales, Ad spend, New customers): MER and cost per new customer by day are
     worked out in homedata.js dayRows, with a gap wherever a part is missing. */
  hero() {
    addStyles('mx-v7-styles', V7_CSS);
    const w = this.win, cmp = this.opts.compare, isToday = w.preset === 'today';
    const label = id => (id === 'mer' ? this.merWord() : MAIN.find(m => m.id === id).label);
    let pick = mainPick(settingNow(CHART_KEY, null));
    const head = h('div', { class: 'l7-card-h' }, h('h2', null, 'Sales and ad spend'), h('span', { class: 'l7-win' }, winText(w)));
    const ans = h('p', { class: 'l7-hero-ans' }, h('span', { class: 'l7-skel', style: 'display:block;height:20px;width:70%', 'aria-hidden': 'true' }));
    const stats = h('div', { class: 'l7-hstats l7-four', role: 'group', 'aria-label': 'The four numbers. Press one to chart it.' });
    stats.append(...MAIN.map(() => h('div', { class: 'l7-tile l7-hstat' }, h('div', { class: 'l7-skel', style: 'height:64px', 'aria-hidden': 'true' }))));
    const chartTitle = h('h3', null, '');
    const openBtn = btn('', { onClick: () => this.openMetric(MAIN.find(m => m.id === pick).key) });
    let tc = trendChoice();
    const trend = isToday ? null : trendControl({ value: tc, onChange: v => { tc = setTrend(v); paint(); } });
    const legend = h('div', { class: 'l7-one-lg', 'aria-hidden': 'true' });
    const chartHead = h('div', { class: 'l7-one-ch' }, chartTitle, legend, h('span', { class: 'sp' }), trend, openBtn);
    const chartBox = h('div', { class: 'l7-one-chart' }, h('div', { class: 'l7-skel', style: 'height:240px', 'aria-hidden': 'true' }));
    /* a phone puts Open under the chart, so the chart starts higher on the first screen; a desktop keeps it in the head */
    const foot = h('div', { class: 'l7-one-foot' });
    const phoneQ = typeof matchMedia === 'function' ? matchMedia('(max-width: 767px)') : null;
    const placeOpen = () => (phoneQ && phoneQ.matches ? foot.append(openBtn) : chartHead.append(openBtn));
    placeOpen();
    if (phoneQ && phoneQ.addEventListener) phoneQ.addEventListener('change', placeOpen);
    const panel = heroPanel({ label: 'Sales and ad spend, ' + winText(w), kids: [head, ans, stats, chartHead, chartBox, foot, howFold7(MAIN_HOW(isToday))] });
    panel.classList.add('l7-one');

    /* the numbers for the dates at the top: the tiles and the answer line */
    const o = { series: true, compare: cmp };
    const tops = Promise.all([this.metric('store_sales', w, o), this.metric('ad_spend', w, { ...o, breakdown: true }), this.metric('new_customers', w, o),
      this.metric('store_mer', w, { compare: cmp }), this.metric('cac', w, { compare: cmp })]);
    /* today: a $0 with no hourly read behind it is a missing read, not a sale-less day (audit 12-06, Yak) */
    const hoursRead = isToday ? M.todayByHour(this.b).catch(() => ({ hours: [] })) : null;
    const missingP = (async () => {
      if (!isToday) return false;
      const [[sales, spend], hrs] = await Promise.all([tops, hoursRead]);
      return HD.todayStoreMissing({ sales: sales.value, hours: hrs.hours, spend: spend.value, nowHour: HD.hourIn(this.b.tz) });
    })().catch(() => false);
    /* the goal lines: read with the tops, so a saved MER or cost pick draws its goal on the first paint */
    const goalOf = m => (m && m.goal && m.goal.value != null ? +m.goal.value : null);
    const goalsP = tops.then(([, , , mer, cac]) => ({ mer: this.scope().length > 0 ? null : goalOf(mer), cac: goalOf(cac) })).catch(() => ({ mer: null, cac: null }));
    const tilesOn = () => [...stats.children].forEach(t => { if (!t || !t.dataset || !t.dataset.pick) return; const on = t.dataset.pick === pick; t.classList[on ? 'add' : 'remove']('on'); t.setAttribute('aria-pressed', String(on)); });
    /* a tap on another number charts it; a tap on the number already charted opens it (what it is made of, day by day) */
    const setPick = id => { if (id === pick) return this.openMetric(MAIN.find(m => m.id === id).key); pick = id; saveSetting(CHART_KEY, id); tilesOn(); draw(); };
    (async () => {
      const [[sales, spend, nc, mer, cac], missing] = await Promise.all([tops, missingP]);
      const vs = (m, x = {}) => (cmp === 'none' ? null : { before: m && m.compare ? m.compare.value : null, change: m && m.compare ? m.compare.deltaPct ?? null : undefined, better: m && m.compare ? m.compare.better ?? null : undefined, word: compareWords((m && m.compare && m.compare.window) || (sales.compare && sales.compare.window)), ...x });
      const scoped = this.scope().length > 0;
      const parts = spend.breakdown ? spend.breakdown.rows.filter(r => !r.negative && r.value > 0).map(r => r.label + ' ' + money(r.value)).slice(0, 2).join(' · ') : '';
      const merGoal = scoped ? null : goalOf(mer), cacGoal = goalOf(cac);
      const subs = {
        sales: null,
        spend: parts ? h('div', { class: 'l7-wn' }, parts) : null,
        mer: HD.merNote(mer) || merGoal ? h('div', null, HD.merNote(mer) ? h('div', { class: 'l7-wn l7-mernote' }, HD.merNote(mer)) : null, merGoal ? h('div', { class: 'l7-wn' }, 'Goal ' + ratio(merGoal)) : null) : null,
        cac: h('div', { class: 'l7-wn l7-keep' }, missing ? 'New customers not read yet' : nc.value != null ? count(nc.value) + ' new customers' : 'New customers not read', cacGoal ? ' · Goal ' + money(cacGoal) : ''),
      };
      const reads = { sales, spend, mer, cac };
      const tiles = MAIN.map(d => {
        const m = reads[d.id], notRead = missing && d.id !== 'spend';
        const t = tile({ label: label(d.id), value: m.value, fmt: d.fmt, text: notRead ? 'Not read yet' : undefined, vs: notRead ? null : vs(m, { lowBetter: !!d.lowBetter, neutral: d.id === 'spend' }),
          sub: subs[d.id], cls: 'l7-hstat l7-pick', onClick: () => setPick(d.id) });
        /* a screen reader hears "Chart" before the whole tile (label, number, pill, goal), not a short label over it */
        t.prepend(h('span', { class: 'l7-sr' }, 'Chart '));
        t.dataset.pick = d.id;
        return t;
      });
      stats.replaceChildren(...tiles);
      tilesOn();
      const a = missing ? null : HD.mainAnswer({ sales: sales.value, spend: spend.value, mer: mer.value, cac: cac.value });
      /* native replaceChildren takes no arrays and prints null: flatten and drop the empty parts */
      ans.replaceChildren(...(missing ? ['No store read yet today. Ad spend so far is ', h('b', null, money(spend.value)), '.']
        : !a ? [HD.heroEmptyText(sales)]
        : [h('b', null, money(a.sales)), ' in store sales', a.spend != null ? [' on ', h('b', null, money(a.spend)), ' of ad spend'] : null, a.mer != null ? [': ', h('b', null, ratio(a.mer)), ' ' + this.merWord()] : null, a.cac != null ? [' and ', h('b', null, money(a.cac)), ' per new customer'] : null, '.']).flat().filter(x => x != null));
    })().catch(e => { stats.replaceChildren(); ans.replaceChildren('No store sales: ' + HD.cleanError(e && e.message)); });

    /* the chart: rows for the window (memo per window and grain, so a switch of number reads nothing new) */
    const at = () => {
      if (isToday) return { w, span: null, grain: 'hour', matched: true };
      const span = trendWindow(w, tc);
      const matched = !span || span.matched;
      return { w: matched ? w : windowFor(this.b, { preset: 'custom', from: span.from, to: span.to }), span, matched, grain: span ? span.grain : bucketFor(daysIn(w)) };
    };
    const memo = new Map();
    const rowsFor = ({ w: cw, grain, matched }) => {
      const k = grain + '|' + cw.from + '|' + cw.to;
      if (!memo.has(k)) memo.set(k, (async () => {
        if (grain === 'hour') {
          const [hrs, missing] = await Promise.all([hoursRead, missingP]);
          return { rows: HD.hourRows(hrs.hours, HD.hourIn(this.b.tz)), prev: null, missing };
        }
        const oo = { series: true, compare: matched ? cmp : 'none' };
        const [s, p, n] = await Promise.all([this.metric('store_sales', cw, oo), this.metric('ad_spend', cw, { ...oo, breakdown: true }), this.metric('new_customers', cw, oo)]);
        const rows = HD.bucketRows(HD.dayRows({ sales: s.series, spend: p.series, nc: n.series }), grain);
        /* the period before, bucket by bucket over the same number of days (never a 6-day week beside a 1-day stub) */
        const prev = matched && cmp !== 'none' && (s.compareSeries || []).length ? HD.alignPrev(rows, s.compareSeries) : null;
        return { rows, prev, note: [s.seriesNote, p.seriesNote].filter(Boolean).join('. ') || null, empty: !(s.series || []).length ? HD.heroEmptyText(s) : null };
      })());
      return memo.get(k);
    };
    let ticket = 0;
    const draw = () => {
      const my = ++ticket;
      hideTip(); // the last drawing's box goes with it
      const win = at();
      const d = MAIN.find(m => m.id === pick), grain = win.grain;
      const unit = grain === 'hour' ? 'hour' : grain;
      chartTitle.textContent = (pick === 'mer' && grain === 'hour' ? label('mer') + ' so far' : label(pick)) + ' by ' + unit + (win.span && !win.matched ? ', ' + win.span.label : '');
      openBtn.querySelector('span') ? (openBtn.querySelector('span').textContent = 'Open ' + label(pick)) : openBtn.append(h('span', null, 'Open ' + label(pick)));
      Promise.all([rowsFor(win), pick === 'mer' || pick === 'cac' ? goalsP : null]).then(([R, goals]) => {
        if (my !== ticket) return;
        head.querySelector('.l7-view-sw')?.remove(); // the Chart / Table switch of the last drawing (the dock moved it here)
        legend.replaceChildren();
        if (R.missing) return chartBox.replaceChildren(h('p', { class: 'l7-hero-one' }, 'No store read yet today. Sales, MER and cost per new customer show by the hour once the store answers.'));
        if (R.empty && pick !== 'spend') return chartBox.replaceChildren(h('p', { class: 'l7-hero-one' }, R.empty));
        if (pick === 'cac' && grain === 'hour') return chartBox.replaceChildren(h('p', { class: 'l7-hero-one' }, 'New customers are not read by the hour, so cost per new customer has no chart for today. The number above is today so far.'));
        const rows = R.rows, field = pick === 'mer' && grain === 'hour' ? 'running' : pick;
        const vals = rows.map(r => r[field]);
        if (!rows.length || vals.every(v => v == null)) return chartBox.replaceChildren(h('p', { class: 'l7-hero-one' }, 'No ' + (grain === 'hour' ? 'hour by hour' : 'day by day') + ' numbers for these dates yet.'));
        const prev = pick === 'sales' && R.prev && (d.chart === 'line' || rows.length <= 31) ? R.prev.slice(0, rows.length) : null;
        const goal = goals ? goals[pick] : null;
        const prevName = cmp === 'year' ? 'Last year' : cmp === 'week' ? 'A week back' : 'The period before';
        const name = (r, i) => (grain === 'hour' ? tipTitle(r.hour, 'hour') + ' to ' + tipTitle((r.hour + 1) % 24, 'hour') : tipTitle(r.from, grain));
        const tipRows = i => HD.mainTip(rows[i], { pick, grain, name: name(rows[i], i), merWord: this.merWord(), prev: prev ? prev[i] : null, prevName, fmt: { money, ratio, count } });
        /* the last hour's label stays blank: the chart always prints the last label, and 11 PM ran into 10 PM */
        const labels = rows.map(r => (grain === 'hour' ? (r.hour === 23 ? '' : hourName(r.hour)) : grain === 'month' ? MON[+r.from.slice(5, 7) - 1] : md(r.from)));
        /* cur names the series; title is the whole chart (by hour, week or month too), so no "by day by day" */
        const names = { cur: pick === 'mer' && grain === 'hour' ? label('mer') + ' so far' : label(pick), title: chartTitle.textContent };
        const chart = d.chart === 'bars'
          ? columnsChart({ cur: vals, prev, labels, tipTitle: tipRows, format: 'money', height: 240, names })
          : linesChart({ cur: vals, prev, labels, tipTitle: tipRows, format: d.format, goal, goalLabel: 'Goal', height: 240, names, fit: true });
        legend.append(...[h('span', null, h('i', { class: 'sw ' + (d.chart === 'bars' ? 'bar' : 'ln') }), pick === 'mer' && grain === 'hour' ? label('mer') + ' so far' : label(pick)),
          prev ? h('span', null, h('i', { class: 'sw ' + (d.chart === 'bars' ? 'cmpb' : 'dsh') }), prevName) : null,
          goal != null ? h('span', null, h('i', { class: 'sw gl' }), 'Goal') : null].filter(Boolean));
        const W = unit[0].toUpperCase() + unit.slice(1);
        const fmtN = f => v => (v == null ? 'No data' : f(v));
        const table = { caption: chartTitle.textContent + ', with the other numbers', cols: [{ key: 'name', label: W, sort: false }, { key: 'sales', label: 'Store sales', num: true, fmt: fmtN(money), keep: true },
          { key: 'spend', label: 'Ad spend', num: true, fmt: fmtN(money) }, { key: 'mer', label: this.merWord(), num: true, fmt: fmtN(ratio), keep: true }, { key: 'cac', label: 'Cost per new customer', num: true, fmt: fmtN(money) }, { key: 'nc', label: 'New customers', num: true, fmt: fmtN(count) }],
          rows: rows.filter(r => !r.next).map((r, i) => ({ name: name(r, i), sales: r.sales, spend: r.spend, mer: grain === 'hour' ? r.running : r.mer, cac: r.cac, nc: r.nc })) };
        chartBox.replaceChildren(...[withTable(chart, table), R.note ? h('p', { class: 'l7-wn l7-one-note' }, R.note + '.') : null].filter(Boolean));
      }).catch(e => { if (my === ticket) chartBox.replaceChildren(h('p', { class: 'l7-hero-one' }, 'Could not load the chart. ' + HD.cleanError(e && e.message))); });
    };
    const paint = () => draw();
    draw();
    return panel;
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
    const el = card({ title: 'New customer value', win: 'Customers from the last 12 months', own: true, cls: 'l7-cust', sub: 'What a new customer spends in their first 90 days, and how fast that pays back what they cost to get.',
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
