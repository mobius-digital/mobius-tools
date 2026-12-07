/* THE ONE TIME ASANA IMPORT (2026-12-07, Cole: Locus replaces Asana and Frame for creative production).
 *
 * POST /api/production/asana-import {act: <brand id> | 'all', dry_run, limit, offset}   team only (production.js)
 *
 * For every OPEN card (not archived, not Off) that has an Asana task, what still lives only in Asana comes into Locus:
 *   comments     every comment on the task (not the ones Locus itself wrote there, "From Locus" / "Locus:"), into the
 *                card's thread with the original author, email and time (id asana:<story gid>, the same id the hourly
 *                pullStories uses, so nothing is ever there twice).
 *   attachments  a file uploaded to Asana is copied into R2 as a card file (p_work_file.src = asana:<attachment gid>).
 *                It becomes an ad VERSION only when it is clearly the ad: an image or video named with this card's ad
 *                number ("339-2 Wife review.png"); everything else is kind 'attachment' (a reference, a PDF, a doc). A
 *                file linked from Google Drive, Dropbox or a link (no bytes in Asana) becomes one history line with
 *                the link. A file over 95 MB is left in Asana and counted. An ad that already has a Locus version never
 *                gets an Asana file as a new version: it comes in as an attachment. Bytes are streamed into R2.
 *   the brief    a card with no page yet gets its Google Doc (brief_url) or its Asana task page, kept on the card once
 *                (prodwork.js keepImportedBrief, the same as a first open).
 * Idempotent: run it as many times as you like; each card's items are read once and checked before anything is written.
 * A card that fails stops the run there: next_offset points at it and stopped_at says why. dry_run (the default, unless
 * dry_run is false) only reads Asana and counts. A run takes `limit` cards from `offset` (Worker request budget: 20
 * cards for a real run, 60 for a dry run) and answers next_offset until it is null. */
import { ensureWork, adOf, keepImportedBrief, asanaToHtml, textToHtml, htmlBlank, convertFile } from './prodwork.js';
import { mirrorOn } from './prodwork.js';

const MAX_BYTES = 95 * 1024 * 1024;
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const keep = (s, n) => String(s ?? '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').trim().slice(0, n);
const rid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);
const atOf = s => String(s || '').replace('T', ' ').slice(0, 19) || null;
const LOCUS_WROTE = /^(From Locus|Locus:)/;
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', pdf: 'application/pdf' };
const mimeOf = (type, name) => {
  const m = String(type || '').split(';')[0].trim().toLowerCase();
  if (m && m !== 'application/octet-stream' && m !== 'binary/octet-stream') return m;
  return MIME[String((/\.([a-z0-9]{2,5})$/i.exec(name || '') || [])[1] || '').toLowerCase()] || 'application/octet-stream';
};
/** True when the attachment is clearly this card's ad: an image or a video named with this card's ad number. */
export function isTheAd(name, mime, num) {
  if (!/^(image|video)\//.test(mime || '')) return false;
  const ad = adOf(name, num);
  return !!ad && ad.split('-')[0] === String(parseInt(num, 10));
}
/** The download into R2. With a known length up to MAX_BYTES it is streamed (FixedLengthStream, a Workers global); with
 *  no length, or where that class is missing (tests), it is read whole only up to SMALL_BYTES. Bigger = left in Asana. */
const SMALL_BYTES = 25 * 1024 * 1024;
export async function storeBody(env, key, res, mime) {
  const len = +res.headers.get('Content-Length') || 0;
  if (len > MAX_BYTES) { try { await res.body?.cancel(); } catch {} return { skip: true }; }
  if (len && res.body && typeof FixedLengthStream === 'function') {
    const fixed = new FixedLengthStream(len);   // eslint-disable-line no-undef
    const [put] = await Promise.all([env.MEDIA.put(key, fixed.readable, { httpMetadata: { contentType: mime } }), res.body.pipeTo(fixed.writable)]);
    return { size: (put && put.size) || len };
  }
  if (len > SMALL_BYTES) { try { await res.body?.cancel(); } catch {} return { skip: true }; }
  const buf = await res.arrayBuffer();
  if (buf.byteLength > SMALL_BYTES) return { skip: true };
  await env.MEDIA.put(key, buf, { httpMetadata: { contentType: mime } });
  return { size: buf.byteLength };
}
const docIdOf = url => (/docs\.google\.com\/document\/d\/([\w-]{20,})/.exec(url || '') || [])[1] || null;

/** Open cards with a task, oldest brand first, newest card first inside a brand (a stable order, so offsets page). */
async function openCards(env, act) {
  const where = act && act !== 'all' ? 'AND act_id = ?1' : '';
  const q = env.DB.prepare(`SELECT id, act_id, num, title, asana_gid, brief_url, brief_json, asana_raw FROM p_br_batch
    WHERE asana_gid IS NOT NULL AND asana_gid != '' AND stage != 'done' AND COALESCE(board_stage, '') NOT IN ('done', 'off') ${where}
    ORDER BY act_id, CAST(num AS INTEGER) DESC, id`);
  return ((act && act !== 'all' ? await q.bind(act).all() : await q.all()).results) || [];
}

export async function asanaImport(env, d, body = {}, who = 'the team') {
  const dry = body.dry_run !== false && body.dry_run !== 'false';
  const act = String(body.act || '').trim();
  if (!act) throw Object.assign(new Error('Say which brand, or all.'), { status: 400 });
  if (act !== 'all' && d.listBrands && !(await d.listBrands(env)).some(b => b.act_id === act)) throw Object.assign(new Error('Pick the brand.'), { status: 400 });
  if (!d.asana || !d.asanaAll) throw Object.assign(new Error('Asana is not connected on this worker.'), { status: 400 });
  if (!dry && !env.MEDIA) throw Object.assign(new Error('The file store is not connected on the worker.'), { status: 500 });
  await ensureWork(env);
  const all = await openCards(env, act);
  const limit = Math.max(1, Math.min(dry ? 60 : 20, parseInt(body.limit, 10) || (dry ? 60 : 20)));
  const offset = Math.max(0, parseInt(body.offset, 10) || 0);
  const cards = all.slice(offset, offset + limit);
  const fetchFn = d.xfetch || fetch;
  const c = { cards: cards.length, comments_new: 0, comments_already: 0, attachments_new: 0, attachments_as_versions: 0, attachments_as_files: 0, attachments_links: 0, attachments_too_big: 0, attachments_already: 0, briefs_from_doc: 0, briefs_from_asana: 0 };
  const perCard = [], errors = [];
  let done = 0, stopped = null;
  for (const r of cards) {
    const one = { id: r.id, act_id: r.act_id, num: r.num, title: clean(r.title, 80), comments: 0, attachments: 0, brief: null };
    try {
      /* what this card already has, read ONCE (D1 allows 1,000 queries a request; one read per item could pass it) */
      const haveC = new Set();
      for (const x of (await env.DB.prepare(`SELECT id, asana_story_gid FROM p_work_comment WHERE batch_id = ?1`).bind(r.id).all()).results || []) { haveC.add(x.id); if (x.asana_story_gid) haveC.add(`asana:${x.asana_story_gid}`.slice(0, 40)); }
      const haveF = new Set(((await env.DB.prepare(`SELECT src FROM p_work_file WHERE batch_id = ?1 AND src IS NOT NULL`).bind(r.id).all()).results || []).map(x => x.src));
      /* the ads that already have a Locus version: an Asana file never becomes their newest version (it would turn an old
         draft into the current ad, reset its approval and be what the buyer loads); it comes in as a card attachment */
      const adsHave = new Set(((await env.DB.prepare(`SELECT DISTINCT ad FROM p_work_file WHERE batch_id = ?1 AND kind = 'version' AND deleted_at IS NULL`).bind(r.id).all()).results || []).map(x => x.ad || ''));
      const writes = [];
      /* ---- comments ---- */
      const stories = (await d.asanaAll(env, `/tasks/${r.asana_gid}/stories?opt_fields=resource_subtype,text,created_by.name,created_by.email,created_at`)) || [];
      for (const s of stories) {
        if (s.resource_subtype !== 'comment_added' || !s.text || LOCUS_WROTE.test(s.text)) continue;
        const id = `asana:${s.gid}`.slice(0, 40);
        if (haveC.has(id)) { c.comments_already++; continue; }
        haveC.add(id);
        c.comments_new++; one.comments++;
        if (dry) continue;
        writes.push(env.DB.prepare(`INSERT INTO p_work_comment (id, batch_id, act_id, author_email, author_name, author_role, body, kind, asana_story_gid, created_at) VALUES (?1, ?2, ?3, ?4, ?5, 'team', ?6, 'comment', ?7, ?8)
          ON CONFLICT(id) DO NOTHING`).bind(id, r.id, r.act_id, s.created_by?.email ? String(s.created_by.email).toLowerCase() : null, clean(s.created_by?.name, 60) || 'Asana', keep(s.text, 4000), s.gid, atOf(s.created_at) || new Date().toISOString()));
      }
      /* ---- attachments ---- */
      const atts = (await d.asanaAll(env, `/tasks/${r.asana_gid}/attachments?opt_fields=name,host,download_url,view_url,permanent_url,size,created_at,resource_subtype`)) || [];
      for (const a of atts) {
        const src = `asana:${a.gid}`;
        if (haveF.has(src) || haveC.has(`asanafile:${a.gid}`.slice(0, 40))) { c.attachments_already++; continue; }
        const name = clean(a.name, 120).replace(/[\\/]+/g, '_') || 'attachment';
        const link = a.view_url || a.permanent_url || null;
        if (a.host && a.host !== 'asana') {
          /* Drive, Dropbox, a link: no bytes in Asana. One history line keeps the link on the card. */
          c.attachments_new++; c.attachments_links++; one.attachments++;
          if (!dry) writes.push(env.DB.prepare(`INSERT INTO p_work_comment (id, batch_id, act_id, author_name, author_role, body, kind, created_at) VALUES (?1, ?2, ?3, 'Asana', 'team', ?4, 'system', ?5) ON CONFLICT(id) DO NOTHING`)
            .bind(`asanafile:${a.gid}`.slice(0, 40), r.id, r.act_id, `From Asana, a linked file: ${name}${link ? ` ${link}` : ''}`, atOf(a.created_at) || new Date().toISOString()));
          continue;
        }
        if (a.size && a.size > MAX_BYTES) { c.attachments_too_big++; continue; }
        const asAd = (m => isTheAd(name, m, r.num) && !adsHave.has(adOf(name, r.num)))(mimeOf('', name));
        c.attachments_new++; one.attachments++;
        if (asAd) { c.attachments_as_versions++; adsHave.add(adOf(name, r.num)); } else c.attachments_as_files++;
        if (dry) continue;
        /* the download link Asana hands out lasts a few minutes: read the attachment fresh, then fetch the bytes */
        const full = a.download_url ? a : await d.asana(env, `/attachments/${a.gid}?opt_fields=name,download_url,size`).catch(() => null);
        if (!full || !full.download_url) throw new Error(`no download link for ${name}`);
        const res = await fetchFn(full.download_url);
        if (!res.ok) throw new Error(`Asana file ${name}: HTTP ${res.status}`);
        const mime = mimeOf(res.headers.get('Content-Type'), name);
        const kind = asAd && /^(image|video)\//.test(mime) ? 'version' : 'attachment';
        const fid = rid();
        const key = `work/${r.act_id}/${r.id}/${fid}-${name.replace(/[^\w.-]+/g, '_')}`;
        /* streamed into R2, never held whole in the Worker's 128 MB (a stream needs its length: FixedLengthStream) */
        const stored = await storeBody(env, key, res, mime);
        if (stored.skip) { c.attachments_too_big++; c.attachments_new--; one.attachments--; if (kind === 'version') c.attachments_as_versions--; else c.attachments_as_files--; continue; }
        const ad = kind === 'version' ? adOf(name, r.num) : null;
        await env.DB.prepare(`INSERT INTO p_work_file (id, batch_id, act_id, kind, version, ad, r2_key, name, mime, size, by_email, by_name, src, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, NULL, 'Asana import', ?11, ?12)`)
          .bind(fid, r.id, r.act_id, kind, kind === 'version' ? 1 : null, ad, key, name, mime, stored.size, src, atOf(a.created_at) || new Date().toISOString()).run();
        haveF.add(src);
        if (kind === 'version' && d.origin) await convertFile(env, d.origin, fid, mime, name).catch(() => {});
      }
      if (writes.length) await env.DB.batch(writes);
      /* ---- the brief, once ---- */
      if (!r.brief_json) {
        const docId = docIdOf(r.brief_url);
        const notesText = String(r.asana_raw || '').replace(/https?:\/\/\S+/g, '').trim();
        if (docId && notesText.length < 40) {
          if (dry) { c.briefs_from_doc++; one.brief = 'doc'; }
          else if (d.readDoc) {
            const text = await d.readDoc(env, docId).catch(() => null);
            if (text && await keepImportedBrief(env, r, { v: 2, html: textToHtml(text), format: d.formatOf ? d.formatOf(r.title, text) : 'Static', sizes: [] }, 'doc', r.asana_raw)) { c.briefs_from_doc++; one.brief = 'doc'; }
            else errors.push({ num: r.num, why: 'the brief Google Doc could not be read as Cole or Ahsan' });
          }
        } else if (notesText.length >= 40) {
          if (dry) { c.briefs_from_asana++; one.brief = 'asana'; }
          else {
            const t = await d.asana(env, `/tasks/${r.asana_gid}?opt_fields=html_notes,notes`).catch(() => null);
            const html = t && t.html_notes ? asanaToHtml(t.html_notes) : textToHtml(r.asana_raw);
            if (html && !htmlBlank(html) && await keepImportedBrief(env, r, { v: 2, html, format: d.formatOf ? d.formatOf(r.title, r.asana_raw) : 'Static', sizes: [] }, 'asana', t && t.notes != null ? t.notes : r.asana_raw)) { c.briefs_from_asana++; one.brief = 'asana'; }
          }
        }
      }
    } catch (e) {
      /* a failing card stops the run here: next_offset points AT it, so it is tried again and never skipped silently */
      errors.push({ num: r.num, act_id: r.act_id, why: clean(e.message, 200) });
      stopped = { id: r.id, num: r.num, act_id: r.act_id, why: clean(e.message, 200) };
      break;
    }
    if (one.comments || one.attachments || one.brief) perCard.push(one);
    done++;
  }
  const at = offset + done;
  const next = stopped ? at : at < all.length ? at : null;
  return { ok: true, dry_run: dry, act, by: who, mirror: await mirrorOn(env), open_cards_with_asana: all.length, offset, next_offset: next, stopped_at: stopped, counts: c, cards: perCard.slice(0, 80), errors: errors.slice(0, 40) };
}
