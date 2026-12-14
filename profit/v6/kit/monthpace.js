/* Month pace: ONE component and ONE plan number for Home and Reports (review.json "Month pace", both areas).
     monthPlan(brand, day)      -> { sales, spend, month, source, state }  the plan of the month holding `day`, from the
                                   brand's goals_json (planForMonth), never another month's plan. A
                                   sale goal never stands in for the month plan, so Home, Reports and Plan print the
                                   same figure.
     paceRow({ value, plan })   -> { share, fill, over, text }   pure: share of plan, the bar fill (capped at 100%)
     monthGone(day)             -> 0..1  the share of the month gone by the end of `day`
     monthPaceRows({ rows: [{ label, value, plan, kind: 'sales'|'spend', format }], day, label })
                                -> the two progress bars. Each bar: month to date as a share of the plan; the tick is
                                   how much of the month has gone. A bar past 100% stays full with a clean end cap and
                                   prints "158% of plan" (no triangle). Ad spend over its plan says "Over", never in green.
   Read only: GETs through reads.js load (the brands read, the client read as a fallback). */

import { h, addStyles } from '../kit.js';
import { load, enc, num } from '../reads.js';
import { numText } from './number.js';
import { hbar } from './bar.js';
import { src } from '../sources.js';
import { localDate } from '../window.js';

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/* A month's plan from the brand's goals_json (the same rule as the workers' goalplan.js monthPlanned): the month's
   own "YYYY-MM" key, else "default" while default still covers that month (up to DEFAULT_LAST_MONTH, and only while
   no later month has a key). A month with neither has no plan. Pure. */
export const DEFAULT_LAST_MONTH = '2026-11';
export function planForMonth(goalsJson, ym) {
  let g = goalsJson;
  if (typeof g === 'string') { try { g = JSON.parse(g); } catch { g = null; } }
  if (!g || typeof g !== 'object' || !/^\d{4}-\d{2}$/.test(ym || '')) return null;
  const own = g[ym];
  if (own && typeof own === 'object' && own.sales != null) return { sales: num(own.sales), spend: num(own.spend) };
  const d = g.default;
  const covers = ym <= DEFAULT_LAST_MONTH && d && typeof d === 'object' && d.sales != null && !Object.keys(g).some(k => /^\d{4}-\d{2}$/.test(k) && k > ym);
  return covers ? { sales: num(d.sales), spend: num(d.spend) } : null;
}

/* The month's store MER goal (goals_json[ym].amer, the key the Plan page saves the month's Store MER goal under; Cole
   12-07 naming), by the same month rule as planForMonth: the month's own key, else "default" while it still covers
   the month. null when the month has no explicit MER goal. Pure. */
export function merGoalForMonth(goalsJson, ym) {
  let g = goalsJson;
  if (typeof g === 'string') { try { g = JSON.parse(g); } catch { g = null; } }
  if (!g || typeof g !== 'object' || !/^\d{4}-\d{2}$/.test(ym || '')) return null;
  const own = g[ym];
  if (own && typeof own === 'object' && own.sales != null) return num(own.amer) > 0 ? +own.amer : null;
  if (!planForMonth(g, ym)) return null;
  return num(g.default && g.default.amer) > 0 ? +g.default.amer : null;
}

/** The month's plan for the month holding `day`. The brand record's goals_json answers for any month; the client
    read's goals (which always carry the CURRENT month) only stand in when the record has no goals_json and `day`
    is in the current month, so a past report never prints this month's plan. */
export async function monthPlan(brand, day) {
  if (!brand || brand === 'all' || !day) return { sales: null, spend: null, month: null, source: null, state: 'none' };
  const ym = day.slice(0, 7);
  const month = MONTH[+day.slice(5, 7) - 1];
  const out = p => {
    const sales = p && p.sales > 0 ? p.sales : null, spend = p && p.spend > 0 ? p.spend : null;
    return { sales, spend, month, source: src('app', null, 'Month plan'), state: sales || spend ? 'ok' : 'none' };
  };
  const br = await load('/api/brands', 'ah', { maxAge: 5 * 60e3 });
  const rec = ((br.data && br.data.brands) || []).find(x => x && x.id === brand.id);
  if (rec && rec.goals_json != null && rec.goals_json !== '') return out(planForMonth(rec.goals_json, ym));
  if (ym !== localDate(brand.tz).slice(0, 7)) return { sales: null, spend: null, month, source: null, state: br.error ? 'error' : 'none' };
  const from = day.slice(0, 8) + '01';
  const r = await load(`/api/client?act=${enc(brand.id)}&from=${from}&to=${day}`, 'profit', { maxAge: 5 * 60e3 });
  const c = r.data;
  if (!c) return { sales: null, spend: null, month, source: null, state: r.error ? 'error' : 'none' };
  return out(c.goals_planned && c.goals ? { sales: num(c.goals.sales), spend: num(c.goals.spend) } : null);
}

/** The share of the month gone by the end of `day` (day 29 of 30 -> 0.967). */
export function monthGone(day) {
  if (!day) return null;
  const dim = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate();
  return Math.min(1, +day.slice(8, 10) / dim);
}

/** One pace row as numbers: share of plan, the bar fill capped at full, and whether it ran past the plan. */
export function paceRow({ value, plan, format = 'money' }) {
  if (value == null || !isFinite(+value)) return null;
  const has = plan != null && +plan > 0;
  const share = has ? +value / +plan : null;
  const text = has ? `${numText(+value, format)} of ${numText(+plan, format)}` : numText(+value, format);
  return { share, fill: has ? Math.min(1, share) : null, over: has && share > 1, text };
}

/** The share of plan in words: "158% of plan" (spend past its plan adds " · Over"). Pure. */
export function paceWord(p, kind) {
  if (!p || p.share == null) return null;
  return `${Math.round(p.share * 100)}% of plan` + (p.over && kind === 'spend' ? ' · Over' : '');
}

const CSS = `
.mpc { display: grid; gap: var(--sp-4); }
.mpc-r { display: grid; gap: 6px; }
.mpc-h { display: flex; align-items: baseline; justify-content: space-between; gap: var(--sp-3); flex-wrap: wrap; }
.mpc-h b { font-weight: 500; font-size: var(--fs-13); }
.mpc-h span { font-size: var(--fs-13); font-variant-numeric: tabular-nums; color: var(--ink-2); }
.mpc-h .mpc-w { font-weight: 600; color: var(--ink); }
.mpc-bar { position: relative; }
.mpc-bar .bk-h { width: 100%; }
.mpc-bar .bk-h > .bk { border-radius: var(--bar-r); }
.mpc-f { margin: 0; font-size: var(--fs-12); color: var(--muted); }
`;

/** The two progress bars. day: today (the tick); rows: Store sales and Ad spend with their plan. */
export function monthPaceRows({ rows = [], day, label = 'Month pace' } = {}) {
  addStyles('kit-monthpace', CSS);
  const gone = monthGone(day);
  const dim = day ? new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate() : null;
  const list = rows.map(r => {
    const p = paceRow(r);
    if (!p) return h('div', { class: 'mpc-r' }, h('div', { class: 'mpc-h' }, h('b', null, r.label), h('span', null, r.missing || 'No data')));
    /* '$80,000 of $50,000 · 160% of plan' (Cole 11-30, fix 8): the share is printed in words, no triangle marker at
       the bar's end; a bar past its plan stays full with a clean rounded end cap. Spend over plan adds "Over", never green */
    const word = paceWord(p, r.kind);
    const bar = p.fill != null ? h('div', { class: 'mpc-bar' + (p.over ? ' over' : '') },
      hbar({ value: p.fill, max: 1, height: 12, tick: gone, tickLabel: `Day ${+day.slice(8, 10)} of ${dim}`, label: `${r.label}, share of plan`, format: 'pct' })) : null;
    return h('div', { class: 'mpc-r', role: 'group', 'aria-label': `${r.label}: ${p.text}${word ? ' ' + word : ''}` },
      h('div', { class: 'mpc-h' }, h('b', null, r.label), h('span', null, p.text, word ? h('span', { class: 'mpc-w' }, ' · ' + word) : null)),
      bar || h('p', { class: 'mpc-f' }, 'No plan set'));
  });
  return h('div', { class: 'mpc', role: 'group', 'aria-label': label }, ...list,
    gone != null ? h('p', { class: 'mpc-f' }, `Tick: day ${+day.slice(8, 10)} of ${dim}`) : null);
}
