import { readJobs, heartbeat, dbSettings } from './jobs.js';
import { recordSeen, usageView } from './usage.js';
import { readAudit } from './audit.js';
import { readLabs, saveLab } from './labs.js';
/* Back office (2026-12-10, Cole: "go in this order"). Step 1: errors and uptime. Step 2: releases and roll back.
 *
 * ERRORS. Every failure anyone hits lands in p_error, one row per kind of failure (its fingerprint), with how often,
 * who, and when first and last. Three sources:
 *   server: an uncaught throw or a 5xx answer from this worker (worker.js fetch wraps every request),
 *   profit: the same from the mobius-profit worker (it posts here through its AUTH service binding),
 *   page:   a script error or unhandled promise in the v6 app (profit/v6/errors.js posts here, no sign-in header).
 * A row marked fixed opens again the next time the same failure happens. The table holds at most MAX_ROWS rows.
 *
 * JOBS (step 4). Every timer run and every hourly job's result, late timers and failing jobs: jobs.js.
 *   GET  /api/backoffice/heartbeat       Bearer BACKOFFICE_TOKEN: have the timers stopped? (uptime.yml says it from outside)
 *
 * USAGE (step 5). Which pages people open and the Claude bill per feature: usage.js.
 *   POST /api/backoffice/seen            any signed-in person: {page}
 *
 * UPTIME. The GitHub workflow .github/workflows/uptime.yml checks mobiuslocus.com and this worker every 10 minutes and
 * posts each result here with BACKOFFICE_TOKEN. A gap in the checks longer than GAP_MIN is counted as down too (when this
 * worker is down it cannot record that it is down).
 *
 * RELEASES. Only main ships: the deploy workflows (deploy-workers.yml, publish-mobiuslocus.yml) post every deploy here
 * (worker, Cloudflare version id, commit, message). The hourly live check (.github/workflows/live-check.yml) posts
 * what each worker is actually running; a version no workflow recorded is filed as kind 'hand' (someone deployed from
 * a laptop) and the page says live is not main. Roll back asks GitHub to run rollback.yml (workflow_dispatch, token
 * GITHUB_DISPATCH_TOKEN: a fine-grained token with Actions read and write on this repository only), which runs
 * `wrangler rollback <version>` and posts the result here as kind 'rollback'. The worker never holds a Cloudflare key.
 * Roll back only goes to a version that shipped from main, and never undoes a database change.
 *
 * Routes (worker.js):
 *   POST /api/backoffice/error           anyone, no sign-in (the page reports before and after sign-in); capped sizes
 *   POST /api/backoffice/uptime          Bearer BACKOFFICE_TOKEN
 *   POST /api/backoffice/release         Bearer BACKOFFICE_TOKEN: {target, version_id, commit, message, by, kind, run_url}
 *   POST /api/backoffice/live            Bearer BACKOFFICE_TOKEN: {targets: [{target, version_id, at, by}]}
 *   POST /api/backoffice/rollback        owner: {id} starts rollback.yml for that release
 *   GET  /api/backoffice                 owner: open errors, today's counts, uptime and outages
 *   POST /api/backoffice/error/fixed     owner: {fp} marks a failure fixed
 */

export const ERROR_SQL = `CREATE TABLE IF NOT EXISTS p_error (
  fp TEXT PRIMARY KEY, source TEXT NOT NULL, place TEXT, status INTEGER, message TEXT, stack TEXT, build TEXT,
  first_at TEXT NOT NULL, last_at TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1, people TEXT, last_who TEXT,
  agent TEXT, fixed_at TEXT)`;
export const UPTIME_SQL = `CREATE TABLE IF NOT EXISTS p_uptime (
  at TEXT PRIMARY KEY, ok INTEGER NOT NULL, site_ms INTEGER, api_ms INTEGER, note TEXT)`;

export const RELEASE_SQL = `CREATE TABLE IF NOT EXISTS p_release (
  id TEXT PRIMARY KEY, at TEXT NOT NULL, target TEXT NOT NULL, version_id TEXT NOT NULL, commit_sha TEXT, message TEXT,
  by_who TEXT, kind TEXT NOT NULL DEFAULT 'deploy', run_url TEXT)`;
export const LIVE_SQL = `CREATE TABLE IF NOT EXISTS p_live (
  target TEXT PRIMARY KEY, version_id TEXT NOT NULL, checked_at TEXT NOT NULL, since TEXT, by_who TEXT)`;
export const REPO = 'mobius-digital/mobius-tools';
const KINDS = new Set(['deploy', 'rollback', 'hand', 'staging', 'preview']);
/* The test copy (step 3): staging.yml records its deploys as 'staging' and PR uploads as 'preview', on targets named
   *-staging. They are never production releases: kept out of the release list, drift and roll back, shown on their own. */
export const isTestRelease = r => r.kind === 'staging' || r.kind === 'preview' || /-staging$/.test(String(r.target || ''));
export const TEST_COPY_URL = 'https://dev.mobiuslocus.com/profit/v6/';
/** What the Test copy card shows on production: the newest staging deploy per target and the open PR previews. */
export function testCopyView(rows) {
  const test = rows.filter(isTestRelease);
  const staging = {}, prs = {};
  for (const r of test) {
    if (r.kind === 'preview') {
      const n = (String(r.message || '').match(/^PR (\d+):/) || [])[1];
      if (!n) continue;
      const p = prs[n] || (prs[n] = { pr: Number(n), at: r.at, message: String(r.message).replace(/^PR \d+:\s*/, ''),
        url: TEST_COPY_URL.replace('dev.mobiuslocus.com', `pr-${n}-mobiuslocus-site-staging.mobius-digital.workers.dev`), targets: [] });
      if (r.at > p.at) p.at = r.at;
      if (!p.targets.includes(r.target)) p.targets.push(r.target);
    } else if (!staging[r.target]) staging[r.target] = r;
  }
  const last = Object.values(staging).sort((a, b) => (a.at < b.at ? 1 : -1))[0] || null;
  return { url: TEST_COPY_URL, last, targets: Object.values(staging), previews: Object.values(prs).sort((a, b) => b.pr - a.pr).slice(0, 10) };
}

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

/** GitHub Actions posts with the shared BACKOFFICE_TOKEN. */
const ciOk = (request, env) => !!env.BACKOFFICE_TOKEN && request.headers.get('Authorization') === 'Bearer ' + env.BACKOFFICE_TOKEN;

let ready = null;
async function ensure(env) {
  if (!ready) ready = Promise.all([ERROR_SQL, UPTIME_SQL, RELEASE_SQL, LIVE_SQL].map(q => env.DB.prepare(q).run())).catch(e => { ready = null; throw e; });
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

/** Releases newest first with which one is live per target. rows: p_release, live: p_live rows. */
export function releaseView(rows, live) {
  const liveOf = Object.fromEntries((live || []).map(l => [l.target, l.version_id]));
  const latestMain = {};
  for (const r of rows) if (r.kind !== 'hand' && !latestMain[r.target]) latestMain[r.target] = r;
  const releases = rows.map(r => ({
    ...r,
    live: liveOf[r.target] === r.version_id,
    /* roll back to: shipped from main (a deploy, or a rollback that put a main version back), not what is live now */
    can_roll_back: r.kind !== 'hand' && !!liveOf[r.target] && liveOf[r.target] !== r.version_id,
  }));
  const drift = (live || []).filter(l => latestMain[l.target] && latestMain[l.target].version_id !== l.version_id
    && !rows.some(r => r.target === l.target && r.version_id === l.version_id && r.kind !== 'hand'))
    .map(l => ({ target: l.target, version_id: l.version_id, since: l.since, by: l.by_who, main: latestMain[l.target].version_id }));
  return { releases, drift };
}

export async function handleBackoffice(request, env, url, path, isOwner, json, deps = {}) {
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

  if (path === '/api/backoffice/seen' && m === 'POST') {
    if (!deps.who) return json({ error: 'unauthorized' }, 401);
    const b = await parseJson(request, 1000) || {};
    const ok = await recordSeen(env, { email: deps.who, page: b.page, owner: env.OWNER_EMAIL || 'cole@go-mobius-digital.com' }).catch(() => false);
    return json({ ok: !!ok });
  }

  if (path === '/api/backoffice/uptime' && m === 'POST') {
    if (!ciOk(request, env)) return json({ error: 'unauthorized' }, 401);
    const b = await parseJson(request, 2000) || {};
    await ensure(env);
    const at = new Date().toISOString();
    await env.DB.prepare(`INSERT OR REPLACE INTO p_uptime (at, ok, site_ms, api_ms, note) VALUES (?1, ?2, ?3, ?4, ?5)`)
      .bind(at, b.ok ? 1 : 0, Number.isFinite(+b.site_ms) ? Math.round(+b.site_ms) : null, Number.isFinite(+b.api_ms) ? Math.round(+b.api_ms) : null, cut(b.note, 200)).run();
    await env.DB.prepare(`DELETE FROM p_uptime WHERE at < ?1`).bind(new Date(Date.now() - KEEP_UPTIME_DAYS * 864e5).toISOString()).run();
    return json({ ok: true, at });
  }

  if (path === '/api/backoffice/release' && m === 'POST') {
    if (!ciOk(request, env)) return json({ error: 'unauthorized' }, 401);
    const b = await parseJson(request, 4000) || {};
    if (!b.target || !b.version_id) return json({ error: 'target and version_id are needed' }, 400);
    await ensure(env);
    const at = new Date().toISOString(), kind = KINDS.has(b.kind) ? b.kind : 'deploy';
    const id = `${cut(b.target, 60)}:${cut(b.version_id, 60)}:${kind}`;
    await env.DB.prepare(`INSERT OR REPLACE INTO p_release (id, at, target, version_id, commit_sha, message, by_who, kind, run_url)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`)
      .bind(id, at, cut(b.target, 60), cut(b.version_id, 60), cut(b.commit, 40), cut(b.message, 300), cut(b.by, 80), kind, cut(b.run_url, 300)).run();
    if (kind === 'preview') return json({ ok: true, id });   // a preview version is uploaded, not live anywhere
    /* a deploy or rollback is now what runs there */
    await env.DB.prepare(`INSERT INTO p_live (target, version_id, checked_at, since, by_who) VALUES (?1, ?2, ?3, ?3, ?4)
      ON CONFLICT(target) DO UPDATE SET version_id = ?2, checked_at = ?3, since = ?3, by_who = ?4`)
      .bind(cut(b.target, 60), cut(b.version_id, 60), at, cut(b.by, 80)).run();
    return json({ ok: true, id });
  }

  if (path === '/api/backoffice/live' && m === 'POST') {
    if (!ciOk(request, env)) return json({ error: 'unauthorized' }, 401);
    const b = await parseJson(request, 8000) || {};
    const list = Array.isArray(b.targets) ? b.targets.slice(0, 40) : [];
    await ensure(env);
    const at = new Date().toISOString();
    let hand = 0;
    for (const t of list) {
      if (!t || !t.target || !t.version_id) continue;
      const target = cut(t.target, 60), v = cut(t.version_id, 60);
      const known = await env.DB.prepare(`SELECT 1 FROM p_release WHERE target = ?1 AND version_id = ?2 LIMIT 1`).bind(target, v).first();
      if (!known) {
        hand++;
        await env.DB.prepare(`INSERT OR IGNORE INTO p_release (id, at, target, version_id, message, by_who, kind) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'hand')`)
          .bind(`${target}:${v}:hand`, cut(t.at, 40) || at, target, v, 'Deployed by hand, not from main', cut(t.by, 80)).run();
      }
      await env.DB.prepare(`INSERT INTO p_live (target, version_id, checked_at, since, by_who) VALUES (?1, ?2, ?3, ?4, ?5)
        ON CONFLICT(target) DO UPDATE SET checked_at = ?3,
          since = CASE WHEN p_live.version_id = ?2 THEN p_live.since ELSE ?4 END,
          by_who = CASE WHEN p_live.version_id = ?2 THEN p_live.by_who ELSE ?5 END, version_id = ?2`)
        .bind(target, v, at, cut(t.at, 40) || at, cut(t.by, 80)).run();
    }
    return json({ ok: true, hand });
  }

  /* GitHub's uptime check asks this every 10 minutes: have the timers stopped? `say` is set once per change (jobs.js). */
  if (path === '/api/backoffice/heartbeat' && m === 'GET') {
    if (!ciOk(request, env)) return json({ error: 'unauthorized' }, 401);
    return json(await heartbeat(env, dbSettings));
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

  if (path === '/api/backoffice/rollback' && m === 'POST') {
    const b = await parseJson(request, 2000) || {};
    const r = b.id ? await env.DB.prepare(`SELECT * FROM p_release WHERE id = ?1`).bind(String(b.id)).first() : null;
    if (!r) return json({ error: 'Which release?' }, 400);
    if (isTestRelease(r)) return json({ error: 'That is a test copy version. Roll back only moves production.' }, 409);
    if (r.kind === 'hand') return json({ error: 'That version was deployed by hand, not from main. Roll back only goes to a version from main.' }, 409);
    const live = await env.DB.prepare(`SELECT version_id FROM p_live WHERE target = ?1`).bind(r.target).first();
    if (live && live.version_id === r.version_id) return json({ error: 'That version is already live.' }, 409);
    if (!env.GITHUB_DISPATCH_TOKEN) return json({ error: 'Roll back is not set up yet: the GITHUB_DISPATCH_TOKEN secret is missing.' }, 503);
    const f = deps.fetch || fetch;
    const res = await f(`https://api.github.com/repos/${REPO}/actions/workflows/rollback.yml/dispatches`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'locus-backoffice', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'main', inputs: { target: r.target, version_id: r.version_id, by: cut(deps.who || 'owner', 80), reason: cut(b.reason || '', 200) } }),
    }).catch(e => ({ ok: false, status: 0, text: async () => String(e && e.message || e) }));
    if (!res.ok) return json({ error: `GitHub did not start the roll back (${res.status}): ${String(await res.text().catch(() => '')).slice(0, 200)}` }, 502);
    return json({ ok: true, started: true, target: r.target, version_id: r.version_id });
  }

  if (path === '/api/backoffice/labs' && m === 'PUT') {
    const b = await parseJson(request, 8000) || {};
    const r = await saveLab(env, b);
    return json(r, r.error ? 400 : 200);
  }

  if (path === '/api/backoffice/audit' && m === 'GET') {
    const q = k => url.searchParams.get(k) || undefined;
    return json(await readAudit(env, { who: q('who'), act: q('act'), q: q('q'), before: q('before'), limit: Math.min(200, +q('limit') || 100) }));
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
    const relRows = (await env.DB.prepare(`SELECT id, at, target, version_id, commit_sha, message, by_who, kind, run_url FROM p_release
      ORDER BY at DESC LIMIT 60`).all()).results || [];
    const liveRows = (await env.DB.prepare(`SELECT target, version_id, checked_at, since, by_who FROM p_live`).all()).results || [];
    const rel = releaseView(relRows.filter(r => !isTestRelease(r)), liveRows.filter(l => !isTestRelease(l)));
    const testCopy = deps.held ? { here: true, url: TEST_COPY_URL, held: await deps.held(env).catch(() => []) } : { here: false, ...testCopyView(relRows) };
    const lastLiveCheck = liveRows.reduce((a, l) => (l.checked_at > a ? l.checked_at : a), '');
    return json({
      as_of: new Date(now).toISOString(),
      errors,
      releases: {
        set_up: !!env.BACKOFFICE_TOKEN,
        roll_back_ready: !!env.GITHUB_DISPATCH_TOKEN,
        list: rel.releases,
        drift: rel.drift,
        last_live_check: lastLiveCheck || null,
      },
      test_copy: testCopy,
      jobs: await readJobs(env, now).catch(e => ({ error: e.message })),
      usage: await usageView(env, now).catch(e => ({ error: e.message })),
      labs: await readLabs(env).catch(() => ({})),
      audit: await readAudit(env, { limit: 100 }).catch(e => ({ error: e.message, rows: [] })),
      summary: {
        open: errors.filter(e => e.open).length,
        kinds_24h: errors.filter(e => e.last_at >= dayAgo).length,
        people_24h: new Set(errors.filter(e => e.last_at >= dayAgo).flatMap(e => e.people)).size,
      },
      uptime: {
        set_up: !!env.BACKOFFICE_TOKEN,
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

/* THE TIMER FOR THE GITHUB CHECKS (2026-12-10). GitHub never ran uptime.yml or live-check.yml on their own schedule
   (no scheduled run in the repo since 2026-11-06, workflows active, a disable + enable did not wake them), so the
   five-minute Cloudflare tick starts them with the same token Roll back uses (Actions: write on the repo):
   uptime.yml on every tick that opens a 10-minute slot, live-check.yml once an hour at :15. The GitHub schedules stay
   in the files: if GitHub ever runs them, a duplicate run is harmless (same concurrency group). */
export function checksDue(minute) {
  const out = [];
  if (minute % 10 < 5) out.push('uptime.yml');
  if (minute >= 15 && minute < 20) out.push('live-check.yml');
  return out;
}

export async function kickChecks(env, deps = {}) {
  if (!env.GITHUB_DISPATCH_TOKEN) return { skipped: 'no token' };
  const f = deps.fetch || fetch;
  const now = deps.now ? new Date(deps.now) : new Date();
  const started = [], failed = [];
  for (const wf of checksDue(now.getUTCMinutes())) {
    const res = await f(`https://api.github.com/repos/${REPO}/actions/workflows/${wf}/dispatches`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'locus-backoffice', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ref: 'main' }),
    }).catch(e => ({ ok: false, status: 0 }));
    (res.ok ? started : failed).push(res.ok ? wf : `${wf} ${res.status}`);
  }
  return { started, failed };
}
