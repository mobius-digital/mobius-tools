/* Creators > People. "Who is carrying the program?" A row per creator with live videos: the ladder (8 squares, a
   line after 3: filled = live videos, outlined = approved and not live yet), spend, sales, cost per sale against the
   goal, and how long since their last video. What a creator is paid is never drawn here.
   Reads and the shared head: page.js. No load(). */

import { fixedLine } from '../../sources.js';
import { h, swap, empty, pill, miniBullet } from '../../kit.js';
import { money, num } from '../../fmt.js';
import { renderCreatorsV7, cleanupCreatorsV7 } from './v7.js';
import { mount, cleanup, src } from './page.js';
import { personRow } from './model.js';
import { isV7 } from '../../look.js';
/* the page's how-to line at the bottom: the old look only (Cole, Dec 1: no "how to use this page" text in the new look) */
const helpFoot = (...kids) => (isV7() ? null : h('p', { class: 'cr-foot' }, ...kids));

/** The ladder squares, with the words for a screen reader. */
export function ladderNode(l) {
  const sq = [];
  for (let i = 0; i < l.cap; i++) {
    sq.push(h('i', { class: i < l.filled ? 'on' : i < l.filled + l.outlined ? 'ap' : null }));
    if (i === l.line - 1) sq.push(h('span', { class: 'tk' }));
  }
  const words = l.live + ' live, ' + l.waiting + ' approved and waiting to load' + (l.own ? ', enough for their own ad set' : ', ' + (l.line - l.live) + ' more live for their own ad set');
  return h('span', { class: 'cr-lad', role: 'img', 'aria-label': words, title: words }, sq);
}

function drawPeople(body, ctx, st) {
  const rows = (st.view.creators || []).map(c => personRow(c, st.view));
  if (!rows.length) { swap(body, empty({ title: 'No creator has a video running yet', text: 'A creator shows here once one of their approved videos spends.', icon: 'users' })); return; }
  const th = (label, source) => h('th', { scope: 'col' }, label, source || null);
  const quiet = r => (r.quiet_days == null ? h('span', { class: 'muted' }, 'No video date') : r.quiet_days >= 7 ? pill('warn', 'Quiet ' + r.quiet_days + ' days')
    : h('span', { class: 'muted' }, r.quiet_days === 0 ? 'Sent a video today' : 'Last video ' + r.quiet_days + (r.quiet_days === 1 ? ' day ago' : ' days ago')));
  const table = h('table', { class: 'cr-table' },
    h('thead', null, h('tr', null, th('Creator'), th('Ladder'), th('Spend', src('meta', 'Meta')), th('Sales', src('triple_whale', 'Triple Whale')),
      th('Cost per sale', src('triple_whale', 'Triple Whale')), th('Last video'))),
    h('tbody', null, rows.map(r => h('tr', null,
      h('td', null, h('b', null, r.name)),
      h('td', null, h('div', { style: { display: 'grid', gap: '2px', justifyItems: 'end' } }, ladderNode(r.ladder),
        h('span', { class: 'muted', style: { fontSize: 'var(--fs-12)' } }, r.ladder.live + ' live, ' + r.ladder.waiting + ' waiting'))),
      h('td', null, r.spend != null ? money(r.spend) : 'No spend'),
      h('td', null, r.orders != null ? num(r.orders) : '0'),
      h('td', null, h('div', { style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } },
        r.cpa != null && st.goal ? miniBullet({ value: r.cpa, goal: st.goal, better: 'down' }) : null, r.cpa != null ? money(r.cpa, { cents: true }) : 'No sales')),
      h('td', null, quiet(r))))));
  swap(body, h('section', { class: 'cr-group', 'aria-label': 'Creators' },
    h('h2', { class: 'cr-h' }, 'Creators with videos running', h('span', null, String(rows.length))),
    h('div', { class: 'cr-wrap' }, table),
    helpFoot('The ladder: a filled square is a live video with an ad on now, an outlined one is approved and waiting to load. Three live videos earns a creator their own ad set; a set holds eight. ' +
      (st.goal ? 'Cost per sale is read against the goal of ' + money(st.goal) + '.' : 'No goal cost per sale is set in Brand settings.'))));
}

export default {
  title: 'Creators',
  controls: [],
  /* the v7 attribution line: sales, cost per sale and ROAS are Triple Whale, last platform click */
  attrLine: fixedLine('tw_pixel'),
  render(el, ctx) { if (isV7()) { renderCreatorsV7(el, ctx, 'people'); return; } mount(el, ctx, 'people', drawPeople); },
  cleanup() { cleanupCreatorsV7(); cleanup(); },
};
