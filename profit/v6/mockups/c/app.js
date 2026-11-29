/* v6 Direction C "Command": shared script for index.html (Home), ads.html (Ads > Meta) and metric.html.
   Sample world only (profit/v6/pages/_sample). Nothing here calls a live route; every write is a local sample
   change that lands in Changes with Undo. Charts are hand-rolled SVG. */

import { APP_NAME } from '../../config.js';
import { brandMark, sourceLogo } from '../../icons.js';

/* Tabler Icons 3.19.0 (MIT), outline set, paths copied from cdn.jsdelivr.net/npm/@tabler/icons@3.19.0/icons/outline */
const TI = {"alert-octagon":"<path d=\"M12.802 2.165l5.575 2.389c.48 .206 .863 .589 1.07 1.07l2.388 5.574c.22 .512 .22 1.092 0 1.604l-2.389 5.575c-.206 .48 -.589 .863 -1.07 1.07l-5.574 2.388c-.512 .22 -1.092 .22 -1.604 0l-5.575 -2.389a2.036 2.036 0 0 1 -1.07 -1.07l-2.388 -5.574a2.036 2.036 0 0 1 0 -1.604l2.389 -5.575c.206 -.48 .589 -.863 1.07 -1.07l5.574 -2.388a2.036 2.036 0 0 1 1.604 0z\"/><path d=\"M12 8v4\"/><path d=\"M12 16h.01\"/>","alert-triangle":"<path d=\"M12 9v4\"/><path d=\"M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0z\"/><path d=\"M12 16h.01\"/>","arrow-back-up":"<path d=\"M9 14l-4 -4l4 -4\"/><path d=\"M5 10h11a4 4 0 1 1 0 8h-1\"/>","arrow-narrow-down":"<path d=\"M12 5l0 14\"/><path d=\"M16 15l-4 4\"/><path d=\"M8 15l4 4\"/>","arrow-narrow-up":"<path d=\"M12 5l0 14\"/><path d=\"M16 9l-4 -4\"/><path d=\"M8 9l4 -4\"/>","arrows-diagonal-2":"<path d=\"M16 20l4 0l0 -4\"/><path d=\"M14 14l6 6\"/><path d=\"M8 4l-4 0l0 4\"/><path d=\"M4 4l6 6\"/>","arrows-exchange":"<path d=\"M7 10h14l-4 -4\"/><path d=\"M17 14h-14l4 4\"/>","bell":"<path d=\"M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6\"/><path d=\"M9 17v1a3 3 0 0 0 6 0v-1\"/>","calendar":"<path d=\"M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12z\"/><path d=\"M16 3v4\"/><path d=\"M8 3v4\"/><path d=\"M4 11h16\"/><path d=\"M11 15h1\"/><path d=\"M12 15v3\"/>","chart-bar":"<path d=\"M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z\"/><path d=\"M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z\"/><path d=\"M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z\"/><path d=\"M4 20h14\"/>","chevron-down":"<path d=\"M6 9l6 6l6 -6\"/>","chevron-left":"<path d=\"M15 6l-6 6l6 6\"/>","chevron-right":"<path d=\"M9 6l6 6l-6 6\"/>","chevron-up":"<path d=\"M6 15l6 -6l6 6\"/>","circle-check":"<path d=\"M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0\"/><path d=\"M9 12l2 2l4 -4\"/>","columns":"<path d=\"M4 6l5.5 0\"/><path d=\"M4 10l5.5 0\"/><path d=\"M4 14l5.5 0\"/><path d=\"M4 18l5.5 0\"/><path d=\"M14.5 6l5.5 0\"/><path d=\"M14.5 10l5.5 0\"/><path d=\"M14.5 14l5.5 0\"/><path d=\"M14.5 18l5.5 0\"/>","copy":"<path d=\"M7 7m0 2.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z\"/><path d=\"M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1\"/>","dots":"<path d=\"M5 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\"/><path d=\"M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\"/><path d=\"M19 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\"/>","download":"<path d=\"M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2\"/><path d=\"M7 11l5 5l5 -5\"/><path d=\"M12 4l0 12\"/>","external-link":"<path d=\"M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6\"/><path d=\"M11 13l9 -9\"/><path d=\"M15 4h5v5\"/>","eye-off":"<path d=\"M10.585 10.587a2 2 0 0 0 2.829 2.828\"/><path d=\"M16.681 16.673a8.717 8.717 0 0 1 -4.681 1.327c-3.6 0 -6.6 -2 -9 -6c1.272 -2.12 2.712 -3.678 4.32 -4.674m2.86 -1.146a9.055 9.055 0 0 1 1.82 -.18c3.6 0 6.6 2 9 6c-.666 1.11 -1.379 2.067 -2.138 2.87\"/><path d=\"M3 3l18 18\"/>","filter":"<path d=\"M4 4h16v2.172a2 2 0 0 1 -.586 1.414l-4.414 4.414v7l-6 2v-8.5l-4.48 -4.928a2 2 0 0 1 -.52 -1.345v-2.227z\"/>","grip-vertical":"<path d=\"M9 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\"/><path d=\"M9 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\"/><path d=\"M9 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\"/><path d=\"M15 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\"/><path d=\"M15 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\"/><path d=\"M15 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\"/>","info-circle":"<path d=\"M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0\"/><path d=\"M12 9h.01\"/><path d=\"M11 12h1v4h1\"/>","keyboard":"<path d=\"M2 6m0 2a2 2 0 0 1 2 -2h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2z\"/><path d=\"M6 10l0 .01\"/><path d=\"M10 10l0 .01\"/><path d=\"M14 10l0 .01\"/><path d=\"M18 10l0 .01\"/><path d=\"M6 14l0 .01\"/><path d=\"M18 14l0 .01\"/><path d=\"M10 14l4 .01\"/>","layout-dashboard":"<path d=\"M5 4h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1\"/><path d=\"M5 16h4a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1\"/><path d=\"M15 12h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1\"/><path d=\"M15 4h4a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1\"/>","link":"<path d=\"M9 15l6 -6\"/><path d=\"M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464\"/><path d=\"M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463\"/>","lock":"<path d=\"M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6z\"/><path d=\"M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0\"/><path d=\"M8 11v-4a4 4 0 1 1 8 0v4\"/>","mail":"<path d=\"M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10z\"/><path d=\"M3 7l9 6l9 -6\"/>","message-question":"<path d=\"M8 9h8\"/><path d=\"M8 13h6\"/><path d=\"M14 18h-1l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v4.5\"/><path d=\"M19 22v.01\"/><path d=\"M19 19a2.003 2.003 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483\"/>","moon":"<path d=\"M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z\"/>","player-play":"<path d=\"M7 4v16l13 -8z\"/>","plus":"<path d=\"M12 5l0 14\"/><path d=\"M5 12l14 0\"/>","search":"<path d=\"M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0\"/><path d=\"M21 21l-6 -6\"/>","sun":"<path d=\"M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0\"/><path d=\"M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7\"/>","table":"<path d=\"M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14z\"/><path d=\"M3 10h18\"/><path d=\"M10 3v18\"/>","user":"<path d=\"M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0\"/><path d=\"M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2\"/>","x":"<path d=\"M18 6l-12 12\"/><path d=\"M6 6l12 12\"/>"};

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ic = (n, cls = '') => `<svg class="ti ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TI[n] || ''}</svg>`;
const mk = (slug, s = 14) => brandMark(slug, s).replace('class="src-logo"', 'class="src-logo mk"');
const NF0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const NF2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const MINUS = '−';
const NONE = '-';
const m0 = v => (v < 0 ? MINUS : '') + '$' + NF0.format(Math.abs(Math.round(v)));
const m2 = v => (v < 0 ? MINUS : '') + '$' + NF2.format(Math.abs(v));
const n0 = v => NF0.format(v);
const x2 = v => v.toFixed(2) + 'x';
const p1 = v => (v * 100).toFixed(1) + '%';
const p2 = v => (v * 100).toFixed(2) + '%';
const kc = v => v >= 1000 ? '$' + (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'K' : '$' + Math.round(v);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PL = new Intl.PluralRules('en-US');
const plural = (n, one, many) => `${n0(n)} ${PL.select(n) === 'one' ? one : many}`;
const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced';
const isPhone = () => matchMedia('(max-width: 767px)').matches;
const isDock = () => matchMedia('(min-width: 1280px)').matches;
const cap = (el, id) => { try { el.setPointerCapture(id); } catch { /* synthetic or ended pointer */ } };
const tnt = s => `<span translate="no">${esc(s)}</span>`;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('c6_' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('c6_' + k, JSON.stringify(v)); } catch { /* preview or private mode */ } },
};
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dt = s => new Date(s + 'T12:00:00');
const dayLabel = s => { const d = dt(s); return `${DOW[d.getDay()]} ${MON[d.getMonth()]} ${d.getDate()}`; };
const shortDay = s => { const d = dt(s); return `${DOW[d.getDay()]} ${d.getDate()}`; };
const addDays = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const hourLabel = h => h === 0 ? '12 AM' : h < 12 ? h + ' AM' : h === 12 ? '12 PM' : (h - 12) + ' PM';
const hourTick = h => h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : (h - 12) + 'p';

/* ---------- sample data ---------- */
const SAMPLE = '../../pages/_sample/';
/* The sample's prev_series is empty, so the compare week is spread here; each array sums to the sample's prev total. */
const PREV = {
  sales: [9150, 10280, 8790, 11350, 11760, 13370, 16500], // 81,200
  spend: [2700, 2856, 2593, 3011, 3196, 3464, 4680], // 22,500
  new_orders: [62, 70, 61, 79, 81, 92, 115], // 560
  orders: [107, 119, 102, 131, 135, 155, 202], // 951
  new_rev: [5420, 6080, 5200, 6750, 7000, 7950, 9900], // 48,300
};
let D;
async function load() {
  const names = ['client', 'hub-store', 'hub-paid-meta', 'hub-creative', 'hub-orders', 'ad-days', 'activities', 'season-war', 'me', 'buyer-list', 'brands', 'hub-live', 'definitions'];
  const res = await Promise.all(names.map(n => fetch(SAMPLE + n + '.json').then(r => { if (!r.ok) throw new Error(n); return r.json(); })));
  const J = Object.fromEntries(names.map((n, i) => [n, res[i]]));
  const meta = J['hub-paid-meta'].brands[0];
  D = {
    J, rows: J.client.rows, tot: J.client.totals, mtd: J.client.mtd, goals: J.client.goals,
    store: J['hub-store'].brands[0], meta, war: J['season-war'], me: J.me,
    cre: Object.fromEntries(J['hub-creative'].ads.map(a => [a.id, a])),
    orders: J['hub-orders'].orders, adDays: J['ad-days'],
    acts: J.activities.rows.filter(r => r.act_id === 'brand_northlake_golf'),
    sugg: J['buyer-list'].rows.filter(r => r.act_id === 'brand_northlake_golf'),
    brands: J.brands.brands, live: J['hub-live'].brands,
    defs: Object.fromEntries(J.definitions.metrics.map(m => [m.id, m])),
  };
  D.days = D.rows.map(r => r.date);
  D.prevDays = D.days.map(d => addDays(d, -7));
  /* every ad in tree order, with its set and campaign */
  D.ads = []; D.sets = {}; D.cmps = {};
  for (const c of meta.campaigns) {
    D.cmps[c.id] = c;
    for (const s of c.adsets) { D.sets[s.id] = { ...s, cmp: c }; for (const a of s.ads) D.ads.push({ ...a, set: s, cmp: c, cre: D.cre[a.id] || {} }); }
  }
  D.changes = buildChanges();
}
function buildChanges() {
  /* fold Meta's echo (App writer, same object, within 5 minutes) into the person's row */
  const rows = [];
  for (const a of D.acts) {
    const twin = rows.find(r => r.object_id === a.object_id && r.summary === a.summary && Math.abs(new Date(r.event_time) - new Date(a.event_time)) < 5 * 60e3);
    if (twin) { twin.echo = true; continue; }
    rows.push({ ...a });
  }
  return rows.sort((a, b) => b.event_time.localeCompare(a.event_time));
}

/* ---------- metrics (every value traces to _sample) ---------- */
let MX;
function buildMetrics() {
  const r = D.rows, t = D.tot, st = D.store, ms = D.meta.series, mp = D.meta.prev_series;
  const sum = a => a.reduce((x, y) => x + y, 0);
  /* Goal rungs for Store MER: the brand's set goal (brand rules target_roas 2.5), the sale plan's goal and
     break-even on sale days (season-war), and the November plan's implied ratio, which is NOT a set goal. */
  const inSale = d => d.date >= D.war.sale.start && d.date <= D.war.sale.end;
  const sd = r.filter(inSale), od = r.filter(d => !inSale(d));
  D.merRungs = {
    goal: 2.5,
    salePlan: D.war.goals_list.find(g => g.metric === 'mer').target, be: D.war.war.thresholds.hold,
    saleFrom: sd[0]?.date, saleTo: sd[sd.length - 1]?.date, saleN: sd.length,
    saleMer: sum(sd.map(d => d.sales)) / sum(sd.map(d => d.spend)),
    restN: od.length, restMer: sum(od.map(d => d.sales)) / sum(od.map(d => d.spend)),
    planImplied: D.goals.sales / D.goals.spend,
  };
  MX = {
    store_mer: { name: 'Store MER', unit: 'x', v: t.mer, pv: sum(PREV.sales) / sum(PREV.spend), cur: r.map(d => d.sales / d.spend), prev: PREV.sales.map((s, i) => s / PREV.spend[i]),
      goal: { v: D.merRungs.goal, name: 'Store MER goal' }, rungs: D.merRungs, better: 'up', marks: ['shopify'], ratio: true, noAttr: true,
      def: 'Store MER is store sales divided by all ad spend.', formula: 'store sales / ad spend' },
    store_sales: { name: 'Store sales', unit: '$', v: t.sales, pv: sum(PREV.sales), cur: r.map(d => d.sales), prev: PREV.sales, better: 'up', marks: ['shopify'], noAttr: true,
      def: D.defs.store_sales.meaning, formula: 'total sales minus taxes' },
    ad_spend: { name: 'Ad spend', unit: '$', v: t.spend, pv: sum(PREV.spend), cur: r.map(d => d.spend), prev: PREV.spend, better: 'neutral', marks: ['meta', 'googleads'], noAttr: true,
      def: 'Spend on every ad platform, plus costs added by hand.', formula: 'Meta + Google + added by hand' },
    new_customers: { name: 'New customers', unit: 'n', v: t.new_orders, pv: sum(PREV.new_orders), cur: r.map(d => d.new_orders), prev: PREV.new_orders, better: 'up', marks: ['shopify'], noAttr: true,
      def: 'First orders from people who never ordered before.', formula: 'count(first orders)' },
    cpnc: { name: 'Cost per new customer', unit: '$c', v: t.cac, pv: D.J.client.totals ? sum(PREV.spend) / sum(PREV.new_orders) : 0, cur: r.map(d => d.spend / d.new_orders), prev: PREV.spend.map((s, i) => s / PREV.new_orders[i]),
      goal: { v: 42, name: 'Goal per new customer' }, better: 'down', marks: ['shopify'], noAttr: true, def: 'All ad spend divided by new customers.', formula: 'ad spend / new customers' },
    ncmer: { name: 'New-customer MER', unit: 'x', v: t.amer, pv: sum(PREV.new_rev) / sum(PREV.spend), cur: r.map(d => d.new_rev / d.spend), prev: PREV.new_rev.map((s, i) => s / PREV.spend[i]),
      goal: { v: D.goals.amer, name: 'November plan' }, better: 'up', marks: ['shopify'], ratio: true, noAttr: true, def: 'First-order sales divided by all ad spend.', formula: 'new customer sales / ad spend' },
    orders: { name: 'Orders', unit: 'n', v: t.orders, pv: sum(PREV.orders), cur: r.map(d => d.orders), prev: PREV.orders, better: 'up', marks: ['shopify'], noAttr: true, def: D.defs.orders.meaning, formula: 'count(paid orders)' },
    aov: { name: 'AOV', unit: '$c', v: t.aov, pv: sum(PREV.sales) / sum(PREV.orders), cur: r.map(d => d.sales / d.orders), prev: PREV.sales.map((s, i) => s / PREV.orders[i]), better: 'up', marks: ['shopify'], noAttr: true,
      def: 'Average order value: store sales divided by orders.', formula: 'store sales / orders' },
    meta_roas: { name: 'Meta ROAS', unit: 'x', v: D.meta.cur.roas, pv: D.meta.prev.roas, cur: ms.map(d => d.roas), prev: mp.map(d => d.roas), goal: { v: D.meta.goals.roas, name: 'Meta ROAS goal' }, better: 'up', marks: ['meta'], ratio: true,
      def: 'Credited sales divided by all Meta spend, lead campaigns included.', formula: 'credited sales / all Meta spend' },
    meta_spend: { name: 'Meta spend', unit: '$', v: D.meta.cur.spend, pv: D.meta.prev.spend, cur: ms.map(d => d.spend), prev: mp.map(d => d.spend), better: 'neutral', marks: ['meta'], noAttr: true, def: 'Spend Meta reports, every campaign.', formula: 'sum(campaign spend)' },
    google_spend: { name: 'Google spend', unit: '$', v: t.google_spend, pv: 4400, cur: r.map(d => d.google_spend), prev: null, better: 'neutral', marks: ['googleads'], noAttr: true, def: 'Spend Google Ads reports.', formula: 'sum(campaign spend)' },
    sessions: { name: 'Sessions', unit: 'n', v: st.cur.sessions, pv: st.prev.sessions, cur: st.series.map(d => d.sessions), prev: null, better: 'up', marks: ['shopify'], noAttr: true, def: 'Store visits Shopify counted.', formula: 'count(sessions)' },
    conversion: { name: 'Conversion rate', unit: '%', v: st.cur.conversion, pv: st.prev.conversion, cur: st.series.map(d => d.conversion), prev: null, better: 'up', marks: ['shopify'], noAttr: true, def: 'Orders divided by sessions.', formula: 'orders / sessions' },
    amazon: { name: 'Amazon sales', unit: '$', v: st.cur.amazon.sales, pv: st.prev.amazon.sales, cur: null, prev: null, better: 'up', marks: ['amazon'], noAttr: true, def: 'Amazon orders, kept out of store sales.', formula: 'Amazon order totals' },
  };
}
const fv = (m, v = m.v) => v == null ? NONE : m.unit === '$' ? m0(v) : m.unit === '$c' ? m2(v) : m.unit === 'x' ? x2(v) : m.unit === '%' ? p2(v) : n0(v);
const heroVal = m => {
  const s = fv(m);
  if (m.unit === '$c') { const [a, b] = s.split('.'); return `${a}<span class="c">.${b}</span>`; }
  return s;
};
function deltaHTML(m, cls = 't-delta') {
  if (S.cmp === 'none' || m.pv == null) return `<div class="${cls}" data-tip="No compare period is set, so no change is drawn">${NONE}</div>`;
  let d, txt;
  if (m.ratio || m.unit === 'x') { d = Math.round((m.v - m.pv) * 100) / 100; txt = Math.abs(d).toFixed(2); }
  else if (m.unit === '%') { d = Math.round((m.v - m.pv) * 10000) / 100; txt = Math.abs(d).toFixed(2) + ' pts'; }
  else { d = Math.round((m.v - m.pv) / m.pv * 1000) / 10; txt = Math.abs(d).toFixed(1) + '%'; }
  const zero = d === 0;
  const sign = d > 0 ? '+' : d < 0 ? MINUS : '';
  const tone = zero || m.better === 'neutral' ? '' : ((d > 0) === (m.better === 'up') ? 'good' : 'bad');
  const word = m.better === 'down' && tone ? ` <span>· ${tone === 'good' ? 'better' : 'worse'}</span>` : '';
  return `<div class="${cls} ${tone}">${zero ? '' : ic(d > 0 ? 'arrow-narrow-up' : 'arrow-narrow-down', 'ti-12')}<span class="v">${sign}${txt}</span><span>vs ${fv(m, m.pv)}</span>${word}</div>`;
}
function gapTxt(m) {
  if (!m.goal) return '';
  const g = m.v - m.goal.v;
  if (m.unit === 'x') return (g >= 0 ? '+' : MINUS) + Math.abs(g).toFixed(2) + ` (${g >= 0 ? '+' : MINUS}${Math.abs(g / m.goal.v * 100).toFixed(0)}%)`;
  if (m.better === 'down') return m2(Math.abs(g)) + (g <= 0 ? ' under' : ' over');
  return (g >= 0 ? '+' : MINUS) + fv(m, Math.abs(g));
}
const marksHTML = (slugs, s = 14) => slugs.map(x => mk(x, s)).join('');

/* ---------- state + URL ---------- */
const S = {
  page: 'home', plat: 'meta', range: '7d', cmp: 'prev', model: 'last_click', band: '2026-11-28', sheet: [], sview: 'bars', srow: null, sday: null,
  open: new Set(), edit: false, preset: 'performance', status: 'live', suggest: false, hideAmt: false, bandMode: 'hour', bandTable: false, q: '',
};
const RANGE_TXT = { '7d': 'Last 7 days · Nov 21 to 27' };
const CMP_TXT = { prev: 'vs Nov 14 to 20', none: 'No compare' };
const MODEL = {
  last_click: { name: 'Last platform click', best: 'Daily reading of which platform closed the sale. The brand default.' },
  first_click: { name: 'First click', best: 'Seeing which ads open new people, before other ads close them.' },
  linear: { name: 'Linear', best: 'Spreading credit across every touch, for long buying journeys.' },
  platform: { name: "Platform's own count", best: 'Checking against Ads Manager. It runs above Triple Whale by design.' },
};
function readHash() {
  const h = (location.hash && location.hash.length > 2 ? location.hash : document.body.dataset.hash || '#/brand/northlake/home').slice(1);
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  S.page = document.body.dataset.page || parts[2] || 'home';
  S.plat = parts[3] || 'meta';
  const q = new URLSearchParams(qs || '');
  S.range = q.get('range') || '7d';
  S.cmp = q.get('cmp') || 'prev';
  S.model = q.get('model') || 'last_click';
  S.band = q.get('band') || '2026-11-28';
  S.sheet = (q.get('sheet') || '').split(',').filter(Boolean);
  S.sview = q.get('sview') || 'bars';
  S.srow = q.get('srow');
  S.sday = q.get('sday');
  S.edit = q.get('edit') === '1';
  S.preset = q.get('preset') || 'performance';
  S.open = new Set((q.get('open') || '').split(',').filter(Boolean));
  if (S.page === 'ads' && S.open.has('cmp_nl_bfcm') && !q.has('sets')) { S.open.add('as_nl_np'); S.open.add('as_nl_pb'); }
  (q.get('sets') || '').split(',').filter(Boolean).forEach(x => S.open.add(x));
}
function hashFor(page = S.page) {
  const q = new URLSearchParams();
  q.set('range', S.range); q.set('cmp', S.cmp); q.set('model', S.model);
  if (page === 'home' && S.band !== '2026-11-28') q.set('band', S.band);
  if (page === S.page) {
    if (S.sheet.length) { q.set('sheet', S.sheet.join(',')); q.set('sview', S.sview); if (S.srow) q.set('srow', S.srow); if (S.sday) q.set('sday', S.sday); }
    if (page === 'ads') { const c = [...S.open].filter(x => x.startsWith('cmp_')); if (c.length) q.set('open', c.join(',')); const s = [...S.open].filter(x => x.startsWith('as_')); q.set('sets', s.join(',') || '-'); if (S.preset !== 'performance') q.set('preset', S.preset); }
    if (S.edit) q.set('edit', '1');
  }
  const path = page === 'ads' ? `/brand/northlake/ads/${S.plat}` : `/brand/northlake/home`;
  return '#' + path + '?' + q.toString().replace(/%2C/g, ',').replace(/%3A/g, ':');
}
let pushes = 0;
function writeHash(push = false) {
  if (push) pushes++;
  const url = location.pathname + location.search + hashFor();
  if (push) history.pushState({ sheet: S.sheet.slice() }, '', url); else history.replaceState({ sheet: S.sheet.slice() }, '', url);
}
const pageHref = p => (p === 'ads' ? 'ads.html' : 'index.html') + hashFor(p).replace(/&?(sheet|sview|srow|sday|edit|open|sets|preset)=[^&]*/g, '');

/* ---------- theme ---------- */
function applyTheme(t) {
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.dataset.theme = t; else delete root.dataset.theme;
  const dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('is-dark', dark);
  $$('meta[name="theme-color"]').forEach(m => m.remove());
  const m = document.createElement('meta'); m.name = 'theme-color'; m.content = dark ? '#18221B' : '#EBF1E6'; document.head.appendChild(m);
}

/* ---------- creative frames (drawn sample stand-ins, tagged Sample) ---------- */
let UID = 0;
function ball(cx, cy, r, id) {
  return `<defs><radialGradient id="b${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#e9ebee"/><stop offset="1" stop-color="#b9bec5"/></radialGradient></defs>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#b${id})"/>` + Array.from({ length: 18 }, (_, i) => { const a = i * 2.4, rr = r * (0.25 + (i % 5) * 0.14); return `<circle cx="${(cx + Math.cos(a) * rr).toFixed(1)}" cy="${(cy + Math.sin(a) * rr).toFixed(1)}" r="${(r * 0.07).toFixed(1)}" fill="#c9ced4" opacity=".55"/>`; }).join('');
}
function wedge(x, y, s, id, rot = -18) {
  return `<defs><linearGradient id="w${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6f7f8"/><stop offset=".45" stop-color="#9aa1a8"/><stop offset=".7" stop-color="#e4e7ea"/><stop offset="1" stop-color="#7d848b"/></linearGradient></defs>
  <g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><rect x="34" y="-150" width="7" height="160" rx="3" fill="#2a2d31"/><rect x="31" y="-12" width="13" height="26" rx="4" fill="#1b1d20"/>
  <path d="M-30 10 L60 4 Q78 4 76 22 L68 78 Q64 96 44 96 L-38 96 Q-54 96 -50 78 Z" fill="url(#w${id})" stroke="#5f666d" stroke-width="1.5"/>
  ${[30, 42, 54, 66].map(g => `<line x1="-36" y1="${g}" x2="58" y2="${g - 4}" stroke="#80878e" stroke-width="2"/>`).join('')}</g>`;
}
function putter(x, y, s, id) {
  return `<defs><linearGradient id="p${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8eaec"/><stop offset="1" stop-color="#6f767d"/></linearGradient></defs>
  <g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-220" width="8" height="220" rx="3" fill="#2a2d31"/><path d="M-90 0 H90 Q104 0 104 14 V40 Q104 52 90 52 H-90 Q-104 52 -104 40 V14 Q-104 0 -90 0 Z" fill="url(#p${id})" stroke="#555c63" stroke-width="2"/><rect x="-60" y="18" width="120" height="6" fill="#3b4046"/></g>`;
}
const CREATIVE = {
  ad_nl_101: (u) => `<rect width="400" height="500" fill="#0c0c0f"/><circle cx="200" cy="250" r="230" fill="#26262d"/>${wedge(120, 300, 1.05, u + 'a', -22)}${wedge(205, 312, 1.05, u + 'b', -6)}${wedge(285, 300, 1.05, u + 'c', 12)}${ball(330, 420, 26, u)}
    <text x="28" y="70" fill="#fff" font-family="IBM Plex Sans" font-weight="700" font-size="40" letter-spacing="-1">BLACK FRIDAY</text><text x="28" y="112" fill="#ff3b4d" font-family="IBM Plex Sans" font-weight="700" font-size="40" letter-spacing="-1">BUNDLE</text>
    <text x="28" y="140" fill="#d0d0d6" font-family="IBM Plex Sans" font-size="17">3 wedges and a rope hat</text>`,
  ad_nl_102: (u) => `<rect width="400" height="500" fill="#c8102e"/><rect x="24" y="24" width="352" height="452" fill="none" stroke="#fff" stroke-width="2"/>${wedge(150, 330, 1.25, u, -14)}${ball(290, 400, 34, u)}
    <text x="44" y="88" fill="#fff" font-family="IBM Plex Sans" font-weight="700" font-size="38" letter-spacing="-1">THE BUNDLE</text><text x="44" y="128" fill="#fff" font-family="IBM Plex Sans" font-weight="700" font-size="38" letter-spacing="-1">IS BACK</text>
    <rect x="44" y="150" width="120" height="34" fill="#fff"/><text x="56" y="174" fill="#c8102e" font-family="IBM Plex Sans" font-weight="700" font-size="18">SAVE 30%</text>`,
  ad_nl_103: (u) => `<defs><linearGradient id="s${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fb7f5"/><stop offset="1" stop-color="#dff2ff"/></linearGradient></defs><rect width="400" height="500" fill="url(#s${u})"/><path d="M0 360 Q200 330 400 360 V500 H0 Z" fill="#3f8f3a"/><path d="M0 400 Q200 380 400 410 V500 H0 Z" fill="#2f7a2b"/>
    <rect x="196" y="350" width="6" height="40" fill="#f4f1e8"/>${ball(199, 336, 16, u)}<g transform="translate(110 320) rotate(-28)"><rect x="-3" y="-200" width="6" height="200" fill="#222"/><ellipse cx="-14" cy="12" rx="42" ry="26" fill="#1a1c20"/><ellipse cx="-22" cy="6" rx="16" ry="8" fill="#3a3e45"/></g>
    <rect x="30" y="40" width="250" height="54" rx="14" fill="#fff"/><text x="48" y="74" fill="#111" font-family="IBM Plex Sans" font-weight="600" font-size="20">I gained 12 yards. Really.</text>`,
  ad_nl_111: (u) => `<rect width="400" height="500" fill="#0f3d2e"/><rect x="178" y="0" width="44" height="500" fill="#d4a537"/><rect x="0" y="228" width="400" height="44" fill="#d4a537"/><rect x="110" y="160" width="180" height="180" fill="#164e3b" stroke="#d4a537" stroke-width="3"/>${ball(200, 250, 40, u)}
    <text x="200" y="80" text-anchor="middle" fill="#f3e6c4" font-family="IBM Plex Sans" font-weight="600" font-size="34" letter-spacing="4">GIFT GUIDE</text><text x="200" y="440" text-anchor="middle" fill="#f3e6c4" font-family="IBM Plex Sans" font-size="18">For the golfer who has everything</text>`,
  ad_nl_112: (u) => `<defs><linearGradient id="t${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d6a66b"/><stop offset="1" stop-color="#8a5a2b"/></linearGradient></defs><rect width="400" height="500" fill="url(#t${u})"/>${Array.from({ length: 9 }, (_, i) => `<path d="M0 ${40 + i * 55} Q200 ${25 + i * 55} 400 ${45 + i * 55}" stroke="#7a4d22" stroke-opacity=".35" fill="none" stroke-width="2"/>`).join('')}${ball(140, 300, 44, u + 'a')}${ball(250, 330, 44, u + 'b')}
    <text x="30" y="90" fill="#1d1208" font-family="IBM Plex Sans" font-weight="700" font-size="34">Welcome back.</text><text x="30" y="126" fill="#1d1208" font-family="IBM Plex Sans" font-size="20">Your Black Friday price is in.</text>`,
  ad_nl_121: (u) => `<rect width="400" height="500" fill="#2e7d32"/>${Array.from({ length: 60 }, (_, i) => `<line x1="${(i * 37) % 400}" y1="${300 + (i * 53) % 200}" x2="${(i * 37) % 400 + 3}" y2="${280 + (i * 53) % 200}" stroke="#5fb35f" stroke-width="2"/>`).join('')}${ball(200, 250, 60, u)}
    ${[0, 1, 2].map(i => `<path d="M${120 - i * 18} ${200 + i * 30} q-30 20 0 40" stroke="#fff" stroke-width="4" fill="none" opacity="${0.8 - i * 0.2}"/>`).join('')}<text x="30" y="78" fill="#fff" font-family="IBM Plex Sans" font-weight="700" font-size="40">Stop. Spin.</text>`,
  ad_nl_122: (u) => `<rect width="400" height="500" fill="#0e7c86"/>${[0, 1, 2].map(i => `<rect x="${40 + i * 110}" y="140" width="100" height="220" fill="#fff" opacity="${1 - i * 0.18}"/>`).join('')}${wedge(90, 300, 0.55, u + 'a', -10)}${wedge(200, 300, 0.55, u + 'b', -4)}${wedge(310, 300, 0.55, u + 'c', 4)}
    <text x="40" y="96" fill="#fff" font-family="IBM Plex Sans" font-weight="700" font-size="32">52 · 56 · 60</text><text x="40" y="420" fill="#d9f4f6" font-family="IBM Plex Sans" font-size="18">Swipe for your loft</text>`,
  ad_nl_131: (u) => `<rect width="400" height="500" fill="#1e2a4a"/><circle cx="320" cy="90" r="120" fill="#27365e"/>${putter(200, 340, 1.1, u)}${ball(330, 380, 22, u)}
    <text x="30" y="80" fill="#fff" font-family="IBM Plex Sans" font-weight="700" font-size="36">Milled.</text><text x="30" y="118" fill="#b9c6e8" font-family="IBM Plex Sans" font-size="20">Feel every putt.</text>`,
  ad_nl_141: (u) => `<rect width="400" height="500" fill="#5b2a86"/><circle cx="200" cy="270" r="140" fill="#7a3fb0"/>${wedge(170, 320, 0.9, u, -10)}${ball(250, 360, 30, u)}
    <text x="200" y="84" text-anchor="middle" fill="#fff" font-family="IBM Plex Sans" font-weight="700" font-size="40">WIN A FULL BAG</text><text x="200" y="450" text-anchor="middle" fill="#e8d8f8" font-family="IBM Plex Sans" font-size="18">Enter by Nov 30</text>`,
};
const creativeSVG = id => { const u = 'c' + (++UID); return `<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(CREATIVE[id] || CREATIVE.ad_nl_101)(u)}</svg>`; };
const VID_LEN = { ad_nl_101: '0:24', ad_nl_103: '0:31', ad_nl_112: '0:18', ad_nl_121: '0:15', ad_nl_141: '0:20' };
function thumbHTML(a, cls = 'thumb') {
  const v = a.media_type === 'video';
  return `<span class="${cls}" data-preview="${a.id}">${creativeSVG(a.id)}${v ? `<span class="vg">${VID_LEN[a.id] || ''}</span>` : ''}</span>`;
}

/* ---------- shell ---------- */
function areaLink(id, label, page) {
  const cur = S.page === page ? ' aria-current="page"' : '';
  if (page) return `<a class="area press" href="${pageHref(page)}"${cur}>${label}</a>`;
  return `<button class="area press" data-act="notmock" data-name="${label}">${label}</button>`;
}
function renderShell() {
  const me = D.me;
  const initials = me.name.split(' ').map(x => x[0]).join('');
  const page = S.page;
  document.title = `${page === 'ads' ? 'Ads · Meta' : S.sheet.length ? 'Home · ' + (MX[S.sheet[0].split(':')[1]]?.name || 'Inspector') : 'Home'} · ${APP_NAME}`;
  document.body.innerHTML = `
  <a class="sr" href="#main">Skip to content</a>
  <header class="areabar" aria-label="Areas">
    <a class="logo" href="${pageHref('home')}" aria-label="${APP_NAME} home">${sourceLogo('app', 20)}</a>
    <button class="switch press" id="brandBtn" aria-haspopup="dialog" aria-label="Brand: Northlake Golf"><span class="btile" aria-hidden="true">N</span>${tnt('Northlake Golf')}${ic('chevron-down', 'ti-12')}</button>
    <nav class="areas" aria-label="Areas">
      <div class="grp">${areaLink('h', 'Home', 'home')}${areaLink('a', 'Ads', 'ads')}${areaLink('c', 'Creative')}${areaLink('s', 'Store')}${areaLink('u', 'Customers')}</div>
      <div class="grp">${areaLink('p', 'Plan')}${areaLink('r', 'Reports')}${areaLink('x', 'Changes')}</div>
      <div class="grp agency">${areaLink('b', 'All brands')}<button class="area press" id="agencyBtn" aria-haspopup="menu">Agency ${ic('chevron-down', 'ti-12')}</button></div>
    </nav>
    <div class="right">
      <span class="runstamp" data-tip="Run stamp: the time every number on this page was read">RUN 11/28 12:02 PM CT</span>
      <button class="cmdfield press" id="cmdBtn">${ic('search')}<span>Search or jump…</span><kbd>Ctrl K</kbd></button>
      <button class="iconbtn press" data-act="myday">My day <span class="count">${me.counts.myDay}</span></button>
      <button class="iconbtn press" id="bellBtn" aria-label="Notifications, ${me.counts.bell}">${ic('bell')}<span class="count">${me.counts.bell}</span></button>
      <button class="avatar press" id="avatarBtn" aria-label="Account menu, ${esc(me.name)}">${initials}</button>
    </div>
  </header>
  <header class="phonehead">
    <button class="switch press" id="brandBtnP" aria-label="Brand: Northlake Golf"><span class="btile" aria-hidden="true">N</span><span class="nm" translate="no">Northlake Golf</span>${ic('chevron-down', 'ti-12')}</button>
    <button class="iconbtn press" id="cmdBtnP" aria-label="Search">${ic('search')}</button>
    <button class="iconbtn press" id="bellBtnP" aria-label="Notifications, ${me.counts.bell}">${ic('bell')}</button>
  </header>
  ${page === 'home' ? '<section class="runband" id="band" aria-label="Today by hour"></section>' : ''}
  <div class="work" id="work">
    <div class="maincol" style="flex:1;min-width:0;display:flex;flex-direction:column">
      <div class="scopebar" id="scope"></div>
      <div class="scopechip"><button id="scopeChip" class="press"></button></div>
      <main class="main" id="main" tabindex="-1"></main>
    </div>
    <div class="divider" id="divider" hidden role="separator" aria-orientation="vertical" aria-label="Resize the inspector" tabindex="0"></div>
    <aside class="insp" id="insp" hidden aria-label="Inspector"></aside>
  </div>
  <nav class="tabbar" aria-label="Areas">
    <a href="${pageHref('home')}" ${page === 'home' ? 'aria-current="page"' : ''}>${ic('layout-dashboard')}Home</a>
    <a href="${pageHref('ads')}" ${page === 'ads' ? 'aria-current="page"' : ''}>${ic('chart-bar')}Ads</a>
    <a href="#" data-act="notmock" data-name="Creative">${ic('columns')}Creative</a>
    <a href="#" data-act="notmock" data-name="Store">${ic('table')}Store</a>
    <a href="#" data-act="more">${ic('dots')}More</a>
  </nav>
  <div class="toasts" id="toasts" aria-live="polite"></div>
  <div class="sr" id="live" aria-live="polite"></div>
  <div class="tip" id="tip" role="tooltip"></div>
  <div class="preview" id="preview" aria-hidden="true"></div>`;
  renderScope();
}
function srcChip(id, name) {
  const as = '12:02';
  const logo = id === 'triple_whale' || id === 'klaviyo' ? `<span class="tw-name">${name}</span>` : mk(id === 'google' ? 'googleads' : id, 14);
  return `<button class="chip press" data-src="${id}" data-tip="${name} · read ${as} · Live" aria-label="${name}, read ${as}, live">${logo}<span class="t">${as}</span><span class="dot" aria-hidden="true"></span><span class="sr">Live</span></button>`;
}
const modeSeg = () => `<span class="seg modeseg" role="radiogroup" aria-label="What the page shows"><button role="radio" aria-checked="${!S.suggest}" data-act="setmode" data-v="data">Data only</button><button role="radio" aria-checked="${S.suggest}" data-act="setmode" data-v="sug">Suggestions <span class="num">${D.sugg.length}</span></button></span>`;
function renderScope() {
  const el = $('#scope'); if (!el) return;
  if (S.edit) {
    el.className = 'scopebar editing';
    el.innerHTML = `<span class="editlabel">Editing ${tnt('Northlake Golf')} · your layout</span>
      <button class="btn press" data-act="addtile">${ic('plus')}Add tile</button>
      <button class="btn quiet press" data-act="resetlayout">Reset to default</button><span class="spacer"></span>
      <button class="btn quiet press" data-act="canceledit">Cancel</button><button class="btn primary press" data-act="savelayout">Save layout</button>`;
  } else {
    el.className = 'scopebar';
    const notDefault = S.model !== 'last_click';
    el.innerHTML = `<button class="ctl press" id="dateBtn" aria-haspopup="dialog">${ic('calendar')}<b>Last 7 days</b><span class="sub">· Nov 21 to 27</span>${ic('chevron-down', 'ti-12')}</button>
      <button class="ctl press" id="cmpBtn" aria-haspopup="dialog" data-tip="Compare: the 7 days before, lined up by weekday"><span class="sub">${CMP_TXT[S.cmp]}</span>${ic('chevron-down', 'ti-12')}</button>
      <button class="ctl press" id="attrBtn" aria-haspopup="dialog"><span class="tw-name">Triple Whale</span><span class="sub">· ${MODEL[S.model].name}</span>${ic('chevron-down', 'ti-12')}</button>
      ${notDefault ? `<button class="chip press" data-act="resetmodel">Not the brand default · Reset</button>` : ''}
      <span style="width:8px"></span>
      ${srcChip('shopify', 'Shopify')}${srcChip('meta', 'Meta')}${srcChip('google', 'Google')}${srcChip('klaviyo', 'Klaviyo')}
      <span class="spacer"></span>
      ${modeSeg()}
      ${S.suggest ? `<button class="btn press" data-act="suggestions">Open ${plural(D.sugg.length, 'suggestion', 'suggestions')}</button>` : ''}
      ${S.page === 'home' ? `<button class="btn press" data-act="edit">${ic('layout-dashboard')}Edit layout</button>` : ''}`;
  }
  const chip = $('#scopeChip');
  if (chip) chip.innerHTML = `${ic('calendar')}<span class="cl">Last 7 days · vs prev · Triple Whale ${S.model === 'last_click' ? 'Last click' : MODEL[S.model].name}${S.suggest ? ' · Suggestions' : ''}</span> ${ic('chevron-down', 'ti-12')}`;
}

/* ---------- Run Band ---------- */
let bandHover = null;
function bandDayData(day) {
  if (day === D.war.live.date) { const t = D.war.live.today; return { hours: D.war.live.hours, sales: t.sales, spend: t.spend, mer: t.mer, orders: t.orders, today: true }; }
  const r = D.rows.find(x => x.date === day);
  return r ? { hours: null, sales: r.sales, spend: r.spend, mer: r.sales / r.spend, orders: r.orders } : null;
}
const kv = (k, v) => `<span><span class="k">${k} </span><span class="v">${v}</span></span>`;
const bandTitle = d => `<h2 class="rb-title">${d.today ? 'Today' : 'Day view'}<span class="sub">${d.today ? 'by hour, live' : 'one whole day'}</span></h2>`;
function renderBand() {
  const el = $('#band'); if (!el) return;
  const d = bandDayData(S.band); const ph = isPhone();
  const first = S.band <= D.days[0], last = S.band >= D.war.live.date;
  const sale = S.band >= D.war.sale.start && S.band <= D.war.sale.end;
  const saleDay = sale ? Math.round((dt(S.band) - dt(D.war.sale.start)) / 864e5) + 1 : 0;
  const saleSum = D.rows.filter(r => r.date >= D.war.sale.start && r.date < S.band).reduce((a, r) => a + r.sales, 0) + (d ? d.sales : 0);
  const stepper = `<span class="stepper"><button class="press" data-act="bandprev" aria-label="Previous day" ${first ? 'disabled' : ''}>${ic('chevron-left')}</button><span class="d">${dayLabel(S.band)}</span><button class="press" data-act="bandnext" aria-label="Next day" ${last ? 'disabled' : ''}>${ic('chevron-right')}</button></span>`;
  const asof = d.today ? `Today so far, through 12:02 PM CT` : `Whole day · from the daily read`;
  const tot = `<span class="rb-tot" id="rbTot">${kv('Sales', m0(d.sales))}${kv('Spend', m0(d.spend))}${kv('MER', x2(d.mer))}${kv('Orders', n0(d.orders))}${sale && !ph ? `<span class="sale">Sale day ${saleDay} of 5 · <span class="v">${m0(saleSum)}</span> of <span class="v">${m0(120000)}</span> sale plan</span>` : ''}</span>`;
  const tools = `<span class="rb-tools"><span class="seg" role="group" aria-label="Band view"><button aria-pressed="${S.bandMode === 'hour'}" data-act="bandmode" data-v="hour">By hour</button><button aria-pressed="${S.bandMode === 'run'}" data-act="bandmode" data-v="run">Running total</button></span><button class="btn quiet press" data-act="bandtable" aria-pressed="${S.bandTable}">${ic('table')}Table</button></span>`;
  el.innerHTML = ph
    ? `<div class="rb-head"><span class="line1">${bandTitle(d)}${stepper}</span><span class="rb-tot" id="rbTot">${kv(d.today ? 'So far' : 'Sales', m0(d.sales))}${kv('MER', x2(d.mer))}<span><span class="v">${n0(d.orders)}</span> ${d.orders === 1 ? 'order' : 'orders'}</span></span></div><svg class="rb-svg" id="rbsvg" role="img" aria-label="Sales by hour and running MER"></svg>`
    : `<div class="rb-head">${bandTitle(d)}${stepper}${d.today ? '' : `<button class="today press" data-act="bandtoday">Today <kbd>T</kbd></button>`}<span class="asof">${asof}</span>${d.today ? `<span class="seen" data-tip="The hour you last opened Home"><i></i>Last seen 9:40 AM</span>` : ''}${tot}${tools}</div>
       <svg class="rb-svg" id="rbsvg" tabindex="0" role="img" aria-label="Sales by hour and running MER for ${dayLabel(S.band)}. Arrow keys move the hour, Enter opens it."></svg>
       ${S.bandTable ? bandTable(d) : ''}`;
  drawBand();
}
function bandTable(d) {
  if (!d.hours) return `<div class="rb-table"><p style="padding:8px 0">Hourly sales are not stored for this day. Whole day: ${m0(d.sales)} sales, ${m0(d.spend)} spend, ${x2(d.mer)} MER.</p></div>`;
  let cs = 0, cp = 0;
  const run = d.hours.map(h => { cs += h.sales; cp += h.spend; return cs / cp; });
  return `<div class="rb-table"><table><tr><th>Hour</th>${d.hours.map(h => `<th>${hourTick(h.hour)}</th>`).join('')}</tr>
    <tr><td>Sales</td>${d.hours.map(h => `<td>${m0(h.sales)}</td>`).join('')}</tr><tr><td>Spend</td>${d.hours.map(h => `<td>${m0(h.spend)}</td>`).join('')}</tr>
    <tr><td>MER so far</td>${run.map(v => `<td>${x2(v)}</td>`).join('')}</tr><tr><td>Orders</td>${d.hours.map(h => `<td>${h.orders}</td>`).join('')}</tr></table></div>`;
}
const PIN = {
  up: (x, y) => `<path d="M${x} ${y - 4}l4 7h-8z" style="fill:var(--ink)"/>`,
  down: (x, y) => `<path d="M${x} ${y + 4}l4 -7h-8z" style="fill:var(--ink)"/>`,
  on: (x, y) => `<circle cx="${x}" cy="${y}" r="3.5" style="fill:var(--ink)"/>`,
  off: (x, y) => `<circle cx="${x}" cy="${y}" r="3.2" style="fill:none;stroke:var(--ink);stroke-width:1.4"/>`,
  plus: (x, y) => `<path d="M${x - 4} ${y}h8M${x} ${y - 4}v8" style="stroke:var(--ink);stroke-width:1.6"/>`,
  mail: (x, y) => `<rect x="${x - 5}" y="${y - 3.5}" width="10" height="7" rx="1" style="fill:var(--band);stroke:var(--ink);stroke-width:1.2"/><path d="M${x - 5} ${y - 3}l5 3.5l5 -3.5" style="fill:none;stroke:var(--ink);stroke-width:1.2"/>`,
};
function drawBand() {
  const svg = $('#rbsvg'); if (!svg) return;
  const ph = isPhone();
  const W = Math.max(300, svg.clientWidth || svg.parentElement.clientWidth - 48);
  const H = ph ? 104 : 140;
  const gx = ph ? 0 : 120, pw = W - gx - (ph ? 0 : 4), cw = pw / 24;
  const p1 = ph ? [12, 46] : [2, 72], pin = ph ? [46, 56] : [72, 84], p2 = ph ? [58, 90] : [86, 124], ax = ph ? 90 : 124;
  const d = bandDayData(S.band);
  const X = h => gx + h * cw;
  let s = `<defs><pattern id="hatchb" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="5" style="fill:var(--series-ink)"/></pattern></defs>`;
  for (let h = 0; h < 24; h++) s += `<rect class="hcol" data-h="${h}" x="${X(h)}" y="${p1[0]}" width="${cw}" height="${ax - p1[0]}" style="fill:${bandHover === h ? 'var(--band-2)' : 'transparent'}"/>`;
  if (!ph) {
    s += `<text class="lbl" x="0" y="${p1[0] + 12}">Sales by hour</text><g data-tip="Sales by hour: Triple Whale. Spend by hour: Meta pacing; Google reports by day and is spread across the hours so far."><text x="0" y="${p1[0] + 26}" style="fill:var(--ink-3)">Triple Whale</text><circle cx="${82}" cy="${p1[0] + 22}" r="6.5" style="fill:none;stroke:var(--ink-3)"/><text x="82" y="${p1[0] + 26}" text-anchor="middle" style="fill:var(--ink-3);font-size:11px;font-weight:600">i</text></g>`;
    s += `<text class="lbl" x="0" y="${pin[1] - 2}">Changes</text><line x1="0" x2="12" y1="${p2[0] + 8}" y2="${p2[0] + 8}" style="stroke:var(--series-2);stroke-width:2.5"/><text class="lbl" x="17" y="${p2[0] + 12}">Running MER</text><text x="0" y="${p2[0] + 26}" style="fill:var(--ink-3)">sales / spend</text>`;
  } else {
    s += `<text class="lbl" x="0" y="9">Sales by hour</text><text class="lbl" x="${W}" y="9" text-anchor="end" style="fill:var(--series-2)">Running MER · over goal 8 AM</text>`;
  }
  // baseline
  s += `<line x1="${gx}" x2="${gx + pw}" y1="${p1[1]}" y2="${p1[1]}" style="stroke:var(--rule-strong)"/>`;
  if (d.hours) {
    const run = []; let cs = 0, cp = 0;
    d.hours.forEach(h => { cs += h.sales; cp += h.spend; run.push(cs / cp); });
    const maxS = S.bandMode === 'run' ? 10000 : 1400;
    const yS = v => p1[1] - (v / maxS) * (p1[1] - p1[0] - 12);
    (S.bandMode === 'run' ? (ph ? [10000] : [5000, 10000]) : (ph ? [1000] : [500, 1000])).forEach(v => {
      s += `<line x1="${gx}" x2="${gx + pw}" y1="${yS(v)}" y2="${yS(v)}" style="stroke:var(--rule-strong);stroke-opacity:.55;stroke-dasharray:1 3"/>`;
      s += ph ? `<text class="tk halo" x="${gx + pw - 2}" y="${yS(v) - 3}" text-anchor="end">${kc(v)}</text>` : `<text class="tk" x="${gx - 6}" y="${yS(v) + 4}" text-anchor="end">${kc(v)}</text>`;
    });
    if (S.bandMode === 'hour') {
      const done = d.hours.filter((h, i) => !(d.today && i === d.hours.length - 1));
      const peak = done.reduce((a, h) => h.sales > a.sales ? h : a, done[0]);
      d.hours.forEach(h => {
        const x = X(h.hour) + 1, w = cw - 2, y = yS(h.sales), part = d.today && h.hour === d.hours.length - 1;
        s += `<path d="M${x} ${p1[1]}V${y + 3}q0 -3 3 -3h${w - 6}q3 0 3 3V${p1[1]}z" style="fill:${part ? 'url(#hatchb)' : 'var(--series-ink)'};${part ? 'stroke:var(--series-ink);stroke-width:1' : ''}"/>`;
        if (part) s += `<text class="halo" x="${x + w / 2}" y="${y - 3}" text-anchor="middle">${ph ? 'so far' : `so far <tspan class="tk">${m0(h.sales)}</tspan>`}</text>`;
      });
      if (peak && !ph && cw >= 34) s += `<text class="tk" x="${X(peak.hour) + cw / 2}" y="${yS(peak.sales) + 13}" text-anchor="middle" style="fill:var(--band)">${m0(peak.sales)}</text>`;
    } else {
      let c = 0; const pts = d.hours.map(h => { c += h.sales; return `${X(h.hour + 1)},${yS(c)}`; });
      s += `<polyline points="${X(0)},${p1[1]} ${pts.join(' ')}" style="fill:none;stroke:var(--series-ink);stroke-width:2"/>`;
      s += `<text x="${X(d.hours.length) + 6}" y="${yS(c) + 4}"><tspan class="tk">${m0(c)}</tspan> so far</text>`;
      if (!ph) s += `<text x="${gx + pw}" y="${p1[0] + 10}" text-anchor="end" style="fill:var(--ink-3)">No hourly read for ${dayLabel(addDays(S.band, -7))}, so no compare line</text>`;
    }
    for (let h = d.hours.length; h < 24; h++) s += `<line x1="${X(h) + 2}" x2="${X(h + 1) - 2}" y1="${p1[1] - 0.5}" y2="${p1[1] - 0.5}" style="stroke:var(--ink-3);stroke-dasharray:1 3"/>`;
    if (!ph && S.bandMode === 'hour') s += `<text x="${X(17.5)}" y="${p1[0] + 52}" text-anchor="middle" style="fill:var(--ink-3)">No hourly read for ${dayLabel(addDays(S.band, -7))}, so no compare ghost</text>`;
    // last seen tick (R3)
    if (d.today) { const lx = X(9 + 40 / 60); s += `<line x1="${lx}" x2="${lx}" y1="${p1[0]}" y2="${p1[1]}" style="stroke:var(--ink-3);stroke-dasharray:2 2"/>${ph ? '' : `<text x="${lx + 3}" y="${p1[0] + 9}" style="fill:var(--ink-3)">seen 9:40</text>`}`; }
    // pins: the 6 AM email send
    if (d.today) s += `<g data-tip="6:00 AM · Email send · Black Friday day 3 (Klaviyo)">${PIN.mail(X(6.5), (pin[0] + pin[1]) / 2)}</g>`;
    // running MER
    const lo = 1, hi = 4, yM = v => p2[1] - (clamp(v, lo, hi) - lo) / (hi - lo) * (p2[1] - p2[0]);
    const goal = D.war.goals_list.find(g => g.metric === 'mer').target, be = D.war.war.thresholds.hold;
    s += `<line x1="${gx}" x2="${gx + pw}" y1="${yM(goal)}" y2="${yM(goal)}" style="stroke:var(--ink-2);stroke-dasharray:5 3"/>`;
    s += `<line x1="${gx}" x2="${gx + pw}" y1="${yM(be)}" y2="${yM(be)}" style="stroke:var(--ink-2);stroke-dasharray:1 2.5"/>`;
    if (!ph) {
      s += `<text class="halo" x="${gx + pw}" y="${yM(goal) - 3}" text-anchor="end">Store MER goal, sale plan ${x2(goal)}</text>`;
      s += `<text class="halo" x="${gx + pw}" y="${yM(be) + 11}" text-anchor="end">Break-even, sale plan ${x2(be)}</text>`;
    }
    const pts = run.map((v, i) => `${(X(i) + cw / 2).toFixed(1)},${yM(v).toFixed(1)}`);
    s += `<polyline points="${pts.join(' ')}" style="fill:none;stroke:var(--series-2);stroke-width:2;stroke-linejoin:round"/>`;
    const li = run.length - 1;
    s += `<circle cx="${X(li) + cw / 2}" cy="${yM(run[li])}" r="4" style="fill:var(--band);stroke:var(--series-2);stroke-width:2"/>`;
    if (!ph) s += `<text class="tk halo" x="${X(li) + cw / 2 + 8}" y="${yM(run[li]) + 4}" style="fill:var(--series-2);font-weight:500">${x2(run[li])}</text>`;
    const cBE = run.findIndex(v => v >= be), cG = run.findIndex(v => v >= goal);
    if (!ph && cBE >= 0) s += `<line x1="${X(cBE) + cw / 2}" x2="${X(cBE) + cw / 2}" y1="${yM(run[cBE])}" y2="${p2[0] + 2}" style="stroke:var(--ink-3)"/><text class="halo" x="${X(cBE) + cw / 2 - 4}" y="${p2[0] + 9}" text-anchor="end">Over break-even ${hourLabel(cBE)}</text>`;
    if (!ph && cG >= 0) s += `<line x1="${X(cG) + cw / 2}" x2="${X(cG) + cw / 2}" y1="${yM(run[cG])}" y2="${p2[0] + 2}" style="stroke:var(--ink-3)"/><text class="halo" x="${X(cG) + cw / 2 + 4}" y="${p2[0] + 9}">Over goal ${hourLabel(cG)}</text>`;
    if (bandHover != null && bandHover < run.length) s += `<circle cx="${X(bandHover) + cw / 2}" cy="${yM(run[bandHover])}" r="3" style="fill:var(--series-2)"/>`;
  } else {
    s += `<rect x="${gx}" y="${p1[0] + 18}" width="${pw}" height="${p1[1] - p1[0] - 18}" style="fill:var(--series-ink);opacity:.18"/><text x="${gx + 8}" y="${p1[0] + 14}">Hourly sales are not stored for this day. Whole day ${m0(d.sales)} · ${x2(d.mer)} MER</text>`;
    const ch = D.changes.filter(c => c.event_time.slice(0, 10) === S.band);
    ch.forEach(c => { const hh = new Date(c.event_time).getUTCHours() - 6 + new Date(c.event_time).getUTCMinutes() / 60; const kind = c.category === 'budget' ? 'up' : c.category === 'campaign_paused' ? 'off' : 'plus'; s += `<g data-tip="${esc(c.object_name)}: ${esc(c.summary)} · ${esc(c.actor)}">${PIN[kind](X(hh), (pin[0] + pin[1]) / 2)}</g>`; });
  }
  // hour axis
  [0, 3, 6, 9, 12, 15, 18, 21].forEach(h => { s += `<text class="tk" x="${X(h)}" y="${ax + 12}">${hourTick(h)}</text>`; });
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = s;
  svg._geo = { gx, cw, X };
}
function bandHourAt(e) {
  const svg = $('#rbsvg'); const g = svg._geo; if (!g) return null;
  const r = svg.getBoundingClientRect(); const x = (e.clientX - r.left) * (svg.viewBox.baseVal.width / r.width);
  const h = Math.floor((x - g.gx) / g.cw); return h >= 0 && h < 24 ? h : null;
}
function setHover(h) {
  if (h === bandHover) return;
  bandHover = h;
  $$('.hcol').forEach(r => { r.style.fill = +r.dataset.h === h ? 'var(--band-2)' : 'transparent'; });
  const svg = $('#rbsvg');
  if (svg) drawBand();
  const tot = $('#rbTot'); const d = bandDayData(S.band);
  if (!tot) return;
  if (h == null || !d.hours) { renderBandTotals(); return; }
  const hr = d.hours[h];
  if (!hr) { tot.innerHTML = `<span><span class="v">${hourLabel(h)}</span> · no sales yet</span>`; tot.classList.add('readout'); return; }
  let cs = 0, cp = 0; for (let i = 0; i <= h; i++) { cs += d.hours[i].sales; cp += d.hours[i].spend; }
  tot.classList.add('readout');
  tot.innerHTML = `<span><span class="v">${hourLabel(h)}</span>${h === d.hours.length - 1 ? ' (so far)' : ''}</span>${kv('Sales', m0(hr.sales))}${kv('Spend', m0(hr.spend))}${kv('MER so far', x2(cs / cp))}<span class="k" style="color:var(--ink-3)">No compare hour stored</span>`;
}
function renderBandTotals() {
  const tot = $('#rbTot'); if (!tot) return; const d = bandDayData(S.band);
  tot.classList.remove('readout');
  if (isPhone()) { tot.innerHTML = `${kv(d.today ? 'So far' : 'Sales', m0(d.sales))}${kv('MER', x2(d.mer))}<span><span class="v">${n0(d.orders)}</span> ${d.orders === 1 ? 'order' : 'orders'}</span>`; return; }
  const sale = S.band >= D.war.sale.start && S.band <= D.war.sale.end;
  const saleDay = Math.round((dt(S.band) - dt(D.war.sale.start)) / 864e5) + 1;
  const saleSum = D.rows.filter(r => r.date >= D.war.sale.start && r.date < S.band).reduce((a, r) => a + r.sales, 0) + d.sales;
  tot.innerHTML = `${kv('Sales', m0(d.sales))}${kv('Spend', m0(d.spend))}${kv('MER', x2(d.mer))}${kv('Orders', n0(d.orders))}${sale ? `<span class="sale">Sale day ${saleDay} of 5 · <span class="v">${m0(saleSum)}</span> of <span class="v">${m0(120000)}</span> sale plan</span>` : ''}`;
}
function bindBand() {
  const band = $('#band'); if (!band) return;
  let start = null, scrub = false;
  band.addEventListener('pointermove', e => {
    if (!e.target.closest('#rbsvg')) return;
    if (e.pointerType === 'mouse') { setHover(bandHourAt(e)); return; }
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!scrub && Math.abs(dy) > 8) { start = null; return; }
    if (!scrub && Math.abs(dx) > 8) { scrub = true; try { e.cap(target.closest('#rbsvg'), e.pointerId); } catch { } }
    if (scrub) setHover(bandHourAt(e));
  });
  band.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') setHover(null); });
  band.addEventListener('pointerdown', e => { if (e.target.closest('#rbsvg') && e.pointerType !== 'mouse') { start = { x: e.clientX, y: e.clientY }; scrub = false; } });
  band.addEventListener('pointerup', e => {
    const svg = e.target.closest('#rbsvg'); if (!svg) { start = null; return; }
    const wasScrub = scrub; start = null; scrub = false;
    if (wasScrub) return;
    const h = bandHourAt(e); const d = bandDayData(S.band);
    if (h != null && d.hours && h < d.hours.length) openSheet(['metric:store_sales'], { sview: 'bars', sday: S.band, srow: 'hour-' + h });
  });
  band.addEventListener('keydown', e => {
    if (!e.target.closest('#rbsvg')) return;
    const d = bandDayData(S.band); if (!d.hours) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const h = bandHover == null ? d.hours.length - 1 : clamp(bandHover + (e.key === 'ArrowRight' ? 1 : -1), 0, d.hours.length - 1); setHover(h); announce(`${hourLabel(h)}: sales ${m0(d.hours[h].sales)}`); }
    if (e.key === 'Enter' && bandHover != null) openSheet(['metric:store_sales'], { sview: 'bars', sday: S.band, srow: 'hour-' + bandHover });
  });
}
function bandStep(n) {
  const nd = addDays(S.band, n);
  if (nd < D.days[0] || nd > D.war.live.date) return;
  S.band = nd; bandHover = null; renderBand(); writeHash();
  announce(`Band shows ${dayLabel(nd)}`);
}

/* ---------- strips, bullets ---------- */
function strip(cur, prev, { h = 28, goal, label } = {}) {
  if (!cur) return '';
  const all = cur.concat(prev || [], goal != null ? [goal] : []);
  const lo = Math.min(...all) * 0.96, hi = Math.max(...all) * 1.02;
  const W = 200, y = v => h - 2 - (v - lo) / (hi - lo) * (h - 4), x = i => 2 + i * (W - 4) / (cur.length - 1);
  const path = a => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  let s = `<svg class="t-strip" style="height:${h}px" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" aria-hidden="true">`;
  if (goal != null) s += `<path d="M0 ${y(goal)}H${W}" vector-effect="non-scaling-stroke" style="stroke:var(--ink-2);stroke-dasharray:4 3;fill:none"/>`;
  if (prev && S.cmp !== 'none') s += `<path d="${path(prev)}" vector-effect="non-scaling-stroke" style="fill:none;stroke:var(--ink-3);stroke-width:1;stroke-dasharray:1 2.5"/>`;
  s += `<path d="${path(cur)}" vector-effect="non-scaling-stroke" style="fill:none;stroke:var(--series-ink);stroke-width:2;stroke-linejoin:round"/>`;
  const lx = x(cur.length - 1), ly = y(cur[cur.length - 1]);
  s += `<path d="M${lx} ${ly}h0" vector-effect="non-scaling-stroke" style="stroke:var(--series-ink);stroke-width:6;stroke-linecap:round"/>`;
  return s + '</svg>';
}
function bullet(v, goal, max, { label, be } = {}) {
  const pct = clamp(v / max, 0, 1) * 100, gp = clamp(goal / max, 0, 1) * 100;
  return `<div class="bullet" role="img" aria-label="${label || ''}"><div class="track"></div><div class="fill" style="width:${pct}%"></div>
    <div class="tick" style="left:calc(${gp}% - 1px)"></div>${be ? `<div class="tick be" style="left:${clamp(be / max, 0, 1) * 100}%"></div>` : ''}</div>`;
}
const microBullet = (v, goal, max, bad) => `<span class="mb" aria-hidden="true"><span class="f" style="width:${clamp(v / max, 0, 1) * 100}%"></span><span class="k" style="left:calc(${clamp(goal / max, 0, 1) * 100}% - 1px)"></span></span>${bad ? `<span class="warnic" aria-label="on the wrong side of the goal">${ic('alert-triangle', 'ti-12')}</span>` : ''}`;

/* ---------- Home tiles ---------- */
const DEFAULT_LAYOUT = [
  { id: 't1', k: 'store_mer', w: 3, h: 2 }, { id: 't2', k: 'store_sales', w: 3, h: 2 }, { id: 't3', k: 'ad_spend', w: 3, h: 2 }, { id: 't4', k: 'new_customers', w: 3, h: 2 },
  { id: 't5', k: 'cpnc', w: 3, h: 1 }, { id: 't6', k: 'ncmer', w: 3, h: 1 }, { id: 't7', k: 'orders', w: 3, h: 1 }, { id: 't8', k: 'aov', w: 3, h: 1 },
  { id: 't9', k: 'sources', w: 8, h: 4 }, { id: 't10', k: 'pace', w: 4, h: 4 }, { id: 't11', k: 'best', w: 12, h: 5 }, { id: 't12', k: 'platforms', w: 12, h: 2 },
  { id: 't13', k: 'store', w: 6, h: 4 }, { id: 't14', k: 'email', w: 6, h: 4 }, { id: 't15', k: 'changes', w: 8, h: 3 }, { id: 't16', k: 'coming', w: 4, h: 3 },
];
let LAYOUT = (store.get('layout') || DEFAULT_LAYOUT).map(t => ({ ...t }));
let SAVED = null;
let CUSTOM = store.get('custom') || {};
const sizeOf = t => t.h >= 3 || t.w >= 8 ? 'XL' : t.w >= 6 ? 'L' : t.h >= 2 ? 'M' : 'S';
function gridCols() { const g = $('#grid'); const w = g ? g.clientWidth : ($('#main')?.clientWidth || 1200) - 48; return isPhone() ? 4 : w >= 1000 ? 12 : w >= 640 ? 8 : 4; }
function spanFor(t, cols) {
  if (cols === 12) return [t.w, t.h];
  if (cols === 8) return [t.w >= 8 ? 8 : t.w >= 4 ? 4 : 2, t.h];
  if (t.k === 'store_mer') return [4, 1];
  return [t.w >= 4 ? 4 : 2, 1];
}
function renderHome() {
  const main = $('#main');
  main.innerHTML = `<h1 class="sr">Home, Northlake Golf</h1><div class="gridhead"><h2>Last 7 days</h2><span class="sub">Nov 21 to 27 · ${S.cmp === 'none' ? 'no compare' : 'vs Nov 14 to 20'} · the band above is today</span></div><div class="grid${S.edit ? ' editing' : ''}" id="grid"></div>`;
  renderGrid();
}
function renderGrid() {
  const g = $('#grid'); if (!g) return;
  const cols = gridCols();
  g.style.setProperty('--cols', cols);
  const small = LAYOUT.filter(t => sizeOf(t) === 'S' || sizeOf(t) === 'M');
  g.innerHTML = LAYOUT.map((t, i) => {
    let [w, h] = spanFor(t, cols);
    if (cols === 4 && t.k !== 'store_mer' && w === 2 && small[small.length - 1] === t && (small.length - 1) % 2 === 1) w = 4;
    const sz = cols === 4 && w === 2 ? 'S' : sizeOf(t);
    return tileHTML(t, sz, w, h);
  }).join('');
  if (S.edit) $$('.tile', g).forEach(addEditControls);
}
function tileHTML(t, sz, w, h) {
  const style = `grid-column:span ${w};grid-row:span ${h}`;
  const body = TILE[t.k] ? TILE[t.k](t, sz) : CUSTOM[t.k] ? customTile(CUSTOM[t.k], sz) : metricTile(t.k, sz);
  const isMetric = MX[t.k] || CUSTOM[t.k];
  return `<div class="tile sz-${sz}${isMetric ? '' : ' static'}" style="${style}" data-id="${t.id}" data-k="${t.k}" ${isMetric ? `role="button" tabindex="0" aria-label="${esc((MX[t.k] || CUSTOM[t.k]).name)}, open details"` : 'tabindex="-1"'}>${body}</div>`;
}
function metricTile(k, sz) {
  const m = MX[k]; if (!m) return '';
  const label = `<div class="t-row1">${marksHTML(m.marks)}<span class="t-label def" data-tip="${esc(m.def + ' Formula: ' + m.formula + '.')}">${m.name}</span>${sz !== 'S' ? '<span class="aside">Nov 21 to 27</span>' : ''}</div>`;
  let extra = '';
  if (k === 'store_mer') {
    const R = m.rungs;
    extra = `${bullet(m.v, m.goal.v, 5, { label: `Store MER goal ${x2(m.goal.v)}` })}<div class="t-goal">${m.goal.name} <span class="num">${x2(m.goal.v)}</span> · <span class="num">${gapTxt(m)}</span></div>
      ${sz !== 'S' ? `<div class="t-goal t-hide-narrow">Sale days ${shortDay(R.saleFrom)} to ${dt(R.saleTo).getDate()}: <span class="num">${x2(R.saleMer)}</span> vs sale plan <span class="num">${x2(R.salePlan)}</span></div>
      <div class="t-goal ink3 t-hide-narrow">The November plan implies <span class="num">${x2(R.planImplied)}</span>; it is not a set goal.</div>` : ''}`;
  } else if (k === 'ad_spend') {
    const t = D.tot, parts = [['meta', 'Meta', t.meta_spend, 'var(--s-meta)'], ['googleads', 'Google', t.google_spend, 'var(--s-google)'], [null, 'Added by hand', t.ad_expense, 'var(--ink-3)']];
    extra = `<div class="segbar" role="img" aria-label="Spend by platform">${parts.map(p => `<span style="width:${p[2] / t.spend * 100}%;background:${p[3]}"></span>`).join('')}</div>${sz !== 'S' ? `<div class="seglegend">${parts.map(p => `<span>${p[0] ? mk(p[0], 12) : '<span class="sw8" style="background:var(--ink-3)"></span>'}${p[1]} <span class="num">${m0(p[2])}</span></span>`).join('')}</div>` : ''}`;
  } else if (m.goal) {
    extra = `<div class="t-goal">${m.goal.name} <span class="num">${fv(m, m.goal.v)}</span> · <span class="num">${gapTxt(m)}</span>${m.better === 'down' && sz !== 'S' ? ' · lower is better' : ''}</div>`;
  }
  const stripH = sz === 'L' || sz === 'XL' ? 48 : 28;
  const showStrip = sz !== 'S' && k !== 'store_mer' && k !== 'ad_spend';
  const head = sz === 'S' ? `<div class="t-vrow"><div class="t-val num">${heroVal(m)}</div>${deltaHTML(m)}</div>` : `<div class="t-val num">${heroVal(m)}</div>${deltaHTML(m)}`;
  if (sz === 'S') extra = extra.replace(/class="t-goal"/g, 'class="t-goal t-hide-narrow"');
  return `${label}${head}${extra}${showStrip ? `<div class="t-foot">${strip(m.cur, m.prev, { h: stripH, goal: sz === 'L' && m.goal ? m.goal.v : null })}</div>` : ''}`;
}
function customTile(c, sz) {
  return `<div class="t-row1"><span class="t-label def" data-tip="Custom formula: ${esc(c.formulaText)}">${esc(c.name)}</span><span class="aside">Custom</span></div><div class="t-val num">${esc(c.value)}</div><div class="t-goal ink3">${esc(c.formulaText)}</div>`;
}
const TILE = {
  sources(t, sz) {
    const T = D.tot;
    const rows = [
      { k: 'meta', name: 'Meta', spend: T.meta_spend, cred: D.meta.cur.revenue, roas: D.meta.cur.roas, goal: D.meta.goals.roas, nc: 330, own: D.meta.cur.platform_revenue, col: 'var(--s-meta)' },
      { k: 'googleads', name: 'Google', spend: T.google_spend, cred: 15400, roas: 3.21, goal: null, nc: 96, own: 18600, col: 'var(--s-google)' },
      { k: null, name: 'Email and SMS', spend: 0, cred: 9800, nc: 18, col: 'var(--s-email)', mark: 'Klaviyo' },
      { k: null, name: 'Added by hand', spend: T.ad_expense, cred: null, col: 'var(--ink-3)' },
      { k: null, name: 'Direct, organic, not credited', spend: null, cred: 16500, nc: 184, col: 'hatch' },
    ];
    const bar = (key, total) => `<div class="stack100" role="img" aria-label="${key === 'spend' ? 'Ad spend' : 'Store sales'} by source">${rows.filter(r => r[key]).map(r => `<span class="${r.col === 'hatch' ? 'hatch' : ''}" style="width:${r[key] / total * 100}%;${r.col === 'hatch' ? 'border:1px solid var(--rule-strong)' : 'background:' + r.col}" data-tip="${r.name}: ${m0(r[key])} (${p1(r[key] / total)})"></span>`).join('')}</div>`;
    const ncSum = rows.reduce((a, r) => a + (r.nc || 0), 0);
    const ok = rows.reduce((a, r) => a + (r.spend || 0), 0) === T.spend && rows.reduce((a, r) => a + (r.cred || 0), 0) === T.sales && ncSum === T.new_orders;
    if (isPhone()) {
      return `<div class="t-head"><h2>Sources that add up</h2><span class="aside">Nov 21 to 27</span></div>
      <div class="stackrow"><span>Ad spend by source</span>${bar('spend', T.spend)}</div><div class="stackrow"><span>Store sales by source</span>${bar('cred', T.sales)}</div>
      <div class="srows">${rows.map(r => `<button class="sr-row press" style="width:100%;text-align:left" data-act="expandrow"><span class="src">${r.k ? mk(r.k) : `<span class="sw8 ${r.col === 'hatch' ? 'hatch' : ''}" style="background:${r.col === 'hatch' ? '' : r.col}"></span>`} ${r.name}</span><span class="mv">${r.cred ? m0(r.cred) : NONE}</span><span class="sub"><span>Spend ${r.spend != null ? m0(r.spend) : NONE}</span>${r.roas ? `<span>ROAS ${x2(r.roas)}${r.goal ? microBullet(r.roas, r.goal, 5, r.roas < r.goal) : ''}</span>` : ''}${r.nc ? `<span>New ${r.nc}</span>` : ''}</span></button>`).join('')}</div>
      <div class="srows"><div class="sr-row sr-total"><span class="src">Total</span><span class="mv">${m0(T.sales)}</span><span class="sub"><span>Spend ${m0(T.spend)}</span><span>MER ${x2(T.sales / T.spend)}</span><span>New ${n0(ncSum)}</span><span>${m2(T.spend / ncSum)} per new</span>${ok ? `<span class="okmark">${ic('circle-check', 'ti-12')}adds up to the tiles</span>` : ''}</span></div></div>`;
    }
    return `<div class="t-head"><h2>Sources that add up</h2><span class="aside">Nov 21 to 27 · Triple Whale last platform click</span></div>
      <div class="stackrow"><span>Ad spend by source</span>${bar('spend', T.spend)}</div><div class="stackrow"><span>Store sales by source</span>${bar('cred', T.sales)}</div>
      <div class="tbl-scroll"><table class="tbl src-tbl" style="margin-top:8px"><thead><tr><th>Source</th><th class="r">Spend</th><th class="r">Share</th><th class="r">Credited sales</th><th class="r">Share</th><th class="r">ROAS vs goal</th><th class="r">New cust.</th><th class="r">Cost per new</th><th class="r">Platform's own</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td><span class="src">${r.k ? mk(r.k) : `<span class="sw8 ${r.col === 'hatch' ? 'hatch' : ''}" style="${r.col === 'hatch' ? 'border:1px solid var(--rule-strong)' : 'background:' + r.col}"></span>`}${r.k === 'meta' ? `<button class="chev press" aria-expanded="false" aria-label="Show Meta campaigns" data-act="srcexpand">${ic('chevron-right', 'ti-12')}</button>` : ''}${r.name}</span></td>
        <td class="r">${r.spend != null ? m0(r.spend) : NONE}</td><td class="r">${r.spend != null ? p1(r.spend / T.spend) : NONE}</td><td class="r">${r.cred ? m0(r.cred) : NONE}</td><td class="r">${r.cred ? p1(r.cred / T.sales) : NONE}</td>
        <td class="r">${r.roas ? x2(r.roas) + (r.goal ? microBullet(r.roas, r.goal, 5, r.roas < r.goal) : '<span class="ink3" style="font-family:var(--sans);margin-left:6px">no goal set</span>') : NONE}</td><td class="r">${r.nc || NONE}</td><td class="r">${r.nc && r.spend ? m2(r.spend / r.nc) : NONE}</td><td class="r">${r.own ? m0(r.own) : NONE}</td></tr>`).join('')}
      <tr class="srcsub" hidden><td colspan="9" class="ink2" style="padding-left:28px">BFCM 2026 $13,200 · Evergreen | CBO $4,800 · Giveaway | Leads $1,800 <a href="${pageHref('ads')}">Open in Ads</a></td></tr>
      <tr class="total"><td>Total</td><td class="r">${m0(T.spend)}<span class="sub2">= Ad spend</span></td><td class="r">100%</td><td class="r">${m0(T.sales)}<span class="sub2">= Store sales</span></td><td class="r">100%</td><td class="r">MER ${x2(T.sales / T.spend)}<span class="sub2">= Store MER</span></td><td class="r">${n0(ncSum)}<span class="sub2">= New customers</span></td><td class="r">${m2(T.spend / ncSum)}<span class="sub2">= Cost per new</span></td><td class="r">${ok ? `<span class="okmark">${ic('circle-check', 'ti-12')}adds up</span>` : 'Rows differ'}</td></tr></tbody></table></div>`;
  },
  pace() {
    const g = D.goals, m = D.mtd;
    const row = (k, v, goal, txt) => `<div class="pace-row"><span>${k}</span><span class="v">${txt}</span>${bullet(v, goal, Math.max(v, goal) * 1.15)}</div>`;
    const need = (g.sales - m.sales) / 3, avg = D.tot.sales / 7;
    return `<div class="t-head"><h2>Month pace</h2><span class="aside">November, through Nov 27</span></div>
      ${row('Sales', m.sales, g.sales, `${m0(m.sales)} of ${m0(g.sales)} · ${p1(m.sales / g.sales)}`)}
      ${row('Spend', m.spend, g.spend, `${m0(m.spend)} of ${m0(g.spend)} · ${p1(m.spend / g.spend)}`)}
      ${row('MER vs plan', m.mer, g.sales / g.spend, `${x2(m.mer)} vs ${x2(g.sales / g.spend)} implied`)}
      ${row('BFCM sale', 43100, 120000, `${m0(43100)} of ${m0(120000)}`)}
      <p class="t-goal">Needs <span class="num">${m0(need)}</span> a day for the 3 days left. Last 7 days averaged <span class="num">${m0(avg)}</span>.</p>`;
  },
  best() {
    const top = D.ads.filter(a => a.revenue / a.spend >= 1).sort((a, b) => b.revenue - a.revenue).slice(0, 6);
    return `<div class="t-head"><h2>Best ads</h2><span class="aside">By credited sales · Nov 21 to 27 · Today's sales are not credited yet</span></div>
      <div class="best">${top.map((a, i) => `<button class="cardad press" data-ad="${a.id}" aria-label="${esc(a.name)}, rank ${i + 1}"><span class="cimg">${creativeSVG(a.id)}<span class="rank">${i + 1}</span><span class="stag">Sample</span>${a.media_type === 'video' ? `<span class="vid">${ic('player-play', 'ti-12')}${VID_LEN[a.id]}</span>` : ''}</span>
        <span class="cname" translate="no">${esc(a.name)}</span><span class="c4"><div>Spend<b>${m0(a.spend)}</b></div><div>Credited<b>${m0(a.revenue)}</b></div><div>ROAS<b>${x2(a.revenue / a.spend)}</b></div><div>Cost per sale<b>${m2(a.spend / a.purchases)}</b></div></span></button>`).join('')}</div>`;
  },
  platforms() {
    const mc = D.meta.cur;
    const band = (slug, name, cells, series) => `<div class="pband"><span class="nm">${mk(slug, 16)}${name}</span>${cells.map(c => `<span class="cell"><span class="k">${c[0]}</span><br><span class="v">${c[1]}</span></span>`).join('')}<span class="cell spark">${strip(series, null, { h: 32 })}</span></div>`;
    return `<div class="t-head"><h2>Platforms</h2><span class="aside">Credited by Triple Whale, last platform click</span></div>
      ${band('meta', 'Meta', [['Spend', m0(mc.spend)], ['Credited', m0(mc.revenue)], ['ROAS', x2(mc.roas)], ['Cost per sale', m2(mc.cpa)], ['Purchases', n0(mc.purchases)], ['New customers', '330']], D.meta.series.map(d => d.revenue))}
      ${band('googleads', 'Google', [['Spend', m0(D.tot.google_spend)], ['Credited', m0(15400)], ['ROAS', x2(3.21)], ['Cost per sale', m2(27.12)], ['Purchases', '177'], ['New customers', '96']], D.rows.map(r => r.google_spend))}`;
  },
  store() {
    const c = D.store.cur, p = D.store.prev;
    const L = [['Gross', c.gross, 0], ['Discounts', -c.discounts, c.gross - c.discounts], ['Returns', -c.returns, c.gross - c.discounts - c.returns], ['Shipping', c.shipping, c.gross - c.discounts - c.returns]];
    const max = c.gross + 2000, pc = v => v / max * 100;
    return `<div class="t-head"><h2>Store</h2><span class="aside">${mk('shopify')} Shopify · Nov 21 to 27</span></div>
      <div class="ladder">${L.map((r, i) => `<div class="lad-row"><span>${r[0]}</span><span class="bar"><span class="${r[1] < 0 ? 'neg' : ''}" style="left:${pc(r[1] < 0 ? r[2] : i === 0 ? 0 : r[2])}%;width:${pc(Math.abs(r[1]))}%"></span></span><span class="v">${r[1] < 0 ? m0(r[1]) : (i ? '+' : '') + m0(r[1])}</span></div>`).join('')}
      <div class="lad-row total"><span>= Store sales</span><span class="bar"><span style="left:0;width:${pc(c.revenue)}%"></span></span><span class="v">${m0(c.revenue)}</span></div></div>
      <div class="two" style="margin-top:10px"><div><div class="mini-h">Funnel</div><table class="tbl"><tbody><tr><td>Sessions</td><td class="r">${n0(c.sessions)}</td><td class="r ink3"></td></tr><tr><td>Carts</td><td class="r">${n0(c.carts)}</td><td class="r">${p1(c.carts / c.sessions)}</td></tr><tr><td>Orders</td><td class="r">${n0(c.orders)}</td><td class="r">${p1(c.orders / c.carts)} of carts</td></tr></tbody></table><p class="t-goal">${p2(c.conversion)} conversion · New ${c.new_orders} / returning ${c.returning_orders} orders</p></div>
      <div><div class="mini-h">Top products</div><table class="tbl"><tbody>${D.store.products.map(x => `<tr><td translate="no">${esc(x.title)}</td><td class="r">${m0(x.revenue)}</td></tr>`).join('')}</tbody></table></div></div>`;
  },
  email() {
    return `<div class="t-head"><h2>Email and SMS</h2><span class="aside"><span class="tw-name">Klaviyo</span> · Nov 21 to 27</span></div>
      <div class="two"><div><div class="t-label">Credited sales</div><div class="t-val num">${m0(9800)}</div><div class="t-goal">${p1(9800 / D.tot.sales)} of store sales</div></div><div><div class="t-label">New customers</div><div class="t-val num">18</div><div class="t-goal">first orders credited to email</div></div></div>
      <div class="honest" style="margin-top:14px">Sends, flows and open rates arrive with the Klaviyo read. This sample holds only the credited totals.</div>`;
  },
  changes() {
    const rows = D.changes.slice(0, 4);
    return `<div class="t-head"><h2>Changes</h2><span class="aside">${plural(rows.length, 'change', 'changes')} in this window</span></div>
      <div class="chglist">${rows.map(changeRow).join('')}</div>`;
  },
  coming() {
    const start = '2026-11-28';
    const days = Array.from({ length: 14 }, (_, i) => addDays(start, i));
    const endI = days.indexOf(D.war.sale.end);
    return `<div class="t-head"><h2>Coming up</h2><span class="aside">Next 14 days</span></div>
      <div class="ribbon"><div class="days">${days.map((d, i) => `<span class="${i === 0 ? 'now' : ''}">${dt(d).getDate()}</span>`).join('')}</div>
      <span class="sale" style="left:0;width:${(endI + 1) / 14 * 100}%">BFCM sale</span><span class="ev" style="left:0">Sale runs Nov 26 to 30 · ends in 3 days</span></div>
      <p class="t-goal ink3" style="margin-top:6px">Nothing else is on the Plan calendar for Dec 1 to 11.</p>`;
  },
};
function changeRow(c) {
  const d = new Date(c.event_time);
  const when = `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${((d.getUTCHours() - 6 + 24) % 12) || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${d.getUTCHours() - 6 >= 12 ? 'PM' : 'AM'}`;
  return `<div class="chg"><span class="when">${c.sample ? 'Just now' : when}</span><span class="what"><b translate="no">${esc(c.object_name)}</b> ${esc(c.summary)}${c.reason ? ` <span class="ink3">"${esc(c.reason)}"</span>` : ''}<br><span class="who">${esc(c.actor)}${c.echo ? ' · Meta\'s echo folded in' : ''}</span></span>
    <button class="btn quiet press" data-act="openchange" data-id="${c.id}">${ic('arrow-back-up')}Undo</button></div>`;
}

/* ---------- edit mode ---------- */
function enterEdit() {
  if (S.page !== 'home' || S.edit) return;
  SAVED = LAYOUT.map(t => ({ ...t })); S.edit = true; writeHash(); renderScope(); renderHome();
  announce('Editing layout. Drag a tile by its grip, or focus a tile and press Enter to pick it up.');
}
function leaveEdit(save) {
  if (save) { store.set('layout', LAYOUT); store.set('custom', CUSTOM); toast('Layout saved for you on Northlake Golf'); }
  else if (SAVED) LAYOUT = SAVED;
  SAVED = null; S.edit = false; picked = null; writeHash(); renderScope(); renderHome();
}
const dirty = () => S.edit && SAVED && JSON.stringify(SAVED) !== JSON.stringify(LAYOUT);
function addEditControls(tile) {
  const c = document.createElement('span'); c.className = 'ectl';
  c.innerHTML = `<button class="grip ectl" aria-label="Move ${tile.dataset.k}" data-grip>${ic('grip-vertical')}</button><button class="tmenu ectl" aria-label="Tile menu" data-tmenu>${ic('dots')}</button><button class="rsz ectl" aria-label="Resize" data-rsz>${ic('arrows-diagonal-2')}</button>`;
  [...c.children].forEach(b => tile.appendChild(b));
  tile.setAttribute('tabindex', '0');
}
function tileRects() { return $$('#grid .tile').map(el => { const tf = el.style.transform; el.style.transform = ''; const r = el.getBoundingClientRect(); el.style.transform = tf; return { el, r }; }); }
function flip(mutate, except) {
  const els = $$('#grid .tile').filter(e => e !== except);
  const first = new Map(els.map(e => [e, e.getBoundingClientRect()]));
  mutate();
  if (RM()) return;
  els.forEach(e => {
    if (!e.isConnected) return;
    const f = first.get(e); e.classList.remove('flip'); e.style.transform = '';
    const l = e.getBoundingClientRect();
    const dx = f.left - l.left, dy = f.top - l.top;
    if (!dx && !dy) return;
    e.style.transform = `translate(${dx}px,${dy}px)`;
    e.getBoundingClientRect();
    e.classList.add('flip'); e.style.transform = '';
    e.addEventListener('transitionend', () => e.classList.remove('flip'), { once: true });
  });
}
function orderFromDOM() { const ids = $$('#grid .tile').map(e => e.dataset.id); LAYOUT.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); }
let drag = null;
function startDrag(e, tile) {
  if (drag || e.button > 0) return;
  e.preventDefault();
  const grip = e.target.closest('[data-grip]');
  cap(grip, e.pointerId);
  const r = tile.getBoundingClientRect();
  drag = { tile, id: e.pointerId, ox: e.clientX - r.left, oy: e.clientY - r.top, x: e.clientX, y: e.clientY, raf: 0 };
  document.body.classList.add('dragging');
  tile.classList.add('lifted');
  const slot = document.createElement('div'); slot.className = 'slot'; $('#grid').appendChild(slot); drag.slot = slot;
  placeSlot();
  if (!RM()) { tile.style.transition = 'transform 160ms var(--ease-out), box-shadow 160ms var(--ease-out)'; tile.style.transform = 'scale(1.02)'; setTimeout(() => { if (drag) tile.style.transition = 'none'; }, 160); }
  const move = ev => { if (ev.pointerId !== drag.id) return; drag.x = ev.clientX; drag.y = ev.clientY; trackDrag(); };
  const up = ev => { if (ev.pointerId !== drag.id) return; grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); endDrag(); };
  grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  autoScroll();
}
function layoutRectOf(el) { const tf = el.style.transform; el.style.transform = 'none'; const r = el.getBoundingClientRect(); el.style.transform = tf; return r; }
function placeSlot() { const g = $('#grid').getBoundingClientRect(); const r = layoutRectOf(drag.tile); Object.assign(drag.slot.style, { left: r.left - g.left + 'px', top: r.top - g.top + 'px', width: r.width + 'px', height: r.height + 'px' }); }
function trackDrag() {
  const t = drag.tile, base = layoutRectOf(t);
  t.style.transform = `translate(${drag.x - drag.ox - base.left}px,${drag.y - drag.oy - base.top}px)${RM() ? '' : ' scale(1.02)'}`;
  const hit = tileRects().find(o => o.el !== t && drag.x >= o.r.left && drag.x <= o.r.right && drag.y >= o.r.top && drag.y <= o.r.bottom);
  if (!hit || hit.el.classList.contains('flip')) return;
  const all = $$('#grid .tile'); const from = all.indexOf(t), to = all.indexOf(hit.el);
  flip(() => { if (from < to) hit.el.after(t); else hit.el.before(t); }, t);
  const nb = layoutRectOf(t);
  t.style.transform = `translate(${drag.x - drag.ox - nb.left}px,${drag.y - drag.oy - nb.top}px)${RM() ? '' : ' scale(1.02)'}`;
  placeSlot();
}
function autoScroll() {
  if (!drag) return;
  const edge = 64, vh = innerHeight;
  let v = 0;
  if (drag.y < edge) v = -Math.min(12, (edge - drag.y) / edge * 12);
  else if (drag.y > vh - edge) v = Math.min(12, (drag.y - (vh - edge)) / edge * 12);
  if (v) { scrollBy(0, v); trackDrag(); }
  drag.raf = requestAnimationFrame(autoScroll);
}
function endDrag() {
  const t = drag.tile; cancelAnimationFrame(drag.raf);
  drag.slot.remove(); document.body.classList.remove('dragging');
  orderFromDOM();
  const done = () => { t.classList.remove('lifted', 'settling'); t.style.transform = ''; t.style.transition = ''; };
  if (RM()) { done(); }
  else {
    t.style.transition = ''; t.classList.add('settling'); t.getBoundingClientRect(); t.style.transform = '';
    t.addEventListener("transitionend", done, { once: true }); setTimeout(done, 300);
  }
  announce(`${tileName(t)} dropped at position ${LAYOUT.findIndex(x => x.id === t.dataset.id) + 1} of ${LAYOUT.length}`);
  drag = null;
}
const tileName = el => { const k = el.dataset.k; return MX[k]?.name || CUSTOM[k]?.name || ({ sources: 'Sources', pace: 'Month pace', best: 'Best ads', platforms: 'Platforms', store: 'Store', email: 'Email and SMS', changes: 'Changes', coming: 'Coming up' }[k] || k); };
function startResize(e, tile) {
  e.preventDefault();
  const h = e.target.closest('[data-rsz]'); cap(h, e.pointerId);
  const g = $('#grid'), gr = g.getBoundingClientRect(), r = tile.getBoundingClientRect();
  const cols = gridCols(), unitW = (gr.width + 1) / cols, unitH = 89;
  const t = LAYOUT.find(x => x.id === tile.dataset.id);
  const out = document.createElement('div'); out.className = 'slot'; g.appendChild(out);
  let w = spanFor(t, cols)[0], hh = t.h;
  const move = ev => {
    w = clamp(Math.round((ev.clientX - r.left) / unitW), 2, cols); hh = clamp(Math.round((ev.clientY - r.top) / unitH), 1, 6);
    Object.assign(out.style, { left: r.left - gr.left + 'px', top: r.top - gr.top + 'px', width: w * unitW - 1 + 'px', height: hh * unitH - 1 + 'px' });
  };
  move(e);
  const up = () => {
    h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', up); out.remove();
    const nw = cols === 12 ? w : cols === 8 ? Math.round(w * 1.5) : w * 3;
    resizeTile(t, clamp(nw, 3, 12), hh);
  };
  h.addEventListener('pointermove', move); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
}
function resizeTile(t, w, h) {
  const before = sizeOf(t); t.w = w; t.h = h;
  flip(() => renderGrid());
  const el = $(`#grid .tile[data-id="${t.id}"]`);
  if (el && !RM()) { [...el.children].forEach(c => { if (!c.classList.contains('ectl')) { c.style.opacity = '0'; c.classList.add('xfade'); requestAnimationFrame(() => requestAnimationFrame(() => { c.style.opacity = '1'; })); } }); }
  announce(`${tileName(el)} is now size ${sizeOf(t)}${before !== sizeOf(t) ? '' : ''}, ${w} by ${h}`);
  el?.focus();
}
function removeTile(id) {
  const el = $(`#grid .tile[data-id="${id}"]`); if (!el) return;
  const idx = LAYOUT.findIndex(t => t.id === id); const t = LAYOUT[idx];
  const g = $('#grid').getBoundingClientRect(), r = el.getBoundingClientRect();
  flip(() => { Object.assign(el.style, { position: 'absolute', left: r.left - g.left + 'px', top: r.top - g.top + 'px', width: r.width + 'px', height: r.height + 'px' }); }, el);
  el.classList.add('fadeout');
  setTimeout(() => { LAYOUT.splice(idx, 1); renderGrid(); }, RM() ? 0 : 150);
  toast(`${tileName(el)} removed`, () => { LAYOUT.splice(idx, 0, t); renderGrid(); });
}
function moveTile(id, by) {
  const i = LAYOUT.findIndex(t => t.id === id), j = clamp(i + by, 0, LAYOUT.length - 1); if (i === j) return;
  const [t] = LAYOUT.splice(i, 1); LAYOUT.splice(j, 0, t);
  flip(() => renderGrid());
  const el = $(`#grid .tile[data-id="${id}"]`); el?.focus(); if (picked === id) el?.classList.add('kbd-picked');
  announce(`${tileName(el)} moved to position ${j + 1} of ${LAYOUT.length}`);
}
let picked = null, pickedFrom = null;
function tileMenu(btn) {
  const tile = btn.closest('.tile'); const id = tile.dataset.id;
  openPop(btn, `<div role="menu">${[['Move left', -1], ['Move right', 1], ['Move up', -4], ['Move down', 4]].map(([l, b]) => `<button class="opt" role="menuitem" data-mv="${b}">${l}</button>`).join('')}<div class="sep"></div>
    ${['S', 'M', 'L', 'XL'].map(s => `<button class="opt" role="menuitem" data-sz="${s}">Size ${s}</button>`).join('')}<div class="sep"></div><button class="opt" role="menuitem" data-dup>Duplicate</button><button class="opt" role="menuitem" data-rm style="color:var(--bad)">Remove</button></div>`,
    { origin: 'top right', align: 'right', onClick(ev, close) {
      const o = ev.target.closest('.opt'); if (!o) return; close();
      if (o.dataset.mv) moveTile(id, +o.dataset.mv);
      if (o.dataset.sz) { const t = LAYOUT.find(x => x.id === id); const m = { S: [3, 1], M: [3, 2], L: [6, 2], XL: [8, 4] }[o.dataset.sz]; resizeTile(t, m[0], m[1]); }
      if ('dup' in o.dataset) { const i = LAYOUT.findIndex(x => x.id === id); LAYOUT.splice(i + 1, 0, { ...LAYOUT[i], id: 't' + Date.now() }); flip(() => renderGrid()); announce('Tile duplicated'); }
      if ('rm' in o.dataset) removeTile(id);
    } });
}

/* ---------- Ads > Meta ---------- */
const PRESETS = {
  performance: { label: 'Performance', desc: 'What each campaign, ad set and ad spent and sold, judged on its own goal.', cols: ['budget', 'spend', 'cred', 'roas', 'cps', 'purch', 'heat', 'enough', 'fl', 'last'] },
  truth: { label: 'Truth check', desc: "Triple Whale's credited sales beside Meta's own count, so the gap is visible.", cols: ['spend', 'cred', 'metasays', 'gap', 'purch', 'metapurch'] },
  delivery: { label: 'Delivery', desc: 'Spend and reach as Meta reports them. No goals here.', cols: ['spend', 'impr', 'cpm', 'ctr', 'freq'] },
  creative: { label: 'Creative', desc: 'How the creative holds attention: hook, hold and click rate.', cols: ['spend', 'hook', 'hold', 'ctr', 'roas'] },
  funnel: { label: 'Funnel', desc: 'Clicks to purchases, with the step rates.', cols: ['clicks', 'atc', 'chk', 'purch', 'cvr'] },
  leads: { label: 'Leads', desc: 'Lead campaigns judged on cost per lead.', cols: ['spend', 'leads', 'cpl'] },
  budget: { label: 'Budget', desc: 'Where the daily budget sits and how much each row took.', cols: ['budget', 'spend', 'share'] },
};
const COL = {
  budget: ['Budget', r => r.budget ? `${m0(r.budget)}<br><small class="ink3" style="font-family:var(--sans)">${r.lvl === 'c' ? 'Campaign' : 'Ad set'}</small>` : ''],
  spend: ['Spend', r => `<button class="numbtn" data-cell="spend">${m0(r.spend)}</button>${r.share != null ? `<span class="share" aria-hidden="true"><i style="width:${r.share * 100}%"></i></span><small class="ink3">${p1(r.share)}</small>` : ''}`],
  cred: ['Credited sales', r => r.leads ? `${n0(r.leads)} leads<br><small class="ink3">${m0(r.revenue)} credited</small>` : `<button class="numbtn" data-cell="cred">${m0(r.revenue)}</button>`],
  roas: ['ROAS vs goal', r => r.leads ? `<span data-tip="Lead campaign, judged on cost per lead">${NONE}</span>` : `<button class="numbtn" data-cell="roas">${x2(r.revenue / r.spend)}</button>${microBullet(r.revenue / r.spend, 2.2, 5, r.revenue / r.spend < 2.2)}`],
  cps: ['Cost per sale', r => r.leads ? `${m2(r.spend / r.leads)} per lead` : `${m2(r.spend / r.purchases)}${microBullet(r.spend / r.purchases, 35, 70, r.spend / r.purchases > 35)}`],
  purch: ['Purchases', r => n0(r.purchases)],
  heat: ['Last 7 days', r => heat(r)],
  enough: ['Enough data', r => enough(r)],
  fl: ['First / Last click', r => flc(r)],
  last: ['Last change', r => lastChange(r)],
  metasays: ['Meta says', r => r.platform_revenue ? m0(r.platform_revenue) : NONE],
  gap: ['Gap', r => r.platform_revenue ? x2(r.platform_revenue / r.revenue) : NONE],
  metapurch: ['Meta purchases', r => r.platform_purchases != null ? n0(r.platform_purchases) : NONE],
  impr: ['Impressions', r => r.impressions ? n0(r.impressions) : NONE], cpm: ['CPM', r => r.cpm ? m2(r.cpm) : NONE], ctr: ['CTR', r => r.ctr ? p2(r.ctr) : NONE], freq: ['Frequency', r => r.frequency ? r.frequency.toFixed(1) : NONE],
  hook: ['Hook', r => r.hook ? p1(r.hook) : NONE], hold: ['Hold', r => r.hold ? p1(r.hold) : NONE],
  clicks: ['Clicks', r => r.clicks ? n0(r.clicks) : NONE], atc: ['Add to cart', r => r.atc ? n0(r.atc) : NONE], chk: ['Checkouts', r => r.checkouts ? n0(r.checkouts) : NONE], cvr: ['Click to sale', r => r.clicks ? p2(r.purchases / r.clicks) : NONE],
  leads: ['Leads', r => r.leads ? n0(r.leads) : NONE], cpl: ['Cost per lead', r => r.leads ? m2(r.spend / r.leads) : NONE],
  share: ['Share of parent', r => r.share != null ? p1(r.share) : NONE],
};
function heat(r) {
  if (r.leads || r.lvl === 'rem' || r.lvl === 't') return '';
  const base = r.revenue / r.spend;
  return `<span class="heat" role="img" aria-label="Last 7 days against goal">${D.meta.series.map((d, i) => {
    const v = base * d.roas / D.meta.cur.roas, daySpend = r.spend * d.spend / D.meta.cur.spend, q = v / 2.2;
    const c = daySpend < 20 ? 'var(--rule)' : q >= 1.2 ? 'var(--s-meta)' : q >= 1.05 ? 'color-mix(in srgb, var(--s-meta) 45%, var(--paper))' : q >= 0.95 ? 'var(--rule-strong)' : q >= 0.8 ? 'color-mix(in srgb, var(--bad) 45%, var(--paper))' : 'var(--bad)';
    return `<i style="background:${c}" data-tip="${shortDay(d.date)}: ${x2(v)}"></i>`;
  }).join('')}</span>`;
}
function enough(r) {
  if (r.lvl === 'rem' || r.lvl === 't') return '';
  const age = r.cre?.age ?? 16; const spendOk = r.spend >= 105, daysOk = age >= 7;
  return `<span class="pips" aria-hidden="true"><i class="${spendOk ? 'on' : ''}"></i><i class="${daysOk ? 'on' : ''}"></i></span>${spendOk && daysOk ? 'Ready to read' : `Day ${age} of 7`}`;
}
function flc(r) {
  if (r.lvl !== 'a') return '';
  const c = r.cre; if (!c.fc_rev) return NONE;
  const q = c.fc_rev / c.lc_rev; const role = q < 0.9 ? 'Closer' : q > 1.1 ? 'Opener' : 'Both';
  return `${m0(c.fc_rev)} / ${m0(c.lc_rev)}<br><small class="ink3" style="font-family:var(--sans)">${role}</small>`;
}
function lastChange(r) {
  const c = D.changes.find(x => x.object_id === r.id);
  if (!c) return `<span class="ink3">${NONE}</span>`;
  const days = Math.round((dt('2026-11-28') - dt(c.event_time.slice(0, 10))) / 864e5);
  return `<span style="font-family:var(--sans)">${c.sample ? 'just now' : days === 1 ? 'yesterday' : days + ' days ago'} · ${esc(c.actor)}</span>`;
}
function treeRows() {
  const out = []; const tot = D.meta.cur;
  out.push({ lvl: 't', name: 'Totals', spend: tot.spend, revenue: tot.revenue, purchases: tot.purchases, platform_revenue: tot.platform_revenue, platform_purchases: tot.platform_purchases, impressions: tot.impressions, cpm: tot.cpm, ctr: tot.ctr, frequency: tot.frequency, clicks: tot.clicks, atc: tot.atc, checkouts: tot.checkouts, hook: tot.hook, hold: tot.hold });
  for (const c of D.meta.campaigns) {
    const lead = c.objective === 'OUTCOME_LEADS';
    out.push({ ...c, lvl: 'c', share: c.spend / tot.spend, leads: lead ? c.leads : 0 });
    if (!S.open.has(c.id)) continue;
    for (const s of c.adsets) {
      out.push({ ...s, lvl: 's', cmpName: c.name, share: s.spend / c.spend, leads: lead ? c.leads : 0 });
      if (!S.open.has(s.id)) continue;
      s.ads.forEach((a, i) => out.push({ ...a, lvl: 'a', set: s, cmpName: c.name, share: a.spend / s.spend, cre: D.cre[a.id] || {}, idx: i, of: s.ads.length, leads: lead ? c.leads : 0 }));
    }
  }
  const credSum = D.meta.campaigns.reduce((a, c) => a + c.revenue, 0), purSum = D.meta.campaigns.reduce((a, c) => a + c.purchases, 0);
  out.push({ lvl: 'rem', name: 'Ads now off or not matched', spend: tot.spend - D.meta.campaigns.reduce((a, c) => a + c.spend, 0), revenue: tot.revenue - credSum, purchases: tot.purchases - purSum });
  return out;
}
const STATUS_TAG = r => {
  if (r.lvl === 't' || r.lvl === 'rem') return '';
  const learning = r.cre?.age != null && r.cre.age < 7;
  return `<span class="stag2"><span class="dot" aria-hidden="true" style="${learning ? 'background:var(--warn)' : ''}"></span>${learning ? 'Learning' : 'Live'}</span>`;
};
function renderAds() {
  const main = $('#main');
  const mc = D.meta.cur, mp = D.meta.prev;
  const ph = isPhone();
  const tabs = `<div class="prow" role="tablist" aria-label="Ad platforms">
    <button class="ptab" role="tab" aria-selected="true">${mk('meta', 16)}Meta</button><button class="ptab press" role="tab" aria-selected="false" data-act="platnc" data-name="Google">${mk('googleads', 16)}Google</button>
    <button class="ptab press" role="tab" aria-selected="false" data-act="platnc" data-name="TikTok">${mk('tiktok', 16)}TikTok <span class="nc">Not connected</span></button><button class="ptab press" role="tab" aria-selected="false" data-act="platnc" data-name="Amazon">${mk('amazon', 16)}Amazon <span class="nc">Not connected</span></button>
    <span class="right"><button class="ctl press" data-act="accounts">All accounts (2) ${ic('chevron-down', 'ti-12')}</button><a class="btn quiet" href="#" data-act="extern">${ic('external-link')}Open in Ads Manager</a></span></div>`;
  const kt = (k, val, dlt, extra, cell) => `<div class="tile" role="button" tabindex="0" data-metric="${cell}"><div class="t-row1">${mk('meta', 12)}<span class="t-label">${k}</span></div><div class="t-val num">${val}</div>${dlt}${extra || ''}</div>`;
  const mRoas = MX.meta_roas;
  const kpis = `<div class="kpis">
    ${kt('Spend', m0(mc.spend), deltaHTML(MX.meta_spend), `<div class="segbar" role="img" aria-label="Sales ${m0(mc.sales_spend)}, leads ${m0(mc.lead_spend)}"><span style="width:${mc.sales_spend / mc.spend * 100}%;background:var(--s-meta)"></span><span style="width:${mc.lead_spend / mc.spend * 100}%;background:var(--rule-strong)"></span></div><div class="seglegend"><span>Sales <span class="num">${m0(mc.sales_spend)}</span></span><span>Leads <span class="num">${m0(mc.lead_spend)}</span></span></div>`, 'meta_spend')}
    ${kt('Credited sales', m0(mc.revenue), deltaHTML({ v: mc.revenue, pv: mp.revenue, unit: '$', better: 'up' }), `<div class="t-goal">Meta says <span class="num">${m0(mc.platform_revenue)}</span> (${x2(mc.platform_revenue / mc.revenue)})</div>`, 'meta_roas')}
    ${kt('Meta ROAS', x2(mc.roas), deltaHTML(mRoas), `${bullet(mc.roas, 2.2, 4)}<div class="t-goal">Meta ROAS goal <span class="num">2.20x</span> · <span class="num">${gapTxt(mRoas)}</span></div><div class="t-goal ink3">Sales campaigns <span class="num">${x2((mc.revenue - 300) / mc.sales_spend)}</span> (excludes ${m0(mc.lead_spend)} lead spend)</div>`, 'meta_roas')}
    ${kt('Cost per sale', m2(mc.cpa), `<div class="t-delta"><span>vs ${m2(mp.cpa)}</span></div>`, `<div class="t-goal"><span class="warnic">${ic('alert-triangle', 'ti-12')}</span> Goal CPA <span class="num">$35</span> · <span class="num">${m2(mc.cpa - 35)}</span> over</div>`, 'meta_roas')}
    ${kt('Purchases', n0(mc.purchases), deltaHTML({ v: mc.purchases, pv: mp.purchases, unit: 'n', better: 'up' }), `<div class="t-goal">Meta says <span class="num">${n0(mc.platform_purchases)}</span></div>`, 'meta_roas')}
    ${kt('New customers', '330', `<div class="t-goal"><span class="num">$60.00</span> each</div>`, '', 'new_customers')}
    <div class="tile deliv static"><div class="t-label" style="margin-bottom:6px">Delivery</div><div>CPM <span class="num">${m2(mc.cpm)}</span> (${MINUS}$1) · CTR <span class="num">${p2(mc.ctr)}</span> (${MINUS}0.10 pts)<br>Frequency <span class="num">${mc.frequency.toFixed(1)}</span> (0.0)<br>Leads <span class="num">${n0(mc.leads)}</span> · <span class="num">${m2(mc.lead_spend / mc.leads)}</span> per lead (goal $0.75)</div></div>
  </div><p class="basis">vs Nov 14 to 20 · Triple Whale last platform click · spend and delivery from Meta</p>`;
  main.innerHTML = `<h1 class="sr">Ads, Meta</h1>${tabs}<div class="health">${ic('info-circle')}Account health: Not read yet</div>${kpis}
    <div class="chartbox" id="metaChart"></div>
    ${ph ? phoneList() : `<div class="tbar"><span class="tabs3" role="tablist"><button role="tab" aria-selected="true">Live<span class="n">${D.ads.length}</span></button><button role="tab" aria-selected="false" data-act="notmock" data-name="Scheduled">Scheduled<span class="n">0</span></button><button role="tab" aria-selected="false" data-act="notmock" data-name="Off">Off<span class="n">0</span></button></span>
      <label class="search">${ic('search')}<input id="treeSearch" placeholder="Search name or card number…" aria-label="Search ads" value="${esc(S.q)}"></label>
      <span class="presets" role="tablist" aria-label="Column presets">${Object.entries(PRESETS).map(([k, p]) => `<button role="tab" aria-selected="${S.preset === k}" data-preset="${k}">${p.label}</button>`).join('')}<button data-act="notmock" data-name="Columns">${ic('columns', 'ti-12')} Columns</button></span></div>
      <p class="pdesc">${PRESETS[S.preset].desc}</p>
      <div class="guide" id="guide" aria-live="off"></div>
      <div class="treewrap" id="treewrap" style="max-height:calc(100dvh - 140px);overflow:auto">${treeTable()}</div>`}
    <div class="chglist"><h2 class="subh">Changes on this account<span class="aside">Too soon to read for changes under 3 days old</span></h2>${D.changes.map(changeRow).join('')}</div>`;
  drawMetaChart();
  updateGuide();
}
function treeTable() {
  const cols = PRESETS[S.preset].cols;
  const q = S.q.trim().toLowerCase();
  let rows = treeRows();
  if (q) rows = rows.filter(r => r.lvl === 't' || (r.name || '').toLowerCase().includes(q) || (r.id || '').includes(q));
  if (q && rows.length === 1) return `<div class="honest" style="margin:12px">No ads match "${esc(S.q)}". <button class="btn quiet" data-act="clearsearch">Clear search</button></div>`;
  return `<table class="tree" role="treegrid" aria-label="Campaigns, ad sets and ads"><thead><tr><th scope="col">Name</th>${cols.map(c => `<th scope="col">${COL[c][0]}</th>`).join('')}</tr></thead><tbody>
    ${rows.map(r => {
      const ind = r.lvl === 's' ? 16 : r.lvl === 'a' ? 32 : 0;
      const exp = r.lvl === 'c' || r.lvl === 's';
      const cls = r.lvl === 't' ? 'totals' : r.lvl === 's' ? 'adset row' : r.lvl === 'a' ? 'ad row' : r.lvl === 'rem' ? 'rem row' : 'row';
      const obj = r.lvl === 'c' ? `<small>${r.objective === 'OUTCOME_LEADS' ? 'Leads' : 'Sales'}</small>` : r.lvl === 'a' ? `<small>${r.media_type === 'video' ? 'Video' : r.media_type === 'carousel' ? 'Carousel' : 'Image'}${r.id === 'ad_nl_112' ? ' · New' : ''}</small>` : '';
      const nm = `<div class="nmc">${ind ? `<span class="ind" style="width:${ind}px"></span>` : ''}${exp ? `<button class="chev press" aria-expanded="${S.open.has(r.id)}" aria-label="${S.open.has(r.id) ? 'Collapse' : 'Expand'} ${esc(r.name)}" data-toggle="${r.id}">${ic('chevron-right', 'ti-12')}</button>` : r.lvl === 'a' ? thumbHTML(r) : ''}
        ${r.lvl !== 't' && r.lvl !== 'rem' ? STATUS_TAG(r) : ''}<span class="t" translate="no">${esc(r.name)}${obj}</span>${r.lvl !== 't' && r.lvl !== 'rem' ? `<a class="extlink" href="#" data-act="extern" aria-label="Open in Ads Manager">${ic('external-link', 'ti-12')}</a>` : ''}</div>`;
      return `<tr class="${cls}${S.sheet[0] === 'ad:' + r.id ? ' sel' : ''}" data-row="${r.id || r.lvl}" data-lvl="${r.lvl}" ${r.lvl !== 't' ? 'tabindex="-1"' : ''} aria-level="${r.lvl === 'c' ? 1 : r.lvl === 's' ? 2 : 3}" ${exp ? `aria-expanded="${S.open.has(r.id)}"` : ''}><td class="nm">${nm}</td>${cols.map(c => `<td>${r.lvl === 'rem' && !['spend', 'cred', 'purch'].includes(c) ? '' : c === 'cred' && r.lvl === 'rem' ? m0(r.revenue) : c === 'spend' && r.lvl === 'rem' ? m0(r.spend) : COL[c][1](r)}</td>`).join('')}</tr>`;
    }).join('')}</tbody></table>`;
}
function phoneList() {
  const c = S.open.size ? D.meta.campaigns.find(x => S.open.has(x.id)) : null;
  if (c) {
    return `<div class="clist"><button class="btn quiet press" data-act="phoneback" style="margin:8px 0">${ic('chevron-left')}All campaigns</button>
      <div class="crow" style="border-bottom:1px solid var(--rule)"><div class="l1">${STATUS_TAG(c)}<span translate="no">${esc(c.name)}</span></div><div class="l2">Spend ${m0(c.spend)} · ROAS ${x2(c.roas)}${microBullet(c.roas, 2.2, 5, c.roas < 2.2)} · ${m2(c.cpa)}</div></div>
      ${c.adsets.map(s => `<div class="ashead" translate="no">${esc(s.name)} · <span class="num">${m0(s.spend)}</span> · <span class="num">${x2(s.roas)}</span>${s.roas < 2.2 ? ' ' + ic('alert-triangle', 'ti-12 warnic') : ''}</div>
        ${s.ads.map(a => `<button class="arow press" data-ad="${a.id}">${thumbHTML(a)}<span><span class="t" translate="no">${esc(a.name)}</span><br><span class="l2">${m0(a.spend)} (${p1(a.spend / s.spend)}) · ${x2(a.revenue / a.spend)}${a.revenue / a.spend < 2.2 ? ' ' + ic('alert-triangle', 'ti-12 warnic') : ''} · ${m2(a.spend / a.purchases)}</span></span></button>`).join('')}`).join('')}</div>`;
  }
  const tot = D.meta.cur;
  return `<div class="clist"><div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0"><h2 style="font:var(--t-pane)">Campaigns</h2><button class="ctl press" data-act="notmock" data-name="Metric sets">Performance ${ic('chevron-down', 'ti-12')}</button></div>
    <div class="crow" style="background:var(--band);padding:10px;border-bottom:3px double var(--ink-3)"><div class="l1">Totals</div><div class="l2">Spend ${m0(tot.spend)} · ROAS ${x2(tot.roas)} · ${m2(tot.cpa)}</div></div>
    ${D.meta.campaigns.map(c => `<button class="crow press" data-phonecmp="${c.id}"><div class="l1">${STATUS_TAG(c)}<span translate="no">${esc(c.name)}</span></div><div class="l2">Spend ${m0(c.spend)} · ${c.objective === 'OUTCOME_LEADS' ? `${n0(c.leads)} leads · ${m2(c.spend / c.leads)} per lead` : `ROAS ${x2(c.roas)}${microBullet(c.roas, 2.2, 5, c.roas < 2.2)} · ${m2(c.cpa)}`}</div></button>`).join('')}
    <div class="crow"><div class="l1 ink2">Ads now off or not matched</div><div class="l2">Spend $0 · credited ${m0(1200)} · 12 purchases</div></div></div>`;
}
function drawMetaChart() {
  const box = $('#metaChart'); if (!box) return;
  const W = Math.max(320, box.clientWidth - 28), ph = isPhone(), H1 = ph ? 110 : 140, H2 = 60, top = 6, gx = 40;
  const s = D.meta.series, n = s.length, cw = (W - gx) / n, X = i => gx + i * cw + cw / 2;
  const maxV = 12000, y1 = v => top + H1 - v / maxV * H1;
  let g = `<svg viewBox="0 0 ${W} ${H1 + H2 + 58}" style="height:${H1 + H2 + 58}px" role="img" aria-label="Meta daily spend, credited sales and ROAS">`;
  [0, 4000, 8000, 12000].forEach(v => { g += `<line x1="${gx}" x2="${W}" y1="${y1(v)}" y2="${y1(v)}" style="stroke:var(--rule);stroke-dasharray:1 3"/><text class="tk" x="${gx - 6}" y="${y1(v) + 4}" text-anchor="end">${kc(v)}</text>`; });
  s.forEach((d, i) => { g += `<rect x="${X(i) - cw * 0.16}" y="${y1(d.spend)}" width="${cw * 0.32}" height="${top + H1 - y1(d.spend)}" style="fill:var(--rule-strong)" data-tip="${shortDay(d.date)}: spend ${m0(d.spend)}, credited ${m0(d.revenue)}"/>`; });
  g += `<path d="${s.map((d, i) => `${i ? 'L' : 'M'}${X(i) - cw / 2} ${y1(d.spend * 2.2)}H${X(i) + cw / 2}`).join('')}" style="fill:none;stroke:var(--ink-2);stroke-dasharray:4 3"/>`;
  g += `<polyline points="${s.map((d, i) => `${X(i)},${y1(d.revenue)}`).join(' ')}" style="fill:none;stroke:var(--s-meta);stroke-width:2"/>`;
  s.forEach((d, i) => { g += `<circle cx="${X(i)}" cy="${y1(d.revenue)}" r="2.5" style="fill:var(--s-meta)"/>`; });
  g += `<text x="${X(n - 1) + 6}" y="${y1(s[n - 1].revenue) + 4}" style="fill:var(--ink)">${ph ? '' : 'Credited'}</text>`;
  const t2 = top + H1 + 22, y2 = v => t2 + H2 - (v - 1.5) / 1.5 * H2;
  g += `<rect x="${gx}" y="${t2 - 4}" width="${W - gx}" height="${H2 + 8}" style="fill:var(--band);opacity:.6"/><text class="lbl" x="${gx + 6}" y="${t2 + 9}">ROAS by day</text>`;
  [2, 3].forEach(v => { g += `<text class="tk" x="${gx - 6}" y="${y2(v) + 4}" text-anchor="end">${v.toFixed(1)}x</text><line x1="${gx}" x2="${W}" y1="${y2(v)}" y2="${y2(v)}" style="stroke:var(--rule);stroke-dasharray:1 3"/>`; });
  g += `<line x1="${gx}" x2="${W}" y1="${y2(2.2)}" y2="${y2(2.2)}" style="stroke:var(--ink-2);stroke-dasharray:5 3"/><text class="halo2" x="${W}" y="${y2(2.2) + 13}" text-anchor="end">Meta ROAS goal <tspan class="tk">2.20x</tspan></text>`;
  g += `<polyline points="${s.map((d, i) => `${X(i)},${y2(d.roas)}`).join(' ')}" style="fill:none;stroke:var(--series-ink);stroke-width:2"/>`;
  s.forEach((d, i) => { g += `<circle cx="${X(i)}" cy="${y2(d.roas)}" r="2.5" style="fill:var(--series-ink)" data-tip="${shortDay(d.date)}: ROAS ${x2(d.roas)}"/>`; });
  g += `<text class="tk halo2" x="${X(n - 1)}" y="${y2(s[n - 1].roas) - 6}" text-anchor="end" style="fill:var(--ink)">${x2(s[n - 1].roas)}</text>`;
  const la = t2 + H2 + 12;
  s.forEach((d, i) => { g += `<text class="tk" x="${X(i)}" y="${la + 18}" text-anchor="middle">${ph ? dt(d.date).getDate() : shortDay(d.date)}</text>`; });
  D.meta.changes.forEach(c => { const i = s.findIndex(d => d.date === c.date); if (i >= 0) g += `<g data-tip="${esc(c.object_name)} ${esc(c.summary)} · ${esc(c.actor)}">${PIN.up(X(i), la + 2)}</g>`; });
  g += '</svg>';
  box.innerHTML = `<div class="legend" style="margin-bottom:6px"><span>${mk('meta', 12)}<span class="lg-line" style="color:var(--s-meta)"></span>Credited sales</span><span><span class="sw8" style="background:var(--rule-strong)"></span>Spend</span><span><span class="lg-dash"></span>Sales needed for Meta goal (spend × 2.2)</span><span style="margin-left:auto"><button class="btn quiet press" data-act="notmock" data-name="Table view">${ic('table')}Table</button></span></div>${g}`;
}
function updateGuide() {
  const gd = $('#guide'), wrap = $('#treewrap'); if (!gd || !wrap) return;
  const wr = wrap.getBoundingClientRect(); const head = wr.top + 72;
  const sets = $$('tr.adset', wrap); let cur = null;
  sets.forEach(tr => { if (tr.getBoundingClientRect().top <= head + 4) cur = tr; });
  if (!cur) cur = sets[0];
  if (!cur) { gd.textContent = ''; return; }
  const s = D.sets[cur.dataset.row]; if (!s) return;
  const ads = $$(`tr.ad`, wrap).filter(tr => s.ads.some(a => a.id === tr.dataset.row));
  const vis = ads.map((tr, i) => { const r = tr.getBoundingClientRect(); return r.bottom > head && r.top < wr.bottom ? i + 1 : 0; }).filter(Boolean);
  gd.innerHTML = `<span translate="no">${esc(s.cmp.name)} › ${esc(s.name)}</span><span class="num">· ${vis.length ? `ads ${vis[0]} to ${vis[vis.length - 1]} of ${s.ads.length}` : `${plural(s.ads.length, 'ad', 'ads')}`}</span>`;
}

/* ---------- inspector ---------- */
const insp = () => $('#insp');
let inspW = store.get('inspW') || 560;
function openSheet(stack, opts = {}) {
  const push = !S.sheet.length || opts.push;
  S.sheet = stack; S.sview = opts.sview || (stack[stack.length - 1].startsWith('metric') ? S.sview || 'bars' : 'bars'); S.srow = opts.srow || null; S.sday = opts.sday || null;
  if (opts.sview) S.sview = opts.sview;
  writeHash(push);
  const fly = opts.flyRect && push && !opts.keyboard && !RM() && !isPhone();
  renderInspector({ enter: fly ? 'fade' : push ? 'open' : opts.dir || 'push', keyboard: opts.keyboard });
  if (fly) flyNumber(opts.flyRect);
}
/* shared-element flight: the tile's number travels into the inspector header (B's move, on C's docked panel) */
function flyNumber(a) {
  const hero = $('#layer .hero'); if (!hero || !a) return;
  const b = hero.getBoundingClientRect(); if (!b.width) return;
  const c = hero.cloneNode(true);
  Object.assign(c.style, { position: 'fixed', left: b.left + 'px', top: b.top + 'px', margin: '0', zIndex: 95, pointerEvents: 'none', transformOrigin: '0 0', width: b.width + 'px' });
  c.setAttribute('aria-hidden', 'true');
  document.body.appendChild(c); hero.style.visibility = 'hidden';
  const sc = a.height / b.height;
  const anim = c.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${sc})` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
  const done = () => { c.remove(); hero.style.visibility = ''; };
  anim.onfinish = done; anim.oncancel = done;
}
function pushSheet(item, opts = {}) { S.sheet = S.sheet.concat(item); writeHash(true); renderInspector({ enter: 'push', keyboard: opts.keyboard }); }
function closeTop(keyboard) {
  if (!S.sheet.length) return;
  if (pushes > 0) { pushes--; history.back(); return; }
  S.sheet = S.sheet.slice(0, -1); writeHash(); renderInspector({ enter: S.sheet.length ? 'back' : 'close', keyboard });
}
let lastFocus = null;
function renderInspector({ enter, keyboard } = {}) {
  const el = insp(); if (!el) return;
  const work = $('#work');
  const top = S.sheet[S.sheet.length - 1];
  if (!top) {
    if (el.hidden) return;
    const finish = () => { el.hidden = true; el.innerHTML = ''; el.classList.remove('wide'); $('#divider').hidden = true; work.classList.remove('railmode'); removeScrim(); if (S.page === 'home') renderGrid(); if (S.page === 'ads') { renderAds(); } lastFocus?.focus?.(); document.title = document.title.replace(/^Home · [^·]+· /, 'Home · '); };
    if (isPhone()) { sheetTo('closed', true, finish); return; }
    if (keyboard || RM()) { finish(); return; }
    const L = el.querySelector('.layer'); if (L) { L.style.transition = 'opacity 150ms var(--ease-panel), transform 150ms var(--ease-panel)'; L.style.opacity = '0'; L.style.transform = 'translateX(24px)'; }
    fadeScrim(); setTimeout(finish, 150);
    return;
  }
  if (el.hidden) lastFocus = document.activeElement;
  const [kind, id] = top.split(':');
  const wide = kind === 'ad' && !isPhone();
  el.classList.toggle('wide', wide);
  if (isDock()) { work.classList.toggle('railmode', wide); el.style.setProperty('--insp-w', wide ? '1120px' : inspW + 'px'); }
  else el.style.removeProperty('--insp-w');
  const wasHidden = el.hidden;
  el.hidden = false;
  $('#divider').hidden = !isDock() || wide;
  const crumbs = S.sheet.map(s => sheetTitle(s));
  const base = S.page === 'ads' ? 'Ads' : 'Home';
  const list = stepList(kind, id);
  el.innerHTML = `${isPhone() ? '' : ''}<div class="insp-head" ${isPhone() ? 'data-drag' : ''}>${isPhone() ? '<div class="grabzone" data-drag aria-hidden="true"><i></i></div>' : ''}
      ${S.sheet.length > 1 ? `<button class="iconbtn press" data-act="sheetback" aria-label="Back">${ic('chevron-left')}</button>` : ''}
      <span class="crumb">${[base].concat(crumbs).map((c, i, a) => i === a.length - 1 ? `<b>${esc(c)}</b>` : esc(c)).join(' › ')}</span>
      <span class="r">${list ? `<span class="stepc" aria-live="polite">${list.i + 1} / ${list.n}</span><button class="iconbtn press" data-act="step" data-by="-1" aria-label="Previous">${ic('chevron-up')}</button><button class="iconbtn press" data-act="step" data-by="1" aria-label="Next">${ic('chevron-down')}</button>` : ''}
      <button class="iconbtn press" data-act="copylink" aria-label="Copy link">${ic('link')}</button><button class="iconbtn press" data-act="closesheet" aria-label="Close">${ic('x')}</button></span></div>
    <div class="insp-body" id="inspBody" tabindex="-1"><div class="layer" id="layer">${sheetBody(kind, id)}</div></div>`;
  postRender(kind, id);
  document.title = `${base} · ${crumbs.join(' › ')} · ${APP_NAME}`;
  if (S.page === 'home') renderGrid();
  if (S.page === 'ads' && !isPhone()) { const tw = $('#treewrap'); if (tw) { const st = tw.scrollTop; tw.innerHTML = treeTable(); tw.scrollTop = st; } if (wide) { const sel = $('tr.sel'); sel?.scrollIntoView({ block: 'nearest' }); } }
  const L = $('#layer');
  if (isPhone()) {
    if (wasHidden) { addScrim(); sheetTo(kind === 'metric' ? 'half' : 'half', !keyboard && !RM() ? 'open' : false); }
    bindSheetDrag();
  } else {
    if (!isDock()) addScrim();
    if (!keyboard && !RM() && enter) {
      const from = enter === 'open' ? 'translateX(24px)' : enter === 'push' ? 'translateX(16px)' : enter === 'back' ? 'translateX(-16px)' : 'none';
      L.style.opacity = '0'; L.style.transform = from; L.getBoundingClientRect();
      L.style.transition = 'opacity 200ms var(--ease-panel), transform 200ms var(--ease-panel)'; L.style.opacity = '1'; L.style.transform = 'none';
    } else if (RM() && enter === 'open') { L.style.opacity = '0'; L.getBoundingClientRect(); L.style.transition = 'opacity 120ms linear'; L.style.opacity = '1'; }
  }
  if (wasHidden) setTimeout(() => (keyboard && lastFocus && lastFocus !== document.body ? el.querySelector('[data-act="closesheet"]') : $('#inspBody'))?.focus({ preventScroll: true }), 0);
}
function sheetTitle(s) {
  const [k, id] = s.split(':');
  if (k === 'metric') return S.sday && id === 'store_sales' ? `Store sales, ${dayLabel(S.sday)}` : MX[id]?.name || id;
  if (k === 'ad') return D.ads.find(a => a.id === id)?.name || 'Ad';
  if (k === 'change') { const c = D.changes.find(x => x.id === id); return c ? `Change ${dayLabel(c.event_time.slice(0, 10)).slice(4)}` : 'Change'; }
  if (k === 'src') return { shopify: 'Shopify', meta: 'Meta', google: 'Google', klaviyo: 'Klaviyo' }[id] + ' source';
  return { catalog: 'Add tile', shortcuts: 'Shortcuts', suggestions: 'Suggestions' }[k] || k;
}
function stepList(kind, id) {
  if (kind === 'ad') { const ids = D.ads.map(a => a.id); return { i: ids.indexOf(id), n: ids.length, ids }; }
  if (kind === 'metric' && S.page === 'home' && !S.sday) { const ids = LAYOUT.filter(t => MX[t.k]).map(t => t.k); const i = ids.indexOf(id); return i >= 0 ? { i, n: ids.length, ids } : null; }
  return null;
}
function stepSheet(by, keyboard) {
  const top = S.sheet[S.sheet.length - 1]; const [kind, id] = top.split(':'); const l = stepList(kind, id); if (!l) return;
  const j = clamp(l.i + by, 0, l.n - 1); if (j === l.i) return;
  S.sheet[S.sheet.length - 1] = kind + ':' + l.ids[j]; writeHash();
  renderInspector({ enter: by > 0 ? 'push' : 'back', keyboard });
}
function sheetBody(kind, id) {
  if (kind === 'metric') return metricBody(id);
  if (kind === 'ad') return adBody(id);
  if (kind === 'change') return changeBody(id);
  if (kind === 'src') return srcBody(id);
  if (kind === 'catalog') return catalogBody();
  if (kind === 'shortcuts') return shortcutsBody();
  if (kind === 'suggestions') return suggestionsBody();
  return '';
}
function postRender(kind, id) {
  if (kind === 'metric') drawMetricView(id);
  if (kind === 'ad') drawAdDays(id);
  if (kind === 'catalog') bindCatalog();
}

/* metric body */
function metricBody(id) {
  const m = MX[id]; if (!m) return `<p class="honest">This number is not in the sample.</p>`;
  const hourMode = !!S.sday;
  const isMer = id === 'store_mer';
  const val = hourMode ? m0(D.war.live.today.sales) : heroVal(m);
  const cmp = hourMode ? `<div class="cmpline">Today so far, through 12:02 PM · same hours ${dayLabel(addDays(S.sday, -7))} not stored, so no change is drawn</div>`
    : S.cmp === 'none' ? `<div class="cmpline">No compare period</div>` : `<div class="cmpline">vs <span class="num">${fv(m, m.pv)}</span> Nov 14 to 20 · ${deltaHTML(m, 't-delta').replace(/^<div class="t-delta([^"]*)">/, '<span class="t-delta$1" style="display:inline-flex">').replace(/<span>vs [^<]*<\/span>/, '').replace(/<\/div>$/, '</span>')}</div>`;
  const R = m.rungs;
  const merRungs = isMer && R ? `<div class="rungs">
      <div class="rung"><span class="rk">Sale days in it</span><span class="rv">${dayLabel(R.saleFrom)} to ${dayLabel(R.saleTo)}: <span class="num">${x2(R.saleMer)}</span> vs sale plan <span class="num">${x2(R.salePlan)}</span> (<span class="num">${R.saleMer >= R.salePlan ? '+' : MINUS}${Math.abs(R.saleMer - R.salePlan).toFixed(2)}</span>), break-even <span class="num">${x2(R.be)}</span></span></div>
      <div class="rung"><span class="rk">The other ${R.restN} days</span><span class="rv"><span class="num">${x2(R.restMer)}</span> vs Store MER goal <span class="num">${x2(R.goal)}</span> (<span class="num">${R.restMer >= R.goal ? '+' : MINUS}${Math.abs(R.restMer - R.goal).toFixed(2)}</span>)</span></div>
      <div class="rung ink3"><span class="rk">November plan</span><span class="rv"><span class="num">${m0(D.goals.sales)}</span> sales on <span class="num">${m0(D.goals.spend)}</span> spend implies <span class="num">${x2(R.planImplied)}</span>; it is not a set goal.</span></div></div>` : '';
  const goal = m.goal && !hourMode ? `${bullet(m.v, m.goal.v, m.unit === 'x' ? 5 : m.goal.v * 1.6, { label: m.goal.name })}<div class="t-goal">${m.goal.name} <span class="num">${fv(m, m.goal.v)}</span> · <span class="num">${gapTxt(m)}</span>${m.better === 'down' ? ' · lower is better' : ''}</div>${merRungs}` : (!hourMode && !m.goal ? `<div class="t-goal ink3">No goal set · <button class="btn quiet" style="height:auto;padding:0;text-decoration:underline" data-act="notmock" data-name="Set a goal">Set a goal</button></div>` : '');
  const dd = (now, then) => `${now >= then ? '+' : MINUS}${m0(Math.abs(now - then))} (${now >= then ? '+' : MINUS}${Math.abs((now - then) / then * 100).toFixed(1)}%)`;
  const dx = (now, then) => `${now >= then ? '+' : MINUS}${Math.abs(now - then).toFixed(2)} vs ${x2(then)}`;
  const formula = isMer ? `<div class="formula" role="group" aria-label="Formula, each part opens">
      <button class="part press" data-push="metric:store_sales"><span class="k">${mk('shopify', 12)}Store sales</span><span class="v">${m0(D.tot.sales)}</span><span class="d"><span class="num">${dd(D.tot.sales, 81200)}</span></span></button><span class="op">÷</span>
      <button class="part press" data-push="metric:ad_spend"><span class="k">${mk('meta', 12)}${mk('googleads', 12)}Ad spend</span><span class="v">${m0(D.tot.spend)}</span><span class="d"><span class="num">${dd(D.tot.spend, 22500)}</span> · incl. ${m0(D.tot.ad_expense)} by hand</span></button><span class="op">=</span>
      <span class="eq part"><span class="k">Store MER</span><span class="v">${x2(m.v)}</span><span class="d"><span class="num">${dx(m.v, m.pv)}</span></span></span></div>
      <p class="fact">Sales rose ${m0(D.tot.sales - 81200)} (+11.5%) and ad spend rose ${m0(D.tot.spend - 22500)} (+11.1%), so MER held at ${x2(m.v)}.</p>` : id === 'ncmer' ? `<div class="formula"><button class="part press" data-push="metric:store_sales"><span class="k">New customer sales</span><span class="v">${m0(D.tot.new_rev)}</span></button><span class="op">÷</span><button class="part press" data-push="metric:ad_spend"><span class="k">Ad spend</span><span class="v">${m0(D.tot.spend)}</span></button><span class="op">=</span><span class="eq part"><span class="k">New-customer MER</span><span class="v">${x2(m.v)}</span></span></div>`
    : id === 'cpnc' ? `<div class="formula"><button class="part press" data-push="metric:ad_spend"><span class="k">Ad spend</span><span class="v">${m0(D.tot.spend)}</span><span class="d"><span class="num">${dd(D.tot.spend, 22500)}</span></span></button><span class="op">÷</span><button class="part press" data-push="metric:new_customers"><span class="k">New customers</span><span class="v">${D.tot.new_orders}</span><span class="d"><span class="num">+${D.tot.new_orders - 560}</span> vs 560</span></button><span class="op">=</span><span class="eq part"><span class="k">Cost per new customer</span><span class="v">${m2(m.v)}</span><span class="d"><span class="num">${m.v <= m.pv ? MINUS : '+'}${m2(Math.abs(m.v - m.pv))}</span> vs ${m2(m.pv)}</span></span></div>`
    : id === 'aov' ? `<div class="formula"><button class="part press" data-push="metric:store_sales"><span class="k">${mk('shopify', 12)}Store sales</span><span class="v">${m0(D.tot.sales)}</span><span class="d"><span class="num">${dd(D.tot.sales, 81200)}</span></span></button><span class="op">÷</span><button class="part press" data-push="metric:orders"><span class="k">Orders</span><span class="v">${n0(D.tot.orders)}</span><span class="d"><span class="num">+${D.tot.orders - 951}</span> vs 951</span></button><span class="op">=</span><span class="eq part"><span class="k">AOV</span><span class="v">${m2(m.v)}</span><span class="d"><span class="num">+${m2(m.v - m.pv)}</span> vs ${m2(m.pv)}</span></span></div>`
    : id === 'meta_roas' ? `<div class="formula"><button class="part press" data-push="metric:meta_spend"><span class="k">${mk('meta', 12)}Credited sales</span><span class="v">${m0(D.meta.cur.revenue)}</span><span class="d"><span class="num">${dd(D.meta.cur.revenue, D.meta.prev.revenue)}</span></span></button><span class="op">÷</span><button class="part press" data-push="metric:meta_spend"><span class="k">${mk('meta', 12)}Meta spend</span><span class="v">${m0(D.meta.cur.spend)}</span><span class="d"><span class="num">${dd(D.meta.cur.spend, D.meta.prev.spend)}</span></span></button><span class="op">=</span><span class="eq part"><span class="k">Meta ROAS</span><span class="v">${x2(m.v)}</span><span class="d"><span class="num">${dx(m.v, m.pv)}</span></span></span></div>` : '';
  const def = isMer ? 'Store MER is store sales divided by all ad spend. Triple Whale shows it the other way round: 27.6% there is 3.62x here.' : `${m.def} Formula: ${m.formula}.`;
  const attr = m.noAttr ? `<span class="ctl" aria-disabled="true"><span class="tw-name">Triple Whale</span><span class="sub">· not used</span></span><span class="why">${m.name} does not use attribution</span>` : `<button class="ctl press" data-act="attrpop"><span class="tw-name">Triple Whale</span><span class="sub">· ${MODEL[S.model].name}</span>${ic('chevron-down', 'ti-12')}</button>`;
  const views = ['bars', 'comparison', 'breakdown', 'orders'];
  const vlab = { bars: hourMode ? 'Bars by hour' : 'Bars', comparison: 'Comparison', breakdown: 'Breakdown', orders: 'Orders' };
  return `<h2 class="m-title">${marksHTML(m.marks, 18)}${esc(hourMode ? `Store sales, ${dayLabel(S.sday)}` : m.name)}</h2>
    <div class="hero num">${val}</div>${cmp}${goal}${formula}<p class="defn">${esc(def)}</p>
    <div class="ctlrow"><button class="ctl press" data-act="datepop">${ic('calendar')}<b>${hourMode ? dayLabel(S.sday) : 'Last 7 days'}</b><span class="sub">${hourMode ? '' : '· Nov 21 to 27'}</span></button><button class="ctl press" data-act="cmppop"><span class="sub">${hourMode ? 'Same hours last week' : CMP_TXT[S.cmp]}</span></button>${attr}</div>
    <div class="views" role="tablist" aria-label="Views">${views.map((v, i) => `<button role="tab" id="vt-${v}" aria-selected="${S.sview === v}" aria-controls="vbody" data-view="${v}">${vlab[v]}<kbd>${i + 1}</kbd></button>`).join('')}</div>
    <div class="vbody" id="vbody" role="tabpanel" aria-labelledby="vt-${S.sview}">${viewBody(id)}</div>
    <div class="srcline">${mk('shopify', 12)} store sales and ${mk('meta', 12)}${mk('googleads', 12)} spend read 12:02 PM · typed costs from Brand settings</div>
    <div class="inchips"><span class="chip">${mk('amazon', 12)}Amazon <b>not in</b></span><span class="chip">Tax <b>out</b></span><span class="chip">Returns <b>subtracted</b></span><span class="chip">Shipping <b>in</b></span></div>
    <div class="foot"><button class="btn press" data-act="copylink">${ic('link')}Copy link</button><button class="btn press" data-act="csv">${ic('download')}Download CSV</button><button class="btn press" data-act="ask">${ic('message-question')}Ask about this number</button></div>
    ${S.suggest ? `<details style="margin-top:14px"><summary class="ink2" style="cursor:pointer;font:var(--t-cell)">${plural(2, 'suggestion touches', 'suggestions touch')} this number</summary><p class="defn">Open Suggestions in the scope bar to read them.</p></details>` : ''}`;
}
function viewBody(id) {
  const v = S.sview;
  if (v === 'bars' || v === 'comparison') return `<div id="mchart" class="chartbox" style="border:0;padding:0"></div>${v === 'comparison' ? cmpTable(id) : ''}`;
  if (v === 'breakdown') return breakdown(id);
  return ordersView(id);
}
function cmpTable(id) {
  const m = MX[id]; if (S.sday) return `<p class="honest">No hourly read for ${dayLabel(addDays(S.sday, -7))}, so there is nothing to compare hour by hour.</p>`;
  if (!m.prev) return `<p class="honest">The sample has no compare series for ${esc(m.name)}.</p>`;
  const rows = D.days.map((d, i) => ({ d, now: m.cur[i], then: m.prev[i] }));
  const maxG = Math.max(...rows.map(r => Math.abs(r.now - r.then)));
  const chg = r => m.unit === 'x' ? (r.now - r.then >= 0 ? '+' : MINUS) + Math.abs(r.now - r.then).toFixed(2) : ((r.now - r.then) / r.then * 100 >= 0 ? '+' : MINUS) + Math.abs((r.now - r.then) / r.then * 100).toFixed(1) + '%';
  return `<table class="tbl" style="margin-top:10px"><thead><tr><th>Date</th><th class="r">Now</th><th class="r">Then</th><th class="r">Change</th><th>Gap</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${shortDay(r.d)} <span class="ink3">vs ${shortDay(addDays(r.d, -7))}</span></td><td class="r">${fv(m, r.now)}</td><td class="r">${fv(m, r.then)}</td><td class="r">${chg(r)}</td><td><span class="sharebar"><i style="width:${Math.abs(r.now - r.then) / maxG * 100}%"></i></span></td></tr>`).join('')}
    <tr class="total"><td>Whole window</td><td class="r">${fv(m)}</td><td class="r">${fv(m, m.pv)}</td><td class="r">${chg({ now: m.v, then: m.pv })}</td><td class="ink3">= header</td></tr></tbody></table>
    <h3 class="subh">Changes in this window<span class="aside">3 days before and after</span></h3>${D.changes.map(changeRow).join('')}`;
}
function drawMetricView(id) {
  const box = $('#mchart'); if (!box) return;
  const m = MX[id];
  const W = Math.max(300, box.clientWidth || 500);
  if (S.sday) { box.innerHTML = hourChart(W); return; }
  if (S.sview === 'comparison') { box.innerHTML = lineCmp(m, W); return; }
  box.innerHTML = barsChart(m, W) + (m.ratio && id === 'store_mer' ? partPanels(W) : '') + (m.ratio ? `<p class="lane-note" style="margin-top:6px">${x2(m.v)} is the whole window: total sales / total spend, not the average of the days.</p>` : '');
}
function barsChart(m, W) {
  const n = m.cur.length, H = 160, top = 14, gx = 44, cw = (W - gx) / n;
  const all = m.cur.concat(m.prev || [], m.goal ? [m.goal.v] : []);
  const max = Math.max(...all) * 1.15, y = v => top + H - v / max * H, X = i => gx + i * cw + cw / 2;
  const tick = v => m.unit === 'x' ? v.toFixed(1) + 'x' : m.unit === '$c' ? '$' + v.toFixed(0) : m.unit === '%' ? p1(v) : m.unit === 'n' ? n0(v) : kc(v);
  let s = `<svg viewBox="0 0 ${W} ${H + 66}" style="height:${H + 66}px" role="img" aria-label="${esc(m.name)} by day">`;
  [0, max / 3, max * 2 / 3].forEach(v => { s += `<line x1="${gx}" x2="${W}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--rule);stroke-dasharray:1 3"/><text class="tk" x="${gx - 6}" y="${y(v) + 4}" text-anchor="end">${tick(v)}</text>`; });
  const iMax = m.cur.indexOf(Math.max(...m.cur)), iMin = m.cur.indexOf(Math.min(...m.cur));
  m.cur.forEach((v, i) => {
    const bw = cw * 0.5, x = X(i) - bw / 2;
    s += `<path d="M${x} ${y(0)}V${y(v) + 3}q0 -3 3 -3h${bw - 6}q3 0 3 3V${y(0)}z" style="fill:var(--series-ink)" data-tip="${shortDay(D.days[i])}: ${fv(m, v)}${m.prev ? ` · then ${fv(m, m.prev[i])}` : ''}"/>`;
    if (m.prev && S.cmp !== 'none') s += `<rect x="${x + 0.5}" y="${y(m.prev[i])}" width="${bw - 1}" height="${y(0) - y(m.prev[i])}" style="fill:none;stroke:var(--ink-3);stroke-width:1"/>`;
    if (i === iMax || i === iMin || i === n - 1) s += `<text class="tk" x="${X(i)}" y="${Math.min(y(v), m.prev ? y(m.prev[i]) : 1e9) - 4}" text-anchor="middle" style="fill:var(--ink)">${fv(m, v)}</text>`;
    s += `<text x="${X(i)}" y="${y(0) + 14}" text-anchor="middle">${shortDay(D.days[i])}</text>`;
  });
  s += `<line x1="${gx}" x2="${W}" y1="${y(0)}" y2="${y(0)}" style="stroke:var(--rule-strong)"/>`;
  if (m.goal && m.rungs) {
    const R = m.rungs, si = D.days.indexOf(R.saleFrom), sx = gx + si * cw;
    s += `<line x1="${gx}" x2="${sx}" y1="${y(R.goal)}" y2="${y(R.goal)}" style="stroke:var(--ink);stroke-dasharray:5 3"/><text class="halo2" x="${sx - 6}" y="${y(R.goal) - 4}" text-anchor="end" style="fill:var(--ink-2)">Store MER goal <tspan class="tk">${x2(R.goal)}</tspan></text>`;
    s += `<line x1="${sx}" x2="${sx}" y1="${y(R.goal)}" y2="${y(R.salePlan)}" style="stroke:var(--ink);stroke-dasharray:2 2"/><line x1="${sx}" x2="${W}" y1="${y(R.salePlan)}" y2="${y(R.salePlan)}" style="stroke:var(--ink);stroke-dasharray:5 3"/><text class="halo2" x="${W}" y="${y(R.salePlan) - 4}" text-anchor="end" style="fill:var(--ink-2)">Sale plan <tspan class="tk">${x2(R.salePlan)}</tspan></text>`;
    s += `<line x1="${sx}" x2="${W}" y1="${y(R.be)}" y2="${y(R.be)}" style="stroke:var(--ink-2);stroke-dasharray:1 2.5"/><text class="halo2" x="${W}" y="${y(R.be) + 13}" text-anchor="end" style="fill:var(--ink-2)">Break-even, sale plan <tspan class="tk">${x2(R.be)}</tspan></text>`;
  } else if (m.goal) s += `<line x1="${gx}" x2="${W}" y1="${y(m.goal.v)}" y2="${y(m.goal.v)}" style="stroke:var(--ink);stroke-dasharray:5 3"/><text class="halo2" x="${W}" y="${y(m.goal.v) - 4}" text-anchor="end" style="fill:var(--ink-2)">${m.goal.name} <tspan class="tk">${fv(m, m.goal.v)}</tspan></text>`;
  // change lane
  const ly = y(0) + 34;
  s += `<text class="lbl" x="0" y="${ly + 4}">Changes</text>`;
  D.changes.forEach(c => { const i = D.days.indexOf(c.event_time.slice(0, 10)); if (i < 0) return; const k = c.category === 'budget' ? 'up' : c.category === 'campaign_paused' ? 'off' : 'plus'; s += `<g data-tip="${shortDay(D.days[i])}: ${esc(c.object_name)} ${esc(c.summary)}">${PIN[k](X(i), ly)}</g>`; });
  s += `</svg><div class="legend"><span><span class="sw8" style="background:var(--series-ink)"></span>Nov 21 to 27</span>${m.prev && S.cmp !== 'none' ? `<span><span class="sw8" style="border:1px solid var(--ink-3)"></span>Nov 14 to 20, same weekday</span>` : ''}${m.goal ? `<span><span class="lg-dash" style="color:var(--ink)"></span>${m.rungs ? 'Goal rungs: Store MER goal, then sale plan on sale days' : m.goal.name}</span>` : ''}<span class="ink3">▲ budget up · ○ off · + launched</span></div>`;
  return s;
}
function partPanels(W) {
  const gx = 44, n = 7, cw = (W - gx) / n, X = i => gx + i * cw + cw / 2, H = 48;
  const panel = (label, vals, sum) => { const max = Math.max(...vals) * 1.1; let s = `<svg viewBox="0 0 ${W} ${H + 8}" style="height:${H + 8}px;margin-top:10px" role="img" aria-label="${label}"><text class="lbl" x="0" y="12">${label}</text><text x="0" y="26" style="fill:var(--ink-3)">${m0(sum)}</text>`; vals.forEach((v, i) => { const h = v / max * H; s += `<rect x="${X(i) - cw * 0.25}" y="${H - h + 4}" width="${cw * 0.5}" height="${h}" style="fill:var(--rule-strong)" data-tip="${shortDay(D.days[i])}: ${m0(v)}${label === 'Ad spend' && i === 6 ? ' (includes $400 typed)' : ''}"/>`; }); return s + `<line x1="${gx}" x2="${W}" y1="${H + 4}" y2="${H + 4}" style="stroke:var(--rule-strong)"/></svg>`; };
  return panel('Store sales', D.rows.map(r => r.sales), D.tot.sales) + panel('Ad spend', D.rows.map(r => r.spend), D.tot.spend);
}
function lineCmp(m, W) {
  if (!m.prev) return `<p class="honest">No compare series in the sample for ${esc(m.name)}.</p>`;
  const H = 150, top = 10, gx = 44, n = m.cur.length, X = i => gx + i * (W - gx - 10) / (n - 1);
  const all = m.cur.concat(m.prev), lo = Math.min(...all) * 0.95, hi = Math.max(...all) * 1.05, y = v => top + H - (v - lo) / (hi - lo) * H;
  let s = `<svg viewBox="0 0 ${W} ${H + 30}" style="height:${H + 30}px" role="img" aria-label="This period against the compare period">`;
  [lo, (lo + hi) / 2, hi].forEach(v => { s += `<line x1="${gx}" x2="${W}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--rule);stroke-dasharray:1 3"/><text class="tk" x="${gx - 6}" y="${y(v) + 4}" text-anchor="end">${m.unit === 'x' ? v.toFixed(2) : kc(v)}</text>`; });
  s += `<polyline points="${m.prev.map((v, i) => `${X(i)},${y(v)}`).join(' ')}" style="fill:none;stroke:var(--ink-3);stroke-width:1.5;stroke-dasharray:4 3"/>`;
  s += `<polyline points="${m.cur.map((v, i) => `${X(i)},${y(v)}`).join(' ')}" style="fill:none;stroke:var(--series-ink);stroke-width:2"/>`;
  s += `<text x="${X(n - 1)}" y="${y(m.cur[n - 1]) - 6}" text-anchor="end" style="fill:var(--ink)">Now ${fv(m, m.cur[n - 1])}</text><text x="${X(n - 1)}" y="${y(m.prev[n - 1]) + 14}" text-anchor="end">Then ${fv(m, m.prev[n - 1])}</text>`;
  D.days.forEach((d, i) => { s += `<text x="${X(i)}" y="${H + top + 16}" text-anchor="middle">${shortDay(d)}</text>`; });
  return s + '</svg>';
}
function hourChart(W) {
  const hrs = D.war.live.hours, gx = 44, H = 150, top = 16, cw = (W - gx) / 24, X = h => gx + h * cw, y = v => top + H - v / 1400 * H;
  const sel = S.srow ? +S.srow.split('-')[1] : null;
  let s = `<svg viewBox="0 0 ${W} ${H + 40}" style="height:${H + 40}px" role="img" aria-label="Store sales by hour">`;
  for (let h = 0; h < 24; h++) s += `<rect class="hcol" data-h="${h}" x="${X(h)}" y="${top}" width="${cw}" height="${H}" style="fill:${h === sel ? 'var(--band-2)' : 'transparent'}"/>`;
  [0, 700, 1400].forEach(v => { s += `<line x1="${gx}" x2="${W}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--rule);stroke-dasharray:1 3"/><text class="tk" x="${gx - 6}" y="${y(v) + 4}" text-anchor="end">${kc(v)}</text>`; });
  s += `<defs><pattern id="hatchi" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="5" style="fill:var(--series-ink)"/></pattern></defs>`;
  hrs.forEach((h, i) => { const part = i === hrs.length - 1; s += `<rect x="${X(h.hour) + 1}" y="${y(h.sales)}" width="${cw - 2}" height="${y(0) - y(h.sales)}" style="fill:${part ? 'url(#hatchi)' : 'var(--series-ink)'};${part ? 'stroke:var(--series-ink)' : ''}" data-tip="${hourLabel(h.hour)}: ${m0(h.sales)}"/>`; });
  [0, 3, 6, 9, 12, 15, 18, 21].forEach(h => { s += `<text class="tk" x="${X(h)}" y="${y(0) + 14}">${hourTick(h)}</text>`; });
  s += '</svg>';
  const h = sel != null ? hrs[sel] : null;
  return s + (h ? `<div class="ostrip"><div>Hour<b>${hourLabel(h.hour)}</b></div><div>Sales<b>${m0(h.sales)}</b></div><div>Spend<b>${m0(h.spend)}</b></div></div><p class="lane-note">Same geometry as the band on Home: hovering an hour there lights it here too.</p>` : '');
}
function breakdown(id) {
  const ph = isPhone();
  const tbl = (head, rows, total) => ph
    ? `<div class="tree-b">${rows.map(r => `<div class="bt-row ${r.lvl ? 'lvl1' : ''}"><span>${r.name}${r.share ? ` · <span class="num">${r.share}</span>` : ''}</span><span class="num">${r.now}</span><span class="l2"><span>then ${r.then}</span><span>${r.chg}</span></span></div>`).join('')}<div class="bt-row total"><span>${total.name}</span><span class="num">${total.now}</span><span class="l2"><span>then ${total.then}</span><span>${total.chg}</span></span></div></div>`
    : `<table class="tbl tree-b"><thead><tr>${head.map((h, i) => `<th class="${i ? 'r' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr class="${r.lvl ? 'lvl1' : ''}"><td>${r.name}</td><td class="r">${r.now}</td><td class="r">${r.shareBar || ''}${r.share || ''}</td><td class="r">${r.then}</td><td class="r">${r.chg}</td></tr>`).join('')}<tr class="total"><td>${total.name}</td><td class="r">${total.now}</td><td></td><td class="r">${total.then}</td><td class="r">${total.chg}</td></tr></tbody></table>`;
  const T = D.tot, mc = D.meta.cur, mp = D.meta.prev;
  const sb = v => `<span class="sharebar" style="margin-right:6px"><i style="width:${v * 100}%"></i></span>`;
  const spendTree = tbl(['Ad spend', 'Now', 'Share', 'Then', 'Change'], [
    { name: `${mk('meta', 12)} Meta`, now: m0(mc.spend), share: p1(mc.spend / T.spend), shareBar: sb(mc.spend / T.spend), then: m0(mp.spend), chg: '+' + m0(mc.spend - mp.spend) },
    { name: 'Sales campaigns', lvl: 1, now: m0(mc.sales_spend), then: m0(mp.sales_spend), chg: '+' + m0(mc.sales_spend - mp.sales_spend) },
    { name: 'Lead campaigns', lvl: 1, now: m0(mc.lead_spend), then: m0(mp.lead_spend), chg: '+' + m0(mc.lead_spend - mp.lead_spend) },
    { name: `${mk('googleads', 12)} Google`, now: m0(T.google_spend), share: p1(T.google_spend / T.spend), shareBar: sb(T.google_spend / T.spend), then: m0(4400), chg: '+' + m0(400) },
    { name: 'Extra ad costs (added by hand)', now: m0(T.ad_expense), share: p1(T.ad_expense / T.spend), shareBar: sb(T.ad_expense / T.spend), then: m0(0), chg: '+' + m0(400) },
  ], { name: `Total = header <span class="okmark">${ic('circle-check', 'ti-12')}</span>`, now: m0(T.spend), then: m0(22500), chg: '+' + m0(2500) });
  const c = D.store.cur, p = D.store.prev;
  const ladder = tbl(['Store sales', 'Now', '', 'Then', 'Change'], [
    { name: 'Gross', now: m0(c.gross), then: m0(p.gross), chg: '+' + m0(c.gross - p.gross) },
    { name: 'Discounts', now: m0(-c.discounts), then: m0(-p.discounts), chg: m0(-(c.discounts - p.discounts)) },
    { name: 'Returns', now: m0(-c.returns), then: m0(-p.returns), chg: m0(-(c.returns - p.returns)) },
    { name: 'Shipping', now: '+' + m0(c.shipping), then: '+' + m0(p.shipping), chg: '+' + m0(c.shipping - p.shipping) },
  ], { name: `= Store sales <span class="okmark">${ic('circle-check', 'ti-12')}</span>`, now: m0(c.revenue), then: m0(p.revenue), chg: '+' + m0(c.revenue - p.revenue) });
  const taxes = `<p class="defn">Taxes (not in total): <span class="num">${m0(c.taxes)}</span> now, <span class="num">${m0(p.taxes)}</span> then.</p>`;
  const channels = `<h3 class="subh">By channel</h3><div class="chips-ch"><span class="chip">${mk('shopify', 12)}Website <b class="num">${m0(c.revenue)}</b> · In total</span><span class="chip">${mk('amazon', 12)}Amazon <b class="num">${m0(c.amazon.sales)}</b> (${c.amazon.orders} orders) · Not in total</span><span class="chip">${mk('tiktok', 12)}TikTok Shop · Not connected</span></div>`;
  const ncv = `<h3 class="subh">New customers</h3><p class="defn">New-customer MER <span class="num">${m0(T.new_rev)}</span> / <span class="num">${m0(T.spend)}</span> = <span class="num">${x2(T.amer)}</span> vs November plan <span class="num">${x2(D.goals.amer)}</span> (email first orders included). Cost per new customer <span class="num">${m0(T.spend)}</span> / <span class="num">${T.new_orders}</span> = <span class="num">${m2(T.cac)}</span>.</p>`;
  if (id === 'store_mer') return `<h3 class="subh" style="margin-top:0">Ad spend</h3>${spendTree}<h3 class="subh">Store sales</h3>${ladder}${taxes}${channels}${ncv}`;
  if (id === 'store_sales' || id === 'aov') return S.sday ? `<table class="tbl"><thead><tr><th>Hour</th><th class="r">Sales</th><th class="r">Orders</th></tr></thead><tbody>${D.war.live.hours.map(h => `<tr><td>${hourLabel(h.hour)}</td><td class="r">${m0(h.sales)}</td><td class="r">${h.orders}</td></tr>`).join('')}<tr class="total"><td>So far</td><td class="r">${m0(D.war.live.today.sales)}</td><td class="r">${D.war.live.today.orders}</td></tr></tbody></table>` : `${ladder}${taxes}${channels}`;
  if (id === 'ad_spend' || id === 'cpnc' || id === 'meta_spend') return spendTree;
  if (id === 'new_customers' || id === 'ncmer') return `${tbl(['New customers by source', 'Now', 'Share', 'Then', 'Change'], [
    { name: `${mk('meta', 12)} Meta`, now: '330', share: p1(330 / 628), then: NONE, chg: NONE }, { name: `${mk('googleads', 12)} Google`, now: '96', share: p1(96 / 628), then: NONE, chg: NONE },
    { name: 'Email and SMS', now: '18', share: p1(18 / 628), then: NONE, chg: NONE }, { name: 'Direct, organic, not credited', now: '184', share: p1(184 / 628), then: NONE, chg: NONE }],
    { name: 'Total = header', now: '628', then: '560', chg: '+68' })}${ncv}`;
  if (id === 'orders') return tbl(['Orders', 'Now', 'Share', 'Then', 'Change'], [{ name: 'New', now: n0(c.new_orders), share: p1(c.new_orders / c.orders), then: n0(p.new_orders), chg: '+' + (c.new_orders - p.new_orders) }, { name: 'Returning', now: n0(c.returning_orders), share: p1(c.returning_orders / c.orders), then: n0(p.returning_orders), chg: '+' + (c.returning_orders - p.returning_orders) }], { name: 'Total = header', now: n0(c.orders), then: n0(p.orders), chg: '+' + (c.orders - p.orders) });
  return `<p class="honest">A breakdown for ${esc(MX[id].name)} arrives with its source read. The total above is the one the tile shows.</p>`;
}
function ordersView(id) {
  const c = D.store.cur;
  return `<div class="ostrip"><div>Orders<b>${n0(c.orders)}</b></div><div>Sum<b>${m0(c.revenue)}</b>= header</div><div>New / returning<b>${c.new_orders} / ${c.returning_orders}</b><span class="nvr"><span style="flex:${c.new_orders};background:var(--series-ink)"></span><span style="flex:${c.returning_orders};background:var(--rule-strong)"></span></span></div></div>
    <p class="honest">Orders behind store sales are not listed yet. They arrive with the Shopify orders read.</p>`;
}

/* ad body */
function adBody(id) {
  const a = D.ads.find(x => x.id === id); if (!a) return '';
  const s = a.set, cre = a.cre, roas = a.revenue / a.spend, cps = a.spend / a.purchases, sroas = s.revenue / s.spend, scps = s.spend / s.purchases;
  const share = a.spend / s.spend;
  const list = stepList('ad', id);
  const nb = i => D.ads[i] ? `<div class="cimg" aria-hidden="true">${creativeSVG(D.ads[i].id)}</div>` : '<div></div>';
  const media = `<div class="media" id="adMedia"><div class="pager" style="position:relative;overflow:hidden"><div class="track" id="adTrack">${nb(list.i - 1)}<div class="cimg">${creativeSVG(a.id)}<span class="stag">Sample</span>${a.media_type === 'video' ? `<span class="vid">${ic('player-play', 'ti-12')}${VID_LEN[a.id]}</span>` : ''}</div>${nb(list.i + 1)}</div></div>
    <p class="defn" style="margin-top:8px">${a.media_type === 'video' ? 'Video' : a.media_type === 'carousel' ? 'Carousel' : 'Image'}${cre.angle ? ` · ${esc(cre.angle)}` : ''}${cre.tags?.hook ? ` · Hook: ${esc(cre.tags.hook)}` : ''}</p>
    <a class="btn quiet" href="#" data-act="extern">${ic('external-link')}Open in Ads Manager</a></div>`;
  const k = (l, v, sub, warn) => `<div><div class="k">${l}</div><div class="v">${v}${warn ? ` <span class="warnic">${ic('alert-triangle', 'ti-12')}</span>` : ''}</div><div class="s">${sub}</div></div>`;
  const fun = [['Impressions', a.impressions], ['Clicks', a.clicks], ['Add to cart', a.atc], ['Checkouts', a.checkouts], ['Purchases', a.purchases]];
  const orders = D.orders.filter(o => o.ads.includes(a.id));
  const shown = orders.slice(0, 24);
  const days = orders.map(o => Math.round((dt(o.date) - dt(o.click_date)) / 864e5));
  const hist = [0, 1, 2, 3].map(dd => days.filter(x => dd === 3 ? x >= 3 : x === dd).length);
  const newN = orders.filter(o => o.new).length;
  return `<div class="adwide"><div>${media}</div><div>
    <h2 class="m-title" style="flex-wrap:wrap">${STATUS_TAG(a)}<span translate="no">${esc(a.name)}</span></h2>
    <p class="defn" translate="no">${esc(a.cmp.name)} › ${esc(s.name)}</p>
    <div class="ctlrow"><span class="ctl"><b>Nov 21 to 27</b><span class="sub">· vs prior 7 days · Triple Whale last click</span></span></div>
    <div class="setstrip" style="margin-top:12px"><div class="t-label">Ad set first: <span translate="no">${esc(s.name)}</span></div>
      <div class="t-goal">This ad took <span class="num">${p1(share)}</span> of the set's spend. Set: <span class="num">${m0(s.spend)}</span> · <span class="num">${x2(sroas)}</span> · <span class="num">${m2(scps)}</span> per sale</div>
      <div class="bar"><i style="width:${share * 100}%"></i><span class="anc" style="left:70%" data-tip="Anchor line: an ad over 70% of its set's spend is usually the set's opener"></span></div><div class="lane-note" style="margin-top:4px">Dashed line: 70% anchor share</div></div>
    <div class="k6">${k('Spend', m0(a.spend), `Set ${m0(s.spend)}`)}${k('Credited sales', m0(a.revenue), `Meta says ${m0(a.platform_revenue)}`)}${k('ROAS', x2(roas), `Set ${x2(sroas)} · Meta goal 2.20x`, roas < 2.2)}
      ${k('Cost per sale', m2(cps), `Set ${m2(scps)} · Goal CPA $35`, cps > 35)}${k('Purchases', n0(a.purchases), `Meta says ${n0(a.platform_purchases)}`)}${k('CTR', p2(a.ctr), `Set ${p2(s.ctr)}`)}</div>
    <h3 class="subh">Funnel</h3><div class="funnel">${fun.map((f, i) => `<div><div class="k">${f[0]}</div><div class="v">${n0(f[1])}</div><div class="rt">${i ? p1(f[1] / fun[i - 1][1]) + ' of prev' : ' '}</div><div class="bar" style="width:${Math.max(4, f[1] / fun[i ? 1 : 0][1] * 100)}%"></div></div>`).join('')}</div>
    ${cre.fc_rev ? `<p class="defn" style="margin-top:8px">First click ${m0(cre.fc_rev)} / last click ${m0(cre.lc_rev)}: a <b>${cre.fc_rev / cre.lc_rev < 0.9 ? 'Closer' : 'Opener'}</b>. It finishes more sales than it starts.</p>` : ''}
    <h3 class="subh">By day<span class="aside">${D.adDays.ad === a.id ? 'from the ad day read' : "spread from the account's days"}</span></h3><div id="adDays" class="chartbox" style="border:0;padding:0"></div>
    <h3 class="subh">Orders<span class="aside">${orders.length ? `${plural(orders.length, 'order', 'orders')} · ${m0(orders.reduce((x, o) => x + o.total, 0))} = credited` : ''}</span></h3>
    ${orders.length ? `<div class="ostrip"><div>Orders<b>${orders.length}</b></div><div>New / returning<b>${newN} / ${orders.length - newN}</b><span class="nvr"><span style="flex:${newN};background:var(--series-ink)"></span><span style="flex:${orders.length - newN};background:var(--rule-strong)"></span></span></div><div>Days to order<span style="display:flex;gap:3px;align-items:flex-end;height:22px;margin-top:4px">${hist.map((h, i) => `<span style="width:18px;height:${Math.max(2, h / Math.max(...hist) * 22)}px;background:var(--series-ink)" data-tip="${i === 3 ? '3+ days' : i + ' days'}: ${h}"></span>`).join('')}</span></div></div>
    <table class="tbl"><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th class="r">Total</th><th>Click date</th><th class="r">Days to order</th></tr></thead><tbody>${shown.map((o, i) => `<tr class="${Math.floor(i / 3) % 2 ? 'gb' : ''}"><td class="mono">${o.order_id}</td><td>${shortDay(o.date)}</td><td>${o.new ? 'New' : 'Returning'}</td><td class="r">${m2(o.total)}</td><td>${shortDay(o.click_date)}</td><td class="r">${Math.round((dt(o.date) - dt(o.click_date)) / 864e5)}</td></tr>`).join('')}</tbody></table>
    <p class="defn">Showing the ${shown.length} newest of ${orders.length}. No names, emails or addresses for anyone.</p>` : `<p class="honest">Orders for this ad are not in the sample read.</p>`}
    <div class="actions" id="adActions"><h3>Actions</h3><p class="defn">Writes re-read the live value first, then log to Changes with Undo.</p>
      <div class="row"><button class="btn press" data-act="writeoff" data-id="${a.id}">Turn off this ad</button><button class="btn press" data-act="writebudget" data-id="${a.cmp.id}">Edit budget (campaign level, ${m0(a.cmp.budget)}/day)</button></div><div id="confirmRow"></div></div>
  </div></div>`;
}
function drawAdDays(id) {
  const box = $('#adDays'); if (!box) return;
  const a = D.ads.find(x => x.id === id);
  const days = D.adDays.ad === id ? D.adDays.days : D.meta.series.map(d => ({ date: d.date, spend: a.spend * d.spend / D.meta.cur.spend, revenue: a.revenue * d.revenue / D.meta.cur.revenue }));
  const W = Math.max(300, box.clientWidth), H = 110, gx = 44, n = days.length, cw = (W - gx) / n, X = i => gx + i * cw + cw / 2;
  const max = Math.max(...days.map(d => d.revenue)) * 1.15, y = v => 8 + H - v / max * H;
  let s = `<svg viewBox="0 0 ${W} ${H + 30}" style="height:${H + 30}px" role="img" aria-label="Spend and credited sales by day">`;
  [0, max / 2].forEach(v => { s += `<line x1="${gx}" x2="${W}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--rule);stroke-dasharray:1 3"/><text x="${gx - 6}" y="${y(v) + 4}" text-anchor="end">${kc(v)}</text>`; });
  days.forEach((d, i) => { s += `<rect x="${X(i) - cw * .18}" y="${y(d.spend)}" width="${cw * .36}" height="${y(0) - y(d.spend)}" style="fill:var(--rule-strong)" data-tip="${shortDay(d.date)}: spend ${m0(d.spend)}, credited ${m0(d.revenue)}"/><text x="${X(i)}" y="${H + 24}" text-anchor="middle">${shortDay(d.date)}</text>`; });
  s += `<polyline points="${days.map((d, i) => `${X(i)},${y(d.revenue)}`).join(' ')}" style="fill:none;stroke:var(--s-meta);stroke-width:2"/>`;
  box.innerHTML = s + `</svg><div class="legend"><span><span class="lg-line" style="color:var(--s-meta)"></span>Credited sales</span><span><span class="sw8" style="background:var(--rule-strong)"></span>Spend</span></div>`;
}
function changeBody(id) {
  const c = D.changes.find(x => x.id === id); if (!c) return '';
  return `<h2 class="m-title" translate="no">${esc(c.object_name)}</h2><p class="fact">${esc(c.summary)}</p>${c.reason ? `<p class="defn">Why: "${esc(c.reason)}"</p>` : ''}
    <table class="tbl" style="margin-top:12px"><tbody><tr><td>When</td><td class="r">${dayLabel(c.event_time.slice(0, 10))}</td></tr><tr><td>Who</td><td class="r" style="font-family:var(--sans)">${esc(c.actor)}</td></tr><tr><td>Since</td><td class="r" style="font-family:var(--sans)">Too soon to read</td></tr>${c.echo ? `<tr><td>Meta's echo</td><td class="r" style="font-family:var(--sans)">folded into this row</td></tr>` : ''}</tbody></table>
    <div class="actions"><h3>Actions</h3><p class="defn">Undo re-reads the live value, then writes the old one back.</p><div class="row"><button class="btn press" data-act="writeundo" data-id="${c.id}">${ic('arrow-back-up')}Undo this change</button></div><div id="confirmRow"></div></div>`;
}
function srcBody(id) {
  const name = { shopify: 'Shopify', meta: 'Meta', google: 'Google', klaviyo: 'Klaviyo' }[id];
  const feeds = { shopify: 'Store sales, orders, AOV, new vs returning orders', meta: 'Meta spend and delivery', google: 'Google spend', klaviyo: 'Email and SMS credited sales' }[id];
  return `<h2 class="m-title">${id === 'klaviyo' ? '' : mk(id === 'google' ? 'googleads' : id, 18)}${name}</h2><table class="tbl" style="margin-top:12px"><tbody><tr><td>State</td><td class="r" style="font-family:var(--sans)"><span class="dot" style="display:inline-block;margin-right:6px"></span>Live</td></tr><tr><td>Read</td><td class="r">12:02 PM CT</td></tr><tr><td>Feeds</td><td class="r" style="font-family:var(--sans);white-space:normal">${feeds}</td></tr></tbody></table>
    <div class="actions"><h3>Actions</h3><div class="row"><button class="btn press" data-act="notmock" data-name="Reconnect">Reconnect</button></div></div>`;
}
function shortcutsBody() {
  const rows = [['G then H / A / C / S / U / P / R / X', 'Go to Home, Ads, Creative, Store, Customers, Plan, Reports, Changes'], ['[ and ]', 'Previous / next day on the band'], ['T', 'Band to today'], ['J / K or ↓ / ↑', 'Move through rows; the inspector steps through its list'], ['Enter', 'Open the focused row or number'], ['1 2 3 4', 'Bars, Comparison, Breakdown, Orders'], ['E', 'Edit layout (Home)'], ['Ctrl K or /', 'Search or jump'], ['Esc', 'Close the top layer only']];
  return `<h2 class="m-title">Shortcuts</h2><table class="tbl" style="margin-top:12px"><tbody>${rows.map(r => `<tr><td><kbd>${r[0]}</kbd></td><td style="white-space:normal">${r[1]}</td></tr>`).join('')}</tbody></table>`;
}
function suggestionsBody() {
  const by = {};
  D.sugg.forEach(r => { (by[r.adset || r.campaign] = by[r.adset || r.campaign] || []).push(r); });
  const word = { cut: 'Cut', raise: 'Scale', trim: 'Trim', refresh: 'Refresh', wait: 'Wait 2 days' };
  return `<h2 class="m-title">Suggestions</h2><p class="defn">Optional layer. Each one carries its own judged window. Nothing changes until someone with edit rights acts.</p>
    ${Object.entries(by).map(([k, rows]) => `<h3 class="subh" translate="no">${esc(k)}</h3>${rows.map(r => `<div class="chg" style="grid-template-columns:auto 1fr"><span class="stag2">${word[r.kind] || r.kind}</span><span><b translate="no">${esc(r.card.object)}</b><br><span class="ink2">${esc(r.card.because)}</span></span></div>`).join('')}`).join('')}`;
}
function catalogBody() {
  const groups = [['shopify', 'Shopify', ['store_sales', 'orders', 'aov', 'new_customers', 'sessions', 'conversion']], ['meta', 'Meta', ['meta_spend', 'meta_roas']], ['googleads', 'Google', ['google_spend']], ['amazon', 'Amazon', ['amazon']], [null, 'Worked out here', ['store_mer', 'ncmer', 'cpnc', 'ad_spend']]];
  const opts = Object.entries(MX).map(([k, m]) => `<option value="${k}">${m.name}</option>`).join('');
  return `<h2 class="m-title">Add tile</h2><label class="search" style="width:100%;margin-top:12px">${ic('search')}<input id="catSearch" placeholder="Search metrics…" aria-label="Search metrics"></label>
    <div id="catList">${groups.map(([slug, name, ids]) => `<div class="cat-grp"><div class="cat-g">${slug ? mk(slug, 12) : ''}${name}</div><div class="cat-grid">${ids.map(k => `<div class="tile sz-S static" data-cat="${k}" data-name="${MX[k].name.toLowerCase()}">${metricTile(k, 'S')}<button class="btn addb press" data-addtile="${k}">${ic('plus')}Add</button></div>`).join('')}</div></div>`).join('')}</div>
    <p class="honest" id="catEmpty" hidden></p>
    <h3 class="subh">Custom formula</h3><div class="formulabuilder"><div class="row"><select id="fA" aria-label="First metric">${opts}</select><select id="fOp" aria-label="Operator"><option>+</option><option>−</option><option>×</option><option selected>÷</option></select><select id="fB" aria-label="Second metric">${opts}</select></div>
      <div class="row"><input id="fName" placeholder="Name it…" aria-label="Tile name" value="Sales per new customer"><select id="fFmt" aria-label="Format"><option value="$c">Money</option><option value="x">Ratio</option><option value="n">Number</option></select></div>
      <div class="row"><span class="ink2">Preview with real numbers:</span><b class="num" id="fPrev"></b></div><div class="row"><button class="btn primary press" data-act="addcustom">Add custom tile</button></div></div>`;
}
function bindCatalog() {
  const a = $('#fA'), b = $('#fB'); if (!a) return;
  a.value = 'store_sales'; b.value = 'new_customers'; $('#fFmt').value = '$c';
  const prev = () => { const A = MX[a.value].v, B = MX[b.value].v, op = $('#fOp').value; const v = op === '+' ? A + B : op === '×' ? A * B : op === '÷' ? A / B : A - B; const f = $('#fFmt').value; $('#fPrev').textContent = f === '$c' ? m2(v) : f === 'x' ? x2(v) : n0(v); return v; };
  ['fA', 'fB', 'fOp', 'fFmt'].forEach(i => $('#' + i).addEventListener('change', prev)); prev();
  $('#catSearch').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase(); let n = 0;
    $$('[data-cat]').forEach(t => { const hit = !q || t.dataset.name.includes(q); t.hidden = !hit; n += hit; });
    $$('.cat-grp').forEach(g => { g.hidden = !$$('[data-cat]', g).some(t => !t.hidden); });
    const em = $('#catEmpty'); em.hidden = n > 0; em.innerHTML = `No metric named "${esc(q)}". <a href="#fName">Make a custom formula</a>.`;
  });
  bindCatalog.prev = prev;
}

/* writes (sample only: nothing leaves the page) */
function confirmWrite(kind, id) {
  const row = $('#confirmRow'); if (!row) return;
  const a = D.ads.find(x => x.id === id), c = D.cmps[id], ch = D.changes.find(x => x.id === id);
  const what = kind === 'off' ? `Turn off ${a.name}` : kind === 'budget' ? `Set ${c.name} budget` : `Undo: ${ch.object_name} ${ch.summary}`;
  const live = kind === 'off' ? 'Live value: Active · read just now' : kind === 'budget' ? `Live value: ${m0(c.budget)}/day · read just now` : 'Live value matches the change · read just now';
  row.innerHTML = `<div class="confirm"><span>${esc(what)}?</span><span class="ink2">${live}</span>${kind === 'budget' ? `<label class="search" style="width:120px"><span>$</span><input id="newBudget" value="${c.budget + 300}" inputmode="numeric" aria-label="New daily budget"></label>` : ''}<span style="flex:1"></span><button class="btn quiet press" data-act="cancelwrite">Cancel</button><button class="btn primary press" data-act="dowrite" data-kind="${kind}" data-id="${id}">Confirm change</button></div>`;
  row.querySelector('[data-act="dowrite"]').focus();
}
function doWrite(kind, id) {
  const a = D.ads.find(x => x.id === id), c = D.cmps[id], ch = D.changes.find(x => x.id === id);
  let rec;
  if (kind === 'off') rec = { object_id: id, object_name: a.name, summary: 'Ad turned off', category: 'campaign_paused' };
  if (kind === 'budget') { const nb = +($('#newBudget')?.value || c.budget); rec = { object_id: id, object_name: c.name, summary: `${m0(c.budget)}/day to ${m0(nb)}/day`, category: 'budget' }; }
  if (kind === 'undo') rec = { object_id: ch.object_id, object_name: ch.object_name, summary: `Undid: ${ch.summary}`, category: ch.category };
  const row = { ...rec, id: 'sample_' + Date.now(), act_id: 'brand_northlake_golf', event_time: '2026-11-28T18:05:00Z', actor: D.me.name, reason: null, sample: true };
  D.changes.unshift(row);
  $('#confirmRow').innerHTML = `<p class="defn">${ic('circle-check', 'ti-12')} Logged to Changes as a sample change. Nothing was sent to Meta.</p>`;
  if (S.page === 'home') renderGrid();
  toast(`${rec.object_name}: ${rec.summary}`, () => { D.changes = D.changes.filter(x => x !== row); if (S.page === 'home') renderGrid(); toast('Undone. Changes is back as it was.'); });
}

/* ---------- phone sheet ---------- */
let sheetPos = 'closed', sheetY = 0;
function sheetGeom() { const el = insp(); const Hs = el.getBoundingClientRect().height || innerHeight - 12; const vh = innerHeight; return { Hs, det: { peek: Hs - vh * 0.32, half: Hs - vh * 0.62, full: 0, closed: Hs + 20 } }; }
function sheetSet(y, anim, ms = 500, ease = 'var(--ease-drawer)') {
  const el = insp(); const sc = $('.scrim'); const g = sheetGeom();
  sheetY = y;
  const vis = g.Hs - y, half = innerHeight * 0.62;
  const op = clamp(vis / half, 0, 1) * 0.4 / 0.24;
  if (anim && !RM()) { el.style.transition = `transform ${ms}ms ${ease}`; if (sc) sc.style.transition = `opacity ${ms}ms ${ease}`; }
  else if (anim && RM()) { el.style.transition = 'opacity 120ms linear'; if (sc) sc.style.transition = 'opacity 120ms linear'; }
  else { el.style.transition = 'none'; if (sc) sc.style.transition = 'none'; }
  el.style.transform = `translateY(${y}px)`;
  if (sc) sc.style.opacity = String(Math.min(1, op));
}
function sheetTo(pos, anim, done) {
  const g = sheetGeom(); sheetPos = pos;
  if (anim === 'open' && !RM()) { sheetSet(g.det.closed, false); insp().getBoundingClientRect(); }
  sheetSet(g.det[pos], !!anim, anim === 'button' ? 350 : 500);
  if (done) setTimeout(done, anim && !RM() ? 360 : 0);
}
function bindSheetDrag() {
  const el = insp(); if (el._drag) return; el._drag = true;
  let st = null;
  const begin = (y, t) => { st = { y0: y, base: sheetY, pts: [[y, t]] }; };
  const move = (y, t) => {
    if (!st) return; st.pts.push([y, t]); if (st.pts.length > 5) st.pts.shift();
    let ny = st.base + (y - st.y0);
    if (ny < 0) ny = ny * 0.2;
    sheetSet(ny, false);
  };
  const end = () => {
    if (!st) return; const p = st.pts; const a = p[0], b = p[p.length - 1];
    const v = (b[0] - a[0]) / Math.max(1, b[1] - a[1]);
    const g = sheetGeom(); const proj = sheetY + v * 200;
    const peekVis = g.Hs - g.det.peek;
    st = null;
    if ((v > 0.5 && sheetPos !== 'full') || (g.Hs - proj) < peekVis * 0.6) { closeSheetPhone(); return; }
    if (v > 0.5 && sheetPos === 'full') { sheetTo('half', true); return; }
    const opts = ['peek', 'half', 'full'].map(k => [k, Math.abs(g.det[k] - proj)]).sort((x, y) => x[1] - y[1]);
    sheetTo(opts[0][0], true);
  };
  el.addEventListener('pointerdown', e => {
    if (!isPhone() || !e.target.closest('[data-drag]') || e.target.closest('button')) return;
    cap(el, e.pointerId); begin(e.clientY, e.timeStamp);
    const mv = ev => move(ev.clientY, ev.timeStamp);
    const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); end(); };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
  /* content: drag the sheet down only when scrolled to the top */
  let tStart = null;
  el.addEventListener('touchstart', e => { const body = $('#inspBody'); if (!isPhone() || !body || !body.contains(e.target) || e.target.closest('#adMedia')) return; tStart = { y: e.touches[0].clientY, top: body.scrollTop, on: false }; }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (!tStart) return; const body = $('#inspBody'); const dy = e.touches[0].clientY - tStart.y;
    if (!tStart.on && tStart.top <= 0 && body.scrollTop <= 0 && dy > 6) { tStart.on = true; begin(e.touches[0].clientY, e.timeStamp); }
    if (tStart.on) { e.preventDefault(); move(e.touches[0].clientY, e.timeStamp); }
  }, { passive: false });
  el.addEventListener('touchend', () => { if (tStart?.on) end(); tStart = null; });
}
function closeSheetPhone() {
  S.sheet = []; writeHash();
  sheetTo('closed', true, () => { const el = insp(); el.hidden = true; el.innerHTML = ''; removeScrim(); });
}
/* ad paging on the phone: swipe the media */
function bindAdPaging() {
  document.addEventListener('pointerdown', e => {
    const media = e.target.closest('#adMedia'); if (!media || !isPhone()) return;
    const track = $('#adTrack'); const W = media.clientWidth; let sx = e.clientX, sy = e.clientY, on = false, pts = [[e.clientX, e.timeStamp]];
    const mv = ev => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!on && Math.abs(dy) > 8) { cleanup(); return; }
      if (!on && Math.abs(dx) > 8) { on = true; cap(media, ev.pointerId); }
      if (!on) return;
      pts.push([ev.clientX, ev.timeStamp]); if (pts.length > 5) pts.shift();
      const l = stepList('ad', S.sheet[S.sheet.length - 1].split(':')[1]);
      let x = dx; if ((dx > 0 && l.i === 0) || (dx < 0 && l.i === l.n - 1)) x = dx * 0.2;
      track.style.transition = 'none'; track.style.transform = `translateX(${x}px)`;
    };
    const up = ev => {
      cleanup(); if (!on) return;
      const dx = ev.clientX - sx; const a = pts[0], b = pts[pts.length - 1]; const v = (b[0] - a[0]) / Math.max(1, b[1] - a[1]);
      const l = stepList('ad', S.sheet[S.sheet.length - 1].split(':')[1]);
      const dir = (Math.abs(dx) > W * 0.3 || Math.abs(v) > 0.5) ? (dx < 0 ? 1 : -1) : 0;
      const ok = dir && l.i + dir >= 0 && l.i + dir < l.n;
      track.style.transition = RM() ? 'none' : 'transform 400ms var(--ease-spring-page)';
      track.style.transform = ok ? `translateX(${-dir * 100}%)` : 'translateX(0)';
      if (ok) setTimeout(() => stepSheet(dir, true), RM() ? 0 : 380);
    };
    const cleanup = () => { media.removeEventListener('pointermove', mv); media.removeEventListener('pointerup', up); media.removeEventListener('pointercancel', up); };
    media.addEventListener('pointermove', mv); media.addEventListener('pointerup', up); media.addEventListener('pointercancel', up);
  });
}
function addScrim() {
  if ($('.scrim')) return; const s = document.createElement('div'); s.className = 'scrim'; s.addEventListener('click', () => closeTop()); document.body.appendChild(s);
  if (!isPhone()) { s.getBoundingClientRect(); s.classList.add('on'); }
}
function fadeScrim() { const s = $('.scrim'); if (s) { s.classList.remove('on'); s.style.opacity = '0'; } }
function removeScrim() { $('.scrim')?.remove(); }

/* divider resize */
function bindDivider() {
  const dv = $('#divider'); if (!dv) return;
  dv.addEventListener('pointerdown', e => {
    cap(dv, e.pointerId); const x0 = e.clientX, w0 = inspW;
    const mv = ev => { inspW = clamp(w0 - (ev.clientX - x0), 400, 720); insp().style.setProperty('--insp-w', inspW + 'px'); };
    const up = () => { dv.removeEventListener('pointermove', mv); dv.removeEventListener('pointerup', up); store.set('inspW', inspW); if (S.page === 'home') renderGrid(); redrawCharts(); };
    dv.addEventListener('pointermove', mv); dv.addEventListener('pointerup', up);
  });
  dv.addEventListener('dblclick', () => { inspW = 560; insp().style.setProperty('--insp-w', '560px'); store.set('inspW', 560); renderGrid(); redrawCharts(); });
  dv.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { inspW = clamp(inspW + (e.key === 'ArrowLeft' ? 24 : -24), 400, 720); insp().style.setProperty('--insp-w', inspW + 'px'); renderGrid(); } });
}
function redrawCharts() { const top = S.sheet[S.sheet.length - 1]; if (top) { const [k, id] = top.split(':'); postRender(k, id); } drawBand(); drawMetaChart(); }

/* ---------- popovers ---------- */
let pop = null;
function openPop(trigger, html, { origin = 'top left', align = 'left', onClick, keyboard, cls = '' } = {}) {
  closePop(true);
  const p = document.createElement('div'); p.className = 'pop ' + cls; p.setAttribute('role', 'dialog'); p.innerHTML = html;
  document.body.appendChild(p);
  const r = trigger.getBoundingClientRect(), pw = p.offsetWidth;
  let left = align === 'right' ? r.right - pw : r.left; left = clamp(left, 8, innerWidth - pw - 8);
  let top = r.bottom + 6; if (top + p.offsetHeight > innerHeight - 8) top = Math.max(8, r.top - p.offsetHeight - 6);
  Object.assign(p.style, { left: left + 'px', top: top + 'px' }); p.style.setProperty('--origin', origin);
  if (!keyboard && !RM()) { p.classList.add('anim'); p.getBoundingClientRect(); p.classList.add('in'); }
  const close = () => closePop();
  p.addEventListener('click', e => onClick && onClick(e, close));
  pop = { el: p, trigger };
  trigger.setAttribute('aria-expanded', 'true');
  setTimeout(() => (p.querySelector('[aria-checked="true"]') || p.querySelector('button, input'))?.focus({ preventScroll: true }), 0);
  return p;
}
function closePop(instant) {
  if (!pop) return; const { el, trigger } = pop; pop = null; trigger.setAttribute('aria-expanded', 'false');
  if (instant || RM()) { el.remove(); return; }
  el.classList.remove('in'); el.classList.add('out'); setTimeout(() => el.remove(), 100);
}
function datePop(t, kb) {
  const presets = [['Today', 0], ['Yesterday', 0], ['Last 7 days', 1], ['Last 14 days', 0], ['Last 30 days', 0], ['Last 90 days', 0], ['Month to date', 0], ['Last month', 0], ['BFCM sale · Nov 26 to 30 (live)', 0], ['Custom', 0]];
  let cal = '<div class="cal">' + ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => `<span class="h">${d}</span>`).join('');
  const first = new Date('2026-11-01T12:00:00').getDay(); for (let i = 0; i < first; i++) cal += '<span></span>';
  for (let d = 1; d <= 30; d++) cal += `<span class="${d === 21 || d === 27 ? 'edge' : d > 21 && d < 27 ? 'in' : d > 28 ? 'mute' : ''}">${d}</span>`;
  cal += '</div>';
  openPop(t, `<div class="pop two" style="padding:0;border:0;box-shadow:none;position:static"><div>${presets.map(p => `<button class="opt" aria-checked="${p[0] === 'Last 7 days'}" ${p[1] ? '' : 'data-ns'}>${p[0]}${p[1] ? '' : `<span class="num">${p[0] === 'Today' || p[0] === 'Yesterday' ? 'band by hour' : 'not in sample'}</span>`}</button>`).join('')}</div><div class="side"><b>November 2026</b>${cal}<p class="defn">"Last N days" ends yesterday.</p></div></div>`,
    { keyboard: kb, onClick(e, close) {
      const o = e.target.closest('.opt'); if (!o) return; close();
      const one = o.textContent.startsWith('Today') ? D.war.live.date : o.textContent.startsWith('Yesterday') ? addDays(D.war.live.date, -1) : null;
      if (one && S.page === 'home') { S.band = one; bandHover = null; renderBand(); writeHash(); $('#band')?.scrollIntoView({ block: 'nearest' }); toast(`The band shows ${dayLabel(one)} by hour. Tiles stay on Last 7 days in this sample.`); return; }
      if ('ns' in o.dataset) toast('The sample holds Last 7 days only');
    } });
}
function cmpPop(t, kb) {
  openPop(t, `${[['none', 'None'], ['prev', 'Previous period · Nov 14 to 20'], ['py', 'Previous year · Nov 21 to 27, 2025']].map(([k, l]) => `<button class="opt" data-k="${k}" aria-checked="${S.cmp === k}">${l}${k === 'py' ? '<span class="num">not in sample</span>' : ''}</button>`).join('')}`,
    { keyboard: kb, onClick(e, close) { const o = e.target.closest('.opt'); if (!o) return; close(); if (o.dataset.k === 'py') { toast('The sample holds no previous year'); return; } S.cmp = o.dataset.k; writeHash(); rerender(); } });
}
function attrPop(t, kb) {
  const side = k => `<b>Best for</b>${MODEL[k].best}<p style="margin-top:10px">Changes credited sales and ROAS, never spend or store sales.</p>`;
  const p = openPop(t, `<div class="pop two" style="padding:0;border:0;box-shadow:none;position:static"><div>${Object.entries(MODEL).map(([k, m]) => `<button class="opt" data-k="${k}" aria-checked="${S.model === k}">${k === 'platform' ? mk('meta', 12) + mk('googleads', 12) : '<span class="tw-name">TW</span>'} ${m.name}${k === 'last_click' ? '<span class="num">default</span>' : ''}</button>`).join('')}</div><div class="side" id="attrSide">${side(S.model)}</div></div>`,
    { keyboard: kb, onClick(e, close) { const o = e.target.closest('.opt'); if (!o) return; close(); S.model = o.dataset.k; writeHash(); rerender(); if (S.model !== 'last_click') toast('The sample holds last platform click numbers only; values shown are last click'); } });
  p.addEventListener('pointerover', e => { const o = e.target.closest('.opt'); if (o) $('#attrSide', p).innerHTML = side(o.dataset.k); });
  p.addEventListener('focusin', e => { const o = e.target.closest('.opt'); if (o) $('#attrSide', p).innerHTML = side(o.dataset.k); });
}
function brandPop(t, kb) {
  const rows = D.brands.map(b => { const l = D.live.find(x => x.act_id === b.id); return `<button class="opt" aria-checked="${b.id === 'brand_northlake_golf'}" data-b="${b.id}"><span class="btile" style="width:18px;height:18px;border-radius:3px;background:${b.color};color:#fff;display:grid;place-items:center;font:600 10px/1 var(--sans)">${b.name[0]}</span><span translate="no">${esc(b.name)}</span><span class="num">${l ? `${m0(l.sales)}  ${x2(l.sales / l.spend)}` : NONE}</span></button>`; }).join('');
  const p = openPop(t, `<div style="width:320px"><input class="srch" placeholder="Search brands…" aria-label="Search brands" ${isPhone() ? '' : 'autofocus'}><button class="opt">All brands<span class="num">agency</span></button><div class="sep"></div><div id="brList">${rows}</div></div>`,
    { keyboard: kb, onClick(e, close) { const o = e.target.closest('.opt'); if (!o) return; close(); if (o.dataset.b && o.dataset.b !== 'brand_northlake_golf') toast('Only Northlake Golf has a full sample'); } });
  const inp = $('.srch', p);
  if (isPhone()) setTimeout(() => p.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }), 10);
  inp.addEventListener('input', () => { const q = inp.value.toLowerCase(); $$('#brList .opt', p).forEach(o => { o.hidden = !o.textContent.toLowerCase().includes(q); }); });
}
function bellPop(t, kb) {
  const pri = [['Approval waiting on you', 'Evergreen | CBO budget, asked by Pat Doyle'], ['Approval waiting on you', 'Past buyer | Video copy, asked by Pat Doyle']];
  const later = D.acts.map(a => [a.object_name, a.summary + ' · ' + a.actor]);
  const p = openPop(t, `<div style="width:380px"><div class="seg" role="tablist" style="margin:4px 4px 8px"><button aria-selected="true" data-tab="p">Priority ${pri.length}</button><button aria-selected="false" data-tab="l">Later ${later.length}</button></div>
    <div data-pane="p">${pri.map(r => `<div class="opt" style="height:auto;padding:8px;display:block"><b style="font-weight:600">${r[0]}</b><br><span class="ink2">${esc(r[1])}</span></div>`).join('')}</div>
    <div data-pane="l" hidden>${later.map(r => `<div class="opt" style="height:auto;padding:8px;display:block"><b style="font-weight:600" translate="no">${esc(r[0])}</b><br><span class="ink2">${esc(r[1])}</span></div>`).join('')}</div></div>`,
    { keyboard: kb, align: 'right', origin: 'top right', onClick(e) { const b = e.target.closest('[data-tab]'); if (!b) return; $$('[data-tab]', p).forEach(x => x.setAttribute('aria-selected', x === b)); $$('[data-pane]', p).forEach(x => { x.hidden = x.dataset.pane !== b.dataset.tab; }); } });
}
function avatarPop(t, kb) {
  const th = document.documentElement.dataset.theme || 'system';
  openPop(t, `<div class="hd">Theme</div>${['system', 'light', 'dark'].map(k => `<button class="opt" data-theme="${k}" aria-checked="${th === k}">${ic(k === 'dark' ? 'moon' : 'sun')}${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}<div class="sep"></div>
    <div class="hd">Mode</div><button class="opt" data-mode="data" aria-checked="${!S.suggest}">Data only</button><button class="opt" data-mode="sug" aria-checked="${S.suggest}">Suggestions</button><div class="sep"></div>
    <button class="opt" data-hide aria-checked="${S.hideAmt}">${ic('eye-off')}Hide amounts</button><button class="opt" data-short>${ic('keyboard')}Shortcuts<span class="num">?</span></button><button class="opt" disabled style="color:var(--ink-3)">Sign out</button>`,
    { keyboard: kb, align: 'right', origin: 'top right', onClick(e, close) {
      const o = e.target.closest('.opt'); if (!o) return; close();
      if (o.dataset.theme) { const v = o.dataset.theme === 'system' ? null : o.dataset.theme; store.set('theme', v); applyTheme(v); redrawCharts(); }
      if (o.dataset.mode) { S.suggest = o.dataset.mode === 'sug'; renderScope(); }
      if ('hide' in o.dataset) { S.hideAmt = !S.hideAmt; document.body.classList.toggle('hide-amt', S.hideAmt); }
      if ('short' in o.dataset) openSheet(['shortcuts']);
    } });
}

/* ---------- command palette (never animates) ---------- */
let palSel = 0;
function paletteItems() {
  const items = [];
  const go = (label, fn, r) => items.push({ g: 'Jump', label, fn, r });
  go('Home', () => location.href = pageHref('home'), '<kbd>G</kbd><kbd>H</kbd>'); go('Ads › Meta', () => location.href = pageHref('ads'), '<kbd>G</kbd><kbd>A</kbd>');
  ['Creative', 'Store', 'Customers', 'Plan', 'Reports', 'Changes'].forEach(n => go(n, () => toast(`${n} is not part of this mock`)));
  D.brands.forEach(b => items.push({ g: 'Brands', label: b.name, fn: () => b.id !== 'brand_northlake_golf' && toast('Only Northlake Golf has a full sample') }));
  Object.entries(MX).forEach(([k, m]) => items.push({ g: 'Metrics', label: m.name, r: `<span class="num">${fv(m)}</span> Last 7 days`, fn: () => { if (S.page !== 'home') { location.href = 'index.html' + hashFor('home').replace('?', `?sheet=metric:${k}&sview=bars&`); return; } openSheet(['metric:' + k], { sview: 'bars' }); } }));
  D.meta.campaigns.forEach(c => items.push({ g: 'Campaigns, ad sets, ads', label: c.name, r: 'Campaign', fn: () => { location.href = 'ads.html#/brand/northlake/ads/meta?open=' + c.id; } }));
  Object.values(D.sets).forEach(s => items.push({ g: 'Campaigns, ad sets, ads', label: s.name, r: 'Ad set', fn: () => { location.href = `ads.html#/brand/northlake/ads/meta?open=${s.cmp.id}&sets=${s.id}`; } }));
  D.ads.forEach(a => items.push({ g: 'Campaigns, ad sets, ads', label: a.name, thumb: a, r: 'Ad', fn: () => { if (S.page === 'ads') { S.open.add(a.cmp.id); S.open.add(a.set.id); openSheet(['ad:' + a.id]); } else location.href = `ads.html#/brand/northlake/ads/meta?open=${a.cmp.id}&sets=${a.set.id}&sheet=ad:${a.id}`; } }));
  const act = (label, fn) => items.push({ g: 'Actions', label, fn });
  act('Date: Last 14 days', () => toast('The sample holds Last 7 days only')); act('Compare: Previous year', () => toast('The sample holds no previous year'));
  act('Attribution: First click', () => { S.model = 'first_click'; writeHash(); rerender(); }); act('Suggestions on', () => { S.suggest = true; renderScope(); });
  act('Edit layout', () => S.page === 'home' ? enterEdit() : (location.href = 'index.html' + hashFor('home') + '&edit=1'));
  act('Theme: Dark', () => { store.set('theme', 'dark'); applyTheme('dark'); redrawCharts(); }); act('Theme: Light', () => { store.set('theme', 'light'); applyTheme('light'); redrawCharts(); });
  act('Hide amounts', () => { S.hideAmt = !S.hideAmt; document.body.classList.toggle('hide-amt', S.hideAmt); });
  act('Shortcuts', () => openSheet(['shortcuts']));
  return items;
}
function openPalette() {
  if ($('.palette')) return; closePop(true);
  const items = paletteItems(); lastFocus = document.activeElement;
  const p = document.createElement('div'); p.className = 'palette'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Search or jump');
  p.innerHTML = `<input id="palIn" placeholder="Search or jump…" role="combobox" aria-expanded="true" aria-controls="palList" aria-autocomplete="list"><div class="pal-list" id="palList" role="listbox"></div>`;
  document.body.appendChild(p);
  const sc = document.createElement('div'); sc.className = 'scrim on'; sc.style.transition = 'none'; sc.style.zIndex = 65; sc.id = 'palScrim'; sc.addEventListener('click', closePalette); document.body.appendChild(sc);
  const inp = $('#palIn'), list = $('#palList');
  let shown = [];
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    shown = items.filter(i => !q || i.label.toLowerCase().includes(q) || i.g.toLowerCase().includes(q)).sort((a, b) => q ? (b.label.toLowerCase().startsWith(q) - a.label.toLowerCase().startsWith(q)) : 0);
    if (!q) shown = shown.filter(i => i.g !== 'Brands' || i.label === 'Northlake Golf').slice(0, 40);
    palSel = clamp(palSel, 0, Math.max(0, shown.length - 1));
    let g = '';
    list.innerHTML = shown.length ? shown.map((i, n) => `${i.g !== g ? `<div class="pal-g">${(g = i.g)}</div>` : ''}<div class="pal-row" role="option" id="po${n}" aria-selected="${n === palSel}" data-n="${n}">${i.thumb ? thumbHTML(i.thumb) : ''}<span translate="no">${esc(i.label)}</span><span class="r">${i.r || ''}</span></div>`).join('') : `<div class="pal-g">Nothing matches "${esc(inp.value)}"</div>`;
    inp.setAttribute('aria-activedescendant', 'po' + palSel);
    $('#po' + palSel)?.scrollIntoView({ block: 'nearest' });
  };
  inp.addEventListener('input', () => { palSel = 0; draw(); });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); palSel++; draw(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); palSel--; draw(); }
    if (e.key === 'Enter') { e.preventDefault(); const it = shown[palSel]; closePalette(); it?.fn(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePalette(); }
  });
  list.addEventListener('click', e => { const r = e.target.closest('.pal-row'); if (!r) return; const it = shown[+r.dataset.n]; closePalette(); it?.fn(); });
  draw();
  if (!isPhone()) inp.focus(); else list.querySelector('.pal-row')?.setAttribute('tabindex', '-1');
}
function closePalette() { $('.palette')?.remove(); $('#palScrim')?.remove(); lastFocus?.focus?.(); }

/* ---------- toasts, tooltips, previews, announce ---------- */
function toast(msg, undo) {
  const wrap = $('#toasts'); const t = document.createElement('div'); t.className = 'toast';
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`;
  wrap.appendChild(t);
  let left = 8000, last = Date.now(), paused = false, timer;
  const tick = () => { if (!paused) { left -= Date.now() - last; } last = Date.now(); if (left <= 0) gone(); else timer = setTimeout(tick, 250); };
  const gone = () => { clearTimeout(timer); t.classList.add('gone'); setTimeout(() => t.remove(), 200); };
  t.addEventListener('pointerenter', () => { paused = true; }); t.addEventListener('pointerleave', () => { paused = false; last = Date.now(); });
  t.addEventListener('focusin', () => { paused = true; }); t.addEventListener('focusout', () => { paused = false; last = Date.now(); });
  if (undo) t.querySelector('button').addEventListener('click', () => { gone(); undo(); });
  timer = setTimeout(tick, 250);
}
const announce = msg => { const l = $('#live'); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 30); } };
function bindTips() {
  let showT = null, warmUntil = 0, cur = null;
  const tip = () => $('#tip');
  const show = el => {
    const t = tip(); t.textContent = el.dataset.tip; t.classList.remove('on', 'warm');
    const r = el.getBoundingClientRect(); t.style.left = '0px'; t.style.top = '0px';
    const w = t.offsetWidth, h = t.offsetHeight;
    t.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px'; t.style.top = (r.top - h - 6 < 8 ? r.bottom + 6 : r.top - h - 6) + 'px';
    if (Date.now() < warmUntil) t.classList.add('warm', 'on'); else { t.getBoundingClientRect(); t.classList.add('on'); }
  };
  const hide = () => { clearTimeout(showT); if (tip().classList.contains('on')) warmUntil = Date.now() + 300; tip().classList.remove('on'); cur = null; };
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest('[data-tip]'); if (el === cur) return;
    hide(); if (!el) return; cur = el;
    if (Date.now() < warmUntil) show(el); else showT = setTimeout(() => show(el), 350);
  });
  document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-tip]'); if (el && e.target.matches(':focus-visible')) { cur = el; show(el); } });
  document.addEventListener('focusout', hide);
  document.addEventListener('scroll', hide, { passive: true, capture: true });
  /* thumbnail preview (R1) */
  let pT = null, pCur = null;
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest('[data-preview]'); if (el === pCur) return;
    clearTimeout(pT); $('#preview').classList.remove('on'); pCur = el; if (!el) return;
    pT = setTimeout(() => {
      const a = D.ads.find(x => x.id === el.dataset.preview); const p = $('#preview');
      p.innerHTML = `<div class="cimg">${creativeSVG(a.id)}<span class="stag">Sample</span></div><div class="cap" translate="no">${esc(a.name)}</div>`;
      const r = el.getBoundingClientRect(); p.style.left = clamp(r.right + 10, 8, innerWidth - 250) + 'px'; p.style.top = clamp(r.top - 40, 8, innerHeight - 360) + 'px';
      p.getBoundingClientRect(); p.classList.add('on');
    }, 350);
  });
}

/* ---------- rerender ---------- */
function rerender() {
  renderScope();
  if (S.page === 'home') { renderBand(); renderHome(); } else renderAds();
  if (S.sheet.length) renderInspector({});
}

/* ---------- events ---------- */
let gPending = 0;
function bind() {
  document.addEventListener('click', e => {
    const kb = e.detail === 0;
    const t = e.target;
    if (pop && !pop.el.contains(t) && !t.closest('[aria-expanded="true"]')) closePop();
    const id = t.closest('[id]')?.id;
    if (t.closest('#dateBtn')) return datePop(t.closest('#dateBtn'), kb);
    if (t.closest('#cmpBtn')) return cmpPop(t.closest('#cmpBtn'), kb);
    if (t.closest('#attrBtn')) return attrPop(t.closest('#attrBtn'), kb);
    if (t.closest('#brandBtn, #brandBtnP')) return brandPop(t.closest('#brandBtn, #brandBtnP'), kb);
    if (t.closest('#bellBtn, #bellBtnP')) return bellPop(t.closest('#bellBtn, #bellBtnP'), kb);
    if (t.closest('#avatarBtn')) return avatarPop(t.closest('#avatarBtn'), kb);
    if (t.closest('#agencyBtn')) return openPop(t.closest('#agencyBtn'), ['Team', 'Money', 'Clients', 'Approvals'].map(x => `<button class="opt" data-n="${x}">${x}</button>`).join(''), { keyboard: kb, onClick(ev, close) { const o = ev.target.closest('.opt'); if (o) { close(); toast(`${o.dataset.n} is not part of this mock`); } } });
    if (t.closest('#cmdBtn, #cmdBtnP')) return openPalette();
    if (t.closest('#scopeChip')) return openScopeSheet(kb);
    const src = t.closest('[data-src]'); if (src && !t.closest('.pop')) return openSheet(['src:' + src.dataset.src]);
    const a = t.closest('[data-act]');
    if (a) {
      const act = a.dataset.act;
      if (a.tagName === 'A') e.preventDefault();
      const H = {
        notmock: () => toast(`${a.dataset.name} is not part of this mock`), platnc: () => toast(a.dataset.name === 'Google' ? 'Google Ads is not part of this mock' : `${a.dataset.name} is not connected. Ask your account owner to connect it.`),
        extern: () => toast('Opens Meta Ads Manager in a new tab (not in this mock)'), myday: () => toast('My day: 4 items. The page is not part of this mock'), more: () => toast('More: Customers, Plan, Reports, Changes, My day'),
        bandprev: () => bandStep(-1), bandnext: () => bandStep(1), bandtoday: () => { S.band = D.war.live.date; renderBand(); writeHash(); },
        bandmode: () => { S.bandMode = a.dataset.v; renderBand(); }, bandtable: () => { S.bandTable = !S.bandTable; renderBand(); },
        edit: enterEdit, canceledit: () => leaveEdit(false), savelayout: () => leaveEdit(true), resetlayout: () => { LAYOUT = DEFAULT_LAYOUT.map(t => ({ ...t })); flip(() => renderGrid()); announce('Layout reset to default'); },
        addtile: () => openSheet(['catalog']), togglesuggest: () => { S.suggest = !S.suggest; renderScope(); if (S.sheet.length) renderInspector({}); },
        setmode: () => { const v = a.dataset.v === 'sug'; if (v === S.suggest) return; S.suggest = v; renderScope(); if (S.sheet.length) renderInspector({}); announce(v ? 'Suggestions shown' : 'Data only'); $(`.modeseg [data-v="${a.dataset.v}"]`)?.focus(); },
        suggestions: () => openSheet(['suggestions']), resetmodel: () => { S.model = 'last_click'; writeHash(); rerender(); },
        closesheet: () => isPhone() ? closeSheetPhone() : (S.sheet = [], writeHash(), renderInspector({ keyboard: kb })), sheetback: () => closeTop(kb), step: () => stepSheet(+a.dataset.by, kb),
        copylink: () => { const u = location.href; try { navigator.clipboard?.writeText(u); } catch { } toast('Link copied. It opens this exact view.'); },
        csv: () => toast('CSV download is not part of this mock'), ask: () => toast('Ask about this number is not part of this mock'),
        openchange: () => openSheet(S.sheet.length ? S.sheet.concat('change:' + a.dataset.id) : ['change:' + a.dataset.id], { push: true }),
        writeoff: () => confirmWrite('off', a.dataset.id), writebudget: () => confirmWrite('budget', a.dataset.id), writeundo: () => confirmWrite('undo', a.dataset.id),
        cancelwrite: () => { $('#confirmRow').innerHTML = ''; }, dowrite: () => doWrite(a.dataset.kind, a.dataset.id),
        datepop: () => datePop(a, kb), cmppop: () => cmpPop(a, kb), attrpop: () => attrPop(a, kb),
        addcustom: () => { const v = bindCatalog.prev(); const k = 'custom_' + Date.now(); const f = $('#fFmt').value; CUSTOM[k] = { name: $('#fName').value || 'Custom', value: f === '$c' ? m2(v) : f === 'x' ? x2(v) : n0(v), formulaText: `${MX[$('#fA').value].name} ${$('#fOp').value} ${MX[$('#fB').value].name}` }; LAYOUT.splice(8, 0, { id: 't' + Date.now(), k, w: 3, h: 1 }); renderGrid(); toast(`${CUSTOM[k].name} added`); },
        srcexpand: () => { const tr = $('.srcsub'); tr.hidden = !tr.hidden; a.setAttribute('aria-expanded', String(!tr.hidden)); },
        expandrow: () => { }, clearsearch: () => { S.q = ''; renderAds(); }, accounts: () => openPop(a, `<button class="opt" aria-checked="true">All accounts (2)</button><button class="opt" translate="no">Northlake Golf US</button><button class="opt" translate="no">Northlake Golf Canada</button>`, { keyboard: kb, align: 'right', onClick(ev, close) { if (ev.target.closest('.opt')) close(); } }),
        phoneback: () => { S.open.clear(); writeHash(); renderAds(); },
      };
      if (H[act]) { e.preventDefault(); H[act](); }
      return;
    }
    const push = t.closest('[data-push]'); if (push) { pushSheet(push.dataset.push, { keyboard: kb }); return; }
    const view = t.closest('[data-view]'); if (view) { switchView(view.dataset.view, kb); return; }
    const addt = t.closest('[data-addtile]'); if (addt) { LAYOUT.splice(8, 0, { id: 't' + Date.now(), k: addt.dataset.addtile, w: 3, h: 1 }); if (!S.edit) { SAVED = SAVED || null; } renderGrid(); toast(`${MX[addt.dataset.addtile].name} added at size S`); return; }
    const preset = t.closest('[data-preset]'); if (preset) { S.preset = preset.dataset.preset; writeHash(); renderAds(); return; }
    const tog = t.closest('[data-toggle]'); if (tog) { toggleRow(tog.dataset.toggle, kb); return; }
    const pc = t.closest('[data-phonecmp]'); if (pc) { S.open = new Set([pc.dataset.phonecmp]); writeHash(true); renderAds(); scrollTo(0, 0); return; }
    const ad = t.closest('[data-ad]'); if (ad) { openSheet(['ad:' + ad.dataset.ad]); return; }
    if (t.closest('[data-tmenu]')) return tileMenu(t.closest('[data-tmenu]'));
    const cell = t.closest('[data-cell]'); if (cell) { const tr = cell.closest('tr'); openSheet(['metric:meta_roas'], { srow: tr.dataset.row }); return; }
    const row = t.closest('tr.ad'); if (row && !t.closest('a')) { openSheet(['ad:' + row.dataset.row]); return; }
    const metric = t.closest('[data-metric]'); if (metric && MX[metric.dataset.metric]) { openSheet(['metric:' + metric.dataset.metric], { sview: 'bars' }); return; }
    const tile = t.closest('#grid .tile[role="button"]'); if (tile && !S.edit) { const tv = tile.querySelector('.t-val'); openSheet(['metric:' + tile.dataset.k], { sview: 'bars', keyboard: kb, flyRect: tv && !S.sheet.length ? tv.getBoundingClientRect() : null }); return; }
  });
  document.addEventListener('pointerdown', e => {
    const g = e.target.closest('[data-grip]'); if (g && S.edit) startDrag(e, g.closest('.tile'));
    const r = e.target.closest('[data-rsz]'); if (r && S.edit) startResize(e, r.closest('.tile'));
  });
  document.addEventListener('input', e => { if (e.target.id === 'treeSearch') { S.q = e.target.value; const tw = $('#treewrap'); tw.innerHTML = treeTable(); updateGuide(); } });
  document.addEventListener('scroll', e => { if (e.target.id === 'treewrap') updateGuide(); }, { passive: true, capture: true });
  document.addEventListener('keydown', onKey);
  addEventListener('popstate', () => {
    const before = S.sheet.length; readHash();
    if (S.page === 'ads' && isPhone()) renderAds();
    if (isPhone() && !S.sheet.length && before) { sheetTo('closed', true, () => { const el = insp(); el.hidden = true; el.innerHTML = ''; removeScrim(); }); return; }
    renderInspector({ enter: S.sheet.length < before ? 'back' : 'push' });
  });
  addEventListener('beforeunload', e => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });
  let rw = innerWidth, phoneWas = isPhone();
  addEventListener('resize', () => {
    if (Math.abs(innerWidth - rw) < 2) return; rw = innerWidth;
    if (isPhone() !== phoneWas) { phoneWas = isPhone(); renderShell(); start(); return; }
    if (S.sheet.length && !isPhone()) {
      const el = insp();
      if (isDock()) removeScrim(); else addScrim();
      const dv = $('#divider'); if (dv) dv.hidden = !isDock() || el.classList.contains('wide');
    }
    if (S.page === 'home') { drawBand(); renderGrid(); } else drawMetaChart();
    redrawCharts();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(store.get('theme')); redrawCharts(); });
}
function switchView(v, kb) {
  if (v === S.sview) return; S.sview = v; writeHash();
  const top = S.sheet[S.sheet.length - 1]; const id = top.split(':')[1];
  const body = $('#vbody'); if (!body) return;
  $$('.views [data-view]').forEach(b => b.setAttribute('aria-selected', b.dataset.view === v));
  body.setAttribute('aria-labelledby', 'vt-' + v);
  const swap = () => { body.innerHTML = viewBody(id); drawMetricView(id); };
  if (kb || RM()) { swap(); return; }
  body.classList.add('xf-out');
  setTimeout(() => { swap(); body.classList.remove('xf-out'); body.classList.add('xf-in'); setTimeout(() => body.classList.remove('xf-in'), 80); }, 75);
}
function toggleRow(rid, kb) {
  if (S.open.has(rid)) S.open.delete(rid); else S.open.add(rid);
  writeHash();
  const tw = $('#treewrap'); const st = tw.scrollTop; tw.innerHTML = treeTable(); tw.scrollTop = st;
  const btn = $(`[data-toggle="${rid}"]`); if (btn) { if (kb) { btn.classList.add('kbd'); } else { btn.style.transform = `rotate(${S.open.has(rid) ? 0 : 90}deg)`; btn.getBoundingClientRect(); btn.style.transform = ''; } }
  $(`tr[data-row="${rid}"]`)?.focus(); updateGuide();
}
function openScopeSheet(kb) {
  const c = $('#scopeChip');
  openPop(c, `<div style="width:min(358px,calc(100vw - 32px))"><div class="hd">Dates</div><button class="opt" aria-checked="true">Last 7 days · Nov 21 to 27</button><div class="hd">Compare</div><button class="opt" data-c="prev" aria-checked="${S.cmp === 'prev'}">Previous period · Nov 14 to 20</button><button class="opt" data-c="none" aria-checked="${S.cmp === 'none'}">None</button><div class="hd">Attribution</div>${Object.entries(MODEL).map(([k, m]) => `<button class="opt" data-m="${k}" aria-checked="${S.model === k}"><span class="tw-name">${k === 'platform' ? 'Platform' : 'Triple Whale'}</span> ${m.name}</button>`).join('')}<p class="defn" style="padding:6px 8px">Attribution changes credited sales and ROAS, never spend or store sales.</p><div class="hd">Show</div><button class="opt" data-mode="data" aria-checked="${!S.suggest}">Data only</button><button class="opt" data-mode="sug" aria-checked="${S.suggest}">Suggestions<span class="num">${D.sugg.length}</span></button></div>`,
    { keyboard: kb, onClick(e, close) { const o = e.target.closest('.opt'); if (!o) return; if (o.dataset.c) S.cmp = o.dataset.c; if (o.dataset.m) S.model = o.dataset.m; if (o.dataset.mode) S.suggest = o.dataset.mode === 'sug'; close(); writeHash(); rerender(); renderScope(); } });
}
function onKey(e) {
  const tgt = e.target && e.target.nodeType === 1 ? e.target : document.body;
  const tag = (tgt.tagName || '').toLowerCase(); const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
  if ($('.palette')) return;
  if (e.key === 'Escape') {
    if (picked) { LAYOUT = pickedFrom; picked = null; renderGrid(); announce('Move cancelled'); return; }
    if (pop) { const tr = pop.trigger; closePop(true); tr.focus(); return; }
    if (S.sheet.length) { e.preventDefault(); if (isPhone() && S.sheet.length === 1) closeSheetPhone(); else closeTop(true); return; }
    if (S.edit) { if (!dirty() || true) leaveEdit(false); return; }
    return;
  }
  if (typing) return;
  /* keyboard tile pick-up in edit mode */
  const tile = tgt.closest('#grid .tile');
  if (S.edit && tile) {
    const id = tile.dataset.id;
    if (e.key === 'Enter' && !tgt.closest('button')) { e.preventDefault(); if (picked) { picked = null; tile.classList.remove('kbd-picked'); announce(`${tileName(tile)} dropped`); } else { picked = id; pickedFrom = LAYOUT.map(t => ({ ...t })); tile.classList.add('kbd-picked'); announce(`Picked up ${tileName(tile)}. Arrows move, Shift + arrows resize, Enter drops, Esc cancels.`); } return; }
    if (picked === id && e.key.startsWith('Arrow')) {
      e.preventDefault(); const t = LAYOUT.find(x => x.id === id);
      if (e.shiftKey) { const dw = e.key === 'ArrowRight' ? 3 : e.key === 'ArrowLeft' ? -3 : 0, dh = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; resizeTile(t, clamp(t.w + dw, 3, 12), clamp(t.h + dh, 1, 6)); $(`#grid .tile[data-id="${id}"]`)?.classList.add('kbd-picked'); }
      else moveTile(id, e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1);
      return;
    }
  }
  if (e.key === 'Enter' && tile && !S.edit && tile.getAttribute('role') === 'button') { e.preventDefault(); openSheet(['metric:' + tile.dataset.k], { sview: 'bars', keyboard: true }); return; }
  if (e.key === 'Enter' && tgt.closest('[data-metric]')) { e.preventDefault(); openSheet(['metric:' + tgt.closest('[data-metric]').dataset.metric], { keyboard: true }); return; }
  const k = e.key;
  if (gPending && Date.now() - gPending < 1200) {
    gPending = 0; const map = { h: 'home', a: 'ads' }; const nm = { c: 'Creative', s: 'Store', u: 'Customers', p: 'Plan', r: 'Reports', x: 'Changes' };
    if (map[k]) location.href = pageHref(map[k]); else if (nm[k]) toast(`${nm[k]} is not part of this mock`);
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === 'g') { gPending = Date.now(); return; }
  if (k === '/') { e.preventDefault(); openPalette(); return; }
  if (k === '?') { openSheet(['shortcuts'], { keyboard: true }); return; }
  if (k === '[' && S.page === 'home') return bandStep(-1);
  if (k === ']' && S.page === 'home') return bandStep(1);
  if (k === 't' && S.page === 'home') { S.band = D.war.live.date; renderBand(); writeHash(); return; }
  if (k === 'e' && S.page === 'home' && !S.edit) { enterEdit(); return; }
  const inInsp = tgt.closest('#insp');
  if (S.sheet.length && /^[1-4]$/.test(k) && S.sheet[S.sheet.length - 1].startsWith('metric')) { switchView(['bars', 'comparison', 'breakdown', 'orders'][+k - 1], true); return; }
  if ((k === 'j' || k === 'k' || ((k === 'ArrowDown' || k === 'ArrowUp') && inInsp)) && S.sheet.length && (inInsp || S.page === 'ads' || !tgt.closest('#grid'))) { e.preventDefault(); stepSheet(k === 'j' || k === 'ArrowDown' ? 1 : -1, true); return; }
  if (S.page === 'ads' && !isPhone()) {
    const rows = $$('#treewrap tr[tabindex]'); const cur = tgt.closest('tr[tabindex]'); const i = rows.indexOf(cur);
    if (k === 'j' || k === 'ArrowDown') { e.preventDefault(); rows[Math.min(rows.length - 1, i + 1)]?.focus(); return; }
    if (k === 'k' || k === 'ArrowUp') { e.preventDefault(); rows[Math.max(0, i - 1)]?.focus(); return; }
    if (cur && (k === 'ArrowRight' || k === 'ArrowLeft')) { const rid = cur.dataset.row; if ((k === 'ArrowRight') !== S.open.has(rid) && (cur.dataset.lvl === 'c' || cur.dataset.lvl === 's')) toggleRow(rid, true); return; }
    if (cur && k === 'Enter') { if (cur.dataset.lvl === 'a') openSheet(['ad:' + cur.dataset.row], { keyboard: true }); else if (cur.dataset.lvl !== 'rem') toggleRow(cur.dataset.row, true); return; }
  }
}

/* ---------- boot ---------- */
function start() {
  if (S.page === 'home') { renderBand(); bindBand(); renderHome(); } else renderAds();
  bindDivider();
  if (S.sheet.length) renderInspector({ enter: 'open', keyboard: true });
  if (S.edit) { SAVED = LAYOUT.map(t => ({ ...t })); renderScope(); }
}
async function boot() {
  applyTheme(new URLSearchParams(location.search).get('theme') || store.get('theme'));
  if (new URLSearchParams(location.search).get('motion') === 'reduced') document.documentElement.dataset.motion = 'reduced';
  try { await load(); }
  catch (err) { document.body.innerHTML = `<main class="main"><p class="honest">Could not load the sample numbers (${esc(err.message)}). Serve the profit folder over http and try again.</p></main>`; return; }
  buildMetrics(); readHash(); renderShell(); start(); bind(); bindTips(); bindAdPaging();
  history.replaceState({ sheet: S.sheet.slice() }, '', location.pathname + location.search + hashFor());
  document.documentElement.dataset.ready = '1';
}
boot();
