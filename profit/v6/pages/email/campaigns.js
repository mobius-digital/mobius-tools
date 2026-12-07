/* Email and SMS > Campaigns. "Which sends made the money, and what goes out next?"
   Coming up: scheduled sends and drafts, read only, each with "Open in Klaviyo". Sent: every campaign sent in the
   dates with Klaviyo's own results per row ("Klaviyo's count"), dated in Klaviyo's time zone (it answers in UTC); the
   foot prints Klaviyo's total for these sends, the same credit read through Triple Whale for the same dates, and the
   timing difference when it means something (never added). Results Klaviyo did not return are dashes with the reason,
   never zeros. Dates before Klaviyo's coverage (90 days of results, the newest 60 sends) are said. A row opens the
   Send sheet (?send=<id>). Only the date range applies here (no compare).
   Reads: Klaviyo what=campaigns, Triple Whale GET /api/hub/email for the window. Read only; no load() (reads inside
   render with a ticket, so a newer saved read never redraws under an open sheet). */

import { h, swap, addStyles, skeleton, errorState, staleStamp, block, dataTable } from '../../kit.js';
import { num } from '../../fmt.js';
import { hubFor, klaviyoFor, orError, oldest, headSources } from './reads.js';
import { campaignsModel, ok, DIFF_WHY, CAMPAIGN_RESULT_DAYS, CAMPAIGN_MAX, EMAIL_ATTR } from './model.js';
import { localDate, addDays } from '../../window.js';
import { footLine, klaviyoState, openSend, query, setParam, chTag, usd, rate, when, day, windowWords, notReadLine } from './sheet.js';
import { CSS } from './styles.js';
import { isV7 } from '../../look.js';
import { campaignsV7, openSendV7, closeSend, MENU_LABEL } from './v7.js';

let TICKET = 0, ALIVE = false, SHEET = null;

export async function readCampaigns(ctx, { fresh = false } = {}) {
  /* the new look names each send's lists (what=audiences: lists and segments by name; a failed read only drops the names) */
  const [camps, hub, aud] = await Promise.all([klaviyoFor(ctx.brand, 'campaigns', { fresh }), hubFor(ctx.brand, ctx.win, { fresh }), isV7() ? klaviyoFor(ctx.brand, 'audiences', { fresh }) : Promise.resolve(null)]);
  const tz = (ctx.brand && ctx.brand.tz) || 'America/Chicago';
  const today = localDate(tz), placed = storeZone(orError(camps), tz);
  const model = campaignsModel({ camps: placed, hub: orError(hub), win: ctx.win, tz, today });
  /* the new look's "when our sends sold" reads the last 90 days of sends, whatever the range */
  const all = isV7() && !model.error ? campaignsModel({ camps: placed, hub: null, win: { from: addDays(today, -90), to: today }, tz, today }).sent : null;
  return { asOf: oldest([camps, hub]), sources: headSources([{ id: 'klaviyo', name: 'Klaviyo', reads: [camps] }, { id: 'triple_whale', name: 'Triple Whale', reads: [hub] }]), model, all, aud: aud && !aud.error ? aud.data : null };
}
/* the new look dates every send in the store's time zone, the same as the Calendar; the old look keeps Klaviyo's */
const storeZone = (camps, tz) => (isV7() && camps && !camps.error ? { ...camps, timezone: tz } : camps);
/** Klaviyo's page for one campaign. */
export const klaviyoLink = id => 'https://www.klaviyo.com/campaign/' + encodeURIComponent(id) + '/wizard';

export default {
  title: () => (isV7() ? MENU_LABEL : 'Email and SMS'),
  controls: ['range'],
  attrLine: EMAIL_ATTR,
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
    closeSend();
  },
};

function open(r) {
  if (SHEET) { try { SHEET.close(true); } catch {} SHEET = null; }
  SHEET = openSend(r);
}

function draw(root, ctx, d, refresh) {
  /* the reads go to the top bar in the new look only (its Refresh dot); the old look keeps its own stamp and no chip */
  ctx.setHead({ ownModel: true, ...(isV7() ? { asOf: d.asOf, sources: d.sources } : {}) });
  const m = d.model, W = windowWords(ctx.win);
  if (isV7()) {
    campaignsV7(root, ctx, d, { windowWords, coming, table: sentTable });
    const want = query().get('send'), r = want && !m.error && m.sent.find(x => x.id === want);
    if (r) openSendV7(r, ctx.brand); else if (want) setParam('send', null);
    return;
  }
  const top = h('div', { class: 'em-top' }, h('span', null, W), h('span', { class: 'sp' }), (isV7() ? null : staleStamp({ asOf: d.asOf, onRefresh: refresh })));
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
        h('span', { class: 'wh' }, r.send_local ? r.status + ', ' + when(r.send_local) : r.status + ', no time set'),
        h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Open in Klaviyo'));
    })) : h('p', { class: 'em-quiet' }, 'No campaign is scheduled or in draft in Klaviyo.'));
}

/* the Sent table's columns (both looks) */
function sentColumns() {
  const res = (r, f) => (r.notRead ? '' : f());
  return [
    { id: 'name', label: 'Campaign', format: 'text', cell: r => h('span', { class: 'em-name' }, h('span', null, r.name, chTag(r.channel)), r.subject && r.subject !== r.name ? h('small', null, r.subject) : null) },
    { id: 'sent', label: 'Sent', format: 'text', value: r => r.send_local || r.sent, cell: r => day(r.sent) },
    { id: 'recipients', label: 'Sent to', format: 'count' },
    { id: 'open_rate', label: 'Opened', format: 'pct', cell: r => res(r, () => (r.channel === 'sms' ? 'Text' : rate(r.open_rate))) },
    { id: 'click_rate', label: 'Clicked', format: 'pct', cell: r => res(r, () => rate(r.click_rate, 2)) },
    { id: 'orders', label: 'Orders', format: 'count' },
    { id: 'sales', label: "Sales, Klaviyo's count", format: 'money' },
  ];
}
/** The new look's compact Sent table: the same columns, no totals foot. A row opens the email pop-up. */
function sentTable(m, W, onOpen) {
  const t = dataTable({ label: 'Campaigns sent', chooser: false, views: false, rows: m.sent, wrapNames: false, onRow: onOpen, sort: { by: 'sent', dir: 'desc' }, columns: sentColumns() });
  return block({ title: 'Every send', range: W + ' · ' + m.sent.length + (m.sent.length === 1 ? ' send' : ' sends') + " · Klaviyo's count", source: 'Klaviyo', share: false, flush: true }, t.el);
}

function sent(m, W) {
  const rows = m.sent, t = m.totals;
  const coverText = m.coverWhy === 'cap' ? 'Sends before ' + day(m.coverFrom) + ' are not listed (Klaviyo lists the newest ' + CAMPAIGN_MAX + ').'
    : 'Results before ' + day(m.coverFrom) + ' are incomplete (Klaviyo keeps ' + CAMPAIGN_RESULT_DAYS + ' days of campaign results).';
  const cover = !m.covered && m.coverFrom ? notReadLine(coverText) : null;
  if (!rows.length) return block({ title: 'Sent', range: W, source: 'Klaviyo', share: false }, h('p', { class: 'em-quiet' }, 'No campaign went out in these dates. Pick a longer range to see earlier sends.'), cover);
  const table = dataTable({ label: 'Campaigns sent', chooser: false, views: false, rows, wrapNames: false, onRow: r => open(r), sort: { by: 'sent', dir: 'desc' }, columns: sentColumns() });
  const diff = ok(t.diff) ? (t.diff >= 0 ? '+' : '-') + usd(Math.abs(t.diff)) : null;
  const why = t.why === 'coverage' && m.coverFrom ? 'Not shown: ' + (m.coverWhy === 'cap' ? 'sends before ' + day(m.coverFrom) + ' are not listed.' : 'results before ' + day(m.coverFrom) + ' are incomplete.') : t.why ? DIFF_WHY[t.why] + '.' : null;
  return block({ title: 'Sent', range: W + ' · ' + rows.length + (rows.length === 1 ? ' send' : ' sends') + ' · tap one to open it', source: 'Klaviyo', share: false, flush: true }, table.el,
    h('div', { class: 'em-tot', style: { padding: '0 var(--sp-6) var(--sp-5)' } },
      ok(t.second) ? h('p', null, 'Read from Klaviyo: ', h('b', null, usd(t.second)), ' from these ' + num(t.sends) + ' sends' + (ok(t.orders) ? ', ' + num(t.orders) + ' orders.' : '.')) : null,
      h('p', null, 'Read through Triple Whale: ', h('b', null, ok(t.lead) ? usd(t.lead) : 'no figure'), ' for campaigns in these dates.'),
      h('p', null, 'Timing difference: ', diff ? h('b', null, diff) : why),
      notReadLine(m.reason), cover,
      h('p', { class: 'em-quiet' }, "Both are Klaviyo's credit, never added: Klaviyo credits each send for days after it goes out; Triple Whale's copy is by order day.")));
}
