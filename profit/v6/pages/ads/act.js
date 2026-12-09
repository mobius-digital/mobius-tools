/* Yes, No and Undo on a Meta suggestion: the sheets (the UI half of v5 pages/meta/_write.js). The steps and bodies
   are act-model.js (checkMove, makeMove, recordYes, sayNoWrites, undoMoves), sent through write.js names:
   meta.check, meta.write, meta.undo, buyer.decision, buyer.state, buyer.disagree, buyer.decide.
     sayYes(call, onDone)    dry run first (Yes stays off while a check runs), the before and after, the budget box
                             (the suggestion's number, else the live budget plus 20%, checked again 500 ms after
                             typing), the 50% line ("Big change", a red button), the client line (required), the
                             turn-on guard, then the write, the decision and a toast with Undo for 12 seconds
     sayNo(call, onDone)     a reason of 4 characters or more, filed as a lesson
     undoWrites(act, ids, onDone)   undo now, newest first
     undoSheet({ act, write | writes, what, name }, onDone)   a confirm sheet, then the undo
     yesNo(call, onDone)     the Yes and No pair for a row
   onDone({ decision: 'yes' | 'no' | null, write_id, writes, summary, note }); null = undone. Nobody who may not
   write (a client, See as client, a viewer, a hands off brand) gets a sheet. */

import { h, sheet, toast, addStyles } from '../../kit.js';
import { write } from '../../write.js';
import { read, isSample } from '../../data.js';
import { session } from '../../session.js';
import * as M from './act-model.js';

const CSS = `
.mw{display:grid;gap:14px}
.mw-on{color:var(--muted);font-size:13.5px;overflow-wrap:anywhere}
.mw-does{margin:0;font-size:14px;font-weight:600;color:var(--ink)}
.mw-why{margin:0;font-size:14px;line-height:1.45;color:var(--ink-2)}
.mw-ba{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;font-size:17px;font-variant-numeric:tabular-nums;min-height:22px}
.mw-ba span{color:var(--muted)}.mw-ba b{font-weight:600}.mw-ba i{font-style:normal;color:var(--faint,var(--muted))}
.mw-detail{margin:0;color:var(--muted);font-size:12.5px;white-space:pre-line;overflow-wrap:anywhere}
.mw-big{margin:0;padding:10px 12px;border-radius:var(--r-ctl,10px);background:color-mix(in srgb,var(--bad) 12%,transparent);color:var(--bad);font-weight:600;font-size:13.5px}
.mw-err{margin:0;color:var(--bad);font-size:13.5px;line-height:1.45}
.mw-lab{display:grid;gap:6px;font-size:13px;color:var(--muted)}
.mw-lab input,.mw-lab textarea{font:inherit;font-size:15px;color:var(--ink);background:var(--surface,transparent);border:1px solid var(--line-strong,var(--line));border-radius:var(--r-ctl,10px);padding:9px 11px;width:100%;box-sizing:border-box}
.mw-lab textarea{min-height:72px;resize:vertical}
.mw-held{margin:0;padding:10px 12px;border-radius:var(--r-ctl,10px);background:var(--surface-2,transparent);font-size:13.5px;line-height:1.45}
.mw-btns{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}
.mw-btns .btn{min-height:44px}
.mw-btns .btn.danger,.mw-btns .btn.mw-red{background:var(--bad);border-color:var(--bad);color:#fff}
.mw-act{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.mw-act .btn{min-height:36px;min-width:64px;justify-content:center}
.mw-toast{display:inline-flex;align-items:center;gap:12px}
.mw-toast button{border:0;background:transparent;color:inherit;font:inherit;font-weight:700;text-decoration:underline;cursor:pointer;min-height:32px;padding:0 4px}
@media (max-width:767px){
  .mw-btns{display:grid;grid-template-columns:1fr}
  .mw-btns .btn{width:100%;height:48px;justify-content:center}
  .mw-act .btn{min-height:44px;flex:1}
}`;
const css = () => addStyles('mw-css', CSS);
const send = (name, body) => write(name, body);
const brandOf = call => (session().brands || []).find(b => b.id === (call.brandId || (call.raw || {}).act_id)) || null;
/** May this person write on this call's brand now? */
export const mayWrite = call => M.canWrite(session(), call ? brandOf(call) : null);
const brandById = id => (session().brands || []).find(b => b.id === id) || null;
const me = () => { const m = session().me || {}; return m.email || m.name || 'you'; };

/* why a Yes or No that was open is refused at the click: the real reason */
const whyNot = call => (!mayWrite(call) ? 'You can no longer make changes on this brand.' : M.expiredNow(call) ? 'This suggestion is past its window. Read the list again.' : 'This suggestion was already answered.');
/* a plain button whose disabled state can change after it is drawn (the kit button fixes it at creation) */
function btn(label, { primary = false, onclick, aria } = {}) {
  const b = h('button', { type: 'button', class: 'btn md ' + (primary ? 'primary' : 'secondary'), 'aria-label': aria || null }, label);
  if (onclick) b.addEventListener('click', onclick);
  return b;
}
/* a sheet over the Suggestions panel (kit panel z 70, a sheet z 50): lift this one sheet's host above it */
function lifted(sh) { try { const host = sh.el.parentElement; if (host) host.style.zIndex = '76'; } catch {} return sh; }

/** The toast after a change: the summary and, for 12 seconds, Undo (v5 doneToast). */
export function doneToast(text, undo) {
  css();
  const box = h('span', { class: 'mw-toast' }, h('span', null, text));
  const t = toast(box, { ms: undo ? 12000 : 3200 });
  if (undo) box.append(h('button', { type: 'button', onclick: () => { t.close(); undo(); } }, 'Undo'));
  return t;
}

/** Undo one or more writes (newest first). onDone(true) when every one came back. */
export async function undoWrites(act, writes, onDone) {
  if (!M.canWrite(session(), brandById(act))) return false;
  toast('Undoing...', { ms: 1500 });
  const r = await M.undoMoves(send, act, writes);
  if (r.changed.length) {
    /* some came back: say which now, before the ask (onDone(false, { undone }); a Yes comes off only when all are) */
    if (r.undone.length) onDone && onDone(false, { undone: r.undone });
    /* changed again since: nothing written for those; ask before putting the old value back over a later change */
    const box = h('span', { class: 'mw-toast' }, h('span', null, r.fails.join(' ')));
    const t = toast(box, { tone: 'bad', ms: 12000 });
    box.append(h('button', { type: 'button', onclick: async () => {
      t.close();
      const f = await M.undoMoves(send, act, r.changed, { force: true });
      toast(f.ok ? M.undoneText(writes) : 'Could not undo: ' + f.fails.join(' '), { tone: f.ok ? 'good' : 'bad', ms: f.ok ? 3200 : 7000 });
      onDone && onDone(f.ok);
    } }, 'Undo anyway'));
    return false;
  }
  toast(r.ok ? M.undoneText(writes) : 'Could not undo: ' + r.fails.join(' '), { tone: r.ok ? 'good' : 'bad', ms: r.ok ? 3200 : 7000 });
  onDone && onDone(r.ok);
  return r.ok;
}
/** Undo from a Changes row or a decided suggestion: a confirm sheet first, then the undo. */
export function undoSheet({ act, write: one, writes, what, name }, onDone) {
  css();
  const ids = (writes && writes.length ? writes : [one]).filter(Boolean);
  if (!ids.length || !M.canWrite(session(), brandById(act))) return null;
  const err = h('p', { class: 'mw-err', hidden: true });
  const yes = btn('Yes, undo it', { primary: true });
  const sh = lifted(sheet({ title: 'Undo this change?', body: h('div', { class: 'mw' },
    h('p', { class: 'mw-why' }, what || 'This change'),
    name ? h('div', { class: 'mw-on' }, name) : null,
    h('p', { class: 'mw-detail' }, M.platformOfWrite(ids[0]) + ' gets back exactly the value from before this change. If someone changed it again since, nothing is written and you are asked first: Undo anyway overwrites that later change. Undo works for 24 hours after the change.'),
    err,
    h('div', { class: 'mw-btns' }, btn('Cancel', { onclick: () => sh.close() }), yes)) }));
  let left = ids, force = false;
  yes.addEventListener('click', async () => {
    yes.disabled = true; yes.textContent = 'Undoing...'; err.hidden = true;
    const r = await M.undoMoves(send, act, left, { force });
    if (r.ok) { sh.close(); toast(M.undoneText(ids), { tone: 'good' }); onDone && onDone(true); return; }
    err.textContent = r.fails.join(' '); err.hidden = false; yes.disabled = false;
    /* some came back: the page hears which at once (onDone(false, { undone })), not only after Undo anyway */
    if (r.undone.length) onDone && onDone(false, { undone: r.undone });
    /* only the ones changed again since are asked again, with force */
    if (r.changed.length && !force) { left = r.changed; force = true; yes.textContent = 'Undo anyway'; }
    else yes.textContent = 'Yes, undo it';
  });
  return sh;
}

/* ---------- YES ---------- */
export async function sayYes(call, onDone) {
  css();
  if (!mayWrite(call) || !M.decidable(call)) return null;
  const c = M.actRow(call);
  if (!M.hasMove(c)) return recordOnly(c, onDone);
  const sample = isSample();
  const noCut = M.prospecting(call);
  const cur = c.currency || 'USD';
  /* what Yes does, from the same body the write sends; the pause after a minimum is its own second line */
  const doesLine = h('p', { class: 'mw-does' }, M.moveText(c, c.do === 'budget' ? M.startAmount(c, null) : undefined, cur));
  const thenLine = c.then === 'pause' ? h('p', { class: 'mw-held' }, 'Then, as a second write: the ad set is turned off (On to Off). Undo puts both back.') : null;
  const status = h('p', { class: 'mw-detail', role: 'status' }, 'Checking with Meta...');
  const ba = h('div', { class: 'mw-ba' }), detail = h('p', { class: 'mw-detail' }), bigLine = h('p', { class: 'mw-big', hidden: true });
  const err = h('p', { class: 'mw-err', hidden: true, role: 'alert' });
  const amountBox = h('input', { type: 'number', min: '1', step: '1', inputmode: 'decimal', 'aria-label': 'New daily budget' });
  const amountWrap = h('label', { class: 'mw-lab', hidden: true }, 'New budget', amountBox);
  const heldLine = h('p', { class: 'mw-held', hidden: true });
  const overBox = h('input', { type: 'text', maxlength: '200', placeholder: 'Why it should run again', 'aria-label': 'Why turn it back on' });
  const overWrap = h('label', { class: 'mw-lab', hidden: true }, 'Why it should run again', overBox);
  const whyBox = h('textarea', { maxlength: '600', rows: '2', 'aria-label': 'What the client will read' });
  const whyWrap = h('label', { class: 'mw-lab' }, 'What the client will read', whyBox);
  const yes = btn('Yes, make the change', { primary: true });
  yes.disabled = true;
  const sh = lifted(sheet({ title: (c.action || 'Make this change') + '?', body: h('div', { class: 'mw' },
    h('div', { class: 'mw-on' }, [c.brand, c.name].filter(Boolean).join(', ')),
    c.why ? h('p', { class: 'mw-why' }, c.why) : null,
    doesLine, amountWrap, ba, status, bigLine, thenLine, detail, heldLine, overWrap, whyWrap, err,
    h('p', { class: 'mw-detail' }, 'Written to Meta and logged in Changes. Undo for 24 hours.'),
    h('div', { class: 'mw-btns' }, btn('Cancel', { onclick: () => sh.close() }), yes)) }));

  let plan = null, from = null, seq = 0, needOver = false, checking = false, writing = false;
  const showPlan = () => {
    const step = (plan && plan.dry && plan.dry.step) || [];
    ba.replaceChildren(...step.flatMap((s, i) => [i ? h('i', null, ', ') : null, h('span', null, M.valueText(s.field, s.from, cur)), h('i', null, ' to '), h('b', null, M.valueText(s.field, s.to, cur))]).filter(Boolean));
    detail.textContent = plan && plan.dry && plan.dry.detail ? plan.dry.detail : '';
    const big = !!(plan && plan.big);
    if (big) bigLine.textContent = M.bigText(plan.change);
    bigLine.hidden = !big;
    yes.textContent = big ? 'Yes, make this big change' : 'Yes, make the change';
    yes.classList.toggle('mw-red', big);
    yes.classList.toggle('danger', big);
  };
  const ready = () => { yes.disabled = checking || writing || !(plan && !plan.error) || !whyBox.value.trim() || (needOver && overBox.value.trim().length < 4); };
  whyBox.addEventListener('input', () => { whyBox.dataset.typed = '1'; ready(); });
  overBox.addEventListener('input', ready);

  /* while a check runs (or a new amount waits to be checked) Yes stays off, so a stale plan is never written */
  async function dryRun() {
    checking = true; const my = seq + 1;
    try { await check(); } finally { if (seq === my) { checking = false; ready(); } }
  }
  async function check() {
    const my = ++seq;
    err.hidden = true; status.hidden = false; status.textContent = 'Checking with Meta...'; yes.disabled = true;
    let amount;
    if (c.do === 'budget') { amount = Math.round(+amountBox.value); if (!(amount > 0)) { status.textContent = 'Type the new amount.'; plan = null; return; } }
    const over = needOver ? overBox.value.trim() : '';
    doesLine.textContent = M.moveText(c, amount, cur);
    const r = await M.checkMove(send, c, { amount, over, sample, noCut });
    if (my !== seq) return;
    status.hidden = true;
    if (r.need === 'over_pause') {
      needOver = true; overWrap.hidden = false;
      const hd = r.held;
      heldLine.textContent = `${hd.by || 'Someone'} turned this off on ${hd.day || 'a recent day'}${hd.why ? ', because: ' + hd.why : ', with no reason given'}. Say why it should run again, then check again.`;
      heldLine.hidden = false;
      plan = { error: 'need over_pause' };
      if (!overWrap.querySelector('.btn')) overWrap.append(btn('Check again', { onclick: e => { e.preventDefault(); if (overBox.value.trim().length >= 4) dryRun(); else overBox.focus(); } }));
      return;
    }
    if (r.error) { plan = r; err.textContent = r.error; err.hidden = false; ba.replaceChildren(); bigLine.hidden = true; return; }
    plan = r;
    if (r.from != null) from = r.from;
    if (!whyBox.dataset.typed) whyBox.value = M.clientLine(c, amount, from);
    showPlan(); ready();
  }

  /* a budget: the suggestion's own number, else the live budget plus 20%. The box stays editable. */
  if (c.do === 'budget') {
    let start = M.startAmount(c, null);
    if (!start && c.dir !== 'down') {
      if (sample) start = Math.round((c.budget || 20) * 1.2);
      else {
        try {
          const live = await read('/api/meta/live?act=' + encodeURIComponent(c.act_id), { worker: 'ah', fresh: true, maxAge: 0 });
          const lb = M.liveBudget(c, live);
          if (lb.error) throw new Error(lb.error);
          from = lb.from; start = M.startAmount(c, lb.from);
        } catch (e) { status.hidden = true; err.textContent = (e && e.message) || 'Meta did not answer.'; err.hidden = false; return sh; }
      }
    }
    amountBox.value = start ? String(start) : ''; amountWrap.hidden = false;
    let t = null;
    amountBox.addEventListener('input', () => { clearTimeout(t); checking = true; plan = null; yes.disabled = true; t = setTimeout(dryRun, 500); });
  }
  await dryRun();

  yes.addEventListener('click', async () => {
    if (!plan || plan.error || checking || writing) return;
    /* the suggestion may have passed its window while the sheet was open */
    if (!M.decidable(call) || !mayWrite(call)) { err.textContent = whyNot(call); err.hidden = false; yes.disabled = true; return; }
    const why = whyBox.value.trim();
    if (!why) { err.textContent = 'Write the line the client will read.'; err.hidden = false; return; }
    writing = true; yes.disabled = true; const was = yes.textContent; yes.textContent = 'Writing to Meta...'; err.hidden = true;
    const r = await M.makeMove(send, c, plan, why);
    if (r.error) { writing = false; err.textContent = r.error; err.hidden = false; yes.textContent = was; ready(); return; }
    sh.close();
    if (r.warn) toast(r.warn, { tone: 'bad', ms: 8000 });
    doneToast(r.summary, r.writes.length ? () => undoWrites(c.act_id, r.writes, async ok => {
      if (!ok) return;
      const cl = await M.clearDecision(send, c);
      if (cl.error) { toast(cl.error, { tone: 'bad', ms: 8000 }); return; }
      onDone && onDone({ decision: null });
    }) : null);
    onDone && onDone({ decision: 'yes', write_id: r.writeId, writes: r.writes, summary: r.summary, by: me(), amount: c.do === 'budget' ? Math.round(+amountBox.value) || null : null });
  });
  return sh;
}

/** One tap Yes (Morning report, Cole 2026-12-08). Same steps as the sheet, with no sheet: the budget is the call's own
    number (else the live budget plus 20%), the dry run, the write with the client line made from the call's reason
    (M.autoClientLine; changed after on the row), the decision, and a toast with Undo. The sheet opens instead only when
    a person has to decide something the call cannot: a change over 50% (the red "Big change" line), one Meta wants a
    reason for (turned off by hand before), a budget with no number, or a check that failed (its words in the sheet).
    -> { ok, write_id, writes, client_why } | { sheet: true, why } | { error } */
export async function quickYes(call, onDone) {
  css();
  if (!mayWrite(call) || !M.decidable(call)) return { error: whyNot(call) };
  const c = M.actRow(call);
  if (!M.hasMove(c)) { await recordOnly(c, onDone); return { ok: true }; }
  const sample = isSample();
  const toSheet = why => { sayYes(call, onDone); return { sheet: true, why }; };
  let amount, from = null;
  if (c.do === 'budget') {
    amount = M.startAmount(c, null);
    if (!amount && c.dir !== 'down') {
      if (sample) amount = Math.round((c.budget || 20) * 1.2);
      else {
        try {
          const live = await read('/api/meta/live?act=' + encodeURIComponent(c.act_id), { worker: 'ah', fresh: true, maxAge: 0 });
          const lb = M.liveBudget(c, live);
          if (lb.error) throw new Error(lb.error);
          from = lb.from; amount = M.startAmount(c, lb.from);
        } catch (e) { return toSheet((e && e.message) || 'Meta did not answer.'); }
      }
    }
    if (!(amount > 0)) return toSheet('This call needs a budget number.');
  }
  const plan = await M.checkMove(send, c, { amount, over: '', sample, noCut: M.prospecting(call) });
  if (plan.need === 'over_pause') return toSheet('Someone turned this off by hand. Say why it should run again.');
  if (plan.error) return toSheet(plan.error);
  if (plan.big) return toSheet(M.bigText(plan.change));
  if (plan.from != null) from = plan.from;
  if (!M.decidable(call) || !mayWrite(call)) return { error: whyNot(call) };
  const why = M.autoClientLine(c, amount, from);
  const r = await M.makeMove(send, c, plan, why);
  if (r.error) return { error: r.error };
  if (r.warn) toast(r.warn, { tone: 'bad', ms: 8000 });
  doneToast(r.summary, r.writes.length ? () => undoWrites(c.act_id, r.writes, async ok => {
    if (!ok) return;
    const cl = await M.clearDecision(send, c);
    if (cl.error) { toast(cl.error, { tone: 'bad', ms: 8000 }); return; }
    onDone && onDone({ decision: null });
  }) : null);
  const out = { decision: 'yes', write_id: r.writeId, writes: r.writes, summary: r.summary, by: me(), amount: c.do === 'budget' ? amount : null, client_why: why };
  onDone && onDone(out);
  return { ok: true, ...out };
}

/** A call with no Meta move: Yes only records the decision. */
async function recordOnly(c, onDone) {
  const r = await M.recordYes(send, c);
  if (r.error) { toast('Could not save it: ' + r.error, { tone: 'bad', ms: 7000 }); return null; }
  toast('Saved as yes. Nothing changes in Meta from this one.', { tone: 'good' });
  onDone && onDone({ decision: 'yes', by: me() });
  return null;
}

/* ---------- NO ---------- */
export function sayNo(call, onDone) {
  css();
  if (!mayWrite(call) || !M.decidable(call)) return null;
  const c = M.actRow(call);
  const box = h('input', { type: 'text', maxlength: '300', placeholder: 'In a few words', 'aria-label': 'Why not' });
  const err = h('p', { class: 'mw-err', hidden: true, role: 'alert' });
  const go = btn('Say no', { primary: true });
  go.disabled = true;
  const sh = lifted(sheet({ title: 'Why not?', body: h('div', { class: 'mw' },
    h('div', { class: 'mw-on' }, [c.action, c.name].filter(Boolean).join(', ')),
    h('label', { class: 'mw-lab' }, 'Why', box),
    h('p', { class: 'mw-detail' }, 'Nothing changes in Meta. Your reason is kept as a lesson for this brand’s suggestions.'),
    err,
    h('div', { class: 'mw-btns' }, btn('Cancel', { onclick: () => sh.close() }), go)) }));
  box.addEventListener('input', () => { go.disabled = box.value.trim().length < 4; });
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && !go.disabled) go.click(); });
  setTimeout(() => box.focus(), 50);
  go.addEventListener('click', async () => {
    const why = box.value.trim();
    if (why.length < 4) return;
    if (!M.decidable(call) || !mayWrite(call)) { err.textContent = whyNot(call); err.hidden = false; return; }
    go.disabled = true; go.textContent = 'Saving...'; err.hidden = true;
    const r = await M.sayNoWrites(send, c, why);
    if (r.error) { err.textContent = r.error; err.hidden = false; go.disabled = false; go.textContent = 'Say no'; return; }
    sh.close();
    toast((r.answer ? 'Saved. ' + r.answer : 'Saved as no.') + (r.warn ? ' ' + r.warn : ''), { tone: r.warn ? 'bad' : undefined, ms: r.answer || r.warn ? 9000 : 3000 });
    onDone && onDone({ decision: 'no', note: why, by: me() });
  });
  return sh;
}

/** The Yes and No pair for a row; null for someone who may not write or a row that is not open. */
export function yesNo(call, onDone) {
  css();
  if (!mayWrite(call) || !M.decidable(call)) return null;
  const label = (call.raw && call.raw.action) || call.label || '';
  return h('div', { class: 'mw-act' },
    btn('Yes', { primary: true, aria: 'Yes: ' + label, onclick: () => sayYes(call, onDone) }),
    btn('No', { aria: 'No: ' + label, onclick: () => sayNo(call, onDone) }));
}
