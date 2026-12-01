/* Reports > the report layout, pure parts (2026-12-01, report builder PR B). No DOM, no network, no session.
   A layout is an ORDER of block keys from the catalog (kit/blocks-catalog.js). The builder (builder.js) edits an
   order with these functions and saves it as a v6 report spec (profit PUT /api/dashboard); the page (report.js)
   draws an order picked by usedLayout and filtered by layoutOrder.
   Zones: the top zone (How we read it, The numbers) may swap or go, but nothing ever moves above it, and a top block
   never moves below a body block (moveKey and moveTo clamp to the block's own zone). */

import { BLOCK, CATALOG, DEFAULT_ORDER, templateKey, zoneSort } from '../../kit/blocks-catalog.js';

const isTop = k => BLOCK[k] && BLOCK[k].zone === 'top';
/* a key the builder may place: known, freezable, not private, drawn today */
const placeable = k => !!templateKey(k) && BLOCK[k].built;
const clean = keys => { const seen = new Set(), out = []; for (const k of Array.isArray(keys) ? keys : []) if (placeable(k) && !seen.has(k)) { seen.add(k); out.push(k); } return zoneSort(out); };

/** The order a stored v6 report spec holds (sections in order, items in order), cleaned. [] when none. */
export function fromSpec(spec) {
  if (!spec || typeof spec !== 'object' || Number(spec.v) !== 6 || spec.kind !== 'report') return [];
  const keys = [];
  for (const sec of Array.isArray(spec.sections) ? spec.sections : []) for (const it of Array.isArray(sec && sec.items) ? sec.items : []) keys.push(it && it.key);
  return clean(keys);
}

/** A v6 report spec for an order (one section, one item per block). The server cleans it again (cleanSpecV6). */
export function toSpec(order, act, { template = 'both' } = {}) {
  const keys = clean(order);
  return { v: 6, kind: 'report', template: ['both', 'weekly', 'monthly'].includes(template) ? template : 'both', scope: act || '', window: 'period', compare: 'previous', model: 'lastPlatformClick',
    sections: [{ id: 's1', title: '', items: keys.map((k, i) => ({ id: 'i' + (i + 1), key: k, block: BLOCK[k].block, size: BLOCK[k].size })) }] };
}

/** The index range a key may sit in: its own zone. */
function zoneRange(order, key) {
  const tops = order.filter(isTop).length;
  return isTop(key) ? [0, Math.max(0, tops - 1)] : [tops, Math.max(tops, order.length - 1)];
}

/** Move a key to an index, clamped to its zone. -> a new array (the same keys). */
export function moveTo(order, key, index) {
  const list = clean(order);
  const at = list.indexOf(key);
  if (at < 0) return list;
  const rest = list.filter(k => k !== key);
  const [lo, hi] = zoneRange(list, key);
  const to = Math.min(hi, Math.max(lo, Math.round(+index || 0)));
  rest.splice(to, 0, key);
  return rest;
}

/** Move a key one place up (dir -1) or down (dir 1), inside its zone. */
export function moveKey(order, key, dir) {
  const list = clean(order);
  const at = list.indexOf(key);
  return at < 0 ? list : moveTo(list, key, at + (dir < 0 ? -1 : 1));
}

/** Can this key move that way (inside its zone)? */
export function canMove(order, key, dir) {
  const list = clean(order);
  const at = list.indexOf(key);
  if (at < 0) return false;
  const [lo, hi] = zoneRange(list, key);
  return dir < 0 ? at > lo : at < hi;
}

/** Take a key off. A report keeps at least one block: removing the last one changes nothing. */
export function removeKey(order, key) {
  const list = clean(order);
  const out = list.filter(k => k !== key);
  return out.length ? out : list;
}

/** Put a key on: at the end of its zone (a top block after the other top block, a body block last). */
export function addKey(order, key) {
  const list = clean(order);
  if (!placeable(key) || list.includes(key)) return list;
  return zoneSort([...list, key]);
}

/** The blocks the builder can still add, in catalog order: [{ key, label, group, link }]. */
export function available(order) {
  const on = new Set(clean(order));
  return CATALOG.filter(e => placeable(e.key) && !on.has(e.key)).map(e => ({ key: e.key, label: e.label, group: e.group, link: e.link }));
}

/** Is this order today's default page order? */
export const isDefault = order => { const a = clean(order), b = DEFAULT_ORDER.page; return a.length === b.length && a.every((k, i) => k === b[i]); };

/** The layout a report page draws.
    sent    the report is sent: its frozen layout (data.layout) or none (a report sent before layouts = default order)
    team    the viewer is the team: a draft (or a period with no report yet) shows the brand's LIVE layout
    A client (and See as client) never reads layouts: an unsent period is today's order.
    -> a layout ({ v, order, ... }) or null (null = today's default order). */
export function usedLayout({ sent = false, team = false, frozen = null, live = null } = {}) {
  const ok = l => (l && typeof l === 'object' && Array.isArray(l.order) && l.order.length ? l : null);
  if (sent) return ok(frozen);
  return team ? ok(live) : null;
}

/** The brand's live layout from the layout read (reads.js reportLayouts), for a period kind. null = default. */
export function liveFrom(current, kind) {
  if (!current || !current.spec) return null;
  const tpl = current.spec.template || 'both';
  if (kind && tpl !== 'both' && tpl !== kind) return null;
  const order = fromSpec(current.spec);
  return order.length ? { v: 1, id: current.id || null, order } : null;
}

/** The words for a key (the builder's rows). */
export const labelOf = k => (BLOCK[k] ? BLOCK[k].label : k);
