// node test-mcpposter.mjs: the Locus MCP poster path (2026-12-13). putPoster sends a video's frame to the same
// team route the Locus screens use, as the owner session, the frame as the body. Offline: ahFetch is a mock.
import assert from 'node:assert/strict';
import { putPoster } from './src/mcp.js';

let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; console.log('ok   ' + name); } catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + (e && e.stack || e)); } };

const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1]);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
const b64 = u => Buffer.from(u).toString('base64');
const FID = '0123456789abcdef';

function deps(answer = { ok: true, thumb: '/api/production/f/x?w=600' }) {
  const seen = [];
  return {
    seen,
    d: {
      mintSession: async () => ({ token: 'owner-session' }),
      xfetch: async url => (String(url).includes('frame.png') ? new Response(PNG, { headers: { 'Content-Type': 'image/png' } }) : new Response('nope', { status: 404 })),
      ahFetch: async req => {
        seen.push({ url: req.url, method: req.method, auth: req.headers.get('Authorization'), type: req.headers.get('Content-Type'), bytes: new Uint8Array(await req.arrayBuffer()) });
        return new Response(JSON.stringify(answer), { headers: { 'Content-Type': 'application/json' } });
      },
    },
  };
}

await ok('a base64 JPEG goes to POST /api/production/poster?file= as the owner, the bytes as the body', async () => {
  const { d, seen } = deps();
  const r = await putPoster({}, d, FID, { poster_base64: b64(JPEG) });
  assert.equal(r.ok, true);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].method, 'POST');
  assert.equal(new URL(seen[0].url).pathname, '/api/production/poster');
  assert.equal(new URL(seen[0].url).searchParams.get('file'), FID);
  assert.equal(seen[0].auth, 'Bearer owner-session');
  assert.equal(seen[0].type, 'image/jpeg');
  assert.deepEqual([...seen[0].bytes], [...JPEG]);
});

await ok('a frame by URL is fetched and its type read from the bytes', async () => {
  const { d, seen } = deps();
  await putPoster({}, d, FID, { poster_url: 'https://example.com/frame.png' });
  assert.equal(seen[0].type, 'image/png');
});

await ok('refuses a bad file id, no frame, and a frame that is not a picture, before any call', async () => {
  const { d, seen } = deps();
  assert.match((await putPoster({}, d, 'card_460', { poster_base64: b64(JPEG) })).error, /file id/);
  assert.match((await putPoster({}, d, FID, {})).error, /base64 or a url/);
  assert.match((await putPoster({}, d, FID, { poster_base64: b64(new TextEncoder().encode('just some text, not a picture')) })).error, /JPEG, PNG or WebP/);
  assert.equal(seen.length, 0);
});

await ok("the route's refusal comes back as an error", async () => {
  const { d } = deps();
  d.ahFetch = async () => new Response(JSON.stringify({ error: 'That file is not a video' }), { status: 400 });
  const r = await putPoster({}, d, FID, { poster_base64: b64(JPEG) });
  assert.equal(r.error, 'That file is not a video');
});

console.log(`\nmcpposter: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
