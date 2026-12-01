/* Agency > Tracking (our own tracking, 2026-12-01). The team and the owner only (menu who: 'team').
   Tab Tags (this page): is every live ad tagged so a sale can be tied to it? Later parts add the pixel, the order
   join and the side by side compare as more tabs here. */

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
