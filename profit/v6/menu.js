/* The v6 menu, by AREA (like Triple Whale, Shopify, Northbeam). Data first: every line opens numbers; suggestions,
   approvals and changes never lead. Pages that are not built yet open the shared empty state with the line's
   `text` (what the page will show).

   Brand menu (the SAME for owner, team and client; a client keeps the attribution picker):
     (Sale day)   pins on top only on the brand's sale peak days (a sale of 10 days or fewer that is on today)
     Old look: Home | Ads (Meta, Google, TikTok, Amazon) | Creative | Store | Customers | Plan | Reports | Changes
     New look (Menu v2, below): Numbers (Home ... Reports) and Work (Tasks, Production, Calendar, Files, Changes)
   Agency extras (team and owner only): All brands, Meetings, Team, Money, Clients, Approvals, Notes, Tracking. They open the agency view.
   Approvals and notices also live in the bell and My day (top bar), never as a brand menu line.
   The word on screen is "Suggestions", never the engine's word.

   who: 'all' (everyone), 'team' (team and owner), 'owner'. view: 'agency' on the agency lines.
   menuFor(view, role, { brand, now }) -> [{ group, lines: [{ id, label, icon, logo, tabs: [{ id, label, logo }], count, text, view }] }] */

import { localDate, windowFor } from './window.js';
import { load } from './reads.js';
import { saleOn } from './goals.js';
import { LS6, V5, APP_NAME, isMobius } from './config.js';
import { isV7 } from './look.js';
import { session } from './session.js';

const t = (id, label, logo) => ({ id, label, logo: logo || null });
const L = (id, label, icon, who, text, tabs = [t('index', label)], extra = {}) => ({ id, label, icon, who, text, tabs, ...extra });

/* The ad platforms Ads has a tab for. A brand shows the ones it has connected (all four when it is not known). */
export const AD_PLATFORMS = [t('meta', 'Meta', 'meta'), t('google', 'Google', 'google'), t('tiktok', 'TikTok', 'tiktok'), t('amazon', 'Amazon', 'amazon')];

const SALE_DAY = L('sale-day', 'Sale day', 'flame', 'all', 'Today against the sale plan by the hour: store MER for the last 6 hours, today and the sale so far, the day goals and every channel.');

/* brand view: one group of areas */
const AREAS = [
  L('home', 'Home', 'home', 'all', 'The summary: store, blended, every ad platform and email, tiles you can move, add and resize, and hourly sales and MER for any day.'),
  L('ads', 'Ads', 'chart', 'all', 'Campaigns to ad sets to ads with saved columns, the attribution picker and the orders behind every result.', AD_PLATFORMS),
  L('creative', 'Creative', 'image', 'all', 'The ads themselves: what works by format, angle and what is on screen, the production board and the library.',
    [t('what-works', 'What works'), t('production', 'Production'), t('library', 'Library')]),
  L('store', 'Store', 'store', 'all', 'Store sales, orders, AOV and new customers, products and the website funnel.',
    [t('sales', 'Sales'), t('products', 'Products'), t('website', 'Website')]),
  L('customers', 'Customers', 'users', 'all', 'Customer value over time and which channels the same buyers touched.',
    [t('value', 'Value'), t('overlap', 'Channel overlap')]),
  L('plan', 'Plan', 'target', 'all', 'The month against its goal and pace, profit after costs, and the calendar of sales, launches and sends.',
    [t('pace', 'Pace'), t('profit', 'Profit'), t('calendar', 'Calendar')]),
  L('reports', 'Reports', 'report', 'all', 'Daily, weekly and monthly reports: sales, spend and MER against goal and forecast, a row per platform, best ads, what we changed and what happened.',
    [t('daily', 'Daily'), t('weekly', 'Weekly'), t('monthly', 'Monthly'), t('recaps', 'Sale recaps'), t('documents', 'Documents')]),
  L('changes', 'Changes', 'undo', 'all', 'Every change on the brand, who made it, why, and what happened after, each with Undo.'),
];
const EMAIL = L('email', 'Email and SMS', 'mail', 'all', 'What email and texts bring in: sales and their share of store sales, campaigns against flows, every send, every flow and the list.', [t('overview', 'Overview'), t('campaigns', 'Campaigns'), t('flows', 'Flows')]);
AREAS.splice(AREAS.findIndex(l => l.id === 'store') + 1, 0, EMAIL);
/* agency extras, the team and the owner only */
const AGENCY = [
  /* the owner's read at 5am and 4pm (2026-12-08): both companies, yesterday, this week and this month against goal, the red flags
     with Mine and Hand off. The new look only. pages/morning */
  L('morning', 'Morning report', 'sun', 'owner', 'Yesterday, this week and this month against goal for every brand and the second company, and the red flags to take or hand off.', [t('index', 'Morning report')], { view: 'agency', v7: true }),
  /* the owner's buying check-in (2026-12-09): one brand at a time, budget moves and ads on / off with Yes and No, morning
     decide and afternoon safety, the rules and the four open questions. The new look only. pages/checkin */
  L('checkin', 'Buying check-in', 'target', 'owner', 'One brand at a time: store MER against the floor, every campaign with its call and a Yes, what is launching, channels, what changed and how past calls turned out.', [t('index', 'Buying check-in')], { view: 'agency', v7: true }),
  /* the owner's creator report (2026-12-14): step 3 of the morning after the Morning report and the Buying check-in.
     One card per Trybe brand (Discord questions to answer by noon, 3 creators to talk to with a drafted line, videos
     waiting, the talk-about pick, Monday's race with names only, the week card) and a bigger Lucky card. Nothing posts
     without Cole's tap. The new look only. pages/creatorday */
  L('creatorday', 'Creator desk', 'users', 'owner', 'One brand at a time: questions to answer, videos to approve or send back, creators to nudge, samples and the Discord posts. Mobius only.', [t('index', 'Creator desk')], { view: 'agency', v7: true, mobius: true }),
  /* the owner's back office (2026-12-10, back office plan step 1): errors anyone hits and whether the app is up. Later steps
     (releases and undo, job alarms, usage and AI spend) add cards here. The new look only. pages/backoffice */
  L('backoffice', 'Back office', 'alert', 'owner', `Is ${APP_NAME} up, and is anything breaking for anyone: every error people hit, with who and where, and every outage.`, [t('index', 'Back office')], { view: 'agency', v7: true }),
  L('all-brands', 'All brands', 'grid', 'team', 'Today for every brand side by side: store sales, ad spend and MER against goal.', [t('index', 'Today'), t('pacing', 'Pacing'), t('best', 'Best sends and ads')], { view: 'agency' }),
  L('meetings', 'Meetings', 'calendar', 'team', 'The Monday team meeting brand by brand, and a client meeting for one brand: the weekly report as it will be sent, what we changed, what is being made, and what the meeting decided.',
    [t('team', 'Team meeting'), t('client', 'Client call'), t('past', 'Past meetings')], { view: 'agency' }),
  /* the new look only (v7-creative, 2026-12-05): the production board for every brand. It is the team's work queue,
     not a brand's numbers, so it lives with the agency lines; Creative > Production stays per brand. */
  L('production', 'Production', 'board', 'team', 'Every brand’s ad production in one board: what is being made, what waits for review, what is late. Filter by brand or to your own cards.', [t('index', 'Production')], { view: 'agency', v7: true }),
  L('team', 'Team', 'users', 'team', 'Who runs which brand and what is open with each person.', [t('index', 'Team')], { view: 'agency' }),
  L('money', 'Money', 'wallet', 'owner', 'Retainers, fees and margin per client.', [t('index', 'Money')], { view: 'agency' }),
  L('clients', 'Clients', 'link', 'team', 'Every client, their logins, asks and what is waiting to send.', [t('index', 'Clients')], { view: 'agency' }),
  L('approvals', 'Approvals', 'check', 'team', 'Everything waiting for a yes across brands, one row each.', [t('index', 'Approvals')], { view: 'agency' }),
  /* the new look only (2026-12-06): what runs on its own. The library of ready-made automations, your own written as
     one sentence, the builder that drafts one from plain words, the owner's workspace switch and the run log
     (account-health automations.js; a client login is refused there too). */
  L('automations', 'Automations', 'bolt', 'team', 'What runs on its own: ready-made automations to switch on, your own written as one sentence, a builder that drafts one from plain words, and what each one did.', [t('index', 'Automations')], { view: 'agency', v7: true }),
  L('notes', 'Notes', 'edit', 'team', 'Every note sent from the app by the team and clients, by page, with its status. The 9pm fix run takes the new ones.', [t('index', 'Notes')], { view: 'agency' }),
  L('tracking', 'Tracking', 'target', 'team', 'Our own tracking: is every live ad tagged so a sale can be tied to it, is our visit pixel on, how many web orders were tied to the clicks before them, and how our own numbers compare with Triple Whale.', [t('index', 'Tags'), t('pixel', 'Pixel'), t('coverage', 'Coverage'), t('compare', 'Side by side')], { view: 'agency' }),
];
/* the preview's own pages, the owner only */
const PREVIEW = { group: 'Preview', lines: [
  L('data', 'Data', 'grid', 'owner', 'Every metric as a plain table, with its source, window and as-of.'),
  L('design', 'Design', 'sparkle', 'owner', 'The visual sheet.'),
  L('gallery', 'Gallery', 'chart', 'owner', 'Every chart the app uses, by page.'),
  L('kit', 'v7 parts', 'grid', 'owner', 'Every v7 shared part in light and Charcoal, on real numbers.'),
] };
/* Notifications: in the new look the team also gets a Settings tab (what reaches you, by area: Production, Tasks,
   Calendar, in the app or Slack; pages/notifications/settings.js). The old look and a client keep the one page. */
const NOTIFY_TABS = [t('index', 'Notifications'), t('settings', 'Settings')];
function notifyLine() {
  const l = L('notifications', 'Notifications', 'bell', 'all', 'Needs you, Watching and Done today.');
  const one = l.tabs;
  Object.defineProperty(l, 'tabs', { enumerable: true, get: () => (isV7() && session().role !== 'client' && !session().asClient ? NOTIFY_TABS : one) });
  return l;
}
/* lines that open by address (the top bar, the account menu) but sit in no menu group */
const HIDDEN = [
  L('my-day', 'My day', 'day', 'all', 'What needs you today: approvals, asks and notices, one count shared with the bell.'),
  notifyLine(),
  L('profile', 'Profile', 'users', 'all', 'Suggestions, theme, attribution and saved columns.'),
  L('settings', 'Brand settings', 'gear', 'all', 'Goals, costs, connections, the store source and suggestion settings for the brand.'),
  L('more', 'More', 'menu', 'all', 'Every page.'),
  /* one brand's approvals, asks and requests with the conversation under each (pages/requests, 2026-12-07). Opened
     from Agency > Clients "Answer", the bell and Slack; a client login reads and answers only its own brand */
  L('requests', 'Requests', 'mail', 'all', 'Everything between the team and the client: approvals, asks and requests, with the conversation under each.'),
  /* What's new (2026-12-10): the dated list of changes (whatsnew.js), from the profile menu; no brand data, so client safe */
  L('whats-new', 'What’s new', 'bolt', 'all', 'What changed in the app, newest first, with a link to each page.'),
];
const REQUESTS = HIDDEN.find(l => l.id === 'requests');

/* ---------- Menu v2, the new look only (Cole, Dec 9 2026, after the Hiro walk) ----------
   The app has two kinds of pages: numbers you read and work you do, and the menu says so in two labeled groups, then
   Agency. Numbers follow the money top to bottom (Home, what brings people in, where they buy, who comes back, are we
   on goal, what the client gets); Work follows the day.
     Numbers  Home, Ads, Creative, Creators, Email / SMS, Store, Customers, Plan, Reports
     Work     Tasks (was My day), Production (was Creative > Production), Calendar (one calendar; for now it opens
              Plan > Calendar, the layers from Email / SMS and Production come later), Files (was Creative > Library),
              Changes
   Every number area with tabs opens on an Overview tab: the area's own summary page where it has one (Ads All
   channels, Store Sales, Customers Value, Plan Pace), else a light page that links each tab with one line (Creators,
   Reports). A Work line opens an existing page: tab.page names the page module (router.js importPage).
   The old look keeps its one ungrouped menu, unchanged; old addresses move both ways (movedRoute). */
const tp = (id, label, page, text) => ({ ...t(id, label), page: page || null, text: text || null });
const WORK = [
  L('tasks', 'Tasks', 'day', 'all', 'What needs you today: approvals, asks and notices, one count shared with the bell.', [tp('index', 'Tasks', 'my-day/index')]),
  L('board', 'Production', 'board', 'all', 'The ads being made for this brand, from brief to live: what waits for review, what is ready to load and what is late.', [tp('index', 'Production', 'creative/production')]),
  L('calendar', 'Calendar', 'calendar', 'all', 'One calendar for the brand: sales, launches and sends by day.', [tp('index', 'Calendar', 'plan/calendar')]),
  L('files', 'Files', 'folder', 'all', 'What ads are made from: the brand’s photos, everything we made and saved ads to copy.', [tp('index', 'Files', 'creative/library')]),
];
/* the Overview page that links an area's tabs (pages/overview/index.js), for areas with no summary page yet */
const OVERVIEW = (text) => tp('overview', 'Overview', 'overview/index', text);
/** The new look's tabs per area. Ads is shaped per brand in tabsFor (its platforms vary).
    TAB CUTS (Dec 10 2026, Cole: "too many tabs"): 47 tabs to 35, one tab per question, nothing lost. A merged tab
    draws its old tabs one under the other (pages/stack.js); tab.page names that module, so the old look keeps its own
    pages. Old addresses land on their part (TAB_MOVES below).
      Creative   Overview, All ads (What works + Themes; Wearing out is All ads' Fatigued ads card), Tests
      Store      Overview, Products (+ Bought together), Offers, Website, Funnel (its own page, Cole Dec 4)
      Customers  Overview, Repeat buyers (Lifecycle + Retention), What they buy next (Product paths), Groups;
                 Channel overlap moved to Ads > Who got credit
      Creators and Reports keep their Overview (Menu v2: every area opens on one) */
export const TABS_V7 = {
  /* Best ads (2026-12-13): the ads to remake and hand to creators, Cole's rule (pages/creative/best.js) */
  creative: [t('overview', 'Overview'), tp('what-works', 'All ads', 'creative/all-ads'), t('best', 'Best ads'), t('tests', 'Tests')],
  creators: [OVERVIEW('Where the creator program stands: videos to review, videos running as ads, and each creator.'),
    tp('review', 'To review', null, 'Creator videos waiting for a yes or a send back.'),
    tp('videos', 'Videos', null, 'The approved videos running as ads, with their results.'),
    tp('people', 'People', null, 'Every creator and where each one sits on the ladder.')],
  store: [t('sales', 'Overview'), tp('products', 'Products', 'store/products-all'), t('offers', 'Offers'), t('website', 'Website'), t('funnel', 'Funnel')],
  customers: [t('value', 'Overview'), t('repeat', 'Repeat buyers'), t('paths', 'What they buy next'), t('groups', 'Groups')],
  /* Break-even (Dec 14 2026, Rob on the Yak call): the old app's ROAS calculator (pages/plan/breakeven.js) */
  plan: [t('pace', 'Overview'), t('profit', 'Profit'), t('breakeven', 'Break-even')],
  reports: [OVERVIEW('Every report the brand gets, and what each one covers.'),
    tp('daily', 'Daily', null, 'Yesterday against goal: sales, spend and MER, a row per platform.'),
    tp('weekly', 'Weekly', null, 'The week against goal and forecast, best ads, what we changed and what happened.'),
    tp('monthly', 'Monthly', null, 'The month against goal, profit after costs and the month ahead.'),
    tp('recaps', 'Sale recaps', null, 'Each sale from start to end: what it sold and what we learned.'),
    /* Documents (2026-12-14): the hand-built pages made for the brand, each on its own link (pages/reports/documents.js) */
    tp('documents', 'Documents', null, 'Pages made for this brand: plans, reads and walk-throughs, each on its own link.')],
};
const TEXT_V7 = { store: 'Store sales, orders, AOV and new customers, products and what sells together, offers and discounts, the website and its funnel.',
  creative: 'The ads themselves on every platform: what sold, every ad with what is wearing out, themes by angle, format and hook, the best ads to remake, and the tests.',
  customers: 'Who buys and who comes back: customer value, repeat buyers and how fast they return, what they buy next and customer groups.' };
/* Numbers, in the new look's order (Email / SMS before Store) */
const NUMBERS_ORDER = ['home', 'ads', 'creative', 'creators', 'email', 'store', 'customers', 'plan', 'reports'];
const NUMBERS = () => NUMBERS_ORDER.map(id => AREAS.find(l => l.id === id)).filter(Boolean);
const WORK_LINES = () => [...WORK, AREAS.find(l => l.id === 'changes')];

/* Old addresses, both ways: the new look moves an old line to its new place, the old look moves a new line back.
   -> { line, tab } or null when the address did not move. Pure. */
const MOVES = [['creative', 'production', 'board', 'index'], ['creative', 'library', 'files', 'index'], ['my-day', '*', 'tasks', 'index'], ['plan', 'calendar', 'calendar', 'index']];
/* The tab cuts (Dec 10 2026): an old tab that now lives inside another, with the part it lands on (pages/stack.js
   reads ?part=). New look only, one way: the old look never had these tabs except Channel overlap, which goes back. */
export const TAB_MOVES = [
  ['customers', 'lifecycle', 'customers', 'repeat', 'lifecycle'], ['customers', 'retention', 'customers', 'repeat', 'retention'],
  ['customers', 'overlap', 'ads', 'orders', 'overlap'], ['store', 'together', 'store', 'products', 'together'],
  ['email', 'tests', 'email', 'themes', 'tests'], ['email', 'calendar', 'email', 'campaigns', 'calendar'],
  ['creative', 'themes', 'creative', 'what-works', 'themes'], ['creative', 'wearing', 'creative', 'what-works', 'wearing']];
/* the old look's way back for a new-look address that has no tab there */
const OLD_LOOK_BACK = [['ads', 'orders', 'customers', 'overlap'], ['customers', 'repeat', 'customers', 'value'], ['customers', 'paths', 'customers', 'value']];
export function movedRoute(line, tab, v7 = isV7()) {
  for (const [ol, ot, nl, nt] of MOVES) {
    if (v7 && line === ol && (ot === '*' || tab === ot)) return { line: nl, tab: nt };
    if (!v7 && line === nl) return { line: ol, tab: ot === '*' ? 'index' : ot };
  }
  if (v7) { for (const [ol, ot, nl, nt, part] of TAB_MOVES) if (line === ol && tab === ot) return { line: nl, tab: nt, part }; }
  else { for (const [nl, nt, ol, ot] of OLD_LOOK_BACK) if (line === nl && tab === nt) return { line: ol, tab: ot }; }
  return null;
}

/* Mobius-only switches (agency features from GET /api/settings, set in app.js). A line with { feature } shows and
   opens only when that flag is exactly true; v6 never writes a flag. */
let FEATURES = {};
export function setFeatures(f) { FEATURES = f && typeof f === 'object' ? f : {}; }
/* Labs (Back office step 6): a line with { lab: '<id>' } is unfinished work. The owner sees every lab (not while
   seeing as a client); a teammate sees it only when /api/me lists the lab for them (Back office > Labs). */
export function labOn(lab, s = session()) {
  if (!lab) return true;
  if (!s || s.asClient || s.preview || s.role === 'client') return false;
  if (s.role === 'owner') return true;
  return Array.isArray(s.me && s.me.labs) && s.me.labs.includes(lab);
}
const featOn = l => (!l.feature || FEATURES[l.feature] === true) && (!l.v7 || isV7()) && labOn(l.lab);
/* Creators: the team and owner only, behind the creatorProgram switch, after Creative */
const CREATORS = L('creators', 'Creators', 'video', 'team', 'Creator videos waiting for a yes, the approved videos running as ads with their results, and where each creator sits on the ladder.',
  [t('review', 'To review'), t('videos', 'Videos'), t('people', 'People')], { feature: 'creatorProgram' });
AREAS.splice(AREAS.findIndex(l => l.id === 'creative') + 1, 0, CREATORS);

/* A client login (and See as client) opens ONLY these lines (Cole, Dec 7 2026: every client login is on the new app).
   An allowlist on purpose: a new line marked 'all' stays off a client's screen until someone checks it is client safe
   (its own brand only, no other brand's name, number or count, no team-only button, Data only holds) and adds it here.
   Left off: Creators (the team's review queue), every agency line, the build pages. */
export const CLIENT_LINES = Object.freeze(['sale-day', 'home', 'ads', 'creative', 'store', 'email', 'customers', 'plan', 'reports', 'changes',
  'requests', 'my-day', 'notifications', 'profile', 'settings', 'more',
  /* Menu v2's Work lines (Dec 9 2026): each opens a page a client already had, with the same exposure. Tasks is My
     day; Production is Creative > Production, which shows a client the review page (pages/creative/production.js),
     never the team board; Calendar is Plan > Calendar; Files is Creative > Library. */
  'tasks', 'board', 'calendar', 'files', 'whats-new']);
const canSee = (who, role, id) => (role === 'client' ? who === 'all' && (!id || CLIENT_LINES.includes(id))
  : who === 'owner' ? role === 'owner' : true) && (!MOBIUS_LINES.has(id) || isMobius());
/* Lines that exist only in Mobius Digital's own copy of the app (config.js isMobius). */
export const MOBIUS_LINES = new Set(['creatorday']);

/* ---------- Sale day: peak days only ---------- */
const PEAK = new Map();          // brandId -> { day, on }
const PEAK_MAX_DAYS = 10;        // a longer event (Early Black Friday, Holiday) is not a peak
const dayCount = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5) + 1;
/** Is today a sale peak day for this brand? Sync, from the last checkPeak(). */
export function peakOn(brand, now = Date.now()) {
  if (!brand || !brand.id) return false;
  const p = PEAK.get(brand.id);
  return !!(p && p.on && p.day === localDate(brand.tz, now));
}
/** Read the brand's sale and remember whether today is a peak day. Resolves true when the answer changed. */
export async function checkPeak(brand, now = Date.now()) {
  if (!brand || !brand.id) return false;
  const day = localDate(brand.tz, now);
  const before = PEAK.get(brand.id);
  let on = false;
  try { const s = await saleOn(brand, day); on = !!(s && dayCount(s.start, s.end) <= PEAK_MAX_DAYS); } catch { on = false; }
  PEAK.set(brand.id, { day, on });
  return !before || before.on !== on || before.day !== day;
}
/** Tests and the design sheet set it by hand. */
export function setPeak(brandId, on, day) { PEAK.set(brandId, { on: !!on, day }); }

/* ---------- the menu ---------- */
/* The new look only (look.js): "All channels" leads Ads, one table of every source (pages/ads/channels.js). The old look
   keeps its four platform tabs, unchanged. */
export const ALL_CHANNELS_TAB = t('channels', 'All channels');
/* ---------- which ad platforms a brand runs (audit 2026-12-06, findings 14 and 24) ----------
   Ads opens on the brand's main platform (Meta when it spent, else the one that spent most), with All channels and
   Orders after the platforms. A platform shows when the brand has it connected OR it spent or sold in the last 30
   days (Amazon and TikTok come through Triple Whale with no connection of their own). SEEN is filled by
   checkPlatforms() (app.js, when the brand on screen changes), like the sale peak. */
const SEEN = new Map();          // brandId -> { day, spend: { meta, google, tiktok, amazon }, sold: Set }
const PLATFORM_IDS = ['meta', 'google', 'tiktok', 'amazon'];
const n0 = v => (v != null && v !== '' && isFinite(+v) ? +v : 0);
/** What one hub/paid?platform=all brand row and one hub/store brand row say about each platform. Pure. */
export function platformsSeen(paidRow, storeRow) {
  const spend = {}, sold = new Set();
  for (const r of (paidRow && paidRow.rows) || []) {
    if (!r || !PLATFORM_IDS.includes(r.id)) continue;
    spend[r.id] = (spend[r.id] || 0) + n0(r.spend);
    if (n0(r.revenue) > 0 || n0(r.purchases) > 0) sold.add(r.id);
  }
  const c = storeRow && storeRow.cur;
  if (c && c.amazon && n0(c.amazon.sales) > 0) sold.add('amazon');
  if (c && c.tiktok_shop && n0(c.tiktok_shop.sales) > 0) sold.add('tiktok');
  return { spend, sold };
}
/** Tests and the design sheet set it by hand: spend = { meta: 100, ... }, sold = ['amazon']. */
export function setSeen(brandId, { spend = {}, sold = [] } = {}, day = null) { SEEN.set(brandId, { day, spend: { ...spend }, sold: new Set(sold) }); }
/** Read the last 30 days of ad spend and sales per platform for the brand. Resolves true when the answer changed. */
export async function checkPlatforms(brand, now = Date.now()) {
  if (!brand || !brand.id || brand.id === 'all') return false;
  const day = localDate(brand.tz, now);
  const before = SEEN.get(brand.id);
  if (before && before.day === day) return false;
  const w = windowFor(brand, { preset: '30d' }, now);
  const q = `act=${encodeURIComponent(brand.id)}&from=${w.from}&to=${w.to}`;
  const pick = d => (d && Array.isArray(d.brands) ? d.brands.find(x => !x.act_id || x.act_id === brand.id) || null : null);
  const [paid, store] = await Promise.all([load(`/api/hub/paid?platform=all&${q}&model=lastPlatformClick`, 'profit', { maxAge: 30 * 60e3 }).catch(() => ({})),
    load(`/api/hub/store?${q}`, 'profit', { maxAge: 30 * 60e3 }).catch(() => ({}))]);
  if (!paid.data && !store.data) return false;
  const seen = platformsSeen(pick(paid.data), pick(store.data));
  const key = x => (x ? JSON.stringify([PLATFORM_IDS.map(id => (x.spend[id] || 0) > 0), [...x.sold].sort(), mainOf(x)]) : '');
  SEEN.set(brand.id, { day, ...seen });
  return key(before) !== key(SEEN.get(brand.id));
}
/** The platform with the most claim to open Ads: Meta when it spent, else the most spend. Pure. */
function mainOf(seen) {
  if (!seen) return null;
  if ((seen.spend.meta || 0) > 0) return 'meta';
  const top = PLATFORM_IDS.map(id => [id, seen.spend[id] || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])[0];
  return top ? top[0] : null;
}
/** The platform tabs a brand shows, main platform first. Pure on the line and what is known. */
export function platformTabs(tabs, brand) {
  const seen = brand && brand.id ? SEEN.get(brand.id) : null;
  const conn = brand && Array.isArray(brand.connections) ? brand.connections : null;
  const has = x => (conn && conn.includes(x.id)) || (seen && ((seen.spend[x.id] || 0) > 0 || seen.sold.has(x.id)));
  let on = conn || seen ? tabs.filter(has) : tabs;
  if (!on.length) on = tabs;
  const main = mainOf(seen);
  return main && on.some(x => x.id === main) ? [on.find(x => x.id === main), ...on.filter(x => x.id !== main)] : on;
}
/* Menu v2: in the new look Ads opens on its Overview (All channels, every source in one table), then the platforms,
   main one first, then Who got credit (the orders and their clicks, and Channel overlap: tab cuts, Dec 10 2026) */
export const CREDIT_TAB = tp('orders', 'Who got credit', 'ads/credit');
export const ADS_OVERVIEW_TAB = t('channels', 'Overview');
const tabsFor = (line, brand) => {
  if (line.id !== 'ads') return isV7() && TABS_V7[line.id] ? TABS_V7[line.id] : line.tabs;
  const plat = platformTabs(line.tabs, brand);
  return isV7() ? [ADS_OVERVIEW_TAB, ...plat, CREDIT_TAB] : plat;
};
/* The new look only (Cole, Dec 1: "One menu line 'Email / SMS'"): the line reads Email / SMS and gains the send
   Calendar after Overview. The old look keeps "Email and SMS" and its three tabs, unchanged. */
/* Themes, Health and Tests (Dec 10 2026; pages/email/themes.js, health.js, tests.js): sends by
   offer and angle, list health graded, and A/B tests. The new look only. */
/* List growth (Dec 11 2026, pages/email/growth.js): where new subscribers came from and how each sign-up form does. */
/* Tab cuts (Dec 10 2026): Calendar folds into Campaigns (the Work Calendar has the sends too), Tests into Themes. */
export const EMAIL_V7 = { label: 'Email / SMS', tabs: [t('overview', 'Overview'), tp('campaigns', 'Campaigns', 'email/campaigns-all'), t('flows', 'Flows'), t('growth', 'List growth'),
  tp('themes', 'Themes and tests', 'email/themes-tests'), t('health', 'Health')] };
/* The new look only (Cole, Dec 4: "funnel should be its own page"): Store gains Funnel after Website. The old look keeps
   Sales, Products and Website, its funnel inside Website, unchanged. */
export const STORE_V7 = { tabs: TABS_V7.store };
/* Plain titles (Dec 11 2026, Cole: "anyone opens a tab and knows what it answers"). The new look only: the page title
   is the tab's own plain name, not the area's name repeated on every tab ("Ads" on all six Ads tabs). The question the
   page answers stays in the line under the tabs (kit pageAsk). A tab not listed keeps the title its page sets.
   Keyed 'line/tab'. router.js passes it to the frame, which keeps it over the page's own setHead title. */
export const TITLES_V7 = {
  'sale-day/index': 'Today against the sale plan',
  'ads/channels': 'All ad platforms', 'ads/meta': 'Meta ads', 'ads/google': 'Google ads', 'ads/tiktok': 'TikTok ads',
  'ads/amazon': 'Amazon ads', 'ads/orders': 'Who got credit for each order',
  'creative/overview': 'Ads at a glance', 'creative/what-works': 'Every ad and how it sells', 'creative/best': 'Best ads to remake', 'creative/tests': 'Ad tests and winners',
  'creators/overview': 'Creator program', 'creators/review': 'Creator videos to review',
  'creators/videos': 'Creator videos running as ads', 'creators/people': 'Every creator',
  'email/overview': 'What email and texts sell', 'email/campaigns': 'Every email and text we sent',
  'email/flows': 'Automatic emails (flows)', 'email/themes': 'Offers, subject lines and tests', 'email/health': 'Email list health', 'email/growth': 'New subscribers and sign-up forms',
  'store/sales': 'Store sales', 'store/products': 'Products and what sells together', 'store/offers': 'Discounts and offers',
  'store/website': 'Website visits and sales', 'store/funnel': 'Where shoppers drop off',
  'customers/value': 'What a customer is worth', 'customers/repeat': 'Who comes back to buy again',
  'customers/paths': 'What customers buy next', 'customers/groups': 'Customer groups',
  'plan/pace': 'This month against the plan', 'plan/profit': 'Profit after ad spend and costs', 'plan/breakeven': 'When the ads pay for themselves',
  'reports/overview': 'Every report this brand gets', 'reports/daily': 'Daily report', 'reports/weekly': 'Weekly report',
  'reports/monthly': 'Monthly report', 'reports/recaps': 'Sale recaps', 'reports/documents': 'Documents for this brand',
  'board/index': 'Ads being made', 'calendar/index': 'Sales, launches and sends', 'files/index': 'Photos and ad files',
  'changes/index': 'What we changed and what happened',
  'all-brands/index': 'Every brand today', 'all-brands/pacing': 'Each brand’s pace this month',
  'all-brands/best': 'Best sends and ads, every brand',
  'production/index': 'Ads being made, every brand',
  'tracking/index': 'Ad link tags', 'tracking/pixel': 'Our visit pixel', 'tracking/coverage': 'Where each order came from',
  'tracking/compare': 'Our tracking next to Triple Whale',
};
/** The plain title for a tab in the new look, or null (the page's own title stands). */
export const plainTitle = (line, tab, v7 = isV7()) => (v7 && TITLES_V7[line + '/' + tab]) || null;
const shape = (l, brand) => (l.id === 'email' && isV7() ? { ...l, ...EMAIL_V7, count: null }
  : { ...l, ...(isV7() && TEXT_V7[l.id] ? { text: TEXT_V7[l.id] } : {}), tabs: tabsFor(l, brand), count: null });

/** The menu for a view and a role. Everyone gets the same brand menu; the team and owner add the agency group. */
export function menuFor(view, role, { brand, now } = {}) {
  const agency = role !== 'client' ? [{ group: 'Agency', lines: AGENCY.filter(l => canSee(l.who, role, l.id)) }] : [];
  const sale = peakOn(brand, now) ? [SALE_DAY] : [];
  /* a client's menu ends on Requests: its approvals and questions with the team (the old app's menu line) */
  const req = role === 'client' ? [REQUESTS] : [];
  const brandGroups = isV7()
    ? [{ group: 'Numbers', lines: [...sale, ...NUMBERS()] }, { group: 'Work', lines: [...WORK_LINES(), ...req] }]
    : [{ group: null, lines: [...sale, ...AREAS, ...req] }];
  const groups = view === 'agency' && role !== 'client' ? [...agency] : [...brandGroups, ...agency];
  return [...groups, PREVIEW]
    .map(g => ({ group: g.group, lines: g.lines.filter(l => canSee(l.who, role, l.id) && featOn(l)).map(l => shape(l, brand)) }))
    .filter(g => g.lines.length);
}
/** The brand areas the rail and the phone tab bar show, for any view. In the agency view they stay, opening the
    brand opened last (else the first brand), so a brand line like Customers never drops out of the menu.
    -> { brand, lines } */
export function areasFor(view, role, { brand, brands = [], last, now } = {}) {
  const list = Array.isArray(brands) ? brands : [];
  const b = brand || (last && list.find(x => x.slug === last || x.id === last)) || list[0] || null;
  const groups = brandGroupsOf(menuFor('brand', role, { brand: b, now }));
  return { brand: b, lines: groups.flatMap(g => g.lines), groups };
}
/* the brand groups of a menu: the old look's one ungrouped group, or the new look's Numbers and Work */
const BRAND_GROUPS = [null, 'Numbers', 'Work'];
const brandGroupsOf = groups => groups.filter(g => BRAND_GROUPS.includes(g.group));
/** The last brand opened, kept under its own key (LS6.brand): the last route (LS6.last) holds an agency address
    once an agency page is open, so it cannot say which brand to go back to after a reload. */
const storeOf = s => s || (typeof localStorage !== 'undefined' ? localStorage : null);
export function rememberBrand(route, store) {
  const s = storeOf(store);
  if (!s || !route || route.top || route.view !== 'brand' || !route.brand || route.brand === 'all') return;
  try { s.setItem(LS6.brand, route.brand); } catch {}
}
/** The agency page you left, with its address (2026-12-18, Cole: "Agency" from a brand page dropped him on the Morning
    report instead of the check-in he came from). Kept as you LEAVE, so whatever the page wrote into its address
    since it opened (the check-in's brand, the half) comes back too. Only an agency address is kept. */
export function rememberAgency(hash, store) {
  const s = storeOf(store), h = String(hash || '');
  if (!s || !/^#\/agency\/all\/[a-z0-9-]+/.test(h)) return;
  try { s.setItem(LS6.agency, h); } catch {}
}
export function rememberedAgency(store) {
  const s = storeOf(store);
  try { return (s && s.getItem(LS6.agency)) || null; } catch { return null; }
}
export function rememberedBrand(store) {
  const s = storeOf(store);
  try { return (s && s.getItem(LS6.brand)) || null; } catch { return null; }
}
/** The phone tab bar in the agency view: these four agency lines, then More. */
export const PHONE_AGENCY_TABS = ['all-brands', 'approvals', 'meetings', 'team'];
/** How the rail shows the agency lines. In a brand view: ONE link, "Agency", that opens All brands as a normal page
    (never a popover over the page). In the agency view: every agency line as its own rail link, so the rail is the
    agency menu. A client gets none. -> { mode: 'link', href, label } | { mode: 'lines', lines } | null */
export function agencyRail(view, role, { brand, now, last = null } = {}) {
  const g = menuFor(view, role, { brand, now }).find(x => x.group === 'Agency');
  if (!g || !g.lines.length) return null;
  if (view === 'agency') return { mode: 'lines', lines: g.lines };
  /* back to the agency page you left (a line this person can still open), else the first agency line */
  const m = /^#\/agency\/all\/([a-z0-9-]+)/.exec(String(last || ''));
  const back = m && g.lines.some(l => l.id === m[1]) ? String(last) : null;
  return { mode: 'link', href: back || '#/agency/all/' + g.lines[0].id, label: 'Agency' };
}
/** A line by id, from any menu (the router uses it; who can open it is checked there). */
export function lineOf(id, brand) {
  for (const l of [SALE_DAY, ...AREAS, ...WORK, ...AGENCY, ...PREVIEW.lines, ...HIDDEN]) if (l.id === id) return shape(l, brand);
  return null;
}
/** Every menu line marked as a lab: [{ id (the lab), line, label }] (Back office > Labs lists them). */
export const labLines = () => [...AREAS, ...HIDDEN].filter(l => l && l.lab).map(l => ({ id: l.lab, line: l.id, label: l.label }));
export const canOpen = (line, role) => !!line && canSee(line.who, role, line.id) && featOn(line);
/** Lines that open by address even when they are not in the menu: the top bar and account menu lines, and Sale day
    (a link to it still opens on a day it is not pinned, and shows the sale's last numbers). */
export const HIDDEN_IDS = [...HIDDEN.map(l => l.id), SALE_DAY.id, 'changes', 'tasks'];
/** The top routes, with no view or brand: #/design, #/data and #/gallery. */
export const TOP = ['design', 'data', 'gallery', 'kit', 'whats-new'];

/* ---------- ad accounts ---------- */
/** The ad accounts a brand has on a platform: brand.accounts[platform] = [{ id, name }]. The Ads head shows a
    picker when there are 2 or more. */
export function accountsFor(brand, platform) {
  const a = brand && brand.accounts && brand.accounts[platform];
  return Array.isArray(a) ? a.filter(x => x && x.id) : [];
}

/** What a client login used in the old app that this one has no page for yet (Cole, Dec 7 2026): plain links, never a
    copy. A brand still on setup finishes in v5's Get started; Documents, Assets, Creators, the Brand and Integrations
    settings and Offers stay in the old app for now. Only for a REAL client login: See as client would open the old
    app as the owner. -> [{ id, label, href, icon }] */
export function clientOldLinks(s) {
  if (!s || s.realRole !== 'client' || s.preview) return [];
  const o = ((s.me || {}).client || {}).onboarding;
  const out = [];
  const held = o && o.gated && o.slug ? (((s.me || {}).client || {}).brands || []).find(b => b && b.id === o.brand) : null;
  if (o && o.gated && o.slug) out.push({ id: 'get-started', label: 'Finish setting up ' + ((held && held.name) || 'your brand'), href: V5 + '#/brand/' + encodeURIComponent(o.slug) + '/get-started/index', icon: 'check' });
  out.push({ id: 'old-app', label: 'Documents, assets and integrations (old ' + APP_NAME + ')', href: V5, icon: 'external' });
  return out;
}
