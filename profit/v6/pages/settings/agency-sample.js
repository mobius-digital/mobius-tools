import { APP_SENDER_ID } from '../../config.js';
/* Agency settings in the sample world: the routes agency7.js reads, answered with made-up people and brands (the
   sample brands' ids). No network. agencySample(path) -> the answer, or null for a route it does not know. */

const BRANDS = [
  { id: 'brand_northlake_golf', name: 'Northlake Golf' },
  { id: 'brand_summit_sticks', name: 'Summit Sticks' },
];
const items = ok => [
  { key: 'shopify', name: 'Shopify store', group: 'Data', state: ok ? 'ok' : 'off' },
  { key: 'meta', name: 'Meta ad account', group: 'Ads', state: 'ok' },
  { key: 'google', name: 'Google Ads', group: 'Ads', state: ok ? 'ok' : 'warn' },
  { key: 'klaviyo', name: 'Klaviyo', group: 'Email', state: ok ? 'ok' : 'off' },
];
const ANSWERS = {
  '/api/integrations': {
    as_of: '2026-12-06T15:00:00Z',
    agency: [
      { key: 'meta', name: 'Meta business', group: 'Ads', state: 'ok', note: 'Every ad account reachable. Read and manage access.', used_by: 'Meta pages and budget changes' },
      { key: 'tw', name: 'Triple Whale', group: 'Data', state: 'ok', note: 'Key works. Sales credited up to yesterday on every shop.', used_by: 'every sale, ROAS and MER' },
      { key: 'slack', name: 'Slack', group: 'Messages', state: 'ok', note: 'Bot in every brand channel.', used_by: 'alerts, drafts and client dailies' },
      { key: 'tiktok', name: 'TikTok app', group: 'Ads', state: 'warn', note: 'Connected, but one advertiser has not answered for 3 days.', fix: 'Check the agency still has access to the advertiser in TikTok Ads Manager.', used_by: 'TikTok pages' },
    ],
    brands: BRANDS.map((b, i) => ({ ...b, items: items(i === 0) })),
  },
  '/api/team': {
    domain: 'example.com', you: 'pat@example.com', owner: 'pat@example.com', can_set_brands: true,
    members: [
      { email: 'pat@example.com', role: 'admin', guest: false, brands: [] },
      { email: 'sam@example.com', role: 'admin', guest: false, brands: [] },
      { email: 'riley@example.com', role: 'viewer', guest: true, brands: ['brand_northlake_golf'] },
    ],
  },
  '/api/clients?act=all': {
    clients: [{ email: 'owner@example.com', name: 'Jordan', brands: [{ id: 'brand_northlake_golf', name: 'Northlake Golf' }], last_seen: '2026-12-04T15:00:00Z' }],
  },
  '/api/ask/settings': { model: 'smart', instructions: 'Short answers. Say the number first.' },
  '/api/ask/findings': { brief: 'We run paid ads and creative for golf brands. We judge every brand on MER first.' },
  '/api/ask/usage?days=30': { answers: 214, cost: 18.4, by_day: Array.from({ length: 30 }, (_, i) => ({ day: '2026-11-' + String(i + 1).padStart(2, '0'), answers: 3 + ((i * 7) % 11), cost: 0.3 + ((i * 3) % 5) / 10 })) },
  '/api/settings': { slackSendWho: 'owner', briefClientStyle: 'short', morningCard: true, todayPost: true, actionRemind: true, movedPost: true, morningHour: 8, features: { creatorProgram: true, socialPosting: false },
    senderPerson: 'Pat',
    senders: { all: null, kinds: {}, mailbox: false, resolved: {
      client_daily: { who: APP_SENDER_ID, def: APP_SENDER_ID, label: 'Client daily', locked: true, why: 'The daily and its thread always come from the app. A note you add goes out as you, right under it.' },
      client_report: { who: 'cole', def: 'cole', label: 'Weekly and monthly reports' },
      onboarding_email: { who: 'cole', def: 'cole', label: 'Onboarding emails', email: true },
      internal_alert: { who: APP_SENDER_ID, def: APP_SENDER_ID, label: 'Alerts to the team', locked: true, why: 'The team alerts do not read this setting yet.' },
    } },
    jobs: [
      { id: 'todayPost', name: "Today's calls post", was: "The day's ad calls in each brand channel.", switch_on: true, on: true },
      { id: 'taskReminders', name: 'Task reminders', was: 'A Slack line the morning a task is due.', switch_on: false, on: false },
    ], canEditJobs: true },
  '/api/brands': { brands: [{ id: 'brand_northlake_golf', name: 'Northlake Golf', status: 'active' }, { id: 'brand_summit_sticks', name: 'Summit Sticks', status: 'paused' }, { id: 'demo_harbor', name: 'Harborline Supply', status: 'demo' }] },
  '/api/messages/catalog': { groups: ['Client reports and updates', 'Alerts when something breaks'], entries: [
    { id: 'client_daily', group: 'Client reports and updates', name: 'Client daily update', who: 'The client', when: 'Each morning for yesterday, when the owner taps Send.', status: 'keep', fromLabel: 'Pat' },
    { id: 'weekly', group: 'Client reports and updates', name: 'Weekly report', who: 'The client', when: 'Mondays, after review.', status: 'keep', fromLabel: 'Pat' },
    { id: 'outage', group: 'Alerts when something breaks', name: 'A platform is down', who: 'The team', when: 'When a read fails twice.', status: 'move', fromLabel: 'The app' },
  ] },
};
/** The answers themselves, for tests that take one field away (tests/agency-v7.mjs). */
export const AGENCY_SAMPLE_ANSWERS = ANSWERS;
export function agencySample(path) {
  const j = ANSWERS[path];
  return j ? JSON.parse(JSON.stringify(j)) : null;
}
