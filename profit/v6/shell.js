/* The shell: the rail, the top bar, the page head and the phone tab bar (spec 5.11).
   mount() draws it once; frame() gives a page its body and head; update() redraws the menu and counts.
   Head controls (date, compare, attribution) are drawn only when the page lists them; their values come
   from window.js and sources.js (loaded when first needed, so the shell never breaks without them). */

import { APP_WORD, AI_NAME } from './config.js';
import { mark, icon, sourceLogo } from './icons.js';
import { swap, h, ic, svgNode, iconButton, count, avatar, tooltip } from './kit.js';
import { select, toast } from './kit/overlay.js';
import { dateButton, compareButton } from './kit/dates.js';
import { attributionPicker } from './kit/table.js';
import { staleStamp } from './kit/states.js';
import { settingNow, saveSetting } from './data.js';

const S = { el: null, session: null, menuFor: null, onNavigate: null, onSignOut: null, route: null, rail: null, top: null, page: null, tabbar: null, head: null, body: null, ctlRow: null };
/* phone tab bar: the first four that are in the menu, then More. Sale day leads on a peak day. */
const PHONE_TABS = ['sale-day', 'home', 'ads', 'store', 'creative', 'reports'];
/* Ads tabs are the ad platforms: the attribution picker names the platform's own count with its logo there */
const PLATFORMS = ['meta', 'google', 'tiktok', 'amazon'];
const platformOf = r => (r && r.line === 'ads' && PLATFORMS.includes(r.tab) ? r.tab : null);
const get = (k, f) => { try { return settingNow(k, f); } catch { return f; } };

const parse = route => {
  const r = typeof route === 'string' ? route : (route && route.hash) || location.hash;
  const [view = 'brand', brand = 'all', line = 'home', tab = ''] = String(r).replace(/^#\/?/, '').split('/');
  return typeof route === 'object' && route && route.line ? route : { view, brand, line, tab };
};
const hrefOf = (view, brand, line, tab) => `#/${view}/${brand || 'all'}/${line}${tab ? '/' + tab : ''}`;
/* an agency line always opens the agency view; a brand line keeps the brand on screen */
const lineHref = (r, l, tab) => (l.view === 'agency' ? hrefOf('agency', 'all', l.id, tab) : hrefOf(r.view, r.brand, l.id, tab));
const menuOf = (r, ss) => (S.menuFor ? S.menuFor(r.view, ss.role, { brand: ss.brand || null }) || [] : []);

/** mount(el, { session, menuFor, onNavigate, onSignOut, onAsk }): build the shell inside el. Call once. */
export function mount(el, opts = {}) {
  Object.assign(S, { el, session: opts.session, menuFor: opts.menuFor, onNavigate: opts.onNavigate, onSignOut: opts.onSignOut, onAsk: opts.onAsk });
  S.rail = h('nav', { class: 'rail', 'aria-label': 'Menu' });
  S.top = h('header', { class: 'top' });
  S.head = h('div', { class: 'phead' });
  S.body = h('div', { class: 'pbody', id: 'content', tabindex: '-1' });
  S.page = h('main', { class: 'page' }, S.head, S.body);
  S.tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Main' });
  const collapsed = !!get('rail.collapsed', false);
  const shell = h('div', { class: 'shell' + (collapsed ? ' rail-min' : '') },
    h('a', { class: 'skip', href: '#content', onClick: e => { e.preventDefault(); S.body.focus(); } }, 'Skip to content'),
    S.rail, h('div', { class: 'main' }, S.top, S.page), S.tabbar);
  swap(el, shell);
  S.shell = shell;
  drawAll();
  return { body: S.body };
}

/** update(session): redraw the menu and counts after a session change. */
export function update(session) { if (session) S.session = session; drawAll(); }

function drawAll() { drawRail(); drawTop(); drawTabbar(); }

function brandSwitch(compact) {
  const ss = S.session || {};
  const brands = ss.brands || [];
  const r = parse(S.route || location.hash);
  const opts = [{ value: 'all', label: 'All brands', icon: 'grid' }, ...brands.map(b => ({ value: b.slug, label: b.name, dot: b.color || 'var(--faint)', note: b.handsOff ? 'Hands off' : null }))];
  return select({ value: r.brand || 'all', options: opts, label: 'Brand', search: brands.length > 6, cls: 'brandsel' + (compact ? ' compact' : ''),
    onChange: v => { const view = v === 'all' ? 'agency' : 'brand'; location.hash = hrefOf(view, v, r.line, r.tab); S.onNavigate && S.onNavigate(location.hash); } });
}

function drawRail() {
  const ss = S.session || {};
  const r = parse(S.route || location.hash);
  const groups = menuOf(r, ss);
  const min = S.shell && S.shell.classList.contains('rail-min');
  const toggle = iconButton(min ? 'chevron-right' : 'chevron-left', { label: min ? 'Expand menu' : 'Collapse menu', size: 'sm', onClick: () => { const on = !S.shell.classList.contains('rail-min'); S.shell.classList.toggle('rail-min', on); try { saveSetting('rail.collapsed', on); } catch {} drawRail(); } });
  const list = h('div', { class: 'rail-s' }, groups.map(g => h('div', { class: 'rail-g' },
    g.group && h('div', { class: 'rail-gh' }, g.group),
    h('ul', null, g.lines.map(l => {
      const on = l.id === r.line;
      const a = h('a', { class: 'rail-l' + (on ? ' on' : '') + (l.id === 'sale-day' ? ' rail-sale' : ''), href: lineHref(r, l, l.tabs && l.tabs[0] ? l.tabs[0].id : ''), 'aria-current': on ? 'page' : null, dataset: { line: l.id } },
        l.logo ? svgNode(sourceLogo(l.logo, 16)) : ic(l.icon || 'grid'), h('span', { class: 'rail-t' }, l.label), l.count ? count(l.count) : null);
      if (min) tooltip(a, l.label);
      return h('li', null, a);
    })))));
  const me = ss.me || {};
  swap(S.rail, 
    h('div', { class: 'rail-top' }, h('a', { class: 'brandmark', href: hrefOf(r.view, r.brand, 'home'), 'aria-label': APP_WORD + ' home' }, svgNode(mark(26)), h('span', { class: 'word' }, APP_WORD)), h('span', { class: 'sp' }), toggle),
    h('div', { class: 'rail-b' }, brandSwitch()),
    list,
    h('div', { class: 'rail-f' },
      h('a', { class: 'rail-me', href: hrefOf(r.view, r.brand, 'profile') }, avatar(me, { size: 28 }), h('span', { class: 'rail-t' }, h('b', null, me.name || 'Signed in'), h('span', { class: 'muted' }, ss.role === 'client' ? 'Client' : ss.role === 'owner' ? 'Owner' : 'Team'))),
      r.view === 'brand' ? iconButton('gear', { label: 'Brand settings', size: 'sm', onClick: () => { location.hash = hrefOf('brand', r.brand, 'settings'); } }) : null));
}

function drawTop() {
  const ss = S.session || {};
  const r0 = parse(S.route || location.hash);
  const myDay = h('div', { class: 'bell' }, iconButton('day', { label: 'My day', onClick: () => { location.hash = hrefOf(r0.view, r0.brand, 'my-day'); } }), ss.counts && ss.counts.myDay ? count(ss.counts.myDay) : null);
  const bell = h('div', { class: 'bell' }, iconButton('bell', { label: 'Notifications', onClick: () => { location.hash = hrefOf(parse(S.route || location.hash).view, parse(S.route || location.hash).brand, 'notifications'); } }), ss.counts && ss.counts.bell ? count(ss.counts.bell) : null);
  const ask = h('button', { type: 'button', class: 'ask', onClick: () => S.onAsk ? S.onAsk() : toast(AI_NAME + ' opens in the next build') }, ic('ai'), h('span', null, 'Ask'));
  S.stamp = h('span', { class: 'top-stamp' });
  /* a redraw (session change) keeps the page title and redraws the page's controls for the brand now on screen */
  S.titleEl = h('h1', { class: 'top-t' }, S.title || '');
  S.ctlRow = h('div', { class: 'ctlrow', role: 'group', 'aria-label': 'Page controls' });
  if (S.ctlIds) drawControls(S.ctlIds, S.route);
  swap(S.top, 
    h('div', { class: 'top-phone' }, svgNode(mark(22)), brandSwitch(true)),
    S.titleEl, S.ctlRow, h('span', { class: 'sp' }), S.stamp, myDay, bell, ask);
}

function drawTabbar() {
  const ss = S.session || {};
  const r = parse(S.route || location.hash);
  const all = menuOf(r, ss).flatMap(g => g.lines);
  const pick = PHONE_TABS.map(id => all.find(l => l.id === id)).filter(Boolean);
  const items = (pick.length >= 4 ? pick : all).slice(0, 4);
  swap(S.tabbar, ...items.map(l => h('a', { class: 'tb-i' + (l.id === r.line ? ' on' : ''), href: lineHref(r, l), 'aria-current': l.id === r.line ? 'page' : null }, ic(l.icon || 'grid'), h('span', null, l.label), l.count ? count(l.count) : null)),
    h('a', { class: 'tb-i', href: hrefOf(r.view, r.brand, 'more') }, ic('menu'), h('span', null, 'More')));
}

/** frame(route, { line, tab, controls }): clears the page and returns { body, setHead({ title, sub, actions, asOf, onRefresh, tabs }) }. */
export function frame(route, { line, tab, controls = [] } = {}) {
  S.route = route;
  drawRail(); drawTabbar();
  swap(S.body);
  const head = h('div', { class: 'phead-in' });
  swap(S.head, head);
  S.ctlIds = controls;
  drawControls(controls, route);
  /* a line with 2+ tabs gets its tab row here (Ads: one per platform, with the logo), unless the page draws its own */
  const lineTabs = line && line.tabs && line.tabs.length > 1 ? tabRow(route, line, tab) : null;
  const setHead = ({ title, sub, actions, asOf, onRefresh, busy, tabs: pageTabs } = {}) => {
    const tabsNode = pageTabs || lineTabs;
    if (title != null) { S.title = title; S.titleEl.textContent = title; document.title = title + ' · ' + APP_WORD; }
    /* the top bar holds the page's one h1; the head repeats the title only on a phone, where the top bar has no room */
    swap(head, h('div', { class: 'phead-r' }, h('div', { class: 'phead-t' }, h('p', { class: 'phead-title', 'aria-hidden': 'true' }, title || S.titleEl.textContent), sub && h('p', { class: 'muted' }, sub)), h('span', { class: 'sp' }), actions || null), tabsNode || null);
    S.head.classList.toggle('only-title', !sub && !actions && !tabsNode);
    swap(S.stamp, asOf || onRefresh ? staleStamp({ asOf, onRefresh, busy }) : '');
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

/* The ad account picker on an Ads tab, when the brand has 2 or more accounts on that platform. Saved per brand
   and platform in this browser ('ads.account:<brand>:<platform>'); 'all' reads every account. */
function accountPicker(route) {
  const ss = S.session || {};
  const platform = platformOf(route);
  const brand = ss.brand;
  if (!platform || !brand) return null;
  const list = (brand.accounts && Array.isArray(brand.accounts[platform]) ? brand.accounts[platform] : []).filter(a => a && a.id);
  if (list.length < 2) return null;
  const key = 'ads.account:' + brand.id + ':' + platform;
  const value = get(key, 'all');
  return select({ value: list.some(a => a.id === value) ? value : 'all', label: 'Ad account', cls: 'acctsel',
    options: [{ value: 'all', label: 'All accounts', logo: platform }, ...list.map(a => ({ value: a.id, label: a.name || a.id, logo: platform }))],
    onChange: v => { try { saveSetting(key, v); } catch {} try { window.dispatchEvent(new CustomEvent('lx:account', { detail: { brandId: brand.id, platform, account: v } })); } catch {} } });
}

/* The head controls the page asked for. Values come from window.js / sources.js. */
async function drawControls(ids, route) {
  swap(S.ctlRow);
  const acct = accountPicker(route || parse(S.route || location.hash));
  if ((!ids || !ids.length) && !acct) return;
  ids = ids || [];
  const nodes = acct ? [acct] : [];
  try {
    if (ids.includes('range') || ids.includes('compare')) {
      const W = await import('./window.js');
      const ss = S.session || {};
      const brand = ss.brand || null;
      const c = W.choice();
      const win = W.windowFor(brand, c);
      if (ids.includes('range')) nodes.push(dateButton({ value: { ...win, preset: c.preset }, resolve: id => W.windowFor(brand, { ...c, preset: id }), onChange: v => W.setChoice({ ...c, preset: v.preset, from: v.from, to: v.to }) }));
      if (ids.includes('compare')) nodes.push(compareButton({ value: c.compare || 'none', window: win, resolveCompare: (w, k) => W.compareWindow(w, k), onChange: k => W.setChoice({ ...W.choice(), compare: k }) }));
    }
    if (ids.includes('attribution')) {
      const Src = await import('./sources.js');
      /* the platform's own model reads with that platform's name and logo on its page (sources.js modelsOn) */
      const models = Src.modelsOn(platformOf(route || parse(S.route || location.hash))).map(m => ({ id: m.id, label: m.label, logo: m.logo, use: m.use || m.text }));
      nodes.push(attributionPicker({ value: Src.attribution(), models, onChange: id => Src.setAttribution(id) }));
    }
  } catch (e) { /* the clock or the source registry is not loaded yet: no controls rather than a broken head */ }
  swap(S.ctlRow, ...nodes);
  const on = S.ctlRow.querySelector('[aria-expanded="true"]') || S.ctlRow.firstChild;
  if (on && on.scrollIntoView && innerWidth < 768) on.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

/** phoneMock({ items, active, controls }): a static phone tab bar and head row, for the design sheet. */
export function phoneMock({ items = [], active, controls = [], title = 'Store', body } = {}) {
  return h('div', { class: 'phone', role: 'img', 'aria-label': 'Phone layout preview' },
    h('div', { class: 'phone-top' }, svgNode(mark(20)), h('b', null, title), h('span', { class: 'sp' }), ic('bell')),
    h('div', { class: 'phone-ctl' }, h('div', { class: 'ctlrow' }, controls)),
    h('div', { class: 'phone-body' }, body || null),
    h('div', { class: 'tabbar static' }, items.map(l => h('span', { class: 'tb-i' + (l.id === active ? ' on' : '') }, ic(l.icon), h('span', null, l.label)))));
}
