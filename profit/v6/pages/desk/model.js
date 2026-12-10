/* Agency > Desk: the pure half (no DOM, runs in node; tests/desk.mjs). Every figure comes from an existing read and a
   figure that could not be read is null and prints as a dash. The reads (index.js):
     ah GET /api/morning-report?at=am|pm   clients, flags, the second company, Google status
     ah GET /api/agency/workload           every open Asana task by person (the whole roster, people with none too)
     ah GET /api/mywork/plans              today's Slack check-in: who posted a plan, who is out
     ah GET /api/desk/today                today on the owner's calendar (calls and the three block calendars)
     ah GET /api/backoffice                is the app up, failing jobs, open errors
     ah GET /api/agency/economics          money collected this month (the Ledger) */

export const DASH = '-';
const n = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
export const xx = v => (n(v) == null ? DASH : n(v).toFixed(1) + 'x');
export const money = v => { v = n(v); if (v == null) return DASH; const a = Math.abs(v); return (v < 0 ? '-$' : '$') + (a >= 10000 ? (a / 1000).toFixed(1) + 'K' : Math.round(a).toLocaleString('en-US')); };
export const int = v => (n(v) == null ? DASH : Math.round(n(v)).toLocaleString('en-US'));
export const LUCKY = 'brand_lucky_golf';

/** good at goal, warn under goal (above break-even when there is one), bad under break-even or no web sales, quiet with no goal or no number. */
export function tone(mer, goal, be) {
  mer = n(mer); goal = n(goal); be = n(be);
  if (mer == null || goal == null) return 'quiet';
  if (mer >= goal) return 'good';
  if (be != null && mer < be) return 'bad';
  return 'warn';
}

const hasNumbers = b => (b.cols || []).some(c => c && (n(c.sales) != null || n(c.spend) != null));
const lastSpend = days => { const d = (days || []).slice(-1)[0]; return d ? n(d.spend) : null; };

/** One row per client, the second company included (it is a client of the agency too), by name. A brand with no
    numbers at all (a new client) stays, with its line saying so. */
export function clientRows(report) {
  const rows = ((report && report.brands) || []).map(b => {
    const c = (b.cols || [])[0] || {}, w = (b.cols || [])[1] || {};
    return { id: b.act_id, name: b.name, goal: n(b.goal_mer), be: n(b.break_even), mer: n(c.mer), week: n(w.mer), spend: n(c.spend), sales: n(c.sales),
      tone: hasNumbers(b) ? (n(c.spend) > 0 && n(c.sales) === 0 ? 'bad' : tone(c.mer, b.goal_mer, b.break_even)) : 'quiet',
      days: (b.days14 || []).map(d => ({ date: d.date, mer: n(d.mer), sales: n(d.sales), spend: n(d.spend) })), cols: b.cols || [], top: b.top_ads || [], link: b.link || null,
      empty: !hasNumbers(b), lucky: false };
  });
  const L = report && report.lucky, web = L && L.website;
  if (web && web.cols && web.cols[0]) {
    const c = web.cols[0], w = web.cols[1] || {};
    rows.push({ id: L.act_id || LUCKY, name: L.name || 'Lucky Golf', goal: n(web.goal_mer), be: n(web.break_even), mer: n(c.mer), week: n(w.mer), spend: lastSpend(web.days14), sales: n(c.sales),
      tone: tone(c.mer, web.goal_mer, web.break_even), days: (web.days14 || []).map(d => ({ date: d.date, mer: n(d.mer), sales: n(d.sales), spend: n(d.spend) })),
      cols: web.cols, top: (L.ads && L.ads.top) || [], link: null, empty: false, lucky: true, extra: { ads: L.ads || null, creators: L.creators || null, notConnected: L.not_connected || [] } });
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

/** "6 of 8 at goal yesterday" */
export function clientLine(rows) {
  const judged = rows.filter(r => r.tone !== 'quiet');
  const good = judged.filter(r => r.tone === 'good').length;
  return judged.length ? `${good} of ${judged.length} at goal yesterday` : 'No numbers yet';
}

/** A top ad worth naming: not a bare platform id ("604325751802", "google:(no ad)"). */
export const namedAd = a => !!a && !!a.name && !/^\d+$/.test(a.name) && !/^[a-z]+:/i.test(a.name);

const RANK = { under_break_even: 0, spend_stopped: 1, ad_rejected: 2, no_web_sales: 1 };
/** Flags, the money ones first (break-even, spend stopped, rejected ads), then late launches by count. */
export function flagRows(report) {
  return ((report && report.flags) || []).map(f => {
    const lateN = f.type === 'launch_late' ? n((/^(\d+)/.exec(f.title || '') || [])[1]) : null;
    const lead = f.type === 'launch_late' ? `${f.brand}: ${f.title}` : /^[^:]+:/.test(f.title || '') ? f.title : `${f.brand}: ${f.title}`;
    return { ...f, lead, lucky: f.company === 'lucky', tone: f.type === 'launch_late' ? 'warn' : 'bad', rank: RANK[f.type] ?? 5, lateN };
  }).sort((a, b) => a.rank - b.rank || (b.lateN || 0) - (a.lateN || 0) || a.lead.localeCompare(b.lead));
}

const first = s => String(s || '').trim().split(/\s+/)[0];
/** The people on the team, the ones with no Asana tasks too (a Google Ads or Amazon person has none). */
export function teamRows(workload, plans, econ) {
  const roles = {};
  for (const p of (econ && econ.people) || []) { const m = /\(([^)]+)\)/.exec(p.name || ''); if (m) roles[first(p.name).toLowerCase()] = m[1]; }
  const plan = {};
  for (const p of (plans && plans.people) || []) plan[first(p.name).toLowerCase()] = p;
  return ((workload && workload.people) || []).filter(p => p.key !== 'none' && !p.client).map(p => {
    const k = first(p.name).toLowerCase(), pl = plan[k];
    const open = [...(p.overdue || []), ...Object.values(p.days || {}).flat()];
    const nextDue = Object.entries(p.days || {}).find(([, l]) => l.length);
    const check = !pl ? null : pl.out || pl.state === 'out' ? 'Out today' + (pl.back ? ', back ' + pl.back : '') : pl.state === 'plan' ? 'Posted a plan' : 'No plan posted yet';
    const role = roles[k] || (pl && pl.roles && pl.roles[0] ? pl.roles[0][0].toUpperCase() + pl.roles[0].slice(1) : null);
    return { key: p.key, name: p.name, role, open: n(p.n) || 0, late: n(p.late) || 0, onTime: Math.max(0, (n(p.n) || 0) - (n(p.late) || 0)), tasks: open,
      nextDue: nextDue ? nextDue[0] : null, check, items: (pl && pl.state === 'plan' && pl.items) || [] };
  }).sort((a, b) => b.open - a.open || a.name.localeCompare(b.name));
}

/** What a person row says under the name. */
export function teamSub(p) {
  if (!p.open) return p.role ? `${p.role} · nothing on the task board` : 'Nothing on the task board';
  return `${p.open} open · ${p.late ? p.late + ' late' : 'none late'}`;
}

const googleOk = v => typeof v === 'string' && /^ok\b|^connected\b/i.test(v);
/** Is everything connected: one row each, tone good / warn / bad / quiet (not read). */
export function systemRows({ backoffice, report, plans, day, appName = 'App' } = {}) {
  const rows = [];
  const up = backoffice && backoffice.uptime && backoffice.uptime.last_check;
  rows.push({ key: 'app', label: appName, tone: !backoffice ? 'quiet' : up ? (up.ok ? 'good' : 'bad') : 'quiet', note: up ? (up.ok ? 'Up' : 'Down at the last check') : 'Not read' });
  const failing = backoffice && backoffice.jobs ? (backoffice.jobs.failing || []).length : null;
  rows.push({ key: 'jobs', label: 'Background jobs', tone: failing == null ? 'quiet' : failing ? 'bad' : 'good', note: failing == null ? 'Not read' : failing ? `${failing} failing` : 'All running' });
  const open = backoffice && backoffice.summary ? n(backoffice.summary.open) : null;
  rows.push({ key: 'errors', label: 'Errors people hit', tone: open == null ? 'quiet' : open ? 'warn' : 'good', note: open == null ? 'Not read' : open ? `${open} open` : 'None open' });
  rows.push({ key: 'calendar', label: 'Your calendar', tone: !day ? 'quiet' : (day.errors || []).length ? 'bad' : 'good', note: !day ? 'Not read' : (day.errors || []).length ? 'Could not read' : 'Connected' });
  const g = report && report.google;
  rows.push({ key: 'gtasks', label: 'Google Tasks', tone: !g ? 'quiet' : googleOk(g.list) ? 'good' : 'bad', note: !g ? 'Not read' : googleOk(g.list) ? 'Connected' : 'No access' });
  rows.push({ key: 'glucky', label: 'Google (Lucky)', tone: !g ? 'quiet' : googleOk(g.lucky) ? 'good' : 'bad', note: !g ? 'Not read' : googleOk(g.lucky) ? 'Connected' : 'Sign-in failing' });
  rows.push({ key: 'slack', label: 'Slack check-in', tone: !plans ? 'quiet' : plans.posted ? 'good' : 'warn', note: !plans ? 'Not read' : plans.posted ? 'Posted today' : 'Not posted' });
  return rows;
}

const mins = iso => { const d = new Date(iso); return isNaN(d) ? null : d.getTime(); };
/** Today's calendar rows with past / now / next. Busy blocks and calls only; a free frame (like a call window) is kept but marked. */
export function dayRows(day, now = Date.now()) {
  const ev = ((day && day.events) || []).filter(e => !e.all_day);
  let nextSet = false;
  return ev.map(e => {
    const s = mins(e.start), en = mins(e.end);
    let when = 'later';
    if (en != null && en <= now) when = 'past';
    else if (s != null && s <= now && (en == null || en > now)) when = 'now';
    else if (!nextSet) { when = 'next'; nextSet = true; }
    return { ...e, when };
  });
}
export const allDay = day => ((day && day.events) || []).filter(e => e.all_day);
export const clock = iso => { try { return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }).replace(' AM', 'a').replace(' PM', 'p'); } catch { return ''; } };

/** Money tile: collected this month (the Ledger), the month's estimated team cost. Null when not read. */
export function moneyTile(econ) {
  if (!econ) return null;
  const led = econ.ledger || {};
  return { label: econ.label || '', collected: led.ok ? n(led.revenue) : null, team: n(econ.totals && econ.totals.team_cost), ai: n(econ.totals && econ.totals.ai_cost) };
}
