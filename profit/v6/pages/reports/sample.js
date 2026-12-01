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
export function sampleFrozen(p, prev, live = null, { layout = null } = {}) {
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
    /* the online store split (2026-12-01): the sample is an online store report */
    store_scope: 'web', store_scope_label: 'Online store only',
    this_week: ['New gift guide ads go live Thursday.', 'More budget behind the two best ads while they hold.'],
    need_from_you: ['The holiday shipping cutoff date by Friday.'],
    /* the layout frozen onto it (report builder): only when one was in use when it was made or sent */
    ...(layout && Array.isArray(layout.order) && layout.order.length ? { layout: { v: 1, order: [...layout.order] } } : {}),
  };
}

/* ---------- the report layouts, sample world only (report builder) ----------
   What profit GET /api/dashboards?act=&v=6, PUT /api/dashboard and PUT /api/report-layout keep, held in this tab:
   rows per brand and the brand's chosen layout id. Writes in the sample world send nothing (write.js), so the
   builder hands its body here as well. A sent sample report keeps the layout that was in use the first time it was
   read (as a real one keeps the layout in use when it was sent): later builder changes never move it. */
const LAYOUTS = new Map();      // act -> { rows: [dashRow], currentId }
const FROZEN = new Map();       // act|kind|start -> layout or null
let SEQ = 0;
const store = act => { if (!LAYOUTS.has(act)) LAYOUTS.set(act, { rows: [], currentId: null }); return LAYOUTS.get(act); };
/** The answer GET /api/dashboards?act=&v=6 would give. */
export function sampleLayouts(act) { const s = store(act); return { dashboards: s.rows.map(r => structuredClone(r)), report_layout_id: s.currentId }; }
/** PUT /api/dashboard with a v6 spec: upsert, and use: true makes it the brand's layout. -> the saved row + report_layout_id */
export function sampleLayoutSave(act, body = {}) {
  const s = store(act);
  const now = new Date().toISOString();
  let row = body.id ? s.rows.find(r => r.id === body.id) : null;
  if (!row) { row = { id: 'db_' + (0x5a0000000 + ++SEQ).toString(16).padStart(10, '0').slice(-10), act, name: 'Report layout', for_who: '', spec: null, schedule: '', channel: '', pinned: false, team_only: true, by: 'sample', created_at: now }; s.rows.unshift(row); }
  row.spec = structuredClone(body.spec || null); row.name = String(body.name || 'Report layout'); row.updated_at = now;
  if (body.use === true) s.currentId = row.id;
  return { ...structuredClone(row), report_layout_id: s.currentId };
}
/** PUT /api/report-layout: pick or clear (null) the brand's layout. */
export function sampleLayoutUse(act, id) { const s = store(act); s.currentId = id && s.rows.some(r => r.id === id) ? id : null; return { ok: true, report_layout_id: s.currentId }; }
/** The layout a sent sample report keeps: the live one at its first read, then never again. */
export function sampleFrozenLayout(act, p, live) {
  const k = act + '|' + p.kind + '|' + p.from;
  if (!FROZEN.has(k)) FROZEN.set(k, live ? structuredClone(live) : null);
  return FROZEN.get(k);
}
/** Tests: forget every sample layout. */
export function resetSampleLayouts() { LAYOUTS.clear(); FROZEN.clear(); }

/* The team-only answer of ah GET /api/report-read (talking points, the draft read), sample world only. */
export function sampleRead(row) {
  const st = row && row.read_status ? row.read_status : 'none';
  const draft = st === 'drafted' || st === 'approved' ? 'A good week. Online store sales grew while ad spend held, so each ad dollar brought back more.\nThe two best ads did most of the work.\nNext: more budget behind them, and new gift guide ads on Thursday.' : null;
  return {
    status: st, points: { points: [{ line: 'Store MER rose on flat spend', why: 'Store MER 3.1x vs 2.8x' }, { line: 'Two ads carried most of Meta', why: '61% of Meta spend' }],
      questions: ['Hold or raise budget into the gift guide week?'], proposed: null },
    points_at: null, team_view: null, team_source: null, draft, draft_at: null,
    read_text: st === 'approved' ? draft : null, approved_by: st === 'approved' ? 'team@example.com' : null, approved_at: null,
    report_status: row ? row.status : null,
  };
}
export const SAMPLE_SUMMARY = 'Store MER rose to 3.1x on flat spend, so the week paid back better than the one before.\nTwo ads carried 61% of Meta spend, so we are loading two new versions of each this week.\nWe hold the budget into the gift guide week and raise it if Store MER stays over 3.0x.';
