/* (2026-12-15: the "Shows: Online store" channel picker is gone; the daily's sales are every channel, split in the
   thread, Cole: "MER is the total".)
   Morning report > the client dailies (2026-12-09, Cole: "the dailies come to me first at 5am; I read them, fix them,
   add a note if I want, then send"). Send LIVES ON THE BRAND CARDS: there is no separate Send to clients section.

     dailyStrip(act)    on each Mobius brand card: the state (Waiting for you / Sent 7:12 AM / No daily today), Add note
                        and Send daily. Its buttons never open the brand sheet (stopPropagation).
     dailyBlock(act)    "Today's daily" at the top of the brand sheet: the daily DRAWN LIKE SLACK DRAWS IT (slackMessage:
                        the app's avatar, "APP 5:00 AM", the blocks with their colored bars, "1 reply" that opens the
                        thread), the note as its own message from you under it, live as you type; Fix the daily, Send.
     sendAllButton()    "Send all waiting (N)" in the Mobius brands header: every waiting daily with no note typed.
     clientOnlyCards()  a brand with a client daily and no brand card (no numbers yet) still gets sent.

   ROUND 2 (2026-12-09 night, Cole approved the mock): the daily and its thread always go as the app; the NOTE is never in
   the daily. It is its own channel message from the owner's Slack, posted right under the daily (account-health
   sendBrief, postClientNote). brief.note keeps it for the day; brief.send posts all three. A send that fails after a
   note puts the note back as it was.
   Read: GET /api/morning-report/clients (ah, owner): each brand carries `message` and `thread` (the Slack payloads,
   {text, blocks, attachments}), the sample world from sample.js sampleClients. */

import { h, svgNode } from '../../kit/v7-dom.js';
import { toast7, sheet7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { write as writeOut } from '../../write.js';
import { TILE_MARK } from '../../icons.js';
import { sampleClients, sampleClientWrite } from './sample.js';
import { APP_NAME } from '../../config.js';

const keep = (...a) => a.flat().filter(x => x != null && x !== false);
const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';
const timeOf = s => { const d = new Date(s && !/Z$|[+-]\d\d:?\d\d$/.test(s) ? String(s).replace(' ', 'T') + 'Z' : s); return isNaN(d) ? '' : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }); };
const dayWord = d => (d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '');
const stop = e => e.stopPropagation();
const initials = n => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
/* every daily write goes through write.js; the sample world answers its own */
const write = (name, body) => (isSample() && sampleClientWrite(name, body)) || writeOut(name, body);
const LABEL = /^\*[A-Za-z0-9' &]+\*$/;
/* the bar colors of the Slack post (account-health house.js STATUS_COLOR): at or over goal, between break-even and goal,
   under break-even */
export const BAR = { good: '#2EB67D', warn: '#ECB22E', bad: '#E01E5A' };
const TONE_WORD = { good: 'green: at or over goal', warn: 'yellow: between break-even and goal', bad: 'red: under break-even' };
const BAR_TONE = Object.fromEntries(Object.entries(BAR).map(([k, v]) => [v.toLowerCase(), k]));

/* ---------- pure parts (node tests) ---------- */

/** Slack mrkdwn to nodes: *bold*, _italic_, <url|label> as its label, line breaks kept; built as nodes, never markup. */
export function slackNodes(text) {
  const out = [];
  String(text || '').split('\n').forEach((line, i) => {
    if (i) out.push(h('br'));
    const parts = line.replace(/<([^|>]+)\|([^>]+)>/g, '$2').replace(/<(https?:[^>]+)>/g, '$1').split(/(\*[^*\n]+\*|(?:^|(?<=\s))_[^_\n]+_(?=\s|$))/g);
    for (const p of parts) {
      if (!p) continue;
      if (/^\*[^*]+\*$/.test(p)) out.push(h('b', null, p.slice(1, -1)));
      else if (/^_[^_]+_$/.test(p)) out.push(h('i', null, p.slice(1, -1)));
      else out.push(p);
    }
  });
  return out;
}
/** The daily's lines by kind (the hand edit box and an old daily kept as text): the title, bold labels, plain lines, the gray lines. */
export function dailyLines(text) {
  return String(text || '').replace(/\r/g, '').split('\n').map((l, i) => {
    const t = l.trim();
    if (!t) return null;
    if (i === 0 && /^\*[^*]+\*$/.test(t)) return { kind: 'title', text: t.slice(1, -1) };
    if (LABEL.test(t)) return { kind: 'label', text: t.slice(1, -1) };
    if (/^_[^_]+_$/.test(t)) return { kind: 'ctx', text: t.slice(1, -1) };
    return { kind: 'line', text: t };
  }).filter(Boolean);
}
/** What a daily's state says. */
export function stateWords(b) {
  if (!b) return { tone: 'quiet', word: 'No daily today' };
  if (b.status === 'sent') return { tone: 'good', word: 'Sent' + (b.sent_at ? ' ' + timeOf(b.sent_at) : '') };
  if (b.status === 'skipped' || b.status === 'none') return { tone: 'quiet', word: 'No daily today' };
  if (b.status === 'handled') return { tone: 'quiet', word: 'Not sent on purpose' };
  if (b.status === 'error') return { tone: 'bad', word: 'Could not be written' };
  return { tone: 'warn', word: 'Waiting for you' };
}
/** What the covering weekly (or monthly) report's state says (Mondays and the 1st: the daily is skipped for it). */
export function reportWords(r) {
  if (!r) return null;
  const kind = r.period === 'monthly' ? 'Monthly' : 'Weekly';
  if (r.status === 'sent') return { tone: 'good', word: kind + ' sent' + (r.sent_at ? ' ' + timeOf(r.sent_at) : '') };
  if (r.read_status === 'approved') return { tone: 'warn', word: kind + ': summary approved, not sent' };
  if (r.read_status === 'drafted') return { tone: 'warn', word: kind + ': summary waiting for you' };
  if (r.read_status === 'points') return { tone: 'warn', word: kind + ': talking points ready' };
  return { tone: 'warn', word: kind + ' drafted, no summary yet' };
}
/** A daily kept only as text (an old row, or no payload in the answer) as a Slack message: the worker's textCard shape,
    the title line as the header and the rest inside yesterday's bar. */
export function textMessage(text, tone) {
  const L = String(text || '').replace(/\r/g, '').split('\n');
  const t = (L[0] || '').trim();
  if (!/^\*[^*]+\*$/.test(t)) return { text: t, blocks: [{ type: 'section', text: { type: 'mrkdwn', text: String(text || '') } }], attachments: [] };
  const body = L.slice(1).join('\n').trim();
  const inner = body ? [{ type: 'section', text: { type: 'mrkdwn', text: body } }] : [];
  return { text: t.slice(1, -1), blocks: [{ type: 'header', text: { type: 'plain_text', text: t.slice(1, -1) } }],
    attachments: inner.length ? [{ color: BAR[tone] || '#9a9a9a', blocks: inner }] : [] };
}
/** The worst bar on a message (the daily's own tone for its aria label): red over yellow over green. */
export function messageTone(m) {
  const t = new Set(((m && m.attachments) || []).map(a => BAR_TONE[String(a.color || '').toLowerCase()]).filter(Boolean));
  return t.has('bad') ? 'bad' : t.has('warn') ? 'warn' : t.has('good') ? 'good' : null;
}

/* ---------- a Slack message, drawn ---------- */
/** One Block Kit block as nodes: header, section (text and two-across fields), context, divider, actions (buttons). */
function blockNode(b) {
  if (!b || !b.type) return null;
  if (b.type === 'header') return h('div', { class: 'mr-sk-hd' }, (b.text && b.text.text) || '');
  if (b.type === 'divider') return h('hr', { class: 'mr-sk-hr' });
  if (b.type === 'context') return h('div', { class: 'mr-sk-cx' }, (b.elements || []).map(e => h('span', null, slackNodes(e.text || ''))));
  if (b.type === 'actions') return h('div', { class: 'mr-sk-ac' }, (b.elements || []).map(e => (e.url
    ? h('a', { class: 'mr-sk-btn', href: e.url, target: '_blank', rel: 'noopener' }, (e.text && e.text.text) || 'Open')
    : h('span', { class: 'mr-sk-btn' }, (e.text && e.text.text) || ''))));
  if (b.type === 'section') return h('div', { class: 'mr-sk-sec' },
    ...keep(b.text ? h('div', { class: 'mr-sk-tx' }, slackNodes(b.text.text)) : null,
      b.fields ? h('div', { class: 'mr-sk-fl' }, b.fields.map(f => h('div', { class: 'mr-sk-f' }, slackNodes(f.text)))) : null));
  return null;
}
/** The blocks of a message, then each attachment as a block with its colored bar down the left. */
export function messageBody(m) {
  if (!m) return h('div', { class: 'mr-sk-body' }, h('p', { class: 'mr-note' }, 'No daily written.'));
  return h('div', { class: 'mr-sk-body' }, ...keep((m.blocks || []).map(blockNode),
    (m.attachments || []).map(a => h('div', { class: 'mr-sk-att', style: { '--bar': a.color || '#9a9a9a' } }, keep((a.blocks || []).map(blockNode))))));
}
const appAvatar = () => h('span', { class: 'mr-sk-av app', 'aria-hidden': 'true' }, svgNode(TILE_MARK));
const personAvatar = name => h('span', { class: 'mr-sk-av you', 'aria-hidden': 'true' }, initials(name));
/** A message row: the avatar, the name line (the app gets the APP tag), then the body. */
export function messageRow({ app = false, name, time, body, cls = '' }) {
  return h('div', { class: 'mr-sk-msg' + (cls ? ' ' + cls : '') },
    app ? appAvatar() : personAvatar(name),
    h('div', { class: 'mr-sk-main' },
      h('div', { class: 'mr-sk-who' }, h('b', null, name), app ? h('span', { class: 'mr-sk-tag' }, 'APP') : null, h('span', { class: 'mr-sk-time' }, time || '')),
      body));
}
/** The daily as the client's channel shows it: the app's message, "1 reply" that opens the thread under it, then the
    note as its own message from the person (or nothing). `note` is a node the caller keeps to update as they type. */
export function slackPreview({ message, thread, time = '5:00 AM', noteNode = null, name = '' }) {
  const tone = messageTone(message);
  const wrap = h('div', { class: 'mr-sk', role: 'group', 'aria-label': 'The daily as ' + (name || 'the client') + ' sees it in Slack' + (tone ? ', ' + TONE_WORD[tone] + ' yesterday' : '') });
  const main = messageRow({ app: true, name: APP_NAME, time, body: messageBody(message) });
  wrap.append(main);
  if (thread && ((thread.blocks || []).length || (thread.attachments || []).length)) {
    const head = (thread.blocks || []).find(b => b.type === 'header');
    const panel = h('div', { class: 'mr-sk-thread', hidden: true }, messageRow({ app: true, name: APP_NAME, time, body: messageBody(thread) }));
    const open = h('button', { type: 'button', class: 'mr-sk-rep', 'aria-expanded': 'false' }, appAvatar(), h('b', null, '1 reply'), h('span', null, head ? head.text.text : 'Thread'), h('span', { class: 'mr-sk-arr' }, 'Show'));
    open.addEventListener('click', () => {
      const show = panel.hidden;
      panel.hidden = !show; open.setAttribute('aria-expanded', String(show));
      open.querySelector('.mr-sk-arr').textContent = show ? 'Hide' : 'Show';
    });
    main.querySelector('.mr-sk-main').append(open);
    wrap.append(panel);
  }
  if (noteNode) wrap.append(noteNode);
  return wrap;
}
/** The note's own message from the person, kept live: set(text) redraws it, an empty note hides it. */
function noteMessage(name, text) {
  const body = h('div', { class: 'mr-sk-body' }, h('div', { class: 'mr-sk-tx' }));
  const row = messageRow({ name, time: 'right after', body, cls: 'note' });
  const set = t => { const v = String(t || '').trim(); row.hidden = !v; body.firstChild.replaceChildren(...slackNodes(v)); };
  set(text);
  return { node: row, set };
}

/* ---------- the store: one read for the page, every part repaints from it ---------- */
let D = null, ASK = null, BUSY = false;
const NOTES = new Map();
const PAINTERS = new Set();
const repaint = () => { for (const p of [...PAINTERS]) { if (p.el.isConnected) { p.seen = true; p.paint(); } else if (p.seen) PAINTERS.delete(p); } };
/* a part paints now and on every change; one not on the page yet (a sheet being built) is kept until it was on it */
function painter(el, paint) { const p = { el, seen: false, paint }; PAINTERS.add(p); paint(); setTimeout(() => { if (el.isConnected) p.seen = true; }, 0); return el; }
const dailyOf = act => (D && (D.brands || []).find(b => b.act_id === act)) || null;
const waiting = () => ((D && D.brands) || []).filter(b => b.status === 'draft');
const noteOf = b => (NOTES.has(b.act_id) ? NOTES.get(b.act_id) : (b.note || ''));
const noteName = () => ((D && D.sender && D.sender.note_name) || 'You');

async function readClients(fresh, lite = false) {
  if (isSample()) { await new Promise(r => setTimeout(r, 30)); return { data: sampleClients(), error: null }; }
  return load('/api/morning-report/clients' + (lite ? '?lite=1' : ''), 'ah', { maxAge: fresh ? 0 : 60e3, fresh });
}
/** Read (or read again) and repaint every part. The page calls this once per draw. */
export function loadDailies(fresh = false) {
  if (ASK && !fresh) return ASK;
  /* 2026-12-15: the full answer builds every brand's Slack preview (~8 s). The quick read (states only) comes first so
     the cards show Send daily at once; the full one replaces it for the brand sheet's preview. */
  const quick = isSample() ? Promise.resolve() : readClients(true, true).then(q => {
    if (!q.data || q.data.error) return;
    if (!D || D.lite) D = q.data;
    else {   /* after a send: the new states now, the previews already shown stay until the full read lands */
      const by = new Map((q.data.brands || []).map(x => [x.act_id, x]));
      D = { ...D, waiting: q.data.waiting, brands: (D.brands || []).map(b => { const n = by.get(b.act_id); return n ? { ...b, status: n.status, sent_at: n.sent_at, link: n.link, note: n.note, note_sent: n.note_sent, report: n.report } : b; }) };
    }
    repaint();
  }).catch(() => {});
  ASK = readClients(fresh).then(async r => {
    await quick;
    if (!r.data || r.data.error) D = D && !D.lite ? D : { ...(D || { brands: [] }), error: errText(r.error || r.data) };
    else D = r.data;
    repaint();
    return D;
  }).catch(e => { D = D || { brands: [], error: errText(e) }; repaint(); return D; });
  return ASK;
}
const refresh = () => loadDailies(true);

/* ---------- writes ---------- */
/** One send: the note (if changed) saved for the day, then the existing send, which posts the daily, its thread and the
    note under it; a failed send puts the note back. */
async function sendDaily(b, { batch = false } = {}) {
  const note = noteOf(b).trim();
  let undo = null;
  try {
    if (note !== String(b.note || '').trim()) {
      const j = await write('brief.note', { act: b.act_id, date: b.date, text: note });
      if (j && j.error) throw new Error(j.error);
      undo = () => write('brief.note', { act: b.act_id, date: b.date, text: b.note || '' });
    }
    const r = await write('brief.send', { act: b.act_id, date: b.date });
    if (r && r.error) throw new Error(r.error);
    NOTES.delete(b.act_id);
    if (!batch) toast7({ text: 'Sent to ' + b.name + (note ? ', with your note under it.' : '.') });
    return { ok: true };
  } catch (e) {
    if (undo) { try { await undo(); } catch {} }
    return { ok: false, why: errText(e) };
  } finally { if (!batch) await refresh(); }
}
/** Save the note only: it goes out as its own message under the daily when it is sent. */
async function saveNote(b, text) {
  const j = await write('brief.note', { act: b.act_id, date: b.date, text: String(text || '').trim() });
  if (j && j.error) throw new Error(j.error);
  NOTES.delete(b.act_id);
  await refresh();
}

/* No goal for the month (2026-12-17, Cole: VetriPaws could not send). Nothing blocks: the daily writes and sends with no
   plan line, and this offers the month's goal right here (sales + ad spend, the same plan.save the Plan page uses).
   Saved, the next rewrite of the daily carries the plan line. */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const GOAL_OPEN = new Set();
function goalOffer(b, repaint) {
  if (!b || !b.goal_missing) return null;
  const ym = String(b.date || '').slice(0, 7), mon = MONTHS[+ym.slice(5, 7) - 1] || 'this month';
  const box = h('div', { class: 'mr-goal' });
  const toggle = h('button', { type: 'button', class: 'l7-btn sm', 'aria-expanded': String(GOAL_OPEN.has(b.act_id)) }, GOAL_OPEN.has(b.act_id) ? 'Close' : 'Set ' + mon + '’s goal');
  toggle.addEventListener('click', () => { GOAL_OPEN.has(b.act_id) ? GOAL_OPEN.delete(b.act_id) : GOAL_OPEN.add(b.act_id); repaint(); });
  const parts = [h('div', { class: 'mr-dl-row' }, h('span', { class: 'mr-note' }, 'No ' + mon + ' goal yet. The daily still sends, with no plan line.'), toggle)];
  if (GOAL_OPEN.has(b.act_id)) {
    const sales = h('input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', placeholder: '25000', 'aria-label': mon + ' sales goal for ' + b.name });
    const spend = h('input', { type: 'number', min: '0', step: '1', inputmode: 'numeric', placeholder: '8000', 'aria-label': mon + ' ad spend for ' + b.name });
    const save = h('button', { type: 'button', class: 'l7-btn sm' }, 'Save goal');
    const why = h('p', { class: 'mr-cl-msg', role: 'status' });
    save.addEventListener('click', async () => {
      const S = +sales.value, P = spend.value === '' ? null : +spend.value;
      if (!(S > 0)) { why.textContent = 'Type the month’s sales goal (a number above 0).'; return; }
      save.disabled = true; save.textContent = 'Saving...';
      try {
        await writeOut('plan.save', { act: b.act_id, month: ym, sales: S, spend: P, amer: null, reagree: true });
        b.goal_missing = false; GOAL_OPEN.delete(b.act_id);
        toast7({ text: b.name + '’s ' + mon + ' goal is saved. Rewrite the daily to add the plan line.' });
        repaint();
      } catch (e) { save.disabled = false; save.textContent = 'Save goal'; why.textContent = 'Not saved: ' + errText(e); }
    });
    parts.push(h('div', { class: 'mr-goal-f' }, h('label', { class: 'mr-lab' }, 'Sales goal ($)', sales), h('label', { class: 'mr-lab' }, 'Ad spend ($, optional)', spend), save), why);
  }
  box.replaceChildren(...parts);
  return box;
}

/* ---------- on the brand card ---------- */
/** The strip at the foot of a brand card. */
export function dailyStrip(act, name) {
  const el = h('div', { class: 'mr-dl', role: 'group', 'aria-label': 'Daily for ' + name });
  el.addEventListener('click', stop); el.addEventListener('keydown', stop); el.addEventListener('pointerdown', stop);
  let open = false, focus = false, msg = '';
  return painter(el, () => {
    if (!D) { el.replaceChildren(h('span', { class: 'mr-pill quiet' }, 'Reading the daily...')); return; }
    const b = dailyOf(act), st = stateWords(b);
    const chip = h('span', { class: 'mr-pill ' + st.tone }, st.word);
    if (!b || b.status !== 'draft') {
      const rows = [h('div', { class: 'mr-dl-row' }, ...keep(chip, b && b.status === 'sent' && b.link ? h('a', { class: 'mr-link', href: b.link, target: '_blank', rel: 'noopener' }, 'Open in Slack ↗') : null,
        b && b.can_write_daily ? writeAnywayBtn(b, 'sm', m => { msg = m; repaint(); }) : null))];
      const rw = b && reportWords(b.report);
      if (rw) rows.push(h('div', { class: 'mr-dl-row' }, h('span', { class: 'mr-pill ' + rw.tone }, rw.word), h('span', { class: 'mr-dl-go' }, h('span', { class: 'mr-note' }, 'Open the brand to review and send'))));
      const go = goalOffer(b, repaint); if (go) rows.push(go);
      if (msg) rows.push(h('p', { class: 'mr-cl-msg', role: 'status' }, msg));
      el.replaceChildren(...rows);
      return;
    }
    /* plain on the card: the page's one ember button is Send all in the glow (2026-12-15 Construct review) */
    const sendBtn = h('button', { type: 'button', class: 'l7-btn sm' }, 'Send daily');
    const noteBtn = h('button', { type: 'button', class: 'l7-btn sm', 'aria-expanded': String(open) }, open ? 'Close note' : b.note ? 'Edit note' : 'Add note');
    const parts = [h('div', { class: 'mr-dl-row' }, chip, h('span', { class: 'mr-dl-go' }, noteBtn, sendBtn))];
    if (open) {
      const ta = h('textarea', { rows: '2', maxlength: '600', placeholder: 'A line from you to the client', 'aria-label': 'Your note for ' + b.name });
      ta.value = noteOf(b);
      ta.addEventListener('input', () => NOTES.set(act, ta.value));
      parts.push(h('label', { class: 'mr-lab' }, 'Your note (goes out as you, right under the daily)', ta));
      if (focus) { focus = false; setTimeout(() => ta.isConnected && ta.focus(), 0); }
    }
    const go = goalOffer(b, repaint); if (go) parts.push(go);
    if (msg) parts.push(h('p', { class: 'mr-cl-msg', role: 'status' }, msg));
    el.replaceChildren(...parts);
    noteBtn.addEventListener('click', () => { open = !open; focus = open; msg = ''; repaint(); });
    sendBtn.addEventListener('click', async () => {
      sendBtn.disabled = true; noteBtn.disabled = true; sendBtn.textContent = 'Sending...'; msg = '';
      const r = await sendDaily(b);
      if (r.ok) open = false; else msg = 'Not sent: ' + r.why;
      repaint();
    });
  });
}

/* ---------- in the brand sheet ---------- */
function fromLine() {
  const S = (D && D.sender) || {};
  const warn = S.ready === false || S.note_ready === false;
  return h('p', { class: 'mr-cl-from' + (warn ? ' warn' : '') },
    'The daily and its thread come from ', h('b', null, APP_NAME), '. Your note comes from ', h('b', null, noteName() + ' (your Slack)'), '.',
    S.ready === false ? ' ' + APP_NAME + ' cannot post to Slack right now.' : '',
    S.note_ready === false ? ' Your Slack sign-in is missing, so a note cannot go out.' : '');
}
/** The daily's Slack message: the payload from the worker, else drawn from its text. */
const messageOf = b => b.message || textMessage(b.text, b.tone);
/** "Today's daily" at the top of the brand sheet. */
export function dailyBlock(act, name) {
  const el = h('div', { class: 'mr-shs mr-cl mr-dlb', role: 'region', 'aria-label': 'Today’s daily for ' + name });
  let editing = false, msg = '';
  return painter(el, () => {
    const head = (chip, sub) => h('div', { class: 'mr-cardh' }, h('h3', null, 'Today’s daily'), h('span', { class: 'mr-dlb-s' }, ...keep(sub ? h('span', { class: 's' }, sub) : null, chip)));
    if (!D || D.lite) { el.replaceChildren(head(null), h('p', { class: 'mr-note' }, 'Reading the daily...')); return; }
    const b = dailyOf(act), st = stateWords(b), chip = h('span', { class: 'mr-pill ' + st.tone }, st.word);
    if (!b) { el.replaceChildren(head(chip), h('p', { class: 'mr-note' }, D.error ? 'The dailies could not be read: ' + D.error : name + ' has no client daily for ' + dayWord(D.date) + '. A brand gets one here when Review first is on.')); return; }
    if (b.status !== 'draft' && b.status !== 'sent') {
      /* Monday / the 1st (or a day with no daily): the report that covers it first, then the daily can still be written */
      const rows = [head(chip, 'For ' + dayWord(b.date))];
      if (b.text) rows.push(h('p', { class: 'mr-note' }, b.text.replace(/\*/g, '')));
      if (b.report) rows.push(weeklyBox(b));
      { const go = goalOffer(b, repaint); if (go) rows.push(go); }
      if (b.can_write_daily) rows.push(h('div', { class: 'mr-cl-go' }, writeAnywayBtn(b, '', m => { msg = m; repaint(); })),
        h('p', { class: 'mr-note' }, b.report ? 'The ' + (b.report.period === 'monthly' ? 'monthly' : 'weekly') + ' covers this day, so no daily was written. You can still write and send one.' : 'You can still write and send one.'));
      if (msg) rows.push(h('p', { class: 'mr-cl-msg', role: 'status' }, msg));
      el.replaceChildren(...rows);
      return;
    }
    const parts = [head(chip, 'For ' + dayWord(b.date)), fromLine()];
    { const go = goalOffer(b, repaint); if (go) parts.push(go); }
    if (b.edited && b.status === 'draft') parts.push(h('p', { class: 'mr-note' }, 'Fixed by hand: it goes out exactly as written.'));
    if (b.error) parts.push(h('p', { class: 'mr-note' }, 'Not read: ' + b.error));
    const sent = b.status === 'sent';
    const shownNote = sent ? (b.note_sent && b.note_sent.text) || '' : noteOf(b);
    const live = noteMessage(sent ? noteName() : noteName(), shownNote);
    if (editing && b.status === 'draft') parts.push(editBox(b, () => { editing = false; repaint(); }));
    else parts.push(slackPreview({ message: messageOf(b), thread: b.thread, time: sent && b.sent_at ? timeOf(b.sent_at) : '5:00 AM', noteNode: live.node, name: b.name }));
    if (sent) parts.push(h('div', { class: 'mr-cl-done' }, h('span', null, 'Sent' + (b.sent_at ? ' at ' + timeOf(b.sent_at) + ' Central' : '') + (b.note_sent ? ', with your note' : '')), b.link ? h('a', { class: 'mr-link', href: b.link, target: '_blank', rel: 'noopener' }, 'Open in Slack ↗') : null));
    else if (b.status === 'draft' && !editing) {
      const ta = h('textarea', { rows: '2', maxlength: '600', placeholder: 'Christmas order-by ads go live Thursday.', 'aria-label': 'Your note for ' + b.name });
      ta.value = noteOf(b);
      ta.addEventListener('input', () => { NOTES.set(act, ta.value); live.set(ta.value); });
      const save = h('button', { type: 'button', class: 'l7-btn' }, 'Save note');
      const fix = h('button', { type: 'button', class: 'l7-btn' }, 'Fix the daily');
      const send = h('button', { type: 'button', class: 'l7-btn yes' }, 'Send daily');
      save.addEventListener('click', async () => {
        save.disabled = true; save.textContent = 'Saving...';
        try { await saveNote(b, ta.value); toast7({ text: ta.value.trim() ? 'Note saved. It goes out as you, under the daily.' : 'Note taken off.' }); }
        catch (e) { save.disabled = false; save.textContent = 'Save note'; toast7({ text: 'Not saved: ' + errText(e) }); }
      });
      fix.addEventListener('click', () => { editing = true; msg = ''; repaint(); });
      send.addEventListener('click', async () => {
        send.disabled = true; fix.disabled = true; save.disabled = true; send.textContent = 'Sending...'; msg = '';
        const r = await sendDaily(b);
        if (!r.ok) { msg = 'Not sent: ' + r.why; repaint(); }
      });
      parts.push(h('label', { class: 'mr-lab' }, 'Your note (optional, goes out as you, right under the daily, never inside it)', ta),
        msg ? h('p', { class: 'mr-cl-msg', role: 'status' }, msg) : null,
        h('div', { class: 'mr-cl-go' }, save, fix, send));
    }
    el.replaceChildren(...keep(parts));
  });
}
/* "Write the daily anyway": a skipped day (the weekly covers it) still gets a daily on request (POST /api/brief-draft).
   It lands as a draft and the normal Add note / Send daily flow takes over. */
function writeAnywayBtn(b, size, say) {
  const btn = h('button', { type: 'button', class: 'l7-btn' + (size ? ' ' + size : '') }, 'Write the daily anyway');
  btn.addEventListener('click', async () => {
    btn.disabled = true; btn.textContent = 'Writing...';
    try {
      const j = await write('brief.draft', { act: b.act_id, date: b.date });
      if (j && j.error) throw new Error(j.error);
      toast7({ text: 'Written. Read it, add a note if you want, then send.' });
      await refresh();
    } catch (e) { btn.disabled = false; btn.textContent = 'Write the daily anyway'; say('Not written: ' + errText(e)); }
  });
  return btn;
}
/* The covering report on the brand sheet: its state, the team's talking points, the Summary (draft it from the call
   notes, fix it, approve and send). The same writes v5 Reports uses (read.draft, read.approve with send). */
function weeklyBox(b) {
  const r = b.report, rw = reportWords(r), kind = r.period === 'monthly' ? 'monthly' : 'weekly';
  const box = h('div', { class: 'mr-cl-wk' });
  const say = (t) => { const m = box.querySelector('.mr-cl-msg') || box.appendChild(h('p', { class: 'mr-cl-msg', role: 'status' })); m.textContent = t; };
  const parts = [h('div', { class: 'mr-dl-row' }, h('b', null, 'This ' + kind + ' report (' + dayWord(r.start) + ' to ' + dayWord(r.end) + ')'), h('span', { class: 'mr-pill ' + rw.tone }, rw.word))];
  if (r.status === 'sent') { parts.push(h('a', { class: 'mr-link', href: r.link, target: '_blank', rel: 'noopener' }, 'Open in Reports ↗')); box.replaceChildren(...parts); return box; }
  const pts = r.points && r.points.points || [];
  if (pts.length) parts.push(h('p', { class: 'mr-lab' }, 'Talking points for the call (team only)'),
    h('ul', { class: 'mr-cl-pts' }, pts.map(p => h('li', null, p.line + (p.why ? ' (' + p.why + ')' : '')))));
  const text = r.read_text || r.draft || '';
  const ta = h('textarea', { rows: '6', maxlength: '2000', placeholder: 'Draft the summary from the call notes, or write it here.', 'aria-label': 'The ' + kind + ' summary for ' + b.name });
  ta.value = text;
  parts.push(h('label', { class: 'mr-lab' }, 'Summary (goes to the client at the top of the report)', ta));
  const draft = h('button', { type: 'button', class: 'l7-btn' }, text ? 'Draft it again' : 'Draft the summary');
  const send = h('button', { type: 'button', class: 'l7-btn yes' }, 'Approve and send ' + kind);
  const open = h('a', { class: 'mr-link', href: r.link, target: '_blank', rel: 'noopener' }, 'Open in Reports ↗');
  const body = { act: b.act_id, period: r.period, start: r.start };
  draft.addEventListener('click', async () => {
    draft.disabled = true; draft.textContent = 'Drafting...';
    try { const j = await write('read.draft', body); if (j && j.error) throw new Error(j.error); toast7({ text: 'Summary drafted. Read it, fix it, then send.' }); await refresh(); }
    catch (e) { draft.disabled = false; draft.textContent = 'Draft the summary'; say('Not drafted: ' + errText(e)); }
  });
  send.addEventListener('click', async () => {
    const v = ta.value.trim();
    if (!v) { say('Write or draft the summary first.'); return; }
    send.disabled = true; draft.disabled = true; send.textContent = 'Sending...';
    try {
      const j = await write('read.approve', { ...body, text: v, send: true });
      if (j && (j.error || j.ok === false)) throw new Error(j.error || 'Not sent');
      toast7({ text: 'The ' + kind + ' went to ' + b.name + '.' }); await refresh();
    } catch (e) { send.disabled = false; draft.disabled = false; send.textContent = 'Approve and send ' + kind; say('Not sent: ' + errText(e)); }
  });
  parts.push(h('div', { class: 'mr-cl-go' }, open, draft, send));
  box.replaceChildren(...parts);
  return box;
}
/* Fix the daily: the text itself, Save keeps it as the hand edit (brief.post) */
function editBox(b, done) {
  const ta = h('textarea', { rows: '14', class: 'mr-cl-edit', 'aria-label': 'The daily for ' + b.name });
  ta.value = b.text || '';
  const save = h('button', { type: 'button', class: 'l7-btn yes' }, 'Save the daily');
  const back = h('button', { type: 'button', class: 'l7-btn' }, 'Cancel');
  const reset = b.edited ? h('button', { type: 'button', class: 'l7-btn' }, 'Back to the built daily') : null;
  const box = h('div', { class: 'mr-cl-edw' }, h('p', { class: 'mr-note' }, 'The first line is the title. Words in *stars* go out bold. A fixed daily goes out inside yesterday’s colored bar, exactly as typed. Your note stays its own message.'), ta, h('div', { class: 'mr-cl-go' }, ...keep(back, reset, save)));
  setTimeout(() => ta.isConnected && ta.focus(), 0);
  back.addEventListener('click', done);
  if (reset) reset.addEventListener('click', async () => {
    reset.disabled = true;
    try { await write('brief.post', { act: b.act_id, date: b.date, text: '', reset: true }); toast7({ text: 'Back to the built daily.' }); await refresh(); done(); }
    catch (e) { reset.disabled = false; toast7({ text: 'Not done: ' + errText(e) }); }
  });
  save.addEventListener('click', async () => {
    const v = ta.value.trim();
    if (!v) { toast7({ text: 'The daily cannot be empty. Use Cancel instead.' }); return; }
    save.disabled = true; save.textContent = 'Saving...';
    try { const j = await write('brief.post', { act: b.act_id, date: b.date, text: v }); if (j && j.error) throw new Error(j.error); toast7({ text: 'Saved. Send daily posts this text.' }); await refresh(); done(); }
    catch (e) { save.disabled = false; save.textContent = 'Save the daily'; toast7({ text: 'Not saved: ' + errText(e) }); }
  });
  return box;
}

/* ---------- the header button ---------- */
/** "Send all waiting (N)": every waiting daily with no note typed, one at a time. Hidden with none waiting. */
export function sendAllButton() {
  const btn = h('button', { type: 'button', class: 'l7-btn yes sm mr-sendall', hidden: true });
  const ready = () => waiting().filter(b => !(NOTES.get(b.act_id) || '').trim());
  btn.addEventListener('click', async () => {
    const list = ready();
    if (!list.length || BUSY) return;
    BUSY = true; btn.disabled = true; btn.textContent = 'Sending ' + list.length + '...';
    let ok = 0; const bad = [];
    for (const b of list) { const r = await sendDaily(b, { batch: true }); if (r.ok) ok++; else bad.push(b.name + ': ' + r.why); }
    BUSY = false;
    toast7({ text: ok === list.length ? 'Sent all ' + ok + '.' : 'Sent ' + ok + ' of ' + list.length + '. Not sent: ' + bad.join('; ') });
    await refresh();
  });
  return painter(btn, () => {
    const n = ready().length;
    btn.hidden = !D || !n;
    btn.disabled = BUSY;
    if (!BUSY) btn.textContent = 'Send all waiting (' + n + ')';
  });
}

/* ---------- dailies with no brand card ---------- */
/** Small cards for client dailies whose brand has no card on the page (no numbers yet). acts: the cards shown. */
export function clientOnlyCards(acts) {
  const el = h('div', { class: 'mr-dl-only' });
  const have = new Set(acts || []);
  return painter(el, () => {
    const list = ((D && D.brands) || []).filter(b => !have.has(b.act_id));
    if (!list.length) { el.replaceChildren(); return; }
    el.replaceChildren(h('h3', { class: 'mr-dl-onlyh' }, 'Dailies for brands with no card'),
      h('div', { class: 'mr-grid4' }, list.map(b => {
        const open = h('button', { type: 'button', class: 'mr-bc-open', 'aria-label': b.name + ': read the daily' }, h('div', { class: 'mr-hd' }, h('span', { class: 'nm' }, b.name)), h('p', { class: 'mr-note' }, 'No numbers on this page yet. Tap to read the daily.'));
        const card = h('div', { class: 'mr-card mr-bc' }, open, dailyStrip(b.act_id, b.name));
        open.addEventListener('click', () => sheet7({ title: b.name, body: h('div', { class: 'mr-sh mr' }, dailyBlock(b.act_id, b.name)), wide: true, expand: true }));
        return card;
      })));
  });
}
