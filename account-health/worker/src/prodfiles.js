/* EVERY FILE WE MADE (2026-12-06, Creative > Library "Made by us"). Cole, Dec 1: the Library looked like it only
 * showed the brand's Drive folder, "not everything they uploaded". This is the read for the rest: every finished file
 * uploaded to one brand's Production cards (p_work_file kind 'version', images and videos), newest first, with its card
 * (number, title, column), who uploaded it and when, and whether it went into Meta (p_launch.work_file, the status the
 * launch checker last read).
 *
 *   GET /api/production/files?act=<brand>&limit=<n>   { act, files: [...], total, cap }
 *
 * Read only. Archived cards ("Delete card") are left out; inspiration and brief pictures (kind insp / inline) are not
 * finished work and stay on their card. A client may read only its own brand (brandguard checks act; the handler checks
 * again) and sees the team as "Mobius", as on a card. Links are the same signed file links a card's sheet gets. */
import { ensureWork, fileUrl } from './prodwork.js';
import { boardOf } from './asana-brand.js';

export const FILES_CAP = 400;
const err = (status, message) => Object.assign(new Error(message), { status });
const sizable = mime => /^image\/(png|jpe?g|webp|avif)$/i.test(mime || '');

/** Meta's effective status of a launched ad, as one plain word for the tile: on, paused or in (loaded, not yet on). */
export function metaState(eff) {
  const s = String(eff || '').toUpperCase();
  if (!s || s === 'ARCHIVED' || s === 'DELETED') return null;
  if (s === 'ACTIVE') return 'on';
  if (/PAUSED/.test(s)) return 'paused';
  return 'in';
}

export async function listBrandFiles(env, d, origin, { act, limit, scope }) {
  act = String(act || '');
  if (!act || act === 'all') throw err(400, 'Pick a brand.');
  if (scope) {
    const ids = scope.ids instanceof Set ? [...scope.ids] : Array.isArray(scope.ids) ? scope.ids : Array.isArray(scope.brands) ? scope.brands : [];
    if (!ids.includes(act)) throw err(403, 'You do not have access to that brand.');
  }
  await ensureWork(env);
  const cap = Math.max(1, Math.min(FILES_CAP, parseInt(limit, 10) || FILES_CAP));
  const WHERE = `FROM p_work_file f JOIN p_br_batch b ON b.id = f.batch_id
    WHERE b.act_id = ?1 AND f.kind = 'version' AND f.deleted_at IS NULL AND COALESCE(b.board_stage, '') != 'done'`;
  const rows = (await env.DB.prepare(`SELECT f.id, f.batch_id, f.version, f.ad, f.name, f.mime, f.size, f.by_name, f.play_url, f.created_at,
      b.num, b.title, b.board_stage, b.asana_section, b.stage ${WHERE} ORDER BY f.created_at DESC, f.rowid DESC LIMIT ${cap}`).bind(act).all()).results || [];
  const total = rows.length < cap ? rows.length : ((await env.DB.prepare(`SELECT COUNT(*) n ${WHERE}`).bind(act).first().catch(() => null))?.n || rows.length);
  /* the newest launch of each file that is still in Meta (an archived or deleted ad is not) */
  const meta = new Map();
  for (let i = 0; i < rows.length; i += 90) {
    const part = rows.slice(i, i + 90).map(r => r.id);
    const ph = part.map((_, j) => `?${j + 1}`).join(', ');
    const got = (await env.DB.prepare(`SELECT work_file, ad_name, eff_status, checked_at, at FROM p_launch WHERE work_file IN (${ph}) ORDER BY at`).bind(...part).all().catch(() => ({ results: [] }))).results || [];
    for (const l of got) {
      const state = metaState(l.eff_status);
      if (!state) continue;
      const was = meta.get(l.work_file);
      /* one file can run in several ad sets: on beats paused beats in */
      if (!was || ['in', 'paused', 'on'].indexOf(state) >= ['in', 'paused', 'on'].indexOf(was.state)) meta.set(l.work_file, { state, ad_name: l.ad_name || '', checked_at: l.checked_at || l.at || null });
    }
  }
  const files = await Promise.all(rows.map(async f => {
    const u = await fileUrl(env, origin, f.id), pic = sizable(f.mime), video = /^video\//.test(f.mime || '');
    const by = scope ? 'Mobius' : (f.by_name || '');
    return {
      id: f.id, card_id: f.batch_id, num: f.num || '', title: f.title || '', board: f.board_stage || boardOf(f.asana_section, f.stage),
      ad: f.ad || '', version: f.version || 1, name: f.name || '', mime: f.mime || '', size: f.size || 0, video,
      by, from_frame: !scope && f.by_name === 'Frame', created_at: f.created_at,
      url: f.play_url || u, thumb: pic ? `${u}&w=600` : null, view: pic ? `${u}&w=1600` : (f.play_url || u), download: `${u}&dl=1`,
      meta: meta.get(f.id) || null,
    };
  }));
  return { act, files, total, cap };
}
