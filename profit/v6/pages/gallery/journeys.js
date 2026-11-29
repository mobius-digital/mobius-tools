/* #/gallery customer journey data. The real files are aggregated counts that live only in the preview's scratchpad
   and are served by the local preview proxy at <worker>/local/... . They are read ONLY when the page is served from
   localhost (a worker override is local only too) and the endpoint answers; anywhere else, or on any failure, the
   Northlake sample shapes in sample.js draw the same charts. Every read goes through data.js read() (GET only). */

import { read, isSample } from '../../data.js';
import * as S from './sample.js';

const NAMES = ['days_between', 'buy_next_product', 'buy_next_category', 'cohort_retention', 'ltv_curves', 'channel_overlap'];
const isLocal = () => typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname);

export function sampleJourney() {
  return { real: false, brand: S.SAMPLE_BRAND, key: 'sample', days_between: S.sampleDays(), buy_next_product: S.sampleBuyNextProduct(), buy_next_category: S.sampleBuyNextCategory(),
    cohort_retention: S.sampleCohorts(), ltv_curves: S.sampleLtv(), channel_overlap: S.sampleOverlap() };
}

/** [{ key, brand, real, ...six files }] : the local sets when the preview serves them, else one sample set. */
export async function loadJourneys() {
  if (isSample() || !isLocal()) return [sampleJourney()];
  try {
    const idx = await read('/local/index.json');
    const sets = (idx && idx.sets) || [];
    if (!sets.length) return [sampleJourney()];
    const out = await Promise.all(sets.map(async s => {
      const files = await Promise.all(NAMES.map(n => read(`/local/${encodeURIComponent(s.key)}/${n}.json`).catch(() => null)));
      const o = { real: true, key: s.key, brand: s.brand || s.key };
      NAMES.forEach((n, i) => { o[n] = files[i]; });
      const fill = sampleJourney();
      NAMES.forEach(n => { if (!o[n]) { o[n] = fill[n]; o['sample_' + n] = true; } });
      return o;
    }));
    return out;
  } catch { return [sampleJourney()]; }
}

/* ---------- transforms (the same for real and sample) ---------- */
const NO_NEXT = /^\(no /;
const short = s => (s.length > 18 ? s.slice(0, 17).trimEnd() + '.' : s);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = ym => MON[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);

/** The flow chart's columns and links from nodes + links. cols 2 or 3; withNoNext keeps the "(no 2nd order)" ends. */
export function flowOf(j, { cols = 3, withNoNext = false, thumbs = true } = {}) {
  const links = (j.links || []).filter(l => l.to.col <= cols && (withNoNext || !NO_NEXT.test(l.to.name)))
    .map(l => ({ from: l.from.col + ':' + l.from.name, to: l.to.col + ':' + l.to.name, value: +l.customers || 0 }));
  /* without the no-next ends, column 1 only counts customers who came back, so links out of a column 2 node can
     never be more than went in; keep a column 3 link only when its column 2 node is drawn */
  const val = new Map();
  links.forEach(l => { val.set(l.from, (val.get(l.from) || { i: 0, o: 0 })); val.set(l.to, (val.get(l.to) || { i: 0, o: 0 })); val.get(l.from).o += l.value; val.get(l.to).i += l.value; });
  const img = new Map((j.nodes || []).map(n => [n.col + ':' + n.name, n.image_url]));
  const columns = Array.from({ length: cols }, (_, c) => [...val.entries()].filter(([id]) => +id.split(':')[0] === c + 1)
    .map(([id, v]) => ({ id, label: short(id.slice(id.indexOf(':') + 1)), value: Math.max(v.i, v.o), thumb: thumbs ? img.get(id) || null : null }))
    .sort((a, b) => (NO_NEXT.test(a.label) - NO_NEXT.test(b.label)) || ((a.label === 'Other') - (b.label === 'Other')) || b.value - a.value));
  return { columns, links };
}

/** Bins for the days-to-next-order histogram in the page book's buckets (0-7, 8-30, 31-60, 61-90, 91-180, 181-365,
    365+), plus the step's median. The files count 8-14 and 15-30 apart; they are added up here. A one year window
    cannot hold a gap over 365 days, so 365+ reads 0 with a note saying why. */
export const BOOK_BINS = [[0, 7, '0-7'], [8, 30, '8-30'], [31, 60, '31-60'], [61, 90, '61-90'], [91, 180, '91-180'], [181, 365, '181-365'], [366, Infinity, '365+']];
export function binsOf(step) {
  const raw = (step.bins || []).map(b => { const t = String(b.bin); const [x, z] = t.endsWith('+') ? [+t.slice(0, -1) + 1, Infinity] : t.split('-').map(Number); return { from: x, to: z, count: +b.customers || 0 }; });
  const bins = BOOK_BINS.map(([from, to, label]) => ({ label, from, to, count: raw.filter(r => r.from >= from && r.to <= to).reduce((t, r) => t + r.count, 0) }));
  const last = bins[bins.length - 1];
  if (!raw.some(r => r.to === Infinity)) last.note = 'A one year window cannot hold a gap this long';
  return { bins, median: step.median_days, customers: step.customers };
}

/** Came back by day: for each day, the share of first-time customers OLD ENOUGH to reach it who placed a second
    order by then (the denominator changes per point). Uses came_back.points; day 365 comes from the year-old
    cohort and says so. An older file without came_back falls back to the running share of everyone (low). */
export function cameBack(j) {
  const C = j.came_back && j.came_back.points;
  if (C && C.length) return C.filter(p => p.eligible > 0).map(p => ({ days: p.days, value: p.came_back / p.eligible, n: p.eligible, k: p.came_back, note: p.cohort === 'year_old' ? 'First orders a year earlier (a different group)' : null }));
  const s = (j.steps || [])[0]; const base = (j.meta && j.meta.first_order_customers) || 0;
  if (!s || !base) return [];
  let run = 0;
  return s.bins.map(b => { run += b.customers; return { days: +String(b.bin).split('-')[1], value: run / base, n: base }; });
}

/** Heatmap rows for the cohort table: share who ordered again (pct) or cumulative money per customer (money). */
export function cohortRows(j, what = 'pct') {
  const C = j.cohorts || [];
  const last = C.length ? C[C.length - 1].cohort : null;
  const gap = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
  const maxM = Math.min(12, last ? gap(C[0].cohort, last) : 0);
  const rows = C.map(c => {
    const reach = last ? gap(c.cohort, last) : 0;
    const byM = new Map((c.months || []).map(m => [m.month, m]));
    let cum = null;
    const cells = Array.from({ length: maxM + 1 }, (_, m) => {
      if (m > reach) return null;
      const x = byM.get(m);
      if (what === 'pct') return x ? x.repeat_pct / 100 : 0;
      if (x && x.cum_revenue_per_customer != null) cum = x.cum_revenue_per_customer;
      return cum;
    });
    return { label: monthName(c.cohort), note: c.size.toLocaleString('en-US') + ' customers' + (c.partial ? ', partial' : ''), cost: c.cost_per_customer != null ? +c.cost_per_customer : null, cells };
  });
  return { rows, cols: Array.from({ length: maxM + 1 }, (_, m) => 'Month ' + m) };
}

/** multiLine series for LTV: by first product or by first channel (recent), or matured to 365 days. */
export function ltvSeries(j, by = 'product') {
  const L = j.ltv_curves || j;
  if (by === 'matured') {
    const M = (L.matured && L.matured.by_first_product) || [];
    return M.slice(0, 6).map((x, k) => ({ label: x.name === 'All' ? 'All first-time customers' : x.name, strong: x.name === 'All' || (k === 0 && !M.some(y => y.name === 'All')), points: x.points.map(p => ({ days: p.days, label: p.days + ' days', value: p.revenue_per_customer, n: p.eligible_customers != null ? p.eligible_customers : x.customers })) }));
  }
  const R = L.recent || {};
  const all = (R.all || []).map(x => ({ label: 'All first-time customers', strong: true, points: x.points.map(p => ({ days: p.days, label: p.days + ' days', value: p.revenue_per_customer, n: p.eligible_customers })) }));
  const list = by === 'channel' ? R.by_first_channel || [] : R.by_first_product || [];
  return [...all, ...list.slice(0, 5).map(x => ({ label: x.name, points: x.points.map(p => ({ days: p.days, label: p.days + ' days', value: p.revenue_per_customer, n: p.eligible_customers })) }))];
}

/* channel names in the journey files -> the app's source ids (one color and logo per source) */
export const CHANNEL_ID = { Meta: 'meta', Google: 'google', TikTok: 'tiktok', 'Email/SMS': 'email', Organic: 'direct', 'Organic/Direct': 'direct', Unknown: 'other' };
export const chainOf = path => path.map(p => ({ id: CHANNEL_ID[p] || 'other', label: p }));

/** Overlap: % of the ROW channel's orders that also touched the COLUMN channel (diagonal blank). */
export function overlapPct(j) {
  const C = j.channels || [], M = j.matrix || [];
  const keep = C.map((c, i) => i).filter(i => (M[i] || [])[i] > 0 && C[i] !== 'Unknown');
  return { labels: keep.map(i => C[i]), values: keep.map(i => keep.map(k => (M[i][i] ? M[i][k] / M[i][i] : null))), counts: keep.map(i => keep.map(k => M[i][k])) };
}

/** Orders with a touch in the window (top level in the sample, in meta in the real file). */
export const ordersOf = j => (j && (j.orders || (j.meta && j.meta.orders))) || null;

/** Claimed vs real for the two biggest paid channels: claim = each one's touched orders added up, real = the union. */
export function claimReal(j) {
  const C = j.channels || [], M = j.matrix || [];
  const iM = C.indexOf('Meta'), iG = C.indexOf('Google');
  if (iM < 0 || iG < 0) return null;
  const m = M[iM][iM], g = M[iG][iG], both = M[iM][iG];
  return { meta: m, google: g, both, real: m + g - both, store: ordersOf(j) };
}

/** Two-column flow of the top paths: first touch -> last touch (single-touch paths go to themselves). */
export function pathFlow(j) {
  const P = j.top_paths || [];
  const links = new Map();
  P.forEach(p => { const a = '1:' + p.path[0], b = '2:' + p.path[p.path.length - 1]; const k = a + '>' + b; links.set(k, { from: a, to: b, value: (links.get(k) ? links.get(k).value : 0) + p.orders }); });
  const L = [...links.values()];
  const col = c => { const m = new Map(); L.forEach(l => { const id = c === 1 ? l.from : l.to; m.set(id, (m.get(id) || 0) + l.value); }); return [...m.entries()].map(([id, value]) => ({ id, label: id.slice(2), value })).sort((a, b) => b.value - a.value); };
  return { columns: [col(1), col(2)], links: L };
}

/** Came back within 90 days, one column per first-order month (the last 14). Months under 90 days old are too new. */
export function back90Cols(j) {
  const M = (j.cohort_retention && j.cohort_retention.came_back_90 && j.cohort_retention.came_back_90.months) || [];
  const elig = M.filter(m => m.eligible > 0);
  const all = elig.reduce((t, m) => t + m.came_back, 0) / (elig.reduce((t, m) => t + m.eligible, 0) || 1);
  const fill = ym => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)); d.setUTCDate(d.getUTCDate() + 90); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };
  return { cols: M.slice(-14).map(m => ({ label: monthName(m.month).replace(/ 20(\d\d)$/, " '$1"), n: m.customers, k: m.came_back, value: m.eligible >= m.customers && m.eligible > 0 ? m.came_back / m.eligible : null, tooNew: !(m.eligible >= m.customers && m.eligible > 0), fill: m.eligible >= m.customers ? null : fill(m.month) })), ref: elig.length ? all : null };
}

/** Most common paths: the top paths, with Unknown and everything past the list folded into Other paths so the shares
    add to 100% (Unknown is a no-touch bucket and the pairs grid leaves it out too). */
export function pathRows(j) {
  const total = ordersOf(j) || 0;
  const top = (j.top_paths || []).filter(p => !p.path.includes('Unknown'));
  const shown = top.reduce((t, p) => t + p.orders, 0);
  const rows = top.map(p => ({ label: p.path.join(' then '), chain: chainOf(p.path), value: p.orders }));
  if (total > shown) rows.push({ label: 'Other paths (incl. no known touch)', value: total - shown });
  return { rows, total };
}
