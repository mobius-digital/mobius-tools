/* The call engine wrapper: one door for every call a page or the chat shows. v6 does not re-judge; it reads the
   engines that exist and puts them in one shape (Call, spec 2.2).
     ad, ad set and campaign calls   ah /api/buyer-list?act=      rule rows origin 'rules', AI rows origin 'ai'
     the brand's call on a sale day  ah /api/standing + calls-war.js brandCalls, origin 'war_room'
   Applied to every call before it is returned, AI or not:
     1. a New people / prospecting ad set or campaign is never cut for weak ROAS: it becomes 'Needs new ads'
     2. a spend minimum is never suggested: that row is dropped
     3. nothing inside its wait window is cut: under 2x the goal cost spent it reads 'Wait' (the server already holds sets under 3 days)
   Expiry: a rules call ends with the Central day it was made; a War Room call when the next check-in is due or a
   budget change is newer than it. An expired or hands off call keeps its words and loses its action.
   v6 never sends an action. */

import { load, brandObj, enc, num, okNum } from './reads.js';
import { isSample } from './data.js';
import { session } from './session.js';
import { goalFor, goalText } from './goals.js';
import { windowFor, localDate, addDays } from './window.js';
import { modeFor, filterCalls } from './modes.js';
import { brandCalls, central, CALL_WORD, CADENCE_DEFAULT } from './calls-war.js';
import { SAMPLE_AGE } from './reads.js';

const KIND = { raise: 'raise', scale: 'scale', cut: 'cut', trim: 'trim', refresh: 'refresh', tidy: 'hold', keep: 'keep', note: 'keep', wait: 'wait', hold: 'hold' };
/* The buyer list's own row kinds (buyerlist.js), read before the card kind. minoff takes a minimum OFF (the rule
   allows that), so it is a hold in its own words; fix is a quiet note; stalled a hold; creator a raise. ai reads
   its card. launch rows are not calls. */
const ROW_KIND = { scale: 'scale', cut: 'cut', trim: 'trim', refresh: 'refresh', mixed: 'keep', minoff: 'hold', stalled: 'hold', creator: 'raise', fix: 'keep' };
const LABEL = { raise: 'Raise', scale: 'Scale', cut: 'Cut', trim: 'Trim', refresh: 'Refresh', hold: 'Hold', keep: 'Keep', wait: 'Wait', mixed: 'Mixed' };
const TONE = { raise: 'good', scale: 'good', cut: 'bad', trim: 'warn', refresh: 'warn', hold: 'quiet', keep: 'quiet', wait: 'quiet', mixed: 'warn' };
const DIR = { raise: 1, scale: 1, cut: -1, trim: -1 };
const WORD = { raise: 'raise', scale: 'scale', cut: 'cut', trim: 'trim', refresh: 'new ads', hold: 'hold', keep: 'keep', wait: 'wait' };
const PROSPECTING = /new people|prospect/i;
const MINIMUM = /minimum|min spend|min_spend/i;
const WAIT_X = 2;
/* the AI's own rows, by ai_type, when the card has no kind (buyerlist.js AI_CARD) */
const AI_KIND = { budget: 'raise', scale: 'raise', leads: 'raise', cut: 'cut', relaunch: 'keep', tracking: 'keep', other: 'keep' };

/** The end of the Central day a moment falls in (ms). */
export function endOfCentralDay(ms) {
  const next = addDays(localDate('America/Chicago', ms), 1);
  for (const h of [5, 6]) { const t = Date.parse(next + `T0${h}:00:00Z`); if (localDate('America/Chicago', t) === next && localDate('America/Chicago', t - 3600e3) !== next) return t; }
  return Date.parse(next + 'T06:00:00Z');
}
const brandById = id => (session().brands || []).find(b => b.id === id) || null;
const asOfMs = v => (isSample() ? Date.now() - SAMPLE_AGE : Date.parse(v) || null);

/* ---------- buyer list rows -> Call ---------- */
async function rowToCall(r, ctx) {
  const card = r.card || {};
  if (r.kind === 'launch') return null;
  const origin = r.kind === 'ai' ? 'ai' : 'rules';
  /* A row the AI changed carries the AI's action, why, card AND move (buyerai.js applyAI overwrites do, ad_id, level,
     suggested_budget); the rule's own words sit in r.rule, its ids are gone. So the row shows the AI's words in every
     mode, tagged aiChanged, as v5 does: what the row shows is what Yes sends. The rule's words stay in `rule`. */
  const ruleWords = r.changed && r.rule && typeof r.rule === 'object' ? r.rule : null;
  const text = { do: card.do || r.action || '', why: card.because || r.why || '' };
  /* hard rule 2: never a spend minimum (taking one off is allowed) */
  if (r.kind !== 'minoff' && (r.kind === 'min_spend' || MINIMUM.test(text.do) || MINIMUM.test(r.action || ''))) return null;
  const brand = ctx.brand !== 'all' ? ctx.brand : brandById(r.act_id) || { id: r.act_id };
  const platform = r.platform || 'meta';
  const measure = r.metric === 'cpa' ? 'cpa' : r.metric === 'ncpa' ? 'ncpa' : r.metric === 'cpl' ? 'cpl' : 'roas';
  const gk = brand.id + '|' + measure + '|' + platform;
  if (!ctx.goals.has(gk)) ctx.goals.set(gk, goalFor(brand, measure, { platform }));
  let goal = await ctx.goals.get(gk);
  const level = card.level || r.level || 'adset';
  const objectId = String(r.ad_id || (level === 'adset' ? r.adset_id : null) || (level === 'campaign' ? r.campaign_id : null) || r.object_id || r.object || r.key);
  /* a changed row with no card of its own takes its kind from the AI's move */
  const movedKind = r.changed && !card.kind ? (r.do === 'pause' ? 'cut' : r.do === 'budget' ? (num(r.suggested_budget) != null && num(r.budget) != null && +r.suggested_budget < +r.budget ? 'trim' : 'raise') : r.do === 'resume' ? 'raise' : 'keep') : null;
  let kind = r.kind === 'ai' ? (KIND[card.kind] || AI_KIND[r.ai_type] || 'keep') : (r.changed && (KIND[card.kind] || movedKind)) || ROW_KIND[r.kind] || KIND[r.kind] || KIND[card.kind] || 'keep';
  let label = LABEL[kind];
  let rule = typeof r.rule === 'string' ? r.rule : typeof r.why_rule === 'string' ? r.why_rule
    : ruleWords ? `The rule said "${ruleWords.action || ''}"${ruleWords.why ? ' (' + String(ruleWords.why).replace(/[.\s]+$/, '') + ')' : ''}; the AI changed it` : null;
  /* a "not picked" minimum also pauses the set, never a New people set (pages/ads/act-model.js drops the pause there) */
  if (r.kind === 'minoff') label = r.then === 'pause' && !PROSPECTING.test([r.name, card.object, r.adset, r.set, r.campaign].filter(Boolean).join(' ')) ? 'Take the minimum off and pause' : 'Take the minimum off';
  if (r.kind === 'fix') label = 'Note';
  const facts = (card.facts || []).map(f => ({ label: f.l, value: f.v, tone: f.good ? 'good' : f.bad ? 'bad' : null }));
  /* one goal per row: the goal the engine judged this row on. Where it differs from the brand's goal the row names
     only the one it used (two goals on one row read as a contradiction next to a Yes button) */
  const used = num(measure === 'roas' ? r.goal_roas : r.goal);
  if (used > 0 && !(goal.value > 0 && Math.abs(used - goal.value) <= 0.005)) goal = { ...goal, value: used, name: 'Goal ' + goalText(measure, used), rung: 'engine', screen: goal.value > 0 ? goal.value : null };
  const names = [r.name, card.object, r.adset, r.set].filter(Boolean).join(' ');
  /* hard rule 1: a prospecting set is never cut for weak ROAS */
  if ((kind === 'cut' || kind === 'trim') && (level === 'adset' || level === 'campaign') && PROSPECTING.test(names)) {
    kind = 'refresh'; label = 'Needs new ads'; rule = 'A New people set is never cut for weak ROAS. It needs new ads.';
  }
  /* hard rule 3: nothing inside its wait window is cut */
  if (kind === 'cut' || kind === 'trim') {
    /* Buyer list rows carry no age (the server already holds young sets), so the check here is spend: under 2x
       the goal cost. A ROAS brand's goal cost is its CPA goal (goal CPA = AOV / goal ROAS). */
    const spend = num(r.spend);
    const cost = measure === 'roas' ? num((brandById(brand.id) || brand).target_cpa) : goal.value;
    const thin = cost > 0 && okNum(spend) && spend < WAIT_X * cost;
    if (thin) {
      kind = 'wait'; label = 'Wait';
      rule = `Too early to judge: waits for ${WAIT_X}x the goal cost spent first.`;
    }
  }
  const asOf = asOfMs(ctx.asOf);
  const expiresAt = asOf ? endOfCentralDay(asOf) : null;
  const expired = !!(expiresAt && ctx.now > expiresAt);
  const b = brandById(brand.id) || brand;
  const handsOff = !!b.handsOff;
  let action = null;
  /* the row was answered today (Yes or No on the card), or the card says it is not a decision */
  const decided = r.decided ? { decision: r.decided.decision || null, by: r.decided.by || null, at: r.decided.at || null } : null;
  const decide = card.decide !== false && !decided;
  if (decide && (kind === 'raise' || kind === 'scale')) action = { kind, summary: text.do || 'Raise budget', before: num(r.budget), after: num(r.suggested_budget) };
  else if (decide && (kind === 'cut' || kind === 'trim')) action = { kind, summary: text.do || 'Turn off', before: 'On', after: 'Off' };
  if (expired) label = 'Old read';
  /* the AI tag on a rule row: { verdict, why, action, checked, reason, change } */
  const aiNote = origin === 'ai' ? text.why || null : r.ai && typeof r.ai === 'object' ? r.ai.why || r.ai.reason || null : typeof r.ai === 'string' ? r.ai : null;
  return {
    id: String(r.key), brandId: brand.id, level, objectId, objectName: (r.changed && card.object) || r.name || card.object || null,   /* an AI-changed row's name stays the set's; its card names the ad */
    parentName: (level === 'ad' ? r.adset || r.set : level === 'adset' ? r.campaign : null) || null,
    kind, label, tone: expired || r.kind === 'fix' ? 'quiet' : TONE[kind], reason: text.why, rule, facts, goal, decided,
    window: ctx.win, origin, aiNote: aiNote || null, asOf: asOf ? new Date(asOf).toISOString() : null,
    expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null, expired, handsOff,
    action: expired || handsOff ? null : action,
    /* the buyer list row itself and its Meta move (pause, resume, budget, minoff, brief): what Yes and No send
       (pages/ads/act-model.js rowOf). Never drawn; the hard rules above decide what a page offers. */
    raw: r, move: r.do || null, aiChanged: !!r.changed,
  };
}

/** Every call for a brand (or 'all'), before the mode filter. */
async function allCalls(brand, opts = {}) {
  const { level, platform = 'meta', win, now = Date.now() } = opts;
  const b = brandObj(brand);
  const act = b === 'all' ? 'all' : b.id;
  const r = await load('/api/buyer-list?act=' + enc(act), 'ah', { maxAge: 60e3 });
  if (!r.data) return { calls: [], asOf: null, error: r.error ? String(r.error.message || r.error) : 'No answer' };
  const rows = (r.data.rows || []).filter(x => (x.platform || 'meta') === platform && (act === 'all' || !x.act_id || x.act_id === act));
  const ctx = { brand: b, mode: opts.mode || modeFor(b === 'all' ? null : b), asOf: r.data.as_of || r.asOf, now, goals: new Map(), win: win || windowFor(b === 'all' ? null : b, { preset: '7d' }, now) };
  const calls = (await Promise.all(rows.map(x => rowToCall(x, ctx)))).filter(Boolean).filter(c => !level || c.level === level);
  return { calls, asOf: ctx.asOf ? new Date(asOfMs(ctx.asOf)).toISOString() : null, error: null };
}

/** The calls a page shows: { calls, asOf, mode }. opts.mode ('rules' | 'ai') shows that mode instead of the
    person's own (the Suggestions panel opened by a link with ?sgmode=); nothing is saved. */
export async function callsFor(brand, opts = {}) {
  const mode = opts.mode || modeFor(brandObj(brand) === 'all' ? null : brandObj(brand));
  const all = await allCalls(brand, opts);
  return { calls: filterCalls(all.calls, mode), asOf: all.asOf, mode, ...(all.error ? { error: all.error } : {}) };
}

/* ---------- the War Room ---------- */
async function warRead(brand, now) {
  const b = brandObj(brand);
  if (b === 'all') return null;
  const st = await load('/api/standing?act=' + enc(b.id), 'ah', { maxAge: 60e3 });
  const R = st.data && st.data.standing;
  const cur = R && (R.brands || []).find(x => x.act_id === b.id);
  if (!cur) return null;
  /* a brand carried from an earlier check-in has its own checked_at */
  const at = isSample() ? now - SAMPLE_AGE : Date.parse(cur.checked_at || R.at);
  const recDate = R.today || String(R.slot || '').split('T')[0];
  /* from= only: from=X&to=X matches no stamp of day X (event_time BETWEEN X AND X) */
  const acts = await load(`/api/activities?act=${enc(b.id)}&from=${recDate}&limit=500`, 'ah', { maxAge: 60e3 });
  const rows = (acts.data && acts.data.rows) || [];
  const res = brandCalls({ cur: { ...cur, slot: R.slot }, prv: null, basis: null, acts: rows, records: [], now, recDate, recHour: central(at).hour,
    cadence: CADENCE_DEFAULT, roas_goal: cur.target_roas ?? null, roas_be: cur.be_roas ?? null });
  const due = at + (res.cadence || CADENCE_DEFAULT) * 3600e3;
  const changed = rows.some(a => (a.category === 'budget' || /\/day/.test(a.summary || '')) && Date.parse(a.event_time) > at);
  const expired = now > due || changed;
  return { b, res, at, due, expired, handsOff: !!(brandById(b.id) || b).handsOff };
}
const warKind = c => (c === 'raise50' || c === 'raise25' ? 'raise' : c === 'cut' ? 'cut' : c === 'putback' ? 'trim' : 'hold');

/** Today's brand level call (sale days), or null. */
export async function warRoomCall(brand, { now = Date.now() } = {}) {
  const w = await warRead(brand, now);
  if (!w || !w.res.gate || !w.res.gate.light) return null;
  let goal = await goalFor(w.b, 'store_mer', { date: localDate(w.b.tz, now) });
  const kind = w.res.gate.light === 'green' ? 'raise' : w.res.gate.light === 'red' ? 'cut' : 'hold';
  const T = w.res.windows.today;
  const facts = [{ label: 'Store MER today', value: T.mer == null ? 'No data' : T.mer.toFixed(2) + 'x', tone: kind === 'raise' ? 'good' : kind === 'cut' ? 'bad' : null }];
  /* one goal per call: the one the War Room judged on */
  if (okNum(w.res.goal) && w.res.goal > 0 && !(goal.value > 0 && Math.abs(w.res.goal - goal.value) <= 0.005)) goal = { ...goal, value: w.res.goal, name: 'Goal ' + goalText('store_mer', w.res.goal), rung: 'engine', screen: goal.value > 0 ? goal.value : null };
  return {
    id: 'war:' + w.b.id, brandId: w.b.id, level: 'brand', objectId: w.b.id, objectName: w.res.name || null, parentName: null,
    kind, label: w.expired ? 'Old read' : kind === 'raise' ? 'Raises allowed' : kind === 'cut' ? 'Cuts only' : 'Hold', tone: w.expired ? 'quiet' : TONE[kind],
    reason: w.res.gate.why + (w.res.gate.note ? ' ' + w.res.gate.note : ''), rule: 'Store light: the now decides', facts, goal,
    window: windowFor(w.b, { preset: 'today' }, now), origin: 'war_room', aiNote: null, asOf: new Date(w.at).toISOString(), expiresAt: new Date(w.due).toISOString(),
    expired: w.expired, handsOff: w.handsOff, action: null,
  };
}

async function warCampaignCall(brand, campId, now) {
  const w = await warRead(brand, now);
  const c = w && w.res.camps.find(x => String(x.id) === String(campId));
  if (!c) return null;
  const kind = warKind(c.call);
  const goal = await goalFor(w.b, 'roas', { platform: 'meta' });
  return {
    id: 'war:' + w.b.id + ':' + c.id, brandId: w.b.id, level: 'campaign', objectId: String(c.id), objectName: c.name, parentName: null,
    kind, label: w.expired ? 'Old read' : CALL_WORD[c.call] || LABEL[kind], tone: w.expired ? 'quiet' : TONE[kind], reason: c.why, rule: 'Campaign ROAS line, today and since the last check-in',
    facts: [], goal, window: windowFor(w.b, { preset: 'today' }, now), origin: 'war_room', aiNote: null, asOf: new Date(w.at).toISOString(), expiresAt: new Date(w.due).toISOString(),
    expired: w.expired, handsOff: w.handsOff,
    action: w.expired || w.handsOff || !c.move ? null : { kind, summary: `${CALL_WORD[c.call]}: $${c.move.from}/day to $${c.move.to}/day`, before: c.move.from, after: c.move.to },
  };
}

/** One object's call, or null. A campaign with a buyer list call and a War Room call that disagree becomes one 'mixed' call. */
export async function callFor(brand, level, objectId, { now = Date.now() } = {}) {
  const mode = modeFor(brandObj(brand) === 'all' ? null : brandObj(brand));
  if (mode === 'data') return null;
  const { calls } = await allCalls(brand, { now });
  let hit = calls.find(c => c.level === level && String(c.objectId) === String(objectId)) || null;
  if (level === 'campaign') {
    const wc = await warCampaignCall(brand, objectId, now);
    if (hit && wc && (DIR[hit.kind] || 0) !== (DIR[wc.kind] || 0)) {
      hit = { ...hit, kind: 'mixed', label: 'Mixed', tone: 'warn', origin: hit.origin, action: null,
        reason: `Last 7 days says ${WORD[hit.kind] || hit.kind}, today says ${WORD[wc.kind] || wc.kind}`,
        facts: [...hit.facts, { label: 'Last 7 days', value: hit.reason, tone: null }, { label: 'Today', value: wc.reason, tone: null }] };
    } else if (!hit) hit = wc;
  }
  if (!hit) return null;
  return filterCalls([hit], mode)[0] || null;
}

/** The one count every surface prints: calls not expired, not hands off, with an action, in the person's mode. */
export async function toDecide(brand, opts = {}) {
  const { calls } = await callsFor(brand, opts);
  const open = calls.filter(c => !c.expired && !c.handsOff && c.action);
  return { count: open.length, calls: open };
}
