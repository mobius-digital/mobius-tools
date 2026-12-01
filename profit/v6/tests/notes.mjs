// node tests/notes.mjs (from profit/v6). Send a note and the Agency > Notes inbox: what a note carries, the body the
// write sends (no identity keys, a client must be on its brand), CLIENT ISOLATION (a client sees only the notes it sent
// on its own brands, in the short shape), the inbox groups and counts, the two named writes, sample mode sends nothing
// and keeps the note in this tab, the menu line is the team's.
import assert from 'node:assert/strict';
import { ok, done, useFixtures, NL } from './_fixtures.mjs';
import { setSession, session } from '../session.js';
import { WRITES, setWriter } from '../write.js';
import { setReader } from '../data.js';
import { lineOf, canOpen } from '../menu.js';
import { APP_VERSION } from '../config.js';
import { noteContext, noteBody, BODY_KEYS, canSee, visibleNotes, inbox, pageLabel, whoLine, STATUS_WORD, nightLine } from '../pages/notes/model.js';
import { baseNotes } from '../pages/notes/sample.js';

/* sessionStorage for the sample store */
const MEM = new Map();
globalThis.sessionStorage = { getItem: k => (MEM.has(k) ? MEM.get(k) : null), setItem: (k, v) => MEM.set(k, String(v)), removeItem: k => MEM.delete(k) };

const NOW = Date.parse('2026-12-01T18:00:00Z');   // noon Central
const notes = baseNotes(NOW);
const client = { role: 'client', email: 'sam@example.com', brands: [NL] };
const team = { role: 'team', email: 'alex@example.com', brands: [] };

await ok('the context: page, label, brand, role, person, time, build and screen', async () => {
  await useFixtures();
  const s = setSession({ brand: NL });
  const c = noteContext({ route: { view: 'brand', brand: 'northlake-golf', line: 'ads', tab: 'meta' }, session: s, hash: '#/brand/northlake-golf/ads/meta?panel=roas', now: NOW, viewport: '1440x900' });
  assert.equal(c.page, '#/brand/northlake-golf/ads/meta');
  assert.equal(c.page_label, 'Ads > Meta');
  assert.equal(c.act, NL); assert.equal(c.brand_name, 'Northlake Golf');
  assert.equal(c.role, 'owner'); assert.equal(c.email, 'sam@example.com'); assert.equal(c.user, 'Sam Rivera');
  assert.equal(c.at, '2026-12-01T18:00:00.000Z'); assert.equal(c.version, APP_VERSION); assert.equal(c.viewport, '1440x900');
  assert.equal(pageLabel({ line: 'home', tab: 'index' }), 'Home');
  assert.equal(pageLabel({ line: 'notes', tab: 'index' }), 'Notes');
});

await ok('the body carries only the allowed keys: never who sent it, the role or the time', () => {
  const c = { page: '#/brand/x/home/index', page_label: 'Home', act: NL, role: 'client', email: 'sam@example.com', user: 'Sam', at: 'x', version: 'v', viewport: '1x1' };
  const { body } = noteBody(c, '  The chart is cut off.  ', 'data:image/jpeg;base64,AAAA');
  assert.deepEqual(Object.keys(body).sort(), ['act', 'page', 'page_label', 'shot', 'text', 'version', 'viewport']);
  for (const k of Object.keys(body)) assert.ok(BODY_KEYS.includes(k), k);
  assert.equal(body.text, 'The chart is cut off.');
  assert.ok(!('shot' in noteBody(c, 'x', null).body), 'no picture = no key');
});

await ok('the body refuses: empty text, too long, a client with no brand; the team may send from an agency page', () => {
  const c = { page: '#/agency/all/notes/index', page_label: 'Notes', act: null, role: 'client' };
  assert.equal(noteBody(c, '   ').error, 'Write what should change first.');
  assert.match(noteBody(c, 'x'.repeat(4001)).error, /under 4000/);
  assert.equal(noteBody(c, 'x').error, 'Pick your brand first.');
  const t = noteBody({ ...c, role: 'team' }, 'Present mode should hide the button.');
  assert.ok(t.body && !('act' in t.body));
});

await ok('CLIENT ISOLATION: a client sees only the notes it sent, on its own brand, in the short shape', () => {
  const seen = visibleNotes(notes, client);
  assert.deepEqual(seen.map(n => n.id).sort(), ['n_s01', 'n_s06', 'n_s08']);
  const raw = JSON.stringify(seen);
  for (const bad of ['riley@', 'Riley', 'Dana', 'Harbor', 'alex@', 'Alex', 'pr_url', 'github', 'email', 'sam@example.com', 'night']) assert.ok(!raw.includes(bad), 'leaked ' + bad);
  assert.ok(!canSee(notes.find(n => n.id === 'n_s05'), client), "the owner's agency note (same email, no brand) is not the client's");
  assert.ok(!canSee({ ...notes[0], act_id: 'brand_harbor_and_pine' }, client), 'its own email on another brand is not shown');
  assert.ok(!canSee(null, client));
});

await ok('the team sees every note with who sent it', () => {
  const seen = visibleNotes(notes, team);
  assert.equal(seen.length, notes.length);
  assert.equal(whoLine(notes[0]), 'Sam Rivera · Client · Northlake Golf');
  assert.equal(whoLine(notes[4]), 'Sam Rivera · Owner · Agency');
});

await ok('the inbox: today, open, all; grouped by page, pages with a client note first; counts per status', () => {
  const today = '2026-12-01';
  const t = inbox(notes, { view: 'today', today });
  assert.equal(t.total, 5);
  assert.equal(t.groups[0].label, 'Ads > Meta', 'two client notes');
  assert.deepEqual(t.groups.map(g => g.notes.length), [2, 1, 1, 1]);
  assert.equal(t.counts.new, 5);
  const o = inbox(notes, { view: 'open', today });
  assert.equal(o.total, 6); assert.equal(o.counts.fixing, 1);
  const a = inbox(notes, { view: 'all', today });
  assert.equal(a.total, 8); assert.equal(a.counts.fixed, 1); assert.equal(a.counts.wont_fix, 1);
  assert.equal(STATUS_WORD.wont_fix, "Won't fix");
});

await ok('two named writes, to account-health, nothing else', () => {
  /* the verbs and paths, read off the list (the readonly test holds the reviewed copy) */
  const of = n => [WRITES[n].worker, Object.values(WRITES[n])[1], WRITES[n].path].join(' ');
  assert.equal(of('notes.send'), 'ah POST /api/notes');
  assert.equal(of('notes.status'), 'ah PUT /api/notes/status');
});

await ok('sample mode: sending goes through write() (which sends nothing) and the note is kept in this tab; a status too', async () => {
  await useFixtures();
  let net = 0;
  globalThis.fetch = async () => { net++; throw new Error('no network'); };
  setWriter(null);
  const { sendNote, setNoteStatus, loadNotes } = await import('../pages/notes/reads.js');
  const before = (await loadNotes({})).notes.length;
  const r = await sendNote({ page: '#/brand/northlake-golf/home/index', page_label: 'Home', act: NL, text: 'A new note.' }, { role: 'owner', email: 'sam@example.com', user: 'Sam Rivera', brand_name: 'Northlake Golf' });
  assert.ok(r.ok && r.note.id);
  const after = (await loadNotes({})).notes;
  assert.equal(after.length, before + 1);
  await setNoteStatus(r.note.id, 'fixed', 'Done.');
  assert.equal((await loadNotes({})).notes.find(n => n.id === r.note.id).status, 'fixed');
  assert.equal(net, 0, 'no network call');
});

await ok('sample mode as a client: the inbox read is held to its own notes', async () => {
  await useFixtures({ role: 'client' });
  setSession({ me: { ...session().me, role: 'client' }, brands: session().brands.filter(b => b.id === NL) });
  const { loadNotes } = await import('../pages/notes/reads.js');
  const list = (await loadNotes({})).notes;
  assert.ok(list.length >= 3);
  assert.ok(list.every(n => n.act_id === NL && !('email' in n) && !('name' in n)), 'own brand, short shape');
  setReader(null);
});

await ok('the menu line is the team inbox; a client cannot open it', () => {
  const l = lineOf('notes');
  assert.equal(l.view, 'agency');
  assert.ok(canOpen(l, 'team')); assert.ok(canOpen(l, 'owner')); assert.ok(!canOpen(l, 'client'));
});

await ok('the sheet says when the fix run reads the note', () => {
  assert.match(nightLine(Date.parse('2026-12-01T18:00:00Z')), /Tonight at 9pm Central/);
  assert.match(nightLine(Date.parse('2026-12-02T04:00:00Z')), /tomorrow at 9pm/);
});

done('notes');
