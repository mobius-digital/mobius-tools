/* Agency > Tracking (our own tracking, 2026-12-01). The team and the owner only (menu who: 'team').
   Tab Tags (this page): is every live ad tagged so a sale can be tied to it? Tab Pixel (pixel.js): is our visit pixel
   on per store. Tab Coverage (coverage.js): how many web orders the order join tied to their clicks. A later part adds
   the side by side compare as another tab here. */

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
