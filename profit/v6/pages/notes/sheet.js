/* Send a note: the small button on every page (team and client) and its sheet.
     mountNoteButton()   once, after the shell is up (app.js)
     openNoteSheet()     the sheet: what should change, an optional picture of the page, then the person's own notes
   The page, brand, role, person, time, build and screen size are captured when the sheet opens (model.noteContext);
   the server takes who sent it from the session. The picture is taken of what was on screen when the button was
   pressed (the sheet and the button are left out of it). Nothing is sent until Send. */

import { h, ic, addStyles, swap, pill } from '../../kit.js';
import { sheet, toast, lightbox } from '../../kit/overlay.js';
import { button } from '../../kit.js';
import { capturePage } from '../../kit/share.js';
import { session, viewOnly } from '../../session.js';
import { currentRoute } from '../../router.js';
import { isV7 } from '../../look.js';
import { relativeTime } from '../../fmt.js';
import { noteContext, noteBody, STATUS_TONE, STATUS_WORD, nightLine, MAX_TEXT } from './model.js';
import { loadNotes, sendNote, loadShot } from './reads.js';
import { CSS } from './styles.js';

let mounted = false;

/** The button, bottom right (above the phone tab bar). */
export function mountNoteButton() {
  if (mounted || typeof document === 'undefined') return;
  /* a view only teammate cannot send a note (the server refuses it): no button (2026-12-01 audit, ISO-2) */
  if (viewOnly(session())) return;
  /* the new look carries the button in the frame (shell.js noteButton), so nothing floats over the page */
  if (isV7()) return;
  mounted = true;
  addStyles('notes', CSS);
  const b = h('button', { type: 'button', class: 'note-fab', 'aria-label': 'Send a note about this page', title: 'Send a note about this page' }, ic('edit'), h('span', null, 'Send a note'));
  b.addEventListener('click', () => openNoteSheet());
  document.body.append(b);
}

/** Your own notes and their status, newest first (a client sees only these anywhere). */
async function mineList(box) {
  swap(box, h('p', { class: 'nt-when' }, 'Loading your notes...'));
  try {
    const { notes } = await loadNotes({ mine: true });
    if (!notes.length) { swap(box, h('p', { class: 'nt-when' }, 'Notes you send show here with what happened to them.')); return; }
    swap(box, h('ul', { class: 'nt-list' }, notes.slice(0, 20).map(n => h('li', { class: 'nt-item' },
      h('p', null, n.text),
      pill(STATUS_TONE[n.status] || 'quiet', n.status_word || STATUS_WORD[n.status] || n.status),
      h('small', null, [n.page_label, relativeTime(n.created_at)].filter(Boolean).join(' · ')),
      n.reply ? h('div', { class: 'nt-reply' }, n.reply) : null))));
  } catch (e) {
    swap(box, h('p', { class: 'nt-when' }, 'Your notes could not load: ' + ((e && e.message) || 'try again later.')));
  }
}

export function openNoteSheet() {
  addStyles('notes', CSS);
  const s = session();
  const route = currentRoute();
  const ctx = noteContext({ route, session: s, hash: location.hash, viewport: innerWidth + 'x' + innerHeight });
  /* the picture is started at once, of the page as it is right now */
  let shot = null, shotState = 'taking';
  const pic = h('span', { class: 'nt-ph' }, 'Taking a picture...');
  const picBox = h('span', null, pic);
  const take = capturePage().then(url => { shot = url; shotState = url ? 'ok' : 'big'; }, () => { shotState = 'failed'; }).finally(() => {
    if (shot) {
      const img = h('img', { src: shot, alt: 'Picture of this page' });
      img.addEventListener('click', () => lightbox([{ kind: 'image', url: shot, name: 'Picture of this page' }]));
      swap(picBox, img);
    } else swap(picBox, h('span', { class: 'nt-ph' }, shotState === 'big' ? 'Too big to send' : 'No picture'));
  });
  const ta = h('textarea', { id: 'nt-text', maxlength: String(MAX_TEXT), placeholder: 'What did you expect, and what happened? One thing per note works best.' });
  const check = h('input', { type: 'checkbox', checked: true, id: 'nt-pic' });
  const err = h('p', { class: 'nt-err', role: 'alert' });
  const mine = h('div');
  const about = [ctx.page_label, ctx.brand_name].filter(Boolean).join(' · ');
  const body = h('div', null,
    h('div', { class: 'nt-form' },
      h('p', { class: 'nt-about' }, 'About: ' + about),
      h('label', { class: 'nt-l', for: 'nt-text' }, 'What should change?'), ta,
      h('label', { class: 'nt-pic', for: 'nt-pic' }, check, picBox, h('span', null, 'Add a picture of this page')),
      h('p', { class: 'nt-when' }, nightLine() + ' You will see its status here.'),
      err),
    h('div', { class: 'nt-mine' }, h('h3', null, 'Your notes'), mine));
  let busy = false;
  const send = button('Send note', { kind: 'primary', onClick: async () => {
    if (busy) return;
    err.textContent = '';
    if (check.checked && shotState === 'taking') await take;
    const b = noteBody(ctx, ta.value, check.checked ? shot : null);
    if (b.error) { err.textContent = b.error; ta.focus(); return; }
    busy = true; send.setAttribute('aria-busy', 'true');
    try {
      await sendNote(b.body, ctx);
      ta.value = '';
      toast('Note sent. Its status shows under Your notes.', { tone: 'good' });
      mineList(mine);
    } catch (e) {
      err.textContent = (e && e.message) || 'The note did not send. Try again.';
    } finally { busy = false; send.removeAttribute('aria-busy'); }
  } });
  sheet({ title: 'Send a note', sub: 'One thing on this page that should work better.', body, footer: send, width: 480, more: false });
  mineList(mine);
  setTimeout(() => ta.focus(), 60);
}

/** Inbox helper: open a note's picture full size. */
export async function showShot(id) {
  try {
    const url = await loadShot(id);
    if (!url) return toast('That picture is gone.', { tone: 'warn' });
    lightbox([{ kind: 'image', url, name: 'Picture sent with the note' }]);
  } catch (e) { toast((e && e.message) || 'The picture could not load.', { tone: 'bad' }); }
}
