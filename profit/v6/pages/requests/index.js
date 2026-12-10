/* Requests: everything between the team and one client, and the conversation under each item.
   The page's one question: who owes whom an answer? Its job: read the thread and answer it here.

   Its own shape (an inbox, DESIGN 5i): the answer line, then the Open / Done / All switch, then two panes on a desk
   (the list on the left, the open thread on the right) and the list alone on a phone, where an item opens as a sheet.
   The open item rides in the address (?item=<id>), so Agency > Clients "Answer" and the bell open it straight away.

   Reads: account-health GET /api/requests?act=<brand> (requests.js; a client login reads only its own brand there,
   and the router never opens another brand's address). Writes, through write.js:
     requests.reply   both sides                              { act, id, text }
     requests.decide  a client login, on an open approval     { act, id, decision: approved | changes, note }
     requests.done    the team: Mark done, Open again         { act, id, done }
     requests.new     a client login: Ask the team            { act, kind: 'request', title, text, link }
   The worker checks each one again (brandguard.js + requests.js). See as client only looks.
   Sample mode: sample.js, and write.js answers every write { ok, sample } without sending. */

import { h, ic } from '../../kit/v7-dom.js';
import { addStyles } from '../../kit.js';
import { APP_NAME } from '../../config.js';
import { card, btn, seg, stateBox, sheet7, toast7, pageAsk, skeleton7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { write } from '../../write.js';
import { localDate } from '../../window.js';
import { session } from '../../session.js';
import { requestsModel, threadOf, stateOf, canDo, canAsk, shownBy, applyLocal, ageWords, dayWord, KIND_TEAM, KIND_CLIENT, WHAT, FILTERS } from './model.js';
import { sampleRequests } from './sample.js';

const CSS = `
.l7.rq7 { display: flex; flex-direction: column; gap: 16px; min-width: 0; padding-top: 8px; }
.rq7 .l7-ask { margin: 0; }
.rq7-say { margin: 0; font: 600 var(--t4, 20px)/1.3 var(--display, inherit); color: var(--ink); max-width: 60ch; }
.rq7-bar { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.rq7-bar .sp { flex: 1; }
.rq7-panes { display: grid; grid-template-columns: minmax(300px, 5fr) minmax(0, 7fr); gap: var(--gap, 24px); align-items: start; }
.rq7-panes > .l7-card { min-width: 0; }
@media (max-width: 900px) { .rq7-panes { grid-template-columns: 1fr; } .rq7-pane { display: none; } }
.rq7-list { display: flex; flex-direction: column; padding: 0 8px 8px; }
.rq7-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 12px; align-items: start; width: 100%; text-align: left; padding: 12px; border: 0; border-radius: var(--r3, 14px); background: none; color: var(--ink); font: inherit; cursor: pointer; }
.rq7-row + .rq7-row { margin-top: 2px; }
.rq7-row:hover { background: color-mix(in oklab, var(--ink) 5%, transparent); }
.rq7-row[aria-current="true"] { background: color-mix(in oklab, var(--ember) 12%, transparent); box-shadow: inset 3px 0 0 var(--ember); }
.rq7-row:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }
.rq7-row b { font-weight: 600; overflow-wrap: anywhere; }
.rq7-row small { grid-column: 1; color: var(--muted); font-size: var(--t2, 13px); }
.rq7-row .l7-state { grid-row: 1 / span 2; grid-column: 2; align-self: center; }
.rq7-group { margin: 12px 12px 4px; font-size: var(--t1, 12px); font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--muted); }
.rq7-head { display: flex; flex-direction: column; gap: 8px; padding: 0 20px; }
.rq7-head h2 { margin: 0; font: 700 var(--t5, 24px)/1.2 var(--display, inherit); overflow-wrap: anywhere; }
.rq7-kind { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; color: var(--muted); font-size: var(--t2, 13px); }
.rq7-what { margin: 16px 20px 0; padding: 14px 16px; border-radius: var(--r3, 14px); background: var(--sunk, rgba(0,0,0,.04)); display: flex; flex-direction: column; gap: 8px; }
.rq7-what .lab { font-size: var(--t1, 12px); font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; }
.rq7-what .offer { font: 600 var(--t3, 17px)/1.4 var(--display, inherit); white-space: pre-line; }
.rq7-what a { color: var(--ink); font-weight: 600; text-underline-offset: 3px; }
.rq7-ads { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; }
.rq7-ads li { display: flex; justify-content: space-between; gap: 12px; font-size: var(--t2, 13px); }
.rq7-ads li span:last-child { color: var(--muted); white-space: nowrap; }
.rq7-ads li.ok span:last-child { color: var(--good); font-weight: 600; }
.rq7-chat { display: flex; flex-direction: column; gap: 12px; padding: 20px; }
.rq7-msg { max-width: 84%; display: flex; flex-direction: column; gap: 4px; align-self: flex-start; }
.rq7-msg .b { padding: 10px 14px; border-radius: 18px 18px 18px 6px; background: var(--sunk, rgba(0,0,0,.05)); line-height: 1.45; white-space: pre-line; overflow-wrap: anywhere; }
.rq7-msg small { color: var(--muted); font-size: var(--t1, 12px); padding: 0 6px; }
.rq7-msg.me { align-self: flex-end; text-align: right; }
.rq7-msg.me .b { border-radius: 18px 18px 6px 18px; background: linear-gradient(180deg, var(--ember-hi, #F57A2E), var(--ember, #F26411)); color: var(--on-ember, #fff); text-align: left; }
.rq7-none { margin: 0; color: var(--muted); }
.rq7-acts { display: flex; gap: 10px; flex-wrap: wrap; padding: 0 20px; }
.rq7-reply { display: flex; flex-direction: column; gap: 10px; padding: 16px 20px 20px; border-top: 1px solid var(--line); margin-top: 16px; }
.rq7 textarea, .l7-sheet textarea.rq7-ta { width: 100%; box-sizing: border-box; min-height: 88px; padding: 12px 14px; font: inherit; line-height: 1.45; resize: vertical; }
.rq7-reply .row { display: flex; gap: 10px; align-items: center; justify-content: flex-end; flex-wrap: wrap; }
.rq7-reply .row small { flex: 1; color: var(--muted); }
.rq7-form { display: flex; flex-direction: column; gap: 14px; }
.rq7-form label { display: flex; flex-direction: column; gap: 6px; font-weight: 600; }
.rq7-form input { height: 44px; padding: 0 14px; font: inherit; }
.rq7-form .err { color: var(--bad); margin: 0; }
`;

const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setItem(id) {
  const [path] = String(location.hash || '#/').split('?');
  const q = query(); if (id) q.set('item', id); else q.delete('item');
  const s = q.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const stateChip = (it, client) => {
  const s = stateOf(it, client);
  return h('span', { class: 'l7-state' + (s.tone === 'good' ? ' good' : s.tone === 'bad' ? ' bad' : '') }, ic(s.tone === 'good' ? 'check' : s.tone === 'bad' ? 'alert' : 'clock'), s.text);
};
const errText = e => String((e && e.message) || 'No answer from the server.');

/** Read one brand's requests. -> the worker's answer ({ items }) */
export async function readRequests(brand, { fresh = true } = {}) {
  if (isSample()) return sampleRequests(brand.id, localDate(brand.tz || 'America/Chicago'));
  const r = await load('/api/requests?act=' + encodeURIComponent(brand.id), 'ah', { maxAge: 30e3, fresh });
  if (r.error) throw r.error;
  return r.data;
}

let TICKET = 0, ALIVE = false;
const view = { filter: 'open' };

export default {
  title: 'Requests',
  controls: [],
  render(el, ctx) {
    addStyles('rq7-css', CSS);
    const my = ++TICKET; ALIVE = true;
    const root = h('div', { class: 'l7 rq7' }, skeleton7('rows', { n: 5 }));
    el.replaceChildren(root);
    if (!ctx.brand) { root.replaceChildren(stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Requests shows one brand. Pick a brand at the top.' })); return; }
    const run = fresh => readRequests(ctx.brand, { fresh }).then(d => { if (my === TICKET && ALIVE) draw(root, ctx, d, () => run(true)); },
      e => { if (my === TICKET && ALIVE) root.replaceChildren(stateBox({ kind: 'error', title: 'Requests did not load', text: errText(e) + ' Nothing was read, so nothing here is a zero.', action: 'Try again', onAction: () => run(true) })); });
    run(true);
  },
  cleanup() { ALIVE = false; TICKET++; },
};

/** The whole page from one answer. Exported for the tests. */
export function draw(root, ctx, d, reread = () => {}) {
  addStyles('rq7-css', CSS);
  const s = ctx.session || session();
  const client = s.role === 'client' || !!s.asClient;
  const KIND = client ? KIND_CLIENT : KIND_TEAM;
  const name = (ctx.brand && ctx.brand.name) || 'the client';
  const today = localDate((ctx.brand && ctx.brand.tz) || 'America/Chicago');
  const m = requestsModel(d, { client, brandName: name, today });
  ctx.setHead && ctx.setHead({ title: 'Requests' });
  if (m.error) { root.replaceChildren(stateBox({ kind: 'error', title: 'Requests did not answer', text: m.error, action: 'Try again', onAction: reread })); return; }

  const askBtn = canAsk(s) ? btn('Ask the team', { kind: 'yes', icon: 'plus', onClick: () => askSheet(ctx, d, () => draw(root, ctx, d, reread)) }) : null;
  const head = [pageAsk({ q: client ? 'What is waiting between you and the team?' : 'What is waiting between us and ' + name + '?' }), h('p', { class: 'rq7-say' }, m.answer)];
  if (m.empty) {
    root.replaceChildren(...head, askBtn ? h('div', { class: 'rq7-bar' }, askBtn) : null,
      stateBox({ kind: 'empty', title: 'No requests', text: client ? 'Nothing is open, and nothing closed in the last 60 days. Ask the team for anything here.' : 'Nothing is open with ' + name + ', and nothing closed in the last 60 days. Approvals are sent from Production and Approvals.' }));
    return;
  }
  const count = { open: m.us.length + m.them.length, done: m.done.length, all: m.items.length };
  const filterBar = seg({ items: FILTERS.map(f => ({ id: f.id, label: f.label + ' ' + count[f.id] })), value: view.filter, label: 'Show', onChange: id => { view.filter = id; paint(); } });
  const bar = h('div', { class: 'rq7-bar' }, filterBar, h('span', { class: 'sp' }), askBtn);
  const listCard = card({ title: 'Requests', cls: 'rq7-lc', sub: 'Everything between the team and this client, and who owes an answer.' });
  const listBox = h('div', { class: 'rq7-list', role: 'list' });
  listCard.append(listBox);
  const pane = card({ cls: 'rq7-pane' });
  root.replaceChildren(...head, bar, h('div', { class: 'rq7-panes' }, listCard, pane));

  const phone = () => { try { return matchMedia('(max-width: 900px)').matches; } catch { return false; } };
  let openId = query().get('item');
  const redraw = () => draw(root, ctx, d, reread);
  function open(id, { fromList = false } = {}) {
    openId = id; setItem(id);
    const it = m.items.find(x => x.id === id);
    listBox.querySelectorAll('.rq7-row').forEach(r => r.setAttribute('aria-current', String(r.dataset.id === id)));
    if (!it) { pane.replaceChildren(stateBox({ kind: 'empty', title: 'Pick a request', text: 'Its conversation opens here.' })); return; }
    if (fromList && phone()) { sheet7({ title: it.title, body: thread(it, ctx, { client, KIND, today, onSaved: redraw, inSheet: true }), onClose: () => { openId = null; setItem(null); } }); return; }
    pane.replaceChildren(thread(it, ctx, { client, KIND, today, onSaved: redraw }));
  }
  function paint() {
    const shown = shownBy(m, view.filter);
    const groups = view.filter === 'done' ? [['', shown]] : [[client ? 'Waiting for you' : 'Waiting for us', shown.filter(i => i.wait === (client ? 'client' : 'us'))],
      [client ? 'With the team' : 'Waiting for ' + name, shown.filter(i => i.wait === (client ? 'us' : 'client'))], ['Done', shown.filter(i => i.wait === 'done')]];
    const kids = [];
    for (const [label, rows] of groups) {
      if (!rows.length) continue;
      if (label && view.filter !== 'done') kids.push(h('p', { class: 'rq7-group' }, label + ' ' + rows.length));
      for (const it of rows) {
        const meta = [KIND[it.kind] || 'Request', it.what ? WHAT[it.what] : null, it.last ? 'last ' + ageWords(it.last, today) : null].filter(Boolean).join(', ');
        const b = h('button', { type: 'button', class: 'rq7-row', role: 'listitem', 'data-id': it.id, 'aria-current': String(it.id === openId) }, h('b', null, it.title), h('small', null, meta), stateChip(it, client));
        b.addEventListener('click', () => open(it.id, { fromList: true }));
        kids.push(b);
      }
    }
    listBox.replaceChildren(...(kids.length ? kids : [h('p', { class: 'rq7-none', style: 'padding:12px' }, view.filter === 'open' ? 'Nothing open. Everything is answered.' : 'Nothing here.')]));
    /* a desk always shows a thread: the one in the address, else the first in the list */
    if (!phone()) open(shown.some(i => i.id === openId) ? openId : openId && m.items.some(i => i.id === openId) ? openId : (shown[0] || m.items[0]).id);
    else if (openId && m.items.some(i => i.id === openId) && !document.querySelector('.l7-sheet.on')) open(openId, { fromList: true });
  }
  paint();
  ctx.askContext = 'Requests between the team and ' + name + ': ' + m.us.length + ' waiting for the team, ' + m.them.length + ' waiting for the client, ' + m.done.length + ' done in the last 60 days.';
}

/** One item: what it is, the conversation, and what the reader can do. */
export function thread(it, ctx, { client, KIND, today, onSaved, inSheet = false }) {
  const s = ctx.session || session();
  const may = canDo(it, s);
  const act = it.act_id || (ctx.brand && ctx.brand.id);
  const box = h('div', { class: 'rq7-thread' });
  const facts = ['Opened ' + dayWord(it.created_at) + ' by ' + (it.by || 'the team'), it.decided_at ? 'answered ' + dayWord(it.decided_at) + (it.decided_by ? ' by ' + it.decided_by : '') : null].filter(Boolean).join(', ');
  box.append(h('div', { class: 'rq7-head' },
    inSheet ? null : h('h2', null, it.title),
    h('div', { class: 'rq7-kind' }, stateChip(it, client), h('span', null, [KIND[it.kind] || 'Request', it.what ? (WHAT[it.what] || '').toLowerCase() : null].filter(Boolean).join(', ')), h('span', null, facts + '.'))));

  /* what is being approved, when it is more than words */
  const what = [];
  if (it.what === 'offer' && it.body) what.push(h('span', { class: 'lab' }, 'The offer'), h('span', { class: 'offer' }, it.body));
  if (it.date) what.push(h('span', { class: 'lab' }, 'The date'), h('span', null, it.date.name + ', ' + dayWord(it.date.start) + (it.date.end ? ' to ' + dayWord(it.date.end) : '') + (it.date.offer ? '. ' + it.date.offer : '')));
  if (Array.isArray(it.ads) && it.ads.length) {
    const okN = it.ads.filter(a => a.approved).length;
    what.push(h('span', { class: 'lab' }, 'The ads, ' + okN + ' of ' + it.ads.length + ' approved'),
      h('ul', { class: 'rq7-ads' }, it.ads.map((a, i) => h('li', { class: a.approved ? 'ok' : '' }, h('span', null, a.headline || 'Ad ' + (i + 1)), h('span', null, a.approved ? 'Approved' : 'Not yet')))));
  }
  const safe = /^https?:\/\//i.test(String(it.link || '')) ? it.link : null;
  if (safe) what.push(h('a', { href: safe, target: '_blank', rel: 'noopener noreferrer' }, it.what === 'link' ? 'Open what to approve' : 'Open the link', ic('external')));
  if (what.length) box.append(h('div', { class: 'rq7-what' }, ...what));

  /* the conversation; the reader's own side on the right */
  const msgs = threadOf(it).filter(mm => !(it.what === 'offer' && mm.text === it.body));
  const chat = h('div', { class: 'rq7-chat', 'aria-label': 'The conversation' },
    msgs.length ? msgs.map(mm => h('div', { class: 'rq7-msg' + ((client ? !mm.team : mm.team) ? ' me' : '') }, h('span', { class: 'b' }, mm.text), h('small', null, mm.by + (mm.at ? ', ' + dayWord(mm.at) : ''))))
      : h('p', { class: 'rq7-none' }, 'No messages yet.'));
  box.append(chat);

  const busy = on => box.querySelectorAll('button, textarea').forEach(b => { b.disabled = on; });
  const save = async (name, body, what, local, ok) => {
    busy(true);
    try {
      const r = await write(name, { act, id: it.id, ...body });
      applyLocal(it, what, { ...local, who: client ? 'You' : (s.me && s.me.name) || 'The team', team: !client });
      toast7({ text: r && r.sample ? 'Sample: nothing was sent' : ok });
      onSaved && onSaved();
      if (inSheet) { try { document.querySelector('.l7-sheet .l7-x').click(); } catch {} }
    } catch (e) { busy(false); toast7({ text: 'Not saved: ' + errText(e), ms: 6000 }); }
  };

  /* Approve or Ask for changes (a client login on an open approval) */
  if (may.decide) {
    const note = h('textarea', { class: 'rq7-ta', rows: '3', placeholder: 'What would you like changed?', 'aria-label': 'What would you like changed', hidden: '' });
    let asking = false;
    const yes = btn('Approve', { kind: 'yes', icon: 'check', onClick: () => save('requests.decide', { decision: 'approved' }, 'decide', { decision: 'approved' }, 'Approved. The team sees it now.') });
    const ch = btn('Ask for changes', { onClick: () => {
      if (!asking) { asking = true; note.hidden = false; note.removeAttribute('hidden'); note.focus(); ch.querySelector('span').textContent = 'Send the changes'; return; }
      const t = note.value.trim(); if (!t) { note.focus(); return; }
      save('requests.decide', { decision: 'changes', note: t }, 'decide', { decision: 'changes', text: t }, 'Sent to the team.');
    } });
    box.append(h('div', { class: 'rq7-acts' }, yes, ch), h('div', { class: 'rq7-acts', style: 'margin-top:10px' }, note));
  }
  /* Mark done / Open again (the team) */
  if (may.done || may.reopen) box.append(h('div', { class: 'rq7-acts' }, may.done
    ? btn('Mark done', { icon: 'check', onClick: () => save('requests.done', { done: true }, 'done', {}, 'Marked done.') })
    : btn('Open again', { icon: 'undo', onClick: () => save('requests.done', { done: false }, 'reopen', {}, 'Open again.') })));

  /* reply */
  if (may.reply) {
    const ta = h('textarea', { class: 'rq7-ta', rows: '3', maxlength: '4000', placeholder: client ? 'Write to the team' : 'Write to ' + ((ctx.brand && ctx.brand.name) || 'the client'), 'aria-label': 'Your reply' });
    const send = btn('Send', { kind: 'yes', icon: 'send', onClick: () => { const t = ta.value.trim(); if (!t) { ta.focus(); return; } save('requests.reply', { text: t }, 'reply', { text: t }, 'Sent.'); } });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send.click(); } });
    box.append(h('div', { class: 'rq7-reply' }, ta, h('div', { class: 'row' }, h('small', null, client ? 'The team gets it in Slack.' : 'They see it here next time they open ' + APP_NAME + '.'), send)));
  } else if (s.asClient) box.append(h('p', { class: 'rq7-none', style: 'padding:16px 20px' }, 'See as client only looks. Go back to your own view to answer.'));
  return box;
}

/** Ask the team for something (a client login). */
function askSheet(ctx, d, onSaved) {
  const title = h('input', { type: 'text', maxlength: '140', placeholder: 'For example: Add the gift card to the December ads', 'aria-label': 'What you need, in a few words' });
  const text = h('textarea', { class: 'rq7-ta', rows: '5', maxlength: '4000', placeholder: 'Tell us what you need and by when.', 'aria-label': 'The details' });
  const link = h('input', { type: 'url', placeholder: 'https://', 'aria-label': 'A link, if you have one' });
  const err = h('p', { class: 'err', role: 'alert' });
  let sh = null;
  const go = btn('Send to the team', { kind: 'yes', icon: 'send', onClick: async () => {
    const t = title.value.trim(), x = text.value.trim(), l = link.value.trim();
    if (!t) { err.textContent = 'Give it a short title.'; title.focus(); return; }
    if (!x) { err.textContent = 'Say what you need.'; text.focus(); return; }
    if (l && !/^https?:\/\//i.test(l)) { err.textContent = 'Paste the full link, starting with https://'; link.focus(); return; }
    go.disabled = true; err.textContent = '';
    try {
      const r = await write('requests.new', { act: ctx.brand.id, kind: 'request', title: t, text: x, ...(l ? { link: l } : {}) });
      const at = new Date().toISOString();
      d.items.unshift({ id: (r && r.id) || 'rq_new_' + Date.now(), act_id: ctx.brand.id, brand: ctx.brand.name, kind: 'request', title: t, body: x, link: l, status: 'open', by: 'You', by_role: 'client', created_at: at, updated_at: at, thread: [] });
      toast7({ text: r && r.sample ? 'Sample: nothing was sent' : 'Sent. The team has it.' });
      sh && sh.close(); onSaved();
    } catch (e) { go.disabled = false; err.textContent = 'Not sent: ' + errText(e); }
  } });
  sh = sheet7({ title: 'Ask the team', body: h('div', { class: 'rq7-form' },
    h('label', null, 'What you need', title), h('label', null, 'The details', text), h('label', null, 'A link (optional)', link), err, h('div', null, go)) });
  setTimeout(() => { try { title.focus(); } catch {} }, 50);
}
