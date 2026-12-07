import { AI_NAME } from '../../config.js';
/* Agency settings, the pure parts (no DOM, no network; tests/audit-settings.mjs). The page is agency7.js.
   The old app's Agency settings (profit/v5/pages/a-settings) had seven pages; here each one has a v6 home:
     connections  GET /api/integrations (ah): the agency connections, and each brand's, counted per tool
     team         GET /api/team (ah): who can sign in; the owner invites, changes and removes (PUT /api/team)
     clients      GET /api/clients?act=all (ah): client logins by brand; the owner adds one (a sign-in link to copy,
                  never an email from here) and removes one
     ai           GET /api/ask/settings + /api/ask/findings + /api/ask/usage?days=30 (ah): how the AI thinks, what it
                  knows about the agency, what it cost; the owner saves the first two
     sending      GET /api/settings (ah): what the app posts on its own and who may press Send; the owner switches
     ads          How we run ads: the rules are kept per brand, so this tab opens each brand's Goals and ad rules
   Your own alerts are Notifications > Settings; nothing here sends anyone into the old app. */

export const TABS = [
  { id: 'connections', label: 'Connections' },
  { id: 'team', label: 'Team' },
  { id: 'clients', label: 'Client logins' },
  { id: 'ai', label: AI_NAME },
  { id: 'sending', label: 'Sending' },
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
  const rows = ((j && j.clients) || []).map(c => ({ email: c.email, name: c.name || '', brands: (c.brands || []).map(b => b.id || b), lastSeen: String(c.last_seen || c.last_sign_in || '').slice(0, 10), readOnly: !!c.read_only }));
  const list = (brands || []).filter(b => b && !isDemo(b) && b.status !== 'paused' && b.status !== 'archived');
  return list.map(b => ({ id: b.id, name: b.name, slug: b.slug, people: rows.filter(r => r.brands.includes(b.id)).sort((x, y) => x.email.localeCompare(y.email)) }))
    .sort((a, b) => (a.people.length ? 1 : 0) - (b.people.length ? 1 : 0) || String(a.name).localeCompare(String(b.name)))
    .map(r => ({ ...r, people: r.people.map(p => ({ ...p, seen: seenWord(p.lastSeen, today) })) }));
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
/** /api/ask/usage?days=30 -> { answers, cost } or null when it did not answer. */
export function usageModel(j) {
  if (!j || typeof j !== 'object') return null;
  const days = Array.isArray(j.days) ? j.days : Array.isArray(j.byDay) ? j.byDay : [];
  const answers = j.answers != null ? +j.answers : days.reduce((s, d) => s + (+d.answers || +d.n || 0), 0);
  const cost = j.cost != null ? +j.cost : j.usd != null ? +j.usd : days.reduce((s, d) => s + (+d.cost || +d.usd || 0), 0);
  return { answers: isFinite(answers) ? answers : null, cost: isFinite(cost) ? cost : null };
}

/* Sending: what the app posts on its own. key = the /api/settings key, saved one at a time. */
export const SWITCHES = [
  { key: 'morningCard', label: 'Morning message', note: 'One message each morning per brand: yesterday, the month and what to do today.' },
  { key: 'todayPost', label: 'Today\'s calls post', note: 'The ad calls for the day in each brand\'s team channel. Only while the morning message is off.', when: s => s.morningCard === false },
  { key: 'actionRemind', label: 'Task reminders', note: 'A Slack line the morning a task is due.' },
  { key: 'movedPost', label: 'What moved yesterday', note: 'Posted to each brand\'s team channel.' },
];
export const FEATURES = [
  { key: 'creatorProgram', label: 'Creator program', note: 'The Creators pages and their reads.' },
  { key: 'socialPosting', label: 'Social posting', note: 'Posting to a brand\'s social accounts from the app.' },
];
/** The PUT /api/settings body for one change. */
export function settingBody(key, value) {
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
