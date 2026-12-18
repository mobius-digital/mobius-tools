/* Which MER, both ways (2026-12-18): the shared store reader returns the total (every channel) and the online store
   split for every day, and the check-in names which one it judges. node test-merbasis.mjs */
import { brandSeries, colOf } from './src/morningreport.js';
import { storeOf } from './src/buyingcheckin.js';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const addDays = (s, n) => { const x = new Date(s + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const d = { addDays, spendFor: (piv, dt) => ({ spend: piv.blendedAds ? piv.blendedAds[dt] : null }) };
const a = { act_id: 'b1', name: 'B', tz: 'America/Chicago' };
const days = ['2026-12-15', '2026-12-16'];
const piv = { netSales: {}, totalNetTaxes: {}, blendedAds: {}, totalAmazonSales: {} };
for (const dt of days) { piv.netSales[dt] = 100; piv.totalNetTaxes[dt] = 0; piv.blendedAds[dt] = 50; piv.totalAmazonSales[dt] = 30; }
const done = dt => addDays(dt, 2) + ' 12:00:00';
const rows = days.map(dt => ({ day: dt, web_total_sales: 10, web_taxes: 0, web_at: done(dt) }));
const W = { today: '2026-12-18' };
/* the total (Morning report): whole store + Amazon outside Shopify; online = the split */
{
  const S = brandSeries(a, { piv: { b1: piv }, dec: { b1: {} }, meta: {}, shopToday: {}, shop: { rows: { b1: rows }, tz: { b1: 'America/Chicago' } } }, W, d);
  const c = colOf(S, { from: days[0], to: days[1] }, d);
  ok(c.mer === 2.6, 'total MER counts Amazon outside Shopify: ' + c.mer);
  ok(c.mer_all === 2.6, 'every channel = the total: ' + c.mer_all);
  ok(c.mer_online === 0.2, 'online store only from the split: ' + c.mer_online);
}
/* online store scope (check-in): sales are the split, never Amazon; every channel from all_sales + Amazon */
{
  const pw = JSON.parse(JSON.stringify(piv)); for (const dt of days) pw.netSales[dt] = 10;
  const dec = { scope: 'web', web: { from: days[0], to: days[1] }, all_sales: { [days[0]]: 100, [days[1]]: 100 } };
  const S = brandSeries(a, { piv: { b1: pw }, dec: { b1: dec }, meta: {}, shopToday: {}, shop: { rows: { b1: rows }, tz: {} } }, W, d);
  const c = colOf(S, { from: days[0], to: days[1] }, d);
  ok(c.scope === 'web' && c.mer === 0.2, 'online scope leaves Amazon out: ' + c.mer);
  ok(c.mer_all === 2.6, 'every channel beside it: ' + c.mer_all);
}
/* a day whose split was written before the day ended is not the online store */
{
  const half = rows.map((r, i) => (i ? { ...r, web_at: r.day + ' 10:00:00' } : r));
  const S = brandSeries(a, { piv: { b1: piv }, dec: { b1: {} }, meta: {}, shopToday: {}, shop: { rows: { b1: half }, tz: {} } }, W, d);
  ok(colOf(S, { from: days[0], to: days[1] }, d).mer_online === null, 'half-written split = no online number');
}
/* the strip says which */
{
  const core = (scope, ch) => ({ goal: { floor: 2 }, store: { channels: ch }, extra: {}, stY: { mer: 0.2, scope, mer_all: 2.6, spend: 50, sales: 10 }, st3: { mer: 0.2, scope, mer_all: 2.6 }, st: { mer: 0.2, scope, mer_all: 2.6 } });
  const on = storeOf(core('web', []), '2026-12-17');
  ok(on.basis === 'online' && on.says === 'Counts the online store only' && on.other.y === 2.6, 'online: says so, every channel beside');
  const all = storeOf(core('all', []), '2026-12-17');
  ok(all.basis === 'all' && all.says === 'Counts every channel' && all.other === null, 'no split: every channel');
  const ch = storeOf(core('web', ['amazon']), '2026-12-17');
  ok(ch.basis === 'channels' && /online store and Amazon/.test(ch.says) && ch.online, 'channels: named, online beside');
}
console.log(`test-merbasis: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
