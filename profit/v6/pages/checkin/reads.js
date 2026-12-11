/* Buying check-in: the reads (GET only, through reads.js load()). One function per part of account-health
   GET /api/buying-checkin (docs/handoffs/buying-page-contract.md):
     readChips          the brand tiles                         /api/buying-checkin
     readCalls          store, goal and the account list        ?act=&slot=
     readCamp           one campaign's See why                  ?act=&part=camp&id=
     readLaunch         launching and creative                  ?act=&part=launch
     readChannels       one tile per channel                    ?act=&part=channels
     readChanges        what changed                            ?act=&part=changes
     readScore          how past calls turned out               ?act=&part=score
     readNow            the afternoon: today so far, budgets    ?act=&part=now
   Owner only. The sample world answers from sample.js and sends nothing. */
import { isSample } from '../../data.js';
import { load } from '../../reads.js';
import { sampleChips, sampleCalls, sampleCamp, sampleLaunch, sampleChannels, sampleChanges, sampleScore, sampleNow } from './sample.js';

const wait = (ms = 40) => new Promise(r => setTimeout(r, ms));
const enc = encodeURIComponent;
const BASE = '/api/buying-checkin';
const part = (act, p, extra = '', fresh = false) => BASE + '?act=' + enc(act) + '&part=' + p + extra + (fresh ? '&fresh=1' : '');
const get = (path, maxAge, fresh) => load(path, 'ah', { maxAge: fresh ? 0 : maxAge, fresh });
const sample = async (fn, ms) => { await wait(ms); return { data: fn(), error: null }; };

export async function readChips({ fresh = false } = {}) {
  if (isSample()) return sample(() => sampleChips());
  return get(BASE + (fresh ? '?fresh=1' : ''), 5 * 60e3, fresh);
}
export async function readCalls(act, slot, { fresh = false } = {}) {
  if (isSample()) return sample(() => sampleCalls(act, slot));
  return get(BASE + '?act=' + enc(act) + (slot ? '&slot=' + enc(slot) : '') + (fresh ? '&fresh=1' : ''), 30e3, fresh);
}
export async function readCamp(act, id, { fresh = false } = {}) {
  if (isSample()) return sample(() => sampleCamp(act, id), 120);
  return get(part(act, 'camp', '&id=' + enc(id), fresh), 5 * 60e3, fresh);
}
export async function readLaunch(act, { fresh = false } = {}) {
  if (isSample()) return sample(() => sampleLaunch(act), 120);
  return get(part(act, 'launch', '', fresh), 2 * 60e3, fresh);
}
export async function readChannels(act, { fresh = false } = {}) {
  if (isSample()) return sample(() => sampleChannels(act), 140);
  return get(part(act, 'channels', '', fresh), 10 * 60e3, fresh);
}
export async function readChanges(act, { fresh = false } = {}) {
  if (isSample()) return sample(() => sampleChanges(act), 160);
  return get(part(act, 'changes', '', fresh), 5 * 60e3, fresh);
}
export async function readScore(act, { fresh = false } = {}) {
  if (isSample()) return sample(() => sampleScore(act), 180);
  return get(part(act, 'score', '', fresh), 10 * 60e3, fresh);
}
export async function readNow(act, { fresh = false } = {}) {
  if (isSample()) return sample(() => sampleNow(act), 160);
  return get(part(act, 'now', '', fresh), 3 * 60e3, fresh);
}
