/* Hash routes and the page life cycle.
   Address: #/<view>/<brand>/<line>/<tab>   view brand | agency, brand a slug (or all), line from menu.js, tab or index.
   Top routes: #/design and #/data (no view or brand in the address).
   A page lives at pages/<line>/<tab>.js and is imported only when visited:
     export default { title, controls: ['range','compare','attribution','mode'], async load(ctx), render(el, ctx, data), cleanup() }
     ctx = { route, session, brand, win, compare, attribution, mode, ask(text), setHead({ title, sub, actions }) }
   The page on screen is never emptied for the next one (Dec 7): the new page draws off screen and swaps in once it
   has content (present()); a slow one gets its head and a skeleton the page's size after GRACE ms. The router
   re-runs load and render when a control the page lists changes,
   and drops a slow answer once the route moved on (a run ticket). A newer answer behind (lx:fresh) never paints the
   skeleton or rebuilds the frame: the page on screen stays until the new load is done, then is swapped in one step
   (update()), and fresh answers that land while a load runs are folded into one more update after it. A line with no page module opens the shared
   empty state with the line's own text. */

import { APP_NAME, LS6, SAMPLE } from './config.js';
import { session, setSession, brandBySlug } from './session.js';
import { lineOf, canOpen, menuFor, TOP, HIDDEN_IDS, AD_PLATFORMS, rememberBrand, rememberedBrand, rememberAgency, movedRoute, plainTitle } from './menu.js';
import { windowFor, choice } from './window.js';
import { attribution } from './sources.js';
import { modeFor } from './modes.js';
import { afterShow } from './prefetch.js';
import { stopAdMedia } from './kit/admedia.js';
import { isV7 } from './look.js';
import { noteSeen } from './usage.js';

let SHELL = null;          // shell.js, or null (then a plain frame)
let current = null, currentCtx = null, currentFrame = null, ticket = 0, mod = null;
let busy = 0, again = false;   // loads running now (page loads and updates overlap); a newer answer landed while one ran
let heldFor = null;            // the page body an update is held on while someone types in it
const MODS = new Map();

export const parse = hash => {
  const p = String(hash || '').split('?')[0].replace(/^#\/?/, '').split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch { return s; } });
  if (TOP.includes(p[0])) return { top: p[0], view: 'brand', brand: p[1] || null, line: p[0], tab: 'index' };
  return { view: p[0], brand: p[1], line: p[2], tab: p[3] };
};
export const href = r => (r.top ? '#/' + r.top + (r.brand && r.brand !== 'all' ? '/' + encodeURIComponent(r.brand) : '')
  : '#/' + [r.view || 'brand', r.brand || 'all', r.line, r.tab || 'index'].map(encodeURIComponent).join('/'));
export const currentRoute = () => current;
export const currentContext = () => currentCtx;

/** Any address made valid for this person: a view they may see, a brand they have, a line they may open. */
export function normalise(r) {
  const s = session();
  const role = s.role;
  let view = r.view === 'agency' && role !== 'client' ? 'agency' : 'brand';
  let brand = r.brand && r.brand !== 'all' ? brandBySlug(r.brand) : null;
  /* a brand slug this login does not have: "Brand not found" on that address, never another brand's numbers under
     it (audit 12-06: #/brand/ice_gold/... loaded Bonk Golf and rewrote the address) */
  if (!r.top && r.brand && r.brand !== 'all' && !brand && s.brands && s.brands.length) return { view: 'brand', brand: String(r.brand), line: 'home', tab: 'index', missing: true };
  if (r.top) {
    const line = lineOf(r.top);
    /* the sample world opens the design sheet and the gallery for the team; never for a client (they say "All brands") */
    /* a client (or See as client) on a brandless What's new: its own brand, never "All brands" or the switcher list */
    if (!brand && r.top === 'whats-new' && (role === 'client' || s.asClient)) brand = brandBySlug(rememberedBrand()) || (s.brands || [])[0] || null;
    if (canOpen(line, role) || (SAMPLE && role !== 'client' && (r.top === 'design' || r.top === 'gallery') || (SAMPLE && role !== 'client' && r.top === 'kit'))) return { top: r.top, view: 'brand', brand: brand ? brand.slug : null, line: r.top, tab: 'index' };
  }
  /* Menu v2 (Dec 9 2026): an old address opens the line's new place (Creative > Production is Work > Production,
     Creative > Library is Files, My day is Tasks, Plan > Calendar is Calendar), and back again in the old look */
  const mv = movedRoute(r.line, r.tab);
  if (mv) r = { ...r, line: mv.line, tab: mv.tab };
  /* an agency line (All brands, Team, Money, Clients, Approvals) always opens the agency view */
  const asked = lineOf(r.line, brand);
  if (asked && asked.view === 'agency' && role !== 'client') { view = 'agency'; brand = null; }
  if (view === 'brand' && !brand) {
    if (r.brand === 'all' && role !== 'client') view = 'agency';
    else brand = s.brands[0] || null;
  }
  const menu = menuFor(view, role, { brand }).flatMap(g => g.lines);
  let line = lineOf(r.line, brand);
  if (!line || !canOpen(line, role) || (!menu.some(l => l.id === line.id) && !HIDDEN_IDS.includes(line.id))) line = menu[0];
  /* a typed Ads platform the brand has not connected opens that platform's "not connected" page, never another platform */
  const tab = line.id === 'ads' && AD_PLATFORMS.some(p => p.id === r.tab) ? r.tab : (line.tabs.find(x => x.id === r.tab) || line.tabs[0]).id;
  return { view, brand: view === 'agency' ? 'all' : brand ? brand.slug : 'all', line: line.id, tab };
}

/** Go to a route. go({ line: 'meta' }) keeps the view and brand you are in. */
export function go(route, { replace = false } = {}) {
  const r = typeof route === 'string' ? parse(route) : normalise({ ...(current || {}), top: undefined, tab: undefined, ...route });
  const next = href(normalise(r));
  if (replace) { history.replaceState(null, '', next); onHash(); } else location.hash = next;
}
/** The menu changed (a sale peak began or ended): make the address valid again without a reload. */
export function refreshMenu() { if (current && !current.top) { const r = normalise(current); if (href(r) !== href(current)) go(r, { replace: true }); } }
/** Draw the page on screen again (load and render). */
export function refresh() { if (current) show(current, { soft: true }); }

/* The page modules that exist in this build. Any other line opens the shared workshop placeholder without
   trying the import (a missing module is a 404 and a console error). Add a page here when its file lands. */
export const BUILT = new Set([
  'home/index',
  'sale-day/index',
  'store/sales',
  'store/products',
  'store/website',
  'store/funnel',
  'store/together',
  'store/offers',
  'design/index',
  'gallery/index',
  'kit/index',
  'data/index',
  'creative/what-works',
  'creative/overview',
  'creative/themes',
  'creative/wearing',
  'creative/tests',
  'creative/best',
  'my-day/index',
  'notifications/index',
  'notifications/settings',
  'profile/index',
  'creative/library',
  'reports/daily',
  'reports/weekly',
  'reports/monthly',
  'reports/recaps',
  'reports/documents',
  'email/overview',
  'email/calendar',
  'email/campaigns',
  'email/flows',
  'email/themes',
  'email/health',
  'email/growth',
  'email/tests',
  'customers/value',
  'customers/lifecycle',
  'customers/retention',
  'customers/paths',
  'customers/groups',
  'customers/overlap',
  'ads/channels',
  'ads/orders',
  'ads/meta',
  'ads/google',
  'ads/tiktok',
  'ads/amazon',
  'creators/review',
  'creators/videos',
  'creators/people',
  'meetings/team',
  'meetings/client',
  'all-brands/index',
  'all-brands/pacing',
  'all-brands/best',
  'approvals/index',
  'clients/index',
  'team/index',
  'money/index',
  'changes/index',
  'meetings/team',
  'meetings/client',
  'notes/index',
  'plan/pace',
  'plan/profit',
  'plan/breakeven',
  'plan/calendar',
  'whats-new/index',
]);

let importer = key => import(`./pages/${key}.js`);
/** A test door: swap how a page module is imported (and forget the ones kept). */
export function _setImporter(fn) { importer = fn; MODS.clear(); }

/** The page module a line's tab opens: the tab's own page (Menu v2's Work lines open an existing page), else
    pages/<line>/<tab>.js. */
export const pageKey = (line, tab) => (tab && tab.page) || (line && line.id) + '/' + (tab && tab.id);
function importPage(line, tab) {
  const key = pageKey(line, tab);
  if (!BUILT.has(key)) return Promise.resolve(null);
  /* a failed import (a dropped connection, a deploy mid visit) is not kept: the next visit or Try again imports again.
     When the app was loaded from an older deploy (/_v/<build>/ answers 404 for an old build), reload once so the whole
     app comes from the new one (SPEED-3). */
  if (!MODS.has(key)) MODS.set(key, importer(key).then(m => m.default || null, e => {
    MODS.delete(key);
    console.warn('The page module pages/' + key + '.js did not load', e && e.message);
    reloadForNewBuild();
    throw Object.assign(new Error('This page did not load. Check the connection and try again.'), { importFailed: true });
  }));
  return MODS.get(key);
}
/* Reload only when the server now answers with a DIFFERENT build than the one this app was loaded from: a network blip
   or a broken page module never reloads, and a failed check does nothing. The live build is read from /_build.js (the
   Cloudflare site answers it, never kept), imported so no network call lives outside data.js, engine.js and write.js.
   Off /_v/ (GitHub Pages, local runs, tests) this does nothing. */
async function reloadForNewBuild() {
  try {
    const mine = (String(import.meta.url).match(/\/_v\/([A-Za-z0-9]+)\//) || [])[1];
    if (!mine) return;
    const k = 'lx6_build_reload', last = +sessionStorage.getItem(k) || 0;
    if (Date.now() - last < 60e3) return;
    const live = (await import(`/_build.js?t=${Date.now()}`)).build;
    if (!live || live === mine) return;
    sessionStorage.setItem(k, String(Date.now()));
    location.reload();
  } catch {}
}
BUILT.add('meetings/past');
BUILT.add('settings/index');
/* Requests (2026-12-07): the old app's Requests page, by address only (Clients > Answer, the bell, Slack) */
BUILT.add('requests/index');
/* Morning report (2026-12-08): the owner's 5am and 4pm read */
BUILT.add('morning/index');
BUILT.add('checkin/index');
BUILT.add('creatorday/index');
BUILT.add('backoffice/index');
/* Menu v2: the Overview that links an area's tabs (Creators, Reports) */
BUILT.add('overview/index');
/* The tab cuts (Dec 10 2026): the merged tabs, each its old tabs one under the other (pages/stack.js) */
for (const k of ['customers/repeat', 'store/products-all', 'email/campaigns-all', 'email/themes-tests', 'creative/all-ads', 'ads/credit']) BUILT.add(k);

BUILT.add('creative/production');
BUILT.add('production/index');
BUILT.add('automations/index');
BUILT.add('tracking/index');
BUILT.add('tracking/pixel');
BUILT.add('tracking/coverage');
BUILT.add('tracking/compare');

/* ---------- the plain frame, when shell.js is not there ---------- */
function plainFrame(el) {
  const head = document.createElement('div'), body = document.createElement('div');
  head.className = 'plain-head'; body.className = 'plain-body'; body.id = 'content';
  el.replaceChildren(head, body);
  /* no off screen body here: the page draws in place (commit and placeholder only paint the skeleton) */
  return { body, staged: false, commit: () => true, placeholder: n => body.replaceChildren(n || textNode('')), setHead: ({ title, sub } = {}) => {
    head.replaceChildren();
    const h1 = document.createElement('h1'); h1.textContent = title || ''; head.append(h1);
    if (sub) { const p = document.createElement('p'); p.textContent = sub; head.append(p); }
  } };
}
/* Lines with no v6 page yet open the matching page of the current app (?open=<id>&act=<brand id|all>). */
const OLD = { 'sale-day/index': 'warlive', 'creative/what-works': 'tests', 'creative/overview': 'tests', 'creative/themes': 'tests', 'creative/wearing': 'tests', 'creative/tests': 'tests', 'creative/production': 'production', 'creative/library': 'library', 'store/sales': 'store', 'store/products': 'stock', 'store/website': 'website', 'store/funnel': 'website', 'store/together': 'store', 'store/offers': 'store', 'customers/value': 'customers', 'customers/overlap': 'customers', 'customers/repeat': 'customers', 'customers/lifecycle': 'customers', 'customers/retention': 'customers', 'customers/paths': 'customers', 'customers/groups': 'customers', 'plan/pace': 'month', 'plan/profit': 'profit', 'plan/calendar': 'calendar', 'changes/index': 'changes', 'all-brands/index': 'morning', 'team/index': 'workload', 'money/index': 'economics', 'clients/index': 'settings', 'approvals/index': 'buyer', 'my-day/index': 'mywork', 'settings/index': 'settings' };
function oldLink(line, tab, brand) {
  const id = OLD[pageKey(line, tab)] || OLD[line.id + '/index'];
  const a = document.createElement('a'); a.className = 'btn primary';
  a.href = '../?' + (id ? 'open=' + id + '&' : '') + 'act=' + encodeURIComponent(brand ? brand.id : 'all');
  a.textContent = 'Open in the current ' + APP_NAME; return a;
}
async function states() { try { return await import('./kit/states.js'); } catch { return null; } }

function ctxFor(route, frame) {
  const s = session();
  const brand = route.brand && route.brand !== 'all' ? brandBySlug(route.brand) : null;
  if ((s.brand && s.brand.id) !== (brand && brand.id)) setSession({ brand });
  const c = choice();
  return {
    route, session: session(), brand, win: windowFor(brand, c), compare: c.compare, attribution: attribution(), mode: modeFor(brand),
    ask: text => { try { window.dispatchEvent(new CustomEvent('lx:ask', { detail: { text, route } })); } catch {} },
    setHead: opts => frame.setHead(opts || {}),
  };
}

/** A test door: put a page module in place of pages/<key>.js (tests/flicker.mjs). */
export function _usePage(key, m) { BUILT.add(key); MODS.set(key, Promise.resolve(m)); }

async function show(route, { soft = false } = {}) {
  busy++;
  try { await showPage(route, { soft }); } finally { busy--; }
  if (!busy && again) { again = false; update(); }
}

async function showPage(route, { soft = false } = {}) {
  /* a new page stops any video playing on the old one (kit/admedia.js) */
  if (!soft) stopAdMedia();
  const my = ++ticket, t0 = Date.now();
  if (mod && mod.cleanup) { try { mod.cleanup(); } catch {} }
  mod = null;
  if (route.missing) return showMissing(route, my);
  const line = lineOf(route.line, brandBySlug(route.brand)), tabDef = line.tabs.find(t => t.id === route.tab)
    /* v7: an Ads platform the brand has not connected opens its own page (the not-connected state), as normalise() promises */
    || (isV7() && line.id === 'ads' && AD_PLATFORMS.find(p => p.id === route.tab)) || line.tabs[0];
  let m, failed = null;
  try { m = await importPage(line, tabDef); } catch (e) { m = null; failed = e; }
  if (my !== ticket) return;
  const controls = (m && m.controls) || [];
  const frame = SHELL ? SHELL.frame(route, { line, tab: tabDef, controls: controls.filter(c => c !== 'mode'), attr: m && m.attrLine !== undefined ? m.attrLine : null, fixedTitle: plainTitle(line.id, tabDef.id) }) : plainFrame(document.getElementById('app'));
  const ctx = ctxFor(route, frame);
  currentCtx = ctx; currentFrame = frame;
  const title = (m && (typeof m.title === 'function' ? m.title(ctx) : m.title)) || line.label;
  document.title = title + ' · ' + APP_NAME;
  frame.setHead({ title });
  const el = frame.body;
  const S = await states();
  if (my !== ticket) return;
  /* the new page is on screen: the old one goes in the same step (shell.js frame commit) */
  const shown = () => { if (my === ticket && frame.commit() !== false && !soft) scrollTop(); };
  if (failed) {
    el.replaceChildren(S ? S.errorState({ title: 'Could not open ' + line.label, text: failed.message, onRetry: () => show(route, { soft: true }) }) : textNode(failed.message));
    shown();
    return;
  }
  if (!m) {
    el.replaceChildren(S ? S.empty({ title: line.label, text: line.text, icon: line.icon, action: oldLink(line, tabDef, ctx.brand) }) : textNode(line.text));
    shown();
    return;
  }
  mod = m;
  try { localStorage.setItem(LS6.last, href(route)); } catch {}
  rememberBrand(route);
  const wait = present(frame, el, () => my === ticket, shown, { skeleton: () => (S ? S.skeleton('tile', 6) : textNode('')), now: !frame.staged || frame.blank });
  if (m.load) {
    let data;
    try { data = await m.load(ctx); }
    catch (e) {
      if (my !== ticket || (e && e.name === 'AbortError')) return;
      el.replaceChildren(S ? S.errorState({ title: 'Could not load ' + title, text: (e && e.message) || 'Check the connection and try again.', onRetry: () => show(route, { soft: true }) }) : textNode(String(e && e.message)));
      wait.stop(); shown();
      return;
    }
    if (my !== ticket) return;
    el.replaceChildren();
    m.render(el, ctx, data);
  } else { el.replaceChildren(); m.render(el, ctx, null); }
  wait.rendered();
  /* read the other date ranges ahead once this page's own reads are done (prefetch.js) */
  if (my === ticket) { try { afterShow(ctx, t0); } catch {} }
}

/* When a page drawing off screen goes on screen (Cole, Dec 7: "load in, load out, load in, load out"). The old page
   stays until the new one has real content (not only a skeleton). Past GRACE ms with nothing ready, the new head and a
   skeleton the size of the new page go up (placeholder), and the page swaps in when it has drawn anything; a page that
   draws nothing at all still goes on screen after MAX ms. A page is never emptied once drawn: no blank between the
   skeleton and the page (a page module importing its v7 view inside render() used to leave the body empty for that
   import, then fill it). */
export const GRACE = 300, MAX = 1500;
const SKEL = '.skel, .l7-skel, .pbody-wait, [aria-busy="true"]';
export function present(frame, el, live, shown, { skeleton = null, now = false, placeholder = true } = {}) {
  const t0 = Date.now();
  let rendered = false, done = false, mo = null, held = false;
  const timers = [];
  const stop = () => { done = true; if (mo) { try { mo.disconnect(); } catch {} } timers.forEach(clearTimeout); };
  const hold = () => { if (held || !placeholder) return; held = true; try { frame.placeholder(skeleton ? skeleton() : null); } catch {} };
  const has = () => !!(el.firstChild);
  const real = () => has() && !(typeof el.querySelector === 'function' && el.querySelector(SKEL));
  const check = () => {
    if (done) return;
    if (!live()) return stop();
    const late = Date.now() - t0 >= GRACE;
    if (!frame.staged) { if (rendered) { stop(); shown(); } return; }
    if (real() || (rendered && (late || held) && has()) || (rendered && Date.now() - t0 >= MAX)) { stop(); shown(); return; }
    if (late) hold();
  };
  if (now) hold();
  if (frame.staged) {
    if (typeof MutationObserver === 'function') { mo = new MutationObserver(check); mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-busy'] }); }
    else { const poll = () => { check(); if (!done && Date.now() - t0 < 60e3) timers.push(setTimeout(poll, 50)); }; timers.push(setTimeout(poll, 50)); }
    timers.push(setTimeout(check, GRACE));
  }
  return {
    stop,
    rendered() { rendered = true; check(); if (!done) timers.push(setTimeout(check, GRACE), setTimeout(check, MAX)); },
  };
}
/* A newer answer came in (lx:fresh): load again with the page still on screen, then swap the new render in one
   step. No frame rebuild, no skeleton, no blank, the scroll kept. A failed or dropped load leaves the page as it is.
   Fresh answers that land while this (or a page load) runs are folded into one more update after it. */
async function update() {
  if (!current || !mod || !mod.load || !currentFrame) return;
  if (busy) { again = true; return; }
  busy++;
  const my = ++ticket, m = mod, route = current, frame = currentFrame;
  try {
    const ctx = ctxFor(route, frame);
    let data;
    try { data = await m.load(ctx); } catch { return; }
    if (my !== ticket || m !== mod || frame !== currentFrame) return;
    /* never under a video someone is watching */
    if (typeof document !== 'undefined' && document.querySelector && document.querySelector('.ad-th.playing')) return;
    /* never under someone typing in the page (a notes box, the post box, a sheet): wait until they leave the field */
    if (typingIn(frame.body)) { holdUntilFocusOut(frame.body); return; }
    if (m.cleanup) { try { m.cleanup(); } catch {} }
    currentCtx = ctx;
    const y = typeof window !== 'undefined' ? window.scrollY : 0;
    const keepY = () => { if (typeof window !== 'undefined' && window.scrollY !== y) { try { window.scrollTo(0, y); } catch {} } };
    if (frame.staged && frame.restage) {
      /* drawn off screen, swapped in when it has content: the page on screen never empties (a render that imports
         its view, or reads inside, would otherwise leave the body blank for that moment) */
      const el = frame.restage();
      el.replaceChildren();
      m.render(el, ctx, data);
      present(frame, el, () => m === mod && frame === currentFrame && frame.body === el, () => { if (frame.commit() !== false) keepY(); }, { placeholder: false }).rendered();
    } else {
      const el = frame.body;
      el.replaceChildren();
      m.render(el, ctx, data);
      keepY();
    }
  } finally {
    busy--;
    if (!busy && again) { again = false; update(); }
  }
}
/* The focused element is a field inside the page body. */
function typingIn(el) {
  const a = typeof document !== 'undefined' ? document.activeElement : null;
  if (!a || a === el || !el || typeof el.contains !== 'function' || !el.contains(a)) return false;
  return /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName || '') || !!a.isContentEditable;
}
/* Try the update again once focus leaves the field (and the page on screen is still this one). */
function holdUntilFocusOut(el) {
  if (heldFor === el || typeof el.addEventListener !== 'function') return;
  heldFor = el;
  const off = () => {
    setTimeout(() => {
      if (typingIn(el)) return;            // focus moved to another field on the page: keep waiting
      el.removeEventListener('focusout', off); heldFor = null;
      if (currentFrame && currentFrame.body === el) update();
    }, 0);
  };
  el.addEventListener('focusout', off);
}
const textNode = t => { const p = document.createElement('p'); p.textContent = t || ''; return p; };
function scrollTop() { try { window.scrollTo(0, 0); } catch {} }

/* An address this person may not open was typed or followed: say so instead of quietly opening another page. */
/** The "Brand not found" page: the frame with no brand, one plain line and a way to a brand this login has. */
async function showMissing(route, my) {
  const s = session();
  if (s.brand) setSession({ brand: null });
  const line = lineOf('home', null) || { id: 'home', label: 'Home', tabs: [{ id: 'index' }] };
  const frame = SHELL ? SHELL.frame(route, { line, tab: line.tabs[0], controls: [] }) : plainFrame(document.getElementById('app'));
  currentCtx = { route, session: session(), brand: null, setHead: o => frame.setHead(o || {}) }; currentFrame = frame;
  document.title = 'Brand not found · ' + APP_NAME;
  frame.setHead({ title: 'Brand not found' });
  const S = await states();
  if (my !== ticket) return;
  const first = (s.brands || [])[0];
  const text = missingText(route.brand);
  frame.body.replaceChildren(S ? S.empty({ title: 'Brand not found', text, icon: 'search', action: first ? pickLink(s, first) : null }) : textNode(text));
  frame.commit();
}
/** One link out of the Brand not found page: All brands for the team, their own brand for a client. */
function pickLink(s, first) {
  const a = document.createElement('a'); a.className = 'btn primary';
  const client = s.role === 'client';
  a.href = client ? href({ view: 'brand', brand: first.slug, line: 'home', tab: 'index' }) : href({ view: 'agency', brand: 'all', line: 'all-brands', tab: 'index' });
  a.textContent = client ? 'Open ' + first.name : 'Open All brands'; return a;
}
/** The plain words for a brand address this login does not have. */
export const missingText = slug => `No brand "${String(slug || '').slice(0, 40)}" on your account. Check the address, or pick a brand.`;

function sayRefused(raw, route) {
  let text = null;
  /* an old address that moved (Menu v2: Creative > Production is Work > Production) is not a refusal */
  const mv = movedRoute(raw.line, raw.tab);
  if (mv) raw = { ...raw, ...mv };
  if (route.missing) {
    text = null;
  } else if (!raw.top && raw.view === 'agency' && route.view !== 'agency') {
    text = 'That page is not open to your login. Showing your brand.';
  } else if (session().role === 'client' && !route.top && (raw.top || (raw.line && raw.line !== route.line))) {
    /* a client typed or followed a team page (Creators, Clients, the build pages): its own Home, said plainly */
    text = 'That page is not available on your login. ' + (route.line === 'sale-day' ? 'Showing Sale day.' : 'Showing your Home.');
  }
  if (text) import('./kit/overlay.js').then(O => O.toast(text, { tone: 'warn', ms: 6000 })).catch(() => {});
}

function onHash() {
  const raw = parse(location.hash);
  const route = normalise(raw);
  sayRefused(raw, route);
  /* a page's own state rides after '?' in the hash (breakdown, compare, an open panel): kept on a valid route. An old
     tab that now lives inside another (the tab cuts) adds the part it lands on (pages/stack.js). */
  const mv = movedRoute(raw.line, raw.tab);
  const q = withPart(String(location.hash).split('?')[1], mv && mv.part);
  const want = href(route), full = want + (q ? '?' + q : '');
  lastQ = q || '';
  if (location.hash !== full) history.replaceState(null, '', full);
  const same = current && href(current) === want;
  current = route;
  show(route, { soft: same });
  if (!same && !route.missing) noteSeen(want);   // Back office page use (usage.js)
}
/** The query after '?' with part=<id> set (an old tab's place in a merged tab). Pure. */
export function withPart(q, part) {
  if (!part) return q;
  const p = new URLSearchParams(q || '');
  p.set('part', part);
  return p.toString();
}
/* a control the page lists changed: load and render again, in place */
const rerun = what => () => { if (current && mod && (mod.controls || []).includes(what)) show(current, { soft: true }); };

/* a change after '?' only (kit/query.js setQuery uses replaceState, but a typed link may not): the page reads it itself */
let lastQ = '';
function sameQueryOnly() { const q = String(location.hash).split('?')[1] || ''; if (q !== lastQ) { lastQ = q; try { window.dispatchEvent(new CustomEvent('lx:query', { detail: q })); } catch {} } return true; }

/** The saved last address, only when this login may open it as it stands. LS6.last is per browser, so a client on a
    computer the team used would otherwise open on the team's last brand ("Brand not found") or a refused page. Anything
    this login lacks is dropped silently and the app opens on its default. */
export function lastFor(last) {
  if (!last || SAMPLE) return null;
  try {
    const raw = parse(last), route = normalise(raw);
    if (route.missing || href(route) !== String(last).split('?')[0]) return null;
    return last;
  } catch { return null; }
}

/** Start routing. shell: the shell.js module, or null for the plain frame. */
export function start(shell) {
  SHELL = shell || null;
  window.addEventListener('hashchange', e => {
    /* leaving an agency page: keep its address (with what it wrote into it) for the brand view's Agency link */
    try { const old = new URL(e.oldURL).hash; if (!String(location.hash).startsWith(old.split('?')[0])) rememberAgency(old); } catch {}
    const raw = parse(location.hash);
    /* an old tab inside the merged tab already open (Themes > Tests from Themes and tests) is a new visit, so it lands */
    const moved = movedRoute(raw.line, raw.tab);
    if (current && href(normalise(raw)) === href(current) && !(moved && moved.part)) {
      /* a refused address that lands on the page already open (2026-12-01 audit, ISO-8): the bar must not keep it */
      const typed = String(location.hash).split('?')[0], q = String(location.hash).split('?')[1];
      if (typed !== href(current)) { history.replaceState(null, '', href(current) + (q ? '?' + q : '')); sayRefused(raw, current); }
      if (sameQueryOnly()) return;
    }
    onHash();
  });
  window.addEventListener('lx:range', e => { if (current && mod && ((mod.controls || []).includes('range') || (mod.controls || []).includes('compare'))) show(current, { soft: true }); });
  window.addEventListener('lx:attribution', rerun('attribution'));
  window.addEventListener('lx:mode', rerun('mode'));
  /* a saved copy was drawn and a newer answer came in (reads.js): draw again, in place */
  /* a newer answer redraws in place, but never under a video someone is watching */
  window.addEventListener('lx:fresh', () => { if (document.querySelector('.ad-th.playing')) return; update(); });
  if (!location.hash || location.hash === '#' || location.hash === '#/') {
    let last = null; try { last = localStorage.getItem(LS6.last); } catch {}
    history.replaceState(null, '', lastFor(last) || href(normalise({})));
  }
  onHash();
}
