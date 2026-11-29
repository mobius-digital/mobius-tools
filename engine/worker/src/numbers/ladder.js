/* The War Room ladder: one rule for the store's budget call. It is pure (no imports, no database, no env): the engine
   and both old workers import this file, so the War Room record, the Slack check-in and the page read one ladder.

   Cole's rule (Nov 28, 2026): whole-store MER (store sales / all ad spend) decides the step.
     3.5x or more   raise 100%   (over the 50% confirm line: approved only with the "I mean this jump" tick)
     3.0x to 3.49x  raise 50%
     2.5x to 2.99x  raise 25%
     under that     hold, and under break-even on both windows cut 25%
   The rungs are one per-brand setting, saved on the War Room plan (season answer `goals`): `r25`, `s50`, `s100`.
   `target` is the brand's sale goal, never a rung. Nothing saved = the defaults below.

   The ladder is tied to the goal: 25% is always the first step, and the first rung is never under the goal. When the
   goal sits over 2.5x, the first raise is at the goal and the higher rungs move up with it (goal 3.0x: 3.0, 3.6, 4.2).
   A saved rung that does not sit over the one below it is set aside (the moved-up default takes its place) and the
   ladder says so (`broken`), so the page can show it instead of quietly skipping a step.

   Guards kept from the Nov 24 rule (season.js standCall):
     no store sales = hold; under $150 of spend = too early; a raise only at or over the brand's goal;
     the lower of today and the last 6 hours picks the rung, and the last 6 hours under break-even hold a raise back;
     between the lines hold; cut 25% only when both windows sit under break-even; never a cut at or over the goal.
     The Meta side (pace, the Meta limit) stays in standing.js. */

export const LADDER_DEFAULT = Object.freeze({
  raise: Object.freeze([Object.freeze({ at: 2.5, pct: 0.25 }), Object.freeze({ at: 3.0, pct: 0.5 }), Object.freeze({ at: 3.5, pct: 1 })]),
  cut_pct: -0.25,
  confirm_over: 0.5,
});
/** Spend floors: a day under $150 is too thin to grade, a 6 hour window under $50 does not count. */
export const FLOOR = 150, FLOOR_6H = 50;
/** The saved keys, one per rung, lowest first. `target` (the goal) is not one of them. */
export const RUNG_KEYS = ['r25', 's50', 's100'];

const pos = v => { const n = typeof v === 'string' ? parseFloat(v.replace(/[$,x\s]/gi, '')) : (v == null ? NaN : +v); return Number.isFinite(n) && n > 0 ? n : null; };
const x = v => `${(Math.round(v * 100) / 100).toFixed(2)}x`;
const word = pct => `Raise ${Math.round(pct * 100)}%`;
const r2 = v => Math.round(v * 100) / 100;

/** The brand's ladder: { raise: [{at, pct}] rising, cut_pct, confirm_over, source, goal, own, broken? }.
 *  `saved` is the season answer `goals` (or an object with r25, s50, s100, or an array of the three lines). `goal` is
 *  the brand's goal MER (else the saved `target`): the first rung is never under it. */
export function ladderFor(saved, { goal = null } = {}) {
  const g = Array.isArray(saved) ? Object.fromEntries(RUNG_KEYS.map((k, i) => [k, saved[i]])) : saved && typeof saved === 'object' ? saved : {};
  const own = RUNG_KEYS.map(k => pos(g[k]));
  const gl = pos(goal) ?? pos(g.target);
  const base = LADDER_DEFAULT.raise.map(r => r.at);
  /* A saved 25% rung under the goal is not a broken ladder: the goal wins. */
  const first = Math.max(own[0] ?? base[0], gl ?? 0);
  const scale = first / base[0];
  const at = [r2(first)];
  let broken = false;
  for (let i = 1; i < base.length; i++) {
    const moved = r2(Math.max(base[i] * scale, at[i - 1] * base[i] / base[i - 1]));
    if (own[i] != null && own[i] > at[i - 1] + 1e-9) at.push(own[i]);
    else { if (own[i] != null) broken = true; at.push(moved); }
  }
  const raise = LADDER_DEFAULT.raise.map((r, i) => ({ at: at[i], pct: r.pct }));
  const n = own.filter(v => v != null).length;
  const source = n === 0 ? (scale > 1 + 1e-9 ? 'goal' : 'default') : n === own.length && !broken ? 'saved' : 'saved, rest default';
  return { cut_pct: LADDER_DEFAULT.cut_pct, confirm_over: LADDER_DEFAULT.confirm_over, raise, source, goal: gl, own, ...(broken ? { broken: true } : {}) };
}

/** The rung a MER reaches (the highest whose line it meets), or null. */
export function rungOf(ladder, mer) {
  if (mer == null) return null;
  const rs = (ladder && ladder.raise) || LADDER_DEFAULT.raise;
  let hit = null;
  for (const r of rs) if (mer >= r.at && (!hit || r.pct >= hit.pct)) hit = r;
  return hit;
}

/** The ladder for a goal: a ladder whose first rung already sits at or over the goal as is, else made again from its
 *  own lines with the goal. */
export function ladderAt(ladder, goal) {
  const gl = pos(goal);
  if (ladder && Array.isArray(ladder.raise) && ladder.raise.length) {
    if (gl == null || ladder.raise[0].at >= gl - 1e-9) return ladder;
    return ladderFor(ladder.own || ladder.raise.map(r => r.at), { goal: gl });
  }
  return ladderFor(null, { goal: gl });
}

/** Call names: 'scale' is the 50% step and 'raise' the 25% step, as the War Room record has always named them;
 *  'double' is the 100% step. */
export const CALL_WORDS = Object.freeze({ double: 'Raise 100%', scale: 'Raise 50%', raise: 'Raise 25%', hold: 'Hold', cut: 'Cut 25%' });
export const callName = pct => pct >= 1 ? 'double' : pct >= 0.5 ? 'scale' : 'raise';
/** A call that raises the budget. */
export const isRaise = call => call === 'double' || call === 'scale' || call === 'raise';

/** The 6 hour window that counts: its MER when it has $50 of spend, else null. */
export const last6Mer = (mer6, spend6) => spend6 >= FLOOR_6H && mer6 != null ? +mer6 : null;

/** The raise step for an over-goal day: the rung the lower of today and the last 6 hours reaches, held back when the
 *  last 6 hours sit under break-even. Returns { rung, judge, held: 'six' | 'rung' | null }. */
export function raiseStep({ mer, l6, ladder, line }) {
  const judge = l6 == null ? mer : Math.min(mer, l6);
  const rung = rungOf(ladder, judge);
  if (l6 != null && line != null && l6 < line) return { rung, judge, held: 'six' };
  return { rung, judge, held: rung ? null : 'rung' };
}

/** Today's call. mer/spend = the sale so far (today when the sale has not started), mer6/spend6 = the last 6 hours.
 *  goal = the brand's goal MER, hold = its hold line (else break-even `be`, else 80% of the goal). `info` is added to
 *  the reason as is. Returns { call, pct, rung, why, needs_confirm, line }. */
export function ladderCall({ mer, mer6, spend, spend6, ladder, goal, hold, be, noSales, info = '' }) {
  const L = ladderAt(ladder, goal);
  const out = (call, pct, why, more = {}) => ({ call, pct, rung: null, why, needs_confirm: pct > L.confirm_over, line: null, ...more });
  if (noSales) return out('hold', 0, 'No Triple Whale store, so Locus sees spend only. Hold.');
  if (!(spend >= FLOOR) || mer == null) return out('hold', 0, `Too early: $${Math.round(spend || 0)} of ads so far.`);
  const g = pos(goal) ?? L.raise[0].at;
  const line = pos(hold) ?? pos(be) ?? g * 0.8;
  const l6 = last6Mer(mer6, spend6);
  const head = `Store return ${x(mer)} so far${l6 == null ? '' : `, ${x(l6)} last 6 hours`}. Goal ${x(g)}, break-even ${x(line)}.`;
  if (mer >= g) {
    const s = raiseStep({ mer, l6, ladder: L, line });
    if (s.held === 'six') return out('hold', 0, `${head} Over the goal, but the last 6 hours fell under break-even. Hold for now.${info}`, { line, rung: s.rung });
    const lower = l6 != null && l6 < mer;
    if (!s.rung) return out('hold', 0, `${head} Over the goal, but ${lower ? 'the last 6 hours sit' : 'it sits'} under the first rung (${x(L.raise[0].at)}). Hold.${info}`, { line });
    const r = s.rung, by = lower ? ' on the last 6 hours (the lower window decides)' : '';
    const confirm = r.pct > L.confirm_over ? ' Over 50%: confirm the jump on the War Room page.' : '';
    return out(callName(r.pct), r.pct, `${head} At or over ${x(r.at)}${by}. ${word(r.pct)}.${confirm}${info}`, { line, rung: r });
  }
  if (mer < line && (l6 == null || l6 < line)) return out('cut', L.cut_pct, `${head} Under break-even. Cut ${Math.round(-L.cut_pct * 100)}%.${info}`, { line });
  return out('hold', 0, `${head} Between break-even and the goal. Hold.${info}`, { line });
}

/** Is a budget step from `from` to `to` over the confirm line? Budgets move in $5 steps (standing.js budgetFor rounds
 *  to the nearest $5), so a 50% step that rounds up a few dollars is still a 50% step. */
export function overConfirm(from, to, confirmOver = LADDER_DEFAULT.confirm_over) {
  const f = +from, t = +to;
  if (!(f > 0) || !Number.isFinite(t)) return false;
  const line = Math.max(f * (1 + confirmOver), Math.max(5, Math.round(f * (1 + confirmOver) / 5) * 5));
  return t > line + 1e-9;
}
