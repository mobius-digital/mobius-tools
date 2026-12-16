/* Offline checks for Production card v4 (2026-12-16): the card's own fields through POST /api/production/field
 * (priority, angle, testing, tags, watch, result, learning, the per-ad spec) stored in card_json, and references that
 * are not ads (upload kind=insp never makes an ad; POST /api/production/file/kind moves a misfiled ad to Inspo and back).
 * In-memory SQLite, R2 a Map.   node test-prodcard.mjs   (from account-health/worker) */
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { handleProduction } from './src/production.js';
import { useFetch as frameFetch } from './src/frame.js';
import { getCard, cardMeta, mergeMeta, metaValue } from './src/prodwork.js';
import { listBoard, metaSaid } from './src/production.js';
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
const AHSAN = 'ahsan@go-mobius-digital.com';
let n = 0, bad = 0;
const check = async (name, fn) => { try { await fn(); n++; console.log('PASS ', name); } catch (e) { bad++; console.log('FAIL ', name, '\n   ', String(e.stack || e.message).slice(0, 1600)); } };
const field = body => call('/api/production/field', { method: 'POST', body: { id: 'a1', ...body }, email: AHSAN });

await check('the field values are checked and cleaned; broken json reads as empty', () => {
  assert.equal(metaValue('priority', 'High'), 'High');
  assert.throws(() => metaValue('priority', 'Urgent'), /High, Medium or Low/);
  assert.throws(() => metaValue('result', 'Meh'), /Winner/);
  assert.deepEqual(metaValue('tags', ['Static', ' Static ', 'Video']), ['Static', 'Video']);
  assert.deepEqual(metaValue('rules', 'One\n\nTwo'), ['One', 'Two']);
  assert.deepEqual(metaValue('ads', [{ ad: '48-1', head: 'Hi', inspo: 'javascript:x' }, { ad: 'bad' }]), [{ ad: '48-1', head: 'Hi', sub: '', cta: '', vis: '', els: '', inspo: '', owner: '', due: '' }]);
  assert.deepEqual(cardMeta('{not json').tags, []);
  assert.equal(cardMeta(null).priority, '');
  const m = mergeMeta(JSON.stringify({ priority: 'Low', angle: 'Old' }), { angle: 'New' });
  assert.deepEqual([m.meta.priority, m.meta.angle, m.changed], ['Low', 'New', ['angle']]);
  assert.match(metaSaid(['result'], { result: 'Loser' }), /Called it: Loser/);
});

await check('prod.field writes the card fields into card_json, one history line, the board shows priority and a result', async () => {
  for (const b of [{ priority: 'High' }, { angle: 'Product aware: honest objection' }, { testing: 'New concept' }, { tags: ['Static', 'Wedge'] }, { watch: ['Cole'] }, { result: 'Loser' }, { learning: '0.8% CTR, 3 carts, no sales on $161.' }]) {
    const r = await field(b);
    assert.equal(r.status, 200, JSON.stringify(r.body));
  }
  const bad = await field({ priority: 'Now' });
  assert.equal(bad.status, 400);
  const mcp = await field({ field: 'testing', value: 'New angle' });
  assert.equal(mcp.status, 200, 'the MCP {field, value} shape takes the new keys too');
  const sh = await getCard(env, d, 'https://ah.test', 'a1', null, AHSAN);
  assert.equal(sh.card.meta.priority, 'High');
  assert.equal(sh.card.meta.testing, 'New angle');
  assert.deepEqual(sh.card.meta.tags, ['Static', 'Wedge']);
  assert.equal(sh.card.meta.learning, '0.8% CTR, 3 carts, no sales on $161.');
  assert.ok(sh.comments.some(c => c.kind === 'system' && /Called it: Loser/.test(c.body)));
  const b = await listBoard(env, d, { act: 'brand_alpha' });
  const c = b.cards.find(x => x.id === 'a1');
  assert.deepEqual([c.priority, c.outcome, c.learning], ['High', 'Loser', '0.8% CTR, 3 carts, no sales on $161.']);
  const cl = await getCard(env, d, 'https://ah.test', 'a1', { email: 'nick@alpha.com', ids: new Set(['brand_alpha']) }, 'nick@alpha.com');
  assert.deepEqual(Object.keys(cl.card.meta), ['ads'], 'a client sees the ad spec only');
});

await check('the per-ad spec is stored with the card; an ad of another card is dropped', async () => {
  const r = await field({ ads: [{ ad: '48-1', head: 'Yes, the gold wears.', sub: 'Every mark is a shot.', cta: 'Shop now', inspo: 'https://f.io/x' }, { ad: '12-1', head: 'no' }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const sh = await getCard(env, d, 'https://ah.test', 'a1', null, AHSAN);
  assert.equal(sh.card.meta.ads[0].head, 'Yes, the gold wears.');
  assert.equal(sh.ads.length, 0, 'a planned ad is not an uploaded ad');
});

let refId, misId;
await check('a reference upload (kind=insp) never becomes an ad and never moves the card; it may name its ad', async () => {
  const up = await call('/api/production/upload?id=a1&name=face.png&kind=insp&ad=48-1', { method: 'POST', raw: Buffer.from('REF'), type: 'image/png', email: AHSAN });
  assert.equal(up.status, 200, JSON.stringify(up.body));
  refId = up.body.file.id;
  const sh = await getCard(env, d, 'https://ah.test', 'a1', null, AHSAN);
  assert.equal(sh.ads.length, 0);
  const f = sh.files.find(x => x.id === refId);
  assert.deepEqual([f.kind, f.ad], ['insp', '48-1']);
});

await check('file/kind: a misfiled ad becomes a reference (every version), and Undo puts it back; team only', async () => {
  const up = await call('/api/production/upload?id=a1&name=ref.png&ad=48-1', { method: 'POST', raw: Buffer.from('OOPS'), type: 'image/png', email: AHSAN });
  misId = up.body.file.id;
  let sh = await getCard(env, d, 'https://ah.test', 'a1', null, AHSAN);
  assert.equal(sh.ads.length, 1, 'it went up as ad 48-1');
  const mv = await call('/api/production/file/kind', { method: 'POST', body: { file_id: misId, kind: 'insp' }, email: AHSAN });
  assert.equal(mv.status, 200, JSON.stringify(mv.body));
  sh = await getCard(env, d, 'https://ah.test', 'a1', null, AHSAN);
  assert.equal(sh.ads.length, 0, 'no longer an ad');
  assert.equal(sh.files.find(x => x.id === misId).kind, 'insp');
  const back = await call('/api/production/file/kind', { method: 'POST', body: { file_id: misId, kind: 'version' }, email: AHSAN });
  assert.equal(back.status, 200);
  sh = await getCard(env, d, 'https://ah.test', 'a1', null, AHSAN);
  assert.equal(sh.ads.length, 1, 'Undo');
  const cl = await call('/api/production/file/kind', { method: 'POST', body: { file_id: misId, kind: 'insp' }, client: true });
  assert.equal(cl.status, 403);
  const del = await call('/api/production/file/delete', { method: 'POST', body: { file_id: refId }, email: AHSAN });
  assert.equal(del.status, 200, 'the uploader deletes a reference');
});

console.log(`prodcard: ${n} passed, ${bad} failed`);
if (bad) process.exitCode = 1;
