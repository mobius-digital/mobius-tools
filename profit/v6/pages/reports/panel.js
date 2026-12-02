/* Reports: the team panel (v6 Meetings + Reports plan 4.2 A). Team and owner only; never in "See as client" and never
   on the client's link. It sits under the cover, where the old "Preview: nothing typed here is saved" box was.
     state line     Not made yet / Drafted / Read drafted / Approved / Sent <day> / Not sent, and who
     scope line     "Store sales: Online store only", or a warn line when the report counts every channel
     talking points team only, folded (ah GET /api/report-read)
     Tell the client / Need from you   the lines the call put on the report, read only
     notes + Draft the read            the one place a model writes (a person presses it; nothing drafts by itself)
     the read editor                   saves with read.save; a count against 2,000
     Approve and send / Approve only / Do not send / Regenerate / Preview what the client sees / Copy client link
   Every write is one named write through write.js (makeActions). A sent report is read only. Send errors print the
   server's own words. Pure parts (panelAllowed, panelModel, makeActions, previewUrl) run in node: tests/reportpanel.mjs. */

import { h, ic, pill } from '../../kit.js';
import { write } from '../../write.js';
import { OWNER_FIRST } from '../../config.js';
import { reportState, frozenScope } from './model.js';
import { reportRead } from './reads.js';

export const MAX_READ = 2000;
export const AI_NOTE = 'Drafted by AI from the numbers and your notes. Edit it, then approve.';
export const EMPTY_READ = 'Write how we read it first.';
export const REGEN_WORDS = 'This replaces the numbers and the talking points.';
/* WRITES-6: what a regenerate or a new draft also undoes, said in the confirm */
export const UNAPPROVE_WORDS = 'The approved read goes back to a draft, so it has to be approved again before it can be sent.';
export const UNSKIP_WORDS = 'The report is no longer marked Do not send: it goes back to waiting for approval.';
export function regenWords({ approved = false, skipped = false } = {}) {
  return [REGEN_WORDS, approved ? UNAPPROVE_WORDS : '', skipped ? UNSKIP_WORDS : ''].filter(Boolean).join(' ');
}
/* WRITES-3: the worker refuses a report with Triple Whale days missing ("... refresh Triple Whale data and regenerate
   (or generate anyway)"); the page offers Make it anyway, which resends with force: true. */
export const MISSING_RE = /Triple Whale data is missing for (\d+) of the (\d+) days/;
export const missingWords = (n, of) => `Triple Whale has no data yet for ${n} of the ${of} days. Made now, the report counts those days as missing, so sales and MER read low. Refreshing Triple Whale and making it again later fills them in.`;
/** WRITES-20: what a made report's answer says beyond ok: the talking points that did not come (narrative_error, in a
    200) and the Triple Whale days still missing. -> a sentence for a toast, or null when there is nothing to say. */
export function madeWords(j) {
  if (!j || j.cancelled) return null;
  const parts = [];
  if (j.narrative_error) parts.push('The report is made, but the talking points did not come: ' + String(j.narrative_error).replace(/\.?$/, '.') + ' Regenerate to try again.');
  if (+j.missing_days > 0) parts.push(`Triple Whale is still missing ${j.missing_days} ${+j.missing_days === 1 ? 'day' : 'days'} in it.`);
  return parts.length ? parts.join(' ') : null;
}
/** report.generate with the "Make it anyway" step. confirm({ title, text, yes }) -> bool. A refusal for any other
    reason throws as before. -> the worker's answer, or { cancelled: true }. */
export async function generateReport(send, key, confirm) {
  let j, err = null;
  try { j = await send('report.generate', key); } catch (e) { err = e; }
  const words = err ? (err.message || '') : j && j.error ? String(j.error) : '';
  const m = MISSING_RE.exec(words);
  if (!m) { if (err) throw err; if (j && j.error) throw Object.assign(new Error(j.error), { answer: j }); return j; }
  const n = +m[1], of = +m[2];
  const ok = await confirm({ title: `Make it with ${n} ${n === 1 ? 'day' : 'days'} missing?`, text: missingWords(n, of), yes: 'Make it anyway' });
  if (!ok) return { cancelled: true };
  return send('report.generate', { ...key, force: true });
}

/** The panel shows only for the team: a signed in owner or team member, not in "See as client". */
export const panelAllowed = ({ role, asClient } = {}) => !asClient && (role === 'owner' || role === 'team');

/** The team-only read for the panel. Asks nothing when the panel is not allowed (a client, See as client) or when no
    report row exists yet. -> { read, state, stateNote } */
export async function loadPanel(brand, p, row, { allowed = false, read = reportRead } = {}) {
  if (!allowed || !row) return { read: null, state: 'ok', stateNote: null };
  return read(brand, p, row);
}

const lines = v => (Array.isArray(v) ? v : []).map(x => (typeof x === 'string' ? x : x && (x.text || x.title)) || '').map(s => String(s).trim()).filter(Boolean);
const status = row => String((row && row.status) || '').toLowerCase();

/**
 * What the panel draws, with no DOM. row = the /api/reports row (or null); read = the /api/report-read answer (or null);
 * data = the report's frozen data_json (or null); sent = { at, channel } when known.
 * -> { state: { text, tone }, who, sent, skipped, made, scope: { id, label, warn }, points, thisWeek, needFromYou,
 *      draft, readText, notes, controls: { draft, save, approve, approveSend, skip, regenerate, preview, link } }
 */
export function panelModel({ row = null, read = null, data = null, tz = 'America/Chicago', sent = null } = {}) {
  const st = status(row);
  const isSent = st === 'sent', skipped = st === 'skipped' || st === 'skip', made = !!row;
  const rs = read && read.status ? read.status : row && row.read_status ? row.read_status : 'none';
  const state = reportState(row ? { ...row, read_status: rs } : null, tz);
  const who = isSent ? null : rs === 'approved' && read && read.approved_by ? 'Approved by ' + read.approved_by : null;
  const sc = frozenScope(data);
  const scope = { id: sc.id, label: 'Store sales: ' + sc.label, warn: made && !!data && sc.id !== 'web' ? 'Store sales count every channel in this report' : null };
  const pts = read && read.points && Array.isArray(read.points.points) ? read.points : null;
  const open = made && !isSent;
  const draft = read ? (read.draft || read.read_text || '') : '';
  return {
    state, who, sent: isSent ? { at: (sent && sent.at) || (row && row.sent_at) || null, channel: (sent && sent.channel) || null } : null, skipped, made,
    scope, points: pts ? { points: pts.points, questions: Array.isArray(pts.questions) ? pts.questions : [] } : null,
    thisWeek: lines(data && data.this_week), needFromYou: lines(data && data.need_from_you),
    draft, readText: read && read.read_text ? read.read_text : null, notes: read && read.team_view ? read.team_view : '',
    approved: rs === 'approved',
    /* Which controls are enabled. A sent report: none that change it (only the link, which changes nothing). A report
       marked Do not send can be drawn again or approved again; it cannot be sent (the server refuses it too). */
    controls: {
      draft: open, save: open, approve: open, approveSend: open && !skipped, skip: open && !skipped, regenerate: open,
      preview: made, link: made,
    },
  };
}

/** The client's link for this report: the v6 page with the period. page = report.link's answer (page or token). */
/* withPeriod false (review S3): the client link of a report that is not sent opens the brand's newest SENT report
   (the client could never open the draft itself, and would see "No reports yet"). Preview keeps the period. */
export function previewUrl(answer, period, start, { sample = false, withPeriod = true } = {}) {
  const sel = withPeriod && period && start ? `&period=${encodeURIComponent(period)}&start=${encodeURIComponent(start)}` : '';
  if (sample || (answer && answer.sample)) return `report.html?sample=1${sel}`;
  const tok = answer && (answer.token || (/[?&]t=([a-f0-9]{16,})/i.exec(String(answer.page || answer.url || '')) || [])[1]);
  if (!tok) return null;
  return `report.html?t=${encodeURIComponent(tok)}${sel}`;
}

/* A stored Slack channel is an id (C06...), not a name (review N5): say "the client's Slack channel" then. */
const SLACK_ID = /^[CGD][A-Z0-9]{6,}$/;
export const channelWords = channel => {
  const c = String(channel || '').replace(/^#/, '').trim();
  return !c || SLACK_ID.test(c) ? "the client's Slack channel" : '#' + c;
};
/** The read is approved; the team post did not go. Plain words, the server's reason after them. */
export const teamPostError = m => 'Approved, but not posted in the team channel: ' + (/no internal channel/i.test(String(m || '')) ? 'this brand has no team channel set. Pick one in Brand settings.' : String(m || 'the server did not answer.'));
export const TEAM_WORDS = 'This brand has no client channel, so the report posts in its team channel. Nothing goes to the client.';
export const CHECK_FAILED = 'Could not check the report before sending. Try again.';
export const CHANGED = 'The numbers changed since this page loaded (the report was redrawn). Reload the page to see them, then send.';

/** The words of the Approve and send confirm: the client channel and who it posts as. */
export function sendWords(channel) {
  const where = channelWords(channel);
  return `This posts the report in ${where} as the sender set for client reports (${OWNER_FIRST} unless changed in Settings), with the link. The report then freezes.`;
}

/**
 * The panel's writes, one named write each. send = write.js write (a test passes its own); confirm(o) -> Promise<bool>.
 * Every method resolves to the server's answer, { cancelled: true } when the person said no, or throws the server's words.
 * same() -> Promise<bool> (review S1): Approve and send asks it first and refuses when the report's numbers are not the
 * ones on the screen (a teammate's Regenerate, the Slack Rewrite or the backfill redrew it), so what is sent was seen.
 */
export function makeActions({ act, period, start, channel = null, send = write, confirm = async () => true, same = async () => true, approved = false, skipped = false, notes0 = '' } = {}) {
  const key = { act, period, start };
  const checked = j => { if (j && j.ok === false && j.error) throw Object.assign(new Error(j.error), { answer: j }); return j; };
  /* WRITES-6: a new draft or a save on an approved read takes the approval off; ask first, only then */
  const unapprove = async title => !approved || confirm({ title, text: UNAPPROVE_WORDS, yes: title.replace(/\?$/, '') });
  return {
    async draft(notes) {
      if (!(await unapprove('Draft the read again?'))) return { cancelled: true };
      /* WRITES-24: notes left as the box was filled (the call's notes, say) are not sent again, so the server keeps
         where they came from (team_source, meeting_id) instead of filing them as typed */
      const n = String(notes == null ? '' : notes);
      if (String(notes0 || '').trim() && n.trim() === String(notes0).trim()) return send('read.draft', { ...key });
      return send('read.draft', { ...key, notes: n });
    },
    async save(text) {
      if (!(await unapprove('Save over the approved read?'))) return { cancelled: true };
      return send('read.save', { ...key, text: String(text == null ? '' : text) });
    },
    approve: text => send('read.approve', { ...key, text: String(text == null ? '' : text) }),
    async approveSend(text) {
      const t = String(text == null ? '' : text).trim();
      if (!t) throw new Error(EMPTY_READ);
      if (!(await same())) throw new Error(CHANGED);
      if (!(await confirm({ title: 'Approve and send?', text: sendWords(channel), yes: 'Approve and send' }))) return { cancelled: true };
      return checked(await send('read.approve', { ...key, text: t, send: true }));
    },
    /* WRITES-7: a brand with no client channel cannot be sent to the client; the team panel approves the read and
       posts the report in the brand's team channel (report.send to: 'team'), the one send such a brand has. */
    async approveTeam(text) {
      const t = String(text == null ? '' : text).trim();
      if (!t) throw new Error(EMPTY_READ);
      if (!(await same())) throw new Error(CHANGED);
      if (!(await confirm({ title: 'Approve and post to the team?', text: TEAM_WORDS, yes: 'Approve and post' }))) return { cancelled: true };
      checked(await send('read.approve', { ...key, text: t }));
      /* the read is approved now: a refused post (an HTTP 400 throws in write(), a 200 { error } does not) carries
         approved: true so the panel draws again and says it in a toast */
      let j;
      try { j = await send('report.send', { ...key, to: 'team' }); }
      catch (e) { throw Object.assign(new Error(teamPostError(e && e.message)), { answer: { ...((e && e.body) || {}), approved: true } }); }
      if (j && j.error) throw Object.assign(new Error(teamPostError(j.error)), { answer: { ...j, approved: true } });
      return j;
    },
    async skip() {
      if (!(await confirm({ title: 'Do not send this report?', text: 'It is marked Not sent and leaves the reminders. Nothing goes to the client.', yes: 'Do not send' }))) return { cancelled: true };
      return send('report.skip', key);
    },
    async regenerate() {
      if (!(await confirm({ title: 'Regenerate the report?', text: regenWords({ approved, skipped }), yes: 'Regenerate' }))) return { cancelled: true };
      return generateReport(send, key, confirm);
    },
    make: () => generateReport(send, key, confirm),
    link: () => send('report.link', { act }),
  };
}

/* ---------- the DOM ---------- */
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayOf = (iso, tz) => { try { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).formatToParts(new Date(iso)).map(x => [x.type, x.value])); return `${p.weekday} ${p.month} ${p.day}`; } catch { const t = new Date(iso); return `${WD[t.getUTCDay()]} ${MON[t.getUTCMonth()]} ${t.getUTCDate()}`; } };

/**
 * The panel element. d = the Reports page data (b, p, row, frozenRead, panel); deps = { refresh, confirm, toast, sample }.
 * Nothing here reads: the page loaded the read (loadPanel) and the frozen data before it drew.
 */
export function reportPanel(d, deps = {}) {
  const { refresh = () => {}, confirm, toast = () => {}, sample = false } = deps;
  const read = d.panel && d.panel.read;
  const data = d.frozenRead && d.frozenRead.data;
  const m = panelModel({ row: d.row, read, data, tz: d.b.tz, sent: d.frozenRead ? { at: d.frozenRead.sentAt, channel: d.frozenRead.sentChannel } : null });
  /* the numbers on screen are the report's generated_at; a fresh read before sending must still say the same */
  const shown = d.frozenRead && d.frozenRead.data ? d.frozenRead.data.generated_at || null : null;
  /* review R2-2: a re-read that fails is not a change: it says it could not check */
  const same = deps.fresh ? async () => { let r = null; try { r = await deps.fresh(); } catch { r = null; } if (!r || !r.data) throw new Error(CHECK_FAILED); return (r.data.generated_at || null) === shown; } : async () => true;
  const acts = makeActions({ act: d.b.id, period: d.p.kind, start: d.p.from, channel: d.b.client_channel || null, confirm, same, approved: m.approved, skipped: m.skipped, notes0: m.notes });
  let box = null;
  const err = h('p', { class: 'rpp-err', role: 'alert', hidden: true });
  const say = e => { err.hidden = false; err.textContent = (e && e.message) || 'That did not work.'; };
  const busyAll = on => box.querySelectorAll('button,textarea').forEach(x => { if (on) { x.dataset.was = x.disabled ? '1' : ''; x.disabled = true; } else x.disabled = x.dataset.was === '1'; });
  const run = (fn, done) => async () => {
    err.hidden = true; busyAll(true);
    try { const j = await fn(); if (j && j.cancelled) return; if (done) done(j); refresh(); }
    catch (e) {
      /* approved but not sent (review N4): the read IS approved now, so the page is drawn again; the server's words stay
         in a toast that waits to be closed */
      if (e && e.answer && e.answer.approved) { toast(e.message, { tone: 'bad' }); refresh(); return; }
      say(e);
    }
    finally { if (box && box.isConnected) busyAll(false); }
  };
  const btn = (label, icon, on, fn, kind = 'secondary') => {
    const b = h('button', { type: 'button', class: 'btn ' + kind + ' sm', disabled: !on }, icon ? ic(icon) : null, h('span', null, label));
    if (on) b.addEventListener('click', fn);
    return b;
  };

  const sentLine = m.sent ? h('p', { class: 'rpp-sent' }, ic('lock'), h('span', null, `Sent ${m.sent.at ? dayOf(m.sent.at, d.b.tz) : ''}${m.sent.channel && !SLACK_ID.test(String(m.sent.channel).replace(/^#/, '')) ? ' to #' + String(m.sent.channel).replace(/^#/, '') : m.sent.channel ? " in the client's Slack channel" : ''}. Everything here is read only.`)) : null;
  const head = h('div', { class: 'rpp-head' },
    h('h2', { class: 'rpp-t' }, 'Approve and send'),
    pill(m.state.tone, m.state.text), m.who ? h('span', { class: 'muted rpp-who' }, m.who) : null);
  const scope = m.made ? (m.scope.warn ? h('p', { class: 'rpp-warn' }, ic('alert'), h('span', null, m.scope.warn)) : h('p', { class: 'rpp-scope muted' }, m.scope.label)) : null;

  if (!m.made) {
    const make = btn('Make the report', 'refresh', true, run(() => acts.make(), j => { const w = madeWords(j); if (w) toast(w, { tone: 'bad' }); }), 'primary');
    box = h('section', { class: 'rpp no-export', 'aria-label': 'Team panel' }, head, h('p', { class: 'muted' }, 'No report row for these dates yet. These are live numbers.'), h('div', { class: 'rpp-btns' }, make), err);
    return box;
  }

  const pts = m.points ? h('details', { class: 'rpp-pts' }, h('summary', null, 'Talking points (team only)'),
    h('ul', null, m.points.points.map(x => h('li', null, x.line, x.why ? h('small', { class: 'muted' }, ' ' + x.why) : null))),
    m.points.questions.length ? h('p', { class: 'muted' }, 'To settle: ' + m.points.questions.join(' ')) : null) : null;
  const call = (t, list) => list.length ? h('div', { class: 'rpp-call' }, h('h3', null, t), h('ul', null, list.map(x => h('li', null, x)))) : null;
  const callBox = m.thisWeek.length || m.needFromYou.length ? h('div', { class: 'rpp-calls' }, call(d.p.kind === 'monthly' ? 'Tell the client this month' : 'Tell the client this week', m.thisWeek), call('Need from you', m.needFromYou)) : null;

  const notes = h('textarea', { class: 'rp-ta', rows: '3', 'aria-label': 'Notes for the read', placeholder: 'What the team saw and what we do next. The draft follows these notes.', disabled: !m.controls.draft });
  notes.value = m.notes;
  const draftBtn = btn('Draft the read', 'ai', m.controls.draft, run(() => acts.draft(notes.value)));
  const ta = h('textarea', { class: 'rp-ta rpp-read', rows: '6', maxlength: String(MAX_READ), 'aria-label': 'How we read it', disabled: !m.controls.save });
  ta.value = m.sent ? (m.readText || d.frozenRead.summary || '') : m.draft;
  const count = h('span', { class: 'rpp-count muted num' });
  const recount = () => { count.textContent = `${ta.value.length.toLocaleString('en-US')} / ${MAX_READ.toLocaleString('en-US')}`; };
  ta.addEventListener('input', recount); recount();
  const save = btn('Save', 'check', m.controls.save, run(() => acts.save(ta.value)));
  const openLink = async preview => {
    err.hidden = true;
    try {
      const j = await acts.link();
      const url = previewUrl(j, d.p.kind, d.p.from, { sample, withPeriod: preview || !!m.sent });
      if (!url) throw new Error('The link did not come back. Try again.');
      const abs = new URL(url, location.href).href;
      if (preview) window.open(abs, '_blank', 'noopener');
      else { await navigator.clipboard.writeText(abs); toast(m.sent ? 'Client link copied' : 'Client link copied. It opens their newest sent report; this one shows there once it is sent.', { tone: 'good' }); }
    } catch (e) { say(e); }
  };
  /* WRITES-7: no client channel (a team brand record always carries the key) = Approve and post to the team */
  const noChannel = !d.b.client_channel;
  const row1 = h('div', { class: 'rpp-btns' },
    noChannel
      ? btn('Approve and post to the team', 'send', m.controls.approveSend, run(() => acts.approveTeam(ta.value), () => toast('Posted in the team channel', { tone: 'good' })), 'primary')
      : btn('Approve and send', 'send', m.controls.approveSend, run(() => acts.approveSend(ta.value), j => toast(j && j.sent && j.sent.channel ? `Sent to ${channelWords(j.sent.channel)}` : 'Sent', { tone: 'good' })), 'primary'),
    btn('Approve only', 'check', m.controls.approve, run(() => acts.approve(ta.value))),
    btn('Do not send', 'close', m.controls.skip, run(() => acts.skip())),
    btn('Regenerate', 'refresh', m.controls.regenerate, run(() => acts.regenerate(), j => { const w = madeWords(j); if (w) toast(w, { tone: 'bad' }); })));
  const row2 = h('div', { class: 'rpp-btns' },
    btn('Preview what the client sees', 'external', m.controls.preview, () => openLink(true), 'ghost'),
    btn('Copy client link', 'link', m.controls.link, () => openLink(false), 'ghost'));
  box = h('section', { class: 'rpp no-export', 'aria-label': 'Team panel' },
    head, sentLine, scope,
    h('p', { class: 'rpp-frz muted' }, data && data.generated_at ? `Numbers as ${m.sent ? 'sent' : 'they will be sent'}, made ${dayOf(data.generated_at, d.b.tz)}.` : 'The numbers in this report were not read.'),
    pts, callBox,
    m.sent ? null : h('div', { class: 'rpp-notes' }, h('label', { class: 'rpp-l' }, 'Notes for the read'), notes, h('div', { class: 'rpp-btns' }, draftBtn, h('span', { class: 'muted rpp-ai' }, ic('ai'), AI_NOTE))),
    h('div', { class: 'rpp-ed' }, h('div', { class: 'rpp-l' }, h('span', null, 'How we read it'), count), ta, m.sent ? null : h('div', { class: 'rpp-btns' }, save)),
    m.sent ? null : row1, row2, err);
  return box;
}
