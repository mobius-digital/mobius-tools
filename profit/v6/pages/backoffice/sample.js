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
  };
}

export function sampleWrite(name, body) {
  if (name === 'backoffice.fixed') return { ok: true, fixed_at: body.undo ? null : new Date().toISOString() };
  return { error: 'Not in the sample.' };
}
