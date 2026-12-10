/* Agency > Back office: the sample world (?sample=1). Invented errors and checks; &state=empty shows a quiet day,
   &state=off shows the uptime check not switched on. */
const ago = m => new Date(Date.now() - m * 60e3).toISOString();

export function sampleBackoffice(state) {
  const quiet = state === 'empty';
  const checks = quiet || state === 'off' ? null : { at: ago(4), ok: 1, site_ms: 212, api_ms: 338 };
  const errors = quiet ? [] : [
    { fp: 'p1', source: 'page', place: '#/ads/meta', status: null, message: "Cannot read properties of undefined (reading 'spend')", stack: 'TypeError: Cannot read properties of undefined\n    at drawRow (ads/meta.js:212:31)', build: 'a1b2c3d4e5f6',
      first_at: ago(60 * 26), last_at: ago(12), count: 14, people: ['ahsan@example.com', 'william@example.com'], open: true },
    { fp: 's2', source: 'server', place: 'GET /api/morning-report', status: 500, message: 'D1_ERROR: too many SQL variables', stack: null, build: null,
      first_at: ago(60 * 5), last_at: ago(40), count: 3, people: ['owner@example.com'], open: true },
    { fp: 'r3', source: 'profit', place: 'GET /api/season', status: 502, message: 'Triple Whale answered 502', stack: null, build: null,
      first_at: ago(60 * 30), last_at: ago(60 * 20), count: 2, people: [], open: true },
    { fp: 'p4', source: 'page', place: '#/reports/daily', status: null, message: 'Unhandled: Failed to fetch', stack: null, build: 'a1b2c3d4e5f6',
      first_at: ago(60 * 70), last_at: ago(60 * 50), count: 1, people: ['client@example.com'], open: false, fixed_at: ago(60 * 48) },
  ];
  return {
    as_of: new Date().toISOString(),
    errors,
    summary: { open: errors.filter(e => e.open).length, kinds_24h: errors.filter(e => Date.now() - Date.parse(e.last_at) < 864e5).length, people_24h: 3 },
    uptime: {
      set_up: state !== 'off',
      last_check: checks,
      checks_24h: checks ? 142 : 0,
      up_24h: checks ? 1 : null,
      up_7d: checks ? 0.9978 : null,
      site_ms_24h: checks ? 230 : null, api_ms_24h: checks ? 360 : null,
      outages: checks ? [{ from: ago(60 * 24 * 3 + 130), to: ago(60 * 24 * 3 + 108), minutes: 22, why: 'Site answered 522' }] : [],
    },
    releases: sampleReleases(state),
    test_copy: sampleTestCopy(state),
    jobs: sampleJobs(state),
    usage: sampleUsage(state),
    labs: state === 'off' ? {} : { 'new-reports': ['sam@example.com'] },
    audit: sampleAudit(state),
  };
}

function sampleReleases(state) {
  if (state === 'off' || state === 'empty') return { set_up: state !== 'off', roll_back_ready: false, list: [], drift: [] };
  const rel = (target, v, m, msg, kind = 'deploy', extra = {}) => ({ id: `${target}:${v}:${kind}`, at: ago(m), target, version_id: v, commit_sha: v.replace(/\W/g, '').padEnd(12, '0'), message: msg, by_who: 'owner@example.com', kind, live: false, can_roll_back: true, ...extra });
  const list = [
    rel('mobiuslocus-site', 'aa11', 35, 'Back office step 1: errors and uptime', 'deploy', { live: true, can_roll_back: false }),
    rel('mobiuslocus-site', 'bb22', 60 * 5, 'Creative across every ad platform'),
    rel('mobiuslocus-site', 'cc33', 60 * 26, 'Morning report: tasks from both Google accounts'),
    rel('mobius-account-health', 'dd44', 20, 'Hotfix tried from a laptop', 'hand', { live: true, can_roll_back: false, by_who: null, commit_sha: null }),
    rel('mobius-account-health', 'ee55', 36, 'Back office step 1: errors and uptime'),
    rel('mobius-profit', 'ff66', 36, 'Back office step 1: errors and uptime', 'deploy', { live: true, can_roll_back: false }),
  ];
  return { set_up: true, roll_back_ready: true, list, drift: [{ target: 'mobius-account-health', version_id: 'dd44', main: 'ee55' }], last_live_check: ago(20) };
}

export function sampleWrite(name, body) {
  if (name === 'backoffice.fixed') return { ok: true, fixed_at: body.undo ? null : new Date().toISOString() };
  if (name === 'backoffice.rollback') return { ok: true, started: true };
  if (name === 'backoffice.labs') return { ok: true };
  return { error: 'Not in the sample.' };
}

function sampleTestCopy(state) {
  if (state === 'off') return { here: false, url: 'https://dev.example.com/', last: null, targets: [], previews: [] };
  if (state === 'held') return { here: true, url: 'https://dev.example.com/', held: [
    { at: ago(3), verb: 'POST', host: 'slack.com', path: '/api/chat.postMessage', why: 'sends a message or payment' },
    { at: ago(9), verb: 'POST', host: 'graph.facebook.com', path: '/v23.0/123', why: 'changes something outside' },
  ] };
  return { here: false, url: 'https://dev.example.com/', last: { target: 'mobiuslocus-site-staging', at: ago(34), message: 'Back office step 2' },
    targets: [], previews: [{ pr: 602, at: ago(12), message: 'Back office step 3: test copy and previews', url: 'https://pr-602.example.com/', targets: ['a', 'b', 'c', 'd'] }] };
}

function sampleJobs(state) {
  if (state === 'off') return { recorded: false, timers: [], jobs: [], late: [], failing: [] };
  const t = (tick, label, m, late = false) => ({ tick, label, last_at: ago(m), mins: m, late, ok: true, error: null });
  const j = (name, m, streak = 0, err = null) => ({ name, tick: 'hourly', last_at: ago(m), last_ok: streak ? 0 : 1, last_error: err, fail_streak: streak, ok_at: streak ? ago(m + 60 * streak) : ago(m), failing: streak >= 3 });
  const jobs = state === 'empty' ? [j('briefs', 14), j('sync', 14), j('reports', 14)]
    : [j('shopDaily', 14, 4, 'Shopify answered 429'), j('trybe', 14, 1, 'Discord answered 500'), j('briefs', 14), j('sync', 14), j('reports', 14)];
  const failing = jobs.filter(x => x.failing).map(x => x.name);
  return { recorded: true, timers: [t('five', 'Every 5 minutes', 2), t('hourly', 'Every hour', 14), t('nightly', 'Nightly (03:30 UTC)', 60 * 9)], jobs, late: [], failing };
}

function sampleUsage(state) {
  if (state === 'off') return { recorded: false, days: 30, pages: [], people: [], spend: { total: 0, total7: 0, today: 0, features: [], daily: [], since: null }, since: null };
  const pages = [
    { page: 'home', opens: 412, people: 9, opens7: 96, client_opens: 120 },
    { page: 'ads/meta', opens: 230, people: 5, opens7: 61, client_opens: 12 },
    { page: 'creative/index', opens: 118, people: 6, opens7: 30, client_opens: 40 },
    { page: 'calendar', opens: 41, people: 4, opens7: 3, client_opens: 9 },
  ];
  const people = [
    { email: 'pat@example.com', role: 'owner', opens: 380, days: 28, last_at: ago(4), opens7: 90, top_page: 'ads/meta' },
    { email: 'sam@example.com', role: 'team', opens: 210, days: 21, last_at: ago(60), opens7: 44, top_page: 'creative/index' },
    { email: 'jo@example.com', role: 'client', opens: 64, days: 11, last_at: ago(60 * 26), opens7: 12, top_page: 'home' },
    { email: 'lee@example.com', role: 'client', opens: 7, days: 2, last_at: ago(60 * 24 * 12), opens7: 0, top_page: 'home' },
  ];
  const f = (feature, usd, calls, usd7, model) => ({ feature, usd, calls, usd7, usd_today: usd7 / 7, models: [{ model, usd, calls, guessed: false }] });
  const features = [f('Strategist', 41.2, 212, 11.4, 'claude-opus-5-5'), f('Ideas bot', 9.8, 61, 2.1, 'claude-opus-5-5'),
    f('Creative tagging', 1.9, 1200, 0.4, 'claude-haiku-4-5'), f('Free lookups', 0.12, 340, 0.03, 'claude-haiku-5-5')];
  return { recorded: true, days: 30, from: '', today: '', pages, people, since: '2026-11-11',
    spend: { total: 53.02, total7: 13.93, today: 1.99, features, daily: [], since: '2026-11-11' } };
}

function sampleAudit(state) {
  if (state === 'off' || state === 'empty') return { rows: [], people: [], more: null };
  const r = (id, m, who, method, path, body, act = null, source = 'engine') => ({ id, at: ago(m), who, source, method, path, act, status: 200, body });
  const rows = [
    r(9, 6, 'pat@example.com', 'POST', '/api/meta/write', '{"act":"brand_demo","kind":"budget","object":"Prospecting","amount":120}', 'brand_demo'),
    r(8, 40, 'sam@example.com', 'PUT', '/api/accounts/brand_demo', '{"target_cpa":42,"name":"Demo Golf"}', 'brand_demo', 'profit'),
    r(7, 95, 'jo@example.com', 'POST', '/api/requests', '{"act":"brand_demo","kind":"request","title":"New photos for the sale"}', 'brand_demo'),
    r(6, 60 * 5, 'pat@example.com', 'PUT', '/api/settings', '{"morningDm":"on","token":"(hidden)"}'),
    r(5, 60 * 26, 'admin key', 'POST', '/api/calendar/event', '{"act":"brand_demo","name":"Holiday sale","start":"2026-12-18"}', 'brand_demo'),
  ];
  return { rows, people: [{ who: 'pat@example.com', n: 14, last_at: ago(6) }, { who: 'sam@example.com', n: 6, last_at: ago(40) }, { who: 'jo@example.com', n: 2, last_at: ago(95) }], more: null };
}
