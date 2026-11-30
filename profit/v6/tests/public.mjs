// node tests/public.mjs (from profit/v6). The repo is public: the sample world only, no real ids or keys, no dashes
// in prose, and the product name typed in config.js alone.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { APP_NAME } from '../config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const rel = f => path.relative(ROOT, f).replace(/\\/g, '/');
const text = walk(ROOT).filter(f => /\.(m?js|css|html|json|md|txt|svg)$/.test(f));
const fixtures = walk(path.join(ROOT, 'pages', '_sample')).filter(f => f.endsWith('.json'));
const read = f => fs.readFileSync(f, 'utf8');

/* the two dashes, built from char codes so this file holds neither */
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const WORLD = ['Northlake Golf', 'Harbor & Pine', 'Tallgrass Apparel', 'Copper Kettle Pets', 'Summit Sticks', 'Brightside Patch', 'Fairway Supply'];
const IDS = WORLD.map(n => 'brand_' + n.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '_'));

await ok('every fixture brand is in the sample world', () => {
  const bad = [];
  const visit = (v, f) => {
    if (Array.isArray(v)) return v.forEach(x => visit(x, f));
    if (!v || typeof v !== 'object') { if (typeof v === 'string' && /^brand_/.test(v) && !IDS.includes(v)) bad.push(rel(f) + ': ' + v); return; }
    const id = v.act_id || (typeof v.id === 'string' && v.id.startsWith('brand_') ? v.id : null);
    const isBrand = id && IDS.includes(id) && !('kind' in v) && !('level' in v) && !('object_type' in v);
    if (isBrand && v.name && !WORLD.includes(v.name)) bad.push(rel(f) + ': ' + v.name);
    if (typeof v.brand === 'string' && !WORLD.includes(v.brand)) bad.push(rel(f) + ': brand ' + v.brand);
    if (typeof v.account_name === 'string' && !WORLD.includes(v.account_name)) bad.push(rel(f) + ': ' + v.account_name);
    Object.values(v).forEach(x => visit(x, f));
  };
  fixtures.forEach(f => visit(JSON.parse(read(f)), f));
  assert.deepEqual(bad, []);
});
await ok('every email ends @example.com', () => {
  const bad = [];
  for (const f of text) for (const m of read(f).matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g)) {
    if (!/@example\.com$/i.test(m[0])) bad.push(rel(f) + ': ' + m[0]);
  }
  assert.deepEqual(bad, []);
});
await ok('no real ids, tokens or keys', () => {
  const RULES = [[/act_\d{6,}/, 'an ad account id'], [/(?<![\w.])\d{15,}(?![\w.])/, 'a 15+ digit id'], [/xox[abprs]-[A-Za-z0-9-]{6,}/, 'a Slack token'],
    [/\bsk_(live|test)_[A-Za-z0-9]{6,}/, 'a Stripe key'], [/\bsk-[A-Za-z0-9_-]{20,}/, 'an API key'], [/Bearer\s+[A-Za-z0-9._~+/-]{16,}/, 'a bearer token'],
    [/\bxox[abprs]-/, 'a Slack token prefix'], [/\bsk_(live|test)_/, 'a Stripe key prefix']];
  const bad = [];
  for (const f of text) { const s = read(f); for (const [re, what] of RULES) if (re.test(s)) bad.push(`${rel(f)}: ${what}`); }
  assert.deepEqual(bad, []);
});
await ok('no em dash or en dash in any .js, .css, .html, .json or .md', () => {
  const bad = text.filter(f => /\.(m?js|css|html|json|md)$/.test(f) && DASH.test(read(f))).map(rel);
  assert.deepEqual(bad, []);
});
await ok('the product name is typed in config.js only', () => {
  const re = new RegExp('\\b' + APP_NAME + '\\b', 'i');
  const bad = text.filter(f => rel(f) !== 'config.js' && re.test(read(f))).map(rel);
  assert.deepEqual(bad, []);
});

done('public');
