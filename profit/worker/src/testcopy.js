/* The test copy (Back office step 3, 2026-12-10). The same three workers deployed a second time with `--env staging`
 * (account-health, profit, engine: names end in -staging), reading the test database mobius-locus-test (one demo
 * brand, no production rows), with LOCUS_ENV = "test". dev.mobiuslocus.com and every PR preview point at them.
 *
 * Nothing may leave a test copy: no Slack, no email, no Discord, no Meta or Google write, no Stripe. testCopyGuard()
 * replaces this isolate's global fetch once (a staging script never shares an isolate with production) so that every
 * call that could send or change something outside answers a harmless 200 { ok: true, held: true } instead, and the
 * call is written to p_test_outbox, which the test copy's Back office lists as "Held on the test copy".
 *
 * Passes through: GET and HEAD (reads; Meta and Google style `?method=post` writes are held), anything to our own
 * -staging workers, and the AI model APIs (they answer, they do not send). Everything else that is not a read is held,
 * and the send hosts (Slack, Discord, email, Stripe, Twilio) are held whatever the method, because some of them send
 * on a GET. Service bindings do not use global fetch; on the test copy they bind the -staging workers.
 * Used by account-health (worker.js) and engine (app.js) through a relative import, and by profit's worker.js. */

const SEND_HOSTS = /(^|\.)(slack\.com|discord\.com|discordapp\.com|sendgrid\.(com|net)|mailgun\.(net|org)|postmarkapp\.com|resend\.com|twilio\.com|stripe\.com)$/i;
const SEND_GOOGLE = /^(gmail|www)\.googleapis\.com$/i;   // gmail send; www.googleapis.com carries gmail/v1 and upload
const AI_HOSTS = /^(api\.anthropic\.com|api\.openai\.com|generativelanguage\.googleapis\.com)$/i;
const OWN_TEST = /-staging\.[a-z0-9-]+\.workers\.dev$/i;
const WRITE_PARAM = /[?&]method=(post|delete|put)\b/i;

export const isTestCopy = env => !!env && String(env.LOCUS_ENV || '') === 'test';

/** Would this call be held on the test copy? Pure, for tests. -> '' (goes out) or a short reason. */
export function heldReason(url, method = 'GET') {
  let u; try { u = new URL(String(url)); } catch { return ''; }
  const m = String(method || 'GET').toUpperCase(), host = u.hostname;
  if (OWN_TEST.test(host)) return '';
  if (SEND_HOSTS.test(host)) return 'sends a message or payment';
  if (SEND_GOOGLE.test(host) && /\/gmail\//.test(u.pathname)) return 'sends email';
  if (m === 'GET' || m === 'HEAD') return WRITE_PARAM.test(u.search) ? 'a write sent as a read' : '';
  if (AI_HOSTS.test(host)) return '';
  return 'changes something outside';
}

let ORIG = null, ENV = null;

/** Called at the top of every entry point (fetch, scheduled, queue). Off unless LOCUS_ENV is "test". */
export function testCopyGuard(env) {
  if (!isTestCopy(env)) return;
  ENV = env;
  if (ORIG) return;
  ORIG = globalThis.fetch;
  globalThis.fetch = async function guardedFetch(input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || String(input);
    const method = (init && init.method) || (input && typeof input === 'object' && input.method) || 'GET';
    const why = heldReason(url, method);
    if (!why) return ORIG(input, init);
    note(url, method, why, init && typeof init.body === 'string' ? init.body.length : null);
    return new Response(JSON.stringify({ ok: true, held: true, id: 'held_on_test_copy', success: true,
      note: 'Held: this is the test copy, nothing leaves it.' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
}

let made = false;
async function note(url, method, why, size) {
  const db = ENV && ENV.DB;
  if (!db) return;
  try {
    const u = new URL(url);
    const path = u.pathname.split('/').filter(Boolean).slice(0, 3).join('/');   // never the query (keys live there)
    if (!made) {
      await db.prepare(`CREATE TABLE IF NOT EXISTS p_test_outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL,
        method TEXT, host TEXT, path TEXT, why TEXT, size INTEGER)`).run();
      made = true;
    }
    await db.prepare(`INSERT INTO p_test_outbox (at, method, host, path, why, size) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`)
      .bind(new Date().toISOString(), String(method).toUpperCase(), u.hostname, '/' + path, why, size).run();
  } catch { /* the outbox is a convenience; the hold itself already happened */ }
}

/** The last held calls, for the test copy's Back office. */
export async function heldCalls(env, limit = 50) {
  if (!isTestCopy(env) || !env.DB) return [];
  try {
    const { results } = await env.DB.prepare(`SELECT at, method AS verb, host, path, why FROM p_test_outbox ORDER BY id DESC LIMIT ?1`).bind(limit).all();
    return results || [];
  } catch { return []; }
}

/** For tests: put the real fetch back. */
export function _resetTestCopy() { if (ORIG) globalThis.fetch = ORIG; ORIG = null; ENV = null; made = false; }
