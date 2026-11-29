/* The goal loader of the old workers: reads the rows the one goal resolver (engine/worker/src/numbers/goals.js) needs, for
 * many brands at once, and hands them to it. The engine has the same loader over the same tables
 * (engine/worker/src/platform/goals.js), so both engines answer with one rule. account-health imports this file by path.
 *
 * The old stores stay readable during the move: the brand row (target_roas, target_cpa, goals_json), the rules doc
 * (goal_metric, goal_meta, goal_google, goal_tiktok, goal_ncpa, goal_cpl, an old target_cpa), the season answers
 * (`goals`, `war`) and phases, and the old typed War Room list (season.js STAND_BRANDS, passed as `legacy`, read last). */
import { resolveGoal, goalSet, adGoalOf, SALE_SEASON } from '../../../engine/worker/src/numbers/goals.js';
import { dayIn } from '../../../engine/worker/src/platform/time.js';

const safeJson = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };
const marks = (n, start) => Array.from({ length: n }, (_, i) => `?${i + start}`).join(',');

/** act_id -> the resolver's src. Three queries, whatever the brand count. `legacy` = { act_id: { kpi, be_new, goal } }. */
export async function goalSources(env, accts, { legacy = null } = {}) {
  const list = (accts || []).filter(a => a && a.act_id), acts = list.map(a => a.act_id);
  const out = {};
  for (const a of list) out[a.act_id] = { brand: a, rules: null, rules_by: null, rules_at: null, season: null, legacy: (legacy && legacy[a.act_id]) || null };
  if (!acts.length || !env || !env.DB) return out;
  const q1 = marks(acts.length, 1), q = marks(acts.length, 2);
  const soft = p => p.then(r => (r && r.results) || []).catch(() => []);
  const [docs, answers, phases] = await Promise.all([
    soft(env.DB.prepare(`SELECT act_id, data_json, updated_at, updated_by FROM p_br_doc WHERE line_id = '' AND key = 'rules' AND act_id IN (${q1})`).bind(...acts).all()),
    soft(env.DB.prepare(`SELECT act_id, key, value, updated_at FROM p_season_answer WHERE season = ?1 AND key IN ('goals', 'war') AND act_id IN (${q})`).bind(SALE_SEASON, ...acts).all()),
    soft(env.DB.prepare(`SELECT act_id, key, start, "end", status FROM p_season_phase WHERE season = ?1 AND key IN ('access', 'bf', 'planb', 'cm') AND act_id IN (${q})`).bind(SALE_SEASON, ...acts).all()),
  ]);
  for (const r of docs) if (out[r.act_id]) Object.assign(out[r.act_id], { rules: safeJson(r.data_json, {}), rules_by: r.updated_by || null, rules_at: r.updated_at || null });
  for (const r of answers) {
    const s = out[r.act_id]; if (!s) continue;
    s.season ??= { goals: null, war: null, phases: [], at: null };
    s.season[r.key] = r.value;
    if (!s.season.at || (r.updated_at && r.updated_at > s.season.at)) s.season.at = r.updated_at || s.season.at;
  }
  for (const r of phases) {
    const s = out[r.act_id]; if (!s) continue;
    s.season ??= { goals: null, war: null, phases: [], at: null };
    s.season.phases.push({ key: r.key, start: r.start, end: r.end, status: r.status });
  }
  return out;
}

const todayOf = (a, now) => dayIn(a && a.tz, now);

/** act_id -> goalSet (every measure and platform): what GET /api/goals answers per brand. */
export async function goalsForAccounts(env, accts, { date = null, legacy = null, now = new Date() } = {}) {
  const src = await goalSources(env, accts, { legacy });
  const out = {};
  for (const a of accts || []) if (src[a.act_id]) out[a.act_id] = goalSet(src[a.act_id], { date: date || todayOf(a, now) });
  return out;
}

/** act_id -> the ad goal a platform screen colors against (the old adGoalMap shape). */
export async function adGoalsFor(env, accts, platform = 'meta', { date = null, now = new Date() } = {}) {
  const src = await goalSources(env, accts);
  const out = {};
  for (const a of accts || []) if (src[a.act_id]) out[a.act_id] = adGoalOf(src[a.act_id], platform, { date: date || todayOf(a, now) });
  return out;
}

/** One goal for one brand. */
export async function goalFor(env, acct, measure, { platform = null, date = null, legacy = null, now = new Date() } = {}) {
  const src = (await goalSources(env, [acct], { legacy: legacy ? { [acct.act_id]: legacy } : null }))[acct.act_id];
  return resolveGoal(src, measure, { platform, date: date || todayOf(acct, now) });
}

/** The src for rules already read by brand.js rulesFor (their target_cpa is the doc's or the account's, already chosen). */
export function srcOfRules(R) {
  const r = R || {};
  return { brand: { target_roas: r.target_roas ?? null, target_cpa: r.target_cpa ?? null },
    rules: { goal_metric: r.goal_metric, goal_meta: r.goal_meta, goal_google: r.goal_google, goal_tiktok: r.goal_tiktok,
      goal_ncpa: r.goal_ncpa, goal_cpl: r.goal_cpl_auto ? 0 : r.goal_cpl } };
}
export { resolveGoal };
