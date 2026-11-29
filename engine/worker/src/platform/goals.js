/* The goal loader of the engine: reads the rows the one goal resolver (numbers/goals.js) needs, for many brands in one
   batch, and hands them to it. The profit worker has the same loader over the same tables (profit/worker/src/goals.js),
   so both engines answer with one rule. */
// from profit/worker/src/hub.js (adGoalMap) and season.js (seasonData answers and phases)
import { resolveGoal, goalSet, adGoalOf, SALE_SEASON } from '../numbers/goals.js';
import { safeJson } from './text.js';
import { dayIn } from './time.js';

/** brand id -> the resolver's src, for every brand given. Three statements, whatever the brand count. */
export async function goalSources(ctx, brands) {
  const list = (brands || []).filter(b => b && b.act_id);
  const acts = list.map(b => b.act_id);
  if (!acts.length) return {};
  const [docs, answers, phases] = await ctx.db.batch([
    ['platform.goalDocs', { acts }],
    ['platform.saleAnswers', { acts, season: SALE_SEASON }],
    ['platform.salePhases', { acts, season: SALE_SEASON }],
  ]);
  const out = {};
  for (const b of list) out[b.act_id] = { brand: b, rules: null, rules_by: null, rules_at: null, season: null };
  for (const r of docs) Object.assign(out[r.act_id] || {}, { rules: safeJson(r.data_json || '{}', {}), rules_by: r.updated_by || null, rules_at: r.updated_at || null });
  for (const r of answers) {
    const s = out[r.act_id];
    if (!s) continue;
    s.season ??= { goals: null, war: null, phases: [], at: null };
    s.season[r.key] = r.value;
    if (!s.season.at || (r.updated_at && r.updated_at > s.season.at)) s.season.at = r.updated_at || s.season.at;
  }
  for (const r of phases) {
    const s = out[r.act_id];
    if (!s) continue;
    s.season ??= { goals: null, war: null, phases: [], at: null };
    s.season.phases.push({ key: r.key, start: r.start, end: r.end, status: r.status });
  }
  return out;
}

/* The brand's own day, the day a goal is asked for when the caller named none. */
const todayOf = (ctx, b) => dayIn(b && b.tz, ctx.now);

/** brand id -> goalSet (every measure and platform), for GET /pw/api/goals. */
export async function loadGoals(ctx, brands, { date = null } = {}) {
  const src = await goalSources(ctx, brands);
  const out = {};
  for (const b of brands || []) if (src[b.act_id]) out[b.act_id] = goalSet(src[b.act_id], { date: date || todayOf(ctx, b) });
  return out;
}

/** brand id -> the ad goal a platform screen colors against (old adGoalMap shape). */
export async function loadAdGoals(ctx, brands, { platform = 'meta', date = null } = {}) {
  const src = await goalSources(ctx, brands);
  const out = {};
  for (const b of brands || []) if (src[b.act_id]) out[b.act_id] = adGoalOf(src[b.act_id], platform, { date: date || todayOf(ctx, b) });
  return out;
}

/** One goal for one brand. */
export async function loadGoal(ctx, brand, measure, { platform = null, date = null } = {}) {
  const src = (await goalSources(ctx, [brand]))[brand.act_id];
  return resolveGoal(src, measure, { platform, date: date || todayOf(ctx, brand) });
}
