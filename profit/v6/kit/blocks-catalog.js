/* The report blocks (2026-12-01, report builder): every block a weekly or monthly report can show, in one list that the
 * v6 pages, the no-login report link, the profit worker (dashboard.js, report-view) and the account-health worker
 * (report freeze) all read. Pure data and pure functions, NO imports, so it loads in the browser, in node and in both
 * workers as is.
 *
 * An entry: { key, group, label, block, size, zone, freezable, private, link, built }
 *   zone      'top' = the opening pair (How we read it, The numbers): they may swap or go, nothing sits above them.
 *   freezable may sit in a saved layout (a template) and be frozen onto a report.
 *   private   the team's only: never in a template, never on a client's screen or link.
 *   link      drawn on the no-login report link too (the rest are page only).
 *   built     drawn today (false = named here for later, never drawn).
 *
 * A layout is an order of keys. layoutOrder turns any stored layout into the order a surface draws, and falls back to
 * today's fixed order when there is none (or nothing usable is left). clientLayout is the only shape that ever leaves
 * for a client: { v: 1, order }, never the layout's id or name. */

export const CATALOG = [
  { key: 'read', group: 'Text', label: 'How we read it', block: 'read', size: 'wide', zone: 'top', freezable: true, private: false, link: true, built: true },
  { key: 'numbers', group: 'Tiles', label: 'The numbers', block: 'numbers', size: 'wide', zone: 'top', freezable: true, private: false, link: true, built: true },
  { key: 'month_pace', group: 'Plan', label: 'Month pace', block: 'month_pace', size: 'wide', zone: 'body', freezable: true, private: false, link: false, built: true },
  { key: 'by_platform', group: 'Ads', label: 'Sales by channel', block: 'by_platform', size: 'wide', zone: 'body', freezable: true, private: false, link: true, built: true },
  { key: 'day_by_day', group: 'Store', label: 'Day by day', block: 'day_by_day', size: 'wide', zone: 'body', freezable: true, private: false, link: true, built: true },
  { key: 'best_ads', group: 'Ads', label: 'Best ads', block: 'best_ads', size: 'wide', zone: 'body', freezable: true, private: false, link: true, built: true },
  { key: 'changes', group: 'Changes', label: 'What we changed', block: 'changes', size: 'wide', zone: 'body', freezable: true, private: false, link: false, built: true },
  { key: 'plan', group: 'Text', label: 'Plan and what we need', block: 'plan', size: 'wide', zone: 'body', freezable: true, private: false, link: true, built: true },
  { key: 'store_strip', group: 'Store', label: 'Store', block: 'store_strip', size: 'wide', zone: 'body', freezable: true, private: false, link: false, built: true },
  { key: 'note', group: 'Text', label: 'Note', block: 'note', size: 'm', zone: 'body', freezable: false, private: true, link: false, built: false },
  { key: 'agency_margin', group: 'Agency', label: 'Agency margin', block: 'agency_margin', size: 'm', zone: 'body', freezable: false, private: true, link: false, built: false },
];

/** key -> entry. */
export const BLOCK = Object.freeze(Object.fromEntries(CATALOG.map(e => [e.key, Object.freeze(e)])));
Object.freeze(CATALOG);

/** Today's fixed orders: the Weekly / Monthly page, and the no-login link. */
export const DEFAULT_ORDER = Object.freeze({
  page: Object.freeze(['numbers', 'read', 'month_pace', 'by_platform', 'day_by_day', 'best_ads', 'changes', 'plan', 'store_strip']),
  link: Object.freeze(['read', 'numbers', 'by_platform', 'day_by_day', 'best_ads', 'plan']),
});

const has = k => typeof k === 'string' && Object.prototype.hasOwnProperty.call(BLOCK, k);

/** The key when it may sit in a saved layout (known, freezable, not private), else null. */
export function templateKey(k) {
  return has(k) && BLOCK[k].freezable && !BLOCK[k].private ? k : null;
}

/** The top zone first (in the order given), then the rest (in the order given). */
export function zoneSort(keys) {
  const list = Array.isArray(keys) ? keys : [];
  return [...list.filter(k => has(k) && BLOCK[k].zone === 'top'), ...list.filter(k => !(has(k) && BLOCK[k].zone === 'top'))];
}

/** The order a surface draws: 'page' (Weekly / Monthly) or 'link' (the no-login report link).
 *  { client: true } = drawn for a client. No layout, a bad one, or nothing left after the filters = today's order. */
export function layoutOrder(layout, surface = 'page', { client = false } = {}) {
  const s = surface === 'link' ? 'link' : 'page';
  const raw = layout && typeof layout === 'object' && Array.isArray(layout.order) ? layout.order : null;
  if (!raw) return [...DEFAULT_ORDER[s]];
  const seen = new Set(), out = [];
  for (const k of raw) {
    if (!has(k) || seen.has(k)) continue;
    const e = BLOCK[k];
    if (e.private && (client || s === 'link')) continue;
    if (s === 'link' && !e.link) continue;
    seen.add(k); out.push(k);
  }
  return out.length ? zoneSort(out) : [...DEFAULT_ORDER[s]];
}

/** What a client may be handed of a layout: null, or { v: 1, order } with known, shareable, link blocks only. */
export function clientLayout(layout) {
  const raw = layout && typeof layout === 'object' && Array.isArray(layout.order) ? layout.order : null;
  if (!raw) return null;
  const seen = new Set(), out = [];
  for (const k of raw) {
    if (!has(k) || seen.has(k) || BLOCK[k].private || !BLOCK[k].link) continue;
    seen.add(k); out.push(k);
  }
  return out.length ? { v: 1, order: zoneSort(out) } : null;
}
