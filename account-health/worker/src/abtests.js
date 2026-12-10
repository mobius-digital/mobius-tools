/* Named tests (Hiro game plan step 8, 2026-12-10): the team names a test so the Tests pages can say what it answers and
   when to read it. A Locus record only: nothing here writes to Meta, Google, TikTok or Klaviyo.

   One row per brand and test key (p_test). test_key is the key the Tests pages already use for a group of ads or a
   send: 'meta:<ad set id>' or 'meta:<campaign name>', 'google:<campaign>|<ad group>' or 'google:<campaign>',
   'tiktok:<campaign id>', 'klaviyo:<campaign id>'.
     question    the one question the test answers ("Does a question hook beat a claim hook?")
     read_on     the day to read it (YYYY-MM-DD); the card says "Read on Dec 14" and turns Ready to read that day
     started     the day it started (YYYY-MM-DD), only when the team gives one (naming never resets the ads' own age)
     takeaway    one line, set when the team marks it read (read_at, read_by)

   Routes (worker.js, next to /api/notes):
     GET    /api/abtests?act=     everyone with the brand (brandguard CLIENT_RULES lets a client read its own brand);
                                  a client's rows carry no team email
     POST   /api/abtests          name or edit a test (upsert on act + test_key). Team only.
     POST   /api/abtests/read     mark read with a one line takeaway, or { unread: true } to take it back. Team only.
     DELETE /api/abtests?act=&id= stop tracking a named test (the ads are untouched; a JSON body also works). Team only.
   Team only = not on brandguard CLIENT_RULES (a client gets 403 before this file) and refused here again. A teammate
   held to some brands (settings.userBrands) reaches only those. The table is made on first use (ensureTests), and
   is also in schema.sql and profit/worker/migrations/tests-001.sql. */

const SQL = [
  `CREATE TABLE IF NOT EXISTS p_test (
    id TEXT PRIMARY KEY, act_id TEXT NOT NULL, test_key TEXT NOT NULL, platform TEXT NOT NULL, level TEXT,
    object_name TEXT, question TEXT, read_on TEXT, started TEXT, takeaway TEXT, read_at TEXT, read_by TEXT,
    created_at TEXT NOT NULL, created_by TEXT, updated_at TEXT, updated_by TEXT)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS p_test_key ON p_test (act_id, test_key)`,
];
let ensured = false;
export async function ensureTests(env) {
  if (ensured) return;
  for (const s of SQL) await env.DB.prepare(s).run();
  ensured = true;
}
/** Tests only: a new database. */
export function forgetTestsEnsured() { ensured = false; }

export const PLATFORMS = ['meta', 'google', 'tiktok', 'klaviyo'];
export const LEVELS = ['ad set', 'ad group', 'campaign'];
/* the levels each platform has */
export const LEVELS_OF = { meta: ['ad set', 'campaign'], google: ['ad group', 'campaign'], tiktok: ['campaign'], klaviyo: ['campaign'] };
/* a read day sits within a year of today, either way */
export const READ_ON_DAYS = 366;
export const MAX = { key: 300, name: 300, question: 240, takeaway: 240 };

const lower = s => String(s || '').trim().toLowerCase();
const nameFromEmail = e => { const l = String(e || '').split('@')[0].split(/[._-]/)[0] || 'Someone'; return l.charAt(0).toUpperCase() + l.slice(1); };
const DASHES = new RegExp(`\\s*[${String.fromCharCode(0x2014, 0x2013)}]\\s*`, 'g');
/* one plain line: no line breaks, no long dashes, trimmed */
const line = s => String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(DASHES, ', ').replace(/\s{2,}/g, ' ').trim();
const isDay = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false; const d = new Date(s + 'T12:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === s; };
const centralDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const rid = () => 't_' + [...crypto.getRandomValues(new Uint8Array(9))].map(b => b.toString(16).padStart(2, '0')).join('');
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });

/** What anyone with the brand sees. teamShape adds who named and read it. */
export const clientShape = r => ({
  id: r.id, act_id: r.act_id, test_key: r.test_key, platform: r.platform, level: r.level || null, object_name: r.object_name || null,
  question: r.question || null, read_on: r.read_on || null, started: r.started || null, takeaway: r.takeaway || null,
  read_at: r.read_at || null, created_at: r.created_at,
});
export const teamShape = r => ({ ...clientShape(r), created_by: r.created_by || null, read_by: r.read_by || null, updated_at: r.updated_at || null, updated_by: r.updated_by || null });

/** The body of a name or edit, checked. -> the clean fields, or throws a 400 with plain words. */
export function cleanTest(b = {}, today = centralDay()) {
  const key = String(b.test_key || '').trim();
  const platform = String(b.platform || key.split(':')[0] || '').toLowerCase();
  if (!key || !PLATFORMS.includes(platform)) throw bad('Pick the ad set, ad group, campaign or send this test runs in.');
  if (!key.startsWith(platform + ':') || key.length <= platform.length + 1 || key.length > MAX.key || /[\r\n]/.test(key)) throw bad('That test key is not one the Tests page uses.');
  const level = b.level == null || b.level === '' ? null : String(b.level).toLowerCase();
  if (level && !LEVELS.includes(level)) throw bad('Level must be ad set, ad group or campaign.');
  if (level && !LEVELS_OF[platform].includes(level)) throw bad('A ' + platform.charAt(0).toUpperCase() + platform.slice(1) + ' test runs in ' + LEVELS_OF[platform].map(x => 'a' + (x === 'ad set' || x === 'ad group' ? 'n ' : ' ') + x).join(' or ') + '.');
  const question = line(b.question);
  if (!question) throw bad('Write the question this test answers.');
  if (question.length > MAX.question) throw bad('Keep the question under ' + MAX.question + ' characters.');
  const read_on = b.read_on == null || b.read_on === '' ? null : String(b.read_on);
  if (read_on && !isDay(read_on)) throw bad('Pick a read day.');
  if (read_on && Math.abs(Date.parse(read_on + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) > READ_ON_DAYS * 864e5) throw bad('Pick a read day within a year of today.');
  const started = b.started == null || b.started === '' ? null : String(b.started);
  if (started && !isDay(started)) throw bad('The start day is not a date.');
  if (started && started > today) throw bad('The start day is in the future.');
  if (read_on && started && read_on < started) throw bad('The read day comes before the test starts.');
  const object_name = line(b.object_name).slice(0, MAX.name) || null;
  return { test_key: key, platform, level, object_name, question, read_on, started };
}

/* who is asking: a client scope (brandguard), the owner, a teammate, or the admin key */
async function whoOf(env, request, d) {
  const scope = d.clientScope ? d.clientScope(request) : null;
  if (scope) return { role: 'client', email: lower(scope.email), scope };
  const email = lower(await d.sessionEmail(env, request).catch(() => null));
  if (!email) return { role: 'owner', email: null, name: 'Admin key' };
  if (email === lower(env.OWNER_EMAIL || 'cole@go-mobius-digital.com')) return { role: 'owner', email, name: 'Cole' };
  return { role: 'team', email, name: nameFromEmail(email) };
}
const ownsBrand = (who, act) => !!act && !!who.scope && (who.scope.ids ? who.scope.ids.has(act) : (who.scope.brands || []).includes(act));

/** The brand id named by the request, checked to exist (a brand id or an old act_ id). -> the brand id. */
async function brandOf(env, d, act) {
  const a = String(act || '').trim();
  if (!a || a === 'all' || !/^[\w-]{3,80}$/.test(a)) throw bad('Pick a brand first.');
  const row = d.acctOf ? await d.acctOf(env, a).catch(() => null) : { act_id: a };
  if (!row) throw bad('No such brand.', 404);
  return row.act_id || a;
}

export async function listTests(env, act) {
  await ensureTests(env);
  const { results } = await env.DB.prepare(`SELECT * FROM p_test WHERE act_id = ?1 ORDER BY created_at DESC LIMIT 500`).bind(act).all();
  return results || [];
}

export async function saveTest(env, act, b, by) {
  const t = cleanTest(b);
  await ensureTests(env);
  const now = new Date().toISOString();
  /* one statement: a new name inserts, a second save of the same test updates it (never a raw UNIQUE error).
     started is kept unless the team gives a new one; it is never filled in for them. */
  await env.DB.prepare(`INSERT INTO p_test (id, act_id, test_key, platform, level, object_name, question, read_on, started, created_at, created_by)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
    ON CONFLICT (act_id, test_key) DO UPDATE SET platform = excluded.platform, level = excluded.level,
      object_name = COALESCE(excluded.object_name, p_test.object_name), question = excluded.question, read_on = excluded.read_on,
      started = COALESCE(excluded.started, p_test.started), updated_at = ?10, updated_by = ?11`)
    .bind(rid(), act, t.test_key, t.platform, t.level, t.object_name, t.question, t.read_on, t.started, now, by).run();
  return env.DB.prepare(`SELECT * FROM p_test WHERE act_id = ?1 AND test_key = ?2`).bind(act, t.test_key).first();
}

export async function readTest(env, act, b, by) {
  await ensureTests(env);
  const cur = await env.DB.prepare(`SELECT * FROM p_test WHERE id = ?1 AND act_id = ?2`).bind(String(b.id || ''), act).first();
  if (!cur) throw bad('No such test on this brand. Name it first.', 404);
  if (b.unread) {
    await env.DB.prepare(`UPDATE p_test SET takeaway = NULL, read_at = NULL, read_by = NULL, updated_at = ?1, updated_by = ?2 WHERE id = ?3`).bind(new Date().toISOString(), by, cur.id).run();
  } else {
    const takeaway = line(b.takeaway);
    if (!takeaway) throw bad('Write one line on what the test showed.');
    if (takeaway.length > MAX.takeaway) throw bad('Keep the takeaway under ' + MAX.takeaway + ' characters.');
    const now = new Date().toISOString();
    await env.DB.prepare(`UPDATE p_test SET takeaway = ?1, read_at = ?2, read_by = ?3, updated_at = ?2, updated_by = ?3 WHERE id = ?4`).bind(takeaway, now, by, cur.id).run();
  }
  return env.DB.prepare(`SELECT * FROM p_test WHERE id = ?1`).bind(cur.id).first();
}

export async function removeTest(env, act, id) {
  await ensureTests(env);
  const r = await env.DB.prepare(`DELETE FROM p_test WHERE id = ?1 AND act_id = ?2`).bind(String(id || ''), act).run();
  if (!(r && r.meta && r.meta.changes)) throw bad('No such test on this brand.', 404);
  return true;
}

const PATHS = new Set(['/api/abtests', '/api/abtests/read']);
/** d = { json, clientScope, sessionEmail, acctOf, brandsFor }. null when the path is not ours. */
export async function handleTests(request, env, path, url, d) {
  if (!PATHS.has(path)) return null;
  const json = d.json;
  const m = request.method;
  try {
    const who = await whoOf(env, request, d);
    const client = who.role === 'client';
    const body = m === 'GET' ? null : await request.json().catch(() => ({}));
    const act = await brandOf(env, d, m === 'GET' ? url.searchParams.get('act') : (body && body.act) || url.searchParams.get('act'));
    if (client && !ownsBrand(who, act)) return json({ error: 'forbidden' }, 403);
    /* a teammate held to some brands reaches only those (the admin key and the owner are never held) */
    if (who.role === 'team' && d.brandsFor) {
      const only = await d.brandsFor(env, who.email).catch(() => null);
      if (only && !only.has(act)) return json({ error: 'forbidden' }, 403);
    }
    if (path === '/api/abtests' && m === 'GET') {
      const rows = await listTests(env, act);
      return json({ tests: rows.map(client ? clientShape : teamShape), today: centralDay() });
    }
    /* everything below is the team's */
    if (client) return json({ error: 'Only the Mobius team can name or read a test.' }, 403);
    const by = who.name || 'Someone';
    if (path === '/api/abtests' && m === 'POST') return json({ ok: true, test: teamShape(await saveTest(env, act, body, by)) });
    if (path === '/api/abtests/read' && m === 'POST') return json({ ok: true, test: teamShape(await readTest(env, act, body, by)) });
    if (path === '/api/abtests' && m === 'DELETE') { await removeTest(env, act, url.searchParams.get('id') || (body && body.id)); return json({ ok: true }); }
  } catch (e) {
    /* our own checks carry plain words and a status; anything else is logged and the caller gets a generic line */
    if (e && e.status) return json({ error: e.message }, e.status);
    console.error('abtests', path, m, e && e.stack ? e.stack : e);
    return json({ error: 'That did not work. Try again in a minute.' }, 500);
  }
  return json({ error: 'not found' }, 404);
}
