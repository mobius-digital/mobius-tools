/* Send, Edit and Do not send for one waiting client message: the writes and the rules, no DOM (tests/approvals.mjs).
   The same calls and bodies as v5 a-to-send/_send.js, through write.js names only:
     brief.send     { act, date }                 Send: posts in the client channel, as the owner
     brief.send     { act, date, to: 'team' }     a brand with no client channel: post in its team channel
     brief.skip     { act, date }                 Do not send
     brief.post     { act, date, text }           save a hand edit of the client post (Edit)
     brief.post     { act, date, text: '', reset: true }   back to the built post
     report.send    { act, period, start }        Send (only once How we read it is approved)
     brief.send / report.send with anyway: true    an old one, after the person pressed Send anyway (the server refuses
                                                   an old one without it, and a brand with sends off always)
     report.send    { act, period, start, to: 'team' }
     report.skip    { act, period, start }        Do not send
     (a report's words are its read, edited and approved on the brand's Reports page; report.summary, which wrote
      past that flow, is gone: WRITES-25)
   An answer with `error` in a 200 body is a failure: it throws the server's words. */

import { write } from '../../write.js';
import { readApproved, reportsHref } from './model.js';

const checked = j => { if (j && j.error) throw Object.assign(new Error(String(j.error)), { answer: j }); return j; };

/** The writes for one item. send defaults to write.js write (a test may pass its own). */
export function makeSend(i, { send = write } = {}) {
  const brief = i.kind === 'brief';
  const key = brief ? { act: i.act_id, date: i.day } : { act: i.act_id, period: i.period, start: i.day };
  return {
    send: async ({ team = false, anyway = false } = {}) => checked(await send(brief ? 'brief.send' : 'report.send', team ? { ...key, to: 'team' } : anyway ? { ...key, anyway: true } : { ...key })),
    skip: async () => checked(await send(brief ? 'brief.skip' : 'report.skip', { ...key })),
    savePost: async text => checked(await send('brief.post', { act: i.act_id, date: i.day, text: String(text == null ? '' : text) })),
    resetPost: async () => checked(await send('brief.post', { act: i.act_id, date: i.day, text: '', reset: true })),
  };
}

/** What Send does for this item. read: the report's read (or the item's own), channel: { known, has }.
    -> { go: 'reports', href } a report whose read is not approved opens the brand's Reports page on that period
       { go: 'team' }            a brand with no client channel: the one thing it can do is post in its team channel
       { go: 'team', off: true } a brand with sends off: the same, only the team post (internal, never the client)
       { go: 'send', twice }     twice when the numbers look held: the first press only asks again */
export function sendPlan(i, { brands = [], read } = {}) {
  if (i.kind === 'report' && !readApproved(read !== undefined ? read : i.read)) return { go: 'reports', href: reportsHref(i, brands) };
  if (i.sendsOff) return { go: 'team', off: true };
  if (i.none) return { go: 'team' };
  return { go: 'send', twice: !!i.hold || !!i.stale, anyway: !!i.stale };
}
/** Why the first press only asks again: held numbers, or an old one (Send anyway). */
export function askWhy(i) {
  const parts = [];
  if (i.stale) parts.push((i.kind === 'brief' ? 'This daily update is for a day ' : 'This report covers a period that ended ') + i.stale + ' days ago');
  if (i.hold) parts.push(i.hold);
  return parts.join('. ') + '. Tap Send anyway to send it as it is.';
}

/** One Send button's presses (v5 askTwice): a held item answers { ask: true } on the first press and sends on the
    second; anything else sends on the first. A report that is not approved writes nothing and answers
    { open: href }. -> press() resolves { ask } | { open } | { sent, answer } */
export function sender(i, { brands = [], read, send = write } = {}) {
  const plan = sendPlan(i, { brands, read });
  const w = makeSend(i, { send });
  let asked = false;
  return {
    plan,
    get asked() { return asked; },
    async press() {
      if (plan.go === 'reports') return { open: plan.href };
      if (plan.go === 'send' && plan.twice && !asked) { asked = true; return { ask: true }; }
      const answer = await w.send({ team: plan.go === 'team', anyway: !!plan.anyway && asked });
      return { sent: true, team: plan.go === 'team', answer };
    },
  };
}

/** Slack text as parts for the screen: *bold* and <url|label> as the label. Never HTML from the server.
    -> [{ t: 'text'|'b'|'u', s }] */
export function slackParts(t) {
  const out = [];
  const re = /<([^>|]+)\|([^>]+)>|<([^>]+)>|\*([^*\n]+)\*/g;
  let at = 0, m;
  const s = String(t || '');
  while ((m = re.exec(s))) {
    if (m.index > at) out.push({ t: 'text', s: s.slice(at, m.index) });
    if (m[2]) out.push({ t: 'u', s: m[2] });
    else if (m[3]) out.push({ t: 'text', s: m[3] });
    else out.push({ t: 'b', s: m[4] });
    at = re.lastIndex;
  }
  if (at < s.length) out.push({ t: 'text', s: s.slice(at) });
  return out;
}

/** A busy guard for a write button: while one press is running, another press does nothing and answers
    { busy: true }. The kit button's aria-disabled does not stop a click, so every write button on the page goes
    through this (Send, Post in the team channel, Save then send, Save only, Back to the built post, Do not send). */
export function once(fn) {
  let busy = false;
  return async (...args) => {
    if (busy) return { busy: true };
    busy = true;
    try { return await fn(...args); } finally { busy = false; }
  };
}
/** The click handlers' write paths, each behind once(): the page listens with exactly these. */
export const pressOnce = s => once(() => s.press());
export function editOnce(i, { send = write } = {}) {
  const w = makeSend(i, { send });
  return once(({ text, reset = false } = {}) => (reset ? w.resetPost() : w.savePost(text)));
}
export function skipOnce(i, { send = write, confirm = async () => true } = {}) {
  return once(async () => {
    if (!(await confirm())) return { cancelled: true };
    return makeSend(i, { send }).skip();
  });
}
