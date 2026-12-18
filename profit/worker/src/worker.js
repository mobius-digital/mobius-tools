import { guardBrands, clientScope, brandsFor } from './brandguard.js';
import { fixBlended } from './platformspend.js';
import { readShopOrders, ordersByHour } from './hourorders.js';
import { testCopyGuard } from './testcopy.js';
import { copyFor, auditNote } from './audit.js';
import { memo, bumpMemo } from './memo.js';
import { metaOf, isBrandId, resolveBrandId } from './brandids.js';
/**
 * Mobius Profit — store-level business worker (Cloudflare Workers + D1)
 *
 * Account Health answers "are the Meta ads working?" — Meta-only, every number
 * matches Ads Manager. THIS answers "is the brand making money?" — blended,
 * store-level, all channels. Different question, different reader, so it is a
 * separate tool sharing one database.
 *
 * Reads (written by the account-health worker):
 *   brand_accounts (the brands view), tw_daily (Triple Whale per-day metrics), daily_insights (Meta)
 * Writes:
 *   p_sku_costs, p_cost_health, and brands.goals_json.cm_pct (the margin
 *   override — deliberately the SAME field the Daily Brief reads, one source
 *   of truth rather than two that can disagree)
 *
 * Plan lives in ../PRD.md.
 */

import { handlePublic as ambPublic, handleStaff as ambStaff } from './amb.js';
import { handlePublic as brandPublic, handleStaff as brandStaff } from './brand.js';
import { handlePublic as studioPublic, handleStaff as studioStaff } from './studio.js';

const DASHBOARD_URL = 'https://mobiuslocus.com/profit/';
import { handleSeason, seasonPublic } from './season.js';
import { handleShopifyApp, REQUIRED_SCOPES, missingScopes } from './shopifyapp.js';
import { shopToken, exchangeCode, ensureTokenColumns } from './shoptoken.js';
import { linesStep, ensureLines } from './shoplines.js';
import { syncShopDaily, syncShopOrders, noteSyncError, ensureShopDaily, backfillShopOrders, holdsAllOrders, shopGql } from './shopsync.js';
import { ORDER_TOPICS, handleOrderWebhook, redactCustomer, dataRequest, redactShopOrders, ensureShopOrders, shopifyId } from './shoporders.js';
import { pixelStatus, pixelOn, pixelOff, pixelAuto, pixelUninstalled, embedLink, queueRedact, ensureLcShop } from './shoppixel.js';
import { journeyBackfill } from './shopjourney.js';
import { attrOrder, attrCoverage, pixelList } from './attr.js';
import { storeSwitch, markSource, sourceOf, storeTag, storeDaily, storeMode, storeSettingKey, STORE_MODES,
  readShop, overlayShopify, webStart, withWeb, webView, webEstimate, webHours, WEB_TOTAL_KEYS } from './storesource.js';
import { attrSourceRead, attrSourceWrite } from './attrsource.js';
import { compare, compareAll } from './attrcompare.js';
import { handleScenario } from './scenario.js';
import { handleDashboard, liveLayout } from './dashboard.js';
import { clientLayout } from '../../v6/kit/blocks-catalog.js';
import { handleInspo, readLink } from './inspo.js';
import { snapshotPublic, handleSnapshot } from './snapshot.js';
import { clientPagePublic, handleClientPage } from './clientpage.js';
import { handleHub, isGift, giftIds } from './hub.js';
import { productFlow, flowIds, flowNameIds, nameFlow, retiredMark, categoryLookup } from './productflow.js';
import { lifecycleOf, lifecycleIds, nameLifecycle } from './lifecycle.js';
import { handleExpenses, loadExpenses, spread, applyAdSpend, netAfter, netInPosts } from './expenses.js';
import { handleCosts, costsPage, loadCostRules, ruleCosts, shippingRuled, partlyCosted } from './costs.js';
// The account-health worker is the Mobius auth server (it mints the Google sessions).
const AUTH_WORKER = 'https://mobius-account-health.mobius-digital.workers.dev';
/* Served by the account-health worker and forwarded verbatim (see the proxy block). */
const PROXY_PATHS = new Set([
  '/api/slack-channels', '/api/brief', '/api/brief-preview', '/api/brief-send',
  '/api/briefs', '/api/goal-suggest', '/api/tw-sync', '/api/brief-time',
  // Weekly/Monthly reports: same arrangement as the brief — the engine lives on
  // the account-health worker (TW/Anthropic/Slack secrets + the crons).
  '/api/reports', '/api/report', '/api/report-generate', '/api/report-summary',
  '/api/report-send', '/api/report-link', '/api/brief-text', '/api/brief-client-post', '/api/brief-draft',
  // "Don't send this one" — marks a day handled so the catch-up stops carrying it.
  '/api/brief-skip',
  // The buyer's note: what we actually did, the only source for a v2 brief's What we're doing.
  '/api/brief-note',
  /* Data Health: does Triple Whale still agree with the ad platforms? The
     check reads tw_daily and daily_insights, both written by the
     account-health worker, and Rebuild regenerates a draft there. */
  '/api/data-health', '/api/brief-rebuild',
  /* The live creative browser. It reads `ad_daily` and calls Meta for the
     creative assets, both of which belong to the account-health worker, but it
     is rendered by index.html whose `api()` points HERE - so without this it
     404s. That is exactly what shipped: "Couldn't load ads: not found". */
  '/api/ads',
  // Creative assets, fetched after the cards paint so filtering feels instant.
  '/api/ad-creatives',
  // Backfill Triple Whale ad-level attribution for a window, from the UI.
  '/api/tw-attr-sync',
  // Who a client-facing send will appear to come from.
  '/api/slack-identity',
  // What the scheduled jobs actually did on their last run, and how stale each
  // brand's Meta data is. The crons live on the account-health worker, so this
  // is the only place that knows.
  '/api/schedule-health',
  // Playback for a creative card. Unauthenticated callers reach it only with
  // a report archive token, which the engine validates against that client's
  // own sent reports.
  '/api/ad-video',
]);

/* ---------------- dates ---------------- */
const localDate = (tz, d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
function addDays(ymd, n) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const monthOf = ymd => ymd.slice(0, 7);
const safeJson = (s, fb) => { try { return s ? JSON.parse(s) : fb; } catch { return fb; } };

/* The public report archive (GET /api/report-view/:token) is forwarded around, so its frozen data goes out with the
   internal workings removed (2026-11-26 review). Both readers still get what they draw: the v5 page
   (profit/v5/report.html, Triple Whale lastPlatformClick) and the OLD archive page (index.html renderReportsShare ->
   reportBodyHTML, the brand's stored model, lastPlatformClick when 'platform'). The old page still reads most of the
   report (totals, channels, chart, forecast, ads with their names and stats), so only clearly internal keys go:
   campaign and ad set names (and ids) on each ad, and every attribution model other than the one shown. */
export function stripReportView(data, attr) {
  const strip = a => { if (a && typeof a === 'object') for (const k of ['campaign', 'adset', 'campaign_id', 'adset_id', 'campaign_name', 'adset_name']) delete a[k]; };
  const ads = data.ads;
  if (ads && typeof ads === 'object') for (const k of ['top', 'others', 'all']) if (Array.isArray(ads[k])) ads[k].forEach(strip);
  const A = data.attr;
  if (A && typeof A === 'object') {
    const keep = new Set(['lastPlatformClick', attr && attr !== 'platform' ? attr : 'lastPlatformClick']);
    if (Array.isArray(A.models)) A.models = A.models.filter(m => keep.has(m));
    for (const k of ['channels', 'ads']) if (A[k] && typeof A[k] === 'object') for (const m of Object.keys(A[k])) if (!keep.has(m)) delete A[k][m];
  }
  return data;
}

/* CLIENT ONLY (2026-12-01, review S7; client isolation is a hard rule): the link's answer is read by the client's
   browser, so what the page does not print must not be in the answer either. After stripReportView and hideUnsetGoals:
   each ad's internal name becomes the words it shows (headline, else "Video ad" / "Image ad"), its preview link goes,
   and the forecast, the month pacing, the whole-store sales kept "for the record" (totals.all_sales) and the store
   source line go. The old archive page (index.html, ?reports=) draws without them. */
export function clientOnlyView(data) {
  if (!data || typeof data !== 'object') return data;
  const ad = a => {
    if (!a || typeof a !== 'object') return;
    const words = String(a.headline || '').trim();
    a.name = words || (a.video ? 'Video ad' : 'Image ad');
    for (const k of ['preview', 'preview_url', 'preview_link']) delete a[k];
  };
  const ads = data.ads;
  if (ads && typeof ads === 'object') {
    for (const k of ['top', 'all']) if (Array.isArray(ads[k])) ads[k].forEach(ad);
    /* the old archive prints standout's name in a sentence: the whole line goes (review R2-1) */
    delete ads.standout;
  }
  for (const k of ['forecast', 'pacing', 'store_label', 'store_source']) delete data[k];
  for (const t of [data.totals, data.previous]) if (t && typeof t === 'object') delete t.all_sales;
  return data;
}

/* NO GOAL TYPED, NO GOAL SHOWN (2026-11-26, Cole's team): the report archive is the client's, so a month with no goal
   typed for it must not show an earlier month's goal there. The frozen report carries forecast.months[ym].planned and
   pacing.planned (account-health reportData). When any month in the report was not planned, the forecast figures and
   the month pacing card go, and `no_goal` lists those months so the page says "No goal set for <Month>". A report
   whose months were all planned (or that predates the flags) comes back untouched. */
export function hideUnsetGoals(data) {
  if (!data || typeof data !== 'object') return data;
  const unset = new Set();
  const F = data.forecast;
  if (F && typeof F === 'object' && F.months && typeof F.months === 'object') for (const [ym, m] of Object.entries(F.months)) if (m && m.planned === false) unset.add(ym);
  if (data.pacing && data.pacing.planned === false) { if (data.pacing.month) unset.add(data.pacing.month); delete data.pacing; }
  if (!unset.size) return data;
  if (F && typeof F === 'object') for (const k of ['sales', 'spend', 'mer', 'amer', 'cm']) if (k in F) F[k] = null;
  data.no_goal = [...unset].sort();
  return data;
}

/* ---------------- http ---------------- */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
};
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json', ...CORS },
});

async function sha256hex(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ---- shared Mobius session (same SESSION_SECRET as the other tool workers) ---- */
const ALLOWED_DOMAIN = 'go-mobius-digital.com';
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/* THE SIGNING KEY, OR NONE (2026-10-09). This worker used to fall back to the literal key 'dev' when
   SESSION_SECRET and ADMIN_TOKEN were both unset, which is exactly how production runs: any token signed
   with 'dev' passed local_session_verify, so a forged Mobius-domain session read as an admin here.
   With no key, nothing is verified locally and every session goes to the auth worker (delegateWho). */
async function hmacKey(env) {
  const k = env.SESSION_SECRET || env.ADMIN_TOKEN;
  if (!k) return null;
  return crypto.subtle.importKey('raw', new TextEncoder().encode(k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
async function verifySession(env, token) {
  const m = /^mds\.([\w-]+)\.([\w-]+)$/.exec(token || '');
  if (!m) return null;
  const key = await hmacKey(env);
  if (!key) return null;
  const sig = b64u(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(m[1])));
  if (sig !== m[2]) return null;
  let email, exp;
  try { [email, exp] = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')).split('|'); } catch { return null; }
  if (+exp < Date.now()) return null;
  return { email, exp: +exp };
}
async function emailAllowed(env, email) {
  if (!email) return false;
  /* Removed on the Team screen: refused before the domain rule (same as account-health, which
     never lets the owner onto this list). The owner is exempt here too, even if the list is edited by hand. */
  const e = email.toLowerCase();
  if (e !== String(env.OWNER_EMAIL || 'cole@go-mobius-digital.com').toLowerCase()) {
    const rm = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'removedEmails'`).first().catch(() => null);
    if ((safeJson(rm?.value, []) || []).map(x => String(x).toLowerCase()).includes(e)) return false;
  }
  if (email.toLowerCase().endsWith('@' + ALLOWED_DOMAIN)) return true;
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'allowedEmails'`).first().catch(() => null);
  return safeJson(row?.value, []).map(e => String(e).toLowerCase()).includes(email.toLowerCase());
}
/** Ask the account-health worker who a session token belongs to: {email, role, master} or null.
 *  Production has no SESSION_SECRET here, so this is how every Google session is checked. Answers are
 *  kept a minute per isolate (a page load makes several calls); failures are not kept. */
const WHO = new Map();
async function delegateWho(env, tok) {
  if (!tok || tok.length < 8) return null;
  const hit = WHO.get(tok);
  if (hit && hit.until > Date.now()) return hit.who;
  const req = new Request(`${AUTH_WORKER}/api/me`, { headers: { Authorization: `Bearer ${tok}` } });
  try {
    // Service binding first (direct worker-to-worker, no public round-trip).
    const res = env.AUTH ? await env.AUTH.fetch(req) : await fetch(req);
    if (!res.ok) return null;
    const j = await res.json().catch(() => ({}));
    const who = j.email || j.master ? { email: j.email || null, role: j.role || (j.master ? 'owner' : 'team'), master: !!j.master } : null;
    if (who) { if (WHO.size > 500) WHO.clear(); WHO.set(tok, { who, until: Date.now() + 60e3 }); }
    return who;
  } catch { return null; }
}
/** Kept for /api/auth-check: does the auth worker vouch for this token as a TEAM session? */
async function delegateSession(env, tok) { const w = await delegateWho(env, tok); return !!w && w.role !== 'client'; }

/** Who is asking: 'admin', 'client', 'demo', or null.
 *
 *  The demo kind exists for the Shopify App Store reviewer. Shopify requires a test
 *  login and explicitly REJECTS accounts behind Google SSO, so it cannot be the
 *  normal sign-in - and handing a reviewer the real password would show them six
 *  live brands' revenue and margins. A demo session is pinned to the fabricated
 *  account and is read-only.
 *
 *  'client' (2026-10-09) is a client login whose request passed the client allowlist in brandguard.js
 *  (clientScope). A client token on any other route is null here, so it gets 401.
 */
async function authKind(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const tok = auth.slice(7);
  if (env.ADMIN_TOKEN && tok === env.ADMIN_TOKEN) return 'admin';
  if (clientScope(request)) return 'client';
  const sess = await verifySession(env, tok);
  if (sess && (await emailAllowed(env, sess.email))) return 'admin';
  /* No shared password (removed 2026-11-25): a person signs in as themselves. */
  // Checked BEFORE delegating: the demo password is local to this tool and must not
  // be forwarded to HQ, which would reject it and cost a round trip.
  const demo = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'demoPasswordHash'`).first();
  if (demo?.value && (await sha256hex(tok)) === demo.value) return 'demo';
  /* A client session is never an admin, whatever the auth worker vouches. */
  const who = await delegateWho(env, tok);
  return who && who.role !== 'client' ? 'admin' : null;
}

const isAdmin = async (request, env) => (await authKind(request, env)) === 'admin';

/** The owner only: the machine token, the owner's own email, or a session the auth worker marks as the owner.
 *  For routes that write store data every surface reads (the Shopify daily sync). */
async function isOwner(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (env.ADMIN_TOKEN && auth === `Bearer ${env.ADMIN_TOKEN}`) return true;
  if ((await authKind(request, env)) !== 'admin') return false;
  const owner = String(env.OWNER_EMAIL || 'cole@go-mobius-digital.com').toLowerCase();
  const email = await sessionEmail(env, request);
  if (email && email.toLowerCase() === owner) return true;
  const tok = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const who = /^mds\./.test(tok) ? await delegateWho(env, tok) : null;
  return !!who && (who.master || who.role === 'owner');
}

/* ---- Roles ----
   TWO roles and no more: admin, and viewer. `settings.userRoles` maps an email
   to its role and ANYONE NOT LISTED IS AN ADMIN, which is exactly today's
   behavior - so adding this cannot lock anybody out, including whoever forgets
   they added themselves.
   A viewer is GET-only. That is the whole rule: they see every screen and can
   press nothing that leaves the building - no send to client, no plan save, no
   margin override, no settings, no sync. It reuses the read-only gate the demo
   account already proved, rather than inventing a second permission model. */
async function roleFor(env, email) {
  if (!email) return 'admin';
  try {
    const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'userRoles'`).first();
    const map = safeJson(row?.value, {}) || {};
    return String(map[String(email).toLowerCase()] || 'admin').toLowerCase() === 'viewer' ? 'viewer' : 'admin';
  } catch { return 'admin'; }
}

/** The signed-in email, or null for a password/token session that has none. */
async function sessionEmail(env, request) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const tok = auth.slice(7);
  if (env.ADMIN_TOKEN && tok === env.ADMIN_TOKEN) return null;
  const sess = await verifySession(env, tok);
  if (sess) return sess.email;
  /* No local key in production: the auth worker says whose session it is (cached a minute). This is
     what lets brandguard.js see WHO is asking here at all; before 2026-10-09 it never could. */
  if (!/^mds\./.test(tok)) return null;
  return (await delegateWho(env, tok))?.email || null;
}


/* ---------------- Shopify OAuth ----------------
 * ONE unlisted public app installs on every client store. Public distribution is the
 * only kind that installs across separate merchant organizations - custom distribution
 * is limited to a single store or one Plus org, and admin-created custom apps can no
 * longer be made at all. Unlisted means it never appears in App Store search, but it
 * still goes through Shopify's review, which is why the compliance webhooks below are
 * not optional: an app that fails them is rejected.
 *
 * EMBEDDED, on Shopify MANAGED installation since 2026-11-15 (use_legacy_install_flow = false in
 * shopify.app.toml): Shopify shows the permission screen itself, opens /shopify/app inside the admin, and the page
 * trades its session token for the store's token (shopifyapp.js). That is the front door, and the one Shopify tests.
 * The older authorization code grant is kept only as a fallback for a direct link:
 *   /shopify/install?shop=x.myshopify.com  -> issue a nonce (good for 10 minutes), redirect to Shopify
 *   /shopify/callback                      -> verify HMAC + state, swap code for token
 *
 * TOKENS EXPIRE (2026-11-24, requirement 3.1.2). Never read p_shopify.access_token and use it: call
 * shopToken(env, shop) from shoptoken.js, which refreshes it. The account-health worker does the same.
 */
// The REQUIRED scopes, asked at install. Must stay in step with `scopes` in profit/shopify.app.toml - Shopify compares
// the two. read_reports is what grants shopifyqlQuery (cohorts come from ShopifyQL `FROM customers`; without it they
// fail silently). read_inventory = stock and cost per item, read_returns = refund and return detail (2026-11-24).
// write_products and write_discounts are OPTIONAL since 2026-11-24 (requirement 3.2): a store grants them from inside
// the app (shopifyapp.js OPTIONAL_SCOPES) only if it wants Locus to change products or codes. write_pixels and
// read_customer_events are OPTIONAL too (2026-12-01): asked only when the owner turns on visit tracking (shoppixel.js).
// The list itself lives in shopifyapp.js REQUIRED_SCOPES (2026-11-26) so the app page, this and the TOML test share one.
const SHOPIFY_SCOPES = REQUIRED_SCOPES.join(',');
/** An install code (p_oauth_state) is good for this long. */
const OAUTH_STATE_MINUTES = 10;
const SHOP_RE = /^[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com$/;
// Keep in step with `api_version` in profit/shopify.app.toml.
const SHOPIFY_API_VERSION = '2026-07';

/** Store a shop's offline token, from either the classic callback or the embedded app's token exchange (managed
 *  installation, 2026-11-15). app/uninstalled is declared in shopify.app.toml since then, so no per-shop webhook. */
async function saveShopToken(env, shop, t) {
  /* t = the token set from shoptoken.js: {token, scope, refresh_token, expires_at, refresh_expires_at}. */
  const actId = await matchAccount(env, shop);
  await ensureTokenColumns(env);
  await env.DB.prepare(
    `INSERT INTO p_shopify (shop, act_id, access_token, scopes, installed_at, uninstalled_at, refresh_token, expires_at, refresh_expires_at)
     VALUES (?1,?2,?3,?4,datetime('now'),NULL,?5,?6,?7)
     ON CONFLICT(shop) DO UPDATE SET act_id = COALESCE(excluded.act_id, p_shopify.act_id), access_token = excluded.access_token,
       scopes = COALESCE(excluded.scopes, p_shopify.scopes),
       installed_at = CASE WHEN p_shopify.uninstalled_at IS NULL THEN p_shopify.installed_at ELSE excluded.installed_at END,
       uninstalled_at = NULL,
       refresh_token = excluded.refresh_token, expires_at = excluded.expires_at, refresh_expires_at = excluded.refresh_expires_at`,
  ).bind(shop, actId, t.token, t.scope ?? null, t.refresh_token ?? null, t.expires_at ?? null, t.refresh_expires_at ?? null).run();
  if (actId) await profitShareToken(env, actId).catch(() => {});
}

/* ---------------- the merchant's own store report (2026-10-07) ----------------
   One stable token per installed store (p_store_view), minted in the OAuth callback. The page
   profit/?store=<token> calls GET /api/store-view?s=<token> (public: the token is the auth, like
   every other share link) and the worker reads the store live with its access token. Nothing is
   stored except the token; the report is computed on every open. A store that removed the app
   gets a plain "not connected" answer, never a stale number. */
async function storeViewToken(env, shop) {
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS p_store_view (token TEXT PRIMARY KEY, shop TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL DEFAULT (datetime('now')))`).run().catch(() => {});
  const have = await env.DB.prepare(`SELECT token FROM p_store_view WHERE shop = ?1`).bind(shop).first().catch(() => null);
  if (have?.token) return have.token;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, '0')).join('');
  await env.DB.prepare(`INSERT INTO p_store_view (token, shop) VALUES (?1, ?2)`).bind(token, shop).run();
  return token;
}
async function shopifyGraph(shop, token, query, variables = {}) {
  const res = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token }, body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw Object.assign(new Error(`Shopify returned ${res.status}`), { status: res.status });
  const b = await res.json().catch(() => ({}));
  if (b.errors?.length) throw Object.assign(new Error(b.errors.map(e => e.message).join('; ')), { status: /access denied|not approved|protected customer/i.test(JSON.stringify(b.errors)) ? 403 : 400 });
  return b.data || {};
}
async function storeReport(env, viewToken) {
  const row = await env.DB.prepare(`SELECT v.shop, s.access_token, s.uninstalled_at FROM p_store_view v LEFT JOIN p_shopify s ON s.shop = v.shop WHERE v.token = ?1`).bind(viewToken).first().catch(() => null);
  if (!row) return { error: 'No store on this link.', status: 404 };
  if (!row.access_token || row.uninstalled_at) return { error: 'This store removed the Mobius Digital app, so there is nothing to read. Install it again from Shopify to see the report.', status: 410, shop: row.shop };
  row.access_token = await shopToken(env, row.shop);
  if (!row.access_token) return { error: 'This store needs to open the Mobius Digital app in its Shopify admin once to reconnect. Nothing can be read until then.', status: 410, shop: row.shop };
  const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const shopQ = `{ shop { name myshopifyDomain currencyCode primaryDomain { url } } }`;
  /* 50 a page, not 250: Shopify refuses a single query over 1,000 points and an order with ten line items costs
     about 16, so 250 asked for about 4,000 and was refused (2026-11-24). 20 pages keeps the same 1,000 order reach. */
  const ordersQ = `query($q: String!, $after: String) { orders(first: 50, query: $q, after: $after, sortKey: CREATED_AT) { pageInfo { hasNextPage endCursor }
    nodes { id createdAt currentTotalPriceSet { shopMoney { amount } } customer { numberOfOrders } lineItems(first: 10) { nodes { title quantity } } } } }`;
  const shop = (await shopifyGraph(row.shop, row.access_token, shopQ)).shop || {};
  const orders = [];
  let after = null;
  for (let i = 0; i < 20; i++) {
    const d = await shopifyGraph(row.shop, row.access_token, ordersQ, { q: `created_at:>=${since} AND financial_status:paid`, after });
    orders.push(...(d.orders?.nodes || []));
    if (!d.orders?.pageInfo?.hasNextPage) break;
    after = d.orders.pageInfo.endCursor;
  }
  const byDay = {}, products = {};
  let revenue = 0, newC = 0, retC = 0;
  for (const o of orders) {
    const amt = Number(o.currentTotalPriceSet?.shopMoney?.amount || 0); revenue += amt;
    const day = String(o.createdAt).slice(0, 10); byDay[day] = byDay[day] || { orders: 0, revenue: 0 }; byDay[day].orders++; byDay[day].revenue += amt;
    const n = Number(o.customer?.numberOfOrders || 0); if (n <= 1) newC++; else retC++;
    for (const li of o.lineItems?.nodes || []) { products[li.title] = (products[li.title] || 0) + Number(li.quantity || 0); }
  }
  const days = []; for (let i = 29; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); days.push({ date: d, orders: byDay[d]?.orders || 0, revenue: Math.round((byDay[d]?.revenue || 0) * 100) / 100 }); }
  return { shop: { name: shop.name || row.shop, domain: shop.myshopifyDomain || row.shop, url: shop.primaryDomain?.url || null, currency: shop.currencyCode || 'USD' }, since, until: new Date().toISOString().slice(0, 10),
    totals: { orders: orders.length, revenue: Math.round(revenue * 100) / 100, aov: orders.length ? Math.round(revenue / orders.length * 100) / 100 : 0, new_customers: newC, returning_customers: retC, truncated: orders.length >= 1000 },
    days, top_products: Object.entries(products).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([title, qty]) => ({ title, qty })) };
}

/** Constant-time-ish compare so a mismatched HMAC cannot be probed byte by byte. */
function safeEq(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}
async function hmacSha256(secret, message) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
}
const toHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const toB64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));

/** Shopify signs the OAuth redirect: every query param except `hmac`, sorted, joined. */
async function validOauthHmac(env, url) {
  if (!env.SHOPIFY_API_SECRET) return false;      // unverifiable = rejected, never 500
  const params = [...url.searchParams.entries()].filter(([k]) => k !== 'hmac' && k !== 'signature');
  params.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const msg = params.map(([k, v]) => `${k}=${v}`).join('&');
  return safeEq(toHex(await hmacSha256(env.SHOPIFY_API_SECRET, msg)), url.searchParams.get('hmac') || '');
}
/** Webhooks are signed over the RAW body, base64. Review explicitly tests a bad HMAC. */
async function validWebhookHmac(env, rawBody, header) {
  if (!header || !env.SHOPIFY_API_SECRET) return false;   // unverifiable = rejected
  return safeEq(toB64(await hmacSha256(env.SHOPIFY_API_SECRET, rawBody)), header);
}

/** The client's own dashboard token, created on first use.
 *  Shared by /api/profit-share and the Shopify post-install redirect so a merchant
 *  and a share link always land on the SAME page - two mint paths would give one
 *  client two live URLs and no way to revoke both. */
async function profitShareToken(env, actId) {
  const row = await env.DB.prepare(`SELECT token FROM p_profit_share WHERE act_id = ?1`).bind(actId).first();
  if (row?.token) return row.token;
  const token = crypto.randomUUID().replace(/-/g, '');
  await env.DB.prepare(
    `INSERT INTO p_profit_share (act_id, token, created_at) VALUES (?1,?2,datetime('now'))
     ON CONFLICT(act_id) DO UPDATE SET token = excluded.token, created_at = datetime('now')`,
  ).bind(actId, token).run();
  return token;
}

/** Tie a shop domain to one of our brands. First the store address someone typed for the brand (p_shop_address,
 *  2026-11-24: VetriPaws, Dental Fresh and SpeedIn have no Triple Whale), then brand_accounts.tw_shop (the
 *  triple_whale connection). */
async function matchAccount(env, shop) {
  const own = await env.DB.prepare(`SELECT act_id FROM p_shop_address WHERE lower(shop) = lower(?1)`).bind(shop).first().catch(() => null);
  if (own?.act_id) return own.act_id;
  const row = await env.DB.prepare(`SELECT act_id FROM brand_accounts WHERE lower(tw_shop) = lower(?1)`).bind(shop).first().catch(() => null);
  return row?.act_id ?? null;
}
const SHOP_ADDRESS_DDL = `CREATE TABLE IF NOT EXISTS p_shop_address (act_id TEXT PRIMARY KEY, shop TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')))`;
/** The link a store owner opens to add the app. Installs must start on Shopify (requirement 2.3.1), so this is never
 *  our own /shopify/install address: it is the App Store listing when SHOPIFY_LISTING_URL is set (works for any
 *  store, no address needed), otherwise Shopify's own install page for that one store. */
function shopifyInstallLink(env, shop) {
  if (env.SHOPIFY_LISTING_URL) return env.SHOPIFY_LISTING_URL;
  if (!SHOP_RE.test(shop || '') || !env.SHOPIFY_API_KEY) return null;
  return `https://admin.shopify.com/store/${shop.replace(/\.myshopify\.com$/i, '')}/oauth/install?client_id=${env.SHOPIFY_API_KEY}`;
}
/** Everything we hold about a shop, gone (shop/redact, 48 hours after an uninstall). */
async function redactShop(env, shop) {
  if (!shop) return;
  const row = await env.DB.prepare(`SELECT act_id FROM p_shopify WHERE shop = ?1`).bind(shop).first().catch(() => null);
  const run = (sql, ...a) => env.DB.prepare(sql).bind(...a).run().catch(() => {});
  await run(`DELETE FROM p_store_view WHERE shop = ?1`, shop);
  await run(`DELETE FROM p_oauth_state WHERE shop = ?1`, shop);
  await run(`DELETE FROM p_shop_address WHERE lower(shop) = lower(?1)`, shop);
  /* Order rows, refunds and saved data-request exports from the order webhooks (shoporders.js). */
  await redactShopOrders(env, shop);
  /* Cohorts are the only store data kept (monthly totals, no person in them). They are filed under the brand, so
     they go when this shop was the brand's only store. */
  if (row?.act_id) {
    const other = await env.DB.prepare(`SELECT 1 AS x FROM p_shopify WHERE act_id = ?1 AND shop <> ?2 LIMIT 1`).bind(row.act_id, shop).first().catch(() => null);
    if (!other) await run(`DELETE FROM p_cohorts WHERE act_id = ?1`, row.act_id);
  }
  await run(`DELETE FROM p_shopify WHERE shop = ?1`, shop);
  /* Visitor rows from the web pixel live in the locus-track worker's own database: leave it a request to delete every
     one for this shop (raw files included), then drop the shop's ingest key so nothing more is accepted. */
  await queueRedact(env, shop, 'shop');
  await run(`DELETE FROM p_lc_shop WHERE shop = ?1`, shop);
}

/* ---------------- accounts ---------------- */
/** @param demoMode false = real accounts only, true = the demo account only,
 *                   null = both (used by maintenance passes that should cover it).
 *
 *  Reads brand_accounts (one row per brand, act_id = the brand id). The demo brand is
 *  brands.status = 'demo', which the view shows as demo = 1 and active = 0.
 *  The demo row is deliberately `active = 0` so Account Health's account list and the
 *  Slack brief - both of which require active = 1 - can never pick it up. That means
 *  the activeOnly filter has to be skipped for a demo session, or it would see
 *  nothing at all.
 */
async function listAccounts(env, activeOnly = true, demoMode = false) {
  const where = [];
  if (demoMode === true) where.push('demo = 1');
  else if (demoMode === false) where.push('(demo IS NULL OR demo = 0)');
  if (activeOnly && demoMode !== true) where.push('active = 1');
  const { results } = await env.DB.prepare(
    `SELECT * FROM brand_accounts ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY name`,
  ).all();
  return results.map(a => ({ ...a, goals: safeJson(a.goals_json, {}) }));
}
/* What an unplanned month inherits (2026-10-05): the most recent month BEFORE it that has
   its own plan. `default` is overwritten by every save, so saving November made October
   inherit November's goal; it is now only the fallback when no dated month exists at all.
   The margin override (cm_pct) still carries forward from wherever it was last set. */
function inheritedGoals(g, ym) {
  const months = Object.keys(g).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();
  const prior = months.filter(k => k < ym).pop();
  if (prior) return g[prior] || {};
  const d = g.default || {};
  if (months.some(k => k > ym)) return d.cm_pct != null ? { cm_pct: d.cm_pct } : {};
  return d;
}
function goalsFor(acct, ym) {
  const g = safeJson(acct.goals_json, {});
  // When default is what plans this month (defaultCovers), its numbers are the month's numbers: planned and the goal
  // shown always come from the same place.
  return pubGoals({ ...inheritedGoals(g, ym), ...(defaultCovers(g, ym) ? g.default : {}), ...(g[ym] || {}) });
}
/* The goal stamp (goalStamp: month, via, at) is internal provenance: no answer carries via or at, and only /api/plan
   carries the month it was typed for (plan/model.js planIsReal reads set.month). Every goal leaving this worker goes
   through here (review of PR #544). */
export function pubGoals(g, keepMonth = false) {
  if (!g || typeof g !== 'object') return g;
  const { set, ...rest } = g;
  return keepMonth && set && typeof set === 'object' && set.month ? { ...rest, set: { month: set.month } } : rest;
}
/* The whole-business goal (2026-12-07): an optional `total` on a month's goal, every channel (online store, Amazon,
   TikTok Shop, Whatnot). Store sales stay the goal MER is measured on; total is shown beside it, never used in MER.
   Both save routes (PUT /api/goals, PUT /api/plan) keep it the way they keep cm_pct: a body without `total` leaves the
   month's saved one alone (an old client never clobbers it), `total: null` or '' clears it, a number above 0 sets it. */
export function keepTotal(b, prev) {
  if (b && typeof b === 'object' && 'total' in b) { const v = b.total; return v == null || v === '' || !(+v > 0) ? null : +v; }
  return prev != null && +prev > 0 ? +prev : null;
}
/* /api/plan's goals: goalsFor plus only the month the shown goal was typed for (from the same key goalsFor took it from) */
function planGoals(acct, ym) {
  const g = safeJson(acct.goals_json, {});
  const src = { ...inheritedGoals(g, ym), ...(defaultCovers(g, ym) ? g.default : {}), ...(g[ym] || {}) };
  return pubGoals(src, true);
}
const marginOverride = (acct, ym) => goalsFor(acct, ym).cm_pct ?? null;
/* NO GOAL SET (2026-11-26): is a month PLANNED (somebody typed its sales goal) or only carrying an earlier month's?
   Planned when the month's own key has a sales goal, or when defaultCovers says "default" holds this month's goal.
   Both save paths write the month key AND default on every save, so default alone cannot say which month it was typed
   for. A sales goal in default with no key for the month is the legacy "current month's goal" brands kept there: it
   covers months up to DEFAULT_LAST_MONTH, and only while no LATER month has a key (a later save rewrote default).
   After DEFAULT_LAST_MONTH a month needs its own key. Before a save rewrites default, keepDefaultMonth writes the
   legacy goal into DEFAULT_LAST_MONTH's own key so the save cannot unplan that month or change its number.
   The one helper for this worker; the same rule as account-health goalplan.js and engine series.js. */
export const DEFAULT_LAST_MONTH = '2026-11';
export function defaultCovers(g, ym) {
  if (!g || typeof g !== 'object' || !(ym <= DEFAULT_LAST_MONTH)) return false;
  const d = g.default;
  if (!(d && typeof d === 'object' && d.sales != null)) return false;
  return !Object.keys(g).some(k => /^\d{4}-\d{2}$/.test(k) && k > ym);
}
export function monthPlanned(g, ym) {
  if (!g || typeof g !== 'object') return false;
  const own = g[ym];
  if (own && typeof own === 'object' && own.sales != null) return true;
  return defaultCovers(g, ym);
}
/* Mutates `goals` before a save for `ym`: when default is what plans DEFAULT_LAST_MONTH, that goal moves into the
   month's own key first. Nothing to do when the save is for that month or default does not plan it. */
/* Where a month's goal came from (review of PR #544): every save a person makes stamps the month it was typed for.
   goals.default carries the same stamp, so a month that only inherits default (or keepDefaultMonth's copy into
   DEFAULT_LAST_MONTH) shows another month in set.month and reads as no plan on v6 (plan/model.js planIsReal). */
export const goalStamp = (month, via) => ({ month, via, at: new Date().toISOString() });
export function keepDefaultMonth(goals, ym) {
  const L = DEFAULT_LAST_MONTH;
  if (ym === L || !defaultCovers(goals, L) || goals[L]?.sales != null) return goals;
  goals[L] = { ...goals.default, ...(goals[L] || {}) };
  return goals;
}
export const goalsPlanned = (acct, ym) => monthPlanned(safeJson(acct.goals_json, {}), ym);
const pubAccount = a => ({ act_id: a.act_id, name: a.name, currency: a.currency, tz: a.tz, tw_shop: a.tw_shop });

/* ---------------- the money model ----------------
 * Every figure here is BLENDED and store-level:
 *   revenue = Shopify TOTAL SALES minus sales tax (shipping is already inside it)
 *   spend   = Triple Whale blendedAds (every ad platform), Meta+Google fallback
 *   MER     = revenue / spend        aMER = new-customer revenue / spend
 * Platform ROAS is deliberately absent — that is Account Health's job.
 */
/* CAREFUL - Triple Whale's field names do not mean what they say. In TW's own
 * metric catalog `netSales` is TITLED "Total Sales": it is Shopify's TOTAL SALES
 * and ALREADY contains shipping charged to customers and sales tax, net of
 * discounts and returns. `totalSales` is titled "Order Revenue" - the same figure
 * before returns. Reconciled against Shopify for Lucky Golf, July 2026:
 *     Shopify  gross 89,725.63  -disc 16,264.62  -returns 1,405.55
 *              = net_sales 72,055.46  +ship 5,287.00  +tax 624.06
 *              = total_sales 77,966.52
 *     TW       netSales 77,990.42   (0.03% from Shopify total_sales)
 * So NEVER add totalShippingPrice to this: that counts shipping twice, which is
 * exactly the bug that inflated every revenue figure here by 4-13%. */
const SALES_IDS = ['netSales', 'totalSales'];

/* The tracker pivot of one brand, with its store numbers from the source the switch picks (storesource.js, 2026-11-26):
   Shopify when its days cover the window, else Triple Whale exactly as before. sourceOf(piv) says which. `acct` is the
   brand ({ act_id, tz }) or its id. */
async function pivot(env, acct, from, to) {
  const actId = typeof acct === 'string' ? acct : acct.act_id;
  const { results } = await env.DB.prepare(
    `SELECT date, metric, value FROM tw_daily WHERE act_id = ?1 AND date BETWEEN ?2 AND ?3`,
  ).bind(actId, from, to).all();
  const piv = {};
  for (const r of results) (piv[r.metric] ??= {})[r.date] = r.value;
  await fixBlended(env, actId, piv, from, to);   // spend from the platforms (platformspend.js, 2026-12-14)
  return markSource(piv, await storeSwitch(env, acct, piv, from, to));
}
const pick = (piv, date, ids) => { for (const id of ids) { const v = piv[id]?.[date]; if (v != null) return v; } return null; };

/** One day of store-level economics.
 *  Follows CTC's definition: contribution margin = net revenue minus ALL VARIABLE
 *  costs (product, fulfillment, handling, payment fees, ad spend). Fixed costs —
 *  rent, salaries, software, our own retainer — are excluded by definition.
 *  Revenue is Shopify's TOTAL SALES minus sales tax - which is CTC's reported
 *  "Net Sales + Shipping" line. Shipping charged to customers is already inside
 *  Triple Whale's netSales and must never be added again. */
function dayEconomics(piv, meta, date, marginPct, rules) {
  const totalSales = pick(piv, date, SALES_IDS);   // Shopify TOTAL SALES (incl. shipping + tax)
  if (totalSales == null) return null;
  // Tax is collected for the state, not earned, so it comes off the top. Defaults
  // to 0 before the metric is backfilled, which degrades to total sales - never
  // back to the old double-counted figure.
  const tax = piv.totalNetTaxes?.[date] ?? 0;
  const shipRev = piv.totalShippingPrice?.[date] ?? 0;
  const twShip = piv.totalShippingCosts?.[date] ?? 0;
  const handling = piv.totalHandlingFees?.[date] ?? 0;
  const sales = totalSales - tax;            // CTC's "Net Sales + Shipping"
  const netSales = sales - shipRev;          // = Shopify net_sales, for the waterfall
  const orders = piv.totalOrders?.[date] ?? null;
  /* The brand's own cost rules (costs.js, 2026-11-25). No rule, or none that applies on this date: `ov` is null,
     every line below reads exactly as it did before, and no key is added to the row. */
  const ov = rules && rules.length ? ruleCosts(rules, date, { sales, orders }) : null;
  const shipCost = ov && ov.shipping != null ? ov.shipping : twShip;
  const mrow = meta[date];
  const gSpend = piv.ga_adCost?.[date] ?? null;
  const spend = piv.blendedAds?.[date] ?? (mrow || gSpend != null ? (mrow?.spend ?? 0) + (gSpend ?? 0) : null);
  const rawNew = piv.newCustomerSales?.[date] ?? null;
  const rawRet = piv.rcRevenue?.[date] ?? null;
  const rawSplit = (rawNew ?? 0) + (rawRet ?? 0);
  // Rebase the new/returning split onto net sales — TW reports it against order
  // revenue (incl. tax), so the raw figures do not add up to our headline.
  const newShare = rawSplit > 0 && rawNew != null ? rawNew / rawSplit : null;
  const newRev = newShare != null ? sales * newShare : rawNew;
  const cogs = ov && ov.product != null ? ov.product : (piv.totalProductCosts?.[date] ?? null);
  const fees = piv.totalPaymentGatewayCosts?.[date] ?? null;
  // Everything variable except ad spend. Ad spend is subtracted separately so the
  // page can show gross profit (the pre-marketing line) as its own step.
  const variableCosts = cogs != null ? cogs + shipCost + handling + (fees ?? 0) : null;
  const grossProfit = marginPct != null ? sales * marginPct
    : variableCosts != null ? sales - variableCosts : null;
  const newOrders = piv.newCustomersOrders?.[date] ?? null;
  const row = {
    date, sales, total_sales: totalSales, tax, net_sales: netSales, ship_rev: shipRev, spend,
    orders, new_orders: newOrders, email_rev: piv.klaviyoPlacedOrderSales?.[date] ?? null,
    new_rev: newRev,
    ret_rev: newShare != null ? sales * (1 - newShare) : rawRet,
    new_share: newShare,
    cogs, ship_cost: shipCost, handling, fees, gross_profit: grossProfit,
    meta_spend: mrow?.spend ?? null, google_spend: gSpend,
    mer: spend ? sales / spend : null,
    amer: newRev != null && spend ? newRev / spend : null,
    cm: grossProfit != null && spend != null ? grossProfit - spend : null,
    margin: sales > 0 && grossProfit != null ? grossProfit / sales : null,
  };
  if (ov) row.cost_src = ov.src;
  return row;
}

async function seriesFor(env, acct, from, to) {
  const piv = await pivot(env, acct, from, to);
  const { results: metaRows } = await env.DB.prepare(
    `SELECT date, SUM(spend) AS spend FROM daily_insights WHERE act_id IN ${metaOf(1)} AND date BETWEEN ?2 AND ?3 GROUP BY date`,
  ).bind(acct.act_id, from, to).all();
  const meta = Object.fromEntries(metaRows.map(r => [r.date, r]));
  const marginPct = marginOverride(acct, monthOf(to));
  let ship = shippingMode(piv);              // diagnostic only - see shippingMode()
  const rules = (await loadCostRules(env, [acct.act_id]).catch(() => ({})))[acct.act_id] || [];
  /* A shipping rule set in Locus is a fulfillment cost: the "nothing booked against delivery" flag no longer holds. */
  if (ship.mode === 'uncosted' && rules.length && shippingRuled(rules, from, to)) ship = { ...ship, mode: 'measured', source: 'locus', note: 'shipping cost comes from the rule set in Locus' };
  const rows = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const row = dayEconomics(piv, meta, d, marginPct, rules);
    if (row) rows.push(row);
  }
  /* Custom expenses marked "counts as ad spend" (expenses.js, 2026-10-10) join blended spend here, so MER, aMER,
     CAC and CM include them on every screen that reads this series. `exp` rides along for the live row and Net profit. */
  const exp = (await loadExpenses(env, [acct.act_id]).catch(() => ({})))[acct.act_id] || [];
  if (exp.some(e => +e.is_ad_spend)) applyAdSpend(rows, spread(exp, from, to, rows).adByDate);
  /* store: where the store numbers came from (storesource.js): { source: 'shopify' | 'triple_whale', label, ... }. */
  return { rows, margin_pct: marginPct, shipping: ship, piv, exp, rules, meta, store: sourceOf(piv) };
}

/* The online store split of a /api/client answer (2026-12-01, numbers audit NUM-1; storesource.js withWeb). Only when
   the whole-store numbers are Shopify's: the web split is Shopify's own, never mixed with Triple Whale's whole store.
   Closed days: the web overlay on a copy of the series pivot (costs scaled by the day's web share), from the first of
   seriesFrom or from that every closed day has its split. Returns { byDay, shop } or null. */
async function webSplit(env, acct, s, seriesFrom, from, to, today) {
  if (!s.store || s.store.source !== 'shopify') return null;
  const shop = await readShop(env, [acct], seriesFrom, to, { web: true });
  const rows = shop.rows[acct.act_id] || [];
  const closedTo = to < today ? to : addDays(today, -1);
  const start = webStart(rows, [seriesFrom, from], closedTo, acct.tz || 'UTC');
  const byDay = {};
  if (start) {
    const wp = structuredClone(s.piv);
    overlayShopify(wp, rows, start, closedTo, { web: true });
    const list = [];
    for (let d = start; d <= closedTo; d = addDays(d, 1)) { const r = dayEconomics(wp, s.meta, d, s.margin_pct, s.rules); if (r) list.push(r); }
    if ((s.exp || []).some(e => +e.is_ad_spend)) applyAdSpend(list, spread(s.exp, start, closedTo, list).adByDate);
    for (const r of list) byDay[r.date] = r;
  }
  return { byDay, shop: Object.fromEntries(rows.map(r => [r.day, r])) };
}
/* Totals with their online store figures beside them, only when every row has its split. */
function totalsWeb(rows) {
  const t = totals(rows);
  if (rows.length && rows.every(r => r.web_sales != null)) withWeb(t, totals(rows.map(r => webView(r))), WEB_TOTAL_KEYS, rows.some(r => r.web_est));
  return t;
}

/* ---------- Channels (Home, 2026-10-07) ----------
 * Spend per platform from the platform's own rows (Meta: daily_insights; Google,
 * TikTok, Pinterest: Triple Whale's spend metrics), revenue per platform from
 * Triple Whale's pixel (tw_ad_attr, lastPlatformClick), never the platform's own
 * attributed figure. Email is Klaviyo's Placed Order revenue as Triple Whale carries
 * it, split campaigns / flows. "Everything else" is store revenue not credited to a
 * paid platform or email: organic, direct, referral, and the gap click attribution
 * always leaves. Floored at zero because click models can double-count. */
async function channelsFor(env, acct, rows, piv, from, to) {
  const sumM = ids => { let t = 0, any = false; for (const id of ids) { const m = piv[id]; if (!m) continue; for (const d in m) { if (d >= from && d <= to && m[d] != null) { t += m[d]; any = true; } } if (any) break; } return any ? t : null; };
  const { results: attr } = await env.DB.prepare(
    `SELECT platform, SUM(revenue) AS rev, SUM(orders) AS ord FROM tw_ad_attr WHERE act_id = ?1 AND model = 'lastPlatformClick' AND date BETWEEN ?2 AND ?3 GROUP BY platform`,
  ).bind(acct.act_id, from, to).all().catch(() => ({ results: [] }));
  const a = Object.fromEntries((attr || []).map(r => [r.platform || 'other', { rev: r.rev || 0, ord: r.ord || 0 }]));
  const sales = sum(rows, r => r.sales);
  const paid = (id, label, spend) => {
    const at = a[id];
    if (!(spend > 0) && !at) return null;
    const rev = at ? at.rev : null, ord = at ? at.ord : null;
    return { id, label, spend: spend ?? 0, revenue: rev, orders: ord,
      roas: rev != null && spend > 0 ? rev / spend : null, cpa: ord > 0 && spend > 0 ? spend / ord : null,
      attributed: at ? 'Triple Whale last platform click' : 'no attribution rows in this window' };
  };
  const out = [
    paid('meta', 'Meta', sum(rows, r => r.meta_spend)),
    paid('google', 'Google', sum(rows, r => r.google_spend)),
    paid('tiktok', 'TikTok', sumM(['tiktokAdsSpend', 'tiktokSpend', 'tk_adCost'])),
    paid('pinterest', 'Pinterest', sumM(['pinterestAdsSpend', 'pinterestSpend', 'pi_adCost'])),
  ].filter(Boolean);
  const emailRev = sum(rows, r => r.email_rev);
  if (emailRev != null) out.push({ id: 'email', label: 'Email and SMS', spend: null, revenue: emailRev, orders: null, roas: null, cpa: null,
    campaigns: sumM(['totalKlaviyoPlacedOrderTotalPriceCampaigns']), flows: sumM(['totalKlaviyoPlacedOrderTotalPriceFlows']), attributed: 'Klaviyo placed order' });
  if (sales != null) {
    const credited = out.reduce((t, c) => t + (c.revenue || 0), 0);
    out.push({ id: 'rest', label: 'Everything else', spend: null, revenue: Math.max(0, sales - credited), orders: null, roas: null, cpa: null, attributed: 'store revenue not credited to a platform or email' });
  }
  return out;
}

/** One local day from Triple Whale, live, with its hourly shape. See the
 *  account-health worker's /api/tw-day for the two facts this rests on. */
async function twDay(env, request, acct, date) {
  const auth = request.headers.get('Authorization') || '';
  /* Local checks only: AH_DEV_URL (a .dev.vars line, never set in production) points at a local account-health. */
  if (env.AH_DEV_URL) {
    const d = await fetch(`${env.AH_DEV_URL}/api/tw-day?act=${encodeURIComponent(acct.act_id)}&date=${date}`, { headers: { Authorization: auth } });
    if (!d.ok) throw new Error(`tw-day: HTTP ${d.status}`);
    return d.json();
  }
  if (!env.AUTH) throw new Error('AUTH binding missing');
  const r = await env.AUTH.fetch(new Request(`${AUTH_WORKER}/api/tw-day?act=${encodeURIComponent(acct.act_id)}&date=${date}`, { headers: { Authorization: auth } }));
  if (!r.ok) throw new Error(`tw-day: HTTP ${r.status}`);
  return r.json();
}
/** The War Room's live day (2026-11-22). Triple Whale is the store side, always. Two gaps it cannot cover:
 *  - TW has the store but NO ad spend for the day (Yak: TW was never connected to its Meta account, so TW reads
 *    $0 spend while Meta spends ~$100 a day). Spend is platform-sourced anyway (tw-attribution-always), so Meta's
 *    own spend by the hour (hourly_insights, synced hourly) fills it and `spend_src` says so.
 *  - The brand has NO TW shop at all (VetriPaws). Spend comes from Meta, and sales are NOT KNOWN: `no_sales` is set
 *    and sales stay null, never 0, so the ladder can never read a $0 day as a cut. */
async function liveDay(env, request, acct) {
  const date = localDate(acct.tz);
  const metaHours = async () => {
    const { results } = await env.DB.prepare(
      `SELECT hour, SUM(spend) AS spend FROM hourly_insights WHERE act_id IN ${metaOf(1)} AND date = ?2 GROUP BY hour`,
    ).bind(acct.act_id, date).all();
    const arr = Array(24).fill(0); let n = 0;
    for (const r of results || []) if (r.hour >= 0 && r.hour <= 23) { arr[r.hour] = +r.spend || 0; n++; }
    return n ? arr : null;
  };
  if (!acct.tw_shop) {
    const m = await metaHours();
    const last = m ? m.reduce((l, v, i) => v > 0 ? i : l, -1) : -1;
    const hrs = Array.from({ length: Math.max(1, last + 1) }, (_, i) => ({ hour: i, sales: 0, spend: m ? m[i] : 0, orders: 0, meta: m ? m[i] : 0, google: 0 }));
    const spend = hrs.reduce((t, h) => t + h.spend, 0);
    return { date, hours: hrs, as_of: new Date().toISOString(), no_sales: 1, spend_src: 'meta',
      row: { date, sales: null, spend, orders: null, meta_spend: spend, google_spend: null, mer: null } };
  }
  const day = await twDay(env, request, acct, date);
  const h = day.hours || {}, hrs = hoursOf(day).map((x, i) => ({ ...x, orders: (h.orders || [])[i] || 0, meta: (h.fb_ads_spend || [])[i] || 0, google: (h.ga_adCost || [])[i] || 0 }));
  /* The brand's own cost rules price today's row too, the way seriesFor prices every stored day. None: unchanged. */
  const rules = (await loadCostRules(env, [acct.act_id]).catch(() => ({})))[acct.act_id] || [];
  const row = liveRow(acct, day, rules);
  /* 2026-11-27 (Yak, Black Friday): the fill keyed on TW's TOTAL spend, so Yak's $29 of Google spend blocked it and
     the War Room read $29 against $339 of real Meta spend (client update said $0, MER 21x). Key on TW's META spend:
     when TW has none, Meta's own hours replace the Meta part and every other channel TW has stays. */
  const twMeta = +(day.map && day.map.fb_ads_spend) || 0;
  if (twMeta > 0) return { date, hours: hrs, as_of: day.as_of, row };
  const m = await metaHours().catch(() => null);
  if (!m || !m.some(v => v > 0)) return { date, hours: hrs, as_of: day.as_of, row };
  const last = m.reduce((l, v, i) => v > 0 ? i : l, -1);
  while (hrs.length < last + 1) hrs.push({ hour: hrs.length, sales: 0, spend: 0, orders: 0, meta: 0, google: 0 });
  hrs.forEach((x, i) => { x.spend = Math.max(0, (+x.spend || 0) - (x.meta || 0)) + (m[i] || 0); x.meta = m[i] || 0; });
  const spend = hrs.reduce((t, x) => t + x.spend, 0), metaSpend = m.reduce((t, v) => t + v, 0);
  const out = row ? { ...row, spend, meta_spend: metaSpend, mer: spend > 0 && row.sales != null ? row.sales / spend : null } : row;
  return { date, hours: hrs, as_of: day.as_of, row: out, spend_src: 'meta' };
}
/** Today so far as ONE synthetic row, through the same dayEconomics as every
 *  stored day, so revenue means exactly what it means everywhere else. */
function liveRow(acct, day, rules) {
  const piv = {};
  for (const [k, v] of Object.entries(day.map || {})) piv[k] = { [day.date]: v };
  // Meta's own figure rides along so the strip can still say "Meta x . Google y".
  const fb = day.map ? day.map.fb_ads_spend : null;
  const meta = fb != null ? { [day.date]: { spend: fb } } : {};
  return dayEconomics(piv, meta, day.date, marginOverride(acct, monthOf(day.date)), rules);
}
/** Today's live row goes in PLACE of any stored row for the same day, never beside it (2026-11-26).
 *  The hourly Triple Whale sync can land a partial today in tw_daily, so seriesFor may already hold a row for
 *  today; pushing the live row next to it listed the day twice and summed it twice in every total. */
function liveReplaces(list, row) {
  for (let i = list.length - 1; i >= 0; i--) if (list[i].date === row.date) list.splice(i, 1);
  list.push(row);
  return list;
}
/** `to`, but never later than the brand's own yesterday. */
function wholeDaysTo(acct, to) {
  const yday = addDays(localDate(acct.tz), -1);
  return to > yday ? yday : to;
}
/** Revenue and ad spend hour by hour, blended. Revenue is Total Sales less tax,
 *  the same line as the day; tax by hour is subtracted when TW carries it. */
function hoursOf(day) {
  const h = day.hours || {};
  const sales = h.netSales || h.totalSales || [], tax = h.totalNetTaxes || [], spend = h.blendedAds || [];
  const n = day.hours_len || Math.max(sales.length, spend.length);
  if (!n) return [];
  return Array.from({ length: n }, (_, i) => ({ hour: i, sales: Math.max(0, (sales[i] || 0) - (tax[i] || 0)), spend: spend[i] || 0 }));
}

/** Does this client actually record what fulfillment costs them?/** Does this client actually record what fulfillment costs them?
 *  DIAGNOSTIC ONLY. Shipping charged to customers is already inside Triple Whale's
 *  netSales, so it cannot be netted back out - a client who bills for shipping and
 *  records no cost against it genuinely has overstated profit, and the honest move
 *  is to say so rather than to quietly adjust the revenue line.
 *
 *  ONLY `uncosted` IS A PROBLEM: money charged for delivery with NOTHING booked
 *  against it. That is an absence, and an absence is unambiguous.
 *
 *  A cost that EQUALS the charge is NOT flagged, on Cole's explicit instruction
 *  (2026-08-24), and do not re-add it. There used to be a `mirrored` verdict warning
 *  that an exactly-matching cost could not be a real rate - the delivery charge swings
 *  with destination and basket (Lucky ranges $2.00 to $34.67 per order) while a rate is
 *  a rule that would not follow it. The evidence still says that. It is not our call.
 *  The brand configures its own fulfillment costs in Triple Whale; if a figure comes
 *  through, it is the brand's figure and this tool reports it rather than second-
 *  guessing it. Flag what is MISSING, never what is merely surprising.
 */
function shippingMode(piv) {
  const total = m => Object.values(piv[m] || {}).reduce((a, b) => a + (b || 0), 0);
  const rev = total('totalShippingPrice'), cost = total('totalShippingCosts');
  const orders = total('totalOrders');
  // A day counts only when the customer was actually charged for delivery; days
  // with no shipping revenue match trivially at zero and would fake a mirror.
  let billed = 0, matched = 0;
  for (const [d, r] of Object.entries(piv.totalShippingPrice || {})) {
    if (!(r > 0)) continue;
    billed++;
    if (Math.abs((piv.totalShippingCosts?.[d] ?? 0) - r) < 0.005) matched++;
  }
  // How much the delivery CHARGE moves per order, day to day. This is the evidence
  // that separates a mirror from a genuine rate: Cole pushed back that a brand could
  // simply have configured its cost to equal the charge, which would make the match
  // legitimate. It cannot. What a customer pays varies with destination and basket -
  // Lucky ranges $2.00 to $34.67 per order - while a RATE is a rule (flat per order,
  // per kilo, per item) and cannot track those swings in lockstep. State the range and
  // let it make the argument, rather than asserting a cause we cannot observe.
  const perDay = [];
  for (const [d, r] of Object.entries(piv.totalShippingPrice || {})) {
    const o = piv.totalOrders?.[d];
    if (r > 0 && o > 0) perDay.push(r / o);
  }
  perDay.sort((a, b) => a - b);
  const per = n => orders > 0 ? n / orders : null;
  const base = {
    rev, cost, orders, billed_days: billed, matched_days: matched,
    rev_per_order: per(rev), cost_per_order: per(cost),
    charge_lo: perDay.length ? perDay[0] : null,
    charge_hi: perDay.length ? perDay[perDay.length - 1] : null,
  };
  if (rev <= 0 && cost <= 0) return { ...base, mode: 'none', note: 'no shipping billed or costed' };
  if (rev > 0 && cost <= 0) {
    return { ...base, mode: 'uncosted', note: `customers were charged ${Math.round(rev)} for shipping and Triple Whale records no fulfillment cost against any of it, so contribution margin is overstated by whatever delivery actually costs - add shipping rates in Triple Whale to close the gap` };
  }
  if (billed >= 10 && matched >= billed * 0.95) {
    // Deliberately falls through to `measured`. See the note above shippingMode().
  }
  return { ...base, mode: 'measured', note: rev >= cost ? `shipping makes ${Math.round(rev - cost)} over the window` : `shipping loses ${Math.round(cost - rev)} over the window` };
}

/** The same daily series with the flat-margin override deliberately ignored,
 *  so the Costs page can diagnose the real underlying cost data. */
async function seriesRaw(env, acct, from, to) {
  const piv = await pivot(env, acct, from, to);
  const { results: metaRows } = await env.DB.prepare(
    `SELECT date, SUM(spend) AS spend FROM daily_insights WHERE act_id IN ${metaOf(1)} AND date BETWEEN ?2 AND ?3 GROUP BY date`,
  ).bind(acct.act_id, from, to).all();
  const meta = Object.fromEntries(metaRows.map(r => [r.date, r]));
  /* The cost check grades the costs profit actually uses, so a brand's own rules ride along here too. */
  const rules = (await loadCostRules(env, [acct.act_id]).catch(() => ({})))[acct.act_id] || [];
  const rows = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const row = dayEconomics(piv, meta, d, null, rules);
    if (row) rows.push(row);
  }
  return rows;
}

/** Where each per-order cost comes from (Costs page, 2026-10-10): the last 30 whole days of Triple Whale's own
 *  figures (the override ignored, like the cost check), the margin override if one is set, and the cost check's
 *  verdict. Flags only what is MISSING (hard rule), never what is surprising. */
async function costSources(env, acct) {
  const to = addDays(localDate(acct.tz), -1), from = addDays(to, -29);
  const t = totals(await seriesRaw(env, acct, from, to));
  const h = await env.DB.prepare(`SELECT verdict, reason, days, checked_at FROM p_cost_health WHERE act_id = ?1`).bind(acct.act_id).first().catch(() => null);
  return { from, to, sales: t.sales, orders: t.orders, cogs: t.cogs, ship_cost: t.ship_cost, ship_rev: t.ship_rev, handling: t.handling, fees: t.fees,
    margin_pct: marginOverride(acct, monthOf(to)), verdict: h?.verdict || null, reason: h?.reason || null, checked_at: h?.checked_at || null };
}

const sum = (rows, get) => {
  let s = 0, any = false;
  for (const r of rows) { const v = get(r); if (v != null) { s += v; any = true; } }
  return any ? s : null;
};

function totals(rows) {
  const sales = sum(rows, r => r.sales), spend = sum(rows, r => r.spend);
  const newRev = sum(rows, r => r.new_rev), gp = sum(rows, r => r.gross_profit);
  const orders = sum(rows, r => r.orders), newOrders = sum(rows, r => r.new_orders), emailRev = sum(rows, r => r.email_rev);
  return {
    days: rows.length, sales, spend, new_rev: newRev, ret_rev: sum(rows, r => r.ret_rev),
    /* Orders and AOV (2026-10-05, Cole: "surprised the app doesn't have AOV"). One definition,
       the same as Reports and the Strategist: AOV = revenue / Triple Whale totalOrders. */
    orders, new_orders: newOrders, aov: orders ? sales / orders : null,
    new_aov: newOrders ? (newRev ?? 0) / newOrders : null,
    cac: spend != null && newOrders ? spend / newOrders : null,
    email_rev: emailRev, email_share: emailRev != null && sales > 0 ? emailRev / sales : null,
    total_sales: sum(rows, r => r.total_sales), tax: sum(rows, r => r.tax),
    net_sales: sum(rows, r => r.net_sales), ship_rev: sum(rows, r => r.ship_rev),
    cogs: sum(rows, r => r.cogs), ship_cost: sum(rows, r => r.ship_cost),
    /* the part of spend that is custom expenses marked "counts as ad spend" (expenses.js), and the platforms alone */
    ad_expense: sum(rows, r => r.ad_expense), base_spend: sum(rows, r => r.base_spend ?? r.spend),
    handling: sum(rows, r => r.handling), fees: sum(rows, r => r.fees), gross_profit: gp,
    meta_spend: sum(rows, r => r.meta_spend), google_spend: sum(rows, r => r.google_spend),
    mer: spend ? sales / spend : null,
    amer: newRev != null && spend ? newRev / spend : null,
    cm: gp != null && spend != null ? gp - spend : null,
    margin: sales > 0 && gp != null ? gp / sales : null,
    new_share: sales > 0 && newRev != null ? newRev / sales : null,
  };
}

/** CTC's whole frame is every number against a plan. Spread the month's goals
 *  across the days elapsed so month-to-date actuals have something to beat. */
function planFor(acct, ym, mtdRows) {
  const g = goalsFor(acct, ym);
  if (g.sales == null && g.spend == null) return null;
  const dim = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
  const elapsed = mtdRows.length;
  if (!elapsed) return null;
  const share = elapsed / dim;
  const sales = g.sales != null ? g.sales * share : null;
  const spend = g.spend != null ? g.spend * share : null;
  const margin = g.cm_pct ?? null;
  return {
    days: elapsed, days_in_month: dim, share,
    sales, spend,
    mer: sales != null && spend ? sales / spend : null,
    amer: g.amer ?? null,
    cm: sales != null && spend != null && margin != null ? sales * margin - spend : null,
    month: { sales: g.sales ?? null, spend: g.spend ?? null, amer: g.amer ?? null },
  };
}

/* ---------------- the forecast ("revenue cake") ----------------
 * CTC forecast bottom-up, most predictable layer first: returning customers are
 * the reliable base, paid acquisition is the volatile top, and they are explicit
 * that paid cannot be forecast precisely. We do the same with two ADDITIVE layers,
 * because those are the two our data actually decomposes into:
 *     newCustomerSales + rcRevenue = totalSales   (exactly, verified)
 * Email is NOT a third additive layer — Klaviyo-attributed revenue cuts across both
 * (for The Golf Sock it exceeds returning revenue on its own), so it is reported as
 * an overlay for context and never added in.
 */
function dowOf(d) { return new Date(d + 'T12:00:00Z').getUTCDay(); }

const prevMonth = ym => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
};
const daysInMonth = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();

/** Last N complete-ish months of real economics — the table you look at before
 *  agreeing next month's number. */
async function monthHistory(env, acct, upToYm, n = 6) {
  const months = [];
  let m = upToYm;
  for (let i = 0; i < n; i++) { months.unshift(m); m = prevMonth(m); }
  const from = `${months[0]}-01`;
  const to = `${upToYm}-${String(daysInMonth(upToYm)).padStart(2, '0')}`;
  const { rows, store } = await seriesFor(env, acct, from, to);
  const today = localDate(acct.tz);
  const out = months.map(ym => {
    const mr = rows.filter(r => r.date.startsWith(ym));
    if (!mr.length) return { month: ym, empty: true };
    const t = totals(mr);
    return {
      month: ym, days: mr.length, days_in_month: daysInMonth(ym),
      partial: ym === monthOf(today),
      sales: t.sales, spend: t.spend, new_rev: t.new_rev, returning: t.ret_rev,
      cm: t.cm, margin: t.margin, mer: t.mer, amer: t.amer, new_share: t.new_share,
    };
  });
  /* Where the store numbers came from (storesource.js). On the array itself: JSON leaves it out, callers read it. */
  out.store = store;
  return out;
}

/** The three ways of saying the same plan.
 *  Returning revenue is expected to arrive on its own; everything above it has to
 *  be bought at the client's trailing aMER. That single relationship lets you enter
 *  the plan from whichever end you actually think in:
 *    growth  — "up 10% on last month"      -> derives the spend it takes
 *    spend   — "we have $40k to spend"      -> derives the revenue that buys
 *    mer     — "we need to hit 2.5x"        -> derives both
 *  MER = (returning + spend x aMER) / spend, so spend = returning / (MER - aMER).
 *  A target MER at or below aMER is unreachable: returning revenue alone would have
 *  to be zero or negative. */
function planMath(mode, value, ctx, basisSales) {
  const dim = ctx.days_in_month;
  const expectedReturning = (ctx.returning_per_day ?? 0) * dim;
  const amer = ctx.amer ?? null;
  let goalSales = null, requiredSpend = null, unreachable = null;

  if (mode === 'spend') {
    requiredSpend = Math.max(0, value);
    goalSales = expectedReturning + (amer ? requiredSpend * amer : 0);
  } else if (mode === 'mer') {
    if (amer == null || value <= amer) {
      unreachable = amer != null
        ? `A ${value.toFixed(2)}x MER is not reachable while acquisition runs at ${amer.toFixed(2)}x: blended MER can only exceed aMER by whatever returning customers add on top.`
        : 'No acquisition efficiency measured yet, so a MER target cannot be costed.';
      requiredSpend = null; goalSales = null;
    } else {
      requiredSpend = expectedReturning / (value - amer);
      goalSales = value * requiredSpend;
    }
  } else {
    goalSales = basisSales * (1 + value);
    const newNeeded = Math.max(0, goalSales - expectedReturning);
    requiredSpend = amer ? newNeeded / amer : null;
  }

  const newNeeded = goalSales != null ? Math.max(0, goalSales - expectedReturning) : null;
  const margin = ctx.margin ?? null;
  const expectedCm = margin != null && requiredSpend != null && goalSales != null
    ? goalSales * margin - requiredSpend : null;
  return {
    mode, input: value, unreachable,
    sales: goalSales, expected_returning: expectedReturning, new_needed: newNeeded,
    required_spend: requiredSpend,
    growth_pct: goalSales != null && basisSales ? goalSales / basisSales - 1 : null,
    implied_mer: requiredSpend && goalSales != null ? goalSales / requiredSpend : null,
    expected_cm: expectedCm,
    expected_cm_margin: expectedCm != null && goalSales ? expectedCm / goalSales : null,
  };
}

/** The month cut into weeks. A bad Tuesday should not cause a panic; a bad week
 *  should. Weeks are calendar-aligned to the month, not to Sundays, so the first
 *  and last are usually short — the target is scaled to the days they contain. */
function weekBuckets(rows, ym, dim, goals, retPerDay, amer) {
  const byDate = Object.fromEntries(rows.map(r => [r.date, r]));
  const dayTarget = goals.sales != null ? goals.sales / dim : null;
  const out = [];
  for (let start = 1; start <= dim; start += 7) {
    const end = Math.min(start + 6, dim);
    const days = [];
    for (let d = start; d <= end; d++) days.push(`${ym}-${String(d).padStart(2, '0')}`);
    const actualDays = days.filter(d => byDate[d]?.sales != null);
    const sales = actualDays.reduce((a, d) => a + byDate[d].sales, 0);
    const spend = actualDays.reduce((a, d) => a + (byDate[d].spend ?? 0), 0);
    const target = dayTarget != null ? dayTarget * days.length : null;
    out.push({
      from: days[0], to: days[days.length - 1], days: days.length,
      days_done: actualDays.length,
      complete: actualDays.length === days.length,
      target,
      // Part-week comparison has to be against the days actually elapsed, or a week
      // in progress always looks like a miss.
      target_to_date: dayTarget != null ? dayTarget * actualDays.length : null,
      sales: actualDays.length ? sales : null,
      spend: actualDays.length ? spend : null,
    });
  }
  return out;
}

async function forecastFor(env, acct, ym) {
  const today = localDate(acct.tz);
  const dim = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
  const monthStart = `${ym}-01`;
  const monthEnd = `${ym}-${String(dim).padStart(2, '0')}`;
  const lastActual = today > monthEnd ? monthEnd : addDays(today, -1);
  const tFrom = addDays(lastActual, -27);          // trailing 28 full days

  // Reuse the same day model the rest of the tool uses, so revenue means exactly
  // what it means everywhere else (net sales + shipping, gated) and the forecast
  // can never drift onto a different basis from the numbers it is compared against.
  const { rows, store } = await seriesFor(env, acct, tFrom, monthEnd);
  const byDate = Object.fromEntries(rows.map(r => [r.date, r]));
  const trailing = rows.filter(r => r.date >= tFrom && r.date <= lastActual);
  if (!trailing.length) return null;

  // Returning is the predictable base, so give it a day-of-week shape.
  const retByDow = Array.from({ length: 7 }, () => []);
  let tNew = 0, tSpend = 0, tEmail = 0, tSales = 0;
  const piv = await pivot(env, acct, tFrom, lastActual);
  for (const r of trailing) {
    if (r.ret_rev != null) retByDow[dowOf(r.date)].push(r.ret_rev);
    tNew += r.new_rev ?? 0;
    tSpend += r.spend ?? 0;
    tSales += r.sales ?? 0;
    tEmail += piv.klaviyoPlacedOrderSales?.[r.date] ?? 0;
  }
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const retAll = mean(retByDow.flat()) ?? 0;
  const retFor = d => mean(retByDow[dowOf(d)]) ?? retAll;
  const amer = tSpend > 0 ? tNew / tSpend : null;       // trailing acquisition efficiency
  const spendPerDay = tSpend / trailing.length;

  // Month to date, actual.
  const mtdRows = rows.filter(r => r.date >= monthStart && r.date <= lastActual);
  const mtd = {
    sales: mtdRows.reduce((a, r) => a + (r.sales ?? 0), 0),
    new_rev: mtdRows.reduce((a, r) => a + (r.new_rev ?? 0), 0),
    returning: mtdRows.reduce((a, r) => a + (r.ret_rev ?? 0), 0),
    spend: mtdRows.reduce((a, r) => a + (r.spend ?? 0), 0),
  };

  // Forward: returning from its own pattern, new from the spend we intend to run.
  const goals = goalsFor(acct, ym);
  const remaining = [];
  for (let d = addDays(lastActual, 1); d <= monthEnd; d = addDays(d, 1)) remaining.push(d);
  const spendLeft = goals.spend != null ? Math.max(0, goals.spend - mtd.spend) : null;
  const plannedPerDay = spendLeft != null && remaining.length ? spendLeft / remaining.length : spendPerDay;
  let expRet = 0, expNew = 0;
  for (const d of remaining) {
    expRet += retFor(d);
    expNew += amer != null ? plannedPerDay * amer : 0;
  }
  const expSpend = plannedPerDay * remaining.length;

  // Two scenarios, because they can differ a lot and the difference is the point:
  // spending the rest of the budget, versus carrying on at the current pace.
  let paceRet = 0, paceNew = 0;
  for (const d of remaining) {
    paceRet += retFor(d);
    paceNew += amer != null ? spendPerDay * amer : 0;
  }
  const projected = mtd.sales + expRet + expNew;
  const projectedAtPace = mtd.sales + paceRet + paceNew;
  const goal = goals.sales ?? null;

  // Showing that you are off pace is only half the job. This is the other half:
  // what it would actually take from here. Returning revenue arrives on its own,
  // so the shortfall has to be bought with new customers, which costs spend.
  let toHit = null;
  if (goal != null && remaining.length) {
    const shortfall = goal - mtd.sales;
    const perDay = shortfall / remaining.length;
    const newPerDay = perDay - (retAll || 0);
    const spendNeeded = amer && newPerDay > 0 ? newPerDay / amer : null;
    toHit = {
      revenue_per_day: perDay,
      new_per_day: newPerDay,
      spend_per_day: spendNeeded,
      spend_ramp: spendNeeded != null && spendPerDay > 0 ? spendNeeded / spendPerDay : null,
      already_there: shortfall <= 0,
      // If returning alone covers it, no extra spend is needed at all.
      covered_by_returning: newPerDay <= 0,
    };
  }
  return {
    month: ym, days_in_month: dim, days_elapsed: mtdRows.length, days_remaining: remaining.length,
    basis: {
      days: trailing.length, from: tFrom, to: lastActual,
      amer, spend_per_day: spendPerDay, returning_per_day: retAll,
      email_share: tSales > 0 ? tEmail / tSales : null, email_connected: tEmail > 0,
    },
    mtd,
    expected: { returning: expRet, new_rev: expNew, spend: expSpend, sales: expRet + expNew },
    projected, goal,
    gap: goal != null ? projected - goal : null,
    at_current_pace: {
      sales: projectedAtPace,
      spend: mtd.spend + spendPerDay * remaining.length,
      gap: goal != null ? projectedAtPace - goal : null,
    },
    planned_spend_per_day: plannedPerDay,
    spend_ramp: spendPerDay > 0 ? plannedPerDay / spendPerDay : null,
    to_hit: toHit,
    weeks: weekBuckets(rows, ym, dim, goals, retAll, amer),
    ...storeTag(store),
  };
}

/** Run a ShopifyQL query against one shop and return its rows as objects.
 *
 *  `shopifyqlQuery` is granted by read_reports, and it answers with
 *  `{ tableData: { columns, rows }, parseErrors }` - a bad query returns
 *  parseErrors and a NULL tableData rather than an HTTP error, so both have to be
 *  checked or a typo reads as "no data" and silently wipes a cohort table.
 */
async function shopifyql(shop, token, query) {
  const res = await fetch(`https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
    body: JSON.stringify({
      query: `query($q: String!) { shopifyqlQuery(query: $q) {
        tableData { columns { name dataType } rows } parseErrors } }`,
      variables: { q: query },
    }),
  });
  if (!res.ok) throw new Error(`Shopify returned ${res.status}`);
  const b = await res.json().catch(() => ({}));
  if (b.errors?.length) throw new Error(b.errors.map(e => e.message).join('; '));
  const r = b?.data?.shopifyqlQuery;
  if (r?.parseErrors?.length) throw new Error(r.parseErrors.join('; '));
  const td = r?.tableData;
  if (!td) throw new Error('no data returned');
  // rows come back as objects keyed by column name, values as strings.
  return { columns: td.columns.map(c => c.name), rows: td.rows || [] };
}

/** Pull cohorts for one connected shop and write them to `p_cohorts`.
 *
 *  Two queries, both VERIFIED against a live store (Lucky Golf, 2026-08-24) rather
 *  than inferred from the schema docs:
 *
 *   1. `FROM customers ... GROUP BY month` - in this dataset a row IS a customer and
 *      `month` is the month of their FIRST order, which is exactly a cohort. SINCE /
 *      UNTIL filters WHICH customers by that first-order date; it does NOT window the
 *      measures. Checked by running the same query at -400d and -30d: the 2026-08
 *      cohort returned 318 customers / $49,335.9097 / 340 orders in both, so
 *      `total_amount_spent` and `total_number_of_orders` are the customers' ALL-TIME
 *      figures. That is what `p_cohorts.lifetime_*` means, so no adjustment is needed.
 *   2. The same query filtered to `customer_number_of_orders > 1` gives how many of
 *      each cohort ever came back. There is no single metric for this.
 *
 *  Sanity of the result on real data: Lucky's July 2025 cohort repeats at 16.1% while
 *  the fresh 2026-08 one sits at 6.0% - older cohorts have had longer to return, which
 *  is the whole point of the card and a useful smell test if these ever look flat.
 */
async function syncCohorts(env, row) {
  const { shop, act_id } = row;
  const access_token = await shopToken(env, shop);
  if (!access_token) throw new Error('the store has to open the Mobius Digital app in Shopify once to reconnect');

  const WINDOW = 'SINCE -1095d UNTIL today';        // three years back
  const base = await shopifyql(shop, access_token,
    `FROM customers SHOW new_customer_records, total_amount_spent, total_number_of_orders `
    + `GROUP BY month ${WINDOW} ORDER BY month ASC`);
  const repeat = await shopifyql(shop, access_token,
    `FROM customers SHOW new_customer_records GROUP BY month `
    + `WHERE customer_number_of_orders > 1 ${WINDOW} ORDER BY month ASC`);

  const ym = v => String(v ?? '').slice(0, 7);      // "2026-08-01" -> "2026-08"
  const repeatBy = {};
  for (const r of repeat.rows) repeatBy[ym(r.month)] = +r.new_customer_records || 0;

  const out = [];
  for (const r of base.rows) {
    const m = ym(r.month);
    if (!/^\d{4}-\d{2}$/.test(m)) continue;
    const customers = +r.new_customer_records || 0;
    if (!customers) continue;
    out.push({
      month: m, customers,
      repeat_customers: repeatBy[m] ?? 0,
      lifetime_spend: +r.total_amount_spent || 0,
      lifetime_orders: +r.total_number_of_orders || 0,
    });
  }
  // Never let an empty or partial answer delete a good table. A shop with genuinely
  // no customers has nothing worth writing either way.
  if (!out.length) return { shop, act_id, months: 0, skipped: 'no cohort rows returned' };

  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  await env.DB.batch(out.map(c => env.DB.prepare(
    `INSERT INTO p_cohorts (act_id, cohort_month, customers, repeat_customers,
       lifetime_spend, lifetime_orders, as_of) VALUES (?1,?2,?3,?4,?5,?6,?7)
     ON CONFLICT(act_id, cohort_month) DO UPDATE SET customers = excluded.customers,
       repeat_customers = excluded.repeat_customers, lifetime_spend = excluded.lifetime_spend,
       lifetime_orders = excluded.lifetime_orders, as_of = excluded.as_of`,
  ).bind(act_id, c.month, c.customers, c.repeat_customers, c.lifetime_spend, c.lifetime_orders, now)));

  await env.DB.prepare(`UPDATE p_shopify SET last_sync_at = ?2 WHERE shop = ?1`)
    .bind(shop, now).run().catch(() => {});
  return { shop, act_id, months: out.length, as_of: now };
}

/* ---------------- real cohorts ----------------
 * Unlike the Customers tab, this IS cohort analysis: customers grouped by the month
 * of their FIRST order and followed forward. It needs per-customer history, which
 * Triple Whale does not have, so it comes from Shopify and only exists for stores
 * that have connected. Everything else on that tab keeps working without it.
 *
 * The question it answers that nothing else can: does a customer become worth more
 * over time? "We can pay more for customers because they come back" is the most
 * common justification for a higher CAC, and it is only true if the curve says so.
 */
async function cohorts(env, acct) {
  const { results } = await env.DB.prepare(
    `SELECT * FROM p_cohorts WHERE act_id = ?1 ORDER BY cohort_month`,
  ).bind(acct.act_id).all().catch(() => ({ results: [] }));
  if (!results.length) return { account: pubAccount(acct), connected: false, rows: [] };

  const today = localDate(acct.tz);
  const thisYm = monthOf(today);
  const ageOf = ym => {
    const [ay, am] = ym.split('-').map(Number), [ty, tm] = thisYm.split('-').map(Number);
    return (ty - ay) * 12 + (tm - am);
  };

  // CAC for the month each cohort was acquired, from the ad spend and new-customer
  // orders we already sync. Pairing a Shopify LTV with a Triple Whale CAC is the
  // whole point - neither source can produce both.
  const from = `${results[0].cohort_month}-01`;
  const piv = await pivot(env, acct, from, today);
  const monthly = {};
  for (const metric of ['blendedAds', 'newCustomersOrders']) {
    for (const [d, v] of Object.entries(piv[metric] || {})) {
      const m = monthOf(d);
      (monthly[m] ??= { spend: 0, newOrders: 0 })[metric === 'blendedAds' ? 'spend' : 'newOrders'] += v || 0;
    }
  }

  const rows = results.map(r => {
    const age = ageOf(r.cohort_month);
    const mm = monthly[r.cohort_month];
    const cac = mm && mm.newOrders > 0 ? mm.spend / mm.newOrders : null;
    const ltv = r.customers > 0 ? r.lifetime_spend / r.customers : null;
    return {
      month: r.cohort_month, age_months: age,
      customers: r.customers, repeat_customers: r.repeat_customers,
      repeat_rate: r.customers > 0 ? r.repeat_customers / r.customers : null,
      ltv, orders_per_customer: r.customers > 0 ? r.lifetime_orders / r.customers : null,
      cac, ltv_cac: ltv != null && cac ? ltv / cac : null,
      // A cohort acquired last month has had no chance to come back. Comparing it
      // with a year-old cohort is the classic way to misread a retention curve.
      mature: age >= 9,
    };
  });

  const mature = rows.filter(r => r.mature && r.ltv != null);
  const fresh = rows.filter(r => r.age_months <= 1 && r.ltv != null);
  const avg = (a, k) => (a.length ? a.reduce((x, r) => x + r[k], 0) / a.length : null);
  const matureLtv = avg(mature, 'ltv'), freshLtv = avg(fresh, 'ltv');
  const matureCac = avg(mature.filter(r => r.cac != null), 'cac');

  return {
    account: pubAccount(acct), connected: true,
    as_of: results[0].as_of, rows,
    summary: {
      mature_ltv: matureLtv, fresh_ltv: freshLtv,
      mature_repeat: avg(mature, 'repeat_rate'), fresh_repeat: avg(fresh, 'repeat_rate'),
      // How much a customer gains in value by coming back. If this is small, the
      // first order IS the lifetime value and CAC has to stand on its own.
      // Kept for display, but NOT the headline - it compares different cohorts.
      ltv_vs_fresh: matureLtv != null && freshLtv ? matureLtv / freshLtv - 1 : null,
      // The robust one: share of a matured cohort's purchases that came after the
      // first order. Measured within the cohort, so cohort quality cannot skew it.
      orders_per_customer: avg(mature, 'orders_per_customer'),
      repeat_uplift: (() => { const o = avg(mature, 'orders_per_customer'); return o != null ? o - 1 : null; })(),
      cac: matureCac, ltv_cac: matureLtv != null && matureCac ? matureLtv / matureCac : null,
      mature_months: mature.length,
    },
  };
}

/* ---------------- customer unit economics ----------------
 * Triple Whale exposes no cohort table and no CAC, so this is NOT cohort analysis
 * and must never be labeled as such - we cannot follow a January cohort through
 * the year without order-level customer data. What we CAN do, from metrics already
 * synced, is answer the question that actually drives a plan: what does a new
 * customer cost, what do they spend, and does their first order pay that back?
 *
 *   CAC            = ad spend / new-customer orders
 *   first-order AOV= new-customer revenue / new-customer orders
 *   first-order CM = AOV x product margin - CAC
 *
 * When first-order CM is positive the client is profitable on day one and can afford
 * to bid harder. When it is negative the business depends on people coming back, and
 * the repeat share below is the number that has to hold up.
 */
/* `range` is the period bar's explicit window when it has one. Without it the
   window is the old "N days ending yesterday", unchanged. Needed because
   "Last month" and a custom range cannot be written as a day count. */
async function customerEconomics(env, acct, months = 6, days = 30, range = null) {
  const today = localDate(acct.tz);
  const thisYm = monthOf(today);
  const list = [];
  let m = thisYm;
  for (let i = 0; i < months; i++) { list.unshift(m); m = prevMonth(m); }
  const to = range?.to || addDays(today, -1);
  const winFrom = range?.from || addDays(today, -days);
  const monthsFrom = `${list[0]}-01`;
  const from = winFrom < monthsFrom ? winFrom : monthsFrom;
  const { rows, margin_pct, store, piv } = await seriesFor(env, acct, from, to);

  const byMonth = {};
  for (const r of rows) (byMonth[monthOf(r.date)] ??= []).push(r);

  const month = ym => {
    const rs = byMonth[ym] || [];
    if (!rs.length) return { month: ym, empty: true };
    const sum = get => rs.reduce((a, r) => a + (get(r) ?? 0), 0);
    const dsum = metric => rs.reduce((a, r) => a + (piv[metric]?.[r.date] ?? 0), 0);
    const spend = sum(r => r.spend);
    const newOrders = dsum('newCustomersOrders');
    const totalOrders = dsum('totalOrders');
    // Triple Whale does not send returning-customer orders for these shops, so it is
    // derived. Guarded against a negative when the two metrics disagree slightly.
    const retOrders = Math.max(0, totalOrders - newOrders);
    const newRev = sum(r => r.new_rev);
    const retRev = sum(r => r.ret_rev);
    const sales = sum(r => r.sales);
    const gp = sum(r => r.gross_profit);
    const margin = sales > 0 ? gp / sales : null;
    const cac = newOrders > 0 ? spend / newOrders : null;
    const newAov = newOrders > 0 ? newRev / newOrders : null;
    const firstOrderGp = newAov != null && margin != null ? newAov * margin : null;
    return {
      month: ym, partial: ym === thisYm, days: rs.length,
      spend, sales, margin,
      new_orders: newOrders, returning_orders: retOrders, total_orders: totalOrders,
      new_rev: newRev, returning_rev: retRev,
      cac, new_aov: newAov,
      returning_aov: retOrders > 0 ? retRev / retOrders : null,
      // The whole point: does the first order cover what the customer cost to buy?
      first_order_gp: firstOrderGp,
      first_order_cm: firstOrderGp != null && cac != null ? firstOrderGp - cac : null,
      payback: firstOrderGp != null && cac > 0 ? firstOrderGp / cac : null,
      repeat_share: totalOrders > 0 ? retOrders / totalOrders : null,
    };
  };

  const series = list.map(month);
  // Headline follows the range picker. Repeat share counts ORDERS placed inside the
  // window - it is not cohort-based, so a shorter window does not bias it, it just
  // makes it noisier for a low-volume client. new_orders is surfaced so the UI can
  // warn when the sample is too small to lean on.
  const win = rows.filter(r => r.date >= winFrom);
  const wsum = get => win.reduce((a, r) => a + (get(r) ?? 0), 0);
  const wd = metric => win.reduce((a, r) => a + (piv[metric]?.[r.date] ?? 0), 0);
  const wNewOrders = wd('newCustomersOrders'), wTotalOrders = wd('totalOrders');
  const agg = {
    spend: wsum(r => r.spend), newOrders: wNewOrders,
    retOrders: Math.max(0, wTotalOrders - wNewOrders), totalOrders: wTotalOrders,
    newRev: wsum(r => r.new_rev), retRev: wsum(r => r.ret_rev),
    sales: wsum(r => r.sales), gp: wsum(r => r.gross_profit),
  };

  const margin = agg.sales > 0 ? agg.gp / agg.sales : null;
  const cac = agg.newOrders > 0 ? agg.spend / agg.newOrders : null;
  const newAov = agg.newOrders > 0 ? agg.newRev / agg.newOrders : null;
  const firstGp = newAov != null && margin != null ? newAov * margin : null;
  return {
    account: pubAccount(acct), months: list, margin_pct,
    window: { days, from: winFrom, to },
    headline: {
      cac, new_aov: newAov, margin,
      first_order_gp: firstGp,
      first_order_cm: firstGp != null && cac != null ? firstGp - cac : null,
      payback: firstGp != null && cac > 0 ? firstGp / cac : null,
      repeat_share: agg.totalOrders > 0 ? agg.retOrders / agg.totalOrders : null,
      returning_aov: agg.retOrders > 0 ? agg.retRev / agg.retOrders : null,
      new_orders: agg.newOrders, returning_orders: agg.retOrders,
      // The revenue split, which used to live on the Profit tab. It belongs here:
      // it is the same question as repeat share, measured in money instead of orders.
      new_rev: agg.newRev, returning_rev: agg.retRev,
      new_rev_share: agg.newRev + agg.retRev > 0 ? agg.newRev / (agg.newRev + agg.retRev) : null,
      // The whole-store side of the goals table (2026-10-19): any order, not only first orders. Paid orders, the
      // same AOV definition as P&L (revenue / totalOrders); MER = revenue / blended spend.
      spend: agg.spend, sales: agg.sales, orders: agg.totalOrders,
      aov: agg.totalOrders > 0 ? agg.sales / agg.totalOrders : null,
      cpa: agg.totalOrders > 0 && agg.spend > 0 ? agg.spend / agg.totalOrders : null,
      mer: agg.spend > 0 ? agg.sales / agg.spend : null,
      // Fewer than ~50 new customers makes CAC and payback too noisy to act on.
      thin: agg.newOrders < 50,
    },
    series,
    ...storeTag(store),
  };
}

/* ---------------- the customer journey (2026-10-05) ----------------
 * Built on tw_orders: one row per order from Triple Whale's journeys (customer, day, money,
 * the cart's products, the last-platform-click source), written by the account-health worker
 * and backfilled 400 days. It answers what the Customers page is for, as a CMO asks it:
 *   what is a customer worth over time (LTV at 30/60/90/180/365 days), against what we paid
 *   for them (CAC), how many come back and how fast, what they buy first and next, and whether
 *   repeat orders arrive on their own or are bought again with ads.
 * Rules: a customer is "matured" for a horizon only when that many days have passed since the
 * first order, so young cohorts never drag an average down. Customers first seen in the first
 * 60 days of history may have bought before the data starts, so they are kept out of the
 * averages (uncertain) and the page says so. Guest orders (no customer id) count as orders but
 * cannot join a cohort. Products are the cart's add-to-cart events, not the receipt: a signal,
 * labeled as one, until Shopify is connected.
 */
const LTV_HORIZONS = [30, 60, 90, 180, 365];
/* Days from first to second order, binned (v6 Customers > Value, 2026-12-01). Same lines in engine/worker/src/store/journey.js. */
const GAP_BINS = [[0, 7], [8, 30], [31, 60], [61, 90], [91, 180], [181, 365], [366, null]];
const gapBuckets = repeaters => GAP_BINS.map(([from, to]) => ({ from, to, customers: repeaters.filter(c => c.gap >= from && (to == null || c.gap <= to)).length }));

/* Repeat timing by order number (Wellcopy style): for the 2nd, 3rd and 4th order, the days since the order before it,
   in the same bins, with the median. Additive: gap_buckets above stays the 2nd order. */
/* equal 15 day bins to 180, then 180+, so the bars can be drawn at equal width honestly */
const ORDER_BINS = [...Array.from({ length: 12 }, (_, i) => [i * 15, i * 15 + 14]), [180, null]];
const gapByOrder = people => [2, 3, 4].map(n => {
  const g = people.filter(c => c.orders.length >= n).map(c => dayDiff(c.orders[n - 2].date, c.orders[n - 1].date));
  /* by_day (2026-12-06, v7 Customers "by day and by week"): people by days since the order before, slot i = i days,
     the last slot (365) holds 365 or more, so the page can draw days or weeks without a second read */
  const byDay = new Array(366).fill(0);
  for (const d of g) byDay[Math.max(0, Math.min(365, d))]++;
  /* from the first order (2026-12-14, Cole: "is it from the first order to the fourth?"): the same people, days from
     their FIRST order to this one, so the page can switch between "since the order before" and "since the first" */
  const f = people.filter(c => c.orders.length >= n).map(c => dayDiff(c.orders[0].date, c.orders[n - 1].date));
  const firstByDay = new Array(366).fill(0);
  for (const d of f) firstByDay[Math.max(0, Math.min(365, d))]++;
  return { order: n, customers: g.length, median_days: median(g), buckets: ORDER_BINS.map(([from, to]) => ({ from, to, customers: g.filter(d => d >= from && (to == null || d <= to)).length })), by_day: byDay,
    first_median_days: median(f), first_by_day: firstByDay };
});
async function productTitles(env, acct, ids) {
  if (!acct.tw_shop || !ids.length) return {};
  const key = `productTitles:${acct.act_id}`;
  /* Retired products (an old Carver id with 2,000 first orders) are not in the public
     listing. settings productNames:<act> = {"<id>": "name"} names them by hand and wins.
     Both settings rows are read at the same time (2026-12-07, the store read's speed pass). */
  const setting = (k, none) => env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(k).first().then(row => (row ? JSON.parse(row.value) : none)).catch(() => none);
  let [cache, manual] = await Promise.all([setting(key, null), setting(`productNames:${acct.act_id}`, {})]);
  /* prices ride along (review 2026-12-01): the lowest variant price, for the products table's gift and add-on mark */
  /* types ride along too (2026-12-02): the store's product type, for the category view of what customers buy next */
  /* and the store status (2026-12-02): 'active' for every product in the public listing, the Admin API's own status
     (active / archived / draft) for the rest it asks, and 'deleted' for an id the Admin API answered with nothing.
     No status means sold (productflow isRetired). `asked` keeps the ids the Admin API was asked about today (answered
     or not), so a copy is fresh only when every id has a status or was asked: a title carried from yesterday never
     skips the question. */
  const known = id => !/^\d+$/.test(id) || id in cache.status || (cache.asked && id in cache.asked);
  const fresh = cache && cache.at && cache.prices && cache.types && cache.status && Date.now() - cache.at < 24 * 3600e3 && ids.map(String).every(id => (id in cache.map || id in manual) && known(id));
  if (fresh) return { ...cache.map, ...manual };
  const map = { ...(cache?.map || {}) }, prices = { ...(cache?.prices || {}) }, types = { ...(cache?.types || {}) };
  /* statuses read today carry over (a second read for a few more ids keeps the Admin API's answers); an older copy's
     statuses are dropped, so a product archived since is never still read as sold */
  const today = cache && cache.status && Date.now() - cache.at < 24 * 3600e3;
  const status = { ...(today ? cache.status : {}) }, asked = { ...(today && cache.asked ? cache.asked : {}) };
  const low = vs => { const p = (vs || []).map(v => +v.price).filter(Number.isFinite); return p.length ? Math.min(...p) : null; };
  for (let page = 1; page <= 4; page++) {
    const r = await fetch(`https://${acct.tw_shop}/products.json?limit=250&page=${page}`, { headers: { 'User-Agent': 'Mozilla/5.0 Locus' } }).catch(() => null);
    if (!r || !r.ok) break;
    const j = await r.json().catch(() => null);
    if (!j || !Array.isArray(j.products)) break;
    const ps = j.products;
    for (const p of ps) if (p.id != null) { map[String(p.id)] = p.title || ''; status[String(p.id)] = 'active'; const lp = low(p.variants); if (lp != null) prices[String(p.id)] = lp; if (p.product_type) types[String(p.id)] = String(p.product_type); }
    if (ps.length < 250) break;
  }
  /* NUM-8 (2026-12-01): an unlisted product (Grunk's "Free Unlimited Return" protection line, its top row) is not in the
     public listing and read "Product 10566101139649". Ask the store's own Admin API (Locus's Shopify app, read_products)
     for the ids still missing. No app token: they stay as they were. */
  /* hand-named ids are asked too (their status still says whether they are sold); in batches of 50 (the nodes limit) */
  const missing = ids.map(String).filter(id => !(id in status) && /^\d+$/.test(id));
  if (missing.length) {
    const tok = await shopToken(env, acct.tw_shop).catch(() => null);
    for (const id of missing) asked[id] = 1;
    for (let i = 0; tok && i < missing.length; i += 50) {
      const batch = missing.slice(i, i + 50);
      const d = await shopGql(fetch, acct.tw_shop, tok)(`query($ids: [ID!]!) { nodes(ids: $ids) { ... on Product { legacyResourceId title status productType priceRangeV2 { minVariantPrice { amount } } } } }`,
        { ids: batch.map(id => `gid://shopify/Product/${id}`) }).catch(() => null);
      if (!d || !Array.isArray(d.nodes)) continue;                 /* an Admin error: no status, so they stay sold */
      /* the store answered and has no such product: deleted, so not sold */
      const got = new Set(d.nodes.filter(n => n && n.legacyResourceId).map(n => String(n.legacyResourceId)));
      for (const id of batch) if (!got.has(id)) status[id] = 'deleted';
      for (const n of d.nodes) if (n && n.legacyResourceId) {
        map[String(n.legacyResourceId)] = n.title || '';
        if (n.status) status[String(n.legacyResourceId)] = String(n.status).toLowerCase();
        if (n.productType) types[String(n.legacyResourceId)] = String(n.productType);
        const amt = +(n.priceRangeV2 && n.priceRangeV2.minVariantPrice && n.priceRangeV2.minVariantPrice.amount);
        if (Number.isFinite(amt)) prices[String(n.legacyResourceId)] = amt;
      }
    }
  }
  /* review 2026-12-02: an id neither listing knows (a retired product) is kept as a miss ('' reads as retired), so the
     next load within the day is fresh instead of reading the store again */
  for (const id of ids.map(String)) if (!(id in map) && !(id in manual)) map[id] = '';
  try { await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(key, JSON.stringify({ at: Date.now(), map, prices, types, status, asked })).run(); } catch { /* cache only */ }
  return { ...map, ...manual };
}
/** The brand's own product categories (account-health categories.js, settings productCategories:<brand>), or null. */
async function productCategorySet(env, act) {
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(`productCategories:${act}`).first().catch(() => null);
  try { return row ? JSON.parse(row.value) : null; } catch { return null; }
}
/** The store product type of each product id that productTitles has read (its cached copy), { id: type }. */
async function productTypes(env, acct, ids) {
  if (!acct.tw_shop || !ids.length) return {};
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(`productTitles:${acct.act_id}`).first().catch(() => null);
  let c = null; try { c = row ? JSON.parse(row.value) : null; } catch { c = null; }
  const out = {}; for (const id of ids) if (c && c.types && c.types[String(id)]) out[String(id)] = c.types[String(id)];
  return out;
}
/** The store status of every product productTitles has read (its cached copy): { statuses: { id: 'active' | 'archived'
 *  | 'draft' | 'deleted' } } ({} on an older copy: then only the name and a missing title say a product is retired). */
async function productStatuses(env, acct) {
  if (!acct.tw_shop) return { statuses: {} };
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(`productTitles:${acct.act_id}`).first().catch(() => null);
  let c = null; try { c = row ? JSON.parse(row.value) : null; } catch { c = null; }
  return { statuses: (c && c.status) || {} };
}
/** The lowest variant price of each product id that productTitles has read (its cached copy), { id: price }. */
async function productPrices(env, acct, ids) {
  if (!acct.tw_shop || !ids.length) return {};
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(`productTitles:${acct.act_id}`).first().catch(() => null);
  let c = null; try { c = row ? JSON.parse(row.value) : null; } catch { c = null; }
  const out = {}; for (const id of ids) if (c && c.prices && c.prices[String(id)] != null) out[String(id)] = +c.prices[String(id)];
  return out;
}
const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400e3);

async function customerJourney(env, acct, winFrom, winTo) {
  const { results } = await env.DB.prepare(`SELECT order_id, customer_id, date, total, products_json, source FROM tw_orders WHERE act_id = ?1 ORDER BY date, order_id`)
    .bind(acct.act_id).all().catch(() => ({ results: [] }));
  const rows = results || [];
  if (!rows.length) return { have: false, reason: 'No order history from Triple Whale yet. It fills in overnight once the brand has a Triple Whale shop.' };
  const histFrom = rows[0].date, histTo = rows[rows.length - 1].date;
  const histDays = dayDiff(histFrom, histTo) + 1;
  const reliableFrom = addDays(histFrom, 60);
  const today = localDate(acct.tz);

  const cust = new Map(); let guestOrders = 0, guestRev = 0;
  for (const r of rows) {
    if (!r.customer_id) { guestOrders++; guestRev += r.total || 0; continue; }
    let c = cust.get(r.customer_id);
    if (!c) { c = { id: r.customer_id, orders: [] }; cust.set(r.customer_id, c); }
    c.orders.push({ date: r.date, total: r.total || 0, products: r.products_json ? JSON.parse(r.products_json) : [], source: r.source || 'organic' });
  }
  const people = [...cust.values()];
  for (const c of people) {
    c.first = c.orders[0].date; c.n = c.orders.length; c.rev = c.orders.reduce((a, o) => a + o.total, 0);
    c.certain = c.first >= reliableFrom;
    c.age = dayDiff(c.first, histTo);
    c.gap = c.n > 1 ? dayDiff(c.first, c.orders[1].date) : null;
    c.at = {}; for (const h of LTV_HORIZONS) c.at[h] = c.age >= h ? c.orders.filter(o => dayDiff(c.first, o.date) <= h).reduce((a, o) => a + o.total, 0) : null;
    c.repeatAt = {}; for (const h of LTV_HORIZONS) c.repeatAt[h] = c.age >= h ? c.orders.some((o, i) => i > 0 && dayDiff(c.first, o.date) <= h) : null;
  }
  const certain = people.filter(c => c.certain);
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

  /* The curve: what a customer is worth N days in, among customers old enough to know. */
  const curve = LTV_HORIZONS.map(h => { const m = certain.filter(c => c.at[h] != null); return { days: h, customers: m.length, ltv: avg(m.map(c => c.at[h])), repeat_rate: m.length ? m.filter(c => c.repeatAt[h]).length / m.length : null }; });
  const firstAov = avg(certain.map(c => c.orders[0].total));
  const repeatOrders = certain.flatMap(c => c.orders.slice(1));
  const returningAov = avg(repeatOrders.map(o => o.total));
  const repeaters = certain.filter(c => c.n > 1);
  const gapMedian = median(repeaters.map(c => c.gap));
  const ordersPerCustomer365 = (() => { const m = certain.filter(c => c.at[365] != null); return m.length ? avg(m.map(c => c.orders.filter(o => dayDiff(c.first, o.date) <= 365).length)) : null; })();

  /* CAC by the month the customer was acquired: Triple Whale spend over its new customers,
     the same figure as everywhere else in Locus. */
  const piv = await pivot(env, acct, `${monthOf(histFrom)}-01`, today);
  const monthly = {};
  for (const [m, k] of [['blendedAds', 'spend'], ['newCustomersOrders', 'newOrders']]) for (const [d, v] of Object.entries(piv[m] || {})) (monthly[monthOf(d)] ??= { spend: 0, newOrders: 0 })[k] += v || 0;
  const cacOf = ym => { const mm = monthly[ym]; return mm && mm.newOrders > 0 ? mm.spend / mm.newOrders : null; };

/* Cumulative sales per customer by month since the first order (month k = the first 30k days), for the cohort
     grid. A month is null until every customer in the cohort is that old. Additive (v7 Customers). */
  const ltvByMonth = (cs, histTo) => Array.from({ length: 12 }, (_, i) => {
    const d = 30 * (i + 1);
    if (!cs.length || cs.some(c => dayDiff(c.first, histTo) < d)) return null;
    return cs.reduce((a, c) => a + c.orders.filter(o => dayDiff(c.first, o.date) <= d).reduce((t, o) => t + o.total, 0), 0) / cs.length;
  });
  /* Cohorts by first-order month. */
  const byMonth = {};
  for (const c of people) (byMonth[monthOf(c.first)] ??= []).push(c);
  const cohorts = Object.keys(byMonth).sort().map(ym => {
    const cs = byMonth[ym], cert = cs.filter(c => c.certain);
    const at = h => { const m = cert.filter(c => c.at[h] != null); return m.length ? avg(m.map(c => c.at[h])) : null; };
    const cac = cacOf(ym);
    const ltv365 = at(365), ltv90 = at(90);
    const rev = cs.reduce((a, c) => a + c.rev, 0);
    return { month: ym, customers: cs.length, uncertain: cert.length < cs.length, repeat_customers: cs.filter(c => c.n > 1).length, repeat_rate: cs.length ? cs.filter(c => c.n > 1).length / cs.length : null,
      orders: cs.reduce((a, c) => a + c.n, 0), revenue: rev, ltv_now: cs.length ? rev / cs.length : null, ltv_90: ltv90, ltv_365: ltv365, cac,
      ltv_cac_90: ltv90 != null && cac ? ltv90 / cac : null, ltv_cac_365: ltv365 != null && cac ? ltv365 / cac : null, age_days: dayDiff(`${ym}-01`, histTo), ltv_by_month: ltvByMonth(cs, histTo) };
  });
  /* Headline LTV:CAC: weighted over the months that have a 365-day (else 90-day) read. */
  const weighted = (key, cacKey) => { let lv = 0, cc = 0, n = 0; for (const co of cohorts) { if (co[key] == null || co.cac == null || co.uncertain) continue; const m = certain.filter(c => monthOf(c.first) === co.month && c.at[cacKey] != null).length; lv += co[key] * m; cc += co.cac * m; n += m; } return n ? { ltv: lv / n, cac: cc / n, ratio: cc ? lv / cc : null, customers: n } : null; };
  const lc365 = weighted('ltv_365', 365), lc90 = weighted('ltv_90', 90);

  /* What they buy first, and what the same people put in the cart next. */
  const firstCount = {}, nextCount = {}, nextBy = {};
  for (const c of certain) {
    for (const p of c.orders[0].products) { firstCount[p] = (firstCount[p] || 0) + 1; }
    if (c.n > 1) for (const p of c.orders[1].products) { nextCount[p] = (nextCount[p] || 0) + 1; for (const f of c.orders[0].products) { if (f === p) continue; ((nextBy[f] ??= {})[p] = (nextBy[f]?.[p] || 0) + 1); } }
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  const firstTop = top(firstCount, 8), nextTop = top(nextCount, 8);
  const ids = [...new Set([...firstTop.map(x => x[0]), ...nextTop.map(x => x[0]), ...firstTop.flatMap(([f]) => top(nextBy[f] || {}, 3).map(x => x[0]))])];
  const titles = await productTitles(env, acct, ids).catch(() => ({}));
  const name = id => titles[id] || `Retired product (${id})`;
  let st = await productStatuses(env, acct).catch(() => ({ statuses: {} }));
  const sold = id => retiredMark(id, titles[id], st.statuses);
  const firstOrdersWithProducts = certain.filter(c => c.orders[0].products.length).length;
  const products = {
    coverage: certain.length ? firstOrdersWithProducts / certain.length : null,
    first: firstTop.map(([id, n]) => ({ id, name: name(id), ...sold(id), customers: n, share: firstOrdersWithProducts ? n / firstOrdersWithProducts : null,
      then: top(nextBy[id] || {}, 3).map(([id2, n2]) => ({ id: id2, name: name(id2), ...sold(id2), customers: n2 })),
      repeat_rate: (() => { const m = certain.filter(c => c.orders[0].products.includes(id) && c.at[90] != null); return m.length >= 10 ? m.filter(c => c.repeatAt[90]).length / m.length : null; })() })),
    next: nextTop.map(([id, n]) => ({ id, name: name(id), ...sold(id), customers: n })),
  };
  /* first product -> second order, by product and category, gifts left out (additive, v7 Customers 2026-12-02) */
  let giftOf = () => false;
  try {
    const all = flowIds(certain);
    const [prices, gifts, types, catSet] = await Promise.all([productPrices(env, acct, all).catch(() => ({})), giftIds(env, acct.act_id).catch(() => new Set()), productTypes(env, acct, all).catch(() => ({})), productCategorySet(env, acct.act_id).catch(() => null)]);
    /* the brand's own categories (Brand settings > Categories: collections and custom) when it set any, else the product type */
    const own = categoryLookup(catSet);
    const typeOf = own || (id => types[id]);
    giftOf = id => isGift(id, prices[id], gifts);
    let raw = productFlow(certain, { isGift: id => isGift(id, prices[id], gifts), typeOf });
    /* the ids the flow names may be unpriced on a first load (an unlisted add-on): read them (one store read at most,
       misses are kept a day), then filter again with their prices so a protection line never shows as "next" */
    /* ids with no title, and ids with a title but no status yet (a title carried from an older copy): ask about them */
    const more = flowNameIds(raw).filter(id => !(id in titles) || !(String(id) in st.statuses));
    const named = more.length ? await productTitles(env, acct, more).catch(() => ({})) : {};
    if (more.length) {
      const late = await productPrices(env, acct, more).catch(() => ({}));
      if (more.some(id => prices[id] == null && isGift(id, late[id], gifts))) { Object.assign(prices, late); raw = productFlow(certain, { isGift: id => isGift(id, prices[id], gifts), typeOf }); }
    }
    /* read again only when the extra ids made productTitles renew its copy */
    if (more.length) st = await productStatuses(env, acct).catch(() => st);
    products.flow = nameFlow(raw, { ...titles, ...named }, st.statuses);
    products.flow.category_source = own ? 'brand' : 'type';
  } catch { /* the flow is extra: the rest of the journey still answers */ }

  /* Lifecycle, Retention, Product paths and Groups (lifecycle.js, v7 Customers 2026-12-10): paying orders only, every
     customer's orders by number, with the click before each. Extra like the flow: a failure leaves it out. */
  let lifecycle;
  try {
    const raw = lifecycleOf(people, { from: winFrom, to: winTo, histTo, reliableFrom, isGift: giftOf });
    const lids = lifecycleIds(raw).filter(id => !(id in titles));
    const more = lids.length ? await productTitles(env, acct, lids).catch(() => ({})) : {};
    const all = { ...titles, ...more };
    if (lids.length) st = await productStatuses(env, acct).catch(() => st);
    lifecycle = nameLifecycle(raw, all, id => !!retiredMark(id, all[id], st.statuses).retired);
  } catch { lifecycle = { error: true }; }

  /* Where orders come from: first orders vs repeat orders, by last-platform-click source,
     grouped into what a strategist decides on: paid (which platform), email and SMS, or on
     their own. Triple Whale's raw source names are many (organic_and_social, direct, shop_app,
     judgeme, afterpay...); everything that is not an ad platform or an owned message is "own". */
  const srcGroup = raw => { const x = String(raw || 'organic').toLowerCase(); if (/^(meta|facebook|instagram)/.test(x)) return 'meta'; if (/google|youtube/.test(x)) return 'google'; if (/tiktok/.test(x)) return 'tiktok'; if (/pinterest|snapchat|reddit|microsoft|bing|applovin|taboola|outbrain|criteo/.test(x)) return 'other_ads'; if (/klaviyo|attentive|postscript|sms|email|notify|mailchimp|omnisend|yotpo/.test(x)) return 'email'; return 'own'; };
  const mix = list => { const o = {}; for (const x of list) { const g = srcGroup(x.source); o[g] = (o[g] || 0) + 1; } const n = list.length || 1; return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([s, k]) => ({ source: s, orders: k, share: k / n })); };
  const sources = { first: mix(certain.map(c => c.orders[0])), repeat: mix(repeatOrders) };

  /* The selected window, by PEOPLE: of the orders in it, how many came from someone who had
     bought before the window opened. */
  let winOrders = 0, winReturning = 0, winRev = 0, winRetRev = 0;
  for (const c of people) for (let i = 0; i < c.orders.length; i++) { const o = c.orders[i]; if (o.date < winFrom || o.date > winTo) continue; winOrders++; winRev += o.total; if (i > 0 && c.orders[0].date < winFrom) { winReturning++; winRetRev += o.total; } }
  const win = { from: winFrom, to: winTo, orders: winOrders, returning_orders: winReturning, returning_share: winOrders ? winReturning / winOrders : null, revenue: winRev, returning_revenue: winRetRev };

  return {
    have: true, history: { from: histFrom, to: histTo, days: histDays, reliable_from: reliableFrom, complete: histDays >= 390 },
    customers: people.length, certain_customers: certain.length, guest_orders: guestOrders, guest_revenue: guestRev, orders: rows.length,
    first_aov: firstAov, returning_aov: returningAov, repeat_rate_ever: certain.length ? repeaters.length / certain.length : null,
    days_to_second: gapMedian, gap_buckets: gapBuckets(repeaters), gap_by_order: gapByOrder(certain), orders_per_customer_365: ordersPerCustomer365,
    curve, ltv_cac: lc365 ? { horizon: 365, ...lc365 } : lc90 ? { horizon: 90, ...lc90 } : null,
    cohorts: cohorts.slice(-14), products, sources, window: win, lifecycle,
  };
}

/* ---------------- weekday rhythm ----------------
 * DESCRIPTIVE ONLY. This is history, never a target. The monthly plan splits
 * evenly on purpose (a day-of-week curve backtested 7.6% WORSE than an even split
 * across six clients), so nothing here may feed a forecast.
 *
 * The honest question is not "what is Monday's average?" - four Mondays a month is
 * a tiny sample and every brand will show SOME pattern by chance. It is "does the
 * same weekday land on the same side of average every month?". So we compute one
 * index per weekday per COMPLETE month and report the RANGE. A day whose whole
 * range sits above 1.0 is genuinely strong; a day whose range straddles 1.0 is
 * noise, and is labeled as such rather than dressed up.
 */
const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

async function weekdayRhythm(env, acct, months = 3) {
  const today = localDate(acct.tz);
  const thisYm = monthOf(today);
  // Whole months only - a part month would over-weight whichever weekdays it
  // happens to contain.
  const wanted = [];
  let m = prevMonth(thisYm);
  for (let i = 0; i < months; i++) { wanted.unshift(m); m = prevMonth(m); }
  const from = `${wanted[0]}-01`;
  const to = `${wanted[wanted.length - 1]}-${String(daysInMonth(wanted[wanted.length - 1])).padStart(2, '0')}`;
  const { rows, store } = await seriesFor(env, acct, from, to);   // same revenue basis as everywhere else
  const byMonth = {};
  for (const r of rows) if (r.sales != null) (byMonth[monthOf(r.date)] ??= []).push(r);

  const used = wanted.filter(ym => (byMonth[ym] || []).length >= daysInMonth(ym) - 2);
  if (used.length < 2) return { account: pubAccount(acct), months: used, enough: false };

  // index per weekday per month = that weekday's mean / the month's mean
  const perMonth = used.map(ym => {
    const list = byMonth[ym];
    const mean = list.reduce((a, r) => a + r.sales, 0) / list.length;
    const sum = Array(7).fill(0), cnt = Array(7).fill(0);
    for (const r of list) { const d = dowOf(r.date); sum[d] += r.sales; cnt[d]++; }
    return sum.map((v, i) => (cnt[i] && mean > 0 ? (v / cnt[i]) / mean : null));
  });

  // Same consistency test applied to efficiency: one MER index per weekday per
  // month, relative to that month's own MER.
  const perMonthMer = used.map(ym => {
    const list = byMonth[ym];
    const tS = list.reduce((a, r) => a + r.sales, 0);
    const tSp = list.reduce((a, r) => a + (r.spend ?? 0), 0);
    const monthMer = tSp > 0 ? tS / tSp : null;
    const s2 = Array(7).fill(0), sp2 = Array(7).fill(0);
    for (const r of list) { const d = dowOf(r.date); s2[d] += r.sales; sp2[d] += r.spend ?? 0; }
    return s2.map((v, i) => (sp2[i] > 0 && monthMer ? (v / sp2[i]) / monthMer : null));
  });

  // share of the week, and efficiency, pooled across the whole window
  const sales = Array(7).fill(0), spend = Array(7).fill(0), newRev = Array(7).fill(0), days = Array(7).fill(0);
  const cm = Array(7).fill(0), cmDays = Array(7).fill(0);
  for (const ym of used) for (const r of byMonth[ym]) {
    const d = dowOf(r.date);
    sales[d] += r.sales; spend[d] += r.spend ?? 0; newRev[d] += r.new_rev ?? 0; days[d]++;
    if (r.cm != null) { cm[d] += r.cm; cmDays[d]++; }
  }
  const totalSales = sales.reduce((a, b) => a + b, 0);

  const out = DOW_NAMES.map((name, d) => {
    const idx = perMonth.map(mm => mm[d]).filter(v => v != null);
    const lo = idx.length ? Math.min(...idx) : null;
    const hi = idx.length ? Math.max(...idx) : null;
    const avg = idx.length ? idx.reduce((a, b) => a + b, 0) / idx.length : null;
    // Consistent only when EVERY month agreed on the direction.
    const verdict = lo == null ? 'none' : lo > 1.02 ? 'strong' : hi < 0.98 ? 'soft' : 'mixed';
    const mIdx = perMonthMer.map(mm => mm[d]).filter(v => v != null);
    const mLo = mIdx.length ? Math.min(...mIdx) : null;
    const mHi = mIdx.length ? Math.max(...mIdx) : null;
    const merVerdict = mLo == null ? 'none' : mLo > 1.02 ? 'strong' : mHi < 0.98 ? 'soft' : 'mixed';
    return {
      dow: d, name,
      share: totalSales > 0 ? sales[d] / totalSales : null,
      index: avg, index_lo: lo, index_hi: hi, verdict,
      sales: sales[d], spend: spend[d], days: days[d],
      mer: spend[d] > 0 ? sales[d] / spend[d] : null,
      mer_verdict: merVerdict, mer_lo: mLo, mer_hi: mHi,
      // The money, not the ratio. A day can be less efficient and still be worth more.
      cm_per_day: cmDays[d] > 0 ? cm[d] / cmDays[d] : null,
      amer: spend[d] > 0 ? newRev[d] / spend[d] : null,
    };
  });

  const consistent = out.filter(x => x.verdict === 'strong' || x.verdict === 'soft');
  const idxs = out.map(x => x.index).filter(v => v != null);
  return {
    account: pubAccount(acct), months: used, enough: true, ...storeTag(store),
    days: out,
    consistent_days: consistent.length,
    // A pattern worth acting on needs at least two weekdays that behaved the same
    // way in every month observed.
    reliable: consistent.length >= 2,
    spread: idxs.length ? Math.max(...idxs) - Math.min(...idxs) : null,
    strongest: out.slice().sort((a, b) => (b.index ?? 0) - (a.index ?? 0))[0],
    weakest: out.slice().sort((a, b) => (a.index ?? 9) - (b.index ?? 9))[0],
    // Efficiency findings only count when every month agreed, same as revenue.
    mer_consistent: out.filter(x => x.mer_verdict === 'strong' || x.mer_verdict === 'soft').length,
    mer_best: out.filter(x => x.mer_verdict === 'strong').sort((a, b) => (b.mer ?? 0) - (a.mer ?? 0))[0] || null,
    mer_worst: out.filter(x => x.mer_verdict === 'soft').sort((a, b) => (a.mer ?? 9) - (b.mer ?? 9))[0] || null,
    // The day that actually contributes the most money, which is NOT always the most
    // efficient one - the UI must say so when they differ.
    cm_best: out.filter(x => x.cm_per_day != null).sort((a, b) => b.cm_per_day - a.cm_per_day)[0] || null,
    has_cm: out.some(x => x.cm_per_day != null),
  };
}

/* ---------------- cost-data trust ----------------
 * Real cost data is stable day to day. Incomplete COGS (some SKUs costed, some
 * not) makes daily margin swing wildly or go negative — and a wrong profit
 * number in front of a client is worse than none, so we grade it and gate on it.
 */
function judgeCosts(rows) {
  const margins = rows.filter(r => r.margin != null && r.sales > 0).map(r => r.margin);
  const n = margins.length;
  if (!n) return { verdict: 'none', reason: 'no cost data in Triple Whale', days: 0 };
  const sorted = margins.slice().sort((a, b) => a - b);
  const p10 = sorted[Math.floor(n * 0.1)], p90 = sorted[Math.floor(n * 0.9)];
  // MATERIALITY FLOOR. `m < 0` counted a day that missed by three dollars on $936 of
  // revenue - Lucky, 2026-08-11, gross profit -0.3% - and that one day suppressed the
  // client's entire profit reporting. Real contamination is not marginal: a wholesale
  // order or an inventory receipt books cost that is a MULTIPLE of the day's revenue,
  // not a rounding error against it. Anything shallower than -5% is ordinary variation
  // in product mix and is not evidence of anything.
  const negatives = margins.filter(m => m < -0.05).length;
  // A negative day means total VARIABLE cost beat revenue - product, delivery,
  // handling and fees together. Only say "product cost" when product cost alone did
  // it; the old wording asserted COGS every time and was often simply wrong.
  const cogsOver = rows.filter(r => r.sales > 0 && r.cogs != null && r.cogs > r.sales).length;
  const costWord = cogsOver >= Math.max(1, negatives * 0.5) ? 'product cost' : 'variable cost';
  const gp = sum(rows, r => r.gross_profit), sales = sum(rows, r => r.sales);
  const blended = sales > 0 && gp != null ? gp / sales : null;
  const spread = p90 - p10;
  const out = { verdict: 'good', days: n, blended, p10, p90, spread, negatives, cogs_over: cogsOver };
  const retail = retailMargin(rows);
  out.retail = retail;
  // A HANDFUL of contaminated days is not broken data. A single wholesale order or
  // inventory receipt in sixty days used to flip the whole client to "cannot be
  // trusted" and suppress every profit figure - while the card underneath said the
  // other 56 days ran a clean 79% margin. Suppressing a good number because of one
  // known, explained, isolated day is worse than reporting it. Only a PATTERN of
  // them (more than a tenth of the window) means the cost data itself is untrustworthy.
  const heavilyContaminated = negatives > Math.max(1, n * 0.1);
  if (heavilyContaminated || (blended != null && blended <= 0.15) || spread > 0.6) {
    out.verdict = 'broken';
    out.reason = heavilyContaminated
      ? `${negatives} of ${n} days record more ${costWord} than the store took in, typically wholesale orders paid outside Shopify, or an inventory delivery booked as one day's cost`
      : blended != null && blended <= 0.15
      ? `trailing margin of ${Math.round(blended * 100)}% is implausibly thin for this kind of product`
      : `daily margin swings ${Math.round(p10 * 100)}% to ${Math.round(p90 * 100)}%, which no real product mix does`;
  } else if (negatives > 0) {
    // Reported, not suppressed: the figures stand and the odd day is named.
    out.verdict = 'noisy';
    out.reason = `${negatives} of ${n} days record more ${costWord} than the store took in, almost always a wholesale order paid outside Shopify or an inventory delivery booked to one day. The other ${n - negatives} days are consistent, so the profit figures still stand`;
  } else if (spread > 0.4) {
    out.verdict = 'noisy';
    out.reason = `daily margin ranges ${Math.round(p10 * 100)}% to ${Math.round(p90 * 100)}%, likely a few products missing COGS`;
  }
  return out;
}

/** Estimate the true RETAIL margin when some days carry cost with no matching
 *  store revenue — wholesale orders paid offline, or an inventory receipt booked
 *  as one day's cost. Contamination only ever ADDS cost, never removes it, so the
 *  low end of the daily cost-ratio distribution is the uncontaminated signal.
 *  We take the tight low cluster, not the median, which halves under contamination. */
function retailMargin(rows) {
  const days = rows.filter(r => r.sales > 0 && r.cogs != null)
    .map(r => ({ date: r.date, sales: r.sales, cogs: r.cogs, ratio: r.cogs / r.sales }));
  if (days.length < 10) return null;
  const ratios = days.map(d => d.ratio).sort((a, b) => a - b);
  const q = p => ratios[Math.floor((ratios.length - 1) * p)];
  const base = q(0.25);                       // representative clean-day cost ratio
  // A day is "clean" while its cost ratio stays near that base; everything above
  // is carrying cost the store's revenue can't explain.
  const cutoff = Math.max(base * 1.5, base + 0.1);
  const clean = days.filter(d => d.ratio <= cutoff);
  const flagged = days.filter(d => d.ratio > cutoff).sort((a, b) => b.cogs - a.cogs);
  if (!clean.length) return null;
  const cleanSales = clean.reduce((a, d) => a + d.sales, 0);
  const cleanCogs = clean.reduce((a, d) => a + d.cogs, 0);
  const margin = cleanSales > 0 ? 1 - cleanCogs / cleanSales : null;
  const excessCost = flagged.reduce((a, d) => a + (d.cogs - d.sales * base), 0);
  return {
    margin, clean_days: clean.length, flagged_days: flagged.length, total_days: days.length,
    cutoff, base,
    unexplained_cost: excessCost,
    top_flagged: flagged.slice(0, 5).map(d => ({ date: d.date, sales: d.sales, cogs: d.cogs, ratio: d.ratio })),
  };
}

/** Worst offending days, so the Costs page can name names. */
const worstDays = (rows, k = 8) =>
  rows.filter(r => r.margin != null).slice().sort((a, b) => a.margin - b.margin).slice(0, k)
    .map(r => ({ date: r.date, sales: r.sales, cogs: r.cogs, fees: r.fees, margin: r.margin }));

async function costHealth(env, acct, days = 60) {
  const today = localDate(acct.tz);
  const from = addDays(today, -days), to = addDays(today, -1);
  const { rows, margin_pct, shipping } = await seriesFor(env, acct, from, to);
  // The diagnosis must always describe the REAL Triple Whale cost data, never the
  // override — otherwise the page grades its own override and reports a perfect
  // flat line, hiding whether the underlying data has actually been fixed yet.
  const rawRows = margin_pct == null ? rows : await seriesRaw(env, acct, from, to);
  const raw = judgeCosts(rawRows);
  const health = margin_pct != null
    ? { verdict: 'override', reason: `using a flat ${Math.round(margin_pct * 100)}% margin override`, days: rows.length, blended: margin_pct, underlying: raw }
    : raw;
  return { account: pubAccount(acct), margin_pct, health, shipping, worst: worstDays(rawRows), rows: rawRows };
}

/** Grade one brand's cost data and store the verdict. -> the costHealth() answer (health, rows, ...). */
async function saveCostHealth(env, a) {
  const r = await costHealth(env, a);
  const health = r.health;
  await env.DB.prepare(
    `INSERT INTO p_cost_health (act_id, verdict, reason, blended, p10, p90, negatives, days, checked_at)
     VALUES (?1,?2,?3,?4,?5,?6,?7,?8,datetime('now'))
     ON CONFLICT(act_id) DO UPDATE SET verdict=excluded.verdict, reason=excluded.reason, blended=excluded.blended,
       p10=excluded.p10, p90=excluded.p90, negatives=excluded.negatives, days=excluded.days, checked_at=excluded.checked_at`,
  ).bind(a.act_id, health.verdict, health.reason ?? null, health.blended ?? null,
    health.p10 ?? null, health.p90 ?? null, health.negatives ?? 0, health.days ?? 0).run();
  return r;
}

async function refreshCostHealth(env) {
  const accounts = await listAccounts(env, true, null);
  const out = [];
  for (const a of accounts) {
    try {
      const { health } = await saveCostHealth(env, a);
      out.push({ name: a.name, verdict: health.verdict });
    } catch (e) { out.push({ name: a.name, error: e.message }); }
  }
  return out;
}

/** Refresh the cost-health snapshot in the background when it is stale.
 *  No cron for this worker (account is at Cloudflare's 5-trigger free limit),
 *  so any Overview or Costs view keeps it warm. */
async function refreshIfStale(env, ctx, maxAgeHours = 12) {
  const row = await env.DB.prepare(`SELECT MIN(checked_at) AS oldest, COUNT(*) AS n FROM p_cost_health`).first().catch(() => null);
  const active = await env.DB.prepare(`SELECT COUNT(*) AS n FROM brand_accounts WHERE active = 1`).first().catch(() => null);
  const stale = !row?.oldest || (row.n ?? 0) < (active?.n ?? 0) ||
    (Date.now() - new Date(String(row.oldest).replace(' ', 'T') + 'Z').getTime()) > maxAgeHours * 3600e3;
  if (stale) ctx.waitUntil(refreshCostHealth(env).catch(() => {}));
  return stale;
}

/* Brand-first phase 3 (2026-10-08): a brand is known by its brand id (brand_x). Old ids (act_...,
   asana_..., demo_harborline) still arrive from saved links, old browser picks and Slack buttons, so
   ?act= and a JSON body's top-level act / act_id are resolved ONCE here (brand_alias / brands) and the
   request is rebuilt, so every handler sees brand ids. An id no brand claims passes through unchanged
   (a pending asana_ onboarding id, for one). */
async function normalizeBrandIds(request, env) {
  const url = new URL(request.url);
  let changed = false, body = null;
  const q = url.searchParams.get('act');
  if (q && q !== 'all' && !isBrandId(q)) {
    const bid = await resolveBrandId(env, q);
    if (bid && bid !== q) { url.searchParams.set('act', bid); changed = true; }
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && (request.headers.get('Content-Type') || '').includes('json')) {
    const b = safeJson(await request.clone().text().catch(() => ''), null);
    if (b && typeof b === 'object' && !Array.isArray(b)) {
      let bc = false;
      for (const k of ['act', 'act_id']) {
        const v = b[k];
        if (typeof v !== 'string' || !v || v === 'all' || isBrandId(v)) continue;
        const bid = await resolveBrandId(env, v);
        if (bid && bid !== v) { b[k] = bid; bc = true; }
      }
      if (bc) { body = JSON.stringify(b); changed = true; }
    }
  }
  if (!changed) return request;
  if (body == null) return new Request(url.toString(), request);
  const h = new Headers(request.headers); h.delete('Content-Length');
  return new Request(url.toString(), { method: request.method, headers: h, body });
}

/* ---------------- routes ---------------- */
export default {

  /* Per-brand access wraps every request (brandguard.js). Old brand ids are turned into brand ids
     first (normalizeBrandIds), so the guard and every handler below see brand ids only. */
  async fetch(request, env, ctx) {
    testCopyGuard(env);   // the test copy (LOCUS_ENV = test): nothing leaves it (testcopy.js)
    /* A write clears the GET memo (memo.js) so nothing old is served after a save. */
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) bumpMemo();
    const req = await normalizeBrandIds(request, env).catch(() => request);
    /* Back office errors (account-health backoffice.js, 2026-12-10): an uncaught throw or a 5xx answer on an /api/ route
       is posted to the account-health worker in the background (source 'profit'). The answer is unchanged. */
    const apiPath = new URL(request.url).pathname;
    const note = (msg, stack, status) => {
      if (!env.AUTH || !apiPath.startsWith('/api/')) return;
      const p = (async () => env.AUTH.fetch(new Request(`${AUTH_WORKER}/api/backoffice/error`, { method: 'POST', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ source: 'profit', place: request.method + ' ' + apiPath, status, message: msg, stack, who: await sessionEmail(env, request).catch(() => null) }) })))().catch(() => {});
      try { ctx.waitUntil(p); } catch { /* no ctx in a test */ }
    };
    /* Back office audit log (audit.js, the same file as account-health's; one shared D1): every change, one row. */
    const auditCopy = copyFor(req);
    const auditWho = () => (env.ADMIN_TOKEN && req.headers.get('Authorization') === 'Bearer ' + env.ADMIN_TOKEN) ? 'admin key' : sessionEmail(env, req);
    try {
      const res = await guardBrands(req, env, sessionEmail, r => this.handle(r || req, env, ctx), CORS);
      if (auditCopy) { try { ctx.waitUntil(auditNote(env, req, auditCopy, res, { source: 'profit', who: auditWho })); } catch { /* no ctx in a test */ } }
      if (res && res.status >= 500) {
        let msg = null;
        try { const t = await res.clone().text(); msg = (JSON.parse(t).error) || t.slice(0, 300); } catch { /* not JSON */ }
        note(msg, null, res.status);
      }
      return res;
    } catch (e) {
      note(e && e.message || String(e), e && e.stack, 500);
      return json({ error: 'Something went wrong on our side. It has been logged.' }, 500);
    }
  },

  async handle(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (path === '/health') return json({ ok: true, tool: 'mobius-profit' });

    /* Why can't I sign in? Reports only capability booleans and the result for the
       token you supplied — no secrets, no other user's state. */
    if (path === '/api/auth-check') {
      const tok = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
      const out = { has_auth_binding: !!env.AUTH };
      /* How this worker is set up is for a signed-in team member only. */
      if (tok && (await isAdmin(request, env))) {
        out.has_session_secret = !!env.SESSION_SECRET;
        out.has_admin_token = !!env.ADMIN_TOKEN;
      }
      // Prove the worker-to-worker binding is actually reachable.
      try {
        const probe = env.AUTH ? await env.AUTH.fetch(new Request(`${AUTH_WORKER}/health`)) : null;
        out.auth_binding_reachable = probe ? probe.ok : null;
      } catch (e) { out.auth_binding_reachable = false; out.auth_binding_error = e.message; }
      if (tok) {
        out.local_session_verify = !!(await verifySession(env, tok));
        out.delegated_verify = await delegateSession(env, tok);
        out.authorized = await isAdmin(request, env);
        out.kind = await authKind(request, env);
      }
      return json(out);
    }
    if (path === '/') return Response.redirect(DASHBOARD_URL, 302);
    /* Read-only plan for the client. The token in the URL is the auth — this is
       the page you share on the monthly call, so it carries the plan and nothing
       else: no other client, no internal notes, no cost diagnostics. */
    let pm;
    if ((pm = path.match(/^\/api\/plan\/([a-f0-9]{16,})$/)) && request.method === 'GET') {
      try {
        const row = await env.DB.prepare(`SELECT * FROM p_plan WHERE share_token = ?1`).bind(pm[1]).first();
        if (!row) return json({ error: 'This plan link is no longer valid.' }, 404);
        const acct = await env.DB.prepare(`SELECT * FROM brand_accounts WHERE act_id = ?1`).bind(row.act_id).first();
        if (!acct) return json({ error: 'unknown account' }, 404);
        const goals = goalsFor({ ...acct, goals: safeJson(acct.goals_json, {}) }, row.month);
        const history = await monthHistory(env, acct, row.month, 6);
        return json({
          plan: true,
          account: { name: acct.name, currency: acct.currency },
          month: row.month,
          goals: { sales: goals.sales ?? null, spend: goals.spend ?? null, amer: goals.amer ?? null },
          growth_pct: row.growth_pct, basis_sales: row.basis_sales, basis_label: row.basis_label,
          required_spend: row.required_spend, expected_cm: row.expected_cm,
          agreed_at: row.agreed_at, note: row.note,
          /* The assumptions behind the plan, on the page the client reads.
             This is the whole point of storing them: "how are we getting this
             number" has an answer at the moment the plan is agreed rather than a
             month later. Only the OVERRIDDEN ones are here - the measured
             defaults are described in words on the page, and dumping internal
             trailing windows onto a client link would be workings, not the plan. */
          assumptions: safeJson(row.assumptions_json, null),
          history: history.filter(h => !h.empty).map(h => ({ month: h.month, sales: h.sales, spend: h.spend, partial: h.partial })),
          ...storeTag(history.store),
        });
      } catch (e) { return json({ error: e.message }, 500); }
    }

    /* Read-only PERFORMANCE snapshot for the client. Same contract as the plan link:
       the token is the auth, and it exposes exactly one client's headline numbers.
       Never cost diagnostics, never another account, never the margin override -
       those are internal, and this URL is meant to be forwarded around. */
    let sm;
    if ((sm = path.match(/^\/api\/profit\/([a-f0-9]{16,})$/)) && request.method === 'GET') {
      try {
        const row = await env.DB.prepare(`SELECT * FROM p_profit_share WHERE token = ?1`).bind(sm[1]).first();
        if (!row) return json({ error: 'This link is no longer valid.' }, 404);
        // null: resolve real OR demo. The share token is the authorization here, so
        // letting the demo brand render its own client page is safe and gives the
        // App Store listing a screenshot that exposes no real merchant.
        const acct = (await listAccounts(env, false, null)).find(a => a.act_id === row.act_id);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const today = localDate(acct.tz);
        const ym = monthOf(today);
        const monthStart = `${ym}-01`;
        const yday = addDays(today, -1);
        /* AN EXPLICIT WINDOW TRAVELS IN THE LINK, NOT IN THE TOKEN.
           The token is one stable URL per client and must stay that way, so a
           range picked on the Profit tab rides along as ?from=&to= instead.
           Without this the page always rendered month-to-date and quietly
           ignored whatever range was on screen when the link was copied, which
           is what Cole hit: he set a window, sent the link, and the client saw
           a different one. No params still means live month-to-date. */
        const qf = url.searchParams.get('from'), qt = url.searchParams.get('to');
        const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
        let from = monthStart, to = yday, fixed = false;
        if (isDate(qf) && isDate(qt)) {
          to = qt > yday ? yday : qt;                    // never expose today, it is incomplete
          from = qf > to ? to : qf;
          fixed = true;
        }
        const { rows, margin_pct, exp, rules, store } = await seriesFor(env, acct, from, to);
        const t = totals(rows);
        const g = goalsFor(acct, ym);
        const planned = goalsPlanned(acct, ym); // own sales goal, not a key a margin save made
        // Profit is shown only when we would trust it internally. A client should
        // never be the first person to see a number the Costs page calls broken.
        const snap = await env.DB.prepare(`SELECT verdict FROM p_cost_health WHERE act_id = ?1`).bind(acct.act_id).first().catch(() => null);
        /* ONE WINDOW (costs.js partlyCosted): a product cost rule that starts inside this window leaves the days before
           it with no gross profit, and the sums below would then be the gross profit of some days minus the ad spend of
           all of them. Profit is withheld for such a window. A brand with no product rule is never affected. */
        const cmOk = (margin_pct != null || !(snap?.verdict === 'broken' || snap?.verdict === 'none')) && !partlyCosted(rules, rows, 'gross_profit', from, to);
        /* Fixed costs and net profit (2026-11-25): only with settings costsNetInPosts on (the same switch as the Slack
           text; off by default), when CM is shown AND the brand entered a fixed cost in force in this window AND every
           day of the window has a gross profit. Absent otherwise (not null), so a brand with none, and every brand
           while the switch is off, gets the same bytes as before. ONE total: never a category, a row's name, notes or
           who added it. This route's CM already holds the "counts as ad spend" rows, so cm - fixed = net on the page. */
        const nf = cmOk && exp.length && await netInPosts(env) ? netAfter(exp, from, to, rows, t.cm, { cmHasAd: true, gpKey: 'gross_profit' }) : null;
        const history = (await monthHistory(env, acct, ym, 6))
          .filter(h => !h.empty)
          .map(h => ({ month: h.month, sales: h.sales, spend: h.spend, mer: h.mer, partial: !!h.partial }));
        // Their weekly rhythm - the same analysis the internal Profit tab shows, and
        // the one thing here that is genuinely presentable on a call.
        const rhythm = await weekdayRhythm(env, acct, 3).catch(() => null);
        return json({
          share: true,
          account: { name: acct.name, currency: acct.currency },
          month: ym, days: rows.length, days_in_month: daysInMonth(ym),
          /* No goal typed for this month: the page says "No goal set for <Month>" (absent otherwise, so a planned
             month's payload is the same bytes as before). */
          ...(!fixed && !planned ? { no_goal: true } : {}),
          range: { from, to, fixed },
          mtd: {
            sales: t.sales, spend: t.spend, mer: t.mer, amer: t.amer,
            new_share: t.new_share, new_rev: t.new_rev, ret_rev: t.ret_rev,
            cm: cmOk ? t.cm : null, margin: cmOk ? t.margin : null,
          },
          // Where the money went. Only when the cost data passes the same trust check
          // the internal pages use - a client must never be first to see a shaky figure.
          waterfall: cmOk ? {
            net_sales: t.net_sales, ship_rev: t.ship_rev, tax: t.tax, total_sales: t.total_sales,
            sales: t.sales, cogs: t.cogs, ship_cost: t.ship_cost, handling: t.handling,
            fees: t.fees, gross_profit: t.gross_profit, spend: t.spend, cm: t.cm,
          } : null,
          ...(nf ? { fixed: { total: nf.fixed }, net: nf.net } : {}),
          // Daily shape, for the chart. Money only - no cost diagnostics per day.
          rows: rows.map(r => ({ date: r.date, sales: r.sales, spend: r.spend })),
          rhythm: rhythm && rhythm.enough ? rhythm : null,
          cm_ok: cmOk,
          /* Pro-rated to the days elapsed, exactly as the internal pages do it.
             A plan is a MONTH's agreement, so it is withheld entirely on a fixed
             window: "last 30 days" can straddle two months, and pro-rating one
             month's target across it would invent a comparison nobody agreed to. */
          plan: !fixed && planned && (g.sales != null || g.spend != null) ? planFor(acct, ym, rows) : null,
          history,
          /* Where the store numbers came from (storesource.js): 'shopify' or 'triple_whale', and the line the page shows. */
          ...storeTag(store),
        });
      } catch (e) { return json({ error: e.message }, 500); }
    }

    /* Read-only report ARCHIVE for the client. Same contract as the other client
       links: the token in the URL is the auth, it exposes exactly one client, and
       only reports that were deliberately SENT — a draft the team is still
       reviewing must never be visible here. Internal workings (cost diagnostics,
       the margin override, the change log) are stripped before the payload
       leaves: this URL gets forwarded around. */
    let rvm;
    if ((rvm = path.match(/^\/api\/report-view\/([a-f0-9]{16,})$/)) && request.method === 'GET') {
      try {
        const tokens = safeJson((await env.DB.prepare(
          `SELECT value FROM settings WHERE key = 'reportTokens'`).first())?.value, {});
        const t = tokens[rvm[1]];
        if (!t) return json({ error: 'This report link is no longer valid.' }, 404);
        const acct = await env.DB.prepare(`SELECT name, currency, report_config_json FROM brand_accounts WHERE act_id = ?1`).bind(t.act_id).first();
        if (!acct) return json({ error: 'unknown account' }, 404);
        /* The attribution basis the brand's reports are on. It has to travel to
           the client page: reportBodyHTML renders both surfaces, and the rule is
           that what Cole reviews is exactly what the client opens. Without it he
           would review a report on Triple Whale attribution and the client would
           open the same report showing Meta's figures. The client gets no control
           over it - a report is a document, not a tool. */
        const attr = safeJson(acct.report_config_json, {})?.attr || 'platform';
        /* PREVIEW FOR THE TEAM. The same link, opened by someone signed in to
           Locus, also lists drafts, each flagged so the page can say so. A
           client (no session) never sees anything but sent reports. Cole,
           2026-09-14: "Copy client link ... doesn't have anything" - it did,
           the only report was a draft. */
        const preview = await isAdmin(request, env);
        const { results } = await env.DB.prepare(
          `SELECT period, period_start, period_end, sent_at, status FROM reports
           WHERE act_id = ?1 AND status ${preview ? "IN ('sent','draft','handled')" : "= 'sent'"} ORDER BY period_start DESC, period LIMIT 60`,
        ).bind(t.act_id).all();
        const wantP = url.searchParams.get('period'), wantS = url.searchParams.get('start');
        const pick = wantP && wantS
          ? results.find(r => r.period === wantP && r.period_start === wantS)
          : results[0];
        let report = null;
        if (pick) {
          const row = await env.DB.prepare(
            `SELECT * FROM reports WHERE act_id = ?1 AND period = ?2 AND period_start = ?3 AND status ${preview ? "IN ('sent','draft','handled')" : "= 'sent'"}`,
          ).bind(t.act_id, pick.period, pick.period_start).first();
          if (row) {
            const data = safeJson(row.data_json, null);
            // `account` carries the Meta act_id — internal. The top-level account
            // object (name + currency) is all the page needs.
            if (data) for (const k of ['cogs_quality', 'margin_28d', 'cm_pct', 'changes', 'changes_total', 'account', 'this_week_from', 'steer']) delete data[k];
            if (data) stripReportView(data, attr);
            if (data) hideUnsetGoals(data);
            if (data) clientOnlyView(data);
            /* The report's layout (2026-12-01, report builder): a SENT report keeps the order it was sent with
               (data.layout, frozen by account-health); a draft the team previews shows the brand's live layout. The
               link only ever gets { v: 1, order } of blocks the link draws: never the layout's id, never a private block. */
            if (data) {
              const lay = row.status === 'sent' ? data.layout : await liveLayout(env, t.act_id, row.period).catch(() => null);
              const cl = clientLayout(lay);
              if (cl) data.layout = cl; else delete data.layout;
            }
            report = { period: row.period, start: row.period_start, end: row.period_end,
              sent_at: row.sent_at, summary: row.summary, data, preview: row.status !== 'sent' };
          }
        }
        return json({ share: true, preview, account: { name: acct.name, currency: acct.currency }, attr, reports: results, report });
      } catch (e) { return json({ error: e.message }, 500); }
    }

    /* The client's DAILY on the same report page (2026-12-09, report.html?period=daily&start=<date>): the same report
       token, one brand, one day. The numbers are built by the account-health worker (dailyview.js: token check, the
       60 day window, a whitelist); this only forwards the token and the date, never the caller's sign-in. */
    let dvm;
    if ((dvm = path.match(/^\/api\/daily-view\/([a-f0-9]{16,})$/)) && request.method === 'GET') {
      try {
        const date = url.searchParams.get('date');
        const target = `${AUTH_WORKER}/api/daily-view/${dvm[1]}${date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? `?date=${date}` : date ? '?date=bad' : ''}`;
        const res = env.AUTH ? await env.AUTH.fetch(new Request(target)) : await fetch(target);
        return new Response(await res.text(), { status: res.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=120', ...CORS } });
      } catch (e) { return json({ error: 'The daily could not load. Try again in a minute.' }, 502); }
    }

    /* ---- Shopify: install, callback, and the mandatory compliance webhooks ----
       These are called by Shopify and by merchants, never by a signed-in Mobius user,
       so they sit above the dashboard auth gate and authenticate themselves by HMAC. */
    /* The embedded app inside the Shopify admin (2026-10-18, review 131577): its page and its session-token API. */
    if (path === '/shopify/app' || path === '/shopify/app/api/report' || path === '/shopify/app/api/scopes' || path === '/shopify/app/api/pixel') {
      const r = await handleShopifyApp(request, env, url, { saveToken: (shop, t) => saveShopToken(env, shop, t) });
      if (r) return r;
    }
    if (path === '/shopify/install') {
      const shop = (url.searchParams.get('shop') || '').toLowerCase().trim();
      if (!SHOP_RE.test(shop)) return new Response('Invalid shop domain.', { status: 400 });
      if (!env.SHOPIFY_API_KEY) return new Response('Shopify app is not configured yet.', { status: 503 });
      // A nonce Shopify must hand back, so a callback we did not start is rejected.
      // Codes nobody came back for are swept here, so the table cannot grow without limit.
      await env.DB.prepare(`DELETE FROM p_oauth_state WHERE created_at < datetime('now', '-${OAUTH_STATE_MINUTES} minutes')`).run().catch(() => {});
      const state = crypto.randomUUID().replace(/-/g, '');
      await env.DB.prepare(`INSERT INTO p_oauth_state (state, shop) VALUES (?1, ?2)`).bind(state, shop).run();
      const redirectUri = `${url.origin}/shopify/callback`;
      const auth = new URL(`https://${shop}/admin/oauth/authorize`);
      auth.searchParams.set('client_id', env.SHOPIFY_API_KEY);
      auth.searchParams.set('scope', SHOPIFY_SCOPES);
      auth.searchParams.set('redirect_uri', redirectUri);
      auth.searchParams.set('state', state);
      return Response.redirect(auth.toString(), 302);
    }

    if (path === '/shopify/callback') {
      const shop = (url.searchParams.get('shop') || '').toLowerCase().trim();
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      if (!SHOP_RE.test(shop) || !code || !state) return new Response('Invalid request.', { status: 400 });
      if (!(await validOauthHmac(env, url))) return new Response('HMAC validation failed.', { status: 401 });
      // The nonce must be one WE issued, for THIS shop, within the last 10 minutes, and it is single use.
      const st = await env.DB.prepare(`SELECT shop FROM p_oauth_state WHERE state = ?1 AND created_at >= datetime('now', '-${OAUTH_STATE_MINUTES} minutes')`).bind(state).first();
      await env.DB.prepare(`DELETE FROM p_oauth_state WHERE state = ?1`).bind(state).run().catch(() => {});
      if (!st || st.shop !== shop) return new Response('Invalid or expired state.', { status: 401 });

      // expiring=1: an EXPIRING offline token plus its refresh token (requirement 3.1.2).
      let tok;
      try { tok = await exchangeCode(env, shop, code); }
      catch { return new Response('Could not complete the install.', { status: 502 }); }

      await saveShopToken(env, shop, tok);

      // Land the merchant back INSIDE the Shopify admin, on the embedded app (shopifyapp.js): every store, client or not,
      // gets the same live store screen there. Review 131577 (2026-10-17) paused the app because the old landing page
      // outside Shopify showed "Shopify could not be read: Shopify returned 403" to a reviewer's test store.
      return Response.redirect(`https://${shop}/admin/apps/${env.SHOPIFY_API_KEY}`, 302);
    }

    /* Mandatory compliance webhooks. Review rejects the app if these are missing, or
       if an invalid HMAC returns anything other than 401. */
    if (path.startsWith('/shopify/webhooks/')) {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      const raw = await request.text();
      if (!(await validWebhookHmac(env, raw, request.headers.get('X-Shopify-Hmac-Sha256')))) {
        return new Response('Unauthorized', { status: 401 });
      }
      const topic = request.headers.get('X-Shopify-Topic') || path.split('/').pop();
      const body = safeJson(raw, {});
      const shop = (body.shop_domain || request.headers.get('X-Shopify-Shop-Domain') || '').toLowerCase();

      if (topic === 'app/uninstalled') {
        // The token is dead the moment the merchant uninstalls - stop using it.
        await env.DB.prepare(`UPDATE p_shopify SET uninstalled_at = datetime('now'), access_token = '' WHERE shop = ?1`).bind(shop).run().catch(() => {});
        await env.DB.prepare(`UPDATE p_shopify SET refresh_token = NULL, expires_at = NULL, refresh_expires_at = NULL WHERE shop = ?1`).bind(shop).run().catch(() => {});
        // Shopify removes the app's web pixel with the app: the pixel row says off too (shoppixel.js).
        await pixelUninstalled(env, shop).catch(() => {});
      } else if (topic === 'shop/redact') {
        // 48h after uninstall: every row about this shop goes, not only the token.
        await redactShop(env, shop);
      } else if (topic === 'app/scopes_update') {
        // The store granted or removed optional access. Keep what Locus believes in step with what Shopify holds.
        if (Array.isArray(body.current) && body.current.length && shop) {
          const cur = body.current.map(String).join(',');
          const was = await env.DB.prepare(`SELECT scopes, act_id FROM p_shopify WHERE shop = ?1 AND uninstalled_at IS NULL`).bind(shop).first().catch(() => null);
          await env.DB.prepare(`UPDATE p_shopify SET scopes = ?2 WHERE shop = ?1`).bind(shop, cur).run().catch(() => {});
          /* The store just allowed visit tracking: switch the web pixel on now, no button (shoppixel.js pixelAuto,
             2026-12-11). `previous` is Shopify's own list from before the change; the stored list is the fallback. A few
             Shopify calls, inside the 5 seconds; it never throws, and a retried webhook only finds the pixel there. */
          if (was) await pixelAuto(env, shop, { had: Array.isArray(body.previous) ? body.previous.map(String).join(',') : was.scopes, scopes: cur, actId: was.act_id, token: await shopToken(env, shop).catch(() => null) });
        }
      } else if (ORDER_TOPICS.includes(topic)) {
        // Order and refund webhooks (shoporders.js): one small row per order, no personal fields. A handful of D1
        // statements, well inside Shopify's 5 seconds; awaited so a failed write answers 500 and Shopify retries it
        // (the upserts are idempotent).
        try { await handleOrderWebhook(env, shop, topic, body); }
        catch (e) { console.error('order webhook', shop, topic, e.message); return new Response('Try again', { status: 500 }); }
      } else if (topic === 'customers/redact') {
        // Every row held for that customer in that shop: their orders (by customer id or orders_to_redact), the
        // orders' refunds, and any saved data-request export. Nothing else in Locus is keyed to a Shopify customer.
        if (shop) await redactCustomer(env, shop, body);
        // Visitor rows from the web pixel (locus-track worker): a request it carries out within 15 minutes.
        if (shop) await queueRedact(env, shop, 'customer', { customerId: shopifyId(body?.customer?.id),
          orderIds: (Array.isArray(body?.orders_to_redact) ? body.orders_to_redact : []).map(shopifyId).filter(Boolean) });
      } else if (topic === 'customers/data_request') {
        // The export of every row held for the customer, saved for the team to send to the store owner
        // (GET /api/shopify/data-requests, owner only).
        if (shop) await dataRequest(env, shop, body);
      }
      return json({ ok: true, topic });
    }

    /* A shared creative snapshot. UNAUTHENTICATED by design - it is sent to a
       client - so it lives above the auth gate with the other share links, and
       it can only ever return the one snapshot its token names. Frozen at mint
       time: the rows and the cover images are stored whole, so what the client
       opens is exactly what was on screen when it was shared. */
    let asm;
    if ((asm = path.match(/^\/api\/ad-share\/([a-f0-9]{16,})$/)) && request.method === 'GET') {
      const row = await env.DB.prepare(
        `SELECT act_id, created_at, label, data_json FROM p_ad_share WHERE token = ?1`).bind(asm[1]).first();
      if (!row) return json({ error: 'This link is no longer valid.' }, 404);
      const acct = await env.DB.prepare(`SELECT name, currency FROM brand_accounts WHERE act_id = ?1`).bind(row.act_id).first();
      const d = safeJson(row.data_json, null);
      if (!d) return json({ error: 'This link is no longer valid.' }, 404);
      /* Strip anything that is OURS rather than theirs. The browser carries a
         materiality floor, a total-spend denominator and per-ad share figures
         that exist to keep US honest about what a ranking omits; a client
         reading "8 of 61 ads" learns only that something is being withheld. */
      delete d.floor; delete d.matched; delete d.acct_cpa; delete d.total_spend; delete d.shown_spend;
      /* `account` CARRIES THE META act_id and the stored payload is the whole
         /api/ads response, so spreading it after a sanitized account object
         silently put our ad account id on a page we send to clients - the same
         leak the reports route already guards against. Deleted here, and the
         spread now comes BEFORE the clean account so ordering can never undo
         it again. `timing`, `sort` and the attribution bookkeeping are internal
         noise on a client page and go with it. */
      delete d.account; delete d.timing; delete d.sort; delete d.attr_requested; delete d.attr_missing;
      for (const a of d.ads || []) { delete a.share; delete a.material; delete a.status; }
      return json({ ...d, share: true, created_at: row.created_at, label: row.label,
        account: { name: acct?.name || '', currency: acct?.currency || 'USD' } });
    }

    /* PLAYBACK ON A CLIENT LINK, and this was broken for reports too.
       /api/ad-video is in PROXY_PATHS, but the proxy runs INSIDE the authed
       section - so an unauthenticated client clicking play hit this gate and
       got "unauthorized" long before the request reached the worker that knows
       how to validate a share token. Forward it here instead when it carries
       one; account-health checks the token against that client's own sent
       report or shared ad set, and rejects anything else. */
    /* The creator link (Ambassadors). Public by design: the slug is the address,
       and the payload carries no money. See amb.js. */
    {
      const r = await ambPublic(request, env, url, path, json, CORS, () => isAdmin(request, env));
      if (r) return r;
    }
    /* The client's onboarding link (Brand tab). The token is the address. */
    {
      const r = await brandPublic(request, env, url, path, json);
      if (r) return r;
    }
    /* Studio ad images, addressed by their unguessable id (see studio.js). */
    {
      const r = await studioPublic(request, env, url, path, json, CORS);
      if (r) return r;
    }

    if (path === '/api/ad-video' && request.method === 'GET'
        && (url.searchParams.get('report') || url.searchParams.get('ads') || url.searchParams.get('angles'))) {
      const target = `${AUTH_WORKER}${path}${url.search}`;
      const init = { method: 'GET', headers: {} };
      const res = env.AUTH ? await env.AUTH.fetch(new Request(target, init)) : await fetch(target, init);
      return new Response(await res.text(), { status: res.status, headers: { 'Content-Type': 'application/json', ...CORS } });
    }

    /* Public snapshot links (2026-10-09, snapshot.js): one frozen card or page, the token is the auth.
       404 when revoked or expired; rate limited per IP. */
    {
      const r = await snapshotPublic(request, env, path);
      if (r) return r;
    }
    /* Client report pages (2026-11-19, clientpage.js): a hand-built page on a public link, the token is the auth. */
    {
      const r = await clientPagePublic(request, env, path);
      if (r) return r;
    }

    /* The client's read-only SEASON page (?season=<token>): offers and dates for one
       brand, nothing internal. The token is the auth, like the plan link. */
    let sq;
    if ((sq = path.match(/^\/api\/season\/([a-f0-9]{16,})$/)) && request.method === 'GET') {
      try { return await seasonPublic(env, sq[1], (acct, from, to) => seriesFor(env, acct, from, wholeDaysTo(acct, to))); } catch (e) { return json({ error: e.message }, 500); }
    }

    /* Cover images for a client's shared ad set - same arrangement as the
       video above: forwarded here, before the auth gate, when it carries a
       share token; account-health validates the token against the snapshot. */
    if (path === '/api/ad-creatives' && request.method === 'GET' && (url.searchParams.get('share') || url.searchParams.get('angles'))) {
      const target = `${AUTH_WORKER}${path}${url.search}`;
      const init = { method: 'GET', headers: {} };
      const res = env.AUTH ? await env.AUTH.fetch(new Request(target, init)) : await fetch(target, init);
      return new Response(await res.text(), { status: res.status, headers: { 'Content-Type': 'application/json', ...CORS } });
    }

    const kind = await authKind(request, env);
    /* Public, read-only: one saved scenario by id for profit/share.html (sent to clients, no sign-in).
       Nothing else about the brand comes back with it. */
    if (path === '/api/scenario/public' && request.method === 'GET') {
      const sc = await handleScenario({ path, request, env, email: null });
      if (sc) return sc;
    }
    /* Public by token: the merchant's own store report after the Shopify install (storeReport). */
    if (path === '/api/store-view' && request.method === 'GET') {
      const t = url.searchParams.get('s') || '';
      if (!/^[0-9a-f]{32}$/.test(t)) return json({ error: 'bad link' }, 400);
      try { const r = await storeReport(env, t); return r.error ? json({ error: r.error, shop: r.shop || null }, r.status || 400) : json(r); }
      /* Never a raw Shopify error on a merchant's screen (review 131577): say what happens and where to look instead. */
      catch (e) { return json({ error: e.status === 403 ? 'Your order numbers show here once Shopify approves order access for this app. Open Mobius Digital from Apps in your Shopify admin to see your store now.' : e.status === 401 ? 'This store needs to reconnect. Open Mobius Digital from Apps in your Shopify admin.' : 'Shopify did not answer just now. Please refresh in a minute.' }, 200); }
    }
    if (!kind) return json({ error: 'unauthorized' }, 401);
    const isDemo = kind === 'demo';
    // A demo session is READ-ONLY. The reviewer must be able to see every screen and
    // change nothing - no goals, no margin overrides, no Triple Whale backfills.
    if (isDemo && request.method !== 'GET') {
      return json({ error: 'This is a read-only demo account.' }, 403);
    }
    // Same gate, different reason. Viewers read everything and change nothing.
    if (request.method !== 'GET' && (await roleFor(env, await sessionEmail(env, request))) === 'viewer') {
      return json({ error: 'Your account has view-only access, so this cannot be changed. Ask an admin on your team.' }, 403);
    }
    // Every account lookup below goes through this, so a demo session can only ever
    // resolve the demo brand and a real session can never see it.
    const accountsFor = (activeOnly = true) => listAccounts(env, activeOnly, isDemo);
    /* The brands a teammate is limited to (settings.userBrands), null when not limited. A client is judged by
       clientScope instead. For the cost and expense writes, which check the brand named in the body themselves. */
    const teamOnly = async () => clientScope(request) ? null : brandsFor(env, await sessionEmail(env, request).catch(() => null)).catch(() => null);

    try {
      const days = Math.min(+url.searchParams.get('days') || 30, 180);
      /* An explicit window, for the period bar's "Last month" and "Custom range".
         Neither is expressible as "N days ending yesterday", which is all `days`
         can say. When absent every caller keeps the old behavior exactly.
         `to` is still clamped to yesterday per account below - today is partial
         everywhere in this tool and must not leak into a window. */
      const qFrom = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : null;
      const qTo = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('to') || '') ? url.searchParams.get('to') : null;
      /** The window for one account, honoring an explicit range over `days`. */
      const windowFor = (acct) => {
        const today = localDate(acct.tz), yday = addDays(today, -1);
        // Today is allowed ONLY when asked for by name; it is served live, never from tw_daily.
        const to = qTo && qTo <= today ? qTo : yday;
        const from = qFrom || addDays(today, -days);
        return { today, from: from > to ? to : from, to };
      };

      /* All clients, store-level. The blended view Account Health deliberately lacks. */
      if (path === '/api/overview') {
        /* A client: only its own brands are built (2026-10-14 audit; the guard's filter then has nothing to drop). */
        const cScope = clientScope(request);
        /* SPEED (2026-10-26, "switching takes several seconds"): the answer is memoized for 90 seconds per isolate,
           keyed by who is asking (session kind + the client's brand scope) and the exact query, so a period flipped
           back and forth or a second screen reading the snapshot is instant. `fresh=1` (sent after a save) skips the
           memo and replaces it, and any write through this worker clears it (memo.js). A team login limited to some
           brands is still filtered by the guard on the way out, as before. */
        const sp = new URLSearchParams(url.search); sp.delete('fresh'); sp.sort();
        const ovKey = `ov|${kind}|${cScope ? [...cScope.ids].sort().join(',') : '*'}|${sp}`;
        const body = await memo(ovKey, 90e3, async () => {
        const [accts0, { results: healthRows }, connRows, toolRows] = await Promise.all([
          accountsFor(),
          env.DB.prepare(`SELECT * FROM p_cost_health`).all(),
          env.DB.prepare(`SELECT brand_id, kind FROM connections`).all().then(r => r.results || []).catch(() => []),
          env.DB.prepare(`SELECT key, value FROM settings WHERE key LIKE 'emailTool:%'`).all().then(r => r.results || []).catch(() => []),
        ]);
        const accounts = accts0.filter(a => !cScope || cScope.ids.has(a.act_id));
        const byAct = Object.fromEntries(healthRows.map(r => [r.act_id, r]));
        /* The compare period (Home, 2026-10-07): `cmp=prev` is the same number of days
           ending the day before the window; `cmp=yoy` is the same dates a year earlier;
           `cmp=none` skips it. The series rides along so Home can draw the window and
           ghost the compare period behind it without a second round trip per brand. */
        const cmp = ['prev', 'yoy', 'none'].includes(url.searchParams.get('cmp')) ? url.searchParams.get('cmp') : 'prev';
        const wantSeries = url.searchParams.get('series') !== '0';
        /* What each brand has connected (2026-10-09): the page tabs for Google, TikTok, Website and Search show only
           where the brand has that integration, and the Email tab is named for the brand's tool. */
        const connKinds = {};
        for (const r of connRows) (connKinds[r.brand_id] ??= new Set()).add(r.kind);
        const emailTool = {};
        for (const r of toolRows) emailTool[r.key.slice(10)] = r.value;
        /* Every brand is built at once (it was one after another: ten brands of D1 reads, plus a live Triple Whale
           call each on Today, in series). Order is kept: Promise.all answers in the accounts' order. */
        const out = await Promise.all(accounts.map(async a => {
          const today = localDate(a.tz);
          const ym = monthOf(today);
          // Fetch back to the 1st even when the picker window is shorter, so "MTD"
          // is always genuinely month-to-date - a 7-day window used to silently
          // truncate it to the last 7 days and still label it MTD.
          const { from, to } = windowFor(a);
          const monthStart = `${ym}-01`;
          const span = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
          let pFrom = null, pTo = null;
          if (cmp === 'prev') { pTo = addDays(from, -1); pFrom = addDays(pTo, -(span - 1)); }
          else if (cmp === 'yoy') { pFrom = `${+from.slice(0, 4) - 1}${from.slice(4)}`; pTo = `${+to.slice(0, 4) - 1}${to.slice(4)}`; }
          const fetchFrom = [from, monthStart, cmp === 'prev' ? pFrom : from].sort()[0];
          const { rows: allRows, margin_pct, shipping, piv, exp, rules, store } = await seriesFor(env, a, fetchFrom, to);
          const rows = allRows.filter(r => r.date >= from && r.date <= to);
          let prevRows = [];
          if (cmp === 'prev') prevRows = allRows.filter(r => r.date >= pFrom && r.date <= pTo);
          else if (cmp === 'yoy') prevRows = (await seriesFor(env, a, pFrom, pTo).catch(() => ({ rows: [] }))).rows;
          const channels = wantSeries ? await channelsFor(env, a, rows, piv, from, to).catch(() => null) : null;
          const g = goalsFor(a, ym);
          // First load (or a new client) has no snapshot yet — judge inline so the
          // page is never blank, and let refreshIfStale persist it in the background.
          const health = byAct[a.act_id] || (margin_pct != null
            ? { verdict: 'override', reason: `using a flat ${Math.round(margin_pct * 100)}% margin override`, blended: margin_pct }
            : judgeCosts(rows));
          const mtdRows = allRows.filter(r => r.date >= monthStart);
          const plan = planFor(a, ym, mtdRows.filter(r => r.date < today));   // whole days only, see /api/client
          let live = null;
          if (to === today) {
            const day = await twDay(env, request, a, today).catch(() => null);
            if (day) { const row = liveRow(a, day, rules); if (row) { applyAdSpend([row], spread(exp, today, today, [row]).adByDate); liveReplaces(rows, row); liveReplaces(mtdRows, row); } live = { as_of: day.as_of }; }
          }
          return {
            ...pubAccount(a),
            window: totals(rows),
            mtd: totals(mtdRows),
            conn_kinds: [...(connKinds[a.act_id] || [])], email_tool: emailTool[a.act_id] || 'klaviyo',
            // Daily revenue for the sparkline on Overview's cards. A figure says
            // where a brand is; the line says which way it is going, and that is
            // most of what a glance is for. Capped at 60 points so a 90-day window
            // does not push six of these through the payload at full resolution.
            spark: (rows.length > 60 ? rows.slice(-60) : rows).map(r => r.sales ?? null),
            /* Home (2026-10-07): the compare period's totals, the daily series for the window
               and the compare period, and the channel split. Both series are capped at 100
               points; a longer custom window is still summarized correctly by `window`. */
            prev: prevRows.length ? totals(prevRows) : null,
            prev_window: pFrom ? { from: pFrom, to: pTo, kind: cmp } : null,
            /* new_orders / new_rev / cm ride along (2026-10-09) so every Home tile carries its own day-by-day line. */
            series: wantSeries ? rows.slice(-100).map(r => ({ date: r.date, sales: r.sales ?? null, spend: r.spend ?? null, orders: r.orders ?? null, new_orders: r.new_orders ?? null, new_rev: r.new_rev ?? null, cm: r.cm ?? null })) : undefined,
            prev_series: wantSeries && prevRows.length ? prevRows.slice(-100).map(r => ({ date: r.date, sales: r.sales ?? null, spend: r.spend ?? null, orders: r.orders ?? null, new_orders: r.new_orders ?? null, new_rev: r.new_rev ?? null, cm: r.cm ?? null })) : undefined,
            channels: channels || undefined,
            goals: g.sales != null || g.spend != null ? g : null,
            plan, live_as_of: live ? live.as_of : null,
            /* The month the goals and plan are for, and whether that month has its own sales goal typed (goalsPlanned).
               False = the goals above are inherited from an earlier month: show no goal for it. */
            goals_planned: goalsPlanned(a, ym), month: ym,
            margin_pct, cost_health: health, shipping,
            slack_channel: a.slack_channel || null, brief_channel: a.brief_channel || null,
            brief_enabled: !!a.brief_enabled,
            review_first: !!a.review_first,
            report_config: safeJson(a.report_config_json, {}),
            /* Where the store numbers came from (storesource.js). Today's live row, when the window has today, is
               always Triple Whale's live read. */
            ...storeTag(store),
          };
        }));
        return { days, from: qFrom, to: qTo, accounts: out, kind };
        }, { force: url.searchParams.get('fresh') === '1' });
        await refreshIfStale(env, ctx);
        // `kind` lets the frontend hide what a demo session cannot reach. The Daily
        // Brief and Settings both call PROXIED endpoints on the account-health
        // worker, which does not know the demo password and answers 401 - showing a
        // reviewer two tabs that only ever error is worse than not showing them.
        return json(body);
      }

      /* One client: the daily series and totals behind it. */
      if (path === '/api/client') {
        const act = url.searchParams.get('act');
        const acct = (await accountsFor(false)).find(a => a.act_id === act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const { today, from, to } = windowFor(acct);
        const ym = monthOf(today);
        const monthStart = `${ym}-01`;
        const seriesFrom = from < monthStart ? from : monthStart;
        const series = await seriesFor(env, acct, seriesFrom, to);
        const { rows: allRows, margin_pct, shipping, exp, rules, store } = series;
        /* The online store figures beside every closed day (webSplit; NUM-1). A failed read leaves them off: v6 then
           says "All channels" as before, never a wrong number. */
        const web = await webSplit(env, acct, series, seriesFrom, from, to, today).catch(() => null);
        if (web) for (const r of allRows) { const w = web.byDay[r.date]; if (w) withWeb(r, w); }
        const rows = allRows.filter(r => r.date >= from && r.date <= to);
        // planFor spreads the month goal over the days ELAPSED, so it must see the
        // month-to-date rows - the whole window here once pro-rated a plan past 100%.
        // It sees WHOLE days only: a live partial today is added after the plan is
        // pro-rated, so "planned by now" means through yesterday on a Today window.
        const mtdRows = allRows.filter(r => r.date >= monthStart);
        // A partial today the sync stored is not a whole day either (2026-11-26).
        const plan = planFor(acct, ym, mtdRows.filter(r => r.date < today));
        // A single day gets its hourly shape; today additionally gets its live row, in place of a stored one.
        let liveAsOf = null, hours = null;
        if (from === to || to === today) {
          const day = await twDay(env, request, acct, to).catch(() => null);
          if (day) {
            if (from === to) hours = hoursOf(day);
            if (to === today) {
              const row = liveRow(acct, day, rules);
              if (row) {
                applyAdSpend([row], spread(exp, today, today, [row]).adByDate);
                /* today's online store figure: the live row scaled by the web share of Shopify's day so far */
                if (web) withWeb(row, webEstimate(row, web.shop[today]), undefined, true);
                liveReplaces(rows, row); liveReplaces(mtdRows, row);
              }
              liveAsOf = day.as_of;
            }
          }
          if (hours) hours = webHours(hours, rows.find(r => r.date === to));
          /* Orders by hour (walk step 5, 2026-12-18): the store's own paid online-store orders from the order webhooks,
             in the brand's zone. null on every hour when the webhooks sent nothing that day or the day before (not read). */
          if (hours && from === to) {
            const ords = await readShopOrders(env.DB, acct.act_id, to, to);
            const byH = ords ? ordersByHour(ords, to, acct.tz || 'America/Chicago') : null;
            hours = hours.map(x => ({ ...x, orders: byH ? (byH[x.hour] ?? 0) : null }));
          }
        }
        /* Custom expenses over the window (expenses.js, 2026-10-10). `total`/`items` = the ones under contribution margin
           (Net profit = CM minus total); `ad_total`/`ad_items` = the ones already inside ad spend (and so inside CM). */
        const fx = spread(exp, from, to, rows);
        return json({
          account: pubAccount(acct), days, from, to, margin_pct, rows, shipping,
          fixed: { total: fx.total, items: fx.items, ad_total: fx.ad_total, ad_items: fx.ad_items, marketing_total: fx.marketing_total },
          totals: totalsWeb(rows), mtd: totalsWeb(mtdRows),
          goals: goalsFor(acct, ym), plan,
          live_as_of: liveAsOf, hours,
          /* the web_* costs are the day's whole-store costs scaled by its online store share of sales */
          ...(rows.some(r => r.web_sales != null) ? { web_costs: 'scaled' } : {}),
          /* The month goals and plan are for (the brand's own month today) has its own sales goal typed (goalsPlanned). */
          goals_planned: goalsPlanned(acct, ym),
          /* Where the store numbers came from (storesource.js); today's live row is Triple Whale's live read. */
          ...storeTag(store),
        });
      }

      /* Costs page: is this client's cost data trustworthy, and if not, why? */
      /* The bottom-up forecast: where the month actually lands, and which layer
         explains the gap to the goal. */
      if (path === '/api/forecast') {
        const act = url.searchParams.get('act');
        const acct = (await accountsFor(false)).find(a => a.act_id === act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const ym = url.searchParams.get('month') || monthOf(localDate(acct.tz));
        const f = await forecastFor(env, acct, ym);
        if (!f) return json({ error: 'not enough Triple Whale history to forecast yet' }, 400);
        return json({ account: pubAccount(acct), ...f });
      }

      /* The month plan: what the last six months did, what next month looks like
         at each growth choice, and whether the client has agreed to it. */
      if (path === '/api/plan' && request.method === 'GET') {
        const act = url.searchParams.get('act');
        const acct = (await accountsFor(false)).find(a => a.act_id === act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const today = localDate(acct.tz);
        const ym = url.searchParams.get('month') || monthOf(today);
        const history = await monthHistory(env, acct, monthOf(today) > ym ? monthOf(today) : ym, 8);

        // Basis: the last COMPLETE month if we have one, else the current month's
        // run-rate. Agreeing next month against a half-finished month would lowball it.
        const complete = history.filter(h => !h.empty && !h.partial && h.days >= h.days_in_month - 2 && h.month < ym);
        const lastComplete = complete[complete.length - 1] || null;
        const current = history.find(h => h.month === monthOf(today) && !h.empty && h.month < ym) || null;
        const basis = lastComplete
          ? { sales: lastComplete.sales, label: `${lastComplete.month} actual`, month: lastComplete.month }
          : current
          ? { sales: current.sales / current.days * current.days_in_month, label: `${current.month} run-rate`, month: current.month }
          : null;

        const fc = await forecastFor(env, acct, monthOf(today));
        // Deliberately mixed windows, so both are stated rather than assumed:
        // efficiency and returning behavior come from the most RECENT 28 days
        // (they move), while the revenue basis and margin come from the last
        // COMPLETE month (a part-month would lowball the goal).
        const marginSrc = lastComplete || current;
        // What the data says. These are the DEFAULTS, never the final word — the
        // planner can overrule any of them, because a number the app derived and
        // will not let you change is the one a client asks about on the call.
        const measured = {
          returning_per_day: fc?.basis?.returning_per_day ?? null,
          amer: fc?.basis?.amer ?? null,
          margin: marginSrc?.margin ?? null,
        };
        const savedPlan = await env.DB.prepare(`SELECT * FROM p_plan WHERE act_id = ?1 AND month = ?2`).bind(act, ym).first();
        const ov = safeJson(savedPlan?.assumptions_json, {}) || {};
        // An override only counts when it is a real number. `null` and `''` mean
        // "back to measured", which is how the reset button clears one.
        const pick = k => (ov[k] != null && ov[k] !== '' && isFinite(+ov[k])) ? +ov[k] : measured[k];
        const ctx = {
          days_in_month: daysInMonth(ym),
          returning_per_day: pick('returning_per_day'),
          amer: pick('amer'),
          margin: pick('margin'),
          measured,
          // Which of the three the planner set by hand. The UI badges these and the
          // client-facing plan link names them, so nobody has to guess later where
          // a number came from.
          overrides: Object.fromEntries(['returning_per_day', 'amer', 'margin']
            .filter(k => pick(k) !== measured[k]).map(k => [k, pick(k)])),
          // The hard deck: the least we keep spending per day, whatever the month
          // does. Not a cap and not part of the arithmetic — a floor that has to be
          // breached deliberately, because a plan whose logic argues spend down to
          // zero costs next month too.
          spend_floor_per_day: (ov.spend_floor_per_day != null && ov.spend_floor_per_day !== '' && isFinite(+ov.spend_floor_per_day))
            ? +ov.spend_floor_per_day : null,
          sources: {
            trailing_days: fc?.basis?.days ?? null,
            trailing_from: fc?.basis?.from ?? null,
            trailing_to: fc?.basis?.to ?? null,
            margin_month: marginSrc?.month ?? null,
            basis_month: basis?.month ?? null,
            trailing_spend_per_day: fc?.basis?.spend_per_day ?? null,
          },
        };
        const options = basis ? [0, 0.1, 0.2, 0.3].map(g => planMath('growth', g, ctx, basis.sales)) : [];

        // A month that has already run is a record, not a decision: show what was
        // planned against what actually happened, and lock the controls.
        const today2 = monthOf(today);
        const status = ym < today2 ? 'past' : ym === today2 ? 'current' : 'future';
        let actual = null;
        if (status !== 'future') {
          const h = history.find(x => x.month === ym && !x.empty);
          if (h) actual = { sales: h.sales, spend: h.spend, cm: h.cm, mer: h.mer, amer: h.amer,
            days: h.days, days_in_month: h.days_in_month, partial: !!h.partial };
        }
        const saved = savedPlan;
        return json({
          account: pubAccount(acct), month: ym, status, actual, history, basis, ctx, options,
          // Catch-up: what it takes from here. Only the month in flight has one.
          to_hit: (status === 'current' && fc) ? fc.to_hit : null,
          pace: (status === 'current' && fc) ? {
            days_elapsed: fc.days_elapsed, days_remaining: fc.days_remaining,
            days_in_month: fc.days_in_month, mtd_sales: fc.mtd?.sales ?? null,
            mtd_spend: fc.mtd?.spend ?? null, spend_per_day: fc.basis?.spend_per_day ?? null,
            projected: fc.projected, at_pace: fc.at_current_pace?.sales ?? null,
            store_source: fc.store_source,
          } : null,
          goals: planGoals(acct, ym), plan: saved || null,
          // A month only counts as planned if somebody planned THAT month. The
          // `default` block is an inheritance convenience and would otherwise make
          // every future month look like it already had a plan. And only with a sales
          // goal of its own (goalsPlanned): a margin or spend-only save makes a key too.
          planned: goalsPlanned(acct, ym),
          current_month: today2,
          at_current_pace: fc ? { projected: fc.at_current_pace?.sales ?? null, month: fc.month } : null,
          /* Where the history's store numbers came from (storesource.js); the pace has its own store_source. */
          ...storeTag(history.store),
        });
      }

      /* Save the agreed plan. Writes the goals everything else reads, and records
         the story around them separately. */
      if (path === '/api/plan' && request.method === 'PUT') {
        const b = await request.json().catch(() => ({}));
        const acct = await env.DB.prepare(`SELECT * FROM brand_accounts WHERE act_id = ?1`).bind(b.act).first();
        if (!acct) return json({ error: 'unknown account' }, 404);
        const ym = b.month || monthOf(localDate(acct.tz));
        if (b.sales == null || !(+b.sales > 0)) return json({ error: 'a sales goal is required' }, 400);

        const goals = safeJson(acct.goals_json, {});
        const keep = goals[ym]?.cm_pct ?? goals.default?.cm_pct ?? null;
        const m = { sales: +b.sales };
        if (b.spend != null && b.spend !== '') m.spend = +b.spend;
        if (b.amer != null && b.amer !== '') m.amer = +b.amer;
        if (keep != null) m.cm_pct = keep;
        const tot = keepTotal(b, goals[ym]?.total);   // the whole-business goal rides along, never clobbered
        if (tot != null) m.total = tot;
        m.set = goalStamp(ym, 'plan');   // provenance: a person saved THIS month's goal (v6 plan/model.js planIsReal)
        keepDefaultMonth(goals, ym);   // the legacy default goal keeps its month before default is rewritten
        goals[ym] = m;
        goals.default = { ...m };
        await env.DB.prepare(`UPDATE brands SET goals_json = ?2 WHERE id = ?1`)
          .bind(acct.act_id, JSON.stringify(goals)).run();

        const prev = await env.DB.prepare(`SELECT share_token, agreed_at, agreed_by FROM p_plan WHERE act_id = ?1 AND month = ?2`).bind(acct.act_id, ym).first();
        // Changing the numbers invalidates any previous sign-off — you cannot agree
        // to a plan and then quietly move it.
        const numbersChanged = b.reagree === true;
        // Only the keys actually overridden are stored. Sending null or '' for one
        // drops it, which is what the "use measured" reset does — the alternative,
        // freezing today's measured value into the row, would silently stop the
        // default from tracking the data.
        const AK = ['returning_per_day', 'amer', 'margin', 'spend_floor_per_day'];
        const assumptions = {};
        if (b.assumptions && typeof b.assumptions === 'object') {
          for (const k of AK) {
            const v = b.assumptions[k];
            if (v != null && v !== '' && isFinite(+v)) assumptions[k] = +v;
          }
          // Which of the three is CALCULATED, and therefore the one that absorbs a
          // month running hot or cold. 'spend' means the budget moves to chase the
          // revenue goal; anything else means the budget was typed and holds. Stored
          // so the client link can say which was agreed rather than infer it.
          if (['sales', 'spend', 'mer'].includes(b.assumptions.derive)) assumptions.derive = b.assumptions.derive;
        }
        const assumptionsJson = Object.keys(assumptions).length ? JSON.stringify(assumptions) : null;

        await env.DB.prepare(
          `INSERT INTO p_plan (act_id, month, growth_pct, basis_sales, basis_label, required_spend, expected_cm, agreed_at, agreed_by, share_token, note, assumptions_json, updated_at)
           VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,datetime('now'))
           ON CONFLICT(act_id, month) DO UPDATE SET growth_pct=excluded.growth_pct, basis_sales=excluded.basis_sales,
             basis_label=excluded.basis_label, required_spend=excluded.required_spend, expected_cm=excluded.expected_cm,
             agreed_at=excluded.agreed_at, agreed_by=excluded.agreed_by, note=excluded.note,
             assumptions_json=excluded.assumptions_json, updated_at=datetime('now')`,
        ).bind(acct.act_id, ym, b.growth_pct ?? null, b.basis_sales ?? null, b.basis_label ?? null,
          b.spend ?? null, b.expected_cm ?? null,
          numbersChanged ? null : (prev?.agreed_at ?? null),
          numbersChanged ? null : (prev?.agreed_by ?? null),
          prev?.share_token ?? null, b.note ?? null, assumptionsJson).run();
        return json({ ok: true, goals: pubGoals(m, true) });
      }

      /* Client sign-off, and the read-only link you take to the call. */
      if (path === '/api/plan-agree' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const acct = await env.DB.prepare(`SELECT * FROM brand_accounts WHERE act_id = ?1`).bind(b.act).first();
        if (!acct) return json({ error: 'unknown account' }, 404);
        const g = goalsFor({ ...acct, goals: safeJson(acct.goals_json, {}) }, b.month);
        if (g.sales == null) return json({ error: 'there is no plan for this month to agree to yet' }, 400);
        // Upsert: a plan can exist as goals without a p_plan row (goals set from the
        // Daily Brief page, say), and you should still be able to record sign-off.
        const at = b.agreed ? new Date().toISOString() : null;
        await env.DB.prepare(
          `INSERT INTO p_plan (act_id, month, agreed_at, agreed_by, updated_at)
           VALUES (?1,?2,?3,?4,datetime('now'))
           ON CONFLICT(act_id, month) DO UPDATE SET agreed_at = excluded.agreed_at,
             agreed_by = excluded.agreed_by, updated_at = datetime('now')`,
        ).bind(b.act, b.month, at, b.agreed ? (b.by || 'Mobius') : null).run();
        return json({ ok: true, agreed_at: at });
      }
      if (path === '/api/plan-share' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const acct2 = await env.DB.prepare(`SELECT * FROM brand_accounts WHERE act_id = ?1`).bind(b.act).first();
        if (!acct2) return json({ error: 'unknown account' }, 404);
        const g2 = goalsFor({ ...acct2, goals: safeJson(acct2.goals_json, {}) }, b.month);
        if (g2.sales == null) return json({ error: 'set a revenue goal for this month first' }, 400);
        const row = await env.DB.prepare(`SELECT share_token FROM p_plan WHERE act_id = ?1 AND month = ?2`).bind(b.act, b.month).first();
        let token = row?.share_token;
        if (!token) {
          token = crypto.randomUUID().replace(/-/g, '');
          await env.DB.prepare(
            `INSERT INTO p_plan (act_id, month, share_token, updated_at) VALUES (?1,?2,?3,datetime('now'))
             ON CONFLICT(act_id, month) DO UPDATE SET share_token = excluded.share_token, updated_at = datetime('now')`,
          ).bind(b.act, b.month, token).run();
        }
        return json({ ok: true, url: `${DASHBOARD_URL}?plan=${token}` });
      }

      /* Mint (or return) this client's read-only performance link. */
      /* Freeze the creative browser exactly as it is on screen and mint a link.
         The whole payload is stored, including the baked cover images, because
         Meta's asset URLs are signed and expire - a link that renders empty
         boxes in a fortnight is worse than no link. */
      if (path === '/api/ad-share' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        if (!b.act || !b.data || !Array.isArray(b.data.ads)) return json({ error: 'nothing to share' }, 400);
        const acct = (await accountsFor(false)).find(a => a.act_id === b.act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const token = crypto.randomUUID().replace(/-/g, '');
        // Strip at MINT as well as at read. The read path is the guarantee, but
        // storing an act_id we never intend to serve is how a future change to
        // that path turns into a leak.
        const clean = { ...b.data };
        delete clean.account; delete clean.floor; delete clean.matched; delete clean.acct_cpa;
        delete clean.total_spend; delete clean.shown_spend; delete clean.timing;
        clean.ads = (clean.ads || []).map(a => { const c = { ...a }; delete c.share; delete c.material; delete c.status; delete c.video_id; delete c.page_id; return c; });
        /* Only this brand's ads go into the link (2026-10-14 audit: the list comes from the browser). */
        const askedIds = clean.ads.map(a => String(a.ad_id || '')).filter(Boolean).slice(0, 400);
        const ownIds = new Set();
        for (let i = 0; i < askedIds.length; i += 90) {
          const part = askedIds.slice(i, i + 90);
          const r = await env.DB.prepare(`SELECT ad_id FROM ads WHERE act_id IN ${metaOf(1)} AND ad_id IN (${part.map((_, j) => '?' + (j + 2)).join(',')})`).bind(acct.act_id, ...part).all().catch(() => ({ results: [] }));
          for (const x of r.results || []) ownIds.add(x.ad_id);
        }
        clean.ads = clean.ads.filter(a => ownIds.has(String(a.ad_id || '')));
        await env.DB.prepare(
          `INSERT INTO p_ad_share (token, act_id, label, data_json) VALUES (?1,?2,?3,?4)`,
        ).bind(token, b.act, String(b.label || '').slice(0, 120), JSON.stringify(clean)).run();
        return json({ ok: true, token, url: `${DASHBOARD_URL}?ads=${token}` });
      }

      if (path === '/api/profit-share' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const acct = (await accountsFor(false)).find(a => a.act_id === b.act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        let token;
        if (b.regenerate) {
          token = crypto.randomUUID().replace(/-/g, '');
          await env.DB.prepare(
            `INSERT INTO p_profit_share (act_id, token, created_at) VALUES (?1,?2,datetime('now'))
             ON CONFLICT(act_id) DO UPDATE SET token = excluded.token, created_at = datetime('now')`,
          ).bind(b.act, token).run();
        } else {
          token = await profitShareToken(env, b.act);
        }
        return json({ ok: true, url: `${DASHBOARD_URL}?perf=${token}`, regenerated: !!b.regenerate });
      }

      /* Every client's Shopify connection state, plus the link that connects one.
       * Cole asked where clients get added moving forward - this is that screen. */
      if (path === '/api/connections') {
        const accounts = await accountsFor(false);
        /* Never SELECT *: this answer goes to the browser and the row holds the store's tokens. */
        /* orders_* (shopsync.js) exist once the first daily sync ran; before that, read the older shape. */
        const BASE_COLS = `shop, act_id, scopes, installed_at, uninstalled_at, last_sync_at, (access_token <> '') AS access_token`;
        const { results: shops } = await env.DB.prepare(`SELECT ${BASE_COLS}, orders_sync_at, orders_days, orders_error, backfill_cursor, backfill_done_at, backfill_error FROM p_shopify`).all()
          .catch(() => env.DB.prepare(`SELECT ${BASE_COLS}, orders_sync_at, orders_days, orders_error FROM p_shopify`).all())
          .catch(() => env.DB.prepare(`SELECT ${BASE_COLS} FROM p_shopify`).all())
          .catch(() => ({ results: [] }));
        const { results: addrRows } = await env.DB.prepare(`SELECT act_id, shop FROM p_shop_address`).all().catch(() => ({ results: [] }));
        const addrBy = Object.fromEntries(addrRows.map(r => [r.act_id, r.shop]));
        const { results: coRows } = await env.DB.prepare(
          `SELECT act_id, COUNT(*) AS n, MAX(as_of) AS as_of FROM p_cohorts GROUP BY act_id`,
        ).all().catch(() => ({ results: [] }));
        const coBy = Object.fromEntries(coRows.map(r => [r.act_id, r]));
        /* The web pixel per store (shoppixel.js): on, and when it last sent a visit. */
        await ensureLcShop(env).catch(() => {});
        const { results: pxRows } = await env.DB.prepare(`SELECT shop, enabled, pixel_id, last_event_at FROM p_lc_shop`).all().catch(() => ({ results: [] }));
        const pxBy = Object.fromEntries(pxRows.map(r => [r.shop, r]));

        const byAct = {};
        for (const sh of shops) if (sh.act_id) (byAct[sh.act_id] ??= []).push(sh);
        // The listing link works for any store; without it a store only gets a link if we know its address
        // (typed for the brand, an earlier install, or the Triple Whale shop, in that order).
        const installUrl = d => shopifyInstallLink(env, d);

        const clients = accounts.map(a => {
          const rows = byAct[a.act_id] || [];
          const live = rows.find(r => !r.uninstalled_at && r.access_token);
          const past = rows[0];
          const co = coBy[a.act_id];
          return {
            act_id: a.act_id, name: a.name, active: !!a.active,
            shop: live?.shop ?? past?.shop ?? addrBy[a.act_id] ?? a.tw_shop ?? null,
            shop_address: addrBy[a.act_id] ?? null,
            // installed, but the token ran out for good: the owner opens the app in Shopify once
            reconnect: !live && !!past && !past.uninstalled_at,
            // 'uninstalled' is deliberately distinct from 'not_connected': a merchant
            // who removed the app looks identical otherwise, and that is the one case
            // where the data silently stops updating.
            status: live ? 'connected' : past ? 'uninstalled' : 'not_connected',
            installed_at: live?.installed_at ?? null,
            uninstalled_at: live ? null : (past?.uninstalled_at ?? null),
            last_sync_at: live?.last_sync_at ?? null,
            // required scopes this store has not granted yet (a scope added after it installed): its owner opens
            // the app in Shopify once and Shopify asks for them
            missing_scopes: live ? missingScopes(live.scopes) : [],
            // Shopify daily store totals (p_shop_daily): when they last synced, how many days are stored, the last error
            orders_sync_at: live?.orders_sync_at ?? null, orders_days: live?.orders_days ?? 0, orders_error: live?.orders_error ?? null,
            // the read_all_orders history backfill: not started (null) / reading from <cursor> / done
            backfill: live ? (live.backfill_done_at ? 'done' : !holdsAllOrders(live.scopes) ? 'needs read_all_orders' : live.backfill_cursor || 'not started') : null,
            backfill_error: live?.backfill_error ?? null,
            cohort_months: co?.n ?? 0, cohort_as_of: co?.as_of ?? null,
            pixel: live ? { on: !!(pxBy[live.shop]?.enabled && pxBy[live.shop]?.pixel_id), last_event_at: pxBy[live.shop]?.last_event_at ?? null } : { on: false, last_event_at: null },
            install_url: installUrl(addrBy[a.act_id] || live?.shop || past?.shop || a.tw_shop),
          };
        });

        // Installed but matched no client. Without this list the store's data is
        // stranded and nothing on screen ever says why.
        const unmatched = shops.filter(sh => !sh.act_id && !sh.uninstalled_at)
          .map(sh => ({ shop: sh.shop, installed_at: sh.installed_at }));

        return json({ clients, unmatched, app_configured: !!env.SHOPIFY_API_KEY });
      }

      /* Pull cohorts from Shopify for one connected store, or for all of them.
       * Manual rather than cron: this account is at the free-plan trigger limit, and
       * cohorts move slowly enough that on-demand plus the nightly account-health
       * pass is sufficient. One shop at a time - each is two ShopifyQL round trips
       * plus a D1 batch, and six in one invocation would risk the subrequest cap. */
      if (path === '/api/cohort-sync' && request.method === 'POST') {
        const act = url.searchParams.get('act');
        const { results: shops } = await env.DB.prepare(
          `SELECT shop, act_id FROM p_shopify WHERE uninstalled_at IS NULL AND access_token <> ''
             AND act_id IS NOT NULL ${act && act !== 'all' ? 'AND act_id = ?1' : ''}`,
        ).bind(...(act && act !== 'all' ? [act] : [])).all().catch(() => ({ results: [] }));
        if (!shops.length) return json({ error: 'no connected store for that client' }, 404);
        const out = [];
        for (const row of shops) {
          try { out.push(await syncCohorts(env, row)); }
          catch (e) { out.push({ shop: row.shop, act_id: row.act_id, error: e.message }); }
        }
        return json({ ok: out.some(r => r.months), results: out });
      }

      /* Shopify daily store totals (shopsync.js -> p_shop_daily) for ONE brand's store: a backfill or a re-read.
       * ?act=<brand>&days=90 (max 400). Money per day comes from ShopifyQL for the whole range; paid orders and new vs
       * returning come from the orders list, which reaches back 60 days unless the store granted read_all_orders.
       * One store per call (Shopify rate limits, the subrequest cap); a busy store answers resume_from: call again
       * with &from=<that day>. The hourly account-health tick keeps the last 3 days fresh after this. */
      /* Locus visit tracking (own tracking PR 2, shoppixel.js): the web pixel on one brand's store.
         GET ?act=<brand> (team): { on, pixel_id, scopes_ok, last_event_at, events_24h, embed_seen_at, email_match, embed_link }.
         POST { act, on } (owner): switch it. Turning on needs the store to have allowed the two pixel scopes already
         (the owner presses Turn on inside the app, which asks Shopify); otherwise 403 needs_scopes. */
      if (path === '/api/shopify/pixel' && (request.method === 'GET' || request.method === 'POST')) {
        if ((await authKind(request, env)) !== 'admin') return json({ error: 'team only' }, 403);
        /* ?act=all (team, own tracking PR 3): every brand with a connected store and its pixel state, from D1 only. The
           brand guard drops the brands a teammate is not given (each row carries act_id). */
        if (request.method === 'GET' && url.searchParams.get('act') === 'all') {
          return json({ act: 'all', brands: await pixelList(env, await accountsFor(false).catch(() => [])) });
        }
        const b = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
        if (request.method === 'POST' && !(await isOwner(request, env))) return json({ error: 'owner only' }, 403);
        const act = await resolveBrandId(env, String(b.act || url.searchParams.get('act') || '')).catch(() => '') || String(b.act || url.searchParams.get('act') || '');
        if (!act) return json({ error: 'act is required' }, 400);
        const row = await env.DB.prepare(
          `SELECT shop, act_id, scopes FROM p_shopify WHERE act_id = ?1 AND uninstalled_at IS NULL AND access_token <> '' ORDER BY installed_at DESC LIMIT 1`,
        ).bind(act).first().catch(() => null);
        if (!row) return json({ error: 'no connected store for that brand' }, 404);
        if (request.method === 'POST') {
          try {
            const token = await shopToken(env, row.shop);
            if (b.on === false) await pixelOff(env, row.shop, { token });
            else await pixelOn(env, row.shop, { token, scopes: row.scopes, actId: row.act_id });
          } catch (e) { return json({ error: e.message, code: e.code || null }, e.status && e.status >= 400 && e.status < 600 ? e.status : 500); }
        }
        return json({ act, shop: row.shop, ...(await pixelStatus(env, row.shop, { scopes: row.scopes, token: request.method === 'GET' ? await shopToken(env, row.shop).catch(() => null) : null })), embed_link: embedLink(row.shop, env.SHOPIFY_API_KEY) });
      }

      /* The order join (own tracking PR 3, attr.js; rows written by the locus-track worker). Team only, one brand.
         GET /api/attr/order?act=<brand>&order=<id>: the order, its touches oldest first, join_via.
         GET /api/attr/coverage?act=<brand>|all&from=&to= (default the last 14 days, today included): per day, web
         orders, joined, by source, cross device, no touch; act=all gives one line per brand. */
      if ((path === '/api/attr/order' || path === '/api/attr/coverage') && request.method === 'GET') {
        if ((await authKind(request, env)) !== 'admin') return json({ error: 'team only' }, 403);
        const raw = String(url.searchParams.get('act') || '');
        if (!raw) return json({ error: 'act is required' }, 400);
        const act = raw === 'all' ? 'all' : (await resolveBrandId(env, raw).catch(() => '')) || raw;
        if (path === '/api/attr/order') {
          if (act === 'all') return json({ error: 'one brand at a time: ?act=<brand id>' }, 400);
          const r = await attrOrder(env, act, url.searchParams.get('order'));
          return r ? json(r) : json({ error: 'no such order for that brand' }, 404);
        }
        const acct = act === 'all' ? null : (await accountsFor(false)).find(a => a.act_id === act);
        const today = localDate(acct?.tz || 'America/Chicago');
        const DAY = /^\d{4}-\d{2}-\d{2}$/;
        const to = DAY.test(url.searchParams.get('to') || '') ? url.searchParams.get('to') : today;
        const from = DAY.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : addDays(to, -13);
        if (from > to) return json({ error: 'from is after to' }, 400);
        if (from < addDays(to, -365)) return json({ error: 'at most a year at a time' }, 400);
        return json(await attrCoverage(env, act, from, to));
      }

      /* Locus against Triple Whale (attrcompare.js, own tracking PR 5). Team only, read only.
         GET /api/attr/compare?act=<brand>&from=&to=&win=30|7|life&model=lastPlatformClick (default the 14 days ending
         yesterday): per platform, the top 20 Meta ads by spend, coverage, per day and the gates.
         GET /api/attr/compare-all?from=&to=: one line per brand (each carries act_id for the brand guard). */
      if ((path === '/api/attr/compare' || path === '/api/attr/compare-all') && request.method === 'GET') {
        if ((await authKind(request, env)) !== 'admin') return json({ error: 'team only' }, 403);
        const accts = await accountsFor(false);
        let acct = null;
        if (path === '/api/attr/compare') {
          const raw = String(url.searchParams.get('act') || '');
          if (!raw || raw === 'all') return json({ error: 'one brand at a time: ?act=<brand id>' }, 400);
          const act = (await resolveBrandId(env, raw).catch(() => '')) || raw;
          acct = accts.find(a => a.act_id === act);
          if (!acct) return json({ error: 'unknown account' }, 404);
        }
        const DAY = /^\d{4}-\d{2}-\d{2}$/;
        const to = DAY.test(url.searchParams.get('to') || '') ? url.searchParams.get('to') : addDays(localDate(acct?.tz || 'America/Chicago'), -1);
        const from = DAY.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : addDays(to, -13);
        if (from > to) return json({ error: 'from is after to' }, 400);
        if (from < addDays(to, -91)) return json({ error: 'at most 92 days at a time' }, 400);
        if (!acct) return json(await compareAll(env, accts, { from, to }));
        const [status, out] = await compare(env, acct, { from, to, win: url.searchParams.get('win') || '30', model: url.searchParams.get('model') || 'lastPlatformClick' });
        return json(out, status);
      }

      /* The Shopify journey backfill (shopjourney.js journeyBackfill) for ONE brand's store: web orders of a window of at
       * most 92 days, their journeys into lc_journey (orders the webhooks never saw get a small row first). OWNER ONLY.
       * ?act=<brand>&from=YYYY-MM-DD&to=YYYY-MM-DD&pages=10 (max 40, 10 orders a page); a long window answers
       * resume_after: call again with &after=<that>. The locus-track worker joins the orders at its daily run. */
      if (path === '/api/shopify/journeys-backfill' && request.method === 'POST') {
        if (!(await isOwner(request, env))) return json({ error: 'owner only' }, 403);
        const act = url.searchParams.get('act');
        if (!act || act === 'all') return json({ error: 'one brand at a time: ?act=<brand id>' }, 400);
        const row = await env.DB.prepare(
          `SELECT shop, act_id, scopes FROM p_shopify WHERE act_id = ?1 AND uninstalled_at IS NULL AND access_token <> '' ORDER BY installed_at DESC LIMIT 1`,
        ).bind(act).first().catch(() => null);
        if (!row) return json({ error: 'no connected store for that client' }, 404);
        try {
          const token = await shopToken(env, row.shop);
          const r = await journeyBackfill(env, row, { token, from: url.searchParams.get('from'), to: url.searchParams.get('to'),
            after: url.searchParams.get('after') || null, maxPages: Number(url.searchParams.get('pages')) || 10 });
          return json({ ok: true, act_id: row.act_id, ...r });
        } catch (e) {
          return json({ ok: false, shop: row.shop, act_id: row.act_id, error: e.message }, e.status === 400 ? 400 : 502);
        }
      }

      if (path === '/api/shopify/orders-sync' && request.method === 'POST') {
        if (!(await isOwner(request, env))) return json({ error: 'owner only' }, 403);
        const act = url.searchParams.get('act');
        if (!act || act === 'all') return json({ error: 'one brand at a time: ?act=<brand id>' }, 400);
        /* The SELECT below names columns shopsync.js adds (orders_denied_at): make them first, or on a database the
           hourly tick has not touched yet the read throws and every store reads as not connected. */
        await ensureShopDaily(env);
        const row = await env.DB.prepare(
          `SELECT shop, act_id, scopes, orders_denied_at, orders_error, orders_sync_resume FROM p_shopify WHERE act_id = ?1 AND uninstalled_at IS NULL AND access_token <> '' ORDER BY installed_at DESC LIMIT 1`,
        ).bind(act).first().catch(() => null);
        if (!row) return json({ error: 'no connected store for that client' }, 404);
        const days = Math.min(400, Math.max(1, Number(url.searchParams.get('days')) || 90));
        try {
          const token = await shopToken(env, row.shop);
          /* &money=orders: money from the orders list for this run (ShopifyQL is asked otherwise, and a refusal
             falls back to the orders list by itself). Inside the 6-hour hold after a ShopifyQL refusal it is not asked;
             &reprobe=1 asks it anyway (to check whether the access has arrived). */
          const money = url.searchParams.get('money') === 'orders' ? 'orders' : undefined;
          /* Passes until the range is done or &pages= orders pages are spent (default 400); a call that runs out says
             where it stopped (progress, resume_from) and the next call carries on there by itself (&restart=1: over). */
          const r = await syncShopOrders(env, row, { token, days, money, reprobe: url.searchParams.get('reprobe') === '1',
            from: url.searchParams.get('from') || undefined, restart: url.searchParams.get('restart') === '1',
            budgetPages: Number(url.searchParams.get('pages')) || undefined });
          return json({ ok: true, ...r });
        } catch (e) {
          await noteSyncError(env, row.shop, e.message);
          return json({ ok: false, shop: row.shop, act_id: row.act_id, error: e.message }, 502);
        }
      }

      /* Product sales and sales channels per day (shoplines.js) for ONE brand's store: starts Shopify's bulk read of the
       * next range (the last 3 days, else the next week of history), or, when one is running, checks it and writes it once
       * done. &from=&to= reads a chosen range. Call again until step is 'written'. The hourly tick does the same. OWNER ONLY. */
      if (path === '/api/shopify/lines-sync' && request.method === 'POST') {
        if (!(await isOwner(request, env))) return json({ error: 'owner only' }, 403);
        const act = url.searchParams.get('act');
        if (!act || act === 'all') return json({ error: 'one brand at a time: ?act=<brand id>' }, 400);
        await ensureLines(env);
        const row = await env.DB.prepare(
          `SELECT shop, act_id, lines_op, lines_recent_at, lines_back, lines_last, lines_tries FROM p_shopify WHERE act_id = ?1 AND uninstalled_at IS NULL AND access_token <> '' ORDER BY installed_at DESC LIMIT 1`,
        ).bind(act).first().catch(() => null);
        if (!row) return json({ error: 'no connected store for that client' }, 404);
        const from = url.searchParams.get('from'), to = url.searchParams.get('to');
        const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
        const range = isDay(from) && isDay(to) && from <= to ? { from, to } : null;
        try {
          const token = await shopToken(env, row.shop);
          const r = await linesStep(env, row, { token, range: row.lines_op ? null : range });
          return json({ ok: r.step !== 'failed', ...r });
        } catch (e) {
          return json({ ok: false, shop: row.shop, act_id: row.act_id, error: e.message }, 502);
        }
      }

      /* The read_all_orders history backfill (shopsync.js backfillShopOrders) for ONE brand's store, one chunk per
       * call: ?act=<brand>&pages=20 (max 200), &restart=1 starts again from the store's first order. The hourly
       * account-health tick carries on from the cursor by itself. OWNER ONLY. */
      if (path === '/api/shopify/backfill' && request.method === 'POST') {
        if (!(await isOwner(request, env))) return json({ error: 'owner only' }, 403);
        const act = url.searchParams.get('act');
        if (!act || act === 'all') return json({ error: 'one brand at a time: ?act=<brand id>' }, 400);
        await ensureShopDaily(env);
        const row = await env.DB.prepare(
          `SELECT shop, act_id, scopes, backfill_cursor, backfill_done_at FROM p_shopify WHERE act_id = ?1 AND uninstalled_at IS NULL AND access_token <> '' ORDER BY installed_at DESC LIMIT 1`,
        ).bind(act).first().catch(() => null);
        if (!row) return json({ error: 'no connected store for that client' }, 404);
        if (!holdsAllOrders(row.scopes)) return json({ ok: false, shop: row.shop, error: 'The store has not approved read_all_orders yet: its owner opens the app in Shopify once.' }, 409);
        try {
          const token = await shopToken(env, row.shop);
          const r = await backfillShopOrders(env, row, { token, maxPages: Number(url.searchParams.get('pages')) || 20,
            restart: url.searchParams.get('restart') === '1' });
          return json({ ok: !r.error, ...r });
        } catch (e) {
          await env.DB.prepare(`UPDATE p_shopify SET backfill_error = ?2 WHERE shop = ?1`).bind(row.shop, String(e.message).slice(0, 300)).run().catch(() => {});
          return json({ ok: false, shop: row.shop, act_id: row.act_id, error: e.message }, 502);
        }
      }

      /* Shopify customers/data_request exports (shoporders.js dataRequest), for the team to send to the store owner.
       * GET ?status=ready|sent|all (default ready), &id=<n> returns one with its export. POST /api/shopify/data-requests/<id>/sent
       * marks one sent. OWNER ONLY: the export is a customer's order history. */
      if (path === '/api/shopify/data-requests' && request.method === 'GET') {
        if (!(await isOwner(request, env))) return json({ error: 'owner only' }, 403);
        await ensureShopOrders(env);
        const id = Number(url.searchParams.get('id'));
        if (id) {
          const r = await env.DB.prepare(`SELECT * FROM p_shop_data_requests WHERE id = ?1`).bind(id).first().catch(() => null);
          if (!r) return json({ error: 'not found' }, 404);
          return json({ ...r, export: safeJson(r.export_json, null), export_json: undefined });
        }
        const st = url.searchParams.get('status') || 'ready';
        const { results } = await env.DB.prepare(
          `SELECT id, shop, customer_id, request_id, requested_at, status, sent_at, length(export_json) AS export_bytes
             FROM p_shop_data_requests ${st === 'all' ? '' : 'WHERE status = ?1'} ORDER BY requested_at DESC LIMIT 200`,
        ).bind(...(st === 'all' ? [] : [st])).all().catch(() => ({ results: [] }));
        return json({ requests: results });
      }
      let sdr;
      if ((sdr = path.match(/^\/api\/shopify\/data-requests\/(\d+)\/sent$/)) && request.method === 'POST') {
        if (!(await isOwner(request, env))) return json({ error: 'owner only' }, 403);
        await ensureShopOrders(env);
        const r = await env.DB.prepare(`UPDATE p_shop_data_requests SET status = 'sent', sent_at = datetime('now') WHERE id = ?1`).bind(Number(sdr[1])).run();
        return json({ ok: (r.meta?.changes || 0) > 0 });
      }

      /* Shopify daily store totals for one brand, oldest first: ?act=<brand>&days=30. */
      if (path === '/api/shopify/daily') {
        const act = url.searchParams.get('act');
        if (!act) return json({ error: 'act required' }, 400);
        const days = Math.min(400, Math.max(1, Number(url.searchParams.get('days')) || 30));
        /* A read only: no CREATE or ALTER here. Before the first sync the table is missing, which reads as no rows. */
        const { results } = await env.DB.prepare(
          `SELECT * FROM p_shop_daily WHERE act_id = ?1 ORDER BY day DESC LIMIT ?2`,
        ).bind(act, days).all().catch(() => ({ results: [] }));
        return json({ act, rows: results.reverse() });
      }

      /* Where one brand's store numbers come from (storesource.js, 2026-11-26).
         GET ?act=<brand>&days=30: the setting, the source the window picks and the daily totals from it.
         PUT { act, mode: 'auto' | 'tw' | 'shopify' }: the brand setting (team only). 'auto' = Shopify once it covers
         the window, else Triple Whale; 'tw' and 'shopify' force one. */
      if (path === '/api/store-source') {
        const act = request.method === 'GET' ? url.searchParams.get('act') : null;
        if (request.method === 'GET') {
          const acct = (await accountsFor(false)).find(a => a.act_id === act);
          if (!acct) return json({ error: 'unknown account' }, 404);
          const d = Math.min(400, Math.max(1, Number(url.searchParams.get('days')) || 30));
          const to = addDays(localDate(acct.tz), -1), from = addDays(to, -(d - 1));
          return json({ act, from, to, modes: STORE_MODES, ...(await storeDaily(env, acct, from, to)) });
        }
        if (request.method === 'PUT') {
          /* Owner only: 'shopify' blanks out the days Shopify lacks on every surface, client dailies included. */
          if (!(await isOwner(request, env))) return json({ error: 'owner only' }, 403);
          const b = await request.json().catch(() => ({}));
          const acct = (await accountsFor(false)).find(a => a.act_id === b.act);
          if (!acct) return json({ error: 'unknown account' }, 404);
          if (!STORE_MODES.includes(b.mode)) return json({ error: `mode must be one of ${STORE_MODES.join(', ')}` }, 400);
          await env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
            .bind(storeSettingKey(acct.act_id), storeMode(b.mode)).run();
          return json({ ok: true, act: acct.act_id, mode: storeMode(b.mode) });
        }
        return json({ error: 'GET or PUT' }, 405);
      }

      /* Where one brand's attributed numbers come from (attrsource.js, own tracking PR 4).
         GET ?act=<brand>: { mode, modes, lc_from, coverage_14d, gate }. PUT { act, mode: 'tw' | 'locus', force? }: owner
         only; 'locus' is refused until the brand's lcGate passes (PR 5), unless force: true. */
      if (path === '/api/attr-source') {
        if (request.method === 'GET') {
          const acct = (await accountsFor(false)).find(a => a.act_id === url.searchParams.get('act'));
          if (!acct) return json({ error: 'unknown account' }, 404);
          return json(await attrSourceRead(env, acct, localDate(acct.tz)));
        }
        if (request.method === 'PUT') {
          if (!(await isOwner(request, env))) return json({ error: 'owner only' }, 403);
          const b = await request.json().catch(() => ({}));
          const acct = (await accountsFor(false)).find(a => a.act_id === b.act);
          if (!acct) return json({ error: 'unknown account' }, 404);
          const who = (await sessionEmail(env, request).catch(() => null)) || 'The owner (machine token)';
          const [status, out] = await attrSourceWrite(env, acct, b, { owner: true, who });
          return json(out, status);
        }
        return json({ error: 'GET or PUT' }, 405);
      }

      /* A brand's store address, typed by the team: for brands with no Triple Whale shop to read it from. It gives
         the brand an install link and lets the install match itself to the brand. Empty shop clears it. */
      if (path === '/api/connections/address' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        const shop = String(b.shop || '').toLowerCase().trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        const acct = (await accountsFor(false)).find(a => a.act_id === b.act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        await env.DB.prepare(SHOP_ADDRESS_DDL).run().catch(() => {});
        if (!shop) { await env.DB.prepare(`DELETE FROM p_shop_address WHERE act_id = ?1`).bind(b.act).run(); return json({ ok: true, act: b.act, shop: null }); }
        if (!SHOP_RE.test(shop)) return json({ error: 'Use the store\'s myshopify.com address, like brand.myshopify.com' }, 400);
        const taken = await env.DB.prepare(`SELECT act_id FROM p_shop_address WHERE lower(shop) = ?1 AND act_id <> ?2`).bind(shop, b.act).first().catch(() => null);
        if (taken) return json({ error: 'That store address is already set on another brand.' }, 409);
        await env.DB.prepare(`INSERT INTO p_shop_address (act_id, shop) VALUES (?1, ?2) ON CONFLICT(act_id) DO UPDATE SET shop = excluded.shop, updated_at = datetime('now')`).bind(b.act, shop).run();
        /* a store that installed before the address was typed is linked now */
        await env.DB.prepare(`UPDATE p_shopify SET act_id = ?2 WHERE shop = ?1 AND act_id IS NULL`).bind(shop, b.act).run().catch(() => {});
        return json({ ok: true, act: b.act, shop, install_url: shopifyInstallLink(env, shop) });
      }

      /* The account-health worker shares this database but not the app secret, so it asks here for a refresh
         (shoptoken.js `remote`). The answer never carries the token: the caller reads it from the shared table. */
      if (path === '/api/shopify/token-refresh' && request.method === 'POST') {
        const shop = String(url.searchParams.get('shop') || '').toLowerCase();
        if (!SHOP_RE.test(shop)) return json({ error: 'invalid shop domain' }, 400);
        try { const t = await shopToken(env, shop); return json({ ok: !!t, connected: !!t }); }
        catch (e) { return json({ ok: false, error: e.message }, 502); }
      }

      /* Point a connected store at a client, for a domain that did not auto-match. */
      if (path === '/api/connections/map' && request.method === 'POST') {
        const b = await request.json().catch(() => ({}));
        if (!SHOP_RE.test(b.shop || '')) return json({ error: 'invalid shop domain' }, 400);
        const acct = (await accountsFor(false)).find(a => a.act_id === b.act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const r = await env.DB.prepare(`UPDATE p_shopify SET act_id = ?2 WHERE shop = ?1`)
          .bind(b.shop, b.act).run();
        if (!r.meta?.changes) return json({ error: 'that store has not installed the app' }, 404);
        return json({ ok: true, shop: b.shop, act: b.act });
      }

      /* Real cohorts, for stores that have connected Shopify. */
      if (path === '/api/cohorts') {
        const act = url.searchParams.get('act');
        const acct = (await accountsFor(false)).find(a => a.act_id === act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        return json(await cohorts(env, acct));
      }

      /* Quarter to date: the three monthly plans rolled up. */
      if (path === '/api/quarter') {
        const act = url.searchParams.get('act');
        const acct = (await accountsFor(false)).find(a => a.act_id === act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const today = localDate(acct.tz);
        const thisYm = monthOf(today);
        const q = url.searchParams.get('q') || `${thisYm.slice(0, 4)}-Q${Math.floor(+thisYm.slice(5, 7) / 3.001) + 1}`;
        const [qy, qn] = [+q.slice(0, 4), +q.slice(6)];
        const months = [0, 1, 2].map(i => `${qy}-${String((qn - 1) * 3 + 1 + i).padStart(2, '0')}`);
        const gjson = safeJson(acct.goals_json, {});
        const from = `${months[0]}-01`;
        const lastDay = `${months[2]}-${String(daysInMonth(months[2])).padStart(2, '0')}`;
        const to = today < lastDay ? addDays(today, -1) : lastDay;
        const { rows, store } = from <= to ? await seriesFor(env, acct, from, to) : { rows: [], store: null };
        const per = months.map(ym => {
          const mr = rows.filter(r => r.date.startsWith(ym));
          const t = mr.length ? totals(mr) : null;
          // Planned = goalsPlanned, the same test as every other surface (own sales goal, or the legacy default
          // that covers this month); the goal shown then comes from goalsFor, never a previous month's key.
          const planned = monthPlanned(gjson, ym);
          const g = planned ? goalsFor(acct, ym) : null;
          return {
            month: ym, planned,
            goal_sales: g?.sales ?? null, goal_spend: g?.spend ?? null,
            sales: t?.sales ?? null, spend: t?.spend ?? null, cm: t?.cm ?? null,
            days: mr.length, days_in_month: daysInMonth(ym),
            status: ym < thisYm ? 'past' : ym === thisYm ? 'current' : 'future',
          };
        });
        const sum = (get) => per.reduce((a, x) => a + (get(x) ?? 0), 0);
        const anyPlanned = per.some(x => x.planned);
        return json({
          account: pubAccount(acct), quarter: q, months,
          per, unplanned: per.filter(x => !x.planned).map(x => x.month),
          goal_sales: anyPlanned ? sum(x => x.goal_sales) : null,
          goal_spend: anyPlanned ? sum(x => x.goal_spend) : null,
          sales: sum(x => x.sales), spend: sum(x => x.spend), cm: sum(x => x.cm),
          days_done: sum(x => x.days),
          days_total: months.reduce((a, m) => a + daysInMonth(m), 0),
          ...storeTag(store),
        });
      }

      /* What a new customer costs, and whether the first order pays it back. */
      if (path === '/api/customers') {
        const act = url.searchParams.get('act');
        const acct = (await accountsFor(false)).find(a => a.act_id === act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const snap = await env.DB.prepare(`SELECT verdict FROM p_cost_health WHERE act_id = ?1`).bind(act).first().catch(() => null);
        const r = await customerEconomics(env, acct, Math.min(+url.searchParams.get('months') || 6, 12),
          Math.min(+url.searchParams.get('days') || 30, 180), (qFrom || qTo) ? windowFor(acct) : null);
        /* The journey (LTV, repeat, products) rides on the same call; a failure there never
           hides the unit economics. */
        const journey = url.searchParams.get('journey') === '0' ? null : await customerJourney(env, acct, r.window.from, r.window.to).catch(e => ({ have: false, reason: e.message }));
        // Margin drives first-order CM, so the same trust gate applies.
        return json({ ...r, journey, cm_ok: r.margin_pct != null || !(snap?.verdict === 'broken' || snap?.verdict === 'none') });
      }

      /* Weekday rhythm: what a week actually looks like for this client. */
      if (path === '/api/rhythm') {
        const act = url.searchParams.get('act');
        const acct = (await accountsFor(false)).find(a => a.act_id === act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const r = await weekdayRhythm(env, acct, Math.min(+url.searchParams.get('months') || 3, 6));
        // The current month's plan, so a reliable rhythm can be shown as dollars.
        const ym = url.searchParams.get('month') || monthOf(localDate(acct.tz));
        const g = goalsFor(acct, ym);
        return json({ ...r, plan: (g.sales != null || g.spend != null)
          ? { month: ym, sales: g.sales ?? null, spend: g.spend ?? null, days_in_month: daysInMonth(ym) } : null });
      }

      /* Brand costs (2026-11-25, costs.js): a brand's own shipping and product cost rules and its cost sheet.
         The writes live in costs.js; the read below keeps every old key and adds the Costs page's keys after them. */
      const costWrite = async () => handleCosts({ path, url, request, env, json, accountsFor: () => accountsFor(false), email: await sessionEmail(env, request),
        client: clientScope(request), only: await teamOnly(), rehealth: acct => saveCostHealth(env, acct),
        page: (acct, rows) => costsPage(env, acct, { sources: () => costSources(env, acct), rows }) });
      /* Add one shipping or product cost rule, or change one by id: {act, rule: {id?, cost, rule, amount | table, start_date, end_date?, status?, label?, notes?}} */
      if (path === '/api/costs' && request.method === 'PUT') return await costWrite();
      /* Remove one cost rule (?act=&id=) or one uploaded cost sheet (?act=&sheet=<batch>) */
      if (path === '/api/costs' && request.method === 'DELETE') return await costWrite();
      /* Check a product cost sheet {act, csv, start_date, filename?}; dry_run:false saves it (saved, not used in profit yet) */
      if (path === '/api/costs/sheet' && request.method === 'POST') return await costWrite();
      /* The Costs page for one brand: the cost check, where each cost comes from, the rules, fixed costs, and what is missing */
      if (path === '/api/costs') {
        const act = url.searchParams.get('act');
        const acct = (await accountsFor(false)).find(a => a.act_id === act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const r = await costHealth(env, acct, Math.min(+url.searchParams.get('days') || 60, 180));
        const { results: skus } = await env.DB.prepare(
          `SELECT * FROM p_sku_costs WHERE act_id = ?1 ORDER BY sku LIMIT 500`,
        ).bind(act).all();
        return json({ ...r, skus, ...(await costsPage(env, acct, { sources: () => costSources(env, acct), rows: r.rows })) });
      }

      /* The margin override — deliberately the SAME field the Daily Brief reads. */
      if (path === '/api/margin' && request.method === 'PUT') {
        const b = await request.json().catch(() => ({}));
        const acct = (await accountsFor(false)).find(a => a.act_id === b.act);
        if (!acct) return json({ error: 'unknown account' }, 404);
        const goals = safeJson(acct.goals_json, {});
        const ym = b.month || monthOf(localDate(acct.tz));
        const pct = b.margin_pct === '' || b.margin_pct == null ? null : +b.margin_pct;
        if (pct != null && (!isFinite(pct) || pct <= 0 || pct >= 1)) {
          return json({ error: 'margin must be between 0 and 100%' }, 400);
        }
        // The override is CLIENT-level. Month entries each carry a copy (PUT /api/plan
        // preserves it per month), so touch every key - clearing only [ym, default]
        // used to leave a stale cm_pct on any already-saved future month.
        for (const key of new Set([ym, 'default', ...Object.keys(goals)])) {
          goals[key] = goals[key] || {};
          if (pct == null) delete goals[key].cm_pct; else goals[key].cm_pct = pct;
        }
        await env.DB.prepare(`UPDATE brands SET goals_json = ?2 WHERE id = ?1`)
          .bind(acct.act_id, JSON.stringify(goals)).run();
        // Re-grade immediately: the stored snapshot decides whether the Overview
        // shows this client's profit, so a stale "broken" would keep suppressing it.
        const fresh = await env.DB.prepare(`SELECT * FROM brand_accounts WHERE act_id = ?1`).bind(acct.act_id).first();
        const { health } = await costHealth(env, { ...fresh, goals: safeJson(fresh.goals_json, {}) });
        await env.DB.prepare(
          `INSERT INTO p_cost_health (act_id, verdict, reason, blended, p10, p90, negatives, days, checked_at)
           VALUES (?1,?2,?3,?4,?5,?6,?7,?8,datetime('now'))
           ON CONFLICT(act_id) DO UPDATE SET verdict=excluded.verdict, reason=excluded.reason, blended=excluded.blended,
             p10=excluded.p10, p90=excluded.p90, negatives=excluded.negatives, days=excluded.days, checked_at=excluded.checked_at`,
        ).bind(acct.act_id, health.verdict, health.reason ?? null, health.blended ?? null,
          health.p10 ?? null, health.p90 ?? null, health.negatives ?? 0, health.days ?? 0).run();
        return json({ ok: true, margin_pct: pct, verdict: health.verdict });
      }

      /* Endpoints served by the account-health worker, which owns the Meta sync and
         holds the Triple Whale / Anthropic / Slack secrets. The Daily Brief lives in
         THIS tool's interface — all its numbers are store-level, which is this tool's
         job — but the engine behind it stays where the credentials already are.
         One hop over the service binding; no secret is duplicated. */
      /* Ambassadors: the staff side of the creator link. */
      {
        const r = await ambStaff(request, env, url, path, json, { who: () => sessionEmail(env, request), via: request.headers.get('X-Via') });
        if (r) return r;
      }
      /* Brand: research, angles, roadmap, onboarding answers. */
      {
        const r = await brandStaff(request, env, url, path, json);
        if (r) return r;
      }
      /* Studio: AI makes the ad, people fix only what they want. */
      {
        const r = await studioStaff(request, env, url, path, json, CORS);
        if (r) return r;
      }

      if (PROXY_PATHS.has(path)) {
        const auth = request.headers.get('Authorization') || '';
        const target = `${AUTH_WORKER}${path}${url.search}`;
        const init = { method: request.method, headers: { Authorization: auth } };
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          init.body = await request.text();
          init.headers['Content-Type'] = 'application/json';
        }
        const res = env.AUTH ? await env.AUTH.fetch(new Request(target, init)) : await fetch(target, init);
        const body = await res.text();
        return new Response(body, { status: res.status, headers: { 'Content-Type': 'application/json', ...CORS } });
      }

      /* Monthly goals. Written here rather than proxied so the month/default merge
         lives next to the margin override that shares the same JSON blob. */
      if (path === '/api/goals' && request.method === 'PUT') {
        const b = await request.json().catch(() => ({}));
        const acct = await env.DB.prepare(`SELECT * FROM brand_accounts WHERE act_id = ?1`).bind(b.act).first();
        if (!acct) return json({ error: 'unknown account' }, 404);
        const goals = safeJson(acct.goals_json, {});
        const ym = b.month || monthOf(localDate(acct.tz));
        const keep = goals[ym]?.cm_pct ?? goals.default?.cm_pct ?? null;   // never clobber the margin
        const m = {};
        for (const k of ['sales', 'spend', 'amer']) if (b[k] != null && b[k] !== '') m[k] = +b[k];
        if (keep != null) m.cm_pct = keep;
        const tot = keepTotal(b, goals[ym]?.total);   // the whole-business goal rides along, never clobbered
        if (tot != null) m.total = tot;
        if (m.sales != null) m.set = goalStamp(ym, 'goals');   // provenance: a person typed THIS month's goal
        keepDefaultMonth(goals, ym);   // the legacy default goal keeps its month before default is rewritten
        goals[ym] = m;
        goals.default = { ...m };
        await env.DB.prepare(`UPDATE brands SET goals_json = ?2 WHERE id = ?1`)
          .bind(acct.act_id, JSON.stringify(goals)).run();
        return json({ ok: true, goals: pubGoals(m, true) });
      }

      /* Per-client delivery settings. These live on the SHARED brands table, so
         editing them here edits them in Account Health too — one setting, two doors. */
      if (path === '/api/client-settings' && request.method === 'PUT') {
        const b = await request.json().catch(() => ({}));
        /* report_config is REPLACED whole by this route, but layout_id is NOT this route's: the report builder owns it
           (PUT /api/report-layout, dashboard.js setLayoutId). Whatever the body says about layout_id is dropped, and
           the UPDATE below copies layout_id from the row as it is AT WRITE TIME, so neither a stale form nor a builder
           save landing in between can undo the other (2026-12-01). */
        const noLayout = next => {
          const o = next && typeof next === 'object' && !Array.isArray(next) ? { ...next } : {};
          delete o.layout_id;
          return o;
        };
        const cur = await env.DB.prepare(`SELECT * FROM brand_accounts WHERE act_id = ?1`).bind(b.act).first();
        if (!cur) return json({ error: 'unknown account' }, 404);
        // Two channels per brand and nothing more: slack_channel is INTERNAL
        // (drafts, delivery alerts) and brief_channel is the CLIENT's. Every
        // deliverable - daily brief, weekly report, monthly report - uses that
        // pair, and `review_first` decides which one it lands in first.
        /* `target_cpa` is the brand's GOAL cost per purchase — what we want it
           to be, not what it currently is. The Creative tab's spend threshold
           is a multiple of it, so it is a shared standard rather than one
           person's view setting, which is why it is saved here and not in
           localStorage. Empty string clears it back to null. */
        await env.DB.prepare(
          `UPDATE brands SET internal_channel = ?2, client_channel = ?3, brief_enabled = ?4,
             report_config_json = CASE
               WHEN ?5 IS NULL THEN report_config_json
               WHEN (CASE WHEN json_valid(report_config_json) THEN json_type(report_config_json, '$.layout_id') END) = 'text'
                 THEN json_set(?5, '$.layout_id', json_extract(report_config_json, '$.layout_id'))
               ELSE ?5 END,
             review_first = ?6, target_cpa = ?7 WHERE id = ?1`,
        ).bind(cur.act_id,
          'slack_channel' in b ? (b.slack_channel || null) : cur.slack_channel,
          'brief_channel' in b ? (b.brief_channel || null) : cur.brief_channel,
          'brief_enabled' in b ? (b.brief_enabled ? 1 : 0) : cur.brief_enabled,
          'report_config' in b ? JSON.stringify(noLayout(b.report_config)) : null,
          'review_first' in b ? (b.review_first ? 1 : 0) : cur.review_first,
          'target_cpa' in b ? (b.target_cpa === '' || b.target_cpa == null ? null : Math.max(0, +b.target_cpa) || null) : cur.target_cpa,
        ).run();
        return json({ ok: true });
      }

      if (path === '/api/cost-health-refresh' && request.method === 'POST') {
        return json({ ok: true, results: await refreshCostHealth(env) });
      }

      /* Scenarios (2026-10-06): saved what-ifs for the lead and ROAS calculators (calc.js). */
      if (path === '/api/scenario') {
        const sc = await handleScenario({ path, request, env, email: await sessionEmail(env, request) });
        if (sc) return sc;
      }
      /* Locus v2 data layer (2026-10-07). Routes live in hub.js. */
      if (path.startsWith('/api/hub/')) {
        const hr = await handleHub({ path, url, request, env, json, accountsFor: async () => { const cs = clientScope(request); const all = await accountsFor(); return cs ? all.filter(a => cs.ids.has(a.act_id)) : all; }, windowFor, addDays, localDate,
          twDay: (acct, date) => twDay(env, request, acct, date), liveRow, productTitles: (acct, ids) => productTitles(env, acct, ids), productPrices: (acct, ids) => productPrices(env, acct, ids),
          /* The tile drill-downs (2026-10-09) price contribution margin exactly like /api/overview. */
          econ: dayEconomics, totals, marginOverride, monthOf, loadExpenses, spread, applyAdSpend, loadCostRules });
        if (hr) return hr;
      }
      /* Costs per brand (2026-10-10, Triple Whale's Cost Settings): custom expenses + where each per-order cost comes
         from. Brand settings > Data and costs > Costs, and P&L's Costs button (clients too, P&L on). expenses.js. */
      if (path === '/api/expenses') {
        const fr = await handleExpenses({ path, url, request, env, json, accountsFor: () => accountsFor(false), email: await sessionEmail(env, request),
          client: clientScope(request), only: await teamOnly(), sources: acct => costSources(env, acct) });
        if (fr) return fr;
      }
      /* Save to Locus (2026-10-21): inspiration saved from the Ask bar, the phone share sheet or the bookmarklet. */
      if (path === '/api/inspo') {
        const ir = await handleInspo({ path, request, env, url, json, email: await sessionEmail(env, request), accountsFor: () => accountsFor(false) });
        if (ir) return ir;
      }
      /* The landing page preview (Store > Website v7, 2026-12-05): stores refuse to be framed, so the page sheet shows
         the page's own title and share picture (og:image), read here. GET only, team only, https on a public host,
         cached a day. Nothing is stored. */
      if (path === '/api/page-card' && request.method === 'GET') {
        if (clientScope(request)) return json({ error: 'Not for this link.' }, 403);
        let u;
        try { u = new URL(url.searchParams.get('url') || ''); } catch { return json({ error: 'That is not a link.' }, 400); }
        const host = u.hostname.toLowerCase();
        if (u.protocol !== 'https:' || !host.includes('.') || /^[\d.]+$/.test(host) || host.includes(':') || /(^|\.)(localhost|local|internal|workers\.dev)$/.test(host))
          return json({ error: 'Only a public https page can be previewed.' }, 400);
        const ck = new Request('https://page-card2.locus/' + encodeURIComponent(u.href));
        const hit = await caches.default.match(ck).catch(() => null);
        if (hit) return json(await hit.json());
        const meta = await readLink(u.href);
        /* audit B-24 (2026-12-06): a store's share picture is often its logo. A product page shows the product's own
           first photo (Shopify's public /products/<handle>.json); any other page drops a picture that is a logo
           (named logo, or an svg) rather than show the brand mark as the page. */
        let image = meta.image || '';
        const handle = (u.pathname.match(/\/products\/([^/?#]+)/) || [])[1];
        if (handle) {
          try {
            const pr = await fetch(`https://${host}/products/${encodeURIComponent(decodeURIComponent(handle))}.json`, { headers: { accept: 'application/json' }, cf: { cacheTtl: 3600 } });
            const pj = pr.ok ? await pr.json() : null;
            const src = pj && pj.product && ((pj.product.image && pj.product.image.src) || (pj.product.images && pj.product.images[0] && pj.product.images[0].src));
            if (src) image = src;
          } catch { /* keep the share picture */ }
        }
        if (image && !handle && (/logo/i.test(image.split('?')[0].split('/').pop() || '') || /\.svg(\?|$)/i.test(image))) image = '';
        const out = { url: u.href, title: meta.title || '', image, site: meta.site || host };
        await caches.default.put(ck, new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json', 'cache-control': 'max-age=86400' } })).catch(() => {});
        return json(out);
      }
      /* Saved dashboards (the hub, 2026-10-07). Routes live in dashboard.js. */
      /* Report layouts (2026-12-01, the v6 report builder): PUT /api/report-layout, team only (dashboard.js). The handler
         gets the client scope and a limited teammate's brands, so a report layout or a team-only row never leaves. */
      if (path === '/api/dashboards' || path === '/api/dashboard' || path === '/api/report-layout') {
        /* A demo session (the Shopify reviewer) is treated as a client here: no report layout, no layout id. */
        const dr = await handleDashboard({ path, request, env, email: await sessionEmail(env, request), client: clientScope(request) || (isDemo ? { demo: true } : null), only: await teamOnly() });
        if (dr) return dr;
      }
      /* Client report pages: push, list, revoke (clientpage.js). Admin only; a client login may list its own brand's live pages. */
      if (path === '/api/client-page' || path === '/api/client-pages' || path === '/api/client-page/revoke') {
        const r = await handleClientPage({ path, request, env, admin: await isAdmin(request, env), email: await sessionEmail(env, request), client: clientScope(request) });
        if (r) return r;
      }
      /* Public snapshot links: create, list, revoke (snapshot.js). */
      if (path === '/api/snapshot' || path === '/api/snapshots' || path === '/api/snapshot/revoke') {
        const r = await handleSnapshot({ path, request, env, email: await sessionEmail(env, request) });
        if (r) return r;
      }
      /* Season (2026-10-05): the BFCM plan per brand. Routes live in season.js. */
      if (path.startsWith('/api/season')) {
        /* Which store source each brand's whole days came from (storesource.js), so the standing answer can say it.
           season.js is not changed: it reads `rows` from this callback, which are Shopify's when Shopify covers. */
        const storeSeen = {};
        const sr = await handleSeason({
          path, request, env, accountsFor, email: await sessionEmail(env, request),
          /* Whole days only (2026-11-26): season.js counts "yesterday" on Central time and adds today from `live`, so
             for a brand west of Central, between midnight Central and the brand's own midnight, its "yesterday" is the
             brand's today. Clipped to the brand's own yesterday, a partial today the sync stored never joins the live row. */
          series: async (acct, from, to) => {
            const s = await seriesFor(env, acct, from, wholeDaysTo(acct, to));
            if (s.store && (!storeSeen[acct.act_id] || s.store.source === 'triple_whale')) storeSeen[acct.act_id] = s.store;
            return s;
          },
          /* Today's hourly shape from Triple Whale, the same call the Profit Today preset makes. */
          /* The War Room (2026-10-09) also reads orders and Meta / Google spend by the hour, and the day as one row.
             liveDay (2026-11-22) fills spend from Meta when TW has none, and flags a brand with no TW shop. */
          live: (acct) => liveDay(env, request, acct),
          channels: (acct, rows, piv, from, to) => channelsFor(env, acct, rows, piv, from, to),
          titles: (acct, ids) => productTitles(env, acct, ids),
          client: clientScope(request),
        });
        /* The War Room check-in (standing): each brand carries where its store numbers came from. Today so far is
           always Triple Whale's live read; the whole days before it follow the switch. */
        if (sr && path === '/api/season/standing' && sr.ok) {
          const body = await sr.clone().json().catch(() => null);
          if (body && Array.isArray(body.brands)) {
            for (const b of body.brands) Object.assign(b, storeTag(storeSeen[b.act_id]));
            return json(body);
          }
        }
        if (sr) return sr;
      }
      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: e.message }, 500);
    }
  },
};
/* For the offline cost checks (test-costs.mjs). */
export { dayEconomics };
/* offline tests only (test-productstatus.mjs): the product title, price, type and status read */
export const _productRead = { productTitles: (env, acct, ids) => productTitles(env, acct, ids), productStatuses: (env, acct) => productStatuses(env, acct) };
