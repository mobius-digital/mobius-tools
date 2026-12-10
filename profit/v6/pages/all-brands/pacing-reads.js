/* All brands > Pacing: the reads (GET only, through metrics.js storeSales, the same read Plan > Pace makes). Per brand,
   three at a time:
     this month   Store sales, the 1st through today so far, in the brand's own time zone (Plan > Pace's window)
     benchmark    Store sales for the whole benchmark month: the same month last year, or last month
     last 7 days  Store sales for the last 7 closed days (the run rate Pace projects the month end with)
   Online store only (noInclude: Amazon and TikTok Shop are never added), the Store sales Store MER is built on.
   metrics.js pacingFrom works out each row. The sample world fills what the fixtures do not hold (pacing-sample.js).
   No writes. */

import { isSample } from '../../data.js';
import { storeSales, pacingFrom, pacingBenchMonth, pacingBenchDay } from '../../metrics.js';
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
const hourFrac = (tz, now) => { try { const h = +new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(new Date(now)); return Math.max(0.08, (h + 0.5) / 24); } catch { return 0.6; } };

/** One brand's row: { id, name, slug, href, pace } */
export async function pacingBrand(b, vs = 'year', now = Date.now()) {
  const today = localDate(b.tz, now), ym = today.slice(0, 7);
  const ymB = pacingBenchMonth(ym, vs), benchDay = pacingBenchDay(ymB, +today.slice(8, 10));
  const curWin = windowFor(b, { preset: 'custom', from: ym + '-01', to: today }, now);
  const benchWin = windowFor(b, { preset: 'custom', from: ymB + '-01', to: ymB + '-' + String(monthLen(ymB)).padStart(2, '0') }, now);
  let [cur, bench, last7] = await Promise.all([
    storeSales(b, curWin, O).catch(failed),
    isSample() ? null : storeSales(b, benchWin, O).catch(failed),
    storeSales(b, windowFor(b, { preset: '7d' }, now), { ...O, series: false }).catch(() => null),
  ]);
  if (isSample()) {
    /* the fixture brands keep their own month (Home's numbers); the rest are made from their profile */
    if (!cur || cur.value == null) {
      const series = sampleMonthSoFar(b, today, hourFrac(b.tz, now));
      const closed = series.filter(p => p.date < today);
      cur = { value: Math.round(series.reduce((t, p) => t + p.value, 0) * 100) / 100, series, state: 'partial_day', source: src('shopify'), scope: 'web' };
      last7 = closed.length ? { value: closed.reduce((t, p) => t + p.value, 0) / closed.length * 7, state: 'ok' } : null;
    }
    const days = sampleBenchMonth(b, ymB, benchDay, cur.value, vs);
    bench = days ? { value: days.reduce((t, p) => t + p.value, 0), series: days, state: 'ok', scope: cur.scope || 'web' } : { value: null, series: [], state: 'pending', stateNote: 'No store sales for this month' };
  }
  const slug = encodeURIComponent(b.slug || b.id);
  return { id: b.id, name: b.name, slug: b.slug, href: '#/brand/' + slug + '/plan/pace', pace: pacingFrom({ cur, bench, last7, day: today, vs }) };
}

/** -> { rows, vs } (rows in the brands' order; pacingRows sorts them) */
export async function loadPacing(brands, { vs = 'year', now = Date.now() } = {}) {
  const live = (brands || []).filter(b => !b.status || b.status === 'active');
  const rows = await pool(live, 3, b => pacingBrand(b, vs, now));
  return { rows, vs };
}
