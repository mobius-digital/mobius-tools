/**
 * THE LOCUS WEB PIXEL, PER STORE (own tracking PR 2, 2026-12-01).
 *
 * The app ships a web pixel extension (profit/extensions/locus-pixel) and a theme app embed (extensions/locus-embed).
 * Neither runs on a store until that store turns it on:
 *   1. the store owner presses Turn on inside the app; App Bridge asks Shopify for the two OPTIONAL scopes
 *      write_pixels and read_customer_events (shopify.app.toml optional_scopes, shopify.scopes.request). The moment
 *      Shopify says they are granted (app/scopes_update), pixelAuto() does step 2 by itself;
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

/** The app's pixel on this store: { id, settings } or null (Shopify answers "No web pixel was found" when there is none). */
export async function readPixel(F, shop, token) {
  try {
    const d = await gql(F, shop, token, `{ webPixel { id settings } }`);
    return d.webPixel?.id ? d.webPixel : null;
  } catch (e) {
    /* Only Shopify's "No web pixel was found for this app" means none. Every other answer is thrown: a failed request
       (network, 5xx, 401) and the GraphQL errors Shopify sends with HTTP 200 (throttled, access denied), so a blip is
       never read as "no pixel". */
    if (e.gql && /no web pixel/i.test(e.message)) return null;
    throw e;
  }
}

/** The store's row in p_lc_shop, or null. */
export async function lcRow(env, shop) {
  await ensureLcShop(env);
  return env.DB.prepare(`SELECT * FROM p_lc_shop WHERE shop = ?1`).bind(shop).first();
}

/** Seen in the last 24 hours? embed_seen_at is a 'YYYY-MM-DD HH:MM:SS' UTC string. The embed's cookie can outlive
 *  the embed by weeks, so an old mark does not count as on. */
export const embedOn = (seen, now = Date.now()) => !!seen && now - Date.parse(String(seen).replace(' ', 'T') + 'Z') < 864e5;

/**
 * Status for the app page and the team: { on, pixel_id, scopes_ok, last_event_at, events_24h, embed_seen_at, embed_on,
 * email_match }. With { token, F } it also asks Shopify whether the pixel really exists (a reinstall, or a pixel
 * removed outside the app); when it does not, the stored id is cleared and the answer is off.
 */
export async function pixelStatus(env, shop, { scopes, token, F = fetch } = {}) {
  let row = await lcRow(env, shop).catch(() => null);
  if (row?.enabled && row.pixel_id && token && pixelScopesOk(scopes)) {
    let live = 'unknown';
    try { live = (await readPixel(F, shop, token)) ? 'yes' : 'no'; } catch { /* Shopify did not answer: keep what is stored */ }
    if (live === 'no') {
      await env.DB.prepare(`UPDATE p_lc_shop SET pixel_id = NULL WHERE shop = ?1`).bind(shop).run().catch(() => {});
      row = { ...row, pixel_id: null };
    }
  }
  return {
    on: !!(row && row.enabled && row.pixel_id), pixel_id: row?.pixel_id ?? null, scopes_ok: pixelScopesOk(scopes),
    last_event_at: row?.last_event_at ?? null, events_24h: row?.events_24h ?? null, embed_seen_at: row?.embed_seen_at ?? null,
    embed_on: embedOn(row?.embed_seen_at), email_match: !!row?.email_match,
  };
}

/** app/uninstalled: Shopify removes the app's pixel with the app, so the row must say off (a reinstall inside the 48
 *  hours before shop/redact would otherwise show "on" with no pixel). The key is kept for the next turn on. */
export async function pixelUninstalled(env, shop) {
  if (!shop) return;
  await ensureLcShop(env);
  await env.DB.prepare(`UPDATE p_lc_shop SET enabled = 0, pixel_id = NULL WHERE shop = ?1`).bind(shop).run();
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
    try {
      const d = await gql(F, shop, token, `mutation($p: WebPixelInput!) { webPixelCreate(webPixel: $p) { userErrors { code field message } webPixel { id settings } } }`, { p: { settings } });
      userErr(d.webPixelCreate, 'webPixelCreate'); id = d.webPixelCreate?.webPixel?.id;
    } catch (e) {
      /* Two turn-ons at once (the app's button and the app/scopes_update webhook, 2026-12-11): the slower one is told
         the app already has a pixel. Read it back and set the same settings; any other failure is thrown as before. */
      const now = await readPixel(F, shop, token).catch(() => null);
      if (!now) throw e;
      const d = await gql(F, shop, token, `mutation($id: ID!, $p: WebPixelInput!) { webPixelUpdate(id: $id, webPixel: $p) { userErrors { code field message } webPixel { id settings } } }`, { id: now.id, p: { settings } });
      userErr(d.webPixelUpdate, 'webPixelUpdate'); id = d.webPixelUpdate?.webPixel?.id || now.id;
    }
  }
  if (!id) throw Object.assign(new Error('Shopify did not return a pixel id.'), { status: 502 });
  await env.DB.prepare(`UPDATE p_lc_shop SET pixel_id = ?2, enabled = 1 WHERE shop = ?1`).bind(shop, id).run();
  return { on: true, pixel_id: id, tz };
}

/**
 * NO BUTTON (2026-12-11). A store that has just allowed the two pixel scopes gets its pixel switched on by the server:
 * called from the app/scopes_update webhook and from the app's own scopes call. It acts only on the CHANGE from not
 * holding the scopes (`had`) to holding them (`scopes`), so a pixel someone switched off later stays off, and it never
 * throws (the webhook must still answer 200). Needs a store matched to a brand and a working token.
 */
export async function pixelAuto(env, shop, { had, scopes, actId, token, F = fetch } = {}) {
  if (!shop || !actId || !token || pixelScopesOk(had) || !pixelScopesOk(scopes)) return { on: false, skipped: true };
  try { return await pixelOn(env, shop, { token, scopes, actId, F }); }
  catch (e) { console.error('pixel auto on failed', shop, e.code || e.status || '', e.message || ''); return { on: false, error: e.message || 'failed' }; }
}

/** Turn it off: the key is disabled FIRST (the track worker then drops events), then the pixel is deleted in Shopify. */
export async function pixelOff(env, shop, { token, F = fetch } = {}) {
  await ensureLcShop(env);
  await env.DB.prepare(`UPDATE p_lc_shop SET enabled = 0 WHERE shop = ?1`).bind(shop).run();
  /* pixel_id is cleared only when Shopify confirmed the pixel is gone (deleted now, or there was none). After a blip
     the id stays, so the next "on" updates that pixel instead of leaving it posting to a disabled key. */
  let deleted = false, gone = false;
  if (token) {
    const have = await readPixel(F, shop, token).catch(() => undefined);
    if (have === null) gone = true;
    else if (have) {
      const d = await gql(F, shop, token, `mutation($id: ID!) { webPixelDelete(id: $id) { deletedWebPixelId userErrors { code field message } } }`, { id: have.id }).catch(() => null);
      deleted = gone = !!d?.webPixelDelete?.deletedWebPixelId;
    }
  }
  if (gone) await env.DB.prepare(`UPDATE p_lc_shop SET pixel_id = NULL WHERE shop = ?1`).bind(shop).run();
  return { on: false, deleted };
}

/** Compliance: leave a deletion request for the track worker (customers/redact, shop/redact). */
export async function queueRedact(env, shop, kind, { customerId = null, orderIds = [] } = {}) {
  if (!shop) return;
  await ensureLcShop(env);
  await env.DB.prepare(`INSERT INTO lc_redact_queue (shop, kind, customer_id, order_ids) VALUES (?1, ?2, ?3, ?4)`)
    .bind(shop, kind, customerId, orderIds.length ? JSON.stringify(orderIds) : null).run();
}
