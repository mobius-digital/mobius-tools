/* Approvals: the reads (GET only, through data.js read() and reads.js load()). The sample world answers from
   sample.js, so data.js is not edited. Reads two at a time, as the v5 bell does (a busy database never gets a
   burst from one person). A source that does not answer is left out and named; the page still draws.
     ah GET /api/briefs?act=all, /api/reports?act=all     the messages (v5 a-to-send)
     ah GET /api/draft-holds?act=all                      drafts whose numbers look incomplete
     ah GET /api/brands                                   client_channel per brand (raw: v5 reads `'client_channel' in b`)
     ah GET /api/buyer-list?act=all&ads=0                 ad suggestions waiting
     ah GET /api/production?act=all, /api/requests?act=all, /api/notices
   One message, opened (fresh, never a saved copy):
     ah GET /api/brief-client-post?act=&date=             the exact client post
     ah GET /api/report?act=&period=&start=               a report's summary
     ah GET /api/client-post/preview?act=                 the weekly post, when it is this report's
     ah GET /api/report-read?act=&period=&start=          How we read it, when the list did not carry read_status
     ah GET /api/slack-channels                           the channel's name for the confirm sheet */

import { read, isSample } from '../../data.js';
import { load, enc } from '../../reads.js';
import { sampleAnswers, sampleBrief, sampleReport, sampleRead, sampleChannelName } from './sample.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const data = r => (r && r.data) || null;

/** Every answer the page needs. -> { briefs, reports, holds, rawBrands, sampleChannels, calls, board, requests, notices } */
export async function loadApprovals({ fresh = false } = {}) {
  if (isSample()) {
    await wait(80);
    const calls = data(await load('/api/buyer-list?act=all&ads=0', 'ah', { maxAge: 60e3 }));
    return { ...sampleAnswers(), calls, asOf: Date.now() };
  }
  const o = { maxAge: 30e3, fresh };
  const [b, r] = await Promise.all([load('/api/briefs?act=all', 'ah', o), load('/api/reports?act=all', 'ah', o)]);
  const [h, br] = await Promise.all([load('/api/draft-holds?act=all', 'ah', o), load('/api/brands', 'ah', { maxAge: 5 * 60e3 })]);
  const [c, p] = await Promise.all([load('/api/buyer-list?act=all&ads=0', 'ah', { maxAge: 60e3, fresh }), load('/api/production?act=all', 'ah', { maxAge: 60e3, fresh })]);
  const [q, n] = await Promise.all([load('/api/requests?act=all', 'ah', { maxAge: 60e3, fresh }), load('/api/notices', 'ah', { maxAge: 60e3, fresh })]);
  const answers = { briefs: data(b), reports: data(r), holds: data(h) || { holds: [] }, rawBrands: (data(br) && data(br).brands) || null,
    calls: data(c), board: data(p), requests: data(q), notices: data(n) && Array.isArray(data(n).bell) ? data(n) : null };
  await fillReads(answers);
  /* the page's one stamp is the oldest read behind it, not the time the page opened */
  const at = Math.min(...[b, r, h, c, p, q, n].filter(x => x && x.data && Number.isFinite(+x.asOf) && +x.asOf > 0).map(x => +x.asOf));
  answers.asOf = Number.isFinite(at) ? at : null;
  return answers;
}

/* An older server sends no read_status: read it for the newest waiting report of each brand, one at a time (v5
   a-to-send load); the rest say "Needs how we read it". */
async function fillReads(a) {
  const rows = (a.reports && a.reports.rows) || [];
  if (!rows.length || rows.some(x => 'read_status' in x)) return;
  const newest = new Map();
  for (const x of rows) {
    if (x.status !== 'draft' && x.status !== 'error') continue;
    const n = newest.get(x.act_id);
    if (!n || String(x.period_start) > String(n.period_start)) newest.set(x.act_id, x);
  }
  for (const x of rows) x.read_status = null;
  for (const x of newest.values()) {
    try {
      const rd = await readStatus({ act_id: x.act_id, period: x.period, day: x.period_start });
      const st = (rd && rd.status) || 'none';
      /* approved with no words is not approved (v5 readApproved) */
      x.read_status = st === 'approved' && !String(rd.read_text || '').trim() ? 'none' : st;
    }
    catch { x.read_status = null; }
  }
}

/** How we read it for one report. Throws when the server does not answer. */
export async function readStatus(i) {
  if (isSample()) return sampleRead(i);
  const r = await read(`/api/report-read?act=${enc(i.act_id)}&period=${enc(i.period)}&start=${enc(i.day)}`, { worker: 'ah', fresh: true, maxAge: 0 });
  if (r && r.error) throw new Error(r.error);
  return r || { status: 'none' };
}
/** The exact client post for a daily update: { sent, text, editable, edited }. */
export async function readBrief(i) {
  if (isSample()) { await wait(60); return sampleBrief(i); }
  return read(`/api/brief-client-post?act=${enc(i.act_id)}&date=${enc(i.day)}`, { worker: 'ah', fresh: true, maxAge: 0 });
}
/** A report's summary and, for the brand's newest weekly, the exact weekly post: { summary, post }. */
export async function readReport(i) {
  if (isSample()) { await wait(60); return sampleReport(i); }
  const act = enc(i.act_id);
  const rep = await read(`/api/report?act=${act}&period=${enc(i.period)}&start=${enc(i.day)}`, { worker: 'ah', fresh: true, maxAge: 0 });
  let post = null;
  /* the exact weekly post is built only for the brand's newest weekly report: use it only when it is this one */
  if (i.period === 'weekly') {
    try { const p = await read('/api/client-post/preview?act=' + act, { worker: 'ah', fresh: true, maxAge: 0 }); if (p && p.weekly && p.weekly.start === i.day) post = p.weekly.text || null; }
    catch { post = null; }
  }
  return { summary: (rep && rep.summary) || '', post };
}
/** The client channel's name ('#name') or null when it cannot be told. */
export async function channelName(i) {
  if (isSample()) return sampleChannelName(i.act_id);
  if (!i.channel) return null;
  if (/^#/.test(i.channel)) return i.channel;
  const r = await load('/api/slack-channels', 'ah', { maxAge: 30 * 60e3 });
  const c = ((r.data && r.data.channels) || []).find(x => x.id === i.channel || x.name === i.channel);
  return c ? '#' + c.name : /^[CGD][A-Z0-9]{6,}$/.test(i.channel) ? null : '#' + i.channel;
}
