/* The metrics layer. The ONLY place a number is worked out. Pages print what it returns.
   Every function takes (brand, win, opts) and returns a Metric (spec 2.1): value, source, window, asOf, state,
   compare, goal, series, breakdown, attribution, ordersRoute, definition.
     opts: { compare: 'none'|'previous'|'year', series: bool, breakdown: bool, model, fresh: bool, goal: bool }
   Rules:
     spend is read from the ad platform itself (Meta, Google, TikTok), never Triple Whale's blended spend
     attributed numbers follow the attribution picker; spend and delivery never do
     store numbers are Shopify when it covers the window, else Triple Whale, and the source says so
     a value that cannot be read is null with a state, never 0 and never a sample value
   Nothing here touches the DOM. Tests run it in node with data.setReader(). */

import { load, brandObj, enc, num, okNum } from './reads.js';
import { isSample, setReader } from './data.js';
import { CATALOG } from './defs.js';
import { src, SOURCES, attribution, modelOf, modelLabel } from './sources.js';
import { windowFor, compareWindow, choice, addDays, localDate, DEFAULT_TZ } from './window.js';
import { goalFor } from './goals.js';
import { relativeTime } from './fmt.js';
import { APP_WRITERS } from './config.js';
import { session } from './session.js';

export { setReader };

const r2 = n => (n == null ? null : Math.round(n * 100) / 100);
const div = (a, b) => (okNum(a) && okNum(b) && +b !== 0 ? +a / +b : null);
const SHELF = { live: 15 * 60e3, nightly: 30 * 3600e3 };
const PLATFORMS = ['meta', 'google', 'tiktok'];
const PNAME = { meta: 'Meta', google: 'Google', tiktok: 'TikTok' };

/* ---------- brands and connections ---------- */
function full(brand) {
  const b = brandObj(brand);
  if (b === 'all') return 'all';
  const s = (session().brands || []).find(x => x.id === b.id);
  return s ? { ...s, ...b, connections: b.connections || s.connections } : b;
}
/** Unknown connections (no list on the brand) count as connected: the read itself then says. */
const has = (b, kind) => !Array.isArray(b.connections) || b.connections.includes(kind);
const cur = b => (b && b.currency) || 'USD';
const winOf = (b, win) => win || windowFor(b === 'all' ? null : b, choice());
const age = win => (win && win.partial ? 60e3 : 5 * 60e3);
const qs = (b, w) => `act=${enc(b.id)}&from=${w.from}&to=${w.to}`;

/* ---------- loaders (shared, cached, deduped) ---------- */
const loadClient = (b, w, o = {}) => load(`/api/client?${qs(b, w)}`, 'profit', { maxAge: age(w), fresh: o.fresh });
const loadOverview = (w, o = {}) => load(`/api/overview?from=${w.from}&to=${w.to}&cmp=prev`, 'profit', { maxAge: age(w), fresh: o.fresh });
const loadStore = (b, w, o = {}) => load(`/api/hub/store?${qs(b, w)}`, 'profit', { maxAge: age(w), fresh: o.fresh });
const loadPaid = (b, platform, w, send = 'lastPlatformClick', o = {}) => load(`/api/hub/paid?platform=${platform}&${qs(b, w)}&cmp=prev&model=${send}`, 'profit', { maxAge: age(w), fresh: o.fresh });
const loadCreative = (b, w, send, o = {}) => load(`/api/hub/creative?${qs(b, w)}&model=${send}`, 'profit', { maxAge: age(w), fresh: o.fresh });
const brandRow = (d, b) => d && Array.isArray(d.brands) ? d.brands.find(x => !x.act_id || x.act_id === b.id) || null : null;
/** The server's prev block covers this compare window (sample data is taken as covering it). */
const prevMatches = (pf, pt, cw, kind) => (isSample() ? !!cw && (!kind || kind === cw.kind) : !!cw && pf === cw.from && pt === cw.to);
/* The server's prev block covers this compare window: by dates on real answers; in sample mode by the block's
   kind (a fixture's prev is always the previous period, so Previous year takes a second read). */
const prevOk = (pw, cw) => prevMatches(pw && pw.from, pw && pw.to, cw, pw && pw.kind);
const paidPrevOk = (d, cw) => prevMatches(d && d.window && d.window.pf, d && d.window && d.window.pt, cw, 'previous');

/* ---------- the Metric envelope ---------- */
function mk(key, b, win, f) {
  const d = CATALOG[key] || {};
  let state = f.state || 'ok', note = f.stateNote || null;
  const asOf = f.asOf ? new Date(f.asOf).toISOString() : null;
  if (state === 'ok' && f.value == null) { state = 'pending'; note = note || 'Not synced for this window yet'; }
  if (state === 'ok' && asOf && !isSample()) {
    const shelf = win.partial ? SHELF.live : SHELF.nightly;
    if (Date.now() - Date.parse(asOf) > shelf) { state = 'stale'; note = 'Last read ' + relativeTime(asOf); }
  }
  if (state === 'ok' && win.partial) { state = 'partial_day'; note = 'Today so far'; }
  return {
    key, label: f.label || d.label || key, value: f.value == null || !isFinite(f.value) ? null : f.value, format: f.format || d.format || 'count', currency: cur(b),
    source: f.source || null, window: win, asOf, state, stateNote: note, compare: f.compare || null, goal: f.goal || null,
    series: f.series || null, compareSeries: f.compareSeries || null, breakdown: f.breakdown || null, includes: f.includes || null,
    attribution: f.attribution || null, ordersRoute: f.ordersRoute || null, definition: { text: d.definition || null, formula: d.formula || null },
    brandId: b === 'all' ? 'all' : b.id,
  };
}
const errMetric = (key, b, win, e, source = null) => mk(key, b, win, { value: null, state: 'error', stateNote: (e && e.message) || String(e || 'Could not load'), source });
const notConnected = (key, b, win, what, source) => mk(key, b, win, { value: null, state: 'not_connected', stateNote: what + ' is not connected', source });

/** Compare = { kind, window, value, delta, deltaPct, better } */
function compareOf(key, now, then, kind, cw) {
  if (!cw) return null;
  const better = (CATALOG[key] || {}).better;
  const delta = okNum(now) && okNum(then) ? now - then : null;
  return { kind, window: cw, value: okNum(then) ? +then : null, delta: r2(delta), deltaPct: delta != null && then ? delta / Math.abs(then) : null,
    better: delta == null || delta === 0 || !better ? null : better === 'up' ? delta > 0 : delta < 0 };
}
const compareKind = opts => (opts && opts.compare && opts.compare !== 'none' ? opts.compare : null);
const seriesOf = (rows, fn) => (Array.isArray(rows) && rows.length ? rows.map(r => ({ date: r.date, value: fn(r) })) : null);

/* Breakdown = { kind, rows: [{ id, label, value, format, source, share, negative, children }], total, sumsToValue } */
function sumBreakdown(rows, total, format, { other = 'Other', otherSource = null } = {}) {
  const parts = rows.filter(r => r && r.value != null).map(r => ({ id: r.id, label: r.label, value: r2(r.value), format: r.format || format, source: r.source || null, negative: !!r.negative, children: r.children || null }));
  const sum = parts.reduce((t, r) => t + (r.negative ? -r.value : r.value), 0);
  if (okNum(total) && Math.abs(total - sum) > 0.005) {
    const gap = total - sum;
    parts.push({ id: 'other', label: other, value: r2(Math.abs(gap)), format, source: otherSource, negative: gap < 0, children: null });
  }
  parts.forEach(r => { r.share = okNum(total) && total ? r.value / total : null; });
  return { kind: 'sum', rows: parts, total: r2(total), sumsToValue: true };
}
const formula = (rows, total) => ({ kind: 'formula', rows, total, sumsToValue: false });

/* ---------- store source ---------- */
function storeSourceOf(d, win) {
  /* today's row is Triple Whale's live read (worker.js), whatever the store source is for the closed days */
  const live = win && win.partial ? 'Today is Triple Whale live' : null;
  if (!d || !d.store_source) return src('triple_whale', live || 'Store source not stated');
  const m = String(d.store_label || '').match(/\(([^)]*)\)/);
  let note = m ? m[1].split(';').pop().trim() : null;
  if (note) note = note.charAt(0).toUpperCase() + note.slice(1);
  if (live && d.store_source === 'shopify') note = [note, live].filter(Boolean).join('. ');
  return d.store_source === 'shopify' ? src('shopify', note) : src('triple_whale', note);
}
const nextDay = d => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
/** The closed days in a window with no row: an unsynced day is absent from rows, never a row of nulls. */
function missingDays(rows, win) {
  if (!win || !win.from || !win.to || !Array.isArray(rows)) return [];
  const have = new Set(rows.filter(r => r && r.sales != null).map(r => r.date));
  const out = [];
  for (let d = win.from; d <= win.to; d = nextDay(d)) { if (win.partial && d === win.to) break; if (!have.has(d)) out.push(d); }
  return out;
}

/* ======================= store ======================= */
const STORE_FIELD = { store_sales: 'sales', orders: 'orders', new_customers: 'new_orders', aov: 'aov' };
async function overviewSum(key, win, opts, pick) {
  const o = await loadOverview(win, opts);
  if (!o.data) return { fail: errMetric(key, 'all', win, o.error) };
  const mine = new Set((session().brands || []).map(b => b.id));
  const accts = (o.data.accounts || []).filter(a => !mine.size || mine.has(a.act_id));
  const rows = accts.map(a => ({ id: a.act_id, label: a.name, ...pick(a.window || {}, a) }));
  const total = rows.reduce((t, r) => t + (r.value || 0), 0);
  const cw = compareKind(opts) ? compareWindow(win, opts.compare) : null;
  const prevRows = accts.map(a => pick(a.prev || {}, a));
  const then = cw && accts.every(a => prevOk(a.prev_window, cw)) ? prevRows.reduce((t, r) => t + (r.value || 0), 0) : null;
  return { o, accts, rows, total, then, cw };
}

async function storeMetric(key, brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  const field = STORE_FIELD[key];
  if (b === 'all') {
    const s = await overviewSum(key, win, opts, w => ({ value: num(w[field === 'aov' ? 'sales' : field]), orders: num(w.orders) }));
    if (s.fail) return s.fail;
    const value = key === 'aov' ? div(s.total, s.rows.reduce((t, r) => t + (r.orders || 0), 0)) : s.total;
    return mk(key, b, win, { value, source: src('shopify', 'Each brand from its own store source'), asOf: s.o.asOf,
      breakdown: key === 'aov' ? null : sumBreakdown(s.rows.map(r => ({ ...r, source: storeSourceOf(s.accts.find(a => a.act_id === r.id)) })), s.total, CATALOG[key].format),
      compare: s.cw && key !== 'aov' ? compareOf(key, value, s.then, opts.compare, s.cw) : null });
  }
  if (!has(b, 'shopify') && !has(b, 'triple_whale')) return notConnected(key, b, win, 'The store', src('shopify'));
  const c = await loadClient(b, win, opts);
  if (!c.data) return errMetric(key, b, win, c.error, src('shopify'));
  const d = c.data, t = d.totals || null, source = storeSourceOf(d, win);
  let value = t ? num(key === 'aov' ? (t.aov ?? div(t.sales, t.orders)) : t[field]) : null;
  let state = 'ok', stateNote = null;
  const missing = d.empty ? [] : missingDays(d.rows, win);
  if (missing.length) { state = 'pending'; stateNote = `${source.name} has not synced ${missing.length} of ${win.days} days yet`; }
  if (d.empty) value = null;
  const f = { value, source, asOf: d.live_as_of || c.asOf, state, stateNote };
  if (opts.series !== false) f.series = seriesOf(d.rows, r => (key === 'aov' ? div(r.sales, r.orders) : num(r[field])));
  /* compare: the overview's prev block when it covers the window, else a second read */
  const kind = compareKind(opts), cw = kind && win.preset !== 'today' ? compareWindow(win, kind) : null;
  /* compare: a second /api/client read for the compare window (one brand, never the all-brands overview) */
  if (cw) {
    const p = await loadClient(b, cw, opts);
    const pt = p.data && p.data.totals;
    f.compare = compareOf(key, value, pt ? num(key === 'aov' ? (pt.aov ?? div(pt.sales, pt.orders)) : pt[field]) : null, kind, cw);
    if (p.data && opts.series !== false) f.compareSeries = seriesOf(p.data.rows, r => (key === 'aov' ? div(r.sales, r.orders) : num(r[field])));
  }
  if (key === 'store_sales' || key === 'orders') {
    const s = await loadStore(b, win, opts);
    const st = brandRow(s.data, b), sc = st && st.cur;
    if (sc) {
      const amazon = num(sc.amazon && sc.amazon.sales), tts = num(sc.tiktok_shop && sc.tiktok_shop.sales);
      f.includes = 'Website only';
      if (opts.breakdown !== false && key === 'store_sales' && okNum(sc.gross)) {
        f.breakdown = sumBreakdown([
          { id: 'gross', label: 'Gross sales', value: num(sc.gross), source: src('shopify') },
          { id: 'discounts', label: 'Discounts', value: num(sc.discounts), negative: true, source: src('shopify') },
          { id: 'returns', label: 'Returns', value: num(sc.returns), negative: true, source: src('shopify') },
          { id: 'shipping', label: 'Shipping charged', value: num(sc.shipping), source: src('shopify') },
        ], value, 'money', { other: 'Not matched' });
        if (amazon > 0 || tts > 0) f.breakdown.note = `Not included: ${amazon > 0 ? 'Amazon' : ''}${amazon > 0 && tts > 0 ? ' and ' : ''}${tts > 0 ? 'TikTok Shop' : ''}`;
      }
      if (opts.breakdown !== false && key === 'orders' && okNum(sc.new_orders)) {
        f.breakdown = sumBreakdown([{ id: 'new', label: 'New customers', value: num(sc.new_orders), source }, { id: 'returning', label: 'Returning customers', value: num(sc.returning_orders), source }], value, 'count');
      }
    }
  }
  if (key === 'aov' && opts.breakdown !== false && t) {
    f.breakdown = formula([{ id: 'sales', label: 'Store sales', value: num(t.sales), format: 'money', source, op: null }, { id: 'orders', label: 'Orders', value: num(t.orders), format: 'count', source, op: '÷' }], value);
  }
  if (opts.goal !== false && key === 'store_sales' && (win.preset === 'mtd' || win.preset === 'last-month')) f.goal = await goalFor(b, 'sales', { date: win.to, from: win.from, preset: win.preset });
  return mk(key, b, win, f);
}
export const storeSales = (b, w, o) => storeMetric('store_sales', b, w, o);
export const orders = (b, w, o) => storeMetric('orders', b, w, o);
export const newCustomers = (b, w, o) => storeMetric('new_customers', b, w, o);
export const aov = (b, w, o) => storeMetric('aov', b, w, o);

/* ======================= spend ======================= */
const SPEND_KEY = { meta: 'meta_spend', google: 'google_spend', tiktok: 'tiktok_spend' };
function campaignRows(c, field, source) {
  /* obj is the kind ('sales' | 'leads' | 'reach'); objective is Meta's raw value (OUTCOME_LEADS) */
  return (c.campaigns || []).map(x => ({ id: x.id, label: x.name, value: num(x[field]), source, objective: x.obj || null }));
}

/** One platform's spend, from the platform. */
export async function platformSpend(brand, platform, win, opts = {}) {
  const key = SPEND_KEY[platform] || platform + '_spend';
  const b = full(brand); win = winOf(b, win);
  const source = src(platform);
  if (b === 'all') {
    /* The overview's google_spend is Triple Whale's ga_adCost and it has no tiktok_spend: TikTok comes from each
       brand's channels[] row. Both say they are read through Triple Whale. */
    const field = platform + '_spend';
    const via = platform === 'meta' ? source : src(platform, `${PNAME[platform]} Ads spend, read through Triple Whale`);
    const s = await overviewSum(key, win, opts, (w, a) => ({ value: platform === 'tiktok' ? num(((a.channels || []).find(c => c.id === 'tiktok') || {}).spend) : num(w[field]) }));
    if (s.fail) return s.fail;
    if (platform !== 'meta') return mk(key, b, win, { value: s.rows.some(r => r.value != null) ? s.total : null, source: via, asOf: s.o.asOf,
      breakdown: sumBreakdown(s.rows.map(r => ({ ...r, source: via })), s.total, 'money'), compare: platform === 'google' && s.cw ? compareOf(key, s.total, s.then, opts.compare, s.cw) : null });
    return mk(key, b, win, { value: s.rows.some(r => r.value != null) ? s.total : null, source, asOf: s.o.asOf,
      breakdown: sumBreakdown(s.rows.map(r => ({ ...r, source })), s.total, 'money'), compare: s.cw ? compareOf(key, s.total, s.then, opts.compare, s.cw) : null });
  }
  if (!has(b, platform)) return notConnected(key, b, win, PNAME[platform] || platform, source);
  const kind = compareKind(opts), cw = kind ? compareWindow(win, kind) : null;
  const paid = await loadPaid(b, platform, win, 'lastPlatformClick', opts);
  const row = brandRow(paid.data, b);
  const f = { source, asOf: paid.asOf };
  /* Google and TikTok: the platform's own read first; the pass-through (hub/paid) only when it does not answer */
  if (platform === 'google' || platform === 'tiktok') {
    const path = platform === 'google' ? `/api/google/ads?${qs(b, win)}` : `/api/tiktok/report?${qs(b, win)}`;
    /* the Google Ads read runs on a daily quota: a closed window keeps its answer 6 hours */
    const own = await load(path, 'ah', { maxAge: win.partial ? age(win) : 6 * 3600e3, fresh: opts.fresh });
    const days = own.data && Array.isArray(own.data.days) ? own.data.days : null;
    const ownTotal = days ? days.reduce((t, d) => t + (num(d.spend) || 0), 0) : own.data ? num((own.data.totals && own.data.totals.spend) ?? own.data.spend) : null;
    if (ownTotal != null) {
      f.value = r2(ownTotal); f.asOf = own.asOf;
      if (days && opts.series !== false) f.series = days.map(d => ({ date: d.date, value: num(d.spend) }));
    } else if (row && row.cur) {
      f.value = num(row.cur.spend); f.source = src(platform, `${PNAME[platform]} Ads spend, read through Triple Whale`);
    } else return paid.error ? errMetric(key, b, win, paid.error, source) : mk(key, b, win, { value: null, source });
  } else {
    if (!row) return paid.error ? errMetric(key, b, win, paid.error, source) : mk(key, b, win, { value: null, source });
    f.value = num(row.cur && row.cur.spend);
  }
  if (row && !f.series && opts.series !== false) f.series = seriesOf(row.series, r => num(r.spend));
  if (row && opts.breakdown !== false) {
    if (platform === 'meta' && row.cur && okNum(row.cur.lead_spend) && +row.cur.lead_spend > 0) {
      const rows = campaignRows(row, 'spend', source);
      const leads = rows.filter(r => r.objective === 'leads'), sales = rows.filter(r => r.objective !== 'leads');
      f.breakdown = sumBreakdown([
        { id: 'sales_ads', label: 'Sales ads', value: num(row.cur.sales_spend), source, children: sumBreakdown(sales, num(row.cur.sales_spend), 'money').rows },
        { id: 'lead_ads', label: 'Lead ads', value: num(row.cur.lead_spend), source, children: sumBreakdown(leads, num(row.cur.lead_spend), 'money').rows },
      ], f.value, 'money');
    } else f.breakdown = sumBreakdown(campaignRows(row, 'spend', source), f.value, 'money', { other: 'Campaigns not listed' });
  }
  if (cw && win.preset !== 'today') {
    if (row && row.prev && paid.data && paidPrevOk(paid.data, cw)) f.compare = compareOf(key, f.value, num(row.prev.spend), kind, cw);
    else { const p = await platformSpend(b, platform, cw, { ...opts, compare: 'none', breakdown: false }); f.compare = compareOf(key, f.value, p.value, kind, cw); f.compareSeries = p.series; }
  }
  return mk(key, b, win, f);
}

/** Every connected platform's spend plus extra ad costs. Never Triple Whale blended spend. Rows sum to the value. */
export async function adSpend(brand, win, opts = {}) {
  const key = 'ad_spend';
  const b = full(brand); win = winOf(b, win);
  const source = src('mixed');
  if (b === 'all') {
    /* Meta from Meta; Google is Triple Whale's ga_adCost; TikTok, Pinterest and Amazon ads from channels[]
       (read through Triple Whale). The prev block has no channel spend, so the compare is left out when
       channel spend is in the value. */
    const OTHER = ['tiktok', 'pinterest', 'amazon'];
    const chan = (a, id) => num((((a && a.channels) || []).find(c => c.id === id) || {}).spend);
    const s = await overviewSum(key, win, opts, (w, a) => {
      const parts = { meta: num(w.meta_spend), google: num(w.google_spend), extra: num(w.ad_expense) };
      OTHER.forEach(k => { parts[k] = chan(a, k); });
      return { value: Object.values(parts).reduce((t, v) => t + (v || 0), 0), parts };
    });
    if (s.fail) return s.fail;
    const LBL = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', pinterest: 'Pinterest', amazon: 'Amazon ads', extra: 'Extra ad costs' };
    const srcOf = k => (k === 'extra' ? src('app', 'Brand costs') : k === 'meta' ? src('meta') : src(k in SOURCES ? k : 'triple_whale', `${LBL[k]} spend, read through Triple Whale`));
    const rows = s.rows.map(r => ({ id: r.id, label: r.label, value: r.value, source,
      children: sumBreakdown(Object.keys(LBL).filter(k => r.parts[k] > 0).map(k => ({ id: k, label: LBL[k], value: r.parts[k], source: srcOf(k) })), r.value, 'money').rows }));
    const chanSpend = s.rows.some(r => OTHER.some(k => r.parts[k] > 0));
    return mk(key, b, win, { value: s.total, source, asOf: s.o.asOf, breakdown: sumBreakdown(rows, s.total, 'money'), compare: s.cw && !chanSpend ? compareOf(key, s.total, s.then, opts.compare, s.cw) : null });
  }
  const sub = { ...opts, compare: opts.compare, series: opts.series, breakdown: opts.breakdown !== false };
  const live = PLATFORMS.filter(p => has(b, p));
  const [plats, client, all] = await Promise.all([
    Promise.all(live.map(p => platformSpend(b, p, win, sub))),
    loadClient(b, win, opts),
    loadPaid(b, 'all', win, 'lastPlatformClick', opts),
  ]);
  const rows = [];
  const notes = [];
  plats.forEach((m, i) => {
    if (m.value != null) rows.push({ id: live[i], label: PNAME[live[i]], value: m.value, source: m.source, children: m.breakdown ? m.breakdown.rows : null });
    else if (m.state !== 'not_connected') notes.push(`${PNAME[live[i]]}: ${m.stateNote || m.state}`);
  });
  const allRow = brandRow(all.data, b);
  for (const r of (allRow && allRow.rows) || []) {
    if (PLATFORMS.includes(r.id) || !(num(r.spend) > 0)) continue;
    rows.push({ id: r.id, label: r.label || r.id, value: num(r.spend), source: src(r.id in SOURCES ? r.id : 'triple_whale', `${r.label || r.id} spend, read through Triple Whale`) });
  }
  const t = client.data && client.data.totals;
  const extra = t ? num(t.ad_expense) : null;
  if (extra > 0) rows.push({ id: 'extra', label: 'Extra ad costs', value: extra, source: src('app', 'Brand costs') });
  const value = rows.length ? r2(rows.reduce((s, r) => s + r.value, 0)) : null;
  const stamps = [client.asOf, ...plats.map(m => Date.parse(m.asOf) || null)].filter(Boolean);
  const f = { value, source, asOf: stamps.length ? Math.min(...stamps) : null };
  if (notes.length) { f.state = value == null ? 'pending' : 'ok'; f.stateNote = notes.join('. '); }
  /* a finding, not hidden: the store read's own spend disagrees by more than 1% */
  if (t && okNum(t.spend) && value && Math.abs(t.spend - value) / value > 0.01) {
    f.stateNote = [f.stateNote, `The store read says $${Math.round(t.spend).toLocaleString('en-US')} of ad spend; the platforms say $${Math.round(value).toLocaleString('en-US')}`].filter(Boolean).join('. ');
  }
  if (opts.breakdown !== false) f.breakdown = sumBreakdown(rows, value, 'money');
  /* the series from the platform reads themselves (the same numbers as the value), plus extra ad costs by day */
  if (opts.series !== false) {
    const by = new Map();
    const addS = (date, v) => { if (date && okNum(v)) by.set(date, (by.get(date) || 0) + +v); };
    plats.forEach(m => (m.series || []).forEach(p => addS(p.date, p.value)));
    ((client.data && client.data.rows) || []).forEach(r => addS(r.date, r.ad_expense));
    if (by.size > 1) f.series = [...by.keys()].sort().map(d => ({ date: d, value: r2(by.get(d)) }));
  }
  const kind = compareKind(opts), cw = kind && win.preset !== 'today' ? compareWindow(win, kind) : null;
  if (cw) {
    const thenPlats = plats.map(m => (m.compare ? m.compare.value : null));
    const pc = await loadClient(b, cw, opts);
    let thenExtra = (pc.data && pc.data.totals && num(pc.data.totals.ad_expense)) || 0;
    /* the other platforms' prior spend (Pinterest, Amazon ads) when the hub's prev window is this one */
    if (allRow && paidPrevOk(all.data, cw)) for (const r of allRow.rows || []) if (!PLATFORMS.includes(r.id) && num(r.spend) > 0) thenExtra += num(r.prev_spend) || 0;
    const then = thenPlats.some(v => v != null) ? thenPlats.reduce((s, v) => s + (v || 0), 0) + thenExtra : null;
    f.compare = compareOf(key, value, then, kind, cw);
  }
  if (opts.goal !== false && (win.preset === 'mtd' || win.preset === 'last-month')) f.goal = await goalFor(b, 'spend', { date: win.to, from: win.from, preset: win.preset });
  return mk(key, b, win, f);
}

/* ======================= ratios over the store ======================= */
async function storeRatio(key, brand, win, opts, topFn, bottomFn) {
  const b = full(brand); win = winOf(b, win);
  const inner = { ...opts, breakdown: false, goal: false };
  const [top, bottom] = await Promise.all([topFn(b, win, inner), bottomFn(b, win, inner)]);
  const n = top, d = bottom;
  const value = div(top.value, bottom.value);
  const bad = [n, d].find(m => m.state === 'error' || m.state === 'not_connected');
  const f = { value, source: src('app', `${top.label} over ${bottom.label}`), asOf: [n.asOf, d.asOf].filter(Boolean).sort()[0] || null };
  if (bad) { f.state = bad.state === 'error' ? 'error' : 'pending'; f.stateNote = `${bad.label}: ${bad.stateNote}`; }
  else if (n.state === 'pending' || d.state === 'pending') { f.state = 'pending'; f.stateNote = (n.state === 'pending' ? n : d).stateNote; }
  if (bottom.value === 0) { f.state = 'pending'; f.stateNote = `No ${bottom.label.toLowerCase()} in this window`; }
  if (key === 'new_customer_mer') f.includes = 'Email first orders included';
  if (opts.breakdown !== false) f.breakdown = formula([
    { id: top.key, label: top.label, value: top.value, format: top.format, source: top.source, op: null },
    { id: bottom.key, label: bottom.label, value: bottom.value, format: bottom.format, source: bottom.source, op: '÷' }], value);
  if (opts.series !== false && n.series && d.series && n.series.length === d.series.length) {
    f.series = n.series.map((p, i) => ({ date: p.date, value: div(p.value, d.series[i].value) }));
  }
  if (n.compare && d.compare) f.compare = compareOf(key, value, div(n.compare.value, d.compare.value), n.compare.kind, n.compare.window);
  if (opts.goal !== false && key === 'store_mer') f.goal = await goalFor(b, 'store_mer', { date: win.to, from: win.from, preset: win.preset });
  if (opts.goal !== false && key === 'cac') f.goal = await goalFor(b, 'ncpa', {});
  if (f.goal && f.goal.value == null && key === 'cac') f.goal = null;
  return mk(key, b, win, f);
}
/* New customer sales (not in the catalog as a tile; the top of new customer MER) */
async function newRevenue(brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  if (b === 'all') {
    const s = await overviewSum('new_customer_mer', win, opts, w => ({ value: num(w.new_rev) }));
    if (s.fail) return s.fail;
    return { ...mk('store_sales', b, win, { value: s.total, source: src('triple_whale', 'New and returning split'), asOf: s.o.asOf, compare: s.cw ? compareOf('store_sales', s.total, s.then, opts.compare, s.cw) : null }), key: 'new_rev', label: 'New customer sales' };
  }
  const c = await loadClient(b, win, opts);
  if (!c.data) return { ...errMetric('store_sales', b, win, c.error), key: 'new_rev', label: 'New customer sales' };
  const t = c.data.totals;
  const f = { value: t ? num(t.new_rev) : null, source: src('triple_whale', 'The new and returning split is Triple Whale’s'), asOf: c.asOf, series: seriesOf(c.data.rows, r => num(r.new_rev)) };
  const kind = compareKind(opts), cw = kind && win.preset !== 'today' ? compareWindow(win, kind) : null;
  if (cw) {
    const p = await loadClient(b, cw, opts);
    f.compare = compareOf('store_sales', f.value, p.data && p.data.totals ? num(p.data.totals.new_rev) : null, kind, cw);
  }
  return { ...mk('store_sales', b, win, f), key: 'new_rev', label: 'New customer sales' };
}
export const storeMer = (b, w, o = {}) => storeRatio('store_mer', b, w, o, storeSales, adSpend);
export const newCustomerMer = (b, w, o = {}) => storeRatio('new_customer_mer', b, w, o, newRevenue, adSpend);
export const cac = (b, w, o = {}) => storeRatio('cac', b, w, o, adSpend, newCustomers);

/* ======================= attributed ======================= */
/** The model for this brand: a Triple Whale model on a brand without Triple Whale is refused, not swapped. */
const modelFor = opts => modelOf((opts && opts.model) || attribution());

/** Sales credited to a platform by the attribution model in use. */
export async function creditedSales(brand, platform, win, opts = {}) {
  const key = platform + '_sales';
  const b = full(brand); win = winOf(b, win);
  const m = modelFor(opts);
  const source = m.tw ? src('triple_whale', m.label) : src(platform, `${PNAME[platform]}’s own count`);
  if (b === 'all') {
    if (m.id !== 'tw_pixel') return mk(key, b, win, { value: null, source, state: 'pending', stateNote: 'This model is read per brand only', attribution: m.id });
    const s = await overviewSum(key, win, opts, (w, a) => ({ value: num(((a.channels || []).find(c => c.id === platform) || {}).revenue) }));
    if (s.fail) return s.fail;
    return mk(key, b, win, { value: s.total, source, asOf: s.o.asOf, attribution: m.id, breakdown: sumBreakdown(s.rows.map(r => ({ ...r, source })), s.total, 'money') });
  }
  if (!has(b, platform)) return notConnected(key, b, win, PNAME[platform], source);
  if (m.tw && !has(b, 'triple_whale')) return mk(key, b, win, { value: null, source, state: 'not_connected', stateNote: 'No Triple Whale on this brand. Pick the platform model.', attribution: m.id });
  const paid = await loadPaid(b, platform, win, m.send, opts);
  const row = brandRow(paid.data, b);
  if (!row) return paid.error ? errMetric(key, b, win, paid.error, source) : mk(key, b, win, { value: null, source, attribution: m.id });
  const value = num(row.cur && row.cur[m.revenue]);
  const f = { value, source, asOf: paid.asOf, attribution: m.id };
  if (opts.series !== false) f.series = seriesOf(row.series, r => num(r[m.revenue]));
  if (opts.breakdown !== false) f.breakdown = sumBreakdown(campaignRows(row, m.revenue, source), value, 'money', { other: 'Ads now off or not matched', otherSource: source });
  if (m.tw) f.ordersRoute = { brandId: b.id, from: win.from, to: win.to, model: m.send, by: 'platform', id: platform };
  const kind = compareKind(opts), cw = kind && win.preset !== 'today' ? compareWindow(win, kind) : null;
  if (cw) {
    if (row.prev && paidPrevOk(paid.data, cw)) f.compare = compareOf(key, value, num(row.prev[m.revenue]), kind, cw);
    else { const p = await creditedSales(b, platform, cw, { ...opts, compare: 'none', breakdown: false }); f.compare = compareOf(key, value, p.value, kind, cw); f.compareSeries = p.series; }
  }
  return mk(key, b, win, f);
}

/* ROAS and CPA: the credited part and the spend from the SAME hub/paid answer, so a numerator never meets a
   different spend set. */
async function platformRatio(kind, brand, platform, win, opts = {}) {
  const key = platform + '_' + kind;
  const b = full(brand); win = winOf(b, win);
  const m = modelFor(opts);
  const credit = m.tw ? src('triple_whale', m.label) : src(platform, `${PNAME[platform]}’s own count`);
  const source = src('app', `Credited by ${modelLabel(m.id, platform)}`);
  if (b === 'all') {
    if (m.id !== 'tw_pixel') return mk(key, b, win, { value: null, source, state: 'pending', stateNote: 'This model is read per brand only', attribution: m.id });
    const s = await overviewSum(key, win, opts, (w, a) => { const c = (a.channels || []).find(x => x.id === platform) || {}; return { value: num(c.revenue), spend: num(c.spend), orders: num(c.orders) }; });
    if (s.fail) return s.fail;
    const spend = s.rows.reduce((t, r) => t + (r.spend || 0), 0);
    const value = kind === 'roas' ? div(s.total, spend) : div(spend, s.rows.reduce((t, r) => t + (r.orders || 0), 0));
    return mk(key, b, win, { value, source, asOf: s.o.asOf, attribution: m.id });
  }
  if (!has(b, platform)) return notConnected(key, b, win, PNAME[platform], source);
  if (m.tw && !has(b, 'triple_whale')) return mk(key, b, win, { value: null, source, state: 'not_connected', stateNote: 'No Triple Whale on this brand. Pick the platform model.', attribution: m.id });
  const paid = await loadPaid(b, platform, win, m.send, opts);
  const row = brandRow(paid.data, b);
  if (!row || !row.cur) return paid.error ? errMetric(key, b, win, paid.error, source) : mk(key, b, win, { value: null, source, attribution: m.id });
  /* Meta: sales campaigns only (sales_spend), as the server's own roas / cpa; lead spend buys no sales */
  const spendOf = x => num(platform === 'meta' && okNum(x.sales_spend) ? x.sales_spend : x.spend);
  const pick = x => (kind === 'roas' ? div(x[m.revenue], spendOf(x)) : div(spendOf(x), x[m.purchases]));
  const value = pick(row.cur);
  const f = { value, source, asOf: paid.asOf, attribution: m.id };
  if (opts.breakdown !== false) {
    const salesOnly = platform === 'meta' && okNum(row.cur.sales_spend) && +row.cur.sales_spend !== +row.cur.spend;
    const spendPart = { id: 'spend', label: PNAME[platform] + ' spend' + (salesOnly ? ', sales campaigns only' : ''), value: spendOf(row.cur), format: 'money',
      source: platform === 'meta' ? src('meta', salesOnly ? 'Sales campaigns only. Lead ads are left out.' : null) : src(platform, `${PNAME[platform]} Ads spend, read through Triple Whale`) };
    const credPart = kind === 'roas'
      ? { id: 'credited', label: 'Credited sales', value: num(row.cur[m.revenue]), format: 'money', source: credit }
      : { id: 'purchases', label: 'Credited purchases', value: num(row.cur[m.purchases]), format: 'count', source: credit };
    f.breakdown = formula(kind === 'roas' ? [{ ...credPart, op: null }, { ...spendPart, op: '÷' }] : [{ ...spendPart, op: null }, { ...credPart, op: '÷' }], value);
  }
  if (opts.series !== false) f.series = seriesOf(row.series, pick);
  if (m.tw) f.ordersRoute = { brandId: b.id, from: win.from, to: win.to, model: m.send, by: 'platform', id: platform };
  const ck = compareKind(opts), cw = ck && win.preset !== 'today' ? compareWindow(win, ck) : null;
  if (cw) {
    if (row.prev && paidPrevOk(paid.data, cw)) f.compare = compareOf(key, value, pick(row.prev), ck, cw);
    else { const p = await platformRatio(kind, b, platform, cw, { ...opts, compare: 'none', breakdown: false }); f.compare = compareOf(key, value, p.value, ck, cw); f.compareSeries = p.series; }
  }
  if (opts.goal !== false) { const g = await goalFor(b, kind, { platform }); f.goal = g; }
  return mk(key, b, win, f);
}
export const roas = (b, p, w, o) => platformRatio('roas', b, p, w, o);
export const cpa = (b, p, w, o) => platformRatio('cpa', b, p, w, o);

/* ======================= by key ======================= */
const BY_KEY = {
  store_sales: storeSales, orders, new_customers: newCustomers, aov, ad_spend: adSpend, store_mer: storeMer, new_customer_mer: newCustomerMer, cac,
};
/** metric('meta_roas', brand, win, opts) */
export function metric(key, brand, win, opts = {}) {
  if (BY_KEY[key]) return BY_KEY[key](brand, win, opts);
  const m = /^(meta|google|tiktok)_(spend|sales|roas|cpa)$/.exec(key);
  if (m) {
    const [, p, k] = m;
    return k === 'spend' ? platformSpend(brand, p, win, opts) : k === 'sales' ? creditedSales(brand, p, win, opts) : k === 'roas' ? roas(brand, p, win, opts) : cpa(brand, p, win, opts);
  }
  const b = full(brand);
  return Promise.resolve(mk(key, b, winOf(b, win), { value: null, state: 'error', stateNote: 'Unknown metric ' + key }));
}
/** Several metrics; the reads behind them are shared (one request per route and window). */
export function metrics(keys, brand, win, opts = {}) { return Promise.all(keys.map(k => metric(k, brand, win, opts))); }

/* ======================= tables and lists ======================= */
/** The campaign > ad set > ad tree for dataTable: { campaigns, asOf, source, attribution, total }. */
export async function adsTable(brand, platform, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  const m = modelFor(opts);
  const paid = await loadPaid(b, platform, win, m.send, opts);
  const row = brandRow(paid.data, b);
  const on = !!compareKind(opts);
  const cw = on ? compareWindow(win, opts.compare) : null;
  const shape = (x, level) => {
    const spend = num(x.spend), purchases = num(x[m.purchases]), revenue = num(x[m.revenue]);
    const out = {
      id: String(x.id), name: x.name, level, status: x.status || null, objective: x.obj || null, budget: num(x.budget), mediaType: x.media_type || null,
      spend, impressions: num(x.impressions), clicks: num(x.clicks), ctr: num(x.ctr), cpm: num(x.cpm), cpc: num(x.cpc), frequency: num(x.frequency),
      hook: num(x.hook), hold: num(x.hold), atc: num(x.atc), checkouts: num(x.checkouts), leads: num(x.leads),
      purchases, revenue, roas: div(revenue, spend), cpa: div(spend, purchases), platformPurchases: num(x.platform_purchases), platformRevenue: num(x.platform_revenue),
      compare: null, ordersRoute: m.tw ? { brandId: b.id, from: win.from, to: win.to, model: m.send, by: level, id: String(x.id) } : null, children: null,
    };
    if (on && x.prev) out.compare = { spend: compareOf('meta_spend', spend, num(x.prev.spend), opts.compare, cw), purchases: compareOf('orders', purchases, num(x.prev.purchases), opts.compare, cw), cpa: compareOf('meta_cpa', out.cpa, num(x.prev.cpa), opts.compare, cw) };
    return out;
  };
  const campaigns = row ? (row.campaigns || []).map(c => {
    const r = shape(c, 'campaign');
    r.children = (c.adsets || []).map(s => { const sr = shape(s, 'adset'); sr.children = (s.ads || []).map(a => shape(a, 'ad')); if (!sr.children.length) sr.children = null; return sr; });
    if (!r.children.length) r.children = null;
    return r;
  }) : [];
  return { campaigns, asOf: paid.asOf ? new Date(paid.asOf).toISOString() : null, source: src(platform), attribution: m.id,
    resultsSource: m.tw ? src('triple_whale', m.label) : src(platform, `${PNAME[platform]}’s own count`),
    total: row && row.cur ? { ...shape({ ...row.cur, id: 'total', name: 'Total' }, 'total'), compare: on && row.prev ? { spend: compareOf('meta_spend', num(row.cur.spend), num(row.prev.spend), opts.compare, cw) } : null } : null,
    state: row ? 'ok' : paid.error ? 'error' : 'pending', stateNote: paid.error ? String(paid.error.message || paid.error) : null };
}

/** Every Meta ad as an AdRow. Spend and delivery from Meta; results by the model in use. */
export async function ads(brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  const m = modelFor(opts);
  const r = await load(`/api/hub/creative?${qs(b, win)}&model=${m.send}`, 'profit', { maxAge: age(win), fresh: opts.fresh });
  const list = (r.data && r.data.ads) || [];
  const asOf = r.asOf ? new Date(r.asOf).toISOString() : null;
  return list.map(a => {
    const spend = num(a.spend), purchases = num(a[m.purchases]), revenue = num(a[m.revenue]);
    return {
      id: String(a.id), name: a.name, status: a.status || null, mediaType: a.media_type || null, thumb: a.thumb || null, videoUrl: a.video_url || null, landingUrl: a.landing_url || null,
      campaign: a.campaign || null, adsetId: a.adset_id ? String(a.adset_id) : a.adset && a.adset.id ? String(a.adset.id) : null,
      adsetName: a.adset && typeof a.adset === 'object' ? a.adset.name || null : a.adset || null,
      spend, impressions: num(a.impressions), clicks: num(a.clicks), ctr: num(a.ctr), cpm: num(a.cpm), cpc: num(a.cpc), frequency: num(a.frequency), hook: num(a.hook), hold: num(a.hold),
      atc: num(a.atc), checkouts: num(a.checkouts), purchases, revenue, roas: div(revenue, spend), cpa: div(spend, purchases),
      platformPurchases: num(a.platform_purchases), platformRevenue: num(a.platform_revenue), firstClickRevenue: num(a.fc_rev), lastClickRevenue: num(a.lc_rev),
      age: num(a.age), tags: { format: (a.tags && a.tags.format) || a.format || null, angle: a.angle || null, hook: (a.tags && a.tags.hook) || null, person: (a.tags && a.tags.person) || null,
        product: (a.tags && a.tags.product) || null, offer: (a.tags && a.tags.offer) || null },
      call: null, attribution: m.id, window: win, source: src('meta'), asOf,
    };
  });
}

/** One ad day by day: [{ date, spend, revenue, purchases }]. */
export async function adDays(brand, adId, win, opts = {}) {
  const b = full(brand);
  const m = modelFor(opts);
  const r = await load(`/api/hub/ad-days?act=${enc(b.id)}&ads=${enc(adId)}&model=${m.send}`, 'profit', { maxAge: 5 * 60e3, fresh: opts.fresh });
  const days = (r.data && r.data.days) || [];
  const w = win || null;
  return days.filter(d => !w || (d.date >= w.from && d.date <= w.to)).map(d => ({ date: d.date, spend: num(d.spend), revenue: num(d.revenue), purchases: num(d.purchases), pending: !!d.attr_pending }));
}

/** The orders behind a number. OrdersQuery = { brandId, from, to, model, by, id }. */
export async function ordersBehind(q) {
  const by = q.by === 'platform' ? 'platform' : q.by === 'campaign' ? 'campaign' : q.by === 'adset' ? 'adset' : 'ad';
  const r = await load(`/api/hub/orders?act=${enc(q.brandId)}&from=${q.from}&to=${q.to}&model=${enc(q.model || 'lastPlatformClick')}&${by}=${enc(q.id)}`, 'profit', { maxAge: 5 * 60e3 });
  if (!r.data) return { orders: [], total: null, newCustomers: null, modelUsed: null, note: r.error ? String(r.error.message || r.error) : null, asOf: null, state: 'error' };
  const d = r.data;
  return {
    orders: (d.orders || []).map(o => ({ id: String(o.order_id), date: o.date, total: num(o.total), customerId: o.customer_id || null, isNew: !!o.new, ads: o.ads || [], clickDate: o.click_date || null })),
    total: num(d.total), newCustomers: num(d.new_customers), modelUsed: d.model_used || null, note: d.note || null,
    /* The server lists the newest 300 TOUCH rows, then groups them by order, so a capped list can hold fewer than
       300 orders. Capped is read from the touch count; the page says "the newest 300 touches". */
    asOf: r.asOf ? new Date(r.asOf).toISOString() : null, source: src('triple_whale', d.note || null),
    capped: (d.orders || []).reduce((t, o) => t + Math.max(1, (o.ads || []).length), 0) >= 300,
  };
}

/** Today by the hour: { hours: [{ hour, sales, spend, mer }], asOf, source, state, stateNote }. */
export async function todayByHour(brand) {
  const b = full(brand);
  const out = h => ({ hours: h.map(x => ({ hour: +x.hour, sales: num(x.sales), spend: num(x.spend), mer: div(x.sales, x.spend) })), state: 'partial_day', stateNote: 'Today so far' });
  const war = await load(`/api/season/war?act=${enc(b.id)}&live=1`, 'profit', { maxAge: 60e3 });
  const L = war.data && war.data.live;
  if (L && Array.isArray(L.hours) && L.hours.length) return { ...out(L.hours), asOf: isSample() ? new Date(war.asOf).toISOString() : L.as_of || null, source: src('triple_whale', 'Live') };
  const w = windowFor(b, { preset: 'today' });
  const c = await loadClient(b, w);
  if (c.data && Array.isArray(c.data.hours) && c.data.hours.length) return { ...out(c.data.hours), asOf: c.data.live_as_of || (c.asOf ? new Date(c.asOf).toISOString() : null), source: storeSourceOf(c.data) };
  return { hours: [], asOf: null, source: src('triple_whale'), state: c.error ? 'error' : 'pending', stateNote: c.error ? String(c.error.message || c.error) : 'No hourly read for today yet' };
}

/** What changed: { rows: [Change], counts, asOf }. Two rows for the same object and the same change within
    5 minutes, where one actor is the app's own writer, are one change (the echo). Counts are after folding. */
export async function changes(brand, win) {
  const b = full(brand); win = winOf(b, win);
  const act = b === 'all' ? 'all' : b.id;
  /* event_time is UTC and from/to are the brand's local dates: read a day wider each side, then keep the rows
     whose local date is in the window. limit=2000; an answer that fills it is flagged capped. */
  const LIMIT = 2000;
  const tz = (b !== 'all' && b.tz) || DEFAULT_TZ;
  const r = await load(`/api/activities?act=${enc(act)}&from=${addDays(win.from, -1)}&to=${addDays(win.to, 1)}T23:59:59&limit=${LIMIT}`, 'ah', { maxAge: 60e3 });
  const got = (r.data && r.data.rows) || [];
  const raw = got.filter(a => { const d = localDate(tz, Date.parse(a.event_time)); return d >= win.from && d <= win.to; })
    .sort((p, q) => Date.parse(p.event_time) - Date.parse(q.event_time));
  const writer = a => APP_WRITERS.some(w => String(a || '').toLowerCase() === w.toLowerCase());
  const kept = [];
  for (const a of raw) {
    const t = Date.parse(a.event_time);
    const twin = kept.find(k => k.objectId === String(a.object_id) && k.summary === (a.summary || '') && Math.abs(Date.parse(k.at) - t) <= 5 * 60e3 && (writer(k.actor) || writer(a.actor)) && writer(k.actor) !== writer(a.actor));
    if (twin) {
      twin.folded += 1;
      if (writer(twin.actor)) { twin.actor = a.actor; twin.manual = !!a.manual; }
      twin.clientWhy = twin.clientWhy || a.client_why || null;
      twin.reason = twin.reason || a.reason || null;
      continue;
    }
    kept.push({ id: String(a.id), brandId: a.act_id || null, brandName: a.account_name || null, at: a.event_time, actor: a.actor || null, objectType: a.object_type || null,
      objectId: String(a.object_id || ''), objectName: a.object_name || null, category: a.category || null, summary: a.summary || '', reason: a.reason || null,
      manual: !!a.manual, clientWhy: a.client_why || null, folded: 0 });
  }
  kept.reverse();
  const byCategory = {};
  kept.forEach(k => { byCategory[k.category || 'other'] = (byCategory[k.category || 'other'] || 0) + 1; });
  return { rows: kept, capped: got.length >= LIMIT, counts: { total: kept.length, folded: raw.length - kept.length, byCategory }, asOf: r.asOf ? new Date(r.asOf).toISOString() : null,
    source: src('meta'), state: r.data ? 'ok' : 'error', stateNote: r.error ? String(r.error.message || r.error) : null };
}

/** The Source for store numbers in a window: the one place this line is decided on the client. */
export async function storeSourceFor(brand, win) {
  const b = full(brand); win = winOf(b, win);
  if (b === 'all') { const o = await loadOverview(win); const s = new Set(((o.data && o.data.accounts) || []).map(a => a.store_source)); return s.size === 1 ? storeSourceOf({ store_source: [...s][0] }) : src('shopify', 'Each brand from its own store source'); }
  const c = await loadClient(b, win);
  return storeSourceOf(c.data, win);
}
