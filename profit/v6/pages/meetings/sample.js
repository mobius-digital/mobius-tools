/* Meetings, sample world only: the call order and strategists (the worker serves the real ones), a call row kept in
   memory so typing, Finish and Reopen work with no network, open tasks and Production cards. Every name here is
   invented; nothing is real. */

import { applyLocal, finishPreview, slugOf } from './model.js';

export const SAMPLE_BRANDS = Object.freeze([
  { act_id: 'brand_northlake_golf', name: 'Northlake Golf', strat: 'Avery' },
  { act_id: 'brand_harbor_and_pine', name: 'Harbor & Pine', strat: 'Avery' },
  { act_id: 'brand_tallgrass_apparel', name: 'Tallgrass Apparel', strat: 'Jordan' },
  { act_id: 'brand_copper_kettle_pets', name: 'Copper Kettle Pets', strat: 'Jordan' },
  { act_id: 'brand_brightside_patch', name: 'Brightside Patch', strat: 'Avery' },
  { act_id: 'brand_fairway_supply', name: 'Fairway Supply', strat: 'Jordan' },
]);
export const SAMPLE_TEAM = Object.freeze(['Sam', 'Avery', 'Jordan', 'Riley', 'Casey']);

/* each sample brand's own week (the shared sample report gives every brand the same numbers): store sales, the week
   before, ad spend, new customers. MER and cost per new customer are worked out from these. */
const FIGS = {
  brand_northlake_golf: [10108, 9106, 3669, 64],
  brand_harbor_and_pine: [6240, 6710, 2310, 41],
  brand_tallgrass_apparel: [14820, 12090, 6150, 97],
  brand_copper_kettle_pets: [3980, 3720, 1890, 28],
  brand_brightside_patch: [7415, 7980, 2960, 52],
  brand_fairway_supply: [2210, 1640, 1180, 19],
};
/** Put a sample brand's own figures on its report (the fromFrozen shape: store, spend, mer, nc, ncCost). */
export function sampleFigures(act, f) {
  const x = FIGS[act];
  if (!x || !f) return f;
  const [sales, prev, spend, nc] = x;
  const r2 = n => Math.round(n * 100) / 100;
  const scale = (m, k) => (m ? { ...m, value: m.value == null ? null : r2(m.value * k), compare: m.compare && m.compare.value != null ? { value: r2(m.compare.value * k) } : m.compare } : m);
  const ks = f.store && f.store.value ? sales / f.store.value : 1, kp = f.spend && f.spend.value ? spend / f.spend.value : 1, kn = f.nc && f.nc.value ? nc / f.nc.value : 1;
  const out = { ...f, store: scale(f.store, ks), spend: scale(f.spend, kp), nc: scale(f.nc, kn) };
  if (out.store && out.store.compare) out.store = { ...out.store, compare: { value: prev } };
  if (f.mer) out.mer = { ...f.mer, value: r2(sales / spend), compare: f.mer.compare ? { value: r2(prev / (f.spend.compare && f.spend.compare.value ? f.spend.compare.value * kp : spend)) } : null };
  if (f.ncCost) out.ncCost = { ...f.ncCost, value: r2(spend / nc), compare: f.ncCost.compare };
  return out;
}

const addDays = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const mondayOf = s => addDays(s, -((new Date(s + 'T12:00:00Z').getUTCDay() + 6) % 7));

/* the call rows, in this tab only */
const CALLS = new Map();
const rowFor = (kind, act, today) => {
  const date = kind === 'monday' ? mondayOf(today) : today;
  const id = kind === 'monday' ? 'monday:' + date : 'client:' + act + ':' + date;
  if (!CALLS.has(id)) {
    const b = SAMPLE_BRANDS.find(x => x.act_id === act);
    const state = kind === 'monday'
      ? { brands: { brand_northlake_golf: { jobs: [{ rid: 'rs1', text: 'Holiday stills for the gift guide', owner: 'Riley', due: addDays(date, 3) }] } } }
      : {};
    CALLS.set(id, { id, kind, act_id: act || '', date, title: kind === 'monday' ? 'Monday call ' + date : (b ? b.name : 'Client') + ' client call ' + date, status: 'live', state, rev: 1,
      updated_by: 'avery@example.com', updated_at: new Date().toISOString(), finished_by: null, finished_at: null, result: null });
  }
  return CALLS.get(id);
};
const copy = v => JSON.parse(JSON.stringify(v));

/** GET /api/calls/open in the sample world. */
export function sampleOpen(kind, act, today) {
  if (kind === 'client' && !SAMPLE_BRANDS.some(b => b.act_id === act)) throw Object.assign(new Error('Pick the brand.'), { status: 400 });
  return { call: copy(rowFor(kind, act, today)), brands: copy(SAMPLE_BRANDS), team: SAMPLE_TEAM.slice() };
}
/* Past meetings: two finished Monday calls and one finished client call, seeded once per tab (dates from today) */
let SEEDED = false;
function seedPast(today = new Date().toISOString().slice(0, 10)) {
  if (SEEDED) return;
  SEEDED = true;
  const m1 = addDays(mondayOf(today), -7), m2 = addDays(mondayOf(today), -14), c1 = addDays(mondayOf(today), -4);
  const fin = (id, kind, act, date, title, state, result, meeting_id) => CALLS.set(id, { id, kind, act_id: act, date, title, status: 'finished', state, rev: 6,
    updated_by: 'avery@example.com', updated_at: date + 'T15:40:00.000Z', finished_by: 'sam@example.com', finished_at: date + 'T15:42:00.000Z', result, meeting_id });
  fin('monday:' + m1, 'monday', '', m1, 'Monday call ' + m1, {
    brands: {
      brand_northlake_golf: { client: 'Cyber week ads go live Thursday.\nThe gift guide page is the best page this week.', plan: 'Hold spend through Cyber Monday, then cut back to the December level.',
        jobs: [{ rid: 'h1', text: 'New hooks on the swing video', owner: 'Riley', due: addDays(m1, 3), on: true }, { rid: 'h2', text: 'Check the gift guide feed', owner: 'Jordan', due: '', on: true }],
        asks: [{ rid: 'h3', text: 'Send the December product photos', on: true }], read: 'Team only notes, never shown here.' },
      brand_harbor_and_pine: { jobs: [{ rid: 'h4', text: 'Swap the Black Friday banner', owner: 'Casey', due: addDays(m1, 1), on: true }] },
    },
    agency: [{ rid: 'h5', text: 'Send the December calendar to every client', owner: 'Sam', due: addDays(m1, 2), on: true }],
  }, {
    brands: [
      { brand_id: 'brand_northlake_golf', name: 'Northlake Golf', tasks: [{ text: 'New hooks on the swing video' }, { text: 'Check the gift guide feed' }], asks: [{ text: 'Send the December product photos' }], briefs: [], report: { period_start: addDays(m1, -7), status: 'draft' } },
      { brand_id: 'brand_harbor_and_pine', name: 'Harbor & Pine', tasks: [{ text: 'Swap the Black Friday banner' }], asks: [], briefs: [], report: null },
    ],
    agency: { brand_id: '', name: 'Agency', tasks: [{ text: 'Send the December calendar to every client' }], asks: [], briefs: [] }, warnings: [],
  }, 'm_s2');
  fin('client:brand_harbor_and_pine:' + c1, 'client', 'brand_harbor_and_pine', c1, 'Harbor & Pine client call ' + c1, {
    news: 'A new candle line comes in January.',
    asks: [{ rid: 'k1', text: 'Logo files for the new line', on: true }],
    promised: [{ rid: 'p1', text: 'Mockups of the January ads by Friday', on: true }],
  }, {
    brands: [{ brand_id: 'brand_harbor_and_pine', name: 'Harbor & Pine', tasks: [{ text: 'Mockups of the January ads by Friday' }], asks: [{ text: 'Logo files for the new line' }], briefs: [], report: null }],
    agency: null, warnings: [],
  }, 'm_s4');
  fin('monday:' + m2, 'monday', '', m2, 'Monday call ' + m2, {}, { brands: [], agency: null, warnings: [] }, null);
}
/** GET /api/calls/history in the sample world: every call in this tab, newest first (live ones too, as the worker). */
export function sampleHistory() {
  seedPast();
  return [...CALLS.values()].map(c => ({ id: c.id, kind: c.kind, act_id: c.act_id, date: c.date, title: c.title, status: c.status, finished_by: c.finished_by, finished_at: c.finished_at, meeting_id: c.meeting_id || null }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
/** GET /api/meetings?open=0 in the sample world: two recordings, and the one a call's Finish made (the page hides it). */
export function sampleRecordings() {
  seedPast();
  const t = new Date().toISOString().slice(0, 10), d1 = addDays(t, -2), d2 = addDays(t, -9);
  return [
    { id: 'm_s1', title: 'Northlake Golf creative review', date: d1, at: d1 + 'T17:00:00.000Z', duration: 31, kind: 'client', status: 'new', with: ['Dana'], made: null },
    { id: 'm_s2', title: 'Monday call', date: addDays(mondayOf(t), -7), at: addDays(mondayOf(t), -7) + 'T15:42:00.000Z', duration: 45, kind: 'monday', status: 'confirmed', with: [], made: { tasks: 4, asks: 1, briefs: 0, report: 1 } },
    { id: 'm_s3', title: 'Tallgrass Apparel kickoff', date: d2, at: d2 + 'T19:30:00.000Z', duration: 40, kind: 'client', status: 'confirmed', with: ['Morgan', 'Lee'], made: { tasks: 2, asks: 1, briefs: 1, report: 0 } },
  ];
}
const PULLS = new Map();
const PULL_SUGGEST = {
  m_s1: [
    { act: 'brand_northlake_golf', text: 'Cut a 15 second version of the founder video', detail: 'The first cut runs long.', owner: 'Riley', due: '', area: 'creative', sure: true },
    { act: 'brand_northlake_golf', text: 'Ask for the winter colors photos', owner: '', due: '', sure: true },
    { act: 'brand_northlake_golf', text: 'Try the gift guide headline on the swing video', owner: 'Casey', due: '', sure: false },
  ],
  m_s3: [{ act: 'brand_tallgrass_apparel', text: 'Set up the Google Shopping feed check', owner: 'Jordan', due: '', sure: true }],
};

/** GET /api/calls/open?id= in the sample world. */
export function samplePoll(id) {
  seedPast();
  const c = CALLS.get(id);
  if (!c) throw Object.assign(new Error('No such call.'), { status: 404 });
  return { call: copy(c) };
}

/** The sample writer (write.js setWriter): the meeting's writes change the call kept in this tab; everything else
    answers ok and does nothing. Nothing is sent anywhere. */
export async function sampleWrite(name, body = {}) {
  const c = body.id ? CALLS.get(body.id) : null;
  if (name === 'calls.state') {
    if (!c) throw Object.assign(new Error('No such call.'), { status: 404 });
    if (c.status === 'finished') throw Object.assign(new Error('This call is finished.'), { status: 400 });
    c.state = applyLocal(c.state, body.ops || []);
    c.rev++;
    c.updated_at = new Date().toISOString();
    return { ok: true, rev: c.rev, state: copy(c.state), at: c.updated_at, sample: true };
  }
  if (name === 'calls.finish') {
    if (!c) throw Object.assign(new Error('No such call.'), { status: 404 });
    const pv = finishPreview(c.state, c.kind, SAMPLE_BRANDS, c.act_id);
    const result = { brands: pv.rows.map(r => ({ brand_id: r.act, name: r.name, tasks: Array.from({ length: r.tasks }, (_, i) => ({ text: 'Task ' + (i + 1) })),
      asks: Array.from({ length: r.asks }, (_, i) => ({ text: 'Ask ' + (i + 1) })), briefs: [], report: r.client ? { period_start: null, status: 'draft' } : null })),
      agency: pv.agency ? { brand_id: '', name: 'Agency', tasks: Array.from({ length: pv.agency.tasks }, (_, i) => ({ text: 'Task ' + (i + 1) })), asks: [], briefs: [] } : null, warnings: [] };
    c.status = 'finished'; c.finished_by = 'sam@example.com'; c.finished_at = new Date().toISOString(); c.result = result;
    return { ok: true, kind: c.kind, result: copy(result), empty: pv.nothing, sample: true };
  }
  if (name === 'calls.reopen') {
    if (c) { c.status = 'live'; c.finished_at = null; c.finished_by = null; }
    return { ok: true, id: body.id, status: 'live', sample: true };
  }
  if (name === 'meetings.pull') {
    const kept = PULLS.get(body.id) || [];
    const items = (PULL_SUGGEST[body.id] || []).filter(x => !kept.includes(x.text)).map(x => ({ ...x }));
    return { id: body.id, items, kept: kept.length, why: items.length ? '' : kept.length ? 'Every task from this call is already kept.' : 'No task came out of this call.', sample: true };
  }
  if (name === 'meetings.keep') {
    const want = (Array.isArray(body.items) ? body.items : []).slice(0, 5);
    if (!want.length) throw Object.assign(new Error('Tick at least one task to keep.'), { status: 400 });
    const kept = PULLS.get(body.id) || [];
    const made = want.filter(x => x && x.text && !kept.includes(x.text)).map((x, i) => ({ text: x.text, id: 'sa' + (kept.length + i + 1), owner: x.owner || '' }));
    PULLS.set(body.id, [...kept, ...made.map(x => x.text)]);
    return { ok: true, made, warnings: [], sample: true };
  }
  if (name === 'calls.parse') return { act: body.act || '', text: String(body.text || ''), owner: '', due: '', parsed: false, sample: true };
  return { ok: true, sample: true };
}

/** Open tasks (GET /api/actions?status=open), sample world. */
export function sampleTasks(act, today) {
  const rows = [
    { id: 'a1', act_id: 'brand_northlake_golf', text: 'Swap the Black Friday banner for Cyber Monday', owner: 'Riley', due: addDays(today, -3), status: 'open' },
    { id: 'a2', act_id: 'brand_northlake_golf', text: 'Raise the Holiday set when MER holds', owner: 'Avery', due: addDays(today, -1), status: 'open' },
    { id: 'a3', act_id: 'brand_harbor_and_pine', text: 'New hooks on the gift video', owner: 'Casey', due: addDays(today, -2), status: 'open' },
    { id: 'a4', act_id: 'brand_tallgrass_apparel', text: 'Check the feed on Google Shopping', owner: 'Jordan', due: addDays(today, 2), status: 'open' },
    { id: 'a5', act_id: '', text: 'Send the December calendar to every client', owner: 'Sam', due: addDays(today, -1), status: 'open' },
  ];
  return act === 'all' ? rows : rows.filter(r => r.act_id === (act || ''));
}
/** Production cards (GET /api/production?act=), sample world. */
export function sampleBoard(act) {
  const n = slugOf(act).length;
  const cards = [
    { id: 'c1', num: 212, title: 'Slow motion swing set', board: 'making', assignee: 'Riley', due: '2026-12-09' },
    { id: 'c2', num: 213, title: 'Gift guide statics', board: 'brief', assignee: 'Casey', due: '2026-12-10' },
    { id: 'c3', num: 209, title: 'Founder video, three cuts', board: 'review', assignee: 'Riley', due: '2026-12-04' },
    { id: 'c4', num: 205, title: 'Holiday carousel', board: 'ready', assignee: 'Casey', due: '' },
  ];
  return { cards: cards.slice(0, 2 + (n % 3)).map(c => ({ ...c, act_id: act })) };
}
