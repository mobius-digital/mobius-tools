/**
 * THE LOCUS WEB PIXEL, PER STORE (own tracking PR 2, 2026-12-01).
 *
 * The app ships a web pixel extension (profit/extensions/locus-pixel) and a theme app embed (extensions/locus-embed).
 * Neither runs on a store until that store turns it on:
 *   1. the store owner presses Turn on inside the app; App Bridge asks Shopify for the two OPTIONAL scopes
 *      write_pixels and read_customer_events (shopify.app.toml optional_scopes, shopify.scopes.request);
 *   2. pixelOn() makes the store's p_lc_shop row with a random 32-character ingest key, then calls webPixelCreate
 *      (or webPixelUpdate when the app already has a pixel there) with settings { accountID: key, endpoint, em };
 *   3. the owner opens embedLink() and switches the embed on in the theme editor.
 * pixelOff() deletes the pixel in Shopify and sets enabled = 0, so the track worker drops anything still sent.
 *
 * Mutation shapes: webPixelCreate(webPixel: WebPixelInput!), webPixelUpdate(id: ID!, webPixel: WebPixelInput!),
 * webPixelDelete(id: ID!); settings is a JSON value checked against the extension's [settings] schema.
 *   shopify.dev/docs/api/admin-graphql/latest/mutations/webPixelUpdate
 *   shopify.dev/docs/apps/build/marketing-analytics/build-web-pixels
 * The app's own pixel is read with the query webPixel (no id), which errors when there is none.
 */
import { holdsScope, PIXEL_SCOPES } from './shopifyapp.js';

/* The list lives in shopifyapp.js (OPTIONAL_SCOPES is built from it at load); re-exported here for callers. */
export { PIXEL_SCOPES };
export const PIXEL_HANDLE = 'locus-embed';
const API = '2026-07';
export const DEFAULT_ENDPOINT = 'https://locus-track.mobius-digital.workers.dev';

export const LC_SHOP_DDL = [
  `CREATE TABLE IF NOT EXISTS p_lc_shop (
  shop TEXT PRIMARY KEY, act_id TEXT NOT NULL, ingest_key TEXT NOT NULL UNIQUE, enabled INTEGER NOT NULL DEFAULT 1,
  pixel_id TEXT, email_match INTEGER NOT NULL DEFAULT 0, tz TEXT, embed_seen_at TEXT, last_event_at TEXT,
  events_24h INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS lc_redact_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT, shop TEXT NOT NULL, kind TEXT NOT NULL, customer_id TEXT, order_ids TEXT,
  requested_at TEXT NOT NULL DEFAULT (datetime('now')), done_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS lc_redact_queue_open ON lc_redact_queue (done_at, id)`,
];
const ENSURED = new WeakSet();
/** The two shared tables, made once per database per isolate (same text as migrations/tracking-001.sql). */
export async function ensureLcShop(env) {
  if (ENSURED.has(env.DB)) return;
  for (const s of LC_SHOP_DDL) await env.DB.prepare(s).run();
  ENSURED.add(env.DB);
}

/** Does a granted scope list hold both pixel scopes? */
export const pixelScopesOk = scopes => PIXEL_SCOPES.every(s => holdsScope(scopes, s));

/** A random 32-character ingest key (hex). It is public (it rides in every pixel event); it only names the store. */
export const newIngestKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');

/** The theme editor link that opens the app embed, switched on, for the owner to save.
 *  shopify.dev/docs/apps/build/online-store/theme-app-extensions/configuration (activateAppId = api_key/handle). */
export function embedLink(shop, clientId) {
  if (!shop || !clientId) return null;
  return `https://${shop}/admin/themes/current/editor?context=apps&activateAppId=${encodeURIComponent(clientId)}/${PIXEL_HANDLE}`;
}

async function gql(F, shop, token, query, variables = {}) {
  const res = await F(`https://${shop}/admin/api/${API}/graphql.json`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token }, body: JSON.stringify({ query, variables }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(`Shopify returned ${res.status}`), { status: res.status });
  if (j.errors?.length) throw Object.assign(new Error(j.errors.map(e => e.message).join('; ')), { status: 400, gql: true });
  return j.data || {};
}
const userErr = (p, what) => {
  const e = p?.userErrors?.filter(Boolean) || [];
  if (e.length) throw Object.assign(new Error(`${what}: ${e.map(x => x.message).join('; ')}`), { status: 422 });
};

/** The app's pixel on this store: { id, settings } or null (Shopify answers an error when there is none). */
export async function readPixel(F, shop, token) {
  try {
    const d = await gql(F, shop, token, `{ webPixel { id settings } }`);
    return d.webPixel?.id ? d.webPixel : null;
  } catch (e) { if (e.status === 401) throw e; return null; }
}

/** The store's row in p_lc_shop, or null. */
export async function lcRow(env, shop) {
  await ensureLcShop(env);
  return env.DB.prepare(`SELECT * FROM p_lc_shop WHERE shop = ?1`).bind(shop).first();
}

/** Status for the app page and the team: { on, pixel_id, scopes_ok, last_event_at, events_24h, embed_seen_at, email_match }. */
export async function pixelStatus(env, shop, { scopes } = {}) {
  const row = await lcRow(env, shop).catch(() => null);
  return {
    on: !!(row && row.enabled && row.pixel_id), pixel_id: row?.pixel_id ?? null, scopes_ok: pixelScopesOk(scopes),
    last_event_at: row?.last_event_at ?? null, events_24h: row?.events_24h ?? null, embed_seen_at: row?.embed_seen_at ?? null,
    email_match: !!row?.email_match,
  };
}

/**
 * Turn the pixel on for one store. opts = { token, scopes, actId, F, endpoint }. Refused (403, code needs_scopes)
 * without both pixel scopes, and (400, code no_brand) for a store not matched to a brand. Idempotent: one key per
 * store, kept across off and on.
 */
export async function pixelOn(env, shop, { token, scopes, actId, F = fetch, endpoint } = {}) {
  if (!pixelScopesOk(scopes)) throw Object.assign(new Error('The store has not allowed visit tracking yet.'), { status: 403, code: 'needs_scopes' });
  if (!actId) throw Object.assign(new Error('This store is not matched to a brand yet.'), { status: 400, code: 'no_brand' });
  await ensureLcShop(env);
  await env.DB.prepare(`INSERT INTO p_lc_shop (shop, act_id, ingest_key, enabled) VALUES (?1, ?2, ?3, 1)
    ON CONFLICT(shop) DO UPDATE SET act_id = excluded.act_id, enabled = 1`).bind(shop, actId, newIngestKey()).run();
  const row = await lcRow(env, shop);
  const tz = await gql(F, shop, token, `{ shop { ianaTimezone } }`).then(d => d.shop?.ianaTimezone || null).catch(() => null);
  if (tz) await env.DB.prepare(`UPDATE p_lc_shop SET tz = ?2 WHERE shop = ?1`).bind(shop, tz).run();
  const settings = { accountID: row.ingest_key, endpoint: endpoint || env.TRACK_ORIGIN || DEFAULT_ENDPOINT, em: row.email_match ? '1' : '0' };
  const have = await readPixel(F, shop, token);
  let id;
  if (have) {
    const d = await gql(F, shop, token, `mutation($id: ID!, $p: WebPixelInput!) { webPixelUpdate(id: $id, webPixel: $p) { userErrors { code field message } webPixel { id settings } } }`, { id: have.id, p: { settings } });
    userErr(d.webPixelUpdate, 'webPixelUpdate'); id = d.webPixelUpdate?.webPixel?.id || have.id;
  } else {
    const d = await gql(F, shop, token, `mutation($p: WebPixelInput!) { webPixelCreate(webPixel: $p) { userErrors { code field message } webPixel { id settings } } }`, { p: { settings } });
    userErr(d.webPixelCreate, 'webPixelCreate'); id = d.webPixelCreate?.webPixel?.id;
  }
  if (!id) throw Object.assign(new Error('Shopify did not return a pixel id.'), { status: 502 });
  await env.DB.prepare(`UPDATE p_lc_shop SET pixel_id = ?2, enabled = 1 WHERE shop = ?1`).bind(shop, id).run();
  return { on: true, pixel_id: id, tz };
}

/** Turn it off: the key is disabled FIRST (the track worker then drops events), then the pixel is deleted in Shopify. */
export async function pixelOff(env, shop, { token, F = fetch } = {}) {
  await ensureLcShop(env);
  await env.DB.prepare(`UPDATE p_lc_shop SET enabled = 0 WHERE shop = ?1`).bind(shop).run();
  let deleted = false;
  if (token) {
    const have = await readPixel(F, shop, token).catch(() => null);
    if (have) {
      const d = await gql(F, shop, token, `mutation($id: ID!) { webPixelDelete(id: $id) { deletedWebPixelId userErrors { code field message } } }`, { id: have.id }).catch(() => null);
      deleted = !!d?.webPixelDelete?.deletedWebPixelId;
    }
  }
  await env.DB.prepare(`UPDATE p_lc_shop SET pixel_id = NULL WHERE shop = ?1`).bind(shop).run();
  return { on: false, deleted };
}

/** Compliance: leave a deletion request for the track worker (customers/redact, shop/redact). */
export async function queueRedact(env, shop, kind, { customerId = null, orderIds = [] } = {}) {
  if (!shop) return;
  await ensureLcShop(env);
  await env.DB.prepare(`INSERT INTO lc_redact_queue (shop, kind, customer_id, order_ids) VALUES (?1, ?2, ?3, ?4)`)
    .bind(shop, kind, customerId, orderIds.length ? JSON.stringify(orderIds) : null).run();
}
