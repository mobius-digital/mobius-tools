/* NUMBERS AUDIT NUM-2 (2026-12-01): the pure rule behind the hourly re-pull of yesterday's Meta ad rows
   (worker.js adSettlePass). Kept apart so it can be tested without loading the whole worker. */

/** Yesterday's ad rows are short of Meta's own account total by more than $1 and 0.5%: re-pull them. */
export const adDayShort = (adSpend, acctSpend) => +acctSpend > 0 && (+acctSpend - (+adSpend || 0)) > Math.max(1, 0.005 * +acctSpend);
