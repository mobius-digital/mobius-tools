/* Creators: one waiting video, opened as a drawer (the address keeps ?video=<id>, so a reload opens it again).
   The player reads Trybe's 20 minute link only when Play is pressed (one retry, then "Could not load this video"),
   the transcript line, and for the team the three answers, each one trybe.review through reads.js review():
     Approve     { act, id, decision: 'approve', comment: '' }    a confirm first: approving pays the creator
     Send back   { act, id, decision: 'changes', comment }        the button stays off until a note is typed
     Decline     { act, id, decision: 'reject', comment: '' }     a confirm first: it cannot be undone
   After a yes the page reads both answers again (fresh) and redraws; on a refusal the sheet stays with the server's
   words. No answer button is drawn when canWrite is false (See as client, a viewer). */

import { h, ic, swap, button, pill, drawer, toast, confirm } from '../../kit.js';
import { isSample } from '../../data.js';
import { review, videoLink, why } from './reads.js';
import { waitWords, waitDays } from './model.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const day = s => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? MON[+String(s).slice(5, 7) - 1] + ' ' + (+String(s).slice(8, 10)) : '');

/* the address after '?' in the hash, kept with replaceState (the router does not redraw for it) */
export const query = () => new URLSearchParams(String(location.hash).split('?')[1] || '');
export function setParam(k, v) {
  const [path, q] = String(location.hash || '#/').split('?');
  const p = new URLSearchParams(q || '');
  if (v == null || v === '') p.delete(k); else p.set(k, v);
  const s = p.toString();
  try { history.replaceState(history.state, '', location.pathname + location.search + path + (s ? '?' + s : '')); } catch {}
}

/** openVideo(ctx, item, { act, canWrite, today, onDone }): the drawer. onDone(next) gets the new reads after a yes. */
export function openVideo(ctx, item, { act, canWrite = false, today, onDone } = {}) {
  const st = { asking: false, note: '', busy: false, open: true, leaving: false, tries: 0 };
  const box = h('div', { class: 'cs' });
  setParam('video', item.id);
  const sh = drawer({ title: item.creator + ', ' + (item.product || 'video'), body: box, width: 520,
    onClose: () => { st.open = false; stopVideo(); if (!st.leaving && query().get('video') === item.id) setParam('video', null); } });
  sh.leave = () => { st.leaving = true; sh.close(true); };

  /* ---------- the player ---------- */
  const stage = h('div', { class: 'cs-stage', style: item.art ? { background: item.art } : null });
  let vid = null;
  function stopVideo() { if (vid) { try { vid.pause(); vid.removeAttribute('src'); vid.load(); } catch {} vid = null; } }
  function still(note) {
    stopVideo();
    const play = h('button', { type: 'button', class: 'cs-play', 'aria-label': 'Play the video' }, ic('play'));
    play.addEventListener('click', () => { st.tries = 0; start(); });
    swap(stage, item.thumb ? h('img', { src: item.thumb, alt: '', style: { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' }, referrerpolicy: 'no-referrer' }) : null,
      h('div', { style: { position: 'relative' } }, play), note ? h('p', { class: 'cs-note', role: 'status' }, note) : null);
  }
  async function start() {
    swap(stage, h('span', { class: 'spin', 'aria-label': 'Loading the video' }));
    let url = null;
    try { url = await videoLink(act, item.id); }
    catch (e) { if (st.open) still('Could not load this video. ' + why(e)); return; }
    if (!st.open) return;
    if (!url) { still(isSample() ? 'Sample: there is no video file here.' : 'Trybe has no file for this video.'); return; }
    vid = h('video', { src: url, controls: true, autoplay: true, playsinline: true, preload: 'metadata', 'aria-label': 'Video by ' + item.creator });
    /* the link may have run out between the read and the play: read it once more, then say so */
    vid.addEventListener('error', () => { if (!st.open) return; if (st.tries < 1) { st.tries++; start(); } else still('Could not load this video.'); }, { once: true });
    swap(stage, vid);
  }
  still(null);

  /* ---------- the answers ---------- */
  const acts = h('div', { class: 'cs-ask' });
  async function answer(btn, decision, comment, ok) {
    if (st.busy) return;
    st.busy = true;
    if (btn) btn.setAttribute('aria-disabled', 'true');
    try {
      const r = await review({ act, id: item.id, decision, comment });
      toast(ok + (isSample() ? ' Sample: nothing was sent.' : ''), { tone: 'good' });
      st.busy = false;
      sh.close();
      if (onDone) onDone(r);
    } catch (e) {
      st.busy = false;
      if (btn) btn.removeAttribute('aria-disabled');
      toast(why(e), { tone: 'bad' });
      if (st.open) drawActs();
    }
  }
  function drawActs() {
    if (!canWrite) { swap(acts, h('p', { class: 'cs-quiet' }, 'You can look here. Videos are reviewed by the team.')); return; }
    if (st.asking) {
      const ta = h('textarea', { class: 'cs-ta', rows: '3', placeholder: 'Say what to change so the creator knows', 'aria-label': 'What should change' });
      ta.value = st.note;
      /* off until a note is typed (aria-disabled, so it stays in the tab order and says why) */
      const sendB = button('Send back', { kind: 'primary', size: 'sm', icon: 'send' });
      const gate = () => { if (ta.value.trim()) sendB.removeAttribute('aria-disabled'); else sendB.setAttribute('aria-disabled', 'true'); };
      gate();
      ta.addEventListener('input', () => { st.note = ta.value; gate(); });
      sendB.addEventListener('click', () => {
        const text = ta.value.trim();
        if (!text) { ta.focus(); return; }
        answer(sendB, 'changes', text, 'Sent back to ' + item.creator + ' with your note.');
      });
      setTimeout(() => ta.focus(), 30);
      swap(acts, ta, h('div', { class: 'cs-acts' }, sendB, button('Cancel', { kind: 'ghost', size: 'sm', onClick: () => { st.asking = false; drawActs(); } })));
      return;
    }
    const ok = button('Approve', { kind: 'primary', icon: 'check', onClick: async () => {
      if (!(await confirm({ title: 'Approve this video?', text: 'Approving pays ' + item.creator + ' for this video. It then waits to be loaded as an ad.', yes: 'Approve and pay' }))) return;
      answer(ok, 'approve', '', 'Approved. ' + item.creator + ' is paid and the video waits to load.');
    } });
    const back = button('Send back', { onClick: () => { st.asking = true; drawActs(); } });
    const no = button('Decline', { kind: 'ghost', onClick: async () => {
      if (!(await confirm({ title: 'Decline this video?', text: 'This cannot be undone. ' + item.creator + ' is told it was declined.', yes: 'Decline', tone: 'bad' }))) return;
      answer(no, 'reject', '', 'Declined.');
    } });
    swap(acts, h('div', { class: 'cs-acts' }, ok, back, no));
  }
  drawActs();

  const days = waitDays(item.created_at, today);
  swap(box,
    stage,
    h('div', { class: 'cs-kick' }, pill(days != null && days >= 3 ? 'warn' : 'quiet', waitWords(days)), item.created_at ? h('span', null, 'Came in ' + day(item.created_at)) : null,
      item.program ? h('span', null, item.program) : null, item.angle ? h('span', null, item.angle) : null),
    item.line ? h('p', { class: 'cs-line' }, item.line) : h('p', { class: 'cs-quiet' }, 'No transcript for this video.'),
    acts);
  return sh;
}
