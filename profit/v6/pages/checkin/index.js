/* Agency > Buying check-in (owner, the new look only). The page's job: one brand at a time, decide today's budget
   moves and which ads come off, in two short check-ins a day (morning: decide; afternoon: safety). Approved mock
   2026-12-09 (dark ember). Its own shape: brand chips on top, then two columns. Left reads the brand (store MER hero,
   the funnel with its weakest step, who gets credit); right is what to tap (Budget moves, Ads on / off). The Rules tab
   holds the rules the page runs on and the four open questions.

   Read: GET /api/buying-checkin and ?act= (reads.js), the Buyer list's own calls (calls.js callsFor), the ad covers
   (metrics.js adCreatives). Writes, through write.js only: a budget Yes = meta.check (dry) then meta.write (client
   line, Change Log, undo; big over 50%), then checkin.decide; a No = checkin.decide; an ad Yes or No = the Buyer list's
   own path (pages/ads/act.js quickYes / sayNo) plus checkin.decide; the four questions = checkin.rule. */

import { h } from '../../kit/v7-dom.js';
import { sheet7, toast7, stateBox, skeleton7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { write, setWriter } from '../../write.js';
import { isV7 } from '../../look.js';
import { session } from '../../session.js';
import { callsFor } from '../../calls.js';
import { adCreatives } from '../../metrics.js';
import { quickYes, sayNo, mayWrite } from '../ads/act.js';
import { decidable, bodyOf, expectOf, isBig, bigText, autoClientLine } from '../ads/act-model.js';
import { readChips, readBrand } from './reads.js';
import { sampleWrite } from './sample.js';
import { css } from './style.js';
import * as M from './model.js';

const keep = (...a) => a.flat().filter(x => x != null && x !== false);
const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';
const LS = 'ci.brand';
let TICKET = 0, EL = null, CTX = null, TAB = 'check', HALF = null, ACT = null, CHIPS = null, DATA = null;
let RULES = {};             // the four questions' answers (checkin.rule)
let CALLS = null;            // Map act -> Buyer list calls (rules mode), read once for every brand
const THUMBS = new Map();

/* ---------- the top ---------- */
function seg(items, value, label, pick) {
  const box = h('div', { class: 'ci-seg', role: 'group', 'aria-label': label });
  for (const [k, w] of items) { const b = h('button', { type: 'button', 'aria-pressed': String(value === k) }, w); b.addEventListener('click', () => { if (value !== k) pick(k); }); box.append(b); }
  return box;
}
function top() {
  const asOf = DATA && DATA.asOf ? 'Read ' + new Date(DATA.asOf).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + (CHIPS && CHIPS.window ? ` · last 7 days to ${short(CHIPS.window.to)}` : '') : '';
  return h('div', { class: 'ci-top' }, h('h1', null, 'Buying check-in'),
    seg([['check', 'Check-in'], ['rules', 'The rules']], TAB, 'Page', k => { TAB = k; paint(); }),
    TAB === 'check' ? seg([['am', 'Morning: decide'], ['pm', 'Afternoon: safety']], HALF, 'Which check-in', k => { HALF = k; openBrand(ACT); }) : null,
    h('span', { class: 'ci-asof' }, asOf));
}
const short = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/* ---------- brand chips ---------- */
const chipGoals = c => ({ goal_cpa: c.goal_cpa, goal_roas: c.floor });
function chips() {
  const box = h('div', { class: 'ci-chips', role: 'group', 'aria-label': 'Brands' });
  for (const c of (CHIPS && CHIPS.brands) || []) {
    const rows = CALLS ? M.onOffRows(CALLS.get(c.act_id) || [], chipGoals(c)) : null;
    const n = M.toTap(c, rows || []);
    const merCls = c.mer == null || c.floor == null ? '' : c.mer >= c.floor ? 'good' : 'bad';
    const b = h('button', { type: 'button', class: 'ci-chip', 'aria-pressed': String(c.act_id === ACT), 'aria-label': `${c.name}, store MER ${M.xx(c.mer)}, ${n} to tap` },
      h('span', { class: 'cnt' + (n ? ' on' : '') }, `${n} to tap`), h('span', { class: 'n' }, c.name),
      h('span', { class: 'v ' + merCls }, M.xx(c.mer)), h('span', { class: 'l' }, 'store MER' + (c.floor != null ? ' · floor ' + M.xx(c.floor) : '')));
    b.addEventListener('click', () => { if (c.act_id !== ACT) openBrand(c.act_id); });
    box.append(b);
  }
  return box;
}

/* ---------- left: the read ---------- */
function hero(d) {
  const x = d.hero || {};
  const merCls = x.mer == null || x.floor == null ? '' : x.mer >= x.floor ? 'good' : 'bad';
  const cpaCls = x.cpa == null || x.goal_cpa == null ? '' : x.cpa <= x.goal_cpa ? 'good' : 'bad';
  const stat = (v, l, cls = '') => h('div', { class: 'ci-stat' }, h('span', { class: 'v ' + cls }, v), h('span', { class: 'l' }, l));
  return h('section', { class: 'ci-card ci-hero', 'aria-label': 'Store' },
    h('div', { class: 'ci-k' }, 'Store MER, last 7 days'),
    h('div', { class: 'big ' + merCls }, M.xx(x.mer)),
    h('div', { class: 'ci-k' }, x.mer == null ? 'Online store sales over all ad spend: not read' : 'Online store sales over all ad spend' + (x.floor != null ? ' · floor ' + M.xx(x.floor) : '')),
    h('div', { class: 'ci-row' },
      stat(M.money(x.meta_spend), 'Meta spend'),
      stat(M.int(x.sales), 'sales (Triple Whale)'),
      stat(x.cpa == null ? M.DASH : M.money(x.cpa), 'per sale' + (x.goal_cpa != null ? ' · goal ' + M.money(x.goal_cpa) : ''), cpaCls),
      stat(M.pct(x.new_pct, 0), 'new customers')),
    h('p', { class: 'ci-say' }, M.heroSay(x, M.slotView(d.moves, HALF))));
}
function funnel(d) {
  const f = d.funnel || {}, nw = f.not_wired || [];
  const weak = f.weak && f.weak.key;
  const tiles = (f.cur || []).map(s => h('div', { class: 'ci-f' + (s.key === weak ? ' brk' : '') + (s.value == null ? ' na' : ''), title: s.key === weak ? 'Weakest step against last week' : null },
    h('span', { class: 'v' }, M.stepValue(s)), h('span', { class: 'l' }, s.label), h('span', { class: 'r' }, M.stepNote(s, nw))));
  return h('section', { class: 'ci-card', 'aria-labelledby': 'ci-fh' },
    h('h2', { id: 'ci-fh' }, 'Funnel, last 7 days', h('span', { class: 'ci-pill' }, 'Meta to site'), weak ? h('span', { class: 'ci-pill bad' }, 'Red = got worse most') : null),
    h('div', { class: 'ci-funnel' }, tiles),
    h('p', { class: 'ci-diag' }, M.clean(f.read || '')));
}
function credit(d) {
  const a = d.attr || {}, spend = a.spend;
  const view = (x, label, cls = '') => {
    const v = x && x.orders != null ? `${M.int(x.orders)} · ${x.revenue != null && spend ? M.xx(x.revenue / spend) : M.DASH}` : 'no data';
    return h('div', { class: 'ci-a ' + cls }, h('span', { class: 'v' }, v), h('span', { class: 'l' }, label));
  };
  return h('section', { class: 'ci-card', 'aria-labelledby': 'ci-ah' },
    h('h2', { id: 'ci-ah' }, 'Who gets credit', h('span', { class: 'ci-pill' }, '3 views of the same sales')),
    h('div', { class: 'ci-attr' }, view(a.last, 'Triple Whale last click'), view(a.first, 'Triple Whale first click'), view(a.meta, 'Meta says (third opinion)', 'third')),
    h('p', { class: 'ci-read' }, M.clean(a.read || '')));
}

/* ---------- right: what to tap ---------- */
function said(dec, onClear) {
  const word = dec.decision === 'yes' ? 'Yes' : 'No';
  const clear = h('button', { type: 'button' }, 'Undo');
  clear.addEventListener('click', onClear);
  return h('div', { class: 'ci-said' }, h('b', null, word), dec.note ? ': ' + dec.note : dec.decision === 'yes' ? ', done' : '', dec.decision === 'no' ? clear : null);
}
function budgetCard(d) {
  const moves = M.slotView(d.moves, HALF);
  const list = h('div', null);
  if (!moves.length) list.append(h('p', { class: 'ci-note' }, d.hero && d.hero.goal_cpa == null ? 'No goal cost per sale is set, so no budget moves. Set it in Brand settings.' : 'No budget is at a raise or cut line today.'));
  for (const m of moves) list.append(moveRow(d, m));
  return h('section', { class: 'ci-card', 'aria-labelledby': 'ci-bh' }, h('h2', { id: 'ci-bh' }, 'Budget moves', h('span', { class: 'ci-pill' }, HALF === 'pm' ? 'cuts only, raises wait for the morning' : 'every check-in')), list);
}
function moveRow(d, m) {
  const dec = (d.decisions || {})[m.id];
  const tag = h('span', { class: 'ci-tag t-' + m.kind }, m.kind === 'raise' ? 'Raise' : m.kind === 'cut' ? 'Cut' : 'Hold');
  const body = h('div', { class: 'd' }, M.moveTitle(m), h('div', { class: 'w' }, M.clean(m.wait || m.why), m.type ? ` (${m.type})` : ''));
  const row = h('div', { class: 'ci-move' }, tag, body);
  if (dec) row.append(said(dec, () => clearDecision(d, m.id)));
  else if (m.yes) row.append(yesNo(`${M.moveTitle(m)}`, () => budgetYes(d, m), () => askNo(d, m.id, m.kind, M.moveTitle(m))));
  return row;
}
function yesNo(label, onYes, onNo) {
  const y = h('button', { type: 'button', class: 'ci-btn y', 'aria-label': 'Yes: ' + label }, 'Yes');
  const n = h('button', { type: 'button', class: 'ci-btn n', 'aria-label': 'No: ' + label }, 'No');
  y.addEventListener('click', async () => { y.disabled = n.disabled = true; y.textContent = 'Doing it...'; const ok = await onYes(); if (!ok && y.isConnected) { y.disabled = n.disabled = false; y.textContent = 'Yes'; } });
  n.addEventListener('click', onNo);
  return h('div', { class: 'ci-yn' }, y, n);
}

/* a budget Yes: Meta's live budget first (dry), the same share again if it moved, then the write, then the decision */
async function budgetYes(d, m) {
  const act = d.act_id, c = M.budgetRow(act, m);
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
    toast7({ text: String((w && w.summary) || 'Done.').replace(/^[^:]+:\s*/, ''), undo: id ? () => undoBudget(d, m.id, id) : null, ms: 12000 });
    paintBrand(); return true;
  } catch (e) { toast7({ text: 'Not done: ' + errText(e) }); return false; }
}
async function undoBudget(d, moveId, writeId) {
  try {
    await write('meta.undo', { act: d.act_id, write: writeId });
    await write('checkin.decide', { act: d.act_id, slot: d.slot, move_id: moveId, decision: 'clear' }).catch(() => null);
    delete (d.decisions || {})[moveId];
    toast7({ text: 'Undone. Meta has the old budget back.' }); paintBrand();
  } catch (e) { toast7({ text: 'Not undone: ' + errText(e) }); }
}
function confirmBig(change) {
  return new Promise(res => {
    let done = false; const fin = v => { if (done) return; done = true; s.close(); res(v); };
    const go = h('button', { type: 'button', class: 'ci-btn y' }, 'Yes, make the change'), no = h('button', { type: 'button', class: 'ci-btn' }, 'Cancel');
    go.addEventListener('click', () => fin(true)); no.addEventListener('click', () => fin(false));
    const s = sheet7({ title: 'Big change', body: h('div', { class: 'l7 ci' }, h('p', null, bigText(change)), h('div', { class: 'ci-yn' }, no, go)), onClose: () => fin(false) });
  });
}
/* a No: one line why (optional), filed for this check-in */
function askNo(d, moveId, kind, label, after) {
  const ta = h('textarea', { rows: '2', maxlength: '300', 'aria-label': 'Why not (optional)', style: 'width:100%' });
  const go = h('button', { type: 'button', class: 'ci-btn y' }, 'Save the No');
  const s = sheet7({ title: 'No: ' + label, body: h('div', { class: 'l7 ci' }, h('p', { class: 'ci-note' }, 'Why not? Optional. It is kept with this check-in.'), ta, h('div', { class: 'ci-yn', style: 'margin-top:10px' }, go)) });
  go.addEventListener('click', async () => {
    go.disabled = true;
    try {
      await write('checkin.decide', { act: d.act_id, slot: d.slot, move_id: moveId, kind, decision: 'no', note: ta.value.trim() || null });
      (d.decisions ||= {})[moveId] = { kind, decision: 'no', note: ta.value.trim() || null };
      s.close(); after && after(); paintBrand(); paintChips();
    } catch (e) { go.disabled = false; toast7({ text: 'Not saved: ' + errText(e) }); }
  });
  setTimeout(() => ta.focus(), 50);
}
async function clearDecision(d, moveId) {
  try { await write('checkin.decide', { act: d.act_id, slot: d.slot, move_id: moveId, decision: 'clear' }); delete (d.decisions || {})[moveId]; paintBrand(); paintChips(); }
  catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
}

/* ads on / off: the Buyer list's calls for this brand, the off line on top */
function onOffCard(d) {
  const list = h('div', null);
  const box = h('section', { class: 'ci-card', 'aria-labelledby': 'ci-oh' }, h('h2', { id: 'ci-oh' }, 'Ads on / off', h('span', { class: 'ci-pill' }, 'off only at its line')), list);
  if (!CALLS) { list.append(skeleton7('rows', { n: 3 })); return box; }
  const rows = M.onOffRows(CALLS.get(d.act_id) || [], d.hero || {});
  if (CALLS.error && !rows.length) { list.append(h('p', { class: 'ci-note' }, 'The Buyer list could not be read: ' + CALLS.error)); return box; }
  if (!rows.length) { list.append(h('p', { class: 'ci-note' }, 'No ad is at its line today.')); return box; }
  for (const r of rows.slice(0, 10)) list.append(callRow(d, r));
  if (rows.length > 10) list.append(h('p', { class: 'ci-note' }, `${rows.length - 10} more on the Buyer list.`));
  fillThumbs(rows.map(r => r.ad).filter(Boolean));
  return box;
}
function callRow(d, r) {
  const c = r.call, moveId = 'call:' + (c.raw && c.raw.key || c.id);
  const dec = (d.decisions || {})[moveId] || (c.decided ? { decision: c.decided.decision } : null);
  const img = r.ad ? h('img', { class: 'ci-thumb', alt: '', 'data-ad': r.ad, loading: 'lazy' }) : null;
  if (img && THUMBS.get(r.ad)) img.src = THUMBS.get(r.ad);
  const row = h('div', { class: 'ci-move' }, img, h('span', { class: 'ci-tag t-' + r.tag }, r.tag === 'off' ? 'Off' : r.tag === 'on' ? 'On' : 'Hold'),
    h('div', { class: 'd' }, r.title, h('div', { class: 'w' }, M.clean(r.why))));
  if (dec) row.append(said(dec, () => clearDecision(d, moveId)));
  else if (r.yes && mayWrite(c) && decidable(c)) {
    row.append(yesNo(r.title, async () => {
      let res; try { res = await quickYes(c, out => { if (out && out.decision === 'yes') landed(d, moveId, r.tag, 'yes', out.write_id); }); } catch (e) { res = { error: errText(e) }; }
      if (res && res.error) toast7({ text: 'Not done: ' + res.error });
      return !!(res && res.ok);
    }, () => sayNo(c, out => { if (out && out.decision === 'no') landed(d, moveId, r.tag, 'no', null, out.note); })));
  }
  return row;
}
async function landed(d, moveId, kind, decision, writeId, note) {
  (d.decisions ||= {})[moveId] = { kind, decision, write_id: writeId || null, note: note || null };
  await write('checkin.decide', { act: d.act_id, slot: d.slot, move_id: moveId, kind, decision, note: note || null, write_id: writeId || null }).catch(() => null);
  paintBrand(); paintChips();
}
async function fillThumbs(ids) {
  const need = ids.filter(id => !THUMBS.has(id));
  if (!need.length) return;
  need.forEach(id => THUMBS.set(id, null));
  let map; try { map = await adCreatives(need); } catch { return; }
  for (const [id, v] of map) if (v && v.thumb) THUMBS.set(id, v.thumb);
  if (!EL) return;
  EL.querySelectorAll('img.ci-thumb[data-ad]').forEach(img => { const t = THUMBS.get(img.dataset.ad); if (t && !img.src) img.src = t; });
}

/* ---------- the rules tab ---------- */
function rulesTab() {
  const ul = items => h('ul', null, items.map(([b, t]) => h('li', null, b ? h('b', null, b + ' ') : null, t)));
  const table = (head, rows) => h('table', null, h('tr', null, head.map(x => h('th', null, x))), rows.map(r => h('tr', null, r.map(([t, cls]) => h('td', { class: cls || null }, t)))));
  const qs = h('div', null, M.QUESTIONS.map(q => question(q)));
  return h('div', { class: 'ci-rules' },
    h('section', { class: 'ci-card' }, h('h2', null, 'The 2 check-ins'),
      ul([['Morning (decide):', 'read 3 and 7 days. All budget moves happen here, once per campaign a day.'],
        ['Afternoon (safety):', 'today only. Catch what broke: a set spending with 0 sales, the site or checkout down, a rejected ad. No raises on half a day.'],
        ['Mid-day budget cut:', 'never below what it already spent today.'],
        ['Ads on / off:', 'an ad or test comes off only at its line, any day.']]),
      h('h2', { style: 'margin-top:16px' }, 'Read in this order'),
      h('ol', null, ['Store MER against the floor. Site, offer and stock working.', 'Campaigns: budget, cost per sale and ROAS against goal, and the trend.', 'Ad sets, biggest first: the funnel.', 'Ads, only inside a set you are deciding on.'].map(t => h('li', null, t)))),
    h('section', { class: 'ci-card' }, h('h2', null, 'Budget rules'),
      ul([['Raise 25%', 'when 3 and 7 day cost per sale are at or under goal with 3+ sales and store MER is over the floor.'],
        ['Cut 25%', 'when 7 day cost per sale is over 1.3x goal, or nothing sold after 3x goal spent.'],
        ['No raise anywhere', 'in a brand under its MER floor.'],
        ['Never cut a New people budget', 'for weak ROAS. It needs new ads.'],
        ['Over 50% in one step', 'asks again first: Meta may restart learning.']])),
    h('section', { class: 'ci-card' }, h('h2', null, 'Test cut-off lines', h('span', { class: 'ci-pill' }, 'G = goal cost per sale')),
      table(['Spent', 'Shows', 'Call'], [
        [['2x G'], ['No sales after 3 days'], ['Off', 'bad']],
        [['3x G'], ['Sales, but over 1.5x G each'], ['Off', 'bad']],
        [['Any'], ['ROAS beats the goal'], ['Keep', 'good']],
        [['Any'], ['A New people set with weak ROAS'], ['Keep, add new ads', 'warn']],
        [['3x G+'], ['3+ sales at or under G'], ['Graduate to the main set', 'good']]])),
    h('section', { class: 'ci-card' }, h('h2', null, 'What broke, what to do'),
      table(['Broke', 'Do'], [
        [['Cost per 1,000 views up and the same people seeing it more'], ['New creative, do not raise']],
        [['Click-through low'], ['New angle or offer']],
        [['Clicks fine, few carts'], ['Page, price or offer does not match the ad']],
        [['Carts fine, few orders'], ['Test the checkout today']],
        [['Ad ROAS fine, store MER falling'], ['Trust MER for budget']]])),
    h('section', { class: 'ci-card wide' }, h('h2', null, '4 changes the research suggests', h('span', { class: 'ci-pill' }, 'your call')), qs));
}
function question(q) {
  const cur = RULES[q.key] ? RULES[q.key].decision : null;
  const y = h('button', { type: 'button', class: 'ci-btn y', 'aria-pressed': String(cur === 'yes') }, 'Yes');
  const n = h('button', { type: 'button', class: 'ci-btn n', 'aria-pressed': String(cur === 'no') }, 'No');
  const pick = async ans => {
    const next = cur === ans ? 'clear' : ans;
    try { await write('checkin.rule', { key: q.key, answer: next }); if (next === 'clear') delete RULES[q.key]; else RULES[q.key] = { decision: next }; paint(); }
    catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
  };
  y.addEventListener('click', () => pick('yes')); n.addEventListener('click', () => pick('no'));
  return h('div', { class: 'ci-q' }, h('div', { class: 'd' }, h('b', null, q.q), h('div', { class: 'who' }, q.why)), h('div', { class: 'ci-yn' }, y, n));
}

/* ---------- painting ---------- */
function paint() {
  if (!EL || !EL.isConnected) return;
  const body = TAB === 'rules' ? rulesTab() : checkBody();
  EL.replaceChildren(h('div', { class: 'l7 ci' }, top(), body));
}
function checkBody() {
  if (!DATA) return h('div', null, chips(), skeleton7('bars'));
  const miss = keep((DATA.missing || []).map(t => h('p', { class: 'ci-miss', role: 'note' }, M.clean(t))),
    (DATA.errors || []).length ? h('p', { class: 'ci-miss', role: 'status' }, 'Not read this time, so those numbers show a dash: ' + DATA.errors.slice(0, 3).join('; ') + '.') : null);
  return h('div', null, chips(), ...miss,
    h('div', { class: 'ci-grid' },
      h('div', { class: 'ci-stack', id: 'ci-left' }, hero(DATA), funnel(DATA), credit(DATA)),
      h('div', { class: 'ci-stack', id: 'ci-right' }, budgetCard(DATA), onOffCard(DATA))));
}
function paintBrand() { if (EL && TAB === 'check' && DATA) { const r = EL.querySelector('#ci-right'); if (r) r.replaceChildren(budgetCard(DATA), onOffCard(DATA)); else paint(); } }
function paintChips() { if (EL) { const c = EL.querySelector('.ci-chips'); if (c) c.replaceWith(chips()); } }

async function openBrand(act) {
  if (!act) return;
  ACT = act; try { localStorage.setItem(LS, act); } catch {}
  const my = ++TICKET;
  DATA = null; paint();
  const slot = CHIPS && CHIPS.today ? M.slotFor(CHIPS.today, HALF) : null;
  const r = await readBrand(act, slot);
  if (my !== TICKET || !EL || !EL.isConnected) return;
  if (!r.data) { EL.replaceChildren(h('div', { class: 'l7 ci' }, top(), chips(), stateBox({ kind: 'error', title: 'This brand did not load', text: errText(r.error), action: 'Try again', onAction: () => openBrand(act) }))); return; }
  DATA = r.data; RULES = { ...(DATA.rules || {}) }; paint();
  CTX && CTX.setHead && CTX.setHead({ title: 'Buying check-in: ' + (DATA.name || '') });
}
async function loadCalls() {
  let r; try { r = await callsFor('all', { mode: 'rules' }); } catch (e) { r = { calls: [], error: errText(e) }; }
  const m = new Map();
  for (const c of r.calls || []) { const k = c.brandId || (c.raw && c.raw.act_id); if (!m.has(k)) m.set(k, []); m.get(k).push(c); }
  m.error = r.error || null;
  CALLS = m; paintChips(); paintBrand();
}
async function start() {
  const my = ++TICKET;
  const r = await readChips();
  if (my !== TICKET || !EL || !EL.isConnected) return;
  if (!r.data) { EL.replaceChildren(h('div', { class: 'l7 ci' }, stateBox({ kind: 'error', title: 'The check-in did not load', text: errText(r.error), action: 'Try again', onAction: start }))); return; }
  CHIPS = r.data;
  const list = CHIPS.brands || [];
  if (!list.length) { EL.replaceChildren(h('div', { class: 'l7 ci' }, top(), stateBox({ kind: 'empty', title: 'No brands to check', text: 'No active brand has a Meta ad account connected.' }))); return; }
  let saved = null; try { saved = localStorage.getItem(LS); } catch {}
  loadCalls();
  openBrand(list.some(b => b.act_id === saved) ? saved : list[0].act_id);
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
    EL = el; CTX = ctx; TAB = 'check'; HALF = HALF || M.slotHalf(); CALLS = null; DATA = null;
    el.replaceChildren(h('div', { class: 'l7 ci' }, skeleton7('bars')));
    start();
  },
  cleanup() { TICKET++; EL = null; CTX = null; },
};
