/* PRODUCTION ALERTS (2026-12-07, Cole: "Locus should fully replace Asana and Frame for creative production"). Asana used
 * to tell the team when a task was given to them, came due or named them. Locus does it now, for its own cards:
 *
 *   assigned   a card is given to someone (in Locus, or still in Asana during the move)     area event 'assigned'
 *   due        an open card's due date is tomorrow, today, or it went late in the last 3 days  area event 'assigned'
 *   mention    a comment writes @Name                                                          area event 'mentions'
 *   review     a card moves to Review: the brand's reviewer (Who does what)                    area event 'approvals'
 *   ready      a card moves to Ready: the brand's buyer                                        area event 'approvals'
 *
 * Each event is ONE row in p_prod_alert, keyed so the same event can never be sent twice (the Slack noise rules: only
 * asks, once per change). A row is sent two ways: a bell row (p_notice, the same table the bell reads) and a Slack DM in
 * the lane format. Each way follows the person's own choice (notifyareas.js: Production > the event, in the app / Slack);
 * a person who never saved Production gets the defaults that page shows. Quiet hours (automations.js, What reaches me):
 * the bell row is written at once and the DM waits for the morning read hour; the hourly tick sends it then.
 * The person who made the change is never told about it. Never throws into the action behind it.
 * The DM can be switched off for everyone with settings jobOn:prodAlertDm = 'off' (mentions keep jobOn:cardCommentDm).
 * Tests: node test-prodreplace.mjs. */
import { ROSTER } from './actions.js';
import { slackIdOf } from './morningcard.js';
import { addNotice, ensure as ensureNotices, deliveryOf, quietHold } from './automations.js';
import { choiceOf, allows, areaWants, DEFAULTS } from './notifyareas.js';
import { laneBlocks } from './lane.js';
import { jobOn } from './jobflags.js';
import { teamFor } from './handoff.js';

const LOCUS = 'https://mobiuslocus.com/profit/';
const cardUrl = id => `${LOCUS}?open=production&card=${encodeURIComponent(id)}`;
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const noDash = s => String(s ?? '').replace(/\s*[—–]\s*/g, ', ');
const pEsc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const lower = s => String(s || '').trim().toLowerCase();
const safe = (s, d) => { try { return s == null || s === '' ? d : JSON.parse(s); } catch { return d; } };
const EVENT = { assigned: 'assigned', due: 'assigned', mention: 'mentions', review: 'approvals', ready: 'approvals' };
export const OPEN_COLUMNS = ['brief', 'making', 'review'];   // the columns where a due date still matters (approved work is never late)

/** The teammate a card or a tag names (first name; "William Sampindi" is William, "Nomaqhawe" is Noma). */
export function personOf(name) {
  const n = clean(name, 60).toLowerCase().split(' ')[0];
  if (!n) return null;
  return ROSTER.find(r => r.name && (r.name.toLowerCase() === n || (r.name.length >= 4 && n.startsWith(r.name.toLowerCase())))) || null;
}
const personByEmail = e => ROSTER.find(r => r.email && r.email === lower(e)) || null;
/** Is `by` (an email, a name, 'Asana') this person? */
const isSelf = (p, by) => !!p && !!by && (lower(by) === lower(p.email) || (!/@/.test(by) && personOf(by) === p));

let ready = false;
export async function ensureAlerts(env) {
  if (ready) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_prod_alert (key TEXT PRIMARY KEY, kind TEXT NOT NULL, card_id TEXT, act_id TEXT, person TEXT, email TEXT,
    title TEXT NOT NULL, ask TEXT, why TEXT, button_for TEXT, bell_at TEXT, slack_at TEXT, slack_hold TEXT, created_at TEXT NOT NULL)`).run();
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS p_prod_alert_card ON p_prod_alert (card_id, kind)`).run().catch(() => {});
  ready = true;
}
export function _resetAlerts() { ready = false; }

/** Writes the event once. True when it is new (a key already there = this event was already told). */
export async function queueAlert(env, a) {
  await ensureAlerts(env);
  const p = a.person;
  if (!p || !p.name) return false;
  const r = await env.DB.prepare(`INSERT INTO p_prod_alert (key, kind, card_id, act_id, person, email, title, ask, why, button_for, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
    ON CONFLICT(key) DO NOTHING`).bind(clean(a.key, 200), a.kind, a.card?.id || null, a.card?.act_id || null, p.name, p.email || null, noDash(clean(a.title, 300)), noDash(clean(a.ask, 400)) || null,
      noDash(clean(a.why, 600)) || null, a.button_for || a.kind, a.at || new Date().toISOString()).run();
  return !!(r && r.meta && r.meta.changes > 0);
}

async function brandName(env, d, act) {
  if (!d || !d.listBrands) return 'Agency';
  return ((await d.listBrands(env).catch(() => [])) || []).find(b => b.act_id === act)?.name || 'Agency';
}
async function dmPerson(env, d, p, text, blocks) {
  if (!d || !d.slackApi) return 'Slack is not connected';
  let id = await slackIdOf(env, d, p.name).catch(() => null);
  if (!id && p.email) { const u = await d.slackApi(env, 'users.lookupByEmail', { email: p.email }).catch(() => null); id = u && u.ok && u.user && u.user.id || null; }
  if (!id) return 'No Slack account found';
  const r = await d.slackApi(env, 'chat.postMessage', { channel: id, text, ...(blocks ? { blocks } : {}), unfurl_links: false }).catch(e => ({ ok: false, error: e.message }));
  return r && r.ok ? 'sent' : `Slack said ${(r && r.error) || 'nothing'}`;
}

/** Sends one queued event the ways the person chose. `opts.noBell` = another path already wrote this card's bell row.
 *  Answers { bell, slack } with 'sent', 'held' or the reason it was not sent. */
export async function sendAlert(env, d, key, opts = {}) {
  await ensureAlerts(env);
  const a = await env.DB.prepare(`SELECT * FROM p_prod_alert WHERE key = ?1`).bind(key).first().catch(() => null);
  if (!a) return { bell: 'no such alert', slack: 'no such alert' };
  const p = personOf(a.person) || { name: a.person, email: a.email };
  const now = d && d.now ? new Date(d.now()) : new Date();
  const ev = EVENT[a.kind] || 'everything';
  const choice = p.email ? await choiceOf(env, p.email) : null;
  const out = { bell: a.bell_at ? 'sent' : null, slack: a.slack_at ? (String(a.slack_at).startsWith('skip') ? a.slack_at : 'sent') : null };
  if (!a.bell_at) {
    let bell;
    if (opts.noBell) bell = 'skip: told by the hand off';
    else if (!p.email) bell = 'skip: no email on the roster';
    else if (!allows(choice, 'production', ev, 'in_app', areaWants(DEFAULTS, 'production', ev, 'in_app'))) bell = 'skip: turned off in What reaches me';
    else {
      try {
        await ensureNotices(env);
        await addNotice(env, { person: p.email, brand_id: a.act_id, kind: 'tell', title: a.title, body: a.why || null, button: a.card_id ? { kind: 'card', card: a.card_id, for: a.button_for || a.kind } : null, home: true, at: now.toISOString() });
        bell = 'sent';
      } catch (e) { bell = `skip: ${clean(e.message, 120)}`; }
    }
    await env.DB.prepare(`UPDATE p_prod_alert SET bell_at = ?2 WHERE key = ?1`).bind(key, bell === 'sent' ? now.toISOString() : bell).run().catch(() => {});
    out.bell = bell;
  }
  if (!a.slack_at) {
    const job = a.kind === 'mention' ? await jobOn(env, 'cardCommentDm') : await jobOn(env, 'prodAlertDm');
    let slack = null;
    if (!allows(choice, 'production', ev, 'slack', job && areaWants(DEFAULTS, 'production', ev, 'slack'))) slack = 'skip: turned off in What reaches me';
    else {
      const hold = p.email ? quietHold(await deliveryOf(env, p.email).catch(() => null), now) : null;
      if (hold && !(a.slack_hold && a.slack_hold <= now.toISOString())) {
        if (a.slack_hold !== hold) await env.DB.prepare(`UPDATE p_prod_alert SET slack_hold = ?2 WHERE key = ?1`).bind(key, a.slack_hold || hold).run().catch(() => {});
        out.slack = 'held'; return out;
      }
      const m = laneBlocks({ lane: 'CREATIVE', brand: await brandName(env, d, a.act_id), who: p.name, ask: a.ask || a.title, why: a.why || '', buttons: a.card_id ? [{ label: 'Open the card', url: cardUrl(a.card_id) }] : [] });
      const said = await dmPerson(env, d, p, m.text, m.blocks);
      slack = said === 'sent' ? 'sent' : `skip: ${said}`;
    }
    await env.DB.prepare(`UPDATE p_prod_alert SET slack_at = ?2 WHERE key = ?1`).bind(key, slack === 'sent' ? now.toISOString() : slack).run().catch(() => {});
    out.slack = slack;
  }
  return out;
}

/** Queue, then send now when there is a `d` that can (a request); a tick with no Slack sends it on the hour. */
export async function alert(env, d, a, opts = {}) {
  try {
    const p = a.person;
    if (!p || isSelf(p, a.by)) return { skipped: 'the person made the change' };
    const fresh = await queueAlert(env, a);
    if (!fresh) return { skipped: 'already told' };
    if (!d || !d.slackApi) return { queued: true };
    return { queued: true, ...(await sendAlert(env, d, a.key, opts)) };
  } catch (e) { console.log('prod alert: ' + e.message); return { error: e.message }; }
}
const label = card => `#${card.num} "${clean(card.title, 60)}"`;
const nameOf = by => (/@/.test(String(by || '')) ? (personByEmail(by)?.name || String(by).split('@')[0]) : clean(by, 40) || 'Someone');

/** A card was given to `owner` (a first name or Asana's full name). Told once per card and person; giving it to someone
 *  else clears the old person's key, so a card handed back is told again. */
export async function assignedAlert(env, d, card, owner, { by = null, was = null } = {}) {
  try {
    const p = personOf(owner);
    const old = personOf(was);
    if (old === p) return { skipped: 'same person' };
    await ensureAlerts(env);
    await env.DB.prepare(`DELETE FROM p_prod_alert WHERE card_id = ?1 AND kind = 'assigned' AND person != ?2`).bind(card.id, p ? p.name : '').run().catch(() => {});
    if (!p) return { skipped: 'not on the team' };
    const due = /^\d{4}-\d{2}-\d{2}$/.test(card.due_on || '') ? card.due_on : '';
    return alert(env, d, { key: `assigned:${card.id}:${p.name}`, kind: 'assigned', card, person: p, by,
      title: `Card ${card.num} "${clean(card.title, 60)}" is yours`, ask: `Make ${pEsc(label(card))}`, why: `${nameOf(by)} gave it to you${due ? `. Due ${due}` : ''}.` });
  } catch (e) { return { error: e.message }; }
}

/** A card moved. Review asks the brand's reviewer, Ready asks the brand's buyer; every other column tells nobody.
 *  `told` = the hand off (handoff.js) writes this card's bell row in the same action, so only the DM goes. */
export async function moveAlert(env, d, card, to, { by = null, from = null, told = false } = {}) {
  try {
    if (!['review', 'ready'].includes(to) || from === to) return { skipped: 'nothing to ask' };
    const role = to === 'review' ? 'reviewer' : 'buyer';
    const emails = await teamFor(env, card.act_id, role).catch(() => []);
    const out = [];
    const stamp = new Date().toISOString().slice(0, 16);
    for (const e of emails) {
      const p = personByEmail(e) || { name: e.split('@')[0], email: e };
      out.push(await alert(env, d, { key: `${to}:${card.id}:${p.name}:${stamp}`, kind: to, button_for: role, card, person: p, by,
        title: to === 'review' ? `Card ${card.num} "${clean(card.title, 60)}" has new ads to review` : `Card ${card.num} "${clean(card.title, 60)}" is approved and ready to load`,
        ask: to === 'review' ? `Review ${pEsc(label(card))}` : `Load ${pEsc(label(card))}`,
        why: to === 'review' ? `${nameOf(by)} moved it to Review.` : `It is approved${by ? ` (last call by ${nameOf(by)})` : ''}.` }, { noBell: told }));
    }
    return { told: out };
  } catch (e) { return { error: e.message }; }
}

/** @Name in a comment: one alert per comment and person. Answers the Slack result as the old DM did (true = sent). */
export async function mentionAlert(env, d, card, p, { commentId, by = null, byName = '', text = '' } = {}) {
  const r = await alert(env, d, { key: `mention:${commentId}:${p.name}`, kind: 'mention', card, person: p, by,
    title: `${clean(byName, 40) || 'Someone'} wrote to you on card ${card.num}`, ask: `Answer ${pEsc(byName)} on ${pEsc(label(card))}`, why: `"${pEsc(clean(text, 300))}"` });
  return r.slack === 'sent';
}

/** The hourly pass: queue the due alerts (between 7am and 6pm Central, so a 2am tick never DMs), then send every row
 *  still waiting (quiet hours that ended, an event the Asana sync queued). */
export async function prodAlertTick(env, d, { limit = 40 } = {}) {
  const out = { due: 0, sent: 0 };
  try {
    await ensureAlerts(env);
    const hour = d && d.centralHour ? d.centralHour() : 12;
    const today = d && d.centralDate ? d.centralDate() : new Date().toISOString().slice(0, 10);
    if (hour >= 7 && hour < 18) out.due = await dueScan(env, d, today);
    const now = new Date().toISOString();
    const rows = (await env.DB.prepare(`SELECT key FROM p_prod_alert WHERE (bell_at IS NULL OR (slack_at IS NULL AND (slack_hold IS NULL OR slack_hold <= ?1)))
      AND created_at >= ?2 ORDER BY created_at LIMIT ${Math.max(1, Math.min(200, limit))}`).bind(now, new Date(Date.now() - 3 * 864e5).toISOString()).all().catch(() => ({ results: [] }))).results || [];
    for (const r of rows) { const s = await sendAlert(env, d, r.key).catch(() => null); if (s && (s.bell === 'sent' || s.slack === 'sent')) out.sent++; }
  } catch (e) { out.error = e.message; }
  return out;
}

const addDays = (ymd, n) => { const t = new Date(`${ymd}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
/** Open cards (Brief, Making, Review) with an owner and a due date tomorrow, today or up to 3 days late. */
export async function dueScan(env, d, today) {
  const tomorrow = addDays(today, 1), floor = addDays(today, -3);
  const rows = (await env.DB.prepare(`SELECT id, act_id, num, title, assignee_name, due_on, board_stage, stage FROM p_br_batch
    WHERE due_on IS NOT NULL AND due_on >= ?1 AND due_on <= ?2 AND assignee_name IS NOT NULL AND assignee_name != ''
      AND COALESCE(board_stage, '') NOT IN ('ready', 'scheduled', 'live', 'off', 'done') AND stage != 'done' LIMIT 300`).bind(floor, tomorrow).all().catch(() => ({ results: [] }))).results || [];
  let n = 0;
  for (const c of rows) {
    if (c.board_stage && !OPEN_COLUMNS.includes(c.board_stage)) continue;
    const p = personOf(c.assignee_name);
    if (!p) continue;
    const when = c.due_on === tomorrow ? 'tomorrow' : c.due_on === today ? 'today' : 'late';
    const title = when === 'late' ? `Card ${c.num} "${clean(c.title, 60)}" is late (it was due ${c.due_on})` : `Card ${c.num} "${clean(c.title, 60)}" is due ${when}`;
    const r = await queueAlert(env, { key: `due:${c.id}:${c.due_on}:${when}:${p.name}`, kind: 'due', card: c, person: p, title,
      ask: when === 'late' ? `Finish ${pEsc(label(c))} or move its date` : `Finish ${pEsc(label(c))} by ${when === 'today' ? 'today' : 'tomorrow'}`, why: `Due ${c.due_on}.` });
    if (r) n++;
  }
  return n;
}

/** What the card sheet shows under the people: the alerts sent for this card (team only). */
export async function alertsOf(env, cardId) {
  await ensureAlerts(env);
  return ((await env.DB.prepare(`SELECT kind, person, title, bell_at, slack_at, slack_hold, created_at FROM p_prod_alert WHERE card_id = ?1 ORDER BY created_at DESC LIMIT 30`).bind(cardId).all().catch(() => ({ results: [] }))).results || [])
    .map(r => ({ kind: r.kind, person: r.person, title: r.title, at: r.created_at, bell: !!r.bell_at && !String(r.bell_at).startsWith('skip'), slack: r.slack_at && !String(r.slack_at).startsWith('skip') ? 'sent' : r.slack_hold && !r.slack_at ? 'held' : 'no' }));
}
export const _test = { personOf, isSelf, safe };
