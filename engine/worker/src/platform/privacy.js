/* The privacy line (Cole, v6 answer 14): brand data is shared with everyone on the brand (agency, team, client), but
   the agency's own business is agency only. Four classes, each with the lowest audience that may have it:
     pay             team pay, hours cost, people cost          owner
     fees_margin     the agency's fees, retainer, billing, margin owner
     internal_notes  notes the team writes for itself           owner and team
     creator_rates   what a creator is paid per video, payouts  owner and team
   Notes and creator rates are things the team writes and uses, so they stay with the team; making either owner only
   is one word (its audience) and the tests cover both.

   It is pure (no imports, no database, no env): the engine (platform/access.js, the forward path) and both old
   brandguard.js copies import this file, so every door draws the same line. It runs on the server only: a client
   or teammate session never receives what its audience may not have.

   Two kinds of entry, because names like `margin`, `cost` and `rate` are also brand data a client must keep
   (product margin, cost rules, open rate): unambiguous keys are removed anywhere in an answer; the ambiguous ones
   are named by path on one route only. */

export const AUDIENCES = ['client', 'team', 'owner'];
const RANK = { client: 0, team: 1, owner: 2 };

export const PRIVATE = Object.freeze({
  pay: {
    audience: 'owner',
    /* not `pay` or `rating`: a sign-and-pay step and product ratings are brand data */
    keys: ['team_cost', 'people_cost', 'per_hour', 'hourly_rate', 'hour_cost', 'hours_cost', 'pay_rate', 'salary', 'wage', 'wages',
      'agencyPeople', 'agency_people', 'team_pay', 'team_rating', 'team_ratings'],
    routes: [{ route: '/api/agency/workload', paths: ['people.*.cost', 'people.*.hours_cost'] }],
  },
  fees_margin: {
    audience: 'owner',
    keys: ['retainer', 'retainer_usd', 'retainer_monthly', 'agency_fee', 'agency_fees', 'billing', 'billing_day', 'billing_cycle_anchor',
      'mrr', 'agency_margin', 'agency_revenue', 'ledger_income', 'agencyLedgerMap', 'agency_ledger', 'stripe_price', 'stripe_subscription'],
    routes: [{ route: '/api/agency/economics', paths: ['rows.*.revenue', 'rows.*.margin', 'totals.revenue', 'totals.margin'] }],
  },
  internal_notes: {
    audience: 'team',
    keys: ['notes_internal', 'internal_notes', 'internal_note', 'team_notes', 'team_note'],
    routes: [{ route: '/api/season/war', paths: ['war.notes'] }],
  },
  creator_rates: {
    audience: 'team',
    keys: ['payouts_owed', 'payout_rate', 'creator_rate', 'creator_rates', 'rate_per_video', 'per_video_rate', 'creator_pay'],
    routes: [],
  },
});

/** Who is asking: 'owner', 'team' or 'client'. Anyone else (nobody, a shared link, a public report) is a client.
 *  Takes an engine caller ({kind}), an old worker role string, or nothing. */
export function audienceOf(caller) {
  const k = typeof caller === 'string' ? caller : caller && (caller.kind || caller.role);
  return k === 'owner' ? 'owner' : k === 'team' ? 'team' : 'client';
}

/** The classes this audience may not have. */
export function hiddenFor(audience) {
  const r = RANK[audience] ?? 0;
  return Object.keys(PRIVATE).filter(c => r < RANK[PRIVATE[c].audience]);
}

const keysFor = audience => {
  const s = new Set();
  for (const c of hiddenFor(audience)) for (const k of PRIVATE[c].keys) s.add(k);
  return s;
};
/* '/pw/api/x', '/ah/api/x' and '/api/x' are one route. */
const routeOf = p => String(p || '').split('?')[0].replace(/^\/(ah|pw)(?=\/api\/)/, '');

function dropKeys(v, keys) {
  if (Array.isArray(v)) return v.map(x => dropKeys(x, keys));
  if (!v || typeof v !== 'object') return v;
  const o = {};
  for (const [k, x] of Object.entries(v)) if (!keys.has(k)) o[k] = dropKeys(x, keys);
  return o;
}
function dropPath(v, parts) {
  if (!v || typeof v !== 'object' || !parts.length) return;
  const [head, ...rest] = parts;
  const kids = head === '*' ? (Array.isArray(v) ? v : Object.values(v)) : [v[head]];
  if (!rest.length) { if (head === '*') return; if (Object.prototype.hasOwnProperty.call(v, head)) delete v[head]; return; }
  for (const kid of kids) dropPath(kid, rest);
}

/** The answer without what this audience may not have. The owner gets it as it is; nothing is changed in place. */
export function redact(value, audience, { route = null } = {}) {
  const a = AUDIENCES.includes(audience) ? audience : 'client';
  if (a === 'owner' || value == null || typeof value !== 'object') return value;
  const out = dropKeys(value, keysFor(a));
  const r = routeOf(route);
  if (r) for (const c of hiddenFor(a)) for (const e of PRIVATE[c].routes) if (e.route === r) for (const p of e.paths) dropPath(out, p.split('.'));
  return out;
}

/** A tool's answer for the AI (text that may be JSON): the JSON is held to the line, anything else is left as it is.
 *  The Strategist's tools read tables and routes, so a teammate's or client's question never hands the model what
 *  their audience may not have. */
export function redactText(text, audience) {
  if (audience === 'owner' || typeof text !== 'string' || !/^\s*[[{]/.test(text)) return text;
  let v;
  try { v = JSON.parse(text); } catch { return text; }
  return JSON.stringify(redact(v, audience));
}
/** The audience of an AI question: a client's login, the owner (or the admin token), else a teammate.
 *  A Slack question carries a Slack user id, not an email: the owner's own Slack id is the owner, anyone asking in a
 *  client's channel (`clientChannel`, the brand's client channel, Slack Connect included) is a client, and anyone
 *  else in Slack is a teammate. Unknown is never the owner on Slack. */
export function askAudience(ctx, ownerEmail, { ownerSlack = null, clientChannel = false } = {}) {
  if (ctx && ctx.client) return 'client';
  const who = String((ctx && ctx.who) || '').trim().toLowerCase();
  if (/@/.test(who)) return who === String(ownerEmail || '').trim().toLowerCase() ? 'owner' : 'team';
  const slackUser = ctx && ctx.ev && ctx.ev.user ? String(ctx.ev.user) : null;
  if ((ctx && ctx.surface === 'slack') || slackUser) {
    if (clientChannel) return 'client';
    return ownerSlack && slackUser === ownerSlack ? 'owner' : 'team';
  }
  return 'owner';   // no person at all (the admin token, the app's own runs)
}

/** True when a query names a field this audience may not have (an alias like `SELECT retainer AS r` would get past
 *  the key check on the answer, so the query itself is checked). Word match, any case. */
export function mentionsPrivate(text, audience) {
  if (audience === 'owner' || typeof text !== 'string') return false;
  const keys = [...keysFor(AUDIENCES.includes(audience) ? audience : 'client')];
  if (!keys.length) return false;
  /* a word edge that treats _ as a letter, so `retainer` is found in "retainer AS r" but not in "retainers_seen" */
  const words = keys.map(k => k.replace(/[^A-Za-z0-9_]/g, '')).join('|');
  return new RegExp('(^|[^A-Za-z0-9_])(' + words + ')(?![A-Za-z0-9_])', 'i').test(text);
}

/** Could this JSON text hold anything this audience may not have? A plain text scan for the quoted key names (and a
 *  route with path rules), so the guard parses and rewrites only the answers that need it: most answers hold none of
 *  these names and pass through as they came. */
export function mayHold(text, audience, route = null) {
  if (audience === 'owner' || typeof text !== 'string') return false;
  if (hasRouteRule(route)) return true;
  for (const k of keysFor(AUDIENCES.includes(audience) ? audience : 'client')) if (text.includes(`"${k}"`)) return true;
  return false;
}

/** True when a route has a path entry of its own (the forward path redacts these even for a team caller). */
export function hasRouteRule(route) {
  const r = routeOf(route);
  return Object.values(PRIVATE).some(c => c.routes.some(e => e.route === r));
}
