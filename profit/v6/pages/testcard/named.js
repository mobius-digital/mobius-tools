/* Tests: the named test records (account-health abtests.js). Everyone with the brand reads them; the team names a test,
   marks it read and stops tracking it through write.js ('tests.save', 'tests.read', 'tests.remove'). An app record
   only: nothing here touches Meta, Google, TikTok or Klaviyo.
   The sample world (?sample=1) answers from an in-memory store seeded with three believable tests for Northlake Golf
   (one Ready to read, one Read with its takeaway, one Running); a sample write goes through write() (which sends
   nothing) and then changes this store, so the flow can be tried and nothing live is touched. */

import { read, isSample, sampleToday } from '../../data.js';
import { write } from '../../write.js';
import { addDay } from './verdict.js';

const enc = encodeURIComponent;

/** The brand's named tests. -> { tests: [...], error } (a failed read is a note on the page, never an empty list
    that looks like "nothing named"). */
export async function loadNamed(act) {
  if (!act) return { tests: [], error: null };
  if (isSample()) return { tests: sampleList(act), error: null };
  try {
    const j = await read('/api/abtests?act=' + enc(act), { worker: 'ah', maxAge: 0, fresh: true });
    return { tests: (j && j.tests) || [], error: null };
  } catch (e) {
    return { tests: [], error: (e && e.message) || 'did not load' };
  }
}
/** Map(test_key -> record). */
export const byKey = list => new Map((list || []).map(t => [t.test_key, t]));

/** Name a test, or change its question or read day. body: { act, test_key, platform, level, object_name, question, read_on } */
export async function saveNamed(body) {
  const j = await write('tests.save', body);
  return j && j.sample ? { ok: true, test: sampleSave(body) } : j;
}
/** Mark read with a one line takeaway ({ act, id, takeaway }), or take it back ({ act, id, unread: true }). */
export async function markRead(body) {
  const j = await write('tests.read', body);
  return j && j.sample ? { ok: true, test: sampleRead(body) } : j;
}
/** Stop tracking ({ act, id }). The ads are untouched. */
export async function removeNamed(body) {
  const j = await write('tests.remove', body);
  if (j && j.sample) sampleRemove(body);
  return j;
}

/* ---------- the sample store ---------- */
const NL = 'brand_northlake_golf';
let STORE = null;
let SEQ = 0;
function seed() {
  const today = sampleToday();
  const ago = n => addDay(today, -n);
  const at = n => ago(n) + 'T15:00:00.000Z';
  return [
    { id: 't_s1', act_id: NL, test_key: 'meta:as_nl_test', platform: 'meta', level: 'ad set', object_name: 'Test | Hook A vs B',
      question: 'Does a question hook sell more than a claim hook?', read_on: ago(1), started: ago(9), takeaway: null, read_at: null, created_at: at(9), created_by: 'Ahsan' },
    { id: 't_s2', act_id: NL, test_key: 'meta:as_nl_cr', platform: 'meta', level: 'ad set', object_name: 'Creators | Shared pool',
      question: 'Do creator videos beat our studio videos for new buyers?', read_on: addDay(today, 5), started: ago(2), takeaway: null, read_at: null, created_at: at(2), created_by: 'Ahsan' },
    { id: 't_s3', act_id: NL, test_key: 'google:Search | Wedges|Test | Price vs spin headlines', platform: 'google', level: 'ad group', object_name: 'Test | Price vs spin headlines',
      question: 'Does leading with the price beat leading with spin?', read_on: ago(3), started: ago(17), takeaway: 'Price first won on sales. We kept the price headlines and paused the spin ones.',
      read_at: at(2), read_by: 'Cole', created_at: at(17), created_by: 'Cole' },
    { id: 't_s4', act_id: NL, test_key: 'klaviyo:c1', platform: 'klaviyo', level: 'campaign', object_name: 'Second belt half off',
      question: 'Does the offer in the subject beat the news in the subject?', read_on: null, started: null, takeaway: 'The offer in the subject won. Sale subjects now lead with the deal.',
      read_at: at(4), read_by: 'Cole', created_at: at(12), created_by: 'Cole' },
  ];
}
const store = () => (STORE || (STORE = seed()));
/* one plain line, like the server: no line breaks, a long dash becomes a comma */
const DASHES = new RegExp('\\s*[' + String.fromCharCode(0x2014, 0x2013) + ']\\s*', 'g');
export const oneLine = s => String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(DASHES, ', ').replace(/\s{2,}/g, ' ').trim();
/** Tests only: start the sample store over. */
export function resetSampleNamed() { STORE = null; SEQ = 0; }
export function sampleList(act) { return store().filter(t => t.act_id === act).map(t => ({ ...t })); }
function sampleSave(b) {
  const list = store();
  const cur = list.find(t => t.act_id === b.act && t.test_key === b.test_key);
  const now = new Date().toISOString();
  if (cur) { Object.assign(cur, { question: oneLine(b.question), started: b.started || cur.started, read_on: b.read_on || null, level: b.level || cur.level, object_name: b.object_name || cur.object_name, updated_at: now }); return { ...cur }; }
  const t = { id: 't_new' + ++SEQ, act_id: b.act, test_key: b.test_key, platform: b.platform, level: b.level || null, object_name: b.object_name || null,
    question: oneLine(b.question), read_on: b.read_on || null, started: b.started || null, takeaway: null, read_at: null, created_at: now, created_by: 'You' };
  list.unshift(t);
  return { ...t };
}
function sampleRead(b) {
  const t = store().find(x => x.id === b.id && x.act_id === b.act);
  if (!t) return null;
  if (b.unread) Object.assign(t, { takeaway: null, read_at: null, read_by: null });
  else Object.assign(t, { takeaway: oneLine(b.takeaway), read_at: new Date().toISOString(), read_by: 'You' });
  return { ...t };
}
function sampleRemove(b) { if (STORE) STORE = STORE.filter(t => !(t.id === b.id && t.act_id === b.act)); }
