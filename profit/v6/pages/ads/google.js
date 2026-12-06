/* Ads > Google (route #/brand/<brand>/ads/google). One Ads page with platform tabs; this file is the Google tab. Read only,
   except a campaign's switch and daily budget in the new look (google-view.js, v7-write.js). */
import { loadGoogle, renderGoogle, cleanupGoogle } from './google-view.js';
import { adsStyles } from './style.js';
import { isV7 } from '../../look.js';

export default {
  title: 'Ads',
  controls: ['range', 'compare', 'attribution', 'mode'],
  async load(ctx) { adsStyles(); if (!ctx.brand) return { noBrand: true }; return loadGoogle(ctx); },
  render(el, ctx, d) {
    adsStyles();
    ctx.setHead({ title: 'Ads' });
    if (d && d.noBrand) { el.append(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Pick a brand to see its ads.' })); return; }
    if (isV7()) { import('./google7.js').then(V => V.renderGoogle7(el, ctx, d)); return; }
    renderGoogle(el, ctx, d);
  },
  cleanup() { cleanupGoogle(); },
};
