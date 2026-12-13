// node tests/stamp.mjs (from profit/v6). tools/stamp.mjs, run on the published copy: every module gets a content stamp
// through an import map, the entry script, preloads and stylesheets carry the same stamp, and the module graph closes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ok, done } from './_fixtures.mjs';
import { stamp, stampPage, modulesOf, specifiersIn, buildOf, freshScript, extrasOf } from '../tools/stamp.mjs';
import vm from 'node:vm';

const V6 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROFIT = path.dirname(V6);
/* A published copy: profit/v6 (no tests, no tools, as the build drops them) and the one v5 file v6 imports. */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lx-stamp-'));
const COPY = path.join(TMP, 'profit', 'v6');
fs.cpSync(V6, COPY, { recursive: true, filter: src => !/[\\/](tests|tools)$/.test(src) });
fs.mkdirSync(path.join(TMP, 'profit', 'v5'), { recursive: true });
fs.copyFileSync(path.join(PROFIT, 'v5', 'engine-paths.js'), path.join(TMP, 'profit', 'v5', 'engine-paths.js'));
const before = { index: fs.readFileSync(path.join(COPY, 'index.html'), 'utf8'), report: fs.readFileSync(path.join(COPY, 'report.html'), 'utf8') };
const result = stamp(COPY);
const page = n => fs.readFileSync(path.join(COPY, n), 'utf8');
const mapOf = html => JSON.parse(/<script type="importmap"[^>]*>([\s\S]*?)<\/script>/.exec(html)[1]).imports;
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 10);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

await ok('both pages are stamped; every module of the copy has a map line with its own content stamp', () => {
  assert.deepEqual(result.pages, ['index.html', 'report.html', 'campaign.html', 'review.html']);
  const map = mapOf(page('index.html'));
  assert.deepEqual(mapOf(page('report.html')), map);
  assert.deepEqual(mapOf(page('campaign.html')), map);
  const js = walk(COPY).filter(f => f.endsWith('.js')).map(f => './' + path.relative(COPY, f).split(path.sep).join('/'));
  for (const k of js) assert.ok(map[k], 'no map line for ' + k);
  assert.ok(map['../v5/engine-paths.js'], 'the v5 file v6 imports is stamped too');
  for (const [k, v] of Object.entries(map)) assert.equal(v, `${k}?v=${sha(path.resolve(COPY, k))}`, k);
});

await ok('the module graph closes: every relative import any module makes resolves to a mapped address', () => {
  const map = mapOf(page('index.html'));
  const base = new URL('https://app.test/profit/v6/index.html');
  const keys = new Set(Object.keys(map).map(k => new URL(k, base).href));
  const open = [];
  for (const k of Object.keys(map)) {
    const from = new URL(k, base);
    for (const spec of specifiersIn(fs.readFileSync(path.resolve(COPY, k), 'utf8'))) if (!keys.has(new URL(spec, from).href)) open.push(`${k} -> ${spec}`);
  }
  assert.deepEqual(open, []);
});

await ok('the import map comes before the first module load; entry, preloads and stylesheets carry the stamp', () => {
  const html = page('index.html'), map = mapOf(html);
  const at = html.indexOf('<script type="importmap"');
  assert.ok(at > 0 && at < html.indexOf('<link rel="modulepreload"') && at < html.indexOf('<script type="module"'));
  const preloads = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]);
  assert.ok(preloads.length >= 5);
  for (const u of preloads) assert.equal('./' + u, map['./' + u.split('?')[0]], u);   // the same address the map gives an import
  assert.match(html, new RegExp(`<script type="module" src="app\\.js\\?v=${sha(path.join(COPY, 'app.js'))}">`));
  for (const css of ['tokens.css', 'app.css', 'kit/kit.css']) assert.ok(html.includes(`href="${css}?v=${sha(path.join(COPY, css))}"`), css);
  assert.ok(html.includes('href="https://fonts.googleapis.com/css2?'), 'outside stylesheets are left alone');
  const report = page('report.html');
  assert.ok(report.indexOf('<script type="importmap"') < report.indexOf('<script type="module">'));
  assert.ok(report.includes(`href="tokens.css?v=${sha(path.join(COPY, 'tokens.css'))}"`));
});

await ok('a page stamped once is refused; a page with no module is refused; the repo copy is never touched', () => {
  assert.throws(() => stampPage(page('index.html'), modulesOf(COPY), COPY), /already stamped/);
  assert.throws(() => stampPage('<html><head></head><body></body></html>', modulesOf(COPY), COPY), /no module/);
  assert.ok(!fs.readFileSync(path.join(V6, 'index.html'), 'utf8').includes('importmap'));
  assert.ok(!before.index.includes('importmap') && !before.report.includes('importmap'));
});

await ok('a changed file gets a new address, an unchanged one keeps its own', () => {
  const map1 = mapOf(page('index.html'));
  fs.writeFileSync(path.join(COPY, 'index.html'), before.index);
  fs.appendFileSync(path.join(COPY, 'fmt.js'), '\n');
  const map2 = modulesOf(COPY);
  assert.notEqual(map1['./fmt.js'], `./fmt.js?v=${map2.get('./fmt.js')}`);
  assert.equal(map1['./data.js'], `./data.js?v=${map2.get('./data.js')}`);
});

await ok('a module that imports a file missing from the copy stops the stamp (a page the build left out)', () => {
  const gone = path.join(COPY, 'pages', 'notes', 'sheet.js'), kept = fs.readFileSync(gone);
  fs.rmSync(gone);
  try { assert.throws(() => modulesOf(COPY), /imports .*sheet\.js, which is not in the copy/); }
  finally { fs.writeFileSync(gone, kept); }
});

await ok('fresh page: the build goes into build.json and the page, and a page from an older build reloads once at a new address', async () => {
  const build = buildOf(modulesOf(COPY));
  const j = JSON.parse(fs.readFileSync(path.join(COPY, 'build.json'), 'utf8'));
  assert.ok(/^[0-9a-f]{10}$/.test(result.build) && j.build === result.build);
  const html = stampPage(before.index, modulesOf(COPY), COPY);
  assert.ok(html.includes(`var b="${build}"`), 'the page carries the build of its own modules');
  assert.ok(html.indexOf('data-lx-stamp-fresh') < html.indexOf('<script type="module"'), 'the check runs before the app');
  const run = async (pageBuild, served, href) => {
    let went = null;
    const code = freshScript(pageBuild).replace(/^<script[^>]*>/, '').replace(/<\/script>\s*$/, '');
    const ctx = { URL, Date, location: { href, replace: u => { went = u; } },
      fetch: async u => { assert.match(u, /^build\.json\?t=\d+$/); return { ok: true, json: async () => ({ build: served }) }; } };
    vm.runInNewContext(code, ctx); await new Promise(r => setTimeout(r, 0)); await new Promise(r => setTimeout(r, 0));
    return went;
  };
  assert.equal(await run('aaaa', 'aaaa', 'https://x/profit/v6/?v7=1#/brand/a/home'), null, 'same build: stays');
  assert.equal(await run('aaaa', 'bbbb', 'https://x/profit/v6/?v7=1#/brand/a/home'), 'https://x/profit/v6/?v7=1&_b=bbbb#/brand/a/home', 'newer build: one reload, hash kept');
  assert.equal(await run('aaaa', 'bbbb', 'https://x/profit/v6/?_b=bbbb#/x'), null, 'already asked for that build: never loops');
  assert.equal(await run('aaaa', 'bbbb', 'https://x/profit/v6/?signin=tok#/x'), null, 'a one-time sign-in link is never reloaded');
  assert.equal(await run('aaaa', 'bbbb', 'https://x/profit/v6/?invite=tok'), null, 'nor an invite link');
  /* a stylesheet change alone gives a new build */
  const css = extrasOf(COPY).find(([n]) => n.endsWith('.css'));
  assert.ok(css, 'the copy has a stylesheet');
  const b1 = buildOf(modulesOf(COPY), extrasOf(COPY));
  const f = path.join(COPY, css[0]), kept = fs.readFileSync(f);
  fs.appendFileSync(f, ' /* x */');
  try { assert.notEqual(buildOf(modulesOf(COPY), extrasOf(COPY)), b1); } finally { fs.writeFileSync(f, kept); }
  void build;
});

fs.rmSync(TMP, { recursive: true, force: true });
done('stamp');
