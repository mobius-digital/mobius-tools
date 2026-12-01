/* Creators: the pure parts (no DOM, no network), so node tests can run them.
     canWrite(session)            false for a client, See as client and a read only viewer (the Production rule)
     SUB_ID, reviewBody(...)      the exact trybe.review body, or a refusal before anything is sent
     waitDays(iso, today)         whole days a video has waited
     byCreator(items, today)      the To review cards grouped by creator, oldest first
     ladder(creator)              8 squares: filled = live videos, outlined = approved not live, the line at 3
     isEarly(row, goal)           a live video still under its wait window (less than 2x the goal cost per sale spent)
     strip(view, goal)            the program strip numbers: creator spend, cost per sale vs goal, sales, waiting to load
     tabCounts(view, review)      the counts beside the three tabs
     personRow(c), videoRow(v)    only the fields the page draws (never earnings, never a creator's pay) */

import { canWrite as prodCanWrite } from '../creative/model.js';

/** True when this person may review videos here (team or owner, not See as client, not a viewer). */
export const canWrite = s => prodCanWrite(s);

/* the worker's own check (ah trybe.js POST /api/trybe/review) */
export const SUB_ID = /^submission_[0-9a-f-]{36}$/;
export const DECISIONS = Object.freeze(['approve', 'changes', 'reject']);
/* the long and middle dashes, built from char codes so no dash sits in the source */
const DASHES = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']', 'g');

/** The one trybe.review body. Throws with plain words when the worker would refuse it, so nothing is sent. */
export function reviewBody({ act, id, decision, comment = '' } = {}) {
  if (!act) throw new Error('Pick a brand first.');
  if (!DECISIONS.includes(decision)) throw new Error('Approve, send back or decline.');
  if (!SUB_ID.test(String(id || ''))) throw new Error('This video has no Trybe id, so it cannot be reviewed here.');
  const note = String(comment || '').replace(DASHES, ', ').trim().slice(0, 1000);
  if (decision === 'changes' && !note) throw new Error('Say what to change so the creator knows.');
  return { act, id, decision, comment: note };
}

const at = d => Date.parse(String(d).slice(0, 10) + 'T12:00:00Z');
/** Whole days from a date (or ISO time) to today, never below 0; null when either is missing. */
export function waitDays(iso, today) {
  if (!iso || !today) return null;
  const n = Math.round((at(today) - at(iso)) / 864e5);
  return isFinite(n) ? Math.max(0, n) : null;
}
export const waitWords = n => (n == null ? 'Waiting' : n === 0 ? 'Came in today' : 'Waiting ' + n + (n === 1 ? ' day' : ' days'));

/** The review cards by creator: each group oldest first, the group with the oldest video first. */
export function byCreator(items = [], today) {
  const groups = new Map();
  for (const it of items) {
    const k = String(it.creator || 'Creator');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push({ ...it, days: waitDays(it.created_at, today) });
  }
  const old = it => String(it.created_at || '9');
  return [...groups.entries()].map(([creator, list]) => ({ creator, items: list.sort((a, b) => old(a).localeCompare(old(b))) }))
    .sort((a, b) => old(a.items[0]).localeCompare(old(b.items[0])) || a.creator.localeCompare(b.creator));
}

export const LADDER_CAP = 8, LADDER_LINE = 3;
/** The ladder squares for one creator: filled = live videos, outlined = approved and not live, the rest empty.
    Capped at 8 (an ad set holds 8); the line sits after square 3 (3 live = their own ad set). */
export function ladder(c = {}) {
  const live = Math.max(0, Math.round(+c.videos || 0));
  const approved = Math.max(live, Math.round(+c.approved || 0));
  const filled = Math.min(live, LADDER_CAP);
  const outlined = Math.min(approved - live, LADDER_CAP - filled);
  return { filled, outlined, empty: LADDER_CAP - filled - outlined, cap: LADDER_CAP, line: LADDER_LINE, live, approved, own: live >= LADDER_LINE, over: live > LADDER_CAP };
}

/** A live video under its wait window: less than 2x the goal cost per sale spent. With no goal, nothing is Early. */
export function isEarly(v, goal) {
  const g = +goal;
  if (!(g > 0) || !v) return false;
  return (+v.spend || 0) < 2 * g;
}

const n = v => (v == null || v === '' || !isFinite(+v) ? null : +v);
/** The program strip, from GET /api/trybe (account block and counts) and the brand's goal cost per sale. */
export function strip(view = {}, goal = null) {
  const a = view.account || {}, c = view.counts || {};
  return {
    spend: n(a.trybe_spend), share: n(a.share), days: n(a.days) || 30,
    cpa: n(a.trybe_cpa), goal: n(goal) && n(goal) > 0 ? n(goal) : null, accountCpa: n(a.cpa),
    sales: n(a.trybe_orders),
    waiting: n(c.not_launched) != null ? n(c.not_launched) : (view.queue || []).length, oldest: n(c.oldest),
  };
}

/** The counts beside the tabs: To review (the review read when there is one), Videos (live), People. */
export function tabCounts(view = {}, review = null) {
  const c = view.counts || {};
  return {
    review: review && Array.isArray(review.items) ? review.items.length : n(c.pending),
    videos: n(c.live) != null ? n(c.live) : (view.live || []).length,
    people: n(c.creators) != null ? n(c.creators) : (view.creators || []).length,
  };
}

/** One People row: only what the page draws. Earnings and pay are never copied over. */
export function personRow(c = {}) {
  return { creator_id: c.creator_id, name: c.name || 'Creator', avatar: c.avatar || null, videos: n(c.videos) || 0, approved: n(c.approved) || 0,
    spend: n(c.spend), orders: n(c.orders), cpa: n(c.cpa), quiet_days: n(c.quiet_days), ladder: ladder(c) };
}
/** One Videos row: Meta delivery (spend, ads on) and Triple Whale results (sales, cost per sale, ROAS). */
export function videoRow(v = {}, goal = null) {
  return { sub_id: v.sub_id, creator: v.creator || 'Creator', product: v.product || '', angle: v.angle || '', thumb: v.thumb || null, art: v.art || null, line: v.line || '',
    adset: v.adset || '', ads: n(v.ads) || 0, on: n(v.on) || 0, spend: n(v.spend) || 0, orders: n(v.orders) || 0, revenue: n(v.revenue) || 0,
    cpa: n(v.cpa), roas: n(v.roas), early: isEarly(v, goal) };
}
/** The Videos totals row. Cost per sale and ROAS are worked from the sums, never averaged. */
export function totals(rows = []) {
  const t = rows.reduce((s, r) => ({ spend: s.spend + r.spend, orders: s.orders + r.orders, revenue: s.revenue + r.revenue, ads: s.ads + r.ads, on: s.on + r.on }), { spend: 0, orders: 0, revenue: 0, ads: 0, on: 0 });
  return { ...t, cpa: t.orders > 0 ? t.spend / t.orders : null, roas: t.spend > 0 ? t.revenue / t.spend : null };
}
