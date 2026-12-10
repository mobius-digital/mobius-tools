/* Changes on v7 (?v7=1). One question: what changed on the ads, who did it, and why?
   One job: read the reason behind each change, and undo one made in the app where the write door allows it
   (index.js undo -> ads/act.js undoSheet -> meta.undo). A list page, so it opens on the list: one tile row, the
   filters, then a timeline grouped by day. load() is index.js's, unchanged; this file only draws d. A client sees
   only the changes with a line written for them, no names and no undo. */

import { h, ic, svgNode } from '../../kit/v7-dom.js';
import { tile, stateBox, btn, seg, rise } from '../../kit/v7.js';
import { sourceLogo } from '../../icons.js';
import { session } from '../../session.js';
import { canUndo } from '../ads/act-model.js';
import { addStyles } from '../../kit.js';
import { dayGroups, filterRows, counts, catWord, longDay, KINDS, pageOf } from './model.js';

const PLAT = { meta: 'Meta', google: 'Google', tiktok: 'TikTok' };

/** renderChanges7(el, ctx, d, { openChange, undo, whoText, brandOf }) */
/* a plain sentence for the row: the log's own words ("Budget: ad set X budget $200/day to $260/day") read as what a person did */
const UNDO_RE = /^undone:\s*/i;
function plainWhat(r) {
  const raw = String(r.what || ''), undid = UNDO_RE.test(raw), w = raw.replace(UNDO_RE, '');
  const m = MONEY.exec(w), on = r.name ? ' on ' + r.name : '';
  let t = '';
  if (m) { const a = +m[1].replace(/,/g, ''), b = +m[3].replace(/,/g, ''); t = (b >= a ? 'Raised the budget' : 'Lowered the budget') + on; }
  else if (/ACTIVE to PAUSED|\bOn → Off\b/i.test(w) || /turned off/i.test(w)) t = 'Turned off' + (r.name ? ' ' + r.name : '');
  else if (/PAUSED to ACTIVE|\bOff → On\b/i.test(w) || /turned on/i.test(w)) t = 'Turned on' + (r.name ? ' ' + r.name : '');
  else if (/^new ad set/i.test(w)) t = 'New ad set' + (r.name ? ' ' + r.name : '');
  else if (/^new ad\b/i.test(w)) t = 'New ad' + (r.name ? ' ' + r.name : '');
  if (!t) return raw;
  return undid ? 'Undid: ' + t.charAt(0).toLowerCase() + t.slice(1) : t;
}

/* the signature: a budget move drawn as before -> after with the size of the step, read from the change's own words */
const MONEY = /\$([\d,]+(?:\.\d+)?)(\/day)? to \$([\d,]+(?:\.\d+)?)(\/day)?/;
function delta(what, top) {
  const m0 = MONEY.exec(String(what || ''));
  if (!m0) return null;
  const m = UNDO_RE.test(String(what)) ? [m0[0], m0[3], m0[4], m0[1], m0[2]] : m0;  // an undo moves the money back
  const a = +m[1].replace(/,/g, ''), b = +m[3].replace(/,/g, '');
  if (!(a > 0)) return null;
  const pct = Math.round((b / a - 1) * 100), up = b >= a, unit = m[2] || m[4] ? '/day' : '';
  const big = Math.max(a, b, top || 0), hi = Math.max(24, Math.round(Math.max(a, b) / big * 100)), lo = Math.min(hi - 10, Math.round(Math.min(a, b) / big * 100));
  return h('div', { class: 'cg7-delta' + (up ? ' up' : ' down'), role: 'img', 'aria-label': 'From $' + m[1] + unit + ' to $' + m[3] + unit + ', ' + (up ? 'up ' : 'down ') + Math.abs(pct) + '%' },
    h('span', { class: 'cg7-dv' }, '$' + m[1]),
    h('span', { class: 'cg7-dbar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + Math.max(4, up ? lo : hi) + '%' }), h('b', { style: 'width:' + Math.max(4, up ? hi : lo) + '%' })),
    h('span', { class: 'cg7-dv to' }, '$' + m[3] + unit),
    h('span', { class: 'cg7-dp' }, (up ? '+' : '-') + Math.abs(pct) + '%'));
}

export function renderChanges7(el, ctx, d, o) {
  css();
  const agency = !ctx.brand;
  const all = d.rows || [];
  const page = h('div', { class: 'l7 cg7' });
  page.append(h('p', { class: 'cg7-ask' }, h('b', null, d.client ? 'What did the team change on your ads, and why?' : 'What changed on the ads, who did it, and why?')));
  if (!all.length) {
    page.append(stateBox({ kind: 'empty', title: 'No changes on these dates',
      text: d.client ? 'When we change your ads, the change and the reason show here.' : agency && d.other ? `${d.other} small edits, like renames, were left out. Pick a longer range at the top.` : 'Pick a longer range at the top to see earlier changes.' }));
    el.replaceChildren(page);
    return;
  }
  const c = counts(all);
  const noWhy = all.filter(r => !r.why).reduce((s, r) => s + (r.count || 1), 0);
  const keyRows = all.filter(r => r.matters);
  const top = Math.max(0, ...all.map(r => { const m = MONEY.exec(String(r.what || '')); return m ? Math.max(+m[1].replace(/,/g, ''), +m[3].replace(/,/g, '')) : 0; }));
  let key = !d.client && !agency && keyRows.length > 0 && keyRows.length < all.length;
  let kind = 'all', pageNo = 0;

  /* the tiles: how much moved, and how many changes still have no reason (the gap the team can close) */
  const pick = id => () => { kind = id; key = false; pageNo = 0; drawBar(); draw(); list.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  const tiles = h('div', { class: 'cg7-tiles' }, ...[
    tile({ label: d.client ? 'Changes made for you' : 'Changes', text: String(c.total), onClick: pick('all'), sub: h('div', { class: 'l7-wn' }, agency ? `across ${c.brands} brand${c.brands === 1 ? '' : 's'}` : d.client ? 'with the reason' : `${c.matters} that matter`) }),
    tile({ label: 'Budgets', text: String(c.budget), onClick: c.budget ? pick('budget') : null, sub: h('div', { class: 'l7-wn' }, 'raised or lowered') }),
    tile({ label: 'Turned off', text: String(c.off), onClick: c.off ? pick('off') : null, sub: h('div', { class: 'l7-wn' }, 'ads and sets') }),
    tile({ label: 'New', text: String(c.fresh), onClick: c.fresh ? pick('new') : null, sub: h('div', { class: 'l7-wn' }, 'ads and sets') }),
    d.client ? null : tile({ label: 'No reason', text: String(noWhy), cls: noWhy ? 'cg7-warn' : '', onClick: noWhy ? pick('nowhy') : null, sub: h('div', { class: 'l7-wn' }, noWhy ? 'missing a why' : 'every change has one') })].filter(Boolean));

  const bar = h('div', { class: 'cg7-bar' });
  const list = h('section', { class: 'l7-card cg7-list', 'aria-label': 'Every change, newest first' });
  const drawBar = () => {
    bar.replaceChildren(...[
      !d.client && !agency && keyRows.length && keyRows.length < all.length
        ? seg({ items: [{ id: 'key', label: `Changes that matter ${keyRows.length}` }, { id: 'all', label: `Everything ${all.length}` }], value: key ? 'key' : 'all', label: 'Which changes', onChange: id => { key = id === 'key'; pageNo = 0; draw(); } }) : null,
      kind !== 'all' ? h('p', { class: 'cg7-showing' }, 'Showing ', h('b', null, kind === 'nowhy' ? 'changes with no reason' : (KINDS.find(k => k[0] === kind) || [0, ''])[1].toLowerCase()), btn('Show every change', { icon: 'close', onClick: () => { kind = 'all'; pageNo = 0; drawBar(); draw(); } })) : null].filter(Boolean));
    tiles.querySelectorAll('button.l7-tile').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === kind)));
  };
  const draw = () => {
    const rows = kind === 'nowhy' ? filterRows(all, { kind: 'all', key: false }).filter(r => !r.why) : filterRows(all, { kind, key });
    /* pages of 50 (audit 12-06: "Show all" made an endless list) */
    const pg = pageOf(rows, pageNo);
    pageNo = pg.page;
    const groups = dayGroups(pg.rows, ctx.brand && ctx.brand.tz);
    const go = n => () => { pageNo = n; draw(); list.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    list.replaceChildren(...[...(groups.length ? groups.map(g => day(g, d, ctx, o, draw, top)) : [stateBox({ kind: 'filtered', title: 'None of these on these dates', text: 'Pick another filter or a longer range at the top.' })]),
      pg.pages > 1 ? h('nav', { class: 'cg7-more', 'aria-label': 'Pages' }, btn('Newer', { icon: 'chevron-left', onClick: pg.page > 0 ? go(pg.page - 1) : null, disabled: pg.page === 0 }),
        h('span', { class: 'cg7-pg num' }, `${pg.from} to ${pg.to} of ${pg.total}`),
        btn('Older', { onClick: pg.page < pg.pages - 1 ? go(pg.page + 1) : null, disabled: pg.page >= pg.pages - 1 })) : null].filter(Boolean));
  };
  const label = (ctx.win && ctx.win.dates) || '';
  const foot = h('p', { class: 'cg7-foot' }, [label || null, d.agency && d.other ? `${d.other} small edits, like renames, left out` : null,
    d.capped ? 'Partial list' : null].filter(Boolean).join(' · '));
  [['all'], ['budget'], ['off'], ['new'], ['nowhy']].forEach(([k], i) => { const t = tiles.children[i]; if (t) t.dataset.k = k; });
  drawBar(); draw();
  page.append(rise(tiles, 0), bar, list, foot);
  el.replaceChildren(page);
}

function day(g, d, ctx, o, redraw, top) {
  const s = session();
  const agency = !ctx.brand;
  return h('div', { class: 'cg7-day' },
    h('div', { class: 'cg7-dh' }, h('h3', null, longDay(g.day)), h('span', { class: 'cg7-dn' }, `${g.rows.length} change${g.rows.length === 1 ? '' : 's'}`)),
    h('ol', { class: 'cg7-tl' }, g.rows.map(({ r, time }) => {
      const brand = ctx.brand || o.brandOf(r.brandId);
      const undoable = !d.client && !r.undone && canUndo(r, s, Date.now(), brand);
      const who = d.client ? '' : o.whoText(r, true);
      const open = () => o.openChange(r, d, ctx, redraw);
      const li = h('li', { class: 'cg7-e' + (r.app ? ' app' : '') + (r.undone ? ' undone' : '') },
        h('span', { class: 'cg7-dot', 'aria-hidden': 'true' }),
        h('div', { class: 'cg7-time num' }, time),
        h('div', { class: 'cg7-body' },
          h('button', { type: 'button', class: 'cg7-what', 'aria-label': 'Open: ' + plainWhat(r), title: r.what }, h('span', { class: 'cg7-plat', title: PLAT[r.platform] || 'Meta' }, svgNode(sourceLogo(r.platform || 'meta', 14))), h('b', null, plainWhat(r))),
          delta(r.what, top),
          h('div', { class: 'cg7-on' }, agency && r.brandName ? h('span', { class: 'cg7-brand' }, r.brandName) : null, h('span', { class: 'cg7-kind' }, r.level || catWord(r.cat)), r.name && !plainWhat(r).includes(r.name) ? h('span', { class: 'cg7-name' }, r.name) : null),
          r.items ? launchParts(r, d, ctx, o, redraw, brand, s) : null,
          r.why ? h('p', { class: 'cg7-why' }, r.why) : d.client ? null : h('p', { class: 'cg7-why none' }, ic('alert'), 'No reason written yet'),
          d.client ? null : h('div', { class: 'cg7-who' }, who ? h('span', null, who) : h('span', { class: 'quiet' }, 'Not named'), r.app ? h('span', { class: 'cg7-app' }, ic('check'), 'Made in the app') : null,
            r.undone ? h('span', { class: 'cg7-undone' }, 'Undone') : null)),
        undoable ? h('div', { class: 'cg7-act' }, btn('Undo', { icon: 'undo', aria: 'Undo: ' + r.what, onClick: e => { e.stopPropagation(); o.undo(r, ctx, redraw); } })) : null);
      li.querySelector('.cg7-what').addEventListener('click', open);
      return li;
    })));
}

/* a launch row's ads, folded: each keeps its own Undo (review of PR #544: the grouped row must not lose it) */
function launchParts(r, d, ctx, o, redraw, brand, s) {
  const noun = r.cat === 'new_adset' ? 'ad sets' : 'ads';
  return h('details', { class: 'cg7-parts' }, h('summary', null, `Show the ${r.count} ${noun}`),
    h('ul', null, r.items.map(x => {
      const can = !d.client && !x.undone && canUndo(x, s, Date.now(), brand);
      return h('li', null, h('span', { class: 'cg7-pn' + (x.undone ? ' undone' : '') }, x.name || x.what), x.undone ? h('span', { class: 'cg7-undone' }, 'Undone') : null,
        can ? btn('Undo', { icon: 'undo', aria: 'Undo: ' + (x.name || x.what), onClick: e => { e.stopPropagation(); o.undo(x, ctx, redraw); } }) : null);
    })));
}

let DONE = false;
function css() {
  if (DONE) return; DONE = true;
  addStyles('changes7', `
.l7.cg7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.cg7-ask { margin: 0 12px 4px; } .cg7-ask b { font-size: 16px; font-weight: 600; color: var(--ink); text-wrap: balance; }
.cg7-tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
.cg7-tiles .l7-tile { min-height: 0; }
.cg7-warn .l7-num { color: var(--ember); }
.cg7-bar { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; padding: 0 4px; }
.cg7-list { display: flex; flex-direction: column; gap: 8px; }
.cg7-day + .cg7-day { border-top: 1px solid var(--line); padding-top: 8px; }
.cg7-dh { display: flex; align-items: baseline; gap: 10px; padding: 12px 12px 2px; }
.cg7-dh h3 { margin: 0; font-size: 15px; font-weight: 600; color: var(--ink); }
.cg7-dn { font-size: var(--t1); color: var(--muted); }
.cg7-tl { list-style: none; margin: 0; padding: 0 12px 4px; position: relative; }
.cg7-e { position: relative; display: grid; grid-template-columns: 76px minmax(0, 1fr) auto; gap: 4px 16px; padding: 14px 0 14px 22px; border-top: 1px solid var(--line); align-items: start; }
.cg7-e:first-child { border-top: 0; }
.cg7-e::before { content: ''; position: absolute; left: 4px; top: 0; bottom: 0; width: 2px; background: var(--line); }
.cg7-e:first-child::before { top: 22px; } .cg7-e:last-child::before { bottom: calc(100% - 22px); }
.cg7-dot { position: absolute; left: 0; top: 18px; width: 10px; height: 10px; border-radius: 50%; background: var(--surface); box-shadow: inset 0 0 0 2px var(--line-strong); z-index: 1; }
.cg7-e.app .cg7-dot { background: var(--ink-2); box-shadow: 0 0 0 3px color-mix(in oklab, var(--ink) 10%, transparent); }
.cg7-time { font-size: var(--t1); color: var(--muted); padding-top: 3px; white-space: nowrap; }
.cg7-body { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.cg7-what { all: unset; cursor: pointer; display: inline-flex; align-items: flex-start; gap: 8px; color: var(--ink); font-size: 15px; line-height: 1.4; border-radius: 6px; }
.cg7-what b { font-weight: 600; }
.cg7-what:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
@media (hover: hover) { .cg7-what:hover b { text-decoration: underline; text-underline-offset: 3px; } }
.cg7-plat { display: inline-grid; place-items: center; width: 20px; height: 20px; flex: none; margin-top: 1px; }
.cg7-delta { display: inline-flex; align-items: center; gap: 10px; font: 600 var(--t2) var(--sans); font-variant-numeric: tabular-nums; color: var(--ink-2); }
.cg7-dv { color: var(--muted); } .cg7-dv.to { color: var(--ink); }
.cg7-dbar { position: relative; width: clamp(160px, 32vw, 420px); height: 8px; border-radius: 4px; background: var(--surface-2); overflow: hidden; }
.cg7-dbar i, .cg7-dbar b { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 4px; }
.cg7-dbar b { background: color-mix(in oklab, var(--ink) 22%, transparent); }
.cg7-delta.up .cg7-dbar b { background: color-mix(in oklab, var(--ink) 22%, transparent); }
.cg7-delta.up .cg7-dbar i { background: var(--ink-2); z-index: 1; }
.cg7-delta.down .cg7-dbar i { background: color-mix(in oklab, var(--ink) 22%, transparent); }
.cg7-delta.down .cg7-dbar b { background: var(--ink-2); z-index: 1; }
.cg7-dp { padding: 2px 8px; border-radius: var(--pill); background: var(--surface-2); color: var(--ink-2); }
.cg7-delta.up .cg7-dp { color: var(--ink); }
.cg7-on { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: var(--t1); color: var(--muted); }
.cg7-kind, .cg7-brand { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: var(--pill); background: var(--surface-2); color: var(--ink-2); font-weight: 600; }
.cg7-brand { color: var(--ink); }
.cg7-name { color: var(--ink-2); overflow-wrap: anywhere; }
.cg7-why { margin: 0; font-size: var(--t2); line-height: 1.5; color: var(--ink-2); max-width: 72ch; }
.cg7-why.none { display: inline-flex; gap: 6px; align-items: center; color: var(--muted); font-style: italic; }
.cg7-why.none .ic { width: 14px; height: 14px; color: var(--ember); }
.cg7-who { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; font-size: var(--t1); color: var(--muted); }
.cg7-who .quiet { font-style: italic; }
.cg7-app { display: inline-flex; gap: 4px; align-items: center; color: var(--ink-2); font-weight: 600; }
.cg7-app .ic { width: 14px; height: 14px; }
.cg7-undone { display: inline-flex; height: 22px; align-items: center; padding: 0 8px; border-radius: var(--pill); background: var(--surface-2); color: var(--ink-2); font-weight: 600; }
.cg7-e.undone .cg7-what b { text-decoration: line-through; text-decoration-color: var(--muted); }
.cg7-act { padding-top: 0; }
.cg7-more { display: flex; justify-content: center; align-items: center; gap: 12px; }
.cg7-pg { font-size: var(--t2); color: var(--muted); }
.cg7-parts summary { cursor: pointer; font-size: var(--t2); color: var(--ink-2); font-weight: 600; }
.cg7-parts ul { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.cg7-parts li { display: flex; align-items: center; gap: 10px; font-size: var(--t2); color: var(--ink-2); min-height: 32px; }
.cg7-pn { flex: 1; min-width: 0; overflow-wrap: anywhere; } .cg7-pn.undone { text-decoration: line-through; color: var(--muted); }
.cg7-count { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: var(--pill); background: var(--surface-2); color: var(--ink); font-weight: 600; }
.cg7-showing { margin: 0; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: var(--t2); color: var(--ink-2); }
.cg7-showing b { color: var(--ink); }
.cg7-tiles button.l7-tile[aria-pressed=true] { box-shadow: inset 0 0 0 2px var(--ink); }
.cg7-e.undone .cg7-delta { opacity: .5; }
.cg7-foot { margin: 0 12px; font-size: var(--t1); color: var(--muted); }
@media (max-width: 1100px) { .cg7-tiles { gap: 8px; } .cg7-tiles .l7-tile { padding: 12px; } .cg7-tiles .l7-lbl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } }
@media (max-width: 767px) {
  .cg7-tiles { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; margin: 0; padding: 2px 0 6px; scrollbar-width: none; }
  .cg7-tiles::-webkit-scrollbar { display: none; }
  .cg7-tiles > * { flex: 0 0 auto; width: 136px; scroll-snap-align: start; }
  .cg7-tiles { -webkit-mask-image: linear-gradient(90deg, #000 85%, transparent); mask-image: linear-gradient(90deg, #000 85%, transparent); }
  .cg7-dbar { width: 120px; }
  .cg7-e { grid-template-columns: minmax(0, 1fr); padding-left: 22px; }
  .cg7-time { padding-top: 0; }
  .cg7-act .l7-btn { width: 100%; justify-content: center; }
  .cg7-bar { overflow-x: auto; flex-wrap: nowrap; padding-bottom: 4px; }
}
`);
}
