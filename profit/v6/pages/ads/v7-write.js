/* v7 campaign tables: the writes behind a row's switch and budget cell. No new route: Meta goes through the same door
   as the Change sheet and a suggestion's Yes (write.js meta.check then meta.write, edit-model.js bodies, so every change
   lands in the Change Log with Undo for 24 hours); Google through POST /api/google/write (google.check, a dry run, then
   google.write with the old value and the client line; pause, resume and budget only). The worker logs a Google write in
   the Change Log too (write: 'xw_...'), so Undo goes through meta.undo like Meta's. Sample mode sends nothing.
     metaSwitch(o, row, next)     -> Promise<boolean>. A move a house rule flags (New people off, the anchor of a working
                                     set, an ad inside its wait window) or one Meta wants a reason for opens the full sheet.
     metaBudgetCheck(o, row, amt) -> { error } | { lines, big, commit }  for budgetCell: the dry run, the 50% line, a cut
                                     under today's spend, the house rules and the campaign minimums, before any write.
     googleSwitch / googleBudgetCheck  the same for a Google campaign.
   o: { brand, rows, win, model, goal, goalCost, editOpts, onDone(edit), onUndo(edit), onRows() } */

import { toast } from '../../kit.js';
import { write } from '../../write.js';
import { isSample } from '../../data.js';
import { APP_NAME } from '../../config.js';
import { doneToast, undoWrites } from './act.js';
import { openEdit, liveFor, todayReadText } from './edit.js';
import * as E from './edit-model.js';
import { clientWhy, googleBody, googleUndo } from './v7-model.js';

const send = (name, body) => write(name, body);
const errOf = e => (e && e.message) || 'It did not answer.';

/* ---------- Meta ---------- */
/** After a write: put the new value on the rows, redraw, and the toast with Undo (the Change Log keeps it 24 hours). */
function landed(o, r, plan) {
  const ed = E.editsOf(plan.body, plan.dry);
  o.onDone(ed.after);
  if (r.warn) toast(r.warn, { tone: 'bad', ms: 8000 });
  else if (r.caps && r.caps.length) toast('Past buyers cap set to ' + E.money(r.caps[0].cap, o.brand.currency) + ' a day on ' + r.caps.length + (r.caps.length === 1 ? ' set.' : ' sets.'), { ms: 6000 });
  doneToast(r.summary ? r.summary.charAt(0).toUpperCase() + r.summary.slice(1) : r.summary, r.writes.length ? () => undoWrites(o.brand.id, r.writes, ok => { if (ok) o.onUndo(ed.before); }) : null);
}

/** The switch on a Meta row. */
export async function metaSwitch(o, row) {
  const tree = E.treeOf(o.rows, row);
  const move = E.statusMove(row, null);
  if (move.gone) { toast('This one is ' + move.status.toLowerCase() + ' in Meta. It cannot be turned on from here.', { tone: 'bad' }); return false; }
  /* a house rule speaks first: the full sheet shows it, the goal read with the ad set first, and asks for the why */
  const rules = E.warnings({ level: row.level, ...tree }, { action: move.kind }, o.goal, o.goalCost);
  const sheet = () => { openEdit({ ...o.editOpts, row, start: 'status' }); return false; };
  /* a whole campaign going off (its New people set with it) always goes through the full sheet: goal read, rules, the why */
  if (row.level === 'campaign' && move.kind === 'pause') return sheet();
  if (rules.length) return sheet();
  const why = clientWhy({ kind: move.kind, level: row.level, name: row.name });
  const plan = await E.checkEdit(send, E.statusBody(o.brand.id, row, move.kind, why), { sample: isSample() });
  if (plan.need === 'over_pause') return sheet();
  if (plan.error) { toast(plan.error, { tone: 'bad', ms: 8000 }); return false; }
  const r = await E.makeEdit(send, plan, why);
  if (r.error) { toast(r.error, { tone: 'bad', ms: 8000 }); return false; }
  landed(o, r, plan);
  return true;
}

/** The budget cell on a Meta row that holds its budget (a CBO campaign or an ABO ad set). */
export async function metaBudgetCheck(o, row, amount) {
  const tree = E.treeOf(o.rows, row);
  if (!tree.campaign) return { error: 'This row is not on the page any more. Read the page again.' };
  const cur = o.brand.currency;
  const sample = isSample();
  /* Meta's live budget, minimums and today's spend for this campaign (GET /api/meta/live; sample: the page's rows) */
  let live;
  try { live = await liveFor(o.brand, tree); } catch (e) { live = E.liveFromTree(tree.campaign); live.failed = errOf(e); }
  const holder = E.holderOf(row, tree, live);
  if (holder.none) return { error: holder.note };
  if (holder.level !== row.level || String(holder.id) !== String(row.id)) return { error: holder.note || 'Change this budget from the row that holds it.' };
  if (!(holder.daily > 0)) return { error: E.lifetimeNote(holder) || 'Meta shows no daily budget here. Change it in Ads Manager.' };
  const from = holder.daily;
  const why = clientWhy({ kind: 'budget', level: row.level, name: row.name, from, to: amount, cur });
  const plan = await E.checkEdit(send, E.budgetBody(o.brand.id, holder, amount, why), { sample });
  if (plan.error) return { error: plan.error };
  const lines = [];
  const ch = E.changeOf(from, amount);
  if (plan.big || ch.big) lines.push({ tone: 'bad', text: E.bigText(plan.change != null ? plan.change : ch.change) + ' The house line is 50% a step.' });
  lines.push(...E.warnings({ level: row.level, ...tree }, { action: 'budget', dir: amount > from ? 'up' : 'down' }, o.goal, o.goalCost));
  const today = E.todayOf(live, holder, { sample, tree, win: o.win });
  const stop = today.state !== 'unknown' ? E.cutStopsToday(from, amount, today.spent, cur) : null;
  if (stop) lines.push({ tone: stop.tone, text: stop.text + (today.state === 'sample' ? ' (Sample: a stand in for today’s spend.)' : todayReadText(today.at, o.brand.tz)) });
  else if (amount < from && today.state === 'unknown') lines.push({ tone: 'warn', text: E.TODAY_UNKNOWN });
  const min = E.minWarning(holder, amount, live, cur);
  if (min) lines.push({ tone: 'bad', text: min });
  const caps = E.buyerCaps(holder, amount, live, APP_NAME, cur);
  if (caps) lines.push({ tone: 'note', text: caps.text });
  return { big: !!(plan.big || ch.big), lines, commit: async () => {
    const r = await E.makeEdit(send, plan, why, { capSets: (caps && caps.sets) || [] });
    if (r.error) { toast(r.error, { tone: 'bad', ms: 8000 }); return false; }
    landed(o, r, plan);
    return true;
  } };
}

/* ---------- Google ---------- */
const gTry = async (name, body) => { try { return await send(name, body); } catch (e) { return { ...((e && e.body) || {}), error: errOf(e) }; } };
const gWords = t => String(t || 'Google Ads did not answer.');
/** Google's campaign read has no spend for today, so a cut cannot be checked against it: say so instead. */
export const GOOGLE_TODAY_UNKNOWN = 'Today’s spend on this campaign is not read here, so a budget under what it already spent today is not caught before the change.';
/** Undo from the toast: a logged write (xw_) through meta.undo (the Change Log marks it undone and asks first when the
    campaign moved since); one with no log id, the same write back. */
async function gUndo(o, row, r, before) {
  if (r.write) { await undoWrites(o.brand.id, [r.write], ok => { if (ok) o.onUndo({ id: row.id, ...before }); }); return; }
  const u = await gTry('google.write', googleUndo(o.brand.id, row, before));
  if (!u || u.error) { toast('Could not undo: ' + gWords(u && u.error), { tone: 'bad', ms: 7000 }); return; }
  o.onUndo({ id: row.id, ...before });
  toast('Undone. Google has the old value back.', { tone: 'good', ms: 3200 });
}
function gLanded(o, row, r) {
  const before = r.before || {};
  o.onDone({ id: row.id, ...(r.after || {}) });
  if (r.warn) toast(r.warn, { tone: 'bad', ms: 8000 });
  const summary = String(r.summary || 'Done.').replace(/^Google campaign /, '').replace(/→/g, 'to') + '.';
  doneToast(summary, () => gUndo(o, row, r, before));
}
/** The switch on a Google campaign: a dry run, then the write with what the dry run read as the expected before. */
export async function googleSwitch(o, row, next) {
  const kind = next ? 'resume' : 'pause';
  const dry = await gTry('google.check', googleBody(o.brand.id, row, kind, { dry: true }));
  if (!dry || dry.error) { toast(gWords(dry && dry.error), { tone: 'bad', ms: 8000 }); return false; }
  const why = clientWhy({ kind, name: row.name, platform: 'Google' });
  const r = await gTry('google.write', googleBody(o.brand.id, row, kind, { expect: dry.before || null, why }));
  if (!r || r.error) { toast(gWords(r && r.error), { tone: 'bad', ms: 8000 }); return false; }
  gLanded(o, row, r);
  return true;
}
/** The budget cell on a Google campaign. */
export async function googleBudgetCheck(o, row, amount) {
  const dry = await gTry('google.check', googleBody(o.brand.id, row, 'budget', { amount, dry: true }));
  if (!dry || dry.error) return { error: gWords(dry && dry.error) };
  const from = dry.before && dry.before.budget != null ? +dry.before.budget : +row.budget;
  const ch = E.changeOf(from, amount);
  const lines = ch.big ? [{ tone: 'bad', text: E.bigText(ch.change).replace('Meta may restart learning on it.', 'Smart bidding may need a few days to settle.') }] : [];
  if (amount < from) lines.push({ tone: 'warn', text: GOOGLE_TODAY_UNKNOWN });
  const why = clientWhy({ kind: 'budget', name: row.name, from, to: amount, cur: o.brand.currency, platform: 'Google' });
  return { big: ch.big, lines, commit: async () => {
    const r = await gTry('google.write', googleBody(o.brand.id, row, 'budget', { amount, expect: dry.before || null, why }));
    if (!r || r.error) { toast(gWords(r && r.error), { tone: 'bad', ms: 8000 }); return false; }
    gLanded(o, row, r);
    return true;
  } };
}
