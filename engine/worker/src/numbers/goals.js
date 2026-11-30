/* The one goal resolver. Six places held a goal (the brand row, the brand rules doc, the month plan, the season
   answers `goals` and `war`, a list typed in season.js), so screens showed different goals for one brand.
   Every route now asks this file. It is pure (no imports, no database, no env): the engine and both old workers
   import the same file, and each side only loads the rows.

   src = { brand: { act_id, target_roas, target_cpa, goals_json, updated_at },
           rules: <p_br_doc 'rules' data> | null, rules_by, rules_at,
           season: { goals: <answers.goals>, war: <answers.war>, phases: [stored p_season_phase rows], at } | null,
           legacy: { kpi, be_new, goal } | null }          the old typed list, War Room only, read last, never written
   Order, first match wins, and the answer names its rung:
     1 sale      the live sale plan, when `date` is inside the sale and the measure is mer or sales
     2 platform  goal_meta / goal_google / goal_tiktok, when a platform is asked and the measure is the brand's main one
     3 brand     target_roas, target_cpa, goal_ncpa, goal_cpl (lead band when none), goal_mer (else target_roas)
     4 month     the month plan: mer = sales goal / spend goal, only when that month was planned
     5 legacy    the old typed list, flagged legacy: true
     6 not set   value null. Never a default, never sample data. */
// from profit/worker/src/brand.js (rulesFor, goalOf, LEAD_CPL), hub.js (adGoalMap), season.js (goalsOf, saleOf, warGoals,
// STAND_BRANDS reads), engine metrics/series.js (goalsFor, defaultCovers, monthPlanned)

export const MEASURES = ['mer', 'roas', 'cpa', 'ncpa', 'cpl', 'sales', 'spend', 'be_mer', 'be_new'];
export const MAIN_MEASURES = ['cpa', 'ncpa', 'roas', 'cpl'];
export const PLATFORMS = ['meta', 'google', 'tiktok'];
/** The agency's cost per lead band: under lo is cheap, up to hi is on goal. */
export const LEAD_BAND = { lo: 0.5, hi: 0.75 };

/* A goal is a number over 0. Brand rows and the rules doc are read as numbers (as rulesFor did); the season answers are
   typed text, so they are read the way season.js num() did ('$150,000', '2.5x'). */
const pos = v => { const n = +v; return Number.isFinite(n) && n > 0 ? n : null; };
const typed = v => { const n = parseFloat(String(v ?? '').replace(/[$,%\s]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
const obj = v => {
  if (v && typeof v === 'object') return v;
  if (typeof v !== 'string' || !v) return {};
  try { const j = JSON.parse(v); return j && typeof j === 'object' ? j : {}; } catch { return {}; }
};
const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

/* ---------- the month plan (brands.goals_json) ---------- */
/** Months up to this one may still be planned by the legacy `default` key. */
export const DEFAULT_LAST_MONTH = '2026-11';
export function defaultCovers(g, ym) {
  if (!g || typeof g !== 'object' || !(ym <= DEFAULT_LAST_MONTH)) return false;
  const d = g.default;
  if (!(d && typeof d === 'object' && d.sales != null)) return false;
  return !Object.keys(g).some(k => /^\d{4}-\d{2}$/.test(k) && k > ym);
}
/** A month is planned when its own key has a sales goal, or `default` holds this month's goal. */
export function monthPlanned(g, ym) {
  if (!g || typeof g !== 'object') return false;
  const own = g[ym];
  if (own && typeof own === 'object' && own.sales != null) return true;
  return defaultCovers(g, ym);
}
/* What a month with no plan of its own inherits: the most recent month before it that has one. */
function inheritedGoals(g, ym) {
  const months = Object.keys(g).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
  const prior = months.filter(k => k < ym).pop();
  if (prior) return g[prior] || {};
  const d = g.default || {};
  if (months.some(k => k > ym)) return d.cm_pct != null ? { cm_pct: d.cm_pct } : {};
  return d;
}
/** The month's goals as the old goalsFor read them (inherited, then default when it covers, then the month's own). */
export function monthGoalsOf(goalsJson, ym) {
  const g = obj(goalsJson);
  return { ...inheritedGoals(g, ym), ...(defaultCovers(g, ym) ? g.default : {}), ...(g[ym] || {}) };
}

/* ---------- the sale plan (p_season_answer `goals`, `war`, p_season_phase) ---------- */
const SALE_KEYS = ['access', 'bf', 'planb', 'cm'];
/* The phases of the sale as the season template has them before anyone edits one (season.js TPL). */
const SALE_TEMPLATE = [
  { key: 'access', start: '2026-11-26', end: '2026-11-26', status: 'missing' },
  { key: 'bf', start: '2026-11-27', end: '2026-11-30', status: 'missing' },
  { key: 'planb', start: '2026-11-27', end: '2026-11-30', status: 'skip' },
];
const BF = '2026-11-27';
/** The season the sale plan rows are filed under (season.js SEASON). */
export const SALE_SEASON = '2026';
const shift = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** The sale window: the War Room plan's dates, else the sale phases (stored over the template), else Nov 26 to 30.
 *  Same answer as season.js saleOf. */
export function saleWindow(war, stored) {
  const w = obj(war);
  if (w.sale && isDay(w.sale.start) && isDay(w.sale.end)) return { start: w.sale.start, end: w.sale.end, set: 1 };
  const rows = Array.isArray(stored) ? stored : [];
  const phases = SALE_TEMPLATE.map(t => rows.find(r => r && r.key === t.key) || t)
    .concat(rows.filter(r => r && SALE_KEYS.includes(r.key) && !SALE_TEMPLATE.some(t => t.key === r.key)));
  const ps = phases.filter(p => SALE_KEYS.includes(p.key) && p.status !== 'skip' && p.start);
  if (!ps.length) return { start: shift(BF, -1), end: shift(BF, 3) };
  const start = ps.map(p => p.start).sort()[0], end = ps.map(p => p.end || p.start).sort().pop();
  return { start: start < shift(BF, -7) ? shift(BF, -1) : start, end: end > shift(BF, 10) ? shift(BF, 3) : end };
}
/** The sale plan's own targets: { start, end, mer, sales, be, hold }. The War Room list first, then the season goals.
 *  Never the brand's goal ROAS (that is the brand rung, not the plan's). */
export function salePlanOf(season) {
  if (!season) return null;
  const war = obj(season.war), g = obj(season.goals);
  const list = Array.isArray(war.goals) ? war.goals.filter(x => x && x.metric) : [];
  const fromList = m => typed((list.find(x => x.metric === m) || {}).target);
  const win = saleWindow(war, season.phases);
  return { start: win.start, end: win.end, set: win.set || 0,
    mer: fromList('mer') ?? typed(g.target), sales: fromList('revenue') ?? typed(g.bf), be: typed(g.be), hold: typed(g.hold),
    from: fromList('mer') != null ? 'war' : 'goals' };
}

/* ---------- the resolver ---------- */
const answer = (measure, platform, rung, value, source, more = {}) =>
  ({ value: value ?? null, measure, platform: platform || null, rung, source, set_by: null, set_at: null, ...more });
const mainOf = rules => (MAIN_MEASURES.includes(rules.goal_metric) ? rules.goal_metric : 'cpa');

function brandRung(src, rules, measure) {
  const b = src.brand || {}, by = { set_by: src.rules_by || null, set_at: src.rules_at || null };
  if (measure === 'roas' && pos(b.target_roas)) return ['Brand goal ROAS', pos(b.target_roas), {}];
  /* A rules doc still carrying target_cpa is the old Brand info copy; it wins until it is moved onto the brand. */
  if (measure === 'cpa' && pos(rules.target_cpa)) return ['Brand goal cost per sale', pos(rules.target_cpa), by];
  if (measure === 'cpa' && pos(b.target_cpa)) return ['Brand goal cost per sale', pos(b.target_cpa), {}];
  if (measure === 'ncpa' && pos(rules.goal_ncpa)) return ['Brand goal cost per new customer', pos(rules.goal_ncpa), by];
  if (measure === 'cpl') return pos(rules.goal_cpl) ? ['Brand goal cost per lead', pos(rules.goal_cpl), by]
    : ['The agency lead band (no lead goal set)', LEAD_BAND.hi, { auto: true }];
  if (measure === 'mer' && pos(rules.goal_mer)) return ['Brand goal MER', pos(rules.goal_mer), by];
  if (measure === 'mer' && pos(b.target_roas)) return ['Brand goal ROAS, used as the MER goal', pos(b.target_roas), {}];
  if (measure === 'be_mer' && pos(rules.be_mer)) return ['Brand break-even MER', pos(rules.be_mer), by];
  if (measure === 'be_new' && pos(rules.be_new)) return ['Brand break-even new-customer MER', pos(rules.be_new), by];
  return null;
}

function monthRung(src, measure, date) {
  if (!['mer', 'sales', 'spend'].includes(measure) || !isDay(date)) return null;
  const ym = date.slice(0, 7), g = obj((src.brand || {}).goals_json);
  if (!monthPlanned(g, ym)) return null;
  const m = monthGoalsOf(g, ym), sales = pos(m.sales), spend = pos(m.spend);
  if (measure === 'sales') return sales ? [`Month plan for ${ym}`, sales] : null;
  if (measure === 'spend') return spend ? [`Month plan for ${ym}`, spend] : null;
  return sales && spend ? [`Month plan for ${ym} (sales goal over spend goal)`, sales / spend] : null;
}

const LEGACY = { mer: 'kpi', be_new: 'be_new', sales: 'goal' };

/** One goal: { value, measure, platform, rung, source, set_by, set_at }. `date` is a brand day ('YYYY-MM-DD'). */
export function resolveGoal(src, measure, { platform = null, date = null } = {}) {
  const s = src || {}, rules = obj(s.rules), p = PLATFORMS.includes(platform) ? platform : null;
  if (!MEASURES.includes(measure)) return answer(measure, p, 'none', null, 'not set');
  const plan = salePlanOf(s.season);
  if (plan && isDay(date) && date >= plan.start && date <= plan.end) {
    const v = measure === 'mer' ? plan.mer : measure === 'sales' ? plan.sales : measure === 'be_mer' ? plan.be : null;
    if (v) return answer(measure, p, 'sale', v, `Sale plan (${plan.start} to ${plan.end})`, { set_at: s.season.at || null, sale: { start: plan.start, end: plan.end } });
  }
  if (p && measure === mainOf(rules) && pos(rules[`goal_${p}`])) {
    return answer(measure, p, 'platform', pos(rules[`goal_${p}`]), `${p === 'meta' ? 'Meta' : p === 'google' ? 'Google' : 'TikTok'} goal`,
      { set_by: s.rules_by || null, set_at: s.rules_at || null });
  }
  const b = brandRung(s, rules, measure);
  if (b) return answer(measure, p, 'brand', b[1], b[0], b[2]);
  const m = monthRung(s, measure, date);
  if (m) return answer(measure, p, 'month', m[1], m[0]);
  /* The saved ladder break-even holds outside the sale too (it is the brand's own number, saved on the plan page). */
  if (measure === 'be_mer' && plan && plan.be) return answer(measure, p, 'brand', plan.be, 'Break-even on the sale plan');
  const lk = LEGACY[measure], lv = s.legacy && lk ? pos(s.legacy[lk]) : null;
  if (lv) return answer(measure, p, 'legacy', lv, 'Old typed list (season.js), to be moved into the sale plan', { legacy: true });
  return answer(measure, p, 'none', null, 'not set');
}

const slim = g => ({ value: g.value, rung: g.rung, source: g.source, set_by: g.set_by, set_at: g.set_at, auto: !!g.auto, legacy: !!g.legacy });

/** Every measure and platform in one object, what GET /api/goals answers per brand. */
export function goalSet(src, { date = null } = {}) {
  const out = { metric: mainOf(obj((src || {}).rules)), date };
  for (const m of MEASURES) out[m] = slim(resolveGoal(src, m, { date }));
  for (const p of PLATFORMS) {
    out[p] = {};
    for (const m of MAIN_MEASURES) out[p][m] = slim(resolveGoal(src, m, { platform: p, date }));
  }
  const ym = isDay(date) ? date.slice(0, 7) : null, g = obj(((src || {}).brand || {}).goals_json);
  const mg = ym ? monthGoalsOf(g, ym) : {};
  out.month = { month: ym, planned: ym ? monthPlanned(g, ym) : false, sales: ym && monthPlanned(g, ym) ? pos(mg.sales) : null,
    spend: ym && monthPlanned(g, ym) ? pos(mg.spend) : null };
  const plan = salePlanOf((src || {}).season);
  out.sale = plan ? { start: plan.start, end: plan.end, set: plan.set, mer: plan.mer, sales: plan.sales, be: plan.be, hold: plan.hold,
    live: isDay(date) && date >= plan.start && date <= plan.end } : null;
  out.lead_band = { ...LEAD_BAND };
  return out;
}

/** The ad goal a Meta (or Google, TikTok) screen colors against, in the old adGoalMap shape:
 *  { metric, cpa, roas, ncpa, cpl, cpl_lo, cpl_auto }. The platform goal in the brand's main measure first. */
export function adGoalOf(src, platform = 'meta', { date = null } = {}) {
  /* The lead goal was never platform aware on these screens, so it is read without the platform. */
  const v = m => resolveGoal(src, m, { platform, date }).value || null, cpl = resolveGoal(src, 'cpl', { date });
  return { metric: mainOf(obj((src || {}).rules)), cpa: v('cpa'), roas: v('roas'), ncpa: v('ncpa'), cpl: cpl.value || null,
    cpl_lo: LEAD_BAND.lo, cpl_auto: !!cpl.auto };
}
