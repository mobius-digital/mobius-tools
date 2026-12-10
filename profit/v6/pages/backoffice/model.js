/* Agency > Back office, the pure parts (no DOM; tests/backoffice-v7.mjs). The worker is account-health backoffice.js. */
import { APP_NAME } from '../../config.js';

export const SOURCE_WORDS = { page: 'App screen', server: 'Engine (account health)', profit: 'Engine (profit)' };
export const FILTERS = [{ id: 'open', label: 'Open' }, { id: 'fixed', label: 'Fixed' }, { id: 'all', label: 'All' }];

/** 0.9987 -> "99.9%"; a whole 1 -> "100%"; null -> "No checks yet". */
export function pct(v) {
  if (v == null || !isFinite(v)) return 'No checks yet';
  if (v >= 0.99995) return '100%';
  return (Math.floor(v * 1000) / 10).toFixed(1) + '%';
}

/** Minutes as plain words: 45 -> "45 min", 130 -> "2 hr 10 min". */
export function minutes(m) {
  if (m == null || !isFinite(m)) return '';
  m = Math.max(0, Math.round(m));
  if (m < 60) return m + ' min';
  const hr = Math.floor(m / 60), r = m % 60;
  return hr + ' hr' + (r ? ' ' + r + ' min' : '');
}

/** Is the app up right now, in one word, from the uptime block: 'up' | 'down' | 'quiet' (no check for a while) | 'off'. */
export function nowState(up, now = Date.now()) {
  if (!up || !up.set_up) return 'off';
  const last = up.last_check;
  if (!last) return 'quiet';
  if (now - Date.parse(last.at) > 30 * 60e3) return 'quiet';
  return last.ok ? 'up' : 'down';
}

/** The page's one answer line. */
export function answerLine(d, now = Date.now(), app = APP_NAME) {
  if (!d) return '';
  const st = nowState(d.uptime, now);
  const open = (d.summary && d.summary.open) || 0;
  const first = st === 'up' ? app + ' is up' : st === 'down' ? app + ' is down right now' : st === 'quiet' ? 'No uptime check has come in for over 30 minutes' : 'The uptime check is not switched on yet';
  const second = open === 0 ? 'nothing is breaking' : open === 1 ? '1 error is open' : open + ' errors are open';
  const drift = (d.releases && d.releases.drift) || [];
  const third = drift.length ? ' ' + (drift.length === 1 ? targetWords(drift[0].target) + ' is' : drift.length + ' parts are') + ' running code that did not ship from main.' : '';
  const jb = d.jobs || {};
  const late = (jb.late || []).length, bad = (jb.failing || []).length;
  const fourth = late ? ' ' + (late === 1 ? 'A timer is' : late + ' timers are') + ' late.' : bad ? ' ' + (bad === 1 ? '1 job keeps' : bad + ' jobs keep') + ' failing.' : '';
  return first + ', and ' + second + '.' + third + fourth;
}

/** The error rows for a filter, open first then newest. */
export function errorRows(errors, filter = 'open') {
  const list = (errors || []).filter(e => (filter === 'open' ? e.open : filter === 'fixed' ? !e.open : true));
  return list.slice().sort((a, b) => (b.open - a.open) || String(b.last_at).localeCompare(String(a.last_at)));
}

/** "3 people" / "1 person" / "No one signed in". */
export function peopleWords(people) {
  const n = (people || []).length;
  return n === 0 ? 'No one signed in' : n === 1 ? '1 person' : n + ' people';
}

/** Where it happened, in words: '#/ads/meta' -> 'Ads > Meta'; 'GET /api/x' stays as it is. */
export function placeWords(place) {
  const p = String(place || '');
  if (!p.startsWith('#/')) return p || 'Unknown';
  const parts = p.slice(2).split(/[/?]/).filter(Boolean).slice(0, 2);
  if (!parts.length) return 'Home';
  return parts.map(x => x.replace(/-/g, ' ').replace(/^\w/, c => c.toUpperCase())).join(' > ');
}

/** One outage in words: "Dec 9, 2:10 AM, 20 min: site 502" (or "down now for 12 min"). */
export function outageWords(o, fmt) {
  const when = fmt ? fmt(o.from) : o.from;
  return o.to ? `${when}, ${minutes(o.minutes)}: ${o.why}` : `Down now for ${minutes(o.minutes)} (since ${when}): ${o.why}`;
}

/** Plain names for the parts of the app the deploys ship. Anything else shows its worker name. */
/* two workers carry the product name in theirs; built from parts so the name stays typed in config.js only */
const W = APP_NAME.toLowerCase();
export const TARGET_WORDS = {
  'mobiuslocus-site': 'The app screens',
  'mobius-account-health': 'The engine (account health)',
  'mobius-profit': 'The engine (profit)',
  [W + '-engine']: 'The engine (reads)',
  [W + '-track']: 'Visit tracking',
  'mobius-supply': 'Stock (Supply)',
  'mobius-slack': 'Slack router',
  'mobius-ledger': 'Ledger',
};
export function targetWords(t) { return TARGET_WORDS[t] || t; }

/** Releases grouped by part, the app parts first, newest first inside each, at most `per` each. */
export function releaseGroups(list, per = 6) {
  const by = new Map();
  for (const r of list || []) { if (!by.has(r.target)) by.set(r.target, []); by.get(r.target).push(r); }
  const order = Object.keys(TARGET_WORDS);
  const rank = t => { const i = order.indexOf(t); return i < 0 ? order.length : i; };
  return [...by.entries()]
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]))
    .map(([target, rows]) => ({ target, name: targetWords(target), rows: rows.slice().sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, per) }));
}

/** What a release row says about where it came from. */
export function kindWords(r) {
  if (r.kind === 'hand') return 'Deployed by hand';
  if (r.kind === 'rollback') return 'Rolled back' + (r.by_who ? ' by ' + r.by_who : '');
  return 'From main' + (r.by_who ? ', merged by ' + r.by_who : '');
}

/** The releases card's answer line. */
export function releasesAnswer(rel) {
  if (!rel || !rel.set_up) return 'Releases are not being recorded yet.';
  const drift = rel.drift || [];
  if (drift.length) return drift.map(x => targetWords(x.target)).join(', ') + (drift.length === 1 ? ' is' : ' are') + ' running code that did not ship from main. Roll back to the last main release, or merge the change and let it ship.';
  if (!(rel.list || []).length) return 'No release recorded yet. The next merge to main shows up here.';
  return 'Everything live shipped from main. Roll back puts an earlier release back in about a minute.';
}

/** The Test copy card's answer line. On production: is the test copy current, and which PRs have a preview. On the test
    copy itself: what it held back from going out. */
export function testCopyAnswer(tc, fmt = x => x) {
  if (!tc) return 'The test copy is not set up yet.';
  if (tc.here) {
    const n = (tc.held || []).length;
    return n ? `This is the test copy. It held ${n} call${n === 1 ? '' : 's'} that would have left it; none went out.`
      : 'This is the test copy. Nothing has tried to leave it yet.';
  }
  if (!tc.last) return 'Nothing has shipped to the test copy yet. It ships on the next merge to main once the Cloudflare key is in GitHub.';
  const p = (tc.previews || []).length;
  return `The test copy runs main as of ${fmt(tc.last.at)}.` + (p ? ` ${p} pull request${p === 1 ? ' has' : 's have'} a preview of its own.` : ' No open pull request has a preview.');
}

/** One held call in words: "POST slack.com /api/chat.postMessage: sends a message or payment". */
export function heldWords(c) {
  return `${c.verb || 'POST'} ${c.host || ''}${c.path || ''}: ${c.why || 'held'}`;
}

/** The Jobs card's answer line. */
export function jobsAnswer(jb) {
  if (!jb || jb.error || !jb.recorded) return 'Scheduled jobs are not recorded yet. They start the next time the timers run after this ships.';
  const late = jb.timers.filter(t => t.late), bad = jb.jobs.filter(j => j.failing);
  if (late.length) return late.map(t => t.label).join(' and ') + (late.length === 1 ? ' has' : ' have') + ' not run on time. Briefs, syncs and posts behind ' + (late.length === 1 ? 'it' : 'them') + ' are waiting.';
  if (bad.length) return (bad.length === 1 ? bad[0].name + ' has' : bad.length + ' jobs have') + ` failed ${bad.length === 1 ? bad[0].fail_streak + ' runs' : '3 or more runs'} in a row. You get a Slack message when one starts failing and when it works again.`;
  return `Every timer is on time and all ${jb.jobs.length} jobs worked on their last run.`;
}

/** One timer in words: "Every hour: ran 12 minutes ago, took 48 s". */
export function timerWords(t, fmt = x => x) {
  if (!t.last_at) return t.label + ': has not run since this was switched on';
  return `${t.label}: ran ${fmt(t.last_at)}` + (t.late ? ', late' : '') + (t.ok === false ? `, failed: ${t.error || 'no message'}` : '');
}

/** One job in words: "brief: failed its last 4 runs: Triple Whale answered 502". */
export function jobWords(j, fmt = x => x) {
  if (j.fail_streak > 0) return `${j.name}: failed its last ${j.fail_streak} run${j.fail_streak === 1 ? '' : 's'}${j.last_error ? ': ' + j.last_error : ''}` + (j.ok_at ? ` (last worked ${fmt(j.ok_at)})` : '');
  return `${j.name}: worked ${fmt(j.last_at)}`;
}

/* ---------------- usage and AI spend (step 5) ---------------- */

/** Dollars the way the cards show them: "$0.42", "$12.30", "$1,204". */
export function usd(n) {
  const v = +n || 0;
  if (v >= 1000) return '$' + Math.round(v).toLocaleString('en-US');
  return '$' + v.toFixed(2);
}

/** A page key in words: "ads/meta" -> "Ads > Meta", "home" -> "Home". */
export function pageWords(key) {
  return String(key || 'home').split('/').filter(x => x && x !== 'index').map(p => p.replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase())).join(' > ') || 'Home';
}

/** The Usage card's answer line. */
export function usageAnswer(u, app = APP_NAME) {
  if (!u || u.error || !u.recorded || !(u.pages || []).length) return 'Page use is not recorded yet. It starts counting as people open pages after this ships.';
  const top = u.pages[0], people = u.people.length, clients = u.people.filter(p => p.role === 'client').length;
  const quiet = u.people.filter(p => p.role === 'client' && !p.opens7).length;
  return `${pageWords(top.page)} is the most used page (${top.opens} opens by ${top.people} ${top.people === 1 ? 'person' : 'people'} in ${u.days} days). `
    + `${people} ${people === 1 ? 'person has' : 'people have'} used ${app}` + (clients ? `, ${clients} of them client logins` : '') + '.'
    + (quiet ? ` ${quiet} client login${quiet === 1 ? ' has' : 's have'} not opened anything this week.` : '');
}

/** One person in words: "jo@example.com (client): 42 opens on 9 days, mostly Home, last 2 h ago". */
export function personWords(p, fmt = x => x) {
  return `${p.email} (${p.role}): ${p.opens} open${p.opens === 1 ? '' : 's'} on ${p.days} day${p.days === 1 ? '' : 's'}`
    + (p.top_page ? `, mostly ${pageWords(p.top_page)}` : '') + (p.last_at ? `, last ${fmt(p.last_at)}` : '');
}

/** The AI spend card's answer line. */
export function spendAnswer(s) {
  if (!s || s.error || !s.since) return 'The Claude bill is not recorded yet. Every call is counted from the moment this ships.';
  const f = s.features || [];
  const top = f[0];
  return `Claude cost ${usd(s.total7)} in the last 7 days and ${usd(s.today)} today.`
    + (top && s.total > 0 ? ` ${top.feature} is the biggest part: ${usd(top.usd)} of ${usd(s.total)} since ${s.since}.` : '');
}

/** One feature in words: "Strategist: $41.20 in 30 days, 212 calls, mostly Opus 5.5 ($38.10)". */
export function featureWords(f) {
  const m = (f.models || [])[0];
  return `${f.feature}: ${usd(f.usd)}, ${f.calls} call${f.calls === 1 ? '' : 's'}` + (f.usd7 ? ` (${usd(f.usd7)} this week)` : '')
    + (m ? `, mostly ${m.model}${m.guessed ? ' (priced as Opus 5.5)' : ''}` : '');
}

/* ---------------- labs and the audit log (step 6) ---------------- */

/** Every lab to show: the ones marked in the menu (lines) plus any saved with people but no line yet.
    [{ id, lines: ['Label', ...], people: [emails] }], marked ones first, then by name. */
export function labRows(saved, lines) {
  const by = new Map();
  for (const l of lines || []) { const r = by.get(l.id) || { id: l.id, lines: [], people: [] }; r.lines.push(l.label); by.set(l.id, r); }
  for (const [id, people] of Object.entries(saved || {})) { const r = by.get(id) || { id, lines: [], people: [] }; r.people = (people || []).slice(); by.set(id, r); }
  return [...by.values()].sort((a, b) => (b.lines.length > 0) - (a.lines.length > 0) || a.id.localeCompare(b.id));
}

/** The Labs card's answer line. */
export function labsAnswer(rows) {
  if (!(rows || []).length) return 'No screen is behind a lab right now. Mark a menu line with lab: \'<name>\' and it shows only to you and the people you pick here.';
  const live = rows.filter(r => r.lines.length), n = live.length;
  const people = new Set(rows.flatMap(r => r.people)).size;
  return (n ? `${n} unfinished ${n === 1 ? 'screen is' : 'screens are'} behind a lab` : 'No menu line uses these labs yet')
    + (people ? `, open to ${people} ${people === 1 ? 'person' : 'people'} besides you.` : ', seen only by you.');
}

/** A typed email list (commas, spaces or semicolons) -> the addresses, lower case, no repeats, bad ones dropped. */
export function emailsFrom(text) {
  return [...new Set(String(text || '').split(/[\s,;]+/).map(e => e.trim().toLowerCase()).filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)))];
}

/** "PUT /api/accounts/brand_x" -> "Brand settings"; unknown routes read as the route itself, without /api/. */
const PLACE_WORDS = [
  [/^\/api\/meta\/(write|undo)/, 'Meta ad change'], [/^\/api\/google\/write/, 'Google Ads change'], [/^\/api\/klaviyo\/write/, 'Klaviyo change'],
  [/^\/api\/accounts\//, 'Brand settings'], [/^\/api\/(plan|goals)/, 'Goals and plan'], [/^\/api\/settings/, 'Agency settings'],
  [/^\/api\/calendar/, 'Calendar'], [/^\/api\/clients/, 'Client logins'], [/^\/api\/studio/, 'Studio'], [/^\/api\/launch/, 'Launch to Meta'],
  [/^\/api\/requests/, 'Requests'], [/^\/api\/alerts/, 'Alerts'], [/^\/api\/backoffice\/labs/, 'Labs'], [/^\/api\/backoffice/, 'Back office'],
  [/^\/api\/brand-links/, 'Integrations'], [/^\/api\/brands/, 'Brands'], [/^\/api\/supply\//, 'Stock'], [/^\/api\/season/, 'Season'],
  [/^\/api\/production/, 'Production'], [/^\/api\/dashboards?/, 'Dashboards'], [/^\/api\/me\//, 'Own settings'],
];
export function changePlace(path) {
  const p = String(path || '');
  for (const [re, w] of PLACE_WORDS) if (re.test(p)) return w;
  return p.replace(/^\/api\//, '') || 'Unknown';
}

/** The body summary in a line: '{"act":"x","budget":50}' -> 'act: x, budget: 50' (cut at 140). */
export function bodyWords(body) {
  let v; try { v = JSON.parse(body); } catch { v = body; }
  let out;
  if (v && typeof v === 'object' && !Array.isArray(v)) out = Object.entries(v).map(([k, x]) => k + ': ' + (x && typeof x === 'object' ? JSON.stringify(x) : String(x))).join(', ');
  else out = v == null || v === '' ? '' : typeof v === 'string' ? v : JSON.stringify(v);
  return out.length > 140 ? out.slice(0, 139) + '…' : out;
}

/** The audit card's answer line. */
export function auditAnswer(a) {
  if (!a || a.error) return 'The change log did not answer.';
  const rows = a.rows || [], people = a.people || [];
  if (!rows.length) return 'Nothing changed yet. From now on every change anyone makes, from any screen, lands here with who and when.';
  const top = people[0];
  return `${people.length} ${people.length === 1 ? 'person' : 'people'} changed things in the last 30 days` + (top ? `, most of all ${top.who || 'unknown'} (${top.n}).` : '.');
}
