/* Test stand-ins for locus-track (copy of profit/worker/test-d1.mjs): two D1s over node:sqlite (PX with the track
 * schema, DB with the shared p_lc_shop and lc_redact_queue from profit/worker/migrations/tracking-001.sql), an R2
 * bucket in memory and a queue that records what it was sent. Real SQL, so a typo in a query fails a test. */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { TRACK_DDL } from './src/store.js';
import { SHOP_ORDERS_DDL, ATTR_DDL } from '../../profit/worker/src/shoporders.js';

function d1(db) {
  const named = sql => sql.replace(/\?(\d+)/g, (_, n) => ':p' + n);
  const vals = a => Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]));
  /* node:sqlite refuses a named parameter the statement does not use; D1 ignores extras. Pass only the used ones. */
  const used = (sql, a) => Object.fromEntries(Object.entries(vals(a)).filter(([k]) => new RegExp(`:${k}\\b`).test(named(sql))));
  const D = {
    fail: null,   // set to a RegExp: any statement matching it throws (a D1 outage)
    prepare(sql) {
      let args = [];
      const st = () => { if (D.fail && D.fail.test(sql)) throw new Error('D1 down'); return db.prepare(named(sql)); };
      return {
        sql,
        bind(...a) { args = a; return this; },
        async first() { return st().get(used(sql, args)) || null; },
        async all() { return { results: st().all(used(sql, args)) }; },
        async run() { const r = st().run(used(sql, args)); return { meta: { changes: Number(r.changes) } }; },
      };
    },
    /* D1 runs a batch as one transaction: all or nothing. */
    async batch(list) {
      db.exec('BEGIN');
      try { const out = []; for (const s of list) out.push(await s.run()); db.exec('COMMIT'); return out; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
  return D;
}

export function makeEnv() {
  const px = new DatabaseSync(':memory:');
  for (const s of TRACK_DDL) px.exec(s);
  const shared = new DatabaseSync(':memory:');
  shared.exec(readFileSync(new URL('../../profit/worker/migrations/tracking-001.sql', import.meta.url), 'utf8'));
  /* The order join (PR 3) reads p_shopify, p_shop_orders, lc_journey, connections and ads, and writes lc_order and
     lc_touch: the same table text the profit worker makes (shoporders.js), plus small copies of the other three. */
  shared.exec(`CREATE TABLE p_shopify (shop TEXT PRIMARY KEY, act_id TEXT, access_token TEXT NOT NULL DEFAULT '', scopes TEXT,
    installed_at TEXT NOT NULL DEFAULT (datetime('now')), uninstalled_at TEXT)`);
  shared.exec(`CREATE TABLE connections (id TEXT PRIMARY KEY, brand_id TEXT NOT NULL, kind TEXT NOT NULL, external_id TEXT NOT NULL)`);
  shared.exec(`CREATE TABLE ads (act_id TEXT NOT NULL, ad_id TEXT NOT NULL, name TEXT, adset_id TEXT, campaign_id TEXT, PRIMARY KEY (act_id, ad_id))`);
  for (const s of [...SHOP_ORDERS_DDL, ...ATTR_DDL]) shared.exec(s);

  const objects = new Map();
  const RAW = {
    objects,
    async put(key, body, opts) { objects.set(key, { body: body instanceof Uint8Array ? body : new Uint8Array(body), opts }); },
    async list({ prefix = '', cursor, limit = 1000, delimiter } = {}) {
      const keys = [...objects.keys()].filter(k => k.startsWith(prefix)).sort();
      if (delimiter) {   // R2: keys past the next delimiter fold into delimitedPrefixes
        const folded = [...new Set(keys.map(k => k.slice(prefix.length)).filter(r => r.includes(delimiter)).map(r => prefix + r.slice(0, r.indexOf(delimiter) + 1)))];
        return { objects: keys.filter(k => !k.slice(prefix.length).includes(delimiter)).map(key => ({ key })), delimitedPrefixes: folded, truncated: false };
      }
      const start = cursor ? +cursor : 0; const page = keys.slice(start, start + limit);
      return { objects: page.map(key => ({ key })), truncated: start + limit < keys.length, cursor: String(start + limit) };
    },
    async delete(keys) { for (const k of [].concat(keys)) objects.delete(k); },
  };
  const sent = [];
  const EVENTS = { sent, async send(m) { sent.push(JSON.parse(JSON.stringify(m))); } };
  return { px, shared, env: { PX: d1(px), DB: d1(shared), RAW, EVENTS, HASH_KEY: 'test-hash-key' } };
}

/** A queue batch around these message bodies. */
export function batchOf(bodies) {
  const b = { messages: bodies.map((body, i) => ({ id: 'm' + i, body })), retried: 0, acked: 0, retryAll() { b.retried++; }, ackAll() { b.acked++; } };
  return b;
}
