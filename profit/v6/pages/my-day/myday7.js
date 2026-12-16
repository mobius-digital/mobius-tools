/* Tasks on v7 (Work > Tasks, the new look). One question: what do I do today, across every brand?
   Jobs: plan the day from my own tasks (mywork.plan { date, tasks, text }), plan the next workday from 3pm, wrap up
   (mywork.wrap { done, date }), tick a task off (actions.done / mywork.done), add a task for anyone (actions.add),
   edit or drop any task (actions.edit), and see Mine or Everyone. ?item=<task id> opens that task's sheet.
   The big number is countOf(bell), the bell's own count, so it always matches the badge and Notifications.
   Needs you is grouped by brand (rows with no brand last, "Across brands"); the agency's waiting rows and This week
   follow; Done today sits in the side column. load() and the old look's sheets are index.js's, passed in. */

import { h, ic, svgNode } from '../../kit/v7-dom.js';
import { card, btn, stateBox, rise, sheet7, toast7, seg, field, tickRow, progress7, clockShort, heroPanel } from '../../kit/v7.js';
import { ic as icon } from '../../kit/v7-dom.js';
import { addStyles } from '../../kit.js';
import { toast } from '../../kit/overlay.js';
import { session, can } from '../../session.js';
import { bellWrite } from '../../bell.js';
import { split, weekRows, tickOf, mine, countOf, firstName, sameOwner, planGroups, planSend, wrapBody, wrapWords, everyone,
  dueFor, whenOf, editBody, dropBody, newTaskBody, weekday, nextWorkday, bucketOf } from './model.js';
import { byBrand, row7, rowsCss, linkBtn, dueWords } from './rows7.js';

/* the signature: one ring, one meaning at a time.
   Before a plan: the big figure is what needs you today and the arc is what you ticked off against it.
   With a plan: the big figure is plan tasks done, "of 4" under it, and the arc is plan progress; it never shows empty
   (a start mark at 0). Wrapped up: the same in green. */
function ring(n, f, { pay = false, label = '', of = '', tone = '', floor = false } = {}) {
  const r = 50, c = 2 * Math.PI * r, min = floor ? 0.012 : 0;
  const dash = f2 => (c * Math.max(min, Math.min(1, f2))).toFixed(1) + ' ' + c.toFixed(1);
  const svg = svgNode('<svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true"><circle cx="60" cy="60" r="' + r + '" fill="none" stroke="currentColor" stroke-opacity=".1" stroke-width="10"/>'
    + '<circle class="md7-arc" cx="60" cy="60" r="' + r + '" fill="none" stroke="' + (tone === 'good' ? 'var(--good)' : 'var(--ember)') + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + dash(pay ? min : f) + '" transform="rotate(-90 60 60)"/></svg>');
  const el = h('span', { class: 'md7-ring' + (pay ? ' pay' : '') + (tone ? ' ' + tone : ''), role: 'img', 'aria-label': label }, svg,
    h('span', { class: 'md7-rc' }, h('b', { class: 'num' }, String(n)), of ? h('small', null, of) : null));
  /* the payoff: after a plan or a wrap-up the arc sweeps up to its share (reduced motion: no transition) */
  if (pay) requestAnimationFrame(() => requestAnimationFrame(() => { const a = el.querySelector('.md7-arc'); if (a) a.setAttribute('stroke-dasharray', dash(f)); }));
  return el;
}
let PAY = false;              // a plan was posted or a day wrapped in this tab: the next draw plays the ring payoff

let VIEW = 'mine';            // Mine / Everyone, kept while the tab lives
let OPENED = '';              // the ?item= id already opened, so a redraw does not open it again
let DRAW = null;              // the last draw's open-by-id, for a ?item= change while the page is open
if (typeof window !== 'undefined') window.addEventListener('lx:query', () => { if (DRAW) DRAW(); });

const itemWanted = () => { try { return new URLSearchParams(String(location.hash).split('?')[1] || '').get('item') || ''; } catch { return ''; } };
function forgetItem() {
  const [path, q = ''] = String(location.hash).split('?');
  const p = new URLSearchParams(q);
  if (!p.has('item')) return;
  p.delete('item');
  const rest = p.toString();
  history.replaceState(null, '', location.pathname + location.search + path + (rest ? '?' + rest : ''));
}
const errText = e => (e && e.message) || 'Something went wrong.';

/* a write: the button says busy and takes no second press; a failure is said in words (in the sheet when there is one) */
async function send(b, name, body, { said, err } = {}) {
  if (b) { b.setAttribute('aria-busy', 'true'); b.disabled = true; }
  if (err) err.textContent = '';
  try {
    const j = await bellWrite(name, body);
    if (j && j.ok === false) throw new Error(j.error || 'Not saved.');
    if (name === 'mywork.plan' || name === 'mywork.wrap') PAY = true;
    if (said) toast7({ text: typeof said === 'function' ? said(j) : said });
    return j || { ok: true };
  } catch (e) {
    if (b) { b.removeAttribute('aria-busy'); b.disabled = false; }
    if (err) err.textContent = 'Not saved: ' + errText(e);
    else toast('Not saved: ' + errText(e), { tone: 'bad' });
    return null;
  }
}
const errLine = () => h('p', { class: 'md7-err-l', role: 'alert' });
const dueLine = (due, today) => {
  const b = bucketOf(due, today);
  if (b === 'none') return { text: 'No date', tone: '' };
  if (b === 'late') return { text: 'Late, was due ' + dueWords(due), tone: 'late' };
  if (b === 'today') return { text: 'Due today', tone: '' };
  return { text: 'Due ' + dueWords(due), tone: '' };
};
/* the line under a task: brand, then its date (late in the ember ink) */
const subOf = (brand, due, today) => { const x = dueLine(due, today); return h('span', null, (brand || 'Across brands') + ' · ', x.tone ? h('b', { class: 'late' }, x.text) : x.text); };

/** renderMyDay7(el, ctx, d, { act, askOut, TICKED, clock }) */
export function renderMyDay7(el, ctx, d, o) {
  rowsCss(); css();
  const { bell, team } = d;
  const n = countOf(bell);
  const { mine: own, agency } = split(bell);
  const me = mine(d.board);
  const board = d.board || {};
  const today = board.today || d.today;
  const nextDay = board.tomorrow || nextWorkday(today);
  const T = d.tasks || null;
  const items = (T && T.items) || [];
  const brands = (T && T.brands) || [];
  const teamNames = (T && T.team) || [];
  const brandName = id => (brands.find(b => b.act_id === id) || {}).name || '';
  /* my owner name: the roster first name the task list uses, else the first word of my name */
  const myName = teamNames.find(t => sameOwner(t, d.person.name)) || firstName(d.person.name);
  const writes = !!d.writes && can(session());
  const taskById = id => items.find(t => String(t.id) === String(id)) || null;
  const nextWord = nextDay === addDay(today, 1) ? 'Tomorrow' : weekday(nextDay);

  /* ---------- sheets ---------- */
  const whoOptions = cur => {
    const names = [...new Set([myName, ...teamNames, cur].filter(Boolean))];
    return names.map(x => ({ value: x, label: sameOwner(x, myName) ? x + ' (you)' : x }));
  };
  const brandOptions = () => [{ value: '', label: 'Across brands' }, ...brands.map(b => ({ value: b.act_id, label: b.name }))];
  /* who, when, brand: the parts the add and edit sheets share */
  function taskForm({ text = '', owner = myName, due = today, act = '' } = {}) {
    const words = field({ label: 'What needs doing?', type: 'textarea', rows: 2, value: text, placeholder: 'Send the recut brief', required: true });
    words.input.maxLength = 200;
    const who = field({ label: 'Who', type: 'select', value: owner || myName, options: whoOptions(owner) });
    let when = whenOf(due, { today, next: nextDay }), picked = when === 'pick' ? due : '';
    const date = field({ label: 'Date', type: 'date', value: picked, future: true, inline: true, min: today, today, onInput: v => { picked = v; } });
    const dateBox = h('div', { class: 'md7-date', hidden: when === 'pick' ? null : '' }, date.el);
    const whenSeg = seg({ label: 'When', value: when, items: [{ id: 'today', label: 'Today' }, { id: 'next', label: nextWord }, { id: 'pick', label: 'Another day' }, { id: 'none', label: 'No date' }],
      onChange: v => { when = v; dateBox.hidden = v !== 'pick'; if (v === 'pick' && !picked) setTimeout(() => date.input.click(), 0); } });
    const brand = field({ label: 'Brand', type: 'select', value: act || '', options: brandOptions() });
    const el = h('div', { class: 'md7-form' }, words.el, who.el,
      h('div', { class: 'l7-field' }, h('span', { class: 'md7-lab', id: 'md7-when' }, 'When'), h('div', { class: 'md7-when' }, whenSeg), dateBox),
      brand.el);
    whenSeg.setAttribute('aria-labelledby', 'md7-when');
    return {
      el, words,
      read: () => ({ text: words.value().trim(), owner: who.value(), due: dueFor(when, { today, next: nextDay, picked }), act: brand.value(), when }),
    };
  }

  function addSheet() {
    const f = taskForm({ act: ctx.brand && ctx.brand.id ? ctx.brand.id : '' });
    const err = errLine();
    const go = btn('Add task', { kind: 'yes', onClick: async () => {
      const v = f.read();
      if (!v.text) { f.words.check(); return f.words.input.focus(); }
      if (v.when === 'pick' && !v.due) { err.textContent = 'Pick a date, or choose No date.'; return; }
      const j = await send(go, 'actions.add', newTaskBody(v), { err, said: j => (sameOwner(v.owner, myName) ? 'Added.' : 'Added for ' + v.owner + (j && j.dm === 'sent' ? '. They got a Slack message.' : '.')) });
      if (j) s.close();
    } });
    f.words.input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go.click(); } });
    const s = sheet7({ title: 'Add a task', body: h('div', { class: 'md7-sheet' }, f.el, err, h('div', { class: 'l7-sh-acts md7-sh-acts' }, go)) });
    setTimeout(() => f.words.input.focus(), 40);
  }

  function editSheet(t) {
    const f = taskForm({ text: t.text, owner: t.owner, due: t.due, act: t.act_id });
    const err = errLine();
    const acts = h('div', { class: 'l7-sh-acts md7-sh-acts' });
    const save = btn('Save', { kind: 'yes', onClick: async () => {
      const v = f.read();
      if (!v.text) { f.words.check(); return f.words.input.focus(); }
      if (v.when === 'pick' && !v.due) { err.textContent = 'Pick a date, or choose No date.'; return; }
      const moved = !sameOwner(v.owner, t.owner) && !sameOwner(v.owner, myName);
      const j = await send(save, 'actions.edit', editBody({ id: t.id, ...v }), { err, said: j => (moved ? 'Saved. Now on ' + v.owner + "'s list" + (j && j.dm === 'sent' ? ', and they got a Slack message.' : '.') : 'Saved.') });
      if (j) s.close();
    } });
    const drop = btn('Drop task', { kind: 'quiet bad', onClick: () => {
      const yes = btn('Yes, drop it', { kind: 'yes bad', onClick: async () => { if (await send(yes, 'actions.edit', dropBody(t.id), { err, said: 'Dropped.' })) s.close(); } });
      const keep = btn('Keep it', { onClick: () => { acts.replaceChildren(drop, save); drop.focus(); } });
      acts.replaceChildren(h('p', { class: 'md7-ask-drop' }, 'Drop this task? It comes off every list.'), keep, yes);
      keep.focus();
    } });
    acts.append(drop, save);
    const by = [t.source === 'checkin' ? 'From a day plan' : t.source === 'meeting' ? 'From a meeting' : null, t.created_at ? 'added ' + dueWords(String(t.created_at).slice(0, 10)) : null].filter(Boolean).join(', ');
    const s = sheet7({ title: 'Edit task', onClose: forgetItem, body: h('div', { class: 'md7-sheet' }, f.el, by ? h('p', { class: 'md7-by' }, by[0].toUpperCase() + by.slice(1) + '.') : null, err, acts) });
  }
  const openEdit = id => {
    const t = taskById(id);
    if (!t) { toast7({ text: T ? 'That task is done or gone.' : 'Tasks could not be read just now.' }); forgetItem(); return; }
    editSheet(t);
  };

  /* Plan my day / Plan Wednesday: my open tasks as tick rows, then new lines */
  function planSheet(day) {
    const next = day === 'next';
    const date = next ? nextDay : today;
    const row = next ? mine(d.next) : me;
    const picked = row && row.state === 'plan' ? row.task_ids || [] : null;
    const groups = planGroups(items, { me: myName, today: date, picked });
    const ticks = [];
    const list = h('div', { class: 'md7-pick' });
    for (const g of groups) {
      const title = g.id === 'today' ? (next ? weekday(date) : 'Today') : g.id === 'late' && next ? 'Still open' : g.title;
      list.append(h('section', { class: 'md7-pg' }, h('h3', null, title, h('span', null, String(g.items.length))),
        ...g.items.map(t => {
          const r = tickRow({ label: t.text, sub: subOf(brandName(t.act_id), t.due, today), checked: t.checked, onChange: () => paint() });
          ticks.push({ id: t.id, r });
          return r.el;
        })));
    }
    if (!groups.length) list.append(h('p', { class: 'md7-none' }, T ? 'No open tasks with your name on them. Type what you are working on below.' : 'Your tasks could not be read just now. Type your plan below.'));
    const typed = field({ label: 'Anything else? One per line, each becomes a task', type: 'textarea', rows: 3, placeholder: 'Northlake Golf: brief batch 16' });
    const err = errLine();
    const word = next ? weekday(date) + "'s plan" : 'my plan';
    const go = btn('Post ' + word, { kind: 'yes', onClick: async () => {
      const body = planSend({ date, tasks: ticks.filter(x => x.r.checked()).map(x => x.id), text: typed.value() });
      if (!body) { err.textContent = 'Tick a task or type one.'; return; }
      const j = await send(go, 'mywork.plan', body, { err, said: next ? weekday(date) + ' is planned.' : 'Your plan is in.' });
      if (j) s.close();
    } });
    const count = h('span', { class: 'md7-pc' });
    const paint = () => { const k = ticks.filter(x => x.r.checked()).length; count.textContent = k ? k + (k === 1 ? ' task picked' : ' tasks picked') : 'Nothing picked yet'; };
    paint();
    const s = sheet7({ title: next ? 'Plan ' + weekday(date) : 'Plan my day', body: h('div', { class: 'md7-sheet' },
      h('p', { class: 'md7-lede' }, next ? 'Pick what you will work on ' + weekday(date) + '. It goes on that day\'s check-in when the board posts.' : 'Pick what you will work on today. Late and today are ticked. It goes on the team check-in, the same as in Slack.'),
      list, typed.el, err, h('div', { class: 'l7-sh-acts md7-sh-acts' }, count, go)) });
  }

  /* Wrap up: what got done; the rest move to the next workday */
  function wrapSheet() {
    const ids = (me && me.task_ids) || [];
    const ticks = [];
    const rows = (me.items || []).map((text, i) => {
      const id = ids[i], t = id ? taskById(id) : null, gone = id && !t;
      const r = tickRow({ label: text, strike: true, checked: !!gone, disabled: !id || gone, sub: gone ? 'Already done' : !id ? 'Not a task' : t.act_id ? brandName(t.act_id) : '', onChange: () => paint() });
      if (id && !gone) ticks.push({ id, r });
      return r.el;
    });
    /* the meter counts the whole plan: tasks already done count as done */
    const before = rows.length - ticks.length - (me.items || []).filter((_, i) => !ids[i]).length;
    const of = before + ticks.length;
    const meter = progress7({ label: 'Done today' });
    const paint = () => {
      const k = before + ticks.filter(x => x.r.checked()).length, left = of - k;
      meter.set(k, of, k + ' of ' + of + ' done' + (left ? ', ' + left + ' move' + (left === 1 ? 's' : '') + ' to ' + weekday(nextDay) : '. Nothing moves to ' + weekday(nextDay)));
    };
    paint();
    const err = errLine();
    const go = btn('Wrap up', { kind: 'yes', onClick: async () => {
      const j = await send(go, 'mywork.wrap', wrapBody({ date: today, done: ticks.filter(x => x.r.checked()).map(x => x.id) }), { err,
        said: j => (j && j.row && j.row.wrap ? wrapWords(j.row.wrap) + '.' : 'Wrapped up.') + (j && j.rolled ? ' ' + j.rolled + ' moved to ' + weekday(nextDay) + '.' : '') });
      if (j) s.close();
    } });
    const s = sheet7({ title: 'Wrap up my day', body: h('div', { class: 'md7-sheet' }, meter.el, h('h3', { class: 'md7-q' }, 'What got done?'), h('div', { class: 'md7-pick' }, ...rows), err, h('div', { class: 'l7-sh-acts md7-sh-acts' }, go)) });
  }

  /* ---------- rows ---------- */
  const tick = it => {
    const t = tickOf(it);
    if (!t || !writes) return null;
    const b = btn('Mark done', { icon: 'check', aria: 'Mark done: ' + it.text, onClick: async () => {
      const ok = await send(b, t.name, t.body, { said: 'Done.' });
      if (ok) o.TICKED.unshift({ text: it.text, at: 'just now' });
    } });
    b.classList.add('md7-cb'); b.title = 'Mark done';
    return b;
  };
  const editOf = it => { if (!(writes && it && it.source === 'task' && it.ref)) return null; const b = btn('Edit', { kind: 'quiet', icon: 'edit', aria: 'Edit: ' + it.text, onClick: () => openEdit(it.ref) }); b.classList.add('md7-cb'); b.title = 'Edit'; return b; };
  const rowOf = (r, opt = {}) => {
    if (r.items) {
      const node = row7({ ...r, items: null, btn: null }, { ...opt, slot: true });
      node.querySelector('.rw7-t').append(h('ul', { class: 'rw7-sub md7-sub' }, r.items.map(it => h('li', null,
        h('span', { class: 'md7-st' }, h('span', { class: 'md7-stt' }, it.text), h('span', { class: 'md7-stm' },
          it.brand && !opt.hideBrand && !String(it.text).includes(it.brand) ? h('small', null, it.brand) : null,
          it.bucket === 'late' ? h('small', { class: 'late' }, 'late') : it.due ? h('small', null, 'due ' + dueWords(it.due)) : null)),
        h('span', { class: 'md7-ra' }, ...[editOf(it), tick(it)].filter(Boolean))))));
      return node;
    }
    const t = r.item ? tick(r.item) : null;
    if (!t) return row7(r, { ...opt, slot: true });
    const open = r.btn && r.btn.href && r.btn.label !== 'Open My day' && !(r.item && r.item.source === 'task') ? linkBtn(r.btn.label || 'Open', r.btn.href, { out: r.btn.out }) : null;
    return row7(r, { ...opt, slot: true, tight: !open, actions: [open, editOf(r.item), t].filter(Boolean) });
  };

  /* ---------- the plan card, beside the count ---------- */
  const plan = (() => {
    if (!team || !me) return null;
    const weekendNone = board.weekend && me.state === 'none';
    const nx = d.next && board.can_plan_tomorrow ? mine(d.next) : null;
    if (weekendNone && !nx) return null;
    const live = id => !!taskById(id);
    const c = card({ title: weekendNone ? 'Plan ' + weekday(nextDay) : me.state === 'out' ? 'You are out today' : 'Your plan for today', cls: 'md7-plan' + (me.state === 'plan' ? '' : ' empty'),
      head: weekendNone ? null : me.wrap && me.wrap.at ? h('span', { class: 'md7-pstate on' }, ic('check'), 'Wrapped up') : h('span', { class: 'md7-pstate' + (me.state === 'plan' ? ' on' : '') }, me.state === 'plan' ? 'Posted ' + clockShort(me.plan && me.plan.at) : me.state === 'out' ? 'On the check-in' : 'Not posted yet') });
    const add = (...k) => c.append(...k.filter(Boolean));
    const acts = (...b) => (writes ? h('div', { class: 'md7-pact' }, ...b.filter(Boolean)) : null);
    if (!weekendNone) {
      if (me.state === 'plan') {
        const ids = me.task_ids || [];
        /* the wrap-up, kept on the page: the same green meter the wrap-up sheet filled */
        if (me.wrap && me.wrap.at && +me.wrap.of) {
          const wd = +me.wrap.done || 0, wo = +me.wrap.of, left = Math.max(0, wo - wd);
          const m = progress7({ label: 'Your plan, wrapped up' });
          m.set(wd, wo, wd + ' of ' + wo + ' done' + (left ? ', ' + left + ' moved to ' + weekday(nextDay) : '. Nothing moved'));
          add(h('div', { class: 'md7-wrapm' }, m.el));
        }
        add(h('ul', { class: 'md7-items' }, (me.items || []).map((x, i) => {
          const done = ids[i] && (((me.wrap && me.wrap.done_ids) || []).map(String).includes(String(ids[i])) || (T && !live(ids[i])));
          return h('li', { class: done ? 'done' : '' }, h('span', { class: 'md7-dot', 'aria-hidden': 'true' }, done ? ic('check') : null), h('span', null, x), done ? h('span', { class: 'sr' }, ' (done)') : null);
        })),
        acts(!(me.wrap && me.wrap.at) && ids.length ? btn('Wrap up my day', { kind: 'yes', onClick: wrapSheet }) : null, btn('Change it', { onClick: () => planSheet('today') })));
      } else if (me.state === 'out') add(h('p', { class: 'md7-ptext' }, 'The team sees you are out. Working after all? Plan your day and it replaces this.'), acts(btn('Plan my day', { onClick: () => planSheet('today') })));
      else add(h('p', { class: 'md7-ptext' }, 'Pick from your tasks, or type new ones. It goes on the team check-in, the same as in Slack.'), acts(btn('Plan my day', { kind: 'yes', onClick: () => planSheet('today') })));
    }
    if (nx) {
      const label = 'Plan ' + weekday(nextDay);
      const sec = h('section', { class: 'md7-next' + (weekendNone ? ' solo' : '') });
      if (nx.state === 'plan') sec.append(h('header', null, h('h3', null, weekday(nextDay)), h('span', { class: 'md7-pstate on' }, 'Planned')), h('ul', { class: 'md7-items' }, (nx.items || []).map(x => h('li', null, h('span', { class: 'md7-dot', 'aria-hidden': 'true' }), h('span', null, x)))), acts(btn('Change ' + weekday(nextDay), { onClick: () => planSheet('next') })));
      else sec.append(h('header', null, h('h3', null, weekday(nextDay)), h('span', { class: 'md7-pstate' }, 'Not planned yet')), acts(btn(label, { kind: weekendNone ? 'yes' : '', icon: 'calendar', onClick: () => planSheet('next') })));
      add(sec);
    }
    return c;
  })();

  const done = [...o.TICKED.map(t => ({ text: t.text, sub: t.at })), ...(bell.done || []).map(r => ({ text: r.text, sub: [r.brand, r.by].filter(Boolean).join(' · ') }))];
  /* the ring: the share of my plan done (wrap-up first), else what I ticked off against what still needs me */
  const planIds = me && me.state === 'plan' ? (me.task_ids || []) : [];
  const doneIds = new Set([...((me && me.wrap && me.wrap.done_ids) || []).map(String), ...(T ? planIds.filter(id => !taskById(id)).map(String) : [])]);
  const planDone = planIds.filter(id => doneIds.has(String(id))).length;
  const wrapped = me && me.wrap && me.wrap.at;
  const planMode = wrapped ? +me.wrap.of > 0 : planIds.length > 0;
  const pDone = wrapped ? +me.wrap.done || 0 : planDone, pOf = wrapped ? +me.wrap.of || 0 : planIds.length;
  const share = planMode ? (pOf ? pDone / pOf : 0) : done.length + n ? done.length / (done.length + n) : 0;
  const pay = PAY; PAY = false;
  /* the page's one glow panel (DESIGN: once per page, on the main number) */
  const hero = heroPanel({ label: 'Your day' });
  hero.classList.add('md7-hero'); if (pay) hero.classList.add('pay');
  /* one count: every row that needs you is one thing (an ask, a card, a list of tasks), the same rows the bell counts;
     yours + waiting on the team = the total, and the cards below carry the same two numbers */
  const split2 = team ? own.length + ' yours, ' + agency.length + ' waiting on the team' : null;
  const needLine = n + ' ' + (n === 1 ? 'needs' : 'need') + ' you today' + (split2 ? ': ' + split2 : '');
  const lead = planMode
    ? h('span', { class: 'md7-nw' + (wrapped ? ' won' : '') }, wrapped ? [ic('check'), ' Wrapped up'] : 'of your plan done')
    : h('span', { class: 'md7-nw' }, (n === 1 ? 'needs you' : 'need you') + ' today');
  hero.append(h('div', { class: 'md7-n', role: 'status' },
    planMode
      ? ring(pDone, share, { pay, of: 'of ' + pOf, tone: wrapped ? 'good' : '', floor: true, label: 'Your plan: ' + pDone + ' of ' + pOf + ' done. ' + needLine })
      : ring(n, share, { pay, label: needLine }),
    h('div', { class: 'md7-nt' }, lead,
      planMode ? h('span', { class: 'md7-prog' }, needLine) : split2 ? h('span', { class: 'md7-prog' }, split2) : null,
      h('small', null, done.length + ' done today'))),
    writes ? h('div', { class: 'md7-acts' }, ...[btn('Add a task', { icon: 'plus', onClick: () => (T ? addSheet() : o.addTask(d, ctx.brand)) }), me && me.state !== 'out' ? btn("I'm out today", { kind: 'quiet', onClick: o.askOut }) : null].filter(Boolean)) : null);
  const top = h('div', { class: 'md7-top' + (plan ? '' : ' solo') }, hero, plan);
  const err = bell.error ? h('p', { class: 'md7-err', role: 'alert' }, ic('alert'), bell.error) : null;

  /* ---------- Mine: Needs you, one section per brand ---------- */
  const groups = byBrand(own);
  const needs = card({ title: team ? 'Needs you, by brand' : 'Waiting on you', cls: 'md7-needs', head: h('span', { class: 'rw7-count', title: 'Things that need you. A list of tasks counts once.' }, String(own.length)) });
  if (!groups.length) needs.append(stateBox({ kind: 'empty', title: 'Nothing needs you today', text: bell.error ? 'Only what loaded is shown.' : 'New asks show here and on the bell.' }));
  else groups.forEach(({ brand, none, rows }, i) => needs.append(h('section', { class: 'md7-brand' },
    h('header', { class: 'md7-bh' }, h('h3', { class: none ? 'none' : '' }, brand), h('span', null, rows.length + ' to do')),
    h('ul', { class: 'rw7-list' }, rows.map(r => rowOf(r, { hideBrand: !none }))))));

  const failed = bell.failed && bell.failed.length ? 'Could not read: ' + bell.failed.join(', ') + '.' : null;
  const listCard = (title, rows, empty, cls) => {
    const c = card({ title, cls, head: h('span', { class: 'rw7-count' }, String(rows.length)) });
    c.append(rows.length ? h('ul', { class: 'rw7-list' }, rows.map(r => rowOf(r))) : h('p', { class: 'rw7-none' }, empty));
    return c;
  };
  const agencyCard = team ? waitingCard(agency, failed) : null;
  const week = team ? listCard('Later this week', weekRows(bell), 'Nothing else is due this week.', 'md7-week') : null;

  /* ---------- Everyone: every open task, by person ---------- */
  const everyoneCard = () => {
    const people = everyone(items, { today, team: teamNames, me: myName });
    const total = people.reduce((a, p) => a + p.rows.length, 0);
    const c = card({ title: "Everyone's open tasks", sub: 'Every brand. Tick one off or open it to change who, when or the words.', cls: 'md7-every', head: h('span', { class: 'rw7-count' }, String(total)) });
    if (!T) { c.append(stateBox({ kind: 'error', title: 'Tasks did not load', text: d.tasksError || 'Try again in a minute.' })); return c; }
    if (!people.length) { c.append(stateBox({ kind: 'empty', title: 'No open tasks', text: 'Add one and it shows here.' })); return c; }
    for (const p of people) {
      c.append(h('section', { class: 'md7-person' },
        h('header', { class: 'md7-bh' }, h('h3', { class: p.none ? 'none' : '' }, p.name, sameOwner(p.name, myName) ? h('small', null, ' (you)') : null),
          h('span', null, p.late ? h('b', { class: 'late' }, p.late + ' late') : null, p.late ? ' · ' : null, p.rows.length + ' open')),
        h('ul', { class: 'md7-tl' }, p.rows.map(t => {
          const r = tickRow({ label: t.text, strike: true, sub: subOf(brandName(t.act_id), t.due, today), disabled: !writes,
            onChange: async on => {
              if (!on) return;
              r.input.disabled = true;
              const j = await send(null, 'actions.done', { id: t.id, done: true }, { said: 'Done.' });
              if (!j) { r.set(false); r.input.disabled = false; } else o.TICKED.unshift({ text: t.text, at: 'just now' });
            } });
          r.input.setAttribute('aria-label', 'Mark done: ' + t.text);
          return h('li', { class: 'md7-tr', dataset: { item: t.id } }, r.el, writes ? (() => { const b = btn('Edit', { kind: 'quiet', icon: 'edit', aria: 'Edit: ' + t.text, onClick: () => editSheet(t) }); b.classList.add('md7-cb'); b.title = 'Edit'; return b; })() : null);
        }))));
    }
    return c;
  };

  const doneCard = card({ title: 'Done today', sub: 'What you ticked off today.', cls: 'md7-done', head: h('span', { class: 'rw7-count' }, String(done.length)) });
  doneCard.append(done.length ? h('ul', { class: 'md7-dl' }, done.map(x => h('li', null, ic('check'), h('span', null, x.text, x.sub ? h('small', null, x.sub) : null))))
    : h('p', { class: 'rw7-none' }, 'Nothing ticked off yet.'));

  const showSeg = team && writes && !!T;
  if (!showSeg) VIEW = 'mine';
  const main = h('div', { class: 'md7-main' });
  const paintMain = () => main.replaceChildren(...(VIEW === 'everyone' ? [rise(everyoneCard(), 0)] : [rise(needs, 0)]));
  paintMain();
  const bar = showSeg ? h('div', { class: 'md7-bar' }, seg({ label: 'Whose tasks', value: VIEW, items: [{ id: 'mine', label: 'Mine' }, { id: 'everyone', label: 'Everyone' }], onChange: v => { VIEW = v; paintMain(); place(); } })) : null;

  /* Mine: the two columns end together and Waiting on the team runs full width under them; Everyone hides it */
  const cols = h('div', { class: 'md7-cols' }, main, h('aside', { class: 'md7-side' }, ...[week ? rise(week, 40) : null, rise(doneCard, 80)].filter(Boolean)));
  function place() { cols.classList.toggle('mine', VIEW !== 'everyone'); if (agencyCard) agencyCard.hidden = VIEW === 'everyone'; }
  const page = h('div', { class: 'l7 md7' }, ...[top, err, bar].filter(Boolean),
    cols, agencyCard ? rise(agencyCard, 120) : null);
  place();
  el.replaceChildren(page);

  /* ?item=<id>: a Slack or Team page link opens that task's sheet, once */
  DRAW = () => { if (!el.isConnected || !writes) return; const id = itemWanted(); if (id && id !== OPENED) { OPENED = id; openEdit(id); } else if (!id) OPENED = ''; };
  DRAW();
}
/* a group's count: a grouped tasks row counts each task in it */
/* Waiting across the agency: its own form. Compact link rows grouped by brand, the count as each row's lead figure. */
const plainText = t => [].concat(t || '').map(p => (p && typeof p === 'object' ? p.b : p)).join('');
function waitingCard(rows, failed) {
  const c = card({ title: 'Waiting on the team', sub: 'Across the agency. Each line opens where it is answered.', cls: 'md7-agency', head: h('span', { class: 'rw7-count', title: 'Things waiting on the team. Each line counts once.' }, String(rows.length)) });
  if (!rows.length) { c.append(h('p', { class: 'rw7-none' }, failed ? 'Nothing found in what loaded. ' + failed : 'Nothing is waiting on the team.')); return c; }
  const groups = new Map();
  for (const r of rows) {
    const many = /^\d+ brands$/.test(r.brand || '');
    const b = many || !r.brand ? 'Across brands' : r.brand;
    (groups.get(b) || groups.set(b, []).get(b)).push({ r, many });
  }
  const order = [...groups].sort((a, b) => (a[0] === 'Across brands') - (b[0] === 'Across brands'));
  const wrap = h('div', { class: 'md7-wgs' });
  c.append(wrap);
  for (const [brand, list] of order) {
    wrap.append(h('section', { class: 'md7-wg' }, h('h3', null, brand), h('ul', { class: 'md7-wl' }, list.map(({ r, many }) => {
      const words = plainText(r.text);
      const m = /^(\d+)\s+(.*)$/.exec(words);
      const what = (m ? m[2] : words).replace(/ waiting on the team$/, '');
      const meta = [many ? r.brand : null, r.by].filter(Boolean).join(' · ');
      const inner = [h('b', { class: 'md7-wn num' }, m ? m[1] : '1'), h('span', { class: 'md7-wt' }, what, meta ? h('small', null, meta) : null), icon('chevron-right', 'md7-wgo')];
      const href = r.btn && r.btn.href;
      return h('li', null, href ? h('a', { class: 'md7-wa', href, 'aria-label': words + '. ' + (r.btn.label || 'Open') }, ...inner) : h('div', { class: 'md7-wa' }, ...inner));
    }))));
  }
  if (failed) c.append(h('p', { class: 'rw7-none' }, failed));
  return c;
}
const addDay = (s, k) => { const t = new Date(s + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };

function css() {
  addStyles('myday7', `
.l7.md7 { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; padding-top: 8px; }
.md7-top { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.4fr); gap: var(--gap); align-items: stretch; }
.md7-top.solo { grid-template-columns: minmax(0, 1fr); }

.md7-n { display: flex; align-items: center; gap: 20px; }
.md7-nt > .md7-nw { font-size: 20px; font-weight: 600; color: var(--ink); }
.md7-hero.l7-hero { min-height: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 18px; padding: 24px; box-shadow: var(--sh-card); }
.md7-hero .md7-n { flex-direction: column; align-items: flex-start; gap: 14px; }
.md7-hero .md7-nt { align-items: flex-start; }
.md7-hero .md7-ring { width: 132px; height: 132px; color: var(--hero-ink); }
.md7-hero .md7-ring svg { width: 132px; height: 132px; }
.md7-hero .md7-ring b { font-size: 52px; color: var(--hero-ink); }
.md7-hero .md7-ring .md7-arc { stroke: var(--hero-ink); }
.md7-hero .md7-ring.good .md7-arc { stroke: var(--good); }
.md7-hero .md7-ring.good b { color: var(--good); }
.md7-hero .md7-rc small, .md7-hero small { color: var(--hero-ink-2); }
.md7-hero .md7-nw { color: var(--hero-ink); }
.md7-hero .md7-prog { color: var(--hero-ink); }
.md7-hero .md7-acts { margin-top: 0; }
.md7-prog { display: inline-flex; align-items: center; gap: 6px; font-size: var(--t2); font-weight: 600; color: var(--ink-2); }
.md7-prog.won { color: var(--good); }
.md7-prog .ic { width: 16px; height: 16px; }
@media (prefers-reduced-motion: no-preference) {
  .md7-ring.pay b { animation: md7pop 520ms cubic-bezier(.2, .9, .3, 1.3) 1; }
  .md7-hero.pay .md7-prog { animation: md7up 420ms var(--ease-out, ease-out) 200ms 1 both; }
}
@keyframes md7pop { 0% { transform: scale(.86); } 60% { transform: scale(1.06); } 100% { transform: none; } }
@keyframes md7up { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.md7-hero small { font-size: var(--t1); }
.md7-plan .l7-card-h, .md7-every .l7-card-h, .md7-needs .l7-card-h, .md7-agency .l7-card-h, .md7-week .l7-card-h, .md7-done .l7-card-h { justify-content: space-between; }
.md7-pstate { font-size: var(--t1); font-weight: 600; color: var(--muted); }
.md7-pstate.on { color: var(--good); }
.md7-items { list-style: none; margin: 0; padding: 0 12px; display: flex; flex-direction: column; gap: 8px; font-size: 15px; color: var(--ink); }
.md7-items li { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 10px; align-items: start; line-height: 1.4; }
.md7-dot { width: 8px; height: 8px; margin: 8px 5px 0; border-radius: 50%; background: var(--line-strong); display: grid; place-items: center; }
.md7-items li.done .md7-dot { width: 18px; height: 18px; margin: 1px 0 0; }
.md7-items li.done { color: var(--muted); }
.md7-items li.done > span:nth-child(2) { text-decoration: line-through; text-decoration-thickness: 1.5px; }
.md7-items li.done .md7-dot { background: var(--good); border-color: var(--good); color: var(--surface); }
.md7-dot .ic { width: 12px; height: 12px; }
.md7-pstate { display: inline-flex; align-items: center; gap: 6px; }
.md7-pstate .ic { width: 14px; height: 14px; }
.md7-next { margin: 16px 12px 0; padding-top: 14px; border-top: 1px solid var(--line); display: flex; flex-direction: column; gap: 10px; }
.md7-next.solo { margin-top: 0; padding-top: 0; border-top: 0; }
.md7-next header { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.md7-next h3 { margin: 0; font-size: 15px; font-weight: 600; color: var(--ink); }
.md7-next .md7-items, .md7-next .md7-pact { padding-left: 0; padding-right: 0; }
.md7-next .md7-pact { padding-top: 0; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.md7-bar { display: flex; align-items: center; gap: 12px; margin-bottom: calc(var(--gap) * -.5); }
.md7-ra { display: inline-flex; gap: 4px; align-items: center; flex: none; }
.md7-every .md7-person + .md7-person { margin-top: 8px; padding-top: 12px; position: relative; }
.md7-every .md7-person + .md7-person::before { content: ''; position: absolute; top: 0; left: 12px; right: 12px; height: 1px; background: var(--line); }
.md7-bh h3 small { font-size: var(--t1); font-weight: 500; color: var(--muted); }
.md7-bh .late { color: var(--bad); font-weight: 600; }
.md7-tl { list-style: none; margin: 4px 0 0; padding: 0 12px; display: flex; flex-direction: column; }
.md7-tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; border-top: 1px solid var(--line); }
.md7-tr:first-child { border-top: 0; }
.md7-tr .l7-tk { margin: 0; padding-left: 0; }
.md7-tr .l7-tk-in { left: 0; }
.md7-tr .l7-btn { height: 36px; }
/* the sheets */
.md7-sheet { display: flex; flex-direction: column; gap: 16px; }
.md7-sheet .md7-lede, .md7-sheet .md7-by { margin: 0; font-size: var(--t2); line-height: 1.5; color: var(--ink-2); }
.md7-sheet .md7-by { font-size: var(--t1); color: var(--muted); }
.md7-q { margin: 0; font-size: var(--t3); font-weight: 600; color: var(--ink); }
.md7-form { display: flex; flex-direction: column; gap: 16px; }
.md7-lab { font-size: var(--t1); font-weight: 600; color: var(--ink-2); }
.md7-when .l7-segc { display: flex; width: 100%; }
.md7-when .l7-segc button { flex: 1 1 auto; padding: 0 10px; }
.md7-date { margin-top: 8px; }
.md7-pick { display: flex; flex-direction: column; gap: 12px; }
.md7-pg { display: flex; flex-direction: column; }
.md7-pg h3 { display: flex; align-items: baseline; gap: 8px; margin: 0 0 2px; font-size: var(--t1); font-weight: 700; color: var(--ink-2); }
.md7-pg h3 span { font-weight: 600; color: var(--muted); }
.md7-pg:first-child h3 { color: var(--ink); }
.md7-none { margin: 0; font-size: var(--t2); color: var(--muted); }
.md7-err-l { margin: 0; font-size: var(--t2); font-weight: 600; color: var(--bad); }
.md7-err-l:empty { display: none; }
.md7-sh-acts { position: sticky; bottom: -12px; margin: 0 -12px -12px; padding: 12px; align-items: center; flex-wrap: wrap; background: linear-gradient(180deg, transparent, var(--surface-b) 30%); }
.md7-sh-acts .md7-pc { flex: 1 1 140px; font-size: var(--t1); color: var(--muted); }
.md7-sh-acts .md7-pc + .l7-btn { flex: 0 1 auto; padding: 0 22px; }
.md7-ask-drop { flex: 1 1 100%; margin: 0; font-size: var(--t2); font-weight: 600; color: var(--ink); }
.md7-ptext { margin: 0; padding: 0 12px; text-align: left; font-size: var(--t2); line-height: 1.5; color: var(--ink-2); }
.md7-pact { display: flex; gap: 8px; padding: 14px 12px 4px; }
.md7-cols { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: var(--gap); align-items: start; }
/* Mine: both columns end together (the last card in each takes the rest) */
.md7-cols.mine { align-items: stretch; }
.md7-cols.mine .md7-main > :last-child, .md7-cols.mine .md7-side > :last-child { flex: 1 0 auto; }
.md7-st { display: inline; min-width: 0; }
.md7-stt { text-wrap: pretty; }
.md7-stm small:first-child { margin-left: 8px; }
.md7-stm small + small { margin-left: 8px; }
.md7-main, .md7-side { display: flex; flex-direction: column; gap: var(--gap); min-width: 0; }
.md7-brand + .md7-brand { margin-top: 8px; padding-top: 12px; position: relative; }
.md7-brand + .md7-brand::before { content: ''; position: absolute; top: 0; left: 12px; right: 12px; height: 1px; background: var(--line); }
.md7-bh { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 4px 12px 0; }
.md7-bh h3 { margin: 0; font-size: 15px; font-weight: 600; color: var(--ink); }
.md7-bh h3.none { color: var(--ink-2); }
.md7-bh span { font-size: var(--t1); color: var(--muted); }
.md7-sub { list-style: none; padding-left: 0; gap: 8px; }
.md7-sub li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; border-top: 1px dashed var(--line); }
.md7-sub li > span { min-width: 0; }
.md7-sub small { white-space: nowrap; margin-left: 8px; font-size: var(--t1); }
.md7-sub small.late { color: var(--bad); font-weight: 600; }
.md7-sub .l7-btn { height: 32px; flex: none; }
.md7-dl { list-style: none; margin: 0; padding: 0 12px; display: flex; flex-direction: column; }
.md7-dl li { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 10px; padding: 10px 0; border-top: 1px solid var(--line); font-size: var(--t2); color: var(--ink); }
.md7-dl li:first-child { border-top: 0; }
.md7-dl .ic { width: 16px; height: 16px; color: var(--good); margin-top: 2px; }
.md7-dl small { display: block; color: var(--muted); font-size: var(--t1); margin-top: 2px; }
.md7-side .rw7 { grid-template-columns: 32px minmax(0, 1fr); }
.md7-side .rw7-go { grid-column: 2; justify-content: flex-start; }
.md7-side .rw7.nomark { grid-template-columns: minmax(0, 1fr); }
.md7-side .rw7.nomark .rw7-go { grid-column: 1; }
.md7-n { align-items: center; }
.md7-err { margin: 0 12px; display: flex; gap: 8px; align-items: flex-start; font-size: var(--t2); color: var(--ink); }
.md7-err .ic { width: 16px; height: 16px; color: var(--bad); flex: none; margin-top: 2px; }
.md7-ring { position: relative; display: inline-grid; place-items: center; width: 120px; height: 120px; color: var(--ink); flex: none; }
.md7-ring svg { position: absolute; inset: 0; }
.md7-rc { position: relative; display: flex; flex-direction: column; align-items: center; line-height: 1; }
.md7-rc small { margin-top: 4px; font-size: var(--t1); font-weight: 600; color: var(--muted); }
.md7-ring.good b { color: var(--good); }
.md7-nw.won { display: inline-flex; align-items: center; gap: 6px; color: var(--good); }
.md7-nw.won .ic { width: 20px; height: 20px; }
.md7-wrapm { margin: 4px 0 12px; padding-inline: 12px; }
/* one action style for task rows everywhere: icon buttons, the words in a tip and for screen readers */
.md7-cb { width: 36px; height: 36px !important; min-height: 36px !important; padding: 0 !important; flex: none; justify-content: center; }
.md7-cb > span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
.md7-side .rw7.tight { grid-template-columns: 32px minmax(0, 1fr) auto; }
.md7-side .rw7.tight .rw7-go { grid-column: auto; }
/* Waiting on the team: compact link rows, the count first */
.md7-wg { padding-inline: 12px; }
.md7-wgs { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px 24px; align-items: start; }
.md7-wg h3 { margin: 0 0 4px; font-size: var(--t1); font-weight: 600; color: var(--muted); }
.md7-wl { list-style: none; margin: 0; padding: 0; }
.md7-wl li + li { border-top: 1px solid var(--line); }
.md7-wa { display: grid; grid-template-columns: 30px minmax(0, 1fr) 16px; align-items: center; gap: 10px; padding: 9px 4px; margin: 0 -4px; border-radius: 10px; color: var(--ink); text-decoration: none; }
@media (hover: hover) { a.md7-wa:hover { background: var(--act-bg); } }
a.md7-wa:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }
.md7-wn { font-family: var(--display); font-size: 22px; font-weight: 700; letter-spacing: -.02em; line-height: 1; font-variant-numeric: tabular-nums; text-align: left; }
.md7-wt { display: flex; flex-direction: column; gap: 2px; min-width: 0; font-size: var(--t2); line-height: 1.3; }
.md7-wt small { font-size: var(--t1); color: var(--muted); }
.md7-wgo { width: 16px; height: 16px; color: var(--muted); }
.md7-ring b { font-size: 48px; line-height: 1; font-weight: 600; letter-spacing: -.02em; color: var(--ember); font-variant-numeric: tabular-nums; }
.md7-nt { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.md7-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.md7-arc { transition: stroke-dasharray .9s cubic-bezier(.2, .8, .2, 1); }
@media (prefers-reduced-motion: reduce) { .md7-arc { transition: none; } }
@media (max-width: 1100px) { .md7-top { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 1100px) { .md7-cols { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 767px) { .md7-needs .md7-sub { margin-left: -42px; } .md7-st { display: flex; flex-direction: column; gap: 2px; flex: 1; } .md7-stm { display: flex; gap: 8px; } .md7-stm small, .md7-stm small:first-child, .md7-stm small + small { margin-left: 0; } .md7-hero.l7-hero { padding: 20px; } .md7 .md7-sub li { flex-direction: row !important; align-items: center !important; } .md7-side .rw7 { grid-template-columns: 32px minmax(0, 1fr) auto; } .md7-side .rw7.nomark { grid-template-columns: minmax(0, 1fr) auto; } .md7-side .rw7-go { grid-column: auto; } .md7-side .rw7.nomark .rw7-go { grid-column: auto; } .md7-when .l7-segc button { padding: 0 6px; font-size: var(--t1); } .md7-tr > .l7-btn { padding: 0 10px; } .md7-hero { padding: 20px 16px; } .md7-hero .md7-acts { flex-wrap: nowrap; } .md7-hero .md7-ring, .md7-hero .md7-ring svg { width: 112px; height: 112px; } .md7-hero .md7-ring b { font-size: 44px; } .md7-ra { flex-wrap: nowrap; } .md7-top { grid-template-columns: minmax(0, 1fr); } .md7-ring { width: 96px; height: 96px; } .md7-ring svg { width: 96px; height: 96px; } .md7-ring b { font-size: 38px; } }
`);
}
