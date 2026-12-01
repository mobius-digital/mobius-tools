/* Email and SMS: the numbers, worked out once, with no DOM. The three tabs (overview.js, campaigns.js, flows.js)
   print what these return.

   Two counts, never added together:
     the lead     Triple Whale's email and SMS sales (`cur.email` from GET /api/hub/email, the Triple Whale metric
                  klaviyoPlacedOrderSales). Read in the workers: this is Klaviyo's own placed order credit as Triple
                  Whale imports and carries it (profit/worker/src/worker.js channelsFor comment, engine catalog
                  "the email tool's placed order sales"), NOT Triple Whale's pixel. So it is labeled "Triple Whale"
                  as where it is read, with "Klaviyo's credit" in its definition.
     the second   Klaviyo read straight with the brand's own key (GET /api/klaviyo, account-health worker):
                  "Klaviyo counts $X". By event day, in Klaviyo's time zone.
   The gap between them is printed; the two are never summed into one figure. */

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
const add = (...v) => (v.some(ok) ? v.reduce((t, x) => t + (ok(x) ? +x : 0), 0) : null);

/** Klaviyo's "no key" answer (HTTP 200 { error: 'Klaviyo is not connected for this brand...' }). */
export const isNoKey = err => /not connected|not linked|no key/i.test(String(err || ''));

/** The two counts: lead (Triple Whale) and second (Klaviyo). gap = lead minus second. Never a total of the two. */
export function twoCount(lead, second) {
  const L = n(lead), S = n(second);
  const gap = L != null && S != null ? L - S : null;
  return { lead: L, second: S, gap, gapShare: gap != null && L ? gap / L : null };
}

/** Share of store sales: cur.email over cur.revenue. A missing or zero revenue is null (a dash), never 0%. */
export function shareOf(cur) {
  const e = n(cur && cur.email), r = n(cur && cur.revenue);
  return e != null && r != null && r > 0 ? e / r : null;
}

/** Klaviyo's daily read (what=daily) cut to the window: sums by channel, by kind, list joins and leaves.
    null when there is no answer (not connected, an error). */
export function klSums(daily, win) {
  if (!daily || daily.error || !Array.isArray(daily.days)) return null;
  const days = daily.days.filter(d => inWin(d.date, win));
  const s = k => sumKey(days, k);
  return {
    days,
    email: s('rev_email'), sms: s('rev_sms'), sales: add(s('rev_email'), s('rev_sms')),
    campaigns: s('rev_campaign'), flows: s('rev_flow'),
    orders_email: s('orders_email'), orders_sms: s('orders_sms'),
    received: s('received'), clicked: s('clicked'), sms_received: s('sms_received'), sms_clicked: s('sms_clicked'),
    joined: s('gained'), left: s('lost'), sms_joined: s('sms_gained'), sms_left: s('sms_lost'),
  };
}

/** Flows against campaigns. Triple Whale's split first (the same Klaviyo credit, carried); when Triple Whale has no
    split for these dates, Klaviyo's daily read, and the note says so. -> { campaigns, flows, by, note } | null */
export function splitOf(cur, kl) {
  const tc = n(cur && cur.campaigns), tf = n(cur && cur.flows);
  if (tc != null && tf != null && tc + tf > 0) return { campaigns: tc, flows: tf, by: 'tw', note: "Split by Klaviyo's count, as Triple Whale carries it" };
  const kc = n(kl && kl.campaigns), kf = n(kl && kl.flows);
  if (kc != null || kf != null) {
    const c = kc || 0, f = kf || 0;
    if (c + f > 0) return { campaigns: c, flows: f, by: 'klaviyo', note: "Split by Klaviyo's count, read from Klaviyo: Triple Whale has no split for these dates" };
  }
  return null;
}

/** The list: the biggest list's size today (what=overview) and the net change in the window (what=daily). */
export function listOf(ov, kl) {
  const top = ov && !ov.error && Array.isArray(ov.biggest_lists) ? ov.biggest_lists.find(l => l && ok(l.profiles)) : null;
  const joined = kl ? kl.joined : null, left = kl ? kl.left : null;
  return { size: top ? +top.profiles : null, name: top ? top.name || null : null, joined, left,
    net: joined != null || left != null ? (joined || 0) - (left || 0) : null };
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

/** Email against SMS, Klaviyo's count. Two rows; a row with nothing read shows dashes. */
export function emailVsSms(kl) {
  if (!kl) return [];
  return [
    { id: 'email', name: 'Email', sales: kl.email, orders: kl.orders_email, sent: kl.received, clicked: kl.clicked, joined: kl.joined, left: kl.left },
    { id: 'sms', name: 'SMS', sales: kl.sms, orders: kl.orders_sms, sent: kl.sms_received, clicked: kl.sms_clicked, joined: kl.sms_joined, left: kl.sms_left },
  ];
}

/** List growth by day: joined up, left down (email). */
export const listDays = kl => (kl ? kl.days.map(d => ({ date: d.date, joined: n(d.gained) || 0, left: n(d.lost) || 0 })) : []);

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
    klaviyo: { ok: !!kl, error: klErr, noKey: isNoKey(klErr) },
    sales: { ...twoCount(cur.email, kl ? kl.sales : null), prev: cmpCur ? n(cmpCur.email) : null },
    share: { value: shareOf(cur), prev: cmpCur ? shareOf(cmpCur) : null, revenue: n(cur.revenue) },
    split: splitOf(cur, kl),
    list: listOf(ov, kl),
    days: salesByDay(tw, cmp && !cmp.error ? cmp : null),
    channels: emailVsSms(kl),
    growth: listDays(kl),
  };
}

/* ---------- Campaigns ---------- */
const sentRow = x => ({
  id: String(x.id), name: x.name || x.subject || 'Untitled campaign', subject: x.subject || null, preview: x.preview || x.preview_text || null,
  channel: x.channel === 'sms' ? 'sms' : 'email', sent: x.sent || day(x.send_time) || null, send_time: x.send_time || x.sent || null,
  audiences: x.audiences || null, recipients: n(x.recipients), delivered: n(x.delivered), open_rate: x.channel === 'sms' ? null : n(x.open_rate), click_rate: n(x.click_rate),
  orders: n(x.conversions), sales: n(x.conversion_value), order_rate: n(x.conversion_rate), unsub_rate: n(x.unsubscribe_rate),
});
/** Campaigns sent in the window (newest first), what is coming up, and both totals with the gap.
    camps: what=campaigns; hub: the Triple Whale row for the same window. */
export function campaignsModel({ camps, hub, win }) {
  const err = camps && camps.error ? String(camps.error) : (!camps ? 'Klaviyo did not answer' : null);
  const sent = err ? [] : (camps.campaigns || []).filter(x => inWin(x.sent || x.send_time, win)).map(sentRow)
    .sort((a, b) => String(b.send_time || b.sent).localeCompare(String(a.send_time || a.sent)));
  const upcoming = err ? [] : (camps.upcoming || []).map(x => ({ id: String(x.id), name: x.name || 'Untitled campaign', channel: x.channel === 'sms' ? 'sms' : 'email',
    status: x.status || 'Draft', send_at: x.send_at || null, subject: x.subject || null }))
    .sort((a, b) => (a.send_at ? 0 : 1) - (b.send_at ? 0 : 1) || String(a.send_at || '').localeCompare(String(b.send_at || '')));
  const tw = hub && !hub.error && hub.cur ? n(hub.cur.campaigns) : null;
  return { error: err, noKey: isNoKey(err), sent, upcoming, totals: { ...twoCount(tw, sumKey(sent, 'sales')), orders: sumKey(sent, 'orders'), sends: sent.length } };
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
/** "2 lists or segments in, 1 left out" from Klaviyo's audiences { included: [ids], excluded: [ids] }. */
export function audienceText(a) {
  if (!a || typeof a !== 'object') return null;
  const inc = Array.isArray(a.included) ? a.included.length : 0, exc = Array.isArray(a.excluded) ? a.excluded.length : 0;
  if (!inc && !exc) return null;
  const word = k => k + (k === 1 ? ' list or segment' : ' lists or segments');
  return word(inc) + ' sent to' + (exc ? ', ' + exc + ' left out' : '');
}

/* ---------- Flows ---------- */
/** The five flows most stores should have live. trigger: a Klaviyo trigger that names the slot on its own (only
    Welcome has one: "Added to List"); the others start on a metric, which flows_report does not name, so they are
    matched by name. */
export const CORE = [
  { id: 'welcome', label: 'Welcome', name: /welcome/i, trigger: /added to list/i },
  { id: 'cart', label: 'Abandoned cart', name: /cart|checkout/i, trigger: null },
  { id: 'browse', label: 'Browse abandonment', name: /browse/i, trigger: null },
  { id: 'post', label: 'Post purchase', name: /post.?purchase|thank|fit check|review/i, trigger: null },
  { id: 'winback', label: 'Win back', name: /win.?back|lapsed/i, trigger: null },
];
const flowRow = f => ({
  id: String(f.id), name: f.name || String(f.id), status: f.status || null, trigger: f.trigger || null, channels: Array.isArray(f.channels) ? f.channels : [],
  recipients: n(f.recipients), open_rate: n(f.open_rate), click_rate: n(f.click_rate), orders: n(f.conversions), sales: n(f.revenue),
  per_message: n(f.revenue_per_recipient), order_rate: n(f.conversion_rate),
});
const liveFirst = (a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || (b.sales || 0) - (a.sales || 0);
/** Flows (what=flows_report, always Klaviyo's last 90 days) and the five core slots. */
export function flowsModel(rep) {
  const err = rep && rep.error ? String(rep.error) : (!rep ? 'Klaviyo did not answer' : null);
  const rows = err ? [] : (rep.flows || []).map(flowRow);
  const core = CORE.map(c => {
    const byTrigger = c.trigger ? rows.filter(r => r.trigger && c.trigger.test(r.trigger)).sort(liveFirst) : [];
    if (byTrigger.length) return { ...c, flow: byTrigger[0], how: 'trigger' };
    const byName = rows.filter(r => c.name.test(r.name)).sort(liveFirst);
    return { ...c, flow: byName[0] || null, how: byName.length ? 'name' : null };
  });
  return { error: err, noKey: isNoKey(err), rows, core, note: rep && rep.results_note ? String(rep.results_note) : null };
}
/** A flow's messages (what=flow&id=). */
export const flowMessages = r => (r && !r.error && Array.isArray(r.messages) ? r.messages.map((m, i) => ({
  id: String(m.id || i), name: m.name || m.subject || 'Message ' + (i + 1), subject: m.subject || null, channel: m.channel === 'sms' ? 'sms' : 'email',
  recipients: n(m.recipients), open_rate: m.channel === 'sms' ? null : n(m.open_rate), click_rate: n(m.click_rate), orders: n(m.conversions), sales: n(m.revenue) })) : []);

/** The line every tab ends on: how each number is counted. */
export const HOW_COUNTED = {
  lead: "Triple Whale: Klaviyo's placed order credit for email and SMS as Triple Whale carries it (Triple Whale's copy of Klaviyo's count, not Triple Whale's own pixel), by order day.",
  second: "Klaviyo counts: the same kind of credit read straight from Klaviyo with the brand's key, by the day the order happened in Klaviyo's time zone.",
  never: 'The two never add up to one number: the gap between them is shown instead.',
};
