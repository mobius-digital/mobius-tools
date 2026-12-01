/* Notes: the reads (GET through data.js read()) and the two writes (write.js 'notes.send', 'notes.status'). The sample
   world answers from sample.js; a sample write goes through write() too (which sends nothing) and is then kept in
   this tab. */

import { read, isSample } from '../../data.js';
import { write } from '../../write.js';
import { session } from '../../session.js';
import { visibleNotes } from './model.js';
import { sampleAll, sampleAdd, sampleStatus, sampleShot } from './sample.js';

const who = () => { const s = session(); return { role: s.role, email: s.me && s.me.email, brands: (s.brands || []).map(b => b.id) }; };
const qs = o => Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');

/** The notes this person may see. { status: 'open'|'all', mine: true, act } */
export async function loadNotes({ status, mine, act } = {}) {
  if (isSample()) {
    const w = who();
    let list = visibleNotes(sampleAll(), w);
    if (mine && w.role !== 'client') list = list.filter(n => n.email === w.email);
    return { notes: list, today: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date()) };
  }
  const j = await read('/api/notes?' + qs({ status, mine: mine ? 1 : null, act }), { worker: 'ah', maxAge: 0, fresh: true });
  return { notes: j.notes || [], today: j.today };
}

/** The picture of a note, as a data URL, or null. */
export async function loadShot(id) {
  if (isSample()) return sampleShot(id);
  const j = await read('/api/notes/shot?id=' + encodeURIComponent(id), { worker: 'ah', maxAge: 0 });
  return (j && j.data) || null;
}

/** Send a note. body from model.noteBody; ctx from model.noteContext. */
export async function sendNote(body, ctx) {
  const j = await write('notes.send', body);
  if (j && j.sample) return { ok: true, note: sampleAdd(body, ctx) };
  return j;
}

/** The team sets a status (and an optional reply the sender reads). */
export async function setNoteStatus(id, status, reply) {
  const body = { id, status };
  if (reply !== undefined) body.reply = reply;
  const j = await write('notes.status', body);
  if (j && j.sample) sampleStatus(id, status, reply);
  return j;
}
