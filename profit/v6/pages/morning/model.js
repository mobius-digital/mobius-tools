/* Morning report: the pure half (no DOM, runs in node). The worker answers GET /api/morning-report in one shape
   (account-health morningreport.js); this file only words and orders it. Nothing here works a number out of raw rows:
   every figure comes from the worker, and a figure the worker could not read is null and prints as a dash. */

const DASHES = new RegExp('\\s*[' + String.fromCharCode(8211, 8212) + ']\\s*', 'g');
export const DASH = '-';   // a value that could not be read

const n = v => (v == null || !isFinite(+v) ? null : +v);
export const money = v => { v = n(v); if (v == null) return DASH; const a = Math.abs(v); const s = a >= 100000 ? Math.round(a / 1000) + 'K' : a >= 10000 ? (a / 1000).toFixed(1) + 'K' : Math.round(a).toLocaleString('en-US'); return (v < 0 ? '-$' : '$') + s; };
export const short$ = v => { v = n(v); if (v == null) return DASH; const a = Math.abs(v); return (v < 0 ? '-$' : '$') + (a >= 1000 ? (a / 1000).toFixed(a >= 10000 ? 0 : 1) + 'K' : Math.round(a)); };
export const xx = v => (n(v) == null ? DASH : n(v).toFixed(2) + 'x');
export const pct = (v, d = 1) => (n(v) == null ? DASH : (n(v) * 100).toFixed(d) + '%');
export const cents = v => (n(v) == null ? DASH : '$' + n(v).toFixed(2));
export const int = v => (n(v) == null ? DASH : Math.round(n(v)).toLocaleString('en-US'));
export const plural = (k, word) => (k === 1 ? word.replace(/s$/, '') : word);

/** The short column word on a card: Yesterday, Today, Week, Last week, the month's short name, Last month. */
export function colWord(c) {
  if (!c) return '';
  if (c.live) return 'Today';
  if (/^this week$/i.test(c.title)) return 'Week';
  if (/^last month$/i.test(c.title)) return 'Last month';
  const m = /^([A-Z][a-z]+)$/.exec(c.title || '');
  if (m && m[1].length > 3 && !/^Yesterday$/.test(m[1])) return m[1].slice(0, 3);
  return c.title || '';
}

/** At goal, under goal, under break-even, no web sales, or no goal: the state a brand card leads with (yesterday). */
export function stateOf(b) {
  const c = (b && b.cols && b.cols[0]) || {};
  if (n(c.spend) > 0 && n(c.sales) === 0) return { tone: 'bad', word: 'No web sales' };
  const m = n(c.mer), g = n(b && b.goal_mer), be = n(b && b.break_even);
  if (m == null) return { tone: 'quiet', word: 'No numbers yet' };
  if (g == null) return { tone: 'quiet', word: 'No goal set' };
  if (be != null && m < be) return { tone: 'bad', word: 'Under break-even' };
  if (m < g) return { tone: 'bad', word: 'Under goal' };
  return { tone: 'good', word: 'At goal' };
}
/** A brand with no store sales and no ad spend in any column or day has nothing to show: its card is left out. */
export const hasNumbers = b => (b && b.cols || []).some(c => c && (n(c.sales) != null || n(c.spend) != null)) || (b && b.days14 || []).some(x => x && (n(x.sales) != null || n(x.spend) != null));
export const atGoal = (v, g) => (n(v) == null || n(g) == null ? null : n(v) >= n(g));

/** The Mobius top line: "5 of 7 brands at goal. Ice & Gold under goal, VetriPaws had no web sales." */
export function mobiusLine(brands, live) {
  const rows = (brands || []).map(b => ({ b, s: stateOf(b) }));
  const judged = rows.filter(r => r.s.tone !== 'quiet');
  if (!rows.length) return { lead: 'No brands to read yet.', rest: '' };
  const good = judged.filter(r => r.s.tone === 'good').length;
  const bad = judged.filter(r => r.s.tone === 'bad');
  const lead = `${good} of ${judged.length} ${plural(judged.length, 'brands')} at goal${live ? ' so far' : ''}.`;
  const rest = bad.map(r => r.s.word === 'No web sales' ? `${r.b.name} had no web sales` : `${r.b.name} ${r.s.word.toLowerCase()}`);
  return { lead, rest: rest.length ? rest.join(', ') + '.' : '' };
}

/** The second company's top line, from the connected channels only (never a total across channels). */
export function luckyLine(lucky, live) {
  const w = lucky && lucky.website;
  if (!w || !w.cols || !w.cols[0]) return { parts: [], tail: 'Website numbers are not in yet.' };
  const c = w.cols[0];
  const parts = [{ t: 'Website ' }, { b: money(c.sales) }, { t: ' at ' }, { b: xx(c.mer) }, { t: ' store MER' + (live ? ' so far' : '') }];
  if (n(w.goal_mer) != null && n(c.mer) != null) parts.push({ t: n(c.mer) >= n(w.goal_mer) ? `, at the ${xx(w.goal_mer)} goal.` : `, under the ${xx(w.goal_mer)} goal.` });
  else parts.push({ t: '.' });
  return { parts, tail: '' };
}

/** How many flags are still open (not taken and not handed off), by company. */
export function openCounts(flags) {
  const open = (flags || []).filter(f => !f.state);
  return { all: open.length, mobius: open.filter(f => f.company === 'mobius').length, lucky: open.filter(f => f.company === 'lucky').length };
}

/* The default plain ask by flag type, used when the worker sent none (the worker owns the words). */
export const ASKS = Object.freeze({
  over_budget: 'Find which campaign is over and bring spend back to budget, or tell me why it should stay.',
  under_break_even: 'Find why (start with the likely why line) and tell me the fix.',
  client_unanswered: 'Reply to the client today.',
  no_web_sales: 'Check checkout and tracking.',
  spend_stopped: 'Find why spend stopped and get it running, or tell me why it should stay off.',
  ad_rejected: 'Fix or replace the rejected ad.',
  tracking_gap: 'Find where tracking dropped and fix it.',
  launch_late: 'Get the launch live today or tell me the new date.',
  factory_quiet: 'Get an answer from the factory today and tell me where the order stands.',
  buy_box: 'Find why we lost the buy box and get it back.',
  bad_review: 'Reply to the review and tell me what went wrong.',
  post_missed: 'Get the post up today or tell me the new date.',
  refunds_jump: 'Find what is driving refunds and tell me the fix.',
  cash_floor: 'Tell me which bills can wait and what money is coming in.',
});
export const askOf = f => (f && (f.ask || ASKS[f.type])) || 'Look into this and tell me what you find.';

/** The day a due pick means, from today (Central, YYYY-MM-DD). Friday and Monday are the next ones after today. */
export function dueDate(today, pick) {
  const d = new Date(today + 'T12:00:00Z');
  const add = k => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
  if (pick === 'Today') return today;
  if (pick === 'Tomorrow') return add(1);
  const want = pick === 'Friday' ? 5 : pick === 'Monday' ? 1 : null;
  if (want == null) return add(1);
  let k = (want - d.getUTCDay() + 7) % 7; if (k === 0) k = 7;
  return add(k);
}
export const dayWords = ymd => { try { return new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }); } catch { return ymd; } };

/** The exact message the person gets: the flag, its facts, the likely why, the ask, the due day and the link. */
export function messageOf(f, { person, ask, due }) {
  const lines = [`${person ? person.split(' ')[0] + ', ' : ''}${f.brand ? f.brand + ': ' : ''}${f.title}.`];
  if (f.facts) lines.push(f.facts.replace(/\.$/, '') + '.');
  if (f.why) lines.push(f.why.replace(/\.$/, '') + '.');
  lines.push('Ask: ' + String(ask || askOf(f)).trim().replace(/\.?$/, '.'));
  if (due) lines.push('Due ' + dayWords(due) + '.');
  if (f.link) lines.push(f.link);
  return lines.join('\n').replace(DASHES, ', ');
}

/** Who the hand off reaches and how: a Google task in their own list, a Slack DM plus a task, or a message to copy. */
export function routeOf(f, p) {
  if (!p) return null;
  if (f.company === 'lucky') return p.lucky_email ? { via: 'google', words: `${p.name} gets it in their Google Tasks, due that day.` } : { via: 'message', words: `${p.name} has no company Google account, so you send this yourself and mark it done.` };
  return p.slack !== false ? { via: 'slack', words: `${p.name} gets a task and a Slack DM. You get "check: ${p.name}" on The List that day.` } : { via: 'message', words: `${p.name} is not on Slack, so you send this yourself.` };
}
/** The people a flag can go to: Mobius flags to the Mobius team, the second company's flags to its people (both = either). */
export const peopleFor = (f, people) => (people || []).filter(p => p.company === 'both' || p.company === f.company);

/** What a flag's state reads as on its row. */
export function stateWords(s) {
  if (!s) return '';
  if (s.kind === 'mine') return 'On The List.';
  const due = s.due ? ', due ' + new Date(s.due + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '';
  if (s.status === 'done') return `Done by ${s.person}.`;
  const how = s.via === 'google' ? ' In their Google Tasks.' : s.via === 'slack' ? ' Slack DM sent.' : ' Send it yourself.';
  return `Handed to ${s.person}${due}.${how}`;
}


/* ---------- the parts that open (2026-12-08) ---------- */
const PLATFORM = { meta: 'Meta', google: 'Google', tiktok: 'TikTok', amazon: 'Amazon', pinterest: 'Pinterest', snapchat: 'Snapchat' };
/** A platform id from Triple Whale's ad rows, in words. */
export const platformWord = p => PLATFORM[String(p || '').toLowerCase()] || (p ? String(p).charAt(0).toUpperCase() + String(p).slice(1) : 'Ad');
/** The production card a launch row opens: Creative > Production with that card open (board7.js ?card=). */
export const cardHref = (slug, id) => `#/brand/${encodeURIComponent(slug)}/creative/production?card=${encodeURIComponent(id)}`;
/** A call's level in words. */
export const levelWord = l => ({ campaign: 'Campaign', adset: 'Ad set', ad: 'Ad' })[l] || '';
/** Meta's delivery status in words. */
export function statusWord(s) {
  const e = String(s || '').toUpperCase();
  return { ACTIVE: 'On', PAUSED: 'Off', CAMPAIGN_PAUSED: 'Off with its campaign', ADSET_PAUSED: 'Off with its ad set', WITH_ISSUES: 'On, with issues', DISAPPROVED: 'Rejected', PENDING_REVIEW: 'In review', IN_PROCESS: 'In review' }[e]
    || (e ? e.charAt(0) + e.slice(1).toLowerCase().replace(/_/g, ' ') : 'Not known');
}
/** The bar chart's scale (2026-12-09: the top was clipped): a round top a step above the tallest bar or the goal, and
    its ticks. fmt 'x' = MER, '$' = money. -> { top, ticks } */
export function niceScale(vals, goal, fmt = 'x') {
  const hi = Math.max(0, goal || 0, ...vals.filter(v => v != null && isFinite(v)));
  if (fmt === 'x') {
    const step = hi > 8 ? 4 : hi > 4 ? 2 : hi > 2 ? 1 : 0.5;
    const top = Math.max(step, Math.ceil((hi * 1.08) / step) * step);
    const ticks = []; for (let t = 0; t <= top + 1e-9; t += step) ticks.push(+t.toFixed(2));
    return { top, ticks: ticks.length > 6 ? ticks.filter((_, i) => i % 2 === 0 || i === ticks.length - 1) : ticks };
  }
  const raw = Math.max(1, hi * 1.08) / 3, mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
  const top = Math.max(step, Math.ceil((hi * 1.08) / step) * step);
  const ticks = []; for (let t = 0; t <= top + 1e-9; t += step) ticks.push(t);
  return { top, ticks };
}
