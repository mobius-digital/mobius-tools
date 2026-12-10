/* The metric panel: click any number, see what it is made of. Bars / Comparison / Breakdown / Orders, with the
   formula, the source, the window and the as-of, a compare picker, a breakdown picker and the share menu. It reads
   the same Metric the tile read (metrics.js), so a tile and its panel cannot disagree. Read only: every number comes
   through metrics.js and data.js read() (GET); nothing here sends anything.

   Open it:
     import { openMetric } from '../metric/index.js';  openMetric('store_mer')            (brand and window: the page's)
     openMetric('meta_roas', { brand, win, tab: 'breakdown', compare: 'year', model: 'tw_first' })
     window.dispatchEvent(new CustomEvent('lx:metric', { detail: { key: 'ad_spend' } }))  (no import needed)
     #/brand/<slug>/home?panel=store_mer&sview=comparison&scmp=year                    (a shared link)
   Importing this module once (app.js) is what makes the event and the address open it on every page. */

import { edgeFade } from '../../kit/edgefade.js';
import { srcIcon, h, ic, svgNode, addStyles, toast, tooltip, select, lineArea, grainChart, dayTag, bigNumber, grainToggle, grainLabel, bucketLabel, bucketTick, breakdownPicker, attributionPicker, shareButton, openPanel, panelOpen, queryNow } from '../../kit.js';
import * as M from '../../metrics.js';
import { callsFor } from '../../calls.js';
import { modeFor } from '../../modes.js';
import { currentContext } from '../../router.js';
import { CATALOG } from '../../defs.js';
import { fmtValue, datesLabel, relativeTime } from '../../fmt.js';
import { APP_NAME } from '../../config.js';
import { sourceLogo } from '../../icons.js';
import { windowFor, choice, compareWindow, localDate } from '../../window.js';
import { attribution, pickerModels, modelLabel, withModel } from '../../sources.js';
import { addsUp } from '../../kit/layout.js';
import { changeChip, betterOf as betterDir } from '../../kit/tile.js';
import { hbar, BAR } from '../../kit/bar.js';
import { title as titleOf } from '../../defs.js';
import { pointName } from '../../kit/ember.js';
import { CSS } from './styles.js';
import { isV7 } from '../../look.js';
import { mountV7, V7_CSS } from './v7.js';
import { dayBars, goalBullet, chartOrTable } from './bars.js';
import { breakEvenFor } from '../../goals.js';
import { infoFor, isMetricKey, tabsFor, compareOptions, okCompare, goodFlag, goalText, farFromGoal, comparisonRows, maxAbs, withThen, changeAddsUp,
  flattenTo, DEPTH, orderStrip, daysToOrder, csvOf, readPanelQuery, writePanelQuery, PLATFORM_NAME, signedSum, plainNote, gapRow, gapSummary, roundTol,
  fmtSigned, ratioSeries, wholeOf, thinSample, holder, goalHref, dateWithYear, showNum, bucketKind, panelGrain, grainRows, partsMatch, changesByBucket, ratioText, minusSign, winText, failedPlatforms } from './logic.js';

/* the source icon (kit.js srcIcon): an id or a Source; focusable, its tooltip says where the number comes from and how
   it is worked out (key: the catalog metric for its formula) */
const logo = (s, size = 14, key) => (s ? srcIcon(s, { size, key }) : null);
/* one day, today, by the hour: sales and spend draw their own hours; MER draws its two parts stacked */
const HOURLY = new Set(['store_sales', 'store_mer', 'ad_spend']);
/** The width the charts are drawn at: the view's own width, so SVG labels keep their size on a phone. */
const viewW = () => { const v = S && S.body && S.body.querySelector('.mx-view'); const w = (v && v.clientWidth) || (S && S.body && S.body.clientWidth - 40) || 700; return Math.max(280, Math.min(1100, Math.round(w))); };
const PERDAY_GOAL = new Set(['ratio', 'money_precise']);
const timeOf = iso => { const t = Date.parse(iso); return isFinite(t) ? new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : null; };
const stamp = iso => { const t = Date.parse(iso); if (!isFinite(t)) return null; return Date.now() - t < 20 * 3600e3 ? timeOf(iso) : relativeTime(iso); };

/* The open panel's state. One holder: opening a second panel closes the first, and the first one's onClose may
   only clear its OWN state, never the panel that replaced it (that was a blank panel and a TypeError). */
const OPEN = holder();
let S = null;   // mirrors OPEN.get(), kept as a short name for the view code
let RUN = 0;    // one counter across every panel, so a slow read from a closed panel never matches a new one
let KEYBOARD = false;   // was the last input a key? (a mouse open does not put a focus ring on the close button)

/** Open the panel for a metric key. Returns the panel api, or null for a key the panel does not know. */
export function openMetric(key, o = {}) {
  const info = infoFor(key);
  if (!info) return null;
  addStyles('mx-styles', CSS);
  const ctx = currentContext();
  const brand = o.brand !== undefined ? o.brand : (ctx && ctx.brand) || 'all';
  const q = readPanelQuery(queryNow());
  const fromAddr = q.panel === key;
  const pageCmp = ctx && ctx.compare && ctx.compare !== 'none' ? ctx.compare : null;
  const st = {
    key, info, brand, o,
    win: o.win || (ctx && ctx.win) || windowFor(brand === 'all' ? null : brand, choice()),
    cmp: okCompare(o.compare || (fromAddr && q.cmp) || pageCmp || 'previous'),
    model: o.model || (fromAddr && q.model) || attribution(),
    view: o.tab || (fromAddr && q.view) || 'bars',
    by: (fromAddr && q.by) || info.breakdowns[0] || 'none',
    open: new Set(), run: 0, csv: null, m: null, fresh: false, grain: null,
  };
  if (!tabsFor(info).some(t => t.id === st.view)) st.view = 'bars';
  const label = titleOf(key) || (CATALOG[key] || {}).label || key;
  /* openPanel closes the open panel first (its onClose runs) and then draws this one synchronously, so the new
     state is taken before the call and the old onClose finds it is no longer the open one. */
  S = OPEN.take(st);
  const api = openPanel({ key, title: label, sub: winText(st.win), width: 760, tabs: [], more: false, render: body => { if (S === st) mount(body); },
    onClose: () => { if (OPEN.release(st)) { S = null; setTimeout(cleanAddress, 260); } } });
  api.el.classList.add('mx-panel');
  st.api = api;
  /* the kit focuses the close button on every open; on a mouse open move focus to the title instead (no ring) */
  if (!KEYBOARD) requestAnimationFrame(() => requestAnimationFrame(() => { const t = api.el.querySelector('.mp-title'); if (t && S === st) { t.tabIndex = -1; try { t.focus({ preventScroll: true }); } catch {} } }));
  /* Expand: 760 wide by default, the full width for the tree tables */
  const x = api.el.querySelector('.mp-x');
  if (x && innerWidth >= 768) {
    const ex = h('button', { type: 'button', class: 'rbtn mx-x2', 'aria-label': 'Expand the panel', 'aria-pressed': 'false' }, ic('columns'));
    ex.addEventListener('click', () => { const on = !api.el.classList.contains('mx-wide'); api.el.classList.toggle('mx-wide', on); ex.setAttribute('aria-pressed', String(on)); ex.setAttribute('aria-label', on ? 'Narrow the panel' : 'Expand the panel'); });
    x.before(ex);
  }
  writeAddress();
  return api;
}
function onRange() { if (!S) return; S.win = windowFor(S.brand === 'all' ? null : S.brand, choice()); S.api.setTitle(null, winText(S.win)); redraw(); }
function onModel(e) { if (!S || !S.info.attributed) return; S.model = (e && e.detail) || attribution(); redraw(); }
function redraw() { if (S && S.body) mount(S.body); }

/* ---------- the address: ?panel=<key>&sview=&scmp=&smodel=&sby= ---------- */
function writeAddress() {
  if (!S) return;
  const [path] = String(location.hash || '#/').split('?');
  const next = writePanelQuery(queryNow(), { view: S.view === 'bars' ? null : S.view, cmp: S.cmp === 'previous' ? null : S.cmp, model: S.info.attributed && S.model !== attribution() ? S.model : null, by: S.info.breakdowns.length && S.by && S.by !== S.info.breakdowns[0] ? S.by : null });
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (next ? '?' + next : '')); } catch {}
}
function cleanAddress() {
  if (S) return;
  const q = readPanelQuery(queryNow());
  if (q.panel) return;
  if (!q.view && !q.cmp && !q.model && !q.by) return;
  const [path] = String(location.hash || '#/').split('?');
  const next = writePanelQuery(queryNow(), { view: null, cmp: null, model: null, by: null });
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (next ? '?' + next : '')); } catch {}
}

/* ---------- reads (all through metrics.js) ---------- */
const optsNow = (extra = {}) => ({ compare: S.cmp, model: S.model, series: true, breakdown: true, goal: true, ...extra });
const read = (key, win, extra) => M.metric(key, S.brand, win || S.win, optsNow({ ...(S.fresh ? { fresh: true } : {}), ...extra }));
/** Retry and Read again: the same reads, past the cache. */
function readAgain() { if (!S) return; S.fresh = true; redraw(); }

/* ---------- mount: header, controls, tabs, view, footer ---------- */
async function mount(body) {
  if (!S) return;
  S.body = body;
  const my = S.run = ++RUN;
  /* v7 look (look.js): the same state and reads, drawn by pages/metric/v7.js */
  if (isV7()) {
    addStyles('mx-v7-styles', V7_CSS);
    const st = S;
    return mountV7(body, st, { read: k => read(k), redraw, writeAddress, again: readAgain, logo: (s, size) => logo(s, size) }).finally(() => { if (S === st && my === st.run) st.fresh = false; });
  }
  const top = h('div', { class: 'mx-top' });
  const view = h('div', { class: 'mx-view', role: 'tabpanel', id: 'mx-view', tabindex: '-1' });
  const foot = h('div', { class: 'mx-foot no-export' });
  const tabbar = h('div', { class: 'mx-tabbar' });
  const root = h('div', { class: 'mx' }, top, tabbar, view, foot);
  const old = body.firstChild && body.firstChild.classList && body.firstChild.classList.contains('mx') ? body.firstChild : null;
  const oldView = old && old.querySelector('.mx-view');
  /* a redraw keeps the old view dimmed until the new one is ready: no skeleton, no blank */
  if (oldView && oldView.childElementCount) oldView.classList.add('dim');
  else { view.append(skel()); body.replaceChildren(root); }
  let m;
  try { m = await read(S.key); } catch (e) {
    m = null; if (!S || my !== S.run) return;
    S.fresh = false;
    body.replaceChildren(h('div', { class: 'mx' }, errorBox('Could not load this number.', e)));
    return;
  }
  if (!S || my !== S.run) return;
  /* break-even: Store MER's is computed from this window's costs (goals.js, the one Plan > Profit shows); a quiet tick when the brand has one */
  let be = null;
  if ((S.key === 'store_mer' || S.key === 'new_customer_mer') && S.brand && S.brand !== 'all') { try { const b = await breakEvenFor(S.brand, S.key, { win: S.win }); be = b && b.value != null ? b.value : null; } catch {} }
  if (!S || my !== S.run) return;
  /* a total or ratio built on ad spend is not a number to print while a platform's own spend read failed (Home's
     "Incomplete" rule): no ratio, no delta, no goal, no bars until it loads */
  let short = [];
  if (spendBuilt(S.key) && S.brand && S.brand !== 'all') { try { short = await spendShort(S.brand, S.win); } catch {} }
  if (!S || my !== S.run) return;
  S.m = m; S.be = be; S.short = short;
  const keep = oldView && oldView.childElementCount ? oldView : null;
  top.append(header(m), controls(m));
  tabbar.append(tabsRow());
  if (keep) { keep.remove(); root.replaceChild(keep, view); }
  body.replaceChildren(root);
  placeInd();
  partNotes(top.querySelector('.mx-hd'), m, my);
  drawView(keep || view, m, my, { keep: !!keep });
  footer(foot, m);
}
/** Keys whose number is ad spend or is built on it. */
const spendBuilt = key => key === 'ad_spend' || !!((infoFor(key) || {}).parts || []).includes('ad_spend');
/** The connected ad platforms whose own spend read failed in this window (names), from the same cached reads
    metrics.adSpend makes. */
async function spendShort(brand, win) {
  const on = p => !Array.isArray(brand.connections) || brand.connections.includes(p);
  const list = ['meta', 'google', 'tiktok'].filter(on);
  const got = await Promise.all(list.map(p => M.platformSpend(brand, p, win, { compare: 'none', breakdown: false, series: false }).catch(() => ({ state: 'error' }))));
  return failedPlatforms(list.map((id, i) => ({ id, state: got[i] && got[i].state })));
}
const shortText = () => S.short.join(' and ') + ' spend did not load in full for ' + S.win.dates;
/** The view for a number with a missing part: the reason, and where the parts that did load are. */
const incompleteView = m => [h('div', { class: 'mx-incv', role: 'note' },
  h('p', null, shortText() + ', so ' + m.label + ' would leave it out. The chart comes back when it loads.'),
  S.info.breakdowns && S.info.breakdowns.length || m.breakdown ? h('p', { class: 'mx-note' }, 'Breakdown lists the spend that did load.') : null)];
/** Every ratio inside a chart the kit drew (legend, marks, axis) at 2 decimals (fix 1). */
function ratiosIn(el) {
  if (!el || typeof document === 'undefined') return el;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const list = []; while (w.nextNode()) list.push(w.currentNode);
  list.forEach(t => { if (/\dx\b/.test(t.nodeValue)) t.nodeValue = ratioText(t.nodeValue); });
  return el;
}

/** An error with Retry: the header and the other tabs stay usable; Retry reads past the cache. */
function errorBox(text, e) {
  const retry = h('button', { type: 'button', class: 'btn secondary sm' }, ic('refresh'), 'Retry');
  retry.addEventListener('click', readAgain);
  return h('div', { class: 'mx-err', role: 'alert' }, h('p', null, text), e && e.message ? h('small', null, plainNote(e.message)) : null, retry);
}

/** The Triple Whale vs platforms spend gap (metrics.js spendGap): an info icon whose hover and focus tip says the
    gap and its plain cause, only when the gap is over 5% (Cole 11-30, fix 7). Never a visible line. */
function gapIcon(m) {
  const g = m && m.gap;
  if (!g || !g.show || !g.note) return null;
  const el = h('span', { class: 'mx-gapi', tabindex: '0', role: 'img', 'aria-label': 'Spend check: ' + g.note }, ic('info'));
  tooltip(el, () => [h('b', null, 'Spend check'), h('span', { class: 'tip-m' }, g.note)]);
  return el;
}

function header(m) {
  const f = m.format, cur = m.currency;
  const F = v => showNum(v, f, { cur });
  const def = m.definition && (m.definition.formula || m.definition.text);
  const hd = h('div', { class: 'mx-hd' });
  const isFormula = m.breakdown && m.breakdown.kind === 'formula';
  hd.append(h('div', { class: 'mx-def' }, isFormula ? null : logo(m.source, 14, m.key), gapIcon(m), h('span', null, (isFormula ? [def] : [m.source && m.source.name, def]).filter(Boolean).join(' · '))));
  const c = m.compare;
  const today = S.win.preset === 'today';
  const short = S.short && S.short.length ? S.short : null;
  /* the delta chip with the minus glyph (U+2212), the same sign fmtSigned uses */
  const chip = c && c.value != null && !short ? changeChip({ key: m.key, change: c.deltaPct, label: 'vs ' + (c.window && c.window.dates) }) : null;
  if (chip) { const w = document.createTreeWalker(chip, NodeFilter.SHOW_TEXT); while (w.nextNode()) w.currentNode.nodeValue = minusSign(w.currentNode.nodeValue); }
  const val = short
    ? h('div', { class: 'mx-val' }, h('span', { class: 'mx-inc mx-inc-lg', tabindex: '0', title: shortText() + ', so the number would leave that spend out.' }, ic('alert'), 'Incomplete'), h('span', { class: 'mx-was' }, shortText()))
    : h('div', { class: 'mx-val' },
      bigNumber({ value: m.value, format: f, cur, size: 'panel', label: m.label }),
      chip,
      c && c.value != null ? h('span', { class: 'mx-was' }, 'was ', h('b', null, F(c.value)), h('span', { class: 'mx-hidephone' }, ' · ' + (c.window ? c.window.label + ', ' + c.window.dates : ''))) : null,
      today ? h('span', { class: 'mx-chip mx-sofar' }, 'So far today') : null);
  const thin = thinSample(m.key, m);
  if (thin != null) val.append(h('span', { class: 'mx-chip mx-thin' }, ic('alert'), thin + (thin === 1 ? ' customer' : ' customers') + ', thin sample'));
  const st = stamp(m.asOf);
  const asof = h('div', { class: 'mx-asof' + (m.state === 'stale' ? ' stale' : '') }, st ? 'Updated ' + st : 'Time of read not given');
  if (m.state === 'stale') { const again = h('button', { type: 'button', class: 'mx-again' }, 'Read again'); again.addEventListener('click', readAgain); asof.append(' ', again); }
  hd.append(val, asof);
  if (m.state && !['ok', 'partial_day', 'stale'].includes(m.state) && m.stateNote) { const row = h('div', { class: 'mx-state' + (m.state === 'error' ? ' err' : '') }, h('i'), h('span', null, plainNote(m.stateNote))); if (m.state === 'error') { const r = h('button', { type: 'button', class: 'mx-again' }, 'Retry'); r.addEventListener('click', readAgain); row.append(r); } hd.append(row); }
  /* Today: the picker says "Same hours yesterday"; when that read is not there, say so instead of a silent gap */
  if (today && !short && S.cmp !== 'none' && !(c && c.value != null)) hd.append(h('div', { class: 'mx-nogoal' }, (S.cmp === 'year' ? 'The same hours last year are' : 'The same hours yesterday are') + ' not read yet, so there is no compare for today.'));
  /* the goal: one bullet bar (goal and break-even ticks) and one sentence */
  const g = m.goal && m.goal.value != null ? m.goal : null;
  if (short) { /* nothing to hold against a goal until every part is in */ }
  else if (g && m.value != null) {
    const far = farFromGoal(m.value, g.value, m.key);
    hd.append(h('div', { class: 'mx-goalrow' },
      goalBullet({ value: m.value, goal: g.value, breakEven: S.be, format: f, label: m.label, width: 360, better: betterDir(m.key) }),
      h('div', { class: 'mx-goaltxt' }, goalText(m.value, g.value, m.key, f),
        far ? h('span', { class: 'mx-check' }, ' This far from goal is worth a check of the data.') : null,
        h('small', null, ratioText([g.name || 'Goal', g.source && (g.source.note || g.source.name)].filter(Boolean).join(' · '))))));
  } else if (S.info.group === 'ratio' || S.info.attributed) {
    const slug = S.brand && S.brand !== 'all' ? S.brand.slug : null;
    const link = goalHref(slug);
    hd.append(h('div', { class: 'mx-nogoal' }, 'No goal set for this number. ', link ? h('a', { href: link, class: 'mx-link' }, 'Set a goal') : 'Goals live in Brand settings.'));
  }
  /* the formula, each part its own panel; one line (it scrolls sideways on a phone rather than wrapping) */
  if (m.breakdown && m.breakdown.kind === 'formula') {
    const fr = h('div', { class: 'mx-frac', role: 'group', 'aria-label': 'How it is worked out' });
    m.breakdown.rows.forEach((r, i) => {
      if (i) fr.append(h('span', { class: 'mx-op', 'aria-hidden': 'true' }, r.op === '÷' ? '/' : r.op || '/'));
      const inner = [logo(r.source, 12, r.id), h('span', null, r.label), short && spendBuilt(r.id) ? h('b', { class: 'mx-inc-t' }, 'Incomplete') : h('b', null, showNum(r.value, r.format, { cur }))];
      if (isMetricKey(r.id)) { const b = h('button', { type: 'button', class: 'mx-part', 'aria-label': 'Open ' + r.label }, ...inner); b.addEventListener('click', () => openMetric(r.id, { brand: S.brand, win: S.win, compare: S.cmp, model: S.model })); fr.append(b); }
      else fr.append(h('span', { class: 'mx-part' }, ...inner));
    });
    hd.append(fr);
    if (m.key === 'store_mer') hd.append(h('div', { class: 'mx-nogoal mx-hidephone' }, 'Triple Whale shows ad spend over sales as a percent. This is the other way round: sales for each dollar of spend.'));
  }
  return hd;
}

/* A ratio whose part read came back short (a platform did not answer, the store's own spend disagrees): say so
   under the number, so a ratio is never shown as whole when one of its parts is not. */
async function partNotes(hd, m, my) {
  if (!hd || !S || !S.info.parts || (S.short && S.short.length)) return;
  const keys = S.info.parts.filter(k => k === 'ad_spend');
  for (const k of keys) {
    let pm; try { pm = await read(k, S.win, { compare: 'none', goal: false }); } catch { continue; }
    if (!S || my !== S.run || !pm || !pm.stateNote || pm.state === 'partial_day') continue;
    hd.querySelector('.mx-frac')?.after(h('div', { class: 'mx-state' }, h('i'), h('span', null, pm.label + ': ' + plainNote(pm.stateNote))));
  }
}

function controls(m) {
  const box = h('div', { class: 'mx-ctl', role: 'group', 'aria-label': 'Window and compare' });
  box.append(h('span', { class: 'mx-win', title: '' }, ic('calendar'), S.win.label && S.win.label !== S.win.dates ? [h('b', null, S.win.label + ':'), ' ' + S.win.dates] : h('b', null, S.win.dates)));
  const opts = compareOptions(S.win).map(o => { const w = o.value === 'none' ? null : compareWindow(S.win, o.value); return { value: o.value, label: o.label, note: w ? w.dates : null }; });
  box.append(select({ value: S.cmp, label: 'Compare', showLabel: true, size: 'sm', options: opts, onChange: v => { S.cmp = v; writeAddress(); redraw(); } }));
  if (S.info.attributed) {
    const models = pickerModels(S.info.platform, S.brand === 'all' ? null : S.brand);
    box.append(attributionPicker({ value: S.model, models, size: 'sm', onChange: v => { if ((models.find(x => x.id === v) || {}).disabled) return; S.model = v; writeAddress(); redraw(); } }));
  }
  return box;
}

function tabsRow() {
  const tabs = tabsFor(S.info);
  const row = edgeFade(h('div', { class: 'mx-tabs', role: 'tablist', 'aria-label': 'Views' }));
  tabs.forEach(t => {
    const b = h('button', { type: 'button', role: 'tab', id: 'mx-tab-' + t.id, 'aria-controls': 'mx-view', 'aria-selected': String(t.id === S.view), tabindex: t.id === S.view ? '0' : '-1' }, t.label);
    b.addEventListener('click', () => setView(t.id));
    row.append(b);
  });
  row.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const ids = tabs.map(t => t.id), i = ids.indexOf(S.view);
    setView(ids[(i + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]);
    row.querySelector('[aria-selected="true"]')?.focus();
  });
  row.append(h('i', { class: 'mx-ind', 'aria-hidden': 'true' }));
  return row;
}
/* the tab underline slides to the selected tab (transform, 180ms ease-out; none under reduced motion) */
function placeInd() {
  const row = S && S.body && S.body.querySelector('.mx-tabs'); if (!row) return;
  const ind = row.querySelector('.mx-ind'), on = row.querySelector('[aria-selected="true"]');
  if (!ind || !on) return;
  ind.style.width = Math.max(0, on.offsetWidth - 24) + 'px';
  ind.style.transform = `translateX(${on.offsetLeft + 12}px)`;
  if (!ind.dataset.on) requestAnimationFrame(() => { ind.dataset.on = '1'; });
}
function setView(id) {
  if (!S) return;
  S.view = id; writeAddress();
  S.body.querySelectorAll('.mx-tabs [role="tab"]').forEach(b => { const on = b.id === 'mx-tab-' + id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  placeInd();
  const v = S.body.querySelector('.mx-view');
  if (v) drawView(v, S.m, S.run);
  const f = S.body.querySelector('.mx-foot'); if (f) footer(f, S.m);
}

const skel = (n = 6) => h('div', { class: 'mx-sk', 'aria-hidden': 'true' }, Array.from({ length: n }, (_, i) => h('i', { style: { width: (60 + ((i * 37) % 40)) + '%' } })));
function drawView(view, m, my, { keep = false } = {}) {
  view.setAttribute('aria-labelledby', 'mx-tab-' + S.view);
  if (!keep) { view.classList.remove('dim'); view.replaceChildren(skel()); }
  S.csv = null;
  let fn = { bars: viewBars, comparison: viewComparison, breakdown: viewBreakdown, orders: viewOrders }[S.view] || viewBars;
  /* a number with a missing part draws no bars and no compare line: only the reason (Breakdown still lists what loaded) */
  if (S.short && S.short.length && (fn === viewBars || fn === viewComparison)) fn = incompleteView;
  Promise.resolve(fn(m)).then(kids => { if (!S || my !== S.run) return; S.fresh = false; view.classList.remove('dim'); view.replaceChildren(...[].concat(kids).filter(Boolean)); const f = S.body.querySelector('.mx-foot'); if (f) footer(f, S.m); })
    .catch(e => { if (!S || my !== S.run) return; S.fresh = false; view.classList.remove('dim'); view.replaceChildren(errorBox('Could not load this view.', e)); });
}

/* ---------- shared pieces ---------- */
async function changesByDay() {
  try {
    const c = await M.changes(S.brand, S.win);
    const tz = (S.brand && S.brand.tz) || undefined;
    const by = {};
    /* the team's changes only, counted the way Home and Reports count them (metrics changeSplit) */
    const team = M.changeSplit(c.rows || []).team;
    team.forEach(r => { const d = localDate(tz, Date.parse(r.at)); (by[d] = by[d] || []).push(r); });
    return { by, rows: team, capped: c.capped, state: c.state };
  } catch { return { by: {}, rows: [], state: 'error' }; }
}
/** A wide table: the first column stays put at every width, with a shadow on its edge once the rows scroll under it. */
function stickyTable(table) {
  const w = h('div', { class: 'mx-tw mx-stick' }, table);
  const mark = () => w.classList.toggle('mx-scrolled', w.scrollLeft > 2);
  w.addEventListener('scroll', mark, { passive: true });
  return w;
}
const legend = items => h('div', { class: 'mx-legend', 'aria-hidden': 'true' }, items.filter(Boolean).map(([cls, t]) => h('span', null, h('i', { class: cls }), t)));
const cmpLabel = m => (m.compare && m.compare.window ? m.compare.window.label + ', ' + m.compare.window.dates : 'Compare');

/* ---------- Bars ---------- */
/* The grain follows the range (Cole fix 4): one day by the hour (bars with the Store MER so far line on a desktop, plain bars on a phone), 2 to 31 days by
   day, 32 to 120 days by day with a Day/Week switch (Week first from 90), 121 days and up by week with Week/Month.
   A ratio's week is its parts' week (sum over sum), never a mean of the daily ratios. */
const isPhone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 480px)').matches;
async function viewBars(m) {
  const f = m.format;
  const hourly = S.win.from === S.win.to && HOURLY.has(m.key) && S.brand && S.brand !== 'all';
  const g = panelGrain(S.win, S.grain, S.info, { hourly });
  const toggle = () => { const t = grainToggle({ info: g, onChange: v => { S.grain = v; setView('bars'); } }); if (t) t.classList.add('no-export', 'mx-grain'); return t; };
  /* one day (today or a closed day): by the hour, from the hourly read (metrics.dayHours), with the compare day's
     same hours as a dashed step line and, for store MER, Store MER so far, rebased to the day's Store MER. The
     Store sales (or Ad spend) row is the hero's gradient bars by hour (Cole 11-30, fix 1); the spend row under it
     is the same bar. */
  if (g.grain === 'hour') {
    const day = S.win.to;
    const cd = S.cmp && S.cmp !== 'none' ? M.compareDay(day, S.cmp) : null;
    const [d, c] = await Promise.all([M.dayHours(S.brand, day), cd ? M.dayHours(S.brand, cd).catch(() => null) : Promise.resolve(null)]);
    if (d && d.sales) {
      const W = viewW();
      const isToday = S.win.preset === 'today' || !!d.today;
      const now = isToday ? d.now : null;
      const pickSrc = m.key === 'ad_spend' ? (d.spendSource || d.source) : d.source;
      const src = [pickSrc && pickSrc.name, stamp(d.asOf) && 'read ' + stamp(d.asOf)].filter(Boolean).join(' · ');
      const cmpName = cd ? (m.compare && m.compare.window && m.compare.window.label) || pointName(cd) : null;
      const pick = m.key === 'ad_spend' ? 'spend' : 'sales';
      const hours = d[pick];
      const last = c && c[pick] ? c[pick] : null;
      const phone = isPhone();
      /* Store MER by the hour is its own row under the sales bars, on one hour axis with its own scale (small
         multiples, never a two-axis chart; the Today by hour decision) */
      const mer = m.key === 'store_mer' && d.mer ? M.rebaseMer(d.mer, m.value).mer : null;
      const title = pick === 'spend' ? 'Ad spend' : 'Store sales';
      const goalV = m.key === 'store_mer' && m.goal && m.goal.value != null ? m.goal.value : null;
      const chart = grainChart({ grain: 'hour', hours, lastWeek: last, mer: null, goal: null, breakEven: null, now, format: 'money', width: W, phone, ...HOUR_PAD,
        title: title + ' by hour', dayLabel: isToday ? 'Today' : dayTag(day), lastLabel: cmpName ? cmpName + (cd ? ', ' + pointName(cd) : '') : null }).el;
      /* every ratio the chart prints (goal, break-even, the MER axis) at 2 decimals (fix 1; asked of the kit) */
      ratiosIn(chart);
      /* a closed day on a phone: every hour in ember; the muted past plus one lit hour is for Today only
         (the kit lights the last bar when now is null; asked of the kit) */
      if (phone && !isToday) chart.classList.add('mx-closed');
      const lim = isToday && now != null ? now : 23;
      const spH = m.key === 'store_mer' && d.spend ? d.spend : null;
      const rows = hours.map((v, i) => ({ hour: i, v, c: last ? last[i] : null, s: spH ? spH[i] : null, m: mer ? mer[i] : null })).filter(r => r.hour <= lim);
      S.csv = { columns: [{ label: 'Hour', get: r => r.hour }, { label: pick === 'spend' ? 'Ad spend' : 'Store sales', get: r => r.v }, ...(last ? [{ label: cmpName || 'Compare', get: r => r.c }] : []), ...(spH ? [{ label: 'Ad spend', get: r => r.s }] : []), ...(mer ? [{ label: 'Store MER so far', get: r => r.m }] : [])], rows };
      const notes = [];
      if (cd && !last) notes.push('The compare day has no hourly numbers, so there is no compare line.');
      if (m.key === 'store_mer' && mer) notes.push('Store MER so far is the sales and spend by hour, scaled so it ends on the day’s Store MER.');
      /* the subtitle on its own line under the title, clear of the Chart / Table switch */
      const wv = wholeOf(rows.map(r => r.v), 'money'), wc = wholeOf(rows.map(r => r.c), 'money'), ws = wholeOf(rows.map(r => r.s), 'money');
      return [h('div', { class: 'mx-sec' }, h('div', { class: 'mx-h3 mx-h3s' }, h('span', null, title), h('small', null, [isToday ? 'Today' : pointName(day), grainLabel('hour')].filter(Boolean).join(', '), src ? h('span', { class: 'mx-chip mx-src-chip' }, src) : null)),
        chartOrTable(chart, { title, columns: [{ label: 'Hour', get: r => hourName(r.hour) }, { label: pick === 'spend' ? 'Ad spend' : 'Store sales', get: r => showNum(r.v, 'money', { whole: wv }) }, ...(last ? [{ label: cmpName || 'Compare', get: r => showNum(r.c, 'money', { whole: wc }) }] : []), ...(spH ? [{ label: 'Ad spend', get: r => showNum(r.s, 'money', { whole: ws }) }] : []), ...(mer ? [{ label: 'Store MER so far', get: r => showNum(r.m, 'ratio') }] : [])], rows })),
        m.key === 'store_mer' ? spendRow(d, c, { lim, W, phone, now, isToday, day, cmpName, cd }) : null,
        mer ? merRow(mer, { lim, goal: goalV, be: S.be, W, isToday, day }) : null,
        notes.length ? h('p', { class: 'mx-note' }, notes.join(' ')) : null];
    }
  }
  const series = m.series || [];
  if (!series.length) return [h('p', { class: 'mx-empty' }, m.value == null ? 'No days to show for ' + S.win.dates + '.' : 'This number has no day by day read yet.')];
  const goal = m.goal && m.goal.value != null && PERDAY_GOAL.has(f) ? m.goal.value : null;
  const be = S.be != null && f === 'ratio' ? S.be : null;
  const W = viewW();
  const [ch, bk] = await Promise.all([changesByDay(), buckets(m, g)]);
  const { kind, ms, same, isFormula, built, grain, gr } = bk;
  const byB = grain === 'week' || grain === 'month';
  /* one number rule: a one-day window's single bar IS the header number (a part day's daily spend read can be nearly
     empty, so the day's own ratio would read 60x against a 2.84x header) */
  const oneDayB = S.win.from === S.win.to;
  const rowsB = oneDayB && gr.rows.length === 1 ? [{ ...gr.rows[0], value: m.value }] : gr.rows, cmpB = gr.cmp && gr.cmp.some(p => p && p.value != null) ? gr.cmp : null;
  const partial = !!S.win.partial && rowsB.length > 0 && rowsB[rowsB.length - 1].to >= S.win.to;
  const logOk = ch.state !== 'error';
  const chg = logOk ? changesByBucket(ch.by, grain) : null;
  const gName = grainLabel(grain);
  const title = m.label + ' ' + gName;
  const nameOf = p => bucketLabel(p, grain) + (p.full === false ? ' (' + p.days + ' days)' : '');
  const out = [];
  const bars = dayBars({ series: rowsB, compare: cmpB, goal, goalLabel: goal != null ? 'Goal ' + showNum(goal, f) : null, breakEven: be, beLabel: be != null ? 'Break-even ' + showNum(be, f) : null,
    format: f, partialLast: partial, changes: chg, title, compareLabel: cmpLabel(m), width: W,
    ...(byB ? { tick: p => bucketTick(p, grain), tipLabel: nameOf, noWeekend: true } : {}) });
  const wNow = wholeOf(rowsB.map(p => p.value), f), wThen = wholeOf((cmpB || []).map(p => p && p.value), f);
  const tableCols = [{ label: byB ? (grain === 'week' ? 'Week' : 'Month') : 'Date', get: r => (byB ? nameOf(r) : pointName(r.date)) }, { label: m.label, get: r => showNum(r.value, f, { cur: m.currency, whole: wNow }) },
    cmpB ? { label: cmpLabel(m), get: r => showNum(r.then, f, { cur: m.currency, whole: wThen }) } : null,
    logOk ? { label: 'Changes', get: r => ((chg[r.date] || []).length || '') } : null].filter(Boolean);
  const rowsT = rowsB.map((p, i) => ({ ...p, then: cmpB && cmpB[i] ? cmpB[i].value : null }));

  /* a week or month missing days is hatched and named, so a short bucket never reads as a drop */
  const shortB = byB && rowsB.some(p => p.full === false && !(partial && p === rowsB[rowsB.length - 1])) ? (grain === 'week' ? 'Part week' : 'Part month') + ' (fewer days)' : null;
  out.push(h('div', { class: 'mx-sec' },
    h('div', { class: 'mx-h3' }, title, h('small', null, S.win.dates)),
    h('div', { class: 'mx-barhd' }, legend([['sw-b', 'This window'], cmpB ? ['sw-l', 'Dashed: ' + cmpLabel(m)] : null, goal != null ? ['sw-g', 'Goal ' + showNum(goal, f)] : null, be != null ? ['sw-be', 'Break-even ' + showNum(be, f)] : null, partial ? ['sw-h', 'Today so far'] : null, shortB ? ['sw-h', shortB] : null, logOk && ch.rows.length ? ['sw-c', 'Team changes (' + ch.rows.length + ')'] : null]), grain === g.grain ? toggle() : null),
    chartOrTable(bars, { title, columns: tableCols, rows: rowsT })));
  /* the days leave out a spend row with no daily split (Amazon ads): said next to the chart, so a bar never reads as wrong */
  if (m.seriesNote && !oneDayB) out.push(h('p', { class: 'mx-note' }, m.seriesNote.charAt(0).toUpperCase() + m.seriesNote.slice(1) + '. The header number includes it.'));
  /* the reason a ratio stays by day sits ABOVE the chart, where the eye is, not under the fold */
  if (grain !== g.grain) out.unshift(h('p', { class: 'mx-note' }, 'Shown by day: the day by day parts do not add up to the window total yet, so ' + (g.grain === 'week' ? 'weeks' : 'months') + ' cannot be worked out.'));
  if (!logOk) out.push(h('p', { class: 'mx-note' }, 'The change log could not be read, so the change lane is left out.'));
  else if (!ch.rows.length) out.push(h('p', { class: 'mx-note' }, 'No team changes in this window.'));
  if (S.cmp !== 'none' && m.compare && m.compare.value != null && !cmpB) out.push(h('p', { class: 'mx-note' }, 'The day by day compare is not read yet for this number, so there is no dashed compare line. The total compare is in the header.'));
  if (built && !byB) out.push(h('p', { class: 'mx-note' }, 'The dashed line is each compare day worked out from its two parts.'));
  if (isFormula) {
    const rows = [];
    ms.forEach((pm, i) => {
      if (!pm || !pm.series || !pm.series.length || !same[i]) return;
      const pr = byB ? grainRows({ grain, kind: 'sum', series: pm.series, from: S.win.from, to: S.win.to }).rows : pm.series;
      rows.push(h('div', { class: 'mx-prow' }, h('div', { class: 'pl' }, h('span', null, logo(pm.source, 12, pm.key), pm.label), h('b', null, showNum(pm.value, pm.format, { cur: m.currency }))),
        dayBars({ series: pr, format: pm.format, small: true, height: 52, labels: true, title: pm.label + ' ' + gName, unit: byB ? grain : 'day', width: W < 480 ? W : Math.max(200, W - 160), ...(byB ? { tick: p => bucketTick(p, grain), tipLabel: nameOf, noWeekend: true } : {}) })));
    });
    if (rows.length) out.push(h('div', { class: 'mx-sec' }, h('div', { class: 'mx-h3' }, 'The parts, ' + gName), h('div', { class: 'mx-parts' }, rows)));
    out.push(h('p', { class: 'mx-note' }, h('b', null, showNum(m.value, m.format)), ' is the whole window: the total of one part over the total of the other, not the average of the ' + (grain === 'week' ? 'weeks' : grain === 'month' ? 'months' : 'days') + '.'));
  }
  S.csv = { columns: [{ label: byB ? 'Starts' : 'Date', get: r => r.from || r.date }, ...(byB ? [{ label: 'Ends', get: r => r.to }] : []), { label: m.label, get: r => r.value }, cmpB ? { label: cmpLabel(m), get: r => r.then } : null].filter(Boolean), rows: rowsT };
  return out;
}
/* The series at the panel's grain, for Bars and Comparison alike (one answer, so the two tabs agree). A ratio's
   two parts are read on the same days (with the compare, so the ratio's compare days can be built from them when
   the metrics layer did not hand them over, and its weeks from sum over sum). */
async function buckets(m, g) {
  const series = m.series || [];
  const kind = bucketKind(S.info);
  const bucketed = g.grain === 'week' || g.grain === 'month';
  const parts = (S.info.parts || []).filter(Boolean);
  const isFormula = !!(parts.length && m.breakdown && m.breakdown.kind === 'formula');
  const needParts = isFormula || (bucketed && kind === 'ratio');
  const ms = needParts ? await Promise.all(parts.map(k => read(k, S.win, { breakdown: false, goal: false }).catch(() => null))) : [];
  /* a part only counts when it is the same number as the formula's part (Meta's spend part may be sales
     campaigns only) */
  const same = ms.map((pm, i) => { if (!pm) return false; const fpart = isFormula ? (m.breakdown.rows.find(r => r.id === parts[i]) || m.breakdown.rows[i]) : null; return !(fpart && fpart.value != null && pm.value != null && Math.abs(fpart.value - pm.value) > 0.5); });
  let compare = m.compareSeries || null, built = false;
  if (!compare && isFormula && S.cmp !== 'none' && ms.length === 2 && same[0] && same[1]) {
    compare = ratioSeries(ms[0] && ms[0].compareSeries, ms[1] && ms[1].compareSeries);
    built = !!compare;
  }
  /* a ratio whose parts do not land on its number cannot be bucketed honestly, so it stays by day */
  let grain = g.grain;
  if (bucketed && kind === 'ratio' && !(ms.length === 2 && same[0] && same[1] && ms[0].series && ms[1].series && partsMatch(ms[0].series, ms[1].series, m.value))) grain = 'day';
  const gr = grainRows({ grain, kind, series, compare, top: ms[0] && ms[0].series, bottom: ms[1] && ms[1].series, topC: ms[0] && ms[0].compareSeries, bottomC: ms[1] && ms[1].compareSeries, from: S.win.from, to: S.win.to });
  return { kind, ms, same, isFormula, built, grain, gr, compare };
}
/* Today by hour stacks three rows on one hour axis: every row draws its plot inside the same left and right inset */
const HOUR_PAD = Object.freeze({ padL: 44, padR: 14 });
const hourName = i => (i === 0 ? '12am' : i < 12 ? i + 'am' : i === 12 ? '12pm' : (i - 12) + 'pm');
/** Store MER so far by the hour: a plain line (no fill) with the goal and break-even lines, under the sales bars. */
function merRow(mer, { lim, goal, be, W, isToday, day }) {
  const series = mer.map((v, i) => ({ label: hourName(i), value: i <= lim && v != null && isFinite(v) ? v : null }));
  if (series.filter(p => p.value != null).length < 2) return null;
  const el = lineArea({ series, format: 'ratio', width: W, height: 150, area: false, legend: false, title: 'Store MER so far by hour', ...HOUR_PAD,
    goal, goalLabel: goal != null ? 'Goal ' + showNum(goal, 'ratio') : null, marks: be != null ? [{ value: be, label: 'Break-even ' + showNum(be, 'ratio'), kind: 'be' }] : null,
    tick: (p, i) => bucketTick(i, 'hour'), tipLabel: p => p.label + (isToday ? ' today' : ', ' + pointName(day)) });
  ratiosIn(el);
  return h('div', { class: 'mx-sec mx-merrow' }, h('div', { class: 'mx-h3' }, 'Store MER so far', h('small', null, (isToday ? 'Today' : pointName(day)) + ', ' + grainLabel('hour'))), el);
}
/** Ad spend by the hour: its own row between the sales bars and Store MER so far (Today by hour: Store sales,
    Ad spend, Store MER so far, one hour axis, each with its own scale). Gradient bars; the compare day is the dashed step line. */
function spendRow(d, c, { lim, W, phone, now, isToday, day, cmpName, cd }) {
  const hours = d.spend;
  if (!hours || hours.filter(v => v != null).length < 2) return null;
  const last = c && c.spend ? c.spend : null;
  const chart = grainChart({ grain: 'hour', style: 'bars', hours, lastWeek: last, mer: null, goal: null, breakEven: null, now, format: 'money', width: W, phone, ...HOUR_PAD, height: 150,
    title: 'Ad spend by hour', dayLabel: isToday ? 'Today' : dayTag(day), lastLabel: cmpName ? cmpName + (cd ? ', ' + pointName(cd) : '') : null }).el;
  ratiosIn(chart);
  /* the legend is the Store sales row's, one row up (same day, same compare) */
  chart.querySelectorAll('.ch-legend').forEach(x => x.remove());
  if (phone && !isToday) chart.classList.add('mx-closed');
  const sn = d.spendSource && d.spendSource.name;
  return h('div', { class: 'mx-sec mx-spendrow' }, h('div', { class: 'mx-h3 mx-h3s' }, h('span', null, 'Ad spend'),
    h('small', null, [isToday ? 'Today' : pointName(day), grainLabel('hour')].join(', '), sn ? h('span', { class: 'mx-chip mx-src-chip' }, sn) : null)), chart);
}
/* the scope (m.includes) is said once, as the chip in the footer source line */

/* lineArea puts a mark's name at the right end of its line, stepped off the last point (kit markSpots) */

/* ---------- Comparison ---------- */
async function viewComparison(m) {
  const f = m.format, cur = m.currency;
  const F = v => showNum(v, f, { cur });
  const out = [];
  if (S.cmp === 'none') out.push(h('p', { class: 'mx-note' }, 'Pick a compare above to see two windows side by side.'));
  else if (!m.compare || m.compare.value == null) out.push(h('p', { class: 'mx-note' }, 'Nothing to compare with for ' + (m.compare && m.compare.window ? m.compare.window.dates : 'that window') + '.'));
  /* the same grain as the Bars tab (fix 4): a long window is compared week by week or month by month */
  let series = m.series || [], compare = m.compareSeries || null, grain = 'day';
  const g = panelGrain(S.win, S.grain, S.info, { hourly: false });
  if ((g.grain === 'week' || g.grain === 'month') && series.length) {
    const bk = await buckets(m, g);
    if (bk.grain !== 'day') { grain = bk.grain; series = bk.gr.rows; compare = bk.gr.cmp && bk.gr.cmp.some(p => p && p.value != null) ? bk.gr.cmp.map((p, i) => ({ ...p, date: null, key: series[i] && series[i].key })) : null; }
  }
  const byB = grain !== 'day';
  const bName = r => { const p = series.find(x => x.date === r.date); return p ? bucketLabel(p, grain) + (p.full === false ? ' (' + p.days + ' days)' : '') : ''; };
  if (series.length > 1) out.push(h('div', { class: 'mx-sec' }, (lineArea({ marks: S.be != null && f === 'ratio' ? [{ value: S.be, label: 'Break-even ' + F(S.be), kind: 'be' }] : null, series: series.map(p => ({ label: p.date, value: p.value })), compare: compare ? compare.map(p => ({ label: p.date, value: p.value })) : null, format: f, width: viewW(), height: 210, title: m.label + ' ' + grainLabel(grain), seriesLabel: S.win.dates, compareLabel: cmpLabel(m), goal: m.goal && m.goal.value != null && PERDAY_GOAL.has(f) ? m.goal.value : null, goalLabel: m.goal && m.goal.value != null ? 'Goal ' + F(m.goal.value) : null }))));
  const rows = comparisonRows(series, compare);
  const mx = maxAbs(rows);
  const good = goodFlag(m.key);
  const gapBar = c => { if (c == null || !mx) return h('span', { class: 'mx-gap' }); const w = Math.max(2, Math.round((Math.abs(c) / mx) * 40)); const up = c > 0; return h('span', { class: 'mx-gap', 'aria-hidden': 'true' }, h('i', { class: 'l', style: { width: (!up ? w : 0) + 'px' } }), h('i', { class: 'r', style: { width: (up ? w : 0) + 'px' } })); };
  const chgCls = c => (c == null || good == null || c === 0 ? '' : (c > 0) === good ? 'mx-up' : 'mx-down');
  const wN = wholeOf([...rows.map(r => r.now), m.value], f), wT = wholeOf([...rows.map(r => r.then), m.compare && m.compare.value], f), wC = wholeOf([...rows.map(r => r.change), m.compare && m.compare.delta], f);
  const Fn = v => showNum(v, f, { cur, whole: wN }), Ft = v => showNum(v, f, { cur, whole: wT });
  const signed = v => fmtSigned(v, f, { cur, whole: wC }, { plus: true });
  if (rows.length) {
    const tb = h('tbody', null, rows.map(r => h('tr', null, h('td', null, byB ? bName(r) : r.date ? pointName(r.date) + ' ' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(r.date + 'T12:00:00Z').getUTCDay()] : ''), h('td', null, Fn(r.now)),
      compare ? h('td', null, Ft(r.then), r.thenDate ? h('small', { class: 'mx-hide-sm', style: { color: 'var(--muted)', marginLeft: '6px' } }, pointName(r.thenDate)) : null) : null,
      compare ? h('td', null, h('span', { class: 'mx-chgv ' + chgCls(r.change) }, signed(r.change))) : null, compare ? h('td', { class: 'mx-hide-sm' }, gapBar(r.change)) : null)));
    const ft = h('tfoot', null, h('tr', null, h('td', null, 'Whole window'), h('td', null, Fn(m.value)), compare ? h('td', null, Ft(m.compare && m.compare.value)) : null,
      compare ? h('td', null, h('span', { class: 'mx-chgv ' + chgCls(m.compare && m.compare.delta) }, signed(m.compare && m.compare.delta))) : null, compare ? h('td', { class: 'mx-hide-sm' }) : null));
    out.push(h('div', { class: 'mx-sec' }, h('div', { class: 'mx-h3' }, byB ? (grain === 'week' ? 'Week by week' : 'Month by month') : 'Day by day', h('small', null, compare && m.compare && m.compare.window ? S.win.dates + ' vs ' + m.compare.window.dates : S.win.dates)),
      h('div', { class: 'mx-tw' }, h('table', { class: 'mx-t' }, h('thead', null, h('tr', null, h('th', null, 'Date'), h('th', null, S.win.dates), compare ? h('th', null, m.compare && m.compare.window ? m.compare.window.dates : 'Then') : null, compare ? h('th', null, 'Change') : null, compare ? h('th', { class: 'mx-hide-sm' }) : null)), tb, ft))));
    S.csv = { columns: [{ label: 'Date', get: r => r.date }, { label: S.win.dates, get: r => r.now }, { label: 'Compare date', get: r => r.thenDate }, { label: 'Compare', get: r => r.then }, { label: 'Change', get: r => r.change }], rows };
  }
  /* what changed in this window: facts from the change log */
  const ch = await changesByDay();
  const list = ch.rows.slice(0, 12);
  out.push(h('div', { class: 'mx-sec' }, h('div', { class: 'mx-h3' }, 'Changes in this window', h('small', null, ch.rows.length ? ch.rows.length + (ch.capped ? '+' : '') + ' in the change log' : '')),
    list.length ? h('div', { class: 'mx-tw' }, h('table', { class: 'mx-t' }, h('thead', null, h('tr', null, h('th', null, 'When'), h('th', null, 'What changed'), h('th', { class: 'mx-hide-sm' }, 'Who'))),
      h('tbody', null, list.map(r => h('tr', null, h('td', null, pointName(localDate((S.brand && S.brand.tz) || undefined, Date.parse(r.at))) + ' ' + (timeOf(r.at) || '')),
        h('td', { class: 'nm', style: { textAlign: 'left' }, title: [r.summary, r.objectName].filter(Boolean).join(', ') }, h('span', null, r.summary || 'Change'), r.objectName ? h('small', null, r.objectName) : null), h('td', { class: 'mx-hide-sm' }, r.actor || ''))))))
      : h('p', { class: 'mx-note' }, ch.state === 'error' ? 'The change log could not be read.' : 'No changes in this window.'),
    ch.rows.length > list.length ? h('p', { class: 'mx-note' }, 'The newest ' + list.length + ' are shown. The Changes page has every one.') : null));
  return out;
}

/* ---------- Breakdown ---------- */
async function viewBreakdown(m) {
  const out = [];
  const info = S.info;
  if (info.attributed) return attributedBreakdown(m);
  /* a ratio: its parts, then the part that breaks down (ad spend by platform) */
  let bm = m;
  if (m.breakdown && m.breakdown.kind === 'formula') {
    out.push(h('p', { class: 'mx-note' }, 'A ratio is not split into rows. Its parts are: ' + m.breakdown.rows.map(r => r.label).join(' and ') + '. The rows below are ' + (info.parts && info.parts.includes('ad_spend') ? 'ad spend, by where it went.' : 'not available for this one.')));
    if (info.parts && info.parts.includes('ad_spend')) bm = await read('ad_spend', S.win, { goal: false });
    else bm = null;
  }
  if (bm && bm.breakdown && bm.breakdown.kind === 'sum') out.push(await sumTable(bm));
  else if (!bm || !bm.breakdown) out.push(h('p', { class: 'mx-note' }, 'No rows for this number yet.'));
  /* sales by region, order value distribution and new customers by source have no read yet: hidden until wired
     (section rule 7), never a placeholder card */
  return out;
}

async function sumTable(bm) {
  const f = bm.format, cur = bm.currency;
  const info = infoFor(bm.key) || S.info;
  const opts = info.breakdowns.length > 1 ? info.breakdowns : null;
  let rows = bm.breakdown.rows;
  /* the compare window's rows, read the same way, so each row has then and change */
  let thenRows = null, cw = null;
  if (S.cmp !== 'none') {
    cw = compareWindow(S.win, S.cmp);
    if (cw) { try { const t = await M.metric(bm.key, S.brand, cw, { compare: 'none', model: S.model, series: false, breakdown: true, goal: false }); thenRows = t.breakdown && t.breakdown.kind === 'sum' ? t.breakdown.rows : null; } catch {} }
  }
  const thenWhole = !!thenRows && bm.compare && bm.compare.value != null && Math.abs(signedSum(thenRows) - bm.compare.value) < 0.5;
  let list = withThen(rows, thenRows, { whole: thenWhole });
  const depth = DEPTH[S.by] || 0;
  if (depth > 0) list = flattenTo(list.map(r => ({ ...r, name: r.label })), depth).map(r => ({ ...r, label: r.label || r.name }));
  const hasThen = !!thenRows;
  const deep = rs => (rs || []).flatMap(r => [r, ...deep(r.children)]);
  const all = deep(list);
  const wV = wholeOf([...all.map(r => r.value), bm.value], f), wT = wholeOf([...all.map(r => r.then), bm.compare && bm.compare.value], f), wC = wholeOf([...all.map(r => r.change), bm.compare && bm.compare.delta], f);
  const F = v => fmtSigned(v, f, { cur, whole: wV }), Ft = v => fmtSigned(v, f, { cur, whole: wT });
  const headChange = bm.compare && bm.compare.delta != null ? bm.compare.delta : null;
  const sum = signedSum(list);
  /* each row is rounded to the cent, so the tolerance grows with the rows (half a cent each) */
  const adds = bm.value != null && Math.abs(sum - bm.value) <= roundTol(list.length);
  const good = goodFlag(bm.key);
  const mxc = Math.max(1e-9, ...list.map(r => Math.abs(r.change || 0)));
  const waterfall = !!info.waterfall;
  /* waterfall bars: each row steps from where the last ended */
  const gross = waterfall ? Math.max(...list.map(r => r.value || 0), bm.value || 0) : 0;
  let run = 0;
  const wf = r => { const v = r.value || 0; let a, b; if (r.negative) { a = run - v; b = run; run -= v; } else { a = run; b = run + v; run += v; } const L = (Math.min(a, b) / gross) * 90, Wd = Math.max(3, (Math.abs(b - a) / gross) * 90); return h('span', { class: 'mx-wf', 'aria-hidden': 'true' }, h('i', { class: r.negative ? 'neg' : '', style: { left: Math.max(0, Math.min(87, L)) + 'px', width: Wd + 'px' } })); };
  /* the total row's bar: the whole staircase lands here, from zero to the header number */
  const wfTotal = () => h('span', { class: 'mx-wf', 'aria-hidden': 'true' }, h('i', { class: 'tot', style: { left: '0px', width: Math.max(3, ((bm.value || 0) / (gross || 1)) * 90) + 'px' } }));
  /* change bars and text colored per row by good and bad (a row's change is signed: up adds to the total) */
  const better = c => (c == null || !c || good == null ? null : (c > 0) === good);
  const chgBar = c => { if (c == null) return null; const w = Math.max(c ? 2 : 0, Math.round((Math.abs(c) / mxc) * 40)); return h('span', { class: 'mx-gap', 'aria-hidden': 'true' }, h('i', { class: 'l', style: { width: (c < 0 ? w : 0) + 'px' } }), h('i', { class: 'r', style: { width: (c > 0 ? w : 0) + 'px' } })); };
  const chgCls = c => { const b = better(c); return b == null ? '' : b ? ' mx-up' : ' mx-down'; };
  const signed = v => fmtSigned(v, f, { cur, whole: wC }, { plus: true });
  const tb = h('tbody');
  const drawRows = () => {
    tb.replaceChildren();
    run = 0;
    const put = (r, lv, key) => {
      const kids = r.children && r.children.length && depth === 0;
      const open = S.open.has(key);
      const tg = kids ? h('button', { type: 'button', class: 'tg', 'aria-expanded': String(open), 'aria-label': (open ? 'Close ' : 'Open ') + r.label }, ic('chevron-right')) : null;
      if (tg) tg.addEventListener('click', () => { open ? S.open.delete(key) : S.open.add(key); drawRows(); });
      const src = r.source && r.source.id && r.source.id !== 'mixed' && r.source.id !== 'app' ? r.source.id : (r.id in PLATFORM_NAME ? r.id : null);
      tb.append(h('tr', { class: 'lv' + lv + (r.negative ? ' neg' : '') },
        h('td', { class: 'nm', title: r.label + (r.parent ? ', in ' + r.parent : '') }, h('span', { class: 'in' }, tg, logo(src, 14), h('span', null, r.label)), r.parent ? h('small', null, r.parent) : (r.source && r.source.note && lv === 0 ? h('small', null, r.source.note) : null)),
        h('td', { class: 'v' }, F(r.negative && r.value != null ? -r.value : r.value)),
        h('td', { class: 'mx-hide-sm' }, waterfall && lv === 0 ? wf(r) : r.share != null ? h('span', { class: 'mx-share' }, hbar({ value: Math.max(0, r.share), max: 1, height: BAR.cell + 2 })) : null, r.share != null && !waterfall ? h('span', { style: { marginLeft: '6px', color: 'var(--muted)' } }, Math.round(r.share * 1000) / 10 + '%') : null),
        hasThen ? h('td', { class: 'v' }, Ft(r.negative && r.then != null ? -r.then : r.then)) : null,
        hasThen ? h('td', null, h('span', { class: 'mx-chgv' + chgCls(r.change) }, signed(r.change))) : null,
        hasThen ? h('td', { class: 'mx-hide-sm' }, chgBar(r.change)) : null));
      if (kids && open) r.children.forEach((c, i) => put(c, Math.min(2, lv + 1), key + '/' + (c.id || i)));
    };
    list.forEach((r, i) => put(r, 0, String(r.id || i)));
  };
  drawRows();
  const chOk = hasThen ? changeAddsUp(list, headChange) : null;
  const ft = h('tfoot', null, h('tr', null,
    h('td', null, '= ' + bm.label, adds ? h('span', { class: 'ok' }, 'adds up') : h('span', { class: 'off' }, 'off by ' + fmtSigned(Math.abs((bm.value || 0) - sum), f === 'money' ? 'money_precise' : f, { cur }))),
    h('td', null, F(bm.value)), h('td', { class: 'mx-hide-sm' }, waterfall ? wfTotal() : '100%'),
    hasThen ? h('td', null, Ft(bm.compare && bm.compare.value)) : null,
    hasThen ? h('td', null, h('span', { class: chgCls(headChange).trim() }, signed(headChange)), chOk === false ? h('span', { class: 'off' }, 'rows differ') : null) : null, hasThen ? h('td', { class: 'mx-hide-sm' }) : null));
  const head = h('thead', null, h('tr', null, h('th', null, depth === 2 ? 'Ad' : depth === 1 ? 'Campaign' : 'Name'), h('th', null, S.win.dates), h('th', { class: 'mx-hide-sm' }, waterfall ? '' : 'Share'),
    hasThen ? h('th', null, cw ? cw.dates : 'Then') : null, hasThen ? h('th', null, 'Change') : null, hasThen ? h('th', { class: 'mx-hide-sm' }) : null));
  const bar = h('div', { class: 'mx-tbar' },
    opts ? breakdownPicker({ value: S.by, options: opts, label: 'Group by', onChange: v => { S.by = v; writeAddress(); setView('breakdown'); } }) : null, h('span', { class: 'sp' }),
    h('span', { class: 'mx-note', style: { margin: 0 } }, bm.source && bm.source.name ? bm.source.name + (bm.key === 'ad_spend' ? ': each platform, never Triple Whale blended' : '') : ''));
  S.csv = { columns: [{ label: 'Name', get: r => r.label }, { label: S.win.dates, get: r => (r.negative ? -r.value : r.value) }, { label: 'Share', get: r => r.share }, hasThen ? { label: 'Then', get: r => r.then } : null, hasThen ? { label: 'Change', get: r => r.change } : null].filter(Boolean), rows: list };
  return h('div', { class: 'mx-sec' }, bar, stickyTable(h('table', { class: 'mx-t' }, head, tb, ft)), bm.breakdown.note ? h('p', { class: 'mx-note' }, bm.breakdown.note) : null,
    hasThen && !thenWhole ? h('p', { class: 'mx-note' }, 'The ' + (cw ? cw.dates : 'compare') + ' rows were not all read, so a blank there means not read, not zero.') : null);
}

async function attributedBreakdown(m) {
  const p = S.info.platform, cur = m.currency;
  const t = await M.adsTable(S.brand, p, S.win, { model: S.model, compare: S.cmp });
  const out = [];
  if (!t.campaigns || !t.campaigns.length) return t.state === 'error' || t.stateNote ? [errorBox('Could not load the campaigns for ' + S.win.dates + '.', t.stateNote ? { message: t.stateNote } : null)] : [h('p', { class: 'mx-empty' }, 'No campaigns spent in ' + S.win.dates + '.')];
  const depth = DEPTH[S.by] || 0;
  let rows = depth ? flattenTo(t.campaigns, depth) : t.campaigns;
  rows = rows.slice().sort((a, b) => (b.spend || 0) - (a.spend || 0));
  const goal = m.goal && m.goal.value != null ? m.goal.value : null;
  const kind = S.info.kind;
  const tot = t.total;
  /* the gap row: never hidden, named for what it is, its share of the total said out loud */
  const gap = tot ? gapRow(rows, tot, ['spend', 'revenue', 'purchases']) : null;
  const gs = gapSummary(gap, tot, { platform: PLATFORM_NAME[p] });
  /* columns: the name, then ROAS and cost per sale (the panel's subject) next to it, then the money */
  const every = [...rows, ...(tot ? [tot] : [])];
  const wS = wholeOf(every.map(r => r.spend), 'money'), wR = wholeOf(every.map(r => r.revenue), 'money'), wA = wholeOf(every.map(r => r.cpa), 'money_precise');
  const moneyS = v => fmtSigned(v, 'money', { cur, whole: wS }), moneyR = v => fmtSigned(v, 'money', { cur, whole: wR });
  const tick = (v, fmt) => { if (v == null) return ''; const txt = showNum(v, fmt, { cur, whole: fmt === 'money_precise' && wA }); if (goal == null || !((kind === 'roas' && fmt === 'ratio') || (kind === 'cpa' && fmt === 'money_precise'))) return txt; const ok = kind === 'roas' ? v >= goal : v <= goal; return ok ? txt : h('span', { class: 'mx-miss' }, txt, h('span', { class: 'mx-under' }, 'Under')); };
  /* the platform's own order count: its own column, left out when the model already is the platform or no row has it */
  const platCol = t.attribution !== 'platform' && [...rows, ...(t.campaigns || [])].some(r => r.platformPurchases != null);
  const leads = (t.campaigns || []).some(r => r.objective === 'leads');
  const cells = r => [h('td', null, tick(r.roas, 'ratio')), h('td', null, tick(r.cpa, 'money_precise')), h('td', null, moneyS(r.spend)), h('td', null, moneyR(r.revenue)), h('td', null, r.purchases == null ? '' : fmtSigned(r.purchases, 'count')),
    platCol ? h('td', { class: 'mx-hide-sm' }, r.platformPurchases == null ? '' : fmtValue(r.platformPurchases, 'count')) : null].filter(Boolean);
  const tb = h('tbody');
  const draw = () => {
    tb.replaceChildren();
    const put = (r, lv, key) => {
      const kids = depth === 0 && r.children && r.children.length;
      const open = S.open.has(key);
      const tg = kids ? h('button', { type: 'button', class: 'tg', 'aria-expanded': String(open), 'aria-label': (open ? 'Close ' : 'Open ') + r.name }, ic('chevron-right')) : null;
      if (tg) tg.addEventListener('click', () => { open ? S.open.delete(key) : S.open.add(key); draw(); });
      tb.append(h('tr', { class: 'lv' + lv },
        h('td', { class: 'nm', title: r.name + (r.parent ? ', in ' + r.parent : '') }, h('span', { class: 'in' }, tg, h('span', null, r.name), r.spend > 0 && !(r.purchases > 0) && r.objective !== 'leads' ? h('span', { class: 'mx-chip mx-nosale' }, 'No sales') : null), r.parent ? h('small', null, r.parent) : r.objective === 'leads' ? h('small', null, 'Lead campaign') : null),
        ...cells(r)));
      if (kids && open) r.children.slice().sort((a, b) => (b.spend || 0) - (a.spend || 0)).forEach((c, i) => put(c, Math.min(2, lv + 1), key + '/' + (c.id || i)));
    };
    rows.forEach((r, i) => put(r, 0, String(r.id || i)));
    if (gap) tb.append(h('tr', { class: 'lv0 mx-gaprow' + (gs.level === 'warn' ? ' warn' : '') },
      h('td', { class: 'nm' }, h('span', { class: 'in' }, h('span', { class: 'tg', 'aria-hidden': 'true' }, gs.level === 'warn' ? ic('alert') : null), h('span', null, gs.label || 'Not matched')),
        h('small', null, gs.negative ? 'The rows add to more than the total' : 'Credited, with no row in this list')),
      h('td'), h('td'), h('td', null, moneyS(gap.spend)), h('td', null, moneyR(gap.revenue)), h('td', null, gap.purchases == null ? '' : fmtSigned(gap.purchases, 'count')), platCol ? h('td', { class: 'mx-hide-sm' }) : null));
  };
  draw();
  /* "adds up" only when the named rows land on the total by themselves; the gap is said, never absorbed */
  const named = tot ? addsUp(rows, tot, ['spend', 'revenue', 'purchases'], roundTol(rows.length)) : null;
  let status = null, whyBox = null;
  if (tot && named && named.ok) status = h('span', { class: 'ok' }, 'adds up');
  else if (tot && gs.level === 'warn') {
    const why = h('button', { type: 'button', class: 'mx-why', 'aria-expanded': 'false' }, 'Why');
    whyBox = h('p', { class: 'mx-note mx-whytxt', hidden: true }, gs.why);
    why.addEventListener('click', () => { const on = why.getAttribute('aria-expanded') !== 'true'; why.setAttribute('aria-expanded', String(on)); whyBox.hidden = !on; });
    status = h('span', { class: 'off' }, ic('alert'), ' ' + gs.text, ' ', why);
  } else if (tot && gs.text) status = h('span', { class: 'mx-gapsm' }, gs.text);
  const ft = tot ? h('tfoot', null, h('tr', null, h('td', null, 'Total', leads ? h('small', { class: 'mx-totnote' }, 'All campaigns, leads included') : null, status),
    h('td', null, showNum(tot.roas, 'ratio')), h('td', null, showNum(tot.cpa, 'money_precise', { cur, whole: wA })), h('td', null, moneyS(tot.spend)), h('td', null, moneyR(tot.revenue)), h('td', null, fmtValue(tot.purchases, 'count')),
    platCol ? h('td', { class: 'mx-hide-sm' }, tot.platformPurchases == null ? '' : fmtValue(tot.platformPurchases, 'count')) : null)) : null;
  const tw = modelLabel(t.attribution, p);
  const head = h('thead', null, h('tr', null, h('th', null, depth === 2 ? 'Ad' : depth === 1 ? 'Ad set' : 'Campaign'), h('th', null, withModel('ROAS', t.attribution || S.model, p)), h('th', null, withModel('CPA', t.attribution || S.model, p)), h('th', null, 'Spend'), h('th', null, 'Sales'), h('th', null, 'Orders'),
    platCol ? h('th', { class: 'mx-hide-sm' }, PLATFORM_NAME[p] + ' orders') : null));
  out.push(h('div', { class: 'mx-sec' },
    h('div', { class: 'mx-tbar' }, breakdownPicker({ value: S.by, options: S.info.breakdowns, label: 'Group by', onChange: v => { S.by = v; writeAddress(); setView('breakdown'); } }), h('span', { class: 'sp' })),
    h('p', { class: 'mx-note', style: { marginTop: 0, marginBottom: '8px' } }, 'Results by ' + tw + '. Spend and delivery from ' + PLATFORM_NAME[p] + '.' + (goal != null ? ' Under marks a row short of the goal, ' + showNum(goal, m.format, { cur }) + '.' : '')),
    stickyTable(h('table', { class: 'mx-t' }, head, tb, ft)), whyBox,
    leads && tot ? h('p', { class: 'mx-note' }, 'The total counts every campaign, lead campaigns included. The number at the top counts sales campaigns only.') : null));
  S.csv = { columns: [{ label: 'Name', get: r => r.name }, { label: withModel('ROAS', t.attribution || S.model, p), get: r => r.roas }, { label: withModel('CPA', t.attribution || S.model, p), get: r => r.cpa }, { label: 'Spend', get: r => r.spend }, { label: withModel('Sales', t.attribution || S.model, p), get: r => r.revenue }, { label: 'Orders', get: r => r.purchases }, { label: PLATFORM_NAME[p] + ' orders', get: r => r.platformPurchases }],
    rows: gap ? [...rows, { name: gs.label || 'Not matched', ...gap }] : rows };
  return out;
}

/* ---------- Orders ---------- */
async function viewOrders(m) {
  if (!m.ordersRoute) return [h('p', { class: 'mx-empty' }, S.model === 'platform' ? 'Orders are listed under First click or Last click. Pick one above to see them.' : 'No orders list for this number.')];
  const o = await M.ordersBehind(m.ordersRoute);
  if (o.state === 'error') return [errorBox('Could not load the orders.', { message: o.note })];
  const cur = m.currency;
  const st = orderStrip(o.orders);
  const wO = wholeOf([...(o.orders || []).map(x => x.total), o.total], 'money');
  const money = v => showNum(v, 'money_precise', { cur, whole: wO });
  const maxB = Math.max(1, ...st.bands.map(b => b.count));
  const strip = h('div', { class: 'mx-strip' },
    h('div', { class: 'mx-cell' }, h('div', { class: 'k' }, 'Orders'), h('div', { class: 'v' }, fmtValue(st.count, 'count')), h('div', { class: 's' }, o.total != null ? money(o.total) + ' in total' : '')),
    h('div', { class: 'mx-cell' }, h('div', { class: 'k' }, 'New or returning'), h('div', { class: 'v' }, fmtValue(st.isNew, 'count'), h('span', { style: { fontSize: 'var(--fs-12)', color: 'var(--muted)', fontWeight: 400 } }, ' new')),
      h('div', { class: 'mx-split2', 'aria-hidden': 'true' }, h('i', { style: { flexGrow: String(st.isNew || 0.001) } }), h('i', { style: { flexGrow: String(st.returning || 0.001) } })), h('div', { class: 's' }, fmtValue(st.returning, 'count') + ' returning')),
    h('div', { class: 'mx-cell' }, h('div', { class: 'k' }, 'Days from click to order'), h('div', { class: 'mx-hist', role: 'group', 'aria-label': 'Days from click to order: ' + st.bands.map(b => b.label + ' ' + b.count).join(', ') }, st.bands.map(b => { const d = h('div', { tabindex: '0', 'aria-label': b.label + ' days: ' + fmtValue(b.count, 'count') + ' orders' }, h('b', null, fmtValue(b.count, 'count')), h('i', { style: { height: Math.round((b.count / maxB) * 22) + 'px' } }), h('span', null, b.label)); tooltip(d, b.label + ' days from click to order: ' + fmtValue(b.count, 'count') + (b.count === 1 ? ' order' : ' orders')); return d; })),
      st.unknown ? h('div', { class: 's' }, st.unknown + ' with no click date') : null,
      st.manyOld ? h('div', { class: 's mx-old' }, st.old + ' of ' + st.known + ' clicked more than 28 days before the order.') : null));
  const list = o.orders.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const tb = h('tbody', null, list.map(x => h('tr', null, h('td', { class: 'mono' }, x.id), h('td', null, x.date ? pointName(String(x.date).slice(0, 10)) + (String(x.date).length > 10 ? ' ' + (timeOf(x.date) || '') : '') : ''),
    h('td', null, h('span', { class: 'mx-chip' + (x.isNew ? ' new' : '') }, x.isNew ? 'New' : 'Returning')), h('td', null, money(x.total)),
    h('td', { class: 'mx-hide-sm' }, (x.ads || []).length ? (x.ads || []).length + ((x.ads || []).length === 1 ? ' ad' : ' ads') : ''), h('td', { class: 'mx-hide-sm' }, x.clickDate ? dateWithYear(x.clickDate, x.date) : ''),
    h('td', { class: 'mx-hide-sm' }, daysToOrder(x) == null ? '' : String(daysToOrder(x))))));
  const ft = h('tfoot', null, h('tr', null, h('td', null, fmtValue(st.count, 'count') + ' orders'), h('td'), h('td'), h('td', null, o.total != null ? money(o.total) : ''), h('td', { class: 'mx-hide-sm' }), h('td', { class: 'mx-hide-sm' }), h('td', { class: 'mx-hide-sm' })));
  const asked = m.ordersRoute.model;
  const notes = [o.modelUsed ? (o.modelUsed === asked ? 'Listed under ' + modelLabel(S.model, S.info.platform) + '.' : 'The server listed these under ' + o.modelUsed + ', not the model picked.') : null, o.note, o.capped ? 'From the newest 300 touches; the total comes from the server, not from these rows.' : null].filter(Boolean);
  S.csv = { columns: [{ label: 'Order', get: r => r.id }, { label: 'Date', get: r => r.date }, { label: 'New', get: r => (r.isNew ? 'New' : 'Returning') }, { label: 'Total', get: r => r.total }, { label: 'Ads touched', get: r => (r.ads || []).length }, { label: 'Click date', get: r => r.clickDate }], rows: list };
  return [strip, notes.length ? h('p', { class: 'mx-note', style: { marginBottom: '8px' } }, notes.join(' ')) : null,
    list.length ? h('div', { class: 'mx-tw' }, h('table', { class: 'mx-t' }, h('thead', null, h('tr', null, h('th', null, 'Order'), h('th', null, 'Date'), h('th', null, 'Customer'), h('th', null, 'Total'), h('th', { class: 'mx-hide-sm' }, 'Ads touched'), h('th', { class: 'mx-hide-sm' }, 'Clicked'), h('th', { class: 'mx-hide-sm' }, 'Days'))), tb, ft))
      : h('p', { class: 'mx-empty' }, 'No orders in ' + S.win.dates + ' under this model.'),
    h('p', { class: 'mx-note' }, 'No names, emails or addresses are shown here.')];
}

/* ---------- footer: source, as-of, copy link, CSV, share ---------- */
function footer(foot, m) {
  if (!S) return;
  const src = m.source || {};
  const brandName = S.brand && S.brand.name ? S.brand.name : 'All brands';
  const sourceLine = m.breakdown && m.breakdown.kind === 'formula' ? m.breakdown.rows.map(r => r.label + ': ' + ((r.source && r.source.name) || '')).join(' · ') : [src.name, src.note].filter(Boolean).join(': ');
  const copy = h('button', { type: 'button', class: 'btn secondary sm' }, ic('link'), 'Copy link');
  copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(location.href); toast('Link copied'); } catch { toast('This browser would not copy the link', { tone: 'bad' }); } });
  const csv = h('button', { type: 'button', class: 'btn secondary sm', 'aria-disabled': S.csv ? null : 'true' }, ic('arrow-down'), 'Download CSV');
  csv.addEventListener('click', () => {
    if (!S.csv) return toast('Nothing to download on this view');
    const text = csvOf({ title: m.label, brand: brandName, window: S.win.label + ', ' + S.win.dates, source: sourceLine, model: S.info.attributed ? modelLabel(S.model, S.info.platform) : null }, S.csv.columns, S.csv.rows);
    const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: [brandName, m.label, S.view, S.win.from].join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.csv' });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });
  /* the ask lives in the current app (v6 is read only): a real link there, named like every other door to it */
  const askAct = S.brand && S.brand !== 'all' ? S.brand.id : 'all';
  const ask = h('a', { class: 'btn ghost sm', href: '../?open=answers&act=' + encodeURIComponent(askAct), target: '_blank', rel: 'noopener' }, ic('external'), 'Ask in the current ' + APP_NAME);
  const share = shareButton({ target: () => S && S.body.querySelector('.mx'), title: m.label, range: S.win.label + ', ' + S.win.dates, source: sourceLine, brand: brandName });
  const st = stamp(m.asOf);
  foot.replaceChildren(
    h('div', { class: 'mx-src' }, ...sourceBits(m), st ? h('span', null, 'Read ' + st) : null, m.includes ? h('span', { class: 'mx-chip' }, m.includes) : null),
    h('div', { class: 'mx-acts' }, copy, csv, ask, h('span', { class: 'sp' }), share));
  suggestions(foot, m);
}

/* Where each number came from: a ratio names each part's own source (credited sales: Triple Whale; spend: the
   platform), anything else its one source. */
function sourceBits(m) {
  const one = (srcObj, label) => h('span', { class: 'who' }, logo(srcObj, 14), label ? h('span', null, label + ':') : null, h('b', null, (srcObj && srcObj.name) || 'Source not given'), srcObj && srcObj.note ? h('span', { style: { color: 'var(--muted)' } }, srcObj.note) : null);
  if (m.breakdown && m.breakdown.kind === 'formula') return m.breakdown.rows.map(r => one(r.source, r.label));
  return [one(m.source)];
}

/* Suggestions: one folded row at the very bottom, never in Data only. */
async function suggestions(foot, m) {
  if (!S || S.brand === 'all' || !S.brand || modeFor(S.brand) === 'data') return;
  if (!(S.info.attributed || S.info.group === 'spend' || m.key === 'store_mer')) return;
  try {
    const r = await callsFor(S.brand);
    const list = (r.calls || []).filter(c => !c.expired);
    if (!S || !list.length) return;
    foot.append(h('details', { class: 'mx-sug' }, h('summary', { class: 'mx-note' }, list.length + (list.length === 1 ? ' suggestion touches' : ' suggestions touch') + ' this brand’s ads'),
      h('ul', { class: 'mx-note' }, list.slice(0, 6).map(c => h('li', null, (c.label || '') + ': ' + (c.objectName || '') + (c.reason ? '. ' + c.reason : ''))))));
  } catch {}
}

/* ---------- open from the event and from the address, on every page ---------- */
function fromAddress(tries = 0) {
  const q = readPanelQuery(queryNow());
  if (!q.panel || !isMetricKey(q.panel)) return;
  if (S && S.key === q.panel) return;
  if (panelOpen() && !S) return;
  if (!currentContext()) { if (tries < 40) setTimeout(() => fromAddress(tries + 1), 150); return; }
  openMetric(q.panel);
}
if (typeof window !== 'undefined' && !window.__lxMetricPanel) {
  window.__lxMetricPanel = true;
  /* registered once for the module, never per open (a closing panel used to remove the new panel's listeners) */
  addEventListener('lx:range', onRange);
  addEventListener('lx:attribution', onModel);
  /* v7: the one Refresh in the top bar reads the open panel again too */
  addEventListener('lx:refresh', () => { if (S) readAgain(); });
  addEventListener('keydown', () => { KEYBOARD = true; }, true);
  addEventListener('pointerdown', () => { KEYBOARD = false; }, true);
  addEventListener('lx:metric', e => { const d = (e && e.detail) || {}; if (d.key) openMetric(d.key, d); });
  addEventListener('lx:query', () => fromAddress());
  addEventListener('hashchange', () => setTimeout(() => fromAddress(), 0));
  setTimeout(() => fromAddress(), 0);
}
