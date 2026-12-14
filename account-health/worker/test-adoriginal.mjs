// node test-adoriginal.mjs. /api/ad-original (creative.js adOriginal): the full size still behind Best ads' Download.
// 2026-12-13: a still kept as an image hash (no image_url) came back as Meta's 1x1 placeholder.
import assert from 'node:assert/strict';
import { adOriginal, useFetch } from './src/creative.js';

let pass = 0, fail = 0;
const check = async (name, fn) => { try { await fn(); pass++; console.log('PASS ', name); } catch (e) { fail++; console.log('FAIL ', name, '\n     ', e.message); } };

const BIG = new Uint8Array(50_000), TINY = new Uint8Array(43);
const files = { 'https://cdn/full.jpg': BIG, 'https://cdn/thumb.gif': TINY, 'https://cdn/orig.jpg': BIG, 'https://cdn/pic.jpg': BIG };
const asked = [];
useFetch(async u => { asked.push(u); const b = files[u]; return b ? new Response(b, { headers: { 'content-type': 'image/jpeg' } }) : new Response('no', { status: 404 }); });
const env = {};
const dbEnv = row => ({ DB: { prepare: () => ({ bind: () => ({ first: async () => row }) }) } });
const metaFor = creative => async (_env, path, params) => {
  if (path.endsWith('/adcreatives')) return { data: [creative] };
  if (/^act_\d+\/adimages$/.test(path)) { assert.deepEqual(params.hashes, ['h1']); return { data: [{ hash: 'h1', url: 'https://cdn/orig.jpg', width: 1080, height: 1350 }] }; }
  throw new Error('unexpected ' + path);
};

await check('a still with image_url uses it', async () => {
  asked.length = 0;
  const r = await adOriginal(env, metaFor({ account_id: '1', image_url: 'https://cdn/full.jpg', thumbnail_url: 'https://cdn/thumb.gif' }), '123456');
  assert.equal(r.status, 200); assert.equal(asked[0], 'https://cdn/full.jpg');
});
await check('a still kept as a hash: the original comes from the image library, never the 1x1 thumbnail', async () => {
  asked.length = 0;
  const r = await adOriginal(env, metaFor({ account_id: '1', asset_feed_spec: { images: [{ hash: 'h1' }] }, thumbnail_url: 'https://cdn/thumb.gif' }), '123456');
  assert.equal(r.status, 200); assert.equal(asked[0], 'https://cdn/orig.jpg');
  assert.equal((await r.arrayBuffer()).byteLength, BIG.length);
});
await check('only a 1x1 placeholder: 404, not a blank file', async () => {
  const r = await adOriginal(env, metaFor({ account_id: '1', thumbnail_url: 'https://cdn/thumb.gif' }), '123456');
  assert.equal(r.status, 404);
});
await check('link_data.picture is used before the thumbnail', async () => {
  asked.length = 0;
  const r = await adOriginal(env, metaFor({ account_id: '1', object_story_spec: { link_data: { picture: 'https://cdn/pic.jpg' } }, thumbnail_url: 'https://cdn/thumb.gif' }), '123456');
  assert.equal(r.status, 200); assert.equal(asked[0], 'https://cdn/pic.jpg');
});

await check('the ads table gives the account and hash when the creative has neither', async () => {
  asked.length = 0;
  const r = await adOriginal(dbEnv({ act_id: 'act_1', asset_key: 'i:h1' }), metaFor({ thumbnail_url: 'https://cdn/thumb.gif' }), '123456');
  assert.equal(r.status, 200); assert.equal(asked[0], 'https://cdn/orig.jpg');
});
await check('nothing from Meta: the stored R2 cover is sent, not a 404', async () => {
  const e = { MEDIA: { get: async k => k === 'cov/123456.webp' ? { body: new Uint8Array(9000) } : null } };
  const r = await adOriginal(e, metaFor({ account_id: '1', thumbnail_url: 'https://cdn/thumb.gif' }), '123456');
  assert.equal(r.status, 200); assert.equal(r.headers.get('X-Locus-Source'), 'cover');
});

console.log(`\nadoriginal: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
