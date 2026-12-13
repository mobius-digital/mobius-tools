/* AI pictures on a production card (2026-12-10, Cole's AI scene SOP: https://claude.ai/artifact/RdF4mizzjUTbw8cCWMMXsr).
   One picture's trip, top to bottom, all inside the card the team already uses:
     making   a scene is listed (the brief said "AI scene"); the designer drops the 2K file on it
     check    the 2K file is up; we put it beside the real product and tick the product's fingerprint
     ready    passed our check, waits for "Send to client"
     client   on the client's review link (v6/review.html?t=, the link the card already has)
     approved / fix / shoot   the client's tap, with who and when (fix carries their note; shoot = do it as a real photo)
     final    approved, upscaled to 4K, checked again against the real product: in the brand's Approved library
   Files are normal card files (p_work_file, kind 'ai'): R2 work/<act>/<card>/, signed links, never a version of an ad,
   so an upload here never moves the card. The fingerprint is the one Studio already keeps (p_studio_cfg
   dna:<act>:<product>), so a fingerprint written here rides in Studio's prompts too.
   Routes (team only, production.js):
     GET  /api/production/pics?id=<card>             the card's pictures + the brand's fingerprints
     POST /api/production/pics/save {id, pic}        add or rename a scene ({id?, scene, product, tags})
     POST /api/production/pics/file {pic_id, file_id, size: '2k'|'4k'}   a file uploaded with kind=ai goes on the picture
     POST /api/production/pics/check {pic_id, pass, checks, note}         our check (2K, or 4K once approved)
     POST /api/production/pics/status {pic_id, status, note}              the team moves one by hand
     POST /api/production/pics/delete {pic_id}
     POST /api/production/pics/send {id}             every "ready" picture to the client: the review link + a Slack line
     POST /api/production/pics/fingerprint {act, product, text}
     GET  /api/production/pics/library?act=&q=       the brand's approved and final pictures, newest first
   The client side rides on the review link (prodwork.js handleReviewLink): GET adds `pics`, POST /api/review/<t>/pic
   {pic_id, verdict: approve|fix|shoot, note, name}. */

import { fileUrl, addComment, shareLink, ensureWork } from './prodwork.js';
import { ROSTER } from './actions.js';

const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const keep = (s, n) => String(s ?? '').replace(/\r/g, '').trim().slice(0, n);
const safe = (s, d) => { try { return s == null || s === '' ? d : JSON.parse(s); } catch { return d; } };
const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);
const err = (status, message) => Object.assign(new Error(message), { status });
const nameOf = e => ROSTER.find(r => r.email && r.email === String(e || '').toLowerCase())?.name || String(e || 'Someone').split('@')[0];
const sizable = mime => /^image\/(png|jpe?g|webp|avif)$/i.test(mime || '');

export const STATUSES = ['making', 'check', 'ready', 'client', 'approved', 'fix', 'shoot', 'final'];
export const LABEL = { making: 'Making', check: 'Our check', ready: 'Ready to send', client: 'With client', approved: 'Approved', fix: 'Fix', shoot: 'Shoot it', final: '4K done' };
const VERDICT = { approve: 'approved', fix: 'fix', shoot: 'shoot' };
const USES = ['ads', 'email', 'site', 'social'];

let ensured = false;
export async function ensurePics(env) {
  if (ensured) return;
  await ensureWork(env);   // the card's own columns (share_token) and p_work_file come first
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_ai_pic (id TEXT PRIMARY KEY, act_id TEXT NOT NULL, batch_id TEXT NOT NULL, scene TEXT NOT NULL DEFAULT '',
    product TEXT, status TEXT NOT NULL DEFAULT 'making', file_id TEXT, file4k_id TEXT, checks_json TEXT, note TEXT, tags_json TEXT,
    decided_by TEXT, decided_at TEXT, checked_by TEXT, checked_at TEXT, final_by TEXT, final_at TEXT, sent_at TEXT, sort INTEGER NOT NULL DEFAULT 0,
    created_by TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')), deleted_at TEXT)`).run();
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS p_ai_pic_batch ON p_ai_pic (batch_id, sort)`).run().catch(() => {});
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS p_ai_pic_act ON p_ai_pic (act_id, status)`).run().catch(() => {});
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_studio_cfg (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT NOT NULL DEFAULT (datetime('now')))`).run().catch(() => {});
  ensured = true;
}

/* ---------- the product fingerprint (Studio's store) ---------- */
const dnaKey = (act, product) => `dna:${act}:${clean(product, 200)}`;
/** The points to tick: one per line or bullet (Studio writes bullet lines), else split on commas. */
export function fingerprintPoints(text) {
  const t = String(text || '').trim();
  if (!t) return [];
  const lines = t.split(/\n+/).map(l => l.replace(/^\s*([-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
  const pts = lines.length > 1 ? lines : t.split(/\s*[,;]\s*/).filter(Boolean);
  return pts.map(p => clean(p, 140)).filter(Boolean).slice(0, 20);
}
export async function fingerprintsOf(env, act) {
  const rows = (await env.DB.prepare(`SELECT key, value FROM p_studio_cfg WHERE key LIKE ?1`).bind(`dna:${act}:%`).all().catch(() => ({ results: [] }))).results || [];
  return rows.map(r => ({ product: r.key.slice(`dna:${act}:`.length), text: r.value || '', points: fingerprintPoints(r.value) })).filter(x => x.product).sort((a, b) => a.product.localeCompare(b.product));
}
export async function saveFingerprint(env, body) {
  await ensurePics(env);
  const act = clean(body.act, 80), product = clean(body.product, 200);
  if (!act || !product) throw err(400, 'Name the product.');
  const text = keep(body.text, 3000);
  if (!text) await env.DB.prepare(`DELETE FROM p_studio_cfg WHERE key = ?1`).bind(dnaKey(act, product)).run();
  else await env.DB.prepare(`INSERT INTO p_studio_cfg (key, value, updated_at) VALUES (?1, ?2, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`).bind(dnaKey(act, product), text).run();
  return { ok: true, product, text, points: fingerprintPoints(text) };
}

/* ---------- reading ---------- */
async function fileOut(env, origin, f) {
  if (!f) return null;
  const u = await fileUrl(env, origin, f.id), pic = sizable(f.mime);
  return { id: f.id, name: f.name, mime: f.mime, url: u, thumb: pic ? `${u}&w=600` : u, view: pic ? `${u}&w=1600` : u, download: `${u}&dl=1`, by: f.by_name || null, at: f.created_at || null };
}
function tagsOut(t) {
  const x = t && typeof t === 'object' ? t : {};
  return { kind: x.kind === 'real' ? 'real' : 'scene', season: clean(x.season, 40), angle: clean(x.angle, 40), uses: (Array.isArray(x.uses) ? x.uses : USES).filter(u => USES.includes(u)), words: (Array.isArray(x.words) ? x.words : []).map(w => clean(w, 30)).filter(Boolean).slice(0, 12) };
}
async function picsOut(env, origin, rows, { client = false } = {}) {
  const ids = [...new Set(rows.flatMap(r => [r.file_id, r.file4k_id]).filter(Boolean))];
  const files = ids.length ? ((await env.DB.prepare(`SELECT * FROM p_work_file WHERE id IN (${ids.map((_, i) => `?${i + 1}`).join(', ')}) AND deleted_at IS NULL`).bind(...ids).all()).results || []) : [];
  const byId = Object.fromEntries(await Promise.all(files.map(async f => [f.id, await fileOut(env, origin, f)])));
  return rows.map(r => {
    const out = { id: r.id, scene: r.scene || '', product: r.product || '', status: r.status, label: LABEL[r.status] || r.status, note: r.note || '',
      file: byId[r.file_id] || null, file4k: byId[r.file4k_id] || null, decided_by: r.decided_by || null, decided_at: r.decided_at || null, sent_at: r.sent_at || null };
    if (client) return out;
    return { ...out, checks: safe(r.checks_json, []), tags: tagsOut(safe(r.tags_json, null)), checked_by: r.checked_by || null, checked_at: r.checked_at || null,
      final_by: r.final_by || null, final_at: r.final_at || null, batch_id: r.batch_id, act_id: r.act_id };
  });
}
const rowsOf = (env, batchId) => env.DB.prepare(`SELECT * FROM p_ai_pic WHERE batch_id = ?1 AND deleted_at IS NULL ORDER BY sort, created_at`).bind(batchId).all().then(x => x.results || []);
async function cardRow(env, id) {
  const r = await env.DB.prepare(`SELECT id, act_id, num, title, share_token FROM p_br_batch WHERE id = ?1`).bind(String(id || '')).first();
  if (!r) throw err(404, 'No such card.');
  return r;
}
async function picRow(env, picId) {
  const p = await env.DB.prepare(`SELECT * FROM p_ai_pic WHERE id = ?1 AND deleted_at IS NULL`).bind(String(picId || '')).first();
  if (!p) throw err(404, 'No such picture.');
  return p;
}
/** The card's pictures (team view), its brand's fingerprints and a count for the board. */
export async function cardPics(env, origin, batchId) {
  await ensurePics(env);
  const r = await cardRow(env, batchId);
  const pics = await picsOut(env, origin, await rowsOf(env, r.id));
  return { pics, fingerprints: await fingerprintsOf(env, r.act_id), count: countOf(pics) };
}
/** What the client's review link shows: only pictures that were sent (never one still being made or checked). */
export async function reviewPics(env, origin, batchId) {
  await ensurePics(env);
  const rows = (await rowsOf(env, batchId)).filter(p => p.sent_at && ['client', 'approved', 'fix', 'shoot', 'final'].includes(p.status));
  return picsOut(env, origin, rows, { client: true });
}
export const countOf = pics => ({ n: pics.length, ok: pics.filter(p => p.status === 'approved' || p.status === 'final').length, final: pics.filter(p => p.status === 'final').length });
/** The board's badge: per card, how many AI pictures and how many the client said yes to. */
export async function boardCounts(env, ids) {
  if (!ids.length) return {};
  await ensurePics(env);
  const out = {};
  for (let i = 0; i < ids.length; i += 80) {
    const part = ids.slice(i, i + 80);
    const rows = (await env.DB.prepare(`SELECT batch_id, COUNT(*) n, SUM(CASE WHEN status IN ('approved', 'final') THEN 1 ELSE 0 END) ok FROM p_ai_pic WHERE deleted_at IS NULL AND batch_id IN (${part.map((_, j) => `?${j + 1}`).join(', ')}) GROUP BY batch_id`).bind(...part).all().catch(() => ({ results: [] }))).results || [];
    for (const x of rows) out[x.batch_id] = { n: x.n, ok: x.ok || 0 };
  }
  return out;
}

/* ---------- the team's writes ---------- */
const touch = (env, id, sets, binds) => env.DB.prepare(`UPDATE p_ai_pic SET ${sets}, updated_at = datetime('now') WHERE id = ?1`).bind(id, ...binds).run();
const log = (env, d, batchId, body, who) => addComment(env, d, { id: batchId, body, kind: 'system' }, who, null, { quiet: true }).catch(() => {});

export async function savePic(env, d, body, who) {
  await ensurePics(env);
  const r = await cardRow(env, body.id);
  const p = body.pic || {};
  const scene = clean(p.scene, 120);
  if (p.id) {
    const old = await picRow(env, p.id);
    if (old.batch_id !== r.id) throw err(400, 'That picture is on another card.');
    await touch(env, old.id, `scene = ?2, product = ?3, tags_json = ?4`, [scene || old.scene, p.product != null ? clean(p.product, 200) || null : old.product, p.tags ? JSON.stringify(tagsOut(p.tags)) : old.tags_json]);
    return { ok: true, id: old.id };
  }
  if (!scene) throw err(400, 'Say what the scene is, in a few words.');
  const sort = ((await env.DB.prepare(`SELECT MAX(sort) s FROM p_ai_pic WHERE batch_id = ?1`).bind(r.id).first())?.s || 0) + 1;
  const id = rid();
  await env.DB.prepare(`INSERT INTO p_ai_pic (id, act_id, batch_id, scene, product, status, tags_json, sort, created_by) VALUES (?1, ?2, ?3, ?4, ?5, 'making', ?6, ?7, ?8)`)
    .bind(id, r.act_id, r.id, scene, clean(p.product, 200) || null, JSON.stringify(tagsOut(p.tags)), sort, nameOf(who)).run();
  return { ok: true, id };
}
/** A file uploaded to the card (kind=ai) goes on the picture: 2K = a new draft to check, 4K = the upscale of an approved one. */
export async function setFile(env, d, body, who) {
  await ensurePics(env);
  const p = await picRow(env, body.pic_id);
  const f = await env.DB.prepare(`SELECT id, batch_id, mime FROM p_work_file WHERE id = ?1 AND deleted_at IS NULL`).bind(String(body.file_id || '')).first();
  if (!f || f.batch_id !== p.batch_id) throw err(400, 'Upload the file to this card first.');
  if (!/^image\//.test(f.mime || '')) throw err(400, 'AI pictures are images.');
  if (body.size === '4k') {
    if (!['approved', 'final'].includes(p.status)) throw err(400, 'Only an approved picture is upscaled to 4K.');
    await touch(env, p.id, `file4k_id = ?2, status = 'approved', final_by = NULL, final_at = NULL`, [f.id]);
    await log(env, d, p.batch_id, `4K file up for "${p.scene}". Check it against the real product.`, who);
    return { ok: true, status: 'approved' };
  }
  if (['approved', 'final'].includes(p.status)) throw err(400, 'The client already said yes to this one. Upload its 4K file instead.');
  await touch(env, p.id, `file_id = ?2, status = 'check', checks_json = NULL, checked_by = NULL, checked_at = NULL, sent_at = NULL`, [f.id]);
  await log(env, d, p.batch_id, `2K picture up for "${p.scene}". Waiting on our check.`, who);
  return { ok: true, status: 'check' };
}
/** Our check. On a 2K draft: pass = ready to send, miss = back to making with the note. On the 4K file: pass = final. */
export async function checkPic(env, d, body, who) {
  await ensurePics(env);
  const p = await picRow(env, body.pic_id);
  const checks = (Array.isArray(body.checks) ? body.checks : []).map(c => clean(c, 140)).filter(Boolean).slice(0, 20);
  const note = keep(body.note, 600);
  const pass = body.pass === true;
  const by = nameOf(who);
  if (p.status === 'approved' && p.file4k_id) {
    if (pass) {
      await touch(env, p.id, `status = 'final', final_by = ?2, final_at = datetime('now'), checks_json = ?3`, [by, JSON.stringify(checks)]);
      await log(env, d, p.batch_id, `"${p.scene}" passed the 4K check. It is in the Approved library.`, who);
      return { ok: true, status: 'final' };
    }
    await touch(env, p.id, `file4k_id = NULL, note = ?2`, [note || 'The 4K file changed the product. Upscale again.']);
    await log(env, d, p.batch_id, `"${p.scene}" 4K missed the check${note ? `: ${note}` : ''}.`, who);
    return { ok: true, status: 'approved' };
  }
  if (p.status !== 'check') throw err(400, p.status === 'making' || p.status === 'fix' ? 'Upload the picture first.' : 'This one is past our check.');
  if (pass) {
    await touch(env, p.id, `status = 'ready', checked_by = ?2, checked_at = datetime('now'), checks_json = ?3, note = NULL`, [by, JSON.stringify(checks)]);
    return { ok: true, status: 'ready' };
  }
  await touch(env, p.id, `status = 'making', note = ?2, checks_json = ?3`, [note || 'Missed our check. Remake it.', JSON.stringify(checks)]);
  await log(env, d, p.batch_id, `"${p.scene}" missed our check${note ? `: ${note}` : ''}. Back to making.`, who);
  return { ok: true, status: 'making' };
}
/** The team moves one by hand (a "Shoot it" taken back, a picture reopened). */
export async function setStatus(env, d, body, who) {
  await ensurePics(env);
  const p = await picRow(env, body.pic_id);
  const s = String(body.status || '');
  if (!STATUSES.includes(s)) throw err(400, 'Pick a status.');
  if (s === 'final' && !p.file4k_id) throw err(400, 'Upload the 4K file first.');
  if ((s === 'check' || s === 'ready' || s === 'client') && !p.file_id) throw err(400, 'Upload the picture first.');
  await touch(env, p.id, `status = ?2, note = COALESCE(?3, note), sent_at = CASE WHEN ?2 IN ('making', 'check', 'ready') THEN NULL ELSE sent_at END`, [s, keep(body.note, 600) || null]);
  await log(env, d, p.batch_id, `"${p.scene}" set to ${LABEL[s]}.`, who);
  return { ok: true, status: s };
}
export async function deletePic(env, d, body, who) {
  await ensurePics(env);
  const p = await picRow(env, body.pic_id);
  await touch(env, p.id, `deleted_at = datetime('now')`, []);
  await log(env, d, p.batch_id, `Removed the AI picture "${p.scene}".`, who);
  return { ok: true };
}
/** Send every picture that passed our check: they go on the card's review link, and a Slack line comes back to paste. */
export async function sendPics(env, d, body, who) {
  await ensurePics(env);
  const r = await cardRow(env, body.id);
  const ready = (await rowsOf(env, r.id)).filter(p => p.status === 'ready');
  if (!ready.length) throw err(400, 'Nothing has passed our check yet.');
  for (const p of ready) await touch(env, p.id, `status = 'client', sent_at = datetime('now'), decided_by = NULL, decided_at = NULL`, []);
  const { url } = await shareLink(env, { id: r.id });
  const n = ready.length;
  await log(env, d, r.id, `Sent ${n} AI picture${n === 1 ? '' : 's'} to the client.`, who);
  return { ok: true, sent: n, url, slack: `${n} new picture${n === 1 ? '' : 's'} for card ${r.num}. Tap Approve, Fix or Shoot it on each: ${url}` };
}

/* ---------- the client's tap (review link, no login) ---------- */
export async function clientTap(env, d, batchId, body, name) {
  await ensurePics(env);
  const p = await picRow(env, body.pic_id);
  if (p.batch_id !== batchId) throw err(404, 'No such picture.');
  if (!p.sent_at || !['client', 'approved', 'fix', 'shoot'].includes(p.status)) throw err(400, 'This picture is not waiting on you.');
  const to = VERDICT[body.verdict];
  if (!to) throw err(400, 'Pick Approve, Fix or Shoot it.');
  const note = keep(body.note, 600);
  if (to === 'fix' && !note) throw err(400, 'Say what to fix.');
  await touch(env, p.id, `status = ?2, decided_by = ?3, decided_at = datetime('now'), note = ?4`, [to, name, to === 'approved' ? null : note || null]);
  const words = { approved: 'approved', fix: 'asked for a fix on', shoot: 'wants a real photo shoot for' }[to];
  await addComment(env, d, { id: batchId, body: `${name} ${words} "${p.scene}"${note ? `: ${note}` : '.'}`, kind: to === 'approved' ? 'approval' : to === 'fix' ? 'change_request' : 'comment' }, name, { ids: [p.act_id], name }, { name, guest: true }).catch(() => {});
  return { ok: true, status: to, label: LABEL[to] };
}

/* ---------- the brand's Approved library ---------- */
export async function library(env, origin, { act, q = '', limit = 200 } = {}) {
  await ensurePics(env);
  if (!act) throw err(400, 'Pick the brand.');
  const rows = (await env.DB.prepare(`SELECT p.*, b.num AS card_num, b.title AS card_title FROM p_ai_pic p LEFT JOIN p_br_batch b ON b.id = p.batch_id
    WHERE p.act_id = ?1 AND p.deleted_at IS NULL AND p.status IN ('approved', 'final') ORDER BY COALESCE(p.final_at, p.decided_at, p.updated_at) DESC LIMIT ?2`).bind(act, Math.min(+limit || 200, 500)).all()).results || [];
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  const hit = r => { const t = tagsOut(safe(r.tags_json, null)); const hay = [r.scene, r.product, r.card_title, r.decided_by, t.season, t.angle, t.kind === 'real' ? 'real photo' : 'ai scene', ...t.uses, ...t.words].join(' ').toLowerCase(); return words.every(w => hay.includes(w)); };
  const keepRows = rows.filter(hit);
  const pics = await picsOut(env, origin, keepRows);
  return { act, q, pics: pics.map((p, i) => ({ ...p, card: { id: keepRows[i].batch_id, num: keepRows[i].card_num, title: keepRows[i].card_title || '' } })) };
}

/** "Make an ad" from a library picture: the 4K file (else the 2K) copied onto a new card as its first ad's v1. */
export async function copyToCard(env, pic, card, who) {
  const fid = pic.file4k_id || pic.file_id;
  const f = fid && await env.DB.prepare(`SELECT * FROM p_work_file WHERE id = ?1`).bind(fid).first();
  if (!f) return null;
  const obj = await env.MEDIA.get(f.r2_key);
  if (!obj) return null;
  const id = rid(), name = String(f.name || 'picture.png');
  const key = `work/${card.act_id}/${card.id}/${id}-${name.replace(/[^\w.-]+/g, '_')}`;
  await env.MEDIA.put(key, obj.body, { httpMetadata: { contentType: f.mime } });
  await env.DB.prepare(`INSERT INTO p_work_file (id, batch_id, act_id, kind, version, ad, r2_key, name, mime, size, by_email, by_name, src) VALUES (?1, ?2, ?3, 'version', 1, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`)
    .bind(id, card.id, card.act_id, `${card.num}-1`, key, name, f.mime, f.size || obj.size || 0, /@/.test(who || '') ? String(who).toLowerCase() : null, nameOf(who), `aipic:${pic.id}`).run();
  return id;
}

/** A picture that already sits in Slack (the client posted it, or we did) goes onto a scene without a download:
 *  files.info with the bot token, the original into R2 as an 'ai' file, then setFile. Body {pic_id, file, size}. */
export async function fromSlack(env, d, body, who) {
  await ensurePics(env);
  const p = await picRow(env, body.pic_id);
  const fid = String(body.file || '').trim();
  if (!/^F[A-Z0-9]{6,}$/.test(fid)) throw err(400, 'Give the Slack file id (F...).');
  if (body.size === '4k' && !['approved', 'final'].includes(p.status)) throw err(400, 'The 4K goes on after the client approves.');
  const tok = env.SLACK_BOT_TOKEN;
  if (!tok) throw err(400, 'Slack is not connected.');
  const info = await fetch(`https://slack.com/api/files.info?file=${encodeURIComponent(fid)}`, { headers: { Authorization: `Bearer ${tok}` } }).then(r => r.json()).catch(() => null);
  if (!info || !info.ok || !info.file) throw err(400, `Slack would not give that file${info && info.error ? ` (${info.error})` : ''}.`);
  const f = info.file;
  if (!/^image\//.test(f.mimetype || '')) throw err(400, 'AI pictures are images.');
  const res = await fetch(f.url_private_download || f.url_private, { headers: { Authorization: `Bearer ${tok}` } });
  if (!res.ok) throw err(400, `Slack did not send the file (${res.status}).`);
  const buf = await res.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > 50 * 1024 * 1024) throw err(400, 'That file is empty or too big.');
  const id = rid(), name = String(f.name || 'picture.png');
  const key = `work/${p.act_id}/${p.batch_id}/${id}-${name.replace(/[^\w.-]+/g, '_')}`;
  await env.MEDIA.put(key, buf, { httpMetadata: { contentType: f.mimetype } });
  await env.DB.prepare(`INSERT INTO p_work_file (id, batch_id, act_id, kind, version, ad, r2_key, name, mime, size, by_email, by_name, src) VALUES (?1, ?2, ?3, 'ai', NULL, NULL, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`)
    .bind(id, p.batch_id, p.act_id, key, name, f.mimetype, buf.byteLength, /@/.test(who || '') ? String(who).toLowerCase() : null, nameOf(who), `slack:${fid}`).run();
  return { ...(await setFile(env, d, { pic_id: p.id, file_id: id, size: body.size === '4k' ? '4k' : '2k' }, who)), file_id: id };
}

/** An approval the client gave somewhere else (in Slack, on a call): who, when, where. Body {pic_id, by, at, link}. */
export async function recordApproval(env, d, body, who) {
  await ensurePics(env);
  const p = await picRow(env, body.pic_id);
  if (!p.file_id) throw err(400, 'Put the picture on first.');
  const by = keep(body.by, 80); if (!by) throw err(400, 'Who approved it?');
  const at = body.at && !isNaN(new Date(body.at)) ? new Date(body.at).toISOString().replace('T', ' ').slice(0, 19) : null;
  const link = /^https:\/\//.test(String(body.link || '')) ? keep(body.link, 300) : '';
  await touch(env, p.id, `status = CASE WHEN status = 'final' THEN status ELSE 'approved' END, decided_by = ?2, decided_at = COALESCE(?3, datetime('now')), sent_at = COALESCE(sent_at, ?3, datetime('now')), note = ?4`,
    [by, at, link ? `Approved in Slack: ${link}` : 'Approved outside Locus.']);
  await log(env, d, p.batch_id, `"${p.scene}": ${by} approved it${link ? ' in Slack' : ''} (recorded by ${nameOf(who)}).`, who);
  return { ok: true, status: p.status === 'final' ? 'final' : 'approved' };
}

/* ---------- routes ---------- */
const PATHS = new Set(['', '/save', '/file', '/check', '/status', '/delete', '/send', '/fingerprint', '/library', '/slack', '/record'].map(p => `/api/production/pics${p}`));
export const isPicPath = path => PATHS.has(path);
export async function picRoutes(request, env, url, path, json, d, who, body) {
  const origin = url.origin;
  if (path === '/api/production/pics' && request.method === 'GET') return json(await cardPics(env, origin, url.searchParams.get('id')));
  if (path === '/api/production/pics/library' && request.method === 'GET') return json(await library(env, origin, { act: url.searchParams.get('act'), q: url.searchParams.get('q') || '', limit: url.searchParams.get('limit') }));
  if (request.method !== 'POST') return json({ error: 'not found' }, 404);
  if (path === '/api/production/pics/save') return json(await savePic(env, d, body, who));
  if (path === '/api/production/pics/file') return json(await setFile(env, d, body, who));
  if (path === '/api/production/pics/check') return json(await checkPic(env, d, body, who));
  if (path === '/api/production/pics/status') return json(await setStatus(env, d, body, who));
  if (path === '/api/production/pics/delete') return json(await deletePic(env, d, body, who));
  if (path === '/api/production/pics/send') return json(await sendPics(env, d, body, who));
  if (path === '/api/production/pics/fingerprint') return json(await saveFingerprint(env, body));
  if (path === '/api/production/pics/slack') return json(await fromSlack(env, d, body, who));
  if (path === '/api/production/pics/record') return json(await recordApproval(env, d, body, who));
  return json({ error: 'not found' }, 404);
}
