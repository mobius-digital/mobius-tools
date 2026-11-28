/* The v6 menu: lines, their tabs, who sees what. Pages that are not built yet open the shared empty state with the
   line's `text` (what the page will show). who: 'all' (team and client), 'team', 'owner'.
   menuFor(view, role) -> [{ group, lines: [{ id, label, icon, tabs: [{ id, label }], count, text }] }] */

import { ORG_SHORT } from './config.js';

const t = (id, label) => ({ id, label });
const L = (id, label, icon, who, text, tabs = [t('index', label)]) => ({ id, label, icon, who, text, tabs });

/* brand view */
const BRAND = [
  { group: 'Live', lines: [
    L('war-room', 'War Room', 'flame', 'all', 'Store MER for the last 6 hours, today and this sale, the one call, and today against plan by the hour.'),
    L('home', 'Home', 'home', 'all', 'The snapshot by source: store, blended, Meta, Google and email, every tile opening its detail.'),
  ] },
  { group: 'Ads', lines: [
    L('meta', 'Meta', 'chart', 'team', 'Campaigns to ad sets to ads with saved columns, the attribution picker, calls as a column and the orders behind every result.'),
    L('google', 'Google', 'chart', 'team', 'The same table for Google, spend read from Google Ads.'),
    L('tiktok', 'TikTok', 'chart', 'team', 'The same table for TikTok.'),
    L('what-works', 'What works', 'sparkle', 'team', 'The ads themselves, grouped by format, angle and what is on screen.'),
    L('customer-path', 'Customer path', 'line', 'team', 'The journey from ad to purchase, with the channel overlap.'),
  ] },
  { group: 'Work', lines: [
    L('production', 'Production', 'board', 'all', 'The board and the pipeline, one row per card, the detail in a sheet.'),
    L('reports', 'Reports', 'report', 'all', 'Weekly and monthly reports: revenue, spend, blended, then each platform, what worked and what changed.'),
  ] },
  { group: 'You', lines: [
    L('my-day', 'My day', 'day', 'team', 'What needs you today, one count shared with the bell.'),
    L('notifications', 'Notifications', 'bell', 'all', 'Needs you, Watching and Done today.'),
    L('profile', 'Profile', 'users', 'all', 'Notification presets, suggestion mode, theme and saved columns.'),
  ] },
  { group: 'Brand', lines: [
    L('brand-settings', 'Brand settings', 'gear', 'team', 'The goal sheet, hands off, the store source and the client’s suggestion mode.'),
  ] },
];
/* agency view */
const AGENCY = [
  { group: 'Live', lines: [
    L('war-room', 'War Room', 'flame', 'team', 'One row per brand, sorted by who needs action.'),
    L('home', 'Home', 'home', 'team', 'Every brand’s store, spend and MER side by side.'),
  ] },
  { group: ORG_SHORT, lines: [
    L('to-send', 'To send', 'send', 'team', 'One list of briefs, reports and client updates waiting, one action per row.'),
    L('reports', 'Reports', 'report', 'team', 'Every brand’s reports.'),
    L('my-day', 'My day', 'day', 'team', 'What needs you today.'),
    L('notifications', 'Notifications', 'bell', 'team', 'Needs you, Watching and Done today.'),
    L('profile', 'Profile', 'users', 'all', 'Notification presets, suggestion mode, theme and saved columns.'),
  ] },
];
/* the preview's own pages, the owner only */
const PREVIEW = { group: 'Preview', lines: [
  L('data', 'Data', 'grid', 'owner', 'Every metric as a plain table, with its source, window and as-of.'),
  L('design', 'Design', 'sparkle', 'owner', 'The visual sheet.'),
] };
/* lines that open by address but sit in no menu group */
const HIDDEN = [L('more', 'More', 'menu', 'all', 'Every page.')];

const canSee = (who, role) => (who === 'owner' ? role === 'owner' : who === 'all' || role !== 'client');

/** The menu for a view and a role. A client always gets the brand menu, trimmed. */
export function menuFor(view, role) {
  const base = view === 'agency' && role !== 'client' ? AGENCY : BRAND;
  const groups = [...base, PREVIEW].map(g => ({ group: g.group, lines: g.lines.filter(l => canSee(l.who, role)).map(l => ({ ...l, count: null })) }));
  return groups.filter(g => g.lines.length);
}
/** A line by id, from any menu (the router uses it; who can open it is checked there). */
export function lineOf(id) {
  for (const g of [...BRAND, ...AGENCY, PREVIEW]) { const l = g.lines.find(x => x.id === id); if (l) return l; }
  return HIDDEN.find(l => l.id === id) || null;
}
export const canOpen = (line, role) => !!line && canSee(line.who, role);
/** The top routes, with no view or brand: #/design and #/data. */
export const TOP = ['design', 'data'];
