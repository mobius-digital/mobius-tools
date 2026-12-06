/* Creators, sample world only. Northlake Golf has a creator program (5 videos waiting from 3 creators, 6 live videos,
   2 approved and waiting to load, 4 creators); every other sample brand (Copper Kettle Pets among them) has none.
   Every name is invented and nothing leaves the tab. Dates follow today, so "waiting 4 days" reads the same any day.
     sampleView(act)       GET /api/trybe?act=
     sampleReview(act)     GET /api/trybe/review?act=   (a brand with no key answers 400, as the worker does)
     sampleVideo(act, sub) GET /api/trybe/video          (no file in the sample world)
     sampleWrite(name, b)  write.js setWriter: trybe.review removes the video (approve adds it to the waiting band),
                           trybe.sync moves the read time
     resetSample()         a clean world (tests) */

import { localDate } from '../../window.js';
import { SUB_ID } from './model.js';

const NL = 'brand_northlake_golf';
const copy = v => JSON.parse(JSON.stringify(v));
const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const iso = (s, h = 15) => s + 'T' + String(h).padStart(2, '0') + ':20:00Z';
const sid = tail => 'submission_' + tail;

/* the sample pictures' own colors (a 9:16 block with the creator's initial) */
export const ART = { a: '#1F3A2B', b: '#3B2A4A', c: '#5A3A1E', d: '#1E3348', e: '#4A2323' };

let W = null;
function world() {
  if (W) return W;
  const t = localDate('America/Chicago');
  const d = n => addDays(t, n);
  const pending = [
    { id: sid('5a1f0c2e-7b3d-4c8e-9a61-2f4b8d3c1e07'), creator: 'Maya Torres', product: 'Ridge Belt', program: 'Holiday gifts', angle: 'Gift for dad', media: 'video', thumb: null, art: ART.a,
      line: 'My dad has worn the same belt for ten years. This one finally got him to switch, and it stretches when he swings.', created_at: iso(d(-4)) },
    { id: sid('6b2e1d3f-8c4e-4d9f-ab72-3e5c9e4d2f18'), creator: 'Maya Torres', product: 'Ridge Belt', program: 'Holiday gifts', angle: 'Gift for dad', media: 'video', thumb: null, art: ART.a,
      line: 'Same belt, second take: I wrapped it, he opened it on the range, and he wore it for all eighteen.', created_at: iso(d(-4), 17) },
    { id: sid('7c3f2e4a-9d5f-4eaa-bc83-4f6daf5e3a29'), creator: 'Devin Park', product: 'Fairway Polo', program: 'Course test', angle: 'Hot day round', media: 'video', thumb: null, art: ART.b,
      line: 'It was ninety two degrees on the back nine and this polo was still dry. Here is the sweat test.', created_at: iso(d(-3)) },
    { id: sid('8d4a3f5b-ae6a-4fbb-8d94-5a7eba6f4b3a'), creator: 'Luis Ortega', product: 'Links Hat', program: 'Holiday gifts', angle: 'Unboxing', media: 'video', thumb: null, art: ART.c,
      line: 'Unboxing the Links Hat. The stitching is clean, the brim holds its shape, and it fits over sunglasses.', created_at: iso(d(-1)) },
    { id: sid('9e5b4a6c-bf7b-4acc-9ea5-6b8fcb7a5c4b'), creator: 'Devin Park', product: 'Ridge Belt', program: 'Course test', angle: 'Hot day round', media: 'video', thumb: null, art: ART.b,
      line: 'Four rounds in this belt. No cracking, no fading, and the buckle still looks new.', created_at: iso(d(0), 14) },
  ];
  const liveRow = (o) => ({ trybe_id: null, creator_id: null, product: '', program: '', angle: '', thumb: null, media: 'video', ads: 1, on: 1, revenue: 0, transcript: '', ...o });
  const live = [
    liveRow({ sub_id: sid('a1c2e3f4-0a1b-4c2d-8e3f-1a2b3c4d5e6f'), creator_id: 'cr_maya', creator: 'Maya Torres', product: 'Ridge Belt', angle: 'Gift for dad', art: ART.a, adset: 'Ace | Maya Torres', ads: 2, on: 2, spend: 412.4, orders: 13, revenue: 1105, cpa: 31.72, roas: 2.68, line: 'The belt my dad finally switched to.' }),
    liveRow({ sub_id: sid('b2d3f4a5-1b2c-4d3e-9f4a-2b3c4d5e6f7a'), creator_id: 'cr_maya', creator: 'Maya Torres', product: 'Ridge Belt', angle: 'Course test', art: ART.a, adset: 'Ace | Maya Torres', ads: 1, on: 1, spend: 236.1, orders: 6, revenue: 498, cpa: 39.35, roas: 2.11, line: 'Eighteen holes, one belt, no adjusting.' }),
    liveRow({ sub_id: sid('c3e4a5b6-2c3d-4e4f-8a5b-3c4d5e6f7a8b'), creator_id: 'cr_maya', creator: 'Maya Torres', product: 'Links Hat', angle: 'Unboxing', art: ART.a, adset: 'Ace | Maya Torres', ads: 1, on: 1, spend: 58.9, orders: 1, revenue: 62, cpa: 58.9, roas: 1.05, line: 'What comes in the box.' }),
    liveRow({ sub_id: sid('d4f5b6c7-3d4e-4f5a-9b6c-4d5e6f7a8b9c'), creator_id: 'cr_devin', creator: 'Devin Park', product: 'Fairway Polo', angle: 'Hot day round', art: ART.b, adset: 'Creators | Shared pool', ads: 1, on: 1, spend: 301.75, orders: 7, revenue: 640, cpa: 43.11, roas: 2.12, line: 'Ninety degrees and still dry.' }),
    liveRow({ sub_id: sid('e5a6c7d8-4e5f-4a6b-8c7d-5e6f7a8b9c0d'), creator_id: 'cr_luis', creator: 'Luis Ortega', product: 'Links Hat', angle: 'Unboxing', art: ART.c, adset: 'Creators | Shared pool', ads: 1, on: 0, spend: 144.2, orders: 2, revenue: 120, cpa: 72.1, roas: 0.83, line: 'The hat that fits over sunglasses.' }),
    liveRow({ sub_id: sid('f6b7d8e9-5f6a-4b7c-9d8e-6f7a8b9c0d1e'), creator_id: 'cr_hannah', creator: 'Hannah Price', product: 'Ridge Belt', angle: 'Gift for dad', art: ART.d, adset: 'Creators | Shared pool', ads: 1, on: 1, spend: 39.5, orders: 1, revenue: 85, cpa: 39.5, roas: 2.15, line: 'A gift he will actually wear.' }),
  ];
  const queue = [
    { sub_id: sid('0a7c8e9f-6a7b-4c8d-8e9f-7a8b9c0d1e2f'), creator_id: 'cr_hannah', creator: 'Hannah Price', product: 'Fairway Polo', angle: 'Course test', art: ART.d, state: 'not_launched', days: 5, submitted: d(-8), line: 'Walking eighteen in the Fairway Polo.' },
    { sub_id: sid('1b8d9fa0-7b8c-4d9e-9fa0-8b9c0d1e2f3a'), creator_id: 'cr_devin', creator: 'Devin Park', product: 'Links Hat', angle: 'Unboxing', art: ART.b, state: 'not_launched', days: 2, submitted: d(-4), line: 'Links Hat, first look.' },
  ];
  const creators = [
    { creator_id: 'cr_maya', name: 'Maya Torres', videos: 3, approved: 4, ads: 4, on: 4, spend: 707.4, orders: 20, revenue: 1665, cpa: 35.37, roas: 2.35, last_video: d(-4), quiet_days: 4 },
    { creator_id: 'cr_devin', name: 'Devin Park', videos: 1, approved: 2, ads: 1, on: 1, spend: 301.75, orders: 7, revenue: 640, cpa: 43.11, roas: 2.12, last_video: d(0), quiet_days: 0 },
    { creator_id: 'cr_hannah', name: 'Hannah Price', videos: 1, approved: 2, ads: 1, on: 1, spend: 39.5, orders: 1, revenue: 85, cpa: 39.5, roas: 2.15, last_video: d(-12), quiet_days: 12 },
    { creator_id: 'cr_luis', name: 'Luis Ortega', videos: 1, approved: 1, ads: 1, on: 0, spend: 144.2, orders: 2, revenue: 120, cpa: 72.1, roas: 0.83, last_video: d(-1), quiet_days: 1 },
  ];
  W = { synced_at: new Date(Date.now() - 18 * 60e3).toISOString(), pending, live, queue, creators };
  return W;
}

const noKey = act => ({ act, has_key: false, synced_at: null, account: {}, queue: [], live: [], creators: [], counts: {} });

/** GET /api/trybe?act= */
export function sampleView(act) {
  if (act !== NL) return noKey(act);
  const w = world();
  const sum = k => w.live.reduce((s, v) => s + (+v[k] || 0), 0);
  const spend = sum('spend'), orders = sum('orders');
  const waiting = w.queue.filter(q => q.state === 'not_launched');
  return copy({
    act, has_key: true, synced_at: w.synced_at,
    account: { spend: 5480, orders: 131, cpa: 41.83, days: 30, trybe_spend: Math.round(spend * 100) / 100, trybe_orders: orders,
      share: Math.round((spend / 5480) * 100) / 100, trybe_cpa: orders ? Math.round((spend / orders) * 100) / 100 : null },
    queue: w.queue, live: w.live, creators: w.creators,
    counts: { approved: w.live.length + w.queue.length, queue: w.queue.length, not_launched: waiting.length, oldest: waiting.length ? Math.max(...waiting.map(q => q.days)) : 0,
      live: w.live.length, creators: w.creators.length, pending: w.pending.length, revision: 0 },
  });
}
/** GET /api/trybe/review?act= */
export function sampleReview(act) {
  if (act !== NL) throw fail('No Trybe key for this brand yet.');
  const w = world();
  return copy({ act, count: w.pending.length, items: w.pending });
}
/** GET /api/trybe/video?act=&sub=: the sample world holds no video files. */
export function sampleVideo() { return { url: null, expires_at: null, media: 'video', thumb: null }; }

/** write.js setWriter in the sample world. */
export async function sampleWrite(name, b = {}) {
  await new Promise(r => setTimeout(r, 120));
  if (b.act !== NL) throw fail('No Trybe key for this brand yet.');
  const w = world();
  if (name === 'trybe.sync') { w.synced_at = new Date().toISOString(); return { ok: true, sync: { ok: true } }; }
  if (name === 'trybe.review') {
    const verb = { approve: 'approved', reject: 'rejected', changes: 'revision_requested' }[b.decision];
    if (!verb || !SUB_ID.test(String(b.id || ''))) return { error: 'Give the video id and approve, reject or changes.' };
    if (b.decision === 'changes' && !String(b.comment || '').trim()) return { error: 'Say what to change so the creator knows.' };
    const i = w.pending.findIndex(x => x.id === b.id);
    if (i < 0) return { error: 'That video is not waiting for a review any more.' };
    const [v] = w.pending.splice(i, 1);
    if (b.decision === 'approve') {
      const c = w.creators.find(x => x.name === v.creator);
      if (c) c.approved += 1;
      w.queue.unshift({ sub_id: v.id, creator_id: c ? c.creator_id : null, creator: v.creator, product: v.product, angle: v.angle, art: v.art, state: 'not_launched', days: 0, submitted: String(v.created_at).slice(0, 10), line: v.line });
    }
    return { ok: true, id: v.id, status: verb };
  }
  return { ok: true, sample: true };
}
/* GET /api/trybe/creator-moves: Northlake runs Trybe and a creator campaign; Copper Kettle Pets runs a creator
   campaign with no Trybe (the way Lucky runs its own creator app). Every other sample brand has no campaign. */
const CK = 'brand_copper_kettle_pets';
const ad = (id, creator, set, setName, s7, o7, extra = {}) => ({ id, name: (creator ? creator.replace(/ /g, '') + ' | ' : 'Video ') + id.slice(-3), adset: set, set_name: setName, creator, s7, o7, v7: Math.round(o7 * 84), s60: s7 * 5, o60: o7 * 5, age: 9, past_wait: true, beating: o7 > 0 && s7 / o7 <= 40, ...extra });
export function sampleMoves(act) {
  if (act === NL) {
    const P = 'set_nl_pool', M = 'set_nl_maya';
    return copy({ act, mode: 'suggest', goal: 40, cbo: false, campaign: { id: 'cmp_nl', name: '[MD] ABO | Creator Campaign', status: 'ACTIVE' }, pool: { id: P, name: 'Creator Pool', live: 3 },
      sets: [{ id: M, name: 'Creator | Maya Torres', creator: 'Maya Torres', live: 4, budget: 15, s7: 186.4, o7: 6, v7: 512, cpa: 31.07, beats: true, under_days: 0, verdict: 'ok' }],
      live_ads: [ad('ad_nl_101', 'Maya Torres', M, 'Creator | Maya Torres', 92.1, 3), ad('ad_nl_102', 'Maya Torres', M, 'Creator | Maya Torres', 54.3, 2), ad('ad_nl_103', 'Maya Torres', M, 'Creator | Maya Torres', 28, 1), ad('ad_nl_104', 'Maya Torres', M, 'Creator | Maya Torres', 12, 0),
        ad('ad_nl_201', 'Devin Park', P, 'Creator Pool', 71.5, 2), ad('ad_nl_202', 'Devin Park', P, 'Creator Pool', 22.4, 0), ad('ad_nl_301', 'Hannah Price', P, 'Creator Pool', 9.8, 0)],
      suggestions: [
        { id: 'raise:' + M, kind: 'raise', creator: 'Maya Torres', reason: '6 sales at $31.07 each in 7 days, goal $40. +20%: $15 to $18 a day.', set_id: M, set_name: 'Creator | Maya Torres', budget_from: 15, budget_to: 18 },
        { id: 'load:q1', kind: 'load', creator: 'Hannah Price', reason: 'Approved 5 days ago, not live in the creator campaign. Into the pool (2 of 3 for their own set).', set_id: P, set_name: 'Creator Pool' }],
      builds: [], notes: [], at: new Date(Date.now() - 3 * 3600e3).toISOString() });
  }
  if (act === CK) {
    const P = 'set_ck_pool', J = 'set_ck_jess', O = 'set_ck_omar';
    return copy({ act, mode: 'suggest', goal: 28, cbo: false, campaign: { id: 'cmp_ck', name: '[MD] ABO | Creator Campaign', status: 'ACTIVE' }, pool: { id: P, name: 'Creator Pool', live: 5 },
      sets: [{ id: J, name: 'Creator | Jess Rowan', creator: 'Jess Rowan', live: 5, budget: 20, s7: 241.6, o7: 11, v7: 690, cpa: 21.96, beats: true, under_days: 0, verdict: 'ok' },
        { id: O, name: 'Creator | Omar Haddad', creator: 'Omar Haddad', live: 2, budget: 15, s7: 98.2, o7: 2, v7: 96, cpa: 49.1, beats: false, under_days: 5, verdict: 'under 3, day 5 of 7' }],
      live_ads: [ad('ad_ck_101', 'Jess Rowan', J, 'Creator | Jess Rowan', 88.3, 5), ad('ad_ck_102', 'Jess Rowan', J, 'Creator | Jess Rowan', 61, 3), ad('ad_ck_103', 'Jess Rowan', J, 'Creator | Jess Rowan', 44.2, 2), ad('ad_ck_104', 'Jess Rowan', J, 'Creator | Jess Rowan', 30.1, 1), ad('ad_ck_105', 'Jess Rowan', J, 'Creator | Jess Rowan', 18, 0),
        ad('ad_ck_201', 'Omar Haddad', O, 'Creator | Omar Haddad', 62.5, 1), ad('ad_ck_202', 'Omar Haddad', O, 'Creator | Omar Haddad', 35.7, 1),
        ad('ad_ck_301', 'Priya Nair', P, 'Creator Pool', 52.4, 3), ad('ad_ck_302', 'Priya Nair', P, 'Creator Pool', 33.9, 1), ad('ad_ck_303', 'Priya Nair', P, 'Creator Pool', 20.2, 1),
        ad('ad_ck_401', 'Ben Cole', P, 'Creator Pool', 26.8, 0), ad('ad_ck_501', null, P, 'Creator Pool', 14.1, 0)],
      suggestions: [
        { id: 'graduate:priya', kind: 'graduate', creator: 'Priya Nair', reason: 'Priya Nair has 3 approved videos live at once in the pool.', set_id: null, set_name: 'Creator | Priya Nair', budget: 15 },
        { id: 'raise:' + J, kind: 'raise', creator: 'Jess Rowan', reason: '11 sales at $21.96 each in 7 days, goal $28. +20%: $20 to $24 a day.', set_id: J, set_name: 'Creator | Jess Rowan', budget_from: 20, budget_to: 24 }],
      builds: [], notes: [], at: new Date(Date.now() - 2 * 3600e3).toISOString() });
  }
  return { act, suggestions: [], note: 'No creator campaign id set for this brand.' };
}

/** A clean world (tests). */
export function resetSample() { W = null; }
