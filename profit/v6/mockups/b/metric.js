/* Metrics for the sample window, the figure (the door), and the metric sheet with its four tabs. */
import { D, state, ic, esc, logo, logos, figMoney, figRatio, figCount, figPct, money, ratio, pct1, int, delta, short, wd, compactMoney,
  registerSheet, pop, closePop, wireTabs, swapView, openSheet, closeTop, stack, setQ, isPhone, toast, say, $, $$, count, lastInput } from './core.js';
import { barsChart, lineCompare, dayPanel, miniSpark, pinKind } from './charts.js';

const SRC = { store_sales: ['shopify'], orders: ['shopify'], aov: ['shopify'], new_customers: ['shopify'], cac: ['shopify'], ad_spend: ['meta', 'google'],
  store_mer: ['shopify', 'meta', 'google'], amer: ['shopify', 'meta', 'google'],
  meta_spend: ['meta'], meta_sales: ['meta'], meta_roas: ['meta'], meta_cpa: ['meta'], meta_purchases: ['meta'] };
const NAME = { store_sales: 'Store sales', ad_spend: 'Ad spend', store_mer: 'Store MER', new_customers: 'New customers', cac: 'Cost per new customer',
  amer: 'New-customer MER', orders: 'Orders', aov: 'AOV', meta_spend: 'Meta spend', meta_sales: 'Credited sales', meta_roas: 'ROAS', meta_cpa: 'Cost per sale', meta_purchases: 'Purchases' };
const DEF = {
  store_sales: ['Revenue after discounts and returns, shipping in, tax out. Website only.', 'gross - discounts - returns + shipping'],
  ad_spend: ['Spend on every ad platform, plus ad costs added by hand.', 'Meta + Google + extra ad costs'],
  store_mer: ['Store sales for each dollar of ad spend.', 'store sales / ad spend'],
  new_customers: ['Customers whose first paid order fell in the window.', 'count(first paid orders)'],
  cac: ['Ad spend for each new customer.', 'ad spend / new customers'],
  amer: ['First-order sales for each dollar of ad spend. Email first orders are in.', 'first-order sales / ad spend'],
  orders: ['Paid orders.', 'count(paid orders)'], aov: ['Average order value.', 'store sales / orders'],
  meta_spend: ['Spend on Meta, every campaign.', 'sum(Meta spend)'], meta_sales: ['Sales Triple Whale credits to Meta ads, last platform click.', 'TW lastPlatformClick revenue'],
  meta_roas: ['Credited sales for each dollar of Meta spend, lead spend included.', 'credited sales / all Meta spend'],
  meta_cpa: ['Meta spend for each credited purchase, lead spend included.', 'all Meta spend / credited purchases'],
  meta_purchases: ['Purchases Triple Whale credits to Meta ads.', 'TW lastPlatformClick orders'],
};
export const defAttrs = id => `data-def="${esc(DEF[id]?.[0] || '')}" data-formula="${esc(DEF[id]?.[1] || '')}" data-def-name="${esc(NAME[id] || '')}"`;

/** the window in words */
export function win() {
  if (state.range === 'today') return { label: 'Today so far, through 12:02 PM', cmp: 'vs same hours yesterday', short: 'today' };
  if (state.range === 'yday') return { label: 'Yesterday: Fri Nov 27', cmp: 'vs Fri Nov 20 (same weekday)', short: 'Nov 27' };
  return { label: 'Last 7 days: Nov 21 to 27', cmp: 'vs Nov 14 to 20 (same weekdays)', short: 'Nov 21 to 27', cmpShort: 'Nov 14 to 20' };
}
const isMeta = id => id.startsWith('meta_');
/** Store MER over a window, split at the sale: Nov 21 to 25 are judged on the brand goal, Nov 26 on are judged on the sale plan. */
export function merSplit() {
  const sum = rs => rs.reduce((a, r) => ({ s: a.s + r.sales, sp: a.sp + r.spend }), { s: 0, sp: 0 });
  const pre = sum(D.rows.slice(0, 5)), sale = sum(D.rows.slice(5));
  return { pre: pre.s / pre.sp, sale: sale.s / sale.sp };
}
const goalFor = id => {
  const sale = state.range === 'today' || state.range === 'yday';   // Nov 27 and Nov 28 are both sale days
  if (id === 'store_mer') return sale ? { value: 2.6, label: 'Store MER goal, sale plan 2.60x', be: 2.0 } : { value: 2.5, value2: 2.6, label: 'Store MER goal 2.50x', mixed: true };
  if (id === 'amer') return { value: 1.9, label: 'November goal 1.90x' };
  if (id === 'cac') return { value: 42, label: 'Goal $42', cost: true };
  if (id === 'meta_roas') return { value: 2.2, label: 'Meta goal 2.20x' };
  if (id === 'meta_cpa') return { value: 35, label: 'Goal $35', cost: true };
  return null;
};

/** metric(id) for the current window: cur, prev, series and how to read it */
export function metric(id) {
  const t = D.t, p = D.p, r = state.range;
  const m = { id, name: NAME[id], src: SRC[id], goal: goalFor(id), unit: ['store_mer', 'amer', 'meta_roas'].includes(id) ? 'ratio' : ['orders', 'new_customers', 'meta_purchases'].includes(id) ? 'count' : 'money' };
  m.cost = ['cac', 'meta_cpa'].includes(id);
  const rows = D.rows, prow = D.prevRows;
  const day = { store_sales: x => x.sales, ad_spend: x => x.spend, store_mer: x => x.sales / x.spend, new_customers: x => x.new_orders, cac: x => x.spend / x.new_orders,
    amer: x => x.new_rev / x.spend, orders: x => x.orders, aov: x => x.sales / x.orders };
  if (isMeta(id)) {
    const c = D.meta.cur, pv = D.meta.prev, mdl = state.model === 'meta';
    const rev = o => mdl ? o.platform_revenue : o.revenue, pur = o => mdl ? o.platform_purchases : o.purchases;
    const f = { meta_spend: o => o.spend, meta_sales: rev, meta_roas: o => rev(o) / o.spend, meta_cpa: o => o.spend / pur(o), meta_purchases: pur };
    m.cur = f[id](c); m.prev = f[id](pv);
    if (id === 'meta_roas' && !mdl) { m.cur = c.roas; m.prev = pv.roas; }
    if (id === 'meta_cpa' && !mdl) { m.cur = c.cpa; m.prev = pv.cpa; }
    m.labels = D.meta.series.map(s => wd(s.date)); m.dates = D.meta.series.map(s => s.date);
    const sf = { meta_spend: s => s.spend, meta_sales: s => mdl ? s.platform_revenue : s.revenue, meta_roas: s => (mdl ? s.platform_revenue : s.revenue) / s.spend, meta_cpa: s => s.spend / s.purchases, meta_purchases: s => s.purchases };
    m.series = D.meta.series.map(sf[id]); m.prevSeries = D.meta.prev_series.map(sf[id]);
    m.basis = id === 'meta_roas' || id === 'meta_cpa' ? 'all Meta spend' : '';
    return m;
  }
  m.labels = rows.map(x => wd(x.date)); m.dates = rows.map(x => x.date);
  m.series = rows.map(day[id]); m.prevSeries = prow.map(x => day[id]({ ...x, new_rev: x.new_rev }));
  if (r === '7d') {
    const cur = { store_sales: t.sales, ad_spend: t.spend, store_mer: t.mer, new_customers: t.new_orders, cac: t.cac, amer: t.amer, orders: t.orders, aov: t.aov };
    const prv = { store_sales: p.sales, ad_spend: p.spend, store_mer: p.mer, new_customers: p.new_orders, cac: p.cac, amer: p.amer, orders: p.orders, aov: p.aov };
    m.cur = cur[id]; m.prev = prv[id];
  } else if (r === 'today') {
    const L = D.live.today;
    const cur = { store_sales: L.sales, ad_spend: L.spend, store_mer: L.mer, orders: L.orders, aov: L.sales / L.orders };
    m.cur = cur[id] ?? null; m.prev = null;
    if (m.cur == null) m.missing = { why: "Not in today's live read", sub: id === 'new_customers' ? 'Yesterday 130' : id === 'cac' ? 'Yesterday $40.00' : 'Yesterday 1.94x' };
    m.noCmp = "Yesterday's hours are not stored, so there is no same-hours compare.";
  } else {
    const x = rows[6], y = prow[6];
    m.cur = day[id](x); m.prev = day[id](y);
  }
  if (state.cmp === 'none') { m.prev = null; m.noCmp = m.noCmp || ''; }
  if (state.cmp === 'year') { m.prev = null; m.noCmp = 'No last year for this brand.'; }
  return m;
}

export function figValue(m) {
  if (m.missing) return `<span class="muted" style="font-size:15px;line-height:22px;font-weight:450;letter-spacing:0;font-stretch:100%;white-space:normal;display:block">${m.missing.why}</span>`;
  if (m.unit === 'ratio') return figRatio(m.cur);
  if (m.unit === 'count') return figCount(m.cur);
  return figMoney(m.cur);
}
export function deltaFor(m, withBasis = true) {
  if (m.missing) return `<span class="basis">${m.missing.sub}</span>`;
  if (m.prev == null) return m.noCmp ? '' : '';
  const w = win();
  const basis = withBasis ? (state.range === '7d' ? `vs ${w.cmpShort}` : state.range === 'yday' ? 'vs Nov 20' : '') : '';
  if (m.unit === 'ratio') return delta(m.cur, m.prev, { kind: 'ratio', basis });
  return delta(m.cur, m.prev, { kind: 'pct', cost: m.cost, basis });
}
export function gapLine(m) {
  const g = m.goal; if (!g || m.cur == null) return '';
  const sg = (v, t) => `${v >= t ? '+' : '-'}${Math.abs(v - t).toFixed(2)}`;
  if (g.mixed) {   // a window that runs into the sale names both rungs, each on its own days
    const x = merSplit();
    return `<span class="gl-row">Nov 21 to 25: ${x.pre.toFixed(2)}x vs goal 2.50x, ${sg(x.pre, 2.5)}</span><span class="gl-row">Sale days Nov 26 to 27: ${x.sale.toFixed(2)}x vs sale plan 2.60x, ${sg(x.sale, 2.6)}</span>`;
  }
  if (g.be) return `${g.label}, ${sg(m.cur, g.value)} ${m.cur >= g.value ? 'over' : 'under'} (${Math.round(Math.abs(m.cur - g.value) / g.value * 100)}%). Break-even ${g.be.toFixed(2)}x.`;
  if (g.cost) { const d = g.value - m.cur; return `${g.label}, ${money(Math.abs(d))} ${d >= 0 ? 'under, better' : 'over, worse'}`; }
  const d = m.cur - g.value;
  return `${g.label}, ${d >= 0 ? '+' : '-'}${Math.abs(d).toFixed(2)} ${d >= 0 ? 'over' : 'under'} (${Math.round(Math.abs(d) / g.value * 100)}%)`;
}
export function bullet(m, { max, width } = {}) {
  const g = m.goal; if (!g || m.cur == null) return '';
  const mx = max || Math.max(m.cur, g.value) * 1.25;
  const v = Math.min(100, (m.cur / mx) * 100), gt = (g.value / mx) * 100;
  const t2 = g.value2 ? `<div class="tick t2" style="left:calc(${(g.value2 / mx) * 100}% - 1px)"></div>` : '';
  return `<div class="bullet" style="${width ? `max-width:${width}px` : ''}" aria-hidden="true"><div class="trk"></div><div class="val" style="width:${v}%"></div><div class="tick" style="left:calc(${gt}% - 1px)"></div>${t2}</div>`;
}
/** a figure is a button: label, value, delta, basis. Click = the metric sheet. */
export function figure(id, size = 'hero', { extra = '', withBullet = false, sparkHtml = '', data = '', noBasis = false } = {}) {
  const m = metric(id);
  const cls = { hero: 'fv-hero', tile: 'fv-tile', small: 'fv-small', sheet: 'fv-sheet' }[size];
  return `<button type="button" class="fig" data-k="${id}" data-open="metric:${id}" ${data} aria-label="${esc(m.name)}, open the details">
    <span class="fig-label">${['store_mer', 'amer', 'cac'].includes(id) ? (id === 'cac' ? logo('shopify') : '') : logos(m.src, 14)}<span class="dl" ${defAttrs(id)}>${m.name}</span></span>
    <span class="fig-value ${cls}">${figValue(m)}</span>
    ${withBullet && m.goal ? bullet(m) : ''}
    ${m.goal && !m.missing ? `<span class="gap-line">${gapLine(m)}</span>` : ''}
    ${deltaFor(m, !noBasis)}
    ${extra}${sparkHtml}
  </button>`;
}

/* -------------------------------------------------------------------------------------------
   The metric sheet
   ------------------------------------------------------------------------------------------- */
const VIEWS = [['bars', 'Bars'], ['comparison', 'Comparison'], ['breakdown', 'Breakdown'], ['orders', 'Orders']];
let cleanups = [];
registerSheet('metric', (el, id, entry) => {
  const m = metric(id);
  entry.view = entry.view || 'bars';
  const w = win();
  const frac = fraction(m);
  el.innerHTML = `
    <div class="handle" aria-hidden="true"></div>
    <header class="sheet-head">
      <div class="sh-r1">
        <h2 class="t" id="sh-t-${id}" data-sheet-title>${logos(m.src, 16)}<span class="dl" ${defAttrs(id)}>${m.name}</span></h2>
        <div class="acts">
          <button class="icon-btn ex" type="button" data-act="expand" aria-label="Expand">${ic('arrows-diagonal', 18)}</button>
          <button class="icon-btn" type="button" data-act="copy" aria-label="Copy link">${ic('link', 18)}</button>
          <button class="icon-btn" type="button" data-act="close" aria-label="Close">${ic('x', 20)}</button>
        </div>
      </div>
      <div class="sh-r2">
        <span class="fig-value fv-sheet" data-fig-target>${figValue(m)}</span>
        ${m.prev != null ? `<span class="was">was ${m.unit === 'ratio' ? ratio(m.prev) : m.unit === 'count' ? int(m.prev) : money(m.prev)}</span>` : ''}
        ${deltaFor(m)}
      </div>
      ${m.noCmp && m.prev == null && !m.missing ? `<p class="basis" style="margin-top:4px">${m.noCmp}</p>` : ''}
      ${m.goal && !m.missing ? `<div class="sh-r3">${bullet(m, { width: 400 })}<span class="gap-line" style="font-size:13px">${gapLine(m)}</span></div>` : ''}
      ${frac}
    </header>
    <div class="sheet-ctl">
      <div class="row">
        <button class="ctl" type="button" data-sctl="date">${ic('calendar', 16)}${w.label}${ic('chevron-down', 16)}</button>
        ${state.range !== 'today' ? `<button class="ctl hide-phone" type="button" data-sctl="cmp">${w.cmp}${ic('chevron-down', 16)}</button>` : ''}
        ${isMeta(id) ? `<button class="ctl" type="button" data-sctl="model">${state.model === 'meta' ? logo('meta') + " Meta's own count" : 'Triple Whale: Last platform click'}${ic('chevron-down', 16)}</button>` : ''}
      </div>
      <div class="tabs" role="tablist" aria-label="Views">
        ${VIEWS.map(([k, l]) => `<button type="button" role="tab" data-view="${k}" aria-selected="${k === entry.view}" tabindex="${k === entry.view ? 0 : -1}" ${k === 'orders' && !ordersBuilt(id) ? 'aria-disabled="true" title="Order rows behind this number are not listed yet"' : ''}>${l}</button>`).join('')}
        <span class="ul" aria-hidden="true"></span>
      </div>
    </div>
    <div class="sheet-body" tabindex="-1"></div>
    <footer class="sheet-foot">
      <span class="src-note">${footNote(m)}</span>
      <button class="btn wide-only" type="button" data-act="copy">${ic('link', 16)}Copy link</button>
      <button class="btn wide-only" type="button" data-act="csv">${ic('download', 16)}Download CSV</button>
      <button class="btn quiet wide-only" type="button" data-act="ask">${ic('message-question', 16)}Ask about this number</button>
      <button class="btn phone-only" type="button" data-act="share" aria-haspopup="dialog" aria-expanded="false">${ic('link', 16)}Share${ic('chevron-down', 16)}</button>
    </footer>`;
  const body = el.querySelector('.sheet-body');
  const paint = (v, instant) => {
    cleanups.forEach(f => f()); cleanups = [];
    entry.view = v;
    const html = renderView(m, v);
    const wrap = swapView(body, html, instant);
    afterView(wrap, m, v, el, entry);
    if (stack.at(-1) === entry && entry.pushed) setQ({ sview: v });   // never write sview onto the page's own entry
  };
  wireTabs(el.querySelector('.tabs'), (v, key) => paint(v, key));
  paint(entry.view, true);
  el.querySelector('.sheet-head').addEventListener('click', e => onHeadClick(e, el, m));
  el.querySelector('.sheet-foot').addEventListener('click', e => onHeadClick(e, el, m));
  el.querySelectorAll('[data-sctl]').forEach(b => b.addEventListener('click', () => window.__cv?.scopePop(b, b.dataset.sctl)));
  el.querySelectorAll('.frac .part').forEach(b => b.addEventListener('click', () => openSheet('metric', b.dataset.m, { from: b })));
});
function onHeadClick(e, el, m) {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a === 'close') history.back();
  if (a === 'share') {
    const p = pop(b, `<div role="menu" style="padding:6px 0;min-width:240px"><button class="menu-item" role="menuitem" type="button" data-act="copy">${ic('link', 16)}Copy link</button><button class="menu-item" role="menuitem" type="button" data-act="csv">${ic('download', 16)}Download CSV</button><button class="menu-item" role="menuitem" type="button" data-act="ask">${ic('message-question', 16)}Ask about this number</button></div>`, { label: 'Share', align: 'left' });
    if (p) p.addEventListener('click', ev => { if (ev.target.closest('[data-act]')) { closePop(); onHeadClick(ev, el, m); } });
    return;
  }
  if (a === 'expand') { el.classList.toggle('wide'); b.setAttribute('aria-label', el.classList.contains('wide') ? 'Shrink' : 'Expand'); }
  if (a === 'copy') { try { navigator.clipboard?.writeText(location.href); } catch {} toast('Link copied. It opens this sheet on this view.'); }
  if (a === 'csv') toast(`CSV of the ${m.name} rows on screen, with window, model and source in the first lines. Sample: nothing downloaded.`);
  if (a === 'ask') toast('Pin a bar or a row first, then add a note. It goes to the bell for the team.');
}
const ordersBuilt = id => ['meta_purchases', 'meta_sales'].includes(id);
function fraction(m) {
  const part = (id, label, v, src) => `<button class="part" type="button" data-m="${id}">${logos(src, 14)}<span>${label}</span><b>${v}</b></button>`;
  let f = '';
  const T = state.range === 'today' ? D.live.today : null;
  if (m.id === 'store_mer') {
    const s = T ? T.sales : state.range === 'yday' ? D.rows[6].sales : D.t.sales, sp = T ? T.spend : state.range === 'yday' ? D.rows[6].spend : D.t.spend;
    f = `${part('store_sales', 'Store sales', money(s), ['shopify'])}<span class="op">/</span>${part('ad_spend', 'Ad spend', money(sp), ['meta', 'google'])}<span class="op">=</span><b>${ratio(m.cur)}</b>`;
  } else if (m.id === 'amer' && state.range === '7d') f = `<span>First-order sales <b>${money(D.t.new_rev)}</b></span><span class="op">/</span>${part('ad_spend', 'Ad spend', money(D.t.spend), ['meta', 'google'])}<span class="op">=</span><b>${ratio(m.cur)}</b>`;
  else if (m.id === 'cac' && state.range === '7d') f = `${part('ad_spend', 'Ad spend', money(D.t.spend), ['meta', 'google'])}<span class="op">/</span>${part('new_customers', 'New customers', int(D.t.new_orders), ['shopify'])}<span class="op">=</span><b>${money(m.cur)}</b>`;
  else if (m.id === 'aov' && m.cur != null) { const s = T ? T.sales : D.t.sales, o = T ? T.orders : D.t.orders; f = `${part('store_sales', 'Store sales', money(s), ['shopify'])}<span class="op">/</span>${part('orders', 'Orders', int(o), ['shopify'])}<span class="op">=</span><b>${money(m.cur)}</b>`; }
  else if (m.id === 'meta_roas') f = `${part('meta_sales', 'Credited sales', money(metric('meta_sales').cur), ['meta'])}<span class="op">/</span>${part('meta_spend', 'All Meta spend', money(D.meta.cur.spend), ['meta'])}<span class="op">=</span><b>${ratio(m.cur)}</b>`;
  if (!f) return '';
  const scope = m.id === 'store_mer' && state.range === '7d' ? `<p class="basis" style="margin-top:6px">Website only. Amazon ${money(D.store.cur.amazon.sales)} is not in the total.</p>` : '';
  return `<div class="frac">${f}</div>${scope}`;
}
function footNote(m) {
  if (isMeta(m.id)) return `${logo('meta')} Meta spend read 11:55 AM. Credited sales: Triple Whale, last platform click, read 11:48 AM (syncing).`;
  if (state.range === 'today') return `${logo('shopify')} Live read 12:02 PM. Spend by hour is Meta; Google reports by day.`;
  return `${logo('shopify')} Store sales read 12:02 PM. Amazon: not in. Email first orders: in. Tax: out.`;
}

/* ---- the views ---- */
function renderView(m, v) {
  if (v === 'bars') return viewBars(m);
  if (v === 'comparison') return viewCompare(m);
  if (v === 'breakdown') return viewBreakdown(m);
  return viewOrders(m);
}
const fmtV = m => v => m.unit === 'ratio' ? v.toFixed(2) + 'x' : m.unit === 'count' ? int(v) : (v >= 1000 ? compactMoney(v) : '$' + v.toFixed(2));
function viewBars(m) {
  if (state.range === 'today' && !isMeta(m.id)) {
    return `<p class="sv-title">By hour, today so far</p><div class="chart-host" id="sv-day" style="min-height:300px"></div>
      <p class="foot">Spend by hour is Meta. Google reports by day and is spread evenly across the hours so far. Sales by hour: Triple Whale.</p>`;
  }
  const ratioNote = m.unit === 'ratio' ? `<p class="basis" style="margin-top:8px">${ratio(m.cur)} is the whole window: total ${m.id === 'meta_roas' ? 'credited sales / total Meta spend' : 'sales / total spend'}, not the average of days.</p>` : '';
  return `<p class="sv-title">${m.name} by day <span class="muted" style="font-weight:450">${win().short}, outlines are ${win().cmpShort || 'the compare days'}</span></p>
    <div class="chart-host" id="sv-bars"></div>${ratioNote}
    <p class="basis" style="margin-top:6px">${isMeta(m.id) ? 'Coverage: Triple Whale credited sales, all 7 days synced.' : 'Coverage: Triple Whale to Sep 28, Shopify from Sep 29. Every day in this window is Shopify.'}</p>
    <p class="basis" id="sv-sel"></p>`;
}
function dayRowsTable(m) {
  const now = m.series, then = m.prevSeries, f = fmtV(m);
  const maxd = Math.max(...now.map((v, i) => Math.abs(v - then[i])));
  const rows = now.map((v, i) => {
    const d = v - then[i], w = maxd ? Math.abs(d) / maxd * 46 : 0, good = m.cost ? d < 0 : d > 0;
    return `<tr><td>${wd(m.dates[i])} ${short(m.dates[i])}</td><td class="n">${f(v)}</td><td class="n muted">${f(then[i])}</td><td class="n">${m.unit === 'ratio' ? (d >= 0 ? '+' : '-') + Math.abs(d).toFixed(2) : (d >= 0 ? '+' : '-') + (m.unit === 'count' ? int(Math.abs(d)) : compactMoney(Math.abs(d)))}</td>
      <td class="ph-x"><span class="chg"><span>${d < 0 ? `<i class="l" style="width:${w}px;${good ? 'background:var(--ahead)' : ''}"></i>` : ''}</span><span>${d >= 0 ? `<i class="r" style="width:${w}px;${good ? '' : 'background:var(--short)'}"></i>` : ''}</span></span></td></tr>`;
  }).join('');
  return `<table class="tbl ph-stack"><thead><tr><th>Date</th><th class="n">Now</th><th class="n">Then</th><th class="n">Change</th><th class="ph-x">Gap</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td>${win().short}</td><td class="n">${m.unit === 'ratio' ? ratio(m.cur) : m.unit === 'count' ? int(m.cur) : money(m.cur)}</td><td class="n">${m.prev == null ? 'n/a' : m.unit === 'ratio' ? ratio(m.prev) : m.unit === 'count' ? int(m.prev) : money(m.prev)}</td><td class="n" colspan="2">= header</td></tr></tfoot></table>`;
}
function changesTable() {
  return `<table class="tbl ph-stack"><thead><tr><th>Date</th><th>What</th><th class="ph-x">Who</th><th class="ph-x">3 days before</th><th>3 days after</th></tr></thead><tbody>
    ${D.changes.map(c => `<tr><td>${short(c.date)}</td><td>${esc(c.object_name)}: ${esc(c.summary)}</td><td class="ph-x">${esc(c.actor)}</td><td class="ph-x muted">MER ${c.date === '2026-11-27' ? '3.78x' : c.date === '2026-11-26' ? '3.62x' : '3.60x'}</td><td class="muted">Too soon to read</td></tr>`).join('')}
  </tbody></table>`;
}
function viewCompare(m) {
  if (m.prev == null && state.range === 'today') return `<div class="empty-note">${m.noCmp || 'No compare for this window.'} Pick Last 7 days to compare days.</div>`;
  return `<p class="sv-title">Now and then</p><div class="chart-host" id="sv-cmp"></div>
    <p class="sv-title">By day</p>${dayRowsTable(m)}
    <p class="sv-title">Changes in this window</p>${changesTable()}`;
}
function spendTree(open = true) {
  const r = D.rows, pr = D.prevRows;
  const mc = D.meta.cur, mp = D.meta.prev;
  const row = (name, lg, v, pv, share, days, cls = '', lvl = 0, chev = '') => {
    const d = v - pv, w = Math.min(60, Math.abs(d) / 1700 * 60);
    return `<tr class="${cls}"><td><span class="cell-name" style="padding-left:${lvl * 20}px">${chev}${lg}${name}</span></td><td class="n">${money(v)}</td>
      <td class="n ph-x">${share != null ? `<span class="inbar"><i style="width:${share * 64}px"></i>${pct1(share)}</span>` : ''}</td><td class="n ph-x muted">${money(pv)}</td>
      <td class="n"><span class="inbar">${d ? `<i style="width:${w}px;background:var(--ahead);box-shadow:none"></i>` : ''}${money(d, { sign: true })}</span></td><td class="ph-x">${days || ''}</td></tr>`;
  };
  const chev = (k, o) => `<button class="chev ${o ? 'open' : ''}" type="button" data-tog="${k}" aria-expanded="${o}" aria-label="Show campaigns">${ic('chevron-right', 16)}</button>`;
  return `<table class="tbl ph-stack"><thead><tr><th>Ad spend by source</th><th class="n">Spend</th><th class="n ph-x">Share</th><th class="n ph-x">Then</th><th class="n">Change</th><th class="ph-x">Days</th></tr></thead><tbody>
    ${row('Meta', logo('meta') + ' ', mc.spend, mp.spend, mc.spend / D.t.spend, miniSpark(r.map(x => x.meta_spend), 'var(--p-meta)'), '', 0, chev('meta', open))}
    ${row('Sales campaigns', '', mc.sales_spend, mp.sales_spend, null, '', 'kid-meta', 1)}
    ${row('Lead campaigns', '', mc.lead_spend, mp.lead_spend, null, '', 'kid-meta', 1)}
    ${row('Google', logo('google') + ' ', D.t.google_spend, D.p.google_spend, D.t.google_spend / D.t.spend, miniSpark(r.map(x => x.google_spend), 'var(--p-google)'))}
    ${row('Extra ad costs (by hand)', ic('receipt', 14) + ' ', D.t.ad_expense, D.p.ad_expense, D.t.ad_expense / D.t.spend, miniSpark(r.map(x => x.ad_expense)))}
    ${row('Other / not matched', '', 0, 0, 0, '')}
  </tbody><tfoot><tr><td>Total</td><td class="n">${money(D.t.spend)}</td><td class="n ph-x">100%</td><td class="n ph-x">${money(D.p.spend)}</td><td class="n">${money(D.t.spend - D.p.spend, { sign: true })} <span class="muted" style="font-weight:450">= header</span></td><td class="ph-x"></td></tr></tfoot></table>`;
}
function ladder() {
  const c = D.store.cur, p = D.store.prev;
  const mx = c.gross;
  const row = (l, v, pv, neg, strong) => {
    const w = Math.abs(v) / mx * 100;
    const d = v - pv;
    return `<tr${strong ? ' style="font-weight:560"' : ''}><td>${l}</td><td class="n">${money(v, { sign: !strong && !neg && l !== 'Gross sales' })}</td><td class="bar ph-x"><div class="lbar"><i class="${neg ? 'neg' : ''}" style="left:0;width:${w}%"></i></div></td>
      <td class="n ph-x muted">${money(pv, { sign: !strong && !neg && l !== 'Gross sales' })}</td><td class="n">${money(d, { sign: true })}${strong ? ' <span class="muted" style="font-weight:450">= header</span>' : ''}</td></tr>`;
  };
  return `<table class="tbl ladder ph-stack"><thead><tr><th>Store sales, gross to net</th><th class="n">Now</th><th class="ph-x"></th><th class="n ph-x">Then</th><th class="n">Change</th></tr></thead><tbody>
    ${row('Gross sales', c.gross, p.gross)}${row('Discounts', -c.discounts, -p.discounts, true)}${row('Returns', -c.returns, -p.returns, true)}${row('Shipping', c.shipping, p.shipping)}
    ${row('= Store sales', c.revenue, p.revenue, false, true)}
    <tr><td class="muted">Taxes (not in the total)</td><td class="n muted">${money(c.taxes)}</td><td class="ph-x"></td><td class="n ph-x muted">${money(p.taxes)}</td><td></td></tr>
  </tbody></table>
  <p class="basis" style="margin-top:10px;display:flex;gap:14px;flex-wrap:wrap">By channel: <span>${logo('shopify')} Website, in the total ${money(c.revenue)}</span><span>${logo('amazon')} Amazon, not in ${money(c.amazon.sales)}</span><span>${logo('tiktok')} TikTok Shop, not in $0</span></p>`;
}
function campaignTree() {
  const mdl = state.model === 'meta';
  const rows = D.meta.campaigns.flatMap(c => {
    const lead = c.objective === 'OUTCOME_LEADS';
    const cr = o => mdl ? o.platform_revenue : o.revenue;
    const roas = o => cr(o) / o.spend;
    const cell = o => lead ? `<span class="muted" title="Lead campaign, judged on cost per lead">n/a</span>` : `${ratio(roas(o))} ${mb(roas(o), 2.2)}`;
    return [`<tr><td><b>${esc(c.name)}</b><span class="sub2">${lead ? 'Leads' : 'Sales'}, Live</span></td><td class="n">${money(c.spend)}</td><td class="n">${money(cr(c))}</td><td class="n">${cell(c)}</td><td class="n ph-x">${lead ? `${money(c.spend / c.leads)} per lead` : money(c.spend / (mdl ? c.platform_purchases : c.purchases))}</td></tr>`,
      ...c.adsets.map(s => `<tr style="background:var(--band)"><td style="padding-left:28px">${esc(s.name)}</td><td class="n">${money(s.spend)}</td><td class="n">${money(cr(s))}</td><td class="n">${lead ? '<span class="muted">n/a</span>' : `${ratio(roas(s))} ${mb(roas(s), 2.2)}`}</td><td class="n ph-x">${lead ? '' : money(s.spend / (mdl ? s.platform_purchases : s.purchases))}</td></tr>`)];
  }).join('');
  const rem = D.meta.cur.revenue - D.meta.campaigns.reduce((a, c) => a + c.revenue, 0);
  return `<table class="tbl"><thead><tr><th>Campaign and ad set</th><th class="n">Spend</th><th class="n">Credited</th><th class="n">ROAS vs 2.20x</th><th class="n ph-x">Cost per sale</th></tr></thead><tbody>${rows}
    <tr><td class="muted">Ads now off or not matched</td><td class="n muted">$0</td><td class="n muted">${mdl ? 'n/a' : money(rem)}</td><td></td><td class="ph-x"></td></tr></tbody>
    <tfoot><tr><td>Total</td><td class="n">${money(D.meta.cur.spend)}</td><td class="n">${money(mdl ? D.meta.cur.platform_revenue : D.meta.cur.revenue)}</td><td class="n">${ratio((mdl ? D.meta.cur.platform_revenue : D.meta.cur.revenue) / D.meta.cur.spend)}</td><td class="n ph-x">= header</td></tr></tfoot></table>`;
}
export const mb = (v, g, cost = false, max) => {
  const mx = max || Math.max(v, g) * 1.3;
  return `<span class="mb" aria-hidden="true"><i></i><b style="width:${Math.min(100, v / mx * 100)}%"></b><s style="left:calc(${g / mx * 100}% - 1px)"></s></span>`;
};
function viewBreakdown(m) {
  if (state.range === 'today' && !isMeta(m.id)) {
    return `<div class="formula"><span>Store sales <b>${money(D.live.today.sales)}</b></span><span class="muted">/</span><span>Ad spend <b>${money(D.live.today.spend)}</b></span><span class="muted">=</span><b>${ratio(D.live.today.mer)}</b></div>
      <div class="empty-note">Spend by source and the gross-to-net ladder are not read for today yet. The live read carries totals only. Switch to Last 7 days for the full breakdown.</div>`;
  }
  if (isMeta(m.id)) return `<p class="sv-title">Where it comes from</p>${campaignTree()}`;
  const t = D.t, p = D.p;
  const formula = `<div class="formula"><span>Store sales <b>${money(t.sales)}</b> ${delta(t.sales, p.sales, { kind: 'abs', unit: '$' })}</span><span class="muted">/</span><span>Ad spend <b>${money(t.spend)}</b> ${delta(t.spend, p.spend, { kind: 'abs', unit: '$' })}</span><span class="muted">=</span><span><b>${ratio(t.mer)}</b> ${delta(t.mer, p.mer, { kind: 'ratio' })}</span></div>
    <p class="basis">New-customer MER: ${money(t.new_rev)} first-order sales / ${money(t.spend)} = ${ratio(t.amer)} (email first orders in)</p>`;
  if (['store_mer', 'amer'].includes(m.id)) return `<p class="sv-title">Formula</p>${formula}<p class="sv-title">Ad spend by source</p>${spendTree()}<p class="sv-title">Store sales</p>${ladder()}`;
  if (['ad_spend', 'cac'].includes(m.id)) return `<p class="sv-title">Ad spend by source</p>${spendTree()}`;
  if (m.id === 'store_sales') return `<p class="sv-title">Gross to net</p>${ladder()}`;
  const c = D.store.cur, pv = D.store.prev;
  return `<p class="sv-title">New and returning</p><table class="tbl"><thead><tr><th></th><th class="n">Orders</th><th class="n">Sales</th><th class="n ph-x">AOV</th><th class="n ph-x">Then (orders)</th></tr></thead><tbody>
    <tr><td><span class="chip new">New</span></td><td class="n">${int(c.new_orders)}</td><td class="n">${money(c.new_revenue)}</td><td class="n ph-x">${money(c.new_revenue / c.new_orders)}</td><td class="n ph-x muted">${int(pv.new_orders)}</td></tr>
    <tr><td><span class="chip">Returning</span></td><td class="n">${int(c.returning_orders)}</td><td class="n">${money(c.returning_revenue)}</td><td class="n ph-x">${money(c.returning_revenue / c.returning_orders)}</td><td class="n ph-x muted">${int(pv.returning_orders)}</td></tr>
    </tbody><tfoot><tr><td>Total</td><td class="n">${int(c.orders)}</td><td class="n">${money(c.revenue)}</td><td class="n ph-x">${money(c.aov)}</td><td class="n ph-x">${int(pv.orders)}</td></tr></tfoot></table>`;
}
function viewOrders(m) {
  const c = D.store.cur;
  if (isMeta(m.id) && ordersBuilt(m.id)) {
    const o = D.orders.slice(0, 40);
    return `<div class="sum-strip"><div><span class="basis">Credited purchases</span><div class="fv-small fig-value">${int(D.meta.cur.purchases)}</div><span class="basis">${money(D.meta.cur.revenue)} = header</span></div>
      <div><span class="basis">New vs returning</span><div class="share" style="margin-top:10px"><i style="width:60%;background:var(--ahead)"></i><i style="width:40%" class="hatch"></i></div></div><div><span class="basis">Days click to order</span><div class="basis" style="margin-top:8px">Most within 1 day</div></div></div>
      <p class="basis">Showing the 40 newest orders read for BF Bundle | Video A. Totals cover all ${int(D.meta.cur.purchases)}. No names, emails or addresses.</p>${ordersTable(o)}`;
  }
  const T = state.range === 'today' ? D.live.today : null;
  return `<div class="sum-strip">
      <div><span class="basis">Orders and sum</span><div class="fv-small fig-value" style="margin-top:2px">${int(T ? T.orders : c.orders)}</div><span class="basis">${money(T ? T.sales : c.revenue)} = Store sales</span></div>
      <div><span class="basis">New vs returning</span>${T ? '<div class="basis" style="margin-top:8px">Not in the live read</div>' : `<div class="share" style="margin-top:10px"><i style="width:${c.new_orders / c.orders * 100}%;background:var(--ahead)"></i><i style="width:${c.returning_orders / c.orders * 100}%" class="hatch"></i></div><span class="basis">New ${int(c.new_orders)} | Returning ${int(c.returning_orders)}</span>`}</div>
      <div><span class="basis">Days from click to order</span><div class="basis" style="margin-top:8px">Not read for store orders</div></div>
    </div>
    <div class="empty-note">Order rows behind store sales are not listed yet. Orders behind a credited result open from Breakdown, then Meta, then an ad.</div>`;
}
export function ordersTable(o) {
  return `<div style="overflow:auto" role="region" tabindex="0" aria-label="Orders"><table class="tbl"><thead><tr><th>Order</th><th>Date</th><th></th><th class="n">Total</th><th class="ph-x">Clicked</th><th class="n ph-x">Days to order</th></tr></thead><tbody>
    ${o.map(x => { const dd = Math.round((new Date(x.date) - new Date(x.click_date)) / 864e5); return `<tr><td style="font-variant-numeric:tabular-nums">${x.order_id}</td><td>${short(x.date)}</td><td><span class="chip ${x.new ? 'new' : ''}">${x.new ? 'New' : 'Returning'}</span></td><td class="n">${money(x.total)}</td><td class="ph-x">${logo('meta')} ${short(x.click_date)}</td><td class="n ph-x">${dd}</td></tr>`; }).join('')}
  </tbody></table></div>`;
}

function afterView(wrap, m, v, el, entry) {
  const pinsByDate = d => D.changes.filter(c => c.date === d);
  if (v === 'bars') {
    const day = wrap.querySelector('#sv-day');
    if (day) { cleanups.push(dayPanel(day, hourSlots('sheet-day'))); return; }
    const host = wrap.querySelector('#sv-bars');
    const ratioM = m.unit === 'ratio';
    const goalSteps = m.id === 'store_mer' ? [{ from: 0, value: 2.5, label: 'Store MER goal 2.50x' }, { from: 5, value: 2.6, label: 'Sale plan 2.60x' }] : m.goal ? [{ from: 0, value: m.goal.value, label: m.goal.label }] : null;
    const parts = m.id === 'store_mer' ? [{ label: 'Sales', values: D.rows.map(r => r.sales), cls: 'ch-store' }, { label: 'Spend', values: D.rows.map(r => r.spend), cls: 'ch-spend' }] : null;
    let sel = null;
    const draw = () => {
      cleanups.forEach(f => f()); cleanups = [];
      cleanups.push(barsChart(host, {
        id: 'sheet-bars-' + m.id, values: m.series, cmp: m.prevSeries, labels: m.dates.map(d => wd(d) + ' ' + short(d).split(' ')[1]), ratio: ratioM,
        color: ratioM ? 'ink' : isMeta(m.id) ? 'meta' : 'store', goalSteps, parts, weekend: m.dates.map(d => [0, 6].includes(new Date(d + 'T12:00').getDay())),
        pins: m.dates.map(pinsByDate), selected: sel, fmt: fmtV(m), fmtAxis: ratioM ? (x => x.toFixed(1) + 'x') : m.unit === 'count' ? int : compactMoney,
        aria: `${m.name} by day. Use left and right arrows to read each day.`,
        tip: i => `<div class="tt">${wd(m.dates[i])} ${short(m.dates[i])}</div><div class="r"><span>Now</span>${fmtV(m)(m.series[i])}</div><hr><div class="r"><span>${short(D.prevRows[i].date)}</span>${fmtV(m)(m.prevSeries[i])}</div>`,
        readout: i => `${wd(m.dates[i])} ${short(m.dates[i])}: ${fmtV(m)(m.series[i])}, was ${fmtV(m)(m.prevSeries[i])}`,
        onSelect: i => { sel = sel === i ? null : i; setQ({ sday: sel == null ? null : m.dates[i] }); draw(); const s = wrap.querySelector('#sv-sel'); if (s) s.textContent = sel == null ? '' : `Selected ${wd(m.dates[i])} ${short(m.dates[i])}. Breakdown and Orders narrow to this day.`; },
        onPin: i => openSheet('change', pinsByDate(m.dates[i])[0].id, { from: el.querySelector('.sheet-body') }),
      }));
    };
    draw();
  }
  if (v === 'comparison') {
    const host = wrap.querySelector('#sv-cmp'); if (!host) return;
    cleanups.push(lineCompare(host, { id: 'sheet-cmp-' + m.id, now: m.series, then: m.prevSeries, labels: m.dates.map(d => wd(d)), fmt: fmtV(m), fmtAxis: m.unit === 'ratio' ? (x => x.toFixed(2) + 'x') : m.unit === 'count' ? int : compactMoney,
      color: m.unit === 'ratio' ? 'var(--ink)' : isMeta(m.id) ? 'var(--p-meta)' : 'var(--store-cap)', aria: `${m.name}, now against then` }));
  }
  if (v === 'breakdown') {
    wrap.querySelectorAll('[data-tog]').forEach(b => b.addEventListener('click', () => {
      const open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', open); b.classList.toggle('open', open);
      wrap.querySelectorAll('.kid-' + b.dataset.tog).forEach(r => { r.hidden = !open; });
    }));
  }
}

/* hour slots for the day panel (today) */
export function hourSlots(id) {
  const H = D.live.hours, cum = D.cum;
  const slots = Array.from({ length: 24 }, (_, h) => {
    const x = H.find(k => k.hour === h), c = cum.find(k => k.hour === h);
    const lab = h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : (h - 12) + 'p';
    return { label: lab, tick: h % 3 === 0 ? lab : '', sales: x ? x.sales : null, spend: x ? x.spend : null, mer: c ? c.mer : null, partial: h === 12, pins: [] };
  });
  return {
    id, mode: 'hour', slots, tall: true, goalSteps: [{ from: 0, value: 2.6, label: 'Sale plan 2.60x' }], lines: [{ value: 2.0, label: 'Break-even 2.00x' }],
    cmpMissing: "Yesterday's hours are not stored",
    aria: 'Sales, MER so far and ad spend by hour, today. Use left and right arrows to read each hour.',
    tip: i => { const s = slots[i]; if (s.sales == null) return `<div class="tt">${s.label}</div><div>Hour not reached yet</div>`; return `<div class="tt">${s.label}${s.partial ? ', so far' : ''}</div><div class="r"><span>Sales</span>${moneyTxt(s.sales)}</div><div class="r"><span>Ad spend</span>${moneyTxt(s.spend)}</div><div class="r"><span>MER so far</span>${s.mer.toFixed(2)}x</div><hr><div class="r"><span>Yesterday</span>not stored</div>`; },
    readout: i => { const s = slots[i]; return s.sales == null ? `${s.label}: not reached yet` : `${s.label}: ${moneyTxt(s.sales)} sales, ${moneyTxt(s.spend)} spend, MER so far ${s.mer.toFixed(2)}x`; },
  };
}
const moneyTxt = v => '$' + (v >= 1000 ? int(v) : v.toLocaleString('en-US'));

/* ---- change sheet (stacks on top) ---- */
registerSheet('change', (el, id) => {
  const c = D.changes.find(x => x.id === id) || D.changes[0];
  el.innerHTML = `<div class="handle" aria-hidden="true"></div>
    <header class="sheet-head"><div class="sh-r1"><button class="icon-btn" type="button" data-act="back" aria-label="Back">${ic('arrow-left', 18)}</button>
      <h2 class="t" data-sheet-title id="ch-${c.id}">${logo('meta', 16)} ${esc(c.object_name)}</h2>
      <div class="acts"><button class="icon-btn" type="button" data-act="back" aria-label="Close">${ic('x', 20)}</button></div></div>
      <p class="h3" style="margin-top:6px">${esc(c.summary)}</p>
      <p class="basis">${short(c.date)}, ${new Date(c.event_time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' })} Central, by ${esc(c.actor)}${c.id === 'act_nl_1' ? '. Meta’s echo of this write is folded into this row.' : ''}</p></header>
    <div class="sheet-body"><div class="view">
      <p class="sv-title">Why</p><p>${esc(c.reason || 'No reason written.')}</p>
      ${c.client_why ? `<p class="sv-title">What the client reads</p><p class="ink2">${esc(c.client_why)}</p>` : ''}
      <p class="sv-title">What happened after</p><div class="empty-note">Too soon to read. A change is read 3 days after, against the 3 days before.</div>
    </div></div>
    <footer class="sheet-foot">${c.date === '2026-11-27' ? `<button class="btn" type="button" data-act="undo">${ic('arrow-back-up', 16)}Undo</button>` : '<span class="basis">Undo is offered for 24 hours.</span>'}</footer>`;
  el.onclick = e => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'back') history.back();
    if (a === 'undo') toast('Sample: Undo would set BFCM 2026 back to $1,200/day and log it.');
  };
});
