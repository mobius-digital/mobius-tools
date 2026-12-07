/* Plan: the sample world's answers for the routes with no fixture in pages/_sample (data.js is not edited):
     /api/forecast, /api/plan, /api/season, /api/calendar, /api/customers (headline), and the cost fields /api/client
     carries live (the fixture has sales and spend only). Northlake Golf has everything; Copper Kettle Pets fails its
     cost check (Profit held back); Summit Sticks has no goal typed for the month (planned: false).
   Numbers agree with the fixtures: costs are worked from the fixture's own sales and spend, so Profit's Store sales and
   Ad spend are Home's. Sample only: the worker never sees this. */

import { addDays } from '../../window.js';

const NL = 'brand_northlake_golf', CK = 'brand_copper_kettle_pets', SS = 'brand_summit_sticks';
const r2 = n => Math.round(n * 100) / 100;
const ok = v => v != null && isFinite(+v);
const monthLen = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
const prevMonth = ym => { const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 2, 1, 12)); return d.toISOString().slice(0, 7); };

/** /api/forecast for the month holding `day`: the rest of the budget spent, and the pace so far carried on. */
export function sampleForecast(act, { mtd, last7, plan, day } = {}) {
  if (!ok(mtd) || !day) return { month: day ? day.slice(0, 7) : null, projected: null, at_current_pace: null };
  const ym = day.slice(0, 7), dim = monthLen(ym), left = dim - +day.slice(8, 10);
  const perDay = ok(last7) ? last7 / 7 : mtd / Math.max(1, +day.slice(8, 10));
  const pace = r2(mtd + perDay * left);
  return { account: { act_id: act }, month: ym, days_in_month: dim, days_elapsed: dim - left, days_remaining: left,
    basis: { days: 28, from: addDays(day, -28), to: addDays(day, -1) },
    projected: r2(mtd + perDay * 1.06 * left), goal: plan && plan.sales ? plan.sales : null, gap: plan && plan.sales ? r2(mtd + perDay * 1.06 * left - plan.sales) : null,
    at_current_pace: { sales: pace, gap: plan && plan.sales ? r2(pace - plan.sales) : null } };
}

const HIST = [[1.0, 1.0], [0.92, 0.9], [0.71, 0.74], [0.64, 0.66], [0.6, 0.62], [0.66, 0.66], [0.58, 0.61], [0.55, 0.57]];
/** /api/plan?act&month: planned (a goal typed for that month), the goals and the past months. */
/* Goals saved on Plan in the sample world (PUT /api/plan sends nothing there): kept for the tab's life so a save shows. */
const SAVED = new Map();
/* goals.amer = the month's Store MER goal (the stored key keeps its old name; see model.js goalFromAnswer) */
export function sampleSaveGoals(act, month, g) { SAVED.set(act + '|' + month, { sales: +g.sales, spend: g.spend != null ? +g.spend : null, amer: g.amer != null ? +g.amer : null, total: g.total != null && +g.total > 0 ? +g.total : null, derive: g.derive || 'mer' }); }
export function samplePlanAnswer(act, month, today = null) {
  const cur = today ? today.slice(0, 7) : month;
  const saved = SAVED.get(act + '|' + month) || null;
  /* the current month is planned for two of the three brands; a month ahead only once somebody saves it */
  const planned = !!saved || (act !== SS && month <= cur);
  const base = act === CK ? { sales: 48000, spend: 24000 } : act === SS ? { sales: 120000, spend: 36000 } : { sales: 380000, spend: 105000 };
  /* the live shape: 8 months ENDING at the month asked (that one partial), an empty month as { month, empty: true } */
  let m = month;
  const row = (ym, s, p, partial) => { const sales = r2(base.sales * 0.93 * s), spend = r2(base.spend * 0.95 * p);
    return { month: ym, days: partial ? 1 : monthLen(ym), days_in_month: monthLen(ym), partial, sales, spend, cm: r2(sales * 0.515 - spend), mer: r2(sales / spend) }; };
  const history = [row(month, 0.03, 0.03, true)];
  for (const [s, p] of HIST.slice(0, 6)) { m = prevMonth(m); history.push(row(m, s, p, false)); }
  m = prevMonth(m); history.push({ month: m, empty: true });
  const status = month < cur ? 'past' : month === cur ? 'current' : 'future';
  /* a typed goal carries who set it for which month (worker goalStamp), the provenance planIsReal reads */
  const set = { month, via: 'plan', at: '2026-11-01T15:00:00Z' };
  /* the whole-business goal: Northlake (Amazon seller) has one this month; the others only once somebody saves one */
  const total = saved ? saved.total : act !== CK && act !== SS && month === cur ? Math.round(base.sales * 1.08) : null;
  const goals = saved ? { sales: saved.sales, spend: saved.spend, amer: saved.amer, ...(total ? { total } : {}), set } : planned ? { ...base, amer: r2(base.sales / base.spend), ...(total ? { total } : {}), set } : null;
  /* what the data says (the worker's ctx): returning orders a day and acquisition MER from the last 28 days, the
     revenue basis from the last complete month */
  const last = history.find(r => !r.partial && !r.empty);
  const ctx = { days_in_month: monthLen(month), returning_per_day: r2(base.sales * 0.31 / 30), amer: act === CK ? 1.42 : act === SS ? 2.18 : 2.46, margin: 0.515,
    measured: { returning_per_day: r2(base.sales * 0.31 / 30), amer: act === CK ? 1.42 : act === SS ? 2.18 : 2.46, margin: 0.515 }, overrides: {},
    sources: { trailing_days: 28, trailing_from: null, trailing_to: null, margin_month: last ? last.month : null, basis_month: last ? last.month : null } };
  return { account: { act_id: act }, month, status, planned, goals, history, ctx,
    basis: last ? { sales: last.sales, label: last.month + ' actual', month: last.month } : null,
    plan: saved ? { assumptions_json: JSON.stringify({ derive: saved.derive }) } : null, current_month: cur };
}

/** /api/season?act: the dated phases (notes on the Pace chart, the sale band on the month grid). */
export function sampleSeason(act) {
  const phases = act === CK ? [{ key: 'bf', name: 'Black Friday weekend', start: '2026-11-23', end: '2026-11-30', status: 'done' }]
    : [{ key: 'bf', name: 'Black Friday weekend', start: '2026-11-26', end: '2026-11-30', status: 'done' },
      { key: 'cm', name: 'Cyber week', start: '2026-12-01', end: '2026-12-04', status: 'live' },
      { key: 'gift', name: 'Holiday gifting', start: '2026-12-05', end: '2026-12-17', status: 'planned' }];
  return { accounts: [{ act_id: act, phases }] };
}

/** /api/calendar?act&from&to(&lite=1). Dated from today so the strip always has something: a sale that ended, one
    running, a launch, an ad push with no offer, sends (one planned), and the getting-ready steps (full answer only). */
export function sampleCalendar(act, today, { lite = false } = {}) {
  const d = n => addDays(today, n);
  const step = (key, label, due, state, who) => ({ key, label, due, who, state, note: state === 'done' ? 'Done' : state === 'late' ? 'Not done yet' : 'Open' });
  let items = [
    { id: 'cal1', src: 'season', act, name: 'Early Black Friday', kind: 'sale', start: d(-30), end: d(-14), status: 'conf', offer: '20% off sitewide for the list', channels: ['paid', 'email'], by: 'the Black Friday plan' },
    { id: 'cal2', src: 'season', act, name: 'Black Friday weekend', kind: 'sale', start: d(-5), end: d(-1), status: 'conf', offer: 'Buy one get one on every wedge', channels: ['paid', 'email', 'sms'], by: 'the Black Friday plan' },
    { id: 'cal3', src: 'cal', act, name: 'Cyber week', kind: 'sale', start: d(0), end: d(3), status: 'conf', offer: '25% off putters', channels: ['paid', 'email'], by: 'Maya' },
    { id: 'cal4', src: 'cal', act, name: 'Winter Wedge drop', kind: 'drop', start: d(4), end: d(4), status: 'pen', offer: 'Three new finishes', channels: ['paid', 'email', 'organic'], by: 'Dev' },
    { id: 'cal5', src: 'cal', act, name: 'Holiday gift guide push', kind: 'adpush', start: d(10), end: d(17), status: 'miss', offer: null, channels: ['paid'], by: 'Maya' },
  ];
  if (act === CK) items = items.filter(e => e.id === 'cal2' || e.id === 'cal4');
  if (act === SS) items = items.filter(e => e.id === 'cal1');
  const steps = e => (e.start <= today ? [] : e.id === 'cal4'
    ? [step('offer', 'Offer written', d(-3), 'done', 'Maya'), step('assets', 'Photos in', d(-2), 'done', 'the client'), step('briefs', 'Briefs out', d(-1), 'done', 'Maya'),
      step('built', 'Ads built', d(1), 'done', 'Dev'), step('email', 'Email scheduled', d(3), 'open', 'Sam'), step('loaded', 'Ads loaded', d(3), 'open', 'Dev')]
    : [step('offer', 'Offer written', d(2), 'open', 'Maya'), step('briefs', 'Briefs out', d(3), 'open', 'Maya'), step('built', 'Ads built', d(6), 'open', 'Dev')]);
  const LBL = { drop: 'Drop or launch', sale: 'Sale or offer', adpush: 'Ad push' };
  const out = items.map(e => ({ ...e, kind_label: LBL[e.kind], steps: lite ? [] : steps(e), editable: e.src === 'cal' }));
  const brands = [{ id: act, name: act === NL ? 'Northlake Golf' : act === CK ? 'Copper Kettle Pets' : 'Summit Sticks', channel: 'C0SAMPLE01', team: { strat: 'Maya', buyer: 'Dev' } }];
  const social = act === SS ? [] : [
    { id: 'sp1', act, day: d(-3), hm: '09:30', status: 'posted', caption: 'Black Friday is on: buy one wedge, get one free', plats: ['instagram', 'facebook'] },
    { id: 'sp2', act, day: d(1), hm: '12:00', status: 'scheduled', caption: 'Three new Winter Wedge finishes land Friday', plats: ['instagram', 'tiktok'] },
    { id: 'sp3', act, day: d(6), hm: '18:00', status: 'scheduled', caption: 'Gift guide: the five clubs golfers asked for', plats: ['instagram'] },
  ];
  if (lite) return { today, from: d(-60), to: d(150), brands: brands.map(b => ({ id: b.id, name: b.name })), items: out, emails: [], social };
  const emails = act === SS ? [] : [
    { act, date: d(-2), name: 'Black Friday last call', channel: 'email' },
    { act, date: d(0), name: 'Cyber week is live', channel: 'email' },
    { act, date: d(0), name: 'Cyber week: 25% off putters', channel: 'sms' },
  ];
  const planned = act === SS ? [] : [{ act, date: d(2), time: '10:00', channel: 'email', name: 'Cyber week ends tomorrow', audience: 'Engaged 90 days', status: 'build', source: null }];
  return { today, from: d(-60), to: d(150), brands, items: out, emails, planned, social };
}

/** The cost check per brand (/api/overview accounts[].cost_health). Copper Kettle Pets fails it. */
export function sampleCostHealth(act) {
  if (act === CK) return { act_id: act, verdict: 'broken', reason: 'Product costs are missing on 12 of the last 30 days, so profit would read too high.', days: 30, checked_at: null };
  return { act_id: act, verdict: 'good', reason: null, days: 30, blended: 0.52, checked_at: null };
}

/** The cost fields /api/client carries live, worked from the answer's own sales and spend, by day; the totals are
    the sum of the days. spendRows: the Ad spend metric's days ({ date, value }), so the store read's spend is the
    platforms' (Home's) number and no gap note shows in the sample.
    costs (sample only, from ?costs= in the address, sampleCostsFlag): 'nofixed' = no fixed cost lines (Net profit shows
    profit after ads, before fixed costs); 'nocogs' = no product cost and no fixed costs (the worker's gross profit then
    leaves product cost out). */
export function withSampleCosts(answer, { spendRows = null, spendTotal = null, act = NL, costs = null } = {}) {
  if (!answer || !Array.isArray(answer.rows)) return answer;
  /* the days of the Ad spend metric, scaled so they add up to its value (its custom and hub rows have no days) */
  const rs = spendRows ? spendRows.reduce((a, p) => a + (ok(p.value) ? +p.value : 0), 0) : 0;
  const k = ok(spendTotal) && rs > 0 ? spendTotal / rs : 1;
  let sp = spendRows && rs > 0 ? new Map(spendRows.map(p => [p.date, ok(p.value) ? r2(p.value * k) : null])) : null;
  /* no day series for the metric (Copper Kettle, no Triple Whale): its total spread over the days by sales share */
  if (!sp && ok(spendTotal)) {
    const st = answer.rows.reduce((a, r) => a + (ok(r.sales) ? +r.sales : 0), 0);
    if (st > 0) sp = new Map(answer.rows.map(r => [r.date, ok(r.sales) ? r2(spendTotal * r.sales / st) : null]));
  }
  const rows = answer.rows.map(r => {
    if (!ok(r.sales)) return r;
    const s = +r.sales, spend = sp && ok(sp.get(r.date)) ? +sp.get(r.date) : +r.spend || 0;
    /* one day in seven carries a stock write-down, so the sample has a day that lost money after ads */
    const cogs = costs === 'nocogs' ? 0 : r2(s * (+String(r.date).slice(8, 10) % 7 === 3 ? 0.7 : 0.34)), ship = r2(s * 0.07), handling = r2((+r.orders || 0) * 1.2), fees = r2(s * 0.029);
    const gp = r2(s - cogs - ship - handling - fees);
    return { ...r, spend, cogs, ship_cost: ship, handling, fees, gross_profit: gp, cm: r2(gp - spend) };
  });
  const sum = k => r2(rows.reduce((a, r) => a + (ok(r[k]) ? +r[k] : 0), 0));
  const t = { ...(answer.totals || {}) };
  for (const k of ['sales', 'spend', 'cogs', 'ship_cost', 'handling', 'fees', 'gross_profit', 'cm']) t[k] = sum(k);
  const days = rows.length || 1;
  const fixed = act === NL && costs !== 'nofixed' && costs !== 'nocogs' ? { total: r2(days * 230), items: [
    { id: 1, name: 'Warehouse rent', category: 'rent', kind: 'monthly', rate: 4800, amount: r2(days * 160) },
    { id: 2, name: 'Software', category: 'software', kind: 'monthly', rate: 2100, amount: r2(days * 70) }], ad_total: 0, ad_items: [] } : { total: 0, items: [], ad_total: 0, ad_items: [] };
  /* the costs are worked from the rows' own sales, so on an online store only read they are already the online store's
     (the worker's web_costs 'scaled'); without it Profit holds every figure back in the sample world */
  return { ...answer, rows, totals: t, fixed, margin_pct: null, ...(answer.scope && answer.scope.webOnly ? { web_costs: 'scaled' } : {}) };
}

/** The sample world's cost case from the address (?sample=1&costs=nofixed or nocogs), to show the Net profit tile's
    states; null everywhere else (node, the real app). */
export function sampleCostsFlag() {
  try { const v = new URLSearchParams(location.search).get('costs'); return v === 'nofixed' || v === 'nocogs' ? v : null; } catch { return null; }
}

/** /api/customers?act&months=3: the headline the first order block reads. Copper Kettle Pets has no Triple Whale. */
export function sampleCustomers(act, today) {
  if (act === CK) return { account: { act_id: act }, headline: null, window: { days: 90, from: addDays(today, -90), to: addDays(today, -1) }, have: false };
  return { account: { act_id: act }, months: [], margin_pct: null, window: { days: 90, from: addDays(today, -90), to: addDays(today, -1) },
    headline: { cac: 39.81, new_aov: 87.02, margin: 0.52, first_order_gp: 45.25, first_order_cm: 5.44, new_orders: 2210, thin: false } };
}
