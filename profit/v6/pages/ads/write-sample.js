/* Suggestions and Changes, sample world only: the writer a sample page puts in write.js (setWriter), so Yes, No and
   Undo run the real steps with no network. Nothing is sent anywhere; everything lives in this tab.
     meta.check      answers like the worker's dry run (v5 sampleDry): { ok, dry: true, name, step, before, detail }
     meta.write      { ok: true, write: 'mw_s<n>', summary, level, object, name, after } and a change log row shaped
                     like the worker's (metawrite.js logChange: event_type locus_write, actor, object_*, client_why,
                     note "Write mw_s<n>. ...") in sampleLog()
     meta.undo       refuses an unknown id, one already undone or one over 24 hours; else a row with note "Undo of mw_s<n>."
     buyer.decision  marks the row decided in this tab (sampleDecided()); 'clear' takes the mark off
     buyer.disagree  { id, answer: null }; an AI row is not a rule row: { error: 'Which call?' } as the worker says
     google.check    answers like google.js adsCampaignWrite (pause, resume, budget; a shared budget refused) on the
     google.write    Google campaigns the page hands in with sampleGoogle(rows) (the new look's switch and budget); a write
                     answers write: 'xw_s<n>' and logs a google_write row, which meta.undo puts back (googlewrite.js)
   The fixture buyer list (pages/_sample/buyer-list.json) gives names and budgets. A by-hand change from a row (edit.js)
   reads the page's own rows instead: sampleObjects(rows) hands them in, and a write keeps the new value there. */

import { APP_NAME } from '../../config.js';
import { fixture } from '../../data.js';
import { session } from '../../session.js';

const LOG = [];                 // change log rows made in this tab, raw /api/activities shape, oldest first
const WRITES = new Map();       // mw id -> the write
const DECIDED = new Map();      // `${act}|${object}|${action}` -> { decision, write_id, note, at }
const OBJECTS = new Map();      // the page's rows by id: { level, name, status, budget, fromRows: true }
let n = 0;
const TYPE = { ad: 'AD', adset: 'ADSET', campaign: 'CAMPAIGN' };
const WORD = { ad: 'ad', adset: 'ad set', campaign: 'campaign' };
const DAY = 24 * 3600e3;
const usd = cents => '$' + Math.round(+cents / 100).toLocaleString('en-US');

/** Forget everything this tab wrote (tests). */
export function resetSample() { LOG.length = 0; WRITES.clear(); DECIDED.clear(); OBJECTS.clear(); GOOGLE.clear(); n = 0; }
/* Google campaigns the page shows (v7 tables): google.check and google.write answer like adsCampaignWrite on them */
const GOOGLE = new Map();       // campaign id -> { name, status, budget, shared }
/** The Google campaign rows on the page, so a switch or a budget dry runs on what the row shows. */
export function sampleGoogle(rows) { (rows || []).forEach(r => { if (r && r.id) GOOGLE.set(String(r.id), { name: r.name, status: String(r.status || 'ENABLED').toUpperCase(), budget: r.budget ?? null, shared: !!r.budgetShared }); }); }
const gMoney = v => '$' + (+v).toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
/* google.js adsCampaignWrite, in this tab: the same refusals and words (pause, resume, budget only) */
function googleAnswer(name, b) {
  const c = GOOGLE.get(String(b.object || ''));
  if (!c) return { error: 'No such campaign in this brand’s Google Ads account.' };
  let before, after, summary;
  if (b.kind === 'pause' || b.kind === 'resume') {
    const to = b.kind === 'pause' ? 'PAUSED' : 'ENABLED';
    if (c.status === to) return { error: `"${c.name}" is already ${to.toLowerCase()}.` };
    before = { status: c.status }; after = { status: to };
    summary = `${b.kind === 'pause' ? 'Pause' : 'Turn on'} Google campaign "${c.name}": ${c.status.toLowerCase()} → ${to.toLowerCase()}`;
  } else if (b.kind === 'budget') {
    if (c.shared) return { error: `"${c.name}" uses a shared budget, which would move every campaign on it. Change it in Google Ads > Shared library.` };
    const from = +c.budget, to = Math.round(+b.amount * 100) / 100;
    if (!(to > 0)) return { error: 'The new budget must be more than zero.' };
    if (Math.abs(to - from) < 0.005) return { error: `The budget is already ${gMoney(from)}.` };
    before = { budget: from }; after = { budget: to };
    const pc = from ? Math.round((to - from) / from * 100) : null;
    summary = `Google campaign "${c.name}" daily budget ${gMoney(from)} → ${gMoney(to)}${pc != null ? ` (${pc >= 0 ? '+' : ''}${pc}%)` : ''}`;
  } else return { error: 'Unknown change.' };
  if (b.expect && Object.entries(b.expect).some(([k, v]) => k in before && String(before[k]) !== String(v))) return { error: `"${c.name}" changed since you opened this. Nothing was written; look again.`, stale: true };
  if (name === 'google.check' || b.dry) return { ok: true, dry: true, summary, name: c.name, before, after, sample: true };
  if (after.status) c.status = after.status; if (after.budget != null) c.budget = after.budget;
  /* logged like googlewrite.js googleLocusWrite: an xw_ id, a google_write row with client_why, undo through meta.undo */
  const id = 'xw_s' + (++n);
  WRITES.set(id, { id, platform: 'google', act: b.act, level: 'campaign', object: String(b.object), name: c.name, summary, before, at: new Date().toISOString(), undone: null });
  const row = logRow({ ...b, level: 'campaign' }, { summary, category: b.kind === 'budget' ? 'budget' : b.kind === 'pause' ? 'campaign_paused' : 'campaign_relaunched', name: c.name, client_why: b.client_why,
    note: `Write ${id}. Undo within 24h with undo_change.` });
  row.event_type = 'google_write'; row.object_type = 'GOOGLE_CAMPAIGN';
  return { ok: true, summary, name: c.name, before, after, write: id, note: `${summary}. Logged in the Change Log (undo: ${id}).`, sample: true };
}
/** The page's campaign > ad set > ad rows, so a by-hand change dry runs on what the row shows (edit.js). */
export function sampleObjects(rows) {
  const walk = list => (list || []).forEach(r => { if (r && r.id && ['campaign', 'adset', 'ad'].includes(r.level)) OBJECTS.set(String(r.id), { level: r.level, name: r.name, status: r.status || null, budget: r.budget ?? null, fromRows: true }); walk(r && r.children); });
  walk(rows);
}
/** The change log rows made in this tab, newest first, as GET /api/activities sends them. */
export const sampleLog = () => LOG.slice().reverse().map(r => ({ ...r }));
/** The decisions made in this tab: key `${act}|${object}|${action}` -> { decision, write_id, note, at }. */
export const sampleDecided = () => new Map(DECIDED);

async function rowFor(body) {
  const o = OBJECTS.get(String(body.object || ''));
  if (o && o.level === body.level) return o;
  const bl = await fixture('buyer-list').catch(() => ({ rows: [] }));
  const rows = (bl.rows || []).filter(r => r.act_id === body.act);
  return rows.find(r => r[body.level === 'ad' ? 'ad_id' : body.level === 'adset' ? 'adset_id' : 'campaign_id'] === body.object && r.level === body.level)
    || rows.find(r => [r.ad_id, r.adset_id, r.campaign_id, r.object].includes(body.object)) || null;
}
const nameOf = (r, body) => (!r ? String(body.object || '') : r.level === body.level ? r.name : body.level === 'adset' ? r.adset || r.name : body.level === 'campaign' ? r.campaign || r.name : r.name);
const brandName = act => ((session().brands || []).find(b => b.id === act) || {}).name || 'Sample brand';
const who = () => { const me = session().me || {}; return me.name || me.email || 'Someone'; };

/* what the dry run reads (v5 sampleDry) */
function dryOf(r, body) {
  const name = nameOf(r, body);
  const detail = 'Sample: no real ad account was read.';
  if (body.kind === 'budget') {
    const from = Math.round((r && r.budget > 0 && r.level === body.level ? r.budget : body.amount / 1.25) * 100);
    return { ok: true, dry: true, name, step: [{ field: 'daily_budget', from: String(from), to: String(Math.round(body.amount * 100)) }], before: { daily_budget: String(from) }, detail };
  }
  if (body.kind === 'min_spend') return { ok: true, dry: true, name, step: [{ field: 'daily_min_spend_target', from: '2000', to: '0' }], before: { daily_min_spend_target: '2000' }, detail };
  const to = body.kind === 'resume' ? 'ACTIVE' : 'PAUSED';
  if (r && r.fromRows && r.status === to) return { error: `${WORD[body.level] || 'ad set'} "${name}" is already ${to}.` };
  const from = r && r.fromRows && r.status ? r.status : to === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
  return { ok: true, dry: true, name, step: [{ field: 'status', from, to }], before: { status: from }, detail };
}
/* the worker's own words for a write (metawrite.js: the summary, the Change Log line, the category) */
function linesOf(body, dry) {
  const lv = WORD[body.level] || 'ad set', name = dry.name, s = dry.step[0];
  if (body.kind === 'budget') {
    const pc = Math.round(((+s.to - +s.from) / +s.from) * 100);
    const line = `${lv} "${name}" budget ${usd(s.from)}/day to ${usd(s.to)}/day (${pc >= 0 ? '+' : ''}${pc}%)`;
    return { line, log: 'Budget: ' + line, category: 'budget' };
  }
  if (body.kind === 'min_spend') { const line = `${lv} "${name}" minimum ${usd(s.from)} a day to none`; return { line, log: 'Spend limits: ' + line, category: 'budget' }; }
  const on = s.to === 'ACTIVE';
  const line = `Turn ${on ? 'on' : 'off'} ${lv} "${name}"`;
  const category = body.level === 'ad' ? (on ? 'ad_relaunched' : 'ad_paused') : (on ? 'campaign_relaunched' : 'campaign_paused');
  return { line, log: `${line}: ${s.from} to ${s.to}`, category };
}
function logRow(body, { summary, category, note, client_why, name }) {
  const row = { id: 'manual:s' + (LOG.length + 1), act_id: body.act, event_time: new Date().toISOString(), event_type: 'locus_write', actor: who() + ' in ' + APP_NAME,
    object_type: TYPE[body.level] || null, object_id: String(body.object || ''), object_name: name || null, category, summary, reason: body.reason || null,
    note, confirmed: 1, manual: 1, client_why: client_why || null, account_name: brandName(body.act) };
  LOG.push(row);
  return row;
}

/** The sample writer: fn(name, body) for write.js setWriter. */
export async function sampleWrite(name, body = {}) {
  if (name === 'meta.check' || name === 'meta.write') {
    const r = await rowFor(body);
    const dry = dryOf(r, body);
    if (name === 'meta.check' || dry.error) return dry;
    if (r && r.fromRows) { const s0 = dry.step[0]; if (s0.field === 'status') r.status = s0.to; else r.budget = +s0.to / 100; }
    const id = 'mw_s' + (++n);
    const L = linesOf(body, dry);
    const at = new Date().toISOString();
    WRITES.set(id, { id, act: body.act, level: body.level, object: body.object, name: dry.name, summary: L.log, before: dry.before, at, undone: null });
    logRow(body, { summary: L.log, category: L.category, name: dry.name, client_why: body.client_why,
      note: `Write ${id}. Undo within 24h from the toast in ${APP_NAME} or with meta_undo.` });
    return { ok: true, write: id, summary: `${brandName(body.act)}: ${L.line}`, level: body.level, object: body.object, name: dry.name,
      after: Object.fromEntries(dry.step.map(s => [s.field, s.to])), act: body.act, sample: true };
  }
  if (name === 'meta.undo') {
    const w = WRITES.get(String(body.write || ''));
    if (!w) return { error: 'Nothing to undo by that id.' };
    if (body.act && w.act !== body.act) return { error: 'That change belongs to another brand.' };
    if (w.undone) return { error: 'Already undone.' };
    if (Date.now() - Date.parse(w.at) >= DAY) return { error: `That write is older than 24 hours (${w.at}). Make the change again as a new card instead.` };
    w.undone = new Date().toISOString();
    if (w.platform === 'google') {
      const g = GOOGLE.get(String(w.object));
      if (g && w.before) { if (w.before.status) g.status = w.before.status; if (w.before.budget != null) g.budget = w.before.budget; }
      const row = logRow({ act: w.act, level: 'campaign', object: w.object }, { summary: 'Undone: ' + w.summary, category: 'other', name: w.name, note: `Undo of ${w.id}.` });
      row.event_type = 'google_write'; row.object_type = 'GOOGLE_CAMPAIGN';
      return { ok: true, note: 'Undone: ' + w.summary + '.', object: w.object, level: 'campaign', platform: 'google', before: w.before, sample: true };
    }
    const o = OBJECTS.get(String(w.object));
    if (o && w.before) { if (w.before.status) o.status = w.before.status; if (w.before.daily_budget != null) o.budget = +w.before.daily_budget / 100; }
    logRow({ act: w.act, level: w.level, object: w.object }, { summary: 'Undone: ' + w.summary, category: 'other', name: w.name, note: `Undo of ${w.id}.` });
    return { ok: true, note: 'Undone: ' + w.summary + '.', object: w.object, level: w.level, before: w.before, sample: true };
  }
  if (name === 'google.check' || name === 'google.write') return googleAnswer(name, body);
  if (name === 'buyer.decision') {
    const k = `${body.act}|${body.object}|${body.action}`;
    if (body.decision === 'clear') DECIDED.delete(k);
    else DECIDED.set(k, { decision: body.decision, write_id: body.write_id || null, note: body.note || null, at: new Date().toISOString() });
    return { ok: true, sample: true };
  }
  if (name === 'buyer.disagree') {
    if (body.row && body.row.kind === 'ai') return { error: 'Which call?' };
    return { id: 'dg_s' + (++n), answer: null, sample: true };
  }
  return { ok: true, sample: true };
}
