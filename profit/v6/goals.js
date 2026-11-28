/* The goal resolver. goalFor(brand, measure, { platform, date, from, preset }) -> Goal; first match wins, rung says which:
     sale      the whole window (from..date) inside a live sale, measure store_mer or sales: the sale plan's target
               (pw /api/season/war)
     platform  a platform given: goal_meta / goal_google / goal_tiktok in the brand's goal measure, goal_ncpa,
               goal_cpl (pw /api/brand/rules)
     brand     target_roas, target_cpa (ah /api/brands)
     month     sales, spend and store_mer, when the month is planned (pw /api/client goals, goals_planned). The
               worker only answers the brand's CURRENT month, so a date in another month gets no month goal.
               On Month to date the goal is the whole month's and its name says "full month".
     none      value null, 'No goal set'. Never a default, never sample data.
   A store MER goal and an ad ROAS goal are different measures: store_mer never takes target_roas silently. When
   only the brand ROAS goal exists it comes back as rung 'brand' named 'Goal ROAS 2.5x (no store goal set)'.
   Goal = { measure, value, format, name, rung, source, setBy, setAt } */

import { load, brandObj, enc, num } from './reads.js';
import { localDate } from './window.js';
import { money } from './fmt.js';
import { src, SOURCES } from './sources.js';

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const FORMAT = { store_mer: 'ratio', roas: 'ratio', cpa: 'money_precise', ncpa: 'money_precise', cpl: 'money_precise', sales: 'money', spend: 'money' };
/** '2.6x', '2.25x', '$35', '$0.75' */
export const goalText = (measure, v) => (FORMAT[measure] === 'ratio' ? (+(+v).toFixed(2)) + 'x' : money(v, { cents: +v % 1 !== 0 }));

const goal = (measure, value, rung, name, source, extra = {}) => ({ measure, value: value == null ? null : +value, format: FORMAT[measure] || 'ratio', name, rung, source, setBy: null, setAt: null, ...extra });
const none = measure => goal(measure, null, 'none', 'No goal set', null);

async function brandRecord(b) {
  if ('target_roas' in b || 'target_cpa' in b) return b;
  const r = await load('/api/brands', 'ah', { maxAge: 5 * 60e3 });
  return ((r.data && r.data.brands) || []).find(x => x.id === b.id) || b;
}
async function rulesOf(b) {
  const r = await load('/api/brand/rules?act=' + enc(b.id), 'profit', { maxAge: 5 * 60e3 });
  return r.data ? r.data.rules || r.data : null;
}
async function warOf(b) {
  const r = await load('/api/season/war?act=' + enc(b.id), 'profit', { maxAge: 5 * 60e3 });
  return r.data && !r.data.empty ? r.data : null;
}
/** The sale running on a date, or null. */
export async function saleOn(brand, date) {
  const b = brandObj(brand);
  if (b === 'all') return null;
  const war = await warOf(b);
  const s = war && war.sale;
  return s && s.start && s.end && date >= s.start && date <= s.end ? { ...s, war } : null;
}

export async function goalFor(brand, measure, { platform, date, from, preset, now } = {}) {
  const b = brandObj(brand);
  if (b === 'all') return none(measure);
  const today = localDate(b.tz, now || Date.now());
  const day = date || today;

  /* 1. sale: only when the window sits inside the sale (a whole-sale goal never lands on a window that only ends in it) */
  if (measure === 'store_mer' || measure === 'sales') {
    const sale = await saleOn(b, day);
    if (sale && (!from || from >= sale.start)) {
      const metric = measure === 'store_mer' ? 'mer' : 'revenue';
      const t = num(((sale.war.goals_list || []).find(g => g.metric === metric) || {}).target);
      if (t > 0) return goal(measure, t, 'sale', 'Sale goal ' + goalText(measure, t), src('app', 'Sale plan'));
    }
  }

  /* 2. platform */
  if (platform && ['roas', 'cpa', 'ncpa', 'cpl'].includes(measure)) {
    const R = await rulesOf(b);
    if (R) {
      const p = num(R['goal_' + platform]);
      const main = R.goal_metric || 'cpa';
      const pname = (SOURCES[platform] || { name: platform }).name;
      if (p > 0 && main === measure) return goal(measure, p, 'platform', `${pname} goal ${goalText(measure, p)}`, src(platform, 'Brand settings'));
      if (measure === 'ncpa' && num(R.goal_ncpa) > 0) return goal(measure, +R.goal_ncpa, 'platform', 'Goal per new customer ' + goalText(measure, R.goal_ncpa), src(platform, 'Brand settings'));
      if (measure === 'cpl' && num(R.goal_cpl) > 0) return goal(measure, +R.goal_cpl, 'platform', 'Lead goal ' + goalText(measure, R.goal_cpl) + (R.goal_cpl_auto ? ' (agency band)' : ''), src(platform, 'Brand settings'));
    }
  }

  /* 3. brand */
  const rec = await brandRecord(b);
  if (measure === 'roas' && num(rec.target_roas) > 0) return goal(measure, +rec.target_roas, 'brand', 'Goal ROAS ' + goalText('roas', rec.target_roas), src('app', 'Brand settings'));
  if (measure === 'cpa' && num(rec.target_cpa) > 0) return goal(measure, +rec.target_cpa, 'brand', 'Goal CPA ' + goalText('cpa', rec.target_cpa), src('app', 'Brand settings'));

  /* 4. month: the current month only (the worker answers no other) */
  if (['sales', 'spend', 'store_mer'].includes(measure) && day.slice(0, 7) === today.slice(0, 7)) {
    const from = day.slice(0, 8) + '01';
    const r = await load(`/api/client?act=${enc(b.id)}&from=${from}&to=${day}`, 'profit', { maxAge: 5 * 60e3 });
    const c = r.data;
    if (c && c.goals_planned && c.goals) {
      const mname = MONTH[+day.slice(5, 7) - 1];
      const gs = num(c.goals.sales), gp = num(c.goals.spend);
      const v = measure === 'sales' ? gs : measure === 'spend' ? gp : gs > 0 && gp > 0 ? gs / gp : null;
      /* a sum goal next to a part month says it is the whole month's (a ratio needs no such word) */
      const part = preset === 'mtd' && measure !== 'store_mer' ? ' (full month)' : '';
      if (v > 0) return goal(measure, v, 'month', `${mname} goal ${goalText(measure, v)}${part}`, src('app', 'Monthly plan'), part ? { fullMonth: true } : {});
    }
  }

  /* store MER with only an ad ROAS goal: say what it is compared with */
  if (measure === 'store_mer' && num(rec.target_roas) > 0) {
    return goal(measure, +rec.target_roas, 'brand', `Goal ROAS ${goalText('roas', rec.target_roas)} (no store goal set)`, src('app', 'Brand settings'));
  }
  return none(measure);
}

/** Break-even for a measure: the sale plan's hold line (pw /api/season/war war.thresholds.hold), store MER only.
    /api/brand/rules holds no break-even field. rung 'none' otherwise (never goal / 1.25). */
export async function breakEvenFor(brand, measure) {
  const b = brandObj(brand);
  if (b === 'all') return none(measure);
  if (measure === 'store_mer') {
    const war = await warOf(b);
    const hold = war && war.war && war.war.thresholds && num(war.war.thresholds.hold);
    if (hold > 0) return goal(measure, hold, 'sale', 'Break-even ' + goalText(measure, hold), src('app', 'Sale plan'));
  }
  return { ...none(measure), name: 'No break-even set' };
}
