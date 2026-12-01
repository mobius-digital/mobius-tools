/**
 * LOCUS-TRACK (own tracking PR 2, 2026-12-01). The public events intake for the Locus web pixel
 * (profit/extensions/locus-pixel). Shopper browsers post here from any IP, so this worker holds NO Shopify, Meta or
 * Slack secret and has no logged-in route. The team reads what it stores through the profit worker, from the shared D1.
 *
 *   POST /e        one event. Body cap 8 KB. Unknown or disabled ingest key, a bot, or a bad body: 204 and nothing
 *                  stored. Stamps received_at, country (request.cf) and device (phone/tablet/desktop from the user
 *                  agent), then enqueues. NEVER stores the IP or the user agent string.
 *   OPTIONS /e     for browsers that preflight anyway.
 *   GET /health    { ok, queue }.
 *   queue()        one gzip NDJSON object per shop in R2, then one PX.batch of upserts (store.js). Any failure retries
 *                  the whole batch; every D1 write is idempotent. A retried batch can leave its raw lines in R2 twice:
 *                  anything that re-reads raw keys on (shop, id).
 *   scheduled()    every 15 minutes: privacy deletions (lc_redact_queue), status into p_lc_shop, the daily purge
 *                  (redact.js), then the order join of recent orders (join.js, own tracking PR 3). Daily at 11:15 UTC
 *                  (DAILY_CRON): the order join of the last 35 days. Each join is followed by the lc: attribution
 *                  models over the same days (models.js, own tracking PR 4). Daily at 11:30 UTC (COMPARE_CRON), on its
 *                  own budget: the side by side (compare.js, own tracking PR 5), lc_coverage for 35 days and the gate
 *                  summary lcGate:<brand>.
 */
import { keepOnly } from './tags.js';
import { writeBatch } from './store.js';
import { cronTick } from './redact.js';
import { joinTick } from './join.js';
import { modelsTick } from './models.js';
import { compareTick } from './compare.js';

/* Must match the second and third lines of [triggers] crons in wrangler.toml. */
export const DAILY_CRON = '15 11 * * *';
export const COMPARE_CRON = '30 11 * * *';
/** One cron run. The order join runs after the deletions, so a redacted visitor is never joined again, and the lc: models
    (models.js) run after the join, so they read the touches it just wrote. The side by side (compare.js) has its own
    cron line 15 minutes later, so a long join can never starve it. */
export async function runCron(env, cron, nowMs = Date.now()) {
  if (cron === COMPARE_CRON) return { compare: await compareTick(env, { now: nowMs }) };
  if (cron === DAILY_CRON) {
    const out = { join: await joinTick(env, { mode: 'daily', now: nowMs }) };
    out.models = await modelsTick(env, { mode: 'daily', now: nowMs, joined: out.join });
    return out;
  }
  const out = await cronTick(env, new Date(nowMs));
  try { out.join = await joinTick(env, { mode: 'recent', now: nowMs }); } catch (e) { console.error('join', e?.message || e); }
  try { out.models = await modelsTick(env, { mode: 'recent', now: nowMs, joined: out.join || [] }); } catch (e) { console.error('models', e?.message || e); }
  return out;
}

export const MAX_BODY = 8 * 1024;
const NAMES = new Set(['page_viewed', 'product_viewed', 'collection_viewed', 'search_submitted', 'product_added_to_cart', 'cart_viewed',
  'checkout_started', 'checkout_contact_info_submitted', 'checkout_shipping_info_submitted', 'payment_info_submitted', 'checkout_completed']);
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400' };
const none = () => new Response(null, { status: 204, headers: CORS });
export const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|preview|facebookexternalhit|bingpreview|python-requests|curl\/|wget|httpclient|phantomjs|selenium|puppeteer|playwright/i;

/** phone, tablet or desktop from the user agent. Only this word is kept, never the string. */
export function deviceOf(ua) {
  const s = String(ua || '');
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(s)) return 'tablet';
  if (/Mobi|iPhone|iPod|Android|Windows Phone/i.test(s)) return 'phone';
  return 'desktop';
}

/* The ingest key -> shop row, kept a minute per isolate (misses too, so a stranger's key costs one read a minute).
   A FAILED read is not kept: one D1 blip must not drop a store's events for a minute. */
const KEYS = new Map();
export const _clearKeys = () => KEYS.clear();
export async function shopForKey(env, key, now = Date.now()) {
  const hit = KEYS.get(key);
  if (hit && hit.until > now) return hit.row;
  let row;
  try { row = await env.DB.prepare(`SELECT shop, act_id, enabled, tz, email_match FROM p_lc_shop WHERE ingest_key = ?1`).bind(key).first(); }
  catch { return null; }
  if (KEYS.size > 1000) KEYS.clear();
  KEYS.set(key, { row: row || null, until: now + 60e3 });
  return row || null;
}

const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
/** The browser's SHA-256 email hash, keyed again per shop: HMAC(HASH_KEY, shop + ':' + eh). */
export async function rehash(env, shop, eh) {
  if (!env.HASH_KEY || !/^[0-9a-f]{64}$/.test(String(eh || ''))) return null;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.HASH_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(shop + ':' + eh)));
}

const str = (v, n) => (v == null || v === '' ? null : String(v).slice(0, n));
const idStr = v => (/^\d{1,20}$/.test(String(v ?? '')) ? String(v) : null);
const tokStr = v => (/^[A-Za-z0-9_-]{6,120}$/.test(String(v ?? '')) ? String(v) : null);
/** A page path as stored: no query or fragment (the browser is not trusted to have cut them), and pages that carry
 *  one-time tokens (account activate or reset, order status links) cut back to their first part. */
export function cleanPath(v) {
  const p = str(v, 300);
  if (!p) return null;
  const s = p.replace(/[?#].*$/, '') || '/';
  if (/^\/account\/(activate|reset)\//.test(s) || /^\/\d+\/orders\//.test(s)) return '/' + s.split('/')[1];
  return s;
}

/** Check and clean one payload into the queue message. null = drop. Only listed fields survive. */
export function cleanPayload(p, shop, extra) {
  if (!p || p.v !== 1 || !NAMES.has(p.n)) return null;
  const vid = str(p.vid, 64), sid = str(p.sid, 64), id = str(p.id, 100);
  if (!vid || !sid || !id || !/^[\w-]+$/.test(vid) || !/^[\w-]+$/.test(sid)) return null;
  const t = Date.parse(p.t);
  const now = Date.parse(extra.received_at.replace(' ', 'T') + 'Z');
  const at_ms = Number.isFinite(t) && Math.abs(t - now) < 7 * 864e5 ? t : now;
  const d = p.d || {}, c = p.c || {};
  const m = !!c.m;
  const q = keepOnly(p.u?.q);
  if (!m) for (const k of Object.keys(q)) if (!k.startsWith('utm_')) delete q[k];   // no marketing consent: no click ids
  const value = Number.isFinite(+d.value) && d.value !== null && d.value !== '' ? +d.value : null;
  return {
    shop: shop.shop, act_id: shop.act_id || null, tz: shop.tz || null, id, n: p.n, at_ms, vid, sid, cid: str(p.cid, 100),
    path: cleanPath(p.u?.p), q, r: str(p.r, 300) ? String(p.r).replace(/[?#].*$/, '').slice(0, 300) : null,
    c: { a: c.a ? 1 : 0, m: m ? 1 : 0, s: c.s ? 1 : 0 },
    d: { product_id: idStr(d.product_id), variant_id: idStr(d.variant_id), value, currency: str(d.currency, 3), cart_token: tokStr(d.cart_token),
      checkout_token: tokStr(d.checkout_token), order_id: idStr(d.order_id), customer_id: idStr(d.customer_id) },
    e: p.e ? 1 : 0, ...extra,
  };
}

/** The body, read only up to max bytes: past that the read stops and null comes back, with or without a
 *  content-length header, so a long body is never read whole. */
export async function readCapped(request, max = MAX_BODY) {
  if (+request.headers.get('content-length') > max || !request.body) return null;
  const reader = request.body.getReader();
  const parts = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const out = new Uint8Array(size); let at = 0;
  for (const v of parts) { out.set(v, at); at += v.byteLength; }
  return out;
}

async function ingest(request, env) {
  const buf = await readCapped(request).catch(() => null);
  if (!buf || !buf.byteLength) return none();
  let p;
  try { p = JSON.parse(new TextDecoder().decode(buf)); } catch { return none(); }
  const ua = request.headers.get('user-agent') || '';
  if (!ua || BOT_RE.test(ua)) return none();
  if (!p || typeof p.k !== 'string' || p.k.length < 16 || p.k.length > 64) return none();
  const shop = await shopForKey(env, p.k);
  if (!shop || !shop.enabled) return none();
  if (!p.c || !p.c.a) return none();   // no analytics consent: nothing, even if a browser sent it
  const received_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const msg = cleanPayload(p, shop, { received_at, country: str(request.cf?.country, 2), device: deviceOf(ua) });
  if (!msg) return none();
  if (shop.email_match && p.eh) { const h = await rehash(env, shop.shop, p.eh); if (h) msg.eh = h; }
  await env.EVENTS.send(msg);
  return none();
}

/** gzip of an NDJSON string. */
export async function gzip(text) {
  const cs = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(cs).arrayBuffer());
}

/** One queue batch: raw NDJSON per shop and hour into R2, then the D1 rows. */
export async function consume(batch, env) {
  const msgs = batch.messages.map(x => x.body).filter(Boolean);
  try {
    const groups = new Map();
    for (const m of msgs) {
      const k = `raw/${m.shop}/${m.received_at.slice(0, 10)}/${m.received_at.slice(11, 13)}`;
      (groups.get(k) || groups.set(k, []).get(k)).push(m);
    }
    for (const [prefix, list] of groups) {
      await env.RAW.put(`${prefix}/${crypto.randomUUID()}.ndjson.gz`, await gzip(list.map(m => JSON.stringify(m)).join('\n') + '\n'),
        { httpMetadata: { contentType: 'application/x-ndjson', contentEncoding: 'gzip' } });
    }
    await writeBatch(env, msgs);
    const seen = [...new Set(msgs.filter(m => m.e).map(m => m.shop))];
    /* At most one write an hour per store (a busy store sends many batches a minute). */
    for (const shop of seen) {
      await env.DB.prepare(`UPDATE p_lc_shop SET embed_seen_at = datetime('now') WHERE shop = ?1 AND (embed_seen_at IS NULL OR embed_seen_at < datetime('now', '-1 hour'))`)
        .bind(shop).run().catch(() => {});
    }
    batch.ackAll?.();
  } catch (e) {
    console.error('track queue failed', e?.message || e);
    batch.retryAll();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/e') {
      if (request.method === 'OPTIONS') return none();
      if (request.method === 'POST') {
        try { return await ingest(request, env); } catch (e) { console.error('ingest', e?.message || e); return none(); }
      }
      return new Response('Method not allowed', { status: 405, headers: CORS });
    }
    if (url.pathname === '/health') return Response.json({ ok: true, queue: env.EVENTS ? 'bound' : 'missing' }, { headers: CORS });
    return new Response('Not found', { status: 404 });
  },
  queue: consume,
  async scheduled(event, env, ctx) { ctx.waitUntil(runCron(env, event.cron, event.scheduledTime || Date.now()).catch(e => console.error('cron', e?.message || e))); },
};
