/* Yes, No and Undo on a Meta suggestion: the pure half (no DOM, runs in node). A port of v5
   pages/meta/_write.js, the same bodies, words and checks, so v6 sends exactly what v5 sends:

     Yes    meta.check     {act, kind, level, object, reason, amount|min, over_pause?, dry: true}
            meta.write     {same body, client_why, expect: <from the check's before>, big?, over_pause?}
            buyer.decision {act, object, action, name, line, decision: 'yes', write_id}
                           (if that fails: buyer.state {act, object, action, status: 'done', name})
            A row with no Meta move only records the decision.
     No     buyer.disagree {act, why, row: {...}}, buyer.decide {act, id, decision: 'mine'},
            buyer.decision {..., decision: 'no', note: why}
     Undo   meta.undo {act, write} (the server allows 24 hours), then buyer.decision {..., decision: 'clear'}

   The UI half is act.js. Who may write: the team; never a client, See as client, a viewer, a hands off brand. */
import { can } from '../../session.js';

export const BIG = 0.5;
export const UNDO_MS = 24 * 3600e3;

/** The team can write; a client, a "See as client" view, a read only viewer and a hands off brand cannot. */
export function canWrite(s, brand) {
  if (!can(s)) return false;
  if (brand && typeof brand === 'object' && brand.handsOff) return false;
  return true;
}

/** True when the row carries a move Meta can make (v5 hasMove). */
export const hasMove = c => !!c && ['pause', 'resume', 'budget', 'minoff'].includes(c.do);

/** The buyer list row a Call came from, in the shape v5 sends (v5 suggestions.js callOf). */
export function rowOf(call) {
  const r = (call && call.raw) || {};
  return { key: r.key, kind: r.kind, act_id: r.act_id || (call && call.brandId), brand: r.brand, currency: r.currency, object: r.object, level: r.level, name: r.name, set: r.set,
    action: r.action, why: r.why, why_full: r.why_full, stake: r.stake, do: r.do || null, then: r.then || null, meta_act: r.meta_act, adset_id: r.adset_id, adset: r.adset,
    ad_id: r.ad_id, ad: r.ad, campaign_id: r.campaign_id, campaign: r.campaign, suggested_budget: r.suggested_budget, budget: r.budget, goal: r.goal, goal_roas: r.goal_roas, metric: r.metric,
    role: r.role, ai: r.ai || null, card: r.card ? { do: r.card.do } : null };
}

/* ---------- what Yes may write: the row's own move, held to what the row shows and to the hard rules ----------
   The rule for a write that moves real money: what the row shows is exactly what Yes sends.
     1. the write hits the object the row names, at the row's level (bodyOf works out the target; a mismatch, such as
        an AI card that reads "ad" on a row whose write would pause the ad set, gets no Yes)
     2. the move goes the way the row's word says: Cut, Trim or a stalled Hold pauses or lowers; Raise or Scale raises
        or turns back on; a minimum row only takes a minimum off
     3. a budget the row names in dollars ("Raise budget to $1,875/day") is the amount the box starts from
     4. hard rules: a New people or prospecting set or campaign is never turned off or cut (a pause, a budget cut, the
        pause after a minimum); nothing inside its wait window (Wait rows) and never a minimum added
   A row whose move fails any of these keeps its words and gets no Yes ("Make this one in Ads Manager"). */
const PROSPECTING = /new people|prospect/i;
const namesOf = (call, raw) => [raw.name, raw.adset, raw.set, raw.campaign, call && call.objectName, call && call.parentName, raw.card && raw.card.object].filter(Boolean).join(' ');
/** True when the row's set or campaign is a New people / prospecting one (by every name the row carries). */
export const prospecting = call => PROSPECTING.test(namesOf(call, (call && call.raw) || {}));
/** The level and object a write on this row hits (as bodyOf works it out). */
export function targetOf(raw) { const b = bodyOf({ ...raw, do: raw.do }, 0); return { level: b.level, object: b.object == null ? null : String(b.object) }; }
const WAY = { pause: ['cut', 'trim', 'hold'], budget: ['raise', 'scale', 'cut', 'trim'], resume: ['raise', 'scale'] };
const dollars = t => { const m = /\$([\d,]+(?:\.\d+)?)/.exec(String(t || '')); return m ? +m[1].replace(/,/g, '') : null; };
/** Past its window now (the window is read once; a panel left open past midnight must not write on it). */
export const expiredNow = (call, now = Date.now()) => !!call && (!!call.expired || (!!call.expiresAt && Date.parse(call.expiresAt) <= now));
/** The Meta move a Call may make, or null. */
export function moveOf(call, now = Date.now()) {
  if (!call || expiredNow(call, now) || call.handsOff || call.kind === 'wait') return null;
  const raw = call.raw || {}, d = raw.do || null;
  if (!hasMove(raw)) return null;
  if (d === 'minoff') { if (raw.kind !== 'minoff') return null; }
  else if (!(WAY[d] || []).includes(call.kind)) return null;
  const t = targetOf(raw);
  if (!t.object || t.level !== call.level || t.object !== String(call.objectId)) return null;
  const down = d === 'pause' || (d === 'budget' && (call.kind === 'cut' || call.kind === 'trim'));
  if (down && t.level !== 'ad' && prospecting(call)) return null;
  if (d === 'budget') {
    const named = dollars(call.action ? call.action.summary : raw.action);
    if (named != null && raw.suggested_budget > 0 && Math.abs(named - raw.suggested_budget) > 0.5) return null;
  }
  return d;
}
/** A call someone can say Yes or No to now: open (not expired, hands off or decided) with a move Yes will make, or
    with an action and no Meta move at all (Yes then only records it). A row whose move the rules blocked: none. */
export const decidable = (call, now = Date.now()) => !!call && !expiredNow(call, now) && !call.handsOff && !call.decided
  && (!!moveOf(call, now) || (!!call.action && !hasMove(call.raw || {})));
/** Open, with a Meta move the rules or the shown words would not let Yes make: the row says so instead of a Yes. */
export const blocked = (call, now = Date.now()) => !!call && !expiredNow(call, now) && !call.handsOff && !call.decided && hasMove(call.raw || {}) && !moveOf(call, now);
/** The row Yes and No send: the buyer list row, with `do` held to the allowed move and the pause after a minimum
    dropped on a New people set. */
export function actRow(call) {
  const c = rowOf(call), m = moveOf(call);
  const dir = m === 'budget' ? (call.kind === 'cut' || call.kind === 'trim' ? 'down' : 'up') : null;
  return { ...c, do: m, dir, then: m === 'minoff' && c.then === 'pause' && !prospecting(call) ? 'pause' : null };
}
/** The one line the row and the sheet print for what Yes does, from the same body the write sends. */
export function moveText(c, amount, cur = 'USD') {
  if (!hasMove(c)) return 'Yes saves your answer, nothing changes in Meta.';
  const b = bodyOf(c, amount), lv = LEVEL_WORD[b.level] || 'ad set';
  /* an ad's own name only: an AI-changed row keeps the ad set's name in `name` (buyerai.js applyAI), never print it as the ad */
  const name = (b.level === 'ad' ? c.ad || (c.name && c.name !== c.adset && c.name !== c.set ? c.name : '') : b.level === 'adset' ? (c.level === 'adset' ? c.name : c.adset) || c.name : (c.level === 'campaign' ? c.name : c.campaign) || c.name) || '';
  const on = `the ${lv}${name ? ' "' + name + '"' : ''}`;
  if (b.kind === 'pause') return `Yes turns off ${on}.`;
  if (b.kind === 'resume') return `Yes turns ${on} back on.`;
  if (b.kind === 'min_spend') return `Yes takes the spend minimum off ${on}${c.then === 'pause' ? ', then turns it off' : ''}.`;
  if (b.kind === 'budget') return `Yes sets the budget on ${on}` + (amount > 0 ? ' to ' + valueText('daily_budget', Math.round(amount * 100), cur) : '') + '.';
  return '';
}

/* ---------- the bodies, exactly as v5 builds them ---------- */
const reasonOf = c => `From the Buyer list: ${c.action}. ${c.why || ''}`.slice(0, 280);
/** v5 bodyOf(): what meta.check and meta.write carry. */
export function bodyOf(c, amount) {
  const kind = c.do === 'minoff' ? 'min_spend' : c.do;
  const level = kind === 'budget' || kind === 'min_spend' ? (c.adset_id ? 'adset' : 'campaign') : c.level === 'ad' && c.ad_id ? 'ad' : c.adset_id ? 'adset' : c.ad_id ? 'ad' : 'campaign';
  const object = level === 'ad' ? c.ad_id : level === 'adset' ? c.adset_id : c.campaign_id;
  return { act: c.act_id, kind, level, object, reason: reasonOf(c),
    ...(kind === 'budget' ? { amount } : {}), ...(kind === 'min_spend' ? { min: 0 } : {}) };
}
/** v5 expectOf(): the value Meta must still hold for the write to go through. */
export function expectOf(kind, b) {
  b = b || {};
  if (kind === 'budget') return b.daily_budget != null ? { daily_budget: b.daily_budget } : b.lifetime_budget != null ? { lifetime_budget: b.lifetime_budget } : undefined;
  if (kind === 'min_spend') return b.daily_min_spend_target != null ? { daily_min_spend_target: b.daily_min_spend_target } : {};
  return b.status != null ? { status: b.status } : undefined;
}
/** v5 decisionBody(). */
export const decisionBody = (c, extra) => ({ act: c.act_id, object: c.object, action: c.kind, name: c.name, line: (c.card || {}).do || c.action, ...extra });
/** The pause that follows a minimum taken off on a "not picked" row (v5 pauseAfter, :277). */
export const pauseBody = c => ({ act: c.act_id, kind: 'pause', level: 'adset', object: c.adset_id, reason: reasonOf(c) });
/** What No files: buyer.disagree's body (v5 :332-333). */
export const disagreeBody = (c, why) => ({ act: c.act_id, why, row: { key: c.key, kind: c.kind, object: c.object, action: c.action, name: c.name, set: c.set, adset: c.adset,
  adset_id: c.adset_id, ad_id: c.ad_id, meta_act: c.meta_act, why: c.why, why_full: c.why_full, stake: c.stake, goal: c.goal, goal_roas: c.goal_roas, metric: c.metric, role: c.role, ai: c.ai || null } });

/* ---------- words ---------- */
const STATUS = { ACTIVE: 'On', PAUSED: 'Off', ARCHIVED: 'Archived', DELETED: 'Deleted' };
const LEVEL_WORD = { ad: 'ad', adset: 'ad set', campaign: 'campaign' };
/** One value of a dry run step as a person reads it ("$1,500 a day", "On"). */
export function valueText(field, v, cur = 'USD') {
  if (v == null || v === '') return 'none';
  if (field === 'status') return STATUS[v] || String(v);
  if (/budget|min_spend|spend_cap/.test(field)) {
    const n = Math.round(+v) / 100;
    let t; try { t = n.toLocaleString('en-US', { style: 'currency', currency: cur || 'USD', minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); } catch { t = '$' + n; }
    return t + (/daily/.test(field) ? ' a day' : /lifetime/.test(field) ? ' total' : '');
  }
  return String(v);
}
/** The sentence the client reads on their Updates page. Plain, no names of people, no internal words (v5 clientLine). */
export function clientLine(c, amount, from) {
  const lv = LEVEL_WORD[c.do === 'budget' || c.do === 'minoff' ? (c.adset_id ? 'adset' : 'campaign') : c.level === 'ad' && c.ad_id ? 'ad' : c.adset_id ? 'adset' : 'campaign'] || 'ad set';
  const one = lv === 'campaign' ? 'a campaign' : 'an ' + lv;
  if (c.do === 'pause') return `We turned off ${one} that was spending without enough sales, so the money goes to the ads that sell.`;
  if (c.do === 'resume') return `We turned ${one} back on because it was selling well.`;
  if (c.do === 'minoff') return 'We took the set spend floor off an ad set so Meta can put the money where the sales come from.';
  if (c.do === 'budget') {
    const down = c.dir === 'down' || (c.dir !== 'up' && from != null && amount != null && amount < from);
    return down ? `We lowered the budget on ${lv === 'campaign' ? 'a campaign' : 'an ad set'} that cost more per sale than the goal.`
      : `We raised the budget on ${lv === 'campaign' ? 'a campaign' : 'an ad set'} that is selling under the goal cost.`;
  }
  return '';
}
/** The line a one tap Yes writes by itself (Morning report, Cole 2026-12-08: "too tedious" to type it before Yes): the
    plain sentence for the move, then the call's own numbers ("$589 in 7 days, ROAS 1.1x, goal ROAS 2x"). Changed after,
    on the row it was said on. No dashes. */
export function autoClientLine(c, amount, from) {
  const base = clientLine(c, amount, from) || 'We made a change to the ads.';
  const why = String((c && c.why) || '').replace(new RegExp('\\s*[' + String.fromCharCode(0x2014, 0x2013) + ']\\s*', 'g'), ', ').replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  return why && why.length <= 180 ? `${base} The numbers: ${why}.` : base;
}
/** A dry run's budget step against the 50% house line: { big, change } (change as a share, null with no budget step). */
export function isBig(step) {
  const b = (step || []).find(s => /budget/.test(s.field));
  if (!b || !(+b.from > 0)) return { big: false, change: null };
  const change = (+b.to - +b.from) / +b.from;
  return { big: Math.abs(change) > BIG, change };
}
export const bigText = change => `Big change: ${change >= 0 ? '+' : ''}${Math.round(change * 100)}% in one step. Meta may restart learning on it.`;
/** The worker's summary without its brand prefix ("Northlake Golf: ..."), for the toast (v5 :289). */
export const summaryText = s => String(s || 'Done.').replace(/^[^:]+:\s*/, '');
/** The words for a failed No (v5 :343). */
export const noError = m => (/which call/i.test(m || '') ? 'This row is not one of the rule suggestions, so the server could not file a No for it. Nothing was saved.' : 'Not saved: ' + m);
/** The start amount in the budget box: the suggestion's own number, else the live budget plus 20% (v5 :237-255). */
export function startAmount(c, live) {
  if (c.suggested_budget > 0) return Math.round(c.suggested_budget);
  /* a Cut or Trim with no number of its own: the box starts empty, never at +20% */
  if (c.dir === 'down') return null;
  return live > 0 ? Math.round(live * 1.2) : null;
}
/** The live budget of the row's ad set (or campaign) from GET /api/meta/live: { from } or { error }. */
export function liveBudget(c, live) {
  if (live && live.error) return { error: live.error };
  const o = c.adset_id ? live && live.adsets && live.adsets[c.adset_id] : live && live.campaigns && live.campaigns[c.campaign_id];
  if (!o) return { error: 'Meta did not return this ad set. It may have been removed.' };
  if (!o.daily && !o.lifetime) return { error: 'This ad set runs on its campaign budget, so the change goes on the campaign. Change it in Ads Manager.' };
  return { from: o.daily || o.lifetime };
}

/* ---------- Changes: which rows can be undone ---------- */
/* mw_ = a Meta write (metawrite.js p_meta_write); xw_ = a Google campaign write from a table (2026-12-02, account-health
   googlewrite.js googleLocusWrite: a google_write row with "Write xw_..."). Both undo through meta.undo, which hands an
   xw_ id to the Google undo. Other xw_ writes (Slack, Shopify, TikTok) are not undone from here. */
const WRITE_RE = /\bWrite ((?:mw|xw)_[0-9a-zA-Z]+)/;
const UNDO_RE = /\bUndo of ((?:mw|xw)_[0-9a-zA-Z]+)/;
/** From change log rows (raw /api/activities or metrics.changes rows): the write ids already undone. */
export function undoneSet(rows) {
  const s = new Set();
  for (const a of rows || []) { const m = UNDO_RE.exec(String((a && a.note) || '')); if (m) s.add(m[1]); }
  return s;
}
/** The write id on one change log row, when it is a change made through the app (a Meta write, or a Google one). */
export const writeOf = a => {
  const t = String((a && (a.event_type || a.eventType)) || '');
  const id = /^(locus_write|strategist_write|google_write)$/.test(t) ? (WRITE_RE.exec(String(a.note || '')) || [])[1] || null : null;
  if (!id || (t === 'google_write') !== /^xw_/.test(id)) return null;
  return t === 'google_write' && !googleUndoable(a) ? null : id;
};
/* Google: only a campaign budget or on/off on a numeric campaign id (the worker's googlewrite.js undoableGoogle rule);
   keywords, negatives, ad text, targets, renames and the URL suffix are not undone from the Change Log. */
const G_CATS = /^(budget|campaign_paused|campaign_relaunched)$/;
const googleUndoable = a => String(a.object_type || a.objectType || '').toUpperCase() === 'GOOGLE_CAMPAIGN'
  && /^\d+$/.test(String(a.object_id ?? a.objectId ?? '')) && G_CATS.test(String(a.category || ''));
/** The platform a write id belongs to, in words: an xw_ id is Google's, an mw_ id Meta's. */
export const platformOfWrite = w => (/^xw_/.test(String(w || '')) ? 'Google' : 'Meta');
/** The toast after an undo: which platform has the old value back. */
export const undoneText = writes => 'Undone. ' + platformOfWrite((writes || [])[0]) + ' has the old value back.';
/** True when this change can still be undone: made in the app, under 24 hours old, not undone, by someone who may write. */
export function canUndo(row, session, now = Date.now(), brand = null) {
  if (!row || !row.write || row.undone || !canWrite(session, brand)) return false;
  const t = Date.parse(row.at);
  return isFinite(t) && now - t < UNDO_MS;
}

/* ---------- the write steps (send = write.js write, or a test recorder) ----------
   The sheets in act.js call these, so the order and bodies the tests check are the ones the screen sends. */
const errText = e => (e && e.message) || 'The server did not answer.';
const tryWrite = async (send, name, body) => { try { return await send(name, body); } catch (e) { return { ...((e && e.body) || {}), error: errText(e) }; } };

/** Yes, step 1: the dry run. -> { body, dry, over, expect, from, big, change } or { error[, need, held] }. */
export async function checkMove(send, c, { amount, over = '', sample = false, noCut = false } = {}) {
  if (!hasMove(c)) return { error: 'Nothing to change in Meta on this one.' };
  const body = bodyOf(c, amount);
  if (!sample && !/^\d{6,}$/.test(String(body.object || ''))) return { error: 'There is no id to change here. Open it in Ads Manager.' };
  const dry = await tryWrite(send, 'meta.check', { ...body, ...(over ? { over_pause: over } : {}), dry: true });
  if (!dry || dry.error) {
    if (dry && dry.need === 'over_pause' && dry.held) return { error: 'need over_pause', need: 'over_pause', held: dry.held, body };
    return { error: (dry && dry.error) || 'Meta did not answer.' };
  }
  let from = null;
  if (c.do === 'budget' && dry.before) { const k = dry.before.daily_budget != null ? 'daily_budget' : 'lifetime_budget'; from = dry.before[k] != null ? +dry.before[k] / 100 : null; }
  /* hard rule 1: a New people set's budget is never cut, whatever is typed */
  if (noCut && c.do === 'budget' && from != null && amount < from) return { error: 'A New people set is never cut. Raise it or leave it as it is.' };
  /* the amount goes the way the row says: a Cut or Trim lowers, a Raise or Scale raises */
  if (c.do === 'budget' && from != null && c.dir === 'down' && amount >= from) return { error: `This suggestion lowers the budget. Type an amount under the current ${valueText('daily_budget', Math.round(from * 100))}.` };
  if (c.do === 'budget' && from != null && c.dir === 'up' && amount <= from) return { error: `This suggestion raises the budget. Type an amount over the current ${valueText('daily_budget', Math.round(from * 100))}.` };
  const b = isBig(dry.step);
  return { body, dry, over, expect: expectOf(body.kind, dry.before), from, big: b.big, change: b.change };
}
/** Yes, step 2: the write (big only over 50%), the pause after a minimum on a "not picked" row, then the decision
    (buyer.state when the decision fails). -> { writeId, writes (newest first), summary, warn } or { error }. */
export async function makeMove(send, c, plan, why) {
  const body = { ...plan.body, client_why: why, ...(plan.over ? { over_pause: plan.over } : {}), ...(plan.big ? { big: true } : {}) };
  const w = await tryWrite(send, 'meta.write', { ...body, expect: plan.expect });
  if (!w || w.error) return { error: (w && w.error) || 'Meta did not answer.' };
  const writes = [w.write];
  let warn = null;
  if (plan.body.kind === 'min_spend' && c.then === 'pause') {
    const pb = pauseBody(c);
    const d2 = await tryWrite(send, 'meta.check', { ...pb, dry: true });
    let p2 = null;
    if (d2 && !d2.error) p2 = await tryWrite(send, 'meta.write', { ...pb, client_why: why, expect: d2.before && d2.before.status != null ? { status: d2.before.status } : undefined });
    const pe = !d2 || d2.error ? (d2 && d2.error) || 'no answer' : !p2 || p2.error ? (p2 && p2.error) || 'no answer' : null;
    if (pe) warn = 'The minimum came off, but the ad set was not paused: ' + pe;
    else writes.unshift(p2.write);
  }
  const writeId = w.write || null;
  const j = await tryWrite(send, 'buyer.decision', decisionBody(c, { decision: 'yes', write_id: writeId }));
  if (!j || j.error) {
    /* WRITES-12: the fallback is checked too; when both fail the change is made but the row is not marked */
    const st = await tryWrite(send, 'buyer.state', { act: c.act_id, object: c.object, action: c.kind, status: 'done', name: c.name });
    if (!st || st.error) warn = [warn, 'The change is made in Meta, but the suggestion could not be marked done: ' + ((st && st.error) || (j && j.error) || 'no answer')].filter(Boolean).join(' ');
  }
  return { writeId, writes: writes.filter(Boolean), summary: summaryText(w.summary), warn };
}
/** Yes on a row with no Meta move: only the decision. -> { ok } or { error }. */
export async function recordYes(send, c) {
  const j = await tryWrite(send, 'buyer.decision', decisionBody(c, { decision: 'yes' }));
  return j && !j.error ? { ok: true } : { error: (j && j.error) || 'The server did not answer.' };
}
/** No: the lesson, the pick ('mine'), then the decision. -> { ok, answer, warn } or { error } (in the screen's words).
    WRITES-12/14: every step is checked. A row the server does not know ("Which call?") saves nothing. When only the
    lesson fails (the model call behind it), the No is still saved and the answer says the lesson was not. The No
    itself failing is an error: the row is not shown as "Saved as no". */
export async function sayNoWrites(send, c, why) {
  const j = await tryWrite(send, 'buyer.disagree', disagreeBody(c, why));
  if (j && j.error && /which call/i.test(j.error)) return { error: noError(j.error) };
  const warns = [];
  if (!j || j.error) warns.push('The lesson was not saved: ' + ((j && j.error) || 'the server did not answer') + '.');
  else if (j.id) {
    const k = await tryWrite(send, 'buyer.decide', { act: c.act_id, id: j.id, decision: 'mine' });
    if (!k || k.error) warns.push('Your pick on the lesson was not saved: ' + ((k && k.error) || 'no answer') + '.');
  }
  const d = await tryWrite(send, 'buyer.decision', decisionBody(c, { decision: 'no', note: why }));
  if (!d || d.error) return { error: noError((d && d.error) || 'The server did not answer.') };
  return { ok: true, answer: (j && !j.error && j.answer) || null, warn: warns.join(' ') || null };
}
/** Undo one or more writes, newest first (v5 undoWrites). -> { ok, fails, changed }. The worker refuses a write whose
    object was changed again since ({ error, need: 'changed' }, nothing written); those ids come back in `changed` so
    the page can ask, then send them again with { force: true } (Undo anyway). */
export async function undoMoves(send, act, writes, { force = false } = {}) {
  const fails = [], changed = [], undone = [];
  for (const w of (writes || []).filter(Boolean)) {
    const r = await tryWrite(send, 'meta.undo', force ? { act, write: w, force: true } : { act, write: w });
    if (r && r.error && r.need === 'changed') changed.push(w);
    if (!r || r.error) fails.push((r && r.error) || 'no answer'); else undone.push(w);
  }
  return { ok: !fails.length, fails, changed, undone };
}
/** After an Undo of a Yes: the decision comes off, so the suggestion is back (v5 :292). -> { ok } or { error } in the
    screen's words (WRITES-12: the caller says so instead of showing the row reopened). */
export async function clearDecision(send, c) {
  const j = await tryWrite(send, 'buyer.decision', decisionBody(c, { decision: 'clear' }));
  return j && !j.error ? { ok: true } : { error: 'Undone in Meta, but the suggestion still reads Yes: ' + ((j && j.error) || 'the server did not answer') + '.' };
}

/* ---------- the Suggestions panel's lists (pure) ---------- */
/** A call with this tab's own decision on top (a Yes or No made here, or an Undo that cleared it). */
export function withLocal(c, o) {
  if (!o) return c;
  if (o.decision == null) return { ...c, decided: null };
  return { ...c, action: null, decided: { decision: o.decision, by: o.by || null, at: o.at || null, note: o.note || null, local: true, writes: o.writes || [], summary: o.summary || null } };
}
/** Group rows by ad set, the set's own line first, then its ads (the ad set first rule). A campaign or brand call
    is its own group. Groups keep the order the server sent. */
export function groupBySet(rows) {
  const groups = new Map();
  for (const c of rows) {
    const raw = c.raw || {};
    const key = c.level === 'adset' ? 'set:' + c.objectId : c.level === 'ad' ? 'set:' + (raw.adset_id || c.parentName || c.objectId) : c.level + ':' + c.objectId;
    if (!groups.has(key)) groups.set(key, { key, level: c.level === 'ad' ? 'adset' : c.level, name: null, sub: null, rows: [] });
    const g = groups.get(key);
    g.rows.push(c);
    if (c.level === 'adset') { g.name = c.objectName; g.sub = raw.campaign || null; }
    else if (c.level === 'ad') { g.name = g.name || c.parentName || raw.adset || 'Ad set'; g.sub = g.sub || raw.campaign || null; }
    else g.name = c.objectName;
  }
  const rank = c => (c.level === 'adset' ? 0 : 1);
  return [...groups.values()].map(g => ({ ...g, rows: g.rows.slice().sort((a, b) => rank(a) - rank(b)) }));
}
/** The panel: { count, toDecide, groups (every open row, by ad set), early (Wait), decided }. */
export function sections(calls, overlay = new Map(), now = Date.now()) {
  const live = (calls || []).map(c => withLocal(c, overlay.get(c.id)));
  const decided = live.filter(c => c.decided);
  const early = live.filter(c => !c.decided && c.kind === 'wait');
  const open = live.filter(c => !c.decided && c.kind !== 'wait');
  const toDecide = open.filter(c => decidable(c, now));
  return { count: toDecide.length, toDecide, groups: groupBySet(open), early, decided };
}
