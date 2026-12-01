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
/** GET /api/calls/open?id= in the sample world. */
export function samplePoll(id) {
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
