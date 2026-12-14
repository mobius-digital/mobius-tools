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
import { CATALOG, PROFIT_CATALOG } from './defs.js';
import { src, SOURCES, attribution, modelOf, modelLabel, creditSource } from './sources.js';
import { windowFor, compareWindow, choice, addDays, localDate, DEFAULT_TZ } from './window.js';
import { goalFor, breakEvenFor } from './goals.js';
import { merGoalForMonth } from './kit/monthpace.js';
import { relativeTime, num as fmtCount, money as fmtMoney } from './fmt.js';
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

/* ---------- store sales scope (Cole 2026-11-29) ----------
   Store sales and Store MER are the ONLINE STORE only: Shopify orders with source_name 'web', never Amazon, TikTok
   Shop or Whatnot. The store read (/api/client: totals, rows and hours) sends `sales` = Shopify sales minus tax over
   EVERY sales channel (Amazon orders a sync app writes into Shopify are in it). No read the app has today carries an
   online store split. When a read carries one (web_sales or sales_web, or by_source.web, on the totals, each row and
   each hour) it is the store sales figure everywhere and the label reads "Online store only". Until then every store
   sales and Store MER number carries the one label STORE_SCOPE.all.label. */
export const WEB_FIELDS = ['web_sales', 'sales_web'];
/** Store MER's own label while the online store split is not read: the top is every Shopify channel's sales. */
export const MER_ALL_LABEL = 'Uses all store sales until the online store split is read';
export const STORE_SCOPE = {
  web: { id: 'web', webOnly: true, formula: 'Online store sales, minus tax', label: 'Online store only' },
  /* today's online store figure (and a day's hours) is the live figure scaled by Shopify's online store share so far
     (the worker marks it web_est): said on the label, never shown as a measured number */
  web_est: { id: 'web_est', webOnly: true, estimated: true, formula: 'Online store sales, minus tax (today estimated from the online store share so far)', label: 'Online store only, today estimated' },
  all: { id: 'all', webOnly: false, formula: 'Sales minus tax, every Shopify channel', label: 'All channels, online store split not read yet' },
};
/** The online store figure on one row (totals, a day or an hour), or null when the read has none. */
export function webSales(r) {
  if (!r || typeof r !== 'object') return null;
  for (const k of WEB_FIELDS) if (okNum(r[k])) return +r[k];
  const bs = r.by_source;
  if (bs && typeof bs === 'object') {
    const w = Array.isArray(bs) ? bs.find(x => x && (x.source === 'web' || x.source_name === 'web' || x.id === 'web')) : bs.web;
    const v = w && typeof w === 'object' ? w.sales : w;
    if (okNum(v)) return +v;
  }
  return null;
}
/** The scope of one store read: web only when the totals, every row with sales and every hour carry the web figure
    (never a window half web and half every channel). */
export function storeScope(d) {
  if (!d || typeof d !== 'object') return STORE_SCOPE.all;
  const rows = (Array.isArray(d.rows) ? d.rows : []).filter(r => r && r.sales != null);
  const hours = Array.isArray(d.hours) ? d.hours : [];
  const tOk = d.totals ? webSales(d.totals) != null : rows.length > 0;
  return tOk && rows.every(r => webSales(r) != null) && hours.every(x => webSales(x) != null) ? STORE_SCOPE.web : STORE_SCOPE.all;
}
/** A store read with every sales figure (totals, rows, hours, mtd) set to its scope's, and `scope` on it. The one
    door for /api/client answers: metrics, goals, dayHours and the gallery read store sales through it. */
export function storeRead(d) {
  if (!d || typeof d !== 'object' || d.scope) return d;
  let scope = storeScope(d);
  if (!scope.webOnly) return { ...d, scope };
  /* the estimate is said when a day is one (today's live row): taken from the totals and rows, never the hours, which
     only spread a day by its hourly shape (review round 2: Yesterday read "today estimated") */
  const est = [d.totals, ...(Array.isArray(d.rows) ? d.rows : [])].some(r => r && r.web_est);
  if (est) scope = STORE_SCOPE.web_est;
  /* Every web_<key> the read sends takes the place of <key> (the whole store's stays as all_<key>): sales, orders,
     new customers, AOV, CAC, MER and the costs scaled to the online store (the worker's storesource.js withWeb,
     2026-12-01). web orders without a web AOV: AOV is web sales over web orders. */
  const fix = r => {
    if (!r || typeof r !== 'object') return r;
    const o = { ...r, all_sales: r.sales, sales: webSales(r) };
    for (const k of Object.keys(r)) {
      if (!k.startsWith('web_') || k === 'web_est' || k === 'web_sales') continue;
      const base = k.slice(4);
      o['all_' + base] = r[base]; o[base] = r[k];
    }
    if (okNum(r.web_orders) && !('web_aov' in r)) o.aov = div(o.sales, o.orders);
    return o;
  };
  return { ...d, scope, totals: d.totals ? fix(d.totals) : d.totals, rows: Array.isArray(d.rows) ? d.rows.map(fix) : d.rows,
    hours: Array.isArray(d.hours) ? d.hours.map(fix) : d.hours, mtd: d.mtd && webSales(d.mtd) != null ? fix(d.mtd) : d.mtd };
}
/** The store sales scope a metric's read used (the label every surface prints). */
export const scopeOf = m => {
  const sc = (m && m.scope && (STORE_SCOPE[m.scope] || STORE_SCOPE[m.scope.id])) || STORE_SCOPE.all;
  /* the Include switch added Amazon or TikTok Shop: the label names them ("Online store and Amazon") */
  if (m && Array.isArray(m.channelsIncluded) && m.channelsIncluded.length) return { ...sc, label: String(sc.label || 'Store').replace(/ only$/i, '') + ' and ' + m.channelsIncluded.join(' and ') };
  return sc;
};

/* ---------- loaders (shared, cached, deduped) ---------- */
const loadClient = (b, w, o = {}) => load(`/api/client?${qs(b, w)}`, 'profit', { maxAge: age(w), fresh: o.fresh }).then(r => (r.data ? { ...r, data: storeRead(r.data) } : r));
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
    attribution: f.attribution || null, ordersRoute: f.ordersRoute || null, definition: { text: f.definitionText || d.definition || null, formula: f.formula || d.formula || null }, scope: f.scope || null, parts: f.parts || null,
    compareNote: f.compareNote || null, seriesNote: f.seriesNote || null, gap: f.gap || null,
    ...(f.amazonLeftOut ? { amazonLeftOut: f.amazonLeftOut } : {}),
    ...(f.channelParts ? { channelParts: f.channelParts, partsText: f.partsText } : {}),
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
    const sc = STORE_SCOPE.all;
    /* the all-brands total never adds Amazon or TikTok Shop sales (the overview has none), whatever the switch says */
    const incNote = anyBrandIncludes() ? '. Amazon and TikTok Shop are not added to the all-brands total' : '';
    return mk(key, b, win, { value, source: src('shopify', 'Each brand from its own store source'), asOf: s.o.asOf, scope: sc.id, includes: sc.label + incNote, formula: key === 'store_sales' ? sc.formula : null,
      breakdown: key === 'aov' ? null : sumBreakdown(s.rows.map(r => ({ ...r, source: storeSourceOf(s.accts.find(a => a.act_id === r.id)) })), s.total, CATALOG[key].format),
      compare: s.cw && key !== 'aov' ? compareOf(key, value, s.then, opts.compare, s.cw) : null });
  }
  /* Shopify comes in through the Mobius Digital app, never as a row in the brand's connections list, so a brand with
     no Triple Whale can still have a store: the read says (store_source). Not connected only when neither is there
     (audit 12-06: VetriPaws, Shopify with 103 days of orders, read "Store not connected"). */
  const linked = has(b, 'shopify') || has(b, 'triple_whale');
  const c = await loadClient(b, win, opts);
  if (!linked && !(c.data && c.data.store_source === 'shopify')) return notConnected(key, b, win, 'The store', src('shopify'));
  if (!c.data) return errMetric(key, b, win, c.error, src('shopify'));
  const d = c.data, t = d.totals || null, source = storeSourceOf(d, win);
  let value = t ? num(key === 'aov' ? (t.aov ?? div(t.sales, t.orders)) : t[field]) : null;
  let state = 'ok', stateNote = null;
  const missing = d.empty ? [] : missingDays(d.rows, win);
  if (missing.length) { state = 'pending'; stateNote = `${source.name} has not synced ${missing.length} of ${win.days} days yet`; }
  if (d.empty) value = null;
  const scp = d.scope || STORE_SCOPE.all;
  const f = { value, source, asOf: d.live_as_of || c.asOf, state, stateNote, scope: scp.id, includes: scp.label, formula: key === 'store_sales' ? scp.formula : null };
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
  /* Today: the same completed hours on the compare day, from the hourly read. Only sales and spend are read by the
     hour, so orders, AOV and new customers say so instead of comparing a part day with a whole one. */
  if (kind && win.preset === 'today') {
    if (key === 'store_sales') f.compare = await sameHoursCompare(key, b, win, kind, 'sales');
    else f.compareNote = 'Same hours: not read by the hour yet';
  }
  /* the store read only feeds the breakdown and the Amazon / TikTok Shop add: with neither asked for it is skipped
     (All brands > Pacing reads a month a brand at a time with breakdown: false, noInclude: true) */
  if ((key === 'store_sales' || key === 'orders') && !(opts.breakdown === false && opts.noInclude)) {
    const s = await loadStore(b, win, opts);
    const st = brandRow(s.data, b), sc0 = st && st.cur, sc = walkCur(sc0, scp.id);
    if (sc) {
      const amazon = num(sc0.amazon && sc0.amazon.sales), tts = num(sc0.tiktok_shop && sc0.tiktok_shop.sales);
      if (opts.breakdown !== false && key === 'store_sales' && okNum(sc.gross)) {
        f.breakdown = sumBreakdown([
          { id: 'gross', label: 'Gross sales', value: num(sc.gross), source: src('shopify') },
          { id: 'discounts', label: 'Discounts', value: num(sc.discounts), negative: true, source: src('shopify') },
          { id: 'returns', label: 'Refunds', value: num(sc.returns), negative: true, source: src('shopify', REFUNDS_DEF) },
          { id: 'shipping', label: 'Shipping charged', value: num(sc.shipping), source: src('shopify') },
        ], value, 'money', { other: scp.webOnly ? 'Other channels and not matched' : 'Not matched' });
        if (amazon > 0 || tts > 0) f.breakdown.note = `Not included: ${amazon > 0 ? 'Amazon' : ''}${amazon > 0 && tts > 0 ? ' and ' : ''}${tts > 0 ? 'TikTok Shop' : ''}`;
      }
      if (opts.breakdown !== false && key === 'orders' && okNum(sc.new_orders)) {
        f.breakdown = sumBreakdown([{ id: 'new', label: 'New customers', value: num(sc.new_orders), source }, { id: 'returning', label: 'Returning customers', value: num(sc.returning_orders), source }], value, 'count');
      }
    }
  }
  /* AOV's parts by day (sales over orders), so a week or a month is sum over sum */
  if (key === 'aov' && opts.series !== false && Array.isArray(d.rows)) {
    const pr = f.compareSeries && cw ? ((await loadClient(b, cw, opts)).data || {}).rows : null;
    f.parts = { num: seriesOf(d.rows, r => num(r.sales)), den: seriesOf(d.rows, r => num(r.orders)), numC: pr ? seriesOf(pr, r => num(r.sales)) : null, denC: pr ? seriesOf(pr, r => num(r.orders)) : null };
  }
  if (key === 'aov' && opts.breakdown !== false && t) {
    f.breakdown = formula([{ id: 'sales', label: 'Store sales', value: num(t.sales), format: 'money', source, op: null }, { id: 'orders', label: 'Orders', value: num(t.orders), format: 'count', source, op: '÷' }], value);
  }
  /* Amazon and TikTok Shop when the brand counts them in MER (Brand settings, merChannelsFor): their sales join Store
     sales, and so Store MER, as totals for the window and the compare window. The daily bars stay the online store,
     and seriesNote says so. Nothing is added when the store read has no Amazon or TikTok Shop sales. */
  if (key === 'store_sales' && f.value != null && !opts.noInclude) {
    const inc = await merChannelsFor(b);
    if (inc.length) {
      const extra = async w => {
        const s = await loadStore(b, w, opts);
        const c0 = (brandRow(s.data, b) || {}).cur || {};
        const read = id => (inc.includes(id) ? num(c0[id] && c0[id].sales) : 0);
        return { amazon: read('amazon'), tiktok_shop: read('tiktok_shop') };
      };
      const now = await extra(win).catch(() => ({ amazon: inc.includes('amazon') ? null : 0, tiktok_shop: inc.includes('tiktok_shop') ? null : 0 }));
      const web = f.value;
      /* Cole 12-07: when a brand counts Amazon or TikTok Shop, Store sales ALWAYS lists each part (Online store, each
         counted channel, the total) so the difference is visible even when a channel adds 2%. A counted channel the
         store read does not have says "not read", never $0. */
      f.channelParts = [{ id: 'web', label: scp.webOnly ? 'Online store' : 'Store (online store split not read)', value: r2(web) },
        ...MER_CHANNEL_NAMES.filter(c => inc.includes(c.id)).map(c => ({ id: c.id, label: c.label, value: now[c.id] == null ? null : r2(now[c.id]) }))];
      const unread = f.channelParts.filter(x => x.value == null).map(x => x.label);
      /* a counted channel with no read: said, and (Amazon) Ad spend leaves Amazon ads out too */
      if (unread.length) f.includes = (f.includes ? f.includes + '. ' : '') + unread.join(' and ') + ' sales are not read, so ' + (unread.length > 1 ? 'they are' : 'it is') + ' left out';
      const add = (now.amazon || 0) + (now.tiktok_shop || 0);
      const counted = f.channelParts.filter(x => x.id !== 'web' && x.value != null).map(x => x.label);
      if (add > 0) {
        f.value = r2(f.value + add);
        const names = counted.filter(n => (n === 'Amazon' ? now.amazon : now.tiktok_shop) > 0);
        f.includes = (f.includes ? f.includes + ', plus ' : 'Plus ') + names.join(' and ');
        f.channelsIncluded = names;
        f.seriesNote = 'Daily bars are the online store; ' + names.join(' and ') + ' is in the total only';
        if (f.compare && cw && okNum(f.compare.value)) {
          const then = await extra(cw).catch(() => ({ amazon: 0, tiktok_shop: 0 }));
          f.compare = compareOf(key, f.value, +f.compare.value + (then.amazon || 0) + (then.tiktok_shop || 0), kind, cw);
        }
      }
      f.channelParts.push({ id: 'total', label: 'Total', value: f.value });
      f.partsText = f.channelParts.map(x => x.label + ' ' + (x.value == null ? 'not read' : fmtMoney(x.value, { cur: cur(b), cents: false }))).join(', ');
      if (f.breakdown && f.breakdown.kind === 'sum') {
        for (const x of f.channelParts.filter(y => y.id !== 'web' && y.id !== 'total')) {
          f.breakdown.rows.push({ id: x.id, label: x.value == null ? x.label + ' (not read)' : x.label, value: x.value, format: 'money', source: src(x.id === 'amazon' ? 'amazon' : 'tiktok'), negative: false, children: null });
        }
        f.breakdown.total = f.value;
        f.breakdown.rows.forEach(r => { r.share = f.value && r.value != null ? r.value / f.value : null; });
        f.breakdown.note = null;
      }
    }
  }
  if (opts.goal !== false && key === 'store_sales' && (win.preset === 'mtd' || win.preset === 'last-month')) f.goal = await goalFor(b, 'sales', { date: win.to, from: win.from, preset: win.preset });
  return mk(key, b, win, f);
}
export const storeSales = (b, w, o) => storeMetric('store_sales', b, w, o);
/** SALES CHANNELS THAT COUNT IN MER (Cole 2026-12-07): a BRAND setting (Brand settings > Goals and ad rules, saved in
    the brand's rules doc as mer_channels, pw /api/brand/rules), so every person sees the same Store MER. It replaced
    the per person "Include Amazon / TikTok Shop" switch on Home. [] (the default) = the online store only; any of
    'amazon' and 'tiktok_shop' can be added. Amazon ads follow the Amazon box (amazonSpendCounted).
      merChannelsFor(brand)   reads the setting (kept with the rules read) -> the list
      includeChannels(brand)  the list last read for that brand, at once (a page that already read the brand's
                              numbers); [] before the first read and for all brands */
export const INCLUDE_CHANNELS = ['amazon', 'tiktok_shop'];
const MER_CHANNEL_NAMES = [{ id: 'amazon', label: 'Amazon' }, { id: 'tiktok_shop', label: 'TikTok Shop' }];
const MER_CH = new Map();
const cleanChannels = v => (Array.isArray(v) ? INCLUDE_CHANNELS.filter(x => v.includes(x)) : []);
const brandIdOf = brand => (brand && typeof brand === 'object' ? brand.id : brand) || null;
export async function merChannelsFor(brand) {
  const id = brandIdOf(brand);
  if (!id || id === 'all') return [];
  try {
    const r = await load('/api/brand/rules?act=' + enc(id), 'profit', { maxAge: 5 * 60e3 });
    const R = r && r.data ? r.data.rules || r.data : null;
    /* a failed read keeps what was last read (never flips the scope on a hiccup); nothing read yet = online store only */
    if (R) MER_CH.set(id, cleanChannels(R.mer_channels));
  } catch { /* keep the last list */ }
  return MER_CH.get(id) || [];
}
export function includeChannels(brand) {
  const id = brandIdOf(brand) || brandIdOf((() => { try { return session().brand; } catch { return null; } })());
  return (id && MER_CH.get(id)) || [];
}
/** Any brand read so far that counts a channel beyond the online store (the all-brands total never adds them). */
const anyBrandIncludes = () => [...MER_CH.values()].some(v => v.length);
/* ---------- whole business sales (Plan > Pace, the whole-business goal, 2026-12-07) ----------
   Every channel the app reads: store sales (the online store figure the store goal and MER use) plus Amazon and TikTok
   Shop from the store read (/api/hub/store cur.amazon / cur.tiktok_shop, as Triple Whale reads them). A channel whose
   figure the read does not carry (null or missing) is NOT counted and is named as not read, never a fake $0. Whatnot
   is never read by the app, so it is always named as left out. Store MER is untouched by this. */
export const WHOLE_CHANNELS = [{ id: 'amazon', label: 'Amazon' }, { id: 'tiktok_shop', label: 'TikTok Shop' }];
export const NEVER_READ = ['Whatnot'];
/** wholeBusinessFrom(storeValue, storeCur) -> { value, parts: [{ id, label, value }], counted, none, notRead, line }
    value null when store sales are not read. counted = the channels in the total with sales; none = read, no sales;
    notRead = channels the app has no figure for. line = the one plain sentence that says which channels are counted. */
export function wholeBusinessFrom(storeValue, cur) {
  const c = cur && typeof cur === 'object' ? cur : {};
  if (!okNum(storeValue)) return { value: null, parts: [], counted: [], none: [], notRead: [...WHOLE_CHANNELS.map(x => x.label), ...NEVER_READ], line: 'Store sales are not read yet, so there is no whole business number.' };
  const parts = [{ id: 'store', label: 'Store sales', value: r2(+storeValue) }];
  const none = [], notRead = [];
  for (const ch of WHOLE_CHANNELS) {
    const v = c[ch.id] && typeof c[ch.id] === 'object' ? c[ch.id].sales : null;
    if (!okNum(v)) notRead.push(ch.label);
    else if (+v > 0) parts.push({ id: ch.id, label: ch.label, value: r2(+v) });
    else none.push(ch.label);
  }
  notRead.push(...NEVER_READ);
  const counted = parts.map(p => p.label);
  const list = a => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
  const line = ['Counts ' + list(counted.map((x, i) => (i === 0 ? 'store sales' : x))) + '.',
    none.length ? list(none) + ' had no sales.' : null,
    notRead.length ? list(notRead) + (notRead.length > 1 ? ' are' : ' is') + ' not read, so left out.' : null].filter(Boolean).join(' ');
  return { value: r2(parts.reduce((t, p) => t + p.value, 0)), parts, counted, none, notRead, line };
}
/** The whole business for a window: store sales without the person's include switch (so nothing is counted twice)
    plus the store read's Amazon and TikTok Shop. */
export async function wholeBusiness(b, w, opts = {}) {
  const bb = full(b), ww = winOf(bb, w);
  const s = await storeMetric('store_sales', bb, ww, { compare: 'none', goal: false, breakdown: false, series: false, noInclude: true, fresh: opts.fresh });
  const st = bb === 'all' ? null : await loadStore(bb, ww, opts).catch(() => ({ data: null }));
  const row = bb === 'all' ? null : brandRow(st && st.data, bb);
  return { ...wholeBusinessFrom(s.value, row && row.cur), state: s.state, stateNote: s.stateNote || null, source: s.source };
}
export const orders = (b, w, o) => storeMetric('orders', b, w, o);
export const newCustomers = (b, w, o) => storeMetric('new_customers', b, w, o);
export const aov = (b, w, o) => storeMetric('aov', b, w, o);

/* A window's paid read can come back too big to read in one answer (the preview's read tool cuts long answers):
   then read it a day at a time (2 to 31 days) and join the days into one brand row: cur sums the counts and money,
   series and campaigns join. The prev block is left out (a day's prev is the day before), so compares take their
   own read. Every day must answer, or the window stays failed: a partial sum is never shown as the whole. */
const ADD = ['spend', 'impressions', 'reach', 'clicks', 'atc', 'checkouts', 'purchases', 'revenue', 'platform_purchases', 'platform_revenue', 'leads', 'sales_spend', 'lead_spend'];

/* NUMBERS AUDIT NUM-2 and NUM-11 (2026-12-01): Meta's campaign rows (ad_daily) for the last closed day are pulled
   before the brand's day ends, so they ran 6% to 15% short of what the account spent (Bonk Nov 30 $2,896 against
   $3,086). The hub sends Meta's own account total by day beside them (meta_account: { spend, days, synced_at,
   short_days }). A day whose campaign rows are short reads the account total: spend (and the sales campaign spend, in
   proportion) rises by the gap, ROAS and CPA are on the settled spend, and `settling` says which days are still
   syncing. The as-of is the last Meta sync (synced_at, UTC), not the time the page fetched. */
export function settleMeta(row) {
  const ma = row && row.meta_account;
  if (!row || !row.cur || !ma || !Array.isArray(ma.short_days) || !ma.short_days.length || !ma.days) return row;
  const by = new Map((row.series || []).map(d => [d.date, d]));
  /* The settled total is each day at the higher of its campaign rows and Meta's account total, and spend never drops
     below what cur already holds. Today the hub already answers with the account total while the series is empty
     (its live fallback): the gap is then 0, never the whole day twice (review 2026-12-01: Bonk today read $4,526
     for $2,263). */
  const settled = (row.series || []).reduce((t, d) => t + (ma.short_days.includes(d.date) ? Math.max(num(d.spend), num(ma.days[d.date])) : num(d.spend)), 0)
    + ma.short_days.filter(d => !by.has(d)).reduce((t, d) => t + num(ma.days[d]), 0);
  const gap = r2(Math.max(num(row.cur.spend), settled) - num(row.cur.spend));
  if (!(gap > 0.005)) return row;
  const series = (row.series || []).map(d => (ma.short_days.includes(d.date) ? { ...d, spend: num(ma.days[d.date]), ad_rows_spend: d.spend } : d));
  for (const d of ma.short_days) if (!by.has(d)) series.push({ date: d, spend: num(ma.days[d]), ad_rows_spend: 0, purchases: 0, revenue: 0 });
  series.sort((x, y) => (x.date < y.date ? -1 : 1));
  const was = num(row.cur.spend), spend = r2(was + gap);
  const cur = { ...row.cur, spend, ad_rows_spend: was };
  if (okNum(row.cur.sales_spend) && was > 0) cur.sales_spend = r2(+row.cur.sales_spend * spend / was);
  if (okNum(row.cur.lead_spend) && was > 0) cur.lead_spend = r2(+row.cur.lead_spend * spend / was);
  const base = okNum(cur.sales_spend) ? cur.sales_spend : spend;
  if ('roas' in cur) cur.roas = div(cur.revenue, base);
  if ('cpa' in cur) cur.cpa = div(base, cur.purchases);
  return { ...row, cur, series, settling: { days: ma.short_days.slice(), gap: r2(gap) } };
}
/** The time Meta's numbers in a hub row were last synced, or the fetch time when the read does not say. Only for a
    window that ends inside the sync's 3 day re-pull: an older closed day is final, so its old sync time is not stale. */
export const metaAsOf = (row, fallback, win) => {
  if (win && win.to && Date.parse(win.to + 'T00:00:00Z') < Date.now() - 4 * 864e5) return fallback;
  const t = row && row.meta_account && row.meta_account.synced_at;
  const ms = t ? Date.parse(String(t).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(t)) ? '' : 'Z')) : NaN;
  return Number.isFinite(ms) ? ms : fallback;
};
const SHORT_NOTE = s => `Meta's account total. Campaign rows for ${s.days.join(', ')} are still syncing`;

async function paidRow(b, platform, win, send, opts = {}) {
  const r = await paidRowRaw(b, platform, win, send, opts);
  return platform === 'meta' && r.row ? { ...r, row: settleMeta(r.row) } : r;
}
async function paidRowRaw(b, platform, win, send, opts = {}) {
  const paid = await loadPaid(b, platform, win, send, opts);
  const row = brandRow(paid.data, b);
  const preview = isSample() || (typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname));
  if (row || !paid.error || !preview || win.from === win.to || !(win.days > 1 && win.days <= 31)) return { paid, row };
  const dates = []; for (let d = win.from; d <= win.to && dates.length < 32; d = addDays(d, 1)) dates.push(d);
  const rows = await Promise.all(dates.map(async d => brandRow((await loadPaid(b, platform, { ...win, from: d, to: d, days: 1, partial: win.partial && d === win.to }, send, opts)).data, b)));
  if (rows.some(r => !r || !r.cur)) return { paid, row: null };
  const cur = {}; for (const k of ADD) if (rows.some(r => okNum(r.cur[k]))) cur[k] = r2(rows.reduce((t, r) => t + (num(r.cur[k]) || 0), 0));
  cur.roas = div(cur.revenue, cur.spend); cur.cpa = div(cur.spend, cur.purchases);
  const camps = new Map();
  rows.forEach(r => (r.campaigns || []).forEach(c => { const o = camps.get(String(c.id)); if (!o) camps.set(String(c.id), { ...c }); else for (const k of ADD) if (okNum(c[k])) o[k] = (num(o[k]) || 0) + +c[k]; }));
  const joined = { ...rows[rows.length - 1], cur, prev: null, prev_series: null, campaigns: [...camps.values()], series: rows.flatMap(r => (r.series || []).filter(p => dates.includes(p.date))), joinedDays: dates.length };
  const data = { ...(paid.data || {}), window: { from: win.from, to: win.to }, brands: [joined] };
  return { paid: { ...paid, data, error: null, asOf: paid.asOf || Date.now() }, row: joined };
}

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
  const { paid, row } = platform === 'meta' ? await paidRow(b, platform, win, 'lastPlatformClick', opts) : await loadPaid(b, platform, win, 'lastPlatformClick', opts).then(p => ({ paid: p, row: brandRow(p.data, b) }));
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
    if (!row && platform === 'meta') {
      /* the campaign read did not answer (a long window can come back too big to read in one answer): Meta's own
         spend by day from the app's daily Meta sync (the client read's meta_spend), so the total and the MER still
         stand. Campaign rows and the compare's campaign split are left out. */
      const cl = await loadClient(b, win, opts);
      const rows = (cl.data && Array.isArray(cl.data.rows)) ? cl.data.rows.filter(r => okNum(r.meta_spend)) : [];
      const tot = cl.data && cl.data.totals && okNum(cl.data.totals.meta_spend) ? num(cl.data.totals.meta_spend) : rows.length ? rows.reduce((s, r) => s + num(r.meta_spend), 0) : null;
      if (tot != null) {
        const via = src('meta', 'Meta spend from the daily Meta sync');
        const g = { value: r2(tot), source: via, asOf: cl.asOf, series: opts.series !== false && rows.length ? rows.map(r => ({ date: r.date, value: num(r.meta_spend) })) : null };
        if (cw && win.preset !== 'today') {
          const pc = await loadClient(b, cw, { ...opts, compare: 'none' });
          const pt = pc.data && pc.data.totals && okNum(pc.data.totals.meta_spend) ? num(pc.data.totals.meta_spend) : null;
          g.compare = compareOf(key, g.value, pt, kind, cw);
          g.compareSeries = seriesOf(pc.data && pc.data.rows, r => num(r.meta_spend));
        }
        return mk(key, b, win, g);
      }
    }
    if (!row) return paid.error ? errMetric(key, b, win, paid.error, source) : mk(key, b, win, { value: null, source });
    f.value = num(row.cur && row.cur.spend);
    /* the last Meta sync is the as-of (NUM-11); a day still syncing reads Meta's account total (settleMeta, NUM-2) */
    f.asOf = metaAsOf(row, paid.asOf, win);
    if (row.settling) f.source = src('meta', SHORT_NOTE(row.settling));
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
    } else f.breakdown = sumBreakdown(campaignRows(row, 'spend', source), f.value, 'money', { other: row.settling ? 'Campaign rows still syncing' : 'Campaigns not listed' });
  }
  if (cw && win.preset !== 'today') {
    if (row && row.prev && paid.data && paidPrevOk(paid.data, cw)) f.compare = compareOf(key, f.value, num(row.prev.spend), kind, cw);
    else { const p = await platformSpend(b, platform, cw, { ...opts, compare: 'none', breakdown: false }); f.compare = compareOf(key, f.value, p.value, kind, cw); f.compareSeries = p.series; }
  }
  return mk(key, b, win, f);
}

/** storeFunnel(brand, win): the store's sessions, add to carts and orders (the profit hub's store read, /api/hub/store,
    Triple Whale pixel sessions and carts over Shopify orders; GET). Wires the Reports "Conversion rate and add to cart
    rate" row (Cole 11-30, fix 6). -> { state, sessions, carts, orders, conversion, atcRate, prev: { ... } | null, asOf } */
export async function storeFunnel(brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  if (b === 'all') return { state: 'none' };
  const s = await loadStore(b, win, opts);
  const row = brandRow(s.data, b);
  /* opts.web (Store > Website, audit B-16): the orders are the online store's own (cur.web) when the read has them, the
     same orders Store > Sales counts, since sessions are website visits. Reports keep the store's orders. */
  const pick = c => {
    if (!c || !okNum(c.sessions) || !(+c.sessions > 0)) return null;
    const webO = opts.web && c.web && okNum(c.web.orders) ? +c.web.orders : null;
    const sessions = +c.sessions, carts = okNum(c.carts) ? +c.carts : null, orders = webO != null ? webO : okNum(c.orders) ? +c.orders : null;
    return { sessions, carts, orders, web: webO != null, conversion: orders != null ? orders / sessions : null, atcRate: carts != null ? carts / sessions : null };
  };
  const cur = pick(row && row.cur);
  if (!cur) return { state: s.error ? 'error' : 'none', note: s.error ? String(s.error.message || s.error) : null };
  const w = (s.data && s.data.window) || {};
  return { state: 'ok', ...cur, prev: pick(row && row.prev), prevFrom: w.pf || null, prevTo: w.pt || null, asOf: s.asOf || null, source: src('triple_whale', 'Sessions and add to carts from the Triple Whale pixel; orders from the store') };
}

/** The store read's own spend (Triple Whale blended ad spend) against the platforms' sum, with its plain cause.
    Proven on the real reads (11-30): blended leaves Amazon ads out on a brand whose "Include Amazon" setting is off,
    and it adds spend no platform read here covers (Snapchat, CTV, affiliate payouts, custom ad costs). Not a time
    zone: each platform's day matches Triple Whale's to the cent. show: the gap is over 5% of the platforms' sum
    (only then the panel's hover note says it). rows: the ad spend rows (an 'amazon' row is Amazon ads). */
export function spendGap({ store, platforms, rows = [] } = {}) {
  if (!okNum(store) || !okNum(platforms) || !(platforms > 0)) return null;
  const diff = r2(store - platforms), pct = Math.abs(diff) / platforms;
  const money = v => '$' + Math.round(Math.abs(v)).toLocaleString('en-US');
  const amz = (rows || []).filter(r => r && r.id === 'amazon' && okNum(r.value)).reduce((t, r) => t + +r.value, 0);
  let cause;
  /* Amazon ads explain the gap when they are at least half of it; the rest (a platform and Triple Whale not yet
     agreeing on a recent day) is named when it is over 1% of spend */
  const rest = r2(-diff - amz);
  if (diff < 0 && amz > 0 && amz >= -diff * 0.5) cause = `Triple Whale's blended ad spend leaves out Amazon ads (${money(amz)}) on this brand: its "Include Amazon" setting is off. Ad spend here counts them.`
    + (Math.abs(rest) > platforms * 0.01 ? ` The other ${money(rest)} is a recent day a platform and Triple Whale have not settled on the same number yet.` : '');
  else if (diff < 0) cause = `Triple Whale's blended ad spend is ${money(diff)} lower than the platforms report, usually a platform Triple Whale has not synced yet for these days.`;
  else cause = `Triple Whale's blended ad spend is ${money(diff)} higher: it also counts spend no platform read here covers yet, such as Snapchat, CTV or affiliate payouts, and custom ad costs set in Triple Whale.`;
  return { store: r2(store), platforms: r2(platforms), diff, pct, show: pct > 0.05,
    note: `Triple Whale says ${money(store)} of ad spend; the platforms add up to ${money(platforms)}. ${cause}` };
}

/** Amazon ad spend counts in Ad spend (and so the bottom of Store MER) only when the brand counts Amazon in MER
    (Brand settings, Cole 12-07): off = online store sales over ad spend without Amazon ads; on = Amazon sales join the
    top and Amazon ads join the bottom. opts.allSpend: always count it (the Amazon page reads its own row). brand:
    whose setting; none = the brand on screen. */
export function amazonSpendCounted(opts = {}, brand = null) {
  if (opts.allSpend) return true;
  if (opts.webOnly) return false;   // Plan > Profit: the online store only, its costs and its ads (Amazon has no cost read)
  return includeChannels(brand).includes('amazon');
}
/** Why Amazon ads are out of Ad spend (and so Store MER), or null when they are in. The switch is off; or it is on but
    the store read has no Amazon sales for the window (coordinator 12-06: adding the ads with no Amazon sales on top
    only pulls MER down); or the all-brands total, whose top never carries Amazon sales. */
export const AMAZON_OUT = {
  off: 'Amazon ads left out (Amazon does not count in MER in Brand settings)',
  web: 'Amazon ads left out (profit here is the online store only: Amazon has no costs read)',
  unread: 'Amazon ads left out: Amazon sales are not read, so Store MER leaves both out',
  all: 'Amazon ads left out: the all-brands total has no Amazon sales',
};
/** Amazon sales for one brand and window from the store read: a number when Triple Whale sent Amazon rows ($0 included,
    a real read), null when it sent none (not read). The hub's sumM answers null for no rows, never 0. */
async function amazonSalesRead(b, win, opts = {}) {
  try {
    const s = await loadStore(b, win, opts);
    const c0 = (brandRow(s.data, b) || {}).cur;
    return c0 && c0.amazon ? num(c0.amazon.sales) : null;
  } catch { return null; }
}

/** Every connected platform's spend plus custom ad spend. Never Triple Whale blended spend. Rows sum to the value. */
export async function adSpend(brand, win, opts = {}) {
  const key = 'ad_spend';
  const b = full(brand); win = winOf(b, win);
  const source = src('mixed');
  if (b !== 'all' && !opts.allSpend) await merChannelsFor(b);
  let amzIn = amazonSpendCounted(opts, b);
  if (b === 'all') {
    /* Meta from Meta; Google is Triple Whale's ga_adCost; TikTok, Pinterest and Amazon ads from channels[]
       (read through Triple Whale). The prev block has no channel spend, so the compare is left out when
       channel spend is in the value. */
    /* the all-brands top (overview sales) never adds Amazon sales, so Amazon ads stay out of this bottom unless the
       Amazon page asks for every row (allSpend) */
    const OTHER = ['tiktok', 'pinterest', 'amazon'].filter(k => k !== 'amazon' || opts.allSpend);
    const chan = (a, id) => num((((a && a.channels) || []).find(c => c.id === id) || {}).spend);
    const s = await overviewSum(key, win, opts, (w, a) => {
      const parts = { meta: num(w.meta_spend), google: num(w.google_spend), extra: num(w.ad_expense) };
      OTHER.forEach(k => { parts[k] = chan(a, k); });
      return { value: Object.values(parts).reduce((t, v) => t + (v || 0), 0), parts };
    });
    if (s.fail) return s.fail;
    const LBL = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', pinterest: 'Pinterest', amazon: 'Amazon ads', extra: 'Custom ad spend' };
    const srcOf = k => (k === 'extra' ? src('app', 'Brand costs') : k === 'meta' ? src('meta') : src(k in SOURCES ? k : 'triple_whale', `${LBL[k]} spend, read through Triple Whale`));
    const rows = s.rows.map(r => ({ id: r.id, label: r.label, value: r.value, source,
      children: sumBreakdown(Object.keys(LBL).filter(k => r.parts[k] > 0).map(k => ({ id: k, label: LBL[k], value: r.parts[k], source: srcOf(k) })), r.value, 'money').rows }));
    const chanSpend = s.rows.some(r => OTHER.some(k => r.parts[k] > 0));
    const fa = { value: s.total, source, asOf: s.o.asOf, breakdown: sumBreakdown(rows, s.total, 'money'), compare: s.cw && !chanSpend ? compareOf(key, s.total, s.then, opts.compare, s.cw) : null };
    if (!opts.allSpend) {
      const left = s.accts.reduce((t, a) => t + (chan(a, 'amazon') || 0), 0);
      if (left > 0) { fa.amazonLeftOut = r2(left); fa.includes = AMAZON_OUT.all; }
    }
    return mk(key, b, win, fa);
  }
  const sub = { ...opts, compare: opts.compare, series: opts.series, breakdown: opts.breakdown !== false };
  const live = PLATFORMS.filter(p => has(b, p));
  const [plats, client, all] = await Promise.all([
    Promise.all(live.map(p => platformSpend(b, p, win, sub))),
    loadClient(b, win, opts),
    loadPaid(b, 'all', win, 'lastPlatformClick', opts),
  ]);
  const rows = [];
  const notes = [], missing = [];
  plats.forEach((m, i) => {
    if (m.value != null) rows.push({ id: live[i], label: PNAME[live[i]], value: m.value, source: m.source, children: m.breakdown ? m.breakdown.rows : null });
    else if (m.state !== 'not_connected') { notes.push(`${PNAME[live[i]]}: ${m.stateNote || m.state}`); missing.push(live[i]); }
  });
  const allRow = brandRow(all.data, b);
  let amazonLeftOut = null, amazonWhy = opts.webOnly ? 'web' : 'off';
  /* switch on, but no Amazon sales read for the window: the ads stay out too (never a bottom without its top) */
  const amzRow = ((allRow && allRow.rows) || []).find(r => r.id === 'amazon' && num(r.spend) > 0);
  if (amzIn && amzRow && !opts.allSpend && (await amazonSalesRead(b, win, opts)) == null) { amzIn = false; amazonWhy = 'unread'; }
  for (const r of (allRow && allRow.rows) || []) {
    if (PLATFORMS.includes(r.id) || !(num(r.spend) > 0)) continue;
    if (r.id === 'amazon' && !amzIn) { amazonLeftOut = num(r.spend); continue; }
    rows.push({ id: r.id, label: r.label || r.id, value: num(r.spend), source: src(r.id in SOURCES ? r.id : 'triple_whale', `${r.label || r.id} spend, read through Triple Whale`) });
  }
  const t = client.data && client.data.totals;
  const extra = t ? num(t.ad_expense) : null;
  if (extra > 0) rows.push({ id: 'extra', label: 'Custom ad spend', value: extra, source: src('app', 'Brand costs') });
  const value = rows.length ? r2(rows.reduce((s, r) => s + r.value, 0)) : null;
  const stamps = [client.asOf, ...plats.map(m => Date.parse(m.asOf) || null)].filter(Boolean);
  const f = { value, source, asOf: stamps.length ? Math.min(...stamps) : null };
  if (amazonLeftOut > 0) { f.amazonLeftOut = r2(amazonLeftOut); f.includes = AMAZON_OUT[amazonWhy]; }
  /* a connected platform whose read failed is left out of the total: say so (partial + missing ids), never a silent sum */
  if (notes.length) { f.state = value == null ? 'pending' : 'ok'; f.stateNote = notes.join('. '); }
  if (missing.length) { f.partial = value != null; f.missing = missing; }
  /* Ad spend is the platforms' sum (Cole 11-30, fix 7). Triple Whale's blended spend (the store read's own spend) is
     never a visible line: a gap over 5% is a hover note in the panel with its plain cause (spendGap). */
  if (t && okNum(t.spend) && value) f.gap = spendGap({ store: +t.spend, platforms: value, rows });
  if (opts.breakdown !== false) f.breakdown = sumBreakdown(rows, value, 'money');
  /* the series from the platform reads themselves (the same numbers as the value), plus custom ad spend by day */
  if (opts.series !== false) {
    const by = new Map();
    const addS = (date, v) => { if (date && okNum(v)) by.set(date, (by.get(date) || 0) + +v); };
    plats.forEach(m => (m.series || []).forEach(p => addS(p.date, p.value)));
    ((client.data && client.data.rows) || []).forEach(r => addS(r.date, r.ad_expense));
    /* the non-platform rows the value holds (Amazon ads, Pinterest through the hub): by day when the hub's series
       carries that id; a row with no daily numbers is named in seriesMissing, never spread over the days */
    const hubDays = (allRow && Array.isArray(allRow.series)) ? allRow.series : [];
    const others = rows.filter(r => !PLATFORMS.includes(r.id) && r.id !== 'extra');
    const seriesMissing = [];
    others.forEach(r => {
      const daily = hubDays.filter(d => d && okNum(d[r.id]));
      if (daily.length) daily.forEach(d => addS(d.date, d[r.id]));
      else seriesMissing.push(r.label || r.id);
    });
    if (seriesMissing.length) f.seriesNote = seriesMissing.join(' and ') + ' spend has no daily numbers yet, so the days leave it out';
    if (by.size >= 1) f.series = [...by.keys()].sort().map(d => ({ date: d, value: r2(by.get(d)) }));
  }
  const kind = compareKind(opts), cw = kind && win.preset !== 'today' ? compareWindow(win, kind) : null;
  if (kind && win.preset === 'today') f.compare = await sameHoursCompare(key, b, win, kind, 'spend');
  if (cw) {
    const thenPlats = plats.map(m => (m.compare ? m.compare.value : null));
    const pc = await loadClient(b, cw, opts);
    let thenExtra = (pc.data && pc.data.totals && num(pc.data.totals.ad_expense)) || 0;
    /* the other platforms' prior spend (Pinterest, Amazon ads) when the hub's prev window is this one */
    if (allRow && paidPrevOk(all.data, cw)) for (const r of allRow.rows || []) if (!PLATFORMS.includes(r.id) && (r.id !== 'amazon' || amzIn) && num(r.spend) > 0) thenExtra += num(r.prev_spend) || 0;
    const then = thenPlats.some(v => v != null) ? thenPlats.reduce((s, v) => s + (v || 0), 0) + thenExtra : null;
    f.compare = compareOf(key, value, then, kind, cw);
  }
  if (opts.goal !== false && (win.preset === 'mtd' || win.preset === 'last-month')) f.goal = await goalFor(b, 'spend', { date: win.to, from: win.from, preset: win.preset });
  return mk(key, b, win, f);
}

/* ======================= Store: sales walk, by day, channels, products, stock, website (track S) =======================
   Store > Sales, Products and Website read through these. Loaders (load()) only on routes with a sample fixture
   (/api/client, /api/hub/store); the rest are pure shapers named ...From, fed by pages/store/reads.js. Every return
   carries source, window, asOf and state; a number that cannot be read is null with a state, never 0. */
const S_STATE = (f = {}) => ({ source: f.source || null, window: f.window || null, asOf: f.asOf ? new Date(f.asOf).toISOString() : null, state: f.state || 'ok', stateNote: f.stateNote || null });
const sPct = (a, b) => (okNum(a) && okNum(b) && +b !== 0 ? +a / +b : null);
/** The store read's own row for this brand and window: { row, data, asOf, error }. */
async function sStoreRow(b, win, opts = {}) {
  const s = await loadStore(b, win, opts);
  return { row: brandRow(s.data, b), data: s.data, asOf: s.asOf, error: s.error };
}
/** The hub store read's previous block covers this compare window (the server sends the previous period only). */
const sPrevOk = (data, cw) => !!cw && prevMatches(data && data.window && data.window.pf, data && data.window && data.window.pt, cw, 'previous');

/* NUMBERS AUDIT NUM-7 (2026-12-01): when store sales are the online store, the money walk is the online store's too
   (the store read's cur.web: Shopify's own web split). Grunk's other channels carry full price lines at near 100% off
   (Nov 26: whole store gross $27,835 against $6,618 online), so an every-channel walk read $312,254 gross and $257,431
   discounts for $43,617 of online sales. Without cur.web it is every channel, as before. */
const walkCur = (sc, salesScope) => (sc && sc.web && okNum(sc.web.gross) && salesScope && (STORE_SCOPE[salesScope] || {}).webOnly ? sc.web : sc);
export const walkCurFor = walkCur;
/* the window before on the same scope (review 2026-12-01): the online store walk compares with the online store before,
   never with every channel; no online store block before = no compare */
const walkPrev = (cur, prev, sc) => (sc === cur ? prev : prev && prev.web && okNum(prev.web.gross) ? prev.web : null);
export const walkPrevFor = walkPrev;
/* NUM-6: refunds land on the ORDER's day (Shopify orders money, as Triple Whale's refund_money), and cancelled
   orders are left out of sales and refunds alike (Triple Whale counts a cancelled order's refund: 6 of Bonk's 10
   refunds, Nov 24 to 30, 4 of them Amazon orders). */
export const REFUNDS_DEF = 'Money refunded on the orders placed in these dates, on the order’s day. Cancelled orders are left out of sales and refunds.';
/** The line under Refunds (2026-12-02): "2 cancelled orders ($289) not counted", or null when the window has none or the
    count is not known. c = the store read's cancelled block ({ orders, sales }) on the same scope as the walk (walkCur:
    the online store's when store sales are the online store only). Whole dollars. Triple Whale counts a cancelled
    order's refund, so this is why our Refunds can read under theirs (Lucky Nov 25 to Dec 1: $0 against $790). */
export function cancelledLine(c, currency = 'USD') {
  if (!c || !okNum(c.orders) || +c.orders <= 0) return null;
  const n = +c.orders;
  return `${fmtCount(n)} cancelled order${n === 1 ? '' : 's'}${okNum(c.sales) ? ' (' + fmtMoney(+c.sales, { cur: currency, cents: false }) + ')' : ''} not counted`;
}

/** salesWalk(brand, win, { compare }): Gross sales, minus Discounts, minus Returns, plus Shipping charged, equals
    Store sales. rows: [{ id, label, value, sign, pctOfGross, prev, changePts }], total (the Store sales tile),
    equalsStoreSales (the rows, an "Other" row included, land on the tile). An "Other" row only on a real gap. */
export async function salesWalk(brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  const base = { key: 'sales_walk', label: 'Sales breakdown', rows: [], total: null, equalsStoreSales: false, gap: null, compareNote: null, scope: STORE_SCOPE.all.id, includes: STORE_SCOPE.all.label };
  if (b === 'all') return { ...base, ...S_STATE({ window: win, state: 'pending', stateNote: 'One brand at a time' }) };
  const [st, sales] = await Promise.all([sStoreRow(b, win, opts), storeSales(b, win, { compare: 'none', breakdown: false, series: false, goal: false, fresh: opts.fresh })]);
  const sc = walkCur(st.row && st.row.cur, sales.scope);
  const source = st.row ? storeSourceOf(st.row, win) : src('shopify');
  if (!sc || !okNum(sc.gross)) return { ...base, ...S_STATE({ source, window: win, asOf: st.asOf, state: st.error ? 'error' : 'pending', stateNote: st.error ? String(st.error.message || st.error) : 'The store read has no gross sales for these dates' }) };
  const kind = compareKind(opts), cw = kind ? compareWindow(win, kind) : null;
  const pv = cw && sPrevOk(st.data, cw) ? walkPrev(st.row.cur, st.row.prev, sc) : null;
  const parts = [['gross', 'Gross sales', 'gross', 1], ['discounts', 'Discounts', 'discounts', -1], ['returns', 'Refunds', 'returns', -1], ['shipping', 'Shipping charged', 'shipping', 1]];
  const rows = parts.map(([id, label, f, sign]) => {
    const value = num(sc[f]), prev = pv ? num(pv[f]) : null;
    const share = sPct(value, sc.gross), pshare = pv ? sPct(prev, pv.gross) : null;
    return { id, label, value, sign, pctOfGross: share, prev, changePts: share != null && pshare != null ? r2((share - pshare) * 100) : null };
  });
  /* the cancelled orders left out of Refunds, on the walk's own scope (sc is the online store's block when it is) */
  const cxNote = cancelledLine(sc.cancelled, cur(b));
  if (cxNote) Object.assign(rows.find(r => r.id === 'returns'), { note: cxNote, noteDef: REFUNDS_DEF, cancelled: { orders: +sc.cancelled.orders, sales: num(sc.cancelled.sales) } });
  const walked = r2(rows.reduce((t, r) => t + (r.value || 0) * r.sign, 0));
  const total = sales.value;
  if (okNum(total) && Math.abs(total - walked) > 0.5) {
    const g = r2(total - walked);
    const scp = sales.scope ? STORE_SCOPE[sales.scope] || STORE_SCOPE.all : STORE_SCOPE.all;
    rows.push({ id: 'other', label: scp.webOnly ? 'Other channels and not matched' : 'Not matched', value: Math.abs(g), sign: g < 0 ? -1 : 1, pctOfGross: sPct(Math.abs(g), sc.gross), prev: null, changePts: null });
  }
  const sum = r2(rows.reduce((t, r) => t + (r.value || 0) * r.sign, 0));
  const prevTotal = pv ? r2(['gross', 'shipping'].reduce((t, k) => t + (num(pv[k]) || 0), 0) - ['discounts', 'returns'].reduce((t, k) => t + (num(pv[k]) || 0), 0)) : null;
  return { ...base, rows, total, totalPctOfGross: sPct(total, sc.gross), prevTotal, walked, gap: okNum(total) ? r2(total - walked) : null, equalsStoreSales: okNum(total) && Math.abs(sum - total) < 0.01,
    scope: sales.scope || STORE_SCOPE.all.id, includes: sales.includes || STORE_SCOPE.all.label,
    compareNote: kind && !pv ? (kind === 'previous' ? 'The store read did not send the previous period' : 'The store read sends the previous period only') : null,
    ...S_STATE({ source, window: win, asOf: st.asOf, state: total == null ? 'pending' : 'ok', stateNote: total == null ? sales.stateNote || 'Store sales not synced yet' : null }) };
}

/* Discounts and refunds: dollars as the value, the rate as parts (part over whole); lower is better. */
async function storeMoneyLine(key, brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  const L = key === 'discounts'
    ? { label: 'Discounts', field: 'discounts', den: 'Gross sales', definitionText: 'Money taken off orders by discount codes and automatic discounts.', formula: 'Discount rate = discounts / gross sales' }
    : { label: 'Refunds', field: 'returns', den: 'Store sales', definitionText: REFUNDS_DEF, formula: 'Refund rate = refunds / store sales' };
  let source = src('shopify');
  if (b === 'all') return { ...mk(key, b, win, { value: null, state: 'pending', stateNote: 'One brand at a time', label: L.label, format: 'money', source }), better: 'down', rate: null };
  const [st, sales] = await Promise.all([sStoreRow(b, win, opts), storeSales(b, win, { compare: 'none', breakdown: false, series: false, goal: false, fresh: opts.fresh })]);
  const sc = walkCur(st.row && st.row.cur, sales.scope);
  if (st.row) source = storeSourceOf(st.row, win);
  if (!sc) return { ...mk(key, b, win, { value: null, label: L.label, format: 'money', source, state: st.error ? 'error' : 'pending', stateNote: st.error ? String(st.error.message || st.error) : 'Not in the store read for these dates' }), better: 'down', rate: null };
  const value = num(sc[L.field]);
  const den = key === 'discounts' ? num(sc.gross) : sales.value;
  const rate = sPct(value, den);
  const kind = compareKind(opts), cw = kind ? compareWindow(win, kind) : null;
  const pv = cw && sPrevOk(st.data, cw) ? walkPrev(st.row.cur, st.row.prev, sc) : null;
  let compare = null;
  if (pv) {
    const then = num(pv[L.field]);
    const delta = okNum(value) && okNum(then) ? value - then : null;
    compare = { kind, window: cw, value: then, delta: r2(delta), deltaPct: delta != null && then ? delta / Math.abs(then) : null, better: delta == null || delta === 0 ? null : delta < 0 };
  }
  const m = mk(key, b, win, { value, label: L.label, format: 'money', source, asOf: st.asOf, definitionText: L.definitionText, formula: L.formula, compare,
    compareNote: kind && !pv ? 'Compare: the store read sends the previous period only' : null,
    parts: { num: value, den, denLabel: L.den } });
  return { ...m, better: 'down', rate, rateLabel: L.label === 'Discounts' ? 'of gross sales' : 'of store sales' };
}
export const discounts = (b, w, o) => storeMoneyLine('discounts', b, w, o);
export const refunds = (b, w, o) => storeMoneyLine('refunds', b, w, o);

/** salesByDay(brand, win, opts): { rows: [{ date, sales, orders, aov, newCustomers, spend, mer }], total } from the
    same metrics as the tiles (store sales, orders, new customers, ad spend), so the total row IS the tiles. AOV and
    MER per day and in the total are sum over sum. */
export async function salesByDay(brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  const o = { compare: 'none', breakdown: false, goal: false, series: true, fresh: opts.fresh };
  const [sales, ords, nc, spend] = await Promise.all([storeSales(b, win, o), orders(b, win, o), newCustomers(b, win, o), adSpend(b, win, o)]);
  const by = (m, d) => { const p = (m.series || []).find(x => x.date === d); return p ? p.value : null; };
  const dates = [...new Set([...(sales.series || []), ...(ords.series || [])].map(p => p.date))].filter(Boolean).sort();
  const rows = dates.map(date => {
    const s = by(sales, date), n = by(ords, date), sp = by(spend, date);
    return { date, sales: s, orders: n, aov: div(s, n), newCustomers: by(nc, date), spend: sp, mer: div(s, sp) };
  });
  const total = { sales: sales.value, orders: ords.value, aov: div(sales.value, ords.value), newCustomers: nc.value, spend: spend.value, mer: div(sales.value, spend.value) };
  const bad = [sales, ords, nc].find(m => m.state === 'error' || m.state === 'not_connected');
  return { key: 'sales_by_day', label: 'Sales by day', rows, total, spendNote: spend.seriesNote || null, sample: isSample(),
    ...S_STATE({ source: sales.source, window: win, asOf: sales.asOf, state: bad ? bad.state : rows.length ? 'ok' : 'pending', stateNote: bad ? bad.stateNote : rows.length ? null : 'No days synced yet' }) };
}

/** salesChannels(brand, win): Online store (store sales, with its scope label), Amazon and TikTok Shop from the store
    read. show is false unless Amazon or TikTok Shop sold something. */
export async function salesChannels(brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  if (b === 'all') return { key: 'sales_channels', rows: [], total: null, show: false, ...S_STATE({ window: win, state: 'pending', stateNote: 'One brand at a time' }) };
  const so = { compare: 'none', breakdown: false, series: false, goal: false, fresh: opts.fresh };
  const [st, sales, ords] = await Promise.all([sStoreRow(b, win, opts), storeSales(b, win, so), orders(b, win, so)]);
  const sc = st.row && st.row.cur;
  /* AUDIT B-17/18 (2026-12-06): Shopify's own channel split (each order's sales channel, from the order-lines read)
     when the store read carries it, on every brand alike; never the store total less Amazon as a remainder. */
  const ch = st.row && st.row.channels && Array.isArray(st.row.channels.rows) ? st.row.channels : null;
  if (ch && ch.rows.length) {
    const shop = src('shopify', 'Shopify orders by sales channel, before tax');
    const crow = ch.rows.filter(r => okNum(r.sales) && (+r.sales > 0 || +r.orders > 0))
      .map(r => ({ id: String(r.id), label: r.label || String(r.id), note: null, sales: r2(+r.sales), orders: num(r.orders), source: shop }));
    const ctot = okNum(ch.total) ? r2(+ch.total) : r2(crow.reduce((t, r) => t + r.sales, 0));
    crow.forEach(r => { r.share = sPct(r.sales, ctot); });
    crow.sort((x, y) => y.sales - x.sales);
    return { key: 'sales_channels', rows: crow, total: ctot, show: crow.length > 1, basis: 'shopify', scopeLabel: 'All Shopify channels',
      ...S_STATE({ source: shop, window: win, asOf: st.asOf, state: 'ok' }) };
  }
  const amazon = sc && sc.amazon ? { sales: num(sc.amazon.sales), orders: num(sc.amazon.orders) } : null;
  const tts = sc && sc.tiktok_shop ? { sales: num(sc.tiktok_shop.sales), orders: num(sc.tiktok_shop.orders) } : null;
  const show = !!((amazon && amazon.sales > 0) || (tts && tts.sales > 0));
  const scope = scopeOf(sales);
  const tw = src('triple_whale', 'As Triple Whale reads the channel');
  const rows = [{ id: 'shopify', label: 'Online store', note: scope.label, sales: sales.value, orders: ords.value, source: sales.source }];
  if (amazon && amazon.sales > 0) rows.push({ id: 'amazon', label: 'Amazon', note: null, sales: amazon.sales, orders: amazon.orders, source: tw });
  if (tts && tts.sales > 0) rows.push({ id: 'tiktok', label: 'TikTok Shop', note: null, sales: tts.sales, orders: tts.orders, source: tw });
  const total = rows.every(r => okNum(r.sales)) ? r2(rows.reduce((t, r) => t + r.sales, 0)) : null;
  rows.forEach(r => { r.share = sPct(r.sales, total); });
  /* no Shopify split yet: say what was not read instead of drawing the store as 100% of everything */
  const unread = st.row && st.row.channels === null && !show ? 'Channel split not read yet: Amazon and other channels not read' : null;
  return { key: 'sales_channels', rows, total, show, basis: 'tw', unread, scopeLabel: scope.label,
    ...S_STATE({ source: sales.source || src('shopify'), window: win, asOf: st.asOf, state: sc ? 'ok' : st.error ? 'error' : 'pending' }) };
}

/** productRowsFrom(storeAnswer, { brand, win, asOf }): the store read's top products as rows { id, title, orders,
    sales, share } (share of the listed products' sales). approx: Triple Whale orders, first 3 items per cart, top 12. */
export function productRowsFrom(answer, { brand, win, asOf = null, prev = false } = {}) {
  const b = brandObj(brand);
  const row = answer && Array.isArray(answer.brands) ? answer.brands.find(x => !x.act_id || (b !== 'all' && x.act_id === b.id)) || null : null;
  /* AUDIT B-13/14 (2026-12-06): product_basis 'shopify_lines' = each product's OWN order-line revenue from Shopify
     (price x quantity less that line's discounts; never the order value split across its items), every product read,
     share of all product sales. 'pending' = the lines are still being read: no rows, never "No sales". prev: true reads
     the window before (prev_products). An answer with no basis (sample data, an older worker) keeps the cart read. */
  const basis = row ? row.product_basis || null : null;
  if (basis === 'shopify_lines' || basis === 'pending') {
    const lst = prev ? row.prev_products : row.products;
    const note = `From Shopify order lines: price times quantity less discounts, ${row.product_scope === 'web' ? 'online store orders' : 'all store orders'}`;
    const source = src('shopify', note);
    if (basis === 'pending' || !Array.isArray(lst)) {
      return { key: 'products', rows: [], total: null, approx: false, basis: 'pending', note, ...S_STATE({ source, window: win, asOf, state: 'pending', stateNote: 'Product sales from Shopify are still being read' }) };
    }
    const rows = lst.map(p => ({ id: String(p.id), title: (p.title || String(p.id)) + (p.gift ? ' (free gift or add-on)' : ''), gift: !!p.gift, orders: num(p.orders), qty: num(p.qty), sales: num(p.revenue ?? p.sales) }));
    const t0 = prev ? row.prev_product_total : row.product_total;
    const total = okNum(t0) ? r2(+t0) : r2(rows.reduce((t, r) => t + (r.sales || 0), 0));
    rows.forEach(r => { r.share = sPct(r.sales, total); });
    rows.sort((x, y) => (y.sales || 0) - (x.sales || 0));
    return { key: 'products', rows, total, sold: rows.filter(r => r.orders > 0).length, top: rows[0] || null, approx: false, basis: 'shopify_lines', note, ...S_STATE({ source, window: win, asOf, state: 'ok', stateNote: rows.length ? null : 'No product sold in these dates' }) };
  }
  /* review 2026-12-06: Shopify's order lines do not cover the window yet (older than the history read, or still
     filling): how many orders had each product in the cart (Triple Whale), with NO sales per product, never an order's
     total split across its items. No window before (prev): nothing to compare. */
  if (basis === 'cart_orders') {
    const lst = prev ? null : row.products;
    const note = 'Shopify product sales for these dates are still being read. Until then: how many orders had each product in the cart'
      + (okNum(row.product_orders) ? ' (' + fmtCount(+row.product_orders) + ' orders Triple Whale followed)' : ' (Triple Whale)') + ', with no sales per product';
    const source = src('triple_whale', note);
    if (!Array.isArray(lst) || !lst.length) return { key: 'products', rows: [], total: null, approx: true, basis: 'cart_orders', note, ...S_STATE({ source, window: win, asOf, state: 'pending', stateNote: 'Product sales from Shopify are still being read' }) };
    const rows = lst.map(p => ({ id: String(p.id), title: (p.title || String(p.id)) + (p.gift ? ' (free gift or add-on)' : ''), gift: !!p.gift, orders: num(p.orders), qty: null, sales: null, share: null }))
      .sort((x, y) => y.orders - x.orders);
    return { key: 'products', rows, total: null, sold: rows.length, top: null, approx: true, basis: 'cart_orders', note, ...S_STATE({ source, window: win, asOf, state: 'ok', stateNote: null }) };
  }
  const list = row && Array.isArray(prev ? row.prev_products : row.products) ? (prev ? row.prev_products : row.products) : null;
  /* NUM-8 (2026-12-01): say what the table counts. Products added to the cart on the orders Triple Whale's pixel
     followed (Bonk, 30 days: 1,229 of the store's 2,008 orders), the first 3 per order, the top 12 only; a free gift or
     an add-on in the cart (Bonk's divot tool, Grunk's return protection) is marked, not left to lead the table. */
  const pOrders = row && okNum(row.product_orders) ? +row.product_orders : null;
  /* the store's orders on the same scope as the Orders tile: the online store's when the read has its block */
  const webO = row && row.cur && row.cur.web && okNum(row.cur.web.orders) ? +row.cur.web.orders : null;
  const sOrders = webO != null ? webO : row && row.cur && okNum(row.cur.orders) ? +row.cur.orders : null;
  const max = row && okNum(row.product_rows_max) ? +row.product_rows_max : 12;
  const note = `About: what was added to the cart on ${pOrders != null ? fmtCount(pOrders) + ' ' : ''}orders Triple Whale's pixel followed${sOrders != null ? ' (of ' + fmtCount(sOrders) + (webO != null ? ' online store orders)' : ' store orders)') : ''}, first 3 items per order, top ${max}. Free gifts and add-ons are marked`;
  const source = src('triple_whale', note);
  if (!list) return { key: 'products', rows: [], total: null, approx: true, basis: 'cart', note: source.note, ...S_STATE({ source, window: win, asOf, state: 'pending', stateNote: 'No products in the store read for these dates' }) };
  const rows = list.map(p => ({ id: String(p.id), title: (p.title || String(p.id)) + (p.gift ? ' (free gift or add-on)' : ''), gift: !!p.gift, orders: num(p.orders), sales: num(p.revenue ?? p.sales) }));
  const total = r2(rows.reduce((t, r) => t + (r.sales || 0), 0));
  rows.forEach(r => { r.share = sPct(r.sales, total); });
  rows.sort((x, y) => (y.sales || 0) - (x.sales || 0));
  return { key: 'products', rows, total, sold: rows.filter(r => r.orders > 0).length, top: rows[0] || null, approx: true, basis: 'cart', note: source.note, ...S_STATE({ source, window: win, asOf, state: rows.length ? 'ok' : 'pending', stateNote: rows.length ? null : 'No product sold in these dates' }) };
}
/** productRows(brand, win): the store read (/api/hub/store) through productRowsFrom. */
export async function productRows(brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  if (b === 'all') return productRowsFrom(null, { brand: b, win });
  const s = await loadStore(b, win, opts);
  const out = productRowsFrom(s.data, { brand: b, win, asOf: s.asOf });
  return s.error && !s.data ? { ...out, state: 'error', stateNote: String(s.error.message || s.error) } : out;
}

/** productSpendFrom(stockads, { win, error }): Meta spend tied to each product (Triple Whale orders over the last 30
    days, fixed), by product id. Read with or without a stock feed. -> { byId: { id: { adSpend30, ads, adIds } },
    window: { from, to }, state ok | error | none } */
export function productSpendFrom(stockads, { win, error = null, asOf = null } = {}) {
  const source = src('meta', 'Meta spend tied to products through Triple Whale orders, last 30 days');
  if (!stockads || !stockads.products) {
    return { key: 'product_spend', byId: {}, adsWindow: null, ...S_STATE({ source, window: win, asOf, state: error ? 'error' : 'none', stateNote: error ? 'Meta spend by product did not load: ' + error : 'No Meta spend by product for this brand' }) };
  }
  const byId = {};
  Object.entries(stockads.products).forEach(([id, v]) => { byId[String(id)] = { adSpend30: num(v && v.spend), ads: num(v && v.ads), adIds: [] }; });
  Object.entries(stockads.ads || {}).forEach(([ad, list]) => (list || []).forEach(([pid]) => { const k = String(pid); if (!byId[k]) byId[k] = { adSpend30: 0, ads: 0, adIds: [] }; byId[k].adIds.push(String(ad)); }));
  return { key: 'product_spend', byId, adsWindow: stockads.from ? { from: stockads.from, to: stockads.to } : null, ...S_STATE({ source, window: win, asOf, state: 'ok' }) };
}

/** stockRowsFrom({ brands, state, stockads, products, error }, { win, asOf, lowDays }): the stock feed by product.
    brands: the what=brands answer (no feed: not_connected, never zeros); error: the brands or state read failed
    ("did not load", never "not connected"). Per row: onHand, daysLeft (the feed's runOutDays; 0 when out), status:
    out (nothing on hand, or Supply's own status out), low (days left under the brand's low line, lowDays: v5's
    stock_low_days, default 30; Supply's cover_days is the order cover, never the low line), else ok. spendOnLow: Meta
    spend (stockads, last 30 days) on low or out rows. */
export function stockRowsFrom({ brands = null, state = null, stockads = null, products = null, error = null } = {}, { win, asOf = null, lowDays = 30 } = {}) {
  const source = src('shopify', 'Stock feed: the store inventory');
  const low0 = okNum(lowDays) && +lowDays > 0 ? +lowDays : 30;
  if (error) return { key: 'stock', rows: [], lowDays: low0, spendOnLow: null, ...S_STATE({ source, window: win, asOf, state: 'error', stateNote: 'Stock did not load: ' + error }) };
  const feed = brands && Array.isArray(brands.brands) && brands.brands.length > 0;
  if (!feed || !state || !Array.isArray(state.products)) {
    return { key: 'stock', rows: [], lowDays: low0, spendOnLow: null, ...S_STATE({ source, window: win, asOf, state: 'not_connected', stateNote: 'No stock feed connected' }) };
  }
  const spend = productSpendFrom(stockads, { win });
  const titles = new Map(((products && products.rows) || []).map(p => [String(p.id), p.title]));
  const live = state.products.filter(p => p && p.status !== 'off' && p.status !== 'drop_done' && ((+p.velocity || 0) > 0.001 || (+p.onHand || 0) > 0 || (+p.incoming || 0) > 0));
  const rows = live.map(p => {
    const id = String(p.id), onHand = Math.max(0, num(p.onHand) || 0), selling = (+p.velocity || 0) > 0.001;
    const out = onHand <= 0 || p.status === 'out';
    const daysLeft = out ? 0 : selling && okNum(p.runOutDays) ? Math.round(+p.runOutDays) : null;
    const status = out ? 'out' : daysLeft != null && daysLeft < low0 ? 'low' : 'ok';
    const sp = spend.byId[id] || null;
    return { id, title: p.title || titles.get(id) || id, onHand, perDay: num(p.velocity), daysLeft, status,
      restock: p.incomingLands || null, incoming: num(p.incoming) || 0, adSpend30: sp ? sp.adSpend30 : spend.state === 'ok' ? 0 : null,
      variants: (p.variants || []).map(v => ({ title: v.axis || v.title || v.sku || '', onHand: Math.max(0, num(v.onHand) || 0), daysLeft: (+v.onHand || 0) <= 0 ? 0 : okNum(v.runOutDays) ? Math.round(+v.runOutDays) : null })) };
  });
  const order = { out: 0, low: 1, ok: 2 };
  rows.sort((x, y) => order[x.status] - order[y.status] || (x.daysLeft ?? 9e9) - (y.daysLeft ?? 9e9));
  const spendOnLow = spend.state === 'ok' ? r2(rows.filter(r => r.status !== 'ok').reduce((t, r) => t + (r.adSpend30 || 0), 0)) : null;
  const low = rows.filter(r => r.status === 'low').length, out = rows.filter(r => r.status === 'out').length;
  return { key: 'stock', rows, lowDays: low0, spendOnLow, low, out, lowOrOut: low + out,
    ...S_STATE({ source, window: win, asOf: asOf || (state.today ? state.today + 'T12:00:00Z' : null), state: 'ok' }) };
}

/** The Analytics answer is usable: no error, sessions read. */
const sGaOk = ga => !!(ga && !ga.error && ga.cur && okNum(ga.cur.sessions) && +ga.cur.sessions > 0);
/** The Analytics read's state: ok, not_connected (the worker says not_linked), pending (no sessions in these dates)
    or error (no answer, or another error: "did not load" with the reason). */
function sGaState(ga, note) {
  if (sGaOk(ga)) return { state: 'ok', note: null };
  if (ga && ga.error === 'not_linked') return { state: 'not_connected', note: 'Google Analytics is not connected' };
  if (ga && !ga.error) return { state: 'pending', note: 'Google Analytics has no sessions for these dates' };
  const why = note || (ga && ga.error ? String(ga.error) : null);
  return { state: 'error', note: 'Google Analytics did not load' + (why ? ': ' + why : '') };
}
/** websiteFunnelFrom({ ga, gaNote, storeFunnel }, { win, asOf }): Sessions, Add to cart, Checkout, Orders. Each step's
    rate is to sessions, now and in the previous period (one base for the chart and its previous line). Google
    Analytics event counts first; without it the Triple Whale pixel funnel (metrics.storeFunnel), its source naming
    why (not connected, or did not load); neither: the Analytics state. Also conversion by day and devices. */
export function websiteFunnelFrom({ ga = null, gaNote = null, storeFunnel: sf = null } = {}, { win, asOf = null, visits = false, storeFirst = false } = {}) {
  const chg = (a, b) => (okNum(a) && okNum(b) && +b !== 0 ? +a / +b - 1 : null);
  const step = (id, label, value, sessions, prev, prevSessions) => ({ id, label, value: num(value), rate: sPct(value, sessions), prev: num(prev), prevRate: sPct(prev, prevSessions),
    change: chg(value, prev), rateChange: chg(sPct(value, sessions), sPct(prev, prevSessions)) });
  const gs = sGaState(ga, gaNote);
  /* storeFirst (Store > Website, audit B-16, 2026-12-06): the headline sessions, add to carts, orders and conversion come
     from the store read, the same source as Store > Sales (Triple Whale pixel sessions, Shopify orders), so the two
     pages never disagree. Google Analytics (GA4) stays only for what the store read cannot split: conversion by day
     and by device, labelled GA4 (gaDays). */
  if (storeFirst && sf && sf.state === 'ok') {
    const pr = sf.prev || null;
    const steps = [step('sessions', 'Sessions', sf.sessions, sf.sessions, pr && pr.sessions, pr && pr.sessions), step('carts', 'Add to cart', sf.carts, sf.sessions, pr && pr.carts, pr && pr.sessions),
      step('orders', 'Orders', sf.orders, sf.sessions, pr && pr.orders, pr && pr.sessions)].filter(s => s.value != null);
    const g = gs.state === 'ok' ? websiteFunnelFrom({ ga, gaNote }, { win, asOf, visits }) : null;
    const ordersNote = sf.web ? 'online store orders from Shopify' : 'orders from the store';
    return { key: 'website_funnel', via: 'store', base: 'sessions', steps, days: g ? g.days : [], prevDays: g ? g.prevDays : [], devices: g ? g.devices : [], gaDays: !!g, hasPrev: !!pr, gaState: gs.state, gaNote: gs.note,
      ...S_STATE({ source: src('triple_whale', `Same as Store > Sales: sessions and add to carts from the Triple Whale pixel, ${ordersNote}`), window: win, asOf: sf.asOf || asOf, state: 'ok' }) };
  }
  if (gs.state === 'ok') {
    const c = ga.cur, p = ga.prev && okNum(ga.prev.sessions) ? ga.prev : null;
    /* visits (both looks since 2026-12-02): visits with an add to cart / a checkout (the worker's atcSessions), what Triple
       Whale counts; GA4's addToCarts is an event count (every click), 3x to 12x higher. A missing visit count drops the
       step (the tile reads Not read); it never falls back to clicks. visits: false is kept for callers that want clicks. */
    const byVisit = !!visits;
    const vis = (o, k) => (o && okNum(o[k]) ? o[k] : null);
    const cart = o => o && (byVisit ? vis(o, 'atcSessions') : o.addToCarts), chk = o => o && (byVisit ? vis(o, 'checkoutSessions') : o.checkouts);
    const steps = [step('sessions', 'Sessions', c.sessions, c.sessions, p && p.sessions, p && p.sessions), { ...step('carts', 'Add to cart', cart(c), c.sessions, cart(p), p && p.sessions), events: byVisit ? num(c.addToCarts) : null },
      step('checkouts', 'Checkout', chk(c), c.sessions, chk(p), p && p.sessions), step('orders', 'Orders', c.ecommercePurchases, c.sessions, p && p.ecommercePurchases, p && p.sessions)].filter(s => s.value != null);
    const days = (ga.days || []).map(d => ({ date: d.date, sessions: num(d.sessions), orders: num(d.ecommercePurchases ?? d.purchases), rate: sPct(d.ecommercePurchases ?? d.purchases, d.sessions) }));
    const prevDays = (ga.prev_days || []).map(d => ({ date: d.date, sessions: num(d.sessions), orders: num(d.ecommercePurchases ?? d.purchases), rate: sPct(d.ecommercePurchases ?? d.purchases, d.sessions) }));
    const devices = (ga.devices || []).map(d => ({ id: String(d.device || 'other'), label: d.device ? String(d.device).charAt(0).toUpperCase() + String(d.device).slice(1) : 'Other', sessions: num(d.sessions), orders: num(d.ecommercePurchases), conversion: sPct(d.ecommercePurchases, d.sessions), atcRate: sPct(byVisit ? vis(d, 'atcSessions') : d.addToCarts, d.sessions) }));
    return { key: 'website_funnel', via: 'google_analytics', base: 'sessions', steps, days, prevDays, devices, hasPrev: !!p, gaState: 'ok', gaNote: null,
      ...S_STATE({ source: src('google_analytics', byVisit ? 'Visits with each step' : 'Event counts'), window: win, asOf, state: 'ok' }) };
  }
  if (sf && sf.state === 'ok') {
    const pr = sf.prev || null;
    const steps = [step('sessions', 'Sessions', sf.sessions, sf.sessions, pr && pr.sessions, pr && pr.sessions), step('carts', 'Add to cart', sf.carts, sf.sessions, pr && pr.carts, pr && pr.sessions),
      step('orders', 'Orders', sf.orders, sf.sessions, pr && pr.orders, pr && pr.sessions)].filter(s => s.value != null);
    return { key: 'website_funnel', via: 'pixel', base: 'sessions', steps, days: [], prevDays: [], devices: [], hasPrev: !!pr, gaState: gs.state, gaNote: gs.note,
      ...S_STATE({ source: src('triple_whale', gs.note + ': sessions and add to carts from the Triple Whale pixel, orders from the store'), window: win, asOf: asOf || sf.asOf, state: 'ok' }) };
  }
  return { key: 'website_funnel', via: null, base: 'sessions', steps: [], days: [], prevDays: [], devices: [], hasPrev: false, gaState: gs.state, gaNote: gs.note,
    ...S_STATE({ source: src('google_analytics'), window: win, asOf, state: gs.state === 'error' ? 'error' : gs.state, stateNote: gs.note + (sf && sf.state === 'error' ? '. The pixel read did not load either' : '. The pixel read has no sessions') }) };
}

/** A landing page's key: the path with the query and trailing slash dropped. */
export function pagePath(u) {
  const strip = p => (p && p !== '/' ? p.replace(/\/+$/, '') || '/' : '/');
  try { return strip(new URL(u).pathname); } catch { return strip(String(u || '').split(/[?#]/)[0]); }
}
const sHost = u => { try { return new URL(u).host.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
/** landingRowsFrom({ ga, gaNote, creative, adsState, adsNote, links, model }, { win, asOf }): one row per landing page
    (query and trailing slash dropped; Analytics rows on one key add up: sessions, add to carts, orders, page sales,
    previous sessions, and engagement weighted by sessions): conversion, add to cart rate, bounce and page sales from
    Analytics; the Meta ads whose link points there with their spend, credited sales and ROAS (sum over sum, the model
    named). unreadSpend: the spend of ads on no page (rows' ad spend + unreadSpend = every ad's spend), split into
    noLinkSpend (the creative read answered with no website link) and notReadSpend (the creative read never answered).
    A failed ads read: adsState 'error', spend null (never $0). */
export function landingRowsFrom({ ga = null, gaNote = null, creative = [], adsState = 'ok', adsNote = null, links = null, model = null } = {}, { win, asOf = null, visits = false } = {}) {
  /* visits (new look): a page's add to carts are visits with one (atcSessions), like the funnel; null when that read failed */
  const cartsOf = r => (visits ? (okNum(r.atcSessions) ? num(r.atcSessions) : null) : num(r.addToCarts));
  const m = modelOf(model || attribution());
  const adsFailed = adsState === 'error';
  const linkOf = id => { const v = links instanceof Map ? links.get(String(id)) : links ? links[String(id)] : null; return v && typeof v === 'object' ? v.link || null : v || null; };
  const thumbOf = id => { const v = links instanceof Map ? links.get(String(id)) : links ? links[String(id)] : null; return v && typeof v === 'object' ? v.thumb || null : null; };
  /* audit B-23 review: an ad the creative read answered for (an entry, link or not) was READ; one with no entry was not */
  const readOf = id => (links instanceof Map ? links.has(String(id)) : !!links && Object.prototype.hasOwnProperty.call(links, String(id)));
  const ads = adsFailed ? [] : (creative || []).filter(a => a && okNum(a.spend) && +a.spend > 0).map(a => ({ id: String(a.id), name: a.name, spend: +a.spend, revenue: num(a.revenue ?? a[m.revenue]), purchases: num(a.purchases),
    roas: div(a.revenue ?? a[m.revenue], a.spend), status: a.status || null, adsetName: a.adsetName || null, thumb: a.thumb || thumbOf(a.id), mediaType: a.mediaType || a.media_type || null, link: linkOf(a.id) || a.landingUrl || a.landing_url || null, read: readOf(a.id) }));
  const hosts = new Map();
  ads.forEach(a => { if (a.link) { const hst = sHost(a.link); if (hst) hosts.set(hst, (hosts.get(hst) || 0) + 1); } });
  const home = [...hosts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] || '';
  const rows = new Map();
  const gs = sGaState(ga, gaNote);
  const add = (a, b) => (a == null && b == null ? null : (a || 0) + (b || 0));
  if (gs.state === 'ok') for (const r of ga.landing || []) {
    if (!r || !r.page || r.page === '(not set)') continue;
    const key = pagePath(r.page);
    const sess = num(r.sessions), eng = okNum(r.engagementRate) && okNum(sess) ? +r.engagementRate * sess : null;
    const prev = rows.get(key);
    if (prev) {
      prev.sessions = add(prev.sessions, sess); prev.carts = add(prev.carts, cartsOf(r)); prev.orders = add(prev.orders, num(r.ecommercePurchases));
      prev.pageSales = add(prev.pageSales, num(r.purchaseRevenue)); prev.prevSessions = add(prev.prevSessions, r.prev ? num(r.prev.sessions) : null);
      prev.engagedSessions = prev.engagedSessions != null && eng != null ? prev.engagedSessions + eng : null; prev.merged = (prev.merged || 1) + 1;
      continue;
    }
    rows.set(key, { page: key, gaPage: r.page, title: r.pageTitle || r.title || null, sessions: sess, carts: cartsOf(r), orders: num(r.ecommercePurchases), pageSales: num(r.purchaseRevenue),
      engagedSessions: eng, prevSessions: r.prev ? num(r.prev.sessions) : null, outside: false, ads: [] });
  }
  let unreadSpend = 0, unread = 0, noLinkSpend = 0, noLink = 0, notReadSpend = 0, notRead = 0;
  for (const a of ads) {
    if (!a.link) { unreadSpend += a.spend; unread++; if (a.read) { noLinkSpend += a.spend; noLink++; } else { notReadSpend += a.spend; notRead++; } continue; }
    const hst = sHost(a.link), pg = pagePath(a.link);
    const key = !home || hst === home ? pg : hst + pg;
    if (!rows.has(key)) rows.set(key, { page: key, gaPage: null, title: null, sessions: null, carts: null, orders: null, pageSales: null, engagedSessions: null, prevSessions: null, outside: !!home && hst !== home, ads: [] });
    rows.get(key).ads.push(a);
  }
  const list = [...rows.values()].map(r => {
    r.ads.sort((x, y) => y.spend - x.spend);
    const adSpend = r.ads.length ? r2(r.ads.reduce((t, a) => t + a.spend, 0)) : null;
    const adSales = r.ads.length && r.ads.some(a => okNum(a.revenue)) ? r2(r.ads.reduce((t, a) => t + (a.revenue || 0), 0)) : null;
    const engaged = sPct(r.engagedSessions, r.sessions);
    return { ...r, engaged, conversion: sPct(r.orders, r.sessions), atcRate: sPct(r.carts, r.sessions), bounce: engaged != null ? r2((1 - engaged) * 10000) / 10000 : null,
      adSpend, adSales, roas: div(adSales, adSpend), adCount: r.ads.length };
  }).sort((x, y) => (y.sessions || 0) - (x.sessions || 0) || (y.adSpend || 0) - (x.adSpend || 0));
  const totalSpend = adsFailed ? null : r2(ads.reduce((t, a) => t + a.spend, 0));
  const state = list.length ? 'ok' : gs.state === 'ok' ? 'pending' : gs.state;
  return { key: 'landing_pages', rows: list, site: home ? 'https://' + home : null, unreadSpend: adsFailed ? null : r2(unreadSpend), unread: adsFailed ? null : unread, totalSpend,
    noLinkSpend: adsFailed ? null : r2(noLinkSpend), noLink: adsFailed ? null : noLink, notReadSpend: adsFailed ? null : r2(notReadSpend), notRead: adsFailed ? null : notRead,
    model: m.id, modelLabel: modelLabel(m.id, 'meta'), modelSource: creditSource(m, 'meta', PNAME.meta).id,
    gaState: gs.state, gaNote: gs.note, adsState: adsFailed ? 'error' : 'ok', adsNote: adsFailed ? 'Meta ads did not load' + (adsNote ? ': ' + adsNote : '') : null,
    ...S_STATE({ source: src('google_analytics', 'Pages: Google Analytics; ads: Meta spend, sales by ' + m.label), window: win, asOf, state, stateNote: list.length ? null : gs.state === 'ok' ? 'No landing pages in these dates' : gs.note }) };
}

/* ======================= ratios over the store ======================= */
async function storeRatio(key, brand, win, opts, topFn, bottomFn) {
  const b = full(brand); win = winOf(b, win);
  /* Store MER follows the Include Amazon / TikTok Shop switch on both sides (Cole 12-06): storeSales adds the included
     channels' sales, adSpend adds Amazon ads only when Amazon is included */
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
  /* Store MER (and CAC beside it) carries its store sales scope, so the label is the same one store sales prints */
  /* the label on the number itself (coordinator 12-06): with no online store split the top is every Shopify channel,
     and it says so; the spend's Amazon note (switch off, or Amazon sales not read) rides along */
  if (key === 'store_mer') {
    f.scope = n.scope || STORE_SCOPE.all.id;
    f.includes = [f.scope === 'all' ? MER_ALL_LABEL : STORE_SCOPE[f.scope].label, d.amazonLeftOut > 0 ? d.includes : null].filter(Boolean).join('. ');
    if (d.amazonLeftOut > 0) f.amazonLeftOut = d.amazonLeftOut;
  }
  if (opts.breakdown !== false) f.breakdown = formula([
    { id: top.key, label: top.label, value: top.value, format: top.format, source: top.source, op: null },
    { id: bottom.key, label: bottom.label, value: bottom.value, format: bottom.format, source: bottom.source, op: '÷' }], value);
  if (opts.series !== false && n.series && d.series && n.series.length === d.series.length) {
    f.series = n.series.map((p, i) => ({ date: p.date, value: div(p.value, d.series[i].value) }));
  }
  /* a spend row with no daily numbers (Amazon ads) is in the value but not in the days: the series says so */
  if (opts.series !== false && f.series && (n.seriesNote || d.seriesNote)) f.seriesNote = n.seriesNote || d.seriesNote;
  /* the two parts by day, so a week or a month is sum over sum (kit bucketRatio), never a mean of daily ratios */
  if (opts.series !== false && n.series && d.series) f.parts = { num: n.series, den: d.series, numC: n.compareSeries || null, denC: d.compareSeries || null };
  if (n.compare && d.compare && n.compare.sameHours && d.compare.sameHours) {
    const now = div(n.compare.sameHours.now, d.compare.sameHours.now), then = div(n.compare.value, d.compare.value);
    f.compare = { ...compareOf(key, now, then, n.compare.kind, n.compare.window), sameHours: { hours: n.compare.sameHours.hours, now: r2(now) } };
  } else if (n.compare && d.compare && !n.compare.sameHours && !d.compare.sameHours) f.compare = compareOf(key, value, div(n.compare.value, d.compare.value), n.compare.kind, n.compare.window);
  else if (win.preset === 'today' && compareKind(opts)) f.compareNote = n.compareNote || d.compareNote || 'Same hours: not read by the hour yet';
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
  const source = creditSource(m, platform, PNAME[platform]);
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
  if (m.tw || m.lc) f.ordersRoute = { brandId: b.id, from: win.from, to: win.to, model: m.send, by: 'platform', id: platform };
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
  const credit = creditSource(m, platform, PNAME[platform]);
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
  const { paid, row } = await paidRow(b, platform, win, m.send, opts);
  if (!row || !row.cur) return paid.error ? errMetric(key, b, win, paid.error, source) : mk(key, b, win, { value: null, source, attribution: m.id });
  /* Meta: sales campaigns only (sales_spend), as the server's own roas / cpa; lead spend buys no sales */
  const spendOf = x => num(platform === 'meta' && okNum(x.sales_spend) ? x.sales_spend : x.spend);
  const pick = x => (kind === 'roas' ? div(x[m.revenue], spendOf(x)) : div(spendOf(x), x[m.purchases]));
  const value = pick(row.cur);
  const f = { value, source, asOf: platform === 'meta' ? metaAsOf(row, paid.asOf, win) : paid.asOf, attribution: m.id };
  if (opts.breakdown !== false) {
    const salesOnly = platform === 'meta' && okNum(row.cur.sales_spend) && +row.cur.sales_spend !== +row.cur.spend;
    const spendPart = { id: 'spend', label: PNAME[platform] + ' spend' + (salesOnly ? ', sales campaigns only' : ''), value: spendOf(row.cur), format: 'money',
      source: platform === 'meta' ? src('meta', [salesOnly ? 'Sales campaigns only. Lead ads are left out.' : null, row.settling ? SHORT_NOTE(row.settling) : null].filter(Boolean).join('. ') || null) : src(platform, `${PNAME[platform]} Ads spend, read through Triple Whale`) };
    const credPart = kind === 'roas'
      ? { id: 'credited', label: 'Sales', value: num(row.cur[m.revenue]), format: 'money', source: credit }
      : { id: 'purchases', label: 'Credited purchases', value: num(row.cur[m.purchases]), format: 'count', source: credit };
    f.breakdown = formula(kind === 'roas' ? [{ ...credPart, op: null }, { ...spendPart, op: '÷' }] : [{ ...spendPart, op: null }, { ...credPart, op: '÷' }], value);
  }
  if (opts.series !== false) {
    /* the daily rows carry total spend only; Meta's sales campaign spend per day comes from series[].camps and the
       campaigns' objectives. With lead campaigns and no camps in the read, the day by day ratio is not drawn. */
    const daySales = platform === 'meta' ? salesSpendByDay(row) : null;
    if (daySales === false) { f.series = null; f.seriesNote = 'Day by day: lead ad spend by day is not in the read'; }
    else {
      f.series = seriesOf(row.series, r => { const sp = daySales ? daySales.get(r.date) : num(r.spend); return kind === 'roas' ? div(r[m.revenue], sp) : div(sp, r[m.purchases]); });
      /* the parts by day (credited sales or spend over spend or purchases), for weeks and months as sum over sum */
      const spS = seriesOf(row.series, r => (daySales ? daySales.get(r.date) ?? null : num(r.spend)));
      const crS = seriesOf(row.series, r => num(kind === 'roas' ? r[m.revenue] : r[m.purchases]));
      if (spS && crS) f.parts = kind === 'roas' ? { num: crS, den: spS } : { num: spS, den: crS };
    }
  }
  if (m.tw || m.lc) f.ordersRoute = { brandId: b.id, from: win.from, to: win.to, model: m.send, by: 'platform', id: platform };
  const ck = compareKind(opts), cw = ck && win.preset !== 'today' ? compareWindow(win, ck) : null;
  if (cw) {
    if (row.prev && paidPrevOk(paid.data, cw)) f.compare = compareOf(key, value, pick(row.prev), ck, cw);
    else { const p = await platformRatio(kind, b, platform, cw, { ...opts, compare: 'none', breakdown: false }); f.compare = compareOf(key, value, p.value, ck, cw); f.compareSeries = p.series; }
  }
  if (opts.goal !== false) { const g = await goalFor(b, kind, { platform }); f.goal = g; }
  return mk(key, b, win, f);
}
export const roas = (b, p, w, o) => platformRatio('roas', b, p, w, o);
/** Sales campaign spend by day for one Meta hub/paid brand row: Map(date -> spend), from series[].camps (spend per
    campaign id) less the lead campaigns. No lead campaigns: the day's spend. false: there are lead campaigns but the
    read has no camps, so the split cannot be made. */
export function salesSpendByDay(row) {
  const series = (row && row.series) || [];
  const lead = new Set(((row && row.campaigns) || []).filter(c => c && c.obj === 'leads').map(c => String(c.id)));
  if (!series.length) return new Map();
  if (!lead.size) return new Map(series.map(d => [d.date, num(d.spend)]));
  if (!series.every(d => d.camps && typeof d.camps === 'object')) return false;
  return new Map(series.map(d => [d.date, r2(Object.entries(d.camps).reduce((t, [id, v]) => t + (lead.has(String(id)) || !okNum(v) ? 0 : +v), 0))]));
}
/** Meta's paid read by day for a window, for the pages that chart it: { series (with camps), salesSpend
    ([{ date, value }] or null), prev (the previous block, purchases included), purchasesCompare, window, asOf, state }.
    The same cached read as roas(), creditedSales() and adsTable(). */
export async function metaDaily(brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  const m = modelFor(opts);
  const { paid, row } = await paidRow(b, 'meta', win, m.send, opts);
  if (!row) return { series: [], salesSpend: null, prev: null, purchasesCompare: null, window: (paid.data && paid.data.window) || null, asOf: null, state: paid.error ? 'error' : 'pending',
    stateNote: paid.error ? String(paid.error.message || paid.error) : null };
  const ss = salesSpendByDay(row);
  const cw = compareKind(opts) ? compareWindow(win, opts.compare) : null;
  const pc = cw && row.prev && paidPrevOk(paid.data, cw) && row.cur ? compareOf('orders', num(row.cur[m.purchases]), num(row.prev[m.purchases]), opts.compare, cw) : null;
  return { series: row.series || [], salesSpend: ss ? [...ss.entries()].map(([date, value]) => ({ date, value })) : null, prev: row.prev || null, purchasesCompare: pc,
    window: (paid.data && paid.data.window) || null, asOf: paid.asOf ? new Date(paid.asOf).toISOString() : null, state: 'ok', stateNote: null };
}
export const cpa = (b, p, w, o) => platformRatio('cpa', b, p, w, o);

/* ======================= customers (v6 Customers > Value and Channel overlap) =======================
   Pure shapers over two reads the page's own reads.js makes (pages/customers/reads.js):
     /api/customers?act&months=12&days=90&from&to   (the journey: Triple Whale order rows, tw_orders)
     /api/hub/paths?act&from&to                     (paid ad clicks behind each order, tw_order_touch linearAll)
   ctx = { brand, win, asOf }. Every return carries source, window and asOf; a number that cannot be read is null with
   a state, never 0. LTV here is sales per customer (Triple Whale order totals), days since the first order. */
const CUST_SRC = note => src('triple_whale', note || 'Order rows');
const custAsOf = ctx => (ctx && ctx.asOf ? new Date(ctx.asOf).toISOString() : null);
const custB = ctx => (ctx && ctx.brand ? brandObj(ctx.brand) : { id: null });
/** The journey's own window: every customer in the order history (first 60 days of history left out of the curve). */
function historyWin(j, ctx) {
  const h = (j && j.history) || {};
  const w = (ctx && ctx.win) || {};
  return { from: h.from || null, to: h.to || null, label: 'All order history', dates: h.from && h.to ? h.from + ' to ' + h.to : 'All order history', tz: w.tz || DEFAULT_TZ, partial: false };
}
/** The journey block of a /api/customers answer, or a state. */
export function journeyOf(answer) {
  const j = answer && answer.journey;
  if (!answer) return { state: 'error', stateNote: 'Could not read customers', journey: null };
  if (!j) return { state: 'pending', stateNote: 'No customer journey in this answer', journey: null };
  if (j.have === false) return { state: 'not_connected', stateNote: j.reason || 'Needs order history', journey: null };
  return { state: 'ok', stateNote: null, journey: j };
}
const LOW_N = 30;

/** Four tiles: 90-day LTV, Cost per new customer (the existing cac metric, last 90 days), LTV / cost, Repeat rate. */
export function valueTilesFrom(answer, cacMetric, ctx = {}) {
  const b = custB(ctx), J = journeyOf(answer), j = J.journey;
  const hw = historyWin(j, ctx), asOf = custAsOf(ctx);
  const fail = f => ({ ...f, state: J.state, stateNote: J.stateNote });
  const p90 = j ? (j.curve || []).find(p => +p.days === 90) : null;
  const ltv = mk('customer_ltv_90', b, hw, j ? { label: '90-day LTV', format: 'money', value: p90 ? num(p90.ltv) : null, source: CUST_SRC(), asOf,
    definitionText: 'What a new customer spent in their first 90 days, first order included, among customers at least 90 days old.', formula: 'Sales from a customer in 90 days / customers' }
    : fail({ label: '90-day LTV', format: 'money', value: null, source: CUST_SRC() }));
  ltv.customers = p90 ? num(p90.customers) : null;
  ltv.low = ltv.customers != null && ltv.customers < LOW_N;
  const cost = cacMetric || mk('cac', b, ctx.win || hw, { value: null, state: 'pending', stateNote: 'Cost per new customer not read' });
  /* the ratio follows its two parts: a cost that is pending or failed makes the ratio pending or failed, never "ok" with no value */
  const costBad = cost.value == null || ['error', 'pending', 'not_connected'].includes(cost.state);
  const ratio = mk('customer_ltv_cost', b, hw, { label: 'LTV / cost', format: 'ratio', value: costBad ? null : div(ltv.value, cost.value), source: src('app', '90-day LTV over cost per new customer'), asOf,
    state: ltv.state !== 'ok' ? ltv.state : costBad ? (cost.state === 'error' ? 'error' : 'pending') : 'ok', stateNote: ltv.state !== 'ok' ? ltv.stateNote : costBad ? 'Cost per new customer: ' + (cost.stateNote || 'not read yet') : null,
    definitionText: '90-day LTV over the cost per new customer of the last 90 days.', formula: '90-day LTV / Cost per new customer' });
  const repeat = mk('customer_repeat_rate', b, hw, j ? { label: 'Repeat rate', format: 'pct', value: num(j.repeat_rate_ever), source: CUST_SRC(), asOf,
    definitionText: 'Customers with two or more orders, over every customer counted.', formula: 'Customers with 2+ orders / customers' }
    : fail({ label: 'Repeat rate', format: 'pct', value: null, source: CUST_SRC() }));
  return { ltv, cost, ratio, repeat, state: J.state, stateNote: J.stateNote };
}

/** The LTV curve: one point per horizon (30, 60, 90, 180, 365), the cost line, the after product cost line when the
    brand has a margin, and the payback day where that line crosses the cost (by interpolation, "about"). */
export function ltvCurveFrom(answer, cost, ctx = {}) {
  const J = journeyOf(answer), j = J.journey;
  const base = { source: CUST_SRC(), window: historyWin(j, ctx), asOf: custAsOf(ctx), state: J.state, stateNote: J.stateNote };
  if (!j) return { ...base, points: [], cost: null, margin: null, paybackDays: null, payback: 'none' };
  const margin = okNum(answer.margin_pct) && +answer.margin_pct > 0 ? +answer.margin_pct : null;
  const c = cost && okNum(cost.value) ? +cost.value : okNum(cost) ? +cost : null;
  const points = (j.curve || []).map(p => ({ days: +p.days, label: 'Day ' + p.days, ltv: num(p.ltv), customers: num(p.customers), repeat: num(p.repeat_rate),
    low: !(num(p.customers) >= LOW_N), afterCost: margin != null && okNum(p.ltv) ? +p.ltv * margin : null })).sort((a, b2) => a.days - b2.days);
  let paybackDays = null, payback = 'none';
  if (margin != null && c != null) {
    const firstAc = okNum(j.first_aov) ? +j.first_aov * margin : null;
    if (firstAc != null && firstAc >= c) { paybackDays = 0; payback = 'first_order'; }
    else {
      let prev = firstAc != null ? { days: 0, v: firstAc } : null;
      for (const p of points) {
        if (p.afterCost == null) continue;
        if (p.afterCost >= c) {
          paybackDays = prev && p.afterCost > prev.v ? Math.round(prev.days + ((c - prev.v) / (p.afterCost - prev.v)) * (p.days - prev.days)) : p.days;
          payback = 'about';
          break;
        }
        prev = { days: p.days, v: p.afterCost };
      }
      if (payback === 'none') payback = points.some(p => p.afterCost != null) ? 'never' : 'none';
    }
  }
  return { ...base, points, cost: c, costLabel: c != null ? 'Cost per new customer ' + '$' + c.toFixed(2) : null, margin,
    afterCostLabel: margin != null ? 'After product cost, from brand costs' : null, paybackDays, payback, firstAov: num(j.first_aov) };
}

/** Days in the month 'YYYY-MM'. */
const monthDays = ym => (/^\d{4}-\d{2}/.test(ym || '') ? new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate() : 31);
/** The cohort table: the last 14 first-order months, newest first. A month is "too new" until EVERY customer in it is
    90 days in: age_days (from the 1st) >= 90 + days in the month - 1. Before that the server's 90-day LTV covers the
    early part of the month only, so it is not shown. */
export function cohortRowsFrom(answer, ctx = {}) {
  const J = journeyOf(answer), j = J.journey;
  const rows = j ? (j.cohorts || []).slice(-14).map(c => {
    const tooNew = !(num(c.age_days) >= 90 + monthDays(c.month) - 1);
    const ltv90 = tooNew ? null : num(c.ltv_90), cost = num(c.cac);
    return { month: c.month, customers: num(c.customers), repeatRate: num(c.repeat_rate), ltv90, ltvNow: num(c.ltv_now), cost, ltvCost: tooNew ? null : (okNum(c.ltv_cac_90) ? +c.ltv_cac_90 : div(ltv90, cost)), tooNew, uncertain: !!c.uncertain, low: !(num(c.customers) >= LOW_N) };
  }).reverse() : [];
  return { rows, source: CUST_SRC('Cohorts by first order month; cost: Triple Whale spend over its new customers that month'), window: historyWin(j, ctx), asOf: custAsOf(ctx), state: J.state, stateNote: J.stateNote };
}

/** Repeat rate by days since the first order: one step per horizon. */
export function repeatStepsFrom(answer, ctx = {}) {
  const J = journeyOf(answer), j = J.journey;
  const series = j ? (j.curve || []).map(p => ({ label: 'Day ' + p.days, days: +p.days, value: num(p.repeat_rate), n: num(p.customers) })).sort((a, b2) => a.days - b2.days) : [];
  return { series, source: CUST_SRC(), window: historyWin(j, ctx), asOf: custAsOf(ctx), state: J.state, stateNote: J.stateNote };
}

/** Days from first to second order, binned (journey.gap_buckets), and the median. Pending when the server has no bins yet. */
export function gapBinsFrom(answer, ctx = {}) {
  const J = journeyOf(answer), j = J.journey;
  const base = { source: CUST_SRC('Customers with 2 or more orders'), window: historyWin(j, ctx), asOf: custAsOf(ctx) };
  if (!j) return { ...base, bins: [], median: null, total: null, medianBin: -1, state: J.state, stateNote: J.stateNote };
  if (!Array.isArray(j.gap_buckets)) return { ...base, bins: [], median: num(j.days_to_second), total: null, medianBin: -1, state: 'pending', stateNote: 'Days to second order by bucket is not on this brand yet' };
  const bins = j.gap_buckets.map(g => ({ from: +g.from, to: g.to == null ? null : +g.to, count: num(g.customers) || 0, label: g.to == null ? g.from + '+' : g.from + ' to ' + g.to }));
  const median = num(j.days_to_second);
  const medianBin = median == null ? -1 : bins.findIndex(b2 => median >= b2.from && (b2.to == null || median <= b2.to));
  return { ...base, bins, median, medianBin, total: bins.reduce((t, b2) => t + b2.count, 0), state: 'ok', stateNote: null };
}

/** First product -> second product (2 columns) from products.first[].then[]. withNone adds "Other or no second order". */
export function firstProductFlowFrom(answer, ctx = {}, { withNone = false, thumbs = null } = {}) {
  const J = journeyOf(answer), j = J.journey;
  const base = { source: CUST_SRC('Products in the cart before the order; top 8 first products, top 3 next'), window: historyWin(j, ctx), asOf: custAsOf(ctx), state: J.state, stateNote: J.stateNote };
  const first = j && j.products ? j.products.first || [] : [];
  const links = [], rows = [];
  for (const p of first) {
    const n = num(p.customers) || 0;
    let used = 0;
    for (const t of p.then || []) { const v = Math.min(num(t.customers) || 0, n - used); if (v > 0) { links.push({ from: '1:' + p.name, to: '2:' + t.name, value: v }); used += v; } }
    if (withNone && n - used > 0) links.push({ from: '1:' + p.name, to: '2:Other or no second order', value: n - used });
    rows.push({ id: p.id, name: p.name, customers: n, share: num(p.share), repeat90: num(p.repeat_rate), retired: notSold(p) });
  }
  const tot = new Map();
  links.forEach(l => { for (const id of [l.from, l.to]) tot.set(id, tot.get(id) || { i: 0, o: 0 }); tot.get(l.from).o += l.value; tot.get(l.to).i += l.value; });
  const columns = [1, 2].map(c => [...tot.entries()].filter(([id]) => id.startsWith(c + ':'))
    .map(([id, v]) => ({ id, label: id.slice(2), value: Math.max(v.i, v.o), thumb: thumbs ? thumbs[id.slice(2)] || null : null }))
    .sort((a, b2) => (/^Other or no/.test(a.label) - /^Other or no/.test(b2.label)) || b2.value - a.value));
  return { ...base, columns, links, rows, coverage: j && j.products ? num(j.products.coverage) : null };
}

/* ---------- v7 Customers: repeat timing, what they buy next, what to offer next (2026-12-02) ---------- */
/* A product the store does not sell now (2026-12-02, Cole: never offer one). The worker marks it retired: true from the
   Shopify status (archived, draft, or no longer listed); an older answer without the mark falls back to the name
   ("LGW01 Gold wedge, Carver 01, retired", or the worker's "Retired product (id)" stand-in). It may still be a first
   product (people did buy it); it is never what a suggestion offers or the next product a sentence names. */
export const RETIRED_NAME = /\b(retired|discontinued|archived)\b/i;   /* the same words as the workers' productflow.js */
export const notSold = p => !!p && (p.retired === true || RETIRED_NAME.test(String(p.name || '')));
/* The time buckets every order number shares (Wellcopy's "time between orders"): 30 days each (equal widths, so the
   tallest bar is honestly the most common time), then 180+. The server's 15 day bins fold into
   these by their middle day, and each bucket is labeled from the bins it really holds, so an older answer with other
   bins (gap_buckets: 0-7, 8-30, ...) still reads true. */
const TIMING_EDGES = [[0, 29], [30, 59], [60, 89], [90, 119], [120, 149], [150, 179], [180, null]];
const timingLabel = (from, to) => (to == null ? `${from}+ days` : `${from} to ${to} days`);

/** Days from one order to the next, for the 2nd, 3rd and 4th order, in the same buckets. Counts and the share of that
 *  order's customers in each bucket (bars are compared by share: far fewer people place a 4th order). Falls back to
 *  gap_buckets as the 2nd order on an older answer. */
export function repeatTimingFrom(answer, ctx = {}) {
  const J = journeyOf(answer), j = J.journey;
  const base = { source: CUST_SRC('Days from each order to the one before it, customers first seen after the first 60 days'), window: historyWin(j, ctx), asOf: custAsOf(ctx) };
  if (!j) return { ...base, ranges: [], series: [], state: J.state, stateNote: J.stateNote };
  const raw = Array.isArray(j.gap_by_order) && j.gap_by_order.length ? j.gap_by_order
    : Array.isArray(j.gap_buckets) ? [{ order: 2, median_days: j.days_to_second, buckets: j.gap_buckets }] : [];
  const groups = raw.filter(g => g && Array.isArray(g.buckets) && g.buckets.some(b2 => (num(b2.customers) || 0) > 0));
  if (!groups.length) return { ...base, ranges: [], series: [], state: 'pending', stateNote: 'No repeat orders yet' };
  const at = bk => { const mid = bk.to == null ? +bk.from + 1 : (+bk.from + +bk.to) / 2; const i = TIMING_EDGES.findIndex(([f, t]) => mid >= f - 0.5 && (t == null || mid <= t + 0.5)); return i < 0 ? TIMING_EDGES.length - 1 : i; };
  const span = TIMING_EDGES.map(() => ({ from: Infinity, to: -Infinity, open: false, used: false }));
  for (const g of groups) for (const bk of g.buckets) { const s = span[at(bk)]; s.used = true; s.from = Math.min(s.from, +bk.from); if (bk.to == null) s.open = true; else s.to = Math.max(s.to, +bk.to); }
  const keep = span.map((s, i) => (s.used ? i : -1)).filter(i => i >= 0);
  const ranges = keep.map(i => { const s = span[i]; const to = s.open ? null : s.to; return { from: s.from, to, label: timingLabel(s.from, to) }; });
  const series = groups.map(g => {
    const all = TIMING_EDGES.map(() => 0);
    for (const bk of g.buckets) all[at(bk)] += num(bk.customers) || 0;
    const counts = keep.map(i => all[i]);
    const total = counts.reduce((t, n) => t + n, 0);
    const top = counts.reduce((m, n, i) => (n > counts[m] ? i : m), 0);
    return { order: +g.order, total, counts, shares: counts.map(n => (total ? n / total : null)), top, median: num(g.median_days) };
  }).filter(s => s.total > 0).sort((a, b2) => a.order - b2.order);
  return { ...base, ranges, series, state: 'ok', stateNote: null };
}

/** Repeat timing by day or by week for one order number (v7 Customers, 2026-12-06). From gap_by_order[].by_day (people
 *  by days since the order before, slot 365 = 365 or more). grain 'day': days 0 to 59 one bar each, then "60+";
 *  'week': weeks 1 to 26 (days 0 to 6 = week 1), then "Over 26 weeks". An answer without by_day falls back to its 15 day
 *  bins (byDay: false), so the page can say the day view waits on the next data update.
 *  -> { points: [{ label, from, to, value }], total, top, byDay, order, median, state } */
export function repeatDaysFrom(answer, ctx = {}, { order = 2, grain = 'day' } = {}) {
  const J = journeyOf(answer), j = J.journey;
  const base = { source: CUST_SRC('Days from each order to the one before it'), window: historyWin(j, ctx), asOf: custAsOf(ctx), order, grain };
  const g = j && Array.isArray(j.gap_by_order) ? j.gap_by_order.find(x => +x.order === +order) : null;
  if (!g) return { ...base, points: [], total: 0, top: -1, byDay: false, median: null, state: j ? 'pending' : J.state, stateNote: j ? 'No repeat orders yet' : J.stateNote };
  let points;
  const bd = Array.isArray(g.by_day) && g.by_day.length >= 2 ? g.by_day.map(v => num(v) || 0) : null;
  const sum = (a, b) => bd.slice(a, b == null ? undefined : b + 1).reduce((t, v) => t + v, 0);
  if (bd && grain === 'week') points = [...Array.from({ length: 26 }, (_, w) => ({ label: 'Week ' + (w + 1), from: w * 7, to: w * 7 + 6, value: sum(w * 7, w * 7 + 6) })), { label: 'Over 26 weeks', from: 182, to: null, value: sum(182) }];
  else if (bd) points = [...Array.from({ length: 60 }, (_, d) => ({ label: d === 0 ? 'Same day' : d === 1 ? '1 day' : d + ' days', from: d, to: d, value: bd[d] || 0 })), { label: '60+ days', from: 60, to: null, value: sum(60) }];
  else points = (g.buckets || []).map(b => ({ label: b.to == null ? b.from + '+ days' : b.from + ' to ' + b.to + ' days', from: +b.from, to: b.to == null ? null : +b.to, value: num(b.customers) || 0 }));
  const total = points.reduce((t, p) => t + p.value, 0);
  /* the most common bucket among the closed ones (the open "60+" tail spans far more days, so it never wins) */
  const top = points.reduce((m, p, i) => (p.to != null && (m < 0 || p.value > points[m].value) ? i : m), -1);
  return { ...base, points, total, top, byDay: !!bd, median: num(g.median_days), state: total ? 'ok' : 'pending', stateNote: total ? null : 'No repeat orders yet' };
}

/** Repeat timing for the 2nd, 3rd and 4th order side by side (v7 Customers, 2026-12-06, Cole: "Wellcopy style, by
 *  order number, side by side"). The same people as repeatDaysFrom, in buckets that every answer can fill (by_day, or
 *  the older 15 day bins): 0 to 14 days, 15 to 29, 30 to 59, 60 to 89, 90 to 119, 120 to 179, 180 and over. Each
 *  order's bars are shares of that order's own people, so a 4th order bucket reads against a 2nd order one.
 *  -> { orders: [{ order, total, median }], buckets: [{ label, from, to, values: { [order]: share }, people: { [order]: n } }], state } */
export const REPEAT_BUCKETS = [[0, 14], [15, 29], [30, 59], [60, 89], [90, 119], [120, 179], [180, null]];
/* Even ranges by grain (2026-12-14, Cole: "why 0 to 14? can I break it down by day, by week, by month?"). Every range
   in a grain spans the same days, so a taller bar means more people, never a wider range. Read from by_day / first_by_day
   (slot 365 = 365 or more): day = days 0 to 30 then 31+, week = weeks 1 to 13 (days 0 to 6 = week 1) then 13+, month =
   30 day months 1 to 12 (month 12 runs to day 364) then a year or more. tick = the short x label, label = the words. */
export const REPEAT_GRAINS = {
  day: [...Array.from({ length: 31 }, (_, d) => ({ from: d, to: d, tick: String(d), label: d === 0 ? 'Same day' : d === 1 ? '1 day' : d + ' days' })), { from: 31, to: null, tick: '31+', label: '31+ days' }],
  week: [...Array.from({ length: 13 }, (_, w) => ({ from: w * 7, to: w * 7 + 6, tick: String(w + 1), label: 'Week ' + (w + 1) + ' (days ' + w * 7 + ' to ' + (w * 7 + 6) + ')' })), { from: 91, to: null, tick: '13+', label: 'Over 13 weeks (day 91+)' }],
  month: [...Array.from({ length: 12 }, (_, m) => ({ from: m * 30, to: m === 11 ? 364 : m * 30 + 29, tick: String(m + 1), label: 'Month ' + (m + 1) + ' (days ' + m * 30 + ' to ' + (m === 11 ? 364 : m * 30 + 29) + ')' })), { from: 365, to: null, tick: '12+', label: 'A year or more (day 365+)' }]
};
/* grain: 'month' | 'week' | 'day' (needs by_day; an older answer with only 15 day bins falls back to REPEAT_BUCKETS and
   says so with grain 'fixed'). from: 'before' (days since the order before, the default) | 'first' (days since the
   first order; needs first_by_day, else it stays 'before'). -> { ..., grain, from, canDay, canFirst } */
export function repeatGroupsFrom(answer, ctx = {}, { orders = [2, 3, 4], grain = 'fixed', from: since = 'before' } = {}) {
  const J = journeyOf(answer), j = J.journey;
  const gs = j && Array.isArray(j.gap_by_order) ? orders.map(o => j.gap_by_order.find(x => +x.order === +o)).filter(Boolean) : [];
  const days = a => (Array.isArray(a) && a.length >= 2 ? a.map(v => num(v) || 0) : null);
  const canDay = gs.length > 0 && gs.every(g => days(g.by_day));
  const canFirst = canDay && gs.every(g => days(g.first_by_day));
  const first = since === 'first' && canFirst;
  const useGrain = canDay && REPEAT_GRAINS[grain] ? grain : 'fixed';
  const base = { source: CUST_SRC(first ? 'Days from the first order to each order' : 'Days from each order to the one before it'), window: historyWin(j, ctx), asOf: custAsOf(ctx),
    grain: useGrain, from: first ? 'first' : 'before', canDay, canFirst };
  const per = gs.map(g => {
    const bd = days(first ? g.first_by_day : g.by_day);
    const bins = (g.buckets || []).map(b => ({ from: +b.from, to: b.to == null ? null : +b.to, n: num(b.customers) || 0 }));
    /* people in [from, to]: by day when the answer has it, else the 15 day bins that start inside the range */
    const count = (from, to) => (bd ? bd.slice(from, to == null ? undefined : to + 1).reduce((t, v) => t + v, 0)
      : bins.filter(b => b.from >= from && (to == null || b.from <= to)).reduce((t, b) => t + b.n, 0));
    const total = bd ? bd.reduce((t, v) => t + v, 0) : bins.reduce((t, b) => t + b.n, 0);
    return { order: +g.order, total, median: num(first ? g.first_median_days : g.median_days), count };
  }).filter(p => p.total > 0);
  if (!per.length) return { ...base, orders: [], buckets: [], state: j ? 'pending' : J.state, stateNote: j ? 'No repeat orders yet' : J.stateNote };
  const ranges = useGrain === 'fixed'
    ? REPEAT_BUCKETS.map(([from, to]) => ({ from, to, tick: to == null ? from + '+' : from + ' to ' + to, label: to == null ? from + '+ days' : from + ' to ' + to + ' days' }))
    : REPEAT_GRAINS[useGrain];
  const buckets = ranges.map(({ from, to, tick, label }) => {
    const values = {}, people = {};
    per.forEach(p => { const n = p.count(from, to); people[p.order] = n; values[p.order] = n / p.total; });
    return { label, tick, from, to, values, people };
  });
  return { ...base, orders: per.map(({ order, total, median }) => ({ order, total, median })), buckets, state: 'ok', stateNote: null };
}

/** What first-time buyers of each product (or category) buy in their second order. by: 'product' | 'category'.
 *  rows[]: { key, name, customers, cameBack, backRate, medianDays, next: [{ key, name, customers, share, medianDays, same }] },
 *  share = of the customers who came back (a second order can hold more than one product, so shares can add past 100%).
 *  From journey.products.flow; an older answer without it falls back to products.first[].then (no days, no came back). */
export function productJourneyFrom(answer, ctx = {}, { by = 'product' } = {}) {
  const J = journeyOf(answer), j = J.journey;
  const base = { by, source: CUST_SRC('Products in the first and second order; gifts and add-ons under $5 left out'), window: historyWin(j, ctx), asOf: custAsOf(ctx) };
  if (!j) return { ...base, rows: [], hasCategories: false, full: false, state: J.state, stateNote: J.stateNote };
  const flow = j.products && j.products.flow;
  const hasCategories = !!(flow && Array.isArray(flow.categories) && flow.categories.length);
  let rows = [];
  if (flow && Array.isArray(flow.products)) {
    const list = by === 'category' && hasCategories ? flow.categories : flow.products;
    rows = list.map(r => {
      const back = num(r.came_back);
      return { key: String(r.id != null ? r.id : r.name), name: r.name, category: r.category || null, customers: num(r.customers), cameBack: back,
        backRate: div(back, r.customers), medianDays: num(r.median_days), retired: by === 'category' && hasCategories ? false : notSold(r),
        /* the same product as the first never counts as "next" (2026-12-06): Triple Whale carts carry the 1st order's
           products into the 2nd, so on an answer from before the worker fix it read as 97 to 100% of returners */
        next: (r.next || []).filter(x => !x.same).map(x => ({ key: String(x.id != null ? x.id : x.name), name: x.name, customers: num(x.customers), share: div(x.customers, back), medianDays: num(x.median_days), same: false,
          retired: by === 'category' && hasCategories ? false : notSold(x) })) };
    });
  } else if (j.products && Array.isArray(j.products.first) && by === 'product') {
    rows = j.products.first.map(p => ({ key: String(p.id), name: p.name, category: null, customers: num(p.customers), cameBack: null, backRate: null, medianDays: null, retired: notSold(p),
      next: (p.then || []).map(t => ({ key: String(t.id), name: t.name, customers: num(t.customers), share: null, medianDays: null, same: false, retired: notSold(t) })) }));
  }
  rows = rows.filter(r => r.customers > 0);
  return { ...base, rows, hasCategories, full: !!flow, state: rows.length ? 'ok' : 'pending', stateNote: rows.length ? null : 'No product history yet' };
}

/* the day to send by: a little before half the people have already done it, on a 5 day step, never before day 7 */
export const sendDay = median => (okNum(median) ? Math.max(7, Math.round((+median * 0.85) / 5) * 5) : null);
const IDEA_MIN_BACK = 20, IDEA_MIN_PAIR = 5, IDEA_MIN_SHARE = 0.1;
/* a name a suggestion may use: never a stand-in for a product the store no longer names */
const okName = n => !!n && !/^Retired product \(/.test(n) && !/^Product \d+$/.test(n) && n !== 'No category';
/* a product a suggestion may OFFER: a real name the store still sells */
const okOffer = x => okName(x.name) && !x.retired;

/** What to offer next: up to four suggestions built only from the numbers above, each with the numbers behind it.
 *  kind: 'cross' (first X buyers add Y), 'again' (they buy X again), 'timing' (when the follow-up should land),
 *  'lift' (a big first product whose buyers rarely return). Suggestions only: nothing is sent or scheduled. */
export function nextOfferIdeasFrom(answer, ctx = {}) {
  const J = journeyOf(answer), j = J.journey;
  const base = { source: CUST_SRC('Built from repeat timing and the product journey'), window: historyWin(j, ctx), asOf: custAsOf(ctx) };
  if (!j) return { ...base, ideas: [], state: J.state, stateNote: J.stateNote };
  const pj = productJourneyFrom(answer, ctx, { by: 'product' });
  const tm = repeatTimingFrom(answer, ctx);
  const ideas = [], used = new Set();
  const rows = pj.full ? pj.rows : [];
  /* cross-sell: the biggest first products whose returners most often add a different product */
  for (const r of rows) {
    if (ideas.filter(i => i.kind === 'cross').length >= 2) break;
    if (!(r.cameBack >= IDEA_MIN_BACK) || !okName(r.name)) continue;
    const x = r.next.find(n => !n.same && okOffer(n) && n.customers >= IDEA_MIN_PAIR && n.share >= IDEA_MIN_SHARE);
    if (!x) continue;
    const median = x.medianDays != null ? x.medianDays : r.medianDays;
    ideas.push({ kind: 'cross', subject: r.name, offer: x.name, day: sendDay(median), median, customers: x.customers, of: r.cameBack, share: x.share });
    used.add(r.key);
  }
  /* buy again: retired 2026-12-06. Buying the same product again cannot be read from Triple Whale carts (the 2nd
     order's carts carry the 1st order's products), so the flow has no same-product rows and no "buy it again" idea. */
  /* timing: when most 2nd orders land, from the timing chart */
  const s2 = tm.series.find(s => s.order === 2);
  if (s2 && s2.total >= IDEA_MIN_BACK) {
    const rg = tm.ranges[s2.top];
    ideas.push({ kind: 'timing', subject: null, offer: null, day: Math.max(7, rg.from - 5), median: s2.median, customers: s2.counts[s2.top], of: s2.total, share: s2.shares[s2.top], range: rg.label, rangeObj: rg });
  }
  /* lift: a big first product whose buyers come back far less than the store's buyers do, both over 90 days among
     customers at least 90 days old (products.first[].repeat_rate against the curve's day 90), so a new product is
     never judged against people who had years to come back */
  const p90 = (j.curve || []).find(p => +p.days === 90);
  const store90 = p90 ? num(p90.repeat_rate) : null;
  const rate90 = id => { const f = ((j.products && j.products.first) || []).find(p => String(p.id) === id); return f ? num(f.repeat_rate) : null; };
  if (store90 != null) {
    const big = rows.filter(r => okName(r.name) && r.customers >= 100 && !used.has(r.key) && rate90(r.key) != null && rate90(r.key) < store90 * 0.7).sort((a, b2) => b2.customers - a.customers)[0];
    if (big) { const x = big.next.find(n => !n.same && okOffer(n) && n.customers >= IDEA_MIN_PAIR); ideas.push({ kind: 'lift', subject: big.name, offer: x ? x.name : null, day: null, median: null, customers: big.customers, of: null, share: rate90(big.key), storeRate: store90 }); }
  }
  return { ...base, ideas: ideas.slice(0, 4), state: 'ok', stateNote: null };
}

/** New vs returning in the range (the journey's window block: orders and sales from people who bought before it). */
export function newVsReturningFrom(window, prevWindow, ctx = {}) {
  const one = w => (w && okNum(w.orders) ? { from: w.from, to: w.to, orders: { total: +w.orders, returning: num(w.returning_orders) || 0, new: +w.orders - (num(w.returning_orders) || 0) },
    sales: { total: num(w.revenue), returning: num(w.returning_revenue) || 0, new: okNum(w.revenue) ? +w.revenue - (num(w.returning_revenue) || 0) : null }, returningShare: num(w.returning_share) } : null);
  const now = one(window), prev = one(prevWindow);
  return { now, prev, source: CUST_SRC('Returning = bought before the range opened'), window: (ctx && ctx.win) || null, asOf: custAsOf(ctx),
    state: now ? 'ok' : 'pending', stateNote: now ? null : 'No orders in this range yet' };
}

/* ---------- channel overlap (/api/hub/paths) ---------- */
const CH_ID = { Meta: 'meta', Google: 'google', TikTok: 'tiktok', Pinterest: 'pinterest', 'Email and SMS': 'email', 'Organic and direct': 'direct' };
export const channelId = name => CH_ID[name] || 'other';
function pathsState(paths) {
  if (!paths) return { state: 'error', stateNote: 'Could not read the paths' };
  if (paths.error) return { state: 'error', stateNote: String(paths.error) };
  if (!okNum(paths.orders)) return { state: 'pending', stateNote: 'No paths for this range yet' };
  return { state: 'ok', stateNote: null };
}
const pathsWin = (paths, ctx) => (paths && paths.from && paths.to ? { ...((ctx && ctx.win) || {}), from: paths.from, to: paths.to } : (ctx && ctx.win) || null);

/** Claimed vs real: each channel claims every order it touched; the real count is each order once.
    doublePct = (claimed - real) / real. matrixPct: share of the ROW channel's orders that also touched the COLUMN
    channel; a cell under 30 orders keeps its count only (no percent). */
export function overlapFrom(paths, ctx = {}) {
  const S = pathsState(paths);
  const base = { source: CUST_SRC('Paid ad clicks per order, Triple Whale linear (all)'), window: pathsWin(paths, ctx), asOf: custAsOf(ctx), ...S };
  if (S.state !== 'ok') return { ...base, claimed: null, real: null, doublePct: null, store: null, rows: [], matrixPct: { labels: [], values: [], counts: [] }, low: false };
  const C = paths.channels || [], M = paths.matrix || [];
  const rows = (paths.solo || []).map(r => ({ channel: r.channel, id: channelId(r.channel), touched: num(r.orders) || 0, solo: num(r.solo) || 0, shared: num(r.shared) || 0, revenue: num(r.revenue) }));
  const claimed = rows.reduce((t, r) => t + r.touched, 0), real = +paths.orders;
  const keep = C.map((_, i) => i).filter(i => (M[i] || [])[i] > 0);
  const counts = keep.map(i => keep.map(k => M[i][k]));
  const values = keep.map(i => keep.map(k => (M[i][i] && M[i][k] >= LOW_N ? M[i][k] / M[i][i] : null)));
  return { ...base, claimed, real, doublePct: real ? (claimed - real) / real : null, store: num(paths.store_orders), revenue: num(paths.revenue),
    rows, matrixPct: { labels: keep.map(i => C[i]), values, counts }, low: real < LOW_N, capped: !!paths.capped, cut: paths.cut || null };
}

/** The ribbon: columns and links for kit flowChart. by 'channel': first ad click -> last ad click -> order source
    (3 columns); by 'ad': first ad -> last ad (2 columns), ads past the top `top` folded into "Other ads".
    Link sums equal orders; every node's value is the larger of what flows in and out. */
export function pathFlowFrom(paths, { by = 'channel', thumbs = null, top = 8 } = {}, ctx = {}) {
  const S = pathsState(paths);
  const base = { source: CUST_SRC('Paid ad clicks only; email and organic are the order’s last click only'), window: pathsWin(paths, ctx), asOf: custAsOf(ctx), ...S, by };
  if (S.state !== 'ok') return { ...base, columns: [], links: [], orders: null, columnLabels: [] };
  const raw = by === 'ad' ? paths.ad_flow || [] : paths.flow || [];
  const keyOf = n => (by === 'ad' ? n.col + ':' + n.id : n.col + ':' + n.name);
  /* fold ads past the top N per column into Other ads (the server folds too; this keeps any answer honest) */
  let keepIds = null;
  if (by === 'ad') {
    const score = new Map();
    raw.forEach(l => { for (const n of [l.from, l.to]) if (n.id !== 'other') score.set(n.col + ':' + n.id, (score.get(n.col + ':' + n.id) || 0) + (num(l.orders) || 0)); });
    keepIds = new Set([1, 2].flatMap(c => [...score.entries()].filter(([k]) => k.startsWith(c + ':')).sort((a, b2) => b2[1] - a[1]).slice(0, top).map(([k]) => k)));
  }
  const nodeOf = n => (by === 'ad' && (n.id === 'other' || !keepIds.has(keyOf(n))) ? { key: n.col + ':other', label: 'Other ads', platform: null, adId: null } : { key: keyOf(n), label: n.name, platform: n.platform || n.name, adId: by === 'ad' ? n.id : null });
  const linkMap = new Map(), info = new Map();
  raw.forEach(l => {
    const a = nodeOf(l.from), z = nodeOf(l.to), v = num(l.orders) || 0;
    if (!v) return;
    info.set(a.key, a); info.set(z.key, z);
    const k = a.key + '>' + z.key;
    linkMap.set(k, { from: a.key, to: z.key, value: (linkMap.has(k) ? linkMap.get(k).value : 0) + v });
  });
  const links = [...linkMap.values()];
  const tot = new Map();
  links.forEach(l => { for (const id of [l.from, l.to]) if (!tot.has(id)) tot.set(id, { i: 0, o: 0 }); tot.get(l.from).o += l.value; tot.get(l.to).i += l.value; });
  const ncol = by === 'ad' ? 2 : 3;
  const columns = Array.from({ length: ncol }, (_, c) => [...tot.entries()].filter(([id]) => id.startsWith((c + 1) + ':')).map(([id, v]) => {
    const n = info.get(id);
    return { id, label: n.label, value: Math.max(v.i, v.o), thumb: thumbs && n.adId ? thumbs[n.adId] || null : null, logo: by === 'channel' ? channelId(n.label) : n.platform ? channelId(n.platform) : null };
  }).sort((a, b2) => (a.label === 'Other ads') - (b2.label === 'Other ads') || b2.value - a.value));
  return { ...base, columns, links, orders: +paths.orders,
    columnLabels: by === 'ad' ? ['First ad clicked', 'Last ad clicked'] : ['First ad click', 'Last ad click', 'Order source'] };
}

/** The ranked paths: shares add to 100% ("Other paths" folds the rest of the orders). */
export function pathRowsFrom(paths, ctx = {}) {
  const S = pathsState(paths);
  const base = { source: CUST_SRC('Repeats in a row collapsed: Meta, Meta, Google reads Meta then Google'), window: pathsWin(paths, ctx), asOf: custAsOf(ctx), ...S };
  if (S.state !== 'ok') return { ...base, rows: [], total: null };
  const total = +paths.orders;
  const top = (paths.top_paths || []).filter(p => Array.isArray(p.path) && p.path.length);
  const rows = top.map(p => ({ label: p.path.join(' then '), chain: p.path.map(c => ({ id: channelId(c), label: c })), value: num(p.orders) || 0, revenue: num(p.revenue) }));
  const shown = rows.reduce((t, r) => t + r.value, 0);
  if (total > shown) rows.push({ label: 'Other paths', chain: null, value: total - shown, revenue: null, other: true });
  rows.forEach(r => { r.share = total ? r.value / total : null; });
  return { ...base, rows, total };
}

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
  /* x.prev is the previous period only (hub/paid cmp=prev). Any other compare (last year) is a second read of the
     compare window, matched by id; a row with no match has no compare. */
  let prevOf = x => x.prev || null;
  if (on && row && !(paid.data && paidPrevOk(paid.data, cw))) {
    const pp = await loadPaid(b, platform, cw, m.send, opts);
    const pr = brandRow(pp.data, b);
    const byId = new Map();
    const walk = (list = []) => list.forEach(c => { byId.set(String(c.id), c); walk(c.adsets); walk(c.ads); });
    if (pr) walk(pr.campaigns || []);
    prevOf = x => (x.id === 'total' ? (pr && pr.cur) || null : byId.get(String(x.id)) || null);
  }
  const shape = (x, level) => {
    const spend = num(x.spend), purchases = num(x[m.purchases]), revenue = num(x[m.revenue]);
    const out = {
      id: String(x.id), name: x.name, level, status: x.status || null, objective: x.obj || null, budget: num(x.budget), mediaType: x.media_type || null,
      spend, impressions: num(x.impressions), clicks: num(x.clicks), ctr: num(x.ctr), cpm: num(x.cpm), cpc: num(x.cpc), frequency: num(x.frequency),
      hook: num(x.hook), hold: num(x.hold), atc: num(x.atc), checkouts: num(x.checkouts), leads: num(x.leads),
      purchases, revenue, roas: div(revenue, spend), cpa: div(spend, purchases), platformPurchases: num(x.platform_purchases), platformRevenue: num(x.platform_revenue),
      compare: null, ordersRoute: m.tw || m.lc ? { brandId: b.id, from: win.from, to: win.to, model: m.send, by: level, id: String(x.id) } : null, children: null,
    };
    const pv = on ? prevOf(x) : null;
    if (pv) {
      const pSpend = num(pv.spend), pPurch = num(pv[m.purchases] ?? pv.purchases), pRev = num(pv[m.revenue] ?? pv.revenue);
      out.compare = { spend: compareOf('meta_spend', spend, pSpend, opts.compare, cw), purchases: compareOf('orders', purchases, pPurch, opts.compare, cw),
        cpa: compareOf('meta_cpa', out.cpa, div(pSpend, pPurch), opts.compare, cw), roas: compareOf('meta_roas', out.roas, div(pRev, pSpend), opts.compare, cw), revenue: compareOf('meta_sales', revenue, pRev, opts.compare, cw) };
    }
    return out;
  };
  const campaigns = row ? (row.campaigns || []).map(c => {
    const r = shape(c, 'campaign');
    r.children = (c.adsets || []).map(s => { const sr = shape(s, 'adset'); sr.children = (s.ads || []).map(a => shape(a, 'ad')); if (!sr.children.length) sr.children = null; return sr; });
    if (!r.children.length) r.children = null;
    return r;
  }) : [];
  return { campaigns, asOf: paid.asOf ? new Date(paid.asOf).toISOString() : null, source: src(platform), attribution: m.id,
    resultsSource: creditSource(m, platform, PNAME[platform]),
    total: row && row.cur ? shape({ ...row.cur, id: 'total', name: 'Total', prev: row.prev }, 'total') : null,
    state: row ? 'ok' : paid.error ? 'error' : 'pending', stateNote: paid.error ? String(paid.error.message || paid.error) : null };
}

/** Every Meta ad as an AdRow. Spend and delivery from Meta; results by the model in use. */
export async function ads(brand, win, opts = {}) {
  const b = full(brand); win = winOf(b, win);
  const m = modelFor(opts);
  const r = await load(`/api/hub/creative?${qs(b, win)}&model=${m.send}`, 'profit', { maxAge: age(win), fresh: opts.fresh });
  const list = (r.data && r.data.ads) || [];
  const asOf = r.asOf ? new Date(r.asOf).toISOString() : null;
  const out = list.map(a => {
    const spend = num(a.spend), purchases = num(a[m.purchases]), revenue = num(a[m.revenue]);
    return {
      id: String(a.id), name: a.name, status: a.status || null, mediaType: a.media_type || null, thumb: a.thumb || null, videoUrl: a.video_url || null, landingUrl: a.landing_url || null,
      campaign: a.campaign || null, campaignId: a.campaign_id ? String(a.campaign_id) : null, adsetId: a.adset_id ? String(a.adset_id) : a.adset && a.adset.id ? String(a.adset.id) : null,
      adsetName: a.adset && typeof a.adset === 'object' ? a.adset.name || null : a.adset || null,
      spend, impressions: num(a.impressions), clicks: num(a.clicks), ctr: num(a.ctr), cpm: num(a.cpm), cpc: num(a.cpc), frequency: num(a.frequency), hook: num(a.hook), hold: num(a.hold),
      atc: num(a.atc), checkouts: num(a.checkouts), leads: num(a.leads), purchases, revenue, roas: div(revenue, spend), cpa: div(spend, purchases),
      platformPurchases: num(a.platform_purchases), platformRevenue: num(a.platform_revenue), firstClickRevenue: num(a.fc_rev), lastClickRevenue: num(a.lc_rev),
      curve: Array.isArray(a.curve) ? a.curve.map(num) : null,
      age: num(a.age), tags: { format: (a.tags && a.tags.format) || a.format || null, angle: a.angle || null, hook: (a.tags && a.tags.hook) || null, person: (a.tags && a.tags.person) || null,
        product: (a.tags && a.tags.product) || null, offer: (a.tags && a.tags.offer) || null },
      call: null, attribution: m.id, window: win, source: src('meta'), asOf,
    };
  });
  /* the list says whether the read answered: [] with state 'error' is a failed read, never "no ad spent" */
  Object.defineProperties(out, { state: { value: r.data ? 'ok' : 'error' }, stateNote: { value: r.error ? String(r.error.message || r.error) : null }, asOf: { value: asOf } });
  return out;
}
/** ads() as an envelope: { rows, state, stateNote, asOf }, the way changes() answers. */
export async function adsState(brand, win, opts = {}) {
  try { const rows = await ads(brand, win, opts); return { rows, state: rows.state || 'ok', stateNote: rows.stateNote || null, asOf: rows.asOf || null }; }
  catch (e) { return { rows: [], state: 'error', stateNote: String((e && e.message) || e), asOf: null }; }
}
/** Thumbnails, copy and link for Meta ads, from the ad creative read (account health worker, GET). Chunks of 40 ids; a
    failed chunk leaves those ads without a thumbnail. Sample world: none (cards show the placeholder).
    The worker answers stored covers for any number of ids but looks up at most CREATIVE_FILL (10) new ones from Meta
    per call (account-health adThumbnails). Last 7 days is the range everyone opens, so its ads were stored long ago;
    any other range (yesterday, 30 days, a custom range, month to date) brings ads not stored yet, and a 40 id call came
    back with 10 of them and kept that answer for 6 hours (Cole, Dec 1: "Creatives don't load, only on last 7 days").
    So the ids still without a cover are asked again once, 10 to a call, 4 calls at a time (fillCreatives).
    { fill: false } returns after the first pass; Ads > Meta paints then and fills in the background.
    -> Map(id -> { thumb, headline, body, link, cta }) */
export const CREATIVE_FILL = 10;
export async function adCreatives(ids = [], { fill = true } = {}) {
  const out = new Map();
  if (isSample() || !ids.length) return out;
  await Promise.all(chunksOf(ids, 40).map(p => askCreatives(p, out).catch(() => null)));
  if (fill) await fillCreatives(ids, out);
  return out;
}
const chunksOf = (list, n) => { const c = []; for (let i = 0; i < list.length; i += n) c.push(list.slice(i, i + n)); return c; };
/* one /api/ad-creatives call; each answer goes into out (and into got, when given) */
async function askCreatives(p, out, got = null, fresh = false) {
  const act = session().brand ? `&act=${enc(session().brand.id)}` : '';   // &act: a client read is refused without its brand (ISO-3)
  const r = await load(`/api/ad-creatives?ads=${enc(p.join(','))}${act}`, 'ah', { maxAge: 6 * 3600e3, fresh });
  Object.entries((r.data && r.data.assets) || {}).forEach(([id, v]) => {
    if (!v) return;
    const c = { thumb: v.thumb || v.image || v.cover || null, headline: v.headline || null, body: v.body || null, link: v.link || null, cta: v.cta || null };
    out.set(String(id), c); if (got) got.set(String(id), c);
  });
}
/** The second pass: every id in ids that `have` holds no cover for, asked once, 10 to a call (the worker's own fill
    limit), 4 calls at a time, no loop. alive(): false stops it before the next 4 (a route change or brand switch);
    onBatch(Map of the covers that call brought) after each call, for a page that swaps covers in place.
    -> have, filled in */
export async function fillCreatives(ids = [], have = new Map(), { alive = () => true, onBatch = null } = {}) {
  if (isSample()) return have;
  const fill = chunksOf(ids.filter(id => !(have.get(String(id)) || {}).thumb), CREATIVE_FILL);
  for (let i = 0; i < fill.length; i += 4) {
    if (!alive()) return have;
    await Promise.all(fill.slice(i, i + 4).map(async p => {
      const got = new Map();
      /* fresh: a fill call must reach the worker, never a kept answer that had no cover */
      await askCreatives(p, have, got, true).catch(() => null);
      if (got.size && onBatch && alive()) onBatch(got);
    }));
  }
  return have;
}

/** One ad day by day: [{ date, spend, impressions, reach, clicks, ctr, frequency, revenue, purchases, pending }] (the
    last 90 days when win is null). The list carries state, stateNote and asOf, the way ads() does. */
export async function adDays(brand, adId, win, opts = {}) {
  const b = full(brand);
  const m = modelFor(opts);
  const r = await load(`/api/hub/ad-days?act=${enc(b.id)}&ads=${enc(adId)}&model=${m.send}`, 'profit', { maxAge: 5 * 60e3, fresh: opts.fresh });
  const days = (r.data && r.data.days) || [];
  const w = win || null;
  const out = days.filter(d => !w || (d.date >= w.from && d.date <= w.to)).map(d => ({ date: d.date, spend: num(d.spend), impressions: num(d.impressions), reach: num(d.reach),
    clicks: num(d.clicks), ctr: num(d.ctr), frequency: num(d.frequency), revenue: num(d.revenue), purchases: num(d.purchases), pending: !!d.attr_pending }));
  Object.defineProperties(out, { state: { value: r.data ? 'ok' : 'error' }, stateNote: { value: r.error ? String(r.error.message || r.error) : null }, asOf: { value: r.asOf ? new Date(r.asOf).toISOString() : null } });
  return out;
}

/** Many Meta ads, each day by day (the fatigue watch list): GET /api/hub/ad-days-each, at most AD_DAYS_EACH_MAX ids a
    read, Meta delivery only for the `days` days ending at `to`. CTR is link clicks over impressions and frequency is
    impressions over reach, per day. -> { ads: Map(id -> [{ date, spend, impressions, reach, clicks, ctr, frequency }]),
    state: 'ok'|'error', status, stateNote, asOf }. Every asked id the worker answered is in the map ([] = read, nothing
    ran); an id missing from the answer stays missing, so it is never taken for a read ad. */
export const AD_DAYS_EACH_MAX = 50;
export async function adDaysEach(brand, ids = [], opts = {}) {
  const b = full(brand);
  const list = [...new Set((ids || []).map(String))];
  if (!list.length) return { ads: new Map(), state: 'ok', status: null, stateNote: null, asOf: null };
  if (list.length > AD_DAYS_EACH_MAX) throw new Error('at most ' + AD_DAYS_EACH_MAX + ' ads per read');
  const r = await load(`/api/hub/ad-days-each?act=${enc(b.id)}&ads=${enc(list.join(','))}&to=${enc(opts.to || '')}&days=${opts.days || 14}`, 'profit', { maxAge: 10 * 60e3, fresh: opts.fresh });
  const ads = new Map();
  const got = (r.data && r.data.ads) || null;
  if (got) for (const id of list) {
    if (!Array.isArray(got[id])) continue;
    ads.set(id, got[id].map(d => { const impressions = num(d.impressions), reach = num(d.reach), clicks = num(d.clicks);
      return { date: d.date, spend: num(d.spend), impressions, reach, clicks, ctr: impressions ? clicks / impressions : null, frequency: reach ? impressions / reach : null }; }));
  }
  return { ads, state: got ? 'ok' : 'error', status: r.error ? r.error.status || null : null, stateNote: r.error ? String(r.error.message || r.error) : got ? null : 'Could not read the days', asOf: r.asOf ? new Date(r.asOf).toISOString() : null };
}

/** Meta's placement split for one ad in the window (account health /api/ad-breakdown, GET, cached a day there).
    -> { rows: [{ key, spend, impressions, clicks, meta_purchases }], state, stateNote } */
export async function adPlacements(adId, win) {
  if (isSample()) return { rows: [], state: 'not_connected', stateNote: 'Placements are not in the sample world' };
  const r = await load(`/api/ad-breakdown?ad=${enc(adId)}&from=${win.from}&to=${win.to}`, 'ah', { maxAge: 6 * 3600e3 });
  const err = r.data && r.data.error;
  return { rows: (r.data && r.data.placements) || [], state: r.data && !err ? 'ok' : 'error', stateNote: err ? String(err) : r.error ? String(r.error.message || r.error) : null };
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
    asOf: r.asOf ? new Date(r.asOf).toISOString() : null, source: src(/^lc:/.test(q.model || '') ? 'app' : 'triple_whale', d.note || null),
    capped: (d.orders || []).reduce((t, o) => t + Math.max(1, (o.ads || []).length), 0) >= 300,
  };
}

/** Today by the hour: { hours: [{ hour, sales, spend, mer, running }], asOf, source, state, stateNote }. mer is the
    hour's own sales over its spend; running is the running MER at the end of the hour (cumulative sales over
    cumulative spend, null while the day's spend is too small to mean anything). With { yesterday: true } the answer
    also carries yesterday: { date, sales[24], spend[24], running[24] } for the same hours compare line. */
export async function todayByHour(brand, o = {}) {
  const b = full(brand);
  const out = h => {
    const rows = h.map(x => ({ hour: +x.hour, sales: num(x.sales), spend: num(x.spend), mer: div(x.sales, x.spend) })).sort((p, q) => p.hour - q.hour);
    let cs = 0, cp = 0;
    const total = rows.reduce((t, x) => t + (x.spend || 0), 0), min = Math.max(20, 0.03 * total);
    rows.forEach(x => { cs += x.sales || 0; cp += x.spend || 0; x.running = cp > 0 && cp >= min ? r2(cs / cp) : null; });
    return { hours: rows, state: 'partial_day', stateNote: 'Today so far' };
  };
  const withY = async res => {
    if (!o.yesterday) return res;
    const day = addDays(localDate(b.tz), -1);
    const y = await dayHours(b, day).catch(() => null);
    res.yesterday = y && y.sales ? { date: day, sales: y.sales, spend: y.spend, running: y.mer, source: y.source } : null;
    return res;
  };
  const war = await load(`/api/season/war?act=${enc(b.id)}&live=1`, 'profit', { maxAge: 60e3 });
  const L = war.data && war.data.live;
  if (L && Array.isArray(L.hours) && L.hours.length) return withY({ ...out(L.hours), asOf: isSample() ? new Date(war.asOf).toISOString() : L.as_of || null, source: src('triple_whale', 'Live') });
  const w = windowFor(b, { preset: 'today' });
  const c = await loadClient(b, w);
  if (c.data && Array.isArray(c.data.hours) && c.data.hours.length) return withY({ ...out(c.data.hours), asOf: c.data.live_as_of || (c.asOf ? new Date(c.asOf).toISOString() : null), source: storeSourceOf(c.data) });
  return { hours: [], asOf: null, source: src('triple_whale'), state: c.error ? 'error' : 'pending', stateNote: c.error ? String(c.error.message || c.error) : 'No hourly read for today yet' };
}

/** What changed: { rows: [Change], counts, asOf }. Two rows for the same object and the same change within
    5 minutes, where one actor is the app's own writer, are one change (the echo). Counts are after folding. */
export async function changes(brand, win) {
  const b = full(brand); win = winOf(b, win);
  const act = b === 'all' ? 'all' : b.id;
  /* event_time is UTC and from/to are the brand's local dates: read wider each side (to 14:00 UTC the next day covers
     every zone west of UTC), then keep the rows
     whose local date is in the window. limit=2000; an answer that fills it is flagged capped. */
  const LIMIT = 2000;
  const tz = (b !== 'all' && b.tz) || DEFAULT_TZ;
  const r = await load(`/api/activities?act=${enc(act)}&from=${addDays(win.from, -1)}&to=${addDays(win.to, 1)}T14:00:00&limit=${LIMIT}`, 'ah', { maxAge: 60e3 });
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
      /* an app write keeps its write id and event type whichever row came first */
      if (/^(locus_write|strategist_write)$/.test(String(a.event_type || ''))) { twin.note = a.note || twin.note; twin.eventType = a.event_type; }
      else twin.note = twin.note || a.note || null;
      continue;
    }
    kept.push({ id: String(a.id), brandId: a.act_id || null, brandName: a.account_name || null, at: a.event_time, actor: a.actor || null, objectType: a.object_type || null,
      objectId: String(a.object_id || ''), objectName: a.object_name || null, category: a.category || null, summary: a.summary || '', reason: a.reason || null,
      manual: !!a.manual, clientWhy: a.client_why || null, folded: 0,
      /* the change log's own fields (Changes: the write id in the note, made in the app, dismissed) */
      note: a.note || null, eventType: a.event_type || null, confirmed: a.confirmed ?? null });
  }
  kept.reverse();
  const byCategory = {};
  kept.forEach(k => { byCategory[k.category || 'other'] = (byCategory[k.category || 'other'] || 0) + 1; });
  /* a cut answer (the worker's own limit, or a preview read closed after its last whole row) is a partial list */
  const cut = !!(r.data && (r.data._preview_cut || r.data.truncated || r.data.capped));
  return { rows: kept, capped: got.length >= LIMIT || cut, counts: { total: kept.length, folded: raw.length - kept.length, byCategory }, asOf: r.asOf ? new Date(r.asOf).toISOString() : null,
    source: src('meta'), state: r.data ? 'ok' : 'error', stateNote: r.error ? String(r.error.message || r.error) : null };
}

/** The two windows a change's 3-day result compares (review.json "Changes": "the result since the change"): the 3
    whole days before the change day and the up to 3 whole days after it, ending yesterday at the latest. after is
    null when no whole day has passed yet (`firstDay` names when it will). Pure. */
export function changeWindows(changeDay, today) {
  const before = { from: addDays(changeDay, -3), to: addDays(changeDay, -1) };
  const from = addDays(changeDay, 1), last = addDays(today, -1);
  const to = addDays(changeDay, 3) < last ? addDays(changeDay, 3) : last;
  return { before, after: from <= to ? { from, to } : null, firstDay: from };
}
const daysIn = w => (w ? Math.round((Date.parse(w.to + 'T12:00:00Z') - Date.parse(w.from + 'T12:00:00Z')) / 864e5) + 1 : 0);

/** The 3-day result of one change: { level, before, after, days, firstDay, model, state ('ok' | 'waiting' | 'none' | 'error'), stateNote }, each side
    { spend, revenue, purchases, roas, cpa } for the changed ad, ad set or campaign (Meta; sales by the model in use).
    An ad reads its own days (hub ad-days); an ad set or campaign reads the campaign tree a day at a time. Any other
    object (the account, a pixel) has no result: state 'none'. GET only. */
export async function changeResult(brand, change, opts = {}) {
  const b = full(brand);
  const m = modelFor(opts);
  const tz = (b && b.tz) || DEFAULT_TZ;
  const day = localDate(tz, Date.parse(change.at));
  const w = changeWindows(day, localDate(tz));
  const type = String(change.objectType || '').toLowerCase().replace(/[^a-z]/g, '');
  const level = type === 'ad' ? 'ad' : type === 'adset' ? 'adset' : type === 'campaign' ? 'campaign' : null;
  const base = { level, days: daysIn(w.after), firstDay: w.firstDay, model: m.id, before: null, after: null, windows: w };
  if (!level || !change.objectId) return { ...base, state: 'none' };
  if (!w.after) return { ...base, state: 'waiting' };
  const side = (spend, revenue, purchases) => ({ spend, revenue, purchases, roas: div(revenue, spend), cpa: div(spend, purchases) });
  if (level === 'ad') {
    const days = await adDays(b, change.objectId, { from: w.before.from, to: (w.after || w.before).to }, opts);
    if (days.state !== 'ok') return { ...base, state: 'error', stateNote: days.stateNote };
    const sumW = win => { if (!win) return null; const d = days.filter(x => x.date >= win.from && x.date <= win.to);
      return side(sum(d.map(x => x.spend)), sum(d.map(x => x.revenue)), sum(d.map(x => x.purchases))); };
    return { ...base, before: sumW(w.before), after: sumW(w.after), state: 'ok' };
  }
  /* an ad set or campaign: one paid read per day (small answers, cached), the object found in each day's tree */
  const id = String(change.objectId);
  const find = list => { for (const c of list || []) { if (String(c.id) === id) return c; const k = find(c.adsets) || find(c.ads); if (k) return k; } return null; };
  const dayOf = async date => {
    const paid = await loadPaid(b, 'meta', { ...windowFor(b, { preset: 'custom', from: date, to: date }) }, m.send, opts);
    const row = brandRow(paid.data, b);
    if (!row) throw new Error(paid.error ? String(paid.error.message || paid.error) : 'The campaign read did not answer');
    const x = find(row.campaigns);
    return x ? { spend: num(x.spend) || 0, revenue: num(x[m.revenue]) || 0, purchases: num(x[m.purchases]) || 0 } : { spend: 0, revenue: 0, purchases: 0 };
  };
  const read = async win => {
    if (!win) return null;
    const dates = []; for (let d = win.from; d <= win.to; d = addDays(d, 1)) dates.push(d);
    const rows = await Promise.all(dates.map(dayOf));
    return side(sum(rows.map(r => r.spend)), sum(rows.map(r => r.revenue)), sum(rows.map(r => r.purchases)));
  };
  try {
    const [before, after] = await Promise.all([read(w.before), read(w.after)]);
    return { ...base, before, after, state: 'ok' };
  } catch (e) { return { ...base, state: 'error', stateNote: String(e.message || e) }; }
}

/** The Source for store numbers in a window: the one place this line is decided on the client. */
export async function storeSourceFor(brand, win) {
  const b = full(brand); win = winOf(b, win);
  if (b === 'all') { const o = await loadOverview(win); const s = new Set(((o.data && o.data.accounts) || []).map(a => a.store_source)); return s.size === 1 ? storeSourceOf({ store_source: [...s][0] }) : src('shopify', 'Each brand from its own store source'); }
  const c = await loadClient(b, win);
  return storeSourceOf(c.data, win);
}

/* ======================= a day by the hour, sources, pace, changes =======================
   Moved here from pages/home/homedata.js (2026-11-29): the hourly read and the plain sums behind Home, Sale day and
   the metric panel. Nothing here touches the DOM. */
const sumA = a => a.reduce((t, v) => t + (+v || 0), 0);
const sum = sumA;

/** 24 slots from [{ hour, sales, spend }]. Today: hours after the last one reported are null (not reached).
    A closed day: an hour the read left out sold nothing (0). */
export function hoursArray(rows, { closed = true } = {}) {
  const sales = Array(24).fill(null), spend = Array(24).fill(null);
  const list = (rows || []).filter(r => r && okNum(r.hour) && +r.hour >= 0 && +r.hour < 24);
  const last = list.length ? Math.max(...list.map(r => +r.hour)) : -1;
  for (let i = 0; i < 24; i++) if (closed || i <= last) { sales[i] = 0; spend[i] = 0; }
  for (const r of list) { sales[+r.hour] = num(r.sales) ?? 0; spend[+r.hour] = num(r.spend) ?? 0; }
  return { sales, spend, last: closed ? 23 : last };
}

/** Running MER by the end of each hour: cumulative sales over cumulative spend. null before any spend, where the
    hour was not reached, and while the day's spend is under minSpend (a handful of orders on $3 of spend says
    nothing). */
export function runningMer(sales, spend, { minSpend = 0 } = {}) {
  let s = 0, p = 0;
  return sales.map((v, i) => {
    if (v == null || spend[i] == null) return null;
    s += +v || 0; p += +spend[i] || 0;
    return p > 0 && p >= minSpend ? r2(s / p) : null;
  });
}

/** The same hours on two days: completed hours only (0 to through-1), so a part hour never meets a whole one.
    through: the current hour on today, 24 on a closed day. */
export function sameHours(day, other, through) {
  if (!Array.isArray(day) || !Array.isArray(other)) return null;
  const n = Math.max(0, Math.min(24, through == null ? 24 : through));
  if (!n) return null;
  if (other.slice(0, n).some(v => v == null)) return null;
  return { now: r2(sum(day.slice(0, n))), then: r2(sum(other.slice(0, n))), hours: n };
}

/** Credited sales by source on the picked model: the hub's all-platform answer (the same read metrics.js uses). */
export async function creditBySource(brand, win, send) {
  const r = await load(`/api/hub/paid?platform=all&act=${enc(brand.id)}&from=${win.from}&to=${win.to}&cmp=prev&model=${send}`, 'profit', { maxAge: win.partial ? 60e3 : 5 * 60e3 });
  const row = r.data && Array.isArray(r.data.brands) ? r.data.brands.find(x => !x.act_id || x.act_id === brand.id) : null;
  if (!row) return { rows: [], asOf: null, state: r.error ? 'error' : 'pending', stateNote: r.error ? String(r.error.message || r.error) : null, pending: false };
  return { rows: (row.rows || []).map(x => ({ id: x.id, label: x.label, revenue: num(x.revenue), nc: num(x.nc), platformRevenue: num(x.platform_revenue) })),
    asOf: r.asOf ? new Date(r.asOf).toISOString() : null, state: 'ok', pending: !!(row.paid && row.paid.attr_pending), label: r.data.model_label || null };
}

/** Spend and sales by source. spend: [{ id, label, value }] (adSpend's breakdown: each platform's own spend);
    credit: [{ id, label, revenue, nc, platformRevenue }] (credited sales on the picked model); store: store sales.
    Returns rows that add up: spend sums to ad spend, sales sums to store sales through a remainder row
    ("Direct, organic and not credited"). When platforms claim more than the store sold, no negative remainder:
    over = the extra claimed. */
export function sourceRows({ spend = [], credit = [], store = null, newCustomers = null, outside = [] } = {}) {
  const ORDER = ['meta', 'google', 'tiktok', 'pinterest', 'snapchat', 'amazon', 'email', 'extra'];
  const byId = new Map();
  const get = (id, label) => { if (!byId.has(id)) byId.set(id, { id, label, spend: null, sales: null, nc: null, platform: null }); return byId.get(id); };
  for (const s of spend) if (s && s.value != null) { const r = get(s.id, s.label); r.spend = r2((r.spend || 0) + s.value); }
  for (const c of credit) {
    if (!c || c.id === 'rest') continue;
    const r = get(c.id, c.label || c.id);
    if (c.revenue != null) r.sales = r2((r.sales || 0) + +c.revenue);
    if (c.nc != null) r.nc = (r.nc || 0) + +c.nc;
    if (c.platformRevenue != null) r.platform = r2(+c.platformRevenue);
  }
  const rows = [...byId.values()].sort((a, b) => (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99));
  const spendTotal = r2(sum(rows.map(r => r.spend)));
  /* outside: sources whose sales are not in store sales (Triple Whale's Amazon marketplace channel; see STORE_SCOPE).
     They keep their row and ROAS, but never take from the remainder and carry no share of store sales. */
  rows.forEach(r => { r.outside = outside.includes(r.id); });
  const credited = r2(sum(rows.filter(r => !r.outside).map(r => r.sales)));
  let rest = null, over = null;
  if (okNum(store)) {
    const gap = r2(store - credited);
    if (gap >= 0) rest = gap; else over = r2(-gap);
  }
  /* NUMBERS AUDIT NUM-5 (review 2026-12-01): a channel's new customers are every new customer order it is credited with
     (Triple Whale's count). One order credited to Meta and Google is a new customer for both, so the channels overlap:
     Bonk, Nov 24 to 30, Meta 446 + Google 128 = 574 against 516 different new customers. They are never summed, the
     total is the store's distinct new customers, and no "not credited" count is worked out from a sum. */
  const ncRest = null;
  const ncOverlap = rows.some(r => !r.outside && r.nc != null);
  rows.forEach(r => {
    r.spendShare = spendTotal > 0 && r.spend != null ? r.spend / spendTotal : null;
    r.salesShare = !r.outside && okNum(store) && store > 0 && r.sales != null ? r.sales / store : null;
    r.roas = r.spend > 0 && r.sales != null ? r.sales / r.spend : null;
    r.cpn = r.spend > 0 && r.nc > 0 ? r.spend / r.nc : null;
  });
  if (rest != null) rows.push({ id: 'direct', label: 'Direct, organic and not credited', remainder: true, spend: null, sales: rest, nc: ncRest,
    spendShare: null, salesShare: store > 0 ? rest / store : null, roas: null, cpn: null });
  const total = { spend: spendTotal, sales: okNum(store) ? r2(store) : null, nc: okNum(newCustomers) ? newCustomers : null,
    mer: spendTotal > 0 && okNum(store) ? store / spendTotal : null, cpn: spendTotal > 0 && newCustomers > 0 ? spendTotal / newCustomers : null };
  return { rows, total, credited, over, ncOverlap, ncNote: ncOverlap ? NC_OVERLAP_NOTE : null };
}
export const NC_OVERLAP_NOTE = 'New customers by channel overlap: a customer credited to two channels counts in each, so they add up to more than the store’s new customers. The total is the store’s.';

/** Month pace. mtd: month to date sales (today so far included); plan: the full month goal; day: today's date;
    last7: the last 7 closed days' sales total. Plain sums, the estimate is named as one on screen. */
export function monthPace({ mtd, plan, day, last7 = null }) {
  if (!okNum(mtd) || !day) return null;
  const dim = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate();
  const d = +day.slice(8, 10);
  const left = dim - d;                                 /* whole days after today */
  const daysIn = d - 1;                                 /* closed days before today */
  const paceToDate = okNum(plan) ? plan * (daysIn / dim) : null;   /* the plan through yesterday, even per day */
  const perDay = okNum(plan) ? plan / dim : null;
  const runRate = okNum(last7) ? last7 / 7 : null;
  return {
    mtd: r2(mtd), plan: okNum(plan) ? +plan : null, share: okNum(plan) && plan > 0 ? mtd / plan : null, daysInMonth: dim, day: d, left,
    perDay: r2(perDay), paceToDate: r2(paceToDate), runRate: r2(runRate),
    need: okNum(plan) && left > 0 ? r2(Math.max(0, plan - mtd) / left) : null,
    projected: runRate != null ? r2(mtd + runRate * left) : null,
  };
}

/** Is a source connected on this brand? A brand with no connection list counts as connected (the read then says). */
export const connected = (brand, ...kinds) => !brand || !Array.isArray(brand.connections) || kinds.some(k => brand.connections.includes(k));

/** One day by the hour: { date, today, sales[24], spend[24], mer[24], now, total, spendTotal, orders, asOf, source,
    state, stateNote }. Any day: /api/client for that one day carries `hours` (Triple Whale live by the hour). Today
    falls back to metrics.todayByHour (the sale war room's live read) when the client read has none. A past day with
    no stored hours says so; no hours are invented. */
export async function dayHours(brand, date) {
  const today = localDate(brand.tz);
  const isToday = date === today;
  if (!connected(brand, 'shopify', 'triple_whale')) return { date, today: isToday, sales: null, spend: null, mer: null, now: null, total: null, orders: null, spendTotal: null, asOf: null,
    source: src('shopify'), state: 'not_connected', stateNote: 'The store is not connected' };
  const r = await load(`/api/client?act=${enc(brand.id)}&from=${date}&to=${date}`, 'profit', { maxAge: isToday ? 60e3 : 30 * 60e3 });
  const d = storeRead(r.data);
  let scope = (d && d.scope) || STORE_SCOPE.all;
  const matches = d && d.from === date && d.to === date;
  let rows = matches && Array.isArray(d.hours) && d.hours.length ? d.hours : null;
  let source = null, asOf = d && (d.live_as_of || null) || (r.asOf ? new Date(r.asOf).toISOString() : null), total = null, orders = null, spendTotal = null;
  if (matches && d.totals) { total = num(d.totals.sales); orders = num(d.totals.orders); spendTotal = num(d.totals.spend); }
  if (rows) source = await storeSourceFor(brand, { from: date, to: date, partial: isToday, days: 1, preset: 'custom', tz: brand.tz });
  if (rows && isToday) source = liveSource();
  if (!rows && isToday) {
    const t = await todayByHour(brand);
    if (t.hours && t.hours.length) { rows = t.hours; source = liveSource(); scope = STORE_SCOPE.all; asOf = t.asOf || asOf; if (total == null) total = r2(sum(t.hours.map(x => x.sales))); }
  }
  if (!rows) {
    return { date, today: isToday, sales: null, spend: null, mer: null, now: null, total, orders, spendTotal, asOf, source: source || src('triple_whale'), scope: scope.id, scopeLabel: scope.label,
      state: r.error && !d ? 'error' : 'pending', stateNote: r.error && !d ? String(r.error.message || r.error) : 'Hourly sales are not stored for this day' };
  }
  const a = hoursArray(rows, { closed: !isToday });
  const minSpend = Math.max(20, 0.03 * (sum(a.spend) || 0));
  const mer = runningMer(a.sales, a.spend, { minSpend });
  if (total == null) total = r2(sum(a.sales));
  if (spendTotal == null) spendTotal = r2(sum(a.spend));
  return { date, today: isToday, sales: a.sales, spend: a.spend, mer, now: isToday ? a.last : null, total, orders, spendTotal, asOf, scope: scope.id, scopeLabel: scope.label,
    source, spendSource: src('triple_whale', 'Spend by hour as Triple Whale reads it'), state: isToday ? 'partial_day' : 'ok', stateNote: isToday ? 'Today so far' : null };
}

/** Today's hourly row is Triple Whale's live read, whatever the store source is for closed days: one name, one note. */
export const liveSource = () => src('triple_whale', 'Live, Shopify takes over after midnight', 'Triple Whale live');

/** Rebase the running MER so its last point equals the day's Store MER (store sales over each platform's own spend).
    The hourly line is Triple Whale's sales and spend by hour; its shape stays, its level matches the block.
    -> { mer, factor } (factor null when there is nothing to rebase to). */
export function rebaseMer(mer, target) {
  if (!Array.isArray(mer)) return { mer, factor: null };
  const last = lastPoint(mer);
  if (!okNum(target) || !okNum(last) || last <= 0) return { mer, factor: null };
  const f = target / last;
  return { mer: mer.map(v => (v == null ? null : r2(v * f))), factor: f };
}

/** The last non-empty point of a line (the value at Now). */
export function lastPoint(a) { if (!Array.isArray(a)) return null; for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i]; return null; }

/** Running total by hour (null stays null). */
export function cumulative(a) {
  if (!Array.isArray(a)) return null;
  let t = 0;
  return a.map(v => (v == null ? null : r2((t += +v || 0))));
}

/** The day the hero compares with, from the compare picker: previous = the day before (on today: the same hours
    yesterday), year = 364 days back (the same weekday), none = no compare. */
export function compareDay(day, kind) {
  if (!day || !kind || kind === 'none') return null;
  return kind === 'year' ? addDays(day, -364) : kind === 'week' ? addDays(day, -7) : addDays(day, -1);
}

/** Same hours change for a tile on a part day: { now, then, deltaPct, hours } from two hourly lines; with den and
    denThen, the ratio of the sums (MER). null when the compare day lacks any of those hours. */
export function sameHoursChange({ now, then, through, den = null, denThen = null }) {
  const a = sameHours(now, then, through);
  if (!a) return null;
  if (den || denThen) {
    const b = sameHours(den, denThen, through);
    if (!b || !(b.now > 0) || !(b.then > 0)) return null;
    const rn = a.now / b.now, rt = a.then / b.then;
    return { now: rn, then: rt, deltaPct: rt ? (rn - rt) / Math.abs(rt) : null, hours: a.hours };
  }
  return { ...a, deltaPct: a.then ? (a.now - a.then) / Math.abs(a.then) : null };
}

/** What Top ads does with a read: 'fallback' (a part day with nothing credited yet, or an empty list while Meta
    spent: read the last 7 days), 'empty_read' (a closed window whose list is empty although Meta spent: say the read
    came back empty, never "no ad spent"), 'none' (Meta truly spent nothing), 'ok'. */
export function adsDecision({ list, partial, metaSpend }) {
  const rows = (list || []).filter(a => a && a.spend > 0);
  const spent = okNum(metaSpend) && metaSpend > 0;
  if (partial && !rows.some(a => a.revenue > 0) && (rows.length || spent || !list || !list.length)) return 'fallback';
  if (!rows.length) return spent ? 'empty_read' : 'none';
  return 'ok';
}

/** Month pace drawn on one scale: the scale runs to the larger of plan, month to date and the estimate (+5%), so a
    month past its plan shows the fill passing the plan tick. Fractions of the bar 0..1. */
export function paceScale({ mtd, plan, paceToDate, projected }) {
  if (!okNum(plan) || plan <= 0 || !okNum(mtd)) return null;
  const max = Math.max(plan, mtd, okNum(projected) ? projected : 0) * 1.05;
  const f = v => (okNum(v) ? Math.max(0, Math.min(1, v / max)) : null);
  return { max, fill: f(mtd), plan: f(plan), notch: f(paceToDate), proj: f(projected), reached: mtd >= plan, over: mtd >= plan ? r2(mtd - plan) : null };
}

/** Under or at goal: 'under' | 'met' | null. better: 'up' (MER, ROAS) or 'down' (cost per). */
export function goalStatus(value, goal, better = 'up') {
  if (!okNum(value) || !okNum(goal) || goal <= 0) return null;
  return (better === 'down' ? value <= goal : value >= goal) ? 'met' : 'under';
}

/** Changes with the echoes folded: rows for the same object within 2 minutes are one change (the manual app row is
    kept, the others count as echoes), and pure status echoes (Meta's "Pending Process") are dropped. Rows arrive
    newest first. -> { rows, echoes } */
export function foldChanges(rows, { within = 2 * 60e3 } = {}) {
  const out = [];
  let echoes = 0;
  const status = r => /pending process|in process|pending review/i.test(String(r.summary || ''));
  for (const r of rows || []) {
    if (!r) continue;
    if (status(r)) { echoes++; continue; }
    const t = Date.parse(r.at);
    const twin = r.objectId ? out.find(k => k.objectId === r.objectId && Math.abs(Date.parse(k.at) - t) <= within) : null;
    if (twin) {
      echoes++;
      twin.echoes += 1;
      if (r.manual && !twin.manual) { const keep = twin.echoes; Object.assign(twin, r, { echoes: keep }); }
      continue;
    }
    out.push({ ...r, echoes: 0 });
  }
  return { rows: out, echoes };
}

/* ---------- Changes: the tool's echoes and the 'Relaunched' lines fold into one row (Home and All changes) ---------- */
/** Meta's delivery and billing notices are not changes: dropped from Home's log (they stay in All changes). */
/** ONE count of changes for every surface (Home card, number panel, reports): billing rows and delivery notices out,
    echoes folded, then split into the team's changes and the platform's own events. -> { team, platform, all } */
export function changeSplit(rows) {
  const clean = (rows || []).filter(r => r && r.category !== 'billing' && !isNoise(r));
  const all = foldSame(foldChanges(clean).rows);
  const isPlat = r => !r.manual && (!r.actor || /^(meta|facebook|google|google ads|system|automated)\b/i.test(String(r.actor).trim()));
  const team = all.filter(r => !isPlat(r));
  return { team, platform: all.filter(isPlat), all };
}
export const isNoise = r => /^(ad delivered|account billed)\b/i.test(String((r && r.summary) || '').trim());

/** Money in a log line under the number rule: no cents from $1,000 up ("$3,000.00/day" reads "$3,000/day"). */
export const wholeMoney = text => String(text == null ? '' : text).replace(/\$(\d{1,3}(?:,\d{3})+|\d{4,})\.\d{2}\b/g, (m, n) => '$' + n);

/** Before and after from a log line ("budget $3,000/day → $3,600/day (+20%)", "ACTIVE → PAUSED"), or null. */
export function beforeAfter(summary) {
  const m = /([^\s"→:]+)\s*(?:→|->)\s*([^\s"(→]+)/.exec(String(summary || ''));
  return m ? { before: wholeMoney(m[1]), after: wholeMoney(m[2]) } : null;
}

const quoted = s => { const m = /"([^"]+)"/.exec(String(s || '')); return m ? m[1] : null; };
const sig = s => { const ba = beforeAfter(s); return ba ? (ba.before + '>' + ba.after).replace(/\.00\b/g, '').toLowerCase() : null; };
/** One change per action: the tool's echo of a change made in the app ("Budget: $3,000.00/day → $3,600.00/day" next
    to "budget $3,000/day → $3,600/day"), and the "Relaunched" line that rides with it, fold into the kept row when
    they name the same campaign or ad within 5 minutes. Rows arrive newest first; the kept row counts its echoes. */
export function foldSame(rows, { within = 5 * 60e3 } = {}) {
  const out = [];
  for (const r of rows || []) {
    const t = Date.parse(r.at), name = quoted(r.summary) || r.objectName, s = sig(r.summary);
    const twin = name ? out.find(k => Math.abs(Date.parse(k.at) - t) <= within && (quoted(k.summary) || k.objectName) === name
      && ((s && s === sig(k.summary)) || /^relaunched\b/i.test(String(r.summary)) || /^relaunched\b/i.test(String(k.summary)))) : null;
    if (twin) {
      /* keep the person's row (manual) over the tool's echo */
      if (r.manual && !twin.manual) { const n = { ...r, echoes: (twin.echoes || 0) + 1 }; out[out.indexOf(twin)] = n; }
      else twin.echoes = (twin.echoes || 0) + 1;
      continue;
    }
    out.push({ ...r });
  }
  return out;
}

const HOUR = hr => (hr % 12 || 12) + (hr < 12 ? ' AM' : ' PM');
/** The same completed hours on the compare day (Today only): { kind, window, value, delta, deltaPct, better,
    sameHours: { hours, now } }. value is the compare day's sum over those hours and sameHours.now today's, both
    from the hourly read (Triple Whale live), so a part day never meets a whole one. null when either day has no
    hourly numbers or no hour has finished yet. */
export async function sameHoursCompare(key, brand, win, kind, field) {
  const b = full(brand);
  const today = localDate(b.tz);
  const cd = compareDay(today, kind);
  if (!cd) return null;
  const [d, c] = await Promise.all([dayHours(b, today), dayHours(b, cd)]);
  if (!d || !c || !d[field] || !c[field]) return null;
  const x = sameHoursChange({ now: d[field], then: c[field], through: d.now });
  if (!x) return null;
  const cw0 = compareWindow(win, kind) || {};
  const cw = { ...cw0, from: cd, to: cd, kind, sameHours: true, label: kind === 'year' ? 'Same hours a year back' : kind === 'week' ? cw0.label || 'Same hours last week' : 'Same hours yesterday',
    dates: '12 AM to ' + HOUR(x.hours) + ', ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+cd.slice(5, 7) - 1] + ' ' + (+cd.slice(8, 10)) };
  return { ...compareOf(key, x.now, x.then, kind, cw), sameHours: { hours: x.hours, now: x.now }, source: d.source || null };
}

/** The running total estimate for a part day: today's total so far, then each hour still to come at the reference
    day's sales for that hour scaled by how today runs against it over the same completed hours. -> 24 values, null
    for the hours already done (the real line covers them) except the last done hour (so the lines meet). null when
    there is no reference, no completed hour, or the reference sold nothing in those hours. */
export function runningEstimate(today, ref, through) {
  if (!Array.isArray(today) || !Array.isArray(ref) || through == null || through < 1 || through > 23) return null;
  const a = sameHours(today, ref, through);
  if (!a || !(a.then > 0)) return null;
  const k = a.now / a.then;
  const out = Array(24).fill(null);
  let t = a.now;
  out[through - 1] = r2(t);
  for (let i = through; i < 24; i++) { t += (+ref[i] || 0) * k; out[i] = r2(t); }
  return out;
}

/* ======================= plan: pace, profit, calendar (v6 track P) =======================
   The numbers behind Plan > Pace, Profit and Calendar. Pure shapers take the answers the page's reads.js read
   (/api/forecast, /api/plan, /api/season, /api/customers and /api/calendar have no sample fixture) plus Metrics from
   this file; one loader (eventResults) reads the store numbers over an event's dates. Every return carries source,
   window, asOf and state; a number that cannot be read is null, never 0. Ratios are sum over sum. */
const monthLen = ym => new Date(Date.UTC(+String(ym).slice(0, 4), +String(ym).slice(5, 7), 0)).getUTCDate();
const isoOf = a => (a == null ? null : isFinite(Date.parse(a)) ? new Date(a).toISOString() : isFinite(+a) ? new Date(+a).toISOString() : null);
const mval = m => (m && m.state !== 'error' && m.state !== 'not_connected' && okNum(m.value) ? +m.value : null);
const near = (a, b, tol = 0.01) => okNum(a) && okNum(b) && Math.abs(+a - +b) <= tol;

/** paceFrom({ sales, spend, mer, last7, plan, forecast, planned, day, month, current }, { brand, win, asOf })
    sales, spend, mer: the month so far as Metrics (sales with its series by day); last7: Store sales for the last 7
    closed days (a Metric, or null); plan: { sales, spend }, the month plan (kit/monthpace.js monthPlan, the number Home
    prints); forecast: the /api/forecast answer (the current month only); planned: /api/plan's flag, false = nobody
    typed a goal for this month, so there is no goal even when /api/client hands back an earlier month's (v5 rule);
    day: the last day read (today on the month in progress); current: the month is in progress.
    -> { state: 'ok' | 'no_goal', month, dim, dayN, tiles, running, planLine, projection, projectionLine, need,
         needSpend, runRate, perDay, pace, source, window, asOf } */
export function paceFrom(i = {}, ctx = {}) {
  const day = i.day || (ctx.win && ctx.win.to) || null;
  const ym = i.month || (day ? day.slice(0, 7) : null);
  const dim = ym ? monthLen(ym) : null;
  const noGoal = i.planned === false || !(i.plan && okNum(i.plan.sales) && +i.plan.sales > 0);
  const plan = noGoal ? null : { sales: +i.plan.sales, spend: okNum(i.plan.spend) && +i.plan.spend > 0 ? +i.plan.spend : null };
  const sales = mval(i.sales), spend = mval(i.spend), mer = mval(i.mer), last7 = mval(i.last7);
  const dates = dim ? Array.from({ length: dim }, (_, k) => ym + '-' + String(k + 1).padStart(2, '0')) : [];
  const by = new Map(((i.sales && i.sales.series) || []).filter(p => p && p.date).map(p => [p.date, p.value]));
  /* the running total: each day read added to the one before; a day not read yet keeps the line where it was */
  let run = 0, started = false;
  const running = dates.map(d => {
    if (!day || d > day) return { date: d, value: null };
    const v = by.get(d);
    if (okNum(v)) { run += +v; started = true; }
    return { date: d, value: started ? r2(run) : null };
  });
  const lastRun = lastPoint(running.map(p => p.value));
  const mp = day ? monthPace({ mtd: sales, plan: plan && plan.sales, day, last7: i.current ? last7 : null }) : null;
  const planLine = plan ? dates.map((d, k) => ({ date: d, value: r2(plan.sales * (k + 1) / dim) })) : null;
  /* where the month lands: the forecast (spending the rest of the budget) when the month has a goal, else the pace
     so far carried to the month end. The current month only; both are estimates ("about"). */
  let projection = null;
  if (i.current && sales != null) {
    const fc = i.forecast || null;
    if (!noGoal && plan.spend != null && fc && okNum(fc.projected)) projection = { value: +fc.projected, basis: 'about', kind: 'forecast', label: 'If the rest of the budget is spent' };
    else {
      const atPace = fc && fc.at_current_pace && okNum(fc.at_current_pace.sales) ? +fc.at_current_pace.sales : mp && mp.projected != null ? mp.projected : null;
      if (atPace != null) projection = { value: atPace, basis: 'about', kind: 'pace', label: 'At this pace' };
    }
  }
  const at = dates.indexOf(day);
  const projectionLine = projection && at >= 0 && at < dim - 1 && lastRun != null
    ? dates.map((d, k) => ({ date: d, value: k < at ? null : r2(lastRun + (projection.value - lastRun) * (k - at) / (dim - 1 - at)) })) : null;
  const left = mp ? mp.left : day && dim ? dim - +day.slice(8, 10) : null;
  const needSpend = plan && plan.spend != null && spend != null && left > 0 ? r2(Math.max(0, plan.spend - spend) / left) : null;
  const goalMer = i.mer && i.mer.goal && okNum(i.mer.goal.value) ? +i.mer.goal.value : null;
  const tiles = [
    { key: 'store_sales', label: 'Store sales', value: sales, format: 'money', plan: plan ? plan.sales : null, planToDate: mp ? mp.paceToDate : null, share: mp ? mp.share : null, state: i.sales ? i.sales.state : 'pending' },
    { key: 'ad_spend', label: 'Ad spend', value: spend, format: 'money', plan: plan ? plan.spend : null, share: plan && plan.spend && spend != null ? spend / plan.spend : null, state: i.spend ? i.spend.state : 'pending' },
    { key: 'store_mer', label: 'Store MER', value: mer, format: 'ratio', goal: goalMer, goalName: i.mer && i.mer.goal ? i.mer.goal.name : null, state: i.mer ? i.mer.state : 'pending' },
    { key: 'projected', label: i.current ? 'Projected month end' : 'Month end', value: i.current ? (projection ? projection.value : null) : sales, format: 'money', basis: i.current ? 'about' : 'final',
      goal: plan ? plan.sales : null, gap: plan && (i.current ? projection : sales != null) ? r2((i.current ? projection.value : sales) - plan.sales) : null, state: i.current ? (projection ? 'ok' : 'pending') : (i.sales ? i.sales.state : 'pending') },
  ];
  return {
    state: noGoal ? 'no_goal' : 'ok', month: ym, dim, dayN: day ? +day.slice(8, 10) : null, current: !!i.current, plan,
    tiles, running, runningEnd: lastRun, runningMatches: lastRun == null || sales == null || near(lastRun, sales, 0.5),
    planLine, projection, projectionLine,
    need: mp ? mp.need : null, needSpend, runRate: mp ? mp.runRate : null, perDay: mp ? mp.perDay : null, left, pace: mp,
    source: (i.sales && i.sales.source) || src('shopify'), window: (i.sales && i.sales.window) || ctx.win || null,
    asOf: (i.sales && i.sales.asOf) || isoOf(ctx.asOf) || null,
  };
}

/* ======================= agency pacing (All brands > Pacing) =======================
   Is each brand ahead of last year (or last month) this month? Store sales over the FINISHED days of the month (the
   1st through yesterday, in the brand's own time zone) against the same days of the benchmark month. Pure: the
   page's reads hand in Metrics, this works the numbers out. */
const PACE_BAND = 0.10;   // within 10% behind counts as Within 10%; exactly 10% behind is Within
const ymdAdd = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** The month a pacing row compares with: vs 'year' = the same month a year back, vs 'month' = the month before
    (January compares with December of the year before). ym: 'YYYY-MM'. */
export function pacingBenchMonth(ym, vs = 'year') {
  const y = +String(ym).slice(0, 4), m = +String(ym).slice(5, 7);
  if (vs === 'month') return m === 1 ? (y - 1) + '-12' : y + '-' + String(m - 1).padStart(2, '0');
  return (y - 1) + '-' + String(m).padStart(2, '0');
}
/** The day of the benchmark month that matches day N of this one (day 31 against a 30 day month is day 30; Feb 29
    against a 28 day February is the 28th). */
export function pacingBenchDay(ymB, dayN) {
  return ymB + '-' + String(Math.max(1, Math.min(+dayN, monthLen(ymB)))).padStart(2, '0');
}
/** The finished days of the month for a brand whose own date is `today`: { month, dim, through (yesterday, or null on
    the 1st), n (finished days), first }. */
export function pacingDays(today) {
  const month = String(today).slice(0, 7), n = +String(today).slice(8, 10) - 1;
  return { month, dim: monthLen(month), n, first: month + '-01', through: n > 0 ? ymdAdd(today, -1) : null, today };
}
/** Where a % against the benchmark lands: 'behind' (more than 10% behind), 'within' (behind by 10% or less),
    'ahead' (level or ahead), 'none' (no benchmark). pct: so far / benchmark to date - 1. */
export function pacingStatus(pct) {
  if (!okNum(pct)) return 'none';
  const p = Math.round(+pct * 1e6) / 1e6;   // 0.9 / 1 - 1 reads -0.0999999: exactly 10% behind is Within
  return p < -PACE_BAND ? 'behind' : p < 0 ? 'within' : 'ahead';
}
const webOnlyOf = m => { const sc = m && m.scope ? STORE_SCOPE[m.scope] : null; return sc ? !!sc.webOnly : null; };
/** pacingFrom({ cur, bench, last7, today, vs }): one brand's row.
    cur: Store sales for the 1st through yesterday (a Metric with its series by day; null on the 1st, nothing is read);
    bench: Store sales for the whole benchmark month (a Metric with its series); last7: Store sales for the last 7
    closed days, or null; today: the brand's own date 'YYYY-MM-DD'.
    status: 'behind' | 'within' | 'ahead' | 'none' (no benchmark) | 'unread' (this month: no finished day yet, not
    synced in full, not read or not connected). Every closed day must be read, on both sides, or there is no number.
    -> { month, dim, dayN, through, n, vs, benchMonth, benchDay, benchAll, soFar, benchToDate, benchTotal, gap, pct,
         status, beat, projection, reason, source, asOf } (a number that cannot be read is null, never 0) */
export function pacingFrom({ cur = null, bench = null, last7 = null, today, vs = 'year' } = {}) {
  const D = pacingDays(today);
  const benchMonth = pacingBenchMonth(D.month, vs), bDim = monthLen(benchMonth);
  const benchDay = D.n > 0 ? pacingBenchDay(benchMonth, D.n) : null;
  const out = { month: D.month, dim: D.dim, dayN: D.n + 1, through: D.through, n: D.n, vs, benchMonth, benchDay,
    benchAll: D.n > 0 && D.n >= bDim, soFar: null, benchToDate: null, benchTotal: null, gap: null, pct: null,
    status: 'unread', beat: false, projection: null, reason: null,
    source: (cur && cur.source) || src('shopify'), asOf: (cur && cur.asOf) || null };
  if (!D.n) { out.reason = 'No finished days yet this month'; return out; }
  if (!cur || cur.state === 'not_connected') { out.reason = 'The store is not connected'; return out; }
  if (cur.state === 'error') { out.reason = 'This month could not be read' + (cur.stateNote ? ' (' + cur.stateNote + ')' : ''); return out; }
  /* this month: every finished day read, or no number (a day not synced is never a $0) */
  const have = new Map(((cur && cur.series) || []).filter(p => p && p.date && okNum(p.value) && p.date >= D.first && p.date <= D.through).map(p => [p.date, +p.value]));
  const mine = Array.from({ length: D.n }, (_, k) => D.month + '-' + String(k + 1).padStart(2, '0'));
  const synced = mine.filter(d => have.has(d)).length;
  if (synced < D.n) { out.reason = 'This month: ' + synced + ' of ' + D.n + ' days synced'; return out; }
  const soFar = r2(mine.reduce((t, d) => t + have.get(d), 0));
  out.soFar = soFar;
  /* at the last 7 days' rate: Pace's monthPace from yesterday, so today counts as a day left */
  const mp = monthPace({ mtd: soFar, day: D.through, last7: mval(last7) });
  out.projection = mp && mp.projected != null ? mp.projected : null;
  out.status = 'none';
  /* the benchmark: every day through the matching day must be read, or there is no benchmark (never a short sum) */
  if (!bench || bench.state === 'error' || bench.state === 'not_connected') { out.reason = bench && bench.stateNote ? 'Could not read it (' + bench.stateNote + ')' : 'Could not read it'; return out; }
  const by = new Map((bench.series || []).filter(p => p && p.date && okNum(p.value)).map(p => [p.date, +p.value]));
  const dates = Array.from({ length: bDim }, (_, k) => benchMonth + '-' + String(k + 1).padStart(2, '0'));
  const need = dates.filter(d => d <= benchDay), missing = need.filter(d => !by.has(d));
  if (!by.size) { out.reason = 'No store sales read for it'; return out; }
  if (missing.length) { out.reason = 'Only ' + (need.length - missing.length) + ' of its first ' + need.length + ' days are synced'; return out; }
  /* the same thing on both sides: the online store now against every Shopify channel then is no comparison */
  const a = webOnlyOf(cur), b = webOnlyOf(bench);
  if (a != null && b != null && a !== b) {
    out.reason = a ? 'It counts every Shopify channel (the online store split was not read then), so it cannot be compared with the online store now'
      : 'This month counts every Shopify channel (its online store split is not read yet), so it cannot be compared with the online store then';
    return out;
  }
  const toDate = r2(need.reduce((t, d) => t + by.get(d), 0));
  if (!(toDate > 0)) { out.reason = 'It had no store sales by this day'; return out; }
  out.benchToDate = toDate;
  out.benchTotal = dates.every(d => by.has(d)) ? r2(dates.reduce((t, d) => t + by.get(d), 0)) : null;
  out.gap = r2(soFar - toDate);
  out.pct = soFar / toDate - 1;
  out.status = pacingStatus(out.pct);
  out.beat = out.benchTotal != null && out.benchTotal > 0 && soFar >= out.benchTotal;
  return out;
}
/** Counts per status, and the rows sorted most behind first (no benchmark, then not read, last; then by name). */
export function pacingRows(rows = []) {
  const counts = { behind: 0, within: 0, ahead: 0, none: 0, unread: 0, beat: 0 };
  for (const r of rows) { counts[r.pace.status] = (counts[r.pace.status] || 0) + 1; if (r.pace.beat) counts.beat++; }
  const tail = s => (s === 'none' ? 1 : s === 'unread' ? 2 : 0);
  const sorted = [...rows].sort((a, b) => tail(a.pace.status) - tail(b.pace.status) || (a.pace.pct ?? 0) - (b.pace.pct ?? 0) || String(a.name).localeCompare(String(b.name)));
  return { rows: sorted, counts };
}

/** dayFiguresFrom({ sales, spend, mer }, onScreen): one day's figures for the calendar day sheet (pure). When the day's
    store sales are already on screen (the month read's cell), that figure wins and Store MER is worked from it and the
    day's ad spend, so the sheet and the cell agree. -> { sales, spend, mer } (the metric objects, values replaced) */
export function dayFiguresFrom(n, onScreen = null) {
  if (!n || !okNum(onScreen)) return n;
  const spend = n.spend && okNum(n.spend.value) ? +n.spend.value : null;
  const mer = div(+onScreen, spend);
  return { ...n, sales: { ...(n.sales || {}), value: +onScreen, state: 'ok' },
    mer: mer != null ? { ...(n.mer || {}), value: r2(mer), state: 'ok' } : n.mer };
}

/** planHistoryFrom(planAnswer, ctx): the past months from /api/plan history, newest first, Store MER sum over sum.
    ctx.month ('YYYY-MM', the month on screen): only months before it count. The live history is 8 months ENDING at the
    current month and an empty month comes as { month, empty: true }: both are dropped. No profit column: the plan's
    cm does not know the cost check, so profit lives on the Profit page only (held there when the check fails).
    -> { rows: [{ month, sales, spend, mer, days, partial }], state, source, window, asOf } */
export function planHistoryFrom(answer, ctx = {}) {
  const before = ctx.month || null;
  const list = (answer && Array.isArray(answer.history) ? answer.history : []).filter(r => r && r.month && !r.empty && (!before || r.month < before));
  const rows = list.map(r => ({ month: r.month, sales: num(r.sales), spend: num(r.spend), mer: div(num(r.sales), num(r.spend)),
    days: num(r.days), partial: !!r.partial })).sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0)).slice(0, 8);
  return { rows, state: answer ? (rows.length ? 'ok' : 'pending') : 'error', stateNote: answer ? (rows.length ? null : 'No past months read yet') : 'The plan did not answer',
    source: src('app', 'Month plan and past months'), window: ctx.win || null, asOf: isoOf(ctx.asOf) };
}

const COST_ROWS = [['cogs', 'Product cost'], ['ship_cost', 'Delivery'], ['handling', 'Handling'], ['fees', 'Payment fees']];
const VERDICT = { good: 'Complete', noisy: 'Complete, some days flagged', broken: 'Held back', none: 'Held back: no cost data', override: 'Flat margin in use' };
/** The cost check in words (/api/overview accounts[].cost_health). */
export const costVerdict = health => {
  const v = health && health.verdict;
  return { id: v || 'unknown', word: VERDICT[v] || 'Not checked', held: v === 'broken' || v === 'none', reason: (health && health.reason) || null };
};

/** profitStatementFrom(clientAnswer, { health, spend }, { brand, win, asOf }): where each dollar of store sales went.
    Rows Store sales, Product cost, Delivery, Handling, Payment fees, Gross profit, Ad spend, Profit after ads, Fixed
    costs, Net profit; each with dollars, % of store sales and per order. Ad spend is the store read's own spend
    (totals.spend), with spendGap's note when it differs from the Ad spend metric (`spend`). A failed cost check holds
    every profit value (null, state 'held', the server's reason); Store sales and Ad spend still print.
    -> { state: 'ok' | 'held' | 'no_costs' | 'error', stateNote, verdict, rows, totals, addsUp, flat, spendNote, source, costSource, window, asOf } */
export function profitStatementFrom(answer, { health = null, spend = null } = {}, ctx = {}) {
  const win = ctx.win || null;
  const t = answer && answer.totals;
  const scaled = answer && answer.scope && answer.scope.webOnly && answer.web_costs === 'scaled';
  const base = { source: storeSourceOf(answer, win), costSource: src('triple_whale', 'Costs: Triple Whale cost settings and the brand cost rules' + (scaled ? ', each day scaled to the online store share of sales' : '')), window: win, asOf: isoOf((answer && answer.live_as_of) || ctx.asOf) };
  if (!t) return { ...base, state: 'error', stateNote: 'The store read did not answer', verdict: costVerdict(health), rows: [], totals: null, addsUp: false, flat: null, spendNote: null };
  const v = costVerdict(health);
  const sales = num(t.sales), orders = num(t.orders), adSpend = num(t.spend);
  const flat = okNum(answer.margin_pct) ? +answer.margin_pct : null;
  let state = 'ok', stateNote = null;
  if (v.held) { state = 'held'; stateNote = v.reason || (v.id === 'none' ? 'No cost data to read yet' : 'The cost numbers failed their check'); }
  /* storeRead turned sales into the online store only. The worker scales each day's costs to the online store's
     share of sales (web_costs 'scaled'); a read without that keeps every channel's costs, so it is held. */
  else if (answer.scope && answer.scope.webOnly && answer.web_costs !== 'scaled') { state = 'held'; stateNote = 'Costs cover every sales channel and store sales here are the online store only'; }
  else if (!okNum(t.gross_profit)) { state = 'no_costs'; stateNote = 'No product costs to read yet'; }
  const held = state !== 'ok';
  const gross = held ? null : num(t.gross_profit);
  const cm = held ? null : okNum(t.cm) ? +t.cm : gross != null && adSpend != null ? r2(gross - adSpend) : null;
  const fx = answer.fixed && typeof answer.fixed === 'object' ? answer.fixed : null;
  const fixed = held || !fx || !okNum(fx.total) ? null : +fx.total;
  const net = cm != null && fixed != null && fixed > 0 ? r2(cm - fixed) : null;
  const costs = [];
  if (!held) {
    if (flat != null) costs.push({ id: 'flat', label: `Product, delivery and fees (flat ${Math.round(flat * 100)}%)`, value: sales != null && gross != null ? r2(sales - gross) : null, flat: true });
    else {
      for (const [k, label] of COST_ROWS) if (okNum(t[k]) && +t[k] !== 0) costs.push({ id: k, label, value: +t[k] });
      const named = costs.reduce((a, c) => a + c.value, 0);
      const rest = sales != null && gross != null ? r2(sales - gross - named) : null;
      if (rest != null && Math.abs(rest) > 0.5) costs.push({ id: 'other', label: 'Other costs', value: rest });
    }
  } else for (const [k, label] of COST_ROWS) costs.push({ id: k, label, value: null });
  const gap = spendGap({ store: adSpend, platforms: mval(spend) });
  const row = (id, label, value, kind, extra = {}) => ({ id, label, value, kind, pct: div(value, sales), perOrder: div(value, orders), ...extra });
  const rows = [
    row('sales', 'Store sales', sales, 'total'),
    ...costs.map(c => row(c.id, c.label, c.value, 'cost', c.flat ? { flat: true } : {})),
    row('gross_profit', 'Gross profit', gross, 'sub'),
    row('spend', 'Ad spend', adSpend, 'cost', gap && gap.show ? { note: gap.note } : {}),
    row('cm', 'Profit after ads', cm, 'sub'),
    row('fixed', 'Fixed costs', fixed, 'cost', fixed == null && !held ? { note: 'No fixed costs set' } : {}),
    row('net', 'Net profit', net, 'sub', net == null && !held ? { note: 'Add fixed costs to see net profit' } : {}),
  ];
  const costSum = costs.reduce((a, c) => a + (c.value || 0), 0);
  const addsUp = !held && sales != null && gross != null && near(sales - costSum, gross) && cm != null && adSpend != null && near(gross - adSpend, cm) && (net == null || near(cm - fixed, net));
  const fixedItems = fx && Array.isArray(fx.items) ? fx.items : [];
  /* costs flagged "Marketing cost" (agency, creative, tools, creator retainers): still fixed costs for Net profit, and
     the extra bottom of Fully loaded MER. A read whose items carry no flag (an older worker) says null, never $0. */
  const flagged = fixedItems.some(i => i && 'marketing' in i);
  const marketing = held ? null : flagged ? r2(fixedItems.filter(i => i && i.marketing).reduce((t, i) => t + (num(i.amount) || 0), 0)) : fixedItems.length ? null : fx ? 0 : null;
  return { ...base, state, stateNote, verdict: v, rows, flat,
    totals: { sales, orders, gross, spend: adSpend, cm, fixed, net, marketing, poas: gross != null && adSpend > 0 ? r2(gross / adSpend) : null, fixedItems, adItems: fx && Array.isArray(fx.ad_items) ? fx.ad_items : [] },
    addsUp, spendNote: gap && gap.show ? gap.note : null };
}

/** profitByDayFrom(rows, { held, win, asOf }): Profit after ads by day (gross profit minus ad spend); the days sum to
    Profit after ads. -> { state, series: [{ date, value }], total, lossDays, source, window, asOf } */
export function profitByDayFrom(rows, ctx = {}) {
  const base = { source: src('triple_whale', 'Gross profit minus ad spend, by day'), window: ctx.win || null, asOf: isoOf(ctx.asOf) };
  if (ctx.held) return { ...base, state: 'held', stateNote: ctx.stateNote || 'Held back until the costs pass their check', series: null, total: null, lossDays: null };
  const series = (Array.isArray(rows) ? rows : []).filter(r => r && r.date).map(r => ({ date: r.date, value: okNum(r.gross_profit) && okNum(r.spend) ? r2(+r.gross_profit - +r.spend) : null }));
  const vals = series.map(p => p.value).filter(v => v != null);
  return { ...base, state: vals.length ? 'ok' : 'pending', stateNote: vals.length ? null : 'No costs by day yet', series,
    total: vals.length ? r2(vals.reduce((a, b) => a + b, 0)) : null, lossDays: vals.filter(v => v < 0).length, days: vals.length };
}

/** netProfitFrom({ now, then, cw }, { brand, win }): the v7 Home Net profit tile as one Metric, from the same
    statements Plan > Profit draws (pages/plan/reads.js profitFor: now and then are { statement, days }).
    mode, so the tile is never blank:
      'net'       fixed costs set: Net profit (Profit after ads minus fixed costs)
      'after_ads' no fixed costs: Profit after ads, said "Before fixed costs" on the tile
      'no_cogs'   no product cost read (no gross profit, or no product cost line with no flat margin): value null, the
                  tile says what is missing instead of a number that leaves product cost out
      'held'      the cost check failed (Plan holds every profit figure back); 'error' the store read did not answer
    series: Profit after ads by day, less the fixed costs spread evenly over the days, so the days add up to the value.
    The compare reads the same line in the compare window (net with net, after ads with after ads); its change is only
    worked out against a profit above $0 (Plan > Profit's rule: a percent change from a loss reads backwards). */
export function netProfitFrom({ now = null, then = null, cw = null } = {}, ctx = {}) {
  const S = now && now.statement, T = S && S.totals;
  const win = ctx.win || (S && S.window) || null;
  const lineOf = (st, mode) => (st && st.state === 'ok' && st.totals ? (mode === 'net' ? st.totals.net : st.totals.cm) : null);
  /* profitStatementFrom lists a cost row only when it is not $0, so no 'cogs' row with no flat margin = no product cost */
  const noCogs = st => st.state === 'no_costs' || (st.state === 'ok' && st.flat == null && num(st.totals.sales) > 0 && !(st.rows || []).some(r => r.id === 'cogs' && okNum(r.value) && +r.value > 0));
  let mode, state = 'ok', stateNote = null;
  if (!S || S.state === 'error') { mode = 'error'; state = 'error'; stateNote = (S && S.stateNote) || 'The store read did not answer'; }
  else if (S.state === 'held') { mode = 'held'; state = 'error'; stateNote = S.stateNote; }
  else if (noCogs(S)) { mode = 'no_cogs'; stateNote = 'No product costs to read yet'; }
  else mode = T.net != null ? 'net' : 'after_ads';
  const def = PROFIT_CATALOG[mode === 'after_ads' ? 'profit_after_ads' : 'net_profit'];
  const raw = mode === 'net' || mode === 'after_ads' ? lineOf(S, mode) : null;
  const value = okNum(raw) ? +raw : null;
  const seriesOf = x => {
    const s = x && x.days && Array.isArray(x.days.series) ? x.days.series : null;
    if (!s || !s.length || value == null) return null;
    const t = x.statement && x.statement.totals;
    const n = s.filter(p => okNum(p.value)).length;
    /* fixed costs spread over the days that have a number, so the line adds up to the value */
    const perDay = mode === 'net' && t && okNum(t.fixed) && n > 0 ? +t.fixed / n : 0;
    return s.map(p => ({ date: p.date, value: okNum(p.value) ? r2(+p.value - perDay) : null }));
  };
  const prev = cw && value != null && then ? lineOf(then.statement, mode) : null;
  const compare = cw ? { kind: cw.kind || null, window: cw, value: okNum(prev) ? +prev : null, delta: okNum(prev) ? r2(value - prev) : null,
    deltaPct: okNum(prev) && +prev > 0 ? (value - prev) / prev : null, better: okNum(prev) && value !== +prev ? value > +prev : null } : null;
  return { key: 'net_profit', label: 'Net profit', mode, value, format: 'money', currency: cur(ctx.brand || {}),
    poas: mode === 'net' || mode === 'after_ads' ? poasFrom(T) : null,
    source: (S && S.costSource) || src('triple_whale', 'Costs: Triple Whale cost settings and the brand cost rules'), window: win, asOf: (S && S.asOf) || null,
    state: state === 'ok' && mode !== 'no_cogs' && value == null ? 'pending' : state, stateNote,
    compare, series: seriesOf(now), compareSeries: cw && then ? seriesOf(then) : null,
    fixed: T && okNum(T.fixed) ? +T.fixed : null, sales: T ? T.sales : null,
    definition: { text: def.definition, formula: def.formula }, defKey: def.key };
}

/** poasFrom(totals): POAS, profit on ad spend = Gross profit / Ad spend (Triple Whale's definition; gross profit is
    after product, delivery, handling and payment fees). Break-even is always 1.00: above it the ads paid for
    themselves. Shown as the second line under Profit after ads, never its own tile (Cole 2026-12-07).
    -> { value, breakEven: 1, text } ; value null on no gross profit read or no ad spend. */
export function poasFrom(totals) {
  const g = totals ? num(totals.gross != null ? totals.gross : totals.gross_profit) : null, sp = totals ? num(totals.spend) : null;
  const value = g != null && sp != null && sp > 0 ? r2(g / sp) : null;
  return { key: 'poas', label: 'POAS', value, breakEven: 1, format: 'ratio',
    text: value == null ? null : `POAS ${value.toFixed(2)} (break-even 1.00)`,
    definition: { text: 'Gross profit for each dollar of ad spend. Above 1.00 the ads paid for themselves.', formula: 'Gross profit / Ad spend' } };
}

/** A window that reads as a month: from the 1st, to a day in the same month (month to date, or the whole month).
    Fully loaded MER is a monthly number only (costs land when an invoice lands, so a day or a week is noise). */
export const isMonthWindow = win => !!(win && /^\d{4}-\d{2}-01$/.test(win.from || '') && String(win.to || '').slice(0, 7) === String(win.from).slice(0, 7));

/** fullyLoadedMerFrom(totals, { win }): Fully loaded MER = Store sales / (Ad spend + costs flagged "Marketing cost":
    agency fee, creative, tools, creator retainers). Monthly only (isMonthWindow), never daily (Cole 2026-12-07).
    -> { value, state, stateNote, parts: { sales, spend, marketing } } */
export function fullyLoadedMerFrom(totals, ctx = {}) {
  const base = { key: 'fully_loaded_mer', label: 'Fully loaded MER', format: 'ratio', window: ctx.win || null,
    definition: { text: 'Store sales for each dollar of ad spend plus the other marketing costs (agency, creative, tools, creator retainers). Read by the month.', formula: 'Store sales / (Ad spend + Marketing costs)' } };
  if (ctx.win && !isMonthWindow(ctx.win)) return { ...base, value: null, state: 'monthly_only', stateNote: 'Read by the month only' };
  const sales = totals ? num(totals.sales) : null, spend = totals ? num(totals.spend) : null, mk = totals ? num(totals.marketing) : null;
  if (mk == null) return { ...base, value: null, state: 'pending', stateNote: 'Marketing costs are not read for these dates', parts: { sales, spend, marketing: null } };
  /* ad spend not read = no Fully loaded MER (never read as $0 of ads) */
  if (spend == null) return { ...base, value: null, state: 'pending', stateNote: 'Ad spend is not read for these dates', parts: { sales, spend: null, marketing: mk } };
  const bottom = spend + mk;
  const value = sales != null && bottom > 0 ? r2(sales / bottom) : null;
  return { ...base, value, state: value == null ? 'pending' : 'ok', stateNote: value == null ? 'No ad spend or marketing costs for these dates' : mk > 0 ? null : 'No marketing costs set, so this equals Store MER', parts: { sales, spend, marketing: mk } };
}

/** breakEvenMerFrom(totals, ctx): the Store MER where ad spend eats all of gross profit, from this range's costs:
    store sales over gross profit. null on no gross profit. */
export function breakEvenMerFrom(totals, ctx = {}) {
  const sales = totals ? num(totals.sales) : null, gross = totals ? num(totals.gross != null ? totals.gross : totals.gross_profit) : null;
  const value = gross != null && gross > 0 ? div(sales, gross) : null;
  return { key: 'break_even_mer', label: 'Break-even MER', value: value == null ? null : r2(value), format: 'ratio', note: "From this range's costs",
    definition: { text: 'The Store MER where ad spend takes all of the gross profit.', formula: 'Store sales / Gross profit' },
    state: value == null ? 'pending' : 'ok', stateNote: value == null ? 'No gross profit in this range' : null, source: src('app', "Store sales over gross profit, this range's costs"), window: ctx.win || null, asOf: isoOf(ctx.asOf) };
}

/** firstOrderEmailShare(customersAnswer): the share of first orders whose last click was email or SMS, from the
    Customers read's order history (journey.sources.first, Triple Whale last platform click, grouped the way Customers
    groups them). New customer MER counts these orders (Cole 2026-12-07, the industry definition): this is only the
    note under it. -> { share, orders, text } or null when the read has no source split or under 10 first orders
    (too few to say). */
export function firstOrderEmailShare(answer) {
  const j = answer && (answer.journey || answer);
  const first = j && j.sources && Array.isArray(j.sources.first) ? j.sources.first : null;
  if (!first || !first.length) return null;
  const n = first.reduce((t, r) => t + (num(r.orders) || 0), 0);
  if (!(n >= 10)) return null;
  const em = first.filter(r => r && r.source === 'email').reduce((t, r) => t + (num(r.orders) || 0), 0);
  const share = em / n, p = Math.round(share * 100);
  return { share, orders: n, text: (p === 0 && em > 0 ? 'Under 1%' : p + '%') + ' of first orders came from email or SMS' };
}

/** firstOrderProfitFrom(customersAnswer, ctx): one first order, dollar by dollar, from /api/customers headline:
    new customer AOV, minus product, delivery and fees (AOV x (1 - margin)), minus cost per new customer.
    -> { state, rows: [{ label, value, kind }], left, aov, cac, margin, thin, source, window, asOf } */
export function firstOrderProfitFrom(answer, ctx = {}) {
  const hd = answer && answer.headline;
  const w = answer && answer.window ? { from: answer.window.from, to: answer.window.to, days: answer.window.days } : ctx.win || null;
  const base = { source: src('triple_whale', 'New and returning split, store costs'), window: w, asOf: isoOf(ctx.asOf) };
  const aov = hd ? num(hd.new_aov) : null, margin = hd ? num(hd.margin) : null, cac = hd ? num(hd.cac) : null;
  if (ctx.held) return { ...base, state: 'held', stateNote: ctx.stateNote || 'Held back until the costs pass their check', rows: null, left: null, aov, cac, margin: null, thin: null };
  if (aov == null || !(aov > 0) || margin == null || cac == null) {
    return { ...base, state: answer ? 'pending' : 'error', stateNote: !answer ? 'The customer read did not answer' : aov == null || !(aov > 0) ? 'No new customer orders in the window' : margin == null ? 'No margin to read yet' : 'No cost per new customer yet', rows: null, left: null, aov, cac, margin, thin: hd ? !!hd.thin : null };
  }
  const costs = r2(aov * (1 - margin)), left = r2(aov * margin - cac);
  return { ...base, state: 'ok', stateNote: null, aov: r2(aov), cac: r2(cac), margin, left, thin: !!hd.thin,
    rows: [{ label: 'First order', value: r2(aov), kind: 'total' }, { label: 'Product, delivery and fees', value: -costs }, { label: 'Cost per new customer', value: -r2(cac) }, { label: 'Left on the first order', value: left, kind: 'total' }] };
}

/** eventResults(brand, event, { now }): the store over an event's dates, clipped to yesterday (today is not over).
    -> { state: 'ok' | 'not_started' | 'error', window, clipped, sales, spend, mer, source, asOf } (Metrics) */
export async function eventResults(brand, event, { now = Date.now() } = {}) {
  const b = full(brand);
  const tz = (b && b !== 'all' && b.tz) || DEFAULT_TZ;
  const yest = addDays(localDate(tz, now), -1);
  const from = event && event.start, end = event && (event.end || event.start);
  if (!from || from > yest) return { state: 'not_started', window: null, clipped: false, sales: null, spend: null, mer: null, source: src('shopify'), asOf: null };
  const to = end > yest ? yest : end;
  const win = windowFor(b, { preset: 'custom', from, to }, now);
  const O = { compare: 'none', series: false, breakdown: false, goal: false };
  const [sales, spend, mer] = await Promise.all([storeSales(b, win, O), adSpend(b, win, O), storeMer(b, win, O)]);
  const bad = [sales, spend].find(m => m.state === 'error');
  return { state: bad ? 'error' : 'ok', stateNote: bad ? bad.stateNote : null, window: win, clipped: to !== end, sales, spend, mer, source: sales.source, asOf: [sales.asOf, spend.asOf].filter(Boolean).sort()[0] || null };
}

/* ---------- grain, break-even, all brands MER (batch 1b foundation) ---------- */
export { grainFor, compareRange, stepUnit, stepPoint, bucketStart, bucketize, bucketRatio, bucketLabel, bucketTick, grainLabel, rangeDays, GRAINS } from './kit/grain.js';
/** breakEven(brand, measure, { win }): the break-even mark for a chart or bullet. store_mer = computed from the
    window's costs (Store sales / Gross profit, breakEvenMerFrom; holdLine = the sale plan's hold line);
    new_customer_mer = be_new on the War Room row. -> Goal (value null, 'No break-even set'). */
export const breakEven = (brand, measure = 'store_mer', o = {}) => breakEvenFor(brand, measure, o);

/** allBrandsMer(): the strip under the top bar for agency and team logins. ONE read (ah /api/standing, the War Room's
    stored check-in for every brand): today's store MER so far against the brand's KPI. Hands-off brands are kept and
    marked. -> { state: 'ok'|'error'|'empty', at, rows: [{ id, name, mer, goal, status, sales, spend, watch }] } */
export async function allBrandsMer() {
  const r = await load('/api/standing', 'ah', { maxAge: 2 * 60e3 });
  if (r.error) return { state: 'error', at: null, rows: [], error: r.error };
  const S = (r.data && r.data.standing) || {};
  const rows = (S.brands || []).map(b => {
    const t = b.today || {};
    const sales = num(t.sales), spend = num(t.spend);
    const mer = num(t.mer) ?? (sales != null && spend > 0 ? sales / spend : null);
    const g = num(b.kpi);
    return { id: b.act_id, name: b.name, mer, goal: g, breakEven: num(b.hold), sales, spend, watch: !!b.watch,
      status: mer == null || g == null ? null : mer >= g ? 'met' : 'under' };
  });
  return { state: rows.length ? 'ok' : 'empty', at: S.at || null, asOf: r.asOf, rows };
}

/** storeMerAll(win): the top bar's Store MER strip (Dec 7, review of #557). TWO reads for every brand, never one per brand:
    /api/overview for the window (each brand's store sales and all ad spend, the All brands page's own read; D1 rows and
    no Google Ads call) and ah /api/brands for each brand's goal (target_roas, Brand settings). Both are held 5 minutes
    (no 60 second re-read on a Today window); a newer answer behind still fires lx:fresh. Sales are the online store when
    the answer carries the split (webSales), else every channel Triple Whale counts, and each row says which (scope).
    -> { state: 'ok'|'error'|'empty', rows: [{ id, name, mer, goal, sales, spend, scope, note }], error } */
export async function storeMerAll(win, opts = {}) {
  const [o, br] = await Promise.all([
    load(`/api/overview?from=${win.from}&to=${win.to}&cmp=prev`, 'profit', { maxAge: 5 * 60e3, fresh: opts.fresh }),
    load('/api/brands', 'ah', { maxAge: 5 * 60e3 }).catch(() => ({ data: null })),
  ]);
  if (opts.cancelled && opts.cancelled()) return null;
  if (!o.data) return { state: 'error', rows: [], error: o.error || 'Store MER could not be read' };
  /* each brand's Store MER goal, the same order goalFor takes outside a sale: the month plan's own MER goal for the
     window's month (goals_json[month].amer), else the brand goal (target_roas) */
  const ym = String(win.to || '').slice(0, 7);
  const goals = Object.fromEntries((((br && br.data) || {}).brands || []).map(b => [b.id, merGoalForMonth(b.goals_json, ym) || num(b.target_roas)]));
  const rows = (o.data.accounts || []).map(a => {
    const w = a.window || {};
    const web = webSales(w);
    const sales = web != null ? web : num(w.sales), spend = num(w.spend);
    const g = goals[a.act_id];
    const mer = sales != null && spend > 0 ? sales / spend : null;
    const note = mer != null ? null : spend === 0 ? 'No ad spend in these dates' : sales == null ? 'Store sales not read for these dates' : 'Ad spend not read for these dates';
    return { id: a.act_id, name: a.name, mer, goal: g > 0 ? g : null, sales, spend, scope: web != null ? 'web' : 'all', note };
  });
  return { state: rows.length ? 'ok' : 'empty', rows, asOf: o.asOf || null };
}

/* Meta's raw status words read as the app's words ("ACTIVE -> PAUSED" is "On -> Off") */
const STATUS_WORD = { ACTIVE: 'On', PAUSED: 'Off', ARCHIVED: 'Archived', DELETED: 'Deleted', PENDING_REVIEW: 'In review', DISAPPROVED: 'Rejected', IN_PROCESS: 'Processing', PENDING_PROCESS: 'Processing', CAMPAIGN_PAUSED: 'Campaign off', ADSET_PAUSED: 'Ad set off' };
export const plainStatus = t => String(t).replace(/\b(ACTIVE|PAUSED|ARCHIVED|DELETED|PENDING_REVIEW|DISAPPROVED|IN_PROCESS|PENDING_PROCESS|CAMPAIGN_PAUSED|ADSET_PAUSED)\b/g, w => STATUS_WORD[w]);

/* ======================= Ads > All channels (v7, 2026-12-02) =======================
   One row per source, paid and unpaid, like Triple Whale's Attribution > All channels. Two reads:
     /api/hub/paid?platform=all   the paid rows: each platform's own spend, impressions, clicks, purchases and sales
                                  (platform_*), and the credited purchases and sales on the picked model
     /api/hub/sources             the unpaid rows: orders with no paid ad touch under last platform click, by the order's
                                  own source (Klaviyo, Attentive, Shop app, organic...), Triple Whale's order totals
   Spend, CPM and CPC come from the platforms; purchases, sales, ROAS, CPA and AOV in the credited columns follow the
   picked model. A cell that cannot be read is null with a why (the page shows a dash and the why on hover).
   channelRowsFrom is pure (tests/channels.mjs); allChannels does the reads. */
export const CHANNEL_INFO = {
  meta: { label: 'Meta', logo: 'meta', tab: 'meta' },
  google: { label: 'Google Ads', logo: 'google', tab: 'google' },
  tiktok: { label: 'TikTok', logo: 'tiktok', tab: 'tiktok' },
  pinterest: { label: 'Pinterest', logo: 'pinterest', tab: null },
  snapchat: { label: 'Snapchat', logo: 'snapchat', tab: null, ads: true },
  youtube: { label: 'YouTube', logo: 'youtube', ads: true },
  bing: { label: 'Microsoft Ads', logo: null, ads: true },
  microsoft: { label: 'Microsoft Ads', logo: null, ads: true },
  reddit: { label: 'Reddit', logo: null, ads: true },
  applovin: { label: 'AppLovin', logo: null, ads: true },
  amazon: { label: 'Amazon ads', logo: 'amazon', tab: 'amazon' },
  klaviyo: { label: 'Klaviyo', logo: 'klaviyo', page: 'email' },
  attentive: { label: 'Attentive', logo: 'attentive', page: 'email' },
  postscript: { label: 'Postscript', logo: null, page: 'email' },
  shop_app: { label: 'Shop app', logo: null },
  postpilot: { label: 'PostPilot', logo: null },
  other_app: { label: 'Other app', logo: null },
  copytopasteboard: { label: 'Copied link', logo: null },
  redo: { label: 'Redo', logo: null },
  influencers: { label: 'Influencers', logo: null },
  other_ads: { label: 'Other ads', logo: null, ads: true },
  /* audit 2026-12-06 finding 25: Home's name for the same bucket (sourceRows' remainder), never Triple Whale's "Excluded" */
  organic: { label: 'Direct, organic and not credited', logo: null },
};
/* A Shopify app's untemplated source name ('{{Site Source Name}}', live on Lucky 2026-12-02) is "Other app". The worker
   sends 'other_app' already (unpaid.js sourceKey); this keeps an older answer from printing the braces. */
const ORGANIC_WORDS = ['organic_and_social', 'excluded', 'direct', 'non-attributed', 'non_attributed', 'not-attributed', 'not_attributed', 'none', '(direct)'];
/* Triple Whale's words for no nameable source (Excluded, direct, organic_and_social, non-attributed) are ONE row, so All
   channels never shows a bare "Excluded" (audit 2026-12-06 finding 25; the Orders tab already folded them). */
const unpaidKey = s => { const k = String(s || 'organic').toLowerCase(); return /\{\{|\}\}/.test(k) ? 'other_app' : k === 'shop' ? 'shop_app' : ORGANIC_WORDS.includes(k) ? 'organic' : k; };
const titleWord = s => String(s || '').replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
/** The words behind a dash, one per reason. */
export const CHANNEL_WHY = {
  noSpend: 'Not an ad channel: no spend',
  noDelivery: 'Not in this read yet: the worker update that sends impressions, clicks and the platform count is not live',
  noPlatformCount: 'No platform count for this source',
  klaviyoCount: 'Klaviyo’s own order count is not read here; its own sales are',
  amazonOwn: 'Triple Whale does not credit Amazon ads; the sales are Amazon’s own number',
  pinterestCredit: 'Pinterest’s results are not read yet, only its spend',
  twOnly: 'No platform count: this platform is read through Triple Whale only, so the count is Triple Whale’s',
  twDelivery: 'Triple Whale sends no impressions or clicks for this platform',
  lastClickOnly: 'Unpaid sources are read on Last click only (one source is kept per order)',
  pending: 'Triple Whale’s credit lands overnight',
  sourcesDown: 'The unpaid sources read did not answer',
  none: 'Nothing to divide by',
  adsNoSpend: 'An ad platform whose spend is not read here: Triple Whale orders only',
  paidTotal: 'Paid ads total: the paid rows only (their Triple Whale sales and purchases over their spend). Email, SMS and organic have no spend',
};

/** The All channels rows and total. all: the brand row of /api/hub/paid?platform=all ({ rows, paid }) or null.
    sources: the /api/hub/sources answer or null; sourcesError: why it is null. send: the model's send value.
    -> { rows: [{ id, label, logo, kind, tab, page, spend, impressions, clicks, cpm, cpc, platformPurchases,
         twPurchases, platformSales, twSales, roas, cpa, aov, why: { column: text } }], total, notes, pending, lastClick } */
export function channelRowsFrom({ all = null, sources = null, sourcesError = null, send = 'lastPlatformClick' } = {}) {
  const pending = !!(all && all.paid && all.paid.attr_pending);
  const lastClick = send === 'lastPlatformClick';
  const out = [];
  const row = (id, kind, x) => {
    const info = CHANNEL_INFO[id] || { label: titleWord(id), logo: null };
    return { id, label: info.label, logo: info.logo || null, kind, tab: info.tab || null, page: info.page || null,
      spend: null, impressions: null, clicks: null, platformPurchases: null, twPurchases: null, platformSales: null, twSales: null, why: {}, ...x };
  };
  let email = null;
  for (const r of (all && all.rows) || []) {
    if (!r || r.id === 'rest') continue;
    if (r.id === 'email') { email = r; continue; }
    const delivery = 'impressions' in r || 'clicks' in r;
    const x = row(r.id, 'paid', { spend: num(r.spend), impressions: num(r.impressions), clicks: num(r.clicks),
      platformPurchases: num(r.platform_purchases), platformSales: num(r.platform_revenue), twPurchases: num(r.purchases), twSales: num(r.revenue) });
    if (!delivery) { x.why.cpm = x.why.cpc = CHANNEL_WHY.noDelivery; if (r.platform_purchases === undefined) x.why.platformPurchases = CHANNEL_WHY.noDelivery; }
    if (r.id === 'amazon') {
      x.platformSales = num(r.revenue); x.twSales = null; x.twPurchases = null;
      x.why.twSales = x.why.twPurchases = x.why.platformPurchases = CHANNEL_WHY.amazonOwn; x.why.cpm = x.why.cpc = 'Amazon’s delivery is not read here';
    }
    if (r.count_source === 'tw') {
      /* Pinterest and Snapchat (2026-12-02): spend, impressions and clicks as Triple Whale carries them, Triple Whale's credit */
      x.countSource = 'tw'; x.platformPurchases = null; x.platformSales = null; x.why.platformPurchases = x.why.platformSales = CHANNEL_WHY.twOnly;
      if (r.impressions == null) { x.impressions = null; x.why.cpm = CHANNEL_WHY.twDelivery; }
      if (r.clicks == null) { x.clicks = null; x.why.cpc = CHANNEL_WHY.twDelivery; }
      if (r.revenue == null) { x.twSales = x.twPurchases = null; x.why.twSales = x.why.twPurchases = CHANNEL_WHY.pinterestCredit; }
    } else if (r.id === 'pinterest') { x.why.twSales = x.why.twPurchases = x.why.platformSales = x.why.platformPurchases = CHANNEL_WHY.pinterestCredit; x.why.cpm = x.why.cpc = 'Pinterest’s delivery is not read here'; }
    if (pending && ['meta', 'google', 'tiktok', 'pinterest', 'snapchat'].includes(r.id) && !(x.countSource && x.why.twSales)) { x.twSales = x.twPurchases = null; x.why.twSales = x.why.twPurchases = CHANNEL_WHY.pending; }
    out.push(x);
  }
  /* the unpaid rows: Triple Whale's last platform click orders with no paid ad touch */
  const list = sources && Array.isArray(sources.sources) ? sources.sources : null;
  const unpaid = new Map();
  if (list) for (const s of list) {
    const id = unpaidKey(s.source);
    const prev = unpaid.get(id);
    unpaid.set(id, { orders: (prev ? prev.orders : 0) + (num(s.orders) || 0), revenue: r2((prev ? prev.revenue : 0) + (num(s.revenue) || 0)) });
  }
  /* Klaviyo's own sales (hub/paid's email row) sit beside Triple Whale's on the Klaviyo row */
  if (email && num(email.revenue) != null && !unpaid.has('klaviyo')) unpaid.set('klaviyo', null);
  for (const [id, v] of unpaid) {
    const x = row(id, 'unpaid', {});
    x.why.spend = x.why.cpm = x.why.cpc = (CHANNEL_INFO[id] || {}).ads ? CHANNEL_WHY.adsNoSpend : CHANNEL_WHY.noSpend;
    x.why.platformPurchases = id === 'klaviyo' ? CHANNEL_WHY.klaviyoCount : CHANNEL_WHY.noPlatformCount;
    if (id === 'klaviyo' && email && num(email.revenue) != null) x.platformSales = num(email.revenue); else x.why.platformSales = CHANNEL_WHY.noPlatformCount;
    if (!lastClick) x.why.twPurchases = x.why.twSales = CHANNEL_WHY.lastClickOnly;
    else if (v) { x.twPurchases = v.orders; x.twSales = v.revenue; }
    else x.why.twPurchases = x.why.twSales = list ? 'No orders from this source without a paid ad touch' : CHANNEL_WHY.sourcesDown + (sourcesError ? ': ' + sourcesError : '');
    out.push(x);
  }
  if (!list && !out.some(r => r.id === 'organic')) {
    const x = row('organic', 'unpaid', { label: 'Email, SMS, organic and direct' });
    x.why.spend = x.why.cpm = x.why.cpc = CHANNEL_WHY.noSpend;
    x.why.platformPurchases = x.why.platformSales = CHANNEL_WHY.noPlatformCount;
    x.why.twPurchases = x.why.twSales = CHANNEL_WHY.sourcesDown + (sourcesError ? ': ' + sourcesError : '');
    out.push(x);
  }
  for (const x of out) {
    x.cpm = x.why.cpm ? null : div(x.spend * 1000, x.impressions);
    x.cpc = x.why.cpc ? null : div(x.spend, x.clicks);
    x.roas = x.spend > 0 ? div(x.twSales, x.spend) : null;
    x.cpa = x.spend > 0 ? div(x.spend, x.twPurchases) : null;
    x.aov = div(x.twSales, x.twPurchases);
    if (x.kind === 'unpaid') x.why.roas = x.why.cpa = x.why.spend;
    for (const k of ['cpm', 'cpc', 'roas', 'cpa', 'aov']) if (x[k] == null && !x.why[k]) x.why[k] = x.why.twSales && k !== 'cpm' && k !== 'cpc' ? x.why.twSales : CHANNEL_WHY.none;
  }
  /* paid first by spend, then unpaid by credited sales, organic last */
  const rank = r => (r.kind === 'paid' ? 0 : r.id === 'organic' ? 2 : 1);
  out.sort((a, b) => rank(a) - rank(b) || (a.kind === 'paid' ? (b.spend || 0) - (a.spend || 0) : (b.twSales || 0) - (a.twSales || 0)));
  const add = (k, rows = out) => { const v = rows.map(r => r[k]).filter(okNum); return v.length ? r2(v.reduce((t, n) => t + +n, 0)) : null; };
  const dRows = out.filter(r => okNum(r.impressions) && okNum(r.spend) && !r.why.cpm), cRows = out.filter(r => okNum(r.clicks) && okNum(r.spend) && !r.why.cpc);
  const total = { id: 'total', label: 'Total', spend: add('spend'), impressions: add('impressions', dRows), clicks: add('clicks', cRows),
    platformPurchases: add('platformPurchases'), twPurchases: add('twPurchases'), platformSales: add('platformSales'), twSales: add('twSales') };
  total.cpm = div(add('spend', dRows) * 1000, total.impressions);
  total.cpc = div(add('spend', cRows), total.clicks);
  /* ROAS and CPA on the total are the PAID rows' only: unpaid sales and orders have no spend behind them */
  const paid = out.filter(r => r.kind === 'paid' && okNum(r.spend) && r.spend > 0);
  const pSpend = add('spend', paid), pSales = add('twSales', paid.filter(r => okNum(r.twSales))), pOrders = add('twPurchases', paid.filter(r => okNum(r.twPurchases)));
  const sSales = add('spend', paid.filter(r => okNum(r.twSales))), sOrders = add('spend', paid.filter(r => okNum(r.twPurchases)));
  total.roas = sSales > 0 ? div(pSales, sSales) : null;
  total.cpa = sOrders > 0 ? div(sOrders, pOrders) : null;
  total.paidSpend = pSpend;
  total.aov = div(total.twSales, total.twPurchases);
  total.why = { roas: CHANNEL_WHY.paidTotal, cpa: CHANNEL_WHY.paidTotal };
  const notes = ['An order credited to two ad platforms counts in each, as in Triple Whale, so the total can run over the store’s orders.'];
  return { rows: out, total, notes, pending, lastClick };
}

/** allChannels(brand, win, opts): the All channels table for one brand (opts.model: the picked model id). -> the
    channelRowsFrom answer plus { state, stateNote, asOf, window, currency, model: { id, label, send, logo }, cut } */
export async function allChannels(brand, win, opts = {}) {
  const b = full(brand);
  if (b === 'all') return { rows: [], total: null, notes: [], state: 'pending', stateNote: 'One brand at a time', window: win, model: null };
  win = winOf(b, win);
  const m = modelOf(opts.model || attribution());
  const send = m.send || 'lastPlatformClick';
  const [paid, srcs] = await Promise.all([
    load(`/api/hub/paid?platform=all&${qs(b, win)}&cmp=prev&model=${send}`, 'profit', { maxAge: age(win), fresh: opts.fresh }),
    load(`/api/hub/sources?${qs(b, win)}`, 'profit', { maxAge: age(win), fresh: opts.fresh }),
  ]);
  const all0 = paid.data && Array.isArray(paid.data.brands) ? paid.data.brands.find(x => !x.act_id || x.act_id === b.id) || null : null;
  const all = all0 ? { ...all0, rows: await samePlatformRows(b, win, send, all0.rows, opts) } : null;
  const srcOk = srcs.data && Array.isArray(srcs.data.sources) ? srcs.data : null;
  const sErr = srcOk ? null : srcs.error ? String(srcs.error.message || srcs.error) : 'no answer';
  const made = channelRowsFrom({ all, sources: srcOk, sourcesError: sErr, send });
  return { ...made, state: paid.error ? 'error' : all ? 'ok' : 'pending', stateNote: paid.error ? String(paid.error.message || paid.error) : null,
    window: win, currency: cur(b), asOf: [paid.asOf, srcOk ? srcs.asOf : null].filter(Boolean).map(t => new Date(t).toISOString()).sort()[0] || null,
    model: { id: m.id, label: modelLabel(m.id), send, logo: m.logo || null }, cut: srcOk && srcOk.cut ? srcOk.cut : null };
}

/* ONE SOURCE PER PLATFORM (2026-12-06): a paid row on All channels reads exactly what that platform's own tab reads,
   so the two pages never show two spends or two order counts for the same days. Spend = platformSpend (Google and
   TikTok: the platform's own read; Meta: the settled Meta row), sales and orders = that platform's hub/paid answer
   under the same model (the Google tab's ROAS and CPA). A read that does not answer leaves the row as hub/paid all
   sent it. The sample world showed the gap: hub-paid-all's rows scaled by the week factor while the Google tab summed
   its re-dated days ($4,693 vs $4,713, 173 vs 172 orders). */
const SAME_TAB = ['meta', 'google', 'tiktok'];
async function samePlatformRows(b, win, send, rows, opts = {}) {
  if (!Array.isArray(rows)) return rows;
  return Promise.all(rows.map(async r => {
    if (!r || !SAME_TAB.includes(r.id) || !has(b, r.id)) return r;
    const [sp, pr] = await Promise.all([
      platformSpend(b, r.id, win, { model: opts.model, compare: 'none', breakdown: false, series: false, fresh: opts.fresh }).catch(() => null),
      paidRow(b, r.id, win, send, { fresh: opts.fresh }).catch(() => null),
    ]);
    const o = { ...r };
    if (sp && sp.state !== 'error' && okNum(sp.value)) o.spend = sp.value;
    const c = pr && pr.row && pr.row.cur;
    if (c) for (const k of ['revenue', 'purchases', 'platform_revenue', 'platform_purchases']) if (okNum(c[k])) o[k] = num(c[k]);
    return o;
  }));
}

/** channelOrders(brand, win, source): one unpaid source's newest orders (date, total, new customer; no customer or order
    id), the All channels drill-in. -> { list, state, stateNote, asOf, cut } */
export async function channelOrders(brand, win, source) {
  const b = full(brand);
  win = winOf(b, win);
  const r = await load(`/api/hub/sources?${qs(b, win)}&source=${enc(source)}`, 'profit', { maxAge: age(win) });
  const list = r.data && Array.isArray(r.data.list) ? r.data.list.map(o => ({ date: o.date, total: num(o.total), new: o.new == null ? null : !!o.new })) : null;
  return { list: list || [], state: list ? 'ok' : r.error ? 'error' : 'pending', stateNote: r.error ? String(r.error.message || r.error) : null,
    asOf: r.asOf ? new Date(r.asOf).toISOString() : null, cut: (r.data && r.data.cut) || null };
}

/* ======================= Ads > Orders (v7, 2026-12-02) =======================
   Each order with its click path, like Triple Whale's Attribution > Live Orders and its order journey. Two reads:
     /api/hub/orders-paths   a page of the newest orders: number, day, time, total, new or returning, the channels each
                             touched (paid ad clicks first clicked first, the order's own unpaid source last), the credit
     /api/hub/order-path     one order: every touch oldest first, days before the order, campaign, ad set and ad names,
                             landing page, the touch that got the credit under the picked model, the order line
   Never a customer id, name or email: an order is its number and "New customer" or "Returning". Read only.
   orderRowsFrom, pathStepsFrom and sampleOrdersPage are pure (tests/orders.mjs). */
export const ORDER_FILTERS = ['meta', 'google', 'tiktok', 'snapchat', 'pinterest', 'klaviyo', 'attentive', 'shop_app', 'organic'];
/** A channel id as { id, label, logo }. */
/* Triple Whale's words for no nameable source are one channel on the Orders tab (orderpaths.js ORGANIC_KEYS) */
export function channelMeta(id) {
  const k = unpaidKey(id);
  const info = CHANNEL_INFO[k] || { label: titleWord(k), logo: null };
  return { id: k, label: k === 'google' ? 'Google' : info.label, logo: info.logo || null, paid: ['meta', 'google', 'tiktok', 'snapchat', 'pinterest', 'microsoft', 'bing', 'reddit', 'applovin', 'youtube', 'other_ads'].includes(k) };
}
const whoWord = v => (v == null ? null : v ? 'New customer' : 'Returning');
/** The order's number as Shopify shows it, or its Shopify order id when the store has not sent one. */
export const orderLabel = o => (o.name ? String(o.name) : 'Order ' + o.order_id);

/** The worker's page -> { orders: [{ id, label, hasNumber, date, time, total, products, who, channels, credited, clicks }], next }. */
export function orderRowsFrom(ans) {
  const list = ans && Array.isArray(ans.orders) ? ans.orders : [];
  return { orders: list.map(o => ({ id: String(o.order_id), label: orderLabel(o), hasNumber: !!o.name, date: o.date, time: o.time || null, total: num(o.total),
    products: num(o.products), who: whoWord(o.new), clicks: num(o.clicks) || 0,
    channels: (o.channels || []).map(channelMeta), credited: (o.credited || []).map(c => channelMeta(c).id) })), next: (ans && ans.next) || null };
}

/** The sample world: the fixture is every order of the week; filter, search and page it the way the worker does. */
export function sampleOrdersPage(ans, { channel = null, who = null, q = null, cursor = null, limit = 25 } = {}) {
  let list = (ans && ans.orders) || [];
  if (q) { const s = String(q).replace(/^#/, ''); list = list.filter(o => o.order_id === s || o.name === '#' + s || o.name === s); }
  if (channel) list = list.filter(o => (o.channels || []).includes(channel));
  if (who) list = list.filter(o => (who === 'new' ? o.new === true : o.new === false));
  if (cursor) { const [d, id] = String(cursor).split('~'); list = list.filter(o => o.date < d || (o.date === d && o.order_id < id)); }
  const page = list.slice(0, limit);
  return { ...ans, orders: page, next: list.length > limit ? `${page[page.length - 1].date}~${page[page.length - 1].order_id}` : null };
}

/** ordersPaths(brand, win, { model, channel, who, q, cursor, limit }): one page. -> { orders, next, state, stateNote, asOf, cut, model } */
export async function ordersPaths(brand, win, opts = {}) {
  const b = full(brand);
  if (b === 'all') return { orders: [], next: null, state: 'pending', stateNote: 'One brand at a time', model: null };
  win = winOf(b, win);
  const m = modelOf(opts.model || attribution());
  const send = m.send || 'lastPlatformClick';
  const ask = { channel: opts.channel || null, who: opts.who || null, q: opts.q ? String(opts.q).trim().replace(/^#/, '').slice(0, 40) : null, cursor: opts.cursor || null, limit: Math.min(50, opts.limit || 25) };
  const extra = Object.entries(ask).filter(([, v]) => v != null && v !== '').map(([k, v]) => `&${k}=${enc(v)}`).join('');
  const r = await load(`/api/hub/orders-paths?${qs(b, win)}&model=${send}${isSample() ? '' : extra}`, 'profit', { maxAge: age(win), fresh: opts.fresh });
  const data = r.data && !r.data.error ? (isSample() ? sampleOrdersPage(r.data, ask) : r.data) : null;
  const made = orderRowsFrom(data);
  return { ...made, state: data ? 'ok' : 'error', stateNote: data ? null : (r.data && r.data.error) || (r.error ? String(r.error.message || r.error) : 'no answer'),
    asOf: r.asOf ? new Date(r.asOf).toISOString() : null, cut: (data && data.cut) || null, window: win, currency: cur(b),
    model: { id: m.id, label: modelLabel(m.id), send, logo: m.logo || null } };
}

/** One order's steps for the page: { kind, channel: { id, label, logo }, when ("3 days before"), day, path: [campaign,
    ad set, ad], adId, landing, credited, share }, oldest first, the order's own source last. */
export function pathStepsFrom(ans) {
  const steps = ans && Array.isArray(ans.steps) ? ans.steps : [];
  const when = s => (s.kind === 'source' ? 'Last source before buying' : s.days_before == null ? null : s.days_before === 0 ? 'Same day' : s.days_before === 1 ? '1 day before' : s.days_before + ' days before');
  return steps.map(s => ({ kind: s.kind, channel: channelMeta(s.channel), when: when(s), day: s.day || null,
    path: [s.campaign, s.adset, s.ad].map(x => (x == null || x === '' ? null : String(x))), adId: s.ad_id || null, landing: s.landing || null,
    credited: !!s.credited, share: s.share == null ? null : num(s.share) }));
}

/** orderPath(brand, orderId, { model }): one order's click path. -> { order, steps, state, stateNote, model, note } */
export async function orderPath(brand, orderId, opts = {}) {
  const b = full(brand);
  const m = modelOf(opts.model || attribution());
  const send = m.send || 'lastPlatformClick';
  const r = await load(`/api/hub/order-path?act=${enc(b.id)}&order=${enc(orderId)}&model=${send}`, 'profit', { maxAge: 5 * 60e3 });
  let d = r.data && !r.data.error ? r.data : null;
  if (d && d._byOrder) d = d._byOrder[String(orderId)] || null;      // the sample world keeps every order in one file
  const o = d && d.order;
  return { order: o ? { id: String(o.order_id), label: orderLabel(o), hasNumber: !!o.name, date: o.date, time: o.time || null, total: num(o.total), currency: o.currency || cur(b),
      products: num(o.products), who: whoWord(o.new), landing: o.landing || null } : null,
    steps: pathStepsFrom(d), note: (d && d.note) || null, capped: !!(d && d.capped),
    state: o ? 'ok' : 'error', stateNote: o ? null : (r.data && r.data.error) || (r.error ? String(r.error.message || r.error) : 'No such order'),
    model: { id: m.id, label: modelLabel(m.id), send } };
}
