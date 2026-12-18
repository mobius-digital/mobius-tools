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
import { icon, sourceLogo, TILE_MARK } from './icons.js';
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
import { areasFor, agencyRail, rememberedBrand, rememberedAgency, PHONE_AGENCY_TABS, clientOldLinks } from './menu.js';
import { dateMenuButton, compareSwitch, moreMenu, menuItem, brandMers, merCell, stripHead, STRIP_FORMULA } from './topbar7.js';
import { hasNew } from './whatsnew.js';
/* window.js is read in the same task as the bar is drawn (it only needs data.js and fmt.js, already here): an
   awaited import left the date button out of the bar for a frame on every redraw, the flicker Cole saw (Dec 7) */
import * as Win from './window.js';

const S = { el: null, session: null, menuFor: null, onNavigate: null, onSignOut: null, route: null, ctlIds: [], head: {} };
const PLATFORMS = ['meta', 'google', 'tiktok', 'amazon'];
const PHONE_TABS = ['home', 'ads', 'creative', 'store'];
const platformOf = r => (r && r.line === 'ads' && PLATFORMS.includes(r.tab) ? r.tab : null);
const LOGO = TILE_MARK;   // the L and its dot on the ember tile (icons.js)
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
/* the brand lines in their groups: the old look's one ungrouped group, the new look's Numbers and Work (Menu v2) */
const areaGroups = (r, ss) => {
  if (!S.menuFor) return [];
  const a = areasFor(r.view, ss.role, { brand: ss.brand || null, brands: ss.brands || [], last: lastBrand(ss) });
  const slug = a.brand ? a.brand.slug : null;
  return (a.groups || []).map(g => ({ group: g.group, lines: g.lines.map(l => ({ ...l, brandSlug: slug })) }));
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
  S.asBar = h('div', { class: 'as-bar-slot', hidden: true });
  S.headEl = h('div', { class: 'phead' });
  /* until the first page draws: the same skeleton the router shows (kit/states.js skeleton('tile', 6)), so the first
     paint after the loader is the page's shape, not an empty frame */
  S.body = h('div', { class: 'pbody pbody-wait', id: 'content', tabindex: '-1', 'aria-busy': 'true' },
    h('div', { class: 'skel tile', 'aria-label': 'Loading' }, Array.from({ length: 6 }, () => h('div', { class: 'sk-tile' }, h('i', { class: 'sk w40' }), h('i', { class: 'sk h20 w60' }), h('i', { class: 'sk h28' }), h('i', { class: 'sk w50' })))));
  S.body.style.minHeight = waitHeight(140) + 'px';
  /* v7: the attribution line sits between the page head and the page (drawAttr); empty and hidden in the old look */
  S.attrEl = h('div', { class: 'v7-attr-slot', hidden: true });
  S.page = h('main', { class: 'page' }, S.headEl, S.attrEl, S.body);
  S.tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Main' });
  const shell = h('div', { class: 'shell' },
    h('a', { class: 'skip', href: '#content', onClick: e => { e.preventDefault(); S.body.focus(); } }, 'Skip to content'),
    S.rail, h('div', { class: 'main' }, S.asBar, S.top, S.viewing, S.page), S.tabbar);
  swap(el, shell);
  S.shell = shell;
  drawAll();
  /* phone row 2 hides on scroll down and comes back on scroll up */
  let lastY = 0;
  /* a small jitter (iOS bounce, a page growing under the reader) must not flip it: only 8px of travel counts */
  addEventListener('scroll', () => {
    const y = scrollY;
    if (innerWidth >= 768 || y <= 80) { S.top.classList.remove('tucked'); lastY = y; return; }
    if (Math.abs(y - lastY) < 8) return;
    S.top.classList.toggle('tucked', y > lastY); lastY = y;
  }, { passive: true });
  /* keys: D date, A attribution, B brand (never while typing) */
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing() || document.documentElement.classList.contains('doc-open')) return;   // a document covers the bar these keys press
    const k = e.key.toLowerCase();
    const pick = k === 'd' ? '.top-desk .db' : k === 'a' ? (isV7() ? '.top-desk .tb-more' : '.top-desk [aria-label="Attribution"]') : k === 'b' ? '.top-desk .brand-sw' : null;
    const b = pick && S.top.querySelector(pick);
    if (b && b.offsetParent) { e.preventDefault(); b.click(); }
  });
  for (const ev of ['lx:attribution', 'lx:mode', 'lx:range', 'lx:theme']) addEventListener(ev, () => { drawTop(); drawViewing(); if (ev === 'lx:attribution') drawAttr(); });
  return { body: S.body };
}

/** update(session): redraw the menu, the bar and the counts after a session change. */
export function update(session) { if (session) S.session = session; drawAll(); }
function drawAll() { drawRail(); drawTop(); drawTabbar(); drawViewing(); drawAsBar(); }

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
    /* Store MER per brand (team only, never a client or See as client): hidden every time the menu opens, read only
       when "Show Store MER" is pressed (Cole, Dec 7: the strip showed every client's MER on a shared screen) */
    const team = ss.role !== 'client' && !ss.asClient && !!ss.me && brands.length > 1;
    const mer = { on: false, res: null, my: 0 };
    const merBox = team ? h('div', { class: 'bsw-mer' }) : null;
    const merBtn = team ? h('button', { type: 'button', class: 'bsw-mer-t', 'aria-pressed': 'false' }, ic('eye'), h('span', null, 'Show Store MER')) : null;
    const drawMer = () => {
      if (!merBox) return;
      merBtn.setAttribute('aria-pressed', String(mer.on));
      swap(merBtn, ic(mer.on ? 'eye-off' : 'eye'), h('span', null, mer.on ? 'Hide Store MER' : 'Show Store MER'));
      if (!mer.on) return swap(merBox);
      const win = Win.windowFor(cur || null, Win.choice());
      const cap = mer.res ? mer.res.caption : 'Store MER = store sales / all ad spend, for the picked dates (' + [win.label, win.dates !== win.label ? win.dates : null].filter(Boolean).join(', ') + ')';
      swap(merBox, h('p', { class: 'bsw-cap' }, cap), mer.res && mer.res.line ? h('p', { class: 'bsw-cap' }, mer.res.line) : !mer.res ? h('p', { class: 'bsw-cap', role: 'status' }, 'Reading every brand…') : null);
    };
    if (merBtn) merBtn.addEventListener('click', () => {
      mer.on = !mer.on;
      drawMer(); draw();
      if (!mer.on || mer.res) return;
      const my = ++mer.my;
      import('./metrics.js').then(M => brandMers({ brands, brand: cur, W: Win, M, cancelled: () => my !== mer.my || !pop }))
        .then(res => { if (res && my === mer.my) { mer.res = res; drawMer(); draw(); } })
        .catch(() => { if (my === mer.my) { mer.res = { caption: '', byId: {}, line: 'Store MER could not be read for these dates.' }; drawMer(); draw(); } });
    });
    const merOf = b => {
      if (!mer.on) return null;
      if (!mer.res) return h('small', { class: 'bsw-v', 'aria-hidden': 'true' }, '…');
      const c = merCell(mer.res.byId[b.id]);
      return h('small', { class: 'bsw-v num st-' + c.status, title: c.title }, c.text);
    };
    const draw = () => {
      const t = q.value.trim().toLowerCase();
      const rows = [];
      if (ss.role !== 'client' && brands.length > 1 && (!t || 'all brands'.includes(t))) rows.push(h('button', { type: 'button', class: 'bsw-i', role: 'option', 'aria-current': !cur ? 'true' : null, onClick: () => go('all') }, h('span', { class: 'bm' }, svgNode(icon('grid'))), h('b', null, 'All brands'), h('small', null, brands.length + ' brands')));
      brands.filter(b => !t || b.name.toLowerCase().includes(t)).forEach(b => rows.push(h('button', { type: 'button', class: 'bsw-i', role: 'option', 'aria-current': cur && cur.id === b.id ? 'true' : null, onClick: () => go(b.slug) },
        isV7() ? null : h('span', { class: 'bm', 'aria-hidden': 'true' }, initials(b.name)), h('span', { class: 'trunc' }, b.name), b.handsOff ? h('small', null, 'Hands off') : null, merOf(b))));
      swap(list, ...(rows.length ? rows : [h('p', { class: 'muted', style: { padding: '8px 12px' } }, 'No brand matches')]));
    };
    q.addEventListener('input', draw);
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { const f = list.querySelector('.bsw-i'); f && f.click(); } });
    draw();
    drawMer();
    pop = popover(btn, h('div', { class: 'bsw' }, brands.length > 6 ? q : null, merBtn, merBox, list), { label: 'Pick a brand', placement: 'bottom-start', sheetOnPhone: true, onClose: () => { pop = null; mer.my++; btn.setAttribute('aria-expanded', 'false'); } });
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
    isV7() ? (() => { const a = link('Tasks', 'day', hrefOf(r.view, r.brand, 'tasks')); if (['tasks', 'my-day'].includes(r.line)) { a.setAttribute('aria-current', 'page'); a.classList.add('on'); } return a; })() : link('My day', 'day', hrefOf(r.view, r.brand, 'my-day')),
    link('Profile', 'users', hrefOf(r.view, r.brand, 'profile')),
    isV7() ? link('What’s new', 'bolt', '#/whats-new' + (r.brand && r.brand !== 'all' ? '/' + r.brand : ''), hasNew(ss) ? h('i', { class: 'wn-dot', role: 'img', 'aria-label': 'New since your last visit' }) : null) : null,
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
  const dot = isV7() && hasNew(S.session);
  /* Tasks has no rail line (Work > Tasks lives in this menu), so on Tasks this button is the rail's active place */
  const here = isV7() && ['tasks', 'my-day'].includes(parse(S.route).line);
  const b = h('button', { type: 'button', class: 'me-btn' + (here ? ' on' : ''), 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Profile, theme and sign out' + (here ? ', Tasks is open' : '') + (dot ? ', something new in What’s new' : '') }, isV7() ? ic('users') : initials(me.name), dot ? h('i', { class: 'wn-dot', 'aria-hidden': 'true' }) : null);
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
  if (isV7()) return drawRail7();
  const ss = S.session || {};
  const r = parse(S.route);
  const areas = areaLines(r, ss), agency = agencyLines(r, ss);
  const ag = agency.length ? agencyRail(r.view, ss.role, { brand: ss.brand || null, last: rememberedAgency() }) : null;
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
/* ---------- the new look's rail: Menu v2 (Cole, Dec 9 2026, after the Hiro walk) ----------
   Open (the default): a 240px rail with readable labels in labeled groups, Numbers and Work, then Agency. A line with
   tabs has an arrow button that drops its tabs open in place (one open at a time; the line on screen opens itself).
   Folded: the 72px icon rail. Hovering or focusing an icon shows a flyout card growing from it: the line's name in small
   caps and its tabs as links (a line with no tabs keeps its name tip). The fold button sits at the top beside the logo;
   the choice is kept per person (data.js setting 'rail': 'open' | 'icons'), and a screen under 1100px wide starts folded
   until the person picks. One DOM for both: the same .rail-sub is the inline list when open and the flyout when folded.
   Keyboard: the arrow buttons carry aria-expanded; focus on a folded icon opens its flyout so Tab walks into it;
   Escape closes it and puts focus back on the icon. Motion: DESIGN.md 6 (transform and opacity, --d-fast in and 70%
   out, the flyout from scale .95 at its trigger); reduced motion keeps the fades and drops the movement. */
const RAIL_KEY = 'rail';
/** Is the rail open (labels) for this person? A saved pick wins; else open on a screen 1100px wide or more. */
export function railOpenFrom(saved, width) { return saved === 'open' ? true : saved === 'icons' ? false : !(typeof width === 'number' && width < 1100); }
const railOpen = () => { let v = null; try { v = settingNow(RAIL_KEY, null); } catch {} return railOpenFrom(v, typeof innerWidth === 'number' ? innerWidth : 1440); };
function applyRail(open) {
  try { document.documentElement.dataset.rail = open ? 'open' : 'icons'; } catch {}
}
function foldRail(e) {
  const open = !railOpen();
  try { saveSetting(RAIL_KEY, open ? 'open' : 'icons'); } catch {}
  const main = S.shell && S.shell.querySelector('.main');
  const x0 = main ? main.getBoundingClientRect().left : 0;
  applyRail(open);
  drawRail7();
  /* the page slides over to its new place (one transform, FLIP) instead of jumping; reduced motion: it just moves */
  if (main && main.animate && !motionReduced() && !(e && e.detail === 0)) {
    const dx = x0 - main.getBoundingClientRect().left;
    if (Math.abs(dx) > 1) main.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22,.9,.26,1)' });
  }
  /* from the keyboard (a click with no pointer): focus stays on the button in its new place */
  const b = S.rail.querySelector('.rail-fold'); if (b && e && e.detail === 0) b.focus();
}
const motionReduced = () => { try { return document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
let SUB_ID = 0;
/** One line in the new rail: the link, its arrow (open rail) and its tabs (inline list or flyout). */
function railItem7(r, l, { open, current }) {
  const on = l.id === r.line || (l.id === 'tasks' && r.line === 'my-day');
  const tabs = l.tabs && l.tabs.length > 1 ? l.tabs : null;
  const first = tabs ? tabs[0].id : '';
  const folded = !railOpen();
  const link = h('a', { class: 'rail-l' + (on ? ' on' : '') + (l.id === 'sale-day' ? ' rail-sale' : ''), href: lineHref(r, l, first), 'aria-current': on && !tabs ? 'page' : null,
    /* folded, an icon with pages opens a flyout: say so (aria-expanded follows the card) */
    'aria-haspopup': tabs && folded ? 'true' : null, 'aria-expanded': tabs && folded ? 'false' : null,
    dataset: { line: l.id } }, ic(l.icon || 'grid'), h('span', { class: 'rail-t' }, l.label));
  /* folded, a line with no pages shows its name in the shared tooltip (body level, so the scrolling list never clips it) */
  if (!tabs) tooltip(link, () => (railOpen() ? null : l.label));
  const item = h('div', { class: 'rail-item' + (on ? ' on' : ''), dataset: { line: l.id } }, h('div', { class: 'rail-row' + (on ? ' on' : '') }, link));
  if (!tabs) return item;
  const id = 'rail-sub-' + (++SUB_ID);
  const sub = h('div', { class: 'rail-sub', id, role: 'group', 'aria-label': l.label },
    h('div', { class: 'rail-sub-in' },
      h('b', { class: 'rail-fly-h', 'aria-hidden': 'true' }, l.label),
      tabs.map((x, i) => {
        const cur = on && x.id === r.tab;
        return h('a', { class: 'rail-s' + (cur ? ' on' : ''), href: lineHref(r, l, x.id), 'aria-current': cur ? 'page' : null, style: { '--i': String(i) } },
          x.logo ? svgNode(sourceLogo(x.logo, 14)) : null, h('span', null, x.label));
      })));
  const chev = h('button', { type: 'button', class: 'rail-chev', 'aria-expanded': String(!!open), 'aria-controls': id, 'aria-label': (open ? 'Hide ' : 'Show ') + l.label + ' pages' }, ic('chevron-right'));
  chev.addEventListener('click', () => {
    const now = chev.getAttribute('aria-expanded') !== 'true';
    S.railAcc = now ? l.id : null;
    for (const it of S.rail.querySelectorAll('.rail-item.has-sub')) setAcc(it, it === item && now);
  });
  item.classList.add('has-sub');
  item.firstChild.append(chev);
  item.append(sub);
  setAcc(item, !!open);
  flyout(item, link, sub);
  return item;
}
/* open or close one line's tabs in the open rail (aria-expanded, inert when closed so a hidden link is never a stop) */
function setAcc(item, open) {
  const chev = item.querySelector('.rail-chev'), sub = item.querySelector('.rail-sub');
  if (!chev || !sub) return;
  item.classList.toggle('open', open);
  chev.setAttribute('aria-expanded', String(open));
  const name = (item.querySelector('.rail-t') || {}).textContent || '';
  chev.setAttribute('aria-label', (open ? 'Hide ' : 'Show ') + name + ' pages');
  if (railOpen()) { if (open) sub.removeAttribute('inert'); else sub.setAttribute('inert', ''); }
  else if (!item.classList.contains('fly')) sub.setAttribute('inert', '');
}
/* the folded rail's flyout: hover (after a short wait, at once while another is open) or focus opens it, leaving closes
   it after a beat, Escape closes it and puts focus back on the icon */
let FLY_OPEN = null, FLY_WARM = 0;
function flyout(item, link, sub) {
  let tOpen = 0, tClose = 0;
  const show = (instant) => {
    if (railOpen()) return;
    clearTimeout(tClose);
    if (FLY_OPEN && FLY_OPEN !== item) hide(FLY_OPEN);
    const top = link.getBoundingClientRect().top;
    const room = (typeof innerHeight === 'number' ? innerHeight : 800) - 16;
    sub.style.top = Math.max(8, Math.min(top - 6, room - Math.max(sub.offsetHeight || 0, 120))) + 'px';
    sub.style.left = Math.round(S.rail.getBoundingClientRect().right + 8) + 'px';
    item.classList.toggle('fly-instant', !!instant);
    item.classList.add('fly');
    link.setAttribute('aria-expanded', 'true');
    sub.removeAttribute('inert');
    FLY_OPEN = item;
  };
  const hide = it => {
    const sb = it.querySelector('.rail-sub');
    it.classList.remove('fly');
    const ln = it.querySelector('.rail-l[aria-haspopup]'); if (ln) ln.setAttribute('aria-expanded', 'false');
    if (!railOpen() && sb) sb.setAttribute('inert', '');
    if (FLY_OPEN === it) { FLY_OPEN = null; FLY_WARM = Date.now(); }
  };
  item._hideFly = () => hide(item);
  const hover = typeof matchMedia === 'function' ? matchMedia('(hover: hover)').matches : true;
  if (hover) {
    item.addEventListener('pointerenter', () => { clearTimeout(tClose); clearTimeout(tOpen); const warm = FLY_OPEN || Date.now() - FLY_WARM < 300; if (warm) show(true); else tOpen = setTimeout(() => show(false), 80); });
    item.addEventListener('pointerleave', () => { clearTimeout(tOpen); tClose = setTimeout(() => hide(item), 140); });
  }
  item.addEventListener('focusin', () => { if (!item.classList.contains('fly') && !item.classList.contains('fly-hold')) show(true); });
  item.addEventListener('focusout', e => { if (!item.contains(e.relatedTarget)) hide(item); });
  item.addEventListener('keydown', e => { if (e.key === 'Escape' && item.classList.contains('fly')) { e.stopPropagation(); hide(item); item.classList.add('fly-hold'); link.focus(); link.addEventListener('blur', () => item.classList.remove('fly-hold'), { once: true }); } });
  sub.addEventListener('click', e => { if (e.target.closest('a')) hide(item); });
}
function railGroup7(name, lines, r, opts = {}) {
  return h('section', { class: 'rail-grp' + (opts.cls ? ' ' + opts.cls : ''), 'aria-label': name || null },
    /* the section carries the name for screen readers; the small caps word is for the eye (no heading before the page's h1) */
    name ? h('div', { class: 'rail-gh', 'aria-hidden': 'true' }, name) : null,
    h('div', { class: 'rail-nav' }, lines));
}
function foldButton(open) {
  const b = h('button', { type: 'button', class: 'rail-fold', 'aria-controls': 'rail', 'aria-expanded': String(open), 'aria-label': open ? 'Fold the menu to icons' : 'Open the menu with labels' }, ic('sidebar'));
  tooltip(b, open ? 'Fold the menu to icons' : 'Open the menu');
  b.addEventListener('click', foldRail);
  return b;
}
function drawRail7() {
  const ss = S.session || {};
  const r = parse(S.route);
  const open = railOpen();
  applyRail(open);
  S.rail.id = 'rail';
  S.rail.classList.add('rail7');
  if (FLY_OPEN && FLY_OPEN._hideFly) FLY_OPEN._hideFly();
  FLY_OPEN = null;
  /* the line on screen opens its tabs; moving to another line closes the last one with motion (drawn as it was, then
     switched a frame later) */
  const before = S.railAcc;
  if (S.railLine !== r.line) { S.railLine = r.line; S.railAcc = r.line; }
  const target = S.railAcc;
  const accNow = before !== undefined && before !== target ? before : target;
  const make = l => railItem7(r, l, { open: accNow === l.id });
  const agency = agencyLines(r, ss);
  const ag = agency.length ? agencyRail(r.view, ss.role, { brand: ss.brand || null, last: rememberedAgency() }) : null;
  const top = h('div', { class: 'rail-top' },
    h('a', { class: 'rail-logo', href: ag && ag.mode === 'lines' ? hrefOf('agency', 'all', 'all-brands') : hrefOf('brand', r.brand, 'home'), 'aria-label': APP_NAME + ' home' }, svgNode(LOGO)),
    h('span', { class: 'rail-name', 'aria-hidden': 'true' }, APP_NAME),
    foldButton(open));
  let groups;
  if (ag && ag.mode === 'lines') {
    groups = [railGroup7('Agency', ag.lines.map(make), r), railGroup7(null, [brandDoor(r, ss)].filter(Boolean), r, { cls: 'rail-back' })];
  } else {
    groups = areaGroups(r, ss).map(g => railGroup7(g.group, g.lines.map(make), r));
    if (ag) groups.push(railGroup7('Agency', [agencyLink(ag)], r, { cls: 'rail-ag' }));
  }
  swap(S.rail, top, h('div', { class: 'rail-list' }, groups),
    h('div', { class: 'rail-foot' }, noteButton(), modeButton(), bellButton(), meButton()));
  /* the line on screen stays in view when the list scrolls (a short screen, an open area above it) */
  const list = S.rail.querySelector('.rail-list'), cur = S.rail.querySelector('.rail-item.on');
  if (list && cur && list.scrollHeight > list.clientHeight) requestAnimationFrame(() => {
    const a = cur.offsetTop - list.offsetTop, b = a + cur.offsetHeight;
    if (a < list.scrollTop || b > list.scrollTop + list.clientHeight) list.scrollTop = Math.max(0, a - 48);
  });
  if (accNow !== target) {
    /* two frames so the old state paints first; a timer too, since a background tab gets no frames */
    let done = false;
    const go = () => { if (done) return; done = true; for (const it of S.rail.querySelectorAll('.rail-item.has-sub')) setAcc(it, it.dataset.line === target); };
    requestAnimationFrame(() => requestAnimationFrame(go));
    setTimeout(go, 120);
  }
}

/* Back to a brand from the agency view: the brand the brand lines point at when there are any, else the brand of
   the last brand page opened, else the first brand. */
function brandDoor(r, ss) {
  const b = doorBrand(ss);
  if (!b) return null;
  const a = h('a', { class: 'rail-l rail-door', href: hrefOf('brand', b.slug, 'home'), dataset: { line: 'brand' } },
    (isV7() ? ic('back') : h('span', { class: 'bm', 'aria-hidden': 'true' }, initials(b.name))), h('span', null, isV7() ? b.name : 'Brand'));
  tooltip(a, 'Back to ' + b.name);
  return a;
}
/* the brand the agency view goes back to: the one opened last (kept across reloads), else the first */
const doorBrand = ss => areasFor('agency', ss.role, { brands: ss.brands || [], last: lastBrand(ss) }).brand;

/* The agency lines sit behind ONE labeled rail link in a brand view: it opens All brands as a normal page in the
   main area (a popover there read as a stray side panel). The agency view lists every agency line in the rail. */
function agencyLink(ag) {
  const a = h('a', { class: 'rail-l', href: ag.href, dataset: { line: 'agency' } }, ic('grid'), h('span', null, ag.label));
  if (isV7()) tooltip(a, () => (railOpen() ? null : ag.label));
  return a;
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
  /* Cole, Dec 7: "an orange circle". The word Ask sits beside the ring on a desk (v7-system.css hides it on a phone) */
  const b = h('button', { type: 'button', class: 'rbtn ask-btn', 'aria-label': 'Ask ' + AI_NAME + ' about this page' }, ic('ai'), isV7() ? h('span', { class: 'ask-x', 'aria-hidden': 'true' }, 'Ask') : null);
  tooltip(b, 'Ask ' + AI_NAME + ' a question about this page (Ctrl K)');
  b.addEventListener('click', () => { try { window.dispatchEvent(new CustomEvent('lx:ask', { detail: {} })); } catch {} });
  return b;
}

/* every as-of time in the top bar is the brand's own clock (the hero prints the brand's time too), never the browser's */
const zoneOf = () => ((S.session || {}).brand && (S.session || {}).brand.tz) || 'America/Chicago';
function zoneTime(ms, o = {}) {
  try { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: o.tz || zoneOf(), ...(o.day ? { weekday: 'short' } : {}) }); }
  catch { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
}
/* The Store MER words live with the v7 top bar parts (topbar7.js); kept here for older callers. */
export { stripHead, STRIP_FORMULA };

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
/* The v7 Store scope chip is gone (Cole 12-07): which sales count in MER is the BRAND's setting ("Sales channels that
   count in MER", Brand settings > Goals and ad rules), so every person sees the same Store MER. */
/** The one Refresh (v7, Cole Dec 1): forgets every saved copy and redraws the page and any open pop-up from fresh
    reads. Cole, Dec 7: "an icon with a green dot, he cannot tell it is refresh". Now a plain refresh arrow, and the
    words say it: "Refresh data (updated 9:42 AM)" on hover and to a screen reader. No green dot; a small amber dot
    only when a source the page reads is behind, said in the hover too. */
export function refreshWords(upd, behind) { return 'Refresh data (updated ' + upd + ')' + (behind ? '. Some data is behind' : ''); }
function refreshButton(compact) {
  const head = S.head || {};
  const list = (head.sources || []).filter(x => x && x.id);
  const behind = list.some(x => x.state && x.state !== 'ok');
  /* one steady time (audit 12-06): when the app last read fresh, set when it opens and on every press */
  if (!S.readAt) S.readAt = Date.now();
  const upd = zoneTime(new Date(S.readAt).toISOString());
  const b = h('button', { type: 'button', class: 'v7-refresh' + (compact ? ' compact' : ''), 'aria-label': refreshWords(upd, behind) },
    behind ? h('span', { class: 'v7-dot behind', 'aria-hidden': 'true' }) : null, ic('refresh'),
    compact ? null : h('span', { class: 'v7-upd' }, h('em', null, 'Refreshed '), upd));
  /* read at hover time: sources land after the bar is drawn, and an unchanged bar is not redrawn */
  tooltip(b, () => [h('b', null, refreshWords(upd, behind)), ...((S.head || {}).sources || []).filter(x => x && x.id).map(x => h('span', null, `${x.name || x.id}: ${x.asOf ? zoneTime(x.asOf) : 'not read yet'}${x.state && x.state !== 'ok' ? ' (' + String(x.state).replace('_', ' ') + ')' : ''}`))]);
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
  if (isV7()) return drawTop7();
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
/* ---------- v7: one thin row (Cole, Dec 7) ----------
   Desk: brand, the date button, the Compare switch, then Data only / Suggestions, Refresh with its dot, Ask, the page's own actions and ⋯.
   Phone: row 1 brand, Refresh, Ask, bell, you, ⋯; row 2 the date button and the Compare switch. Attribution lives
   in ⋯ (Ad sales credit) on both. Every control is a .tb-c pill (v7-system.css .tb7). */
/* Cole, Dec 7: "it loads in, loads out, loads in, loads out". The bar was rebuilt on every setHead (a page calls it
   as each read lands) and the date button came back only after an awaited import, so it left the bar for a frame,
   five or six times a load. Now the bar is drawn in one go (window.js imported above), and a redraw with nothing new
   to show is skipped; new page actions only swap the actions slot. */
let TOP_KEY = '', TOP_ACT = null;
/** The inputs the v7 bar shows, as one string (tests/topbar-v7.mjs): same key = the same bar, no redraw. */
export function topKey({ route = '', ctlIds = [], choice = {}, mode = '', client = false, brand = '', head = {}, theme = '', readAt = 0, look = '' } = {}) {
  const src = (head.sources || []).filter(x => x && x.id);
  const behind = src.some(x => x.state && x.state !== 'ok');
  return JSON.stringify([route, ctlIds, choice, mode, client, brand, head.ownPeriod ? head.ownPeriod.label || '' : '', !!head.ownModel, behind, theme, readAt, look,
    head.phoneAction ? 1 : 0]);
}
function drawTop7() {
  const r = parse(S.route);
  const ss = S.session || {};
  const client = ss.role === 'client';
  const key = topKey({ route: S.route ? JSON.stringify(S.route) : '', ctlIds: S.ctlIds || [], choice: Win.choice(), mode: (() => { try { return S.modeNow ? S.modeNow() : ''; } catch { return ''; } })(),
    client, brand: [ss.brand ? ss.brand.id : '', (ss.brands || []).length, ss.asClient ? 1 : 0, ss.preview ? 1 : 0, ss.me ? ss.me.email || ss.me.name || 1 : 0, ss.role || '', ss.counts ? ss.counts.bell : ''].join(':'), head: S.head || {}, theme: themeNow(), readAt: S.readAt || 0, look: isV7() ? 'v7' : 'v6' });
  if (key === TOP_KEY && S.top.firstChild && S.slot) {
    /* same bar: only the page's own actions may be new nodes (Home hands a fresh Edit button on every draw) */
    if ((S.head.actions || null) !== TOP_ACT) { TOP_ACT = S.head.actions || null; swap(S.slot, TOP_ACT); }
    if (S.head.phoneAction && S.phoneAct !== S.head.phoneAction) drawTop7Phone();
    return;
  }
  TOP_KEY = key; TOP_ACT = S.head.actions || null;
  S.top.classList.add('tb7');
  S.ctlRow = h('div', { class: 'ctlrow', role: 'group', 'aria-label': 'Dates' });
  S.phoneCtl = h('div', { class: 'pchip-row tb7-row2', role: 'group', 'aria-label': 'Dates', hidden: true });
  S.slot = h('div', { class: 'top-slot' }, S.head.actions || null);
  /* the page's own actions (Home's Edit) sit just right of the gap: they land after the page's reads, and here they
     take room from the gap instead of pushing Data only, Refresh and Ask to the left */
  const desk = h('div', { class: 'top-desk' }, brandButton(), crumb(r), S.ctlRow, h('span', { class: 'sp' }),
    S.slot, r.top || client ? null : modeSwitch(), refreshButton(true), askButton(), moreButton(false));
  /* before the first page frame the bar keeps its height but shows nothing (v7-system.css .tb-wait): the page's
     controls are not known yet, and a bar drawn without them would paint once short, then again */
  S.top.classList.toggle('tb-wait', !S.route);
  S.phoneRow = h('div', { class: 'top-phone' });
  drawTop7Phone();
  /* the date controls go in before the bar is swapped in: one paint, final shape */
  drawControls7(S.ctlIds || [], S.ctlRow, S.phoneCtl);
  swap(S.top, desk, S.phoneRow, S.phoneCtl);
  snapPills(S.top);
}
/** Menu v2: where you are, in the top bar: Area > Tab (Ads > Meta). The area opens its first tab. Lines with no tabs
    show no crumb (the page title already names them). Pure on the line and tab (tests/menu-v2.mjs). */
export function crumbParts(line, tab) {
  if (!line || !Array.isArray(line.tabs) || line.tabs.length < 2) return null;
  const t = (tab && line.tabs.find(x => x.id === tab.id)) || null;
  return { area: line.label, first: line.tabs[0].id, tab: t ? t.label : null };
}
function crumb(r) {
  const c = crumbParts(S.line, S.tab);
  if (!c || r.top) return null;
  const l = { ...S.line, brandSlug: r.brand };
  return h('nav', { class: 'v7-crumb', 'aria-label': 'Breadcrumb' }, h('ol', null,
    h('li', null, h('a', { href: lineHref(r, l, c.first) }, c.area)),
    c.tab ? h('li', null, ic('chevron-right', 'v7-crumb-sep'), h('span', { 'aria-current': 'page' }, c.tab)) : null));
}
/* Each pill's width rounded up to a whole pixel (a min-width), so the pills after it start on a whole pixel and no edge
   or word sits between two pixels (the soft look at 1280 and on Windows scaling). Again once the fonts have loaded. */
const PILLS = '.tb-c, .brand-sw, .v7-refresh, .v7-chip, .rbtn, .me-btn, .tseg, .top-slot > button';
export function snapPills(root) {
  if (!root || typeof requestAnimationFrame !== 'function') return;
  const run = () => {
    for (const el of root.querySelectorAll(PILLS)) {
      if (!el.offsetParent) continue;
      el.style.minWidth = '';
      if (parseFloat(getComputedStyle(el).flexGrow) > 0) continue;   // a pill that fills the row (the phone brand) takes the rest
      const w = el.getBoundingClientRect().width;
      if (w && Math.abs(w - Math.round(w)) > 0.01) el.style.minWidth = Math.ceil(w) + 'px';
    }
  };
  requestAnimationFrame(run);
  try { if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => requestAnimationFrame(run)); } catch {}
}
function drawTop7Phone() {
  S.phoneAct = S.head.phoneAction || null;
  swap(S.phoneRow, brandButton(), h('span', { class: 'sp' }), S.phoneAct, refreshButton(true), askButton(), bellButton(), meButton(), moreButton(true));
  snapPills(S.phoneRow);
}
function drawControls7(ids, row, prow) {
  const build = () => {
    const nodes = [];
    const own = S.head.ownPeriod;
    if (own && (ids.includes('range') || own.label)) {
      document.documentElement.dataset.pageWin = own.label;
      const p = h('span', { class: 'tb-c locked', tabindex: '0' }, ic('lock'), h('span', null, own.label));
      tooltip(p, own.reason || 'This page shows its own period');
      nodes.push(p);
    } else if (ids.includes('range') || ids.includes('compare')) {
      const brand = (S.session || {}).brand || null;
      if (ids.includes('range')) {
        const win = Win.windowFor(brand, Win.choice());
        document.documentElement.dataset.pageWin = [win.label, win.dates].filter(Boolean).join('|');
        nodes.push(dateMenuButton({ W: Win, brand, compare: ids.includes('compare') }));
      }
      if (ids.includes('compare')) nodes.push(compareSwitch({ W: Win, brand }));
    }
    return nodes;
  };
  delete document.documentElement.dataset.pageWin;
  try {
    const d = build(), p = build();
    swap(row, ...d); swap(prow, ...p);
    prow.hidden = !p.length;
  } catch (e) { /* the clock is not there yet: no controls rather than a broken bar */ }
}
/** ⋯: Ad sales credit (the attribution setting), Show the tour again, Old look. On a phone it also holds Data only /
    Suggestions and each source's read time (the hover the desk has). */
function moreButton(phone) {
  const b = h('button', { type: 'button', class: 'tb-c tb-ic tb-more', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'More: ad sales credit, the tour and the old look' }, ic('more'));
  tooltip(b, 'Ad sales credit, the tour, the old look');
  b.addEventListener('click', () => openMore(b, phone));
  return b;
}
async function openMore(b, phone) {
  if (S.morePop) { S.morePop.close(true); return; }
  const ss = S.session || {};
  const Src = await import('./sources.js');
  S.morePop = moreMenu(b, { Src, platform: platformOf(S.route), brand: ss.brand || null, ownModel: !!S.head.ownModel, client: ss.role === 'client',
    /* a narrow desk (768 to 1000) has no room for Data only / Suggestions in the bar: ⋯ carries them, as on a phone */
    phoneParts: phone || matchMedia('(max-width: 1000px)').matches ? await phoneMoreParts() : [],
    onTour: () => import('./tour.js').then(m => m.startTour()).catch(() => {}), onOldLook: () => setLook('v6'), onClose: () => { S.morePop = null; } });
}
async function phoneMoreParts() {
  const ss = S.session || {};
  const r = parse(S.route);
  const ids = S.ctlIds || [];
  const parts = [];
  const close = () => S.morePop && S.morePop.close(false);
  /* a client (and See as client) is always Data only (modes.js): no switch that does nothing */
  if (!r.top && ss.role !== 'client' && !ss.asClient) {
    const M = await import('./modes.js');
    const cur = M.modeFor(ss.brand || null) === 'data' ? 'data' : 'rules';
    parts.push(h('div', { class: 'tbm-h' }, 'Show'),
      menuItem('Data only', null, { radio: true, checked: cur === 'data', onPick: () => { close(); M.setMode('data'); } }),
      menuItem('Suggestions', 'Below the numbers, on the pages that have them', { radio: true, checked: cur !== 'data', onPick: () => { close(); M.setMode('rules'); } }),
      h('div', { class: 'tbm-sep', role: 'separator' }));
  }
  const src = (S.head.sources || []).filter(x => x && x.id);
  if (src.length) parts.push(h('div', { class: 'tbm-h' }, 'Data as of'), h('div', { class: 'tbm-src' }, src.map(x => h('div', null, svgNode(sourceLogo(x.id, 14)), h('span', null, x.name || x.id), h('small', null, x.asOf ? zoneTime(x.asOf) : 'not read yet')))), h('div', { class: 'tbm-sep', role: 'separator' }));
  return parts;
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
/* the brand lines under their group names (Numbers, Work), as rows of the More sheet */
function groupedRows(r, ss, keep, row) {
  return areaGroups(r, ss).flatMap(g => { const ls = g.lines.filter(keep); return ls.length ? [g.group ? h('div', { class: 'grp' }, g.group) : null, ...ls.map(l => row(l))] : []; });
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
      /* the new look: Tasks sits once, in the brand's Work group below */
      isV7() ? null : row({ id: 'my-day', label: 'My day', icon: 'day' }, hrefOf('agency', 'all', 'my-day')),
      b ? h('div', { class: 'grp' }, b.name) : null,
      b ? h('a', { class: 'more-door', href: hrefOf('brand', b.slug, 'home'), onClick: () => sh && sh.close() }, isV7() ? ic('back') : h('span', { class: 'bm', 'aria-hidden': 'true' }, initials(b.name)), h('span', null, 'Back to ' + b.name), ic('chevron-right', 'chev')) : null,
      ...(isV7() ? groupedRows(r, ss, l => l.id !== 'home' && l.id !== 'sale-day', row) : areas.filter(l => l.id !== 'home').map(l => row(l))),
      pv.length ? h('div', { class: 'grp' }, 'Preview') : null, ...pv.map(l => row(l, '#/' + l.id + (b ? '/' + b.slug : ''))),
      h('div', { class: 'grp' }, 'Account'),
      row({ id: 'settings', label: 'Brand settings', icon: 'gear' }, hrefOf('brand', b ? b.slug : 'all', 'settings')),
      row({ id: 'agency-settings', label: 'Agency settings', icon: 'plug' }, hrefOf('agency', 'all', 'settings')));
  } else {
    const keep = l => !PHONE_TABS.includes(l.id) && l.id !== 'sale-day';
    const areas = areaLines(r, ss).filter(keep);
    /* the new look: the brand lines under their group names (Numbers, Work), Tasks among them */
    const grouped = isV7() ? groupedRows(r, ss, keep, row) : null;
    list = h('div', { class: 'more-list' }, canNote(ss) ? h('button', { type: 'button', class: 'more-note', onClick: () => { sh && sh.close(); openNote(); } }, ic('edit'), h('span', null, 'Send a note about this page'), ic('chevron-right', 'chev')) : null,
      grouped || areas.map(l => row(l)),
      grouped ? null : row({ id: 'my-day', label: 'My day', icon: 'day' }, hrefOf(r.view, r.brand, 'my-day')),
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
  if (isV7()) { const m = [...S.top.querySelectorAll('.tb-more')].find(x => x.offsetParent); if (m) { m.focus(); m.click(); } return; }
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
/** frame(route, { line, tab, controls, attr }): a new page frame; returns { body, setHead, staged, commit, placeholder }.
    attr: the page module's attrLine (false: no credited numbers; an object: a fixed model), for the v7 attribution line.
    Cole, Dec 7: "load in, load out, load in, load out". The page on screen is never emptied to make room for the next
    one. The new page draws into its own body, laid out off to the side (fixed, hidden, the same width), while the old
    head and page stay. commit() swaps head and body in one step; placeholder(px) puts the new head and a skeleton the
    size of the new page in place when the new page is slow, and commit() then swaps the skeleton for the page. */
const HEIGHTS = new Map();   // the last drawn height of each page (route), so its skeleton opens at its own size
let STAGED = null;           // the body a page is drawing into off screen, not committed yet
let FID = 0;                 // the newest frame: an older page's late setHead never writes the new page's head state
/* a new page body laid out at the page's width (charts measure it) but out of the flow and unseen */
function stage() {
  if (STAGED && STAGED.parentNode) STAGED.remove();
  const r = S.body && S.body.isConnected && S.body.getBoundingClientRect ? S.body.getBoundingClientRect() : null;
  const body = h('div', { class: 'pbody pbody-next', tabindex: '-1', 'aria-hidden': 'true', inert: '' });
  Object.assign(body.style, { position: 'fixed', top: (r ? Math.round(r.top) : 0) + 'px', left: (r ? Math.round(r.left) : 0) + 'px', width: (r && r.width ? Math.round(r.width) : Math.max(320, (S.page && S.page.clientWidth) || 0)) + 'px', visibility: 'hidden', pointerEvents: 'none', zIndex: '-1' });
  S.page.append(body);
  return (STAGED = body);
}
/* a skeleton's height when the page's own is not known: the rest of the screen below the bar */
const waitHeight = top => Math.max(320, Math.round((typeof innerHeight === 'number' ? innerHeight : 800) - top - 24));
/* keep a min-height on a body until it has no skeleton parts left (or 4 s) */
const SKEL_PARTS = '.skel, .l7-skel, [aria-busy="true"]';
function hold(body, minH) {
  body.style.minHeight = minH;
  const done = () => { if (mo) mo.disconnect(); clearTimeout(t); body.style.minHeight = ''; };
  const check = () => { if (!body.querySelector(SKEL_PARTS)) done(); };
  const mo = typeof MutationObserver === 'function' ? new MutationObserver(check) : null;
  if (mo) mo.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-busy'] });
  const t = setTimeout(done, 4000);
  check();
}
/* the staged body takes the place of the page (or the skeleton) on screen, in one step */
function place(body) {
  STAGED = null;
  for (const k of ['position', 'top', 'left', 'width', 'visibility', 'pointerEvents', 'zIndex']) body.style[k] = '';
  body.classList.remove('pbody-next'); body.removeAttribute('aria-hidden'); body.removeAttribute('inert');
  body.id = 'content';
  if (S.body && S.body !== body && S.body.parentNode) S.body.replaceWith(body);
  S.body = body;
}
export function frame(route, { line, tab, controls = [], attr = null, fixedTitle = null } = {}) {
  /* the page leaving: keep its height for its skeleton next time */
  if (S.routeKey && S.body && S.body.isConnected) { const hh = Math.round(S.body.offsetHeight || 0); if (hh > 40) HEIGHTS.set(S.routeKey, hh); }
  const prevKey = S.routeKey;
  S.route = route;
  S.routeKey = route ? JSON.stringify([route.view, route.brand, route.line, route.tab, route.top || '']) : '';
  S.ctlIds = controls;
  /* a new page (not a soft redraw of the same one) starts with the phone bar shown: .tucked only changes on scroll */
  if (S.top && S.routeKey !== prevKey) S.top.classList.remove('tucked');
  S.attrCfg = attr;
  S.line = line || null; S.tab = tab || null;
  S.head = {};
  S.committed = false;
  const fid = ++FID;
  import('./modes.js').then(M => { S.modeNow = () => M.modeFor((S.session || {}).brand); drawTop(); }).catch(() => {});
  /* the rail (and phone tabs) answer the press at once; the bar, the head and the page swap together at commit */
  drawRail(); drawTabbar();
  const r = S.body && S.body.isConnected && S.body.getBoundingClientRect ? S.body.getBoundingClientRect() : null;
  /* nothing drawn yet (the first page after a reload): the skeleton goes up at once, there is no page to keep */
  const F = { blank: !(S.body && S.body.childElementCount) || S.body.classList.contains('pbody-wait'), body: stage(), staged: true };
  const head = h('div', { class: 'phead-in' });
  const key = S.routeKey;
  let skel = null;
  const putHead = () => {
    if (S.headEl.firstChild !== head) swap(S.headEl, head);
    drawTop(); drawViewing(); drawAttr();
  };
  const placeholder = node => {
    if (S.committed || STAGED !== F.body || skel) return;
    putHead();
    /* the boot skeleton is already up (the first page after a reload): it stays, one skeleton, no second one */
    if (S.body && S.body.classList.contains('pbody-wait') && S.body.isConnected) { skel = S.body; return; }
    /* its own last height; else, on the first page after a reload, the boot skeleton's height (no jump between the two) */
    const want = HEIGHTS.get(key) || (F.blank && S.body && S.body.offsetHeight > 40 ? Math.round(S.body.offsetHeight) : waitHeight(r ? r.top : 160));
    skel = h('div', { class: 'pbody pbody-wait', 'aria-busy': 'true' }, node || null);
    skel.style.minHeight = want + 'px';
    if (S.body && S.body.parentNode) S.body.replaceWith(skel); else S.page.insertBefore(skel, F.body);
    S.body = skel;
  };
  /* the first commit swaps head and body; after it (a newer answer drawn off screen, restage()) only the body */
  const commit = () => {
    if (fid !== FID || STAGED !== F.body) return false;
    S.committed = true;
    putHead();
    place(F.body);
    /* after a skeleton: the page keeps the skeleton's height until its own skeleton parts are filled, so it never
       shrinks under the reader and grows back */
    if (skel && skel.style.minHeight) hold(F.body, skel.style.minHeight);
    skel = null;
    return true;
  };
  F.restage = () => (fid === FID ? (F.body = stage()) : F.body);
  const lineTabs = line && line.tabs && line.tabs.length > 1 ? tabRow(route, line, tab) : null;
  const setHead = (opts = {}) => {
    const { title, sub, area, actions, asOf, sources, ownPeriod, ownModel, tabs: pageTabs, hideTitle, phoneAction, checking } = opts;
    if (fid !== FID) return;
    Object.assign(S.head, { checking: checking != null ? checking : S.head.checking, asOf: asOf != null ? asOf : S.head.asOf, sources: sources || S.head.sources, ownPeriod: ownPeriod || S.head.ownPeriod, ownModel: ownModel != null ? ownModel : S.head.ownModel, actions: actions !== undefined ? actions : S.head.actions, phoneAction: phoneAction !== undefined ? phoneAction : S.head.phoneAction });
    /* a tab with a plain title (menu.js TITLES_V7) keeps it over the page's own */
    if (title != null) { S.title = fixedTitle || title; document.title = S.title + ' · ' + APP_NAME; }
    const t = fixedTitle || (title != null ? title : S.title);
    const tabsNode = pageTabs || lineTabs;
    swap(head, hideTitle && !tabsNode && !sub ? null : h('div', { class: 'phead-r' },
      h('div', { class: 'phead-t' }, area ? h('span', { class: 'phead-area' }, area) : null, hideTitle ? h('h1', { class: 'sr' }, t) : h('h1', { class: 'phead-title' }, t), sub ? h('p', { class: 'muted' }, sub) : null)), tabsNode || null);
    if (hideTitle && !tabsNode && !sub) swap(head, h('h1', { class: 'sr' }, t));
    /* before the swap the bar and the attribution line wait for commit: the old page keeps its own until then */
    if (S.headEl.firstChild === head) { drawTop(); drawViewing(); drawAttr(); }
  };
  return Object.assign(F, { setHead, commit, placeholder });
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
