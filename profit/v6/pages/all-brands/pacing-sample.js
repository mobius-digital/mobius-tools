/* All brands > Pacing: the sample world (data.js is not edited). The store fixture holds two brands (Northlake Golf,
   Copper Kettle Pets); their month so far is the fixture's own (the read Home and Plan > Pace make), every other brand's
   month is made here from a daily base. The benchmark months are made here too, shaped by the season (Black Friday in
   November, the gift run up to mid December) and scaled so each brand lands where its profile says: some ahead, some
   behind, one inside 10%, one already past last year, and Fairway Supply (a new client) with no last year at all.
   Sample only: the worker never sees this. */

const PROFILE = {
  brand_northlake_golf: { base: 9800, year: 1.18, month: 0.62 },
  brand_harbor_and_pine: { base: 2140, year: 0.83, month: 0.71 },
  brand_tallgrass_apparel: { base: 3870, year: 0.95, month: 1.04 },
  brand_copper_kettle_pets: { base: 1650, year: 1.31, month: 0.93 },
  brand_summit_sticks: { base: 1265, year: 0.912, month: 0.58 },
  brand_brightside_patch: { base: 690, year: 3.9, month: 1.12 },
  brand_fairway_supply: { base: 1480, year: null, month: 0.86 },
};
const DEF = { base: 1200, year: 1.05, month: 0.9 };
export const pacingProfile = id => PROFILE[id] || DEF;

const r2 = n => Math.round(n * 100) / 100;
const monthLen = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
const WEEK = [1.12, 0.94, 0.9, 0.96, 1.02, 1.08, 1.18];   // Sunday first
const wd = d => new Date(d + 'T12:00:00Z').getUTCDay();
/* a small fixed wobble per brand and date (a pure function, so a reload draws the same numbers) */
const wob = (id, d) => { let h = 7; for (const c of id + d) h = (h * 31 + c.charCodeAt(0)) % 9973; return 0.86 + (h % 29) / 100; };
/* the season: Black Friday week in November, the gift run in December (up to the 14th, then the order-by drop) */
function season(d) {
  const m = +d.slice(5, 7), n = +d.slice(8, 10);
  if (m === 11) return n >= 26 ? 2.7 : n >= 20 ? 1.35 : 1;
  if (m === 12) return n <= 14 ? 1 + n * 0.035 : n <= 20 ? 1.2 : 0.62;
  return 1;
}
const shape = (id, d) => WEEK[wd(d)] * wob(id, d) * season(d);

/** The month so far for a brand with no fixture: the 1st through today, today a part day by the hour. */
export function sampleMonthSoFar(brand, today, hourFrac = 0.6) {
  const p = pacingProfile(brand.id), ym = today.slice(0, 7);
  const series = [];
  for (let k = 1; k <= +today.slice(8, 10); k++) {
    const d = ym + '-' + String(k).padStart(2, '0');
    series.push({ date: d, value: r2(p.base * shape(brand.id, d) * (d === today ? hourFrac : 1)) });
  }
  return series;
}
/** The benchmark month, scaled so its days through the matching day are so far / the profile's ratio. null = the
    brand has no such month (a new client). */
export function sampleBenchMonth(brand, ymB, benchDay, soFar, vs) {
  const ratio = pacingProfile(brand.id)[vs === 'month' ? 'month' : 'year'];
  if (ratio == null || !(soFar > 0)) return null;
  const dates = Array.from({ length: monthLen(ymB) }, (_, k) => ymB + '-' + String(k + 1).padStart(2, '0'));
  const raw = dates.map(d => shape(brand.id + 'b', d));
  const toDate = dates.reduce((t, d, i) => t + (d <= benchDay ? raw[i] : 0), 0);
  const k = soFar / ratio / toDate;
  return dates.map((d, i) => ({ date: d, value: r2(raw[i] * k) }));
}
