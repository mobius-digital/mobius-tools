/* BUYING CHECK-IN: LAUNCH FROM THE PAGE (2026-12-17, step 2 of the new flow; Cole: "yes, real launches and schedules
 * into Meta through Locus with the Change Log and undo").
 *
 *   POST /api/buying-checkin/go        {act, card, adset_id, file_ids: [..], when: 'now' | 'tonight' | 'at', at_local?}
 *        Makes the picked approved ads of a Ready card in that ad set (launch.js batchCreate: the brief's copy, the
 *        team's names, PAUSED, one p_launch row each), then
 *          now       turns each one on now (metawrite resume: Change Log line as the person, undo = pause it again)
 *          tonight   the next 12:00 AM Central; at = at_local ('2026-12-18T09:00') read as Central time
 *                    keeps them paused and files one p_checkin_golive row per ad; the 5 minute timer (goLiveTick)
 *                    turns them on at that time, the same resume write, as the person who scheduled it
 *        The card moves to Live only once an ad is ON (never while the ads wait), so a scheduled card keeps its row and
 *        its Stop button. It remembers where it went (goes_campaign_id / goes_adset_id) and its launch day.
 *   POST /api/buying-checkin/go/cancel {act, card}        the waiting turn-ons stop (the ads stay made, paused)
 *   POST /api/buying-checkin/go/retry  {act, card}        turn-ons that failed or were missed go again at the next tick
 *   POST /api/buying-checkin/go/dismiss {act, card}       failed turn-ons are put away (the ads stay paused)
 *
 * A turn-on that fails, is cut off mid-run (left 'running' over 15 minutes) or comes over 6 hours late (the timer was
 * down) is never silent: it stays on the card as "did not go on" with its reason, Retry and Dismiss.
 *
 * Why made now and turned on later: a scheduled launch fails NOW, on the page, when the brief is missing copy or Meta
 * refuses the creative, instead of failing at midnight with nobody looking.
 *
 * Owner only (the check-in's own gate). Nothing here reaches a client or Slack. No em or en dashes. */
import { batchCreate, cardToLive } from './launch.js';
import { locusWrite } from './metawrite.js';
import { setField } from './production.js';
import { addComment } from './prodwork.js';

const ID = /^\d{6,}$/;
const FILE = /^[a-f0-9]{16}$/;
const MAX_AHEAD_DAYS = 14;
export const LATE_MS = 6 * 3600e3;      // a turn-on more than 6 hours past its time is not made (the sale may be over)
export const STUCK_MS = 15 * 60e3;      // 'running' longer than this = the run was cut off
const TZ = 'America/Chicago';
const clip = (s, n) => String(s ?? '').replace(/[‒-―]/g, ', ').replace(/\s+/g, ' ').trim().slice(0, n);
const bad = (status, error) => ({ status, body: { error } });
const centralDay = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ });
/** 'Fri, Dec 18, 12:00 AM CT' */
export const whenText = iso => new Date(iso).toLocaleString('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';
/** Central wall time ('2026-12-18T09:00') -> ISO. Pure (two passes settle the daylight saving offset). */
export function centralIso(local) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(local || ''));
  if (!m) return null;
  const want = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const off = t => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - t; };
  let t = want - off(want); t = want - off(t);
  return new Date(t).toISOString();
}
/** The next 12:00 AM Central after now, as ISO. Pure. */
export function tonightCentral(nowMs = Date.now()) {
  const day = new Date(nowMs).toLocaleDateString('en-CA', { timeZone: TZ });
  const next = new Date(Date.parse(day + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
  return centralIso(next + 'T00:00');
}

let tabled = false;
export function _resetGo() { tabled = false; }
export async function ensureGo(env) {
  if (tabled) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_checkin_golive (id TEXT PRIMARY KEY, act TEXT NOT NULL, card_id TEXT NOT NULL, ad_id TEXT NOT NULL,
    ad_name TEXT, adset_id TEXT, adset_name TEXT, at TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'waiting', write_id TEXT, error TEXT,
    by_email TEXT, made_at TEXT NOT NULL, done_at TEXT)`).run();
  await env.DB.prepare(`ALTER TABLE p_checkin_golive ADD COLUMN claimed_at TEXT`).run().catch(() => {});
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS p_checkin_golive_due ON p_checkin_golive (state, at)`).run().catch(() => {});
  tabled = true;
}

/** Checks the body without any read. -> { error } or { card, adset, files, at } */
export function goInput(b, nowMs = Date.now()) {
  const card = String((b && b.card) || '');
  if (!card) return { error: 'Which card?' };
  const adset = String((b && b.adset_id) || '');
  if (!ID.test(adset)) return { error: 'Pick the ad set.' };
  const files = [...new Set((Array.isArray(b && b.file_ids) ? b.file_ids : []).map(String))];
  if (!files.length) return { error: 'Tick at least one ad.' };
  if (files.length > 12) return { error: 'Up to 12 ads in one go.' };
  if (files.some(f => !FILE.test(f))) return { error: 'One of the ticked ads is not a Locus file.' };
  if (b && b.at && !b.when) return { error: 'This page is out of date. Reload it, then pick the time again.' };
  const when = String((b && b.when) || 'now');
  let at = null;
  if (when === 'tonight') at = tonightCentral(nowMs);
  else if (when === 'at') {
    at = centralIso(b && b.at_local);
    if (!at) return { error: 'Pick a day and time.' };
  } else if (when !== 'now') return { error: 'Now, tonight or a time?' };
  if (at) {
    const t = Date.parse(at);
    if (t < nowMs + 60e3) return { error: 'That time has passed. Pick a later one, or Launch now.' };
    if (t > nowMs + MAX_AHEAD_DAYS * 864e5) return { error: `Pick a time in the next ${MAX_AHEAD_DAYS} days.` };
  }
  return { card, adset, files, at };
}

async function turnOn(env, d, act, row, who, num) {
  return locusWrite(env, d, { act, kind: 'resume', level: 'ad', object: row.ad_id,
    reason: `Launched from the buying check-in${num ? ` (card ${num})` : ''}`,
    client_why: 'New ads went live.' }, { who: who || 'someone in Locus' });
}
const shimOf = d => ({ ...d, listBrands: async e => ((d.listAccounts ? await d.listAccounts(e, true) : []) || []).map(x => ({ act_id: x.act_id, name: x.name })) });

export async function goWrite(env, d, act, b, { who } = {}) {
  const inp = goInput(b);
  if (inp.error) return bad(400, inp.error);
  const c = await env.DB.prepare(`SELECT id, act_id, num, title, launch_on FROM p_br_batch WHERE id = ?1`).bind(inp.card).first().catch(() => null);
  if (!c || c.act_id !== act) return bad(404, 'That card is not one of this brand\'s.');
  const metas = ((await env.DB.prepare(`SELECT external_id FROM connections WHERE kind = 'meta' AND brand_id = ?1`).bind(act).all()).results || []).map(r => r.external_id);
  const set = metas.length ? await env.DB.prepare(`SELECT s.adset_id, s.campaign_id, s.name, s.status, s.end_time, c.status AS camp_status FROM meta_adsets s LEFT JOIN meta_campaigns c ON c.campaign_id = s.campaign_id
    WHERE s.adset_id = ?1 AND s.act_id IN (${metas.map((_, i) => `?${i + 2}`).join(',')})`).bind(inp.adset, ...metas).first().catch(() => null) : null;
  if (!set) return bad(400, 'That ad set is not one of this brand\'s.');
  if (String(set.status || '').toUpperCase() !== 'ACTIVE') return bad(400, `"${clip(set.name, 80)}" is not on. Pick a live ad set.`);
  if (set.end_time && Date.parse(set.end_time) <= Date.now() + 60e3) return bad(400, `"${clip(set.name, 80)}" has ended. Pick a live ad set.`);
  if (set.camp_status && String(set.camp_status).toUpperCase() !== 'ACTIVE') return bad(400, `The campaign of "${clip(set.name, 80)}" is not on. Pick a live ad set.`);

  const made = await batchCreate(env, d, act, { card_id: c.id, adset: inp.adset, ads: inp.files.map(file_id => ({ file_id })) }, { who: who || 'someone in Locus', noLive: true });
  if (made.error) return bad(400, made.error);
  const ok = made.rows.filter(r => r.ok && r.launch && r.launch.ad_id);
  const failed = made.rows.filter(r => !r.ok).map(r => ({ name: clip(r.name, 120), error: clip(r.error, 300) }));
  for (const r of made.rows.filter(r => r.ok && !(r.launch && r.launch.ad_id))) failed.push({ name: clip(r.name, 120), error: 'Made in Meta, but its id did not come back. Turn it on in Ads Manager.' });
  await env.DB.prepare(`UPDATE p_br_batch SET goes_campaign_id = ?2, goes_adset_id = ?3, updated_at = datetime('now') WHERE id = ?1`).bind(c.id, String(set.campaign_id), inp.adset).run().catch(() => {});

  const ads = [];
  if (!inp.at) {
    for (const r of ok) {
      /* a thrown read (network, Meta 5xx) is that ad's failure, never the whole answer: every write id made so far
         must reach the page for its Undo */
      const w = await turnOn(env, d, act, r.launch, who, c.num).catch(e => ({ error: e.message }));
      ads.push({ ad_id: r.launch.ad_id, name: r.launch.ad_name, on: !w.error, write: w.write || null, ...(w.error ? { error: clip(w.error, 300) } : {}) });
    }
    if (ads.some(a => a.on)) await cardToLive(env, d, c.id, who).catch(() => null);
  } else {
    await ensureGo(env);
    const now = new Date().toISOString();
    for (const r of ok) {
      try {
        await env.DB.prepare(`INSERT INTO p_checkin_golive (id, act, card_id, ad_id, ad_name, adset_id, adset_name, at, state, by_email, made_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,'waiting',?9,?10)`)
          .bind('gl_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12), act, c.id, r.launch.ad_id, r.launch.ad_name, inp.adset, set.name, inp.at, who || null, now).run();
        ads.push({ ad_id: r.launch.ad_id, name: r.launch.ad_name, on: false, waiting: true });
      } catch (e) { ads.push({ ad_id: r.launch.ad_id, name: r.launch.ad_name, on: false, error: `Made paused, but not scheduled: ${clip(e.message, 200)}` }); }
    }
    const day = centralDay(inp.at);
    if (ads.some(a => a.waiting) && day !== (c.launch_on || null)) await setField(env, shimOf(d), { id: c.id, launch_on: day }, who).catch(() => {});
  }
  const on = ads.filter(a => a.on).length, waiting = ads.filter(a => a.waiting).length;
  const said = inp.at ? `${waiting} ad${waiting === 1 ? '' : 's'} made in ${clip(set.name, 80)}, paused, going on ${whenText(inp.at)}`
    : `${on} ad${on === 1 ? '' : 's'} launched in ${clip(set.name, 80)}`;
  if (ok.length) await addComment(env, d, { id: c.id, body: `${said} (buying check-in).`, kind: 'system' }, who, null, { quiet: true }).catch(() => {});
  return { status: 200, body: { ok: true, card: { id: c.id, num: c.num }, adset: { id: inp.adset, name: set.name }, at: inp.at, at_text: inp.at ? whenText(inp.at) : null,
    made: ok.length, on, waiting, ads, failed, line: said } };
}

async function cardOf(env, act, card) {
  const c = await env.DB.prepare(`SELECT id, act_id FROM p_br_batch WHERE id = ?1`).bind(String(card || '')).first().catch(() => null);
  return c && c.act_id === act ? c : null;
}
export async function goCancel(env, d, act, b, { who } = {}) {
  await ensureGo(env);
  const card = String((b && b.card) || '');
  const r = await env.DB.prepare(`UPDATE p_checkin_golive SET state = 'cancelled', done_at = ?3, error = ?4 WHERE act = ?1 AND card_id = ?2 AND state = 'waiting'`)
    .bind(act, card, new Date().toISOString(), `Stopped by ${who || 'someone'}`).run();
  const n = (r.meta && r.meta.changes) || 0;
  if (!n) return bad(404, 'Nothing is waiting to go on for that card.');
  await addComment(env, d, { id: card, body: `Scheduled launch stopped: ${n} ad${n === 1 ? '' : 's'} stay paused (buying check-in).`, kind: 'system' }, who, null, { quiet: true }).catch(() => {});
  return { status: 200, body: { ok: true, stopped: n } };
}
const FAILED = `state IN ('error', 'expired')`;
/** Retry: the card's failed turn-ons go again at the next tick (now). */
export async function goRetry(env, d, act, b) {
  await ensureGo(env);
  if (!(await cardOf(env, act, b && b.card))) return bad(404, 'That card is not one of this brand\'s.');
  const r = await env.DB.prepare(`UPDATE p_checkin_golive SET state = 'waiting', at = ?3, error = NULL, done_at = NULL WHERE act = ?1 AND card_id = ?2 AND ${FAILED}`)
    .bind(act, String(b.card), new Date().toISOString()).run();
  const n = (r.meta && r.meta.changes) || 0;
  return n ? { status: 200, body: { ok: true, again: n, line: `${n === 1 ? '1 ad goes' : n + ' ads go'} on within 5 minutes.` } } : bad(404, 'Nothing failed on that card.');
}
export async function goDismiss(env, d, act, b) {
  await ensureGo(env);
  if (!(await cardOf(env, act, b && b.card))) return bad(404, 'That card is not one of this brand\'s.');
  const r = await env.DB.prepare(`UPDATE p_checkin_golive SET state = state || '_seen' WHERE act = ?1 AND card_id = ?2 AND ${FAILED}`).bind(act, String(b.card)).run();
  return { status: 200, body: { ok: true, dismissed: (r.meta && r.meta.changes) || 0 } };
}

/** Per card for the Launch part: card id -> { n, at, at_text } while ads wait, plus failed: [{ name, error }] for turn-ons
 *  that did not happen (failed, late, cut off). */
export async function waitingByCard(env, act, nowMs = Date.now()) {
  await ensureGo(env);
  const stuck = new Date(nowMs - STUCK_MS).toISOString();
  const rows = ((await env.DB.prepare(`SELECT card_id, ad_name, at, state, error, done_at FROM p_checkin_golive WHERE act = ?1 AND (state IN ('waiting', 'error', 'expired') OR (state = 'running' AND COALESCE(claimed_at, at) < ?2))`)
    .bind(act, stuck).all()).results) || [];
  const out = new Map();
  for (const r of rows) {
    const x = out.get(r.card_id) || { n: 0, at: null, at_text: null, failed: [] };
    if (r.state === 'waiting') { x.n++; if (!x.at || r.at < x.at) { x.at = r.at; x.at_text = whenText(r.at); } }
    else x.failed.push({ name: clip(r.ad_name, 120), error: r.state === 'running' ? 'The timer was cut off while turning it on. Check it in Ads Manager, then Retry.' : clip(r.error || 'Not turned on.', 300) });
    out.set(r.card_id, x);
  }
  for (const [k, x] of out) if (!x.n && !x.failed.length) out.delete(k);
  return out;
}

/** The 5 minute timer: every waiting turn-on whose time came, through the same resume write, as the person who
 *  scheduled it. One failing ad never stops the rest; its reason stays on the row and on the page. A row over 6 hours
 *  late is not turned on (expired). The card goes to Live once one of its ads is on. */
export async function goLiveTick(env, d, nowMs = Date.now()) {
  await ensureGo(env);
  const nowIso = new Date(nowMs).toISOString();
  /* a run cut off mid-write: say so on the page (never retried blindly) */
  await env.DB.prepare(`UPDATE p_checkin_golive SET state = 'error', error = 'The timer was cut off while turning it on. Check it in Ads Manager, then Retry.', done_at = ?1
    WHERE state = 'running' AND COALESCE(claimed_at, at) < ?2`).bind(nowIso, new Date(nowMs - STUCK_MS).toISOString()).run().catch(() => {});
  await env.DB.prepare(`UPDATE p_checkin_golive SET state = 'expired', error = ?2, done_at = ?1 WHERE state = 'waiting' AND at < ?3`)
    .bind(nowIso, 'Not turned on: the timer missed its time by over 6 hours. Retry if it should still go on.', new Date(nowMs - LATE_MS).toISOString()).run().catch(() => {});
  const due = ((await env.DB.prepare(`SELECT g.*, b.num FROM p_checkin_golive g LEFT JOIN p_br_batch b ON b.id = g.card_id WHERE g.state = 'waiting' AND g.at <= ?1 ORDER BY g.at LIMIT 40`)
    .bind(nowIso).all()).results) || [];
  let on = 0, failed = 0;
  const live = new Map();
  for (const r of due) {
    /* claim it first so two ticks never turn the same ad on twice */
    const claim = await env.DB.prepare(`UPDATE p_checkin_golive SET state = 'running', claimed_at = ?2 WHERE id = ?1 AND state = 'waiting'`).bind(r.id, new Date().toISOString()).run();
    if (!((claim.meta && claim.meta.changes) > 0)) continue;
    const w = await (d.turnOn || turnOn)(env, d, r.act, r, r.by_email, r.num).catch(e => ({ error: e.message }));
    await env.DB.prepare(`UPDATE p_checkin_golive SET state = ?2, write_id = ?3, error = ?4, done_at = ?5 WHERE id = ?1 AND (state = 'running' OR ?2 = 'on')`)
      .bind(r.id, w.error ? 'error' : 'on', w.write || null, w.error ? clip(w.error, 300) : null, new Date().toISOString()).run();
    if (w.error) failed++; else { on++; live.set(r.card_id, r.by_email); }
  }
  /* a card with turn-ons still failed or waiting stays on the board, so its Retry and Stop stay reachable */
  for (const [card, who] of live) {
    const open = await env.DB.prepare(`SELECT COUNT(*) k FROM p_checkin_golive WHERE card_id = ?1 AND state IN ('waiting', 'running', 'error', 'expired')`).bind(card).first().catch(() => null);
    if (open && +open.k > 0) continue;
    await (d.cardLive || cardToLive)(env, d, card, who).catch(() => null);
  }
  return { due: due.length, on, failed };
}
