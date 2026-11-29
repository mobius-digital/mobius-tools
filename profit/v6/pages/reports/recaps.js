/* Reports > Sale recaps: a sale's recap lands here 7 days after its last peak day. The recap source (Sale day's per
   day goal and actual, stored after the peak) is not in the pipeline yet, so the tab shows its empty state and the
   quiet "not connected" rows; never a made up recap. */
import { h, addStyles } from '../../kit.js';
import { block, notConnected } from '../../kit/blocks.js';
import { empty } from '../../kit/states.js';
import { CSS } from './styles.js';
import { session } from '../../session.js';

export default {
  title: 'Reports',
  controls: [],
  render(root, ctx) {
    addStyles('rp-css', CSS);
    /* "not connected yet" rows are our workings: team view only, never a client */
    const team = session().role !== 'client';
    const slug = ctx.brand ? encodeURIComponent(ctx.brand.slug) : 'all';
    root.append(h('div', { class: 'rp' },
      block({ title: 'Sale recaps', source: 'One recap per sale, made after its last peak day', share: false },
        empty({ title: 'No sale recap yet', text: 'A sale\'s recap lands here 7 days after its last peak day: the sale against its goal, by platform, every day, every change and the top ads.', icon: 'flame',
          action: h('a', { class: 'btn secondary', href: `#/brand/${slug}/plan/calendar` }, 'Open Plan > Calendar') }),
        team ? notConnected('Sale recap numbers (day goals and actuals stored after the peak): not connected yet') : null),
      team ? block({ title: 'Pages we sent', source: 'Hand made client pages and frozen copies', share: false },
        notConnected('Pages we sent: not connected yet')) : null));
    ctx.setHead({ title: 'Reports', ownPeriod: { label: 'By sale', reason: 'Recaps go by sale' } });
  },
};
