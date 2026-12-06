/* The v7 Home Net profit tile, the pure parts (no DOM: tests/home.mjs runs them in node). The number is metrics.js
   netProfitFrom over pages/plan/reads.js profitFor, the same statements Plan > Profit draws. The old look never draws
   this tile: index.js asks isV7() before any of it.
     v7Defaults(defaults)            the v7 default layout: Net profit right after Store sales
     seedNetProfit(layout)           a layout saved before the tile: Net profit goes in once, after Store sales
     netProfitView(m, { client })    what the tile says in each state (never blank; the Costs link for the team only)
     costsHref(slug, at)             Brand settings at Costs (at 'fixed': scrolled to the fixed cost lines) */

import { PROFIT_CATALOG } from '../../defs.js';

export const NET_KEY = 'net_profit';
/** The per brand flag: this person's Home layout has had its Net profit tile placed (seeded, or saved by the new look). */
export const seededKey = brandId => 'home:netprofit-seeded:' + brandId;
/** What to do on a new look load: { save } a layout to save (or null), { mark } set the flag. Nothing saved: nothing
    to do (the v7 defaults carry the tile). Flag set: nothing to do (a removed tile stays removed). */
export function seedStep({ saved = null, seeded = false } = {}) {
  if (seeded || !saved) return { save: null, mark: false };
  return { save: seedNetProfit(saved), mark: true };
}

/** The v7 default Home layout from the shared one: Net profit right after Store sales, nothing else added (Cole: less
    on Home, the row reflows). */
export function v7Defaults(defaults) {
  const items = [];
  for (const t of (defaults && defaults.items) || []) {
    items.push({ ...t });
    if (t.key === 'store_sales') items.push({ key: NET_KEY, size: t.size || 's' });
  }
  if (!items.some(t => t.key === NET_KEY)) items.unshift({ key: NET_KEY, size: 's' });
  return { ...defaults, items };
}

/** A saved layout with no Net profit tile gets one, once (index.js keeps a flag per brand so a tile someone removed
    stays removed): after Store sales, else first. -> the new layout, or null when nothing changes. */
export function seedNetProfit(layout) {
  const items = layout && Array.isArray(layout.items) ? layout.items : null;
  if (!items || items.some(t => t && t.key === NET_KEY && !t.custom)) return null;
  const at = items.findIndex(t => t && t.key === 'store_sales' && !t.custom);
  const next = items.slice();
  next.splice(at >= 0 ? at + 1 : 0, 0, { key: NET_KEY, size: 's' });
  return { ...layout, items: next };
}

/** Brand settings at Costs; at 'fixed' lands on the fixed cost lines. */
export const costsHref = (slug, at) => `#/brand/${encodeURIComponent(slug || '')}/settings/index?s=costs${at ? '&at=' + at : ''}`;

const NET = PROFIT_CATALOG.net_profit;

/** What the tile says for a netProfitFrom Metric. client: a client login or See as client (no settings link).
    -> { state, value, none, errorText, note: { text, link: { text, at } | null } | null, definition }
       note null = the usual compare line. */
export function netProfitView(m, { client = false } = {}) {
  const link = (text, at) => (client ? null : { text, at: at || null });
  const mode = m && m.mode;
  if (mode === 'net') return { state: 'ok', value: m.value, note: null, definition: { definition: NET.definition, formula: NET.formula } };
  if (mode === 'after_ads') return { state: 'ok', value: m.value,
    note: { text: 'Before fixed costs', link: link('Add fixed costs', 'fixed') },
    definition: { definition: 'No fixed costs are set, so this is profit after ads: store sales after product cost, delivery, handling, payment fees and ad spend.', formula: NET.formula.replace(' - Fixed costs', '') + ' (no fixed costs set)' } };
  if (mode === 'no_cogs') return { state: 'ok', value: null, none: 'No product costs',
    note: client ? { text: 'Product costs are not set', link: null } : { text: '', link: link('Add product costs to see profit') },
    definition: { definition: NET.definition, formula: NET.formula } };
  if (mode === 'held') return { state: 'error', value: null, errorText: 'Held back',
    note: { text: 'Costs failed their check', link: link('Check costs') }, definition: { definition: NET.definition, formula: NET.formula } };
  return { state: 'error', value: null, errorText: 'Could not load', note: { text: (m && m.stateNote) || 'The store read did not answer', link: null }, definition: { definition: NET.definition, formula: NET.formula } };
}
