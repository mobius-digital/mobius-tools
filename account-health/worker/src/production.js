/* PRODUCTION (2026-10-13 fourth pass). Work > Production in Locus: every ad from brief to live, one card per numbered
 * brief, five columns Brief > Making > Review > Ready > Live.
 *
 * It is a view over p_br_batch (the tests the Brand tab and Ads read), not a new table. The hourly Asana sync
 * (asana-brand.js syncTasks) writes board_stage from the task's section (boardOf), plus assignee_name and due_on. A drag
 * in Locus sets board_stage and moves the Asana task to the matching section (BOARD_SECTION), so both stay in step:
 *   Brief = Creative Brief(s), Making = Creative Studio, Ready = Ready to Launch, Live = Analyze Results.
 * Review has no Asana section in any project: it lives only in Locus and the task stays in Creative Studio. The sync
 * keeps a Locus column until the Asana section itself changes, so a card in Review is not pulled back to Making.
 *
 * Routes (admin, team only; refused for a client scope):
 *   GET  /api/production?act=<brand|all>   {cards, live, brands, team, synced_at}
 *   POST /api/production/move   {id, to}    to = brief | making | review | ready | live; Asana follows (no Slack line since 2026-10-13)
 *   POST /api/production/brief  {act, text, owner, due}  the next numbered brief in Asana + its card (meetings.js makeBrief)
 *   GET  /api/production/files?act=<brand>  every finished file on the brand's cards, newest first (prodfiles.js; a client: its own brand)
 * Production v2 (2026-10-14, prodwork.js): the card's sheet (brief, notes, files), approve / ask for changes, the
 * client's own Production (GET /api/production for a client = Needs you + Coming up), the Asana mirror switch.
 *
 * 2026-12-07 (Cole: Locus replaces Asana and Frame): LOCUS IS WHERE PEOPLE TYPE. A move, a field, a new card made here is
 * the source; each is stamped as a Locus edit (prodwork.js markEdit) and copied to Asana one way while the mirror is on.
 * The hourly sync still reads Asana edits during the move, and Locus wins a conflict. Alerts (prodalerts.js): a card given
 * to someone, a card moved to Review (the reviewer) or Ready (the buyer).
 *   POST /api/production/asana-import {act|all, dry_run, limit, offset}  one time copy of open cards' Asana comments,
 *        attachments and Google Doc briefs into Locus (asanaimport.js). Safe to run again.
 *   GET  /api/production/frame-copy            {brands: {<brand id>: bool}} the per-brand Frame copy switch (framesync.js)
 *   PUT  /api/production/frame-copy {act, on}  turn one brand's Frame copy on or off
 */
import { boardOf, ensureBoard, readDoc, moveTaskTo, sectionFits } from './asana-brand.js';
import { makeBrief, asanaUserFor } from './meetings.js';
import { ROSTER } from './actions.js';
import { ensureWork, mirrorOn, workRoutes, clientBoard, fileUrl, templateHtml, saveCard, normBrief, markEdit, readyLaunch, cardMeta, mergeMeta, META_KEYS, addComment } from './prodwork.js';
import { assignedAlert, moveAlert } from './prodalerts.js';
import { asanaImport } from './asanaimport.js';
import { frameCopyMap, setFrameCopy } from './framesync.js';
import { autoRoutes, pauseOf, ensureAuto } from './boardauto.js';
import { listBrandFiles } from './prodfiles.js';
import { isPicPath, picRoutes, boardCounts, copyToCard, ensurePics } from './aipics.js';

/* 2026-11-11 (the board runs itself, boardauto.js): Scheduled and Off are Meta's columns after Ready. */
export const COLUMNS = ['brief', 'making', 'review', 'ready', 'scheduled', 'live', 'off'];
const STAGE_OF = { brief: 'idea', making: 'production', review: 'production', ready: 'production', scheduled: 'production', live: 'live', off: 'done' };
const LABEL = { brief: 'Brief', making: 'Making', review: 'Review', ready: 'Ready', scheduled: 'Scheduled', live: 'Live', off: 'Off' };
const OFF_SHOWN = 12;
/* D1 allows 100 bound values a statement: an IN list over the whole board is read in slices (the board for every brand
   has 600+ cards, so one IN list failed inside a catch and every card read "0 versions"). */
async function inChunks(env, sql, ids, n = 90) {
  const out = [];
  for (let i = 0; i < ids.length; i += n) {
    const part = ids.slice(i, i + n);
    const r = await env.DB.prepare(sql.replace('{IN}', part.map((_, j) => `?${j + 1}`).join(', '))).bind(...part).all().catch(e => { console.log('board read: ' + e.message); return { results: [] }; });
    out.push(...(r.results || []));
  }
  return out;
}
const LIVE_SHOWN = 12;
const safe = (s, d) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const sEsc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const centralToday = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' })).toISOString().slice(0, 10);
const nameOfEmail = e => ROSTER.find(r => r.email && r.email === String(e || '').toLowerCase())?.name || String(e || 'Someone').split('@')[0];

/* What kind of ad the card is, for the format chip. A display label read from the title and brief; nothing routes on it. */
export function formatOf(title, brief) {
  const t = `${title || ''} ${String(brief || '').slice(0, 600)}`.toLowerCase();
  if (/\b(ugc|creator|testimonial)\b/.test(t)) return 'UGC';
  if (/\bcarousel\b/.test(t)) return 'Carousel';
  if (/\b(video|vid|reel|hook|hooks|edit|edits|script)\b/.test(t)) return 'Video';
  return 'Static';
}

/** One p_br_batch row as a card. */
export function cardOf(r, brands, today) {
  const board = r.board_stage || boardOf(r.asana_section, r.stage);
  const brand = brands.find(b => b.act_id === r.act_id);
  const due = /^\d{4}-\d{2}-\d{2}$/.test(r.due_on || '') ? r.due_on : '';
  return {
    id: r.id, act_id: r.act_id, brand: brand?.name || r.act_id, num: r.num, title: r.title || '', board,
    format: (safe(r.brief_json, null) || {}).format || formatOf(r.title, r.brief_text), assignee: r.assignee_name || '', due,
    late: !!due && due < today && board !== 'ready' && board !== 'live' && board !== 'done', /* approved work is never late */
    asana_url: r.asana_url || null, asset_url: r.asset_url || null, brief_url: r.brief_url || null,
    since: String(r.board_at || r.updated_at || r.created_at || '').slice(0, 10), verdict: r.verdict || null, result: r.asana_result || null,
    launch_on: r.launch_on || '', needs_client: r.needs_client || '', approved_by: r.approved_by || null,
    pause: pauseOf({ board_stage: board, paused_on: r.paused_on }, today), off_on: r.off_on || null, live_on: r.live_on || null,
    /* card v4 (2026-12-16): what the board shows of the card's own fields: priority, tags, and a live card's result and learning */
    ...boardMeta(r.card_json),
  };
}

/** The few card fields the board draws (the rest open with the card). */
export function boardMeta(json) {
  const m = cardMeta(json);
  return { priority: m.priority || '', tags: m.tags, watch: m.watch, outcome: m.result || '', learning: m.learning || '', ads_planned: m.ads.length };
}

export async function listBoard(env, d, { act = 'all' } = {}) {
  await ensureWork(env); await ensureAuto(env);
  const brands = await d.listBrands(env);
  const today = d.centralDate ? d.centralDate() : centralToday();
  const ids = act !== 'all' ? [act] : brands.map(b => b.act_id);
  if (!ids.length) return { cards: [], live: { shown: 0, total: 0 }, brands: [], team: ROSTER.map(r => r.name), synced_at: null };
  const ph = ids.map((_, i) => `?${i + 1}`).join(', ');
  /* Open cards (Live is Meta's now: a card there spent in 3 days or is on its pause timer), and the newest Off cards. */
  const COLS_SQL = `id, act_id, num, title, stage, board_stage, board_at, asana_section, asana_url, asset_url, brief_url, brief_text, brief_json, assignee_name, due_on, verdict, asana_result, launch_on, needs_client, approved_by, created_at, updated_at, paused_on, off_on, live_on, card_json`;
  const rows = (await env.DB.prepare(`SELECT ${COLS_SQL}
    FROM p_br_batch WHERE act_id IN (${ph}) AND (board_stage IS NULL OR board_stage NOT IN ('done', 'off')) AND (stage != 'done' OR board_stage IN ('live', 'scheduled'))
    ORDER BY CAST(num AS INTEGER) DESC LIMIT 900`).bind(...ids).all()).results || [];
  const offRows = (await env.DB.prepare(`SELECT ${COLS_SQL} FROM p_br_batch WHERE act_id IN (${ph}) AND board_stage = 'off' ORDER BY COALESCE(off_on, '') DESC LIMIT ${act === 'all' ? OFF_SHOWN * 3 : OFF_SHOWN}`).bind(...ids).all().catch(() => ({ results: [] }))).results || [];
  const offTotal = (await env.DB.prepare(`SELECT COUNT(*) n FROM p_br_batch WHERE act_id IN (${ph}) AND board_stage = 'off'`).bind(...ids).first().catch(() => null))?.n || 0;
  const cards = rows.map(r => cardOf(r, brands, today)).filter(c => COLUMNS.includes(c.board) && c.board !== 'off');
  const live = cards.filter(c => c.board === 'live').sort((a, b) => String(b.since).localeCompare(String(a.since)));
  const out = cards.filter(c => c.board !== 'live').concat(live.slice(0, act === 'all' ? LIVE_SHOWN * 3 : LIVE_SHOWN), offRows.map(r => cardOf(r, brands, today)));
  /* A Ready card made in Studio carries its newest approved ad, so "Launch to Meta" opens the real Launch window. */
  const ready = out.filter(c => c.board === 'ready');
  if (ready.length) {
    const sa = await inChunks(env, `SELECT b.br_batch_id AS card, a.id FROM p_studio_ad a JOIN p_studio_batch b ON b.id = a.batch_id
      WHERE a.status = 'approved' AND b.br_batch_id IN ({IN}) ORDER BY a.created_at DESC`, ready.map(c => c.id));
    for (const c of ready) c.studio_ad = sa.find(x => x.card === c.id)?.id || null;
  }
  /* Production v2: each card's newest version (a picture for the card) and its open notes. */
  if (out.length) {
    const fl = await inChunks(env, `SELECT id, batch_id, version, mime FROM p_work_file WHERE kind = 'version' AND deleted_at IS NULL AND batch_id IN ({IN}) ORDER BY created_at, rowid`, out.map(c => c.id));
    const nt = await inChunks(env, `SELECT batch_id, COUNT(*) AS n FROM p_work_comment WHERE kind IN ('note', 'change_request') AND fixed_at IS NULL AND deleted_at IS NULL AND batch_id IN ({IN}) GROUP BY batch_id`, out.map(c => c.id));
    for (const c of out) {
      const mine = fl.filter(f => f.batch_id === c.id);
      const v = mine.filter(f => /^image\//.test(f.mime || '')).pop();   // the newest picture of any ad (versions are per ad)
      c.versions = mine.length;
      c.thumb = v && /^image\//.test(v.mime || '') && d.origin ? await fileUrl(env, d.origin, v.id) : null;
      c.open_notes = nt.find(x => x.batch_id === c.id)?.n || 0;
    }
    /* the AI pictures badge (aipics.js): "AI 3 of 5 approved" */
    const ai = await boardCounts(env, out.map(c => c.id)).catch(() => ({}));
    for (const c of out) if (ai[c.id]) c.ai = ai[c.id];
  }
  const mirror = await mirrorOn(env);
  const docs = (await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE line_id = '' AND key = 'asana' AND act_id IN (${ph})`).bind(...ids).all().catch(() => ({ results: [] }))).results || [];
  const synced = docs.map(x => safe(x.data_json, {})?.last_sync).filter(Boolean).sort().pop() || null;
  return { cards: out, live: { shown: Math.min(live.length, LIVE_SHOWN), total: live.length }, off: { shown: offRows.length, total: offTotal }, brands: brands.map(b => ({ act_id: b.act_id, name: b.name })), team: ROSTER.map(r => r.name), synced_at: synced, today, mirror };
}

/** A drag: the card's column in Locus, the task's section in Asana. Review has no Asana section: its task sits in
 *  Creative Studio, so a card that jumps from Brief straight to Review (a version upload, a send to the client) moves
 *  its task to Creative Studio; one already there is left alone. A move Asana refused is pushed again by the hourly sync
 *  (asana-brand.js pushBoard), because the stored Asana section then still disagrees with the column. */
export async function moveCard(env, d, { id, to, alert_from = null, told = false, launch_on = null }, who) {
  if (!COLUMNS.includes(to)) throw Object.assign(new Error('Pick a column.'), { status: 400 });
  await ensureBoard(env);
  const r = await env.DB.prepare(`SELECT id, act_id, num, title, stage, board_stage, asana_section, asana_gid, asana_url FROM p_br_batch WHERE id = ?1`).bind(String(id || '')).first();
  if (!r) throw Object.assign(new Error('No such card.'), { status: 404 });
  const from = r.board_stage || boardOf(r.asana_section, r.stage);
  let asana = { moved: false, why: '' };
  let section = r.asana_section;
  const mirror = await mirrorOn(env);
  if (to === 'review' && sectionFits(r.asana_section, to)) asana.why = 'Review lives only in Locus; the Asana task stays in Creative Studio.';
  else if (!r.asana_gid) asana.why = 'This card has no Asana task.';
  else if (!mirror) asana.why = 'The Asana mirror is off.';
  else {
    try {
      const doc = safe((await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'asana'`).bind(r.act_id).first())?.data_json, null);
      if (!doc?.project_gid) throw new Error('the brand is not connected to Asana');
      if (from === 'off' && to !== 'off') await d.asana(env, `/tasks/${r.asana_gid}`, { method: 'PUT', body: { completed: false } }).catch(() => {});
      section = await moveTaskTo(env, d.asana, doc.project_gid, r.asana_gid, to);
      if (to === 'off') await d.asana(env, `/tasks/${r.asana_gid}`, { method: 'PUT', body: { completed: true } });
      asana = { moved: true, section };
    } catch (e) { asana = { moved: false, why: e.message }; }
  }
  /* The Asana section is written only when the move landed there, so a failed move is pushed again by the next sync. */
  await ensureAuto(env);
  await env.DB.prepare(`UPDATE p_br_batch SET board_stage = ?2, board_at = datetime('now'), stage = ?3, asana_section = ?4, updated_at = datetime('now'),
      off_on = CASE WHEN ?2 = 'off' THEN COALESCE(off_on, date('now')) ELSE NULL END, paused_on = CASE WHEN ?2 IN ('live', 'off') THEN paused_on ELSE NULL END WHERE id = ?1`)
    .bind(r.id, to, STAGE_OF[to], asana.moved ? section : r.asana_section).run();
  /* No Slack line per drag any more (2026-10-13, the morning card): the board is the record. A late card that moves
     on is struck through on today's morning card instead. */
  if (from !== to && d.onProdMoved) await d.onProdMoved(env, r.id).catch(() => {});
  /* Locus is the source (2026-12-07): the column is a Locus edit; pushed = Asana has it (Review sitting in Creative Studio
     counts, it has no section of its own). A move Asana did not take is pushed by the next sync (pushBoard). */
  if (r.asana_gid) await markEdit(env, r.id, ['column'], asana.moved || sectionFits(r.asana_section, to));
  /* Review asks the reviewer, Ready asks the buyer (one alert per move; never the person who moved it). */
  const before = alert_from && COLUMNS.concat('done').includes(alert_from) ? alert_from : from;
  if (before !== to && (to === 'review' || to === 'ready')) {
    const p = moveAlert(env, d, { id: r.id, act_id: r.act_id, num: r.num, title: r.title }, to, { by: who, from: before, told: !!told });
    if (d.waitUntil) d.waitUntil(p); else await p;
  }
  /* 2026-12-11: a card that reaches Ready gets its launch date (the one picked with the move, else the one it has, else
     the next free launch day where it goes), so the buying check-in's 7 day strip is never empty. Never fails a move. */
  const ld = to === 'ready' ? await readyLaunch(env, d, r.id, { picked: launch_on, who }).catch(() => null) : null;
  return { id: r.id, from, to, asana, slack: false, ...(ld ? { launch_on: ld.launch_on, launch_set: ld.set } : {}) };
}

export async function handleProduction(request, env, url, path, json, d) {
  if (path !== '/api/production' && !path.startsWith('/api/production/')) return null;
  if (!(await d.isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);
  const scope = d.clientScope ? d.clientScope(request) : null;
  const dd = { ...d, moveCard, formatOf, readDoc, origin: url.origin };
  try {
    const who = (await d.sessionEmail(env, request).catch(() => null)) || (scope && scope.email) || 'the team';
    if (path === '/api/production' && request.method === 'GET') {
      /* A client login: its own brand's Needs you + Coming up, never the team board (brandguard made act one of theirs). */
      if (scope) {
        const act = url.searchParams.get('act') || '';
        if (!act || act === 'all') return json({ error: 'Pick your brand first.' }, 403);
        return json(await clientBoard(env, dd, url.origin, act));
      }
      return json(await listBoard(env, dd, { act: url.searchParams.get('act') || 'all' }));
    }
    /* Creative > Library "Made by us" (2026-12-06, prodfiles.js): every finished file on one brand's cards. A client reads its own brand. */
    if (path === '/api/production/files' && request.method === 'GET') return json(await listBrandFiles(env, dd, url.origin, { act: url.searchParams.get('act'), limit: url.searchParams.get('limit'), scope }));
    /* AI pictures on a card (2026-12-10, aipics.js): the team's; a client answers on the review link */
    if (isPicPath(path)) {
      if (scope) return json({ error: 'The team\'s part of Production.' }, 403);
      const body = request.method === 'POST' ? await request.json().catch(() => ({})) : null;
      return await picRoutes(request, env, url, path, json, dd, who, body);
    }
    if (path === '/api/production/pics/ad' && request.method === 'POST' && !scope) return json(await picToAd(env, dd, await request.json().catch(() => ({})), who));
    const work = await workRoutes(request, env, url, path, json, dd, who, scope);
    if (work) return work;
    if (scope) return json({ error: 'The team\'s part of Production.' }, 403);
    const auto = await autoRoutes(request, env, url, path, json, { ...dd, mirrorOn, fileUrl, who });
    if (auto) return auto;
    /* Archived (2026-10-15 polish): the cards deleted from the board in the last 60 days, so a deletion is never final. */
    if (path === '/api/production/archived' && request.method === 'GET') return json(await listArchived(env, dd, { act: url.searchParams.get('act') || 'all' }));
    /* The per-brand Frame copy switch (2026-12-07): uploads to a card are the source; Frame gets a copy while it is on. */
    if (path === '/api/production/frame-copy' && request.method === 'GET') {
      const m = await frameCopyMap(env);
      return json({ ok: true, brands: Object.fromEntries((await d.listBrands(env)).map(b => [b.act_id, m[b.act_id] !== false])) });
    }
    if (path === '/api/production/frame-copy' && request.method === 'PUT') {
      const b = await request.json().catch(() => ({}));
      const act = String(b.act || '');
      if (!(await d.listBrands(env)).some(x => x.act_id === act)) return json({ error: 'Pick the brand.' }, 400);
      const m = await setFrameCopy(env, act, b.on !== false);
      return json({ ok: true, act, on: m[act] !== false, by: nameOfEmail(who) });
    }
    if (request.method !== 'POST') return json({ error: 'not found' }, 404);
    const body = await request.json().catch(() => ({}));
    if (path === '/api/production/move') {
      const res = await moveCard(env, dd, body, who);
      /* Moved to Review by a person = sent to Cole: its ads post to the brand's internal channel (checkin.js reviewPost). */
      if (res.to === 'review' && res.from !== 'review' && d.onReview) d.onReview(env, res.id, who);
      return json({ ok: true, ...res });
    }
    if (path === '/api/production/brief') {
      const act = String(body.act || '');
      if (!(await d.listBrands(env)).some(b => b.act_id === act)) return json({ error: 'Pick the brand.' }, 400);
      const text = clean(body.text, 300);
      if (!text) return json({ error: 'Name the brief.' }, 400);
      const it = { text, owner: clean(body.owner, 40), due: /^\d{4}-\d{2}-\d{2}$/.test(body.due || '') ? body.due : '' };
      /* With the Asana mirror off, or a brand with no Asana project, the brief is made in Locus only. */
      const tellOwner = made => { if (it.owner && made && made.id) { const p = assignedAlert(env, dd, { id: made.id, act_id: act, num: made.num, title: it.text, due_on: it.due }, it.owner, { by: who }); if (d.waitUntil) d.waitUntil(p); } return made; };
      if (!(await mirrorOn(env)) || !(await hasAsana(env, act))) return json({ ok: true, ...tellOwner(await localBrief(env, act, it, nameOfEmail(who))) });
      /* The card at once; the Asana task is made in the background and linked to the card when it exists. */
      const made = await makeBrief(env, d, act, it, null, nameOfEmail(who), { later: d.waitUntil || null });
      return json({ ok: true, ...tellOwner(made) });
    }
    /* The board from the outside (2026-10-15, the Asana-grade board): one field from a card's popover, a card archived
       from the board's menu or the bulk bar, put back, or duplicated as an iteration. Team only (a client was refused above). */
    if (path === '/api/production/field') return json(await setField(env, dd, body, who));
    if (path === '/api/production/card/delete') return json(await archiveCard(env, dd, body, who));
    if (path === '/api/production/card/restore') return json(await restoreCard(env, dd, body, who));
    if (path === '/api/production/duplicate') return json(await duplicateCard(env, dd, body, who));
    if (path === '/api/production/reuse') return json(await reuseCard(env, dd, body, who));
    /* Stale cards off the board (2026-10-26): {act?, days?, dry?}; each one through archiveCard, so Undo / Put back works. */
    if (path === '/api/production/archive-stale') return json(await archiveStale(env, dd, body, who));
    /* One time Asana import (2026-12-07, asanaimport.js): {act|all, dry_run, limit, offset}. Idempotent. */
    if (path === '/api/production/asana-import') return json(await asanaImport(env, dd, body, who));
    return json({ error: 'not found' }, 404);
  } catch (e) { return json({ error: e.message }, e.status >= 400 && e.status < 600 ? e.status : 500); }
}

const FORMATS = ['Static', 'Video', 'UGC', 'Carousel'];
/** The history line for a card field change (only the ones worth a line). */
export function metaSaid(keys, m) {
  const out = [];
  for (const k of keys) {
    if (k === 'priority') out.push(m.priority ? `Set priority to ${m.priority}.` : 'Cleared the priority.');
    if (k === 'testing') out.push(m.testing ? `Testing: ${m.testing}.` : 'Cleared what it tests.');
    if (k === 'result') out.push(m.result ? `Called it: ${m.result}.` : 'Cleared the result.');
    if (k === 'angle') out.push(m.angle ? 'Set the angle.' : 'Cleared the angle.');
    if (k === 'learning') out.push(m.learning ? 'Wrote the learning.' : 'Cleared the learning.');
    if (k === 'ads') out.push('Changed the ads in the brief.');
  }
  return out.join(' ');
}
const asanaDocOf = async (env, act) => safe((await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'asana'`).bind(act).first().catch(() => null))?.data_json, null);
const rowById = async (env, id) => { const r = await env.DB.prepare(`SELECT * FROM p_br_batch WHERE id = ?1`).bind(String(id || '')).first(); if (!r) throw Object.assign(new Error('No such card.'), { status: 404 }); return r; };

/** One field changed on the card itself: owner, due, launch day or format. The Asana task follows for the owner and the
 *  due date (mirror on); the format lives in the brief's page. Answers the card as the board shows it. */
export async function setField(env, d, body, who) {
  await ensureWork(env);
  /* {field, value} (the Locus MCP's production_field) is the same change as {owner} / {due} / {launch_on} / {format} / {title}.
     It used to fall through to "Nothing to change." for every card, because only the second shape was read. */
  if (body && body.field != null && !(String(body.field) in body)) {
    const key = { owner: 'owner', assignee: 'owner', due: 'due', due_on: 'due', launch: 'launch_on', launch_on: 'launch_on', format: 'format', title: 'title', name: 'title' }[String(body.field).toLowerCase().trim()];
    const mk = META_KEYS.includes(String(body.field).toLowerCase().trim()) ? String(body.field).toLowerCase().trim() : null;
    if (!key && !mk) throw Object.assign(new Error('Pick a field: owner, due, launch, format, title, priority, angle, testing, tags, watch, result or learning.'), { status: 400 });
    body = key ? { id: body.id, [key]: body.value == null ? '' : String(body.value).trim() } : { id: body.id, [mk]: body.value };
  }
  const r = await rowById(env, body.id);
  const set = [], vals = [];
  let asana = { written: false, why: '' };
  const put = {};
  if ('owner' in body) { const v = clean(body.owner, 40) || null; set.push('assignee_name'); vals.push(v); put.assignee = v; }
  if ('due' in body) { if (body.due && !/^\d{4}-\d{2}-\d{2}$/.test(body.due)) throw Object.assign(new Error('Pick a date.'), { status: 400 }); set.push('due_on'); vals.push(body.due || null); put.due_on = body.due || null; }
  if ('launch_on' in body) { if (body.launch_on && !/^\d{4}-\d{2}-\d{2}$/.test(body.launch_on)) throw Object.assign(new Error('Pick a date.'), { status: 400 }); set.push('launch_on'); vals.push(body.launch_on || null); }
  if ('format' in body) {
    if (!FORMATS.includes(body.format)) throw Object.assign(new Error('Pick a format.'), { status: 400 });
    const b = normBrief({ ...(safe(r.brief_json, null) || { v: 2, html: '' }), v: 2, format: body.format });
    set.push('brief_json'); vals.push(JSON.stringify(b));
  }
  if ('title' in body) { const t = clean(body.title, 300); if (!t) throw Object.assign(new Error('Name the card.'), { status: 400 }); set.push('title'); vals.push(t); put.name = `${r.num} - ${t}`; }
  /* card v4 (2026-12-16): the card's own fields, merged into card_json (Locus only, never Asana) */
  const metaKeys = META_KEYS.filter(k => k in body);
  let meta = null;
  if (metaKeys.length) { const m = mergeMeta(r.card_json, body); meta = m.meta; set.push('card_json'); vals.push(JSON.stringify(meta)); }
  if (!set.length) throw Object.assign(new Error('Nothing to change.'), { status: 400 });
  if (('assignee' in put || 'due_on' in put || 'name' in put) && r.asana_gid && d.asana) {
    if (!(await mirrorOn(env))) asana.why = 'The Asana mirror is off.';
    else {
      try {
        const body2 = {};
        if ('due_on' in put) body2.due_on = put.due_on;
        if ('name' in put) body2.name = put.name;
        if ('assignee' in put) { const u = put.assignee ? await asanaUserFor(env, d, await asanaDocOf(env, r.act_id), put.assignee) : null; body2.assignee = u ? u.gid : null; if (put.assignee && !u) asana.why = `No "${put.assignee}" in Asana; the task's assignee was cleared.`; }
        await d.asana(env, `/tasks/${r.asana_gid}`, { method: 'PUT', body: body2 });
        asana = { written: true, why: asana.why };
      } catch (e) { asana = { written: false, why: e.message }; }
    }
  } else if (('assignee' in put || 'due_on' in put || 'name' in put) && !r.asana_gid) asana.why = 'This card has no Asana task.';
  await env.DB.prepare(`UPDATE p_br_batch SET ${set.map((k, i) => `${k} = ?${i + 2}`).join(', ')}, updated_at = datetime('now') WHERE id = ?1`).bind(r.id, ...vals).run();
  /* Locus edits (2026-12-07): stamped so the hourly sync keeps them and pushes any Asana did not take. An owner Asana has
     no login for stays in Locus ('kept'). */
  const edited = [...('owner' in body ? ['owner'] : []), ...('due' in body ? ['due'] : []), ...('title' in body ? ['title'] : []), ...('format' in body ? ['brief'] : [])];
  if (edited.length) {
    const kept = 'owner' in body && !!put.assignee && /^No "/.test(asana.why || '');
    await markEdit(env, r.id, edited.filter(f => !(kept && f === 'owner')), !r.asana_gid || asana.written || (edited.length === 1 && edited[0] === 'brief'));
    if (kept) await markEdit(env, r.id, ['owner'], 'kept');
  }
  if ('owner' in body && put.assignee && (put.assignee || null) !== (r.assignee_name || null)) {
    const p = assignedAlert(env, d, { id: r.id, act_id: r.act_id, num: r.num, title: 'title' in body ? clean(body.title, 300) : r.title, due_on: 'due' in body ? body.due : r.due_on }, put.assignee, { by: who, was: r.assignee_name });
    if (d.waitUntil) d.waitUntil(p); else await p;
  }
  if (meta) {
    const said = metaSaid(metaKeys, meta);
    if (said) await addComment(env, d, { id: r.id, body: said, kind: 'system' }, who, null, { quiet: true }).catch(() => {});
  }
  const row = await rowById(env, r.id);
  return { ok: true, card: cardOf(row, await d.listBrands(env), d.centralDate ? d.centralDate() : centralToday()), asana, by: nameOfEmail(who) };
}

/** "Delete card" on the board = archived: off the board (stage done), the Asana task marked complete (mirror on).
 *  Nothing is destroyed; restoreCard puts it back where it was. */
export async function archiveCard(env, d, body, who) {
  await ensureWork(env); await ensureBoard(env);
  const r = await rowById(env, body.id);
  const was = r.board_stage || boardOf(r.asana_section, r.stage) || 'brief';
  let asana = { done: false, why: '' };
  if (r.asana_gid && d.asana) {
    if (!(await mirrorOn(env))) asana.why = 'The Asana mirror is off.';
    else {
      try { await d.asana(env, `/tasks/${r.asana_gid}`, { method: 'PUT', body: { completed: true } }); asana = { done: true, why: '' }; } catch (e) { asana = { done: false, why: e.message }; }
      /* and into the project's Completed section (2026-10-26), so Asana's board matches Locus's archive */
      if (asana.done) {
        const doc = await asanaDocOf(env, r.act_id);
        if (doc?.project_gid) { try { asana.section = await moveTaskTo(env, d.asana, doc.project_gid, r.asana_gid, 'done'); } catch (e) { asana.why = `Completed, but not moved: ${e.message}`; } }
      }
    }
  } else if (!r.asana_gid) asana.why = 'This card has no Asana task.';
  /* board_was keeps the column it left, for the Archived list and Put back (the Asana section turns Completed). */
  await env.DB.prepare(`UPDATE p_br_batch SET board_was = ?2, board_stage = 'done', stage = 'done', board_at = datetime('now'), updated_at = datetime('now') WHERE id = ?1`).bind(r.id, COLUMNS.includes(was) ? was : null).run();
  return { ok: true, id: r.id, was, asana, by: nameOfEmail(who) };
}
/** The cards archived ("Delete card") in the last 60 days, newest first, so one can be put back from the board's
 *  Archived list long after the toast's Undo is gone. `was` is the best guess of the column it left (the Asana section
 *  the row still carries, else Brief); the list offers every column anyway. */
export const ARCHIVED_DAYS = 60;
export async function listArchived(env, d, { act = 'all' } = {}) {
  await ensureWork(env); await ensureBoard(env);
  const brands = await d.listBrands(env);
  const ids = act !== 'all' ? [act] : brands.map(b => b.act_id);
  if (!ids.length) return { cards: [], days: ARCHIVED_DAYS };
  const ph = ids.map((_, i) => `?${i + 1}`).join(', ');
  const since = new Date(Date.now() - ARCHIVED_DAYS * 864e5).toISOString().slice(0, 10);
  const rows = (await env.DB.prepare(`SELECT id, act_id, num, title, stage, board_stage, board_was, board_at, asana_section, asana_url, brief_text, brief_json, assignee_name, due_on, updated_at
    FROM p_br_batch WHERE act_id IN (${ph}) AND board_stage = 'done' AND COALESCE(board_at, updated_at) >= ?${ids.length + 1}
    ORDER BY COALESCE(board_at, updated_at) DESC LIMIT 200`).bind(...ids, since).all()).results || [];
  const cards = rows.map(r => {
    const brand = brands.find(b => b.act_id === r.act_id);
    const was = COLUMNS.includes(r.board_was) ? r.board_was : boardOf(r.asana_section, 'production');
    return {
      id: r.id, act_id: r.act_id, brand: brand?.name || r.act_id, num: r.num, title: r.title || '',
      format: (safe(r.brief_json, null) || {}).format || formatOf(r.title, r.brief_text), assignee: r.assignee_name || '',
      archived_at: String(r.board_at || r.updated_at || '').slice(0, 10), asana_url: r.asana_url || null,
      was: COLUMNS.includes(was) ? was : 'brief',
    };
  });
  return { cards, days: ARCHIVED_DAYS };
}
export async function restoreCard(env, d, body, who) {
  await ensureWork(env);
  const r = await rowById(env, body.id);
  const to = COLUMNS.includes(body.to) ? body.to : 'brief';
  if (r.asana_gid && d.asana && await mirrorOn(env)) await d.asana(env, `/tasks/${r.asana_gid}`, { method: 'PUT', body: { completed: false } }).catch(() => {});
  const m = await moveCard(env, d, { id: r.id, to }, who);
  return { ok: true, id: r.id, to, asana: m.asana };
}

/** Stale cards archived (2026-10-26, Cole): an open card (Brief, Making, Review, Ready; never Live or Done) with no
 *  update for `days` (30) days goes through the normal archive path: off the board, the Asana task completed and moved to
 *  Completed, back with Put back. "Update" = the newest of the row's own change, its column move, its creation, a note
 *  or a file on the card. `dry` lists them without archiving. Answers per brand {brand, count, cards: [{num, title}]}. */
export async function archiveStale(env, d, { act = 'all', days = 30, dry = false } = {}, who) {
  await ensureWork(env); await ensureBoard(env);
  const n = Math.max(7, Math.min(365, parseInt(days, 10) || 30));
  const cutoff = new Date(Date.now() - n * 864e5).toISOString().replace('T', ' ').slice(0, 19);
  const brands = await d.listBrands(env);
  const ids = act && act !== 'all' ? [act] : brands.map(b => b.act_id);
  if (!ids.length) return { ok: true, days: n, archived: 0, brands: [] };
  const ph = ids.map((_, i) => `?${i + 1}`).join(', ');
  const rows = (await env.DB.prepare(`SELECT b.id, b.act_id, b.num, b.title, b.stage, b.board_stage, b.asana_section,
      MAX(COALESCE(b.updated_at, ''), COALESCE(b.board_at, ''), COALESCE(b.created_at, ''),
        COALESCE((SELECT MAX(c.created_at) FROM p_work_comment c WHERE c.batch_id = b.id), ''),
        COALESCE((SELECT MAX(f.created_at) FROM p_work_file f WHERE f.batch_id = b.id), '')) AS last_at
    FROM p_br_batch b WHERE b.act_id IN (${ph}) AND b.stage NOT IN ('done', 'live') AND COALESCE(b.board_stage, '') NOT IN ('done', 'live')`).bind(...ids).all()).results || [];
  const stale = rows.filter(r => ['brief', 'making', 'review', 'ready'].includes(r.board_stage || boardOf(r.asana_section, r.stage)) && String(r.last_at || '').replace('T', ' ') < cutoff)
    .sort((a, b) => String(a.act_id).localeCompare(String(b.act_id)) || (parseInt(a.num, 10) || 0) - (parseInt(b.num, 10) || 0));
  const out = new Map();
  let archived = 0;
  for (const r of stale) {
    const name = brands.find(b => b.act_id === r.act_id)?.name || r.act_id;
    const g = out.get(r.act_id) || out.set(r.act_id, { act_id: r.act_id, brand: name, count: 0, cards: [] }).get(r.act_id);
    const one = { id: r.id, num: r.num, title: r.title || '', last: String(r.last_at || '').slice(0, 10) };
    if (!dry) { try { const a = await archiveCard(env, d, { id: r.id }, who); one.asana = a.asana; archived++; } catch (e) { one.error = e.message; } }
    g.count++; g.cards.push(one);
  }
  return { ok: true, days: n, dry: !!dry, archived, found: stale.length, brands: [...out.values()] };
}

/** "Duplicate as iteration": a new numbered brief under the same brand whose page starts from the Iteration template,
 *  already pointing at the card it comes from. Awaited end to end (the Asana task, then the page into it) so the
 *  iteration page is what Asana holds. */
export async function duplicateCard(env, d, body, who) {
  await ensureWork(env);
  const r = await rowById(env, body.id);
  const it = { text: clean(`${r.title || 'Untitled'} (iteration)`, 300), owner: '', due: '' };
  const by = nameOfEmail(who);
  const made = (await mirrorOn(env)) && (await hasAsana(env, r.act_id)) ? await makeBrief(env, d, r.act_id, it, null, by) : await localBrief(env, r.act_id, it, by);
  const old = safe(r.brief_json, null) || {};
  const format = old.format || formatOf(r.title, r.brief_text);
  const html = templateHtml('iter', format, made.num).replace(/<span data-ph>the ad it starts from, like [^<]*<\/span>/, `${sEsc(String(r.num || ''))}-1`);
  await saveCard(env, d, { id: made.id, brief: { v: 2, html, format, sizes: old.sizes || [] } }, who);
  return { ok: true, id: made.id, num: made.num, title: it.text, from: r.id };
}

/** "Make an ad" from an Approved picture (aipics.js): a new numbered card, its brief says which picture, the picture
 *  (4K when there is one) is ad 1's first version. The card starts in Brief; the words and offer go on next. */
async function picToAd(env, d, body, who) {
  await ensureWork(env); await ensurePics(env);
  const p = await env.DB.prepare(`SELECT * FROM p_ai_pic WHERE id = ?1 AND deleted_at IS NULL`).bind(String(body.pic_id || '')).first();
  if (!p) throw Object.assign(new Error('No such picture.'), { status: 404 });
  if (!['approved', 'final'].includes(p.status)) throw Object.assign(new Error('Only an approved picture makes an ad.'), { status: 400 });
  const from = await rowById(env, p.batch_id).catch(() => null);
  const it = { text: clean(`${p.scene || 'AI picture'}${p.product ? ` (${p.product})` : ''}`, 300), owner: '', due: '' };
  const by = nameOfEmail(who);
  const made = (await mirrorOn(env)) && (await hasAsana(env, p.act_id)) ? await makeBrief(env, d, p.act_id, it, null, by) : await localBrief(env, p.act_id, it, by);
  const html = `<p><strong>Picture</strong></p><p>Approved AI picture "${sEsc(p.scene || '')}"${p.decided_by ? `, approved by ${sEsc(p.decided_by)}` : ''}${from ? ` (from #${sEsc(String(from.num || ''))})` : ''}. ${p.file4k_id ? 'The 4K file' : 'The 2K file (no 4K yet)'} is ad ${sEsc(String(made.num))}-1, version 1.</p>` + templateHtml('new', 'Static', made.num);
  await saveCard(env, d, { id: made.id, brief: { v: 2, html, format: 'Static', sizes: [] } }, who);
  const fid = await copyToCard(env, p, { id: made.id, act_id: p.act_id, num: made.num }, who).catch(() => null);
  return { ok: true, id: made.id, num: made.num, title: it.text, file_id: fid };
}

/** "Reuse" on an Off card (the previous-ads library): a new numbered brief whose page is a copy of the old one, with a
 *  line on top saying where it came from. */
export async function reuseCard(env, d, body, who) {
  await ensureWork(env);
  const r = await rowById(env, body.id);
  const it = { text: clean(`${r.title || 'Untitled'} (reuse of #${r.num})`, 300), owner: '', due: '' };
  const by = nameOfEmail(who);
  const made = (await mirrorOn(env)) && (await hasAsana(env, r.act_id)) ? await makeBrief(env, d, r.act_id, it, null, by) : await localBrief(env, r.act_id, it, by);
  const old = safe(r.brief_json, null) || {};
  const format = old.format || formatOf(r.title, r.brief_text);
  const page = old.v === 2 && old.html ? old.html : templateHtml('new', format, made.num);
  const html = `<p><em>Reused from #${sEsc(String(r.num || ''))} ${sEsc(r.title || '')}${r.verdict ? ` (${sEsc(r.verdict)})` : ''}.</em></p>${page}`;
  await saveCard(env, d, { id: made.id, brief: { v: 2, html, format, sizes: old.sizes || [] } }, who);
  return { ok: true, id: made.id, num: made.num, title: it.text, from: r.id };
}

async function hasAsana(env, act) {
  const doc = safe((await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'asana'`).bind(act).first().catch(() => null))?.data_json, null);
  return !!(doc && doc.project_gid);
}
/** A numbered brief that lives only in Locus (the number after the brand's highest). */
export async function localBrief(env, act, it, who) {
  await ensureWork(env);
  const max = (await env.DB.prepare(`SELECT MAX(CAST(num AS INTEGER)) AS n FROM p_br_batch WHERE act_id = ?1`).bind(act).first().catch(() => null))?.n || 0;
  const num = max + 1;
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  await env.DB.prepare(`INSERT INTO p_br_batch (id, act_id, num, title, stage, assignee_name, due_on, board_stage, board_at, source, created_at)
    VALUES (?1, ?2, ?3, ?4, 'idea', ?5, ?6, 'brief', datetime('now'), 'locus', datetime('now'))`).bind(id, act, String(num), clean(it.text, 300), it.owner || null, it.due || null).run();
  return { num, id, url: null, local: true, by: who };
}
