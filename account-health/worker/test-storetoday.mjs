/* The store today against a normal day by this hour (walk step 5, 2026-12-18): orders by hour from the order webhooks
   (brand time zone; test, cancelled, $0, not online store and unpaid left out; no rows = not read), the normal-by-now
   math, Google Analytics hour rows, the answer's shape, the 10 minute cache and the check-in's site rows.
   node test-storetoday.mjs */
import { ordersByHour, ordersNormal, isPaidWebOrder, localParts } from '../../profit/worker/src/hourorders.js';
import { byNowOf, gaNormal, gaToday, todayAnswer, storeToday, TODAY_TTL } from './src/storetoday.js';
import { hourRowsFrom } from './src/google.js';
import { siteOf } from './src/buyingcheckin.js';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a));

const TZ = 'America/Chicago';
const o = (iso, x = {}) => ({ created_at: iso, test: 0, cancelled_at: null, total: 40, financial_status: 'paid', source_name: 'web', ...x });

/* 1. orders by hour, in the brand's zone */
{
  const rows = [
    o('2026-12-17T09:15:00-06:00'),                       // 9am Central
    o('2026-12-17T10:05:00-05:00'),                       // 9:05am Central, sent with an Eastern offset
    o('2026-12-17T15:30:00Z'),                            // 9:30am Central
    o('2026-12-17T09:40:00-06:00', { test: 1 }),          // test
    o('2026-12-17T09:41:00-06:00', { cancelled_at: '2026-12-17T10:00:00Z' }),
    o('2026-12-17T09:42:00-06:00', { total: 0 }),         // creator sample
    o('2026-12-17T09:43:00-06:00', { source_name: 'pos' }),
    o('2026-12-17T09:44:00-06:00', { financial_status: 'pending' }),
    o('2026-12-18T05:30:00Z'),                            // 11:30pm Central on the 17th
    o('2026-12-17T05:30:00Z'),                            // 11:30pm Central on the 16th
  ];
  const h = ordersByHour(rows, '2026-12-17', TZ);
  ok(h[9] === 3, '9am Central has the three paid web orders, whatever offset they came with: ' + h[9]);
  ok(h[23] === 1, '11:30pm Central lands on the 17th: ' + h[23]);
  ok(h.reduce((a, b) => a + b, 0) === 4, 'test, cancelled, $0, pos and pending are left out');
  ok(ordersByHour(rows, '2026-12-16', TZ)[23] === 1, 'the 16th keeps its own late order');
  eq(localParts(Date.parse('2026-12-17T15:30:00Z'), 'America/Los_Angeles'), { date: '2026-12-17', hour: 7 }, 'a Pacific brand reads its own hour');
  ok(ordersByHour([], '2026-12-17', TZ) === null, 'no webhook rows = not read (null), never 0');
  const quiet = ordersByHour([o('2026-12-16T12:00:00-06:00')], '2026-12-17', TZ);
  ok(Array.isArray(quiet) && quiet.every(v => v === 0), 'rows yesterday, none today = a quiet 0, read');
  ok(isPaidWebOrder(o('x', { financial_status: 'PARTIALLY_REFUNDED' })), 'payment states read in any case');
  ok(isPaidWebOrder({ ...o('x'), created_ms: Date.parse('2026-12-17T15:00:00Z'), created_at: 'bad' }), 'created_ms is enough');
}

/* 2. the normal hour: 28 days, only days the webhooks covered, 7 days at least */
{
  const rows = [];
  for (let i = 1; i <= 10; i++) {
    const day = new Date(Date.UTC(2026, 11, 17 - i, 16, 0)).toISOString();     // 10am Central each day
    rows.push(o(day), o(day));
    if (i % 2) rows.push(o(new Date(Date.UTC(2026, 11, 17 - i, 20, 0)).toISOString()));   // 2pm on odd days
  }
  const N = ordersNormal(rows, '2026-12-17', TZ);
  ok(N && N.days === 10, '10 covered days: ' + (N && N.days));
  ok(N.hours[10] === 2 && N.hours[14] === 0.5, 'averages per hour: ' + N.hours[10] + ' ' + N.hours[14]);
  ok(ordersNormal(rows.slice(0, 12), '2026-12-17', TZ) === null, 'under 7 days = no normal');
  ok(ordersNormal([...rows, o('2026-12-17T10:00:00-06:00')], '2026-12-17', TZ).hours[10] === 2, 'today never counts in its own normal');
}

/* 3. normal by now */
{
  const avg = Array(24).fill(0); avg[9] = 10; avg[10] = 20; avg[11] = 40;
  ok(byNowOf(avg, 10.5) === 20, 'every hour before plus half of this one: ' + byNowOf(avg, 10.5));
  ok(byNowOf(avg, 0) === 0, 'midnight = nothing');
  ok(byNowOf(avg, 24) === 70, 'end of day = the whole day');
  ok(byNowOf(null, 5) === null, 'no normal = null');
}

/* 4. Google Analytics hour rows */
const gaRow = (dh, s, a, c, p) => ({ dimensionValues: [{ value: dh }], metricValues: [s, a, c, p].map(v => ({ value: String(v) })) });
const vRow = (dh, ev, s) => ({ dimensionValues: [{ value: dh }, { value: ev }], metricValues: [{ value: String(s) }] });
{
  const rows = hourRowsFrom({ rows: [gaRow('2026121709', 20, 3, 2, 1), gaRow('2026121708', 10, 1, 0, 0)] },
    { rows: [vRow('2026121709', 'add_to_cart', 2), vRow('2026121709', 'begin_checkout', 2)] });
  ok(rows.length === 2 && rows[0].hour === 8 && rows[1].hour === 9, 'sorted by hour, dateHour split');
  ok(rows[1].date === '2026-12-17' && rows[1].sessions === 20 && rows[1].addToCarts === 3 && rows[1].purchases === 1, 'metrics read');
  ok(rows[1].atcSessions === 2 && rows[1].checkoutSessions === 2 && rows[0].atcSessions === 0, 'visits per event');
  ok(hourRowsFrom({ rows: [gaRow('2026121709', 5, 1, 0, 0)] }, null)[0].atcSessions === null, 'no visits read = null, not 0');
}

/* 5. the answer */
const day = (date, h, s, atc, chk) => ({ date, hour: h, sessions: s, addToCarts: atc + 1, atcSessions: atc, checkouts: chk + 1, checkoutSessions: chk, purchases: 0 });
const histRows = [];
for (let i = 1; i <= 28; i++) {
  const dt = new Date(Date.UTC(2026, 11, 18 - i)).toISOString().slice(0, 10);
  for (let h = 0; h < 24; h++) histRows.push(day(dt, h, h >= 8 && h < 20 ? 10 : 2, h >= 8 && h < 20 ? 1 : 0, 0));
}
const todayRows = [day('2026-12-18', 8, 6, 1, 1), day('2026-12-18', 9, 12, 0, 0)];
{
  const A = todayAnswer({ act: 'b', today: '2026-12-18', hourF: 9.5, tz: TZ, ga: { today: { rows: todayRows, visits_ok: true }, normal: { rows: histRows, visits_ok: true } }, orders: null, now: '2026-12-18T15:30:00Z' });
  ok(A.sessions.now === 18, 'sessions so far: ' + A.sessions.now);
  ok(A.sessions.normal_by_now === 2 * 8 + 10 + 5, 'normal by now = 8 night hours of 2, 8am 10, half of 9am: ' + A.sessions.normal_by_now);
  ok(A.sessions.normal_day === 2 * 12 + 10 * 12, 'whole normal day: ' + A.sessions.normal_day);
  ok(A.add_to_carts.now === 1 && A.add_to_carts.normal_by_now === 1.5 && A.atc_basis === 'visits', 'add to carts on visits: ' + JSON.stringify(A.add_to_carts));
  ok(A.share_done === 0.22, 'share of the day done (31 of 144), from the sessions curve: ' + A.share_done);
  ok(A.hour_now === 9 && A.hours.length === 24 && A.hours[9].sessions === 12 && A.hours[10].sessions === null && A.hours[10].normal_sessions === 10, 'hours: today until now, normal for all');
  ok(A.orders.now === null && /Shopify orders did not load/.test(A.note), 'orders not loaded = null and said');
  eq(A.source, { sessions: 'Google Analytics', orders: 'Shopify' }, 'sources named');
  ok(!/\u2014/.test(A.note), 'no em dash in the note');

  const E = todayAnswer({ act: 'b', today: '2026-12-18', hourF: 9.5, tz: TZ, ga: { today: { rows: todayRows, visits_ok: false }, normal: { rows: histRows, visits_ok: true } }, orders: [] });
  ok(E.atc_basis === 'events' && E.add_to_carts.now === 3 && /event counts/.test(E.note), 'no visits today = event counts, said in the note');

  const U = todayAnswer({ act: 'b', today: '2026-12-18', hourF: 9.5, tz: TZ, ga: { today: { error: 'not_linked' }, normal: { error: 'not_linked' } }, orders: [] });
  ok(U.sessions.now === null && U.add_to_carts.now === null && /not connected/.test(U.note), 'no GA property: null with a note');
  ok(U.orders.now === null && /No Shopify order webhooks/.test(U.note), 'no webhook rows = orders not read');
}

/* 6. live: the 10 minute cache, the once-a-day normal read */
{
  const store = new Map(); let gaCalls = 0;
  const d = { getSetting: async (e, k) => store.get(k) ?? null, putSetting: async (e, k, v) => { store.set(k, v); }, localDate: () => '2026-12-18', localHourFrac: () => 9.5,
    addDays: (s, n) => { const x = new Date(s + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); } };
  const ga = async (env, act, from, to) => { gaCalls++; return from === to ? { rows: todayRows, visits_ok: true } : { rows: histRows, visits_ok: true }; };
  const env = { DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }), run: async () => ({}) }) }) } };
  const acct = { act_id: 'brand_x', tz: TZ };
  const A = await storeToday(env, d, acct, { ga });
  ok(gaCalls === 2 && A.sessions.now === 18, 'first read: today + the 28 days');
  const B = await storeToday(env, d, acct, { ga });
  ok(B.cached === true && gaCalls === 2, 'second read inside 10 minutes is the kept answer');
  await storeToday(env, d, acct, { ga, fresh: true });
  ok(gaCalls === 3, 'fresh reads today again, the 28 days stay kept for the day: ' + gaCalls);
  ok(TODAY_TTL === 600000, 'kept 10 minutes');
  ok(A.orders.now === null || Array.isArray(A.hours), 'orders read from D1 (empty here)');
}

/* 7. the check-in's two site rows */
{
  const s = siteOf({ sessions: { now: 182, normal_by_now: 240, normal_day: 400 }, add_to_carts: { now: 6, normal_by_now: 0 }, atc_basis: 'visits', note: 'a \u2014 b', as_of: 'x' });
  ok(s.sessions.vs === 0.76 && s.add_to_carts.vs === null, 'ratio only over a real normal: ' + JSON.stringify(s));
  ok(!/\u2014/.test(s.note), 'note has no em dash');
  ok(siteOf(null) === null && siteOf({ error: 'x' }) === null, 'no read = no rows');
}

console.log(`${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
