/* Reports: the one read this page makes outside metrics.js, the list of reports made for the brand
   (ah GET /api/reports?act=). Rows hold periods and states, no numbers. GET only, through reads.js load().
   LOCAL HELPER: belongs in metrics.js (or reads.js) as reportsFor(brand); listed as open. In the sample world there
   is no fixture for this route (data.js ROUTE_FIXTURES is shared), so the list is made from the sample brand. */

import { load, enc } from '../../reads.js';
import { isSample } from '../../data.js';
import { latestPeriod, stepPeriod, addDays } from './model.js';
import { monthPlan } from '../../kit/monthpace.js';
import { loadGoal } from '../plan/reads.js';
import { planIsReal } from '../plan/model.js';

/** The month plan a report prints (audit 12-06): the brand's real plan, never last period's sales copied forward.
    Lucky November's "plan" of $50,254 was September's actual store sales sitting in the goal field with no plan behind
    it. kit/monthpace.js monthPlan (the one number Home prints) is checked against the Plan page's answer for the month
    (plan/model.js planIsReal); a copy, or a month the server says is not planned, comes back as no plan with
    copiedFrom set, so the report says "No month plan set" instead of measuring against it. */
export async function realMonthPlan(brand, day, deps = {}) {
  const plan = await (deps.monthPlan || monthPlan)(brand, day);
  if (!plan || !(plan.sales > 0 || plan.spend > 0)) return plan;
  const ans = await (deps.loadGoal || loadGoal)(brand, day.slice(0, 7)).catch(() => null);
  const a = ans && ans.data;
  /* fail closed (review of PR #544): when the Plan answer cannot be read, nobody can say who set the goal, so the
     report prints no plan line rather than an unchecked number */
  if (!a) return { ...plan, sales: null, spend: null, state: 'none', copiedFrom: null, unchecked: true };
  const r = a.planned === false ? { real: false, copiedFrom: null } : planIsReal({ sales: plan.sales, spend: plan.spend }, a);
  return r.real ? plan : { ...plan, sales: null, spend: null, state: 'none', copiedFrom: r.copiedFrom || null };
}

/** { rows: [{ period, period_start, period_end, status, sent_at, read_status }], asOf, state, stateNote } */
export async function reportList(brand, today) {
  if (!brand || brand === 'all') return { rows: [], asOf: null, state: 'ok', stateNote: null };
  if (isSample()) return { rows: sampleRows(today), asOf: new Date(Date.now() - 4 * 60e3).toISOString(), state: 'ok', stateNote: null };
  const r = await load('/api/reports?act=' + enc(brand.id), 'ah', { maxAge: 5 * 60e3 });
  if (!r.data) return { rows: [], asOf: null, state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read the reports' };
  const rows = (r.data.rows || r.data.reports || []).filter(x => x && (x.period === 'weekly' || x.period === 'monthly'));
  return { rows, asOf: r.asOf ? new Date(r.asOf).toISOString() : null, state: 'ok', stateNote: null };
}

/* Sample world: eight weeks and three months, the newest week drafted, the rest sent on the Monday after. */
function sampleRows(today) {
  const rows = [];
  let w = latestPeriod('weekly', today);
  for (let i = 0; i < 8 && w; i++, w = stepPeriod(w, -1, today)) {
    rows.push({ period: 'weekly', period_start: w.from, period_end: w.to, status: i === 0 ? 'draft' : 'sent', sent_at: i === 0 ? null : addDays(w.to, 1) + 'T15:02:00Z', read_status: i === 0 ? 'drafted' : 'approved' });
  }
  let m = latestPeriod('monthly', today);
  for (let i = 0; i < 3 && m; i++, m = stepPeriod(m, -1, today)) rows.push({ period: 'monthly', period_start: m.from, period_end: m.to, status: 'sent', sent_at: addDays(m.to, 1) + 'T16:00:00Z', read_status: 'approved' });
  return rows;
}

/* ---------- the report as sent ----------
   ah GET /api/report?act=&period=&start= (read only): the frozen row with data_json (as `data`) and the approved read
   (`summary`). Read for ANY report row (2026-12-01, plan decision 5): a draft draws the numbers that will be sent,
   never live ones; live numbers only when no row exists. LOCAL HELPER, listed as open (belongs in metrics.js as reportAsSent).
   Sample world: made by sample.js (invented, adds up). */
import { sampleFrozen, SAMPLE_SUMMARY, sampleRead, sampleLayouts, sampleFrozenLayout } from './sample.js';
import { liveFrom } from './layout.js';
/** { data, summary, sentAt, asOf, state, stateNote }. opts.fresh (review S1): read it new, never a kept copy. A sent
    report never changes (kept 30 minutes); a draft does (a teammate's Regenerate, the Slack Rewrite, the backfill), so
    the Reports page reads a draft fresh. */
export async function reportFrozen(brand, p, prev, sampleLive = null, { fresh = false } = {}) {
  if (!brand || brand === 'all') return { data: null, summary: null, state: 'ok', stateNote: null };
  if (isSample()) return { data: sampleFrozen(p, prev, sampleLive, { layout: sampleFrozenLayout(brand.id, p, sampleLiveLayout(brand.id, p.kind)) }), summary: SAMPLE_SUMMARY, sentAt: addDays(p.to, 1) + 'T15:02:00Z', asOf: new Date(Date.now() - 4 * 60e3).toISOString(), state: 'ok', stateNote: null };
  const r = await load(`/api/report?act=${enc(brand.id)}&period=${enc(p.kind)}&start=${enc(p.from)}`, 'ah', fresh ? { maxAge: 0, fresh: true } : { maxAge: 30 * 60e3 });
  if (!r.data || !r.data.data) return { data: null, summary: null, state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'The report as sent did not come back' };
  return { data: r.data.data, summary: r.data.summary || null, sentAt: r.data.sent_at || null, sentChannel: r.data.sent_channel || null, status: r.data.status || null, asOf: r.asOf ? new Date(r.asOf).toISOString() : null, state: 'ok', stateNote: null };
}

/* ---------- best ads with a state ----------
   Moved into metrics.js as adsState() (2026-11-29): { rows, state, stateNote }, so a failed read is never "no ads". */
import { adsState } from '../../metrics.js';
export const adsWithState = (brand, win, opts = {}) => adsState(brand, win, opts);

/* ---------- how we read it (team only) ----------
   ah GET /api/report-read?act=&period=&start=: the talking points, the team's notes, the draft read and its state.
   TEAM ONLY: the route refuses a client login, and the Reports page never calls this in "See as client" or for a
   client (report.js checks before it asks). The public page (report.html) never imports this file's callers.
   Sample world: sample.js sampleRead. -> { read, state, stateNote } */
export async function reportRead(brand, p, row = null) {
  if (!brand || brand === 'all' || !p) return { read: null, state: 'ok', stateNote: null };
  if (isSample()) return { read: sampleRead(row), state: 'ok', stateNote: null };
  const r = await load(`/api/report-read?act=${enc(brand.id)}&period=${enc(p.kind)}&start=${enc(p.from)}`, 'ah', { maxAge: 0, fresh: true });
  if (!r.data) return { read: null, state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read the summary' };
  return { read: r.data, state: 'ok', stateNote: null };
}

/* ---------- the brand's report layouts (team only, report builder) ----------
   profit GET /api/dashboards?act=<brand>&v=6: the brand's v6 report layouts (always team only) and report_layout_id,
   the one in use for its weekly and monthly reports. TEAM ONLY: a client login, the team's "See as client" and the
   no-login link never ask (allowed: false answers empty without a read; the server refuses a client too). Read fresh:
   the builder saves as you go. Sample world: sample.js keeps them in this tab.
   -> { rows, currentId, current, state, stateNote } */
export async function reportLayouts(brand, { allowed = false } = {}) {
  const none = { rows: [], currentId: null, current: null, state: 'ok', stateNote: null };
  if (!allowed || !brand || brand === 'all' || !brand.id) return none;
  const j = isSample() ? sampleLayouts(brand.id) : null;
  const r = j ? { data: j } : await load('/api/dashboards?act=' + enc(brand.id) + '&v=6', 'profit', { maxAge: 0, fresh: true });
  if (!r.data) return { ...none, state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read the report layouts' };
  const rows = (Array.isArray(r.data.dashboards) ? r.data.dashboards : []).filter(x => x && x.spec && Number(x.spec.v) === 6 && x.spec.kind === 'report' && (x.act == null || x.act === brand.id));
  const currentId = typeof r.data.report_layout_id === 'string' && r.data.report_layout_id ? r.data.report_layout_id : null;
  return { rows, currentId, current: currentId ? rows.find(x => x.id === currentId) || null : null, state: 'ok', stateNote: null };
}
/* the sample brand's live layout for a period kind (what a report made now would freeze) */
const sampleLiveLayout = (act, kind) => { const j = sampleLayouts(act); return liveFrom(j.dashboards.find(x => x.id === j.report_layout_id), kind); };

/* ---------- the monthly deck's speaker notes (team only, Hiro game plan step 10) ----------
   ah GET /api/report-deck?act=&period=&start=: { notes, ai, edited, notes_at, edited_at, edited_by, report_status }.
   TEAM ONLY: the worker refuses a client; the page asks only for the team. The sample world keeps notes in the tab
   (deck.js), so it never asks. -> { deck, state, stateNote } */
export async function reportDeck(brand, p) {
  if (!brand || brand === 'all' || !p || isSample()) return { deck: null, state: 'ok', stateNote: null };
  const r = await load(`/api/report-deck?act=${enc(brand.id)}&period=${enc(p.kind)}&start=${enc(p.from)}`, 'ah', { maxAge: 0, fresh: true });
  if (!r.data) return { deck: null, state: 'error', stateNote: r.error ? String(r.error.message || r.error) : 'Could not read the notes' };
  return { deck: r.data, state: 'ok', stateNote: null };
}
