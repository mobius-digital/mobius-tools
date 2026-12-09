/* Morning report > the client dailies (2026-12-09, Cole: "the dailies come to me first at 5am; I read them, fix them,
   add a note if I want, then send"). Send LIVES ON THE BRAND CARDS (Morning report fixes, the same day): there is no
   separate Send to clients section any more.

     dailyStrip(act)    on each Mobius brand card: the state (Waiting for you / Sent 7:12 AM / No daily today), Add note
                        and Send daily. Its buttons never open the brand sheet (stopPropagation).
     dailyBlock(act)    "Today's daily" at the top of the brand sheet: who it is sent as, which sales channels it shows
                        (a tap changes the brand setting, rules doc daily_channels), the daily exactly as the client sees
                        it (bold caps labels, the green or yellow bar), the note, Fix the daily, Send daily.
     sendAllButton()    "Send all waiting (N)" in the Mobius brands header: every waiting daily with no note typed.
     clientOnlyCards()  a brand with a client daily and no brand card (no store numbers yet) still gets sent.

   The NOTE is the daily's WHAT WE'RE DOING (brief.note, PUT /api/brief-note with the day): the worker builds the daily
   again with it, so the preview shows it in place and the post keeps its bar. A daily fixed by hand gets the note as its
   WHAT WE'RE DOING section instead (brief.post), because a hand edit is sent exactly as typed.
   Sending is the EXISTING path, never a second one: brief.send (POST /api/brief-send). A send that fails after a note
   puts the note (or the hand edit) back as it was.
   Read: GET /api/morning-report/clients (ah, owner), the sample world from sample.js sampleClients. */

import { h } from '../../kit/v7-dom.js';
import { toast7, sheet7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { write as writeOut } from '../../write.js';
import { sampleClients, sampleClientWrite } from './sample.js';
import { APP_NAME, APP_SENDER_ID } from '../../config.js';

const keep = (...a) => a.flat().filter(x => x != null && x !== false);
const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';
const CH = { amazon: 'Amazon', tiktok_shop: 'TikTok Shop', whatnot: 'Whatnot', pos: 'In person', draft: 'Draft orders', web: 'Online store', other: 'Other' };
const chName = id => CH[id] || id;
const timeOf = s => { const d = new Date(s && !/Z$|[+-]\d\d:?\d\d$/.test(s) ? String(s).replace(' ', 'T') + 'Z' : s); return isNaN(d) ? '' : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }); };
const dayWord = d => (d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '');
const stop = e => e.stopPropagation();
/* every daily write goes through write.js; the sample world answers its own (a brand sheet's Meta page swaps the
   page-wide sample writer for the ads one, so the dailies never rely on it) */
const write = (name, body) => (isSample() && sampleClientWrite(name, body)) || writeOut(name, body);
const LABEL = /^\*[A-Z0-9' &]+\*$/;
/* the bar colors of the Slack post (account-health house.js STATUS_COLOR) */
export const BAR = { good: '#2EB67D', warn: '#ECB22E' };

/* ---------- pure parts (node tests) ---------- */

/** Slack mrkdwn to nodes: *bold*, <url|label> as its label, line breaks kept; built as nodes, never markup. */
export function slackNodes(text) {
  const out = [];
  String(text || '').split('\n').forEach((line, i) => {
    if (i) out.push(h('br'));
    const parts = line.replace(/<([^|>]+)\|([^>]+)>/g, '$2').replace(/<(https?:[^>]+)>/g, '$1').split(/(\*[^*\n]+\*)/g);
    for (const p of parts) if (p) out.push(/^\*[^*]+\*$/.test(p) ? h('b', null, p.slice(1, -1)) : p);
  });
  return out;
}
/** The daily's lines by kind, for the preview: the title (first *line*), bold caps labels, plain lines, the gray source line. */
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
/** A hand-edited daily takes the note as its WHAT WE'RE DOING section (replacing one that is there), above the gray line. */
export function withDoing(text, note) {
  const L = String(text || '').split('\n'), n = String(note || '').trim();
  const at = L.findIndex(l => l.trim() === "*WHAT WE'RE DOING*");
  if (at >= 0) { let end = at + 1; while (end < L.length && !LABEL.test(L[end].trim()) && !/^_[^_]+_$/.test(L[end].trim())) end++; L.splice(at, end - at); }
  if (!n) return L.join('\n');
  const ctx = L.length && /^_[^_]+_$/.test(L[L.length - 1].trim()) ? L.length - 1 : L.length;
  L.splice(ctx, 0, "*WHAT WE'RE DOING*", n);
  return L.join('\n');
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

async function readClients(fresh) {
  if (isSample()) { await new Promise(r => setTimeout(r, 30)); return { data: sampleClients(), error: null }; }
  return load('/api/morning-report/clients', 'ah', { maxAge: fresh ? 0 : 60e3, fresh });
}
/** Read (or read again) and repaint every part. The page calls this once per draw. */
export function loadDailies(fresh = false) {
  if (ASK && !fresh) return ASK;
  ASK = readClients(fresh).then(r => {
    if (!r.data || r.data.error) D = D || { brands: [], error: errText(r.error || r.data) };
    else D = r.data;
    repaint();
    return D;
  }).catch(e => { D = D || { brands: [], error: errText(e) }; repaint(); return D; });
  return ASK;
}
const refresh = () => loadDailies(true);

/* ---------- writes ---------- */
/** One send: the note (if any) into the daily, then the existing send; a failed send puts things back. */
async function sendDaily(b, { batch = false } = {}) {
  const note = (NOTES.has(b.act_id) ? NOTES.get(b.act_id) : '').trim();
  let undo = null;
  try {
    if (note && note !== String(b.note || '').trim()) {
      if (b.edited) {
        const j = await write('brief.post', { act: b.act_id, date: b.date, text: withDoing(b.text, note) });
        if (j && j.error) throw new Error(j.error);
        undo = () => write('brief.post', { act: b.act_id, date: b.date, text: b.text });
      } else {
        const j = await write('brief.note', { act: b.act_id, date: b.date, text: note });
        if (j && j.error) throw new Error(j.error);
        undo = () => write('brief.note', { act: b.act_id, date: b.date, text: b.note || '' });
      }
    }
    const r = await write('brief.send', { act: b.act_id, date: b.date });
    if (r && r.error) throw new Error(r.error);
    NOTES.delete(b.act_id);
    if (!batch) toast7({ text: 'Sent to ' + b.name + '.' });
    return { ok: true };
  } catch (e) {
    if (undo) { try { await undo(); } catch {} }
    return { ok: false, why: errText(e) };
  } finally { if (!batch) await refresh(); }
}
/** Save the note only (the preview then shows it as WHAT WE'RE DOING). */
async function saveNote(b, text) {
  const v = String(text || '').trim();
  const j = b.edited ? await write('brief.post', { act: b.act_id, date: b.date, text: withDoing(b.text, v) })
    : await write('brief.note', { act: b.act_id, date: b.date, text: v });
  if (j && j.error) throw new Error(j.error);
  NOTES.delete(b.act_id);
  await refresh();
}

/* ---------- the daily as the client sees it ---------- */
/** The daily drawn the way the Slack post looks: the title, bold caps labels, the lines, the gray source line, and the
    colored bar down the left (green at or over plan, yellow under, none with no plan). */
export function dailyPreview(text, tone, name) {
  const box = h('div', { class: 'mr-dp' + (BAR[tone] ? ' ' + tone : ''), role: 'group', 'aria-label': 'The daily as ' + (name || 'the client') + ' sees it' + (tone === 'good' ? ', green bar: at or over plan' : tone === 'warn' ? ', yellow bar: under plan' : '') });
  if (BAR[tone]) box.style.setProperty('--bar', BAR[tone]);
  const lines = dailyLines(text);
  if (!lines.length) { box.append(h('div', { class: 'mr-dp-l' }, 'No daily written.')); return box; }
  const head = lines[0].kind === 'title' ? h('div', { class: 'mr-dp-t' }, lines.shift().text) : null;
  const body = h('div', { class: 'mr-dp-b' }, lines.map(l => (l.kind === 'label' ? h('div', { class: 'mr-dp-k' }, l.text)
    : l.kind === 'ctx' ? h('div', { class: 'mr-dp-x' }, l.text) : h('div', { class: 'mr-dp-l' }, slackNodes(l.text)))));
  box.append(...keep(head, body));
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
      el.replaceChildren(h('div', { class: 'mr-dl-row' }, ...keep(chip, b && b.status === 'sent' && b.link ? h('a', { class: 'mr-link', href: b.link, target: '_blank', rel: 'noopener' }, 'Open in Slack ↗') : null)));
      return;
    }
    const sendBtn = h('button', { type: 'button', class: 'mr-btn pri sm' }, 'Send daily');
    const noteBtn = h('button', { type: 'button', class: 'mr-btn sm', 'aria-expanded': String(open) }, open ? 'Close note' : b.note ? 'Edit note' : 'Add note');
    const parts = [h('div', { class: 'mr-dl-row' }, chip, h('span', { class: 'mr-dl-go' }, noteBtn, sendBtn))];
    if (open) {
      const ta = h('textarea', { rows: '2', maxlength: '300', placeholder: 'What we’re doing, in your words', 'aria-label': 'Note for ' + b.name + '’s daily' });
      ta.value = NOTES.has(act) ? NOTES.get(act) : (b.note || '');
      ta.addEventListener('input', () => NOTES.set(act, ta.value));
      parts.push(h('label', { class: 'mr-lab' }, 'What we’re doing (shows on the daily)', ta));
      if (focus) { focus = false; setTimeout(() => ta.isConnected && ta.focus(), 0); }
    }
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
  return h('p', { class: 'mr-cl-from' + (S.ready === false ? ' warn' : '') },
    'From ', h('b', null, S.who === APP_SENDER_ID ? APP_NAME + ' (the app)' : (S.name || 'you') + ' (your Slack)'),
    S.ready === false ? (S.who === APP_SENDER_ID ? '. ' + APP_NAME + ' cannot post to Slack right now.' : '. Your Slack sign-in is missing, so sends will fail.') : '. ',
    h('a', { class: 'mr-link', href: S.change || '#/agency/all/settings/index?s=sending' }, 'Change who sends'));
}
/* the channels the daily shows; Change ticks them here (the same brand setting as Brand settings) */
function channelsRow(b) {
  const C = b.channels;
  if (!C) return null;
  const saved = Array.isArray(C.saved) ? C.saved : null;
  const shown = saved || ((C.seen || []).includes('amazon') ? ['amazon'] : []);
  const ch = h('button', { type: 'button', class: 'mr-link' }, 'Change');
  const wrap = h('div', { class: 'mr-cl-chw' }, h('p', { class: 'mr-cl-ch' }, 'Shows: ', h('b', null, ['Online store', ...shown.map(chName)].join(' · ')), ' ', ch));
  ch.addEventListener('click', () => {
    if (wrap.querySelector('.mr-cl-pick')) { wrap.querySelector('.mr-cl-pick').remove(); return; }
    let cur = [...shown];
    const pick = h('div', { class: 'mr-cl-pick', role: 'group', 'aria-label': 'Sales channels on ' + b.name + '’s daily' });
    for (const id of C.options || []) {
      const on = cur.includes(id), seen = (C.seen || []).includes(id);
      const t = h('button', { type: 'button', class: 'mr-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), title: seen ? 'Sold through this lately' : 'No sales through this lately' }, chName(id) + (seen ? '' : ' (none lately)'));
      t.addEventListener('click', async () => {
        const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
        t.disabled = true;
        try {
          const j = await write('rules.save', { act: b.act_id, rules: { daily_channels: (C.options || []).filter(x => next.includes(x)) } });
          if (j && j.error) throw new Error(j.error);
          cur = next;
          toast7({ text: 'Saved. The daily for ' + b.name + ' shows ' + (cur.length ? 'the online store plus ' + cur.map(chName).join(' and ') : 'the online store only') + '.' });
          refresh();
        } catch (e) { t.disabled = false; toast7({ text: 'Not saved: ' + errText(e) }); }
      });
      pick.append(t);
    }
    pick.append(h('p', { class: 'mr-note' }, 'Changes the brand setting. The daily is written again with it.'));
    wrap.append(pick);
  });
  return wrap;
}
/** "Today's daily" at the top of the brand sheet. */
export function dailyBlock(act, name) {
  const el = h('div', { class: 'mr-shs mr-cl mr-dlb', role: 'region', 'aria-label': 'Today’s daily for ' + name });
  let editing = false, msg = '';
  return painter(el, () => {
    const head = (chip, sub) => h('div', { class: 'mr-cardh' }, h('h3', null, 'Today’s daily'), h('span', { class: 'mr-dlb-s' }, ...keep(sub ? h('span', { class: 's' }, sub) : null, chip)));
    if (!D) { el.replaceChildren(head(null), h('p', { class: 'mr-note' }, 'Reading the daily...')); return; }
    const b = dailyOf(act), st = stateWords(b), chip = h('span', { class: 'mr-pill ' + st.tone }, st.word);
    if (!b) { el.replaceChildren(head(chip), h('p', { class: 'mr-note' }, D.error ? 'The dailies could not be read: ' + D.error : name + ' has no client daily for ' + dayWord(D.date) + '. A brand gets one here when Review first is on.')); return; }
    const parts = [head(chip, 'For ' + dayWord(b.date)), fromLine(), channelsRow(b)];
    if (b.edited && b.status === 'draft') parts.push(h('p', { class: 'mr-note' }, 'Fixed by hand: it goes out exactly as written.'));
    if (b.error) parts.push(h('p', { class: 'mr-note' }, 'Not read: ' + b.error));
    if (editing && b.status === 'draft') parts.push(editBox(b, () => { editing = false; repaint(); }));
    else parts.push(dailyPreview(b.text, b.tone, b.name));
    if (b.status === 'sent') parts.push(h('div', { class: 'mr-cl-done' }, h('span', null, 'Sent' + (b.sent_at ? ' at ' + timeOf(b.sent_at) + ' Central' : '')), b.link ? h('a', { class: 'mr-link', href: b.link, target: '_blank', rel: 'noopener' }, 'Open in Slack ↗') : null));
    else if (b.status === 'draft' && !editing) {
      const ta = h('textarea', { rows: '2', maxlength: '300', placeholder: 'Christmas order-by ads go live Thursday.', 'aria-label': 'What we’re doing, for ' + b.name });
      ta.value = NOTES.has(act) ? NOTES.get(act) : (b.note || '');
      ta.addEventListener('input', () => NOTES.set(act, ta.value));
      const save = h('button', { type: 'button', class: 'mr-btn' }, 'Show it on the daily');
      const fix = h('button', { type: 'button', class: 'mr-btn' }, 'Fix the daily');
      const send = h('button', { type: 'button', class: 'mr-btn pri' }, 'Send daily');
      save.addEventListener('click', async () => {
        save.disabled = true; save.textContent = 'Saving...';
        try { await saveNote(b, ta.value); toast7({ text: ta.value.trim() ? 'The note is on the daily.' : 'Note taken off.' }); }
        catch (e) { save.disabled = false; save.textContent = 'Show it on the daily'; toast7({ text: 'Not saved: ' + errText(e) }); }
      });
      fix.addEventListener('click', () => { editing = true; msg = ''; repaint(); });
      send.addEventListener('click', async () => {
        send.disabled = true; fix.disabled = true; save.disabled = true; send.textContent = 'Sending...'; msg = '';
        const r = await sendDaily(b);
        if (!r.ok) { msg = 'Not sent: ' + r.why; repaint(); }
      });
      parts.push(h('label', { class: 'mr-lab' }, 'Note: what we’re doing (optional, shows on the daily)', ta),
        msg ? h('p', { class: 'mr-cl-msg', role: 'status' }, msg) : null,
        h('div', { class: 'mr-cl-go' }, save, fix, send));
    }
    el.replaceChildren(...keep(parts));
  });
}
/* Fix the daily: the text itself, Save keeps it as the hand edit (brief.post) */
function editBox(b, done) {
  const ta = h('textarea', { rows: '12', class: 'mr-cl-edit', 'aria-label': 'The daily for ' + b.name });
  ta.value = b.text || '';
  const save = h('button', { type: 'button', class: 'mr-btn pri' }, 'Save the daily');
  const back = h('button', { type: 'button', class: 'mr-btn' }, 'Cancel');
  const reset = b.edited ? h('button', { type: 'button', class: 'mr-btn' }, 'Back to the built daily') : null;
  const box = h('div', { class: 'mr-cl-edw' }, h('p', { class: 'mr-note' }, 'Keep the *LABELS* in stars and capitals: the client sees them in bold. The first line is the title.'), ta, h('div', { class: 'mr-cl-go' }, ...keep(back, reset, save)));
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
  const btn = h('button', { type: 'button', class: 'mr-btn pri sm mr-sendall', hidden: true });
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
/** Small cards for client dailies whose brand has no card on the page (no store numbers yet). acts: the cards shown. */
export function clientOnlyCards(acts) {
  const el = h('div', { class: 'mr-dl-only' });
  const have = new Set(acts || []);
  return painter(el, () => {
    const list = ((D && D.brands) || []).filter(b => !have.has(b.act_id));
    if (!list.length) { el.replaceChildren(); return; }
    el.replaceChildren(h('h3', { class: 'mr-dl-onlyh' }, 'Dailies for brands with no card'),
      h('div', { class: 'mr-grid4' }, list.map(b => {
        const open = h('button', { type: 'button', class: 'mr-bc-open', 'aria-label': b.name + ': read the daily' }, h('div', { class: 'mr-hd' }, h('span', { class: 'nm' }, b.name)), h('p', { class: 'mr-note' }, 'No store numbers on this page yet. Tap to read the daily.'));
        const card = h('div', { class: 'mr-card mr-bc' }, open, dailyStrip(b.act_id, b.name));
        open.addEventListener('click', () => sheet7({ title: b.name, body: h('div', { class: 'mr-sh mr' }, dailyBlock(b.act_id, b.name)), wide: true, expand: true }));
        return card;
      })));
  });
}
