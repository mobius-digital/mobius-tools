/* NUMBERS AUDIT NUM-2 (2026-12-01): the pure rules behind the hourly re-pull of yesterday's Meta ad rows
   (worker.js adSettlePass). Kept apart so they can be tested without loading the whole worker. */

/** Yesterday's ad rows are short of Meta's own account total by more than $1 and 0.5%: re-pull them. */
export const adDayShort = (adSpend, acctSpend) => +acctSpend > 0 && (+acctSpend - (+adSpend || 0)) > Math.max(1, 0.005 * +acctSpend);

/** At most this many failed re-pulls per account and day; then the day waits for the next nightly (RESYNC_DAYS). */
export const AD_SETTLE_MAX_TRIES = 3;

/** Count one failed re-pull of `day` for `act` in `tries` ({ act: { day, n } }, mutated; a new day starts at 1).
    Returns the count. */
export function noteTry(tries, act, day) {
  const t = tries[act] && tries[act].day === day ? tries[act] : { day, n: 0 };
  t.n += 1;
  tries[act] = t;
  return t.n;
}
