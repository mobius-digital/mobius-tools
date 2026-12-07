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

/** An ad's own status on the tree (audit line 10): on, off, gone (archived or deleted) or unknown (Meta has not sent
    it yet; never drawn as Off). -> { state, on, can, word } */
export function adStatusOf(status) {
  const s = String(status || '').trim().toUpperCase();
  if (!s) return { state: 'unknown', on: false, can: false, word: 'Status not read yet' };
  const st = switchState(s);
  if (!st.can) return { state: 'gone', on: false, can: false, word: s === 'DELETED' ? 'Deleted' : 'Archived' };
  if (st.on) return { state: 'on', on: true, can: true, word: 'On' };
  /* Meta's effective status: the ad's own switch is on, its ad set or campaign is off (Ads Manager draws it the same) */
  if (s === 'ADSET_PAUSED' || s === 'CAMPAIGN_PAUSED') return { state: 'held', on: true, can: true, word: 'On, but its ' + (s === 'ADSET_PAUSED' ? 'ad set' : 'campaign') + ' is off' };
  return { state: 'off', on: false, can: true, word: 'Off' };
}
