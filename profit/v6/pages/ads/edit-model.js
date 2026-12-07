/* Change any Meta row by hand (audit UL-1): the pure half, no DOM, runs in node. The UI half is edit.js.
   A media buyer (owner or team; never a client, a viewer, See as client or a hands off brand) turns a campaign, ad set
   or ad on or off, or sets a daily budget (the campaign's on a campaign budget, the ad set's otherwise), from its row on
   Ads > Meta or from the ad detail. The same write door as a suggestion's Yes (act-model.js), the same worker route:
     check   meta.check {act, kind: 'pause'|'resume'|'budget', level, object, reason, amount?, over_pause?, dry: true}
     write   meta.write {same body, client_why, expect: <the check's before>, big?, over_pause?}
     undo    meta.undo {act, write}, newest first (the Past buyers caps the worker set after a campaign budget too)
   What the sheet reads to warn before the write (never to block it; Meta and the worker have the last word):
     holderOf      which object holds the budget, from GET /api/meta/live (campaign budget = the campaign)
     minSum        a campaign budget under the sum of its ad sets' minimums is refused by Meta (paused sets count)
     cutStopsToday a daily budget under what the object already spent today stops it until midnight
     buyerCaps     after a campaign budget write the worker keeps each ACTIVE "Past buyers" set at 10% (followBuyerCaps)
     goalRead      the brand's goal for the row, the ad set first (adset-first rule)
     warnings      New people never off or cut, the anchor of a working set, an ad inside its wait window */

import { canWrite, expectOf, isBig, bigText, valueText, BIG } from './act-model.js';
import { enoughData } from './model.js';
import { adStatusOf } from './v7-model.js';

export { canWrite, BIG };
export const BUYER_SHARE = 0.10;
const LEVEL_WORD = { ad: 'ad', adset: 'ad set', campaign: 'campaign' };
const PROSPECTING = /new people|prospect/i;
const num = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
const money = (v, cur = 'USD') => valueText('daily_budget', Math.round(+v * 100), cur).replace(/ a day$/, '');
const pctText = p => (p >= 0 ? '+' : '') + Math.round(p * 100) + '%';

/** May this person change rows on this brand from Ads > Meta? (the act-model rule, one place) */
export const mayEdit = (session, brand) => canWrite(session, brand);

/** The tree around one row: { campaign, adset, ad } from the page's nested rows (campaign > ad set > ad). */
export function treeOf(rows, row) {
  if (!row) return { campaign: null, adset: null, ad: null };
  for (const c of rows || []) {
    if (row.level === 'campaign' && c.id === row.id) return { campaign: c, adset: null, ad: null };
    for (const s of c.children || []) {
      if (row.level === 'adset' && s.id === row.id) return { campaign: c, adset: s, ad: null };
      for (const a of s.children || []) if (row.level === 'ad' && a.id === row.id) return { campaign: c, adset: s, ad: a };
    }
  }
  return { campaign: null, adset: null, ad: null };
}

/** A stand in for GET /api/meta/live from the page's own rows (sample mode, and the tree's fallback). */
export function liveFromTree(campaign) {
  const out = { campaigns: {}, adsets: {}, ads: {}, fromTree: true };
  if (!campaign) return out;
  out.campaigns[campaign.id] = { name: campaign.name, status: campaign.status, daily: num(campaign.budget), lifetime: null };
  for (const s of campaign.children || []) {
    out.adsets[s.id] = { name: s.name, status: s.status, campaign: campaign.id, daily: num(s.budget), lifetime: null, min: num(s.min), cap: num(s.cap) };
    for (const a of s.children || []) out.ads[a.id] = { name: a.name, status: a.status, adset: s.id, campaign: campaign.id };
  }
  return out;
}

/** Which object holds the budget for a row. -> { level, id, name, daily, lifetime, cbo, note } or { none, note }.
    live: GET /api/meta/live (one campaign); tree: { campaign, adset } rows. */
export function holderOf(row, tree, live) {
  const c = tree.campaign, s = tree.adset;
  if (!c) return { none: true, note: 'The campaign for this row was not found on the page. Read the page again.' };
  const lc = (live && live.campaigns && live.campaigns[c.id]) || { name: c.name, daily: num(c.budget), lifetime: null };
  const camp = { level: 'campaign', id: c.id, name: lc.name || c.name, daily: num(lc.daily), lifetime: num(lc.lifetime), status: lc.status || c.status };
  if (camp.daily > 0 || camp.lifetime > 0) return { ...camp, cbo: true, note: row.level === 'campaign' ? null : 'This campaign holds the budget for all its ad sets (campaign budget), so the change goes on the campaign.' };
  if (row.level === 'campaign') return { none: true, note: 'Its ad sets carry the budgets (no campaign budget). Change an ad set.' };
  if (!s) return { none: true, note: 'The ad set for this row was not found on the page.' };
  const ls = (live && live.adsets && live.adsets[s.id]) || { name: s.name, daily: num(s.budget), lifetime: null };
  const set = { level: 'adset', id: s.id, name: ls.name || s.name, daily: num(ls.daily), lifetime: num(ls.lifetime), status: ls.status || s.status, cbo: false };
  if (!(set.daily > 0 || set.lifetime > 0)) return { none: true, note: 'Meta shows no budget on this ad set or its campaign. Check it in Ads Manager.' };
  return { ...set, note: row.level === 'ad' ? 'Ads have no budget of their own. This changes the ad set’s budget.' : null };
}
/** A lifetime budget is not changed from here (daily only): the words, or null. */
export const lifetimeNote = holder => (holder && !holder.none && !(holder.daily > 0) && holder.lifetime > 0 ? `This ${LEVEL_WORD[holder.level]} runs on a lifetime budget (${money(holder.lifetime)} total). Change it in Ads Manager.` : null);

/** The status Meta holds now (live first, then the row) and the one move from it. */
export function statusMove(row, live) {
  const map = row.level === 'ad' ? 'ads' : row.level === 'adset' ? 'adsets' : 'campaigns';
  const lv = live && live[map] && live[map][row.id];
  const status = String((lv && lv.status) || row.status || '').toUpperCase();
  /* an ad's synced status is Meta's effective one: ADSET_PAUSED, CAMPAIGN_PAUSED or a review state (in review,
     disapproved...) means its own switch is on (audit 12-06), so the move from it is off, as the tree's switch shows */
  const on = row.level === 'ad' ? adStatusOf(status).on : status === 'ACTIVE';
  return { status, kind: on ? 'pause' : 'resume', to: on ? 'PAUSED' : 'ACTIVE', verb: on ? 'Turn off' : 'Turn on', gone: status === 'ARCHIVED' || status === 'DELETED' };
}

/** The sum of a campaign's ad set minimums (every set, paused ones too: Meta counts them). -> { sum, sets } */
export function minSum(live, campaignId) {
  const sets = Object.entries((live && live.adsets) || {}).filter(([, s]) => String(s.campaign) === String(campaignId) && num(s.min) > 0);
  return { sum: sets.reduce((t, [, s]) => t + num(s.min), 0), sets: sets.map(([id, s]) => ({ id, name: s.name, min: num(s.min), status: s.status })) };
}
/** The warning for a campaign budget under that sum, or null. */
export function minWarning(holder, amount, live, cur) {
  if (!holder || holder.level !== 'campaign' || !(amount > 0)) return null;
  const m = minSum(live, holder.id);
  if (!(m.sum > 0) || amount >= m.sum) return null;
  const off = m.sets.filter(s => s.status && s.status !== 'ACTIVE').length;
  return `Meta refuses a campaign budget under the sum of its ad set minimums: ${money(m.sum, cur)} across ${m.sets.length} ${m.sets.length === 1 ? 'set' : 'sets'}${off ? ` (${off} of them off; paused sets count)` : ''}. Take the minimums off first, or keep the budget at ${money(m.sum, cur)} or more.`;
}
/** Meta's own words on a refused write, said plainly. A refusal about minimums gets the reason in one line. */
export function metaWords(err) {
  const t = String(err || 'Meta did not answer.').trim();
  if (/minimum|min_spend|spend target|sum of/i.test(t)) return `Meta refused it: "${t}" A campaign budget cannot be under the sum of its ad set minimums, and paused sets count. Take the minimums off first.`;
  if (/changed since/i.test(t)) return t;
  return 'Meta refused it: ' + t;
}

/** The daily budget trap (Cole, 2026-11-29): a budget cut hits TODAY. Under what it already spent today, Meta stops it
    until midnight. -> { tone: 'bad'|'warn', text } or null. spent: dollars spent today on the object that holds the budget. */
export function cutStopsToday(from, to, spent, cur) {
  if (!(to > 0) || from == null || !(to < from) || spent == null) return null;
  if (to <= spent) return { tone: 'bad', text: `It already spent ${money(spent, cur)} today. A ${money(to, cur)} budget stops it for the rest of today; it starts again at midnight. To only slow it today, set ${money(spent, cur)} plus what it should spend in the hours left.` };
  if (to < spent * 1.25) return { tone: 'warn', text: `It already spent ${money(spent, cur)} today, so only ${money(to - spent, cur)} is left for the rest of today.` };
  return null;
}
/** The plain rule when today's spend is not known (never a $0 stand in). */
export const TODAY_UNKNOWN = 'Today\u2019s spend not known: a budget under what it already spent today stops it until midnight.';
/** Today's spend on the budget's holder from GET /api/meta/live?today= (live from Meta, with its read time).
    -> { state: 'ok', spent, at } | { state: 'sample', spent } | { state: 'unknown', why }. A missing, failed or
    malformed answer is unknown, never 0 (the synced spend table has no campaigns for today: it is not read here). */
export function todayOf(live, holder, { sample = false, tree = null, win = null } = {}) {
  if (!holder || holder.none) return { state: 'unknown', why: 'no budget holder' };
  if (sample) {
    const row = tree ? (holder.level === 'campaign' ? tree.campaign : tree.adset) : null;
    return row && row.spend != null ? { state: 'sample', spent: Math.round((+row.spend / Math.max(1, (win && win.days) || 7)) * 0.6) } : { state: 'unknown', why: 'sample' };
  }
  if (!live || live.failed) return { state: 'unknown', why: (live && live.failed) || 'no live read' };
  const t = live.today && live.today[holder.id];
  if (!t) return { state: 'unknown', why: 'not in the answer' };
  if (t.error) return { state: 'unknown', why: t.error };
  if (t.spend == null || !isFinite(+t.spend)) return { state: 'unknown', why: 'no number' };
  return { state: 'ok', spent: +t.spend, at: t.at || null };
}
/** What the worker does after a campaign budget write: each ACTIVE "Past buyers" set in it is capped at 10% of the
    new budget (split across them). -> { text, sets } or null. Runs on the server, not here. */
export function buyerCaps(holder, amount, live, appName, cur) {
  if (!holder || holder.level !== 'campaign' || !(amount > 0)) return null;
  const sets = Object.values((live && live.adsets) || {}).filter(s => String(s.campaign) === String(holder.id) && String(s.status).toUpperCase() === 'ACTIVE' && /past buyers/i.test(s.name || ''));
  if (!sets.length) return null;
  const cap = Math.max(1, Math.round((amount * BUYER_SHARE) / sets.length));
  const names = sets.map(s => '"' + s.name + '"').join(', ');
  return { cap, sets: sets.map(s => s.name),
    text: `After this, ${appName} sets the spend cap on ${sets.length === 1 ? 'the Past buyers set' : `all ${sets.length} Past buyers sets that are on`} to ${money(cap, cur)} a day (10% of the new budget${sets.length > 1 ? ', split' : ''}): ${names}. That runs on the server; Undo puts it back too.${sets.length > 1 ? ' An ended set that is still on takes a share: turn it off first if it should not.' : ''}` };
}

/* ---------- the goal read: the ad set first ---------- */
function verdict(r, goal, goalCost, cur) {
  if (!r) return null;
  if (r.lead) return { text: 'Lead ads, judged on cost per lead' + (r.cpl != null ? ': ' + money(r.cpl, cur) : ''), tone: 'quiet' };
  const roas = num(r.roasShown ?? r.roas), cpa = num(r.cpaShown ?? r.cpa);
  if (!(num(r.spend) > 0)) return { text: 'No spend in this range', tone: 'quiet' };
  if (goal == null && goalCost == null) return { text: [roas != null ? 'ROAS ' + roas.toFixed(2) + 'x' : null, cpa != null ? 'CPA ' + money(cpa, cur) : null].filter(Boolean).join(', ') + ' (no goal set)', tone: 'quiet' };
  const parts = [];
  let under = false;
  if (goal != null) { parts.push(roas == null ? 'no sales' : `ROAS ${roas.toFixed(2)}x vs ${(+goal).toFixed(2)}x`); if (roas == null || roas < goal) under = true; }
  if (goalCost != null && cpa != null) parts.push(`CPA ${money(cpa, cur)} vs ${money(goalCost, cur)}`);
  return { text: parts.join(', ') + (under ? ': under the goal' : ': meets the goal'), tone: under ? 'bad' : 'good', under };
}
/** Lines for the sheet, the ad set first: [{ label, name, text, tone }]. */
export function goalRead({ level, campaign, adset, ad }, goal, goalCost, cur) {
  const out = [];
  if (level === 'ad') {
    if (adset) out.push({ label: 'Ad set', name: adset.name, ...verdict(adset, goal, goalCost, cur) });
    if (ad) {
      const share = adset && num(adset.spend) > 0 && num(ad.spend) != null ? ad.spend / adset.spend : null;
      const v = verdict(ad, goal, goalCost, cur);
      out.push({ label: 'This ad', name: ad.name, ...v, text: v.text + (share != null ? `. ${Math.round(share * 100)}% of the set’s spend` : '') });
    }
  } else if (level === 'adset') { if (adset) out.push({ label: 'Ad set', name: adset.name, ...verdict(adset, goal, goalCost, cur) }); }
  else if (campaign) out.push({ label: 'Campaign', name: campaign.name, ...verdict(campaign, goal, goalCost, cur) });
  return out;
}

/** The house rules on a by-hand change, as plain warnings (the buyer decides; nothing here blocks).
    action: 'pause'|'resume'|'budget'; dir: 'up'|'down' for a budget. -> [{ tone, text }] */
export function warnings({ level, campaign, adset, ad }, { action, dir }, goal, goalCost) {
  const out = [];
  const target = level === 'ad' ? ad : level === 'adset' ? adset : campaign;
  const down = action === 'pause' || (action === 'budget' && dir === 'down');
  if (down && level !== 'ad' && target && PROSPECTING.test(target.name || '') && !(level === 'campaign' && action === 'budget'))
    out.push({ tone: 'bad', text: 'House rule: a New people set is never turned off or cut for weak ROAS; its job is finding new buyers. Fix it with new ads (and check the past buyer exclusion) unless this is a structure change.' });
  if (action === 'pause' && level === 'ad' && ad && adset) {
    const share = num(adset.spend) > 0 && num(ad.spend) != null ? ad.spend / adset.spend : 0;
    const v = verdict(adset, goal, goalCost);
    if (share >= 0.6 && v && v.tone === 'good') out.push({ tone: 'bad', text: `Ad set first: this ad takes ${Math.round(share * 100)}% of a set that meets the goal. It is likely the opener the smaller ads close on; turning it off can sink the set. Replace it, don't kill it.` });
    const e = enoughData({ spend: ad.spend, days: ad.age }, goalCost);
    /* judged on the ad's days live only: its spend here is the page's range, not its life, so a short range would
       call an old ad early */
    if (e.dayPip === false) out.push({ tone: 'warn', text: `Still inside its wait window (${e.words}; the rule waits for 2x goal spent and 3 days).` });
  }
  return out;
}

/* ---------- the bodies ---------- */
/** The reason the Change Log keeps (the worker clips it at 300). */
export const reasonOf = why => ('By hand on Ads, Meta: ' + String(why || '').trim()).slice(0, 280);
/** meta.check / meta.write body for a status move on the row itself. */
export function statusBody(act, row, kind, why, over = '') {
  return { act, kind, level: row.level, object: String(row.id), reason: reasonOf(why), ...(kind === 'resume' && over ? { over_pause: over } : {}) };
}
/** meta.check / meta.write body for a daily budget on the holder. */
export function budgetBody(act, holder, amount, why) {
  return { act, kind: 'budget', level: holder.level, object: String(holder.id), reason: reasonOf(why), amount: Math.round(+amount * 100) / 100 };
}
/** The % change from a budget to a new one: { change, big, text } (big over the 50% house line). */
export function changeOf(from, to) {
  if (!(from > 0) || !(to > 0)) return { change: null, big: false, text: '' };
  const change = (to - from) / from;
  return { change, big: Math.abs(change) > BIG, text: pctText(change) };
}
export { bigText };

/* ---------- the write steps (send = write.js write, or a test recorder) ---------- */
const errText = e => (e && e.message) || 'The server did not answer.';
const tryWrite = async (send, name, body) => { try { return await send(name, body); } catch (e) { return { ...((e && e.body) || {}), error: errText(e) }; } };
const realId = id => /^\d{6,}$/.test(String(id || ''));

/** The dry run. -> { body, dry, expect, big, change } or { error[, need, held] }. Nothing is written. */
export async function checkEdit(send, body, { sample = false } = {}) {
  if (!sample && !realId(body.object)) return { error: 'There is no Meta id on this row. Change it in Ads Manager.' };
  if (body.kind === 'budget' && !(body.amount > 0)) return { error: 'Type the new daily budget.' };
  const dry = await tryWrite(send, 'meta.check', { ...body, dry: true });
  if (!dry || dry.error) {
    if (dry && dry.need === 'over_pause' && dry.held) return { error: 'need over_pause', need: 'over_pause', held: dry.held, body };
    return { error: metaWords(dry && dry.error) };
  }
  const b = isBig(dry.step);
  return { body, dry, expect: expectOf(body.kind, dry.before), big: b.big, change: b.change };
}
/** The write, with the client line, the expected before and big over 50%. -> { writeId, writes (newest first), summary,
    after, caps, warn } or { error }. The Past buyers caps the worker set after a campaign budget ride along for Undo.
    The worker answers caps as a list (one per set, each may carry an error) or, when the whole pass failed, as one
    { error } object: either way the budget moved and the buyer is told which caps did not. capSets: the Past buyers
    set names the sheet expected, so a failed pass can name them. */
export async function makeEdit(send, plan, why, { capSets = [] } = {}) {
  const line = String(why || '').trim();
  if (!line) return { error: 'Write the one line the client will read.' };
  if (!plan || plan.error) return { error: 'Check with Meta first.' };
  const body = { ...plan.body, reason: reasonOf(line), client_why: line.slice(0, 600), ...(plan.big ? { big: true } : {}) };
  const w = await tryWrite(send, 'meta.write', { ...body, expect: plan.expect });
  if (!w || w.error) return { error: metaWords(w && w.error) };
  const caps = Array.isArray(w.caps) ? w.caps : [];
  const writes = [...caps.map(c => c && c.write).filter(Boolean).reverse(), w.write].filter(Boolean);
  const capFails = caps.filter(c => c && c.error).map(c => `${c.name}: ${c.error}`);
  let warn = capFails.length ? 'The budget changed, but a Past buyers cap did not: ' + capFails.join('; ') + '. Set it by hand.' : null;
  if (w.caps && !Array.isArray(w.caps) && w.caps.error)
    warn = `The budget changed, but the Past buyers cap was not set (${w.caps.error}).` + (capSets.length ? ` Set it by hand on ${capSets.map(n => '"' + n + '"').join(', ')}.` : ' Set it by hand on the Past buyers sets.');
  return { writeId: w.write || null, writes, summary: String(w.summary || 'Done.').replace(/^[^:]+:\s*/, ''), after: w.after || null,
    caps: caps.filter(c => c && !c.error && !c.same && c.write), warn };
}

/* ---------- the row after a write (the page shows the new value at once; the next read is fresh) ---------- */
/** Put a written value on the page's rows in place. edit: { level, id, status?, budget? }. -> true when a row moved. */
export function applyEdit(rows, edit) {
  let hit = false;
  const walk = list => (list || []).forEach(r => {
    if (r.level === edit.level && String(r.id) === String(edit.id)) {
      if (edit.status) r.status = edit.status;
      if (edit.budget != null) r.budget = edit.budget;
      hit = true;
    }
    walk(r.children);
  });
  walk(rows);
  return hit;
}
/** The row values a write leaves, from its body and the check's before: { after, before } as applyEdit edits. */
export function editsOf(body, dry) {
  const id = String(body.object), level = body.level;
  if (body.kind === 'budget') {
    const k = dry && dry.before && dry.before.daily_budget != null ? 'daily_budget' : 'lifetime_budget';
    const was = dry && dry.before && dry.before[k] != null ? +dry.before[k] / 100 : null;
    return { after: { level, id, budget: +body.amount }, before: { level, id, budget: was } };
  }
  const to = body.kind === 'pause' ? 'PAUSED' : 'ACTIVE';
  const was = dry && dry.before && dry.before.status ? dry.before.status : to === 'PAUSED' ? 'ACTIVE' : 'PAUSED';
  return { after: { level, id, status: to }, before: { level, id, status: was } };
}
export { LEVEL_WORD, money };
