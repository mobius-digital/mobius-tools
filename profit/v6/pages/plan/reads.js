/* Plan: the reads (GET only, through metrics.js and reads.js load()). The sample world answers the routes that have
   no fixture from sample.js (isSample() is asked before load(), as pages/meetings/reads.js does).
     Pace      profit /api/client (through metrics: store sales, ad spend, Store MER), /api/forecast?act,
               /api/plan?act&month, /api/season?act; the month plan from kit/monthpace.js monthPlan (Home's number)
     Profit    profit /api/client?act&from&to (costs, fixed costs), /api/overview (cost_health), /api/customers?act&months=3&days=90&journey=0
               (profitFor: the same statements alone, for the v7 Home Net profit tile)
     Calendar  ah /api/calendar?act&from&to&lite=1 and the full answer at the same moment; the store by day (metrics);
               the change log through pages/changes/reads.js changesFor (the client-safe read for a client)
   No writes. */

import { isSample } from '../../data.js';
import { load, enc } from '../../reads.js';
import { wholeBusiness, storeSales, adSpend, storeMer, storeRead, paceFrom, planHistoryFrom, profitStatementFrom, profitByDayFrom, breakEvenMerFrom, firstOrderProfitFrom, merChannelsFor, poasFrom, fullyLoadedMerFrom, eventResults, breakEven, dayFiguresFrom } from '../../metrics.js';
import { windowFor, compareWindow, localDate, addDays } from '../../window.js';
import { monthPlan } from '../../kit/monthpace.js';
import { changesFor } from '../changes/reads.js';
import { boardFor } from '../creative/reads.js';
import { monthLen, mergeCalendar, forViewer, ranSales, klaviyoSends, clientSend, shiftMonth, planIsReal, oneSpend } from './model.js';
import { klaviyoFor } from '../email/reads.js';
import { sampleForecast, samplePlanAnswer, sampleSeason, sampleCalendar, sampleCostHealth, withSampleCosts, sampleCustomers, sampleCostsFlag } from './sample.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const errOf = r => (r && r.error ? String(r.error.message || r.error) : null);

/* ======================= Pace ======================= */
/** month: 'YYYY-MM' (the current month or one before it). -> everything the Pace page draws. */
export async function loadPace(brand, month, { now = Date.now() } = {}) {
  const today = localDate(brand.tz, now), cur = today.slice(0, 7);
  const current = month === cur;
  const first = month + '-01', last = month + '-' + String(monthLen(month)).padStart(2, '0');
  const day = current ? today : last;
  /* the month so far: the 1st through today (today so far included), the same window Home's Month pace reads */
  const win = windowFor(brand, { preset: 'custom', from: first, to: day }, now);
  const O = { compare: 'none', goal: false, breakdown: false, series: true };
  const [sales, spend, mer, last7, plan, planAns, season] = await Promise.all([
    storeSales(brand, win, O), adSpend(brand, win, { ...O, breakdown: true }), storeMer(brand, win, { compare: 'none', breakdown: false, series: true }),
    current ? storeSales(brand, windowFor(brand, { preset: '7d' }, now), { compare: 'none', goal: false, breakdown: false, series: false }) : null,
    monthPlan(brand, day), readPlan(brand, month, today), readSeason(brand),
  ]);
  const forecast = current ? await readForecast(brand, { mtd: sales.value, last7: last7 && last7.value, plan, day }) : null;
  /* the whole business (every channel the app reads), for the whole-business goal beside the store goal; a failed read
     is said as not read, never a $0 */
  const whole = await wholeBusiness(brand, win).catch(e => ({ value: null, parts: [], line: 'The whole business did not load (' + String((e && e.message) || e) + ').', error: true }));
  /* the goal for the month: Home's month plan; /api/plan's goals stand in for a past month the brand record does not
     carry; planned: false always wins (nobody typed a goal for this month) */
  let goal = plan && plan.state === 'ok' ? { sales: plan.sales, spend: plan.spend } : planAns.data && planAns.data.goals ? { sales: planAns.data.goals.sales, spend: planAns.data.goals.spend } : null;
  let planned = planAns.data ? planAns.data.planned !== false : true;
  /* a "goal" that is a finished month's own sales copied forward is not a plan (audit 12-06, model.js planIsReal) */
  /* fail closed: no Plan answer = nobody can say who set the goal, so Pace shows no plan rather than an unchecked one */
  const realness = goal ? (planAns.data ? planIsReal(goal, planAns.data) : { real: false, copiedFrom: null }) : { real: true, copiedFrom: null };
  if (!realness.real) { goal = null; planned = false; }
  const pace = paceFrom({ sales, spend, mer, last7, plan: goal, forecast: forecast && forecast.data, planned, day, month, current }, { brand, win });
  const history = planHistoryFrom(planAns.data, { win, month, asOf: planAns.asOf });
  const phases = ((((season.data && season.data.accounts) || []).find(a => !a.act_id || a.act_id === brand.id) || {}).phases || []).filter(p => p && p.status !== 'skip');
  return { brand, month, today, current, win, sales, spend, mer, last7, whole, plan: goal, planned, planState: plan ? plan.state : null, pace, history, phases, planAnswer: planAns.data || null, copiedFrom: realness.copiedFrom,
    forecast: forecast && forecast.data ? forecast.data : null,
    forecastError: forecast && !forecast.data ? forecast.error : null, planError: planAns.data ? null : planAns.error };
}
async function readPlan(brand, month, today = null, { fresh = false } = {}) {
  if (isSample()) { await wait(40); return { data: samplePlanAnswer(brand.id, month, today), asOf: Date.now() - 4 * 60e3, error: null }; }
  const r = await load(`/api/plan?act=${enc(brand.id)}&month=${month}`, 'profit', { maxAge: 10 * 60e3, fresh });
  return { data: r.data, asOf: r.asOf, error: errOf(r) };
}
/** One month's plan answer for the goal box (Pace in the new look): the goals, planned, the basis and the measured
    rates. fresh after a save so the box shows what the server kept. */
export async function loadGoal(brand, month, { fresh = false, now = Date.now() } = {}) {
  return readPlan(brand, month, localDate(brand.tz, now), { fresh });
}
async function readForecast(brand, s) {
  if (isSample()) return { data: sampleForecast(brand.id, s), error: null };
  const r = await load(`/api/forecast?act=${enc(brand.id)}`, 'profit', { maxAge: 10 * 60e3 });
  return { data: r.data, error: errOf(r) };
}
async function readSeason(brand) {
  if (isSample()) return { data: sampleSeason(brand.id), error: null };
  const r = await load(`/api/season?act=${enc(brand.id)}`, 'profit', { maxAge: 10 * 60e3 });
  return { data: r.data, error: errOf(r) };
}

/* ======================= Profit ======================= */
async function readClient(brand, win, spend) {
  const r = await load(`/api/client?act=${enc(brand.id)}&from=${win.from}&to=${win.to}`, 'profit', { maxAge: win.partial ? 60e3 : 5 * 60e3 });
  let d = r.data ? storeRead(r.data) : null;
  /* the fixture has sales and spend only: costs are worked from its own days; spend = the Ad spend metric's days */
  if (d && isSample()) d = withSampleCosts(d, { spendRows: spend && spend.series, spendTotal: spend && spend.value, act: brand.id, costs: sampleCostsFlag() });
  return { data: d, asOf: r.asOf, error: errOf(r) };
}
async function readHealth(brand, win) {
  if (isSample()) return sampleCostHealth(brand.id);
  const r = await load(`/api/overview?from=${win.from}&to=${win.to}&cmp=prev`, 'profit', { maxAge: 5 * 60e3 });
  const a = ((r.data && r.data.accounts) || []).find(x => x.act_id === brand.id);
  return a ? a.cost_health || null : null;
}
async function readCustomers(brand) {
  if (isSample()) return { data: sampleCustomers(brand.id, localDate(brand.tz)), asOf: Date.now() - 4 * 60e3 };
  const r = await load(`/api/customers?act=${enc(brand.id)}&months=3&days=90&journey=0`, 'profit', { maxAge: 30 * 60e3 });
  return { data: r.data, asOf: r.asOf, error: errOf(r) };
}
/** One window's statement (the page's range or its compare window). */
async function statementFor(brand, win, health) {
  /* Profit is the online store only (Cole 12-07 review): its sales, its costs and ad spend WITHOUT Amazon ads, even
     when the brand counts Amazon or TikTok Shop in MER (they have no costs read), so POAS, break-even and Fully
     loaded MER never mix online store sales with Amazon ads. */
  const O = { compare: 'none', goal: false, breakdown: false, series: true, webOnly: true };
  const spend = await adSpend(brand, win, O);
  const c0 = await readClient(brand, win, spend);
  /* one ad spend number per brand per window: the Ad spend metric's, the one Store MER and every other page use */
  const c = { ...c0, data: oneSpend(c0.data, spend) };
  const st = profitStatementFrom(c.data, { health, spend }, { brand, win, asOf: c.asOf });
  const days = profitByDayFrom(c.data && c.data.rows, { held: st.state !== 'ok', stateNote: st.stateNote, win, asOf: c.asOf });
  return { client: c, statement: st, days, spend };
}
export async function loadProfit(brand, win, compare) {
  const cw = compare && compare !== 'none' && win.preset !== 'today' ? compareWindow(win, compare) : null;
  const health = await readHealth(brand, win);
  const [now, then, sales0, mer0, be, cust] = await Promise.all([
    statementFor(brand, win, health), cw ? statementFor(brand, cw, health) : null,
    storeSales(brand, win, { compare: cw ? compare : 'none', goal: false, breakdown: false, series: true }),
    storeMer(brand, win, { compare: 'none', breakdown: false, series: false }),
    breakEven(brand, 'store_mer', { win }), readCustomers(brand),
  ]);
  const held = now.statement.state !== 'ok';
  /* the brand counts Amazon or TikTok Shop in Store MER: this page stays the online store (the statement's scope), so
     its sales and its MER are the online store's, named so, and the same sales and spend as POAS and break-even */
  const extra = await merChannelsFor(brand);
  let sales = sales0, mer = mer0, merWord = 'Store MER';
  if (extra.length) {
    const T = now.statement.totals || {};
    sales = await storeSales(brand, win, { compare: cw ? compare : 'none', goal: false, breakdown: false, series: true, noInclude: true });
    const okN = v => v != null && isFinite(+v);
    mer = { ...mer0, value: okN(T.sales) && okN(T.spend) && +T.spend > 0 ? Math.round(+T.sales / +T.spend * 100) / 100 : null, stateNote: 'Online store sales over ad spend without Amazon ads' };
    merWord = 'Online store MER';
  }
  return { brand, win, cw, health, now, then, sales, mer, merWord, webOnly: extra.length > 0, breakEven: be,
    rangeBreakEven: breakEvenMerFrom(now.statement.totals, { win, asOf: now.client.asOf }),
    /* POAS rides under Profit after ads (never its own tile); Fully loaded MER shows on a month window only */
    poas: held ? null : poasFrom(now.statement.totals),
    fullyLoaded: held ? null : fullyLoadedMerFrom(now.statement.totals, { win }),
    firstOrder: firstOrderProfitFrom(cust.data, { held, stateNote: now.statement.stateNote, asOf: cust.asOf }), customersError: cust.error || null };
}

/** The statements behind Profit's tiles for a window and its compare, nothing else (the v7 Home Net profit tile,
    shaped by metrics.js netProfitFrom): the same reads and cost check as loadProfit, so the two pages agree. */
export async function profitFor(brand, win, compare) {
  const cw = compare && compare !== 'none' && win.preset !== 'today' ? compareWindow(win, compare) : null;
  const health = await readHealth(brand, win);
  const [now, then] = await Promise.all([statementFor(brand, win, health), cw ? statementFor(brand, cw, health) : null]);
  return { now, then, cw };
}

/* ======================= Calendar ======================= */
/* Audit 12-06: the calendar took 10 to 20 seconds because the page waited for the FULL calendar answer (getting-ready
   steps plus the server's own Klaviyo read) and every past sale's store read before drawing. Now the page draws from
   ONE quick read: the lite calendar answer (dates only, kept 10 minutes). The sends come from Klaviyo's campaign list,
   the very read Email > Calendar makes (pages/email/reads.js klaviyoFor, kept 10 minutes and shared), so the two
   calendars cannot disagree. The full answer (steps, planned sends) and the past sales' numbers arrive after the
   first paint (`later`), never in its way. */
const CAL_AGE = 10 * 60e3;
const calQuery = (brand, today) => `/api/calendar?act=${enc(brand.id)}&from=${addDays(today.slice(0, 8) + '01', -62)}&to=${addDays(today, 150)}`;
/** The calendar answer for a month (two months back to five ahead are read, as v5). full: false reads the quick
    lite answer only (dates, no steps). */
export async function readCalendar(brand, today, { full = true } = {}) {
  if (isSample()) { await wait(40); return mergeCalendar(sampleCalendar(brand.id, today, { lite: true }), full ? sampleCalendar(brand.id, today) : null); }
  const q = calQuery(brand, today);
  const [lite, all] = await Promise.all([load(q + '&lite=1', 'ah', { maxAge: CAL_AGE }), full ? load(q, 'ah', { maxAge: CAL_AGE }) : null]);
  if (!lite.data && !(all && all.data)) return { error: errOf(all) || errOf(lite) || 'The calendar did not answer', items: [], emails: [], planned: [] };
  const m = mergeCalendar(lite.data, all && all.data);
  return { ...m, fullError: !full || (all && all.data) ? null : errOf(all) };
}
/** The sends for the calendar: Klaviyo's campaigns (the Email > Calendar read) placed in the store's time zone. */
const sendWin = month => ({ from: shiftMonth(month, -1) + '-01', to: shiftMonth(month, 2) + '-01' });
async function readSends(brand) {
  const r = await klaviyoFor(brand, 'campaigns').catch(e => ({ data: null, error: String((e && e.message) || e) }));
  return { camps: r.error ? { error: r.error } : r.data, error: r.error || null };
}
const resultsOf = (brand, list, now) => Promise.all(list.map(e => eventResults(brand, e, { now }).catch(e2 => ({ state: 'error', stateNote: String(e2 && e2.message || e2) }))));
export async function loadCalendar(brand, month, { client = false, now = Date.now(), content = false } = {}) {
  const today = localDate(brand.tz, now);
  const first = month + '-01', last = month + '-' + String(monthLen(month)).padStart(2, '0');
  const yest = addDays(today, -1);
  /* the store by day for the closed days of the month on screen */
  const closedTo = last < yest ? last : yest;
  const salesWin = first <= closedTo ? windowFor(brand, { preset: 'custom', from: first, to: closedTo }, now) : null;
  const monthWin = windowFor(brand, { preset: 'custom', from: first, to: last < today ? last : today }, now);
  /* the new look draws first and fills in later; the old look (and the tests) wait for everything, as before */
  const fast = !!content;
  const [cal, sales, ch, board, sent] = await Promise.all([
    readCalendar(brand, today, { full: !fast }),
    salesWin ? storeSales(brand, salesWin, { compare: 'none', goal: false, breakdown: false, series: true }) : null,
    /* the change count per day is the old look's layer only */
    !fast && first <= today ? changesFor(brand, monthWin, { client, now }).catch(() => null) : null,
    /* the new look's content calendar: ads going live, from Production's cards (a failure leaves that layer empty) */
    content ? boardFor(brand.id, { client }).catch(() => null) : null,
    readSends(brand),
  ]);
  const view = forViewer(cal, { client });
  view.sends = klaviyoSends(sent.camps, { tz: brand.tz, win: sendWin(month), today, planned: cal.planned || [] }).map(s => (client ? clientSend(s) : s));
  view.sendsError = sent.error;
  view.today = today;
  const past = ranSales(view.items, today);
  const offerRows = rs => past.map((e, i) => ({ event: e, result: rs ? rs[i] : null }));
  const changesByDay = {};
  for (const r of (ch && ch.rows) || []) { const d = localDate(brand.tz, Date.parse(r.at)); changesByDay[d] = (changesByDay[d] || 0) + 1; }
  const base = { brand, month, today, cal: view, error: cal.error || null, fullError: cal.fullError || null, sales, salesByDay: new Map(((sales && sales.series) || []).map(p => [p.date, p.value])),
    changesByDay, changesState: ch ? ch.state : null, social: view.social || [],
    cards: board && board.data ? (board.data.cards || board.data.coming || []) : [], cardsError: content && !(board && board.data) ? 'Production did not answer' : null };
  if (!fast) return { ...base, offers: offerRows(await resultsOf(brand, past, now)) };
  /* after the first paint: the getting-ready steps and planned sends (the full answer), the past sales' numbers */
  const later = {
    full: readCalendar(brand, today).then(full => {
      if (full.error) return { error: full.error };
      const byId = new Map((full.items || []).map(e => [String(e.id), e]));
      const steps = new Map();
      for (const e of view.items) { const f = byId.get(String(e.id)); if (f && !client) steps.set(e.key, f.steps || []); }
      const planned = klaviyoSends(null, { win: sendWin(month), planned: full.planned || [] }).map(s => (client ? clientSend(s) : s));
      return { steps, planned, error: null };
    }).catch(e => ({ error: String((e && e.message) || e) })),
    offers: resultsOf(brand, past, now).then(offerRows),
  };
  return { ...base, offers: offerRows(null), later };
}
/** One day for the day sheet: store sales, ad spend and Store MER (a closed day or today so far). */
export async function dayNumbers(brand, date, { now = Date.now(), onScreen = null } = {}) {
  const win = windowFor(brand, { preset: 'custom', from: date, to: date }, now);
  const O = { compare: 'none', goal: false, breakdown: false, series: false };
  const [sales, spend, mer] = await Promise.all([storeSales(brand, win, O), adSpend(brand, win, O), storeMer(brand, win, O)]);
  return { win, ...dayFiguresFrom({ sales, spend, mer }, onScreen) };
}
