/* The shell, Ember Night (mockup D, approved): the slim rail, the pill top bar, the page head, the phone rows and
   the one phone tab bar. ONE shell for every login (Cole rule 14): same rail, same bar, same phone tabs.
     mount(el, opts)   draw it once
     update(session)   redraw the rail, the bar and the counts after a session change
     frame(route, { line, tab, controls })  -> { body, setHead({ title, sub, area, actions, asOf, sources, ownPeriod, ownModel, tabs }) }
   Rail: Home, Ads, Creative, Store, Customers, Plan, Reports, Changes; the agency lines below a hairline, quieter;
   bell and the profile menu at the foot (the theme toggle lives in the profile menu).
   Top bar: brand switcher, date range, compare, attribution (only the ones the page lists), the as-of chip, the
   Data only / Suggestions switch (default Data only) and the page's own actions (the share button).
   Phone: row 1 brand, bell, profile; row 2 one chip for range, compare, model and as-of that opens one sheet;
   tab bar Home, Ads, Creative, Store, More. Nothing here writes to a worker. */

import { APP_NAME, APP_WORD, LS6, AI_NAME, SAMPLE } from './config.js';
import { icon, sourceLogo } from './icons.js';
import { swap, h, ic, svgNode, tooltip, tip as tipApi } from './kit.js';
import { popover, sheet } from './kit/overlay.js';
import { dateButton, compareButton } from './kit/dates.js';
import { attributionPicker, modelHelpNode } from './kit/table.js';
import { relativeTime } from './fmt.js';
import { numText } from './kit/number.js';
import { THEMES, themePick, themeNow, setTheme, applyTheme, watchSystem } from './theme.js';
import { viewOnly, whoName } from './session.js';
import { isV7, setLook } from './look.js';
import { resetCache, settingNow, saveSetting } from './data.js';
import { isViewer } from './pages/ask/model.js';
import { areasFor, agencyRail, rememberedBrand, PHONE_AGENCY_TABS, clientOldLinks } from './menu.js';

const S = { el: null, session: null, menuFor: null, onNavigate: null, onSignOut: null, route: null, ctlIds: [], head: {} };
const PLATFORMS = ['meta', 'google', 'tiktok', 'amazon'];
const PHONE_TABS = ['home', 'ads', 'creative', 'store'];
const platformOf = r => (r && r.line === 'ads' && PLATFORMS.includes(r.tab) ? r.tab : null);
const LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.8 4.6v8.6a4.4 4.4 0 0 0 4.4 4.4h5.6" fill="none" stroke="#1A0D04" stroke-width="2.8" stroke-linecap="round"/></svg>';
const initials = name => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
const typing = () => { const a = document.activeElement; return a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };

const parse = route => {
  if (route && typeof route === 'object' && route.line) return route;
  const [view = 'brand', brand = 'all', line = 'home', tab = ''] = String(location.hash).split('?')[0].replace(/^#\/?/, '').split('/');
  return { view, brand, line, tab };
};
const hrefOf = (view, brand, line, tab) => `#/${view}/${brand || 'all'}/${line}${tab ? '/' + tab : ''}`;
const lineHref = (r, l, tab) => (l.view === 'agency' ? hrefOf('agency', 'all', l.id, tab) : hrefOf(r.view === 'agency' ? 'brand' : r.view, r.view === 'agency' && l.brandSlug ? l.brandSlug : r.brand, l.id, tab));
const groupsOf = (r, ss) => (S.menuFor ? S.menuFor(r.view, ss.role, { brand: ss.brand || null }) || [] : []);
/* the brand opened last: the agency view keeps that brand's lines in the rail (menu.js areasFor) */
const lastBrand = ss => {
  if (ss.brand && ss.brand.slug) S.lastBrand = ss.brand.slug;
  return S.lastBrand || rememberedBrand() || null;
};
const areaLines = (r, ss) => {
  if (!S.menuFor) return [];
  const a = areasFor(r.view, ss.role, { brand: ss.brand || null, brands: ss.brands || [], last: lastBrand(ss) });
  const slug = a.brand ? a.brand.slug : null;
  return a.lines.map(l => ({ ...l, brandSlug: slug }));
};
const agencyLines = (r, ss) => { const g = groupsOf(r, ss).find(x => x.group === 'Agency'); return g ? g.lines : []; };
const previewLines = (r, ss) => { const g = groupsOf(r, ss).find(x => x.group === 'Preview'); return g ? g.lines : []; };

/** mount(el, { session, menuFor, onNavigate, onSignOut, onAsk }): build the shell inside el. Call once. */
export function mount(el, opts = {}) {
  Object.assign(S, { el, session: opts.session, menuFor: opts.menuFor, onNavigate: opts.onNavigate, onSignOut: opts.onSignOut, onAsk: opts.onAsk });
  applyTheme(themePick()); watchSystem();
  S.rail = h('nav', { class: 'rail', 'aria-label': 'Menu' });
  S.top = h('header', { class: 'top' });
  S.viewing = h('div', { class: 'viewing', role: 'status' });
  S.strip = h('div', { class: 'mstrip', hidden: true });
  S.asBar = h('div', { class: 'as-bar-slot', hidden: true });
  S.headEl = h('div', { class: 'phead' });
  S.body = h('div', { class: 'pbody', id: 'content', tabindex: '-1' });
  /* v7: the attribution line sits between the page head and the page (drawAttr); empty and hidden in the old look */
  S.attrEl = h('div', { class: 'v7-attr-slot', hidden: true });
  S.page = h('main', { class: 'page' }, S.headEl, S.attrEl, S.body);
  S.tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Main' });
  const shell = h('div', { class: 'shell' },
    h('a', { class: 'skip', href: '#content', onClick: e => { e.preventDefault(); S.body.focus(); } }, 'Skip to content'),
    S.rail, h('div', { class: 'main' }, S.asBar, S.top, S.strip, S.viewing, S.page), S.tabbar);
  swap(el, shell);
  S.shell = shell;
  drawAll();
  /* phone row 2 hides on scroll down and comes back on scroll up */
  let lastY = 0;
  addEventListener('scroll', () => { const y = scrollY; if (innerWidth < 768) S.top.classList.toggle('tucked', y > 80 && y > lastY); lastY = y; }, { passive: true });
  /* keys: D date, A attribution, B brand (never while typing) */
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing()) return;
    const k = e.key.toLowerCase();
    const pick = k === 'd' ? '.top-desk .db' : k === 'a' ? '.top-desk [aria-label="Attribution"]' : k === 'b' ? '.top-desk .brand-sw' : null;
    const b = pick && S.top.querySelector(pick);
    if (b && b.offsetParent) { e.preventDefault(); b.click(); }
  });
  for (const ev of ['lx:attribution', 'lx:mode', 'lx:range', 'lx:theme']) addEventListener(ev, () => { drawTop(); drawViewing(); if (ev === 'lx:attribution') drawAttr(); });
  return { body: S.body };
}

/** update(session): redraw the menu, the bar and the counts after a session change. */
export function update(session) { if (session) S.session = session; drawAll(); }
function drawAll() { drawRail(); drawTop(); drawTabbar(); drawViewing(); drawStrip(); drawAsBar(); }

/* ---------- brand switcher ---------- */
function brandButton() {
  const ss = S.session || {};
  const r = parse(S.route);
  /* See as client: a client preview reads the client's own brand list from the server; the sample flag has every
     brand loaded, so it offers the brand on screen only, as a one brand client sees it */
  const brands = ss.asClient && !ss.preview && ss.brand ? [ss.brand] : ss.brands || [];
  const cur = ss.brand || null;
  const name = cur ? cur.name : 'All brands';
  const one = ss.role === 'client' && brands.length < 2;
  const btn = h('button', { type: 'button', class: 'brand-sw', 'aria-haspopup': one ? null : 'dialog', 'aria-expanded': 'false', 'aria-label': 'Brand: ' + name, disabled: one || null },
    (isV7() ? null : h('span', { class: 'bm', 'aria-hidden': 'true' }, cur ? initials(cur.name) : svgNode(icon('grid')))), h('b', null, name), one ? null : ic('chevron'));
  if (one) return btn;
  let pop = null;
  btn.addEventListener('click', () => {
    if (pop) return pop.close(true);
    const q = h('input', { type: 'search', placeholder: 'Search brands', 'aria-label': 'Search brands', autocomplete: 'off' });
    const list = h('div', { class: 'bsw-list', role: 'listbox', 'aria-label': 'Brands' });
    const go = slug => {
      pop && pop.close(true);
      /* switching keeps the page, the tab, the range, compare and model (shell entry, block 2) */
      location.hash = slug === 'all' ? hrefOf('agency', 'all', 'all-brands') : hrefOf('brand', slug, r.view === 'agency' ? 'home' : r.line, r.view === 'agency' ? '' : r.tab);
      S.onNavigate && S.onNavigate(location.hash);
    };
    const draw = () => {
      const t = q.value.trim().toLowerCase();
      const rows = [];
      if (ss.role !== 'client' && brands.length > 1 && (!t || 'all brands'.includes(t))) rows.push(h('button', { type: 'button', class: 'bsw-i', role: 'option', 'aria-current': !cur ? 'true' : null, onClick: () => go('all') }, h('span', { class: 'bm' }, svgNode(icon('grid'))), h('b', null, 'All brands'), h('small', null, brands.length + ' brands')));
      brands.filter(b => !t || b.name.toLowerCase().includes(t)).forEach(b => rows.push(h('button', { type: 'button', class: 'bsw-i', role: 'option', 'aria-current': cur && cur.id === b.id ? 'true' : null, onClick: () => go(b.slug) },
        isV7() ? null : h('span', { class: 'bm', 'aria-hidden': 'true' }, initials(b.name)), h('span', { class: 'trunc' }, b.name), b.handsOff ? h('small', null, 'Hands off') : null)));
      swap(list, ...(rows.length ? rows : [h('p', { class: 'muted', style: { padding: '8px 12px' } }, 'No brand matches')]));
    };
    q.addEventListener('input', draw);
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { const f = list.querySelector('.bsw-i'); f && f.click(); } });
    draw();
    pop = popover(btn, h('div', { class: 'bsw' }, brands.length > 6 ? q : null, list), { label: 'Pick a brand', placement: 'bottom-start', sheetOnPhone: true, onClose: () => { pop = null; btn.setAttribute('aria-expanded', 'false'); } });
    btn.setAttribute('aria-expanded', 'true');
    (brands.length > 6 ? q : list.querySelector('.bsw-i'))?.focus();
  });
  return btn;
}

/* ---------- See as client (seeas.js) ---------- */
function seeAsItems(ss, close) {
  const item = (label, ico, fn) => [h('div', { class: 'menu-sep' }), h('button', { type: 'button', class: 'menu-i', onClick: () => { close(); import('./seeas.js').then(fn).catch(() => {}); } }, ic(ico), h('span', null, label))];
  if (ss.asClient) return item('Back to your own view', 'users', m => m.endAs());
  if (!ss.realRole || ss.realRole === 'client') return [];
  /* the worker gives a client login's session to the owner only; the sample world has no server and keeps the flag */
  if (!SAMPLE && ss.realRole !== 'owner') return [];
  return item('See as client', 'lock', m => m.openSeeAs(ss.brand || null));
}
function drawAsBar() {
  if (!S.asBar) return;
  const ss = S.session || {};
  if (!ss.asClient) { S.asBar.hidden = true; swap(S.asBar); return; }
  import('./seeas.js').then(m => { const bar = m.asBar(S.session || {}); S.asBar.hidden = !bar; swap(S.asBar, bar); }).catch(() => {});
}

/* ---------- profile menu (theme toggle, Suggestions mode, preview pages, sign out) ---------- */
function profileMenu(anchor) {
  const ss = S.session || {};
  const me = ss.me || {};
  const r = parse(S.route);
  let pop = null;
  const themeSeg = h('div', { class: 'theme-seg', role: 'group', 'aria-label': 'Theme' }, THEMES.map(t => {
    const b = h('button', { type: 'button', 'aria-pressed': String(themePick() === t.id) }, ic(t.id === 'light' ? 'sun' : t.id === 'dark' ? 'moon' : 'grid'), t.id === 'system' ? 'System' : t.label);
    b.addEventListener('click', () => { setTheme(t.id); themeSeg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
    return b;
  }));
  const link = (label, ico, href, extra) => h('a', { class: 'menu-i', href, onClick: () => pop && pop.close(false) }, ic(ico), h('span', null, label), extra || null);
  const body = h('div', { class: 'menu-list', role: 'menu' },
    /* the person's name (audit 12-06: "Signed in, Owner" named nobody): the sign-in name, else the email's first part */
    h('div', { class: 'menu-who' }, isV7() ? null : h('span', { class: 'me-btn', 'aria-hidden': 'true' }, initials(whoName(me))), h('div', null, h('b', null, whoName(me) || 'Signed in'), h('small', null, [ss.role === 'client' ? 'Client' : ss.role === 'owner' ? 'Owner' : 'Team', me.email].filter(Boolean).join(', ')))),
    h('div', { class: 'menu-h' }, 'Theme'), themeSeg,
    h('div', { class: 'menu-sep' }),
    link('My day', 'day', hrefOf(r.view, r.brand, 'my-day')),
    link('Profile', 'users', hrefOf(r.view, r.brand, 'profile')),
    r.view === 'brand' ? link('Brand settings', 'gear', hrefOf('brand', r.brand, 'settings')) : null,
    /* Agency settings (audit 12-06: v6 had none, the bell sent the team into the old app): the team and owner */
    ss.role !== 'client' && !ss.asClient ? link('Agency settings', 'plug', hrefOf('agency', 'all', 'settings')) : null,
    /* a client login: what the old app still holds (setup, documents, assets), as plain links */
    ...clientOldLinks(ss).map(l => link(l.label, l.icon, l.href)),
    /* the build pages (Data, Design sheet, Gallery, v7 parts) fold into one closed line (audit 12-06: they sat in the
       owner's menu like pages; they are for checking the build) */
    ...(previewLines(r, ss).length ? [h('details', { class: 'menu-build' }, h('summary', { class: 'menu-i' }, ic('grid'), h('span', null, 'Build pages')),
      ...previewLines(r, ss).map(l => link(l.id === 'design' ? 'Design sheet' : l.label, l.icon, '#/' + l.id + (r.brand && r.brand !== 'all' ? '/' + r.brand : ''))))] : []),
    /* See as client (seeas.js): real mode = the owner opens one client login of the brand on screen, so the server's
       client rules apply; sample mode = the flag. The way back sits in the same place and on the bar over the page. */
    ...seeAsItems(ss, () => pop && pop.close(false)),
    canNote(ss) ? h('div', { class: 'menu-sep' }) : null,
    canNote(ss) ? h('button', { type: 'button', class: 'menu-i', onClick: () => { pop && pop.close(false); openNote(); } }, ic('edit'), h('span', null, 'Send a note about this page')) : null,
    /* the welcome tour again (tour.js), the new look only */
    isV7() ? h('button', { type: 'button', class: 'menu-i', onClick: () => { pop && pop.close(false); import('./tour.js').then(m => m.startTour()).catch(() => {}); } }, ic('sparkle'), h('span', null, 'Show the tour again')) : null,
    h('div', { class: 'menu-sep' }),
    h('button', { type: 'button', class: 'menu-i', onClick: () => { pop && pop.close(false); S.onSignOut && S.onSignOut(); } }, ic('signout'), h('span', null, 'Sign out')));
  pop = popover(anchor, body, { label: 'Profile and theme', placement: innerWidth < 768 ? 'bottom-end' : 'top-start', sheetOnPhone: true, onClose: () => { pop = null; anchor.setAttribute('aria-expanded', 'false'); } });
  anchor.setAttribute('aria-expanded', 'true');
  themeSeg.querySelector('[aria-pressed="true"]')?.focus();
}
function meButton() {
  const me = (S.session || {}).me || {};
  const b = h('button', { type: 'button', class: 'me-btn', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Profile, theme and sign out' }, isV7() ? ic('users') : initials(me.name));
  b.addEventListener('click', () => profileMenu(b));
  return b;
}
/** v7: Send a note lives in the frame (rail foot, profile menu, phone More), never floating over the page. */
const canNote = ss => isV7() && !viewOnly(ss || {});
const openNote = () => import('./pages/notes/sheet.js').then(m => m.openNoteSheet()).catch(() => {});
function noteButton() {
  if (!canNote(S.session)) return null;
  const b = h('button', { type: 'button', class: 'rbtn v7-note', 'aria-label': 'Send a note about this page', dataset: { label: 'Send a note' } }, ic('edit'));
  tooltip(b, 'Send a note about this page');
  b.addEventListener('click', openNote);
  return b;
}
function bellButton() {
  const ss = S.session || {};
  /* the ONE count: bell.js puts the bell's Needs you rows in counts.bell (the first draw imports it, which reads it) */
  const n = ss.counts && ss.counts.bell;
  if (!ss.counts || ss.counts.bell == null) import('./bell.js').catch(() => {});
  const b = h('button', { type: 'button', class: 'rbtn', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': n ? `Notifications, ${n} waiting` : 'Notifications' }, ic('bell'), n ? h('span', { class: 'badge', 'aria-hidden': 'true' }, String(n)) : null);
  b.addEventListener('click', () => { import('./bell.js').then(m => m.openBell(b)).catch(() => {}); });
  return b;
}

/* ---------- the rail ---------- */
function railLink(r, l, quiet) {
  const on = l.id === r.line;
  const a = h('a', { class: 'rail-l' + (on ? ' on' : '') + (l.id === 'sale-day' ? ' rail-sale' : ''), href: lineHref(r, l, l.tabs && l.tabs[0] && l.tabs.length > 1 ? l.tabs[0].id : ''), 'aria-current': on ? 'page' : null, dataset: isV7() ? { line: l.id, label: l.label } : { line: l.id } },
    ic(l.icon || 'grid'), h('span', null, l.label));
  if (quiet && !isV7()) tooltip(a, l.text || l.label);
  return a;
}
function drawRail() {
  const ss = S.session || {};
  const r = parse(S.route);
  const areas = areaLines(r, ss), agency = agencyLines(r, ss);
  const ag = agency.length ? agencyRail(r.view, ss.role, { brand: ss.brand || null }) : null;
  /* the agency view: the agency lines ARE the rail, and one door below the hairline goes back to a brand */
  if (ag && ag.mode === 'lines') {
    swap(S.rail,
      h('a', { class: 'rail-logo', href: hrefOf('agency', 'all', 'all-brands'), 'aria-label': APP_NAME + ' home' }, svgNode(LOGO)),
      h('div', { class: 'rail-nav', 'aria-label': 'Agency' }, ag.lines.map(l => railLink(r, l))),
      h('span', { class: 'rail-sep', 'aria-hidden': 'true' }),
      h('div', { class: 'rail-nav agency' }, brandDoor(r, ss)),
      h('div', { class: 'rail-foot' }, noteButton(), isV7() ? modeButton() : null, bellButton(), meButton()));
    return;
  }
  swap(S.rail,
    h('a', { class: 'rail-logo', href: hrefOf('brand', r.brand, 'home'), 'aria-label': APP_NAME + ' home' }, svgNode(LOGO)),
    h('div', { class: 'rail-nav' }, areas.map(l => railLink(r, l))),
    ag ? h('span', { class: 'rail-sep', 'aria-hidden': 'true' }) : null,
    ag ? h('div', { class: 'rail-nav agency', 'aria-label': 'Agency' }, agencyLink(ag)) : null,
    h('div', { class: 'rail-foot' }, noteButton(), isV7() ? modeButton() : null, bellButton(), meButton()));
}
/* Back to a brand from the agency view: the brand the brand lines point at when there are any, else the brand of
   the last brand page opened, else the first brand. */
function brandDoor(r, ss) {
  const b = doorBrand(ss);
  if (!b) return null;
  const a = h('a', { class: 'rail-l rail-door', href: hrefOf('brand', b.slug, 'home'), dataset: { line: 'brand' } },
    (isV7() ? null : h('span', { class: 'bm', 'aria-hidden': 'true' }, initials(b.name))), h('span', null, isV7() ? b.name : 'Brand'));
  tooltip(a, 'Back to ' + b.name);
  return a;
}
/* the brand the agency view goes back to: the one opened last (kept across reloads), else the first */
const doorBrand = ss => areasFor('agency', ss.role, { brands: ss.brands || [], last: lastBrand(ss) }).brand;

/* The agency lines sit behind ONE labeled rail link in a brand view: it opens All brands as a normal page in the
   main area (a popover there read as a stray side panel). The agency view lists every agency line in the rail. */
function agencyLink(ag) {
  return h('a', { class: 'rail-l', href: ag.href, dataset: { line: 'agency' } }, ic('grid'), h('span', null, ag.label));
}

/* ---------- theme: a visible sun / moon in the top bar (the profile menu keeps its own) ---------- */
const themeName = id => (id === 'system' ? 'System' : id === 'light' ? 'Light' : 'Dark');
const themeIcon = id => (id === 'light' ? 'sun' : id === 'dark' ? 'moon' : 'grid');
function themeButton() {
  const pick = themePick();
  const shown = pick === 'system' ? (themeNow() === 'dark' ? 'moon' : 'sun') : themeIcon(pick);
  const b = h('button', { type: 'button', class: 'rbtn thm-btn', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Theme: ' + themeName(pick) }, ic(shown));
  tooltip(b, 'Theme: ' + themeName(pick));
  b.addEventListener('click', () => {
    let pop = null;
    const list = h('div', { class: 'menu-list', role: 'menu' }, h('div', { class: 'menu-h' }, 'Theme'), THEMES.map(t => {
      const it = h('button', { type: 'button', class: 'menu-i', role: 'menuitemradio', 'aria-checked': String(themePick() === t.id) }, ic(themeIcon(t.id)), h('span', null, themeName(t.id)));
      it.addEventListener('click', () => { setTheme(t.id); pop && pop.close(true); drawTop(); });
      return it;
    }));
    pop = popover(b, list, { label: 'Theme', placement: 'bottom-end', sheetOnPhone: true, onClose: () => b.setAttribute('aria-expanded', 'false') });
    b.setAttribute('aria-expanded', 'true');
    list.querySelector('[aria-checked="true"]')?.focus();
  });
  return b;
}

/* ---------- Ask: the docked panel (pages/ask/panel.js listens for lx:ask and owns Ctrl K) ---------- */
function askButton() {
  if (isViewer(S.session)) return null;   // WRITES-11: a read only login has no Ask
  /* Ask sends (ask.send): a view only teammate and See as client get no button (2026-12-01 recheck) */
  const ss = S.session || {};
  if (viewOnly(ss) || ss.preview) return null;
  const b = h('button', { type: 'button', class: 'rbtn ask-btn', 'aria-label': 'Ask ' + AI_NAME }, ic('ai'));
  tooltip(b, 'Ask ' + AI_NAME + ' about this page (Ctrl K)');
  b.addEventListener('click', () => { try { window.dispatchEvent(new CustomEvent('lx:ask', { detail: {} })); } catch {} });
  return b;
}

/* ---------- the All brands MER strip (agency and team logins only; never a client) ----------
   One read (metrics.allBrandsMer: the War Room's stored check-in for every brand). Each chip opens that brand. */
/* every as-of time in the top bar is the brand's own clock (the hero prints the brand's time too), never the browser's */
const zoneOf = () => ((S.session || {}).brand && (S.session || {}).brand.tz) || 'America/Chicago';
function zoneTime(ms, o = {}) {
  try { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: o.tz || zoneOf(), ...(o.day ? { weekday: 'short' } : {}) }); }
  catch { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
}
const zoneDate = (ms, tz) => { try { return new Date(ms).toLocaleDateString('en-CA', { timeZone: tz || zoneOf() }); } catch { return new Date(ms).toISOString().slice(0, 10); } };
let STRIP_T = 0;
/** The strip's head with its window: 'Store MER, today to 2:04 PM' (today's check-in) or 'Store MER, last check-in
    Sun 8:02 PM'. at: the check-in time in the brand's clock (with the day when it is not today). */
export function stripHead({ fresh, at } = {}) {
  if (!at) return fresh ? 'Store MER, today' : 'Store MER, last check-in';
  return fresh ? 'Store MER, today to ' + at : 'Store MER, last check-in ' + at;
}
/** What the strip's MER is (coordinator 12-06): the War Room's hourly read is Triple Whale's live store total, which
    cannot split Amazon or the online store out, so the strip does not follow the Include Amazon switch and says so. */
export const STRIP_FORMULA = { short: 'All store sales over all ad spend', long: 'Triple Whale live store sales (every channel, Amazon included when the store holds it) over all ad spend. The live read cannot split out Amazon or the online store, so the Include Amazon switch does not change it.' };
const merText = v => (v != null && isFinite(v) ? (+v).toFixed(2) + 'x' : 'No data');
function drawStrip() {
  if (!S.strip) return;
  const ss = S.session || {};
  if (ss.role === 'client' || !ss.me) { S.strip.hidden = true; swap(S.strip); return; }
  const my = ++STRIP_T;
  import('./metrics.js').then(M => M.allBrandsMer()).then(res => {
    if (my !== STRIP_T) return;
    if (!res || res.state !== 'ok') { S.strip.hidden = true; swap(S.strip); return; }
    const r = parse(S.route);
    /* the strip is the War Room's last stored check-in: "today" only when that check-in is from today (brand clock),
       else it says when it was ("Last check-in, Sun 8:02 PM"), so the page and the strip never show two todays */
    const atMs = res.at ? +new Date(res.at) : null;
    const fresh = atMs != null && zoneDate(atMs) === zoneDate(Date.now());
    const at = atMs != null ? zoneTime(atMs, { day: !fresh }) : null;
    /* the head says its window (audit 12-06: three MERs on one screen and the strip never said which): today to the
       check-in's time, or the day and time of the last one */
    const head = stripHead({ fresh, at });
    const chips = res.rows.map(x => {
      const cur = r.view === 'brand' && !!ss.brand && ss.brand.id === x.id;
      const slug = ((ss.brands || []).find(b => b.id === x.id) || {}).slug || x.id;
      /* v7 colors the chip by goal state (v7.css): met, under, or no goal / no data */
      const st = x.mer == null ? 'none' : x.status === 'under' ? 'under' : x.goal != null ? 'met' : 'none';
      const a = h('a', { class: 'ms-i' + (x.status === 'under' ? ' under' : '') + (cur ? ' on' : '') + ' st-' + st, href: hrefOf('brand', slug, 'home'), 'aria-current': cur ? 'page' : null,
        'aria-label': x.name + ': store MER ' + merText(x.mer) + (x.goal != null ? ', goal ' + merText(x.goal) : '') + (x.status === 'under' ? ', under goal' : '') },
        h('span', { class: 'ms-n' }, x.name), h('b', { class: 'num' }, merText(x.mer)),
        x.status === 'under' ? h('small', { class: 'ms-u' }, 'under') : null);
      tooltip(a, [h('b', null, x.name), h('span', null, head + ' ' + merText(x.mer)), h('span', null, STRIP_FORMULA.short),
        x.goal != null ? h('span', null, 'Goal ' + merText(x.goal)) : null,
        x.sales != null ? h('span', null, 'Store sales ' + numText(x.sales, 'money') + ', ad spend ' + numText(x.spend, 'money')) : null].filter(Boolean));
      return a;
    });
    const headEl = h('span', { class: 'ms-h' }, head, h('small', { class: 'ms-f' }, ' · ' + STRIP_FORMULA.short));
    tooltip(headEl, [h('b', null, head), h('span', null, STRIP_FORMULA.long)]);
    swap(S.strip, headEl, h('div', { class: 'ms-list', role: 'list', 'aria-label': head + ', every brand' }, chips.map(c => h('div', { role: 'listitem' }, c))), null);
    S.strip.hidden = false;
  }).catch(() => { S.strip.hidden = true; });
}

/* ---------- the top bar ---------- */
function modeSwitch() {
  const cur = (() => { try { return S.modeNow ? S.modeNow() : 'data'; } catch { return 'data'; } })();
  /* the switch's tip closes on the click (the bar redraws under it and the tip would stay over the strip) */
  const set = id => { try { tipApi.hide(true); } catch {} return import('./modes.js').then(M => { M.setMode(id); }).catch(() => {}); };
  const b1 = h('button', { type: 'button', 'aria-pressed': String(cur === 'data') }, 'Data only');
  const b2 = h('button', { type: 'button', 'aria-pressed': String(cur !== 'data') }, 'Suggestions');
  b1.addEventListener('click', () => set('data'));
  b2.addEventListener('click', () => set(cur === 'data' ? 'rules' : cur));
  tooltip(b2, () => (parse(S.route).line === 'home' ? 'Home has no suggestions. They show on the pages that have them, below the numbers. Nothing is changed for you.' : 'Suggestions show inside the pages that have them, below the numbers. Nothing is changed for you.'));
  return h('div', { class: 'tseg', role: 'group', 'aria-label': 'Data only or Suggestions' }, b1, b2);
}
/** The as-of chip: one dot and the newest time; hover lists every source the page reads. */
function syncChip(compact) {
  const head = S.head || {};
  const list = (head.sources || []).filter(x => x && x.id);
  const asOf = head.asOf || (list.length ? Math.max(...list.map(x => +x.asOf || 0)) : null);
  const t = asOf ? zoneTime(asOf).replace(/\s?[AP]M$/, '') : null;
  if (!asOf && !list.length && !head.checking) return null;   /* a page that registers no sources gets no chip */
  const stale = list.some(x => x.state && x.state !== 'ok');
  const b = h('span', { class: 'sync', tabindex: '0', role: 'status', 'aria-label': asOf ? `Data as of ${relativeTime(asOf)}` : 'Checking sources' },
    h('span', { class: 'st' + (asOf ? '' : ' off'), 'aria-hidden': 'true' }), compact ? null : h('span', { class: 'sync-t' }, asOf ? (stale ? 'Some sources behind' : 'All synced') : 'Checking'), t ? h('b', null, t) : null);
  if (list.length) tooltip(b, list.map(x => `${(x.name || x.id)} ${x.asOf ? zoneTime(x.asOf) : 'not read'}${x.state && x.state !== 'ok' ? ', ' + x.state.replace('_', ' ') : ''}`).join('\n'));
  return b;
}
/* ---------- v7: one Refresh for the whole page, and the look switch (look.js) ---------- */
/** v7: the light / dark switch in the rail foot (DESIGN.md). One press flips what is on screen; the pick is the
    person's (theme.js setting 'theme', first paint lx6_theme) and is mirrored under pf_theme, the name the design
    system documents. Until someone presses it the system setting decides. */
function modeButton() {
  const dark = themeNow() === 'dark';
  const b = h('button', { type: 'button', class: 'v7-mode', 'data-dark': String(dark), 'aria-label': dark ? 'Switch to light mode' : 'Switch to dark mode', dataset: { label: dark ? 'Light mode' : 'Dark mode' } },
    ic('sun', 'v7-sun'), ic('moon', 'v7-moon'));
  tooltip(b, dark ? 'Light mode' : 'Dark mode');
  b.addEventListener('click', () => {
    const next = themeNow() === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem('pf_theme', next); } catch {}
    b.dataset.dark = String(next === 'dark');
    b.setAttribute('aria-label', next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  });
  return b;
}
/** v7: Store scope, which stores count as Store sales (and so in MER). Online store is the default (Cole's rule);
    Amazon and TikTok Shop can be added per person. Same setting the v6 page menu writes ('include_channels'). */
const SCOPES = [
  { id: 'amazon', label: '+ Amazon', note: 'Amazon orders count as Store sales, and Amazon ads as ad spend, in MER' },
  { id: 'tiktok_shop', label: '+ TikTok Shop', note: 'TikTok Shop orders count as Store sales and in MER' },
];
const scopeNow = () => { const v = settingNow('include_channels', []); return Array.isArray(v) ? v.filter(x => SCOPES.some(s => s.id === x)) : []; };
const scopeLabel = cur => (!cur.length ? 'Online store' : 'Online store ' + cur.map(id => SCOPES.find(s => s.id === id).label).join(' '));
function scopeChip() {
  const cur = scopeNow();
  const b = h('button', { type: 'button', class: 'v7-chip v7-scope', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Store scope: ' + scopeLabel(cur) }, h('span', null, scopeLabel(cur)), ic('chevron'));
  b.addEventListener('click', () => {
    let pop = null;
    const set = ids => {
      saveSetting('include_channels', ids);
      try { resetCache(); } catch {}
      pop && pop.close(true);
      drawTop();
      import('./router.js').then(R => R.refresh()).catch(() => {});
    };
    const item = (label, note, checked, onPick) => {
      const it = h('button', { type: 'button', class: 'menu-i', role: 'menuitemcheckbox', 'aria-checked': String(checked) }, ic('check'), h('span', null, label, h('small', null, note)));
      it.addEventListener('click', onPick);
      return it;
    };
    const list = h('div', { class: 'menu-list v7-scope-list', role: 'menu' }, h('div', { class: 'menu-h' }, 'Which sales count'),
      item('Online store', 'Your website orders. MER is online store sales over ad spend without Amazon ads.', !cur.length, () => set([])),
      SCOPES.map(sc => item(sc.label, sc.note, cur.includes(sc.id), () => set(cur.includes(sc.id) ? cur.filter(x => x !== sc.id) : [...cur, sc.id]))));
    pop = popover(b, list, { label: 'Store scope', placement: 'bottom-start', sheetOnPhone: true, onClose: () => b.setAttribute('aria-expanded', 'false') });
    b.setAttribute('aria-expanded', 'true');
  });
  return b;
}
/** The one Refresh (v7, Cole Dec 1): forgets every saved copy and redraws the page and any open pop-up from fresh
    reads. A green dot when every source the page reads is current, amber when one is behind; hover gives each
    source's time. No time is printed anywhere else on the page. */
function refreshButton(compact) {
  const head = S.head || {};
  const list = (head.sources || []).filter(x => x && x.id);
  const behind = list.some(x => x.state && x.state !== 'ok');
  /* one steady label (audit 12-06: the time jumped page to page, 6:04, 7:02, then 6:36 PM, and sometimes read only
     Refresh): the time the app last read fresh, set when it opens and on every press. Each source's own time stays
     in the hover, and the dot still turns amber when one is behind. */
  if (!S.readAt) S.readAt = Date.now();
  const upd = zoneTime(new Date(S.readAt).toISOString());
  const b = h('button', { type: 'button', class: 'v7-refresh' + (compact ? ' compact' : ''), 'aria-label': `Refreshed ${upd}. Refresh every number on this page` },
    h('span', { class: 'v7-dot' + (behind ? ' behind' : head.checking ? ' checking' : ''), 'aria-hidden': 'true' }), ic('refresh'),
    compact ? null : h('span', { class: 'v7-upd' }, h('em', null, 'Refreshed '), upd));
  tooltip(b, () => (list.length ? list.map(x => `${x.name || x.id}: ${x.asOf ? zoneTime(x.asOf) : 'not read yet'}${x.state && x.state !== 'ok' ? ' (' + String(x.state).replace('_', ' ') + ')' : ''}`).join('\n') : 'Read every number on this page again'));
  b.addEventListener('click', () => {
    b.classList.add('spinning');
    S.readAt = Date.now();
    try { resetCache(); } catch {}
    try { window.dispatchEvent(new CustomEvent('lx:refresh')); } catch {}
    import('./router.js').then(R => R.refresh()).catch(() => {});
    setTimeout(() => b.classList.remove('spinning'), 900);
  });
  return b;
}
/** The way back for the two-week test (Dec 6 2026: the new look is everyone's default): "Old look" on the new look,
    "New look" on the old one. Per person; reloads into the other look. */
function lookButton() {
  const on = isV7();
  const b = h('button', { type: 'button', class: 'v7-look', 'aria-pressed': 'false', 'aria-label': on ? 'Old look' : 'New look' }, ic('sparkle'), h('span', null, on ? 'Old look' : 'New look'));
  tooltip(b, on ? 'Go back to the old look. Only you see it; click again to come back.' : 'Back to the new look.');
  b.addEventListener('click', () => setLook(on ? 'v6' : 'v7'));
  return b;
}
function drawTop() {
  const r = parse(S.route);
  /* a client (or See as client) never sees the team's switches: Data only / Suggestions and the look switch */
  const client = (S.session || {}).role === 'client';
  S.ctlRow = h('div', { class: 'ctlrow', role: 'group', 'aria-label': 'Page controls' });
  S.slot = h('div', { class: 'top-slot' }, S.head.actions || null);
  const desk = h('div', { class: 'top-desk' }, brandButton(), h('span', { class: 'tsep', 'aria-hidden': 'true' }), S.ctlRow, h('span', { class: 'sp' }),
    isV7() ? null : syncChip(false), r.top || client ? null : modeSwitch(), client ? null : lookButton(), isV7() ? refreshButton(false) : null, askButton(), themeButton(), S.slot);
  const phoneRow = h('div', { class: 'top-phone' }, brandButton(), h('span', { class: 'sp' }), S.head.phoneAction || null, isV7() ? refreshButton(true) : null, askButton(), themeButton(), bellButton(), meButton());
  const chip = h('button', { type: 'button', class: 'pchip', 'aria-haspopup': 'dialog' }, ic('calendar'), h('span', { class: 'pc-t' }, 'Dates and attribution'), ic('chevron'));
  chip.addEventListener('click', () => phoneControls());
  S.chipText = chip.querySelector('.pc-t');
  swap(S.top, desk, phoneRow, h('div', { class: 'pchip-row' }, chip));
  drawControls(S.ctlIds, S.route);
}
function drawViewing() {
  if (!S.viewing) return;
  import('./sources.js').then(Src => {
    const v = Src.attribution();
    const ids = S.ctlIds || [];
    if (!ids.includes('attribution') || v === Src.DEFAULT_MODEL || S.head.ownModel) return swap(S.viewing);
    const reset = h('button', { type: 'button', class: 'linkish' }, 'Reset');
    reset.addEventListener('click', () => Src.setAttribution(Src.DEFAULT_MODEL));
    swap(S.viewing, h('span', null, `Viewing ${Src.modelLabel(v, platformOf(S.route))}, not the brand default`), reset);
  }).catch(() => {});
}

/* the head controls the page asked for; values from window.js and sources.js */
async function drawControls(ids, route) {
  ids = ids || [];
  const nodes = [];
  const chip = [];
  try {
    const own = S.head.ownPeriod;
    delete document.documentElement.dataset.pageWin;
    if (own && own.label) document.documentElement.dataset.pageWin = own.label;
    if (own && (ids.includes('range') || own.label)) {
      const p = h('span', { class: 'tpill locked', tabindex: '0' }, ic('lock'), own.label);
      tooltip(p, own.reason || 'This page shows its own period');
      nodes.push(p); chip.push(own.label);
    } else if (ids.includes('range') || ids.includes('compare')) {
      const W = await import('./window.js');
      const brand = (S.session || {}).brand || null;
      const c = W.choice();
      const win = W.windowFor(brand, c);
      if (ids.includes('range')) { document.documentElement.dataset.pageWin = [win.label, win.dates].filter(Boolean).join('|'); nodes.push(dateButton({ value: { ...win, preset: c.preset }, resolve: id => W.windowFor(brand, { ...c, preset: id }), onChange: v => W.setChoice({ ...c, preset: v.preset, from: v.from, to: v.to }) })); chip.push(win.dates || win.label); }
      if (ids.includes('compare')) { nodes.push(compareButton({ value: c.compare || 'none', window: win, resolveCompare: (w, k) => W.compareWindow(w, k), onChange: k => W.setChoice({ ...W.choice(), compare: k }) })); if (c.compare && c.compare !== 'none') chip.push(c.compare === 'year' ? 'vs last year' : c.compare === 'week' ? 'vs a week back' : win.preset === 'today' ? 'vs yesterday' : 'vs the period before'); }
    }
    if (ids.includes('attribution')) {
      const Src = await import('./sources.js');
      const plat = platformOf(route || parse(S.route));
      if (S.head.ownModel) { const p = h('span', { class: 'tpill locked', tabindex: '0' }, ic('lock'), Src.modelLabel(Src.DEFAULT_MODEL, plat)); tooltip(p, 'This page uses the brand’s model'); nodes.push(p); }
      else nodes.push(attributionPicker({ value: Src.attribution(), models: Src.pickerModels(plat, (S.session || {}).brand || null), onChange: id => Src.setAttribution(id), help: isV7() }));
      chip.push(Src.modelLabel(Src.attribution(), plat));
    }
    if (ids.includes('scope') && isV7()) { nodes.push(scopeChip()); const cur = scopeNow(); if (cur.length) chip.push(scopeLabel(cur)); }
  } catch (e) { /* the clock or the source registry is not there yet: no controls rather than a broken bar */ }
  if (S.ctlRow) swap(S.ctlRow, ...nodes);
  const asOf = S.head.asOf;
  /* the new look prints no read time on the page: the Refresh dot and its tooltip carry it */
  if (asOf && !isV7()) chip.push(zoneTime(asOf));
  if (S.chipText) S.chipText.textContent = chip.length ? chip.join(' · ') : 'Dates and attribution';
  S.top.querySelector('.pchip-row').hidden = !nodes.length;
}

/* the phone sheet behind row 2: dates, compare, attribution, the mode, then the sources */
async function phoneControls() {
  const ids = S.ctlIds || [];
  const W = await import('./window.js'), Src = await import('./sources.js'), M = await import('./modes.js');
  const brand = (S.session || {}).brand || null;
  const set = (box, items, cur, on) => swap(box, ...items.map(it => { const b = h('button', { type: 'button', 'aria-pressed': String(it.id === cur), disabled: it.disabled || null, title: it.disabled && it.note ? it.note : null }, it.label, it.disabled && it.note ? h('small', { class: 'muted' }, ' ' + it.note) : null); b.addEventListener('click', () => { on(it.id); box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }); return b; }));
  const parts = [];
  if (ids.includes('range') && !S.head.ownPeriod) { const box = h('div', { class: 'chipset' }); set(box, W.PRESETS.filter(p => p.id !== 'custom'), W.choice().preset, id => W.setChoice({ preset: id })); parts.push(h('section', null, h('h4', null, 'Dates'), box)); }
  if (ids.includes('compare')) { const box = h('div', { class: 'chipset' }); set(box, [{ id: 'none', label: 'No compare' }, { id: 'previous', label: W.choice().preset === 'today' ? 'Same hours yesterday' : 'The period before' }, { id: 'week', label: W.choice().preset === 'today' ? 'Same hours last week' : 'A week back' }, { id: 'year', label: 'Previous year' }], W.choice().compare, id => W.setChoice({ compare: id })); parts.push(h('section', null, h('h4', null, 'Compare'), box)); }
  if (ids.includes('attribution') && !S.head.ownModel) {
    const box = h('div', { class: 'chipset' });
    const rows = Src.pickerModels(platformOf(S.route), brand);
    /* v7: what the picked model is best for and when to use it, under the chips (the desktop picker's help panel) */
    const help = isV7() ? h('div', { class: 'v7-mhelp', 'aria-live': 'polite' }) : null;
    const drawHelp = id => { if (help) { const r = rows.find(x => x.id === id); swap(help, r ? modelHelpNode(r) : null); } };
    set(box, rows, Src.attribution(), id => { Src.setAttribution(id); drawHelp(id); });
    drawHelp(Src.attribution());
    parts.push(h('section', null, h('h4', null, 'Attribution'), box, help, h('p', { class: 'muted', style: { marginTop: '8px' } }, 'Changes Sales, ROAS and CPA. Never Ad spend, CPM, CTR or hook rate.')));
  }
  if (ids.includes('scope') && isV7()) {
    /* v7: which sales count, the desktop Store scope chip as toggles (Online store always counts) */
    const box = h('div', { class: 'chipset' });
    const draw = () => {
      const cur = scopeNow();
      swap(box, h('button', { type: 'button', 'aria-pressed': 'true', disabled: '' }, 'Online store'), ...SCOPES.map(sc => {
        const b = h('button', { type: 'button', 'aria-pressed': String(cur.includes(sc.id)) }, sc.label);
        b.addEventListener('click', () => {
          const now = scopeNow();
          saveSetting('include_channels', now.includes(sc.id) ? now.filter(x => x !== sc.id) : [...now, sc.id]);
          try { resetCache(); } catch {}
          draw(); drawTop();
          import('./router.js').then(R => R.refresh()).catch(() => {});
        });
        return b;
      }));
    };
    draw();
    parts.push(h('section', null, h('h4', null, 'Which sales count'), box, h('p', { class: 'muted', style: { marginTop: '8px' } }, 'MER is online store sales over all ad spend. Adding Amazon or TikTok Shop counts their orders too.')));
  }
  /* a client (and See as client) is always Data only (modes.js): no switch that does nothing */
  if (!((S.session || {}).role === 'client' || (S.session || {}).asClient)) { const box = h('div', { class: 'chipset' }); set(box, [{ id: 'data', label: 'Data only' }, { id: 'rules', label: 'Suggestions' }], M.modeFor(brand) === 'data' ? 'data' : 'rules', id => M.setMode(id)); parts.push(h('section', null, h('h4', null, 'Show'), box)); }
  const src = (S.head.sources || []).filter(x => x && x.id);
  if (src.length) parts.push(h('section', null, h('h4', null, 'Sources'), h('div', { class: 'more-list' }, src.map(x => h('div', { class: 'menu-i' }, svgNode(sourceLogo(x.id, 16)), h('span', null, x.name || x.id), h('small', null, x.asOf ? zoneTime(x.asOf) : 'not read'))))));
  sheet({ title: 'Dates and attribution', side: 'bottom', body: h('div', { class: 'psheet' }, parts) });
}

/* ---------- the phone tab bar: the same five for everyone ---------- */
function drawTabbar() {
  const ss = S.session || {};
  const r = parse(S.route);
  const agencyView = r.view === 'agency' && agencyLines(r, ss).length;
  const pool = agencyView ? agencyLines(r, ss) : areaLines(r, ss);
  const tabs = (agencyView ? PHONE_AGENCY_TABS : PHONE_TABS).map(id => pool.find(l => l.id === id)).filter(Boolean);
  const inMore = !tabs.some(l => l.id === r.line) && !(r.line === 'sale-day');
  swap(S.tabbar, ...tabs.map(l => { const on = l.id === r.line || (l.id === 'home' && r.line === 'sale-day'); return h('a', { class: 'tb-i' + (on ? ' on' : ''), href: lineHref(r, l), 'aria-current': on ? 'page' : null }, ic(l.icon || 'grid'), h('span', null, l.label)); }),
    (() => { const b = h('button', { type: 'button', class: 'tb-i' + (inMore ? ' on' : ''), 'aria-haspopup': 'dialog' }, ic('more'), h('span', null, 'More')); b.addEventListener('click', moreSheet); return b; })());
}
function moreSheet() {
  const ss = S.session || {};
  const r = parse(S.route);
  const ag = agencyLines(r, ss), pv = previewLines(r, ss);
  const agencyView = r.view === 'agency' && ag.length;
  const row = (l, href) => h('a', { href: href || lineHref(r, l), onClick: () => sh && sh.close() }, ic(l.icon || 'grid'), h('span', null, l.label), ic('chevron-right', 'chev'));
  let sh = null;
  let list;
  if (agencyView) {
    /* the agency view: the agency lines not in the tab bar, then a named way back to the brand and its lines */
    const b = doorBrand(ss);
    const areas = areaLines(r, ss).filter(l => l.id !== 'sale-day');
    list = h('div', { class: 'more-list' }, canNote(ss) ? h('button', { type: 'button', class: 'more-note', onClick: () => { sh && sh.close(); openNote(); } }, ic('edit'), h('span', null, 'Send a note about this page'), ic('chevron-right', 'chev')) : null, ag.filter(l => !PHONE_AGENCY_TABS.includes(l.id)).map(l => row(l)),
      row({ id: 'my-day', label: 'My day', icon: 'day' }, hrefOf('agency', 'all', 'my-day')),
      b ? h('div', { class: 'grp' }, b.name) : null,
      b ? h('a', { class: 'more-door', href: hrefOf('brand', b.slug, 'home'), onClick: () => sh && sh.close() }, isV7() ? null : h('span', { class: 'bm', 'aria-hidden': 'true' }, initials(b.name)), h('span', null, 'Back to ' + b.name), ic('chevron-right', 'chev')) : null,
      ...areas.filter(l => l.id !== 'home').map(l => row(l)),
      pv.length ? h('div', { class: 'grp' }, 'Preview') : null, ...pv.map(l => row(l, '#/' + l.id + (b ? '/' + b.slug : ''))),
      h('div', { class: 'grp' }, 'Account'),
      row({ id: 'settings', label: 'Brand settings', icon: 'gear' }, hrefOf('brand', b ? b.slug : 'all', 'settings')),
      row({ id: 'agency-settings', label: 'Agency settings', icon: 'plug' }, hrefOf('agency', 'all', 'settings')));
  } else {
    const areas = areaLines(r, ss).filter(l => !PHONE_TABS.includes(l.id) && l.id !== 'sale-day');
    list = h('div', { class: 'more-list' }, canNote(ss) ? h('button', { type: 'button', class: 'more-note', onClick: () => { sh && sh.close(); openNote(); } }, ic('edit'), h('span', null, 'Send a note about this page'), ic('chevron-right', 'chev')) : null, areas.map(l => row(l)),
      row({ id: 'my-day', label: 'My day', icon: 'day' }, hrefOf(r.view, r.brand, 'my-day')),
      ag.length ? h('div', { class: 'grp' }, 'Agency') : null, ...ag.map(l => row(l)),
      pv.length ? h('div', { class: 'grp' }, 'Preview') : null, ...pv.map(l => row(l, '#/' + l.id + (r.brand && r.brand !== 'all' ? '/' + r.brand : ''))),
      h('div', { class: 'grp' }, 'Account'),
      row({ id: 'settings', label: 'Brand settings', icon: 'gear' }, hrefOf('brand', r.brand, 'settings')),
      ss.role !== 'client' && !ss.asClient ? row({ id: 'agency-settings', label: 'Agency settings', icon: 'plug' }, hrefOf('agency', 'all', 'settings')) : null,
      ...clientOldLinks(ss).map(l => row(l, l.href)));
  }
  sh = sheet({ title: 'More', side: 'bottom', body: list });
}

/* ---------- v7: the attribution line (Northbeam: one calm line names the model, the window and the data) ----------
   Shown on a page with the attribution picker or a page module's fixed attrLine, in the new look only (sources.js
   attrLineFor decides; tests/attrbar.mjs). Change opens the top bar's picker (the phone sheet on a phone). */
function openPicker() {
  const b = S.ctlRow && S.ctlRow.querySelector('button.sel[aria-label="Attribution"]');
  if (b && b.offsetParent) { b.focus(); b.click(); return; }
  phoneControls();
}
function drawAttr() {
  if (!S.attrEl) return;
  import('./sources.js').then(Src => {
    const r = parse(S.route);
    const plat = platformOf(r);
    const L = Src.attrLineFor({ look: isV7() ? 'v7' : 'v6', controls: S.ctlIds, attr: S.attrCfg, model: Src.attribution(), platform: plat });
    if (!L) { S.attrEl.hidden = true; swap(S.attrEl); return; }
    const part = (k, ...v) => h('span', { class: 'va-p' }, h('span', { class: 'va-k' }, k), ...v);
    const win = h('b', { tabindex: L.windowTip ? '0' : null }, L.window);
    if (L.windowTip) tooltip(win, L.windowTip);
    const model = h('b', { tabindex: L.change ? null : '0' }, L.model);
    if (!L.change) tooltip(model, 'This page always counts this way');
    let change = null;
    if (L.change) { change = h('button', { type: 'button', class: 'va-ch', 'aria-label': 'Change the attribution model' }, 'Change'); change.addEventListener('click', openPicker); }
    swap(S.attrEl, h('p', { class: 'v7-attr', role: 'note', 'aria-label': 'How the sales on this page are counted' },
      part('Attribution', L.logo ? svgNode(sourceLogo(L.logo, 14)) : null, model),
      part('Window', win),
      part('Data', h('b', null, L.source.name)),
      change));
    S.attrEl.hidden = false;
  }).catch(() => {});
}
/** frame(route, { line, tab, controls, attr }): clears the page and returns { body, setHead }. attr: the page module's
    attrLine (false: no credited numbers; an object: a fixed model), for the v7 attribution line. */
export function frame(route, { line, tab, controls = [], attr = null } = {}) {
  S.route = route;
  S.ctlIds = controls;
  S.attrCfg = attr;
  S.head = {};
  import('./modes.js').then(M => { S.modeNow = () => M.modeFor((S.session || {}).brand); drawTop(); }).catch(() => {});
  drawRail(); drawTabbar(); drawTop(); drawViewing(); drawStrip(); drawAttr();
  swap(S.body);
  const head = h('div', { class: 'phead-in' });
  swap(S.headEl, head);
  const lineTabs = line && line.tabs && line.tabs.length > 1 ? tabRow(route, line, tab) : null;
  const setHead = (opts = {}) => {
    const { title, sub, area, actions, asOf, sources, ownPeriod, ownModel, tabs: pageTabs, hideTitle, phoneAction, checking } = opts;
    Object.assign(S.head, { checking: checking != null ? checking : S.head.checking, asOf: asOf != null ? asOf : S.head.asOf, sources: sources || S.head.sources, ownPeriod: ownPeriod || S.head.ownPeriod, ownModel: ownModel != null ? ownModel : S.head.ownModel, actions: actions !== undefined ? actions : S.head.actions, phoneAction: phoneAction !== undefined ? phoneAction : S.head.phoneAction });
    if (title != null) { S.title = title; document.title = title + ' · ' + APP_NAME; }
    const t = title != null ? title : S.title;
    const tabsNode = pageTabs || lineTabs;
    swap(head, hideTitle && !tabsNode && !sub ? null : h('div', { class: 'phead-r' },
      h('div', { class: 'phead-t' }, area ? h('span', { class: 'phead-area' }, area) : null, hideTitle ? h('h1', { class: 'sr' }, t) : h('h1', { class: 'phead-title' }, t), sub ? h('p', { class: 'muted' }, sub) : null)), tabsNode || null);
    if (hideTitle && !tabsNode && !sub) swap(head, h('h1', { class: 'sr' }, t));
    drawTop(); drawViewing(); drawAttr();
  };
  return { body: S.body, setHead };
}

/* The line's tabs as links: the address is the state, so a tab can be shared and Back works. */
function tabRow(route, line, tab) {
  const r = { view: route.view, brand: route.brand };
  return h('nav', { class: 'tabs ptabs', 'aria-label': line.label },
    line.tabs.map(x => h('a', { href: lineHref(r, line, x.id), class: 'ptab', 'aria-current': tab && x.id === tab.id ? 'page' : null },
      x.logo ? svgNode(sourceLogo(x.logo, 16)) : null, h('span', null, x.label))));
}

/** phoneMock({ items, active, controls, title, body }): a static phone frame, for the design sheet. */
export function phoneMock({ items = [], active, controls = [], title = 'Store', body } = {}) {
  return h('div', { class: 'phone', role: 'img', 'aria-label': 'Phone layout preview' },
    h('div', { class: 'phone-top' }, h('span', { class: 'rail-logo', style: { width: '28px', height: '28px', margin: 0, borderRadius: '9px' } }, svgNode(LOGO)), h('b', null, title), h('span', { class: 'sp' }), ic('bell')),
    h('div', { class: 'phone-ctl' }, h('div', { class: 'ctlrow phone-ctlrow' }, controls)),
    h('div', { class: 'phone-body' }, body || null),
    h('div', { class: 'tabbar static' }, items.map(l => h('span', { class: 'tb-i' + (l.id === active ? ' on' : '') }, ic(l.icon), h('span', null, l.label)))));
}
export { APP_WORD };
