/**
 * THE PHOTO LIBRARY (Locus, 2026-10-08). Every image under each brand's Drive folder(s), indexed and
 * tagged once, so Studio and the team can find "a man in a polo on a white background" without digging.
 *
 * - Source: the brand's Drive folder from Settings > Connections (p_br_doc 'links'.drive) plus any extra
 *   folders in p_br_doc 'assets'.folders. Read as Cole (GOOGLE_AS) through the service account, so a folder a
 *   brand shares with cole@ works the same as ours. Files are NEVER moved, renamed or copied in Drive.
 * - Index: one row per image in p_asset (about 1KB a row). New or changed files are found by walking the
 *   folder tree and comparing modifiedTime: no AI involved, Drive API calls only.
 * - Tags: each NEW image is shown once to Claude Haiku as a 640px thumbnail (about a tenth of a cent) and
 *   gets people / setting / shot / products / colors / a one-line description. The thumbnail is kept in R2
 *   (assets/<act>/<file id>.jpg) so the library loads fast and never re-asks Drive.
 * - Runs: hourly, one brand at a time (stalest first), within the subrequest budget; or Sync now.
 * Folders whose name says agreement / contract / invoice / legal / archive / not for use are skipped.
 * Drive shortcuts are followed (2026-10-27): a shortcut to a shared folder walks that folder.
 */
import { googleToken } from './asana-brand.js';
import { storagePrefix, connGet } from './brands.js';

let F = fetch;
export function useFetch(f) { F = f; }
const safeJson = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };
const AS = env => env.GOOGLE_AS || 'cole@go-mobius-digital.com';
const SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
/* 2026-10-27: also skip what a client parks as not-for-use ("06 - Archive", "05-needs edited", "NOT for USE"),
   so Studio never picks from it. */
const SKIP = /agreement|contract|invoice|legal|finance|billing|archive|needs edit|not for use|do not use|don'?t use/i;
const TAG_MODEL = 'claude-haiku-4-5-20251001';
const FOLDER = 'application/vnd.google-apps.folder', SHORTCUT = 'application/vnd.google-apps.shortcut';
let tabled = false;

async function ensure(env) {
  if (tabled) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_asset (act_id TEXT NOT NULL, file_id TEXT NOT NULL, name TEXT, mime TEXT, folder TEXT, path TEXT, modified TEXT,
    w INTEGER, h INTEGER, thumb_src TEXT, thumb_key TEXT, status TEXT DEFAULT 'new', people INTEGER, setting TEXT, shot TEXT, products TEXT, colors TEXT, descr TEXT, tags_json TEXT,
    tagged_at TEXT, seen_at TEXT, PRIMARY KEY (act_id, file_id))`).run();
  await env.DB.prepare(`CREATE INDEX IF NOT EXISTS p_asset_status ON p_asset (act_id, status)`).run().catch(() => {});
  /* 2026-10-08: Studio's Dress step writes LOOKS into the same table (source 'locus', kind 'look'), so the
     library shows them beside the Drive photos. The profit worker runs the same guarded ALTERs (studio.js
     ensureLooks); a column that already exists just throws and is skipped. */
  for (const c of ['source TEXT', 'kind TEXT', 'cost REAL', 'look_json TEXT']) await env.DB.prepare(`ALTER TABLE p_asset ADD COLUMN ${c}`).run().catch(() => {});
  tabled = true;
}
const folderId = u => (/folders\/([\w-]{10,})/.exec(String(u || '')) || /^([\w-]{20,})$/.exec(String(u || '').trim()) || [])[1] || null;
/* 2026-10-08: an Air share link (app.air.inc/a/<code>) is a library source too. Grunk keeps every collection
   in Air; public share links answer Air's own share API with no login. */
const airCode = u => (/air\.inc\/a\/(\w{6,})/.exec(String(u || '')) || [])[1] || null;

export async function sourcesFor(env, act) {
  /* The brand's Drive folder is its `drive` connection (brands.js phase 5); extra library folders stay in p_br_doc 'assets'. */
  const drive = await connGet(env, act, 'drive').catch(() => null);
  const row = await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'assets'`).bind(act).first().catch(() => null);
  const doc = safeJson(row?.data_json, {}) || {}, folders = doc.folders || [];
  /* `drive: false` = the brand's Drive folder is not its photo library (Lucky and Grunk keep their real photos in Air;
     their Drive is old ads and inspiration). The next sync then marks every Drive row gone. */
  const ids = [doc.drive === false ? null : folderId(drive?.external_id), ...folders.map(folderId)].filter(Boolean);
  return [...new Set(ids)];
}
export async function airSourcesFor(env, act) {
  const row = await env.DB.prepare(`SELECT data_json FROM p_br_doc WHERE act_id = ?1 AND line_id = '' AND key = 'assets'`).bind(act).first().catch(() => null);
  return [...new Set(((safeJson(row?.data_json, {}) || {}).folders || []).map(airCode).filter(Boolean))];
}

async function air(code, path, body) {
  const res = await F(`https://api.air.inc/shorturl/${code}${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://app.air.inc' }, body: JSON.stringify(body) } : { headers: { origin: 'https://app.air.inc' } });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Air ${res.status}`);
  return j;
}
/** Walk one Air share (boards inside boards), upserting every photo as source 'air'. The file_id is
 *  'air-<clip id>'; thumb_src is Air's resizable image URL, and the 1600px URL rides in look_json. */
async function syncAir(env, act, code, now, cap) {
  const root = (await air(code, '')).data;
  if (!root?.id) throw new Error('That Air link is not a shared board.');
  const queue = [{ id: root.id, path: root.title || 'Air' }]; let boards = 0, files = 0;
  while (queue.length && boards < 200 && files < cap) {
    const b = queue.shift(); boards++;
    let cur = null;
    do {
      const j = await air(code, `/boards/${b.id}`, { ancestorCutoff: b.id, numThumbnails: 1, sortBy: 'custom', view: b.id, includeAncestors: true, libraryBoards: 'ALL', limit: 30, cursor: cur });
      for (const x of j.data || []) queue.push({ id: x.id, path: b.path + ' / ' + (x.title || '') });
      cur = j.pagination?.hasMore ? j.pagination.cursor : null;
    } while (cur);
    cur = null;
    do {
      const j = await air(code, '/clips/search', { limit: 72, type: 'all', cursor: cur, withOpenDiscussionStatus: true, filters: { board: { is: b.id } }, boardId: b.id, sortField: { direction: 'desc', name: 'dateModified' } });
      const batch = [];
      for (const c of j.data?.clips || []) {
        if (c.type !== 'photo' || !c.assets?.image) continue;
        files++;
        batch.push(env.DB.prepare(`INSERT INTO p_asset (act_id, file_id, name, mime, folder, path, modified, w, h, thumb_src, status, seen_at, source, kind, look_json) VALUES (?1, ?2, ?3, 'image/jpeg', ?4, ?5, ?6, ?7, ?8, ?9, 'new', ?10, 'air', 'photo', ?11)
          ON CONFLICT(act_id, file_id) DO UPDATE SET name = excluded.name, path = excluded.path, thumb_src = excluded.thumb_src, seen_at = excluded.seen_at, look_json = excluded.look_json,
          status = CASE WHEN p_asset.modified IS NOT excluded.modified OR p_asset.status = 'gone' THEN 'new' ELSE p_asset.status END, modified = excluded.modified`)
          .bind(act, 'air-' + c.id, c.importedName || c.displayName || 'Air photo', `air:${code}`, b.path, c.updatedAt || c.createdAt, c.width || null, c.height || null,
            `${c.assets.image}?w=640&fm=jpg&auto=compress`, now, JSON.stringify({ url: `${c.assets.image}?w=1600&fm=jpg&q=85`, air: code })));
      }
      for (let i = 0; i < batch.length; i += 50) await env.DB.batch(batch.slice(i, i + 50));
      cur = j.pagination?.hasMore ? j.pagination.cursor : null;
    } while (cur);
  }
  return { boards, files, complete: !queue.length };
}

async function drive(env, path) {
  const tok = await googleToken(env, AS(env), SCOPE);
  const res = await F(`https://www.googleapis.com/drive/v3/${path}`, { headers: { Authorization: `Bearer ${tok}` } });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error?.message || `Drive ${res.status}`);
  return j;
}

/** Walk the folders, upsert every image; changed files go back to 'new'. Returns counts. */
export async function syncAssets(env, act, { maxFolders = 500, maxFiles = 10000 } = {}) {
  await ensure(env);
  const roots = await sourcesFor(env, act), airs = await airSourcesFor(env, act);
  if (!roots.length && !airs.length) return { act, error: 'No Drive folder for this brand: Brand settings > Integrations > Google Drive folder.' };
  const queue = roots.map(id => ({ id, path: '' })), seen = new Set(); let folders = 0, files = 0, fresh = 0;
  const now = new Date().toISOString();
  while (queue.length && folders < maxFolders && files < maxFiles) {
    const f = queue.shift(); if (seen.has(f.id)) continue; seen.add(f.id); folders++;
    let token = '';
    do {
      const q = encodeURIComponent(`'${f.id}' in parents and trashed = false`);
      const j = await drive(env, `files?q=${q}&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=nextPageToken,files(id,name,mimeType,modifiedTime,thumbnailLink,imageMediaMetadata(width,height),shortcutDetails(targetId,targetMimeType))${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`);
      const batch = [];
      for (let x of j.files || []) {
        /* 2026-10-27: a Drive SHORTCUT ("Add shortcut to Drive" on a folder a client shared) used to be dropped: it is
           neither a folder nor an image. Follow it: a folder target joins the walk under the shortcut's name, an image
           target is read once for its own metadata and indexed under the target's id (so the same photo reached two
           ways is one row). */
        if (x.mimeType === SHORTCUT) {
          const t = x.shortcutDetails || {};
          if (!t.targetId) continue;
          if (t.targetMimeType === FOLDER) { if (!SKIP.test(x.name)) queue.push({ id: t.targetId, path: (f.path ? f.path + ' / ' : '') + x.name }); continue; }
          if (!/^image\//.test(t.targetMimeType || '')) continue;
          x = await drive(env, `files/${t.targetId}?supportsAllDrives=true&fields=id,name,mimeType,modifiedTime,thumbnailLink,imageMediaMetadata(width,height)`).catch(() => null);
          if (!x?.id) continue;
        }
        if (x.mimeType === FOLDER) { if (!SKIP.test(x.name)) queue.push({ id: x.id, path: (f.path ? f.path + ' / ' : '') + x.name }); continue; }
        if (!/^image\//.test(x.mimeType || '')) continue;
        files++;
        batch.push(env.DB.prepare(`INSERT INTO p_asset (act_id, file_id, name, mime, folder, path, modified, w, h, thumb_src, status, seen_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'new', ?11)
          ON CONFLICT(act_id, file_id) DO UPDATE SET name = excluded.name, path = excluded.path, thumb_src = excluded.thumb_src, seen_at = excluded.seen_at,
          status = CASE WHEN p_asset.modified IS NOT excluded.modified THEN 'new' ELSE p_asset.status END, modified = excluded.modified`)
          .bind(act, x.id, x.name, x.mimeType, f.id, f.path, x.modifiedTime, x.imageMediaMetadata?.width || null, x.imageMediaMetadata?.height || null, x.thumbnailLink || null, now));
      }
      for (let i = 0; i < batch.length; i += 50) await env.DB.batch(batch.slice(i, i + 50));
      token = j.nextPageToken || '';
    } while (token);
  }
  /* Files that disappeared from Drive (deleted or moved out) stop showing; nothing is deleted from Drive. */
  let complete = !queue.length;   // only a full walk may decide a file is gone
  if (complete) await env.DB.prepare(`UPDATE p_asset SET status = 'gone' WHERE act_id = ?1 AND (seen_at IS NULL OR seen_at < ?2) AND status != 'gone' AND COALESCE(source, 'drive') = 'drive'`).bind(act, now).run();
  let airOk = true;
  for (const code of airs) {
    const r = await syncAir(env, act, code, now, maxFiles).catch(e => ({ error: e.message }));
    if (r.error || !r.complete) airOk = false;
    folders += r.boards || 0; files += r.files || 0;
  }
  if (airs.length && airOk) await env.DB.prepare(`UPDATE p_asset SET status = 'gone' WHERE act_id = ?1 AND (seen_at IS NULL OR seen_at < ?2) AND status != 'gone' AND source = 'air'`).bind(act, now).run();
  complete = complete && airOk;
  fresh = (await env.DB.prepare(`SELECT COUNT(*) n FROM p_asset WHERE act_id = ?1 AND status = 'new'`).bind(act).first())?.n || 0;
  await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(`assetsSyncAt:${act}`, now).run().catch(() => {});
  return { act, folders, files, to_tag: fresh, complete };
}

const TAG_SYSTEM = `You tag product and lifestyle photos for an ad agency's photo library. Answer ONLY with JSON:
{"people": <number of people visible, 0 if none>, "setting": "white background" | "studio" | "lifestyle indoor" | "lifestyle outdoor" | "golf course" | "flat lay" | "graphic" | "other",
 "shot": "close-up" | "product detail" | "half body" | "full body" | "group" | "scene", "products": [short names of the brand's products you can see, from the list if one matches],
 "wearing": [clothing or accessories a person wears, e.g. "polo", "hat", "glove"], "colors": [up to 3 main colors], "description": "one plain sentence a designer would search for"}`;

/** Tag up to `limit` new images for a brand: thumbnail to R2, then one small vision call each. */
export async function tagAssets(env, act, limit = 25) {
  await ensure(env);
  if (!env.ANTHROPIC_API_KEY) return { error: 'ANTHROPIC_API_KEY not set' };
  const brand = await env.DB.prepare(`SELECT name FROM brand_accounts WHERE act_id = ?1`).bind(act).first().catch(() => null);
  const pt = safeJson((await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(`productTitles:${act}`).first().catch(() => null))?.value, {}) || {};
  const products = [...new Set(Object.values(pt.titles || pt).filter(x => typeof x === 'string'))].slice(0, 60);
  const { results } = await env.DB.prepare(`SELECT file_id, name, thumb_src FROM p_asset WHERE act_id = ?1 AND status = 'new' ORDER BY modified DESC LIMIT ?2`).bind(act, limit).all();
  const folder = await storagePrefix(env, act);   // R2 files stay under the brand's old folder
  let done = 0, failed = 0, inTok = 0, outTok = 0;
  const tok = await googleToken(env, AS(env), SCOPE);
  for (const r of results || []) {
    try {
      let src = r.thumb_src;
      if (!src) { const m = await drive(env, `files/${r.file_id}?fields=thumbnailLink&supportsAllDrives=true`); src = m.thumbnailLink; }
      if (!src) throw new Error('no thumbnail');
      const isAir = String(r.file_id).startsWith('air-');   // Air's image host: never send it the Google token
      const img = await F(isAir ? src : src.replace(/=s\d+$/, '=s640'), isAir ? {} : { headers: { Authorization: `Bearer ${tok}` } });
      if (!img.ok) throw new Error(`thumbnail ${img.status}`);
      const buf = await img.arrayBuffer();
      const key = `assets/${folder}/${r.file_id}.jpg`;
      if (env.MEDIA) await env.MEDIA.put(key, buf, { httpMetadata: { contentType: img.headers.get('content-type') || 'image/jpeg' } });
      let b64 = ''; const u8 = new Uint8Array(buf); for (let i = 0; i < u8.length; i += 0x8000) b64 += String.fromCharCode(...u8.subarray(i, i + 0x8000)); b64 = btoa(b64);
      const res = await F('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model: TAG_MODEL, max_tokens: 400, system: TAG_SYSTEM, messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: (img.headers.get('content-type') || 'image/jpeg').split(';')[0], data: b64 } },
          { type: 'text', text: `Brand: ${brand?.name || ''}. File name: ${r.name}.${products.length ? ` The brand's products: ${products.join('; ')}.` : ''}` }] }] }) });
      const j = await res.json(); if (!res.ok) throw new Error(j.error?.message || `Claude ${res.status}`);
      inTok += j.usage?.input_tokens || 0; outTok += j.usage?.output_tokens || 0;
      const txt = (j.content || []).map(c => c.text || '').join(''); const t = safeJson((txt.match(/\{[\s\S]*\}/) || [])[0], null);
      if (!t) throw new Error('no tags');
      await env.DB.prepare(`UPDATE p_asset SET status = 'tagged', thumb_key = ?3, people = ?4, setting = ?5, shot = ?6, products = ?7, colors = ?8, descr = ?9, tags_json = ?10, tagged_at = ?11 WHERE act_id = ?1 AND file_id = ?2`)
        .bind(act, r.file_id, key, +t.people || 0, String(t.setting || ''), String(t.shot || ''), (t.products || []).join(', '), (t.colors || []).join(', '), String(t.description || '').slice(0, 300), JSON.stringify(t), new Date().toISOString()).run();
      done++;
    } catch (e) {
      failed++;
      await env.DB.prepare(`UPDATE p_asset SET status = 'failed', tags_json = ?3 WHERE act_id = ?1 AND file_id = ?2`).bind(act, r.file_id, JSON.stringify({ error: String(e.message || e).slice(0, 200) })).run().catch(() => {});
    }
  }
  const cost = inTok / 1e6 * 1 + outTok / 1e6 * 5;
  return { act, tagged: done, failed, cost: Math.round(cost * 10000) / 10000 };
}

/* A finished ad sitting in the photo folder (audit 2026-12-06: Cyber Week and sale graphics showed as the newest
   "photos"): tagged as a graphic, described as an ad, or kept in a sale or ads folder. Same test as the engine's
   production/queries.js AD_SQL; keep the two identical. */
const DESC = `lower(COALESCE(descr,''))`, WHERE_AT = `lower(COALESCE(path,'') || ' ' || COALESCE(name,''))`;
export const AD_SQL = `(COALESCE(setting,'') = 'graphic'
  OR instr(${DESC}, 'advertis') > 0 OR instr(${DESC}, 'promotional') > 0 OR instr(${DESC}, 'text overlay') > 0
  OR instr(${DESC}, 'headline') > 0 OR instr(${DESC}, '% off') > 0 OR instr(${DESC}, 'sale graphic') > 0
  OR instr(${WHERE_AT}, 'black friday') > 0 OR instr(${WHERE_AT}, 'cyber') > 0 OR instr(${WHERE_AT}, 'bfcm') > 0
  OR instr(${WHERE_AT}, '/ads/') > 0 OR instr(${WHERE_AT}, 'final ad') > 0 OR instr(${WHERE_AT}, 'statics') > 0)`;

/** Search the library. Words match the description, name, products, clothing, setting and colors.
    kind=photos leaves finished ads out, kind=ads keeps only them; offset pages. */
export async function listAssets(env, act, p = {}) {
  await ensure(env);
  const where = [`act_id = ?1`, `status IN ('tagged', 'new')`], args = [act];
  const add = (sql, v) => { args.push(v); where.push(sql.replace('?', `?${args.length}`)); };
  if (p.people === 'yes') where.push('people > 0'); if (p.people === 'no') where.push('people = 0');
  if (p.setting) add('setting = ?', p.setting);
  if (p.source === 'locus') where.push(`source = 'locus'`);
  if (p.kind === 'photos') where.push(`NOT ${AD_SQL}`); if (p.kind === 'ads') where.push(AD_SQL);
  for (const w of String(p.q || '').toLowerCase().split(/\s+/).filter(x => x.length > 1).slice(0, 6)) add(`lower(COALESCE(descr,'') || ' ' || COALESCE(name,'') || ' ' || COALESCE(products,'') || ' ' || COALESCE(tags_json,'') || ' ' || COALESCE(path,'')) LIKE ?`, `%${w}%`);
  const lim = Math.min(+p.limit || 120, 400), off = Math.max(0, Math.floor(+p.offset || 0));
  const { results } = await env.DB.prepare(`SELECT file_id, name, path, w, h, status, people, setting, shot, products, colors, descr, thumb_key, modified, source, kind, cost, look_json FROM p_asset WHERE ${where.join(' AND ')} ORDER BY modified DESC, file_id LIMIT ${lim} OFFSET ${off}`).bind(...args).all();
  const counts = await env.DB.prepare(`SELECT status, COUNT(*) n FROM p_asset WHERE act_id = ?1 GROUP BY status`).bind(act).all();
  /* the setting chips count what the grid would show: under photos, finished ads are left out of them too */
  const kindSql = p.kind === 'photos' ? ` AND NOT ${AD_SQL}` : p.kind === 'ads' ? ` AND ${AD_SQL}` : '';
  const settings = await env.DB.prepare(`SELECT setting, COUNT(*) n FROM p_asset WHERE act_id = ?1 AND status = 'tagged'${kindSql} GROUP BY setting ORDER BY n DESC`).bind(act).all();
  const looks = (await env.DB.prepare(`SELECT COUNT(*) n FROM p_asset WHERE act_id = ?1 AND source = 'locus' AND status = 'tagged'`).bind(act).first().catch(() => null))?.n || 0;
  const ads = (await env.DB.prepare(`SELECT COUNT(*) n FROM p_asset WHERE act_id = ?1 AND status IN ('tagged', 'new') AND ${AD_SQL}`).bind(act).first().catch(() => null))?.n || 0;
  const at = (await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(`assetsSyncAt:${act}`).first().catch(() => null))?.value || null;
  return { act, items: (results || []).map(r => ({ ...r, look: r.look_json ? safeJson(r.look_json, null) : null, look_json: undefined })), looks, ads, counts: Object.fromEntries((counts.results || []).map(r => [r.status, r.n])), settings: settings.results || [], synced_at: at, sources: await sourcesFor(env, act) };
}

/** One library image at Studio size, for the browser to shrink and upload like a file it picked (2026-10-08).
 *  Drive photos come through Drive's own thumbnail service at 1600px: always a JPEG or PNG the browser can
 *  draw (a camera RAW, HEIC or a 40MB original never reaches the Worker), and the browser takes it to 1568px.
 *  A look (made by Locus) is already ours in R2. */
export async function assetFile(env, act, id) {
  await ensure(env);
  const row = await env.DB.prepare(`SELECT file_id, name, mime, thumb_key, source FROM p_asset WHERE act_id = ?1 AND file_id = ?2`).bind(act, id).first();
  if (!row) throw new Error('That image is not in this brand’s library.');
  if (row.source === 'locus') {
    const obj = row.thumb_key && env.MEDIA ? await env.MEDIA.get(row.thumb_key) : null;
    if (!obj) throw new Error('That look is missing from storage.');
    return { buf: await obj.arrayBuffer(), type: obj.httpMetadata?.contentType || 'image/jpeg', name: row.name };
  }
  if (row.source === 'air') {
    const u = (safeJson((await env.DB.prepare(`SELECT look_json FROM p_asset WHERE act_id = ?1 AND file_id = ?2`).bind(act, id).first())?.look_json, {}) || {}).url;
    const r = u ? await F(u) : null;
    if (!r?.ok) throw new Error('Air did not send that photo. Try again in a minute.');
    return { buf: await r.arrayBuffer(), type: (r.headers.get('content-type') || 'image/jpeg').split(';')[0], name: row.name };
  }
  const m = await drive(env, `files/${row.file_id}?fields=thumbnailLink,mimeType,size&supportsAllDrives=true`);
  const tok = await googleToken(env, AS(env), SCOPE);
  if (m.thumbnailLink) {
    const r = await F(m.thumbnailLink.replace(/=s\d+$/, '=s1600'), { headers: { Authorization: `Bearer ${tok}` } });
    if (r.ok) return { buf: await r.arrayBuffer(), type: (r.headers.get('content-type') || 'image/jpeg').split(';')[0], name: row.name };
  }
  /* No thumbnail (rare: a file Drive has not processed yet): the original, if it is a web image and not huge. */
  if (!/^image\/(jpeg|png|webp)$/.test(m.mimeType || '') || +m.size > 25e6) throw new Error('Drive has no preview of that image yet. Try again in a few minutes.');
  const r = await F(`https://www.googleapis.com/drive/v3/files/${row.file_id}?alt=media&supportsAllDrives=true`, { headers: { Authorization: `Bearer ${tok}` } });
  if (!r.ok) throw new Error(`Drive ${r.status}`);
  return { buf: await r.arrayBuffer(), type: m.mimeType, name: row.name };
}

/** Take a look (made by Locus) out of the library. Drive photos are never touched here. */
export async function removeLook(env, act, id) {
  await ensure(env);
  const r = await env.DB.prepare(`UPDATE p_asset SET status = 'gone' WHERE act_id = ?1 AND file_id = ?2 AND source = 'locus'`).bind(act, id).run();
  return { ok: !!r.meta?.changes };
}

/** Hourly, LAST in the hour (2026-10-28): whatever subrequest budget the other jobs left goes to the brand with the
 *  most untagged images, 25 at a time, up to `max` an hour. Before this, a brand with a 3,000-image library (Dartee
 *  after "Cole x dartee" was added) got 20 tags every eighth hour from assetsTick and would have taken months. */
export async function tagBacklog(env, canAfford = () => true, { batch = 25, max = 300 } = {}) {
  await ensure(env);
  let tagged = 0, failed = 0, rounds = 0; const brands = {};
  while (tagged + failed < max && canAfford()) {
    const top = await env.DB.prepare(`SELECT p.act_id, COUNT(*) n FROM p_asset p JOIN brand_accounts b ON b.act_id = p.act_id AND b.active = 1
      WHERE p.status = 'new' GROUP BY p.act_id ORDER BY n DESC LIMIT 1`).first().catch(() => null);
    if (!top?.n) break;
    const r = await tagAssets(env, top.act_id, Math.min(batch, max - tagged - failed)).catch(e => ({ error: e.message }));
    rounds++;
    if (r.error) return { tagged, failed, rounds, brands, error: r.error };
    if (!(r.tagged + r.failed)) break;   // nothing moved: do not spin
    tagged += r.tagged; failed += r.failed; brands[top.act_id] = (brands[top.act_id] || 0) + r.tagged;
  }
  return { tagged, failed, rounds, brands };
}

/** Hourly: the stalest brand (by last sync) gets a sync and a small tagging batch. */
export async function assetsTick(env, canAfford = () => true) {
  await ensure(env);
  /* Only brands with somewhere to read from (a Drive connection or extra library folders): a brand with
     neither, like a new one, was picked every hour and logged "No Drive folder" as an error. The Golf
     Sock is skipped by name (it is paused; the old act_id test never matched). */
  const { results } = await env.DB.prepare(`SELECT a.act_id, a.name, s.value at FROM brand_accounts a LEFT JOIN settings s ON s.key = 'assetsSyncAt:' || a.act_id
     WHERE a.active = 1 AND a.name NOT LIKE '%golf sock%'
       AND (EXISTS (SELECT 1 FROM connections c WHERE c.brand_id = a.act_id AND c.kind = 'drive')
         OR EXISTS (SELECT 1 FROM p_br_doc d WHERE d.act_id = a.act_id AND d.line_id = '' AND d.key = 'assets'))
     ORDER BY COALESCE(s.value, '') ASC LIMIT 1`).all();
  const a = results?.[0]; if (!a || !canAfford()) return { skipped: true };
  const s = await syncAssets(env, a.act_id).catch(e => ({ act: a.act_id, error: e.message }));
  const t = canAfford() ? await tagAssets(env, a.act_id, 20).catch(e => ({ error: e.message })) : null;
  return { sync: s, tag: t };
}
