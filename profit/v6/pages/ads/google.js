/* Ads > Google (route #/brand/<brand>/ads/google). One Ads page with platform tabs; this file is the Google tab. Read only. */
import { loadGoogle, renderGoogle } from './google-view.js';
import { adsStyles } from './style.js';

export default {
  title: 'Ads',
  controls: ['range', 'compare', 'attribution', 'mode'],
  async load(ctx) { adsStyles(); if (!ctx.brand) return { noBrand: true }; return loadGoogle(ctx); },
  render(el, ctx, d) {
    adsStyles();
    ctx.setHead({ title: 'Ads' });
    if (d && d.noBrand) { el.append(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Pick a brand to see its ads.' })); return; }
    renderGoogle(el, ctx, d);
  },
};
