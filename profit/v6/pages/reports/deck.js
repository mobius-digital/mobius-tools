/* Reports > Monthly > Export as slides (Hiro game plan step 10). Team only: the button shows for a signed in owner or
   team member on a monthly report, never for a client or "See as client".
   A sheet with the seven slides as small previews (deckmodel.js), each with its speaker notes in a box the person
   edits. "Write the notes" asks AI to write them from the report's frozen numbers (write deck.notes; the worker keeps
   to the automations AI day limit and logs the cost); slides a person edited are kept, and boxes changed here but not
   saved yet are saved first, so a press never wipes them. The page sends its own slide outline with the press, so the
   AI writes about the slides drawn here. "Save notes" saves the boxes
   (write deck.save). "Download .pptx" writes the file in the browser (pptx.js), notes included.
   Why a .pptx and not a print view: a .pptx is zipped XML, so it is written here with no library, opens in
   PowerPoint, Keynote and Google Slides, and carries speaker notes, which a printed page cannot.
   The sample world never calls anything: notes come from the slides' own lines and are kept in this tab. */

import { h, ic } from '../../kit/v7-dom.js';
import { btn, sheet7 } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { write } from '../../write.js';
import { toast } from '../../kit/overlay.js';
import { deckSlides, withNotes, sampleNotes, DECK_KEYS, MAX_NOTE } from './deckmodel.js';
import { pptxBlob } from './pptx.js';
import { reportDeck } from './reads.js';

const SAMPLE = new Map();   // the sample world's saved notes, per brand and month, for this tab only
const keyOf = d => ({ act: d.b.id, period: d.p.kind, start: d.p.from });
const NOTE_AI = 'AI writes the notes from this report\'s numbers. Edit any of them; a slide you edited is kept when AI writes again.';

/** The hero button (report7.js). Team and monthly only, else null. */
export function deckButton(d, { team, kind, sample }) {
  if (!team || kind !== 'monthly' || !d || !d.b || !d.p) return null;
  const b = h('button', { type: 'button', class: 'rp7-every', 'aria-haspopup': 'dialog' }, ic('board'), h('span', null, 'Export as slides'));
  b.setAttribute('aria-label', 'Export as slides');
  b.addEventListener('click', () => openDeck(d, { sample }));
  return b;
}

/** The sheet. */
export async function openDeck(d, { sample = false } = {}) {
  addStyles('deck-css', CSS);
  const deck = deckSlides(d), k = keyOf(d), sk = `${k.act}|${k.start}`;
  const boxes = {}, status = h('p', { class: 'dk-st', role: 'status', 'aria-live': 'polite' });
  const err = h('p', { class: 'dk-err', role: 'alert', hidden: true });
  const say = (t, bad) => { if (bad) { err.hidden = false; err.textContent = t; } else { err.hidden = true; status.textContent = t; } };
  /* what the boxes held when last loaded or saved: a box that differs is an unsaved edit */
  let saved = {};
  const fill = notes => { for (const key of DECK_KEYS) if (boxes[key]) boxes[key].value = (notes && notes[key]) || ''; saved = read(); };
  const unsaved = () => { const now = read(); return DECK_KEYS.filter(key => now[key] !== (saved[key] || '')); };
  const outline = deck.slides.map(s => ({ key: s.key, title: s.title, lines: s.lines }));
  const sampleSave = notes => { const was = SAMPLE.get(sk) || { notes: {}, edited: [], ai: {} }; SAMPLE.set(sk, { ...was, notes, edited: DECK_KEYS.filter(x => notes[x] && notes[x] !== (was.ai || {})[x]) }); };
  const read = () => Object.fromEntries(DECK_KEYS.map(key => [key, boxes[key] ? boxes[key].value.slice(0, MAX_NOTE) : '']));

  const list = h('ol', { class: 'dk-list' }, deck.slides.map((s, i) => {
    const ta = h('textarea', { class: 'dk-ta', rows: '4', maxlength: String(MAX_NOTE), id: 'dk-' + s.key, placeholder: 'What you say on this slide' });
    boxes[s.key] = ta;
    return h('li', { class: 'dk-row' }, preview(s, deck, i), h('div', { class: 'dk-nt' }, h('label', { for: 'dk-' + s.key }, `Notes for slide ${i + 1}, ${s.title}`), ta));
  }));
  const busy = on => [writeB, saveB, dlB].forEach(b => { b.disabled = on; b.setAttribute('aria-busy', on ? 'true' : 'false'); });
  const writeB = btn('Write the notes', { kind: 'yes', icon: 'ai', onClick: async () => {
    busy(true);
    try {
      /* unsaved edits first: saved, they count as the person's and AI leaves them alone */
      if (unsaved().length) { say('Saving your edits first...'); const notes = read(); if (sample) sampleSave(notes); else await write('deck.save', { ...k, notes }); saved = notes; }
      say('Writing the notes...');
      if (sample) { const ai = sampleNotes(deck), mine = SAMPLE.get(sk) || { notes: {}, edited: [] }; const notes = { ...ai }; for (const e of mine.edited) notes[e] = mine.notes[e]; SAMPLE.set(sk, { notes, edited: mine.edited, ai }); fill(notes); }
      else { const j = await write('deck.notes', { ...k, slides: outline }); fill(j.notes); say(j.kept && j.kept.length ? `Notes written. Kept your edits on ${j.kept.length} ${j.kept.length === 1 ? 'slide' : 'slides'}.` : 'Notes written.'); busy(false); return; }
      say('Notes written.');
    } catch (e) { say((e && e.message) || 'The notes did not come. Try again.', true); status.textContent = ''; }
    busy(false);
  } });
  const saveB = btn('Save notes', { icon: 'check', onClick: async () => {
    busy(true); say('Saving...');
    try {
      const notes = read();
      if (sample) sampleSave(notes);
      else await write('deck.save', { ...k, notes });
      saved = notes;
      say('Notes saved.'); toast('Notes saved', { tone: 'good' });
    } catch (e) { say((e && e.message) || 'The notes were not saved. Try again.', true); status.textContent = ''; }
    busy(false);
  } });
  const dlB = btn('Download .pptx', { icon: 'arrow-down', onClick: () => {
    try {
      const url = URL.createObjectURL(pptxBlob(withNotes(deck, read()))), a = h('a', { href: url, download: deck.file });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      say(`Downloaded ${deck.file}. Unsaved notes are in the file but not saved here.`);
    } catch (e) { say('The file could not be made in this browser.', true); }
  } });
  const body = h('div', { class: 'dk' },
    h('p', { class: 'dk-sub' }, `${deck.slides.length} slides from ${deck.sub}'s report, with speaker notes for each. The notes are for the team; they go to the client only if you share the file.`),
    h('p', { class: 'dk-ai' }, ic('ai'), h('span', null, NOTE_AI)),
    !d.row ? note('This month has no report yet, so AI has no numbers to write from. Make the report first, or write the notes by hand.') : null,
    h('div', { class: 'dk-acts' }, writeB, saveB, dlB), status, err, list);
  if (!d.row) writeB.disabled = true;
  sheet7({ title: `Export as slides, ${deck.sub}`, body, wide: true, expand: true });
  /* the saved notes, read fresh */
  if (sample) { const s = SAMPLE.get(sk); if (s) fill(s.notes); return; }
  say('Reading saved notes...');
  const r = await reportDeck(d.b, d.p).catch(() => ({ deck: null, state: 'error', stateNote: 'Could not read the notes' }));
  if (r.state === 'error') { list.before(note(`Could not read the saved notes (${r.stateNote}). Notes you write now still save.`)); status.textContent = ''; return; }
  fill(r.deck && r.deck.notes);
  status.textContent = r.deck && r.deck.edited_at ? `Saved notes loaded. Last edit by ${r.deck.edited_by || 'the team'}.` : r.deck && r.deck.notes_at ? 'Saved notes loaded.' : 'No notes yet.';
}

/* a slide in miniature: the ember bar, the title, the lines (the title slide is the brand on ember) */
function preview(s, deck, i) {
  const lines = s.lines.map(l => (typeof l === 'string' ? h('li', null, l) : h('li', null, h('span', { class: 'dk-l' }, l.label), ' ', h('b', null, l.value), l.note ? h('span', { class: 'dk-l' }, ' ' + l.note) : null)));
  return h('figure', { class: 'dk-sl' + (s.key === 'title' ? ' dk-cover' : ''), 'aria-label': `Slide ${i + 1}: ${s.title}` },
    s.key === 'title' ? [h('b', { class: 'dk-brand' }, deck.brand), h('span', { class: 'dk-t' }, s.title), h('ul', null, lines)]
      : [h('span', { class: 'dk-t' }, s.title), h('ul', null, lines), h('span', { class: 'dk-ft' }, `${deck.brand} · ${i + 1} of ${deck.slides.length}`)]);
}
const note = text => h('div', { class: 'dk-note', role: 'note' }, ic('info'), h('p', null, text));

const CSS = `
.dk { display: grid; gap: 14px; }
.dk-sub { margin: 0; color: var(--ink-2); font-size: var(--t2); line-height: 1.5; text-wrap: pretty; }
.dk-ai { margin: 0; display: flex; gap: 8px; align-items: flex-start; font-size: var(--t1); color: var(--ink-2); }
.dk-ai svg { flex: none; width: 16px; height: 16px; color: var(--ember); margin-top: 1px; }
.dk-acts { display: flex; flex-wrap: wrap; gap: 8px; }
.dk-st { margin: 0; min-height: 1.2em; font-size: var(--t1); color: var(--ink-2); }
.dk-err { margin: 0; font-size: var(--t2); color: var(--bad, #C2410C); }
.dk-note { display: flex; gap: 12px; align-items: flex-start; margin: 0; padding: 14px 16px; border-radius: var(--r3, 12px); border: 1px solid color-mix(in oklab, var(--slate) 50%, transparent); background: color-mix(in oklab, var(--slate) 16%, var(--surface)); color: var(--ink); font-size: var(--t2); line-height: 1.5; }
.dk-note > svg { flex: none; width: 18px; height: 18px; margin-top: 2px; color: var(--slate); }
.dk-note p { margin: 0; }
.dk-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 18px; }
.dk-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 12px 16px; align-items: start; }
.dk-row > .dk-sl { max-width: 420px; }
.dk-sl { margin: 0; position: relative; aspect-ratio: 16 / 9; border-radius: var(--r2, 10px); background: #fff; color: #1A1D24; border: 1px solid color-mix(in oklab, var(--ink) 12%, transparent); border-top: 3px solid var(--ember); padding: 12px 14px; display: flex; flex-direction: column; gap: 6px; font-size: 11px; line-height: 1.35; }
.dk-sl .dk-t { font-family: var(--f-display, inherit); font-weight: 700; font-size: 13px; padding-left: 8px; border-left: 3px solid var(--ember); }
.dk-sl ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; overflow-wrap: anywhere; }
.dk-sl b { font-weight: 700; }
.dk-sl .dk-l { color: #5B6270; }
.dk-ft { margin-top: auto; color: #5B6270; font-size: 11px; }
.dk-sl.dk-cover { background: var(--ember); color: #fff; border-color: var(--ember-lo); justify-content: flex-end; }
.dk-cover .dk-brand { font-family: var(--f-display, inherit); font-size: 20px; font-weight: 800; }
.dk-cover .dk-t { border: 0; padding: 0; font-weight: 600; }
.dk-cover ul { color: #FFF3EA; }
.dk-nt { display: grid; gap: 6px; }
.dk-nt label { font-size: var(--t1); font-weight: 600; color: var(--ink-2); }
.dk-ta { width: 100%; min-height: 96px; box-sizing: border-box; resize: vertical; padding: 10px 12px; border-radius: var(--r2, 10px); border: 1px solid color-mix(in oklab, var(--ink) 16%, transparent); background: var(--surface); color: var(--ink); font: inherit; font-size: 16px; line-height: 1.45; }
.dk-ta:focus-visible { outline: 2px solid var(--ember); outline-offset: 1px; }
@media (max-width: 600px) {
  .dk-acts .l7-btn { flex: 1 1 100%; }
}
`;
