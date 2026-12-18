import { APP_NAME, APP_SENDER_ID } from '../../config.js';
/* Morning report: the sample world (?sample=1). The same shape as GET /api/morning-report, made up brands and people
   only (this repo is public). ?sample=1&at=pm shows the 4pm read, &day=monday or &day=first the other column rules,
   &conn=day1 the second company with only what is connected on day one. */

const rnd = seed => () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
const series = (base, seed, n = 14) => { const r = rnd(seed); return Array.from({ length: n }, () => Math.max(0, +(base * (0.78 + r() * 0.44)).toFixed(2))); };
const iso = (d, k) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
const label = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const md = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

const BRANDS = [
  { act_id: 'brand_northlake_golf', name: 'Northlake Golf', g: 2.5, be: 1.8, m: [3.28, 3.05, 2.91], sp: [1752, 5304, 15880], sales: [5746, 16180, 46210], nc: [61, 170, 488], aov: [58, 57, 61], cpc: [0.92, 0.95, 0.97], cvr: [0.024, 0.023, 0.022], seed: 3 },
  { act_id: 'brand_harbor_and_pine', name: 'Harbor & Pine', g: 2.5, be: 1.5, m: [2.74, 2.61, 2.88], sp: [1985, 6020, 17730], sales: [5442, 15710, 51060], nc: [49, 141, 433], aov: [72, 74, 76], cpc: [1.12, 1.08, 1.05], cvr: [0.019, 0.02, 0.021], seed: 7 },
  { act_id: 'brand_tallgrass_apparel', name: 'Tallgrass Apparel', g: 3.0, be: 2.05, m: [3.59, 3.12, 2.84], sp: [423, 1290, 4210], sales: [1516, 4025, 11960], nc: [14, 38, 113], aov: [66, 64, 62], cpc: [0.81, 0.84, 0.88], cvr: [0.026, 0.024, 0.023], seed: 11 },
  { act_id: 'brand_summit_sticks', name: 'Summit Sticks', g: 2.5, be: 1.6, m: [1.28, 1.71, 2.02], sp: [490, 1510, 5020], sales: [626, 2582, 10140], nc: [5, 22, 81], aov: [98, 104, 111], cpc: [1.02, 0.99, 0.97], cvr: [0.011, 0.016, 0.02], seed: 13 },
  { act_id: 'brand_brightside_patch', name: 'Brightside Patch', g: 2.5, be: 1.4, m: [5.42, 4.38, 4.02], sp: [113, 350, 1190], sales: [611, 1533, 4784], nc: [18, 44, 139], aov: [29, 30, 30], cpc: [0.55, 0.57, 0.6], cvr: [0.041, 0.039, 0.038], web: 0.04, seed: 19, x14: { 4: 7.64, 8: 0 } },
  { act_id: 'brand_copper_kettle_pets', name: 'Copper Kettle Pets', g: 2.5, be: 2.0, m: [0, 0.62, 0.88], sp: [158, 470, 1460], sales: [0, 291, 1285], nc: [0, 4, 17], aov: [null, 73, 76], cpc: [1.3, 1.24, 1.2], cvr: [0, 0.004, 0.006], seed: 23 },
];

const ADS = {
  brand_northlake_golf: [{ name: 'Driver vs driver, video', spend: 388, sales: 9, video: true }, { name: 'Hat bundle, still', spend: 146, sales: 5 }, { name: 'Slow motion swing', spend: 92, sales: 3, video: true }],
  brand_harbor_and_pine: [{ name: 'Leather belt, still', spend: 302, sales: 7 }, { name: 'Creator haul', spend: 210, sales: 4, video: true }, { name: 'Pink belt, still', spend: 120, sales: 3 }],
  brand_tallgrass_apparel: [{ name: 'Burgundy polo', spend: 96, sales: 3 }, { name: 'Mystery box, still', spend: 71, sales: 2 }, { name: 'Racing hat', spend: 40, sales: 1 }],
  brand_summit_sticks: [{ name: 'Stick tape, video', spend: 140, sales: 2, video: true }, { name: 'Gloves, still', spend: 61, sales: 1 }],
  brand_brightside_patch: [{ name: 'Party night, creator', spend: 48, sales: 6, video: true }, { name: 'Morning after, still', spend: 20, sales: 2 }, { name: 'Close up', spend: 14, sales: 1 }],
  brand_copper_kettle_pets: [],
};

const PEOPLE = [
  { name: 'Sam', company: 'mobius', email: 'sam@example.com', lucky_email: null, slack: true },
  { name: 'Priya', company: 'mobius', email: 'priya@example.com', lucky_email: null, slack: true },
  { name: 'Jordan', company: 'mobius', email: 'jordan@example.com', lucky_email: null, slack: true },
  { name: 'Alex', company: 'mobius', email: 'alex@example.com', lucky_email: null, slack: true },
  { name: 'Riley', company: 'lucky', email: 'riley@example.com', lucky_email: 'riley@example.com', slack: false },
  { name: 'Morgan', company: 'lucky', email: 'morgan@example.com', lucky_email: null, slack: false },
  { name: 'Taylor', company: 'both', email: 'taylor@example.com', lucky_email: 'taylor@example.com', slack: true },
];

function cols(today, at, day) {
  const pm = at === 'pm', y = iso(today, -1);
  const c1 = pm ? { key: 'c1', title: 'Today so far', range: 'live, to ' + '4:00pm', from: today, to: today, live: true } : { key: 'c1', title: 'Yesterday', range: label(y), from: y, to: y };
  const end = pm ? today : y;
  if (day === 'monday') return [c1, { key: 'c2', title: 'Last week', range: md(iso(today, -7)) + ' to ' + md(y), from: iso(today, -7), to: y }, { key: 'c3', title: 'December', range: 'Dec 1 to ' + md(end).split(' ')[1], from: '2026-12-01', to: end }];
  if (day === 'first') return [c1, { key: 'c2', title: 'This week', range: md(iso(today, -1)) + ' to ' + md(end), from: iso(today, -1), to: end }, { key: 'c3', title: 'Last month', range: 'November', from: '2026-11-01', to: '2026-11-30' }];
  return [c1, { key: 'c2', title: 'This week', range: 'Dec 7 to ' + md(end).split(' ')[1], from: '2026-12-07', to: end }, { key: 'c3', title: 'December', range: 'Dec 1 to ' + md(end).split(' ')[1], from: '2026-12-01', to: end }];
}

export function sampleReport({ at = 'am', day = 'thu', conn = 'all', states = {} } = {}) {
  const today = day === 'monday' ? '2026-12-07' : day === 'first' ? '2026-12-01' : '2026-12-10';
  const pm = at === 'pm';
  const brands = BRANDS.map(b => {
    const s14 = series(b.m[2] || 1, b.seed); s14[13] = b.m[0];
    /* the chart's extremes on one brand (2026-12-09): a 7.64x day and a day with no sales */
    for (const [i, v] of Object.entries(b.x14 || {})) s14[+i] = v;
    const scale = (arr, i) => (pm && i === 0 && arr[0] != null ? +(arr[0] * 0.6).toFixed(2) : arr[i]);
    const cs = [0, 1, 2].map(i => {
      const spend = pm && i === 0 ? Math.round(b.sp[0] * 0.62) : b.sp[i];
      const sales = pm && i === 0 ? Math.round(b.sales[0] * 0.58) : b.sales[i];
      const nc = scale(b.nc, i);
      const web = b.web == null ? 0.86 : b.web;
      return { sales, spend, mer: spend ? +(sales / spend).toFixed(2) : null, mer_online: spend && web ? +((sales * web) / spend).toFixed(2) : null, orders: b.aov[i] ? Math.round(sales / b.aov[i]) : 0, new_customers: nc,
        cac: nc ? +(spend / nc).toFixed(2) : null, aov: b.aov[i], cpc: b.cpc[i], cvr: b.cvr[i], sessions: b.cvr[i] ? Math.round((sales / (b.aov[i] || 1)) / b.cvr[i]) : 1200,
        budget_pct: pm && i === 0 ? +(0.5 + (b.seed % 5) * 0.06).toFixed(2) : null };
    });
    return { act_id: b.act_id, name: b.name, goal_mer: b.g, break_even: b.be, scope: 'web', cols: cs,
      days14: s14.map((m, i) => ({ date: iso(today, -14 + i), mer: m, spend: Math.round(b.sp[2] / 9), sales: Math.round((b.sp[2] / 9) * m) })),
      top_ads: (ADS[b.act_id] || []).map((a, i) => ({ ad_id: b.act_id + '_ad' + i, thumb: null, video: !!a.video, ...a, cps: +(a.spend / a.sales).toFixed(2) })),
      launches_today: b.act_id === 'brand_harbor_and_pine' ? [{ id: 'card_431', title: 'Holiday gift statics', ads: 8, state: 'Ready' }] : b.act_id === 'brand_northlake_golf' ? [{ id: 'card_448', title: 'Gift guide statics', ads: 6, state: 'Ready' }] : [],
      asks_open: b.act_id === 'brand_harbor_and_pine' ? [{ text: 'Can we push the leather belts this week?', who: 'Client', channel: '#harbor-pine', hours: 6 }] : b.act_id === 'brand_tallgrass_apparel' ? [{ text: 'When do the mystery box ads go up?', who: 'Client', channel: '#tallgrass', hours: 31 }] : [] };
  });
  const link = slug => `https://example.com/profit/v6/#/brand/${slug}/home`;
  const flags = [
    { company: 'mobius', act_id: 'brand_summit_sticks', brand: 'Summit Sticks', type: 'under_break_even', title: 'Under break-even 3 days in a row', facts: 'MER 1.28x, 1.41x, 1.52x, break-even 1.60x', why: 'Likely the site: conversion 1.1% vs 2.0% (30-day). Ads normal. No email in 9 days.' },
    { company: 'mobius', act_id: 'brand_copper_kettle_pets', brand: 'Copper Kettle Pets', type: 'no_web_sales', title: 'No sales on $158 spend', facts: 'Yesterday, ads still spending', why: 'Likely the site: 1,180 visitors, 0 orders. Ads normal.' },
    { company: 'mobius', act_id: 'brand_harbor_and_pine', brand: 'Harbor & Pine', type: 'over_budget', title: 'Spending faster than budget', facts: 'On pace for $2,410 vs $2,000 a day', why: 'Likely the spend jump: $2,190 a day vs $1,640.' },
    { company: 'mobius', act_id: 'brand_harbor_and_pine', brand: 'Harbor & Pine', type: 'ad_rejected', title: '2 ads rejected since Dec 7', facts: '"HP Winter Kit", "HP Gift Set". Fix or appeal them in Ads Manager.', why: 'Likely the gift claim in the copy.' },
    { company: 'mobius', act_id: 'brand_northlake_golf', brand: 'Northlake Golf', type: 'launch_late', title: '4 launches late', facts: '#212 Gift guide statics (due Dec 3); #214 Cold-weather polo (due Dec 5); and 2 more.', why: 'Likely waiting on photos.' },
    { company: 'mobius', act_id: 'brand_tallgrass_apparel', brand: 'Tallgrass Apparel', type: 'launch_late', title: '2 launches late', facts: '#88 Mystery box unboxing (due Dec 6); #90 Holiday hats (due Dec 8).', why: 'Likely waiting on the client.' },
    { company: 'mobius', act_id: 'brand_tallgrass_apparel', brand: 'Tallgrass Apparel', type: 'client_unanswered', title: 'Client message unanswered 31 hours', facts: '#tallgrass, about the mystery box ads', why: null },
    ...(conn === 'day1' ? [] : [
      { company: 'lucky', act_id: null, brand: 'Factory', type: 'factory_quiet', title: 'Golden Leaf quiet for 4 days', facts: 'Last message Dec 6, about polo sample timing', why: null, link: 'https://example.com/factory-desk' },
    ]),
  ].map(f => ({ ...f, id: `${f.type}:${f.act_id || f.brand}:${today}`, ask: null, link: f.link || (f.act_id ? link(f.act_id.replace('brand_', '')) : null), state: states[`${f.type}:${f.act_id || f.brand}:${today}`] || null }));
  const lw = [3602, 9840, 66142], lo = [31, 86, 571], lm = [2.02, 2.31, 2.64];
  const s14 = series(2.3, 29); s14[13] = lm[0];
  const day1 = conn === 'day1';
  const NC = [
    { key: 'amazon', label: 'Amazon', needs: 'Seller Central access. Ad spend and buy box have no feed yet.' },
    ...(day1 ? [{ key: 'tiktok', label: 'TikTok Shop', needs: 'One read-only summary from the books app.' }, { key: 'whatnot', label: 'Whatnot', needs: 'One read-only summary from the shows app (sales, shows, buyers).' },
      { key: 'factories', label: 'Factories', needs: 'Factory threads read from the inbox.' },
      { key: 'customers', label: 'Customers', needs: 'Support inbox, Whatnot messages, returns from the books app.' }, { key: 'social', label: 'Social', needs: 'The social app key here, plus views per post.' },
      { key: 'cash', label: 'Cash', needs: 'One read-only summary from the books app (cash and bills due).' }] : []),
  ];
  const lucky = {
    name: 'Fairway Supply',
    website: { cols: [0, 1, 2].map(i => ({ sales: pm && i === 0 ? 1980 : lw[i], orders: pm && i === 0 ? 17 : lo[i], mer: pm && i === 0 ? 1.88 : lm[i] })), goal_mer: 2.5,
      days14: s14.map((m, i) => ({ date: iso(today, -14 + i), mer: m, spend: 1700, sales: Math.round(1700 * m) })) },
    channels: day1 ? [] : [
      { key: 'tiktok', label: 'TikTok Shop', cols: [0, 1, 2].map(i => ({ sales: [pm ? 98 : 178, 412, 2010][i], orders: [pm ? 2 : 3, 7, 31][i] })), unit: 'orders', top: [['Classic wedge, 56 degree', 2, 118], ['Tour towel', 1, 60]] },
      { key: 'whatnot', label: 'Whatnot', cols: [0, 1, 2].map(i => ({ sales: [pm ? 0 : 234, 1980, 11250][i], orders: [pm ? 0 : 1, 2, 9][i], buyers: [pm ? 0 : 9, 61, 344][i] })), unit: 'shows', top: [['Mystery wedge pull', 6, 138], ['Mallet putter', 1, 96]] },
    ],
    ads: { spend: 1786, sales: 11, top: [{ ad_id: 'l1', name: 'Three wedges, still', spend: 412, sales: 4, cps: 103, video: false, thumb: null }, { ad_id: 'l2', name: 'Creator, range day', spend: 286, sales: 3, cps: 95.33, video: true, thumb: null }, { ad_id: 'l3', name: 'Creator, 60 degree chip', spend: 118, sales: 2, cps: 59, video: true, thumb: null }] },
    creators: { videos_waiting: 14, oldest_days: 2, payouts_owed: 22.26, payouts_listed: 168.66, posted_week: 11 },
    not_connected: NC,
  };
  return { asOf: new Date(Date.parse(today + (at === 'pm' ? 'T22:04:00Z' : 'T10:52:00Z'))).toISOString(), today, at, kind: day === 'monday' ? 'monday' : day === 'first' ? 'first' : 'day', cols: cols(today, at, day), brands, flags, lucky, people: PEOPLE,
    google: { list: 'ok', lucky: 'ok', client_id: null } };
}

/* sample writes: answer as the worker would, and keep the state in this tab */
const STATES = {};
export function sampleWrite(name, body) {
  const cw = sampleClientWrite(name, body);
  if (cw) return cw;
  const id = body && body.flag_id;
  if (name === 'morning.mine') STATES[id] = { kind: 'mine', at: new Date().toISOString() };
  else if (name === 'morning.handoff') { const p = PEOPLE.find(x => x.name === body.person) || {}; const lucky = /^(stock_out|factory_quiet|buy_box|bad_review|post_missed|refunds_jump|cash_floor)/.test(id); STATES[id] = { kind: 'handoff', person: body.person, due: body.due, via: lucky ? (p.lucky_email ? 'google' : 'message') : 'slack', status: 'open', at: new Date().toISOString() }; }
  else if (name === 'morning.done') STATES[id] = { ...(STATES[id] || {}), status: 'done' };
  else if (name === 'morning.undo') delete STATES[id];
  else return Promise.resolve({ ok: true });
  return Promise.resolve({ ok: true, state: STATES[id] || null });
}
export const sampleStates = () => STATES;

/* The client dailies (2026-12-09, round 2 that night): yesterday's dailies, the same shape as GET
   /api/morning-report/clients. Each carries `message` and `thread`, the Slack payloads exactly as account-health
   clientpost.js dailyCard and threadCard build them (header, the Sales = ... line, one block per section with its bar
   from THAT section's MER: green at or over goal, yellow between break-even and goal, red under break-even; Yesterday's
   changes in gray). The note is never in the daily. Made up brands only. Meadow Socks has a daily and no brand card on
   purpose. */
const $ = v => '$' + Math.round(v).toLocaleString('en-US');
const longDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });
const shortDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const monName = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
const EN = ' ' + String.fromCharCode(0x2013) + ' ';   // the range dash Cole asked for, never an em dash
const range = (a, b) => (a === b ? shortDay(b) : monName(a) === monName(b) ? monName(a) + ' ' + +a.slice(8) + EN + +b.slice(8) : monName(a) + ' ' + +a.slice(8) + EN + monName(b) + ' ' + +b.slice(8));
const X = v => v.toFixed(2) + 'x';
const COLOR = { good: '#2EB67D', warn: '#ECB22E', bad: '#E01E5A' };
const tone = (mer, goal, be) => (!goal || !mer ? null : mer >= goal * 0.995 ? 'good' : be && mer < be ? 'bad' : 'warn');
const fld = (k, v, small) => ({ type: 'mrkdwn', text: k + '\n*' + v + '*' + (small ? '   _' + small + '_' : '') });
function sampleCard({ name, date, day, week, month, extra = [], goal = 2.5, be = 1.8, changes = [], act, wkFrom }) {
  const sec = (label, when, o, key, plan, showGoal) => {
    const mer = o.p > 0 ? o.s / o.p : null;
    return { tone: tone(mer, goal, be), blocks: [
      { type: 'section', text: { type: 'mrkdwn', text: '*' + label + '*' } },
      { type: 'context', elements: [{ type: 'mrkdwn', text: when }] },
      { type: 'section', fields: [fld('Sales', $(o.s), plan ? 'plan ' + $(plan) : ''), fld('Ad spend', $(o.p)), fld('MER', mer ? X(mer) : '-', showGoal && goal ? 'goal ' + X(goal) : ''),
        ...extra.map(x => fld(x.label, $(x[key])))] }] };
  };
  const secs = [sec('Yesterday', shortDay(date), day, 'day', day.plan, true), sec('Week to date', range(wkFrom, date), week, 'week'),
    sec(new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }) + ' so far', range(date.slice(0, 8) + '01', date), month, 'month', month.plan)];
  const ctx = ['Sales = every channel, split in the thread', goal ? 'goal ' + X(goal) + ' MER' + (be ? ', break-even ' + X(be) : '') : ''].filter(Boolean).join(' · ');
  const title = name + ' · ' + longDay(date);
  const head = [{ type: 'header', text: { type: 'plain_text', text: title } }, { type: 'context', elements: [{ type: 'mrkdwn', text: ctx }] }, { type: 'divider' }];
  const chg = changes.length ? { color: '#9a9a9a', blocks: [
    { type: 'section', text: { type: 'mrkdwn', text: "*Yesterday's changes*\n" + changes.map(l => '• ' + l).join('\n') } },
    { type: 'actions', elements: [{ type: 'button', action_id: 'noop_open', text: { type: 'plain_text', text: 'See every change in ' + APP_NAME }, url: '#/agency/all/morning/index?updates=' + act }] }] } : null;
  const text = title + '. Sales ' + $(day.s) + ', MER ' + X(day.s / day.p) + '.';
  const message = goal ? { text, blocks: head, attachments: [...secs.map(s => ({ color: COLOR[s.tone], blocks: s.blocks })), ...(chg ? [chg] : [])] }
    : { text, blocks: [...head, ...secs.flatMap((s, i) => [...(i ? [{ type: 'divider' }] : []), ...s.blocks])], attachments: chg ? [chg] : [] };
  /* the plain words of the same card (the Fix the daily box), as clientpost.js cardText */
  const plain = [`*${title}*`, `_${ctx}_`, ...secs.flatMap(s => [s.blocks[0].text.text, '_' + s.blocks[1].elements[0].text + '_', ...s.blocks[2].fields.map(f => f.text.replace('\n', ': '))]),
    ...(chg ? [chg.blocks[0].text.text] : [])].join('\n');
  return { message, plain, tone: secs[0].tone };
}
const PCOL = { Meta: '#0866FF', Google: '#34A853', Amazon: '#FF9900', TikTok: '#111111' };
function sampleThread(date, rows, sales) {
  const cents = n => '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return { text: 'Sales and ad spend by channel', blocks: [{ type: 'header', text: { type: 'plain_text', text: 'Sales and ad spend by channel' } },
    { type: 'context', elements: [{ type: 'mrkdwn', text: 'Yesterday, ' + shortDay(date) + ' · Spend: each platform · Attributed: Triple Whale, last click' }] }],
  attachments: [...(sales ? [{ color: '#9a9a9a', blocks: [{ type: 'section', text: { type: 'mrkdwn', text: '*Sales by channel*   ' + $(sales) + ' in all' } },
    { type: 'section', fields: [fld('Online store', $(Math.round(sales * 0.86))), fld('Amazon', $(sales - Math.round(sales * 0.86)))] }] }] : []), ...rows.map(([n, sp, rev, ord]) => ({ color: PCOL[n] || '#9a9a9a', blocks: [{ type: 'section', text: { type: 'mrkdwn', text: '*' + n + '*' } },
    { type: 'section', fields: [fld('Ad spend', $(sp)), fld('Attributed sales', $(rev)), fld('Attributed orders', String(ord)), fld('Cost per order', ord ? cents(sp / ord) : 'no orders')] }] }))] };
}
const CLIENTS = {};
const OPTIONS = ['amazon', 'tiktok_shop', 'whatnot', 'pos', 'draft'];
/* green (Northlake), yellow yesterday (Harbor & Pine), red yesterday with a yellow week and month (Meadow Socks), fixed by hand
   in a red bar (Summit Sticks), sent with its note (Tallgrass) */
const BASE_DAILIES = [
  { act_id: 'brand_northlake_golf', name: 'Northlake Golf', status: 'draft', d: { day: { s: 5746, p: 1752, plan: 4100 }, week: { s: 16180, p: 5304 }, month: { s: 46210, p: 15880, plan: 41000 },
    changes: ['Budgets: 2 raised, 1 cut. Wedge campaign $1,750 to $2,100 a day.', 'Ads: 3 new loaded, 2 turned on, 1 turned off.'] },
    th: [['Meta', 1402, 3980, 61], ['Google', 350, 1210, 18]] },
  { act_id: 'brand_harbor_and_pine', name: 'Harbor & Pine', status: 'draft', d: { day: { s: 4442, p: 1985, plan: 3800 }, week: { s: 13710, p: 6020 }, month: { s: 51060, p: 17730, plan: 48000 },
    extra: [{ label: 'Amazon', day: 612, week: 1840, month: 4100 }], changes: ['Ads: 4 new loaded.', 'Budgets: no changes.'] }, note: 'Gift guide ads go live tonight.',
    th: [['Meta', 1585, 3120, 44], ['Google', 260, 690, 9], ['Amazon', 140, 612, 11]], channels: { saved: ['amazon'], seen: ['web', 'amazon', 'pos'] } },
  { act_id: 'brand_tallgrass_apparel', name: 'Tallgrass Apparel', status: 'sent', sent: true, d: { day: { s: 1516, p: 423, plan: 1400 }, week: { s: 4025, p: 1290 }, month: { s: 11960, p: 4210, plan: 12500 }, goal: 3.0, be: 2.05 },
    th: [['Meta', 423, 1290, 21]], note_sent: { text: 'Mystery box ads go up Thursday.' } },
  { act_id: 'brand_summit_sticks', name: 'Summit Sticks', status: 'draft', edited: true, d: { day: { s: 626, p: 490, plan: 1600 }, week: { s: 2582, p: 1510 }, month: { s: 10140, p: 5020, plan: 14000 },
    extra: [{ label: 'TikTok Shop', day: 88, week: 260, month: 1200 }, { label: 'Whatnot', day: 0, week: 120, month: 340 }] },
    th: [['Meta', 410, 520, 7], ['TikTok', 80, 0, 0]], channels: { saved: ['tiktok_shop', 'whatnot'], seen: ['web', 'tiktok_shop', 'whatnot'] } },
  { act_id: 'brand_brightside_patch', name: 'Brightside Patch', status: 'skipped', can_write_daily: true,
    report: { period: 'weekly', start: '2026-12-02', end: '2026-12-08', status: 'draft', read_status: 'points', has_points: true,
      points: { points: [{ line: 'Sales up on the gift bundle after Tuesday email', why: '$4,210 vs $3,380 the week before' }, { line: 'Meta cost per order rose late in the week', why: '$31 vs $24' }], questions: [], proposed: null },
      draft: null, read_text: null, approved_by: null, link: '#/brand/brightside-patch/reports/index' } },
  { act_id: 'brand_meadow_socks', name: 'Meadow Socks', status: 'draft', d: { day: { s: 600, p: 410, plan: 300 }, week: { s: 2310, p: 1190 }, month: { s: 7420, p: 3980, plan: 9000 } }, th: [['Meta', 410, 980, 14]] },
];
export function sampleClients() {
  const today = '2026-12-10';   // the sample report's day (sampleReport), so the daily and the cards name the same yesterday
  const date = iso(today, -1), wkFrom = iso(today, -3);
  const brands = BASE_DAILIES.map(b0 => {
    const { d, sent, th, ...b } = b0, cur = CLIENTS[b.act_id] || {};
    const note = 'note' in cur ? cur.note : b.note || null;
    const card = d ? sampleCard({ name: b.name, date, act: b.act_id, wkFrom, ...d }) : null;
    const built = card ? card.plain : 'No daily today: the weekly report covers this day.';
    const fixed = built.replace('*Yesterday*', '*Yesterday*\nA slow day after the email went out.');
    const text = cur.text != null ? cur.text : b.edited ? fixed : built;
    const edited = cur.edited != null ? cur.edited : !!b.edited;
    /* a fixed daily goes out as the worker's textCard: the title as the header, the words inside yesterday's bar */
    const lines = text.split('\n');
    const message = !card ? null : edited ? { text: lines[0].replace(/\*/g, ''), blocks: [{ type: 'header', text: { type: 'plain_text', text: lines[0].replace(/\*/g, '') } }],
      attachments: [{ color: COLOR[card.tone] || '#9a9a9a', blocks: [{ type: 'section', text: { type: 'mrkdwn', text: lines.slice(1).join('\n') } }] }] } : card.message;
    const o = { date, channel: 'C0SAMPLE', sent_at: sent ? iso(today, 0) + 'T11:02:00Z' : null, link: sent ? 'https://example.slack.com/archives/C000/p000' : null,
      ...b, ...cur, edited, text, tone: card ? card.tone : null, note, message, thread: th ? sampleThread(date, th, d && d.day && d.day.s) : null };
    o.channels = { options: OPTIONS, saved: null, seen: ['web'], ...(b.channels || {}), ...(cur.channels || {}) };
    if (o.status === 'sent' && !o.note_sent && note) o.note_sent = { text: note };
    return o;
  });
  return { date, sender: { who: APP_SENDER_ID, name: APP_NAME, ready: true, note_name: 'Sam Rivera', note_ready: true, change: '#/agency/all/settings/index?s=sending' }, brands, waiting: brands.filter(b => b.status === 'draft').length };
}
/* the daily's writes in the sample world: brief.note keeps the note (its own message, never in the daily), brief.post
   keeps a hand edit, brief.send marks it sent, rules.save the channels */
export function sampleClientWrite(name, body) {
  const act = body && body.act;
  const cur = CLIENTS[act] || (CLIENTS[act] = {});
  if (name === 'brief.note') { cur.note = String(body.text || '').trim() || null; return Promise.resolve({ ok: true }); }
  if (name === 'brief.post') { if (body.reset || !body.text) { delete cur.text; cur.edited = false; } else { cur.text = body.text; cur.edited = true; } return Promise.resolve({ ok: true }); }
  if (name === 'brief.send') { Object.assign(cur, { status: 'sent', sent_at: new Date().toISOString(), link: 'https://example.slack.com/archives/C000/p000' }); return Promise.resolve({ ok: true, channel: 'C0SAMPLE' }); }
  if (name === 'brief.draft') { Object.assign(cur, { status: 'draft', can_write_daily: false }); return Promise.resolve({ ok: true }); }
  if (name === 'read.draft') { cur.report = { ...(BASE_DAILIES.find(x => x.act_id === act) || {}).report, ...(cur.report || {}), read_status: 'drafted', draft: 'Gift bundle sales carried the week after the Tuesday email. We are refreshing the Meta ads that slowed late in the week.' }; return Promise.resolve({ ok: true }); }
  if (name === 'read.approve') { cur.report = { ...(BASE_DAILIES.find(x => x.act_id === act) || {}).report, ...(cur.report || {}), read_status: 'approved', read_text: body.text, status: body.send ? 'sent' : 'draft', sent_at: body.send ? new Date().toISOString() : null }; return Promise.resolve({ ok: true, approved: true }); }
  if (name === 'rules.save') { const ids = (body.rules && body.rules.daily_channels) || []; cur.channels = { saved: ids, seen: ['web', ...ids] }; return Promise.resolve({ ok: true }); }
  return null;
}
