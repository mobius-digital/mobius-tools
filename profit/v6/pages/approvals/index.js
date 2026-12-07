/* Agency > Approvals: everything waiting for a yes across brands, one row each, grouped by brand, oldest first.
   Daily updates and reports have Send, Edit and Do not send right here (the v5 Agency > To send flow, send.js):
   Send shows the brand, where it goes and the exact words, and only the second tap sends; a held draft asks once
   more; a report whose read is not approved opens the brand's Reports page on that week; a brand with no client
   channel can post in its team channel only. The other rows link where the work is done: held client messages to
   Notifications, ad suggestions to the brand's Suggestions panel, creative to Production, client asks to Clients.
   Team and owner only; a viewer sees the rows with no Send, Edit or Do not send. Left out on purpose: scheduled
   changes, queue health, answered today. */

import { h, put, swap, button, statusDot, empty, errorState, segmented } from '../../kit.js';
import { sheet, toast, confirm } from '../../kit/overlay.js';
import { setWriter } from '../../write.js';
import { isSample } from '../../data.js';
import { localDate } from '../../window.js';
import { session } from '../../session.js';
import { approvalsModel, canOpen, canAct, canSkip, KINDS, EMPTY_TEXT, EMPTY_NOTE, TYPE, typeOf, titleOf, nameOf, statusOf, subOf, ageDays, ageText, ageFrom, reportsHref, readApproved, POSTED_LINE } from './model.js';
import { sender, slackParts, pressOnce, editOnce, skipOnce, askWhy } from './send.js';
import { loadApprovals, readBrief, readReport, channelName } from './reads.js';
import { sampleWrite } from './sample.js';
import { style } from './style.js';
import { isV7 } from '../../look.js';
import { renderApprovalsV7, redrawApprovalsV7 } from './approvals7.js';

const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
function setQ(patch) {
  const [path] = String(location.hash || '#/').split('?');
  const q = query();
  for (const [k, v] of Object.entries(patch)) { if (v == null || v === '' || v === 'all') q.delete(k); else q.set(k, v); }
  const s = q.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}
const errText = e => (e && e.message) || 'No answer from the server.';
const post = text => h('div', { class: 'ap-post' }, slackParts(text).map(p => (p.t === 'b' ? h('b', null, p.s) : p.t === 'u' ? h('u', null, p.s) : p.s)));
const go = href => { location.hash = href; };

let PAGE = null;   // { el, ctx, answers, today }
/* drafts posted to their team channel from this tab: the server leaves them waiting, the row says so (v5 teamOnly) */
const POSTED = new Set();

function draw() {
  if (!PAGE) return;
  const { el, answers, today } = PAGE;
  const s = session();
  const brands = s.brands || [];
  const q = query();
  const kind = KINDS.some(k => k.id === q.get('kind')) ? q.get('kind') : 'all';
  const brand = q.get('brand') || null;
  const m = approvalsModel({ ...answers, posted: POSTED }, { brands, today, kind, brand });
  const act = canAct(s);
  const brandObj = brand ? brands.find(b => b.slug === brand || b.id === brand) : null;

  const strip = h('div', { class: 'ap-strip', role: 'group', 'aria-label': 'Waiting by kind' }, m.summary.map(c =>
    h('button', { type: 'button', class: 'ap-cnt', 'aria-pressed': String(kind === c.kind), onClick: () => { setQ({ kind: kind === c.kind ? 'all' : c.kind }); draw(); } },
      h('span', { class: 'l' }, c.label), h('span', { class: 'v' + (c.value ? '' : ' zero') }, String(c.value)))));
  const tools = h('div', { class: 'ap-tools' },
    segmented(KINDS, kind, id => { setQ({ kind: id }); draw(); }, { label: 'Kind', size: 'sm' }),
    brand ? h('span', { class: 'ap-chip' }, brandObj ? brandObj.name : brand, h('button', { type: 'button', 'aria-label': 'Show every brand', onClick: () => { setQ({ brand: null }); draw(); } }, '×')) : null,
    h('span', { class: 'ap-note' }, m.count === 1 ? '1 row' : m.count + ' rows'));
  const failed = m.failed.length ? h('p', { class: 'ap-warn' }, 'Not read just now, so left out: ' + m.failed.join(', ') + '.') : null;
  const sendsShown = m.groups.some(g => g.entries.some(e => e.type === 'send'));
  const noSends = (kind === 'all' || kind === 'messages') && !sendsShown
    ? h('section', { class: 'ap-grp ap-empty' }, empty({ title: EMPTY_TEXT, text: brand ? 'Nothing waits to send for this brand.' : EMPTY_NOTE, icon: 'check' })) : null;
  const groups = m.groups.map(g => h('section', { class: 'ap-grp', 'aria-label': g.name },
    h('header', { class: 'ap-gh' }, h('i', { class: 'ap-sw', style: { '--dot': g.color || 'var(--faint)' } }), h('b', null, g.name), h('span', { class: 'n' }, g.entries.length === 1 ? '1 waiting' : g.entries.length + ' waiting'),
      g.slug ? h('a', { href: '#/brand/' + encodeURIComponent(g.slug) + '/home/index' }, 'Open brand') : null),
    g.entries.map(e => (e.type === 'send' ? sendRow(e, m, act) : otherRow(e)))));
  swap(el, h('div', { class: 'ap' }, strip, tools, failed, noSends,
    groups.length ? groups : noSends ? null : h('section', { class: 'ap-grp ap-empty' }, empty({ title: 'Nothing waiting', text: 'Nothing here waits for a yes.', icon: 'check' }))));
}

function ageCell(since) {
  const n = ageDays(since, PAGE.today);
  return h('span', { class: 'ap-age' + (n != null && n > 3 ? ' old' : ''), title: since ? 'Waiting since ' + since : null }, ageText(n));
}
function otherRow(r) {
  const KW = { suggestions: 'Suggestions', review: 'Creative', load: 'Creative', asks: 'Client asks', held: 'Held message' };
  return h('div', { class: 'ap-row' },
    h('span', { class: 'ap-kind' }, KW[r.kind] || r.kind),
    h('span', { class: 'ap-what' }, h('b', null, r.title), h('small', null, r.sub || '')),
    ageCell(r.since),
    h('span', { class: 'ap-acts' }, button(r.btn.label, { kind: r.btn.primary ? 'primary' : 'secondary', size: 'sm', href: r.btn.href })));
}
function sendRow(i, m, act) {
  const st = statusOf(i);
  const done = what => changed(i, what);
  const report = i.kind === 'report', approved = !report || readApproved(i.read);
  const acts = act ? h('span', { class: 'ap-acts' },
    !approved ? button('Open Reports', { kind: 'primary', size: 'sm', href: reportsHref(i, session().brands) })
      : i.sendsOff ? null : button(i.none ? 'Team post' : i.stale ? 'Send anyway' : 'Send', { kind: i.none || i.stale ? 'secondary' : 'primary', size: 'sm', onClick: () => sendSheet(i, done) }),
    approved ? button('Edit', { size: 'sm', onClick: () => editSheet(i, done) }) : null,
    canSkip(i, m.canSkipReports) ? button('Do not send', { kind: 'ghost', size: 'sm', onClick: skipIt(i, done) }) : null) : h('span', { class: 'ap-acts' }, statusDot(st.tone, st.text));
  return h('div', { class: 'ap-row' },
    h('span', { class: 'ap-kind' }, TYPE[typeOf(i)]),
    h('span', { class: 'ap-what' },
      act && approved && !i.sendsOff ? h('button', { type: 'button', class: 't', onClick: () => sendSheet(i, done) }, titleOf(i)) : h('b', null, titleOf(i)),
      h('small', { class: i.hold || i.status === 'error' ? 'hold' : null }, act ? st.text + '. ' + subOf(i) : subOf(i))),
    ageCell(ageFrom(i)),
    acts);
}

/** After a write: the row changes in the answers this page holds, and the page draws again (no reload). */
function changed(i, what) {
  if (!PAGE) return;
  const a = PAGE.answers;
  if (what === 'team') POSTED.add(i.key);
  if (what === 'sent' || what === 'skipped') {
    const status = what === 'sent' ? 'sent' : 'skipped';
    if (i.kind === 'brief') { const r = ((a.briefs && a.briefs.rows) || []).find(x => x.act_id === i.act_id && x.date === i.day); if (r) r.status = status; }
    else { const r = ((a.reports && a.reports.rows) || []).find(x => x.act_id === i.act_id && x.period === i.period && x.period_start === i.day); if (r) r.status = status; }
    try { window.dispatchEvent(new CustomEvent('lx:waiting', { detail: { what, key: i.key } })); } catch {}
  }
  draw();
}

/* ---------- Send ---------- */
function sendSheet(i, done) {
  style();
  if (i.kind === 'report' && !readApproved(i.read)) { go(reportsHref(i, session().brands)); return; }
  const body = h('div', { class: 'ap-sheet' }, h('p', { class: 'ap-note' }, 'Reading it...'));
  const sh = sheet({ title: 'Send the ' + nameOf(i) + '?', body });
  (async () => {
    let txt, where;
    try {
      [txt, where] = await Promise.all([i.kind === 'brief' ? readBrief(i) : readReport(i), channelName(i).catch(() => null)]);
    } catch (e) {
      return swap(body, h('p', { class: 'ap-err' }, 'Could not read it: ' + errText(e)), h('div', { class: 'ap-btns' }, button('Close', { onClick: () => sh.close() })));
    }
    if (i.kind === 'brief' && txt && txt.sent) return swap(body, h('p', { class: 'ap-where' }, 'This one was already sent. It cannot be sent again.'), post(txt.text), h('div', { class: 'ap-btns' }, button('Close', { onClick: () => sh.close() })));
    const brand = i.brand || 'this brand';
    const s = sender(i, { brands: session().brands });
    const err = h('div');
    if (s.plan.go === 'off') return swap(body, h('p', { class: 'ap-where' }, 'Sends are off for ' + brand + ', so nothing goes to its client from here.'), h('div', { class: 'ap-btns' }, button('Close', { onClick: () => sh.close() })));
    if (s.plan.go === 'team') {
      const team = button('Post in the team channel', { kind: 'primary' });
      const close = button('Close', { kind: 'ghost', onClick: () => sh.close() });
      const press = pressOnce(s);
      team.addEventListener('click', async () => {
        team.setAttribute('aria-disabled', 'true'); swap(err);
        try {
          const r = await press();
          if (r.busy) return;
          sh.close(); toast(POSTED_LINE, { tone: 'good' }); done('team');
        } catch (e) { team.removeAttribute('aria-disabled'); swap(err, h('p', { class: 'ap-err' }, 'Not posted: ' + errText(e))); }
      });
      const text = i.kind === 'brief' ? txt.text : txt.post || txt.summary;
      return swap(body,
        h('p', { class: 'ap-where' }, h('b', null, brand + ' has no client channel. '), 'Nothing can go to the client from here. Set a client channel in the brand\'s settings first.'),
        h('p', { class: 'ap-note' }, 'You can post it in the brand\'s own team channel instead. The client does not see that.'),
        text ? post(text) : null, err, h('div', { class: 'ap-btns' }, team, close));
    }
    const lines = [
      i.hold ? h('p', { class: 'ap-hold' }, i.hold + '. Check the numbers before this goes to the client.') : null,
      h('p', { class: 'ap-where' }, h('b', null, brand + '. '), 'Posts in the client\'s channel' + (where ? ', ' + where : '') + ', under your name. Everyone in that channel sees it.'),
    ];
    if (i.kind === 'brief') lines.push(h('p', { class: 'ap-lab' }, 'What the client gets'), post(txt.text || ''), h('p', { class: 'ap-note' }, 'The full numbers go in one reply under it.' + (txt.edited ? ' This post was edited by hand.' : '')));
    else {
      if (txt.post) lines.push(h('p', { class: 'ap-lab' }, 'What the client gets'), post(txt.post));
      else lines.push(h('p', { class: 'ap-note' }, 'The post opens with the summary, then the numbers, the platforms and a link to the full report. It is built when it sends.'));
      if (txt.summary && !txt.post) lines.push(h('p', { class: 'ap-lab' }, 'Summary'), post(txt.summary));
      lines.push(h('p', { class: 'ap-note' }, 'Once sent, the report is frozen for good.'));
    }
    const empty1 = i.kind === 'brief' && !String(txt.text || '').trim();
    const sendB = button('Send it now', { kind: 'primary', disabled: empty1 });
    const editB = button('Edit first', { onClick: () => { sh.close(); editSheet(i, done); } });
    const back = button('Not now', { kind: 'ghost', onClick: () => sh.close() });
    const all = [sendB, editB, back];
    const lock = on => all.forEach(b => (on ? b.setAttribute('aria-disabled', 'true') : b.removeAttribute('aria-disabled')));
    const press = pressOnce(s);
    sendB.addEventListener('click', async () => {
      if (empty1) return;
      lock(true); swap(err);
      try {
        const r = await press();
        if (r.busy) return;
        if (r.ask) {
          /* numbers that look incomplete: the first tap only asks again */
          lock(false);
          const l = sendB.querySelector('.btn-l'); if (l) l.textContent = 'Send anyway';
          swap(err, h('p', { class: 'ap-hold' }, askWhy(i)));
          return;
        }
        if (r.open) { sh.close(); go(r.open); return; }
        sh.close();
        toast('Sent to ' + brand + (where ? ', ' + where : ''), { tone: 'good' });
        done('sent');
      } catch (e) { lock(false); swap(err, h('p', { class: 'ap-err' }, 'Not sent: ' + errText(e))); }
    });
    swap(body, ...lines.filter(Boolean), err, h('div', { class: 'ap-btns' }, sendB, editB, back));
  })();
}

/* ---------- Edit ---------- */
function editSheet(i, done) {
  style();
  /* a report's words are How we read it, written and approved on the brand's Reports page (v5 editSheet) */
  if (i.kind === 'report') { go(reportsHref(i, session().brands)); return; }
  const body = h('div', { class: 'ap-sheet' }, h('p', { class: 'ap-note' }, 'Reading it...'));
  const sh = sheet({ title: 'Edit the client post, ' + (i.brand || ''), body });
  (async () => {
    let txt;
    try { txt = await readBrief(i); }
    catch (e) { return swap(body, h('p', { class: 'ap-err' }, 'Could not read it: ' + errText(e)), h('div', { class: 'ap-btns' }, button('Close', { onClick: () => sh.close() }))); }
    if (txt.sent) return swap(body, h('p', { class: 'ap-where' }, 'This one was already sent, so it is a record of what the client got.'), post(txt.text));
    if (txt.editable === false) return swap(body, h('p', { class: 'ap-where' }, 'This brand has no client channel, so there is no client post to edit.'), h('div', { class: 'ap-btns' }, button('Close', { onClick: () => sh.close() })));
    const ta = h('textarea', { class: 'ap-ta', 'aria-label': 'The client post' });
    ta.value = txt.text || '';
    const err = h('div');
    const write1 = editOnce(i);
    const save = button('Save, then send', { kind: 'primary' });
    const only = button('Save only');
    const reset = txt.edited ? button('Back to the built post', { kind: 'ghost' }) : null;
    const cancel = button('Cancel', { kind: 'ghost', onClick: () => sh.close() });
    const btns = [save, only, reset, cancel].filter(Boolean);
    const lock = on => btns.forEach(b => (on ? b.setAttribute('aria-disabled', 'true') : b.removeAttribute('aria-disabled')));
    const run = async (then, resetIt) => {
      if (!resetIt && !ta.value.trim()) { swap(err, h('p', { class: 'ap-err' }, 'The post cannot be empty.')); return; }
      lock(true); swap(err);
      try {
        const r = await write1({ text: ta.value, reset: !!resetIt });
        if (r && r.busy) return;
        sh.close();
        toast(resetIt ? 'Back to the built post' : 'Saved', { tone: 'good' });
        done('edited');
        if (then) sendSheet(i, done);
      } catch (e) { lock(false); swap(err, h('p', { class: 'ap-err' }, 'Not saved: ' + errText(e))); }
    };
    save.addEventListener('click', () => run(true));
    only.addEventListener('click', () => run(false));
    if (reset) reset.addEventListener('click', () => run(false, true));
    swap(body, h('p', { class: 'ap-note' }, 'This is what the client gets, word for word. The numbers reply under it stays as it is.'), ta, err, h('div', { class: 'ap-btns' }, ...btns));
    setTimeout(() => { try { ta.focus(); } catch {} }, 30);
  })();
}

/* ---------- Do not send ---------- */
/** The row's Do not send handler: one confirm, then one skip, however many times it is clicked. */
function skipIt(i, done) {
  const Cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const run = skipOnce(i, { confirm: () => confirm({ title: 'Do not send this one?', text: Cap(nameOf(i)) + ' for ' + (i.brand || 'this brand') + '. This one will not go to the client. Nothing is deleted.', yes: 'Do not send', no: 'Keep it' }) });
  return async () => {
    try { const r = await run(); if (!r || r.busy || r.cancelled) return; toast('Marked Do not send'); done('skipped'); }
    catch (e) { toast('Not saved: ' + errText(e), { tone: 'bad' }); }
  };
}

export default {
  title: 'Approvals',
  controls: [],
  async load(ctx) {
    if (!canOpen(ctx.session)) return { refused: true };
    return { answers: await loadApprovals(), today: localDate('America/Chicago') };
  },
  render(el, ctx, d) {
    /* set here, not in load(): an in place update runs cleanup() (which clears it) after load */
    if (isSample()) setWriter(sampleWrite);
    style();
    ctx.setHead({ title: 'Approvals' });
    if (!d || d.refused) return put(el, empty({ title: 'The team\'s page', text: 'Approvals are for the team.', icon: 'lock' }));
    if (isV7()) {
      el.replaceChildren();
      const off = renderApprovalsV7(el, ctx, d);
      const onQ7 = () => redrawApprovalsV7();
      window.addEventListener('lx:query', onQ7);
      PAGE = { off: () => { window.removeEventListener('lx:query', onQ7); off(); } };
      return;
    }
    PAGE = { el, ctx, answers: d.answers, today: d.today };
    const onQ = () => draw();
    window.addEventListener('lx:query', onQ);
    PAGE.off = () => window.removeEventListener('lx:query', onQ);
    try { draw(); } catch (e) { put(el, errorState({ title: 'Could not draw Approvals', text: errText(e) })); }
  },
  cleanup() {
    if (PAGE && PAGE.off) PAGE.off();
    PAGE = null;
    if (isSample()) setWriter(null);
  },
};
