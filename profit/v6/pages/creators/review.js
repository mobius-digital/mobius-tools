/* Creators > To review. "Which creator videos get a yes?" The videos waiting in Trybe, as 9:16 cards grouped by
   creator, oldest first, each with how long it has waited. A card opens the video sheet (sheet.js, ?video=<id>):
   the player, the transcript line, Approve (pays the creator, asks first), Send back (a note is required), Decline.
   Reads and the shared head: page.js. No load(): the page reads inside render. */

import { h, swap, empty, pill } from '../../kit.js';
import { isV7 } from '../../look.js';
import { renderCreatorsV7, cleanupCreatorsV7 } from './v7.js';
import { mount, cleanup, pic } from './page.js';
import { byCreator, waitWords } from './model.js';
import { query, setParam } from './sheet.js';
import { reviewState } from './reads.js';

function drawReview(body, ctx, st) {
  if (!st.review) {
    swap(body, empty({ title: 'Could not read the videos waiting', text: st.reviewError || 'Trybe did not answer. Press Refresh to try again.', icon: 'alert' }));
    return;
  }
  /* a video reviewed in this tab stays off even when a read made before Trybe caught up still lists it */
  const items = (st.review.items || []).filter(x => reviewState(x.id, st.act) !== 'done');
  if (!items.length) { swap(body, empty({ title: 'Nothing waiting for a review', text: 'New creator videos show here as they come in from Trybe.', icon: 'check' })); return; }
  const groups = byCreator(items, st.today);
  swap(body, ...groups.map(g => h('section', { class: 'cr-group', 'aria-label': g.creator },
    h('h2', { class: 'cr-h' }, g.creator, h('span', null, g.items.length === 1 ? '1 video' : g.items.length + ' videos')),
    h('div', { class: 'cr-cards' }, g.items.map(it => {
      const b = h('button', { type: 'button', class: 'cr-card', dataset: { video: it.id }, 'aria-label': `Video by ${it.creator}, ${it.product || 'no product'}, ${waitWords(it.days)}` },
        pic(it),
        h('div', { class: 't' }, it.product || 'No product named'),
        it.angle ? h('div', { class: 's' }, it.angle) : null,
        pill(it.days != null && it.days >= 3 ? 'warn' : 'quiet', waitWords(it.days)));
      b.addEventListener('click', () => st.openVideo(it));
      return b;
    })))));
  /* a link with ?video= opens that video */
  const want = query().get('video');
  const it = want && items.find(x => x.id === want);
  if (it) st.openVideo(it); else if (want) setParam('video', null);
}

export default {
  title: 'Creators',
  controls: [],
  render(el, ctx) { if (isV7()) { renderCreatorsV7(el, ctx, 'review'); return; } mount(el, ctx, 'review', drawReview); },
  cleanup() { cleanupCreatorsV7(); cleanup(); },
};
