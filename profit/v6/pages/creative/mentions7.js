/* Creative > Production in the new look: Mentions, the comments that @mention me (2026-12-02). A chip on the board's
   bar with the unread count opens it in place of the board; every brand I can see, newest first, unread ones marked.
   A row opens the card pop-up at that comment. Opening the list marks it read (prod.mentionsseen), so the count goes
   to zero while the rows keep their marks until the next read. The server matches @First name the same way it DMs
   (account-health prodwork.js mentionedPeople), and a client login sees only its own brands' cards.
   Read: reads.js mentionsFor(). Pure parts below are exported for the node tests. */

import { h, ic, avatar, empty, swap } from '../../kit.js';
import { relativeTime } from '../../fmt.js';

/** The chip's number: unread mentions, or null to show none. */
export const mentionCount = m => (m && m.unread > 0 ? m.unread : null);
/** The words of one row's head: who, and where. */
export const mentionHead = m => `${m.who || 'Someone'} mentioned you on #${m.num || ''} ${m.title || 'a card'}`;

function withAt(text) {
  const out = [];
  let last = 0;
  for (const x of String(text || '').matchAll(/@[A-Za-z][A-Za-z'-]{1,20}/g)) {
    if (x.index > last) out.push(text.slice(last, x.index));
    out.push(h('span', { class: 'at' }, x[0]));
    last = x.index + x[0].length;
  }
  out.push(String(text || '').slice(last));
  return out;
}

/** drawMentions(el, answer, { photos, brandId, onOpen(m), onBack() }): the list, or its empty and error states. */
export function drawMentions(el, answer, { photos = {}, brandId = '', onOpen = () => {}, onBack = () => {} } = {}) {
  const back = h('button', { type: 'button', class: 'b7-icon', 'aria-label': 'Back to the cards' }, ic('back'));
  back.addEventListener('click', onBack);
  const head = h('div', { class: 'b7m-h' }, back, h('h3', null, 'Mentions'), h('span', { class: 'b7m-sub' }, 'Comments that @mention you, every brand you can see, newest first'));
  if (!answer) { swap(el, h('div', { class: 'b7m' }, head, empty({ title: 'Mentions could not load', text: 'Try again in a moment.', icon: 'alert' }))); return; }
  const list = answer.mentions || [];
  if (!list.length) { swap(el, h('div', { class: 'b7m' }, head, empty({ title: 'No mentions yet', text: 'When someone writes @' + (answer.person || 'your name') + ' on a card, it shows here.', icon: 'bell' }))); return; }
  const rows = list.map(m => {
    const b = h('button', { type: 'button', class: 'b7m-row' + (m.unread ? ' unread' : ''), 'aria-label': mentionHead(m) + (m.unread ? ', new' : '') },
      h('span', { class: 'dot', 'aria-hidden': 'true' }),
      (m.who && photos[m.who] ? avatar({ name: m.who, photo: photos[m.who] }, { size: 28 }) : null),
      h('span', { class: 'b7m-t' },
        h('span', { class: 'b7m-top' }, h('b', null, m.who || 'Someone'), h('span', null, ' on '), h('b', null, '#' + (m.num || '') + ' ' + (m.title || '')),
          m.act_id && m.act_id !== brandId ? h('span', { class: 'b7m-brand' }, m.brand || '') : null),
        h('span', { class: 'b7m-body' }, withAt(m.body)),
        h('span', { class: 'b7m-meta' }, m.created_at ? h('time', { datetime: m.created_at }, relativeTime(m.created_at)) : null, m.edited ? h('span', null, 'edited') : null, m.parent_id ? h('span', null, 'in a reply') : null)),
      ic('chevron-right'));
    b.addEventListener('click', () => onOpen(m));
    return b;
  });
  swap(el, h('div', { class: 'b7m' }, head, h('div', { class: 'b7m-list', role: 'list' }, rows.map(r => h('div', { role: 'listitem' }, r)))));
}
