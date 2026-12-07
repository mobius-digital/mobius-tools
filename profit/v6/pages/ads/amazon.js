/* Ads > Amazon (route #/brand/<brand>/ads/amazon). One Ads page with platform tabs; this file is the Amazon tab. Read only.
   The new look draws amazon7.js (Amazon ad spend, Amazon sales, Amazon's own ad sales, TACOS); the old look keeps
   other-view.js. Both tag Store MER from Home's "Include Amazon" switch. */
import { loadAmazon, renderAmazon } from './other-view.js';
import { adsStyles } from './style.js';
import { isV7 } from '../../look.js';

export default {
  title: 'Ads',
  controls: ['range', 'compare', 'attribution', 'mode'],
  /* Amazon's numbers do not follow the attribution model: no attribution line (shell.js drawAttr) */
  attrLine: false,
  async load(ctx) {
    adsStyles();
    if (!ctx.brand) return { noBrand: true };
    const base = await loadAmazon(ctx);
    if (!isV7()) return base;
    const V = await import('./amazon7.js');
    return V.loadAmazon7(ctx, base);
  },
  render(el, ctx, d) {
    adsStyles();
    ctx.setHead({ title: 'Ads' });
    if (d && d.noBrand) { el.append(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Pick a brand to see its ads.' })); return; }
    if (isV7()) { import('./amazon7.js').then(V => V.renderAmazon7(el, ctx, d)); return; }
    renderAmazon(el, ctx, d);
  },
};
