/* Creative, the new look: the one "make a card" sheet. What works opens it for Make a new version and Refresh; the
   Library opens it for Make an ad from this. It shows what the card starts from, the card's name and its brief, and
   Create sends it through the board's own New card writes (prod.create, then prod.save). Added only in the new look. */

import { h, ic } from '../../kit/v7-dom.js';
import { btn, sheet7, field, toast7 } from '../../kit/v7.js';
import { addStyles } from '../../kit.js';
import { send as prodSend, why as prodWhy } from './reads.js';
import { checkNewCard, newCardWrites } from './board7-model.js';

const CSS = `
.l7-ww-new { display: grid; gap: 16px; }
.l7-ww-newad { display: flex; align-items: center; gap: 12px; }
.l7-ww-newad img { width: 48px; height: 60px; border-radius: 8px; object-fit: cover; flex: none; border: 1px solid var(--line); }
.l7-ww-newad .l7-ww-ph { flex: none; width: 48px; height: 60px; border-radius: 8px; display: grid; place-items: center; background: var(--sunk); border: 1px solid var(--line); color: var(--muted); }
.l7-ww-newad .l7-ww-ph svg { width: 18px; height: 18px; }
.l7-ww-newad > span:last-child { display: grid; gap: 2px; min-width: 0; }
.l7-ww-newad b { overflow-wrap: anywhere; }
.l7-ww-newad small { color: var(--ink-2); font-size: var(--t1); }
.l7-ww-ta { width: 100%; min-height: 132px; resize: vertical; font: inherit; line-height: 1.5; padding: 10px 12px; }
.l7-ww-err { margin: 0; color: var(--bad); font-size: var(--t2); }
`;

/** Open the create-card sheet. card: { title, act, format ('Static'|'Video'), brief }; face: { thumb, name, sub, video }
    (the picture and words the card starts from); sheetTitle: the sheet's heading. */
export function openNewCard({ card: start, face = {}, sheetTitle = 'Make a new card' } = {}) {
  addStyles('newcard7-css', CSS);
  const f = { title: '', act: '', format: 'Static', owner: '', due: '', brief: '', ...start };
  const name = field({ label: 'Card name', value: f.title, onInput: v => { f.title = v; } });
  const ta = h('textarea', { class: 'l7-in l7-ww-ta', rows: '6', id: 'l7-nc-brief' });
  ta.value = f.brief;
  ta.addEventListener('input', () => { f.brief = ta.value; });
  const brief = h('div', { class: 'l7-field' }, h('label', { for: 'l7-nc-brief' }, 'Brief'), ta);
  const err = h('p', { class: 'l7-ww-err', role: 'alert', hidden: true });
  let busy = false;
  const go = btn('Create card', { kind: 'yes', icon: 'plus', onClick: async () => {
    if (busy) return;
    const chk = checkNewCard(f);
    if (!chk.ok) { err.textContent = Object.values(chk.errors)[0]; err.hidden = false; return; }
    busy = true; go.disabled = true; err.hidden = true;
    const w = newCardWrites(f);
    let made;
    try { made = await prodSend('prod.create', w.create); }
    catch (e) { busy = false; go.disabled = false; err.textContent = prodWhy(e); err.hidden = false; return; }
    let note = '';
    try { await prodSend('prod.save', w.save(made.id)); } catch (e) { note = ' The brief did not save: ' + prodWhy(e) + ' Add it on the card.'; }
    sh.close();
    toast7({ text: 'Card ' + (made.num ? '#' + made.num + ' ' : '') + 'is in Production, in Brief.' + note });
  } });
  const sh = sheet7({ title: sheetTitle, body: h('div', { class: 'l7-ww-new' },
    h('div', { class: 'l7-ww-newad' }, face.thumb ? h('img', { src: face.thumb, alt: '', referrerpolicy: 'no-referrer' }) : h('span', { class: 'l7-ww-ph', 'aria-hidden': 'true' }, ic(face.video ? 'play' : 'image')),
      h('span', null, h('b', null, face.name || 'Ad'), face.sub ? h('small', null, face.sub) : null)),
    name.el, brief, err,
    h('div', { class: 'l7-sh-foot' }, go, btn('Cancel', { kind: 'quiet', onClick: () => sh.close() }))) });
  return sh;
}
