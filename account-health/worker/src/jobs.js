/* Back office step 4 (2026-12-10): job alarms.
 *
 * THE TIMERS. Three Cloudflare crons drive every scheduled job: every 5 minutes, every hour, and the nightly run at
 * 03:30 UTC. Each run is written to p_tick. A timer that has not run for LATE_MIN minutes is late.
 *
 * THE JOBS. The hourly run already collects one result per job in `ran` (worker.js), with { error } when the job threw.
 * recordTick writes one p_job row per job: when it last ran, whether that run worked, and how many runs in a row failed.
 * A job that failed FAIL_ALARM runs in a row is failing.
 *
 * THE ALARM. jobAlarmTick runs inside the 5-minute timer. It says ONCE when something goes wrong (a late timer, a
 * failing job) and once when it is back to normal, as a Slack DM to the owner (deps.say). State lives in settings
 * `jobAlarms` = { key: since }, so a failing job is never repeated every 5 minutes.
 * If the whole worker stops running timers, the 5-minute alarm cannot run either: the GitHub uptime check (uptime.yml)
 * asks GET /api/backoffice/heartbeat every 10 minutes and says it from outside.
 */

export const JOB_SQL = [
  `CREATE TABLE IF NOT EXISTS p_tick (tick TEXT PRIMARY KEY, last_at TEXT NOT NULL, ms INTEGER, ok INTEGER, error TEXT)`,
  `CREATE TABLE IF NOT EXISTS p_job (name TEXT PRIMARY KEY, tick TEXT, last_at TEXT, last_ok INTEGER, last_error TEXT,
    fail_streak INTEGER NOT NULL DEFAULT 0, error_since TEXT, ok_at TEXT)`,
];
/** How often each timer runs, and when it counts as late (minutes). */
export const TICKS = {
  five: { label: 'Every 5 minutes', every: 5, late: 20 },
  hourly: { label: 'Every hour', every: 60, late: 100 },
  nightly: { label: 'Nightly (03:30 UTC)', every: 1440, late: 1560 },
};
export const FAIL_ALARM = 3;

let ready = false;
async function ensure(env) {
  if (ready) return;
  for (const s of JOB_SQL) await env.DB.prepare(s).run();
  ready = true;
}
export function _resetJobs() { ready = false; }

const cut = (s, n) => (s == null ? null : String(s).slice(0, n));
/** A job's result is a failure when it carries an error. Anything else (a count, a skip, null) worked. */
export const failed = v => !!(v && typeof v === 'object' && !Array.isArray(v) && v.error);

/** Write one timer run and, for the hourly run, one row per job in `ran`. Never throws: bookkeeping must not break a run. */
export async function recordTick(env, tick, ran = null, ms = null, err = null) {
  try {
    await ensure(env);
    const at = new Date().toISOString();
    await env.DB.prepare(`INSERT INTO p_tick (tick, last_at, ms, ok, error) VALUES (?1, ?2, ?3, ?4, ?5)
      ON CONFLICT(tick) DO UPDATE SET last_at = ?2, ms = ?3, ok = ?4, error = ?5`)
      .bind(tick, at, ms, err ? 0 : 1, cut(err, 300)).run();
    if (!ran || typeof ran !== 'object') return;
    const stmts = [];
    for (const [name, v] of Object.entries(ran)) {
      const bad = failed(v);
      stmts.push(env.DB.prepare(`INSERT INTO p_job (name, tick, last_at, last_ok, last_error, fail_streak, error_since, ok_at)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
        ON CONFLICT(name) DO UPDATE SET tick = ?2, last_at = ?3, last_ok = ?4,
          last_error = CASE WHEN ?4 = 1 THEN p_job.last_error ELSE ?5 END,
          fail_streak = CASE WHEN ?4 = 1 THEN 0 ELSE p_job.fail_streak + 1 END,
          error_since = CASE WHEN ?4 = 1 THEN NULL ELSE COALESCE(p_job.error_since, ?3) END,
          ok_at = CASE WHEN ?4 = 1 THEN ?3 ELSE p_job.ok_at END`)
        .bind(cut(name, 60), tick, at, bad ? 0 : 1, bad ? cut(v.error, 300) : null, bad ? 1 : 0, bad ? at : null, bad ? null : at));
    }
    if (stmts.length) await env.DB.batch(stmts);
  } catch (e) { console.log('jobs record: ' + e.message); }
}

/** What the Back office shows and what the alarm reads. ticks/jobs: the table rows. */
export function jobsView(ticks, jobs, now = Date.now()) {
  const byTick = Object.fromEntries((ticks || []).map(t => [t.tick, t]));
  const timers = Object.entries(TICKS).map(([tick, d]) => {
    const t = byTick[tick];
    const mins = t ? Math.round((now - Date.parse(t.last_at)) / 60000) : null;
    return { tick, label: d.label, last_at: t ? t.last_at : null, mins, late: t ? mins > d.late : null, ok: t ? !!t.ok : null, error: t ? t.error : null };
  });
  const list = (jobs || []).map(j => ({ ...j, failing: (j.fail_streak || 0) >= FAIL_ALARM }))
    .sort((a, b) => (b.failing - a.failing) || ((b.fail_streak || 0) - (a.fail_streak || 0)) || String(a.name).localeCompare(String(b.name)));
  return {
    timers, jobs: list,
    late: timers.filter(t => t.late).map(t => t.tick),
    failing: list.filter(j => j.failing).map(j => j.name),
    recorded: timers.some(t => t.last_at),
  };
}

export async function readJobs(env, now = Date.now()) {
  await ensure(env);
  const ticks = (await env.DB.prepare(`SELECT tick, last_at, ms, ok, error FROM p_tick`).all()).results || [];
  const jobs = (await env.DB.prepare(`SELECT name, tick, last_at, last_ok, last_error, fail_streak, error_since, ok_at FROM p_job ORDER BY name`).all()).results || [];
  return jobsView(ticks, jobs, now);
}

/** The open problems right now, keyed so the same problem keeps the same key. */
export function problems(view) {
  const out = {};
  for (const t of view.timers) if (t.late) out['tick:' + t.tick] = `The "${t.label.toLowerCase()}" timer has not run for ${minutesWords(t.mins)}.`;
  for (const j of view.jobs) if (j.failing) out['job:' + j.name] = `The ${j.name} job failed its last ${j.fail_streak} runs: ${j.last_error || 'no message'}.`;
  return out;
}
export function minutesWords(m) {
  if (m == null) return 'a while';
  if (m < 90) return `${m} minutes`;
  if (m < 48 * 60) return `${Math.round(m / 60)} hours`;
  return `${Math.round(m / 1440)} days`;
}

/** Compare now with what was already said: { start: [text], clear: [key], state } (state = the new settings value). */
export function diffAlarms(now, said = {}, at = new Date().toISOString()) {
  const state = {}, start = [], clear = [];
  for (const [k, text] of Object.entries(now)) { state[k] = said[k] || at; if (!said[k]) start.push(text); }
  for (const k of Object.keys(said)) if (!now[k]) clear.push(k);
  return { start, clear, state };
}
const clearWords = k => k.startsWith('tick:') ? `The ${(TICKS[k.slice(5)] || { label: k.slice(5) }).label.toLowerCase()} timer is running again.`
  : `The ${k.slice(4)} job is working again.`;

/** Inside the 5-minute timer. deps: { getSetting, putSetting, say(env, text) }. */
export async function jobAlarmTick(env, deps, now = Date.now()) {
  const view = await readJobs(env, now);
  if (!view.recorded) return { skipped: 'nothing recorded yet' };
  let said = {}; try { said = JSON.parse((await deps.getSetting(env, 'jobAlarms')) || '{}') || {}; } catch { said = {}; }
  const d = diffAlarms(problems(view), said, new Date(now).toISOString());
  const lines = [...d.start.map(t => ':red_circle: ' + t), ...d.clear.map(k => ':large_green_circle: ' + clearWords(k))];
  if (lines.length) {
    const ok = await deps.say(env, lines.join('\n') + '\nBack office: https://mobiuslocus.com/profit/v6/#/agency/all/backoffice/index').then(() => true, () => false);
    if (!ok) return { error: 'could not send the alarm', lines };   // keep the old state so it is tried again next tick
  }
  if (lines.length || JSON.stringify(d.state) !== JSON.stringify(said)) await deps.putSetting(env, 'jobAlarms', JSON.stringify(d.state));
  return { said: lines.length, open: Object.keys(d.state).length };
}

/** For GitHub's outside check: is the 5-minute timer itself late? Says it once per stop, through `stopSaid`. */
export async function heartbeat(env, deps, now = Date.now()) {
  const view = await readJobs(env, now);
  const five = view.timers.find(t => t.tick === 'five');
  const stopped = !!(five && five.late);
  const was = (await deps.getSetting(env, 'jobsStopped')) === '1';
  let say = '';
  if (stopped && !was) say = `:red_circle: Locus scheduled jobs have stopped: the 5 minute timer last ran ${minutesWords(five.mins)} ago. Briefs, syncs and alarms are not running.`;
  if (!stopped && was) say = ':large_green_circle: Locus scheduled jobs are running again.';
  if (stopped !== was) await deps.putSetting(env, 'jobsStopped', stopped ? '1' : '0');
  return { stopped, say, late: view.late, failing: view.failing.length };
}

/** The settings table, read and written directly (for callers without worker.js's helpers). */
export const dbSettings = {
  getSetting: async (env, key) => (await env.DB.prepare(`SELECT value FROM settings WHERE key = ?1`).bind(key).first().catch(() => null))?.value ?? null,
  putSetting: (env, key, value) => env.DB.prepare(`INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(key, value).run(),
};
