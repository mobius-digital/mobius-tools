/* Creators > Videos. "Are the creator ads selling?" The approved videos waiting to be loaded (read only; loading is
   on Creative > Production), then every live creator video with its Meta delivery and its Triple Whale results, a
   totals row, and "Early" on a video still under its wait window (less than 2x the goal cost per sale spent).
   Reads and the shared head: page.js. No load(). */

import { fixedLine } from '../../sources.js';
import { h, swap, empty, pill } from '../../kit.js';
import { money, num, x } from '../../fmt.js';
import { renderCreatorsV7, cleanupCreatorsV7 } from './v7.js';
import { mount, cleanup, pic, src } from './page.js';
import { videoRow, totals } from './model.js';
import { isV7 } from '../../look.js';
/* the page's how-to line at the bottom: the old look only (Cole, Dec 1: no "how to use this page" text in the new look) */
const helpFoot = (...kids) => (isV7() ? null : h('p', { class: 'cr-foot' }, ...kids));

function band(st) {
  const q = (st.view.queue || []).filter(v => !v.state || v.state === 'not_launched');
  if (!q.length) return null;
  const prod = '#/brand/' + encodeURIComponent(st.slug) + '/creative/production';
  const ago = d => (d ? 'Approved ' + d + (d === 1 ? ' day ago' : ' days ago') : 'Approved today');
  return h('section', { class: 'cr-band', 'aria-label': 'Approved, waiting to load' },
    h('h2', { class: 'cr-h' }, 'Approved, waiting to load', h('span', null, String(q.length))),
    q.map(v => h('div', { class: 'cr-band-row' }, pic(v, { wide: true }),
      h('div', { class: 'b' }, h('b', null, v.creator + (v.product ? ', ' + v.product : '')), h('span', null, v.line || v.angle || '')),
      pill(v.days >= 3 ? 'warn' : 'quiet', ago(v.days)))),
    helpFoot('Videos are loaded into Meta from ', h('a', { href: prod }, 'Creative, Production'), '.'));
}

function drawVideos(body, ctx, st) {
  const rows = (st.view.live || []).map(v => videoRow(v, st.goal));
  const top = band(st);
  if (!rows.length) { swap(body, top, empty({ title: 'No creator videos running yet', text: 'An approved video shows here once its ad spends.', icon: 'video' })); return; }
  const t = totals(rows);
  const days = (st.view.account && st.view.account.days) || 30;
  const th = (label, source) => h('th', { scope: 'col' }, label, source || null);
  const cpa = r => [r.cpa != null ? money(r.cpa, { cents: true }) : 'No sales', r.early ? [' ', pill('quiet', 'Early')] : null];
  const table = h('table', { class: 'cr-table' },
    h('thead', null, h('tr', null, th('Video'), h('th', { scope: 'col', style: { textAlign: 'left' } }, 'Ad set'), th('Ads on', src('meta', 'Meta')), th('Spend', src('meta', 'Meta')),
      th('Sales', src('triple_whale', 'Triple Whale')), th('Cost per sale', src('triple_whale', 'Triple Whale')), th('ROAS', src('triple_whale', 'Triple Whale')))),
    h('tbody', null, rows.map(r => h('tr', null,
      h('td', null, h('div', { class: 'cr-who' }, pic(r, { wide: true }), h('div', { class: 'b' }, h('b', null, r.creator), h('span', null, [r.product, r.angle].filter(Boolean).join(', '))))),
      h('td', { style: { textAlign: 'left' } }, r.adset || 'No ad set'),
      h('td', null, num(r.on) + ' of ' + num(r.ads)),
      h('td', null, money(r.spend)),
      h('td', null, num(r.orders)),
      h('td', null, cpa(r)),
      h('td', null, r.roas != null ? x(r.roas) : 'No sales')))),
    h('tfoot', null, h('tr', null, h('td', null, 'All ' + rows.length + (rows.length === 1 ? ' video' : ' videos')), h('td'), h('td', null, num(t.on) + ' of ' + num(t.ads)),
      h('td', null, money(t.spend)), h('td', null, num(t.orders)), h('td', null, t.cpa != null ? money(t.cpa, { cents: true }) : 'No sales'), h('td', null, t.roas != null ? x(t.roas) : 'No sales'))));
  swap(body, top,
    h('section', { class: 'cr-group', 'aria-label': 'Live creator videos' },
      h('h2', { class: 'cr-h' }, 'Running as ads', h('span', null, 'last ' + days + ' days')),
      h('div', { class: 'cr-wrap' }, table),
      helpFoot('Spend and ads on are Meta\'s count. Sales, cost per sale and ROAS are Triple Whale, last platform click. ' +
        (st.goal ? '"Early" means the video has spent less than twice the goal cost per sale (' + money(st.goal) + ') in the last ' + days + ' days, so it is too soon to judge. The other half of the wait rule, 3 days live, is not checked here.' : 'Set a goal cost per sale in Brand settings to mark videos that are too early to judge.'))));
}

export default {
  title: 'Creators',
  controls: [],
  /* the v7 attribution line: sales, cost per sale and ROAS are Triple Whale, last platform click */
  attrLine: fixedLine('tw_pixel'),
  render(el, ctx) { if (isV7()) { renderCreatorsV7(el, ctx, 'videos'); return; } mount(el, ctx, 'videos', drawVideos); },
  cleanup() { cleanupCreatorsV7(); cleanup(); },
};
