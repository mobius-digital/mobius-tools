/**
 * The writes into D1 locus-track (binding PX). Every statement is an upsert, so a batch the queue delivers twice
 * leaves the same rows: events are keyed (shop, event_id) and kept once; a session's source fields come from its
 * EARLIEST event (the landing), whichever order the events arrive in; session counters are recomputed from lc_event,
 * never incremented.
 */
import { classify, refHostOf } from './tags.js';

/** Keep in step with track/worker/schema.sql (test-tags.mjs compares the two). */
export const TRACK_DDL = [
  `CREATE TABLE IF NOT EXISTS lc_event (
  shop TEXT NOT NULL, event_id TEXT NOT NULL, name TEXT NOT NULL, at_ms INTEGER NOT NULL, day TEXT NOT NULL,
  vid TEXT NOT NULL, sid TEXT NOT NULL, client_id TEXT, path TEXT, product_id TEXT, variant_id TEXT,
  value REAL, currency TEXT, cart_token TEXT, checkout_token TEXT, order_id TEXT, customer_id TEXT,
  received_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (shop, event_id))`,
  `CREATE INDEX IF NOT EXISTS lc_event_sid ON lc_event (shop, sid)`,
  `CREATE INDEX IF NOT EXISTS lc_event_checkout ON lc_event (shop, checkout_token) WHERE checkout_token IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS lc_event_order ON lc_event (shop, order_id) WHERE order_id IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS lc_event_day ON lc_event (shop, day, name)`,
  `CREATE INDEX IF NOT EXISTS lc_event_received ON lc_event (shop, received_at)`,
  `CREATE INDEX IF NOT EXISTS lc_event_vid ON lc_event (shop, vid)`,
  `CREATE TABLE IF NOT EXISTS lc_session (
  shop TEXT NOT NULL, sid TEXT NOT NULL, vid TEXT NOT NULL, client_id TEXT, act_id TEXT,
  start_ms INTEGER NOT NULL, last_ms INTEGER NOT NULL, day TEXT NOT NULL, landing_path TEXT, referrer_host TEXT,
  channel TEXT, platform TEXT, campaign_id TEXT, adset_id TEXT, ad_id TEXT, click_id_type TEXT, click_id TEXT,
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_content TEXT, utm_term TEXT,
  device TEXT, country TEXT, page_views INTEGER NOT NULL DEFAULT 0, atc INTEGER NOT NULL DEFAULT 0,
  checkouts INTEGER NOT NULL DEFAULT 0, purchases INTEGER NOT NULL DEFAULT 0, consent_a INTEGER, consent_m INTEGER,
  PRIMARY KEY (shop, sid))`,
  `CREATE INDEX IF NOT EXISTS lc_session_vid ON lc_session (shop, vid, start_ms)`,
  `CREATE INDEX IF NOT EXISTS lc_session_day ON lc_session (shop, day)`,
  `CREATE INDEX IF NOT EXISTS lc_session_ad ON lc_session (shop, ad_id, day)`,
  `CREATE TABLE IF NOT EXISTS lc_id_link (
  shop TEXT NOT NULL, key_type TEXT NOT NULL, key_value TEXT NOT NULL, vid TEXT NOT NULL,
  first_ms INTEGER NOT NULL, last_ms INTEGER NOT NULL, PRIMARY KEY (shop, key_type, key_value, vid))`,
  `CREATE INDEX IF NOT EXISTS lc_id_link_vid ON lc_id_link (shop, vid)`,
  `CREATE TABLE IF NOT EXISTS lc_join_retry (
  shop TEXT NOT NULL, order_id TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, error TEXT, at_ms INTEGER NOT NULL,
  PRIMARY KEY (shop, order_id))`,
];

let ensured = false;
/** Create the tables once per isolate. */
export async function ensureTrack(env) {
  if (ensured) return;
  await env.PX.batch(TRACK_DDL.map(s => env.PX.prepare(s)));
  ensured = true;
}
export const _resetEnsure = () => { ensured = false; };

/** The shop's local day for a time in ms ('YYYY-MM-DD'). An unknown time zone falls back to UTC. */
export function localDay(ms, tz) {
  const d = new Date(ms);
  if (tz) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); } catch { /* bad zone */ }
  }
  return d.toISOString().slice(0, 10);
}

const SOURCE_COLS = ['vid', 'client_id', 'day', 'landing_path', 'referrer_host', 'channel', 'platform', 'campaign_id', 'adset_id', 'ad_id',
  'click_id_type', 'click_id', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'device', 'country'];
const SESSION_SQL = `INSERT INTO lc_session (shop, sid, act_id, start_ms, last_ms, consent_a, consent_m, ${SOURCE_COLS.join(', ')})
  VALUES (?1, ?2, ?3, ?4, ?4, ?5, ?6, ${SOURCE_COLS.map((_, i) => `?${i + 7}`).join(', ')})
  ON CONFLICT(shop, sid) DO UPDATE SET
    ${SOURCE_COLS.map(c => `${c} = CASE WHEN excluded.start_ms < lc_session.start_ms THEN excluded.${c} ELSE lc_session.${c} END`).join(',\n    ')},
    consent_a = CASE WHEN excluded.last_ms >= lc_session.last_ms THEN excluded.consent_a ELSE lc_session.consent_a END,
    consent_m = CASE WHEN excluded.last_ms >= lc_session.last_ms THEN excluded.consent_m ELSE lc_session.consent_m END,
    act_id = COALESCE(lc_session.act_id, excluded.act_id),
    start_ms = MIN(lc_session.start_ms, excluded.start_ms),
    last_ms = MAX(lc_session.last_ms, excluded.last_ms)`;
const EVENT_SQL = `INSERT INTO lc_event (shop, event_id, name, at_ms, day, vid, sid, client_id, path, product_id, variant_id, value, currency,
  cart_token, checkout_token, order_id, customer_id, received_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)
  ON CONFLICT(shop, event_id) DO NOTHING`;
const LINK_SQL = `INSERT INTO lc_id_link (shop, key_type, key_value, vid, first_ms, last_ms) VALUES (?1, ?2, ?3, ?4, ?5, ?5)
  ON CONFLICT(shop, key_type, key_value, vid) DO UPDATE SET first_ms = MIN(lc_id_link.first_ms, excluded.first_ms), last_ms = MAX(lc_id_link.last_ms, excluded.last_ms)`;
const COUNT_SQL = `UPDATE lc_session SET
  page_views = (SELECT COUNT(*) FROM lc_event e WHERE e.shop = ?1 AND e.sid = ?2 AND e.name = 'page_viewed'),
  atc = (SELECT COUNT(*) FROM lc_event e WHERE e.shop = ?1 AND e.sid = ?2 AND e.name = 'product_added_to_cart'),
  checkouts = (SELECT COUNT(*) FROM lc_event e WHERE e.shop = ?1 AND e.sid = ?2 AND e.name = 'checkout_started'),
  purchases = (SELECT COUNT(*) FROM lc_event e WHERE e.shop = ?1 AND e.sid = ?2 AND e.name = 'checkout_completed')
  WHERE shop = ?1 AND sid = ?2`;

/** The statements for one queued message (the shape worker.js enqueues). */
export function statementsFor(PX, m) {
  const d = m.d || {}, q = m.q || {};
  const day = localDay(m.at_ms, m.tz);
  const src = classify(q, refHostOf(m.r));
  const sess = { vid: m.vid, client_id: m.cid, day, landing_path: m.path, referrer_host: refHostOf(m.r), ...src,
    utm_source: q.utm_source ?? null, utm_medium: q.utm_medium ?? null, utm_campaign: q.utm_campaign ?? null,
    utm_content: q.utm_content ?? null, utm_term: q.utm_term ?? null, device: m.device, country: m.country };
  const out = [
    PX.prepare(EVENT_SQL).bind(m.shop, m.id, m.n, m.at_ms, day, m.vid, m.sid, m.cid ?? null, m.path ?? null, d.product_id ?? null, d.variant_id ?? null,
      d.value ?? null, d.currency ?? null, d.cart_token ?? null, d.checkout_token ?? null, d.order_id ?? null, d.customer_id ?? null, m.received_at),
    PX.prepare(SESSION_SQL).bind(m.shop, m.sid, m.act_id ?? null, m.at_ms, m.c?.a ?? null, m.c?.m ?? null, ...SOURCE_COLS.map(c => sess[c] ?? null)),
  ];
  const links = [['client_id', m.cid], ['cart_token', d.cart_token], ['checkout_token', d.checkout_token], ['customer_id', d.customer_id], ['email_h', m.eh]];
  for (const [t, v] of links) if (v) out.push(PX.prepare(LINK_SQL).bind(m.shop, t, String(v), m.vid, m.at_ms));
  return out;
}

/** Write one queue batch: every event, session and link, then the counters of each session touched. One PX.batch. */
export async function writeBatch(env, msgs) {
  await ensureTrack(env);
  const stmts = [];
  const touched = new Map();
  for (const m of msgs) {
    stmts.push(...statementsFor(env.PX, m));
    touched.set(m.shop + '\u0000' + m.sid, [m.shop, m.sid]);
  }
  for (const [shop, sid] of touched.values()) stmts.push(env.PX.prepare(COUNT_SQL).bind(shop, sid));
  if (stmts.length) await env.PX.batch(stmts);
  return { events: msgs.length, sessions: touched.size };
}
