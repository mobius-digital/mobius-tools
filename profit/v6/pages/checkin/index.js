/* Agency > Buying check-in (owner, the new look only). THE ad calls page: budget moves and ads on / off live here and
   nowhere else (the Morning report links here for the calls).

   One brand at a time, top to bottom (step 2 of the rework, 2026-12-11, docs/handoffs/buying-brain.md):
     the brand tiles (store MER, campaigns that need a call), Morning / Afternoon, Check-in / The rules
     1 the MER strip (the MER the brand is judged on against the floor, 3 and 7 days, ad spend, revenue, CAC);
       in the afternoon Today so far and Budgets today sit under it
     2 N campaigns need a call: one row per campaign, closed, with its call strip; See why opens the ad sets, every
       write on its own line with its own Yes, the How much picker on raises, the proof, the day by day chart, the 8
       funnel tiles and the ads (Top N cards and All N rows; an ad opens the Ads > Creative ad card)
     3 Launching and Creative, 4 Channels, 5 What changed, 6 How past calls turned out: each loads after the
       account list is on screen, with its own skeleton and its own Try again; a failed one never breaks the page.

   Writes, through write.js only and only on a tap: a budget or off Yes = meta.check (dry) then meta.write (client
   line, Change Log, undo; big over 50% asks twice), then checkin.decide (move_id w:budget:<object> or
   w:pause:<object>); Undo = meta.undo + checkin.decide clear; a No = checkin.decide 'no' with the reason on the
   call's id; a launch date or "goes to" = checkin.launch; Make more / Start a brief / Not this one =
   checkin.brief; the four questions = checkin.rule; a launch = checkin.go (step 2, 2026-12-17: real Meta writes, made
   paused then turned on now or at a time, Change Log and undo), a stop = checkin.goStop; no goal = brand.save. */

import { AI_NAME } from '../../config.js';
import { h, ic } from '../../kit/v7-dom.js';
import { card, tile, btn, tabs7, seg, stateChip, table7, sheet7, toast7, stateBox, skeleton7, search7, select7, statGrid, well } from '../../kit/v7.js';
import { lineChart, legend } from '../../kit/charts.js';
import { salesByDay } from '../../metrics.js';
import { isSample } from '../../data.js';
import { write, setWriter } from '../../write.js';
import { isV7 } from '../../look.js';
import { session } from '../../session.js';
import { peekButton, restorePeek } from '../../kit/peek7.js';
import { windowFor } from '../../window.js';
import { openAdPanel } from '../ads/detail.js';
import { mediaBox, playThumb } from '../../kit/admedia.js';
import { expectOf, isBig, bigText } from '../ads/act-model.js';
import * as R from './reads.js';
import { sampleWrite, sampleTrend } from './sample.js';
import { css } from './style.js';
import * as M from './model.js';

const errText = e => (typeof e === 'string' && e) || (e && (e.message || e.error)) || 'That did not go through. Try again.';
/* the Meta routes answer a refusal as 200 { error }: that is a failure here, never a change */
const sure = r => { if (r && r.error) throw new Error(r.error); return r; };
const flagText = f => (f && typeof f === 'object' ? f.text : f) || '';
const flagBad = f => /no sales/i.test(flagText(f));
const merOf = v => (v && typeof v === 'object' ? v.mer : v);
const applied = dd => !!dd && dd.decision === 'yes';
const LS = 'ci.brand';
let TICKET = 0, EL = null, TAB = 'check', HALF = null, ACT = null, CHIPS = null, DATA = null, RULES = {}, PLAT = 'meta';
const PARTS = new Map();     // act:part -> { loading } | { data } | { error }
const CAMP = new Map();      // act:campaign id -> the See why read
const UI = { skip: new Map(), open: new Set(), pct: new Map(), step: new Map(), ads: new Map(), adSort: new Map(), filter: 'need', q: '', sort: 'need' };

const brandOf = act => (session().brands || []).find(b => b.id === act) || { id: act };
const chipOf = act => ((CHIPS && CHIPS.brands) || []).find(b => b.act_id === act) || {};
const camps = () => (DATA && DATA.account && DATA.account.campaigns) || [];
const decs = () => (DATA ? (DATA.decisions ||= {}) : {});
const cpaLine = () => (DATA && DATA.goal ? DATA.goal.cpa_line : null);
const CHG_UI = { days: 3 };
const keyOf = (act, p) => act + ':' + p + (p === 'changes' ? ':' + CHG_UI.days : '');   // What changed is kept per window

/* a CPA cell against the goal line: an arrow and a word as well as the color; a thin CPA stays grey */
function cpaCell(w) {
  const tone = M.cpaTone(w, cpaLine());
  const text = w && w.cpa != null ? M.usd(w.cpa) : M.DASH;
  if (!tone) return h('span', { class: 'ci7-cpa' + (w && w.thin ? ' is-thin' : '') }, text, w && w.thin && w.cpa != null ? h('span', { class: 'l7-sr' }, ', thin') : null);
  return h('span', { class: 'ci7-cpa is-' + tone }, ic(tone === 'good' ? 'arrow-down' : 'arrow-up'), text, h('span', { class: 'l7-sr' }, tone === 'good' ? ', at or under goal' : ', over goal'));
}
const pillEl = row => { const p = M.pillOf(row); return stateChip(p.tone === 'good' ? 'good' : p.tone === 'bad' ? 'bad' : null, p.text); };

/* ---------- top: one brand at a time (Cole 12-18: the 11 tiles across the top were clunky) ----------
   A brand picker that says how many calls each brand has, and Next brand: the next one with a call open. */
function top() {
  const asOf = CHIPS && CHIPS.asOf ? 'Read ' + new Date(CHIPS.asOf).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';
  return h('div', { class: 'ci7-top', id: 'ci7-top' },
    brandBar(),
    seg({ items: [{ id: 'am', label: 'Morning' }, { id: 'pm', label: 'Afternoon' }], value: HALF, label: 'Check-in', onChange: k => { HALF = k; setParam('half', k); if (ACT) openBrand(ACT); } }),
    tabs7({ items: [{ id: 'check', label: 'Check-in' }, { id: 'rules', label: 'The rules' }], value: TAB, label: 'Page', onChange: k => { TAB = k; setParam('tab', k === 'check' ? null : k); paint(); } }),
    asOf ? h('span', { class: 'l7-wn ci7-asof' }, asOf) : null);
}
const callWords = b => { const n = b.need || 0; return n ? (n === 1 ? '1 call' : `${n} calls`) : b.nodata ? `${b.nodata} not read` : 'nothing to do'; };
function nextBrand() {
  const list = (CHIPS && CHIPS.brands) || [], i = list.findIndex(b => b.act_id === ACT);
  if (list.length < 2) return null;
  for (let k = 1; k < list.length; k++) { const b = list[(i + k) % list.length]; if (b.need) return b; }
  return list[(i + 1) % list.length];
}
function brandBar() {
  const list = (CHIPS && CHIPS.brands) || [];
  if (!list.length) return null;
  const pick = select7({ value: ACT, label: 'Brand', options: list.map(b => ({ value: b.act_id, label: `${b.name}: ${callWords(b)}` })), onChange: v => { if (v !== ACT) openBrand(v); } });
  const left = list.filter(b => b.need && b.act_id !== ACT).length, nx = nextBrand();
  return h('div', { class: 'ci7-bbar', title: left ? `${left} other ${left === 1 ? 'brand has' : 'brands have'} calls` : 'No other brand has a call' }, pick.el,
    nx ? btn(`Next: ${nx.name}`, { icon: 'chevron-right', aria: `Next brand, ${nx.name}, ${callWords(nx)}`, onClick: () => openBrand(nx.act_id) }) : null);
}

/* which MER the strip is, in one line, and the other one beside it (2026-12-18: the check-in said 0.16x and the Morning
   report 37x for the same day, and neither said what it counted). Old answers without `says` keep the online line. */
export function basisLine(s) {
  const other = s.online ? { label: 'Online store only', y: merOf(s.online.y), d3: merOf(s.online.d3), d7: merOf(s.online.d7) } : s.other || null;
  const says = s.says || (s.online ? 'Counts the online store and its other channels' : null);
  if (!says && !other) return h('span');
  /* the same two windows as the tiles (yesterday, 7 days); a gap of 2x or more is set in ink so it is seen */
  const has = other && [other.y, other.d7].some(v => v != null);
  const main = [s.y && s.y.mer, s.d7 && s.d7.mer];
  const far = has && [other.y, other.d7].some((v, i) => v > 0 && main[i] > 0 && Math.max(v, main[i]) / Math.min(v, main[i]) >= 2);
  const nums = has ? h('span', { class: 'ci7-other' + (far ? ' far' : '') }, h('span', { class: 'ci7-nw' }, `${other.label}:`), ' ', h('span', { class: 'ci7-nw' }, h('span', { class: 'ci7-on' }, M.xx(other.y)), ' yesterday'), ', ', h('span', { class: 'ci7-nw' }, h('span', { class: 'ci7-on' }, M.xx(other.d7)), ' over 7 days.')) : null;
  const tail = nums || (s.basis === 'all' ? 'The online store split is not in for these days.' : null);
  return h('p', { class: 'l7-wn ci7-online' }, says ? h('b', null, says + '.') : null, tail ? (says ? ' ' : '') : null, tail);
}

/* ---------- 1. the store strip: four numbers, the money table folded under ---------- */
function merStrip() {
  const s = DATA && DATA.store;
  if (!s) return h('div', { class: 'l7-card' }, stateBox({ kind: 'empty', title: 'Store MER not read', text: 'The store numbers for yesterday are not in yet.' }));
  const y = s.y || {}, w7 = s.d7 || {}, p = M.merPill(y.mer, s.floor), lbl = M.clean(s.label || 'Store MER');
  const c = h('section', { class: 'l7-card ci7-store', 'aria-label': 'Store numbers' });
  c.append(h('div', { class: 'ci7-stiles' },
    tile({ label: lbl + ', yesterday', text: M.xx(y.mer), sub: h('div', { class: 'ci7-tsub' }, stateChip(p.tone === 'quiet' ? null : p.tone, p.text)) }),
    tile({ label: lbl + ', 7 days', text: M.xx(w7.mer), sub: h('div', { class: 'l7-wn' }, s.floor != null ? `Floor ${M.xx(s.floor)}` : 'No floor set') }),
    tile({ label: 'Ad spend, yesterday', text: M.usd(y.spend), sub: h('div', { class: 'l7-wn' }, `7 days ${M.usd(w7.spend)}`) }),
    tile({ label: 'CAC, 7 days', text: M.usd(w7.cac), sub: h('div', { class: 'l7-wn' }, `Yesterday ${M.usd(y.cac)}`) })));
  c.append(basisLine(s));
  if (ACT) c.append(h('div', { class: 'ci7-peek' }, peekButton(ACT, HALF === 'pm' ? 'today' : 'yesterday', { extra: { goal_mer: s.floor ?? null, name: ((CHIPS && CHIPS.brands) || []).find(b => b.act_id === ACT)?.name } })));
  const foot = h('div', { class: 'ci7-storef' });
  c.append(foot);
  const wins = [['Yesterday', y], ['3 days', s.d3 || {}], ['7 days', w7]];
  if (wins.slice(1).some(([, w]) => w.spend != null)) {
    const row = (label, f) => h('tr', null, h('th', { scope: 'row' }, label), ...wins.map(([, w]) => h('td', { class: 'l7-num' }, f(w))));
    foot.append(h('details', { class: 'ci7-making ci7-money-f' }, fold('Revenue, orders and new customers'),
      h('table', { class: 'ci7-money' }, h('thead', null, h('tr', null, h('th', null, h('span', { class: 'l7-sr' }, 'Measure')), ...wins.map(([l]) => h('th', { scope: 'col' }, l)))),
        h('tbody', null, row('Revenue', w => M.usd(w.revenue)), row('Ad spend', w => M.usd(w.spend)), row('MER', w => M.xx(w.mer)), row('Orders', w => M.int(w.orders)), row('New customers', w => M.int(w.new_customers)), row('CAC', w => M.usd(w.cac))))));
  }
  return c;
}

/* ---------- afternoon: today so far and budgets today ---------- */
const nowOf = () => (ACT ? PARTS.get(keyOf(ACT, 'now')) : null);
function nowBlock() {
  const x = nowOf();
  if (!x || x.loading) return h('div', { class: 'l7-card' }, skeleton7('tiles'));
  if (x.error) return h('div', { class: 'l7-card' }, stateBox({ kind: 'error', title: 'Today did not load', text: errText(x.error), action: 'Try again', onAction: () => loadPart(ACT, 'now', true) }));
  const nw = x.data, n = nw.now || {};
  const c = card({ title: 'Today so far', answer: M.clean(M.nowSay(nw)) });
  c.append(h('div', { class: 'ci7-tiles' }, M.nowTiles(n).map(t => tile({ label: t.label, text: t.now,
    sub: h('div', { class: 'l7-wn' }, 'normal by now', h('br'), h('span', { class: 'ci7-nw' }, t.normal + (t.vs != null ? `, ${M.pctShort(t.vs)}` : ''))) }))));
  if (n.site) c.append(h('p', { class: 'l7-note' }, M.clean(M.siteLine(n.site))));
  const said = M.clean(M.nowSay(nw)), signs = (nw.signs || []).filter(sg => M.clean(sg.text) !== said);
  if (signs.length) c.append(h('ul', { class: 'ci7-list' }, signs.map(sg => h('li', null, stateChip(sg.level === 'high' ? 'bad' : null, sg.level === 'high' ? 'Check now' : sg.level === 'med' ? 'Watch' : 'Note'), ' ', M.clean(sg.text)))));
  return c;
}
function budgetsToday() {
  const x = nowOf();
  if (!x || !x.data) return null;
  const rows = (x.data.budgets || []).map(b => ({ ...b, flagText: b.flag ? b.flag.text : '' }));
  rows.sort((a, b) => (b.flag ? 1 : 0) - (a.flag ? 1 : 0) || (b.spend || 0) - (a.spend || 0));
  const c = card({ title: 'Budgets today', answer: rows.some(r => r.flag) ? 'Flagged rows first. A budget near its cap early sits out the evening.' : 'Every budget is pacing normally.' });
  c.append(table7({ density: 'compact', rows, cols: [
    { key: 'name', label: 'Budget', fmt: (v, r) => h('span', { class: 'ci7-tn' }, v, h('span', { class: 'l7-wn ci7-ph' }, `${M.usd(r.budget)} a day. ${M.usd(r.spend)} spent, ${M.pctShort(r.pace)} of budget. Normal day ${M.usd(r.normal)}.${r.flag ? ' ' + M.clean(r.flag.text) : ''}`)) },
    { key: 'budget', label: 'Budget a day', num: true, fmt: v => M.usd(v) },
    { key: 'spend', label: 'Spent', num: true, fmt: v => M.usd(v) },
    { key: 'pace', label: 'Of budget', num: true, fmt: v => M.pctShort(v) },
    { key: 'normal', label: 'Normal day', num: true, fmt: v => M.usd(v) },
    { key: 'flagText', label: 'Flag', fmt: (v, r) => (r.flag ? h('span', null, stateChip(r.flag.level === 'high' ? 'bad' : null, 'Check'), ' ', M.clean(v)) : '') },
  ], empty: 'No active budget spent today.' }));
  return c;
}

/* ---------- 2. the platforms (Cole 12-18: "I expected Meta, Google and TikTok sections") ----------
   One tab per ad platform the brand runs, each with its own calls, and Creators. The count on a tab = calls still open. */
const partData = p => { const x = ACT ? PARTS.get(keyOf(ACT, p)) : null; return x && x.data; };
const chanCalls = ch => (ch.rows || []).filter(r => r.call && r.call.kind !== 'none');
const openCamps = () => camps().filter(c => c.need && !callSettled(c));
function platItems() {
  const items = [{ id: 'meta', label: 'Meta', count: openCamps().length || null }];
  const od = partData('other');
  for (const ch of (od && od.channels) || []) items.push({ id: ch.key, label: ch.name, count: chanCalls(ch).filter(r => !G_UI.done.has(r.id)).length || null });
  const cd = partData('creators');
  if (cd && (cd.rows || []).length) items.push({ id: 'creators', label: 'Creators', count: cd.rows.filter(r => r.need).length || null });
  return items;
}
function platTabs() {
  const items = platItems();
  if (!items.some(i => i.id === PLAT)) PLAT = 'meta';
  return tabs7({ items, value: PLAT, label: 'Platform', onChange: k => { PLAT = k; const b = EL && EL.querySelector('#ci7-platbody'); if (b) b.replaceChildren(platBody()); } });
}
function platBody() {
  if (PLAT === 'creators') return partCard('creators', 'Creators', 'rows', creatorsCard);
  if (PLAT !== 'meta') return partCard('other', 'Google and TikTok', 'rows', d => { const ch = (d.channels || []).find(x => x.key === PLAT); return ch ? chanCard(ch, d) : h('div', { hidden: true }); });
  return h('div', { class: 'l7-rows' }, M.noGoal(DATA) ? h('div', { id: 'ci7-goal' }, goalBox()) : null, h('div', { id: 'ci7-acct' }, accountCard()));
}
function platBlock() {
  return h('section', { class: 'ci7-plat', id: 'ci7-plat', 'aria-label': 'Calls by platform' },
    h('div', { class: 'ci7-plath' }, h('h2', { class: 'ci7-sech' }, 'Calls'), h('div', { id: 'ci7-plattabs' }, platTabs())),
    h('div', { id: 'ci7-platbody' }, platBody()));
}
/* a part loaded: new counts on the tabs; the open tab redrawn only when it is that part's */
function paintPlat() {
  const t = EL && EL.querySelector('#ci7-plattabs'); if (t) t.replaceChildren(platTabs());
  const b = EL && EL.querySelector('#ci7-platbody'); if (b && PLAT !== 'meta') b.replaceChildren(platBody());
}
function openMetaCall(c) {
  PLAT = 'meta'; UI.filter = 'all'; UI.open.add(c.id); loadCamp(c);
  const t = EL && EL.querySelector('#ci7-plattabs'); if (t) t.replaceChildren(platTabs());
  const b = EL && EL.querySelector('#ci7-platbody'); if (b) b.replaceChildren(platBody());
  const x = EL && EL.querySelector(`.ci7-camp[data-id="${CSS.escape(c.id)}"]`); if (x) x.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

/* ---------- 2. the account list ---------- */
/* ---------- no goal: say so and set it here (Cole 12-17: not "no calls", a Set goal button) ----------
   brand.save { act, target_cpa, target_roas }: the same brand goal Brand settings > Goals and ad rules saves (a
   partial save keeps every other setting). The agency rule: goal ROAS 2.5, cost per sale = order value / 2.5. */
const GOAL_UI = { open: false, busy: false };
function goalBox() {
  const ncpa = !!(DATA && DATA.goal && DATA.goal.measure === 'ncpa');
  const c = h('section', { class: 'l7-card ci7-goal', 'aria-label': 'Goal' },
    h('div', { class: 'ci7-goalh' }, h('div', null, h('h2', null, 'No goal set, so there are no calls'),
      h('p', { class: 'l7-wn' }, 'Set the goal and the calls show here. The agency rule: ROAS 2.5, cost per sale = order value divided by 2.5.')),
      GOAL_UI.open || ncpa ? null : btn('Set goal', { kind: 'yes', onClick: () => { GOAL_UI.open = true; repaintGoal(); } })));
  /* a brand judged on cost per new customer keeps that goal in its rules, not the account row: send it there */
  if (ncpa) { c.append(h('p', { class: 'l7-note' }, 'This brand is judged on cost per new customer. Set that goal in Brand settings, Goals and ad rules.')); return c; }
  if (!GOAL_UI.open) return c;
  const cpa = h('input', { class: 'l7-in', type: 'number', min: '1', step: '1', inputmode: 'decimal', 'aria-label': 'Goal cost per sale in dollars', placeholder: 'e.g. 25' });
  const roas = h('input', { class: 'l7-in', type: 'number', min: '0.5', step: '0.1', inputmode: 'decimal', 'aria-label': 'Goal ROAS', value: '2.5' });
  const err = h('p', { class: 'l7-wn ci7-goalerr', role: 'alert' });
  const save = btn('Save goal', { kind: 'yes', onClick: async () => {
    const body = M.goalBody(DATA.act_id, cpa.value, roas.value);
    if (body.error) { err.textContent = body.error; return; }
    if (GOAL_UI.busy) return; GOAL_UI.busy = true; save.disabled = true;
    try { await write('brand.save', body); toast7({ text: 'Goal saved. Reading the calls again.' }); GOAL_UI.open = false; openBrand(ACT, true); }
    catch (e) { err.textContent = 'Not saved: ' + errText(e); }
    finally { GOAL_UI.busy = false; save.disabled = false; }
  } });
  c.append(h('div', { class: 'ci7-goalf' },
    h('label', { class: 'ci7-field' }, h('span', { class: 'l7-wn' }, 'Cost per sale ($)'), cpa),
    h('label', { class: 'ci7-field' }, h('span', { class: 'l7-wn' }, 'ROAS'), roas),
    h('div', { class: 'ci7-goalb' }, save, btn('Cancel', { kind: 'quiet', onClick: () => { GOAL_UI.open = false; repaintGoal(); } }))), err);
  return c;
}
function repaintGoal() { const x = EL && EL.querySelector('#ci7-goal'); if (x) x.replaceChildren(goalBox()); }

function accountCard() {
  const acc = DATA && DATA.account;
  if (!acc) return h('div', { class: 'l7-card' }, stateBox({ kind: 'empty', title: 'No campaigns read', text: 'The live sales campaigns for this brand are not in yet.' }));
  const list = acc.campaigns || [];
  const c = h('section', { class: 'l7-card ci7-acct', 'aria-label': 'Campaigns' }, acctHead());
  const tools = h('div', { class: 'ci7-tools' }, seg({ items: [{ id: 'all', label: `Everything ${list.length}` }, { id: 'need', label: 'Needs a call' }], value: UI.filter, label: 'Show', onChange: k => { UI.filter = k; paintRows(); } }));
  if (list.length >= M.SEARCH_AT) {
    const s = search7({ value: UI.q, label: 'Search campaigns', placeholder: 'Search campaigns', onInput: v => { UI.q = v; paintRows(); } });
    tools.append(s.el, select7({ value: UI.sort, label: 'Sort', options: [{ value: 'need', label: 'Needs a call first' }, { value: 'spend', label: 'Spend' }, { value: 'cpa', label: 'CPA' }], onChange: v => { UI.sort = v; paintRows(); } }).el);
  }
  c.append(tools, h('div', { class: 'ci7-chead', 'aria-hidden': 'true' }, h('span', null, 'Campaign'), h('span', null, 'Budget a day'), h('span', null, 'Spend yesterday'), h('span', null, 'Sales yesterday'),
    h('span', null, 'CPA yesterday'), h('span', null, 'CPA 3 days'), h('span', null, 'CPA 7 days'), h('span', null, 'Call')), h('div', { class: 'ci7-rows', id: 'ci7-rows' }, rowsOf()));
  return c;
}
/* the heading counts what is still open, and "Yes to all" is what the open lines would move at the picked percent */
function acctHead() {
  const acc = DATA.account, list = acc.campaigns || [];
  const open = list.filter(c => c.need && !callSettled(c)), nd = list.filter(M.isNoData).length;
  const d = decs();
  const adds = M.addsOf(open.map(c => ({ writes: (M.stripOf(c, HALF, pctOf(c)).writes || []).filter(w => !applied(d[M.moveId(w)])) })));
  const sub = [M.clean(acc.line), M.addsLine(adds), M.goalWords(DATA.goal)].filter(Boolean).join(' ');
  return h('div', { id: 'ci7-ahead' }, h('div', { class: 'l7-card-h' }, h('h2', null, M.countLine({ ...acc, need: open.length }), nd ? h('span', { class: 'l7-wn ci7-nd' }, `${nd} not read`) : null)), sub ? h('p', { class: 'l7-csub' }, sub) : null);
}
function paintHead() { const x = EL && EL.querySelector('#ci7-ahead'); if (x && DATA && DATA.account) x.replaceWith(acctHead()); }
function rowsOf() {
  const shown = M.sortCampaigns(M.filterCampaigns(camps(), { q: UI.q, need: UI.filter === 'need' }), UI.sort);
  if (!shown.length) return [h('p', { class: 'l7-note ci7-empty' }, UI.q ? 'No campaign matches that search.' : 'Nothing needs a call. Switch to Everything to see every campaign.')];
  return shown.map(campRow);
}
function paintRows() { const x = EL && EL.querySelector('#ci7-rows'); if (x) x.replaceChildren(...rowsOf()); }
function repaintCamp(id) {
  const x = EL && EL.querySelector(`.ci7-camp[data-id="${CSS.escape(id)}"]`), c = camps().find(k => k.id === id);
  if (x && c) x.replaceWith(campRow(c));
  paintHead();
  const t = EL && EL.querySelector('#ci7-plattabs'); if (t) t.replaceChildren(platTabs());
}

function campRow(c) {
  const open = UI.open.has(c.id);
  const y = c.y || {};
  const head = h('button', { type: 'button', class: 'ci7-crow', 'aria-expanded': String(open), onclick: () => toggle(c) },
    h('span', { class: 'ci7-name' }, h('b', null, c.name), h('span', { class: 'l7-wn' }, M.clean(c.meta || '')), h('span', { class: 'l7-wn ci7-ph' }, M.phoneLine(c))),
    h('span', { class: 'ci7-n' }, M.usd(c.budget)), h('span', { class: 'ci7-n' }, M.usd(y.spend)), h('span', { class: 'ci7-n' }, M.int(y.sales)),
    h('span', { class: 'ci7-n' }, cpaCell(c.y)), h('span', { class: 'ci7-n' }, cpaCell(c.d3)), h('span', { class: 'ci7-n' }, cpaCell(c.d7)),
    h('span', { class: 'ci7-pill' }, pillEl(M.hasPicker(c.call) && pctOf(c) !== M.basePct(c.call) ? { ...c, pill: { ...(c.pill || {}), tone: 'good', text: `Raise ${pctOf(c)}%` } } : c)));
  return h('div', { class: 'ci7-camp' + (open ? ' is-open' : ''), 'data-id': c.id }, head, strip(c), open ? why(c) : null);
}
function toggle(c) {
  if (UI.open.has(c.id)) UI.open.delete(c.id); else { UI.open.add(c.id); loadCamp(c); }
  repaintCamp(c.id);
}

/* the strip under a row: the call's line and its buttons */
function strip(c) {
  const pct = pctOf(c), s = M.stripOf(c, HALF, pct);
  const box = h('div', { class: 'ci7-strip' });
  if (s.mode === 'nodata' || s.mode === 'none') {
    box.append(h('p', { class: 'ci7-line ' + (s.mode === 'nodata' ? 'is-bad' : 'is-quiet') }, s.mode === 'nodata' ? ic('alert') : null, s.line), h('div', { class: 'ci7-acts' }, seeWhy(c)));
    return box;
  }
  const call = c.call, d = decs(), real = s.writes || [];
  const done = real.filter(w => applied(d[M.moveId(w)]));
  const no = d[call.id] && d[call.id].decision;
  const ch = M.changedLine(c.changed, c.changes_2d);
  box.append(h('p', { class: 'ci7-line' }, h('b', null, s.line), call.your_call ? stateChip(null, 'Your call') : null));
  const facts = [];
  if (ch) facts.push(ch.text + (ch.flag ? ` (${ch.flag})` : ''));
  for (const l of M.sinceLines(c)) facts.push(l.text);
  if (facts.length) box.append(h('ul', { class: 'ci7-facts l7-wn' }, facts.map(t => h('li', null, t))));
  const odd = no ? null : M.oneOffRead(c, DATA.store);
  if (odd) box.append(well('ci7-odd', h('b', null, 'Bad day or a trend? '), odd));
  if (s.wait) box.append(h('p', { class: 'l7-wn' }, s.wait));
  if (s.held) box.append(h('p', { class: 'l7-wn' }, s.held));
  const acts = h('div', { class: 'ci7-acts' });
  if (no === 'no') acts.append(stateChip(null, 'You said no'), d[call.id].note ? h('span', { class: 'l7-wn' }, M.clean(d[call.id].note)) : null, btn('Change', { kind: 'quiet', onClick: () => clearDecision(c, call.id) }));
  else if (no === 'hold') acts.append(stateChip(null, 'Waiting a day'), h('span', { class: 'l7-wn' }, 'Back on tomorrow’s check-in with a fresh read.'), btn('Change', { kind: 'quiet', onClick: () => clearDecision(c, call.id) }));
  else if (no === 'yes' && s.gotit) acts.append(stateChip('good', 'Got it'), btn('Change', { kind: 'quiet', onClick: () => clearDecision(c, call.id) }));
  else if (real.length && done.length === real.length) acts.append(btn(done.every(w => d[M.moveId(w)].earlier) ? 'Done this morning. Undo' : 'Applied. Undo', { onClick: () => undoMany(c, done) }));
  else {
    /* 2+ changes: one tick box per ad set or campaign, all on; Yes moves only the ticked ones (Cole 12-14) */
    const left = real.filter(w => !done.includes(w));
    const skip = UI.skip.get(c.id) || new Set();
    const picked = left.filter(w => !skip.has(M.moveId(w)));
    if (s.yes && left.length > 1) box.append(pickList(c, left, skip));
    const label = left.length > 1 && picked.length < left.length ? (picked.length ? `Yes to these ${picked.length}` : 'Tick one to say yes') : done.length ? `Yes, the other ${left.length}` : s.yesLabel;
    if (s.yes) { const b = btn(label, { kind: 'yes', onClick: e => yesMany(c, picked, e.currentTarget) }); if (!picked.length) b.disabled = true; acts.append(b); }
    if (s.link) acts.append(btn(M.clean(s.link.text || s.link.label || 'Open the briefs'), { icon: 'external', onClick: () => openCards(s.link) }));
    if (s.gotit) acts.append(btn('Got it', { onClick: () => gotIt(c) }));
    if ((call.writes || []).length) acts.append(btn('Wait a day', { kind: 'quiet', onClick: () => holdCall(c) }), btn('No', { kind: 'quiet', onClick: () => askNo(c) }));
  }
  acts.append(seeWhy(c));
  box.append(acts);
  return box;
}
function pickList(c, left, skip) {
  return h('ul', { class: 'ci7-pick', 'aria-label': 'Which changes' }, left.map(w => {
    const id = M.moveId(w), on = !skip.has(id);
    const box = h('input', { type: 'checkbox', checked: on, onchange: () => { const k = new Set(UI.skip.get(c.id) || []); if (box.checked) k.delete(id); else k.add(id); UI.skip.set(c.id, k); repaintCamp(c.id); } });
    const what = w.kind === 'pause' ? 'Turn off' : `${M.usd(w.from)} to ${M.usd(w.to)} a day`;
    return h('li', null, h('label', null, box, h('span', { class: 'ci7-pn' }, M.clean(w.name || w.object || '')), h('span', { class: 'l7-wn' }, what)));
  }));
}
const seeWhy = c => btn(UI.open.has(c.id) ? 'Close' : 'See why', { kind: 'quiet', icon: UI.open.has(c.id) ? 'chevron' : 'chevron-right', onClick: () => toggle(c) });

/* ---------- See why ---------- */
const pctOf = c => (M.hasPicker(c.call) ? (UI.pct.has(c.id) ? UI.pct.get(c.id) : M.basePct(c.call)) : null);
function loadCamp(c, fresh = false) {
  const k = keyOf(ACT, c.id), act = ACT;
  if (!fresh && CAMP.has(k) && !CAMP.get(k).error) return;
  CAMP.set(k, { loading: true });
  R.readCamp(act, c.id, { fresh }).then(r => {
    CAMP.set(k, r.data && !r.data.error ? { data: r.data } : { error: (r.data && r.data.error) || r.error || 'Not read' }); if (act === ACT) repaintCamp(c.id);
    const ads = (r.data && r.data.ads) || {}, ids = [...(ads.top || []), ...(ads.all || [])].map(a => a.id);
    if (ids.length) R.thumbsFor(ids).then(m => { if (m.size && act === ACT && UI.open.has(c.id)) repaintCamp(c.id); });
  },
    e => { CAMP.set(k, { error: errText(e) }); if (act === ACT) repaintCamp(c.id); });
}
function why(c) {
  const box = h('div', { class: 'ci7-why' });
  const call = c.call && c.call.kind !== 'none' ? c.call : null;
  if (call) box.append(callBlock(c, call));
  if ((c.sets || []).length) box.append(setsTable(c));
  const x = CAMP.get(keyOf(ACT, c.id));
  if (!x || x.loading) box.append(skeleton7('bars'));
  else if (x.error) box.append(stateBox({ kind: 'error', title: M.isNoData(c) ? 'No numbers to show' : 'This campaign did not load', text: errText(x.error), action: 'Try again', onAction: () => loadCamp(c, true) }));
  else box.append(...campBody(c, x.data));
  const url = M.adsManagerUrl(c.meta_act, c.id);
  if (url) box.append(h('p', { class: 'ci7-am' }, h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, ic('external'), 'Open in Ads Manager')));
  return box;
}
function callBlock(c, call) {
  const pct = pctOf(c), ws = M.scaled(call, pct), d = decs();
  const st = M.stripOf(c, HALF, pct), wait = st.wait;
  const b = h('div', { class: 'ci7-call' });
  if (call.why) b.append(h('p', null, h('b', null, 'Why: '), M.clean(call.why)));
  b.append(h('p', { class: 'l7-wn' }, 'This call is on: ' + M.callOn(call, c) + '.'));
  /* once a line is made the percent is fixed: the made lines keep the dollars they got, and Undo opens the picker again */
  const anyMade = ws.some(w => applied(d[M.moveId(w)])), saidNo = !!d[call.id] && d[call.id].decision === 'no';
  if (M.hasPicker(call) && !anyMade && !saidNo) b.append(picker(c, pct));
  const lines = h('ul', { class: 'ci7-writes' }, ws.map(w => {
    const L = M.writeLine(w), dd = d[M.moveId(w)], hold = M.lineWaits(w, call, HALF);
    const act = applied(dd) ? btn(dd.earlier ? 'Done this morning. Undo' : 'Applied. Undo', { onClick: () => undoMany(c, [w]) })
      : saidNo ? null : hold ? stateChip(null, hold)
        : btn(L.suggest ? 'Yes, try it' : 'Yes', { aria: `Yes: ${L.name} ${L.from ? L.from + ' to ' : ''}${L.to}`, onClick: e => yesMany(c, [w], e.currentTarget) });
    const value = applied(dd) && dd.note ? (dd.note === 'Off' ? 'Off' : `${M.clean(dd.note)} a day`) : L.off ? 'Off' : `${L.from} to ${L.to} a day`;
    return h('li', { class: 'ci7-w' + (L.cut ? ' is-cut' : '') },
      h('span', { class: 'ci7-wn' }, h('b', null, L.name), L.suggest ? stateChip(null, 'Suggestion') : null),
      h('span', { class: 'ci7-wv' }, value), h('span', { class: 'l7-wn ci7-wnote' }, L.note), h('span', { class: 'ci7-wb' }, act));
  }));
  b.append(lines);
  const all = saidNo ? [] : (st.writes || []).filter(w => !applied(d[M.moveId(w)]));
  if (all.length > 1) b.append(h('p', { class: 'l7-wn' }, `The Yes above makes these ${all.length} changes in Meta. Or tap Yes on one line.`));
  if (M.isBigPct(pct) && !anyMade) b.append(h('p', { class: 'l7-wn' }, 'Over 50% in one step. You confirm it twice.'));
  if (call.risk) b.append(h('p', { class: 'ci7-risk' }, h('b', null, 'Risk: '), M.clean(call.risk)));
  return b;
}
function picker(c, pct) {
  const input = h('input', { type: 'number', class: 'l7-in ci7-pct', min: '1', max: '300', step: '1', inputmode: 'numeric', 'aria-label': 'Your percent', value: [20, 30, 50].includes(pct) ? '' : String(pct), placeholder: 'Your %' });
  const set = v => { UI.pct.set(c.id, v); repaintCamp(c.id); };
  input.addEventListener('change', () => { const v = Math.round(+input.value); if (v > 0 && v <= 300) set(v); });
  return h('div', { class: 'ci7-picker' }, h('span', { class: 'l7-lbl' }, 'How much'),
    seg({ items: [{ id: '20', label: '+20%' }, { id: '30', label: '+30%' }, { id: '50', label: '+50%' }, { id: 'own', label: 'Your %' }], value: [20, 30, 50].includes(pct) ? String(pct) : 'own', label: 'How much',
      onChange: k => { if (k === 'own') { input.focus(); return; } set(+k); } }), input);
}
function setsTable(c) {
  return table7({ density: 'compact', rows: c.sets, sortKey: 'budget', cols: [
    { key: 'name', label: 'Ad set', fmt: (v, r) => h('span', { class: 'ci7-tn' }, v, h('span', { class: 'l7-wn ci7-ph' }, M.phoneLine(r)), h('span', { class: 'ci7-ph' }, pillEl(r))) },
    { key: 'budget', label: 'Budget a day', num: true, fmt: v => M.usd(v) },
    { key: 'spend', label: 'Spend yesterday', num: true, fmt: (v, r) => M.usd(r.y && r.y.spend) },
    { key: 'sales', label: 'Sales yesterday', num: true, fmt: (v, r) => M.int(r.y && r.y.sales) },
    { key: 'cy', label: 'CPA yesterday', num: true, sort: false, fmt: (v, r) => cpaCell(r.y) },
    { key: 'c3', label: 'CPA 3 days', num: true, sort: false, fmt: (v, r) => cpaCell(r.d3) },
    { key: 'c7', label: 'CPA 7 days', num: true, sort: false, fmt: (v, r) => cpaCell(r.d7) },
    { key: 'pill', label: 'Call', sort: false, fmt: (v, r) => pillEl(r) },
  ] });
}
function campBody(c, d) {
  const out = [];
  const proof = d.proof || [];
  if (proof.length) out.push(h('div', { class: 'ci7-proof' }, h('h3', { class: 'ci7-h3' }, 'Proof, ' + (d.scope || 'whole campaign').toLowerCase()),
    h('ul', { class: 'ci7-list' }, proof.map(p => h('li', null, M.clean(p.text), p.value != null ? h('b', null, ' ' + M.clean(p.value)) : null)))));
  if (d.risk && !(c.call && c.call.risk)) out.push(h('p', { class: 'ci7-risk' }, h('b', null, 'Risk: '), M.clean(d.risk)));
  const steps = M.orderSteps(d.steps);
  const cur = UI.step.get(c.id) || 'cpa';
  const step = steps.find(s => s.key === cur) || steps.find(s => s.key === 'cpa') || steps[0];
  if (step && M.series(d.days, step.key).some(p => Number.isFinite(p.value))) {
    const goal = step.key === 'cpa' && d.goal_cpa != null ? { value: d.goal_cpa, name: 'Goal' } : undefined;
    out.push(h('div', { class: 'ci7-chart' }, h('div', { class: 'l7-lbl' }, h('span', null, `${step.label} by day, ${M.clean(d.scope || 'whole campaign')}`)),
      lineChart({ series: M.series(d.days, step.key), format: M.CHART_FORMAT[step.unit] || 'num', goal, height: 200, name: step.label,
        marks: (d.marks || []).map(m => ({ date: m.date, label: M.clean(`${m.who}${m.via ? ' in ' + m.via : ''}: ${m.text}`) })) })));
  }
  if (steps.length) out.push(h('div', { class: 'ci7-scope l7-wn' }, M.clean(d.scope || 'Whole campaign')), h('div', { class: 'ci7-steps', role: 'group', 'aria-label': 'Funnel' }, steps.map(s => stepTile(c, s, s.key === (step && step.key)))));
  out.push(adsBlock(c, d));
  for (const n of d.notes || []) out.push(h('p', { class: 'l7-note' }, M.clean(n)));
  return out;
}
function stepTile(c, s, on) {
  const t = h('button', { type: 'button', class: 'l7-tile ci7-step' + (on ? ' is-on' : ''), 'aria-pressed': String(on), onclick: () => { UI.step.set(c.id, s.key); repaintCamp(c.id); } },
    h('div', { class: 'l7-lbl' }, h('span', null, s.label)),
    h('span', { class: 'l7-num' }, M.stepValue(s.unit, s.y)),
    s.status ? stateChip(s.status.tone === 'good' ? 'good' : s.status.tone === 'bad' ? 'bad' : null, M.clean(s.status.text)) : null,
    h('div', { class: 'ci7-win' }, h('span', null, M.clean(s.recent_label || 'Last 3 days'), h('b', null, M.stepValue(s.unit, s.recent))), h('span', null, M.clean(s.all_label || 'All days'), h('b', null, M.stepValue(s.unit, s.all)))));
  return t;
}

/* the ads: Top N grouped by ad set as small cards, All N as compact rows */
function adsBlock(c, d) {
  const ads = d.ads || {};
  const top = ads.top || [], all = ads.all || [];
  const view = UI.ads.get(c.id) || 'top';
  const norms = M.funnelNorms(all.length ? all : top);
  const box = h('div', { class: 'ci7-ads' }, h('div', { class: 'ci7-adsh' }, h('h3', { class: 'ci7-h3' }, `Ads in this campaign${ads.total ? ', ' + ads.total : ''}`),
    tabs7({ items: [{ id: 'top', label: `Top ${top.length}` }, { id: 'all', label: `All ${all.length}` }], value: view, label: 'Ads', onChange: k => { UI.ads.set(c.id, k); repaintCamp(c.id); } })));
  if (view === 'top') {
    if (ads.line) box.append(h('p', { class: 'l7-wn' }, M.clean(ads.line)));
    const max = M.adsMax(top);
    for (const g of M.byAdSet(top)) box.append(h('div', { class: 'ci7-adg' }, h('div', { class: 'l7-lbl' }, h('span', null, g.name)), h('div', { class: 'ci7-adcards' }, g.ads.map(a => adCardSmall(c, a, max, norms)))));
    if (ads.rest) box.append(h('p', { class: 'l7-wn' }, M.clean(ads.rest)));
  } else {
    const key = UI.adSort.get(c.id) || 'spend';
    box.append(table7({ density: 'compact', rows: M.sortAds(all, key), sortKey: key, onRow: a => openAd(c, a, d), cols: [
      { key: 'name', label: 'Ad', fmt: (v, r) => h('span', { class: 'ci7-tn ci7-tnth' }, adThumbSmall(r), h('span', { class: 'ci7-tnt' }, v),  h('span', { class: 'l7-wn ci7-ph' }, `${M.clean(r.adset || '')}. ${M.usd(r.spend)} spent, ${M.int(r.sales)} ${+r.sales === 1 ? 'sale' : 'sales'}, CPA\u00a0${r.cpa != null ? M.usd(r.cpa) : M.DASH}${M.cvrText(r) !== M.DASH ? `, CVR\u00a0${M.cvrText(r)}` : ''}`), M.funnelSteps(r, norms) ? h('span', { class: 'l7-wn ci7-ph ci7-fline' }, h('span', { class: 'ci7-funh' }, 'Meta pixel'), M.funnelSteps(r, norms).map(f => [h('span', { class: 'ci7-fl' }, f.label, f.low ? h('em', { class: 'ci7-flow' }, ' low') : null), h('b', { class: 'ci7-fn' }, M.int(f.value)), h('small', { class: f.low ? 'low' : null }, f.share ? f.share + ' ' + f.short : M.DASH), f.share ? h('i', { class: 'ci7-fbar' + (f.low ? ' low' : ''), 'aria-hidden': 'true' }, h('i', { style: { width: Math.max(4, Math.min(100, parseFloat(f.share))) + '%' } })) : null])) : null, h('span', { class: 'ci7-ph' }, adActs(c, r))) },
      { key: 'adset', label: 'Ad set' },
      { key: 'spend', label: 'Spend', num: true, fmt: v => M.usd(v) }, { key: 'sales', label: 'Sales', num: true, fmt: v => M.int(v) },
      { key: 'cpa', label: 'CPA', num: true, fmt: (v, r) => cpaCell({ cpa: v, thin: (r.sales || 0) < 3 }) },
      { key: 'atc', label: 'ATC', num: true, fmt: (v, r) => stepCell(v, M.thinBase(r.clicks) ? null : M.shareText(v, r.clicks), 'of link clicks', null, (M.funnelSteps(r, norms) || [])[0]) },
      { key: 'checkouts', label: 'Checkouts', num: true, fmt: (v, r) => stepCell(v, M.thinBase(r.atc) ? null : M.shareText(v, r.atc), 'of ATC', null, (M.funnelSteps(r, norms) || [])[1]) },
      { key: 'cvr', label: 'CVR', num: true, fmt: (v, r) => M.cvrText(r) },
      { key: 'act', label: 'Do', sort: false, fmt: (v, r) => adActs(c, r) },
    ] }));
    box.append(h('p', { class: 'l7-wn ci7-src' }, 'Sales, CPA and CVR: Triple Whale last click. ATC and checkouts: Meta pixel, the small % is the share of the step before.', h('br'), 'Red: well under this campaign\u2019s typical share, where the funnel breaks. A dash: too few to read.'));
  }
  return box;
}
/* a funnel count with its share of the step before, the share quiet under it */
const stepCell = (v, share, of, shown, f) => { const low = !!(f && f.low); return h('span', { class: 'ci7-fstep' + (low ? ' low' : '') }, h('b', null, M.int(v)), share ? h('i', { class: 'ci7-fbar', 'aria-hidden': 'true' }, h('i', { style: { width: Math.max(4, Math.min(100, parseFloat(share))) + '%' } })) : null, share ? h('small', null, share, low ? h('em', { class: 'ci7-flow' }, ' low') : null, shown ? ' ' + shown : h('span', { class: 'l7-sr' }, ' ' + of + (low ? ' for this campaign' : ''))) : h('small', null, M.DASH, h('span', { class: 'l7-sr' }, ' under 10 to share'))); };
/* the ad as the shared media parts read it: a video plays where it sits (Cole 12-14: "see the actual ads") */
const adMedia = a => ({ id: a.id, name: a.name, thumb: R.thumbOf(a.id), mediaType: a.media || null });
function adThumbSmall(a) {
  const ad = adMedia(a);
  const pic = ad.thumb ? h('img', { src: ad.thumb, alt: '', loading: 'lazy', width: 40, height: 50 }) : h('span', { class: 'ci7-noth' }, ic(ad.mediaType === 'video' ? 'video' : 'image'));
  return playThumb(ad, pic, 'ci7-th');
}
function adCardSmall(c, a, max, norms) {
  return h('div', { class: 'ci7-adc' }, mediaBox(adMedia(a), 'md', { onImage: () => openAd(c, a) }), adCardBody(c, a, max, norms));
}
function adCardBody(c, a, max, norms) {
  return h('button', { type: 'button', class: 'ci7-adb', onclick: () => openAd(c, a) },
    h('b', null, a.name), flagText(a.flag) ? stateChip(flagBad(a.flag) ? 'bad' : null, M.clean(flagText(a.flag))) : null,
    h('span', { class: 'l7-wn' }, `${M.usd(a.spend)} spent, ${M.int(a.sales)} ${+a.sales === 1 ? 'sale' : 'sales'}, CPA ${a.cpa != null ? M.usd(a.cpa) : M.DASH}`),
    h('div', { class: 'ci7-bars' }, M.adBars(a, max).map(b => h('div', { class: 'ci7-barrow' }, h('span', { class: 'l7-wn' }, b.label), h('span', { class: 'ci7-bar' }, h('i', { style: { width: Math.round(b.share * 100) + '%' } })), h('b', null, M.int(b.value))))),
    M.funnelSteps(a, norms) ? h('div', { class: 'ci7-fun' }, h('span', { class: 'l7-wn ci7-funh' }, 'Meta pixel'), M.funnelSteps(a, norms).map(f => h('div', { class: 'ci7-barrow ci7-fbr' + (f.low ? ' low' : '') }, h('span', { class: 'l7-wn' }, f.label), h('span', { class: 'ci7-bar', 'aria-hidden': 'true' }, h('i', { style: { width: (f.share ? Math.max(4, Math.min(100, parseFloat(f.share))) : 0) + '%' } })), h('b', null, M.int(f.value)), f.share ? h('small', null, f.share + ' ' + f.short + (f.low ? ', low' : '')) : null))) : null);
}
/* the "Do" cell on an All row: turn the ad off (same Yes path as a budget) and Ads Manager */
function adActs(c, a) {
  const d = decs()[M.moveId({ kind: 'pause', object: a.id })];
  const url = M.adsManagerAdUrl(c.meta_act, a.id);
  const stop = e => e.stopPropagation();
  return h('span', { class: 'ci7-adacts', onclick: stop },
    d && d.decision === 'yes' ? btn('Off. Undo', { kind: 'quiet', onClick: () => undoMany(c, [{ kind: 'pause', level: 'ad', object: a.id, name: a.name }]) })
      : DATA.hold ? null : a.status === 'ACTIVE' || !a.status ? btn('Turn off', { kind: 'quiet', aria: 'Turn off ' + a.name, onClick: () => askAdOff(c, a) }) : null,
    url ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', class: 'ci7-am-a', 'aria-label': 'Open ' + a.name + ' in Ads Manager' }, ic('external')) : null);
}
function askAdOff(c, a) {
  const w = { kind: 'pause', level: 'ad', object: a.id, name: a.name, from: null, to: null, note: 'Turned off from the check-in', suggest: false };
  const s = sheet7({ title: 'Turn off ' + a.name, body: h('div', { class: 'l7' }, h('p', { class: 'l7-ans' }, `${M.usd(a.spend)} spent, ${M.int(a.sales)} ${+a.sales === 1 ? 'sale' : 'sales'}. Yes turns this ad off in Meta. Undo puts it back.`),
    h('div', { class: 'l7-sh-acts' }, btn('Cancel', { onClick: () => s.close() }), btn('Yes, turn it off', { kind: 'yes', onClick: async e => { e.currentTarget.disabled = true; s.close(); await yesMany({ ...c, call: { ...(c.call || {}), id: 'ad:' + a.id, kind: 'off' } }, [w], null); } }))) });
}
/* an ad opens the same ad card as Ads > Creative (pages/ads/detail.js openAdPanel) */
function openAd(c, a, d) {
  const x = d || (CAMP.get(keyOf(ACT, c.id)) || {}).data || {};
  const brand = brandOf(ACT);
  let win; try { win = windowFor(brand, x.first_day ? { preset: 'custom', from: x.first_day, to: (DATA.store && DATA.store.day) || x.first_day } : { preset: '7d' }); } catch { win = { from: x.first_day, to: null, dates: 'Since ' + M.shortDay(x.first_day) }; }
  const th = R.thumbOf(a.id);
  const ad = { id: a.id, name: a.name, spend: a.spend, purchases: a.sales, cpa: a.cpa, revenue: a.revenue, roas: a.roas, ctr: a.ctr, frequency: a.freq,
    impressions: a.impressions, clicks: a.clicks, atc: a.atc, checkouts: a.checkouts,
    thumb: th || null, mediaType: a.media || null, status: a.status || 'ACTIVE', adsetId: a.adset_id || null };
  /* its ad set's scorecard from the same window (ad set first) */
  const mates = (((x.ads || {}).all) || []).filter(z => a.adset_id && z.adset_id === a.adset_id);
  const sum = k => mates.reduce((t, z) => t + (+z[k] || 0), 0);
  const sSpend = sum('spend'), sSales = sum('sales'), sRev = sum('revenue');
  const adset = a.adset ? { id: a.adset_id || null, name: a.adset, spend: mates.length ? sSpend : null, purchases: mates.length ? sSales : null, cpa: sSales > 0 ? sSpend / sSales : null, roas: sSpend > 0 && sRev > 0 ? sRev / sSpend : null } : null;
  const siblings = mates.map(z => ({ id: z.id, name: z.name, spend: z.spend, purchases: z.sales, cpa: z.cpa, roas: z.roas, thumb: R.thumbOf(z.id) || null }));
  openAdPanel({ ad, adset, campaign: { name: c.name }, siblings, goal: DATA.goal && DATA.goal.measure === 'roas' ? DATA.goal.goal : null, goalCost: cpaLine(), brand, win, model: 'triple_whale' });
}

/* ---------- the Yes path ---------- */
function confirmBig(text) {
  return new Promise(res => {
    let done = false; const fin = v => { if (done) return; done = true; s.close(); res(v); };
    const s = sheet7({ title: 'Big change', body: h('div', { class: 'l7' }, h('p', { class: 'l7-ans' }, text),
      h('div', { class: 'l7-sh-acts' }, btn('Cancel', { onClick: () => fin(false) }), btn('Yes, make the change', { kind: 'yes', onClick: () => fin(true) }))), onClose: () => fin(false) });
  });
}
/* one line: check, then write, then file the decision. -> the write id, or null when nothing changed */
async function applyWrite(c, w, call) {
  const act = DATA.act_id, mid = M.moveId(w);
  const body = M.bodyFor(act, w, w.to, call.why || w.note);
  let dry = sure(await write('meta.check', { ...body, dry: true }));
  let before = null;
  if (body.kind === 'budget') {
    before = dry && dry.before && dry.before.daily_budget != null ? +dry.before.daily_budget / 100 : null;
    if (before == null) throw new Error(`Meta did not give a daily budget for ${w.name}. Change it in Ads Manager.`);
    let amount = w.to;
    if (before !== w.from) amount = w.to > w.from ? M.nextAmount({ from: w.from, to: w.to, spent_today: w.spent_today }, before) : Math.round(before * (w.to / w.from));
    /* a cut under what it already spent today would stop it for the night: that one waits for midnight */
    if (amount < before && +w.spent_today > amount) throw new Error(`${w.name} already spent ${M.usd(w.spent_today)} today, more than the new ${M.usd(amount)}. Make this cut at midnight.`);
    if (amount === before) throw new Error(`Meta already has ${M.usd(before)} a day on ${w.name}, so there is nothing to change.`);
    if (amount !== body.amount) { body.amount = amount; dry = sure(await write('meta.check', { ...body, dry: true })); }
  }
  const big = isBig(dry && dry.step);
  const res = sure(await write('meta.write', { ...body, client_why: M.clientWhy(w, body.amount), expect: expectOf(body.kind, dry && dry.before), ...(big.big || w.big ? { big: true } : {}) }));
  const id = (res && res.write) || null;
  const note = body.kind === 'pause' ? 'Off' : `${M.usd(before)} to ${M.usd(body.amount)}`;
  await write('checkin.decide', { act, slot: DATA.slot, move_id: mid, kind: call.kind, decision: 'yes', write_id: id, note })
    .catch(() => toast7({ text: `${w.name} changed in Meta, but this page could not save that. It is in the Change Log.` }));
  decs()[mid] = { kind: call.kind, decision: 'yes', write_id: id, note };
  return id;
}
async function yesMany(c, ws, button) {
  if (!ws.length) return;
  const call = c.call || {};
  const bigOnes = ws.filter(w => w.big || (w.kind === 'budget' && w.from > 0 && Math.abs(w.to / w.from - 1) > 0.5));
  if (bigOnes.length) {
    const line = bigOnes.map(w => `${w.name} ${M.usd(w.from)} to ${M.usd(w.to)}`).join(', ');
    if (!(await confirmBig(`${bigText((bigOnes[0].to - bigOnes[0].from) / bigOnes[0].from)} ${bigOnes.length > 1 ? 'These lines move over 50%: ' : 'This line moves over 50%: '}${line}.`))) return;
  }
  if (button) button.disabled = true;
  const made = [], fails = [];
  for (const w of ws) {
    try { const id = await applyWrite(c, w, call); made.push({ w, id }); }
    catch (e) { fails.push(errText(e)); }
  }
  if (made.length) toast7({ text: `${made.length === 1 ? '1 change' : made.length + ' changes'} made in Meta.${fails.length ? ' Not done: ' + fails[0] : ''}`, undo: () => undoMany(c, made.map(m => m.w)), ms: 12000 });
  else if (fails.length) toast7({ text: 'Not done: ' + fails[0] });
  repaintCamp(c.id); paintBrands();
}
async function undoMany(c, ws) {
  const d = decs(), act = DATA.act_id;
  let undone = 0;
  for (const w of ws) {
    const mid = M.moveId(w), x = d[mid];
    if (!x || !x.write_id) { delete d[mid]; continue; }
    try {
      sure(await write('meta.undo', { act, write: x.write_id }));
      await write('checkin.decide', { act, slot: DATA.slot, move_id: mid, decision: 'clear' }).catch(() => null);
      delete d[mid]; undone++;
    } catch (e) { toast7({ text: 'Not undone: ' + errText(e) }); }
  }
  if (undone) toast7({ text: undone === 1 ? 'Undone. Meta has the old setting back.' : `Undone ${undone}. Meta has the old settings back.` });
  repaintCamp(c.id); paintBrands();
}
function askNo(c) {
  const call = c.call;
  const ta = h('textarea', { class: 'l7-in ci7-no', rows: '2', maxlength: '300', 'aria-label': 'Why not' });
  const go = btn('Save the No');
  const s = sheet7({ title: 'No: ' + c.name, body: h('div', { class: 'l7' }, h('p', { class: 'l7-ans' }, M.clean(M.headline(call, pctOf(c)))), h('label', { class: 'ci7-field' }, h('span', { class: 'l7-wn' }, 'Why not'), ta), h('div', { class: 'l7-sh-acts' }, go)) });
  go.addEventListener('click', async () => {
    go.disabled = true;
    try {
      const note = ta.value.trim() || null;
      await write('checkin.decide', { act: DATA.act_id, slot: DATA.slot, move_id: call.id, kind: call.kind, decision: 'no', note });
      decs()[call.id] = { kind: call.kind, decision: 'no', note };
      s.close(); repaintCamp(c.id); paintBrands();
    } catch (e) { go.disabled = false; toast7({ text: 'Not saved: ' + errText(e) }); }
  });
  setTimeout(() => ta.focus(), 50);
}
/* Wait a day: nothing changes in Meta; the call comes back on the next morning's check-in, read again */
async function holdCall(c) {
  const call = c.call;
  try {
    await write('checkin.decide', { act: DATA.act_id, slot: DATA.slot, move_id: call.id, kind: call.kind, decision: 'hold', note: null });
    decs()[call.id] = { kind: call.kind, decision: 'hold' };
    repaintCamp(c.id); paintBrands();
  } catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
}
async function gotIt(c) {
  try {
    await write('checkin.decide', { act: DATA.act_id, slot: DATA.slot, move_id: c.call.id, kind: c.call.kind, decision: 'yes', write_id: null });
    decs()[c.call.id] = { kind: c.call.kind, decision: 'yes' }; repaintCamp(c.id);
  } catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
}
async function clearDecision(c, id) {
  try { await write('checkin.decide', { act: DATA.act_id, slot: DATA.slot, move_id: id, decision: 'clear' }); delete decs()[id]; repaintCamp(c.id); }
  catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
}
/* a link on a call opens those production cards (nothing is made or launched from here) */
function openCards(link) {
  const slug = chipOf(ACT).slug || brandOf(ACT).slug;
  const cards = (link.cards || []).map(M.cardOf);
  if (cards.length === 1) { location.hash = M.cardHref(slug, cards[0].id); return; }
  const s = sheet7({ title: M.clean(link.text || link.label || 'Open the briefs'), body: h('div', { class: 'l7' }, h('div', { class: 'ci7-links' }, cards.map(k => h('a', { class: 'l7-btn', href: M.cardHref(slug, k.id), onclick: () => s.close() }, M.clean(k.label))))) });
}

/* ---------- 3 to 6: the parts that load after the list ---------- */
const PART_LIST = ['other', 'creators', 'launch', 'pipeline', 'changes', 'score'];
const READ = { launch: R.readLaunch, channels: R.readChannels, changes: (act, o) => R.readChanges(act, { ...o, days: CHG_UI.days }), score: R.readScore, now: R.readNow,
  pipeline: R.readPipeline, other: R.readOther, creators: R.readCreators };
function loadPart(act, p, fresh = false) {
  const k = keyOf(act, p);
  if (!fresh && PARTS.has(k) && !PARTS.get(k).error) { paintPart(p); return; }
  PARTS.set(k, { loading: true }); paintPart(p);
  READ[p](act, { fresh }).then(r => { PARTS.set(k, r.data ? { data: r.data } : { error: r.error || 'Not read' }); if (act === ACT) paintPart(p); },
    e => { PARTS.set(k, { error: errText(e) }); if (act === ACT) paintPart(p); });
}
function partState(p, title, shape) {
  const x = ACT ? PARTS.get(keyOf(ACT, p)) : null;
  if (!x || x.loading) return { node: card({ title }), skel: skeleton7(shape) };
  if (x.error) return { node: card({ title }), err: stateBox({ kind: 'error', title: title + ' did not load', text: errText(x.error), action: 'Try again', onAction: () => loadPart(ACT, p, true) }) };
  return { data: x.data };
}
function partCard(p, title, shape, draw) {
  const s = partState(p, title, shape);
  if (s.data) { try { return draw(s.data); } catch (e) { return h('div', { class: 'l7-card' }, stateBox({ kind: 'error', title: title + ' could not be drawn', text: errText(e), action: 'Try again', onAction: () => loadPart(ACT, p, true) })); } }
  s.node.append(s.skel || s.err);
  return s.node;
}
function paintPart(p) {
  if (!EL || TAB !== 'check') return;
  if (p === 'now') { const a = EL.querySelector('#ci7-now'); if (a) a.replaceChildren(...(HALF === 'pm' ? [nowBlock(), budgetsToday()].filter(Boolean) : [])); return; }
  if (p === 'other' || p === 'creators') { paintPlat(); return; }
  const ids = p === 'launch' ? ['launch', 'creative'] : p === 'score' ? ['changes'] : [p];
  for (const id of ids) { const x = EL.querySelector('#ci7-' + id); if (x) x.replaceChildren(DRAW[id]()); }
}
const DRAW = {
  launch: () => partCard('launch', 'Launching', 'rows', launchCard),
  creative: () => partCard('launch', 'Creative', 'rows', creativeCard),
  changes: () => partCard('changes', 'What changed', 'rows', changesCard),
  pipeline: () => partCard('pipeline', 'Pipeline', 'tiles', pipelineCard),
  trends: () => trendsCard(),
};

/* ---------- 2. Launch (2026-12-17): only what is ready, with the real ads; Launch now or Schedule ----------
   A Ready card opens with its approved ads (launch.prep: pictures, names, copy from the brief, what is already live),
   the ones not live yet ticked. Where: the live ad sets, the card's pick or the suggested set first, with the reason.
   When: Now, Tonight 12:00 AM, or a picked time. The button sends checkin.go: the ads are made paused (the brief's
   copy, the team's names) and turned on now, or at the time by the 5 minute timer; every turn-on is a Change Log line
   with undo. Cards still being made fold under "Still being made" with their date and where they go. */
const LAUNCH_UI = { auto: new Set(), open: new Set(), prep: new Map(), tick: new Map(), set: new Map(), when: new Map(), pick: new Map(), busy: new Set() };
function launchCard(d) {
  const rows = d.rows || [], ready = rows.filter(M.isReadyRow), rest = rows.filter(r => !M.isReadyRow(r));
  const c = card({ title: ready.length ? `Ready to launch (${ready.length})` : 'Ready to launch', answer: ready.length ? 'Approved ads, ready for Meta. Open one, tick the ads, pick the ad set, then Now, Tonight or a time.' : 'Nothing is approved and ready right now.' });
  const days = d.days || [];
  if (days.some(x => (x.items || []).length)) c.append(h('ol', { class: 'ci7-week', 'aria-label': 'The next 7 days' }, days.map(x => h('li', { class: 'l7-well' + (x.today ? ' is-today' : '') + ((x.items || []).length ? ' has' : '') },
    h('b', null, x.today ? 'Today' : x.label), ...((x.items || []).length ? x.items.map(t => h('span', null, M.clean(t))) : [h('span', { class: 'l7-wn' }, 'Nothing')])))));
  if (ready.length) {
    if (!LAUNCH_UI.auto.has(ACT)) { LAUNCH_UI.auto.add(ACT); if (!(ready[0].waiting && ready[0].waiting.n > 0)) LAUNCH_UI.open.add(ready[0].id); }
    c.append(h('div', { class: 'ci7-go-list' }, ready.map(r => goRow(r, d))));
  }
  if (rest.length) {
    const det = h('details', { class: 'ci7-making' }, fold(`Still being made (${rest.length})`), h('ul', { class: 'ci7-launch' }, rest.map(r => makingRow(r, d))));
    c.append(det);
  } else if (!ready.length) c.append(h('p', { class: 'l7-note' }, 'Nothing is being made for this brand.'));
  return c;
}
const slugNow = () => chipOf(ACT).slug || brandOf(ACT).slug;
const rowName = r => (r.n && !String(r.name || '').startsWith(String(r.n)) ? `${r.n} ${r.name}` : r.name);
/** A fold row: a chevron that turns when open, then the words (with the count in them). */
const fold = text => h('summary', { class: 'ci7-fold' }, ic('chevron-right'), h('span', null, text));

function makingRow(r, d) {
  const targets = d.targets || [];
  const date = h('input', { type: 'date', class: 'l7-in ci7-date', value: r.launch_on || '', 'aria-label': 'Launch date for ' + r.name });
  date.addEventListener('change', () => launchWrite(r, { launch_on: date.value || null }));
  const val = r.goes && !r.goes.guessed ? (r.goes.campaign_id + '|' + (r.goes.adset_id || '')) : '';
  const goes = select7({ value: val, label: 'Goes to for ' + r.name, options: [{ value: '', label: 'Not picked' }, ...targets.map(t => ({ value: t.campaign_id + '|' + (t.adset_id || ''), label: M.clean(t.text) }))],
    onChange: v => { const [campaign_id, adset_id] = String(v).split('|'); launchWrite(r, v ? { campaign_id, adset_id: adset_id || null } : { campaign_id: null, adset_id: null }); } });
  const due = M.dueText(r, d.today);
  return h('li', { class: 'ci7-lrow' },
    h('span', { class: 'ci7-name' }, h('a', { class: 'ci7-cardlink', href: M.cardHref(slugNow(), r.id) }, rowName(r)), r.sub ? h('span', { class: 'l7-wn' }, M.clean(r.sub)) : null),
    h('span', { class: 'ci7-lstage' }, stateChip(M.STAGE_TONE[r.stage] === 'good' ? 'good' : null, r.stage || 'Brief'), due ? (r.late ? stateChip('bad', 'Due ' + due) : h('span', { class: 'l7-wn' }, 'Due ' + due)) : null),
    h('label', { class: 'ci7-field' }, h('span', { class: 'l7-wn' }, 'Launch day'), date),
    h('label', { class: 'ci7-field' }, h('span', { class: 'l7-wn' }, 'Goes to'), goes.el));
}
function goRow(r, d) {
  const open = LAUNCH_UI.open.has(r.id);
  const head = h('div', { class: 'ci7-goh' },
    h('div', { class: 'ci7-name' }, h('a', { class: 'ci7-cardlink', href: M.cardHref(slugNow(), r.id) }, rowName(r)), r.sub ? h('span', { class: 'l7-wn' }, M.clean(r.sub)) : null),
    r.waiting && r.waiting.n > 0 ? h('div', { class: 'ci7-gowait' }, stateChip('good', `${r.waiting.n === 1 ? '1 ad goes' : r.waiting.n + ' ads go'} on ${M.clean(r.waiting.at_text)}`),
      btn('Stop', { kind: 'quiet', aria: 'Stop the scheduled launch of ' + r.name, onClick: e => goStop(r, e.currentTarget) })) : null,
    r.waiting && (r.waiting.failed || []).length ? h('div', { class: 'ci7-gowait' }, stateChip('bad', `${r.waiting.failed.length === 1 ? '1 ad' : r.waiting.failed.length + ' ads'} did not go on`),
      h('span', { class: 'l7-wn' }, M.clean(r.waiting.failed[0].error)),
      btn('Retry', { onClick: e => goAgain(r, 'checkin.goRetry', e.currentTarget) }), btn('Dismiss', { kind: 'quiet', onClick: e => goAgain(r, 'checkin.goDismiss', e.currentTarget) })) : null,
    btn(open ? 'Close' : r.waiting && r.waiting.n > 0 ? 'Launch more' : 'Open', { kind: open ? 'quiet' : r.waiting && r.waiting.n > 0 ? 'quiet' : 'yes', onClick: () => { if (open) LAUNCH_UI.open.delete(r.id); else LAUNCH_UI.open.add(r.id); paintPart('launch'); } }));
  const box = h('section', { class: 'l7-well ci7-go' + (open ? ' is-open' : ''), 'aria-label': 'Launch ' + r.name }, head);
  if (open) box.append(goBody(r, d));
  return box;
}
function goBody(r, d) {
  const p = LAUNCH_UI.prep.get(r.id);
  if (!p) { loadPrep(r); return h('div', { class: 'ci7-gob' }, skeleton7('tiles')); }
  if (p.loading) return h('div', { class: 'ci7-gob' }, skeleton7('tiles'));
  if (p.error) return h('div', { class: 'ci7-gob' }, stateBox({ kind: 'error', title: 'The ads did not load', text: errText(p.error), action: 'Try again', onAction: () => { LAUNCH_UI.prep.delete(r.id); paintPart('launch'); } }));
  const prep = p.data, ads = prep.ads || [], targets = d.targets || [];
  if (!LAUNCH_UI.tick.has(r.id)) LAUNCH_UI.tick.set(r.id, new Set(M.preTicked(ads)));
  const tick = LAUNCH_UI.tick.get(r.id);
  const def = M.defaultSet(r, prep, targets);
  if (!LAUNCH_UI.set.has(r.id)) LAUNCH_UI.set.set(r.id, def.id);
  const when = LAUNCH_UI.when.get(r.id) || 'now';
  const body = h('div', { class: 'ci7-gob' });
  /* the ads */
  const grid = h('div', { class: 'ci7-goads', role: 'group', 'aria-label': 'Ads on card ' + (r.n || r.name) });
  for (const a of ads) {
    const live = (a.launched || []).filter(l => !/ARCHIVED|DELETED/.test(l.eff_status || ''));
    const blocked = (a.missing || []).length > 0;
    const cb = h('input', { type: 'checkbox', checked: tick.has(a.file_id) ? '' : null, disabled: blocked ? '' : null, 'aria-label': `Launch ${a.name}` });
    cb.addEventListener('change', () => { if (cb.checked) tick.add(a.file_id); else tick.delete(a.file_id); paintGoFoot(r); });
    grid.append(h('div', { class: 'ci7-goad' + (blocked ? ' is-blocked' : '') },
      mediaBox({ thumb: a.thumb || null, name: a.name, mediaType: a.video ? 'video' : a.carousel ? 'carousel' : 'image' }, 'md', { onImage: () => { if (cb.disabled) return; cb.checked = !cb.checked; cb.dispatchEvent(new Event('change')); } }),
      h('label', { class: 'ci7-goadl' }, cb, h('span', null, M.clean(a.name))),
      blocked ? h('span', { class: 'ci7-gonote l7-wn' }, stateChip('bad', 'Needs copy'), ' ', 'No ' + a.missing.map(k => k === 'primary_text' ? 'primary text' : k).join(' or ') + ' in the brief') :
        live.length ? h('span', { class: 'ci7-gonote' }, 'Already in ' + M.clean(live[0].adset_name || 'an ad set')) : null));
  }
  body.append(ads.length ? grid : h('p', { class: 'l7-note' }, 'No approved ads on this card.'));
  /* where and when */
  const opts = targets.map(t => ({ value: t.adset_id, label: M.clean(t.text) }));
  const where = select7({ value: LAUNCH_UI.set.get(r.id) || '', label: 'Ad set for ' + r.name, options: [{ value: '', label: 'Pick an ad set' }, ...opts], onChange: v => { LAUNCH_UI.set.set(r.id, v); paintGoFoot(r); } });
  const whenSeg = seg({ items: [{ id: 'now', label: 'Now' }, { id: 'tonight', label: 'Tonight' }, { id: 'pick', label: 'Pick a time' }], value: when, label: 'When',
    onChange: k => { LAUNCH_UI.when.set(r.id, k); paintPart('launch'); } });
  const pick = h('input', { type: 'datetime-local', class: 'l7-in', value: LAUNCH_UI.pick.get(r.id) || '', 'aria-label': 'Launch time, Central', min: M.centralNow() });
  pick.addEventListener('change', () => LAUNCH_UI.pick.set(r.id, pick.value));
  const why = LAUNCH_UI.set.get(r.id) === def.id && def.why ? def.why : '';
  body.append(h('div', { class: 'ci7-gopick' },
    h('label', { class: 'ci7-field ci7-gowhere' }, h('span', { class: 'l7-wn' }, 'Goes to'), where.el, why ? h('span', { class: 'l7-wn' }, /^Picked/.test(why) ? why : 'Suggested: ' + why) : null),
    h('div', { class: 'ci7-field ci7-gowhen' }, h('span', { class: 'l7-wn' }, 'When'), whenSeg, when === 'tonight' ? h('span', { class: 'l7-wn' }, 'At 12:00 AM Central') : null, when === 'pick' ? h('span', { class: 'ci7-gopick' }, pick, h('span', { class: 'l7-wn' }, 'Central time')) : null)));
  if (!targets.length) body.append(h('p', { class: 'l7-note' }, 'This brand has no live ad set to launch into. Turn one on in Meta first.'));
  for (const w of prep.warnings || []) body.append(h('p', { class: 'l7-wn ci7-gowarn' }, M.clean(w)));
  body.append(h('div', { class: 'ci7-gofoot', 'data-card': r.id }, goFoot(r)));
  return body;
}
function goFoot(r) {
  const n = (LAUNCH_UI.tick.get(r.id) || new Set()).size, when = LAUNCH_UI.when.get(r.id) || 'now', set = LAUNCH_UI.set.get(r.id);
  const b = btn(M.goLabel(n, when), { kind: 'yes', disabled: !n || !set || LAUNCH_UI.busy.has(r.id), onClick: e => goLaunch(r, e.currentTarget) });
  return [h('span', { class: 'l7-wn' }, when === 'now' ? 'They go on at once and spend inside the ad set\'s budget. Undo turns them off.' : 'Made now, paused, then turned on at that time. Stop keeps them off.'), b];
}
function paintGoFoot(r) { const x = EL && EL.querySelector(`.ci7-gofoot[data-card="${CSS.escape(r.id)}"]`); if (x) x.replaceChildren(...goFoot(r)); }
async function loadPrep(r) {
  const act = ACT;
  LAUNCH_UI.prep.set(r.id, { loading: true });
  try {
    const data = await write('launch.prep', { act, card_id: r.id });
    if (data && data.error) throw new Error(data.error);
    if (act !== ACT) return;
    LAUNCH_UI.prep.set(r.id, { data });
  } catch (e) { if (act === ACT) LAUNCH_UI.prep.set(r.id, { error: errText(e) }); }
  paintPart('launch');
}
function confirmSheet(title, text, yes) {
  return new Promise(res => {
    let done = false; const fin = v => { if (done) return; done = true; s.close(); res(v); };
    const s = sheet7({ title, body: h('div', { class: 'l7' }, h('p', { class: 'l7-ans' }, text),
      h('div', { class: 'l7-sh-acts' }, btn('Cancel', { onClick: () => fin(false) }), btn(yes, { kind: 'yes', onClick: () => fin(true) }))), onClose: () => fin(false) });
  });
}
async function goLaunch(r, button) {
  const act = ACT, when = LAUNCH_UI.when.get(r.id) || 'now', set = LAUNCH_UI.set.get(r.id);
  const body = M.goBody(act, r.id, set, [...(LAUNCH_UI.tick.get(r.id) || [])], when, LAUNCH_UI.pick.get(r.id));
  if (body.error) { toast7({ text: body.error, tone: 'bad' }); return; }
  const setName = ((PARTS.get(keyOf(act, 'launch')) || {}).data?.targets || []).find(t => t.adset_id === set)?.text || 'that ad set';
  const n = body.file_ids.length, whenWords = body.when === 'now' ? 'now' : 'at ' + M.goWhenText(body);
  if (!(await confirmSheet(when === 'now' ? 'Launch these ads?' : 'Schedule these ads?', `${n === 1 ? '1 ad' : n + ' ads'} from card ${r.n || r.name} go into ${M.clean(setName)} ${whenWords}.`, when === 'now' ? 'Yes, launch' : 'Yes, schedule'))) return;
  LAUNCH_UI.busy.add(r.id); if (button) button.disabled = true;
  try {
    const res = sure(await write('checkin.go', body));
    const writes = (res.ads || []).filter(a => a.write).map(a => a.write);
    const fails = [...(res.failed || []), ...(res.ads || []).filter(a => a.error)];
    const text = res.at ? `${res.made} made, paused, going on ${res.at_text}.` : `${res.on} ${res.on === 1 ? 'ad is' : 'ads are'} live in ${M.clean(res.adset && res.adset.name)}.`;
    toast7({ text: text + (fails.length ? ` Not done: ${M.clean(fails[0].name || '')} ${M.clean(fails[0].error)}` : ''), tone: fails.length && !res.made ? 'bad' : null, ms: 14000,
      undo: writes.length ? () => undoGo(act, writes) : null });
    LAUNCH_UI.tick.delete(r.id); LAUNCH_UI.prep.delete(r.id); LAUNCH_UI.open.delete(r.id); LAUNCH_UI.set.delete(r.id); LAUNCH_UI.when.delete(r.id);
    if (act === ACT && !isSample()) loadPart(act, 'launch', true); else paintPart('launch');
  } catch (e) { toast7({ text: 'Not launched: ' + errText(e), tone: 'bad' }); }
  finally { LAUNCH_UI.busy.delete(r.id); if (button && button.isConnected) button.disabled = false; }
}
async function undoGo(act, writes) {
  let back = 0; const fails = [];
  for (const w of writes) { try { sure(await write('meta.undo', { act, write: w })); back++; } catch (e) { fails.push(errText(e)); } }
  toast7({ text: back ? `${back === 1 ? '1 ad' : back + ' ads'} turned off again.${fails.length ? ' Not undone: ' + fails[0] : ''}` : 'Not undone: ' + (fails[0] || 'try again'), tone: back ? null : 'bad' });
}
async function goStop(r, button) {
  if (!(await confirmSheet('Stop this launch?', `The ads stay made in Meta, paused. Nothing goes on ${M.clean(r.waiting.at_text)}.`, 'Yes, stop it'))) return;
  if (button) button.disabled = true;
  try { sure(await write('checkin.goStop', { act: ACT, card: r.id })); toast7({ text: 'Stopped. The ads stay paused.' }); if (!isSample()) loadPart(ACT, 'launch', true); }
  catch (e) { toast7({ text: 'Not stopped: ' + errText(e), tone: 'bad' }); if (button && button.isConnected) button.disabled = false; }
}
async function goAgain(r, name, button) {
  if (button) button.disabled = true;
  try { const res = sure(await write(name, { act: ACT, card: r.id })); toast7({ text: res.line || 'Put away. The ads stay paused.' }); if (!isSample()) loadPart(ACT, 'launch', true); }
  catch (e) { toast7({ text: 'Not done: ' + errText(e), tone: 'bad' }); if (button && button.isConnected) button.disabled = false; }
}
async function launchWrite(r, patch) {
  try {
    await write('checkin.launch', M.launchBody(DATA.act_id, r.id, patch));
    Object.assign(r, 'launch_on' in patch ? { launch_on: patch.launch_on } : {}, patch.campaign_id !== undefined ? { goes: patch.campaign_id ? { campaign_id: patch.campaign_id, adset_id: patch.adset_id } : null } : {});
    toast7({ text: 'Saved on card ' + (r.n || r.name) + '.' });
    if (!isSample()) loadPart(ACT, 'launch', true);
  } catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
}
function creativeCard(d) {
  const cr = d.creative || {};
  const goes = x => x.owner ? `Goes to ${x.owner}${x.owner_role ? ', the ' + x.owner_role : ''}, as a brief card in Production.` : 'Goes to Production as a brief card. Nobody is set for this kind of ad, so pick who in the card.';
  const row = (x, label) => {
    const st = M.creativeState(x);
    return h('li', { class: 'ci7-crow2' }, h('span', { class: 'ci7-name' }, h('b', null, M.clean(x.name)), x.where ? h('span', { class: 'l7-wn' }, M.clean(x.where)) : null, h('span', null, M.clean(x.line || '')),
      st ? null : h('span', { class: 'l7-wn ci7-goes' }, ic('arrow'), goes(x))),
      st ? h('span', { class: 'ci7-acts' }, h('span', { class: 'l7-wn' }, st), /^Not this one/.test(st) ? null : stateChip(null, 'In the works'))
        : h('span', { class: 'ci7-acts' }, btn(label, { onClick: () => briefWrite(x, 'make') }), btn('Not this one', { kind: 'quiet', onClick: () => briefWrite(x, 'no') })));
  };
  /* a winner shows the ad itself (Cole 12-14: "will it actually show us instead of just saying make more?") */
  const winRow = x => {
    const r = row(x, x.dated ? 'Make a no-date version' : 'Make more');
    if (x.ad_id) r.prepend(h('span', { class: 'ci7-winth' }, mediaBox(adMedia({ id: x.ad_id, name: x.name, media: x.media }), 'sm', { onImage: () => openWinner(x) })));
    r.classList.add('ci7-winrow');
    return r;
  };
  const ids = (cr.winners || []).map(x => x.ad_id).filter(Boolean);
  if (ids.some(id => !THUMB_ASKED.has(String(id)))) { ids.forEach(id => THUMB_ASKED.add(String(id))); const act = ACT; R.thumbsFor(ids).then(m => { if (m.size && act === ACT) paintPart('launch'); }); }
  /* step 3 (2026-12-17): Make more makes the card for the right person (a still to the designer, a video to the
     editor, a creator's ad to that creator); the team hears about them in ONE post per brand, sent as Cole on his tap */
  const c = card({ title: 'Make more of these', answer: 'Make more writes a brief card in Production for the person named on the row, and it shows in the Pipeline under Brief. Not this one hides the row for 14 days.' });
  if (cr.team_post) c.append(teamPostBox(cr.team_post));
  c.append(h('h3', { class: 'ci7-h3' }, 'Winners to make more of'),
    (cr.winners || []).length ? h('ul', { class: 'ci7-clist' }, cr.winners.map(winRow)) : h('p', { class: 'l7-note' }, 'No new winners this week.'),
    h('h3', { class: 'ci7-h3' }, 'Needs fresh ads'),
    (cr.fresh || []).length ? h('ul', { class: 'ci7-clist' }, cr.fresh.map(x => row(x, 'Start a brief'))) : h('p', { class: 'l7-note' }, 'Nothing needs new ads.'));
  return c;
}
const THUMB_ASKED = new Set();
function openWinner(x) {
  const camp = camps().find(k => (x.where || '').startsWith(k.name));
  openAd(camp || { id: null, name: '', meta_act: null }, { id: x.ad_id, name: x.name, media: x.media }, {});
}
async function briefWrite(x, answer) {
  try {
    const res = await write('checkin.brief', M.briefBody(DATA.act_id, x.key, answer));
    const state = (res && res.state) || (answer === 'no' ? 'Not this one (today)' : 'Brief started');
    const k = keyOf(ACT, 'launch'), p = PARTS.get(k);
    if (p && p.data && p.data.creative) {
      const cr = p.data.creative;
      for (const list of ['winners', 'fresh']) cr[list] = (cr[list] || []).map(y => (y.key === x.key ? { ...y, state } : y));
    }
    paintPart('launch');
    if (answer === 'make') loadPart(ACT, 'launch', true);   // the team post picks the new card up
  } catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
}
/* the one team post: the words (editable), where it goes, Send as Cole */
const TEAM_UI = { text: new Map() };
function teamPostBox(tp) {
  const k = ACT + ':' + (tp.keys || []).join(',');
  const ta = h('textarea', { class: 'l7-in ci7-teamtxt', rows: String(Math.min(8, 2 + (tp.n || 1))), 'aria-label': 'Team post' });
  ta.value = TEAM_UI.text.get(k) ?? tp.text;
  ta.addEventListener('input', () => TEAM_UI.text.set(k, ta.value));
  const send = btn('Send as Cole', { kind: 'yes', disabled: !tp.channel, onClick: async e => {
    const b = e.currentTarget; b.disabled = true;
    try { sure(await write('checkin.morePost', { act: ACT, send: true, text: ta.value, keys: tp.keys || [] })); toast7({ text: 'Posted in the brand\'s internal channel.' }); TEAM_UI.text.delete(k); loadPart(ACT, 'launch', true); }
    catch (err) { toast7({ text: 'Not sent: ' + errText(err), tone: 'bad' }); if (b.isConnected) b.disabled = false; }
  } });
  return well('ci7-team', h('div', { class: 'ci7-teamh' }, h('b', null, `Tell the team: ${tp.n === 1 ? '1 new card' : tp.n + ' new cards'}`),
    h('span', { class: 'l7-wn' }, tp.channel ? 'One post in the brand\'s internal channel, under your name.' : 'This brand has no internal channel. Set it in Brand settings.')), ta, h('div', { class: 'ci7-teamb' }, send));
}
/* ---------- 5. What changed (2026-12-17): a window (since yesterday, 3 or 7 days), the dates in the title, and how our
   own calls turned out folded in under the list (the score part, read on its own) ---------- */
function changesCard(d) {
  const c = card({ title: 'What changed', win: d.from ? M.shortDay(d.from) + ' to today' : null });
  c.append(h('div', { class: 'ci7-pad' }, seg({ items: [{ id: '1', label: '1 day' }, { id: '3', label: '3 days' }, { id: '7', label: '7 days' }], value: String(CHG_UI.days), label: 'Window',
    onChange: k => { CHG_UI.days = +k; loadPart(ACT, 'changes'); } })));
  const rows = groupChanges(d.rows || []);
  c.append(rows.length ? h('ul', { class: 'ci7-changes' }, rows.map(r => h('li', null,
    h('span', { class: 'l7-wn' }, M.whenWho(r.at, r.who, r.via)),
    h('span', null, h('b', null, M.clean(r.object)), r.times > 1 ? h('span', { class: 'l7-wn' }, ` (${r.times} times)`) : null, r.from != null || r.to != null ? ` ${typeof r.from === 'number' ? M.usd(r.from) : M.clean(r.from)} to ${typeof r.to === 'number' ? M.usd(r.to) : M.clean(r.to)}` : (r.what ? ' ' + M.clean(r.what) : ''), flagText(r.flag) ? h('span', { class: 'l7-wn' }, ' (' + M.clean(flagText(r.flag)) + ')') : null),
    r.after ? h('span', { class: 'l7-wn' }, M.clean(r.after)) : null))) : h('p', { class: 'l7-note' }, d.from ? `No budget or status changes since ${M.shortDay(d.from)}.` : 'No budget or status changes.'));
  if (d.more) c.append(h('p', { class: 'l7-note' }, M.clean(d.more)));
  const sc = ACT ? PARTS.get(keyOf(ACT, 'score')) : null;
  if (sc && sc.data) c.append(scoreFold(sc.data));
  return c;
}
/* the same object with the same change on the same day is one line with a count (354-2 launched into 4 sets read 4 times) */
function groupChanges(list) {
  const out = [], by = new Map();
  for (const r of [...list].sort((p, q) => String(q.at || '').localeCompare(String(p.at || '')))) {
    const k = [String(r.at || '').slice(0, 10), r.object, r.what, r.from, r.to, r.who].join('|');
    if (by.has(k)) { by.get(k).times++; continue; }
    const x = { ...r, times: 1 }; by.set(k, x); out.push(x);
  }
  return out;
}
function scoreFold(d) {
  const items = d.items || [];
  const box = h('details', { class: 'ci7-score' }, fold(M.clean(d.line || 'How our calls turned out')));
  if (items.length) box.append(h('ul', { class: 'ci7-list' }, items.map(i => { const [tone, word] = M.scoreOf(i.result); return h('li', null, stateChip(tone === 'quiet' ? null : tone, word), ' ', M.clean(i.text), i.proof ? h('span', { class: 'l7-wn' }, '. ' + M.clean(i.proof)) : null); })));
  return box;
}

/* ---------- 4. Pipeline (2026-12-17): two lines on what matters, then every card by stage; tap opens the card ---------- */
function pipelineCard(d) {
  const c = card({ title: 'Pipeline', answer: M.clean(d.read || ''), sub: d.source === 'ai' ? `Read by ${AI_NAME} from the cards in Production.` : null,
    head: h('a', { class: 'l7-btn quiet', href: `#/brand/${encodeURIComponent(slugNow() || 'all')}/creative/production` }, 'Open Production') });
  if (!d.total) { c.append(h('p', { class: 'l7-note ci7-pad' }, 'No cards in the works.')); return c; }
  const when = k => k.late ? stateChip('bad', k.due ? 'Late, due ' + M.shortDay(k.due) : 'Late') : k.launch_on ? h('span', { class: 'l7-wn' }, 'Launches ' + M.shortDay(k.launch_on)) : k.due ? h('span', { class: 'l7-wn' }, 'Due ' + M.shortDay(k.due)) : null;
  c.append(h('div', { class: 'ci7-board' }, (d.cols || []).map(col => h('div', { class: 'ci7-col' },
    h('div', { class: 'l7-lbl ci7-colh' }, h('span', null, col.stage), h('em', null, String(col.cards.length))),
    col.cards.length ? h('ul', { class: 'ci7-colcards' }, col.cards.map(k => h('li', null,
      h('a', { class: 'l7-tile ci7-pcard' + (k.late ? ' is-late' : ''), href: M.cardHref(slugNow(), k.id), 'aria-label': `Open card ${M.clean(k.name)}` },
        h('b', null, M.clean(k.name)), k.sub ? h('span', { class: 'l7-wn' }, M.clean(k.sub)) : null, when(k))))) : h('p', { class: 'l7-wn ci7-colnone' }, 'None')))));
  return c;
}

/* ---------- 6. Google and TikTok (2026-12-17): a short block per channel after Meta; a channel with nothing to do is
   one line, a brand without the channel shows nothing. Google calls use Triple Whale's credit and the same goal; Yes =
   google.check (a dry run), then google.write with the before value (Change Log, undo). ---------- */
const G_UI = { busy: new Set(), done: new Map() };
function chanCard(ch, d) {
  const calls = chanCalls(ch), rest = (ch.rows || []).filter(r => !r.call || r.call.kind === 'none');
  const c = card({ title: ch.name, win: d.from ? M.shortDay(d.from) + ' to yesterday' : null, answer: M.clean(ch.error ? 'Not read: ' + ch.error : ch.line || '') });
  if (ch.credit_missing) c.append(h('p', { class: 'l7-wn ci7-pad' }, 'Triple Whale credit was not read, so sales show as 0.'));
  if (ch.key === 'google') c.append(h('p', { class: 'l7-wn ci7-pad' }, 'Sales are Triple Whale last click. Performance Max sales are credited to the campaign, since those orders carry no ad.'));
  if (calls.length) c.append(h('ul', { class: 'ci7-go-list ci7-pad' }, calls.map(r => otherRow(ch, r))));
  else c.append(h('p', { class: 'l7-note ci7-pad' }, `Nothing needs a call on ${ch.name}.`));
  if (rest.length) c.append(h('details', { class: 'ci7-making' }, fold(`Nothing to do (${rest.length})`), h('ul', { class: 'ci7-go-list' }, rest.map(r => otherRow(ch, r)))));
  return c;
}
function paintPlatBody() { const b = EL && EL.querySelector('#ci7-platbody'); if (b) b.replaceChildren(platBody()); }
function otherRow(ch, r) {
  const done = G_UI.done.get(r.id);
  return h('li', { class: 'ci7-orow' }, h('span', { class: 'ci7-name' }, h('b', null, M.clean(r.name)), h('span', null, M.clean(r.call.line)), h('span', { class: 'l7-wn' }, M.clean(r.call.why))),
    r.call.write && ch.key === 'google' ? (done ? stateChip('good', done) : btn('Yes', { kind: 'yes', aria: 'Yes: ' + r.call.line + ' on ' + r.name, disabled: G_UI.busy.has(r.id), onClick: e => googleYes(r, e.currentTarget) })) : null);
}
async function googleYes(r, button) {
  const act = ACT, w = r.call.write;
  G_UI.busy.add(r.id); if (button) button.disabled = true;
  try {
    const dry = sure(await write('google.check', { act, kind: 'budget', object: w.object, amount: w.amount, dry: true }));
    const res = sure(await write('google.write', { act, kind: 'budget', object: w.object, amount: w.amount, ...(dry.before ? { expect: dry.before } : {}), client_why: r.call.kind === 'raise' ? 'More budget on a Google campaign that is beating the goal.' : 'Less budget on a Google campaign that is missing the goal.' }));
    G_UI.done.set(r.id, `Done, ${M.usd(w.amount)} a day`);
    toast7({ text: `${M.clean(r.name)}: ${M.usd(w.from)} to ${M.usd(w.amount)} a day.`, ms: 12000,
      undo: () => googleUndo(act, r, res, dry.before) });
    paintPlat(); paintPlatBody();
  } catch (e) { toast7({ text: 'Not changed: ' + errText(e), tone: 'bad' }); }
  finally { G_UI.busy.delete(r.id); if (button && button.isConnected) button.disabled = false; }
}
async function googleUndo(act, r, res, before) {
  try {
    if (res && res.write) sure(await write('meta.undo', { act, write: res.write }));
    else sure(await write('google.write', { act, kind: 'budget', object: r.call.write.object, amount: (before && before.budget) || r.call.write.from }));
    G_UI.done.delete(r.id); toast7({ text: 'Undone. Google has the old budget back.' }); paintPlat(); paintPlatBody();
  } catch (e) { toast7({ text: 'Not undone: ' + errText(e), tone: 'bad' }); }
}

/* ---------- 7. Creators (2026-12-17): read only. Budget calls and launches for creator sets stay in the Meta steps; this
   is who has a set, how many videos are live (3 keeps a creator's own set) and what they sold. Hidden with none. ---------- */
function creatorsCard(d) {
  const rows = d.rows || [];
  const c = card({ title: 'Creators', answer: M.clean(d.line || ''), win: '7 days' });
  if (!rows.length) { c.append(h('p', { class: 'l7-note ci7-pad' }, 'No creator ad sets on this brand.')); return c; }
  /* the budget call on a creator campaign lives in Meta: say it here and open it there */
  const cc = camps().filter(k => /creator|ambassador|\bace\b|trybe/i.test(k.name) && k.call && k.call.kind !== 'none');
  for (const k of cc) c.append(well('ci7-crcall', h('span', null, h('b', null, M.clean(k.name) + ': '), M.clean(M.stripOf(k, HALF, pctOf(k)).line || '')),
    btn(callSettled(k) ? 'See it in Meta' : 'Make the call', { kind: callSettled(k) ? 'quiet' : 'yes', onClick: () => openMetaCall(k) })));
  c.append(h('ul', { class: 'ci7-crs' }, rows.map(r => h('li', { class: 'ci7-cr' + (r.need ? ' is-need' : '') },
    h('span', { class: 'ci7-name' }, h('b', null, M.clean(r.who)), h('span', { class: 'l7-wn' }, M.clean(r.name))),
    h('span', { class: 'ci7-n' }, stateChip(r.need ? 'bad' : null, `${r.live} live`)),
    h('span', { class: 'ci7-n' }, M.usd(r.spend)), h('span', { class: 'ci7-n' }, `${r.sales} ${r.sales === 1 ? 'sale' : 'sales'}`),
    h('span', { class: 'ci7-n' }, cpaCell({ cpa: r.cpa, thin: (r.sales || 0) < 3 })),
    r.need ? h('span', { class: 'l7-wn ci7-crneed' }, M.clean(r.need)) : null))));
  c.append(h('p', { class: 'l7-wn ci7-pad' }, 'A creator keeps their own set with 3 or more live videos. Columns: live videos, spend, sales, CPA.'));
  return c;
}

/* ---------- trends: store MER and ad spend over 30 days, the floor drawn ---------- */
const TREND = new Map();   // act -> { loading } | { data } | { error }
function trendsCard() {
  const c = card({ title: 'Trends', win: 'Last 30 days', answer: 'Store MER by day against the floor, with ad spend on its own scale.' });
  const x = TREND.get(ACT);
  if (!x) { loadTrend(ACT); c.append(skeleton7('bars')); return c; }
  if (x.loading) { c.append(skeleton7('bars')); return c; }
  if (x.error) { c.append(stateBox({ kind: 'error', title: 'The trend did not load', text: errText(x.error), action: 'Try again', onAction: () => { TREND.delete(ACT); paintPart('trends'); } })); return c; }
  const rows = (x.data.rows || []).filter(r => r.date);
  if (rows.length < 3) { c.append(stateBox({ kind: 'empty', title: 'Not enough days yet', text: 'The trend needs a few days of store numbers.' })); return c; }
  const floor = DATA && DATA.store ? DATA.store.floor : null;
  c.append(h('div', { class: 'ci7-pad' }, lineChart({ series: rows.map(r => ({ date: r.date, value: r.mer })), second: { series: rows.map(r => ({ date: r.date, value: r.spend })), name: 'Ad spend', format: 'money', ownAxis: true },
    format: 'ratio', name: 'Store MER', goal: floor != null ? { value: floor, name: 'Floor ' + M.xx(floor) } : null, height: 280 }),
  legend([{ label: 'Store MER', kind: 'brand' }, { label: 'Ad spend', kind: 'slate' }, ...(floor != null ? [{ label: 'Floor ' + M.xx(floor), kind: 'goal' }] : [])])));
  return c;
}
function loadTrend(act) {
  TREND.set(act, { loading: true });
  const b = brandOf(act);
  Promise.resolve().then(() => isSample() ? sampleTrend(act) : salesByDay(b, windowFor(b, { preset: '30d' })))
    .then(d => { TREND.set(act, d && d.rows ? { data: d } : { error: (d && d.stateNote) || 'Not read' }); if (act === ACT) paintPart('trends'); },
      e => { TREND.set(act, { error: errText(e) }); if (act === ACT) paintPart('trends'); });
}

/* ---------- the rules tab ---------- */
function rulesTab() {
  const r = card({ title: 'The rules' });
  r.append(h('ul', { class: 'ci7-list' }, M.RULES.map(([b, t]) => h('li', null, h('b', null, b + '. '), t))));
  const qs = card({ title: '4 changes the research suggests', answer: 'Your call. Nothing changes by itself.' });
  qs.append(h('div', { class: 'l7-moves' }, M.QUESTIONS.map(question)));
  return h('div', { class: 'l7-rows' }, r, qs);
}
function question(q) {
  const cur = RULES[q.key] ? RULES[q.key].decision : null;
  const pick = async ans => {
    try { await write('checkin.rule', { key: q.key, answer: ans }); if (ans === 'clear') delete RULES[q.key]; else RULES[q.key] = { decision: ans }; paint(); }
    catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
  };
  const acts = cur ? h('div', { class: 'l7-acts' }, stateChip(cur === 'yes' ? 'good' : null, cur === 'yes' ? 'You said yes' : 'You said no'), btn('Change', { kind: 'quiet', onClick: () => pick('clear') }))
    : h('div', { class: 'l7-acts' }, btn('Yes', { aria: 'Yes: ' + q.q, onClick: () => pick('yes') }), btn('No', { kind: 'quiet', aria: 'No: ' + q.q, onClick: () => pick('no') }));
  return h('div', { class: 'l7-tile l7-move nothumb' }, h('div', { class: 'l7-mm' }, h('div', { class: 'l7-mbody' }, h('div', { class: 'l7-mh' }, h('h3', null, q.q)), h('p', null, q.why), acts)));
}

/* ---------- painting and loading ---------- */
function paint() {
  if (!EL || !EL.isConnected) return;
  const page = h('div', { class: 'l7 ci7' }, top());
  if (TAB === 'rules') page.append(rulesTab());
  else if (!DATA) page.append(h('div', { class: 'l7-rows' }, h('div', { class: 'l7-card' }, skeleton7('tiles')), h('div', { class: 'l7-card' }, skeleton7('rows', { n: 4 }))));
  else if (DATA.error) page.append(stateBox({ kind: 'error', title: 'This brand did not load', text: errText(DATA.error), action: 'Try again', onAction: () => openBrand(ACT, true) }));
  else page.append(h('div', { class: 'l7-rows' }, h('div', { id: 'ci7-store' }, merStrip()), h('div', { id: 'ci7-now', class: 'l7-rows' }), platBlock(),
    ...['launch', 'creative', 'pipeline', 'trends', 'changes'].map(id => h('div', { id: 'ci7-' + id }, DRAW[id]()))));
  EL.replaceChildren(page);
  if (DATA && !DATA.error && TAB === 'check') paintPart('now');
}
function paintBrands() {
  const x = EL && EL.querySelector('.ci7-bbar');
  if (!x) return;
  const b = CHIPS && DATA && !DATA.error ? (CHIPS.brands || []).find(k => k.act_id === ACT) : null;
  if (b) { b.need = camps().filter(c => c.need && !callSettled(c)).length; b.nodata = camps().filter(M.isNoData).length; }
  x.replaceWith(brandBar());
}
function callSettled(c) {
  const d = decs(), call = c.call;
  if (!call) return true;
  if (d[call.id]) return true;
  const real = M.yesAll(call.writes);
  return real.length > 0 && real.every(w => d[M.moveId(w)] && d[M.moveId(w)].decision === 'yes');
}
async function openBrand(act, fresh = false) {
  const my = ++TICKET;
  ACT = act; DATA = null; UI.open.clear(); UI.skip.clear(); UI.q = ''; GOAL_UI.open = false; for (const m of Object.values(LAUNCH_UI)) m.clear();
  try { localStorage.setItem(LS, act); } catch {}
  setParam('act', act); setParam('half', HALF);
  paint();
  const slot = M.slotFor((CHIPS && CHIPS.today) || new Date().toISOString().slice(0, 10), HALF);
  let r; try { r = await R.readCalls(act, slot, { fresh }); } catch (e) { r = { data: null, error: errText(e) }; }
  if (my !== TICKET || !EL) return;
  DATA = r.data ? { ...r.data, slot: r.data.slot || slot } : { error: r.error || 'Not read' };
  if (r.data && r.data.rules) RULES = r.data.rules;
  UI.filter = 'all';
  paint();
  if (DATA.error) return;
  if (fresh) TREND.delete(act);
  if (HALF === 'pm') loadPart(act, 'now', fresh);
  for (const p of PART_LIST) loadPart(act, p, fresh);
}
/* the place is in the address (2026-12-18, Cole: going to another page and back lost the brand and the half):
   ?act=<brand>&half=am|pm&tab=rules, kept with replaceState so Back, a reload or a copied link opens the same place */
function hashParam(k) { try { const q = (location.hash.split('?')[1] || ''); return new URLSearchParams(q).get(k); } catch { return null; } }
function hashAct() { return hashParam('act'); }
function setParam(k, v) {
  if (!EL) return;
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const str = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (str ? '?' + str : '')); } catch {}
}
async function start() {
  const my = ++TICKET;
  let r; try { r = await R.readChips(); } catch (e) { r = { data: null, error: errText(e) }; }
  if (my !== TICKET || !EL || !EL.isConnected) return;
  if (!r.data) { EL.replaceChildren(h('div', { class: 'l7 ci7' }, stateBox({ kind: 'error', title: 'The check-in did not load', text: errText(r.error), action: 'Try again', onAction: start }))); return; }
  CHIPS = r.data;
  const list = CHIPS.brands || [];
  if (!list.length) { EL.replaceChildren(h('div', { class: 'l7 ci7' }, top(), stateBox({ kind: 'empty', title: 'No brands to check', text: 'No active brand has a Meta ad account connected.' }))); return; }
  let saved = null; try { saved = localStorage.getItem(LS); } catch {}
  const want = hashAct() || saved;
  openBrand(list.some(b => b.act_id === want) ? want : list[0].act_id);
  restorePeek(null);
}

export default {
  title: 'Buying check-in',
  controls: [],
  render(el, ctx) {
    ctx.setHead && ctx.setHead({ title: 'Buying check-in' });
    if (!isV7()) { el.replaceChildren(h('div', { class: 'plain-body' }, h('p', null, 'The buying check-in opens in the new look. Turn it on from the top bar.'))); return; }
    const s = session() || {};
    if (s.role !== 'owner' || s.asClient) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'noaccess', title: 'The buying check-in is the owner’s', text: 'It moves budgets on every brand.' }))); return; }
    css();
    if (isSample()) setWriter(sampleWrite);
    EL = el; DATA = null;
    const half = hashParam('half'), tab = hashParam('tab');
    TAB = tab === 'rules' ? 'rules' : 'check';
    HALF = half === 'am' || half === 'pm' ? half : HALF || M.slotHalf();
    el.replaceChildren(h('div', { class: 'l7 ci7' }, h('div', { class: 'l7-rows' }, h('div', { class: 'l7-card' }, skeleton7('tiles')), h('div', { class: 'l7-card' }, skeleton7('rows', { n: 3 })))));
    start();
  },
  cleanup() { TICKET++; EL = null; },
};
