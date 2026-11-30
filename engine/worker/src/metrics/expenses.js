/* A brand's extra costs, read side only: what each comes to per day, spread over a window, and the ones
   marked "counts as ad spend" added to each day's spend. */
// from profit/worker/src/expenses.js (dayValue, spread, applyAdSpend)
import { mer } from '../numbers/defs.js';
import { dayValue, spread } from '../numbers/spend.js';

/* dayValue and spread live in the one spend rule (numbers/spend.js), so the paid pages spread extra ad costs the
   same way the money model does. */
export { dayValue, spread };

/** Add the "counts as ad spend" costs to each day's spend and work out again what rests on it. Changes the rows. */
export function applyAdSpend(rows, adByDate) {
  if (!adByDate) return rows;
  for (const r of rows || []) {
    const x = adByDate[r.date];
    if (!x || r.ad_expense != null) continue;
    r.base_spend = r.spend;
    r.ad_expense = x;
    r.spend = (r.spend || 0) + x;
    r.mer = r.spend ? mer(r.sales, r.spend) : null;
    r.amer = r.new_rev != null && r.spend ? mer(r.new_rev, r.spend) : null;
    r.cm = r.gross_profit != null ? r.gross_profit - r.spend : null;
  }
  return rows;
}
