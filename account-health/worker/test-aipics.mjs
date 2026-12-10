/* Offline checks for AI pictures on a card (2026-12-10, src/aipics.js): a scene listed, the 2K file on it, our check,
 * sent on the card's review link, the client's Approve / Fix / Shoot it (who and when), the 4K file and its check,
 * the brand's Approved library, "Make an ad", the board badge, the fingerprint in Studio's store, and a client login
 * kept out of the team's routes. In-memory SQLite, R2 a Map.   node test-aipics.mjs   (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { handleProduction, listBoard } from './src/production.js';
import { handleReviewLink } from './src/prodwork.js';
import { fingerprintPoints } from './src/aipics.js';
import { useFetch as frameFetch } from './src/frame.js';

frameFetch(async () => new Response('{}', { status: 200 }));
const db = new DatabaseSync(':memory:');
const bindSql = sql => { let hi = 0; return sql.replace(/\?(\d*)/g, (_, n) => { if (n) { hi = Math.max(hi, +n); return ':p' + n; } hi++; return ':p' + hi; }); };
const vals = (a, sql) => { const used = new Set([...bindSql(sql).matchAll(/:p(\d+)/g)].map(m => 'p' + m[1])); return Object.fromEntries(a.map((v, i) => ['p' + (i + 1), v === undefined ? null : typeof v === 'boolean' ? +v : v]).filter(([k]) => used.has(k))); };
const stmt = sql => { let args = []; const st = () => db.prepare(bindSql(sql)); return { bind(...a) { args = a; return this; }, async first() { return st().get(vals(args, sql)) || null; }, async all() { return { results: st().all(vals(args, sql)) }; }, async run() { const r = st().run(vals(args, sql)); return { meta: { changes: r.changes } }; } }; };
const R2 = new Map();
const MEDIA = { async put(key, body) { const buf = Buffer.from(await new Response(body).arrayBuffer()); R2.set(key, buf); return { size: buf.length }; }, async get(key) { const b = R2.get(key); return b ? { body: b, size: b.length } : null; }, async delete(key) { R2.delete(key); } };
const env = { DB: { prepare: stmt, async batch(list) { for (const s of list) await s.run(); } }, MEDIA, SESSION_SECRET: 'sek' };
db.exec(`CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)`);
db.exec(`CREATE TABLE p_br_batch (id TEXT PRIMARY KEY, act_id TEXT, num TEXT, title TEXT, stage TEXT, asana_gid TEXT, asana_url TEXT, asana_section TEXT, brief_url TEXT, asset_url TEXT, brief_text TEXT, verdict TEXT, asana_result TEXT, assignee_gid TEXT, assignee_name TEXT, due_on TEXT, source TEXT, created_at TEXT, updated_at TEXT)`);
db.exec(`CREATE TABLE p_br_doc (act_id TEXT, line_id TEXT, key TEXT, data_json TEXT)`);
db.prepare(`INSERT INTO settings VALUES ('asanaMirror', ?)`).run(JSON.stringify({ on: false }));
db.exec(`INSERT INTO p_br_batch (id, act_id, num, title, stage, asana_section, created_at, updated_at) VALUES ('c1', 'brand_bonk', '355', 'Vault Offer', 'production', 'Creative Studio', '2026-12-01', '2026-12-10')`);
db.exec(`INSERT INTO p_br_batch (id, act_id, num, title, stage, asana_section, created_at, updated_at) VALUES ('c2', 'brand_other', '9', 'Other', 'production', 'Creative Studio', '2026-12-01', '2026-12-10')`);

const BRANDS = [{ act_id: 'brand_bonk', name: 'Bonk Golf' }, { act_id: 'brand_other', name: 'Other' }];
const d = {
  listBrands: async () => BRANDS, centralDate: () => '2026-12-10', slackApi: async () => ({ ok: true }), asana: async () => ({}),
  isAdmin: async req => !!req.headers.get('authorization'),
  sessionEmail: async (e, req) => req.headers.get('x-client') ? 'floyd@bonk.com' : 'cole@go-mobius-digital.com',
  clientScope: req => req.headers.get('x-client') ? { email: 'floyd@bonk.com', ids: new Set(['brand_bonk']) } : null,
};
const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
const call = async (path, { method = 'GET', body, client, raw, type } = {}) => {
  const h = new Headers({ authorization: 'Bearer x' }); if (client) h.set('x-client', '1'); if (type) h.set('content-type', type);
  const url = new URL('https://ah.test' + path);
  const r = await handleProduction(new Request(url, { method, headers: h, ...(raw ? { body: raw } : body ? { body: JSON.stringify(body) } : {}) }), env, url, url.pathname, json, d);
  return r && { status: r.status, body: await r.json() };
};
const review = async (t, { method = 'GET', sub = '', body } = {}) => {
  const url = new URL(`https://ah.test/api/review/${t}${sub}`);
  const r = await handleReviewLink(new Request(url, { method, ...(body ? { body: JSON.stringify(body) } : {}) }), env, url, url.pathname, json, d);
  return { status: r.status, body: await r.json() };
};
const upload = async (name) => (await call(`/api/production/upload?id=c1&kind=ai&name=${name}`, { method: 'POST', raw: new Uint8Array([1, 2, 3, 4]), type: 'image/png' })).body;
let n = 0, bad = 0;
const check = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n   ', String(e.message).slice(0, 1600)); } };

let pic, token;
await check('fingerprint points: bullet lines, else commas', () => {
  assert.deepEqual(fingerprintPoints('- 8 tee slots in an oval\n- Ball marker in the logo\n* Handle'), ['8 tee slots in an oval', 'Ball marker in the logo', 'Handle']);
  assert.deepEqual(fingerprintPoints('Handle, side strap loop, full zip'), ['Handle', 'side strap loop', 'full zip']);
  assert.deepEqual(fingerprintPoints(''), []);
});
await check('a fingerprint is saved in Studio\'s store and comes back with the card', async () => {
  const r = await call('/api/production/pics/fingerprint', { method: 'POST', body: { act: 'brand_bonk', product: 'bonk-vault', text: '8 tee slots in an oval, ball marker in the logo, handle, side strap loop, full zip' } });
  assert.equal(r.status, 200); assert.equal(r.body.points.length, 5);
  assert.ok(db.prepare(`SELECT value FROM p_studio_cfg WHERE key = 'dna:brand_bonk:bonk-vault'`).get());
});
await check('a scene is listed on the card (Making), no file yet', async () => {
  const r = await call('/api/production/pics/save', { method: 'POST', body: { id: 'c1', pic: { scene: 'Trunk at the course', product: 'bonk-vault' } } });
  assert.equal(r.status, 200, JSON.stringify(r.body)); pic = r.body.id;
  const g = await call('/api/production/pics?id=c1');
  assert.equal(g.body.pics.length, 1); assert.equal(g.body.pics[0].status, 'making'); assert.equal(g.body.fingerprints[0].product, 'bonk-vault');
  assert.equal((await call('/api/production/pics/save', { method: 'POST', body: { id: 'c1', pic: { scene: '' } } })).status, 400);
});
await check('a 2K file goes on it (kind ai: no ad version, the card does not move) and waits on our check', async () => {
  const f = await upload('trunk-2k.png');
  assert.equal(f.file.kind, 'ai'); assert.equal(f.file.version, null); assert.equal(f.moved, null);
  const r = await call('/api/production/pics/file', { method: 'POST', body: { pic_id: pic, file_id: f.file.id, size: '2k' } });
  assert.equal(r.body.status, 'check');
  assert.equal((await call('/api/production/pics/send', { method: 'POST', body: { id: 'c1' } })).status, 400, 'nothing passed yet');
});
await check('a miss on our check sends it back to Making with the note; a pass makes it ready', async () => {
  let r = await call('/api/production/pics/check', { method: 'POST', body: { pic_id: pic, pass: false, note: 'zip is wrong' } });
  assert.equal(r.body.status, 'making');
  const f = await upload('trunk-2k-b.png');
  await call('/api/production/pics/file', { method: 'POST', body: { pic_id: pic, file_id: f.file.id } });
  r = await call('/api/production/pics/check', { method: 'POST', body: { pic_id: pic, pass: true, checks: ['Handle', 'Full zip'] } });
  assert.equal(r.body.status, 'ready');
});
await check('the review link shows nothing before it is sent', async () => {
  const s = await call('/api/production/share', { method: 'POST', body: { id: 'c1' } });
  token = s.body.url.split('t=')[1];
  assert.deepEqual((await review(token)).body.pics, []);
});
await check('send: ready pictures go to the client on the card\'s link, with a Slack line to paste', async () => {
  const r = await call('/api/production/pics/send', { method: 'POST', body: { id: 'c1' } });
  assert.equal(r.body.sent, 1); assert.ok(r.body.url.endsWith(token)); assert.match(r.body.slack, /Approve, Fix or Shoot it/);
  const v = await review(token);
  assert.equal(v.body.pics.length, 1); assert.equal(v.body.pics[0].status, 'client'); assert.ok(v.body.pics[0].file.url);
  assert.equal(v.body.pics[0].checks, undefined, 'the team\'s ticks stay with the team');
});
await check('the client taps: no name refused, Fix needs a note, Approve records who and when', async () => {
  assert.equal((await review(token, { method: 'POST', sub: '/pic', body: { pic_id: pic, verdict: 'approve' } })).status, 400);
  assert.equal((await review(token, { method: 'POST', sub: '/pic', body: { pic_id: pic, verdict: 'fix', name: 'Floyd' } })).status, 400);
  const r = await review(token, { method: 'POST', sub: '/pic', body: { pic_id: pic, verdict: 'approve', name: 'Floyd' } });
  assert.equal(r.body.status, 'approved');
  const g = (await call('/api/production/pics?id=c1')).body.pics[0];
  assert.equal(g.decided_by, 'Floyd'); assert.ok(g.decided_at);
  const c = db.prepare(`SELECT body, author_role FROM p_work_comment WHERE batch_id = 'c1' AND author_role = 'client'`).all();
  assert.ok(c.some(x => /Floyd approved "Trunk at the course"/.test(x.body)));
});
await check('a picture on another card cannot be tapped through this link', async () => {
  const o = await call('/api/production/pics/save', { method: 'POST', body: { id: 'c2', pic: { scene: 'x' } } });
  assert.equal((await review(token, { method: 'POST', sub: '/pic', body: { pic_id: o.body.id, verdict: 'approve', name: 'Floyd' } })).status, 404);
});
await check('approved = in the library with only its 2K; a new 2K is refused, the 4K goes on, its check makes it final', async () => {
  let lib = (await call('/api/production/pics/library?act=brand_bonk')).body;
  assert.equal(lib.pics.length, 1); assert.equal(lib.pics[0].file4k, null); assert.equal(lib.pics[0].card.num, '355');
  const f2 = await upload('again.png');
  assert.equal((await call('/api/production/pics/file', { method: 'POST', body: { pic_id: pic, file_id: f2.file.id } })).status, 400);
  const f4 = await upload('trunk-4k.png');
  assert.equal((await call('/api/production/pics/file', { method: 'POST', body: { pic_id: pic, file_id: f4.file.id, size: '4k' } })).body.status, 'approved');
  assert.equal((await call('/api/production/pics/check', { method: 'POST', body: { pic_id: pic, pass: true } })).body.status, 'final');
  lib = (await call('/api/production/pics/library?act=brand_bonk&q=trunk')).body;
  assert.ok(lib.pics[0].file && lib.pics[0].file4k, 'both files kept');
  assert.equal((await call('/api/production/pics/library?act=brand_bonk&q=christmas')).body.pics.length, 0);
});
await check('the board carries the badge', async () => {
  await call('/api/production/pics/save', { method: 'POST', body: { id: 'c1', pic: { scene: 'Hero on gray' } } });
  const b = await listBoard(env, { ...d, origin: 'https://ah.test' }, { act: 'brand_bonk' });
  const c = b.cards.find(x => x.id === 'c1');
  assert.deepEqual(c.ai, { n: 2, ok: 1 });
});
await check('Make an ad: a new card with the 4K file as ad 1 v1, the brief names the picture', async () => {
  const r = await call('/api/production/pics/ad', { method: 'POST', body: { pic_id: pic } });
  assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.num, 356);
  const f = db.prepare(`SELECT * FROM p_work_file WHERE batch_id = ?`).get(r.body.id);
  assert.equal(f.ad, '356-1'); assert.equal(f.version, 1); assert.equal(f.kind, 'version'); assert.ok(R2.has(f.r2_key));
  assert.match(db.prepare(`SELECT brief_json FROM p_br_batch WHERE id = ?`).get(r.body.id).brief_json, /Trunk at the course/);
});
await check('a client login cannot reach the team\'s AI picture routes', async () => {
  assert.equal((await call('/api/production/pics?id=c1', { client: true })).status, 403);
  assert.equal((await call('/api/production/pics/library?act=brand_bonk', { client: true })).status, 403);
});
await check('a picture already in Slack goes on a scene, and an approval given in Slack is recorded with who and when', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o) => {
    u = String(u);
    if (u.startsWith('https://slack.com/api/files.info')) return new Response(JSON.stringify({ ok: true, file: { name: 'shot-4.jpg', mimetype: 'image/jpeg', url_private_download: 'https://files.slack.com/x/shot-4.jpg' } }));
    if (u === 'https://files.slack.com/x/shot-4.jpg') { assert.equal(o.headers.Authorization, 'Bearer xoxb'); return new Response(new Uint8Array([9, 9, 9])); }
    return realFetch(u, o);
  };
  env.SLACK_BOT_TOKEN = 'xoxb';
  try {
    const s = await call('/api/production/pics/save', { method: 'POST', body: { id: 'c1', pic: { scene: 'Flat lay' } } });
    assert.equal((await call('/api/production/pics/slack', { method: 'POST', body: { pic_id: s.body.id, file: 'nope' } })).status, 400);
    const r = await call('/api/production/pics/slack', { method: 'POST', body: { pic_id: s.body.id, file: 'F0CRDJ4NE9F' } });
    assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.status, 'check');
    const f = db.prepare(`SELECT * FROM p_work_file WHERE id = ?`).get(r.body.file_id);
    assert.equal(f.kind, 'ai'); assert.equal(f.src, 'slack:F0CRDJ4NE9F'); assert.ok(R2.has(f.r2_key));
    assert.equal((await call('/api/production/pics/record', { method: 'POST', body: { pic_id: s.body.id } })).status, 400, 'needs who');
    const a = await call('/api/production/pics/record', { method: 'POST', body: { pic_id: s.body.id, by: 'Floyd', at: '2026-12-10T15:07:00Z', link: 'https://x.slack.com/archives/C1/p1' } });
    assert.equal(a.body.status, 'approved');
    const g = (await call('/api/production/pics?id=c1')).body.pics.find(x => x.id === s.body.id);
    assert.equal(g.decided_by, 'Floyd'); assert.match(String(g.decided_at), /^2026-12-10 15:07/);
    assert.ok((await call('/api/production/pics/library?act=brand_bonk&q=flat')).body.pics.length === 1);
    assert.equal((await call('/api/production/pics/record', { method: 'POST', body: { pic_id: s.body.id, by: 'x' }, client: true })).status, 403);
  } finally { globalThis.fetch = realFetch; delete env.SLACK_BOT_TOKEN; }
});
console.log(`\n${n} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
