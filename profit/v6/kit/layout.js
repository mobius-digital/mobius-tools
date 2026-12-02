/* Pure state for the kit's saved things, no DOM (tests run it in node):
     Tile layouts (Home): saved per person AND brand under 'tiles:<grid id>:<brand id>'.
     Table views: saved per person under 'table:<table id>:views'.
     addsUp(): the check that a totals row equals the sum of its rows.
   Storage goes through data.js settingNow / saveSetting (this person, this browser). */

import { settingNow, saveSetting } from '../data.js';

/* ---------- tiles ---------- */
export const SIZES = ['s', 'm', 'l', 'wide'];
/** Columns a size takes on the 12 column desktop grid (phone: everything is full width, S and M pair up). */
export const SPAN = { s: 3, m: 4, l: 6, wide: 12 };
/** A tile that draws a chart or a list (a block), not one number: Home's blk_ tiles and a custom chart tile. */
export const isBlockTile = t => !!t && (/^blk_/.test(String(t.key || '')) || (!!t.custom && !['number', 'spark', undefined, null].includes(t.shape)));
/** The new look's even grid (Cole, Dec 1: "tile sizes feel odd, spacing weird"). The saved sizes are kept as they are
    (nothing is saved here); the new look draws them on one even rhythm instead:
      'n'     every number tile the same width, whatever size was saved (four to a row on a desktop)
      'half'  a block beside one other block
      'full'  a Wide block, and the last block of an odd run of halves (no lone half with a hole beside it)
      'sec'   a section title
    -> one of those per item, in order. Pure. */
export function evenSpans(items, isBlock = isBlockTile) {
  const out = (items || []).map(t => (t.kind === 'section' ? 'sec' : !isBlock(t) ? 'n' : t.size === 'wide' ? 'full' : 'half'));
  let run = [];
  const close = () => { if (run.length % 2) out[run[run.length - 1]] = 'full'; run = []; };
  out.forEach((k, i) => { if (k === 'half') run.push(i); else close(); });
  close();
  return out;
}
let SEQ = 0;
const tid = () => 't' + Date.now().toString(36) + (++SEQ).toString(36);

/** A layout is { v: 1, items: [{ id, key, size, section?, custom? }], held? }. key names the catalog data point.
    keep: keys this grid does not draw but must not lose (the old look keeps the new look's Net profit tile in the one
    saved layout both looks share): they ride in `held` with their place and go back in on save. */
export function normalise(layout, catalog, keep = []) {
  const keys = new Set((catalog || []).map(c => c.key));
  const all = (layout && Array.isArray(layout.items) ? layout.items : []).filter(Boolean);
  const items = [], held = [];
  all.forEach((t, at) => {
    if (t.custom || keys.has(t.key) || t.kind === 'section') items.push({ ...t, id: t.id || tid(), size: SIZES.includes(t.size) ? t.size : 'm' });
    else if ((keep || []).includes(t.key)) held.push({ at, item: t });
  });
  return held.length ? { v: 1, items, held } : { v: 1, items };
}
/** The items to save: the drawn ones with the held ones back at their old places. */
export function withHeld(layout) {
  const items = (layout.items || []).slice();
  for (const { at, item } of layout.held || []) { if (!items.some(t => t.id && t.id === item.id)) items.splice(Math.min(at, items.length), 0, item); }
  return items;
}
export const layoutKey = (gridId, brandId) => `tiles:${gridId}:${brandId || 'all'}`;
export function loadLayout(gridId, brandId, dflt, catalog, keep = []) {
  const saved = settingNow(layoutKey(gridId, brandId), null);
  return normalise(saved || dflt, catalog, keep);
}
export function saveLayout(gridId, brandId, layout) { saveSetting(layoutKey(gridId, brandId), { v: 1, items: withHeld(layout) }); return layout; }
export function resetLayout(gridId, brandId, dflt, catalog) { saveSetting(layoutKey(gridId, brandId), null); return normalise(dflt, catalog); }

/** Move the tile with id to index `to` (clamped). */
export function moveTile(layout, id, to) {
  const items = layout.items.slice();
  const at = items.findIndex(t => t.id === id); if (at < 0) return layout;
  const [t] = items.splice(at, 1);
  items.splice(Math.max(0, Math.min(items.length, to)), 0, t);
  return { ...layout, items };
}
/** Move by a step (-1 / +1): keyboard reorder. */
export const nudgeTile = (layout, id, step) => moveTile(layout, id, layout.items.findIndex(t => t.id === id) + step);
export function resizeTile(layout, id, size) {
  if (!SIZES.includes(size)) return layout;
  return { ...layout, items: layout.items.map(t => (t.id === id ? { ...t, size } : t)) };
}
/** The next size in S, M, L, wide (keyboard: + and -). */
export const stepSize = (size, dir) => SIZES[Math.max(0, Math.min(SIZES.length - 1, SIZES.indexOf(size) + dir))];
export function addTile(layout, tile, at) {
  const t = { size: 'm', ...tile, id: tid() };
  const items = layout.items.slice();
  items.splice(at == null ? items.length : at, 0, t);
  return { layout: { ...layout, items }, id: t.id };
}
export const removeTile = (layout, id) => ({ ...layout, items: layout.items.filter(t => t.id !== id) });
/** A section is a full width title row tiles sit under. Removing one keeps its tiles. */
export const addSection = (layout, title, at) => addTile(layout, { kind: 'section', title: title || 'New section', size: 'wide' }, at);

/* ---------- table views ---------- */
const vKey = id => `table:${id}:views`;
/** [{ name, cols, sort }] saved for this table, newest last. */
export const listViews = tableId => (settingNow(vKey(tableId), null) || []).filter(v => v && v.name);
/** Save (or replace by name) a view. Returns the list. */
export function saveView(tableId, view) {
  const name = String(view.name || '').trim().slice(0, 40);
  if (!name) return listViews(tableId);
  const list = listViews(tableId).filter(v => v.name.toLowerCase() !== name.toLowerCase());
  list.push({ name, cols: Array.isArray(view.cols) ? view.cols.slice() : [], sort: view.sort || null });
  saveSetting(vKey(tableId), list);
  return list;
}
export function deleteView(tableId, name) {
  const list = listViews(tableId).filter(v => v.name !== name);
  saveSetting(vKey(tableId), list.length ? list : null);
  return list;
}

/* ---------- totals ---------- */
/** Does the totals row equal the sum of the rows for each key? { ok, off: [{ key, sum, total }] }. Keys whose
    total is null are skipped (a ratio column is never summed: pass only additive keys). tol in the value's unit. */
export function addsUp(rows, total, keys, tol = 0.01) {
  const off = [];
  for (const k of keys) {
    const t = total && total[k];
    if (t == null) continue;
    const sum = (rows || []).reduce((a, r) => a + (+r[k] || 0), 0);
    if (Math.abs(sum - t) > tol) off.push({ key: k, sum: Math.round(sum * 100) / 100, total: t });
  }
  return { ok: !off.length, off };
}
