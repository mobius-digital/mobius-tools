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
       check-in   calls.warRoomCall (ah /api/standing): the team only and today only. A client never reads it.
       moves      the new look only ({ moves: true }): the check-in's slot (for the Approve link into the War Room) and
                  calls.callFor for each campaign in that check-in (warCampaignCall: Raise 25%: $600/day to $750/day).
                  The team only and today only, read from the same cached /api/standing answer. Nothing is sent. */

import { isSample } from '../../data.js';
import { load, enc } from '../../reads.js';
import { windowFor, localDate } from '../../window.js';
import * as M from '../../metrics.js';
import { goalFor, breakEvenFor } from '../../goals.js';
import { warRoomCall, callFor } from '../../calls.js';
import { modelOf } from '../../sources.js';
import { pickDay, dayOf, hasSale, oldestAsOf, checkInToday } from './model.js';
import { spendFailures } from '../home/homedata.js';
import { sampleBundle } from './sample.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
/** The team sees the check-in row; a client (or See as client) never reads it. */
export const isTeam = s => !!s && s.role !== 'client' && !s.asClient;

/** The page's one read. */
export async function bundle(ctx, { day = null, fresh = false, variant = 'live', now = Date.now(), moves = false } = {}) {
  const team = isTeam(ctx.session);
  if (isSample()) { await wait(60); return sampleBundle({ brand: ctx.brand, day, variant, team, now }); }
  return liveBundle(ctx.brand, { day, team, model: ctx.attribution, fresh, now, moves });
}

/** The check-in's slot and its campaign calls (the new look's Raise, hold or cut card). -> { slot, calls } or null */
export async function checkInMoves(brand, { now = Date.now() } = {}) {
  const st = await load('/api/standing?act=' + enc(brand.id), 'ah', { maxAge: 60e3 });
  const R = st.data && st.data.standing;
  const cur = R && (R.brands || []).find(x => x.act_id === brand.id);
  if (!cur) return null;
  const ids = ((cur.meta && cur.meta.camps) || []).map(c => c && c.id).filter(Boolean).slice(0, 12);
  const calls = (await Promise.all(ids.map(id => callFor(brand, 'campaign', id, { now }).catch(() => null)))).filter(Boolean);
  return { slot: R.slot || null, calls };
}

/** The sale plan and today's live hours. -> the war answer, or throws */
export async function warFor(brand, { fresh = false } = {}) {
  const r = await load(`/api/season/war?act=${enc(brand.id)}&live=1`, 'profit', { maxAge: 60e3, fresh });
  if (!r.data) throw new Error(r.error ? String(r.error.message || r.error) : 'The sale plan did not answer');
  return { ...r.data, _asOf: r.asOf || null };
}

export async function liveBundle(brand, { day = null, team = false, model, fresh = false, now = Date.now(), moves = false } = {}) {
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
    breakEvenFor(brand, 'store_mer', { win: saleWin, now }),
    team && isToday ? warRoomCall(brand, { now }).catch(() => null) : Promise.resolve(null),
    /* metrics.adSpend leaves a failed platform out without saying so: ask each platform's own spend read (Home's way) */
    spendFailures(brand, win).catch(() => []),
  ]);
  const mv = moves && team && isToday && call ? await checkInMoves(brand, { now }).catch(() => null) : null;
  /* dayHours, creditBySource, changes and the check-in take no fresh flag: the one stamp is the OLDEST read time.
     A closed day's hours are a settled read (its asOf can be days old), so they count only on today. */
  const asOf = oldestAsOf([war._asOf, mer.asOf, spend.asOf, saleMer.asOf, isToday && hours ? hours.asOf : null, credit && credit.asOf, changes && changes.asOf, ads && ads.asOf]);
  return { war, sale, today, day: shown, isToday, asOf,
    dayM: { mer, sales, spend, orders, aov, newCustomers, cac, ncMer }, saleM: { mer: saleMer, sales: saleSales, spend: saleSpend },
    hours, credit, changes, ads, goal, breakEven, spendFails: Array.isArray(spendFails) ? spendFails : [],
    /* an earlier day's or an expired check-in is never read as today's */
    call: checkInToday(call, today, brand.tz) ? call : null, moves: mv };
}
