/* Offline checks for the three production routes the new look needed (2026-12-02, src/prodwork.js):
 *   POST /api/production/comment/edit      the author only; stamped edited_at; decisions stay as written
 *   POST /api/production/comment/delete    soft: true keeps a "Comment deleted." placeholder while replies hang under it
 *   GET  /api/production/mentions          the comments that @mention me (the Slack DM's matcher), newest first, unread
 *   POST /api/production/mentions/seen     the "opened" stamp per person; a client sees only its own brands' cards on
 *                                          the stages its own Production shows
 *   POST /api/production/upload?ad=&log=1  a new version on the ad picked in the app, written on the card's history
 * In-memory SQLite, R2 a Map, Slack and Asana mocked.   node test-prodroutes.mjs   (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { handleProduction, moveCard, formatOf } from './src/production.js';
import { useFetch as frameFetch } from './src/frame.js';
import { mentionedPeople, clientSees, isAuthor, adPick, adFor, getCard, adsOf, addComment, DELETED_WORDS } from './src/prodwork.js';
import { listBoard } from './src/production.js';

frameFetch(async () => new Response('{}', { status: 200 }));
const db = new DatabaseSync(':memory:');
const bindSql = sql => { let hi = 0; return sql.replace(/\?(\d*)/g, (_, n) => { if (n) { hi = Math.max(hi, +n); return ':p' + n; } hi++; return ':p' + hi; }); };
const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]).filter(([k]) => used.has(k))); };
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { const r = st().run(vals(args, sql)); return { meta: { changes: r.changes } }; } }; };
const R2 = new Map();
const MEDIA = { async put(key, body) { const buf = Buffer.from(await new Response(body).arrayBuffer()); R2.set(key, buf); return { size: buf.length }; }, async get(key) { const b = R2.get(key); return b ? { body: b, size: b.length } : null; }, async delete(key) { R2.delete(key); } };
const env = { DB: { prepare: stmt, async batch(list) { for (const s of list) await s.run(); } }, MEDIA, SESSION_SECRET: 'sek' };
db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
db.exec(`CREATE TABLE p_br_batch (id TEXT PRIMARY KEY, act_id TEXT, num TEXT, title TEXT, stage TEXT, asana_gid TEXT, asana_url TEXT, asana_section TEXT, brief_url TEXT, asset_url TEXT, brief_text TEXT, verdict TEXT, asana_result TEXT, assignee_gid TEXT, source TEXT, created_at TEXT, updated_at TEXT)`);
db.exec(`CREATE TABLE p_br_doc (act_id TEXT, line_id TEXT, key TEXT, data_json TEXT)`);
db.prepare(`INSERT INTO settings VALUES ('asanaMirror', ?)`).run(JSON.stringify({ on: false }));
db.prepare(`INSERT INTO settings VALUES ('clientUsers', ?)`).run(JSON.stringify({ 'nick@alpha.com': { name: 'Nick Hale' } }));
const add = (id, act, num, title, stage, section) => db.exec(`INSERT INTO p_br_batch (id, act_id, num, title, stage, asana_section, created_at, updated_at) VALUES ('${id}', '${act}', '${num}', '${title}', '${stage}', '${section}', '2026-11-01', '2026-11-20')`);
add('a1', 'brand_alpha', '48', 'Cold hands', 'production', 'Creative Studio');
add('a2', 'brand_alpha', '49', 'Scheduled one', 'production', 'Ready to Launch');
add('a3', 'brand_alpha', '50', 'Old one', 'done', 'Analyze Results');
add('b1', 'brand_beta', '7', 'Beta socks hero', 'production', 'Creative Studio');

const BRANDS = [{ act_id: 'brand_alpha', name: 'Alpha Golf' }, { act_id: 'brand_beta', name: 'Beta Socks' }];
const asanaCalls = [];
const d = {
  listBrands: async () => BRANDS, centralDate: () => '2026-12-02',
  asana: async (e, path, init) => { asanaCalls.push({ path, init }); return {}; },
  slackApi: async () => ({ ok: true }),
  isAdmin: async req => !!req.headers.get('authorization'),
  sessionEmail: async (e, req) => req.headers.get('x-client') ? 'nick@alpha.com' : req.headers.get('x-email') || 'ahsan@go-mobius-digital.com',
  clientScope: req => req.headers.get('x-client') ? { email: 'nick@alpha.com', ids: new Set(['brand_alpha']) } : null,
};
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
const call = async (path, { method = 'GET', body, client, raw, type, email } = {}) => {
  const h = new Headers({ authorization: 'Bearer x' }); if (client) h.set('x-client', '1'); if (email) h.set('x-email', email);
  if (type) h.set('content-type', type);
  const url = new URL('https://ah.test' + path);
  const req = new Request(url, { method, headers: h, ...(raw ? { body: raw } : body ? { body: JSON.stringify(body) } : {}) });
  const r = await handleProduction(req, env, url, url.pathname, json, d);
  return r && { status: r.status, body: await r.json() };
};
const AHSAN = 'ahsan@go-mobius-digital.com', WILL = 'william@go-mobius-digital.com', COLE = 'cole@go-mobius-digital.com';
const comment = (id, body, email, extra = {}) => call('/api/production/comment', { method: 'POST', body: { id, body, ...extra }, email });
let n = 0, bad = 0;
const check = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n   ', String(e.message).slice(0, 1600), '\n   ', (e.stack.split('\n').find(l => /test-prodroutes/.test(l)) || '')); } };

await check('the mentions matcher: @First name and a longer word on a 4+ letter name, each person once, the same as the Slack DM', () => {
  const names = t => mentionedPeople(t).map(p => p.name);
  assert.deepEqual(names('@William can you look? @ahsan too, and @William again'), ['William', 'Ahsan']);
  assert.deepEqual(names('Thanks @Coles'), ['Cole'], 'a longer word on a 4+ letter name');
  assert.deepEqual(names('email cole@go-mobius-digital.com or @Bob'), [], 'an email is not a mention, nobody called Bob');
  assert.deepEqual(names('@Ravo'), ['Ravo']);
  assert.deepEqual(mentionedPeople('hey @Nick and @nicky', [{ name: 'Nick' }]).map(p => p.name), ['Nick']);
  assert.deepEqual(mentionedPeople('hey @Nic', [{ name: 'Nick' }]), [], 'a shorter word is not the name');
  assert.deepEqual(names('write to x@cole.com or will@william.io'), [], 'never inside an email address');
  assert.deepEqual(names('(@Cole) and "@William", @Ahsan.'), ['Cole', 'William', 'Ahsan'], 'after punctuation it still counts');
  assert.equal(isAuthor({ author_email: 'A@x.com' }, 'a@X.com'), true);
  assert.equal(isAuthor({ author_email: null }, 'a@x.com'), false, 'a review-link guest has no email');
  assert.equal(adPick(' 48-3 '), '48-3'); assert.equal(adPick('48'), ''); assert.equal(adPick('x-1'), '');
  assert.equal(adFor({ num: '48' }, '48-3'), '48-3'); assert.equal(adFor({ num: '48' }, ''), '');
  assert.throws(() => adFor({ num: '48' }, '12-1'), /belongs to another card/);
});

let ahsanNote, willNote, sys;
await check('edit: only the author changes the words; the comment is stamped edited; decisions and history lines stay', async () => {
  ahsanNote = (await comment('a1', 'First take @William', AHSAN)).body.id;
  const ed = await call('/api/production/comment/edit', { method: 'POST', body: { comment_id: ahsanNote, body: 'Second take @William' }, email: AHSAN });
  assert.equal(ed.status, 200, JSON.stringify(ed.body)); assert.ok(ed.body.edited_at);
  const row = db.prepare(`SELECT body, edited_at, edited_by FROM p_work_comment WHERE id = ?`).get(ahsanNote);
  assert.equal(row.body, 'Second take @William'); assert.ok(row.edited_at); assert.equal(row.edited_by, 'Ahsan');
  const other = await call('/api/production/comment/edit', { method: 'POST', body: { comment_id: ahsanNote, body: 'hijack' }, email: WILL });
  assert.equal(other.status, 403); assert.match(other.body.error, /Only the person who wrote it/);
  const owner = await call('/api/production/comment/edit', { method: 'POST', body: { comment_id: ahsanNote, body: 'owner edit' }, email: COLE });
  assert.equal(owner.status, 403, 'not even the owner edits someone else\'s words');
  const empty = await call('/api/production/comment/edit', { method: 'POST', body: { comment_id: ahsanNote, body: '   ' }, email: AHSAN });
  assert.equal(empty.status, 400);
  sys = (await comment('a1', 'Sent to the client.', AHSAN, { kind: 'system' })).body.id;
  const dec = await call('/api/production/comment/edit', { method: 'POST', body: { comment_id: sys, body: 'rewritten' }, email: AHSAN });
  assert.equal(dec.status, 400, 'a history line stays as written');
  const card = await getCard(env, { ...d, moveCard, formatOf }, 'https://ah.test', 'a1', null, AHSAN);
  const mine = card.comments.find(c => c.id === ahsanNote);
  assert.equal(mine.can_edit, true); assert.ok(mine.edited_at); assert.equal(mine.mine, true);
  assert.equal(card.comments.find(c => c.id === sys).can_edit, false);
  const asWill = await getCard(env, { ...d, moveCard, formatOf }, 'https://ah.test', 'a1', null, WILL);
  assert.equal(asWill.comments.find(c => c.id === ahsanNote).can_edit, false, 'someone else sees no Edit');
});

await check('edit for a client: its own comment on its own brand, never the team\'s, never another brand\'s', async () => {
  const mine = (await call('/api/production/comment', { method: 'POST', body: { id: 'a1', body: 'Love it' }, client: true })).body.id;
  const ok = await call('/api/production/comment/edit', { method: 'POST', body: { comment_id: mine, body: 'Love it, ship it' }, client: true });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  const team = await call('/api/production/comment/edit', { method: 'POST', body: { comment_id: ahsanNote, body: 'x' }, client: true });
  assert.equal(team.status, 403);
  willNote = (await comment('b1', 'Beta note', WILL)).body.id;
  const beta = await call('/api/production/comment/edit', { method: 'POST', body: { comment_id: willNote, body: 'x' }, client: true });
  assert.equal(beta.status, 403); assert.match(beta.body.error, /access to that card/);
});

await check('delete: soft with replies keeps a "Comment deleted." placeholder and the replies; with none it goes and a history line says who', async () => {
  const top = (await comment('a1', 'Top note', WILL)).body.id;
  const reply = (await comment('a1', 'A reply', AHSAN, { parent_id: top })).body.id;
  const del = await call('/api/production/comment/delete', { method: 'POST', body: { comment_id: top, soft: true }, email: WILL });
  assert.equal(del.status, 200); assert.equal(del.body.soft, true);
  const card = await getCard(env, { ...d, moveCard, formatOf }, 'https://ah.test', 'a1', null, WILL);
  const ph = card.comments.find(c => c.id === top);
  assert.equal(ph.deleted, true); assert.equal(ph.body, DELETED_WORDS); assert.equal(ph.can_edit, false); assert.equal(ph.can_delete, false);
  assert.ok(card.comments.find(c => c.id === reply), 'the reply stays under it');
  const again = await call('/api/production/comment/delete', { method: 'POST', body: { comment_id: top, soft: true }, email: WILL });
  assert.equal(again.status, 404);
  const alone = (await comment('a1', 'Typo note', WILL)).body.id;
  const hard = await call('/api/production/comment/delete', { method: 'POST', body: { comment_id: alone, soft: true }, email: WILL });
  assert.equal(hard.body.soft, undefined); assert.equal(hard.body.deleted, 1);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM p_work_comment WHERE id = ?`).get(alone).n, 0);
  assert.ok(db.prepare(`SELECT body FROM p_work_comment WHERE kind = 'system' AND body = 'Comment deleted by William.'`).get(), 'the history line');
  /* the old app sends no soft flag: unchanged, the comment and its replies go */
  const t2 = (await comment('a1', 'Old app note', WILL)).body.id;
  await comment('a1', 'reply', AHSAN, { parent_id: t2 });
  const old = await call('/api/production/comment/delete', { method: 'POST', body: { comment_id: t2 }, email: WILL });
  assert.equal(old.body.deleted, 2);
  const notMine = await call('/api/production/comment/delete', { method: 'POST', body: { comment_id: ahsanNote, soft: true }, email: WILL });
  assert.equal(notMine.status, 403);
});

await check('mentions: every brand\'s comments that @mention me, newest first, never my own; unread until I open the list', async () => {
  db.prepare(`UPDATE p_work_comment SET created_at = '2026-12-01 09:00:00' WHERE id = ?`).run(ahsanNote);
  await comment('b1', 'On beta: @william the socks', AHSAN);
  db.exec(`UPDATE p_work_comment SET created_at = '2026-12-01 10:00:00' WHERE body = 'On beta: @william the socks'`);
  await comment('a1', 'I mention myself @William', WILL);
  const r = await call('/api/production/mentions', { email: WILL });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.person, 'William');
  assert.deepEqual(r.body.mentions.map(m => m.body), ['On beta: @william the socks', 'Second take @William']);
  assert.deepEqual(r.body.mentions.map(m => m.brand), ['Beta Socks', 'Alpha Golf']);
  assert.equal(r.body.mentions[1].edited, true); assert.equal(r.body.mentions[1].card_id, 'a1'); assert.equal(r.body.mentions[1].who, 'Ahsan');
  assert.equal(r.body.unread, 2); assert.ok(r.body.mentions.every(m => m.unread));
  const one = await call('/api/production/mentions?act=brand_alpha', { email: WILL });
  assert.equal(one.body.mentions.length, 1, 'one brand');
  const seen = await call('/api/production/mentions/seen', { method: 'POST', body: {}, email: WILL });
  assert.equal(seen.status, 200); assert.ok(seen.body.seen_at);
  assert.ok(db.prepare(`SELECT value FROM settings WHERE key = ?`).get('prodMentionSeen:' + WILL), 'one key per person');
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM settings WHERE key = 'prodMentionSeen'`).get().n, 0, 'no shared map');
  db.prepare(`UPDATE settings SET value = ? WHERE key = ?`).run(JSON.stringify('2026-12-01 09:30:00'), 'prodMentionSeen:' + WILL);
  const after = await call('/api/production/mentions', { email: WILL });
  assert.deepEqual(after.body.mentions.map(m => m.unread), [true, false], 'only the newer one is unread');
  assert.equal(after.body.unread, 1);
  const ahsan = await call('/api/production/mentions', { email: AHSAN });
  assert.equal(ahsan.body.mentions.length, 0, 'Ahsan was not mentioned');
  const nobody = await call('/api/production/mentions', { email: 'stranger@example.com' });
  assert.equal(nobody.body.person, null); assert.deepEqual(nobody.body.mentions, []);
});

await check('mentions for a client: its own brand only, on the stages its Production shows, the team named Mobius', async () => {
  await comment('a1', '@Nick can you OK the headline?', AHSAN);
  db.exec(`UPDATE p_br_batch SET board_stage = 'scheduled' WHERE id = 'a2'`);
  await comment('a2', '@Nick internal: scheduled card', AHSAN);
  await comment('a3', '@Nick internal: an old card', AHSAN);
  await comment('b1', '@Nick on another brand', AHSAN);
  const r = await call('/api/production/mentions', { client: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.person, 'Nick');
  assert.deepEqual(r.body.mentions.map(m => m.body), ['@Nick can you OK the headline?']);
  assert.equal(r.body.mentions[0].who, 'Mobius');
  const other = await call('/api/production/mentions?act=brand_beta', { client: true });
  assert.deepEqual(other.body.mentions, [], 'another brand named in the query gives nothing');
  const seen = await call('/api/production/mentions/seen', { method: 'POST', body: {}, client: true });
  assert.equal(seen.status, 200);
  /* the filter itself */
  const ids = new Set(['brand_alpha']);
  assert.equal(clientSees({ act_id: 'brand_alpha', board_stage: 'review' }, ids), true);
  assert.equal(clientSees({ act_id: 'brand_alpha', board_stage: 'scheduled' }, ids), false);
  assert.equal(clientSees({ act_id: 'brand_alpha', board_stage: 'off' }, ids), false);
  assert.equal(clientSees({ act_id: 'brand_alpha', board_stage: 'done' }, ids), false);
  assert.equal(clientSees({ act_id: 'brand_alpha', stage: 'production', asana_section: 'Creative Studio' }, ids), true);
  assert.equal(clientSees({ act_id: 'brand_beta', board_stage: 'review' }, ids), false);
  assert.equal(clientSees({ act_id: 'brand_alpha', board_stage: 'review', deleted_at: 'x' }, ids), false);
});

await check('upload: a new version on the ad picked in the app stacks as v1, v2, is written on the card\'s history; the old upload is unchanged', async () => {
  const up = await call('/api/production/upload?id=a1&name=export.png&ad=48-2&log=1', { method: 'POST', raw: Buffer.from('ONE'), type: 'image/png', email: WILL });
  assert.equal(up.status, 200, JSON.stringify(up.body));
  assert.equal(up.body.file.ad, '48-2'); assert.equal(up.body.file.version, 1);
  const up2 = await call('/api/production/upload?id=a1&name=export final.png&ad=48-2&log=1', { method: 'POST', raw: Buffer.from('TWO'), type: 'image/png', email: WILL });
  assert.equal(up2.body.file.version, 2);
  const lines = db.prepare(`SELECT body FROM p_work_comment WHERE batch_id = 'a1' AND kind = 'system' AND body LIKE 'Uploaded%' ORDER BY rowid`).all().map(x => x.body);
  assert.deepEqual(lines, ['Uploaded v1 of 48-2 (export.png).', 'Uploaded v2 of 48-2 (export final.png).']);
  const card = await getCard(env, { ...d, moveCard, formatOf }, 'https://ah.test', 'a1', null, WILL);
  const v = card.files.filter(f => f.kind === 'version' && f.ad === '48-2').map(f => [f.version, f.by]);
  assert.deepEqual(v, [[1, 'William'], [2, 'William']], 'who uploaded each version');
  const ad = card.ads.find(a => a.ad === '48-2');
  assert.equal(ad.versions, 2); assert.equal(ad.version, 2);
  const plain = await call('/api/production/upload?id=a1&name=48-3 v1.png', { method: 'POST', raw: Buffer.from('X'), type: 'image/png', email: WILL });
  assert.equal(plain.body.file.ad, '48-3', 'no ad picked: the file name decides, as before');
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM p_work_comment WHERE body LIKE 'Uploaded%48-3%'`).get().n, 0, 'no log flag, no history line');
  const cl = await call('/api/production/upload?id=a1&name=x.png&ad=48-2', { method: 'POST', raw: Buffer.from('X'), type: 'image/png', client: true });
  assert.equal(cl.status, 403, 'a client never uploads');
});

await check('the Slack DM path still DMs @First name, and never an email address in the text', async () => {
  const d2 = { ...d, slackApi: async (e, method, args) => { if (method === 'users.lookupByEmail') return { ok: true, user: { id: 'U_' + args.email.split('@')[0].toUpperCase() } }; return { ok: true }; } };
  const out = await addComment(env, d2, { id: 'a1', body: '@William look, and mail ahsan@go-mobius-digital.com' }, COLE, null, { wait: true });
  assert.deepEqual(out.mentions.map(m => m.name), ['William']);
});

await check('edit keeps the old words on the history; a soft delete writes its line too; history lines are never mentions', async () => {
  const id = (await comment('a1', 'First words @Ahsan', WILL)).body.id;
  await call('/api/production/comment/edit', { method: 'POST', body: { comment_id: id, body: 'Second words' }, email: WILL });
  assert.ok(db.prepare(`SELECT 1 FROM p_work_comment WHERE kind = 'system' AND body = 'Comment edited by William.'`).get());
  assert.equal((await call('/api/production/mentions', { email: AHSAN })).body.mentions.length, 0, 'the history line does not mention Ahsan');
  await comment('a1', 'reply', AHSAN, { parent_id: id });
  await call('/api/production/comment/delete', { method: 'POST', body: { comment_id: id, soft: true }, email: WILL });
  assert.ok(db.prepare(`SELECT 1 FROM p_work_comment WHERE kind = 'system' AND body = 'Comment deleted by William (its replies stay).'`).get());
  /* a client reading the card sees neither the old words nor the deleted ones */
  const seen = JSON.stringify((await call('/api/production/card?id=a1', { client: true })).body.comments);
  assert.ok(!seen.includes('First words') && !seen.includes('Second words'), 'no old or deleted text in a client read');
  assert.ok(seen.includes('Comment edited by William.') && seen.includes('Comment deleted by William (its replies stay).'));
});

await check('a deleted note is never open: the board badge and the ad\'s open count leave it out', async () => {
  const up = await call('/api/production/upload?id=a1&name=48-5.png', { method: 'POST', raw: Buffer.from('N'), type: 'image/png', email: WILL });
  const fid = up.body.file.id;
  const note = (await call('/api/production/comment', { method: 'POST', body: { id: 'a1', body: 'Move the logo', file_id: fid }, email: WILL })).body.id;
  await comment('a1', 'ok', AHSAN, { parent_id: note });
  const openNow = async () => (await listBoard(env, { ...d, moveCard, formatOf, origin: 'https://ah.test' }, { act: 'brand_alpha' })).cards.find(c => c.id === 'a1').open_notes;
  const adOpen = async () => (await getCard(env, { ...d, moveCard, formatOf }, 'https://ah.test', 'a1', null, WILL)).ads.find(a => a.ad === '48-5').open;
  const before = await openNow();
  assert.equal(await adOpen(), 1);
  await call('/api/production/comment/delete', { method: 'POST', body: { comment_id: note, soft: true }, email: WILL });
  assert.equal(await openNow(), before - 1, 'the board badge drops it');
  assert.equal(await adOpen(), 0, 'the ad drops it');
  assert.deepEqual(adsOf([{ id: 'f', kind: 'version', ad: 'x', version: 1 }], [{ file_id: 'f', kind: 'note', deleted_at: '2026-12-02' }]).map(a => a.open), [0], 'raw rows with deleted_at (launch, buyer list) too');
});

await check('upload: an ad of another card is refused before anything is stored', async () => {
  const before = R2.size;
  const r = await call('/api/production/upload?id=a1&name=x.png&ad=7-1', { method: 'POST', raw: Buffer.from('X'), type: 'image/png', email: WILL });
  assert.equal(r.status, 400); assert.match(r.body.error, /belongs to another card/);
  assert.equal(R2.size, before);
});

await check('files: every finished file on one brand\'s cards, newest first, with its card, who and whether it is in Meta; a client reads only its own brand', async () => {
  await call('/api/production/upload?id=b1&name=beta.png&ad=7-1', { method: 'POST', raw: Buffer.from('B'), type: 'image/png', email: WILL });
  const r = await call('/api/production/files?act=brand_alpha');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const f = r.body.files;
  assert.ok(f.length >= 3, 'the uploads on card 48');
  assert.ok(f.every(x => x.card_id !== 'b1'), 'never another brand\'s file');
  assert.ok(f.every((x, i) => i === 0 || String(f[i - 1].created_at) >= String(x.created_at)), 'newest first');
  assert.deepEqual([f[0].num, f[0].title, f[0].by, f[0].video], ['48', 'Cold hands', 'William', false]);
  assert.match(f[0].thumb, /\/api\/production\/f\/[a-f0-9]{16}\?e=\d+&s=[a-f0-9]+&w=600$/, 'a signed picture link');
  assert.equal(f[0].meta, null, 'not launched: nothing said about Meta');
  assert.equal(r.body.total, f.length);
  db.exec(`CREATE TABLE IF NOT EXISTS p_launch (id TEXT PRIMARY KEY, act TEXT, work_file TEXT, ad_name TEXT, eff_status TEXT, checked_at TEXT, at TEXT)`);
  db.prepare(`INSERT INTO p_launch (id, act, work_file, ad_name, eff_status, at) VALUES ('l1', 'brand_alpha', ?, '48-2 | Still', 'PAUSED', '2026-12-01')`).run(f[0].id);
  db.prepare(`INSERT INTO p_launch (id, act, work_file, ad_name, eff_status, at) VALUES ('l2', 'brand_alpha', ?, '48-2 | Still B', 'ACTIVE', '2026-12-02')`).run(f[0].id);
  db.prepare(`INSERT INTO p_launch (id, act, work_file, ad_name, eff_status, at) VALUES ('l3', 'brand_alpha', ?, '48-2 old', 'ARCHIVED', '2026-12-03')`).run(f[1].id);
  const r2 = await call('/api/production/files?act=brand_alpha');
  assert.deepEqual(r2.body.files[0].meta && [r2.body.files[0].meta.state, r2.body.files[0].meta.ad_name], ['on', '48-2 | Still B'], 'on beats paused');
  assert.equal(r2.body.files[1].meta, null, 'an archived ad is not in Meta');
  const cl = await call('/api/production/files?act=brand_alpha', { client: true });
  assert.equal(cl.status, 200);
  assert.ok(cl.body.files.every(x => x.by === 'Mobius' && !x.from_frame), 'a client sees the team as Mobius');
  assert.equal((await call('/api/production/files?act=brand_beta', { client: true })).status, 403, 'never another brand');
  assert.equal((await call('/api/production/files?act=all')).status, 400, 'one brand at a time');
  const one = await call('/api/production/files?act=brand_alpha&limit=1');
  assert.deepEqual([one.body.files.length, one.body.total], [1, f.length], 'the total past the cap');
});

console.log(`\n${n} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
