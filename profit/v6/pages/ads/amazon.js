/* Ads > Amazon (route #/brand/<brand>/ads/amazon). One Ads page with platform tabs; this file is the Amazon tab. Read only. */
import { loadAmazon, renderAmazon } from './other-view.js';
import { adsStyles } from './style.js';

export default {
  title: 'Ads',
  controls: ['range', 'compare', 'attribution', 'mode'],
  async load(ctx) { adsStyles(); if (!ctx.brand) return { noBrand: true }; return loadAmazon(ctx); },
  render(el, ctx, d) {
    adsStyles();
    ctx.setHead({ title: 'Ads' });
    if (d && d.noBrand) { el.append(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Pick a brand to see its ads.' })); return; }
    renderAmazon(el, ctx, d);
  },
};
