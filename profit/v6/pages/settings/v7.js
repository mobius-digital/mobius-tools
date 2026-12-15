/* Brand settings on the v7 design system (profit/DESIGN.md 5i, kit/V7-PARTS.md). Drawn by index.js render() when
   html[data-look="v7"] is on; the old look never runs a line of it. The reads, the named writes and who may save what
   are the old look's (reads.js, model.js), so the two looks cannot disagree. Plan: page-plan-settings.md.

   The page's one question: what are we aiming for on this brand, and is everything connected?
   What you do here: set the goal and the ad rules the calls use, add fixed costs, see what is broken in the
   connections, and (the owner) pick where store sales and credit come from, or put the brand hands off.
   No glow hero: nothing here is a number moving over time. Top to bottom:
     ask        the question, the answer sentence from the data
     tiles      one row: the goal the calls judge on, goal ROAS, fixed costs, sources connected, ad calls on or off;
                each opens its section
     tabs       ?s=goals|costs|connections|store|handsoff|categories (a client gets Goals and Costs only)
     goals      What we aim for (the goal sheet) and When we wait, scale and cut (the ad rules as sentences) on the
                left, What every page shows now (goals.js goalFor, the resolver Home, Ads and the calls use) on the
                right; a save bar that opens the before and after review, then brand.save and rules.save
     costs      Where each cost comes from beside Fixed costs (add, edit, remove in a sheet)
     connections  one row per source, Shopify's missing permissions in words
     store      Where store sales come from beside Who gets credit for a sale (owner changes, team reads)
     handsoff   Are ad calls on (one switch, owner only) beside Who can change what
     categories Shopify collections and custom categories that Customers > Value groups by (categories7.js, team)
   Local parts (no kit part does these): numIn (a number box inside a sentence), switch7 (role=switch), ask7 (an
   in-app yes / no sheet). */

import { h, ic, svgNode, put } from '../../kit/v7-dom.js';
import { card, tile, btn, field, seg, table7, sheet7, stateBox, skeleton7, toast7, tabs7, stateParam } from '../../kit/v7.js';
import { sourceLogo } from '../../icons.js';
import { goalFor } from '../../goals.js';
import { session } from '../../session.js';
import { isSample, read } from '../../data.js';
import { DEFAULT_TZ } from '../../window.js';
import { APP_NAME } from '../../config.js';
import { sectionsFor, sectionFor, GOAL_METRICS, NAMES, PLATFORM_KEYS, goalSheet, goalChanges, changeLines, badChanges, badValue, valueText, isSet, handsOffState, costSources, lineText, HOW, howOf,
  amountOk, errText, goneError, connectionRows, asUtc, newest, readAnswer, STORE_MODES, storeView, ATTR_MODES, attrView, attrVisible, perms, MAX_LINES,
  MER_CHANNEL_CHOICES, merChannelsOf, merChannelsNext, merChannelsText, countsAsText, DAILY_CHANNEL_CHOICES, dailyChannelsOf, dailyChannelsNext, dailyChannelsText } from './model.js';
import { brandsRead, accountsRead, rulesRead, expensesRead, connectionsRead, storeRead, attrRead, saveGoals, saveHandsOff, saveExpenses, saveStore, saveAttr, saveMerChannels, saveDailyChannels } from './reads.js';
import { addSt7Css } from './v7-style.js';
import { categoriesSection } from './categories7.js';
import { write } from '../../write.js';
import { buyingCard } from './buying7.js';

export const ASK = 'What are we aiming for on this brand, and is everything connected?';
const SAMPLE_SAID = 'Sample world: saved in this tab only. Nothing was sent.';
const said = (j, ok = 'Saved.') => (isSample() || (j && j.sample) ? ok + ' ' + SAMPLE_SAID : ok);
/** The goal key each goal measure judges on. */
/** The agency standard each rule box falls back to when left blank (worker brand.js TEST_KEYS). */
export const RULE_STD = { cr_judge_x: '2', cr_min_days: '3', cr_scale_buys: '3', cr_cut_zero_x: '3', cr_cut_spend_x: '3', cr_cut_cpa_x: '1.5', judge_days: '7' };
export const MEASURE_KEY = { cpa: 'target_cpa', roas: 'target_roas', ncpa: 'goal_ncpa', cpl: 'goal_cpl' };
const measureLabel = m => (GOAL_METRICS.find(x => x.id === m) || GOAL_METRICS[0]).label;
/* the measure inside a sentence: 'cost per sale', 'ROAS' */
const measureWords = m => (m === 'roas' ? 'ROAS' : measureLabel(m).toLowerCase());
/* Klaviyo's flag mark, the glyph the old look already draws (profit/index.html #b-klaviyo); Triple Whale has no mark in the app yet */
const KLAVIYO = '<svg class="src-logo" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><title>Klaviyo</title><path fill="var(--ink)" d="M2 4.5h20l-5.2 7.5L22 19.5H2z"/></svg>';
const logo = id => svgNode(id === 'klaviyo' ? KLAVIYO : sourceLogo(id, 20));
const stamp = (iso, tz = DEFAULT_TZ) => { try { return new Date(asUtc(iso)).toLocaleString('en-US', { timeZone: tz, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setParam(k, v) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const pageHref = (brand, line, tab) => '#/brand/' + encodeURIComponent(brand.slug || brand.id) + '/' + line + '/' + (tab || 'index');
const lock = text => h('p', { class: 'st7-lock' }, ic('lock'), text);
const note = (text, warn) => h('p', { class: 'st7-note' + (warn ? ' warn' : ''), role: warn ? 'status' : null }, warn ? ic('alert') : null, text);
const fail = () => h('p', { class: 'st7-err', role: 'alert', hidden: '' });
const showFail = (el, e) => { el.textContent = 'Not saved: ' + errText(e); el.hidden = false; };
const span = (n, el) => { el.classList.add('st7-w' + n); return el; };
/* a state in words with an icon (never color alone). tone: good | bad | null (neutral). */
/* say cost per sale, never CPA (shared model words are rewritten here, at render time) */
export const saleWords = t => String(t == null ? '' : t).replace(/\bGoal CPA\b/g, 'Goal cost per sale').replace(/\bCPAs?\b/g, 'cost per sale');
/** A source that is reading. A Shopify store that only asks for one more permission still reads its orders. */
export const reading = r => r.tone === 'good' || r.state === 'scopes';
/** The changes a person made, and the ones a measure change clears with them (shown apart, so one edit reads as one). */
export function changeCount(list) { const made = list.filter(c => !c.cleared).length; return { made, cleared: list.length - made }; }
/** A resolver answer split for the row: 'December goal $380,000' -> { label: 'December goal', value: '$380,000' }. */
export function splitGoal(name) { const t = saleWords(name); const m = /^(.*?)\s*([$]?[\d,]+(?:\.\d+)?x?)$/.exec(t); return m && m[1] ? { label: m[1], value: m[2] } : { label: '', value: t }; }
const pill = (tone, icon, text) => h('span', { class: 'l7-state st7-pill' + (tone ? ' ' + tone : '') }, ic(icon), text);

/* ---------- local parts ---------- */
/** A number box inside a sentence: typing, arrow keys (Shift for ten steps), never a wheel. */
export function numIn({ value, label, prefix, suffix, step = 1, onInput, disabled = false, std }) {
  const ph = std != null && std !== '' ? String(std) : 'Std';
  const input = h('input', { class: 'st7-ni', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: isSet(value) ? String(value) : '', placeholder: ph, 'aria-label': label + (std != null ? ' (blank uses the agency standard, ' + std + ')' : ''), title: std != null ? 'Blank uses the agency standard: ' + std : null, size: Math.max(2, ph.length), disabled: disabled ? '' : null });
  input.addEventListener('keydown', e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const cur = parseFloat(input.value) || 0, dec = (String(step).split('.')[1] || '').length;
    input.value = Math.max(0, cur + (e.key === 'ArrowUp' ? step : -step) * (e.shiftKey ? 10 : 1)).toFixed(dec);
    onInput && onInput(input.value);
  });
  input.addEventListener('input', () => onInput && onInput(input.value));
  const box = h('span', { class: 'st7-nb' + (disabled ? ' off' : '') }, prefix ? h('i', null, prefix) : null, input, suffix ? h('i', null, suffix) : null);
  /* the whole box is the hit area: a press on the prefix or suffix focuses the number */
  box.addEventListener('mousedown', e => { if (e.target !== input && !input.disabled) { e.preventDefault(); input.focus(); } });
  return box;
}
/** An on / off switch (role=switch). onChange(next) may return a promise; the switch moves only when it resolves true. */
export function switch7({ on, label, onChange, disabled = false }) {
  const b = h('button', { type: 'button', role: 'switch', class: 'st7-sw', 'aria-checked': String(!!on), 'aria-label': label, disabled: disabled ? '' : null }, h('i', { 'aria-hidden': 'true' }));
  b.addEventListener('click', async () => { if (b.disabled) return; const next = b.getAttribute('aria-checked') !== 'true'; const ok = onChange ? await onChange(next) : true; if (ok !== false) b.setAttribute('aria-checked', String(next)); });
  return b;
}
/** An in-app yes / no: a sheet with the words and two buttons. -> Promise<boolean>. */
export function ask7({ title, body, yes = 'Yes', no = 'Keep it as it is', tone }) {
  return new Promise(res => {
    let done = false;
    const end = v => { if (done) return; done = true; res(v); };
    const y = btn(yes, { kind: tone === 'bad' ? 'no' : 'yes', onClick: () => { end(true); s.close(); } });
    const n = btn(no, { onClick: () => { end(false); s.close(); } });
    const s = sheet7({ title, body: h('div', { class: 'st7-ask7' }, body, h('div', { class: 'l7-sh-acts' }, n, y)), onClose: () => end(false) });
  });
}

/* ---------- the page ---------- */
/** -> a stop function (index.js cleanup calls it). */
export function renderV7(root, ctx) {
  addSt7Css();
  const brand = ctx.brand;
  if (!brand) { root.append(h('div', { class: 'l7 st7' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Brand settings are kept per brand. Pick one in the top bar.' }))); return () => {}; }
  let stopped = false;
  const S = { brand, P: perms(session(), brand), alive: () => !stopped };
  const say = h('p', { class: 'st7-say' });
  const krow = h('div', { class: 'st7-krow' }, skeleton7('tiles', { n: 4 }));
  const list = sectionsFor(session());
  let cur = sectionFor(query().get('s'), session());
  const body = h('div', { class: 'st7-body', id: 'st7-panel', role: 'tabpanel' });
  const bar = tabs7({ items: list.map(s => ({ id: s.id, label: s.label })), value: cur, label: 'Settings sections', onChange: id => { cur = id; setParam('s', id); draw(); } });
  const go = id => { if (!list.some(s => s.id === id)) return; cur = id; setParam('s', id); const b = bar.querySelector('[data-id="' + id + '"]'); if (b) b.click(); else draw(); };
  const nav = h('nav', { class: 'st7-tabs' }, bar);
  /* the active tab is always in view on a narrow strip (scrollLeft only: never moves the page) */
  const showTab = () => {
    const sc = bar.scrollWidth > bar.clientWidth ? bar : nav;
    const b = bar.querySelector && bar.querySelector('[data-id="' + cur + '"]');
    if (b && sc && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = Math.max(0, b.offsetLeft - (sc.clientWidth - b.offsetWidth) / 2);
    const max = sc ? sc.scrollWidth - sc.clientWidth : 0;
    nav.classList.toggle('fl', !!sc && sc.scrollLeft > 2); nav.classList.toggle('fr', !!sc && sc.scrollLeft < max - 2);
  };
  bar.addEventListener && bar.addEventListener('scroll', showTab, { passive: true });
  /* a link to ?s=... while already here switches the section */
  const onHash = () => { if (stopped) return; const want = sectionFor(query().get('s'), session()); if (want !== cur) go(want); };
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('hashchange', onHash);
  root.append(h('div', { class: 'l7 st7' }, h('div', { class: 'st7-ask' }, h('h2', { class: 'st7-q' }, ASK), say), krow, nav, body));

  S.refresh = () => { summary(S, say, krow, go); };
  S.redraw = () => { if (S.alive()) { draw(); S.refresh(); } };
  let landAt = query().get('at') === 'fixed' ? 'fixed' : null;
  let ticket = 0;
  async function draw() {
    const my = ++ticket;
    const st = stateParam();
    const t = setTimeout(() => { if (my === ticket) body.replaceChildren(skeleton7('rows')); }, 300);
    let node;
    try {
      if (st === 'loading') { clearTimeout(t); body.replaceChildren(skeleton7('rows')); return; }
      if (st === 'error') throw new Error('Review state: the reads did not answer.');
      if (st === 'noaccess') node = stateBox({ kind: 'noaccess', title: 'This part is the agency’s', text: 'Connections, the store source and hands off are kept by the agency. Goals and costs are yours to read.' });
      else node = await ({ goals: goalsSection, costs: costsSection, connections: connectionsSection, store: storeSection, handsoff: handsOffSection, categories: categoriesSection }[cur])(S);
    } catch (e) { node = stateBox({ kind: 'error', title: 'This section did not load', text: errText(e) + ' Nothing is shown rather than a wrong number.', action: 'Retry', onAction: () => draw() }); }
    clearTimeout(t);
    if (stopped || my !== ticket) return;
    body.replaceChildren(node);
    showTab();
    if (landAt && cur === 'costs') { const at = body.querySelector('#st7-fixed'); landAt = null; if (at) requestAnimationFrame(() => at.scrollIntoView({ block: 'start' })); }
  }
  draw();
  S.refresh();
  return () => { stopped = true; if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('hashchange', onHash); };
}

/* ---------- the answer line and the tile row ---------- */
async function summary(S, say, krow, go) {
  const { brand, P } = S;
  const [br, rr, ex, cr, ac] = await Promise.all([brandsRead(), rulesRead(brand.id), expensesRead(brand.id), P.team ? connectionsRead() : null, P.team ? accountsRead() : null]);
  if (!S.alive()) return;
  const rec = (br.data && (br.data.brands || []).find(b => b.id === brand.id)) || brand;
  const g = goalSheet(rec, (rr.data && (rr.data.rules || rr.data)) || {});
  const m = g.goal_metric, key = MEASURE_KEY[m];
  const parts = [];
  const goalOk = !(rr.error && !rr.data);
  if (!goalOk) parts.push('The goals did not load, so none is shown.');
  else if (isSet(g[key])) parts.push(`Ad calls judge ${brand.name} on ${measureWords(m)}: ${valueText(key, g[key])}` + (key !== 'target_roas' && isSet(g.target_roas) ? `, with a ${valueText('target_roas', g.target_roas)} ROAS goal.` : key === 'target_roas' && isSet(g.target_cpa) ? `, with ${valueText('target_cpa', g.target_cpa)} a sale as the cost goal.` : '.'));
  else parts.push(`No ${measureWords(m)} goal is set, so ad calls have nothing to judge ${brand.name} on yet.`);
  const tiles = [
    tile({ label: 'Goal measure', text: goalOk ? valueText(key, g[key]) : 'Not loaded', sub: h('span', { class: 'st7-tsub' }, measureLabel(m)), onClick: () => go('goals'), aria: 'Goal the calls judge on: open Goals and ad rules' }),
    /* the second goal: ROAS, or the cost per sale when the calls already judge on ROAS */
    key === 'target_roas'
      ? tile({ label: 'Goal CPA', text: goalOk ? valueText('target_cpa', g.target_cpa) : 'Not loaded', sub: h('span', { class: 'st7-tsub' }, 'Ad spend for one sale'), onClick: () => go('goals'), aria: 'Goal cost per sale: open Goals and ad rules' })
      : tile({ label: 'Goal ROAS', text: goalOk ? valueText('target_roas', g.target_roas) : 'Not loaded', sub: h('span', { class: 'st7-tsub' }, 'Triple Whale credit'), onClick: () => go('goals'), aria: 'Goal ROAS: open Goals and ad rules' }),
  ];
  const items = (ex && ex.data && ex.data.items) || [];
  const fx = fixedTotal(items);
  tiles.push(tile({ label: 'Fixed costs', text: ex && ex.data ? (fx.monthly ? money(fx.monthly) : items.length ? 'Not monthly' : 'None yet') : 'Not loaded', sub: h('span', { class: 'st7-tsub' }, ex && ex.data ? (fx.monthly ? 'a month' : '') + (fx.pct.length ? (fx.monthly ? ', plus ' : '') + fx.pct.join(' and ') : '') || (items.length ? items.length + ' lines' : 'Add them on Costs') : ''), onClick: () => go('costs'), aria: 'Fixed costs: open Costs' }));
  if (P.team) {
    const shop = cr && cr.data ? (cr.data.clients || []).find(c => c.act_id === brand.id) || null : null;
    const rows = connectionRows(rec, shop, { plain: true });
    const okN = rows.filter(reading).length, badRow = rows.find(r => !reading(r)), askRow = rows.find(r => r.state === 'scopes');
    tiles.push(tile({ label: 'Sources connected', text: rows.length ? okN + ' of ' + rows.length : 'None', sub: h('span', { class: 'st7-tsub' }, badRow ? badRow.name + ' needs a look' : askRow ? '1 needs a step' : 'All connected'), onClick: () => go('connections'), aria: 'Sources connected: open Connections' }));
    if (badRow) parts.push(`${okN} of ${rows.length} sources are connected; ${badRow.name} needs a look.`);
    else if (rows.length) parts.push(`All ${rows.length} sources are connected.` + (askRow ? ' Shopify reads orders and asks its store owner to open the app once for one more permission.' : ''));
    const row0 = ac && ac.data && (ac.data.accounts || []).find(a => a.act_id === brand.id);
    if (row0) {
      const ho = handsOffState(row0.goals, brand.id);
      tiles.push(tile({ label: 'Ad calls', text: ho.on ? 'Hands off' : 'On', sub: h('span', { class: 'st7-tsub' }, ho.saved ? 'Saved on the brand' : 'Agency standard'), onClick: () => go('handsoff'), aria: 'Ad calls: open Hands off' }));
      if (ho.on) parts.push('Hands off: no calls are made on this brand.');
    }
  }
  say.textContent = parts.join(' ');
  krow.replaceChildren(...tiles);
  krow.dataset.n = String(tiles.length);
}
const money = n => '$' + Math.round(+n).toLocaleString('en-US');
/* a cost line's amount with thousands marks (lineText prints $98765432.10): cents only when there are cents */
export const amountText = x => { const k = howOf(x.kind), n = +x.amount || 0; return k.unit === 'pct' ? lineText(x) : '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' ' + k.label.toLowerCase(); };
const capFirst = t => String(t).charAt(0).toUpperCase() + String(t).slice(1);
/* when a line runs: never "From null" */
export const runsText = x => (x.start_date ? 'From ' + x.start_date : 'Since it was added') + (x.end_date ? ' to ' + x.end_date : '');
/** Fixed lines still running, as a month: { monthly, pct: ['2% of revenue'], other: n }. */
export function fixedTotal(items, today = new Date().toISOString().slice(0, 10)) {
  const PER = { monthly: 1, weekly: 52 / 12, daily: 365 / 12, quarterly: 1 / 3, yearly: 1 / 12 };
  let monthly = 0, other = 0; const pct = [];
  for (const x of items || []) {
    if (x.end_date && x.end_date < today) continue;
    if (x.start_date && x.start_date > today) continue;
    const k = howOf(x.kind);
    if (k.unit === 'pct') pct.push(amountText(x));
    else if (PER[x.kind]) monthly += (+x.amount || 0) * PER[x.kind];
    else other++;
  }
  return { monthly: Math.round(monthly), pct, other };
}

/* ---------- 1. goals and ad rules ---------- */
async function goalsSection(S) {
  const { brand, P } = S;
  const [br, rr] = await Promise.all([brandsRead(), rulesRead(brand.id)]);
  const rec = (br.data && (br.data.brands || []).find(b => b.id === brand.id)) || brand;
  if (rr.error && !rr.data) throw new Error('The ad rules did not load: ' + errText(rr.error));
  const before = goalSheet(rec, (rr.data && (rr.data.rules || rr.data)) || {});
  const after = { ...before };
  const touched = new Set();
  const ro = !P.save;
  const why = (session().role === 'client' || session().asClient) ? 'Read only in this view.' : brand.handsOff ? 'This brand is hands off.' : 'This login reads goals only.';
  const saveBtn = btn('Save goals', { kind: 'yes', onClick: () => doSave() });
  const undoBtn = btn('Undo my changes', { kind: 'quiet', onClick: () => { Object.assign(after, before); touched.clear(); paintAll(); } });
  const count = h('span', { class: 'st7-count', role: 'status' });
  const failEl = fail();
  const paint = () => {
    /* a measure change clears the platform goals with it: those are told apart, never counted as edits */
    const { made: n, cleared } = changeCount(goalChanges(before, after));
    saveBtn.disabled = !n; undoBtn.hidden = !n;
    saveBtn.querySelector('span').textContent = n ? 'Save ' + n + (n === 1 ? ' change' : ' changes') : 'Save goals';
    count.textContent = n ? n + (n === 1 ? ' change not saved yet' : ' changes not saved yet') + (cleared ? '. Saving also clears ' + cleared + (cleared === 1 ? ' platform goal.' : ' platform goals.') : '') : 'Everything is saved. Every page reads these goals.';
    const bar = count.closest && count.closest('.st7-save'); if (bar) bar.classList.toggle('dirty', !!n);
  };
  const typed = key => v => { after[key] = String(v).trim() === '' ? null : String(v).trim(); touched.add(key); failEl.hidden = true; paint(); };
  const goalField = (key, o = {}) => {
    const f = field({ label: o.label || NAMES[key], type: 'number', value: isSet(after[key]) ? String(after[key]) : '', placeholder: 'Not set', step: o.step || 1, min: 0, hint: o.hint, disabled: ro, why,
      validate: v => badValue(key, String(v || '').trim() || null, after.goal_metric), onInput: typed(key) });
    if (MEASURE_KEY[after.goal_metric] === key) { f.el.classList.add('st7-judged'); f.el.querySelector('label').append(h('em', { class: 'st7-tag' }, 'Ad calls judge on this')); }
    return f.el;
  };

  /* What we aim for */
  const aim = h('div', { class: 'st7-fields' });
  const plat = h('div', { class: 'st7-fields three' });
  const platWarn = h('div');
  const measure = ro ? h('b', { class: 'st7-ro' }, measureLabel(after.goal_metric)) : seg({ items: GOAL_METRICS.map(x => ({ id: x.id, label: x.label })), value: after.goal_metric, label: 'Judge ads on', onChange: id => {
    after.goal_metric = id;
    /* a platform goal is in the goal measure: one typed in the old unit is not saved as the new one (back on undo) */
    for (const k of PLATFORM_KEYS) { touched.delete(k); after[k] = id === before.goal_metric ? before[k] : null; }
    paint(); drawAim(); drawPlat();
  } });
  const unit = () => (after.goal_metric === 'roas' ? { step: 0.05, hint: 'A ROAS, like 2.5' } : after.goal_metric === 'cpl' ? { step: 0.05, hint: 'Dollars per lead' } : { step: 1, hint: after.goal_metric === 'ncpa' ? 'Dollars per new customer' : 'Dollars per sale' });
  function drawAim() {
    aim.replaceChildren(goalField('target_roas', { step: 0.05, hint: 'Sales Triple Whale credits to the ads over their spend' }), goalField('target_cpa', { hint: 'Ad spend for one sale' }),
      goalField('goal_ncpa', { hint: 'Ad spend for one new customer' }), goalField('goal_cpl', { step: 0.05, hint: 'Ad spend for one lead' }));
  }
  function drawPlat() {
    const u = unit();
    const cleared = after.goal_metric !== before.goal_metric && PLATFORM_KEYS.some(k => isSet(before[k]) && !touched.has(k));
    platWarn.replaceChildren(cleared ? note('The platform goals were in the old measure, so saving clears them. Type new ones in ' + measureWords(after.goal_metric) + ', or leave them blank.', true) : '');
    plat.replaceChildren(...['meta', 'google', 'tiktok'].map(p => goalField('goal_' + p, { ...u, label: h('span', { class: 'st7-pl' }, logo(p), NAMES['goal_' + p]) })));
  }
  function paintAll() { drawAim(); drawPlat(); paint(); if (measure.querySelector) { const b = measure.querySelector('[data-id="' + after.goal_metric + '"]'); if (b && b.getAttribute('aria-checked') !== 'true') b.click(); } rulesBox.replaceChildren(...ruleLines()); }
  drawAim(); drawPlat();
  const aimCard = card({ title: 'Goals', answer: 'Ad calls judge every ad set on one measure. The other goals still show on Ads and Reports. Blank means Not set.' });
  put(aimCard, h('div', { class: 'st7-in' },
    h('div', { class: 'st7-meas' }, h('span', { class: 'st7-lbl' }, 'Judge ads on'), h('div', { class: 'st7-segw' }, measure)),
    aim, h('h3', { class: 'st7-h3' }, 'Per platform'), h('p', { class: 'st7-sub' }, 'Used instead of the brand goal for that platform’s ads, in the measure above.'), platWarn, plat));

  /* When we wait, scale and cut */
  /* a blank box shows the agency standard it falls back to (profit/worker/src/brand.js TEST_KEYS) */
  const rule = (key, o = {}) => numIn({ value: after[key], label: NAMES[key], disabled: ro, std: key === 'judge_spend' ? spendStd() : RULE_STD[key], ...o, onInput: v => typed(key)(v) });
  const spendStd = () => (isSet(after.target_cpa) ? String(Math.round(+after.target_cpa * 3)) : '3x');
  /* the last box and its full stop never part at a line end */
  const tail = (...parts) => h('span', { class: 'st7-nw' }, ...parts);
  const line = (word, ...parts) => h('p', { class: 'st7-rule' }, h('b', null, word), ' ', ...parts);
  const ruleLines = () => [
    line('Wait', 'Make no call on an ad set until it has spent ', rule('cr_judge_x', { suffix: 'x', step: 0.5 }), ' its goal and run ', tail(rule('cr_min_days', { suffix: 'days' }), '.')),
    line('Scale', 'an ad set with ', rule('cr_scale_buys'), ' or more results on goal.'),
    line('Cut', 'when it spent ', rule('cr_cut_zero_x', { suffix: 'x', step: 0.5 }), ' the goal with no result, or ', rule('cr_cut_spend_x', { suffix: 'x', step: 0.5 }), ' the goal at more than ',
      rule('cr_cut_cpa_x', { suffix: 'x', step: 0.1 }), ' the goal cost per sale. Never while its ROAS beats the goal ROAS.'),
    line('A new test', 'is judged after ', rule('judge_days', { suffix: 'days' }), ' or once it has spent ', tail(rule('judge_spend', { prefix: '$' }), '.')),
  ];
  const rulesBox = h('div', { class: 'st7-rules' }, ...ruleLines());
  /* no card around the four rule cards: the heading sits on the page ground */
  const rulesCard = h('section', { class: 'st7-rulecard', 'aria-labelledby': 'st7-rules-h' },
    h('div', { class: 'st7-rhead' }, h('h3', { class: 'st7-rh', id: 'st7-rules-h' }, 'Ad call rules'), h('p', { class: 'st7-sub' }, 'The rules every ad call follows. A blank box uses the agency standard, shown in gray inside it.')), rulesBox);

  /* What every page shows now: the resolver's own answers */
  const reads = h('div', { class: 'st7-reads' }, skeleton7('rows', { n: 4 }));
  const showCard = card({ cls: 'st7-fill', title: 'Goals in use', answer: 'The goal Home, Ads and the call list read for ' + brand.name + ' right now. Month and sale goals are set on their own plans.' });
  put(showCard, reads, h('div', { class: 'st7-links' },
    h('a', { class: 'l7-btn', href: pageHref(brand, 'home') }, h('span', null, 'Open Home')), h('a', { class: 'l7-btn', href: pageHref(brand, 'ads', 'meta') }, h('span', null, 'Open Ads on Meta'))));
  drawReads(S, reads);

  async function doSave() {
    const changes = goalChanges(before, after);
    if (!changes.length || saveBtn.getAttribute('aria-busy')) return;
    const bad = badChanges(changes);
    if (bad.length) { showFail(failEl, new Error(bad.join(' '))); return; }
    const lines = changeLines(changes);
    const ok = await ask7({ title: 'Save these goals?', yes: 'Save ' + changes.length + (changes.length === 1 ? ' change' : ' changes'), no: 'Keep editing',
      body: h('div', null, h('ul', { class: 'st7-diff' }, changes.map((c, i) => h('li', null, h('span', null, c.name), h('s', null, valueText(c.key, c.from, c.fromMeasure)), ic('arrow'), h('b', null, valueText(c.key, c.to, c.toMeasure)), c.cleared ? h('small', null, lines[i].split(' (')[1] ? '(' + lines[i].split(' (')[1] : '') : null))),
        h('p', { class: 'st7-sub' }, 'Home, Ads and the call list read the new values right away.' + (isSample() ? ' Sample world: nothing is sent.' : ''))) });
    if (!ok) return;
    saveBtn.setAttribute('aria-busy', 'true'); failEl.hidden = true;
    try { await saveGoals(brand, before, after); toast7({ text: said() }); S.redraw(); }
    catch (e) {
      /* part of it saved: the page is drawn again from what is now saved and the toast names what did and did not */
      if (e && e.saved && e.saved.length) { toast7({ text: 'Not all saved: ' + errText(e), ms: 9000 }); S.redraw(); }
      else showFail(failEl, e);
    }
    saveBtn.removeAttribute('aria-busy');
  }
  paint();
  /* the goal beside what every page reads, then the rule sentences full width as the centerpiece */
  const grid = h('div', { class: 'st7-grid fill' }, span(7, aimCard), span(5, showCard));
  const merCard = merChannelsCard(brand, merChannelsOf(((rr.data && (rr.data.rules || rr.data)) || {}).mer_channels), { ro: !P.team, why: 'The agency team sets which sales count in MER.' });
  const dayCard = P.team ? dailyChannelsCard(brand, dailyChannelsOf(((rr.data && (rr.data.rules || rr.data)) || {}).daily_channels)) : null;
  /* the Buying check-in's switches: the agency team only (a client never sees them) */
  const buyCard = P.team && !(session().role === 'client' || session().asClient) ? buyingCard(brand, (rr.data && (rr.data.rules || rr.data)) || {}, { ro: !P.save, goalRoas: isSet(before.target_roas) ? +before.target_roas : null, parts: { numIn, switch7, ask7 } }) : null;
  const postsBox = P.team && !(session().role === 'client' || session().asClient) ? clientPostsCard(brand) : null;
  return h('div', { class: 'st7-sec' }, grid, merCard, dayCard, postsBox, rulesCard,
    ro ? lock('Goals and ad rules are read only here. ' + why) : h('div', { class: 'st7-save' }, count, h('span', { class: 'sp' }), failEl, undoBtn, saveBtn), buyCard);
}

/** Sales channels that count in MER (Cole 2026-12-07): the brand's one rule, so every person sees the same Store MER.
    Online store ticked and locked; each other box saves on its own the moment it moves (rules.save mer_channels). */
export function merChannelsCard(brand, saved, { ro = false, why = '' } = {}) {
  let cur = merChannelsOf(saved);
  const say = h('p', { class: 'st7-sub', role: 'status' }, 'Counted now: ' + merChannelsText(cur) + '.');
  const row = (label, note, sw) => h('div', { class: 'st7-swl' }, h('span', null, h('b', null, label), h('small', null, note)), sw);
  const box = c => switch7({ on: cur.includes(c.id), label: c.label + ' counts in MER', disabled: ro, onChange: async on => {
    const next = merChannelsNext(cur, c.id, on);
    try { await saveMerChannels(brand, next); cur = next; say.textContent = 'Counted now: ' + merChannelsText(cur) + '.'; toast7({ text: on ? c.label + ' counts in MER now' : c.label + ' no longer counts in MER' }); return true; }
    catch (e) { toast7({ text: 'Not saved: ' + errText(e), ms: 7000 }); return false; }
  } });
  const c = card({ title: 'Sales that count in MER', answer: 'Store MER is these sales over all ad spend, the same for everyone who opens ' + brand.name + '. Amazon ads count only when Amazon sales do.' });
  put(c, h('div', { class: 'st7-in' },
    row('Online store', 'Always counts', switch7({ on: true, label: 'Online store counts in MER', disabled: true })),
    ...MER_CHANNEL_CHOICES.map(x => row(x.label, x.note, box(x))), say, ro ? h('p', { class: 'st7-sub' }, why) : null));
  return c;
}

/** Which sales channels the client daily shows (2026-12-09, agency only: clients never see this card). Online store
    always leads; each other box saves on its own the moment it moves (rules.save daily_channels). */
export function dailyChannelsCard(brand, saved) {
  let cur = dailyChannelsOf(saved);
  const words = () => cur == null ? 'Not set yet: online store, plus Amazon when Triple Whale has Amazon orders this month.' : 'The daily shows: ' + dailyChannelsText(cur) + '.';
  const say = h('p', { class: 'st7-sub', role: 'status' }, words());
  const row = (label, note, sw) => h('div', { class: 'st7-swl' }, h('span', null, h('b', null, label), h('small', null, note)), sw);
  const box = c => switch7({ on: (cur || []).includes(c.id), label: c.label + ' on the client daily', onChange: async on => {
    const next = dailyChannelsNext(cur, c.id, on);
    try { await saveDailyChannels(brand, next); cur = next; say.textContent = words(); toast7({ text: on ? c.label + ' is on the daily now' : c.label + ' is off the daily' }); return true; }
    catch (e) { toast7({ text: 'Not saved: ' + errText(e), ms: 7000 }); return false; }
  } });
  const c = card({ title: 'Sales channels on the client daily', answer: 'Sales on the daily is the online store. Each channel ticked here gets its own line under it. Only the agency sees this.' });
  put(c, h('div', { class: 'st7-in' },
    row('Online store', 'Always the Sales line', switch7({ on: true, label: 'Online store on the client daily', disabled: true })),
    ...DAILY_CHANNEL_CHOICES.map(x => row(x.label, x.note, box(x))), say));
  return c;
}

/** Which client posts go out and the weekly's day (2026-12-15, Cole: "each client can turn the daily and the weekly on
    or off, and pick the day, same default for every brand"). Agency only. Each switch saves the moment it moves. */
const DAY3 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export function clientPostsCard(brand, { today = new Date() } = {}) {
  const c = card({ title: 'Client posts', answer: 'What goes to ' + brand.name + '’s client channel, and when.' });
  const body = h('div', { class: 'st7-in', 'aria-live': 'polite' });
  put(c, body);
  /* A failed save in plain words: rights and sign in from errText, anything else (a 5xx, no answer) one fixed line, never a raw code. */
  const failWords = e => e && e.status === 403 ? 'This login cannot change client posts.' : e && e.status === 401 ? errText(e) : APP_NAME + ' did not answer. Try again.';
  const row = (label, note, el) => { const sm = h('small', null, note); return { el: h('div', { class: 'st7-swl' }, h('span', null, h('b', null, label), sm), el), sm }; };
  const draw = () => {
    body.replaceChildren(skeleton7('switches', { n: 3 }));
    read('/api/client-posts?act=' + encodeURIComponent(brand.id), { worker: 'ah', fresh: true }).then(v => {
      if (!v || v.error) throw new Error((v && v.error) || 'could not read');
      const cur = { daily: !!v.daily, weekly: !!v.weekly, monthly: !!v.monthly, day: +v.weekly_day || 1 };
      const say = h('p', { class: 'st7-posts-say', role: 'status' });
      const wkNote = () => 'Last week’s report. ' + (cur.weekly ? 'Next: ' + nextWeekly(cur.day, today) : 'Off');
      const moNote = () => 'Last month’s report. ' + (cur.monthly ? 'Next: ' + nextMonthly(today) : 'Off');
      const dayNote = h('small');
      const dayRow = h('div', { class: 'st7-dayrow' });
      let wk, mo;
      const errMsg = h('span'), errBox = h('div', { class: 'st7-posts-err', role: 'alert', hidden: '' });
      let daily;
      const paint = () => {
        daily.sm.textContent = 'Yesterday’s numbers. ' + (cur.daily ? 'Next: tomorrow' : 'Off');
        say.textContent = postsWords(cur);
        dayNote.textContent = 'Covers the last full Monday to Sunday.';
        wk.sm.textContent = wkNote(); mo.sm.textContent = moNote(); dayRow.hidden = !cur.weekly;
      };
      /* Save first; the control moves only on a yes. The saved toast carries Undo (DESIGN 5f), which saves the old value back. */
      /* Phones: the toast sits 88px up from the bottom, over the lower rows. Make room under the page and scroll the
         control just changed clear of it, so the switch and the read-back stay readable while the toast is up. */
      const clearOfToast = el => {
        if (!el || !el.getBoundingClientRect) return;
        const room = matchMedia('(max-width: 767px)').matches ? 170 : 110;
        document.body.style.paddingBottom = room + 'px';
        setTimeout(() => { document.body.style.paddingBottom = ''; }, 6500);
        const sum = body.querySelector('.st7-posts-sum');
        const low = Math.max(el.getBoundingClientRect().bottom, sum ? sum.getBoundingClientRect().bottom : 0);
        const over = Math.min(low - (innerHeight - room), el.getBoundingClientRect().top - 72);
        if (over > 0) scrollBy({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      };
      const save = async (patch, said, back, fail) => {
        try {
          await write('posts.save', { act: brand.id, ...patch });
          errBox.hidden = true;
          clearOfToast(document.activeElement);
          toast7({ text: said, undo: back ? async () => { try { await write('posts.save', { act: brand.id, ...back }); } catch (e) { toast7({ text: 'Not put back. ' + failWords(e), ms: 7000, tone: 'bad' }); } draw(); } : null });
          return true;
        } catch (e) {
          /* DESIGN 5f: an error that needs action is never a toast. It sits in the card with Retry; Retry saves the same
             change again and re-reads, so the switches show what is really stored. */
          errMsg.textContent = fail + ' ' + failWords(e).replace(/ Try again\.$/, '');
          errBox.replaceChildren(ic('alert'), errMsg, btn('Retry', { icon: 'refresh', onClick: async () => { try { await write('posts.save', { act: brand.id, ...patch }); toast7({ text: said }); draw(); } catch (e2) { errMsg.textContent = 'Still not saved. ' + failWords(e2).replace(/ Try again\.$/, ''); } } }));
          errBox.hidden = false;
          errBox.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
          return false;
        }
      };
      const makeDay = () => seg({ label: 'Weekly report day', value: String(cur.day), items: DAY3.map((d, i) => ({ id: String(i + 1), label: d })),
        onChange: async id => {
          if (+id === cur.day) return;
          const was = cur.day; cur.day = +id; paint();
          if (!(await save({ weekly_day: cur.day }, 'Weekly report moved to ' + DAY_FULL[cur.day - 1] + 's for ' + brand.name, { weekly_day: was }, 'Could not move the weekly report to ' + DAY_FULL[cur.day - 1] + 's.'))) { cur.day = was; paint(); dayRow.lastChild.replaceWith(makeDay()); }
        } });
      put(dayRow, h('span', null, h('b', null, 'Goes out on'), dayNote), makeDay());
      const sw = (key, label, name) => switch7({ on: cur[key], label, onChange: async on => {
        if (!(await save({ [key]: on }, name + ' ' + (on ? 'on' : 'off') + ' for ' + brand.name, { [key]: !on }, 'Could not switch the ' + name.toLowerCase() + ' ' + (on ? 'on' : 'off') + '.'))) return false;
        cur[key] = on; paint(); return true;
      } });
      daily = row('Daily', '', sw('daily', 'Daily client post', 'Daily post'));
      wk = row('Weekly', '', sw('weekly', 'Weekly client report', 'Weekly report'));
      mo = row('Monthly', '', sw('monthly', 'Monthly client report', 'Monthly report'));
      paint();
      body.replaceChildren(daily.el, h('div', { class: 'st7-posts-wk' }, wk.el, dayRow), mo.el, errBox, h('div', { class: 'st7-posts-sum' }, say));
    }).catch(e => body.replaceChildren(stateBox({ kind: 'error', compact: true, title: 'Could not read the client posts', text: APP_NAME + ' did not answer. Nothing changed.', action: 'Retry', onAction: () => draw() })));
  };
  draw();
  return c;
}

/** The client posts in one plain sentence. */
export function postsWords(cur) {
  const on = [cur.daily && 'the daily every morning', cur.weekly && 'the weekly on ' + DAY_FULL[cur.day - 1] + 's', cur.monthly && 'the monthly on the 1st'].filter(Boolean);
  if (!on.length) return 'Nothing goes to the client channel.';
  return 'What goes out: ' + (on.length > 1 ? on.slice(0, -1).join(', ') + ' and ' + on[on.length - 1] : on[0]) + '.';
}
const fmtNext = d => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(/ /g, '\u00a0');
/** The next weekly send: the picked weekday (1 = Monday) after today, never today. "Wed, Dec 16" */
export function nextWeekly(day, today = new Date()) {
  const d0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const dow = (d0.getDay() + 6) % 7 + 1, add = ((day - dow + 7) % 7) || 7;
  return fmtNext(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + add));
}
/** The next monthly send: the 1st of next month. "Fri, Jan 1" */
export function nextMonthly(today = new Date()) { return fmtNext(new Date(today.getFullYear(), today.getMonth() + 1, 1)); }

/** The tracking line in plain words and plain dates (audit 12-06: "Rows since 2026-10-01, last 14 days, 100% of 1323
    orders" was hard to read). */
export const plainDay = d => { const s = String(d || ''); return /^\d{4}-\d\d-\d\d/.test(s) ? new Date(s.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : s; };
export const trackSince = v => (v && v.from ? 'Tracking since ' + plainDay(v.from) + '. Checked over the last 14 days.' : 'No orders from our own tracking yet.');
export const trackSeen = v => (!v || v.share == null ? 'No orders matched yet' : Math.round(v.share * 100) + '% of ' + Number(v.orders || 0).toLocaleString('en-US') + ' orders matched');

/** Store MER has no box here: it comes from the month's plan. When none is typed, one plain line says what stands in. */
export function storeMerLine(g) {
  if (!g || g.rung === 'sale' || g.rung === 'month') return null;
  return g.rung === 'brand' ? 'No store MER goal for this month, so pages use the goal ROAS. Set the month’s sales and spend on Plan.'
    : 'No store MER goal for this month. Set the month’s sales and spend on Plan.';
}
const RUNG = { sale: 'The sale plan', month: 'The monthly plan', platform: 'Set here for this platform', brand: 'Set here for the brand', none: '' };
async function drawReads(S, box) {
  const b = session().brands.find(x => x.id === S.brand.id) || S.brand;
  const rows = await Promise.all([
    ['Sales', goalFor(b, 'sales')], ['Store MER', goalFor(b, 'store_mer')], ['Meta ROAS', goalFor(b, 'roas', { platform: 'meta' })], ['Meta cost per sale', goalFor(b, 'cpa', { platform: 'meta' })],
  ].map(async ([k, p]) => [k, await p.catch(() => null)]));
  if (!S.alive()) return;
  /* the number alone on the right; which goal it is ('December goal') goes in the small line under the name */
  box.replaceChildren(h('ul', { class: 'st7-list' }, rows.map(([k, g]) => {
    const sp = g && g.value != null ? splitGoal(g.name) : null;
    /* a plan's goal names itself ('December goal, the monthly plan'); a goal set here says only where it was set */
    const plan = g && (g.rung === 'sale' || g.rung === 'month');
    const where = !g ? 'Did not load' : !sp ? '' : plan ? [sp.label, RUNG[g.rung].toLowerCase()].filter(Boolean).join(', ') : RUNG[g.rung] || sp.label;
    /* the store MER standing in for itself with the ad ROAS goal says so, and where its own goal is set (audit 12-06) */
    const merLine = k === 'Store MER' ? storeMerLine(g) : null;
    return h('li', null, h('span', { class: 'st7-lt' }, h('b', null, k), merLine ? h('small', null, merLine, ' ', h('a', { href: '#/brand/' + (b.slug || S.brand.slug) + '/plan/index' }, 'Open Plan')) : where ? h('small', null, where) : null),
      h('span', { class: 'st7-lv' + (sp ? '' : ' none') }, sp ? sp.value : g ? 'Not set' : 'Not loaded'));
  })));
}

/* ---------- 2. costs ---------- */
async function costsSection(S) {
  const { brand, P } = S;
  const r = await expensesRead(brand.id);
  if (!r.data) throw new Error(errText(r.error));
  const items = r.data.items || [], src = costSources(r.data.sources);
  const failEl = fail();
  /* -> null when saved, else the words to show. A line someone else already removed is said plainly. */
  const run = async (change, ok, { inSheet = false } = {}) => {
    failEl.hidden = true;
    try { const j = await saveExpenses(brand, change); toast7({ text: said(j, ok) }); S.redraw(); return null; }
    catch (e) {
      if (e && e.gone) { toast7({ text: e.message }); S.redraw(); return null; }
      if (!inSheet) showFail(failEl, e);
      return 'Not saved: ' + errText(e);
    }
  };
  const remove = async x => {
    const ok = await ask7({ title: 'Remove ' + x.name + '?', yes: 'Remove it', tone: 'bad', body: h('p', { class: 'st7-sub' }, 'Removing a line takes it out of every month, past months too, so past profit changes. To stop counting it from now on, edit it and give it an end date instead.') });
    if (ok) run(list => { if (!list.some(y => String(y.id) === String(x.id))) throw goneError('Already removed.'); return list.filter(y => String(y.id) !== String(x.id)); }, 'Removed.');
  };
  const missing = src.filter(s => s.from === 'Missing').length, tw = src.filter(s => s.from === 'Triple Whale').length;
  const srcCard = card({ title: 'Cost sources', win: 'Last 30 days', answer: src.length ? (missing ? `${missing} of ${tw + missing} costs are missing from Triple Whale, so profit reads high by that much.` : `Triple Whale sends all ${tw} costs.`) : 'The cost sources have not been read yet.' });
  put(srcCard, src.length ? h('ul', { class: 'st7-list' }, src.map(s => h('li', null,
    h('span', { class: 'st7-lt' }, h('b', null, s.name), h('small', null, s.value || 'Nothing came through')),
    s.from === 'Missing' ? pill('bad', 'alert', 'Missing') : s.from === 'Triple Whale' ? pill('good', 'check', 'Triple Whale') : pill(null, 'edit', 'Set by hand'))))
    : stateBox({ kind: 'empty', title: 'Not read yet', text: 'Costs arrive with the next Triple Whale read.' }),
  src.some(s => s.from === 'This page') ? note('A margin set by hand replaces product cost, delivery, handling and fees in every profit number, so those lines above are not used.', true) : null);

  const fx = fixedTotal(items);
  const fixedCard = card({ id: 'st7-fixed', title: 'Fixed costs', win: items.length + ' of ' + MAX_LINES + ' lines',
    answer: h('span', null, items.length ? [fx.monthly ? money(fx.monthly) + ' a month' : null, fx.pct.length ? fx.pct.join(' and ') : null, fx.other ? fx.other + (fx.other === 1 ? ' other line' : ' other lines') : null].filter(Boolean).join(', plus ') + ' comes off profit.' : 'Rent, software and team costs that profit takes off each month.', h('span', { class: 'st7-ph' }, ' ' + items.length + ' of ' + MAX_LINES + ' lines used.')),
    head: P.team ? btn('Add a cost', { icon: 'plus', kind: 'yes', disabled: items.length >= MAX_LINES, onClick: () => costSheet(null, run) }) : null });
  const acts = x => h('span', { class: 'st7-ra' }, btn('Edit', { kind: 'quiet', aria: 'Edit ' + x.name, onClick: () => costSheet(x, run) }), btn('Remove', { kind: 'quiet', aria: 'Remove ' + x.name, onClick: () => remove(x) }));
  const cols = [
    { key: 'name', label: 'Cost', fmt: (v, x) => h('span', { class: 'st7-lt' }, h('b', null, v), h('small', null, capFirst(x.category_label || x.category || 'Other'))) },
    { key: 'amount', label: 'Amount', num: true, keep: true, fmt: (v, x) => amountText(x) },
    { key: 'start_date', label: 'Runs', drop: true, fmt: (v, x) => runsText(x) },
    { key: 'is_ad_spend', label: 'Counts as', drop: true, sort: false, fmt: (v, x) => countsAsText(x) },
    ...(P.team ? [{ key: 'id', label: 'Change', num: true, sort: false, keep: true, fmt: (v, x) => acts(x) }] : []),
  ];
  put(fixedCard, items.length ? table7({ cols, rows: items, sortKey: 'name', sortDir: 'asc' })
    : stateBox({ kind: 'empty', title: 'No fixed costs yet', text: P.team ? 'Add the brand’s rent, software and team costs so profit is real.' : 'The team adds the brand’s fixed costs here.', action: P.team ? 'Add a cost' : null, onAction: () => costSheet(null, run) }),
  items.length >= MAX_LINES ? note('Up to ' + MAX_LINES + ' lines. Remove an old one to add another.') : null, failEl, P.team ? null : lock('The team changes fixed costs.'));
  return h('div', { class: 'st7-sec' }, h('div', { class: 'st7-grid' }, span(5, srcCard), span(7, fixedCard)));
}
function costSheet(x, run) {
  const isNew = !x;
  const today = new Date().toISOString().slice(0, 10);
  const v = x ? { ...x } : { name: '', category: '', kind: 'monthly', amount: '', start_date: today.slice(0, 8) + '01', end_date: null, is_ad_spend: false, is_marketing_cost: false, notes: '' };
  let kind = v.kind || 'monthly', ad = !!+v.is_ad_spend, mk = !ad && !!+v.is_marketing_cost, endV = v.end_date || '';
  const name = field({ label: 'Name', value: v.name || '', placeholder: 'For example, warehouse rent', required: true });
  const cat = field({ label: 'Category', value: v.category_label || v.category || '', placeholder: 'For example, rent or software' });
  const how = field({ label: 'How often', type: 'select', value: kind, options: HOW.map(k => ({ value: k.id, label: k.label })), onInput: id => { kind = id; amt.el.querySelector('.l7-hint').textContent = howOf(kind).unit === 'pct' ? 'A percentage, like 2' : 'Dollars, like 1200 or 49.50'; } });
  const amt = field({ label: 'Amount', type: 'number', value: v.amount === '' ? '' : String(v.amount), hint: howOf(kind).unit === 'pct' ? 'A percentage, like 2' : 'Dollars, like 1200 or 49.50', step: 1, min: 0 });
  const start = field({ label: 'Starts', type: 'date', value: v.start_date || '' });
  const endBox = h('div');
  const drawEnd = () => {
    const end = field({ label: 'Ends (optional)', type: 'date', value: endV, hint: endV ? '' : 'Leave empty to keep counting it', onInput: d => { endV = d; drawEnd(); } });
    endBox.replaceChildren(end.el, endV ? btn('No end date', { kind: 'quiet', onClick: () => { endV = ''; drawEnd(); } }) : '');
  };
  drawEnd();
  const note2 = field({ label: 'Note (optional)', value: v.notes || '', placeholder: 'For example, billed on the 1st' });
  /* ad spend and marketing cost never both: turning one on turns the other off */
  const adSw = switch7({ on: ad, label: 'Counts as ad spend', onChange: n => { ad = n; if (n) { mk = false; mkSw.setAttribute('aria-checked', 'false'); } return true; } });
  const mkSw = switch7({ on: mk, label: 'Marketing cost', onChange: n => { mk = n; if (n) { ad = false; adSw.setAttribute('aria-checked', 'false'); } return true; } });
  const err = h('p', { class: 'st7-err', role: 'alert', hidden: '' });
  const bad = t => { err.textContent = t; err.hidden = false; };
  const go = btn(isNew ? 'Add the cost' : 'Save the cost', { kind: 'yes', onClick: async () => {
    if (go.getAttribute('aria-busy')) return;
    const line = { ...(x && x.id ? { id: x.id } : {}), name: String(name.value()).trim(), category: String(cat.value()).trim(), kind, amount: String(amt.value()).trim(), start_date: start.value(), end_date: endV || null, is_ad_spend: ad, is_marketing_cost: !ad && mk, notes: String(note2.value()).trim() };
    if (!line.name) return bad('Give the cost a name.');
    if (!amountOk(line.amount)) return bad('Type the amount as a plain number, like 1200 or 49.50.');
    line.amount = +line.amount;
    if (howOf(kind).unit === 'pct' && line.amount > 100) return bad('A percentage cannot be more than 100.');
    if (!line.start_date) return bad('Pick the date it starts.');
    if (line.end_date && line.end_date < line.start_date) return bad('The end date is before the start date.');
    /* the sheet stays open until the save lands; a refusal shows in it */
    err.hidden = true; go.setAttribute('aria-busy', 'true');
    const said2 = await run(list => {
      if (isNew) return [...list, line];
      if (!list.some(y => String(y.id) === String(x.id))) throw goneError('This line was removed by someone else. Nothing was saved.');
      return list.map(y => (String(y.id) === String(x.id) ? { ...y, ...line, category_label: line.category } : y));
    }, isNew ? 'Added.' : 'Saved.', { inSheet: true });
    go.removeAttribute('aria-busy');
    if (said2) bad(said2); else sh.close();
  } });
  const sh = sheet7({ title: isNew ? 'Add a fixed cost' : 'Edit ' + x.name, body: h('div', { class: 'st7-form' }, name.el, cat.el, h('div', { class: 'st7-two' }, how.el, amt.el), h('div', { class: 'st7-two' }, start.el, endBox),
    h('label', { class: 'st7-swl' }, h('span', null, h('b', null, 'Counts as ad spend'), h('small', null, 'Creator fees or an agency retainer that MER should count')), adSw),
    h('label', { class: 'st7-swl' }, h('span', null, h('b', null, 'Marketing cost'), h('small', null, 'Photo shoots, agency fees or tools that only Fully loaded MER counts')), mkSw), note2.el, err, h('div', { class: 'l7-sh-acts' }, go)) });
}

/* ---------- 3. connections ---------- */
/* Shopify permission ids in words */
export const SCOPE_WORDS = { read_analytics: 'store analytics', read_reports: 'sales reports by day', read_all_orders: 'orders older than 60 days', read_orders: 'orders', read_customers: 'customers', read_products: 'products',
  read_inventory: 'stock levels', read_marketing_events: 'marketing events', write_pixels: 'the visit pixel', read_customer_events: 'visit events' };
export const scopeText = s => SCOPE_WORDS[s] || s;
async function connectionsSection(S) {
  const { brand } = S;
  const [br, cr] = await Promise.all([brandsRead(), connectionsRead()]);
  const rec = (br.data && (br.data.brands || []).find(b => b.id === brand.id)) || brand;
  const shop = cr.data ? (cr.data.clients || []).find(c => c.act_id === brand.id) || null : null;
  /* last_reads ({ meta: iso }) fills the read time a plain id list cannot carry */
  const lr = rec && rec.last_reads && typeof rec.last_reads === 'object' ? rec.last_reads : {};
  /* the newest read we know of: the connection's own stamp, else the sync's last read (audit 12-06: Meta said Oct 8 while it synced minutes ago) */
  const rows = connectionRows(rec, shop, { plain: true }).map(r => (r.id === 'shopify' ? r : { ...r, lastSync: newest(r.lastSync, lr[r.id], lr[r.id + '_ads']) }));
  const tz = brand.tz || DEFAULT_TZ;
  const c = card({ title: 'Connections', win: rows.length + (rows.length === 1 ? ' source' : ' sources'),
    answer: readAnswer(rows) + (rows.some(r => r.state === 'scopes') ? ' Shopify asks for one more permission. Its row says how.' : '') });
  const order = [...rows].sort((a, b) => (a.tone === 'good' && !!a.lastSync) - (b.tone === 'good' && !!b.lastSync));
  const word = r => (r.tone === 'good' ? pill('good', 'check', r.label) : r.tone === 'bad' ? pill('bad', 'alert', r.label) : pill(null, r.tone === 'warn' ? 'alert' : 'plug', r.label));
  put(c, cr.error && !cr.data ? note('Shopify did not respond: ' + errText(cr.error), true) : null,
    rows.length ? h('ul', { class: 'st7-cons' }, order.map(r => h('li', { class: r.tone === 'good' ? '' : 'look' },
      h('span', { class: 'st7-cn' }, h('span', { class: 'st7-logo' }, logo(r.logo || r.id)), h('span', { class: 'st7-lt' }, h('b', null, r.name), r.note && !(r.missing && r.missing.length) ? h('small', null, r.note) : null)),
      h('span', { class: 'st7-cs' }, word(r)),
      h('span', { class: 'st7-cd' },
        r.missing && r.missing.length ? h('span', null, 'Shopify asks the store owner to allow ', h('b', null, r.missing.map(scopeText).join(', ')), '.') : null,
        /* the same read line on every reading source: days read (Shopify counts them), then when it last read */
        reading(r) || r.lastSync ? h('span', null, [r.days != null && r.id === 'shopify' && r.state !== 'none' ? r.days + ' days of orders read' : null, r.lastSync ? 'Last read ' + stamp(r.lastSync, tz) : 'No read reported yet'].filter(Boolean).join(' · ')) : null,
        r.error ? h('span', { class: 'bad' }, ic('alert'), r.error) : null),
      h('span', { class: 'st7-cx' }, r.install ? h('a', { class: 'l7-btn' + (r.state === 'none' ? ' yes' : ''), href: r.install, target: '_blank', rel: 'noopener noreferrer' }, h('span', null, r.state === 'none' ? 'Install in Shopify' : 'Open in Shopify'), ic('external')) : null))))
      : stateBox({ kind: 'empty', title: 'No sources yet', text: 'Connect Meta and Triple Whale when the brand is added.' }));
  return h('div', { class: 'st7-sec' }, c, S.P.team ? frameCopyCard(S, rec) : null);
}
/* Production files (2026-12-07, prod-api.md): the app is where the team uploads now. Per brand, a copy of each upload
   can still go to the brand's Frame.io project, for clients who review in Frame. One switch, the team only. */
export const FRAME_WORDS = Object.freeze({ on: "Each upload on a Production card is copied to this brand's Frame.io project.", off: "Uploads stay in the app only. Turn this on if the client reviews in Frame.io." });
function frameCopyCard(S, rec) {
  /* default on (prod-api.md); the real answer comes from GET /api/production/frame-copy { brands: { id: bool } } */
  const on = !(rec && rec.frame_copy === false);
  const words = h('small', null, on ? FRAME_WORDS.on : FRAME_WORDS.off);
  const sw = switch7({ on, label: 'Copy uploads to Frame.io', onChange: async next => {
    try {
      const j = await write('prod.framecopy', { act: S.brand.id, on: next });
      if (j && j.error) throw new Error(String(j.error));
      words.textContent = next ? FRAME_WORDS.on : FRAME_WORDS.off;
      toast7({ text: said(j, next ? 'Uploads now copy to Frame.io.' : 'Uploads stay in the app only.') });
      return true;
    } catch (e) { toast7({ text: 'That did not save: ' + ((e && e.message) || 'try again') }); return false; }
  } });
  const c = card({ title: 'Production files', answer: "Where uploads on this brand's Production cards go." });
  put(c, h('label', { class: 'st7-swl' }, h('span', null, h('b', null, 'Copy uploads to Frame.io'), words), sw));
  if (!isSample()) read('/api/production/frame-copy', { worker: 'ah' }).then(j => {
    const v = j && j.brands ? j.brands[S.brand.id] : undefined;
    if (typeof v !== 'boolean') return;
    sw.setAttribute('aria-checked', String(v)); words.textContent = v ? FRAME_WORDS.on : FRAME_WORDS.off;
  }).catch(() => {});
  return c;
}

/* ---------- 4. store source ---------- */
async function storeSection(S) {
  const { brand, P } = S;
  const [r, a] = await Promise.all([storeRead(brand.id), attrVisible(P) ? attrRead(brand.id) : null]);
  if (!r.data) throw new Error(errText(r.error));
  const v = storeView(r.data);
  const failEl = fail();
  const storeCard = card({ title: 'Store source', answer: 'Sales, orders and AOV on every page and client report are read from ' + (v.label || v.modeLabel) + '.' });
  const control = P.owner ? seg({ items: STORE_MODES.map(m => ({ id: m.id, label: m.label })), value: v.mode, label: 'Store source', onChange: async id => {
    if (id === v.mode) return;
    const m = STORE_MODES.find(x => x.id === id);
    const back = () => { const b = control.querySelector('[data-id="' + v.mode + '"]'); if (b) b.click(); };
    const ok = await ask7({ title: 'Read store sales from ' + m.label + '?', yes: 'Change it', body: h('p', { class: 'st7-sub' }, 'Was ' + v.modeLabel + '. ' + saleWords(m.hint) + ' Every page and client report reads it.') });
    if (!ok) { back(); return; }
    try { const j = await saveStore(brand, id); toast7({ text: said(j) }); S.redraw(); } catch (e) { showFail(failEl, e); back(); }
  } }) : h('b', { class: 'st7-ro' }, v.modeLabel);
  put(storeCard, h('div', { class: 'st7-in' }, h('div', { class: 'st7-meas' }, h('span', { class: 'st7-lbl' }, 'Read from'), h('div', { class: 'st7-segw' }, control)),
    h('p', { class: 'st7-sub' }, saleWords((STORE_MODES.find(m => m.id === v.mode) || {}).hint)),
    h('ul', { class: 'st7-list' }, h('li', null, h('span', { class: 'st7-lt' }, h('b', null, 'Reading now'), h('small', null, 'What the last 30 days were read from')), h('span', { class: 'st7-lv word' }, v.label || 'Not read yet')))),
  P.owner ? failEl : lock('Only the owner changes the store source.'));
  const out = [span(6, storeCard)];
  if (a) out.push(span(6, attrCard(S, a)));
  return h('div', { class: 'st7-sec' }, h('div', { class: 'st7-grid' }, ...out));
}
function attrCard(S, r) {
  const { brand, P } = S;
  if (!r.data) return stateBox({ kind: 'error', title: 'The credit source did not load', text: errText(r.error) });
  const v = attrView(r.data);
  const failEl = fail();
  const seen = trackSeen(v);
  const c = card({ title: 'Attribution', answer: 'Sales, ROAS and cost per sale are credited by ' + v.modeLabel + '. Spend never changes.' });
  const control = P.owner ? seg({ items: ATTR_MODES.map(m => ({ id: m.id, label: m.label })), value: v.mode, label: 'Credit source', onChange: async id => {
    if (id === v.mode) return;
    const m = ATTR_MODES.find(x => x.id === id);
    const back = () => { const b = control.querySelector('[data-id="' + v.mode + '"]'); if (b) b.click(); };
    const ok = await ask7({ title: 'Credit sales with ' + m.label + '?', yes: 'Change it', body: h('p', { class: 'st7-sub' }, 'Was ' + v.modeLabel + '. ' + saleWords(m.hint) + ' Spend never changes.') });
    if (!ok) { back(); return; }
    try { const j = await saveAttr(brand, id); toast7({ text: said(j) }); S.redraw(); } catch (e) { showFail(failEl, e); back(); }
  } }) : h('b', { class: 'st7-ro' }, v.modeLabel);
  put(c, h('div', { class: 'st7-in' }, h('div', { class: 'st7-meas' }, h('span', { class: 'st7-lbl' }, 'Credit by'), h('div', { class: 'st7-segw' }, control)),
    /* no hint line here: the card's answer already says who credits sales (the hint said it a second time) */
    h('ul', { class: 'st7-list' }, h('li', null, h('span', { class: 'st7-lt' }, h('b', null, APP_NAME + ' tracking'), h('small', null, trackSince(v))), h('span', { class: 'st7-lv word' }, seen)))),
  P.owner ? failEl : lock('Only the owner changes who gets credit.'));
  return c;
}

/* ---------- 5. hands off ---------- */
async function handsOffSection(S) {
  const { brand, P } = S;
  const r = await accountsRead();
  const row0 = r.data && (r.data.accounts || []).find(a => a.act_id === brand.id);
  if (!row0) throw new Error(r.error ? errText(r.error) : 'The brand was not in the answer.');
  const st = handsOffState(row0.goals, brand.id);
  const failEl = fail();
  const flip = async on => {
    const ok = await ask7({ title: on ? 'Turn on hands off?' : 'Turn ad calls back on?', yes: on ? 'Turn on hands off' : 'Turn calls on',
      body: h('p', { class: 'st7-sub' }, on ? 'Pages stop suggesting moves for this brand. They still show every number, but nothing asks you to approve, pause or change an ad.' : 'Calls come back on every page for this brand.') });
    if (!ok) return false;
    failEl.hidden = true;
    try { await saveHandsOff(brand, on); toast7({ text: said() }); S.redraw(); return true; }
    catch (e) { showFail(failEl, e); return false; }
  };
  const c = card({ title: 'Ad calls', answer: st.on ? 'Hands off: Home, Ads and the call list show read only lines and no moves.' : 'Calls are on: Home, Ads and the call list suggest moves for this brand.' });
  put(c, h('div', { class: 'st7-ho' },
    h('span', { class: 'st7-lt' }, h('b', { class: 'st7-big' }, st.on ? 'Hands off' : 'Calls on'), h('small', null, st.saved ? 'Saved on the brand' : 'Using the agency standard')),
    P.owner ? h('label', { class: 'st7-swl' }, h('span', null, h('b', null, 'Hands off'), h('small', null, 'The owner only. Asks first.')), switch7({ on: st.on, label: 'Hands off', onChange: flip })) : null),
  P.owner ? failEl : lock('Only the owner changes hands off.'));
  const who = card({ title: 'Who can edit', answer: 'What you can change on ' + brand.name + '.' });
  const rows = [['Goals and ad rules', 'The team and the brand’s own login', P.save], ['Fixed costs', 'The team', P.team], ['Store source and credit', 'The owner', P.owner], ['Hands off', 'The owner', P.owner]];
  put(who, h('ul', { class: 'st7-list' }, rows.map(([k, w, me]) => h('li', null, h('span', { class: 'st7-lt' }, h('b', null, k), h('small', null, w)), me ? pill(null, 'check', 'You can') : pill(null, 'lock', 'Read only')))));
  return h('div', { class: 'st7-sec' }, h('div', { class: 'st7-grid' }, span(6, c), span(6, who)));
}
