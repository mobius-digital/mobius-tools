/* The ad goal a platform screen colors against: the one goal resolver (numbers/goals.js) through the kernel loader,
   the platform goal first when it is in the brand's main measure, then the brand's own. */
// from profit/worker/src/hub.js (adGoalMap) and profit/worker/src/brand.js (rulesFor, goalOf, LEAD_CPL)
import { loadAdGoals } from '../platform/goals.js';

/** brand id -> { metric, cpa, roas, ncpa, cpl, cpl_lo, cpl_auto }. Three statements for every brand. */
export async function adGoals(ctx, brands, platform = 'meta') {
  return loadAdGoals(ctx, brands, { platform });
}
