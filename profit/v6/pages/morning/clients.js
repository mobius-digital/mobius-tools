/* Morning report > Send to clients (2026-12-09, Cole: "the dailies come to me first at 5am; I read them, fix them, add
   a note if I want, then send"). The first section of the page, agency only (the page is the owner's).

   One card per client brand for yesterday's daily: the daily exactly as the client's channel gets it, an Add a note
   box, which sales channels it shows (a tap changes the brand setting, rules doc daily_channels), and Send. A "from"
   line names who it is sent as (sender.js client_daily, changed in Agency settings > Sending and notifications).

   Sending is the EXISTING path, never a second one: a note or a fix is saved with brief.post (PUT /api/brief-client-post,
   the hand edit the send posts), then brief.send (POST /api/brief-send). A send that fails after a note puts the draft
   back as it was. Send all sends every waiting card that has no note, one at a time.
   Read: GET /api/morning-report/clients (ah, owner), the sample world from sample.js sampleClients. */

import { h } from '../../kit/v7-dom.js';
import { toast7 } from '../../kit/v7.js';
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { write } from '../../write.js';
import { sampleClients } from './sample.js';

const keep = (...a) => a.flat().filter(x => x != null && x !== false);
const errText = e => (e && (e.message || e.error)) || 'That did not go through. Try again.';
const CH = { amazon: 'Amazon', tiktok_shop: 'TikTok Shop', whatnot: 'Whatnot', pos: 'In person', draft: 'Draft orders', web: 'Online store', other: 'Other' };
const chName = id => CH[id] || id;
const timeOf = s => { const d = new Date(s && !/Z$|[+-]\d\d:?\d\d$/.test(s) ? String(s).replace(' ', 'T') + 'Z' : s); return isNaN(d) ? '' : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }); };
const dayWord = d => (d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }) : '');

/** Slack mrkdwn to nodes, for the preview: *bold*, <url|label> as its label, line breaks kept; built as nodes, never as markup. */
export function slackNodes(text) {
  const out = [];
  String(text || '').split('\n').forEach((line, i) => {
    if (i) out.push(h('br'));
    const parts = line.replace(/<([^|>]+)\|([^>]+)>/g, '$2').replace(/<(https?:[^>]+)>/g, '$1').split(/(\*[^*\n]+\*)/g);
    for (const p of parts) if (p) out.push(/^\*[^*]+\*$/.test(p) ? h('b', null, p.slice(1, -1)) : p);
  });
  return out;
}

/** What a card's state says. */
export function stateWords(b) {
  if (b.status === 'sent') return { tone: 'good', word: 'Sent' + (b.sent_at ? ' ' + timeOf(b.sent_at) : '') };
  if (b.status === 'skipped') return { tone: 'quiet', word: 'No daily today' };
  if (b.status === 'handled') return { tone: 'quiet', word: 'Not sent on purpose' };
  if (b.status === 'error') return { tone: 'bad', word: 'Could not be written' };
  if (b.status === 'none') return { tone: 'quiet', word: 'Not written yet' };
  return { tone: 'warn', word: 'Waiting for you' };
}
/** The note goes above the daily, a blank line between. */
export const withNote = (note, text) => (String(note || '').trim() ? String(note).trim() + '\n\n' + String(text || '') : String(text || ''));

async function readClients(fresh) {
  if (isSample()) { await new Promise(r => setTimeout(r, 30)); return { data: sampleClients(), error: null }; }
  return load('/api/morning-report/clients', 'ah', { maxAge: fresh ? 0 : 60e3, fresh });
}

/** The section. Fills itself; a send redraws only this section. */
export function clientsSection() {
  const body = h('div', { class: 'mr-cl-body', 'aria-live': 'polite' }, h('p', { class: 'mr-note' }, 'Reading yesterday’s dailies...'));
  const sendAll = h('button', { type: 'button', class: 'mr-btn pri', hidden: true }, 'Send all');
  const sec = h('section', { class: 'mr-sec mr-cl', id: 'mr-cl', 'aria-labelledby': 'mr-clh' },
    h('div', { class: 'mr-sech' }, h('h2', { id: 'mr-clh' }, 'Send to clients'), h('p', null, 'Nothing goes to a client until you press Send.'), sendAll),
    body);
  let D = null, busy = false;
  const notes = new Map(), cards = new Map();

  async function fill(fresh = false) {
    const r = await readClients(fresh);
    if (!sec.isConnected && D) return;
    if (!r.data || r.data.error) { body.replaceChildren(h('p', { class: 'mr-note' }, 'The dailies could not be read: ' + errText(r.error || r.data))); return; }
    D = r.data; draw();
  }
  function draw() {
    const S = D.sender || {};
    const from = h('p', { class: 'mr-cl-from' + (S.ready === false ? ' warn' : '') },
      'From ', h('b', null, S.who === 'locus' ? 'Locus (the app)' : (S.name || 'you') + ' (your Slack)'),
      S.ready === false ? (S.who === 'locus' ? '. Locus cannot post to Slack right now.' : '. Your Slack sign-in is missing, so sends will fail.') : '. ',
      h('a', { class: 'mr-link', href: S.change || '#/agency/all/settings/index?s=sending' }, 'Change who sends'));
    const list = D.brands || [];
    if (!list.length) { body.replaceChildren(from, h('p', { class: 'mr-note' }, 'No client daily for ' + dayWord(D.date) + '. Brands get one here when Review first is on.')); sendAll.hidden = true; return; }
    const order = [...list].sort((a, b) => (a.status === 'draft' ? 0 : 1) - (b.status === 'draft' ? 0 : 1) || String(a.name).localeCompare(String(b.name)));
    cards.clear();
    const grid = h('div', { class: 'mr-cl-grid' }, order.map(b => { const c = card(b); cards.set(b.act_id, c); return c; }));
    body.replaceChildren(from, h('p', { class: 'mr-cl-day' }, 'The daily for ' + dayWord(D.date) + '.'), grid);
    paintAll();
  }
  function paintAll() {
    const ready = (D.brands || []).filter(b => b.status === 'draft' && !(notes.get(b.act_id) || '').trim());
    sendAll.hidden = ready.length < 2;
    sendAll.textContent = 'Send all ' + ready.length + ' with no note';
    sendAll.disabled = busy;
  }

  function card(b) {
    const st = stateWords(b);
    const sent = b.status === 'sent';
    const pv = h('div', { class: 'mr-cl-pv', role: 'group', 'aria-label': 'The daily as ' + b.name + ' sees it' }, slackNodes(b.text || 'No daily written.'));
    const head = h('div', { class: 'mr-cl-hd' }, h('h3', null, b.name), h('span', { class: 'mr-pill ' + st.tone }, st.word));
    const el = h('article', { class: 'mr-card mr-cl-card ' + (b.status || 'none') });
    const parts = [head, channelsRow(b), b.edited && !sent ? h('p', { class: 'mr-note' }, 'Edited by hand.') : null, pv];
    if (b.error) parts.push(h('p', { class: 'mr-note' }, 'Not read: ' + b.error));
    if (sent) {
      parts.push(h('div', { class: 'mr-cl-done' }, h('span', null, 'Sent' + (b.sent_at ? ' at ' + timeOf(b.sent_at) + ' Central' : '')), b.link ? h('a', { class: 'mr-link', href: b.link, target: '_blank', rel: 'noopener' }, 'Open in Slack ↗') : null));
    } else if (b.status === 'draft') {
      const ta = h('textarea', { rows: '2', maxlength: '800', placeholder: 'A line above the numbers, in your words (optional)', 'aria-label': 'Add a note for ' + b.name });
      ta.value = notes.get(b.act_id) || '';
      ta.addEventListener('input', () => { notes.set(b.act_id, ta.value); paintAll(); });
      const send = h('button', { type: 'button', class: 'mr-btn pri' }, 'Send to ' + b.name);
      const fix = h('button', { type: 'button', class: 'mr-btn' }, 'Fix the daily');
      const msg = h('p', { class: 'mr-cl-msg', role: 'status' });
      send.addEventListener('click', () => doSend(b, { send, fix, msg }));
      fix.addEventListener('click', () => editDaily(b, pv, fix));
      parts.push(h('label', { class: 'mr-lab' }, 'Add a note', ta), msg, h('div', { class: 'mr-cl-go' }, fix, send));
    }
    el.replaceChildren(...keep(parts));
    return el;
  }

  /* the channels the daily shows; tap Change to tick them here (the same brand setting as Brand settings) */
  function channelsRow(b) {
    const C = b.channels;
    if (!C) return null;
    const saved = Array.isArray(C.saved) ? C.saved : null;
    const shown = saved || ((C.seen || []).includes('amazon') ? ['amazon'] : []);
    const line = h('p', { class: 'mr-cl-ch' }, 'Shows: ', h('b', null, ['Online store', ...shown.map(chName)].join(' · ')));
    const ch = h('button', { type: 'button', class: 'mr-link' }, 'Change');
    line.append(' ', ch);
    const wrap = h('div', { class: 'mr-cl-chw' }, line);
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
            cur = next; C.saved = cur;
            toast7({ text: 'Saved. The next daily for ' + b.name + ' shows ' + (cur.length ? 'the online store plus ' + cur.map(chName).join(' and ') : 'the online store only') + '.' });
            fill(true);
          } catch (e) { t.disabled = false; toast7({ text: 'Not saved: ' + errText(e) }); }
        });
        pick.append(t);
      }
      pick.append(h('p', { class: 'mr-note' }, 'Changes the brand setting. This daily is written again with it when it is read next.'));
      wrap.append(pick);
    });
    return wrap;
  }

  /* fix the daily itself: the preview turns into the text, Save keeps it as the hand edit (brief.post) */
  function editDaily(b, pv, fixBtn) {
    const ta = h('textarea', { rows: '9', class: 'mr-cl-edit', 'aria-label': 'The daily for ' + b.name });
    ta.value = b.text || '';
    const save = h('button', { type: 'button', class: 'mr-btn pri' }, 'Save the daily');
    const back = h('button', { type: 'button', class: 'mr-btn' }, b.edited ? 'Back to the built daily' : 'Cancel');
    const box = h('div', { class: 'mr-cl-edw' }, ta, h('div', { class: 'mr-cl-go' }, back, save));
    pv.replaceWith(box); fixBtn.disabled = true; ta.focus();
    const done = () => { fixBtn.disabled = false; fill(true); };
    back.addEventListener('click', async () => {
      if (!b.edited) { box.replaceWith(pv); fixBtn.disabled = false; return; }
      back.disabled = true;
      try { await write('brief.post', { act: b.act_id, date: b.date, text: '', reset: true }); toast7({ text: 'Back to the built daily.' }); done(); }
      catch (e) { back.disabled = false; toast7({ text: 'Not done: ' + errText(e) }); }
    });
    save.addEventListener('click', async () => {
      const v = ta.value.trim();
      if (!v) { toast7({ text: 'The daily cannot be empty. Use Back to the built daily instead.' }); return; }
      save.disabled = true; save.textContent = 'Saving...';
      try { const j = await write('brief.post', { act: b.act_id, date: b.date, text: v }); if (j && j.error) throw new Error(j.error); toast7({ text: 'Saved. Send posts this text.' }); done(); }
      catch (e) { save.disabled = false; save.textContent = 'Save the daily'; toast7({ text: 'Not saved: ' + errText(e) }); }
    });
  }

  /* one send: the note (if any) saved into the draft, then the existing send; a failed send puts the draft back */
  async function doSend(b, ui = {}) {
    const note = (notes.get(b.act_id) || '').trim();
    if (ui.send) { ui.send.disabled = true; ui.send.textContent = 'Sending...'; }
    if (ui.fix) ui.fix.disabled = true;
    if (ui.msg) ui.msg.textContent = '';
    let posted = false;
    try {
      if (note) { const j = await write('brief.post', { act: b.act_id, date: b.date, text: withNote(note, b.text) }); if (j && j.error) throw new Error(j.error); posted = true; }
      const r = await write('brief.send', { act: b.act_id, date: b.date });
      if (r && r.error) throw new Error(r.error);
      notes.delete(b.act_id);
      toast7({ text: 'Sent to ' + b.name + '.' });
      return true;
    } catch (e) {
      if (posted) { try { await write('brief.post', { act: b.act_id, date: b.date, text: b.edited ? b.text : '', reset: !b.edited }); } catch {} }
      const why = errText(e);
      if (ui.msg) ui.msg.textContent = 'Not sent: ' + why;
      else toast7({ text: b.name + ' not sent: ' + why });
      if (ui.send) { ui.send.disabled = false; ui.send.textContent = 'Send to ' + b.name; }
      if (ui.fix) ui.fix.disabled = false;
      return false;
    } finally { if (!ui.batch) fill(true); }
  }

  sendAll.addEventListener('click', async () => {
    const ready = (D.brands || []).filter(b => b.status === 'draft' && !(notes.get(b.act_id) || '').trim());
    if (!ready.length || busy) return;
    busy = true; paintAll(); sendAll.textContent = 'Sending ' + ready.length + '...';
    let ok = 0;
    for (const b of ready) if (await doSend(b, { batch: true })) ok++;
    busy = false;
    toast7({ text: ok === ready.length ? 'Sent all ' + ok + '.' : 'Sent ' + ok + ' of ' + ready.length + '. The rest say why on their card.' });
    fill(true);
  });

  fill();
  return sec;
}
