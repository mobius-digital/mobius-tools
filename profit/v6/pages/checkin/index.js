/* Agency > Buying check-in (owner, the new look only). THE ad calls page: budget moves and ads on / off live here and
   nowhere else (the Morning report says what is wrong across the business and links here for the calls).

   The page's question: what do I change in the ads on this brand right now? Its job: tap Yes or No on each call.
   Its shape (rework 2026-12-09, Cole: "I don't know what I'm looking at"): the brand tiles on top (store MER against
   goal, N to tap), then FIRST the calls to tap, one plain line each with its why and the ad's picture, then "Why":
   the store, who gets credit, and the funnel as one row of steps with the weak one marked. No calls: one line, then
   the numbers. Built only from the v7 parts (kit/v7.js: card, tile, btn, tabs7, seg, stateChip, table7, sheet7,
   toast7, skeleton7, stateBox) and the move rows the AI card uses (.l7-move); style.js holds layout only.

   Speed: the chips and the open brand's calls come first (the worker keeps each brand's core read); the why half
   (Triple Whale's live pixel read) is asked for after the calls are on screen, one brand at a time, and kept.

   Read: GET /api/buying-checkin, ?act= and ?act=&part=why (reads.js), the Buyer list's own calls per brand (calls.js
   callsFor), the ad covers (metrics.js adCreatives). Writes, through write.js only: a budget Yes = meta.check (dry)
   then meta.write (client line, Change Log, undo; big over 50%), then checkin.decide; a No = checkin.decide; an ad Yes
   or No = the Buyer list's own path (pages/ads/act.js quickYes / sayNo) plus checkin.decide; the four questions =
   checkin.rule. */

import { h, ic } from '../../kit/v7-dom.js';
import { card, tile, btn, tabs7, seg, stateChip, table7, treeTable7, sheet7, toast7, stateBox, skeleton7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { write, setWriter } from '../../write.js';
import { isV7 } from '../../look.js';
import { session } from '../../session.js';
import { callsFor } from '../../calls.js';
import { adCreatives } from '../../metrics.js';
import { quickYes, sayNo, mayWrite } from '../ads/act.js';
import { decidable, bodyOf, expectOf, isBig, bigText, autoClientLine } from '../ads/act-model.js';
import { readChips, readCalls, readWhy, readDay, readNow } from './reads.js';
import { sampleWrite } from './sample.js';
import { css } from './style.js';
import * as M from './model.js';

const keep = (...a) => a.flat().filter(x => x != null && x !== false);
const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';
const LS = 'ci.brand';
let TICKET = 0, EL = null, TAB = 'check', HALF = null, ACT = null, CHIPS = null;
let DATA = null;              // the open brand's calls half
let RULES = {};               // the four questions' answers (checkin.rule)
const BUYER = new Map();      // act -> the Buyer list's calls for that brand (rules mode), or { error }
const WHY = new Map();        // act -> the why half, kept for the session
const DAY = new Map();        // act -> the morning read (yesterday + creative), kept for the session
const NOW = new Map();        // act -> the afternoon read (today so far)
const OPEN = new Set();       // campaign tree rows open
const THUMBS = new Map();
let SHOW_HELD = false;

const brandOf = act => (session().brands || []).find(b => b.id === act) || { id: act };
const short = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const goalCell = (text, tone, low) => (!tone ? text : h('span', { class: 'l7-gc l7-t-' + tone },
  ic(tone === 'good' ? (low ? 'arrow-down' : 'arrow-up') : (low ? 'arrow-up' : 'arrow-down')), text,
  h('span', { class: 'l7-sr' }, tone === 'good' ? (low ? ', under goal' : ', above goal') : (low ? ', over goal' : ', under goal'))));
const merTone = (mer, floor) => (mer == null || floor == null ? null : mer >= floor ? 'good' : 'bad');

/* ---------- the top: two tabs, the two check-ins, when it was read ---------- */
function top() {
  const asOf = CHIPS && CHIPS.asOf ? 'Read ' + new Date(CHIPS.asOf).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + (CHIPS.window ? (HALF === 'pm' ? ' · today so far' : ` · yesterday, ${short(CHIPS.window.to)}`) : '') : '';
  return h('div', { class: 'ci7-top' },
    tabs7({ items: [{ id: 'check', label: 'Check-in' }, { id: 'creative', label: 'Creative' }, { id: 'rules', label: 'The rules' }], value: TAB, label: 'Page', onChange: k => { TAB = k; paint(); if (k === 'creative' && ACT) loadDay(ACT); } }),
    TAB === 'check' ? seg({ items: [{ id: 'am', label: 'Morning: yesterday' }, { id: 'pm', label: 'Afternoon: today' }], value: HALF, label: 'Which check-in', onChange: k => { if (k !== HALF) { HALF = k; openBrand(ACT); } } }) : null,
    asOf ? h('span', { class: 'l7-wn ci7-asof' }, asOf) : null);
}

/* ---------- brand tiles: name, store MER against goal, N to tap ---------- */
const rowsFor = act => { const b = BUYER.get(act); const c = (CHIPS && CHIPS.brands || []).find(x => x.act_id === act) || {}; return b && b.calls ? M.onOffRows(b.calls, { goal_cpa: c.goal_cpa, goal_roas: c.floor }) : null; };
function brandTiles() {
  const row = h('div', { class: 'l7-krow ci7-brands', role: 'group', 'aria-label': 'Brands' });
  for (const c of (CHIPS && CHIPS.brands) || []) {
    const rows = rowsFor(c.act_id);
    const n = M.toTap(c, rows || []);
    const tone = merTone(c.mer, c.floor);
    const t = tile({
      label: c.name, text: M.xx(c.mer),
      sub: h('div', { class: 'l7-wn ci7-bsub' }, h('span', null, 'Store MER, 7 days'), c.floor != null ? goalCell('goal ' + M.xx(c.floor), tone) : 'No goal set', h('b', null, rows ? `${n} to tap` : `${n}+ to tap`)),
      aria: `${c.name}, store MER ${M.xx(c.mer)}${c.floor != null ? ', goal ' + M.xx(c.floor) : ''}, ${n} to tap`,
      onClick: () => { if (c.act_id !== ACT) openBrand(c.act_id); },
    });
    t.setAttribute('aria-pressed', String(c.act_id === ACT));
    row.append(t);
  }
  return row;
}

/* ---------- the calls: one list, what to do, why, the picture, Yes / No ---------- */
function callsCard() {
  const name = (DATA && DATA.name) || '';
  if (!DATA) return h('div', { class: 'l7-card' }, skeleton7('rows', { n: 3 }));
  const buyer = BUYER.get(DATA.act_id);
  const rows = rowsFor(DATA.act_id);
  const { tap, held } = M.callList(DATA.moves, rows || [], HALF);
  const decs = DATA.decisions || {};
  const open = tap.filter(it => !decided(it, decs)).length;
  const reading = !buyer;
  if (!tap.length && !reading) {
    const c = card({ title: 'Nothing to change on ' + name, answer: buyer && buyer.error ? 'The Buyer list could not be read, so ads on or off are missing: ' + buyer.error : HALF === 'pm' ? 'No budget is at a cut line and no ad is at its off line. Raises wait for the morning.' : 'No budget is at a raise or cut line and no ad is at its off line.' });
    if (held.length) c.append(heldBlock(held));
    return c;
  }
  const c = card({ title: open ? `${open} ${open === 1 ? 'call' : 'calls'} to tap on ${name}` : `All answered on ${name}`,
    answer: HALF === 'pm' ? 'Afternoon: safety only. Cuts and ads off; raises wait for the morning.' : 'Morning: budget moves and ads on or off. Yes makes the change in Meta with undo; No keeps your reason.' });
  const list = h('div', { class: 'l7-moves' });
  for (const it of tap) list.append(callRow(it, decs));
  if (reading) list.append(h('div', { class: 'l7-tile l7-move nothumb' }, h('p', { class: 'l7-wn' }, 'Reading the ad calls from the Buyer list...')));
  c.append(list);
  if (buyer && buyer.error) c.append(h('p', { class: 'l7-note' }, 'The Buyer list could not be read, so ads on or off are missing: ' + buyer.error));
  if (held.length) c.append(heldBlock(held));
  fillThumbs(tap.map(it => it.ad).filter(Boolean));
  return c;
}
const decided = (it, decs) => decs[it.id] || (it.row && it.row.call && it.row.call.decided ? { decision: it.row.call.decided.decision } : null);
function heldBlock(held) {
  const box = h('div', { class: 'ci7-held' });
  const toggle = btn(SHOW_HELD ? 'Hide' : 'Show', { kind: 'quiet', onClick: () => { SHOW_HELD = !SHOW_HELD; paintCalls(); } });
  box.append(h('p', { class: 'l7-note ci7-heldh' }, `Watching ${held.length} more, not at a line yet.`, toggle));
  if (SHOW_HELD) box.append(h('div', { class: 'l7-moves' }, held.map(it => moveRow(it, null))));
  return box;
}
function callRow(it, decs) {
  const dec = decided(it, decs);
  const yes = btn('Yes', { kind: 'yes', aria: 'Yes: ' + it.title });
  const no = btn('No', { kind: 'no', aria: 'No: ' + it.title });
  const canTap = it.src === 'budget' || (mayWrite(it.row.call) && decidable(it.row.call));
  const row = moveRow(it, canTap ? h('div', { class: 'l7-acts' }, yes, no) : h('p', { class: 'l7-wn' }, 'Answer this one on the Buyer list.'));
  if (dec) markDone(row, it, dec);
  if (!canTap) return row;
  yes.addEventListener('click', async () => {
    yes.disabled = no.disabled = true; yes.querySelector('span').textContent = 'Doing it...';
    const ok = it.src === 'budget' ? await budgetYes(it.move) : await adYes(it);
    if (!ok && yes.isConnected) { yes.disabled = no.disabled = false; yes.querySelector('span').textContent = 'Yes'; }
  });
  no.addEventListener('click', () => (it.src === 'budget' ? askNo(it) : sayNo(it.row.call, out => { if (out && out.decision === 'no') landed(it, 'no', null, out.note); })));
  return row;
}
/* the move row the AI card uses (.l7-move): the picture, the kind, the one line, the why, then the buttons */
function moveRow(it, acts) {
  const thumb = it.ad ? h('div', { class: 'l7-thumb', 'aria-hidden': 'true' }, THUMBS.get(it.ad) ? h('img', { src: THUMBS.get(it.ad), alt: '', loading: 'lazy', 'data-ad': it.ad }) : h('span', { 'data-ad': it.ad }, 'Ad')) : null;
  return h('div', { class: 'l7-tile l7-move' + (thumb ? '' : ' nothumb'), 'data-id': it.id }, thumb,
    h('div', { class: 'l7-mm' },
      h('div', { class: 'l7-mbody' },
        it.kind ? h('span', { class: 'l7-mk' }, M.kindWord(it.kind)) : null,
        h('div', { class: 'l7-mh' }, h('h3', null, it.title)),
        it.why ? h('p', null, it.why) : null,
        acts),
      h('div', { class: 'l7-after', 'aria-live': 'polite' })));
}
function markDone(row, it, dec) {
  row.classList.add('done'); if (dec.decision === 'no') row.classList.add('skip');
  const after = row.querySelector('.l7-after');
  const words = (dec.decision === 'yes' ? 'Yes, done: ' : 'No: ') + it.title + (dec.note && !it.title.includes(dec.note) ? ' (' + dec.note + ')' : '');
  const undo = dec.decision === 'yes' && it.src === 'budget' && dec.write_id ? btn('Undo', { kind: 'quiet', onClick: () => undoBudget(it.move.id, dec.write_id) })
    : dec.decision === 'no' ? btn('Undo', { kind: 'quiet', onClick: () => clearDecision(it.id) }) : null;
  after.replaceChildren(...keep(ic(dec.decision === 'yes' ? 'check' : 'close'), h('span', null, words), undo));
}

/* a budget Yes: Meta's live budget first (dry), the same share again if it moved, then the write, then the decision */
async function budgetYes(m) {
  const d = DATA, act = d.act_id, c = M.budgetRow(act, m);
  try {
    let amount = m.to;
    let dry = await write('meta.check', { ...bodyOf(c, amount), dry: true });
    const before = dry && dry.before && dry.before.daily_budget != null ? +dry.before.daily_budget / 100 : null;
    if (before == null) { toast7({ text: 'Meta did not give a daily budget for this one. Change it in Ads Manager.' }); return false; }
    if (before !== m.from) {
      amount = M.nextAmount(m, before);
      if ((m.kind === 'raise' && amount <= before) || (m.kind === 'cut' && amount >= before)) { toast7({ text: `Meta already has ${M.money(before)}/day, so there is nothing to change.` }); return false; }
      dry = await write('meta.check', { ...bodyOf(c, amount), dry: true });
    }
    const big = isBig(dry.step);
    if (big.big && !(await confirmBig(big.change))) return false;
    const w = await write('meta.write', { ...bodyOf(c, amount), client_why: autoClientLine(c, amount, before), expect: expectOf('budget', dry.before), ...(big.big ? { big: true } : {}) });
    const id = w && w.write;
    await write('checkin.decide', { act, slot: d.slot, move_id: m.id, kind: m.kind, decision: 'yes', write_id: id || null }).catch(() => null);
    (d.decisions ||= {})[m.id] = { kind: m.kind, decision: 'yes', write_id: id || null, note: `${M.money(before)} to ${M.money(amount)}` };
    toast7({ text: String((w && w.summary) || 'Done.').replace(/^[^:]+:\s*/, ''), undo: id ? () => undoBudget(m.id, id) : null, ms: 12000 });
    paintCalls(); paintBrands(); return true;
  } catch (e) { toast7({ text: 'Not done: ' + errText(e) }); return false; }
}
async function undoBudget(moveId, writeId) {
  const d = DATA;
  try {
    await write('meta.undo', { act: d.act_id, write: writeId });
    await write('checkin.decide', { act: d.act_id, slot: d.slot, move_id: moveId, decision: 'clear' }).catch(() => null);
    delete (d.decisions || {})[moveId];
    toast7({ text: 'Undone. Meta has the old budget back.' }); paintCalls(); paintBrands();
  } catch (e) { toast7({ text: 'Not undone: ' + errText(e) }); }
}
/* an ad Yes: the Buyer list's own path (the Meta check, the client line, the Change Log) */
async function adYes(it) {
  let res; try { res = await quickYes(it.row.call, out => { if (out && out.decision === 'yes') landed(it, 'yes', out.write_id); }); } catch (e) { res = { error: errText(e) }; }
  if (res && res.error) toast7({ text: 'Not done: ' + res.error });
  return !!(res && res.ok);
}
function confirmBig(change) {
  return new Promise(res => {
    let done = false; const fin = v => { if (done) return; done = true; s.close(); res(v); };
    const s = sheet7({ title: 'Big change', body: h('div', { class: 'l7' }, h('p', { class: 'l7-ans' }, bigText(change)),
      h('div', { class: 'l7-sh-acts' }, btn('Cancel', { onClick: () => fin(false) }), btn('Yes, make the change', { kind: 'yes', onClick: () => fin(true) }))), onClose: () => fin(false) });
  });
}
/* a budget No: one line why (optional), filed for this check-in */
function askNo(it) {
  const d = DATA;
  const ta = h('textarea', { class: 'l7-in ci7-no', rows: '2', maxlength: '300', 'aria-label': 'Why not (optional)' });
  const go = btn('Save the No', { kind: 'yes' });
  const s = sheet7({ title: 'No: ' + it.title, body: h('div', { class: 'l7' }, h('p', { class: 'l7-ans' }, 'Why not? Optional. It is kept with this check-in.'), ta, h('div', { class: 'l7-sh-acts' }, go)) });
  go.addEventListener('click', async () => {
    go.disabled = true;
    try {
      const note = ta.value.trim() || null;
      await write('checkin.decide', { act: d.act_id, slot: d.slot, move_id: it.id, kind: it.kind, decision: 'no', note });
      (d.decisions ||= {})[it.id] = { kind: it.kind, decision: 'no', note };
      s.close(); paintCalls(); paintBrands();
    } catch (e) { go.disabled = false; toast7({ text: 'Not saved: ' + errText(e) }); }
  });
  setTimeout(() => ta.focus(), 50);
}
async function clearDecision(id) {
  const d = DATA;
  try { await write('checkin.decide', { act: d.act_id, slot: d.slot, move_id: id, decision: 'clear' }); delete (d.decisions || {})[id]; paintCalls(); paintBrands(); }
  catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
}
async function landed(it, decision, writeId, note) {
  const d = DATA;
  (d.decisions ||= {})[it.id] = { kind: it.kind, decision, write_id: writeId || null, note: note || null };
  await write('checkin.decide', { act: d.act_id, slot: d.slot, move_id: it.id, kind: it.kind, decision, note: note || null, write_id: writeId || null }).catch(() => null);
  paintCalls(); paintBrands();
}
async function fillThumbs(ids) {
  const need = ids.filter(id => !THUMBS.has(id));
  if (!need.length) return;
  need.forEach(id => THUMBS.set(id, null));
  let map; try { map = await adCreatives(need); } catch { return; }
  for (const [id, v] of map) if (v && v.thumb) THUMBS.set(id, v.thumb);
  if (!EL) return;
  EL.querySelectorAll('.l7-thumb span[data-ad]').forEach(sp => { const t = THUMBS.get(sp.dataset.ad); if (t) sp.replaceWith(h('img', { src: t, alt: '', loading: 'lazy', 'data-ad': sp.dataset.ad })); });
}

/* ---------- the morning: yesterday, with 3 and 7 days beside it as the trend ---------- */
const dayOf = () => { const x = ACT ? DAY.get(ACT) : null; return x || null; };
function dayState(title) {
  const x = dayOf();
  if (!x || x.loading) return h('div', { class: 'l7-card' }, skeleton7('tiles'));
  if (x.error) return h('div', { class: 'l7-card' }, stateBox({ kind: 'error', title, text: errText(x.error), action: 'Try again', onAction: () => loadDay(ACT, true) }));
  return null;
}
function dayHero() {
  const wait = dayState('Yesterday did not load'); if (wait) return wait;
  const d = dayOf().data, y = (d.ads && d.ads.y) || {}, d3 = d.ads && d.ads.d3, d7 = d.ads && d.ads.d7;
  const s = d.store || {}, sy = s.y || {};
  const c = card({ title: 'Yesterday' + (d.day ? ', ' + short(d.day) : ''), answer: M.clean(M.daySay(d)) });
  const sub = (txt, extra) => h('div', { class: 'l7-wn' }, extra || null, txt);
  c.append(h('div', { class: 'ci7-tiles' },
    tile({ label: 'Store MER', text: M.xx(sy.mer), src: 'shopify', cls: 'ci7-hero', sub: sub(M.trend(s.d3, s.d7, 'mer', M.xx), d.floor != null ? goalCell('floor ' + M.xx(d.floor) + ' · ', merTone(sy.mer, d.floor)) : null) }),
    tile({ label: 'Meta spend', text: M.money(y.spend), sub: sub(M.trend(d3, d7, 'spend', M.money)) }),
    tile({ label: 'Sales', text: M.int(y.sales), sub: sub(`TW last click · first click ${M.int(y.first)} · Meta ${M.int(y.meta_sales)}`) }),
    tile({ label: 'Per sale', text: y.cpa == null ? M.DASH : M.money(y.cpa), sub: sub(M.trend(d3, d7, 'cpa', M.money), d.goal_cpa != null ? goalCell('goal ' + M.money(d.goal_cpa) + ' · ', M.goalTone(y.cpa, d.goal_cpa, true), true) : null) }),
    tile({ label: 'ROAS', text: M.xx(y.roas), sub: sub(M.trend(d3, d7, 'roas', M.xx)) }),
    tile({ label: 'CTR · CPM', text: M.pct(y.ctr, 2), sub: sub(`CPM ${M.money(y.cpm)} · freq ${y.freq == null ? M.DASH : (+y.freq).toFixed(2)}`) }),
    tile({ label: 'Carts · checkouts', text: M.int(y.atc), sub: sub(`${M.int(y.checkouts)} checkouts · ${M.int(sy.orders)} store orders`) })));
  for (const t of [...(d.missing || []), ...((d.errors || []).length ? ['Not read this time: ' + d.errors.slice(0, 3).join('; ') + '.'] : [])]) c.append(h('p', { class: 'l7-note' }, M.clean(t)));
  return c;
}
const TREE_COLS = () => [
  { key: 'name', label: 'Campaign, ad set, ad', name: true, keep: true, fmt: (v, r) => h('span', null, v || '', r.tired ? ' ' : null, r.tired ? stateChip('bad', 'Tired') : null, r.wait ? ' ' : null, r.wait ? stateChip(null, `Wait ${r.wait.days}d`) : null) },
  { key: 'spend', label: 'Spend', num: true, fmt: v => M.money(v) },
  { key: 'sales', label: 'Sales', num: true, fmt: v => M.int(v) },
  { key: 'cpa', label: 'Per sale', num: true, keep: true, fmt: (v, r) => goalCell(v == null ? M.DASH : M.money(v), M.goalTone(v, dayOf().data.goal_cpa, true), true) },
  { key: 'roas', label: 'ROAS', num: true, fmt: v => M.xx(v) },
  { key: 'cpa3', label: '3d per sale', num: true, drop: true, fmt: v => (v == null ? M.DASH : M.money(v)) },
  { key: 'cpa7', label: '7d per sale', num: true, fmt: v => (v == null ? M.DASH : M.money(v)) },
  { key: 'first', label: 'First click', num: true, drop: true, fmt: v => M.int(v) },
  { key: 'meta', label: 'Meta says', num: true, drop: true, fmt: v => M.int(v) },
  { key: 'ctr', label: 'CTR', num: true, fmt: v => M.pct(v, 2) },
  { key: 'cpm', label: 'CPM', num: true, drop: true, fmt: v => M.money(v) },
  { key: 'freq', label: 'Freq', num: true, drop: true, fmt: v => (v == null ? M.DASH : (+v).toFixed(2)) },
  { key: 'hook', label: 'Hook', num: true, drop: true, fmt: v => M.pct(v, 0) },
  { key: 'hold', label: 'Hold', num: true, drop: true, fmt: v => M.pct(v, 0) },
  { key: 'atc', label: 'Carts', num: true, drop: true, fmt: v => M.int(v) },
  { key: 'checkouts', label: 'Checkouts', num: true, drop: true, fmt: v => M.int(v) },
];
function treeCard() {
  const x = dayOf();
  if (!x || x.loading || x.error) return null;
  const d = x.data, rows = M.treeRows(d.campaigns);
  const c = card({ title: 'Campaigns, ad sets and ads', answer: 'Yesterday, Triple Whale last click. Open a campaign to see its sets, a set to see its ads. Judge the set before the ad.' });
  c.append(treeTable7({ cols: TREE_COLS(), rows, sortKey: 'spend', density: 'compact', open: [...OPEN],
    kids: r => (r.level === 'campaign' ? 'ad sets' : 'ads'), onToggle: (id, on) => { if (on) OPEN.add(id); else OPEN.delete(id); }, empty: 'No Meta spend yesterday.' }).el);
  return c;
}

/* ---------- the afternoon: today so far against a normal day by this hour ---------- */
const nowOf = () => (ACT ? NOW.get(ACT) : null);
function nowBlock() {
  const x = nowOf();
  if (!x || x.loading) return h('div', { class: 'l7-card' }, skeleton7('tiles'));
  if (x.error) return h('div', { class: 'l7-card' }, stateBox({ kind: 'error', title: 'Today did not load', text: errText(x.error), action: 'Try again', onAction: () => loadNow(ACT, true) }));
  const nw = x.data, n = nw.now || {};
  const c = card({ title: 'Today so far', answer: M.clean(M.nowSay(nw)) });
  c.append(h('div', { class: 'ci7-tiles' }, M.nowTiles(n).map(t => tile({ label: t.label, text: t.now,
    sub: h('div', { class: 'l7-wn' }, `normal by now ${t.normal}`, t.vs != null ? ' · ' : null, t.vs != null ? goalCell(M.pctShort(t.vs), t.key === 'spend' ? null : t.vs >= 0.9 ? 'good' : t.vs < 0.75 ? 'bad' : null) : null) }))));
  const signs = nw.signs || [];
  if (signs.length) c.append(h('ul', { class: 'ci7-list' }, signs.map(sg => h('li', null, stateChip(sg.level === 'high' ? 'bad' : null, sg.level === 'high' ? 'Check now' : sg.level === 'med' ? 'Watch' : 'Note'), ' ', M.clean(sg.text)))));
  if (n.curve) c.append(h('p', { class: 'l7-note' }, M.clean('Normal by now uses ' + n.curve + '. Afternoon is for safety: cuts and fixes only, raises wait for the morning.')));
  for (const t of [...(n.notes || []), ...((nw.errors || []).length ? ['Not read this time: ' + nw.errors.slice(0, 3).join('; ') + '.'] : [])]) c.append(h('p', { class: 'l7-note' }, M.clean(t)));
  return c;
}
function budgetsToday() {
  const x = nowOf();
  if (!x || !x.data) return null;
  const rows = (x.data.budgets || []).map(b => ({ ...b, flagText: b.flag ? b.flag.text : '' }));
  const c = card({ title: 'Budgets today', answer: rows.some(r => r.flag) ? 'Flagged rows first. A budget near its cap early sits out the evening.' : 'Every budget is pacing normally.' });
  rows.sort((a, b) => (b.flag ? 1 : 0) - (a.flag ? 1 : 0) || (b.spend || 0) - (a.spend || 0));
  c.append(table7({ density: 'compact', rows, cols: [
    { key: 'name', label: 'Budget', fmt: (v, r) => h('span', null, v, r.level === 'adset' && r.campaign ? h('span', { class: 'l7-wn' }, ' in ' + r.campaign) : null) },
    { key: 'type', label: 'Type' },
    { key: 'budget', label: 'Budget', num: true, fmt: v => M.money(v) },
    { key: 'spend', label: 'Spent', num: true, fmt: v => M.money(v) },
    { key: 'pace', label: 'Of budget', num: true, fmt: v => M.pctShort(v) },
    { key: 'normal', label: 'Normal day', num: true, fmt: v => M.money(v) },
    { key: 'ctr', label: 'CTR', num: true, fmt: v => M.pct(v, 2) },
    { key: 'cpm', label: 'CPM', num: true, fmt: v => M.money(v) },
    { key: 'atc', label: 'Carts', num: true, fmt: v => M.int(v) },
    { key: 'flagText', label: 'Flag', fmt: (v, r) => (r.flag ? h('span', null, stateChip(r.flag.level === 'high' ? 'bad' : null, 'Check'), ' ', M.clean(v)) : '') },
  ], empty: 'No active budget spent today.' }));
  return c;
}

/* ---------- creative: what carries the spend, what is tired, what is waiting, what to make more of ---------- */
const crOf = () => { const x = dayOf(); return x && x.data ? x.data.creative || {} : null; };
function creativeAds() { const cr = crOf(); if (!cr) return []; return [...new Set([...(cr.carriers || []), ...(cr.tired || []), ...(cr.waiting || []), ...(cr.winners || [])].map(a => a.id))]; }
function adMove(a, kind, line) {
  const y = a.y || {}, w = a.d7 || {};
  const why = line || `Yesterday ${M.money(y.spend)}, ${M.int(y.sales)} sales${y.cpa != null ? ' at ' + M.money(y.cpa) : ''}. 7 days ${M.money(w.spend)}, ${M.int(w.sales)} sales${w.cpa != null ? ' at ' + M.money(w.cpa) : ''}.`;
  return moveRow({ id: 'cr:' + kind + ':' + a.id, ad: a.id, kind: null, title: a.name, why: M.clean((a.adset ? a.adset + '. ' : '') + why) }, null);
}
function creativeBody() {
  const wait = dayState('The creative read did not load'); if (wait) return wait;
  const d = dayOf().data, cr = d.creative || {}, G = d.goal_cpa;
  const share = v => M.pctShort(v);
  const out = h('div', { class: 'l7-rows' });
  const carry = card({ title: 'What carries the spend', answer: `Last 7 days, ${M.money(cr.spend7)} on Meta. The share is each ad's part of that.` });
  carry.append(h('div', { class: 'l7-moves' }, (cr.carriers || []).map(a => adMove(a, 'c', `${share(a.share)} of the week's spend. 7 days ${M.money((a.d7 || {}).spend)}, ${M.int((a.d7 || {}).sales)} sales${(a.d7 || {}).cpa != null ? ' at ' + M.money(a.d7.cpa) : ''}${a.video && (a.y || {}).hook != null ? `. Hook ${M.pct(a.y.hook, 0)}, hold ${M.pct(a.y.hold, 0)}` : ''}.`))));
  if (!(cr.carriers || []).length) carry.append(h('p', { class: 'l7-note' }, 'No ad spent in the last 7 days.'));
  out.append(carry);
  const pair = h('div', { class: 'l7-pair' });
  const win = card({ title: 'Make more of these', answer: G != null ? `3+ sales in 7 days at or under the ${M.money(G)} goal.` : 'No goal cost per sale set, so no winners are called.' });
  win.append((cr.winners || []).length ? h('div', { class: 'l7-moves' }, cr.winners.map(a => adMove(a, 'w'))) : h('p', { class: 'l7-note' }, 'No ad is there yet.'));
  const tired = card({ title: 'Getting tired', answer: 'Click-through down 20%+ against the week before, and the same people seeing it more. New creative, not more budget.' });
  tired.append((cr.tired || []).length ? h('div', { class: 'l7-moves' }, cr.tired.map(a => adMove(a, 't', a.tired ? `CTR ${M.pct(a.tired.ctr_from, 2)} to ${M.pct(a.tired.ctr_to, 2)}, frequency ${(+a.tired.freq_from).toFixed(1)} to ${(+a.tired.freq_to).toFixed(1)}.` : null))) : h('p', { class: 'l7-note' }, 'Nothing is wearing out.'));
  pair.append(win, tired); out.append(pair);
  const waitC = card({ title: 'New ads in their wait window', answer: 'Not judged until 2x the goal is spent and 3 days have passed. Leave them alone.' });
  waitC.append((cr.waiting || []).length ? h('div', { class: 'l7-moves' }, cr.waiting.map(a => adMove(a, 'n', `Day ${a.wait.days}${a.wait.left > 0 ? `, ${M.money(a.wait.left)} more to spend before a call` : ''}. Spent ${M.money((a.d7 || {}).spend)} so far.`))) : h('p', { class: 'l7-note' }, 'No new ads waiting.'));
  const con = card({ title: 'Concepts', answer: 'Ads grouped by the test number at the start of the name, last 7 days.' });
  con.append(table7({ density: 'compact', rows: (cr.concepts || []).map(x => ({ ...x, topName: x.top ? x.top.name : '' })), sortKey: 'spend', cols: [
    { key: 'test', label: 'Test' }, { key: 'ads', label: 'Ads', num: true, fmt: v => M.int(v) },
    { key: 'spend', label: 'Spend', num: true, fmt: v => M.money(v) }, { key: 'share', label: 'Share', num: true, fmt: v => M.pctShort(v) },
    { key: 'sales', label: 'Sales', num: true, fmt: v => M.int(v) },
    { key: 'cpa', label: 'Per sale', num: true, fmt: v => goalCell(v == null ? M.DASH : M.money(v), M.goalTone(v, G, true), true) },
    { key: 'roas', label: 'ROAS', num: true, fmt: v => M.xx(v) }, { key: 'topName', label: 'Best ad' } ], empty: 'No numbered tests spent this week.' }));
  out.append(h('div', { class: 'l7-pair' }, waitC, con));
  return out;
}

/* ---------- why: the store, who gets credit, the funnel ---------- */
function whyBlock() {
  const act = DATA && DATA.act_id;
  const w = act ? WHY.get(act) : null;
  const head = h('div', { class: 'ci7-sech' }, h('h2', null, 'The week behind it'), h('span', { class: 'l7-wn' }, 'Last 7 days against the 7 before: the trend, not the verdict'));
  if (!w || w.loading) return h('section', { class: 'ci7-why', 'aria-label': 'Why' }, head, h('div', { class: 'l7-pair' }, h('div', { class: 'l7-card' }, skeleton7('tiles')), h('div', { class: 'l7-card' }, skeleton7('tiles'))), h('div', { class: 'l7-card' }, skeleton7('tiles')));
  if (w.error) return h('section', { class: 'ci7-why', 'aria-label': 'Why' }, head, h('div', { class: 'l7-card' }, stateBox({ kind: 'error', title: 'The numbers did not load', text: errText(w.error), action: 'Try again', onAction: () => loadWhy(act, true) })));
  const d = w.data;
  return h('section', { class: 'ci7-why', 'aria-label': 'Why' }, head,
    h('div', { class: 'l7-pair' }, storeCard(d), creditCard(d)), funnelCard(d));
}
function storeCard(d) {
  const x = d.hero || {};
  const tone = merTone(x.mer, x.floor), cpaTone = x.cpa == null || x.goal_cpa == null ? null : x.cpa <= x.goal_cpa ? 'good' : 'bad';
  const c = card({ title: 'Store MER', answer: M.heroSay(x, M.slotView(DATA ? DATA.moves : [], HALF)) });
  c.append(h('div', { class: 'ci7-tiles' },
    tile({ label: 'Store MER', text: M.xx(x.mer), src: 'shopify', sub: h('div', { class: 'l7-wn' }, x.floor != null ? goalCell('goal ' + M.xx(x.floor), tone) : 'No goal set'), cls: 'ci7-hero' }),
    tile({ label: 'Meta spend', text: M.money(x.meta_spend), sub: h('div', { class: 'l7-wn' }, 'Meta') }),
    tile({ label: 'Sales', text: M.int(x.sales), sub: h('div', { class: 'l7-wn' }, 'Triple Whale last click') }),
    tile({ label: 'Per sale', text: x.cpa == null ? M.DASH : M.money(x.cpa), sub: h('div', { class: 'l7-wn' }, x.goal_cpa != null ? goalCell('goal ' + M.money(x.goal_cpa), cpaTone, true) : 'No goal set') }),
    tile({ label: 'New customers', text: M.pct(x.new_pct, 0), sub: h('div', { class: 'l7-wn' }, 'of store orders') })));
  return c;
}
function creditCard(d) {
  const a = d.attr || {}, spend = a.spend;
  const one = (x, label) => tile({ label, text: x && x.orders != null ? M.int(x.orders) : M.DASH,
    sub: h('div', { class: 'l7-wn' }, x && x.orders != null ? `sales · ${x.revenue != null && spend ? M.xx(x.revenue / spend) + ' ROAS' : 'no ROAS'}` : 'no data') });
  const c = card({ title: 'Who gets credit', answer: M.clean(a.read || '') });
  c.append(h('div', { class: 'ci7-tiles ci7-3' }, one(a.last, 'Triple Whale last click'), one(a.first, 'Triple Whale first click'), one(a.meta, 'Meta says')));
  return c;
}
const STEPS = ['cpm', 'freq', 'ctr', 'visits', 'atc', 'checkouts', 'purchases'];
function funnelCard(d) {
  const f = d.funnel || {}, nw = f.not_wired || [], weak = f.weak && f.weak.key;
  const by = Object.fromEntries((f.cur || []).map(s => [s.key, s]));
  const c = card({ title: 'Funnel', answer: M.clean(f.read || '') });
  c.append(h('p', { class: 'l7-note' }, 'CPM to click-through are Meta. Site visits on are Triple Whale’s pixel.'));
  c.append(h('ol', { class: 'ci7-steps', 'aria-label': 'Meta to site, step by step' }, STEPS.filter(k => by[k]).map(k => {
    const s = by[k];
    const t = tile({ label: s.label, text: M.stepValue(s), cls: k === weak ? 'ci7-weak' : s.value == null ? 'ci7-na' : '',
      sub: h('div', { class: 'l7-wn' }, k === weak ? stateChip('bad', 'Weakest step') : M.stepNote(s, nw)) });
    return h('li', null, t);
  })));
  for (const t of [...(d.missing || []), ...((d.errors || []).length ? ['Not read this time, so those numbers show a dash: ' + d.errors.slice(0, 3).join('; ') + '.'] : [])]) c.append(h('p', { class: 'l7-note' }, M.clean(t)));
  return c;
}

/* ---------- the rules tab ---------- */
function rulesTab() {
  const ul = items => h('ul', { class: 'ci7-list' }, items.map(([b, t]) => h('li', null, b ? h('b', null, b + ' ') : null, t)));
  const tbl = (cols, rows) => table7({ cols: cols.map((label, i) => ({ key: 'c' + i, label, sort: false })), rows: rows.map(r => Object.fromEntries(r.map((v, i) => ['c' + i, v]))), density: 'compact' });
  const checkins = card({ title: 'The 2 check-ins', sub: 'What each check-in reads, and when.' });
  checkins.append(ul([['Morning (decide):', 'read 3 and 7 days. All budget moves happen here, once per campaign a day.'],
    ['Afternoon (safety):', 'today only. Catch what broke: a set spending with 0 sales, the site or checkout down, a rejected ad. No raises on half a day.'],
    ['Mid-day budget cut:', 'never below what it already spent today.'],
    ['Ads on / off:', 'an ad or test comes off only at its line, any day.']]),
  h('h3', { class: 'ci7-h3' }, 'Read in this order'),
  h('ol', { class: 'ci7-list' }, ['Store MER against the floor. Site, offer and stock working.', 'Campaigns: budget, cost per sale and ROAS against goal, and the trend.', 'Ad sets, biggest first: the funnel.', 'Ads, only inside a set you are deciding on.'].map(t => h('li', null, t))));
  const budget = card({ title: 'Budget rules', sub: 'When a budget goes up, holds or comes down.' });
  budget.append(ul([['Raise 25%', 'when 3 and 7 day cost per sale are at or under goal with 3+ sales and store MER is over the floor.'],
    ['Cut 25%', 'when 7 day cost per sale is over 1.3x goal, or nothing sold after 3x goal spent.'],
    ['No raise anywhere', 'in a brand under its MER floor.'],
    ['Never cut a New people budget', 'for weak ROAS. It needs new ads.'],
    ['Over 50% in one step', 'asks again first: Meta may restart learning.']]));
  const lines = card({ title: 'Test cut-off lines', answer: 'G = the goal cost per sale.' });
  lines.append(tbl(['Spent', 'Shows', 'Call'], [['2x G', 'No sales after 3 days', 'Off'], ['3x G', 'Sales, but over 1.5x G each', 'Off'], ['Any', 'ROAS beats the goal', 'Keep'], ['Any', 'A New people set with weak ROAS', 'Keep, add new ads'], ['3x G+', '3+ sales at or under G', 'Graduate to the main set']]));
  const broke = card({ title: 'What broke, what to do', sub: 'Common problems and the fix for each.' });
  broke.append(tbl(['Broke', 'Do'], [['Cost per 1,000 views up and the same people seeing it more', 'New creative, do not raise'], ['Click-through low', 'New angle or offer'], ['Clicks fine, few carts', 'Page, price or offer does not match the ad'], ['Carts fine, few orders', 'Test the checkout today'], ['Ad ROAS fine, store MER falling', 'Trust MER for budget']]));
  const qs = card({ title: '4 changes the research suggests', answer: 'Your call. Nothing changes by itself.' });
  qs.append(h('div', { class: 'l7-moves' }, M.QUESTIONS.map(question)));
  return h('div', { class: 'l7-rows' }, h('div', { class: 'l7-pair' }, checkins, budget), h('div', { class: 'l7-pair' }, lines, broke), qs);
}
function question(q) {
  const cur = RULES[q.key] ? RULES[q.key].decision : null;
  const pick = async ans => {
    try { await write('checkin.rule', { key: q.key, answer: ans }); if (ans === 'clear') delete RULES[q.key]; else RULES[q.key] = { decision: ans }; paint(); }
    catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
  };
  const acts = cur ? h('div', { class: 'l7-acts' }, stateChip(cur === 'yes' ? 'good' : null, cur === 'yes' ? 'You said yes' : 'You said no'), btn('Change', { kind: 'quiet', onClick: () => pick('clear') }))
    : h('div', { class: 'l7-acts' }, btn('Yes', { kind: 'yes', aria: 'Yes: ' + q.q, onClick: () => pick('yes') }), btn('No', { kind: 'no', aria: 'No: ' + q.q, onClick: () => pick('no') }));
  return h('div', { class: 'l7-tile l7-move nothumb' }, h('div', { class: 'l7-mm' }, h('div', { class: 'l7-mbody' }, h('div', { class: 'l7-mh' }, h('h3', null, q.q)), h('p', null, q.why), acts)));
}

/* ---------- painting ---------- */
function paint() {
  if (!EL || !EL.isConnected) return;
  EL.replaceChildren(h('div', { class: 'l7 ci7' }, top(), TAB === 'rules' ? rulesTab() : checkBody()));
  if (TAB === 'creative') fillThumbs(creativeAds());
}
function checkBody() {
  if (TAB === 'creative') return h('div', { class: 'l7-rows' }, brandTiles(), h('div', { id: 'ci7-dayw' }, creativeBody()));
  if (HALF === 'pm') return h('div', { class: 'l7-rows' }, brandTiles(), h('div', { id: 'ci7-noww' }, nowBlock()), h('div', { id: 'ci7-calls' }, callsCard()), h('div', { id: 'ci7-budw' }, budgetsToday()));
  return h('div', { class: 'l7-rows' }, brandTiles(), h('div', { id: 'ci7-dayw' }, dayHero()), h('div', { id: 'ci7-calls' }, callsCard()), h('div', { id: 'ci7-treew' }, treeCard()), h('div', { id: 'ci7-whyw' }, DATA ? whyBlock() : null));
}
function paintDay() {
  if (!EL) return;
  const a = EL.querySelector('#ci7-dayw'); if (a) a.replaceChildren(TAB === 'creative' ? creativeBody() : dayHero());
  if (TAB === 'creative') fillThumbs(creativeAds());
  const t = EL.querySelector('#ci7-treew'); if (t) t.replaceChildren(treeCard());
}
function paintNow() {
  if (!EL) return;
  const a = EL.querySelector('#ci7-noww'); if (a) a.replaceChildren(nowBlock());
  const b = EL.querySelector('#ci7-budw'); if (b) b.replaceChildren(budgetsToday());
}
function paintCalls() { const x = EL && EL.querySelector('#ci7-calls'); if (x) x.replaceChildren(callsCard()); }
function paintWhy() { const x = EL && EL.querySelector('#ci7-whyw'); if (x) x.replaceChildren(DATA ? whyBlock() : ''); }
function paintBrands() { const x = EL && EL.querySelector('.ci7-brands'); if (x) x.replaceWith(brandTiles()); }

/* the Buyer list's calls for one brand (the same calls as the Buyer list), read once a session per brand */
async function loadBuyer(act) {
  if (BUYER.has(act) && !BUYER.get(act).pending) return BUYER.get(act);
  if (BUYER.has(act)) return BUYER.get(act).pending;
  const pending = (async () => {
    let r; try { r = await callsFor(brandOf(act), { mode: 'rules' }); } catch (e) { r = { calls: [], error: errText(e) }; }
    const v = { calls: r.calls || [], error: r.error || null };
    BUYER.set(act, v); return v;
  })();
  BUYER.set(act, { pending });
  return pending;
}
const buyerOf = act => { const b = BUYER.get(act); return b && !b.pending ? b : null; };
/* the why half: asked for after the calls are on screen, kept per brand */
async function loadWhy(act, fresh = false) {
  const have = WHY.get(act);
  if (have && !fresh && (have.data || have.loading)) return;
  WHY.set(act, { loading: true });
  if (DATA && DATA.act_id === act) paintWhy();
  const r = await readWhy(act, { fresh });
  WHY.set(act, r.data ? { data: r.data } : { error: r.error || 'No answer' });
  if (EL && DATA && DATA.act_id === act) paintWhy();
}
/* the morning read and the afternoon read: read once a session per brand (Refresh reads again) */
async function loadDay(act, fresh = false) {
  const have = DAY.get(act);
  if (have && !fresh && (have.data || have.loading)) return have.loading || null;
  const p = readDay(act, { fresh }).then(r => { DAY.set(act, r.data ? { data: r.data } : { error: r.error || 'No answer' }); if (EL && ACT === act) paintDay(); });
  DAY.set(act, { loading: p });
  if (EL && ACT === act) paintDay();
  return p;
}
async function loadNow(act, fresh = false) {
  const have = NOW.get(act);
  if (have && !fresh && (have.data || have.loading)) return have.loading || null;
  const p = readNow(act, { fresh }).then(r => { NOW.set(act, r.data ? { data: r.data } : { error: r.error || 'No answer' }); if (EL && ACT === act) paintNow(); });
  NOW.set(act, { loading: p });
  if (EL && ACT === act) paintNow();
  return p;
}
async function openBrand(act) {
  if (!act) return;
  ACT = act; SHOW_HELD = false; try { localStorage.setItem(LS, act); } catch {}
  const my = ++TICKET;
  DATA = null; OPEN.clear(); paint();
  if (HALF === 'pm' && TAB !== 'creative') loadNow(act); else loadDay(act);
  const slot = CHIPS && CHIPS.today ? M.slotFor(CHIPS.today, HALF) : null;
  loadBuyer(act).then(() => { if (my === TICKET && EL) { BUYER_VIEW(); } });
  const r = await readCalls(act, slot);
  if (my !== TICKET || !EL || !EL.isConnected) return;
  if (!r.data) { EL.replaceChildren(h('div', { class: 'l7 ci7' }, top(), h('div', { class: 'l7-rows' }, brandTiles(), h('div', { class: 'l7-card' }, stateBox({ kind: 'error', title: 'This brand did not load', text: errText(r.error), action: 'Try again', onAction: () => openBrand(act) }))))); return; }
  DATA = r.data; RULES = { ...(DATA.rules || {}) };
  paint();
  if (HALF === 'pm' && TAB !== 'creative') { await loadNow(act); }
  else { await loadDay(act); if (my === TICKET) loadWhy(act); }
  prefetchOthers(my);
}
/* the buyer list for a brand just landed: redraw its calls and the tiles */
function BUYER_VIEW() { if (DATA) paintCalls(); paintBrands(); }
/* after the open brand is on screen, read the other brands' Buyer list calls one at a time, so their tiles say how
   many calls wait and a tap on them opens at once. Never the Triple Whale half: that is read only when opened. */
async function prefetchOthers(my) {
  for (const c of (CHIPS && CHIPS.brands) || []) {
    if (my !== TICKET || !EL) return;
    if (BUYER.has(c.act_id)) continue;
    await loadBuyer(c.act_id);
    if (my === TICKET && EL) paintBrands();
  }
}
function hashAct() { try { const q = (location.hash.split('?')[1] || ''); return new URLSearchParams(q).get('act'); } catch { return null; } }
async function start() {
  const my = ++TICKET;
  const r = await readChips();
  if (my !== TICKET || !EL || !EL.isConnected) return;
  if (!r.data) { EL.replaceChildren(h('div', { class: 'l7 ci7' }, stateBox({ kind: 'error', title: 'The check-in did not load', text: errText(r.error), action: 'Try again', onAction: start }))); return; }
  CHIPS = r.data;
  const list = CHIPS.brands || [];
  if (!list.length) { EL.replaceChildren(h('div', { class: 'l7 ci7' }, top(), stateBox({ kind: 'empty', title: 'No brands to check', text: 'No active brand has a Meta ad account connected.' }))); return; }
  let saved = null; try { saved = localStorage.getItem(LS); } catch {}
  const want = hashAct() || saved;
  openBrand(list.some(b => b.act_id === want) ? want : list[0].act_id);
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
    EL = el; TAB = 'check'; HALF = HALF || M.slotHalf(); DATA = null;
    el.replaceChildren(h('div', { class: 'l7 ci7' }, h('div', { class: 'l7-rows' }, h('div', { class: 'l7-krow' }, skeleton7('tiles')), h('div', { class: 'l7-card' }, skeleton7('rows', { n: 3 })))));
    start();
  },
  cleanup() { TICKET++; EL = null; },
};
