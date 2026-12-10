/* Tests (Hiro game plan step 8, 2026-12-10): the one test card, used by Email / SMS > Tests and Creative > Tests (and
   later landing pages). v7 kit parts only; DESIGN.md 5n.
     testCard(o)        one test: its name, where it runs, dates and status (Running, Ready to read, Read); the question
                        it answers as the plain sentence under the title; the verdict in plain words with why; the
                        versions side by side, every number shaded by its rank in the test, a trophy on the winner; what
                        the team learned (once read); a Details fold with the facts and, for the team, Name / Edit,
                        Mark read and Stop tracking.
     winnerBy(o)        "Highlight winners by": the measure every card on the page is called on (a select7).
     statusChips(o)     All / Running / Ready to read / Read, with counts.
     nameSheet(o)       the team's sheet to name a test (pick where it runs, the question, the read day).
     readSheet(o)       the team's sheet to mark a test read with a one line takeaway.
   Color keeps its jobs: rank shading is neutral ink, Ready to read is the one ember chip (it asks for an action),
   Running and Read are quiet. Never color alone: each status has its icon and words. */

import { h, ic } from '../../kit/v7-dom.js';
import { card, table7, select7, chip, btn, sheet7, toast7 } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { APP_NAME } from '../../config.js';
import { rankShade } from '../creative/all/model.js';
import { addDay, md, daysFrom } from './verdict.js';

const ST_ICON = { running: 'clock', ready: 'flame', over: 'check', read: 'check' };
let UID = 0;
const uid = p => 'tc-' + p + '-' + ++UID;
export const shade = (text, level) => h('span', { class: 'cx-sh s' + (level || 0) }, text);

/** One test card.
    o: { key, title, where, mark (node), dates, question, status ({ id, words, line }), call (the engine's answer),
         versions ([{ key, name, ... }]), nameCell(v) -> node, cols ([{ key, label, fmt(v, row), lower, keep, drop }]),
         metric (the column the winner is called on), details ([lines]), takeaway, notes ([nodes]), actions ([nodes]),
         onRow(row), unit ('version' | 'ad') } */
export function testCard(o) {
  tcStyles();
  const st = o.status || { id: 'running', words: 'Running', line: '' };
  const call = o.call || { state: 'early', why: '' };
  const c = card({ cls: 'tc tc-' + st.id });
  c.setAttribute('aria-label', 'Test: ' + o.title);
  c.dataset.test = o.key || '';
  c.append(h('div', { class: 'tc-h' },
    o.mark ? h('span', { class: 'tc-m', 'aria-hidden': 'true' }, o.mark) : null,
    h('div', { class: 'tc-t' }, h('h3', null, o.title), h('small', null, [o.where, o.dates].filter(Boolean).join(', '))),
    h('span', { class: 'tc-st ' + st.id }, ic(ST_ICON[st.id] || 'clock'), st.words)));
  c.append(h('p', { class: 'tc-q' }, o.question || 'No question written yet.'));
  if (st.line) c.append(h('p', { class: 'tc-line' }, st.line));
  const verdict = call.state === 'winner' ? h('p', { class: 'tc-v win' }, ic('trophy'), h('span', null, h('b', null, 'Winner. '), call.why))
    : call.state === 'leading' ? h('p', { class: 'tc-v' }, ic('info'), h('span', null, h('b', null, 'Leading, not sure yet. '), call.why))
    : h('p', { class: 'tc-v' }, ic('info'), h('span', null, h('b', null, 'Too early to call. '), call.why));
  c.append(verdict);
  if (o.takeaway) c.append(h('div', { class: 'tc-take' }, h('b', null, 'What we learned'), h('p', null, o.takeaway)));
  c.append(versionsTable(o, call));
  for (const n of o.notes || []) if (n) c.append(n);
  const lines = (o.details || []).filter(Boolean);
  if (lines.length || (o.actions && o.actions.length)) {
    const more = h('details', { class: 'tc-more' }, h('summary', null, 'Details'),
      lines.length ? h('ul', null, lines.map(l => h('li', null, l))) : null,
      o.actions && o.actions.length ? h('div', { class: 'tc-acts' }, ...o.actions) : null);
    more.dataset.fk = 'more:' + (o.key || '');
    c.append(more);
  }
  return c;
}

/* the versions side by side: each number shaded by its rank inside this test (cost per sale: the lowest is darkest),
   the measure the winner is called on kept on a phone, a trophy on the winner and a quiet tag on a leader */
function versionsTable(o, call) {
  const vs = o.versions || [];
  const shades = new Map((o.cols || []).filter(c => c.shade !== false).map(c => [c.key, rankShade(vs, c.key, { lowBetter: !!c.lower })]));
  const first = {
    key: 'name', label: o.unit === 'ad' ? 'Ad' : 'Version', sort: false, title: r => r.name,
    fmt: (v, r) => {
      const n = o.nameCell ? o.nameCell(r) : h('span', { class: 'tc-n' }, h('b', null, r.name));
      const tag = call.winner === r.key ? h('span', { class: 'tc-win' }, ic('trophy'), 'Winner') : call.state === 'leading' && call.leader === r.key ? h('span', { class: 'tc-lead' }, 'Leading') : null;
      if (tag) { const at = n.querySelector && n.querySelector('.cx-ad-n, b'); at ? at.after(tag) : n.append(tag); }
      return n;
    },
  };
  const cols = (o.cols || []).map(c => ({ ...c, num: true, sort: false, keep: c.key === o.metric || c.keep, drop: c.key === o.metric ? false : c.drop,
    cls: c.key === o.metric ? 'tc-hi' : null,
    fmt: (v, r) => { const t = c.fmt ? c.fmt(v, r) : v; return t == null || typeof t === 'object' ? t : c.shade === false ? t : shade(t, shades.get(c.key).get(r.key)); } }));
  return table7({ caption: 'Versions of ' + o.title, rows: vs, sortKey: null, onRow: o.onRow || null, cols: [first, ...cols] });
}

/** After a save redraws the page, put the keyboard back on the button that opened the sheet (its details opened). */
export function refocus(box, fk) {
  if (!box || !fk) return;
  /* the test may be gone (stopped tracking): then the page's Name a test button, else the heading */
  const n = [...box.querySelectorAll('[data-fk]')].find(x => x.dataset.fk === fk)
    || document.querySelector('[data-fk="name-test"]') || document.querySelector('main h1');
  if (!n) return;
  if (n.tagName === 'H1' && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '-1');
  const d = n.closest('details'); if (d) d.open = true;
  n.focus({ preventScroll: false });
}
/** A team button with a focus key. */
export const teamBtn = (label, icon, fk, onClick) => { const b = btn(label, { icon, onClick }); b.dataset.fk = fk; return b; };

/** "Highlight winners by": metrics [{ id, label }]. -> the control's element (data-fk winner-by, so focus survives a redraw). */
export function winnerBy({ metrics = [], value, onChange }) {
  const pick = select7({ value, label: 'Highlight winners by', options: metrics.map(m => ({ value: m.id, label: 'Highlight winners by: ' + m.label })), onChange });
  const el = pick.el || pick;
  el.dataset.fk = 'winner-by';
  return el;
}

export const STATUS_CHIPS = [{ id: 'all', label: 'All' }, { id: 'running', label: 'Running' }, { id: 'ready', label: 'Ready to read' }, { id: 'over', label: 'Over', only: true }, { id: 'read', label: 'Read' }];
/** All / Running / Ready to read / (Over, only when a test is over) / Read with counts; one pick at a time (aria-pressed
    on the one that is on). */
export function statusChips({ counts = {}, value = 'all', onPick }) {
  tcStyles();
  return h('div', { class: 'cx-chips tc-chips', role: 'group', 'aria-label': 'Status' }, STATUS_CHIPS.filter(s => !s.only || counts[s.id] || s.id === value).map(s => {
    const b = chip(s.label, { on: s.id === value, count: counts[s.id] || 0, onClick: () => onPick(s.id), aria: s.label + ', ' + (counts[s.id] || 0) });
    b.dataset.fk = 'st:' + s.id;
    b.setAttribute('aria-pressed', String(s.id === value));
    return b;
  }));
}

/** The shaded key over a list of cards. */
export const shadeKey = unit => h('div', { class: 'cx-key tc-key', 'aria-hidden': 'true' }, 'Shade:', h('i', { class: 's1' }), 'worse', h('i', { class: 's4' }), 'better, within each test', h('span', { class: 'tc-key-t' }, ic('trophy'), 'the winner once the gap is not chance'));

/* ---------- the team's sheets ---------- */
/* a labeled field: the label names the control (for/id on an input, aria-labelledby on a pick list button) */
const field = (label, control, hint) => {
  const lid = uid('l'), target = control && control.matches && control.matches('input, textarea, select, button, [role=combobox]') ? control : control && control.querySelector ? control.querySelector('input, textarea, select, button') : null;
  const lab = h('label', { id: lid }, label);
  if (target) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) { if (!target.id) target.id = uid('f'); lab.setAttribute('for', target.id); }
    else target.setAttribute('aria-labelledby', lid + (target.id ? ' ' + target.id : ''));
  }
  return h('div', { class: 'l7-field' }, lab, control, hint ? h('small', { class: 'l7-hint' }, hint) : null);
};
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dayLabel = (d, today) => { const n = daysFrom(today, d); return DOW[new Date(d + 'T12:00:00Z').getUTCDay()] + ', ' + md(d) + (n === 0 ? ' (today)' : n === 1 ? ' (tomorrow)' : n > 1 ? ' (in ' + n + ' days)' : n === -1 ? ' (yesterday)' : ' (' + -n + ' days ago)'); };
/** The read day choices: no day, then the next 30 days (and the test's own day when it has passed). */
export function readDayOptions(today, current = null) {
  const out = [{ value: '', label: 'No read day yet' }];
  if (current && current < addDay(today, 1)) out.push({ value: current, label: dayLabel(current, today) });
  for (let i = 1; i <= 30; i++) { const d = addDay(today, i); out.push({ value: d, label: dayLabel(d, today) }); }
  return out;
}

/* a sheet's save: the button says Saving, an error stays on the sheet in words (role alert), success closes it */
function saver(button, err, run, done, words, busy = 'Saving') {
  return async () => {
    if (button.disabled || button.getAttribute('aria-busy') === 'true') return;
    err.textContent = '';
    button.setAttribute('aria-busy', 'true');
    const label = button.querySelector('span');
    const was = label ? label.textContent : '';
    button.disabled = true; if (label) label.textContent = busy;
    try { const r = await run(); done(r); if (words) toast7({ text: words }); }
    catch (e) { err.textContent = (e && e.message) || 'That did not save. Try again.'; }
    finally { button.disabled = false; button.removeAttribute('aria-busy'); if (label) label.textContent = was; }
  };
}

/** Name a test, or edit its question and read day.
    o: { title, targets ([{ key, label, note }]) to pick from, or fixed ({ key, label }) when the test is known;
         question, readOn, today, onSave({ key, question, read_on }) -> promise, onRemove() -> promise (an existing
         named test), onDone() } */
export function nameSheet(o) {
  tcStyles();
  const err = h('p', { class: 'tc-err', role: 'alert' });
  let key = o.fixed ? o.fixed.key : (o.targets[0] || {}).key, readOn = o.readOn || (o.readOn === null ? '' : addDay(o.today, 7));
  const where = o.fixed ? h('p', { class: 'tc-fixed' }, o.fixed.label)
    : (() => { const s = select7({ value: key, label: 'Where the test runs', options: o.targets.map(t => ({ value: t.key, label: t.label, note: t.note })), onChange: v => { key = v; } }); return s.el || s; })();
  const hintId = uid('h');
  const q = h('input', { class: 'l7-in', type: 'text', maxlength: '240', value: o.question || '', placeholder: 'Does a question hook sell more than a claim hook?', 'aria-describedby': hintId });
  const day = select7({ value: readOn, label: 'Read day', options: readDayOptions(o.today, o.readOn), onChange: v => { readOn = v; } });
  const save = btn(o.fixed && o.question ? 'Save' : 'Name this test', { kind: 'yes' });
  const body = h('div', { class: 'tc-form' },
    h('p', { class: 'tc-form-l' }, 'This is saved in ' + APP_NAME + ' only. Nothing changes in the ad account or in Klaviyo.'),
    field('Where it runs', where),
    field('The question it answers', q, h('span', { id: hintId }, 'One plain question. Clients see it on the card.')),
    field('Read day', day.el || day, 'The card says Ready to read on this day, once the test is past its wait.'),
    err, h('div', { class: 'tc-form-a' }, save, o.onRemove ? stopBtn() : null));
  /* Stop tracking asks once (the button turns into Yes, stop tracking / Keep it), then shows Removing on the real button */
  function stopBtn() {
    const box = h('div', { class: 'tc-stop' });
    const ask = btn('Stop tracking', { kind: 'quiet', onClick: () => {
      const yes = btn('Yes, stop tracking', { kind: 'quiet' });
      const keep = btn('Keep it', { kind: 'quiet', onClick: () => { box.replaceChildren(ask); ask.focus(); } });
      yes.addEventListener('click', saver(yes, err, () => o.onRemove(), () => { sh.close(); o.onDone && o.onDone(); }, 'Stopped tracking the test', 'Removing'));
      box.replaceChildren(h('p', { class: 'tc-form-l' }, 'Stop tracking this test? Its question and what we learned are removed. Nothing changes in the ad account.'), h('div', { class: 'tc-form-a' }, yes, keep));
      yes.focus();
    } });
    box.append(ask);
    return box;
  }
  q.addEventListener('blur', () => { if (!q.value.trim()) err.textContent = 'Write the question this test answers.'; });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save.click(); } });
  q.addEventListener('input', () => { if (q.value.trim() && /question/.test(err.textContent)) err.textContent = ''; });
  save.addEventListener('click', () => {
    if (!key) { err.textContent = 'Pick where the test runs.'; return; }
    if (!q.value.trim()) { err.textContent = 'Write the question this test answers.'; q.focus(); return; }
    saver(save, err, () => o.onSave({ key, question: q.value.trim(), read_on: readOn || null }), () => { sh.close(); o.onDone && o.onDone(); }, o.question ? 'Test saved' : 'Test named')();
  });
  const sh = sheet7({ title: o.title || 'Name a test', body });
  setTimeout(() => (o.fixed ? q : where).focus && (o.fixed ? q : where).focus({ preventScroll: true }), 60);
  return sh;
}

/** Stop tracking a named test, from a card where the test is not found: one question, then Removing on the button.
    o: { title, onRemove() -> promise, onDone() } */
export function removeSheet(o) {
  tcStyles();
  const err = h('p', { class: 'tc-err', role: 'alert' });
  const yes = btn('Yes, stop tracking', { kind: 'yes' });
  const keep = btn('Keep it', { kind: 'quiet', onClick: () => sh.close() });
  const body = h('div', { class: 'tc-form' },
    h('p', { class: 'tc-form-l' }, 'Its question and what we learned are removed. Nothing changes in the ad account.'), err, h('div', { class: 'tc-form-a' }, yes, keep));
  yes.addEventListener('click', saver(yes, err, () => o.onRemove(), () => { sh.close(); o.onDone && o.onDone(); }, 'Stopped tracking the test', 'Removing'));
  const sh = sheet7({ title: o.title || 'Stop tracking', body });
  setTimeout(() => yes.focus({ preventScroll: true }), 60);
  return sh;
}

/** Mark a test read with one line on what it showed, or take the read back.
    o: { title, takeaway, onSave(takeaway) -> promise, onUnread() -> promise (when it is read), onDone() } */
export function readSheet(o) {
  tcStyles();
  const err = h('p', { class: 'tc-err', role: 'alert' });
  const t = h('input', { class: 'l7-in', type: 'text', maxlength: '240', value: o.takeaway || '', placeholder: 'Question hooks won. New ads lead with a question.' });
  const save = btn('Mark read', { kind: 'yes' });
  const body = h('div', { class: 'tc-form' },
    h('p', { class: 'tc-form-l' }, 'One line on what the test showed and what we do next. Clients see it on the card.'),
    field('What we learned', t), err,
    h('div', { class: 'tc-form-a' }, save, o.onUnread ? unreadBtn() : null));
  function unreadBtn() { const b = btn('Not read yet', { kind: 'quiet' }); b.addEventListener('click', saver(b, err, () => o.onUnread(), () => { sh.close(); o.onDone && o.onDone(); }, 'Marked not read')); return b; }
  t.addEventListener('blur', () => { if (!t.value.trim()) err.textContent = 'Write one line on what the test showed.'; });
  t.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save.click(); } });
  save.addEventListener('click', () => {
    if (!t.value.trim()) { err.textContent = 'Write one line on what the test showed.'; t.focus(); return; }
    saver(save, err, () => o.onSave(t.value.trim()), () => { sh.close(); o.onDone && o.onDone(); }, 'Marked read')();
  });
  const sh = sheet7({ title: o.title || 'Mark read', body });
  setTimeout(() => t.focus({ preventScroll: true }), 60);
  return sh;
}

export const TC_CSS = `
.tc { display: grid; gap: 12px; padding-bottom: 8px; }
.tc-h { display: flex; align-items: flex-start; gap: 12px; padding: 16px 16px 0; }
.tc-m { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 10px; background: var(--bg-sunk, var(--sunk)); border: 1px solid var(--line); }
.tc-m svg { width: 18px; height: 18px; }
.tc-t { display: grid; gap: 2px; min-width: 0; flex: 1; }
.tc-t h3 { margin: 0; font-size: var(--t3, 16px); line-height: 1.3; color: var(--ink); overflow-wrap: anywhere; }
.tc-t small { font-size: var(--t1); color: var(--muted); }
.tc-st { flex: none; display: inline-flex; align-items: center; gap: 6px; min-height: 28px; padding: 3px 10px 3px 8px; border-radius: var(--pill, 999px); font-size: var(--t1); font-weight: 600; white-space: nowrap;
  color: var(--ink-2); background: color-mix(in oklab, var(--ink) 6%, transparent); }
.tc-st svg { width: 14px; height: 14px; }
.tc-st.ready { color: var(--on-ember, #1A0D04); background: var(--grad, linear-gradient(180deg, var(--ember-hi), var(--ember) 60%, var(--ember-lo))); }
.tc-st.read { color: var(--ink); background: color-mix(in oklab, var(--ink) 10%, transparent); }
.tc-st.over { color: var(--muted); }
.tc-stop { display: grid; gap: 8px; }
.tc-q { margin: 0; padding: 0 16px; font-size: var(--t2); color: var(--ink); max-width: 72ch; text-wrap: pretty; }
.tc-line { margin: -6px 0 0; padding: 0 16px; font-size: var(--t1); color: var(--muted); }
.tc-v { display: flex; gap: 10px; align-items: flex-start; margin: 0 16px; padding: 12px 14px; border-radius: var(--r3, 12px); font-size: var(--t2); line-height: 1.5; color: var(--ink);
  background: color-mix(in oklab, var(--ink) 4%, transparent); }
.tc-v > svg { flex: none; width: 18px; height: 18px; margin-top: 2px; color: var(--muted); }
.tc-v.win > svg { color: var(--ember); }
.tc-v span { max-width: 80ch; text-wrap: pretty; }
.tc-take { margin: 0 16px; padding: 12px 14px; border-radius: var(--r3, 12px); border: 1px solid var(--line); display: grid; gap: 4px; }
.tc-take b { font-size: var(--t1); color: var(--muted); font-weight: 600; }
.tc-take p { margin: 0; font-size: var(--t2); color: var(--ink); text-wrap: pretty; }
.tc .l7-tbl { margin: 0 4px; }
.tc-n { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; min-width: 0; max-width: 100%; }
.tc-n b { min-width: 0; max-width: 100%; overflow-wrap: anywhere; white-space: normal; }
.tc .l7-tbl tbody th > span, .tc .l7-tbl tbody th .cx-ad-n { white-space: normal; overflow-wrap: anywhere; }
.tc-win, .tc-lead { display: inline-flex; align-items: center; gap: 4px; font-size: var(--t1); font-weight: 600; color: var(--ink); white-space: nowrap; }
.tc-win svg { width: 14px; height: 14px; color: var(--ember); }
.tc-lead { color: var(--muted); font-weight: 500; }
.l7-tbl tbody th span.tc-win, .l7-tbl tbody th span.tc-lead { display: inline-flex; }
.l7-tbl tbody th span.tc-n { display: flex; }
.tc .l7-tbl tbody th { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
/* on a phone the version's name gets its own line (a long subject line never prints over the numbers), the kept
   numbers sit under it, two across */
@media (max-width: 767px) {
  .tc .l7-tbl tr { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .tc .l7-tbl tbody th { grid-column: 1 / -1; max-width: none; margin-bottom: 4px; }
}
.tc .l7-tbl td.tc-hi .cx-sh { outline: 1px solid color-mix(in oklab, var(--ink) 14%, transparent); }
.tc-more { margin: 0 16px; font-size: var(--t2); color: var(--ink-2); }
.tc-more summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; gap: 10px; font-weight: 600; color: var(--ink); list-style: none; }
.tc-more summary::-webkit-details-marker { display: none; }
.tc-more summary::before { content: ''; width: 7px; height: 7px; border-right: 2px solid var(--muted); border-bottom: 2px solid var(--muted); transform: rotate(-45deg); transition: transform .18s var(--ease-out, ease-out); }
.tc-more[open] summary::before { transform: rotate(45deg); }
.tc-more summary:focus-visible { outline: 2px solid var(--ember-500); outline-offset: 2px; border-radius: 6px; }
.tc-more ul { margin: 0 0 12px; padding-left: 18px; display: grid; gap: 6px; max-width: 80ch; line-height: 1.5; }
.tc-acts { display: flex; flex-wrap: wrap; gap: 8px; padding: 0 0 12px; }
.tc-chips { margin: 0; }
.tc-key { margin: 0; }
.tc-key-t { display: inline-flex; align-items: center; gap: 4px; margin-left: 8px; }
.tc-key-t svg { width: 14px; height: 14px; color: var(--ember); }
.tc-form { display: grid; gap: 16px; padding: 4px 0 8px; }
.tc-form-l { margin: 0; font-size: var(--t2); color: var(--muted); }
.tc-form .l7-dd { width: 100%; }
.tc-fixed { margin: 0; font-weight: 600; color: var(--ink); }
.tc-form-a { display: flex; flex-wrap: wrap; gap: 8px; }
.tc-err { margin: 0; min-height: 0; font-size: var(--t2); color: var(--bad); }
.tc-err:empty { display: none; }
.tc-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.tc-tools .l7-dd { width: auto; min-width: 220px; }
@media (max-width: 767px) {
  .tc-h { padding: 14px 12px 0; flex-wrap: wrap; }
  .tc-q, .tc-line { padding: 0 12px; }
  .tc-v, .tc-take, .tc-more { margin: 0 12px; }
  .tc-tools .l7-dd { width: 100%; }
}
`;
export const tcStyles = () => addStyles('tc-css', TC_CSS);
