/* Email and SMS > Overview. "What are email and texts bringing in?"
   Four tiles (Email and SMS sales with the "Klaviyo counts" line, Share of store sales, Flows against campaigns,
   Biggest list), Klaviyo's credit read two ways with the timing difference, Sales by day (campaigns and flows stacked,
   the compare period as a dashed mark), Email against SMS, and List growth (joined above the line, left below).
   Reads (pages/email/reads.js): Triple Whale GET /api/hub/email for the window (and the compare window), Klaviyo
   what=daily and what=overview. Each source keeps its own state: Klaviyo not connected or failing never hides the
   Triple Whale blocks. On Today the compare would be all of yesterday against part of today, so there is none.
   Read only. No load(): the page reads inside render with a ticket, so a redraw never lands an old answer. */

import { h, swap, addStyles, skeleton, errorState, staleStamp, block, dataTable, deltaChip, barSwatch } from '../../kit.js';
import { compareWindow, localDate, addDays } from '../../window.js';
import { num, pct } from '../../fmt.js';
import { hubFor, klaviyoFor, flowsFor, storeDaysFor as storeRead, sourcesFor, orError, oldest, headSources } from './reads.js';
import { overviewModel, campaignsModel, flowsModel, ok, DIFF_WHY, EMAIL_ATTR } from './model.js';
import { tile, footLine, klaviyoState, dayColumns, mirrorColumns, splitBar, usd, windowWords, notReadLine, day } from './sheet.js';
import { CSS } from './styles.js';
import { isV7 } from '../../look.js';
import { overviewV7, openSendV7, closeSend, MENU_LABEL, klaviyoOff } from './v7.js';

let TICKET = 0, ALIVE = false;

/** The compare window, or none on Today (cw.sameHours: the hub has no same-hours read, only whole days). */
export function compareFor(win, kind) {
  const cw = compareWindow(win, kind);
  return cw && cw.sameHours ? { cw: null, dropped: true } : { cw, dropped: false };
}

export async function readOverview(ctx, { fresh = false } = {}) {
  const b = ctx.brand, win = ctx.win, { cw, dropped } = compareFor(win, ctx.compare);
  const [hub, cmp, daily, ov] = await Promise.all([
    hubFor(b, win, { fresh }),
    cw ? hubFor(b, cw, { fresh }) : Promise.resolve(null),
    klaviyoFor(b, 'daily', { fresh }),
    klaviyoFor(b, 'overview', { fresh }),
  ]);
  return { cw, dropped, asOf: oldest([hub, cmp, daily, ov]),
    sources: headSources([{ id: 'triple_whale', name: 'Triple Whale', reads: [hub, cmp] }, { id: 'klaviyo', name: 'Klaviyo', reads: [daily, ov] }]),
    model: overviewModel({ hub: orError(hub), cmp: cmp ? orError(cmp) : null, daily: orError(daily), ov: orError(ov), win }) };
}

/** The new look only: store sales by day for the same window, on the same basis as the share (Triple Whale's
    Shopify sales less tax, /api/hub/store), for the chart that sets email and SMS against it. */
export const storeDaysFor = (ctx, fresh) => storeRead(ctx.brand, ctx.win, { fresh });
/** The new look's extra reads: the sends (in these dates and the last 90 days, dated in the store's zone) and the flows.
    Both are Klaviyo reads the Campaigns and Flows tabs make too, so they come from the same cache. */
export async function sendsAndFlows(ctx, fresh) {
  const tz = (ctx.brand && ctx.brand.tz) || 'America/Chicago', today = localDate(tz);
  const [camps, fr] = await Promise.all([klaviyoFor(ctx.brand, 'campaigns', { fresh }), flowsFor(ctx.brand, ctx.win, { fresh })]);
  const rep = fr.rep;
  const placed = camps && !camps.error ? { ...camps.data, timezone: tz } : { error: (camps && camps.error) || 'Klaviyo did not answer' };
  const m = campaignsModel({ camps: placed, hub: null, win: ctx.win, tz, today });
  const all = m.error ? [] : campaignsModel({ camps: placed, hub: null, win: { from: addDays(today, -90), to: today }, tz, today }).sent;
  return { today, camps: { ...m, all }, flows: { ...flowsModel(rep.error ? { error: rep.error } : rep.data), fallback: fr.fallback }, extra: [camps, rep] };
}

/** No Klaviyo on the brand (every Klaviyo read says not connected): read what Triple Whale credits to each unpaid
    source, so a brand on Attentive sees Attentive's orders (Dec 7 2026). A brand with Klaviyo makes no extra read. */
export async function withAttentive(ctx, d, fresh) {
  if (!klaviyoOff(d)) return d;
  const r = await sourcesFor(ctx.brand, ctx.win, { fresh });
  return { ...d, attentive: { data: r.data, error: r.error } };
}

export default {
  title: () => (isV7() ? MENU_LABEL : 'Email and SMS'),
  controls: ['range', 'compare'],
  attrLine: EMAIL_ATTR,
  render(el, ctx) {
    addStyles('em-css', CSS);
    ctx.setHead({ ownModel: true });
    const my = ++TICKET; ALIVE = true;
    const root = h('div', { class: 'em' }, skeleton('tile', 4), skeleton('chart'), skeleton('row', 3));
    swap(el, root);
    if (!ctx.brand) { swap(root, errorState({ title: 'Pick a brand', text: 'Email and SMS shows one brand. Pick a brand at the top.' })); return; }
    const run = fresh => (isV7() ? Promise.all([readOverview(ctx, { fresh }), storeDaysFor(ctx, fresh), sendsAndFlows(ctx, fresh)]).then(([d, store, x]) => withAttentive(ctx, { ...d, store, ...x }, fresh)) : readOverview(ctx, { fresh })).then(d => { if (my === TICKET && ALIVE) draw(root, ctx, d, () => run(true)); })
      .catch(e => { if (my === TICKET && ALIVE) swap(root, errorState({ title: 'Could not load Email and SMS', text: (e && e.message) || 'Try again.', onRetry: () => run(true) })); });
    run(false);
  },
  cleanup() { ALIVE = false; TICKET++; if (isV7()) closeSend(); },
};

function draw(root, ctx, d, refresh) {
  /* the reads go to the top bar in the new look only (its Refresh dot); the old look keeps its own stamp and no chip */
  ctx.setHead({ ownModel: true, ...(isV7() ? { asOf: d.asOf, sources: d.sources } : {}) });
  if (isV7()) {
    overviewV7(root, ctx, d, { windowWords, twoReads, channels, growth });
    /* an open send lives in the address (?send=), so a reload or a shared link opens it again */
    const want = new URLSearchParams(String(location.hash).split('?')[1] || '').get('send');
    const r = want && d.camps && !d.camps.error ? (d.camps.all || []).concat(d.camps.sent || []).find(x => x.id === want) : null;
    if (r) openSendV7(r, ctx.brand); else closeSend();
    return;
  }
  const m = d.model, b = ctx.brand, win = ctx.win, W = windowWords(win);
  const cmpWord = d.cw ? d.cw.label || 'Compare' : null;
  const top = h('div', { class: 'em-top' }, h('span', null, W), d.dropped ? h('span', { class: 'em-quiet' }, 'No compare on Today: it would set all of yesterday against part of today.') : null,
    h('span', { class: 'sp' }), (isV7() ? null : staleStamp({ asOf: d.asOf, onRefresh: refresh })));
  swap(root, top, tiles(m, b, cmpWord), twoReads(m), byDay(m, W, cmpWord), h('div', { class: 'em-grid2' }, channels(m, b, W), growth(m, b, W)), footLine(null, { share: true }));
}

const coverWords = kl => (kl.coverFrom ? 'Klaviyo covers from ' + day(kl.coverFrom) : 'Klaviyo does not cover all of these dates');
/** What the Klaviyo side says in a line: its number, or why there is none. */
function klaviyoLine(m) {
  const s = m.sales, kl = m.klaviyo;
  if (kl.noKey) return 'Klaviyo is not connected';
  if (kl.error) return 'Klaviyo not read';
  if (!kl.salesRead) return 'Klaviyo sales not read';
  if (!kl.covered) return [coverWords(kl), ': ', h('b', null, usd(s.second))];
  return ['Klaviyo counts ', h('b', null, usd(s.second))];
}

function tiles(m, b, cmpWord) {
  const s = m.sales, kl = m.klaviyo;
  const twBad = m.tw.error;
  const t1 = tile({ label: 'Email and SMS sales', source: 'triple_whale', state: ok(s.lead) ? null : 'none',
    value: twBad ? 'Could not read' : ok(s.lead) ? usd(s.lead) : 'No data',
    under: [ok(s.lead) && ok(s.prev) ? deltaChip({ value: s.lead, prev: s.prev, good: true, label: cmpWord ? 'vs ' + cmpWord : null }) : null, h('span', null, klaviyoLine(m))],
    foot: twBad ? 'Triple Whale: ' + twBad : "Klaviyo's credit, read through Triple Whale" });
  const sh = m.share;
  const pts = ok(sh.value) && ok(sh.prev) ? Math.round((sh.value - sh.prev) * 1000) / 10 : null;
  const SHARE_WHY = { 'tw-not-read': 'Triple Whale not read', 'store-not-read': 'Store sales not read for these dates', 'email-not-read': 'No email or SMS sales read' };
  const t2 = tile({ label: 'Share of store sales', source: 'triple_whale', state: ok(sh.value) ? null : 'none',
    value: ok(sh.value) ? pct(sh.value, { digits: 1 }) : 'No data',
    under: ok(sh.value) ? [h('span', null, 'of ', h('b', null, usd(sh.revenue)), ' all Shopify sales (not tax)'), ok(pts) ? h('span', { class: pts >= 0 ? 'em-up-t' : 'em-dn-t' }, (pts >= 0 ? '+' : '') + pts + ' pts') : null]
      : h('span', null, SHARE_WHY[sh.state] || 'Not read'),
    foot: 'Klaviyo counts tax and shipping; store sales here do not' });
  const sp = m.split;
  const t3 = tile({ label: 'Flows vs campaigns', source: sp && sp.by === 'klaviyo' ? 'klaviyo' : 'triple_whale', state: sp ? null : 'none',
    value: sp ? 'Flows ' + pct(sp.flows / (sp.flows + sp.campaigns)) : 'No data',
    part: sp ? splitBar(sp) : null,
    foot: sp ? sp.note : 'Neither Triple Whale nor Klaviyo split these dates' });
  const L = m.list;
  const t4 = kl.ok || ok(L.size)
    ? tile({ label: 'Biggest list', source: 'klaviyo', state: ok(L.size) ? null : 'none', value: ok(L.size) ? num(L.size) : 'No data',
      under: ok(L.net) ? h('span', null, h('span', { class: L.net >= 0 ? 'em-up-t' : 'em-dn-t' }, (L.net >= 0 ? '+' : '') + num(L.net)), ' email subscribers, whole account') : null,
      foot: ok(L.joined) ? num(L.joined) + ' joined, ' + num(L.left || 0) + ' left in these dates' : 'Size today' })
    : tile({ label: 'Biggest list', source: 'klaviyo', state: 'none', value: kl.noKey ? 'Not connected' : 'Not read', foot: kl.noKey ? 'Add the Klaviyo key in Brand settings' : 'Klaviyo did not answer' });
  return h('div', { class: 'em-tiles' }, t1, t2, t3, t4);
}

export function twoReads(m) {
  const s = m.sales, kl = m.klaviyo;
  const diff = ok(s.diff) ? (s.diff >= 0 ? '+' : '-') + usd(Math.abs(s.diff)) + (ok(s.diffShare) ? ' (' + pct(Math.abs(s.diffShare)) + ')' : '') : 'Not shown';
  const why = s.why === 'coverage' ? coverWords(kl) : DIFF_WHY[s.why] || 'Read through Triple Whale minus read from Klaviyo';
  return block({ title: "Klaviyo's credit, read two ways", range: 'Email and SMS sales for these dates', source: 'Triple Whale · Klaviyo', share: false },
    h('div', { class: 'em-two' },
      h('div', null, h('small', null, 'Read through Triple Whale'), h('b', { class: 'num' }, usd(s.lead)), h('p', null, 'The lead number on every tab')),
      h('div', null, h('small', null, 'Read from Klaviyo'), h('b', { class: 'num' }, kl.ok && kl.salesRead ? usd(s.second) : 'Not read'),
        h('p', null, kl.noKey ? 'Klaviyo is not connected' : kl.error ? 'Klaviyo did not answer' : !kl.salesRead ? 'Klaviyo did not return its sales' : !kl.covered ? coverWords(kl) : 'With the brand\'s Klaviyo key')),
      h('div', null, h('small', null, 'Timing difference'), h('b', { class: 'num' }, diff), h('p', null, ok(s.diff) ? 'Read through Triple Whale minus read from Klaviyo' : why))),
    h('p', { class: 'em-why' }, "Both numbers are Klaviyo's placed order credit. Triple Whale keeps a copy by order day; Klaviyo counts by the day the order happened in its own time zone, so the two drift apart at the edges of a date range. It is one credit, so they are never added."),
    notReadLine(kl.reason));
}

function byDay(m, W, cmpWord) {
  const rows = m.days;
  const any = rows.some(r => (r.total || 0) > 0);
  const unsplit = rows.some(r => (r.total || 0) - (r.campaigns || 0) - (r.flows || 0) > 0.5);
  const body = m.tw.error ? [errorState({ title: 'Triple Whale did not answer', text: m.tw.error })]
    : !any ? [h('p', { class: 'em-quiet' }, 'No email or SMS sales came through Triple Whale for these dates.')]
      : [dayColumns(rows, { ghostLabel: cmpWord }),
        h('div', { class: 'em-key' }, h('span', null, barSwatch('data'), 'Campaigns'), h('span', null, barSwatch('part'), 'Flows'),
          unsplit ? h('span', null, barSwatch('wait'), 'Not split') : null,
          rows.some(r => ok(r.ghost)) ? h('span', null, h('i', { class: 'dash', 'aria-hidden': 'true' }), cmpWord) : null)];
  return block({ title: 'Sales by day', range: W + " · campaigns and flows · Klaviyo's credit, read through Triple Whale", source: 'Triple Whale', share: false }, ...body);
}

export function channels(m, b, W) {
  if (!m.klaviyo.ok) return block({ title: 'Email vs SMS', range: W, source: 'Klaviyo', share: false }, klaviyoState(b, m.klaviyo, 'Email and SMS numbers'));
  const t = dataTable({ label: 'Email vs SMS', chooser: false, views: false, rows: m.channels, columns: [
    { id: 'name', label: 'Channel', format: 'text' },
    { id: 'sales', label: 'Sales', format: 'money' },
    { id: 'orders', label: 'Orders', format: 'count' },
    { id: 'sent', label: 'Messages', format: 'count' },
    { id: 'clicked', label: 'Clicked', format: 'count' },
    { id: 'joined', label: 'Joined', format: 'count' },
    { id: 'left', label: 'Left', format: 'count' },
  ] });
  return block({ title: 'Email vs SMS', range: W + ' · read from Klaviyo', source: 'Klaviyo', share: false }, t.el,
    notReadLine(m.klaviyo.reason), !m.klaviyo.covered ? notReadLine(coverWords(m.klaviyo) + ': days before that are not in these numbers.') : null,
    h('p', { class: 'em-quiet' }, 'Attentive is not connected: texts sent through Attentive are not in these numbers.'));
}

export function growth(m, b, W) {
  if (!m.klaviyo.ok) return block({ title: 'List growth', range: W, source: 'Klaviyo', share: false }, klaviyoState(b, m.klaviyo, 'List numbers'));
  const L = m.list;
  if (!ok(L.net)) return block({ title: 'List growth', range: W + ' · email subscribers, whole account', source: 'Klaviyo', share: false }, notReadLine('Klaviyo did not return joins and leaves for these dates.'));
  return block({ title: 'List growth', range: W + ' · email subscribers, whole account', source: 'Klaviyo', share: false },
    h('p', { class: 'em-sum' }, h('span', null, 'Joined ', h('b', null, num(L.joined))), h('span', null, 'Left ', h('b', null, num(L.left))),
      h('span', null, 'Net ', h('b', null, (L.net >= 0 ? '+' : '') + num(L.net)))),
    m.growth.length ? mirrorColumns(m.growth) : h('p', { class: 'em-quiet' }, 'No days read for these dates.'),
    !m.klaviyo.covered ? notReadLine(coverWords(m.klaviyo) + '.') : null,
    h('div', { class: 'em-key' }, h('span', null, barSwatch('data'), 'Joined, above the line'), h('span', null, barSwatch('part'), 'Left, below')));
}
