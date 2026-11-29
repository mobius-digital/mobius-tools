/* Reports, sample world only: a report "as sent" (the data_json shape of ah GET /api/report) for any period, so
   sample mode can show a frozen report. Numbers are invented for the sample brand and made to add up: the day
   sales sum to the total, the platform spend plus Other paid sums to the spend, credited sales stay under the
   store. Deterministic per period (same dates, same numbers). Nothing here is real. */

import { addDays } from './model.js';

const seed = s => { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return () => ((x = (x * 1103515245 + 12345) >>> 0) / 4294967296); };
const r2 = n => Math.round(n * 100) / 100;
/* a month goal a little over the period's pace, rounded to a thousand */
const goalFor = (t, n, daysIn) => Math.round((t.sales / n) * daysIn * 1.06 / 1000) * 1000;

function days(from, to, rnd, scale, live) {
  const out = [];
  const at = (m, i) => (m && m.series && m.series[i] && m.series[i].value != null ? +m.series[i].value : null);
  for (let d = from, i = 0; d <= to; d = addDays(d, 1), i++) {
    /* sized to the live sample store when it is given: each day a hair under its live number (late orders and refunds
       move a live number after a report is sent) */
    const ls = live ? at(live.store, i) : null, lp = live ? at(live.spend, i) : null;
    const spend = lp != null ? r2(lp * scale) : r2(520 * scale * (0.85 + rnd() * 0.3));
    out.push({ date: d, sales: ls != null ? r2(ls * scale * (0.985 + rnd() * 0.01)) : r2(spend * (2.3 + rnd() * 1.1)), spend });
  }
  return out;
}
function totals(chart) {
  const sales = r2(chart.reduce((a, d) => a + d.sales, 0)), spend = r2(chart.reduce((a, d) => a + d.spend, 0));
  const orders = Math.round(sales / 92), newOrders = Math.round(orders * 0.58);
  return { days: chart.length, sales, spend, orders, new_orders: newOrders, mer: sales / spend, aov: sales / orders, ncpa: spend / newOrders,
    meta_spend: r2(spend * 0.74), google_spend: r2(spend * 0.21) };
}

/** The sample frozen report for a period { kind, from, to }, with its previous period. live = { store, spend } (the
    sample's live metrics placed on the period's days) sizes it to the sample store, so frozen and live agree. */
export function sampleFrozen(p, prev, live = null) {
  const rnd = seed(p.kind + p.from);
  const chart = days(p.from, p.to, rnd, 1, live);
  const prevChart = prev ? days(prev.from, prev.to, seed(prev.kind + prev.from), 0.94, live) : null;
  const t = totals(chart), pv = prevChart ? totals(prevChart) : null;
  const metaRev = r2(t.sales * 0.41), googleRev = r2(t.sales * 0.14);
  const ch = (id, label, spend, rev, prevSpend, prevRev) => ({ id, label, cur: { spend, revenue: rev, roas: rev / spend }, prev: prevSpend ? { spend: prevSpend, revenue: prevRev, roas: prevRev / prevSpend } : null });
  const daysIn = +new Date(Date.UTC(+p.to.slice(0, 4), +p.to.slice(5, 7), 0)).getUTCDate();
  return {
    period: p.kind, start: p.from, end: p.to, totals: t, previous: pv, chart,
    channels: [
      ch('meta', 'Meta', t.meta_spend, metaRev, pv && pv.meta_spend, pv && r2(pv.sales * 0.4)),
      ch('google', 'Google', t.google_spend, googleRev, pv && pv.google_spend, pv && r2(pv.sales * 0.15)),
      { id: 'email', label: 'Email (Klaviyo)', cur: { revenue: r2(t.sales * 0.31) }, prev: null },
    ],
    attr: { channels: { lastPlatformClick: { meta: { revenue: metaRev }, google: { revenue: googleRev } } } },
    /* sample only: the previous period by day, so the dashed line shows in the sample (a real data_json keeps the
       previous totals only, and the page then reads the live earlier days) */
    previous_chart: prevChart,
    pacing: { month: p.to.slice(0, 7), days_elapsed: +p.to.slice(8, 10), days_in_month: daysIn, goal_sales: goalFor(t, chart.length, daysIn), plan_to_date: r2(goalFor(t, chart.length, daysIn) * +p.to.slice(8, 10) / daysIn), mtd_sales: r2(t.sales * (+p.to.slice(8, 10) / chart.length)) },
    generated_at: addDays(p.to, 1) + 'T11:04:00Z',
  };
}
export const SAMPLE_SUMMARY = 'Sample read, written by the team after the call.\n• One line per point, each with its number.\n• The client sees this text exactly as approved.';
