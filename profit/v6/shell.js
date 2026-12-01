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

import { APP_NAME, APP_WORD, LS6, AI_NAME } from './config.js';
import { icon, sourceLogo } from './icons.js';
import { swap, h, ic, svgNode, tooltip, tip as tipApi } from './kit.js';
import { popover, sheet } from './kit/overlay.js';
import { dateButton, compareButton } from './kit/dates.js';
import { attributionPicker } from './kit/table.js';
import { relativeTime } from './fmt.js';
import { numText } from './kit/number.js';
import { THEMES, themePick, themeNow, setTheme, applyTheme, watchSystem } from './theme.js';
import { areasFor } from './menu.js';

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
  if (!S.lastBrand) { try { const m = /^#\/brand\/([^/?]+)/.exec(localStorage.getItem(LS6.last) || ''); if (m) S.lastBrand = decodeURIComponent(m[1]); } catch {} }
  return S.lastBrand || null;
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
  S.sgline = h('div', { class: 'sgline', role: 'status' });
  S.strip = h('div', { class: 'mstrip', hidden: true });
  S.headEl = h('div', { class: 'phead' });
  S.body = h('div', { class: 'pbody', id: 'content', tabindex: '-1' });
  S.page = h('main', { class: 'page' }, S.headEl, S.body);
  S.tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Main' });
  const shell = h('div', { class: 'shell' },
    h('a', { class: 'skip', href: '#content', onClick: e => { e.preventDefault(); S.body.focus(); } }, 'Skip to content'),
    S.rail, h('div', { class: 'main' }, S.top, S.strip, S.viewing, S.sgline, S.page), S.tabbar);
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
  for (const ev of ['lx:attribution', 'lx:mode', 'lx:range', 'lx:theme']) addEventListener(ev, () => { drawTop(); drawViewing(); drawSgLine(); });
  /* a Yes or No in the Suggestions panel: the counts follow (UL-4) */
  import('./pages/ads/suggest.js').then(M => M.onSuggest(() => refreshSg(true))).catch(() => {});
  return { body: S.body };
}

/** update(session): redraw the menu, the bar and the counts after a session change. */
export function update(session) { if (session) S.session = session; drawAll(); }
function drawAll() { drawRail(); drawTop(); drawTabbar(); drawViewing(); drawStrip(); refreshSg(); }

/* ---------- Suggestions waiting (UL-4) ----------
   One count for the brand on screen: what waits for a Yes or No on Meta, whatever the page's mode. It shows on the
   top bar's Suggestions switch, on Ads in the rail and the phone tab bar, and (Suggestions on, a page without its own
   panel) as a line under the bar with one tap to the list. Team and owner who may write; never a client. */
const sgOf = () => { const b = (S.session || {}).brand; const v = S.sg; return v && b && v.brandId === b.id ? v.n : 0; };
const sgHref = () => { const b = (S.session || {}).brand; return b ? hrefOf('brand', b.slug, 'ads', 'meta') + '?sg=side' : null; };
const onSgPage = () => { const r = parse(S.route); return r.line === 'ads' && r.tab === 'meta'; };
let sgTicket = 0;
function refreshSg(force) {
  const b = (S.session || {}).brand;
  if (!b || !b.id) { S.sg = null; return; }
  if (!force && S.sg && S.sg.brandId === b.id && Date.now() - S.sg.at < 60e3) return drawSgBits();
  const my = ++sgTicket;
  import('./pages/ads/suggest.js').then(M => M.sgWaiting(b)).then(r => {
    if (my !== sgTicket) return;
    S.sg = r ? { brandId: b.id, n: r.n, at: Date.now() } : { brandId: b.id, n: 0, at: Date.now() };
    drawSgBits();
  }).catch(() => {});
}
function drawSgBits() {
  const n = sgOf();
  for (const el of [S.rail, S.tabbar]) {
    const a = el && el.querySelector('[data-line="ads"]');
    if (!a) continue;
    let badge = a.querySelector('.sgn');
    if (!n) { if (badge) badge.remove(); continue; }
    if (!badge) { badge = h('span', { class: 'sgn' }); a.append(badge); }
    badge.textContent = String(n);
    badge.setAttribute('aria-label', n + ' suggestions to decide');
  }
  const sw = S.top && S.top.querySelector('.tseg .sg-sw');
  if (sw) { const old = sw.querySelector('.sgn'); if (old) old.remove(); if (n) sw.append(h('span', { class: 'sgn', 'aria-label': n + ' to decide' }, String(n))); }
  drawSgLine();
}
/** Suggestions on, from the top bar switch or the phone sheet: the mode, then the list (UL-4). */
function toSuggestions() {
  const cur = (() => { try { return S.modeNow ? S.modeNow() : 'data'; } catch { return 'data'; } })();
  const to = sgOf() ? sgHref() : null;
  if (onSgPage()) { try { const q = new URLSearchParams(String(location.hash).split('?')[1] || ''); q.set('sg', 'side'); history.replaceState(null, '', String(location.hash).split('?')[0] + '?' + q.toString()); } catch {} }
  return import('./modes.js').then(M => { M.setMode(cur === 'data' ? 'rules' : cur); if (!onSgPage() && to) location.hash = to; }).catch(() => {});
}
function drawSgLine() {
  if (!S.sgline) return;
  const n = sgOf(), mode = S.modeNow ? S.modeNow() : 'data';
  const r = parse(S.route);
  /* Home always carries the count for the team (Cole's first look of the day); other pages only with Suggestions on */
  if (!n || onSgPage() || r.view !== 'brand' || (mode === 'data' && r.line !== 'home')) return swap(S.sgline);
  swap(S.sgline, ic('sparkle'), h('span', null, h('b', null, n + (n === 1 ? ' suggestion' : ' suggestions')), ' to decide on Meta'),
    h('a', { class: 'btn sm primary', href: sgHref() }, 'Open them'));
}

/* ---------- brand switcher ---------- */
function brandButton() {
  const ss = S.session || {};
  const r = parse(S.route);
  const brands = ss.brands || [];
  const cur = ss.brand || null;
  const name = cur ? cur.name : 'All brands';
  const one = ss.role === 'client' && brands.length < 2;
  const btn = h('button', { type: 'button', class: 'brand-sw', 'aria-haspopup': one ? null : 'dialog', 'aria-expanded': 'false', 'aria-label': 'Brand: ' + name, disabled: one || null },
    h('span', { class: 'bm', 'aria-hidden': 'true' }, cur ? initials(cur.name) : svgNode(icon('grid'))), h('b', null, name), one ? null : ic('chevron'));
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
        h('span', { class: 'bm', 'aria-hidden': 'true' }, initials(b.name)), h('span', { class: 'trunc' }, b.name), b.handsOff ? h('small', null, 'Hands off') : null)));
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
    h('div', { class: 'menu-who' }, h('span', { class: 'me-btn', 'aria-hidden': 'true' }, initials(me.name)), h('div', null, h('b', null, me.name || 'Signed in'), h('small', null, ss.role === 'client' ? 'Client' : ss.role === 'owner' ? 'Owner' : 'Team'))),
    h('div', { class: 'menu-h' }, 'Theme'), themeSeg,
    h('div', { class: 'menu-sep' }),
    link('My day', 'day', hrefOf(r.view, r.brand, 'my-day')),
    link('Profile', 'users', hrefOf(r.view, r.brand, 'profile')),
    r.view === 'brand' ? link('Brand settings', 'gear', hrefOf('brand', r.brand, 'settings')) : null,
    ...(previewLines(r, ss).length ? [h('div', { class: 'menu-sep' }), h('div', { class: 'menu-h' }, 'Preview'), ...previewLines(r, ss).map(l => link(l.id === 'design' ? 'Design sheet' : l.label, l.icon, '#/' + l.id + (r.brand && r.brand !== 'all' ? '/' + r.brand : '')))] : []),
    /* the team previews what a client sees (this tab only); the switch back sits in the same place */
    ...(ss.realRole && ss.realRole !== 'client' ? [h('div', { class: 'menu-sep' }), h('button', { type: 'button', class: 'menu-i', onClick: () => {
      pop && pop.close(false);
      try { if (ss.asClient) sessionStorage.removeItem(LS6.asClient); else sessionStorage.setItem(LS6.asClient, '1'); } catch {}
      location.reload();
    } }, ic(ss.asClient ? 'users' : 'lock'), h('span', null, ss.asClient ? 'Back to team view' : 'See as client'))] : []),
    h('div', { class: 'menu-sep' }),
    h('button', { type: 'button', class: 'menu-i', onClick: () => { pop && pop.close(false); S.onSignOut && S.onSignOut(); } }, ic('signout'), h('span', null, 'Sign out')));
  pop = popover(anchor, body, { label: 'Profile and theme', placement: innerWidth < 768 ? 'bottom-end' : 'top-start', sheetOnPhone: true, onClose: () => { pop = null; anchor.setAttribute('aria-expanded', 'false'); } });
  anchor.setAttribute('aria-expanded', 'true');
  themeSeg.querySelector('[aria-pressed="true"]')?.focus();
}
function meButton() {
  const me = (S.session || {}).me || {};
  const b = h('button', { type: 'button', class: 'me-btn', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Profile, theme and sign out' }, initials(me.name));
  b.addEventListener('click', () => profileMenu(b));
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
  const n = l.id === 'ads' ? sgOf() : 0;
  const a = h('a', { class: 'rail-l' + (on ? ' on' : '') + (l.id === 'sale-day' ? ' rail-sale' : ''), href: lineHref(r, l, l.tabs && l.tabs[0] && l.tabs.length > 1 ? l.tabs[0].id : ''), 'aria-current': on ? 'page' : null, dataset: { line: l.id } },
    ic(l.icon || 'grid'), h('span', null, l.label), n ? h('span', { class: 'sgn', 'aria-label': n + ' suggestions to decide' }, String(n)) : null);
  if (quiet) tooltip(a, l.text || l.label);
  return a;
}
function drawRail() {
  const ss = S.session || {};
  const r = parse(S.route);
  const areas = areaLines(r, ss), agency = agencyLines(r, ss);
  swap(S.rail,
    h('a', { class: 'rail-logo', href: hrefOf(r.view === 'agency' ? 'agency' : 'brand', r.brand, r.view === 'agency' ? 'all-brands' : 'home'), 'aria-label': APP_NAME + ' home' }, svgNode(LOGO)),
    h('div', { class: 'rail-nav' }, areas.map(l => railLink(r, l))),
    agency.length ? h('span', { class: 'rail-sep', 'aria-hidden': 'true' }) : null,
    agency.length ? h('div', { class: 'rail-nav agency', 'aria-label': 'Agency' }, agencyButton(r, agency)) : null,
    h('div', { class: 'rail-foot' }, bellButton(), meButton()));
}

/* The agency lines (All brands, Team, Money, Clients, Approvals) sit behind ONE labeled rail button: five bare
   icons read as noise, and labels for all five did not fit the slim rail. The menu lists each with its name. */
function agencyButton(r, lines) {
  const on = lines.some(l => l.id === r.line);
  const b = h('button', { type: 'button', class: 'rail-l' + (on ? ' on' : ''), 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-current': on ? 'page' : null }, ic('grid'), h('span', null, 'Agency'));
  b.addEventListener('click', () => {
    let pop = null;
    const list = h('div', { class: 'menu-list', role: 'menu' }, h('div', { class: 'menu-h' }, 'Agency'),
      lines.map(l => h('a', { class: 'menu-i', role: 'menuitem', href: lineHref(r, l), 'aria-current': l.id === r.line ? 'page' : null, onClick: () => pop && pop.close(false) }, ic(l.icon || 'grid'), h('span', null, l.label))));
    pop = popover(b, list, { label: 'Agency', placement: 'bottom-start', sheetOnPhone: true, onClose: () => b.setAttribute('aria-expanded', 'false') });
    b.setAttribute('aria-expanded', 'true');
    list.querySelector('a')?.focus();
  });
  return b;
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
    const head = fresh ? 'Store MER today' : 'Store MER, last check-in';
    const chips = res.rows.map(x => {
      const cur = r.view === 'brand' && !!ss.brand && ss.brand.id === x.id;
      const slug = ((ss.brands || []).find(b => b.id === x.id) || {}).slug || x.id;
      const a = h('a', { class: 'ms-i' + (x.status === 'under' ? ' under' : '') + (cur ? ' on' : ''), href: hrefOf('brand', slug, 'home'), 'aria-current': cur ? 'page' : null,
        'aria-label': x.name + ': store MER ' + merText(x.mer) + (x.goal != null ? ', goal ' + merText(x.goal) : '') + (x.status === 'under' ? ', under goal' : '') },
        h('span', { class: 'ms-n' }, x.name), h('b', { class: 'num' }, merText(x.mer)),
        x.status === 'under' ? h('small', { class: 'ms-u' }, 'under') : null);
      tooltip(a, [h('b', null, x.name), h('span', null, head + ' ' + merText(x.mer)),
        x.goal != null ? h('span', null, 'Goal ' + merText(x.goal)) : null,
        x.sales != null ? h('span', null, 'Store sales ' + numText(x.sales, 'money') + ', ad spend ' + numText(x.spend, 'money')) : null].filter(Boolean));
      return a;
    });
    swap(S.strip, h('span', { class: 'ms-h' }, head), h('div', { class: 'ms-list', role: 'list', 'aria-label': head + ', every brand' }, chips.map(c => h('div', { role: 'listitem' }, c))), at ? h('span', { class: 'ms-at' }, (fresh ? 'Checked ' : 'Last check-in, ') + at) : null);
    S.strip.hidden = false;
  }).catch(() => { S.strip.hidden = true; });
}

/* ---------- the top bar ---------- */
function modeSwitch() {
  const cur = (() => { try { return S.modeNow ? S.modeNow() : 'data'; } catch { return 'data'; } })();
  /* the switch's tip closes on the click (the bar redraws under it and the tip would stay over the strip) */
  const set = id => { try { tipApi.hide(true); } catch {} return import('./modes.js').then(M => { M.setMode(id); }).catch(() => {}); };
  const b1 = h('button', { type: 'button', 'aria-pressed': String(cur === 'data') }, 'Data only');
  const n = sgOf();
  const b2 = h('button', { type: 'button', class: 'sg-sw', 'aria-pressed': String(cur !== 'data') }, 'Suggestions', n ? h('span', { class: 'sgn', 'aria-label': n + ' to decide' }, String(n)) : null);
  b1.addEventListener('click', () => set('data'));
  /* UL-4: the switch leads to the list. On Ads > Meta it opens the panel; anywhere else with suggestions waiting it
     goes there; nothing waiting turns the mode on and says so. Nothing is changed in an ad account. */
  b2.addEventListener('click', () => { try { tipApi.hide(true); } catch {} toSuggestions(); });
  tooltip(b2, () => (sgOf() ? sgOf() + ' waiting on Meta. Opens the list; nothing is changed until you say Yes.' : 'Nothing waiting on this brand. Suggestions show on Ads > Meta when there are some.'));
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
function drawTop() {
  const r = parse(S.route);
  S.ctlRow = h('div', { class: 'ctlrow', role: 'group', 'aria-label': 'Page controls' });
  S.slot = h('div', { class: 'top-slot' }, S.head.actions || null);
  const desk = h('div', { class: 'top-desk' }, brandButton(), h('span', { class: 'tsep', 'aria-hidden': 'true' }), S.ctlRow, h('span', { class: 'sp' }),
    syncChip(false), r.top ? null : modeSwitch(), askButton(), themeButton(), S.slot);
  const phoneRow = h('div', { class: 'top-phone' }, brandButton(), h('span', { class: 'sp' }), S.head.phoneAction || null, askButton(), themeButton(), bellButton(), meButton());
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
    if (own && (ids.includes('range') || own.label)) {
      const p = h('span', { class: 'tpill locked', tabindex: '0' }, ic('lock'), own.label);
      tooltip(p, own.reason || 'This page shows its own period');
      nodes.push(p); chip.push(own.label);
    } else if (ids.includes('range') || ids.includes('compare')) {
      const W = await import('./window.js');
      const brand = (S.session || {}).brand || null;
      const c = W.choice();
      const win = W.windowFor(brand, c);
      if (ids.includes('range')) { nodes.push(dateButton({ value: { ...win, preset: c.preset }, resolve: id => W.windowFor(brand, { ...c, preset: id }), onChange: v => W.setChoice({ ...c, preset: v.preset, from: v.from, to: v.to }) })); chip.push(win.dates || win.label); }
      if (ids.includes('compare')) { nodes.push(compareButton({ value: c.compare || 'none', window: win, resolveCompare: (w, k) => W.compareWindow(w, k), onChange: k => W.setChoice({ ...W.choice(), compare: k }) })); if (c.compare && c.compare !== 'none') chip.push(c.compare === 'year' ? 'vs last year' : c.compare === 'week' ? 'vs a week back' : win.preset === 'today' ? 'vs yesterday' : 'vs prior period'); }
    }
    if (ids.includes('attribution')) {
      const Src = await import('./sources.js');
      const plat = platformOf(route || parse(S.route));
      if (S.head.ownModel) { const p = h('span', { class: 'tpill locked', tabindex: '0' }, ic('lock'), Src.modelLabel(Src.DEFAULT_MODEL, plat)); tooltip(p, 'This page uses the brand’s model'); nodes.push(p); }
      else nodes.push(attributionPicker({ value: Src.attribution(), models: Src.pickerModels(plat, (S.session || {}).brand || null), onChange: id => Src.setAttribution(id) }));
      chip.push(Src.modelLabel(Src.attribution(), plat));
    }
  } catch (e) { /* the clock or the source registry is not there yet: no controls rather than a broken bar */ }
  if (S.ctlRow) swap(S.ctlRow, ...nodes);
  const asOf = S.head.asOf;
  if (asOf) chip.push(zoneTime(asOf));
  if (S.chipText) S.chipText.textContent = chip.length ? chip.join(' · ') : 'Dates and attribution';
  S.top.querySelector('.pchip-row').hidden = !nodes.length;
}

/* the phone sheet behind row 2: dates, compare, attribution, the mode, then the sources */
let PSHEET = null;
async function phoneControls() {
  const ids = S.ctlIds || [];
  const W = await import('./window.js'), Src = await import('./sources.js'), M = await import('./modes.js');
  const brand = (S.session || {}).brand || null;
  const set = (box, items, cur, on) => swap(box, ...items.map(it => { const b = h('button', { type: 'button', 'aria-pressed': String(it.id === cur), disabled: it.disabled || null, title: it.disabled && it.note ? it.note : null }, it.label, it.disabled && it.note ? h('small', { class: 'muted' }, ' ' + it.note) : null); b.addEventListener('click', () => { on(it.id); box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }); return b; }));
  const parts = [];
  if (ids.includes('range') && !S.head.ownPeriod) { const box = h('div', { class: 'chipset' }); set(box, W.PRESETS.filter(p => p.id !== 'custom'), W.choice().preset, id => W.setChoice({ preset: id })); parts.push(h('section', null, h('h4', null, 'Dates'), box)); }
  if (ids.includes('compare')) { const box = h('div', { class: 'chipset' }); set(box, [{ id: 'none', label: 'No compare' }, { id: 'previous', label: W.choice().preset === 'today' ? 'Same hours yesterday' : 'Previous period' }, { id: 'week', label: W.choice().preset === 'today' ? 'Same hours last week' : 'A week back' }, { id: 'year', label: 'Previous year' }], W.choice().compare, id => W.setChoice({ compare: id })); parts.push(h('section', null, h('h4', null, 'Compare'), box)); }
  if (ids.includes('attribution') && !S.head.ownModel) { const box = h('div', { class: 'chipset' }); set(box, Src.pickerModels(platformOf(S.route), brand), Src.attribution(), id => Src.setAttribution(id)); parts.push(h('section', null, h('h4', null, 'Attribution'), box, h('p', { class: 'muted', style: { marginTop: '8px' } }, 'Changes Sales, ROAS and CPA. Never Ad spend, CPM, CTR or hook rate.'))); }
  { const box = h('div', { class: 'chipset' }); set(box, [{ id: 'data', label: 'Data only' }, { id: 'rules', label: 'Suggestions' }], M.modeFor(brand) === 'data' ? 'data' : 'rules', id => { if (id === 'data') M.setMode(id); else { if (PSHEET) PSHEET.close(); toSuggestions(); } }); parts.push(h('section', null, h('h4', null, 'Show'), box)); }
  const src = (S.head.sources || []).filter(x => x && x.id);
  if (src.length) parts.push(h('section', null, h('h4', null, 'Sources'), h('div', { class: 'more-list' }, src.map(x => h('div', { class: 'menu-i' }, svgNode(sourceLogo(x.id, 16)), h('span', null, x.name || x.id), h('small', null, x.asOf ? zoneTime(x.asOf) : 'not read'))))));
  PSHEET = sheet({ title: 'Dates and attribution', side: 'bottom', body: h('div', { class: 'psheet' }, parts) });
}

/* ---------- the phone tab bar: the same five for everyone ---------- */
function drawTabbar() {
  const ss = S.session || {};
  const r = parse(S.route);
  const areas = areaLines(r, ss);
  const tabs = PHONE_TABS.map(id => areas.find(l => l.id === id)).filter(Boolean);
  const inMore = !tabs.some(l => l.id === r.line) && !(r.line === 'sale-day');
  swap(S.tabbar, ...tabs.map(l => { const on = l.id === r.line || (l.id === 'home' && r.line === 'sale-day'); const n = l.id === 'ads' ? sgOf() : 0; return h('a', { class: 'tb-i' + (on ? ' on' : ''), href: lineHref(r, l), 'aria-current': on ? 'page' : null, dataset: { line: l.id } }, ic(l.icon || 'grid'), h('span', null, l.label), n ? h('span', { class: 'sgn', 'aria-label': n + ' suggestions to decide' }, String(n)) : null); }),
    (() => { const b = h('button', { type: 'button', class: 'tb-i' + (inMore ? ' on' : ''), 'aria-haspopup': 'dialog' }, ic('more'), h('span', null, 'More')); b.addEventListener('click', moreSheet); return b; })());
}
function moreSheet() {
  const ss = S.session || {};
  const r = parse(S.route);
  const areas = areaLines(r, ss).filter(l => !PHONE_TABS.includes(l.id) && l.id !== 'sale-day');
  const row = (l, href) => h('a', { href: href || lineHref(r, l), onClick: () => sh && sh.close() }, ic(l.icon || 'grid'), h('span', null, l.label), ic('chevron-right', 'chev'));
  const ag = agencyLines(r, ss), pv = previewLines(r, ss);
  let sh = null;
  const list = h('div', { class: 'more-list' }, areas.map(l => row(l)),
    row({ id: 'my-day', label: 'My day', icon: 'day' }, hrefOf(r.view, r.brand, 'my-day')),
    ag.length ? h('div', { class: 'grp' }, 'Agency') : null, ...ag.map(l => row(l)),
    pv.length ? h('div', { class: 'grp' }, 'Preview') : null, ...pv.map(l => row(l, '#/' + l.id + (r.brand && r.brand !== 'all' ? '/' + r.brand : ''))),
    h('div', { class: 'grp' }, 'Account'),
    row({ id: 'settings', label: 'Brand settings', icon: 'gear' }, hrefOf('brand', r.brand, 'settings')));
  sh = sheet({ title: 'More', side: 'bottom', body: list });
}

/** frame(route, { line, tab, controls }): clears the page and returns { body, setHead }. */
export function frame(route, { line, tab, controls = [] } = {}) {
  S.route = route;
  S.ctlIds = controls;
  S.head = {};
  import('./modes.js').then(M => { S.modeNow = () => M.modeFor((S.session || {}).brand); drawTop(); }).catch(() => {});
  drawRail(); drawTabbar(); drawTop(); drawViewing(); drawStrip(); refreshSg();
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
    drawTop(); drawViewing();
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
