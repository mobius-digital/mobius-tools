/* Sale day: the reads (GET only). Every number comes from the metrics layer (metrics.js), the goal resolver
   (goals.js) and the call engine (calls.js); this file only asks them for the right windows. Nothing is written.
     bundle(ctx, { day, fresh, variant, now })   the sample world (sample.js) when isSample(), else liveBundle
     liveBundle(brand, { day, team, model, fresh, now })
       war        pw GET /api/season/war?act=&live=1   (sale, plan, mode, live.hours, live.day); the same path
                  metrics.todayByHour reads, so the two share one cached answer
       the day    storeMer, storeSales, adSpend, orders, aov, newCustomers, cac, newCustomerMer (pw /api/client and
                  the platforms), dayHours (a day by the hour), creditBySource (pw /api/hub/paid?platform=all)
       the sale   storeMer, storeSales and adSpend by day from the sale's first day to today
       changes    metrics.changes (ah /api/activities), ads: metrics.adsState (pw /api/hub/creative)
       goals      goalFor(brand, 'store_mer'), breakEvenFor(brand, 'store_mer')
       check-in   calls.warRoomCall (ah /api/standing): the team only and today only. A client never reads it. */

import { isSample } from '../../data.js';
import { load, enc } from '../../reads.js';
import { windowFor, localDate } from '../../window.js';
import * as M from '../../metrics.js';
import { goalFor, breakEvenFor } from '../../goals.js';
import { warRoomCall } from '../../calls.js';
import { modelOf } from '../../sources.js';
import { pickDay, dayOf, hasSale, oldestAsOf, checkInToday, topAds } from './model.js';
import { spendFailures } from '../home/homedata.js';
import { sampleBundle } from './sample.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
/** The team sees the check-in row; a client (or See as client) never reads it. */
export const isTeam = s => !!s && s.role !== 'client' && !s.asClient;

/** The page's one read. */
export async function bundle(ctx, { day = null, fresh = false, variant = 'live', now = Date.now() } = {}) {
  const team = isTeam(ctx.session);
  if (isSample()) await wait(60);
  const b = isSample() ? await sampleBundle({ brand: ctx.brand, day, variant, team, now }) : await liveBundle(ctx.brand, { day, team, model: ctx.attribution, fresh, now });
  return withThumbs(b, ctx.brand);
}
/** The top ads' pictures from the ad creative read (GET, the brand named); an ad with none keeps its plain box. */
export async function withThumbs(b, brand) {
  const rows = b && b.ads && Array.isArray(b.ads.rows) ? b.ads.rows : null;
  if (!rows || !rows.length) return b;
  const want = topAds(rows, 5).filter(a => !a.thumb).map(a => String(a.id));
  if (!want.length) return b;
  const cre = await M.adCreatives(want, brand).catch(() => new Map());
  if (!cre.size) return b;
  return { ...b, ads: { ...b.ads, rows: rows.map(a => { const c = cre.get(String(a.id)); return c && c.thumb && !a.thumb ? { ...a, thumb: c.thumb } : a; }) } };
}

/** The sale plan and today's live hours. -> the war answer, or throws */
export async function warFor(brand, { fresh = false } = {}) {
  const r = await load(`/api/season/war?act=${enc(brand.id)}&live=1`, 'profit', { maxAge: 60e3, fresh });
  if (!r.data) throw new Error(r.error ? String(r.error.message || r.error) : 'The sale plan did not answer');
  return { ...r.data, _asOf: r.asOf || null };
}

export async function liveBundle(brand, { day = null, team = false, model, fresh = false, now = Date.now() } = {}) {
  const war = await warFor(brand, { fresh });
  if (!hasSale(war)) return { war, sale: null, today: localDate(brand.tz, now), day: null, none: true };
  const today = localDate(brand.tz, now), sale = war.sale;
  const shown = pickDay(sale, today, day), isToday = shown === today;
  const win = windowFor(brand, isToday ? { preset: 'today' } : { preset: 'custom', from: shown, to: shown }, now);
  const st = dayOf(sale, today).state;
  const saleTo = st === 'before' ? today : today > sale.end ? sale.end : today;
  const saleWin = windowFor(brand, { preset: 'custom', from: st === 'before' ? today : sale.start, to: saleTo }, now);
  const o = { compare: 'none', goal: false, series: false, fresh };
  const m = modelOf(model);
  const [mer, sales, spend, orders, aov, newCustomers, cac, ncMer, saleMer, saleSales, saleSpend, hours, credit, changes, ads, goal, breakEven, call, spendFails] = await Promise.all([
    M.storeMer(brand, win, { ...o, breakdown: false }), M.storeSales(brand, win, { ...o, breakdown: false }), M.adSpend(brand, win, o),
    M.orders(brand, win, { ...o, breakdown: false }), M.aov(brand, win, { ...o, breakdown: false }), M.newCustomers(brand, win, o), M.cac(brand, win, { ...o, breakdown: false }), M.newCustomerMer(brand, win, { ...o, breakdown: false }),
    M.storeMer(brand, saleWin, { ...o, breakdown: false }), M.storeSales(brand, saleWin, { ...o, series: true, breakdown: false }), M.adSpend(brand, saleWin, { ...o, series: true, breakdown: false }),
    M.dayHours(brand, shown).catch(e => ({ state: 'error', stateNote: String((e && e.message) || e) })),
    M.creditBySource(brand, win, m.send || 'lastPlatformClick'),
    M.changes(brand, win),
    M.adsState(brand, win, { model, fresh }),
    goalFor(brand, 'store_mer', { date: shown, from: shown, now }),
    breakEvenFor(brand, 'store_mer'),
    team && isToday ? warRoomCall(brand, { now }).catch(() => null) : Promise.resolve(null),
    /* metrics.adSpend leaves a failed platform out without saying so: ask each platform's own spend read (Home's way) */
    spendFailures(brand, win).catch(() => []),
  ]);
  /* dayHours, creditBySource, changes and the check-in take no fresh flag: the one stamp is the OLDEST read time.
     A closed day's hours are a settled read (its asOf can be days old), so they count only on today. */
  const asOf = oldestAsOf([war._asOf, mer.asOf, spend.asOf, saleMer.asOf, isToday && hours ? hours.asOf : null, credit && credit.asOf, changes && changes.asOf, ads && ads.asOf]);
  return { war, sale, today, day: shown, isToday, asOf,
    dayM: { mer, sales, spend, orders, aov, newCustomers, cac, ncMer }, saleM: { mer: saleMer, sales: saleSales, spend: saleSpend },
    hours, credit, changes, ads, goal, breakEven, spendFails: Array.isArray(spendFails) ? spendFails : [],
    /* an earlier day's or an expired check-in is never read as today's */
    call: checkInToday(call, today, brand.tz) ? call : null };
}
