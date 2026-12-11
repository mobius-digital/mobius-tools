/* Email / SMS > Calendar (the new look's tab; Cole Dec 1: "a calendar of what went out when", Klaviyo and Hyros style).
   A month grid with every campaign, email or text, on its send day in the store's time zone, its subject and
   Klaviyo's count; scheduled sends dashed. A send opens the email (pages/email/v7.js openSendV7). The month is in the
   address (?month=YYYY-MM) so it can be shared and survives Refresh; the date range does not apply (Klaviyo lists the
   newest 60 sends with 90 days of results, and the grid says when a month starts before that).
   Reads: Klaviyo what=campaigns (the same read as Campaigns). Read only; no load(). */

import { h, swap, addStyles, skeleton, errorState } from '../../kit.js';
import { localDate } from '../../window.js';
import { klaviyoFor, oldest, headSources } from './reads.js';
import { FLOWS_ATTR } from './model.js';
import { query, setParam } from './sheet.js';
import { CSS } from './styles.js';
import { calendarV7, openSendV7, closeSend, MENU_LABEL } from './v7.js';
import { klaviyoLink } from './campaigns.js';
import { calendarModel } from './v7-model.js';
import { isV7 } from '../../look.js';

let TICKET = 0, ALIVE = false;

export async function readCalendar(ctx, { fresh = false } = {}) {
  const camps = await klaviyoFor(ctx.brand, 'campaigns', { fresh });
  const tz = (ctx.brand && ctx.brand.tz) || 'America/Chicago';
  return { asOf: oldest([camps]), sources: headSources([{ id: 'klaviyo', name: 'Klaviyo', reads: [camps] }]),
    camps: camps.error ? { error: camps.error } : camps.data, today: localDate(tz) };
}
const monthParam = () => { const v = query().get('month'); return /^\d{4}-\d{2}$/.test(v || '') ? v : null; };

export default {
  title: () => (isV7() ? MENU_LABEL : 'Email and SMS'),
  controls: [],
  attrLine: FLOWS_ATTR,
  render(el, ctx) {
    /* the new look's tab only: the old look has no Calendar, so its address opens Overview (the router does the same) */
    if (!isV7()) { try { location.replace(String(location.hash).replace('/email/calendar', '/email/overview')); } catch {} return; }
    addStyles('em-css', CSS);
    ctx.setHead({ ownModel: true });
    const my = ++TICKET; ALIVE = true;
    const root = h('div', { class: 'em' }, skeleton('card', 1), skeleton('chart'));
    swap(el, root);
    if (!ctx.brand) { swap(root, errorState({ title: 'Pick a brand', text: 'Email / SMS shows one brand. Pick a brand at the top.' })); return; }
    let month = monthParam();
    const draw = d => {
      ctx.setHead({ ownModel: true, asOf: d.asOf, sources: d.sources });
      if (!month) month = d.today.slice(0, 7);
      calendarV7(root, ctx, d, { month, klaviyoLink, onMonth: mo => { month = mo; setParam('month', mo); draw(d); } });
    };
    const run = fresh => readCalendar(ctx, { fresh }).then(d => {
      if (my !== TICKET || !ALIVE) return;
      draw(d);
      const want = query().get('send');
      /* inside Campaigns (the tab cuts) the Campaigns part above opens a linked send, so it never opens twice */
      if (want && !ctx.inStack && d.camps && !d.camps.error) {
        const tz = (ctx.brand && ctx.brand.tz) || 'America/Chicago';
        const all = calendarModel({ camps: d.camps, tz, month: month, today: d.today }).weeks.flat().flatMap(c => c.sends);
        const r = all.find(x => x.id === want);
        if (r) openSendV7(r, ctx.brand); else setParam('send', null);
      }
    }).catch(e => { if (my === TICKET && ALIVE) swap(root, errorState({ title: 'Could not load the send calendar', text: (e && e.message) || 'Try again.', onRetry: () => run(true) })); });
    run(false);
  },
  cleanup() { ALIVE = false; TICKET++; closeSend(); },
};
