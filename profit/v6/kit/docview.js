/* The document viewer (Reports > Documents, 2026-12-16, Cole: "why not just show the page, right?").
   One layer on <body>: a slim header and the page itself, filling everything right of the menu. No card, no border,
   no second scroll. It is never moved in the DOM, so the page inside never loads twice: not when the shell comes up
   around it, not when full screen goes on or off, not when fresh numbers redraw the list behind it.

   THE ADDRESS IS THE STATE. #/brand/<slug>/reports/documents?doc=<32 hex> shows a document, &full=1 hides the menu.
   syncDoc() makes the layer match the address, so the browser's Back, a menu link and a pasted link all just work.
   Esc leaves full screen, from the app and from inside the page (a key pressed in the frame never reaches the app,
   so the page is given a small script that says "Esc was pressed"; only this frame is listened to).

   IT OPENS FIRST. docfirst.js (index.html) calls openFirst() before the app has asked who is signed in: the page has
   its own public link, so it needs nothing from the app. Keep the imports here small for that reason.

   The page runs in a sandbox WITHOUT same-origin access: its scripts run, and it can read nothing of the app. Never
   add allow-same-origin. Styles: v7-system.css "the document viewer". */

import { h, ic } from './v7-dom.js';
import { readNoStore, isSample } from '../data.js';
import { themeNow } from '../theme.js';

const PATH = /^#?\/?brand\/[^/]+\/reports\/documents$/;
/** The doc to show from the part after '?' (?doc=<32 hex>). Pure. */
export const docOfQuery = q => { const t = new URLSearchParams(String(q || '')).get('doc') || ''; return /^[a-f0-9]{32}$/.test(t) ? t : null; };
/** The doc an address shows: { token, full } or null. Only on Reports > Documents. Pure. */
export function docOfHash(hash) {
  const [path, q] = String(hash || '').split('?');
  const token = PATH.test(path) ? docOfQuery(q) : null;
  return token ? { token, full: new URLSearchParams(q).get('full') === '1' } : null;
}
/** The same address with these params set (null removes one). Pure. */
export function hashWith(hash, patch) {
  const [path, q] = String(hash || '').split('?');
  const p = new URLSearchParams(q || '');
  for (const [k, v] of Object.entries(patch)) { if (v == null) p.delete(k); else p.set(k, v); }
  const s = p.toString();
  return path + (s ? '?' + s : '');
}

/* What every page is given, at the top of its head: links that leave the page open in a new tab (the sandbox blocks
   them in place), in-page #jumps scroll by hand (same as profit/r.html), Esc is passed up, and the page follows the
   app's light or dark. A page written for the artifact frame may be a fragment: give it a standards document. */
const links = 'document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("a[href]");if(!a)return;const h=a.getAttribute("href");if(h.startsWith("#")){e.preventDefault();const t=h.length>1&&document.getElementById(decodeURIComponent(h.slice(1)));if(t)t.scrollIntoView();}else a.target="_blank"},true);';
const bridge = 'addEventListener("keydown",e=>{if(e.key==="Escape"&&!e.defaultPrevented)parent.postMessage({lxdoc:"esc"},"*")});addEventListener("DOMContentLoaded",()=>parent.postMessage({lxdoc:"ready"},"*"));addEventListener("message",e=>{if(e.source===parent&&e.data&&e.data.lxdoc==="theme"){document.documentElement.dataset.theme=e.data.theme;setTimeout(ground,60);setTimeout(ground,500)}});';
/* ...and says what color its ground is, so the header above it is the same sheet of paper, not a strip on top. */
const ground = 'const ground=()=>{const clear=c=>!c||c==="transparent"||/, 0\\)$/.test(c);let c=document.body?getComputedStyle(document.body).backgroundColor:"";if(clear(c))c=getComputedStyle(document.documentElement).backgroundColor;parent.postMessage({lxdoc:"ground",c:clear(c)?"":c},"*")};addEventListener("DOMContentLoaded",ground);addEventListener("load",ground);';
/* Web fonts in a page do not hold back its first paint (same as profit/r.html): fallback face first, the font swaps in. */
const FONTS = /<link\b(?=[^>]*\brel=["']?stylesheet)(?=[^>]*\bhref=["']?https:\/\/fonts\.googleapis\.com\/)(?![^>]*\bmedia=)([^>]*)>/gi;
export const unblockFonts = html => String(html).replace(FONTS, '<link$1 media="print" onload="this.media=\'all\'">');
export function pageDoc(html, theme = '') {
  const t = theme === 'dark' || theme === 'light' ? `document.documentElement.dataset.theme="${theme}";` : '';
  const script = '<script>' + t + links + ground + bridge + '<\/script>';
  html = unblockFonts(html == null ? '' : html);
  if (/^\s*<!doctype/i.test(html)) return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + script) : html.replace(/^\s*<!doctype[^>]*>/i, m => m + script);
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' + script + html;
}

/** "Updated Dec 14" from D1 time ('2026-12-14 20:50:01', UTC). '' when there is none. */
export const whenOf = s => (s ? new Date(String(s).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z')) : null);
export const dayOf = s => { const d = whenOf(s); return d && !isNaN(d) ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) : ''; };
/** The public link of a document: anyone can open it, no sign in. */
export const linkOf = token => new URL('../../r.html?t=' + token, import.meta.url.replace(/\/_v\/[A-Za-z0-9]+\//, '/')).href;

/* ---------- reading a page ---------- */
/* Read once and kept in memory for a few minutes, so going back to the list and in again is instant. ?count=0: the
   team (or the client) looking inside the app is not counted as an open of the link. */
const KEPT = new Map(), KEEP = 5 * 60e3;
const SAMPLE_HTML = name => `<style>:root{--bg:#F4F8F1;--ink:#173324;--soft:#4C6B59;--line:#C9D8C7;--hit:#1E7A46}:root[data-theme=dark]{--bg:#0E1B14;--ink:#EAF4EC;--soft:#A3BDAB;--line:#284436;--hit:#6CD398}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,sans-serif}main{max-width:860px;margin:0 auto;padding:64px 24px 120px}h1{font-size:52px;line-height:1.05;letter-spacing:-.02em;margin:0 0 16px}p{color:var(--soft);max-width:60ch}h2{margin:56px 0 12px}ol{padding:0;list-style:none}li{display:flex;justify-content:space-between;gap:16px;padding:18px 0;border-top:1px solid var(--line);font-size:20px}b{color:var(--hit)}</style><main><h1>${name}</h1><p>A sample page in the sample world. A real one is a plan, a read or a walk-through made for this brand.</p><h2>Best sellers by design</h2><ol>${['Magnolia', 'Pin high', 'Back nine', 'Dew sweeper', 'Sunday red', 'The turn', 'Last call', 'Wedge club', 'Twilight rate', 'Mulligan'].map((n, i) => `<li><span>${n}</span><b>${412 - i * 37} sold</b></li>`).join('')}</ol></main>`;
async function readPage(token) {
  const k = KEPT.get(token);
  if (k && Date.now() - k.at < KEEP) return k.p;
  const p = isSample() ? Promise.resolve({ title: 'Best sellers by design', updated_at: '2026-12-14 20:50:01', html: SAMPLE_HTML('Best sellers by design') })
    : readNoStore(`/api/client-page/${encodeURIComponent(token)}?count=0`, { worker: 'profit' });
  KEPT.set(token, { at: Date.now(), p });
  p.catch(() => KEPT.delete(token));
  return p;
}
/** Read a page ahead (the pointer is on its row). */
export const warmDoc = token => { readPage(token).catch(() => {}); };

/* ---------- the layer ---------- */
let L = null;                  // { el, frame, title, sub, body, ... } while a document is on screen
let BACK = false, FULL = false; // this visit came from the list / went full screen here: the browser's Back undoes it
const root = () => document.documentElement;
const button = (icon, label, cls, onClick, aria) => {
  const b = h('button', { type: 'button', class: 'l7-btn ' + cls, 'aria-label': aria || label, title: aria || null }, ic(icon), h('span', null, label));
  b.addEventListener('click', onClick);
  return b;
};

/** The list says each document's name, so a turned off one still shows it in the header (the page itself no longer can). */
const NAMES = new Map();
export function nameDoc(token, name) {
  if (!token || !name) return;
  NAMES.set(token, name);
  /* a direct link to a turned off page draws before the list is read: the name comes in when it is */
  if (L && L.token === token && L.el.classList.contains('doc-none')) L.title.textContent = name;
}

/** Show a document from the list (a step in the browser's history, so Back returns to the list). */
export function openDoc(token) { BACK = true; location.hash = hashWith(location.hash, { doc: token, full: null }); syncDoc(); }
/** Back to the list. */
export function leaveDoc() {
  if (BACK && !(docOfHash(location.hash) || {}).full) { BACK = false; history.back(); return; }
  location.hash = hashWith(location.hash, { doc: null, full: null });
  syncDoc();
}
export function setFull(on) {
  const at = docOfHash(location.hash);
  if (!at || at.full === !!on) return;
  if (on) { FULL = true; location.hash = hashWith(location.hash, { full: '1' }); }
  else if (FULL) { FULL = false; history.back(); return; }
  else history.replaceState(history.state, '', hashWith(location.hash, { full: null }));
  syncDoc();
}
/** The document on screen, or null. */
export const docOpen = () => (L ? L.token : null);

/** Make the layer match the address. Safe to call any time. */
export function syncDoc() {
  const at = docOfHash(location.hash);
  if (!at) { closeDoc(); return; }
  if (!L || L.token !== at.token) build(at.token);
  if (!at.full) FULL = false;
  if (L.full !== at.full) {
    L.full = at.full;
    root().classList.toggle('doc-full', at.full);
    drawFull();
  }
}

function drawFull() {
  const on = L.full, had = L.fullBtn && document.activeElement === L.fullBtn;
  const b = on ? button('shrink', 'Exit full screen', 'doc-exit', () => setFull(false), 'Exit full screen (Esc)')
    : button('expand', 'Full screen', 'quiet doc-fs', () => setFull(true));
  if (L.fullBtn) L.fullBtn.replaceWith(b); else L.acts.append(b);
  if (on) b.append(h('kbd', { class: 'doc-esc', 'aria-hidden': 'true' }, 'Esc'));
  L.fullBtn = b;
  if (had) b.focus();
}

function build(token) {
  if (L) tear();
  const title = h('h1', { class: 'doc-name' }), tag = h('span', { class: 'doc-tag', hidden: '' }, 'Turned off'), sub = h('span', { class: 'doc-when' });
  const acts = h('div', { class: 'doc-acts' }, button('link', 'Copy link', 'quiet doc-copy', copy, 'Copy the public link'));
  const body = h('div', { class: 'doc-body' });
  const el = h('section', { class: 'l7 doc-view', 'aria-label': 'Document' },
    h('header', { class: 'doc-bar' }, button('back', 'All documents', 'quiet doc-back', leaveDoc),
      h('div', { class: 'doc-t' }, title, tag, sub), acts), body);
  L = { token, el, title, tag, sub, acts, body, full: null, frame: null, fullBtn: null };
  root().classList.add('doc-open');
  document.body.append(el);
  place();
  fill(L);
}

async function fill(my) {
  const { token, body } = my;
  my.frame = null;
  my.el.classList.remove('doc-none');
  my.tag.hidden = true;
  paper(my, '');
  /* a quick page never flashes a skeleton */
  const wait = h('div', { class: 'l7-skel rows doc-wait', 'aria-busy': 'true', 'aria-label': 'Opening the page' }, Array.from({ length: 7 }, () => h('i')));
  body.replaceChildren(wait);
  let d = null, err = null;
  try { d = await readPage(token); } catch (e) { err = e; }
  if (L !== my) return;
  if (!d || !d.html) {
    const gone = err && err.status === 404;
    my.el.classList.add('doc-none');   // nothing to copy or fill the screen with
    my.title.textContent = NAMES.get(token) || (gone ? 'Document' : 'Not loaded');
    my.sub.textContent = '';
    my.tag.hidden = !gone;
    body.replaceChildren(h('div', { class: 'l7-sbox doc-err' + (gone ? '' : ' error'), role: gone ? 'status' : 'alert' }, h('span', { class: 'l7-sbox-i', 'aria-hidden': 'true' }, ic(gone ? 'lock' : 'alert')), h('div', null,
      h('h3', null, gone ? 'This document is turned off' : 'The document did not load'),
      h('p', null, gone ? 'Its link no longer opens. Publishing it again from Claude brings it back.' : 'Check the connection and try again.'),
      gone ? button('back', 'All documents', '', leaveDoc) : button('refresh', 'Try again', 'yes', () => fill(my)))));
    return;
  }
  my.title.textContent = d.title || 'Untitled page';
  my.title.title = d.title || '';
  my.sub.textContent = d.updated_at ? 'Updated ' + dayOf(d.updated_at) : '';
  const f = h('iframe', { title: d.title || 'Document', sandbox: 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads' });
  f.srcdoc = pageDoc(d.html, themeNow());
  my.frame = f;
  my.ready = () => {
    wait.remove(); my.ready = null;
    /* the arrow keys and the space bar scroll the page at once, unless someone already went elsewhere */
    const a = document.activeElement;
    if (!a || a === document.body || a.id === 'content') { try { f.focus({ preventScroll: true }); } catch {} }
  };
  f.addEventListener('load', () => { if (my.ready) my.ready(); });
  body.append(f);
  try { performance.mark('lx-doc-shown'); } catch {}
}

/* The header takes the page's own ground color, with dark or light words picked by how bright it is. Only a plain rgb()
   is taken from the page; anything else keeps the app's color. */
export function inkOn(c) {
  const m = /^rgba?\((\d{1,3}), (\d{1,3}), (\d{1,3})(?:, 1)?\)$/.exec(String(c || ''));
  if (!m) return null;
  const [r, g, b] = m.slice(1).map(v => { const x = Math.min(255, +v) / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b > .18 ? 'dark' : 'light';
}
function paper(my, c) {
  const ink = inkOn(c), bar = my.el.querySelector('.doc-bar');
  bar.style.background = ink ? c : '';
  if (ink) bar.dataset.ink = ink; else delete bar.dataset.ink;
}

async function copy() {
  const url = linkOf(L ? L.token : '');
  const b = L && L.acts.querySelector('.doc-copy');
  const say = async (text, ok) => {
    if (b) { const s = b.querySelector('span'); s.textContent = ok ? 'Copied' : 'Copy link'; b.querySelector('.ic').replaceWith(ic(ok ? 'check' : 'link')); if (ok) setTimeout(() => { s.textContent = 'Copy link'; b.querySelector('.ic').replaceWith(ic('link')); }, 2000); }
    try { (await import('./v7.js')).toast7({ text }); } catch {}
  };
  try { await navigator.clipboard.writeText(url); say('Link copied. Anyone with it can open the page, no sign in.', true); }
  catch { say('Could not copy. The link: ' + url, false); }
}

function tear() {
  if (!L) return;
  L.el.remove(); L = null;
}
/** Take the document off the screen (the address is left alone). */
export function closeDoc() {
  if (!L) return;
  tear();
  BACK = FULL = false;
  root().classList.remove('doc-open', 'doc-full');
  window.dispatchEvent(new Event('lx:doc-closed'));
  const c = document.getElementById('content');
  if (c && document.activeElement === document.body) { try { c.focus({ preventScroll: true }); } catch {} }
}

/* ---------- the picture in the list ---------- */
/* The top of the real page, small: the same html in the same kind of sandbox, with nothing in it to press. It is read
   the same way (not counted) and kept, so the click that follows opens at once. Drawn when its row comes near the
   screen, and never behind an open document. */
const SHOWN = new Set(), SHEET = 1180;
export function previewDoc(token) {
  const host = h('span', { class: 'doc-pic', 'aria-hidden': 'true' });
  const go = async () => {
    let d = null;
    try { d = await readPage(token); } catch {}
    if (!host.isConnected || host.firstChild) return;
    if (!d || !d.html) { host.classList.add('none'); host.append(ic('report')); return; }
    const f = h('iframe', { title: '', tabindex: '-1', inert: '', sandbox: 'allow-scripts' });
    const fit = () => { f.style.transform = `scale(${host.clientWidth / SHEET})`; };
    f.addEventListener('load', () => host.classList.add('on'));
    SHOWN.add(f);
    f.srcdoc = pageDoc(d.html, themeNow());
    host.append(f); fit();
    if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(host);
    for (const x of SHOWN) if (!x.isConnected) SHOWN.delete(x);
  };
  const start = () => {
    if (L) { window.addEventListener('lx:doc-closed', start, { once: true }); return; }
    if (typeof IntersectionObserver !== 'function') { go(); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); if (L) start(); else go(); } }, { rootMargin: '200px' });
    io.observe(host);
  };
  start();
  return host;
}

/* The See as client bar stays on top of everything the client view shows, so the layer starts under it. */
let RO = null;
function place() {
  if (!L) return;
  const bar = document.querySelector('.as-bar-slot');
  if (bar && typeof ResizeObserver === 'function') {
    if (!RO || RO.bar !== bar) { if (RO) RO.disconnect(); RO = new ResizeObserver(place); RO.bar = bar; RO.observe(bar); }
  }
  L.el.style.setProperty('--doc-top', (bar ? bar.offsetHeight : 0) + 'px');
}
/** The shell is up (app.js): line the layer up with it. */
export const placeDoc = place;

/* ---------- opening before the app ---------- */
/** docfirst.js: the address names a document, so draw it now. The app's own frame comes up around it. */
export function openFirst({ rail = 'icons' } = {}) {
  if (!docOfHash(location.hash)) return false;
  const load = document.getElementById('lx-load'); if (load) load.remove();
  const app = document.getElementById('app');
  if (app && !app.firstChild) {
    if (!root().dataset.rail) root().dataset.rail = rail;
    app.append(h('div', { class: 'shell', 'aria-hidden': 'true' }, h('div', { class: 'rail rail7' }), h('div', { class: 'main' })));
  }
  syncDoc();
  return true;
}

/* Something of the app is open over the page: its own Esc comes first. */
const covered = () => !!document.querySelector('.l7-sheet.on, .sheet-host, .confirm-host, .lbx, .l7-menu.on');
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  /* after the router: a refused address is put right first */
  window.addEventListener('hashchange', () => { syncDoc(); setTimeout(syncDoc, 0); });
  window.addEventListener('popstate', () => setTimeout(syncDoc, 0));
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && L && L.full && !e.defaultPrevented && !covered()) { e.preventDefault(); setFull(false); } });
  window.addEventListener('message', e => {
    /* a picture in the list says its ground too, so its foot fades into the page's own color */
    if (e.data && e.data.lxdoc === 'ground') for (const f of SHOWN) if (f.isConnected && f.contentWindow === e.source) {
      const ink = inkOn(e.data.c), card = f.parentNode.closest('.doc-one') || f.parentNode;
      for (const x of new Set([f.parentNode, card])) x.style.background = ink ? e.data.c : '';
      if (ink) card.dataset.ink = ink; else delete card.dataset.ink;
      return;
    }
    if (!L || !L.frame || e.source !== L.frame.contentWindow || !e.data) return;
    if (e.data.lxdoc === 'esc' && L.full && !covered()) setFull(false);
    if (e.data.lxdoc === 'ready' && L.ready) L.ready();
    if (e.data.lxdoc === 'ground') paper(L, e.data.c);
  });
  window.addEventListener('lx:theme', () => { for (const f of SHOWN) if (f.isConnected && f.contentWindow) f.contentWindow.postMessage({ lxdoc: 'theme', theme: themeNow() }, '*'); if (L && L.frame && L.frame.contentWindow) L.frame.contentWindow.postMessage({ lxdoc: 'theme', theme: themeNow() }, '*'); });
}
