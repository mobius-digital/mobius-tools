/* GET /pw/api/goals: every goal of one brand (or all the caller's brands), each with its rung and source, from the one
   goal resolver (numbers/goals.js) through the kernel loader. The same rule the old profit worker answers with. */
// from profit/worker/src/worker.js (GET /api/goals) and profit/worker/src/goals.js (goalsForAccounts)
import { fail } from '../platform/errors.js';
import { isDay } from '../platform/time.js';
import { loadGoals } from '../platform/goals.js';

export async function listGoals(ctx, input) {
  const date = isDay(input.query.date) ? input.query.date : null;
  let accts;
  if (ctx.scope.brand) {
    const b = await ctx.brands.one(ctx.scope.brand);
    if (!b || +b.demo === 1) fail(404, 'unknown account');
    accts = [b];
  } else {
    accts = await ctx.brands.list({ active: true });
  }
  const G = await loadGoals(ctx, accts, { date });
  return { date, accounts: accts.map(a => ({ act_id: a.act_id, name: a.name, currency: a.currency, tz: a.tz || null, goals: G[a.act_id] || null })) };
}
