/* Reports > Documents (2026-12-14, Cole on the Grunk best sellers page): the hand-built pages made for this brand (a
   best sellers read, a growth plan, a walk-through), each on its own public link (profit/r.html?t=<token>). The old
   app had them on Documents and Agency > Shared links; the new app had no place to find one.
   Reads: profit GET /api/client-pages?act=<brand id>. The team gets every page of the brand with its opens; a client
   login gets only the live ones, without who made them or how often they were opened (the worker and brandguard filter
   it; "See as client" filters here the same way).
   2026-12-14 (later, Cole: "why don't these show up in the app, what happened to the sidebar?"): Open shows the page
   INSIDE the app (#/reports/documents?doc=<token>), sidebar and all.
   2026-12-16 (Cole: "why is it bordered around something, why not just show the page", "full screen takes you away"):
   the open page is kit/docview.js, a layer that fills everything right of the menu, with full screen inside the app.
   This file is the list, and it draws behind an open page so Back is instant. The list shows each page as a
   picture of its own top (previewDoc), so it is found by look as well as by name. The public link stays for people with
   no login: Copy link. Opening in the app does not add to "Opened".
   Writes: Turn off (team only) = POST /api/client-page/revoke { token }. The link then shows "This page is not
   available". Pushing a page again under the same slug turns it back on. */

import { h, ic } from '../../kit/v7-dom.js';
import { addStyles } from '../../kit.js';
import { btn, stateBox, toast7, relTime } from '../../kit/v7.js';
import { docOfHash, docOfQuery, pageDoc, whenOf, dayOf, openDoc, warmDoc, previewDoc, hashWith, closeDoc, docOpen, nameDoc } from '../../kit/docview.js';
import { confirm } from '../../kit/overlay.js';
import { load, enc } from '../../reads.js';
import { write } from '../../write.js';
import { session } from '../../session.js';
import { clientView } from '../../kit/blocks.js';
import { isSample } from '../../data.js';
import { isClientView } from '../plan/model.js';
import { hashQuery, setParams } from '../plan/style.js';

const day = s => dayOf(s) || '-';

/** The rows a viewer sees. client: live pages only, no opens. Newest change first. Pure. */
export function docRows(pages, { client = false } = {}) {
  const list = (Array.isArray(pages) ? pages : []).filter(p => p && p.token && (!client || !p.revoked));
  return list.map(p => ({
    token: p.token, slug: p.slug || '', name: p.title || p.slug || 'Untitled page', url: p.url || null,
    updated: p.updated_at || p.created_at || '', live: !p.revoked,
    views: client ? null : +p.views || 0, last: client ? null : p.last_view || null,
  })).sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
}

/** The one sentence under the title. Pure. */
export function docSay(rows, { client = false, brand = 'this brand' } = {}) {
  const live = rows.filter(r => r.live);
  if (!rows.length) return client ? 'Nothing here yet. When your team makes a page for you, its link shows here.' : `No documents made for ${brand} yet.`;
  const n = live.length, docs = n === 1 ? '1 document' : `${n} documents`;
  if (client) return `${docs} made for you.`;
  const opens = live.reduce((t, r) => t + (r.views || 0), 0);
  const off = rows.length - n;
  return `${docs} live, opened ${opens === 1 ? 'once' : opens + ' times'}${off ? `, ${off} turned off` : ''}.`;
}

/* the sample world's pages (?sample=1), so the tab can be reviewed with no login */
const SAMPLE_PAGES = [
  { token: 'a1b2c3d4e5f60718293a4b5c6d7e8f90', slug: 'best-sellers-2026-12', title: 'Best sellers by design', created_at: '2026-12-14 20:42:35', updated_at: '2026-12-14 20:50:01', revoked: false, views: 6, last_view: '2026-12-14 22:30:43', url: '../r.html?t=a1b2c3d4e5f60718293a4b5c6d7e8f90' },
  { token: 'b2c3d4e5f60718293a4b5c6d7e8f90a1', slug: 'mystery-box-store', title: 'Mystery box in the store', created_at: '2026-12-14 23:18:44', updated_at: '2026-12-14 23:18:44', revoked: false, views: 1, last_view: '2026-12-14 23:18:47', url: '../r.html?t=b2c3d4e5f60718293a4b5c6d7e8f90a1' },
  { token: 'c3d4e5f60718293a4b5c6d7e8f90a1b2', slug: 'hook-book', title: 'Hook book', created_at: '2026-11-24 02:32:14', updated_at: '2026-11-24 02:32:14', revoked: true, views: 3, last_view: '2026-11-24 04:06:02', url: '../r.html?t=c3d4e5f60718293a4b5c6d7e8f90a1b2' },
];

const CSS = `
.rp7-doc .doc-say { margin: 0 0 16px; font-size: 14px; line-height: 20px; color: var(--ink-2); max-width: 72ch; }
.rp7-doc .doc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), min(100%, 460px))); gap: 20px; margin: 0; padding: 0; list-style: none; }
.rp7-doc .doc-one { position: relative; display: flex; flex-direction: column; border-radius: 16px; overflow: hidden; background: var(--surface); box-shadow: 0 0 0 1px var(--line), var(--sh-tile); transition: box-shadow .16s ease; }
.rp7-doc .doc-one .doc-pic { border-bottom: 1px solid var(--line); }
.rp7-doc .doc-cap { flex: 1; padding: 14px 16px 2px; }
.rp7-doc .doc-cap h2 { margin: 0; font: 600 19px/24px var(--display); letter-spacing: -.01em; color: var(--ink); text-wrap: balance; }
.rp7-doc .doc-cap h2 a { color: inherit; text-decoration: none; }
/* the whole tile opens the page: the name's link covers it, the tile's own buttons sit on top */
.rp7-doc .doc-cap h2 a::after { content: ''; position: absolute; inset: 0; border-radius: 16px; }
.rp7-doc .doc-cap h2 a:focus-visible { outline: none; }
.rp7-doc .doc-cap h2 a:focus-visible::after { outline: 2px solid var(--ink); outline-offset: -2px; }
@media (hover: hover) { .rp7-doc .doc-one:has(h2 a:hover) { box-shadow: 0 0 0 1.5px var(--ember), var(--sh-tile); } }
.rp7-doc .doc-cap p { margin: 4px 0 0; font-size: 13px; line-height: 19px; color: var(--ink-2); }
.rp7-doc .doc-do { position: relative; z-index: 1; display: flex; justify-content: space-between; gap: 4px; padding: 6px 6px 8px; pointer-events: none; }
.rp7-doc .doc-do .l7-btn { pointer-events: auto; min-height: 40px; min-width: 44px; }
/* the card takes its page's ground (docview.js), so the picture's fade runs into the name */
.rp7-doc .doc-one[data-ink] .doc-pic { border-bottom-color: transparent; }
.rp7-doc .doc-do .doc-offb { color: var(--muted); }
.rp7-doc .doc-off { margin: 32px 0 0; max-width: 760px; }
/* a dark card on a light list keeps an edge like the others */
.rp7-doc .doc-one[data-ink="light"] { box-shadow: 0 0 0 1px rgba(20, 16, 12, .14), inset 0 0 0 1px rgba(255, 255, 255, .1), var(--sh-tile); }
.rp7-doc .doc-off h2 { margin: 0 0 4px; font: 600 15px/22px var(--sans); color: var(--ink); }
.rp7-doc .doc-off > p { margin: 0 0 8px; font-size: 13px; line-height: 19px; color: var(--ink-2); }
.rp7-doc .doc-off ul { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--line); }
.rp7-doc .doc-off li { display: flex; flex-wrap: wrap; gap: 2px 10px; align-items: baseline; padding: 12px 0; border-bottom: 1px solid var(--line); font-size: 14px; color: var(--ink); }
.rp7-doc .doc-off li .ic { width: 16px; height: 16px; align-self: center; color: var(--muted); }
.rp7-doc .doc-off li span { font-size: 13px; color: var(--ink-2); }
`;

/* The page itself is kit/docview.js: one layer that fills everything right of the menu. */
export { docOfQuery, pageDoc, whenOf };

async function copyLink(r) {
  try { await navigator.clipboard.writeText(new URL(r.url, location.href).href); toast7({ text: 'Link copied. Anyone with it can open the page, no sign in.' }); }
  catch { toast7({ text: 'Could not copy. The link: ' + r.url }); }
}

const viewerIsClient = ctx => !!(isClientView({ session: ctx.session || session(), query: hashQuery(), sample: isSample() }) || clientView() || (session() || {}).role === 'client');

/* An open page that is not a live page of this brand (a link from another brand, or one just turned off): the list, said
   plainly. A page pushed a moment ago is not in a kept list yet, so the list is read again before saying so; a list
   that could not be read closes nothing. */
let checked = null;
async function checkOpen(ctx, rows, client) {
  const at = docOfHash(location.hash), has = list => list.some(r => r.token === at.token && r.live);
  if (!at || isSample() || has(rows) || checked === at.token) return;
  checked = at.token;
  const r = await load(`/api/client-pages?act=${enc(ctx.brand.id)}`, 'profit', { fresh: true });
  checked = null;
  if (!r.data || docOpen() !== at.token || has(docRows(r.data.pages, { client }))) return;
  setParams({ doc: null, full: null });
  closeDoc();
  toast7({ text: 'That document is not live here. These are the ones that are.', icon: 'lock' });
}

function render(el, ctx, d) {
  addStyles('rp7-doc', CSS);
  const client = viewerIsClient(ctx);
  const brand = (ctx.brand && ctx.brand.name) || 'this brand';
  const rows = docRows(d.pages, { client });
  for (const r of rows) nameDoc(r.token, r.name);
  checkOpen(ctx, rows, client);
  /* fresh numbers that change nothing leave the pictures alone */
  const sig = JSON.stringify([client, brand, rows]);
  if (el.firstChild && el.firstChild.docSig === sig) return;
  const page = h('div', { class: 'l7 rp7-doc' });
  page.docSig = sig;
  if (!rows.length) {
    page.append(stateBox({ kind: 'empty', title: 'No documents yet',
      text: client ? 'Plans, reads and walk-throughs your team makes for you show here, each with its own link.'
        : 'Pages pushed for this brand (a best sellers read, a growth plan, a walk-through) show here with their link and how often they were opened.' }));
    el.replaceChildren(page); return;
  }

  const turnOff = async r => {
    const yes = await confirm({ title: `Turn off "${r.name}"?`, text: 'Anyone who opens the link sees "This page is not available". Publishing it again from Claude brings it back.', yes: 'Turn off', tone: 'bad' });
    if (!yes) return;
    try {
      await write('clientpage.revoke', { token: r.token });
      toast7({ text: 'Turned off. The link no longer opens.' });
      const fresh = await load(`/api/client-pages?act=${enc(ctx.brand.id)}`, 'profit', { fresh: true }).catch(() => null);
      if (fresh && fresh.data) render(el, ctx, { pages: fresh.data.pages || [] });
    } catch (e) { toast7({ text: 'Not turned off: ' + String((e && e.message) || e) }); }
  };

  const opened = r => (r.views ? `opened ${r.views === 1 ? 'once' : r.views + ' times'}` : 'link not opened yet');
  const lastOpen = r => { const w = whenOf(r.last); return w ? `Link last opened ${relTime(w)}` : null; };
  const tile = r => h('li', { class: 'doc-one' }, previewDoc(r.token),
    h('div', { class: 'doc-cap' },
      h('h2', null, h('a', { href: hashWith(location.hash, { doc: r.token, full: null }), onPointerenter: () => warmDoc(r.token),
        onClick: e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); openDoc(r.token); } }, r.name)),
      h('p', { title: client ? null : lastOpen(r) }, 'Updated ' + day(r.updated) + (client ? '' : ' · ' + opened(r)))),
    h('div', { class: 'doc-do' },
      r.url ? btn('Copy link', { kind: 'quiet', icon: 'link', aria: `Copy the link to ${r.name}`, onClick: () => copyLink(r) }) : null,
      client ? null : btn('Turn off', { kind: 'quiet doc-offb', aria: `Turn off ${r.name}`, onClick: () => turnOff(r) })));
  const live = rows.filter(r => r.live), off = rows.filter(r => !r.live);
  page.append(h('p', { class: 'doc-say' }, docSay(rows, { client, brand }) + " Anyone with a document's link can open it, no sign in."),
    h('ul', { class: 'doc-grid', 'aria-label': client ? 'Documents made for you' : `Documents made for ${brand}` }, live.map(tile)));
  if (off.length) page.append(h('section', { class: 'doc-off' }, h('h2', null, 'Turned off'),
    h('p', null, 'These links no longer open. Publishing a page again from Claude brings it back.'),
    h('ul', null, off.map(r => h('li', null, ic('lock'), r.name, h('span', null, 'Updated ' + day(r.updated)))))));
  el.replaceChildren(page);
}

export default {
  title: () => 'Documents',
  controls: [],
  async load(ctx) {
    if (!ctx.brand) return null;
    if (isSample()) return { pages: SAMPLE_PAGES };
    const r = await load(`/api/client-pages?act=${enc(ctx.brand.id)}`, 'profit', { maxAge: 60e3 });
    return { pages: (r.data && r.data.pages) || [] };
  },
  render(el, ctx, d) {
    if (!d) { el.replaceChildren(h('div', { class: 'l7' }, stateBox({ kind: 'empty', title: 'Pick a brand', text: 'Documents go one brand at a time.' }))); return; }
    render(el, ctx, d);
  },
};
