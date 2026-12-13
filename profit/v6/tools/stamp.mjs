/* Stamps a published copy of v6 so a fresh page load never mixes old and new modules. (A tab left open across a deploy
 * keeps its old map, and a page it opens later gets the new file at the old stamp, the same as before this tool. The
 * reload on a new build in PR 443 closes that.)
 *
 *   node profit/v6/tools/stamp.mjs <folder>        <folder> = the v6 folder of the copy being published
 *
 * Why: GitHub Pages serves every file with max-age=600 and no version in the address, so for ten minutes after a deploy
 * a browser could hold old copies of some modules and fetch new copies of others (a new page importing a name an old
 * kept module does not export fails to load). There is no bundler and no build, so the publish step runs this instead:
 *   - every module gets a content stamp, ?v=<first 10 of its sha256>, through an import map written into index.html
 *     and report.html. The map catches every import (static, dynamic, relative), so no source file changes.
 *   - the entry script, the modulepreload links and the stylesheets in those two pages get the same stamp.
 * A changed file gets a new address (never a kept old copy); an unchanged file keeps its address and its cache.
 * The repo copy is never stamped: local runs and the tools.* site (served straight from the branch) work as before.
 * Runs only in the GitHub Pages publish workflow under .github. The Cloudflare build (.github/pages/build-site.sh)
 * versions v6 by path instead (/_v/<build>/, PR 443), so the two schemes never stack; once the move to Cloudflare is
 * done this tool and its workflow step can go. Fails (exit 1) if a page has no module to stamp, was stamped already,
 * or a module imports a file that is not in the copy, so a broken build cannot ship stamped. */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKIP = new Set(['tests', 'tools', 'node_modules']);
const PAGES = ['index.html', 'report.html', 'campaign.html', 'review.html'];
const MARK = 'data-lx-stamp';

const stampOf = file => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 10);
const posix = p => p.split(sep).join('/');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) { if (!SKIP.has(name)) walk(full, out); } else if (name.endsWith('.js')) out.push(full);
  }
  return out;
}

/* The relative module specifiers one file names: import x from '...', export ... from '...', import '...', import('...'). */
export function specifiersIn(text) {
  const out = new Set();
  for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"\n]+?\.js)\1/g)) out.add(m[2]);
  return [...out];
}

/** Every module of the copy at `dir`, plus the files outside it that its modules import (../v5/engine-paths.js).
    -> Map(relative address from the v6 folder -> stamp) */
export function modulesOf(dir) {
  const root = resolve(dir), files = new Set(walk(root)), queue = [...files];
  while (queue.length) {
    const file = queue.pop();
    for (const spec of specifiersIn(readFileSync(file, 'utf8'))) {
      const target = resolve(dirname(file), spec.split('?')[0]);
      if (files.has(target)) continue;
      /* An import of a file that is not in the copy is a hole in the build (a page module the publish left out): stop. */
      if (!existsSync(target)) throw new Error(`${posix(relative(root, file))} imports ${spec}, which is not in the copy`);
      files.add(target); queue.push(target);
    }
  }
  const map = new Map();
  for (const f of [...files].sort()) {
    const rel = posix(relative(root, f));
    map.set(rel.startsWith('.') ? rel : './' + rel, stampOf(f));
  }
  return map;
}

/** The build id: one stamp over every module's stamp plus the pages and stylesheets (`extra`: [name, stamp] pairs), so
    any changed module, page or stylesheet gives a new build. */
export const buildOf = (mods, extra = []) => createHash('sha256').update(JSON.stringify([[...mods].sort(), [...extra].sort()])).digest('hex').slice(0, 10);

/** The pages and every stylesheet of the copy, with their content stamps (read before the pages are stamped). */
export function extrasOf(dir) {
  const out = [];
  for (const name of PAGES) { const f = join(dir, name); if (existsSync(f)) out.push([name, stampOf(f)]); }
  const css = (d, acc = []) => { for (const n of readdirSync(d)) { const f = join(d, n); if (statSync(f).isDirectory()) { if (!SKIP.has(n)) css(f, acc); } else if (n.endsWith('.css')) acc.push(f); } return acc; };
  for (const f of css(dir)) out.push([posix(relative(dir, f)), stampOf(f)]);
  return out;
}

/* FRESH PAGE (2026-12-02): GitHub Pages also keeps index.html itself for ten minutes, so the import map above could be
   ten minutes old and a publish did not show. The page carries its build and asks build.json (a new address each time,
   so neither the browser nor the edge serves a kept copy) whether a newer build is out; if so it reloads once at a new
   address (?_b=<build>), which no cache holds. It never loops: a page already opened for that build stays. */
export function freshScript(build) {
  /* The address is read when the answer comes back, not at parse: the app may have changed the route or stripped a
     one-time ?signin= token meanwhile. A sign-in or invite link is never reloaded (the token is single use). */
  return `<script ${MARK}-fresh>(function(){try{var b=${JSON.stringify(build)};if(/[?&](signin|invite)=/.test(location.search))return;` +
    `fetch("build.json?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(j){` +
    `var u=new URL(location.href);if(!j||!j.build||j.build===b||u.searchParams.get("_b")===j.build)return;` +
    `if(u.searchParams.has("signin")||u.searchParams.has("invite"))return;u.searchParams.set("_b",j.build);location.replace(u.toString());` +
    `}).catch(function(){})}catch(e){}})();</script>\n`;
}

/** The page's head with the import map and every local script, preload and stylesheet stamped. */
export function stampPage(html, mods, dir, build = buildOf(mods)) {
  if (html.includes(MARK)) throw new Error('already stamped');
  const at = ['<link rel="modulepreload"', '<script type="module"'].map(t => html.indexOf(t)).filter(i => i >= 0);
  if (!at.length) throw new Error('no module script or modulepreload link to stamp');
  const imports = Object.fromEntries([...mods].map(([k, v]) => [k, `${k}?v=${v}`]));
  const map = `<script type="importmap" ${MARK}>${JSON.stringify({ imports })}</script>\n` + freshScript(build);
  const local = u => !/^(?:[a-z]+:|\/\/|\/|#|data:)/i.test(u) && !u.includes('?');
  const stampUrl = u => {
    const key = u.startsWith('.') ? u : './' + u;
    if (mods.has(key)) return `${u}?v=${mods.get(key)}`;
    const file = join(dir, u);
    return existsSync(file) ? `${u}?v=${stampOf(file)}` : u;
  };
  const i = Math.min(...at);
  let out = html.slice(0, i) + map + html.slice(i);
  out = out.replace(/<link\b[^>]*\brel="(?:modulepreload|stylesheet)"[^>]*>/g, tag => tag.replace(/\bhref="([^"]+)"/, (m, u) => (local(u) ? `href="${stampUrl(u)}"` : m)));
  out = out.replace(/<script\b[^>]*\btype="module"[^>]*>/g, tag => tag.replace(/\bsrc="([^"]+)"/, (m, u) => (local(u) ? `src="${stampUrl(u)}"` : m)));
  return out;
}

/** Stamps the pages of the copy at `dir` in place. -> { modules, pages } */
export function stamp(dir) {
  const mods = modulesOf(dir), pages = [], build = buildOf(mods, extrasOf(dir));
  for (const name of PAGES) {
    const file = join(dir, name);
    if (!existsSync(file)) continue;
    writeFileSync(file, stampPage(readFileSync(file, 'utf8'), mods, dir, build));
    pages.push(name);
  }
  if (!pages.length) throw new Error('no page to stamp in ' + dir);
  writeFileSync(join(dir, 'build.json'), JSON.stringify({ build, at: new Date().toISOString() }));
  return { modules: mods.size, pages, build };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir || !existsSync(join(dir, 'index.html'))) { console.error('usage: node stamp.mjs <the v6 folder of the copy being published>'); process.exit(1); }
  try {
    const r = stamp(dir);
    console.log(`stamp: ${r.modules} modules, ${r.pages.join(' and ')} stamped, build ${r.build}`);
  } catch (e) { console.error('stamp: ' + e.message); process.exit(1); }
}
