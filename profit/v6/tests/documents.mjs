// node tests/documents.mjs (from profit/v6). Reports > Documents (pages/reports/documents.js, 2026-12-14): the hand-built
// client pages of a brand; a client sees only live ones without opens; the tab is built and on the Reports menu.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ok, done } from './_fixtures.mjs';
import { docRows, docSay, whenOf, docOfQuery, pageDoc } from '../pages/reports/documents.js';
import { docOfHash, hashWith, inkOn } from '../kit/docview.js';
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
  assert.equal(docSay(r, { brand: 'Grunk' }), '2 documents live, opened 7 times, 1 turned off.');
});
await ok('client: live pages only, never the opens', () => {
  const r = docRows(PAGES, { client: true });
  assert.deepEqual(r.map(x => x.token), ['t3', 't1']);
  assert.ok(r.every(x => x.views === null && x.last === null));
  assert.equal(docSay(r, { client: true }), '2 documents made for you.');
  assert.match(docSay([], { client: true }), /Nothing here yet/);
});
await ok('D1 times read as UTC', () => assert.equal(whenOf('2026-12-14 20:50:01').toISOString(), '2026-12-14T20:50:01.000Z'));
await ok('built, and Turn off is the revoke route', () => {
  assert.ok(BUILT.has('reports/documents'));
  const w = WRITES['clientpage.revoke'];
  assert.deepEqual([w.worker, w.path], ['profit', '/api/client-page/revoke']);
  const src = fs.readFileSync(new URL('../pages/reports/documents.js', import.meta.url), 'utf8');
  assert.ok(!/fetch\(/.test(src), 'no network call outside data.js');
});
await ok('open inside the app: ?doc= reads one 32-hex token, anything else is the list', () => {
  assert.equal(docOfQuery('doc=910bd3b2303b66b230b71a906816cda3'), '910bd3b2303b66b230b71a906816cda3');
  assert.equal(docOfQuery('x=1&doc=910bd3b2303b66b230b71a906816cda3&m=2'), '910bd3b2303b66b230b71a906816cda3');
  assert.equal(docOfQuery('doc=nope'), null); assert.equal(docOfQuery(''), null);
});
await ok('a fragment gets a standards document, a full page keeps its own, both get the link fix', () => {
  const frag = pageDoc('<p>hi</p>');
  assert.match(frag, /^<!doctype html>/); assert.match(frag, /<p>hi<\/p>$/); assert.match(frag, /a\.target="_blank"/);
  const full = pageDoc('<!DOCTYPE html><html><head><title>x</title></head><body></body></html>');
  assert.equal((full.match(/<!doctype/gi) || []).length, 1); assert.match(full, /<head><script>/);
});
const VIEW = fs.readFileSync(new URL('../kit/docview.js', import.meta.url), 'utf8');
await ok('inside the app the page runs sandboxed without same-origin, and the team opening it is not counted', () => {
  assert.match(VIEW, /sandbox: 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads'/);
  /* the only other frame is the small picture in the list: scripts, nothing else */
  assert.deepEqual(VIEW.match(/sandbox: '[^']*'/g).slice().sort(), ["sandbox: 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads'", "sandbox: 'allow-scripts'"]);
  assert.ok(!/allow-same-origin'|allow-same-origin /.test(VIEW.replace(/\/\*[\s\S]*?\*\//g, '')));
  assert.match(VIEW, /\/api\/client-page\/\$\{encodeURIComponent\(token\)\}\?count=0/);
  assert.ok(!/fetch\(/.test(VIEW), 'no network call outside data.js');
});
await ok('the address is the state: the doc and full screen are read from it, only on Reports > Documents', () => {
  const t = '910bd3b2303b66b230b71a906816cda3', at = '#/brand/ice-and-gold/reports/documents';
  assert.deepEqual(docOfHash(`${at}?doc=${t}`), { token: t, full: false });
  assert.deepEqual(docOfHash(`${at}?doc=${t}&full=1`), { token: t, full: true });
  assert.equal(docOfHash(at), null); assert.equal(docOfHash(`${at}?doc=nope`), null);
  assert.equal(docOfHash(`#/brand/ice-and-gold/home/index?doc=${t}`), null);
  assert.equal(hashWith(`${at}?x=1`, { doc: t }), `${at}?x=1&doc=${t}`);
  assert.equal(hashWith(`${at}?doc=${t}&full=1`, { doc: null, full: null }), at);
});
await ok('a message is taken only from the page on screen, and only that it is ready or Esc was pressed', () => {
  assert.match(VIEW, /e\.source !== L\.frame\.contentWindow/);
  assert.match(pageDoc('<p>x</p>', 'dark'), /dataset\.theme="dark"/);
  assert.ok(!/dataset\.theme="/.test(pageDoc('<p>x</p>', '"><b>')), 'only light or dark');
});
await ok('the header takes a plain color from the page and nothing else', () => {
  assert.equal(inkOn('rgb(255, 255, 255)'), 'dark'); assert.equal(inkOn('rgb(14, 12, 11)'), 'light');
  for (const bad of ['', null, 'red', 'rgba(0, 0, 0, 0)', 'url(x)', 'rgb(1, 2, 3); color: red']) assert.equal(inkOn(bad), null);
});
await ok('a direct link opens first: before the app, only with a session, and the menu does not wait for settings', () => {
  const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(read('index.html'), /<div id="app"><\/div>\s*<script type="module" async src="docfirst\.js">/);
  assert.match(read('docfirst.js'), /SAMPLE \|\| \(!previewEnded\(\) && token\(\)\)/);
  assert.match(read('app.js'), /if \(docOfHash\(location\.hash\) && !client\) lateSettings = readSettings;/);
  /* the sign in page and every error note take the document off the screen */
  assert.equal((read('app.js').match(/hideLoader\(\); closeDoc\(\);/g) || []).length, 2);
});
await ok('a turned off document keeps its name from the list, with a Turned off tag and the way to bring it back', () => {
  assert.match(VIEW, /NAMES\.get\(token\) \|\| \(gone \? 'Document'/);
  assert.match(VIEW, /my\.tag\.hidden = !gone/);
  assert.match(VIEW, /Publishing it again from Claude brings it back\./);
  assert.match(fs.readFileSync(new URL('../pages/reports/documents.js', import.meta.url), 'utf8'), /for \(const r of rows\) nameDoc\(r\.token, r\.name\)/);
});
await ok('web fonts never hold back a page: in the app and on the public link', async () => {
  const { unblockFonts } = await import('../kit/docview.js');
  const page = '<head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest&display=swap"><link rel="stylesheet" href="x.css"></head>';
  const out = unblockFonts(page);
  assert.match(out, /fonts\.googleapis\.com[^>]*media="print" onload="this\.media='all'"/);
  assert.match(out, /<link rel="stylesheet" href="x\.css">/, 'other style sheets untouched');
  assert.equal(unblockFonts(out), out, 'twice is the same');
  const R = fs.readFileSync(new URL('../../r.html', import.meta.url), 'utf8');
  assert.ok(R.indexOf('window.__lxPage=' + 'fetch' + '(') < R.indexOf('rel="stylesheet"'), 'the public link asks for the page before any style sheet');
  assert.match(R, /unblock\(h\)/);
});
done('documents');
