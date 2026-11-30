// node tests/icons.mjs (from profit/v6). Source logos are official marks or a lettered chip listed in ICONS.md.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { BRAND_MARKS, SOURCE_IDS, CHIP_IDS, sourceLogo, sourceName, brandMark } from '../icons.js';
import { SOURCES } from '../sources.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const doc = fs.readFileSync(path.join(ROOT, 'ICONS.md'), 'utf8');

await ok('every mark has a pinned version, an official hex and one path', () => {
  for (const [slug, m] of Object.entries(BRAND_MARKS)) {
    assert.match(m.v, /^\d+\.\d+\.\d+$/, slug); assert.match(m.hex, /^#[0-9A-F]{6}$/, slug); assert.ok(m.d.length > 100, slug);
    assert.ok(doc.includes('| ' + slug + ' | ' + m.v + ' | ' + m.hex) || doc.includes(slug + ' | ' + m.v), 'ICONS.md lists ' + slug);
  }
});
await ok('the marks asked for are all there', () => {
  for (const s of ['shopify', 'meta', 'facebook', 'instagram', 'google', 'googleads', 'googleanalytics', 'tiktok', 'amazon', 'pinterest', 'snapchat', 'youtube', 'x']) assert.ok(BRAND_MARKS[s], s);
});
await ok('a chip source is named in full and listed as needs official file', () => {
  const needs = doc.slice(doc.indexOf('## Needs official file'));
  for (const id of CHIP_IDS) { assert.ok(needs.includes('| ' + id + ' |'), id); assert.ok(sourceLogo(id).includes('<title>' + sourceName(id) + '</title>'), id); }
});
await ok('every source in sources.js has a logo and a name', () => {
  for (const id of Object.keys(SOURCES)) { assert.ok(SOURCE_IDS.includes(id), id); assert.notEqual(sourceName(id), 'Unknown source', id); }
});
await ok('a brand mark has its name for screen readers; an unknown slug is the neutral chip', () => {
  assert.match(brandMark('shopify'), /aria-label="Shopify"/);
  assert.doesNotMatch(brandMark('nope'), /<path fill/);
});

done('icons');
