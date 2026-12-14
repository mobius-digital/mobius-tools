/* Takes the What's new pictures from the app itself, in the sample world, so a picture always shows the real screen.
 *
 *   node profit/v6/tools/whatsnew-shots.mjs                    every recipe below
 *   node profit/v6/tools/whatsnew-shots.mjs customers-flow     only these item ids
 *
 * Needs Google Chrome and cwebp (Homebrew `webp`). No other installs: it serves profit/ itself on a free port, runs
 * Chrome headless through the DevTools protocol, opens ?sample=1&v7=1&theme=light|dark, marks the tour seen, pins the
 * clock to SAMPLE_DAY (the sample numbers follow today's date, so a retake only changes when the app changes), crops
 * the recipe's cards with 24px of page around them, and writes img/whatsnew/<date>-<id>-light.webp and -dark.webp.
 * Pictures wider than 1600 pixels are scaled down to 1600. It prints each picture's w and h: copy them into the item's img in whatsnew.js (tests/whatsnew.mjs checks they
 * match the files).
 *
 * A recipe: { path, cards: ['start of a card title', ...], sel, w, h, maxH, phone }
 *   path   the page after #/brand/<sample brand>/ ('a:' + path for #/agency/all/)
 *   cards  the picture is the box around these cards (title starts with the text); or
 *   sel    a CSS selector for the box; with neither, the first screen
 *   w, h   the window (default 1280 x 1100; phone 390 x 780)
 *   skip   CSS px to leave off the top of the box (the top bar above a page title)
 *   maxH   keep at most this many CSS px of height from the top (default: 3/4 of the width, so a tall card is cut
 *          to its top, never squeezed) */
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { writeFileSync, mkdtempSync, mkdirSync, rmSync, statSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

globalThis.location = globalThis.location || { search: '?v7=1', href: 'http://x/?v7=1', hash: '' };   // menu.js reads it
const { RELEASES } = await import('../whatsnew.js');

export const SAMPLE_DAY = '2026-12-13T12:00:00-06:00';
export const RECIPES = {
  'checkin-calls': { path: 'a:checkin', cards: ['3 campaigns need a call'] },
  'pacing': { path: 'a:all-brands/pacing', cards: ['December pacing'] },
  'creative-best': { path: 'creative/best', cards: ['Videos'] },
  'customers-flow': { path: 'customers/paths', cards: ['Where first-time buyers'] },
  'repeat-color': { path: 'customers/repeat', cards: ['Orders by order number'] },
  'plain-titles': { path: 'store/sales', phone: true, maxH: 660 },
  'menu-v2': { path: 'home', sel: 'nav[aria-label="Menu"]', maxH: 640 },
  'tab-cuts': { path: 'customers/repeat', sel: 'main', skip: 30, maxH: 250 },
  'home-one-card': { path: 'home', cards: ['Sales and ad spend'] },
  'backoffice': { path: 'a:backoffice', cards: ['Errors', 'Uptime'] },
  'alerts-deck': { path: 'a:automations', cards: ['Your automations'] },
  'tests-card': { path: 'creative/tests', cards: ['Test | Hook A vs B'] },
  'ads-over-time': { path: 'ads/channels', cards: ['Ad sales by channel'] },
  'list-growth': { path: 'email/growth', cards: ['New email subscribers'] },
  'together-amazon': { path: 'store/products', cards: ['Most bought together'] },
  'card-habits': { path: 'store/offers', cards: ['Sales with a discount'] },
  'creative-all-platforms': { path: 'creative/overview', cards: ['Where the ad money went', 'Best ads on any platform'] },
  'email-themes': { path: 'email/themes', cards: ['Sends by offer'] },
  'store-offers': { path: 'store/offers', cards: ['Discount depth'] },
  'customers-lifecycle': { path: 'customers/repeat', cards: ['Come-back curve'] },
  'daily-in-app': { path: 'reports/daily', cards: ['Week to date', 'December so far'] },
  'checkin': { path: 'a:checkin', cards: ['Today so far', 'Budgets today'] },
  'morning': { path: 'a:morning', sel: '.mr-card' },
};

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');                 // profit/
const OUT = join(HERE, '..', 'img', 'whatsnew');
const BRAND = 'northlake-golf';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PAD = 24;
const MAX_W = 1600;   // stored width cap: an item shows a picture at most 760 CSS px wide, so this is 2x and a bit
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dateOf = Object.fromEntries(RELEASES.flatMap(r => r.items.map(i => [i.id, r.date])));

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1] === fileURLToPath(import.meta.url)) await main();

async function main() {
  const want = process.argv.slice(2);
  const ids = want.length ? want : Object.keys(RECIPES);
  for (const id of ids) if (!RECIPES[id] || !dateOf[id]) { console.error(`${id}: no recipe or no item`); process.exit(1); }

  /* serve profit/ (the app reads ../ for a few shared files, so the root is profit/, the app is /v6/) */
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon' };
  const server = createServer(async (req, res) => {
    let f;
    try { f = resolve(ROOT, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { res.writeHead(400); return res.end(); }
    if (!f.startsWith(ROOT + sep) && f !== ROOT) { res.writeHead(403); return res.end(); }
    try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(await readFile(f)); }
    catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = `http://127.0.0.1:${server.address().port}/v6/`;

  const prof = mkdtempSync(join(tmpdir(), 'wnshot-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--hide-scrollbars', '--no-first-run', '--force-color-profile=srgb', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let ws = null, bad = 0;
  try {
    const port = await new Promise((res, rej) => { let buf = ''; chrome.stderr.on('data', d => { buf += d; const m = buf.match(/ws:\/\/127\.0\.0\.1:(\d+)\//); if (m) res(m[1]); }); setTimeout(() => rej(new Error('Chrome did not start')), 15000); });
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise(r => ws.addEventListener('open', r));
    let seq = 0; const waiting = new Map();
    ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
    const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; waiting.set(id, m => (m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result))); ws.send(JSON.stringify({ id, method, params })); });
    const run = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text); return r.result.value; };

    await send('Page.enable');
    /* the clock: every page sees SAMPLE_DAY, still ticking */
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const R = Date, off = R.parse(${JSON.stringify(SAMPLE_DAY)}) - R.now();
      class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } }
      globalThis.Date = D; })();` });
    /* the tour and the What's new dot: seen once, in this profile's storage */
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `${BASE}?sample=1&v7=1#/brand/${BRAND}/home` });
    await sleep(2500);
    await run(`(async () => { const d = await import('${BASE}data.js'), t = await import('${BASE}tour.js'), n = await import('${BASE}whatsnew.js');
      d.saveSetting(t.SEEN_KEY, t.TOUR_ID); try { localStorage.setItem(n.SEEN_KEY, n.RELEASES[0].date); } catch {} })()`);

    mkdirSync(OUT, { recursive: true });
    for (const id of ids) {
      const p = RECIPES[id], w = p.w || (p.phone ? 390 : 1280), vh = p.h || (p.phone ? 780 : 1100);
      const hash = p.path.startsWith('a:') ? `#/agency/all/${p.path.slice(2)}` : `#/brand/${BRAND}/${p.path}`;
      const sizes = [], done = [];
      for (const theme of ['light', 'dark']) {
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: vh, deviceScaleFactor: 2, mobile: !!p.phone });
        await send('Emulation.setEmulatedMedia', { media: 'screen', features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
        await send('Page.navigate', { url: `${BASE}?sample=1&v7=1&theme=${theme}${hash}` });
        await sleep(4500);
        const b = await run(`(async () => {
          await document.fonts.ready;
          const want = ${JSON.stringify((p.cards || []).map(c => c.toLowerCase()))};
          let els = [];
          if (want.length) {
            const cards = [...document.querySelectorAll('main .l7-card, main .l7-hero')];
            for (const w of want) { const c = cards.find(c => { const t = c.querySelector('h1, h2, h3'); return t && t.textContent.trim().toLowerCase().startsWith(w); }); if (!c) return { miss: w }; els.push(c); }
          } else if (${JSON.stringify(p.sel || '')}) { const e = document.querySelector(${JSON.stringify(p.sel || '')}); if (!e) return { miss: ${JSON.stringify(p.sel || '')} }; els = [e]; }
          for (const e of els) { e.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 500)); }
          scrollTo(0, 0); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); await new Promise(r => setTimeout(r, 400));
          if (!els.length) return { x: 0, y: 0, w: innerWidth, h: innerHeight, full: true };
          const bs = els.map(e => e.getBoundingClientRect());
          const x0 = Math.min(...bs.map(b => b.left)), y0 = Math.min(...bs.map(b => b.top)), x1 = Math.max(...bs.map(b => b.right)), y1 = Math.max(...bs.map(b => b.bottom));
          const sk = ${+p.skip || 0};
          return { x: x0 + scrollX, y: y0 + scrollY + sk, w: x1 - x0, h: y1 - y0 - sk };
        })()`);
        if (!b || b.miss) { console.error(`${id}: nothing matches "${b && b.miss}" on ${hash}`); bad++; break; }
        const pad = b.full ? 0 : PAD;
        const cw = Math.round(b.w + 2 * pad);
        const maxH = p.maxH || (p.phone || b.full ? 99999 : Math.round(cw * 0.75));
        const ch = Math.min(Math.round(b.h + 2 * pad), maxH);
        const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: cw, height: ch, scale: 1 } });
        const png = join(prof, `${id}-${theme}.png`);
        writeFileSync(png, Buffer.from(shot.data, 'base64'));
        const out = join(prof, `${dateOf[id]}-${id}-${theme}.webp`);
        done.push([out, join(OUT, `${dateOf[id]}-${id}-${theme}.webp`)]);
        const outW = Math.min(cw * 2, MAX_W), outH = Math.round(ch * 2 * outW / (cw * 2));
        execFileSync('cwebp', ['-quiet', '-q', '82', '-m', '6', ...(outW < cw * 2 ? ['-resize', String(outW), String(outH)] : []), png, '-o', out]);
        sizes.push(`${theme} ${Math.round(statSync(out).size / 1024)} KB`);
        if (theme === 'light') sizes.unshift(`w: ${outW}, h: ${outH}`);
      }
      if (done.length === 2) { for (const [from, to] of done) copyFileSync(from, to); console.log(`${id}: ${sizes.join(', ')}`); }
    }
  } finally {
    try { ws && ws.close(); } catch {}
    chrome.kill(); server.close();
    await new Promise(r => { if (chrome.exitCode != null) return r(); chrome.once('exit', r); setTimeout(r, 3000); });
    try { rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
  }
  process.exit(bad ? 1 : 0);
}
