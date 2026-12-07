/* Email and SMS: the sample world's answers, in the real worker shapes (GET /api/hub/email on the profit worker,
   GET /api/klaviyo?what=daily|overview|campaigns|flows_report|flow on the account-health worker). Ported from
   profit/v5/pages/email/_sample/*.json: the same Northlake Golf sends and flows, moved so the last send lands two days
   before the sample's today, and scaled to the v6 sample store (about $13K a day). Copper Kettle Pets has no Klaviyo
   key and no Triple Whale. Every answer is worked out from the date, so any range the picker asks for answers. */

import { sampleToday } from '../../data.js';
import { addDays, daysBetween } from '../../window.js';

const NL = 'brand_northlake_golf', NO_KEY = 'brand_copper_kettle_pets';
const SCALE = 4.5;
/* the v5 sample's 22 days (Nov 1 to 22), cycled by date: campaigns, flows and store sales */
const CAMP = [1619, 924, 33, 34, 769, 24, 57, 579, 49, 3, 548, 40, 871, 1054, 1485, 16, 31, 39, 455, 62, 708, 55];
const FLOW = [258, 238, 219, 284, 246, 325, 233, 582, 196, 308, 319, 248, 285, 324, 237, 257, 303, 199, 273, 321, 211, 191];
const STORE = [3612, 2762, 2904, 3080, 4199, 3095, 4020, 3546, 3568, 3413, 2598, 2538, 3675, 4690, 3097, 2435, 1782, 2627, 1663, 1395, 1092, 1638];
const JOIN = [48, 37, 46, 43, 48, 53, 45, 51, 46, 246, 226, 211, 225, 251, 246, 288, 39, 55, 39, 58, 58, 46];
const LEFT = [34, 39, 10, 16, 47, 16, 16, 28, 11, 14, 43, 17, 34, 36, 38, 14, 19, 18, 39, 16, 37, 17];
const SJOIN = [9, 12, 8, 11, 10, 11, 13, 11, 13, 74, 57, 74, 61, 77, 69, 48, 7, 12, 6, 12, 11, 7];
const SLEFT = [4, 4, 3, 4, 5, 5, 4, 3, 3, 3, 4, 2, 3, 5, 4, 2, 2, 2, 5, 5, 4, 4];

const idx = date => ((daysBetween('2026-11-01', date) - 1) % 22 + 22) % 22;
const r2 = v => Math.round(v * 100) / 100;
/* each sample brand its own size, Northlake the full one */
const factor = act => (act === NL ? 1 : 0.35 + ((String(act).length * 7) % 10) / 20);
const today = () => sampleToday('America/Chicago');
/* the v5 sends were dated for a "today" of Nov 23; move them to the sample's today */
const shift = () => daysBetween('2026-11-23', today()) - 1;
const moved = (date, k) => addDays(date, k);
const dates = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };

/* ---------- Triple Whale: /api/hub/email ---------- */
function hubRow(act, from, to) {
  const f = factor(act);
  if (act === NO_KEY) return { act_id: act, name: 'Copper Kettle Pets', currency: 'USD', cur: { email: null, campaigns: null, flows: null, email_clicks: null, sms_clicks: null, revenue: null, share: null }, prev: null,
    series: dates(from, to).map(date => ({ date, campaigns: 0, flows: 0, email: 0 })) };
  const series = dates(from, to).map(date => { const i = idx(date); const c = r2(CAMP[i] * SCALE * f), fl = r2(FLOW[i] * SCALE * f); return { date, campaigns: c, flows: fl, email: r2(c + fl) }; });
  const sum = k => r2(series.reduce((t, r) => t + r[k], 0));
  const revenue = r2(dates(from, to).reduce((t, d) => t + STORE[idx(d)] * SCALE * 1.05 * f, 0));
  const email = sum('email');
  return { act_id: act, name: act === NL ? 'Northlake Golf' : null, currency: 'USD',
    cur: { email, campaigns: sum('campaigns'), flows: sum('flows'), email_clicks: Math.round(email / 9), sms_clicks: Math.round(email / 60), revenue, share: revenue ? email / revenue : null },
    prev: null, series };
}

/* ---------- Klaviyo ---------- */
const NOT_CONNECTED = { error: "Klaviyo is not connected for this brand. Brand settings > Integrations > Klaviyo: paste the brand's private API key." };
function daily(act) {
  const f = factor(act), to = today(), from = addDays(to, -179);
  return { timezone: 'America/Chicago', from, to, days: dates(from, to).map(date => {
    const i = idx(date), c = CAMP[i] * SCALE * f, fl = FLOW[i] * SCALE * f;
    /* Klaviyo's own count runs a little under the copy Triple Whale carries, and lands some orders a day later */
    const k = 0.9 + ((i * 7) % 9) / 100, sms = 0.08;
    return { date, rev_email: r2((c + fl) * k * (1 - sms)), rev_sms: r2((c + fl) * k * sms), rev_campaign: r2(c * k), rev_flow: r2(fl * k),
      orders_email: Math.round((c + fl) * k * (1 - sms) / 71), orders_sms: Math.round((c + fl) * k * sms / 64),
      received: Math.round((CAMP[i] > 300 ? 21600 : 900) * f), clicked: Math.round((CAMP[i] > 300 ? 190 : 40) * f),
      sms_received: Math.round((CAMP[i] > 1000 ? 4100 : 120) * f), sms_clicked: Math.round((CAMP[i] > 1000 ? 230 : 9) * f),
      gained: Math.round(JOIN[i] * f), lost: Math.round(LEFT[i] * f), sms_gained: Math.round(SJOIN[i] * f), sms_lost: Math.round(SLEFT[i] * f) };
  }) };
}
const SENT = [
  ['c1', 'Early sale is here: second belt half off', '2026-11-01', 'email', 21480, 0.412, 0.0081, 1712, 24, 0.0027, 'Pick two Ridgeline belts and the second one is half off, through Sunday.'],
  ['c2', 'The early sale pair math', '2026-11-02', 'email', 21390, 0.447, 0.0072, 902, 13, 0.0017, 'Black for the course, tan for dinner. Here is what two belts cost this week.'],
  ['c7', 'One for the course, one for dinner', '2026-11-05', 'email', 21455, 0.366, 0.0055, 771, 11, 0.0019, 'Two belts, two jobs. The pair our customers buy most.'],
  ['c3', 'Gift a belt without the waist size', '2026-11-08', 'email', 21620, 0.371, 0.0064, 648, 9, 0.0027, 'Our belts cut to fit at home, so you never have to ask for a size.'],
  ['c8', 'The belt battle is almost over', '2026-11-11', 'email', 21588, 0.224, 0.009, 528, 7, 0.0026, 'Your votes are in. See which color won before the sale ends.'],
  ['c9', 'Friday list: what is coming', '2026-11-13', 'email', 21660, 0.455, 0.0131, 958, 13, 0.0022, 'Holiday plans, new ball markers and a restock date.'],
  ['c4', 'Last weekend of the early sale', '2026-11-14', 'email', 21710, 0.398, 0.0093, 1186, 17, 0.0022, 'Second belt half off ends Sunday night. Here are the colors still in stock.'],
  ['c5', 'Ends tonight: second belt half off', '2026-11-15', 'email', 21744, 0.431, 0.0118, 1094, 15, 0.0023, 'A few hours left on the early sale.'],
  ['c6', 'Ends tonight (text)', '2026-11-15', 'sms', 4088, null, 0.061, 412, 6, 0.0016, 'Northlake: second belt half off ends at midnight. Shop now.'],
  ['c10', 'Ball markers are back', '2026-11-19', 'email', 21802, 0.342, 0.0048, 436, 6, 0.0023, 'The brass set sold out in October. It is back, with a new magnet.'],
  ['c11', 'The gift sale opens Thursday', '2026-11-21', 'email', 21840, 0.468, 0.0102, 702, 10, 0.0027, 'Doors open Thursday at 6pm. Here is the deal, and how to be first in.'],
  ['c12', 'Thursday reminder (text)', '2026-11-21', 'sms', 4124, null, 0.048, 188, 3, 0.0015, 'Northlake: the gift sale opens Thursday 6pm. Reply STOP to opt out.'],
];
/* Every Northlake send goes out at 5pm Central, so "Best times to send" has too few day and time cells for a grid and
   ranks them instead. ?sends=spread in the address spreads the same sends over the day so the weekday by time grid
   can be reviewed in the sample world too. The times are store time (Central, UTC-6) on the SAME day as the normal
   sample, so the dates match; a late evening send is the next day in UTC. The send names never name a date, because
   the sample moves every send so the last one lands two days ago. */
const SPREAD = ['07:00', '10:30', '19:00', '13:00', '08:00', '11:00', '17:30', '20:00', '10:00', '09:00', '18:30', '12:00'];
const utcOf = (d, local) => { const [hh, mm] = local.split(':').map(Number), u = hh + 6; return (u >= 24 ? addDays(d, 1) : d) + 'T' + String(u % 24).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };
const spread = () => { try { return new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('sends') === 'spread'; } catch { return false; } };
function campaigns(act) {
  const f = factor(act), k = shift(), wide = spread();
  return { timezone: 'America/Chicago', campaigns: SENT.map(([id, name, sent, channel, rec, open, click, sales, orders, unsub, preview]) => {
    const d = moved(sent, k), rcp = Math.round(rec * f);
    return { id, message_id: id + 'm', channel, name, subject: name, preview, status: 'Sent', sent: d, /* Klaviyo answers in UTC: 5pm Central is 23:00 UTC */ send_time: (wide ? utcOf(d, SPREAD[SENT.findIndex(x => x[0] === id)]) : d + 'T' + (channel === 'sms' ? '23:05' : '23:00')) + ':00+00:00',
      audiences: { included: channel === 'sms' ? ['list_text'] : ['list_news', 'seg_engaged'], excluded: ['seg_unengaged'] },
      recipients: rcp, delivered: Math.round(rcp * 0.991), open_rate: open, click_rate: click, conversions: Math.round(orders * SCALE * f), conversion_value: r2(sales * SCALE * f),
      conversion_rate: rcp ? Math.round(orders * SCALE * f) / rcp : null, unsubscribe_rate: unsub };
  }).reverse(),
  upcoming: [
    { id: 'u1', channel: 'email', name: 'Holiday gift guide', subject: 'Holiday gift guide', status: 'Scheduled', send_at: addDays(today(), 1) + 'T23:00:00+00:00' },
    { id: 'u2', channel: 'sms', name: 'Gift guide (text)', subject: 'Gift guide (text)', status: 'Scheduled', send_at: addDays(today(), 1) + 'T23:05:00+00:00' },
    { id: 'u3', channel: 'email', name: 'Last day to ship for the holidays', status: 'Draft', send_at: null },
  ],
  results_note: 'conversion_value is revenue attributed to the campaign by Klaviyo (Placed Order), not Triple Whale.' };
}
const FLOWS = [
  ['f2', 'Abandoned cart', 'live', 'Metric', ['email', 'sms'], 1318, 0.468, 0.071, 1722, 25],
  ['f1', 'Welcome series', 'live', 'Added to List', ['email'], 2140, 0.512, 0.062, 1486, 22],
  ['f3', 'Browse abandonment', 'live', 'Metric', ['email'], 2904, 0.391, 0.034, 742, 11],
  ['f4', 'Post purchase: fit check', 'live', 'Metric', ['email'], 1106, 0.584, 0.041, 512, 8],
  ['f5', 'Back in stock', 'live', 'Metric', ['email'], 388, 0.602, 0.118, 446, 7],
  ['f6', 'Win back, 120 days', 'manual', 'Metric', ['email'], 0, null, null, 0, 0],
  ['f7', 'Sunset unengaged', 'draft', 'Segment', ['email'], 0, null, null, 0, 0],
];
const msgsOf = (f, k) => {
  const [id, name, , , channels, rec, open, click, sales, orders] = f;
  if (!rec) return [];
  const parts = channels.includes('sms') ? [0.5, 0.3, 0.2] : [0.6, 0.4];
  return parts.map((p, i) => { const sms = channels.includes('sms') && i === parts.length - 1;
    return { id: id + '_m' + (i + 1), name: name + (sms ? ', text' : ', email ' + (i + 1)), subject: sms ? null : ['You left something behind', 'Still thinking it over?', 'Last call'][i] || null, channel: sms ? 'sms' : 'email',
      recipients: Math.round(rec * 4 * k * p), open_rate: sms ? null : open, click_rate: click, conversions: Math.round(orders * SCALE * k * p), revenue: r2(sales * SCALE * k * p) }; });
};
function flowsReport(act) {
  const k = factor(act);
  return { flows: FLOWS.map(f => { const [id, name, status, trigger, channels, rec, open, click, sales, orders] = f; const r = Math.round(rec * 4 * k);
    return { id, name, status, trigger, channels: rec ? channels : [], recipients: r, delivered: Math.round(r * 0.99), open_rate: open, click_rate: click, conversions: Math.round(orders * SCALE * k),
      revenue: r2(sales * SCALE * k), revenue_per_recipient: r ? r2(sales * SCALE * k / r) : null, conversion_rate: r ? Math.round(orders * SCALE * k) / r : null }; }),
  results_note: 'Klaviyo placed-order attribution, last 90 days. Rates are fractions.' };
}
function flow(act, id) {
  const f = FLOWS.find(x => x[0] === id);
  if (!f) return { error: 'Which flow? Give its id.' };
  return { flow: { id, name: f[1], status: f[2], trigger: f[3] }, messages: msgsOf(f, factor(act)) };
}
function overview(act) {
  const k = factor(act);
  return { lists: 5, segments: 9, flows_total: 7, flows_live: 5,
    biggest_lists: [['Newsletter', 21840], ['Customers', 9216], ['Black Friday early access', 6412], ['Text club', 4124], ['Giveaway entrants', 3980]].map(([name, p]) => ({ name, profiles: Math.round(p * k) })) };
}

/* what=message: the sample world's email, drawn from the send's own subject and preview (a sample page, not a real
   design). A text send answers its text. */
const escS = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function message(id) {
  const row = SENT.find(x => x[0] === id || x[0] + 'm' === id);
  if (!row) return { error: 'That campaign has no message.' };
  const [cid, name, , channel, , , , , , , preview] = row;
  const o = { kind: 'campaign', id: cid + 'm', channel, name, subject: name, preview, from_label: 'Northlake Golf', from_email: 'hello@example.com' };
  if (channel === 'sms') { o.text = preview; return o; }
  const btn = 'display:inline-block;padding:14px 28px;background:#1f3d2b;color:#fff;text-decoration:none;border-radius:4px;font:600 15px Georgia,serif';
  o.html = '<!doctype html><html><head><meta charset="utf-8"><title>' + escS(name) + '</title></head>'
    + '<body style="margin:0;background:#efebe4;font-family:Georgia,serif;color:#1d1d1b">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">'
    + '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff">'
    + '<tr><td style="padding:22px;text-align:center;letter-spacing:.3em;font:700 13px Arial,sans-serif;border-bottom:1px solid #e5e0d8">NORTHLAKE GOLF</td></tr>'
    + '<tr><td style="background:#1f3d2b;height:260px;text-align:center;color:#f4efe6;font:700 34px Georgia,serif;padding:0 40px">' + escS(name) + '</td></tr>'
    + '<tr><td style="padding:32px 40px 8px;font-size:17px;line-height:1.55">' + escS(preview) + '</td></tr>'
    + '<tr><td style="padding:16px 40px 36px;text-align:center"><a href="https://example.com" style="' + btn + '">Shop the belts</a></td></tr>'
    + '<tr><td style="padding:18px 40px;background:#f7f4ef;font:12px Arial,sans-serif;color:#6b665e;text-align:center">Sample email for the sample brand. Unsubscribe</td></tr>'
    + '</table></td></tr></table></body></html>';
  return o;
}

/** The answer for one path, as the worker would give it (a Klaviyo "no key" is HTTP 200 with { error }). */
export function sampleGet(path) {
  const [p, qs] = String(path).split('?');
  const q = new URLSearchParams(qs || '');
  const act = q.get('act') || NL;
  if (p === '/api/hub/email') {
    const to = q.get('to') || addDays(today(), -1), from = q.get('from') || addDays(to, -6);
    return { cmp: q.get('cmp') || 'prev', window: { from, to }, brands: [hubRow(act, from, to)] };
  }
  if (p === '/api/klaviyo') {
    if (act === NO_KEY) return { ...NOT_CONNECTED };
    const what = q.get('what') || 'overview';
    if (what === 'daily') return daily(act);
    if (what === 'campaigns') return campaigns(act);
    if (what === 'flows_report') { const r = flowsReport(act); return q.get('from') && q.get('to') ? { ...r, from: q.get('from'), to: q.get('to'), results_note: 'Klaviyo placed-order attribution, ' + q.get('from') + ' to ' + q.get('to') + '. Rates are fractions.' } : r; }
    if (what === 'audiences') return { lists: [{ id: 'list_news', name: 'Newsletter' }, { id: 'list_text', name: 'Text subscribers' }], segments: [{ id: 'seg_engaged', name: 'Engaged 90 days' }, { id: 'seg_unengaged', name: 'Unengaged' }] };
    if (what === 'flow') return flow(act, q.get('id'));
    if (what === 'message') return message(q.get('id'));
    return overview(act);
  }
  throw new Error('No sample answer for ' + p);
}
