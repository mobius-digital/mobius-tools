/* Email and SMS: the numbers, worked out once, with no DOM. The three tabs (overview.js, campaigns.js, flows.js)
   print what these return.

   One credit, two reads. Both numbers are Klaviyo's placed order credit for email and SMS:
     the lead     read through Triple Whale (`cur.email` from GET /api/hub/email, the Triple Whale metric
                  klaviyoPlacedOrderSales). Read in the workers: Triple Whale imports Klaviyo's own credit (profit
                  worker.js channelsFor comment, engine catalog "the email tool's placed order sales"). It is NOT
                  Triple Whale's pixel, and the labels never say it is.
     the second   read from Klaviyo with the brand's own key (GET /api/klaviyo, account-health worker), by the day
                  the order happened in Klaviyo's time zone.
   They are the same credit, so they are never added. The timing difference between them is shown only when it means
   something: a closed window, inside Klaviyo's coverage, both read, and over a small threshold.

   Klaviyo's coverage: what=daily holds 180 days (answer `from`); what=campaigns lists the newest 60 sends with 90 days
   of results. A window that starts before that says "Klaviyo covers from <date>" and prints no difference.
   A Klaviyo read can answer HTTP 200 and still fail its results (results_note "... could not be read: ..."): those
   results are not zeros. They are null (a dash) with a reason in plain words. */

import { addDays } from '../../window.js';

export const ok = v => v !== null && v !== undefined && v !== '' && isFinite(+v);
const n = v => (ok(v) ? +v : null);
const day = s => String(s || '').slice(0, 10);
export const inWin = (date, win) => !!date && !!win && day(date) >= win.from && day(date) <= win.to;
/** The sum of a key over rows, or null when no row has it (never a made up 0). */
export function sumKey(rows, k) {
  let t = 0, any = false;
  for (const r of rows || []) if (r && ok(r[k])) { t += +r[k]; any = true; }
  return any ? t : null;
}

/** Klaviyo's "no key" answer (HTTP 200 { error: 'Klaviyo is not connected for this brand...' }). */
export const isNoKey = err => /not connected|not linked|no key/i.test(String(err || ''));
/** A results_note that says part of the read failed. A healthy read's note ("Rates are fractions") is not a failure. */
export const failedNote = note => /could not be read/i.test(String(note || ''));

/* ---------- time: Klaviyo sends times in UTC ---------- */
const FMT = new Map();
function fmtFor(tz) {
  if (!FMT.has(tz)) {
    try { FMT.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })); }
    catch { FMT.set(tz, null); }
  }
  return FMT.get(tz);
}
/** A Klaviyo time ('2026-11-29T23:00:00+00:00') in the account's time zone: { date: 'YYYY-MM-DD', local:
    'YYYY-MM-DDTHH:MM' }. A string with no zone is taken as already local. */
export function localOf(iso, tz = 'America/Chicago') {
  const s = String(iso || '');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return { date: /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null, local: null };
  if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(s)) return { date: s.slice(0, 10), local: s.slice(0, 16) };
  const t = Date.parse(s), f = fmtFor(tz) || fmtFor('America/Chicago');
  if (!isFinite(t) || !f) return { date: s.slice(0, 10), local: null };
  const p = Object.fromEntries(f.formatToParts(t).map(x => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, local: `${date}T${p.hour === '24' ? '00' : p.hour}:${p.minute}` };
}

/* ---------- the two reads ---------- */
export const SMALL_GAP = { dollars: 50, share: 0.02 };
/** lead (through Triple Whale) and second (from Klaviyo). diff = lead minus second, or null with the reason it is
    not shown. Never a total of the two. */
export function twoCount(lead, second, { win = null, covered = true, read = true } = {}) {
  const L = n(lead), S = n(second);
  const raw = L != null && S != null ? L - S : null;
  let why = null;
  if (L == null || S == null || !read) why = 'not-read';
  else if (!covered) why = 'coverage';
  else if (win && win.partial) why = 'today';
  else if (Math.abs(raw) < Math.max(SMALL_GAP.dollars, SMALL_GAP.share * Math.abs(L))) why = 'small';
  return { lead: L, second: S, diff: why ? null : raw, diffShare: why ? null : L ? raw / L : null, why };
}
export const DIFF_WHY = {
  'not-read': 'Not shown: one of the two was not read',
  coverage: 'Not shown: the dates start before Klaviyo covers',
  today: 'Not shown while today is in the dates (Klaviyo and Triple Whale catch up at different times)',
  small: 'Under $50 or 2%: too small to mean anything',
};

/** Share of store sales: cur.email over cur.revenue (Triple Whale's Shopify net sales less tax). A missing or zero
    store figure is null, never 0%. */
export function shareOf(cur) {
  const e = n(cur && cur.email), r = n(cur && cur.revenue);
  return e != null && r != null && r > 0 ? e / r : null;
}

/** Klaviyo's daily read (what=daily) cut to the window. Klaviyo leaves a zero day out, so a read that worked counts a
    missing value as 0; a part that failed (results_note) or a metric Klaviyo does not have is null.
    -> { days, covered, coverFrom, salesRead, reason, ... } or null when there is no answer. */
/** The Klaviyo metric names the worker reads for each daily count line (worker klaviyo.js MET). */
export const KL_METRIC_NAMES = {
  received: ['Received Email'], clicked: ['Clicked Email'], sms_received: ['Received SMS'], sms_clicked: ['Clicked SMS'],
  gained: ['Subscribed to Email Marketing', 'Subscribed to List'], lost: ['Unsubscribed from Email Marketing', 'Unsubscribed', 'Unsubscribed from List'],
  sms_gained: ['Subscribed to SMS Marketing', 'Subscribed to SMS'], sms_lost: ['Unsubscribed from SMS Marketing', 'Unsubscribed from SMS'],
};
export function klSums(daily, win) {
  if (!daily || daily.error || !Array.isArray(daily.days)) return null;
  const days = daily.days.filter(d => inWin(d.date, win));
  const note = String(daily.results_note || '');
  const salesRead = !(failedNote(note) && /placed order/i.test(note));
  const missing = new Set(Array.isArray(daily.metrics_missing) ? daily.metrics_missing : []);
  const rev = k => (salesRead ? sumKey(days, k) || 0 : null);
  /* a count line that failed is named in the note as "<metric name>: <error>"; a failed note that names no line we
     know nulls every count, so a failure never sums to 0 */
  const low = note.toLowerCase(), named = k => (KL_METRIC_NAMES[k] || []).some(nm => low.includes(nm.toLowerCase()));
  const knownFail = /placed order/i.test(note) || Object.keys(KL_METRIC_NAMES).some(named);
  const lineFailed = k => failedNote(note) && (named(k) || !knownFail);
  const cnt = (k, metric = k) => (missing.has(metric) || lineFailed(metric) ? null : sumKey(days, k) || 0);
  const coverFrom = /^\d{4}-\d{2}-\d{2}$/.test(String(daily.from || '')) ? daily.from : null;
  return {
    days, coverFrom, covered: !coverFrom || !win || win.from >= coverFrom, salesRead,
    reason: !salesRead ? "Klaviyo answered but did not return its sales for these dates." : failedNote(note) ? 'Klaviyo did not return every line for these dates; the ones it did not return show as dashes.' : null,
    email: rev('rev_email'), sms: rev('rev_sms'), sales: salesRead ? (sumKey(days, 'rev_email') || 0) + (sumKey(days, 'rev_sms') || 0) : null,
    campaigns: rev('rev_campaign'), flows: rev('rev_flow'),
    orders_email: rev('orders_email'), orders_sms: rev('orders_sms'),
    received: cnt('received'), clicked: cnt('clicked'), sms_received: cnt('sms_received'), sms_clicked: cnt('sms_clicked'),
    joined: cnt('gained'), left: cnt('lost'), sms_joined: cnt('sms_gained'), sms_left: cnt('sms_lost'),
  };
}

/** Flows against campaigns. Triple Whale's split first (the same Klaviyo credit, read through Triple Whale); when it
    has no split for these dates, Klaviyo's daily read, and the note says so. -> { campaigns, flows, by, note } | null */
export function splitOf(cur, kl) {
  const tc = n(cur && cur.campaigns), tf = n(cur && cur.flows);
  if (tc != null && tf != null && tc + tf > 0) return { campaigns: tc, flows: tf, by: 'tw', note: "Klaviyo's split, read through Triple Whale" };
  const kc = n(kl && kl.campaigns), kf = n(kl && kl.flows);
  if (kc != null || kf != null) {
    const c = kc || 0, f = kf || 0;
    if (c + f > 0) return { campaigns: c, flows: f, by: 'klaviyo', note: "Klaviyo's split, read from Klaviyo: Triple Whale has no split for these dates" };
  }
  return null;
}

/** The list: the biggest list's size today (what=overview, whole account) and the net change of email subscribers in
    the window (what=daily, whole account). */
export function listOf(ov, kl) {
  const top = ov && !ov.error && Array.isArray(ov.biggest_lists) ? ov.biggest_lists.find(l => l && ok(l.profiles)) : null;
  const joined = kl ? kl.joined : null, left = kl ? kl.left : null;
  return { size: top ? +top.profiles : null, joined, left, net: joined != null && left != null ? joined - left : null };
}

/** Sales by day from the hub series, with the compare window's day totals as the ghost (same position). */
export function salesByDay(hub, cmpHub) {
  const rows = (hub && Array.isArray(hub.series) ? hub.series : []).map(r => ({ date: r.date, campaigns: n(r.campaigns), flows: n(r.flows), email: n(r.email) }));
  const cs = cmpHub && Array.isArray(cmpHub.series) ? cmpHub.series : [];
  return rows.map((r, i) => {
    const split = r.campaigns != null || r.flows != null ? (r.campaigns || 0) + (r.flows || 0) : null;
    const c = cs[i];
    const ghost = c ? (n(c.email) != null ? n(c.email) : n(c.campaigns) != null || n(c.flows) != null ? (n(c.campaigns) || 0) + (n(c.flows) || 0) : null) : null;
    return { ...r, total: r.email != null ? r.email : split, ghost, ghostDate: c ? c.date : null };
  });
}

/** Email against SMS, read from Klaviyo. Two rows; a part not read shows dashes. */
export function emailVsSms(kl) {
  if (!kl) return [];
  return [
    { id: 'email', name: 'Email', sales: kl.email, orders: kl.orders_email, sent: kl.received, clicked: kl.clicked, joined: kl.joined, left: kl.left },
    { id: 'sms', name: 'SMS', sales: kl.sms, orders: kl.orders_sms, sent: kl.sms_received, clicked: kl.sms_clicked, joined: kl.sms_joined, left: kl.sms_left },
  ];
}

/** List growth by day: joined up, left down (email, whole account). */
export const listDays = kl => (kl && kl.joined != null ? kl.days.map(d => ({ date: d.date, joined: n(d.gained) || 0, left: n(d.lost) || 0 })) : []);

/** Triple Whale's store figure state for the share tile. */
function storeState(tw, cur) {
  if (!tw) return 'tw-not-read';
  if (!(n(cur.revenue) > 0)) return 'store-not-read';
  if (n(cur.email) == null) return 'email-not-read';
  return 'ok';
}

/** The Overview, from the four reads. Each source keeps its own state: a Klaviyo error never hides the Triple Whale
    blocks, and Triple Whale not read never hides Klaviyo's. */
export function overviewModel({ hub, cmp, daily, ov, win }) {
  const tw = hub && !hub.error ? hub : null;
  const cur = tw ? tw.cur || {} : {};
  const klErr = daily && daily.error ? String(daily.error) : null;
  const kl = klSums(daily, win);
  const cmpCur = cmp && !cmp.error && cmp.cur ? cmp.cur : null;
  return {
    tw: { ok: !!tw, error: hub && hub.error ? String(hub.error) : null },
    klaviyo: { ok: !!kl, error: klErr, noKey: isNoKey(klErr), reason: kl ? kl.reason : null, covered: kl ? kl.covered : true, coverFrom: kl ? kl.coverFrom : null, salesRead: kl ? kl.salesRead : false },
    sales: { ...twoCount(cur.email, kl ? kl.sales : null, { win, covered: kl ? kl.covered : true, read: !!kl && kl.salesRead }), prev: cmpCur ? n(cmpCur.email) : null },
    share: { value: shareOf(cur), prev: cmpCur ? shareOf(cmpCur) : null, revenue: n(cur.revenue), state: storeState(tw, cur) },
    split: splitOf(cur, kl),
    list: listOf(ov, kl),
    days: salesByDay(tw, cmp && !cmp.error ? cmp : null),
    channels: emailVsSms(kl),
    growth: listDays(kl),
    klDays: kl && kl.salesRead ? kl.days : [],   /* the new look's campaigns and flows by day when Klaviyo gives the split */
  };
}

/* ---------- Campaigns ---------- */
export const CAMPAIGN_RESULT_DAYS = 90, CAMPAIGN_MAX = 60;
const RESULT_KEYS = ['recipients', 'delivered', 'open_rate', 'click_rate', 'orders', 'sales', 'order_rate', 'unsub_rate'];
const sentRow = (x, tz) => {
  const at = localOf(x.send_time || x.sent, tz);
  return {
    id: String(x.id), message_id: x.message_id ? String(x.message_id) : null, send_time: x.send_time || null,
    name: x.name || x.subject || 'Untitled campaign', subject: x.subject || null, preview: x.preview || x.preview_text || null,
    channel: x.channel === 'sms' ? 'sms' : 'email', sent: at.date || day(x.sent) || null, send_local: at.local,
    audiences: x.audiences || null, recipients: n(x.recipients), delivered: n(x.delivered), open_rate: x.channel === 'sms' ? null : n(x.open_rate), click_rate: n(x.click_rate),
    orders: n(x.conversions), sales: n(x.conversion_value), order_rate: n(x.conversion_rate), unsub_rate: n(x.unsubscribe_rate),
  };
};
const blank = r => ({ ...r, ...Object.fromEntries(RESULT_KEYS.map(k => [k, null])), notRead: true });
/** Campaigns sent in the window (newest first, dated in the account's time zone), what is coming up, and both reads.
    camps: what=campaigns; hub: the Triple Whale row for the same window; tz: the brand's zone when Klaviyo gives none;
    today: the brand's today (coverage). */
export function campaignsModel({ camps, hub, win, tz = 'America/Chicago', today = null }) {
  const err = camps && camps.error ? String(camps.error) : (!camps ? 'Klaviyo did not answer' : null);
  const zone = (camps && camps.timezone) || tz;
  const note = camps && !err ? String(camps.results_note || '') : '';
  const allFailed = /^results could not be read/i.test(note), smsFailed = /sms results could not be read/i.test(note);
  const listed = err ? [] : (camps.campaigns || []).map(x => sentRow(x, zone));
  const sent = listed.filter(r => inWin(r.sent, win)).map(r => (allFailed || (smsFailed && r.channel === 'sms') ? blank(r) : r))
    .sort((a, b) => String(b.send_local || b.sent).localeCompare(String(a.send_local || a.sent)));
  const upcoming = err ? [] : (camps.upcoming || []).map(x => ({ id: String(x.id), name: x.name || 'Untitled campaign', channel: x.channel === 'sms' ? 'sms' : 'email',
    status: x.status || 'Draft', send_local: x.send_at ? localOf(x.send_at, zone).local : null, subject: x.subject || null }))
    .sort((a, b) => (a.send_local ? 0 : 1) - (b.send_local ? 0 : 1) || String(a.send_local || '').localeCompare(String(b.send_local || '')));
  /* coverage: 90 days of results, and only the newest 60 sends when the list is full */
  let coverFrom = today ? addDays(today, -CAMPAIGN_RESULT_DAYS) : null, coverWhy = coverFrom ? 'days' : null;
  if (listed.length >= CAMPAIGN_MAX) { const oldest = listed.map(r => r.sent).filter(Boolean).sort()[0]; if (oldest && (!coverFrom || oldest > coverFrom)) { coverFrom = oldest; coverWhy = 'cap'; } }
  const covered = !coverFrom || !win || win.from >= coverFrom;
  const tw = hub && !hub.error && hub.cur ? n(hub.cur.campaigns) : null;
  const resultsRead = !allFailed;
  const second = resultsRead ? sumKey(sent.filter(r => !r.notRead), 'sales') || 0 : null;
  return {
    error: err, noKey: isNoKey(err), sent, upcoming, coverFrom, coverWhy, covered,
    reason: allFailed ? 'Klaviyo answered but did not return results for these sends, so results show as dashes.'
      : smsFailed && sent.some(r => r.notRead) ? 'Klaviyo did not return results for the text sends, so those show as dashes.' : null,
    totals: { ...twoCount(tw, second, { win, covered, read: resultsRead && !sent.some(r => r.notRead) }),
      orders: resultsRead ? sumKey(sent, 'orders') : null, sends: sent.length },
  };
}
/** One send's lines for the sheet: per message figures worked out here. */
export function sendFacts(r) {
  const rec = n(r.recipients);
  return {
    perMessage: rec && r.sales != null ? r.sales / rec : null,
    opened: rec && r.open_rate != null ? Math.round(rec * r.open_rate) : null,
    clicked: rec && r.click_rate != null ? Math.round(rec * r.click_rate) : null,
    unsubs: rec && r.unsub_rate != null ? Math.round(rec * r.unsub_rate) : null,
  };
}
/** "2 lists or segments sent to, 1 left out" from Klaviyo's audiences { included: [ids], excluded: [ids] }. */
export function audienceText(a) {
  if (!a || typeof a !== 'object') return null;
  const inc = Array.isArray(a.included) ? a.included.length : 0, exc = Array.isArray(a.excluded) ? a.excluded.length : 0;
  if (!inc && !exc) return null;
  const word = k => k + (k === 1 ? ' list or segment' : ' lists or segments');
  return word(inc) + ' sent to' + (exc ? ', ' + exc + ' left out' : '');
}

/* ---------- Flows ---------- */
/** The five flows most stores should have live. trigger: a Klaviyo trigger that can mark the slot (only Welcome has
    one: "Added to List"; a giveaway or list flow starts the same way, so the name decides first). */
export const CORE = [
  { id: 'welcome', label: 'Welcome', name: /welcome/i, trigger: /added to list/i },
  { id: 'cart', label: 'Abandoned cart', name: /cart|checkout/i, trigger: null },
  { id: 'browse', label: 'Browse abandonment', name: /browse/i, trigger: null },
  { id: 'post', label: 'Post purchase', name: /post.?purchase|thank|fit check|review/i, trigger: null },
  { id: 'winback', label: 'Win back', name: /win.?back|lapsed/i, trigger: null },
];
const FLOW_RESULTS = ['recipients', 'open_rate', 'click_rate', 'orders', 'sales', 'per_message', 'order_rate'];
/* a flow Klaviyo no longer lists (deleted, or a report row with no flow behind it) comes back with its id as its name
   and no status: it is marked unnamed, so no ranking leads with "W8uz7d" (audit 12-06) */
const flowRow = f => ({
  id: String(f.id), name: f.name || String(f.id), status: f.status || null, trigger: f.trigger || null, channels: Array.isArray(f.channels) ? f.channels : [],
  updated: /^\d{4}-\d{2}-\d{2}/.test(String(f.updated || '')) ? String(f.updated).slice(0, 10) : null, unnamed: !f.status && (!f.name || String(f.name) === String(f.id)),
  recipients: n(f.recipients), open_rate: n(f.open_rate), click_rate: n(f.click_rate), orders: n(f.conversions), sales: n(f.revenue),
  per_message: n(f.revenue_per_recipient), order_rate: n(f.conversion_rate),
});
const liveFirst = (a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || (b.sales || 0) - (a.sales || 0);
/** Flows (what=flows_report, always Klaviyo's last 90 days) and the five core slots. Slot match, in order: trigger and
    name, name alone, trigger alone (said as "by trigger only"). */
export function flowsModel(rep) {
  const err = rep && rep.error ? String(rep.error) : (!rep ? 'Klaviyo did not answer' : null);
  const failed = !err && failedNote(rep.results_note);
  const rows = err ? [] : (rep.flows || []).map(flowRow).map(r => (failed ? { ...r, ...Object.fromEntries(FLOW_RESULTS.map(k => [k, null])), notRead: true } : r));
  /* the dates the results cover: the read's own from / to when it was read for the date bar, else Klaviyo's last 90 days */
  const range = !err && /^\d{4}-\d{2}-\d{2}$/.test(String(rep.from || '')) && /^\d{4}-\d{2}-\d{2}$/.test(String(rep.to || '')) ? { from: rep.from, to: rep.to } : null;
  const core = CORE.map(c => {
    const byName = rows.filter(r => !r.unnamed && c.name.test(r.name));
    const trig = r => !!(c.trigger && r.trigger && c.trigger.test(r.trigger));
    const both = byName.filter(trig).sort(liveFirst);
    if (both.length) return { ...c, flow: both[0], how: 'both' };
    if (byName.length) return { ...c, flow: byName.sort(liveFirst)[0], how: 'name' };
    const t = rows.filter(trig).sort(liveFirst);
    if (t.length) return { ...c, flow: t[0], how: 'trigger' };
    return { ...c, flow: null, how: null };
  });
  return { error: err, noKey: isNoKey(err), rows, core, failed, range, reason: failed ? 'Klaviyo answered but did not return flow results, so results show as dashes.' : null };
}
/** A flow's messages (what=flow&id=). */
export const flowMessages = r => (r && !r.error && Array.isArray(r.messages) ? r.messages.map((m, i) => ({
  id: String(m.id || i), name: m.name || m.subject || 'Message ' + (i + 1), subject: m.subject || null, channel: m.channel === 'sms' ? 'sms' : 'email',
  recipients: n(m.recipients), open_rate: m.channel === 'sms' ? null : n(m.open_rate), click_rate: n(m.click_rate), orders: n(m.conversions), sales: n(m.revenue) })) : []);

/** The line every tab ends on: how each number is counted. */
export const HOW_COUNTED = {
  lead: "Read through Triple Whale: Klaviyo's placed order credit for email and SMS, as Triple Whale copies it, by order day. It is not Triple Whale's pixel.",
  second: "Read from Klaviyo: the same credit read with the brand's key, by the day the order happened in Klaviyo's time zone.",
  never: "Both are Klaviyo's credit, so they are never added. The timing difference between them shows only on closed dates, when it is big enough to mean something.",
  share: 'Share of store sales: email and SMS credit over all Shopify sales without tax. Klaviyo credits the whole order, tax and shipping included, so the share reads a little high.',
};
/* The v7 attribution line (sources.js attrLineFor) for the Email and SMS pages: Klaviyo's own credit, never the pixel,
   with Klaviyo's own window (set in Klaviyo; this app does not read it). The picker does not apply here. */
export const EMAIL_ATTR = { model: 'Klaviyo’s own credit, placed order', logo: 'klaviyo', window: 'Klaviyo’s own setting',
  windowTip: 'Klaviyo credits an order to an email or text with the window set in Klaviyo. This app does not read or change it.',
  source: { id: 'klaviyo', name: 'Klaviyo and Triple Whale' } };
export const FLOWS_ATTR = { ...EMAIL_ATTR, source: { id: 'klaviyo', name: 'Klaviyo' } };
export const TW_TIP = "Read through Triple Whale: Klaviyo's placed order credit, not Triple Whale's pixel.";
