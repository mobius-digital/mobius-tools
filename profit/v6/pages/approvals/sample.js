/* Approvals, sample world only: Monday's queue for the three sample brands, kept in this tab so Send, Edit and
   Do not send can be clicked through with no network. Dates follow the sample clock (yesterday's dailies, last
   week's reports). Every name and email here is invented.
     Northlake Golf      daily (plain), weekly report (read approved), monthly report (the last send failed)
     Copper Kettle Pets  daily and weekly report (read approved); no client channel, so both post in the team channel
     Summit Sticks       daily held (numbers look incomplete), weekly report (read drafted, not approved)
   sampleWrite is the write door in sample mode (write.js setWriter): sent and skipped items leave the queue, edits
   are kept, a team post leaves the item waiting (as the worker does), and a report with no approved read is refused
   as the server refuses it. */

import { ApiError } from '../../data.js';
import { localDate } from '../../window.js';

const NL = 'brand_northlake_golf', CK = 'brand_copper_kettle_pets', SS = 'brand_summit_sticks';
const NAME = { [NL]: 'Northlake Golf', [CK]: 'Copper Kettle Pets', [SS]: 'Summit Sticks' };
const d0 = s => new Date(s + 'T12:00:00Z');
const addDays = (s, n) => { const d = d0(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const mondayOf = s => addDays(s, -((d0(s).getUTCDay() + 6) % 7));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = s => MON[+s.slice(5, 7) - 1] + ' ' + (+s.slice(8, 10));

/* the client channel per brand: null = the brand has no client channel */
export const SAMPLE_CHANNELS = Object.freeze({ [NL]: 'northlake-golf', [CK]: null, [SS]: 'summit-sticks' });

let S = null;
function world(today) {
  if (S && S.today === today) return S;
  const y = addDays(today, -1), wk = addDays(mondayOf(today), -7), wkEnd = addDays(wk, 6);
  const m1 = addDays(today.slice(0, 8) + '01', -1), m0 = m1.slice(0, 8) + '01';
  const at = (d, h) => d + 'T' + String(h).padStart(2, '0') + ':00:00Z';
  const brief = (act, text) => ({ act_id: act, account_name: NAME[act], date: y, status: 'draft', posted_at: null, text });
  const report = (act, period, start, end, status, read, gen) => ({ act_id: act, account_name: NAME[act], period, period_start: start, period_end: end, status, generated_at: gen, sent_at: null, read_status: read, currency: 'USD' });
  S = {
    today,
    briefs: [
      brief(NL, 'Team brief: sales $11,240 yesterday, MER 3.10x, Black Friday ads ending well.'),
      brief(CK, 'Team brief: sales $1,610, MER 2.05x, two days of Shopify still syncing.'),
      brief(SS, 'Team brief: sales $2,980, ad spend not read for Google yet.'),
      { act_id: NL, account_name: NAME[NL], date: addDays(y, -1), status: 'sent', posted_at: at(y, 14), text: 'Sent yesterday.' },
    ],
    reports: [
      report(NL, 'weekly', wk, wkEnd, 'draft', 'approved', at(addDays(wkEnd, 1), 13)),
      report(CK, 'weekly', wk, wkEnd, 'draft', 'approved', at(addDays(wkEnd, 1), 13)),
      report(SS, 'weekly', wk, wkEnd, 'draft', 'drafted', at(addDays(wkEnd, 1), 13)),
      report(NL, 'monthly', m0, m1, 'error', 'approved', at(addDays(m1, 1), 12)),
    ],
    holds: [{ kind: 'brief', act_id: SS, period: 'daily', start: y, reason: 'Google spend for yesterday has not come in' }],
    posts: {
      [NL + '|' + y]: `*${md(y)}*\nSales $11,240, ad spend $3,620, MER 3.10x. On plan.\nThe month so far: $11,240 in sales at 3.10x.\nNext: Cyber Monday ads stay on through tonight.\nMore numbers in the thread.`,
      [CK + '|' + y]: `*${md(y)}*\nSales $1,610, ad spend $785, MER 2.05x.\nMore numbers in the thread.`,
      [SS + '|' + y]: `*${md(y)}*\nSales $2,980, ad spend $640, MER 4.66x. Above plan.\nMore numbers in the thread.`,
    },
    edits: {},
    reads: {},
    summaries: {
      [NL + '|weekly|' + wk]: 'Black Friday week did what it should: sales up with spend while MER held near 3.0x.\nNext: Cyber Monday ads are on through Tuesday.',
      [CK + '|weekly|' + wk]: 'A steady week. Two days of Shopify are still syncing, so the totals may move a little.',
      [SS + '|weekly|' + wk]: '',
      [NL + '|monthly|' + m0]: 'November closed above plan on sales, with MER a little under goal in the last week.',
    },
    weeklyPost: {
      [NL + '|' + wk]: `*Northlake Golf, Weekly report, ${md(wk)} to ${+wkEnd.slice(8, 10)}*\n*How we read it*\nBlack Friday week did what it should: sales up with spend while MER held near 3.0x.\n\n*The numbers* (compared with the week before)\nSales $61,000 (was $42,300)\nAd spend $17,100 (was $13,200)\nMER 3.57x (was 3.20x)\n\n<https://example.com/report|Open the full report>`,
    },
    notices: [
      { id: 'nt_s1', kind: 'release', state: 'open', title: 'Client message to Northlake Golf: Cyber Monday recap', brand_id: NL, created_at: at(y, 22), held_until: at(addDays(today, 1), 14), body: 'Cyber Monday did $14,200 in store sales at a 3.4x MER, the best day of the weekend. We kept the sale ads on through Tuesday and move to the gift guide on Wednesday.' },
    ],
    cards: [
      /* ids and titles match the Production sample (pages/creative/sample.js), so Review opens the real card pop-up */
      { id: 'card_435', num: '435', title: 'Holiday countdown', format: 'Video', art: { kind: 'ad', text: 'Holiday countdown', bg: '#1B2433' }, act_id: NL, brand: NAME[NL], board: 'review', needs_client: false, updated_at: at(addDays(today, -2), 16) },
      { id: 'card_434', num: '434', title: 'Holiday sale images', act_id: NL, brand: NAME[NL], board: 'review', needs_client: true, updated_at: at(y, 16) },
      { id: 'card_214', num: '214', title: 'Coach tips video', format: 'Video', art: { kind: 'ad', text: 'Coach tips', bg: '#14261C' }, act_id: SS, brand: NAME[SS], board: 'review', needs_client: false, updated_at: at(y, 16) },
      { id: 'card_424', num: '424', title: 'Cyber week statics', act_id: NL, brand: NAME[NL], board: 'ready', updated_at: at(y, 18) },
    ],
    requests: [
      { id: 'rq_s1', act_id: NL, brand: NAME[NL], kind: 'request', status: 'open', title: 'New gift guide photos for the holiday ads', by: 'Pat Doyle', created_at: at(addDays(today, -3), 15) },
      { id: 'rq_s2', act_id: SS, brand: NAME[SS], kind: 'approval', status: 'changes', title: 'Hockey stick statics, round 2', by: 'Morgan Ellis', created_at: at(y, 19) },
      { id: 'rq_s3', act_id: CK, brand: NAME[CK], kind: 'ask', status: 'open', title: 'December budget and goal', by: 'Sam Rivera', created_at: at(addDays(today, -2), 15) },
    ],
  };
  return S;
}
export const sampleToday = () => localDate('America/Chicago');
/** Tests: start the queue again. */
export function resetSample() { S = null; }

const copy = v => JSON.parse(JSON.stringify(v));
/** The answers the page reads, in the worker's shapes. */
export function sampleAnswers(today = sampleToday()) {
  const w = world(today);
  return {
    briefs: { rows: copy(w.briefs) }, reports: { rows: copy(w.reports), can_skip: true }, holds: { holds: copy(w.holds) },
    sampleChannels: { ...SAMPLE_CHANNELS }, board: { cards: copy(w.cards) }, requests: { items: copy(w.requests) }, notices: { bell: copy(w.notices) },
  };
}
export const sampleChannelName = act => (SAMPLE_CHANNELS[act] ? '#' + SAMPLE_CHANNELS[act] : null);
/** GET /api/brief-client-post in the sample world. */
export function sampleBrief(i, today = sampleToday()) {
  const w = world(today), k = i.act_id + '|' + i.day;
  const row = w.briefs.find(b => b.act_id === i.act_id && b.date === i.day);
  const edited = k in w.edits;
  return { sent: !!row && row.status === 'sent', text: edited ? w.edits[k] : w.posts[k] || '', editable: SAMPLE_CHANNELS[i.act_id] != null, edited };
}
/** GET /api/report (its summary) and the weekly post preview, in the sample world. */
export function sampleReport(i, today = sampleToday()) {
  const w = world(today);
  return { summary: w.summaries[i.act_id + '|' + i.period + '|' + i.day] || '', post: i.period === 'weekly' ? w.weeklyPost[i.act_id + '|' + i.day] || null : null };
}
/** GET /api/report-read in the sample world. */
export function sampleRead(i, today = sampleToday()) {
  const r = world(today).reports.find(x => x.act_id === i.act_id && x.period === i.period && x.period_start === i.day);
  const status = (r && r.read_status) || 'none';
  const own = world(today).reads[i.act_id + '|' + i.period + '|' + i.day];
  return { status, read_text: own != null ? own : status === 'approved' || status === 'drafted' ? 'Our read of the week.' : '' };
}

/** The write door in sample mode: write(name, body) -> the answer the worker would give. */
export async function sampleWrite(name, body = {}) {
  const w = world(sampleToday());
  const brief = () => w.briefs.find(b => b.act_id === body.act && b.date === body.date && (b.status === 'draft' || b.status === 'error'));
  const report = () => w.reports.find(r => r.act_id === body.act && r.period === body.period && r.period_start === body.start && (r.status === 'draft' || r.status === 'error' || r.status === 'handled'));
  if (name === 'brief.send') {
    const b = brief(); if (!b) throw new ApiError('No draft for that day', 400);
    /* a team post leaves the draft waiting, as the worker does (postBriefToTeam stores a note, not a status) */
    if (body.to !== 'team') { b.status = 'sent'; b.posted_at = new Date().toISOString(); }
    return { ok: true, sample: true, to: body.to || 'client' };
  }
  if (name === 'brief.skip') { const b = brief(); if (b) b.status = 'skipped'; return { ok: true, date: body.date, skipped: true, sample: true }; }
  if (name === 'brief.post') {
    if (typeof body.text !== 'string') throw new ApiError('text is required', 400);
    const k = body.act + '|' + body.date;
    if (body.reset) delete w.edits[k]; else w.edits[k] = body.text;
    return { ok: true, sample: true };
  }
  if (name === 'report.send') {
    const r = report(); if (!r) throw new ApiError('no draft report for that period', 400);
    if (r.read_status !== 'approved') throw new ApiError('Approve How we read it first.', 400);
    if (body.to !== 'team') { r.status = 'sent'; r.sent_at = new Date().toISOString(); }
    return { ok: true, sample: true };
  }
  if (name === 'report.skip') {
    const r = report(); if (!r) throw new ApiError('There is no unsent report for that period (a sent report is frozen).', 400);
    r.status = 'skipped'; return { ok: true, skipped: true, sample: true };
  }
  /* How we read it (pages/reports/panel.js makeActions): draft, save and approve, as the worker answers them */
  if (name === 'read.draft' || name === 'read.save' || name === 'read.approve') {
    const r = w.reports.find(x => x.act_id === body.act && x.period === body.period && x.period_start === body.start);
    if (!r) throw new ApiError('No report for that period', 400);
    const k = body.act + '|' + body.period + '|' + body.start;
    if (name === 'read.draft') {
      const t = (w.summaries[k] || 'A quiet ' + (body.period === 'monthly' ? 'month' : 'week') + ': sales held with spend, MER near plan.') + (body.notes ? '\n' + String(body.notes).trim() : '');
      w.reads[k] = t; r.read_status = 'drafted';
      return { ok: true, sample: true, status: 'drafted', draft: t, read_text: t };
    }
    const t = String(body.text || '').trim();
    if (!t) throw new ApiError('Write how we read it first.', 400);
    w.reads[k] = t;
    if (name === 'read.save') { if (r.read_status !== 'approved') r.read_status = 'drafted'; return { ok: true, sample: true, status: r.read_status }; }
    r.read_status = 'approved';
    if (body.send) { r.status = 'sent'; r.sent_at = new Date().toISOString(); }
    return { ok: true, sample: true, status: 'approved', sent: !!body.send };
  }
  /* a held client message answered in place (Approvals) or from Notifications: it leaves the queue */
  if (name === 'notices.done') { const n = w.notices.find(x => x.id === body.id); if (n) { n.state = 'done'; n.answer = body.answer || 'done'; } return { ok: true, sample: true }; }
  return { ok: true, sample: true };
}
