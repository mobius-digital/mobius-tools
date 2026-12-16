/* My day, the bell and Notifications: the reads (GET only, through reads.js load(); a failure comes back as
   { data: null, error } and is shown as "left out", never as an empty list). The sample world answers inside
   sample.js, so data.js is not edited.
     myWork(email)        ah GET /api/mywork?who=<email>     my own list (late, today, this week, ticked)
     plans()              ah GET /api/mywork/plans            today's check-in board (a10)
     plansFor(email, date) ah GET /api/mywork/plans?date=<ymd>  a given day's board (the next workday, to plan it)
     actionsAll()         ah GET /api/actions?act=all&status=open   every open task, the team list, the brands
     notices()            ah GET /api/notices                 rows an automation left for me
     requestsFor(act)     ah GET /api/requests?act=<id|all>   client asks
     waitingAnswers()     the six reads behind "Waiting across the agency", two at a time:
                          /api/buyer-list?act=all&ads=0, /api/standing, /api/briefs?act=all, /api/reports?act=all,
                          /api/production?act=all, /api/requests?act=all (v5 bell.js:321-326) */

import { isSample, fixture } from '../../data.js';
import { load, enc } from '../../reads.js';
import { sampleMyWork, samplePlans, sampleActions, sampleNotices, sampleRequests, sampleBriefs, sampleReports, sampleProduction, sampleFailing } from './sample.js';

const MIN = 60e3;
/* a sample answer in the same { data, error } shape as load() */
const sample = fn => { try { return { data: fn(), error: null }; } catch (e) { return { data: null, error: e }; } };
const msg = e => (e ? String(e.message || e) : '');

export async function myWork(email) {
  if (isSample()) return sample(() => sampleMyWork(email));
  return load('/api/mywork' + (email ? '?who=' + enc(email) : ''), 'ah', { maxAge: MIN });
}
export async function plans(email) {
  if (isSample()) return sample(() => samplePlans(email));
  return load('/api/mywork/plans', 'ah', { maxAge: MIN });
}
export async function plansFor(email, date) {
  if (isSample()) return sample(() => samplePlans(email, date));
  return load('/api/mywork/plans' + (date ? '?date=' + enc(date) : ''), 'ah', { maxAge: MIN });
}
export async function actionsAll() {
  if (isSample()) return sample(sampleActions);
  return load('/api/actions?act=all&status=open', 'ah', { maxAge: MIN });
}
export async function notices(email, { client = false } = {}) {
  if (isSample()) return sample(() => sampleNotices(email, { client }));
  const r = await load('/api/notices', 'ah', { maxAge: MIN });
  /* an older worker, or a refusal: the bell is exactly as it was without notices */
  return r.data && Array.isArray(r.data.bell) ? r : { data: null, error: r.error };
}
/** This person's prefs (ah GET /api/me/prefs, worker prefs.js): the bell reads nudge, its per-person Hide for today. */
export async function myPrefs() {
  if (isSample()) { const { samplePrefs } = await import('../profile/sample.js'); return sample(samplePrefs); }
  return load('/api/me/prefs', 'ah', { maxAge: 0, fresh: true });
}
export async function requestsFor(act) {
  if (isSample()) return sample(() => sampleRequests(act));
  return load('/api/requests?act=' + enc(act || 'all'), 'ah', { maxAge: MIN });
}

/* the shared fixtures for the buyer list and the War Room (pages/_sample), read as a whole */
async function fixtureAnswer(name) {
  if (sampleFailing(name)) return { data: null, error: new Error('Sample: ' + name + ' is down') };
  try { return { data: await fixture(name), error: null }; } catch (e) { return { data: null, error: e }; }
}

/** -> { calls, standing, briefs, reports, board, requests } (null where a read failed) */
export async function waitingAnswers() {
  const ah = p => load(p, 'ah', { maxAge: 5 * MIN });
  const pair = async (a, b) => Promise.all([a(), b()]);
  const S = isSample();
  const [calls, standing] = await pair(() => (S ? fixtureAnswer('buyer-list') : ah('/api/buyer-list?act=all&ads=0')), () => (S ? fixtureAnswer('standing') : ah('/api/standing')));
  const [briefs, reports] = await pair(() => (S ? sample(sampleBriefs) : ah('/api/briefs?act=all')), () => (S ? sample(sampleReports) : ah('/api/reports?act=all')));
  const [board, requests] = await pair(() => (S ? sample(sampleProduction) : ah('/api/production?act=all')), () => (S ? sample(() => sampleRequests('all')) : ah('/api/requests?act=all')));
  return { calls: calls.data, standing: standing.data, briefs: briefs.data, reports: reports.data, board: board.data, requests: requests.data };
}

export { msg };
