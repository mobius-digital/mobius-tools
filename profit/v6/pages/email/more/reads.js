/* Email / SMS > Themes, Health and Tests: the reads (GET only, through pages/email/reads.js, so the sample world answers
   from pages/email/sample.js). One function per tab; each answer keeps every source's own error, so a failed read is a
   note on the page, never a 0.
     themesRead   Klaviyo what=campaigns + the calendar's sales and drops (offer names on send days; a failed calendar
                  read only drops those names) + what=campaign_tests, soft (A/B versions left out of Subject lines)
     healthRead   Klaviyo what=campaigns + what=flows_report for the dates at the top + what=daily (the counts by day)
     testsRead    Klaviyo what=campaigns (names and dates), then what=campaign_tests (asked after, so the campaigns copy
                  is warm and the test read costs one Klaviyo report) */

import { klaviyoFor, flowsFor, oldest, headSources } from '../reads.js';
import { calendarFor } from '../../store/offers/reads.js';
import { localDate, addDays } from '../../../window.js';
import { sendRows } from './model.js';

const tzOf = brand => (brand && brand.tz) || 'America/Chicago';
const heads = (reads) => headSources([{ id: 'klaviyo', name: 'Klaviyo', reads }]);

export async function themesRead(ctx, { fresh = false } = {}) {
  const today = localDate(tzOf(ctx.brand));
  const [camps, cal] = await Promise.all([klaviyoFor(ctx.brand, 'campaigns', { fresh }),
    calendarFor(ctx.brand, { from: addDays(today, -100), to: today }).catch(() => [])]);
  /* the A/B tests, soft: only to leave test versions out of Subject lines (a failed read leaves them in) */
  const tests = camps.error ? null : await klaviyoFor(ctx.brand, 'campaign_tests', { fresh: false }).catch(() => null);
  const testIds = new Set(tests && tests.data && Array.isArray(tests.data.tests) ? tests.data.tests.map(t => String(t.campaign_id)) : []);
  return { today, camps, cal, testIds, rows: camps.error ? [] : sendRows(camps.data, tzOf(ctx.brand), cal), asOf: oldest([camps]), sources: heads([camps]) };
}

export async function healthRead(ctx, { fresh = false } = {}) {
  const today = localDate(tzOf(ctx.brand));
  const [camps, flows, daily] = await Promise.all([klaviyoFor(ctx.brand, 'campaigns', { fresh }), flowsFor(ctx.brand, ctx.win, { fresh }), klaviyoFor(ctx.brand, 'daily', { fresh })]);
  return { today, camps, flows: flows.rep, flowsFallback: flows.fallback, daily, rows: camps.error ? [] : sendRows(camps.data, tzOf(ctx.brand)),
    asOf: oldest([camps, flows.rep, daily]), sources: heads([camps, flows.rep, daily]) };
}

export async function testsRead(ctx, { fresh = false } = {}) {
  const today = localDate(tzOf(ctx.brand));
  const camps = await klaviyoFor(ctx.brand, 'campaigns', { fresh });
  const tests = camps.error ? { data: null, error: camps.error, asOf: null } : await klaviyoFor(ctx.brand, 'campaign_tests', { fresh });
  return { today, camps, tests, rows: camps.error ? [] : sendRows(camps.data, tzOf(ctx.brand)), asOf: oldest([camps, tests]), sources: heads([camps, tests]) };
}
