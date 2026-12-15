/* Reports > Documents (2026-12-14, Cole on the Grunk best sellers page): the hand-built pages made for this brand (a
   best sellers read, a growth plan, a walk-through), each on its own public link (profit/r.html?t=<token>). The old
   app had them on Documents and Agency > Shared links; the new app had no place to find one.
   Reads: profit GET /api/client-pages?act=<brand id>. The team gets every page of the brand with its opens; a client
   login gets only the live ones, without who made them or how often they were opened (the worker and brandguard filter
   it; "See as client" filters here the same way).
   2026-12-14 (later, Cole: "why don't these show up in the app, what happened to the sidebar?"): Open shows the page
   INSIDE the app (#/reports/documents?doc=<token>), sidebar and all, in the same sandboxed frame r.html uses (scripts
   run, no access to the app session). The public link stays for people with no login: Copy link. Opening in the app
   reads /api/client-page/:token?count=0, so the team looking does not add to "Opened".
   Writes: Turn off (team only) = POST /api/client-page/revoke { token }. The link then shows "This page is not
   available". Pushing a page again under the same slug turns it back on. */

import { h } from '../../kit/v7-dom.js';
import { addStyles } from '../../kit.js';
import { card, table7, btn, stateBox, stateChip, toast7, relTime, skeleton7 } from '../../kit/v7.js';
import { confirm } from '../../kit/overlay.js';
import { load, enc } from '../../reads.js';
import { write } from '../../write.js';
import { session } from '../../session.js';
import { clientView } from '../../kit/blocks.js';
import { isSample } from '../../data.js';
import { isClientView } from '../plan/model.js';
import { hashQuery, setParams } from '../plan/style.js';

/** D1 time ('2026-12-14 15:02:11', UTC) -> a Date. */
export const whenOf = s => (s ? new Date(String(s).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z')) : null);
const day = s => { const d = whenOf(s); return d && !isNaN(d) ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) : '-'; };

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
  if (!rows.length) return client ? 'Nothing here yet. When your team makes a page for you, its link shows here.' : `No pages made for ${brand} yet.`;
  const n = live.length, pages = n === 1 ? '1 page' : `${n} pages`;
  if (client) return `${pages} made for you, each on its own link.`;
  const opens = live.reduce((t, r) => t + (r.views || 0), 0);
  const off = rows.length - n;
  return `${pages} live, opened ${opens === 1 ? 'once' : opens + ' times'}${off ? `, ${off} turned off` : ''}.`;
}

/* the sample world's pages (?sample=1), so the tab can be reviewed with no login */
const SAMPLE_PAGES = [
  { token: 'a1b2c3d4e5f60718293a4b5c6d7e8f90', slug: 'best-sellers-2026-12', title: 'Best sellers by design', created_at: '2026-12-14 20:42:35', updated_at: '2026-12-14 20:50:01', revoked: false, views: 6, last_view: '2026-12-14 22:30:43', url: '../r.html?t=a1b2c3d4e5f60718293a4b5c6d7e8f90' },
  { token: 'b2c3d4e5f60718293a4b5c6d7e8f90a1', slug: 'mystery-box-store', title: 'Mystery box in the store', created_at: '2026-12-14 23:18:44', updated_at: '2026-12-14 23:18:44', revoked: false, views: 1, last_view: '2026-12-14 23:18:47', url: '../r.html?t=b2c3d4e5f60718293a4b5c6d7e8f90a1' },
  { token: 'c3d4e5f60718293a4b5c6d7e8f90a1b2', slug: 'hook-book', title: 'Hook book', created_at: '2026-11-24 02:32:14', updated_at: '2026-11-24 02:32:14', revoked: true, views: 3, last_view: '2026-11-24 04:06:02', url: '../r.html?t=c3d4e5f60718293a4b5c6d7e8f90a1b2' },
];

const CSS = `
.rp7-doc .l7-tbl td.act { white-space: nowrap; text-align: right; }
.rp7-doc .l7-tbl td.act .l7-btn + .l7-btn { margin-left: 6px; }
.rp7-doc .doc-sub { display: block; font-size: 12px; color: var(--muted); font-weight: 400; margin-top: 2px; }
.rp7-doc .doc-t { color: inherit; text-decoration: none; font-weight: 600; }
.rp7-doc .doc-t:hover { text-decoration: underline; text-underline-offset: 3px; }
.rp7-doc .doc-note { font-size: 13px; color: var(--muted); padding: 4px 16px 14px; margin: 0; }
.rp7-view { display: grid; gap: 12px; }
.rp7-view .vw-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.rp7-view .vw-t { flex: 1 1 240px; min-width: 0; }
.rp7-view .vw-t b { display: block; font-family: var(--display); font-size: 20px; font-weight: 600; letter-spacing: -.01em; line-height: 1.2; }
.rp7-view .vw-t small { color: var(--muted); font-size: 12.5px; }
.rp7-view iframe { display: block; width: 100%; height: calc(100dvh - 170px); min-height: 520px; border: 0; border-radius: 16px;
  background: var(--bg); box-shadow: var(--sh-1); }
`;

/* The doc to show, from the hash (?doc=<32 hex>). Pure on its input. */
export const docOfQuery = q => { const t = new URLSearchParams(String(q || '')).get('doc') || ''; return /^[a-f0-9]{32}$/.test(t) ? t : null; };

/* A page written for the artifact frame may be a fragment: give it a standards document. Links that leave the page
   open in a new tab (the sandbox blocks them in place); in-page #jumps scroll by hand. Same as profit/r.html. */
const LINKS = '<script>document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("a[href]");if(!a)return;const h=a.getAttribute("href");if(h.startsWith("#")){e.preventDefault();const t=h.length>1&&document.getElementById(decodeURIComponent(h.slice(1)));if(t)t.scrollIntoView();}else a.target="_blank"},true)<\/script>';
export const pageDoc = html => (/^\s*<!doctype/i.test(html) ? String(html).replace(/<head[^>]*>/i, m => m + LINKS)
  : '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + LINKS + html);

async function copyLink(r) {
  try { await navigator.clipboard.writeText(new URL(r.url, location.href).href); toast7({ text: 'Link copied. Anyone with it can open the page, no sign in.' }); }
  catch { toast7({ text: 'Could not copy. The link: ' + r.url }); }
}

/** One page, inside the app. */
async function viewer(el, ctx, d, r) {
  addStyles('rp7-doc', CSS);
  const back = () => { setParams({ doc: null }); render(el, ctx, d); };
  const frame = h('div', null, skeleton7('rows', { n: 6 }));
  const page = h('div', { class: 'l7 rp7-view' },
    h('div', { class: 'vw-bar' },
      btn('All documents', { kind: 'quiet', onClick: back }),
      h('span', { class: 'vw-t' }, h('b', null, r.name), h('small', null, 'Updated ' + day(r.updated))),
      r.url ? btn('Copy link', { kind: 'quiet', onClick: () => copyLink(r) }) : null,
      r.url ? h('a', { class: 'l7-btn', href: r.url, target: '_blank', rel: 'noopener noreferrer' }, h('span', null, 'Full screen')) : null),
    frame);
  el.replaceChildren(page);
  const got = isSample() ? { data: { title: r.name, html: '<p style="font:16px system-ui;padding:24px">Sample page.</p>' } }
    : await load(`/api/client-page/${enc(r.token)}?count=0`, 'profit', { fresh: true });
  if (!page.isConnected) return;
  if (!got.data || !got.data.html) { frame.replaceChildren(stateBox({ kind: 'error', title: 'This page did not open', text: 'Try again, or use Full screen.' })); return; }
  const f = h('iframe', { title: r.name, sandbox: 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads' });
  f.srcdoc = pageDoc(got.data.html);
  frame.replaceChildren(f);
}

const viewerIsClient = ctx => !!(isClientView({ session: ctx.session || session(), query: hashQuery(), sample: isSample() }) || clientView() || (session() || {}).role === 'client');

function render(el, ctx, d) {
  addStyles('rp7-doc', CSS);
  const client = viewerIsClient(ctx);
  const want = docOfQuery(hashQuery());
  const open = r => { setParams({ doc: r.token }); viewer(el, ctx, d, r); };
  const brand = (ctx.brand && ctx.brand.name) || 'this brand';
  const rows = docRows(d.pages, { client });
  const hit = want && rows.find(r => r.token === want && r.live);
  if (hit) { viewer(el, ctx, d, hit); return; }
  const page = h('div', { class: 'l7 rp7-doc' });
  const c = card({ title: client ? 'What has the team made for you?' : `What have we made for ${brand}?`, answer: docSay(rows, { client, brand }) });

  if (!rows.length) {
    c.append(stateBox({ kind: 'empty', title: client ? 'No pages yet' : 'No pages yet',
      text: client ? 'Plans, reads and walk-throughs your team makes for you show here, each with its own link.'
        : 'Pages pushed for this brand (a best sellers read, a growth plan, a walk-through) show here with their link and how often they were opened.' }));
    page.append(c); el.replaceChildren(page); return;
  }

  const turnOff = async r => {
    const yes = await confirm({ title: `Turn off "${r.name}"?`, text: 'Anyone who opens the link sees "This page is not available". Pushing the page again turns it back on.', yes: 'Turn off', tone: 'bad' });
    if (!yes) return;
    try {
      await write('clientpage.revoke', { token: r.token });
      toast7({ text: 'Turned off. The link no longer opens.' });
      const fresh = await load(`/api/client-pages?act=${enc(ctx.brand.id)}`, 'profit', { fresh: true }).catch(() => null);
      if (fresh && fresh.data) render(el, ctx, { pages: fresh.data.pages || [] });
    } catch (e) { toast7({ text: 'Not turned off: ' + String((e && e.message) || e) }); }
  };

  const cols = [
    { key: 'name', label: 'Page', fmt: (v, r) => h('span', null,
      r.url && r.live ? h('a', { class: 'doc-t', href: '#', onClick: e => { e.preventDefault(); open(r); } }, v) : h('span', { class: 'doc-t' }, v),
      h('small', { class: 'doc-sub' }, 'Updated ' + day(r.updated))) },
    ...(client ? [] : [
      { key: 'views', label: 'Opened', num: true, keep: true, fmt: v => (v === 1 ? 'Once' : v + ' times') },
      { key: 'last', label: 'Last opened', drop: true, fmt: v => { const w = whenOf(v); return w ? h('span', { title: w.toLocaleString('en-US') }, relTime(w)) : 'Never'; } },
      { key: 'live', label: 'Status', keep: true, fmt: v => (v ? stateChip('', 'Live') : stateChip('', 'Turned off')) },
    ]),
    { key: 'token', label: '', sort: false, cls: 'act', fmt: (v, r) => h('span', null,
      r.live && r.url ? btn('Open', { onClick: () => open(r) }) : null,
      r.live && r.url ? btn('Copy link', { kind: 'quiet', aria: `Copy the link to ${r.name}`, onClick: () => copyLink(r) }) : null,
      !client && r.live ? btn('Turn off', { kind: 'quiet', aria: `Turn off ${r.name}`, onClick: () => turnOff(r) }) : null) },
  ];
  c.append(table7({ cols, rows, caption: client ? 'Pages made for you' : `Pages made for ${brand}`, empty: 'No pages.' }),
    h('p', { class: 'doc-note' }, client ? 'Open shows the page here. Copy link gives a link anyone on your team can open, no sign in needed.'
      : 'Open shows the page here. Copy link gives the public link: anyone can open it without signing in, and those opens are counted.'));
  page.append(c);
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
