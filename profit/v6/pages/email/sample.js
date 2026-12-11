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
      opened: Math.round((CAMP[i] > 300 ? 8640 : 410) * f * (0.92 + ((i * 5) % 7) / 50)), bounced: Math.round((CAMP[i] > 300 ? 21600 : 900) * f * (0.0024 + ((i * 3) % 5) / 1000)),
      spam: Math.round((CAMP[i] > 300 ? 21600 : 900) * f * (i % 6 === 2 ? 0.00031 : 0.00008)), unsub: Math.round((CAMP[i] > 300 ? 21600 : 900) * f * (0.0019 + ((i * 7) % 5) / 2500)),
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
/* Older sends (Themes, Health and Tests need a fuller 90 days): the same Northlake store from late
   summer into fall, a mix of offers and angles. They go out at different times of day, so send timing has more than one
   hour to compare. [id, subject, day, channel, recipients, open, click, sales, orders, unsub, preview, store time] */
const OLDER = [
  ['o1', 'Labor Day: 20% off every belt', '2026-08-29', 'email', 20210, 0.402, 0.0088, 1302, 18, 0.0024, 'Three days only. Every belt and ball marker, 20% off.', '09:00'],
  ['o2', 'Last day: 20% off ends tonight', '2026-08-31', 'email', 20240, 0.428, 0.0101, 1180, 16, 0.0021, 'The Labor Day sale ends at midnight.', '17:00'],
  ['o3', 'How to measure a belt without a tape', '2026-09-03', 'email', 20300, 0.381, 0.0049, 212, 3, 0.0019, 'A two minute trick with a belt you already own.', '12:00'],
  ['o4', 'Meet the Ridgeline in Slate', '2026-09-06', 'email', 20330, 0.359, 0.0061, 488, 7, 0.0022, 'A new gray for fall, cut from the same leather.', '10:00'],
  ['o5', 'What 2,000 golfers say about our belts', '2026-09-10', 'email', 20390, 0.372, 0.0067, 534, 8, 0.0018, 'Real reviews, the good and the picky.', '19:00'],
  ['o6', 'Free ball marker with any belt', '2026-09-13', 'email', 20420, 0.415, 0.0094, 1012, 14, 0.0025, 'This weekend only, a brass marker comes in the box.', '09:00'],
  ['o7', 'Free marker with any belt (text)', '2026-09-13', 'sms', 3720, null, 0.052, 266, 4, 0.0019, 'Northlake: free brass ball marker with any belt this weekend.', '12:00'],
  ['o8', 'The belt and marker bundle', '2026-09-17', 'email', 20480, 0.364, 0.0071, 702, 10, 0.0023, 'One belt, one marker, one price. Save on the pair.', '17:00'],
  ['o9', 'Back in stock: Ridgeline Tan', '2026-09-20', 'email', 20510, 0.447, 0.0112, 846, 12, 0.0017, 'The tan sold out in August. It is back in every size.', '10:00'],
  ['o10', 'Why our buckles do not scratch', '2026-09-24', 'email', 20540, 0.331, 0.0042, 164, 2, 0.0026, 'Brushed brass, rounded edges, and a reason for both.', '19:00'],
  ['o11', 'Save $10 on two belts', '2026-09-27', 'email', 20580, 0.396, 0.0083, 864, 12, 0.0022, 'Pick any two and take $10 off at checkout.', '09:00'],
  ['o12', 'Fall colors are here', '2026-10-01', 'email', 20610, 0.352, 0.0058, 462, 6, 0.0021, 'Three new colors for cooler rounds.', '12:00'],
  ['o13', 'Buy one belt, get a second half off', '2026-10-04', 'email', 20640, 0.421, 0.0091, 1124, 16, 0.0024, 'Our first pair deal of the fall.', '17:00'],
  ['o14', 'Pair deal ends tonight (text)', '2026-10-05', 'sms', 3790, null, 0.061, 318, 5, 0.0021, 'Northlake: second belt half off ends at midnight.', '18:00'],
  ['o15', 'Our best sellers this month', '2026-10-08', 'email', 20700, 0.367, 0.0066, 512, 7, 0.0019, 'The four belts most golfers bought in September.', '10:00'],
  ['o16', 'Early access: holiday colors', '2026-10-11', 'email', 20730, 0.458, 0.0109, 690, 10, 0.0016, 'Subscribers see the winter colors two days before anyone else.', '09:00'],
  ['o17', 'Free shipping on every order this week', '2026-10-15', 'email', 20760, 0.374, 0.0069, 588, 8, 0.0023, 'No minimum. Ends Sunday.', '12:00'],
  ['o18', 'The fit guide: belt sizes explained', '2026-10-18', 'email', 20790, 0.341, 0.0047, 198, 3, 0.0024, 'Pant size, belt size, and why they are not the same.', '19:00'],
  ['o19', '15% off for the first cold weekend', '2026-10-22', 'email', 20820, 0.389, 0.0078, 794, 11, 0.0022, 'Fifteen percent off belts and markers through Sunday.', '17:00'],
  ['o20', 'Gift sets for golfers who have everything', '2026-10-25', 'email', 20860, 0.401, 0.0086, 742, 10, 0.0025, 'Belt, marker and a gift box, ready to wrap.', '10:00'],
  ['o21', 'New: the waxed canvas belt', '2026-10-28', 'email', 20890, 0.433, 0.0097, 902, 13, 0.0018, 'Lighter, tougher, made for wet rounds.', '12:00'],
  ['o22', 'Free gift with every order this weekend', '2026-10-30', 'email', 20920, 0.411, 0.0089, 958, 13, 0.0026, 'A Northlake tee pouch with any order, while they last.', '17:00'],
];
/* Bounces and spam complaints per send, the same each time: most sends are clean, a few are not (Health's tables) */
const hashOf = id => [...String(id)].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 9973, 7);
const bounceOf = id => [0.0021, 0.0034, 0.0048, 0.0062, 0.0089, 0.0131][hashOf(id) % 6];
const spamOf = id => [0.00006, 0.00009, 0.00012, 0.00018, 0.00031, 0.00064][hashOf(id + 's') % 6];
/* The newest Northlake sends all go out at 5pm Central, so "Best times to send" has too few day and time cells for a grid and
   ranks them instead. ?sends=spread in the address spreads the same sends over the day so the weekday by time grid
   can be reviewed in the sample world too. The times are store time (Central, UTC-6) on the SAME day as the normal
   sample, so the dates match; a late evening send is the next day in UTC. The send names never name a date, because
   the sample moves every send so the last one lands two days ago. */
const SPREAD = ['07:00', '10:30', '19:00', '13:00', '08:00', '11:00', '17:30', '20:00', '10:00', '09:00', '18:30', '12:00'];
const utcOf = (d, local) => { const [hh, mm] = local.split(':').map(Number), u = hh + 6; return (u >= 24 ? addDays(d, 1) : d) + 'T' + String(u % 24).padStart(2, '0') + ':' + String(mm).padStart(2, '0'); };
const spread = () => { try { return new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('sends') === 'spread'; } catch { return false; } };
/* two older sends went out in each person's own time zone (Klaviyo send_strategy is_local) */
const LOCAL = new Set(['o4', 'o10']);
function campaigns(act) {
  const f = factor(act), k = shift(), wide = spread();
  return { timezone: 'America/Chicago', campaigns: [...OLDER, ...SENT].map(([id, name, sent, channel, rec, open, click, sales, orders, unsub, preview, at]) => {
    const d = moved(sent, k), rcp = Math.round(rec * f);
    return { id, message_id: id + 'm', channel, name, subject: name, preview, status: 'Sent', sent: d, /* Klaviyo answers in UTC: 5pm Central is 23:00 UTC */ send_time: (at ? utcOf(d, at) : wide ? utcOf(d, SPREAD[SENT.findIndex(x => x[0] === id)]) : d + 'T' + (channel === 'sms' ? '23:05' : '23:00')) + ':00+00:00',
      audiences: { included: channel === 'sms' ? ['list_text'] : ['list_news', 'seg_engaged'], excluded: ['seg_unengaged'] },
      recipients: rcp, delivered: Math.round(rcp * 0.991), open_rate: open, click_rate: click, conversions: Math.round(orders * SCALE * f), conversion_value: r2(sales * SCALE * f),
      conversion_rate: rcp ? Math.round(orders * SCALE * f) / rcp : null, unsubscribe_rate: unsub, ...(LOCAL.has(id) ? { is_local: true, send_method: 'static' } : {}), ...(channel === 'sms' ? {} : { bounce_rate: bounceOf(id), spam_complaint_rate: spamOf(id) }) };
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
    const unsub = rec ? [0.0031, 0.0042, 0.0058, 0.0024, 0.0019][FLOWS.indexOf(f) % 5] : null, bounce = rec ? [0.0038, 0.0121, 0.0044, 0.0029, 0.0035][FLOWS.indexOf(f) % 5] : null;
    return { id, name, status, trigger, channels: rec ? channels : [], recipients: r, delivered: Math.round(r * 0.99), open_rate: open, click_rate: click, conversions: Math.round(orders * SCALE * k),
      revenue: r2(sales * SCALE * k), revenue_per_recipient: r ? r2(sales * SCALE * k / r) : null, conversion_rate: r ? Math.round(orders * SCALE * k) / r : null,
      unsubscribe_rate: unsub, bounce_rate: bounce, spam_rate: rec ? (id === 'f3' ? 0.00072 : 0.00011) : null,
      messages: msgsOf(f, k).map(m => ({ ...m, delivered: Math.round(m.recipients * 0.99), unsubscribe_rate: m.channel === 'sms' ? 0.0088 : unsub, bounce_rate: m.channel === 'sms' ? null : bounce })) }; }),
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

/* what=campaign_tests (Email / SMS > Tests, the worker's shape in account-health klaviyo.js): four Northlake tests, two
   clear winners, one too small to call, one too close to call. Each version's numbers follow its campaign's own sample
   results, scaled to the brand's size. */
/* [campaign id, [[name, share of the send, open, click, orders, sales]]] */
const TESTS = [
  ['c1', [['Subject A: Second belt half off', 0.5, 0.428, 0.0092, 64, 4620], ['Subject B: Early sale is here', 0.5, 0.396, 0.0070, 44, 3084]]],
  ['o13', [['Photo of the pair', 0.5, 0.418, 0.0101, 41, 3018], ['Photo of one belt', 0.5, 0.424, 0.0081, 31, 2040]]],
  ['o5', [['Version A: Reviews up top', 0.5, 0.375, 0.0069, 19, 1236], ['Version B: Quote in the subject', 0.5, 0.369, 0.0065, 17, 1167]]],
  ['c11', [['Send at 6pm', 0.04, 0.471, 0.0110, 2, 138], ['Send at 9am', 0.04, 0.455, 0.0094, 1, 61]]],
];
const SIZE = { c1: 21480, o13: 20640, o5: 20390, c11: 21840 };

function sampleTests(act, f = 1) {
  return { tests: TESTS.map(([id, vs]) => ({ campaign_id: id, variants: vs.map(([name, share, open, click, orders, sales], i) => {
    const rec = Math.round(SIZE[id] * share * f);
    return { id: id + '_v' + (i + 1), name, recipients: rec, delivered: Math.round(rec * 0.991), open_rate: open, click_rate: click,
      conversions: Math.max(0, Math.round(orders * f)), conversion_value: r2(sales * f), conversion_rate: rec ? Math.round(orders * f) / rec : null, unsubscribe_rate: 0.0021 };
  }) })),
  results_note: 'A/B test results per version, Klaviyo placed order credit, last 90 days. Rates are fractions.' };
}

/* what=list_growth (Email / SMS > List growth, account-health klaviyo.js listGrowthRead): the daily joins above, split by
   how people joined, and four sign-up forms over the last 60 days */
function listGrowth(act) {
  const f = factor(act), to = today(), from = addDays(to, -89), ffrom = addDays(to, -59);
  const ds = dates(from, to), fds = dates(ffrom, to);
  const split = (arr, parts) => parts.map(([how, w]) => ({ how, days: ds.map(d => Math.round(arr[idx(d)] * f * w)) }));
  const form = (i, d) => { const n = JOIN[idx(d)] * f; return [Math.round(n * [9, 14, 30, 0][i]), Math.round(n * [0.52, 0.31, 0.08, 0][i])]; };
  const forms = [['f_pop', 'Welcome popup, 10% off', 'live', true], ['f_spin', 'Holiday spin to win', 'live', false], ['f_foot', 'Footer sign-up', 'live', false], ['f_old', 'Summer giveaway', 'draft', false]]
    .map(([id, name, status, ab], i) => ({ id, name, status, ab_test: ab, created: '2026-03-02', views: i === 3 ? null : fds.map(d => form(i, d)[0]), submits: i === 3 ? null : fds.map(d => form(i, d)[1]) }));
  return { timezone: 'America/Chicago', from, to, dates: ds, form_from: ffrom, form_dates: fds, forms, forms_error: null,
    metrics_used: { gained: 'Subscribed to Email Marketing', sms_gained: 'Subscribed to SMS Marketing' }, metrics_missing: [],
    sources: { email: split(JOIN, [['Klaviyo Form', 0.62], ['Shopify Checkout', 0.24], ['API', 0.09], ['Import', 0.05]]), sms: split(SJOIN, [['Klaviyo Form', 0.7], ['Text keyword', 0.3]]) } };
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
    if (what === 'list_growth') return listGrowth(act);
    if (what === 'campaigns') return campaigns(act);
    if (what === 'flows_report') { const r = flowsReport(act); return q.get('from') && q.get('to') ? { ...r, from: q.get('from'), to: q.get('to'), results_note: 'Klaviyo placed-order attribution, ' + q.get('from') + ' to ' + q.get('to') + '. Rates are fractions.' } : r; }
    if (what === 'audiences') return { lists: [{ id: 'list_news', name: 'Newsletter' }, { id: 'list_text', name: 'Text subscribers' }], segments: [{ id: 'seg_engaged', name: 'Engaged 90 days' }, { id: 'seg_unengaged', name: 'Unengaged' }] };
    if (what === 'flow') return flow(act, q.get('id'));
    if (what === 'message') return message(q.get('id'));
    if (what === 'campaign_tests') return sampleTests(act, factor(act));
    return overview(act);
  }
  throw new Error('No sample answer for ' + p);
}
