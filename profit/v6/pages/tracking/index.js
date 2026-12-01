/* Agency > Tracking (our own tracking, 2026-12-01). The team and the owner only (menu who: 'team').
   Tab Tags (this page): is every live ad tagged so a sale can be tied to it? Tab Pixel (pixel.js): is our visit pixel
   on per store. Tab Coverage (coverage.js): how many web orders the order join tied to their clicks. Tab Side by side
   (compare.js): our own numbers against Triple Whale, with the cutover checks. */

import { style as abStyle } from '../all-brands/style.js';
import { style as apStyle } from '../approvals/style.js';
import { loadOverviewRec } from './reads.js';
import { overview } from './tags.js';

let LOADED = null;

export default {
  title: 'Tracking',
  controls: [],
  async load() { const r = await loadOverviewRec(); LOADED = r && Number.isFinite(+r.asOf) && +r.asOf > 0 ? +r.asOf : null; return r ? r.data : null; },
  render(el, ctx, data) {
    abStyle(); apStyle();
    /* the counts are Meta's ads as the tag check read them: say so, and when */
    if (LOADED) ctx.setHead({ title: 'Tracking', asOf: new Date(LOADED).toISOString(), sources: [{ id: 'meta', name: 'Meta ads, tag check', asOf: LOADED, state: 'ok' }] });
    overview(el, ctx, data);
  },
};
