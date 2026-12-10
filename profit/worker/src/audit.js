/* Back office step 6 (2026-12-10): the full audit log. "Every setting change logged."
 *
 * THE SAME FILE lives in account-health/worker/src and profit/worker/src (both workers share one D1, so each writes its
 * own rows; test-audit.mjs checks the two copies are identical). Each worker's fetch wrapper calls auditNote() for every
 * request: a change (POST, PUT, PATCH, DELETE) on an /api/ route that answered under 400 is one p_audit row with who,
 * when, which worker, the route, the brand and what was sent. Secrets in the body (any key naming a key, token, secret,
 * password or code) are never stored, long text is cut, and a file upload is stored as "a file". Reads made with POST
 * (READ_POSTS) and the page and error counters are left out. Nothing here ever changes the answer: the row is written in
 * the background and a failed write is dropped.
 *
 * The Change Log (activities) stays the record of ad changes with undo; this is the record of everything else.
 * Rows are kept KEEP_DAYS. Read by backoffice.js (GET /api/backoffice carries `audit`, GET /api/backoffice/audit pages it).
 */

export const AUDIT_KEEP_DAYS = 365;
export const AUDIT_SQL = [
  `CREATE TABLE IF NOT EXISTS p_audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, who TEXT, source TEXT,
    method TEXT, path TEXT, act TEXT, status INTEGER, body TEXT)`,
  `CREATE INDEX IF NOT EXISTS p_audit_at ON p_audit (at)`,
];

/* POST routes that only read (an AI read of a screen, a day check, a summary), sign-ins, and the Back office's own
   counters. Kept out so the log is changes only. */
export const READ_POSTS = new Set([
  '/api/read', '/api/daycheck', '/api/summarise', '/api/backoffice/seen', '/api/backoffice/error',
  '/api/backoffice/uptime', '/api/backoffice/live', '/api/backoffice/heartbeat',
  '/api/google-login', '/api/hq-signin', '/api/clients/signin', '/api/clients/login-link', '/api/clients/code', '/api/clients/code/verify',
  '/api/ask/progress', '/api/ask/stop', '/api/launch/preview', '/api/launch/prep',
]);
const READ_RE = [/^\/api\/ask(\/web)?$/, /\/preview$/, /\/dry$/];

const SECRET = /key|token|secret|pass(word)?|auth|cookie|credential|^code$|otp/i;
const MAX_BODY = 1500, MAX_STR = 160;

/** Is this request a change worth a row? */
export function isChange(method, path) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(method).toUpperCase())) return false;
  if (!String(path).startsWith('/api/')) return false;
  if (READ_POSTS.has(path)) return false;
  return !READ_RE.some(r => r.test(path));
}

/** The body as stored: secrets hidden, long text cut, deep objects flattened past three levels. */
export function cleanBody(v, depth = 0) {
  if (v == null || typeof v === 'boolean' || typeof v === 'number') return v;
  if (typeof v === 'string') return v.length > MAX_STR ? v.slice(0, MAX_STR) + '...' : v;
  if (depth > 3) return Array.isArray(v) ? `(${v.length} items)` : '(...)';
  if (Array.isArray(v)) return v.length > 20 ? [...v.slice(0, 20).map(x => cleanBody(x, depth + 1)), `(+${v.length - 20} more)`] : v.map(x => cleanBody(x, depth + 1));
  const o = {};
  for (const [k, x] of Object.entries(v)) o[k] = SECRET.test(k) && x !== '' && x != null && typeof x !== 'boolean' ? '(hidden)' : cleanBody(x, depth + 1);
  return o;
}

/** The stored text of a request body (from a clone taken before the handler read it). */
export async function bodyText(copy) {
  if (!copy) return null;
  const type = copy.headers.get('content-type') || '';
  if (/multipart|octet-stream|image\/|video\//i.test(type)) return '"a file"';
  const raw = await copy.text().catch(() => '');
  if (!raw) return null;
  let j;
  try { j = JSON.parse(raw); } catch { return JSON.stringify(raw.length > MAX_STR ? raw.slice(0, MAX_STR) + '...' : raw); }
  let s = JSON.stringify(cleanBody(j));
  if (s.length > MAX_BODY) s = s.slice(0, MAX_BODY) + '...';
  return s;
}

const actOf = (url, bodyStr) => {
  const q = url.searchParams.get('act');
  if (q) return q;
  try { const b = JSON.parse(bodyStr || 'null'); const v = b && typeof b === 'object' ? b.act || b.act_id || b.brand : null; if (v && typeof v === 'string') return v; } catch {}
  const m = url.pathname.match(/\/(brand_[a-z0-9_]+|act_\d+)(?:\/|$)/);
  return m ? m[1] : null;
};

let ready = false;
async function ensure(env) {
  if (ready) return;
  for (const s of AUDIT_SQL) await env.DB.prepare(s).run();
  ready = true;
}
export function _resetAudit() { ready = false; }

/** Write one row. */
export async function addAudit(env, row, now = new Date()) {
  await ensure(env);
  await env.DB.prepare(`INSERT INTO p_audit (at, who, source, method, path, act, status, body) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`)
    .bind(now.toISOString(), row.who ? String(row.who).toLowerCase().slice(0, 120) : null, row.source || null, row.method || null,
      String(row.path || '').slice(0, 200), row.act ? String(row.act).slice(0, 80) : null, row.status || null, row.body || null).run();
}

/** Called by a worker's fetch wrapper: take a copy of the request first (copyFor), then hand the answer in. Never throws.
    who: a function that names the person (their session email, or 'admin key'). */
export function copyFor(request) {
  try {
    const path = new URL(request.url).pathname;
    return isChange(request.method, path) ? request.clone() : null;
  } catch { return null; }
}
export async function auditNote(env, request, copy, res, { source, who } = {}) {
  try {
    if (!copy || !res || res.status >= 400) return false;
    const url = new URL(request.url);
    const body = await bodyText(copy);
    const person = typeof who === 'function' ? await Promise.resolve().then(who).catch(() => null) : who;
    await addAudit(env, { who: person ? String(person).toLowerCase() : person, source, method: request.method, path: url.pathname, act: actOf(url, body), status: res.status, body });
    return true;
  } catch { return false; }
}

/** Clear rows past AUDIT_KEEP_DAYS (nightly). */
export async function pruneAudit(env, now = new Date()) {
  await ensure(env);
  await env.DB.prepare(`DELETE FROM p_audit WHERE at < ?1`).bind(new Date(now.getTime() - AUDIT_KEEP_DAYS * 864e5).toISOString()).run();
}

/** The newest rows, optionally for one person, one brand, or text in the route or body. before = an id to page from. */
export async function readAudit(env, { who, act, q, before, limit = 100 } = {}) {
  await ensure(env);
  const where = [], args = [];
  const add = (sql, v) => { args.push(v); where.push(sql.replace('?', '?' + args.length)); };
  if (who) add('who = ?', String(who).toLowerCase());
  if (act) add('act = ?', act);
  if (q) { args.push('%' + q + '%'); where.push(`(path LIKE ?${args.length} OR body LIKE ?${args.length})`); }
  if (before) add('id < ?', +before);
  const lim = Math.max(1, Math.min(+limit || 100, 300));
  const sql = `SELECT id, at, who, source, method, path, act, status, body FROM p_audit${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT ${lim}`;
  const rows = (await env.DB.prepare(sql).bind(...args).all()).results || [];
  const people = (await env.DB.prepare(`SELECT who, COUNT(*) AS n, MAX(at) AS last_at FROM p_audit WHERE at >= ?1 GROUP BY who ORDER BY n DESC LIMIT 40`)
    .bind(new Date(Date.now() - 30 * 864e5).toISOString()).all()).results || [];
  return { rows, people, more: rows.length === lim ? rows[rows.length - 1].id : null };
}
