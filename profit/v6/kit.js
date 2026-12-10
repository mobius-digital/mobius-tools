/* The kit: small functions that return DOM nodes. No state, no network, no number worked out here
   (a value is printed as the Metric gives it; fmt.js formats). Every part reads tokens.css through app.css.
   kit.js holds the primitives and re-exports every part in kit/. */

import { edgeFade } from './kit/edgefade.js';
import { icon, sourceLogo, sourceName } from './icons.js';
import { modelLabel, sourceTip } from './sources.js';
import { HOVER } from './motion.js';
import { pct, fmtValue, relativeTime, NONE } from './fmt.js';
import { CATALOG } from './defs.js';
import { isV7 } from './look.js';
import { markHover } from './kit/hovertip.js';

export * from './kit/overlay.js';
export * from './kit/charts.js';
export * from './kit/states.js';
export * from './kit/metric.js';
export * from './kit/dates.js';
export * from './kit/table.js';
export * from './kit/adcard.js';
export { mediaBox, playAd, playThumb, videoPlayer } from './kit/admedia.js';
export * from './kit/ember.js';
export { storeSalesMarkup, storeSalesBars, straightLineMarkup, straightLine } from './kit/storesales.js';
export * from './kit/blocks.js';
export * from './kit/tiles.js';
export * from './kit/panel.js';
export * from './kit/share.js';
export * from './kit/query.js';
export * from './kit/number.js';
export * from './kit/grain.js';
export * from './kit/gallery.js';
export * from './kit/bar.js';
export * from './kit/tile.js';
export * from './kit/registry.js';

/* ---------- DOM helpers ---------- */
const SVG_NS = 'http://www.w3.org/2000/svg';

/** h('div', { class: 'x', onClick: fn, style: { width: '4px' }, dataset: { id: 1 } }, child, 'text', [more]) */
export function h(tag, attrs, ...kids) { const el = document.createElement(tag); setAttrs(el, attrs); put(el, ...kids); return el; }
/** The same for SVG elements. */
export function s(tag, attrs, ...kids) { const el = document.createElementNS(SVG_NS, tag); setAttrs(el, attrs); put(el, ...kids); return el; }
function setAttrs(el, attrs) {
  if (!attrs) return;
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'html') el.innerHTML = v;
    else if (/^on[A-Z]/.test(k) && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
}
/** put(el, ...kids): append nodes and text, skipping null and false. Returns el. */
export function put(el, ...kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return el;
}
/** swap(el, ...kids): replace el's children, skipping null and false (replaceChildren would print them). */
export function swap(el, ...kids) { el.replaceChildren(); return put(el, ...kids); }
/** An SVG string (from icons.js) as a node. */
export function svgNode(str) { const t = document.createElement('template'); t.innerHTML = String(str).trim(); return t.content.firstChild; }
const SHEETS = new Map();
/** addStyles('id', css): a page's own rules, added once. */
export function addStyles(id, text) {
  if (SHEETS.get(id) === text) return;
  let el = document.getElementById(id);
  if (!el) { el = document.createElement('style'); el.id = id; document.head.append(el); }
  el.textContent = text; SHEETS.set(id, text);
}
export const ic = (name, cls) => svgNode(icon(name, cls));
let uid = 0;
export const nextId = (p = 'k') => p + '-' + (++uid);

/* ---------- tooltip (one shared bubble, 350ms open, warm for 300ms after) ---------- */
const TIP = { el: null, owner: null, openT: 0, closeT: 0, warmUntil: 0, scrolling: 0, keyHeld: false };
function tipEl() {
  if (TIP.el) return TIP.el;
  TIP.el = h('div', { class: 'tip', role: 'tooltip', id: 'kit-tip', hidden: true });
  document.body.append(TIP.el);
  addEventListener('scroll', () => { TIP.scrolling = Date.now(); hideTip(true); }, { passive: true, capture: true });
  addEventListener('keydown', e => { if (e.repeat) TIP.keyHeld = true; if (e.key === 'Escape') hideTip(true); });
  addEventListener('keyup', () => { TIP.keyHeld = false; });
  addEventListener('pointerdown', e => { TIP.touch = e.pointerType === 'touch'; }, { passive: true, capture: true });
  return TIP.el;
}
export function placeFloat(el, anchor, { placement = 'top', gap = 8 } = {}) {
  const r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : anchor;
  const w = el.offsetWidth, ht = el.offsetHeight, vw = innerWidth, vh = innerHeight;
  let top = placement === 'bottom' ? r.bottom + gap : r.top - ht - gap;
  if (top < 8) top = r.bottom + gap;
  if (top + ht > vh - 8) top = Math.max(8, r.top - ht - gap);
  let left = r.left + (r.width || 0) / 2 - w / 2;
  left = Math.max(8, Math.min(vw - w - 8, left));
  el.style.left = Math.round(left) + 'px'; el.style.top = Math.round(top) + 'px';
}
function showTip(owner, content, at) {
  const el = tipEl();
  swap(el, ...(Array.isArray(content) ? content : [content]).map(c => typeof c === 'string' ? h('span', null, c) : c));
  el.hidden = false; TIP.owner = owner;
  owner.setAttribute('aria-describedby', 'kit-tip');
  placeFloat(el, at || owner);
  el.classList.add('on');
}
function hideTip(now) {
  clearTimeout(TIP.openT);
  if (!TIP.el || TIP.el.hidden) return;
  const go = () => { if (TIP.owner) TIP.owner.removeAttribute('aria-describedby'); TIP.el.hidden = true; TIP.el.classList.remove('on'); TIP.warmUntil = Date.now() + HOVER.warm; TIP.owner = null; };
  clearTimeout(TIP.closeT);
  now ? go() : (TIP.closeT = setTimeout(go, HOVER.close));
}
/** tooltip(node, 'text' | Node | () => content, { delay, chart }): hover or focus shows it after 350ms. A chart mark
    (delay 0, or chart: true) in the new look uses the one chart box instead (kit/hovertip.js markHover): no delay,
    beside the mark, gone on leave, scroll, blur, a tab switch or Escape. The old look keeps this bubble. */
export function tooltip(node, content, { delay = HOVER.open, chart = false } = {}) {
  if ((chart || delay === 0) && isV7()) return markHover(node, content);
  const open = () => {
    if (TIP.keyHeld || Date.now() - TIP.scrolling < 150) return;
    clearTimeout(TIP.closeT); clearTimeout(TIP.openT);
    const c = typeof content === 'function' ? content() : content;
    if (c == null || c === '') return;
    const wait = Date.now() < TIP.warmUntil || (TIP.el && !TIP.el.hidden) ? 0 : delay;
    TIP.openT = setTimeout(() => showTip(node, c), wait);
  };
  node.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') open(); });
  node.addEventListener('pointerleave', () => hideTip());
  /* keyboard focus only: never on a programmatic focus (a sheet giving focus back) or a touch tap */
  node.addEventListener('focus', () => { let fv = false; try { fv = node.matches(':focus-visible'); } catch {} if (fv && !TIP.touch) open(); });
  node.addEventListener('blur', () => hideTip());
  node.addEventListener('pointerdown', () => hideTip(true));
  return node;
}
export const tip = { show: showTip, hide: hideTip };

/* ---------- buttons ---------- */
/** button('Open orders', { kind: 'primary'|'secondary'|'ghost'|'danger', size: 'md'|'sm', icon, onClick, href, disabled, busy, title })
    A disabled button stays focusable (aria-disabled) so its reason can show in a tooltip. */
export function button(label, { kind = 'secondary', size = 'md', icon: ico, iconRight, onClick, href, disabled, busy, title, type = 'button', cls } = {}) {
  const c = `btn ${kind} ${size}${busy ? ' busy' : ''}${cls ? ' ' + cls : ''}`;
  const kids = [ico && ic(ico), busy && h('span', { class: 'spin', 'aria-hidden': 'true' }), label != null && h('span', { class: 'btn-l' }, label), iconRight && ic(iconRight)];
  const el = href && !disabled
    ? h('a', { class: c, href }, kids)
    : h('button', { class: c, type, 'aria-disabled': disabled || busy ? 'true' : null, 'aria-busy': busy ? 'true' : null }, kids);
  el.addEventListener('click', e => { if (disabled || busy) { e.preventDefault(); return; } onClick && onClick(e); });
  if (title) tooltip(el, title);
  return el;
}
/** iconButton('close', { label: 'Close', onClick }): the label is the aria-label and the tooltip. */
export function iconButton(name, { label, onClick, size = 'md', kind = 'ghost', disabled, pressed } = {}) {
  const el = h('button', { class: `btn icon ${kind} ${size}`, type: 'button', 'aria-label': label, 'aria-disabled': disabled ? 'true' : null, 'aria-pressed': pressed == null ? null : String(!!pressed) }, ic(name));
  el.addEventListener('click', e => { if (disabled) return; onClick && onClick(e); });
  if (label) tooltip(el, label);
  return el;
}

/* ---------- small parts ---------- */
const TONE_ICON = { good: 'check', bad: 'alert', warn: 'alert' };
/** pill('good' | 'warn' | 'bad' | 'brand' | 'quiet' | 'ai', 'Under goal') */
export function pill(tone, text) { return h('span', { class: 'pill ' + (tone || 'quiet') }, tone === 'ai' && ic('ai'), text); }
/** statusDot('good', 'Live'): a dot and a word; never color alone. */
export function statusDot(tone, text) { return h('span', { class: 'sdot ' + (tone || 'quiet') }, h('i', { 'aria-hidden': 'true' }), text); }
/** count(3) a small ember count pill; count(3, 'quiet') a neutral one. */
export function count(n, tone) { return n == null ? null : h('span', { class: 'count ' + (tone || 'brand'), 'aria-label': n + ' to do' }, String(n)); }

const KIND_WORD = { previous: 'vs previous period', year: 'vs previous year' };
/** delta(compare): arrow, signed percent and the words for screen readers. Green or crimson only when
    compare.better says so; neutral ink when it is null. */
export function delta(compare, { format } = {}) {
  if (!compare) return null;
  const d = compare.deltaPct;
  if (d == null || !isFinite(d)) return h('span', { class: 'delta none' }, h('span', { class: 'sr' }, 'No compare value'), '');
  const up = d > 0, flat = Math.abs(d) < 0.0005;
  const tone = compare.better === true ? 'good' : compare.better === false ? 'bad' : 'flat';
  const word = flat ? 'flat' : (up ? 'up ' : 'down ') + pct(Math.abs(d), { digits: Math.abs(d) < 0.1 ? 1 : 0 });
  const vs = KIND_WORD[compare.kind] || 'vs compare';
  const el = h('span', { class: 'delta ' + tone },
    !flat && ic(up ? 'arrow-up' : 'arrow-down'),
    h('span', { 'aria-hidden': 'true' }, flat ? '0%' : pct(Math.abs(d), { digits: Math.abs(d) < 0.1 ? 1 : 0 })),
    h('span', { class: 'sr' }, `${word} ${vs}`));
  if (compare.value != null) tooltip(el, `${vs[0].toUpperCase() + vs.slice(1)}: ${fmtValue(compare.value, format || 'count')}${compare.window ? ' (' + compare.window.dates + ')' : ''}`);
  return el;
}

/** srcIcon(source | id, { size, key, formula, tip }): THE source icon on a number (Cole 11-30, fix 5). A focusable
    span (tabindex 0, role img, aria-label) holding the logo, with a hover and keyboard focus tooltip that says where
    the number comes from and how it is worked out (sources.js sourceTip): the app icon on New customer MER reads
    "Calculated by <app>: new customer sales / ad spend". key: a catalog metric (its formula); tip: the whole text. */
export function srcIcon(source, { size = 14, key, formula, tip: text } = {}) {
  const s = typeof source === 'string' ? { id: source } : source;
  if (!s || !s.id) return null;
  const name = s.name || sourceName(s.id);
  const how = formula !== undefined ? formula : key && CATALOG[key] ? CATALOG[key].formula : null;
  const say = text || sourceTip({ id: s.id, formula: how, note: s.note, name });
  const el = h('span', { class: 'srci', tabindex: '0', role: 'img', 'aria-label': `Source: ${name}. ${say}`, dataset: { src: s.id } }, svgNode(sourceLogo(s.id, size)));
  tooltip(el, () => [h('b', null, name), h('span', { class: 'tip-m' }, say)]);
  /* the icon sits inside clickable tiles and rows: a click or a key on it only shows the tip */
  el.addEventListener('click', e => e.stopPropagation());
  el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); } });
  return el;
}

/** sourceBadge(source, { size, label }): the logo, a tooltip with the name and the note. */
export function sourceBadge(source, { size = 14, label = false } = {}) {
  if (!source) return null;
  const name = source.name || sourceName(source.id);
  const el = h('span', { class: 'srcb' + (label ? ' lab' : ''), tabindex: label ? null : '0', 'aria-label': label ? null : 'Source: ' + name },
    svgNode(sourceLogo(source.id, size)), label && h('span', null, name));
  tooltip(el, () => [h('b', null, name), h('span', { class: 'tip-m' }, sourceTip({ id: source.id, note: source.note, name }))]);
  return el;
}

/* Model names come from sources.js modelLabel: the platform's own model reads 'Meta' on a Meta number. */
const platformOfKey = key => (/^(meta|google|tiktok)_/.exec(String(key || '')) || [])[1] || null;
/** modelName('platform', 'meta') -> 'Meta'; modelName('tw_pixel') -> 'Triple Whale pixel'. */
export const modelName = (id, platform) => (id ? modelLabel(id, platform) : '');
/** The model name for a Metric (its key names the platform). */
export const metricModel = m => (m && m.attribution ? modelName(m.attribution, platformOfKey(m.key)) : '');
/** sourceLine(metric): logo, window label, as-of, and the attribution model on attributed numbers. */
export function sourceLine(metric, { now = Date.now() } = {}) {
  if (!metric) return null;
  const w = metric.window;
  /* the new look prints no read time in a block (the top Refresh carries it) */
  const parts = [w && w.label, metricModel(metric), !isV7() && metric.asOf && relativeTime(metric.asOf, now)].filter(Boolean);
  return h('span', { class: 'srcline' + (metric.state === 'stale' ? ' stale' : '') }, sourceBadge(metric.source, { size: 12 }), h('span', null, parts.join(' · ')));
}

/* ---------- choice controls ---------- */
const norm = it => typeof it === 'string' ? { id: it, label: it } : it;
/** segmented([{ id, label }], 'id', onPick): a radio group. The picked item gets the ember tint. */
export function segmented(items, active, onPick, { label = 'Options', size = 'md' } = {}) {
  const box = h('div', { class: 'seg ' + size, role: 'radiogroup', 'aria-label': label });
  let cur = active;
  const draw = () => box.querySelectorAll('button').forEach(b => { const on = b.dataset.id === cur; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  const pick = id => { cur = id; draw(); onPick && onPick(id); };
  items.map(norm).forEach(it => box.append(h('button', { type: 'button', role: 'radio', dataset: { id: it.id }, onClick: () => pick(it.id) }, it.icon && ic(it.icon), it.label)));
  box.addEventListener('keydown', e => {
    const all = [...box.querySelectorAll('button')], i = all.findIndex(b => b.dataset.id === cur);
    const j = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % all.length : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i - 1 + all.length) % all.length : -1;
    if (j < 0) return; e.preventDefault(); pick(all[j].dataset.id); all[j].focus();
  });
  draw();
  box.set = id => { cur = id; draw(); };
  return box;
}
/** tabs([{ id, label, count }], 'id', onPick): a tab list with the ember underline. Does not animate. */
export function tabs(items, active, onPick, { label = 'Sections', controls } = {}) {
  const box = h('div', { class: 'tabs', role: 'tablist', 'aria-label': label });
  let cur = active;
  const draw = () => box.querySelectorAll('[role=tab]').forEach(b => { const on = b.dataset.id === cur; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  const pick = id => { cur = id; draw(); onPick && onPick(id); };
  items.map(norm).forEach(it => box.append(h('button', { type: 'button', role: 'tab', id: (controls || 'tab') + '-' + it.id, 'aria-controls': controls || null, dataset: { id: it.id }, onClick: () => pick(it.id) }, it.label, it.count != null && count(it.count, 'quiet'))));
  box.addEventListener('keydown', e => {
    const all = [...box.querySelectorAll('[role=tab]')], i = all.findIndex(b => b.dataset.id === cur);
    const j = e.key === 'ArrowRight' ? (i + 1) % all.length : e.key === 'ArrowLeft' ? (i - 1 + all.length) % all.length : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : -1;
    if (j < 0) return; e.preventDefault(); pick(all[j].dataset.id); all[j].focus();
  });
  draw();
  box.set = id => { cur = id; draw(); };
  return edgeFade(box);
}

/** field({ label, hint, error, ...input attrs }): a labeled text input. The hint and error sit under it. */
export function field({ label, hint, error, id = nextId('f'), ...attrs } = {}) {
  const hintId = hint || error ? id + '-h' : null;
  const input = h('input', { class: 'inp', id, type: 'text', 'aria-describedby': hintId, 'aria-invalid': error ? 'true' : null, ...attrs });
  return h('div', { class: 'field' + (error ? ' err' : '') },
    h('label', { for: id }, label),
    input,
    (hint || error) && h('div', { class: 'field-h', id: hintId }, error ? [ic('alert'), error] : hint));
}
/** toggle({ label, checked, onChange }): a switch. The whole row is the hit area. */
export function toggle({ label, checked = false, onChange, disabled } = {}) {
  const sw = h('button', { type: 'button', role: 'switch', class: 'sw', 'aria-checked': String(!!checked), 'aria-disabled': disabled ? 'true' : null }, h('i', { 'aria-hidden': 'true' }));
  const row = h('label', { class: 'tgl' }, sw, h('span', null, label));
  sw.addEventListener('click', () => { if (disabled) return; const v = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', String(v)); onChange && onChange(v); });
  return row;
}
/** checkbox({ label, checked, onChange }): a box and its label, no dead zone between them. */
export function checkbox({ label, checked = false, onChange, id = nextId('cb'), disabled } = {}) {
  const box = h('input', { type: 'checkbox', class: 'cbx', id, checked: checked || null, disabled: disabled || null });
  box.addEventListener('change', () => onChange && onChange(box.checked));
  return h('label', { class: 'cbl', for: id }, box, h('span', null, label));
}

/** card({ title, note, action, flush }, ...kids) */
export function card({ title, note, action, flush, cls, hero } = {}, ...kids) {
  return h('section', { class: 'card' + (flush ? ' flush' : '') + (hero ? ' hero' : '') + (cls ? ' ' + cls : '') },
    (title || action) && h('header', { class: 'card-h' }, h('div', null, title && h('h3', null, title), note && h('p', { class: 'card-n' }, note)), action),
    kids);
}
/** section({ title, source, action, id }, ...kids): a titled band of cards. */
export function section({ title, source, action, id, note } = {}, ...kids) {
  return h('section', { class: 'band', id },
    (title || action) && h('header', { class: 'band-h' }, h('h2', null, title), source && sourceBadge(source, { label: true, size: 14 }), note && h('span', { class: 'band-n' }, note), h('span', { class: 'sp' }), action),
    kids);
}
/** avatar({ name, photo }, { size }): a photo, or initials on a warm tile. */
export function avatar(person, { size = 28 } = {}) {
  const name = (person && person.name) || '';
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
  const st = { width: size + 'px', height: size + 'px', fontSize: Math.max(11, Math.round(size * 0.4)) + 'px' };
  return person && person.photo
    ? h('img', { class: 'ava', src: person.photo, alt: name, width: size, height: size, style: st })
    : h('span', { class: 'ava', role: 'img', 'aria-label': name || 'Person', style: st }, ini);
}
/** defined(node, 'store_mer'): the hover definition from CATALOG, after 350ms. */
export function defined(node, key, { includes, source } = {}) {
  node.classList.add('defined');
  if (!node.hasAttribute('tabindex') && !/^(BUTTON|A|INPUT)$/.test(node.tagName)) node.tabIndex = 0;
  tooltip(node, () => {
    const d = (CATALOG && CATALOG[key]) || null;
    if (!d) return null;
    return [h('b', null, d.label), d.definition && h('span', null, d.definition), d.formula && h('span', { class: 'tip-f' }, d.formula),
      source && h('span', { class: 'tip-m' }, 'Source: ' + (source.name || sourceName(source.id))), includes && h('span', { class: 'tip-m' }, includes)].filter(Boolean);
  });
  return node;
}

/** The formatted value of a metric, or the empty word. */
export const valueText = (value, format, opts) => value == null ? NONE : fmtValue(value, format, opts);
