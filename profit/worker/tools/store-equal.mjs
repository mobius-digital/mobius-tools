/* Same answer check for /api/hub/store (2026-12-07, the store read speed pass). Runs two copies of profit's storeMany on
 * the SAME live data and asserts the answers are deeply equal, brand by brand and range by range, and prints how many
 * database reads each made and how many rounds they took one after another.
 *
 *   git archive origin/main profit/worker/src | tar -x -C /tmp/old
 *   node profit/worker/tools/store-equal.mjs /tmp/old/profit/worker/src profit/worker/src [brands] [days]
 *
 * The old copy needs `export` on storeMany (sed -i 's/^async function storeMany(/export async function storeMany(/').
 * Reads the production database through Cloudflare's D1 query API, READ ONLY: any write is refused (ensureLines' DDL,
 * the product title cache). Token: CLOUDFLARE_API_TOKEN, else wrangler's own login. Product titles and prices come from
 * the cached copy in settings for both sides (no Shopify read), so the check is about storeMany itself. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ACCOUNT = '9de398454c0670e665485f4e4426a630', DATABASE = '93e7cdeb-19a9-4950-8146-e24b189f410f';
function token() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN;
  const spots = [path.join(process.env.APPDATA || '', 'xdg.config/.wrangler/config/default.toml'), path.join(os.homedir(), '.config/.wrangler/config/default.toml'),
    path.join(os.homedir(), 'Library/Preferences/.wrangler/config/default.toml'), path.join(os.homedir(), '.wrangler/config/default.toml')];
  for (const f of spots) if (fs.existsSync(f)) { const m = fs.readFileSync(f, 'utf8').match(/oauth_token\s*=\s*"([^"]+)"/); if (m) return m[1]; }
  throw new Error('No Cloudflare token: set CLOUDFLARE_API_TOKEN or run wrangler login');
}
const TOKEN = token();
const URL_Q = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/d1/database/${DATABASE}/query`;
const WRITE = /^\s*(insert|update|delete|create|alter|drop|replace)\b/i;
function makeD1() {
  const stats = { n: 0, log: [] };
  async function q(sql, params) {
    if (WRITE.test(sql)) throw new Error('read only check');
    stats.n++; const t = Date.now();
    try {
      const j = await (await fetch(URL_Q, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ sql, params }) })).json();
      if (!j.success) throw new Error(JSON.stringify(j.errors).slice(0, 300));
      return j.result[0].results;
    } finally { stats.log.push({ at: t, ms: Date.now() - t }); }
  }
  const stmt = (sql, params = []) => ({ sql, params, bind: (...p) => stmt(sql, p), all: async () => ({ results: await q(sql, params) }),
    first: async () => (await q(sql, params))[0] ?? null, run: async () => { await q(sql, params); return { success: true }; } });
  /* a batch is one trip in production: counted as one read here, its statements in a row */
  const batch = async list => { const t = Date.now(), n0 = stats.n, l0 = stats.log.length; const out = []; for (const s of list) out.push({ results: await q(s.sql, s.params) }); stats.n = n0 + 1; stats.log.length = l0; stats.log.push({ at: t, ms: Date.now() - t }); return out; };
  return { stats, prepare: sql => stmt(sql), batch };
}
/* reads that overlap in time are one round */
const rounds = log => { let r = 0, end = 0; for (const e of [...log].sort((x, y) => x.at - y.at)) { if (e.at >= end) r++; end = Math.max(end, e.at + e.ms); } return r; };

const [OLD, NEW] = process.argv.slice(2, 4).map(d => pathToFileURL(path.resolve(d, 'hub.js')).href);
if (!OLD || !NEW) { console.log('usage: node store-equal.mjs <old src dir> <new src dir> [brand,brand] [7,30,90]'); process.exit(2); }
const oldHub = await import(OLD), newHub = await import(NEW);
const localDate = (tz, d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const addDays = (ymd, n) => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const setting = async (DB, key) => { try { return JSON.parse((await DB.prepare('SELECT value FROM settings WHERE key = ?1').bind(key).first())?.value || 'null'); } catch { return null; } };
const ctxFor = DB => ({ addDays, localDate,
  productTitles: async a => ({ ...((await setting(DB, `productTitles:${a.act_id}`))?.map || {}), ...((await setting(DB, `productNames:${a.act_id}`)) || {}) }),
  productPrices: async (a, ids) => { const p = (await setting(DB, `productTitles:${a.act_id}`))?.prices || {}; return Object.fromEntries(ids.filter(id => p[id] != null).map(id => [id, +p[id]])); } });
const brands = (process.argv[4] || 'brand_lucky_golf,brand_grunk_dolfer,brand_dartee_golf').split(',');
const ranges = (process.argv[5] || '7,30,90').split(',').map(Number);
const accts = Object.fromEntries((await makeD1().prepare(`SELECT * FROM brand_accounts WHERE act_id IN (${brands.map((_, i) => `?${i + 1}`).join(',')})`).bind(...brands).all()).results.map(a => [a.act_id, a]));
let diffs = 0;
for (const b of brands) for (const n of ranges) for (const endToday of [false, true]) {
  const a = accts[b]; if (!a) { console.log('no such brand', b); diffs++; continue; }
  const today = localDate(a.tz || 'UTC'), to = endToday ? today : addDays(today, -1), from = addDays(to, -(n - 1)), pt = addDays(from, -1), pf = addDays(pt, -(n - 1));
  const w = { from, to, pf, pt, span: n, today };
  const run = async hub => { const DB = makeD1(); const t = Date.now(); const out = await hub.storeMany({ DB }, ctxFor(DB), [a], w); return { out: JSON.parse(JSON.stringify(out)), ms: Date.now() - t, n: DB.stats.n, r: rounds(DB.stats.log) }; };
  const o = await run(oldHub), x = await run(newHub);
  let same = true;
  try { assert.deepStrictEqual(x.out, o.out); } catch (e) { same = false; diffs++; console.log(String(e.message).slice(0, 2000)); }
  console.log(`${b} ${n}d ending ${endToday ? 'today' : 'yesterday'}: old ${o.n} reads, ${o.r} rounds | new ${x.n} reads, ${x.r} rounds | ${same ? 'EQUAL' : 'DIFFERENT'} (${o.out[0].store_source}, ${o.out[0].product_basis})`);
}
console.log(diffs ? `${diffs} DIFFERENT` : 'every answer equal');
process.exit(diffs ? 1 : 0);
