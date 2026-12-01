/* Change any Meta row by hand (audit UL-1): the sheet. The steps, bodies and warnings are edit-model.js; the writes go
   through write.js names meta.check, meta.write and meta.undo (the same door as a suggestion's Yes in act.js).
     editButton(row, open)         the small Change button in a row's name cell (only drawn for someone who may write)
     openEdit(o)                   the sheet: a side sheet on a desktop, a bottom sheet on a phone (kit sheet)
     adEditActions(o)              the ad detail's foot: Turn on or off, and the budget of its ad set or campaign
   o: { brand, row, rows (the page's campaign > ad set > ad rows), win, model, goal, goalCost, start: 'status'|'budget',
        onDone(edit), onUndo(edit) }. edit: { level, id, status?, budget? } (edit-model applyEdit puts it on the rows).
   The sheet shows what Meta holds now, the new value and the % change, the 50% line, the goal read (the ad set first),
   the house rules, today's spend on a cut, the campaign minimums and the Past buyers caps. The button waits for a dry
   run of exactly what it will send and for the one line the client reads. Then the write, a toast with Undo for 12
   seconds (24 hours from Changes), and the row moves at once. Sample mode sends nothing (the sample writer). */

import { h, sheet, toast, addStyles, segmented, ic } from '../../kit.js';
import { write } from '../../write.js';
import { read, isSample } from '../../data.js';
import { session } from '../../session.js';
import { APP_NAME } from '../../config.js';
import { adsTable } from '../../metrics.js';
import { windowFor } from '../../window.js';
import { doneToast, undoWrites } from './act.js';
import { valueText } from './act-model.js';
import * as E from './edit-model.js';

const CSS = `
.me{display:grid;gap:14px}
.me-on{color:var(--muted);font-size:13px;overflow-wrap:anywhere;margin-top:-6px}
.me-goal{display:grid;gap:6px;margin:0;padding:10px 12px;border-radius:var(--r-ctl,10px);background:var(--surface-2)}
.me-goal div{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font-size:13.5px;line-height:1.4}
.me-goal dt{color:var(--muted);font-weight:500;white-space:nowrap}
.me-goal dd{margin:0;color:var(--ink);overflow-wrap:anywhere}
.me-goal dd b{font-weight:600}.me-goal .bad{color:var(--bad)}.me-goal .good{color:var(--good)}
.me-goal small{display:block;color:var(--muted);font-size:12px}
.me-pane{display:grid;gap:12px}
.me-ba{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;font-size:18px;font-variant-numeric:tabular-nums;min-height:24px}
.me-ba span{color:var(--muted)}.me-ba b{font-weight:600;color:var(--ink)}.me-ba i{font-style:normal;color:var(--faint,var(--muted))}
.me-pc{font-size:13px;font-weight:600;padding:2px 8px;border-radius:var(--r-pill,999px);background:var(--surface-3);color:var(--ink-2)}
.me-pc.big{background:var(--bad-bg);color:var(--bad)}
.me-holder{margin:0;font-size:13px;color:var(--muted);line-height:1.45}
.me-holder b{color:var(--ink);font-weight:600}
.me-lab{display:grid;gap:6px;font-size:13px;color:var(--muted)}
.me-amt{position:relative;display:flex;align-items:center}
.me-amt span{position:absolute;left:11px;color:var(--muted);font-size:15px;pointer-events:none}
.me-lab input,.me-lab textarea{font:inherit;font-size:16px;color:var(--ink);background:var(--surface);border:1px solid var(--line-strong,var(--line));border-radius:var(--r-ctl,10px);padding:9px 11px;width:100%;box-sizing:border-box}
.me-amt input{padding-left:24px;font-variant-numeric:tabular-nums}
.me-lab textarea{min-height:64px;resize:vertical}
.me-lab input:focus-visible,.me-lab textarea:focus-visible{outline:2px solid var(--focus);outline-offset:1px}
.me-w{margin:0;padding:10px 12px;border-radius:var(--r-ctl,10px);font-size:13.5px;line-height:1.45}
.me-w.bad{background:var(--bad-bg);color:var(--bad);font-weight:500}
.me-w.warn{background:var(--warn-bg);color:var(--ink)}
.me-w.note{background:var(--surface-2);color:var(--ink-2)}
.me-st{margin:0;color:var(--muted);font-size:12.5px;white-space:pre-line;overflow-wrap:anywhere;min-height:17px}
.me-st.ok{color:var(--good)}
.me-err{margin:0;color:var(--bad);font-size:13.5px;line-height:1.45}
.me-btns{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
.me-btns .btn{min-height:44px}
.me-btns .btn.me-red{background:var(--bad);border-color:var(--bad);color:#fff}
.me-foot{margin:0;color:var(--muted);font-size:12px}
.me-edit{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;margin-left:6px;border:1px solid transparent;border-radius:var(--r-ctl,8px);background:transparent;color:var(--muted);cursor:pointer;vertical-align:middle}
.me-edit svg{width:15px;height:15px}
.me-edit:hover{background:var(--surface-3);color:var(--ink);border-color:var(--line)}
.me-edit:focus-visible{outline:2px solid var(--focus);outline-offset:1px}
.me-nm{display:flex;align-items:flex-start;gap:2px;min-width:0}
.me-nm>.c-nm{flex:1 1 auto;min-width:0}
.me-acts{display:grid;gap:10px;padding:14px 0 4px;border-top:1px solid var(--line)}
.me-acts h3{margin:0;font-size:14px;font-weight:600}
.me-acts .row{display:flex;gap:8px;flex-wrap:wrap}
.me-acts .btn{min-height:40px}
.me-acts p{margin:0;color:var(--muted);font-size:12.5px}
@media (max-width:767px){
  .me-btns{display:grid;grid-template-columns:1fr}
  .me-btns .btn{width:100%;height:48px;justify-content:center}
  .me-edit{width:36px;height:36px}
  .me-acts .btn{flex:1;min-height:44px}
}`;
export const editStyles = () => addStyles('me-css', CSS);
const send = (name, body) => write(name, body);
/** A phone width (the kit's 768 line). */
export const isPhoneNow = () => typeof innerWidth !== 'undefined' && innerWidth < 768;
const LV = E.LEVEL_WORD;
/* a plain button whose disabled state and words change after it is drawn */
function btn(label, { primary = false, onclick, aria } = {}) {
  const b = h('button', { type: 'button', class: 'btn md ' + (primary ? 'primary' : 'secondary'), 'aria-label': aria || null }, label);
  if (onclick) b.addEventListener('click', onclick);
  return b;
}
/* over the ad detail (kit panel z 70) the sheet's host is lifted, as act.js does for the Suggestions panel */
function lifted(sh) { try { const host = sh.el.parentElement; if (host) host.style.zIndex = '76'; } catch {} return sh; }

/** May this person change rows on this brand? (owner and team; never a client, a viewer, See as client, hands off) */
export const mayEdit = brand => E.mayEdit(session(), brand);

/** The small Change button for a row's name cell. null for someone who may not write or a row with no object. */
export function editButton(row, brand, open) {
  editStyles();
  if (!row || !['campaign', 'adset', 'ad'].includes(row.level) || !mayEdit(brand)) return null;
  /* a phone's name column has no room for it (names fell to one letter a line): there a tap on a campaign or ad set
     row opens the sheet, and an ad's detail has the Change block (meta-view.js onRow) */
  if (isPhoneNow()) return null;
  const b = h('button', { type: 'button', class: 'me-edit', 'aria-label': 'Change ' + LV[row.level] + ': ' + (row.name || ''), title: 'Change: on or off, budget' }, ic('edit'));
  b.addEventListener('click', e => { e.stopPropagation(); open(row); });
  return b;
}

/* ---------- reads the sheet makes (GET only) ---------- */
/** Meta's live status, budgets and minimums for one campaign (GET /api/meta/live). Sample: the page's own rows. */
async function liveFor(brand, tree) {
  if (isSample()) return E.liveFromTree(tree.campaign);
  const j = await read('/api/meta/live?act=' + encodeURIComponent(brand.id) + '&campaign=' + encodeURIComponent(tree.campaign.id), { worker: 'ah', fresh: true, maxAge: 0 });
  if (!j || j.error) throw new Error((j && j.error) || 'Meta did not answer.');
  return j;
}
/** What the budget's holder spent today so far (Meta's spend as synced). Read fresh when the sheet opens.
    -> { spent, asOf, sample } or null when it did not load. */
async function todayFor(brand, holder, tree, win, model) {
  const level = holder.level, row = level === 'campaign' ? tree.campaign : tree.adset;
  /* sample: no today read; a stand in from the range, said as such */
  if (isSample()) return row && row.spend != null ? { spent: Math.round((+row.spend / Math.max(1, win.days || 7)) * 0.6), sample: true } : null;
  const t = await adsTable(brand, 'meta', windowFor(brand, { preset: 'today' }), { compare: 'none', model, fresh: true });
  if (!t || t.state === 'error') return null;
  let hit = null;
  const walk = list => (list || []).forEach(r => { if (r.level === level && String(r.id) === String(holder.id)) hit = r; walk(r.children); });
  walk(t.campaigns);
  return { spent: hit && hit.spend != null ? +hit.spend : 0, asOf: t.asOf || null };
}
/** The read time under today's spend ("Meta spend today, read 2:14 PM"), and a line when it is over 30 minutes old. */
export function todayReadText(asOf, tz, now = Date.now()) {
  const t = Date.parse(asOf || '');
  if (!isFinite(t)) return ' (Meta spend today; read time unknown.)';
  let clock; try { clock = new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz || undefined }); } catch { clock = new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  const mins = Math.round((now - t) / 60e3);
  return ` (Meta spend today, read ${clock}.${mins > 30 ? ` That read is ${mins} minutes old, so it has spent more since.` : ''})`;
}

/* ---------- the sheet ---------- */
export async function openEdit(o) {
  editStyles();
  const { brand, row } = o;
  if (!mayEdit(brand) || !row) return null;
  const cur = brand.currency || 'USD';
  const sample = isSample();
  const tree = E.treeOf(o.rows, row);
  const target = row.level === 'ad' ? tree.ad : row.level === 'adset' ? tree.adset : tree.campaign;
  if (!tree.campaign || !target) { toast('This row is not on the page any more. Read the page again.', { tone: 'bad' }); return null; }

  /* the parts that do not change */
  const goalBox = h('dl', { class: 'me-goal', 'aria-label': 'Goal read' });
  const lines = E.goalRead({ level: row.level, ...tree }, o.goal, o.goalCost, cur);
  goalBox.append(...lines.map(l => h('div', null, h('dt', null, l.label), h('dd', null, h('span', { class: l.tone === 'bad' ? 'bad' : l.tone === 'good' ? 'good' : '' }, l.text), h('small', null, l.name || '')))));
  if (!lines.length) goalBox.hidden = true;
  const status = h('p', { class: 'me-st', role: 'status' }, 'Reading Meta...');
  const err = h('p', { class: 'me-err', hidden: true, role: 'alert' });
  const warnBox = h('div', { class: 'me-pane' });
  const overBox = h('input', { type: 'text', maxlength: '200', placeholder: 'Why it should run again', 'aria-label': 'Why turn it back on' });
  const overWrap = h('label', { class: 'me-lab', hidden: true }, 'Why that no longer holds', overBox);
  const whyBox = h('textarea', { maxlength: '600', rows: '2', placeholder: 'For example: Raised the sale campaign; it is selling under the goal cost.', 'aria-label': 'Why, the line the client reads' });
  const whyWrap = h('label', { class: 'me-lab' }, 'Why (one line the client reads on their Updates page)', whyBox);
  const go = btn('Check first', { primary: true }); go.disabled = true;
  const pane = h('div', { class: 'me-pane' });
  const modeBox = h('div');
  const title = (row.level === 'ad' ? 'Change ad' : row.level === 'adset' ? 'Change ad set' : 'Change campaign');
  const sh = lifted(sheet({ title, sub: target.name || '', width: 480, body: h('div', { class: 'me' },
    h('div', { class: 'me-on' }, [tree.campaign && row.level !== 'campaign' ? tree.campaign.name : null, tree.adset && row.level === 'ad' ? tree.adset.name : null].filter(Boolean).join(' › ') || brand.name),
    goalBox, modeBox, pane, warnBox, overWrap, whyWrap, status, err,
    h('div', { class: 'me-btns' }, btn('Cancel', { onclick: () => sh.close() }), go),
    h('p', { class: 'me-foot' }, 'Written to Meta and logged in Changes as you. Undo for 24 hours.')) }));

  /* a double click on the pencil: its second click lands on the scrim; ignore the scrim for 300 ms */
  try { const scrim = sh.el.parentElement && sh.el.parentElement.querySelector('.scrim'); if (scrim) { scrim.style.pointerEvents = 'none'; setTimeout(() => { scrim.style.pointerEvents = ''; }, 300); } } catch {}

  /* the read: Meta's live state for this campaign (status, budgets, minimums) */
  let live = null;
  try { live = await liveFor(brand, tree); }
  catch (e) { live = E.liveFromTree(tree.campaign); live.failed = (e && e.message) || 'Meta did not answer.'; }
  const move = E.statusMove(row, live);
  const holder = E.holderOf(row, tree, live);
  const lifeNote = E.lifetimeNote(holder);
  const canBudget = !holder.none && holder.daily > 0 && !live.failed;

  let mode = o.start === 'budget' && canBudget ? 'budget' : 'status';
  /* today: the holder's spend today; todayState idle | loading | ok | failed */
  let plan = null, seq = 0, checking = false, writing = false, needOver = false, today = null, todayState = 'idle';
  const amountBox = h('input', { type: 'number', min: '1', step: '1', inputmode: 'decimal', 'aria-label': 'New daily budget' });
  /* the key of what the button sends: the amount, or the move and the turn-on reason, so an edit after the check
     needs a new check and the text sent is the text on screen */
  const keyOf = () => (mode === 'budget' ? 'budget:' + Math.round(+amountBox.value * 100) : 'status:' + move.kind + (needOver ? ':' + overBox.value.trim() : ''));
  const cutNow = () => mode === 'budget' && +amountBox.value > 0 && +amountBox.value < holder.daily;
  let planKey = null;

  const ready = () => {
    const why = whyBox.value.trim();
    const okPlan = plan && !plan.error && planKey === keyOf();
    const waitToday = cutNow() && todayState === 'loading';
    go.disabled = checking || writing || waitToday || !okPlan || why.length < 4 || (needOver && overBox.value.trim().length < 4);
    if (mode === 'status') go.textContent = writing ? 'Writing to Meta...' : move.verb + ' the ' + LV[row.level];
    else {
      const amt = +amountBox.value;
      const big = okPlan && plan.big;
      go.textContent = writing ? 'Writing to Meta...' : waitToday ? 'Reading today\u2019s spend...' : amt > 0 ? `Set ${E.money(amt, cur)} a day${big ? ', a big change' : ''}` : 'Set the budget';
      go.classList.toggle('me-red', !!big);
    }
  };
  whyBox.addEventListener('input', ready);
  overBox.addEventListener('input', () => {
    if (needOver && plan && !plan.error && planKey !== keyOf()) { status.className = 'me-st'; status.textContent = 'The reason changed: check again to send this one.'; }
    ready();
  });

  const showWarnings = () => {
    const ws = [];
    if (mode === 'status') ws.push(...E.warnings({ level: row.level, ...tree }, { action: move.kind }, o.goal, o.goalCost));
    else {
      const amt = +amountBox.value, from = holder.daily;
      const dir = amt > from ? 'up' : 'down';
      if (amt > 0 && amt !== from) {
        const ch = E.changeOf(from, amt);
        if (ch.big) ws.push({ tone: 'bad', text: E.bigText(ch.change) + ' The house line is 50% a step.' });
        ws.push(...E.warnings({ level: holder.level, ...tree }, { action: 'budget', dir }, o.goal, o.goalCost));
        const t = todayState === 'ok' && today && E.cutStopsToday(from, amt, today.spent, cur);
        if (t) ws.push({ tone: t.tone, text: t.text + (today.sample ? ' (Sample: a stand in for today\u2019s spend.)' : todayReadText(today.asOf, brand.tz)) });
        else if (dir === 'down' && todayState === 'loading') ws.push({ tone: 'note', text: 'Reading today\u2019s spend...' });
        else if (dir === 'down' && todayState === 'failed') ws.push({ tone: 'warn', text: 'Today\u2019s spend did not load. A daily budget under what it already spent today stops it until midnight.' });
        const m = E.minWarning(holder, amt, live, cur);
        if (m) ws.push({ tone: 'bad', text: m });
        const caps = E.buyerCaps(holder, amt, live, APP_NAME, cur);
        if (caps) ws.push({ tone: 'note', text: caps.text });
      }
    }
    warnBox.replaceChildren(...ws.map(w => h('p', { class: 'me-w ' + w.tone }, w.text)));
    warnBox.hidden = !ws.length;
  };

  /* a dry run of exactly what the button will send; the button stays off until it answers for this key */
  async function dryRun() {
    const my = ++seq, key = keyOf();
    checking = true; plan = null; err.hidden = true; ready();
    status.className = 'me-st'; status.textContent = 'Checking with Meta...';
    const body = mode === 'budget'
      ? E.budgetBody(brand.id, holder, +amountBox.value, whyBox.value)
      : E.statusBody(brand.id, row, move.kind, whyBox.value, needOver ? overBox.value.trim() : '');
    const r = await E.checkEdit(send, body, { sample });
    if (my !== seq) return;
    checking = false;
    if (r.need === 'over_pause') {
      needOver = true; overWrap.hidden = false;
      const hd = r.held || {};
      status.textContent = '';
      err.textContent = `${hd.by || 'Someone'} turned this off on ${hd.day || 'a recent day'}${hd.why ? ', because: ' + hd.why : ', with no reason given'}. Say why that no longer holds, then check again.`;
      err.hidden = false;
      if (!overWrap.querySelector('.btn')) overWrap.append(btn('Check again', { onclick: e => { e.preventDefault(); if (overBox.value.trim().length >= 4) dryRun(); else overBox.focus(); } }));
      plan = { error: 'need over_pause' }; ready(); return;
    }
    if (r.error) { status.textContent = ''; err.textContent = r.error; err.hidden = false; plan = r; ready(); return; }
    plan = r; planKey = key;
    status.className = 'me-st ok';
    status.textContent = 'Meta checked it.' + (r.dry && r.dry.detail ? ' ' + r.dry.detail.split('\n')[0] : '');
    ready();
  }

  function drawStatus() {
    const now = valueText('status', move.status, cur), next = valueText('status', move.to, cur);
    /* replaceChildren prints a null as the word "null": only real nodes go in */
    pane.replaceChildren(...[
      move.gone ? h('p', { class: 'me-w bad' }, 'This one is ' + now.toLowerCase() + ' in Meta. It cannot be turned on from here.') : null,
      h('div', { class: 'me-ba', 'aria-label': `Now ${now}, after ${next}` }, h('span', null, 'Now ' + now), h('i', null, ' to '), h('b', null, next)),
      row.level !== 'campaign' && move.kind === 'resume' ? h('p', { class: 'me-holder' }, 'If its ' + (row.level === 'ad' ? 'ad set or campaign' : 'campaign') + ' is off, it will not deliver until that is on too.') : null].filter(Boolean));
    showWarnings();
    if (!move.gone) dryRun(); else { status.textContent = ''; plan = null; ready(); }
  }
  let t0 = null;
  function drawBudget() {
    const from = holder.daily;
    const pc = h('span', { class: 'me-pc', hidden: true });
    const after = h('b');
    const ba = h('div', { class: 'me-ba' }, h('span', null, 'Now ' + E.money(from, cur) + ' a day'), h('i', null, ' to '), after, pc);
    const sync = () => {
      const amt = +amountBox.value;
      after.textContent = amt > 0 ? E.money(amt, cur) + ' a day' : '...';
      const ch = E.changeOf(from, amt);
      pc.hidden = !(amt > 0 && amt !== from); pc.textContent = ch.text; pc.classList.toggle('big', ch.big);
    };
    if (!amountBox.value) amountBox.value = String(from);
    const holderLine = h('p', { class: 'me-holder' }, holder.note ? holder.note + ' ' : '', h('b', null, (holder.level === 'campaign' ? 'Campaign' : 'Ad set') + ': ' + holder.name));
    pane.replaceChildren(holderLine, h('label', { class: 'me-lab' }, 'New daily budget', h('span', { class: 'me-amt' }, h('span', { 'aria-hidden': 'true' }, '$'), amountBox)), ba);
    sync();
    amountBox.oninput = () => {
      sync(); clearTimeout(t0); plan = null; checking = true; ready(); showWarnings();
      const amt = +amountBox.value;
      if (!(amt > 0) || amt === from) { checking = false; seq++; status.className = 'me-st'; status.textContent = amt === from ? 'Type a new amount.' : 'Type the new daily budget.'; ready(); return; }
      t0 = setTimeout(dryRun, 500);
    };
    if (todayState === 'idle') {
      todayState = 'loading';
      todayFor(brand, holder, tree, o.win, o.model).then(t => { today = t; todayState = t ? 'ok' : 'failed'; }, () => { today = null; todayState = 'failed'; })
        .then(() => { if (mode === 'budget') { showWarnings(); ready(); } });
    }
    showWarnings();
    const amt = +amountBox.value;
    if (amt > 0 && amt !== from) dryRun(); else { status.className = 'me-st'; status.textContent = 'Type the new daily budget.'; plan = null; ready(); }
    setTimeout(() => { try { amountBox.focus(); amountBox.select(); } catch {} }, 60);
  }
  const draw = () => { err.hidden = true; needOver = false; overWrap.hidden = true; mode === 'budget' ? drawBudget() : drawStatus(); };

  /* the two moves; Budget names who holds it, or says why there is none here */
  const budgetWord = row.level === 'ad' ? 'Budget (' + (holder.level === 'campaign' ? 'campaign' : 'ad set') + ')' : 'Daily budget';
  if (canBudget) modeBox.append(segmented([{ id: 'status', label: move.verb }, { id: 'budget', label: budgetWord }], mode, v => { mode = v; draw(); }, { label: 'What to change' }));
  else modeBox.append(h('p', { class: 'me-holder' }, live.failed ? 'Meta did not answer the budget read (' + live.failed + '), so only on or off is offered.' : lifeNote || holder.note || ''));
  draw();

  go.addEventListener('click', async () => {
    if (go.disabled || !plan || plan.error || planKey !== keyOf()) return;
    if (!mayEdit(brand)) { err.textContent = 'You can no longer make changes on this brand.'; err.hidden = false; return; }
    const why = whyBox.value.trim();
    writing = true; ready(); err.hidden = true;
    const capSets = (mode === 'budget' && (E.buyerCaps(holder, +amountBox.value, live, APP_NAME, cur) || {}).sets) || [];
    const r = await E.makeEdit(send, plan, why, { capSets });
    if (r.error) { writing = false; err.textContent = r.error; err.hidden = false; ready(); return; }
    sh.close();
    const ed = E.editsOf(plan.body, plan.dry);
    o.onDone && o.onDone(ed.after, r);
    if (r.warn) toast(r.warn, { tone: 'bad', ms: 8000 });
    else if (r.caps && r.caps.length) toast('Past buyers cap set to ' + E.money(r.caps[0].cap, cur) + ' a day on ' + r.caps.length + (r.caps.length === 1 ? ' set.' : ' sets.'), { ms: 6000 });
    doneToast(r.summary, r.writes.length ? () => undoWrites(brand.id, r.writes, ok => { if (ok) o.onUndo && o.onUndo(ed.before); }) : null);
  });
  return sh;
}

/** The ad detail's foot for someone who may write: Turn on or off, and the budget of its ad set or campaign. The row
    objects are the page's, so after a write the buttons read the new status. */
export function adEditActions(o) {
  editStyles();
  if (!mayEdit(o.brand)) return null;
  const box = h('section', { class: 'me-acts', 'aria-label': 'Change this ad' });
  const draw = () => {
    const tree = E.treeOf(o.rows, o.row);
    const ad = tree.ad || o.row;
    const on = String(ad.status || '').toUpperCase() === 'ACTIVE';
    const cbo = tree.campaign && +tree.campaign.budget > 0;
    const open = start => openEdit({ ...o, start, onDone: (e, r) => { o.onDone && o.onDone(e, r); draw(); }, onUndo: e => { o.onUndo && o.onUndo(e); draw(); } });
    box.replaceChildren(h('h3', null, 'Change'),
      h('div', { class: 'row' }, btn(on ? 'Turn off this ad' : 'Turn on this ad', { onclick: () => open('status') }), btn(cbo ? 'Campaign budget' : 'Ad set budget', { onclick: () => open('budget') })),
      h('p', null, 'A dry run with Meta first, then the write. Logged in Changes with Undo for 24 hours.'));
  };
  draw();
  return box;
}
