/* Email and SMS > Campaigns. "Which sends made the money, and what goes out next?"
   Coming up: scheduled sends and drafts, read only, each with "Open in Klaviyo". Sent: every campaign sent in the
   dates with Klaviyo's own results per row ("Klaviyo's count"); the foot prints Klaviyo's total for these sends, the
   Triple Whale campaign total for the same dates and the gap, never added. A row opens the Send sheet (?send=<id>).
   Reads: Klaviyo what=campaigns, Triple Whale GET /api/hub/email for the window. Read only; no load() (reads inside
   render with a ticket, so a newer saved read never redraws under an open sheet). */

import { h, swap, addStyles, skeleton, errorState, staleStamp, block, dataTable } from '../../kit.js';
import { num } from '../../fmt.js';
import { hubFor, klaviyoFor, orError, oldest } from './reads.js';
import { campaignsModel, ok } from './model.js';
import { footLine, klaviyoState, openSend, query, setParam, chTag, usd, rate, when, day, windowWords } from './sheet.js';
import { CSS } from './styles.js';

let TICKET = 0, ALIVE = false, SHEET = null;

export async function readCampaigns(ctx, { fresh = false } = {}) {
  const [camps, hub] = await Promise.all([klaviyoFor(ctx.brand, 'campaigns', { fresh }), hubFor(ctx.brand, ctx.win, { fresh })]);
  return { asOf: oldest([camps, hub]), model: campaignsModel({ camps: orError(camps), hub: orError(hub), win: ctx.win }) };
}
/** Klaviyo's page for one campaign. */
export const klaviyoLink = id => 'https://www.klaviyo.com/campaign/' + encodeURIComponent(id) + '/wizard';

export default {
  title: 'Email and SMS',
  controls: ['range', 'compare'],
  render(el, ctx) {
    addStyles('em-css', CSS);
    ctx.setHead({ ownModel: true });
    const my = ++TICKET; ALIVE = true;
    const root = h('div', { class: 'em' }, skeleton('card', 1), skeleton('row', 6));
    swap(el, root);
    if (!ctx.brand) { swap(root, errorState({ title: 'Pick a brand', text: 'Email and SMS shows one brand. Pick a brand at the top.' })); return; }
    const run = fresh => readCampaigns(ctx, { fresh }).then(d => { if (my === TICKET && ALIVE) draw(root, ctx, d, () => run(true)); })
      .catch(e => { if (my === TICKET && ALIVE) swap(root, errorState({ title: 'Could not load campaigns', text: (e && e.message) || 'Try again.', onRetry: () => run(true) })); });
    run(false);
  },
  cleanup() {
    ALIVE = false; TICKET++;
    if (SHEET) { try { SHEET.leave(); } catch {} SHEET = null; }
  },
};

function open(r) {
  if (SHEET) { try { SHEET.close(true); } catch {} SHEET = null; }
  SHEET = openSend(r);
}

function draw(root, ctx, d, refresh) {
  const m = d.model, W = windowWords(ctx.win);
  const top = h('div', { class: 'em-top' }, h('span', null, W), h('span', { class: 'sp' }), staleStamp({ asOf: d.asOf, onRefresh: refresh }));
  if (m.error) {
    swap(root, top, block({ title: 'Campaigns', range: W, source: 'Klaviyo', share: false }, klaviyoState(ctx.brand, m, 'Campaigns')), footLine());
    return;
  }
  swap(root, top, coming(m), sent(m, W), footLine());
  const want = query().get('send');
  const r = want && m.sent.find(x => x.id === want);
  if (r) open(r); else if (want) setParam('send', null);
}

function coming(m) {
  const rows = m.upcoming;
  return block({ title: 'Coming up', range: rows.length ? rows.length + (rows.length === 1 ? ' send' : ' sends') + ' scheduled or in draft · read only' : 'Nothing scheduled', source: 'Klaviyo', share: false },
    rows.length ? h('div', { class: 'em-up-list' }, rows.map(r => {
      const link = klaviyoLink(r.id);
      return h('div', null,
        h('span', { class: 'nm', title: r.name }, r.name, chTag(r.channel)),
        h('span', { class: 'wh' }, r.send_at ? r.status + ', ' + when(r.send_at) : r.status + ', no time set'),
        h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Open in Klaviyo'));
    })) : h('p', { class: 'em-quiet' }, 'No campaign is scheduled or in draft in Klaviyo.'));
}

function sent(m, W) {
  const rows = m.sent, t = m.totals;
  if (!rows.length) return block({ title: 'Sent', range: W, source: 'Klaviyo', share: false }, h('p', { class: 'em-quiet' }, 'No campaign went out in these dates. Pick a longer range to see earlier sends.'));
  const table = dataTable({ label: 'Campaigns sent', chooser: false, views: false, rows, wrapNames: false, onRow: r => open(r), sort: { by: 'sent', dir: 'desc' }, columns: [
    { id: 'name', label: 'Campaign', format: 'text', cell: r => h('span', { class: 'em-name' }, h('span', null, r.name, chTag(r.channel)), r.subject && r.subject !== r.name ? h('small', null, r.subject) : null) },
    { id: 'sent', label: 'Sent', format: 'text', value: r => r.send_time || r.sent, cell: r => day(r.sent) },
    { id: 'recipients', label: 'Sent to', format: 'count' },
    { id: 'open_rate', label: 'Opened', format: 'pct', cell: r => (r.channel === 'sms' ? 'Text' : rate(r.open_rate)) },
    { id: 'click_rate', label: 'Clicked', format: 'pct', cell: r => rate(r.click_rate, 2) },
    { id: 'orders', label: 'Orders', format: 'count' },
    { id: 'sales', label: "Sales, Klaviyo's count", format: 'money' },
  ] });
  const gap = ok(t.gap) ? (t.gap >= 0 ? '+' : '-') + usd(Math.abs(t.gap)) : null;
  return block({ title: 'Sent', range: W + ' · ' + rows.length + (rows.length === 1 ? ' send' : ' sends') + ' · tap one to open it', source: 'Klaviyo', share: false, flush: true }, table.el,
    h('div', { class: 'em-tot', style: { padding: '0 var(--sp-6) var(--sp-5)' } },
      h('p', null, 'Klaviyo counts ', h('b', null, usd(t.second)), ' from these ' + num(t.sends) + ' sends' + (ok(t.orders) ? ', ' + num(t.orders) + ' orders.' : '.')),
      h('p', null, 'Triple Whale carries ', h('b', null, ok(t.lead) ? usd(t.lead) : 'no figure'), ' for campaigns in these dates.' + (gap ? ' Gap ' + gap + '.' : '')),
      h('p', { class: 'em-quiet' }, "Not added together: Klaviyo credits each send for days after it goes out; Triple Whale's figure is by order day.")));
}
