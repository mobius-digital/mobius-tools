/* Agency > Approvals on the v7 design system (profit/DESIGN.md 5i). Drawn by index.js render() when isV7().
   One question: what is waiting on a yes? One job: clear Monday's sends from this page alone.

   Top to bottom, in the order they get cleared:
     ask + filter row   the answer line; one row of kinds with counts (tap one to show only it, again for everything)
     Ready to send      the whole width: dailies and reports that can go now: Send (sheet, the second tap sends), Edit,
                        Do not send, and one ember "Send all N" that lists every one first and sends them one by one
     Needs a summary    reports whose Summary is not approved: Write the summary opens the editor here
                        (pages/reports/panel.js makeActions: draft, save, approve and send), no trip to Reports
     Check first        held numbers (Send asks twice), failed sends, no client channel (team post only), team posts,
                        and client messages held for a read: Send to the client / Do not send here (notices.done)
     Creative and asks  creative review opens the card pop-up here (creative/panel7.js openPanel: approve, send back);
                        ad suggestions, cards ready to load and client asks link where they are done
   Writes are the same named writes as the v6 page (send.js, panel.js); the sample world answers them (sample.js). */

import { h } from '../../kit/v7-dom.js';
import { card, btn, sheet7, toast7, stateBox, stateChip, pageAsk, rise } from '../../kit/v7.js';
import { confirm as confirmBox } from '../../kit/overlay.js';
import { session } from '../../session.js';
import { approvalsModel, canAct, canSkip, isKind, TYPE, typeOf, titleOf, nameOf, statusOf, subOf, ageDays, ageText, ageFrom, readApproved, POSTED_LINE, laneOf, batchOf } from './model.js';
import { sender, slackParts, pressOnce, editOnce, skipOnce, askWhy } from './send.js';
import { readBrief, readReport, readStatus, channelName } from './reads.js';
import { makeActions, MAX_READ, AI_NOTE } from '../reports/panel.js';
import { addAgency7Css } from './style7.js';
import { noticeAnswers, noticeFoot } from '../../bell-model.js';
import { bellWrite } from '../../bell.js';
import { BUILT } from '../../router.js';
import { openPanel, thumb } from '../creative/panel7.js';
import { cardFor } from '../creative/reads.js';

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
  const kind = isKind(q.get('kind')) ? q.get('kind') : 'all';
  const brand = q.get('brand') || null;
  const m = approvalsModel({ ...answers, posted: P.posted }, { brands, today, kind, brand });
  const act = canAct(s);
  const brandObj = brand ? brands.find(b => b.slug === brand || b.id === brand) : null;
  const colorOf = id => ((brands.find(b => b.id === id) || {}).color) || null;

  const sends = m.groups.flatMap(g => g.entries.filter(e => e.type === 'send'));
  const others = m.groups.flatMap(g => g.entries.filter(e => e.type !== 'send'));
  const ready = sends.filter(i => laneOf(i) === 'ready'), reads = sends.filter(i => laneOf(i) === 'read'), check = sends.filter(i => laneOf(i) === 'check');
  /* past their date, or a hands off brand: their own card at the bottom, never in Send all (audit 12-06) */
  const old = sends.filter(i => laneOf(i) === 'old').sort((x, y) => (y.stale || 0) - (x.stale || 0));

  /* the answer line: what is here, in the order to clear it */
  const parts = [ready.length ? many(ready.length, 'ready to send', 'ready to send') : null, reads.length ? many(reads.length, 'report needs a summary', 'reports need a summary') : null,
    check.length ? many(check.length, 'to check first', 'to check first') : null, others.length ? many(others.length, 'waiting elsewhere', 'waiting elsewhere') : null,
    old.length ? many(old.length, 'old one', 'old ones') + ' to clear' : null].filter(Boolean);
  const a = parts.length ? Cap(parts.join(', ')) + '.' : 'Nothing waits on a yes.';
  const page = h('div', { class: 'l7 ag7' });
  page.append(pageAsk({ q: 'What is waiting on a yes?', a: brandObj ? brandObj.name + ': ' + a : a }));

  /* the kinds as one filter row (a list page opens on the list, so no count tiles): tap one, tap again for everything */
  const seg = h('div', { class: 'ag7-seg', role: 'group', 'aria-label': 'Show only one kind' }, m.summary.map(c => {
    /* each chip is its own filter (daily updates, reports and held messages are three, not one Messages) */
    const on = kind === c.id;
    const b = h('button', { type: 'button', class: 'ag7-segb' + (on ? ' on' : '') + (c.value ? '' : ' zero'), 'aria-pressed': String(on),
      onclick: () => { setQ({ kind: on ? 'all' : c.id }); draw(); } }, h('span', null, c.label), h('b', null, String(c.value)));
    return b;
  }));
  /* the bell's link (?kind=messages) shows all three message kinds: say so, with a way back to everything */
  if (kind === 'messages') seg.append(btn('Messages only, show everything', { kind: 'quiet', icon: 'close', onClick: () => { setQ({ kind: 'all' }); draw(); } }));
  if (brand) seg.append(btn((brandObj ? brandObj.name : brand) + ', show every brand', { kind: 'quiet', icon: 'close', onClick: () => { setQ({ brand: null }); draw(); } }));
  page.append(rise(seg, 0));
  if (m.failed.length) page.append(h('p', { class: 'ag7-warn', role: 'status' }, 'Did not load, so left out: ' + m.failed.join(', ') + '.'));

  const showMsgs = kind === 'all' || kind === 'messages' || kind === 'daily' || kind === 'reports' || kind === 'held';
  const held = others.filter(r => r.kind === 'held' && noticeOf(r));
  const elsewhere = others.filter(r => !held.includes(r));
  const grid = h('div', { class: 'ag7-grid' });
  if (showMsgs) {
    /* Ready to send: the whole width, the one batch button in its head */
    const batch = act ? batchOf(ready) : [];
    P.ready = batch.length > 1 ? ready : [];
    const head = batch.length > 1 ? btn('Send all ' + batch.length, { kind: 'yes', icon: 'send', onClick: () => sendAll(batch) }) : null;
    if (head) head.classList.add('ag7-headbtn');
    const rc = card({ title: 'Ready to send', head, cls: 'ag7-w12', answer: ready.length ? (batch.length > 1 ? 'Send all shows the list first, then sends them one by one.' : null) : null });
    rc.append(ready.length ? h('div', { class: 'ag7-rows' }, ready.map(i => sendRow(i, m, act, colorOf))) : stateBox({ kind: 'empty', title: 'Nothing ready', text: reads.length || check.length || held.length ? 'What is left needs a summary or a check first.' : 'Every daily update and report is sent or marked Do not send.' }));
    if (kind !== 'held') grid.append(rc);  /* held messages never sit in Ready to send */
    /* then the two that need a person first, each the whole width: a queue reads top to bottom (side by side left a
       hole beside the shorter one) */
    const two = [];
    if (reads.length) { const c = card({ title: 'Needs a summary first', answer: 'A report goes to the client only with an approved summary. Write it here.' }); c.append(h('div', { class: 'ag7-rows' }, reads.map(i => readRow(i, m, act, colorOf)))); two.push(c); }
    if (check.length || held.length) {
      const c = card({ title: 'Needs a check', answer: 'Held numbers, failed sends, brands with no client channel, and client messages held for you to read.' });
      c.append(h('div', { class: 'ag7-rows' }, check.map(i => sendRow(i, m, act, colorOf)), held.map(r => heldRow(r, act, colorOf))));
      two.push(c);
    }
    two.forEach(c => { c.classList.add('ag7-w12'); grid.append(c); });
    if (old.length) {
      const c = card({ title: 'Old, not sent', cls: 'ag7-w12', answer: 'Past their date, or for a hands off brand. Send all never sends these. Do not send clears them.' });
      c.append(h('div', { class: 'ag7-rows' }, old.map(i => sendRow(i, m, act, colorOf))));
      grid.append(c);
    }
  }
  if (elsewhere.length) {
    const c = card({ title: 'Creative and asks', answer: 'Review opens each card here. The rest open their own page.', cls: 'ag7-w12' });
    c.append(h('div', { class: 'ag7-rows' }, elsewhere.map(r => otherRow(r, colorOf, act))));
    grid.append(c);
  } else if (!showMsgs || !grid.children.length) {
    grid.append(h('div', { class: 'ag7-w12' }, stateBox({ kind: 'filtered', title: 'Nothing of this kind', text: 'Nothing here waits for a yes.' })));
  }
  page.append(rise(grid, 1));
  el.replaceChildren(page);
}

/* ---------- rows ---------- */
function brandTag(name, color) {
  return h('span', { class: 'ag7-brand' }, h('i', { style: color ? `--dot:${color}` : null, 'aria-hidden': 'true' }), h('span', null, name || 'Across brands'));
}
/* one age per row (audit 12-06): counted from the row's own day (a daily's day, a report's last day), the same date
   the Old card and the server's age rule use; the draft date is not shown */
function age(i) {
  if (typeof i === 'string') i = { since: i };
  const since = i.since || ageFrom(i);
  const n = ageDays(since, P.today);
  return h('span', { class: 'ag7-age' + (n != null && n > 3 ? ' old' : ''), title: since ? (i.since ? 'Waiting since ' : i.kind === 'brief' ? 'For ' : 'Period ended ') + since : null }, ageText(n));
}
function sendRow(i, m, act, colorOf) {
  const st = statusOf(i);
  const done = what => changed(i, what);
  const acts = act ? h('div', { class: 'ag7-acts' },
    /* sends off: no Send at all; an old one: Send anyway, which asks again before it sends */
    i.sendsOff ? null : btn(i.none ? 'Team post' : i.stale ? 'Send anyway' : 'Send', { kind: laneOf(i) === 'ready' && !batchOf(P.ready || []).length ? 'yes' : 'solid', onClick: () => sendSheet(i, done) }),  /* the row's yes: filled ink, ember stays on Send all */
    !i.none && i.kind === 'brief' ? btn('Edit', { onClick: () => editSheet(i, done) }) : null,
    i.kind === 'report' ? btn('Read', { onClick: () => readSheet(i, done) }) : null,
    canSkip(i, m.canSkipReports) ? btn('Do not send', { kind: 'quiet', onClick: skipIt(i, done) }) : null) : h('div', { class: 'ag7-acts' }, stateChip(null, st.text));
  return h('div', { class: 'ag7-row' },
    h('div', { class: 'ag7-what' },
      h('div', { class: 'ag7-top' }, brandTag(i.brand, colorOf(i.act_id)), h('span', { class: 'ag7-type' }, TYPE[typeOf(i)]), age(i),
        laneOf(i) === 'check' || laneOf(i) === 'old' ? h('span', { class: 'ag7-chip' + (i.hold || i.status === 'error' ? ' us' : '') }, st.text) : null),
      h('b', null, titleOf(i)),
      h('small', null, String(subOf(i) || '').replace(/^./, c => c.toUpperCase()))),
    acts);
}
function readRow(i, m, act, colorOf) {
  const drafted = i.read && i.read.status === 'drafted';
  const done = what => changed(i, what);
  return h('div', { class: 'ag7-row' },
    h('div', { class: 'ag7-what' },
      h('div', { class: 'ag7-top' }, brandTag(i.brand, colorOf(i.act_id)), h('span', { class: 'ag7-type' }, TYPE[typeOf(i)]), age(i)),
      h('b', null, titleOf(i)),
      h('small', null, drafted ? 'A summary is drafted. Check it and approve.' : 'No summary yet. Draft one from the numbers or write your own.')),
    act ? h('div', { class: 'ag7-acts' }, btn(drafted ? 'Approve the summary' : 'Write the summary', { kind: 'yes', onClick: () => readSheet(i, done) }),
      canSkip(i, m.canSkipReports) ? btn('Do not send', { kind: 'quiet', onClick: skipIt(i, done) }) : null) : h('div', { class: 'ag7-acts' }, stateChip(null, statusOf(i).text)));
}
function otherRow(r, colorOf, act) {
  const KW = { suggestions: 'Ad suggestions', review: 'Creative review', load: 'Ready to load', asks: 'Client asks', held: 'Held message' };
  const cards = r.kind === 'review' ? reviewCards(r.act_id) : [];
  const go = r.kind === 'review' && cards.length && act ? btn('Review ' + cards.length, { onClick: () => reviewSheet(r, cards) })
    : h('a', { class: 'l7-btn', href: r.btn.href }, h('span', null, r.btn.label));
  /* creative review: the first card is a 56px lead on the left, so the row keeps the height of every other row */
  const lead = r.kind === 'review' && cards.length ? h('div', { class: 'ag7-thumbs' }, thumb({ src: cards[0].thumb || null, art: cards[0].art || null, video: cards[0].format === 'Video', alt: cards[0].title || '' })) : null;
  return h('div', { class: 'ag7-row' + (lead ? ' has-lead' : '') }, lead,
    h('div', { class: 'ag7-what' },
      h('div', { class: 'ag7-top' }, brandTag(r.brand || (r.act_id ? '' : 'Across brands'), colorOf(r.act_id)), h('span', { class: 'ag7-type' }, KW[r.kind] || r.kind), r.since ? age(r.since) : null),
      h('b', null, r.title), r.kind === 'review' && cards.length ? h('small', null, cards.map(c => '#' + (c.num || c.id) + (c.title ? ' ' + c.title : '')).join(', ')) : r.sub ? h('small', null, r.sub) : null),
    h('div', { class: 'ag7-acts' }, go));
}

/* ---------- held client messages: answered here ---------- */
function noticeOf(r) {
  const id = String(r.id || '').replace(/^held\|/, '');
  return (((P.answers.notices || {}).bell) || []).find(n => n && n.id === id && n.state === 'open') || null;
}
function heldRow(r, act, colorOf) {
  const n = noticeOf(r);
  const list = noticeAnswers(n, session().brands || [], BUILT).filter(a => !a.href);
  const yes = list.find(a => a.primary), no = list.find(a => !a.primary);
  return h('div', { class: 'ag7-row' },
    h('div', { class: 'ag7-what' },
      h('div', { class: 'ag7-top' }, brandTag(r.brand, colorOf(r.act_id)), h('span', { class: 'ag7-type' }, 'Client message'), r.since ? age(r.since) : null, h('span', { class: 'ag7-chip' }, 'Held')),
      h('b', null, String(r.title || '').replace(/^Client message to [^:]+:\s*/, '')),
      h('small', null, r.sub + '. Read it, then send it or drop it.')),
    act ? h('div', { class: 'ag7-acts' },
      btn('Read', { onClick: () => heldSheet(r, n, yes, no) }),
      yes ? btn(yes.label, { onClick: () => heldSheet(r, n, yes, no) }) : null,
      no ? btn(no.label, { kind: 'quiet', onClick: () => answerHeld(n, no) }) : null) : h('div', { class: 'ag7-acts' }, stateChip(null, 'Held')));
}
function heldSheet(r, n, yes, no) {
  const body = h('div', { class: 'ag7-sheet' });
  const ask = h('div');
  let sh = null;
  fill(body,
    h('p', { class: 'ag7-lab' }, 'What the client will read'),
    h('div', { class: 'ag7-post' }, n.body || n.title),
    h('p', { class: 'ag7-note' }, noticeFoot(n)), ask,
    h('div', { class: 'l7-sh-acts wrap' },
      yes ? btn(yes.label, { kind: 'yes', icon: 'send', onClick: async () => { if (await answerHeld(n, yes)) sh.close(); } }) : null,
      no ? btn(no.label, { kind: 'quiet', onClick: async () => { if (await answerHeld(n, no)) sh.close(); } }) : null));
  sh = sheet7({ title: r.brand ? r.brand + ': ' + String(r.title || '').replace(/^Client message to [^:]+:\s*/, '') : r.title, body });
}
async function answerHeld(n, a) {
  try {
    await bellWrite('notices.done', a.body);
    n.state = 'done';
    toast7({ text: a.said });
    draw();
    return true;
  } catch (e) { toast7({ text: 'Not saved: ' + errText(e) }); return false; }
}

/* ---------- creative review: the real card pop-up, here ---------- */
function reviewCards(act) {
  return (((P.answers.board || {}).cards) || []).filter(c => c && c.act_id === act && c.board === 'review' && !c.needs_client);
}
function reviewSheet(r, cards) {
  if (cards.length === 1) return openCard(r, cards[0]);
  let sh = null;
  const list = h('ul', { class: 'ag7-blist' }, cards.map(c => h('li', null,
    h('div', null, h('b', null, '#' + (c.num || c.id) + (c.title ? ' ' + c.title : '')), h('small', null, 'In review ' + ageText(ageDays(String(c.updated_at || '').slice(0, 10), P.today)))),
    btn('Open', { onClick: () => { sh.close(); openCard(r, c); } }))));
  sh = sheet7({ title: r.brand + ': ' + many(cards.length, 'card') + ' to review', body: h('div', { class: 'ag7-sheet' }, h('p', { class: 'ag7-note' }, 'Each card opens with its ads. Approve or send back without leaving Approvals.'), list) });
}
function openCard(r, c) {
  openPanel(P.ctx, c, { act: r.act_id, today: P.today, canWrite: true, brandName: r.brand,
    /* after a decision the card may have moved (every ad approved = Ready): read it again and redraw the queue */
    onChange: async () => { try { const x = await cardFor(c.id); const b = x && x.card && x.card.board; if (b) { c.board = b; draw(); } } catch {} } });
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
    if (s.plan.go === 'off') return fill(body, h('p', null, 'Sends are off for ' + brand + ', so nothing goes to its client from here.'), h('div', { class: 'l7-sh-acts' }, btn('Close', { onClick: close })));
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
      else lines.push(h('p', { class: 'ag7-note' }, 'The post opens with the summary, then the numbers, the platforms and a link to the full report. It is built when it sends.'));
      if (txt.summary && !txt.post) lines.push(h('p', { class: 'ag7-lab' }, 'Summary'), post(txt.summary));
      lines.push(h('p', { class: 'ag7-note' }, 'Once sent, the report can’t change.'));
    }
    const empty1 = i.kind === 'brief' && !String(txt.text || '').trim();
    const sendB = btn('Send it now', { kind: 'yes', icon: 'send', disabled: empty1 });
    const editB = i.kind === 'brief' ? btn('Edit first', { onClick: () => { close(); editSheet(i, done); } }) : btn('Change the summary', { onClick: () => { close(); readSheet(i, done); } });
    const all = [sendB, editB];
    const lock = on => all.forEach(b => { b.disabled = on; });
    const press = pressOnce(s);
    sendB.addEventListener('click', async () => {
      if (empty1) return;
      lock(true); err.replaceChildren();
      try {
        const r = await press();
        if (r.busy) return;
        if (r.ask) { lock(false); const l = sendB.querySelector('span'); if (l) l.textContent = 'Send anyway'; err.replaceChildren(h('p', { class: 'ag7-hold' }, askWhy(i))); return; }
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
    msg.replaceChildren(h('p', { class: 'ag7-err' }, 'Sent ' + ok + ' of ' + list.length + '. Not sent: ' + bad.map(i => (i.brand || '') + ', ' + titleOf(i)).join('. ') + '. They stay in Ready to send.'));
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
    if (txt.sent) return fill(body, h('p', null, 'Already sent. This is what the client got.'), post(txt.text));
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

/* ---------- The summary, written and approved right here ---------- */
function readSheet(i, done) {
  const body = sheetBody();
  const sh = sheet7({ title: 'Summary: ' + (i.brand ? i.brand + ', ' : '') + titleOf(i), body, wide: true });
  const close = () => sh.close();
  (async () => {
    let rd, rep, where;
    try { [rd, rep, where] = await Promise.all([readStatus(i), readReport(i).catch(() => ({ summary: '' })), channelName(i).catch(() => null)]); }
    catch (e) { return fill(body, h('p', { class: 'ag7-err' }, 'Could not read it: ' + errText(e)), h('div', { class: 'l7-sh-acts' }, btn('Close', { onClick: close }))); }
    const approved = rd.status === 'approved';
    const ask = h('div');
    const acts = makeActions({ act: i.act_id, period: i.period, start: i.day, channel: where, confirm: askIn(ask), approved, notes0: '' });
    const ta = h('textarea', { class: 'ag7-ta', 'aria-label': 'Summary', rows: '8', maxlength: String(MAX_READ) });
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
    if (okB) okB.addEventListener('click', () => run(async () => { if (!ta.value.trim()) throw new Error('Write the summary first.'); return acts.approve(ta.value); }, () => { close(); toast7({ text: 'Approved. It is in Ready to send.' }); done('approved'); }));
    const note = h('p', { class: 'ag7-note' }, 'The client reads this first, above the numbers. Plain words: what happened and what we do next.');
    fill(body, 
      rep.summary ? h('div', null, h('p', { class: 'ag7-lab' }, 'What the numbers say'), post(rep.summary)) : null,
      h('div', { class: 'ag7-lab row' }, h('span', null, 'Summary'), count), ta, note, err, ask,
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
