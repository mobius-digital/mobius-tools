/* Offline checks that the send paths obey "What reaches me, by area" (notifyareas.js, wired 2026-12-06):
 *   nothing saved            = exactly what happened before the settings existed (DMs, bell rows, My day lines)
 *   Production "Nothing"     = no @mention DM, no changes asked DM, no reviewer bell row, no card comment line,
 *                              an assigned card stays on My day but out of the bell (nudge)
 *   "Only these": Mentions   = a mention gets through, a plain comment on your card does not
 *   Slack off, in the app on = no DM, the My day line still shows
 * Real code paths (prodwork addComment / decide, handoff tellHandoff, movelines lineItems, mywork forPerson, actions
 * actionTick) over an in-memory SQLite with Slack mocked.
 *   node test-notifyareas-wire.mjs      (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { allows, choiceFrom, saveAreas, allChoices, DEFAULTS, _test } from './src/notifyareas.js';
import { addComment, decide, ensureWork } from './src/prodwork.js';
import { tellHandoff } from './src/handoff.js';
import { lineItems } from './src/movelines.js';
import { forPerson, isPerson } from './src/mywork.js';
import { actionTick } from './src/actions.js';

const db = new DatabaseSync(':memory:');
const bindSql = sql => { let hi = 0; return sql.replace(/\?(\d*)/g, (_, n) => { if (n) { hi = Math.max(hi, +n); return ':p' + n; } hi++; return ':p' + hi; }); };
const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]).filter(([k]) => used.has(k))); };
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { const r = st().run(vals(args, sql)); return { meta: { changes: r.changes } }; } }; };
const env = { DB: { prepare: stmt, async batch(list) { for (const s of list) await s.run(); } }, OWNER_EMAIL: 'cole@go-mobius-digital.com' };
db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
db.exec(`CREATE TABLE p_br_batch (id TEXT PRIMARY KEY, act_id TEXT, num TEXT, title TEXT, stage TEXT, asana_gid TEXT, asana_url TEXT, asana_section TEXT, brief_url TEXT, asset_url TEXT, brief_text TEXT, verdict TEXT, asana_result TEXT, assignee_gid TEXT, source TEXT, created_at TEXT, updated_at TEXT)`);
db.exec(`INSERT INTO p_br_batch (id, act_id, num, title, stage, asana_section, created_at, updated_at) VALUES ('k1', 'brand_alpha', '48', 'Cold hands', 'production', 'Creative Studio', datetime('now'), datetime('now'))`);
await ensureWork(env);
db.exec(`UPDATE p_br_batch SET assignee_name = 'William Sampindi', board_stage = 'making' WHERE id = 'k1'`);

const WILL = 'william@go-mobius-digital.com', AHSAN = 'ahsan@go-mobius-digital.com', COLE = 'cole@go-mobius-digital.com';
let dms = [];
const d = {
  listBrands: async () => [{ act_id: 'brand_alpha', name: 'Alpha Golf', slack_channel: 'C_ALPHA' }],
  centralDate: () => '2026-12-06',
  slackApi: async (e, method, args) => {
    if (method === 'users.lookupByEmail') return { ok: true, user: { id: 'U_' + args.email.split('@')[0].toUpperCase() } };
    if (method === 'chat.postMessage') { dms.push(args.channel); return { ok: true, ts: '1' }; }
    return { ok: true };
  },
};
const reset = () => { dms = []; db.exec(`DELETE FROM settings WHERE key LIKE 'notifyAreas:%'`); };
const save = (email, areas) => saveAreas(env, email, areas);
const comment = (body, who = AHSAN, kind) => addComment(env, d, { id: 'k1', body, ...(kind ? { kind } : {}) }, who, null, { wait: true });
const askChanges = () => decide(env, d, { id: 'k1', ok: false, body: 'Make the logo bigger' }, AHSAN, null, { wait: true });

/* My day / bell inputs: William's comments as movelines gathers them, and his card on the board */
const today = '2026-12-06';
const person = { name: 'William', email: WILL, slack: 'U_WILLIAM' };
const L = comments => ({ today, comments, versions: {} });
const cm = (id, kind, body, by = 'Ahsan') => ({ id, batch_id: 'k1', act_id: 'brand_alpha', num: '48', title: 'Cold hands', assignee_name: 'William Sampindi', board_stage: 'making', kind, body, author_name: by, author_email: by.toLowerCase() + '@go-mobius-digital.com', created_at: '2026-12-06 09:00:00' });
const linesFor = (comments, choice) => lineItems(L(comments), person, { isPerson, choice }).filter(x => x.source === 'comments');
const g = areas => ({ today, brands: [], tasks: [{ id: 't1', status: 'open', owner: 'William', text: 'Write the brief', due: today, act_id: '' }],
  cards: [{ id: 'k1', board: 'making', assignee: 'William Sampindi', title: 'Cold hands', num: '48', due: today, act_id: 'brand_alpha' }], dismissed: [], areas });
const bellOf = r => r.items.filter(i => !i.done && !i.nudge);
const choiceOfWill = async () => (await allChoices(env))[WILL] || null;

let n = 0, bad = 0;
const check = async (name, fn) => { try { reset(); await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n   ', e.stack.split('\n').slice(0, 3).join('\n    ')); } };

await check('allows: nothing saved = what the path did before; a saved area decides; an area never saved keeps today', () => {
  assert.equal(allows(null, 'production', 'mentions', 'slack'), true);
  assert.equal(allows(null, 'production', 'comments', 'slack', false), false, 'a send that never existed stays off');
  const c = choiceFrom({ production: { get: [], in_app: true, slack: true }, saved: ['production'] });
  assert.equal(allows(c, 'production', 'mentions', 'in_app'), false);
  assert.equal(allows(c, 'tasks', 'due', 'slack'), true, 'tasks never saved: as today');
  assert.equal(allows(c, 'calendar', ['reminders', 'mine'], 'in_app'), true);
  assert.deepEqual(DEFAULTS.production, { get: ['assigned', 'mentions', 'approvals'], in_app: true, slack: true }, 'the page shows what really happens: mention DMs are on');
});

await check('a row saved before the wiring (no saved list): an area still on the first defaults reads as never saved', () => {
  const old = { production: { get: ['assigned', 'mentions', 'approvals'], in_app: true, slack: false }, tasks: { get: [], in_app: true, slack: false }, calendar: { get: ['mine', 'reminders'], in_app: true, slack: false } };
  assert.deepEqual(_test.savedIds(old), ['tasks']);
  const c = choiceFrom(old);
  assert.equal(allows(c, 'production', 'mentions', 'slack'), true, 'production untouched: the mention DM keeps going');
  assert.equal(allows(c, 'tasks', 'due', 'in_app'), false);
  assert.equal(choiceFrom({ production: { ...DEFAULTS.production, slack: false } }), null, 'only first defaults = nothing saved');
});

await check('save keeps the list of areas really chosen', async () => {
  await save(WILL, { calendar: { get: ['moved'] } });
  await save(WILL, { production: { get: ['mentions'] } });
  const raw = JSON.parse(db.prepare(`SELECT value FROM settings WHERE key = ?`).get(_test.keyOf(WILL)).value);
  assert.deepEqual(raw.saved.sort(), ['calendar', 'production']);
  const c = await choiceOfWill();
  assert.equal(allows(c, 'tasks', 'assigned', 'in_app'), true, 'tasks were never chosen');
});

await check('nothing saved = same as today: mention DM, changes asked DM, reviewer bell row, both My day lines, card in the bell; a plain comment tells nobody', async () => {
  await comment('@William can the glove be on the left?');
  assert.deepEqual(dms, ['U_WILLIAM'], 'the @mention DM');
  dms = [];
  await comment('Nice light on this one');
  assert.deepEqual(dms, [], 'a plain comment DMs nobody, as before');
  await askChanges();
  assert.deepEqual(dms, ['U_WILLIAM'], 'the changes asked DM to the maker');
  db.exec(`INSERT OR REPLACE INTO settings (key, value) VALUES ('automationRoles', '{"all":{"reviewer":"william@go-mobius-digital.com"}}')`);
  const h = await tellHandoff(env, { brand_id: 'brand_alpha', to: 'reviewer', card_id: 'k1', title: 'Card 48 has new ads to review' });
  assert.deepEqual(h.told, [WILL]);
  assert.equal(linesFor([cm('a', 'comment', '@William look')], null).length, 1, 'the tag line');
  assert.equal(linesFor([cm('b', 'change_request', 'bigger logo')], null).length, 1, 'the changes line');
  assert.equal(linesFor([cm('c', 'comment', 'nice light')], null).length, 0, 'no line for a plain comment');
  const r = forPerson(g(await allChoices(env)), person);
  assert.equal(bellOf(r).length, 2, 'the task and the card both reach the bell');
});

await check('Production "Nothing" stops the bell and Slack: no DMs, no reviewer row, no comment lines, the card quiet in the bell', async () => {
  await save(WILL, { production: { get: [], in_app: true, slack: true } });
  await comment('@William can the glove be on the left?');
  await askChanges();
  assert.deepEqual(dms, [], 'no mention DM, no changes asked DM');
  db.exec(`UPDATE p_notice SET state = 'done'`);
  db.exec(`INSERT OR REPLACE INTO settings (key, value) VALUES ('automationRoles', '{"all":{"reviewer":"william@go-mobius-digital.com"}}')`);
  const h = await tellHandoff(env, { brand_id: 'brand_alpha', to: 'reviewer', card_id: 'k1', title: 'Card 48 has new ads to review' });
  assert.deepEqual(h.told, [], 'no bell row');
  const c = await choiceOfWill();
  assert.equal(linesFor([cm('a', 'comment', '@William look'), cm('b', 'change_request', 'bigger logo')], c).length, 0);
  const r = forPerson(g(await allChoices(env)), person);
  const card = r.items.find(i => i.source === 'card');
  assert.ok(card && card.nudge && card.quiet === 'production', 'the card stays on My day, out of the bell');
  assert.deepEqual(bellOf(r).map(i => i.source), ['task'], 'tasks were not touched');
});

await check('"Only these": Mentions lets a mention through and blocks a comment; Comments picked lets it through', async () => {
  await save(WILL, { production: { get: ['mentions'], in_app: true, slack: true } });
  await comment('@William can the glove be on the left?');
  assert.deepEqual(dms, ['U_WILLIAM'], 'the mention');
  dms = [];
  await comment('Nice light on this one');
  assert.deepEqual(dms, [], 'the comment is blocked');
  let c = await choiceOfWill();
  assert.deepEqual(linesFor([cm('a', 'comment', '@William look')], c).map(x => x.text), ['Ahsan tagged you on card 48 "Cold hands"']);
  assert.equal(linesFor([cm('c', 'comment', 'nice light')], c).length, 0);
  await save(WILL, { production: { get: ['mentions', 'comments'] } });
  await comment('Nice light on this one');
  assert.deepEqual(dms, ['U_WILLIAM'], 'Comments picked: the maker hears about a plain comment');
  dms = [];
  await comment('Nice light, my own note', WILL);
  assert.deepEqual(dms, [], 'never about your own comment');
  c = await choiceOfWill();
  assert.deepEqual(linesFor([cm('c', 'comment', 'nice light')], c).map(x => x.text), ['Ahsan commented on card 48 "Cold hands"']);
});

await check('Slack off, in the app on: no DM, the My day lines and the bell still show', async () => {
  await save(WILL, { production: { get: ['assigned', 'mentions', 'approvals'], in_app: true, slack: false } });
  await comment('@William can the glove be on the left?');
  await askChanges();
  assert.deepEqual(dms, [], 'no Slack');
  const c = await choiceOfWill();
  assert.equal(linesFor([cm('a', 'comment', '@William look')], c).length, 1);
  assert.equal(linesFor([cm('b', 'change_request', 'bigger logo')], c).length, 1);
  const r = forPerson(g(await allChoices(env)), person);
  assert.equal(bellOf(r).length, 2, 'the card is still in the bell');
});

await check('the job switch still rules for anyone who never saved Production; a saved Production with Slack on decides for itself', async () => {
  db.exec(`INSERT OR REPLACE INTO settings (key, value) VALUES ('jobOn:cardCommentDm', 'off')`);
  await comment('@William look');
  assert.deepEqual(dms, [], 'switched off, nothing saved: quiet as before');
  await save(WILL, { production: { get: ['mentions'], slack: true } });
  await comment('@William look');
  assert.deepEqual(dms, ['U_WILLIAM'], 'he asked for mention DMs');
  db.exec(`DELETE FROM settings WHERE key = 'jobOn:cardCommentDm'`);
});

await check('calendar lines: a saved Calendar area decides; tasks: a muted late task stays on My day, out of the bell', async () => {
  const cd = { countdown: { items: [{ id: 'e1', event: 'Black Friday email', start: '2026-12-07', who: 'William', steps: ['copy'] }, { id: 'e2', event: 'Holiday drop', start: '2026-12-13', who: 'William', steps: ['photos'] }] } };
  const dates = choice => lineItems({ today, ...cd }, person, { isPerson, choice }).filter(x => x.source === 'dates').map(x => x.id.split(':')[1]);
  assert.deepEqual(dates(null), ['e1', 'e2'], 'nothing saved: both, as today');
  assert.deepEqual(dates(choiceFrom({ calendar: { get: ['reminders'] }, saved: ['calendar'] })), ['e1'], 'the day before only');
  assert.deepEqual(dates(choiceFrom({ calendar: { get: [] }, saved: ['calendar'] })), []);
  await save(WILL, { tasks: { get: ['assigned'] } });
  const r = forPerson(g(await allChoices(env)), person);
  const t = r.items.find(i => i.source === 'task');
  assert.ok(t.nudge && t.quiet === 'tasks', 'due today, and he did not pick Due today or late');
  assert.ok(r.items.some(i => i.source === 'card' && !i.nudge), 'production untouched');
});

await check('a task reminder that falls back to the owner DM obeys Tasks: Slack', async () => {
  db.exec(`CREATE TABLE IF NOT EXISTS p_action (id TEXT PRIMARY KEY, act_id TEXT, owner TEXT, owner_email TEXT, text TEXT, detail TEXT, due TEXT, status TEXT, source TEXT, area TEXT, url TEXT, reminded_on TEXT, slack_channel TEXT, slack_ts TEXT, done_by TEXT, done_at TEXT, created_at TEXT, updated_at TEXT)`);
  const run = async () => {
    db.exec(`DELETE FROM p_action`);
    db.exec(`INSERT INTO p_action (id, act_id, owner, owner_email, text, due, status, created_at) VALUES ('a1', '', 'William', 'william@go-mobius-digital.com', 'Write the brief', '2026-12-06', 'open', '2026-12-01')`);
    const posted = [];
    const dd = { ...d, centralHour: () => 8, canAfford: () => true, slackPost: async (e, ch) => { posted.push(ch); return { ok: true, ts: '1' }; } };
    const out = await actionTick(env, dd);
    return { out, posted };
  };
  let r = await run();
  assert.deepEqual(r.posted, ['U_WILLIAM'], 'nothing saved: the DM as before');
  await save(WILL, { tasks: { get: ['due'], slack: false } });
  r = await run();
  assert.deepEqual(r.posted, [], 'Slack off for tasks: no DM');
  assert.equal(r.out.skipped[0].why, 'their notification settings');
});

console.log(`\n${n} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
