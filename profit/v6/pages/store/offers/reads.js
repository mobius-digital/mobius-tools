/* Store > Offers and Bought together: the reads (GET only, through reads.js load()). The sample world answers here
   (sample.js), so data.js is not edited.
     offersFor(brand, win)        ah GET /api/store/offers?act&from&to     (kept 30 minutes; the worker keeps it too)
     togetherFor(brand, win, by)  ah GET /api/store/together?act&from&to&by
     calendarFor(brand, win)      ah GET /api/calendar?act&from&to&lite=1  (offer names for codes; a failed read only
                                  leaves the codes unnamed) */

import { isSample } from '../../../data.js';
import { load, enc } from '../../../reads.js';
import { addDays, localDate } from '../../../window.js';
import { sampleOffers, sampleTogether } from './sample.js';
import { sampleCalendar } from '../../plan/sample.js';

const AGE = 30 * 60e3;
const errOf = r => (r && r.error ? String(r.error.message || r.error) : null);
const wait = ms => new Promise(r => setTimeout(r, ms));
/* when the worker answered from its cache, its own asOf is when the orders were read */
const asOfFrom = r => { const t = r.data && r.data.asOf ? Date.parse(r.data.asOf) : NaN; return isFinite(t) ? t : r.asOf; };

/** -> { answer, asOf, error } */
export async function offersFor(brand, win) {
  if (isSample()) { await wait(60); return { answer: sampleOffers(brand.id, win.from, win.to), asOf: Date.now() - 12 * 60e3, error: null }; }
  const r = await load(`/api/store/offers?act=${enc(brand.id)}&from=${win.from}&to=${win.to}`, 'ah', { maxAge: AGE });
  return { answer: r.data || null, asOf: asOfFrom(r), error: r.data ? null : errOf(r) || 'The orders did not load' };
}

export async function togetherFor(brand, win, by = 'product') {
  if (isSample()) { await wait(60); return { answer: sampleTogether(brand.id, win.from, win.to, by), asOf: Date.now() - 12 * 60e3, error: null }; }
  const r = await load(`/api/store/together?act=${enc(brand.id)}&from=${win.from}&to=${win.to}&by=${by === 'type' ? 'type' : 'product'}`, 'ah', { maxAge: AGE });
  return { answer: r.data || null, asOf: asOfFrom(r), error: r.data ? null : errOf(r) || 'The orders did not load' };
}

/** The calendar's sales and drops around the range, for naming codes. Never fails the page: [] on any error. */
export async function calendarFor(brand, win) {
  const from = addDays(win.from, -7), to = win.to;
  if (isSample()) return (sampleCalendar(brand.id, localDate(brand.tz), { lite: true }).items || []);
  const r = await load(`/api/calendar?act=${enc(brand.id)}&from=${from}&to=${to}&lite=1`, 'ah', { maxAge: 10 * 60e3 });
  return r.data && Array.isArray(r.data.items) ? r.data.items : [];
}
