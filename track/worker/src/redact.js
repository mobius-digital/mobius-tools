/**
 * The 15-minute cron of locus-track (own tracking PR 2; PR 3 adds the order join here).
 *   1. Privacy deletions. The profit worker answers Shopify's customers/redact and shop/redact webhooks and leaves one
 *      row per request in lc_redact_queue (shared D1). Here:
 *        customer  the visitor ids linked to that customer (lc_id_link customer_id, and events that carry one of
 *                  their order ids) lose every event, session and id link. Raw R2 files are not rewritten: every raw
 *                  file is deleted after 30 days by expireRaw below (the bucket's lifecycle rule is a second lock).
 *        shop      every row of the shop in all three tables and every raw R2 file under raw/<shop>/. A big shop can
 *                  take more than one run; the request is marked done only when nothing is left.
 *      Every delete names the shop, so another store's rows are never touched.
 *   2. Status: last_event_at and events_24h per shop into p_lc_shop, so profit can show it without reading PX.
 *   3. Once a day (the 08:00 UTC run): page_viewed rows older than 90 days go, and raw R2 days older than 30 days go
 *      (expireRaw: this is what keeps the 30-day promise in the privacy policy and the DPA even if the lifecycle rule
 *      was never set). PR 3 to 5 can therefore replay at most 30 days of raw events.
 */
import { ensureTrack } from './store.js';

const CHUNK = 50;
const parseIds = v => { try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a.map(String).filter(x => /^\d{1,20}$/.test(x)) : []; } catch { return []; } };

async function inChunks(list, fn) { for (let i = 0; i < list.length; i += CHUNK) await fn(list.slice(i, i + CHUNK)); }
const ph = (n, from = 2) => Array.from({ length: n }, (_, i) => `?${i + from}`).join(',');

/** Every row of these visitors in this shop. */
export async function deleteVisitors(env, shop, vids) {
  let n = 0;
  await inChunks(vids, async part => {
    const p = ph(part.length);
    const r = await env.PX.batch([
      env.PX.prepare(`DELETE FROM lc_event WHERE shop = ?1 AND (vid IN (${p}) OR sid IN (SELECT sid FROM lc_session WHERE shop = ?1 AND vid IN (${p})))`).bind(shop, ...part),
      env.PX.prepare(`DELETE FROM lc_session WHERE shop = ?1 AND vid IN (${p})`).bind(shop, ...part),
      env.PX.prepare(`DELETE FROM lc_id_link WHERE shop = ?1 AND vid IN (${p})`).bind(shop, ...part),
    ]);
    n += r.reduce((s, x) => s + (x.meta?.changes || 0), 0);
  });
  return n;
}

/** customers/redact: the customer's visitors, by customer id and by their order ids. */
export async function redactCustomer(env, row) {
  const shop = row.shop, cid = /^\d{1,20}$/.test(String(row.customer_id || '')) ? String(row.customer_id) : null;
  const orders = parseIds(row.order_ids);
  const vids = new Set();
  /* Every event that carries a customer id also writes an lc_id_link row (store.js), so the link table alone finds
     them; lc_event has no customer index and is not scanned. */
  if (cid) {
    for (const r of (await env.PX.prepare(`SELECT DISTINCT vid FROM lc_id_link WHERE shop = ?1 AND key_type = 'customer_id' AND key_value = ?2`).bind(shop, cid).all()).results) vids.add(r.vid);
  }
  await inChunks(orders, async part => {
    for (const r of (await env.PX.prepare(`SELECT DISTINCT vid FROM lc_event WHERE shop = ?1 AND order_id IN (${ph(part.length)})`).bind(shop, ...part).all()).results) vids.add(r.vid);
  });
  return { vids: vids.size, rows: await deleteVisitors(env, shop, [...vids]) };
}

/** shop/redact: everything for the shop. Returns { done } (false = R2 still has files; the next run goes on). */
export async function redactShop(env, row, { maxPages = 5 } = {}) {
  const shop = row.shop;
  await env.PX.batch(['lc_event', 'lc_session', 'lc_id_link', 'lc_join_retry'].map(t => env.PX.prepare(`DELETE FROM ${t} WHERE shop = ?1`).bind(shop)));
  if (!env.RAW || !shop) return { done: true };
  /* Each page is listed from the start again: what was listed is deleted, so no cursor is needed (and none can skip). */
  for (let i = 0; i < maxPages; i++) {
    const l = await env.RAW.list({ prefix: `raw/${shop}/`, limit: 1000 });
    const keys = l.objects.map(o => o.key);
    if (keys.length) await env.RAW.delete(keys);
    if (!l.truncated) return { done: true };
  }
  return { done: false };
}

/** Work through waiting deletion requests, oldest first. */
export async function drainRedactions(env, limit = 20) {
  const { results } = await env.DB.prepare(`SELECT id, shop, kind, customer_id, order_ids FROM lc_redact_queue WHERE done_at IS NULL ORDER BY id LIMIT ?1`).bind(limit).all();
  const out = [];
  for (const row of results) {
    /* One request that throws must not block the ones behind it: log it, leave it open, go on. */
    try {
      let done = true;
      if (row.kind === 'shop') done = (await redactShop(env, row)).done;
      else if (row.kind === 'customer') await redactCustomer(env, row);
      if (done) await env.DB.prepare(`UPDATE lc_redact_queue SET done_at = datetime('now') WHERE id = ?1`).bind(row.id).run();
      out.push({ id: row.id, kind: row.kind, done });
    } catch (e) {
      console.error('redact request failed', row.id, e?.message || e);
      out.push({ id: row.id, kind: row.kind, done: false, error: true });
    }
  }
  return out;
}

/** Delete every raw R2 day folder (raw/<shop>/<YYYY-MM-DD>/) older than `days`. At most `maxPages` deletes of up to
 *  1,000 files per run (200,000 files, above a busy weekend day); the rest goes on the next day. */
export async function expireRaw(env, now = new Date(), { days = 30, maxPages = 200 } = {}) {
  if (!env.RAW) return { days: 0, files: 0 };
  const cutoff = new Date(now.getTime() - days * 864e5).toISOString().slice(0, 10);
  let pages = 0, files = 0, folders = 0;
  const shops = (await env.RAW.list({ prefix: 'raw/', delimiter: '/' })).delimitedPrefixes || [];
  for (const shopPrefix of shops) {
    const dayPrefixes = (await env.RAW.list({ prefix: shopPrefix, delimiter: '/' })).delimitedPrefixes || [];
    for (const dp of dayPrefixes) {
      const day = dp.slice(shopPrefix.length, -1);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day >= cutoff) continue;
      folders++;
      for (;;) {
        if (pages >= maxPages) return { days: folders, files, more: true };
        const l = await env.RAW.list({ prefix: dp, limit: 1000 });
        const keys = l.objects.map(o => o.key);
        if (keys.length) { await env.RAW.delete(keys); files += keys.length; }
        pages++;
        if (!l.truncated) break;
      }
    }
  }
  return { days: folders, files };
}

/** last_event_at and events_24h for every shop with a pixel row. */
export async function writeStatus(env) {
  const { results: shops } = await env.DB.prepare(`SELECT shop FROM p_lc_shop`).all();
  for (const { shop } of shops) {
    /* Two small reads on the (shop, received_at) index instead of one scan of the shop's whole history. */
    const last = await env.PX.prepare(`SELECT MAX(received_at) AS last FROM lc_event WHERE shop = ?1`).bind(shop).first();
    const day = await env.PX.prepare(`SELECT COUNT(*) AS n FROM lc_event WHERE shop = ?1 AND received_at >= datetime('now', '-1 day')`).bind(shop).first();
    await env.DB.prepare(`UPDATE p_lc_shop SET last_event_at = ?2, events_24h = ?3 WHERE shop = ?1`).bind(shop, last?.last ?? null, day?.n ?? 0).run();
  }
  return shops.length;
}

/** page_viewed rows older than 90 days, shop by shop on the (shop, received_at) index, a slice at a time so one run
 *  stays small. Shops come from p_lc_shop in the shared DB (review R2-4: SELECT DISTINCT shop FROM lc_session walked the
 *  whole session index every day). Every pixel row counts, turned off or not (an uninstall keeps the row). A shop whose
 *  row is gone went through shop/redact, whose queued deletion takes every visitor row of that shop. */
export async function purgeOld(env, rounds = 10) {
  let n = 0;
  const { results: shops } = await env.DB.prepare(`SELECT shop FROM p_lc_shop ORDER BY shop`).all();
  for (const { shop } of shops) {
    for (let i = 0; i < rounds; i++) {
      const r = await env.PX.prepare(`DELETE FROM lc_event WHERE rowid IN (SELECT rowid FROM lc_event WHERE shop = ?1 AND received_at < datetime('now', '-90 days') AND name = 'page_viewed' LIMIT 5000)`).bind(shop).run();
      const c = r.meta?.changes || 0; n += c;
      if (c < 5000) break;
    }
  }
  return n;
}

export async function cronTick(env, now = new Date()) {
  await ensureTrack(env);
  const out = {};
  try { out.redact = await drainRedactions(env); } catch (e) { console.error('redact', e?.message || e); }
  try { out.status = await writeStatus(env); } catch (e) { console.error('status', e?.message || e); }
  if (now.getUTCHours() === 8 && now.getUTCMinutes() < 15) {
    try { out.purged = await purgeOld(env); } catch (e) { console.error('purge', e?.message || e); }
    try { out.raw = await expireRaw(env, now); } catch (e) { console.error('raw expiry', e?.message || e); }
  }
  return out;
}
