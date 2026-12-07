/* v7 campaign tables (the plan, step 3, the new look only): the pure half, no DOM, runs in node (tests/v7tables.mjs).
   Triple Whale's plain table won: rows carry numbers only (no bars, no goal ticks, no sparklines), an on or off switch
   and an inline daily budget for someone who may write. The UI half is v7-table.js (cells) and v7-write.js (writes).
     goalTone(v, goal, lower)      the goal read as plain words on the number: { tone: 'under'|'met'|null, word }
     parseAmount(text)             what someone typed in a budget cell -> dollars or null
     budgetStep(from, text)        { amount, change, big, same, invalid, pct } for a typed budget (big over 50%)
     carriesBudget(row, campaign)  a CBO campaign, or an ABO ad set (its campaign has no budget): the row whose budget moves
     canSwitch(row)                the row can be turned on or off from the switch (not archived or deleted)
     controlsFor(session, brand)   who sees switches and budget cells (the act-model rule: never a client, a viewer,
                                   See as client or a hands off brand)
     clientWhy(...)                the plain line the client reads on their Updates page for a change made in a row
     googleBody / googleUndo       the /api/google/write bodies (pause, resume, budget only; the worker refuses the rest)
     budgetText(v, cur)            a budget in a cell or the confirm: cents when it has them ($171.50), else whole ($171) */

import { canWrite, BIG } from './act-model.js';
import { goalRead } from './model.js';

export { BIG };
const num = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
const LEVEL = { ad: 'ad', adset: 'ad set', campaign: 'campaign' };
const usd = (v, cur = 'USD') => {
  const n = +v;
  const whole = Math.abs(n - Math.round(n)) < 0.005;
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur || 'USD', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(n); }
  catch { return '$' + (whole ? Math.round(n) : n.toFixed(2)); }
};
export { usd as moneyText };
export const budgetText = (v, cur = 'USD') => (v == null || v === '' || !isFinite(+v) ? '' : usd(v, cur));

/** The goal read on a number, as words (never color alone). lower: a lower number is better (CPA, cost per lead).
    -> { tone: 'under' | 'met' | null, word: 'under' | 'over' | null }. A total row or no goal reads nothing. */
export function goalTone(v, goal, lower = false) {
  const x = num(v), g = num(goal);
  if (x == null || g == null) return { tone: null, word: null };
  const bad = lower ? x > g : x < g;
  return bad ? { tone: 'under', word: lower ? 'over' : 'under' } : { tone: 'met', word: null };
}

/** A typed budget: "$1,250", "1250.5", " 900 " -> dollars, rounded to cents; anything else null. */
export function parseAmount(text) {
  const t = String(text == null ? '' : text).replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(t)) return null;
  const v = Math.round(+t * 100) / 100;
  return v > 0 ? v : null;
}

/** The step from a budget to what was typed. big: more than 50% either way (the house line, act-model BIG). */
export function budgetStep(from, text) {
  const amount = parseAmount(text);
  const f = num(from);
  if (amount == null) return { amount: null, invalid: true, same: false, big: false, change: null, pct: '' };
  if (f != null && Math.abs(amount - f) < 0.005) return { amount, invalid: false, same: true, big: false, change: 0, pct: '' };
  const change = f > 0 ? (amount - f) / f : null;
  return { amount, invalid: false, same: false, big: change != null && Math.abs(change) > BIG, change, pct: change == null ? '' : (change >= 0 ? '+' : '') + Math.round(change * 100) + '%' };
}

/** Does this row hold the daily budget that moves when it changes? A campaign with its own budget (CBO), or an ad set
    in a campaign with none (ABO). An ad, an ad set under a campaign budget, or a lifetime-only row: no. */
export function carriesBudget(row, campaign = null) {
  if (!row || !(num(row.budget) > 0)) return false;
  if (row.level === 'campaign') return true;
  if (row.level === 'adset') return !(campaign && num(campaign.budget) > 0);
  return false;
}

/** On or off from the switch: Meta (ACTIVE, PAUSED, CAMPAIGN_PAUSED...) or Google (ENABLED, PAUSED). Archived,
    deleted or removed rows cannot come back from here. */
export function switchState(status) {
  const s = String(status || '').toUpperCase();
  if (!s || /ARCHIVED|DELETED|REMOVED/.test(s)) return { can: false, on: false };
  return { can: true, on: s === 'ACTIVE' || s === 'ENABLED' };
}
export const canSwitch = row => !!row && ['campaign', 'adset', 'ad'].includes(row.level || 'campaign') && switchState(row.status).can;

/** Who sees the row controls: the same rule as every write on Ads (act-model canWrite), and only on a list that
    loaded (a failed list never offers a switch on rows it does not have). */
export function controlsFor(session, brand, { failed = false } = {}) {
  return !failed && canWrite(session, brand);
}

/** The line the client reads for a change made from a row (Updates page, client_why). Plain, no dashes. */
export function clientWhy({ kind, level, name, from = null, to = null, cur = 'USD', platform = 'Meta' }) {
  const what = (platform === 'Google' ? 'the Google campaign' : 'the ' + (LEVEL[level] || 'campaign')) + (name ? ' "' + String(name).slice(0, 120) + '"' : '');
  if (kind === 'pause') return 'Turned off ' + what + '.';
  if (kind === 'resume') return 'Turned on ' + what + '.';
  if (kind === 'budget') {
    const dir = from != null && to != null ? (to > from ? 'Raised' : 'Lowered') : 'Set';
    return dir + ' the daily budget on ' + what + (from != null ? ' from ' + usd(from, cur) : '') + ' to ' + usd(to, cur) + ' a day.';
  }
  return 'Changed ' + what + '.';
}

/* ---------- Google (POST /api/google/write, account-health google.js adsCampaignWrite): pause, resume, budget ---------- */
/** The body for a Google row change. dry: Google answers what it would do (before, after) and writes nothing.
    expect: the old value the dry run read (the worker refuses when Google moved since). why: the client line (client_why),
    sent with the real write only; the worker logs it in the Change Log and the client's Updates page (2026-12-02). */
export function googleBody(act, row, kind, { amount = null, dry = false, expect = null, why = '' } = {}) {
  return { act, kind, object: String(row.id), ...(kind === 'budget' ? { amount: Math.round(+amount * 100) / 100 } : {}), ...(expect ? { expect } : {}), ...(dry ? { dry: true } : {}),
    ...(why && !dry ? { client_why: String(why) } : {}) };
}
/** The fallback undo when a write came back with no log id (the sample world before the log): the same write back.
    A logged write (write: 'xw_...') undoes through meta.undo instead, so the Change Log marks it undone. */
export function googleUndo(act, row, before) {
  if (before && before.budget != null) return { act, kind: 'budget', object: String(row.id), amount: +before.budget };
  const on = String((before && before.status) || '').toUpperCase() === 'ENABLED';
  return { act, kind: on ? 'resume' : 'pause', object: String(row.id) };
}
/** Is the row a Google campaign whose budget can change here? Not shared (it moves every campaign on it), daily only. */
export const googleBudgetOk = row => !!row && num(row.budget) > 0 && !row.budgetShared;

/* ---------- Ads > Meta, the page's one verdict (audit 2026-12-06, group A line 16) ---------- */
/** "Is Meta paying back?" by one rule that agrees with the ROAS and CPA tiles beside it: Yes only when every goal that
    is set is met; when ROAS and CPA disagree the line says both, with the gap. fmt: { ratio, money } text formatters.
    -> { tone: 'good' | 'bad' | 'mixed' | null, text } or null (no ROAS to read). */
export function paybackLine({ roas, goal, cpa, goalCost, fmt }) {
  const r = num(roas), g = num(goal), c = num(cpa), gc = num(goalCost);
  if (r == null) return null;
  if (g == null && gc == null) return { tone: null, text: fmt.ratio(r) + ' ROAS. No Meta goal set yet.' };
  const roasPart = g != null ? fmt.ratio(r) + ' ROAS against a ' + fmt.ratio(g) + ' goal' : fmt.ratio(r) + ' ROAS';
  const cpaPart = c != null && gc != null ? fmt.money(c) + ' CPA against ' + fmt.money(gc) : null;
  const both = [roasPart, cpaPart].filter(Boolean).join(', ') + '.';
  const roasOk = g == null ? null : r >= g;
  const cpaOk = c == null || gc == null ? null : c <= gc;
  /* nothing could be judged (a CPA goal and no orders, so no CPA): neutral, never a green Yes on 0.00x */
  if (roasOk === null && cpaOk === null) return { tone: null, text: r > 0 ? fmt.ratio(r) + ' ROAS. No CPA yet to judge against the goal.' : 'No sales yet in these dates.' };
  if (roasOk !== false && cpaOk !== false) return { tone: 'good', text: 'Yes: ' + both };
  if (roasOk !== true && cpaOk !== true) return { tone: 'bad', text: 'Not yet: ' + both };
  /* ROAS and CPA disagree: the line says which, and by how much, so it never contradicts a tile */
  if (roasOk) return { tone: 'mixed', text: 'Yes on ROAS, but CPA is ' + fmt.money(c - gc) + ' over goal: ' + both };
  return { tone: 'mixed', text: 'Yes on CPA, but ROAS is under goal: ' + both };
}

/** Who counted the sales on this page, for the source badge: 'meta' when the read is Meta's own count (no Triple
    Whale for the brand, the platform model, or a results source of Meta), else 'tw'. Never a Triple Whale badge on
    Meta's number (audit line 17, VetriPaws). */
export function resultsBadge({ model, noTw = false, resultsId = null } = {}) {
  if (noTw || model === 'platform' || resultsId === 'meta') return 'meta';
  return 'tw';
}

/** Meta's review and issue states for an ad. The sync stores PAUSED for any ad whose own switch is off, so one of
    these means the ad's own switch is ON (a just-launched ad sits in review): the switch reads on, the state is a label. */
export const AD_REVIEW = { PENDING_REVIEW: 'In review', IN_PROCESS: 'Processing', PREAPPROVED: 'Preapproved', WITH_ISSUES: 'Has issues', DISAPPROVED: 'Disapproved', PENDING_BILLING_INFO: 'Billing issue' };

/** An ad's own status on the tree (audit line 10): on, held (its ad set or campaign is off), review (on, with Meta's
    review or issue state as a label), off, gone (archived or deleted) or unknown (Meta has not sent it yet; never drawn
    as Off). -> { state, on, can, word, label } */
export function adStatusOf(status) {
  const s = String(status || '').trim().toUpperCase();
  if (!s) return { state: 'unknown', on: false, can: false, word: 'Status not read yet', label: null };
  const st = switchState(s);
  if (!st.can) return { state: 'gone', on: false, can: false, word: s === 'DELETED' ? 'Deleted' : 'Archived', label: null };
  if (st.on) return { state: 'on', on: true, can: true, word: 'On', label: null };
  /* Meta's effective status: the ad's own switch is on, its ad set or campaign is off (Ads Manager draws it the same) */
  if (s === 'ADSET_PAUSED' || s === 'CAMPAIGN_PAUSED') return { state: 'held', on: true, can: true, word: 'On, but its ' + (s === 'ADSET_PAUSED' ? 'ad set' : 'campaign') + ' is off', label: null };
  if (AD_REVIEW[s]) return { state: 'review', on: true, can: true, word: 'On. ' + AD_REVIEW[s] + ' at Meta', label: AD_REVIEW[s] };
  return { state: 'off', on: false, can: true, word: 'Off', label: null };
}

/** Too early to judge an ad (the ad call rules: 2x the goal CPA spent AND 3 days live). Its ROAS and CPA are not painted
    against the goal until then (audit line 36: $5 ads read red "0.00x, under goal"). With a ROAS goal only, the cost per
    order that would meet it (the account's AOV / goal ROAS) stands in for the goal CPA, so a small ad still waits for
    its spend; with neither, an ad of unknown age waits for SPEND_FLOOR. */
export const SPEND_FLOOR = 50;
export function adEarly(ad, { goal = null, goalCost = null, aov = null } = {}) {
  if (!ad || ad.lead) return false;
  const g = num(goal), gc = num(goalCost), a = num(aov);
  const cost = gc != null ? gc : g > 0 && a > 0 ? a / g : null;
  const read = goalRead({ spend: ad.spend, roas: ad.roasShown ?? ad.roas, cpa: ad.cpaShown ?? ad.cpa, age: ad.age, purchases: ad.purchases }, { goal: g, goalCost: cost });
  if (read.state === 'early') return true;
  if (num(ad.age) == null && cost == null && !(num(ad.spend) >= SPEND_FLOOR)) return true;
  return false;
}

/** The tree's Total row and its "Not tied to one campaign" line (audit lines 37, 38). The Total spend is the Spend
    tile's (Meta's account figure) when the rows cover the same dates; what the rows do not hold of the total spend,
    sales and orders rides on the gap line, so the rows always add up to the Total. Lead campaigns count in spend only.
    -> { totSpend, gap: { spend, sales, orders } | null } (null: nothing to show, under $1 / 1 order everywhere) */
export function treeTotals({ rows = [], total = {}, tileSpend = null, same = true } = {}) {
  const t = total || {};
  const sum = (k, all) => rows.reduce((s, r) => s + (num(r[k]) != null && (all || !r.lead) ? +r[k] : 0), 0);
  const totSpend = same && num(tileSpend) != null ? +tileSpend : num(t.spend);
  const spend = totSpend != null ? totSpend - sum('spend', true) : 0;
  const sales = num(t.revenue) != null ? +t.revenue - sum('revenue', false) : 0;
  const orders = num(t.purchases) != null ? +t.purchases - sum('purchases', true) : 0;
  const gap = spend >= 1 || sales >= 1 || orders >= 1 ? { spend: spend >= 1 ? spend : null, sales: sales >= 1 ? sales : null, orders: orders >= 1 ? orders : null } : null;
  return { totSpend, gap };
}
