/* Tracking > Pixel (own tracking PR 3): per brand with a store, is our visit pixel on, are visits arriving (24 hours),
   was the theme embed seen. A row opens the brand: what the state means, and for the owner only Turn on / Turn off
   (the named write pixel.set, POST /api/shopify/pixel { act, on }). The team reads; nothing changes without the owner. */

import { h, swap, button, pill, empty } from '../../kit.js';
import { sheet, toast, confirm } from '../../kit/overlay.js';
import { numText } from '../../kit/number.js';
import { style as abStyle } from '../all-brands/style.js';
import { style as apStyle } from '../approvals/style.js';
import { pixelRows, pixelTotals, pixelSet, pixelAsk, PIXEL_HELP } from './model.js';
import { loadPixel, send } from './reads.js';

const fig = (label, value, sub) => h('div', { class: 'ab-fig' }, h('span', { class: 'l' }, label), h('span', { class: 'v' }, value), sub ? h('span', { class: 's' }, sub) : null);
const num = v => (v == null ? '' : numText(v, 'count'));
const when = iso => (iso ? String(iso).replace('T', ' ').slice(0, 16) : 'Never');

export function pixelPage(el, ctx, data) {
  const rows = pixelRows((data && data.brands) || []);
  const t = pixelTotals(rows);
  const head = h('div', { class: 'ab-strip' },
    fig('Stores', num(t.stores), 'with the app installed'),
    fig('Pixel on', num(t.on), t.quiet ? `${t.quiet} with no visits yet` : 'visits arriving'),
    fig('Visits, 24 hours', num(t.visits), 'page views, carts and checkouts'));
  const note = h('p', { class: 'ap-note' }, 'Our pixel records visits on the store so each order can be tied to the clicks before it. No name, email, phone, address or IP is kept.');
  const ask = pixelAsk(t);
  const q = h('div', null, h('p', { class: 'ap-lab' }, ask.q), h('p', { class: 'ap-where' }, ask.a));
  if (!rows.length) return swap(el, h('div', { class: 'ab' }, q, empty({ title: 'No stores yet', text: 'A brand shows here once its store installs the Mobius Digital app.', icon: 'store' })));
  /* every store waits on Shopify: one line names them, no table of empty columns (audit 12-06) */
  if (ask.allWaiting) return swap(el, h('div', { class: 'ab' }, q, h('p', { class: 'ap-note' }, 'Stores waiting: ' + rows.map(r => r.name).join(', ') + '.'), note));
  const table = h('div', { class: 'ab-card' }, h('div', { class: 'ab-scroll' }, h('table', { class: 'ab-t' },
    h('thead', null, h('tr', null, ['Brand', 'Pixel', 'Visits, 24 hours', 'Last visit', 'Theme embed'].map(x => h('th', { scope: 'col' }, x)))),
    h('tbody', null, rows.map(r => h('tr', { onClick: () => openBrand(r, ctx) },
      h('td', null, h('span', { class: 'ab-name' }, h('span', null, r.name))),
      h('td', null, pill(r.tone, r.word)),
      h('td', null, r.on ? num(r.events24h || 0) : ''),
      h('td', null, r.on ? when(r.lastEvent) : ''),
      h('td', null, r.on ? (r.embedSeen ? pill('good', 'Seen') : pill('warn', 'Not seen')) : '')))))));
  swap(el, h('div', { class: 'ab' }, q, head, note, table));
}

function openBrand(r, ctx) {
  const owner = !!(ctx && ctx.session && ctx.session.role === 'owner');
  const body = h('div', { class: 'ap-sheet' });
  const out = h('p', { class: 'ap-where' });
  const flip = async () => {
    const on = !r.on;
    if (!(await confirm({ title: on ? `Turn on visit tracking for ${r.name}?` : `Turn off visit tracking for ${r.name}?`,
      text: on ? 'The pixel starts recording visits on the store right away.' : 'No more visits are recorded. Orders still come in; they just lose the clicks before them.',
      yes: on ? 'Turn on' : 'Turn off' }))) return;
    try {
      const j = await pixelSet(r.act, on, { owner, send });
      r.on = !!(j && j.on);
      swap(out, r.on ? 'Visit tracking is on.' : 'Visit tracking is off.');
      toast(r.on ? 'Visit tracking on.' : 'Visit tracking off.', { tone: 'good' });
    } catch (e) { toast((e && e.message) || 'Could not change it.', { tone: 'bad' }); }
  };
  swap(body,
    h('p', { class: 'ap-where' }, PIXEL_HELP[r.state]),
    h('p', { class: 'ap-note' }, `Store: ${r.shop}. Last visit: ${when(r.lastEvent)}. Theme embed: ${r.embedSeen ? 'seen ' + when(r.embedSeen) : 'not seen'}.`),
    owner && r.state !== 'scopes' ? h('div', { class: 'ap-btns' }, button(r.on ? 'Turn off' : 'Turn on', { kind: r.on ? 'secondary' : 'primary', onClick: flip })) : null,
    owner ? null : h('p', { class: 'ap-note' }, 'Only the owner can turn visit tracking on or off.'),
    out);
  return sheet({ title: r.name, sub: 'Visit tracking', body });
}

export default {
  title: 'Tracking',
  controls: [],
  async load() { return loadPixel(); },
  render(el, ctx, data) {
    abStyle(); apStyle();
    pixelPage(el, ctx, data);
  },
};
