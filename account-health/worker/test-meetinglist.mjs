/* node test-meetinglist.mjs. 2026-12-06 Locus audit C-22 and C-23: the agency's meeting list (GET /api/meetings) holds
 * team and client calls only, never a hiring interview, a sales demo or a personal call; teammates with no work address
 * are still the team; a person's name is tidied, never a raw mailbox. */
import assert from 'node:assert/strict';
import { agencyMeeting, onTeam, personName, callRow } from './src/meetings.js';

let pass = 0, fail = 0;
const ok = (name, fn) => { try { fn(); pass++; console.log('ok   ' + name); } catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + e.message); } };
const att = list => JSON.stringify(list.map(email => ({ email })));
const notes = ids => JSON.stringify({ brands: ids.map(brand_id => ({ brand_id, items: [] })) });

ok('hiring, demo and personal titles never show, whatever the model called them', () => {
  assert.equal(agencyMeeting({ title: 'Mobius Digital Media Buyer (Raheel Hussain)', kind: 'internal', attendees_json: att(['cole@go-mobius-digital.com']) }), false);
  assert.equal(agencyMeeting({ title: 'Orane and Cole Wetzler DEMO Call', kind: 'client_call' }), false);
  assert.equal(agencyMeeting({ title: 'Interview: designer', kind: 'internal' }), false);
});
ok('team and client calls stay', () => {
  assert.equal(agencyMeeting({ title: 'Monday call', kind: 'monday_call' }), true);
  assert.equal(agencyMeeting({ title: 'Bonk weekly', kind: 'client_call' }), true);
  assert.equal(agencyMeeting({ title: 'Ads sync', kind: 'other', notes_json: notes(['brand_bonk_golf']) }), true, 'about a client brand');
  assert.equal(agencyMeeting({ title: 'Cole and Ahsan', kind: 'internal', attendees_json: att(['cole@go-mobius-digital.com', 'ahsan@go-mobius-digital.com', 'radheshgowd@gmail.com']) }), true, 'everyone on the team');
});
ok('a call with an outside person and no client brand is left out (Raheel & Cole); Lucky alone is the owner\'s own brand', () => {
  assert.equal(agencyMeeting({ title: 'Raheel & Cole', kind: 'internal', attendees_json: att(['cole@go-mobius-digital.com', 'raheel@gmail.com']) }), false);
  assert.equal(agencyMeeting({ title: "Lucky's BF Prep", kind: 'other', notes_json: notes(['brand_lucky_golf']), attendees_json: att(['cole@go-mobius-digital.com', 'arin@luckygolf.com']) }), false);
  assert.equal(agencyMeeting({ title: 'No people', kind: 'other' }), false);
});
ok('teammates with no work address are the team; names are tidied', () => {
  assert.equal(onTeam({ email: 'radheshgowd@gmail.com' }), true);
  assert.equal(onTeam({ email: 'hamzazulfiqar000@gmail.com' }), true);
  assert.equal(onTeam({ email: 'james@darteegolf.com' }), false);
  assert.equal(personName({ email: 'james.smith2@x.com' }), 'James Smith');
  assert.equal(personName({ displayName: 'Justin Lee', email: 'j@x.com' }), 'Justin Lee');
  const row = callRow({ id: 'm', title: 't', attendees_json: att(['radheshgowd@gmail.com', 'justin@darteegolf.com']), notes_json: null, result_json: null });
  assert.deepEqual(row.with, ['Justin']);
});

console.log(`meetinglist: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
