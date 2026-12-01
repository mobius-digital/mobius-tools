// node tests/_sidescroll.mjs (from profit/v6). A browser check, kept out of the plain node loop (the leading _ ):
// every BUILT route, in the sample world, at 390px wide (a phone), as the owner, the team and a client, must not be
// wider than the screen (no sideways page scroll; audit DESIGN-5). It starts its own static server on profit/ and
// needs Playwright (npm i playwright) and Chrome; without them it says so and passes.
// Options: ROLES=owner,team WIDTH=390 ONLY=<regex> PW=<node_modules/playwright> node tests/_sidescroll.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const profit = path.resolve(here, '..', '..');
let chromium;
/* Playwright from this folder's node_modules, or from PW=<a node_modules/playwright folder> */
try { ({ chromium } = await import(process.env.PW ? pathToFileURL(path.join(process.env.PW, 'index.mjs')).href : 'playwright')); }
catch { console.log('sidescroll: skipped, Playwright is not installed here (npm i playwright, or PW=<path to node_modules/playwright>)'); process.exit(0); }

/* the BUILT list, read from router.js as text (router.js needs a page to import) */
const src = fs.readFileSync(path.join(here, '..', 'router.js'), 'utf8');
const set = (src.match(/BUILT = new Set\(\[([\s\S]*?)\]\)/) || [])[1] || '';
const built = [...new Set([...set.matchAll(/'([a-z-]+\/[a-z-]+)'/g), ...src.matchAll(/BUILT\.add\('([a-z-]+\/[a-z-]+)'\)/g)].map(m => m[1]))];
const AGENCY = ['all-brands', 'meetings', 'team', 'money', 'clients', 'approvals', 'notes', 'tracking'];
const TOP = ['design', 'data', 'gallery'];
const hashOf = key => { const [line, tab] = key.split('/');
  return TOP.includes(line) ? '#/' + line : AGENCY.includes(line) ? `#/agency/all/${line}/${tab}` : `#/brand/northlake-golf/${line}/${tab}`; };

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(profit, p);
  if (!f.startsWith(profit)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(b); });
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/v6/?sample=1`;

const width = +(process.env.WIDTH || 390);
const roles = (process.env.ROLES || 'owner,team,client').split(',');
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
let browser;
try { browser = await chromium.launch({ channel: 'chrome' }); } catch { try { browser = await chromium.launch(); } catch (e) { console.log('sidescroll: skipped, no browser (' + e.message.split('\n')[0] + ')'); server.close(); process.exit(0); } }

let pass = 0, fail = 0;
for (const role of roles) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  for (const key of built) {
    if (role === 'client' && (AGENCY.includes(key.split('/')[0]) || TOP.includes(key.split('/')[0]))) continue;
    if (role === 'team' && TOP.includes(key.split('/')[0])) continue;
    if (only && !only.test(key)) continue;
    const url = base + (role === 'owner' ? '' : '&as=' + role) + hashOf(key);
    await page.goto(url, { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(500);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth);
    /* .main clips sideways overflow, so also look for anything inside it that runs past its right edge and is not in a
       scroller of its own (it would be cut, not scrolled); decoration (aria-hidden, the glow) does not count */
    const cut = await page.evaluate(() => {
      const main = document.querySelector('.main'); if (!main) return [];
      const edge = main.getBoundingClientRect().right;
      const inScroller = el => { for (let q = el.parentElement; q && q !== main; q = q.parentElement) { if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(q).overflowX)) return true; } return false; };
      return [...main.querySelectorAll('*')].filter(el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && r.right > edge + 1 && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && !el.closest('[aria-hidden="true"]') && !/glow/.test(String(el.className)) && cs.position !== 'fixed' && !inScroller(el); })
        .slice(0, 3).map(el => el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] + ' ' + Math.round(el.getBoundingClientRect().right));
    });
    /* a tap at the top and bottom edge of each segmented button lands on that button (wrapped rows must not steal taps) */
    const stolen = await page.evaluate(() => { const bad = [];
      for (const b of document.querySelectorAll('.seg button')) { const r = b.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
        const x = r.left + r.width / 2; for (const y of [r.top + 1, r.bottom - 1]) { const e = document.elementFromPoint(x, y); if (e && e !== b && !b.contains(e) && e.closest('.seg')) bad.push(b.textContent.trim().slice(0, 16)); } }
      return [...new Set(bad)].slice(0, 3); });
    if (stolen.length) { fail++; console.log(`FAIL ${role} ${key}: a tap on the edge of ${stolen.join(', ')} lands on another button`); continue; }
    if (wide > width + 1) { fail++; console.log(`FAIL ${role} ${key}: the page is ${wide}px on a ${width}px screen`); }
    else if (cut.length) { fail++; console.log(`FAIL ${role} ${key}: cut at the right edge: ${cut.join(', ')}`); }
    else { pass++; console.log(`ok   ${role} ${key}`); }
  }
  await ctx.close();
}
await browser.close();
server.close();
console.log(`sidescroll: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
