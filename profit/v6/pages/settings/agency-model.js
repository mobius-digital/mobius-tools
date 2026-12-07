import { AI_NAME, APP_SENDER_ID } from '../../config.js';
/* Agency settings, the pure parts (no DOM, no network; tests/audit-settings.mjs). The page is agency7.js.
   The old app's Agency settings (profit/v5/pages/a-settings) had seven pages; here each one has a v6 home:
     connections  GET /api/integrations (ah): the agency connections, and each brand's, counted per tool
     team         GET /api/team (ah): who can sign in; the owner invites, changes and removes (PUT /api/team)
     clients      GET /api/clients?act=all (ah): client logins by brand; the owner adds one (a sign-in link to copy,
                  never an email from here) and removes one
     ai           GET /api/ask/settings + /api/ask/findings + /api/ask/usage?days=30 (ah): how the AI thinks, what it
                  knows about the agency, what it cost; the owner saves the first two
     sending      GET /api/settings (ah): what the app posts on its own, who each kind of message comes from (senders),
                  the quiet jobs and who may press Send; the owner switches
     messages     GET /api/messages/catalog (ah, owner only): every message the app sends, read only
     ads          How we run ads: the rules are kept per brand, so this tab opens each brand's Goals and ad rules
   Your own alerts are Notifications > Settings; nothing here sends anyone into the old app. */

export const TABS = [
  { id: 'connections', label: 'Connections' },
  { id: 'team', label: 'Team' },
  { id: 'clients', label: 'Client logins' },
  { id: 'ai', label: AI_NAME },
  { id: 'sending', label: 'Sending' },
  { id: 'messages', label: 'Messages' },
  { id: 'ads', label: 'How we run ads' },
];
export const tabFor = id => (TABS.some(t => t.id === id) ? id : TABS[0].id);

const RANK = { bad: 0, warn: 1, off: 2, ok: 3 };
const WORK = g => (g === 'Work' ? 'Production tools' : g || 'Other');

/** /api/integrations -> { asOf, agency (worst first), tools (one row per tool across brands), broken, brands }. */
export function connectionsModel(j) {
  const brands = (j && j.brands) || [];
  const per = new Map();
  for (const b of brands) for (const i of b.items || []) {
    const t = per.get(i.key) || { key: i.key, name: i.name || i.key, group: WORK(i.group), ok: 0, missing: [] };
    if (i.state === 'ok') t.ok++; else t.missing.push(b.name || b.id);
    per.set(i.key, t);
  }
  const agency = ((j && j.agency) || []).map(a => ({ key: a.key, name: a.name || a.key, group: WORK(a.group), state: RANK[a.state] != null ? a.state : 'off', note: a.note || '', fix: a.fix || '', usedBy: a.used_by || '' }))
    .sort((a, b) => RANK[a.state] - RANK[b.state] || a.name.localeCompare(b.name));
  const tools = [...per.values()].map(t => ({ ...t, of: brands.length })).sort((a, b) => (a.ok / (a.of || 1)) - (b.ok / (b.of || 1)) || a.name.localeCompare(b.name));
  return { asOf: (j && j.as_of) || null, agency, tools, brands: brands.length, broken: agency.filter(a => a.state === 'bad' || a.state === 'warn').length };
}
export const STATE_WORD = { ok: 'Working', warn: 'Needs a look', bad: 'Broken', off: 'Not connected' };
/** A connection's fix, as the page shows it (no how-to paragraphs on pages, walk Dec 6): nothing while it works; one
    short sentence stays inline ("To fix: ..."); anything longer or in numbered steps folds behind a closed disclosure,
    "How to set it up" while not connected, "How to fix it" otherwise, one step per line.
    -> null | { inline: string } | { label, steps: [string] } */
export function fixFold(x) {
  const fix = String((x && x.fix) || '').trim();
  if (!fix || !x || x.state === 'ok') return null;
  const numbered = /(^|\s)1\)\s/.test(fix) && /\s2\)\s/.test(fix);
  if (!numbered && fix.length <= 120) return { inline: fix };
  const steps = numbered ? fix.split(/\s*(?:^|\s)\d+\)\s+/).map(s => s.trim()).filter(Boolean) : [fix];
  return { label: x.state === 'off' ? 'How to set it up' : 'How to fix it', steps };
}
/** One plain line for a tool across brands. */
export function toolLine(t) {
  if (!t.of) return 'No brand uses it yet.';
  if (t.ok === t.of) return 'Connected on every brand.';
  const names = t.missing.slice(0, 4).join(', ') + (t.missing.length > 4 ? ' and ' + (t.missing.length - 4) + ' more' : '');
  return t.ok + ' of ' + t.of + ' brands. Not on ' + names + '.';
}

/** /api/team -> the people who can sign in (removed ones apart), owner first, then by email. */
export function teamModel(j) {
  const owner = String((j && j.owner) || '').toLowerCase();
  const all = ((j && j.members) || []).map(m => ({ email: String(m.email || '').toLowerCase(), viewer: m.role === 'viewer', guest: !!m.guest, brands: Array.isArray(m.brands) ? m.brands : [], removed: !!m.removed, owner: String(m.email || '').toLowerCase() === owner }));
  const live = all.filter(m => !m.removed).sort((a, b) => (b.owner ? 1 : 0) - (a.owner ? 1 : 0) || a.email.localeCompare(b.email));
  return { domain: (j && j.domain) || '', owner, you: String((j && j.you) || '').toLowerCase(), live, removed: all.filter(m => m.removed), canEdit: !!(j && j.can_set_brands) };
}
/** What one person may do, in words. */
export const accessWord = m => (m.owner ? 'Owner' : m.viewer ? 'Can look, cannot change' : 'Can change things');
/** Which brands, in words. brands: session brands [{ id, name }]. */
export function brandsWord(m, brands = []) {
  if (m.owner || !m.brands.length) return 'Every brand';
  const names = m.brands.map(id => (brands.find(b => b.id === id) || {}).name || id);
  return names.length > 3 ? names.slice(0, 3).join(', ') + ' and ' + (names.length - 3) + ' more' : names.join(', ');
}
/** The PUT /api/team body for an invite or a change; null with a reason when it cannot go. */
export function teamBody({ email, viewer = false, brands = null, domain = '' } = {}) {
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return { error: 'That does not look like an email address.' };
  const onDomain = domain && e.endsWith('@' + String(domain).toLowerCase());
  if (!onDomain && Array.isArray(brands) && !brands.length) return { error: 'Pick the brands this person may see.' };
  const body = { email: e, role: viewer ? 'viewer' : 'admin' };
  if (Array.isArray(brands)) body.brands = brands.slice();
  return { body };
}

/* demo and sample brands never count as clients (audit 12-06: Harborline Supply counted in "13 clients") */
export const isDemo = b => /^demo_/.test(String(b && b.id || '')) || /harborline/i.test(String(b && b.name || ''));
/** /api/clients?act=all -> one row per running brand with its logins; brands: session brands (paused and demo left out). */
export function clientLoginsModel(j, brands = [], today = '') {
  const rows = ((j && j.clients) || []).map(c => ({ email: c.email, name: c.name || '', brands: (c.brands || []).map(b => b.id || b), lastSeen: chicagoDay(c.last_seen || c.last_sign_in), readOnly: !!c.read_only }));
  const list = (brands || []).filter(b => b && !isDemo(b) && b.status !== 'paused' && b.status !== 'archived');
  return list.map(b => ({ id: b.id, name: b.name, slug: b.slug, people: rows.filter(r => r.brands.includes(b.id)).sort((x, y) => x.email.localeCompare(y.email)) }))
    .sort((a, b) => (a.people.length ? 1 : 0) - (b.people.length ? 1 : 0) || String(a.name).localeCompare(String(b.name)))
    .map(r => ({ ...r, people: r.people.map(p => ({ ...p, seen: seenWord(p.lastSeen, today) })) }));
}
const CHI = typeof Intl !== 'undefined' ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }) : null;
/** A stamp -> its day in Chicago ('YYYY-MM-DD'). A D1 time with no zone ('2026-12-07 01:00:00') is UTC; a bare day stays.
    (Review of #547: cutting the UTC stamp to its date made a 9pm Chicago sign-in read as tomorrow.) */
export function chicagoDay(stamp) {
  const s = String(stamp || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d\d-\d\d$/.test(s)) return s;
  const iso = /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(s) ? s.replace(' ', 'T') + 'Z' : s;
  const t = Date.parse(iso);
  if (!isFinite(t) || !CHI) return s.slice(0, 10);
  return CHI.format(new Date(t));
}
export function seenWord(day, today) {
  if (!day) return 'Never signed in';
  if (!today) return 'Last in ' + day;
  const d = Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(day + 'T12:00:00Z')) / 864e5);
  return d <= 0 ? 'Signed in today' : d === 1 ? 'Signed in yesterday' : 'Signed in ' + d + ' days ago';
}
/** The POST /api/clients/invite body: one login, its brands, never an email sent from here (send: false). */
export function inviteBody({ email, name = '', brands = [] } = {}) {
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return { error: 'That does not look like an email address.' };
  if (!brands.length) return { error: 'Pick at least one brand.' };
  return { body: { emails: [e], name: String(name || '').trim(), brands: brands.slice(), send: false } };
}

/* The AI: the three ways it can think (the worker's STRAT_PRESETS keys) */
export const MODELS = [
  { id: 'quick', label: 'Quick', note: 'Short answers, cheapest.' },
  { id: 'smart', label: 'Smart', note: 'The everyday choice.' },
  { id: 'deep', label: 'Deep', note: 'Reads more, takes longer, costs the most.' },
];
/** /api/ask/usage?days=30 -> { answers, cost, days: [{ day, answers, cost }] } or null when it did not answer. */
export function usageModel(j) {
  if (!j || typeof j !== 'object') return null;
  const days = Array.isArray(j.by_day) ? j.by_day : Array.isArray(j.days) ? j.days : Array.isArray(j.byDay) ? j.byDay : [];
  const answers = j.answers != null ? +j.answers : days.reduce((s, d) => s + (+d.answers || +d.n || 0), 0);
  const cost = j.cost != null ? +j.cost : j.usd != null ? +j.usd : days.reduce((s, d) => s + (+d.cost || +d.usd || 0), 0);
  const byDay = days.map(d => ({ day: String(d.day || d.date || ''), answers: +d.answers || +d.n || 0, cost: +d.cost || +d.usd || 0 })).filter(d => d.day);
  return { answers: isFinite(answers) ? answers : null, cost: isFinite(cost) ? cost : null, days: byDay };
}

/* Sending: what the app posts on its own. key = the /api/settings key, saved one at a time. */
export const SWITCHES = [
  { key: 'morningCard', label: 'Morning message', note: 'One message each morning per brand: yesterday, the month and what to do today.' },
  { key: 'todayPost', label: 'Today\'s calls post', note: 'The ad calls for the day in each brand\'s team channel. Only while the morning message is off.', when: s => s.morningCard === false, job: 'todayPost' },
  { key: 'actionRemind', label: 'Task reminders', note: 'A Slack line the morning a task is due.', job: 'taskReminders' },
  { key: 'movedPost', label: 'What moved yesterday', note: 'Posted to each brand\'s team channel.' },
];
export const FEATURES = [
  { key: 'creatorProgram', label: 'Creator program', note: 'The Creators pages and their reads.' },
  { key: 'socialPosting', label: 'Social posting', note: 'Posting to a brand\'s social accounts from the app.' },
];
/* Who each kind of message comes from (account-health sender.js; v5 a-settings/_senders.js). GET /api/settings answers
   senders: { all, kinds, resolved: { kind: { who, label, locked, why, email } }, mailbox }; saved whole as { all, kinds }. */
export const SENDER_VALUES = [APP_SENDER_ID, 'cole'];
/** -> rows [{ kind, label, who, locked, why, noApp }], empty when the worker sends no senders. */
export function senderRows(senders) {
  const r = senders && senders.resolved;
  if (!r || typeof r !== 'object') return [];
  const kinds = (senders.kinds && typeof senders.kinds === 'object') ? senders.kinds : {};
  return Object.entries(r).map(([kind, x]) => {
    const locked = !!x.locked, noApp = !!(x.email && !senders.mailbox);
    let who = locked ? APP_SENDER_ID : (SENDER_VALUES.includes(kinds[kind]) ? kinds[kind] : SENDER_VALUES.includes(senders.all) ? senders.all : x.who || x.def || APP_SENDER_ID);
    if (noApp && who === APP_SENDER_ID) who = 'cole';
    return { kind, label: x.label || kind, who, locked, noApp, why: x.why || (noApp ? 'Email from the app is not set up yet, so these still come from the owner.' : '') };
  });
}
/** The senders value after one row changes (locked rows never change). */
export function senderBody(senders, kind, who) {
  const s = senders || {};
  const kinds = {};
  for (const [k, v] of Object.entries(s.kinds || {})) if (SENDER_VALUES.includes(v)) kinds[k] = v;
  const lockedRow = s.resolved && s.resolved[kind] && s.resolved[kind].locked;
  if (!lockedRow && SENDER_VALUES.includes(who)) kinds[kind] = who;
  return { all: SENDER_VALUES.includes(s.all) ? s.all : null, kinds };
}
/** GET /api/settings jobs -> [{ id, name, on, note }] (on = the job's own quiet switch; off = quiet). */
export function jobRows(s) {
  const jobs = s && Array.isArray(s.jobs) ? s.jobs : [];
  return jobs.filter(j => j && j.id).map(j => {
    const sw = !!(j.switch_on ?? j.on);
    /* on but not posting: say why; off but still posting: say why */
    return { id: j.id, name: j.name || j.id, on: sw, note: [j.was, sw && j.on === false ? j.off_reason : '', !sw ? j.still_posts : ''].filter(Boolean).join(' ') };
  });
}
/** As v5 (sending.js drawReal): Task reminders and Today's calls are quiet jobs now. While the job is off the old switch does
    nothing, so it is not drawn as one. No jobs list from the server = the old switches stay. */
export function quietOff(s, jobId) {
  if (!jobId || !s || !Array.isArray(s.jobs)) return false;
  return s.jobs.some(j => j && j.id === jobId && !(j.switch_on ?? j.on));
}
/** /api/brands -> the brands that can be paused (never a demo brand). */
export function pauseRows(j) {
  return ((j && j.brands) || []).filter(b => b && !isDemo(b) && b.status !== 'demo' && b.status !== 'archived')
    .map(b => ({ id: b.id, name: b.name || b.id, paused: b.status === 'paused' })).sort((a, b) => String(a.name).localeCompare(String(b.name)));
}
/** /api/messages/catalog -> [{ group, rows: [{ name, who, when, from, status }] }]; status in words. */
export const STATUS_WORD = { keep: 'Keep', move: 'Moving', 'off after Dec 2': 'Turned off', parked: 'Parked' };
export function catalogGroups(j) {
  const entries = (j && Array.isArray(j.entries)) ? j.entries : [];
  const order = (j && Array.isArray(j.groups)) ? j.groups : [...new Set(entries.map(e => e.group))];
  return order.map(g => ({ group: g, rows: entries.filter(e => e.group === g).map(e => ({ id: e.id, name: e.name || e.id, who: e.who || '', when: e.when || '',
    from: e.fromLabel || (e.from === 'cole' ? 'The owner' : ''), status: STATUS_WORD[e.status] || '' })) })).filter(x => x.rows.length);
}
/** The PUT /api/settings body for one change. */
export function settingBody(key, value) {
  if (key === 'senders') return value && typeof value === 'object' ? { senders: { all: SENDER_VALUES.includes(value.all) ? value.all : null, kinds: { ...(value.kinds || {}) } } } : null;
  if (/^job:/.test(key)) return { jobs: { [key.slice(4)]: !!value } };
  if (FEATURES.some(f => f.key === key)) return { features: { [key]: !!value } };
  if (key === 'morningHour') { const n = +value; return Number.isInteger(n) && n >= 0 && n <= 23 ? { morningHour: n } : null; }
  if (key === 'slackSendWho') return { slackSendWho: value === 'anyone' ? 'anyone' : 'owner' };
  if (key === 'briefClientStyle') return { briefClientStyle: value === 'full' ? 'full' : 'short' };
  if (SWITCHES.some(s => s.key === key)) return { [key]: !!value };
  return null;
}
export const hourWord = h => { const n = +h; if (!Number.isInteger(n)) return 'Not set'; const ap = n < 12 ? 'AM' : 'PM'; const x = n % 12 || 12; return x + ':00 ' + ap + ' Central'; };

/** How we run ads: the agency standard each brand falls back to (worker brand.js TEST_KEYS), in sentences. */
export function ruleLines(std) {
  const s = std || {};
  return [
    'Wait until an ad has spent ' + s.cr_judge_x + 'x its goal and run ' + s.cr_min_days + ' days.',
    'Scale when it has ' + s.cr_scale_buys + ' or more results at goal.',
    'Cut after ' + s.cr_cut_zero_x + 'x goal with no result, or ' + s.cr_cut_spend_x + 'x goal at over ' + s.cr_cut_cpa_x + 'x the goal cost. Never while ROAS beats goal ROAS.',
    'Judge on the last ' + s.judge_days + ' days.',
  ];
}
