/* Ads > Meta (route #/brand/<brand>/ads/meta). One Ads page with platform tabs; this file is the Meta tab. Writes
   from a suggestion (the Suggestions panel, suggest.js and act.js) or by hand from a row (edit.js). */
import { loadMeta, renderMeta, cleanupMeta } from './meta-view.js';
import { adsStyles } from './style.js';

export default {
  title: 'Ads',
  controls: ['range', 'compare', 'attribution', 'mode'],
  async load(ctx) { adsStyles(); if (!ctx.brand) return { noBrand: true }; return loadMeta(ctx); },
  render(el, ctx, d) {
    adsStyles();
    ctx.setHead({ title: 'Ads' });
    if (d && d.noBrand) { el.append(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Pick a brand to see its ads.' })); return; }
    renderMeta(el, ctx, d);
  },
  cleanup() { cleanupMeta(); },
};
