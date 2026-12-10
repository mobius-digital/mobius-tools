/* Back office step 5 (2026-12-10): usage and AI spend.
 *
 * PAGE USE. The v6 app posts each page it opens (profit/v6/usage.js -> POST /api/backoffice/seen {page}, with the
 * person's sign-in). One row per Central day, person and page, counted (p_page_use). The page is the route without the
 * brand ("home/index"), so a page's use adds up across brands. Kept KEEP_DAYS. Nothing is sent in sample mode, from a
 * see-as preview or on localhost.
 *
 * AI SPEND. Every call this worker makes to the Claude API is metered where it leaves: installAiMeter wraps the
 * isolate's fetch once, and a POST to api.anthropic.com/v1/messages has its usage read from the answer (a clone for
 * JSON, a tee for a stream), priced by PRICES and added to p_ai_spend (one row per Central day, feature and model).
 * The feature is the first function on the call stack that is not a shared helper (HELPERS), named in plain words by
 * LABELS when known. Old per-feature cost tables (strat_run, idea_run, ...) are untouched; this is the whole bill in one
 * place, including calls those tables never recorded. A failed meter never touches the call itself.
 *
 *   POST /api/backoffice/seen   any signed-in person: {page}
 *   GET  /api/backoffice        (owner) carries usage: usageView(...)
 */

export const KEEP_DAYS = 120;

export const USAGE_SQL = [
  `CREATE TABLE IF NOT EXISTS p_page_use (day TEXT NOT NULL, email TEXT NOT NULL, role TEXT, page TEXT NOT NULL,
    n INTEGER NOT NULL DEFAULT 0, last_at TEXT, PRIMARY KEY (day, email, page))`,
  `CREATE TABLE IF NOT EXISTS p_ai_spend (day TEXT NOT NULL, feature TEXT NOT NULL, model TEXT NOT NULL,
    calls INTEGER NOT NULL DEFAULT 0, tok_in INTEGER NOT NULL DEFAULT 0, tok_out INTEGER NOT NULL DEFAULT 0,
    cache_write INTEGER NOT NULL DEFAULT 0, cache_read INTEGER NOT NULL DEFAULT 0, usd REAL NOT NULL DEFAULT 0,
    PRIMARY KEY (day, feature, model))`,
];

let ready = false;
async function ensure(env) {
  if (ready) return;
  for (const s of USAGE_SQL) await env.DB.prepare(s).run();
  ready = true;
}
export function _resetUsage() { ready = false; METER_ENV = null; METER_CTX = null; PENDING = []; }

/** Central calendar day (YYYY-MM-DD). */
export function centralDay(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
const dayMinus = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

/* ---------------- page use ---------------- */

/** The page key: the route without '#/', the query and the brand ("#/brand/grunk/ads/meta?x" -> "ads/meta"). */
export function pageKey(raw) {
  let p = String(raw || '').split('?')[0].replace(/^#?\/?/, '').replace(/\/+$/, '');
  p = p.replace(/^brand\/[^/]+\/?/, '');
  p = p.replace(/[^a-z0-9/_-]/gi, '').slice(0, 80);
  return p || 'home';
}

export function roleOf(email, owner) {
  const e = String(email || '').toLowerCase();
  if (e && e === String(owner || '').toLowerCase()) return 'owner';
  if (/@go-mobius-digital\.com$/.test(e)) return 'team';
  return 'client';
}

export async function recordSeen(env, { email, page, owner }, now = new Date()) {
  if (!email) return false;
  await ensure(env);
  const day = centralDay(now), at = now.toISOString(), key = pageKey(page);
  await env.DB.prepare(`INSERT INTO p_page_use (day, email, role, page, n, last_at) VALUES (?1, ?2, ?3, ?4, 1, ?5)
    ON CONFLICT(day, email, page) DO UPDATE SET n = n + 1, last_at = ?5`)
    .bind(day, String(email).toLowerCase(), roleOf(email, owner), key, at).run();
  return true;
}

/* ---------------- AI spend ---------------- */

/* Dollars per million tokens: [input, output, cache write (5 minute), cache read]. claude-api skill table, cached
   2026-11-03. A model not here is priced as Opus 5.5 and the page says the price was a guess. */
export const PRICES = {
  'claude-fable-5-2': [8, 40, 10, 0.2], 'claude-fable-5-1': [10, 50, 12.5, 1], 'claude-fable-5': [10, 50, 12.5, 1],
  'claude-opus-5-5': [4, 20, 5, 0.2], 'claude-opus-5': [5, 25, 6.25, 0.5], 'claude-opus-4-8': [5, 25, 6.25, 0.5],
  'claude-sonnet-5-5': [2, 10, 2.5, 0.1], 'claude-sonnet-5': [2, 10, 2.5, 0.2], 'claude-sonnet-4-6': [3, 15, 3.75, 0.3],
  'claude-haiku-5-5': [0.1, 0.5, 0.125, 0.01], 'claude-haiku-4-5': [1, 5, 1.25, 0.1],
};
const FALLBACK = 'claude-opus-5-5';
export const priceKey = model => {
  const m = String(model || '').replace(/-\d{8}$/, '');
  return PRICES[m] ? m : null;
};
/** Dollars for one answer's usage block. */
export function costOf(model, u = {}) {
  const p = PRICES[priceKey(model) || FALLBACK];
  const n = k => +u[k] || 0;
  return (n('input_tokens') * p[0] + n('output_tokens') * p[1] + n('cache_creation_input_tokens') * p[2] + n('cache_read_input_tokens') * p[3]) / 1e6;
}

/* Shared helpers that only send the request: the feature is whoever called them. */
const HELPERS = new Set([
  'fetch', 'xfetch', 'meteredFetch', 'fetchMetered', 'claude', 'haiku', 'claudeJson', 'callModel', 'model', 'callClaude', 'readStream',
  'post', 'send', 'call', 'request', 'anthropic', 'stream', 'Object', 'Promise', 'new', 'async', 'Array', 'fmtCall',
  'createAssistant', 'step', 'runOnce', 'once', 'retry', 'withRetry', 'tryOnce', 'go', 'run',
]);
/* Plain names for the features whose function name says little. Unknown names are shown as they are. */
export const LABELS = {
  answerWeb: 'Strategist', answerSlack: 'Strategist (Slack)', answer: 'Strategist', ask: 'Strategist', clientAsk: 'Client assistant',
  runIdea: 'Ideas bot', ideaJob: 'Ideas bot', pickLines: 'Ideas bot (line pick)', consolidate: 'Strategist memory',
  replyForStrategist: 'Slack reply check', tagOne: 'Creative tagging', tagAssets: 'Photo library tags', tagPosts: 'Social tags',
  judge: 'Leak finder', judgeLesson: 'Leak finder lessons', review: 'Leak finder review', askRouter: 'Free lookups',
  webNow: 'Right now web check', askChatter: 'Market check', extract: 'Meetings', aiFill: 'Production fill',
  rephrase: 'Social post rewrite', matchAds: 'Strategist ad match', aiAmend: 'Contracts', aiEdit: 'Contracts',
  aiCheck: 'Automations', handleAutomations: 'Automations', judgeBlock: 'Dashboards', nightly: 'Nightly summary',
  reviewTick: 'Monday review', briefNarrative: 'Daily brief', reportNarrative: 'Reports',
};

/** The feature that made this call, from a stack trace string. */
export function featureFrom(stack) {
  for (const line of String(stack || '').split('\n').slice(1)) {
    const m = line.match(/at (?:async )?([A-Za-z_$][\w$]*)(?:\.([A-Za-z_$][\w$]*))? /);
    if (!m) continue;
    const name = m[2] || m[1];
    if (HELPERS.has(name) || /^(?:anonymous|eval|<anonymous>)$/.test(name)) continue;
    return LABELS[name] || name;
  }
  return 'Other';
}

let METER_ENV = null, METER_CTX = null;
let PENDING = [];
/** Point the meter at this request's env and ctx (called at every entry point). With a ctx, each write is handed to
    ctx.waitUntil so it finishes after the answer has gone. */
export function meterAiEnv(env, ctx = null) { METER_ENV = env; METER_CTX = ctx && typeof ctx.waitUntil === 'function' ? ctx : null; }

export async function addSpend(env, { feature, model, usage }, now = new Date()) {
  await ensure(env);
  const u = usage || {}, n = k => Math.round(+u[k] || 0);
  await env.DB.prepare(`INSERT INTO p_ai_spend (day, feature, model, calls, tok_in, tok_out, cache_write, cache_read, usd)
    VALUES (?1, ?2, ?3, 1, ?4, ?5, ?6, ?7, ?8)
    ON CONFLICT(day, feature, model) DO UPDATE SET calls = calls + 1, tok_in = tok_in + ?4, tok_out = tok_out + ?5,
      cache_write = cache_write + ?6, cache_read = cache_read + ?7, usd = usd + ?8`)
    .bind(centralDay(now), String(feature).slice(0, 60), String(model || 'unknown').slice(0, 60),
      n('input_tokens'), n('output_tokens'), n('cache_creation_input_tokens'), n('cache_read_input_tokens'), costOf(model, u)).run();
}

/** Usage from a streamed answer's text (message_start + message_delta events). */
export function usageFromSse(text) {
  let model = null; const u = {};
  for (const line of String(text).split('\n')) {
    if (!line.startsWith('data:')) continue;
    let e; try { e = JSON.parse(line.slice(5)); } catch { continue; }
    if (e.type === 'message_start' && e.message) { model = e.message.model || model; Object.assign(u, e.message.usage || {}); }
    if (e.type === 'message_delta' && e.usage) for (const [k, v] of Object.entries(e.usage)) if (v != null) u[k] = v;
  }
  return { model, usage: u };
}

const isClaudeCall = (input, init) => {
  const url = typeof input === 'string' ? input : input && input.url;
  const method = (init && init.method) || (input && input.method) || 'GET';
  return /^https:\/\/api\.anthropic\.com\/v1\/messages(?:\?|$)/.test(String(url || '')) && String(method).toUpperCase() === 'POST';
};

/** Wrap a fetch so Claude answers are metered. Returns the wrapped fetch; `base` is the real one. */
export function meteredFetch(base, envOf = () => METER_ENV) {
  return async function fetchMetered(input, init) {
    if (!isClaudeCall(input, init)) return base(input, init);
    const feature = featureFrom(new Error().stack);
    let sentModel = null;
    try { sentModel = JSON.parse(typeof init?.body === 'string' ? init.body : '{}').model || null; } catch {}
    const res = await base(input, init);
    const env = envOf();
    if (!env || !env.DB || !res.ok || !res.body) return res;
    const keep = p => {
      PENDING.push(p); p.finally(() => { PENDING = PENDING.filter(x => x !== p); });
      try { if (METER_CTX) METER_CTX.waitUntil(p); } catch {}
      return p;
    };
    const record = (model, usage) => addSpend(env, { feature, model: model || sentModel, usage }).catch(() => {});
    try {
      const type = res.headers.get('content-type') || '';
      if (type.includes('text/event-stream')) {
        const [mine, theirs] = res.body.tee();
        keep((async () => {
          const text = await new Response(mine).text();
          const { model, usage } = usageFromSse(text);
          if (Object.keys(usage).length) await record(model, usage);
        })().catch(() => {}));
        return new Response(theirs, { status: res.status, statusText: res.statusText, headers: res.headers });
      }
      const j = await res.clone().json();
      if (j && j.usage) keep(record(j.model, j.usage));
    } catch { /* the meter never breaks the call */ }
    return res;
  };
}

/** Writes still on their way (a scheduled job can wait on them before it ends). */
export async function flushAiMeter() { const p = PENDING; PENDING = []; await Promise.allSettled(p); }

let installed = false;
/** Wrap this isolate's fetch once. */
export function installAiMeter(g = globalThis) {
  if (installed || typeof g.fetch !== 'function') return;
  installed = true;
  const base = g.fetch.bind(g);
  g.fetch = meteredFetch(base);
}

/* ---------------- the Back office read ---------------- */

export async function usageView(env, now = new Date(), days = 30) {
  await ensure(env);
  const today = centralDay(now), from = dayMinus(today, days - 1), from7 = dayMinus(today, 6);
  const rows = async (sql, ...a) => (await env.DB.prepare(sql).bind(...a).all()).results || [];
  const pages = await rows(`SELECT page, SUM(n) AS opens, COUNT(DISTINCT email) AS people,
      SUM(CASE WHEN day >= ?2 THEN n ELSE 0 END) AS opens7,
      SUM(CASE WHEN role = 'client' THEN n ELSE 0 END) AS client_opens
    FROM p_page_use WHERE day >= ?1 GROUP BY page ORDER BY opens DESC LIMIT 40`, from, from7);
  const people = await rows(`SELECT email, MAX(role) AS role, SUM(n) AS opens, COUNT(DISTINCT day) AS days, MAX(last_at) AS last_at,
      SUM(CASE WHEN day >= ?2 THEN n ELSE 0 END) AS opens7
    FROM p_page_use WHERE day >= ?1 GROUP BY email ORDER BY last_at DESC LIMIT 60`, from, from7);
  const top = await rows(`SELECT email, page, SUM(n) AS n FROM p_page_use WHERE day >= ?1 GROUP BY email, page ORDER BY n DESC`, from);
  const topOf = {};
  for (const r of top) if (!topOf[r.email]) topOf[r.email] = r.page;
  for (const p of people) p.top_page = topOf[p.email] || null;

  const spendRows = await rows(`SELECT feature, model, SUM(calls) AS calls, SUM(usd) AS usd, SUM(tok_in) AS tok_in, SUM(tok_out) AS tok_out,
      SUM(cache_read) AS cache_read, SUM(cache_write) AS cache_write,
      SUM(CASE WHEN day >= ?2 THEN usd ELSE 0 END) AS usd7, SUM(CASE WHEN day = ?3 THEN usd ELSE 0 END) AS usd_today
    FROM p_ai_spend WHERE day >= ?1 GROUP BY feature, model`, from, from7, today);
  const byFeature = new Map();
  for (const r of spendRows) {
    const f = byFeature.get(r.feature) || { feature: r.feature, calls: 0, usd: 0, usd7: 0, usd_today: 0, models: [] };
    f.calls += r.calls; f.usd += r.usd; f.usd7 += r.usd7; f.usd_today += r.usd_today;
    f.models.push({ model: r.model, usd: r.usd, calls: r.calls, guessed: !priceKey(r.model) });
    byFeature.set(r.feature, f);
  }
  const features = [...byFeature.values()].sort((a, b) => b.usd - a.usd);
  for (const f of features) f.models.sort((a, b) => b.usd - a.usd);
  const daily = await rows(`SELECT day, SUM(usd) AS usd, SUM(calls) AS calls FROM p_ai_spend WHERE day >= ?1 GROUP BY day ORDER BY day`, from);
  const total = features.reduce((s, f) => s + f.usd, 0);
  const first = await env.DB.prepare(`SELECT MIN(day) AS d FROM p_ai_spend`).first().catch(() => null);
  const firstSeen = await env.DB.prepare(`SELECT MIN(day) AS d FROM p_page_use`).first().catch(() => null);
  return {
    days, from, today,
    pages, people,
    spend: {
      total, total7: features.reduce((s, f) => s + f.usd7, 0), today: features.reduce((s, f) => s + f.usd_today, 0),
      features, daily, since: first?.d || null,
    },
    since: firstSeen?.d || null,
    recorded: !!(first?.d || firstSeen?.d),
  };
}

/** Clear rows past KEEP_DAYS (nightly). */
export async function pruneUsage(env, now = new Date()) {
  await ensure(env);
  const cut = dayMinus(centralDay(now), KEEP_DAYS);
  await env.DB.prepare(`DELETE FROM p_page_use WHERE day < ?1`).bind(cut).run();
  await env.DB.prepare(`DELETE FROM p_ai_spend WHERE day < ?1`).bind(cut).run();
}
