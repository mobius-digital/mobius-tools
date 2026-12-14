// node tests/documents.mjs (from profit/v6). Reports > Documents (pages/reports/documents.js, 2026-12-14): the hand-built
// client pages of a brand; a client sees only live ones without opens; the tab is built and on the Reports menu.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done } from './_fixtures.mjs';
import { docRows, docSay, whenOf } from '../pages/reports/documents.js';
import { BUILT } from '../router.js';
import { WRITES } from '../write.js';

const PAGES = [
  { token: 't1', title: 'Grunk Dolfer best sellers', updated_at: '2026-12-14 20:50:01', revoked: false, views: 6, last_view: '2026-12-14 22:30:43', url: 'u1' },
  { token: 't2', title: 'Grunk Hook Book', updated_at: '2026-11-24 02:32:14', revoked: true, views: 1, url: 'u2' },
  { token: 't3', title: 'Mystery box', updated_at: '2026-12-14 23:18:44', revoked: false, views: 1, url: 'u3' },
];
await ok('team: every page, newest change first, with opens', () => {
  const r = docRows(PAGES);
  assert.deepEqual(r.map(x => x.token), ['t3', 't1', 't2']);
  assert.equal(r[1].views, 6); assert.equal(r[2].live, false);
  assert.equal(docSay(r, { brand: 'Grunk' }), '2 pages live, opened 7 times, 1 turned off.');
});
await ok('client: live pages only, never the opens', () => {
  const r = docRows(PAGES, { client: true });
  assert.deepEqual(r.map(x => x.token), ['t3', 't1']);
  assert.ok(r.every(x => x.views === null && x.last === null));
  assert.equal(docSay(r, { client: true }), '2 pages made for you, each on its own link.');
  assert.match(docSay([], { client: true }), /Nothing here yet/);
});
await ok('D1 times read as UTC', () => assert.equal(whenOf('2026-12-14 20:50:01').toISOString(), '2026-12-14T20:50:01.000Z'));
await ok('built, and Turn off is the revoke route', () => {
  assert.ok(BUILT.has('reports/documents'));
  assert.deepEqual({ ...WRITES['clientpage.revoke'] }, { worker: 'profit', method: 'POST', path: '/api/client-page/revoke' });
  const src = fs.readFileSync(new URL('../pages/reports/documents.js', import.meta.url), 'utf8');
  assert.ok(!/fetch\(/.test(src), 'no network call outside data.js');
});
done('documents');
