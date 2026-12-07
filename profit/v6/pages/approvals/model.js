/* Approvals: the pure parts (no DOM, no network), so tests/approvals.mjs runs them in node.
   What waits for a yes across every brand, one row each, grouped by brand, oldest first:
     messages     daily updates (briefs) and weekly or monthly reports drafted and not sent. Waiting = status draft
                  or error, the same rule as the bell (v5 bell.js waitingFrom) and v5 Agency > To send.
     held         client messages held for a read (notices with held_until): Answer opens Notifications on that row
     suggestions  ad suggestion rows not decided, one row per brand (the bell's own filter: Meta only, no launch rows)
     creative     cards in Review that wait on the team, and cards Ready to load, one row per brand
     asks         client requests that sit with the team, one row
   The rules a send follows (v5 a-to-send/_send.js): a report sends only once How we read it is approved; a brand
   with no client channel can only post in its team channel; a held draft asks twice. */

import { BUILT } from '../../router.js';
import { can } from '../../session.js';

export const EMPTY_TEXT = 'Nothing waiting to send';
export const EMPTY_NOTE = 'Every daily update and report is sent or marked Do not send.';

/** The waiting rule, one place (the bell and v5 To send use the same): a draft, or a send that failed. */
export const isWaiting = r => !!r && (r.status === 'draft' || r.status === 'error');

/* ---------- who may open and who may act ---------- */
/** Team and owner only: a client login or "See as client" never opens it. */
export const canOpen = s => !!s && !s.asClient && (s.role === 'owner' || s.role === 'team');
/** The one role check for Send, Edit and Do not send (v5 production/_act.js canWrite): no client, no "See as
    client", no read only viewer. */
export function canAct(s) {
  return canOpen(s) && can(s);
}

/* ---------- dates ---------- */
const d0 = s => new Date(String(s).slice(0, 10) + 'T12:00:00Z');
const addDays = (s, n) => { const d = d0(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const shortDay = s => (s ? MON[+String(s).slice(5, 7) - 1] + ' ' + (+String(s).slice(8, 10)) : '');
/** 'Nov 23 to 29', 'Nov 30 to Dec 6' */
export function span(a, b) {
  if (!a) return '';
  if (!b || b === a) return shortDay(a);
  return String(a).slice(5, 7) === String(b).slice(5, 7) ? shortDay(a) + ' to ' + (+String(b).slice(8, 10)) : shortDay(a) + ' to ' + shortDay(b);
}
export const daysBetween = (a, b) => Math.round((d0(b) - d0(a)) / 864e5);
/** Whole days a row has waited (0 = drafted today). */
export const ageDays = (since, today) => (since ? Math.max(0, daysBetween(String(since).slice(0, 10), today)) : null);
export const ageText = n => (n == null ? '' : n <= 0 ? 'today' : n === 1 ? '1 day' : n + ' days');

/* ---------- one waiting message ---------- */
export const TYPE = { daily: 'Daily update', weekly: 'Weekly report', monthly: 'Monthly report' };
export const typeOf = i => (i.kind === 'brief' ? 'daily' : i.period === 'monthly' ? 'monthly' : 'weekly');
export const titleOf = i => (i.kind === 'brief' ? 'Daily update, ' + shortDay(i.day) : TYPE[typeOf(i)] + ', ' + span(i.day, i.end));
/** The words in a sheet title: 'daily update for Nov 30', 'weekly report, Nov 23 to 29' (v5 _send.js nameOf). */
export const nameOf = i => (i.kind === 'brief' ? 'daily update for ' + shortDay(i.day) : (i.period === 'monthly' ? 'monthly report, ' : 'weekly report, ') + span(i.day, i.end));
export const keyOf = i => (i.kind === 'brief' ? 'brief|' + i.act_id + '|' + i.day : 'report|' + i.act_id + '|' + i.period + '|' + i.day);

/** True when a report may be offered Send: its read is approved (v5 _send.js readApproved). */
export const readApproved = read => !!read && read.status === 'approved' && !!String(read.read_text || '').trim();

/* drafts whose numbers look incomplete (/api/draft-holds): key -> reason */
const holdKey = (kind, act, period, day) => kind + '|' + act + '|' + (kind === 'brief' ? 'daily' : period) + '|' + day;
export const holdsMap = list => new Map(((list && list.holds) || []).map(x => [holdKey(x.kind, x.act_id, x.period, x.start), x.reason]));
export const holdOf = (holds, i) => (holds && holds.get(holdKey(i.kind, i.act_id, i.period, i.day))) || null;

/** The client channel of a brand, from the raw /api/brands record (v5 _send.js channelOf): { known, has, id }.
    known is false when the record does not say (the server then decides, and Send is offered). */
export function channelOf(actId, rawBrands, sampleChannels) {
  if (sampleChannels && actId in sampleChannels) { const ch = sampleChannels[actId]; return { known: true, has: !!ch, id: ch || null }; }
  const b = (rawBrands || []).find(x => x && (x.id === actId || x.act_id === actId));
  if (!b || !('client_channel' in b)) return { known: false, has: true, id: null };
  return { known: true, has: !!b.client_channel, id: b.client_channel || null };
}

/** A preview line as a person reads it: Slack markup out (audit 12-06: ":wave:" and "*" showed as typed). */
export function plainPreview(s) {
  return String(s || '')
    .replace(/<([^|>]+)\|([^>]+)>/g, '$2').replace(/<(https?:[^>]+)>/g, '$1').replace(/<[@#!][^>]*>/g, '')
    .replace(/:[a-z0-9_+-]+:/gi, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/(^|\s)[*_~]+(?=\S)|(?<=\S)[*_~]+(?=\s|$|[.,!?:;])/g, '$1').replace(/\s+/g, ' ').trim();
}
const first = s => plainPreview(s).slice(0, 140);
/** The waiting messages from the two lists (v5 a-to-send load): skipped rows dropped, reports carry their read
    status when the list has it (read: null when the server is older and did not say). */
export function sendItems({ briefs, reports, holds, rawBrands, sampleChannels, posted } = {}) {
  const hm = holds instanceof Map ? holds : holdsMap(holds);
  const items = [
    ...((briefs && briefs.rows) || []).map(x => ({ kind: 'brief', act_id: x.act_id, brand: x.account_name, day: x.date, status: x.status, drafted_at: addDays(x.date, 1), sent_at: x.posted_at || null, preview: first(x.text).replace(/^team brief:\s*/i, '') })),
    ...((reports && reports.rows) || []).map(x => ({ kind: 'report', act_id: x.act_id, brand: x.account_name, day: x.period_start, end: x.period_end, period: x.period, status: x.status, drafted_at: x.generated_at, sent_at: x.sent_at || null,
      read: 'read_status' in x ? { status: x.read_status || 'none', read_text: x.read_status === 'approved' ? 'approved' : '' } : null })),
  ].filter(i => isWaiting(i));
  for (const i of items) {
    i.key = keyOf(i);
    i.hold = holdOf(hm, i);
    const ch = channelOf(i.act_id, rawBrands, sampleChannels);
    i.none = ch.known && !ch.has;
    i.channel = ch.id;
    /* posted in the team channel from this page: the server leaves it waiting (v5 teamOnly), so the row stays */
    i.posted = !!(posted && posted.has(i.key));
  }
  return items;
}
/* ---------- old news (audit 12-06: Send all held Nov 27 and 28 dailies on Dec 6, and Sep 28 weekly reports) ---------- */
/** A daily update is old once its day is more than 2 days back (yesterday's goes out today; the day before is late
    but fair); a weekly report once its week ended more than 14 days ago; a monthly one 21 days after its month.
    The server refuses the same (profit/worker/src/sendgate.js, tests check the numbers match). */
export const OLD_AFTER = { brief: 2, weekly: 14, monthly: 21 };
/** The one date a row's age counts from: a daily's day, a report's last day (its week's Sunday or its month's end). */
export function ageFrom(i) {
  if (!i) return null;
  if (i.kind === 'brief') return i.day ? String(i.day).slice(0, 10) : null;
  if (i.end) return String(i.end).slice(0, 10);
  if (!i.day) return null;
  const d = new Date(String(i.day).slice(0, 10) + 'T12:00:00Z');
  if (i.period === 'monthly') d.setUTCMonth(d.getUTCMonth() + 1, 0); else d.setUTCDate(d.getUTCDate() + 6);
  return d.toISOString().slice(0, 10);
}
export function staleDays(i, today) {
  if (!i || !today) return null;
  const at = ageFrom(i);
  if (!at) return null;
  const n = daysBetween(at, today);
  const lim = i.kind === 'brief' ? OLD_AFTER.brief : i.period === 'monthly' ? OLD_AFTER.monthly : OLD_AFTER.weekly;
  return n > lim ? n : null;
}
/** The v7 card a message row sits in: 'old' (past its date, or a brand with sends off: never in Send all), 'read' (a
    report with no approved read), 'check' (held numbers, no client channel, posted to the team) or 'ready'. */
export function laneOf(i) {
  if (i.stale || i.sendsOff) return 'old';
  if (i.kind === 'report' && !readApproved(i.read)) return 'read';
  if (i.hold || i.none || i.posted || i.status === 'error') return 'check';
  return 'ready';
}
/** What Send all sends: the ready rows only, never one that needs a second look. */
export const batchOf = items => items.filter(i => laneOf(i) === 'ready');
/** Do not send is offered on a brief draft or failed send, and on a report draft when the server can skip one. */
export const canSkip = (i, canSkipReports = true) => (i.kind === 'brief' ? isWaiting(i) : i.status === 'draft' && canSkipReports !== false);

/** The one status a message row shows (v5 a-to-send statusOf). -> { tone, text } */
export const POSTED_LINE = 'Posted to the team channel. Use Do not send to clear it.';
export function statusOf(i) {
  if (i.sendsOff) return { tone: 'quiet', text: 'We do not send for this brand' };
  if (i.stale) return { tone: 'quiet', text: 'Past its date' };
  if (i.posted) return { tone: 'quiet', text: 'Posted to the team channel' };
  if (i.status === 'error') return { tone: 'bad', text: 'Send failed' };
  if (i.kind === 'report' && !readApproved(i.read)) return { tone: 'warn', text: i.read && i.read.status === 'drafted' ? 'Summary needs approval' : 'Needs a summary' };
  if (i.hold) return { tone: 'warn', text: 'Check the numbers' };
  if (i.none) return { tone: 'quiet', text: 'No client channel' };
  return { tone: 'warn', text: 'Waiting' };
}
/** The small line under a message row. */
export function subOf(i) {
  if (i.sendsOff) return 'Sends are off for this brand, so it cannot go to the client. Do not send clears it.';
  if (i.stale) return (i.kind === 'brief' ? 'This day is past.' : 'This period is long past.') + ' Send anyway only if the client still wants it; Do not send clears it.';
  if (i.posted) return 'Use Do not send to clear it.';
  if (i.hold) return i.hold + '. Check the numbers before sending.';
  if (i.status === 'error') return 'The last send failed. Send it again, or edit it first.';
  if (i.kind === 'report' && !readApproved(i.read)) return 'A report goes to the client only with an approved read. Write and approve it on Reports.';
  if (i.none) return 'This brand has no client channel. It can post in its team channel only.';
  return i.preview || 'Drafted ' + shortDay(i.drafted_at || i.day);
}

/* ---------- addresses ---------- */
const enc = encodeURIComponent;
export const slugFor = (brands, id) => { const b = (brands || []).find(x => x && x.id === id); return b ? b.slug : String(id || '').replace(/^brand_/, '').replace(/_/g, '-'); };
/** The brand's Reports page on that report's period (pages/reports: weekly or monthly, ?start=). */
export const reportsHref = (i, brands) => '#/brand/' + enc(slugFor(brands, i.act_id)) + '/reports/' + (i.period === 'monthly' ? 'monthly' : 'weekly') + '?start=' + enc(i.day);
/** A page with no v6 module yet opens the same page in v5 (decided at run time from router.js BUILT).
    v5 is the v5 address with <slug> where the brand goes. */
export const linkFor = (key, { slug, v6, v5 }) => (BUILT.has(key) ? v6 : '../v5/' + v5.replace('<slug>', enc(slug || '')));
export const approvalsHref = q => '#/agency/all/approvals/index' + (q ? '?' + q : '');

/* ---------- the other waiting rows ---------- */
const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
const nameIn = (brands, id, fallback) => ((brands || []).find(b => b.id === id) || {}).name || fallback || '';
/** Rows that are not messages: ad suggestions and creative per brand, client asks and held messages.
    answers: { calls, board, requests, notices } (a null answer is named in failed and left out). */
export function otherRows({ calls, board, requests, notices } = {}, brands = [], { now = Date.now() } = {}) {
  const rows = [], failed = [];
  /* ad suggestions: not decided, not a launch row, Meta only, per brand (v5 bell.js waitingFrom, the same filter) */
  if (calls && Array.isArray(calls.rows)) {
    const by = new Map();
    for (const r of calls.rows) {
      if (!r || r.decided || r.kind === 'launch' || /google|tiktok/i.test(r.platform || '') || !r.act_id) continue;
      const o = by.get(r.act_id) || { n: 0, brand: r.brand || '' }; o.n++; by.set(r.act_id, o);
    }
    for (const [id, o] of by) {
      const slug = slugFor(brands, id);
      rows.push({ id: 'suggestions|' + id, kind: 'suggestions', group: 'suggestions', act_id: id, brand: nameIn(brands, id, o.brand), n: o.n, since: null,
        title: many(o.n, 'ad suggestion') + ' waiting on Yes or No', sub: 'On the Meta page, each with its reason', btn: { label: 'Open suggestions', href: '#/brand/' + enc(slug) + '/ads/meta?sg=side&sgmode=rules', primary: true } });
    }
  } else failed.push('ad suggestions');
  /* creative: Review cards that wait on the team, and Ready to load cards, per brand */
  if (board && Array.isArray(board.cards)) {
    const rev = new Map(), ready = new Map();
    for (const c of board.cards) {
      const m = !c || !c.act_id ? null : c.board === 'review' && !c.needs_client ? rev : c.board === 'ready' ? ready : null;
      if (!m) continue;
      const o = m.get(c.act_id) || { n: 0, brand: c.brand || '', oldest: null }; o.n++;
      const at = String(c.updated_at || c.created_at || '').slice(0, 10); if (at && (!o.oldest || at < o.oldest)) o.oldest = at;
      m.set(c.act_id, o);
    }
    for (const [id, o] of rev) {
      const slug = slugFor(brands, id);
      rows.push({ id: 'review|' + id, kind: 'review', group: 'creative', act_id: id, brand: nameIn(brands, id, o.brand), n: o.n, since: o.oldest,
        title: many(o.n, 'creative card') + ' waiting on review', sub: 'Production', btn: { label: 'Review', href: linkFor('creative/production', { slug, v6: '#/brand/' + enc(slug) + '/creative/production', v5: '#/brand/<slug>/production/board' }) } });
    }
    for (const [id, o] of ready) {
      const slug = slugFor(brands, id);
      rows.push({ id: 'load|' + id, kind: 'load', group: 'creative', act_id: id, brand: nameIn(brands, id, o.brand), n: o.n, since: o.oldest,
        title: many(o.n, 'approved card') + ' ready to load into Meta', sub: 'Approved in Production', btn: { label: 'Load ads', href: linkFor('creative/production', { slug, v6: '#/brand/' + enc(slug) + '/creative/production', v5: '#/brand/<slug>/meta/load-ads' }) } });
    }
  } else failed.push('creative');
  /* client asks that sit with the team (v5 bell.js: a request open, or an approval sent back with changes) */
  if (requests && Array.isArray(requests.items)) {
    const team = requests.items.filter(r => r && ((r.kind === 'request' && r.status === 'open') || (r.kind === 'approval' && r.status === 'changes')));
    if (team.length) {
      const ids = [...new Set(team.map(r => r.act_id).filter(Boolean))];
      const oldest = team.map(r => String(r.created_at || '').slice(0, 10)).filter(Boolean).sort()[0] || null;
      rows.push({ id: 'asks', kind: 'asks', group: 'asks', act_id: ids.length === 1 ? ids[0] : null, ids, brand: ids.length === 1 ? nameIn(brands, ids[0], team[0].brand) : '', n: team.length, since: oldest,
        title: many(team.length, 'client ask') + ' waiting on the team', sub: ids.length > 1 ? ids.map(id => nameIn(brands, id, id)).join(', ') : 'Requests', btn: { label: 'Open asks', href: '#/agency/all/clients/index?tab=requests' } });
    }
  } else failed.push('client asks');
  /* client messages held for a read: open notices with held_until; Answer opens Notifications on that row */
  if (notices && Array.isArray(notices.bell)) {
    for (const r of notices.bell) {
      if (!r || !r.title || r.state !== 'open' || r.kind === 'alert' || !r.held_until) continue;
      rows.push({ id: 'held|' + r.id, kind: 'held', group: 'messages', act_id: r.brand_id || null, brand: nameIn(brands, r.brand_id, ''), n: 1, since: String(r.created_at || '').slice(0, 10) || null,
        title: r.title, sub: Date.parse(r.held_until) > now ? 'Held for your read' : 'Held, the hold is over', btn: { label: 'Answer', href: linkFor('notifications/index', { v6: '#/agency/all/notifications/index?row=' + enc(r.id), v5: '#/agency/all/notifications/watching' }), primary: true } });
    }
  } else failed.push('held messages');
  return { rows, failed };
}

/* ---------- the page model ---------- */
export const KINDS = [
  { id: 'all', label: 'Everything' },
  { id: 'messages', label: 'Messages' },
  { id: 'suggestions', label: 'Suggestions' },
  { id: 'creative', label: 'Creative' },
  { id: 'asks', label: 'Client asks' },
];
/* ONE UNIT everywhere (Approvals, All brands, Clients): a waiting ROW, the way the bell counts. A message is a row;
   ad suggestions, creative review and ready to load are one row per brand; held messages one row each; client asks
   one row. A row's own title says how many things it holds. */
/** The filter chips, by kind: the THINGS each holds (audit 12-06: "Ad suggestions 7" was 28 suggestions, "Creative 7"
    was 19 cards to load plus 7 to review). A row per brand holds n things; the agency waiting count stays rows. */
export function summary(items, rows) {
  const n = k => rows.filter(r => r.kind === k).reduce((t, r) => t + (r.n || 1), 0);
  return [
    { id: 'daily', label: 'Daily updates', value: items.filter(i => i.kind === 'brief').length, kind: 'messages' },
    { id: 'reports', label: 'Reports', value: items.filter(i => i.kind === 'report').length, kind: 'messages' },
    { id: 'held', label: 'Held messages', value: n('held'), kind: 'messages' },
    { id: 'suggestions', label: 'Ad suggestions', value: n('suggestions'), kind: 'suggestions' },
    { id: 'creative', label: 'Creative', value: n('review') + n('load'), kind: 'creative' },
    { id: 'asks', label: 'Client asks', value: n('asks'), kind: 'asks' },
  ];
}
/* the finer filters the v7 chips use: one chip, one kind (Messages is the three of them together) */
export const SUBKINDS = ['daily', 'reports', 'held'];
export const isKind = k => KINDS.some(x => x.id === k) || SUBKINDS.includes(k);
const brandIdOf = (brands, slug) => { const b = (brands || []).find(x => x.slug === slug || x.id === slug); return b ? b.id : slug; };
/** Everything as one list of entries, filtered by kind and brand (a slug or an id). */
export function entries({ items = [], rows = [] }, { kind = 'all', brand = null, brands = [] } = {}) {
  const id = brand ? brandIdOf(brands, brand) : null;
  const sub = e => (kind === 'daily' ? e.type === 'send' && e.kind === 'brief' : kind === 'reports' ? e.type === 'send' && e.kind === 'report' : e.type === 'row' && e.kind === 'held');
  const want = e => (kind === 'all' || (SUBKINDS.includes(kind) ? sub(e) : e.type === 'send' ? kind === 'messages' : e.group === kind))
    /* a client asks row that spans brands has no brand: it counts once on the agency total and is not under a brand */
    && (!id || e.act_id === id);
  return [
    ...items.map(i => ({ ...i, type: 'send', since: String(i.drafted_at || i.day || '').slice(0, 10) })),
    ...rows.map(r => ({ ...r, type: 'row' })),
  ].filter(want);
}
/** Grouped by brand, oldest first in each group and the group with the oldest row first. Rows with no single
    brand (asks across brands) sit in an "Across brands" group at the end. */
export function groupByBrand(list, brands = []) {
  const by = new Map();
  for (const e of list) {
    const id = e.act_id || '';
    const known = (brands || []).find(b => b.id === id) || {};
    const g = by.get(id) || { id, name: id ? known.name || e.brand || id : 'Across brands', slug: id ? slugFor(brands, id) : null, color: known.color || null, entries: [] };
    g.entries.push(e); by.set(id, g);
  }
  const old = e => e.since || '9999';
  const groups = [...by.values()];
  for (const g of groups) { g.entries.sort((a, b) => old(a).localeCompare(old(b)) || String(a.key || a.id).localeCompare(String(b.key || b.id))); g.oldest = g.entries.length ? old(g.entries[0]) : '9999'; }
  return groups.sort((a, b) => (!a.id) - (!b.id) || a.oldest.localeCompare(b.oldest) || String(a.name).localeCompare(String(b.name)));
}
/** The page in one object. answers: { briefs, reports, holds, rawBrands, sampleChannels, calls, board, requests, notices }. */
export function approvalsModel(answers = {}, { brands = [], today, kind = 'all', brand = null, now = Date.now() } = {}) {
  const items = sendItems(answers);
  /* old news and brands with sends off: marked here, where today and the brands are known (laneOf keeps them out of
     Send all). Hands off is a buying flag and has nothing to do with sending (Ice & Gold still gets its reports). */
  for (const i of items) {
    i.stale = staleDays(i, today);
    const b = (brands || []).find(x => x && x.id === i.act_id);
    i.sendsOff = !!(b && b.sendsOff);
  }
  const failed = [];
  if (!answers.briefs) failed.push('daily updates');
  if (!answers.reports) failed.push('reports');
  const o = otherRows(answers, brands, { now });
  failed.push(...o.failed);
  const list = entries({ items, rows: o.rows }, { kind, brand, brands });
  const total = items.length + o.rows.length;
  return { items, rows: o.rows, summary: summary(items, o.rows), groups: groupByBrand(list, brands), count: list.length, total, failed, today,
    canSkipReports: !answers.reports || answers.reports.can_skip !== false };
}
/** Waiting rows per brand id: the number Approvals shows for that brand's filter (All brands and Clients link there).
    A row with no brand (client asks across brands) is in the agency total only. */
export function waitingByBrand(m) {
  const out = {};
  for (const e of [...((m && m.items) || []), ...((m && m.rows) || [])]) if (e.act_id) out[e.act_id] = (out[e.act_id] || 0) + 1;
  return out;
}
