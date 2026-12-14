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
   Store MER outside a sale: the month plan's own Store MER goal when the month was planned with one
   (goals_json[month].amer, rung 'month', 'December goal 3.75x'; Yak 12-14: Rob planned 3.75x and saw 2.50x), else
   the brand goal (target_roas, Cole's goal rule) as rung 'brand' named 'Goal 2.50x (Brand settings)', else the month
   plan's sales over spend (audit 12-06: a ratio from a sales goal over a spend budget is not a MER goal, Yak's
   $25,000 over $3,000 read 8.33x). The brand goal stays the goal for ad ROAS and CPA calls.
   Goal = { measure, value, format, name, rung, source, setBy, setAt } */

import { numText } from './kit/number.js';
import { load, brandObj, enc, num } from './reads.js';
import { localDate, windowFor } from './window.js';
import { money } from './fmt.js';
import { src, SOURCES } from './sources.js';
import { merGoalForMonth } from './kit/monthpace.js';

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const FORMAT = { store_mer: 'ratio', roas: 'ratio', cpa: 'money_precise', ncpa: 'money_precise', cpl: 'money_precise', sales: 'money', spend: 'money' };
/** '2.6x', '2.25x', '$35', '$0.75' */
/* one number rule: ratio goals always print 2 decimals ('MER goal 2.50x') */
export const goalText = (measure, v) => (FORMAT[measure] === 'ratio' ? numText(+v, 'ratio') : money(v, { cents: +v % 1 !== 0 }));

const goal = (measure, value, rung, name, source, extra = {}) => ({ measure, value: value == null ? null : +value, format: FORMAT[measure] || 'ratio', name, rung, source, setBy: null, setAt: null, ...extra });
const none = measure => goal(measure, null, 'none', 'No goal set', null);

async function brandRecord(b) {
  if ('target_roas' in b || 'target_cpa' in b) return b;
  const r = await load('/api/brands', 'ah', { maxAge: 5 * 60e3 });
  return ((r.data && r.data.brands) || []).find(x => x.id === b.id) || b;
}
/* the brand's rules, or { failed: true } when the read did not answer after one retry: a failed read is never the
   same as "no platform goal" (the goal would quietly fall back to another rung and the verdicts would flip) */
async function rulesOf(b) {
  let r = await load('/api/brand/rules?act=' + enc(b.id), 'profit', { maxAge: 5 * 60e3 });
  if (!r.data && r.error) r = await load('/api/brand/rules?act=' + enc(b.id), 'profit', { maxAge: 5 * 60e3, fresh: true });
  if (!r.data && r.error) return { failed: true };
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

/* the Store MER goal the month holding `day` was planned with, or null */
async function monthMer(b, day, today) {
  const br = await load('/api/brands', 'ah', { maxAge: 5 * 60e3 });
  const rec = ((br.data && br.data.brands) || []).find(x => x && x.id === b.id);
  if (rec && rec.goals_json != null && rec.goals_json !== '') return merGoalForMonth(rec.goals_json, day.slice(0, 7));
  if (day.slice(0, 7) !== today.slice(0, 7)) return null;
  const r = await load(`/api/client?act=${enc(b.id)}&from=${day.slice(0, 8)}01&to=${day}`, 'profit', { maxAge: 5 * 60e3 });
  const c = r.data;
  return c && c.goals_planned && c.goals && num(c.goals.amer) > 0 ? +c.goals.amer : null;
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
    if (R && R.failed) return goal(measure, null, 'none', 'Goal not loaded', null, { notLoaded: true });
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

  /* store MER: a month planned WITH a Store MER goal uses it (every brand, any month: the brand record's goals_json,
     else the client read's goals.amer for the current month). The plan is the client's own number for the month. */
  if (measure === 'store_mer') {
    const v = await monthMer(b, day, today);
    if (v > 0) return goal(measure, v, 'month', `${MONTH[+day.slice(5, 7) - 1]} goal ${goalText(measure, v)}`, src('app', 'Monthly plan'));
  }

  /* store MER: the brand's goal (Brand settings, Cole's goal rule: goal ROAS 2.5, 3.0 where margin needs it) beats a
     ratio worked out from the month plan. The month plan's spend is a budget, not a matched plan: Yak December's
     $25,000 sales over a $3,000 budget made an 8.33x "goal" against the brand's 2.50x (audit 12-06). The month ratio
     stays the goal only for a brand with no goal set. */
  if (measure === 'store_mer' && num(rec.target_roas) > 0) {
    return goal(measure, +rec.target_roas, 'brand', `Goal ${goalText('store_mer', rec.target_roas)} (Brand settings)`, src('app', 'Brand settings'));
  }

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

  return none(measure);
}

/** Break-even for a measure, read from the brand data the app already reads:
     store_mer          ONE break-even everywhere (Cole 2026-12-07): computed from the same dates' costs, Store sales
                        over Gross profit (metrics.js breakEvenMerFrom over pages/plan/reads.js profitFor, the very
                        statement Plan > Profit draws), so Home, Reports, Sale day and Plan cannot disagree. win: the
                        page's window ({ from, to }); none = the last 30 days. Costs that fail their check, or no product
                        cost, give no break-even (said 'No break-even set'), never a guess. The sale plan ladder's hold
                        line rides along as holdLine (Sale day draws it as Hold, not as break-even).
     new_customer_mer   be_new on the brand's War Room row (ah /api/standing: first order pays back what it cost)
   rung 'none' otherwise (never goal / 1.25). /api/brand/rules holds no break-even field. */
export async function breakEvenFor(brand, measure, { win = null, now = null } = {}) {
  const b = brandObj(brand);
  if (b === 'all') return none(measure);
  if (measure === 'store_mer') {
    const w = win && win.from && win.to ? win : windowFor(b, { preset: '30d' }, now || Date.now());
    const [{ profitFor }, { breakEvenMerFrom }, war] = await Promise.all([import('./pages/plan/reads.js'), import('./metrics.js'), warOf(b).catch(() => null)]);
    const p = await profitFor(b, w, 'none').catch(() => null);
    const be = p && p.now && p.now.statement ? breakEvenMerFrom(p.now.statement.totals, { win: w }) : null;
    const hold = war && war.ladder ? num(war.ladder.hold) : null;
    if (be && be.value > 0) return goal(measure, be.value, 'computed', 'Break-even ' + goalText(measure, be.value), src('app', "Store sales over gross profit, these dates' costs"), { holdLine: hold > 0 ? hold : null, window: w });
    return { ...none(measure), name: 'No break-even set', stateNote: (p && p.now && p.now.statement && p.now.statement.stateNote) || (be && be.stateNote) || null };
  }
  if (measure === 'new_customer_mer') {
    const r = await load('/api/standing?act=' + enc(b.id), 'ah', { maxAge: 5 * 60e3 });
    const row = ((r.data && r.data.standing && r.data.standing.brands) || []).find(x => x.act_id === b.id);
    const v = row && num(row.be_new);
    if (v > 0) return goal(measure, v, 'brand', 'New customer break-even ' + goalText('store_mer', v), src('app', 'War Room'));
  }
  return { ...none(measure), name: 'No break-even set' };
}
