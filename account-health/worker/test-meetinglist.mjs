/* node test-meetinglist.mjs. 2026-12-06 Locus audit C-22 and C-23 (plus the review of PR #546): the agency's meeting
 * list (GET /api/meetings) holds team and client calls only, never a hiring interview, a sales demo or a personal call;
 * the model's kind is never enough on its own; the team is exact addresses; a recording not read yet stays visible. */
import assert from 'node:assert/strict';
import { agencyMeeting, onTeam, personName, callRow, clientDomainsOf } from './src/meetings.js';

let pass = 0, fail = 0;
const ok = (name, fn) => { try { fn(); pass++; console.log('ok   ' + name); } catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + e.message); } };
const att = list => JSON.stringify(list.map(email => ({ email })));
const notes = ids => JSON.stringify({ brands: ids.map(brand_id => ({ brand_id, items: [] })) });
const CTX = { clientDomains: clientDomainsOf({ 'james@darteegolf.com': {}, 'nick@gmail.com': {}, 'fela@iceandgold.com': {} }) };
const COLE = 'cole@go-mobius-digital.com', AHSAN = 'ahsan@go-mobius-digital.com';

ok('client domains come from the client logins, free mail left out', () => {
  assert.deepEqual(CTX.clientDomains.sort(), ['darteegolf.com', 'iceandgold.com']);
});
ok('hiring, demo and personal titles never show, whatever the model called them', () => {
  assert.equal(agencyMeeting({ title: 'Mobius Digital Media Buyer (Raheel Hussain)', kind: 'internal', attendees_json: att([COLE]) }, CTX), false);
  assert.equal(agencyMeeting({ title: 'Orane and Cole Wetzler DEMO Call', kind: 'client_call', attendees_json: att([COLE, 'orane@prospect.com']) }, CTX), false);
  assert.equal(agencyMeeting({ title: 'Interview: designer', kind: 'internal', attendees_json: att([COLE, AHSAN]) }, CTX), false);
});
ok('the kind alone is never enough: a client_call about Lucky alone, or with no brand and no client, is left out', () => {
  assert.equal(agencyMeeting({ title: "Lucky's BF Prep", kind: 'client_call', notes_json: notes(['brand_lucky_golf']), attendees_json: att([COLE, 'arin@luckygolf.com']) }, CTX), false);
  assert.equal(agencyMeeting({ title: 'Rob & Cole | Apparel talk', kind: 'client_call', attendees_json: att([COLE, 'rob@gmail.com']) }, CTX), false);
  assert.equal(agencyMeeting({ title: 'Raheel & Cole', kind: 'internal', attendees_json: att([COLE, 'raheel@gmail.com']) }, CTX), false);
  assert.equal(agencyMeeting({ title: 'Kickoff', kind: 'kickoff', attendees_json: att([COLE]) }, CTX), false, 'Cole alone is not a client call');
  assert.equal(agencyMeeting({ title: 'Notes', kind: 'other', attendees_json: att(['cole.wetzler@gmail.com']) }, CTX), false, "Cole's personal address alone");
});
ok('team and client calls stay', () => {
  assert.equal(agencyMeeting({ title: 'Monday call', kind: 'monday_call' }, CTX), true);
  assert.equal(agencyMeeting({ title: 'Bonk weekly', kind: 'client_call', notes_json: notes(['brand_bonk_golf']) }, CTX), true);
  assert.equal(agencyMeeting({ title: 'Ads sync', kind: 'other', notes_json: notes(['brand_bonk_golf']) }, CTX), true, 'about a client brand');
  assert.equal(agencyMeeting({ title: 'Cole and Ahsan', kind: 'internal', attendees_json: att([COLE, AHSAN, 'radheshgowd@gmail.com']) }, CTX), true, 'team only');
});
ok('a client on the call keeps it, even with "demo" or "private" in the title or kind other with no brand', () => {
  assert.equal(agencyMeeting({ title: 'Dartee private sale demo', kind: 'other', attendees_json: att([COLE, 'james@darteegolf.com']) }, CTX), true);
  assert.equal(agencyMeeting({ title: 'Chat', kind: 'other', attendees_json: att([COLE, 'fela@iceandgold.com']) }, CTX), true);
});
ok('re-check: Lucky logins are not client domains; a call naming a client brand is kept whatever the title', () => {
  const live = { 'cole@luckygolf.com': { brands: ['brand_lucky_golf'] }, 'dan@luckygolf.com': { brands: ['brand_lucky_golf'] }, 'admin@hq.luckygolf.com': { brands: ['brand_lucky_golf'] },
    'james@darteegolf.com': { brands: ['brand_dartee'] } };
  const doms = clientDomainsOf(live);
  assert.ok(!doms.includes('luckygolf.com') && !doms.includes('hq.luckygolf.com'), 'own-brand logins skipped');
  assert.ok(doms.includes('darteegolf.com'));
  const ctx = { clientDomains: doms };
  assert.equal(agencyMeeting({ title: "Lucky's BF Prep", kind: 'client_call', attendees_json: att([COLE, 'dan@luckygolf.com']) }, ctx), false, "Lucky's own call");
  assert.equal(agencyMeeting({ title: 'Dartee private sale', kind: 'client_call', notes_json: notes(['brand_dartee']), attendees_json: att([COLE, 'justin.d@gmail.com']) }, ctx), true, 'Gmail client, notes name Dartee');
  assert.equal(agencyMeeting({ title: 'Private sale plan', kind: 'other', brand_id: 'brand_dartee', attendees_json: att([COLE]) }, ctx), true, 'row names a client brand');
});
ok('a recording not read yet (new or error, no kind) stays visible', () => {
  assert.equal(agencyMeeting({ title: 'Recording', kind: null, status: 'error' }, CTX), true);
  assert.equal(agencyMeeting({ title: 'Recording', kind: null, status: 'new' }, CTX), true);
});
ok('the team is exact addresses on the Mobius domain or the roster, never a prefix', () => {
  assert.equal(onTeam({ email: 'radheshgowd@gmail.com' }), true);
  assert.equal(onTeam({ email: 'hamzazulfiqar000@gmail.com' }), true);
  assert.equal(onTeam({ email: 'cole@darteegolf.com' }), false);
  assert.equal(onTeam({ email: 'william@anybrand.com' }), false);
  assert.equal(onTeam({ email: 'ravo.fan@gmail.com' }), false);
  assert.equal(onTeam({ email: 'james@darteegolf.com' }), false);
});
ok('names are tidied, teammates are not listed as "with"', () => {
  assert.equal(personName({ email: 'james.smith2@x.com' }), 'James Smith');
  assert.equal(personName({ displayName: 'Justin Lee', email: 'j@x.com' }), 'Justin Lee');
  const row = callRow({ id: 'm', title: 't', attendees_json: att(['radheshgowd@gmail.com', 'justin@darteegolf.com']), notes_json: null, result_json: null });
  assert.deepEqual(row.with, ['Justin']);
});

console.log(`meetinglist: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
