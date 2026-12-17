/* BUYING CHECK-IN: LAUNCH FROM THE PAGE (2026-12-17, step 2 of the new flow; Cole: "yes, real launches and schedules
 * into Meta through Locus with the Change Log and undo").
 *
 *   POST /api/buying-checkin/go        {act, card, adset_id, file_ids: [..], at?: ISO}
 *        Makes the picked approved ads of a Ready card in that ad set (launch.js batchCreate: the brief's copy, the
 *        team's names, PAUSED, one p_launch row each), then
 *          no `at`   turns each one on now (metawrite resume: Change Log line as the person, undo = pause it again)
 *          `at`      keeps them paused and files one p_checkin_golive row per ad; the 5 minute timer (goLiveTick)
 *                    turns them on at that time, the same resume write, as the person who scheduled it
 *        The card remembers where it went (goes_campaign_id / goes_adset_id) and, when scheduled, its launch day.
 *   POST /api/buying-checkin/go/cancel {act, card}  the waiting turn-ons of that card stop (the ads stay made, paused)
 *
 * Why made now and turned on later (not made at the time): a scheduled launch fails NOW, on the page, when the brief is
 * missing copy or Meta refuses the creative, instead of failing at midnight with nobody looking.
 *
 * Owner only (the check-in's own gate). Nothing here reaches a client or Slack. No em or en dashes. */
import { batchCreate } from './launch.js';
import { locusWrite } from './metawrite.js';
import { setField } from './production.js';
import { addComment } from './prodwork.js';

const ID = /^\d{6,}$/;
const FILE = /^[a-f0-9]{16}$/;
const MAX_AHEAD_DAYS = 14;
const clip = (s, n) => String(s ?? '').replace(/[‒-―]/g, ', ').replace(/\s+/g, ' ').trim().slice(0, n);
const bad = (status, error) => ({ status, body: { error } });
const centralDay = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
/** 'Thu Dec 18, 12:00 AM' in Central */
export const whenText = iso => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT';

let tabled = false;
export function _resetGo() { tabled = false; }
export async function ensureGo(env) {
  if (tabled) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_checkin_golive (id TEXT PRIMARY KEY, act TEXT NOT NULL, card_id TEXT NOT NULL, ad_id TEXT NOT NULL,
    ad_name TEXT, adset_id TEXT, adset_name TEXT, at TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'waiting', write_id TEXT, error TEXT,
    by_email TEXT, made_at TEXT NOT NULL, done_at TEXT)`).run();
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
  let at = null;
  if (b && b.at != null && b.at !== '') {
    const t = Date.parse(String(b.at));
    if (!Number.isFinite(t)) return { error: 'Pick a time.' };
    if (t < nowMs + 60e3) return { error: 'That time has passed. Pick a later one, or Launch now.' };
    if (t > nowMs + MAX_AHEAD_DAYS * 864e5) return { error: `Pick a time in the next ${MAX_AHEAD_DAYS} days.` };
    at = new Date(t).toISOString();
  }
  return { card, adset, files, at };
}

async function turnOn(env, d, act, row, who, num) {
  return locusWrite(env, d, { act, kind: 'resume', level: 'ad', object: row.ad_id,
    reason: `Launched from the buying check-in${num ? ` (card ${num})` : ''}`,
    client_why: 'New ads went live.' }, { who: who || 'someone in Locus' });
}

export async function goWrite(env, d, act, b, { who } = {}) {
  const inp = goInput(b);
  if (inp.error) return bad(400, inp.error);
  const c = await env.DB.prepare(`SELECT id, act_id, num, title, launch_on FROM p_br_batch WHERE id = ?1`).bind(inp.card).first().catch(() => null);
  if (!c || c.act_id !== act) return bad(404, 'That card is not one of this brand\'s.');
  const metas = ((await env.DB.prepare(`SELECT external_id FROM connections WHERE kind = 'meta' AND brand_id = ?1`).bind(act).all()).results || []).map(r => r.external_id);
  const set = metas.length ? await env.DB.prepare(`SELECT adset_id, campaign_id, name, status FROM meta_adsets WHERE adset_id = ?1 AND act_id IN (${metas.map((_, i) => `?${i + 2}`).join(',')})`).bind(inp.adset, ...metas).first().catch(() => null) : null;
  if (!set) return bad(400, 'That ad set is not one of this brand\'s.');
  if (String(set.status || '').toUpperCase() !== 'ACTIVE') return bad(400, `"${clip(set.name, 80)}" is not on. Pick a live ad set.`);

  const made = await batchCreate(env, d, act, { card_id: c.id, adset: inp.adset, ads: inp.files.map(file_id => ({ file_id })) }, { who: who || 'someone in Locus' });
  if (made.error) return bad(400, made.error);
  const ok = made.rows.filter(r => r.ok && r.launch && r.launch.ad_id);
  const failed = made.rows.filter(r => !r.ok).map(r => ({ name: clip(r.name, 120), error: clip(r.error, 300) }));
  await env.DB.prepare(`UPDATE p_br_batch SET goes_campaign_id = ?2, goes_adset_id = ?3, updated_at = datetime('now') WHERE id = ?1`).bind(c.id, String(set.campaign_id), inp.adset).run().catch(() => {});

  const ads = [];
  if (!inp.at) {
    for (const r of ok) {
      const w = await turnOn(env, d, act, r.launch, who, c.num);
      ads.push({ ad_id: r.launch.ad_id, name: r.launch.ad_name, on: !w.error, write: w.write || null, ...(w.error ? { error: clip(w.error, 300) } : {}) });
    }
  } else {
    await ensureGo(env);
    const now = new Date().toISOString();
    for (const r of ok) {
      await env.DB.prepare(`INSERT INTO p_checkin_golive (id, act, card_id, ad_id, ad_name, adset_id, adset_name, at, state, by_email, made_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,'waiting',?9,?10)`)
        .bind('gl_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12), act, c.id, r.launch.ad_id, r.launch.ad_name, inp.adset, set.name, inp.at, who || null, now).run();
      ads.push({ ad_id: r.launch.ad_id, name: r.launch.ad_name, on: false, waiting: true });
    }
    const day = centralDay(inp.at);
    if (ok.length && day !== (c.launch_on || null)) {
      const shim = { ...d, listBrands: async e => ((d.listAccounts ? await d.listAccounts(e, true) : []) || []).map(x => ({ act_id: x.act_id, name: x.name })) };
      await setField(env, shim, { id: c.id, launch_on: day }, who).catch(() => {});
    }
  }
  const on = ads.filter(a => a.on).length;
  const said = inp.at ? `${ok.length} ad${ok.length === 1 ? '' : 's'} made in ${clip(set.name, 80)}, paused, going on ${whenText(inp.at)}`
    : `${on} ad${on === 1 ? '' : 's'} launched in ${clip(set.name, 80)}`;
  if (ok.length) await addComment(env, d, { id: c.id, body: `${said} (buying check-in).`, kind: 'system' }, who, null, { quiet: true }).catch(() => {});
  return { status: 200, body: { ok: true, card: { id: c.id, num: c.num }, adset: { id: inp.adset, name: set.name }, at: inp.at, at_text: inp.at ? whenText(inp.at) : null,
    made: ok.length, on, ads, failed, line: said } };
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

/** The waiting turn-ons per card for the Launch part: card id -> { n, at, at_text }. */
export async function waitingByCard(env, act) {
  await ensureGo(env);
  const rows = ((await env.DB.prepare(`SELECT card_id, MIN(at) at, COUNT(*) n FROM p_checkin_golive WHERE act = ?1 AND state = 'waiting' GROUP BY card_id`).bind(act).all()).results) || [];
  return new Map(rows.map(r => [r.card_id, { n: +r.n, at: r.at, at_text: whenText(r.at) }]));
}

/** The 5 minute timer: every waiting turn-on whose time came, through the same resume write, as the person who
 *  scheduled it. One failing ad never stops the rest; its reason stays on the row. */
export async function goLiveTick(env, d, nowMs = Date.now()) {
  await ensureGo(env);
  const due = ((await env.DB.prepare(`SELECT g.*, b.num FROM p_checkin_golive g LEFT JOIN p_br_batch b ON b.id = g.card_id WHERE g.state = 'waiting' AND g.at <= ?1 ORDER BY g.at LIMIT 40`)
    .bind(new Date(nowMs).toISOString()).all()).results) || [];
  let on = 0, failed = 0;
  for (const r of due) {
    /* claim it first so two ticks never turn the same ad on twice */
    const claim = await env.DB.prepare(`UPDATE p_checkin_golive SET state = 'running' WHERE id = ?1 AND state = 'waiting'`).bind(r.id).run();
    if (!((claim.meta && claim.meta.changes) > 0)) continue;
    const w = await (d.turnOn || turnOn)(env, d, r.act, r, r.by_email, r.num).catch(e => ({ error: e.message }));
    await env.DB.prepare(`UPDATE p_checkin_golive SET state = ?2, write_id = ?3, error = ?4, done_at = ?5 WHERE id = ?1`)
      .bind(r.id, w.error ? 'error' : 'on', w.write || null, w.error ? clip(w.error, 300) : null, new Date().toISOString()).run();
    if (w.error) failed++; else on++;
  }
  return { due: due.length, on, failed };
}
