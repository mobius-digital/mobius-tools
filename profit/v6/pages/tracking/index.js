/* Agency > Tracking (our own tracking, 2026-12-01). The team and the owner only (menu who: 'team').
   Tab Tags (this page): is every live ad tagged so a sale can be tied to it? Tab Pixel (pixel.js): is our visit pixel
   on per store. Tab Coverage (coverage.js): how many web orders the order join tied to their clicks. Tab Side by side
   (compare.js): our own numbers against Triple Whale, with the cutover checks. */

import { style as abStyle } from '../all-brands/style.js';
import { style as apStyle } from '../approvals/style.js';
import { loadOverview } from './reads.js';
import { overview } from './tags.js';

export default {
  title: 'Tracking',
  controls: [],
  async load() { return loadOverview(); },
  render(el, ctx, data) {
    abStyle(); apStyle();
    overview(el, ctx, data);
  },
};
