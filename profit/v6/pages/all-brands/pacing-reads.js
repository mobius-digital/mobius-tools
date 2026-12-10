/* All brands > Pacing: the reads (GET only, through metrics.js storeSales, the same read Plan > Pace makes). Per brand,
   three at a time:
     this month   Store sales for the FINISHED days: the 1st through yesterday, in the brand's own time zone (nothing is
                  read on the 1st: windowFor would fall back to Last 7 days for a window that ends before it starts)
     benchmark    Store sales for the whole benchmark month: the same month last year, or last month
     last 7 days  Store sales for the last 7 closed days (the rate the month end is projected at)
   Online store only (noInclude: Amazon and TikTok Shop are never added; with breakdown off the store read is skipped).
   This month and the last 7 days are kept for 5 minutes, so the vs toggle reads only the benchmark again.
   metrics.js pacingFrom works out each row. The sample world fills what the fixtures do not hold (pacing-sample.js).
   No writes. */
import { isSample } from '../../data.js';
import { storeSales, pacingFrom, pacingBenchMonth, pacingBenchDay, pacingDays } from '../../metrics.js';
import { windowFor, localDate } from '../../window.js';
import { src } from '../../sources.js';
import { sampleMonthSoFar, sampleBenchMonth } from './pacing-sample.js';

const O = { compare: 'none', goal: false, breakdown: false, series: true, noInclude: true };
const monthLen = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
async function pool(list, n, fn) {
  const out = new Array(list.length);
  let at = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (at < list.length) { const i = at++; out[i] = await fn(list[i]); } }));
  return out;
}
const failed = e => ({ value: null, state: 'error', stateNote: String((e && e.message) || e || 'Could not load'), series: null });

/* this month and the last 7 days, per brand and day, kept across the vs toggle (5 minutes) */
const KEEP = new Map(), KEEP_MS = 5 * 60e3;
export const _forgetPacing = () => KEEP.clear();
function kept(key, now, make) {
  const k = KEEP.get(key);
  if (k && now - k.at < KEEP_MS) return k.p;
  const p = make();
  KEEP.set(key, { at: now, p });
  p.catch(() => KEEP.delete(key));
  return p;
}

/** One brand's row: { id, name, slug, href, pace } */
export async function pacingBrand(b, vs = 'year', now = Date.now()) {
  const today = localDate(b.tz, now), D = pacingDays(today);
  const ymB = pacingBenchMonth(D.month, vs);
  const benchWin = windowFor(b, { preset: 'custom', from: ymB + '-01', to: ymB + '-' + String(monthLen(ymB)).padStart(2, '0') }, now);
  const sample = isSample();
  const mine = D.n ? kept(b.id + '|' + today + '|' + (sample ? 's' : 'r'), now, () => Promise.all([
    storeSales(b, windowFor(b, { preset: 'custom', from: D.first, to: D.through }, now), O).catch(failed),
    storeSales(b, windowFor(b, { preset: '7d' }, now), { ...O, series: false }).catch(() => null),
  ])) : Promise.resolve([null, null]);
  let [[cur, last7], bench] = await Promise.all([mine, D.n && !sample ? storeSales(b, benchWin, O).catch(failed) : null]);
  if (sample && D.n) {
    /* the fixture brands keep their own month (Home's numbers); the rest are made from their profile */
    if (!cur || cur.value == null) {
      const series = sampleMonthSoFar(b, D.through);
      cur = { value: Math.round(series.reduce((t, p) => t + p.value, 0) * 100) / 100, series, state: 'ok', source: src('shopify'), scope: 'web' };
      last7 = { value: series.slice(-7).reduce((t, p) => t + p.value, 0) / Math.min(7, series.length) * 7, state: 'ok' };
    }
    const soFar = (cur.series || []).filter(p => p.date <= D.through).reduce((t, p) => t + (+p.value || 0), 0);
    const days = sampleBenchMonth(b, ymB, pacingBenchDay(ymB, D.n), soFar, vs);
    bench = days ? { value: days.reduce((t, p) => t + p.value, 0), series: days, state: 'ok', scope: cur.scope || 'web' } : { value: null, series: [], state: 'pending', stateNote: 'No store sales for this month' };
  }
  const slug = encodeURIComponent(b.slug || b.id);
  return { id: b.id, name: b.name, slug: b.slug, href: '#/brand/' + slug + '/plan/pace', pace: pacingFrom({ cur, bench, last7, today, vs }) };
}

/** -> { rows, vs } (rows in the brands' order; pacingRows sorts them) */
export async function loadPacing(brands, { vs = 'year', now = Date.now() } = {}) {
  const live = (brands || []).filter(b => !b.status || b.status === 'active');
  const rows = await pool(live, 3, b => pacingBrand(b, vs, now));
  return { rows, vs };
}
