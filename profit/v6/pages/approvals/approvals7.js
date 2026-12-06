/* Agency > Approvals on the v7 design system (profit/DESIGN.md 5i). Drawn by index.js render() when isV7().
   One question: what is waiting on a yes? One job: clear Monday's sends from this page alone.

   Top to bottom, in the order they get cleared:
     ask + kind tiles   the answer line; each tile filters to its kind (tap again for everything)
     Ready to send      dailies and reports that can go now: Send (sheet, the second tap sends), Edit, Do not send,
                        and one ember "Send all N" that lists every one first and sends them one after another
     Needs a read       reports whose How we read it is not approved: Write the read opens the editor here
                        (pages/reports/panel.js makeActions: draft, save, approve and send), no trip to Reports
     Check first        held numbers (Send asks twice), brands with no client channel (team post only), team posts
     Elsewhere          ad suggestions, creative, client asks, held client messages: each links where it is done
   Writes are the same named writes as the v6 page (send.js, panel.js); the sample world answers them (sample.js). */

import { h } from '../../kit/v7-dom.js';
import { card, tile, btn, sheet7, toast7, stateBox, stateChip, pageAsk, rise } from '../../kit/v7.js';
import { confirm as confirmBox } from '../../kit/overlay.js';
import { session } from '../../session.js';
import { approvalsModel, canAct, canSkip, KINDS, TYPE, typeOf, titleOf, nameOf, statusOf, subOf, ageDays, ageText, readApproved, POSTED_LINE, laneOf, batchOf } from './model.js';
import { sender, slackParts, pressOnce, editOnce, skipOnce } from './send.js';
import { readBrief, readReport, readStatus, channelName } from './reads.js';
import { makeActions, MAX_READ, AI_NOTE } from '../reports/panel.js';
import { addAgency7Css } from './style7.js';

const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setQ(patch) {
  const [path] = String(location.hash || '#/').split('?');
  const q = query();
  for (const [k, v] of Object.entries(patch)) { if (v == null || v === '' || v === 'all') q.delete(k); else q.set(k, v); }
  const s = q.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const errText = e => (e && e.message) || 'No answer from the server.';
const post = text => h('div', { class: 'ag7-post' }, slackParts(text).map(p => (p.t === 'b' ? h('b', null, p.s) : p.t === 'u' ? h('u', null, p.s) : p.s)));
const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
const Cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const confirm = o => confirmBox(o);
/* replaceChildren would write a null as the text "null" */
const fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter(k => k != null && k !== false));

let P = null;   // { el, answers, today, posted }

export function renderApprovalsV7(el, ctx, d) {
  addAgency7Css();
  ctx.setHead({ title: 'Approvals' });
  P = { el, ctx, answers: d.answers, today: d.today, posted: new Set() };
  draw();
  return () => { P = null; };
}
export const redrawApprovalsV7 = () => draw();

function draw() {
  if (!P) return;
  const { el, answers, today } = P;
  const s = session();
  const brands = s.brands || [];
  const q = query();
  const kind = KINDS.some(k => k.id === q.get('kind')) ? q.get('kind') : 'all';
  const brand = q.get('brand') || null;
  const m = approvalsModel({ ...answers, posted: P.posted }, { brands, today, kind, brand });
  const act = canAct(s);
  const brandObj = brand ? brands.find(b => b.slug === brand || b.id === brand) : null;
  const colorOf = id => ((brands.find(b => b.id === id) || {}).color) || null;

  const sends = m.groups.flatMap(g => g.entries.filter(e => e.type === 'send'));
  const others = m.groups.flatMap(g => g.entries.filter(e => e.type !== 'send'));
  const ready = sends.filter(i => laneOf(i) === 'ready'), reads = sends.filter(i => laneOf(i) === 'read'), check = sends.filter(i => laneOf(i) === 'check');

  /* the answer line: what is here, in the order to clear it */
  const parts = [ready.length ? many(ready.length, 'ready to send', 'ready to send') : null, reads.length ? many(reads.length, 'report needs a read', 'reports need a read') : null,
    check.length ? many(check.length, 'to check first', 'to check first') : null, others.length ? many(others.length, 'waiting elsewhere', 'waiting elsewhere') : null].filter(Boolean);
  const a = parts.length ? Cap(parts.join(', ')) + '.' : 'Nothing waits on a yes.';
  const page = h('div', { class: 'l7 ag7' });
  page.append(pageAsk({ q: 'What is waiting on a yes?', a: brandObj ? brandObj.name + ': ' + a : a }));

  /* kind tiles: tap to show only that kind */
  const tiles = h('div', { class: 'ag7-tiles', role: 'group', 'aria-label': 'Waiting by kind' }, m.summary.map(c => {
    const on = kind === c.kind && kind !== 'all';
    const t = tile({ label: c.label, text: String(c.value), cls: 'ag7-kt' + (on ? ' on' : '') + (c.value ? '' : ' zero'), aria: c.label + ': ' + c.value + (on ? ', showing only these' : ', tap to show only these'),
      onClick: () => { setQ({ kind: on ? 'all' : c.kind }); draw(); } });
    t.setAttribute('aria-pressed', String(on));
    return t;
  }));
  page.append(rise(tiles, 0));
  if (brand || kind !== 'all') {
    page.append(h('div', { class: 'ag7-filter' },
      h('span', null, 'Showing ' + [kind !== 'all' ? (KINDS.find(k => k.id === kind) || {}).label : null, brandObj ? brandObj.name : brand].filter(Boolean).join(', ')),
      btn('Show everything', { kind: 'quiet', icon: 'close', onClick: () => { setQ({ kind: null, brand: null }); draw(); } })));
  }
  if (m.failed.length) page.append(h('p', { class: 'ag7-warn', role: 'status' }, 'Not read just now, so left out: ' + m.failed.join(', ') + '.'));

  const showMsgs = kind === 'all' || kind === 'messages';
  const grid = h('div', { class: 'ag7-grid' });
  if (showMsgs) {
    /* Ready to send, with the one batch button in its head */
    const batch = act ? batchOf(ready) : [];
    P.ready = batch.length > 1 ? ready : [];
    const head = batch.length > 1 ? btn('Send all ' + batch.length, { kind: 'yes', icon: 'send', onClick: () => sendAll(batch) }) : null;
    if (head) head.classList.add('ag7-headbtn');
    const rc = card({ title: 'Ready to send', head, cls: 'ag7-ready' });
    rc.append(ready.length ? h('div', { class: 'ag7-rows' }, ready.map(i => sendRow(i, m, act, colorOf))) : stateBox({ kind: 'empty', title: 'Nothing ready', text: reads.length || check.length ? 'What is left needs a read or a check first.' : 'Every daily update and report is sent or marked Do not send.' }));
    const side = h('div', { class: 'ag7-col' });
    if (reads.length) { const c = card({ title: 'Needs a read first', answer: 'A report goes to the client only with an approved read. Write it here.' }); c.append(h('div', { class: 'ag7-rows' }, reads.map(i => readRow(i, m, act, colorOf)))); side.append(c); }
    if (check.length) { const c = card({ title: 'Check first' }); c.append(h('div', { class: 'ag7-rows' }, check.map(i => sendRow(i, m, act, colorOf)))); side.append(c); }
    if (side.childNodes.length) { rc.classList.add('ag7-w7'); side.classList.add('ag7-w5'); grid.append(rc, side); }
    else { rc.classList.add('ag7-w12'); grid.append(rc); }
  }
  if (others.length) {
    const c = card({ title: 'Waiting elsewhere', answer: 'These are done on their own page. Each button opens it.', cls: 'ag7-w12' });
    c.append(h('div', { class: 'ag7-rows two' }, others.map(r => otherRow(r, colorOf))));
    grid.append(c);
  } else if (!showMsgs) {
    grid.append(h('div', { class: 'ag7-w12' }, stateBox({ kind: 'filtered', title: 'Nothing of this kind', text: 'Nothing here waits for a yes.' })));
  }
  page.append(rise(grid, 1));
  el.replaceChildren(page);
}

/* ---------- rows ---------- */
function brandTag(name, color) {
  return h('span', { class: 'ag7-brand' }, h('i', { style: color ? `--dot:${color}` : null, 'aria-hidden': 'true' }), h('span', null, name || 'Across brands'));
}
function age(since) {
  const n = ageDays(since, P.today);
  return h('span', { class: 'ag7-age' + (n != null && n > 3 ? ' old' : ''), title: since ? 'Waiting since ' + since : null }, ageText(n));
}
function sendRow(i, m, act, colorOf) {
  const st = statusOf(i);
  const done = what => changed(i, what);
  const acts = act ? h('div', { class: 'ag7-acts' },
    btn(i.none ? 'Team post' : 'Send', { kind: laneOf(i) === 'ready' && !batchOf(P.ready || []).length ? 'yes' : '', onClick: () => sendSheet(i, done) }),
    !i.none && i.kind === 'brief' ? btn('Edit', { onClick: () => editSheet(i, done) }) : null,
    i.kind === 'report' ? btn('Read', { onClick: () => readSheet(i, done) }) : null,
    canSkip(i, m.canSkipReports) ? btn('Do not send', { kind: 'quiet', onClick: skipIt(i, done) }) : null) : h('div', { class: 'ag7-acts' }, stateChip(null, st.text));
  return h('div', { class: 'ag7-row' },
    h('div', { class: 'ag7-what' },
      h('div', { class: 'ag7-top' }, brandTag(i.brand, colorOf(i.act_id)), h('span', { class: 'ag7-type' }, TYPE[typeOf(i)]), age(String(i.drafted_at || i.day || '').slice(0, 10))),
      h('b', null, titleOf(i)),
      h('small', { class: i.hold || i.status === 'error' ? 'warn' : null }, i.hold || i.status === 'error' || i.none || i.posted ? st.text + '. ' + subOf(i) : subOf(i))),
    acts);
}
function readRow(i, m, act, colorOf) {
  const drafted = i.read && i.read.status === 'drafted';
  const done = what => changed(i, what);
  return h('div', { class: 'ag7-row' },
    h('div', { class: 'ag7-what' },
      h('div', { class: 'ag7-top' }, brandTag(i.brand, colorOf(i.act_id)), h('span', { class: 'ag7-type' }, TYPE[typeOf(i)]), age(String(i.drafted_at || i.day || '').slice(0, 10))),
      h('b', null, titleOf(i)),
      h('small', null, drafted ? 'A read is drafted. Check it and approve.' : 'No read yet. Draft one from the numbers or write your own.')),
    act ? h('div', { class: 'ag7-acts' }, btn(drafted ? 'Approve the read' : 'Write the read', { kind: 'yes', onClick: () => readSheet(i, done) }),
      canSkip(i, m.canSkipReports) ? btn('Do not send', { kind: 'quiet', onClick: skipIt(i, done) }) : null) : h('div', { class: 'ag7-acts' }, stateChip(null, statusOf(i).text)));
}
function otherRow(r, colorOf) {
  const KW = { suggestions: 'Ad suggestions', review: 'Creative', load: 'Creative', asks: 'Client asks', held: 'Held message' };
  const go = h('a', { class: 'l7-btn', href: r.btn.href }, h('span', null, r.btn.label));
  return h('div', { class: 'ag7-row' },
    h('div', { class: 'ag7-what' },
      h('div', { class: 'ag7-top' }, brandTag(r.brand || (r.act_id ? '' : 'Across brands'), colorOf(r.act_id)), h('span', { class: 'ag7-type' }, KW[r.kind] || r.kind), r.since ? age(r.since) : null),
      h('b', null, r.title), r.sub ? h('small', null, r.sub) : null),
    h('div', { class: 'ag7-acts' }, go));
}

/** After a write: the answers this page holds change, the page draws again in place (no reload, no scroll). */
function changed(i, what) {
  if (!P) return;
  const a = P.answers;
  const rep = () => ((a.reports && a.reports.rows) || []).find(x => x.act_id === i.act_id && x.period === i.period && x.period_start === i.day);
  if (what === 'team') P.posted.add(i.key);
  if (what === 'approved') { const r = rep(); if (r) r.read_status = 'approved'; }
  if (what === 'drafted') { const r = rep(); if (r && r.read_status !== 'approved') r.read_status = 'drafted'; }
  if (what === 'sent' || what === 'skipped') {
    const status = what === 'sent' ? 'sent' : 'skipped';
    if (i.kind === 'brief') { const r = ((a.briefs && a.briefs.rows) || []).find(x => x.act_id === i.act_id && x.date === i.day); if (r) r.status = status; }
    else { const r = rep(); if (r) { r.status = status; if (what === 'sent') r.read_status = 'approved'; } }
    try { window.dispatchEvent(new CustomEvent('lx:waiting', { detail: { what, key: i.key } })); } catch {}
  }
  draw();
}

/* ---------- Send one ---------- */
function sheetBody() { return h('div', { class: 'ag7-sheet' }, h('p', { class: 'ag7-note' }, 'Reading it...')); }
function sendSheet(i, done) {
  const body = sheetBody();
  const sh = sheet7({ title: (i.none ? 'Post the ' : 'Send the ') + nameOf(i) + '?', body });
  const close = () => sh.close();
  (async () => {
    let txt, where;
    try { [txt, where] = await Promise.all([i.kind === 'brief' ? readBrief(i) : readReport(i), channelName(i).catch(() => null)]); }
    catch (e) { return fill(body, h('p', { class: 'ag7-err' }, 'Could not read it: ' + errText(e)), h('div', { class: 'l7-sh-acts' }, btn('Close', { onClick: close }))); }
    if (i.kind === 'brief' && txt && txt.sent) return fill(body, h('p', null, 'This one was already sent. It cannot be sent again.'), post(txt.text), h('div', { class: 'l7-sh-acts' }, btn('Close', { onClick: close })));
    const brand = i.brand || 'this brand';
    const s = sender(i, { brands: session().brands });
    const err = h('div');
    if (s.plan.go === 'team') {
      const team = btn('Post in the team channel', { kind: 'yes' });
      const press = pressOnce(s);
      team.addEventListener('click', async () => {
        team.disabled = true; err.replaceChildren();
        try { const r = await press(); if (r.busy) return; close(); toast7({ text: POSTED_LINE }); done('team'); }
        catch (e) { team.disabled = false; err.replaceChildren(h('p', { class: 'ag7-err' }, 'Not posted: ' + errText(e))); }
      });
      const text = i.kind === 'brief' ? txt.text : txt.post || txt.summary;
      return fill(body, h('p', null, h('b', null, brand + ' has no client channel. '), 'Nothing can go to the client from here. Set a client channel in the brand\'s settings first.'),
        h('p', { class: 'ag7-note' }, 'You can post it in the brand\'s team channel instead. The client does not see that.'), text ? post(text) : null, err, h('div', { class: 'l7-sh-acts' }, team, btn('Close', { kind: 'quiet', onClick: close })));
    }
    const lines = [
      i.hold ? h('p', { class: 'ag7-hold' }, i.hold + '. Check the numbers before this goes to the client.') : null,
      h('p', null, h('b', null, brand + '. '), 'Posts in the client\'s channel' + (where ? ', ' + where : '') + ', under your name. Everyone in that channel sees it.'),
    ];
    if (i.kind === 'brief') lines.push(h('p', { class: 'ag7-lab' }, 'What the client gets'), post(txt.text || ''), h('p', { class: 'ag7-note' }, 'The full numbers go in one reply under it.' + (txt.edited ? ' This post was edited by hand.' : '')));
    else {
      if (txt.post) lines.push(h('p', { class: 'ag7-lab' }, 'What the client gets'), post(txt.post));
      else lines.push(h('p', { class: 'ag7-note' }, 'The post opens with how we read it, then the numbers, the platforms and a link to the full report. It is built when it sends.'));
      if (txt.summary && !txt.post) lines.push(h('p', { class: 'ag7-lab' }, 'How we read it'), post(txt.summary));
      lines.push(h('p', { class: 'ag7-note' }, 'Once sent, the report is frozen for good.'));
    }
    const empty1 = i.kind === 'brief' && !String(txt.text || '').trim();
    const sendB = btn('Send it now', { kind: 'yes', icon: 'send', disabled: empty1 });
    const editB = i.kind === 'brief' ? btn('Edit first', { onClick: () => { close(); editSheet(i, done); } }) : btn('Change the read', { onClick: () => { close(); readSheet(i, done); } });
    const all = [sendB, editB];
    const lock = on => all.forEach(b => { b.disabled = on; });
    const press = pressOnce(s);
    sendB.addEventListener('click', async () => {
      if (empty1) return;
      lock(true); err.replaceChildren();
      try {
        const r = await press();
        if (r.busy) return;
        if (r.ask) { lock(false); const l = sendB.querySelector('span'); if (l) l.textContent = 'Send anyway'; err.replaceChildren(h('p', { class: 'ag7-hold' }, i.hold + '. Tap Send anyway to send it as it is.')); return; }
        if (r.open) { close(); readSheet(i, done); return; }
        close(); toast7({ text: 'Sent to ' + brand + (where ? ', ' + where : '') }); done('sent');
      } catch (e) { lock(false); err.replaceChildren(h('p', { class: 'ag7-err' }, 'Not sent: ' + errText(e))); }
    });
    fill(body, ...lines.filter(Boolean), err, h('div', { class: 'l7-sh-acts' }, sendB, editB, btn('Not now', { kind: 'quiet', onClick: close })));
  })();
}

/* ---------- Send all: one list, one tap, sent one after another ---------- */
function sendAll(list) {
  const body = h('div', { class: 'ag7-sheet' });
  const sh = sheet7({ title: 'Send ' + many(list.length, 'message') + ' now?', body });
  const rows = list.map(i => ({ i, st: h('span', { class: 'ag7-bst' }, 'Waiting') }));
  const listEl = h('ol', { class: 'ag7-blist' }, rows.map(r => h('li', null, h('div', null, h('b', null, r.i.brand || ''), h('small', null, titleOf(r.i) + (r.i.kind === 'report' ? ', read approved' : ''))), r.st)));
  const go = btn('Send all ' + list.length, { kind: 'yes', icon: 'send' });
  const back = btn('Not now', { kind: 'quiet', onClick: () => sh.close() });
  const msg = h('div');
  body.append(h('p', null, 'Each one posts in its own client\'s channel, under your name, exactly as drafted. Reports freeze once sent.'), listEl, msg, h('div', { class: 'l7-sh-acts' }, go, back));
  let ran = false;
  go.addEventListener('click', async () => {
    if (ran) return; ran = true; go.disabled = true; back.disabled = true;
    let ok = 0; const bad = [];
    for (const r of rows) {
      r.st.textContent = 'Sending'; r.st.className = 'ag7-bst on';
      try {
        const res = await sender(r.i, { brands: session().brands }).press();
        if (res.ask || res.open) throw new Error('needs a look first');
        ok++; r.st.textContent = 'Sent'; r.st.className = 'ag7-bst good';
        changed(r.i, 'sent');
      } catch (e) { bad.push(r.i); r.st.textContent = 'Not sent'; r.st.className = 'ag7-bst bad'; r.st.title = errText(e); }
    }
    back.disabled = false;
    const l = back.querySelector('span'); if (l) l.textContent = 'Close';
    if (!bad.length) { sh.close(); toast7({ text: 'Sent ' + many(ok, 'message') }); return; }
    msg.replaceChildren(h('p', { class: 'ag7-err' }, 'Sent ' + ok + ' of ' + list.length + '. Not sent: ' + bad.map(i => (i.brand || '') + ', ' + titleOf(i)).join('; ') + '. They stay in Ready to send.'));
  });
}

/* ---------- Edit a daily's client post ---------- */
function editSheet(i, done) {
  const body = sheetBody();
  const sh = sheet7({ title: 'Edit the client post, ' + (i.brand || ''), body });
  const close = () => sh.close();
  (async () => {
    let txt;
    try { txt = await readBrief(i); }
    catch (e) { return fill(body, h('p', { class: 'ag7-err' }, 'Could not read it: ' + errText(e)), h('div', { class: 'l7-sh-acts' }, btn('Close', { onClick: close }))); }
    if (txt.sent) return fill(body, h('p', null, 'This one was already sent, so it is a record of what the client got.'), post(txt.text));
    if (txt.editable === false) return fill(body, h('p', null, 'This brand has no client channel, so there is no client post to edit.'), h('div', { class: 'l7-sh-acts' }, btn('Close', { onClick: close })));
    const ta = h('textarea', { class: 'ag7-ta', 'aria-label': 'The client post', rows: '9' });
    ta.value = txt.text || '';
    const err = h('div');
    const write1 = editOnce(i);
    const save = btn('Save, then send', { kind: 'yes' }), only = btn('Save only');
    const reset = txt.edited ? btn('Back to the built post', { kind: 'quiet' }) : null;
    const bs = [save, only, reset].filter(Boolean);
    const run = async (then, resetIt) => {
      if (!resetIt && !ta.value.trim()) { err.replaceChildren(h('p', { class: 'ag7-err' }, 'The post cannot be empty.')); return; }
      bs.forEach(b => { b.disabled = true; }); err.replaceChildren();
      try {
        const r = await write1({ text: ta.value, reset: !!resetIt });
        if (r && r.busy) return;
        close(); toast7({ text: resetIt ? 'Back to the built post' : 'Saved' }); done('edited');
        if (then) sendSheet(i, done);
      } catch (e) { bs.forEach(b => { b.disabled = false; }); err.replaceChildren(h('p', { class: 'ag7-err' }, 'Not saved: ' + errText(e))); }
    };
    save.addEventListener('click', () => run(true));
    only.addEventListener('click', () => run(false));
    if (reset) reset.addEventListener('click', () => run(false, true));
    fill(body, h('p', { class: 'ag7-note' }, 'This is what the client gets, word for word. The numbers reply under it stays as it is.'), ta, err, h('div', { class: 'l7-sh-acts' }, ...bs, btn('Cancel', { kind: 'quiet', onClick: close })));
    setTimeout(() => { try { ta.focus(); } catch {} }, 30);
  })();
}

/* ---------- How we read it, written and approved right here ---------- */
function readSheet(i, done) {
  const body = sheetBody();
  const sh = sheet7({ title: 'How we read it: ' + (i.brand ? i.brand + ', ' : '') + titleOf(i), body, wide: true });
  const close = () => sh.close();
  (async () => {
    let rd, rep, where;
    try { [rd, rep, where] = await Promise.all([readStatus(i), readReport(i).catch(() => ({ summary: '' })), channelName(i).catch(() => null)]); }
    catch (e) { return fill(body, h('p', { class: 'ag7-err' }, 'Could not read it: ' + errText(e)), h('div', { class: 'l7-sh-acts' }, btn('Close', { onClick: close }))); }
    const approved = rd.status === 'approved';
    const ask = h('div');
    const acts = makeActions({ act: i.act_id, period: i.period, start: i.day, channel: where, confirm: askIn(ask), approved, notes0: '' });
    const ta = h('textarea', { class: 'ag7-ta', 'aria-label': 'How we read it', rows: '8', maxlength: String(MAX_READ) });
    ta.value = rd.draft || rd.read_text || '';
    const count = h('span', { class: 'ag7-count' });
    const cnt = () => { count.textContent = ta.value.length + ' of ' + MAX_READ; };
    ta.addEventListener('input', cnt); cnt();
    const err = h('div');
    const draftB = btn(ta.value.trim() ? 'Draft it again' : 'Draft it for me', { icon: 'sparkle' });
    const saveB = btn('Save', { kind: 'quiet' });
    const goB = btn(i.none ? 'Approve and post to the team' : 'Approve and send', { kind: 'yes', icon: 'send' });
    const okB = i.none ? null : btn('Approve only');
    const bs = [draftB, saveB, goB, okB].filter(Boolean);
    const lock = on => bs.forEach(b => { b.disabled = on; });
    const run = async (fn, after) => {
      lock(true); err.replaceChildren();
      try { const r = await fn(); if (r && r.cancelled) { lock(false); return; } after(r); }
      catch (e) { lock(false); if (e && e.answer && e.answer.approved) done('approved'); err.replaceChildren(h('p', { class: 'ag7-err' }, errText(e))); }
    };
    draftB.addEventListener('click', () => run(() => acts.draft(''), r => { lock(false); ta.value = (r && (r.draft || r.read_text)) || ta.value; cnt(); note.textContent = AI_NOTE; done('drafted'); }));
    saveB.addEventListener('click', () => run(() => acts.save(ta.value), () => { lock(false); toast7({ text: 'Saved' }); done('drafted'); }));
    goB.addEventListener('click', () => run(() => (i.none ? acts.approveTeam(ta.value) : acts.approveSend(ta.value)), () => {
      close();
      if (i.none) { toast7({ text: POSTED_LINE }); P && P.posted.add(i.key); done('approved'); }
      else { toast7({ text: 'Approved and sent to ' + (i.brand || 'the client') + (where ? ', ' + where : '') }); done('sent'); }
    }));
    if (okB) okB.addEventListener('click', () => run(async () => { if (!ta.value.trim()) throw new Error('Write how we read it first.'); return acts.approve(ta.value); }, () => { close(); toast7({ text: 'Approved. It is in Ready to send.' }); done('approved'); }));
    const note = h('p', { class: 'ag7-note' }, 'The client reads this first, above the numbers. Plain words: what happened and what we do next.');
    fill(body, 
      rep.summary ? h('div', null, h('p', { class: 'ag7-lab' }, 'What the numbers say'), post(rep.summary)) : null,
      h('div', { class: 'ag7-lab row' }, h('span', null, 'How we read it'), count), ta, note, err, ask,
      h('div', { class: 'l7-sh-acts wrap' }, goB, okB, draftB, saveB),
      h('p', { class: 'ag7-note' }, i.none ? 'This brand has no client channel, so the report posts in its team channel. Nothing goes to the client.' : 'Approve and send posts it in the client\'s channel' + (where ? ', ' + where : '') + ' and freezes the report.'));
    setTimeout(() => { try { ta.focus(); } catch {} }, 30);
  })();
}

/** A confirm drawn inside an open sheet (an overlay confirm would open under the sheet). host: where it draws. */
function askIn(host) {
  return ({ title, text, yes = 'Yes', no = 'Cancel' } = {}) => new Promise(res => {
    const done = v => { host.replaceChildren(); res(v); };
    const y = btn(yes, { kind: 'yes', onClick: () => done(true) });
    host.replaceChildren(h('div', { class: 'ag7-ask', role: 'alertdialog', 'aria-label': title },
      h('b', null, title), text ? h('p', null, text) : null, h('div', { class: 'l7-sh-acts' }, y, btn(no, { kind: 'quiet', onClick: () => done(false) }))));
    setTimeout(() => { try { y.focus(); } catch {} }, 30);
  });
}

/* ---------- Do not send ---------- */
function skipIt(i, done) {
  const run = skipOnce(i, { confirm: () => confirm({ title: 'Do not send this one?', text: Cap(nameOf(i)) + ' for ' + (i.brand || 'this brand') + '. This one will not go to the client. Nothing is deleted.', yes: 'Do not send', no: 'Keep it' }) });
  return async () => {
    try { const r = await run(); if (!r || r.busy || r.cancelled) return; toast7({ text: 'Marked Do not send' }); done('skipped'); }
    catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); }
  };
}
