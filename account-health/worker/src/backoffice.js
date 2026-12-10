/* Back office, step 1 (2026-12-10, Cole: "go in this order"): errors and uptime.
 *
 * ERRORS. Every failure anyone hits lands in p_error, one row per kind of failure (its fingerprint), with how often,
 * who, and when first and last. Three sources:
 *   server: an uncaught throw or a 5xx answer from this worker (worker.js fetch wraps every request),
 *   profit: the same from the mobius-profit worker (it posts here through its AUTH service binding),
 *   page:   a script error or unhandled promise in the v6 app (profit/v6/errors.js posts here, no sign-in header).
 * A row marked fixed opens again the next time the same failure happens. The table holds at most MAX_ROWS rows.
 *
 * UPTIME. The GitHub workflow .github/workflows/uptime.yml checks mobiuslocus.com and this worker every 10 minutes and
 * posts each result here with UPTIME_TOKEN. A gap in the checks longer than GAP_MIN is counted as down too (when this
 * worker is down it cannot record that it is down).
 *
 * Routes (worker.js):
 *   POST /api/backoffice/error           anyone, no sign-in (the page reports before and after sign-in); capped sizes
 *   POST /api/backoffice/uptime          Bearer UPTIME_TOKEN
 *   GET  /api/backoffice                 owner: open errors, today's counts, uptime and outages
 *   POST /api/backoffice/error/fixed     owner: {fp} marks a failure fixed
 */

export const ERROR_SQL = `CREATE TABLE IF NOT EXISTS p_error (
  fp TEXT PRIMARY KEY, source TEXT NOT NULL, place TEXT, status INTEGER, message TEXT, stack TEXT, build TEXT,
  first_at TEXT NOT NULL, last_at TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1, people TEXT, last_who TEXT,
  agent TEXT, fixed_at TEXT)`;
export const UPTIME_SQL = `CREATE TABLE IF NOT EXISTS p_uptime (
  at TEXT PRIMARY KEY, ok INTEGER NOT NULL, site_ms INTEGER, api_ms INTEGER, note TEXT)`;

export const MAX_ROWS = 3000;      // kinds of failure kept; the oldest by last seen go first
export const GAP_MIN = 25;         // the check runs every 10 minutes; GitHub can run it late, so only a long gap counts
const KEEP_UPTIME_DAYS = 30;
const SOURCES = new Set(['server', 'profit', 'page']);

const cut = (s, n) => (s == null ? null : String(s).slice(0, n));
/** A short stable id for one kind of failure: the source, where, and the message with numbers and ids taken out, so
 *  "brand_123 not found" and "brand_456 not found" are one row. */
export function fingerprint(source, place, message) {
  const norm = String(message || '').replace(/[0-9a-f]{8,}/gi, '#').replace(/\d+/g, '#').slice(0, 200);
  const key = `${source}|${String(place || '').replace(/\d+/g, '#')}|${norm}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return source[0] + h.toString(36);
}

let ready = null;
async function ensure(env) {
  if (!ready) ready = Promise.all([env.DB.prepare(ERROR_SQL).run(), env.DB.prepare(UPTIME_SQL).run()]).catch(e => { ready = null; throw e; });
  return ready;
}
export const _resetBackoffice = () => { ready = null; };

/** Records one failure. Never throws: a broken error log must never break the request that failed. */
export async function recordError(env, e, now = new Date()) {
  try {
    if (!env || !env.DB) return null;
    const source = SOURCES.has(e.source) ? e.source : 'server';
    const message = cut(e.message, 500) || (e.status ? `Answered ${e.status}` : 'Unknown error');
    const place = cut(e.place, 200);
    const fp = fingerprint(source, place, message);
    const at = now.toISOString();
    const who = cut(e.who, 120);
    await ensure(env);
    const row = await env.DB.prepare(`SELECT people FROM p_error WHERE fp = ?1`).bind(fp).first();
    if (!row) {
      await env.DB.prepare(`INSERT INTO p_error (fp, source, place, status, message, stack, build, first_at, last_at, count, people, last_who, agent)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, 1, ?9, ?10, ?11)`)
        .bind(fp, source, place, e.status ? +e.status : null, message, cut(e.stack, 2000), cut(e.build, 40), at,
          JSON.stringify(who ? [who] : []), who, cut(e.agent, 200)).run();
      const n = await env.DB.prepare(`SELECT COUNT(*) AS n FROM p_error`).first();
      if (n && n.n > MAX_ROWS) {
        await env.DB.prepare(`DELETE FROM p_error WHERE fp IN (SELECT fp FROM p_error ORDER BY last_at ASC LIMIT ?1)`).bind(n.n - MAX_ROWS).run();
      }
    } else {
      let people = [];
      try { people = JSON.parse(row.people || '[]'); } catch { people = []; }
      if (who && !people.includes(who) && people.length < 25) people.push(who);
      /* a new hit after "fixed" opens it again (fixed_at goes back to null) */
      await env.DB.prepare(`UPDATE p_error SET count = count + 1, last_at = ?2, people = ?3, last_who = COALESCE(?4, last_who),
        stack = COALESCE(?5, stack), build = COALESCE(?6, build), status = COALESCE(?7, status), fixed_at = NULL WHERE fp = ?1`)
        .bind(fp, at, JSON.stringify(people), who, cut(e.stack, 2000), cut(e.build, 40), e.status ? +e.status : null).run();
    }
    return fp;
  } catch { return null; }
}

/** Outages from the uptime checks, oldest first: a run of failed checks, or a gap with no check longer than GAP_MIN.
 *  rows: [{ at, ok }] sorted by at. -> [{ from, to, minutes, why }] ('to' null while still down). */
export function outagesFrom(rows, now = Date.now(), gapMin = GAP_MIN) {
  const out = [];
  let down = null, prev = null;
  const close = to => { out.push({ from: down.from, to, minutes: Math.round((Date.parse(to) - Date.parse(down.from)) / 60e3), why: down.why }); down = null; };
  for (const r of rows) {
    if (prev && !down && Date.parse(r.at) - Date.parse(prev.at) > gapMin * 60e3) {
      out.push({ from: prev.at, to: r.at, minutes: Math.round((Date.parse(r.at) - Date.parse(prev.at)) / 60e3), why: 'No check got through' });
    }
    if (!r.ok && !down) down = { from: r.at, why: r.note || 'Check failed' };
    if (r.ok && down) close(r.at);
    prev = r;
  }
  if (down) out.push({ from: down.from, to: null, minutes: Math.round((now - Date.parse(down.from)) / 60e3), why: down.why });
  else if (prev && now - Date.parse(prev.at) > gapMin * 60e3) {
    out.push({ from: prev.at, to: null, minutes: Math.round((now - Date.parse(prev.at)) / 60e3), why: 'No check got through' });
  }
  return out;
}

/** Share of the window that was up, 0..1, from the outages. */
export function upShare(outages, fromMs, toMs) {
  const span = toMs - fromMs;
  if (span <= 0) return null;
  let downMs = 0;
  for (const o of outages) {
    const a = Math.max(Date.parse(o.from), fromMs), b = Math.min(o.to ? Date.parse(o.to) : toMs, toMs);
    if (b > a) downMs += b - a;
  }
  return Math.max(0, 1 - downMs / span);
}

const parseJson = async (request, max) => {
  const text = await request.text().catch(() => '');
  if (!text || text.length > max) return null;
  try { return JSON.parse(text); } catch { return null; }
};

export async function handleBackoffice(request, env, url, path, isOwner, json) {
  const m = request.method;

  if (path === '/api/backoffice/error' && m === 'POST') {
    const b = await parseJson(request, 16000);
    if (!b || typeof b !== 'object') return json({ ok: false }, 400);
    const fp = await recordError(env, {
      source: b.source === 'profit' ? 'profit' : 'page',
      place: b.place, message: b.message, stack: b.stack, status: b.status, build: b.build,
      who: b.who, agent: request.headers.get('User-Agent'),
    });
    return json({ ok: !!fp });
  }

  if (path === '/api/backoffice/uptime' && m === 'POST') {
    if (!env.UPTIME_TOKEN || request.headers.get('Authorization') !== 'Bearer ' + env.UPTIME_TOKEN) return json({ error: 'unauthorized' }, 401);
    const b = await parseJson(request, 2000) || {};
    await ensure(env);
    const at = new Date().toISOString();
    await env.DB.prepare(`INSERT OR REPLACE INTO p_uptime (at, ok, site_ms, api_ms, note) VALUES (?1, ?2, ?3, ?4, ?5)`)
      .bind(at, b.ok ? 1 : 0, Number.isFinite(+b.site_ms) ? Math.round(+b.site_ms) : null, Number.isFinite(+b.api_ms) ? Math.round(+b.api_ms) : null, cut(b.note, 200)).run();
    await env.DB.prepare(`DELETE FROM p_uptime WHERE at < ?1`).bind(new Date(Date.now() - KEEP_UPTIME_DAYS * 864e5).toISOString()).run();
    return json({ ok: true, at });
  }

  if (!isOwner) return json({ error: 'Only the owner can see the back office.' }, 403);
  await ensure(env);

  if (path === '/api/backoffice/error/fixed' && m === 'POST') {
    const b = await parseJson(request, 2000) || {};
    if (!b.fp) return json({ error: 'Which error?' }, 400);
    const at = b.undo ? null : new Date().toISOString();
    await env.DB.prepare(`UPDATE p_error SET fixed_at = ?2 WHERE fp = ?1`).bind(String(b.fp), at).run();
    return json({ ok: true, fixed_at: at });
  }

  if (path === '/api/backoffice' && m === 'GET') {
    const now = Date.now();
    const dayAgo = new Date(now - 864e5).toISOString(), weekAgo = new Date(now - 7 * 864e5).toISOString();
    const rows = (await env.DB.prepare(`SELECT fp, source, place, status, message, stack, build, first_at, last_at, count, people, last_who, agent, fixed_at
      FROM p_error WHERE last_at >= ?1 ORDER BY (fixed_at IS NULL) DESC, last_at DESC LIMIT 200`).bind(weekAgo).all()).results || [];
    const errors = rows.map(r => {
      let people = []; try { people = JSON.parse(r.people || '[]'); } catch { people = []; }
      return { ...r, people, open: !r.fixed_at };
    });
    const checks = (await env.DB.prepare(`SELECT at, ok, site_ms, api_ms, note FROM p_uptime WHERE at >= ?1 ORDER BY at ASC`)
      .bind(new Date(now - 14 * 864e5).toISOString()).all()).results || [];
    const outages = outagesFrom(checks, now);
    const last = checks[checks.length - 1] || null;
    const day = checks.filter(c => c.at >= dayAgo);
    const avg = k => { const v = day.map(c => c[k]).filter(x => x != null); return v.length ? Math.round(v.reduce((a, x) => a + x, 0) / v.length) : null; };
    return json({
      as_of: new Date(now).toISOString(),
      errors,
      summary: {
        open: errors.filter(e => e.open).length,
        kinds_24h: errors.filter(e => e.last_at >= dayAgo).length,
        people_24h: new Set(errors.filter(e => e.last_at >= dayAgo).flatMap(e => e.people)).size,
      },
      uptime: {
        set_up: !!env.UPTIME_TOKEN,
        last_check: last,
        checks_24h: day.length,
        up_24h: checks.length ? upShare(outages, now - 864e5, now) : null,
        up_7d: checks.length ? upShare(outages, Math.max(now - 7 * 864e5, Date.parse(checks[0].at)), now) : null,
        site_ms_24h: avg('site_ms'), api_ms_24h: avg('api_ms'),
        outages: outages.slice(-20).reverse(),
      },
    });
  }
  return json({ error: 'not found' }, 404);
}
