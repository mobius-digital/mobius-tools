/* The War Room ladder: one rule for the store's budget call. It is pure (no imports, no database, no env): the engine
   and both old workers import this file, so the War Room record, the Slack check-in and the page read one ladder.

   Cole's rule (Nov 28, 2026): whole-store MER (store sales / all ad spend) decides the step.
     3.5x or more   raise 100%   (over the 50% confirm line: approved only with the "I mean this jump" tick)
     3.0x to 3.49x  raise 50%
     2.5x to 2.99x  raise 25%
     under that     hold, and under break-even on both windows cut 25%
   The rungs are one per-brand setting: the ladder keys already saved on the War Room plan (season answer `goals`:
   `target` is the 25% rung, `s50`, `s100`). Nothing saved = the defaults below.

   Guards kept from the Nov 24 rule (season.js standCall):
     no store sales = hold; under $150 of spend = too early; a raise only at or over the brand's goal;
     the last 6 hours under break-even hold a raise back; between the lines hold; cut 25% only when both windows sit
     under break-even; never a cut at or over the goal. The Meta side (pace, the Meta limit) stays in standing.js. */

export const LADDER_DEFAULT = Object.freeze({
  raise: Object.freeze([Object.freeze({ at: 2.5, pct: 0.25 }), Object.freeze({ at: 3.0, pct: 0.5 }), Object.freeze({ at: 3.5, pct: 1 })]),
  cut_pct: -0.25,
  confirm_over: 0.5,
});
/** Spend floors: a day under $150 is too thin to grade, a 6 hour window under $50 does not count. */
export const FLOOR = 150, FLOOR_6H = 50;
/** The saved keys, one per rung, lowest first. */
export const RUNG_KEYS = ['target', 's50', 's100'];

const pos = v => { const n = typeof v === 'string' ? parseFloat(v.replace(/[$,x\s]/gi, '')) : (v == null ? NaN : +v); return Number.isFinite(n) && n > 0 ? n : null; };
const x = v => `${(Math.round(v * 100) / 100).toFixed(2)}x`;
const word = pct => `Raise ${Math.round(pct * 100)}%`;

/** The brand's ladder: { raise: [{at, pct}] rising, cut_pct, confirm_over, source, broken? }.
 *  `saved` is the season answer `goals` (or any object with target, s50, s100). A rung left empty takes its default.
 *  A setting that does not rise (a 50% rung under the 25% rung) is ignored whole and flagged broken. */
export function ladderFor(saved) {
  const g = saved && typeof saved === 'object' ? saved : {};
  const own = RUNG_KEYS.map(k => pos(g[k]));
  const base = { cut_pct: LADDER_DEFAULT.cut_pct, confirm_over: LADDER_DEFAULT.confirm_over };
  const dflt = () => LADDER_DEFAULT.raise.map(r => ({ at: r.at, pct: r.pct }));
  if (own.every(v => v == null)) return { ...base, raise: dflt(), source: 'default' };
  const raise = LADDER_DEFAULT.raise.map((r, i) => ({ at: own[i] ?? r.at, pct: r.pct }));
  const rising = raise.every((r, i) => i === 0 || r.at >= raise[i - 1].at);
  if (!rising) return { ...base, raise: dflt(), source: 'default', broken: true };
  return { ...base, raise, source: own.every(v => v != null) ? 'saved' : 'saved, rest default' };
}

/** The rung a MER reaches (the highest whose line it meets), or null. Equal lines: the bigger step wins. */
export function rungOf(ladder, mer) {
  if (mer == null) return null;
  const rs = (ladder && ladder.raise) || LADDER_DEFAULT.raise;
  let hit = null;
  for (const r of rs) if (mer >= r.at && (!hit || r.pct >= hit.pct)) hit = r;
  return hit;
}

/** Call names: 'scale' is the 50% step and 'raise' the 25% step, as the War Room record has always named them;
 *  'double' is the 100% step. */
export const CALL_WORDS = Object.freeze({ double: 'Raise 100%', scale: 'Raise 50%', raise: 'Raise 25%', hold: 'Hold', cut: 'Cut 25%' });
export const callName = pct => pct >= 1 ? 'double' : pct >= 0.5 ? 'scale' : 'raise';

/** Today's call. mer/spend = the sale so far (today when the sale has not started), mer6/spend6 = the last 6 hours.
 *  goal = the brand's goal MER, hold = its hold line (else break-even `be`, else 80% of the goal). `info` is added to
 *  the reason as is. Returns { call, pct, rung, why, needs_confirm, line }. */
export function ladderCall({ mer, mer6, spend, spend6, ladder, goal, hold, be, noSales, info = '' }) {
  const L = ladder && Array.isArray(ladder.raise) ? ladder : ladderFor(null);
  const out = (call, pct, why, more = {}) => ({ call, pct, rung: null, why, needs_confirm: pct > L.confirm_over, line: null, ...more });
  if (noSales) return out('hold', 0, 'No Triple Whale store, so Locus sees spend only. Hold.');
  if (!(spend >= FLOOR) || mer == null) return out('hold', 0, `Too early: $${Math.round(spend || 0)} of ads so far.`);
  const g = pos(goal) ?? L.raise[0].at;
  const line = pos(hold) ?? pos(be) ?? g * 0.8;
  const l6 = spend6 >= FLOOR_6H && mer6 != null ? mer6 : null;
  const head = `Store return ${x(mer)} so far${l6 == null ? '' : `, ${x(l6)} last 6 hours`}. Goal ${x(g)}, break-even ${x(line)}.`;
  const l6Ok = l6 == null || l6 >= line;
  if (mer >= g) {
    const r = rungOf(L, mer);
    if (!r) return out('hold', 0, `${head} Over the goal, under the first rung (${x(L.raise[0].at)}). Hold.${info}`, { line });
    if (!l6Ok) return out('hold', 0, `${head} Over the goal, but the last 6 hours fell under break-even. Hold for now.${info}`, { line, rung: r });
    const confirm = r.pct > L.confirm_over ? ' Over 50%: confirm the jump on the War Room page.' : '';
    return out(callName(r.pct), r.pct, `${head} At or over ${x(r.at)}. ${word(r.pct)}.${confirm}${info}`, { line, rung: r });
  }
  if (mer < line && (l6 == null || l6 < line)) return out('cut', L.cut_pct, `${head} Under break-even. Cut ${Math.round(-L.cut_pct * 100)}%.${info}`, { line });
  return out('hold', 0, `${head} Between break-even and the goal. Hold.${info}`, { line });
}

/** Is a budget step from `from` to `to` over the confirm line? */
export function overConfirm(from, to, confirmOver = LADDER_DEFAULT.confirm_over) {
  const f = +from, t = +to;
  return f > 0 && Number.isFinite(t) && t / f - 1 > confirmOver + 1e-9;
}
