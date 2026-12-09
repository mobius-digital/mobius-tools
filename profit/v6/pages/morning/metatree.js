/* Morning report > brand sheet > Meta (Cole 2026-12-09: the campaigns sheet "still looks bad... does it really look like
   our structure in the app for the campaigns?"). It was a hand-made list of switches and budgets. Now the sheet shows the
   SAME Ads > Meta page the brand has everywhere else in the app, drawn by the same code (ads/meta-view.js loadMeta, then
   ads/meta7.js renderMeta7): the tiles, the tree of campaigns > ad sets > ads with spend, sales, ROAS, CPA, the on or off
   switch and the budget edited in place, the calls column, the ad pop-up. Nothing of its own: a change made here is the
   change made on Ads > Meta (checked with Meta first, Change Log, Undo for 24 hours).
   The window is the sheet's own (Yesterday by default, Last 7 days), not the top bar's, so the Morning report reads
   yesterday whatever range the rest of the app is on. "Open in Ads" goes to the full page. */

import { h } from '../../kit/v7-dom.js';
import { session } from '../../session.js';
import { windowFor } from '../../window.js';
import { attribution } from '../../sources.js';

const RANGES = [['yesterday', 'Yesterday'], ['7d', 'Last 7 days']];

/** brand: the session brand { id, slug, name, currency, tz, connections }. */
export function metaTreeBox(brand) {
  let preset = 'yesterday', ticket = 0;
  const adsHref = `#/brand/${encodeURIComponent(brand.slug)}/ads/meta`;
  const mount = h('div', { class: 'mr-mt-mount' });
  const seg = h('span', { class: 'mr-vt', role: 'group', 'aria-label': 'Dates' });
  const btns = RANGES.map(([k, w]) => {
    const b = h('button', { type: 'button', 'aria-pressed': String(k === preset) }, w);
    b.addEventListener('click', () => { if (preset === k) return; preset = k; btns.forEach((x, i) => x.setAttribute('aria-pressed', String(RANGES[i][0] === k))); draw(); });
    return b;
  });
  seg.append(...btns);
  const box = h('div', { class: 'mr-shs mr-mt' },
    h('div', { class: 'mr-cardh' }, h('h3', null, 'Meta'), h('span', { class: 'mr-cs-tools' }, seg, h('a', { class: 'mr-link', href: adsHref }, 'Open in Ads'))),
    mount);

  async function draw() {
    const my = ++ticket;
    mount.replaceChildren(h('p', { class: 'mr-note' }, 'Reading Meta...'));
    try {
      const [V, M, S] = await Promise.all([import('../ads/meta-view.js'), import('../ads/meta7.js'), import('../ads/style.js')]);
      if (S.adsStyles) S.adsStyles();
      const ctx = {
        route: { view: 'brand', brand: brand.slug, line: 'ads', tab: 'meta' },
        session: session(), brand, win: windowFor(brand, { preset, compare: 'none' }), compare: 'none',
        attribution: attribution(), mode: 'data', ask: () => {}, setHead: () => {},
      };
      const d = await V.loadMeta(ctx);
      if (my !== ticket) return;
      const el = h('div', { class: 'mr-mt-page' });
      mount.replaceChildren(el);
      M.renderMeta7(el, ctx, d);
    } catch (e) {
      if (my !== ticket) return;
      mount.replaceChildren(h('p', { class: 'mr-note' }, 'Meta did not load: ' + ((e && e.message) || 'try again'), ' ', h('a', { class: 'mr-link', href: adsHref }, 'Open in Ads')));
    }
  }
  draw();
  return box;
}
